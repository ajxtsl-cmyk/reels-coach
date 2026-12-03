// Antzy v1 app shell: routing, tabs, header, event delegation.
import { S, boot, client, loadLive, AppError, kick, reloadPosts } from './core.js';
import { t, esc, toast, showError, closeSheet } from './ui.js';
import { A, R } from './registry.js';
import './views-main.js';
import './views-post.js';
import './views-tools.js';

const TABS = [['home', 'Home', 'tab.home'], ['planner', 'Planner', 'tab.planner'], ['queue', 'Queue', 'tab.queue'], ['insights', 'Insights', 'tab.insights'], ['more', 'More', 'tab.more']];
export function route() {
  const raw = (location.hash || '#home').slice(1), [path, q] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { tab: parts[0] || 'home', seg: parts[1] || '', id: parts[2] || '', q: new URLSearchParams(q || '') };
}
let scrollMem = {};
export function render(keepScroll) {
  const r = route(), app = document.getElementById('app');
  const open = ['login', 'reset'].includes(r.tab);
  if (!S.mode && !open) { location.replace('#login'); return; }
  if (S.mode && r.tab === 'login') { location.replace('#home'); return; }
  const prev = scrollMem.key === location.hash ? window.scrollY : 0;
  const view = R[r.tab] || R.home;
  let html;
  try { html = view(r); } catch (e) { console.error(e); html = `<div class="card err"><b>${esc(t('err.title', 'That did not work'))}</b><p>${esc(e.message)}</p><button class="btn primary" data-act="reload">${esc(t('err.retry', 'Try again'))}</button></div>`; }
  app.innerHTML = (open ? '' : header()) + `<main class="main" id="main">${html}${r.tab === 'new' ? '' : legalFooter()}</main>`;
  document.getElementById('tabs').innerHTML = open || r.tab === 'new' ? '' : TABS.map(([k, en, key]) => `<a href="#${k}" class="tab${r.tab === k ? ' on' : ''}" ${r.tab === k ? 'aria-current="page"' : ''}>${esc(t(key, en))}</a>`).join('');
  document.body.classList.toggle('no-tabs', open || r.tab === 'new');
  window.scrollTo(0, keepScroll ? prev : 0); scrollMem.key = location.hash;
  A.__after?.forEach(fn => fn(r));
}
// Stable public URLs (also given to Meta, TikTok and Google app reviews).
export function legalFooter() {
  return `<footer class="legal-foot"><a href="privacy/">${esc(t('legal.privacy', 'Privacy Policy'))}</a><a href="terms/">${esc(t('legal.terms', 'Terms of Service'))}</a><a href="data-deletion/">${esc(t('legal.deletion', 'Data deletion'))}</a></footer>`;
}
function header() {
  const sample = S.mode === 'demo' || S.posts.some(p => p.dry_run) || S.conns.some(c => c.mode === 'sandbox');
  return `<header class="top"><a href="#home" class="logo"><span class="dot" aria-hidden="true"></span>Antzy</a>
  <div class="top-r">${sample ? `<a href="#more/help?topic=sample" class="pill" title="${esc(t('top.sampleWhy', 'Some numbers or connections are simulated'))}">${esc(S.mode === 'demo' ? t('top.sample', 'Sample data') : t('top.sandbox', 'Includes sandbox'))}</a>` : ''}
  <select class="lang" data-bind="lang" aria-label="${esc(t('top.lang', 'Language'))}">${[['en', 'EN'], ['ms', 'BM'], ['zh', '中文']].map(([v, l]) => `<option value="${v}"${S.lang === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div></header>`;
}
export function rerender() { render(true); }
A.reload = () => location.reload();

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  e.preventDefault();
  try { await fn(el, e); } catch (err) { console.error(err); showError(err instanceof AppError ? err : new AppError(err.message || String(err), 'retry'), () => fn(el, e)); }
});
document.addEventListener('change', async e => {
  const el = e.target.closest('[data-bind]'); if (!el) return;
  const fn = A['bind:' + el.dataset.bind]; if (!fn) return;
  try { await fn(el, e); } catch (err) { showError(err instanceof AppError ? err : new AppError(err.message, 'retry')); }
});
document.addEventListener('input', e => { const el = e.target.closest('[data-live]'); if (el) A['live:' + el.dataset.live]?.(el, e); });
window.addEventListener('hashchange', () => { closeSheet(); render(); });

(async function start() {
  document.documentElement.lang = S.lang === 'zh' ? 'zh-Hans' : S.lang;
  try { await boot(); } catch (e) { console.error(e); }
  client().auth.onAuthStateChange(async (ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') { location.hash = '#reset'; }
    if (ev === 'SIGNED_IN' && session && S.mode !== 'live') { S.user = session.user; S.mode = 'live'; localStorage.removeItem('antzy-mode'); try { await loadLive(); } catch {} if (location.hash.startsWith('#login') || !location.hash) location.hash = '#home'; else render(); }
  });
  if (!location.hash) history.replaceState(null, '', S.mode ? '#home' : '#login');
  render();
  // keep statuses fresh while the app is open
  setInterval(async () => {
    if (S.mode !== 'live' || document.hidden) return;
    const before = JSON.stringify(S.posts.map(p => p.status));
    await reloadPosts().catch(() => {});
    if (JSON.stringify(S.posts.map(p => p.status)) !== before && !document.getElementById('sheet') && !document.activeElement?.matches('input,textarea,select')) render(true);
  }, 20000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
