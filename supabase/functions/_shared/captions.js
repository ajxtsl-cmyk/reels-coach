// Caption drafting in Bahasa Malaysia (ms), English (en) and Chinese (zh).
// TemplateDrafter is rule-based and runs anywhere (browser or server). An LLM drafter can replace it on the server
// through the same draft(input) -> result shape (see llm.ts). Output is a first draft: the user edits or accepts.
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const T = {
  en: {
    hooks: ['Most people get {topic} wrong. Here’s the fix.', '3 things about {topic} I wish I knew sooner.', 'The {topic} mistake that cost us a month.', 'Before you start {topic}, watch this.'],
    story: ['{brand} helps {audience} with {sells}.', 'This one is about {topic}.'],
    asks: { save: 'Save this for later.', send: 'Send this to someone who needs it.', follow: 'Follow for part 2.' },
    titleSuffix: ''
  },
  ms: {
    hooks: ['Ramai orang silap bab {topic}. Ini caranya.', '3 perkara tentang {topic} yang saya harap saya tahu lebih awal.', 'Silap {topic} ni buat kami rugi sebulan.', 'Sebelum mula {topic}, tengok ni dulu.'],
    story: ['{brand} bantu {audience} dengan {sells}.', 'Video ni tentang {topic}.'],
    asks: { save: 'Simpan video ni untuk nanti.', send: 'Hantar pada kawan yang perlukan ni.', follow: 'Follow untuk bahagian 2.' }
  },
  zh: {
    hooks: ['大多数人在{topic}上都做错了，答案在这里。', '关于{topic}，我希望早点知道的3件事。', '{topic}的这个错误，让我们白白浪费了一个月。', '开始{topic}之前，先看完这个。'],
    story: ['{brand}帮助{audience}解决{sells}。', '这支视频讲的是{topic}。'],
    asks: { save: '先收藏，之后用得上。', send: '转发给需要的朋友。', follow: '关注我，看第二集。' }
  }
};
export const LANGS = ['ms', 'en', 'zh'];
export const LANG_NAMES = { ms: 'Bahasa Malaysia', en: 'English', zh: '中文' };

function fill(tpl, v) { return tpl.replace(/\{(\w+)\}/g, (_, k) => (v[k] || '').trim()); }
function hasAll(tpl, v) { return (tpl.match(/\{(\w+)\}/g) || []).every(m => (v[m.slice(1, -1)] || '').trim()); }
export function wordCount(s) {
  s = String(s || '').trim(); if (!s) return 0;
  const cjk = (s.match(/[\u3400-\u9fff]/g) || []).length, latin = s.replace(/[\u3400-\u9fff]/g, ' ').trim();
  return (latin ? latin.split(/\s+/).filter(Boolean).length : 0) + Math.ceil(cjk / 2);
}
function tagify(s) {
  s = String(s || '').replace(/[#@]/g, '').trim(); if (!s) return '';
  if (CJK.test(s)) return '#' + s.replace(/[\s\p{P}]/gu, '').slice(0, 8);
  const w = s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(x => x && !/^(a|an|the|to|of|your|and|for|in|on|my|our|dan|yang|untuk|di)$/.test(x));
  return w.length ? '#' + w.slice(0, 2).join('') : '';
}
export function hashtags(input, lang) {
  const b = input.brand || {}, out = [];
  [b.name, input.topic, b.niche, lang === 'ms' ? 'malaysia' : ''].forEach(x => { const t = tagify(x); if (t && t.length > 2 && !out.includes(t)) out.push(t); });
  (input.extraTags || []).forEach(t => { t = t.startsWith('#') ? t : '#' + t; if (!out.includes(t)) out.push(t); });
  return out.slice(0, 5);
}
function pickHook(lang, v, seed) {
  const list = T[lang].hooks.filter(h => hasAll(h, v)); if (!list.length) return '';
  return fill(list[Math.abs(seed) % list.length], v);
}

// input: {brand:{name,handle,sells,audience,niche,website}, topic, hook, ask:'save'|'send'|'follow', cta, langs, mix, seed}
export function draftCaptions(input) {
  const b = input.brand || {}, langs = (input.langs && input.langs.length ? input.langs : ['en']).filter(l => T[l]);
  const seed = input.seed || 0, askKey = input.ask || 'save';
  const byLang = {};
  langs.forEach(l => {
    const tb = input.topicByLang || {};
    const v = { brand: b.name, audience: (b.audienceByLang || {})[l] || b.audience, sells: (b.sellsByLang || {})[l] || b.sells, topic: tb[l] || input.topic || '' };
    const hook = (input.hookByLang && input.hookByLang[l]) || (input.hook && (langs.length === 1 || (l === 'zh') === CJK.test(input.hook)) ? input.hook : '') || pickHook(l, v, seed) || (input.hook || '');
    const story = T[l].story.filter(s => hasAll(s, v)).map(s => fill(s, v)).join(l === 'zh' ? '' : ' ');
    const ask = (input.ctaByLang && input.ctaByLang[l]) || (input.cta && langs.length === 1 ? input.cta : '') || T[l].asks[askKey];
    const tags = hashtags(input, l);
    const caption = [hook, story, ask].filter(Boolean).join('\n') + (tags.length ? '\n\n' + tags.join(' ') : '');
    byLang[l] = { hook, story, ask, hashtags: tags, caption };
  });
  let caption;
  if (input.mix && langs.length > 1) {
    const tags = []; langs.forEach(l => byLang[l].hashtags.forEach(t => { if (!tags.includes(t)) tags.push(t); }));
    caption = langs.map(l => [byLang[l].hook, byLang[l].story, byLang[l].ask].filter(Boolean).join('\n')).join('\n\n') + '\n\n' + tags.slice(0, 5).join(' ');
  } else caption = byLang[langs[0]].caption;
  const main = byLang[langs[0]];
  const title = String(main.hook || input.topic || b.name || 'New video').replace(/[<>]/g, '').slice(0, 100);
  const perNetwork = {
    instagram: { caption }, facebook: { caption },
    tiktok: { caption: [main.hook, main.ask].filter(Boolean).join('\n') + (main.hashtags.length ? '\n' + main.hashtags.join(' ') : '') },
    youtube: { title, caption: caption.replace(/[<>]/g, '') }
  };
  return { byLang, caption, title, perNetwork, opening: openingCheck(main.hook), drafter: 'template' };
}

// ---------- opening-line check (EN / BM / ZH) ----------
const GREET = ['hi everyone', 'hi guys', 'hey guys', 'hello everyone', 'hello', 'welcome back', 'hi ', 'hey ', 'so today', 'assalamualaikum', 'salam semua', 'hai semua', 'hai ', 'selamat pagi', 'selamat datang', '大家好', '哈喽', '嗨', '各位好'];
const ANNOUNCE = ['today i want to', 'today i’m going to', "today i'm going to", 'in this video', 'i want to talk about', 'let me tell you about', 'hari ni saya nak', 'hari ini saya nak', 'dalam video ni', 'saya nak kongsi', '今天我想', '今天跟大家', '今天要讲', '这个视频', '我想跟大家'];
const PROMO = ['buy now', 'discount', 'promo', 'sale', 'limited time', 'order now', 'link in bio', 'beli sekarang', 'diskaun', 'murah', 'tawaran', '优惠', '促销', '限时', '下单', '折扣'];
export function openingCheck(text) {
  const t = String(text || '').trim(), low = t.toLowerCase().replace(/[’]/g, "'");
  if (!t) return null;
  const n = wordCount(t), notes = []; let score = 100;
  const g = GREET.find(x => low.startsWith(x.replace(/[’]/g, "'")) || (x.length > 4 && low.includes(x)));
  if (g) { score -= 35; notes.push({ k: 'greeting', bad: true }); } else notes.push({ k: 'noGreeting' });
  const a = ANNOUNCE.find(x => low.includes(x.replace(/[’]/g, "'")));
  if (a) { score -= 20; notes.push({ k: 'announces', bad: true }); }
  if (n <= 8) notes.push({ k: 'short', n }); else if (n < 25) { score -= 15; notes.push({ k: 'long', n, bad: true }); } else { score -= 30; notes.push({ k: 'veryLong', n, bad: true }); }
  const specific = /\d/.test(t) || /[一二三四五六七八九十百千万]/.test(t) || /\b(one|two|three|four|five|ten|hundred|hour|minutes?|days?|weeks?|months?|years?|rm|satu|dua|tiga|lima|jam|minit|hari|minggu|bulan|tahun)\b/i.test(t);
  if (specific) notes.push({ k: 'specific' }); else { score -= 15; notes.push({ k: 'notSpecific', bad: true }); }
  const p = PROMO.find(x => low.includes(x));
  if (p) { score -= 25; notes.push({ k: 'promo', bad: true }); }
  if (/[?？]|why|how|kenapa|macam mana|为什么|怎么|here’s|here's|ini caranya/.test(low)) notes.push({ k: 'openLoop' });
  if (g || a) score = Math.min(score, 40);
  score = Math.max(0, Math.min(100, score));
  return { score, verdict: score >= 70 ? 'strong' : score >= 45 ? 'ok' : 'rewrite', words: n, notes };
}
export function rewriteOpening(text, input = {}) {
  let t = String(text || '').trim();
  GREET.concat(ANNOUNCE).forEach(x => { t = t.replace(new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ''); });
  t = t.replace(/^[\s,.!，。！]+/, '').replace(/^(talk about|share|tell you about|cerita tentang|kongsi tentang|cakap pasal|聊聊|讲讲|分享)\s*/i, '').trim();
  const lang = CJK.test(text) ? 'zh' : /\b(saya|nak|ni|tak|dengan|untuk)\b/i.test(text) ? 'ms' : 'en';
  const topic = input.topic || t.split(/[.!?。！？]/)[0].slice(0, 40);
  return pickHook(lang, { topic, brand: (input.brand || {}).name }, input.seed || 1) || t;
}
