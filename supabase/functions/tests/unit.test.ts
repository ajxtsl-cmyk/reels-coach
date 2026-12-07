// Unit tests for the server logic (no network, no database). Run: deno test -A supabase/functions/tests/
import { assert, assertEquals, assertMatch } from 'jsr:@std/assert@1';
import { processPost, type Store, type Conn, type Post } from '../_shared/publisher.ts';
import { AuthError, LimitError, type NetworkAdapter } from '../_shared/adapters/types.ts';
import { sandboxAdapter } from '../_shared/adapters/sandbox.ts';
import { checkVideo, checkCaption, checkOptions } from '../_shared/limits.js';
import { instruction, usualViews, DEFAULT_THRESHOLDS } from '../_shared/rules.js';
import { draftCaptions, openingCheck } from '../_shared/captions.js';
import { sampleProvider } from '../_shared/trending.ts';
import { verifyWebhook, checkoutBody } from '../_shared/billing.ts';
import { hmacHex } from '../_shared/crypto.ts';

function fakeStore(opts: { conn?: Partial<Conn> | null; posted?: number; last?: string | null; cfg?: Record<string, string> } = {}) {
  const updates: Record<string, unknown>[] = [], notes: string[] = [], statuses: string[] = [];
  const conn: Conn | null = opts.conn === null ? null : { id: 'c1', owner_id: 'u1', network: 'instagram', mode: 'sandbox', status: 'connected', account_name: 'x', trial_reels_eligible: true, ...(opts.conn || {}) } as Conn;
  const s: Store = {
    connection: async () => conn, token: async () => ({ access: 'tok', refresh: 'r', expiresAt: null, meta: {} }), saveToken: async () => {},
    setConnStatus: async (_id, st) => { statuses.push(st); }, video: async () => ({ url: 'https://x/v.mp4', bytes: async () => new Uint8Array() }),
    countPosted: async () => opts.posted || 0, lastPostedAt: async () => opts.last ?? null,
    updatePost: async (_id, p) => { updates.push(p); }, videoPosted: async () => {}, notify: async (_o, _k, m) => { notes.push(m); }, log: async () => {},
    config: async (n) => opts.cfg?.[n] ?? null
  };
  return { s, updates, notes, statuses };
}
const post = (o: Partial<Post> = {}): Post => ({ id: 'p1', owner_id: 'u1', network: 'instagram', caption: 'Hi', title: null, options: {}, idempotency_key: 'abcdef1234567890', video_id: 'v1', attempts: 1, scheduled_at: null, publish_state: {}, ...o } as unknown as Post);
const adapter = (fn: NetworkAdapter['publish']): NetworkAdapter => ({ ...sandboxAdapter('instagram'), publish: fn });

Deno.test('not connected → held with message and notification', async () => {
  const f = fakeStore({ conn: null });
  assertEquals(await processPost(post(), f.s), 'held');
  assertMatch(String(f.updates[0].last_error), /not connected/); assert(f.notes.length === 1);
});
Deno.test('sandbox publish is marked dry run with deterministic id', async () => {
  const f = fakeStore();
  assertEquals(await processPost(post(), f.s), 'posted_simulated');
  assertEquals(f.updates[0].dry_run, true); assertEquals(f.updates[0].network_post_id, 'sandbox-instagram-abcdef123456');
});
Deno.test('daily limit → held', async () => {
  const f = fakeStore({ posted: 100 });
  assertEquals(await processPost(post(), f.s), 'held'); assertMatch(String(f.updates[0].last_error), /Daily/);
});
Deno.test('posts are spaced out', async () => {
  const now = Date.now(); const f = fakeStore({ last: new Date(now - 10 * 6e4).toISOString() });
  assertEquals(await processPost(post(), f.s, undefined, now), 'spaced');
  assertEquals(f.updates[0].status, 'approved'); assertEquals(f.updates[0].scheduled_at, new Date(now + 20 * 6e4).toISOString());
});
Deno.test('expired login → needs reconnect, post kept', async () => {
  const f = fakeStore({ conn: { mode: 'live' } });
  const r = await processPost(post(), f.s, () => adapter(() => { throw new AuthError('token expired'); }));
  assertEquals(r, 'needs_reconnect'); assertEquals(f.statuses, ['needs_reconnect']); assertEquals(f.updates[0].status, 'needs_reconnect');
});
Deno.test('network limit → held', async () => {
  const f = fakeStore({ conn: { mode: 'live' } });
  assertEquals(await processPost(post(), f.s, () => adapter(() => { throw new LimitError('rate'); })), 'held');
});
Deno.test('transient error retries then fails with a retry action', async () => {
  const f = fakeStore({ conn: { mode: 'live' } });
  assertEquals(await processPost(post({ attempts: 1 }), f.s, () => adapter(() => { throw new Error('500'); })), 'retry');
  const g = fakeStore({ conn: { mode: 'live' } });
  assertEquals(await processPost(post({ attempts: 3 }), g.s, () => adapter(() => { throw new Error('500'); })), 'failed'); assert(g.notes.length === 1);
});
Deno.test('processing state is saved for resume', async () => {
  const f = fakeStore({ conn: { mode: 'live' } });
  assertEquals(await processPost(post(), f.s, () => adapter(async () => ({ state: 'processing', resume: { containerId: 'c9' }, checkAfterSec: 20 }))), 'processing');
  assertEquals((f.updates[0].publish_state as any).resume.containerId, 'c9');
});
Deno.test('trial reel on ineligible account is held by default', async () => {
  const f = fakeStore({ conn: { trial_reels_eligible: false } });
  assertEquals(await processPost(post({ options: { trialReel: true } } as any), f.s), 'held');
});
Deno.test('limits: video and caption checks', () => {
  const v = checkVideo({ durationSec: 1, sizeBytes: 1e6, width: 720, height: 1280 }, 'tiktok');
  assert(!v.ok);
  assert(checkCaption('instagram', 'x'.repeat(2300), null).some((x: any) => x.k === 'captionTooLong'));
  assert(checkCaption('youtube', 'ok', '').some((x: any) => x.k === 'titleMissing'));
  assert(checkOptions('tiktok', {}).some((x: any) => x.k === 'tiktokPrivacy'), 'TikTok privacy must be chosen by the user');
  assert(checkOptions('youtube', {}).some((x: any) => x.k === 'ytKids'));
});
Deno.test('rules: instructions and usual views', () => {
  const posts = Array.from({ length: 12 }, (_, i) => ({ network: 'instagram', postedAt: Date.now() - i * 864e5, views: 1000 }));
  assertEquals(usualViews(posts, 'instagram', DEFAULT_THRESHOLDS).usual, 1000);
  assertEquals(instruction({ views: 4000, likes: 100, shares: 10, skipRate: 30 }, 1000, DEFAULT_THRESHOLDS), 'followUp');
  assertEquals(instruction({ views: 4000, likes: 100, shares: 1, skipRate: null }, 1000, DEFAULT_THRESHOLDS), 'remake');
  assertEquals(instruction({ views: 900, likes: 100, shares: 9, skipRate: 50 }, 1000, DEFAULT_THRESHOLDS), 'recut');
  assertEquals(instruction({ views: 900, likes: 100, shares: 1, skipRate: 50 }, 1000, DEFAULT_THRESHOLDS), 'keep');
});
Deno.test('captions: three languages and opening check', () => {
  const d: any = draftCaptions({ brand: { name: 'HECG' }, topic: 'SPM maths', langs: ['ms', 'en', 'zh'] });
  assert(d.byLang.ms && d.byLang.en && d.byLang.zh);
  assertEquals((openingCheck('Hi everyone, welcome back to my channel today') as any).verdict, 'rewrite');
});
Deno.test('trending sample data is labelled and links only', async () => {
  const items = await sampleProvider.fetch({ window: 'week', format: 'reels', region: 'MY', niche: null });
  assertEquals(items.length, 5); assert(items.every(i => i.sample && /^https:\/\//.test(i.url)));
});
Deno.test('stripe: MYR checkout body and webhook signature', async () => {
  const b: any = checkoutBody({ plan: { code: 'growth', name: 'Growth', price_myr_cents: 4900, interval: 'month', trial_days: 14 }, ownerId: 'u', email: 'a@b.c', successUrl: 's', cancelUrl: 'c' });
  assertEquals(b.line_items[0].price_data.currency, 'myr');
  const t = Math.floor(Date.now() / 1000), payload = '{"a":1}', sig = await hmacHex('whsec_x', `${t}.${payload}`);
  assert(await verifyWebhook(payload, `t=${t},v1=${sig}`, 'whsec_x'));
  assert(!(await verifyWebhook(payload, `t=${t},v1=deadbeef`, 'whsec_x')));
});

// ---------- Instagram: Unified Login (default) and Instagram Login (older apps) ----------
const META_KEYS = ['META_APP_ID', 'META_APP_SECRET', 'META_IG_LOGIN_CONFIG_ID', 'META_FB_LOGIN_CONFIG_ID', 'META_LOGIN_CONFIG_ID', 'IG_APP_ID', 'IG_APP_SECRET'];
function withEnv(vals: Record<string, string>) {
  Deno.env.set('ANTZY_CONFIG_ENV_ONLY', '1'); META_KEYS.forEach(k => Deno.env.delete(k));
  Object.entries(vals).forEach(([k, v]) => Deno.env.set(k, v));
  return () => { META_KEYS.forEach(k => Deno.env.delete(k)); Deno.env.delete('ANTZY_CONFIG_ENV_ONLY'); };
}
function stubFetch(routes: [RegExp, unknown][]) {
  const calls: string[] = [], orig = globalThis.fetch;
  globalThis.fetch = ((u: string | URL | Request) => {
    const url = String(u instanceof Request ? u.url : u); calls.push(url);
    const hit = routes.find(([re]) => re.test(url));
    return Promise.resolve(new Response(JSON.stringify(hit ? hit[1] : { error: { message: 'unexpected ' + url } }), { status: hit ? 200 : 400 }));
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
Deno.test('instagram: dry run until keys exist; reports the Unified Login settings', async () => {
  const done = withEnv({});
  const { instagram } = await import('../_shared/adapters/instagram.ts');
  assertEquals(await instagram.missingConfig(), ['META_APP_ID', 'META_APP_SECRET', 'META_IG_LOGIN_CONFIG_ID']);
  done();
});
Deno.test('instagram: older Instagram Login asks only for basic, publish and insights', async () => {
  const done = withEnv({ IG_APP_ID: 'ig-app', IG_APP_SECRET: 'x' });
  const { instagram } = await import('../_shared/adapters/instagram.ts');
  const u = new URL(await instagram.authUrl({ state: 's', redirectUri: 'https://example.test/cb' } as never));
  assertEquals(u.host, 'www.instagram.com');
  assertEquals(u.searchParams.get('scope'), 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights');
  done();
});
Deno.test('instagram: Unified Login uses the Facebook Login for Business dialog with config_id and no scope', async () => {
  const done = withEnv({ META_APP_ID: '1934246954407699', META_APP_SECRET: 'appsecret', META_IG_LOGIN_CONFIG_ID: 'cfg123', IG_APP_ID: 'old', IG_APP_SECRET: 'old' });
  const { instagram, igFlow } = await import('../_shared/adapters/instagram.ts');
  assertEquals(await igFlow(), 'unified');
  const u = new URL(await instagram.authUrl({ state: 'st', redirectUri: 'https://x.supabase.co/functions/v1/api/connect/callback/instagram' } as never));
  assertEquals(u.origin + u.pathname, 'https://www.facebook.com/dialog/oauth');
  assertEquals(u.searchParams.get('client_id'), '1934246954407699');
  assertEquals(u.searchParams.get('config_id'), 'cfg123');
  assertEquals(u.searchParams.get('response_type'), 'code');
  assertEquals(u.searchParams.get('redirect_uri'), 'https://x.supabase.co/functions/v1/api/connect/callback/instagram');
  assertEquals(u.searchParams.has('scope'), false);
  done();
});
Deno.test('instagram: Unified Login exchange, publish and insights use graph.facebook.com with appsecret_proof', async () => {
  const done = withEnv({ META_APP_ID: 'app', META_APP_SECRET: 'appsecret', META_IG_LOGIN_CONFIG_ID: 'cfg' });
  const { instagram } = await import('../_shared/adapters/instagram.ts');
  const f = stubFetch([
    [/oauth\/access_token/, { access_token: 'BISU' }],
    [/\/me\?.*client_business_id/, { client_business_id: 'cb1', id: 'su1' }],
    [/me\/assigned_instagram_accounts/, { data: [{ id: '1784', username: 'kedai' }] }],
    [/\/1784\?.*fields=username/, { username: 'kedai', followers_count: 1500 }],
    [/\/1784\/media\?/, { id: 'cont1' }],
    [/\/cont1\?/, { status_code: 'FINISHED' }],
    [/media_publish/, { id: 'm1' }],
    [/\/m1\?.*permalink/, { permalink: 'https://instagram.com/reel/x' }],
    [/insights\?.*reels_skip_rate/, { data: [{ name: 'reels_skip_rate', values: [{ value: 31 }] }] }],
    [/insights\?/, { data: [{ name: 'views', values: [{ value: 900 }] }, { name: 'comments', values: [{ value: 4 }] }] }],
  ]);
  try {
    const c = await instagram.exchange({ code: 'c', redirectUri: 'https://cb', codeVerifier: '' });
    assertEquals(c.meta?.flow, 'unified'); assertEquals(c.meta?.igUserId, '1784'); assertEquals(c.account.name, '@kedai'); assertEquals(c.expiresAt, null); assertEquals(c.trialReelsEligible, true);
    const post = { caption: 'Hi', options: {} } as never;
    const p1 = await instagram.publish({ post, video: { url: 'https://v/1.mp4' } as never, token: 'BISU', meta: c.meta!, resume: {} });
    const p2 = await instagram.publish({ post, video: null, token: 'BISU', meta: c.meta!, resume: p1.resume! });
    assertEquals(p2.state, 'posted'); assertEquals(p2.networkPostId, 'm1');
    const st = await instagram.insights({ networkPostId: 'm1', token: 'BISU', meta: c.meta!, post });
    assertEquals(st.views, 900); assertEquals(st.comments, 4); assertEquals(st.skipRate, 31);
    const api = f.calls.filter(u => !u.includes('oauth/access_token'));
    assert(api.every(u => u.startsWith('https://graph.facebook.com/v27.0/')), 'all calls on graph.facebook.com');
    assert(api.every(u => new URL(u).searchParams.get('appsecret_proof')?.length === 64), 'appsecret_proof on every call');
    assert(f.calls.filter(u => u.includes('client_secret')).length === 1, 'secret only in the code exchange');
  } finally { f.restore(); done(); }
});
Deno.test('instagram: connections made with Instagram Login keep using graph.instagram.com', async () => {
  const done = withEnv({ META_APP_ID: 'app', META_APP_SECRET: 's', META_IG_LOGIN_CONFIG_ID: 'cfg' });
  const { instagram } = await import('../_shared/adapters/instagram.ts');
  const f = stubFetch([[/\/1\/media\?/, { id: 'c1' }]]);
  try {
    await instagram.publish({ post: { caption: 'x', options: {} } as never, video: { url: 'u' } as never, token: 'T', meta: { igUserId: '1' }, resume: {} });
    assert(f.calls[0].startsWith('https://graph.instagram.com/'));
    assertEquals(new URL(f.calls[0]).searchParams.has('appsecret_proof'), false);
  } finally { f.restore(); done(); }
});
Deno.test('facebook: stays dry-run until a Facebook Login for Business configuration is set', async () => {
  const done = withEnv({ META_APP_ID: 'app', META_APP_SECRET: 's' });
  const { facebook } = await import('../_shared/adapters/facebook.ts');
  assertEquals(await facebook.missingConfig!(), ['META_FB_LOGIN_CONFIG_ID']);
  Deno.env.set('META_FB_LOGIN_CONFIG_ID', 'fbcfg');
  assertEquals(await facebook.missingConfig!(), []);
  const u = new URL(await facebook.authUrl({ state: 's', redirectUri: 'https://cb/facebook' } as never));
  assertEquals(u.searchParams.get('config_id'), 'fbcfg'); assertEquals(u.searchParams.has('scope'), false);
  done();
});

Deno.test('app return links: GitHub Pages, Cloudflare Pages (incl. previews) and ANTZY_APP_ORIGINS only', async () => {
  Deno.env.set('ANTZY_CONFIG_ENV_ONLY', '1'); Deno.env.delete('ANTZY_APP_URL'); Deno.env.delete('ANTZY_APP_ORIGINS');
  const { appUrl, isAllowedApp, DEFAULT_APP_URL } = await import('../_shared/env.ts');
  try {
    assertEquals(await appUrl(), DEFAULT_APP_URL);
    assertEquals(await appUrl('https://ajxtsl-cmyk.github.io/reels-coach/index.html'), 'https://ajxtsl-cmyk.github.io/reels-coach/');
    assertEquals(await appUrl('https://antzy.pages.dev/'), 'https://antzy.pages.dev/');
    assertEquals(await appUrl('https://3f2a1b.antzy.pages.dev/'), 'https://3f2a1b.antzy.pages.dev/');
    for (const bad of ['https://evil.com/', 'https://antzy.pages.dev.evil.com/', 'https://a.b.antzy.pages.dev/', 'http://antzy.pages.dev/', 'https://other.pages.dev/', 'https://ajxtsl-cmyk.github.io/other/', 'https://x@antzy.pages.dev/', 'javascript:alert(1)', ''])
      assertEquals(await isAllowedApp(bad), false, bad);
    assertEquals(await appUrl('https://evil.com/'), DEFAULT_APP_URL);
    Deno.env.set('ANTZY_APP_ORIGINS', 'https://app.antzy.my, https://*.antzy-2.pages.dev');
    assert(await isAllowedApp('https://app.antzy.my/'));
    assert(await isAllowedApp('https://abc.antzy-2.pages.dev/'));
    assertEquals(await isAllowedApp('https://antzy-2.pages.dev/'), false);
  } finally { Deno.env.delete('ANTZY_APP_ORIGINS'); Deno.env.delete('ANTZY_CONFIG_ENV_ONLY'); }
});
