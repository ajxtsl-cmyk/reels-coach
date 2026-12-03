// RLS + approval-gate tests against the real antzy project, using two confirmed test users.
// Run: node --env-file=/workspace/antzy-notes/test-users.env backend/rls.test.mjs
import { createClient as cc } from '@supabase/supabase-js';
import ws from 'ws';
const createClient = (u, k, o = {}) => cc(u, k, { ...o, realtime: { transport: ws } });
const { ANTZY_URL: URL_, ANTZY_KEY: KEY } = process.env;
let fails = 0, passes = 0;
const ok = (name, cond, extra) => { if (cond) { passes++; console.log('PASS', name); } else { fails++; console.log('FAIL', name, extra ?? ''); } };
async function login(email, password) {
  const c = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error('login ' + email + ': ' + error.message);
  return { c, uid: data.user.id };
}
const A = await login(process.env.TEST_A_EMAIL, process.env.TEST_A_PASS);
const B = await login(process.env.TEST_B_EMAIL, process.env.TEST_B_PASS);
const anon = createClient(URL_, KEY, { auth: { persistSession: false } });

// bootstrap rows exist and are private
const { data: brA } = await A.c.from('brands').select('*');
ok('A sees exactly one brand (own)', brA?.length === 1 && brA[0].owner_id === A.uid);
const { data: subsA } = await A.c.from('subscriptions').select('*');
ok('A sees own subscription only', subsA?.length === 1 && subsA[0].owner_id === A.uid);
const { error: brIns } = await A.c.from('brands').insert({ owner_id: A.uid, name: 'second' });
ok('second brand insert blocked (one brand per account)', !!brIns);
const { error: subUpd, data: subUpdData } = await A.c.from('subscriptions').update({ status: 'active' }).eq('owner_id', A.uid).select();
ok('client cannot change own subscription', !!subUpd || (subUpdData || []).length === 0);

// posts: A creates; B cannot see/modify
await A.c.from('posts').delete().eq('owner_id', A.uid);
const { data: pA, error: pErr } = await A.c.from('posts').insert({ network: 'instagram', caption: 'Test caption', status: 'needs_approval', scheduled_at: new Date(Date.now() + 864e5).toISOString() }).select().single();
ok('A inserts post', !pErr && pA?.status === 'needs_approval', pErr?.message);
const { data: bSees } = await B.c.from('posts').select('id').eq('id', pA.id);
ok('B cannot read A post', (bSees || []).length === 0);
const { data: bUpd } = await B.c.from('posts').update({ caption: 'hacked' }).eq('id', pA.id).select();
ok('B cannot update A post', (bUpd || []).length === 0);
const { data: bDel } = await B.c.from('posts').delete().eq('id', pA.id).select();
ok('B cannot delete A post', (bDel || []).length === 0);
const { error: bIns } = await B.c.from('posts').insert({ owner_id: A.uid, network: 'tiktok', caption: 'x' });
ok('B cannot insert a post into A account', !!bIns);
const { data: anonSees } = await anon.from('posts').select('id');
ok('anon reads no posts', (anonSees || []).length === 0);

// approval gate
const { error: e1 } = await A.c.from('posts').update({ status: 'posted' }).eq('id', pA.id);
ok('client cannot mark a post as posted', !!e1);
const { error: e2 } = await A.c.from('posts').update({ status: 'publishing' }).eq('id', pA.id);
ok('client cannot mark a post as publishing', !!e2);
const { data: ap } = await A.c.from('posts').update({ status: 'approved', network_post_id: 'fake' }).eq('id', pA.id).select().single();
ok('approve sets approved_at, ignores network_post_id', ap?.status === 'approved' && ap.approved_at && !ap.network_post_id);
const { data: ed } = await A.c.from('posts').update({ caption: 'Edited after approval' }).eq('id', pA.id).select().single();
ok('editing an approved post sends it back for approval', ed?.status === 'needs_approval' && !ed.approved_at);
const { error: e3 } = await A.c.from('posts').insert({ network: 'youtube', caption: 'x', status: 'posted' });
ok('cannot insert as posted', !!e3);

// server-only data
const { error: c1 } = await A.c.from('connections').insert({ network: 'tiktok', account_name: 'me' });
ok('client cannot create a connection directly', !!c1);
const { error: r1 } = await A.c.rpc('srv_claim_due_posts', { p_limit: 5 });
ok('client cannot call the worker claim RPC', !!r1);
const { error: r2 } = await A.c.rpc('srv_get_token', { p_connection: '00000000-0000-0000-0000-000000000000' });
ok('client cannot read tokens', !!r2);
const { error: r3 } = await A.c.rpc('srv_config', { k: 'cron_secret' });
ok('client cannot read server config', !!r3);
const { error: r4 } = await A.c.rpc('srv_purge_dead_tokens');
ok('client cannot run the token purge', !!r4);
const { data: st } = await A.c.from('post_stats').insert({ owner_id: A.uid, post_id: pA.id, views: 999999 }).select();
ok('client cannot write statistics', !st || st.length === 0);

// shared data
const { error: tr } = await anon.from('trending_items').select('id').limit(1);
ok('trending readable publicly', !tr, tr?.message);
const { data: plans } = await anon.from('plans').select('code');
ok('plans readable', (plans || []).length >= 2);

// storage: own folder only
const blob = new Blob([new Uint8Array(1024)], { type: 'video/mp4' });
const pathA = `${A.uid}/rls-test.mp4`;
const { error: up1 } = await A.c.storage.from('videos').upload(pathA, blob, { upsert: true, contentType: 'video/mp4' });
ok('A uploads to own folder', !up1, up1?.message);
const { error: up2 } = await B.c.storage.from('videos').upload(`${A.uid}/evil.mp4`, blob, { upsert: true, contentType: 'video/mp4' });
ok('B cannot upload into A folder', !!up2);
const { data: dl } = await B.c.storage.from('videos').download(pathA);
ok('B cannot download A video', !dl);
await A.c.storage.from('videos').remove([pathA]);

await A.c.from('posts').delete().eq('id', pA.id);
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
