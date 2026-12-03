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

Deno.test('instagram asks only for basic, publish and insights (no comment management)', async () => {
  Deno.env.set('IG_APP_ID', 'test-app');
  const { instagram } = await import('../_shared/adapters/instagram.ts');
  const scope = new URL(await instagram.authUrl({ state: 's', redirectUri: 'https://example.test/cb' } as never)).searchParams.get('scope');
  assertEquals(scope, 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights');
  Deno.env.delete('IG_APP_ID');
});
