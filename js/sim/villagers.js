// Sichtbare Dorfbewohner: Zustandsautomat mit Wegfindung, Arbeit, Bedürfnissen
import { G, world, gain, stat } from './ctx.js'; import { emit } from '../core/bus.js'; import { BUILDINGS } from '../data/buildings.js';
import { NAMES_M, NAMES_F, SURN, TALENT, CLOTH, LINES } from '../data/villagers.js'; import { add, mul } from './stats.js'; import { center, footprint } from './path.js'; import { prodOf } from './economy.js'; import { clamp } from '../core/num.js'; import { N, toTile } from './terrain.js';
const R = Math.random, pick = a => a[Math.floor(R() * a.length)];
export function spawnVillager() { const f = R() < .5, v = { id: 'v' + Math.floor(R() * 1e9), f, name: pick(f ? NAMES_F : NAMES_M) + ' ' + pick(SURN), col: pick(CLOTH), lvl: 1, xp: 0, spd: .9 + R() * .25, happy: 60, hunger: R() * .4, rest: R() * .4, soc: R() * .4, tal: R() < .1 + add('vil.talent') ? pick(Object.keys(TALENT)) : null, job: 'idle', at: 0, del: 0 }; G.s.vill.push(v); emit('villager', v); return v; }
export const targetCount = () => clamp(Math.min(3 + Math.floor((G.s.pop - 3) * .6), 16 + add('vil.count')), 3, 44);
const near = (b, x, z) => { // Zugangspunkt am Gebäuderand (Vorderseite bevorzugt)
  const [w, d] = footprint(b.t, b.r), [cx, cz] = center(b); const a = b.r * Math.PI / 2, fx = Math.sin(a), fz = Math.cos(a), off = (b.r % 2 ? w : d) + .9; return [cx + fx * off + (R() - .5) * 1.4 * Math.abs(fz), cz + fz * off + (R() - .5) * 1.4 * Math.abs(fx)]; };
function assignJobs() {
  const w = world(), vs = G.s.vill, slots = []; for (const b of w.b) { const d = BUILDINGS[b.t]; if (b.done < 1 || !d.workers) continue; for (let i = 0; i < Math.min(d.workers, 2); i++) slots.push([b, i]); } slots.sort((a, b) => a[1] - b[1] || (BUILDINGS[b[0].t].job ? 1 : 0) - (BUILDINGS[a[0].t].job ? 1 : 0));
  const taken = new Map(); for (const v of vs) { const b = w.b.find(q => q.id === v.at); if (!b) { v.at = 0; v.job = 'idle'; } else taken.set(b.id, (taken.get(b.id) || 0) + 1); }
  for (const v of vs) if (!v.at) { const s = slots.find(([b, i]) => (taken.get(b.id) || 0) <= i); if (!s) break; v.at = s[0].id; v.job = BUILDINGS[s[0].t].job || 'work'; taken.set(v.at, (taken.get(v.at) || 0) + 1); }
  for (const b of w.b) b.wb = 1; for (const v of vs) { const b = v.at && w.b.find(q => q.id === v.at); if (b) b.wb = (b.wb || 1) + .02 * Math.min(v.lvl, 50) * (.5 + v.happy / 100); }
}
let jt = 0;
const rt = v => v.rt || Object.defineProperty(v, 'rt', { configurable: true, writable: true, value: { st: 'home', t: R() * 3, x: 0, z: 0, ry: 0, path: null, pi: 0, ph: 0, walk: 0, act: 0, mode: 0, carry: null, vis: true, y: 0, init: false }, enumerable: false, writable: true }).rt;
const goTo = (r, x, z, next) => { r.path = G.grid.path(r.x, r.z, x, z); r.pi = 0; r.next = next; if (r.path) { r.st = 'walk'; return true; } r.st = 'idle'; r.t = 1.5; return false; };
const homeOf = v => { const w = world(), hs = w.b.filter(b => (b.t === 'house' || b.t === 'castle') && b.done >= 1); return hs.length ? hs[parseInt(v.id.slice(1)) % hs.length] : G.castle; };
export function tickVillagers(dt) {
  const s = G.s, night = s.clock.phase === 'night'; jt -= dt; if (jt <= 0) { jt = 2; if (s.vill.length < targetCount()) spawnVillager(); else if (s.vill.length > targetCount() + 2) s.vill.pop(); assignJobs(); }
  const sites = world().b.filter(b => b.done < 1); let nb = 0;
  for (const v of s.vill) {
    const r = rt(v); if (!r.init) { r.init = true; const h = homeOf(v); if (h) { [r.x, r.z] = near(h); } r.st = 'idle'; r.t = R() * 2; }
    v.hunger = Math.min(1, v.hunger + dt * .006); v.rest = Math.min(1, v.rest + dt * .004); v.soc = Math.min(1, v.soc + dt * .005); v.happy += (clamp(s.happy + 15 - v.hunger * 35 - v.rest * 20 - v.soc * 12, 5, 100) - v.happy) * dt * .05; r.walk = Math.max(0, r.walk - dt * 6); r.say = r.say > 0 ? r.say - dt : 0;
    const sp = 2.6 * v.spd * mul('vil.speed') * (v.tal === 'fast' ? 1.4 : 1);
    if (night && !['flee', 'hidden'].includes(r.st)) { const h = homeOf(v); r.carry = null; r.act = 0; r.mode = 0; if (h) { const [x, z] = near(h); r.vis = true; if (!goTo(r, x, z, 'hide')) { r.st = 'hidden'; r.vis = false; } else r.st = 'flee'; } }
    switch (r.st) {
      case 'walk': case 'flee': {
        const p = r.path; if (!p || r.pi >= p.length) { r.st = r.next || 'idle'; r.t = 0; r.path = null; break; }
        const dx = p[r.pi] - r.x, dz = p[r.pi + 1] - r.z, d = Math.hypot(dx, dz), i = toTile(r.z) * N + toTile(r.x), m = sp * (G.grid.kind[i] === 4 ? 1.6 : 1) * (r.st === 'flee' ? 1.7 : 1) * (r.carry ? .85 : 1) * dt; r.walk = Math.min(1, r.walk + dt * 12); r.ph += m * 3.1; const a = Math.atan2(dx, dz); let da = a - r.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); r.ry += da * Math.min(1, dt * 10); if (d <= m) { r.x = p[r.pi]; r.z = p[r.pi + 1]; r.pi += 2; } else { r.x += dx / d * m; r.z += dz / d * m; } break; }
      case 'hide': r.st = 'hidden'; r.vis = false; v.rest = Math.max(0, v.rest - .5); break;
      case 'hidden': r.vis = false; v.rest = Math.max(0, v.rest - dt * .05); v.hunger = Math.max(0, v.hunger - dt * .03); if (!night) { r.t += dt; if (r.t > (parseInt(v.id.slice(1)) % 30) / 10) { r.st = 'idle'; r.t = 0; r.vis = true; } } break;
      case 'eat': r.mode = 5; r.t -= dt; r.act = 0; v.hunger = Math.max(0, v.hunger - dt * .35); if (r.t <= 0) { r.mode = 0; r.st = 'idle'; } break;
      case 'chat': r.mode = 0; r.t -= dt; v.soc = Math.max(0, v.soc - dt * .3); if (r.t <= 0) r.st = 'idle'; break;
      case 'sleep': r.t -= dt; v.rest = Math.max(0, v.rest - dt * .25); r.vis = false; if (r.t <= 0) { r.vis = true; r.st = 'idle'; } break;
      case 'work': { const b = world().b.find(q => q.id === v.at); if (!b) { r.st = 'idle'; break; } r.t -= dt; r.act = (r.act + dt * (v.job === 'mine' || v.job === 'forge' ? 1.15 : .95)) % 1; r.mode = v.job === 'work' || v.job === 'haul' ? 1 : 1; if (r.act > .5 && !r.hit) { r.hit = 1; emit('work', v, r, v.job); } if (r.act < .3) r.hit = 0; if (r.t <= 0) { r.act = 0; r.mode = 0; const c = { chop: 'wood', mine: 'stone', farm: 'wheat', forge: 'crate' }[v.job] || 'crate'; r.carry = c; const store = nearestStore(r.x, r.z), [x, z] = near(store); goTo(r, x, z, 'deliver'); } break; }
      case 'deliver': { r.carry = null; const b = world().b.find(q => q.id === v.at); if (b && b.eff > 0) { const p = prodOf(b); let mn = null; for (const q in p) { const n = p[q] * 2.2 * mul('vil.haul') * (1 + v.lvl * .05) * (v.tal === 'strong' ? 2 : 1) * b.eff; gain(q, n); if (!mn) mn = [q, n]; } if (mn) emit('deliver', v, r, mn); } v.del = (v.del || 0) + 1; v.xp += mul('vil.xp') * (v.tal === 'master' ? 3 : 1); const need = 3 + v.lvl * 2; if (v.xp >= need) { v.xp -= need; v.lvl++; emit('vilLevel', v, r); } r.st = 'idle'; r.t = .2; break; }
      case 'build': { const b = world().b.find(q => q.id === r.site); if (!b || b.done >= 1) { r.st = 'idle'; r.act = 0; r.mode = 0; break; } r.act = (r.act + dt * 1.6) % 1; r.mode = 1; const [cx, cz] = center(b); r.ry = Math.atan2(cx - r.x, cz - r.z); if (r.act > .5 && !r.hit) { r.hit = 1; emit('work', v, r, 'build'); } if (r.act < .3) r.hit = 0; break; }
      default: { // idle → Entscheidung
        r.t -= dt; r.act = 0; r.mode = 0; if (r.t > 0) break; r.vis = true;
        if (sites.length && nb < 5) { nb++; const b = sites[Math.floor(R() * sites.length)], [w, d] = footprint(b.t, b.r), [cx, cz] = center(b), a = R() * 6.28, x = cx + Math.sin(a) * (w + .8), z = cz + Math.cos(a) * (d + .8); r.site = b.id; if (goTo(r, x, z, 'build')) break; }
        if (v.hunger > .75) { const bk = world().b.find(b => (b.t === 'bakery' || b.t === 'market') && b.done >= 1) || G.castle; const [x, z] = near(bk); r.next = 'eat'; if (goTo(r, x, z, 'eat')) { r.eatT = 1; } r.t = 3.5; break; }
        if (v.rest > .85) { const [x, z] = near(homeOf(v)); goTo(r, x, z, 'sleep'); r.t = 5; break; }
        if (v.soc > .7) { const o = pick(s.vill), q = o.rt; if (o !== v && q && q.vis && (q.st === 'idle' || q.st === 'walk')) { q.st = 'chat'; q.t = 4; r.st = 'chat'; r.t = 4; if (Math.hypot(q.x - r.x, q.z - r.z) > 3) { if (goTo(r, q.x + 1, q.z, 'chat')) r.t = 4; } q.ry = Math.atan2(r.x - q.x, r.z - q.z); r.ry = q.ry + Math.PI; r.say = 3.2; r.line = pick(LINES); emit('chat', v, r); break; } v.soc = .5; }
        const b = v.at && world().b.find(q => q.id === v.at); if (b && !b.broken) { let x, z; const [cx, cz] = center(b); if (v.job === 'chop') { const t = nearestTree(cx, cz, v); if (t) { const a = Math.atan2(r.x - t.x, r.z - t.z); x = t.x + Math.sin(a) * .9; z = t.z + Math.cos(a) * .9; r.face = [t.x, t.z]; } else [x, z] = near(b); } else if (v.job === 'farm') { x = cx + (R() - .5) * 3.6; z = cz + (R() - .5) * 3.6; r.face = null; } else { [x, z] = near(b); r.face = [cx, cz]; } if (goTo(r, x, z, 'work')) r.wt = 1; r.t = 5 + R() * 2; break; }
        const a = R() * 6.28, c = homeOf(v), [cx, cz] = c ? center(c) : [0, 0], x = cx + Math.sin(a) * (5 + R() * 9), z = cz + Math.cos(a) * (5 + R() * 9); if (G.grid.pass(toTile(x), toTile(z))) goTo(r, x, z, 'idle'); r.t = 1 + R() * 2.5; }
    }
    if (r.st === 'work' && r.t <= 0 && r.wt) { r.wt = 0; r.t = (5 + R() * 2) / (.8 + v.spd * .3); if (r.face) r.ry = Math.atan2(r.face[0] - r.x, r.face[1] - r.z); } else if ((r.st === 'eat' || r.st === 'chat' || r.st === 'sleep') && r.t <= 0) r.t = 4;
    r.y = G.terrain.at(r.x, r.z);
  }
  // Baufortschritt
  for (const b of sites) { const n = s.vill.filter(v => v.rt?.st === 'build' && v.rt.site === b.id).length, d = BUILDINGS[b.t]; b.done = Math.min(1, b.done + dt * (.13 + n * .16) / (.6 + d.size[0] * d.size[1] * .1)); if (b.done >= 1) { G.dirty = true; emit('built', b); emit('sfx', 'build', b); } }
}
function nearestStore(x, z) { let best = G.castle, d = 1e9; for (const b of world().b) if ((b.t === 'warehouse' || b.t === 'castle' || b.t === 'harbor') && b.done >= 1) { const [cx, cz] = center(b), e = Math.hypot(cx - x, cz - z); if (e < d) { d = e; best = b; } } return best; }
export function nearestTree(x, z, v) { let best = null, d = 26; const o = v ? parseInt(v.id.slice(1)) % 5 : 0; let k = 0; const c = []; for (const t of G.terrain.trees) { if (t.gone) continue; const e = Math.hypot(t.x - x, t.z - z); if (e < d) c.push([e, t]); } c.sort((a, b) => a[0] - b[0]); return c.length ? c[Math.min(o, c.length - 1)][1] : null; }
