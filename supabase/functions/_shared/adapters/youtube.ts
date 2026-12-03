// YouTube Data API v3 (videos.insert, resumable) + YouTube Analytics for shares/watch time.
import { cfg } from '../env.ts';
import { fetchJson } from '../http.ts';
import { AuthError, LimitError, SetupError, type NetworkAdapter } from './types.ts';
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly'];
function check(r: { ok: boolean; status: number; body: any }, what: string) {
  if (r.ok) return r.body;
  const e = r.body?.error || {}, reason = e.errors?.[0]?.reason || r.body?.error, msg = `${what}: ${e.message || r.body?.error_description || r.status}`;
  if (r.status === 401 || reason === 'invalid_grant') throw new AuthError(msg);
  if (['quotaExceeded', 'uploadLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded'].includes(reason)) throw new LimitError(msg);
  throw new Error(msg);
}
export const youtube: NetworkAdapter = {
  network: 'youtube', requiredConfig: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  async authUrl({ state, redirectUri, codeChallenge }) {
    const id = await cfg('GOOGLE_CLIENT_ID'); if (!id) throw new SetupError('GOOGLE_CLIENT_ID is not set');
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.search = new URLSearchParams({ client_id: id, redirect_uri: redirectUri, response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state, code_challenge: codeChallenge, code_challenge_method: 'S256' }).toString();
    return u.toString();
  },
  async exchange({ code, redirectUri, codeVerifier }) {
    const id = await cfg('GOOGLE_CLIENT_ID'), secret = await cfg('GOOGLE_CLIENT_SECRET');
    if (!id || !secret) throw new SetupError('Google OAuth keys are not set');
    const t = check(await fetchJson('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: codeVerifier }) }), 'Token');
    const ch = check(await fetchJson('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true', { headers: { Authorization: `Bearer ${t.access_token}` } }), 'Channel');
    const c = (ch.items || [])[0];
    if (!c) throw new Error('This Google account has no YouTube channel yet.');
    return { accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      account: { id: c.id, name: c.snippet?.title, kind: 'channel', followers: Number(c.statistics?.subscriberCount ?? 0) || null }, scopes: String(t.scope || '').split(' '), meta: { channelId: c.id } };
  },
  async refresh({ refreshToken }) {
    const id = await cfg('GOOGLE_CLIENT_ID'), secret = await cfg('GOOGLE_CLIENT_SECRET');
    if (!refreshToken) throw new AuthError('No refresh token; reconnect YouTube');
    const t = check(await fetchJson('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: id!, client_secret: secret!, grant_type: 'refresh_token', refresh_token: refreshToken }) }), 'Refresh');
    return { accessToken: t.access_token, expiresAt: new Date(Date.now() + t.expires_in * 1000).toISOString() };
  },
  async publish(i) {
    if (!i.video) throw new Error('No video attached');
    const o = i.post.options || {}, bytes = await i.video.bytes();
    const meta = { snippet: { title: (i.post.title || '').slice(0, 100), description: i.post.caption.replace(/[<>]/g, ''), tags: (i.post.hashtags || []).map(t => t.replace(/^#/, '')), categoryId: o.categoryId || '22' },
      status: { privacyStatus: o.visibility || 'private', selfDeclaredMadeForKids: !!o.madeForKids, containsSyntheticMedia: !!o.aiGenerated } };
    const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST',
      headers: { Authorization: `Bearer ${i.token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(bytes.length), 'X-Upload-Content-Type': i.video.mime || 'video/mp4' }, body: JSON.stringify(meta) });
    if (!start.ok) check({ ok: false, status: start.status, body: await start.json().catch(() => ({})) }, 'Start upload');
    const loc = start.headers.get('Location')!;
    const up = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': i.video.mime || 'video/mp4' }, body: bytes as unknown as BodyInit });
    const v = check({ ok: up.ok, status: up.status, body: await up.json().catch(() => ({})) }, 'Upload');
    return { state: 'posted', networkPostId: v.id, url: `https://www.youtube.com/watch?v=${v.id}` };
  },
  async insights({ networkPostId, token, post }) {
    const h = { Authorization: `Bearer ${token}` };
    const r = check(await fetchJson(`https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails&id=${networkPostId}`, { headers: h }), 'Statistics');
    const it = (r.items || [])[0] || {}, s = it.statistics || {};
    const out: any = { views: s.viewCount != null ? Number(s.viewCount) : null, likes: s.likeCount != null ? Number(s.likeCount) : null, comments: s.commentCount != null ? Number(s.commentCount) : null };
    const start = post.created_at.slice(0, 10), end = new Date().toISOString().slice(0, 10);
    const a = await fetchJson(`https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start}&endDate=${end}&metrics=shares,averageViewDuration&filters=video==${networkPostId}`, { headers: h });
    if (a.ok && a.body.rows?.[0]) { out.shares = a.body.rows[0][0]; out.avgWatchSec = a.body.rows[0][1]; }
    return out;
  }
};
