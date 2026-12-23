// Sammelt alle Wirkungen (Upgrades, Forschung, Segen, Erfolge, Gebäude, Helden, Items, Region) zu Multiplikatoren.
import { G, world } from './ctx.js';
import { UPGRADES } from '../data/upgrades.js'; import { RESEARCH } from '../data/research.js'; import { BOONS } from '../data/boons.js'; import { ACHIEVEMENTS } from '../data/achievements.js';
import { REGIONS } from '../data/regions.js'; import { BUILDINGS } from '../data/buildings.js'; import { HEROES, TALENTS, RARITY } from '../data/heroes.js'; import { parseFx } from '../data/effects.js';
import { powSafe, safe, clamp } from '../core/num.js';
const ACH = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
let A = {}, P = {}, F = {};
const put = (e, n) => { if (e.m === 'f') { if (n > 0) F[e.k] = true; } else if (e.m === '*') P[e.k] = safe((P[e.k] ?? 1) * powSafe(e.v, n)); else A[e.k] = (A[e.k] || 0) + e.v * n; };
const apply = (str, n = 1) => { if (str && n > 0) for (const e of parseFx(str)) put(e, n); };
/** Summe additiver Boni (für Chancen und absolute Zahlen) */
export const add = k => A[k] || 0;
/** Gesamtmultiplikator (1 + Summe) × Produkt */
export const mul = k => safe(Math.max(.05, 1 + (A[k] || 0)) * (P[k] ?? 1));
export const flag = k => !!F[k];
export const autoOn = k => !!F['auto.' + k] && G.s.auto[k] !== false;
export const cut = (k, min = .2) => clamp(mul(k), min, 1e9);
export function itemFx(it) { return it.aff.filter(a => !a[0].startsWith('self.')); }
export const itemPower = it => RARITY[it.rar].mul * (1 + .12 * (it.lvl - 1)) * (1 + .5 * (it.star || 0));
export function recompute() {
  A = {}; P = {}; F = {}; const s = G.s; if (!s) return;
  for (const id in s.up) if (UPGRADES[id]) apply(UPGRADES[id].fx, s.up[id]);
  for (const id in s.research) if (RESEARCH[id]) apply(RESEARCH[id].fx, s.research[id]);
  for (const id in s.boons) if (BOONS[id]) apply(BOONS[id].fx, s.boons[id]);
  for (const id in s.ach) if (ACH[id]) apply(ACH[id].fx, 1);
  apply(REGIONS[s.region].fx, 1);
  for (const b of world().b) { const d = BUILDINGS[b.t]; if (d.fx && b.done >= 1) apply(d.fx, b.lvl); }
  const ip = 1 + (A['item.pow'] || 0), ipp = (P['item.pow'] ?? 1) * ip;
  for (const id in s.heroes) { const h = s.heroes[id], d = HEROES[id], on = s.team.includes(id); const n = (1 + (h.stars || 0) * .5) * (on ? 1 : .25); for (const e of parseFx(d.passive[1])) { if (e.m === '*') P[e.k] = safe((P[e.k] ?? 1) * (1 + (e.v - 1) * n)); else A[e.k] = (A[e.k] || 0) + e.v * n; } if (on) { TALENTS[d.cls].forEach(([, list], bi) => list.forEach((t, ti) => { const l = h.tal?.[bi * 4 + ti] || 0, f = t.split('|')[1]; if (l && f.startsWith('fx:')) apply(f.slice(3), l); })); for (const slot in h.eq || {}) { const it = s.items.find(i => i.id === h.eq[slot]); if (it) for (const [k, v] of itemFx(it)) A[k] = (A[k] || 0) + v * itemPower(it) * ipp; } } }
  const p = s.prest.n; // jede Wiedergeburt stärkt dauerhaft ein wenig
  P['prod.all'] = safe((P['prod.all'] ?? 1) * (1 + p[0] * .1) * powSafe(2, p[1]) * powSafe(5, p[2]) * powSafe(20, p[3])); P['dmg.all'] = safe((P['dmg.all'] ?? 1) * (1 + p[0] * .1) * powSafe(2, p[1]) * powSafe(5, p[2]) * powSafe(20, p[3]));
  for (const v of s.vill) if (v.tal === 'gold') A['prod.gold'] = (A['prod.gold'] || 0) + .03; else if (v.tal === 'wise') A['prod.fp'] = (A['prod.fp'] || 0) + .04; else if (v.tal === 'lucky') A['loot.rare'] = (A['loot.rare'] || 0) + .02;
  for (const b of G.buffs) if (b.fx) apply(b.fx, 1);
  G.dirty = false;
}
/** Selbst-Werte eines Helden (Talente + Ausrüstung) */
export function selfStats(id) {
  const s = G.s, h = s.heroes[id], d = HEROES[id], o = { dmg: 0, as: 0, hp: 0, crit: 0, ab: 0, ult: 0, steal: 0, armor: 0, regen: 0, cd: 0, xp: 0, move: 0 };
  TALENTS[d.cls].forEach(([, list], bi) => list.forEach((t, ti) => { const l = h.tal?.[bi * 4 + ti] || 0, m = /^self\.(\w+)([+-][\d.]+)/.exec(t.split('|')[1]); if (l && m) o[m[1]] += parseFloat(m[2]) * l; }));
  const ip = mul('item.pow'); for (const slot in h.eq || {}) { const it = s.items.find(i => i.id === h.eq[slot]); if (it) for (const [k, v] of it.aff) if (k.startsWith('self.')) o[k.slice(5)] += v * itemPower(it) * ip; }
  return o;
}
