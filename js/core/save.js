// Speichern: IndexedDB mit localStorage-Spiegel, Prüfsumme, drei rotierende Sicherungen je Platz
import { migrate, SAVE_VERSION } from './state.js';
const DB = 'eternal-kingdom', ST = 'saves', LS = 'ek:'; let dbp = null;
const open = () => dbp ||= new Promise(res => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); setTimeout(() => res(null), 3000); } catch { res(null); } });
const tx = async (m, f) => { const d = await open(); if (!d) return undefined; return new Promise(res => { try { const t = d.transaction(ST, m), q = f(t.objectStore(ST)); let v; if (q) q.onsuccess = () => { v = q.result; }; t.oncomplete = () => res(v === undefined ? true : v); t.onerror = t.onabort = () => res(undefined); } catch { res(undefined); } }); };
const ls = { get: k => { try { return JSON.parse(localStorage.getItem(LS + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem(LS + k); } catch {} } };
export function hash(s) { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b); b = b << 13 | b >>> 19; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const SKIP = new Set(['rt', 'cx', 'cz', 'gy', 'rad', 'top', 'mz', 'aim', 'fired', 'hitT', 'eff', 'site', 'px', 'pz']);
export const serialize = s => JSON.stringify(s, (k, v) => SKIP.has(k) ? undefined : v);
export function pack(s) { s.last = Date.now(); const data = serialize(s); return { game: 'eternal-kingdom', v: SAVE_VERSION, t: s.last, sum: hash(data), meta: { name: s.name, wave: s.best, run: s.run.best, era: s.era, region: s.region, prest: s.prest.n.slice(), time: s.stats.playtime || 0, castle: s.worlds[s.region].b.find(b => b.t === 'castle')?.lvl || 1 }, data }; }
export function unpack(w) { if (!w || typeof w.data !== 'string') throw new Error('Datei enthält keinen Spielstand'); if (hash(w.data) !== w.sum) throw new Error('Prüfsumme stimmt nicht – der Spielstand ist beschädigt'); return migrate(JSON.parse(w.data)); }
const ok = w => { try { unpack(w); return true; } catch { return false; } };
let lastBak = 0;
const rotate = async (k, w) => { const b1 = await tx('readonly', o => o.get(k + '_b1')), b2 = await tx('readonly', o => o.get(k + '_b2')); if (b2 && b2 !== true) await tx('readwrite', o => o.put(b2, k + '_b3')); if (b1 && b1 !== true) await tx('readwrite', o => o.put(b1, k + '_b2')); await tx('readwrite', o => o.put(w, k + '_b1')); };
/** Legt den Zustand sofort als Sicherung ab (vor Import oder Wiederherstellen) */
export const snapshot = (slot, s) => rotate('slot' + slot, pack(s));
/** Schreibt den Spielstand; alle 5 Minuten rückt der vorige Stand in die Sicherungen */
export async function save(slot, s, sync) {
  const w = pack(s), k = 'slot' + slot; const l = ls.set(k, w); if (sync) { tx('readwrite', o => o.put(w, k)); return l; }
  if (Date.now() - lastBak > 3e5) { lastBak = Date.now(); const old = await tx('readonly', o => o.get(k)); if (old && old !== true && ok(old)) await rotate(k, old); }
  const d = await tx('readwrite', o => o.put(w, k)); return !!(d || l);
}
const raw = async k => { const a = await tx('readonly', o => o.get(k)), b = ls.get(k); const c = [a, b].filter(x => x && x !== true && x.data); c.sort((x, y) => (y.t || 0) - (x.t || 0)); return c; };
/** Lädt den neuesten gültigen Stand, fällt bei Schäden auf Sicherungen zurück */
export async function load(slot) { const k = 'slot' + slot; let bad = 0; for (const w of await raw(k)) { try { return { s: unpack(w), from: 'main', t: w.t, bad }; } catch { bad++; } } for (const b of ['_b1', '_b2', '_b3']) for (const w of await raw(k + b)) { try { return { s: unpack(w), from: 'backup', t: w.t, bad }; } catch { bad++; } } if (bad) throw new Error('Spielstand und alle Sicherungen sind beschädigt'); return null; }
export async function list() { const o = []; for (let i = 1; i <= 5; i++) { const r = await raw('slot' + i); const g = r.find(ok); o.push(g ? { slot: i, meta: g.meta, t: g.t } : r.length ? { slot: i, broken: true } : { slot: i }); } return o; }
export async function backups(slot) { const o = []; for (const b of ['_b1', '_b2', '_b3']) { const r = (await raw('slot' + slot + b)).find(ok); if (r) o.push({ key: b, t: r.t, meta: r.meta, w: r }); } return o; }
export async function remove(slot) { const k = 'slot' + slot; for (const x of ['', '_b1', '_b2', '_b3']) { ls.del(k + x); await tx('readwrite', o => o.delete(k + x)); } }
export const exportText = s => JSON.stringify(pack(s)); export const importText = t => { let w; try { w = JSON.parse(t.trim()); } catch { throw new Error('Das ist keine gültige JSON-Datei'); } return w && w.res && w.worlds ? migrate(w) : unpack(w); };
export const pref = { get: k => ls.get('p_' + k), set: (k, v) => ls.set('p_' + k, v) };
