// Kleine DOM-Werkzeuge: Morph-Rendering, Kostenanzeige, Hinweise, Dialoge
import { G } from '../sim/ctx.js'; import { fmt } from '../core/num.js'; import { RES } from '../data/resources.js'; import { ri, uic } from './icons.js'; import { emit } from '../core/bus.js';
export const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tpl = document.createElement('template');
function sync(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.nodeType === 1 && a.getAttribute('data-k') !== b.getAttribute('data-k'))) { a.replaceWith(b); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.isEqualNode(b)) return; const keep = a.hasAttribute('data-keep'); const foc = a === document.activeElement && /INPUT|SELECT|TEXTAREA/.test(a.nodeName);
  for (const t of b.attributes) if (a.getAttribute(t.name) !== t.value) a.setAttribute(t.name, t.value); for (const t of [...a.attributes]) if (!b.hasAttribute(t.name) && !(t.name === 'src' && a.nodeName === 'IMG' && a.dataset.th === b.dataset.th)) a.removeAttribute(t.name);
  if (!foc && a.nodeName === 'INPUT') { if (a.type === 'checkbox') a.checked = b.hasAttribute('checked'); else if (a.value !== b.getAttribute('value')) a.value = b.getAttribute('value') ?? ''; } if (keep || foc) return; kids(a, b);
}
function kids(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; for (let i = 0; i < y.length; i++) { if (i < x.length) sync(x[i], y[i]); else a.appendChild(y[i]); } for (let i = y.length; i < x.length; i++) x[i].remove(); }
/** Aktualisiert el auf das neue HTML, ohne Scrollposition, Fokus oder laufende Berührungen zu verlieren */
export function morph(el, html) { if (el._h === html) return; el._h = html; tpl.innerHTML = html; kids(el, tpl.content); emit('dom', el); }
export const costHtml = (c, cls = '') => `<span class="cost ${cls}">` + (Object.keys(c).length ? '' : 'Kostenlos') + Object.entries(c).map(([r, n]) => `<i class="${G.s.res[r] >= n * .999999 ? '' : 'no'}" title="${RES[r].name}">${ri(r)}${fmt(n, 0)}</i>`).join('') + '</span>';
export const resHtml = (b, sign = '+') => Object.entries(b || {}).filter(([, n]) => n > 0).map(([r, n]) => `<i class="rw">${ri(r)}${sign}${fmt(n, 0)} <small>${RES[r].name}</small></i>`).join('');
export const bar = (f, cls = '', txt = '') => `<div class="bar ${cls}"><b style="width:${(Math.max(0, Math.min(1, f || 0)) * 100).toFixed(1)}%"></b>${txt ? `<span>${txt}</span>` : ''}</div>`;
export const btn = (a, label, cls = '', extra = '') => `<button class="btn ${cls}" data-a="${a}" ${extra}>${label}</button>`;
export const tog = (a, on, label, sub = '', dis) => `<button class="tog ${on ? 'on' : ''}" data-a="${a}" role="switch" aria-checked="${!!on}" ${dis ? 'disabled' : ''}><span class="sw"></span><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
// ── Miniaturbilder ──
const thumbs = new Map(), queue = []; let view = null; export const setThumbView = v => { view = v; };
export function th(kind, id, cls = '') { const k = kind + ':' + id, u = thumbs.get(k); if (u === undefined) { thumbs.set(k, null); queue.push([kind, id, k]); } return `<img class="th ${cls}" data-th="${k}" alt="" draggable="false"${u ? ` src="${u}"` : ''}>`; }
export function pumpThumbs(n = 1) { let any = false; while (n-- > 0 && queue.length && view) { const [a, b, k] = queue.shift(); try { thumbs.set(k, view.thumb(a, b)); } catch (e) { console.warn('Miniatur', k, e.message); } any = true; for (const i of document.querySelectorAll(`img[data-th="${CSS.escape(k)}"]`)) i.src = thumbs.get(k) || ''; } return any; }
// ── Hinweise ──
export function toast(html, cls = '', ms = 3200) { const b = $('#toasts'); while (b.children.length > 4) b.firstChild.remove(); const e = document.createElement('div'); e.className = 'toast ' + cls; e.innerHTML = html; b.append(e); const off = () => { e.classList.add('out'); setTimeout(() => e.remove(), 350); }; e.onclick = off; setTimeout(off, ms); }
export function banner(title, sub = '', cls = '') { const b = $('#banner'); b.className = 'show ' + cls; b.innerHTML = `<h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}`; clearTimeout(b._t); b._t = setTimeout(() => { b.className = cls; }, 2600); }
// ── Dialoge ──
const stack = [];
export function dialog({ title, html, buttons = [], cls = '', close = true, onClose, acts = {} }) {
  const w = document.createElement('div'); w.className = 'dlg-wrap ' + cls; w.innerHTML = `<div class="dlg" role="dialog" aria-modal="true"><header><h2>${title}</h2>${close ? `<button class="xb" data-d="x" aria-label="Schließen">${uic('x')}</button>` : ''}</header><div class="dlg-body">${html}</div>${buttons.length ? `<footer>${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-d="${i}">${b.label}</button>`).join('')}</footer>` : ''}</div>`;
  const d = { el: w, body: w.querySelector('.dlg-body'), close: v => { const i = stack.indexOf(d); if (i < 0) return; stack.splice(i, 1); w.classList.add('out'); setTimeout(() => w.remove(), 200); onClose?.(v); } }; w.addEventListener('click', e => { const q = e.target.closest('[data-d]'); if (q) { if (q.dataset.d === 'x') return d.close(null); const b = buttons[+q.dataset.d]; const r = b.fn?.(d); if (r !== false) d.close(b.value ?? +q.dataset.d); return; } const a = e.target.closest('[data-da]'); if (a) { const [n, ...p] = a.dataset.da.split(':'); acts[n]?.(d, ...p); return; } if (e.target === w && close) d.close(null); }); $('#dialogs').append(w); stack.push(d); return d;
}
export const confirmDlg = (title, html, ok = 'Ja', cls = 'gold') => new Promise(r => dialog({ title, html, buttons: [{ label: 'Abbrechen', value: false }, { label: ok, cls, value: true }], onClose: v => r(!!v) }));
export const topDialog = () => stack[stack.length - 1];
