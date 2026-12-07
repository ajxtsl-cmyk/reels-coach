// Antzy API: connections (OAuth + sandbox), caption drafts, billing (Stripe MYR, test mode), account deletion, on-demand jobs.
import { admin, userFrom, notify } from '../_shared/db.ts';
import { cfg, appUrl, isAllowedApp, callbackUrl } from '../_shared/env.ts';
import { CORS, json, fail } from '../_shared/http.ts';
import { seal, randomString, pkceChallenge } from '../_shared/crypto.ts';
import { LIVE, liveStatus, missingFor, type Network } from '../_shared/adapters/index.ts';
import { draft } from '../_shared/llm.ts';
import { stripeKey, stripe, checkoutBody, verifyWebhook } from '../_shared/billing.ts';
import { runPublish, runInsights } from '../_shared/store.ts';

const NETS: Network[] = ['instagram', 'facebook', 'tiktok', 'youtube'];
const NAME: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube' };
const isNet = (n: unknown): n is Network => NETS.includes(n as Network);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/api/, '') || '/';
  try {
    // ---------- public ----------
    if (path === '/status' && req.method === 'GET') {
      const sk = await stripeKey();
      return json({ networks: await liveStatus(), billing: { configured: !!sk.key, reason: sk.reason || null, testMode: !sk.key || !sk.key.includes('_live_') },
        captions: { drafter: (await cfg('ANTZY_LLM_API_KEY')) ? 'llm' : 'template' },
        trending: { youtube: !!(await cfg('YOUTUBE_API_KEY')), provider: !!(await cfg('TRENDING_PROVIDER_URL')) } });
    }
    const cb = path.match(/^\/connect\/callback\/(\w+)$/);
    if (cb && req.method === 'GET') return await oauthCallback(cb[1], url);
    if (path === '/stripe/webhook' && req.method === 'POST') return await stripeWebhook(req);

    // ---------- signed-in user ----------
    const user = await userFrom(req);
    if (!user) return fail('Please sign in again', 401);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};

    if (path === '/connect/start') {
      const net = body.network as Network;
      if (!isNet(net)) return fail('Unknown network');
      const m = await missingFor(net);
      if (m.length) return json({ live: false, missing: m, message: `${NAME[net]} login is not switched on yet. You can use a sandbox connection to try Antzy.` });
      const state = randomString(16), verifier = randomString(32);
      await admin().rpc('srv_put_oauth_state', { p_state: state, p_owner: user.id, p_network: net, p_verifier: verifier, p_redirect: (await isAllowedApp(String(body.appUrl || ''))) ? String(body.appUrl) : null });
      return json({ live: true, url: await LIVE[net].authUrl({ state, redirectUri: callbackUrl(net), codeChallenge: await pkceChallenge(verifier) }) });
    }
    if (path === '/connect/sandbox') {
      if (!isNet(body.network)) return fail('Unknown network');
      const { data: ex } = await admin().from('connections').select('id,mode').eq('owner_id', user.id).eq('network', body.network).maybeSingle();
      if (ex && ex.mode === 'live') return fail('A real connection already exists. Disconnect it first.');
      const row = { owner_id: user.id, network: body.network, mode: 'sandbox', status: 'connected', account_name: `Sandbox ${NAME[body.network]} (simulated)`, account_id: 'sandbox', account_kind: 'sandbox', trial_reels_eligible: true, last_error: null, last_checked_at: new Date().toISOString() };
      const { data, error } = await admin().from('connections').upsert(row, { onConflict: 'owner_id,network' }).select().single();
      if (error) return fail(error.message, 500);
      return json({ connection: data });
    }
    if (path === '/disconnect') {
      if (!isNet(body.network)) return fail('Unknown network');
      await admin().from('connections').delete().eq('owner_id', user.id).eq('network', body.network);
      // Approved posts for this network cannot go out now: hold them with a clear message.
      await admin().from('posts').update({ status: 'held', last_error: `${NAME[body.network]} was disconnected` }).eq('owner_id', user.id).eq('network', body.network).in('status', ['approved']);
      return json({ ok: true });
    }
    if (path === '/captions/draft') {
      const langs = (Array.isArray(body.langs) ? body.langs : ['en']).filter((l: string) => ['ms', 'en', 'zh'].includes(l));
      return json(await draft({ ...body, langs: langs.length ? langs : ['en'] }));
    }
    if (path === '/publish/kick') return json({ results: await runPublish(user.id, 10) });
    if (path === '/insights/refresh') return json(await runInsights(user.id));

    if (path === '/billing/checkout') {
      const { data: plan } = await admin().from('plans').select('*').eq('code', body.plan).eq('active', true).maybeSingle();
      if (!plan) return fail('Unknown plan');
      if (plan.price_myr_cents == null) return json({ dryRun: true, reason: 'price_not_set', message: 'The price for this plan has not been set yet. Nothing was charged.' });
      const sk = await stripeKey();
      if (!sk.key) return json({ dryRun: true, reason: sk.reason, message: 'Payments are not switched on yet (test mode). Nothing was charged.' });
      const { data: sub } = await admin().from('subscriptions').select('*').eq('owner_id', user.id).maybeSingle();
      const app = await appUrl(body.appUrl);
      const s = await stripe(sk.key, 'checkout/sessions', checkoutBody({ plan, ownerId: user.id, email: user.email!, customerId: sub?.stripe_customer_id, successUrl: app + '#more/billing?paid=1', cancelUrl: app + '#more/billing' }));
      return json({ url: s.url, testMode: sk.key.startsWith('sk_test_') });
    }
    if (path === '/billing/portal') {
      const sk = await stripeKey(); if (!sk.key) return json({ dryRun: true, reason: sk.reason });
      const { data: sub } = await admin().from('subscriptions').select('stripe_customer_id').eq('owner_id', user.id).maybeSingle();
      if (!sub?.stripe_customer_id) return fail('No billing account yet');
      const s = await stripe(sk.key, 'billing_portal/sessions', { customer: sub.stripe_customer_id, return_url: (await appUrl(body.appUrl)) + '#more/billing' });
      return json({ url: s.url });
    }
    if (path === '/account/delete') {
      if (body.confirm !== 'DELETE') return fail('Type DELETE to confirm');
      // videos first (storage is not removed by the database cascade), then the auth user (cascades every table)
      for (let i = 0; i < 20; i++) {
        const { data: files } = await admin().storage.from('videos').list(user.id, { limit: 100 });
        if (!files?.length) break;
        await admin().storage.from('videos').remove(files.map(f => `${user.id}/${f.name}`));
      }
      const { error } = await admin().auth.admin.deleteUser(user.id);
      if (error) return fail(error.message, 500);
      return json({ ok: true });
    }
    return fail('Not found', 404);
  } catch (e) {
    console.error(e);
    return fail((e as Error).message || 'Something went wrong', 500);
  }
});

async function oauthCallback(network: string, url: URL) {
  let app = await appUrl();
  const back = (q: string) => Response.redirect(`${app}#more/connections?${q}`, 302);
  if (!isNet(network)) return back('error=' + encodeURIComponent('Unknown network'));
  const err = url.searchParams.get('error_description') || url.searchParams.get('error');
  const state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
  const { data } = await admin().rpc('srv_take_oauth_state', { p_state: state });
  const st = (data || [])[0];
  if (st?.redirect_to) app = await appUrl(st.redirect_to); // back to the site the user started from (GitHub Pages, Cloudflare Pages, custom domain)
  if (!st || st.network !== network) return back('error=' + encodeURIComponent('That login link expired. Tap Connect again.'));
  if (err || !code) return back(`network=${network}&error=` + encodeURIComponent(err || 'Login was cancelled'));
  try {
    const r = await LIVE[network].exchange({ code, redirectUri: callbackUrl(network), codeVerifier: st.code_verifier });
    const { data: conn, error } = await admin().from('connections').upsert({ owner_id: st.owner_id, network, mode: 'live', status: 'connected', account_name: r.account.name, account_id: r.account.id,
      account_kind: r.account.kind || null, scopes: r.scopes || null, expires_at: r.expiresAt || null, trial_reels_eligible: r.trialReelsEligible ?? null, last_error: null, last_checked_at: new Date().toISOString() }, { onConflict: 'owner_id,network' }).select().single();
    if (error) throw new Error(error.message);
    await admin().rpc('srv_save_token', { p_connection: conn.id, p_owner: st.owner_id, p_access: await seal(r.accessToken), p_refresh: await seal(r.refreshToken || null), p_expires: r.expiresAt || null, p_meta: r.meta || {} });
    // posts that were held only because this network was not connected need a fresh approval
    await notify(st.owner_id, 'connected', `${NAME[network]} is connected as ${r.account.name}.`);
    return back(`connected=${network}`);
  } catch (e) {
    return back(`network=${network}&error=` + encodeURIComponent((e as Error).message));
  }
}

async function stripeWebhook(req: Request) {
  const secret = await cfg('STRIPE_WEBHOOK_SECRET');
  const payload = await req.text();
  if (!secret || !(await verifyWebhook(payload, req.headers.get('stripe-signature'), secret))) return fail('Bad signature', 400);
  const ev = JSON.parse(payload), o = ev.data?.object || {}, test = !ev.livemode;
  const owner = o.client_reference_id || o.metadata?.owner_id || o.subscription_details?.metadata?.owner_id;
  if (ev.type === 'checkout.session.completed' && owner) {
    await admin().from('subscriptions').upsert({ owner_id: owner, plan_code: o.metadata?.plan || 'growth', status: 'active', stripe_customer_id: o.customer, stripe_subscription_id: o.subscription, test_mode: test, updated_at: new Date().toISOString() });
  } else if (ev.type.startsWith('customer.subscription.')) {
    const own = o.metadata?.owner_id;
    if (own) await admin().from('subscriptions').update({ status: ev.type.endsWith('deleted') ? 'canceled' : o.status, plan_code: o.metadata?.plan, current_period_end: o.current_period_end ? new Date(o.current_period_end * 1000).toISOString() : null,
      trial_ends_at: o.trial_end ? new Date(o.trial_end * 1000).toISOString() : null, stripe_subscription_id: o.id, test_mode: test, updated_at: new Date().toISOString() }).eq('owner_id', own);
  } else if (ev.type === 'invoice.paid' || ev.type === 'invoice.payment_failed') {
    const { data: sub } = await admin().from('subscriptions').select('owner_id').eq('stripe_customer_id', o.customer).maybeSingle();
    if (sub) {
      await admin().from('invoices').upsert({ owner_id: sub.owner_id, number: o.number, amount_myr_cents: o.amount_paid ?? o.amount_due, status: o.status, hosted_url: o.hosted_invoice_url, stripe_invoice_id: o.id, test_mode: test }, { onConflict: 'stripe_invoice_id' });
      if (ev.type === 'invoice.payment_failed') await notify(sub.owner_id, 'billing', 'Your payment did not go through. Update your card to keep posting.', 'billing');
    }
  }
  return json({ received: true });
}
