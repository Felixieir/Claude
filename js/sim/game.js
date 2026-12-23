// Spielablauf: Uhr, Wellen, Automatik, Offline, Weltwechsel
import { G, world, setState, gain, pay, canPay, stat, statMax, newState, newWorld } from './ctx.js'; import { emit, on } from '../core/bus.js'; import { clamp, safe, powSafe } from '../core/num.js';
import { makeTerrain, N, HALF, TILE } from './terrain.js'; import { makeGrid, center, footprint } from './path.js'; import { recompute, add, mul, flag, autoOn, cut } from './stats.js'; import { computeRates, tickEconomy, tickMarket, bankInterest } from './economy.js'; import { tickVillagers } from './villagers.js';
import { stepCombat, spawnEnemy, syncArmy, refreshStats, repairAll, armyUsed } from './combat.js'; import { addBuilding, castleLvl, upgrade, upCost, levelCap, lvlOf, rebuildStep, buildCost, hpOf } from './buildings.js'; import { waveCount, hpScale, goldScale } from './scale.js';
import { ENEMIES, ENEMY_IDS, BOSSES, ELITE_AFFIXES } from '../data/enemies.js'; import { REGIONS, REGION_IDS } from '../data/regions.js'; import { BUILDINGS } from '../data/buildings.js'; import { UPGRADES, UP_IDS } from '../data/upgrades.js'; import { RESEARCH_IDS, RESEARCH } from '../data/research.js'; import { UNIT_IDS, UNITS } from '../data/units.js'; import { MAIN } from '../data/missions.js';
import { giveXp, makeItem, addItem, addHero } from './heroes.js'; import { offerBoons, pickBoon, checkAch, fillSide, buyUpg, upgCost, reqOk, upgRoom, doResearch, resState, resCost, train, unitUnlocked, upUnit, unitUpCost } from './progress.js'; import { tickEvents, tickChests, startExp, claimExp, expSlots, EXP, expOpen, conquer } from './worldsim.js'; import { BOONS } from '../data/boons.js';
import { mulberry, weighted } from '../core/rng.js';
export const DAY = 38, SPAWN_T = 14;
const treesIn = (b, gone) => { const [w, d] = footprint(b.t, b.r), [cx, cz] = center(b), m = b.t === 'road' ? .1 : .7; for (const t of G.terrain.trees) if (Math.abs(t.x - cx) < w + m && Math.abs(t.z - cz) < d + m) t.gone = gone; };
/** Aktive Region laden (Terrain, Raster, Schloss) */
export function loadWorld() {
  const s = G.s, id = s.region; G.terrain = makeTerrain(id); G.grid = makeGrid(G.terrain); G.enemies.length = 0; G.units.length = 0; G.projs.length = 0; G.zones.length = 0; G.spawnQ.length = 0; G.boss = null; G.shield = 0; const w = world(); G.castle = null;
  for (const b of w.b) { b.max = b.max || 1; b.down = false; b.broken = false; G.grid.set(b, true); treesIn(b, true); if (b.t === 'castle') G.castle = b; }
  if (!G.castle) { addBuilding('castle', N / 2 - 2, N / 2 - 2, 0, 1 + (w.init ? 0 : 0) + add('start.castle')); if (id === 'green' && !w.rebuild && !s.prest.n[0] && !w.blueprint.length) addBuilding('road', N / 2, N / 2 + 3, 0); w.init = true; }
  recompute(); G.castleMax = 1; repairAll(); computeRates(); refreshStats(); G.armyDirty = false; syncArmy(true); s.clock.phase = 'day'; s.clock.t = 0; planWave(); emit('world', id);
}
on('placed', b => { if (G.terrain) treesIn(b, true); }); on('removed', b => treesIn(b, false)); on('moved', () => { for (const t of G.terrain.trees) t.gone = false; for (const b of world().b) treesIn(b, true); });
export function travel(id) { const s = G.s; if (!s.regions[id] || id === s.region) return false; const w = world(); computeRates(); w.rate = {}; for (const r in G.rates) if (G.rates[r] > 0) w.rate[r] = localRate(r); s.region = id; if (!s.worlds[id]) s.worlds[id] = newWorld(); s.vill.forEach(v => delete v.rt); loadWorld(); return true; }
const localRate = r => { let v = G.rates[r]; const col = add('colony') + .25; for (const id in G.s.worlds) if (id !== G.s.region && G.s.worlds[id].rate?.[r]) v -= G.s.worlds[id].rate[r] * col; return Math.max(0, safe(v)); };
// ── Wellen ──
export const nextWave = () => world().wave + 1;
export const bossFor = w => { const reg = REGIONS[G.s.region]; if (w % 50 === 0) return w % 100 === 0 ? 'xalthor' : 'terragor'; const k = w / 10; if (k % 2 === 1 || !reg) return reg.boss; const l = Object.keys(BOSSES).filter(b => !BOSSES[b].world && b !== reg.boss); return l[(Math.floor(k / 2) - 1 + reg.order) % l.length]; };
/** Zusammensetzung der nächsten Welle (deterministisch je Region+Welle, damit die Vorschau stimmt) */
export function planWave() {
  const w = nextWave(), reg = REGIONS[G.s.region], r = mulberry(w * 7919 + reg.order * 131), av = ENEMY_IDS.filter(e => ENEMIES[e].from <= w), rec = av.slice(-5), n = waveCount(w), bossW = w % 10 === 0, eliteW = w % 5 === 0 && !bossW, types = {}; const pool = [];
  const kinds = Math.min(av.length, 2 + Math.floor(r() * 2) + (w > 20 ? 1 : 0)); const cand = av.slice(); while (pool.length < kinds) { const e = weighted(cand, x => ENEMIES[x].w * (rec.includes(x) ? 1.6 : 1) * (reg.enemies?.[x] || 1) * (x === 'goblin' && w > 25 ? .4 : 1), r); pool.push(e); cand.splice(cand.indexOf(e), 1); }
  let budget = n * (bossW ? .55 : 1) * 34; for (let g = 0; g < 200 && budget > 0; g++) { const e = weighted(pool, x => 1 / Math.pow(ENEMIES[x].hp, .55), r); types[e] = (types[e] || 0) + 1; budget -= 34 * Math.pow(ENEMIES[e].hp / 34, .62); }
  const dirs = [], ns = G.terrain.spawns.length; const nd = Math.min(ns, 1 + Math.floor(w / 6)); const a = [...Array(ns).keys()]; while (dirs.length < nd) dirs.push(a.splice(Math.floor(r() * a.length), 1)[0]);
  G.waveInfo = { w, types, boss: bossW ? bossFor(w) : null, elite: eliteW ? { t: weighted(pool, x => ENEMIES[x].hp, r), a: ELITE_AFFIXES[Math.floor(r() * ELITE_AFFIXES.length)] } : null, dirs, n: Object.values(types).reduce((x, y) => x + y, 0) + (bossW ? 1 : 0) + (eliteW ? 1 : 0) }; return G.waveInfo;
}
export function startNight() {
  const s = G.s, c = s.clock; if (c.phase === 'night') return; const p = planWave(); c.phase = 'night'; c.t = 0; G.lost = false; G.castleHit = false; G.lootG = 0; G.spawned = 0; refreshStats(); syncArmy(true); repairAll(); G.shield = G.castleMax * add('shield');
  const q = []; for (const t in p.types) for (let i = 0; i < p.types[t]; i++) q.push({ t }); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[q[i], q[j]] = [q[j], q[i]]; } q.forEach((e, i) => { e.at = 1 + i / q.length * SPAWN_T; e.sp = p.dirs[i % p.dirs.length]; }); if (p.elite) q.push({ t: p.elite.t, at: SPAWN_T * .55, sp: p.dirs[0], elite: p.elite.a }); if (p.boss) q.push({ t: p.boss, at: 3, sp: p.dirs[0], boss: true }); q.sort((a, b) => a.at - b.at); G.spawnQ = q; G.total = q.length;
  for (let i = 0; i < add('meteor'); i++) G.metQ = (G.metQ || 0) + 1; G.metT = 6; emit('night', p); emit('sfx', p.boss ? 'boss' : 'horn');
}
function endNight(won) {
  const s = G.s, c = s.clock, w = world(), p = G.waveInfo; c.phase = 'day'; c.t = 0; G.zones.length = 0; G.projs.length = 0; G.spawnQ.length = 0; G.boss = null; G.metQ = 0; const rew = {};
  if (won) {
    const dur = G.nightT || 99, skip = add('wave.skip'), fast = dur < SPAWN_T + 9 && !p.boss; let jump = fast ? Math.floor(skip) : 0; if (jump) { const nx = Math.ceil((p.w + 1) / 10) * 10; jump = skip > 12 ? jump : Math.min(jump, nx - p.w - 1); } w.wave = p.w + jump; w.best = Math.max(w.best, w.wave); w.fails = 0; s.run.best = Math.max(s.run.best, w.wave); s.best = Math.max(s.best, w.wave); statMax('bestWave', s.best); stat('waves', 1 + jump); if (!G.castleHit) stat('perfect');
    const reg = REGIONS[s.region], g = 22 * goldScale(p.w) * reg.loot * mul('loot.gold') * mul('loot.all') * (1 + jump * .6) * (p.boss ? 4 : p.elite ? 2 : 1); rew.gold = gain('gold', g) + (G.lootG || 0); if (p.w > 3) rew.fp = gain('fp', (1 + p.w * .25) * powSafe(1.03, Math.min(p.w, 6000)) * mul('loot.fp') * (1 + jump * .5)); if (jump && p.w > 7) gain('souls', 1.5 * jump * Math.sqrt(p.w) * powSafe(1.02, Math.min(p.w, 12000)) * mul('loot.souls') * mul('loot.all')); if (reg.build) rew['r_' + s.region] = gain('r_' + s.region, (p.boss ? 3 : .4) * mul('gain.relic'));
    giveXp(14 * Math.pow(p.w, 1.15) * (p.boss ? 3 : 1) * (1 + jump)); const items = []; const ch = (p.boss ? 1 : p.elite ? .55 : .1) * mul('loot.item'); for (let k = ch; k > 0; k--) if (Math.random() < k && items.length < 4) { const it = addItem(makeItem(p.w, p.boss ? 1 : 0)); if (it) items.push(it); }
    rew.items = items; rew.jump = jump; if (p.w === 3 && !Object.keys(s.heroes).length) addHero('aldric'); if ((p.w % 5 === 0 || (jump && Math.floor(w.wave / 5) > Math.floor(p.w / 5))) && !s.boonOffer) offerBoons(); emit('waveWon', p, rew); emit('sfx', 'victory');
  } else { w.fails = (w.fails || 0) + 1; for (const e of G.enemies) e.dead = e.dead || 1; stat('defeats'); emit('waveLost', p); emit('sfx', 'defeat'); }
  repairAll(); syncArmy(true); const z = bankInterest(); if (z > 1) emit('interest', z); planWave(); checkAch(); emit('day', won);
}
export const dayLen = () => (G.s.region === 'shadow' ? .5 : 1) * (autoOn('wave') && G.s.auto.wave ? 7 : DAY);
let slow1 = 0, autoT = 0, combatT = 0;
/** Hauptschritt; dt in Spielsekunden (bereits mit Tempo multipliziert) */
export function tick(dt) {
  const s = G.s, c = s.clock; G.time += dt; stat('playtime', dt / (G.speed || 1));
  if (G.dirty) { recompute(); refreshStats(); G.armyDirty = true; }
  if (G.armyDirty) { G.armyDirty = false; refreshStats(); syncArmy(false); }
  for (let i = G.buffs.length - 1; i >= 0; i--) { const b = G.buffs[i]; b.t -= dt; if (b.t <= 0) { G.buffs.splice(i, 1); G.dirty = true; } }
  tickEconomy(dt); tickMarket(dt); if (!G.headless) tickVillagers(dt); else for (const b of world().b) if (b.done < 1) { b.done = Math.min(1, b.done + dt * .25); if (b.done >= 1) G.dirty = true; } tickEvents(dt); tickChests(dt);
  for (const e of s.exped) if (e.t > 0) { e.t -= dt; if (e.t <= 0) emit('expReady', e); }
  if (c.phase === 'day') { if (!G.holdDay) c.t += dt; if (c.t >= dayLen()) startNight(); }
  else {
    c.t += dt; G.nightT = c.t; while (G.spawnQ.length && G.spawnQ[0].at <= c.t) { const q = G.spawnQ.shift(), sp = G.terrain.spawns[q.sp], e = spawnEnemy(q.t, sp, G.waveInfo.w, q); if (q.boss) { G.boss = e; emit('bossSpawn', e); } }
    if (G.metQ > 0) { G.metT -= dt; if (G.metT <= 0) { G.metT = 1.2; const l = G.enemies.filter(e => !e.dead); if (l.length) { G.metQ--; const t = l[Math.floor(Math.random() * l.length)]; let dm = 0; for (const [, q] of G.tw) dm = Math.max(dm, q.dmg); G.zones.push({ x: t.x, z: t.z, r: 4.5, dmg: dm * 6, elem: 'fire', delay: 1, team: 1, src: null, knock: 1.5, warn: 'fire' }); emit('zone', G.zones[G.zones.length - 1]); } } }
    if (s.region === 'volcano' && Math.random() < dt * .16) { const a = Math.random() * 6.28, r = 8 + Math.random() * 32; let dm = 5 * hpScale(G.waveInfo.w) * 4; G.zones.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, r: 3.5, dmg: dm, elem: 'fire', delay: 1.6, team: 2, hitAll: true, src: null, warn: 'enemy' }); emit('zone', G.zones[G.zones.length - 1]); }
    if (s.region === 'cosmic' && Math.random() < dt * .3) { const l = G.enemies.filter(e => !e.dead && !e.boss); if (l.length) { const e = l[Math.floor(Math.random() * l.length)], a = Math.atan2(-e.x, -e.z); emit('fx', 'blink', e.x, e.z, e.y); e.x += Math.sin(a) * 4; e.z += Math.cos(a) * 4; } }
  }
  if (G.enemies.length || G.projs.length || G.units.length) { const n = Math.min(4, Math.ceil(dt / .07)); for (let i = 0; i < n; i++) stepCombat(dt / n); }
  if (c.phase === 'night') { if (G.lost) endNight(false); else if (!G.spawnQ.length && !G.enemies.some(e => !e.dead)) endNight(true); else if (c.t > 240) { G.lost = true; } } else if (G.lost) { G.lost = false; G.castleHp = G.castleMax; }
  slow1 += dt; if (slow1 > 1) { slow1 = 0; checkAch(); fillSide(); colonies(1); }
  autoT += dt; if (autoT > .5) { autoT = 0; runAuto(); }
}
function colonies(dt) { if (!flag('colony.wave')) return; const s = G.s; for (const id in s.worlds) { if (id === s.region) continue; const w = s.worlds[id]; w.ct = (w.ct || 0) + dt; if (w.ct > 20 && w.wave < s.run.best * .9) { w.ct = 0; w.wave += 1 + Math.floor(add('wave.skip') * .5); w.best = Math.max(w.best, w.wave); gain('gold', 30 * goldScale(w.wave) * REGIONS[id].loot * mul('loot.gold') * mul('loot.all')); for (const r in w.rate || {}) w.rate[r] = safe(w.rate[r] * 1.01); if (REGIONS[id].build) gain('r_' + id, mul('gain.relic')); } } }
// ── Automatisierung ──
let upI = 0;
export function runAuto() {
  const s = G.s, a = s.auto, w = world(); if (autoOn('build') && w.rebuild?.length) for (let i = 0; i < 6; i++) if (!rebuildStep()) break;
  const lim = 1 - a.upReserve; const afford = c => { for (const r in c) if (s.res[r] * lim < c[r]) return false; return true; };
  if (autoOn('up')) { const l = w.b.filter(b => !BUILDINGS[b.t].noUp && b.done >= 1 && lvlOf(b) < levelCap(b.t)); for (let k = 0; k < 8 && l.length; k++) { let best = null, v = 1e99; for (const b of l) { const c = upCost(b, 1); if (!afford(c)) continue; let q = lvlOf(b) * (b.t === 'castle' ? .5 : 1); if (q < v) { v = q; best = b; } } if (!best) break; const c10 = afford(upCost(best, 10)) && levelCap(best.t) - lvlOf(best) >= 10; upgrade(best, c10 ? 10 : 1, true); } }
  if (autoOn('research')) { let b = null; for (const id of RESEARCH_IDS) if (resState(id) === 'open' && (!b || resCost(id).fp < resCost(b).fp)) b = id; if (b && canPay(resCost(b))) doResearch(b, true); }
  if (autoOn('upg')) for (let k = 0; k < 24; k++) { const id = UP_IDS[upI++ % UP_IDS.length], u = UPGRADES[id]; if (u.cat === 'pre' || !reqOk(u.req) || upgRoom(id) <= 0) continue; if (afford(upgCost(id, 10)) && upgRoom(id) >= 10) buyUpg(id, 10, true); else if (afford(upgCost(id))) buyUpg(id, 1, true); }
  if (autoOn('train')) { let free = G.armyCap - armyUsed(); const l = UNIT_IDS.filter(unitUnlocked); if (l.length) { if (free > 0) { const o = l.filter(t => UNITS[t].cap <= free).sort((x, y) => s.units[x].n * UNITS[x].cap - s.units[y].n * UNITS[y].cap); for (const t of o.slice(0, 3)) train(t, 1, true); } for (const t of l) for (let k = 0; k < 3; k++) if (afford(unitUpCost(t, 1))) upUnit(t, 1, true); } }
  if (autoOn('exp') && expOpen()) { for (const e of s.exped.slice()) if (e.t <= 0) claimExp(e.id); if (s.exped.length < expSlots()) startExp(s.exped.length % 2 ? 'treasure' : 'scout', s.region); }
  if (autoOn('boon') && a.boon && s.boonOffer) { const b = s.boonOffer.slice().sort((x, y) => BOONS[y].rar - BOONS[x].rar)[0]; pickBoon(b); }
}
// ── Offline ──
export function offline(sec) {
  const s = G.s; if (sec < 60) return null; const cap = (8 + add('off.hours')) * 3600, t = Math.min(sec, cap), eff = Math.min(1, .5 + add('off.eff')); recompute(); computeRates(); const out = {}; for (const r in G.rates) { const v = G.rates[r]; if (v > 0) { const n = safe(v * t * eff); if (n >= 1 || v * t > .5) out[r] = gain(r, n); } }
  for (const e of s.exped) e.t = Math.max(0, e.t - sec); s.pop = Math.min(G.popCap, s.pop + G.popCap * t / 600); let waves = 0; if (flag('colony.wave')) { waves = Math.floor(t / 60); for (const id in s.worlds) if (id !== s.region) { const w = s.worlds[id]; w.wave = Math.max(w.wave, Math.floor(Math.min(s.run.best * .9, w.wave + waves))); } }
  return { sec, t, eff, out, capped: sec > cap, waves };
}
export function newGame(name) { setState(newState(name)); recompute(); loadWorld(); fillSide(); }
export function loadGame(s) { setState(s); recompute(); loadWorld(); fillSide(); }
