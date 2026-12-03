// End-to-end sandbox flow against the deployed api function: connect (sandbox), upload, draft, approve, publish (simulated), no double post, insights.
// Run: node --env-file=/workspace/antzy-notes/test-users.env backend/sandbox-flow.test.mjs
import { createClient as cc } from '@supabase/supabase-js';
import ws from 'ws';
import { readFileSync } from 'node:fs';
const { ANTZY_URL: URL_, ANTZY_KEY: KEY } = process.env;
let fails = 0, passes = 0;
const ok = (name, cond, extra) => { if (cond) { passes++; console.log('PASS', name); } else { fails++; console.log('FAIL', name, extra ?? ''); } };
const c = cc(URL_, KEY, { auth: { persistSession: false }, realtime: { transport: ws } });
const { data: s, error } = await c.auth.signInWithPassword({ email: process.env.TEST_A_EMAIL, password: process.env.TEST_A_PASS });
if (error) throw error;
const uid = s.user.id, tok = s.session.access_token;
const api = async (path, body) => { const r = await fetch(`${URL_}/functions/v1/api${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${tok}`, apikey: KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json() }; };

const st = await api('/status');
ok('status lists all four networks', ['instagram', 'facebook', 'tiktok', 'youtube'].every(n => st.j.networks?.[n]));
const unauth = await fetch(`${URL_}/functions/v1/api/connect/sandbox`, { method: 'POST', body: '{}' });
ok('api rejects calls without sign-in', unauth.status === 401);
// networks without keys explain what is missing; networks with keys return a real authorize URL
const notLive = ['instagram', 'facebook', 'tiktok', 'youtube'].find(n => !st.j.networks[n].live);
if (notLive) {
  const live = await api('/connect/start', { network: notLive });
  ok(`live connect (${notLive}) explains missing setup instead of failing silently`, live.j.live === false && live.j.missing?.length > 0 && live.j.message);
}
if (st.j.networks.tiktok.live) {
  const tt = await api('/connect/start', { network: 'tiktok' }), u = new URL(tt.j.url), q = u.searchParams;
  ok('tiktok: real authorize URL with exactly the allowed scopes', u.host === 'www.tiktok.com' && u.pathname === '/v2/auth/authorize/' && q.get('scope') === 'user.info.basic,video.publish,video.list' && !!q.get('client_key') && !!q.get('state'));
  ok('tiktok: callback is the Antzy redirect URI and no secret is in the URL', q.get('redirect_uri') === `${URL_}/functions/v1/api/connect/callback/tiktok` && !q.has('client_secret'));
}

// clean slate
await c.from('posts').delete().eq('owner_id', uid);
await c.from('videos').delete().eq('owner_id', uid);
await api('/disconnect', { network: 'instagram' }); await api('/disconnect', { network: 'youtube' });

// not connected → held with a message
const vPath = `${uid}/test-${Date.now()}.mp4`;
const up = await c.storage.from('videos').upload(vPath, readFileSync(new URL('./sample-6s.mp4', import.meta.url)), { contentType: 'video/mp4' });
ok('upload video to own folder', !up.error, up.error?.message);
const { data: v } = await c.from('videos').insert({ storage_path: vPath, file_name: 'sample.mp4', mime: 'video/mp4', size_bytes: 60000, duration_sec: 6, width: 720, height: 1280 }).select().single();
ok('video row saved', !!v?.id);

const d = await api('/captions/draft', { brand: { name: 'Test Brand A' }, topic: 'tutoring for SPM maths', langs: ['ms', 'en', 'zh'] });
ok('caption draft in BM, EN, ZH', d.j.byLang?.ms && d.j.byLang?.en && d.j.byLang?.zh && d.j.title);

const g = crypto.randomUUID();
const { data: pIg } = await c.from('posts').insert({ group_id: g, video_id: v.id, network: 'instagram', caption: d.j.byLang.en.caption, status: 'needs_approval', post_now: true, options: { trialReel: false } }).select().single();
let k = await api('/publish/kick', {});
ok('nothing posts before approval', !k.j.results?.[pIg.id]);
await c.from('posts').update({ status: 'approved' }).eq('id', pIg.id);
k = await api('/publish/kick', {});
let { data: p1 } = await c.from('posts').select('*').eq('id', pIg.id).single();
ok('not connected → held with a message', p1.status === 'held' && /connect/i.test(p1.last_error || ''), p1.status + ' ' + p1.last_error);

const sb = await api('/connect/sandbox', { network: 'instagram' });
ok('sandbox connect works and is labelled', sb.j.connection?.mode === 'sandbox' && /sandbox/i.test(sb.j.connection.account_name));
await c.from('posts').update({ status: 'approved' }).eq('id', pIg.id);
k = await api('/publish/kick', {});
({ data: p1 } = await c.from('posts').select('*').eq('id', pIg.id).single());
ok('approved post publishes (simulated) and is marked dry run', p1.status === 'posted' && p1.dry_run === true && p1.network_post_id?.startsWith('sandbox-'), JSON.stringify(k.j));
const { error: dup } = await c.from('posts').insert({ video_id: v.id, network: 'instagram', caption: 'again', status: 'approved', post_now: true });
ok('same video cannot be posted twice to one network', !!dup);
const { error: chg } = await c.from('posts').update({ caption: 'edit after posting' }).eq('id', pIg.id);
ok('posted post cannot be edited', !!chg);

const ins = await api('/insights/refresh', {});
const { data: stats } = await c.from('post_stats').select('*').eq('post_id', pIg.id);
ok('insights refresh stores simulated numbers', ins.j.refreshed >= 1 && stats?.[0]?.simulated === true, JSON.stringify(ins.j));
const { data: notes } = await c.from('notifications').select('*').eq('owner_id', uid);
ok('user got a notification', (notes || []).length > 0);
const { data: tr } = await c.from('trending_items').select('*').limit(5);
ok('trending items readable', (tr || []).length > 0);

await c.storage.from('videos').remove([vPath]);
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
