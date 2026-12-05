// Instagram reels, trial reels and insights. Two login setups:
//  • Unified Login (default for new Meta apps): Facebook Login for Business with a config_id, Meta app ID/secret,
//    a Business Integration System User access token, host graph.facebook.com, instagram_* permissions.
//    https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started
//  • Instagram Login (older apps that still have an Instagram app ID): host graph.instagram.com, instagram_business_*.
// The setup used is stored on each connection (meta.flow), so existing connections keep working if the app changes.
import { cfg } from '../env.ts';
import { PERMISSIONS } from '../limits.js';
import { fetchJson } from '../http.ts';
import { hmacHex } from '../crypto.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter, type PublishInput, type PublishResult } from './types.ts';

const UNIFIED = ['META_APP_ID', 'META_APP_SECRET', 'META_IG_LOGIN_CONFIG_ID'];
const LEGACY = ['IG_APP_ID', 'IG_APP_SECRET'];
const V = async () => (await cfg('IG_GRAPH_VERSION')) || 'v27.0';
export type IgFlow = 'unified' | 'instagram_login';

async function has(names: string[]) { for (const n of names) if (!(await cfg(n))) return false; return true; }
/** Which setup new connections use: Unified Login when its three settings exist, else Instagram Login, else none. */
export async function igFlow(): Promise<IgFlow | null> {
  if (await has(UNIFIED)) return 'unified';
  if (await has(LEGACY)) return 'instagram_login';
  return null;
}
export function scopesFor(flow: IgFlow) { return PERMISSIONS[flow === 'unified' ? 'instagram' : 'instagram_login'].map((p: { scope: string }) => p.scope); }
const host = (flow: IgFlow) => flow === 'unified' ? 'https://graph.facebook.com' : 'https://graph.instagram.com';
const flowOf = (meta: Record<string, any>): IgFlow => meta?.flow === 'unified' ? 'unified' : 'instagram_login';

function check(r: { ok: boolean; status: number; body: any }, what: string) {
  if (r.ok && !r.body?.error) return r.body;
  const e = r.body?.error || {}, msg = `${what}: ${e.message || r.status}`;
  if (e.code === 190 || e.code === 102 || r.status === 401) throw new AuthError(msg);
  if ([4, 9, 17, 32, 613].includes(e.code) || e.error_subcode === 2207042) throw new LimitError(msg);
  throw new Error(msg);
}
/** Graph call with the token, plus appsecret_proof on graph.facebook.com (works whether or not "Require app secret" is on). */
async function graph(flow: IgFlow, path: string, token: string, init: RequestInit = {}, params: Record<string, string> = {}) {
  const v = await V(), q = new URLSearchParams({ ...params, access_token: token });
  if (flow === 'unified') { const secret = await cfg('META_APP_SECRET'); if (secret) q.set('appsecret_proof', await hmacHex(secret, token)); }
  return fetchJson(`${host(flow)}/${v}/${path}?${q}`, init);
}

export const instagram: NetworkAdapter & { missingConfig(): Promise<string[]> } = {
  network: 'instagram', requiredConfig: UNIFIED,
  async missingConfig() {
    if (await igFlow()) return [];
    const out: string[] = []; for (const n of UNIFIED) if (!(await cfg(n))) out.push(n);
    return out;
  },
  async authUrl({ state, redirectUri }) {
    const flow = await igFlow();
    if (flow === 'unified') {
      // Facebook Login for Business dialog. Permissions and assets come from the configuration, so no scope here.
      const u = new URL('https://www.facebook.com/dialog/oauth');
      u.search = new URLSearchParams({ client_id: (await cfg('META_APP_ID'))!, config_id: (await cfg('META_IG_LOGIN_CONFIG_ID'))!, redirect_uri: redirectUri,
        response_type: 'code', state }).toString();
      return u.toString();
    }
    if (flow === 'instagram_login') {
      const u = new URL('https://www.instagram.com/oauth/authorize');
      u.search = new URLSearchParams({ client_id: (await cfg('IG_APP_ID'))!, redirect_uri: redirectUri, response_type: 'code', scope: scopesFor(flow).join(','), state }).toString();
      return u.toString();
    }
    throw new SetupError('Instagram login is not set up yet');
  },
  async exchange({ code, redirectUri }) {
    const flow = await igFlow();
    if (flow === 'unified') {
      const v = await V(), id = (await cfg('META_APP_ID'))!, secret = (await cfg('META_APP_SECRET'))!;
      const t = check(await fetchJson(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirectUri, code })), 'Token');
      const tok = t.access_token as string;
      const me = check(await graph(flow, 'me', tok, {}, { fields: 'client_business_id' }), 'Business');
      const list = check(await graph(flow, 'me/assigned_instagram_accounts', tok, {}, { fields: 'id,username' }), 'Instagram accounts');
      const accounts = (list.data || []) as { id: string; username?: string }[];
      if (!accounts.length) throw new Error('No Instagram professional account was shared. Connect again and pick your Instagram account.');
      const ig = accounts[0];
      const prof = await graph(flow, ig.id, tok, {}, { fields: 'username,followers_count' });
      const followers = prof.ok ? (prof.body?.followers_count ?? null) : null;
      return { accessToken: tok, refreshToken: null, expiresAt: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
        account: { id: String(ig.id), name: '@' + (prof.body?.username || ig.username || ig.id), kind: 'professional', followers }, scopes: scopesFor(flow),
        trialReelsEligible: followers == null ? null : followers >= 1000,
        meta: { flow, igUserId: String(ig.id), clientBusinessId: me.client_business_id || null, accounts: accounts.map(a => ({ id: String(a.id), username: a.username || null })) } };
    }
    if (flow === 'instagram_login') {
      const id = (await cfg('IG_APP_ID'))!, secret = (await cfg('IG_APP_SECRET'))!;
      const short = check(await fetchJson('https://api.instagram.com/oauth/access_token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'authorization_code', redirect_uri: redirectUri, code }) }), 'Token');
      const s = short.data ? short.data[0] : short;
      const long = check(await fetchJson(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(secret)}&access_token=${encodeURIComponent(s.access_token)}`), 'Long-lived token');
      const me = check(await graph(flow, 'me', long.access_token, {}, { fields: 'user_id,username,account_type,followers_count' }), 'Profile');
      const followers = me.followers_count ?? null;
      return { accessToken: long.access_token, refreshToken: null, expiresAt: new Date(Date.now() + (long.expires_in || 5184000) * 1000).toISOString(),
        account: { id: String(me.user_id || s.user_id), name: '@' + me.username, kind: me.account_type, followers }, scopes: scopesFor(flow),
        // Instagram decides trial-reel eligibility; 1,000 followers is a reported minimum, so treat it as a hint only.
        trialReelsEligible: followers == null ? null : followers >= 1000, meta: { flow, igUserId: String(me.user_id || s.user_id) } };
    }
    throw new SetupError('Instagram login is not set up yet');
  },
  async refresh({ accessToken, meta }) {
    // Unified Login tokens are set to never expire in the configuration; if one does expire, the client connects again.
    if (flowOf(meta) === 'unified') throw new AuthError('Instagram login expired. Connect again.');
    const r = check(await fetchJson(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(accessToken)}`), 'Refresh');
    return { accessToken: r.access_token, expiresAt: new Date(Date.now() + (r.expires_in || 5184000) * 1000).toISOString() };
  },
  async publish(i: PublishInput): Promise<PublishResult> {
    const flow = flowOf(i.meta), ig = i.meta.igUserId, json = { method: 'POST', headers: { 'Content-Type': 'application/json' } };
    let container = i.resume.containerId as string | undefined;
    if (!container) {
      if (!i.video) throw new Error('No video attached');
      const body: Record<string, unknown> = { media_type: 'REELS', video_url: i.video.url, caption: i.post.caption, share_to_feed: i.post.options.shareToFeed !== false };
      if (i.post.options.trialReel) body.trial_params = { graduation_strategy: i.post.options.trialGraduation === 'auto' ? 'SS_PERFORMANCE' : 'MANUAL' };
      const r = check(await graph(flow, `${ig}/media`, i.token, { ...json, body: JSON.stringify(body) }), 'Create reel');
      container = r.id;
      return { state: 'processing', resume: { containerId: container }, checkAfterSec: 30 };
    }
    const st = check(await graph(flow, container, i.token, {}, { fields: 'status_code,status' }), 'Reel status');
    if (st.status_code === 'IN_PROGRESS') return { state: 'processing', resume: i.resume, checkAfterSec: 30 };
    if (st.status_code !== 'FINISHED') throw new Error('Instagram could not process the video: ' + (st.status || st.status_code));
    const pub = check(await graph(flow, `${ig}/media_publish`, i.token, { ...json, body: JSON.stringify({ creation_id: container }) }), 'Publish');
    const pl = await graph(flow, pub.id, i.token, {}, { fields: 'permalink' });
    return { state: 'posted', networkPostId: pub.id, url: pl.body?.permalink || null };
  },
  async insights({ networkPostId, token, meta }) {
    const flow = flowOf(meta);
    const r = await graph(flow, `${networkPostId}/insights`, token, {}, { metric: 'views,reach,likes,comments,shares,saved,ig_reels_avg_watch_time' });
    const m: Record<string, number> = {};
    (check(r, 'Insights').data || []).forEach((x: any) => { m[x.name] = x.values?.[0]?.value ?? x.total_value?.value; });
    let skip: number | null = null; // share of views skipped in the first 3 s; may be empty for low reach → show a dash, never 0
    const s = await graph(flow, `${networkPostId}/insights`, token, {}, { metric: 'reels_skip_rate' });
    if (s.ok && s.body?.data?.[0]) { const val = s.body.data[0].values?.[0]?.value ?? s.body.data[0].total_value?.value; if (val != null) skip = Number(val); }
    return { views: m.views ?? null, reach: m.reach ?? null, likes: m.likes ?? null, comments: m.comments ?? null, shares: m.shares ?? null, saves: m.saved ?? null,
      avgWatchSec: m.ig_reels_avg_watch_time != null ? m.ig_reels_avg_watch_time / 1000 : null, skipRate: skip };
  }
};
