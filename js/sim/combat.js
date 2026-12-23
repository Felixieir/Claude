// Kampfsimulation: Gegner, Truppen, Helden, Türme, Projektile, Zonen
import { G, world, gain, stat, statMax } from './ctx.js'; import { emit } from '../core/bus.js'; import { clamp, safe } from '../core/num.js';
import { ENEMIES, BOSSES, ELITE_AFFIXES } from '../data/enemies.js'; import { UNITS, UNIT_IDS } from '../data/units.js'; import { HEROES } from '../data/heroes.js'; import { BUILDINGS } from '../data/buildings.js'; import { REGIONS } from '../data/regions.js';
import { mul, add, selfStats, autoOn } from './stats.js'; import { hpScale, dmgScale, goldScale, unitPow, towerPow, heroPow } from './scale.js'; import { center, footprint } from './path.js'; import { N, toTile, tileC } from './terrain.js'; import { hpOf, lvlOf } from './buildings.js';
import { cast, bossAbility } from './abilities.js';
const R = Math.random, D2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
export const PROJ = { arrow: [30, .1], bolt: [38, .04], boulder: [17, .38], cannonball: [26, .2], fireball: [20, .08], frostbolt: [22, .06], shadowbolt: [17, .05], arcane: [24, .06], holy: [24, .05], heal: [22, .12], flame: [18, .02], sunbolt: [26, .04], voidorb: [13, .05], boltshot: [40, .0] };
const mkSt = () => ({ slow: 0, slowT: 0, frz: 0, burn: 0, burnT: 0, stun: 0 });
// ── Werte ──
export function unitStats(t) { const u = UNITS[t], l = G.s.units[t].lvl, p = unitPow(l), all = mul('dmg.all') * mul('dmg.unit') * mul('dmg.' + t) * mul(u.ranged ? 'dmg.ranged' : 'dmg.melee') * G.stack; return { hp: safe(u.hp * p * mul('hp.unit') * mul('hp.' + t) * G.stack), dmg: safe(u.dmg * p * all), as: u.as * mul('as.unit'), range: u.range * (u.ranged ? mul('range.unit') : 1), speed: u.speed * mul('move.unit'), armor: clamp(u.armor + add('armor'), 0, .8) }; }
export function heroStats(id) { const d = HEROES[id], h = G.s.heroes[id], o = selfStats(id), p = heroPow(h.lvl, h.stars || 0) * unitPow(Math.max(1, h.lvl * .5)); return { hp: safe(d.hp * p * (1 + o.hp) * mul('hp.hero') * mul('hp.unit')), dmg: safe(d.dmg * p * (1 + o.dmg) * mul('dmg.hero') * mul('dmg.all')), as: d.as * (1 + o.as) * mul('as.hero'), range: d.range * (d.range > 5 ? mul('range.unit') : 1), speed: d.speed * (1 + o.move) * mul('move.unit'), armor: clamp((d.cls === 'guardian' ? .3 : d.cls === 'warrior' ? .18 : .05) + o.armor + add('armor'), 0, .85), crit: o.crit, ab: 1 + o.ab, ult: (1 + o.ult) * mul('hero.ult'), steal: o.steal, regen: o.regen, cd: Math.max(.3, (1 + o.cd) * mul('hero.cd')), xp: 1 + o.xp }; }
export function towerStats(b) { const t = BUILDINGS[b.t].tower, l = b.lvl; return { dmg: safe(t.dmg * towerPow(l) * mul('dmg.all') * (b.t === 'castle' ? mul('dmg.castle') * 1.4 : 1) * mul('dmg.tower')), as: t.as * mul('as.tower'), range: t.range * mul('range.tower'), splash: (t.splash || 0) * mul('splash') }; }
// ── Armee aufstellen ──
export function armyUsed() { let u = 0; for (const t of UNIT_IDS) u += G.s.units[t].n * UNITS[t].cap; return u; }
export function homePos(e, i, n) {
  const s = G.s, g = e.hero ? s.heroPos : s.units[e.t]; let bx = 0, bz = 0, front = 0; const [cx, cz] = center(G.castle);
  if (g && g.x != null) { const c = Math.ceil(Math.sqrt(n)), ox = (i % c - (c - 1) / 2) * 1.5, oz = (Math.floor(i / c) - (Math.ceil(n / c) - 1) / 2) * 1.5, a = Math.atan2(g.x - cx, g.z - cz); return [g.x + ox * Math.cos(a) + oz * Math.sin(a), g.z - ox * Math.sin(a) + oz * Math.cos(a)]; }
  const far = e.hero ? 9 : UNITS[e.t].ranged ? 9.5 : 12.5, k = UNIT_IDS.indexOf(e.t);
  if (s.formation === 'front') { const sp = G.terrain.spawns[(world().wave) % G.terrain.spawns.length], a = Math.atan2(sp.x - cx, sp.z - cz) + ((i - (n - 1) / 2) * .13), r = far + 3 + (k % 3) * 1.3; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; }
  const a = (i / Math.max(1, n)) * 6.283 + k * .7 + (e.hero ? .4 : 0), r = far + (k % 2) * 1.2; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
}
const mkUnit = (t, hero) => { const [cx, cz] = center(G.castle), a = R() * 6.28; return { id: G.nextE++, t, hero, x: cx + Math.sin(a) * 6.5, z: cz + Math.cos(a) * 6.5, y: 2, ry: a, ph: R() * 6, walk: 0, atk: 0, cd: R(), hp: 1, max: 1, st: mkSt(), flash: 0, dead: 0, team: 1, tgt: null, rt: R() * .3, fly: hero ? HEROES[t].fly : UNITS[t].fly, r: t === 'dragon' ? 1.2 : t === 'catapult' || t === 'cavalry' ? .8 : .45, acd: 3, ucd: 15, sh: 0 }; };
export function syncArmy(full) {
  const s = G.s, used = armyUsed(); G.stack = Math.max(1, used / 64); const f = Math.min(1, 64 / Math.max(1, used)), want = {}; for (const t of UNIT_IDS) want[t] = s.units[t].n ? Math.max(1, Math.round(s.units[t].n * f)) : 0;
  const have = {}; G.units = G.units.filter(u => { if (u.temp) return !full; if (u.hero) { if (!s.team.includes(u.t)) return false; if (full && u.dead) { u.dead = 0; u.hp = u.max; } return true; } have[u.t] = (have[u.t] || 0) + 1; return have[u.t] <= want[u.t]; });
  for (const t of UNIT_IDS) for (let i = have[t] || 0; i < want[t]; i++) { const u = mkUnit(t); G.units.push(u); u.fresh = 1; }
  for (const h of s.team) if (!G.units.some(u => u.hero && u.t === h)) { const u = mkUnit(h, true); u.fresh = 1; G.units.push(u); }
  const idx = {}, cnt = {}; for (const u of G.units) if (!u.temp) { const k = u.hero ? 'H' : u.t; cnt[k] = (cnt[k] || 0) + 1; }
  for (const u of G.units) { applyStats(u); if (u.fresh || full) { u.hp = u.max; u.fresh = 0; if (u.dead) { u.dead = 0; } } if (u.temp) continue; const k = u.hero ? 'H' : u.t, i = idx[k] = (idx[k] ?? -1) + 1;[u.hx, u.hz] = homePos(u, i, cnt[k]); }
}
function applyStats(u) { const q = u.hero ? heroStats(u.t) : unitStats(u.t), f = u.max > 1 ? u.hp / u.max : 1; Object.assign(u, { dmg: q.dmg * (u.tm || 1), as: q.as, range: q.range, speed: q.speed, armor: q.armor, max: q.hp * (u.tm || 1), q }); u.hp = Math.min(u.max, u.max * f); const d = u.hero ? HEROES[u.t] : UNITS[u.t]; u.elem = d.elem || (u.hero ? d.ab.elem : 'phys'); if (u.hero && d.range < 5) u.elem = 'phys'; }
export function refreshStats() { for (const u of G.units) if (!u.dead) applyStats(u); G.tw = G.tw || new Map(); G.tw.clear(); for (const b of world().b) if (BUILDINGS[b.t].tower && b.done >= 1) G.tw.set(b.id, towerStats(b)); const c = G.castle; if (c) { const m = hpOf(c), f = G.castleMax > 1 ? G.castleHp / G.castleMax : 1; G.castleMax = m; G.castleHp = m * clamp(f, 0, 1); } for (const b of world().b) { if (b === c) continue; const m = hpOf(b); if (Math.abs(m - b.max) > m * .001) { b.hp = b.hp / (b.max || 1) * m; b.max = m; } } }
export function summon(t, x, z, dur, power, elem) { const u = mkUnit(t); u.x = x; u.z = z; u.temp = dur; u.tm = power; u.fresh = 0; applyStats(u); u.hp = u.max; u.hx = x; u.hz = z; G.units.push(u); emit('fx', 'summon', x, z); return u; }
// ── Gegner ──
export function spawnEnemy(t, sp, w, o = {}) {
  const d = o.boss ? BOSSES[t] : ENEMIES[t], reg = REGIONS[G.s.region], hs = hpScale(w) * reg.hp * mul('enemy.hp'), ds = dmgScale(w) * Math.pow(reg.hp, .8) * Math.max(.2, mul('enemy.dmg'));
  const e = { id: G.nextE++, t, boss: !!o.boss, d, x: sp.x + (R() - .5) * (o.boss ? 1 : 5), z: sp.z + (R() - .5) * (o.boss ? 1 : 5), y: 2, ry: sp.ang || 0, ph: R() * 6, walk: 0, atk: 0, cd: R() * .5, st: mkSt(), flash: 0, dead: 0, team: 2, fly: d.fly ? (o.boss ? 3.5 : t === 'ghost' ? .3 : 4) : 0, climbs: d.climbs, tgt: null, rt: R() * .4, elem: d.elem, scale: (d.scale || 1) * (o.scale || 1), tags: d.tags || [], armor: d.armor || .15, speed: d.speed * (.92 + R() * .16), range: d.range, as: d.as || .7, sh: 0, lvl: w, born: G.time };
  if (o.boss) { const wb = !!d.world; e.max = 34 * hs * (wb ? 105 : 42) * d.hp; e.dmg = 5 * ds * 7 * d.dmg; e.gold = (wb ? 260 : 90); e.phase = 0; e.acd = 5; e.r = e.scale * .55; e.armor = .2; e.name = d.name; }
  else { e.max = d.hp * hs; e.dmg = d.dmg * ds; e.gold = d.gold; e.r = .45 * e.scale; }
  if (o.elite) { const a = o.elite; e.elite = a; e.max *= 5 * (a.hp || 1); e.dmg *= 1.6 * (a.dmg || 1); e.speed *= a.speed || 1; e.armor = Math.min(.8, e.armor + (a.armor || 0)); e.scale *= 1.35 * (a.scale || 1); e.gold *= 9; e.name = d.name + ' · ' + a.name; e.r *= 1.5; }
  if (o.minion) { e.gold *= .2; e.max *= .8; e.minion = 1; }
  e.max = safe(e.max); e.dmg = safe(e.dmg); e.hp = e.max; G.enemies.push(e); emit('enemySpawn', e); return e;
}
const edge = (x, z, b) => { const [w, d] = footprint(b.t, b.r), [cx, cz] = center(b), dx = Math.max(0, Math.abs(x - cx) - w), dz = Math.max(0, Math.abs(z - cz) - d); return Math.hypot(dx, dz); };
/** Schaden an Einheit/Gegner. src für Lebensraub, o.crit Zusatzchance */
export function hurt(t, dmg, elem, src, o = {}) {
  if (t.dead || !(dmg > 0)) return 0; let d = dmg, crit = false;
  if (t.team === 2) {
    d *= mul('dmg.' + elem); const w = t.d.weak?.[elem], rs = t.d.res?.[elem]; if (w) d *= w; if (rs) d *= rs; if (t.boss || t.elite) d *= mul('dmg.boss');
    if (src && src.t && UNITS[src.t]?.bonus && !src.hero) for (const g of t.tags) d *= UNITS[src.t].bonus[g] || 1;
    const ch = .05 + add('crit') + (o.crit || 0); if (!o.dot && R() < ch) { crit = true; d *= 2 * mul('critdmg') * (ch > 1 ? ch : 1); stat('crits'); }
    d *= .9 + R() * .2; d *= 1 - t.armor * (elem === 'phys' ? 1 : .5);
    if (!o.dot) { const ex = add('exec'); if (ex && !t.boss && t.hp - d < t.max * ex) d = Math.max(d, t.hp); if (elem === 'fire') { t.st.burn = Math.max(t.st.burn, d * .12); t.st.burnT = 3; } const bu = add('burn'); if (bu && src) { t.st.burn = Math.max(t.st.burn, d * bu); t.st.burnT = 3; } const fr = add('freeze') * (elem === 'ice' ? 4 : 1); if (fr && R() < fr && !t.boss) { t.st.frz = 1.4; emit('fx', 'freeze', t.x, t.z, t.y); } }
    const ls = add('lifesteal') + (src?.q?.steal || 0) + (o.steal || 0); if (ls && src && src.hp && !src.dead && src.team === 1) src.hp = Math.min(src.max, src.hp + d * Math.min(ls, .5) * .2 + src.max * ls * .1); statMax('maxHit', d);
  } else d *= 1 - t.armor;
  if (t.sh > 0) { const a = Math.min(t.sh, d); t.sh -= a; d -= a; }
  t.hp -= d; t.flash = 1; if (!o.dot || R() < .2) emit('dmg', t, d, crit, elem);
  if (o.knock && !t.boss) { const kx = t.x - (o.kx ?? src?.x ?? t.x), kz = t.z - (o.kz ?? src?.z ?? t.z), l = Math.hypot(kx, kz) || 1, k = o.knock * mul('knock') / (t.scale || 1); t.kx = kx / l * k * 6; t.kz = kz / l * k * 6; }
  if (t.hp <= 0) kill(t, src); return d;
}
export function kill(t, src) {
  if (t.dead) return; if (t.team === 1) { if (!t.temp && R() < add('revive') && !t.revived) { t.revived = 1; t.hp = t.max * .5; emit('fx', 'revive', t.x, t.z, t.y); return; } t.dead = .001; t.hp = 0; emit('unitDied', t); return; }
  if (t.d.ability === 'reassemble' && !t.re && !t.elite && !t.boss) { t.re = 1; t.hp = t.max * .4; t.st.stun = 1.3; emit('fx', 'bones', t.x, t.z, t.y); return; }
  t.dead = .001; t.hp = 0; const reg = REGIONS[G.s.region], g = t.gold * 1.6 * goldScale(t.lvl) * reg.loot * mul('loot.gold') * mul('loot.all'); gain('gold', g); G.lootG = (G.lootG || 0) + g; stat('kills'); stat('k_' + t.t);
  const all = mul('loot.all'), sl = Math.pow(t.lvl, .5); if (t.lvl > 7 || t.boss) { const und = t.tags.includes('undead') ? 2 : 1; const sc = Math.pow(1.02, Math.min(t.lvl, 12000)); if (t.boss || t.elite || R() < .22) gain('souls', (t.boss ? 14 : t.elite ? 4 : .6) * und * sl * .5 * sc * all * mul('loot.souls')); if (t.t === 'dragon' || t.boss) gain('essence', (t.boss ? 1.6 : .5) * Math.max(1, t.lvl / 40) * sc * all * mul('loot.essence')); if (t.boss) { gain('crystal', 8 * sl * sc * all); gain('diamond', t.lvl >= 20 ? 1 + t.lvl * .06 * sc : 0); } }
  if (t.lvl > 2) gain('fp', (t.boss ? 6 : t.elite ? 2 : .06) * Math.pow(t.lvl, .7) * Math.pow(1.035, Math.min(t.lvl, 6000)) * mul('loot.fp'));
  if (t.boss) stat('bosses'); if (t.boss && t.d.world) stat('worldBosses');
  if (t.d.ability === 'nova' || t.elite?.nova) { emit('fx', 'nova', t.x, t.z, t.y); for (const u of G.units) if (!u.dead && D2(u, t) < 12) hurt(u, t.dmg * 1.2, 'fire', t); }
  emit('enemyDied', t, g);
}
function area(x, z, r, fn, list = G.enemies) { const r2 = r * r; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 < r2 + e.r * e.r) fn(e); } }
export { area };
export function nearest(x, z, r, list, f) { let b = null, d = r * r; for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.dead || (f && !f(e))) continue; const q = (e.x - x) ** 2 + (e.z - z) ** 2 - e.r * e.r; if (q < d) { d = q; b = e; } } return b; }
export function chain(x, y, z, first, dmg, elem, n, src) { let c = first, px = x, py = y, pz = z; const hit = new Set(); for (let i = 0; i < n && c; i++) { hit.add(c); emit('bolt', px, py, pz, c.x, c.y + .9 * (c.scale || 1), c.z); hurt(c, dmg * Math.pow(.85, i), elem, src); px = c.x; py = c.y + .9; pz = c.z; c = nearest(px, pz, 8, G.enemies, e => !hit.has(e)); } }
export function shoot(o) { const [sp, arc] = PROJ[o.type]; const p = { ...o, sp, arc, t: 0, sx: o.x, sy: o.y, sz: o.z }; const tx = o.tgt ? o.tgt.x : o.tx, tz = o.tgt ? o.tgt.z : o.tz; p.tx = tx; p.tz = tz; p.ty = o.tgt ? o.tgt.y + .8 * (o.tgt.scale || 1) : (o.ty ?? 2); p.dur = Math.max(.08, Math.hypot(tx - o.x, tz - o.z) / sp); G.projs.push(p); emit('shoot', p); return p; }
function land(p) {
  emit('impact', p); const src = p.src;
  if (p.team === 1) {
    if (p.type === 'heal') { const t = p.tgt; if (t && !t.dead) { const h = p.dmg; t.hp = Math.min(t.max, t.hp + h); emit('heal', t, h); } return; }
    let sp = p.splash || 0; if (p.type === 'arrow' && add('explode') && R() < add('explode')) { sp = Math.max(sp, 2.4); emit('fx', 'boom', p.tx, p.tz, p.ty); }
    if (sp > 0) { area(p.tx, p.tz, sp, e => { if (p.ground && e.fly > 1) return; hurt(e, p.dmg * (e === p.tgt ? 1 : .7), p.elem, src, { knock: p.knock, kx: p.tx, kz: p.tz, crit: p.crit }); if (p.slow) slow(e, p.slow, 2.5); }); } else if (p.tgt && !p.tgt.dead) { hurt(p.tgt, p.dmg, p.elem, src, { crit: p.crit }); if (p.slow) slow(p.tgt, p.slow, 2.5); }
  } else {
    if (p.bld) { if (p.splash) for (const b of world().b) if (b !== p.bld && b.hp > 0 && b.t !== 'road' && edge(p.tx, p.tz, b) < p.splash * .7) hurtB(b, p.dmg * .4, src); hurtB(p.bld, p.dmg, src); }
    if (p.splash) area(p.tx, p.tz, p.splash, u => hurt(u, p.dmg * .8, p.elem, src), G.units); else if (p.tgt && !p.tgt.dead) hurt(p.tgt, p.dmg, p.elem, src);
  }
}
export function slow(e, v, t) { const k = e.boss ? .4 : 1; e.st.slow = Math.max(e.st.slow, v * k); e.st.slowT = Math.max(e.st.slowT, t); }
/** Schaden an Gebäuden */
export function hurtB(b, d, src) {
  if (b.t === 'castle') { if (G.shield > 0) { const a = Math.min(G.shield, d); G.shield -= a; d -= a; } G.castleHp -= d; if (d > 0) G.castleHit = true; emit('castleHit', d); if (G.castleHp <= 0) { G.castleHp = 0; G.lost = true; } return; }
  if (b.t === 'road' || b.broken) return; b.hp -= d; b.hitT = 1; emit('buildHit', b, d);
  if (src && !src.dead && (b.t === 'wall' || b.t === 'gate') && mul('thorns') > 1.001 && src.range < 4) hurt(src, b.max * .04 * (mul('thorns') - 1), 'phys', null, { dot: true });
  if (src?.d?.ability === 'steal') { const v = Math.min(G.s.res.gold * .0005, src.gold * goldScale(src.lvl)); G.s.res.gold -= v; }
  if (b.hp <= 0) { b.hp = 0; b.broken = true; if (b.t === 'wall' || b.t === 'gate') { G.grid.set(b, false); b.down = true; } emit('buildBroken', b); G.dirty = true; }
}
export function repairAll() { for (const b of world().b) { b.max = hpOf(b); b.hp = b.max; if (b.down) { b.down = false; G.grid.set(b, true); } if (b.broken) { b.broken = false; emit('buildFixed', b); } } G.castleMax = hpOf(G.castle); G.castleHp = G.castleMax; G.dirty = true; }
// ── Hauptschritt ──
export function stepCombat(dt) {
  const s = G.s, en = G.enemies, un = G.units, [ccx, ccz] = center(G.castle), slowAll = Math.min(.6, add('slow'));
  const tick = (e) => { const st = e.st; e.flash = Math.max(0, e.flash - dt * 6); if (st.slowT > 0) { st.slowT -= dt; if (st.slowT <= 0) st.slow = 0; } if (st.frz > 0) st.frz -= dt; if (st.stun > 0) st.stun -= dt; if (st.burnT > 0) { st.burnT -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .5) { hurt(e, st.burn * .5, 'fire', null, { dot: true }); e.bt = 0; } } if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const f = Math.exp(-dt * 7); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) + Math.abs(e.kz) < .05) e.kx = e.kz = 0; } };
  const face = (e, x, z, k = 9) => { let d = Math.atan2(x - e.x, z - e.z) - e.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); e.ry += d * Math.min(1, dt * k); };
  const move = (e, x, z, sp) => { const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d < .05) return true; const m = Math.min(d, sp * dt); e.x += dx / d * m; e.z += dz / d * m; e.ph += m * 3 / Math.max(.8, e.scale || 1); e.walk = Math.min(1, e.walk + dt * 8); face(e, x, z); return d <= m + .01; };
  // Späte Nacht: Truppen machen einen Ausfall, Belagerungsgerät rückt in Turmreichweite vor – so kann keine Welle hängen bleiben
  const nt = G.s.clock.phase === 'night' && !G.spawnQ.length ? G.nightT || 0 : 0, sally = nt > 90 || (nt > 28 && G.s.stance !== 'hold'), push = nt > 32 ? .35 : 1;
  // ─ Gegner ─
  const flow = G.grid.flowField(toTile(ccx), toTile(ccz));
  for (let i = 0; i < en.length; i++) {
    const e = en[i]; if (e.dead) { e.dead += dt; continue; } tick(e); if (e.dead) continue; e.walk = Math.max(0, e.walk - dt * 4); if (e.st.frz > 0 || e.st.stun > 0) continue;
    const ab = e.d.ability, sp = e.speed * (1 - Math.min(.75, e.st.slow + slowAll * (e.boss ? .5 : 1))) * (e.web ? 1 : 1);
    if (ab === 'regen' && e.st.burnT <= 0) e.hp = Math.min(e.max, e.hp + e.max * .02 * dt); if (e.elite?.frostAura && R() < dt * 2) area(e.x, e.z, 5, u => slow(u, .35, 1), un); if (e.elite?.summon) { e.sm = (e.sm || 6) - dt; if (e.sm <= 0 && en.length < 90) { e.sm = 8; for (let k = 0; k < 2; k++) spawnEnemy(e.t, e, e.lvl, { minion: 1 }); emit('fx', 'summon', e.x, e.z); } }
    if (e.boss) { const ph = e.d.phases; while (e.phase + 1 < ph.length && e.hp / e.max <= ph[e.phase + 1][0]) { e.phase++; e.acd = Math.min(e.acd, .4); emit('bossPhase', e, e.phase); } e.acd -= dt; if (e.acd <= 0) { e.acd = 9 - e.phase; bossAbility(e, ph[e.phase][1]); } }
    if (ab === 'healAllies') { e.hl = (e.hl ?? 3) - dt; if (e.hl <= 0) { e.hl = 5; let n = 0; area(e.x, e.z, 8, q => { if (q !== e && q.hp < q.max && n < 3) { n++; q.hp = Math.min(q.max, q.hp + q.max * .12); emit('heal', q, q.max * .12); } }, en); } }
    if (ab === 'blink' && !e.blk && e.tgt && e.tgt.team === 1) { e.blk = 1; emit('fx', 'blink', e.x, e.z, e.y); const a = Math.atan2(ccx - e.x, ccz - e.z); e.x += Math.sin(a) * 6; e.z += Math.cos(a) * 6; emit('fx', 'blink', e.x, e.z, e.y); }
    // Ziel wählen
    e.rt -= dt; if (e.rt <= 0 || (e.tgt && e.tgt.dead)) { e.rt = .35 + R() * .15; e.tgt = null; if (ab !== 'buildings') { const rng = Math.max(e.range + 1, 6.5); let bd = 1e9; for (const u of un) { if (u.dead || (u.fly && e.range < 4 && !e.fly)) continue; const d = Math.sqrt(D2(u, e)) - (UNITS[u.t]?.taunt && !u.hero ? 3 : 0); if (d < rng && d < bd) { bd = d; e.tgt = u; } } } else { e.bld = null; let bd = e.range * push; for (const b of world().b) { if (b.broken || b.t === 'road' || b.done < 1) continue; const d = edge(e.x, e.z, b) + (b.t === 'castle' ? 3 : 0); if (d < bd) { bd = d; e.bld = b; } } } }
    let busy = false; const cd = edge(e.x, e.z, G.castle);
    if (e.tgt) { const d = Math.sqrt(D2(e, e.tgt)) - e.tgt.r - e.r * .5; if (d <= e.range) { busy = true; face(e, e.tgt.x, e.tgt.z); attack(e, dt, e.tgt); } else if (G.time - e.born > 1 && (e.fly || G.grid.los(e.x, e.z, e.tgt.x, e.tgt.z))) { busy = true; move(e, e.tgt.x, e.tgt.z, sp); } }
    if (!busy) {
      let b = ab === 'buildings' ? e.bld : null; if (b && b.broken) b = e.bld = null; if (!b && cd <= (ab === 'buildings' ? e.range * push : e.range)) b = G.castle;
      if (b) { const [bx, bz] = center(b); face(e, bx, bz); attack(e, dt, null, b); }
      else if (e.fly || e.climbs) move(e, ccx, ccz, sp);
      else { const ti = toTile(e.x), tj = toTile(e.z), q = tj * N + ti, nx = flow.dir[q]; if (nx < 0 || nx === undefined) { move(e, ccx, ccz, sp); } else { const kd = G.grid.kind[nx]; if (kd && kd !== 4) { const bb = world().b.find(o => o.id === G.grid.own[nx]); if (bb && !bb.broken) { const [bx, bz] = [tileC(nx % N), tileC((nx / N) | 0)]; if (Math.hypot(bx - e.x, bz - e.z) < e.range + 1.2) { face(e, bx, bz); attack(e, dt, null, bb); } else move(e, bx, bz, sp); } else move(e, tileC(nx % N), tileC((nx / N) | 0), sp); } else { const o = ((e.id * 37) % 100 / 100 - .5) * 1.1; move(e, tileC(nx % N) + o, tileC((nx / N) | 0) + o, sp); } } }
    }
    e.y += (Math.max(.05, G.terrain.at(e.x, e.z)) + e.fly - e.y) * Math.min(1, dt * 8);
  }
  // Abstand halten
  for (let i = 0; i < en.length; i++) { const a = en[i]; if (a.dead) continue; for (let j = i + 1; j < en.length; j++) { const b = en[j]; if (b.dead || a.fly > 1 !== b.fly > 1) continue; const dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * 1.05; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz) || .01; if (d < m) { const p = (m - d) / d * .5 * Math.min(1, dt * 10), wa = b.r / (a.r + b.r); a.x -= dx * p * wa * 2; a.z -= dz * p * wa * 2; b.x += dx * p * (1 - wa) * 2; b.z += dz * p * (1 - wa) * 2; } } }
  // ─ Eigene Einheiten ─
  const fight = en.length > 0, reg = add('regen.unit');
  for (let i = 0; i < un.length; i++) {
    const u = un[i]; if (u.dead) { u.dead += dt; continue; } tick(u); if (u.dead) continue; if (u.temp) { u.temp -= dt; if (u.temp <= 0) { u.dead = .5; emit('fx', 'summon', u.x, u.z); continue; } } u.walk = Math.max(0, u.walk - dt * 5); if (u.st.frz > 0 || u.st.stun > 0) continue;
    u.hp = Math.min(u.max, u.hp + u.max * dt * (reg + (u.q?.regen || 0) + (fight ? 0 : .12))); const def = u.hero ? HEROES[u.t] : UNITS[u.t], sp = u.speed * (1 - Math.min(.7, u.st.slow));
    if (u.hero && fight) { u.acd -= dt; u.ucd -= dt; if (u.tgt || u.acd < -4) { if (u.acd <= 0 && cast(u, def.ab, false)) u.acd = def.ab.cd * u.q.cd; if (u.ucd <= 0 && autoOn('ult') && en.length > 3 && cast(u, def.ult, true)) { u.ucd = def.ult.cd * u.q.cd; stat('ults'); } } }
    if (def.aura) { u.au = (u.au || 0) - dt; if (u.au <= 0 && fight) { u.au = 1; area(u.x, u.z, 6, q => { q.hp = Math.min(q.max, q.hp + q.max * def.aura * mul('heal')); }, un); } }
    u.rt -= dt; if (u.rt <= 0 || (u.tgt && u.tgt.dead)) { u.rt = .3 + R() * .2; u.tgt = null; if (def.heals || (u.hero && def.cls === 'priest' && R() < .5)) { let b = null, m = .85; for (const q of un) if (!q.dead && q !== u && q.hp / q.max < m && D2(q, u) < 400) { m = q.hp / q.max; b = q; } if (b) { u.tgt = b; u.healing = true; } } if (!u.tgt && fight) { u.healing = false; const agg = sally || G.s.stance === 'agg', def0 = !agg && G.s.stance === 'def', lim = agg ? 90 : G.s.stance === 'hold' ? u.range + .5 : Math.max(u.range + 2, 17); u.tgt = nearest(def0 ? (u.hx + u.x) / 2 : u.x, def0 ? (u.hz + u.z) / 2 : u.z, lim, en, e => !(e.fly > 1 && u.range < 4 && !u.fly) && !(def.minRange && D2(e, u) < def.minRange ** 2)); } }
    if (u.tgt) { const t = u.tgt, d = Math.sqrt(D2(u, t)) - t.r - u.r * .4; if (d <= u.range) { face(u, t.x, t.z); attack(u, dt, t); if (u.charge) u.charge = 0; } else if (G.s.stance === 'hold' && !sally) { u.tgt = null; } else { if (u.t === 'cavalry') u.charge = 1; steer(u, t.x, t.z, sp, dt, move); } }
    else { u.atk = u.atk > 0 ? Math.max(0, u.atk - dt * 2) : 0; const d = Math.hypot(u.hx - u.x, u.hz - u.z); if (d > .4) steer(u, u.hx, u.hz, sp * (fight ? 1 : .7), dt, move); else if (!fight) { const a = Math.atan2(u.x - ccx, u.z - ccz); let q = a - u.ry; q = Math.atan2(Math.sin(q), Math.cos(q)); u.ry += q * Math.min(1, dt * 2); } }
    const fy = u.fly ? (u.t === 'dragon' ? 4 : u.t === 'drakon' ? 3 : .7) : 0; u.y += (Math.max(.05, G.terrain.at(u.x, u.z)) + fy - u.y) * Math.min(1, dt * 7);
  }
  for (let i = 0; i < un.length; i++) { const a = un[i]; if (a.dead) continue; for (let j = i + 1; j < un.length; j++) { const b = un[j]; if (b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = Math.hypot(dx, dz) || .01; if (d < m) { const p = (m - d) / d * .5 * Math.min(1, dt * 8); a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; } } }
  // ─ Türme ─
  if (fight) for (const b of world().b) { const T = BUILDINGS[b.t].tower; if (!T || b.broken || b.done < 1) continue; const q = G.tw.get(b.id); if (!q) continue; b.cd = (b.cd || 0) - dt; if (b.cd > 0) continue; const [x, z] = center(b), y = G.terrain.at(x, z) + (b.mz || 6), flt = e => !(T.ground && e.fly > 1) && !(T.minRange && (e.x - x) ** 2 + (e.z - z) ** 2 < T.minRange ** 2), t = nearest(x, z, q.range, en, flt); if (!t) { b.cd = .15; continue; } b.cd = 1 / q.as; b.aim = Math.atan2(t.x - x, t.z - z); b.fired = 1; const n = 1 + add('proj.tower'), used = new Set(); emit('towerFire', b, t);
    for (let k = 0; k < n; k++) { const e = k === 0 ? t : nearest(x, z, q.range, en, c => flt(c) && !used.has(c)) || t; const dm = q.dmg * (used.has(e) ? .45 : 1); used.add(e); if (T.proj === 'lightning') { chain(x, y, z, e, dm, 'bolt', T.chain + add('chain'), null); emit('sfx', 'lightning', b); } else shoot({ type: T.proj, x, y, z, tgt: e, dmg: dm, elem: T.elem, splash: q.splash, team: 1, src: null, ground: T.ground, knock: T.knock, slow: T.slow }); } }
  // ─ Projektile ─
  const P = G.projs; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt / p.dur; if (p.tgt && !p.tgt.dead) { p.tx = p.tgt.x; p.tz = p.tgt.z; p.ty = p.tgt.y + .8 * (p.tgt.scale || 1); } if (p.t >= 1) { P[i] = P[P.length - 1]; P.pop(); land(p); } }
  // ─ Zonen (Meteore, Gift …) ─
  for (let i = G.zones.length - 1; i >= 0; i--) { const z = G.zones[i]; if (z.delay > 0) { z.delay -= dt; if (z.delay > 0) continue; if (!z.dur) { G.zones.splice(i, 1); emit('fx', z.fx || 'meteor', z.x, z.z, G.terrain.at(z.x, z.z), z.r); if (z.team === 1) area(z.x, z.z, z.r, e => hurt(e, z.dmg, z.elem, z.src, { knock: z.knock, kx: z.x, kz: z.z })); else { area(z.x, z.z, z.r, u => hurt(u, z.dmg, z.elem, z.src), un); if (z.hitAll) area(z.x, z.z, z.r, e => hurt(e, e.max * .2, 'fire', null)); for (const b of world().b) if (!b.broken && b.t !== 'road' && edge(z.x, z.z, b) < z.r * .6) hurtB(b, z.dmg * .6, null); } continue; } } z.dur -= dt; z.tk = (z.tk || 0) - dt; if (z.tk <= 0) { z.tk = .5; area(z.x, z.z, z.r, e => { if (z.pull && !e.boss) { e.x += (z.x - e.x) * .3; e.z += (z.z - e.z) * .3; } hurt(e, z.dmg * .5, z.elem, z.src); if (z.slow) slow(e, z.slow, 1); }); } if (z.dur <= 0) G.zones.splice(i, 1); }
  G.castleHp = Math.min(G.castleMax, G.castleHp + G.castleMax * add('regen.castle') * dt);
  if (en.length && en[0].dead > 1.6) en.shift(); else for (let i = 0; i < en.length; i++) if (en[i].dead > 1.6) { en.splice(i, 1); break; }
  for (let i = 0; i < un.length; i++) if (un[i].temp !== undefined && un[i].dead > 1) { un.splice(i, 1); break; }
}
function steer(u, x, z, sp, dt, move) { if (u.fly || G.grid.los(u.x, u.z, x, z)) { u.path = null; move(u, x, z, sp); return; } u.pt = (u.pt || 0) - dt; if (!u.path || u.pt <= 0) { u.pt = 1.2 + R() * .6; u.path = G.grid.path(u.x, u.z, x, z, 1800); u.pi = 0; if (!u.path) { u.tgt = null; u.path = [u.x, u.z]; } } if (u.pi < u.path.length && move(u, u.path[u.pi], u.path[u.pi + 1], sp)) u.pi += 2; if (u.pi >= u.path.length) u.path = null; }
function attack(e, dt, t, b) {
  e.cd -= dt; const as = e.as * (e.d?.ability === 'enrage' && e.hp < e.max * .4 ? 2 : 1) * (e.rage ? 1.8 : 1), dur = Math.min(.75, .9 / as);
  if (e.atk > 0) { const o = e.atk; e.atk += dt / dur; if (o < .45 && e.atk >= .45) strike(e, t, b); if (e.atk >= 1) e.atk = 0; } else if (e.cd <= 0) { e.cd = 1 / as; e.atk = .01; if (dt / dur > .45) { strike(e, t, b); } }
}
function strike(e, t, b) {
  const def = e.team === 2 ? e.d : e.hero ? HEROES[e.t] : UNITS[e.t], rg = e.hero ? def.proj : def.ranged; let [tx, tz] = t ? [t.x, t.z] : center(b); const mel = !rg, y = e.y + 1.1 * (e.scale || 1);
  if (e.team === 1) {
    if (e.healing && t.team === 1) { shoot({ type: 'heal', x: e.x, y, z: e.z, tgt: t, dmg: e.dmg * 2.2 * mul('heal') + t.max * .04, team: 1, src: e }); return; }
    if (mel) { const k = e.charge ? def.charge || 1 : 1; hurt(t, e.dmg * k, e.elem, e, { knock: k > 1 ? 1 : 0, crit: e.q?.crit }); emit('melee', e, t); if (e.hero || e.t === 'knight') area(t.x, t.z, 1.6, q => { if (q !== t) hurt(q, e.dmg * .4, e.elem, e); }); }
    else { const n = rg === 'arrow' ? 1 + add('proj.archer') : 1, used = new Set(); for (let k = 0; k < n; k++) { const q = k ? nearest(e.x, e.z, e.range + 2, G.enemies, c => !used.has(c)) || t : t; used.add(q); shoot({ type: rg, x: e.x, y, z: e.z, tgt: q, dmg: e.dmg * (k ? .7 : 1), elem: e.elem, splash: (def.splash || 0) * mul('splash'), team: 1, src: e, knock: def.knock, crit: e.q?.crit }); } }
  } else {
    const dm = e.dmg * (e.rage ? 1.3 : 1);
    if (rg) { const [cx, cz] = [tx, tz]; shoot({ type: rg, x: e.x, y, z: e.z, tgt: t, bld: b, tx: cx, tz: cz, ty: 3, dmg: dm, elem: e.elem, splash: def.splash || 0, team: 2, src: e }); }
    else { emit('melee', e, t || { x: tx, z: tz, y: 2 }); if (def.ability === 'quake' || e.boss) { emit('fx', 'quake', tx, tz, e.y); area(tx, tz, e.boss ? 3.5 : 2.5, u => hurt(u, dm * .8, e.elem, e, { knock: 1.5 }), G.units); if (b) hurtB(b, dm, e); } else if (t) { hurt(t, dm, e.elem, e); if (def.ability === 'web') slow(t, .4, 2); } else hurtB(b, dm, e); }
    if (e.elite?.vamp) e.hp = Math.min(e.max, e.hp + dm * e.elite.vamp);
  }
}
