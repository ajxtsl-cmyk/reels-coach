// Home, Planner, Queue, Insights, More, and sign-in screens.
import * as C from './core.js';
import { S, RULES, NETWORKS } from './core.js';
import { t, esc, num, pct, times, when, dayKey, localInput, toast, sheet, showError, busy } from './ui.js';
import { A, R } from './registry.js';
import { render, rerender } from './main.js';

const NET = n => RULES[n]?.name || n;
const netChip = n => `<span class="net net-${n}">${esc(NET(n))}</span>`;
export const STATUS = () => ({ draft: t('st.draft', 'Draft'), needs_approval: t('st.needs', 'Needs approval'), approved: t('st.approved', 'Scheduled'), publishing: t('st.publishing', 'Posting…'),
  posted: t('st.posted', 'Posted'), failed: t('st.failed', 'Failed'), needs_reconnect: t('st.reconnect', 'Needs reconnect'), held: t('st.held', 'On hold'), skipped: t('st.skipped', 'Skipped') });
export const statusPill = p => `<span class="st st-${p.status}">${esc(STATUS()[p.status] || p.status)}${p.dry_run ? ' · ' + esc(t('st.sim', 'simulated')) : ''}</span>`;
export const titleOf = p => (p.title || (p.caption || '').split('\n')[0] || t('post.untitled', 'Untitled post')).slice(0, 90);
const INS = () => ({ followUp: [t('ins.follow', 'Follow up within 48 hours'), t('ins.followWhy', 'Far above your usual views, viewers stayed and shared. Post a part 2 while it is hot.')],
  remake: [t('ins.remake', 'Add to the remake list'), t('ins.remakeWhy', 'It beat your usual views or kept viewers. Make a new version for people who have not seen it.')],
  recut: [t('ins.recut', 'Re-cut the opening'), t('ins.recutWhy', 'People share it but many skip early. A stronger first line can lift it.')],
  keep: [t('ins.keep', 'Keep posting'), t('ins.keepWhy', 'Nothing unusual yet. Keep a steady rhythm.')] });

// ---------------- sign in ----------------
let authMode = 'in';
R.login = () => `<section class="auth"><div class="logo big"><span class="dot"></span>Antzy</div>
  <p class="muted">${esc(t('auth.tag', 'Post once to Instagram, Facebook, TikTok and YouTube. You approve everything.'))}</p>
  <div class="seg">${[['in', t('auth.in', 'Sign in')], ['up', t('auth.up', 'Create account')], ['forgot', t('auth.forgot', 'Forgot password')]].map(([k, l]) => `<button class="${authMode === k ? 'on' : ''}" data-act="authMode" data-v="${k}">${esc(l)}</button>`).join('')}</div>
  <form class="card form" id="authForm" onsubmit="return false">
    <label>${esc(t('auth.email', 'Email'))}<input type="email" name="email" autocomplete="email" required></label>
    ${authMode !== 'forgot' ? `<label>${esc(t('auth.pw', 'Password'))}<input type="password" name="pw" minlength="8" autocomplete="${authMode === 'up' ? 'new-password' : 'current-password'}" required></label>` : ''}
    ${authMode === 'up' ? `<label>${esc(t('auth.brand', 'Brand name'))}<input name="brand" placeholder="${esc(t('auth.brandPh', 'e.g. Kedai Kek Ana'))}" required></label><p class="small muted">${esc(t('auth.oneBrand', 'One brand per account. Free trial, no card needed.'))}</p><p class="small muted agree">${t('auth.agree', 'By creating an account you agree to the {terms} and the {privacy}.', { terms: `<a href="terms/">${esc(t('legal.terms', 'Terms of Service'))}</a>`, privacy: `<a href="privacy/">${esc(t('legal.privacy', 'Privacy Policy'))}</a>` })}</p>` : ''}
    <button class="btn primary big" data-act="authGo">${esc(authMode === 'in' ? t('auth.in', 'Sign in') : authMode === 'up' ? t('auth.up', 'Create account') : t('auth.sendLink', 'Send reset link'))}</button>
  </form>
  <button class="btn ghost" data-act="demo">${esc(t('auth.demo', 'Look around with sample data'))}</button>
  <p class="small muted center">${esc(t('auth.privacy', 'Your videos are private to your account and deleted 30 days after they are posted.'))}</p></section>`;
A.authMode = el => { authMode = el.dataset.v; render(); };
A.authGo = async el => {
  const f = document.getElementById('authForm'), email = f.email.value.trim(), pw = f.pw?.value, brand = f.brand?.value.trim();
  if (!f.reportValidity()) return;
  busy(el, true);
  try {
    if (authMode === 'in') { await C.signIn(email, pw); location.hash = '#home'; }
    else if (authMode === 'up') { const r = await C.signUp(email, pw, brand); if (r === 'in') location.hash = '#home'; else sheet(`<p>${esc(t('auth.checkMail', 'Check your email and open the link to finish. Then sign in here.'))}</p>`); }
    else { await C.resetPassword(email); sheet(`<p>${esc(t('auth.resetSent', 'If that email has an account, a reset link is on its way.'))}</p>`); }
  } finally { busy(el, false); }
};
A.demo = () => { C.startDemo(); location.hash = '#home'; };
R.reset = () => `<section class="auth"><div class="logo big"><span class="dot"></span>Antzy</div><form class="card form" id="resetForm" onsubmit="return false">
  <label>${esc(t('auth.newPw', 'New password'))}<input type="password" name="pw" minlength="8" autocomplete="new-password" required></label>
  <button class="btn primary big" data-act="resetGo">${esc(t('auth.savePw', 'Save password'))}</button></form></section>`;
A.resetGo = async el => { const f = document.getElementById('resetForm'); if (!f.reportValidity()) return; busy(el, true); try { await C.setPassword(f.pw.value); toast(t('auth.pwSaved', 'Password saved')); location.hash = '#home'; } finally { busy(el, false); } };

// ---------------- notifications banner ----------------
function banner() {
  const n = S.notes[0]; if (!n) return '';
  const [label, href] = noteAction(n);
  return `<div class="banner ${n.kind === 'failed' || n.kind === 'reconnect' ? 'bad' : ''}"><p>${esc(noteMsg(n))}</p><div class="row">${label ? `<a class="btn small primary" href="${href}" data-act="noteGo" data-id="${n.id}">${esc(label)}</a>` : ''}<button class="btn small ghost" data-act="noteDone" data-id="${n.id}">${esc(t('btn.dismiss', 'Dismiss'))}</button></div></div>`;
}
function noteMsg(n) {
  const [k, v] = String(n.action || '').split(':'), p = n.ref && S.posts.find(x => x.id === n.ref), net = NET(v && RULES[v] ? v : p?.network || '');
  if (n.kind === 'demo') return t('nt.demo', 'This is sample data. Create an account to connect your own networks.');
  if (n.kind === 'connect') return t('nt.connect', 'Your {n} post is waiting: connect {n} and approve it again.', { n: net });
  if (n.kind === 'reconnect') return t('nt.reconnect', '{n} logged Antzy out. Reconnect to send your post.', { n: net });
  if (n.kind === 'limit') return t('nt.limit', '{n} posting limit reached. Approve the post again later.', { n: net });
  if (n.kind === 'trial') return t('nt.trial', 'Instagram does not allow trial reels on this account yet. Post it as a normal reel instead?');
  if (n.kind === 'billing') return t('nt.billing', 'Your payment did not go through. Update your card to keep posting.');
  return n.message;
}
function noteAction(n) {
  const [k, v] = String(n.action || '').split(':');
  if (k === 'connect' || k === 'reconnect') return [k === 'connect' ? t('btn.connect', 'Connect') : t('btn.reconnect', 'Reconnect'), '#more/connections'];
  if (k === 'retry' || k === 'edit') return [t('btn.open', 'Open'), '#queue/all'];
  if (k === 'billing') return [t('btn.billing', 'Update payment'), '#more/billing'];
  if (k === 'signup') return [t('auth.up', 'Create account'), '#login'];
  return ['', ''];
}
A.noteGo = async el => { const id = el.dataset.id; await C.markRead(id); if (el.getAttribute('href') === '#login') { C.signOut(); authMode = 'up'; } location.hash = el.getAttribute('href'); };
A.noteDone = async el => { await C.markRead(el.dataset.id); rerender(); };

// ---------------- Home ----------------
R.home = () => {
  const rows = C.analysed(), h = C.headline(rows), th = C.th(), brand = S.brand || {};
  const connected = S.conns.filter(c => c.status === 'connected');
  const initials = (brand.name || 'A').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const next = doNext(rows);
  const remakes = rows.filter(r => r.ins === 'remake' || r.ins === 'followUp').slice(0, 3);
  return `${banner()}
  <label class="btn primary huge filebtn" id="uploadBtn">${esc(t('home.upload', 'Upload a video'))}<input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*" data-bind="homeFile" hidden></label>
  <p class="small muted under">${esc(t('home.uploadSub', 'Antzy drafts the caption and picks a time. You approve.'))}</p>
  <div class="card acct"><div class="avatar" aria-hidden="true">${esc(initials)}</div><div class="grow"><b>${esc(brand.handle || brand.name || '')}</b>
    <div class="small muted">${connected.length ? esc(connected.map(c => NET(c.network) + (c.mode === 'sandbox' ? ' (' + t('conn.sandboxShort', 'sandbox') + ')' : '')).join(', ')) + ' · ' + esc(t('home.connected', 'connected')) : `<a href="#more/connections">${esc(t('home.connectOne', 'Connect a network (one tap)'))}</a>`}</div></div>
    <button class="btn outline small" data-act="toggleAuto" aria-pressed="${S.settings?.auto_post !== false}">${esc(t('home.auto', 'Auto-post'))}: ${esc(S.settings?.auto_post !== false ? t('home.on', 'On') : t('home.paused', 'Paused'))}</button></div>
  <div class="nums">
    ${numCard(h.breakouts, t('num.breakouts', 'Breakouts this month'), t('num.breakoutsMean', 'Posts at {x}× your usual views or more.', { x: th.breakoutTimes }), h.breakouts ? t('num.breakoutsDo', 'Follow them up') : t('num.breakoutsDo0', 'Test a new opening'), h.breakouts ? '#insights' : '#more/coach')}
    ${numCard(h.skip == null ? '–' : h.skip + '%', t('num.skip', 'Average skip rate'), h.skip == null ? t('num.skipNone', 'Not reported yet for your posts.') : t('num.skipMean', 'Viewers who swipe away in the first seconds. Under 40% is good.'), h.skip != null && h.skip >= 40 ? t('num.skipDo', 'Fix the first line') : t('num.skipDo0', 'Keep the hook short'), '#more/coach')}
    ${numCard(h.sp100 == null ? '–' : h.sp100, t('num.shares', 'Shares per 100 likes'), t('num.sharesMean', 'Above 8 means people pass it on.'), h.sp100 != null && h.sp100 >= 8 ? t('num.sharesDo', 'Make more like it') : t('num.sharesDo0', 'Ask viewers to send it'), '#insights')}
  </div>
  ${h.simulated ? `<p class="small muted">${esc(t('home.simNote', 'Numbers marked sample or simulated are not from a real network.'))}</p>` : ''}
  <div class="card dark"><div class="eyebrow">${esc(t('home.next', 'Do this next'))}</div><div class="h2">${esc(next.title)}</div><p>${esc(next.text)}</p><a class="btn light" href="${next.href}">${esc(next.btn)}</a></div>
  <div class="card"><div class="row between"><b>${esc(t('home.remakes', 'Remake list'))}</b><a class="small" href="#insights">${esc(t('btn.all', 'See all'))}</a></div>
    ${remakes.length ? remakes.map(r => `<div class="row between li"><span>${esc(titleOf(r))}</span><b class="good">${times(r.times)}</b></div>`).join('') : `<p class="small muted">${esc(t('home.remakesNone', 'Posts that beat your usual views show up here.'))}</p>`}
    <p class="small muted">${esc(t('home.remakesHow', 'Posts at {x}× your usual views or more are remade and tested on people who don\'t follow you yet.', { x: th.remakeTimes }))}</p></div>
  <a class="card linkcard" href="#more/top5"><b>${esc(t('home.top5', 'Top 5 this week'))}</b><span class="small muted">${esc(t('home.top5Sub', 'What is getting views right now, and how to make your own version.'))}</span></a>`;
};
function numCard(v, label, mean, act, href) {
  return `<div class="num"><div class="big">${esc(v)}</div><div class="small muted">${esc(label)}</div><div class="tiny">${esc(mean)}</div><a class="tiny act" href="${href}">${esc(act)} →</a></div>`;
}
function doNext(rows) {
  const bad = S.posts.filter(p => ['failed', 'needs_reconnect', 'held'].includes(p.status));
  if (bad.length) return { title: t('next.bad', '{n} post(s) need your attention.', { n: bad.length }), text: bad[0].last_error || '', btn: t('next.badBtn', 'Fix it'), href: '#queue/problems' };
  const waiting = S.posts.filter(p => p.status === 'needs_approval');
  if (waiting.length) return { title: t('next.approve', '{n} post(s) are waiting for your approval.', { n: waiting.length }), text: t('next.approveTxt', 'Nothing goes out until you approve it.'), btn: t('next.approveBtn', 'Review the queue'), href: '#queue' };
  const hot = rows.find(r => r.ins === 'followUp' && Date.now() - r.postedAt < 72 * 3600e3);
  if (hot) return { title: t('next.hot', '“{title}” hit {x} your usual views.', { title: titleOf(hot), x: times(hot.times) }), text: t('next.hotTxt', 'Post a sequel within 48 hours.'), btn: t('next.hotBtn', 'Make part 2'), href: '#new?followup=' + hot.id };
  const recut = rows.find(r => r.ins === 'recut');
  if (recut) return { title: t('next.recut', '“{title}” is shared but skipped early.', { title: titleOf(recut) }), text: t('next.recutTxt', 'Try a stronger first line and post it again.'), btn: t('next.recutBtn', 'Check the opening'), href: '#more/coach?line=' + encodeURIComponent(titleOf(recut)) };
  if (!S.conns.length) return { title: t('next.connect', 'Connect your first network.'), text: t('next.connectTxt', 'One tap. You can upload and plan before you connect.'), btn: t('btn.connect', 'Connect'), href: '#more/connections' };
  const upcoming = S.posts.filter(p => p.status === 'approved' && Date.parse(p.scheduled_at) > Date.now());
  if (!upcoming.length) return { title: t('next.empty', 'Nothing is scheduled.'), text: t('next.emptyTxt', 'Upload a video and Antzy fills the next good slot.'), btn: t('home.upload', 'Upload a video'), href: '#new' };
  return { title: t('next.onTrack', 'You are on track: {n} post(s) scheduled.', { n: upcoming.length }), text: t('next.onTrackTxt', 'Plan the next one from your video kit.'), btn: t('next.kit', 'Open video kit'), href: '#more/kit' };
}
A.toggleAuto = async () => { await C.saveSettings({ auto_post: S.settings?.auto_post === false }); toast(S.settings.auto_post ? t('home.autoOn', 'Auto-post is on. Approved posts go out on time.') : t('home.autoOff', 'Auto-post paused. Approved posts wait until you turn it on.')); rerender(); };
A['bind:lang'] = async el => { await C.setLang(el.value); render(true); };

// ---------------- Planner ----------------
let plan = { view: 'week', start: null };
const startOfWeek = d => { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
R.planner = () => {
  if (!plan.start) plan.start = startOfWeek(new Date());
  const days = [], n = plan.view === 'week' ? 7 : 35, s = plan.view === 'week' ? plan.start : startOfWeek(new Date(plan.start.getFullYear(), plan.start.getMonth(), 1));
  for (let i = 0; i < n; i++) { const d = new Date(s); d.setDate(s.getDate() + i); days.push(d); }
  const vis = S.posts.filter(p => p.scheduled_at && p.status !== 'skipped');
  const byDay = {}; vis.forEach(p => (byDay[dayKey(p.scheduled_at)] = byDay[dayKey(p.scheduled_at)] || []).push(p));
  const today = dayKey(new Date()), sel = plan.sel || today;
  const list = (byDay[sel] || []).sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
  const groups = group(list);
  const slot = C.suggestedSlot();
  const kitRows = unplannedKitRows();
  return `<div class="h1">${esc(t('tab.planner', 'Planner'))}</div><p class="muted">${esc(t('plan.sub', 'One calendar for every network.'))}</p>
  <div class="row between"><div class="seg sm">${[['week', t('plan.week', 'Week')], ['month', t('plan.month', 'Month')]].map(([k, l]) => `<button class="${plan.view === k ? 'on' : ''}" data-act="planView" data-v="${k}">${esc(l)}</button>`).join('')}</div>
  <div class="row"><button class="btn small ghost" data-act="planMove" data-v="-1" aria-label="${esc(t('plan.prev', 'Previous'))}">‹</button><button class="btn small ghost" data-act="planToday">${esc(t('plan.today', 'Today'))}</button><button class="btn small ghost" data-act="planMove" data-v="1" aria-label="${esc(t('plan.next', 'Next'))}">›</button></div></div>
  <div class="cal ${plan.view}">${days.map(d => { const k = dayKey(d), c = (byDay[k] || []).length; return `<button class="day${k === sel ? ' sel' : ''}${k === today ? ' today' : ''}" data-act="planSel" data-v="${k}" data-drop="${k}"><span class="dn">${esc(d.toLocaleDateString(S.lang === 'zh' ? 'zh-CN' : S.lang === 'ms' ? 'ms-MY' : 'en-MY', { weekday: 'short' }))}</span><span class="dd">${d.getDate()}</span><span class="dc">${c ? c : ''}</span></button>`; }).join('')}</div>
  <div class="h3">${esc(new Date(sel).toLocaleDateString(S.lang === 'zh' ? 'zh-CN' : S.lang === 'ms' ? 'ms-MY' : 'en-MY', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
  ${groups.length ? groups.map(g => postCard(g, true)).join('') : `<p class="muted small">${esc(t('plan.empty', 'Nothing on this day.'))}</p>`}
  <div class="banner soft"><b>${esc(t('plan.best', 'Best slot this week'))}:</b> ${esc(when(slot.at.toISOString(), { weekday: 'long', hour: 'numeric', minute: '2-digit' }))} · ${esc(slot.fromHistory ? t('plan.bestFrom', 'from your own reach history') : t('plan.bestDefault', 'a common evening slot until you have 8 posts with numbers'))}</div>
  <a class="btn primary" href="#new">${esc(t('plan.new', 'New post'))}</a>
  ${kitRows.length ? `<div class="card"><b>${esc(t('plan.kitRows', 'From your video kit'))}</b><p class="small muted">${esc(t('plan.kitHow', 'Drag a row onto a day, or tap Put on a date.'))}</p>${kitRows.slice(0, 6).map(k => `<div class="li kitrow" draggable="true" data-kit="${esc(JSON.stringify(k))}"><span><b>${esc(k.n)}</b> ${esc(k.hook)} · ${esc(k.content)} · ${esc(k.cta)} <span class="small muted">${esc(k.kit)}</span></span><button class="btn small outline" data-act="kitToDate" data-kit="${esc(JSON.stringify(k))}">${esc(t('plan.put', 'Put on a date'))}</button></div>`).join('')}</div>` : ''}`;
};
function unplannedKitRows() {
  const planned = new Set(S.posts.filter(p => p.kit_row).map(p => p.kit_row.kit + p.kit_row.n));
  const rows = [];
  S.kits.forEach(k => (k.data?.combos || []).forEach(c => { if (!planned.has(k.name + c.n)) rows.push({ kit: k.name, n: c.n, hook: c.hook, content: c.content, cta: c.cta, aud: c.aud }); }));
  return rows;
}
A.planView = el => { plan.view = el.dataset.v; rerender(); };
A.planMove = el => { const d = new Date(plan.start); if (plan.view === 'week') d.setDate(d.getDate() + 7 * +el.dataset.v); else d.setMonth(d.getMonth() + +el.dataset.v); plan.start = plan.view === 'week' ? startOfWeek(d) : d; rerender(); };
A.planToday = () => { plan.start = startOfWeek(new Date()); plan.sel = dayKey(new Date()); rerender(); };
A.planSel = el => { plan.sel = el.dataset.v; rerender(); };
A.kitToDate = el => {
  const k = JSON.parse(el.dataset.kit), slot = C.suggestedSlot().at;
  sheet(`<label>${esc(t('plan.when', 'Date and time'))}<input type="datetime-local" id="kitWhen" value="${localInput(slot)}"></label>`, [{ label: t('plan.put', 'Put on a date'), primary: true, act: async w => { await kitPlace(k, new Date(w.querySelector('#kitWhen').value)); } }], { title: `${k.n} · ${k.hook} ${k.content} ${k.cta}` });
};
export async function kitPlace(k, at) {
  const kit = S.kits.find(x => x.name === k.kit)?.data || {};
  const hook = (kit.hooks || []).find(h => h.code === k.hook), cta = (kit.ctas || []).find(c => c.code === k.cta), content = (kit.content || []).find(c => c.code === k.content);
  const nets = C.lastDefaults().networks;
  const caption = [hook?.local, content ? content.title : '', cta?.local].filter(Boolean).join('\n');
  await C.createPosts((nets.length ? nets : ['instagram']).map(n => ({ network: n, caption, title: hook?.en || k.n, scheduled_at: at.toISOString(), status: 'draft', kit_row: k, options: n === 'tiktok' ? { privacy: '', disableComment: true, disableDuet: true, disableStitch: true } : {} })));
  toast(t('plan.placed', 'Added as a draft. Attach the video when it is ready.')); plan.sel = dayKey(at); rerender();
}
A.__after.push(r => {
  if (r.tab !== 'planner') return;
  document.querySelectorAll('.kitrow').forEach(el => el.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', el.dataset.kit)));
  document.querySelectorAll('[data-drop]').forEach(el => {
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', async e => {
      e.preventDefault(); el.classList.remove('over');
      const raw = e.dataTransfer.getData('text/plain'); if (!raw) return;
      try {
        const slot = C.suggestedSlot().at, d = new Date(el.dataset.drop + 'T00:00'); d.setHours(slot.getHours(), 0, 0, 0);
        if (raw.startsWith('post:')) await movePost(raw.slice(5), d); else await kitPlace(JSON.parse(raw), d);
      } catch (err) { showError(err); }
    });
  });
  document.querySelectorAll('[data-dragpost]').forEach(el => el.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', 'post:' + el.dataset.dragpost)));
});
async function movePost(groupId, d) {
  const ps = S.posts.filter(p => p.group_id === groupId && !['posted', 'publishing', 'skipped'].includes(p.status));
  for (const p of ps) { const wasApproved = p.status === 'approved'; await C.updatePost(p.id, { scheduled_at: d.toISOString(), post_now: false }); if (wasApproved) await C.updatePost(p.id, { status: 'approved' }); }
  toast(t('plan.moved', 'Moved to {d}', { d: when(d.toISOString()) })); plan.sel = dayKey(d); rerender();
}
A.reschedule = el => {
  const g = el.dataset.group, p = S.posts.find(x => x.group_id === g);
  sheet(`<label>${esc(t('plan.when', 'Date and time'))}<input type="datetime-local" id="rsWhen" value="${localInput(p.scheduled_at || C.suggestedSlot().at)}"></label>`, [{ label: t('plan.move', 'Move'), primary: true, act: async w => movePost(g, new Date(w.querySelector('#rsWhen').value)) }], { title: t('plan.reschedule', 'Reschedule') });
};

// ---------------- Queue ----------------
export function group(posts) {
  const m = new Map(); posts.forEach(p => { const k = p.group_id || p.id; if (!m.has(k)) m.set(k, []); m.get(k).push(p); });
  return [...m.values()];
}
export function postCard(g, compact) {
  const p0 = g[0], editable = g.some(p => !['posted', 'publishing', 'skipped'].includes(p.status));
  const need = g.filter(p => p.status === 'needs_approval' || p.status === 'draft');
  return `<div class="card post" ${editable ? `draggable="true" data-dragpost="${esc(p0.group_id)}"` : ''}>
   <div class="row between"><span class="small muted b">${esc(p0.post_now && !p0.posted_at ? t('q.now', 'As soon as approved') : when(p0.posted_at || p0.scheduled_at))}</span>${p0.kit_row ? `<span class="tag">${esc(p0.kit_row.hook + ' ' + p0.kit_row.content + ' ' + p0.kit_row.cta)}</span>` : ''}</div>
   <div class="b">${esc(titleOf(p0))}</div>
   ${g.map(p => `<div class="netline"><span>${netChip(p.network)}</span>${statusPill(p)}
     ${p.last_error && ['failed', 'held', 'needs_reconnect', 'approved'].includes(p.status) ? `<div class="tiny bad">${esc(p.last_error)}</div>` : ''}
     <div class="acts">${actionsFor(p)}</div></div>`).join('')}
   ${!compact || need.length ? `<div class="row">${need.length ? `<button class="btn primary grow" data-act="approveGroup" data-group="${esc(p0.group_id)}">${esc(need.length > 1 ? t('q.approveAll', 'Approve all {n}', { n: need.length }) : t('q.approve', 'Approve'))}</button>` : ''}
     ${editable ? `<a class="btn outline" href="#new/edit/${esc(p0.group_id)}">${esc(t('q.edit', 'Edit'))}</a><button class="btn ghost" data-act="reschedule" data-group="${esc(p0.group_id)}">${esc(t('plan.reschedule', 'Reschedule'))}</button>` : ''}</div>` : ''}
  </div>`;
}
function actionsFor(p) {
  const b = (act, label, cls = 'ghost') => `<button class="btn tiny ${cls}" data-act="${act}" data-id="${p.id}">${esc(label)}</button>`;
  if (p.status === 'posted') return p.network_url ? `<a class="btn tiny ghost" href="${esc(p.network_url)}" target="_blank" rel="noopener">${esc(t('q.view', 'View'))}</a>` : '';
  if (p.status === 'needs_reconnect') return `<a class="btn tiny primary" href="#more/connections">${esc(t('btn.reconnect', 'Reconnect'))}</a>` + b('retry', t('q.retry', 'Retry'));
  if (p.status === 'failed' || p.status === 'held') return b('retry', t('q.retry', 'Retry'), 'primary') + b('skip', t('q.skip', 'Skip'));
  if (p.status === 'approved') return b('unapprove', t('q.hold', 'Hold back')) + b('skip', t('q.skip', 'Skip'));
  if (p.status === 'needs_approval' || p.status === 'draft') return b('skip', t('q.skip', 'Skip'));
  return '';
}
const QF = () => [['approve', t('q.fApprove', 'Needs approval'), p => ['needs_approval', 'draft'].includes(p.status)], ['scheduled', t('q.fScheduled', 'Scheduled'), p => ['approved', 'publishing'].includes(p.status)],
  ['problems', t('q.fProblems', 'Problems'), p => ['failed', 'held', 'needs_reconnect'].includes(p.status)], ['posted', t('q.fPosted', 'Posted'), p => p.status === 'posted'], ['all', t('q.fAll', 'All'), p => p.status !== 'skipped']];
R.queue = r => {
  const f = QF(), cur = f.find(x => x[0] === r.seg) || f[0];
  const list = S.posts.filter(cur[2]).sort((a, b) => cur[0] === 'posted' ? Date.parse(b.posted_at) - Date.parse(a.posted_at) : Date.parse(a.scheduled_at || a.created_at) - Date.parse(b.scheduled_at || b.created_at));
  const groups = group(list);
  return `<div class="h1">${esc(t('tab.queue', 'Queue'))}</div><p class="muted">${esc(t('q.sub', 'Nothing posts until you approve it.'))}</p>
  <div class="chips">${f.map(x => { const c = S.posts.filter(x[2]).length; return `<a class="chip${x === cur ? ' on' : ''}" href="#queue/${x[0]}">${esc(x[1])}${c ? ` <b>${c}</b>` : ''}</a>`; }).join('')}</div>
  ${S.settings?.auto_post === false ? `<div class="banner"><p>${esc(t('q.paused', 'Auto-post is paused. Approved posts wait.'))}</p><button class="btn small primary" data-act="toggleAuto">${esc(t('q.resume', 'Turn auto-post on'))}</button></div>` : ''}
  ${groups.length ? groups.map(g => postCard(g)).join('') : `<div class="empty"><p>${esc(t('q.empty', 'Nothing here.'))}</p><a class="btn primary" href="#new">${esc(t('home.upload', 'Upload a video'))}</a></div>`}`;
};
A.approveGroup = async el => {
  const g = S.posts.filter(p => p.group_id === el.dataset.group && ['needs_approval', 'draft'].includes(p.status));
  const missingVideo = g.find(p => !p.video_id && S.mode === 'live');
  if (missingVideo) { sheet(`<p>${esc(t('q.noVideo', 'Attach the video before approving.'))}</p>`, [{ label: t('q.attach', 'Attach video'), primary: true, act: () => { location.hash = '#new/edit/' + el.dataset.group; } }]); return; }
  const tt = g.find(p => p.network === 'tiktok' && !p.options?.privacy);
  if (tt) { sheet(`<p>${esc(t('q.ttPrivacy', 'Choose who can see the TikTok post first.'))}</p>`, [{ label: t('q.edit', 'Edit'), primary: true, act: () => { location.hash = '#new/edit/' + el.dataset.group; } }]); return; }
  const yt = g.find(p => p.network === 'youtube' && (!p.options?.visibility || p.options?.madeForKids == null || !p.title));
  if (yt) { sheet(`<p>${esc(t('q.ytOpts', 'Add the YouTube title, visibility and “made for kids” first.'))}</p>`, [{ label: t('q.edit', 'Edit'), primary: true, act: () => { location.hash = '#new/edit/' + el.dataset.group; } }]); return; }
  busy(el, true);
  try { await C.approve(g.map(p => p.id)); toast(t('q.approved', 'Approved. Antzy posts it on time.')); } finally { busy(el, false); }
  rerender();
};
A.retry = async el => { await C.updatePost(el.dataset.id, { status: 'approved', post_now: true }); await C.kick(); toast(t('q.retrying', 'Trying again…')); rerender(); };
A.skip = async el => { await C.updatePost(el.dataset.id, { status: 'skipped' }); toast(t('q.skipped', 'Skipped. It will not post.')); rerender(); };
A.unapprove = async el => { await C.updatePost(el.dataset.id, { status: 'needs_approval' }); toast(t('q.heldBack', 'Held back. Approve again when ready.')); rerender(); };

// ---------------- Insights ----------------
let insNet = 'all';
R.insights = () => {
  const all = C.analysed(), rows = all.filter(r => insNet === 'all' || r.network === insNet), h = C.headline(rows), usual = C.usualByNetwork(), th = C.th();
  const month = Date.now() - 30 * 864e5, ins = INS();
  const byNet = NETWORKS.map(n => [n, all.filter(r => r.network === n && r.postedAt >= month && r.s).reduce((a, r) => a + (r.s.views || 0), 0)]);
  const skipRows = rows.filter(r => r.s).slice(0, 8);
  return `<div class="row between"><div><div class="h1">${esc(t('tab.insights', 'Insights'))}</div><p class="muted">${esc(t('ins.sub', 'The three numbers that decide reach.'))}</p></div><button class="btn small outline" data-act="insRefresh">${esc(t('ins.refresh', 'Refresh'))}</button></div>
  <div class="chips">${['all', ...NETWORKS].map(n => `<button class="chip${insNet === n ? ' on' : ''}" data-act="insNet" data-v="${n}">${esc(n === 'all' ? t('ins.allNets', 'All networks') : NET(n))}</button>`).join('')}</div>
  ${h.simulated ? `<p class="pill inline">${esc(t('ins.simulated', 'Simulated numbers (sandbox)'))}</p>` : ''}
  <div class="card"><b>${esc(t('ins.skipTitle', 'Skip rate by post (lower is better)'))}</b>
   ${skipRows.length ? skipRows.map(r => `<div class="bar"><span>${esc(titleOf(r).slice(0, 22))}</span><div class="track">${r.skip == null ? '' : `<div class="fill ${r.skip < 40 ? 'good' : 'badbg'}" style="width:${Math.min(100, r.skip)}%"></div>`}</div><b>${r.skip == null ? '–' : pct(r.skip)}</b></div>`).join('') : `<p class="small muted">${esc(t('ins.none', 'No posted videos yet.'))}</p>`}
   <p class="small muted">${esc(t('ins.skipNote', 'Target: under 40%. A dash means the network did not report it, not zero.'))}</p></div>
  <div class="nums two">
   ${numCard(h.sp100 == null ? '–' : h.sp100, t('num.shares', 'Shares per 100 likes'), t('num.sharesMean', 'Above 8 means people pass it on.'), t('num.sharesDo0', 'Ask viewers to send it'), '#more/coach')}
   ${numCard(insNet === 'all' ? '–' : num(usual[insNet]?.usual), t('ins.usual', 'Your usual views'), insNet === 'all' ? t('ins.usualPick', 'Pick a network to see its usual views.') : usual[insNet]?.usual == null ? t('ins.usualNeed', 'Needs {n} posts in 90 days (you have {c}).', { n: th.usualMinPosts, c: usual[insNet]?.count || 0 }) : t('ins.usualMean', 'The middle of your last 90 days. Everything is compared to this.'), t('ins.usualDo', 'Post steadily'), '#planner')}
  </div>
  <div class="card"><b>${esc(t('ins.byNet', 'Views by network, last 30 days'))}</b>${byNet.map(([n, v]) => `<div class="row between li"><span>${esc(NET(n))}</span><b>${num(v)}</b></div>`).join('')}</div>
  <div class="h3">${esc(t('ins.perPost', 'Each post and what to do'))}</div>
  ${rows.length ? rows.slice(0, 30).map(r => `<div class="card post"><div class="row between"><span>${netChip(r.network)} <span class="small muted">${esc(when(r.posted_at))}</span></span>${r.s?.simulated || r.dry_run ? `<span class="pill">${esc(t('st.sim', 'simulated'))}</span>` : ''}</div>
     <div class="b">${esc(titleOf(r))}</div>
     <div class="stats"><span><b>${num(r.s?.views)}</b> ${esc(t('ins.views', 'views'))}</span><span><b>${times(r.times)}</b> ${esc(t('ins.vsUsual', 'usual'))}</span><span><b>${r.skip == null ? '–' : pct(r.skip)}</b> ${esc(t('ins.skip', 'skip'))}</span><span><b>${r.sp100 == null ? '–' : num(r.sp100)}</b> ${esc(t('ins.sp100', 'shares/100 likes'))}</span></div>
     ${r.ins ? `<div class="advice ${r.ins}"><b>${esc(ins[r.ins][0])}</b><span class="small">${esc(ins[r.ins][1])}</span>${insAction(r)}</div>` : `<p class="small muted">${esc(t('ins.waiting', 'Numbers arrive within a day of posting.'))}</p>`}</div>`).join('') : `<div class="empty"><p>${esc(t('ins.none', 'No posted videos yet.'))}</p></div>`}
  ${blockInsights(all)}`;
};
function insAction(r) {
  if (r.ins === 'followUp') return `<a class="btn small primary" href="#new?followup=${r.id}">${esc(t('next.hotBtn', 'Make part 2'))}</a>`;
  if (r.ins === 'remake') return `<a class="btn small outline" href="#new?remake=${r.id}">${esc(t('ins.remakeBtn', 'Plan a remake'))}</a>`;
  if (r.ins === 'recut') return `<a class="btn small outline" href="#more/coach?line=${encodeURIComponent(titleOf(r))}">${esc(t('next.recutBtn', 'Check the opening'))}</a>`;
  return '';
}
function blockInsights(rows) {
  const k = rows.filter(r => r.kit_row && r.s); if (!k.length) return '';
  const agg = {}; k.forEach(r => ['hook', 'content', 'cta'].forEach(b => { const key = b + ':' + r.kit_row[b]; (agg[key] = agg[key] || { b, code: r.kit_row[b], v: [], kit: r.kit_row.kit }).v.push(r.s.views || 0); }));
  const list = Object.values(agg).map(a => ({ ...a, med: C.median(a.v) })).sort((a, b) => b.med - a.med);
  return `<div class="card"><b>${esc(t('ins.blocks', 'Video kit blocks'))}</b><p class="small muted">${esc(t('ins.blocksSub', 'Middle views for each hook, content piece and ending you used.'))}</p>
   ${list.map(a => `<div class="row between li"><span><span class="tag">${esc(a.code)}</span> ${esc({ hook: t('kit.hook', 'Hook'), content: t('kit.content', 'Content'), cta: t('kit.ending', 'Ending') }[a.b])} · ${a.v.length} ${esc(t('ins.posts', 'posts'))}</span><b>${num(a.med)}</b></div>`).join('')}</div>`;
}
A.insNet = el => { insNet = el.dataset.v; rerender(); };
A.insRefresh = async el => { busy(el, true); try { const r = await C.refreshInsights(); toast(S.mode === 'demo' ? t('ins.demoRefresh', 'Sample data does not refresh.') : t('ins.refreshed', 'Updated {n} post(s).', { n: r.refreshed || 0 })); } finally { busy(el, false); } rerender(); };

// ---------------- More ----------------
R.more = r => {
  const sub = R['more/' + r.seg]; if (sub) return sub(r);
  const item = (href, title, sub, later) => `<a class="card linkcard" href="${href}"><b>${esc(title)}${later ? ` <span class="tag">${esc(later)}</span>` : ''}</b><span class="small muted">${esc(sub)}</span></a>`;
  return `<div class="h1">${esc(t('tab.more', 'More'))}</div>
  ${item('#more/coach', t('more.coach', 'Coach'), t('more.coachSub', 'Check an opening line, build captions, pre-post checklist.'))}
  ${item('#more/kit', t('more.kit', 'Video kit'), t('more.kitSub', '10 hooks × 3 content × 2 endings. Plan rows onto dates.'))}
  ${item('#more/top5', t('more.top5', 'Top 5 trending'), t('more.top5Sub', 'Day, week and month. Links only, then make your own version.'))}
  ${item('classic/#compose/remix', t('more.remix', 'Remix Lab'), t('more.remixSub', 'Learn why a video works, then plan an original one.'), t('more.labs', 'Labs'))}
  ${item('#more/connections', t('more.conns', 'Connections'), t('more.connsSub', 'Instagram, Facebook, TikTok, YouTube.'))}
  ${item('#more/billing', t('more.billing', 'Account and billing'), t('more.billingSub', 'Plan, invoices, email, password, delete account.'))}
  ${item('#more/settings', t('more.settings', 'Settings'), t('more.settingsSub', 'Brand, languages, numbers that trigger advice.'))}
  ${item('#more/help', t('more.help', 'Help'), t('more.helpSub', 'How approval, posting and numbers work.'))}
  <div class="card"><b>${esc(t('more.later', 'Coming in a later version'))}</b><p class="small muted">${esc(t('more.laterList', 'Inbox, competitors, monthly reports, link page, several brands and team roles, ads, automatic re-editing, AI video makers.'))}</p></div>
  <button class="btn ghost" data-act="signOut">${esc(S.mode === 'demo' ? t('more.leaveDemo', 'Leave sample data') : t('more.signOut', 'Sign out'))}</button>`;
};
A.signOut = async () => { await C.signOut(); location.hash = '#login'; };
