// The publishing worker's decision logic, written against a Store interface so it can be unit-tested without a database.
import { RULES } from './limits.js';
import { adapterFor, AuthError, LimitError, SetupError, type Network, type NetworkAdapter, type PostRow, type VideoRef } from './adapters/index.ts';
export interface Conn { id: string; owner_id: string; network: Network; mode: 'live' | 'sandbox'; status: string; account_name: string | null; trial_reels_eligible: boolean | null }
export interface TokenRow { access: string | null; refresh: string | null; expiresAt: string | null; meta: Record<string, any> }
export interface Store {
  connection(owner: string, network: Network): Promise<Conn | null>;
  token(conn: Conn): Promise<TokenRow | null>;
  saveToken(conn: Conn, t: { accessToken?: string; refreshToken?: string | null; expiresAt?: string | null }): Promise<void>;
  setConnStatus(connId: string, status: string, error?: string | null): Promise<void>;
  video(videoId: string): Promise<VideoRef | null>;
  countPosted(owner: string | null, network: Network, sinceIso: string): Promise<number>;
  lastPostedAt(owner: string, network: Network): Promise<string | null>;
  updatePost(id: string, patch: Record<string, unknown>): Promise<void>;
  videoPosted(videoId: string): Promise<void>;
  notify(owner: string, kind: string, message: string, action?: string, ref?: string): Promise<void>;
  log(owner: string, postId: string, network: Network, event: string, detail?: unknown): Promise<void>;
  config(name: string): Promise<string | null>;
}
export type Post = PostRow & { video_id: string | null; attempts: number; scheduled_at: string | null };
const NAME: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube' };
const iso = (ms: number) => new Date(ms).toISOString();

export async function processPost(post: Post, store: Store, pick: (n: Network, m: 'live' | 'sandbox') => NetworkAdapter = adapterFor, now = Date.now()): Promise<string> {
  const net = post.network, nm = NAME[net], resume = (post.publish_state || {}).resume || {};
  const conn = await store.connection(post.owner_id, net);
  if (!conn || conn.status === 'disconnected') {
    await store.updatePost(post.id, { status: 'held', locked_at: null, last_error: `${nm} is not connected` });
    await store.notify(post.owner_id, 'connect', `Your ${nm} post is waiting: connect ${nm} and approve it again.`, `connect:${net}`, post.id);
    await store.log(post.owner_id, post.id, net, 'held_not_connected');
    return 'held';
  }
  if (conn.status === 'needs_reconnect') {
    await store.updatePost(post.id, { status: 'needs_reconnect', locked_at: null, last_error: `${nm} needs reconnecting` });
    await store.notify(post.owner_id, 'reconnect', `${nm} logged Antzy out. Reconnect to send your post.`, `reconnect:${net}`, post.id);
    return 'needs_reconnect';
  }
  // limits and spacing only before the first call to the network
  if (!resume || Object.keys(resume).length === 0) {
    const daily = Number(await store.config(`DAILY_LIMIT_${net.toUpperCase()}`)) || RULES[net].dailyLimit;
    if (await store.countPosted(post.owner_id, net, iso(now - 864e5)) >= daily) {
      await store.updatePost(post.id, { status: 'held', locked_at: null, last_error: `Daily ${nm} limit reached (${daily} posts in 24 hours)` });
      await store.notify(post.owner_id, 'limit', `${nm} allows ${daily} posts a day and you have reached it. Approve this post again tomorrow.`, `retry:${post.id}`, post.id);
      return 'held';
    }
    if (net === 'youtube' && conn.mode === 'live') {
      const appCap = Number(await store.config('YOUTUBE_APP_DAILY_UPLOADS')) || 90;
      if (await store.countPosted(null, net, iso(now - 864e5)) >= appCap) {
        await store.updatePost(post.id, { status: 'held', locked_at: null, last_error: 'YouTube upload quota for today is used up' });
        await store.notify(post.owner_id, 'limit', 'YouTube’s daily upload allowance for Antzy is used up. Approve the post again tomorrow.', `retry:${post.id}`, post.id);
        return 'held';
      }
    }
    const gapMin = Number(await store.config('MIN_GAP_MINUTES')) || 30;
    const last = await store.lastPostedAt(post.owner_id, net);
    if (last && now - Date.parse(last) < gapMin * 6e4) {
      const at = iso(Date.parse(last) + gapMin * 6e4);
      await store.updatePost(post.id, { status: 'approved', locked_at: null, scheduled_at: at, post_now: false, publish_state: { note: `Spaced out: another ${nm} post went out less than ${gapMin} minutes ago.` } });
      await store.log(post.owner_id, post.id, net, 'spaced', { until: at });
      return 'spaced';
    }
    if (net === 'instagram' && post.options?.trialReel && conn.trial_reels_eligible === false) {
      const fallback = (await store.config('TRIAL_REEL_FALLBACK')) || 'hold';
      if (fallback === 'hold') {
        await store.updatePost(post.id, { status: 'held', locked_at: null, last_error: 'This Instagram account cannot post trial reels yet' });
        await store.notify(post.owner_id, 'trial', 'Instagram does not allow trial reels on this account yet. Post it as a normal reel instead?', `edit:${post.id}`, post.id);
        return 'held';
      }
      post = { ...post, options: { ...post.options, trialReel: false } };
    }
  }
  const adapter = pick(net, conn.mode);
  try {
    let token = '', meta: Record<string, any> = {};
    if (conn.mode === 'live') {
      const t = await store.token(conn);
      if (!t || !t.access) throw new AuthError('No saved login');
      token = t.access; meta = t.meta || {};
      if (t.expiresAt && Date.parse(t.expiresAt) - now < 5 * 6e4) {
        if (!adapter.refresh) throw new AuthError('Login expired');
        const r = await adapter.refresh({ refreshToken: t.refresh, accessToken: t.access, meta });
        await store.saveToken(conn, r); token = r.accessToken || token;
      }
    }
    const video = post.video_id ? await store.video(post.video_id) : null;
    if (conn.mode === 'live' && !video) throw new Error('The video file is missing. Upload it again.');
    const r = await adapter.publish({ post, video, token, meta, resume });
    if (r.state === 'processing') {
      await store.updatePost(post.id, { status: 'publishing', locked_at: null, publish_state: { resume: r.resume, next_check_at: iso(now + (r.checkAfterSec || 30) * 1000), note: r.note || null } });
      await store.log(post.owner_id, post.id, net, 'processing', r.resume);
      return 'processing';
    }
    await store.updatePost(post.id, { status: 'posted', network_post_id: r.networkPostId, network_url: r.url || null, posted_at: iso(now), dry_run: conn.mode === 'sandbox',
      locked_at: null, last_error: null, publish_state: { note: r.note || null } });
    if (post.video_id) await store.videoPosted(post.video_id);
    await store.log(post.owner_id, post.id, net, conn.mode === 'sandbox' ? 'posted_simulated' : 'posted', { id: r.networkPostId });
    return conn.mode === 'sandbox' ? 'posted_simulated' : 'posted';
  } catch (e) {
    const msg = (e as Error).message || String(e);
    if (e instanceof AuthError) {
      await store.setConnStatus(conn.id, 'needs_reconnect', msg);
      await store.updatePost(post.id, { status: 'needs_reconnect', locked_at: null, last_error: msg });
      await store.notify(post.owner_id, 'reconnect', `${nm} logged Antzy out. Reconnect to send your post.`, `reconnect:${net}`, post.id);
      return 'needs_reconnect';
    }
    if (e instanceof LimitError || e instanceof SetupError) {
      await store.updatePost(post.id, { status: 'held', locked_at: null, last_error: msg });
      await store.notify(post.owner_id, e instanceof SetupError ? 'setup' : 'limit', e instanceof SetupError ? `${nm} posting is not switched on yet (${msg}).` : `${nm} says a limit was reached: ${msg}. Approve the post again later.`, `retry:${post.id}`, post.id);
      return 'held';
    }
    const maxTries = Number(await store.config('MAX_PUBLISH_ATTEMPTS')) || 3;
    if ((post.attempts || 1) < maxTries) {
      await store.updatePost(post.id, { status: 'approved', locked_at: null, scheduled_at: iso(now + 5 * 6e4 * (post.attempts || 1)), post_now: false, last_error: msg });
      await store.log(post.owner_id, post.id, net, 'retry_scheduled', { msg });
      return 'retry';
    }
    await store.updatePost(post.id, { status: 'failed', locked_at: null, last_error: msg });
    await store.notify(post.owner_id, 'failed', `Your ${nm} post failed: ${msg}`, `retry:${post.id}`, post.id);
    await store.log(post.owner_id, post.id, net, 'failed', { msg });
    return 'failed';
  }
}
