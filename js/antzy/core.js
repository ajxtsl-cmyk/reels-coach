// State and data layer. Two back ends with the same calls: "live" (Supabase, signed in) and "demo" (sample data on this phone).
import { SUPABASE_URL, SUPABASE_KEY, API, MAX_UPLOAD_MB } from './config.js';
import { draftCaptions, openingCheck, rewriteOpening } from '../../supabase/functions/_shared/captions.js';
import { NETWORKS, RULES } from '../../supabase/functions/_shared/limits.js';
import { DEFAULT_THRESHOLDS, usualViews, instruction, timesUsual, sharesPer100, bestSlot, nextOccurrence, median } from '../../supabase/functions/_shared/rules.js';
export { NETWORKS, RULES, DEFAULT_THRESHOLDS, draftCaptions, openingCheck, rewriteOpening };

export const S = {
  mode: null, lang: localStorage.getItem('antzy-lang') || guessLang(), user: null, profile: null, brand: null, settings: null, sub: null,
  plans: [], invoices: [], conns: [], posts: [], videos: [], stats: {}, remakes: [], notes: [], kits: [], trending: [], status: null, ready: false
};
function guessLang() { const l = (navigator.language || 'en').toLowerCase(); return l.startsWith('ms') || l.startsWith('id') ? 'ms' : l.startsWith('zh') ? 'zh' : 'en'; }

let sb = null;
export function client() {
  if (!sb) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } });
  return sb;
}
export class AppError extends Error { constructor(msg, fix) { super(msg); this.fix = fix || null; } }
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now());
const nowIso = () => new Date().toISOString();

// ---------------- API to the Edge Function ----------------
async function callApi(path, body) {
  const { data } = await client().auth.getSession();
  const tok = data.session?.access_token;
  let r;
  try {
    r = await fetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new AppError('No connection to Antzy. Check your internet.', 'retry'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new AppError('Please sign in again.', 'signin');
  if (!r.ok) throw new AppError(j.error || 'Something went wrong.', 'retry');
  return j;
}
const must = ({ data, error }) => { if (error) throw new AppError(error.message, 'retry'); return data; };

// ---------------- demo store ----------------
const DEMO_KEY = 'antzy-demo-v2';
function demoSeed() {
  const day = 864e5, now = Date.now(), posts = [], stats = {};
  const titles = ['Pipe bursts at 10pm. Who do you call?', 'Called 5 contractors, nobody picked up.', '3 jobs you can hand over today', 'Receipts in a drawer? Month-end hurts.', 'Got a skill but an empty weekend?',
    'Post a job by WhatsApp in 30 seconds', 'Sofa bought. How do you get it home?', 'Staff snap the receipt. You stop keying in.', 'One WhatsApp reaches every worker', 'Do the job. Get paid.', 'Before you hire a cleaner, watch this', 'The RM 69 package explained', 'Why your job post gets no replies'];
  const NETS = ['instagram', 'instagram', 'tiktok', 'instagram', 'facebook', 'instagram', 'tiktok', 'youtube'];
  for (let i = 0; i < 26; i++) {
    const t = titles[i % titles.length] + (i >= titles.length ? ' (part 2)' : ''), net = NETS[i % NETS.length];
    const id = 'demo-p' + i, at = new Date(now - (i * 3 + 1) * day); at.setHours([20, 9, 20, 13][i % 4], 0, 0, 0);
    posts.push({ id, group_id: 'g' + i, video_id: null, network: net, title: t, caption: t + '\nSave this for later.\n\n#buatnow #malaysia', status: 'posted', scheduled_at: at.toISOString(), posted_at: at.toISOString(), approved_at: at.toISOString(), dry_run: true, network_post_id: 'sandbox-' + net + '-' + i, options: {}, languages: ['en'], kit_row: i < 10 ? { kit: 'BuatNow', n: String(i + 1).padStart(3, '0'), hook: ['H3', 'H4', 'H8', 'H7', 'H10', 'H1', 'H9', 'H2', 'H3', 'H5'][i], content: i < 5 ? 'M1' : i < 9 ? 'M2' : 'M3', cta: i < 9 ? 'C1' : 'C2' } : null, created_at: at.toISOString() });
    const base = { tiktok: 900, facebook: 300, youtube: 500, instagram: 1100 }[net], mult = i === 0 ? 7.3 : i === 3 ? 3.7 : i === 9 ? 5.2 : 0.6 + ((i * 37) % 10) / 12;
    const views = Math.round(base * mult * ([20, 9, 20, 13][i % 4] === 20 ? 1.2 : 0.9)), likes = Math.round(views * 0.06);
    stats[id] = { post_id: id, views, reach: Math.round(views * 0.9), likes, comments: Math.round(likes / 8), shares: Math.round(likes * (i === 0 ? 0.11 : i === 5 ? 0.09 : 0.04)), saves: Math.round(likes * 0.1), skip_rate: net === 'facebook' ? null : (i === 0 ? 31 : i === 5 ? 52 : 38 + (i * 7) % 25), avg_watch_sec: 9, length_sec: 30, simulated: true, fetched_at: nowIso() };
  }
  const next = new Date(now + 2 * day); next.setHours(20, 0, 0, 0);
  posts.push({ id: 'demo-q1', group_id: 'gq', video_id: null, network: 'instagram', title: 'Pipe bursts at 10pm, part 2', caption: 'Part 2: what the plumber found.\nFollow for part 3.\n\n#buatnow #paipbocor', status: 'needs_approval', scheduled_at: next.toISOString(), options: { trialReel: false }, languages: ['en'], created_at: nowIso() });
  posts.push({ id: 'demo-q2', group_id: 'gq', video_id: null, network: 'tiktok', title: 'Pipe bursts at 10pm, part 2', caption: 'Part 2: what the plumber found. #buatnow', status: 'needs_approval', scheduled_at: next.toISOString(), options: { privacy: '' }, languages: ['en'], created_at: nowIso() });
  return {
    user: { id: 'demo', email: 'demo@antzy.app' }, profile: { language: S.lang },
    brand: { name: 'Your brand', handle: '@yourbrand', sells: 'home services', audience: 'busy homeowners', niche: 'home services', languages: ['ms', 'en', 'zh'], website: '' },
    settings: { thresholds: { ...DEFAULT_THRESHOLDS }, defaults: { networks: ['instagram', 'tiktok'], langs: ['ms', 'en'], tiktokPrivacy: '', ytVisibility: 'public', ytKids: false }, auto_post: true },
    sub: { plan_code: 'growth', status: 'trialing', trial_ends_at: new Date(now + 14 * day).toISOString(), test_mode: true },
    conns: [{ id: 'c-ig', network: 'instagram', mode: 'sandbox', status: 'connected', account_name: 'Sandbox Instagram (simulated)' }, { id: 'c-tt', network: 'tiktok', mode: 'sandbox', status: 'connected', account_name: 'Sandbox TikTok (simulated)' }],
    posts, videos: [], stats, remakes: [], notes: [{ id: 'n1', kind: 'demo', message: 'This is sample data. Create an account to connect your own networks.', action: 'signup', created_at: nowIso() }], kits: []
  };
}
function demoLoad() { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || demoSeed(); } catch { return demoSeed(); } }
function demoSave() { const { user, profile, brand, settings, sub, conns, posts, videos, stats, remakes, notes, kits } = S; try { localStorage.setItem(DEMO_KEY, JSON.stringify({ user, profile, brand, settings, sub, conns, posts, videos, stats, remakes, notes, kits })); } catch { /* storage full: keep in memory */ } }
export function resetDemo() { localStorage.removeItem(DEMO_KEY); }

const SAMPLE_PLANS = [
  { code: 'coach', name: 'Coach', price_myr_cents: null, interval: 'month', trial_days: 14, features: ['Hook coach, caption builder, video kit builder', 'Top 5 trending and Remix Lab', 'No network connection needed'], active: true, sort: 1 },
  { code: 'growth', name: 'Growth', price_myr_cents: null, interval: 'month', trial_days: 14, features: ['Everything in Coach', 'Connect Instagram, Facebook, TikTok, YouTube', 'Publish and schedule with approval', 'Insights and remake list'], active: true, sort: 2 },
  { code: 'studio', name: 'Studio', price_myr_cents: null, interval: 'month', trial_days: 14, features: ['Several brands and team roles (later version)'], active: false, sort: 3 }];

// ---------------- loading ----------------
export async function boot() {
  if (localStorage.getItem('antzy-mode') === 'demo') return startDemo();
  const { data } = await client().auth.getSession();
  if (data.session) { S.user = data.session.user; S.mode = 'live'; await loadLive(); }
  S.ready = true;
}
export function startDemo() {
  localStorage.setItem('antzy-mode', 'demo'); S.mode = 'demo';
  Object.assign(S, demoLoad(), { plans: SAMPLE_PLANS, invoices: [] });
  S.status = { networks: Object.fromEntries(NETWORKS.map(n => [n, { live: false, missing: [] }])), billing: { configured: false, reason: 'demo' }, captions: { drafter: 'template' } };
  S.ready = true; demoSave();
  loadTrending().catch(() => {});
}
export function leaveDemo() { localStorage.removeItem('antzy-mode'); S.mode = null; }

export async function loadLive() {
  const c = client();
  const [profile, brand, settings, sub, plans, invoices, conns, posts, videos, remakes, notes, kits] = await Promise.all([
    c.from('profiles').select('*').maybeSingle(), c.from('brands').select('*').maybeSingle(), c.from('settings').select('*').maybeSingle(), c.from('subscriptions').select('*').maybeSingle(),
    c.from('plans').select('*').order('sort'), c.from('invoices').select('*').order('created_at', { ascending: false }), c.from('connections').select('*'),
    c.from('posts').select('*').order('scheduled_at', { ascending: true, nullsFirst: false }).limit(500), c.from('videos').select('*').order('created_at', { ascending: false }).limit(100),
    c.from('remakes').select('*').order('created_at', { ascending: false }), c.from('notifications').select('*').is('read_at', null).order('created_at', { ascending: false }).limit(20), c.from('kits').select('*')]);
  for (const r of [profile, brand, settings, posts]) if (r.error) throw new AppError(r.error.message, 'retry');
  Object.assign(S, { profile: profile.data, brand: brand.data, settings: settings.data || { thresholds: DEFAULT_THRESHOLDS, defaults: {}, auto_post: true }, sub: sub.data, plans: plans.data || [], invoices: invoices.data || [],
    conns: conns.data || [], posts: posts.data || [], videos: videos.data || [], remakes: remakes.data || [], notes: notes.data || [], kits: kits.data || [] });
  if (S.profile?.language && !localStorage.getItem('antzy-lang')) S.lang = S.profile.language;
  const ids = S.posts.filter(p => p.status === 'posted').map(p => p.id);
  S.stats = {};
  if (ids.length) {
    const st = await c.from('post_stats').select('*').in('post_id', ids).order('fetched_at', { ascending: false });
    (st.data || []).forEach(s => { if (!S.stats[s.post_id]) S.stats[s.post_id] = s; });
  }
  callApi('/status').then(s => { S.status = s; }).catch(() => {});
  loadTrending().catch(() => {});
}
export async function refresh() { if (S.mode === 'live') await loadLive(); }

export async function loadTrending() {
  const { data, error } = await client().from('trending_items').select('*').order('fetched_at', { ascending: false }).limit(400);
  if (error) throw new AppError(error.message, 'retry');
  const latest = data?.[0]?.run_id; S.trending = (data || []).filter(r => r.run_id === latest);
}

// ---------------- auth ----------------
const appUrl = () => location.origin + location.pathname;
export async function signUp(email, password, brandName) {
  const { data, error } = await client().auth.signUp({ email, password, options: { data: { brand: brandName }, emailRedirectTo: appUrl() } });
  if (error) throw new AppError(error.message);
  if (data.session) { localStorage.removeItem('antzy-mode'); S.user = data.user; S.mode = 'live'; await loadLive(); return 'in'; }
  return 'confirm';
}
export async function signIn(email, password) {
  const { data, error } = await client().auth.signInWithPassword({ email, password });
  if (error) throw new AppError(error.message === 'Email not confirmed' ? 'Confirm your email first: open the link we sent you.' : error.message);
  localStorage.removeItem('antzy-mode'); S.user = data.user; S.mode = 'live'; await loadLive();
}
export async function resetPassword(email) { const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: appUrl() + '#reset' }); if (error) throw new AppError(error.message); }
export async function setPassword(pw) { const { error } = await client().auth.updateUser({ password: pw }); if (error) throw new AppError(error.message); }
export async function changeEmail(email) { const { error } = await client().auth.updateUser({ email }, { emailRedirectTo: appUrl() }); if (error) throw new AppError(error.message); }
export async function signOut() { if (S.mode === 'live') await client().auth.signOut(); leaveDemo(); Object.assign(S, { user: null, mode: null, posts: [], conns: [], notes: [] }); }

// ---------------- writes ----------------
export async function saveBrand(patch) {
  if (S.mode === 'demo') { Object.assign(S.brand, patch); demoSave(); return; }
  S.brand = must(await client().from('brands').update(patch).eq('owner_id', S.user.id).select().single());
}
export async function saveSettings(patch) {
  if (S.mode === 'demo') { Object.assign(S.settings, patch); demoSave(); return; }
  S.settings = must(await client().from('settings').update(patch).eq('owner_id', S.user.id).select().single());
}
export async function setLang(l) {
  S.lang = l; localStorage.setItem('antzy-lang', l); document.documentElement.lang = l === 'zh' ? 'zh-Hans' : l;
  if (S.mode === 'live') await client().from('profiles').update({ language: l }).eq('id', S.user.id);
}

export async function uploadVideo(file, meta) {
  if (file.size > MAX_UPLOAD_MB * 1048576) throw new AppError(`This file is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${MAX_UPLOAD_MB} MB for now. Export a smaller copy (1080p, under ${MAX_UPLOAD_MB} MB).`, 'pick');
  const row = { file_name: file.name, mime: file.type || 'video/mp4', size_bytes: file.size, duration_sec: meta.durationSec ?? null, width: meta.width ?? null, height: meta.height ?? null };
  if (S.mode === 'demo') { const v = { id: 'demo-v' + uid(), storage_path: 'demo', local_url: URL.createObjectURL(file), ...row, created_at: nowIso() }; S.videos.unshift(v); return v; }
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${S.user.id}/${uid()}.${ext}`;
  const up = await client().storage.from('videos').upload(path, file, { contentType: row.mime, upsert: false });
  if (up.error) throw new AppError(/mime|type/i.test(up.error.message) ? 'This file type is not supported. Use MP4 or MOV.' : up.error.message, 'pick');
  const v = must(await client().from('videos').insert({ ...row, storage_path: path }).select().single());
  S.videos.unshift(v); return v;
}

export async function draft(input) {
  const brand = S.brand || {};
  const full = { ...input, brand: { name: brand.name, handle: brand.handle, sells: brand.sells, audience: brand.audience, niche: brand.niche, website: brand.website } };
  if (S.mode === 'live') { try { return await callApi('/captions/draft', full); } catch (e) { if (e.fix === 'signin') throw e; } }
  return { ...draftCaptions(full), drafter: 'template-local' };
}

// rows: [{network, caption, title, hashtags, languages, options, scheduled_at, post_now, video_id, status, group_id, kit_row}]
export async function createPosts(rows) {
  const g = rows[0]?.group_id || uid();
  const clean = rows.map(r => ({ group_id: g, video_id: r.video_id || null, network: r.network, title: r.title || null, caption: r.caption || '', hashtags: r.hashtags || [], languages: r.languages || [], options: r.options || {},
    scheduled_at: r.scheduled_at || null, post_now: !!r.post_now, status: r.status || 'needs_approval', kit_row: r.kit_row || null, remake_of: r.remake_of || null, source: r.source || 'app' }));
  if (S.mode === 'demo') {
    const made = clean.map(r => ({ ...r, id: 'demo-' + uid(), approved_at: r.status === 'approved' ? nowIso() : null, created_at: nowIso(), attempts: 0 }));
    S.posts.push(...made); demoSave(); return made;
  }
  const made = must(await client().from('posts').insert(clean).select());
  S.posts.push(...made); return made;
}
export async function updatePost(id, patch) {
  const p = S.posts.find(x => x.id === id);
  if (S.mode === 'demo') {
    if (p && ['publishing', 'posted'].includes(p.status)) throw new AppError('This post is already out and cannot be changed.');
    const changed = ['caption', 'title', 'options', 'scheduled_at', 'post_now'].some(k => k in patch && JSON.stringify(patch[k]) !== JSON.stringify(p[k]));
    Object.assign(p, patch);
    if (patch.status === 'approved') { p.approved_at = nowIso(); p.last_error = null; } else if (changed && p.status === 'approved' && !('status' in patch)) { p.status = 'needs_approval'; p.approved_at = null; }
    demoSave(); return p;
  }
  const row = must(await client().from('posts').update(patch).eq('id', id).select().single());
  Object.assign(p, row); return p;
}
export async function deletePost(id) {
  if (S.mode === 'live') must(await client().from('posts').delete().eq('id', id));
  S.posts = S.posts.filter(p => p.id !== id); if (S.mode === 'demo') demoSave();
}
export async function approve(ids) {
  for (const id of ids) await updatePost(id, { status: 'approved' });
  if (ids.some(id => S.posts.find(p => p.id === id)?.post_now)) await kick();
}
// Ask the worker to send this user's due posts now (the scheduled job also runs every minute).
export async function kick() {
  if (S.mode === 'demo') { demoPublish(); return; }
  try { await callApi('/publish/kick', {}); } finally { await reloadPosts(); }
}
export async function reloadPosts() {
  if (S.mode !== 'live') return;
  const { data } = await client().from('posts').select('*').order('scheduled_at', { ascending: true, nullsFirst: false }).limit(500);
  if (data) S.posts = data;
  const n = await client().from('notifications').select('*').is('read_at', null).order('created_at', { ascending: false }).limit(20);
  if (n.data) S.notes = n.data;
}
function demoPublish() {
  const now = Date.now();
  S.posts.filter(p => p.status === 'approved' && (p.post_now || Date.parse(p.scheduled_at) <= now)).forEach(p => {
    if (!S.settings.auto_post) return;
    const c = S.conns.find(x => x.network === p.network);
    if (!c) { p.status = 'held'; p.last_error = RULES[p.network].name + ' is not connected'; return; }
    if (p.network === 'tiktok' && !p.options?.privacy) { p.status = 'held'; p.last_error = 'Choose who can see this TikTok post'; return; }
    Object.assign(p, { status: 'posted', posted_at: nowIso(), dry_run: true, network_post_id: 'sandbox-' + p.network + '-' + p.id.slice(-6) });
    const v = 400 + Math.round(Math.random() * 1600), likes = Math.round(v * .06);
    S.stats[p.id] = { post_id: p.id, views: v, reach: Math.round(v * .9), likes, shares: Math.round(likes * .05), saves: Math.round(likes * .1), comments: 3, skip_rate: p.network === 'facebook' ? null : 30 + Math.round(Math.random() * 30), simulated: true, fetched_at: nowIso() };
  });
  demoSave();
}

export async function connect(network) {
  if (S.mode === 'demo') return { live: false, missing: [], demo: true };
  const r = await callApi('/connect/start', { network, appUrl: appUrl() });
  if (r.live && r.url) { location.href = r.url; return { redirecting: true }; }
  return r;
}
export async function connectSandbox(network) {
  if (S.mode === 'demo') { S.conns = S.conns.filter(c => c.network !== network).concat({ id: 'c-' + network, network, mode: 'sandbox', status: 'connected', account_name: `Sandbox ${RULES[network].name} (simulated)` }); demoSave(); return; }
  const r = await callApi('/connect/sandbox', { network });
  S.conns = S.conns.filter(c => c.network !== network).concat(r.connection);
  await reloadPosts();
}
export async function disconnect(network) {
  if (S.mode === 'demo') { S.conns = S.conns.filter(c => c.network !== network); demoSave(); return; }
  await callApi('/disconnect', { network }); S.conns = S.conns.filter(c => c.network !== network); await reloadPosts();
}
export async function refreshInsights() {
  if (S.mode === 'demo') return { refreshed: 0 };
  const r = await callApi('/insights/refresh', {}); await loadLive(); return r;
}
export async function checkout(plan) { if (S.mode === 'demo') return { dryRun: true, reason: 'demo' }; return callApi('/billing/checkout', { plan, appUrl: appUrl() }); }
export async function billingPortal() { if (S.mode === 'demo') return { dryRun: true, reason: 'demo' }; return callApi('/billing/portal', { appUrl: appUrl() }); }
export async function deleteAccount() {
  if (S.mode === 'demo') { resetDemo(); leaveDemo(); return; }
  await callApi('/account/delete', { confirm: 'DELETE' }); await client().auth.signOut().catch(() => {}); leaveDemo(); S.user = null; S.mode = null;
}
export async function markRead(id) {
  S.notes = S.notes.filter(n => n.id !== id);
  if (S.mode === 'live') await client().from('notifications').update({ read_at: nowIso() }).eq('id', id); else demoSave();
}
export async function setRemakeStatus(id, status) {
  const r = S.remakes.find(x => x.id === id); if (r) r.status = status;
  if (S.mode === 'live') must(await client().from('remakes').update({ status }).eq('id', id)); else demoSave();
}
export async function saveKit(name, data, id) {
  if (S.mode === 'demo') { let k = S.kits.find(x => x.id === id); if (!k) { k = { id: 'k' + uid(), name }; S.kits.push(k); } Object.assign(k, { name, data }); demoSave(); return k; }
  const row = id ? must(await client().from('kits').update({ name, data }).eq('id', id).select().single()) : must(await client().from('kits').insert({ name, data }).select().single());
  S.kits = S.kits.filter(k => k.id !== row.id).concat(row); return row;
}

// ---------------- derived numbers ----------------
export const conn = n => S.conns.find(c => c.network === n && c.status !== 'disconnected');
export const th = () => ({ ...DEFAULT_THRESHOLDS, ...(S.settings?.thresholds || {}) });
export function postedRows() {
  return S.posts.filter(p => p.status === 'posted').map(p => ({ ...p, postedAt: Date.parse(p.posted_at), s: S.stats[p.id] || null }));
}
export function analysed() {
  const rows = postedRows(), t = th();
  const flat = rows.filter(r => r.s).map(r => ({ network: r.network, postedAt: r.postedAt, views: r.s.views }));
  const usual = Object.fromEntries(NETWORKS.map(n => [n, usualViews(flat, n, t)]));
  return rows.map(r => {
    const u = usual[r.network].usual, x = r.s ? timesUsual(r.s.views, u) : null;
    return { ...r, usual: u, times: x, sp100: r.s ? sharesPer100(r.s) : null, skip: r.s?.skip_rate ?? null, ins: r.s ? instruction({ views: r.s.views, likes: r.s.likes, shares: r.s.shares, skipRate: r.s.skip_rate }, u, t) : null };
  }).sort((a, b) => b.postedAt - a.postedAt);
}
export function usualByNetwork() {
  const rows = postedRows().filter(r => r.s), t = th();
  return Object.fromEntries(NETWORKS.map(n => [n, usualViews(rows.map(r => ({ network: r.network, postedAt: r.postedAt, views: r.s.views })), n, t)]));
}
export function headline(rows = analysed()) {
  const t = th(), month = Date.now() - 30 * 864e5, recent = rows.filter(r => r.postedAt >= month && r.s);
  const skips = recent.map(r => r.skip).filter(x => x != null);
  const likes = recent.reduce((a, r) => a + (r.s.likes || 0), 0), shares = recent.reduce((a, r) => a + (r.s.shares || 0), 0);
  return { breakouts: recent.filter(r => r.times != null && r.times >= t.breakoutTimes).length, skip: skips.length ? Math.round(skips.reduce((a, b) => a + b, 0) / skips.length) : null,
    sp100: likes ? Math.round(shares / likes * 1000) / 10 : null, simulated: recent.some(r => r.s.simulated), count: recent.length };
}
export function suggestedSlot() {
  const hist = postedRows().filter(r => r.s).map(r => ({ postedAt: r.postedAt, reach: r.s.reach ?? r.s.views }));
  const b = bestSlot(hist);
  if (b) return { at: nextOccurrence(b.day, b.hour), fromHistory: true, b };
  const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(20); if (d <= new Date(Date.now() + 30 * 6e4)) d.setDate(d.getDate() + 1);
  return { at: d, fromHistory: false };
}
export function lastDefaults() {
  const last = [...S.posts].filter(p => p.status !== 'skipped').sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  const g = last[0]?.group_id, grp = last.filter(p => p.group_id === g);
  const d = S.settings?.defaults || {};
  const nets = (grp.length ? grp.map(p => p.network) : d.networks || []).filter(n => conn(n));
  const opt = n => grp.find(p => p.network === n)?.options || {};
  return { networks: nets.length ? nets : S.conns.map(c => c.network), langs: last[0]?.languages?.length ? last[0].languages : d.langs || (S.brand?.languages?.length ? S.brand.languages : ['en']),
    ig: { trialReel: !!opt('instagram').trialReel }, tt: { privacy: '', disableComment: true, disableDuet: true, disableStitch: true },
    yt: { visibility: opt('youtube').visibility || d.ytVisibility || '', madeForKids: opt('youtube').madeForKids ?? d.ytKids ?? null } };
}
export { median };
