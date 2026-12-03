// New post: upload → check (AI draft, per-network captions and options, time) → approve. Also edits an existing group.
import * as C from './core.js';
import { S, RULES, NETWORKS, AppError } from './core.js';
import { checkVideo, checkCaption, checkOptions, measure } from '../../supabase/functions/_shared/limits.js';
import { t, esc, when, localInput, toast, sheet, showError, busy } from './ui.js';
import { A, R } from './registry.js';
import { render, rerender } from './main.js';
import { statusPill, titleOf } from './views-main.js';

const NET = n => RULES[n].name;
const LANGS = [['ms', 'BM'], ['en', 'EN'], ['zh', '中文']];
let np = null;
function fresh(r) {
  const d = C.lastDefaults(), slot = C.suggestedSlot();
  np = { key: location.hash, step: 'pick', file: null, url: null, meta: null, video: null, upload: null, uploadState: '', uploadErr: null, topic: '', langs: d.langs, mix: false, draft: null, drafting: false,
    nets: new Set(d.networks), per: {}, tab: null, opts: { instagram: { ...d.ig }, tiktok: { ...d.tt }, youtube: { ...d.yt }, facebook: {} }, when: 'slot', at: slot.at, slotFromHistory: slot.fromHistory,
    groupId: null, existing: [], remakeOf: null, kitRow: null };
  const fu = r.q.get('followup') || r.q.get('remake');
  if (fu) { const src = S.posts.find(p => p.id === fu); if (src) { np.topic = (r.q.get('followup') ? t('np.part2', 'Part 2: ') : '') + titleOf(src); np.remakeOf = src.id; if (r.q.get('followup')) { np.when = 'custom'; np.at = new Date(Date.now() + 24 * 3600e3); np.at.setMinutes(0, 0, 0); } } }
  if (r.seg === 'edit' && r.id) loadGroup(r.id);
}
function loadGroup(g) {
  const ps = S.posts.filter(p => p.group_id === g && p.status !== 'skipped'); if (!ps.length) return;
  np.groupId = g; np.existing = ps; np.step = 'check'; np.nets = new Set(ps.map(p => p.network)); np.kitRow = ps[0].kit_row || null;
  ps.forEach(p => { np.per[p.network] = { caption: p.caption || '', title: p.title || '' }; np.opts[p.network] = { ...np.opts[p.network], ...(p.options || {}) }; });
  np.langs = ps[0].languages?.length ? ps[0].languages : np.langs; np.topic = titleOf(ps[0]);
  const v = ps[0].video_id && S.videos.find(x => x.id === ps[0].video_id);
  if (v) { np.video = v; np.meta = { durationSec: v.duration_sec, width: v.width, height: v.height, sizeBytes: v.size_bytes }; np.uploadState = 'done'; np.url = v.local_url || null; }
  if (ps[0].post_now) np.when = 'now'; else if (ps[0].scheduled_at) { np.when = 'custom'; np.at = new Date(ps[0].scheduled_at); }
  np.draft = { opening: C.openingCheck((ps[0].caption || '').split('\n')[0]) };
}

R.new = r => {
  if (!np || np.key !== location.hash) fresh(r);
  if (np.step === 'pick') return pickView();
  if (np.step === 'done') return doneView();
  return checkView();
};
function pickView() {
  return `<div class="row between"><a href="#home" class="btn ghost small">‹ ${esc(t('btn.back', 'Back'))}</a></div>
  <div class="h1">${esc(t('np.title', 'New post'))}</div>
  <label class="btn primary huge filebtn">${esc(t('np.choose', 'Choose a video'))}<input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*" data-bind="file" hidden></label>
  <p class="small muted">${esc(t('np.chooseSub', 'MP4 or MOV, vertical 9:16 works everywhere. Up to {mb} MB for now.', { mb: 50 }))}</p>
  ${np.topic ? `<div class="card"><b>${esc(t('np.planned', 'Planned'))}</b><p>${esc(np.topic)}</p></div>` : ''}
  <button class="btn ghost" data-act="npNoVideo">${esc(t('np.noVideo', 'Plan it now, add the video later'))}</button>`;
}
A['bind:homeFile'] = el => { const f = el.files?.[0]; if (!f) return; np = null; location.hash = '#new'; render(); pickFile(f); };
A['bind:file'] = el => { const f = el.files?.[0]; if (f) pickFile(f); };
async function pickFile(f) {
  np.file = f; np.url = URL.createObjectURL(f); np.step = 'check'; np.uploadState = 'reading';
  if (!np.topic) np.topic = f.name.replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').replace(/\b(IMG|VID|MOV|PXL)\s*\d+.*$/i, '').trim();
  render();
  np.meta = await readMeta(f);
  startUpload();
  if (!np.draft?.byLang) await doDraft();
  rerender();
};
A.npNoVideo = async () => { np.step = 'check'; np.uploadState = 'none'; await doDraft(); render(); };
function readMeta(file) {
  return new Promise(res => {
    const v = document.createElement('video'); let done = false;
    const fin = m => { if (done) return; done = true; res({ sizeBytes: file.size, ...m }); };
    v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => fin({ durationSec: isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : null, width: v.videoWidth || null, height: v.videoHeight || null });
    v.onerror = () => fin({}); setTimeout(() => fin({}), 6000); v.src = np.url;
  });
}
function startUpload() {
  np.uploadState = 'uploading'; np.uploadErr = null;
  np.upload = C.uploadVideo(np.file, np.meta || {}).then(v => { np.video = v; np.uploadState = 'done'; if (location.hash.startsWith('#new')) rerender(); return v; })
    .catch(e => { np.uploadState = 'failed'; np.uploadErr = e; if (location.hash.startsWith('#new')) rerender(); throw e; });
  np.upload.catch(() => {});
}
A.npRetryUpload = () => { startUpload(); rerender(); };
async function doDraft() {
  np.drafting = true;
  try {
    const d = await C.draft({ topic: np.topic, langs: np.langs, mix: np.mix, seed: Math.floor(Math.random() * 4) });
    np.draft = d;
    NETWORKS.forEach(n => { np.per[n] = { caption: d.perNetwork?.[n]?.caption ?? d.caption, title: n === 'youtube' ? (d.perNetwork?.youtube?.title || d.title) : '' }; });
  } catch (e) { showError(e, doDraft); } finally { np.drafting = false; }
}
A.npRedraft = async el => { busy(el, true); await doDraft(); busy(el, false); rerender(); };
A['bind:npTopic'] = el => { np.topic = el.value; };
A.npLang = el => { const l = el.dataset.v; np.langs = np.langs.includes(l) ? np.langs.filter(x => x !== l) : [...np.langs, l]; if (!np.langs.length) np.langs = [l]; rerender(); };
A.npMix = () => { np.mix = !np.mix; rerender(); };
A.npNet = el => { const n = el.dataset.v; if (!C.conn(n)) { location.hash = '#more/connections'; return; } np.nets.has(n) ? np.nets.delete(n) : np.nets.add(n); if (!np.tab || !np.nets.has(np.tab)) np.tab = [...np.nets][0] || null; rerender(); };
A.npTab = el => { np.tab = el.dataset.v; rerender(); };
A['live:cap'] = el => { const n = el.dataset.net; np.per[n] = np.per[n] || {}; np.per[n][el.dataset.field] = el.value; const c = document.getElementById('cnt-' + n + '-' + el.dataset.field); if (c) c.textContent = counter(n, el.dataset.field); };
A['bind:opt'] = el => { const [n, k] = el.dataset.k.split('.'); np.opts[n][k] = el.type === 'checkbox' ? (el.dataset.invert ? !el.checked : el.checked) : el.value === 'true' ? true : el.value === 'false' ? false : el.value; rerender(); };
A.npWhen = el => { np.when = el.dataset.v; if (np.when === 'slot') np.at = C.suggestedSlot().at; rerender(); };
A['bind:npAt'] = el => { np.at = new Date(el.value); };
A.npUseRewrite = () => {
  const n = np.tab || [...np.nets][0]; const first = (np.per[n]?.caption || '').split('\n')[0];
  const better = C.rewriteOpening(first, { topic: np.topic, brand: S.brand });
  np.nets.forEach(x => { if (np.per[x]) np.per[x].caption = np.per[x].caption.replace(first, better); });
  np.draft.opening = C.openingCheck(better); rerender();
};
function counter(n, field) {
  const v = np.per[n]?.[field] || '';
  if (field === 'title') return `${v.length}/100`;
  return `${measure(n, v)}/${RULES[n].captionMax}`;
}

function checkView() {
  const conns = NETWORKS.map(n => [n, C.conn(n)]);
  if (!np.tab || !np.nets.has(np.tab)) np.tab = [...np.nets][0] || null;
  const vchecks = np.meta ? [...np.nets].map(n => [n, checkVideo(np.meta, n)]) : [];
  const op = np.draft?.opening;
  const first = np.tab ? (np.per[np.tab]?.caption || '').split('\n')[0] : '';
  const live = first ? C.openingCheck(first) : op;
  const slot = C.suggestedSlot();
  const up = { reading: t('np.reading', 'Reading the video…'), uploading: t('np.uploading', 'Uploading… you can keep going.'), done: t('np.uploaded', 'Video uploaded.'), failed: t('np.upFailed', 'Upload failed.'), none: t('np.noVideoYet', 'No video yet. Saved as a draft until you add one.') }[np.uploadState] || '';
  return `<div class="row between"><a href="#home" class="btn ghost small" data-act="npCancel">‹ ${esc(t('btn.back', 'Back'))}</a><span class="small muted">${esc(np.groupId ? t('np.editing', 'Editing') : t('np.step2', 'Check and approve'))}</span></div>
  <div class="card vid">${np.url ? `<video src="${esc(np.url)}" controls playsinline muted preload="metadata"></video>` : ''}
    <div class="grow"><div class="b">${esc(np.file?.name || np.video?.file_name || t('np.noFile', 'No video attached'))}</div>
    ${np.meta?.durationSec ? `<div class="small muted">${Math.round(np.meta.durationSec)} s · ${np.meta.width || '?'}×${np.meta.height || '?'} · ${((np.meta.sizeBytes || 0) / 1048576).toFixed(1)} MB</div>` : ''}
    <div class="small ${np.uploadState === 'failed' ? 'bad' : 'muted'}">${esc(up)} ${np.uploadState === 'failed' ? esc(np.uploadErr?.message || '') : ''}</div>
    ${np.uploadState === 'failed' ? `<button class="btn small primary" data-act="${np.uploadErr?.fix === 'pick' ? 'npRepick' : 'npRetryUpload'}">${esc(np.uploadErr?.fix === 'pick' ? t('err.pick', 'Pick another file') : t('err.retry', 'Try again'))}</button>` : ''}
    ${!np.url && !np.video ? `<label class="btn small outline">${esc(t('np.attach', 'Attach video'))}<input type="file" accept="video/*" data-bind="file" hidden></label>` : ''}</div></div>
  ${vchecks.map(([n, c]) => c.notes.filter(x => x.k !== 'isShort' && x.k !== 'isLong').map(x => `<div class="tiny ${c.ok ? 'warn' : 'bad'}">${esc(NET(n))}: ${esc(videoNote(x))}</div>`).join('')).join('')}
  ${vchecks.filter(([n]) => n === 'youtube').map(([n, c]) => c.notes.find(x => x.k === 'isShort') ? `<div class="tiny good">${esc(t('np.isShort', 'YouTube will treat this as a Short.'))}</div>` : '').join('')}

  <div class="sec"><div class="lbl">${esc(t('np.where', 'Where'))}</div><div class="chips">${conns.map(([n, c]) => `<button class="chip net-${n}${np.nets.has(n) ? ' on' : ''}${c ? '' : ' off'}" data-act="npNet" data-v="${n}" aria-pressed="${np.nets.has(n)}">${esc(NET(n))}${c ? (c.mode === 'sandbox' ? ' · ' + esc(t('conn.sandboxShort', 'sandbox')) : '') : ' · ' + esc(t('btn.connect', 'Connect'))}</button>`).join('')}</div>
   ${!S.conns.length ? `<p class="small muted">${esc(t('np.noConn', 'Connect a network to post. You can still save this as a draft.'))}</p>` : ''}</div>

  <div class="sec"><div class="lbl">${esc(t('np.about', 'What is it about?'))}</div><div class="row"><input class="grow" value="${esc(np.topic)}" data-bind="npTopic" placeholder="${esc(t('np.aboutPh', 'One line, e.g. fixing a leaking pipe at night'))}"><button class="btn outline small" data-act="npRedraft">${esc(np.draft?.byLang ? t('np.redraft', 'Redraft') : t('np.draftBtn', 'Draft'))}</button></div>
   <div class="row wrap">${LANGS.map(([k, l]) => `<button class="chip${np.langs.includes(k) ? ' on' : ''}" data-act="npLang" data-v="${k}">${l}</button>`).join('')}<button class="chip${np.mix ? ' on' : ''}" data-act="npMix">${esc(t('np.mix', 'Mix in one caption'))}</button></div>
   ${np.draft?.drafter ? `<p class="tiny muted">${esc(np.draft.drafter === 'llm' ? t('np.byAi', 'First draft by AI. Read it before approving.') : t('np.byTpl', 'First draft from Antzy templates. Edit freely.'))}</p>` : ''}</div>

  ${live ? `<div class="card opening ${live.verdict}"><div class="row between"><span class="lbl">${esc(t('np.opening', 'Opening line check'))}</span><span class="score">${live.score}</span></div>
    <div class="small">${esc(first)}</div><div class="tiny muted">${live.notes.map(x => esc(noteText(x))).join(' · ')}</div>
    ${live.verdict === 'rewrite' ? `<button class="btn small outline" data-act="npUseRewrite">${esc(t('np.useRewrite', 'Use a stronger opening'))}</button>` : ''}</div>` : ''}

  ${np.nets.size ? `<div class="sec"><div class="tabs-in">${[...np.nets].map(n => `<button class="${np.tab === n ? 'on' : ''}" data-act="npTab" data-v="${n}">${esc(NET(n))}${issuesFor(n).length ? ' •' : ''}</button>`).join('')}</div>
   ${np.tab ? netEditor(np.tab) : ''}</div>` : ''}

  <div class="sec"><div class="lbl">${esc(t('np.when', 'When'))}</div><div class="chips">
    <button class="chip${np.when === 'slot' ? ' on' : ''}" data-act="npWhen" data-v="slot">${esc(t('np.slot', 'Best slot'))}: ${esc(when(slot.at.toISOString()))}</button>
    <button class="chip${np.when === 'now' ? ' on' : ''}" data-act="npWhen" data-v="now">${esc(t('np.now', 'Right after I approve'))}</button>
    <button class="chip${np.when === 'custom' ? ' on' : ''}" data-act="npWhen" data-v="custom">${esc(t('np.pick', 'Pick a time'))}</button></div>
    ${np.when === 'custom' ? `<input type="datetime-local" value="${localInput(np.at)}" data-bind="npAt">` : ''}
    <p class="tiny muted">${esc(slot.fromHistory ? t('np.slotWhy', 'Suggested from when your own posts reached the most people.') : t('np.slotDefault', 'A common evening slot until Antzy has enough of your numbers.'))}</p></div>

  <div class="sticky"><button class="btn primary big grow" data-act="npApprove" id="approveBtn">${esc(np.when === 'now' ? t('np.approveNow', 'Approve and post') : t('np.approve', 'Approve and schedule'))}</button><button class="btn ghost" data-act="npSave">${esc(t('np.saveLater', 'Save for later'))}</button></div>`;
}
A.npRepick = () => { np.step = 'pick'; np.file = null; np.url = null; render(); };
A.npCancel = () => { np = null; location.hash = '#home'; };
function netEditor(n) {
  const p = np.per[n] || (np.per[n] = { caption: '', title: '' }), o = np.opts[n] || (np.opts[n] = {}), iss = issuesFor(n);
  let opts = '';
  if (n === 'instagram') {
    const elig = C.conn('instagram')?.trial_reels_eligible !== false;
    opts = `<div class="lbl">${esc(t('np.igType', 'Reel type'))}</div><select data-bind="opt" data-k="instagram.trialReel"><option value="false"${!o.trialReel ? ' selected' : ''}>${esc(t('np.igNormal', 'Normal reel (followers and others)'))}</option><option value="true"${o.trialReel ? ' selected' : ''}${elig ? '' : ' disabled'}>${esc(t('np.igTrial', 'Trial reel (only people who don\'t follow you first)'))}</option></select>${elig ? '' : `<p class="tiny muted">${esc(t('np.igTrialNo', 'Instagram has not enabled trial reels for this account yet.'))}</p>`}`;
  } else if (n === 'tiktok') {
    opts = `<div class="lbl">${esc(t('np.ttWho', 'Who can see this'))} *</div><select data-bind="opt" data-k="tiktok.privacy"><option value="">${esc(t('np.ttChoose', 'Choose…'))}</option>${[['PUBLIC_TO_EVERYONE', t('np.ttPublic', 'Everyone')], ['MUTUAL_FOLLOW_FRIENDS', t('np.ttFriends', 'Friends')], ['FOLLOWER_OF_CREATOR', t('np.ttFollowers', 'Followers')], ['SELF_ONLY', t('np.ttMe', 'Only me')]].map(([v, l]) => `<option value="${v}"${o.privacy === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
     <label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.disableComment" data-invert="1"${o.disableComment === false ? ' checked' : ''}> ${esc(t('np.ttComments', 'Allow comments'))}</label>
     <label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.disableDuet" data-invert="1"${o.disableDuet === false ? ' checked' : ''}> ${esc(t('np.ttDuet', 'Allow Duet'))}</label>
     <label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.disableStitch" data-invert="1"${o.disableStitch === false ? ' checked' : ''}> ${esc(t('np.ttStitch', 'Allow Stitch'))}</label>
     <label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.commercial"${o.commercial ? ' checked' : ''}> ${esc(t('np.ttCommercial', 'This promotes a brand, product or service'))}</label>
     ${o.commercial ? `<label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.brandOrganic"${o.brandOrganic ? ' checked' : ''}> ${esc(t('np.ttOwn', 'Your own brand'))}</label><label class="check"><input type="checkbox" data-bind="opt" data-k="tiktok.brandedContent"${o.brandedContent ? ' checked' : ''}> ${esc(t('np.ttPaid', 'Paid partnership (branded content)'))}</label>` : ''}
     <p class="tiny muted">${esc(t('np.ttNote', 'By posting you agree to TikTok\'s Music Usage Confirmation. Until Antzy passes TikTok\'s review, posts go out as “Only me”.'))}</p>`;
  } else if (n === 'youtube') {
    opts = `<div class="lbl">${esc(t('np.ytTitle', 'Title'))} * <span class="tiny muted" id="cnt-youtube-title">${counter('youtube', 'title')}</span></div><input data-live="cap" data-net="youtube" data-field="title" value="${esc(p.title)}" maxlength="100">
     <div class="lbl">${esc(t('np.ytVis', 'Visibility'))} *</div><select data-bind="opt" data-k="youtube.visibility"><option value="">${esc(t('np.ttChoose', 'Choose…'))}</option>${[['public', t('np.ytPublic', 'Public')], ['unlisted', t('np.ytUnlisted', 'Unlisted')], ['private', t('np.ytPrivate', 'Private')]].map(([v, l]) => `<option value="${v}"${o.visibility === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
     <div class="lbl">${esc(t('np.ytKids', 'Made for kids?'))} *</div><select data-bind="opt" data-k="youtube.madeForKids"><option value="">${esc(t('np.ttChoose', 'Choose…'))}</option><option value="false"${o.madeForKids === false ? ' selected' : ''}>${esc(t('np.no', 'No'))}</option><option value="true"${o.madeForKids === true ? ' selected' : ''}>${esc(t('np.yes', 'Yes'))}</option></select>`;
  } else if (n === 'facebook') opts = `<p class="tiny muted">${esc(t('np.fbNote', 'Posts to your Facebook Page as a reel (3 to 90 seconds).'))}</p>`;
  const acct = C.conn(n);
  return `${acct ? `<div class="small postingto">${esc(t('np.postingTo', 'Posting to {a}', { a: acct.account_name || NET(n) }))}${acct.mode === 'sandbox' ? ` <span class="pill">${esc(t('conn.sandbox', 'Sandbox (simulated)'))}</span>` : ''}</div>` : ''}<div class="lbl">${esc(t('np.caption', 'Caption'))} <span class="tiny muted" id="cnt-${n}-caption">${counter(n, 'caption')}</span></div>
   <textarea rows="7" data-live="cap" data-net="${n}" data-field="caption">${esc(p.caption)}</textarea>
   ${iss.map(i => `<div class="tiny bad">${esc(i)}</div>`).join('')}${opts}`;
}
function issuesFor(n) {
  const p = np.per[n] || {}, out = [];
  checkCaption(n, p.caption, p.title).forEach(i => out.push(capNote(i)));
  checkOptions(n, np.opts[n] || {}).forEach(i => out.push(capNote(i)));
  if (!String(p.caption || '').trim() && n !== 'youtube') out.push(t('np.capEmpty', 'Add a caption.'));
  return out;
}
function capNote(i) {
  return ({ captionTooLong: t('np.capLong', 'Caption is {n}/{max}. Shorten it.', i), tooManyTags: t('np.tags', '{n} hashtags; the limit is {max}.', i), titleMissing: t('np.titleMissing', 'Add a YouTube title.'), titleTooLong: t('np.titleLong', 'Title is {n}/{max}.', i),
    angleBrackets: t('np.angle', 'YouTube does not allow < or >.'), tiktokPrivacy: t('np.ttPick', 'Choose who can see the TikTok post.'), tiktokCommercial: t('np.ttCommPick', 'Say whether it is your own brand or a paid partnership.'),
    ytVisibility: t('np.ytVisPick', 'Choose YouTube visibility.'), ytKids: t('np.ytKidsPick', 'Say whether the video is made for kids.') })[i.k] || i.k;
}
function videoNote(x) {
  return ({ tooShort: t('np.vShort', 'Too short (minimum {min} s).', x), tooLong: t('np.vLong', 'Too long (maximum {max} s).', x), tooBig: t('np.vBig', 'File too big (maximum {maxMB} MB).', x), notVertical: t('np.vWide', 'Horizontal video: vertical 9:16 gets more reach.') })[x.k] || x.k;
}
function noteText(x) {
  return ({ greeting: t('oc.greeting', 'Opens with a greeting'), noGreeting: t('oc.noGreeting', 'No greeting'), announces: t('oc.announces', 'Announces the topic instead of starting'), short: t('oc.short', '{n} words', x), long: t('oc.long', '{n} words: too long', x), veryLong: t('oc.long', '{n} words: too long', x),
    specific: t('oc.specific', 'Specific'), notSpecific: t('oc.notSpecific', 'No number, name or result'), promo: t('oc.promo', 'Sounds like an advert'), openLoop: t('oc.openLoop', 'Leaves a question open') })[x.k] || x.k;
}
export { noteText };

async function save(approveIt) {
  const nets = [...np.nets];
  if (approveIt) {
    if (!nets.length) throw new AppError(t('np.pickNet', 'Pick at least one connected network.'), 'connect');
    const probs = nets.flatMap(n => issuesFor(n).map(i => NET(n) + ': ' + i));
    if (np.meta) nets.forEach(n => checkVideo(np.meta, n).notes.filter(x => ['tooShort', 'tooLong', 'tooBig'].includes(x.k)).forEach(x => probs.push(NET(n) + ': ' + videoNote(x))));
    if (np.uploadState === 'none' || (!np.video && !np.file)) probs.push(t('np.needVideo', 'Attach the video first.'));
    if (probs.length) { sheet(`<p>${esc(t('np.fixFirst', 'Fix these first:'))}</p><ul>${probs.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`); np.tab = nets.find(n => issuesFor(n).length) || np.tab; rerender(); return false; }
    if (np.uploadState === 'uploading') { await np.upload; }
    if (np.uploadState === 'failed') throw np.uploadErr;
  }
  const status = approveIt ? 'approved' : (np.video || np.file ? 'needs_approval' : 'draft');
  const when = np.when === 'now' ? { post_now: true, scheduled_at: new Date().toISOString() } : { post_now: false, scheduled_at: (np.when === 'slot' ? C.suggestedSlot().at : np.at).toISOString() };
  const row = n => ({ network: n, caption: np.per[n]?.caption || '', title: n === 'youtube' ? (np.per[n]?.title || '') : (np.topic || '').slice(0, 90), languages: np.langs, options: np.opts[n] || {}, video_id: np.video?.id || null, ...when, kit_row: np.kitRow, remake_of: np.remakeOf });
  if (np.groupId) {
    for (const p of np.existing) {
      if (!np.nets.has(p.network)) { if (!['posted', 'publishing'].includes(p.status)) await C.updatePost(p.id, { status: 'skipped' }); continue; }
      if (['posted', 'publishing'].includes(p.status)) continue;
      const r = row(p.network); delete r.network;
      await C.updatePost(p.id, { ...r, status: approveIt ? 'needs_approval' : (r.video_id || S.mode === 'demo' ? 'needs_approval' : 'draft') });
    }
    const add = nets.filter(n => !np.existing.some(p => p.network === n));
    if (add.length) await C.createPosts(add.map(n => ({ ...row(n), group_id: np.groupId, status: 'needs_approval' })));
    if (approveIt) await C.approve(S.posts.filter(p => p.group_id === np.groupId && ['needs_approval', 'draft'].includes(p.status)).map(p => p.id));
  } else {
    const made = await C.createPosts(nets.length ? nets.map(n => ({ ...row(n), status })) : [{ ...row('instagram'), status: 'draft' }]);
    np.groupId = made[0].group_id;
    if (approveIt && np.when === 'now') await C.kick();
  }
  return true;
}
A.npApprove = async el => {
  busy(el, true);
  try { if (await save(true)) { np.step = 'done'; render(); } } finally { busy(el, false); }
};
A.npSave = async el => { busy(el, true); try { await save(false); toast(t('np.saved', 'Saved. It is in your queue for approval.')); np = null; location.hash = '#queue'; } finally { busy(el, false); } };

function doneView() {
  const ps = S.posts.filter(p => p.group_id === np.groupId);
  return `<div class="h1">${esc(ps.every(p => p.status === 'posted') ? t('np.doneAll', 'Posted') : t('np.doneTitle', 'Approved'))}</div>
  <p class="muted">${esc(np.when === 'now' ? t('np.doneNow', 'Antzy is posting now. Each network reports back here.') : t('np.doneLater', 'Antzy posts it at {w}.', { w: when(ps[0]?.scheduled_at) }))}</p>
  <div class="card">${ps.map(p => `<div class="netline"><span class="net net-${p.network}">${esc(NET(p.network))}</span>${statusPill(p)}${p.last_error ? `<div class="tiny bad">${esc(p.last_error)}</div>` : ''}
    <div class="acts">${['failed', 'held'].includes(p.status) ? `<button class="btn tiny primary" data-act="retry" data-id="${p.id}">${esc(t('q.retry', 'Retry'))}</button>` : ''}${p.status === 'needs_reconnect' ? `<a class="btn tiny primary" href="#more/connections">${esc(t('btn.reconnect', 'Reconnect'))}</a>` : ''}${p.network_url ? `<a class="btn tiny ghost" href="${esc(p.network_url)}" target="_blank" rel="noopener">${esc(t('q.view', 'View'))}</a>` : ''}</div></div>`).join('')}</div>
  ${ps.some(p => p.dry_run) ? `<p class="small muted">${esc(t('np.simNote', 'Sandbox connection: this was simulated and nothing was posted to the real network.'))}</p>` : ''}
  <div class="row"><a class="btn primary grow" href="#queue/all" data-act="npFinish">${esc(t('np.toQueue', 'Go to the queue'))}</a><a class="btn ghost" href="#new" data-act="npAnother">${esc(t('np.another', 'Post another'))}</a></div>`;
}
A.npFinish = () => { np = null; location.hash = '#queue/all'; };
A.npAnother = () => { np = null; location.hash = '#new?x=' + Date.now(); };
// poll while on the done screen
setInterval(async () => {
  if (!np || np.step !== 'done' || !location.hash.startsWith('#new') || S.mode !== 'live') return;
  const ps = S.posts.filter(p => p.group_id === np.groupId);
  if (ps.every(p => ['posted', 'failed', 'needs_reconnect', 'held', 'skipped'].includes(p.status) || (p.status === 'approved' && !p.post_now))) return;
  await C.reloadPosts().catch(() => {}); rerender();
}, 4000);
