// Insights rules from the spec. Thresholds are data (settings.thresholds), never hard-coded at call sites.
export const DEFAULT_THRESHOLDS = { followUpTimes: 3, followUpSkipMax: 35, followUpSharesPer100: 8, remakeTimes: 3, remakeSkipBelow: 35,
  recutSharesPer100: 8, recutSkipMin: 40, breakoutTimes: 5, usualMinPosts: 10, usualWindowDays: 90 };

export function median(a) {
  a = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null; const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

// posts: [{network, postedAt(ms), views}]
export function usualViews(posts, network, th = DEFAULT_THRESHOLDS, now = Date.now()) {
  const since = now - th.usualWindowDays * 864e5;
  const vs = posts.filter(p => p.network === network && p.postedAt && p.postedAt >= since && p.views != null).map(p => p.views);
  return { usual: vs.length >= th.usualMinPosts ? median(vs) : null, count: vs.length, needed: th.usualMinPosts };
}

export const sharesPer100 = s => (s && s.likes && s.shares != null) ? s.shares / s.likes * 100 : null;
export const savesPer100 = s => (s && s.likes && s.saves != null) ? s.saves / s.likes * 100 : null;
export const timesUsual = (views, usual) => (views != null && usual) ? views / usual : null;
export const watchThrough = s => (s && s.avgWatchSec != null && s.lengthSec) ? Math.min(100, s.avgWatchSec / s.lengthSec * 100) : null;

// Returns one of: followUp, remake, recut, keep
export function instruction(s, usual, th = DEFAULT_THRESHOLDS) {
  const x = timesUsual(s.views, usual), sp = sharesPer100(s), sk = s.skipRate;
  if (x != null && x >= th.followUpTimes && sk != null && sk <= th.followUpSkipMax && sp != null && sp >= th.followUpSharesPer100) return 'followUp';
  if ((x != null && x >= th.remakeTimes) || (sk != null && sk < th.remakeSkipBelow)) return 'remake';
  if (sp != null && sp >= th.recutSharesPer100 && sk != null && sk >= th.recutSkipMin) return 'recut';
  return 'keep';
}

// history: [{postedAt(ms), reach}] → best weekday/hour from the user's own reach (needs >= minPosts)
export function bestSlot(history, minPosts = 8) {
  const h = history.filter(p => p.postedAt && p.reach != null);
  if (h.length < minPosts) return null;
  const by = {};
  h.forEach(p => { const d = new Date(p.postedAt), k = d.getDay() + '-' + d.getHours(); (by[k] = by[k] || []).push(p.reach); });
  let best = null;
  Object.keys(by).forEach(k => { const m = median(by[k]); if (by[k].length >= 2 && (!best || m > best.m)) best = { k, m, n: by[k].length }; });
  if (!best) return null;
  const [day, hour] = best.k.split('-').map(Number);
  return { day, hour, medianReach: best.m, posts: best.n };
}

export function nextOccurrence(day, hour, from = new Date()) {
  const d = new Date(from); d.setMinutes(0, 0, 0); d.setHours(hour);
  let add = (day - d.getDay() + 7) % 7; if (add === 0 && d <= from) add = 7;
  d.setDate(d.getDate() + add); return d;
}
