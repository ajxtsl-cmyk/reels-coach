// Network rules shared by the app and the server. Figures re-checked against each network's docs before going live (see SETUP.md).
export const NETWORKS = ['instagram', 'facebook', 'tiktok', 'youtube'];
export const RULES = {
  instagram: { name: 'Instagram', short: 'IG', color: '#c13584', captionMax: 2200, captionUnit: 'chars', hashtagsMax: 30, titleMax: 0,
    video: { minSec: 3, maxSec: 900, maxBytes: 300 * 1048576, prefer: '9:16' }, dailyLimit: 100,
    note: 'Professional (business or creator) accounts only. Reels up to 15 minutes through the API.' },
  facebook: { name: 'Facebook', short: 'FB', color: '#1877f2', captionMax: 2200, captionUnit: 'chars', hashtagsMax: 30, titleMax: 0,
    video: { minSec: 3, maxSec: 90, maxBytes: 1024 * 1048576, prefer: '9:16' }, dailyLimit: 30,
    note: 'Posts to a Facebook Page as a reel (3 to 90 seconds).' },
  tiktok: { name: 'TikTok', short: 'TT', color: '#111111', captionMax: 2200, captionUnit: 'UTF-16', hashtagsMax: 30, titleMax: 0,
    video: { minSec: 3, maxSec: 600, maxBytes: 4096 * 1048576, prefer: '9:16' }, dailyLimit: 15,
    note: 'Until Antzy passes TikTok’s audit, posts are private and the account must be private.' },
  youtube: { name: 'YouTube', short: 'YT', color: '#ff0000', captionMax: 5000, captionUnit: 'bytes', hashtagsMax: 15, titleMax: 100,
    video: { minSec: 1, maxSec: 43200, maxBytes: 256 * 1073741824, prefer: '9:16' }, dailyLimit: 100, shortsMaxSec: 180,
    note: 'Vertical or square videos up to 3 minutes count as Shorts. The app-wide default quota is about 100 uploads a day.' }
};

export function measure(network, text) {
  const r = RULES[network]; text = String(text || '');
  if (!r) return text.length;
  if (r.captionUnit === 'bytes') return new TextEncoder().encode(text).length;
  if (r.captionUnit === 'UTF-16') return text.length;
  return Array.from(text).length;
}

export function shapeOf(meta) {
  if (!meta || !meta.width || !meta.height) return null;
  const r = meta.width / meta.height;
  return r < 0.8 ? 'vertical' : r > 1.25 ? 'horizontal' : 'square';
}

// Which networks will accept this video, and why not. meta = {durationSec, width, height, sizeBytes}
export function checkVideo(meta, network) {
  const r = RULES[network], out = { ok: true, notes: [] };
  if (!r || !meta) return out;
  const d = meta.durationSec, sz = meta.sizeBytes, shape = shapeOf(meta);
  if (d != null && d < r.video.minSec) { out.ok = false; out.notes.push({ k: 'tooShort', min: r.video.minSec }); }
  if (d != null && d > r.video.maxSec) { out.ok = false; out.notes.push({ k: 'tooLong', max: r.video.maxSec }); }
  if (sz != null && sz > r.video.maxBytes) { out.ok = false; out.notes.push({ k: 'tooBig', maxMB: Math.round(r.video.maxBytes / 1048576) }); }
  if (shape === 'horizontal' && network !== 'youtube') out.notes.push({ k: 'notVertical' });
  if (network === 'youtube' && d != null) out.notes.push({ k: (d <= r.shortsMaxSec && shape !== 'horizontal') ? 'isShort' : 'isLong' });
  return out;
}

export function checkCaption(network, caption, title) {
  const r = RULES[network], issues = [];
  if (!r) return issues;
  const m = measure(network, caption);
  if (m > r.captionMax) issues.push({ k: 'captionTooLong', n: m, max: r.captionMax });
  const tags = (String(caption || '').match(/#[^\s#]+/g) || []).length;
  if (tags > r.hashtagsMax) issues.push({ k: 'tooManyTags', n: tags, max: r.hashtagsMax });
  if (network === 'youtube') {
    const t = String(title || '').trim();
    if (!t) issues.push({ k: 'titleMissing' });
    else if (t.length > r.titleMax) issues.push({ k: 'titleTooLong', n: t.length, max: r.titleMax });
    if (/[<>]/.test(caption + t)) issues.push({ k: 'angleBrackets' });
  }
  return issues;
}

// Options each network needs before a post can be approved (TikTok's audit requires the user to choose privacy themselves).
export function checkOptions(network, o = {}) {
  const issues = [];
  if (network === 'tiktok') {
    if (!o.privacy) issues.push({ k: 'tiktokPrivacy' });
    if (o.commercial && !o.brandOrganic && !o.brandedContent) issues.push({ k: 'tiktokCommercial' });
  }
  if (network === 'youtube') {
    if (!o.visibility) issues.push({ k: 'ytVisibility' });
    if (o.madeForKids == null) issues.push({ k: 'ytKids' });
  }
  return issues;
}
