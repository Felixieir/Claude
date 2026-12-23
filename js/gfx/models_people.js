// Menschen, Truppen, Helden, Bewohner, Tiere und Tragegüter: CM[id] = k => void. Mensch ≈ 1.7. Blick +Z, linke Körperseite = +X.
// Farb-Kürzel (Spec): '#rrggbb' normal · '*#…' Metall · '~#…' einfärbbarer Stoff · '!2.2#…' leuchtend (Emission 2.2)
import { Kit, M } from './kit.js';
import { hashStr } from '../core/rng.js';
const CM = {}, PI = Math.PI;
const GOLD = '*#f0b93c', STEEL = '*#c9d3e0', DSTEEL = '*#7f8da2', IRON = '*#5d6674', BLUE = '#2f62cf', DBLUE = '#1f3f94', LEA = '#7a4d2b', DLEA = '#4f311d', WOOD = '#8a5c34', SKIN = '#f0bd94', WHITE = '#f3f1ea';

// ══════════ Baukasten ══════════
let LOW = 0; // Detailstufe: 0 Helden, 1 Truppen, 2 Bewohner
/** Leuchtfarben kräftiger, damit sie durch Emission/Tonemapping nicht weiß ausbrennen */
const vivid = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), m = Math.max(...v); return '#' + v.map(x => Math.round(m * (x / m) ** 2.4 * 255).toString(16).padStart(2, '0')).join(''); };
const SPC = new Map();
const spec = s => { let r = SPC.get(s); if (!r) { const i = s.indexOf('#'), p = s.slice(0, i); r = { c: s.slice(i), e: p === '' ? null : p === '*' ? -.8 : p === '~' ? -2 : +p.slice(1) }; if (r.e >= 1.3) { r.c = vivid(r.c); r.e = 1 + (r.e - 1) * .55; } SPC.set(s, r); } return r; };
const ink = (k, s, f) => { const q = spec(s); if (q.e === null) f(q.c); else k.glow(q.e, () => f(q.c)); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Glatt schattiertes Punktgitter G[reihe unten→oben][i]; col = Spec oder Liste je Reihe. o: {wrap, two, flat, grad:[unten,oben], jit} */
function grid(k, G, col, o = {}) {
  const J = G.length, N = G[0].length, n = o.wrap === false ? N - 1 : N, nm = G.map(r => r.map(() => [0, 0, 0])), oj = k.jit;
  for (let j = 0; j < J - 1; j++) for (let i = 0; i < n; i++) { const q = (i + 1) % N, f = cross(sub(G[j + 1][q], G[j][i]), sub(G[j + 1][i], G[j][q])); for (const [a, b] of [[j, i], [j, q], [j + 1, q], [j + 1, i]]) nm[a][b] = add(nm[a][b], f); }
  G.forEach((r, j) => { if (r.every(p => Math.hypot(...sub(p, r[0])) < 1e-5)) { const s = nm[j].reduce((a, b) => add(a, b), [0, 0, 0]); nm[j] = r.map(() => s); } nm[j] = nm[j].map(unit); });
  k.jit = o.jit ?? (o.flat ? .045 : .015); const g = o.grad || [1, 1];
  const S = (j, i) => (.84 + .2 * (nm[j][i][1] * .5 + .5)) * mix(g[0], g[1], j / (J - 1));
  for (let j = 0; j < J - 1; j++) ink(k, Array.isArray(col) ? col[Math.min(j, col.length - 1)] : col, c => {
    for (let i = 0; i < n; i++) { const q = (i + 1) % N, P = [[j, i], [j, q], [j + 1, q], [j + 1, i]]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, d] = t.map(x => P[x]), p = x => G[x[0]][x[1]], m = x => nm[x[0]][x[1]], v = x => m(x).map(e => -e), sh = [S(...a), S(...b), S(...d)];
      if (o.flat) k.tri(p(a), p(b), p(d), c, 0, 0, 0, sh); else k.tri(p(a), p(b), p(d), c, m(a), m(b), m(d), sh);
      if (o.two) k.tri(p(a), p(d), p(b), c, v(a), v(d), v(b), [sh[0] * .78, sh[2] * .78, sh[1] * .78]); } }
  });
  k.jit = oj;
}
/** Körper aus waagerechten Ellipsen: R = [[y, rx, rz, cz=0, cx=0], …] von unten nach oben. o.pleat = Faltentiefe */
const loft = (k, R, seg, col, o = {}) => grid(k, R.map(([y, rx, rz = rx, cz = 0, cx = 0]) => Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * PI + (o.a0 || 0), f = 1 + (i % 2 ? -1 : 1) * (o.pleat || 0) * (y < (o.pleatY ?? 9) ? 1 : 0); return [Math.sin(a) * rx * f + cx, y, Math.cos(a) * rz * f + cz]; })), col, o);
/** Schlauch entlang von Punkten; Radius = Zahl oder [quer, hoch]. o.cap schließt das Ende */
function pipe(k, pts, rad, col, seg = 6, o = {}) {
  const n = pts.length, G = []; let V = null;
  if (o.cap) { const d = unit(sub(pts[n - 1], pts[n - 2])), r = rad[n - 1], e = Array.isArray(r) ? Math.min(...r) : r; pts = [...pts, add(pts[n - 1], d, e * .45)]; rad = [...rad, 0]; }
  if (o.dome) { const d = unit(sub(pts[0], pts[1])), r = rad[0]; pts = [add(pts[0], d, r * .8), add(pts[0], d, r * .5), ...pts]; rad = [0, r * .8, ...rad]; if (Array.isArray(col)) col = [col[0], col[0], ...col]; }
  if (o.cap0) { const d = unit(sub(pts[0], pts[1])), r = rad[0], e = Array.isArray(r) ? Math.min(...r) : r; pts = [add(pts[0], d, e * .45), ...pts]; rad = [0, ...rad]; if (Array.isArray(col)) col = [col[0], ...col]; }
  pts.forEach((p, j) => {
    const T = unit(sub(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)])); if (!V) V = Math.abs(T[2]) < .8 ? [0, 0, 1] : [0, 1, 0];
    V = unit(add(V, T, -(V[0] * T[0] + V[1] * T[1] + V[2] * T[2]))); const U = cross(T, V), [u, v] = Array.isArray(rad[j]) ? rad[j] : [rad[j], rad[j]];
    G.push(Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * PI; return add(add(p, U, Math.sin(a) * u), V, Math.cos(a) * v); }));
  });
  grid(k, G, col, o);
}
/** Schräger Gurt über der Brust, s = Seite der Hüfte */
const strap = (k, s, col, w = 1, d = 0, r = .03) => pipe(k, [[s * .17 * w, .71, .15 + d], [s * .09 * w, .8, .186 + d], [-s * .03 * w, .91, .197 + d], [-s * .18 * w, 1.06, .125 + d]], [[r, .012], [r, .012], [r, .012], [r, .012]], col, 4);
/** Flache Scheibe (Augen, Embleme), Blick +Z */
const disc = (k, x, y, z, rx, ry, col, yaw = 0, seg = 7, pitch = 0) => ink(k, col, c => { const oj = k.jit; k.jit = 0; k.push(x, y, z, yaw, 1, pitch); const P = Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * PI + PI / seg; return [Math.sin(a) * rx, -Math.cos(a) * ry, 0]; }); for (let i = 1; i < seg - 1; i++) k.tri(P[0], P[i], P[i + 1], c); k.pop(); k.jit = oj; });
/** Blatt/Feder von a nach b, w = Breitenvektor (beidseitig) */
const leaf = (k, a, b, w, col, m = .5) => ink(k, col, c => { const p = t => add(a, sub(b, a), t), q = p(m), r = p(m + (1 - m) * .65); k.sheet([a, add(q, w), add(r, w, .8), b, add(r, w, -.8), add(q, w, -1)], c); });
/** Facettierter Stern, Mitte erhaben */
const star = (k, x, y, z, r, col, n = 5, inn = .45, yaw = 0, d = .02) => ink(k, col, c => { k.push(x, y, z, yaw); const P = Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI, q = i % 2 ? r * inn : r; return [-Math.sin(a) * q, Math.cos(a) * q, 0]; }); for (let i = 0; i < n * 2; i++) { const b = P[(i + 1) % (n * 2)]; k.tri([0, 0, d], P[i], b, c); k.tri([0, 0, -d], b, P[i], c); } k.pop(); });
const orb = (k, r, x, y, z, col, s, seg = 6, rings = 4) => ink(k, col, c => k.ball(r, x, y, z, c, s, { seg, rings }));
const bx = (k, w, h, d, x, y, z, col, o) => ink(k, col, c => k.box(w, h, d, x, y, z, c, { nobottom: LOW > 0, ...o }));
const crystal = (k, x, y, z, r, h, col, o = {}) => ink(k, col, c => { k.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); k.cyl(0, r, h * .62, o.seg || 5, 0, 0, 0, c, { open: true }); k.push(0, 0, 0, 0, [1, -1, 1]).cyl(0, r, h * .38, o.seg || 5, 0, 0, 0, c, { open: true }).pop(); k.pop(); });
const flame = (k, x, y, z, s, a = '!2.4#ff7a1c', b = '!3#ffd65a') => k.part(M.FLAME, x, y, z, () => { pipe(k, [[x, y, z], [x, y + s * .5, z], [x, y + s * 1.5, z]], [s * .22, s * .42, 0], a, 6); pipe(k, [[x, y + s * .05, z + s * .12], [x, y + s * .4, z + s * .16], [x, y + s * .95, z + s * .1]], [s * .12, s * .26, 0], b, 5); }, 1, x * 7);

// ── Kopf (lokal: Mittelpunkt 0, Höhe ±.27) ──
const HEAD = [[-.262, 0, 0, .055], [-.245, .085, .075, .055], [-.17, .165, .155, .035], [-.06, .213, .21, .012], [.06, .228, .226, 0], [.16, .2, .2, -.01], [.235, .115, .12, -.012], [.265, 0, 0, -.012]];
const headAt = y => { let j = 0; while (j < HEAD.length - 2 && HEAD[j + 1][0] < y) j++; const a = HEAD[j], b = HEAD[j + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(i => mix(a[i], b[i], i < 3 ? 1 - (1 - t) ** (j > 4 ? 1.5 : 1) : t)); };
const faceZ = (x, y) => { const [rx, rz, cz] = headAt(y); return cz + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); };
/** Schale um den Kopf (Haare, Helme, Kapuzen): f/s/b = Unterkante vorn/seitlich/hinten */
function shell(k, col, o = {}) {
  const { f = .12, s = -.02, b = -.15, inf = 1.1, seg = [12, 10, 8][LOW], rows = [4, 3, 2][LOW], jag = 0, co = .6, tall = 1, peak = 0, tr = Array.isArray(col) ? .03 : 0 } = o, top = .265 * inf * tall, G = [[]], q = tr ? 1 : 0; // tr = Höhe des Randstreifens (Farbe col[0])
  for (let r = 0; r <= rows + q; r++) G.push([]);
  if (tr) col = [col[0], ...col];
  for (let i = 0; i < seg; i++) {
    const a = i / seg * 2 * PI, c = Math.cos(a), e = (c > 0 ? mix(s, f, sst(co - .35, co + .1, c)) : mix(s, b, sst(0, .8, -c))) + (i % 2 ? jag : -jag);
    const pt = (y, m) => { const [rx, rz, cz] = headAt(y / inf / (y > 0 ? tall : 1)); return [Math.sin(a) * rx * m, y, c * rz * m + cz]; };
    G[0].push(pt(e, inf * .93)); if (tr) G[1].push(pt(e, inf * 1.012)); for (let r = 0; r <= rows; r++) { const y = r === rows ? top : mix(e + tr, top, Math.sin(r / rows * PI / 2)), p = pt(y, inf); if (peak) p[2] -= peak * Math.max(0, y / top) ** 2; G[r + 1 + q].push(p); }
    G[rows + 1 + q][i][0] = 0; G[rows + 1 + q][i][2] = -.012 - peak;
  }
  grid(k, G, col, o);
}
/** Gesicht. o: {sk, eye, brow, fem, glow (Augen leuchten), angry, old, mouth} */
function face(k, o) {
  const { sk = SKIN, eye = '#3b2a1c', brow = '#5a3a20', fem, seg = 10 } = o;
  loft(k, HEAD, seg, sk);
  for (const s of [-1, 1]) {
    const x = s * .088, z = faceZ(.088, 0), yw = s * .36;
    if (o.glow) disc(k, x, .005, z + .012, .05, .032, o.glow, yw);
    else { if (fem) disc(k, x + s * .006, .014, z + .004, .058, .064, '#3a2418', yw); disc(k, x, .004, z + .008, .048, .054, '#fbf8f2', yw); disc(k, x - s * .006, .002, z + .016, .033, .044, eye, yw); if (LOW < 2) disc(k, x - s * .006, -.002, z + .021, .018, .026, '#160f0c', yw, 6); disc(k, x + .006, .02, z + .026, .012, .013, '#ffffff', yw, 5); }
    bx(k, .1, .026, .03, x, .078, faceZ(.088, .08) - .002, brow, { ry: yw, rz: s * (o.angry ? .32 : fem ? -.12 : .08) });
    if (o.ears !== false) orb(k, .052, s * .222, -.02, -.01, sk, [.55, 1.15, .8], 5, 3);
    if (o.blush || fem) disc(k, s * .125, -.075, faceZ(.125, -.075) + .005, .034, .022, '#ee9a80', s * .6, 6);
  }
  const n = o.nose || (fem ? .7 : 1); pipe(k, [[0, .02, faceZ(0, .02) - .015], [0, -.045 * (n > 1 ? 1.2 : 1), faceZ(0, -.05) + .032 * n]], [.014, .034 * n], o.noseC || sk, 5, { cap: true });
  if (o.mouth !== false) disc(k, 0, -.128, faceZ(0, -.128) + .006, fem ? .036 : .05, .014, fem ? '#b8433f' : '#8c4434', 0, 6, .25);
}
/** Vollbart: len = Länge unter dem Kinn */
function beard(k, col, len = .15, w = 1) {
  loft(k, [[-.24 - len, .012, .012, .15], [-.24 - len * .55, .09 * w, .06, .13], [-.21, .165 * w, .13, .085], [-.11, .222 * w, .195, .03], [-.03, .226, .13, .0]], 9, col, { grad: [.86, 1.05] });
  for (const s of [-1, 1]) pipe(k, [[0, -.075, faceZ(0, -.08) + .025], [s * .075, -.105, faceZ(.08, -.1) + .03], [s * .13, -.15, faceZ(.13, -.12) + .02]], [.028, .03, .004], col, 5);
}
const braid = (k, pts, r, col, band) => { const n = pts.length; pipe(k, pts, pts.map((_, i) => i === n - 1 ? .005 : r * (i % 2 ? 1.15 : .8)), col, 6); if (band) { const p = pts[n - 2]; orb(k, r * 1.05, p[0], p[1], p[2], band, [1, .6, 1], 6, 3); } };

// ── Körper ──
const boot = (k, x, y, z, col, o = {}) => { const h = o.h ?? .3, c = o.cuff || col, q = o.w || 1; k.push(x, y, z, o.ry || 0, 1, o.rx || 0); if (LOW > 1) loft(k, [[0, 0, 0, .05], [0, .1 * q, .165 * q, .055], [.12, .088 * q, .112 * q, .02], [h - .06, .088 * q, .09 * q], [h, .112 * q, .112 * q]], 6, [DLEA, col, col, c]); else loft(k, [[0, 0, 0, .05], [0, .085 * q, .15 * q, .05], [.05, .1 * q, .165 * q, .055], [.12, .088 * q, .115 * q, .02], [h - .07, .085 * q, .088 * q, 0], [h - .06, .105 * q, .105 * q, 0], [h, .11 * q, .11 * q, 0], [h, .05, .05, 0]], o.seg || (LOW ? 6 : 7), [o.sole || DLEA, o.sole || DLEA, col, col, c, c, c]); k.pop(); };
/**
 * Variabler Humanoid. Maße: hip, wai, sh (Schulter), hc (Kopfmitte), w (Breite), hs (Kopfgröße).
 * Farben: sk, top, low (Unterkörper), pants, boots, sleeve, fore, glove, belt. Rückrufe: head(k), body(k), R(k)/L(k) = in der Hand.
 */
function hum(k, o) {
  const { hip = .56, sh = 1.05, hc = 1.38, w = 1, hs = 1, sk = SKIN, top = BLUE, pants = '#5b4a3e', boots = LEA, fem = false, seg = 10, fat = 0, legAmp = 1, armAmp = 1 } = o, wai = o.wai ?? hip + .13, mid = mix(wai, sh, .6);
  const low = o.low || top, sleeve = o.sleeve || top, fore = o.fore || sleeve, glove = o.glove || sk, lw = o.lw || w;
  if (o.sit) k.part(M.BODY, 0, hip, 0, () => { for (const s of [-1, 1]) { pipe(k, [[s * .08, hip + .02, 0], [s * .27, hip - .02, .25], [s * .33, hip - .3, .16]], [.11, .095, .075], pants, 7); boot(k, s * .335, hip - .5, .14, boots, { cuff: o.cuff, ry: s * .3, h: .26 }); if (o.knee) orb(k, .09, s * .28, hip - .01, .27, o.knee, [1, 1, .8]); } });
  else if (o.legs !== false) for (const s of [-1, 1]) k.part(s < 0 ? M.LEG_R : M.LEG_L, s * .105 * lw, hip, 0, () => {
    const x = s * (fem && o.skirt ? .078 : .11) * lw, X = s * .13 * lw; pipe(k, [[x, hip + .05, 0], [X, hip * .56, .015], [X, .14, 0]], [(fem && o.skirt ? .075 : .112) * lw, .088 * lw, .07 * lw], pants, LOW ? 6 : 7);
    if (o.feet !== false) boot(k, X, 0, 0, boots, { cuff: o.cuff, h: o.bootH ?? hip * .54, w: Math.min(1.25, lw), sole: o.sole }); if (o.knee) orb(k, .085 * lw, X, hip * .6, .055, o.knee, [1, 1.1, .8]);
  }, legAmp);
  k.part(M.BODY, 0, hip, 0, () => {
    const g = fem ? [[hip - .07, .165, .14], [wai, .142, .12], [mid, .188, .16, .018], [sh - .02, .19, .135, 0], [sh + .045, .12, .095]] : [[hip - .07, .185, .145], [wai, .19 + fat * .5, .15 + fat, fat * .4], [mid, .245 + fat * .3, .18 + fat * .6, .008 + fat * .2], [sh - .03, .25, .165], [sh + .05, .15, .115]];
    loft(k, [...g.map(r => [r[0], r[1] * w, r[2] * mix(1, w, .6), r[3] || 0]), [sh + .075, .082, .08], [hc - .2 * hs, .078, .08, .01]], seg, [low, top, top, top, o.collar || top, sk]);
    if (o.belt) { const m = o.robe || o.skirt ? 1.13 : 1.07; const b = g[1]; loft(k, [[wai - .045, b[1] * w * m, (b[2]) * m * mix(1, w, .6), b[3] || 0], [wai + .035, b[1] * w * (m + .01), b[2] * (m + .01) * mix(1, w, .6), b[3] || 0]], seg, o.belt); if (o.buckle !== false) bx(k, .09, .085, .03, 0, wai - .047, b[2] * m * mix(1, w, .6) + (b[3] || 0) + .008, o.buckle || GOLD); }
    if (o.skirt) { const q = o.skirt, L = q.len ?? .24, b = g[1], X = b[1] * w * 1.04, Z = b[2] * 1.04 * mix(1, w, .6), F = q.flare ?? 1.45; loft(k, [[wai - L, X * F * .97, Z * F * 1.02, b[3] || 0], [wai - L, X * F, Z * F * 1.05, b[3] || 0], [wai - L + (q.trimH || .035), X * F * .985, Z * F * 1.03, b[3] || 0], [wai - L * .4, X * mix(1, F, .55), Z * mix(1, F, .55), b[3] || 0], [wai - .02, X, Z, b[3] || 0]], q.seg || 12, [q.trim || q.col, q.trim || q.col, q.col, q.col], { pleat: q.pleat ?? .04, pleatY: wai - .02 }); }
    o.body && o.body(k, { hip, wai, mid, sh, hc, w });
  });
  if (o.robe) {
    const r = o.robe, X = (fem ? .155 : .2) * w, F = r.flare ?? (fem ? .36 : .37), y0 = r.y ?? .035, pl = r.pleat ?? .05, P = [[y0, F * .9, F * .9], [y0, F, F], [y0 + (r.trimH || .07), F * .98, F * .97], [mix(y0, wai, .45), mix(X, F, .6), mix(X, F, .55)], [hip, mix(X, F, .3), mix(X * .85, F, .28)], [wai + .02, X, X * .86]];
    const zf = (y, d = .012) => { let j = 1; while (j < 4 && P[j + 1][0] < y) j++; const t = (y - P[j][0]) / (P[j + 1][0] - P[j][0]); return mix(P[j][2], P[j + 1][2], t) * (1 + pl) + d; }; // Vorderkante der Robe auf Höhe y
    k.part(M.ROBE, 0, wai + .02, 0, () => {
      loft(k, P, r.seg || 14, [r.trim || r.col, r.trim || r.col, r.col, r.col, r.col], { pleat: pl, pleatY: hip - .01, grad: r.grad || [.9, 1.05] });
      if (r.panel) { const q = r.panel, st = (W, d, c) => grid(k, P.slice(1).map(([y]) => [-1, 0, 1].map(u => { const x = u * W * mix(1.25, .75, y / wai), z = zf(y, d); return [x, y + .004, z - x * x / z * .75]; })), c, { wrap: false }); st(q.w, .012, q.trim || q.col); st(q.w * .72, .022, q.col); }
      r.on && r.on(k, zf);
    }, r.amp || 1);
  }
  const hy = sh + .07; k.part(M.HEAD, 0, hy, 0, () => { k.push(0, hc, .012, 0, hs); if (o.face !== false) face(k, { sk, fem, seg, ...o.face }); o.head && o.head(k); k.pop(); });
  const x0 = (fem ? .2 : .255) * w, tk = (o.arm || (fem ? .82 : 1)) * mix(1, w, .5);
  for (const s of [-1, 1]) k.part(s < 0 ? M.ARM_R : M.ARM_L, s * x0, sh - .03, 0, () => {
    const str = s > 0 ? o.strL : o.strR, S = [s * x0, sh - .03, 0], E = str ? [s * (x0 + .06), sh - .25, 0] : [s * (x0 + .085), sh - .22, -.03], W = str ? [s * (x0 + .075), sh - .43, .025] : [s * (x0 + .1), sh - .37, .075], H = add(W, unit(sub(W, E)), .075);
    if (o.wide) { const q = o.wide; pipe(k, [S, E, add(W, [0, -.02, 0]), add(W, [0, -.05, -.02])], [.085 * tk, .085 * tk, .14 * tk, .05], [q.col || sleeve, q.col || sleeve, q.trim || sleeve], 8, { dome: true }); }
    else pipe(k, [S, E, mix3(E, W, .35), W], [.092 * tk, .078 * tk, .072 * tk, .058 * tk], [sleeve, fore, o.cuffs || fore], LOW ? 6 : 7, LOW > 1 ? { cap0: true } : { dome: true });
    if (o.brace) pipe(k, [mix3(E, W, .25), mix3(E, W, 1.02)], [.088 * tk, .07 * tk], o.brace, LOW ? 6 : 7, { cap: true, cap0: true });
    orb(k, .078 * mix(1, tk, .6), ...H, glove, [.88, 1.08, 1.05], LOW > 1 ? 5 : 6, LOW > 1 ? 3 : 4); 
    if (o.pauldron) { const p = o.pauldron, r = (p.r || .15) * mix(1, w, .5); k.push(s * (x0 + .015), sh - .035, 0, 0, 1, 0, s * -.35); loft(k, [[-.06, r * .95, r * 1.02], [-.03, r * 1.03, r * 1.1], [.05, r * .82, r * .9], [.115, 0, 0]], 8, [p.trim || p.col, p.col, p.col]); if (p.two) loft(k, [[-.14, r * .8, r * .85], [-.04, r * .9, r * .95]], 8, p.col); if (p.spike) ink(k, p.spike, c => k.cone(.035, .16, 5, 0, .09, 0, c)); k.pop(); }
    const cb = s > 0 ? o.L : o.R; if (cb) { k.push(...H); cb(k); k.pop(); }
  }, (s > 0 ? o.ampL : o.ampR) ?? armAmp);
  if (o.cape) cape(k, { sh, w, fem, hz: o.robe ? (o.robe.flare ?? .37) - .3 : 0, ...o.cape });
}
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** Umhang: gebogene, gefaltete Fläche hinter den Schultern */
function cape(k, o) {
  const { sh = 1.05, w = 1, fem, col = BLUE, trim, len = .95, flare = 1, torn = 0, n = 9, off = 0, hz = 0, fur } = o, q = fem ? .8 : 1, hem = sh - len;
  const R = [[hem, .37 * flare, .2, .2], [hem + .07, .365 * flare, .2, .19], [mix(hem, sh, .45), .34 * flare, .19, .12], [sh - .1, .3, .185, .035], [sh + .05, .185, .125, 0]];
  k.part(M.ROBE, 0, sh, -.05, () => grid(k, R.map(([y, rx, rz, z], j) => Array.from({ length: n }, (_, i) => { const a = PI + (i / (n - 1) - .5) * 2.9, f = 1 + (i % 2 ? -.09 : .09) * (j < 3 ? 1 : .2); return [Math.sin(a) * rx * w * q * f, y + (torn && j < 1 ? (i % 2 ? torn : -torn * .4) : 0), Math.cos(a) * rz * f - z - off - hz * [1, .95, .55, 0, 0][j]]; })), [trim || col, col, col, col], { wrap: false, two: true, grad: [.82, 1.08] }), 1);
  if (fur) k.part(M.BODY, 0, .56, 0, () => pipe(k, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 2 * PI; return [Math.sin(a) * .22 * w * q, sh + .035 - Math.cos(a) * .025, Math.cos(a) * .155]; }), [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => i % 2 ? .075 : .06), fur, 6, { flat: true }));
}

// ── Waffen & Ausrüstung (Griff = Ursprung, Schaft +Y, Schneide +Z) ──
function sword(k, o = {}) { const { l = .78, w = .1, b = '*#e4ebf4', g = GOLD, h = DLEA, gem, wave } = o; pipe(k, [[0, -.1, 0], [0, .09, 0]], [.024, .024], h, 5); orb(k, .04, 0, -.12, 0, gem || g, [1, 1, 1], 5, 3); pipe(k, [[0, .085 + (wave || 0), -w * 1.35], [0, .1, 0], [0, .085 + (wave || 0), w * 1.35]], [.018, .032, .018], g, 5, { cap: true, cap0: true }); pipe(k, [[0, .1, 0], [0, l * .82, 0], [0, l + .06, 0]], [[.022, w * .52], [.018, w * .5], 0], b, 4, { flat: true }); }
const heads = { axe: [[.0, -.05], [.13, -.15], [.23, -.12], [.25, 0], [.23, .12], [.13, .15], [0, .05]], small: [[0, -.045], [.12, -.09], [.17, -.08], [.185, 0], [.17, .08], [.12, .06], [0, .045]] };
function axe(k, o = {}) { const { l = .7, dn = .22, h = heads.small, m = STEEL, c = WOOD, dbl, s = 1 } = o; pipe(k, [[0, -dn, 0], [0, l, 0]], [.026, .024], c, 5, { cap: true }); ink(k, m, q => { k.extrude(h.map(p => [p[0] * s, p[1] * s]), .045, 0, l - .1, .01, q, { ry: -PI / 2 }); if (dbl) k.extrude(h.map(p => [p[0] * s, p[1] * s]), .045, 0, l - .1, -.01, q, { ry: PI / 2 }); else k.box(.06, .09, .07, 0, l - .145, -.03, q); }); }
function pick(k) { pipe(k, [[0, -.22, 0], [0, .62, 0]], [.026, .026], WOOD, 5); pipe(k, [[0, .46, -.3], [0, .56, -.14], [0, .58, 0], [0, .56, .14], [0, .46, .3]], [.004, .03, .042, .03, .004], '*#9aa6b6', 4, { flat: true }); }
function hoe(k) { pipe(k, [[0, -.4, 0], [0, .72, 0]], [.024, .022], WOOD, 5); bx(k, .15, .03, .2, 0, .68, .1, '*#9aa6b6', { rx: .45 }); }
function hammer(k, o = {}) { const { l = .5, dn = .14, w = .12, d = .26, m = DSTEEL, c = WOOD, band } = o; pipe(k, [[0, -dn, 0], [0, l, 0]], [.026, .026], c, 5); ink(k, m, q => k.box(w, w * 1.15, d, 0, l - w * .6, 0, q, { bevel: w * .16 })); if (band) for (const s of [-1, 1]) bx(k, w * 1.12, w * 1.27, d * .12, 0, l - w * .66, s * d * .36, band); }
function spearW(k, o = {}) { const { up = 1.05, dn = .7, m = STEEL, c = WOOD, flag, bl = .26, w = .055 } = o; pipe(k, [[0, -dn, 0], [0, up, 0]], [.022, .022], c, 5); orb(k, .04, 0, up, 0, GOLD, [1, .8, 1], 5, 3); pipe(k, [[0, up, 0], [0, up + bl * .35, 0], [0, up + bl, 0]], [[.02, .02], [.02, w], 0], m, 4, { flat: true }); if (flag) k.part(M.FLAG, 0, up - .1, 0, () => grid(k, [[[0, up - .3, -.02], [0, up - .26, -.2], [0, up - .18, -.42]], [[0, up - .06, -.02], [0, up - .09, -.2], [0, up - .18, -.42]]], flag, { wrap: false, two: true }), 1); }
function bow(k, o = {}) { const { h = .56, c = '#a0662f', tip = GOLD, str = '#efe6d2', fancy } = o, P = [[0, -h, -.12], [0, -h * .78, .06], [0, -h * .3, .11], [0, 0, .05], [0, h * .3, .11], [0, h * .78, .06], [0, h, -.12]]; pipe(k, P, [.01, .02, .028, .03, .028, .02, .01], [c, c, DLEA, DLEA, c, c], 5); ink(k, str, q => k.beam(P[0], P[6], .008, q)); for (const i of [0, 6]) orb(k, .026, ...P[i], tip, [1, 1, 1], 5, 3); if (fancy) for (const s of [-1, 1]) leaf(k, [0, s * h * .5, .1], [0, s * h * .95, .16], [0, 0, .035], fancy); }
function quiver(k, sh, z = -.2, col = LEA, f = '#f2f2f2') { k.push(-.06, sh - .38, z, 0, 1, -.12, .42); loft(k, [[0, .06, .055], [.36, .078, .072], [.36, .05, .05]], 7, [col, DLEA]); for (const [x, q] of [[-.03, 0], [.03, .02], [0, -.03]]) { ink(k, WOOD, c => k.beam([x, .3, q], [x * 1.4, .5, q], .012, c)); leaf(k, [x * 1.3, .42, q], [x * 1.5, .56, q], [.028, 0, 0], f); } k.pop(); }
/** Wappenschild, Vorderseite +Z */
function shield(k, w, h, col, rim, o = {}) {
  const pr = o.pr || [[-.5, .02], [-.36, .52], [-.1, .9], [.2, 1], [.45, .98]], G = (q, z) => pr.map(([y, x]) => [-1, -.5, 0, .5, 1].map(u => [u * x * w / 2 * q, y * h * q + (y > .4 ? (o.crown || .03) * (1 - Math.abs(u)) : 0), z - u * u * x * x * w * .22]));
  grid(k, G(1.12, 0), rim, { wrap: false, two: true }); grid(k, G(1, .022), col, { wrap: false }); o.em && o.em(k, .03);
}
const round = (k, R, cols, o = {}) => { disc(k, 0, 0, -.03, R * .92, R * .92, LEA, PI, 10); pipe(k, [[0, 0, -.045], [0, 0, 0], [0, 0, .02], [0, 0, .045], [0, 0, .07], [0, 0, .1]], [R * .9, R, R * .88, R * .5, R * .26, 0], cols, o.seg || 12); };
const staff = (k, x, z, h, col = WOOD, r = .026) => pipe(k, [[x, .02, z], [x + .008, h * .5, z], [x, h, z]], [r, r * 1.1, r * .9], col, 5, { cap: true });
/** Federhelmbusch entlang Punkten */
const plume = (k, pts, r, col) => pipe(k, pts, r.map(v => Array.isArray(v) ? v : [v * .45, v]), col, 6, { grad: [.9, 1.1] });
const cross4 = (k, y, z, s, col) => { bx(k, s * .28, s * 1.5, .02, 0, y - s * .8, z - .01, col); bx(k, s, s * .28, .022, 0, y - s * .05, z - .01, col); };
const halo = (k, y, z, R, col, rx = 1.45) => ink(k, col, c => k.torus(R, .018, 0, y, z, c, { rx, seg: LOW ? 12 : 16, tube: LOW ? 3 : 4 }));
/** Gefiederter Flügel. cols = [Deckfedern, Mitte, Schwungfedern] */
function wing(k, s, o) {
  const { x = .1, y = 1, z = -.17, sp = 1, cols, spd = 1.6, n = 8, sw = .22, bone } = o, C = [[0, 0], [.26, .3], [.62, .5], [1, .42]], at = t => { const u = t * 3, i = Math.min(2, Math.floor(u)), f = u - i; return [mix(C[i][0], C[i + 1][0], f), mix(C[i][1], C[i + 1][1], f)]; }, P = (a, b, q = 0) => [s * (x + a * sp), y + b * sp, z - a * sw * sp + q];
  k.part(s > 0 ? M.WING_L : M.WING_R, s * x, y, z, () => {
    pipe(k, C.map(c => P(...c)), [.05, .055, .045, .015].map(v => v * sp), bone || cols[0], 6);
    [[1, .95, cols[2], -.02, .085], [.93, .6, cols[1], .012, .08], [.82, .32, cols[0], .035, .07]].forEach(([e, L, col, dz, w], r) => { const m = n - r; for (let i = 0; i < m; i++) { const t = .06 + i / (m - 1) * (e - .06), [a, b] = at(t), an = mix(-.12, 1.25, t ** 1.4), l = L * mix(.62, 1, Math.sin(t * PI * .75)); leaf(k, P(a, b, dz), P(a + Math.sin(an) * l, b - Math.cos(an) * l, dz - .03), [Math.cos(an) * w * sp * s, Math.sin(an) * w * sp, 0], col, .4); } });
  }, spd, 0);
}

// ══════════ Reittiere ══════════
function horse(k, o = {}) {
  const { c = '#8a5a36', d = '#5e3a22', mane = '#3a2417', hoof = '#33261d', y = .92 } = o;
  for (const [s, f] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) k.part(s * f > 0 ? M.LEG_L : M.LEG_R, s * .17, y - .1, f * .42, () => { pipe(k, [[s * .16, y, f * .42], [s * .17, y * .52, f * .44 + .02], [s * .17, y * .2, f * .44 - .02], [s * .17, .1, f * .44]], [f > 0 ? .115 : .14, .065, .045, .055], [c, d, o.sock || d], 6); loft(k, [[0, 0, 0, f * .44, s * .17], [0, .085, .095, f * .44 + .02, s * .17], [.11, .06, .065, f * .44, s * .17]], 6, hoof); }, .85);
  pipe(k, [[0, y + .02, -.64], [0, y + .07, -.42], [0, y - .02, 0], [0, y + .02, .4], [0, y + .1, .6]], [[.1, .12], [.23, .25], [.24, .25], [.23, .27], [.12, .16]], c, 9, { cap: true, cap0: true });
  k.part(M.HEAD, 0, y + .1, .45, () => {
    pipe(k, [[0, y, .4], [0, y + .32, .66], [0, y + .58, .8]], [[.15, .22], [.105, .15], [.09, .12]], c, 8); pipe(k, [[0, y + .66, .74], [0, y + .58, .92], [0, y + .42, 1.12], [0, y + .36, 1.2]], [[.08, .08], [.105, .13], [.07, .08], [.072, .07]], [c, c, d], 7, { cap: true, cap0: true });
    for (const s of [-1, 1]) { ink(k, c, q => k.cone(.035, .14, 4, s * .06, y + .68, .74, q, { rz: s * -.2 })); disc(k, s * .102, y + .58, .93, .022, .028, '#120d0a', s * 1.35, 6); disc(k, s * .058, y + .38, 1.19, .012, .014, '#2a1a12', s * .9, 5); }
    pipe(k, [[0, y + .72, .84], [0, y + .74, .68], [0, y + .5, .54], [0, y + .22, .4]], [[.03, .03], [.045, .08], [.05, .11], [.03, .06]], mane, 5, { cap0: true });
    if (o.bridle) { ink(k, o.bridle, q => { k.torus(.1, .014, 0, y + .43, 1.09, q, { rx: .85, seg: 8, tube: 3 }); }); for (const s of [-1, 1]) ink(k, DLEA, q => k.beam([s * .08, y + .42, 1.08], [s * .16, y + .42, .3], .014, q)); }
    if (o.cham) { pipe(k, [[0, y + .74, .82], [0, y + .62, .99], [0, y + .46, 1.13]], [[.07, .02], [.085, .03], [.04, .02]], o.cham, 6, { cap: true, cap0: true }); }
  });
  k.part(M.TAIL, 0, y + .12, -.64, () => pipe(k, [[0, y + .14, -.6], [0, y + .1, -.78], [0, y - .2, -.9], [0, y - .5, -.88]], [.04, .06, .085, .01], mane, 6), .5);
}
/** Drache um y≈.8; c = Rücken, b = Bauch, w = Flügelhaut, h = Hörner */
function dragon(k, o) {
  const { c, d, b, w, h = '#f3e3b8', eye = '!2.4#ffd84a', sp = 2.1 } = o;
  pipe(k, [[0, .84, .82], [0, .82, .55], [0, .8, .1], [0, .84, -.45], [0, .88, -.85]], [[.16, .2], [.29, .33], [.36, .38], [.27, .29], [.15, .17]], c, 10, { cap0: true }); pipe(k, [[0, .74, .8], [0, .66, .5], [0, .62, .1], [0, .72, -.5]], [[.12, .12], [.22, .2], [.27, .22], [.14, .13]], b, 7, { cap0: true, cap: true });
  const spike = (x, y, z, r, q) => ink(k, q || h, e => k.push(x, y, z, 0, [.45, 1, 1], -.45).cone(r, r * 2.1, 4, 0, 0, 0, e).pop());
  for (const [y, z, r] of [[1.14, .42, .07], [.98 + .1, -.52, .075], [1.02, -.78, .06]]) spike(0, y, z, r);
  k.part(M.TAIL, 0, .88, -.8, () => { pipe(k, [[0, .88, -.76], [0, .84, -1.15], [0, .74, -1.6], [0, .72, -2.05], [0, .82, -2.4]], [[.16, .18], [.13, .14], [.09, .1], [.055, .06], .025], c, 8); for (const [y, z, r] of [[.97, -1.1, .06], [.86, -1.45, .05], [.78, -1.8, .045]]) spike(0, y, z, r); ink(k, o.tip || h, e => k.push(0, .82, -2.36, 0, 1, -1.3).extrude([[0, .42], [-.17, .12], [-.05, 0], [.05, 0], [.17, .12]], .04, 0, 0, 0, e).pop()); }, .55);
  k.part(M.HEAD, 0, .9, .6, () => {
    pipe(k, [[0, .84, .6], [0, 1.08, .98], [0, 1.4, 1.16], [0, 1.62, 1.3]], [[.2, .23], [.155, .18], [.125, .145], [.13, .13]], c, 8); pipe(k, [[0, .72, .72], [0, .98, 1.08], [0, 1.32, 1.27]], [[.13, .1], [.1, .09], [.08, .08]], b, 6);
    pipe(k, [[0, 1.68, 1.12], [0, 1.7, 1.32], [0, 1.64, 1.56], [0, 1.58, 1.8]], [[.12, .1], [.175, .15], [.125, .085], [.1, .06]], c, 8, { cap: true, cap0: true }); pipe(k, [[0, 1.58, 1.3], [0, 1.5, 1.52], [0, 1.47, 1.74]], [[.12, .06], [.1, .04], [.07, .03]], b, 6, { cap: true });
    for (const s of [-1, 1]) { pipe(k, [[s * .1, 1.78, 1.24], [s * .17, 1.9, 1.05], [s * .2, 1.94, .82], [s * .18, 2.02, .66]], [.05, .042, .028, .003], h, 5); disc(k, s * .16, 1.73, 1.42, .045, .035, eye, s * 1.05, 6, -.2); bx(k, .035, .035, .16, s * .135, 1.765, 1.42, d, { ry: s * -.35, rx: .25 }); disc(k, s * .06, 1.62, 1.835, .016, .014, '#1a1012', s * .5, 5); for (const z of [1.62, 1.74]) ink(k, '#fff6e0', e => k.push(s * .085, 1.555, z, 0, [1, -1, 1]).cone(.016, .06, 4, 0, 0, 0, e).pop()); leaf(k, [s * .13, 1.66, 1.24], [s * .4, 1.74, 1.02], [0, .09, 0], w); }
    for (const [y, z, r] of [[1.79, 1.2, .05], [1.56, 1.13, .05], [1.3, .98, .06]]) spike(0, y, z, r); o.head && o.head(k); k.anchor('muzzle', 0, 1.55, 1.9);
  });
  for (const s of [-1, 1]) {
    pipe(k, [[s * .22, .76, .48], [s * .36, .52, .5], [s * .34, .36, .68]], [.12, .08, .05], c, 6); pipe(k, [[s * .2, .8, -.42], [s * .38, .56, -.32], [s * .34, .34, -.52]], [.17, .1, .055], c, 6);
    for (const z of [.72, -.48]) for (const q of [-1, 0, 1]) ink(k, h, e => k.cone(.022, .12, 4, s * .34 + q * .045, .35, z, e, { rx: 2.3 }));
    k.part(s > 0 ? M.WING_L : M.WING_R, s * .24, 1.08, .3, () => {
      const p = (x, y, z) => [s * (.24 + x * sp), 1.08 + y * sp, .3 + z * sp], A = p(0, 0, 0), E = p(.3, .16, -.06), W = p(.6, .16, .12), T = [p(1.12, .06, -.16), p(.92, -.03, -.5), p(.56, -.05, -.62)], B = p(.05, -.04, -.42);
      pipe(k, [A, E, W], [.085, .065, .05], c, 6); T.forEach((t, i) => pipe(k, [W, mix3(W, t, .55).map((v, q) => q === 1 ? v + .05 : v), t], [.038, .026, .006], d, 4)); ink(k, h, e => k.cone(.03, .16, 4, ...W, e, { rx: .8 }));
      const mem = (q, a, e) => { const m = mix3(mix3(a, e, .5), q, .22); m[1] -= .05; ink(k, w, z => { k.sheet([q, a, mix3(a, m, .6), m, mix3(e, m, .6), e], z); }); };
      mem(W, T[0], T[1]); mem(W, T[1], T[2]); mem(E, T[2], B); ink(k, w, z => k.sheet([E, W, T[2]], z)); ink(k, w, z => k.sheet([A, E, B], z));
    }, o.spd || 3.2);
  }
}

// ══════════ Truppen ══════════
const HR = [-.355, .605, .15]; // rechte Hand (Standardmaße)
CM.u_sword = k => hum(k, {
  top: BLUE, sleeve: '*#8d99ab', fore: BLUE, brace: LEA, glove: DLEA, pants: '#4a4f63', boots: LEA, cuff: DLEA, belt: DLEA, skirt: { col: BLUE, trim: GOLD, len: .27 }, pauldron: { col: STEEL, trim: GOLD, r: .13 }, face: { brow: '#6b4322', angry: true },
  body: k => { cross4(k, .93, .192, .13, GOLD); },
  head: k => { shell(k, [STEEL, GOLD, STEEL, STEEL], { tr: 0, f: .1, s: -.12, b: -.19, inf: 1.16, co: .55 }); bx(k, .035, .13, .03, 0, .0, .245, GOLD); plume(k, [[0, .27, .12], [0, .37, .02], [0, .33, -.17], [0, .14, -.32]], [.04, .09, .1, .02], '#3f7cf0'); },
  R: k => { k.push(0, 0, 0, 0, 1, .85); sword(k, {}); k.pop(); }, L: k => { k.push(.07, .02, .09, .55); shield(k, .44, .56, BLUE, GOLD, { em: (k, z) => cross4(k, .06, z, .2, GOLD) }); k.pop(); },
});
CM.u_archer = k => hum(k, {
  top: LEA, low: BLUE, sleeve: BLUE, fore: BLUE, brace: DLEA, glove: SKIN, pants: '#4b5a48', boots: DLEA, cuff: LEA, belt: DLEA, skirt: { col: BLUE, trim: DBLUE, len: .24, pleat: .07 }, strL: true, w: .93, face: { ears: false, brow: '#7a4a22', eye: '#2f6a3a' },
  body: k => { quiver(k, 1.06); strap(k, 1, DLEA); loft(k, [[.97, .27, .2], [1.03, .28, .21], [1.13, .14, .13]], 10, [GOLD, BLUE]); },
  head: k => { shell(k, '#8a5426', { f: .15, s: .0, b: -.1, inf: 1.05 }); shell(k, [DBLUE, BLUE], { f: .15, s: -.2, b: -.27, inf: 1.2, co: .55, peak: .07 }); leaf(k, [.22, .08, -.02], [.3, .42, -.2], [0, .03, .05], '#f6f3e6'); leaf(k, [.23, .06, -.04], [.36, .3, -.24], [0, .03, .04], '#e8b53a'); },
  L: k => { k.push(.01, 0, 0, 0, 1, 1.25); bow(k, { h: .6 }); k.pop(); },
});
CM.u_spear = k => hum(k, {
  top: '#e9e4d6', low: BLUE, sleeve: '#e9e4d6', fore: '#e9e4d6', brace: STEEL, glove: DLEA, pants: DBLUE, boots: LEA, cuff: STEEL, belt: LEA, skirt: { col: BLUE, trim: WHITE, len: .25 }, face: { brow: '#2e2018', angry: true },
  body: k => { loft(k, [[.7, .215, .17], [.9, .27, .205], [1.02, .265, .185], [1.1, .16, .13]], 10, [STEEL, STEEL, GOLD]); disc(k, 0, .9, .212, .06, .06, GOLD, 0, 8); },
  head: k => { beard(k, '#3a281c', .02); shell(k, [GOLD, STEEL, STEEL, STEEL], { f: .09, s: -.05, b: -.17, inf: 1.14, tall: 1.35 }); bx(k, .035, .16, .025, 0, -.05, .245, GOLD); orb(k, .035, 0, .42, -.01, GOLD); plume(k, [[0, .42, 0], [0, .55, -.05], [0, .5, -.2]], [.02, .06, .01], '#3f7cf0'); },
  R: k => { k.push(0, 0, 0, 0, 1, .3); spearW(k, { up: 1.05, dn: .5, flag: '#3f7cf0' }); k.pop(); }, L: k => { k.push(.07, .05, .1, .6); shield(k, .42, .78, BLUE, STEEL, { pr: [[-.5, .45], [-.38, .85], [0, 1], [.38, .85], [.5, .45]], em: (k, z) => { star(k, 0, 0, z, .13, GOLD, 4, .35); } }); k.pop(); },
});
const plate = (k, sh, m, t, w = 1, em) => { loft(k, [[.66, .2 * w, .16], [.72, .215 * w, .172], [.92, .275 * w, .212, .012], [sh - .02, .26 * w, .18], [sh + .06, .13, .115]], 10, [t, m, m, t]); if (em) em(k); };
const tasset = (k, m, t, w = 1, n = 6) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; k.push(Math.sin(a) * .2 * w, .655, Math.cos(a) * .165, a); ink(k, m, c => k.box(.17, .2, .035, 0, -.2, .03, c, { top: [.75, 1], oz: -.03 })); ink(k, t, c => k.box(.175, .03, .042, 0, -.21, .031, c)); k.pop(); } };
CM.u_knight = k => hum(k, {
  w: 1.12, top: STEEL, low: DSTEEL, sleeve: DSTEEL, fore: STEEL, brace: STEEL, glove: DSTEEL, pants: DSTEEL, boots: STEEL, cuff: GOLD, sole: IRON, knee: GOLD, belt: DLEA, pauldron: { col: STEEL, trim: GOLD, r: .175 }, face: false, cape: { col: BLUE, trim: GOLD, len: .9 },
  body: k => { plate(k, 1.05, STEEL, GOLD, 1.12); bx(k, .17, .5, .02, 0, .42, .232, BLUE, { rx: -.02 }); bx(k, .18, .035, .024, 0, .41, .232, GOLD); star(k, 0, .87, .238, .075, GOLD, 4, .4); },
  head: k => { loft(k, [[-.27, .15, .15, .02], [-.2, .215, .225, .02], [.0, .25, .27, .015], [.1, .25, .255, 0], [.22, .17, .18, -.01], [.3, 0, 0, -.01]], 10, [GOLD, STEEL, STEEL, STEEL, STEEL], { flat: true }); bx(k, .3, .035, .03, 0, .0, .262, '#10131c'); bx(k, .035, .36, .03, 0, -.2, .272, GOLD); for (const s of [-1, 1]) for (const y of [-.07, -.13]) bx(k, .06, .014, .02, s * .08, y, .268, '#10131c', { ry: s * .3 }); plume(k, [[0, .28, .1], [0, .47, .02], [0, .48, -.2], [0, .25, -.42], [0, .0, -.46]], [.05, .11, .13, .1, .01], '#3f7cf0'); },
  R: k => { k.push(0, 0, 0, 0, 1, .8); sword(k, { l: .95, w: .13, gem: '!1.5#5aa0ff' }); k.pop(); }, L: k => { k.push(.08, .03, .1, .55); shield(k, .5, .72, BLUE, STEEL, { em: (k, z) => { star(k, 0, .06, z, .15, GOLD, 8, .5); } }); k.pop(); },
});
const HMR = [-.31, .635, .165]; // Stabhand
const hold = (k, x, z, h, col, fn, r) => k.part(M.BODY, 0, .56, 0, () => { staff(k, x, z, h, col, r); k.push(x, h, z); fn(k); k.pop(); k.anchor('muzzle', x, h + .1, z); });
CM.u_mage = k => {
  hum(k, {
    top: BLUE, sleeve: BLUE, wide: { trim: GOLD }, belt: GOLD, buckle: '!1.6#ffb347', legAmp: .4, pants: DBLUE, boots: DLEA, ampR: .1, robe: { col: BLUE, trim: GOLD, panel: { w: .1, col: DBLUE, trim: GOLD } }, collar: GOLD, face: { brow: '#e9e4da', eye: '#3270c8' },
    body: k => { loft(k, [[.95, .275, .2], [1.0, .285, .21], [1.12, .13, .12]], 10, [GOLD, DBLUE]); },
    head: k => { beard(k, '#ece7dc', .26); shell(k, '#ece7dc', { f: .14, s: -.1, b: -.2, inf: 1.07 }); k.push(0, .1, -.02, 0, 1, -.1); loft(k, [[-.005, .42, .42], [.02, .42, .42], [.045, .245, .25], [.1, .235, .235], [.3, .15, .15, -.02], [.48, .075, .08, -.09], [.58, 0, 0, -.2]], 12, [DBLUE, BLUE, GOLD, BLUE, BLUE, BLUE]); star(k, 0, .2, .205, .06, '!1.6#ffe08a', 5, .45); k.pop(); },
  });
  hold(k, HR[0], HR[2], 1.42, WOOD, k => { for (const a of [0, 2.1, 4.2]) pipe(k, [[0, -.04, 0], [Math.sin(a) * .1, .05, Math.cos(a) * .1], [Math.sin(a) * .06, .2, Math.cos(a) * .06]], [.02, .02, .004], GOLD, 4); orb(k, .07, 0, .1, 0, '!2.4#ff8a2a'); flame(k, 0, .1, 0, .17); });
};
CM.u_healer = k => {
  hum(k, {
    fem: true, top: WHITE, sleeve: WHITE, wide: { trim: BLUE }, belt: BLUE, legAmp: .4, pants: WHITE, boots: LEA, ampR: .1, robe: { col: WHITE, trim: BLUE, panel: { w: .1, col: BLUE, trim: GOLD } }, collar: GOLD, face: { ears: false, brow: '#9a5a2c', eye: '#2f7a58' },
    body: k => { cross4(k, .92, .19, .1, '!1.4#ffd45e'); ink(k, LEA, c => k.box(.13, .12, .07, .19, .5, .1, c, { ry: 1, bevel: .02 })); },
    head: k => { shell(k, '#b86b34', { f: .13, s: -.1, b: -.14, inf: 1.07, jag: .02 }); for (const s of [-1, 1]) braid(k, [[s * .2, -.12, .1], [s * .22, -.24, .13], [s * .2, -.36, .15], [s * .19, -.46, .15]], .045, '#b86b34', GOLD); shell(k, [BLUE, WHITE], { f: .17, s: -.14, b: -.34, inf: 1.17, co: .5 }); cross4(k, .24, .17, .07, GOLD); },
  });
  hold(k, -.3, .16, 1.42, '#e8dcc0', k => { ink(k, GOLD, c => k.torus(.13, .02, 0, .14, 0, c, { rx: PI / 2, seg: 12, tube: 4 })); crystal(k, 0, .11, 0, .06, .2, '!2.2#6dffa8'); for (const s of [-1, 1]) leaf(k, [s * .1, .06, 0], [s * .3, .24, 0], [0, .05, 0], GOLD); });
};
CM.u_cavalry = k => {
  horse(k, { c: '#9a6238', d: '#6d4226', sock: '#f0e6d6', bridle: GOLD, cham: STEEL });
  loft(k, [[.62, .3, .5, -.05], [.66, .305, .5, -.05], [.95, .27, .4, -.03], [1.17, .1, .3, -.03]], 10, [GOLD, BLUE, BLUE]); pipe(k, [[0, 1.24, -.3], [0, 1.18, -.1], [0, 1.25, .16]], [[.17, .05], [.15, .06], [.07, .05]], LEA, 7, { cap: true, cap0: true }); loft(k, [[.78, .25, .1, .54], [.95, .265, .14, .52], [1.08, .2, .12, .5]], 8, [GOLD, BLUE]);
  k.push(0, .64, -.06); hum(k, {
    sit: true, w: .98, top: BLUE, sleeve: '*#8d99ab', fore: STEEL, glove: DLEA, pants: '#3e4560', boots: DLEA, cuff: GOLD, belt: DLEA, pauldron: { col: STEEL, trim: GOLD, r: .135 }, face: { angry: true, brow: '#a06a2e' }, cape: { col: '#e9eefb', trim: GOLD, len: .62 },
    body: k => { loft(k, [[.7, .205, .165], [.9, .262, .2], [1.04, .25, .175], [1.1, .15, .12]], 10, [STEEL, STEEL, GOLD]); }, head: k => { shell(k, [GOLD, STEEL, STEEL, STEEL], { f: .1, s: -.13, b: -.2, inf: 1.15 }); plume(k, [[0, .2, .2], [0, .34, .12], [0, .37, -.08], [0, .2, -.27], [0, .02, -.33]], [.05, .08, .1, .09, .02], '#3f7cf0'); },
    R: k => { k.push(0, 0, 0, 0, 1, .62); spearW(k, { up: 1.25, dn: .45, c: '#f0ede2', flag: '#3f7cf0' }); k.pop(); }, L: k => { k.push(.07, .02, .05, .9); shield(k, .36, .44, BLUE, GOLD, { em: (k, z) => star(k, 0, .03, z, .1, GOLD, 4, .4) }); k.pop(); },
  }); k.pop();
};
CM.u_paladin = k => {
  hum(k, {
    w: 1.14, top: GOLD, low: WHITE, sleeve: STEEL, fore: GOLD, brace: GOLD, glove: STEEL, pants: STEEL, boots: GOLD, cuff: WHITE, sole: DLEA, knee: GOLD, belt: BLUE, pauldron: { col: GOLD, trim: WHITE, r: .19 }, face: { brow: '#d9b45a', angry: true, eye: '#2f62cf' }, cape: { col: WHITE, trim: GOLD, len: .95 },
    body: k => { plate(k, 1.05, GOLD, WHITE, 1.14); tasset(k, STEEL, GOLD, 1.14, 5); bx(k, .17, .5, .02, 0, .3, .245, BLUE, { rx: -.03 }); cross4(k, .92, .24, .15, '!1.6#fff2b0'); },
    head: k => { beard(k, '#d9b45a', .03); shell(k, [WHITE, GOLD, GOLD, GOLD], { f: .09, s: -.13, b: -.2, inf: 1.16 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) leaf(k, [s * .25, .02 + i * .05, -.02], [s * (.36 - i * .03), .28 + i * .09, -.16], [0, .02, .045], WHITE); star(k, 0, .15, .25, .05, '!1.8#9fd0ff', 4, .5); },
    R: k => { k.push(0, 0, 0, 0, 1, .75); hammer(k, { l: .82, dn: .3, w: .19, d: .4, m: GOLD, c: WHITE, band: STEEL }); star(k, .1, .705, 0, .07, '!1.8#fff2b0', 4, .4, PI / 2); star(k, -.1, .705, 0, .07, '!1.8#fff2b0', 4, .4, -PI / 2); k.pop(); }, L: k => { k.push(.09, .06, .11, .5); shield(k, .54, .86, WHITE, GOLD, { crown: .07, em: (k, z) => { cross4(k, .12, z, .3, BLUE); star(k, 0, .1, z + .02, .09, '!1.8#fff2b0', 8, .5); } }); k.pop(); },
  });
  k.part(M.BOB, 0, 1.86, 0, () => halo(k, 1.86, -.04, .24, '!2.2#ffe48a', .12), .02);
};
CM.u_catapult = k => {
  const w1 = '#a0703e', w2 = '#7c5129';
  for (const s of [-1, 1]) { k.beam([s * .42, .34, -.95], [s * .42, .34, .95], .13, w1, .15); k.beam([s * .42, .4, -.5], [s * .42, 1.12, .12], .1, w2); k.beam([s * .42, .4, .62], [s * .42, 1.12, .12], .1, w2); bx(k, .15, .16, .16, s * .42, 1.03, .1, STEEL, { bevel: .03 }); for (const z of [-.62, .62]) { k.push(s * .56, .34, z, 0, 1, 0, -PI / 2); loft(k, [[-.05, .34, .34], [.05, .34, .34]], 10, '#5e3d20', { flat: true }); for (const q of [-.052, .052]) ink(k, WOOD, c => k.cyl(.27, .27, .004, 10, 0, q - .002, 0, c)); ink(k, STEEL, c => k.cyl(.07, .07, .16, 6, 0, -.08, 0, c)); k.pop(); } }
  for (const z of [-.8, 0, .8]) bx(k, .86, .11, .13, 0, .29, z, w2); k.push(-.5, 1.12, .12, 0, 1, 0, -PI / 2).cyl(.05, .05, 1, 6, 0, 0, 0, '#5d6674').pop(); bx(k, .5, .05, 1.1, 0, .38, .1, w1); k.push(-.36, .55, -.72, 0, 1, 0, -PI / 2).cyl(.08, .08, .72, 7, 0, 0, 0, '#c9b083').pop();
  for (const s of [-1, 1]) ink(k, BLUE, c => k.sheet([[s * .495, .55, .3], [s * .495, .92, .3], [s * .495, .92, -.08], [s * .495, .45, -.06]], c)); star(k, .5, .72, .1, .1, GOLD, 5, .45, PI / 2); star(k, -.5, .72, .1, .1, GOLD, 5, .45, -PI / 2);
  k.part(M.ARM_R, 0, 1.12, .12, () => { k.push(0, 1.12, .12, 0, 1, .73); k.beam([0, -.42, 0], [0, 1.2, 0], .1, w1, .13); ink(k, STEEL, c => { k.box(.13, .07, .16, 0, .25, 0, c); k.box(.13, .07, .16, 0, .8, 0, c); }); ink(k, '#6a7078', c => k.box(.34, .3, .3, 0, -.62, 0, c, { bevel: .05 })); k.push(0, 1.25, -.02, 0, 1, -PI / 2); loft(k, [[-.1, .1, .1], [-.06, .19, .19], [.06, .24, .24], [.06, .2, .2], [-.03, .12, .12]], 8, [w2, w2, STEEL, DLEA]); k.blob(.17, 0, .06, 0, '#8f9298'); k.pop(); k.pop(); });
  k.anchor('muzzle', 0, 2.0, .9);
  k.push(-.98, 0, -.35, .5, .92); hum(k, { seg: 8, top: BLUE, sleeve: '#e9e0cc', fore: SKIN, pants: '#5b4a3e', boots: DLEA, belt: DLEA, skirt: { col: BLUE, len: .2, seg: 8, trim: GOLD }, face: { seg: 8, brow: '#4a2f1a', nose: 1.2 }, head: k => { beard(k, '#6b4322', .03); shell(k, LEA, { f: .13, s: .02, b: -.12, inf: 1.12, seg: 10, rows: 3 }); }, R: k => { k.push(0, 0, 0, 0, 1, .6); hammer(k, {}); k.pop(); } }); k.pop();
};
CM.u_dragon = k => dragon(k, { c: '#2c63d2', d: '#1c3f96', b: '#f2cd6a', w: '#6f9df0', h: GOLD, tip: GOLD, sp: 2.15, head: k => { ink(k, GOLD, c => k.torus(.15, .02, 0, 1.4, 1.16, c, { rx: .6, seg: 9, tube: 3 })); }, })
  || (loft(k, [[.62, .385, .2, .12], [.68, .39, .21, .12], [.95, .34, .19, .12], [1.2, .12, .15, .12]], 10, [GOLD, '#b8323a', '#b8323a']), pipe(k, [[0, 1.3, -.14], [0, 1.2, 0], [0, 1.2, .14], [0, 1.32, .28]], [[.15, .05], [.15, .06], [.13, .06], [.05, .05]], LEA, 7, { cap: true, cap0: true }), star(k, 0, .9, .93, .1, GOLD, 5, .5));

// ══════════ Helden ══════════
/** Lockeres Haar im Nacken bis Höhe y (kopflokal) */
const mane = (k, col, y = -.5, w = 1, seg = 8) => pipe(k, [[0, y, -.24], [0, mix(y, .05, .35), -.27], [0, mix(y, .05, .7), -.215], [0, .1, -.12]], [[.05 * w, .03], [.19 * w, .085], [.225 * w, .1], [.2, .1]], col, seg, { cap0: true, grad: [.85, 1.05] });
CM.h_aldric = k => hum(k, {
  w: 1.08, top: STEEL, low: '#b3262e', sleeve: STEEL, fore: STEEL, brace: GOLD, glove: DLEA, pants: DSTEEL, boots: DSTEEL, cuff: GOLD, knee: STEEL, belt: DLEA, skirt: { col: '#b3262e', trim: GOLD, len: .26 }, pauldron: { col: STEEL, trim: GOLD, r: .17 }, cape: { col: '#c02a32', trim: GOLD, len: .96 }, face: { brow: '#c58f35', eye: '#2f6fb8', angry: true },
  body: k => { plate(k, 1.05, STEEL, GOLD, 1.08); star(k, 0, .9, .238, .07, GOLD, 4, .4); for (const s of [-1, 1]) orb(k, .045, s * .17, 1.07, .13, GOLD, [1, 1, .6]); },
  head: k => { shell(k, '#f2c14e', { f: .13, s: -.1, b: -.2, inf: 1.13, jag: .025 }); for (const [x, r] of [[-.1, -.5], [-.02, -.15], [.07, .35]]) pipe(k, [[x, .2, .13], [x + r * .1, .2, .23], [x + r * .22, .1, .245]], [.05, .045, .005], '#f7cf66', 5); loft(k, [[-.262, .06, .05, .1], [-.2, .15, .145, .045], [-.16, .17, .16, .037]], 8, '#d9a63f'); },
  R: k => { k.push(0, 0, 0, 0, 1, .82); sword(k, { l: .9, w: .12, gem: '!1.5#ff5a4a' }); k.pop(); },
  L: k => { k.push(.08, .05, .11, .5); shield(k, .54, .74, '#b3262e', GOLD, { crown: .06, em: (k, z) => { disc(k, 0, .07, z + .005, .16, .17, '#c9862a', 0, 10); star(k, 0, .07, z + .005, .17, GOLD, 9, .72); disc(k, 0, .06, z + .026, .085, .095, '#ffd97a', 0, 8); for (const s of [-1, 1]) { disc(k, s * .034, .08, z + .032, .016, .012, '#4f2a10', 0, 5); disc(k, s * .08, .15, z + .024, .03, .03, '#ffd97a', 0, 6); } disc(k, 0, .02, z + .034, .026, .018, '#4f2a10', 0, 5); } }); k.pop(); },
});
CM.h_mira = k => hum(k, {
  fem: true, top: '#7a5230', low: '#2f7a3c', sleeve: '#e8dfc6', fore: '#e8dfc6', brace: LEA, pants: '#4d5a3a', boots: LEA, cuff: '#5e8f45', bootH: .4, belt: DLEA, skirt: { col: '#2f7a3c', trim: '#a8cf5a', len: .24, pleat: .09 }, strL: true, cape: { col: '#2c7038', trim: '#a8cf5a', len: .72 }, face: { ears: false, brow: '#a8431c', eye: '#3a8f3f' },
  body: k => { quiver(k, 1.06, -.24, DLEA, '#d9f0c0'); strap(k, 1, DLEA, .85, -.01); loft(k, [[.96, .225, .165], [1.03, .23, .18], [1.13, .13, .13]], 10, ['#a8cf5a', '#358545']); leaf(k, [0, 1.06, .17], [.09, 1.0, .19], [.02, .035, 0], GOLD); },
  head: k => { shell(k, '#d2491c', { f: .13, s: -.12, b: -.12, inf: 1.08, jag: .02 }); pipe(k, [[.02, .2, .12], [.12, .15, .21], [.2, .0, .16], [.21, -.13, .12]], [.05, .05, .04, .005], '#e25a24', 6); for (const s of [-1, 1]) pipe(k, [[s * .19, -.02, .1], [s * .23, -.18, .12], [s * .19, -.34, .16], [s * .2, -.46, .15]], [.05, .06, .045, .004], '#d2491c', 6); shell(k, ['#a8cf5a', '#2f7a3c', '#2f7a3c', '#2f7a3c', '#2f7a3c'], { f: .19, s: -.16, b: -.3, inf: 1.22, co: .5, peak: .09, tall: 1.12 }); leaf(k, [-.24, .08, .02], [-.34, .42, -.14], [0, .03, .05], '#d9534a'); },
  L: k => { k.push(.01, 0, 0, 0, 1, 1.25); bow(k, { h: .74, c: '#6f8f3e', fancy: '#a8cf5a' }); k.pop(); },
});
CM.h_borin = k => hum(k, {
  hip: .3, wai: .44, sh: .82, hc: 1.09, w: 1.36, lw: 1.25, fat: .05, hs: 1.02, arm: 1.12, top: '#8a4a26', low: LEA, sleeve: SKIN, fore: SKIN, brace: IRON, glove: '#e0a478', pants: '#4a3a30', boots: DLEA, cuff: IRON, bootH: .2, belt: DLEA, buckle: GOLD, pauldron: { col: IRON, trim: GOLD, r: .16, spike: STEEL }, face: { sk: '#e8ab80', nose: 1.7, noseC: '#dd8f68', brow: '#d9641c', angry: true }, sk: '#e8ab80',
  body: k => { bx(k, .34, .4, .03, 0, .2, .275, LEA, { rx: -.05, top: [.8, 1] }); bx(k, .3, .03, .036, 0, .22, .285, GOLD); },
  head: k => {
    beard(k, '#e0701f', .1, 1.05); for (const s of [-1, 0, 1]) braid(k, [[s * .12, -.2, .17], [s * .13, -.33, .22], [s * .125, -.45, .235], [s * .12, -.55 + Math.abs(s) * .06, .22], [s * .12, -.64 + Math.abs(s) * .06, .21]], .058, '#ee7f2a', GOLD);
    shell(k, '#e0701f', { f: .1, s: -.12, b: -.24, inf: 1.08 }); shell(k, [GOLD, IRON, IRON, IRON], { f: .1, s: .0, b: -.08, inf: 1.2 }); bx(k, .04, .2, .03, 0, .1, .25, GOLD, { rx: -.3 }); star(k, 0, .15, .275, .045, '!1.8#ff8a3a', 4, .5);
    for (const s of [-1, 1]) { pipe(k, [[s * .22, .12, -.01], [s * .38, .16, 0], [s * .46, .3, .03], [s * .42, .46, .06]], [.065, .055, .038, .003], '#f3e6c8', 7); orb(k, .075, s * .235, .12, -.01, GOLD, [.6, 1, 1]); }
  },
  R: k => { k.push(0, 0, 0, 0, 1, .72); pipe(k, [[0, -.32, 0], [0, .82, 0]], [.032, .032], DLEA, 6); ink(k, DSTEEL, c => k.box(.27, .3, .52, 0, .64, 0, c, { bevel: .05 })); for (const s of [-1, 1]) bx(k, .3, .33, .06, 0, .625, s * .17, GOLD, { bevel: .02 }); for (const s of [-1, 1]) star(k, s * .137, .79, 0, .08, '!2#ff9a3a', 4, .35, s * PI / 2); orb(k, .05, 0, -.33, 0, GOLD); k.pop(); },
});
CM.h_elin = k => {
  hum(k, {
    fem: true, top: '#f4f1e4', low: '#4f9a4a', sleeve: '#f4f1e4', wide: { trim: '#6fb85a' }, belt: LEA, legAmp: .4, boots: LEA, ampR: .1, robe: { col: '#f4f1e4', trim: '#6fb85a', panel: { w: .11, col: '#6fb85a' }, on: (k, z) => { for (let i = 0; i < 5; i++) { const y = .12 + i * .1; leaf(k, [0, y, z(y, .03)], [(i % 2 ? .07 : -.07), y + .09, z(y + .09, .035)], [.03, .02, 0], '#d6efae'); } } }, collar: '#6fb85a', face: { brow: '#8a6234', eye: '#4c8a3a' },
    body: k => { ink(k, LEA, c => k.box(.15, .14, .09, .2, .48, .1, c, { ry: 1, bevel: .025 })); for (const x of [.17, .22]) leaf(k, [x, .6, .13], [x + .03, .74, .15], [.025, 0, 0], '#7fcf5a'); },
    head: k => { shell(k, '#c79a56', { f: .13, s: -.14, b: -.2, inf: 1.09, jag: .02 }); mane(k, '#c79a56', -.55); for (const s of [-1, 1]) pipe(k, [[s * .2, 0, .08], [s * .23, -.2, .1], [s * .2, -.42, .12]], [.045, .05, .004], '#d3a964', 6); for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * 2 * PI, x = Math.sin(a) * .235, z = Math.cos(a) * .235 - .01, y = .165 + Math.cos(a) * -.015; if (i % 2) leaf(k, [x, y, z], [x * 1.35, y + .07, z * 1.3], [0, .03, .02], '#5fae48'); orb(k, .045, x, y, z, ['#ff8fb0', '#fff3f0', '#ffd45a'][i % 3], [1, .8, 1], 5, 3); if (Math.cos(a) > 0) disc(k, x * 1.17, y + .01, z * 1.19, .017, .017, '#e8a020', a, 5); } },
  });
  hold(k, -.3, .16, 1.32, WOOD, k => { pipe(k, [[0, -.03, 0], [.04, .1, 0], [-.05, .22, 0], [-.13, .14, 0], [-.07, .07, 0]], [.03, .032, .03, .022, .005], WOOD, 5); orb(k, .055, -.06, .13, 0, '!2.2#8dff7a'); leaf(k, [.02, .1, 0], [.18, .2, .03], [0, .045, 0], '#6fc04a'); leaf(k, [0, .2, 0], [.08, .36, 0], [.04, .01, 0], '#6fc04a'); orb(k, .04, .06, .04, .02, '#ff8fb0', [1, 1, 1], 5, 3); });
};
CM.h_garruk = k => hum(k, {
  w: 1.24, arm: 1.12, sh: 1.08, sk: '#d99a6c', top: '#d99a6c', low: '#6b4a2c', sleeve: '#d99a6c', fore: '#d99a6c', brace: DLEA, pants: '#5e4630', boots: '#6b4a2c', cuff: '#a78358', belt: DLEA, buckle: STEEL, skirt: { col: '#7d5a36', trim: '#a78358', len: .25, pleat: .1 }, cape: { col: '#5a3f28', len: .74, torn: .09, off: .03 }, face: { ears: false, sk: '#d99a6c', brow: '#2c1a10', angry: true, nose: 1.3, eye: '#5a3a1c' },
  body: k => { for (const s of [-1, 1]) { orb(k, .13, s * .125, .93, .135, '#dfa274', [1, .72, .55], 7, 4); for (let i = 0; i < 2; i++) bx(k, .1, .022, .012, s * .14, .96 - i * .05, .225, '#b3262e', { rz: s * .35, ry: s * .3 }); } strap(k, -1, DLEA, 1.2, .02, .04); },
  head: k => {
    beard(k, '#3a2417', .04); shell(k, '#3a2417', { f: .11, s: -.14, b: -.3, inf: 1.08, jag: .03 }); disc(k, 0, .06, .24, .2, .001, '#b3262e');
    for (const s of [-1, 1]) { bx(k, .035, .13, .012, s * .125, -.11, faceZ(.125, -.05) - .002, '#c22a30', { ry: s * .5, rz: s * .25 }); }
    shell(k, ['#8a6440', '#6b4a2c', '#6b4a2c', '#6b4a2c', '#6b4a2c'], { f: .15, s: -.16, b: -.34, inf: 1.28, jag: .025, co: .5 }); loft(k, [[.17, .13, .1, .24], [.23, .14, .13, .22], [.3, .08, .1, .19], [.32, 0, 0, .18]], 8, ['#a78358', '#7d5a36', '#7d5a36']); orb(k, .035, 0, .245, .345, '#1d130d', [1.2, .8, .8], 5, 3);
    for (const s of [-1, 1]) { orb(k, .08, s * .2, .33, .02, '#6b4a2c', [1, 1.1, .5], 6, 4); disc(k, s * .2, .34, .065, .045, .05, '#c09a70'); disc(k, s * .075, .295, .285, .02, .02, '#1d130d', s * .5, 5, -.4); ink(k, '#fff3d8', c => k.push(s * .08, .175, .32, 0, [1, -1, 1]).cone(.02, .07, 4, 0, 0, 0, c).pop()); }
  },
  R: k => { k.push(0, 0, 0, 0, 1, .75); axe(k, { l: .78, h: heads.axe, m: STEEL, c: DLEA, s: 1.1 }); k.pop(); }, L: k => { k.push(0, 0, 0, 0, 1, .75); axe(k, { l: .78, h: heads.axe, m: STEEL, c: DLEA, s: 1.1 }); k.pop(); },
});
CM.h_lyra = k => hum(k, {
  fem: true, top: '#8f3fae', low: '#e2a12c', sleeve: '#f0c23c', fore: '#f0c23c', cuffs: '#c23a6a', pants: '#3a6fb0', boots: '#7a3a8f', cuff: GOLD, bootH: .38, belt: GOLD, collar: '#f4efe0', skirt: { col: '#c23a6a', trim: GOLD, len: .28, flare: 1.7, pleat: .1 }, cape: { col: '#5b2f91', trim: '#f0c23c', len: .66 }, face: { brow: '#4a2a1c', eye: '#7a3fc0' },
  body: k => { loft(k, [[.99, .2, .155], [1.06, .235, .2], [1.12, .11, .1]], 12, '#f4efe0', { pleat: .1 }); for (let i = 0; i < 3; i++) orb(k, .018, 0, .74 + i * .08, .168 + i * .012, GOLD, [1, 1, .6], 5, 3); 
    k.push(.13, .735, .28, 0, 1, -.1, -1.02); const lute = (z, w, c) => k.extrude(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 2 * PI, y = Math.cos(a); return [-Math.sin(a) * .155 * w * (y > 0 ? 1 - y * .35 : 1), y * .21 * w - .12]; }), .05, 0, 0, z, c); lute(0, 1, '#9a5526'); lute(.012, .92, '#e3a857'); loft(k, [[0, .1, .1], [.06, .05, .05]], 8, '#7a4020'); disc(k, 0, -.09, .04, .05, .05, '#2a160c', 0, 9); bx(k, .05, .46, .035, 0, .04, .02, '#6b3a1c'); bx(k, .085, .13, .03, 0, .49, .0, '#4f2a14', { rx: -.4 }); for (const x of [-.012, .012]) ink(k, '#fff6da', c => k.beam([x, -.24, .042], [x, .5, .042], .006, c)); bx(k, .1, .02, .03, 0, -.25, .03, '#4f2a14'); k.pop();
  },
  head: k => {
    shell(k, '#5a2f1c', { f: .13, s: -.18, b: -.2, inf: 1.1, jag: .02 }); mane(k, '#5a2f1c', -.42, 1.05); for (const s of [-1, 1]) pipe(k, [[s * .2, .02, .09], [s * .245, -.14, .1], [s * .2, -.3, .12]], [.05, .06, .005], '#6b3a24', 6);
    k.push(0, .1, -.02, 0, 1, -.12, -.16); loft(k, [[0, .39, .36], [.02, .4, .37], [.05, .25, .25], [.11, .245, .24], [.2, .225, .22], [.25, .12, .12], [.26, 0, 0]], 12, ['#5b2f91', '#7a3fc0', GOLD, '#7a3fc0', '#7a3fc0', '#7a3fc0']); plume(k, [[.2, .08, .1], [.3, .28, 0], [.34, .42, -.2], [.28, .4, -.42], [.24, .3, -.55]], [[.012, .04], [.02, .09], [.02, .11], [.02, .08], .005], '#ff8fc0'); orb(k, .035, .23, .08, .1, '!1.6#ffe070', [1, 1, 1], 5, 3); k.pop();
  },
  ampL: .15, ampR: .3,
});
CM.h_theron = k => hum(k, {
  w: 1.06, top: '#e6d9bd', low: LEA, sleeve: '#e6d9bd', fore: SKIN, brace: LEA, glove: DLEA, pants: '#53607a', boots: DLEA, cuff: LEA, belt: DLEA, skirt: { col: LEA, trim: DLEA, len: .3, flare: 1.35, pleat: 0 }, face: { brow: '#5a4632', nose: 1.25 },
  body: k => { loft(k, [[.7, .215, .17], [.92, .272, .21], [.97, .258, .206]], 10, '#8f5a30'); for (const s of [-1, 1]) ink(k, DLEA, c => k.box(.05, .22, .025, s * .13, .9, .165, c, { rx: -.3 })); for (const [x, c] of [[-.15, STEEL], [-.09, GOLD], [.12, STEEL]]) bx(k, .03, .14, .025, x, .58, .185, c); ink(k, LEA, c => k.box(.36, .36, .17, 0, .68, -.27, c, { bevel: .04 })); for (const s of [-1, 1]) orb(k, .085, s * .1, 1.12, -.26, IRON, [1, 1, 1], 7, 5); bx(k, .38, .05, .19, 0, .84, -.27, DLEA); },
  head: k => { beard(k, '#8a6a48', -.02, .95); shell(k, '#8a6a48', { f: .14, s: -.05, b: -.18, inf: 1.12, jag: .05 }); for (const [x, y, z] of [[-.1, .3, .02], [.02, .34, -.02], [.12, .29, 0], [0, .28, -.14]]) pipe(k, [[x * .8, .2, z], [x * 1.25, y + .05, z - .03]], [.07, .004], '#9a7a54', 5); loft(k, [[.115, .252, .25], [.165, .245, .243]], 12, DLEA); for (const s of [-1, 1]) { k.push(s * .095, .165, .215, s * .36, 1, -.32); pipe(k, [[0, 0, 0], [0, 0, .06]], [.078, .07], GOLD, 8); disc(k, 0, 0, .062, .056, .056, '!1.35#7fe0ff', 0, 8); k.pop(); } },
  R: k => { k.push(.02, .1, .08, 0, 1, 1.45); pipe(k, [[0, -.42, 0], [0, -.36, 0], [0, .16, 0], [0, .5, 0], [0, .52, 0], [0, .6, 0]], [.05, .135, .125, .1, .13, .13], [GOLD, IRON, IRON, GOLD, GOLD], 9, { cap0: true }); k.push(0, .605, 0, 0, 1, -PI / 2); disc(k, 0, 0, 0, .09, .09, '#0c0d12', 0, 9); k.pop(); for (const y of [-.1, .22]) pipe(k, [[0, y - .025, 0], [0, y + .025, 0]], [.14, .135], GOLD, 9); bx(k, .05, .16, .1, 0, -.12, -.18, WOOD); pipe(k, [[0, -.4, -.12], [0, -.44, -.2]], [.012, .008], '#e8dfc6', 4); orb(k, .03, 0, -.45, -.22, '!2.6#ffb03a', [1, 1, 1], 5, 3); k.anchor('muzzle', 0, .65, 0); k.pop(); },
});
CM.h_freya = k => hum(k, {
  fem: true, w: 1.1, top: STEEL, low: '#2f6f9f', sleeve: SKIN, fore: SKIN, brace: GOLD, pants: '#e4d8bd', boots: LEA, cuff: '#efe6d2', bootH: .36, knee: GOLD, belt: GOLD, skirt: { col: '#2f6f9f', trim: GOLD, len: .27, flare: 1.6 }, pauldron: { col: GOLD, trim: WHITE, r: .135 }, cape: { col: '#e8edf6', trim: '#2f6f9f', len: .85, fur: '#f3efe6' }, face: { brow: '#d8a640', eye: '#2f7fc0', angry: false },
  body: k => { loft(k, [[.7, .165, .14], [.82, .185, .165, .01], [.92, .216, .19, .02], [1.02, .205, .15]], 10, [GOLD, STEEL, STEEL]); star(k, 0, .9, .215, .06, '!1.5#8fd0ff', 4, .4); tasset(k, STEEL, GOLD, .92, 5); },
  head: k => {
    shell(k, '#f4cd62', { f: .13, s: -.12, b: -.18, inf: 1.07, jag: .02 }); for (const s of [-1, 1]) pipe(k, [[s * .19, .02, .1], [s * .22, -.14, .12], [s * .2, -.26, .13]], [.04, .045, .004], '#f7d87c', 5);
    braid(k, [[.05, -.1, -.2], [.14, -.24, -.22], [.2, -.38, -.12], [.2, -.5, .05], [.17, -.62, .13], [.16, -.74, .15], [.16, -.84, .15]], .062, '#f4cd62', GOLD);
    shell(k, [GOLD, STEEL, STEEL, STEEL], { f: .11, s: .0, b: -.08, inf: 1.17 }); pipe(k, [[0, .02, .25], [0, .14, .262], [0, .28, .16], [0, .32, 0]], [.018, .035, .03, .015], GOLD, 5); star(k, 0, .15, .275, .04, '!1.8#8fd0ff', 4, .5);
    for (const s of [-1, 1]) { orb(k, .06, s * .25, .08, .0, GOLD, [.5, 1, 1]); for (let i = 0; i < 6; i++) leaf(k, [s * .26, .05 + i * .018, -.01 - i * .01], [s * (.5 - i * .035), .2 + i * .1, -.24 + i * .012], [0, .026, .04], i % 2 ? '#e3e9f3' : '#ffffff', .4); }
  },
  R: k => { k.push(0, 0, 0, 0, 1, .32); spearW(k, { up: 1.1, dn: .5, c: '#d8c49a', m: '*#eef4ff', bl: .4, w: .09 }); for (const s of [-1, 1]) leaf(k, [0, 1.08, s * .02], [0, 1.24, s * .16], [0, .03, 0], GOLD); k.pop(); }, L: k => { k.push(.09, .06, .11, .6); round(k, .34, [LEA, GOLD, '#2f6f9f', WHITE, GOLD], { seg: 14 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; orb(k, .026, Math.sin(a) * .315, Math.cos(a) * .315, .02, STEEL, [1, 1, .7], 5, 3); } k.pop(); },
});
CM.h_kael = k => {
  hum(k, {
    top: '#b3261e', sleeve: '#b3261e', wide: { trim: GOLD }, belt: GOLD, buckle: '!2#ff9a3a', legAmp: .4, boots: DLEA, ampR: .1, robe: { col: '#b3261e', trim: '!1.35#f0a030', panel: { w: .12, col: '#7a1512', trim: '#f0b93c' }, on: (k, z) => { for (let i = 0; i < 4; i++) { const y = .16 + i * .13; star(k, 0, y, z(y, .03), .055 - i * .006, '!1.5#ffa03a', 4, .4); } } }, collar: GOLD, pauldron: { col: GOLD, trim: '#7a1512', r: .14, spike: '!1.7#ff8a2a' }, cape: { col: '#6b1210', trim: '!1.3#f07a20', len: .92 }, face: { brow: '#2a1512', eye: '#ff7a1c', angry: true },
    body: k => { disc(k, 0, .92, .205, .055, .055, '!2#ff8a2a', 0, 8); loft(k, [[1.0, .26, .18], [1.1, .16, .13]], 10, GOLD); for (const s of [-1, 1]) leaf(k, [s * .13, 1.05, -.06], [s * .27, 1.42, -.2], [s * .1, .02, .05], GOLD); },
    head: k => { loft(k, [[-.35, .01, .01, .15], [-.24, .07, .05, .1], [-.19, .12, .11, .07]], 7, '#2a1512'); shell(k, '#3a1a14', { f: .13, s: -.06, b: -.18, inf: 1.08 }); for (const [x, z, h, t] of [[-.12, .05, .16, -.08], [-.03, .1, .24, 0], [.07, .06, .2, .05], [.13, -.03, .15, .1], [0, -.08, .24, 0], [-.11, -.1, .18, -.06], [.09, -.15, .16, .06]]) pipe(k, [[x, .16, z], [x + t * .4, .22 + h * .5, z - .03], [x + t, .22 + h, z - .12]], [.085, .06, .003], [x % 2 ? '#e8501c' : '#ff7a2a', '!1.5#ffb03a'], 5); loft(k, [[.1, .243, .238], [.14, .24, .236]], 12, GOLD); },
  });
  hold(k, HR[0], HR[2], 1.5, '#5a2a1c', k => { for (const a of [.5, 2.6, 4.7]) pipe(k, [[0, -.06, 0], [Math.sin(a) * .14, .04, Math.cos(a) * .14], [Math.sin(a) * .13, .2, Math.cos(a) * .13], [Math.sin(a) * .05, .3, Math.cos(a) * .05]], [.025, .03, .022, .003], GOLD, 5); flame(k, 0, .02, 0, .3); });
  for (let i = 0; i < 3; i++) { const a = i * 2.094, x = Math.sin(a) * .72, z = Math.cos(a) * .72; k.part(M.ORBIT, 0, 1.2, 0, () => { orb(k, .075, x, 1.2, z, '!3#ffd05a', [1, 1, 1], 7, 5); pipe(k, [[x, 1.2, z], [x - Math.cos(a) * .12, 1.23, z + Math.sin(a) * .12], [x - Math.cos(a) * .26, 1.27, z + Math.sin(a) * .26]], [.1, .07, .003], '!2.2#ff6a1c', 6, { cap0: true }); }, 1.5, i * .001); }
};
CM.h_nyx = k => {
  const V = '#8a3fe0'; hum(k, {
    fem: true, top: '#2b2836', low: '#1d1b26', sleeve: '#2b2836', fore: '#2b2836', brace: '#4a4260', glove: '#16141d', pants: '#24212e', boots: '#16141d', cuff: '#4a4260', bootH: .4, belt: '#5b3a8f', buckle: '!1.8#b070ff', skirt: { col: '#1d1b26', trim: V, len: .26, flare: 1.5, pleat: .12 }, pauldron: { col: '*#4b4860', trim: V, r: .11, spike: '*#8f86b0' }, cape: { col: '#1b1924', trim: '#33294a', len: .78, torn: .07 }, face: { ears: false, brow: '#1a1420', eye: '#a04aff', angry: true, mouth: false, blush: false, sk: '#e6bfa6' }, sk: '#e6bfa6',
    body: k => { for (const s of [-1, 1]) strap(k, s, '#5b3a8f', .85, -.01, .022); for (let i = 0; i < 3; i++) bx(k, .02, .1, .02, -.09 + i * .055, .8 - i * .03, .19, STEEL, { rz: .5 }); },
    head: k => {
      loft(k, [[-.27, .13, .13, .03], [-.17, .205, .195, .03], [-.05, .235, .232, .014]], 10, V); shell(k, '#3a2f52', { f: .12, s: 0, b: -.1, inf: 1.05 }); pipe(k, [[-.08, .2, .1], [-.03, .16, .24], [.08, .06, .25], [.12, -.04, .22]], [.05, .05, .035, .004], '#4c3f6a', 5); shell(k, [V, '#211e2b', '#211e2b', '#211e2b', '#211e2b'], { f: .15, s: -.2, b: -.3, inf: 1.22, co: .5, peak: .13 });
      loft(k, [[-.36, .18, .165, .0], [-.3, .24, .225, 0], [-.22, .2, .19, 0]], 10, ['#6f2fc0', V], { pleat: .05 });
    },
    R: k => { k.push(0, 0, 0, 0, 1, 1.15); sword(k, { l: .44, w: .085, b: '*#cfd2ea', g: '*#5b4a86', gem: '!2#b070ff', wave: .03 }); ink(k, '!2#b070ff', c => k.box(.014, .24, .012, .02, .14, 0, c)); k.pop(); }, L: k => { k.push(0, 0, 0, 0, 1, 1.15); sword(k, { l: .44, w: .085, b: '*#cfd2ea', g: '*#5b4a86', gem: '!2#b070ff', wave: .03 }); ink(k, '!2#b070ff', c => k.box(.014, .24, .012, -.02, .14, 0, c)); k.pop(); },
  });
  for (const [s, d] of [[1, 0], [-1, .7]]) k.part(M.FLAG, s * .06, 1.13, -.24, () => grid(k, [[[s * .04, 1.06, -.24], [s * .12, .98, -.46], [s * .2, .9, -.7], [s * .3, .84 + d * .1, -.92]], [[s * .06, 1.2, -.24], [s * .14, 1.12, -.46], [s * .22, 1.02, -.7], [s * .3, .9 + d * .1, -.92]]], V, { wrap: false, two: true }), 1.2, d);
};
CM.h_isolde = k => {
  const I = '#a9dcf7', L = '#e6f6ff', D = '#4f9fdc', IC = '!1.7#9be4ff'; hum(k, {
    fem: true, sk: '#f6dccf', top: I, low: D, sleeve: L, wide: { trim: D, col: L }, belt: '*#dfeaf5', buckle: IC, legAmp: .4, boots: L, ampR: .1, robe: { col: I, trim: L, flare: .43, trimH: .1, pleat: .07, panel: { w: .1, col: L, trim: IC }, on: (k, z) => { for (let i = 0; i < 8; i++) { const a = (i - 3.5) * .45, y = .2 + (i % 2) * .12, r = z(y, 0); star(k, Math.sin(a) * r * 1.02, y, Math.cos(a) * r, .05, '#ffffff', 6, .3, a, .012); } } }, collar: L, pauldron: { col: IC, r: .1, spike: IC }, cape: { col: '#d7effc', trim: IC, len: 1.0, flare: 1.15, fur: '#ffffff' }, face: { sk: '#f6dccf', brow: '#8fb6d0', eye: '#3a8fe0' },
    body: k => { loft(k, [[.7, .16, .138], [.86, .185, .165, .015], [.95, .2, .17, .018]], 10, [D, '#6fb8ea']); crystal(k, 0, .9, .2, .035, .1, '!2.2#c8f4ff'); },
    head: k => { shell(k, '#eef6fc', { f: .14, s: -.16, b: -.2, inf: 1.09, jag: .015 }); mane(k, '#eef6fc', -.72, 1.1, 9); for (const s of [-1, 1]) pipe(k, [[s * .12, .2, .12], [s * .215, .04, .12], [s * .235, -.2, .11], [s * .19, -.44, .13]], [.045, .045, .045, .004], '#ffffff', 6); loft(k, [[.13, .238, .232, -.01], [.165, .24, .235, -.01]], 12, '*#dfeaf5'); for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 3.6, h = [.12, .17, .24, .36, .24, .17, .12][i]; crystal(k, Math.sin(a) * .235, .17, Math.cos(a) * .23 - .01, .034, h, i === 3 ? '!2.2#c8f4ff' : IC, { seg: 4, rx: Math.cos(a) * .22, rz: -Math.sin(a) * .22 }); } },
  });
  hold(k, -.31, .17, 1.4, '*#cfe6f7', k => { crystal(k, 0, .12, 0, .085, .42, '!2.1#a8ecff', { seg: 6 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; crystal(k, Math.sin(a) * .06, .03, Math.cos(a) * .06, .035, .2, IC, { seg: 4, rx: Math.cos(a) * .75, rz: -Math.sin(a) * .75 }); } });
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4, x = Math.sin(a) * .62, z = Math.cos(a) * .62, y = .75 + (i % 2) * .5; k.part(M.ORBIT, 0, y, 0, () => { crystal(k, x, y, z, .04, .16, '!2#c8f4ff', { seg: 4 }); star(k, x * .9, y + .22, z * .9, .05, '!1.8#ffffff', 6, .25, a, .012); }, .7, i * .9); }
};
CM.h_magnus = k => {
  const B = '!2.6#8fdcff'; hum(k, {
    w: 1.3, sh: 1.14, hc: 1.47, arm: 1.12, top: '*#8d9bb5', low: '#234a9c', sleeve: SKIN, fore: SKIN, brace: GOLD, glove: DLEA, pants: '#2c3a5e', boots: '*#5d6d8c', cuff: GOLD, knee: GOLD, belt: DLEA, buckle: B, skirt: { col: '#234a9c', trim: GOLD, len: .28 }, pauldron: { col: '*#8d9bb5', trim: GOLD, r: .19, two: true, spike: B }, cape: { col: '#2456c4', trim: GOLD, len: 1.04, fur: '#e9edf4' }, face: { brow: '#f0f3f8', eye: '#4ab8ff', angry: true, nose: 1.3 },
    body: k => { plate(k, 1.14, '*#8d9bb5', GOLD, 1.3); ink(k, B, c => k.extrude([[.05, .13], [-.07, .0], [-.005, .0], [-.05, -.14], [.075, .03], [.01, .03]], .03, 0, .92, .27, c)); tasset(k, '*#8d9bb5', GOLD, 1.28); },
    head: k => { beard(k, '#f0f3f8', .3, 1.1); braid(k, [[0, -.36, .18], [0, -.48, .2], [0, -.58, .2], [0, -.68, .19]], .05, '#ffffff', GOLD); shell(k, '#f0f3f8', { f: .13, s: -.14, b: -.3, inf: 1.1, jag: .025 }); mane(k, '#e4e9f2', -.42, 1.1); loft(k, [[.09, .246, .242], [.15, .245, .24]], 12, GOLD); disc(k, 0, .12, .25, .035, .035, B, 0, 6); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) leaf(k, [s * .245, .1, 0], [s * (.38 - i * .05), .28 + i * .1, -.12], [0, .02, .04], GOLD); },
    R: k => { k.push(0, 0, 0, 0, 1, .78); pipe(k, [[0, -.34, 0], [0, .9, 0]], [.034, .034], DLEA, 6); ink(k, '*#a9b8d2', c => k.box(.3, .32, .6, 0, .7, 0, c, { bevel: .07 })); for (const s of [-1, 1]) { bx(k, .33, .35, .05, 0, .685, s * .2, GOLD); ink(k, B, c => { k.extrude([[.05, .12], [-.07, .0], [-.01, .0], [-.05, -.12], [.07, .02], [.01, .02]], .02, s * .155, .86, 0, c, { ry: s * PI / 2 }); k.cone(.05, .14, 4, 0, .86, s * .3, c, { rx: s * PI / 2 }); }); } orb(k, .055, 0, -.35, 0, B); k.pop(); },
  });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.part(M.ORBIT, 0, 1.0 + i * .25, 0, () => { const p = q => [Math.sin(a + q) * .74, 1.0 + i * .25 + (q * 7 % 2 > 1 ? .09 : -.05), Math.cos(a + q) * .74]; pipe(k, [p(0), p(.15), p(.3), p(.45), p(.6)], [.004, .02, .024, .018, .002], '!3#bfeeff', 4); }, 2.4, i * .7); }
};
CM.h_sorin = k => {
  const G = '!2.8#5dff7a', D = '#23262e', D2 = '#343945'; hum(k, {
    sk: '#c9c4b0', top: D, low: D, sleeve: D2, wide: { col: D, trim: '#454c5a' }, glove: '#d9d4bf', belt: '#5a4a34', buckle: '*#d9d4bf', legAmp: .5, boots: '#1a1c22', ampR: .5, robe: { col: D, trim: '#2f343f', flare: .36, pleat: .13, y: .06 }, pauldron: { col: '*#d9d4bf', trim: '#a8a28c', r: .13, spike: '*#d9d4bf' }, cape: { col: '#2b2f3a', trim: '#1c1f27', len: 1.0, torn: .13, flare: 1.1 }, face: { sk: '#8f927f', glow: G, brow: '#191b20', angry: true, mouth: false, ears: false, nose: .6 },
    body: k => { for (let i = 0; i < 3; i++) for (const s of [-1, 1]) pipe(k, [[0, .96 - i * .08, .2 - i * .01], [s * .12, .98 - i * .085, .185 - i * .008], [s * .2, .95 - i * .08, .1]], [.018, .02, .01], '#d9d4bf', 4); for (const x of [-.12, .13]) { orb(k, .05, x, .6, .19, '#d9d4bf', [1, 1.1, .9]); disc(k, x - .018, .605, .238, .013, .015, G, 0, 5); disc(k, x + .018, .605, .238, .013, .015, G, 0, 5); } },
    head: k => { loft(k, [[-.27, .1, .11, .05], [-.16, .175, .168, .036], [-.1, .2, .192, .026]], 10, '#1b1d23'); shell(k, ['#454c5a', D, D, D, D], { f: .13, s: -.24, b: -.36, inf: 1.25, co: .48, peak: .18 }); shell(k, '#111216', { f: .1, s: -.24, b: -.3, inf: 1.1, co: .5 }); loft(k, [[-.4, .24, .22, 0], [-.32, .27, .25, 0], [-.22, .2, .19, 0]], 10, D2, { pleat: .08 }); },
    R: k => { k.push(0, 0, 0, 0, 1, .42); pipe(k, [[0, -.55, .02], [0, -.1, -.01], [0, .4, .02], [0, 1.1, -.03]], [.026, .028, .026, .028], '#4a3a2c', 6); orb(k, .06, 0, 1.08, -.03, '#d9d4bf', [.9, 1.1, 1]); grid(k, [[0, 1.16, -.06, .085], [.0, 1.22, .18, .1], [0, 1.16, .46, .085], [0, 1.0, .7, .05], [0, .8, .84, .004]].map(([x, y, z, h]) => [[-.018, y, z], [0, y - h * 1.25, z - h * .4], [.018, y, z], [0, y + h * .35, z]]).map(r => r), ['*#c3cbd6'], { flat: true, two: true }); for (const z of [.12, .3, .48]) disc(k, .02, 1.19 - z * z * .28, z, .016, .016, G, PI / 2, 5); k.pop(); },
  });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1, x = Math.sin(a) * .66, z = Math.cos(a) * .66, y = .8 + i * .22; k.part(M.ORBIT, 0, y, 0, () => { orb(k, .06, x, y, z, '!2.4#8dffa0', [1, 1.1, 1]); pipe(k, [[x, y + .02, z], [x - Math.cos(a) * .1, y + .02, z + Math.sin(a) * .1], [x - Math.cos(a) * .24, y + .08, z + Math.sin(a) * .24]], [.055, .04, .003], '!1.7#3fd060', 5); }, 1.1, i * .001); }
};
CM.h_seraphine = k => {
  hum(k, {
    fem: true, w: 1.05, top: GOLD, low: WHITE, sleeve: '#fbf6ea', fore: GOLD, brace: GOLD, glove: SKIN, pants: '#fbf6ea', boots: GOLD, cuff: WHITE, bootH: .36, knee: GOLD, belt: WHITE, buckle: '!2#ffe48a', legAmp: .35, skirt: { col: '#fdf9ee', trim: GOLD, len: .42, flare: 1.75, pleat: .1 }, pauldron: { col: GOLD, trim: WHITE, r: .14, two: true }, face: { brow: '#dcae4a', eye: '#3f9ae0' },
    body: k => { loft(k, [[.7, .165, .14], [.82, .185, .165, .01], [.92, .214, .19, .02], [1.02, .205, .15], [1.1, .11, .1]], 10, [WHITE, GOLD, GOLD, GOLD]); star(k, 0, .91, .215, .085, '!2.2#fff2b0', 8, .45); tasset(k, GOLD, WHITE, .95, 6); bx(k, .13, .5, .015, 0, .18, .25, '#fdf9ee', { rx: -.12 }); star(k, 0, .32, .25, .05, GOLD, 4, .4); },
    head: k => { shell(k, '#ffe08a', { f: .13, s: -.14, b: -.2, inf: 1.1, jag: .02 }); mane(k, '#ffe08a', -.66, 1.1, 9); for (const s of [-1, 1]) pipe(k, [[s * .1, .21, .13], [s * .21, .06, .14], [s * .235, -.16, .12], [s * .2, -.38, .14]], [.045, .05, .05, .004], '#ffeaa6', 6); loft(k, [[.115, .246, .24], [.15, .246, .24]], 12, GOLD); for (let i = -1; i < 2; i++) leaf(k, [i * .06, .13, .245], [i * .1, .27 - Math.abs(i) * .05, .235], [.022, 0, 0], GOLD); disc(k, 0, .135, .254, .025, .03, '!2.2#9fdcff', 0, 6); },
    R: k => { k.push(0, 0, 0, 0, 1, .8); sword(k, { l: 1.02, w: .13, b: '!2.1#fff0b8', gem: '!2#9fdcff', h: WHITE }); for (const s of [-1, 1]) leaf(k, [0, .1, s * .06], [0, .26, s * .24], [0, .03, 0], GOLD); k.pop(); },
  });
  for (const s of [-1, 1]) wing(k, s, { sp: .95, y: .98, cols: ['!1.12#ffffff', '!1.1#f6f4fb', '!1.12#e2e8fb'], bone: '#ffffff', spd: 2.2, n: 9 });
  k.part(M.BOB, 0, 1.8, 0, () => { halo(k, 1.84, -.06, .25, '!2.6#ffe48a', .15); halo(k, 1.84, -.06, .31, '!1.8#ffd45e', .15); }, .02);
  for (let i = 0; i < 4; i++) { const a = i * 1.571; k.part(M.ORBIT, 0, .7 + i * .2, 0, () => star(k, Math.sin(a) * .6, .7 + i * .2, Math.cos(a) * .6, .05, '!2.6#fff2b0', 4, .3, a, .012), .9, i * .8); }
};
CM.h_drakon = k => {
  const R = '#c22a24', DR = '#7d1716'; dragon(k, { c: R, d: DR, b: '#f0a84a', w: '#e8622e', h: '#3a2a2a', tip: '#3a2a2a', eye: '!2.8#ffe04a', sp: 2.4, spd: 3, head: k => { pipe(k, [[0, 1.52, 1.7], [0, 1.5, 1.88], [0, 1.53, 2.12]], [[.06, .02], [.075, .055], .003], '!2.6#ff9a2a', 5, { cap0: true }); pipe(k, [[0, 1.8, 1.2], [0, 1.78, 1.42], [0, 1.69, 1.66]], [[.08, .02], [.1, .03], [.03, .015]], GOLD, 6, { cap: true, cap0: true }); loft(k, [[1.22, .16, .18, 1.06], [1.28, .16, .18, 1.09]], 8, GOLD); } });
  loft(k, [[.6, .39, .24, .06], [.66, .395, .25, .06], [.95, .345, .22, .06], [1.2, .12, .17, .06]], 10, [GOLD, '#2a2430', '#2a2430']); loft(k, [[.62, .3, .13, .58], [.9, .315, .16, .56], [1.1, .2, .13, .5]], 9, [GOLD, '*#8f2a26']); pipe(k, [[0, 1.32, -.2], [0, 1.2, -.06], [0, 1.2, .08], [0, 1.34, .24]], [[.17, .05], [.16, .06], [.14, .06], [.05, .05]], DLEA, 7, { cap: true, cap0: true });
  k.push(0, .62, -.02); hum(k, {
    sit: true, w: 1.12, top: '*#3a3642', low: '#8f1d1a', sleeve: '*#4a4552', fore: '*#4a4552', brace: '*#b8322a', glove: '*#2c2932', pants: '*#4a4552', boots: '*#2c2932', cuff: GOLD, knee: '*#b8322a', belt: DLEA, face: false, pauldron: { col: '*#b8322a', trim: GOLD, r: .17, two: true, spike: GOLD }, cape: { col: '#8f1d1a', trim: '!1.4#f07a20', len: .75, torn: .06 },
    body: k => { plate(k, 1.05, '*#46414f', GOLD, 1.12); star(k, 0, .9, .245, .08, '!2#ff8a2a', 4, .4); },
    head: k => { loft(k, [[-.27, .13, .13, .03], [-.18, .21, .215, .03], [0, .25, .265, .02], [.1, .25, .255, 0], [.23, .16, .18, -.02], [.3, 0, 0, -.03]], 10, [GOLD, '*#46414f'], { flat: true }); for (const s of [-1, 1]) { bx(k, .12, .035, .03, s * .08, -.005, .262, '!2.8#ffb03a', { ry: s * .3, rz: s * .28 }); pipe(k, [[s * .22, .12, 0], [s * .34, .22, -.06], [s * .36, .4, -.12], [s * .28, .54, -.12]], [.06, .05, .035, .003], '#2a2224', 6); } pipe(k, [[0, -.24, .25], [0, -.02, .3], [0, .16, .27], [0, .32, .02], [0, .24, -.25]], [.012, .03, .03, .03, .005], '*#b8322a', 5); },
    R: k => { k.push(0, 0, 0, 0, 1, .6); spearW(k, { up: 1.25, dn: .5, c: '#2c2932', m: '!1.7#ff9a4a', bl: .46, w: .09, flag: '#c22a24' }); k.pop(); }, L: k => { k.push(.08, .05, .06, .85); shield(k, .44, .58, '*#8f2a26', GOLD, { em: (k, z) => star(k, 0, .06, z, .12, '!1.8#ff9a3a', 4, .35) }); k.pop(); },
  }); k.pop();
};
CM.h_zahir = k => {
  const Y = .52, S = '#c98a5a'; // Teppich
  k.part(M.FLAG, 0, Y, 0, () => { const g = (x0, x1, z0, z1, y, n = 7) => Array.from({ length: n }, (_, j) => Array.from({ length: 5 }, (_, i) => { const z = mix(z1, z0, j / (n - 1)), x = mix(x0, x1, i / 4); return [x, Y + y + Math.sin(z * 4.2) * .035 + (Math.abs(z) > .7 ? .07 : 0), z]; })); grid(k, g(-.56, .56, -.86, .86, 0), GOLD, { wrap: false, two: true }); grid(k, g(-.49, .49, -.79, .79, .012), '#a3202e', { wrap: false }); grid(k, g(-.36, .36, -.62, .62, .022), '#1f7f86', { wrap: false }); grid(k, g(-.3, .3, -.54, .54, .03), '#7a1730', { wrap: false }); for (const [x, z] of [[-.56, -.86], [.56, -.86], [-.56, .86], [.56, .86]]) { orb(k, .04, x, Y + .02, z, GOLD, [1, 1, 1], 5, 3); pipe(k, [[x, Y + .02, z], [x * 1.04, Y - .2, z * 1.03]], [.02, .045], '#f0c23c', 5); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) leaf(k, [-.5 + i * .125, Y - .0, s * .86], [-.5 + i * .125, Y - .06, s * .98], [.02, 0, 0], '#f0d890'); }, .12);
  k.push(0, Y - .42, -.05); k.part(M.BODY, 0, .5, 0, () => { for (const s of [-1, 1]) { pipe(k, [[s * .1, .57, 0], [s * .36, .55, .18], [s * .22, .5, .4], [-s * .04, .49, .42]], [.13, .15, .12, .075], '#f3ead2', 8, { cap: true }); pipe(k, [[-s * .02, .49, .43 + s * .01], [-s * .16, .5, .45], [-s * .23, .57, .47]], [.075, .06, .005], '*#d8a03a', 6); } });
  hum(k, {
    legs: false, w: 1.06, sk: S, top: '#1f7f86', low: '#f3ead2', sleeve: '#f3ead2', wide: { col: '#1f7f86', trim: GOLD }, belt: GOLD, buckle: '!2#ff5a6a', collar: GOLD, face: { sk: S, brow: '#1c1210', eye: '#7a4a10', nose: 1.2 }, cape: { col: '#5a1f6a', trim: GOLD, len: .5, flare: 1.15 },
    body: k => { loft(k, [[.92, .28, .205], [.98, .29, .215], [1.12, .14, .125]], 12, [GOLD, '*#e0a030']); disc(k, 0, .9, .23, .05, .06, '!2.2#5affd8', 0, 6); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) orb(k, .026, s * (.08 + i * .07), .93 + i * .03, .215 - i * .03, '!1.6#ff5a6a', [1, 1, .7], 5, 3); },
    head: k => { loft(k, [[-.42, .01, .01, .16], [-.32, .05, .045, .13], [-.22, .11, .09, .09], [-.17, .165, .15, .05]], 8, '#1c1210'); for (const s of [-1, 1]) { pipe(k, [[0, -.085, .24], [s * .09, -.1, .235], [s * .16, -.05, .2]], [.022, .024, .003], '#1c1210', 5); orb(k, .03, s * .235, -.1, 0, GOLD, [1, 1, 1], 5, 3); } loft(k, [[.07, .25, .245], [.13, .3, .295, -.01], [.2, .305, .3, -.02]], 12, ['#f7f1e0', '#e8dcc0'], { pleat: .04 }); loft(k, [[.2, .3, .295, -.02], [.29, .3, .29, -.03], [.39, .2, .19, -.04], [.44, .05, .05, -.04], [.52, 0, 0, -.04]], 12, ['#f7f1e0', '#f7f1e0', '#e8dcc0', GOLD], { pleat: .05 }); disc(k, 0, .19, .305, .05, .06, GOLD, 0, 8, -.1); disc(k, 0, .19, .315, .033, .042, '!2.2#ff4a60', 0, 6, -.1); plume(k, [[0, .24, .28], [0, .46, .3], [0, .62, .2], [0, .66, .06]], [.03, .07, .08, .01], '#35c0b8'); },
  });
  k.part(M.BOB, .62, 1.0, .25, () => { loft(k, [[.92, .055, .055, .3, .6], [.95, .02, .02, .3, .6], [.98, .1, .1, .3, .6], [1.04, .11, .11, .3, .6], [1.08, .04, .04, .3, .6], [1.13, 0, 0, .3, .6]], 8, GOLD); pipe(k, [[.69, 1.02, .3], [.8, 1.05, .3], [.87, 1.11, .3]], [.04, .025, .02], GOLD, 5); pipe(k, [[.87, 1.12, .3], [.84, 1.26, .3], [.92, 1.4, .3], [.85, 1.56, .3]], [.012, .05, .06, .003], '!2#5affd8', 5); }, .05);
  for (let i = 0; i < 5; i++) { const a = i * 1.257, x = Math.sin(a) * .8, z = Math.cos(a) * .8; k.part(M.ORBIT, 0, 1.0, 0, () => ink(k, '!1.5#ffc93c', c => k.push(x, 1.0 + (i % 2) * .3, z, a, 1, PI / 2).cyl(.055, .055, .02, 8, 0, 0, 0, c).pop()), .8, i * .001); } k.pop();
};
CM.h_morrigan = k => {
  const D = '#1f1a2b', V = '!2.4#b04aff', F = '#2c2440'; hum(k, {
    fem: true, sk: '#e9d3d6', top: D, low: D, sleeve: F, fore: F, wide: { col: D, trim: '#5b2f91' }, belt: '*#6a4a9a', buckle: V, legAmp: .4, boots: D, ampR: .1, robe: { col: D, trim: '#4a2f78', flare: .46, pleat: .1, trimH: .05 }, pauldron: { col: '*#4a3f66', trim: '#5b2f91', r: .11 }, face: { sk: '#e9d3d6', brow: '#17121f', eye: '#b04aff', angry: true, blush: false },
    body: k => { loft(k, [[.7, .16, .138], [.86, .185, .165, .015], [.96, .2, .17, .018]], 10, ['*#6a4a9a', '#33284d']); crystal(k, 0, .9, .2, .035, .11, V); for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const a = PI + (i / 8 - .5) * 4.4, R = .19 + r * .02; leaf(k, [Math.sin(a) * R, 1.06 - r * .05, Math.cos(a) * R * .75], [Math.sin(a) * (R + .15), 1.2 - r * .22, Math.cos(a) * (R + .13)], [Math.cos(a) * .05, 0, -Math.sin(a) * .05], r ? '#2c2440' : '#4a3a70'); } },
    head: k => { shell(k, '#17121f', { f: .15, s: -.18, b: -.22, inf: 1.09 }); mane(k, '#17121f', -.78, 1.15, 9); for (const s of [-1, 1]) pipe(k, [[s * .1, .22, .12], [s * .21, .05, .13], [s * .24, -.2, .11], [s * .2, -.48, .14]], [.04, .045, .05, .004], '#2a2138', 6); loft(k, [[.13, .245, .24, -.01], [.175, .25, .245, -.01]], 12, '*#5b4a86'); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 4.4, h = [.12, .14, .2, .22, .38, .22, .2, .14, .12][i]; ink(k, '*#4a3f66', c => k.cone(.036, h, 4, Math.sin(a) * .24, .16, Math.cos(a) * .235 - .01, c, { rx: Math.cos(a) * .25, rz: -Math.sin(a) * .25 })); } crystal(k, 0, .2, .262, .03, .1, V, { seg: 4 }); for (const s of [-1, 1]) disc(k, s * .1, -.06, faceZ(.1, -.06) + .006, .008, .035, '#7a3fc0', s * .4, 5); },
  });
  for (const s of [-1, 1]) wing(k, s, { sp: 1.05, y: .98, cols: ['#4a3a70', '#2c2440', '#1a1526'], bone: '#33284d', spd: 1.5, n: 10 });
  hold(k, -.31, .17, 1.4, '#2c2440', k => { for (const s of [-1, 1]) pipe(k, [[0, -.05, 0], [s * .13, .05, 0], [s * .15, .2, 0], [s * .05, .33, 0]], [.025, .03, .022, .003], '*#6a4a9a', 5); orb(k, .085, 0, .13, 0, V, [1, 1, 1], 8, 5); for (const s of [-1, 1]) leaf(k, [s * .02, -.08, 0], [s * .12, -.3, 0], [.03, 0, 0], F); });
  for (let i = 0; i < 4; i++) { const a = i * 1.571, R = .85, y = 1.0 + (i % 2) * .45; k.part(M.ORBIT, 0, y, 0, () => { k.push(Math.sin(a) * R, y, Math.cos(a) * R, a + PI / 2, .62); pipe(k, [[0, 0, -.3], [0, .02, -.1], [0, .05, .1], [0, .1, .2], [0, .08, .32]], [[.07, .01], .06, .065, .05, .003], ['#14101c', '#14101c', '#14101c', '*#8f86b0'], 5); for (const s of [-1, 1]) { k.sheet([[s * .04, .08, .1], [s * .3, .24, .04], [s * .52, .2, -.14], [s * .26, .1, -.16], [s * .04, .04, -.1]], '#2c2440'); disc(k, s * .045, .12, .2, .014, .014, V, s * 1.1, 5); } k.pop(); }, 1.3, i * .001); }
};
CM.h_tyrael = k => {
  const G = '*#ffc93f', L = '!2.6#fff0b0'; hum(k, {
    w: 1.26, sh: 1.12, hc: 1.45, top: G, low: WHITE, sleeve: G, fore: G, brace: '*#fff1c4', glove: G, pants: '*#d99a2c', boots: G, cuff: WHITE, sole: '#8a5a1c', knee: '*#fff1c4', belt: WHITE, buckle: L, face: false, skirt: { col: WHITE, trim: G, len: .32 }, pauldron: { col: G, trim: '*#fff1c4', r: .21, two: true, spike: L }, cape: { col: '#fbf4dc', trim: G, len: 1.06, flare: 1.05 },
    body: k => { plate(k, 1.12, G, '*#fff1c4', 1.26); tasset(k, G, '*#fff1c4', 1.26); bx(k, .17, .58, .02, 0, .2, .275, '#fbf4dc', { rx: -.04 }); star(k, 0, .4, .29, .06, G, 4, .35); star(k, 0, .94, .27, .12, L, 8, .42); for (const s of [-1, 1]) leaf(k, [s * .1, .98, .25], [s * .26, 1.1, .2], [0, .035, 0], '*#fff1c4'); },
    head: k => { shell(k, '#120d08', { f: .02, s: -.2, b: -.2, inf: .98 }); loft(k, [[-.24, .07, .06, .04], [-.1, .19, .17, .01], [.05, .2, .18, 0]], 10, '!2.2#fff3c8'); shell(k, ['*#fff1c4', G, G, G, G], { f: .12, s: -.26, b: -.34, inf: 1.24, co: .5, peak: .06 }); pipe(k, [[0, .1, .26], [0, .26, .25], [0, .38, .06], [0, .3, -.2]], [.02, .035, .045, .01], '*#fff1c4', 5); star(k, 0, .18, .27, .055, L, 4, .4); for (const s of [-1, 1]) { ink(k, G, c => k.sheet([[s * .2, -.24, .16], [s * .27, 0, .13], [s * .24, .1, .1], [s * .26, -.26, -.05]], c)); for (let i = 0; i < 3; i++) leaf(k, [s * .27, .02 + i * .05, -.02], [s * (.44 - i * .05), .26 + i * .12, -.14], [0, .02, .045], '*#fff1c4'); } },
    R: k => { k.push(0, 0, 0, 0, 1, .72); sword(k, { l: 1.32, w: .2, b: '!2.3#fff2b8', g: G, gem: L, h: WHITE }); pipe(k, [[0, .12, 0], [0, .9, 0]], [[.03, .035], [.024, .02]], '!3#ffffff', 4); for (const s of [-1, 1]) leaf(k, [0, .1, s * .1], [0, .34, s * .34], [0, .045, 0], G); star(k, .035, .11, 0, .08, L, 4, .4, PI / 2); star(k, -.035, .11, 0, .08, L, 4, .4, PI / 2); k.pop(); },
  });
  for (const s of [-1, 1]) k.part(s > 0 ? M.WING_L : M.WING_R, s * .1, 1.02, -.2, () => { for (let i = 0; i < 9; i++) { const a = 2.5 - i * .235, l = [1.05, 1.3, 1.4, 1.35, 1.2, 1.05, .9, .75, .6][i], p = (t, b) => [s * (.1 + Math.sin(a + b) * l * t), 1.02 - Math.cos(a + b) * l * t, -.2 - .16 * t]; pipe(k, [p(0, 0), p(.35, .1), p(.7, .06), p(1, -.1)], [[.03, .02], [.055, .02], [.045, .018], .002], [i % 2 ? '!2.1#ffe9a0' : '!2.5#fff6d0', '!1.8#ffdf80', '!1.5#ffcf5a'], 4); } }, .9);
  k.part(M.SPIN_Z, 0, 1.47, -.3, () => { halo(k, 1.47, -.3, .4, '!2#ffe48a', PI / 2); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, q = i % 2 ? .52 : .6; leaf(k, [Math.sin(a) * .42, 1.47 + Math.cos(a) * .42, -.3], [Math.sin(a) * q, 1.47 + Math.cos(a) * q, -.3], [Math.cos(a) * .035, -Math.sin(a) * .035, 0], '!2.2#ffe9a0', .2); } }, .25);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + .5; k.part(M.ORBIT, 0, .9, 0, () => { k.push(Math.sin(a) * .85, .9, Math.cos(a) * .85, a); pipe(k, [[0, -.2, 0], [0, .05, 0], [0, .22, 0]], [0, .05, 0], '!2.4#fff0b0', 4, { flat: true }); k.pop(); }, .8, i * .001); }
};
CM.h_chronos = k => {
  const B = '#24459c', DB = '#152a66', A = '!2.4#7fd8ff'; hum(k, {
    w: 1.1, sh: 1.08, hc: 1.41, top: B, low: DB, sleeve: B, wide: { col: B, trim: GOLD }, belt: GOLD, buckle: A, legAmp: .4, boots: DLEA, ampR: .1, robe: { col: B, trim: GOLD, flare: .43, trimH: .09, panel: { w: .15, col: DB, trim: GOLD }, on: (k, z) => { const y = .3; k.push(0, y, z(y, .03), 0, 1, -.35); disc(k, 0, 0, 0, .085, .085, GOLD, 0, 10); disc(k, 0, 0, .006, .066, .066, '!1.6#dff2ff', 0, 10); bx(k, .012, .055, .01, 0, 0, .008, '#1a1a2a'); bx(k, .04, .012, .01, .018, 0, .008, '#1a1a2a'); k.pop(); for (let i = 0; i < 9; i++) { const a = (i - 4) * .5; if (i !== 4) star(k, Math.sin(a) * z(.3 + (i % 2) * .1, .0) * 1.02, .3 + (i % 2) * .1, Math.cos(a) * z(.3 + (i % 2) * .1, 0) * 1.0, .035, '#f0d27a', 4, .4, a); } for (const y of [.14, .46]) star(k, 0, y, z(y, .03), .05, '#f0d27a', 4, .4); } }, collar: GOLD, pauldron: { col: GOLD, trim: DB, r: .17, two: true }, cape: { col: DB, trim: GOLD, len: 1.02, flare: 1.1 }, face: { brow: '#f4f6fb', eye: '#4ab8ff', nose: 1.3 },
    body: k => { loft(k, [[.94, .285, .21], [1.0, .295, .22], [1.13, .15, .13]], 12, [GOLD, DB]); },
    head: k => { beard(k, '#f4f6fb', .42, 1.05); shell(k, '#f4f6fb', { f: .14, s: -.16, b: -.26, inf: 1.1, jag: .02 }); mane(k, '#e6eaf4', -.5, 1.1); loft(k, [[.09, .247, .243], [.17, .25, .245], [.17, .23, .225]], 12, GOLD); for (let i = 0; i < 5; i++) { const a = (i - 2) * .5; leaf(k, [Math.sin(a) * .247, .16, Math.cos(a) * .243], [Math.sin(a) * .28, .36 - Math.abs(i - 2) * .05, Math.cos(a) * .27], [Math.cos(a) * .035, 0, -Math.sin(a) * .035], GOLD, .3); } disc(k, 0, .135, .255, .03, .036, A, 0, 6); },
  });
  const gear = (R, n, z, y, c, x = 0, w = .05) => { ink(k, c, q => { k.push(x, y, z, 0, 1, PI / 2); k.torus(R, w, 0, 0, 0, q, { seg: n * 2, tube: 4 }); k.pop(); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; k.push(x, y, z, 0, 1, 0, -a); k.box(w * 1.5, w * 2, w * 1.1, 0, R + w * .4, 0, q, { top: [.6, 1] }); k.pop(); } for (let i = 0; i < 4; i++) { const a = i / 4 * PI + .4; k.beam([x + Math.sin(a) * R, y + Math.cos(a) * R, z], [x - Math.sin(a) * R, y - Math.cos(a) * R, z], w * .5, q); } }); };
  k.part(M.SPIN_Z, 0, 1.47, -.34, () => gear(.5, 14, -.34, 1.47, GOLD), .3); k.part(M.SPIN_Z, .52, 1.95, -.37, () => gear(.17, 8, -.37, 1.95, '*#e8a066', .52, .035), -.8); k.part(M.SPIN_Z, -.5, 2.0, -.37, () => gear(.14, 7, -.37, 2.0, '*#c9d3e0', -.5, .032), -1);
  k.part(M.STATIC, 0, 0, 0, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; k.push(0, 1.47, -.3, 0, 1, 0, -a); bx(k, i % 3 ? .02 : .035, i % 3 ? .06 : .1, .015, 0, .36, 0, A); k.pop(); } }); k.part(M.SPIN_Z, 0, 1.47, -.29, () => leaf(k, [0, 1.47, -.29], [0, 1.9, -.29], [.03, 0, 0], A, .3), -1.2); k.part(M.SPIN_Z, 0, 1.47, -.285, () => leaf(k, [0, 1.47, -.285], [.3, 1.55, -.285], [.0, .035, 0], A, .3), -.15);
  hold(k, HR[0] - .02, HR[2], 1.38, '*#d8a03a', k => { for (const y of [0, .36]) loft(k, [[y, .13, .13], [y + .04, .13, .13], [y + .04, .05, .05]], 8, GOLD); for (const a of [0, 2.09, 4.19]) k.beam([Math.sin(a) * .11, .04, Math.cos(a) * .11], [Math.sin(a) * .11, .36, Math.cos(a) * .11], .018, '#f0b93c'); loft(k, [[.04, .08, .08], [.1, .085, .085], [.2, .015, .015], [.3, .085, .085], [.36, .08, .08]], 8, ['!2.2#ffd46a', '!2.2#ffd46a', '!1.4#cfeeff', '!1.4#cfeeff']); star(k, 0, .5, 0, .08, A, 4, .35); });
  for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.sin(a) * .8, z = Math.cos(a) * .8; k.part(M.ORBIT, 0, .75, 0, () => { k.push(x, .75, z, a); bx(k, .035, .16, .015, 0, -.08, 0, A); if (i % 2) bx(k, .035, .16, .015, .06, -.08, 0, A); else for (const s of [-1, 1]) bx(k, .022, .17, .015, .07, -.085, 0, A, { rz: s * .4 }); k.pop(); }, .5, i * .001); }
};
CM.h_astraea = k => {
  const N = '#2a1f6e', N2 = '#4a2f9e', ST = '!3#fff4d0', P = '!2.2#ff9af0', C = '!2.2#8fe8ff'; hum(k, {
    fem: true, sk: '!1.18#d9c4ff', top: N2, low: N, legs: false, sleeve: '!1.2#6a4ad0', fore: '!1.2#6a4ad0', wide: { col: N2, trim: P }, belt: GOLD, buckle: ST, collar: GOLD, pauldron: { col: GOLD, trim: '#7a5ae0', r: .12, spike: ST }, face: { sk: '!1.18#d9c4ff', brow: '!1.6#fff0c0', eye: '!1.8#6ae0ff', blush: false }, cape: { col: '#3a2690', trim: P, len: 1.0, flare: 1.35 },
    body: k => { loft(k, [[.7, .16, .138], [.86, .187, .167, .015], [.97, .202, .172, .018]], 10, [GOLD, '#6a4ad0']); star(k, 0, .9, .2, .07, ST, 8, .35); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) leaf(k, [s * .1, 1.05, -.08 - i * .01], [s * (.2 + i * .1), 1.62 - i * .13, -.24], [s * .05, .03, 0], i % 2 ? '!1.5#a07aff' : GOLD); },
    head: k => { shell(k, '!1.4#c7a8ff', { f: .14, s: -.16, b: -.22, inf: 1.1 }); for (const [x, z] of [[-.15, -.12], [0, -.2], [.15, -.12]]) pipe(k, [[x * .8, .1, z + .02], [x * 1.4, -.2, z - .08], [x * 1.9, -.55, z - .02 - .12], [x * 2.4, -.9, z - .16], [x * 2.2, -1.2, z - .3]], [.1, .11, .09, .06, .003], ['!1.4#c7a8ff', '!1.5#a88aff', '!1.6#8f9aff', '!1.9#8fe8ff'], 6); for (const s of [-1, 1]) pipe(k, [[s * .1, .21, .13], [s * .21, .05, .13], [s * .24, -.18, .12], [s * .2, -.44, .15]], [.045, .05, .045, .004], '!1.5#dcc4ff', 6); loft(k, [[.13, .246, .24, -.01], [.17, .25, .245, -.01]], 12, GOLD); for (let i = 0; i < 7; i++) { const a = (i - 3) * .55, h = [.1, .16, .2, .32, .2, .16, .1][i], x = Math.sin(a), z = Math.cos(a); pipe(k, [[x * .245, .16, z * .24 - .01], [x * .28, .16 + h, z * .27 - .01]], [.028, .004], GOLD, 4); star(k, x * .285, .2 + h, z * .275 - .01, i === 3 ? .08 : .045, ST, i === 3 ? 8 : 4, .35, a); } disc(k, 0, .145, .252, .026, .032, C, 0, 6); },
  });
  k.part(M.ROBE, 0, .7, 0, () => { loft(k, [[-.02, .12, .12, -.22], [.1, .34, .32, -.1], [.24, .4, .38, -.04], [.42, .3, .27, 0], [.58, .19, .165], [.72, .155, .135]], 16, ['!2#ff9af0', '!1.5#a05ae8', '#5a34b8', '#3a2690', N], { pleat: .09, pleatY: .57 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .1 + (i * .37 % 1) * .46, r = mix(.4, .185, Math.max(0, (y - .24) / .36)) * (y < .24 ? 1.02 : 1.08); star(k, Math.sin(a) * r, y, Math.cos(a) * r * .95 - (y < .24 ? .05 : .01), .018 + (i % 3) * .01, [ST, C, P][i % 3], 4, .35, a, .012); } });
  const ring = (R, y, tilt, sp, col, planets) => k.part(M.SPIN_Y, 0, y, 0, () => { k.push(0, y, 0, 0, 1, tilt); ink(k, col, c => { k.torus(R, .012, 0, 0, 0, c, { seg: 28, tube: 3 }); }); grid(k, [Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * PI; return [Math.sin(a) * R * 1.07, 0, Math.cos(a) * R * 1.07]; }), Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * PI; return [Math.sin(a) * R * 1.14, .003, Math.cos(a) * R * 1.14]; })], col, { two: true }); for (const [a, r, c, rg] of planets) { orb(k, r, Math.sin(a) * R, 0, Math.cos(a) * R, c, [1, 1, 1], 8, 6); if (rg) ink(k, rg, q => k.torus(r * 1.6, r * .16, Math.sin(a) * R, 0, Math.cos(a) * R, q, { seg: 12, tube: 3, rx: .4 })); } k.pop(); }, sp);
  ring(.72, .78, .32, .5, '!1.7#b48aff', [[0, .085, '!1.35#ff8a5a'], [2.4, .06, '!1.5#5ad0ff'], [4.2, .1, '!1.3#e8c07a', '!1.8#fff0c0']]); ring(.92, .84, -.28, -.32, '!1.6#6ac8ff', [[1.2, .07, '!1.4#7affb0'], [3.9, .09, '!1.4#ff6ad0', '!1.8#ffd0f8']]);
  k.part(M.SPIN_Z, 0, 1.42, -.36, () => { star(k, 0, 1.42, -.36, .74, '!1.5#ffd98a', 8, .42, 0, .015); star(k, 0, 1.42, -.352, .56, '!1.9#c79aff', 8, .5, 0, .015); halo(k, 1.42, -.35, .56, '!2.4#fff4d0', PI / 2); }, .12);
  for (const s of [-1, 1]) k.part(M.BOB, s * .44, .74, .3, () => { crystal(k, s * .44, .74, .3, .06, .2, s > 0 ? C : P, { seg: 4 }); }, .05, s);
};

// ══════════ Bewohner ══════════
const HAIRM = ['#5a3820', '#2e1e14', '#a8642c', '#d8a84a', '#7a4a28'], CL = '~#ffffff', CL2 = '~#dcdcdc', CL3 = '~#a9a9ad';
const straw = (k, w = .4) => { k.push(0, .1, -.015, 0, 1, -.08); loft(k, [[-.012, w, w], [.012, w, w], [.045, .25, .25], [.075, .235, .235], [.16, .2, .2], [.2, 0, 0]], 9, ['#c79a48', '#e6c06a', '#b8443a', '#e6c06a', '#f0d080']); k.pop(); };
const tool = fn => k => { k.push(0, 0, 0, 0, 1, .85); fn(k); k.pop(); };
function vil(k, o) {
  const { fem, hair = '#5a3820' } = o, H = o.head;
  hum(k, { seg: 8, top: CL, low: CL2, sleeve: CL, fore: o.bare === false ? CL : SKIN, pants: fem ? '#e9dcc4' : CL3, boots: LEA, cuff: DLEA, belt: DLEA, collar: fem ? WHITE : CL2, sk: o.sk, ...o, skirt: fem ? { col: CL2, trim: CL, len: .5, flare: 1.95, seg: 8, pleat: .07 } : { col: CL, trim: CL2, len: .2, seg: 8 }, legAmp: fem ? .7 : 1, face: { seg: 8, sk: o.sk, brow: hair, blush: true, ...o.face },
    head: k => { shell(k, hair, fem ? { f: .14, s: -.12, b: -.2, inf: 1.09, jag: .015 } : { f: .14, s: -.02, b: -.14, inf: 1.08, jag: .025 }); H && H(k, hair); } });
}
const apron = (k, col, fem) => { k.push(0, 0, 0); bx(k, .24, .24, .015, 0, .7, fem ? .17 : .2, col, { top: [.75, 1], rx: .0 }); ink(k, col, c => { const z = fem ? .305 : .245, x = fem ? .17 : .15, y = fem ? .28 : .46; k.quad([-x, y, z], [x, y, z], [.13, .7, .19], [-.13, .7, .19], c); }); k.pop(); };
CM.v_m_idle = k => vil(k, { hair: HAIRM[0], body: k => { for (const s of [-1, 1]) ink(k, LEA, c => k.quad([s > 0 ? .07 : -.2, .72, .185], [s > 0 ? .2 : -.07, .72, .185], [s > 0 ? .19 : -.1, 1.04, .165], [s > 0 ? .1 : -.19, 1.04, .165], c)); }, head: (k, h) => { shell(k, LEA, { f: .15, s: .1, b: .04, inf: 1.16, rows: 2, seg: 8 }); leaf(k, [.23, .14, 0], [.3, .36, -.16], [0, .02, .03], '#e8e2cc'); } });
CM.v_m_chop = k => vil(k, { hair: HAIRM[2], w: 1.06, body: k => { for (const s of [-1, 1]) ink(k, DLEA, c => k.beam([s * .1, .7, .19], [s * .13, 1.04, .165], .045, c, .015)); }, head: (k, h) => { beard(k, h, .02); shell(k, '#b03a30', { f: .13, s: .03, b: -.04, inf: 1.15, rows: 2, seg: 8, tall: 1.12 }); orb(k, .05, 0, .345, -.01, '#e9e2d0', [1, .8, 1], 5, 3); }, R: tool(k => axe(k, { l: .62, s: 1.15 })) });
CM.v_m_mine = k => vil(k, { hair: HAIRM[1], body: k => { strap(k, 1, LEA); }, head: (k, h) => { beard(k, h, -.03, .96); shell(k, ['*#d8a03a', '*#e8b84a'], { f: .11, s: .06, b: .02, inf: 1.18, rows: 2, seg: 8 }); pipe(k, [[0, .15, .24], [0, .16, .31]], [.055, .065], IRON, 6); disc(k, 0, .16, .315, .05, .05, '!2.2#ffc040', 0, 6); }, R: tool(pick) });
CM.v_m_farm = k => vil(k, { hair: HAIRM[3], body: k => { loft(k, [[1.02, .2, .16], [1.09, .14, .125]], 8, '#c8452f'); leaf(k, [0, 1.05, .16], [.02, .9, .2], [.05, 0, 0], '#c8452f'); }, head: k => { straw(k); pipe(k, [[.02, -.13, .24], [.12, -.12, .33]], [.008, .006], '#e6c06a', 3); }, R: k => { k.push(0, .05, 0, 0, 1, .6); hoe(k); k.pop(); } });
CM.v_m_build = k => vil(k, { hair: HAIRM[4], w: 1.04, body: k => { apron(k, LEA); for (const x of [-.09, .02]) bx(k, .025, .13, .02, x, .74, .215, x < 0 ? STEEL : '#e8b53a'); }, head: (k, h) => { pipe(k, [[-.13, -.12, .19], [0, -.085, .25], [.13, -.12, .19]], [.004, .035, .004], h, 5); shell(k, ['*#8d99ab', '*#a9b4c4'], { f: .11, s: .02, b: -.05, inf: 1.17, rows: 2, seg: 8 }); pipe(k, [[0, .12, .25], [0, .28, .1], [0, .27, -.13], [0, .1, -.25]], [.02, .025, .025, .02], '*#7f8da2', 4); }, R: tool(k => hammer(k, { l: .48, w: .13, d: .27 })) });
CM.v_f_idle = k => vil(k, { fem: true, hair: HAIRM[0], body: k => apron(k, WHITE, true), head: (k, h) => { orb(k, .11, 0, .17, -.21, h, [1, 1, .9]); for (const s of [-1, 1]) pipe(k, [[s * .19, .05, .1], [s * .215, -.1, .11], [s * .18, -.2, .13]], [.035, .035, .004], h, 5); }, L: k => { k.push(.03, -.12, .02); loft(k, [[-.1, .09, .12], [.02, .12, .16], [.02, .1, .14], [-.01, 0, 0]], 7, ['#b98a4a', '#8a5c34', '#d9534a']); ink(k, '#8a5c34', c => k.torus(.12, .012, 0, .02, 0, c, { rz: PI / 2, seg: 6, tube: 3, arc: PI, rx: PI / 2 })); k.pop(); } });
CM.v_f_chop = k => vil(k, { fem: true, hair: HAIRM[2], body: k => loft(k, [[.7, .155, .133], [.86, .186, .163, .014]], 8, LEA), head: (k, h) => { shell(k, '#d9a23a', { f: .16, s: 0, b: -.12, inf: 1.13, rows: 2, seg: 8 }); braid(k, [[0, -.12, -.21], [.1, -.26, -.24], [.17, -.4, -.1], [.18, -.52, .06]], .055, h, '#d9a23a'); }, R: tool(k => axe(k, { l: .58 })) });
CM.v_f_mine = k => vil(k, { fem: true, hair: HAIRM[1], body: k => strap(k, 1, LEA, .82, -.015), head: (k, h) => { orb(k, .1, 0, .02, -.24, h, [1, 1, .9]); shell(k, ['*#d8a03a', '*#e8b84a'], { f: .13, s: .07, b: .02, inf: 1.18, rows: 2, seg: 8 }); pipe(k, [[0, .16, .24], [0, .17, .31]], [.055, .065], IRON, 6); disc(k, 0, .17, .315, .05, .05, '!2.2#ffc040', 0, 6); }, R: tool(pick) });
CM.v_f_farm = k => vil(k, { fem: true, hair: HAIRM[3], body: k => apron(k, '#7fae58', true), head: (k, h) => { straw(k, .41); for (const s of [-1, 1]) braid(k, [[s * .2, -.1, .06], [s * .23, -.22, .1], [s * .21, -.34, .13], [s * .2, -.44, .14]], .045, h, '#c8452f'); }, R: k => { k.push(0, .05, 0, 0, 1, .6); hoe(k); k.pop(); } });
CM.v_f_build = k => vil(k, { fem: true, hair: HAIRM[4], body: k => apron(k, LEA, true), head: (k, h) => { shell(k, '#c8452f', { f: .15, s: .04, b: -.1, inf: 1.13, rows: 2, seg: 8 }); for (const s of [-1, 1]) leaf(k, [0, -.02, -.24], [s * .1, -.2, -.32], [.035, .02, 0], '#c8452f'); pipe(k, [[0, .02, -.22], [0, -.1, -.32], [0, -.3, -.28]], [.06, .07, .004], h, 6); }, R: tool(k => hammer(k, { l: .46, w: .12, d: .25 })) });
CM.v_child = k => { k.push(0, 0, 0, 0, .7); vil(k, { hair: HAIRM[2], hs: 1.28, hc: 1.42, sh: 1.0, hip: .5, bare: true, face: { eye: '#3a7a4a', nose: .7 }, head: (k, h) => { for (const [x, z, t, u] of [[.09, .14, -.05, .19], [-.02, .15, -.05, .21], [0, -.06, .03, .33]]) pipe(k, [[x, .22, z], [x + t, u + .06, z + .08], [x + t * 2.2, u - .03, z + .13]], [.07, .055, .004], h, 5); }, R: tool(k => { pipe(k, [[0, -.08, 0], [0, .5, 0], [0, .58, 0]], [[.02, .03], [.018, .04], 0], '#c9975a', 4, { flat: true }); bx(k, .03, .03, .2, 0, .07, 0, WOOD); }) }); k.pop(); };
CM.v_noble = k => vil(k, { hair: HAIRM[1], bare: false, fat: .04, pants: WHITE, boots: '#2c2430', cuff: GOLD, belt: GOLD, buckle: '!1.5#ff5a5a', cuffs: WHITE, cape: { col: CL2, trim: GOLD, len: .82, n: 7 }, body: k => { loft(k, [[1.04, .2, .17], [1.09, .21, .19], [1.13, .1, .1]], 10, WHITE, { pleat: .12 }); for (let i = 0; i < 3; i++) disc(k, 0, .8 + i * .08, .235 - i * .003, .02, .02, GOLD, 0, 5); }, head: (k, h) => { pipe(k, [[-.15, -.07, .2], [-.06, -.1, .25], [0, -.085, .255], [.06, -.1, .25], [.15, -.07, .2]], [.003, .022, .02, .022, .003], h, 4); loft(k, [[-.3, 0, 0, .11], [-.2, .05, .04, .13]], 6, h); loft(k, [[.1, .37, .34], [.12, .37, .34], [.15, .245, .24], [.3, .2, .2, -.02], [.33, 0, 0, -.02]], 9, ['~#c8c8c8', CL, GOLD, CL, CL]); plume(k, [[.2, .17, .08], [.29, .34, -.05], [.27, .38, -.25], [.22, .28, -.4]], [.03, .08, .08, .01], '#ffffff'); }, R: k => { pipe(k, [[.0, -.58, .02], [0, .06, .02]], [.016, .02], '#3a2417', 5); orb(k, .045, 0, .09, .02, GOLD); } });

// ══════════ Sonstige ══════════
CM.n_merchant = k => hum(k, {
  top: '#2f8f7f', low: '#2f8f7f', sleeve: '#f0e4c8', fore: '#f0e4c8', cuffs: '#d9a23a', pants: '#8a5a3a', boots: DLEA, belt: '#c8452f', fat: .055, skirt: { col: '#2f8f7f', trim: GOLD, len: .32 }, sk: '#dba377', face: { sk: '#dba377', brow: '#6b6258', nose: 1.5 },
  body: k => {
    for (const s of [-1, 1]) ink(k, DLEA, c => k.beam([s * .14, .74, .2], [s * .16, 1.08, .1], .05, c, .02)); loft(k, [[.98, .27, .21], [1.03, .28, .22], [1.12, .14, .12]], 9, [GOLD, '#c8452f']);
    k.push(0, .58, -.42); ink(k, '#8f5a30', c => k.box(.62, .72, .42, 0, 0, 0, c, { bevel: .09, top: [.9, .9] })); ink(k, '#a86c3c', c => k.box(.56, .16, .46, 0, .6, .01, c, { bevel: .05 })); for (const s of [-1, 1]) { ink(k, DLEA, c => k.box(.05, .66, .46, s * .16, .03, 0, c)); bx(k, .07, .06, .02, s * .16, .42, -.235, GOLD); } ink(k, '#7a4a28', c => k.box(.34, .26, .1, 0, .08, -.24, c, { bevel: .03 }));
    for (const [r, y, z, c, e] of [[.1, .87, 0, '#b8323a', '#f0d890'], [.075, .86, .16, '#3a62b8', '#e8e0c8'], [.075, .85, -.15, '#d9a23a', '#8a3a7a']]) { k.push(-.42, y, z, 0, 1, 0, -PI / 2); ink(k, c, q => k.cyl(r, r, .84, 8, 0, 0, 0, q, { smooth: true })); for (const t of [.1, .7]) ink(k, e, q => k.cyl(r * 1.04, r * 1.04, .05, 8, 0, t, 0, q, { open: true })); k.pop(); }
    pipe(k, [[.34, .3, 0], [.42, .34, 0], [.46, .3, 0]], [.015, .015, .015], IRON, 4); ink(k, IRON, c => { k.cyl(.06, .07, .03, 6, .46, .05, 0, c); k.cone(.08, .08, 6, .46, .22, 0, c); }); ink(k, '!2#ffc050', c => k.cyl(.05, .055, .14, 6, .46, .08, 0, c, { open: true })); k.anchor('light', .46, .15, 0); orb(k, .09, -.37, .2, .05, '*#c9763a', [.8, 1, 1]); ink(k, '*#c9763a', c => k.torus(.07, .012, -.38, .3, .05, c, { rz: PI / 2, seg: 7, tube: 3 })); k.pop();
  },
  head: k => { beard(k, '#d8d2c6', .12); shell(k, '#d8d2c6', { f: .13, s: -.06, b: -.16, inf: 1.06 }); k.push(0, .09, -.02, 0, 1, -.08); loft(k, [[-.02, .4, .37], [.0, .41, .38], [.04, .26, .26], [.1, .25, .25], [.24, .19, .19, -.02], [.36, .08, .08, -.08], [.38, 0, 0, -.1]], 10, ['#7a3a2a', '#a8462f', GOLD, '#a8462f', '#a8462f', '#a8462f']); plume(k, [[-.22, .08, .06], [-.32, .28, -.05], [-.3, .4, -.2]], [.02, .07, .005], '#35c0b8'); k.pop(); },
  R: k => { pipe(k, [[.0, -.58, .05], [0, .1, .04], [0, .55, .03], [0, .68, .1], [0, .62, .19]], [.022, .026, .026, .024, .012], WOOD, 5); },
});
CM.n_bandit = k => hum(k, {
  top: '#5a2a2a', low: '#3a2c2a', sleeve: '#6a5a4a', fore: '#6a5a4a', brace: DLEA, glove: '#3a2c24', pants: '#3f3a38', boots: '#33261f', cuff: LEA, belt: DLEA, buckle: STEEL, skirt: { col: '#5a2a2a', trim: '#38191a', len: .25, pleat: .1 }, pauldron: { col: LEA, trim: IRON, r: .13, spike: IRON }, cape: { col: '#33292c', trim: '#282024', len: .7, torn: .07 }, sk: '#d8a07a', face: { ears: false, sk: '#d8a07a', brow: '#1d130d', angry: true, mouth: false, eye: '#6a4a1a' },
  body: k => { for (const s of [-1, 1]) strap(k, s, DLEA); disc(k, 0, .94, .215, .04, .04, IRON, 0, 6); orb(k, .07, .17, .58, .14, '#c9a060', [1, 1.1, .8]); },
  head: k => { loft(k, [[-.275, .12, .13, .04], [-.17, .205, .197, .032], [-.05, .235, .232, .014]], 9, '#8f2f2a'); leaf(k, [0, -.12, .25], [0, -.36, .23], [.12, 0, 0], '#8f2f2a', .15); shell(k, '#1d130d', { f: .13, s: -.02, b: -.1, inf: 1.05 }); shell(k, ['#4a3c3a', '#33292c', '#33292c', '#33292c'], { f: .14, s: -.2, b: -.3, inf: 1.2, co: .5, peak: .1 }); bx(k, .018, .13, .01, -.09, -.03, .238, '#b05a48', { rz: .2, ry: -.35 }); },
  R: k => { k.push(0, 0, 0, 0, 1, .9); pipe(k, [[0, -.09, 0], [0, .08, 0]], [.024, .024], DLEA, 5); bx(k, .05, .035, .2, 0, .08, 0, IRON); pipe(k, [[0, .1, 0], [0, .35, .02], [0, .6, .0], [0, .8, -.13]], [[.018, .05], [.016, .07], [.014, .075], 0], '*#b9c2ce', 4, { flat: true }); k.pop(); }, L: k => { k.push(0, 0, 0, 0, 1, 1.1); sword(k, { l: .32, w: .07, g: IRON }); k.pop(); },
});

// ══════════ Traggüter (Ursprung = zwischen den Händen) ══════════
CM.carry_wood = k => { const L = (x, y, z, r) => { k.push(x, y, z, 0, 1, 0, -PI / 2); k.cyl(r, r, .7, 7, 0, -.35, 0, '#7a4f2c'); k.cyl(r * .82, r * .82, .712, 7, 0, -.356, 0, '#e0b880'); k.pop(); }; L(0, .02, -.1, .085); L(.03, .02, .08, .09); L(-.02, .17, -.02, .085); L(.02, .15, .15, .07); L(0, .14, -.18, .065); for (const x of [-.18, .18]) k.torus(.2, .014, x, .08, -.01, '#d9c08a', { rz: PI / 2, seg: 9, tube: 3 }); };
CM.carry_stone = k => { k.box(.4, .24, .32, 0, -.06, 0, '#a2a8b0', { bevel: .04, ry: .1 }); k.box(.26, .17, .22, .05, .18, .02, '#b6bbc2', { bevel: .035, ry: .5 }); k.blob(.1, -.17, .23, .05, '#8b9199'); k.blob(.075, -.12, .24, -.1, '#b0b5bb'); };
CM.carry_sack = k => { loft(k, [[-.08, .13, .12], [-.03, .2, .17], [.1, .215, .185], [.24, .15, .13], [.29, .05, .05], [.36, .1, .09], [.33, .02, .02]], 9, '#cfae78', { pleat: .04, jit: .04 }); k.torus(.06, .016, 0, .29, 0, '#8a5c34', { seg: 8, tube: 4 }); k.push(.02, .1, .165, .15, 1, -.05); star(k, 0, 0, .012, .06, '#9a6a34', 5, .5); k.pop(); };
CM.carry_crate = k => { k.box(.44, .28, .34, 0, -.08, 0, '#a87444'); for (const s of [-1, 1]) { for (const z of [-1, 1]) k.box(.05, .31, .05, s * .21, -.095, z * .16, '#7c5129'); k.box(.46, .045, .02, 0, .15, s * .18, '#7c5129'); k.box(.46, .045, .02, 0, -.07, s * .18, '#7c5129'); k.box(.02, .045, .34, s * .225, .15, 0, '#7c5129'); } for (const [x, z, c] of [[-.12, .07, '#d9402f'], [.02, .08, '#e0502f'], [.14, .05, '#8fc040'], [-.07, -.07, '#e8902f'], [.08, -.07, '#d9402f']]) k.ball(.075, x, .215, z, c, [1, .95, 1], { seg: 6, rings: 4 }); };
CM.carry_wheat = k => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = Math.sqrt(i / 14), x = Math.sin(a) * r, z = Math.cos(a) * r, T = [x * .2, .4 + (1 - r) * .1, z * .16]; k.beam([x * .13, -.24, z * .1], [x * .06, .08, z * .05], .02, '#cfa548'); k.beam([x * .06, .08, z * .05], T, .018, '#d9b254'); pipe(k, [T, add(T, [x * .04, .07, z * .04]), add(T, [x * .1, .19, z * .1])], [.018, .034, .004], '#f2c94c', 4, { flat: true }); } k.torus(.075, .025, 0, .07, 0, '#b8443a', { seg: 9, tube: 4 }); };

// ══════════ Tiere ══════════
/** Vier Beine: [x, zv, zh, höhe, r oben, r unten] */
const legs4 = (k, x, zf, zb, h, r0, r1, c, hoof, o = {}) => { for (const [s, f] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const z = f > 0 ? zf : zb, t = f * s > 0 ? M.LEG_L : M.LEG_R; k.part(o.hop ? (f > 0 ? M.LEG_L : M.LEG_R) : t, s * x, h, z, () => { pipe(k, [[s * x, h * 1.12, z], [s * x, h * .5, z + (f > 0 ? .0 : -.1 * h)], [s * x, h * .12, z]], [r0, mix(r0, r1, .75), r1], c, 6); loft(k, [[0, 0, 0, z, s * x], [0, r1 * 1.25, r1 * 1.5, z + r1 * .3, s * x], [h * .14, r1 * 1.1, r1 * 1.1, z, s * x], [h * .16, 0, 0, z, s * x]], 6, hoof); }, .8); } };
const eyes = (k, x, y, z, r, yaw, c = '#17100c') => { for (const s of [-1, 1]) { disc(k, s * x, y, z, r, r * 1.15, c, s * yaw, 6); disc(k, s * (x + r * .1), y + r * .4, z + r * .3, r * .35, r * .35, '#ffffff', s * yaw, 4); } };
CM.a_sheep = k => {
  const W = '#f4efe2'; legs4(k, .13, .22, -.24, .34, .06, .045, '#4a3f3a', '#2a2320'); k.blob(.33, 0, .56, 0, W, [.95, .82, 1.3], .05, { seg: 9, rings: 6 }); for (const [x, y, z, r] of [[.17, .66, .22, .17], [-.17, .66, .2, .17], [.18, .66, -.2, .18], [-.18, .67, -.18, .17], [0, .76, .02, .19]]) k.blob(r, x, y, z, W, [1, .9, 1], .14, { seg: 6, rings: 4 });
  k.part(M.TAIL, 0, .62, -.42, () => k.blob(.08, 0, .6, -.45, W, [1, 1.3, 1], .15, { seg: 5, rings: 3 }), .8);
  k.part(M.HEAD, 0, .68, .34, () => { pipe(k, [[0, .82, .36], [0, .78, .5], [0, .68, .64], [0, .65, .69]], [[.09, .1], [.115, .13], [.08, .085], [.065, .06]], '#4a3f3a', 7, { cap: true, cap0: true }); k.blob(.14, 0, .86, .4, W, [1.05, .75, .9], .14, { seg: 7, rings: 4 }); for (const s of [-1, 1]) leaf(k, [s * .09, .77, .46], [s * .29, .7, .47], [0, .035, .02], '#5a4d47'); for (const s of [-1, 1]) { disc(k, s * .1, .785, .575, .026, .03, '#f2e6b8', s * .75, 6); disc(k, s * .102, .783, .582, .013, .02, '#120d0a', s * .75, 5); } });
};
CM.a_cow = k => {
  const C = '#9a5a34', W = '#f6f0e4', H = '#3a2c26'; legs4(k, .2, .42, -.46, .58, .1, .06, W, H); pipe(k, [[0, .94, -.66], [0, .94, -.5], [0, .86, 0], [0, .92, .44], [0, .98, .62]], [[.14, .16], [.26, .27], [.31, .31], [.26, .29], [.14, .17]], C, 9, { cap: true, cap0: true });
  for (const [x, y, z, a, b] of [[.29, .95, .18, 1.4, .13], [-.29, .88, -.2, -1.45, .15], [.25, .9, -.42, 1.7, .1], [-.27, .98, .3, -1.35, .1]]) k.ball(b, x * .93, y, z, W, [.28, 1, 1.25], { seg: 7, rings: 4 }); k.ball(.11, 0, .56, -.3, '#f0b4a4', [1, .7, 1.1], { seg: 7, rings: 4 }); for (const s of [-1, 1]) k.cone(.022, .07, 4, s * .05, .54, -.28, '#e59a8c', { rx: PI });
  k.part(M.TAIL, 0, 1.0, -.68, () => { pipe(k, [[0, 1.02, -.68], [0, .8, -.8], [0, .5, -.78]], [.03, .02, .015], C, 5); k.blob(.055, 0, .45, -.78, H, [.8, 1.5, .8], .15, { seg: 5, rings: 3 }); }, .7);
  k.part(M.HEAD, 0, 1.0, .58, () => { pipe(k, [[0, .96, .5], [0, 1.1, .72], [0, 1.16, .84]], [[.16, .2], [.14, .16], [.1, .1]], C, 8); pipe(k, [[0, 1.24, .74], [0, 1.18, .88], [0, 1.04, 1.06], [0, .98, 1.16]], [[.12, .1], [.155, .15], [.12, .11], [.125, .1]], [C, C, '#f0b4a4'], 8, { cap: true, cap0: true }); pipe(k, [[0, 1.33, .82], [0, 1.24, .99], [0, 1.13, 1.09]], [[.04, .02], [.06, .03], [.05, .025]], W, 6, { cap: true, cap0: true }); eyes(k, .143, 1.2, .935, .03, 1.15); for (const s of [-1, 1]) { disc(k, s * .05, 1.02, 1.215, .02, .015, '#7a3f38', s * .3, 5); leaf(k, [s * .13, 1.24, .78], [s * .36, 1.2, .72], [0, .05, .03], C); pipe(k, [[s * .09, 1.3, .78], [s * .2, 1.36, .78], [s * .24, 1.48, .82]], [.035, .028, .003], '#efe2c2', 5); } ink(k, LEA, c => k.torus(.18, .02, 0, 1.0, .64, c, { rx: .8, seg: 9, tube: 3 })); loft(k, [[.74, .065, .05, .8], [.84, .035, .03, .78], [.85, 0, 0, .78]], 6, GOLD); });
};
CM.a_chicken = k => {
  const W = '#fbf5ea', O = '#f0a030'; for (const s of [-1, 1]) k.part(s > 0 ? M.LEG_L : M.LEG_R, s * .055, .17, 0, () => { k.beam([s * .055, .02, 0], [s * .055, .18, 0], .02, O); for (const a of [-.5, 0, .5]) k.beam([s * .055, .012, 0], [s * .055 + a * .08, .012, .075], .018, O); });
  pipe(k, [[0, .36, -.2], [0, .28, -.1], [0, .26, .04], [0, .33, .14], [0, .44, .16]], [[.04, .05], [.12, .12], [.135, .13], [.095, .1], [.06, .06]], W, 8, { cap0: true });
  k.part(M.TAIL, 0, .34, -.14, () => { for (const [x, y] of [[0, .56], [-.05, .5], [.05, .5], [-.07, .42], [.07, .42]]) leaf(k, [x * .5, .32, -.14], [x * 1.3, y, -.32], [.03, .01, 0], x ? '#e8dcc4' : '#c98a4a'); }, .4);
  for (const s of [-1, 1]) { k.push(s * .125, .3, .03, 0, 1, 0, s * .12); leaf(k, [0, .04, .06], [0, -.02, -.17], [0, .07, 0], '#e4d6ba'); k.pop(); }
  k.part(M.HEAD, 0, .38, .14, () => { pipe(k, [[0, .42, .155], [0, .5, .17], [0, .56, .165]], [.065, .07, .03], W, 7, { cap: true }); pipe(k, [[0, .5, .22], [0, .485, .3]], [[.028, .024], .004], O, 4); for (const [y, z] of [[.58, .22], [.6, .17], [.58, .12]]) k.ball(.026, 0, y, z, '#dc3a2c', [.5, 1.2, 1], { seg: 5, rings: 3 }); k.ball(.022, 0, .45, .235, '#dc3a2c', [.6, 1.4, .8], { seg: 5, rings: 3 }); eyes(k, .062, .515, .2, .014, 1.2); });
};
CM.a_deer = k => {
  const C = '#b8743c', L = '#f0dcb8', D = '#5a3a22'; legs4(k, .11, .3, -.34, .58, .065, .03, C, D); pipe(k, [[0, .8, -.5], [0, .78, -.36], [0, .72, 0], [0, .76, .3], [0, .84, .42]], [[.09, .1], [.155, .17], [.165, .17], [.15, .18], [.09, .12]], C, 8, { cap0: true, cap: true }); pipe(k, [[0, .67, -.36], [0, .6, 0], [0, .64, .32]], [[.09, .08], [.11, .08], [.09, .09]], L, 6, { cap: true, cap0: true });
  for (const [x, y, z] of [[.13, .84, -.2], [.15, .8, -.05], [.13, .86, .06], [.14, .78, .16], [-.13, .84, -.2], [-.15, .8, -.05], [-.13, .86, .06], [-.14, .78, .16]]) disc(k, x * 1.03, y, z, .022, .022, L, Math.sign(x) * 1.55, 5, -.35);
  k.part(M.TAIL, 0, .82, -.5, () => { leaf(k, [0, .84, -.48], [0, .7, -.62], [.05, 0, 0], L); leaf(k, [0, .86, -.48], [0, .74, -.64], [.035, .01, 0], C); }, .6);
  k.part(M.HEAD, 0, .84, .36, () => { pipe(k, [[0, .82, .34], [0, 1.02, .48], [0, 1.22, .55]], [[.09, .13], [.07, .09], [.06, .07]], C, 7); pipe(k, [[0, 1.33, .5], [0, 1.28, .6], [0, 1.2, .73], [0, 1.18, .8]], [[.065, .06], [.09, .09], [.05, .05], [.042, .038]], [C, C, L], 7, { cap: true, cap0: true }); k.ball(.026, 0, 1.2, .83, '#2a1c16', [1.1, .9, .8], { seg: 5, rings: 3 }); eyes(k, .083, 1.3, .625, .024, 1.15); for (const s of [-1, 1]) { leaf(k, [s * .06, 1.34, .53], [s * .22, 1.42, .47], [0, .04, .03], C); leaf(k, [s * .07, 1.345, .545], [s * .19, 1.41, .49], [0, .022, .02], '#f0b8a0'); const B = '#d9bd8c'; pipe(k, [[s * .035, 1.36, .52], [s * .11, 1.5, .44], [s * .22, 1.64, .42], [s * .22, 1.82, .5]], [.022, .02, .016, .003], B, 5); pipe(k, [[s * .11, 1.5, .44], [s * .12, 1.6, .56]], [.016, .003], B, 4); pipe(k, [[s * .21, 1.63, .42], [s * .34, 1.74, .4]], [.014, .003], B, 4); } });
};
CM.a_dog = k => {
  const C = '#c08a4e', D = '#5a3a24', W = '#f6ecda'; legs4(k, .09, .18, -.2, .26, .05, .034, C, W); pipe(k, [[0, .4, -.3], [0, .38, -.2], [0, .35, 0], [0, .38, .18], [0, .46, .26]], [[.06, .07], [.105, .11], [.11, .11], [.115, .13], [.08, .09]], [C, D, C, C], 8, { cap0: true, cap: true }); pipe(k, [[0, .3, .06], [0, .32, .22], [0, .42, .3]], [[.06, .05], [.08, .09], [.05, .06]], W, 6, { cap: true, cap0: true });
  k.part(M.TAIL, 0, .44, -.28, () => pipe(k, [[0, .43, -.28], [0, .53, -.4], [0, .66, -.42], [0, .72, -.36]], [.035, .05, .045, .004], [C, C, W], 6), 2.2);
  k.part(M.HEAD, 0, .46, .24, () => { pipe(k, [[0, .42, .22], [0, .54, .28]], [.09, .075], C, 7); ink(k, '#c8322a', c => k.torus(.088, .018, 0, .48, .25, c, { rx: .4, seg: 8, tube: 3 })); orb(k, .025, 0, .42, .345, GOLD, [1, 1, 1], 5, 3); pipe(k, [[0, .66, .24], [0, .635, .34], [0, .58, .44], [0, .57, .52]], [[.09, .08], [.115, .11], [.06, .055], [.05, .042]], [C, C, W], 7, { cap: true, cap0: true }); k.ball(.026, 0, .592, .535, '#1a1210', [1.2, .9, .9], { seg: 5, rings: 3 }); eyes(k, .083, .655, .4, .022, .7); for (const s of [-1, 1]) pipe(k, [[s * .07, .72, .28], [s * .13, .74, .28], [s * .16, .6, .3]], [[.025, .04], [.02, .05], .004], D, 5); leaf(k, [0, .535, .47], [0, .48, .55], [.022, 0, 0], '#e8707a'); });
};
CM.a_bird = k => {
  const C = '#3f7fd0', B = '#f6e6c8', Y = .15; pipe(k, [[0, Y + .02, -.15], [0, Y, -.05], [0, Y + .01, .05], [0, Y + .05, .12], [0, Y + .06, .17]], [.02, .055, .06, .05, .025], C, 7, { cap: true, cap0: true }); pipe(k, [[0, Y - .02, -.07], [0, Y - .025, .04], [0, Y + .02, .11]], [.03, .045, .03], B, 6, { cap: true, cap0: true }); k.cone(.016, .06, 4, 0, Y + .058, .175, '#f0a030', { rx: PI / 2 }); eyes(k, .038, Y + .07, .145, .011, 1.0);
  k.part(M.TAIL, 0, Y, -.13, () => { for (const s of [-1, 0, 1]) leaf(k, [0, Y + .02, -.13], [s * .06, Y + .03, -.3], [.022, 0, 0], '#2f5fa8'); }, .3);
  for (const s of [-1, 1]) k.part(s > 0 ? M.WING_L : M.WING_R, s * .04, Y + .03, .03, () => { ink(k, C, c => k.sheet([[s * .04, Y + .035, .08], [s * .2, Y + .06, .09], [s * .24, Y + .055, -.05], [s * .04, Y + .03, -.08]], c)); ink(k, '#27508f', c => k.sheet([[s * .2, Y + .06, .09], [s * .4, Y + .045, -.02], [s * .36, Y + .045, -.08], [s * .24, Y + .055, -.05]], c)); }, 7);
};
CM.a_butterfly = k => {
  const Y = .1; k.beam([0, Y, -.04], [0, Y + .005, .045], .014, '#2a2020'); for (const s of [-1, 1]) { k.sheet([[0, Y + .01, .04], [s * .02, Y + .04, .085], [s * .025, Y + .035, .08]], '#2a2020');
    k.part(s > 0 ? M.WING_L : M.WING_R, 0, Y, 0, () => { ink(k, '~#ffffff', c => { k.sheet([[s * .005, Y, .02], [s * .1, Y + .005, .1], [s * .15, Y + .005, .08], [s * .125, Y, 0], [s * .01, Y, -.005]], c); }); ink(k, '~#d6d6d6', c => k.sheet([[s * .005, Y, 0], [s * .105, Y, -.005], [s * .1, Y, -.08], [s * .045, Y, -.09]], c)); disc(k, s * .1, Y + .009, .055, .018, .018, '#2a2020', 0, 5, -PI / 2); }, 11); }
};
CM.a_fish = k => {
  const C = '#ff8a3a', D = '#d95a1e', W = '#ffe6c0', Y = .16; pipe(k, [[0, Y, -.2], [0, Y, -.1], [0, Y, .04], [0, Y, .16], [0, Y - .01, .22]], [[.02, .035], [.05, .085], [.07, .11], [.05, .08], [.025, .035]], [C, W, C, C], 8, { cap: true, cap0: true });
  k.part(M.TAIL, 0, Y, -.18, () => { leaf(k, [0, Y, -.17], [0, Y + .11, -.33], [0, .03, .03], D); leaf(k, [0, Y, -.17], [0, Y - .11, -.33], [0, .03, -.03], D); }, 1.6); ink(k, D, c => { k.sheet([[0, Y + .07, .1], [0, Y + .19, .02], [0, Y + .17, -.06], [0, Y + .06, -.09]], c); k.sheet([[0, Y - .08, .02], [0, Y - .15, -.06], [0, Y - .06, -.08]], c); }); for (const s of [-1, 1]) leaf(k, [s * .06, Y - .02, .07], [s * .15, Y - .06, -.02], [0, .03, .01], D); eyes(k, .046, Y + .02, .165, .02, 1.15);
};
CM.a_rabbit = k => {
  const C = '#b39678', L = '#f4eadc'; for (const s of [-1, 1]) { k.part(M.LEG_L, s * .05, .13, .1, () => pipe(k, [[s * .05, .15, .1], [s * .05, .05, .11], [s * .05, .02, .13]], [.032, .024, .028], C, 6, { cap: true })); k.part(M.LEG_R, s * .08, .14, -.08, () => { pipe(k, [[s * .075, .17, -.08], [s * .1, .09, -.05], [s * .1, .03, -.09]], [.065, .055, .025], C, 6); pipe(k, [[s * .1, .025, -.11], [s * .1, .025, .03]], [.028, .026], L, 6, { cap: true, cap0: true }); }); }
  pipe(k, [[0, .18, -.17], [0, .19, -.08], [0, .19, .04], [0, .22, .13]], [.06, .115, .1, .065], C, 8, { cap: true, cap0: true }); k.part(M.TAIL, 0, .2, -.18, () => k.blob(.05, 0, .21, -.21, '#ffffff', [1, 1, 1], .12, { seg: 6, rings: 4 }), .5);
  k.part(M.HEAD, 0, .24, .12, () => { pipe(k, [[0, .33, .1], [0, .32, .17], [0, .29, .25]], [.055, .08, .045], C, 8, { cap: true, cap0: true }); k.ball(.034, 0, .272, .262, L, [1.2, .8, .8], { seg: 6, rings: 3 }); k.ball(.014, 0, .298, .292, '#e58a8a', [1.2, .8, .7], { seg: 5, rings: 3 }); eyes(k, .064, .33, .2, .018, 1.0); for (const s of [-1, 1]) { pipe(k, [[s * .03, .38, .12], [s * .05, .5, .08], [s * .065, .62, .04]], [[.022, .014], [.036, .014], .004], C, 5); leaf(k, [s * .032, .4, .128], [s * .06, .58, .066], [.018, 0, 0], '#efb4a8'); } });
};
export const CHAR_IDS = Object.keys(CM);
const cache = new Map();
export function buildChar(id) { if (cache.has(id)) return cache.get(id); const k = new Kit(hashStr(id)); LOW = id[0] === 'h' ? 0 : id[0] === 'v' || /cat|cav|pal/.test(id) ? 2 : 1; CM[id](k); const g = k.build({ aoHeight: .35, ground: !/^(carry|a_b|a_fish)/.test(id) }); cache.set(id, g); return g; }
