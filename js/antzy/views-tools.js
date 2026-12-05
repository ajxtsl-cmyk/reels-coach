// More screens: Coach, Video kit, Top 5, Connections, Account and billing, Settings, Help.
import * as C from './core.js';
import { S, RULES, NETWORKS, AppError } from './core.js';
import { PERMISSIONS } from '../../supabase/functions/_shared/limits.js';
import { t, esc, num, when, localInput, toast, sheet, showError, busy, ringgit } from './ui.js';
import { A, R } from './registry.js';
import { render, rerender } from './main.js';
import { KITS } from './kits-data.js';
import { noteText } from './views-post.js';
import { kitPlace } from './views-main.js';

const NET = n => RULES[n]?.name || n;
const back = `<a href="#more" class="btn ghost small">‹ ${'{B}'}</a>`;
const head = (title, sub) => back.replace('{B}', esc(t('tab.more', 'More'))) + `<div class="h1">${esc(title)}</div>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}`;

// ---------------- Coach ----------------
let coach = { line: '', topic: '', langs: ['ms', 'en', 'zh'], draft: null, checks: {} };
R['more/coach'] = r => {
  if (r.q.get('line') && coach.fromQ !== r.q.get('line')) { coach.line = coach.fromQ = r.q.get('line'); }
  const oc = coach.line.trim() ? C.openingCheck(coach.line) : null;
  const rw = oc && oc.verdict !== 'strong' ? C.rewriteOpening(coach.line, { brand: S.brand }) : '';
  const CHECK = [t('ck.1', 'First line names the problem, a number or a result. No greeting.'), t('ck.2', 'Something moves or changes in the first 2 seconds.'), t('ck.3', 'Text on screen says the hook too (many watch muted).'), t('ck.4', 'One idea only. Cut anything that does not serve it.'),
    t('ck.5', 'Ends with one ask: save, send or follow.'), t('ck.6', 'Vertical 9:16, sharp, sound checked.'), t('ck.7', 'No other creator\'s clips or music you do not have rights to.')];
  return `${head(t('more.coach', 'Coach'), t('coach.sub', 'Check a first line before you film.'))}
  <div class="card"><div class="lbl">${esc(t('coach.line', 'Your opening line'))}</div><textarea rows="2" data-live="coachLine" placeholder="${esc(t('coach.linePh', 'e.g. Hi everyone, today I want to talk about…'))}">${esc(coach.line)}</textarea>
   <div id="ocOut">${ocBlock(oc, rw)}</div></div>
  <div class="card"><b>${esc(t('coach.capTitle', 'Captions in three languages'))}</b><p class="small muted">${esc(t('coach.capSub', 'Drafted in Bahasa Malaysia, English and Chinese, with one ask and up to five hashtags. You approve the wording.'))}</p>
   <input value="${esc(coach.topic)}" data-bind="coachTopic" placeholder="${esc(t('np.aboutPh', 'One line, e.g. fixing a leaking pipe at night'))}"><button class="btn outline" data-act="coachDraft">${esc(t('np.draftBtn', 'Draft'))}</button>
   ${coach.draft ? Object.entries(coach.draft.byLang).map(([l, d]) => `<div class="capout"><div class="lbl">${esc({ ms: 'Bahasa Malaysia', en: 'English', zh: '中文' }[l])}</div><pre>${esc(d.caption)}</pre><button class="btn tiny ghost" data-act="copy" data-text="${esc(d.caption)}">${esc(t('btn.copy', 'Copy'))}</button></div>`).join('') : ''}</div>
  <div class="card"><b>${esc(t('coach.check', 'Before you post'))}</b>${CHECK.map((c, i) => `<label class="check"><input type="checkbox" data-bind="coachCk" data-i="${i}"${coach.checks[i] ? ' checked' : ''}> ${esc(c)}</label>`).join('')}</div>`;
};
function ocBlock(oc, rw) {
  if (!oc) return `<p class="small muted">${esc(t('coach.type', 'Type a line to see its score.'))}</p>`;
  const col = oc.verdict === 'strong' ? 'good' : oc.verdict === 'ok' ? 'warn' : 'bad';
  return `<div class="row"><span class="score big ${col}">${oc.score}</span><b>${esc({ strong: t('oc.strong', 'Strong opening'), ok: t('oc.ok', 'Could be sharper'), rewrite: t('oc.rewrite', 'Rewrite this one') }[oc.verdict])}</b></div>
   ${oc.notes.map(n => `<div class="small ${n.bad ? 'bad' : 'muted'}">${n.bad ? '✕' : '✓'} ${esc(noteText(n))}</div>`).join('')}
   ${rw ? `<div class="suggest"><span class="lbl">${esc(t('coach.try', 'Try'))}</span> ${esc(rw)} <button class="btn tiny outline" data-act="coachUse" data-text="${esc(rw)}">${esc(t('coach.use', 'Use this'))}</button></div>` : ''}`;
}
A['live:coachLine'] = el => { coach.line = el.value; const oc = coach.line.trim() ? C.openingCheck(coach.line) : null; document.getElementById('ocOut').innerHTML = ocBlock(oc, oc && oc.verdict !== 'strong' ? C.rewriteOpening(coach.line, { brand: S.brand }) : ''); };
A.coachUse = el => { coach.line = el.dataset.text; rerender(); };
A['bind:coachTopic'] = el => { coach.topic = el.value; };
A.coachDraft = async el => { busy(el, true); try { coach.draft = await C.draft({ topic: coach.topic, langs: coach.langs }); } finally { busy(el, false); } rerender(); };
A['bind:coachCk'] = el => { coach.checks[el.dataset.i] = el.checked; };
A.copy = async el => { try { await navigator.clipboard.writeText(el.dataset.text); toast(t('btn.copied', 'Copied')); } catch { toast(t('btn.copyFail', 'Select the text and copy it')); } };

// ---------------- Video kit ----------------
let kitSel = 0, kitTab = 'table';
const CONTENT_TYPES = () => [['Demo', t('kit.tDemo', 'Demo: show it working')], ['Teaching', t('kit.tTeach', 'Teaching: a quick lesson')], ['Faceless', t('kit.tFaceless', 'Faceless: screen, hands or B-roll')], ['Story', t('kit.tStory', 'Story: what happened')], ['Testimonial', t('kit.tTesti', 'Testimonial: a real customer who agreed')]];
const AUD = () => ({ A1: t('kit.a1', 'Does not know they have a problem'), A2: t('kit.a2', 'Already facing the problem'), A3: t('kit.a3', 'Already knows what you sell') });
function allKits() {
  const mine = S.kits.map(k => ({ ...k.data, name: k.name, id: k.id, mine: true }));
  return [...mine, ...KITS.filter(k => !mine.some(m => m.name === k.name)).map(k => ({ ...k, sample: true }))];
}
export function ctaParts(text) {
  const s = String(text || '').toLowerCase();
  return { what: /(whatsapp|call|open|buka|tap|click|daftar|register|order|book|start|mula|visit|dm|message|follow|save|send|加|打开|点击|预约|下单|私信|联系)/.test(s),
    why: /(free|percuma|save|jimat|so that|supaya|because|kerana|免费|为了|因为|get|dapat)/.test(s), when: /(today|now|hari ini|sekarang|this week|minggu ini|今天|现在|本周|before|sebelum)/.test(s),
    easy: /(one message|satu mesej|only|sahaja|just|in \d+|minutes?|minit|easy|senang|一条|只要|简单|分钟)/.test(s), next: /(we reply|kami balas|you get|anda akan|goes|dihantar|receive|terima|会|回复|收到)/.test(s) };
}
R['more/kit'] = () => {
  const kits = allKits(), k = kits[kitSel] || kits[0];
  if (!k) return head(t('more.kit', 'Video kit'));
  const aud = AUD(), types = new Set((k.content || []).map(c => c.type.split(' ')[0]));
  return `${head(t('more.kit', 'Video kit'), t('kit.sub', '10 hooks × 3 content × 2 endings = 60 videos. Shoot each block once, then combine.'))}
  <select data-bind="kitSel">${kits.map((x, i) => `<option value="${i}"${i === kitSel ? ' selected' : ''}>${esc(x.name)}${x.sample ? ' · ' + esc(t('kit.example', 'example')) : ''}</option>`).join('')}</select>
  ${k.sample ? `<p class="small muted">${esc(t('kit.sampleNote', 'Test kit from your video-kit document. Copy it to edit and plan it.'))}</p><button class="btn outline" data-act="kitCopy">${esc(t('kit.copy', 'Use this kit'))}</button>` : ''}
  <div class="seg sm">${[['table', t('kit.first12', 'First 12')], ['hooks', t('kit.hooks', 'Hooks')], ['content', t('kit.contentT', 'Content')], ['ctas', t('kit.endings', 'Endings')]].map(([v, l]) => `<button class="${kitTab === v ? 'on' : ''}" data-act="kitTab" data-v="${v}">${esc(l)}</button>`).join('')}</div>
  ${kitTab === 'table' ? `<div class="card"><table class="tbl"><thead><tr><th>#</th><th>${esc(t('kit.hook', 'Hook'))}</th><th>${esc(t('kit.content', 'Content'))}</th><th>${esc(t('kit.ending', 'Ending'))}</th><th>${esc(t('kit.aud', 'Audience'))}</th><th></th></tr></thead><tbody>
     ${(k.combos || []).map(c => { const h = k.hooks.find(x => x.code === c.hook), m = k.content.find(x => x.code === c.content), ok = h && m && (m.aud.includes(h.aud)); const planned = S.posts.some(p => p.kit_row && p.kit_row.kit === k.name && p.kit_row.n === c.n);
       return `<tr><td>${esc(c.n)}</td><td title="${esc(h?.en || '')}">${esc(c.hook)}</td><td>${esc(c.content)}</td><td>${esc(c.cta)}</td><td>${esc(c.aud)}${ok ? '' : ' <span class="bad" title="' + esc(t('kit.audMismatch', 'Hook and content are for different audiences')) + '">!</span>'}</td><td>${planned ? `<span class="tiny good">${esc(t('kit.planned', 'planned'))}</span>` : k.mine ? `<button class="btn tiny outline" data-act="kitPlan" data-n="${esc(c.n)}">${esc(t('kit.plan', 'Plan'))}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
     <p class="tiny muted">${esc(t('kit.pairRule', 'For the rest, pair any hook with content that has the same audience code.'))}</p></div>` : ''}
  ${kitTab === 'hooks' ? (k.hooks || []).map(h => `<div class="card"><div class="row between"><b>${esc(h.code)}</b><span class="tag" title="${esc(aud[h.aud] || '')}">${esc(h.aud)}${h.for ? ' · ' + esc(h.for) : ''}</span></div><div>${esc(h.local)}</div>${h.en !== h.local ? `<div class="small muted">${esc(h.en)}</div>` : ''}<div class="tiny muted">${esc(t('kit.score', 'Opening score'))}: ${C.openingCheck(h.local)?.score ?? '–'}</div></div>`).join('') : ''}
  ${kitTab === 'content' ? `<div class="card"><b>${esc(t('kit.types', 'Five content types'))}</b>${CONTENT_TYPES().map(([k2, l]) => `<div class="small ${types.has(k2) ? '' : 'muted'}">${types.has(k2) ? '✓' : '○'} ${esc(l)}</div>`).join('')}<p class="tiny muted">${esc(t('kit.noTesti', 'Antzy never writes a testimonial. It needs a real customer who agreed to be shown.'))}</p></div>` + (k.content || []).map(m => `<div class="card"><div class="row between"><b>${esc(m.code)} · ${esc(m.title)}</b><span class="tag">${esc(m.type)} · ${esc(m.aud.join(', '))}</span></div><ol class="small">${m.scenes.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`).join('') : ''}
  ${kitTab === 'ctas' ? (k.ctas || []).map(c => { const p = ctaParts(c.local + ' ' + c.en); return `<div class="card"><div class="row between"><b>${esc(c.code)}</b><span class="tag">${esc(t('kit.useWith', 'Use with'))} ${esc(c.use.join(', '))}</span></div><div>${esc(c.local)}</div>${c.en !== c.local ? `<div class="small muted">${esc(c.en)}</div>` : ''}
     <div class="chips">${[['what', t('kit.cWhat', 'What to do')], ['why', t('kit.cWhy', 'Why')], ['when', t('kit.cWhen', 'When')], ['easy', t('kit.cEasy', 'How easy')], ['next', t('kit.cNext', 'What happens next')]].map(([kk, l]) => `<span class="chip ${p[kk] ? 'on' : 'off'}">${p[kk] ? '✓' : '✕'} ${esc(l)}</span>`).join('')}</div></div>`; }).join('') : ''}`;
};
A['bind:kitSel'] = el => { kitSel = +el.value; rerender(); };
A.kitTab = el => { kitTab = el.dataset.v; rerender(); };
A.kitCopy = async () => { const k = allKits()[kitSel]; const { sample, mine, id, ...data } = k; await C.saveKit(k.name, data); kitSel = allKits().findIndex(x => x.name === k.name && x.mine); toast(t('kit.copied', 'Kit added. Plan rows onto dates.')); rerender(); };
A.kitPlan = el => {
  const k = allKits()[kitSel], c = k.combos.find(x => x.n === el.dataset.n), slot = C.suggestedSlot().at;
  sheet(`<label>${esc(t('plan.when', 'Date and time'))}<input type="datetime-local" id="kpWhen" value="${localInput(slot)}"></label>`, [{ label: t('plan.put', 'Put on a date'), primary: true, act: async w => { await kitPlace({ kit: k.name, n: c.n, hook: c.hook, content: c.content, cta: c.cta, aud: c.aud }, new Date(w.querySelector('#kpWhen').value)); } }], { title: `${c.n} · ${c.hook} ${c.content} ${c.cta}` });
};

// ---------------- Top 5 ----------------
let top = { win: 'week', fmt: 'reels' };
R['more/top5'] = () => {
  const items = S.trending.filter(i => i.window_key === top.win && i.format === top.fmt && !i.niche).sort((a, b) => a.rank - b.rank).slice(0, 5);
  const sample = items.some(i => i.sample), fetched = S.trending[0]?.fetched_at;
  const winMs = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 }[top.win];
  const fmtNets = { reels: ['instagram', 'facebook'], shorts: ['tiktok', 'youtube', 'instagram'], videos: ['youtube', 'facebook'] }[top.fmt];
  const mine = C.analysed().filter(r => r.s && Date.now() - r.postedAt <= winMs && fmtNets.includes(r.network)).sort((a, b) => (b.s.views || 0) - (a.s.views || 0)).slice(0, 5);
  return `${head(t('more.top5', 'Top 5 trending'), t('top.sub', 'What is getting views. Tap Remix this to plan your own original version.'))}
  <div class="seg">${[['day', t('top.day', 'Day')], ['week', t('top.week', 'Week')], ['month', t('top.month', 'Month')]].map(([v, l]) => `<button class="${top.win === v ? 'on' : ''}" data-act="topWin" data-v="${v}">${esc(l)}</button>`).join('')}</div>
  <div class="chips">${[['reels', t('top.reels', 'Reels')], ['shorts', t('top.shorts', 'Shorts')], ['videos', t('top.videos', 'Videos')]].map(([v, l]) => `<button class="chip${top.fmt === v ? ' on' : ''}" data-act="topFmt" data-v="${v}">${esc(l)}</button>`).join('')}</div>
  ${sample ? `<div class="banner soft"><b>${esc(t('top.sampleTitle', 'Sample list'))}</b> ${esc(t('top.sampleTxt', 'Live trending needs a data key (see Setup). These rows are examples that link to public search pages.'))}</div>` : ''}
  ${items.length ? items.map(i => `<div class="card trend"><div class="rank">${i.rank}</div>${i.thumbnail_url ? `<img src="${esc(i.thumbnail_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="thumb net-${i.network}">${esc(NET(i.network))}</div>`}
     <div class="grow"><div class="b">${esc(i.title)}</div><div class="small muted">${esc(i.channel || '')} · ${esc(NET(i.network))}${i.views != null ? ' · ' + num(i.views) + ' ' + esc(t('ins.views', 'views')) : ''}${i.duration_sec ? ' · ' + i.duration_sec + ' s' : ''}</div>
     <div class="row"><a class="btn tiny ghost" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(t('top.open', 'Open'))} ↗</a><button class="btn tiny primary" data-act="remixThis" data-i="${esc(JSON.stringify({ link: i.url, net: i.network, views: i.views, title: i.title }))}">${esc(t('top.remix', 'Remix this'))}</button></div></div></div>`).join('') : `<p class="muted">${esc(t('top.none', 'Nothing yet. The list refreshes every 6 hours.'))}</p>`}
  <div class="card"><b>${esc(t('top.mine', 'Your own top posts'))}</b>${mine.length ? mine.map((r, ix) => `<div class="row between li"><span>${ix + 1}. ${esc((r.title || r.caption || '').split('\n')[0].slice(0, 50))} <span class="tiny muted">${esc(NET(r.network))}</span></span><b>${num(r.s.views)}</b></div>`).join('') : `<p class="small muted">${esc(t('top.mineNone', 'Your posts from this period appear here, ranked by views.'))}</p>`}
   ${S.brand?.niche ? `<p class="tiny muted">${esc(t('top.niche', 'Niche: {n}', { n: S.brand.niche }))}</p>` : `<a class="tiny" href="#more/settings">${esc(t('top.setNiche', 'Set your niche to rank ideas for it'))}</a>`}</div>
  <p class="tiny muted">${esc(t('top.rule', 'Shows the title, numbers and a link only. Antzy never downloads or re-posts other creators\' videos.'))}${fetched ? ' ' + esc(t('top.updated', 'Updated {w}.', { w: when(fetched) })) : ''}</p>`;
};
A.topWin = el => { top.win = el.dataset.v; rerender(); };
A.topFmt = el => { top.fmt = el.dataset.v; rerender(); };
A.remixThis = el => { sessionStorage.setItem('antzy-remix-prefill', el.dataset.i); location.href = 'classic/#compose/remix'; };

// ---------------- Connections ----------------
R['more/connections'] = r => {
  const q = r.q;
  const msg = q.get('connected') ? `<div class="banner good"><p>${esc(t('conn.ok', '{n} is connected.', { n: NET(q.get('connected')) }))}</p></div>` : q.get('error') ? `<div class="banner bad"><p>${esc(q.get('error'))}</p><button class="btn small primary" data-act="connect" data-n="${esc(q.get('network') || '')}">${esc(t('err.retry', 'Try again'))}</button></div>` : '';
  return `${head(t('more.conns', 'Connections'), t('conn.sub', 'One tap per network. Antzy only posts what you approve.'))}${msg}
  ${NETWORKS.map(n => { const c = S.conns.find(x => x.network === n), live = S.status?.networks?.[n]?.live;
    const st = !c ? t('conn.not', 'Not connected') : c.status === 'needs_reconnect' ? t('conn.re', 'Needs reconnect') : c.mode === 'sandbox' ? t('conn.sandbox', 'Sandbox (simulated)') : t('conn.live', 'Connected');
    return `<div class="card conn"><div class="row between"><span class="net net-${n}">${esc(NET(n))}</span><span class="st ${c ? (c.status === 'needs_reconnect' ? 'st-failed' : 'st-posted') : ''}">${esc(st)}</span></div>
     ${c ? `<div class="small">${esc(c.account_name || '')}</div>${c.last_error ? `<div class="tiny bad">${esc(c.last_error)}</div>` : ''}` : `<div class="small muted">${esc(RULES[n].note)}</div>`}
     <div class="row">${!c || c.status === 'needs_reconnect' || c.mode === 'sandbox' ? `<button class="btn primary grow" data-act="connect" data-n="${n}">${esc(c?.status === 'needs_reconnect' ? t('btn.reconnect', 'Reconnect') : c?.mode === 'sandbox' ? t('conn.goLive', 'Connect real account') : t('btn.connect', 'Connect'))}</button>` : ''}
      ${c ? `<button class="btn ghost" data-act="disconnect" data-n="${n}">${esc(t('conn.disconnect', 'Disconnect'))}</button>` : ''}</div>
     ${S.mode === 'live' && !live ? `<p class="tiny muted">${esc(t('conn.notLive', 'Real login for {n} is not switched on yet. You can try a sandbox connection.', { n: NET(n) }))}</p>` : ''}</div>`; }).join('')}
  <p class="tiny muted">${esc(t('conn.sandboxExplain', 'Sandbox connections simulate posting and numbers so you can try Antzy. Nothing reaches the real network.'))}</p>`;
};
// Before any login: show exactly which permissions Antzy asks for and why (same list the server requests).
A.connect = el => {
  const n = el.dataset.n; if (!n) return;
  // Instagram: the server says which Meta login setup is active (Unified Login by default, or the older Instagram Login).
  const key = n === 'instagram' && S.status?.networks?.instagram?.flow === 'instagram_login' ? 'instagram_login' : n;
  const list = PERMISSIONS[key].map(p => `<li><code>${esc(p.scope)}</code><span class="small">${esc(t(`perm.${key}.${p.scope}`, p.why))}</span></li>`).join('');
  sheet(`<p><b>${esc(t('conn.permTitle', 'Antzy will ask {n} for these permissions:', { n: NET(n) }))}</b></p><ul class="perms">${list}</ul>
    <p class="tiny muted">${esc(t('conn.permNote', 'You can remove access at any time by disconnecting here or in your {n} settings.', { n: NET(n) }))}</p>`,
    [{ label: t('conn.continue', 'Continue to {n}', { n: NET(n) }), primary: true, act: () => connectGo(el, n) }], { title: t('conn.connectTo', 'Connect {n}', { n: NET(n) }) });
};
async function connectGo(el, n) {
  busy(el, true);
  try {
    const r = await C.connect(n);
    if (r.redirecting) return;
    sheet(`<p>${esc(r.demo ? t('conn.demoTxt', 'This is sample data. Add a sandbox connection to try posting.') : r.message || t('conn.notLive', 'Real login for {n} is not switched on yet. You can try a sandbox connection.', { n: NET(n) }))}</p><p class="banner"><b>${esc(t('conn.dryRun', 'Dry run: a sandbox connection simulates posting. Nothing reaches {n}.', { n: NET(n) }))}</b></p>`,
      [{ label: t('conn.useSandbox', 'Use a sandbox connection'), primary: true, act: async () => { await C.connectSandbox(n); toast(t('conn.sandboxOn', 'Sandbox {n} added. Posts are simulated.', { n: NET(n) })); rerender(); } }], { title: NET(n) });
  } finally { busy(el, false); }
}
A.disconnect = el => {
  const n = el.dataset.n;
  sheet(`<p>${esc(t('conn.discTxt', 'Approved posts for {n} will wait on hold until you connect again.', { n: NET(n) }))}</p>`, [{ label: t('conn.disconnect', 'Disconnect'), danger: true, act: async () => { await C.disconnect(n); toast(t('conn.discDone', 'Disconnected')); rerender(); } }], { title: NET(n) });
};

// ---------------- Account and billing ----------------
R['more/billing'] = r => {
  const sub = S.sub || {}, plans = (S.plans || []).filter(p => p.code !== 'studio' || true);
  const trialEnd = sub.trial_ends_at ? when(sub.trial_ends_at, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const paid = r.q.get('paid');
  return `${head(t('more.billing', 'Account and billing'), t('bill.sub', 'Prices in ringgit. Cancel any time.'))}
  ${paid ? `<div class="banner good"><p>${esc(t('bill.thanks', 'Thank you. Your plan updates in a minute.'))}</p></div>` : ''}
  <div class="card"><b>${esc(t('bill.now', 'Your plan'))}</b><div>${esc((plans.find(p => p.code === sub.plan_code) || {}).name || sub.plan_code || '–')} · ${esc({ trialing: t('bill.trial', 'Free trial'), active: t('bill.active', 'Active'), past_due: t('bill.pastDue', 'Payment failed'), canceled: t('bill.canceled', 'Cancelled') }[sub.status] || sub.status || '')}</div>
   ${sub.status === 'trialing' && trialEnd ? `<div class="small muted">${esc(t('bill.trialEnds', 'Trial ends {d}.', { d: trialEnd }))}</div>` : ''}${sub.test_mode ? `<span class="pill">${esc(t('bill.test', 'Test mode'))}</span>` : ''}</div>
  ${plans.map(p => `<div class="card plan${p.code === 'growth' ? ' hero' : ''}${p.active ? '' : ' dim'}"><div class="row between"><b>${esc(p.name)}</b><b>${p.price_myr_cents == null ? esc(t('bill.priceTbc', 'Price to be set')) : esc(ringgit(p.price_myr_cents)) + ' / ' + esc(t('bill.month', 'month'))}</b></div>
    <ul class="small muted">${(p.features || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
    ${p.active ? (sub.plan_code === p.code && sub.status === 'active' ? `<span class="tiny good">${esc(t('bill.current', 'Current plan'))}</span>` : `<button class="btn ${p.code === 'growth' ? 'primary' : 'outline'}" data-act="checkout" data-plan="${p.code}">${esc(sub.status === 'trialing' ? t('bill.choose', 'Choose this plan') : t('bill.start', 'Start free trial'))}</button>`) : `<span class="tag">${esc(t('bill.later', 'Later version'))}</span>`}</div>`).join('')}
  <p class="small muted">${esc(t('bill.pay', 'Pay by card or FPX through Stripe. Antzy never sees your card number.'))}</p>
  ${sub.stripe_customer_id ? `<button class="btn outline" data-act="portal">${esc(t('bill.manage', 'Manage payment and cancel'))}</button>` : ''}
  <div class="card"><b>${esc(t('bill.invoices', 'Invoices'))}</b>${S.invoices.length ? S.invoices.map(i => `<div class="row between li"><span>${esc(i.number || '')} · ${esc(when(i.created_at, { day: 'numeric', month: 'short', year: 'numeric' }))}</span><span>${esc(ringgit(i.amount_myr_cents) || '')} ${i.hosted_url ? `<a href="${esc(i.hosted_url)}" target="_blank" rel="noopener">${esc(t('btn.open', 'Open'))}</a>` : ''}</span></div>`).join('') : `<p class="small muted">${esc(t('bill.noInv', 'No invoices yet.'))}</p>`}</div>
  <div class="card"><b>${esc(t('acct.title', 'Your account'))}</b><div class="small">${esc(S.user?.email || '')}</div>
   ${S.mode === 'live' ? `<div class="row wrap"><button class="btn outline small" data-act="chEmail">${esc(t('acct.email', 'Change email'))}</button><button class="btn outline small" data-act="chPw">${esc(t('acct.pw', 'Change password'))}</button></div>` : ''}
   <button class="btn danger" data-act="delAcct">${esc(S.mode === 'demo' ? t('acct.resetDemo', 'Erase sample data') : t('acct.delete', 'Delete my account'))}</button>
   <p class="tiny muted">${esc(t('acct.delNote', 'Deleting removes your brand, posts, numbers, connections and videos. It cannot be undone.'))}</p></div>`;
};
A.checkout = async el => {
  busy(el, true);
  try {
    const r = await C.checkout(el.dataset.plan);
    if (r.url) { location.href = r.url; return; }
    sheet(`<p>${esc(r.message || (r.reason === 'demo' ? t('bill.demo', 'Sample data: nothing is charged.') : t('bill.dry', 'Payments are not switched on yet. Nothing was charged.')))}</p>`);
  } finally { busy(el, false); }
};
A.portal = async () => { const r = await C.billingPortal(); if (r.url) location.href = r.url; else sheet(`<p>${esc(t('bill.dry', 'Payments are not switched on yet. Nothing was charged.'))}</p>`); };
A.chEmail = () => sheet(`<label>${esc(t('auth.email', 'Email'))}<input type="email" id="newEmail"></label>`, [{ label: t('btn.save', 'Save'), primary: true, act: async w => { await C.changeEmail(w.querySelector('#newEmail').value.trim()); toast(t('acct.emailSent', 'Check both inboxes to confirm the change.')); } }]);
A.chPw = () => sheet(`<label>${esc(t('auth.newPw', 'New password'))}<input type="password" id="newPw" minlength="8"></label>`, [{ label: t('btn.save', 'Save'), primary: true, act: async w => { const v = w.querySelector('#newPw').value; if (v.length < 8) throw new AppError(t('acct.pwShort', 'Use at least 8 characters.'), 'retry'); await C.setPassword(v); toast(t('auth.pwSaved', 'Password saved')); } }]);
A.delAcct = () => sheet(`<p>${esc(t('acct.delAsk', 'Type DELETE to remove everything.'))}</p><input id="delConfirm" autocomplete="off">`, [{ label: t('acct.delete', 'Delete my account'), danger: true, act: async w => { if (w.querySelector('#delConfirm').value.trim() !== 'DELETE') throw new AppError(t('acct.delType', 'Type DELETE in capitals.'), 'retry'); await C.deleteAccount(); location.hash = '#login'; } }]);

// ---------------- Settings ----------------
R['more/settings'] = () => {
  const b = S.brand || {}, th = C.th();
  const TH = [['followUpTimes', t('set.fuTimes', 'Follow up at × usual views')], ['followUpSkipMax', t('set.fuSkip', 'Follow up if skip rate at most (%)')], ['followUpSharesPer100', t('set.fuShares', 'Follow up if shares per 100 likes at least')], ['remakeTimes', t('set.rmTimes', 'Remake at × usual views')],
    ['remakeSkipBelow', t('set.rmSkip', 'Remake if skip rate below (%)')], ['recutSharesPer100', t('set.rcShares', 'Re-cut if shares per 100 likes at least')], ['recutSkipMin', t('set.rcSkip', 'Re-cut if skip rate at least (%)')], ['breakoutTimes', t('set.boTimes', 'Breakout at × usual views')], ['usualMinPosts', t('set.minPosts', 'Posts needed for usual views')], ['usualWindowDays', t('set.window', 'Days counted for usual views')]];
  return `${head(t('more.settings', 'Settings'))}
  <form class="card form" id="brandForm" onsubmit="return false"><b>${esc(t('set.brand', 'Your brand'))}</b>
   ${[['name', t('set.name', 'Name')], ['handle', t('set.handle', 'Handle')], ['sells', t('set.sells', 'What you sell')], ['audience', t('set.audience', 'Who it is for')], ['niche', t('set.niche', 'Niche (for Top 5)')], ['website', t('set.web', 'Website')]].map(([k, l]) => `<label>${esc(l)}<input name="${k}" value="${esc(b[k] || '')}"></label>`).join('')}
   <div class="lbl">${esc(t('set.langs', 'Caption languages'))}</div><div class="chips">${[['ms', 'BM'], ['en', 'EN'], ['zh', '中文']].map(([k, l]) => `<label class="chip"><input type="checkbox" name="lang_${k}"${(b.languages || []).includes(k) ? ' checked' : ''}> ${l}</label>`).join('')}</div>
   <button class="btn primary" data-act="saveBrand">${esc(t('btn.save', 'Save'))}</button></form>
  <form class="card form" id="thForm" onsubmit="return false"><b>${esc(t('set.rules', 'When Antzy gives advice'))}</b><p class="tiny muted">${esc(t('set.rulesSub', 'Defaults come from the playbook. Change them if your numbers behave differently.'))}</p>
   ${TH.map(([k, l]) => `<label class="inline">${esc(l)}<input type="number" step="any" name="${k}" value="${esc(th[k])}"></label>`).join('')}
   <div class="row"><button class="btn primary" data-act="saveTh">${esc(t('btn.save', 'Save'))}</button><button class="btn ghost" data-act="resetTh">${esc(t('set.reset', 'Back to defaults'))}</button></div></form>`;
};
A.saveBrand = async el => {
  const f = document.getElementById('brandForm'), patch = {};
  ['name', 'handle', 'sells', 'audience', 'niche', 'website'].forEach(k => patch[k] = f[k].value.trim() || null);
  if (!patch.name) throw new AppError(t('set.nameNeed', 'Your brand needs a name.'), 'retry');
  patch.languages = ['ms', 'en', 'zh'].filter(k => f['lang_' + k].checked);
  busy(el, true); try { await C.saveBrand(patch); toast(t('btn.saved', 'Saved')); } finally { busy(el, false); }
};
A.saveTh = async el => {
  const f = document.getElementById('thForm'), th = {};
  [...f.querySelectorAll('input')].forEach(i => { const v = Number(i.value); if (!isFinite(v) || v < 0) throw new AppError(t('set.bad', 'Use positive numbers only.'), 'retry'); th[i.name] = v; });
  busy(el, true); try { await C.saveSettings({ thresholds: { ...C.th(), ...th } }); toast(t('btn.saved', 'Saved')); } finally { busy(el, false); }
};
A.resetTh = async () => { await C.saveSettings({ thresholds: { ...C.DEFAULT_THRESHOLDS } }); toast(t('btn.saved', 'Saved')); rerender(); };

// ---------------- Help ----------------
R['more/help'] = r => `${head(t('more.help', 'Help'))}
  ${r.q.get('topic') === 'sample' ? `<div class="banner soft"><p>${esc(t('help.sample', 'Sample and sandbox items are simulated: nothing reaches a real network and the numbers are made up for practice. Connect a real account in Connections when it is available.'))}</p></div>` : ''}
  ${[[t('help.q1', 'Does Antzy post without asking?'), t('help.a1', 'No. Every post waits for your approval. Editing an approved post sends it back for approval. You can pause auto-post on Home.')],
    [t('help.q2', 'What if a network logs Antzy out?'), t('help.a2', 'The post is kept and marked Needs reconnect. Tap Reconnect, then Retry. Nothing is dropped.')],
    [t('help.q3', 'Are there posting limits?'), t('help.a3', 'Each network limits posts per day. Antzy spaces posts out and holds a post with a message when a limit is reached.')],
    [t('help.q4', 'What do the numbers mean?'), t('help.a4', 'Usual views is the middle of your last 90 days (from 10 posts). Skip rate is people who swipe away early: lower is better. A dash means the network did not report it.')],
    [t('help.q5', 'What happens to my videos?'), t('help.a5', 'They are private to your account and deleted 30 days after they are posted. Deleting your account removes everything.')],
    [t('help.q6', 'Can Antzy copy a trending video?'), t('help.a6', 'No. Top 5 shows links only. Remix Lab helps you plan your own original version.')]].map(([q, a]) => `<details class="card"><summary><b>${esc(q)}</b></summary><p class="small">${esc(a)}</p></details>`).join('')}`;
