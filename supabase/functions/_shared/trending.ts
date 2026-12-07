// Top 5 reels / shorts / videos of the day, week and month. Metadata, thumbnail and link only: nothing is downloaded or re-posted.
import { cfg } from './env.ts';
import { fetchJson } from './http.ts';
export type Win = 'day' | 'week' | 'month';
export type Format = 'reels' | 'shorts' | 'videos';
export interface TrendingItem { network: string; format: Format; title: string; channel: string; url: string; thumbnail_url: string | null; views: number | null; published_at: string | null; duration_sec: number | null; niche: string | null; region: string | null; source: string; sample: boolean }
export interface TrendingProvider { name: string; formats: Format[]; available(): Promise<boolean>; fetch(p: { window: Win; format: Format; region: string; niche: string | null }): Promise<TrendingItem[]> }
const WIN_MS: Record<Win, number> = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 };
function isoDur(d: string) { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '') || []; return (+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0)); }

export const youtubeProvider: TrendingProvider = {
  name: 'youtube', formats: ['shorts', 'videos'],
  async available() { return !!(await cfg('YOUTUBE_API_KEY')); },
  async fetch({ window, format, region, niche }) {
    const key = (await cfg('YOUTUBE_API_KEY'))!, shortsMax = Number(await cfg('SHORTS_MAX_SEC')) || 180;
    const after = new Date(Date.now() - WIN_MS[window]).toISOString();
    const q = new URLSearchParams({ part: 'id', type: 'video', order: 'viewCount', publishedAfter: after, regionCode: region, maxResults: '50', key });
    // Shorts: under 4 min (then filtered to SHORTS_MAX_SEC). Videos: 4–20 min, so a month of Shorts does not crowd them out of the 50 results.
    q.set('videoDuration', format === 'shorts' ? 'short' : 'medium');
    if (niche) q.set('q', niche);
    const s = await fetchJson('https://www.googleapis.com/youtube/v3/search?' + q);
    if (!s.ok) throw new Error('YouTube search: ' + (s.body?.error?.message || s.status));
    let ids = (s.body.items || []).map((x: any) => x.id?.videoId).filter(Boolean);
    if (window === 'day' && !niche) {
      const mp = await fetchJson('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({ part: 'id', chart: 'mostPopular', regionCode: region, maxResults: '50', key }));
      if (mp.ok) ids = ids.concat((mp.body.items || []).map((x: any) => x.id));
    }
    ids = [...new Set(ids)].slice(0, 50);
    if (!ids.length) return [];
    const v = await fetchJson('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({ part: 'snippet,statistics,contentDetails', id: ids.join(','), key }));
    if (!v.ok) throw new Error('YouTube videos: ' + (v.body?.error?.message || v.status));
    const since = Date.now() - WIN_MS[window];
    return (v.body.items || []).map((it: any) => ({
      network: 'youtube', format, title: it.snippet?.title, channel: it.snippet?.channelTitle, url: (format === 'shorts' ? 'https://www.youtube.com/shorts/' : 'https://www.youtube.com/watch?v=') + it.id,
      thumbnail_url: it.snippet?.thumbnails?.high?.url || it.snippet?.thumbnails?.default?.url || null, views: Number(it.statistics?.viewCount ?? 0), published_at: it.snippet?.publishedAt,
      duration_sec: isoDur(it.contentDetails?.duration), niche, region, source: 'youtube', sample: false } as TrendingItem))
      .filter((x: TrendingItem) => (format === 'shorts' ? (x.duration_sec || 0) <= shortsMax : (x.duration_sec || 0) > shortsMax) && (!x.published_at || Date.parse(x.published_at) >= since || window === 'day'))
      .sort((a: TrendingItem, b: TrendingItem) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  }
};

// Instagram and TikTok have no public trending API. Plug in a licensed data provider that returns this JSON shape:
// GET {TRENDING_PROVIDER_URL}?network=instagram|tiktok&window=day|week|month&format=reels|shorts&region=MY&niche=...
//   Authorization: Bearer {TRENDING_PROVIDER_KEY}  →  { items: TrendingItem-like objects }
export const httpProvider: TrendingProvider = {
  name: 'provider', formats: ['reels', 'shorts'],
  async available() { return !!(await cfg('TRENDING_PROVIDER_URL')) && !!(await cfg('TRENDING_PROVIDER_KEY')); },
  async fetch({ window, format, region, niche }) {
    const url = (await cfg('TRENDING_PROVIDER_URL'))!, key = (await cfg('TRENDING_PROVIDER_KEY'))!;
    const nets = format === 'reels' ? ['instagram'] : ['tiktok'];
    const out: TrendingItem[] = [];
    for (const network of nets) {
      const r = await fetchJson(`${url}?` + new URLSearchParams({ network, window, format, region, niche: niche || '' }), { headers: { Authorization: `Bearer ${key}` } });
      if (!r.ok) throw new Error('Trending provider: ' + r.status);
      (r.body.items || []).forEach((x: any) => { if (x && x.url) out.push({ network, format, title: x.title || '', channel: x.channel || x.author || '', url: x.url, thumbnail_url: x.thumbnail_url || x.thumbnail || null, views: x.views ?? null, published_at: x.published_at || null, duration_sec: x.duration_sec ?? null, niche, region, source: 'provider', sample: false }); });
    }
    return out.sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  }
};

// Clearly labelled sample rows so the screen works before any key exists. Links open a public search, not someone's video.
export const sampleProvider: TrendingProvider = {
  name: 'sample', formats: ['reels', 'shorts', 'videos'],
  async available() { return true; },
  async fetch({ window, format, region, niche }) {
    const topics = ['a morning routine that saves an hour', 'three money mistakes before 30', 'a shop owner’s first sale', 'the 10-second kitchen trick', 'how a late clock changed a reading'];
    const net = format === 'reels' ? 'instagram' : format === 'shorts' ? 'tiktok' : 'youtube';
    const mult = { day: 1, week: 4, month: 12 }[window];
    return topics.map((t, i) => {
      const q = encodeURIComponent((niche ? niche + ' ' : '') + t);
      const url = net === 'instagram' ? `https://www.instagram.com/explore/search/keyword/?q=${q}` : net === 'tiktok' ? `https://www.tiktok.com/search?q=${q}` : `https://www.youtube.com/results?search_query=${q}`;
      return { network: net, format, title: 'Sample: ' + t, channel: 'Sample data', url, thumbnail_url: null, views: Math.round((5 - i) * 180000 * mult), published_at: new Date(Date.now() - (i + 1) * 3600e3 * mult).toISOString(),
        duration_sec: format === 'videos' ? 480 + i * 60 : 20 + i * 7, niche, region, source: 'sample', sample: true } as TrendingItem;
    });
  }
};
export const PROVIDERS = [youtubeProvider, httpProvider];
