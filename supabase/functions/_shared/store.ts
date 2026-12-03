// Database-backed Store for the publisher, plus the insights / trending / cleanup jobs.
import { admin, notify, log } from './db.ts';
import { cfg } from './env.ts';
import { seal, open } from './crypto.ts';
import { adapterFor, AuthError, type Network } from './adapters/index.ts';
import { processPost, type Store, type Conn, type Post } from './publisher.ts';
import { DEFAULT_THRESHOLDS, instruction, usualViews } from './rules.js';
import { rewriteOpening } from './captions.js';
import { PROVIDERS, sampleProvider, type Win, type Format, type TrendingItem } from './trending.ts';

export const dbStore: Store = {
  async connection(owner, network) {
    const { data } = await admin().from('connections').select('*').eq('owner_id', owner).eq('network', network).maybeSingle();
    return data as Conn | null;
  },
  async token(conn) {
    const { data } = await admin().rpc('srv_get_token', { p_connection: conn.id });
    const t = (data || [])[0]; if (!t) return null;
    return { access: await open(t.access_token_enc), refresh: await open(t.refresh_token_enc), expiresAt: t.token_expires_at, meta: t.meta || {} };
  },
  async saveToken(conn, t) {
    await admin().rpc('srv_save_token', { p_connection: conn.id, p_owner: conn.owner_id, p_access: await seal(t.accessToken), p_refresh: t.refreshToken ? await seal(t.refreshToken) : null, p_expires: t.expiresAt ?? null, p_meta: {} });
    await admin().from('connections').update({ expires_at: t.expiresAt ?? null, last_checked_at: new Date().toISOString() }).eq('id', conn.id);
  },
  async setConnStatus(id, status, error) { await admin().from('connections').update({ status, last_error: error ?? null, last_checked_at: new Date().toISOString() }).eq('id', id); },
  async video(id) {
    const { data: v } = await admin().from('videos').select('*').eq('id', id).maybeSingle();
    if (!v) return null;
    const { data: s } = await admin().storage.from('videos').createSignedUrl(v.storage_path, 3600);
    if (!s?.signedUrl) return null;
    const url = s.signedUrl;
    return { url, sizeBytes: v.size_bytes, durationSec: v.duration_sec, mime: v.mime, bytes: async () => new Uint8Array(await (await fetch(url)).arrayBuffer()) };
  },
  async countPosted(owner, network, since) {
    let q = admin().from('posts').select('id', { count: 'exact', head: true }).eq('network', network).eq('status', 'posted').gte('posted_at', since).eq('dry_run', false);
    if (owner) q = q.eq('owner_id', owner);
    const { count } = await q; return count || 0;
  },
  async lastPostedAt(owner, network) {
    const { data } = await admin().from('posts').select('posted_at').eq('owner_id', owner).eq('network', network).eq('status', 'posted').eq('dry_run', false).order('posted_at', { ascending: false }).limit(1);
    return data?.[0]?.posted_at || null;
  },
  async updatePost(id, patch) { const { error } = await admin().from('posts').update(patch).eq('id', id); if (error) throw new Error(error.message); },
  async videoPosted(videoId) {
    const { data } = await admin().from('posts').select('status').eq('video_id', videoId);
    if ((data || []).every(p => ['posted', 'skipped', 'failed'].includes(p.status))) await admin().from('videos').update({ delete_after: new Date(Date.now() + 30 * 864e5).toISOString() }).eq('id', videoId);
  },
  notify, log: (o, p, n, e, d) => log(o, p, n, e, d),
  config: cfg
};

export async function runPublish(ownerOnly?: string, limit = 10) {
  const out: Record<string, string> = {};
  const { data, error } = await admin().rpc('srv_claim_due_posts', { p_limit: limit, p_owner: ownerOnly ?? null });
  if (error) throw new Error(error.message);
  for (const p of (data || []) as Post[]) {
    try { out[p.id] = await processPost(p, dbStore); }
    catch (e) { out[p.id] = 'error: ' + (e as Error).message; await admin().from('posts').update({ status: 'failed', locked_at: null, last_error: (e as Error).message }).eq('id', p.id); }
  }
  return out;
}

export async function runInsights(ownerOnly?: string) {
  const day = 864e5, now = Date.now();
  let q = admin().from('posts').select('*').eq('status', 'posted').not('network_post_id', 'is', null).order('posted_at', { ascending: false }).limit(200);
  if (ownerOnly) q = q.eq('owner_id', ownerOnly);
  const { data: posts } = await q;
  const owners = new Set<string>(); let n = 0;
  for (const p of posts || []) {
    const age = now - Date.parse(p.posted_at);
    const { data: last } = await admin().from('post_stats').select('fetched_at').eq('post_id', p.id).order('fetched_at', { ascending: false }).limit(1);
    const since = last?.[0] ? now - Date.parse(last[0].fetched_at) : Infinity;
    if (!ownerOnly && since < (age <= 30 * day ? 20 * 3600e3 : 6.5 * day)) continue; // daily for 30 days, then weekly
    const conn = await dbStore.connection(p.owner_id, p.network);
    const mode = p.dry_run ? 'sandbox' : (conn?.mode || 'sandbox');
    try {
      let token = '', meta = {};
      if (mode === 'live') { const t = conn ? await dbStore.token(conn) : null; if (!t?.access) throw new AuthError('No login'); token = t.access; meta = t.meta; }
      const s = await adapterFor(p.network as Network, mode as 'live' | 'sandbox').insights({ networkPostId: p.network_post_id, token, meta, post: p });
      await admin().from('post_stats').insert({ owner_id: p.owner_id, post_id: p.id, views: s.views ?? null, reach: s.reach ?? null, likes: s.likes ?? null, comments: s.comments ?? null,
        shares: s.shares ?? null, saves: s.saves ?? null, skip_rate: s.skipRate ?? null, avg_watch_sec: s.avgWatchSec ?? null, length_sec: s.lengthSec ?? null, simulated: mode === 'sandbox' });
      owners.add(p.owner_id); n++;
    } catch (e) {
      if (e instanceof AuthError && conn) { await dbStore.setConnStatus(conn.id, 'needs_reconnect', (e as Error).message); await notify(p.owner_id, 'reconnect', 'Reconnect ' + p.network + ' so Antzy can read your numbers.', 'reconnect:' + p.network); }
    }
  }
  for (const o of owners) await rebuildRemakes(o);
  return { refreshed: n, owners: owners.size };
}

export async function rebuildRemakes(owner: string) {
  const { data: st } = await admin().from('settings').select('thresholds').eq('owner_id', owner).maybeSingle();
  const th = { ...DEFAULT_THRESHOLDS, ...(st?.thresholds || {}) };
  const { data: posts } = await admin().from('posts').select('id,network,caption,title,posted_at').eq('owner_id', owner).eq('status', 'posted');
  const { data: stats } = await admin().from('post_stats').select('*').eq('owner_id', owner).order('fetched_at', { ascending: false });
  const latest: Record<string, any> = {}; (stats || []).forEach(s => { if (!latest[s.post_id]) latest[s.post_id] = s; });
  const rows = (posts || []).map(p => ({ ...p, postedAt: Date.parse(p.posted_at), s: latest[p.id] })).filter(p => p.s);
  const flat = rows.map(r => ({ network: r.network, postedAt: r.postedAt, views: r.s.views }));
  const { data: brand } = await admin().from('brands').select('*').eq('owner_id', owner).maybeSingle();
  for (const r of rows) {
    const u = usualViews(flat, r.network, th).usual;
    const ins = instruction({ views: r.s.views, likes: r.s.likes, shares: r.s.shares, skipRate: r.s.skip_rate }, u, th);
    if (ins === 'keep') continue;
    const first = (r.caption || '').split('\n')[0];
    const row = { owner_id: owner, post_id: r.id, title: (r.title || first || 'Post').slice(0, 80), times_usual: u ? r.s.views / u : null, instruction: ins,
      suggested_hook: rewriteOpening(first, { topic: first.slice(0, 40), brand }), suggested_caption: null };
    const { data: ex } = await admin().from('remakes').select('id,status').eq('post_id', r.id).maybeSingle();
    if (ex) { if (ex.status === 'listed') await admin().from('remakes').update({ times_usual: row.times_usual, instruction: ins }).eq('id', ex.id); }
    else await admin().from('remakes').insert(row);
  }
}

export async function runTrending() {
  const region = (await cfg('TRENDING_REGION')) || 'MY';
  const niches = ((await cfg('TRENDING_NICHES')) || '').split(',').map(s => s.trim()).filter(Boolean);
  const runId = crypto.randomUUID(), rows: any[] = [], errors: string[] = [];
  const windows: Win[] = ['day', 'week', 'month'], formats: Format[] = ['reels', 'shorts', 'videos'];
  for (const niche of [null, ...niches]) for (const w of windows) for (const f of formats) {
    let items: TrendingItem[] = [];
    for (const p of PROVIDERS) {
      if (!p.formats.includes(f) || !(await p.available())) continue;
      try { items = items.concat(await p.fetch({ window: w, format: f, region, niche })); } catch (e) { errors.push(`${p.name}/${w}/${f}: ${(e as Error).message}`); }
    }
    items = items.sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
    if (!items.length && !niche) items = await sampleProvider.fetch({ window: w, format: f, region, niche });
    items.forEach((it, i) => rows.push({ ...it, run_id: runId, window_key: w, rank: i + 1 }));
  }
  if (rows.length) {
    const { error } = await admin().from('trending_items').insert(rows);
    if (error) throw new Error(error.message);
    const { data: runs } = await admin().from('trending_items').select('run_id,fetched_at').order('fetched_at', { ascending: false }).limit(2000);
    const keep = [...new Set((runs || []).map(r => r.run_id))].slice(0, 3);
    if (keep.length) await admin().from('trending_items').delete().not('run_id', 'in', `(${keep.join(',')})`);
  }
  return { runId, rows: rows.length, sample: rows.filter(r => r.sample).length, errors };
}

export async function runCleanup() {
  const { data } = await admin().from('videos').select('id,storage_path').lt('delete_after', new Date().toISOString()).limit(100);
  if (data?.length) { await admin().storage.from('videos').remove(data.map(v => v.storage_path)); await admin().from('videos').delete().in('id', data.map(v => v.id)); }
  // saved logins that stopped working are removed within 7 days (Privacy Policy, Google API policy)
  const { data: purged } = await admin().rpc('srv_purge_dead_tokens');
  return { deleted: data?.length || 0, tokensPurged: (purged as number) || 0 };
}
