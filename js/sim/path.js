// Belegungsraster, Flussfeld für Gegner (Dijkstra), A* für Bewohner und Truppen
import { N, TILE, HALF, toTile, tileC } from './terrain.js';
import { BUILDINGS } from '../data/buildings.js';
export const K = { FREE: 0, BUILD: 1, WALL: 2, GATE: 3, ROAD: 4 };
class Heap { constructor() { this.k = []; this.v = []; } get size() { return this.k.length; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.42, 1.42, 1.42, 1.42];
export const footprint = (t, r) => { const [w, d] = BUILDINGS[t].size; return r % 2 ? [d, w] : [w, d]; };
export const center = b => { const [w, d] = footprint(b.t, b.r); return [-HALF + (b.x + w / 2) * TILE, -HALF + (b.z + d / 2) * TILE]; };
export function makeGrid(terrain) {
  const g = { t: terrain, kind: new Uint8Array(N * N), own: new Int32Array(N * N), flow: null, ver: 0 };
  g.set = (b, on) => { const [w, d] = footprint(b.t, b.r), k = b.t === 'wall' ? K.WALL : b.t === 'gate' ? K.GATE : b.t === 'road' ? K.ROAD : K.BUILD; for (let j = b.z; j < b.z + d; j++) for (let i = b.x; i < b.x + w; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; g.kind[j * N + i] = on ? k : 0; g.own[j * N + i] = on ? b.id : 0; } g.flow = null; g.ver++; };
  g.free = (t, x, z, r, ignore = 0) => { const [w, d] = footprint(t, r), D = BUILDINGS[t]; let coast = false; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) { if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) return 'Außerhalb der Karte'; const q = j * N + i; if (terrain.tile[q] !== 2 && !(D.coast && terrain.tile[q] === 1)) return 'Ungeeigneter Untergrund'; if (g.kind[q] && g.own[q] !== ignore && !(t === 'gate' && g.kind[q] === K.WALL) && !(g.kind[q] === K.ROAD && t !== 'road')) return 'Platz ist belegt'; if (terrain.coast[q]) coast = true; } if (D.coast && !coast) return 'Muss an der Küste stehen'; return null; };
  /** Flussfeld zum Schloss: Mauern/Gebäude sind teuer, aber „durchbrechbar“ */
  g.flowField = (tx, tz) => { if (g.flow) return g.flow; const dist = new Float32Array(N * N).fill(1e9), dir = new Int16Array(N * N).fill(-1), h = new Heap(), s = tz * N + tx; dist[s] = 0; h.push(0, s); while (h.size) { const c = h.pop(), cx = c % N, cz = (c / N) | 0, dc = dist[c]; for (let k = 0; k < 8; k++) { const x = cx + DX[k], z = cz + DZ[k]; if (x < 0 || z < 0 || x >= N || z >= N) continue; const q = z * N + x; if (!terrain.tile[q]) continue; if (k > 3 && (!terrain.tile[cz * N + x] || !terrain.tile[z * N + cx])) continue; const kd = g.kind[q]; let w = kd === K.WALL ? 11 : kd === K.GATE ? 7 : kd === K.BUILD ? 14 : 1; if (k > 3 && (g.kind[cz * N + x] % 4 || g.kind[z * N + cx] % 4)) w += 5; const nd = dc + w * DC[k]; if (nd < dist[q] - 1e-4) { dist[q] = nd; dir[q] = c; h.push(nd, q); } } } return g.flow = { dist, dir }; };
  g.pass = (i, j, wallOk) => { if (i < 0 || j < 0 || i >= N || j >= N || !terrain.tile[j * N + i]) return false; const k = g.kind[j * N + i]; return k === 0 || k === K.ROAD || k === K.GATE || (wallOk && k === K.WALL); };
  g.los = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1); for (let i = 1; i < n; i++) if (!g.pass(toTile(x0 + (x1 - x0) * i / n), toTile(z0 + (z1 - z0) * i / n))) return false; return true; };
  const G1 = new Float32Array(N * N), FR = new Int32Array(N * N), ST = new Uint32Array(N * N); let stamp = 0;
  /** A*: liefert Wegpunkte [x,z,…] oder null. Zielkachel darf belegt sein (Gebäude betreten). */
  g.path = (x0, z0, x1, z1, max = 3500) => {
    let sx = toTile(x0), sz = toTile(z0), tx = toTile(x1), tz = toTile(z1); if (sx === tx && sz === tz) return [x1, z1]; const goal = tz * N + tx, go = g.own[goal]; stamp++; const s = sz * N + sx, h = new Heap(); G1[s] = 0; ST[s] = stamp; FR[s] = -1; const so = g.own[s]; h.push(0, s); let it = 0, best = s, bh = 1e9;
    while (h.size && it++ < max) { const c = h.pop(), cx = c % N, cz = (c / N) | 0; if (c === goal || (go && g.own[c] === go)) { best = c; bh = 0; break; } for (let k = 0; k < 8; k++) { const x = cx + DX[k], z = cz + DZ[k]; if (x < 0 || z < 0 || x >= N || z >= N) continue; const q = z * N + x, o = g.own[q]; if (!g.pass(x, z) && !(o && (o === go || o === so))) continue; if (k > 3 && (!g.pass(x, cz) || !g.pass(cx, z))) continue; const nd = G1[c] + DC[k] * (g.kind[q] === K.ROAD ? .55 : 1); if (ST[q] === stamp && nd >= G1[q] - 1e-4) continue; ST[q] = stamp; G1[q] = nd; FR[q] = c; const hh = Math.hypot(x - tx, z - tz) * .75; if (hh < bh) { bh = hh; best = q; } h.push(nd + hh, q); } }
    if (bh > 3) return null; const p = []; for (let c = best; c !== -1 && c !== s; c = FR[c]) p.push(tileC((c / N) | 0), tileC(c % N)); p.reverse(); /* z,x umgedreht → x,z */ if (bh === 0) { p.push(x1, z1); } return p.length ? p : [x1, z1];
  };
  return g;
}
