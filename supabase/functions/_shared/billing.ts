// Stripe Checkout in ringgit (MYR). Test mode only unless ANTZY_BILLING_LIVE=true is set deliberately.
import { cfg } from './env.ts';
import { hmacHex, safeEqual } from './crypto.ts';
export async function stripeKey(): Promise<{ key: string | null; reason?: string }> {
  const key = await cfg('STRIPE_SECRET_KEY');
  if (!key) return { key: null, reason: 'not_configured' };
  if ((key.startsWith('sk_live_') || key.startsWith('rk_live_')) && (await cfg('ANTZY_BILLING_LIVE')) !== 'true') return { key: null, reason: 'live_key_blocked' };
  return { key };
}
function form(o: Record<string, unknown>, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(o)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v == null) continue;
    if (typeof v === 'object' && !Array.isArray(v)) form(v as Record<string, unknown>, key, out);
    else if (Array.isArray(v)) v.forEach((x, i) => typeof x === 'object' ? form(x as Record<string, unknown>, `${key}[${i}]`, out) : out.append(`${key}[${i}]`, String(x)));
    else out.append(key, String(v));
  }
  return out;
}
export async function stripe(key: string, path: string, body?: Record<string, unknown>, method = 'POST') {
  const r = await fetch('https://api.stripe.com/v1/' + path, { method, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: body ? form(body) : undefined });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Stripe error'); return j;
}
// Inline price_data: no Stripe products or prices are created in the account ahead of time.
export function checkoutBody(p: { plan: { code: string; name: string; price_myr_cents: number; interval: string; trial_days: number }; ownerId: string; email: string; customerId?: string | null; successUrl: string; cancelUrl: string }) {
  return {
    mode: 'subscription', client_reference_id: p.ownerId, ...(p.customerId ? { customer: p.customerId } : { customer_email: p.email }),
    line_items: [{ quantity: 1, price_data: { currency: 'myr', unit_amount: p.plan.price_myr_cents, recurring: { interval: p.plan.interval }, product_data: { name: `Antzy ${p.plan.name}` } } }],
    subscription_data: { trial_period_days: p.plan.trial_days || undefined, metadata: { owner_id: p.ownerId, plan: p.plan.code } },
    metadata: { owner_id: p.ownerId, plan: p.plan.code }, allow_promotion_codes: true,
    success_url: p.successUrl, cancel_url: p.cancelUrl
  };
}
export async function verifyWebhook(payload: string, header: string | null, secret: string, toleranceSec = 300) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map(x => x.split('=') as [string, string]));
  const t = parts.t; if (!t) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${t}.${payload}`);
  return header.split(',').filter(x => x.startsWith('v1=')).some(x => safeEqual(x.slice(3), expected));
}
