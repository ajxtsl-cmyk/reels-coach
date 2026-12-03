// Instagram API with Instagram Login (Business Login for Instagram). Reels, trial reels, insights.
// Re-check endpoints/metrics against https://developers.facebook.com/documentation/instagram-platform before going live.
import { cfg } from '../env.ts';
import { fetchJson } from '../http.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter, type PublishInput, type PublishResult } from './types.ts';
const V = async () => (await cfg('IG_GRAPH_VERSION')) || 'v23.0';
const SCOPES = ['instagram_business_basic', 'instagram_business_content_publish', 'instagram_business_manage_comments', 'instagram_business_manage_insights'];
function check(r: { ok: boolean; status: number; body: any }, what: string) {
  if (r.ok && !r.body?.error) return r.body;
  const e = r.body?.error || {}, msg = `${what}: ${e.message || r.status}`;
  if (e.code === 190 || r.status === 401) throw new AuthError(msg);
  if ([4, 9, 17, 32, 613].includes(e.code) || e.error_subcode === 2207042) throw new LimitError(msg);
  throw new Error(msg);
}
export const instagram: NetworkAdapter = {
  network: 'instagram', requiredConfig: ['IG_APP_ID', 'IG_APP_SECRET'],
  async authUrl({ state, redirectUri }) {
    const id = await cfg('IG_APP_ID'); if (!id) throw new SetupError('IG_APP_ID is not set');
    const u = new URL('https://www.instagram.com/oauth/authorize');
    u.search = new URLSearchParams({ client_id: id, redirect_uri: redirectUri, response_type: 'code', scope: SCOPES.join(','), state }).toString();
    return u.toString();
  },
  async exchange({ code, redirectUri }) {
    const id = await cfg('IG_APP_ID'), secret = await cfg('IG_APP_SECRET');
    if (!id || !secret) throw new SetupError('Instagram app keys are not set');
    const short = check(await fetchJson('https://api.instagram.com/oauth/access_token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'authorization_code', redirect_uri: redirectUri, code }) }), 'Token');
    const s = short.data ? short.data[0] : short;
    const long = check(await fetchJson(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(secret)}&access_token=${encodeURIComponent(s.access_token)}`), 'Long-lived token');
    const me = check(await fetchJson(`https://graph.instagram.com/${await V()}/me?fields=user_id,username,account_type,followers_count&access_token=${encodeURIComponent(long.access_token)}`), 'Profile');
    const followers = me.followers_count ?? null;
    return { accessToken: long.access_token, refreshToken: null, expiresAt: new Date(Date.now() + (long.expires_in || 5184000) * 1000).toISOString(),
      account: { id: String(me.user_id || s.user_id), name: '@' + me.username, kind: me.account_type, followers }, scopes: SCOPES,
      // Instagram decides trial-reel eligibility; 1,000 followers is a reported minimum, so treat it as a hint only.
      trialReelsEligible: followers == null ? null : followers >= 1000, meta: { igUserId: String(me.user_id || s.user_id) } };
  },
  async refresh({ accessToken }) {
    const r = check(await fetchJson(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(accessToken)}`), 'Refresh');
    return { accessToken: r.access_token, expiresAt: new Date(Date.now() + (r.expires_in || 5184000) * 1000).toISOString() };
  },
  async publish(i: PublishInput): Promise<PublishResult> {
    const v = await V(), tok = encodeURIComponent(i.token), ig = i.meta.igUserId;
    let container = i.resume.containerId as string | undefined;
    if (!container) {
      if (!i.video) throw new Error('No video attached');
      const body: Record<string, unknown> = { media_type: 'REELS', video_url: i.video.url, caption: i.post.caption, share_to_feed: i.post.options.shareToFeed !== false };
      if (i.post.options.trialReel) body.trial_params = { graduation_strategy: i.post.options.trialGraduation === 'auto' ? 'SS_PERFORMANCE' : 'MANUAL' };
      const r = check(await fetchJson(`https://graph.instagram.com/${v}/${ig}/media?access_token=${tok}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), 'Create reel');
      container = r.id;
      return { state: 'processing', resume: { containerId: container }, checkAfterSec: 30 };
    }
    const st = check(await fetchJson(`https://graph.instagram.com/${v}/${container}?fields=status_code,status&access_token=${tok}`), 'Reel status');
    if (st.status_code === 'IN_PROGRESS') return { state: 'processing', resume: i.resume, checkAfterSec: 30 };
    if (st.status_code !== 'FINISHED') throw new Error('Instagram could not process the video: ' + (st.status || st.status_code));
    const pub = check(await fetchJson(`https://graph.instagram.com/${v}/${ig}/media_publish?access_token=${tok}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ creation_id: container }) }), 'Publish');
    const pl = await fetchJson(`https://graph.instagram.com/${v}/${pub.id}?fields=permalink&access_token=${tok}`);
    return { state: 'posted', networkPostId: pub.id, url: pl.body?.permalink || null };
  },
  async insights({ networkPostId, token }) {
    const v = await V(), tok = encodeURIComponent(token);
    const r = await fetchJson(`https://graph.instagram.com/${v}/${networkPostId}/insights?metric=views,reach,likes,comments,shares,saved,ig_reels_avg_watch_time&access_token=${tok}`);
    const m: Record<string, number> = {};
    (check(r, 'Insights').data || []).forEach((x: any) => { m[x.name] = x.values?.[0]?.value ?? x.total_value?.value; });
    let skip: number | null = null; // reported as share of views skipped in the first 3 s; may be empty for low reach → show a dash, never 0
    const s = await fetchJson(`https://graph.instagram.com/${v}/${networkPostId}/insights?metric=reels_skip_rate&access_token=${tok}`);
    if (s.ok && s.body?.data?.[0]) { const val = s.body.data[0].values?.[0]?.value ?? s.body.data[0].total_value?.value; if (val != null) skip = Number(val); }
    return { views: m.views ?? null, reach: m.reach ?? null, likes: m.likes ?? null, comments: m.comments ?? null, shares: m.shares ?? null, saves: m.saved ?? null,
      avgWatchSec: m.ig_reels_avg_watch_time != null ? m.ig_reels_avg_watch_time / 1000 : null, skipRate: skip };
  }
};
