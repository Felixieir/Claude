// Platzieren, Verschieben, Verbessern, Verkaufen
import { G, world, pay, canPay, stat, statMax, gain } from './ctx.js';
import { emit } from '../core/bus.js'; import { BUILDINGS, tierOf } from '../data/buildings.js'; import { REGIONS } from '../data/regions.js';
import { cut, mul, add } from './stats.js'; import { geoCost, geoMax, safe, powSafe } from '../core/num.js'; import { center, footprint } from './path.js'; import { N } from './terrain.js';
export const castleLvl = () => G.castle ? G.castle.lvl : 1;
export const countOf = t => world().b.reduce((a, b) => a + (b.t === t), 0);
export const maxOf = t => BUILDINGS[t].max(castleLvl());
export const unlocked = t => { const d = BUILDINGS[t]; if (d.region && d.region !== G.s.region) return false; return castleLvl() >= d.castle; };
export const levelCap = t => t === 'castle' ? 1e5 : castleLvl() * 10;
const paid = t => { const d = BUILDINGS[t]; return !(d.line); };
/** Kosten für das nächste Exemplar */
/** Die erste Holzfällerhütte ist kostenlos, damit niemand ohne Holz feststeckt */
const gift = (t, n) => t === 'lumber' && n === 0;
export function buildCost(t) { if (gift(t, countOf(t))) return {}; const d = BUILDINGS[t], n = countOf(t), m = cut('cost.build', .1) * (d.line ? 1 : powSafe(t === 'house' ? 1.28 : d.tower ? 1.7 : 2.4, Math.max(0, n - (t === 'castle' ? 1 : 0)))), o = {}; for (const r in d.cost) o[r] = Math.ceil(d.cost[r] * m); return o; }
export const lvlOf = b => { const s = BUILDINGS[b.t].sharedLevel; return s ? world().wallLvl : b.lvl; };
const upBase = t => t === 'castle' ? 1 : .8;
/** Kosten für n Stufen ab Stufe lvl. Zusätzlich kostet jede Stufe Gold. */
export function upCost(b, n = 1) { const d = BUILDINGS[b.t], l = lvlOf(b), m = cut('cost.up', .15) * upBase(b.t) * (d.sharedLevel ? 12 : 1), o = {}; let gold = d.cost.gold || 0; for (const r in d.cost) { if (r !== 'gold') { o[r] = Math.ceil(geoCost(d.cost[r] * m, d.g, l, n)); gold += d.cost[r] * .12; } } o.gold = Math.ceil(geoCost(Math.max(6, gold) * m, d.g, l, n)); return o; }
export function upMax(b) { const d = BUILDINGS[b.t], l = lvlOf(b), room = levelCap(b.t) - l; let n = room; if (n <= 0) return 0; const c1 = upCost(b, 1); for (const r in c1) n = Math.min(n, geoMax(c1[r] / powSafe(d.g, l), d.g, l, G.s.res[r])); while (n > 0 && !canPay(upCost(b, n))) n--; return n; }
/** Tatsächliche Stückzahl für Kaufmodus 1/10/25/100/'max' */
export function buyN(b, mode) { const room = levelCap(b.t) - lvlOf(b); if (mode === 'max') return Math.max(1, Math.min(room, upMax(b))); return Math.max(1, Math.min(mode, room)); }
export function upgrade(b, mode = 1, silent) {
  const d = BUILDINGS[b.t]; if (d.noUp || b.done < 1) return false; const room = levelCap(b.t) - lvlOf(b); if (room <= 0) return false; const n = buyN(b, mode); if (!pay(upCost(b, n))) return false;
  const t0 = tierOf(lvlOf(b)); if (d.sharedLevel) world().wallLvl += n; else b.lvl += n; const t1 = tierOf(lvlOf(b)); stat('blevels', n); statMax('maxLevel', lvlOf(b)); G.dirty = true; refreshHp(b);
  emit('upgraded', b, n, t1 > t0); if (!silent) emit('sfx', t1 > t0 ? 'levelup' : 'upgrade', b); if (b.t === 'castle') emit('castleLevel', b.lvl); return true;
}
export const hpOf = b => { const d = BUILDINGS[b.t], l = lvlOf(b); const base = d.hp * powSafe(1.085, l - 1) * (1 + (l - 1) * .12); return safe(base * (b.t === 'castle' ? mul('hp.castle') : d.sharedLevel ? mul('hp.wall') : mul('hp.build'))); };
export function refreshHp(b) { const m = hpOf(b); const f = b.max ? b.hp / b.max : 1; b.max = m; b.hp = safe(m * f); if (b.broken && f < 1) return; }
export function canPlace(t, x, z, r, ignore = 0) {
  if (!ignore) { if (!unlocked(t)) return 'Noch nicht freigeschaltet'; if (countOf(t) >= maxOf(t)) return 'Höchstzahl erreicht'; }
  return G.grid.free(t, x, z, r, ignore);
}
export function addBuilding(t, x, z, r, lvl = 1, done = 1) {
  const w = world(), b = { id: w.uid++, t, x, z, r, lvl, done, hp: 1, max: 1 }; const [fw, fd] = footprint(t, r);
  for (let j = z; j < z + fd; j++) for (let i = x; i < x + fw; i++) { const o = G.grid.own[j * N + i]; if (o) { const p = w.b.find(q => q.id === o); if (p && (p.t === 'road' || p.t === 'wall')) removeRaw(p); } }
  w.b.push(b); G.grid.set(b, true); b.max = hpOf(b); b.hp = b.max; if (t === 'castle') G.castle = b; emit('placed', b); G.dirty = true; return b;
}
function removeRaw(b) { const w = world(), i = w.b.indexOf(b); if (i >= 0) w.b.splice(i, 1); G.grid.set(b, false); emit('removed', b); G.dirty = true; }
export function build(t, x, z, r, free) {
  const e = canPlace(t, x, z, r); if (e) return e; if (!free && !pay(buildCost(t))) return 'Zu wenig Ressourcen';
  const b = addBuilding(t, x, z, r, 1, BUILDINGS[t].line ? 1 : 0); stat('built'); if (t === 'wall' || t === 'gate') stat('walls'); stat('b_' + t); emit('sfx', 'place', b); saveBlueprint(); return b;
}
export function moveB(b, x, z, r) { const e = G.grid.free(b.t, x, z, r, b.id); if (e) return e; const w = world(); G.grid.set(b, false); const [fw, fd] = footprint(b.t, r); for (let j = z; j < z + fd; j++) for (let i = x; i < x + fw; i++) { const o = G.grid.own[j * N + i]; if (o) { const p = w.b.find(q => q.id === o); if (p) removeRaw(p); } } b.x = x; b.z = z; b.r = r; G.grid.set(b, true); emit('moved', b); emit('sfx', 'place', b); saveBlueprint(); return null; }
export function sellValue(b) { const d = BUILDINGS[b.t], o = {}, g = gift(b.t, countOf(b.t) - 1); for (const r in d.cost) o[r] = Math.floor((g ? 0 : d.cost[r] * .5) + (d.sharedLevel || d.noUp ? 0 : geoCost(d.cost[r] * .8 * .35, d.g, 1, b.lvl - 1))); return o; }
export function sell(b) { if (BUILDINGS[b.t].noSell) return false; const v = sellValue(b); for (const r in v) if (v[r] > 0) gain(r, v[r]); removeRaw(b); emit('sfx', 'sell', b); saveBlueprint(); return true; }
export const byId = id => world().b.find(b => b.id === id);
/** Bauplan für den automatischen Wiederaufbau nach Prestige */
export function saveBlueprint() { const w = world(); if (!w.rebuild) w.blueprint = w.b.filter(b => b.t !== 'castle').map(b => [b.t, b.x, b.z, b.r]); }
export function rebuildStep() { // ein Gebäude aus dem Bauplan nachbauen
  const w = world(); if (!w.rebuild?.length) { if (w.rebuild) { w.rebuild = null; saveBlueprint(); } return false; }
  for (let i = 0; i < Math.min(w.rebuild.length, 40); i++) { const [t, x, z, r] = w.rebuild[i]; if (G.grid.free(t, x, z, r)) { if (G.grid.own[z * N + x]) { w.rebuild.splice(i, 1); return true; } continue; } if (!unlocked(t) || countOf(t) >= maxOf(t)) continue; if (!canPay(buildCost(t))) continue; w.rebuild.splice(i, 1); const b = build(t, x, z, r); return typeof b === 'object'; }
  return false;
}
export const posOf = b => center(b);
