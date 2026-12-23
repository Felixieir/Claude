export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
export function weighted(list, w, r = Math.random) { let s = 0; for (const x of list) s += w(x); let t = r() * s; for (const x of list) { t -= w(x); if (t <= 0) return x; } return list[list.length - 1]; }
// Wert-Rauschen (deterministisch) für Terrain
export function makeNoise(seed) {
  const P = new Uint8Array(512), r = mulberry(seed); const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = [[1,1],[-1,1],[1,-1],[-1,-1],[1.41,0],[-1.41,0],[0,1.41],[0,-1.41]];
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const xi = X & 255, yi = Y & 255;
    const g = (h, a, b) => { const v = G[h & 7]; return v[0] * a + v[1] * b; };
    const aa = P[P[xi] + yi], ab = P[P[xi] + yi + 1], ba = P[P[xi + 1] + yi], bb = P[P[xi + 1] + yi + 1];
    const u = f(x), v = f(y);
    const a = g(aa, x, y) + (g(ba, x - 1, y) - g(aa, x, y)) * u, b = g(ab, x, y - 1) + (g(bb, x - 1, y - 1) - g(ab, x, y - 1)) * u;
    return (a + (b - a) * v) * 0.7;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, q = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); q += a; x *= 2.03; y *= 2.03; a *= 0.5; } return s / q; };
  return { n2, fbm };
}
