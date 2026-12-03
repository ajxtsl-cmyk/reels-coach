// Small UI helpers: translation, escaping, formatting, toasts, sheets, error-with-fix.
import { S } from './core.js';
import { MS, ZH } from './i18n.js';
export function t(key, en, vars) {
  let s = (S.lang === 'ms' ? MS[key] : S.lang === 'zh' ? ZH[key] : null) || en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return s;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOC = () => S.lang === 'zh' ? 'zh-CN' : S.lang === 'ms' ? 'ms-MY' : 'en-MY';
export const num = n => n == null ? '–' : Number(n).toLocaleString(LOC(), { maximumFractionDigits: 1 });
export const pct = n => n == null ? '–' : Math.round(n) + '%';
export const times = n => n == null ? '–' : (Math.round(n * 10) / 10) + '×';
export function when(iso, opts) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(LOC(), opts || { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
export const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function localInput(d) { d = new Date(d); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
export const ringgit = cents => cents == null ? null : 'RM ' + (cents / 100).toLocaleString('en-MY', { minimumFractionDigits: cents % 100 ? 2 : 0 });

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast'); if (!el) return;
  el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
}
// Nothing fails silently: every error shows a message and one button that fixes it.
export function showError(e, onFix) {
  const fixLabel = { retry: t('err.retry', 'Try again'), signin: t('err.signin', 'Sign in'), pick: t('err.pick', 'Pick another file'), connect: t('err.connect', 'Connect') }[e?.fix] || t('err.ok', 'OK');
  sheet(`<div class="err"><b>${esc(t('err.title', 'That did not work'))}</b><p>${esc(e?.message || String(e))}</p></div>`, [{ label: fixLabel, primary: true, act: () => { if (e?.fix === 'signin') location.hash = '#login'; else if (onFix) onFix(); } }]);
}
export function sheet(html, buttons = [], opts = {}) {
  closeSheet();
  const wrap = document.createElement('div'); wrap.className = 'sheet-wrap'; wrap.id = 'sheet';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${opts.title ? `<h3>${esc(opts.title)}</h3>` : ''}<div class="sheet-body">${html}</div><div class="sheet-btns"></div></div>`;
  const bar = wrap.querySelector('.sheet-btns');
  (buttons.length ? buttons : [{ label: t('err.ok', 'OK'), primary: true }]).forEach(b => {
    const btn = document.createElement('button'); btn.className = 'btn ' + (b.primary ? 'primary' : b.danger ? 'danger' : 'ghost'); btn.textContent = b.label;
    btn.onclick = async () => { if (b.keepOpen) { await b.act?.(wrap); return; } closeSheet(); await b.act?.(wrap); };
    bar.appendChild(btn);
  });
  if (!opts.noCancel && buttons.length) { const c = document.createElement('button'); c.className = 'btn ghost'; c.textContent = t('btn.cancel', 'Cancel'); c.onclick = closeSheet; bar.appendChild(c); }
  wrap.addEventListener('click', e => { if (e.target === wrap) closeSheet(); });
  document.body.appendChild(wrap); setTimeout(() => wrap.querySelector('input,textarea,select,button')?.focus(), 30);
  return wrap;
}
export function closeSheet() { document.getElementById('sheet')?.remove(); }
export function busy(btn, on) { if (!btn) return; btn.disabled = on; btn.classList.toggle('busy', on); }
