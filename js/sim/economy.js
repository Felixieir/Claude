// Produktion, Ketten, Bevölkerung, Markt
import { G, world, gain, stat, statMax, pay } from './ctx.js'; import { emit } from '../core/bus.js';
import { BUILDINGS, levelPower, milesReached } from '../data/buildings.js'; import { RES, RES_IDS } from '../data/resources.js'; import { REGIONS } from '../data/regions.js'; import { parseFx } from '../data/effects.js';
import { mul, add, flag, autoOn } from './stats.js'; import { safe, clamp, powSafe } from '../core/num.js';
const TRADE = RES_IDS.filter(r => RES[r].price > 0);
export const happyMul = () => .75 + G.s.happy / 200;
export const popBase = b => { const d = BUILDINGS[b.t]; return d.pop ? d.pop * (1 + (b.lvl - 1) * .5) * powSafe(1.3, milesReached(b.lvl)) : 0; };
export function staffing() { return G.jobs ? clamp(.5 + .5 * Math.sqrt(G.s.pop / G.jobs), .5, 1.25) : 1; }
/** Produktion eines Gebäudes pro Sekunde (ohne Ketten-Engpass) */
export function prodOf(b, lvl = b.lvl, cx = {}) {
  const d = BUILDINGS[b.t], out = {}, k = levelPower(lvl) * (cx.h ?? happyMul()) * (cx.s ?? staffing()) * (b.wb || 1) * mul('prod.all'), ch = d.cons ? mul('chain.eff') : 1;
  for (const r in d.prod || {}) out[r] = safe(d.prod[r] * k * mul('prod.' + r) * ch * (r[1] === '_' ? mul('gain.relic') : 1)); return out;
}
export const consOf = (b, lvl = b.lvl) => { const d = BUILDINGS[b.t], out = {}; for (const r in d.cons || {}) out[r] = d.cons[r] * levelPower(lvl) * Math.pow(mul('prod.all'), .5); return out; };
/** Berechnet alle Raten der aktiven Welt neu */
export function computeRates(dt = 1) {
  const s = G.s, w = world(), gross = {}, need = {}, list = []; let cap = 3, jobs = 0, army = 4;
  const cx = { h: happyMul(), s: staffing() };
  for (const b of w.b) { const d = BUILDINGS[b.t]; if (b.done < 1) continue; if (d.pop) cap += popBase(b); if (d.army) army += d.army * (1 + Math.floor(b.lvl / 10) * .25); if (b.broken || b.off) { b.eff = 0; continue; } if (d.workers) jobs += d.workers + Math.floor(b.lvl / 10); if (d.prod || d.cons) list.push([b, prodOf(b, b.lvl, cx), d.cons ? consOf(b) : null]); }
  G.popCap = Math.floor(cap * mul('pop.cap')); G.jobs = jobs; G.armyCap = Math.floor(army + add('army.cap'));
  for (const [b, p, c] of list) { if (!c) for (const r in p) gross[r] = (gross[r] || 0) + p[r]; else for (const r in c) need[r] = (need[r] || 0) + c[r]; }
  // Ketten: Rohstoffverbrauch nach Verfügbarkeit drosseln (zwei Durchläufe für mehrstufige Ketten)
  const f = {}; let made = { ...gross }; for (let it = 0; it < 3; it++) { for (const r in need) f[r] = clamp((s.res[r] / Math.max(dt, .25) + (made[r] || 0)) / need[r], 0, 1); made = { ...gross }; for (const [b, p, c] of list) if (c) { let e = 1; for (const r in c) e = Math.min(e, f[r]); b.eff = e; for (const r in p) made[r] = (made[r] || 0) + p[r] * e; } }
  const net = { ...made }; for (const [b, , c] of list) { if (!c) b.eff = 1; else for (const r in c) net[r] = (net[r] || 0) - c[r] * b.eff; }
  const tax = s.pop * .06 * mul('tax') * mul('prod.gold') * mul('prod.all') * cx.h; net.gold = (net.gold || 0) + tax; made.gold = (made.gold || 0) + tax; G.tax = tax;
  net.food = (net.food || 0) - s.pop * .035; // Verpflegung
  const col = add('colony') + .25; for (const id in s.worlds) if (id !== s.region && s.worlds[id].rate) for (const r in s.worlds[id].rate) { const v = safe(s.worlds[id].rate[r] * col); net[r] = (net[r] || 0) + v; made[r] = (made[r] || 0) + v; }
  for (const r in net) net[r] = safe(net[r]); G.rates = net; G.gross = made; return net;
}
let acc = 0, bub = 0;
export function tickEconomy(dt) {
  acc += dt; if (acc >= .25 || G.dirty) { computeRates(acc || .25); acc = 0; }
  const s = G.s, R = G.rates; for (const r in R) { const v = R[r] * dt; if (v > 0) { s.res[r] = safe(s.res[r] + v); if (r === 'gold') stat('goldTotal', v); } else if (v < 0) s.res[r] = Math.max(0, s.res[r] + v); }
  // Bevölkerung wächst, solange Nahrung da ist
  const hungry = s.res.food <= 0 && R.food < 0; s.pop = clamp(s.pop + (s.pop < G.popCap ? (hungry ? -.02 : 1) * (.05 + G.popCap / 90) * dt : -(s.pop - G.popCap) * .1 * dt), 1, 1e15); statMax('pop', Math.floor(s.pop));
  let target = 50 + add('pop.happy') + (hungry ? -30 : 5) + (R.bread > 0 ? 5 : 0) - Math.min(15, (world().fails || 0) * 5); if (s.pop > G.jobs * 2.2 + 6) target -= 6; s.happy += (clamp(target, 0, 100) - s.happy) * Math.min(1, dt * .03);
  // Sammelblasen
  bub += dt; if (bub > 1) { bub = 0; for (const b of world().b) if (BUILDINGS[b.t].prod && b.done >= 1 && !b.broken && !b.off && b.eff > 0) { b.bub = (b.bub || 0) + 1; if (b.bub >= 14 && autoOn('collect')) collect(b, true); } }
}
export const bubbleReady = b => (b.bub || 0) >= 10;
export function collect(b, auto) { const n = Math.min(b.bub || 0, 60); if (n < 8) return null; b.bub = 0; const p = prodOf(b), g = {}; let main = null; for (const r in p) { g[r] = p[r] * n * .35 * mul('click') * (b.eff ?? 1); gain(r, g[r]); if (!main) main = r; } if (!auto) stat('collects'); else stat('collectsAuto'); emit('collected', b, main, g[main]); if (!auto) emit('sfx', 'collect', b); return g; }
// ── Markt ──
export function tickMarket(dt) { const m = G.s.market; m.t -= dt; if (m.t > 0) return; m.t = 20; for (const r of TRADE) { const o = m.mul[r] ?? 1; m.last = m.last || {}; m.last[r] = o; m.mul[r] = clamp(o + (1 - o) * .18 + (Math.random() - .5) * .42, .45, 2.2); } emit('market'); autoTrade(); }
export const hasMarket = () => world().b.some(b => b.t === 'market' && b.done >= 1);
export const priceBuy = r => RES[r].price * (G.s.market.mul[r] ?? 1) * 1.35; export const priceSell = r => RES[r].price * (G.s.market.mul[r] ?? 1) * .8 * mul('market.price');
export function trade(r, amount, buy, auto) { amount = safe(amount); if (!(amount > 0)) return false; const s = G.s; if (buy) { const c = amount * priceBuy(r); if (s.res.gold < c) return false; s.res.gold -= c; s.res[r] = safe(s.res[r] + amount); } else { if (s.res[r] < amount) return false; s.res[r] -= amount; gain('gold', amount * priceSell(r)); } if (!auto) { stat('trades'); emit('sfx', 'coin'); } else stat('tradesAuto'); return true; }
/** Regeln: market.rules[r] = {sell:0–1 Anteil bei hohem Kurs} oder {buy:true} */
export function autoTrade() { if (!autoOn('trade') || !hasMarket()) return; const m = G.s.market; for (const r in m.rules) { const q = m.rules[r], k = m.mul[r] ?? 1; if (q === 'sell' && k >= 1.15) trade(r, G.s.res[r] * .25, false, true); else if (q === 'buy' && k <= .85) trade(r, G.s.res.gold * .08 / priceBuy(r), true, true); } }
/** Zinsen am Morgen */
export function bankInterest() { const n = world().b.filter(b => b.t === 'bank' && b.done >= 1); if (!n.length) return 0; const cap = Math.max(G.gross.gold || 0, 1) * 120, v = Math.min(G.s.res.gold * .02 * mul('bank.rate'), cap * mul('bank.rate')); gain('gold', v); return v; }
export { TRADE };
