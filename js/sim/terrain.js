// Prozedurales Inselterrain (rein rechnerisch, auch in Node nutzbar). Weltkoordinaten: x,z ∈ [-96,96], Kachel = 2.
import { makeNoise, mulberry, hashStr } from '../core/rng.js';
import { clamp, lerp } from '../core/num.js';
export const N = 96, TILE = 2, HALF = 96, GROUND = 2;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const CFG = { // R: Inselradius, rot: Drehung des Grundrisses, mir: gespiegelt, mt: Berghöhe, river: Flussbreite (0 = keiner)
  green: { R: 74, rot: 0, mt: 21, river: 3.1, seed: 11 }, snow: { R: 72, rot: 2.1, mt: 27, river: 2.8, seed: 23, mir: 1 }, volcano: { R: 70, rot: 4.0, mt: 25, river: 3.0, seed: 37 }, cursed: { R: 73, rot: 1.2, mt: 15, river: 3.4, seed: 41, mir: 1 },
  crystal: { R: 70, rot: 3.3, mt: 23, river: 2.6, seed: 59 }, desert: { R: 76, rot: 5.2, mt: 14, river: 2.4, seed: 61, mir: 1 }, water: { R: 72, rot: .7, mt: 16, river: 2.6, seed: 73 }, sky: { R: 68, rot: 2.8, mt: 18, river: 2.8, seed: 83, mir: 1 },
  dragon: { R: 73, rot: 4.6, mt: 26, river: 3.0, seed: 97 }, shadow: { R: 71, rot: 1.9, mt: 19, river: 3.0, seed: 101, mir: 1 }, heaven: { R: 70, rot: 3.8, mt: 17, river: 2.8, seed: 113 }, cosmic: { R: 68, rot: .3, mt: 20, river: 2.6, seed: 127, mir: 1 },
};
export function makeTerrain(region) {
  const c = CFG[region], ns = makeNoise(c.seed), rnd = mulberry(c.seed * 7919), cs = Math.cos(c.rot), sn = Math.sin(c.rot), m = c.mir ? -1 : 1;
  // Kanonischer Grundriss: Berge im „Norden“ (−Z), Fluss vom Berg östlich am Zentrum vorbei nach Süden
  const toC = (x, z) => [(x * cs + z * sn) * m, -x * sn + z * cs], toW = (x, z) => { x *= m; return [x * cs - z * sn, x * sn + z * cs]; };
  const RIV = [[-9, -45], [2, -38], [16, -33], [27, -24], [31, -10], [28, 4], [31, 18], [40, 30], [52, 42], [66, 56], [80, 68]];
  const riverAt = t => { const f = clamp(t, 0, .9999) * (RIV.length - 1), i = Math.floor(f), u = f - i, P = j => RIV[clamp(j, 0, RIV.length - 1)], q = k => { const a = P(i - 1)[k], b = P(i)[k], d = P(i + 1)[k], e = P(i + 2)[k]; return .5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); }; return [q(0), q(1)]; };
  const RP = []; for (let i = 0; i <= 90; i++) RP.push(riverAt(i / 90));
  const riverD = (x, z) => { let d = 1e9, k = 0; for (let i = 0; i < RP.length - 1; i++) { const [ax, az] = RP[i], [bx, bz] = RP[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), e = Math.hypot(x - ax - dx * t, z - az - dz * t); if (e < d) { d = e; k = (i + t) / (RP.length - 1); } } return [d, k]; };
  const height = (wx, wz) => {
    const [x, z] = toC(wx, wz), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const coast = c.R + ns.fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 3) * 17;
    const land = ss(coast + 5, coast - 9, r);
    let h = lerp(-7, GROUND, land);
    if (land > .98) h += ns.fbm(x * .035, z * .035, 3) * 1.1 * ss(24, 60, r); // sanfte Hügel außen
    // Bergmassiv
    const md = Math.hypot((x + 14) / 34, (z + 60) / 17), e2 = Math.hypot((x - 34) / 15, (z + 50) / 12), e3 = Math.hypot((x + 58) / 11, (z + 22) / 17);
    const ridge = 1 - Math.abs(ns.fbm(x * .055 + 9, z * .055, 4)) * 1.5, mm = Math.max(ss(1, .18, md), ss(1, .25, e2) * .62, ss(1, .3, e3) * .5);
    h += mm * c.mt * (.45 + .75 * ridge) * (land > .3 ? 1 : land * 3.3);
    if (c.river) { const [d, k] = riverD(x, z), w = c.river * (.8 + k * .6), v = ss(w + 1.7, w * .55, d); if (k > .015) h = lerp(h, Math.min(h, -1.15), v); }
    return h;
  };
  const t = { region, c, height, toW, toC, ns };
  t.h = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) t.h[j * (N + 1) + i] = height(-HALF + i * TILE, -HALF + j * TILE);
  t.at = (x, z) => { const fx = clamp((x + HALF) / TILE, 0, N - .001), fz = clamp((z + HALF) / TILE, 0, N - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, q = t.h, w = N + 1; return (q[j * w + i] * (1 - u) + q[j * w + i + 1] * u) * (1 - v) + (q[(j + 1) * w + i] * (1 - u) + q[(j + 1) * w + i + 1] * u) * v; };
  // Kacheltypen: 0 unpassierbar, 1 begehbar, 2 bebaubar, 3 Brücke ; coast: nahe Wasser
  t.tile = new Uint8Array(N * N); t.coast = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const w = N + 1, a = t.h[j * w + i], b = t.h[j * w + i + 1], d = t.h[(j + 1) * w + i], e = t.h[(j + 1) * w + i + 1], lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e); let k = 0; if (lo > .25 && hi - lo < 2.1 && hi < 6) k = 1; if (lo > 1.55 && hi < 3.1 && hi - lo < .75) k = 2; t.tile[j * N + i] = k; }
  // Brücken über den Fluss an zwei Stellen
  t.bridges = []; for (const k of [.47, .245]) { const [x, z] = riverAt(k), [x2, z2] = riverAt(k + .02), [wx, wz] = toW(x, z), [w2x, w2z] = toW(x2, z2); let ang = Math.atan2(w2x - wx, w2z - wz) + Math.PI / 2; ang = Math.round(ang / (Math.PI / 2)) * Math.PI / 2; const alongZ = Math.abs(Math.cos(ang)) > .5; const ci = Math.floor((wx + HALF) / TILE), cj = Math.floor((wz + HALF) / TILE); for (let o = -4; o <= 4; o++) for (let q = 0; q <= 1; q++) { const i = ci + (alongZ ? q : o), j = cj + (alongZ ? o : q); if (i > 0 && j > 0 && i < N && j < N && t.tile[j * N + i] !== 2) t.tile[j * N + i] = 3; } t.bridges.push({ x: -HALF + (ci + (alongZ ? 1 : .5)) * TILE, z: -HALF + (cj + (alongZ ? .5 : 1)) * TILE, ry: alongZ ? 0 : Math.PI / 2 }); }
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) if (t.tile[j * N + i] >= 1) { for (let b = -3; b <= 3 && !t.coast[j * N + i]; b++) for (let a = -3; a <= 3; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N && t.h[y * (N + 1) + x] < -.6 && Math.hypot(x - N / 2, y - N / 2) > 26) { t.coast[j * N + i] = 1; break; } } }
  // Landepunkte der Gegner: Strand in Hauptrichtungen + Höhle
  t.spawns = []; const seek = ang => { for (let r = 92; r > 30; r -= 1) { const [x, z] = toW(Math.cos(ang) * r, Math.sin(ang) * r), i = Math.floor((x + HALF) / TILE), j = Math.floor((z + HALF) / TILE); if (i > 1 && j > 1 && i < N - 2 && j < N - 2 && t.tile[j * N + i] >= 1 && t.tile[j * N + i] < 3) return { x, z, ang: Math.atan2(-x, -z), kind: 'boat' }; } };
  for (const a of [1.75, 3.0, .12, 2.4]) { const p = seek(a); if (p) t.spawns.push(p); }
  { let best = null; for (let r = 26; r < 60 && !best; r += .5) { const [x, z] = toW(-24, -r); if (t.at(x, z) > 3.4) { const [px, pz] = toW(-24, -r + 3.5); best = { x: px, z: pz, ang: Math.atan2(-px, -pz), kind: 'cave' }; } } if (best) t.spawns.push(best); }
  t.fall = (() => { const [x, z] = toW(-9.5, -46.5), [fx, fz] = toW(-7, -41); return { x, z, dir: Math.atan2(fx - x, fz - z) }; })();
  t.river = RP.map(p => toW(p[0], p[1]));
  // Dekoration: Bäume/Felsen/Blumen (Position, Typ-Index, Skalierung)
  t.trees = []; t.decor = []; const occ = (x, z) => t.tile[Math.floor((z + HALF) / TILE) * N + Math.floor((x + HALF) / TILE)] || 0;
  for (let k = 0; k < 5200 && t.trees.length < 620; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 80, x = Math.cos(a) * r, z = Math.sin(a) * r, h = t.at(x, z), dens = ns.fbm(x * .04 + 30, z * .04, 2); if (h < 1.2 || h > 9) continue; const slope = Math.abs(t.at(x + 1.5, z) - t.at(x - 1.5, z)) + Math.abs(t.at(x, z + 1.5) - t.at(x, z - 1.5)); if (slope > 3) continue; if (r < 17) continue; if (dens < lerp(.22, -.16, ss(17, 62, r))) continue; if (occ(x, z) === 3) continue; if (t.spawns.some(s => Math.hypot(s.x - x, s.z - z) < 5)) continue; t.trees.push({ x, z, v: rnd() < .5 ? 0 : 1, s: .75 + rnd() * .55, r: rnd() * 6.283, id: t.trees.length }); }
  for (let k = 0; k < 6000 && t.decor.length < 900; k++) { const x = (rnd() - .5) * 170, z = (rnd() - .5) * 170, h = t.at(x, z); if (h < -1.2 || h > 14 || (h > -.3 && h < .9)) continue; t.decor.push({ x, z, h, k: rnd(), s: .7 + rnd() * .7, r: rnd() * 6.283 }); }
  // Geheime Orte & Schatzpositionen
  const spots = []; for (let k = 0; k < 3000 && spots.length < 60; k++) { const a = rnd() * 6.283, r = 22 + rnd() * 48, x = Math.cos(a) * r, z = Math.sin(a) * r; if (occ(x, z) !== 2 && occ(x, z) !== 1) continue; if (spots.some(p => Math.hypot(p.x - x, p.z - z) < 7)) continue; if (t.spawns.some(p => Math.hypot(p.x - x, p.z - z) < 7)) continue; spots.push({ x, z }); }
  t.spots = spots; const far = spots.slice().sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)); t.secrets = far.filter((_, i) => i % 4 === 0).slice(0, 5);
  return t;
}
export const toTile = v => Math.floor((v + HALF) / TILE); export const tileC = i => -HALF + (i + .5) * TILE;
