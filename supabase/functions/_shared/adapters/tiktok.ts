// TikTok Login Kit + Content Posting API (Direct Post). Until the app passes TikTok's audit, posts must be SELF_ONLY (private).
import { cfg } from '../env.ts';
import { PERMISSIONS } from '../limits.js';
import { fetchJson } from '../http.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter } from './types.ts';
const API = 'https://open.tiktokapis.com/v2';
const SCOPES = PERMISSIONS.tiktok.map(p => p.scope);
function check(r: { ok: boolean; status: number; body: any }, what: string) {
  const e = r.body?.error;
  if (r.ok && (!e || e.code === 'ok')) return r.body;
  const msg = `${what}: ${e?.message || e?.code || r.body?.error_description || r.status}`;
  if (r.status === 401 || ['access_token_invalid', 'scope_not_authorized', 'invalid_grant'].includes(e?.code || r.body?.error)) throw new AuthError(msg);
  if (r.status === 429 || ['rate_limit_exceeded', 'spam_risk_too_many_posts', 'spam_risk_user_banned_from_posting', 'reached_active_user_cap'].includes(e?.code)) throw new LimitError(msg);
  throw new Error(msg);
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json; charset=UTF-8' });
export const tiktok: NetworkAdapter = {
  network: 'tiktok', requiredConfig: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
  async authUrl({ state, redirectUri }) {
    const key = await cfg('TIKTOK_CLIENT_KEY'); if (!key) throw new SetupError('TIKTOK_CLIENT_KEY is not set');
    const u = new URL('https://www.tiktok.com/v2/auth/authorize/');
    u.search = new URLSearchParams({ client_key: key, scope: SCOPES.join(','), response_type: 'code', redirect_uri: redirectUri, state }).toString();
    return u.toString();
  },
  async exchange({ code, redirectUri }) {
    const key = await cfg('TIKTOK_CLIENT_KEY'), secret = await cfg('TIKTOK_CLIENT_SECRET');
    if (!key || !secret) throw new SetupError('TikTok app keys are not set');
    const t = check(await fetchJson('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: key, client_secret: secret, code, grant_type: 'authorization_code', redirect_uri: redirectUri }) }), 'Token');
    const me = check(await fetchJson(`${API}/user/info/?fields=open_id,display_name,follower_count`, { headers: auth(t.access_token) }), 'Profile');
    const u = me.data?.user || {};
    return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      account: { id: t.open_id, name: u.display_name || 'TikTok account', followers: u.follower_count ?? null }, scopes: String(t.scope || '').split(','), meta: { openId: t.open_id } };
  },
  async refresh({ refreshToken }) {
    const key = await cfg('TIKTOK_CLIENT_KEY'), secret = await cfg('TIKTOK_CLIENT_SECRET');
    const t = check(await fetchJson('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: key!, client_secret: secret!, grant_type: 'refresh_token', refresh_token: refreshToken! }) }), 'Refresh');
    return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000).toISOString() };
  },
  async publish(i) {
    const o = i.post.options || {};
    let publishId = i.resume.publishId as string | undefined;
    if (!publishId) {
      if (!i.video) throw new Error('No video attached');
      const ci = check(await fetchJson(`${API}/post/publish/creator_info/query/`, { method: 'POST', headers: auth(i.token) }), 'Creator info').data;
      const audited = (await cfg('TIKTOK_AUDITED')) === 'true';
      let privacy = o.privacy as string;
      if (!audited) privacy = 'SELF_ONLY';
      if (!privacy || !(ci.privacy_level_options || []).includes(privacy)) throw new Error('Choose a TikTok privacy setting that this account allows: ' + (ci.privacy_level_options || []).join(', '));
      if (i.video.durationSec && ci.max_video_post_duration_sec && i.video.durationSec > ci.max_video_post_duration_sec) throw new Error(`This account can post videos up to ${ci.max_video_post_duration_sec} seconds`);
      const bytes = await i.video.bytes(), size = bytes.length;
      const chunk = size <= 64 * 1048576 ? size : 10 * 1048576, count = Math.max(1, Math.floor(size / chunk));
      const init = check(await fetchJson(`${API}/post/publish/video/init/`, { method: 'POST', headers: auth(i.token), body: JSON.stringify({
        post_info: { title: i.post.caption.slice(0, 2200), privacy_level: privacy, disable_comment: !!o.disableComment || !!ci.comment_disabled, disable_duet: !!o.disableDuet || !!ci.duet_disabled,
          disable_stitch: !!o.disableStitch || !!ci.stitch_disabled, brand_content_toggle: !!o.brandedContent, brand_organic_toggle: !!o.brandOrganic, is_aigc: !!o.aiGenerated },
        source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: count } }) }), 'Start upload').data;
      for (let n = 0; n < count; n++) {
        const from = n * chunk, to = n === count - 1 ? size - 1 : from + chunk - 1;
        const r = await fetch(init.upload_url, { method: 'PUT', headers: { 'Content-Type': i.video.mime || 'video/mp4', 'Content-Range': `bytes ${from}-${to}/${size}` }, body: bytes.slice(from, to + 1) });
        if (!r.ok && r.status !== 206 && r.status !== 201) throw new Error('TikTok upload failed (' + r.status + ')');
      }
      return { state: 'processing', resume: { publishId: init.publish_id, privacy }, checkAfterSec: 20, note: audited ? undefined : 'Posted as private (TikTok audit pending).' };
    }
    const st = check(await fetchJson(`${API}/post/publish/status/fetch/`, { method: 'POST', headers: auth(i.token), body: JSON.stringify({ publish_id: publishId }) }), 'Status').data;
    if (st.status === 'FAILED') throw new Error('TikTok rejected the post: ' + st.fail_reason);
    if (st.status === 'PUBLISH_COMPLETE') { const vid = (st.publicaly_available_post_id || [])[0]; return { state: 'posted', networkPostId: vid ? String(vid) : publishId, url: vid ? `https://www.tiktok.com/video/${vid}` : null }; }
    return { state: 'processing', resume: i.resume, checkAfterSec: 30 };
  },
  async insights({ networkPostId, token }) {
    if (networkPostId.startsWith('v_pub')) return {};
    const r = check(await fetchJson(`${API}/video/query/?fields=id,view_count,like_count,comment_count,share_count,duration`, { method: 'POST', headers: auth(token), body: JSON.stringify({ filters: { video_ids: [networkPostId] } }) }), 'Insights');
    const v = r.data?.videos?.[0] || {};
    return { views: v.view_count ?? null, likes: v.like_count ?? null, comments: v.comment_count ?? null, shares: v.share_count ?? null, lengthSec: v.duration ?? null };
  }
};
