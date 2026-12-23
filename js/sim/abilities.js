// Aktive Fähigkeiten der Helden und Bosse
import { G, world } from './ctx.js'; import { emit } from '../core/bus.js'; import { mul } from './stats.js';
import { hurt, area, nearest, chain, shoot, summon, slow, spawnEnemy, hurtB } from './combat.js'; import { center } from './path.js'; import { HEROES } from '../data/heroes.js';
const R = Math.random, live = () => G.enemies.filter(e => !e.dead);
const cluster = (u, r) => { let b = null, m = 0; for (const e of live()) { if ((e.x - u.x) ** 2 + (e.z - u.z) ** 2 > 28 * 28) continue; let c = e.boss ? 4 : 1; area(e.x, e.z, r, () => c++); if (c > m) { m = c; b = e; } } return b; };
const col = { rain: 'meteor', fire: 'boom', ice: 'frost', bolt: 'thunder', holy: 'holy', arcane: 'arcane', phys: 'quake' };
export function cast(u, a, ult) {
  const L = live(); if (!L.length && a.kind !== 'heal' && a.kind !== 'buff' && a.kind !== 'shield') return false; const d = u.dmg * a.mul * (ult ? u.q.ult : u.q.ab), t = u.tgt && u.tgt.team === 2 && !u.tgt.dead ? u.tgt : nearest(u.x, u.z, 45, L);
  if (!t && !['heal', 'buff', 'shield', 'summon'].includes(a.kind)) return false;
  switch (a.kind) {
    case 'aoe': { const c = a.far ? cluster(u, a.r) || t : null, x = c ? c.x : u.x, z = c ? c.z : u.z; if (!a.far && nearest(u.x, u.z, a.r, L) == null) return false; const n = a.hits || 1; for (let i = 0; i < n; i++) area(x, z, a.r, e => hurt(e, d / n, a.elem, u, { knock: a.knock, kx: x, kz: z, steal: a.steal })); emit('fx', a.elem === 'phys' ? 'whirl' : col[a.elem], x, z, G.terrain.at(x, z), a.r); break; }
    case 'multi': { const l = L.slice().sort((p, q) => (p.x - u.x) ** 2 + (p.z - u.z) ** 2 - (q.x - u.x) ** 2 - (q.z - u.z) ** 2); for (let i = 0; i < a.n; i++) shoot({ type: HEROES[u.t].proj || 'holy', x: u.x, y: u.y + 1.2, z: u.z, tgt: l[i % l.length], dmg: d, elem: a.elem, team: 1, src: u }); break; }
    case 'chain': chain(u.x, u.y + 1.4, u.z, t, d, a.elem, a.n + Math.round(G.chainAdd || 0), u); emit('sfx', 'lightning', u); break;
    case 'heal': { let any = ult || G.units.some(q => !q.dead && q.hp < q.max * .8 && (q.x - u.x) ** 2 + (q.z - u.z) ** 2 < a.r * a.r); if (!any) return false; const h = d * mul('heal'); for (const q of G.units) { if (q.dead) { if (a.revive && q.dead < 30) { q.dead = 0; q.hp = q.max * .7; emit('fx', 'revive', q.x, q.z, q.y); } continue; } if ((q.x - u.x) ** 2 + (q.z - u.z) ** 2 < a.r * a.r) { q.hp = Math.min(q.max, q.hp + h + q.max * (ult ? .5 : .15)); emit('heal', q, h); } } if (a.buff) buff('dmg.unit*' + (1 + a.buff), a.t, a.name); emit('fx', 'healRing', u.x, u.z, u.y, a.r); break; }
    case 'buff': buff(`dmg.unit*${1 + a.mul * (ult ? Math.min(u.q.ult, 4) : 1)},dmg.hero*${1 + a.mul}` + (a.as ? `,as.unit*${1 + a.as},as.hero*${1 + a.as}` : ''), a.t, a.name); if (a.heal) for (const q of G.units) if (!q.dead) q.hp = q.max; emit('fx', 'buff', u.x, u.z, u.y, 14); break;
    case 'summon': for (let i = 0; i < a.n; i++) { const g = i / a.n * 6.28; summon(a.unit, u.x + Math.sin(g) * 2, u.z + Math.cos(g) * 2, a.t, a.mul * Math.max(1, u.dmg / 40 / Math.max(1, G.stack))); } break;
    case 'freeze': { const c = ult ? u : cluster(u, a.r) || t; area(c.x, c.z, a.r, e => { hurt(e, d, a.elem, u); if (!e.dead) e.st.frz = Math.max(e.st.frz, a.t * (e.boss ? .35 : 1)); }); emit('fx', a.elem === 'ice' ? 'frost' : 'time', c.x, c.z, c.y, a.r); break; }
    case 'rain': { const c = cluster(u, a.r) || t; for (let i = 0; i < a.n; i++) { const g = R() * 6.28, q = Math.sqrt(R()) * a.r, x = c.x + Math.sin(g) * q, z = c.z + Math.cos(g) * q; G.zones.push({ x, z, r: a.big ? 4 : 2.8, dmg: d, elem: a.elem, delay: .4 + i * .16, team: 1, src: u, fx: a.elem === 'phys' ? 'arrows' : a.elem === 'fire' ? 'meteor' : a.elem, warn: a.elem }); emit('zone', G.zones[G.zones.length - 1]); } break; }
    case 'beam': { let b = t; for (const e of L) if (e.hp > b.hp) b = e; hurt(b, d, a.elem, u); area(b.x, b.z, 2.5, e => { if (e !== b) hurt(e, d * .5, a.elem, u); }); emit('fx', 'pillar', b.x, b.z, b.y, 2.5); break; }
    case 'dash': { emit('fx', 'blink', u.x, u.z, u.y); u.x = t.x - Math.sin(u.ry) * 1.2; u.z = t.z - Math.cos(u.ry) * 1.2; emit('fx', 'blink', u.x, u.z, u.y); hurt(t, d, a.elem, u, { crit: .5 }); break; }
    case 'shield': for (const q of G.units) if (!q.dead) q.sh = Math.max(q.sh, q.max * a.mul); G.shield += G.castleMax * .15; emit('fx', 'buff', u.x, u.z, u.y, 16); break;
    case 'execute': { const l = L.filter(e => !e.boss || true).sort((p, q) => p.hp / p.max - q.hp / q.max).slice(0, a.n); for (const e of l) { emit('fx', 'slash', e.x, e.z, e.y); hurt(e, d * (e.hp / e.max < .4 ? 2 : 1), a.elem, u); } break; }
    case 'pull': { const c = cluster(u, a.r) || t; G.zones.push({ x: c.x, z: c.z, r: a.r, dmg: d / a.t, elem: a.elem, delay: 0, dur: a.t, team: 1, src: u, pull: true, slow: .5 }); emit('fx', 'hole', c.x, c.z, c.y, a.r, a.t); break; }
    case 'poison': { const c = cluster(u, a.r) || t; G.zones.push({ x: c.x, z: c.z, r: a.r, dmg: d / a.t, elem: a.elem, delay: 0, dur: a.t, team: 1, src: u, slow: .3 }); emit('fx', 'sand', c.x, c.z, c.y, a.r, a.t); break; }
  }
  u.atk = .01; emit('ability', u, a, ult); emit('sfx', ult ? 'ult' : { fire: 'fireball', ice: 'ice', bolt: 'lightning', holy: 'holy', arcane: 'arcane', phys: 'sword' }[a.elem], u); return true;
}
export function buff(fx, t, name) { const o = G.buffs.find(b => b.name === name); if (o) o.t = t; else { G.buffs.push({ fx, t, name, max: t }); G.dirty = true; } }
export function bossAbility(e, ab) {
  const [k, arg] = ab.split(':'), un = G.units.filter(u => !u.dead); emit('bossAbility', e, k); emit('sfx', 'roar', e);
  switch (k) {
    case 'slam': area(e.x, e.z, 7, u => hurt(u, e.dmg * 1.4, e.elem, e, { knock: 2.5 }), G.units); emit('fx', 'slam', e.x, e.z, e.y - e.fly, 7); break;
    case 'summon': for (let i = 0; i < 5 && G.enemies.length < 95; i++) { const a = i / 5 * 6.28; spawnEnemy(arg, { x: e.x + Math.sin(a) * 3.5, z: e.z + Math.cos(a) * 3.5, ang: e.ry }, e.lvl, { minion: 1 }); } emit('fx', 'summon', e.x, e.z); break;
    case 'shield': e.sh = e.max * .16; emit('fx', 'shield', e.x, e.z, e.y, 4); break;
    case 'enrage': if (!e.rage) { e.rage = true; e.speed *= 1.35; } emit('fx', 'rage', e.x, e.z, e.y, 4); break;
    case 'beam': { const t = un.sort((a, b) => b.hp - a.hp)[0], [cx, cz] = center(G.castle); const x = t ? t.x : cx, z = t ? t.z : cz; if (t) hurt(t, e.dmg * 3, e.elem, e); area(x, z, 3, u => hurt(u, e.dmg, e.elem, e), G.units); emit('beam', e, x, z); break; }
    case 'meteors': for (let i = 0; i < 6; i++) { const t = un[Math.floor(R() * un.length)], a = R() * 6.28, x = (t ? t.x : 0) + Math.sin(a) * 4, z = (t ? t.z : 0) + Math.cos(a) * 4; G.zones.push({ x, z, r: 3.2, dmg: e.dmg * 1.5, elem: 'fire', delay: 1.3 + i * .25, team: 2, src: e, warn: 'enemy' }); emit('zone', G.zones[G.zones.length - 1]); } break;
    case 'frost': area(e.x, e.z, 13, u => { hurt(u, e.dmg * .6, 'ice', e); u.st.frz = 2.4; }, G.units); emit('fx', 'frost', e.x, e.z, e.y - e.fly, 13); break;
    case 'chainbolt': { let px = e.x, pz = e.z, py = e.y + 2; const l = un.sort((a, b) => (a.x - e.x) ** 2 + (a.z - e.z) ** 2 - (b.x - e.x) ** 2 - (b.z - e.z) ** 2).slice(0, 7); for (const u of l) { emit('bolt', px, py, pz, u.x, u.y + 1, u.z); hurt(u, e.dmg * 1.1, 'bolt', e); px = u.x; pz = u.z; py = u.y + 1; } emit('sfx', 'thunder', e); break; }
    case 'heal': e.hp = Math.min(e.max, e.hp + e.max * .07); emit('heal', e, e.max * .07); emit('fx', 'healRing', e.x, e.z, e.y, 5); break;
    case 'teleport': case 'charge': { const [cx, cz] = center(G.castle), a = Math.atan2(cx - e.x, cz - e.z), d = Math.max(0, Math.hypot(cx - e.x, cz - e.z) - 9), m = Math.min(9, d); emit('fx', k === 'charge' ? 'quake' : 'blink', e.x, e.z, e.y); if (k === 'teleport' || e.fly) { e.x += Math.sin(a) * m; e.z += Math.cos(a) * m; } area(e.x, e.z, 5, u => hurt(u, e.dmg * 1.2, e.elem, e, { knock: 2 }), G.units); emit('fx', k === 'charge' ? 'slam' : 'blink', e.x, e.z, e.y - e.fly, 5); break; }
    case 'drain': { let h = 0; area(e.x, e.z, 10, u => { h += hurt(u, e.dmg * .9, 'arcane', e); emit('bolt', u.x, u.y + 1, u.z, e.x, e.y + 2, e.z, '#b04bff'); }, G.units); e.hp = Math.min(e.max, e.hp + e.max * .03 + h); break; }
    case 'quake': area(e.x, e.z, 11, u => { hurt(u, e.dmg * .8, 'phys', e, { knock: 1 }); u.st.stun = 1.2; }, G.units); for (const b of world().b) { const [x, z] = center(b); if (!b.broken && b.t !== 'road' && b.t !== 'castle' && Math.hypot(x - e.x, z - e.z) < 9) hurtB(b, e.dmg * .7, e); } emit('fx', 'slam', e.x, e.z, e.y, 11); break;
    case 'gravity': area(e.x, e.z, 18, u => { u.x += (e.x - u.x) * .6; u.z += (e.z - u.z) * .6; hurt(u, e.dmg * .8, 'arcane', e); }, G.units); emit('fx', 'hole', e.x, e.z, e.y - e.fly, 12, 1.5); break;
  }
}
