/* Reels Coach – vanilla JS, localStorage only. Method: The Viral Reels Playbook 2026 (Buzzfy Research). */
(function () {
  'use strict';
  var KEY = 'reelscoach.v1';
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
      plan: { start: null, done: {} }
    };
  }
  var S;
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw), d = defaults(); S = Object.assign(d, o);
        S.settings = Object.assign(d.settings, o.settings || {}); S.settings.slots = Object.assign(d.settings.slots, (o.settings || {}).slots || {});
        S.draft = Object.assign(defaults().draft, o.draft || {}); S.plan = Object.assign(defaults().plan, o.plan || {});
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
    return ['BEGIN:VEVENT', 'UID:' + uid() + '@reels-coach', 'DTSTAMP:' + icsDate(Date.now()), 'DTSTART:' + icsDate(startMs), 'DTEND:' + icsDate(startMs + 15 * 60000),
      'SUMMARY:' + icsEscape(title), 'DESCRIPTION:' + icsEscape(desc), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  }
  function icsFile(events) { return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reels Coach//EN'].concat(events, ['END:VCALENDAR']).join('\r\n'); }

  /* ---------- routing ---------- */
  var TABS = [
    { k: 'home', label: 'Today', ico: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
    { k: 'hooks', label: 'Hooks', ico: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>' },
    { k: 'check', label: 'Check', ico: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>' },
    { k: 'grow', label: 'Grow', ico: '<path d="M3 17 9 11l4 4 8-9"/><path d="M15 6h6v6"/>' },
    { k: 'learn', label: 'Learn', ico: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H20v15H6a2 2 0 0 0-2 2z"/><path d="M4 19.5V5.5M9 8h7"/>' }
  ];
  var SEGS = {
    check: [['num', 'Reel numbers'], ['draft', 'Draft score'], ['checklist', 'Checklist'], ['fix', 'Fix-it']],
    grow: [['streak', 'Hot streak'], ['life', 'Second life'], ['plan', '30 days']],
    learn: [['read', 'Playbook'], ['cases', 'Case files'], ['about', 'About']]
  };
  var route = { tab: 'home', seg: '' };
  function parseHash() {
    var h = (location.hash || '#home').replace(/^#\/?/, '').split('/');
    var tab = h[0] || 'home';
    if (tab === 'settings') { route = { tab: 'settings', seg: '' }; return; }
    if (!TABS.some(function (t) { return t.k === tab; })) tab = 'home';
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
    return { x: mult(r.views, S.settings.median), spl: spl };
  }
  function diagnose(r) {
    var st = reelStats(r), skip = r.skip, spl = st.spl, out = [], ns = S.settings.normalSkip;
    var skipBad = skip != null && (skip > 45 || (ns != null && skip > ns));
    var skipGood = skip != null && skip < 40;
    if (skipBad) out.push({ t: 'Fix the opening first', d: 'Skip rate is ' + skip + '%' + (skip > 45 ? ' (above 45%)' : ' (above your normal of ' + ns + '%)') + '. Rewrite the first line, open on the peak moment, and get words on screen in frame one.', link: '#hooks' });
    if (skipGood && spl != null && spl < 5) out.push({ t: 'Strong hook, weak payoff', d: 'Skip is good but shares are ' + spl.toFixed(1) + ' per 100 likes (under 5). Give people a reason to send it: more useful, more “this is so you”, or more surprising.', link: '#check/draft' });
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
    return '<nav class="segs" role="tablist">' + SEGS[tab].map(function (s) { return '<a href="#' + tab + '/' + s[0] + '" class="' + (route.seg === s[0] ? 'on' : '') + '" role="tab">' + s[1] + '</a>'; }).join('') + '</nav>';
  }
  function needMedian() {
    return S.settings.median ? '' : '<a class="notice" href="#settings">Set your <b>normal</b> (median views of your typical reel) so the app can tell you what counts as 3× and 5×. <span>Set it →</span></a>';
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
    } else if (!s.median) {
      focus = { t: 'Set your normal', d: 'Everything is measured against your own typical reel. Add its median views.', href: '#settings', cta: 'Settings' };
    } else if (!planStart) {
      focus = { t: 'Start the 30-day plan', d: 'Week 1 is about finding your winners. It takes one sitting.', href: '#grow/plan', cta: 'Start' };
    } else {
      var wk = RC.PLAN[week - 1], nt = null;
      wk.tasks.forEach(function (t, i) { if (!nt && !S.plan.done[wk.week + '-' + i]) nt = t; });
      focus = nt ? { t: 'Week ' + wk.week + ': ' + wk.name, d: esc(nt), href: '#grow/plan', cta: 'Open plan' } : { t: 'Week ' + wk.week + ' done', d: 'Keep going: post, score, repeat.', href: '#check/num', cta: 'Score a reel' };
    }
    return header('Hold them.<br><span class="y">Get sent.</span> Repeat.') +
      '<section class="hero"><div class="eyebrow dim">Today’s focus</div><h2>' + esc(focus.t) + '</h2><p>' + focus.d + '</p><a class="btn y" href="' + focus.href + '">' + esc(focus.cta) + '</a></section>' +
      needMedian() +
      '<div class="grid2">' +
        '<a class="tile" href="#hooks"><b>Hook Lab</b><span>Write an opening from the swipe-file families</span></a>' +
        '<a class="tile" href="#check/draft"><b>Draft score</b><span>Score an idea before you film</span></a>' +
        '<a class="tile" href="#check/num"><b>Reel numbers</b><span>Skip rate · shares · × normal</span></a>' +
        '<a class="tile" href="#check/checklist"><b>60-second check</b><span>Before you post</span></a>' +
      '</div>' +
      '<h3 class="sec">Status</h3><div class="card list">' +
        '<a class="row" href="#grow/streak"><span>Hot streaks active</span><b>' + active.length + '</b></a>' +
        '<div class="row"><span>Finished reels waiting <small>(keep 1–2 ready)</small></span><span class="stepper"><button data-act="wait" data-d="-1" aria-label="less">−</button><b>' + S.waiting + '</b><button data-act="wait" data-d="1" aria-label="more">+</button></span></div>' +
        '<a class="row" href="#grow/life"><span>Second-life reels in progress</span><b>' + lifeActive.length + '</b></a>' +
        '<a class="row" href="#grow/plan"><span>30-day plan</span><b>' + (planStart ? 'Day ' + Math.min(Math.max(day, 1), 30) + ' · ' + doneTasks + '/12' : 'Not started') + '</b></a>' +
        '<a class="row" href="#check/num"><span>Reels logged</span><b>' + S.reels.length + '</b></a>' +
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
  var form = { title: '', views: '', likes: '', shares: '', saves: '', skip: '', format: '' };
  function numOut() {
    var r = { views: num(form.views), likes: num(form.likes), shares: num(form.shares), saves: num(form.saves), skip: num(form.skip) };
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
    return header('Reel numbers', 'Three numbers per reel. Check them weekly.') + segBar('check') + needMedian() +
      '<div class="card"><div class="flds2">' +
        '<label class="fld wide"><span>Reel name</span><input id="f_title" type="text" value="' + esc(form.title) + '" placeholder="e.g. Launch-date mistake" autocomplete="off"></label>' +
        fld('views', 'Views') + fld('likes', 'Likes') + fld('shares', 'Shares') + fld('saves', 'Saves (opt.)') + fld('skip', 'Skip rate %') +
        '<label class="fld wide"><select id="f_format">' + fmts + '</select></label></div>' +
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
      return '<div class="reel card"><div class="reel-h"><b>' + esc(r.title || 'Untitled reel') + '</b><span class="pill ' + ml.cls + '">' + (st.x != null ? fmtX(st.x) : fmtN(r.views) + ' views') + '</span></div>' +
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
    return header('Draft score', 'Score an idea against the playbook before you film. The fix-first order follows where the effort pays most.') + segBar('check') +
      '<div class="card"><div class="eyebrow dim">Format <small>(breakout chance vs your own normal)</small></div><div class="chips wrap">' + fmtChips + '</div>' +
      (curF ? '<p class="fine"><b>' + curF.name + ':</b> ' + esc(curF.recipe) + '</p>' : '<p class="fine">Stories 1.20× → montages 0.75×. Pick the closest format.</p>') + '</div>' +
      '<div class="sticky-score card" id="dOut">' + draftOut() + '</div>' + rows +
      '<div class="btnrow"><button class="btn ghost" data-act="draftreset">Reset draft</button><a class="btn" href="#check/checklist">Next: 60-second check</a></div>';
  }

  /* ---------- CHECK: checklist + fix-it ---------- */
  function vChecklist() {
    var done = RC.CHECKLIST.filter(function (_, i) { return S.checklist[i]; }).length, n = RC.CHECKLIST.length, pct = Math.round(done / n * 100);
    return header('60-second check', 'Run it before every post.') + segBar('check') +
      '<div class="card score"><div class="ring" style="--p:' + pct + '"><b>' + done + '<small>/' + n + '</small></b></div><div><b>' + (done === n ? 'Ready to post.' : 'Tick each one honestly.') + '</b><p>' + S.checked + ' reels checked so far</p></div></div>' +
      '<div class="cl">' + RC.CHECKLIST.map(function (c, i) { return '<button class="cli' + (S.checklist[i] ? ' on' : '') + '" data-act="cl" data-i="' + i + '"><i></i><span><b>' + esc(c.t) + '</b><small>' + esc(c.d) + '</small></span></button>'; }).join('') + '</div>' +
      '<div class="btnrow"><button class="btn y" data-act="clposted"' + (done === n ? '' : ' disabled') + '>Posted — reset</button><button class="btn ghost" data-act="clreset">Reset</button></div>' +
      '<p class="fine">Re-post fixes as a Trial Reel with at least two real changes, so it counts as a new reel, not a repeat.</p>';
  }
  function vFix() {
    return header('When a reel stalls', 'Check in this order. Fix one thing. Post the new version.') + segBar('check') +
      '<div class="fix">' + RC.FIXIT.map(function (f, i) { return '<div class="card fixc"><div class="fixn">' + (i + 1) + '</div><div><b>' + esc(f.q) + '</b><p>' + esc(f.a) + '</p>' + (f.tool ? '<a href="' + f.tool + '">Open tool →</a>' : '') + '</div></div>'; }).join('') + '</div>' +
      '<div class="card"><b>What to do with the three numbers</b><ul class="plain"><li><b>Good skip, low shares</b> → strong hook, weak payoff. Give people a reason to send it.</li><li><b>High shares, weak skip</b> → great content, slow start. Re-cut the opening and post it again.</li><li><b>Both strong</b> → post a follow-up within 48 hours.</li></ul></div>' +
      '<a class="btn block" href="#check/num">Diagnose a reel with real numbers</a><p class="fine">Re-post fixes as a Trial Reel with at least two real changes, so it counts as a new reel, not a repeat.</p>';
  }

  /* ---------- GROW: hot streak ---------- */
  var sForm = { title: '', views: '' };
  function streakCheckOut() {
    var v = num(sForm.views), med = S.settings.median, x = mult(v, med);
    if (!med) return '<p class="fine">Enter your normal above (median views of a typical reel).</p>';
    if (v == null) return '<p class="fine">Breakout = at least 5× your normal (' + fmtN(med * 5) + '+ views). The 48-hour plan starts at 3× (' + fmtN(med * 3) + '+).</p>';
    var ml = multLabel(x);
    return '<div class="verdict ' + ml.cls + '"><b>' + fmtX(x) + '</b><span>' + (x >= 5 ? 'Breakout. Start the 48-hour protocol now.' : x >= 3 ? 'A signal (3×+). Start the 48-hour protocol and add it to your remake list.' : x >= 1 ? 'Not a hit yet. One quiet post changes nothing; keep going.' : 'Below your normal. A low number doesn’t prove a reel was bad.') + '</span></div>' +
      (x >= 3 ? '<button class="btn y block" data-act="startstreak">Start 48-hour plan</button>' : '');
  }
  function vStreak() {
    var med = S.settings.median, now = Date.now();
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
    var posts = st.posts || 0, cur = RC.STREAK_LIFT.filter(function (l) { return l[2] === posts; })[0], x = mult(st.views, S.settings.median);
    return '<div class="card streak' + (st.closed ? ' closed' : '') + '"><div class="reel-h"><b>' + esc(st.title) + '</b><span class="pill gold">' + (x ? fmtX(x) : fmtN(st.views) + ' views') + '</span></div>' +
      '<div class="reel-s">Hit logged ' + fmtDT(st.hitAt) + (st.closed ? ' · closed' : '') + '</div>' + (st.closed ? '' : steps +
      '<div class="row nb"><span>Posts since the hit' + (cur ? ' <small>(lift ' + cur[1].toFixed(2) + '×)</small>' : posts > 10 ? ' <small>(window over)</small>' : '') + '</span><span class="stepper"><button data-act="spost" data-id="' + st.id + '" data-d="-1">−</button><b>' + posts + '</b><button data-act="spost" data-id="' + st.id + '" data-d="1">+</button></span></div>') +
      '<div class="btnrow tight"><button class="btn sm ghost" data-act="sics" data-id="' + st.id + '">Reminders to calendar</button><button class="btn sm ghost" data-act="sclose" data-id="' + st.id + '">' + (st.closed ? 'Reopen' : 'Close') + '</button><button class="btn sm ghost" data-act="sdel" data-id="' + st.id + '">Delete</button></div></div>';
  }

  /* ---------- GROW: second life ---------- */
  var lForm = { title: '', views: '', skip: '' };
  function lifeOdds(l) {
    var x = mult(l.views, S.settings.median), out = [];
    if (x != null) out.push(x >= 5 ? ['5×+ breakout', 35] : x >= 2 ? ['2–5× normal', 15] : x >= 1 ? ['1–2× normal', 7] : null);
    if (l.skip != null) out.push(l.skip < 30 ? ['skip under 30%', 37] : l.skip < 40 ? ['skip 30–40%', 26] : l.skip < 50 ? ['skip 40–50%', 16] : null);
    return out.filter(Boolean);
  }
  function lHint() {
    var l = { views: num(lForm.views), skip: num(lForm.skip) }, x = mult(l.views, S.settings.median), parts = [];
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
    var stages = RC.LIFE_STAGES, idx = stages.map(function (s) { return s.k; }).indexOf(l.stage), x = mult(l.views, S.settings.median), odds = lifeOdds(l), now = Date.now();
    var stg = stages.map(function (s, i) { return '<button class="stg' + (i < idx ? ' past' : i === idx ? ' now' : '') + '" data-act="lstage" data-id="' + l.id + '" data-k="' + s.k + '"><i>' + (i + 1) + '</i>' + s.name + '</button>'; }).join('');
    var nCh = RC.REMAKE_CHANGES.filter(function (c) { return l.changes && l.changes[c.k]; }).length;
    var chg = RC.REMAKE_CHANGES.map(function (c) { return '<button class="cli sm' + (l.changes && l.changes[c.k] ? ' on' : '') + '" data-act="lchg" data-id="' + l.id + '" data-k="' + c.k + '"><i></i><span><b>' + esc(c.t) + '</b>' + (c.d ? '<small>' + esc(c.d) + '</small>' : '') + '</span></button>'; }).join('');
    var due = l.checkAt && l.stage === 'trial' && l.checkAt <= now;
    return '<div class="card life"><div class="reel-h"><b>' + esc(l.title) + '</b><span class="pill ' + (x && x >= 5 ? 'gold' : 'mute') + '">' + (x ? fmtX(x) : fmtN(l.views) + ' views') + '</span></div>' +
      '<div class="reel-s">' + fmtN(l.views) + ' views' + (l.skip != null ? ' · skip ' + l.skip + '%' : '') + (odds.length ? ' · odds ' + odds.map(function (o) { return o[1] + '%'; }).join(' / ') : '') + '</div>' +
      '<div class="stgs">' + stg + '</div>' +
      '<details data-keep="' + l.id + '"><summary>Remake: ' + nCh + ' of 4 changes' + (nCh < 2 ? ' <span class="pill warn">need at least 2</span>' : ' <span class="pill good">enough</span>') + '</summary><div class="cl compact">' + chg + '</div></details>' +
      (l.stage === 'trial' ? '<div class="trialbox' + (due ? ' due' : '') + '"><b>Trial Reel' + (l.checkAt ? ': check ' + fmtDT(l.checkAt) : '') + '</b><p class="fine">' + (due ? 'Time to check. Did it beat your usual reach' + (S.settings.median ? ' (' + fmtN(S.settings.median) + ' views)' : '') + '?' : 'Check after 48 hours; the playbook measured Trial Reels at least 48 hours old.') + '</p><div class="btnrow tight"><button class="btn sm y" data-act="lresult" data-id="' + l.id + '" data-v="won">Beat usual reach</button><button class="btn sm ghost" data-act="lresult" data-id="' + l.id + '" data-v="miss">Didn’t</button><button class="btn sm ghost" data-act="lics" data-id="' + l.id + '">Calendar reminder</button></div></div>' : '') +
      (l.result === 'miss' ? '<p class="fine">It didn’t beat your usual reach, and that cost you nothing with your audience. Try a different opening or cut and post another version.</p>' : '') +
      (l.stage === 'won' ? '<p class="fine"><b>It beat your usual reach.</b> Share it to your feed, then make one more version.</p>' : '') +
      '<label class="fld"><span>Notes</span><input type="text" data-lnote="' + l.id + '" value="' + esc(l.note || '') + '" placeholder="What did you change?" autocomplete="off"></label>' +
      '<div class="btnrow tight"><button class="btn sm ghost" data-act="ldel" data-id="' + l.id + '">Remove</button></div></div>';
  }

  /* ---------- GROW: 30-day plan ---------- */
  function vPlan() {
    var start = S.plan.start, now = Date.now(), day = start ? Math.floor((now - start) / 864e5) + 1 : null, week = day ? Math.max(1, Math.min(4, Math.ceil(day / 7))) : null;
    var done = Object.keys(S.plan.done).filter(function (k) { return S.plan.done[k]; }).length;
    var head = start ? '<div class="card score"><div class="ring" style="--p:' + Math.round(done / 12 * 100) + '"><b>' + done + '<small>/12</small></b></div><div><b>' + (day < 1 ? 'Starts ' + fmtD(start) : day <= 30 ? 'Day ' + day + ' of 30' : 'Day 30 passed') + '</b><p>Started ' + fmtD(start) + '</p></div></div>' :
      '<div class="card"><b>Four weeks to your first breakout</b><p class="fine">Pick a start date. Tick tasks as you go.</p><label class="fld"><span>Start date</span><input type="date" id="p_start" value="' + dateInput(new Date()) + '"></label><button class="btn y block" data-act="planstart">Start the plan</button></div>';
    var links = ['<a class="lnk" href="#check/num">Open reel numbers →</a>', '<a class="lnk" href="#hooks">Hook Lab →</a> · <a class="lnk" href="#grow/life">Second life →</a>', '<a class="lnk" href="#grow/streak">Hot streak →</a>', '<a class="lnk" href="#check/num">Rescore →</a>'];
    return header('30-day plan', 'Four weeks to your first breakout.') + segBar('grow') + head +
      RC.PLAN.map(function (w) {
        var cur = week === w.week, wd = w.tasks.filter(function (_, i) { return S.plan.done[w.week + '-' + i]; }).length;
        return '<div class="card week' + (cur ? ' cur' : '') + '"><div class="week-h"><span class="wk">Week ' + w.week + '</span><b>' + esc(w.name) + '</b><small>' + wd + '/3' + (cur ? ' · this week' : '') + '</small></div>' +
          '<div class="cl compact">' + w.tasks.map(function (t, i) { var k = w.week + '-' + i; return '<button class="cli sm' + (S.plan.done[k] ? ' on' : '') + '" data-act="ptask" data-k="' + k + '"><i></i><span><b>' + esc(t) + '</b></span></button>'; }).join('') + '</div>' + links[w.week - 1] + '</div>';
      }).join('') + (start ? '<div class="btnrow"><button class="btn ghost" data-act="planreset">Reset plan</button></div>' : '');
  }

  /* ---------- LEARN ---------- */
  function vRead() {
    return header('The playbook', 'Short takeaways per chapter, in our own words. “Hold them. Get sent. Repeat.”') + segBar('learn') +
      '<details class="card rules" open><summary>The whole book in ten rules</summary><ol>' + RC.RULES.map(function (r) { return '<li><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ol></details>' +
      RC.CHAPTERS.map(function (c) {
        return '<details class="card chap"><summary><span class="chn">' + c.n + '</span><span class="cht"><b>' + esc(c.title) + '</b><small><em>' + esc(c.big) + '</em> ' + esc(c.bigl) + '</small></span></summary><ul class="plain">' + c.pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' + (c.tool ? '<a class="btn sm" href="' + c.tool + '">Use it →</a>' : '') + '</details>';
      }).join('') +
      '<details class="card chap"><summary><span class="chn">11</span><span class="cht"><b>The swipe file</b><small><em>64</em> opening lines in 8 families</small></span></summary><ul class="plain">' + RC.FAMILIES.map(function (f) { return '<li><b>0' + f.id + ' ' + esc(f.name) + '</b> — ' + esc(f.best) + '</li>'; }).join('') + '</ul><a class="btn sm" href="#hooks">Open Hook Lab →</a><p class="fine">Hook Lab has fill-in templates inspired by each family. The original lines stay in the book.</p></details>' +
      '<details class="card chap"><summary><span class="chn">✓</span><span class="cht"><b>Toolkit</b><small>Scorecard, fix-it order, checklist, 30-day plan</small></span></summary><ul class="plain"><li><a class="lnk" href="#check/num">Reel numbers (the scorecard)</a></li><li><a class="lnk" href="#check/fix">Fix-it order</a></li><li><a class="lnk" href="#check/checklist">60-second check</a></li><li><a class="lnk" href="#grow/plan">30-day plan</a></li></ul></details>' + sourceNote();
  }
  function vCases() {
    return header('Case files', 'Eight breakouts that got 2,800× to 24,600× their creator’s normal views. Names withheld, numbers real (per the playbook).') + segBar('learn') +
      RC.CASES.map(function (c) {
        return '<div class="card case"><div class="eyebrow dim">Case ' + pad(c.n) + ' · ' + esc(c.kind) + '</div><h3>' + esc(c.t) + '</h3>' +
          '<div class="cstats"><div><b>' + c.f + '</b><small>followers</small></div><div><b>' + c.v + '</b><small>views</small></div><div><b>' + c.x + '</b><small>their normal</small></div><div><b>' + c.len + '</b><small>long</small></div></div>' +
          '<p><b>What happens.</b> ' + esc(c.what) + '</p><p><b>Why it worked.</b> ' + esc(c.why) + '</p><div class="steal"><small>STEAL THIS</small>' + esc(c.steal) + '</div>' +
          '<div class="fine">' + c.sh + ' shares per 100 likes' + (c.skip ? ' · ' + c.skip + ' skipped' : '') + '</div></div>';
      }).join('') +
      '<div class="card dark"><b>What the eight share</b><ul class="plain">' + RC.CASE_COMMON.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
  }
  function vAbout() {
    return header('About', '') + segBar('learn') +
      '<div class="card"><b>What this app is</b><p>A coach built on the method of <i>' + esc(RC.SOURCE) + '</i>: win the first three seconds, make something worth sending, and when it works, do it again.</p>' +
      '<p>The app only uses numbers the playbook reports, and it summarises them in its own words for personal use. It isn’t a copy of the book and isn’t affiliated with Buzzfy. For the full detail, use your own copy of the book.</p></div>' +
      '<div class="card"><b>Honest limits</b><p>The playbook describes patterns across real accounts, not guarantees. Where a group was small it says so (for example the “this is why / here’s how” result). Scores in this app are a checklist against those patterns, not a prediction of views.</p></div>' +
      '<div class="card"><b>How “breakout” is defined</b><p>A reel that gets at least 5× your normal, where normal is the middle (median) of your typical reel’s views over about the last two years. 3× is a signal; 5× is a breakout.</p></div>' +
      '<div class="card"><b>Your data</b><p>Everything stays in this browser (localStorage). No account, no server. Use Settings → Backup to export it.</p></div>' + sourceNote();
  }

  /* ---------- SETTINGS ---------- */
  function sfld(k, l) { return '<label class="fld"><span>' + l + '</span><input type="text" data-set="' + k + '" value="' + esc(S.settings[k] || '') + '" autocomplete="off"></label>'; }
  function statText() { var m = S.settings.median; return m ? 'Signal 3× = ' + fmtN(m * 3) + ' views · Breakout 5× = ' + fmtN(m * 5) + ' views' : ''; }
  function vSettings() {
    var s = S.settings;
    var pre = Object.keys(RC.PRESETS).map(function (k) { return '<button class="chip' + (s.preset === k ? ' on' : '') + '" data-act="preset" data-v="' + k + '">' + RC.PRESETS[k].label + '</button>'; }).join('');
    return '<header class="top"><div><div class="eyebrow">Settings</div><h1>Your account</h1></div><a class="gear" href="#home" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></a></header>' +
      '<div class="card"><b>Brand preset</b><p class="fine">Switch accounts. Choosing a preset replaces the brand fields and hook blanks (your numbers and logged reels stay).</p><div class="chips wrap">' + pre + '</div></div>' +
      '<div class="card"><b>Your normal</b><p class="fine">Median views of your typical reel over roughly the last two years, and your typical skip rate (check your last 20 reels).</p><div class="flds2">' +
        '<label class="fld"><span>Normal (median views)</span><input id="st_median" inputmode="numeric" type="text" value="' + (s.median || '') + '" placeholder="e.g. 800"></label>' +
        '<label class="fld"><span>Typical skip rate %</span><input id="st_nskip" inputmode="decimal" type="text" value="' + (s.normalSkip == null ? '' : s.normalSkip) + '" placeholder="e.g. 57"></label></div>' +
        '<p class="fine" id="stOut">' + statText() + '</p></div>' +
      '<div class="card"><b>Brand</b><div class="flds">' + sfld('brand', 'Brand name') + sfld('handle', 'Instagram handle') + sfld('site', 'Website') + sfld('tagline', 'Tagline') + sfld('niche', 'Niche / what you do') + '</div></div>' +
      '<div class="card"><b>Hook blanks</b><p class="fine">These feed Hook Lab. Change them per topic.</p><div class="flds">' + RC.SLOTS.map(function (f) { return '<label class="fld"><span>' + esc(f.label) + '</span><input type="text" data-slot="' + f.k + '" value="' + esc(s.slots[f.k] || '') + '" placeholder="' + esc(f.hint) + '"></label>'; }).join('') + '</div></div>' +
      '<div class="card"><b>Backup</b><p class="fine">Data lives only on this device. Export a copy now and then.</p><div class="btnrow"><button class="btn" data-act="export">Export JSON</button><label class="btn ghost file">Import<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<button class="btn danger block" data-act="wipe">Erase all data on this device</button></div>' + sourceNote();
  }

  /* ---------- render ---------- */
  function render() {
    parseHash();
    var html;
    switch (route.tab) {
      case 'home': html = vHome(); break;
      case 'hooks': html = vHooks(); break;
      case 'check': html = route.seg === 'draft' ? vDraft() : route.seg === 'checklist' ? vChecklist() : route.seg === 'fix' ? vFix() : vNum(); break;
      case 'grow': html = route.seg === 'life' ? vLife() : route.seg === 'plan' ? vPlan() : vStreak(); break;
      case 'learn': html = route.seg === 'cases' ? vCases() : route.seg === 'about' ? vAbout() : vRead(); break;
      case 'settings': html = vSettings(); break;
      default: html = vHome();
    }
    $app.innerHTML = '<main class="page">' + html + (saveFail ? '<p class="fine warnbox">Couldn’t save to this browser (private mode?). Your changes may be lost.</p>' : '') + '</main>';
    document.getElementById('tabs').innerHTML = TABS.map(function (t) {
      return '<a href="#' + t.k + '" class="' + (route.tab === t.k ? 'on' : '') + '" aria-label="' + t.label + '"><svg viewBox="0 0 24 24">' + t.ico + '</svg><span>' + t.label + '</span></a>';
    }).join('');
    document.title = 'Reels Coach';
    window.scrollTo(0, 0);
    highlightBand();
  }
  function renderKeep() {
    var y = window.scrollY, open = [], chips = $('.chips'), sl = chips ? chips.scrollLeft : 0;
    document.querySelectorAll('details').forEach(function (d, i) { if (d.open) open.push(i); });
    render(); window.scrollTo(0, y);
    var all = document.querySelectorAll('details'); all.forEach(function (d, i) { d.open = open.indexOf(i) !== -1 || (open.length === 0 && d.hasAttribute('open') && false); });
    var c2 = $('.chips'); if (c2) c2.scrollLeft = sl;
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
  var emptyForm = function () { return { title: '', views: '', likes: '', shares: '', saves: '', skip: '', format: '' }; };

  var actions = {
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
      S.reels.push({ id: uid(), title: form.title.trim(), views: v, likes: num(form.likes), shares: num(form.shares), saves: num(form.saves), skip: num(form.skip), format: form.format, ts: Date.now() });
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
      RC.STREAK_STEPS.filter(function (p) { return p.due; }).forEach(function (p) { ev = ev.concat(icsEvent('Reel follow-up due in 2h: ' + st.title, st.hitAt + (p.due - 2) * 36e5, p.t + '. Hot streak plan, Reels Coach.')); });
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
    export: function () { download('reels-coach-backup.json', 'application/json', JSON.stringify(S, null, 2)); },
    wipe: function () { if (confirm('Erase all Reels Coach data on this device?')) { localStorage.removeItem(KEY); load(); render(); toast('Erased'); } }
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
    if (t.dataset.lnote) { var l = findBy(S.life, t.dataset.lnote); if (l) { l.note = t.value; save(); } return; }
    switch (id) {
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
    if (t.id === 'importFile' && t.files[0]) {
      var rd = new FileReader();
      rd.onload = function () { try { var o = JSON.parse(rd.result); if (!o || !o.settings) throw 0; localStorage.setItem(KEY, JSON.stringify(o)); load(); render(); toast('Imported'); } catch (x) { toast('Not a valid backup'); } };
      rd.readAsText(t.files[0]);
    }
  });

  /* ---------- boot ---------- */
  if (!location.hash) history.replaceState(null, '', '#home');
  render();
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
  window.RCApp = { state: function () { return S; } };
})();
