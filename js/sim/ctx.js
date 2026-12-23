// Gemeinsamer Laufzeit-Kontext der Simulation. G.s = Spielstand, G.w = aktive Welt
import { newState, newWorld } from '../core/state.js';
import { safe } from '../core/num.js';
export const G = {
  s: null, terrain: null, grid: null, time: 0, paused: false, headless: false,
  enemies: [], units: [], projs: [], towers: [], zones: [], spawnQ: [], byId: new Map(), nextE: 1, castleHp: 0, castleMax: 1, shield: 0, castle: null,
  rates: {}, gross: {}, popCap: 3, jobs: 0, armyCap: 0, dirty: true, waveInfo: null, buffs: [], boss: null,
};
export const res = () => G.s.res;
export const world = () => G.s.worlds[G.s.region];
export function setState(s) { G.s = s; if (!s.worlds[s.region]) s.worlds[s.region] = newWorld(); G.dirty = true; }
export function stat(k, n = 1) { const t = G.s.stats; t[k] = safe((t[k] || 0) + n); }
export function statMax(k, n) { const t = G.s.stats; if (!(t[k] >= n)) t[k] = safe(n); }
export function gain(r, n) { if (!(n > 0)) return 0; G.s.res[r] = safe(G.s.res[r] + n); if (r === 'gold') stat('goldTotal', n); return n; }
export function canPay(cost, mul = 1) { for (const r in cost) if (G.s.res[r] < cost[r] * mul * .999999) return false; return true; }
export function pay(cost, mul = 1) { if (!canPay(cost, mul)) return false; for (const r in cost) G.s.res[r] = Math.max(0, safe(G.s.res[r] - cost[r] * mul)); return true; }
export { newState, newWorld };
