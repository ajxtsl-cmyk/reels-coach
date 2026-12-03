// Facebook Page reels via the Graph API (Facebook Login for Business). Page publishing permissions are NOT confirmed in the
// spec: verify scopes and the Reels Publishing API against Meta's Pages docs before going live.
import { cfg } from '../env.ts';
import { fetchJson } from '../http.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter } from './types.ts';
const V = async () => (await cfg('FB_GRAPH_VERSION')) || 'v23.0';
const SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'read_insights', 'business_management'];
function check(r: { ok: boolean; status: number; body: any }, what: string) {
  if (r.ok && !r.body?.error) return r.body;
  const e = r.body?.error || {}, msg = `${what}: ${e.message || r.status}`;
  if (e.code === 190 || r.status === 401) throw new AuthError(msg);
  if ([4, 17, 32, 341, 368].includes(e.code)) throw new LimitError(msg);
  throw new Error(msg);
}
export const facebook: NetworkAdapter = {
  network: 'facebook', requiredConfig: ['META_APP_ID', 'META_APP_SECRET'],
  async authUrl({ state, redirectUri }) {
    const id = await cfg('META_APP_ID'); if (!id) throw new SetupError('META_APP_ID is not set');
    const cfgId = await cfg('META_LOGIN_CONFIG_ID'); // Facebook Login for Business configuration, if used
    const u = new URL(`https://www.facebook.com/${await V()}/dialog/oauth`);
    const p: Record<string, string> = { client_id: id, redirect_uri: redirectUri, state, response_type: 'code' };
    if (cfgId) p.config_id = cfgId; else p.scope = SCOPES.join(',');
    u.search = new URLSearchParams(p).toString(); return u.toString();
  },
  async exchange({ code, redirectUri }) {
    const v = await V(), id = await cfg('META_APP_ID'), secret = await cfg('META_APP_SECRET');
    if (!id || !secret) throw new SetupError('Meta app keys are not set');
    const t = check(await fetchJson(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: redirectUri, code })), 'Token');
    const long = check(await fetchJson(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: t.access_token })), 'Long-lived token');
    const pages = check(await fetchJson(`https://graph.facebook.com/${v}/me/accounts?fields=id,name,access_token,followers_count&access_token=${encodeURIComponent(long.access_token)}`), 'Pages');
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
      const start = check(await fetchJson(`https://graph.facebook.com/${v}/${page}/video_reels`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ upload_phase: 'start', access_token: tok }) }), 'Start upload');
      videoId = start.video_id;
      check(await fetchJson(start.upload_url || `https://rupload.facebook.com/video-upload/${v}/${videoId}`, { method: 'POST', headers: { Authorization: `OAuth ${tok}`, file_url: i.video.url } }), 'Upload');
      check(await fetchJson(`https://graph.facebook.com/${v}/${page}/video_reels?` + new URLSearchParams({ upload_phase: 'finish', video_id: videoId!, video_state: 'PUBLISHED', description: i.post.caption, access_token: tok }), { method: 'POST' }), 'Finish');
      return { state: 'processing', resume: { videoId }, checkAfterSec: 30 };
    }
    const st = check(await fetchJson(`https://graph.facebook.com/${v}/${videoId}?fields=status&access_token=${encodeURIComponent(tok)}`), 'Status');
    const s = st.status || {};
    if (s.video_status === 'error' || s.processing_phase?.status === 'error') throw new Error('Facebook could not process the video');
    if (s.publishing_phase?.status === 'complete' || s.video_status === 'ready') return { state: 'posted', networkPostId: videoId, url: `https://www.facebook.com/reel/${videoId}` };
    return { state: 'processing', resume: i.resume, checkAfterSec: 30 };
  },
  async insights({ networkPostId, token }) {
    const v = await V(), tok = encodeURIComponent(token);
    const base = await fetchJson(`https://graph.facebook.com/${v}/${networkPostId}?fields=likes.summary(true),comments.summary(true),length&access_token=${tok}`);
    const b = check(base, 'Video');
    const ins = await fetchJson(`https://graph.facebook.com/${v}/${networkPostId}/video_insights?metric=blue_reels_play_count,post_impressions_unique,post_video_avg_time_watched&access_token=${tok}`);
    const m: Record<string, number> = {};
    if (ins.ok) (ins.body.data || []).forEach((x: any) => { m[x.name] = x.values?.[0]?.value; });
    return { views: m.blue_reels_play_count ?? null, reach: m.post_impressions_unique ?? null, likes: b.likes?.summary?.total_count ?? null,
      comments: b.comments?.summary?.total_count ?? null, avgWatchSec: m.post_video_avg_time_watched != null ? m.post_video_avg_time_watched / 1000 : null, lengthSec: b.length ?? null };
  }
};
