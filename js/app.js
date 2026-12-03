/* Antzy – vanilla JS, localStorage only. Method: The Viral Reels Playbook 2026 (Buzzfy Research). */
(function () {
  'use strict';
  var KEY = 'antzy.v1', OLDKEY = 'reelscoach.v1';
  var $app = document.getElementById('app');

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function num(v) { if (v === '' || v == null) return null; var n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) ? n : null; }
  function fmtN(n) { if (n == null) return '–'; if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M'; if (n >= 1e4) return Math.round(n / 1e3) + 'K'; if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'; return String(Math.round(n)); }
  function fmtX(x) { if (x == null) return '–'; return (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10) + '×'; }
  function wordCount(s) { var t = String(s || '').trim(); return t ? t.split(/\s+/).length : 0; }
  function hasCJK(s) { return /[\u3400-\u9fff]/.test(s); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateInput(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtDT(ms) { return new Date(ms).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  function fmtD(ms) { return new Date(ms).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }); }
  function dur(ms) { var a = Math.abs(ms), h = Math.floor(a / 36e5), m = Math.floor(a % 36e5 / 6e4); if (h >= 48) return Math.floor(h / 24) + 'd ' + (h % 24) + 'h'; return h + 'h ' + m + 'm'; }
  function deep(o) { return JSON.parse(JSON.stringify(o)); }
  function $(sel, root) { return (root || document).querySelector(sel); }

  /* ---------- state ---------- */
  function defaults() {
    var p = RC.PRESETS.hecg;
    return {
      v: 1,
      settings: { preset: 'hecg', brand: p.brand, handle: p.handle, site: p.site, tagline: p.tagline, niche: p.niche,
                  median: null, normalSkip: null, slots: deep(p.slots) },
      favs: [], reels: [], waiting: 0,
      draft: { format: '', opening: '', send: '', checks: {}, na: {} },
      checklist: {}, checked: 0,
      streaks: [], life: [],
      plan: { start: null, done: {} },
      queue: [], prefs: { lang: 'en', replySticker: false, pauseSched: false }, profile: { name: '' }
    };
  }
  var S;
  function load() {
    try {
      var raw = localStorage.getItem(KEY) || localStorage.getItem(OLDKEY);
      if (raw) {
        var o = JSON.parse(raw), d = defaults(); S = Object.assign(d, o);
        S.settings = Object.assign(d.settings, o.settings || {}); S.settings.slots = Object.assign(d.settings.slots, (o.settings || {}).slots || {});
        S.draft = Object.assign(defaults().draft, o.draft || {}); S.plan = Object.assign(defaults().plan, o.plan || {}); S.prefs = Object.assign(defaults().prefs, o.prefs || {}); S.profile = Object.assign(defaults().profile, o.profile || {}); if (!Array.isArray(S.queue)) S.queue = [];
        return;
      }
    } catch (e) {}
    S = defaults();
  }
  var saveFail = false;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFail = false; } catch (e) { saveFail = true; } }
  load();

  /* ---------- toast, clipboard, download ---------- */
  var toastT;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 1800); }
  function copy(text) {
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 99999); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); toast(ok ? 'Copied' : 'Press and hold to copy'); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, fallback); else fallback();
  }
  function download(name, mime, content) {
    var blob = new Blob([content], { type: mime }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function icsDate(ms) { var d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z'; }
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function icsEvent(title, startMs, desc) {
    return ['BEGIN:VEVENT', 'UID:' + uid() + '@antzy', 'DTSTAMP:' + icsDate(Date.now()), 'DTSTART:' + icsDate(startMs), 'DTEND:' + icsDate(startMs + 15 * 60000),
      'SUMMARY:' + icsEscape(title), 'DESCRIPTION:' + icsEscape(desc), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  }
  function icsFile(events) { return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Antzy//EN'].concat(events, ['END:VCALENDAR']).join('\r\n'); }

  /* ---------- routing ---------- */
  var TABS = [
    { k: 'home', label: 'Today', ico: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
    { k: 'hooks', label: 'Hooks', ico: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>' },
    { k: 'compose', label: 'Compose', ico: '<path d="M12 8v8M8 12h8"/><rect x="3" y="3" width="18" height="18" rx="5"/>' },
    { k: 'cal', label: 'Calendar', ico: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
    { k: 'reels', label: 'Insights', ico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' },
    { k: 'more', label: 'More', ico: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>' }
  ];
  var SEGS = {
    reels: [['lib', 'Library'], ['num', 'Numbers'], ['draft', 'Draft'], ['checklist', 'Checklist'], ['fix', 'Fix-it']],
    compose: [['post', 'Composer'], ['remix', 'Remix Lab']],
    cal: [['month', 'Calendar'], ['queue', 'Queue']],
    grow: [['streak', 'Hot streak'], ['life', 'Second life'], ['plan', '30 days']],
    more: [['menu', 'All'], ['read', 'Playbook'], ['cases', 'Case files'], ['accounts', 'Accounts'], ['billing', 'Billing'], ['help', 'Help'], ['about', 'About']]
  };
  var route = { tab: 'home', seg: '' };
  function parseHash() {
    var h = (location.hash || '#home').replace(/^#\/?/, '').split('/');
    var tab = h[0] || 'home';
    if (tab === 'settings') { route = { tab: 'settings', seg: '' }; return; }
    if (!(tab === 'grow' || TABS.some(function (t) { return t.k === tab; }))) tab = 'home';
    if (tab === 'reels' && h[1] === 'sched') { route = { tab: 'compose', seg: '' }; return; }
    var seg = h[1] || (SEGS[tab] ? SEGS[tab][0][0] : '');
    if (SEGS[tab] && !SEGS[tab].some(function (s) { return s[0] === seg; })) seg = SEGS[tab][0][0];
    route = { tab: tab, seg: seg };
  }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }

  /* ---------- core computations (numbers are the playbook's) ---------- */
  function mult(views, med) { return (views != null && med) ? views / med : null; }
  function bandFor(skip) { for (var i = 0; i < RC.SKIP_BANDS.length; i++) { var b = RC.SKIP_BANDS[i]; if (skip >= b.lo && skip < b.hi) return b; } return RC.SKIP_BANDS[RC.SKIP_BANDS.length - 1]; }
  function multLabel(x) {
    if (x == null) return { cls: 'mute', t: 'set your normal' };
    if (x >= 10) return { cls: 'gold', t: '10× reel' };
    if (x >= 5) return { cls: 'gold', t: 'Breakout' };
    if (x >= 3) return { cls: 'good', t: 'Signal (3×+)' };
    if (x >= 1) return { cls: 'mute', t: 'About normal or better' };
    return { cls: 'mute', t: 'Below normal' };
  }
  function reelStats(r) {
    var spl = (r.likes && r.shares != null) ? r.shares / r.likes * 100 : null;
    return { x: mult(r.views, normalFor(r.net)), spl: spl };
  }
  function diagnose(r) {
    var st = reelStats(r), skip = r.skip, spl = st.spl, out = [], ns = S.settings.normalSkip;
    var skipBad = skip != null && (skip > 45 || (ns != null && skip > ns));
    var skipGood = skip != null && skip < 40;
    if (skipBad) out.push({ t: 'Fix the opening first', d: 'Skip rate is ' + skip + '%' + (skip > 45 ? ' (above 45%)' : ' (above your normal of ' + ns + '%)') + '. Rewrite the first line, open on the peak moment, and get words on screen in frame one.', link: '#hooks' });
    if (skipGood && spl != null && spl < 5) out.push({ t: 'Strong hook, weak payoff', d: 'Skip is good but shares are ' + spl.toFixed(1) + ' per 100 likes (under 5). Give people a reason to send it: more useful, more “this is so you”, or more surprising.', link: '#reels/draft' });
    if (spl != null && spl > 8 && skip != null && skip > 45) out.push({ t: 'Great content, slow start', d: 'Shares are high (' + spl.toFixed(1) + ' per 100 likes) but the opening loses people. Re-cut the opening and post it again as a Trial Reel.', link: '#grow/life' });
    if (skipGood && spl != null && spl > 8) out.push({ t: 'Both strong: follow up within 48 hours', d: 'Holding viewers and getting sent is the winning pair. Post the sequel now.', link: '#grow/streak' });
    if (st.x != null && st.x >= 3) out.push({ t: st.x >= 5 ? 'Breakout: start the 48-hour plan' : '3× signal: remake list + follow-up', d: 'Anything at 3× goes on your remake list and gets a follow-up.', link: '#grow/streak' });
    if (!out.length) {
      if (skip == null && spl == null) out.push({ t: 'Add skip rate or shares for a diagnosis', d: 'Instagram → open the reel → View insights → Skip rate, shares and likes.' });
      else out.push({ t: 'Nothing flagged', d: 'If everything looks right, reach can be held back for reasons that have nothing to do with the reel. Post the next one; don’t rework your plan because of one post.' });
    }
    return out;
  }

  /* ---------- hooks ---------- */
  function fillLine(tpl, plain) {
    var sl = S.settings.slots;
    return tpl.replace(/\{(\w+)\}/g, function (_, k) {
      var label, val;
      if (k === 'user') { label = RC.USER_PH; val = ''; }
      else { val = (sl[k] || '').trim(); var f = RC.SLOTS.filter(function (s) { return s.k === k; })[0]; label = '[' + (f ? f.label.split(' (')[0].toLowerCase().replace(/ \/ .*/, '') : k) + ']'; }
      if (plain) return val || label;
      return val ? '<mark>' + esc(val) + '</mark>' : '<mark class="blank">' + esc(label) + '</mark>';
    });
  }
  function wordPill(n) {
    var cls = n <= 8 ? 'good' : n < 25 ? 'warn' : 'bad';
    var note = n <= 4 ? 'short' : n <= 8 ? 'on target' : n < 25 ? 'trim to 8' : 'too long';
    return '<span class="pill ' + cls + '">' + n + ' words · ' + note + '</span>';
  }
  var hookState = { fam: 'mix', order: null, mixSeed: null };
  function hookLines() {
    var lines = [];
    if (hookState.fam === 'mix') {
      RC.FAMILIES.forEach(function (f, i) { var pick = ((hookState.mixSeed || 0) + i) % f.lines.length; lines.push({ fam: f, tpl: f.lines[pick] }); });
    } else {
      var f = RC.FAMILIES[parseInt(hookState.fam, 10) - 1];
      var idx = hookState.order ? hookState.order.slice() : f.lines.map(function (_, i) { return i; });
      idx.forEach(function (i) { lines.push({ fam: f, tpl: f.lines[i] }); });
    }
    return lines;
  }
  function hookLineHTML(l) {
    var plain = fillLine(l.tpl, true), n = wordCount(plain);
    var saved = S.favs.some(function (f) { return f.text === plain; });
    return '<div class="line"><div class="line-t">' + (hookState.fam === 'mix' ? '<span class="fam-tag">' + esc(l.fam.name) + '</span>' : '') + fillLine(l.tpl, false) + '</div>' +
      '<div class="line-m">' + wordPill(n) + (hasCJK(plain) ? '<span class="pill mute">8-word rule: English</span>' : '') +
      '<span class="spacer"></span><button class="icon-btn' + (saved ? ' on' : '') + '" data-act="fav" data-text="' + esc(plain) + '" aria-label="Save line">' + (saved ? '♥' : '♡') + '</button>' +
      '<button class="btn sm" data-act="copy" data-text="' + esc(plain) + '">Copy</button></div></div>';
  }
  function analyzeOpening(text) {
    var t = String(text || '').trim(), low = t.toLowerCase().replace(/[’]/g, "'");
    if (!t) return null;
    var n = wordCount(t);
    var greet = RC.GREETINGS.filter(function (g) { return low.indexOf(g.replace(/[’]/g, "'")) !== -1; })[0];
    var promo = RC.PROMO.filter(function (g) { return low.indexOf(g) !== -1; })[0];
    var digit = /\d/.test(t) || /[一二三四五六七八九十百千万]/.test(t);
    return [
      { ok: !greet, t: greet ? 'Starts with a greeting or intro (“' + greet + '”). Greetings were 17% less likely to break out. Delete it.' : 'No hello, no “so today”. Good.' },
      { ok: n <= 8, warn: n > 8 && n < 25, t: n + ' words. ' + (n <= 4 ? '4 or fewer beat the creator’s normal.' : n <= 8 ? 'Within the 8-word target.' : n < 25 ? 'Cut to 8 words or fewer; leave the “how” unanswered.' : '25+ word openings fell 11% below normal. Cut hard.') + (hasCJK(t) ? ' (The word rule is based on English; keep it as short as you would say it.)' : '') },
      { ok: digit, warn: !digit, t: digit ? 'Has a number or specific detail. Specific beats general.' : 'No number or specific detail. Add a number, a name or a result.' },
      { ok: !promo, t: promo ? 'Sounds promotional (“' + promo + '”). A promotional first line was the strongest sign of a weak hook. Earn attention first; pitch in the caption.' : 'Not selling. Good.' }
    ];
  }

  /* ---------- shared view bits ---------- */
  var GEAR = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>';
  function header(title, sub) {
    var s = S.settings;
    return '<header class="top"><div><div class="eyebrow">' + esc(s.brand) + (s.handle ? ' · ' + esc(s.handle) : '') + '</div><h1>' + title + '</h1></div>' +
      '<a class="gear" href="#settings" aria-label="Settings">' + GEAR + '</a></header>' + (sub ? '<p class="sub">' + sub + '</p>' : '');
  }
  function segBar(tab) {
    if (!SEGS[tab]) return '';
    return '<nav class="segs" role="tablist">' + SEGS[tab].map(function (s) { return '<a href="#' + tab + '/' + s[0] + '" class="' + (route.seg === s[0] ? 'on' : '') + '" role="tab">' + s[1] + '</a>'; }).join('') + '</nav>';
  }
  function needMedian() {
    return normal() ? '' : '<a class="notice" href="#settings">Set your <b>normal</b> (median views of your typical reel) so the app can tell you what counts as 3× and 5×. <span>Set it →</span></a>';
  }
  function sourceNote() { return '<p class="src">Method: ' + esc(RC.SOURCE) + '. Summaries in our own words, for personal use. Not affiliated with Buzzfy.</p>'; }
  function tile(l, v, s, cls) { return '<div class="t3 ' + (cls || '') + '"><small>' + l + '</small><b>' + v + '</b><span>' + s + '</span></div>'; }

  /* ---------- HOME ---------- */
  function vHome() {
    var s = S.settings, now = Date.now();
    var active = S.streaks.filter(function (x) { return !x.closed; });
    var nextDue = null;
    active.forEach(function (st) { RC.STREAK_STEPS.filter(function (p) { return p.due && !st.done[p.k]; }).forEach(function (p) { var d = st.hitAt + p.due * 36e5; if (!nextDue || d < nextDue.d) nextDue = { d: d, st: st, p: p }; }); });
    var lifeActive = S.life.filter(function (l) { return l.stage !== 'v2'; });
    var lifeDue = S.life.filter(function (l) { return l.checkAt && l.stage === 'trial' && l.checkAt <= now; });
    var planStart = S.plan.start, day = planStart ? Math.floor((now - planStart) / 864e5) + 1 : null, week = day ? Math.max(1, Math.min(4, Math.ceil(day / 7))) : null;
    var doneTasks = Object.keys(S.plan.done).filter(function (k) { return S.plan.done[k]; }).length;
    var focus;
    if (nextDue) {
      var left = nextDue.d - now;
      focus = { t: left < 0 ? 'Follow-up overdue' : 'Hot streak on', d: '“' + esc(nextDue.st.title) + '”: ' + esc(nextDue.p.t.toLowerCase()) + ' — ' + (left < 0 ? dur(left) + ' overdue' : dur(left) + ' left') + '.', href: '#grow/streak', cta: 'Open plan' };
    } else if (lifeDue.length) {
      focus = { t: 'Check your Trial Reel', d: '“' + esc(lifeDue[0].title) + '” has been up 48 hours. Did it beat your usual reach?', href: '#grow/life', cta: 'Log result' };
    } else if (!normal()) {
      focus = { t: 'Set your normal', d: 'Everything is measured against your own typical reel. Add its median views.', href: '#settings', cta: 'Settings' };
    } else if (!planStart) {
      focus = { t: 'Start the 30-day plan', d: 'Week 1 is about finding your winners. It takes one sitting.', href: '#grow/plan', cta: 'Start' };
    } else {
      var wk = RC.PLAN[week - 1], nt = null;
      wk.tasks.forEach(function (t, i) { if (!nt && !S.plan.done[wk.week + '-' + i]) nt = t; });
      focus = nt ? { t: 'Week ' + wk.week + ': ' + wk.name, d: esc(nt), href: '#grow/plan', cta: 'Open plan' } : { t: 'Week ' + wk.week + ' done', d: 'Keep going: post, score, repeat.', href: '#reels/num', cta: 'Score a reel' };
    }
    return header('Hold them.<br><span class="y">Get sent.</span> Repeat.') +
      '<section class="hero"><div class="eyebrow dim">Today’s focus</div><h2>' + esc(focus.t) + '</h2><p>' + focus.d + '</p><a class="btn y" href="' + focus.href + '">' + esc(focus.cta) + '</a></section>' +
      needMedian() +
      dsBadge() + '<div class="grid2">' +
        '<a class="tile" href="#hooks"><b>Hook Lab</b><span>Write an opening from the swipe-file families</span></a>' +
        '<a class="tile" href="#reels/lib"><b>Insights</b><span>Reels by platform, skip rate, shares</span></a>' +
        '<a class="tile" href="#reels/draft"><b>Draft score</b><span>Score an idea before you film</span></a>' +
        '<a class="tile" href="#compose"><b>Composer</b><span>One video, every platform</span></a>' +
        '<a class="tile" href="#reels/num"><b>Numbers</b><span>Skip rate · shares · × normal</span></a>' +
        '<a class="tile" href="#reels/checklist"><b>60-second check</b><span>Before you post</span></a>' +
      '</div>' +
      '<h3 class="sec">Status</h3><div class="card list">' +
        '<a class="row" href="#grow/streak"><span>Hot streaks active</span><b>' + active.length + '</b></a>' +
        '<div class="row"><span>Finished reels waiting <small>(keep 1–2 ready)</small></span><span class="stepper"><button data-act="wait" data-d="-1" aria-label="less">−</button><b>' + S.waiting + '</b><button data-act="wait" data-d="1" aria-label="more">+</button></span></div>' +
        '<a class="row" href="#grow/life"><span>Second-life reels in progress</span><b>' + lifeActive.length + '</b></a>' +
        '<a class="row" href="#grow/plan"><span>30-day plan</span><b>' + (planStart ? 'Day ' + Math.min(Math.max(day, 1), 30) + ' · ' + doneTasks + '/12' : 'Not started') + '</b></a>' +
        '<a class="row" href="#reels/num"><span>Reels logged by hand</span><b>' + S.reels.length + '</b></a>' +
        '<a class="row" href="#compose"><span>Queue entries</span><b>' + S.queue.length + '</b></a>' +
      '</div>' +
      '<h3 class="sec">Where to spend your effort</h3><ol class="effort card">' + RC.EFFORT.map(function (e) { return '<li><b>' + esc(e[0]) + '</b><span>' + esc(e[1]) + '</span></li>'; }).join('') + '</ol>' +
      '<p class="fine">The top three decide most of it. The numbers measure different things, so read the order, not the exact gaps.</p>' + sourceNote();
  }

  /* ---------- HOOKS ---------- */
  function vHooks() {
    var s = S.settings;
    var chips = '<button class="chip' + (hookState.fam === 'mix' ? ' on' : '') + '" data-act="fam" data-v="mix">Mix</button>' +
      RC.FAMILIES.map(function (f) { return '<button class="chip' + (String(hookState.fam) === String(f.id) ? ' on' : '') + '" data-act="fam" data-v="' + f.id + '"><i>0' + f.id + '</i> ' + esc(f.name) + '</button>'; }).join('');
    var fam = hookState.fam === 'mix' ? null : RC.FAMILIES[parseInt(hookState.fam, 10) - 1];
    var info = fam ? '<div class="famcard"><div class="bignum">0' + fam.id + '</div><div><b>' + esc(fam.name) + '</b><p>' + esc(fam.stat) + '</p><p class="best"><span>Best for</span> ' + esc(fam.best) + '</p></div></div>' :
      '<div class="famcard"><div class="bignum">8</div><div><b>One line from each family</b><p>Tap Shuffle for different openings. Fill the blanks once and they feed every line.</p></div></div>';
    var fields = RC.SLOTS.map(function (f) { return '<label class="fld"><span>' + esc(f.label) + '</span><input type="text" data-slot="' + f.k + '" value="' + esc(s.slots[f.k] || '') + '" placeholder="' + esc(f.hint) + '" autocomplete="off"></label>'; }).join('');
    return header('Hook Lab', 'Pick a family, fill in your topic, copy the line. Say it in the first second <b>and</b> put it on screen.') +
      '<details class="card fold"><summary>Your blanks <small>' + RC.SLOTS.filter(function (f) { return (s.slots[f.k] || '').trim(); }).length + ' of ' + RC.SLOTS.length + ' filled · tap to edit</small></summary><div class="flds">' + fields + '</div><p class="fine">Specific beats general. Only put in results you can back up.</p></details>' +
      '<div class="chips">' + chips + '</div>' + info +
      '<div id="hookLines">' + hookLines().map(hookLineHTML).join('') + '</div>' +
      '<button class="btn block" data-act="shuffle">Shuffle</button>' +
      '<h3 class="sec">Rewrite any opening in 30 seconds</h3>' +
      '<div class="card"><ol class="moves"><li>Delete everything before the first interesting word: no hello, no name, no “so today”.</li><li>Move the result, the number or the twist to the front.</li><li>Cut it to 8 words or fewer. Leave the “how” unanswered.</li></ol>' +
      '<label class="fld"><span>Paste your current opening</span><textarea id="openIn" rows="2" placeholder="Hey guys, welcome back! So today I wanted to share…">' + esc(S.draft.opening) + '</textarea></label><div id="openOut">' + openingOut(S.draft.opening) + '</div></div>' +
      '<h3 class="sec">Saved lines</h3><div id="favs">' + favsHTML() + '</div>' + sourceNote();
  }
  function openingOut(t) {
    var r = analyzeOpening(t);
    if (!r) return '<p class="fine">Type or paste an opening to check it against what winning openings do.</p>';
    return '<ul class="checks">' + r.map(function (x) { return '<li class="' + (x.ok ? 'ok' : x.warn ? 'warn' : 'no') + '"><i></i><span>' + esc(x.t) + '</span></li>'; }).join('') + '</ul>' + wordPill(wordCount(t)) +
      '<div class="btnrow"><button class="btn sm" data-act="copy" data-text="' + esc(t) + '">Copy</button><button class="btn sm ghost" data-act="fav" data-text="' + esc(t) + '">Save</button></div>';
  }
  function favsHTML() {
    if (!S.favs.length) return '<p class="fine">Tap ♡ on a line to keep it here.</p>';
    return S.favs.map(function (f, i) { return '<div class="line"><div class="line-t">' + esc(f.text) + '</div><div class="line-m">' + wordPill(wordCount(f.text)) + '<span class="spacer"></span><button class="icon-btn" data-act="favdel" data-i="' + i + '" aria-label="Remove">✕</button><button class="btn sm" data-act="copy" data-text="' + esc(f.text) + '">Copy</button></div></div>'; }).join('');
  }

  /* ---------- CHECK: reel numbers ---------- */
  var form = { title: '', views: '', likes: '', shares: '', saves: '', skip: '', format: '', net: 'instagram' };
  function numOut() {
    var r = { views: num(form.views), likes: num(form.likes), shares: num(form.shares), saves: num(form.saves), skip: num(form.skip), net: form.net };
    var st = reelStats(r);
    var tiles = '<div class="tiles3">' +
      tile('Skip rate', r.skip != null ? r.skip + '%' : '–', r.skip == null ? 'Target: under 40%' : r.skip < 30 ? 'Hit in the making' : r.skip < 40 ? 'On target (under 40%)' : r.skip <= 45 ? 'Above target' : 'Above 45%: opening', r.skip == null ? '' : r.skip < 40 ? 'good' : r.skip > 45 ? 'bad' : 'warn') +
      tile('Shares / 100 likes', st.spl != null ? st.spl.toFixed(1) : '–', st.spl == null ? 'Typical ≈ 2 · breakouts ≈ 12' : st.spl > 8 ? 'Worth repeating (over 8)' : st.spl < 5 ? 'Under 5: payoff' : 'Typical is about 2', st.spl == null ? '' : st.spl > 8 ? 'good' : st.spl < 5 ? 'warn' : '') +
      tile('× your normal', fmtX(st.x), multLabel(st.x).t, st.x == null ? '' : st.x >= 3 ? 'good' : '') + '</div>';
    var band = r.skip != null ? bandFor(r.skip) : null;
    var odds = band ? '<p class="odds">Reels in your skip-rate band (' + (band.hi >= 100 ? band.lo + '%+' : band.lo + '–' + band.hi + '%') + ') broke out <b>' + band.p + '%</b> of the time in the playbook’s data.</p>' : '';
    var has = r.skip != null || st.spl != null || st.x != null;
    return tiles + odds + (has ? '<div class="diag">' + diagnose(r).map(function (d) { return '<div class="dg"><b>' + esc(d.t) + '</b><p>' + esc(d.d) + '</p>' + (d.link ? '<a href="' + d.link + '">Go →</a>' : '') + '</div>'; }).join('') + '</div>' : '');
  }
  function fld(k, l) { return '<label class="fld"><span>' + l + '</span><input id="f_' + k + '" inputmode="decimal" type="text" value="' + esc(form[k]) + '" placeholder="–" autocomplete="off"></label>'; }
  function vNum() {
    var fmts = '<option value="">Format (optional)</option>' + RC.FORMATS.map(function (f) { return '<option value="' + f.k + '"' + (form.format === f.k ? ' selected' : '') + '>' + f.name + '</option>'; }).join('');
    var bars = RC.SKIP_BANDS.map(function (b) { return '<div class="bar" data-lo="' + b.lo + '"><span>' + (b.hi >= 100 ? '60%+' : b.lo + '–' + b.hi + '%') + '</span><i style="width:' + Math.max(b.p, 1.5) + '%"></i><em>' + b.p + '%</em></div>'; }).join('');
    return header('Reel numbers', 'Three numbers per reel. Check them weekly.') + segBar('reels') + needMedian() +
      '<div class="card"><div class="flds2">' +
        '<label class="fld wide"><span>Reel name</span><input id="f_title" type="text" value="' + esc(form.title) + '" placeholder="e.g. Launch-date mistake" autocomplete="off"></label>' +
        fld('views', 'Views') + fld('likes', 'Likes') + fld('shares', 'Shares') + fld('saves', 'Saves (opt.)') + fld('skip', 'Skip rate %') +
        '<label class="fld wide"><span>Platform</span><select id="f_net">' + LIVE_NETS.map(function (n) { return '<option value="' + n.k + '"' + (form.net === n.k ? ' selected' : '') + '>' + n.name + '</option>'; }).join('') + '</select></label><label class="fld wide"><select id="f_format">' + fmts + '</select></label></div>' +
        '<p class="fine">Instagram → open a reel → View insights → look for Skip rate.</p>' +
        '<div id="numOut">' + numOut() + '</div>' +
        '<div class="btnrow"><button class="btn y" data-act="logreel">Save to my reels</button><button class="btn ghost" data-act="clearform">Clear</button></div></div>' +
      '<h3 class="sec">Breakout chance by skip rate</h3><div class="card bars" id="bars">' + bars + '<p class="fine">Share of reels in each skip-rate band that got 5× the creator’s usual views (playbook data). Aim for under 40%.</p></div>' +
      '<h3 class="sec">My reels (' + S.reels.length + ')</h3>' + reelsList();
  }
  function reelsList() {
    if (!S.reels.length) return '<p class="fine">Nothing logged yet. Log your last 20 reels and write down your own normal (the middle one).</p>';
    return '<div class="reels">' + S.reels.slice().sort(function (a, b) { return b.ts - a.ts; }).map(function (r) {
      var st = reelStats(r), ml = multLabel(st.x), cand = (st.x != null && st.x >= 3) || (r.skip != null && r.skip < 35);
      var fm = r.format ? RC.FORMATS.filter(function (f) { return f.k === r.format; })[0] : null;
      return '<div class="reel card"><div class="reel-h"><b>' + netBadge(r.net) + ' ' + esc(r.title || 'Untitled reel') + '</b><span class="pill ' + ml.cls + '">' + (st.x != null ? fmtX(st.x) : fmtN(r.views) + ' views') + '</span></div>' +
        '<div class="reel-s">' + fmtN(r.views) + ' views' + (r.skip != null ? ' · skip ' + r.skip + '%' : '') + (st.spl != null ? ' · ' + st.spl.toFixed(1) + ' shares/100 likes' : '') + (fm ? ' · ' + fm.name : '') + ' · ' + fmtD(r.ts) + '</div>' +
        '<div class="btnrow tight">' + (st.x != null && st.x >= 3 ? '<button class="btn sm y" data-act="reel2streak" data-id="' + r.id + '">Start 48h plan</button>' : '') + (cand ? '<button class="btn sm" data-act="reel2life" data-id="' + r.id + '">Add to second life</button>' : '') + '<button class="btn sm ghost" data-act="reeldel" data-id="' + r.id + '">Delete</button></div></div>';
    }).join('') + '</div>';
  }

  /* ---------- CHECK: draft score ---------- */
  function draftScore() {
    var d = S.draft, items = [], applicable = 0, met = 0, open = analyzeOpening(d.opening);
    RC.DRAFT_CRITERIA.forEach(function (c) {
      var state;
      if (c.k === 'open') state = !open ? 'todo' : (open[0].ok && open[3].ok && wordCount(d.opening) <= 8 ? 'yes' : 'no');
      else if (c.k === 'send') state = d.send ? 'yes' : (d.checks.send === 'no' ? 'no' : 'todo');
      else if (c.k === 'story') { var f = RC.FORMATS.filter(function (x) { return x.k === d.format; })[0]; state = !f ? (d.checks.story === 'yes' ? 'yes' : d.checks.story === 'no' ? 'no' : 'todo') : (f.good || d.checks.story === 'yes' ? 'yes' : 'no'); }
      else state = d.na[c.k] ? 'na' : (d.checks[c.k] === 'yes' ? 'yes' : d.checks[c.k] === 'no' ? 'no' : 'todo');
      items.push({ c: c, s: state });
      if (state !== 'na') applicable++;
      if (state === 'yes') met++;
    });
    return { items: items, met: met, total: applicable };
  }
  function draftOut() {
    var r = draftScore(), nos = r.items.filter(function (i) { return i.s === 'no'; }), todo = r.items.filter(function (i) { return i.s === 'todo'; });
    var pct = r.total ? Math.round(r.met / r.total * 100) : 0;
    var verdict = nos.length ? 'Fix this first' : todo.length ? todo.length + ' still to answer' : 'All criteria met. Run the 60-second check and post it.';
    return '<div class="score"><div class="ring" style="--p:' + pct + '"><b>' + r.met + '<small>/' + r.total + '</small></b></div><div><b>criteria met</b><p>' + esc(verdict) + '</p></div></div>' +
      (nos.length ? '<div class="dg fixfirst"><small>FIX FIRST</small><b>' + esc(nos[0].c.title) + '</b><p>' + esc(nos[0].c.fix) + '</p></div>' : '') +
      (nos.length > 1 ? '<p class="fine">Then, in order: ' + nos.slice(1).map(function (i) { return esc(i.c.title); }).join(' → ') + '.</p>' : '');
  }
  function openingMini(t) { var r = analyzeOpening(t); if (!r) return ''; return '<ul class="checks small">' + r.map(function (x) { return '<li class="' + (x.ok ? 'ok' : x.warn ? 'warn' : 'no') + '"><i></i><span>' + esc(x.t) + '</span></li>'; }).join('') + '</ul>'; }
  function yesno(k, v, yesLabel, na) {
    return '<div class="yn"><button class="yb' + (v === 'yes' ? ' on' : '') + '" data-act="dyn" data-k="' + k + '" data-v="yes">' + (yesLabel || 'Yes') + '</button><button class="yb' + (v === 'no' ? ' on no' : '') + '" data-act="dyn" data-k="' + k + '" data-v="no">Not yet</button>' +
      (na ? '<button class="yb' + (S.draft.na[k] ? ' on' : '') + '" data-act="dna" data-k="' + k + '">' + esc(na) + '</button>' : '') + '</div>';
  }
  function vDraft() {
    var d = S.draft, r = draftScore();
    var fmtChips = RC.FORMATS.map(function (f) { return '<button class="chip' + (d.format === f.k ? ' on' : '') + '" data-act="dfmt" data-v="' + f.k + '">' + f.name + ' <i>' + f.x.toFixed(2) + '×</i></button>'; }).join('');
    var curF = RC.FORMATS.filter(function (x) { return x.k === d.format; })[0];
    var rows = r.items.map(function (it) {
      var c = it.c, ctl;
      if (c.k === 'open') ctl = '<textarea id="d_open" rows="2" placeholder="Type your first line">' + esc(d.opening) + '</textarea><div id="d_openOut">' + openingMini(d.opening) + '</div>';
      else if (c.k === 'send') ctl = '<div class="chips wrap">' + RC.SEND_REASONS.map(function (s) { return '<button class="chip' + (d.send === s.k ? ' on' : '') + '" data-act="dsend" data-v="' + s.k + '">' + s.name + '</button>'; }).join('') + '<button class="chip' + (d.checks.send === 'no' ? ' on no' : '') + '" data-act="dsend" data-v="none">Not yet</button></div>' + (d.send ? '<p class="fine">' + esc(RC.SEND_REASONS.filter(function (s) { return s.k === d.send; })[0].d) + ' Name who it is for.</p>' : '');
      else if (c.k === 'story') ctl = curF ? '<p class="fine">' + (curF.good ? 'Your format (' + curF.name + ') has something happening.' : esc(curF.name) + ' ran below normal (' + curF.x.toFixed(2) + '×). ' + esc(curF.recipe)) + '</p>' + (curF.good ? '' : yesno('story', d.checks.story, 'I wrapped it in a story anyway')) : yesno('story', d.checks.story) + '<p class="fine">Or pick a format above.</p>';
      else ctl = yesno(c.k, d.checks[c.k], '', c.na);
      return '<div class="crit ' + it.s + '"><div class="crit-h"><i></i><b>' + esc(c.title) + '</b></div><p class="why">' + esc(c.why) + '</p>' + ctl + (it.s === 'no' ? '<p class="fixline"><b>Fix:</b> ' + esc(c.fix) + '</p>' : '') + '</div>';
    }).join('');
    return header('Draft score', 'Score an idea against the playbook before you film. The fix-first order follows where the effort pays most.') + segBar('reels') +
      '<div class="card"><div class="eyebrow dim">Format <small>(breakout chance vs your own normal)</small></div><div class="chips wrap">' + fmtChips + '</div>' +
      (curF ? '<p class="fine"><b>' + curF.name + ':</b> ' + esc(curF.recipe) + '</p>' : '<p class="fine">Stories 1.20× → montages 0.75×. Pick the closest format.</p>') + '</div>' +
      '<div class="sticky-score card" id="dOut">' + draftOut() + '</div>' + rows +
      '<div class="btnrow"><button class="btn ghost" data-act="draftreset">Reset draft</button><a class="btn" href="#reels/checklist">Next: 60-second check</a></div>';
  }

  /* ---------- CHECK: checklist + fix-it ---------- */
  function vChecklist() {
    var done = RC.CHECKLIST.filter(function (_, i) { return S.checklist[i]; }).length, n = RC.CHECKLIST.length, pct = Math.round(done / n * 100);
    return header('60-second check', 'Run it before every post.') + segBar('reels') +
      '<div class="card score"><div class="ring" style="--p:' + pct + '"><b>' + done + '<small>/' + n + '</small></b></div><div><b>' + (done === n ? 'Ready to post.' : 'Tick each one honestly.') + '</b><p>' + S.checked + ' reels checked so far</p></div></div>' +
      '<div class="cl">' + RC.CHECKLIST.map(function (c, i) { return '<button class="cli' + (S.checklist[i] ? ' on' : '') + '" data-act="cl" data-i="' + i + '"><i></i><span><b>' + esc(c.t) + '</b><small>' + esc(c.d) + '</small></span></button>'; }).join('') + '</div>' +
      '<div class="btnrow"><button class="btn y" data-act="clposted"' + (done === n ? '' : ' disabled') + '>Posted — reset</button><button class="btn ghost" data-act="clreset">Reset</button></div>' +
      '<p class="fine">Re-post fixes as a Trial Reel with at least two real changes, so it counts as a new reel, not a repeat.</p>';
  }
  function vFix() {
    return header('When a reel stalls', 'Check in this order. Fix one thing. Post the new version.') + segBar('reels') +
      '<div class="fix">' + RC.FIXIT.map(function (f, i) { return '<div class="card fixc"><div class="fixn">' + (i + 1) + '</div><div><b>' + esc(f.q) + '</b><p>' + esc(f.a) + '</p>' + (f.tool ? '<a href="' + f.tool + '">Open tool →</a>' : '') + '</div></div>'; }).join('') + '</div>' +
      '<div class="card"><b>What to do with the three numbers</b><ul class="plain"><li><b>Good skip, low shares</b> → strong hook, weak payoff. Give people a reason to send it.</li><li><b>High shares, weak skip</b> → great content, slow start. Re-cut the opening and post it again.</li><li><b>Both strong</b> → post a follow-up within 48 hours.</li></ul></div>' +
      '<a class="btn block" href="#reels/num">Diagnose a reel with real numbers</a><p class="fine">Re-post fixes as a Trial Reel with at least two real changes, so it counts as a new reel, not a repeat.</p>';
  }

  /* ---------- GROW: hot streak ---------- */
  var sForm = { title: '', views: '' };
  function streakCheckOut() {
    var v = num(sForm.views), med = normal(), x = mult(v, med);
    if (!med) return '<p class="fine">Enter your normal above (median views of a typical reel).</p>';
    if (v == null) return '<p class="fine">Breakout = at least 5× your normal (' + fmtN(med * 5) + '+ views). The 48-hour plan starts at 3× (' + fmtN(med * 3) + '+).</p>';
    var ml = multLabel(x);
    return '<div class="verdict ' + ml.cls + '"><b>' + fmtX(x) + '</b><span>' + (x >= 5 ? 'Breakout. Start the 48-hour protocol now.' : x >= 3 ? 'A signal (3×+). Start the 48-hour protocol and add it to your remake list.' : x >= 1 ? 'Not a hit yet. One quiet post changes nothing; keep going.' : 'Below your normal. A low number doesn’t prove a reel was bad.') + '</span></div>' +
      (x >= 3 ? '<button class="btn y block" data-act="startstreak">Start 48-hour plan</button>' : '');
  }
  function vStreak() {
    var med = normal(), now = Date.now();
    var cards = S.streaks.length ? S.streaks.slice().sort(function (a, b) { return (a.closed ? 1 : 0) - (b.closed ? 1 : 0) || b.hitAt - a.hitAt; }).map(function (st) { return streakCard(st, now); }).join('') : '<p class="fine">No streak running. When a reel hits 3× your normal, start the plan the same day.</p>';
    return header('Hot streak', 'Hits come in clusters. When one lands, you’ve found something. Keep going.') + segBar('grow') + needMedian() +
      '<div class="card"><b>Is it a breakout?</b><div class="flds2"><label class="fld wide"><span>Reel name</span><input id="s_title" type="text" value="' + esc(sForm.title) + '" placeholder="Which reel took off?" autocomplete="off"></label>' +
      '<label class="fld"><span>Your normal</span><input id="s_med" inputmode="numeric" type="text" value="' + (med || '') + '" placeholder="median views"></label>' +
      '<label class="fld"><span>This reel’s views</span><input id="s_views" inputmode="numeric" type="text" value="' + esc(sForm.views) + '" placeholder="views"></label></div><div id="sOut">' + streakCheckOut() + '</div></div>' +
      '<h3 class="sec">48-hour protocol</h3>' + cards +
      '<h3 class="sec">How long the lift lasts</h3><div class="card bars lift">' + RC.STREAK_LIFT.map(function (l) { return '<div class="bar"><span>' + l[0] + '</span><i style="width:' + (l[1] / 2 * 100) + '%"></i><em>' + l[1].toFixed(2) + '×</em></div>'; }).join('') + '<p class="fine">Breakout chance of the posts around a breakout vs your normal rate (1.00×). The lift fades over about ten posts; that’s your window.</p></div>' +
      '<h3 class="sec">Before it happens</h3><div class="card"><p>Keep one or two reels finished and waiting. The worst time to start editing is while a reel is taking off.</p><div class="row nb"><span>Finished reels waiting</span><span class="stepper"><button data-act="wait" data-d="-1">−</button><b>' + S.waiting + '</b><button data-act="wait" data-d="1">+</button></span></div></div>' +
      '<h3 class="sec">Sequel ideas</h3><div class="card"><ul class="plain">' + RC.SEQUEL_IDEAS.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul><a class="lnk" href="#hooks">Reply-to-comment openings: Hook Lab family 08 →</a></div>' +
      '<h3 class="sec">Posting rhythm</h3><div class="card bars">' + RC.CONSISTENCY.map(function (c) { return '<div class="bar"><span>' + c[0] + '/wk</span><i style="width:' + (c[1] / 8 * 100) + '%"></i><em>' + c[1] + '%</em></div>'; }).join('') + '<p class="fine">Share of reels that broke out, by posts per week. Don’t post within 6 hours of the last one (0.92×): one a day beats three in an afternoon. Saturday–Sunday posts ran 1.10× normal.</p></div>';
  }
  function streakCard(st, now) {
    var steps = RC.STREAK_STEPS.map(function (p) {
      var done = !!st.done[p.k], due = p.due ? st.hitAt + p.due * 36e5 : null, left = due ? due - now : null;
      var badge = due && !done ? '<span class="pill ' + (left < 0 ? 'bad' : left < 6 * 36e5 ? 'warn' : 'mute') + '">' + (left < 0 ? dur(left) + ' overdue' : dur(left) + ' left') + '</span>' : (due ? '<span class="pill good">done</span>' : '');
      if (p.count) {
        var c = st.vein || 0;
        return '<div class="step"><span class="stepb"><b>' + esc(p.t) + '</b><small>' + esc(p.d) + '</small><span class="dots">' + [1, 2, 3, 4, 5].map(function (n) { return '<button class="dot' + (c >= n ? ' on' : '') + '" data-act="vein" data-id="' + st.id + '" data-n="' + n + '" aria-label="' + n + ' made">' + n + '</button>'; }).join('') + '<small>' + c + ' of 3–5 made</small></span></span></div>';
      }
      return '<button class="step' + (done ? ' on' : '') + '" data-act="sstep" data-id="' + st.id + '" data-k="' + p.k + '"><i></i><span class="stepb"><b>' + esc(p.t) + '</b>' + (p.d ? '<small>' + esc(p.d) + '</small>' : '') + (due ? '<small class="due">By ' + fmtDT(due) + '</small>' : '') + '</span>' + badge + '</button>';
    }).join('');
    var posts = st.posts || 0, cur = RC.STREAK_LIFT.filter(function (l) { return l[2] === posts; })[0], x = mult(st.views, normal());
    return '<div class="card streak' + (st.closed ? ' closed' : '') + '"><div class="reel-h"><b>' + esc(st.title) + '</b><span class="pill gold">' + (x ? fmtX(x) : fmtN(st.views) + ' views') + '</span></div>' +
      '<div class="reel-s">Hit logged ' + fmtDT(st.hitAt) + (st.closed ? ' · closed' : '') + '</div>' + (st.closed ? '' : steps +
      '<div class="row nb"><span>Posts since the hit' + (cur ? ' <small>(lift ' + cur[1].toFixed(2) + '×)</small>' : posts > 10 ? ' <small>(window over)</small>' : '') + '</span><span class="stepper"><button data-act="spost" data-id="' + st.id + '" data-d="-1">−</button><b>' + posts + '</b><button data-act="spost" data-id="' + st.id + '" data-d="1">+</button></span></div>') +
      '<div class="btnrow tight"><button class="btn sm ghost" data-act="sics" data-id="' + st.id + '">Reminders to calendar</button><button class="btn sm ghost" data-act="sclose" data-id="' + st.id + '">' + (st.closed ? 'Reopen' : 'Close') + '</button><button class="btn sm ghost" data-act="sdel" data-id="' + st.id + '">Delete</button></div></div>';
  }

  /* ---------- GROW: second life ---------- */
  var lForm = { title: '', views: '', skip: '' };
  function lifeOdds(l) {
    var x = mult(l.views, normal()), out = [];
    if (x != null) out.push(x >= 5 ? ['5×+ breakout', 35] : x >= 2 ? ['2–5× normal', 15] : x >= 1 ? ['1–2× normal', 7] : null);
    if (l.skip != null) out.push(l.skip < 30 ? ['skip under 30%', 37] : l.skip < 40 ? ['skip 30–40%', 26] : l.skip < 50 ? ['skip 40–50%', 16] : null);
    return out.filter(Boolean);
  }
  function lHint() {
    var l = { views: num(lForm.views), skip: num(lForm.skip) }, x = mult(l.views, normal()), parts = [];
    if (x != null) parts.push(fmtX(x) + ' your normal');
    var o = lifeOdds(l);
    if (o.length) parts.push(o.map(function (a) { return 'original ' + a[0] + ': ' + a[1] + '% of Trial re-posts beat the usual reach'; }).join(' · '));
    var cand = (x != null && x >= 3) || (l.skip != null && l.skip < 35);
    return parts.length ? esc(parts.join(' — ')) + (cand ? ' <b>Good candidate (3×+ or skip under 35%).</b>' : '') : 'The odds from the playbook’s Trial Reel test show here.';
  }
  function vLife() {
    var list = S.life.length ? S.life.map(lifeCard).join('') : '<p class="fine">Nothing here yet. List your reels from the last two years, divide each one’s views by your normal, and circle everything at 3× or more (or skip rate under 35%).</p>';
    return header('Second life', 'Your old hits are your best new posts. Remake them, then test on strangers with a Trial Reel.') + segBar('grow') + needMedian() +
      '<div class="card"><b>Add an old hit</b><div class="flds2"><label class="fld wide"><span>Reel name</span><input id="l_title" type="text" value="' + esc(lForm.title) + '" placeholder="Old reel name" autocomplete="off"></label>' +
      '<label class="fld"><span>Its views</span><input id="l_views" inputmode="numeric" type="text" value="' + esc(lForm.views) + '" placeholder="views"></label>' +
      '<label class="fld"><span>Skip rate %</span><input id="l_skip" inputmode="decimal" type="text" value="' + esc(lForm.skip) + '" placeholder="optional"></label></div>' +
      '<p id="lHint" class="fine">' + lHint() + '</p><button class="btn y block" data-act="addlife">Add to second-life list</button></div>' +
      '<h3 class="sec">Pipeline (' + S.life.length + ')</h3>' + list +
      '<h3 class="sec">How to do it</h3><div class="card"><ol class="moves"><li><b>Find them.</b> Circle everything at 3× or more and anything with a skip rate under 35%.</li><li><b>Remake them: change at least two things.</b> New opening, captions (if talking), a 20–40% tighter cut, or reply to a comment on the original.</li><li><b>Test them.</b> Post the remake as a Trial Reel (professional accounts: turn on Trial before posting). It goes only to non-followers, so a miss costs you nothing with your audience.</li><li><b>If it beats your usual reach,</b> share it to your feed and make one more version.</li></ol><p class="fine">A straight re-upload can be held back as a repeat. Change something real. A winning re-post can win again: 34% of new versions beat the usual reach vs 18% of first re-posts.</p></div>';
  }
  function lifeCard(l) {
    var stages = RC.LIFE_STAGES, idx = stages.map(function (s) { return s.k; }).indexOf(l.stage), x = mult(l.views, normal()), odds = lifeOdds(l), now = Date.now();
    var stg = stages.map(function (s, i) { return '<button class="stg' + (i < idx ? ' past' : i === idx ? ' now' : '') + '" data-act="lstage" data-id="' + l.id + '" data-k="' + s.k + '"><i>' + (i + 1) + '</i>' + s.name + '</button>'; }).join('');
    var nCh = RC.REMAKE_CHANGES.filter(function (c) { return l.changes && l.changes[c.k]; }).length;
    var chg = RC.REMAKE_CHANGES.map(function (c) { return '<button class="cli sm' + (l.changes && l.changes[c.k] ? ' on' : '') + '" data-act="lchg" data-id="' + l.id + '" data-k="' + c.k + '"><i></i><span><b>' + esc(c.t) + '</b>' + (c.d ? '<small>' + esc(c.d) + '</small>' : '') + '</span></button>'; }).join('');
    var due = l.checkAt && l.stage === 'trial' && l.checkAt <= now;
    return '<div class="card life"><div class="reel-h"><b>' + esc(l.title) + '</b><span class="pill ' + (x && x >= 5 ? 'gold' : 'mute') + '">' + (x ? fmtX(x) : fmtN(l.views) + ' views') + '</span></div>' +
      '<div class="reel-s">' + fmtN(l.views) + ' views' + (l.skip != null ? ' · skip ' + l.skip + '%' : '') + (odds.length ? ' · odds ' + odds.map(function (o) { return o[1] + '%'; }).join(' / ') : '') + '</div>' +
      '<div class="stgs">' + stg + '</div>' +
      '<details data-keep="' + l.id + '"><summary>Remake: ' + nCh + ' of 4 changes' + (nCh < 2 ? ' <span class="pill warn">need at least 2</span>' : ' <span class="pill good">enough</span>') + '</summary><div class="cl compact">' + chg + '</div></details>' +
      (l.stage === 'trial' ? '<div class="trialbox' + (due ? ' due' : '') + '"><b>Trial Reel' + (l.checkAt ? ': check ' + fmtDT(l.checkAt) : '') + '</b><p class="fine">' + (due ? 'Time to check. Did it beat your usual reach' + (normal() ? ' (' + fmtN(normal()) + ' views)' : '') + '?' : 'Check after 48 hours; the playbook measured Trial Reels at least 48 hours old.') + '</p><div class="btnrow tight"><button class="btn sm y" data-act="lresult" data-id="' + l.id + '" data-v="won">Beat usual reach</button><button class="btn sm ghost" data-act="lresult" data-id="' + l.id + '" data-v="miss">Didn’t</button><button class="btn sm ghost" data-act="lics" data-id="' + l.id + '">Calendar reminder</button></div></div>' : '') +
      (l.result === 'miss' ? '<p class="fine">It didn’t beat your usual reach, and that cost you nothing with your audience. Try a different opening or cut and post another version.</p>' : '') +
      (l.stage === 'won' ? '<p class="fine"><b>It beat your usual reach.</b> Share it to your feed, then make one more version.</p>' : '') +
      (S.prefs.replySticker && !(l.changes && l.changes.reply) ? '<p class="fine">Reply sticker is on: answer a comment with this remake.</p>' : '') + '<label class="fld"><span>Notes</span><input type="text" data-lnote="' + l.id + '" value="' + esc(l.note || '') + '" placeholder="What did you change?" autocomplete="off"></label>' +
      '<div class="btnrow tight"><button class="btn sm ghost" data-act="ldel" data-id="' + l.id + '">Remove</button></div></div>';
  }

  /* ---------- GROW: 30-day plan ---------- */
  function vPlan() {
    var start = S.plan.start, now = Date.now(), day = start ? Math.floor((now - start) / 864e5) + 1 : null, week = day ? Math.max(1, Math.min(4, Math.ceil(day / 7))) : null;
    var done = Object.keys(S.plan.done).filter(function (k) { return S.plan.done[k]; }).length;
    var head = start ? '<div class="card score"><div class="ring" style="--p:' + Math.round(done / 12 * 100) + '"><b>' + done + '<small>/12</small></b></div><div><b>' + (day < 1 ? 'Starts ' + fmtD(start) : day <= 30 ? 'Day ' + day + ' of 30' : 'Day 30 passed') + '</b><p>Started ' + fmtD(start) + '</p></div></div>' :
      '<div class="card"><b>Four weeks to your first breakout</b><p class="fine">Pick a start date. Tick tasks as you go.</p><label class="fld"><span>Start date</span><input type="date" id="p_start" value="' + dateInput(new Date()) + '"></label><button class="btn y block" data-act="planstart">Start the plan</button></div>';
    var links = ['<a class="lnk" href="#reels/num">Open reel numbers →</a>', '<a class="lnk" href="#hooks">Hook Lab →</a> · <a class="lnk" href="#grow/life">Second life →</a>', '<a class="lnk" href="#grow/streak">Hot streak →</a>', '<a class="lnk" href="#reels/num">Rescore →</a>'];
    return header('30-day plan', 'Four weeks to your first breakout.') + segBar('grow') + head +
      RC.PLAN.map(function (w) {
        var cur = week === w.week, wd = w.tasks.filter(function (_, i) { return S.plan.done[w.week + '-' + i]; }).length;
        return '<div class="card week' + (cur ? ' cur' : '') + '"><div class="week-h"><span class="wk">Week ' + w.week + '</span><b>' + esc(w.name) + '</b><small>' + wd + '/3' + (cur ? ' · this week' : '') + '</small></div>' +
          '<div class="cl compact">' + w.tasks.map(function (t, i) { var k = w.week + '-' + i; return '<button class="cli sm' + (S.plan.done[k] ? ' on' : '') + '" data-act="ptask" data-k="' + k + '"><i></i><span><b>' + esc(t) + '</b></span></button>'; }).join('') + '</div>' + links[w.week - 1] + '</div>';
      }).join('') + (start ? '<div class="btnrow"><button class="btn ghost" data-act="planreset">Reset plan</button></div>' : '');
  }

  /* ---------- LEARN ---------- */
  function vRead() {
    return header('The playbook', 'Short takeaways per chapter, in our own words. “Hold them. Get sent. Repeat.”') + segBar('more') +
      '<details class="card rules" open><summary>The whole book in ten rules</summary><ol>' + RC.RULES.map(function (r) { return '<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ol></details>' +
      RC.CHAPTERS.map(function (c) {
        return '<details class="card chap"><summary><span class="chn">' + c.n + '</span><span class="cht"><b>' + esc(c.title) + '</b><small><em>' + esc(c.big) + '</em> ' + esc(c.bigl) + '</small></span></summary><ul class="plain">' + c.pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' + (c.tool ? '<a class="btn sm" href="' + c.tool + '">Use it →</a>' : '') + '</details>';
      }).join('') +
      '<details class="card chap"><summary><span class="chn">11</span><span class="cht"><b>The swipe file</b><small><em>64</em> opening lines in 8 families</small></span></summary><ul class="plain">' + RC.FAMILIES.map(function (f) { return '<li><b>0' + f.id + ' ' + esc(f.name) + '</b> — ' + esc(f.best) + '</li>'; }).join('') + '</ul><a class="btn sm" href="#hooks">Open Hook Lab →</a><p class="fine">Hook Lab has fill-in templates inspired by each family. The original lines stay in the book.</p></details>' +
      '<details class="card chap"><summary><span class="chn">✓</span><span class="cht"><b>Toolkit</b><small>Scorecard, fix-it order, checklist, 30-day plan</small></span></summary><ul class="plain"><li><a class="lnk" href="#reels/num">Reel numbers (the scorecard)</a></li><li><a class="lnk" href="#reels/fix">Fix-it order</a></li><li><a class="lnk" href="#reels/checklist">60-second check</a></li><li><a class="lnk" href="#grow/plan">30-day plan</a></li></ul></details>' + sourceNote();
  }
  function vCases() {
    return header('Case files', 'Eight breakouts that got 2,800× to 24,600× their creator’s normal views. Names withheld, numbers real (per the playbook).') + segBar('more') +
      RC.CASES.map(function (c) {
        return '<div class="card case"><div class="eyebrow dim">Case ' + pad(c.n) + ' · ' + esc(c.kind) + '</div><h3>' + esc(c.t) + '</h3>' +
          '<div class="cstats"><div><b>' + c.f + '</b><small>followers</small></div><div><b>' + c.v + '</b><small>views</small></div><div><b>' + c.x + '</b><small>their normal</small></div><div><b>' + c.len + '</b><small>long</small></div></div>' +
          '<p><b>What happens.</b> ' + esc(c.what) + '</p><p><b>Why it worked.</b> ' + esc(c.why) + '</p><div class="steal"><small>STEAL THIS</small>' + esc(c.steal) + '</div>' +
          '<div class="fine">' + c.sh + ' shares per 100 likes' + (c.skip ? ' · ' + c.skip + ' skipped' : '') + '</div></div>';
      }).join('') +
      '<div class="card dark"><b>What the eight share</b><ul class="plain">' + RC.CASE_COMMON.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
  }
  function vAbout() {
    return header('About', '') + segBar('more') +
      '<div class="card"><b>What this app is</b><p>A coach built on the method of <i>' + esc(RC.SOURCE) + '</i>: win the first three seconds, make something worth sending, and when it works, do it again.</p>' +
      '<p>The app only uses numbers the playbook reports, and it summarises them in its own words for personal use. It isn’t a copy of the book and isn’t affiliated with Buzzfy. For the full detail, use your own copy of the book.</p></div>' +
      '<div class="card"><b>Honest limits</b><p>The playbook describes patterns across real accounts, not guarantees. Where a group was small it says so (for example the “this is why / here’s how” result). Scores in this app are a checklist against those patterns, not a prediction of views.</p></div>' +
      '<div class="card"><b>How “breakout” is defined</b><p>A reel that gets at least 5× your normal, where normal is the middle (median) of your typical reel’s views over about the last two years. 3× is a signal; 5× is a breakout.</p></div>' +
      '<div class="card"><b>Your data</b><p>Everything stays in this browser (localStorage). No account, no server. Use Settings → Backup to export it.</p></div>' + sourceNote();
  }

  /* ---------- NETWORKS ---------- */
  var NETS = [
    { k: 'instagram', name: 'Instagram', short: 'IG', color: '#c13584', cap: 2200, capUnit: 'characters', tags: 5,
      tips: ['Caption limit: 2,200 characters (Meta’s publishing docs list up to 30 hashtags; the playbook’s best range is 1–5).', 'Line 1 shows under the reel, so make it a second hook with a number.', 'Trial Reels (non-followers first) need a professional account.'] },
    { k: 'tiktok', name: 'TikTok', short: 'TT', color: '#111111', cap: 2200, capUnit: 'UTF-16 units', tags: 5,
      tips: ['Captions sent through a scheduler or API are limited to 2,200 (the app itself may allow more). Keep scheduled captions at 2,200 or below.', 'Emoji and some characters count as two units.', 'The playbook’s data is Instagram-only; use its rules as a guide here.'] },
    { k: 'facebook', name: 'Facebook', short: 'FB', color: '#1877f2', cap: null, capUnit: '', tags: 5,
      tips: ['Meta doesn’t publish a maximum for a Reel description, so there is no number to enforce. Keep it short anyway.', 'Hashtags can go in the description.', 'The playbook’s data is Instagram-only; use its rules as a guide here.'] },
    { k: 'youtube', name: 'YouTube', short: 'YT', color: '#e02424', cap: 5000, capUnit: 'bytes', titleMax: 100, tags: 5,
      tips: ['A title is required: up to 100 characters, no < or >.', 'Description limit is 5,000 bytes. Emoji and Chinese text use two to four bytes each, so they fill it faster.', 'Write a real title for YouTube instead of reusing the first 100 characters of another caption.'] },
    { k: 'linkedin', name: 'LinkedIn', short: 'in', color: '#0a66c2', soon: true },
    { k: 'bluesky', name: 'Bluesky', short: 'Bs', color: '#0085ff', soon: true }
  ];
  function netOf(k) { return NETS.filter(function (n) { return n.k === k; })[0] || { k: k, name: k || 'Instagram', short: (k || 'IG').slice(0, 2).toUpperCase(), color: '#7b776a' }; }
  var LIVE_NETS = NETS.filter(function (n) { return !n.soon; });
  function netBadge(k) { var n = netOf(k); return '<span class="nb" style="background:' + n.color + '">' + esc(n.short) + '</span>'; }
  var plat = 'all';
  function platChips(act) {
    return '<div class="chips"><button class="chip' + (plat === 'all' ? ' on' : '') + '" data-act="' + (act || 'plat') + '" data-v="all">All</button>' + LIVE_NETS.map(function (n) { return '<button class="chip' + (plat === n.k ? ' on' : '') + '" data-act="' + (act || 'plat') + '" data-v="' + n.k + '">' + esc(n.name) + '</button>'; }).join('') + '</div>';
  }
  function matchNet(x) { return plat === 'all' || (x.network || 'instagram') === plat; }

  /* ---------- DATA: Metricool file (data/metricool.json) or labelled sample ---------- */
  var DATA = null;
  function medianOf(a) { a = a.filter(function (x) { return x != null && isFinite(x); }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function normal() { return S.settings.median || (DATA && DATA.source === 'metricool' ? (DATA.medianByNet.instagram || DATA.medianViews) : null); }
  function normalFor(net) {
    if (!net || net === 'instagram') return normal();
    var v = DATA && DATA.medianByNet[net]; return (v && DATA.countByNet[net] >= 3) ? v : null;
  }
  function nnum(v) { var n = (v == null || v === '') ? null : Number(v); return (n != null && isFinite(n)) ? n : null; }
  function tms(v) { var t = v ? Date.parse(v) : NaN; return isFinite(t) ? t : null; }
  function normNet(v) { v = String(v || 'instagram').toLowerCase(); return v === 'twitter' ? 'x' : v; }
  function normalize(raw) {
    var d = { source: 'metricool', syncedAt: tms(raw.syncedAt), brand: raw.brand || {}, accounts: [], reels: [], daily: [], bestTimes: [], scheduled: [], queueStatus: {} };
    (raw.accounts || []).forEach(function (a) { if (a && a.network) d.accounts.push({ network: normNet(a.network), name: a.name || '', handle: a.handle || '', followers: nnum(a.followers), url: a.url || '' }); });
    if (!d.accounts.length && raw.brand && (raw.brand.handle || raw.brand.name)) d.accounts.push({ network: normNet(raw.brand.network), name: raw.brand.name || '', handle: raw.brand.handle || '', followers: nnum(raw.brand.followers), url: raw.brand.profileUrl || '' });
    (raw.reels || []).forEach(function (r, i) {
      if (!r) return;
      var e = { id: String(r.id != null ? r.id : 'r' + i), network: normNet(r.network || (raw.brand && raw.brand.network)), date: tms(r.date), url: r.url || '', thumb: r.thumbnail || r.thumb || '', caption: String(r.caption || ''), views: nnum(r.views), reach: nnum(r.reach), likes: nnum(r.likes), comments: nnum(r.comments), shares: nnum(r.shares), saves: nnum(r.saves), avgWatchSec: nnum(r.avgWatchSec), lengthSec: nnum(r.lengthSec), skip: nnum(r.skipRate) };
      if (e.views == null && e.reach != null) e.views = e.reach;
      d.reels.push(e);
    });
    (raw.daily || []).forEach(function (x) { if (x && x.date) d.daily.push({ t: tms(x.date), network: x.network ? normNet(x.network) : '', reach: nnum(x.reach), followers: nnum(x.followers) }); });
    (raw.bestTimes || []).forEach(function (x) { if (x && nnum(x.day) != null && nnum(x.hour) != null) d.bestTimes.push({ day: nnum(x.day), hour: nnum(x.hour), network: x.network ? normNet(x.network) : '', score: nnum(x.score) || 0 }); });
    (raw.scheduled || []).forEach(function (x, i) { if (x) d.scheduled.push({ id: String(x.id != null ? x.id : 's' + i), t: tms(x.datetime), network: normNet(x.network), caption: String(x.caption || ''), status: x.status || 'scheduled' }); });
    finishData(d); return d;
  }
  function finishData(d) {
    d.medianViews = medianOf(d.reels.map(function (r) { return r.views; }));
    d.medianSkip = medianOf(d.reels.map(function (r) { return r.skip; }));
    d.medianSpl = medianOf(d.reels.map(function (r) { return (r.likes && r.shares != null) ? r.shares / r.likes * 100 : null; }));
    d.medianByNet = {}; d.countByNet = {};
    d.reels.forEach(function (r) { d.countByNet[r.network] = (d.countByNet[r.network] || 0) + 1; });
    Object.keys(d.countByNet).forEach(function (k) { d.medianByNet[k] = medianOf(d.reels.filter(function (r) { return r.network === k; }).map(function (r) { return r.views; })); });
  }
  function sampleData() {
    var now = Date.now(), DAY = 864e5, titles = ['3 launch dates I would never pick', 'The part of timing nobody sees', 'Replying: “is timing real?”', 'POV: you keep guessing dates', '5 checks before you sign', 'Watch this chart change', 'Day 1 vs day 30 of tracking', 'Here is how I plan a quarter', 'The one thing I check first', 'Same plan, two start dates', 'Things only founders understand', 'This is why the quick way fails'];
    var views = [900, 640, 4700, 780, 1250, 820, 2600, 700, 980, 1900, 560, 860], skip = [48, 55, 27, 52, 38, 50, 31, 57, 46, 36, 58, 49], likes = [40, 28, 190, 31, 66, 35, 120, 26, 44, 85, 22, 37], shares = [1, 0, 41, 1, 6, 1, 14, 0, 2, 7, 0, 1], saves = [3, 2, 60, 2, 20, 3, 25, 1, 5, 14, 1, 3];
    var d = { source: 'sample', syncedAt: null, brand: { name: S.settings.brand, handle: S.settings.handle, followers: 1800 }, accounts: [{ network: 'instagram', name: S.settings.brand, handle: S.settings.handle, followers: 1800, url: '' }], reels: [], daily: [], bestTimes: [], scheduled: [], queueStatus: {} };
    function add(id, net, i, t, v, sk, lk, sh, sv, ago) { d.reels.push({ id: id, network: net, date: now - ago * DAY, url: '', thumb: '', caption: 'Sample: ' + t + '\nThis is made-up demo data.', views: v, reach: Math.round(v * 0.8), likes: lk, comments: Math.round(lk / 10), shares: sh, saves: sv, avgWatchSec: 7 + (i % 4), lengthSec: 14 + (i % 3) * 4, skip: sk, sample: true }); }
    titles.forEach(function (t, i) { add('sample-ig-' + i, 'instagram', i, t, views[i], skip[i], likes[i], shares[i], saves[i], i * 6 + 2); });
    [['Sample TikTok: 3 launch dates', 5200, 3100, 8000], ['Sample TikTok: the part nobody sees', 11800, 4400, 15000], ['Sample TikTok: five checks', 7600, 2100, 6000]].forEach(function (x, i) { add('sample-tt-' + i, 'tiktok', i, x[0].replace('Sample TikTok: ', ''), x[1], null, Math.round(x[1] / 25), Math.round(x[1] / 190), Math.round(x[1] / 160), 3 + i * 9); });
    [['Sample Facebook: launch dates', 640], ['Sample Facebook: quarter plan', 1500]].forEach(function (x, i) { add('sample-fb-' + i, 'facebook', i, x[0].replace('Sample Facebook: ', ''), x[1], null, Math.round(x[1] / 20), Math.round(x[1] / 90), Math.round(x[1] / 120), 5 + i * 11); });
    [['Sample YouTube: how I plan a quarter', 2100], ['Sample YouTube: five checks', 980]].forEach(function (x, i) { add('sample-yt-' + i, 'youtube', i, x[0].replace('Sample YouTube: ', ''), x[1], 40, Math.round(x[1] / 18), Math.round(x[1] / 120), Math.round(x[1] / 70), 7 + i * 13); });
    LIVE_NETS.forEach(function (n, ni) { for (var k = 29; k >= 0; k--) d.daily.push({ t: now - k * DAY, network: n.k, reach: Math.round((400 + 300 * Math.abs(Math.sin(k / 4 + ni))) * (ni === 1 ? 4 : 1) + (n.k === 'instagram' && k === 24 ? 3000 : 0)), followers: (n.k === 'instagram' ? 1800 : n.k === 'tiktok' ? 900 : n.k === 'facebook' ? 600 : 300) - k * (ni + 1) }); });
    for (var dd = 1; dd <= 7; dd++) for (var h = 0; h < 24; h++) d.bestTimes.push({ day: dd, hour: h, network: '', score: Math.max(0, 100 - Math.abs(h - 20) * 18 - (dd < 6 ? 0 : -10)) });
    d.scheduled.push({ id: 'sample-s1', t: now + 1.2 * DAY, network: 'instagram', caption: 'Sample: scheduled post (demo)', status: 'scheduled', sample: true });
    d.scheduled.push({ id: 'sample-s2', t: now + 2.4 * DAY, network: 'tiktok', caption: 'Sample: scheduled post (demo)', status: 'scheduled', sample: true });
    finishData(d); return d;
  }
  function fetchJSON(url) { return fetch(url + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function parseQS(raw) {
    var out = {}; if (!raw) return out;
    var items = raw.items || raw;
    if (Array.isArray(items)) items.forEach(function (x) { if (x && x.id) out[x.id] = x; });
    else if (items && typeof items === 'object') Object.keys(items).forEach(function (k) { if (items[k] && typeof items[k] === 'object') out[k] = items[k]; });
    return out;
  }
  function loadData() {
    var timeout = new Promise(function (res) { setTimeout(function () { res('timeout'); }, 2500); });
    var load = Promise.all([fetchJSON('../data/metricool.json').catch(function () { return null; }), fetchJSON('../data/queue-status.json').catch(function () { return null; })]).then(function (a) {
      var ok = a[0] && a[0].source === 'metricool' && Array.isArray(a[0].reels);
      var qs = parseQS(a[1]);
      try { DATA = ok ? normalize(a[0]) : sampleData(); } catch (e) { DATA = sampleData(); }
      DATA.queueStatus = qs; if (a[1] && a[1].updatedAt) DATA.qsUpdated = tms(a[1].updatedAt);
    });
    return Promise.race([load, timeout]).then(function () { if (!DATA) { DATA = sampleData(); load.then(function () { if (!/input|textarea/i.test((document.activeElement || {}).tagName || '')) render(); }); } });
  }
  function dsBadge() {
    return DATA.source === 'metricool' ? '<div class="dsb live"><i></i>Data source: Metricool · synced ' + (DATA.syncedAt ? fmtDT(DATA.syncedAt) : 'time unknown') + '</div>' : '<div class="dsb"><i></i>Sample data · not your real numbers</div>';
  }
  var DAYN = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function hr12(h) { return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); }
  function btRows(net) {
    var bt = DATA.bestTimes, mine = net && net !== 'all' ? bt.filter(function (b) { return b.network === net; }) : [];
    if (mine.length) return mine;
    var generic = bt.filter(function (b) { return !b.network; }); return generic.length ? generic : bt;
  }
  function topSlots(n, net) { return btRows(net).slice().sort(function (a, b) { return b.score - a.score; }).slice(0, n); }
  function nextSlot(slot) {
    var now = new Date();
    for (var i = 0; i < 8; i++) {
      var t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, slot.hour, 0, 0), dow = t.getDay() === 0 ? 7 : t.getDay();
      if (dow === slot.day && t.getTime() > now.getTime() + 36e5) return t;
    }
    return null;
  }
  function localDT(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function isoOffset(local) {
    var d = new Date(local); if (isNaN(d)) return ''; var o = -d.getTimezoneOffset(), sg = o >= 0 ? '+' : '-', a = Math.abs(o);
    return local.length === 16 ? local + ':00' + sg + pad(Math.floor(a / 60)) + ':' + pad(a % 60) : local;
  }
  function spark(vals, color) {
    var v = vals.filter(function (x) { return x != null; }); if (v.length < 2) return '<p class="fine">Not enough daily data.</p>';
    var w = 320, h = 64, mx = Math.max.apply(null, v), mn = Math.min.apply(null, v), rng = (mx - mn) || 1;
    var pts = v.map(function (y, i) { return (i / (v.length - 1) * w).toFixed(1) + ',' + (h - 6 - (y - mn) / rng * (h - 12)).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><polyline points="' + pts + '" fill="none" stroke="' + (color || '#1d1d1b') + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  function dailySeries() {
    var rows = DATA.daily.filter(function (x) { return plat === 'all' || x.network === plat || (!x.network && false); });
    var byDay = {};
    rows.forEach(function (x) { if (x.t == null) return; var k = new Date(x.t).toDateString(); var o = byDay[k] || (byDay[k] = { t: x.t, reach: null, followers: null }); if (x.reach != null) o.reach = (o.reach || 0) + x.reach; if (x.followers != null) o.followers = (o.followers || 0) + x.followers; });
    return Object.keys(byDay).map(function (k) { return byDay[k]; }).sort(function (a, b) { return a.t - b.t; });
  }
  function heat() {
    var rows = btRows(plat);
    if (!rows.length) return '<p class="fine">No best-time data yet.</p>';
    var mx = Math.max.apply(null, rows.map(function (b) { return b.score; })) || 1, grid = {};
    rows.forEach(function (b) { grid[b.day + '-' + b.hour] = b.score; });
    var html = '<div class="heat"><span></span>' + [0, 3, 6, 9, 12, 15, 18, 21].map(function (h) { return '<em style="grid-column:' + (h + 2) + ' / span 3">' + hr12(h).replace(' ', '') + '</em>'; }).join('');
    for (var d = 1; d <= 7; d++) { html += '<b>' + DAYN[d] + '</b>'; for (var h = 0; h < 24; h++) { var sc = grid[d + '-' + h] || 0; html += '<i style="--a:' + (sc / mx).toFixed(2) + '" title="' + DAYN[d] + ' ' + hr12(h) + '"></i>'; } }
    return html + '</div><p class="fine">Top slots: ' + topSlots(3, plat).map(function (b) { return DAYN[b.day] + ' ' + hr12(b.hour); }).join(' · ') + '. Darker = better, from ' + (DATA.source === 'metricool' ? 'Metricool' : 'sample data') + '.</p>';
  }
  var libState = { sort: 'new', all: false };
  function dRStats(r) { var spl = (r.likes && r.shares != null) ? r.shares / r.likes * 100 : null; return { x: mult(r.views, normalFor(r.network)), spl: spl, sav: (r.likes && r.saves != null) ? r.saves / r.likes * 100 : null, wt: (r.avgWatchSec != null && r.lengthSec) ? r.avgWatchSec / r.lengthSec : null }; }
  function libCard(r) {
    var st = dRStats(r), ml = multLabel(st.x), title = (r.caption.split('\n')[0] || 'Untitled reel').slice(0, 90);
    var cand = (st.x != null && st.x >= 3) || (r.skip != null && r.skip < 35);
    return '<div class="card reel lib">' + (r.thumb ? '<img class="thumb" src="' + esc(r.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') +
      '<div class="lib-b"><div class="reel-h"><b>' + netBadge(r.network) + ' ' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(title) + '</a>' : esc(title)) + '</b><span class="pill ' + ml.cls + '">' + (st.x != null ? fmtX(st.x) : fmtN(r.views)) + '</span></div>' +
      '<div class="reel-s">' + (r.date ? fmtD(r.date) + ' · ' : '') + fmtN(r.views) + ' views' + (r.reach != null ? ' · reach ' + fmtN(r.reach) : '') + (r.sample ? ' · <span class="pill mute">sample</span>' : '') + '</div>' +
      '<div class="mini">' + (r.skip != null ? '<span class="' + (r.skip < 40 ? 'g' : r.skip > 45 ? 'r' : '') + '">skip ' + r.skip + '%</span>' : '<span>skip –</span>') + '<span class="' + (st.spl != null && st.spl > 8 ? 'g' : st.spl != null && st.spl < 5 ? 'r' : '') + '">' + (st.spl != null ? st.spl.toFixed(1) : '–') + ' shares/100 likes</span>' + (st.sav != null ? '<span>' + st.sav.toFixed(0) + ' saves/100 likes</span>' : '') + (st.wt != null ? '<span class="' + (st.wt >= 1 ? 'g' : '') + '">watch ' + Math.round(st.wt * 100) + '% of length</span>' : '') + '</div>' +
      '<div class="btnrow tight"><button class="btn sm" data-act="rscore" data-id="' + esc(r.id) + '">Score</button>' + (st.x != null && st.x >= 3 ? '<button class="btn sm y" data-act="rstreak" data-id="' + esc(r.id) + '">48h plan</button>' : '') + (cand ? '<button class="btn sm" data-act="rlife" data-id="' + esc(r.id) + '">Second life</button>' : '') + '<button class="btn sm ghost" data-act="rsched" data-id="' + esc(r.id) + '">Remake & compose</button></div></div></div>';
  }
  function byPlatform() {
    var rows = LIVE_NETS.map(function (n) {
      var rs = DATA.reels.filter(function (r) { return r.network === n.k; }); if (!rs.length) return '';
      var tot = rs.reduce(function (a, r) { return a + (r.views || 0); }, 0), spl = medianOf(rs.map(function (r) { return (r.likes && r.shares != null) ? r.shares / r.likes * 100 : null; }));
      return '<tr><td>' + netBadge(n.k) + ' ' + n.name + '</td><td>' + rs.length + '</td><td>' + fmtN(medianOf(rs.map(function (r) { return r.views; }))) + '</td><td>' + fmtN(tot) + '</td><td>' + (spl != null ? spl.toFixed(1) : '–') + '</td></tr>';
    }).join('');
    return '<table class="tbl"><thead><tr><th>Platform</th><th>Reels</th><th>Median views</th><th>Total views</th><th>Shares /100 likes</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function vLib() {
    var d = DATA, nm = plat === 'all' ? normal() : normalFor(plat), reels = d.reels.filter(matchNet);
    reels.sort(function (a, b) { return libState.sort === 'top' ? (dRStats(b).x || 0) - (dRStats(a).x || 0) : (b.date || 0) - (a.date || 0); });
    var shown = libState.all ? reels : reels.slice(0, 8);
    var winners = reels.filter(function (r) { var x = dRStats(r).x; return x != null && x >= 3; }).length;
    var acct = d.accounts.filter(function (a) { return plat === 'all' || a.network === plat; })[0] || {};
    var medV = medianOf(reels.map(function (r) { return r.views; })), medSkip = medianOf(reels.map(function (r) { return r.skip; })), medSpl = medianOf(reels.map(function (r) { return (r.likes && r.shares != null) ? r.shares / r.likes * 100 : null; }));
    var info = '<div class="card"><div class="reel-h"><b>' + (plat === 'all' ? esc(S.settings.brand) + ' <small class="mute">all platforms</small>' : netBadge(plat) + ' ' + esc(acct.handle || netOf(plat).name)) + '</b>' + (acct.followers != null ? '<span class="pill mute">' + fmtN(acct.followers) + ' followers</span>' : '') + '</div>' +
      '<div class="tiles3"><div class="t3"><small>Reels</small><b>' + reels.length + '</b><span>in this data</span></div><div class="t3"><small>Your normal</small><b>' + (nm ? fmtN(nm) : '–') + '</b><span>' + (plat === 'all' || plat === 'instagram' ? (S.settings.median ? 'set by you' : 'median of reels') : (nm ? 'median of this network' : 'needs 3+ reels')) + '</span></div><div class="t3 ' + (winners ? 'good' : '') + '"><small>Winners 3×+</small><b>' + winners + '</b><span>remake + follow up</span></div></div>' +
      '<p class="fine">' + (medSkip != null ? 'Median skip rate ' + Math.round(medSkip) + '%. ' : '') + (medSpl != null ? 'Median ' + medSpl.toFixed(1) + ' shares per 100 likes (typical ≈ 2).' : '') + '</p>' +
      (plat !== 'all' && plat !== 'instagram' ? '<p class="fine">The playbook’s numbers come from Instagram reels. On other networks treat its targets as a guide, not a benchmark.</p>' : '') +
      (medV && (plat === 'all' || plat === 'instagram') && S.settings.median !== Math.round(medV) ? '<div class="btnrow tight"><button class="btn sm" data-act="usemed" data-v="' + Math.round(medV) + '">Use ' + fmtN(medV) + ' as my normal</button>' + (medSkip != null ? '<button class="btn sm ghost" data-act="useskip" data-v="' + Math.round(medSkip) + '">Use ' + Math.round(medSkip) + '% as my typical skip</button>' : '') + '</div>' : '') + '</div>';
    var note = d.source === 'metricool' ? '' : '<div class="notice static">This is <b>sample data</b> so you can try every screen. To show your real numbers, put a <code>data/metricool.json</code> file beside the app (schema in <b>METRICOOL.md</b>) or type numbers into <a href="#reels/num"><b>Numbers</b></a>.</div>';
    var ds = dailySeries(), reachVals = ds.map(function (x) { return x.reach; }), folVals = ds.map(function (x) { return x.followers; });
    var sched = d.scheduled.filter(matchNet);
    return header('Insights', 'Your reels with the playbook’s three numbers. Tap Score to diagnose one.') + segBar('reels') + dsBadge() + note + platChips() + info +
      (reachVals.filter(function (x) { return x != null; }).length > 1 ? '<h3 class="sec">Reach, daily</h3><div class="card">' + spark(reachVals) + (folVals.filter(function (x) { return x != null; }).length > 1 ? '<div class="fine">Followers</div>' + spark(folVals, '#b7791f') : '') + '</div>' : '') +
      (plat === 'all' && d.reels.length ? '<h3 class="sec">By platform</h3><div class="card">' + byPlatform() + '</div>' : '') +
      '<div class="chips"><button class="chip' + (libState.sort === 'new' ? ' on' : '') + '" data-act="libsort" data-v="new">Newest</button><button class="chip' + (libState.sort === 'top' ? ' on' : '') + '" data-act="libsort" data-v="top">Top × normal</button></div>' +
      (shown.length ? shown.map(libCard).join('') : '<p class="fine">No reels for this platform in the data yet.</p>') + (reels.length > 8 && !libState.all ? '<button class="btn block" data-act="libmore">Show all ' + reels.length + '</button>' : '') +
      '<h3 class="sec">Best time to post</h3><div class="card">' + heat() + '<p class="fine">The playbook’s own timing rules: weekend posts ran 1.10× normal, and posts within 6 hours of the previous one ran 0.92×.</p></div>' +
      (sched.length ? '<h3 class="sec">Scheduled in Metricool (' + sched.length + ')</h3><div class="card list">' + sched.slice().sort(function (a, b) { return (a.t || 0) - (b.t || 0); }).map(function (x) { return '<div class="row"><span>' + netBadge(x.network) + ' <b>' + (x.t ? fmtDT(x.t) : 'No time') + '</b>' + (x.sample ? ' <small>sample</small>' : '') + '<br><small>' + esc(x.caption.split('\n')[0].slice(0, 80)) + '</small></span><span class="pill mute">' + esc(x.status) + '</span></div>'; }).join('') + '</div>' : '');
  }

  /* ---------- COMPOSER, QUEUE, CALENDAR ---------- */
  var cf = { editId: '', group: '', videoName: '', videoSize: 0, videoMeta: '', mediaUrl: '', nets: { instagram: true }, caption: '', perOn: false, per: {}, title: '', dt: '', mode: 'schedule', trial: false, notes: '' };
  var previewURL = '', capTpl = ['{hook, with a number}', '{the story behind it, 2–4 lines}', '{one ask: save, send or follow}', '@mention / collab if relevant', '#specific #hashtags (1–5)'];
  function cfReset() { cf = { editId: '', group: '', videoName: '', videoSize: 0, videoMeta: '', mediaUrl: '', nets: { instagram: true }, caption: '', perOn: false, per: {}, title: '', dt: '', mode: 'schedule', trial: false, notes: '' }; if (previewURL) { try { URL.revokeObjectURL(previewURL); } catch (e) {} previewURL = ''; } }
  function textFor(net) { return (cf.perOn && cf.per[net] != null) ? cf.per[net] : cf.caption; }
  function selNets() { return LIVE_NETS.filter(function (n) { return cf.nets[n.k]; }); }
  function measure(net, text) {
    var n = netOf(net);
    if (n.capUnit === 'bytes') return new TextEncoder().encode(text).length;
    if (n.capUnit === 'UTF-16 units') return text.length;
    return Array.from(text).length;
  }
  function allBusyTimes(net, exceptId) {
    var out = [];
    S.queue.forEach(function (q) { if (q.id !== exceptId && (q.network || 'instagram') === net) { var t = tms(q.datetime); if (t) out.push(t); } });
    DATA.scheduled.forEach(function (x) { if (x.t && (x.network || 'instagram') === net) out.push(x.t); }); return out;
  }
  function preflight(net, text, f, exceptId) {
    var n = netOf(net), r = [], cap = text.trim(), tags = (cap.match(/#[^\s#]+/g) || []).length, body = cap.replace(/#[^\s#]+/g, '').trim();
    if (net === 'youtube') {
      var ti = (f.title || '').trim();
      r.push(!ti ? { s: 'no', t: 'YouTube needs a title.' } : ti.length > n.titleMax ? { s: 'no', t: 'Title is ' + ti.length + ' characters; the limit is ' + n.titleMax + '.' } : /[<>]/.test(ti) ? { s: 'no', t: 'Titles can’t contain < or >.' } : { s: 'ok', t: 'Title ' + ti.length + '/' + n.titleMax + '.' });
    }
    if (n.cap) { var m = measure(net, text); r.push(m > n.cap ? { s: 'no', t: 'Caption is ' + m.toLocaleString() + ' ' + n.capUnit + '; the limit is ' + n.cap.toLocaleString() + '.' } : { s: 'ok', t: 'Caption ' + m.toLocaleString() + ' / ' + n.cap.toLocaleString() + ' ' + n.capUnit + '.' }); }
    r.push(!cap ? { s: 'no', t: 'Caption is blank. Blank captions did worst in the playbook (0.78× normal).' } : body.length >= 600 ? { s: 'ok', t: 'Long caption. Long, personal captions ran 1.12×.' } : { s: 'warn', t: 'Short caption. Long story captions (600+ characters) ran 1.12×.' });
    var first = cap.split('\n')[0] || '';
    r.push(!first ? { s: 'warn', t: 'Line 1 should be the hook again, with a number.' } : /\d|[一二三四五六七八九十]/.test(first) ? { s: 'ok', t: 'Line 1 has a number (1.11× normal).' } : { s: 'warn', t: 'Line 1 has no number. A number in the line ran 1.11× normal.' });
    r.push(tags === 0 ? { s: 'warn', t: 'No hashtags (0.97×). 1–5 specific hashtags did best (1.04×).' } : tags <= 5 ? { s: 'ok', t: tags + ' hashtag' + (tags > 1 ? 's' : '') + ': inside the 1–5 range.' } : { s: 'no', t: tags + ' hashtags. 6 or more did worse (0.91×). Keep it to five.' });
    var ask = /save this|send this|send it|share this|tag (a |your |someone)|follow for|follow me|收藏|分享|转发|关注|simpan|kongsi|hantar|subscribe/i.test(cap), weak = /comment below|link in bio/i.test(cap);
    r.push(ask ? { s: 'ok', t: 'There is an ask that moves a reel to new people.' } : { s: 'warn', t: (weak ? '“Comment below” and “link in bio” added nothing. ' : 'No ask. ') + 'Pick one: save (1.16×), follow (1.12×) or send (1.10×).' });
    if (f.mode === 'now') r.push({ s: 'ok', t: 'Post now: no time to check.' });
    else {
      var t = tms(f.dt ? isoOffset(f.dt) : '');
      if (!t) r.push({ s: 'warn', t: 'Pick a date and time.' });
      else {
        var dw = new Date(t).getDay(); r.push(dw === 0 || dw === 6 ? { s: 'ok', t: 'Weekend slot (Sat–Sun posts ran 1.10× normal).' } : { s: 'warn', t: 'Weekday slot. Sat–Sun posts ran 1.10× normal; keep weekend slots if you post less than daily.' });
        var near = allBusyTimes(net, exceptId).filter(function (x) { return Math.abs(x - t) < 6 * 36e5; });
        r.push(near.length ? { s: 'no', t: 'Another ' + n.name + ' post is within 6 hours (' + fmtDT(near[0]) + '). Posts within 6 hours of the last one did slightly worse (0.92×).' } : { s: 'ok', t: 'Nothing else on ' + n.name + ' within 6 hours.' });
      }
    }
    return r;
  }
  function pfList(list) { return '<ul class="checks small">' + list.map(function (x) { return '<li class="' + x.s + '"><i></i><span>' + esc(x.t) + '</span></li>'; }).join('') + '</ul>'; }
  function counter(net, text) {
    var n = netOf(net), m = measure(net, text);
    return n.cap ? '<span class="cnt ' + (m > n.cap ? 'over' : m > n.cap * 0.9 ? 'near' : '') + '">' + m.toLocaleString() + ' / ' + n.cap.toLocaleString() + ' ' + n.capUnit + '</span>' : '<span class="cnt">' + m.toLocaleString() + ' characters · no published limit</span>';
  }
  function pfBlocks() {
    var sel = selNets(); if (!sel.length) return '<p class="fine">Pick at least one platform.</p>';
    return sel.map(function (n) { var list = preflight(n.k, textFor(n.k), cf, cf.editId), bad = list.filter(function (x) { return x.s === 'no'; }).length; return '<details class="pfd"' + (bad ? ' open' : '') + '><summary>' + netBadge(n.k) + ' <b>' + n.name + '</b> <span class="pill ' + (bad ? 'bad' : 'good') + '">' + (bad ? bad + ' to fix' : 'ready') + '</span></summary>' + pfList(list) + '</details>'; }).join('');
  }
  function platBlocks() {
    return selNets().map(function (n) {
      var txt = textFor(n.k), ownText = cf.perOn;
      return '<div class="pcard"><div class="reel-h"><b>' + netBadge(n.k) + ' ' + n.name + '</b><span id="cnt_' + n.k + '">' + counter(n.k, txt) + '</span></div>' +
        (n.k === 'youtube' ? '<label class="fld"><span>YouTube title (required, max 100)</span><input id="q_title" type="text" value="' + esc(cf.title) + '" placeholder="A real title, not the first line of another caption" autocomplete="off"></label>' : '') +
        (ownText ? '<label class="fld"><span>' + (n.k === 'youtube' ? 'Description' : 'Caption') + ' for ' + n.name + '</span><textarea data-per="' + n.k + '" rows="5">' + esc(txt) + '</textarea></label>' : '') +
        '<ul class="tips">' + n.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
  }
  function queueJSON() {
    return { schemaVersion: 2, exportedAt: new Date().toISOString(), timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '', brand: { name: S.settings.brand, handle: S.settings.handle },
      items: S.queue.map(function (q) { var m = effStatus(q); return { id: q.id, groupId: q.groupId || '', network: q.network || 'instagram', datetime: q.datetime, postNow: !!q.postNow, title: q.title || '', caption: q.caption, mediaUrl: q.mediaUrl || '', videoName: q.videoName || '', trial: !!q.trial, notes: q.notes || '', approved: !!q.approved, approvedAt: q.approvedAt || null, createdAt: q.createdAt, metricool: { status: m.status || '', id: m.metricoolId || m.id || '', note: m.note || '', updatedAt: m.updatedAt || null } }; }) };
  }
  function effStatus(q) { var m = Object.assign({}, q.metricool || {}), o = DATA.queueStatus[q.id]; if (o) m = Object.assign(m, o); return m; }
  function statusPill(q) {
    var m = effStatus(q), s = String(m.status || '').toLowerCase();
    if (s === 'scheduled' || s === 'published' || s === 'queued' || s === 'failed') return '<span class="pill ' + (s === 'failed' ? 'bad' : s === 'queued' ? 'warn' : 'good') + '">' + ({ scheduled: 'Scheduled in Metricool', published: 'Published', queued: 'In Metricool queue', failed: 'Failed' })[s] + '</span>' + (m.note ? '<div class="fine">' + esc(m.note) + '</div>' : '');
    return q.approved ? '<span class="pill warn">Approved · waiting for Metricool</span>' : '<span class="pill mute">Draft · not approved</span>';
  }
  function qCard(q) {
    var t = tms(q.datetime), title = q.network === 'youtube' && q.title ? q.title : (q.caption.split('\n')[0] || 'No caption');
    return '<div class="card q"><div class="reel-h"><b>' + netBadge(q.network) + ' ' + esc(title.slice(0, 80)) + '</b><span class="pill mute">' + esc(netOf(q.network).name) + '</span></div>' +
      '<div class="reel-s">' + (q.postNow ? 'Post now (waiting for approval)' : t ? fmtDT(t) : 'No time') + (q.trial ? ' · Trial first' : '') + (q.mediaUrl ? ' · <a href="' + esc(q.mediaUrl) + '" target="_blank" rel="noopener">media</a>' : q.videoName ? ' · file: ' + esc(q.videoName) + ' (no link yet)' : ' · no media link') + '</div>' +
      '<div class="qs"><small>Send to Metricool</small>' + statusPill(q) + '</div>' +
      '<div class="btnrow tight"><button class="btn sm ' + (q.approved ? 'ghost' : 'y') + '" data-act="qapprove" data-id="' + q.id + '">' + (q.approved ? 'Withdraw approval' : 'Approve') + '</button><button class="btn sm" data-act="qedit" data-id="' + q.id + '">Edit</button><button class="btn sm ghost" data-act="qdel" data-id="' + q.id + '">Delete</button></div></div>';
  }
  function vCompose() {
    var best = topSlots(1, selNets()[0] && selNets()[0].k)[0], bestTxt = best ? DAYN[best.day] + ' ' + hr12(best.hour) : '';
    var chips = NETS.map(function (n) { return n.soon ? '<button class="chip off" disabled>' + n.name + ' · soon</button>' : '<button class="chip' + (cf.nets[n.k] ? ' on' : '') + '" data-act="cnet" data-v="' + n.k + '">' + netBadge(n.k) + ' ' + n.name + '</button>'; }).join('');
    return header('Composer', 'One video, one idea, a caption for each platform. Adds to your queue; Antzy doesn’t publish by itself yet.') + segBar('compose') + dsBadge() +
      '<div class="card"><b>' + (cf.editId ? 'Edit queue entry' : '1 · Video') + '</b>' +
      '<div class="vbox">' + (previewURL ? '<video id="cv" muted playsinline controls preload="metadata"></video>' : '<div class="vph">9:16<br><small>No video chosen</small></div>') + '<div class="vmeta">' + (cf.videoName ? '<b>' + esc(cf.videoName) + '</b><br><small>' + esc(cf.videoMeta) + '</small>' : '<small>Choose a video from your phone to preview it here.</small>') + '</div></div>' +
      '<div class="btnrow tight"><label class="btn sm file">Choose video<input type="file" id="cv_file" accept="video/*" hidden></label>' + (cf.videoName ? '<button class="btn sm ghost" data-act="cvclear">Remove</button>' : '') + '</div>' +
      '<p class="fine">Upload to a server is coming soon. For now the file only previews on this device, so paste a public link for the scheduler.</p>' +
      '<label class="fld"><span>Public media link</span><input id="q_media" type="text" inputmode="url" value="' + esc(cf.mediaUrl) + '" placeholder="https://…/video.mp4" autocomplete="off" autocapitalize="off"></label></div>' +
      '<div class="card"><b>2 · Platforms</b><div class="chips wrap">' + chips + '</div><p class="fine">LinkedIn and Bluesky are planned. The playbook’s numbers come from Instagram, so treat its rules as a guide on the other networks.</p></div>' +
      '<div class="card"><b>3 · Caption</b>' +
      '<label class="fld"><span>' + (cf.perOn ? 'Starting caption (copied into each platform)' : 'Caption: line 1 = hook with a number, then the story, then one ask') + '</span><textarea id="q_caption" rows="6" placeholder="3 mistakes I made when picking a launch date&#10;The story behind it…&#10;Save this for your next launch.&#10;#timing #business">' + esc(cf.caption) + '</textarea></label>' +
      '<div class="btnrow tight"><button class="btn sm ghost" data-act="qtpl">5-line template</button><button class="btn sm ghost" data-act="qhook">Use a saved hook</button><button class="btn sm' + (cf.perOn ? ' y' : ' ghost') + '" data-act="qper">' + (cf.perOn ? 'Per-platform: on' : 'Customise per platform') + '</button></div>' +
      '<div id="platBlocks">' + platBlocks() + '</div></div>' +
      '<div class="card"><b>4 · When</b><div class="yn" style="margin-top:8px"><button class="yb' + (cf.mode === 'schedule' ? ' on' : '') + '" data-act="qmode" data-v="schedule">Schedule</button><button class="yb' + (cf.mode === 'now' ? ' on' : '') + '" data-act="qmode" data-v="now">Post now</button></div>' +
      (cf.mode === 'schedule' ? '<label class="fld"><span>Date &amp; time (your local time)</span><input id="q_dt" type="datetime-local" value="' + esc(cf.dt) + '"></label>' + (best ? '<div class="btnrow tight"><button class="btn sm" data-act="qbest">Use best slot: ' + bestTxt + '</button></div>' : '') : '<p class="fine">“Post now” adds an entry marked <b>post now</b>. It only goes out after you approve it and the Metricool side sends it. Antzy can’t publish directly yet.</p>') +
      '<button class="cli sm' + (cf.trial ? ' on' : '') + '" data-act="qtrial" style="margin-top:10px"><i></i><span><b>Trial Reel first (Instagram)</b><small>Marks the entry so non-followers see it first, if the scheduler supports it.</small></span></button>' +
      '<label class="fld"><span>Notes for whoever schedules it</span><input id="q_notes" type="text" value="' + esc(cf.notes) + '" placeholder="optional" autocomplete="off"></label></div>' +
      '<div class="card"><b>Playbook check</b><div id="q_pf">' + pfBlocks() + '</div>' +
      '<div class="btnrow"><button class="btn y" data-act="qsave">' + (cf.editId ? 'Save changes' : 'Add ' + (selNets().length > 1 ? selNets().length + ' entries' : 'to') + ' queue') + '</button><button class="btn" disabled>Publish · coming soon</button>' + (cf.editId || cf.caption ? '<button class="btn ghost" data-act="qclear">Clear</button>' : '') + '</div>' +
      '<p class="fine">Entries are saved on this device and go to <a href="#cal/queue">Calendar → Queue</a>.</p></div>';
  }
  function qReset() { cfReset(); }
  function cfRefresh() {
    var pf = document.getElementById('q_pf'); if (pf) { var open = []; pf.querySelectorAll('details').forEach(function (d, i) { if (d.open) open.push(i); }); pf.innerHTML = pfBlocks(); pf.querySelectorAll('details').forEach(function (d, i) { if (open.indexOf(i) !== -1) d.open = true; }); }
    selNets().forEach(function (n) { var c = document.getElementById('cnt_' + n.k); if (c) c.innerHTML = counter(n.k, textFor(n.k)); });
  }
  function qFromReel(r) { cfReset(); cf.caption = r.caption.replace(/^Sample[^:]*: /, ''); cf.nets = {}; cf.nets[r.network || 'instagram'] = true; cf.notes = 'Remake of an earlier reel. Change at least two things (opening, captions, cut, reply to a comment).'; cf.trial = (r.network || 'instagram') === 'instagram'; }

  /* ---- calendar ---- */
  var cal = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: '' };
  function calItems() {
    var out = [];
    S.queue.forEach(function (q) { var t = tms(q.datetime); if (q.postNow && !t) t = tms(q.createdAt); if (t) out.push({ t: t, net: q.network || 'instagram', kind: 'queue', q: q, title: q.network === 'youtube' && q.title ? q.title : q.caption.split('\n')[0] }); });
    DATA.scheduled.forEach(function (x) { if (x.t) out.push({ t: x.t, net: x.network || 'instagram', kind: 'metricool', title: x.caption.split('\n')[0], status: x.status, sample: x.sample }); });
    DATA.reels.forEach(function (r) { if (r.date) out.push({ t: r.date, net: r.network || 'instagram', kind: 'posted', title: r.caption.split('\n')[0], r: r, sample: r.sample }); });
    return out.filter(function (i) { return plat === 'all' || i.net === plat; });
  }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function itemRow(i) {
    if (i.kind === 'queue') return qCard(i.q);
    return '<div class="card q"><div class="reel-h"><b>' + netBadge(i.net) + ' ' + esc((i.title || 'No caption').slice(0, 80)) + '</b><span class="pill mute">' + (i.kind === 'posted' ? 'Posted' : 'Metricool: ' + esc(i.status)) + '</span></div><div class="reel-s">' + fmtDT(i.t) + (i.sample ? ' · sample' : '') + (i.kind === 'posted' ? ' · ' + fmtN(i.r.views) + ' views' : '') + '</div></div>';
  }
  function vCal() {
    var items = calItems(), byDay = {}; items.forEach(function (i) { (byDay[dayKey(i.t)] = byDay[dayKey(i.t)] || []).push(i); });
    var first = new Date(cal.y, cal.m, 1), lead = (first.getDay() + 6) % 7, dim = new Date(cal.y, cal.m + 1, 0).getDate(), today = dayKey(Date.now()), cells = '';
    for (var k = 0; k < lead; k++) cells += '<span class="cd empty"></span>';
    for (var d = 1; d <= dim; d++) {
      var key = cal.y + '-' + pad(cal.m + 1) + '-' + pad(d), its = byDay[key] || [];
      cells += '<button class="cd' + (key === today ? ' today' : '') + (key === cal.sel ? ' sel' : '') + '" data-act="calday" data-k="' + key + '"><b>' + d + '</b><span class="dots2">' + its.slice(0, 4).map(function (i) { return '<i class="' + (i.kind === 'posted' ? 'hollow' : '') + '" style="--c:' + netOf(i.net).color + '"></i>'; }).join('') + '</span></button>';
    }
    var selItems = cal.sel ? (byDay[cal.sel] || []).sort(function (a, b) { return a.t - b.t; }) : [];
    var upcoming = items.filter(function (i) { return i.kind !== 'posted' && i.t >= Date.now(); }).sort(function (a, b) { return a.t - b.t; }).slice(0, 5);
    return header('Calendar', 'Everything across your platforms: queued, scheduled and posted.') + segBar('cal') + dsBadge() + platChips() +
      '<div class="card"><div class="calh"><button class="btn sm ghost" data-act="calnav" data-d="-1" aria-label="Previous month">‹</button><b>' + first.toLocaleDateString([], { month: 'long', year: 'numeric' }) + '</b><button class="btn sm ghost" data-act="calnav" data-d="1" aria-label="Next month">›</button></div>' +
      '<div class="calg"><em>M</em><em>T</em><em>W</em><em>T</em><em>F</em><em>S</em><em>S</em>' + cells + '</div>' +
      '<p class="fine"><span class="lg"><i style="--c:#1d1d1b"></i> queued / scheduled</span> <span class="lg"><i class="hollow" style="--c:#1d1d1b"></i> posted</span> · dot colour = platform</p></div>' +
      (cal.sel ? '<h3 class="sec">' + new Date(cal.sel + 'T00:00:00').toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + '</h3>' + (selItems.length ? selItems.map(itemRow).join('') : '<p class="fine">Nothing on this day. <a class="lnk" href="#compose" data-act="calcompose" data-k="' + cal.sel + '">Compose a post for it →</a></p>') : '') +
      '<h3 class="sec">Coming up</h3>' + (upcoming.length ? upcoming.map(itemRow).join('') : '<p class="fine">Nothing scheduled. Use the Composer to queue a post.</p>');
  }
  function vQueue() {
    var q = S.queue.filter(matchNet).slice().sort(function (a, b) { return (tms(a.datetime) || 0) - (tms(b.datetime) || 0); });
    return header('Queue', 'Entries waiting to go out, across every platform.') + segBar('cal') + dsBadge() + platChips() +
      (q.length ? q.map(qCard).join('') : '<p class="fine">Nothing queued for this view. <a class="lnk" href="#compose">Open the Composer →</a></p>') +
      '<div class="card"><b>Send to Metricool</b><p class="fine">Antzy can’t call Metricool from a web page. Download <b>queue.json</b> and hand it over; approved entries get scheduled from the Metricool side, and the status column fills in when a <code>data/queue-status.json</code> file is published or you import a returned <b>queue.json</b>.' + (DATA.qsUpdated ? ' Last status update: ' + fmtDT(DATA.qsUpdated) + '.' : '') + '</p>' +
      '<div class="btnrow"><button class="btn y" data-act="qdl"' + (S.queue.length ? '' : ' disabled') + '>Download queue.json</button><button class="btn" data-act="qcopy"' + (S.queue.length ? '' : ' disabled') + '>Copy JSON</button><label class="btn ghost file">Import status<input type="file" id="qimport" accept="application/json,.json" hidden></label></div>' +
      (S.prefs.pauseSched ? '<p class="fine warnbox">Scheduling is paused in Settings. Entries can’t be approved until you turn it back on.</p>' : '') + '</div>';
  }

  /* ---------- REMIX LAB: rule-based breakdown of a pasted transcript/caption + ORIGINAL remake brief ---------- */
  var rx = { link: '', net: 'instagram', views: '', transcript: '', caption: '', fam: '', fmt: '', videoName: '', videoMeta: '', ran: false };
  // Prefill from the new app's Top 5 "Remix this" (metadata and link only; nothing is downloaded).
  try { var pre = JSON.parse(sessionStorage.getItem('antzy-remix-prefill') || 'null'); if (pre) { sessionStorage.removeItem('antzy-remix-prefill'); rx.link = pre.link || ''; rx.net = pre.net || 'instagram'; rx.views = pre.views ? String(pre.views) : ''; rx.caption = pre.title || ''; } } catch (e) {}
  var rxPreview = '';
  var FAM_RULES = [
    [1, /(three|3) seconds (later|before)|didn'?t (realise|realize|see|notice)|before anyone|almost (ruined|lost)|let me (back up|rewind)|day 1 vs|she said yes|opened the door|this is the moment|worth it\?/i],
    [2, /\$\s?\d|\d+\s?(kg|lbs?|%|k\b|days?|weeks?|months?|years?|minutes?|mins?|views|followers|bookings|sales)|from \d+ to \d+|\bwent from\b/i],
    [3, /^(nobody|no one)|nobody (tells|told|sees|knows)|the part of|wasn'?t going to (post|share)|the one thing|when nobody|the real reason|what .* (don'?t|never) (tell|show)|every .* knows/i],
    [4, /^(watch|look|wait for|keep your eye|see what)|watch what|look (closely|how|at)|wait for the (last|end)|nobody believed/i],
    [5, /^(this is|here'?s) (why|how|what)|^here'?s (the )?fix/i],
    [6, /^pov\b|according to|things only|only .* (understand|get it)|send this to|if you (still|are|keep)|you'?re not (lazy|bad|behind)|this one'?s for/i],
    [7, /^\d+\s+(things|ways|mistakes|tips|steps|questions|apps|checks|rules|reasons|signs|traits)|^save this|^ranking|^top \d+|^(three|five|seven|ten) (things|ways|mistakes|tips)/i],
    [8, /^replying to|good news or bad news|^["“].+["”]|so tell me what/i]
  ];
  function firstSentence(t) {
    var s = String(t || '').trim(); if (!s) return '';
    s = s.replace(/^\s*\[?\(?\d{1,2}:\d{2}\)?\]?\s*/, '');
    var m = s.split(/\n/)[0].match(/^.+?[.!?。！？](\s|$)/); return (m ? m[0] : s.split(/\n/)[0]).trim();
  }
  function parseBeats(t) {
    var lines = String(t || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean), out = [];
    lines.forEach(function (ln) {
      var m = ln.match(/^\[?\(?(\d{1,2}):(\d{2})\)?\]?\s*[-–:]?\s*(.*)$/);
      if (m) out.push({ t: (+m[1]) * 60 + (+m[2]), text: m[3] });
      else ln.split(/(?<=[.!?。！？])\s+/).forEach(function (sn) { if (sn.trim()) out.push({ t: null, text: sn.trim() }); });
    });
    return out;
  }
  function contentWords(s) { return String(s).toLowerCase().replace(/[^a-z0-9\u3400-\u9fff\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 3; }); }
  function analyzeRemix(o) {
    var tr = o.transcript.trim(), cap = o.caption.trim(), allText = (tr + '\n' + cap).trim();
    var hook = firstSentence(tr) || firstSentence(cap), low = (hook + ' ' + (tr ? '' : '')).toLowerCase(), res = { hook: hook, has: !!allText };
    if (!allText) return res;
    var best = { id: 0, score: 0 }; FAM_RULES.forEach(function (r) { var sc = (r[1].test(hook) ? 2 : 0) + (r[1].test(tr.slice(0, 220)) ? 1 : 0); if (sc > best.score) best = { id: r[0], score: sc }; });
    res.famId = best.id; res.fam = best.id ? RC.FAMILIES[best.id - 1] : null;
    res.opening = analyzeOpening(hook) || [];
    res.hookWords = wordCount(hook);
    var beats = parseBeats(tr); res.beats = beats; res.hasTimes = beats.some(function (b) { return b.t != null; });
    res.words = wordCount(tr); res.sentences = beats.length;
    res.avgSentence = beats.length ? Math.round(res.words / beats.length * 10) / 10 : null;
    var dur = null; if (res.hasTimes) { var ts = beats.filter(function (b) { return b.t != null; }).map(function (b) { return b.t; }); dur = Math.max.apply(null, ts); }
    res.dur = dur; res.wps = (dur && dur > 0) ? Math.round(res.words / dur * 10) / 10 : null;
    if (beats.length > 1) { var a = contentWords(beats[0].text), z = contentWords(beats[beats.length - 1].text); res.loop = a.some(function (w) { return z.indexOf(w) !== -1; }); }
    var t = (tr || cap).toLowerCase();
    var fmt = /\b(first|second|third)\b.*\b(second|third|next|last)\b|\b(trait|thing|way|mistake|tip|reason)s?\b.*\b\d\b|^\d+\s+(things|ways|mistakes|tips|traits)/i.test(t) || /^\d+\s+\w+/.test(hook) ? 'list'
      : /how to|step|then (add|put|mix|cut|rub|pour)|here'?s how|this is how|the fix|try this/i.test(t) ? 'tut'
      : /\bbefore\b.*\bafter\b|day 1 vs|\bvs\b/i.test(t) ? 'ba'
      : /\b(then|suddenly|until|when|later|finally)\b/i.test(t) && /\b(i|she|he|they|we)\b/.test(t) ? 'story' : '';
    res.fmtKey = fmt; res.fmt = fmt ? RC.FORMATS.filter(function (f) { return f.k === fmt; })[0] : null;
    res.onscreen = { claim: hook.split(/\s+/).slice(0, 8).join(' ').replace(/[,;:]$/, ''), nums: (allText.match(/\$?\d[\d,.]*\s?(%|k|kg|days?|weeks?|months?|minutes?|x)?/gi) || []).slice(0, 5) };
    var trig = [];
    if (/\bpov\b|you'?re the|only .* (understand|get)|your (friend|partner|mum|mom|boss|team|client)|send this|tag (a|your|someone)|this is (so )?you|friend who/i.test(allText)) trig.push(0);
    if (/\b(how|tip|hack|warning|mistake|steps?|fix|save this|checklist|ways to|things to|rules?)\b/i.test(allText) || fmt === 'list' || fmt === 'tut') trig.push(1);
    if (/believe|shock|unexpected|plot twist|surpris|fail|nobody expected|can'?t believe|\bvs\b|before.*after/i.test(allText) || fmt === 'ba') trig.push(2);
    res.triggers = trig;
    if (cap) {
      var tags = (cap.match(/#[^\s#]+/g) || []).length, body = cap.replace(/#[^\s#]+/g, '').trim();
      res.cap = { len: body.length, tags: tags, num: /\d/.test(cap.split('\n')[0] || ''), ask: /save this|收藏|simpan/i.test(cap) ? 'save' : /follow for|关注|follow/i.test(cap) ? 'follow' : /send|share|tag|分享|转发|kongsi|hantar/i.test(cap) ? 'send' : /comment below/i.test(cap) ? 'comment (no lift in playbook)' : /link in bio/i.test(cap) ? 'link in bio (no lift in playbook)' : 'none', pov: /\bpov\b/i.test(cap), mention: /@\w/.test(cap), q: /\?/.test(cap), emoji: /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(cap) };
    }
    return res;
  }
  function tagsFromSlots() {
    var sl = S.settings.slots, out = [];
    function camel(s) { return '#' + String(s || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(function (w) { return !/^(a|an|the|to|of|your|and|for|in|on|my|our)$/i.test(w); }).slice(0, 2).map(function (w) { return w.toLowerCase(); }).join(''); }
    if (sl.topic) out.push(camel(sl.topic)); if (sl.audience) out.push(camel(sl.audience));
    var site = (S.settings.site || '').split('.')[0]; if (site) out.push('#' + site.toLowerCase());
    return out.filter(function (x, i) { return x.length > 2 && out.indexOf(x) === i; }).slice(0, 3);
  }
  function remakeBrief(an, o) {
    var famId = +(o.fam || an.famId || 2), fam = RC.FAMILIES[famId - 1], fmtKey = o.fmt || an.fmtKey || 'story', fmt = RC.FORMATS.filter(function (f) { return f.k === fmtKey; })[0], sl = S.settings.slots;
    function fl(t) { return fillLine(t, true); }
    var hooks = fam.lines.slice(0, 3).map(fl);
    var script = [];
    var topic = sl.topic || '[topic]', aud = sl.audience || '[audience]', prob = sl.problem || '[problem]', moment = sl.moment || '[peak moment]', res = sl.result || '[a real result you can show]', thing = sl.thing || '[the thing on screen]', n = sl.number || '3';
    if (fmtKey === 'story') script = ['Peak (0–2s): open on the moment — ' + moment + '. Say it in one short line.', 'Setup: who wants what (' + aud + ' and ' + topic + ').', 'Turn: what got in the way (' + prob + ').', 'Payoff (last second): ' + res + '. End on an image or line that leads back into the first frame.'];
    else if (fmtKey === 'list') script = ['Line 1: "' + n + ' ' + (sl.topic ? 'things about ' + topic : 'things') + '…" (number first).', 'Items 1 to ' + (+n - 1 > 0 ? +n - 1 : 2) + ': one beat each, numbered on screen.', 'Last item: the strongest one (save the best for the end so they stay and rewatch).', 'Ending: line that runs back to the opening promise.'];
    else if (fmtKey === 'tut') script = ['Result first (frame one): show ' + thing + ' finished.', 'Steps: number them on screen; keep the natural build.', 'Result again in the last second.', 'Put the details in the caption and end on a recap frame people can screenshot.'];
    else if (fmtKey === 'ba') script = ['Open on the change itself (' + thing + ').', 'Show the "before" briefly, then the "after".', 'One line of text that says why it matters.', 'Land the payoff in the final second.'];
    else script = ['Open on the point in one short line (8 words or fewer).', 'Show it, don’t explain it: ' + thing + '.', 'One surprise or useful detail.', 'End on a line that leads back to the start.'];
    var shots = ['Shot 1 (first second): start mid-action; text on screen in frame one.', 'Shot 2: the proof — ' + thing + ' close up.', 'Shot 3: the turn / reveal.', 'Shot 4 (final second): the payoff, then cut. Trim 20–40% of whatever feels slow.'];
    var onscreen = [(an.onscreen && an.onscreen.claim ? 'Claim or promise at the top (your own words): ' : 'Claim or promise at the top: ') + (sl.result ? '“' + sl.result + '”' : '“[a number or promise that is true for you]”'), 'Burn captions in (2–4 words at a time, just above the middle, clear of the buttons) if you talk.'];
    var tags = tagsFromSlots(), ask = (an.triggers || []).indexOf(0) !== -1 ? 'Send this to the friend who keeps ' + prob + '.' : 'Save this for your next ' + (sl.topic || 'project') + '.';
    var caption = hooks[0] + '\n' + (sl.topic ? 'The story behind it: how ' + topic + ' looks from inside ' + (S.settings.brand || 'your brand') + '. [Write 2–4 lines in your own words.]' : '[Write 2–4 lines: the story the video had no time for.]') + '\n' + ask + '\n' + tags.join(' ');
    return { fam: fam, fmt: fmt, hooks: hooks, script: script, shots: shots, onscreen: onscreen, caption: caption, tags: tags };
  }
  function briefMD(an, br) {
    return ['# Original remake brief', '', '_Built from the structure of a viral video (hook type, beat order, pacing), not its content. Make it your own._', '', '**Hook family:** ' + br.fam.name, '**Format:** ' + br.fmt.name, '', '## Hook options', br.hooks.map(function (h) { return '- ' + h; }).join('\n'), '', '## Script', br.script.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'), '', '## Shot list', br.shots.map(function (x) { return '- ' + x; }).join('\n'), '', '## On-screen text', br.onscreen.map(function (x) { return '- ' + x; }).join('\n'), '', '## Caption', br.caption, '', '## Originality check', '- Different topic, setting, wording and footage from the source.', '- No reuse of their video, voice, music or exact lines.'].join('\n');
  }
  function rxOut() {
    var an = analyzeRemix(rx); if (!an.has) return '<p class="fine">Paste a transcript or a caption (or both), then tap Break it down.</p>';
    var br = remakeBrief(an, rx), famChips = '<div class="chips wrap">' + RC.FAMILIES.map(function (f) { return '<button class="chip' + ((+rx.fam || an.famId) === f.id ? ' on' : '') + '" data-act="rxfam" data-v="' + f.id + '">0' + f.id + ' ' + esc(f.name) + '</button>'; }).join('') + '</div>';
    var fmtChips = '<div class="chips wrap">' + RC.FORMATS.map(function (f) { return '<button class="chip' + ((rx.fmt || an.fmtKey || 'story') === f.k ? ' on' : '') + '" data-act="rxfmt" data-v="' + f.k + '">' + f.name + '</button>'; }).join('') + '</div>';
    var trig = RC.SEND_REASONS.filter(function (_, i) { return an.triggers.indexOf(i) !== -1; });
    var cap = an.cap ? '<ul class="checks small"><li class="' + (an.cap.len >= 600 ? 'ok' : 'warn') + '"><i></i><span>Caption length ' + an.cap.len + ' characters (long story captions ran 1.12×; blank 0.78×).</span></li><li class="' + (an.cap.num ? 'ok' : 'warn') + '"><i></i><span>Number in line one: ' + (an.cap.num ? 'yes (1.11×)' : 'no') + '.</span></li><li class="' + (an.cap.tags >= 1 && an.cap.tags <= 5 ? 'ok' : 'warn') + '"><i></i><span>' + an.cap.tags + ' hashtags (1–5 did best).</span></li><li class="' + (an.cap.ask === 'save' || an.cap.ask === 'follow' || an.cap.ask === 'send' ? 'ok' : 'warn') + '"><i></i><span>Ask: ' + esc(an.cap.ask) + ' (save 1.16×, follow 1.12×, send 1.10×).</span></li><li class="' + (an.cap.pov || an.cap.mention || an.cap.q || an.cap.emoji ? 'ok' : 'warn') + '"><i></i><span>Traits: ' + [an.cap.pov ? 'POV (1.29×)' : '', an.cap.mention ? '@mention (1.13×)' : '', an.cap.q ? 'question (1.06×)' : '', an.cap.emoji ? 'emoji (1.06×)' : ''].filter(Boolean).join(', ') + (an.cap.pov || an.cap.mention || an.cap.q || an.cap.emoji ? '' : 'none') + '.</span></li></ul>' : '<p class="fine">No caption pasted.</p>';
    var beats = an.beats.length ? '<ol class="beats">' + an.beats.slice(0, 14).map(function (b, i) { return '<li><b>' + (b.t != null ? Math.floor(b.t / 60) + ':' + pad(b.t % 60) : (i === 0 ? 'Hook' : i === an.beats.length - 1 ? 'Ending' : 'Beat ' + i)) + '</b> ' + esc(b.text) + '</li>'; }).join('') + '</ol>' : '<p class="fine">No transcript pasted.</p>';
    return '<div class="card"><div class="eyebrow dim">Breakdown (rule-based reading of the text you pasted)</div>' +
      '<h3 class="sec2">Hook</h3><p class="quote">“' + esc(an.hook) + '”</p><p class="fine">Family: <b>' + (an.fam ? '0' + an.fam.id + ' ' + esc(an.fam.name) : 'no clear family') + '</b> · ' + an.hookWords + ' words (target 8 or fewer)</p>' + (an.opening.length ? '<ul class="checks small">' + an.opening.map(function (x) { return '<li class="' + (x.ok ? 'ok' : x.warn ? 'warn' : 'no') + '"><i></i><span>' + esc(x.t) + '</span></li>'; }).join('') + '</ul>' : '') +
      '<h3 class="sec2">First 3 seconds</h3><p class="fine">Whatever is said and shown in the first moment decides the skip rate. Their first sentence is the hook above; check whether the picture and on-screen text carried it too. Reels with on-screen text ran 1.18×.</p>' +
      '<h3 class="sec2">Beats</h3>' + beats +
      '<h3 class="sec2">Pacing</h3><p class="fine">' + an.words + ' words in ' + an.sentences + ' beats' + (an.avgSentence ? ' (about ' + an.avgSentence + ' words per beat)' : '') + (an.wps ? ', about ' + an.wps + ' words per second from the timestamps' : '') + '. ' + (an.loop === true ? 'The ending reuses words from the opening: possible loop.' : an.loop === false ? 'The ending doesn’t echo the opening. A loop would be a rewatch lever.' : '') + ' Tighter was better in the playbook: trimming 30–40% lost the fewest viewers.</p>' +
      '<h3 class="sec2">On-screen text</h3><p class="fine">Likely claim: “' + esc(an.onscreen.claim) + '”' + (an.onscreen.nums.length ? ' · numbers spotted: ' + esc(an.onscreen.nums.join(', ')) : '') + '</p>' +
      '<h3 class="sec2">Format</h3><p class="fine">' + (an.fmt ? '<b>' + an.fmt.name + '</b> (' + an.fmt.x.toFixed(2) + '× normal in the playbook). Rule-based guess.' : 'Couldn’t tell. Pick one below.') + '</p>' +
      '<h3 class="sec2">Caption</h3>' + cap +
      '<h3 class="sec2">Share / save triggers</h3><p class="fine">' + (trig.length ? trig.map(function (x) { return '<b>' + esc(x.name) + '</b> — ' + esc(x.d); }).join('<br>') : 'None obvious in the text. Ask who would send this, and why.') + '</p>' +
      (rx.views && normal() ? '<p class="fine">If you track their normal: ' + fmtX(num(rx.views) / normal()) + ' your own normal (for scale only).</p>' : '') + '</div>' +
      '<details class="card fold"><summary>Your blanks <small>' + RC.SLOTS.filter(function (f) { return (S.settings.slots[f.k] || '').trim(); }).length + ' of ' + RC.SLOTS.length + ' filled · tap to edit</small></summary>' + RC.SLOTS.map(function (f) { return '<label class="fld"><span>' + esc(f.label) + '</span><input type="text" data-slot="' + f.k + '" value="' + esc(S.settings.slots[f.k] || '') + '" placeholder="' + esc(f.hint) + '" autocomplete="off"></label>'; }).join('') + '<button class="btn block y" data-act="rxrefresh">Update brief with my blanks</button></details>' +
      '<div class="card dark"><div class="eyebrow">Your original remake brief</div><p class="fine lt">Same structure, your topic. Change the family or format here:</p>' + famChips + fmtChips + '</div>' +
      '<div class="card"><h3 class="sec2" style="margin-top:0">Hook options</h3>' + br.hooks.map(function (h) { return '<div class="line"><div class="line-t">' + esc(h) + '</div><div class="line-m"><span class="spacer"></span><button class="btn sm" data-act="copy" data-text="' + esc(h) + '">Copy</button></div></div>'; }).join('') +
      '<h3 class="sec2">Script (' + esc(br.fmt.name) + ')</h3><ol class="moves">' + br.script.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<h3 class="sec2">Shot list</h3><ul class="plain">' + br.shots.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<h3 class="sec2">On-screen text</h3><ul class="plain">' + br.onscreen.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<h3 class="sec2">Caption + hashtags</h3><pre class="cap">' + esc(br.caption) + '</pre>' +
      '<div class="btnrow"><button class="btn y" data-act="rxcopy">Copy written brief</button><button class="btn" data-act="rxcompose">Send caption to Composer</button><button class="btn ghost" data-act="rxsave">Save</button></div>' +
      '<div class="notice static" style="margin-top:12px"><b>Make it original.</b> Borrow the structure, not the content: different topic, setting, words and footage. Don’t reuse their video, voice, music or exact lines.</div></div>' + rxMake();
  }
  function vRemix() {
    var saved = S.remix || [];
    return header('Remix Lab', 'Learn why a viral video works, then plan an original one for your niche.') + segBar('compose') +
      '<div class="notice static"><b>No downloading or re-posting.</b> Antzy doesn’t fetch, download or copy other people’s videos. You paste a link for reference and the text you can see (transcript or caption); Antzy reads the structure and writes you an <b>original</b> brief.</div>' +
      '<div class="card"><b>1 · The viral video</b>' +
      '<label class="fld"><span>Link (kept as a reference, not fetched)</span><input id="rx_link" type="text" inputmode="url" value="' + esc(rx.link) + '" placeholder="https://www.instagram.com/reel/…" autocomplete="off" autocapitalize="off"></label>' +
      '<div class="flds2"><label class="fld"><span>Platform</span><select id="rx_net">' + LIVE_NETS.map(function (n) { return '<option value="' + n.k + '"' + (rx.net === n.k ? ' selected' : '') + '>' + n.name + '</option>'; }).join('') + '</select></label><label class="fld"><span>Their views (optional)</span><input id="rx_views" type="text" inputmode="numeric" value="' + esc(rx.views) + '" placeholder="e.g. 1200000"></label></div>' +
      '<div class="vbox">' + (rxPreview ? '<video id="rv" muted playsinline controls preload="metadata"></video>' : '<div class="vph">clip<br><small>optional</small></div>') + '<div class="vmeta">' + (rx.videoName ? '<b>' + esc(rx.videoName) + '</b><br><small>' + esc(rx.videoMeta) + '</small>' : '<small>Optional: load a clip you have the right to use, to watch while you note beats. It never leaves your phone.</small>') + '</div></div>' +
      '<div class="btnrow tight"><label class="btn sm file">Choose clip<input type="file" id="rx_file" accept="video/*" hidden></label>' + (rxPreview ? '<button class="btn sm ghost" data-act="rxstamp">Insert timestamp</button><button class="btn sm ghost" data-act="rxclip">Remove clip</button>' : '') + '</div>' +
      '<label class="fld"><span>Transcript (one line per beat; start a line with 0:03 to add timestamps)</span><textarea id="rx_tr" rows="6" placeholder="0:00 I lost 6 kg eating this breakfast.&#10;0:04 It wasn’t the food.&#10;…">' + esc(rx.transcript) + '</textarea></label>' +
      '<label class="fld"><span>Caption (optional)</span><textarea id="rx_cap" rows="3" placeholder="Paste their caption">' + esc(rx.caption) + '</textarea></label>' +
      '<button class="btn y block" data-act="rxrun">Break it down</button>' +
      '<div class="cli sm soon" style="margin-top:10px"><span><b>AI video analysis</b><small>Reading the video itself (speech, cuts, on-screen text) needs a backend. Coming soon.</small></span><span class="pill mute">Coming soon</span></div></div>' +
      '<div id="rxOut">' + (rx.ran ? rxOut() : '') + '</div>' +
      (saved.length ? '<h3 class="sec">Saved briefs (' + saved.length + ')</h3>' + saved.map(function (x, i) { return '<div class="card"><div class="reel-h"><b>' + netBadge(x.net) + ' ' + esc(x.title) + '</b><span class="pill mute">' + fmtD(x.ts) + '</span></div><div class="reel-s">' + esc(x.fam) + ' · ' + esc(x.fmt) + '</div><div class="btnrow tight"><button class="btn sm" data-act="copy" data-text="' + esc(x.md) + '">Copy</button><button class="btn sm ghost" data-act="rxdel" data-i="' + i + '">Delete</button></div></div>'; }).join('') : '');
  }

  /* ---------- Accounts (UI only) ---------- */
  function vAccounts() {
    var rows = NETS.map(function (n) {
      var a = DATA.accounts.filter(function (x) { return x.network === n.k; })[0], h = n.k === 'instagram' && S.settings.handle ? S.settings.handle : (a ? a.handle : '');
      return '<div class="card acct"><div class="reel-h"><b>' + netBadge(n.k) + ' ' + n.name + '</b><span class="pill mute">' + (n.soon ? 'Planned' : 'Not connected') + '</span></div>' +
        '<p class="fine">' + (h ? 'Profile in your data: <b>' + esc(h) + '</b>' + (a && a.followers != null ? ' · ' + fmtN(a.followers) + ' followers' : '') + (DATA.source === 'metricool' ? '' : ' (sample)') : 'No profile seen in your data yet.') + '</p>' +
        '<div class="btnrow tight"><button class="btn sm" disabled>Connect · coming soon</button>'  + '</div></div>';
    }).join('');
    return header('Accounts', 'Your social accounts in one place.') + segBar('more') +
      '<div class="notice static"><b>Connecting accounts is coming soon.</b> It needs a secure backend to hold the sign-in. Until then Antzy never asks for a password or logs in to Instagram, TikTok, Facebook or YouTube. Posting runs through the queue and Metricool.</div>' + rows +
      '<div class="card"><b>What the backend will do later</b><ul class="plain"><li>Sign in to each network with its official sign-in flow (OAuth).</li><li>Publish approved queue entries directly, with per-platform caption and title.</li><li>Pull each network’s own analytics, including skip rate where offered.</li><li>Transcribe and analyse videos for the Remix Lab.</li></ul></div>';
  }
  /* ---------- Remix Lab step 3: "Make the video" = scenes + voiceover + on-screen text + duration, exported as a brief ---------- */
  rx.dur = 30; rx.hookPick = 0; rx.edits = {};
  function rxSceneDefaults(an, br) {
    var sl = S.settings.slots, aud = sl.audience || '[audience]', topic = sl.topic || '[topic]', prob = sl.problem || '[problem]', res = sl.result || '[a result you can show]', thing = sl.thing || '[the thing on screen]';
    var key = br.fmt.k, hook = br.hooks[rx.hookPick] || br.hooks[0], T = Math.max(10, +rx.dur || 30);
    var vo = {
      story: [hook, aud + ' just want ' + topic + '.', 'Then ' + prob + '.', res + '. Now you know.'],
      list: [hook, 'Number one: [your first point].', 'Number two: [your second point].', 'Last, and best: [your strongest point]. Save this.'],
      tut: [hook, 'Step one: [what to do].', 'Step two: [what to do next].', 'And that’s it: ' + thing + '. Save this for later.'],
      ba: [hook, 'Before: [what it looked like].', 'After: ' + thing + '.', res + '. Send this to someone who needs it.']
    }[key] || [hook, 'Here’s the part nobody shows: ' + thing + '.', '[The surprising detail].', res + '.'];
    var d0 = T >= 20 ? 3 : 2, rest = T - d0, d1 = Math.round(rest * 0.35), d2 = Math.round(rest * 0.35), d3 = rest - d1 - d2, durs = [d0, d1, d2, d3];
    var roles = ['Hook', key === 'list' || key === 'tut' ? 'Item / step' : 'Setup', key === 'list' || key === 'tut' ? 'Item / step' : 'Turn', 'Payoff'];
    var texts = [hook.split(/\s+/).slice(0, 8).join(' '), key === 'list' ? '1' : key === 'tut' ? 'Step 1' : '', key === 'list' ? '2' : key === 'tut' ? 'Step 2' : '', key === 'list' ? '3 (best)' : sl.result || ''];
    var t = 0;
    return durs.map(function (d, i) { var s = { index: i + 1, role: roles[i], startSec: t, endSec: t + d, durationSec: d, visual: br.shots[i], voiceover: vo[i], onScreenText: texts[i], notes: br.script[i] }; t += d; var e = rx.edits[i] || {}; if (e.vo != null) s.voiceover = e.vo; if (e.tx != null) s.onScreenText = e.tx; return s; });
  }
  function shingles(s) { var w = String(s || '').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff\s]/g, ' ').split(/\s+/).filter(Boolean), out = {}; for (var i = 0; i + 6 <= w.length; i++) out[w.slice(i, i + 6).join(' ')] = 1; return out; }
  function copiedFromSource(text) {
    var src = shingles(rx.transcript + ' ' + rx.caption), mine = shingles(text); return Object.keys(mine).some(function (k) { return src[k]; });
  }
  function rxChecks() {
    var an = analyzeRemix(rx), br = remakeBrief(an, rx), sc = rxSceneDefaults(an, br), out = [];
    var blanks = 0; sc.forEach(function (s) { blanks += (s.voiceover.match(/\[[^\]]+\]/g) || []).length + (s.onScreenText.match(/\[[^\]]+\]/g) || []).length; });
    out.push(blanks ? { s: 'warn', t: blanks + ' blank' + (blanks > 1 ? 's' : '') + ' in [brackets] to fill in before this goes to a video tool. Filling the blanks in Hook Lab (Today → your blanks) fills these too.' } : { s: 'ok', t: 'No blanks left.' });
    var words = 0; sc.forEach(function (s) { words += wordCount(s.voiceover); });
    var tot = sc[sc.length - 1].endSec;
    out.push({ s: 'ok', t: 'Total ' + tot + ' seconds, ' + words + ' spoken words (about ' + Math.round(words / 2.5) + ' s at a typical talking pace; rough estimate).' });
    sc.forEach(function (s) { var est = wordCount(s.voiceover) / 2.5; if (est > s.durationSec + 1) out.push({ s: 'warn', t: 'Scene ' + s.index + ' voiceover may run long (about ' + Math.round(est) + ' s for a ' + s.durationSec + ' s scene). Trim it.' }); if (copiedFromSource(s.voiceover + ' ' + s.onScreenText)) out.push({ s: 'no', t: 'Scene ' + s.index + ' repeats 6 or more words in a row from the source. Reword it in your own voice.' }); });
    if (copiedFromSource(br.caption)) out.push({ s: 'no', t: 'The caption repeats 6 or more words in a row from the source. Reword it.' });
    out.push(sc[0].voiceover && wordCount(sc[0].voiceover) <= 8 ? { s: 'ok', t: 'Hook voiceover is 8 words or fewer.' } : { s: 'warn', t: 'Hook voiceover is over 8 words. Shorter holds more viewers.' });
    return out;
  }
  function videoBrief() {
    var an = analyzeRemix(rx), br = remakeBrief(an, rx), sc = rxSceneDefaults(an, br), nets = [rx.net];
    return { schema: 'antzy.video-brief', version: 1, createdAt: new Date().toISOString(),
      brand: { name: S.settings.brand, handle: S.settings.handle }, language: S.prefs.lang || 'en', aspectRatio: '9:16', totalSeconds: sc[sc.length - 1].endSec, targetNetworks: nets,
      hook: { family: br.fam.name, text: sc[0].voiceover }, format: br.fmt.name,
      voice: { style: 'natural, first person, spoken pace; say it like you would to one friend', notes: 'Pick avatar and voice in the video tool. Antzy does not choose one.' },
      scenes: sc.map(function (s) { return { index: s.index, role: s.role, startSec: s.startSec, endSec: s.endSec, durationSec: s.durationSec, visual: s.visual, voiceover: s.voiceover, onScreenText: s.onScreenText, notes: s.notes }; }),
      caption: br.caption, hashtags: br.tags,
      source: { reference: rx.link || '', platform: rx.net, note: 'Reference only. Antzy did not download or copy this video; its words are not part of this brief.' },
      originality: ['Structure borrowed: hook type, beat order, pacing.', 'Topic, setting, wording and footage are yours.', 'No reuse of the source video, voice, music or exact lines.'],
      generation: { status: 'not_requested', providers: ['HeyGen', 'Higgsfield'], note: 'Video generation is coming soon and will connect through a backend. For now, hand this file to whoever makes the video.' } };
  }
  function videoBriefText() {
    var v = videoBrief();
    return ['VIDEO BRIEF · ' + v.format + ' · ' + v.hook.family, v.totalSeconds + ' seconds · ' + v.aspectRatio, ''].concat(v.scenes.map(function (s) { return 'SCENE ' + s.index + ' · ' + s.role + ' · ' + s.startSec + '–' + s.endSec + ' s\n  Visual: ' + s.visual + '\n  Voiceover: ' + s.voiceover + '\n  On-screen text: ' + (s.onScreenText || '—'); }), ['', 'CAPTION', v.caption, '', 'Originality: ' + v.originality.join(' ')]).join('\n');
  }
  function rxMake() {
    var an = analyzeRemix(rx), br = remakeBrief(an, rx), sc = rxSceneDefaults(an, br);
    var durChips = '<div class="chips">' + [15, 30, 45, 60].map(function (d) { return '<button class="chip' + (rx.dur === d ? ' on' : '') + '" data-act="rxdur" data-v="' + d + '">' + d + ' s</button>'; }).join('') + '</div>';
    var hookChips = '<div class="chips wrap">' + br.hooks.map(function (h, i) { return '<button class="chip' + (rx.hookPick === i ? ' on' : '') + '" data-act="rxhook" data-v="' + i + '">Hook ' + (i + 1) + '</button>'; }).join('') + '</div>';
    return '<div class="card"><div class="eyebrow dim">3 · Make the video</div><p class="fine">Edit the scenes below. The result is a brief with scenes, voiceover, on-screen text and timing, ready for a video tool.</p>' +
      '<b>Length</b>' + durChips + '<b>Hook line</b>' + hookChips +
      sc.map(function (s, i) { return '<div class="pcard"><div class="reel-h"><b>Scene ' + s.index + ' · ' + esc(s.role) + '</b><span class="pill mute">' + s.startSec + '–' + s.endSec + ' s</span></div><p class="fine"><b>Visual:</b> ' + esc(s.visual) + '</p><label class="fld"><span>Voiceover</span><textarea data-sv="' + i + '" rows="2">' + esc(s.voiceover) + '</textarea></label><label class="fld"><span>On-screen text</span><input type="text" data-st="' + i + '" value="' + esc(s.onScreenText) + '" autocomplete="off"></label></div>'; }).join('') +
      '<b>Checks</b><div id="rxChk">' + pfList(rxChecks()) + '</div>' +
      '<div class="btnrow"><button class="btn y" data-act="rxjson">Download brief (JSON)</button><button class="btn" data-act="rxjsoncopy">Copy JSON</button><button class="btn ghost" data-act="rxtxt">Download as text</button></div>' +
      '<div class="cli sm soon" style="margin-top:10px"><span><b>Generate the video</b><small>Coming soon. It will connect through a backend to a video tool (HeyGen or Higgsfield). Today, Antzy stops at the brief.</small></span><span class="pill mute">Coming soon</span></div></div>';
  }

  /* ---------- MORE: menu, billing (UI only), help ---------- */
  var SOON = '<span class="pill mute">Coming soon</span>';
  function vMenu() {
    var rows = [['#compose/remix', 'Remix Lab', 'Learn why a video works, then plan an original one'], ['#more/accounts', 'Accounts', 'Instagram, TikTok, Facebook, YouTube (coming soon)'], ['#more/read', 'Playbook', 'Ten rules and chapter takeaways'], ['#more/cases', 'Case files', 'Eight breakouts, beat by beat'], ['#settings', 'Settings', 'Profile, normal, data source, preferences'], ['#more/billing', 'Billing', 'Plans and invoices (preview, coming soon)'], ['#more/help', 'Help center', 'How Antzy works, Trial Reels, FAQ'], ['#more/about', 'About', 'Source, limits, your data']];
    return header('More', '') + segBar('more') + '<div class="card list">' + rows.map(function (r) { return '<a class="row menu" href="' + r[0] + '"><span><b>' + r[1] + '</b><br><small>' + r[2] + '</small></span><span class="chev">›</span></a>'; }).join('') + '</div>' + sourceNote();
  }
  var invQ = '';
  var SAMPLE_INV = [['INV-SAMPLE-001', 'Sample · example only', 'RM 0.00', 'Sample'], ['INV-SAMPLE-002', 'Sample · example only', 'RM 0.00', 'Sample']];
  function invRows() {
    var q = invQ.trim().toLowerCase(), rows = SAMPLE_INV.filter(function (r) { return !q || r.join(' ').toLowerCase().indexOf(q) !== -1; });
    return rows.length ? '<table class="tbl"><thead><tr><th>Invoice</th><th>Details</th><th>Amount</th><th></th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td><span class="pill mute">' + r[3] + '</span></td></tr>'; }).join('') + '</tbody></table>' : '<p class="fine">No invoices match “' + esc(invQ) + '”.</p>';
  }
  function vBilling() {
    var tiers = [['Solo', 'For one account', ['Remake credits / month: example 10', 'Hook Lab + scorecard', 'Schedule queue']], ['Studio', 'For a small brand team', ['Remake credits / month: example 40', 'Everything in Solo', 'More saved profiles']], ['Agency', 'For many accounts', ['Remake credits / month: example 120', 'Everything in Studio', 'Priority help']]];
    return header('Billing', '') + segBar('more') +
      '<div class="notice static"><b>Preview only.</b> Antzy isn’t charging anything and no payment is taken. Plans, credits and prices below are placeholders showing how billing would look.</div>' +
      '<div class="card"><div class="reel-h"><b>Your plan</b><span class="pill good">Free · personal use</span></div><p class="fine">Everything in this app works today with no payment: Hook Lab, scorecard, checklists, hot streak, second life, 30-day plan, schedule queue.</p>' +
      '<div class="meter"><i style="width:0%"></i></div><p class="fine">Credits used: 0 of — (credits would arrive with paid plans)</p></div>' +
      '<h3 class="sec">Plans ' + SOON + '</h3>' + tiers.map(function (t) { return '<div class="card tier"><div class="reel-h"><b>' + t[0] + '</b><span class="pill mute">Price: to be decided</span></div><p class="fine">' + t[1] + '</p><ul class="plain">' + t[2].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><button class="btn block" disabled>Coming soon</button></div>'; }).join('') +
      '<div class="card upsell"><b>Plan longer, pay less per month</b><p class="fine">Yearly plans would sit here. Not available yet.</p><button class="btn block" disabled>Coming soon</button></div>' +
      '<h3 class="sec">Invoices</h3><div class="card"><label class="fld" style="margin-top:0"><span>Search invoices</span><input id="inv_q" type="text" value="' + esc(invQ) + '" placeholder="Invoice number or word"></label><div id="invRows">' + invRows() + '</div><p class="fine">These two rows are labelled samples. Nothing has been billed.</p></div>' +
      '<div class="card"><div class="reel-h"><b>Payment method</b>' + SOON + '</div><p class="fine">No card details are collected anywhere in Antzy.</p></div>';
  }
  var FAQ = [
    ['How does Antzy work?', '<p>Antzy is a coach built on the “Hold them. Get sent. Repeat.” method. You bring a reel (or an idea), and Antzy helps with five jobs:</p><ul class="plain"><li><b>Before filming:</b> Hook Lab writes openings; Draft score checks your idea.</li><li><b>Before posting:</b> the 60-second checklist and the Composer’s per-platform caption check.</li><li><b>After posting:</b> Numbers turns skip rate, shares and views into a diagnosis; Hot streak and Second life tell you what to do next.</li><li><b>Over a month:</b> the 30-day plan keeps you moving.</li><li><b>From a viral video:</b> Remix Lab reads a transcript you paste and writes an original brief with scenes, voiceover and on-screen text.</li></ul><p>Antzy doesn’t edit video and doesn’t post for you yet.</p>'],
    ['What is the Remix Lab? Does it copy videos?', '<p>No. Remix Lab never downloads, fetches or re-posts anyone’s video. You paste a link for reference, plus a transcript or caption you can see. Antzy reads the <b>structure</b> (hook type, beat order, pacing, on-screen text, share trigger) and writes an <b>original</b> script for your niche.</p><p>Step 3 turns it into a video brief (JSON or text) with scenes, voiceover, on-screen text and timing. Generating the video itself is coming soon and will run through a backend.</p><p>Copying someone’s footage, voice or exact lines can break copyright and platform rules. Antzy checks your wording and warns if six or more words in a row match the source.</p>'],
    ['What is a Trial Reel?', '<p>A Trial Reel is shown only to people who don’t follow you, so a miss costs you nothing with your audience. It’s available on professional (creator and business) accounts: turn on Trial before you share the reel. If it beats your usual reach, share it to your feed. The playbook used Trial Reels to test remakes on strangers.</p><p>Antzy tracks the pipeline (candidate → remade → trial posted → beat usual reach → feed → version 2) and reminds you to check after 48 hours. It can’t post a Trial Reel itself.</p>'],
    ['What are the four kinds of edit?', '<p>When you remake an old hit, change at least two things so it counts as a new reel, not a repeat:</p><ul class="plain"><li><b>New opening:</b> start on the peak moment or rewrite the first line.</li><li><b>Subtitles:</b> burn captions in if you talk and have none yet.</li><li><b>Tighter cut / fresh frame:</b> trim 20–40%, or put a new frame around the footage.</li><li><b>Reply sticker:</b> answer a comment with the remake so the comment card is the hook.</li></ul><p>You make the edits in Instagram or your editor; Antzy’s Second life screen tracks which ones you did.</p>'],
    ['Is there a free trial? What about promo codes?', '<p>There’s nothing to start or cancel: Antzy is free for personal use today. The promo code box in Settings is a placeholder for later and does nothing yet.</p>'],
    ['How do my numbers get into Antzy?', '<p>Antzy never logs in to Instagram. Two ways to bring data in:</p><ul class="plain"><li><b>By hand:</b> in Instagram open a reel → View insights, then type views, likes, shares and skip rate into Numbers.</li><li><b>Via Metricool:</b> a <code>data/metricool.json</code> file placed beside the app switches the Library from sample data to your real reels. The badge at the top of Library shows which one you’re seeing.</li></ul>'],
    ['My numbers look wrong or incomplete', '<ul class="plain"><li>If the badge says <b>Sample data</b>, you’re looking at made-up demo numbers.</li><li>Skip rate may be missing from a Metricool file. Add it by hand in Numbers (Insights → Skip rate).</li><li>“× normal” needs your normal: set it in Settings, or tap “Use … as my normal” in Library.</li><li>Trial Reels need a professional account.</li></ul>'],
    ['How does scheduling work?', '<p>In Compose → Composer you pick platforms, write the caption (and a title for YouTube), add a public link to the video, pick a time and network. Antzy checks the caption against the playbook and saves the entry in a queue on your device. Approve an entry, then download <b>queue.json</b>. Someone with Metricool access schedules approved entries, and the “Send to Metricool” status fills in afterwards.</p><p>Nothing is posted until an entry has been approved and scheduled on the Metricool side.</p>'],
    ['Billing, cancelling and refunds', '<p>Nothing is billed, so there’s nothing to cancel or refund. The Billing screen is a preview of how paid plans might look, and it’s marked coming soon.</p>'],
    ['Where is my data?', '<p>On this device, in this browser. There’s no account and no server. Export a backup from Settings now and then; clearing your browser data or switching phones removes it unless you import a backup.</p>'],
    ['Still need help?', '<p>Ask the person who set Antzy up for you, and send them a screenshot plus a backup file (Settings → Backup). We don’t publish a support inbox in the app yet.</p>']
  ];
  function vHelp() {
    return header('Help center', 'Short answers about how Antzy works.') + segBar('more') +
      FAQ.map(function (f) { return '<details class="card faq"><summary><b>' + esc(f[0]) + '</b></summary><div class="faq-b">' + f[1] + '</div></details>'; }).join('') + sourceNote();
  }
  function notesMD() {
    var m = ['# Antzy method notes', '', 'Our own short summary of the method in *' + RC.SOURCE + '*. For personal use; not affiliated with Buzzfy.', '', '## The ten rules', ''];
    RC.RULES.forEach(function (r, i) { m.push((i + 1) + '. **' + r[0] + '** ' + r[1]); });
    m.push('', '## Chapter takeaways');
    RC.CHAPTERS.forEach(function (c) { m.push('', '### ' + c.n + ' ' + c.title, ''); c.pts.forEach(function (p) { m.push('- ' + p); }); });
    m.push('', '## 60-second check', ''); RC.CHECKLIST.forEach(function (c) { m.push('- [ ] ' + c.t + ' (' + c.d + ')'); });
    m.push('', '## 30-day plan', ''); RC.PLAN.forEach(function (w) { m.push('**Week ' + w.week + ': ' + w.name + '**'); w.tasks.forEach(function (t) { m.push('- [ ] ' + t); }); m.push(''); });
    return m.join('\n');
  }

  /* ---------- SETTINGS ---------- */
  function sfld(k, l) { return '<label class="fld"><span>' + l + '</span><input type="text" data-set="' + k + '" value="' + esc(S.settings[k] || '') + '" autocomplete="off"></label>'; }
  function statText() { var m = normal(); return m ? 'Signal 3× = ' + fmtN(m * 3) + ' views · Breakout 5× = ' + fmtN(m * 5) + ' views' : ''; }
  function tog(act, on, t, d) { return '<button class="cli tg' + (on ? ' on' : '') + '" data-act="' + act + '"><span><b>' + t + '</b><small>' + d + '</small></span><i class="sw"></i></button>'; }
  function vSettings() {
    var s = S.settings, p = S.prefs;
    var pre = Object.keys(RC.PRESETS).map(function (k) { return '<button class="chip' + (s.preset === k ? ' on' : '') + '" data-act="preset" data-v="' + k + '">' + RC.PRESETS[k].label + '</button>'; }).join('');
    var accts = ['YouTube', 'Facebook', 'Bluesky', 'LinkedIn'].map(function (n) { return '<div class="row"><span><b>' + n + '</b><br><small>Not connected</small></span><button class="btn sm" disabled>Connect · coming soon</button></div>'; }).join('');
    return '<header class="top"><div><div class="eyebrow">Antzy</div><h1>Settings</h1></div><a class="gear" href="#more" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></a></header>' +
      '<div class="card"><b>Brand preset</b><p class="fine">Switch accounts. Choosing a preset replaces the brand fields and hook blanks (your numbers and logged reels stay).</p><div class="chips wrap">' + pre + '</div></div>' +
      '<div class="card"><b>Your normal</b><p class="fine">Median views of your typical reel over roughly the last two years, and your typical skip rate (check your last 20 reels).' + (DATA.source === 'metricool' ? ' Left empty, Antzy uses the median of your Metricool reels.' : '') + '</p><div class="flds2">' +
        '<label class="fld"><span>Normal (median views)</span><input id="st_median" inputmode="numeric" type="text" value="' + (s.median || '') + '" placeholder="' + (DATA.medianViews ? Math.round(DATA.medianViews) : 'e.g. 800') + '"></label>' +
        '<label class="fld"><span>Typical skip rate %</span><input id="st_nskip" inputmode="decimal" type="text" value="' + (s.normalSkip == null ? '' : s.normalSkip) + '" placeholder="e.g. 57"></label></div>' +
        '<p class="fine" id="stOut">' + statText() + '</p></div>' +
      '<div class="card"><b>Connected profile</b><div class="profile"><div class="avatar">' + esc((s.brand || 'A').slice(0, 1).toUpperCase()) + '</div><div><b>' + esc(s.brand) + '</b><br><small>' + esc(s.handle || 'No handle set') + ' · Instagram</small></div></div><p class="fine">This is a profile you typed in. Antzy never logs in to Instagram, so there’s nothing to authorise.</p>' +
        '<button class="btn block ghost" data-act="clearprofile">Disconnect (clear profile)</button></div>' +
      '<div class="card"><b>Brand details</b><div class="flds">' + sfld('brand', 'Brand name') + sfld('handle', 'Instagram handle') + sfld('site', 'Website') + sfld('tagline', 'Tagline') + sfld('niche', 'Niche / what you do') + '</div></div>' +
      '<div class="card"><b>Hook blanks</b><p class="fine">These feed Hook Lab. Change them per topic.</p><div class="flds">' + RC.SLOTS.map(function (f) { return '<label class="fld"><span>' + esc(f.label) + '</span><input type="text" data-slot="' + f.k + '" value="' + esc(s.slots[f.k] || '') + '" placeholder="' + esc(f.hint) + '"></label>'; }).join('') + '</div></div>' +
      '<div class="card"><b>Data source</b><div class="row nb"><span>' + (DATA.source === 'metricool' ? 'Metricool file · ' + DATA.reels.length + ' reels' : 'Sample data') + '<br><small>' + (DATA.source === 'metricool' ? 'Synced ' + (DATA.syncedAt ? fmtDT(DATA.syncedAt) : 'time unknown') : 'No data/metricool.json found') + '</small></span><button class="btn sm" data-act="reloaddata">Reload</button></div></div>' +
      '<div class="card"><b>Edit preferences</b>' + tog('prefsticker', p.replySticker, 'Reply sticker on remakes', 'Reminds you to answer a comment with each remake in Second life.') + tog('prefpause', p.pauseSched, 'Pause scheduling', 'Stops new queue entries from being approved for Metricool.') + '</div>' +
      '<div class="card"><b>Language</b><label class="fld"><select id="st_lang"><option value="en"' + (p.lang === 'en' ? ' selected' : '') + '>English</option><option value="zh"' + (p.lang === 'zh' ? ' selected' : '') + '>中文</option><option value="ms"' + (p.lang === 'ms' ? ' selected' : '') + '>Bahasa Melayu</option></select></label><p class="fine">Your choice is saved, but the screens are English only for now. You can still write hooks and captions in any language.</p></div>' +
      '<div class="card"><b>Connected accounts</b>' + accts + '<p class="fine">Account connections aren’t built yet. Use Metricool for posting.</p></div>' +
      '<div class="card"><div class="reel-h"><b>Connected AI apps</b>' + SOON + '</div><div class="row nb"><span><small>Nothing connected</small></span><button class="btn sm" disabled>Manage</button></div></div>' +
      '<div class="card"><b>Your products</b><div class="row nb"><span><b>Antzy method notes</b><br><small>Our own short summary, Markdown</small></span><button class="btn sm y" data-act="notesdl">Download</button></div></div>' +
      '<div class="card"><b>Account</b><label class="fld"><span>Your name (stays on this device)</span><input type="text" data-prof="name" value="' + esc(S.profile.name || '') + '" autocomplete="off"></label><div class="row"><span><b>Email &amp; password</b><br><small>No sign-in needed yet</small></span>' + SOON + '</div></div>' +
      '<div class="card"><b>Promo code</b><div class="flds2"><label class="fld wide" style="margin-top:6px"><input id="promo" type="text" placeholder="Enter a code" autocomplete="off" autocapitalize="characters"></label></div><button class="btn block" data-act="promo">Apply</button><p class="fine">Promo codes are coming soon. Nothing is checked or applied.</p></div>' +
      '<div class="card"><div class="reel-h"><b>Payment info</b>' + SOON + '</div><p class="fine">Antzy doesn’t collect payment details.</p></div>' +
      '<div class="card"><b>Backup</b><p class="fine">Data lives only on this device. Export a copy now and then.</p><div class="btnrow"><button class="btn" data-act="export">Export JSON</button><label class="btn ghost file">Import<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<button class="btn danger block" data-act="wipe">Delete my data on this device</button></div>' + sourceNote();
  }

  /* ---------- render ---------- */
  function render() {
    parseHash();
    var html;
    switch (route.tab) {
      case 'home': html = vHome(); break;
      case 'hooks': html = vHooks(); break;
      case 'compose': html = route.seg === 'remix' ? vRemix() : vCompose(); break;
      case 'cal': html = route.seg === 'queue' ? vQueue() : vCal(); break;
      case 'reels': html = route.seg === 'lib' ? vLib() : route.seg === 'draft' ? vDraft() : route.seg === 'checklist' ? vChecklist() : route.seg === 'fix' ? vFix() : vNum(); break;
      case 'grow': html = route.seg === 'life' ? vLife() : route.seg === 'plan' ? vPlan() : vStreak(); break;
      case 'more': html = route.seg === 'cases' ? vCases() : route.seg === 'about' ? vAbout() : route.seg === 'read' ? vRead() : route.seg === 'accounts' ? vAccounts() : route.seg === 'billing' ? vBilling() : route.seg === 'help' ? vHelp() : vMenu(); break;
      case 'settings': html = vSettings(); break;
      default: html = vHome();
    }
    $app.innerHTML = '<main class="page">' + html + (saveFail ? '<p class="fine warnbox">Couldn’t save to this browser (private mode?). Your changes may be lost.</p>' : '') + '</main>';
    document.getElementById('tabs').innerHTML = TABS.map(function (t) {
      return '<a href="#' + t.k + '" class="' + ((route.tab === t.k || ((route.tab === 'settings' || route.tab === 'grow') && t.k === 'more')) ? 'on' : '') + '" aria-label="' + t.label + '"><svg viewBox="0 0 24 24">' + t.ico + '</svg><span>' + t.label + '</span></a>';
    }).join('');
    document.title = 'Antzy';
    window.scrollTo(0, 0);
    highlightBand(); afterRender();
  }
  function renderKeep() {
    var y = window.scrollY, open = [], chips = $('.chips'), sl = chips ? chips.scrollLeft : 0;
    document.querySelectorAll('details').forEach(function (d, i) { if (d.open) open.push(i); });
    render(); window.scrollTo(0, y);
    var all = document.querySelectorAll('details'); all.forEach(function (d, i) { d.open = open.indexOf(i) !== -1 || (open.length === 0 && d.hasAttribute('open') && false); });
    var c2 = $('.chips'); if (c2) c2.scrollLeft = sl;
  }
  function afterRender() {
    var v = document.getElementById('cv'); if (v && previewURL) v.src = previewURL;
    var rv = document.getElementById('rv'); if (rv && rxPreview) rv.src = rxPreview;
  }
  function highlightBand() {
    var el = document.getElementById('bars'); if (!el) return;
    el.querySelectorAll('.bar').forEach(function (r) { r.classList.remove('me'); });
    var sk = num(form.skip);
    if (sk != null) { var row = el.querySelector('.bar[data-lo="' + bandFor(sk).lo + '"]'); if (row) row.classList.add('me'); }
  }
  window.addEventListener('hashchange', render);

  /* ---------- actions ---------- */
  function applyPreset(k) {
    var p = RC.PRESETS[k], s = S.settings; if (!p) return;
    s.preset = k; s.brand = p.brand; s.handle = p.handle; s.site = p.site; s.tagline = p.tagline; s.niche = p.niche; s.slots = deep(p.slots);
  }
  function findBy(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function newLife(o) { return { id: uid(), title: o.title || 'Old hit', views: o.views, skip: o.skip, stage: 'cand', changes: {}, result: '', note: '', checkAt: null, ts: Date.now() }; }
  function newStreak(title, views) { return { id: uid(), title: title || 'Breakout reel', views: views, hitAt: Date.now(), done: {}, vein: 0, posts: 0 }; }
  var emptyForm = function () { return { title: '', views: '', likes: '', shares: '', saves: '', skip: '', format: '', net: 'instagram' }; };

  var hookIdx = -1;
  var actions = {
    rscore: function (el) { var r = findBy(DATA.reels, el.dataset.id); form = { title: (r.caption.split('\n')[0] || '').slice(0, 60), views: r.views != null ? String(r.views) : '', likes: r.likes != null ? String(r.likes) : '', shares: r.shares != null ? String(r.shares) : '', saves: r.saves != null ? String(r.saves) : '', skip: r.skip != null ? String(r.skip) : '', format: '', net: r.network || 'instagram' }; go('#reels/num'); },
    rstreak: function (el) { var r = findBy(DATA.reels, el.dataset.id); S.streaks.push(newStreak((r.caption.split('\n')[0] || 'Reel').slice(0, 60), r.views)); save(); go('#grow/streak'); toast('48-hour plan started'); },
    rlife: function (el) { var r = findBy(DATA.reels, el.dataset.id); S.life.push(newLife({ title: (r.caption.split('\n')[0] || 'Reel').slice(0, 60), views: r.views, skip: r.skip })); save(); go('#grow/life'); toast('Added'); },
    rsched: function (el) { qFromReel(findBy(DATA.reels, el.dataset.id)); go('#compose'); },
    libsort: function (el) { libState.sort = el.dataset.v; renderKeep(); },
    libmore: function () { libState.all = true; renderKeep(); },
    usemed: function () { S.settings.median = Math.round(DATA.medianViews); save(); toast('Normal set'); renderKeep(); },
    useskip: function () { S.settings.normalSkip = Math.round(DATA.medianSkip); save(); toast('Typical skip set'); renderKeep(); },
    plat: function (el) { plat = el.dataset.v; renderKeep(); },
    cnet: function (el) { var k = el.dataset.v; cf.nets[k] = !cf.nets[k]; if (!selNets().length) cf.nets[k] = true; renderKeep(); },
    cvclear: function () { cf.videoName = ''; cf.videoSize = 0; cf.videoMeta = ''; if (previewURL) { try { URL.revokeObjectURL(previewURL); } catch (e) {} previewURL = ''; } renderKeep(); },
    qmode: function (el) { cf.mode = el.dataset.v; renderKeep(); },
    qper: function () { cf.perOn = !cf.perOn; if (cf.perOn) LIVE_NETS.forEach(function (n) { if (cf.per[n.k] == null) cf.per[n.k] = cf.caption; }); renderKeep(); },
    qtpl: function () { if (!cf.caption.trim()) { cf.caption = capTpl.join('\n'); renderKeep(); } else toast('Clear the caption first'); },
    qhook: function () { if (!S.favs.length) { toast('Save a hook in Hook Lab first'); return; } hookIdx = (hookIdx + 1) % S.favs.length; var ls = cf.caption.split('\n'); ls[0] = S.favs[hookIdx].text; cf.caption = ls.join('\n'); renderKeep(); },
    qbest: function () { var n = selNets()[0], b = topSlots(1, n && n.k)[0], t = b && nextSlot(b); if (!t) { toast('No slot found'); return; } cf.dt = localDT(t); renderKeep(); },
    qtrial: function () { cf.trial = !cf.trial; renderKeep(); },
    qclear: function () { cfReset(); renderKeep(); },
    qsave: function () {
      var sel = selNets(); if (!sel.length) { toast('Pick a platform'); return; }
      if (!cf.caption.trim() && !cf.perOn) { toast('Add a caption first'); return; }
      if (cf.mode === 'schedule' && !cf.dt) { toast('Pick a date and time'); return; }
      var bad = 0; sel.forEach(function (n) { bad += preflight(n.k, textFor(n.k), cf, cf.editId).filter(function (x) { return x.s === 'no'; }).length; });
      if (bad) { toast('Fix ' + bad + ' item' + (bad > 1 ? 's' : '') + ' in the playbook check first'); var d = document.querySelector('.pfd'); if (d) d.scrollIntoView({ behavior: 'smooth' }); return; }
      var iso = cf.mode === 'now' ? '' : isoOffset(cf.dt), gid = cf.group || 'g-' + uid(), made = 0;
      sel.forEach(function (n) {
        var ex = cf.editId ? findBy(S.queue, cf.editId) : null;
        var e = ex || { id: 'q-' + uid(), createdAt: new Date().toISOString(), approved: false, metricool: { status: '' } };
        e.groupId = gid; e.network = n.k; e.caption = textFor(n.k).trim(); e.title = n.k === 'youtube' ? cf.title.trim() : ''; e.mediaUrl = cf.mediaUrl.trim(); e.videoName = cf.videoName;
        e.datetime = iso; e.postNow = cf.mode === 'now'; e.trial = n.k === 'instagram' && cf.trial; e.notes = cf.notes.trim();
        if (!ex) S.queue.push(e); made++;
      });
      var edited = !!cf.editId; save(); cfReset(); toast(edited ? 'Saved' : made + ' added to queue'); go('#cal/queue');
    },
    qapprove: function (el) {
      var q = findBy(S.queue, el.dataset.id);
      if (!q.approved && S.prefs.pauseSched) { toast('Scheduling is paused in Settings'); return; }
      q.approved = !q.approved; q.approvedAt = q.approved ? new Date().toISOString() : null; save(); renderKeep();
    },
    qedit: function (el) {
      var q = findBy(S.queue, el.dataset.id); cfReset(); var nets = {}; nets[q.network || 'instagram'] = true;
      cf.editId = q.id; cf.group = q.groupId || ''; cf.nets = nets; cf.caption = q.caption; cf.title = q.title || ''; cf.mediaUrl = q.mediaUrl || ''; cf.videoName = q.videoName || ''; cf.dt = q.datetime ? q.datetime.slice(0, 16) : ''; cf.mode = q.postNow ? 'now' : 'schedule'; cf.trial = !!q.trial; cf.notes = q.notes || '';
      go('#compose/post'); renderKeep(); window.scrollTo(0, 0);
    },
    qdel: function (el) { if (confirm('Delete this queue entry?')) { S.queue = S.queue.filter(function (x) { return x.id !== el.dataset.id; }); save(); renderKeep(); } },
    calnav: function (el) { cal.m += +el.dataset.d; if (cal.m < 0) { cal.m = 11; cal.y--; } if (cal.m > 11) { cal.m = 0; cal.y++; } cal.sel = ''; renderKeep(); },
    calday: function (el) { cal.sel = cal.sel === el.dataset.k ? '' : el.dataset.k; renderKeep(); },
    calcompose: function (el) { cfReset(); cf.dt = el.dataset.k + 'T10:00'; go('#compose/post'); },
    /* Remix Lab */
    rxrun: function () { rx.ran = true; rx.edits = {}; rx.hookPick = 0; if (!rx.transcript.trim() && !rx.caption.trim()) { toast('Paste a transcript or a caption first'); } renderKeep(); var o = document.getElementById('rxOut'); if (o && rx.ran && (rx.transcript.trim() || rx.caption.trim())) o.scrollIntoView({ behavior: 'smooth' }); },
    rxrefresh: function () { rx.edits = {}; renderKeep(); },
    rxfam: function (el) { rx.fam = el.dataset.v; rx.edits = {}; renderKeep(); },
    rxfmt: function (el) { rx.fmt = el.dataset.v; rx.edits = {}; renderKeep(); },
    rxdur: function (el) { rx.dur = +el.dataset.v; rx.edits = {}; renderKeep(); },
    rxhook: function (el) { rx.hookPick = +el.dataset.v; delete rx.edits[0]; renderKeep(); },
    rxstamp: function () { var v = document.getElementById('rv'), t = v ? Math.floor(v.currentTime) : 0; rx.transcript = (rx.transcript ? rx.transcript.replace(/\s*$/, '') + '\n' : '') + Math.floor(t / 60) + ':' + pad(t % 60) + ' '; renderKeep(); var ta = document.getElementById('rx_tr'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } },
    rxclip: function () { rx.videoName = ''; rx.videoMeta = ''; if (rxPreview) { try { URL.revokeObjectURL(rxPreview); } catch (e) {} rxPreview = ''; } renderKeep(); },
    rxcopy: function () { var an = analyzeRemix(rx); copy(briefMD(an, remakeBrief(an, rx))); },
    rxjson: function () { download('antzy-video-brief.json', 'application/json', JSON.stringify(videoBrief(), null, 2)); },
    rxjsoncopy: function () { copy(JSON.stringify(videoBrief(), null, 2)); },
    rxtxt: function () { download('antzy-video-brief.txt', 'text/plain', videoBriefText()); },
    rxcompose: function () { var an = analyzeRemix(rx), br = remakeBrief(an, rx); cfReset(); cf.caption = br.caption; cf.nets = {}; cf.nets[rx.net === 'tiktok' || rx.net === 'facebook' || rx.net === 'youtube' ? rx.net : 'instagram'] = true; cf.notes = 'From Remix Lab. Original remake; reword anything that still sounds like the source.'; go('#compose/post'); },
    rxsave: function () { var an = analyzeRemix(rx), br = remakeBrief(an, rx); S.remix = S.remix || []; S.remix.unshift({ id: uid(), ts: Date.now(), net: rx.net, title: (br.hooks[0] || 'Remake').slice(0, 60), fam: br.fam.name, fmt: br.fmt.name, md: briefMD(an, br), json: videoBrief() }); save(); toast('Saved'); renderKeep(); },
    rxdel: function (el) { S.remix.splice(+el.dataset.i, 1); save(); renderKeep(); },
    rxsavedjson: function (el) { var x = S.remix[+el.dataset.i]; download('antzy-video-brief.json', 'application/json', JSON.stringify(x.json, null, 2)); },
    qdl: function () { download('queue.json', 'application/json', JSON.stringify(queueJSON(), null, 2)); },
    qcopy: function () { copy(JSON.stringify(queueJSON(), null, 2)); },
    clearprofile: function () { if (confirm('Clear the brand profile? Your reels and plans stay.')) { applyPreset('custom'); save(); render(); } },
    reloaddata: function () { toast('Reloading…'); loadData().then(function () { render(); }); },
    prefsticker: function () { S.prefs.replySticker = !S.prefs.replySticker; save(); renderKeep(); },
    prefpause: function () { S.prefs.pauseSched = !S.prefs.pauseSched; save(); renderKeep(); },
    notesdl: function () { download('antzy-method-notes.md', 'text/markdown', notesMD()); },
    promo: function () { toast('Promo codes are coming soon'); },
    copy: function (el) { copy(el.dataset.text); },
    fav: function (el) {
      var t = el.dataset.text, i = S.favs.map(function (f) { return f.text; }).indexOf(t), on = i < 0;
      if (on) S.favs.unshift({ text: t, ts: Date.now() }); else S.favs.splice(i, 1);
      save(); var hl = document.getElementById('hookLines'); if (hl) hl.innerHTML = hookLines().map(hookLineHTML).join('');
      var f = document.getElementById('favs'); if (f) f.innerHTML = favsHTML(); toast(on ? 'Saved' : 'Removed');
    },
    favdel: function (el) { S.favs.splice(+el.dataset.i, 1); save(); document.getElementById('favs').innerHTML = favsHTML(); var hl = document.getElementById('hookLines'); if (hl) hl.innerHTML = hookLines().map(hookLineHTML).join(''); },
    fam: function (el) { hookState.fam = el.dataset.v; hookState.order = null; hookState.mixSeed = null; renderKeep(); },
    shuffle: function () {
      if (hookState.fam === 'mix') hookState.mixSeed = Math.floor(Math.random() * 100);
      else { var f = RC.FAMILIES[parseInt(hookState.fam, 10) - 1], a = f.lines.map(function (_, i) { return i; }); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } hookState.order = a; }
      document.getElementById('hookLines').innerHTML = hookLines().map(hookLineHTML).join('');
    },
    wait: function (el) { S.waiting = Math.max(0, S.waiting + (+el.dataset.d)); save(); renderKeep(); },
    logreel: function () {
      var v = num(form.views); if (v == null) { toast('Add the views first'); return; }
      S.reels.push({ id: uid(), title: form.title.trim(), views: v, likes: num(form.likes), shares: num(form.shares), saves: num(form.saves), skip: num(form.skip), format: form.format, net: form.net, ts: Date.now() });
      form = emptyForm(); save(); toast('Saved'); render();
    },
    clearform: function () { form = emptyForm(); render(); },
    reeldel: function (el) { S.reels = S.reels.filter(function (r) { return r.id !== el.dataset.id; }); save(); renderKeep(); },
    reel2streak: function (el) { var r = findBy(S.reels, el.dataset.id); S.streaks.push(newStreak(r.title || 'Untitled reel', r.views)); save(); go('#grow/streak'); toast('48-hour plan started'); },
    reel2life: function (el) { var r = findBy(S.reels, el.dataset.id); S.life.push(newLife({ title: r.title, views: r.views, skip: r.skip })); save(); go('#grow/life'); toast('Added'); },
    dfmt: function (el) { S.draft.format = S.draft.format === el.dataset.v ? '' : el.dataset.v; save(); renderKeep(); },
    dsend: function (el) { var v = el.dataset.v; if (v === 'none') { S.draft.send = ''; S.draft.checks.send = 'no'; } else { S.draft.send = S.draft.send === v ? '' : v; S.draft.checks.send = ''; } save(); renderKeep(); },
    dyn: function (el) { var k = el.dataset.k; S.draft.checks[k] = S.draft.checks[k] === el.dataset.v ? '' : el.dataset.v; S.draft.na[k] = false; save(); renderKeep(); },
    dna: function (el) { var k = el.dataset.k; S.draft.na[k] = !S.draft.na[k]; if (S.draft.na[k]) S.draft.checks[k] = ''; save(); renderKeep(); },
    draftreset: function () { S.draft = defaults().draft; save(); render(); },
    cl: function (el) { var i = el.dataset.i; S.checklist[i] = !S.checklist[i]; save(); renderKeep(); },
    clreset: function () { S.checklist = {}; save(); render(); },
    clposted: function () { S.checked++; S.checklist = {}; save(); toast('Nice. Next reel.'); render(); },
    startstreak: function () { var v = num(sForm.views); if (v == null) return; S.streaks.push(newStreak(sForm.title.trim(), v)); sForm = { title: '', views: '' }; save(); toast('48-hour plan started'); render(); },
    sstep: function (el) { var st = findBy(S.streaks, el.dataset.id), k = el.dataset.k; st.done[k] = !st.done[k]; save(); renderKeep(); },
    vein: function (el) { var st = findBy(S.streaks, el.dataset.id), n = +el.dataset.n; st.vein = st.vein === n ? n - 1 : n; save(); renderKeep(); },
    spost: function (el) { var st = findBy(S.streaks, el.dataset.id); st.posts = Math.max(0, (st.posts || 0) + (+el.dataset.d)); save(); renderKeep(); },
    sclose: function (el) { var st = findBy(S.streaks, el.dataset.id); st.closed = !st.closed; save(); renderKeep(); },
    sdel: function (el) { if (confirm('Delete this streak?')) { S.streaks = S.streaks.filter(function (x) { return x.id !== el.dataset.id; }); save(); renderKeep(); } },
    sics: function (el) {
      var st = findBy(S.streaks, el.dataset.id), ev = [];
      RC.STREAK_STEPS.filter(function (p) { return p.due; }).forEach(function (p) { ev = ev.concat(icsEvent('Reel follow-up due in 2h: ' + st.title, st.hitAt + (p.due - 2) * 36e5, p.t + '. Hot streak plan, Antzy.')); });
      download('hot-streak-reminders.ics', 'text/calendar', icsFile(ev));
    },
    addlife: function () {
      var v = num(lForm.views); if (v == null && !lForm.title.trim()) { toast('Add a name or views'); return; }
      S.life.push(newLife({ title: lForm.title.trim(), views: v, skip: num(lForm.skip) })); lForm = { title: '', views: '', skip: '' }; save(); toast('Added'); render();
    },
    lstage: function (el) {
      var l = findBy(S.life, el.dataset.id), k = el.dataset.k;
      if (k === 'trial' && l.stage !== 'trial') l.checkAt = Date.now() + 48 * 36e5;
      if (k === 'remade' || k === 'trial') { var n = RC.REMAKE_CHANGES.filter(function (c) { return l.changes[c.k]; }).length; if (n < 2) toast('Tip: change at least two things so it counts as a new reel'); }
      l.stage = k; if (k === 'won') l.result = 'won'; save(); renderKeep();
    },
    lchg: function (el) { var l = findBy(S.life, el.dataset.id), k = el.dataset.k; l.changes[k] = !l.changes[k]; save(); renderKeep(); },
    lresult: function (el) { var l = findBy(S.life, el.dataset.id); l.result = el.dataset.v; l.stage = el.dataset.v === 'won' ? 'won' : 'trial'; if (el.dataset.v === 'miss') l.checkAt = null; save(); renderKeep(); },
    lics: function (el) { var l = findBy(S.life, el.dataset.id); download('trial-check.ics', 'text/calendar', icsFile(icsEvent('Check Trial Reel: ' + l.title, l.checkAt || Date.now() + 48 * 36e5, 'Did it beat your usual reach? If yes, share it to your feed and make one more version.'))); },
    ldel: function (el) { if (confirm('Remove this reel from second life?')) { S.life = S.life.filter(function (x) { return x.id !== el.dataset.id; }); save(); renderKeep(); } },
    planstart: function () { var v = $('#p_start').value; var d = v ? new Date(v + 'T00:00:00') : new Date(); S.plan.start = d.getTime(); save(); render(); },
    ptask: function (el) { var k = el.dataset.k; S.plan.done[k] = !S.plan.done[k]; save(); renderKeep(); },
    planreset: function () { if (confirm('Reset the 30-day plan?')) { S.plan = { start: null, done: {} }; save(); render(); } },
    preset: function (el) { if (confirm('Switch to the ' + RC.PRESETS[el.dataset.v].label + ' preset? This replaces the brand fields and hook blanks.')) { applyPreset(el.dataset.v); save(); render(); } },
    export: function () { download('antzy-backup.json', 'application/json', JSON.stringify(S, null, 2)); },
    wipe: function () { if (confirm('Erase all Antzy data on this device?')) { localStorage.removeItem(KEY); load(); render(); toast('Erased'); } }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    var fn = actions[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
  });

  /* inputs update state without re-rendering the focused field */
  function updateCritState() {
    var r = draftScore(), rows = document.querySelectorAll('.crit');
    r.items.forEach(function (it, i) {
      if (!rows[i]) return; rows[i].className = 'crit ' + it.s;
      var fl = rows[i].querySelector('.fixline');
      if (it.s === 'no' && !fl) { var p = document.createElement('p'); p.className = 'fixline'; p.innerHTML = '<b>Fix:</b> ' + esc(it.c.fix); rows[i].appendChild(p); }
      else if (it.s !== 'no' && fl) fl.remove();
    });
  }
  document.addEventListener('input', function (e) {
    var t = e.target, id = t.id;
    if (t.dataset.slot) { S.settings.slots[t.dataset.slot] = t.value; save(); var hl = document.getElementById('hookLines'); if (hl) hl.innerHTML = hookLines().map(hookLineHTML).join(''); return; }
    if (t.dataset.set) { S.settings[t.dataset.set] = t.value; save(); return; }
    if (t.dataset.prof) { S.profile[t.dataset.prof] = t.value; save(); return; }
    if (t.dataset.lnote) { var l = findBy(S.life, t.dataset.lnote); if (l) { l.note = t.value; save(); } return; }
    if (t.dataset.sv != null) { rx.edits[t.dataset.sv] = Object.assign(rx.edits[t.dataset.sv] || {}, { vo: t.value }); document.getElementById('rxChk').innerHTML = pfList(rxChecks()); return; }
    if (t.dataset.st != null) { rx.edits[t.dataset.st] = Object.assign(rx.edits[t.dataset.st] || {}, { tx: t.value }); document.getElementById('rxChk').innerHTML = pfList(rxChecks()); return; }
    if (t.dataset.per) { cf.per[t.dataset.per] = t.value; cfRefresh(); return; }
    switch (id) {
      case 'q_caption': cf.caption = t.value; cfRefresh(); break;
      case 'q_media': cf.mediaUrl = t.value; cfRefresh(); break;
      case 'q_title': cf.title = t.value; cfRefresh(); break;
      case 'q_notes': cf.notes = t.value; break;
      case 'q_dt': cf.dt = t.value; cfRefresh(); break;
      case 'rx_link': rx.link = t.value; break;
      case 'rx_views': rx.views = t.value; break;
      case 'rx_tr': rx.transcript = t.value; break;
      case 'rx_cap': rx.caption = t.value; break;
      case 'inv_q': invQ = t.value; document.getElementById('invRows').innerHTML = invRows(); break;
      case 'openIn': S.draft.opening = t.value; save(); document.getElementById('openOut').innerHTML = openingOut(t.value); break;
      case 'd_open': S.draft.opening = t.value; save(); document.getElementById('d_openOut').innerHTML = openingMini(t.value); document.getElementById('dOut').innerHTML = draftOut(); updateCritState(); break;
      case 'f_title': case 'f_views': case 'f_likes': case 'f_shares': case 'f_saves': case 'f_skip':
        form[id.slice(2)] = t.value; document.getElementById('numOut').innerHTML = numOut(); highlightBand(); break;
      case 's_title': sForm.title = t.value; break;
      case 's_views': sForm.views = t.value; document.getElementById('sOut').innerHTML = streakCheckOut(); break;
      case 's_med': S.settings.median = num(t.value); save(); document.getElementById('sOut').innerHTML = streakCheckOut(); break;
      case 'l_title': lForm.title = t.value; break;
      case 'l_views': case 'l_skip': lForm[id.slice(2)] = t.value; document.getElementById('lHint').innerHTML = lHint(); break;
      case 'st_median': S.settings.median = num(t.value); save(); document.getElementById('stOut').textContent = statText(); break;
      case 'st_nskip': S.settings.normalSkip = num(t.value); save(); break;
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'f_format') form.format = t.value;
    if (t.id === 'q_dt') { cf.dt = t.value; cfRefresh(); }
    if (t.id === 'rx_net') rx.net = t.value;
    if (t.id === 'cv_file' && t.files[0]) {
      var f = t.files[0]; if (previewURL) { try { URL.revokeObjectURL(previewURL); } catch (x) {} }
      previewURL = URL.createObjectURL(f); cf.videoName = f.name; cf.videoSize = f.size; cf.videoMeta = (f.size / 1048576).toFixed(1) + ' MB · stays on this device'; renderKeep();
    }
    if (t.id === 'rx_file' && t.files[0]) {
      var g = t.files[0]; if (rxPreview) { try { URL.revokeObjectURL(rxPreview); } catch (x) {} }
      rxPreview = URL.createObjectURL(g); rx.videoName = g.name; rx.videoMeta = (g.size / 1048576).toFixed(1) + ' MB · stays on this device'; renderKeep();
      var vv = document.createElement('video'); vv.preload = 'metadata'; vv.onloadedmetadata = function () { rx.videoMeta += ' · ' + Math.round(vv.duration) + ' s'; var m = document.querySelector('.vmeta small'); if (m) m.textContent = rx.videoMeta; }; vv.src = rxPreview;
    }
    if (t.id === 'st_lang') { S.prefs.lang = t.value; save(); toast('Saved. Screens are English only for now.'); }
    if (t.id === 'qimport' && t.files[0]) {
      var r2 = new FileReader();
      r2.onload = function () {
        try {
          var o = JSON.parse(r2.result), items = Array.isArray(o) ? o : o.items; if (!Array.isArray(items)) throw 0; var n = 0;
          items.forEach(function (it) { if (!it || !it.id) return; var q = findBy(S.queue, it.id); if (q) { q.metricool = Object.assign({}, q.metricool || {}, it.metricool || { status: it.status || '' }); if (it.approved != null) q.approved = !!it.approved; n++; } else if (it.caption && it.datetime) { S.queue.push({ id: it.id, caption: it.caption, mediaUrl: it.mediaUrl || '', datetime: it.datetime, network: it.network || 'instagram', trial: !!it.trial, notes: it.notes || '', approved: !!it.approved, createdAt: it.createdAt || new Date().toISOString(), metricool: it.metricool || { status: '' } }); n++; } });
          save(); toast(n + ' entries updated'); render();
        } catch (x) { toast('Not a valid queue file'); }
      };
      r2.readAsText(t.files[0]);
    }
    if (t.id === 'importFile' && t.files[0]) {
      var rd = new FileReader();
      rd.onload = function () { try { var o = JSON.parse(rd.result); if (!o || !o.settings) throw 0; localStorage.setItem(KEY, JSON.stringify(o)); load(); render(); toast('Imported'); } catch (x) { toast('Not a valid backup'); } };
      rd.readAsText(t.files[0]);
    }
  });

  /* ---------- boot ---------- */
  if (!location.hash) history.replaceState(null, '', '#home');
  loadData().then(function () { render(); });
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) navigator.serviceWorker.register('../sw.js').catch(function () {});
  window.RCApp = { state: function () { return S; }, data: function () { return DATA; } };
})();
