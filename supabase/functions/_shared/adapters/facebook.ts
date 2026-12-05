// Facebook Page reels via the Graph API and Facebook Login for Business. With a configuration (META_FB_LOGIN_CONFIG_ID) the
// login returns a Business Integration System User token (never expires); /me/accounts then gives the shared Page's token.
// Without a configuration it falls back to a scope-based login and a long-lived user token.
// Docs: https://developers.facebook.com/docs/facebook-login/facebook-login-for-business ·
//       https://developers.facebook.com/docs/business-management-apis/system-users/guides/api-calls/ (Pages API)
import { cfg } from '../env.ts';
import { PERMISSIONS } from '../limits.js';
import { fetchJson } from '../http.ts';
import { hmacHex } from '../crypto.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter } from './types.ts';
const V = async () => (await cfg('FB_GRAPH_VERSION')) || 'v27.0';
const configId = async () => (await cfg('META_FB_LOGIN_CONFIG_ID')) || (await cfg('META_LOGIN_CONFIG_ID'));
/** appsecret_proof for a token, so calls work when "Require app secret" is on in the Meta app. */
async function proof(token: string) { const s = await cfg('META_APP_SECRET'); return s ? await hmacHex(s, token) : ''; }
const SCOPES = PERMISSIONS.facebook.map(p => p.scope);
function check(r: { ok: boolean; status: number; body: any }, what: string) {
  if (r.ok && !r.body?.error) return r.body;
  const e = r.body?.error || {}, msg = `${what}: ${e.message || r.status}`;
  if (e.code === 190 || r.status === 401) throw new AuthError(msg);
  if ([4, 17, 32, 341, 368].includes(e.code)) throw new LimitError(msg);
  throw new Error(msg);
}
export const facebook: NetworkAdapter = {
  network: 'facebook', requiredConfig: ['META_APP_ID', 'META_APP_SECRET', 'META_FB_LOGIN_CONFIG_ID'],
  // New Meta apps use Facebook Login for Business, which needs a configuration; stay dry-run until it exists.
  async missingConfig() {
    const out: string[] = [];
    for (const n of ['META_APP_ID', 'META_APP_SECRET']) if (!(await cfg(n))) out.push(n);
    if (!(await configId())) out.push('META_FB_LOGIN_CONFIG_ID');
    return out;
  },
  async authUrl({ state, redirectUri }) {
    const id = await cfg('META_APP_ID'); if (!id) throw new SetupError('META_APP_ID is not set');
    const cfgId = await configId(); // Facebook Login for Business configuration (recommended)
    const u = new URL(`https://www.facebook.com/${await V()}/dialog/oauth`);
    const p: Record<string, string> = { client_id: id, redirect_uri: redirectUri, state, response_type: 'code' };
    if (cfgId) p.config_id = cfgId; else p.scope = SCOPES.join(',');
    u.search = new URLSearchParams(p).toString(); return u.toString();
  },
  async exchange({ code, redirectUri }) {
    const v = await V(), id = await cfg('META_APP_ID'), secret = await cfg('META_APP_SECRET');
    if (!id || !secret) throw new SetupError('Meta app keys are not set');
    const t = check(await fetchJson(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirectUri, code })), 'Token');
    // A system-user token from a configuration has no expiry; only a user token needs the long-lived exchange.
    const long = t.expires_in ? check(await fetchJson(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: t.access_token })), 'Long-lived token') : t;
    const pages = check(await fetchJson(`https://graph.facebook.com/${v}/me/accounts?` + new URLSearchParams({ fields: 'id,name,access_token,followers_count,tasks', access_token: long.access_token, appsecret_proof: await proof(long.access_token) })), 'Pages');
    const page = (pages.data || [])[0];
    if (!page) throw new Error('No Facebook Page found on this login. Antzy posts to a Page you manage.');
    // A Page token taken from a long-lived user token does not expire.
    return { accessToken: page.access_token, refreshToken: null, expiresAt: null, account: { id: page.id, name: page.name, kind: 'page', followers: page.followers_count ?? null },
      scopes: SCOPES, meta: { pageId: page.id, pages: (pages.data || []).map((p: any) => ({ id: p.id, name: p.name })) } };
  },
  async publish(i) {
    const v = await V(), tok = i.token, page = i.meta.pageId;
    let videoId = i.resume.videoId as string | undefined;
    if (!videoId) {
      if (!i.video) throw new Error('No video attached');
      const start = check(await fetchJson(`https://graph.facebook.com/${v}/${page}/video_reels`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ upload_phase: 'start', access_token: tok, appsecret_proof: await proof(tok) }) }), 'Start upload');
      videoId = start.video_id;
      check(await fetchJson(start.upload_url || `https://rupload.facebook.com/video-upload/${v}/${videoId}`, { method: 'POST', headers: { Authorization: `OAuth ${tok}`, file_url: i.video.url } }), 'Upload');
      check(await fetchJson(`https://graph.facebook.com/${v}/${page}/video_reels?` + new URLSearchParams({ upload_phase: 'finish', video_id: videoId!, video_state: 'PUBLISHED', description: i.post.caption, access_token: tok, appsecret_proof: await proof(tok) }), { method: 'POST' }), 'Finish');
      return { state: 'processing', resume: { videoId }, checkAfterSec: 30 };
    }
    const st = check(await fetchJson(`https://graph.facebook.com/${v}/${videoId}?fields=status&access_token=${encodeURIComponent(tok)}&appsecret_proof=${await proof(tok)}`), 'Status');
    const s = st.status || {};
    if (s.video_status === 'error' || s.processing_phase?.status === 'error') throw new Error('Facebook could not process the video');
    if (s.publishing_phase?.status === 'complete' || s.video_status === 'ready') return { state: 'posted', networkPostId: videoId, url: `https://www.facebook.com/reel/${videoId}` };
    return { state: 'processing', resume: i.resume, checkAfterSec: 30 };
  },
  async insights({ networkPostId, token }) {
    const v = await V(), tok = encodeURIComponent(token) + '&appsecret_proof=' + (await proof(token));
    const base = await fetchJson(`https://graph.facebook.com/${v}/${networkPostId}?fields=likes.summary(true),comments.summary(true),length&access_token=${tok}`);
    const b = check(base, 'Video');
    const ins = await fetchJson(`https://graph.facebook.com/${v}/${networkPostId}/video_insights?metric=blue_reels_play_count,post_impressions_unique,post_video_avg_time_watched&access_token=${tok}`);
    const m: Record<string, number> = {};
    if (ins.ok) (ins.body.data || []).forEach((x: any) => { m[x.name] = x.values?.[0]?.value; });
    return { views: m.blue_reels_play_count ?? null, reach: m.post_impressions_unique ?? null, likes: b.likes?.summary?.total_count ?? null,
      comments: b.comments?.summary?.total_count ?? null, avgWatchSec: m.post_video_avg_time_watched != null ? m.post_video_avg_time_watched / 1000 : null, lengthSec: b.length ?? null };
  }
};
