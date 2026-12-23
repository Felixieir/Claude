// Gegner- und Bossmodelle: CM[id] = k => void. Figurenhöhe: Mensch ≈ 1.7. Blick +Z.
import { Kit, M } from './kit.js';
import { hashStr } from '../core/rng.js';
const CM = {};
const PI = Math.PI;
// ══════════ Helfer ══════════ (alle Gliedmaßen werden für +X = links gebaut und gespiegelt; s<0 = rechte Seite = Waffenhand)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const bi = (k, fn) => { for (const s of [1, -1]) { k.push(0, 0, 0, 0, [s, 1, 1]); fn(s); k.pop(); } };
const legs = (k, x, y, fn, amp = 1, z = 0) => bi(k, s => k.part(s < 0 ? M.LEG_R : M.LEG_L, x, y, z, () => fn(s), amp));
const arms = (k, x, y, fn, amp = 1, z = 0) => bi(k, s => k.part(s < 0 ? M.ARM_R : M.ARM_L, x, y, z, () => fn(s), amp));
const JO = { seg: 5, rings: 3 }, LO = { seg: 6, rings: 4 }, MI = { seg: 8, rings: 5 };
/** Punktgitter P[zeile][spalte] → Fläche mit geglätteten Normalen. o: closed, flat, dbl (beidseitig), inner (Innenfarbe) */
function grid(k, P, col, o = {}) {
  const R = P.length, n = P[0].length, C = o.closed, at = (j, i) => P[j][C ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const N = o.flat ? null : P.map((r, j) => r.map((p, i) => { const a = sub(at(j, i + 1), at(j, i - 1)), u = sub(P[Math.min(R - 1, j + 1)][i], P[Math.max(0, j - 1)][i]), c = cross(a, u); return Math.hypot(...c) < 1e-7 ? null : norm(c); }));
  if (N) for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) if (!N[j][i]) N[j][i] = (N[j - 1] && N[j - 1][i]) || (N[j + 1] && N[j + 1][i]) || [0, 1, 0];
  const jit = k.jit, F = typeof col === 'function' ? col : Array.isArray(col) ? j => col[j % col.length] : () => col;
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < (C ? n : n - 1); i++) {
    const h = (i + 1) % n, a = P[j][i], b = P[j][h], c = P[j + 1][h], d = P[j + 1][i], cc = F(j, i), J = 1 + (k.r() - .5) * 2 * jit, sh = m => J * (.93 + .12 * m[1]); k.jit = 0;
    if (N) { const A = N[j][i], B = N[j][h], D = N[j + 1][h], E = N[j + 1][i], s = [sh(A), sh(B), sh(D), sh(E)]; k.tri(a, b, c, cc, A, B, D, [s[0], s[1], s[2]]); k.tri(a, c, d, cc, A, D, E, [s[0], s[2], s[3]]); if (o.dbl) { const g = m => [-m[0], -m[1], -m[2]], q = o.inner || cc; k.tri(a, c, b, q, g(A), g(D), g(B), [.85 * J, .85 * J, .85 * J]); k.tri(a, d, c, q, g(A), g(E), g(D), [.85 * J, .85 * J, .85 * J]); } }
    else { k.quad(a, b, c, d, cc, [J * .9, J * .9, J * 1.03, J * 1.03]); if (o.dbl) k.quad(d, c, b, a, o.inner || cc); }
    k.jit = jit;
  }
}
const cap = (k, ring, c, col, up) => { for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; up ? k.tri(c, a, b, col) : k.tri(c, b, a, col); } };
/** Körper aus elliptischen Ringen [y, rx, rz, cx, cz] von unten nach oben. o: seg, flat, jag (gezackter Saum), wave (Falten), sq (eckig), open */
function loft(k, rings, col, o = {}) {
  const n = o.seg || 8, P = rings.map(([y, rx, rz, cx = 0, cz = 0], j) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2 + (o.turn || 0), w = 1 + (o.wave ? (i % 2 ? -1 : 1) * o.wave * (1 - j / (rings.length - 1)) : 0); let s = Math.sin(a), c = Math.cos(a); if (o.sq) { const q = Math.max(Math.abs(s), Math.abs(c)); const f = 1 + o.sq * (1 / q - 1); s *= f; c *= f; } return [cx + s * rx * w, y + (o.jag && !j ? (i % 2 ? o.jag : -o.jag * .4 * (i % 4 ? 1 : 0)) : 0), cz + c * rz * w]; }));
  const F = Array.isArray(col) ? col : [col]; grid(k, P, col, { closed: true, flat: o.flat, dbl: o.dbl, inner: o.inner });
  if (!o.open) { const a = rings[0], b = rings[rings.length - 1]; if (a[1] > 0 && !o.nobottom) cap(k, P[0], [a[3] || 0, a[0], a[4] || 0], F[0], false); if (b[1] > 0) cap(k, P[P.length - 1], [b[3] || 0, b[0], b[4] || 0], F[(rings.length - 2) % F.length], true); }
}
/** Nahtloser Schlauch durch Punkte (Hörner, Schwänze, Tentakel, Glieder). o.flat, o.sq=[n,b] Querschnitt */
function sweep(k, pts, rad, col, seg = 6, o = {}) {
  const n = pts.length, sq = o.sq || [1, 1]; let N = o.up || null; const P = [];
  for (let i = 0; i < n; i++) { const T = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); if (!N) N = Math.abs(T[2]) > .8 ? [0, 1, 0] : [0, 0, 1]; const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = norm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]); const B = cross(T, N), r = Array.isArray(rad) ? rad[i] : rad; P.push(Array.from({ length: seg }, (_, j) => { const a = j / seg * PI * 2, c = Math.cos(a) * r * sq[0], s = Math.sin(a) * r * sq[1]; return pts[i].map((v, q) => v + N[q] * c + B[q] * s); })); }
  const F = Array.isArray(col) ? col : [col], r = i => Array.isArray(rad) ? rad[i] : rad; grid(k, P, col, { closed: true, flat: o.flat }); if (r(0) > .001) cap(k, P[0], pts[0], F[0], false); if (r(n - 1) > .001) cap(k, P[n - 1], pts[n - 1], F[(n - 2) % F.length], true);
}
/** Stoffbahn zwischen oberer und unterer Punktreihe, beidseitig, mit Schwung. o: jag, bulge, type, amp, inner */
function drape(k, top, bot, rows, col, o = {}) {
  const P = []; for (let j = 0; j <= rows; j++) { const t = 1 - j / rows; P.push(top.map((p, i) => { const q = mix(p, bot[i], t); q[2] += (o.bulge || 0) * Math.sin(t * PI) + (o.fold || 0) * t * (i % 2 ? 1 : -1); if (!j && o.jag) q[1] += i % 2 ? o.jag : 0; return q; })); }
  const m = top.reduce((a, p) => [a[0] + p[0] / top.length, a[1] + p[1] / top.length, a[2] + p[2] / top.length], [0, 0, 0]); k.part(o.type ?? M.ROBE, ...m, () => grid(k, P, col, { dbl: true, inner: o.inner }), o.amp ?? 1);
}
const line = (a, b, n) => Array.from({ length: n }, (_, i) => mix(a, b, i / (n - 1)));
/** Waffe halten: lokales +Y = Schaft, +X = Schneide (nach vorn). yaw<0 dreht nach außen */
const hold = (k, x, y, z, tilt, yaw, fn) => { k.push(x, y, z, -yaw, 1, tilt); k.push(0, 0, 0, -PI / 2); fn(); k.pop(); k.pop(); };
/** Klinge mit Rautenquerschnitt entlang +Y */
const blade = (k, y, w, t, L, col, tip = .25, w2 = .8) => { k.push(0, y, 0, 0, [w, 1, t]); k.cyl(w2, 1, L * (1 - tip), 4, 0, 0, 0, col); k.cone(w2, L * tip, 4, 0, L * (1 - tip), 0, col); k.pop(); };
const eye = (k, x, y, z, r, col, v = 2, s = [1.15, .9, .6]) => k.glow(1 + (v - 1) * .5, () => k.ball(r, x, y, z, col, s, { seg: 6, rings: 3 }));
const fist = (k, x, y, z, r, col, ry = 0) => { k.push(x, y, z, ry); loft(k, [[-r * .8, r * .6, r * .7], [-r * .1, r * .98, r * 1.1], [r * .75, r * .72, r * .8]], col, { seg: 6, flat: true, sq: .3 }); k.box(r * .5, r * .6, r * 1.1, -r * .85, -r * .1, r * .45, col); k.pop(); };
/** Krallenhand: Ballen + gebogene Finger nach vorn/unten */
const claw = (k, x, y, z, r, col, nail, n = 3, down = .9) => { k.ball(r, x, y, z, col, [1, .8, 1], { seg: 6, rings: 4 }); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .55; k.push(x, y, z, a, 1, 0); sweep(k, [[0, 0, r * .5], [0, r * .1, r * 1.5], [0, -r * down, r * 2.3]], [r * .36, r * .3, 0], [col, nail], 4); k.pop(); } };
const horn = (k, pts, r, col, seg = 5) => sweep(k, pts, pts.map((_, i) => r * (1 - i / (pts.length - 1)) ** .8), col, seg);
const spike = (k, a, b, r, col, seg = 4) => k.rod(a, b, r, 0, col, seg);
const gem = (k, x, y, z, r, h, col, v = 1.7, o = {}) => { k.glow(v, () => { k.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); k.cone(r, h * .6, o.seg || 5, 0, 0, 0, col); k.push(0, 0, 0, 0, 1, PI); k.cone(r, h * .4, o.seg || 5, 0, 0, 0, col, { ry: PI / 5 * 0 }); k.pop(); k.pop(); }); };
/** Kristall: Prisma mit Spitze entlang Richtung a→b */
const shard = (k, a, b, r, col, v = 1.25, seg = 5) => k.glow(v, () => { const m = mix(a, b, .68); sweep(k, [a, m, b], [r * .7, r, 0], col, seg, { flat: true }); });

// ══════════ Gegner ══════════
CM.goblin = k => {
  const sk = '#7fb24a', dk = '#5d8a35', lea = '#6b4526', cl = '#8a3f2c';
  for (const s of [-1, 1]) k.part(s < 0 ? M.LEG_R : M.LEG_L, s * .15, .5, 0, () => { k.rod([s * .15, .52, 0], [s * .19, .12, .02], .1, .07, sk); k.ball(.12, s * .2, .08, .08, lea, [1, .7, 1.6], { seg: 6, rings: 4 }); });
  k.part(M.BODY, 0, .5, 0, () => { k.ball(.3, 0, .74, 0, dk, [1, 1.05, .85]); k.cyl(.25, .3, .32, 8, 0, .58, 0, lea, { smooth: true }); k.lathe([[.31, 0], [.36, -.0], [.3, .2]], 8, 0, .42, 0, cl); k.box(.12, .66, .05, .02, .52, .26, '#4a3018', { rz: .5 }); k.metal(.8, () => k.ball(.06, .03, .75, .3, '#d8a83a', [1, 1, .5], { seg: 6, rings: 4 })); k.ball(.15, -.27, .96, 0, lea, [1.2, .7, 1.1]); k.metal(.7, () => k.cone(.05, .18, 5, -.32, 1.02, 0, '#b8c0cc')); });
  k.part(M.HEAD, 0, 1.02, 0, () => {
    k.ball(.27, 0, 1.2, .04, sk, [1.12, .92, 1]); k.ball(.15, 0, 1.12, .24, sk, [1.2, .62, .9]); k.cone(.06, .24, 6, 0, 1.2, .26, dk, { rx: 1.75 });
    for (const s of [-1, 1]) { k.sheet([[s * .24, 1.24, .02], [s * .72, 1.42, -.1], [s * .28, 1.08, 0]], sk); k.ball(.075, s * .24, 1.17, 0, sk, [1, 1.3, .8], { seg: 6, rings: 4 }); k.glow(1.9, () => k.ball(.055, s * .11, 1.26, .27, '#ffe14a', [1.1, 1, .6], { seg: 6, rings: 4 })); k.ball(.024, s * .105, 1.26, .31, '#201408', [1, 1, 1], { seg: 5, rings: 3 }); k.box(.15, .04, .06, s * .12, 1.31, .26, dk, { rz: s * -.35 }); k.cone(.022, .08, 4, s * .08, 1.05, .33, '#f4ecd0'); }
    k.lathe([[.3, 0], [.27, .1], [.12, .22], [0, .24]], 8, 0, 1.3, -.02, '#5a4632'); k.metal(.6, () => k.cone(.05, .2, 5, 0, 1.5, 0, '#9aa4b0'));
  });
  k.part(M.ARM_L, .31, .92, 0, () => { k.rod([.31, .92, 0], [.42, .58, .08], .085, .06, sk); k.ball(.08, .43, .54, .1, sk); k.push(.5, .52, .16, 1.2); k.cyl(.26, .26, .05, 9, 0, -.02, 0, '#7a5230', { rx: Math.PI / 2 }); k.metal(.7, () => { k.torus(.26, .025, 0, 0, .02, '#9aa4b0', { rx: Math.PI / 2 }); k.ball(.07, 0, 0, .06, '#9aa4b0'); }); k.pop(); });
  k.part(M.ARM_R, -.31, .92, 0, () => { k.rod([-.31, .92, 0], [-.42, .58, .08], .085, .06, sk); k.ball(.08, -.43, .54, .1, sk); k.rod([-.43, .5, .06], [-.45, .62, .24], .03, .03, '#4a3018', 5); k.metal(.8, () => k.push(-.45, .62, .24, 0, 1, 1.0).box(.1, .62, .03, 0, 0, 0, '#cfd8e2', { top: [.3, 1], ox: .05 }).pop()); });
};
CM.skeleton = k => {
  const b = '#eee6cc', d = '#b3a583', dk = '#26221f', rust = '#96603a', st = '#8b96a0', cl = '#7a2a30', wd = '#6a4a2e';
  legs(k, .13, .8, () => { sweep(k, [[.13, .82, 0], [.16, .66, .03], [.17, .47, .06]], [.065, .036, .055], b, 5); k.ball(.07, .17, .45, .08, b, [1, .95, 1], JO); sweep(k, [[.17, .43, .05], [.18, .26, .01], [.18, .07, 0]], [.055, .034, .05], b, 5); k.box(.15, .08, .32, .19, 0, .07, d, { top: [.6, .55], oz: -.06 }); });
  k.part(M.BODY, 0, .8, 0, () => {
    loft(k, [[.74, .09, .07], [.8, .2, .13], [.88, .23, .14], [.92, .12, .1]], b); loft(k, [[.86, .24, .15], [.93, .24, .15]], rust, { open: true, flat: true }); k.metal(.6, () => k.box(.11, .1, .05, 0, .845, .14, '#c79a3e'));
    sweep(k, [[0, .88, -.02], [0, 1.04, -.03], [0, 1.44, .02]], .05, d, 5); loft(k, [[1.02, .1, .08], [1.14, .19, .13], [1.32, .2, .13], [1.4, .1, .08]], dk, { seg: 7 });
    for (const [y, r] of [[1.04, .19], [1.135, .24], [1.23, .265], [1.325, .25]]) loft(k, [[y, r - .02, r * .64], [y + .03, r + .015, r * .72], [y + .062, r - .02, r * .64]], b, { open: true }); k.box(.07, .32, .04, 0, 1.05, .175, d, { top: [1.4, 1] });
    sweep(k, [[-.3, 1.4, 0], [0, 1.42, .1], [.3, 1.4, 0]], .036, b, 5); k.metal(.55, () => { loft(k, [[1.36, .15, .16, .33], [1.44, .16, .17, .34], [1.52, .08, .09, .31]], rust, { seg: 7, flat: true }); k.cone(.035, .16, 4, .36, 1.5, 0, st, { rz: -.4 }); });
  });
  drape(k, line([-.13, .88, .15], [.13, .88, .15], 4), line([-.16, .5, .17], [.16, .5, .17], 4), 2, cl, { jag: .1, fold: .015 }); drape(k, line([.24, 1.42, -.08], [-.2, 1.42, -.08], 5), line([.3, .66, -.2], [-.26, .7, -.2], 5), 3, cl, { jag: .2, fold: .03, inner: '#4d1a20' });
  k.part(M.HEAD, 0, 1.44, 0, () => {
    k.ball(.23, 0, 1.68, 0, b, [1, .95, 1.05], MI); k.box(.24, .12, .2, 0, 1.5, .1, b, { top: [1.25, 1.1] }); k.box(.22, .07, .19, 0, 1.42, .11, d, { top: [1.05, 1] }); for (let i = -2; i < 3; i++) k.box(.03, .055, .02, i * .042, 1.478, .205, '#fff6dc');
    for (const s of [-1, 1]) { k.ball(.072, s * .088, 1.65, .18, dk, [1.1, 1, .7], JO); eye(k, s * .088, 1.65, .225, .03, '#2ff58c', 2.8, [1, 1, .6]); k.box(.1, .04, .05, s * .1, 1.71, .2, b, { rz: s * .3 }); } k.cone(.032, .06, 3, 0, 1.56, .225, dk);
    k.metal(.55, () => { loft(k, [[1.72, .265, .275], [1.78, .26, .27], [1.88, .19, .2], [1.95, .05, .05]], st, { flat: true, seg: 9 }); loft(k, [[1.7, .27, .28], [1.76, .285, .295]], rust, { flat: true, seg: 9, open: true }); k.box(.05, .2, .04, 0, 1.55, .27, rust); horn(k, [[.24, 1.8, 0], [.38, 1.88, 0], [.4, 2.03, .02]], .055, b); horn(k, [[-.24, 1.8, 0], [-.35, 1.85, 0]], .055, d); });
  });
  arms(k, .32, 1.38, s => {
    sweep(k, [[.33, 1.39, 0], [.38, 1.24, 0], [.42, 1.1, .02]], [.055, .032, .045], b, 5); k.ball(.052, .42, 1.09, .03, b, [1, 1, 1], JO); sweep(k, [[.42, 1.08, .03], [.43, .97, .13], [.43, .9, .22]], [.045, .03, .04], b, 5); fist(k, .43, .88, .27, .058, d);
    if (s < 0) hold(k, .43, .88, .27, 1.0, -.45, () => { k.rod([0, -.12, 0], [0, .14, 0], .025, .025, wd, 5); k.metal(.7, () => { k.box(.24, .05, .08, .03, .13, 0, rust); k.extrude([[-.05, 0], [.05, 0], [.12, .35], [.2, .62], [.05, .72], [-.02, .4]], .03, 0, .17, 0, '#b9c4cc'); k.extrude([[.05, 0], [.075, .02], [.225, .6], [.2, .62]], .012, 0, .17, 0, rust); }); });
    else { k.push(.5, .92, .3, .45, 1, PI / 2); k.cyl(.3, .27, .05, 9, 0, 0, 0, wd); k.metal(.6, () => { k.torus(.29, .028, 0, .03, 0, st, { seg: 9, tube: 3 }); k.ball(.09, 0, .05, 0, rust, [1, .7, 1], JO); }); k.box(.05, .02, .5, .08, .045, 0, '#4d3420'); k.pop(); }
  });
};
CM.orc = k => {
  const sk = '#6f9a45', dk = '#4c7030', lea = '#5b3a24', fur = '#8b6b4a', ir = '#5f6873', ir2 = '#a9b4be', red = '#a33426', bn = '#efe5c8';
  legs(k, .19, .66, () => { sweep(k, [[.19, .7, 0], [.24, .48, .05], [.25, .3, .02]], [.19, .17, .13], '#574334', 7); k.ball(.1, .25, .42, .13, ir, [1, 1, .6], JO); loft(k, [[.1, .13, .14, .25, .0], [.32, .15, .15, .25, .01], [.37, .17, .17, .25, .01]], [lea, fur], { flat: true, seg: 7 }); k.box(.25, .16, .42, .27, 0, .08, '#3c2a1e', { top: [.7, .6], oz: -.06 }); });
  k.part(M.BODY, 0, .7, 0, () => {
    loft(k, [[.62, .27, .22], [.76, .33, .28, 0, .02], [.95, .37, .3, 0, .04], [1.16, .47, .33, 0, .05], [1.32, .5, .32, 0, .02], [1.45, .3, .24, 0, .02]], [lea, sk, sk, sk, sk], { seg: 10 }); loft(k, [[.7, .345, .295, 0, .02], [.82, .365, .31, 0, .03]], '#3a2618', { open: true, flat: true, seg: 10 });
    bi(k, () => { k.ball(.17, .17, 1.19, .25, sk, [1.15, .85, .75], JO); k.box(.5, .08, .05, .0, 1.02, .37, lea, { rz: .75, ox: 0 }); }); k.metal(.6, () => { k.cyl(.13, .13, .05, 8, 0, 1.12, .37, ir, { rx: PI / 2 }); k.cone(.05, .12, 5, 0, 1.12, .4, ir2, { rx: PI / 2 }); });
    k.ball(.1, 0, .76, .33, bn, [1, 1, .8], JO); k.box(.09, .06, .07, 0, .65, .33, bn); for (const s of [-1, 1]) k.ball(.028, s * .038, .765, .405, '#1c1512', [1, 1, .5], { seg: 5, rings: 3 });
    loft(k, [[1.32, .44, .34, 0, -.03], [1.45, .43, .33, 0, -.05], [1.55, .24, .2, 0, -.06]], fur, { seg: 9, flat: true, jag: .07, wave: .1 });
  });
  drape(k, line([-.17, .72, .29], [.17, .72, .29], 4), line([-.2, .34, .3], [.2, .34, .3], 4), 2, red, { jag: .1, fold: .02 }); drape(k, line([.2, .72, -.27], [-.2, .72, -.27], 4), line([.24, .34, -.3], [-.24, .34, -.3], 4), 2, red, { jag: .1, fold: .02 });
  k.part(M.HEAD, 0, 1.42, .06, () => {
    k.ball(.235, 0, 1.6, .14, sk, [1.05, 1, 1], MI); k.box(.36, .2, .28, 0, 1.4, .2, sk, { top: [.85, .85], bevel: .06 }); k.box(.3, .05, .05, 0, 1.52, .335, dk); k.ball(.07, 0, 1.6, .36, dk, [1.25, .75, .8], JO);
    bi(k, () => { horn(k, [[.12, 1.46, .32], [.17, 1.55, .38], [.15, 1.68, .37]], .045, bn); eye(k, .1, 1.67, .325, .042, '#ffcf3a', 2); k.box(.17, .06, .09, .1, 1.7, .31, dk, { rz: .32 }); k.tri([.2, 1.66, .1], [.46, 1.74, .0], [.21, 1.52, .1], sk); k.tri([.2, 1.66, .08], [.21, 1.52, .08], [.46, 1.74, 0], dk); k.metal(.7, () => k.torus(.04, .012, .36, 1.64, .05, '#d9a53a', { seg: 6, tube: 3, rx: PI / 2 })); });
    loft(k, [[1.8, .09, .09, 0, .08], [1.88, .06, .06, 0, .06]], red, { seg: 6 }); sweep(k, [[0, 1.86, .06], [0, 2.02, -.02], [0, 1.98, -.2], [0, 1.78, -.28]], [.06, .1, .07, 0], '#2a1d18', 6);
  });
  arms(k, .5, 1.33, s => {
    sweep(k, [[.46, 1.34, .02], [.6, 1.18, .03], [.64, .98, .08], [.63, .82, .22]], [.16, .17, .125, .12], sk, 7); k.metal(.45, () => loft(k, [[.0, .13, .13], [.2, .155, .155]].map(r => [r[0], r[1], r[2], 0, 0]), ir, { seg: 6, open: true })); fist(k, .63, .74, .34, .11, dk);
    k.push(.62, .98, .1, 0, 1, -2.35); k.metal(.5, () => loft(k, [[-.02, .145, .145], [.18, .16, .16]], ir, { seg: 7, flat: true, open: true })); k.pop();
    if (s < 0) { k.metal(.55, () => { loft(k, [[1.26, .26, .25, .52], [1.38, .25, .24, .54], [1.5, .12, .13, .5]], ir, { flat: true, seg: 7 }); for (const [x, z, r] of [[.56, 0, -.5], [.7, .06, -1.1], [.5, .14, -.2]]) k.cone(.05, .22, 5, x, 1.46 - (x - .5) * .7, z, bn, { rz: r }); }); hold(k, .63, .74, .34, .85, -.5, () => { k.rod([0, -.42, 0], [0, .78, 0], .035, .04, '#5a3c24', 6); k.box(.09, .1, .09, 0, -.08, 0, red); k.metal(.7, () => { k.extrude([[.03, -.07], [.2, -.22], [.33, -.26], [.38, 0], [.33, .26], [.2, .22], [.03, .07]], .06, 0, .62, 0, ir); k.extrude([[.33, -.27], [.42, -.24], [.46, 0], [.42, .24], [.33, .27], [.375, 0]], .025, 0, .62, 0, ir2); k.extrude([[-.03, .08], [-.28, .02], [-.03, -.08]], .06, 0, .62, 0, ir2); k.cone(.05, .16, 5, 0, .76, 0, ir2); }); }); }
    else { loft(k, [[1.28, .23, .22, .52], [1.42, .2, .2, .52], [1.49, .08, .08, .48]], fur, { flat: true, seg: 7, jag: .06, wave: .1 }); }
  });
};
CM.spider = k => {
  const b = '#3b2f48', dk = '#241d2e', leg = '#4d3d5c', or = '#e2622a', ye = '#ffb13a', fn = '#f0e2c0';
  k.part(M.BODY, 0, .5, -.2, () => {
    grid(k, [[-1.28, .06, .5], [-1.16, .27, .52], [-.92, .43, .62], [-.62, .46, .66], [-.36, .33, .58], [-.2, .13, .5]].map(([z, r, y]) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * PI * 2; return [-Math.sin(a) * r, y + Math.cos(a) * r * .9, z]; })), (j, i) => (i === 0 || i === 8) && j > 0 && j < 4 ? or : j === 2 && (i === 1 || i === 7) ? ye : b, { closed: true });
    for (let i = 0; i < 9; i++) { const a = -1.3 + (i % 3) * 1.3, z = -.45 - Math.floor(i / 3) * .28, r = .42 - Math.floor(i / 3) * .05; spike(k, [Math.sin(a) * r, .62 + Math.cos(a) * r * .88, z], [Math.sin(a) * (r + .15), .62 + Math.cos(a) * (r + .15), z - .13], .035, dk); }
    k.ball(.27, 0, .5, .06, leg, [1.05, .8, 1.15], MI); k.box(.16, .05, .3, 0, .69, .0, or, { top: [.4, .8] });
  });
  k.part(M.HEAD, 0, .5, .25, () => {
    k.ball(.215, 0, .5, .38, b, [1.15, .9, .95], MI);
    for (const [x, y, z, r] of [[.075, .56, .56, .058], [.17, .6, .47, .042], [.06, .66, .5, .034], [.185, .51, .51, .03]]) for (const s of [-1, 1]) eye(k, s * x, y, z, r, '#ff4a3a', 2.1, [1, 1, .8]);
    bi(k, () => { k.ball(.075, .075, .4, .55, or, [.9, 1.15, 1], JO); horn(k, [[.075, .36, .6], [.09, .24, .66], [.03, .13, .62]], .045, fn); sweep(k, [[.17, .42, .5], [.27, .48, .68], [.24, .3, .84]], [.045, .05, .02], leg, 5); k.box(.12, .03, .05, .09, .615, .54, dk, { rz: .4 }); });
  });
  bi(k, s => { [[.2, .72, .95, .82], [.08, .3, 1.02, .98], [-.06, -.2, 1.02, .98], [-.18, -.72, .92, .8]].forEach(([z0, dz, w, h], i) => { const L = (i + (s < 0 ? 1 : 0)) % 2; k.part(L ? M.LEG_R : M.LEG_L, .2, .5, z0, () => { const kx = .2 + w * .45, tz = z0 + dz; sweep(k, [[.18, .5, z0], [kx, h, z0 + dz * .45]], [.06, .075], leg, 5); k.ball(.082, kx, h, z0 + dz * .45, or, [1, 1, 1], { seg: 5, rings: 3 }); sweep(k, [[kx, h, z0 + dz * .45], [.2 + w * .85, .48, z0 + dz * .85], [.2 + w, 0, tz]], [.07, .05, 0], [b, dk], 5); }, .32); }); });
};
CM.troll = k => {
  const sk = '#5f9a94', dk = '#41706e', bel = '#a3c0a2', hr = '#d8632c', lea = '#6a4a30', bn = '#efe5c8', wd = '#6b4a2f', st = '#8d9298';
  legs(k, .24, .62, () => { sweep(k, [[.23, .66, 0], [.31, .42, .07], [.31, .14, 0]], [.2, .17, .15], sk, 7); k.box(.34, .15, .46, .33, 0, .1, dk, { top: [.72, .6], oz: -.08 }); for (let i = 0; i < 3; i++) k.ball(.065, .22 + i * .11, .055, .33, bn, [1, .8, 1], { seg: 5, rings: 3 }); });
  k.part(M.BODY, 0, .66, 0, () => {
    loft(k, [[.52, .26, .24], [.68, .42, .38, 0, .06], [.88, .47, .44, 0, .09], [1.12, .46, .37, 0, .04], [1.36, .52, .33, 0, -.02], [1.54, .4, .27, 0, -.02], [1.62, .2, .18]], sk, { seg: 10 }); k.ball(.36, 0, .87, .24, bel, [1.03, .95, .86], MI); k.ball(.025, 0, .8, .548, dk, [1, 1, .6], { seg: 5, rings: 3 });
    for (const [x, y, z, r] of [[.24, 1.42, -.26, .1], [-.16, 1.52, -.24, .08], [-.32, 1.25, -.28, .09], [.05, 1.28, -.33, .1]]) k.blob(r, x, y, z, '#6f8f4a', [1.2, .7, 1], .2, { seg: 5, rings: 3 });
    loft(k, [[.54, .4, .37, 0, .05], [.66, .43, .4, 0, .06]], lea, { open: true, flat: true, seg: 10 }); for (const x of [-.16, 0, .16]) { k.ball(.055, x, .58, .46, bn, [1, 1.1, .8], JO); }
  });
  drape(k, line([-.24, .62, .44], [.24, .62, .44], 5), line([-.27, .24, .4], [.27, .24, .4], 5), 2, '#8a5a34', { jag: .12, fold: .02 }); drape(k, line([.26, .62, -.33], [-.26, .62, -.33], 5), line([.3, .22, -.34], [-.3, .22, -.34], 5), 2, '#8a5a34', { jag: .12, fold: .02 });
  k.part(M.HEAD, 0, 1.5, .1, () => {
    k.ball(.26, 0, 1.68, .24, sk, [.98, 1.05, 1], MI); k.box(.4, .18, .32, 0, 1.44, .27, sk, { top: [.9, .85], bevel: .07 }); k.box(.3, .05, .05, 0, 1.56, .43, '#23312f'); sweep(k, [[0, 1.74, .42], [0, 1.66, .6], [0, 1.52, .64]], [.06, .095, .06], dk, 6);
    bi(k, () => { horn(k, [[.13, 1.5, .44], [.16, 1.62, .49]], .04, bn, 4); eye(k, .1, 1.76, .445, .042, '#ffe04a', 2.1); k.box(.18, .07, .1, .1, 1.79, .43, dk, { rz: .28 }); k.push(.24, 1.68, .16, -.25, 1, 0, .35); k.sheet([[0, .1, 0], [.42, .02, -.06], [.3, -.06, 0], [0, -.09, 0]], sk); k.pop(); k.metal(.7, () => k.torus(.05, .013, .48, 1.72, .07, '#d9a53a', { seg: 6, tube: 3, rx: PI / 2 })); });
    [[.36, .22], [.26, .3], [.14, .34], [.02, .32], [-.08, .26]].forEach(([z, h], i) => k.push(0, 1.86 - i * .035 - (i ? 0 : .02), z, 0, 1, -.15 - i * .25).cone(.085, h, 4, 0, 0, 0, i % 2 ? '#f08a3a' : hr).pop());
  });
  arms(k, .5, 1.4, s => {
    sweep(k, [[.46, 1.42, 0], [.68, 1.2, .0], [.76, .9, .06], [.72, .62, .22]], [.17, .16, .13, .15], sk, 7); fist(k, .72, .52, .32, .15, dk); k.ball(.18, .52, 1.44, 0, sk, [1.1, .9, 1], LO); for (const [x, y] of [[.62, 1.5], [.7, 1.38]]) k.cone(.05, .13, 4, x, y, 0, st, { rz: -.9 });
    if (s < 0) hold(k, .72, .5, .34, .95, -.4, () => { sweep(k, [[0, -.32, 0], [0, .1, 0], [.02, .5, 0], [0, .95, 0], [0, 1.08, 0]], [.055, .07, .13, .2, .14], [wd, wd, '#7d5836', '#8f6a42'], 7, { flat: true }); k.metal(.6, () => { sweep(k, [[.01, .52, 0], [.01, .6, 0]], .165, st, 7, { flat: true }); for (let i = 0; i < 6; i++) { const a = i * 2.3, y = .68 + i * .06; spike(k, [Math.cos(a) * .13, y, Math.sin(a) * .13], [Math.cos(a) * .34, y + .03, Math.sin(a) * .34], .045, '#c5ced6'); } }); });
  });
};
CM.ghost = k => {
  const c = '#a9e6e0', p = '#dffaf4', d = '#4f8f9c', in2 = '#12303a', ch = '#77848f';
  k.part(M.ROBE, 0, 1.15, 0, () => k.glow(1.12, () => {
    loft(k, [[.42, .2, .16, .04, -.34], [.6, .34, .3, 0, -.16], [.82, .36, .3, 0, -.05], [1.15, .3, .24]], [d, '#7cc4c6', c], { seg: 14, jag: .2, wave: .16, dbl: true, inner: in2, open: true });
    for (let i = 0; i < 5; i++) { const a = -1.1 + i * .55 + PI; sweep(k, [[Math.sin(a) * .22, .7, Math.cos(a) * .2 - .1], [Math.sin(a) * .3, .46, Math.cos(a) * .26 - .28], [Math.sin(a) * .22, .3 + (i % 2) * .08, Math.cos(a) * .3 - .5]], [.09, .06, 0], d, 5); }
  }));
  k.part(M.BODY, 0, 1.1, 0, () => { k.glow(1.12, () => loft(k, [[1.12, .31, .25], [1.32, .35, .26], [1.47, .3, .22], [1.56, .16, .14]], c, { seg: 10 })); loft(k, [[1.36, .42, .33], [1.46, .37, .28], [1.58, .18, .16]], d, { seg: 12, jag: .1, wave: .06, flat: true }); for (let i = 0; i < 6; i++) { const t = i / 5; k.metal(.5, () => k.torus(.06, .018, -.26 + t * .5, 1.34 - t * .36, .27 + Math.sin(t * PI) * .04, ch, { seg: 6, tube: 3, rx: i % 2 ? 1.5 : .3, rz: .6 })); } });
  k.part(M.HEAD, 0, 1.55, 0, () => {
    k.glow(1.12, () => { loft(k, [[1.5, .23, .2, 0, .0], [1.68, .31, .29, 0, -.02], [1.88, .28, .29, 0, -.05], [2.04, .14, .17, 0, -.13], [2.12, 0, 0, 0, -.32]], c, { seg: 10 }); });
    k.ball(.235, 0, 1.72, .115, in2, [.95, 1.12, .84], MI); k.glow(1.1, () => { grid(k, [.98, 1.2].map((r, j) => Array.from({ length: 11 }, (_, i) => { const a = i / 11 * PI * 2; return [-Math.sin(a) * .22 * r, 1.72 + Math.cos(a) * .265 * r, .2 + (j ? 0 : .06)]; })), p, { closed: true, dbl: true }); });
    for (const s of [-1, 1]) { eye(k, s * .085, 1.79, .3, .052, '#7dfff0', 2.8, [.9, 1.25, .5]); k.glow(1.2, () => k.box(.13, .035, .04, s * .09, 1.87, .29, p, { rz: s * -.45 })); } k.glow(1.5, () => k.ball(.055, 0, 1.6, .295, '#3fd8d0', [.9, 1.6, .4], JO));
  });
  arms(k, .33, 1.44, () => {
    k.glow(1.12, () => { loft(k, [[1.4, .08, .08, .32, 0], [1.48, .1, .1, .32, 0]], c, { seg: 6 }); sweep(k, [[.3, 1.45, 0], [.44, 1.3, .08], [.5, 1.2, .28], [.5, 1.2, .42]], [.11, .12, .16, .19], c, 8); sweep(k, [[.5, 1.19, .425], [.5, 1.19, .43]], [.17, .165], in2, 8); drape(k, [[.4, 1.25, .12], [.5, 1.08, .28], [.5, 1.06, .4]], [[.42, .95, .02], [.52, .74, .14], [.52, .84, .3]], 1, d, { type: M.ROBE, jag: .08 }); claw(k, .5, 1.18, .48, .085, p, p, 4, 1.1); });
    k.metal(.55, () => k.torus(.1, .028, .5, 1.19, .42, ch, { seg: 7, tube: 4, rx: PI / 2 })); 
  });
};
CM.warlock = k => {
  const r = '#4a2f7a', r2 = '#33215a', tr = '#c79a3e', in2 = '#170f24', bn = '#e9dfc4', mg = '#b83cff', sk = '#a99ab8', wd = '#4b3626';
  k.part(M.ROBE, 0, .95, 0, () => { loft(k, [[.04, .5, .46], [.3, .4, .36], [.62, .29, .25], [.95, .23, .19]], r, { seg: 12, wave: .09, dbl: true, inner: in2, open: true }); loft(k, [[.02, .52, .48], [.11, .485, .445]], tr, { seg: 12, wave: .085, flat: true, open: true }); drape(k, line([-.1, .94, .2], [.1, .94, .2], 3), line([-.16, .16, .47], [.16, .16, .47], 3), 3, r2); for (const [y, z] of [[.36, .39], [.56, .325]]) gem(k, 0, y, z, .05, .15, mg, 1.5, { seg: 4 }); });
  k.part(M.BODY, 0, .95, 0, () => {
    loft(k, [[.92, .235, .2], [1.1, .27, .21], [1.3, .31, .22], [1.42, .2, .16]], r, { seg: 10 }); loft(k, [[.9, .25, .21], [1.0, .255, .215]], wd, { open: true, flat: true, seg: 10 }); k.metal(.7, () => k.cyl(.06, .06, .04, 6, 0, .95, .2, tr, { rx: PI / 2 })); k.push(.27, .74, .12, .5, 1, 0, .1); k.box(.2, .26, .09, 0, 0, 0, '#7a2636'); k.box(.17, .23, .1, .012, .015, 0, '#e8d9b0'); k.glow(1.8, () => k.box(.07, .07, .02, 0, .1, .05, mg)); k.pop();
    loft(k, [[1.24, .43, .32], [1.36, .38, .28], [1.48, .2, .18]], r2, { seg: 12, jag: .09, wave: .07, flat: true }); bi(k, () => { k.ball(.1, .36, 1.4, .04, bn, [1, 1, 1.1], JO); k.box(.1, .06, .09, .37, 1.29, .1, bn); eye(k, .335, 1.41, .135, .024, mg, 2.4); eye(k, .4, 1.41, .115, .024, mg, 2.4); horn(k, [[.4, 1.46, 0], [.53, 1.55, -.02], [.55, 1.72, 0]], .045, bn); });
  });
  drape(k, line([.26, 1.4, -.16], [-.26, 1.4, -.16], 5), line([.44, .12, -.5], [-.44, .12, -.5], 5), 4, r2, { jag: .14, fold: .04, inner: '#6d2d86' });
  k.part(M.HEAD, 0, 1.42, 0, () => {
    loft(k, [[1.38, .22, .18], [1.56, .28, .26, 0, -.01], [1.74, .25, .26, 0, -.03], [1.9, .13, .16, 0, -.09], [2.0, .04, .05, 0, -.2], [1.98, 0, 0, 0, -.34]], r, { seg: 10 }); k.ball(.205, 0, 1.6, .115, in2, [.95, 1.08, .8], MI); grid(k, [.97, 1.2].map((q, j) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2; return [-Math.sin(a) * .195 * q, 1.6 + Math.cos(a) * .235 * q, .19 + (j ? -.02 : .06)]; })), tr, { closed: true, dbl: true });
    for (const s of [-1, 1]) eye(k, s * .078, 1.65, .27, .04, mg, 2.8, [1.3, .75, .5]); k.ball(.1, 0, 1.52, .2, sk, [1.05, .8, .7], JO); k.cone(.06, .26, 5, 0, 1.52, .27, '#d8d2e0', { rx: 2.85 }); bi(k, () => horn(k, [[.2, 1.78, 0], [.38, 1.84, .0], [.44, 2.02, .06], [.34, 2.14, .12]], .06, bn));
  });
  arms(k, .3, 1.32, s => {
    sweep(k, [[.27, 1.34, 0], [.4, 1.14, .05], [.45, 1.04, .22], [.45, 1.04, .36]], [.11, .11, .14, .16], r, 7); sweep(k, [[.45, 1.04, .35], [.45, 1.04, .385]], .17, tr, 7, { flat: true }); fist(k, .45, 1.04, .44, .07, sk);
    if (s < 0) hold(k, .45, 1.04, .46, .22, -.4, () => { k.rod([0, -.95, 0], [0, .55, 0], .028, .034, wd, 6); for (let i = 0; i < 4; i++) { const a = i * PI / 2; sweep(k, [[0, .5, 0], [Math.cos(a) * .15, .62, Math.sin(a) * .15], [Math.cos(a) * .13, .8, Math.sin(a) * .13], [Math.cos(a) * .04, .9, Math.sin(a) * .04]], [.03, .03, .024, 0], i % 2 ? bn : wd, 4); } k.glow(1.6, () => k.ball(.1, 0, .72, 0, mg, [1, 1.1, 1], JO)); });
    else k.glow(1.6, () => { k.ball(.075, .45, 1.24, .48, mg, [1, 1, 1], JO); k.cone(.06, .17, 5, .45, 1.28, .48, '#d27aff'); });
  });
};
/** Fledermaus-/Drachenflügel (für +X gebaut): Schulter → Ellbogen → Handgelenk → Fingerspitzen, Haut mit Bögen */
function batWing(k, w) {
  const { sh, el, wr, tips, back, bone, skin, r = .06, nail = '#e8dcc0', sag = .3 } = w, S2 = w.skin2 || skin;
  sweep(k, [sh, el, wr], [r * 1.5, r * 1.15, r], bone, 6); horn(k, [wr, [wr[0] + r, wr[1] + r * 3, wr[2] + r * 2.5]], r * .7, nail, 4);
  tips.forEach((t, i) => { const m = mix(wr, t, .5); m[1] += r * 1.6; sweep(k, [wr, m, t], [r * .8, r * .55, 0], bone, 4); });
  const seg = (a, b, c) => { const m = mix(a, b, .5), q = mix(m, wr, sag), h = mix(q, wr, .5); h[1] += r * 2; k.sheet([wr, a, q], c); k.sheet([wr, q, b], c); };
  for (let i = 0; i < tips.length - 1; i++) seg(tips[i], tips[i + 1], i % 2 ? S2 : skin); const L = tips[tips.length - 1]; const q = mix(mix(L, back, .5), wr, sag); k.sheet([wr, L, q], S2); k.sheet([wr, q, back], S2); k.sheet([el, wr, back], skin); k.sheet([sh, el, back], skin);
}
/** Felsbrocken: facettierter, leicht kantiger Block */
const rock = (k, w, h, d, x, y, z, col, o = {}) => { k.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); const q = () => .92 + k.r() * .16; loft(k, [[0, w * .36 * q(), d * .36 * q()], [h * .28, w * .5 * q(), d * .5 * q()], [h * .72, w * .48 * q(), d * .48 * q()], [h, w * .3 * q(), d * .32 * q(), 0, 0]], col, { seg: o.seg || 7, flat: true, sq: .45, turn: .3 }); k.pop(); };
/** Leuchtende Rune/Risslinie auf Oberfläche */
const vein = (k, pts, w, col, v = 1.45) => k.glow(v, () => { for (let i = 0; i < pts.length - 1; i++) k.beam(pts[i], pts[i + 1], w, col, w); });
CM.golem = k => {
  const a = '#868a86', b = '#6a6e70', c = '#a5a59a', mo = '#6f9a3e', gl = '#18b4ff', dk = '#3d4147';
  legs(k, .27, .56, () => { rock(k, .4, .36, .4, .28, .24, 0, b); rock(k, .5, .3, .58, .3, 0, .06, a); });
  k.part(M.BODY, 0, .56, 0, () => {
    rock(k, .66, .3, .5, 0, .46, 0, b); loft(k, [[.64, .36, .28], [.86, .56, .4, 0, .03], [1.18, .7, .46, 0, .0], [1.42, .56, .4, 0, -.06], [1.52, .3, .25, 0, -.08]], [a, a, c, a], { seg: 9, flat: true, sq: .4, turn: .2 }); rock(k, .5, .3, .2, .05, 1.16, .38, c, { rx: -.12 });
    vein(k, [[-.02, 1.16, .5], [.1, .98, .485], [-.04, .9, .455], [.04, .74, .4]], .04, gl); vein(k, [[.1, .98, .485], [.26, .92, .45]], .035, gl); vein(k, [[-.04, .9, .455], [-.22, .98, .47]], .035, gl);
    for (const [x, y, z, r] of [[.42, 1.42, -.1, .2], [-.3, 1.46, -.16, .22], [.05, 1.5, -.28, .2]]) k.blob(r, x, y, z, mo, [1.3, .45, 1], .2, { seg: 6, rings: 3 }); spike(k, [-.3, 1.5, -.2], [-.36, 1.82, -.24], .05, '#7d5a38'); k.blob(.13, -.36, 1.86, -.24, '#86b548', [1, .9, 1], .25, { seg: 5, rings: 3 });
  });
  k.part(M.HEAD, 0, 1.38, .1, () => { rock(k, .46, .4, .42, 0, 1.36, .22, c); k.box(.44, .1, .16, 0, 1.6, .37, b, { top: [.85, .8] }); rock(k, .4, .16, .3, 0, 1.28, .3, b); for (const s of [-1, 1]) eye(k, s * .1, 1.565, .435, .05, gl, 2.8, [1.3, .8, .5]); k.blob(.16, .04, 1.77, .16, mo, [1.2, .4, 1.1], .2, { seg: 6, rings: 3 }); vein(k, [[-.15, 1.75, .4], [-.08, 1.68, .455]], .025, gl); });
  arms(k, .72, 1.3, s => {
    rock(k, .52, .46, .5, .78, 1.12, 0, a, { rz: -.2 }); k.blob(.2, .8, 1.55, -.02, mo, [1.1, .35, 1], .2, { seg: 6, rings: 3 }); rock(k, .3, .34, .3, .88, .86, .05, dk); rock(k, .5, .42, .5, .92, .5, .14, s < 0 ? c : b); vein(k, [[.8, .86, .4], [.9, .74, .41], [.98, .82, .4]], .035, gl); rock(k, .52, .32, .5, .92, .22, .22, a); for (let i = 0; i < 3; i++) k.box(.13, .2, .16, .76 + i * .155, .2, .44, b, { top: [.9, .8] }); 
  });
};
CM.demon = k => {
  const sk = '#b8322a', dk = '#7d1d20', bk = '#2b1d22', bn = '#3a2a2c', fr = '#ff7a1a', ye = '#ffc23a', ir = '#4b444e', go = '#c79036';
  legs(k, .18, .82, () => { sweep(k, [[.18, .88, 0], [.25, .64, .14], [.25, .44, .06]], [.17, .16, .1], dk, 7); sweep(k, [[.25, .46, .07], [.26, .3, -.1], [.26, .12, -.04]], [.105, .075, .07], bk, 6); loft(k, [[0, .11, .14, .26, .04], [.15, .075, .08, .26, -.02]], '#1b1418', { seg: 6, flat: true }); });
  k.part(M.BODY, 0, .85, 0, () => {
    loft(k, [[.78, .24, .18], [.92, .25, .19], [1.08, .29, .21, 0, .02], [1.32, .43, .27, 0, .02], [1.48, .4, .22], [1.58, .17, .15]], sk, { seg: 10 }); bi(k, () => { k.ball(.15, .16, 1.34, .17, sk, [1.15, .8, .7], JO); vein(k, [[.05, 1.24, .27], [.16, 1.16, .245], [.12, 1.02, .215]], .024, fr); });
    vein(k, [[0, 1.42, .23], [0, 1.27, .285], [0, 1.1, .24]], .03, ye); k.metal(.6, () => { loft(k, [[.8, .27, .21], [.92, .285, .225]], ir, { open: true, flat: true, seg: 9 }); k.ball(.08, 0, .86, .22, go, [1.1, 1, .5], JO); });
    bi(k, () => batWing(k, { sh: [.12, 1.4, -.18], el: [.45, 1.78, -.34], wr: [.74, 1.98, -.38], tips: [[1.12, 1.55, -.5], [.95, 1.18, -.48], [.62, .98, -.42]], back: [.12, 1.1, -.2], bone: dk, skin: '#571a2a', skin2: '#6e2230', r: .045 }));
  });
  drape(k, line([-.13, .84, .22], [.13, .84, .22], 3), line([-.15, .4, .2], [.15, .4, .2], 3), 2, bk, { jag: -.1 });
  k.part(M.TAIL, 0, .86, -.16, () => { sweep(k, [[0, .88, -.14], [0, .66, -.42], [.06, .5, -.72], [.1, .62, -.98]], [.09, .065, .045, .025], dk, 5); k.extrude([[0, -.03], [.12, .03], [0, .24], [-.12, .03]], .04, .1, .62, -.98, bk, { rx: -.7 }); });
  k.part(M.HEAD, 0, 1.54, 0, () => {
    k.ball(.2, 0, 1.75, .04, sk, [1, 1.12, 1.05], MI); k.box(.24, .14, .2, 0, 1.55, .1, dk, { top: [1.2, 1.05] }); k.glow(1.5, () => k.box(.2, .035, .03, 0, 1.665, .205, fr)); for (let i = -1; i < 2; i++) k.cone(.022, .05, 3, i * .06, 1.65, .225, '#fff0d0'); k.box(.07, .1, .07, 0, 1.7, .22, sk, { top: [.6, .5], oz: -.02 });
    bi(k, () => { horn(k, [[.13, 1.88, .06], [.34, 1.95, .04], [.42, 2.16, .12], [.3, 2.36, .22]], .085, bn, 5); eye(k, .085, 1.8, .22, .04, ye, 2.4, [1.3, .7, .5]); k.box(.15, .05, .07, .09, 1.835, .205, dk, { rz: .38 }); k.sheet([[.18, 1.82, 0], [.4, 1.86, -.1], [.19, 1.68, 0]], sk); spike(k, [.09, 1.56, .18], [.12, 1.44, .24], .03, bn); });
    k.part(M.FLAME, 0, 1.92, -.08, () => k.glow(1.7, () => { k.cone(.09, .3, 5, 0, 1.92, -.06, fr); k.cone(.07, .22, 5, 0, 1.86, -.16, '#ff5010', { rx: -.4 }); k.cone(.045, .18, 4, 0, 1.94, -.02, ye); }));
  });
  arms(k, .43, 1.42, s => {
    sweep(k, [[.4, 1.43, 0], [.56, 1.24, .0], [.6, 1.06, .06], [.6, .92, .24]], [.125, .13, .1, .1], sk, 7); k.metal(.6, () => { loft(k, [[1.38, .2, .19, .5], [1.5, .17, .17, .5], [1.58, .06, .06, .48]], ir, { flat: true, seg: 6 }); spike(k, [.52, 1.55, 0], [.68, 1.76, 0], .05, go); spike(k, [.62, 1.46, 0], [.82, 1.54, 0], .045, go); }); claw(k, .6, .86, .3, .1, dk, bk, 3, .6);
    if (s < 0) hold(k, .6, .86, .34, .8, -.4, () => { k.rod([0, -.18, 0], [0, .14, 0], .03, .03, bk, 5); k.metal(.6, () => k.box(.36, .07, .1, 0, .12, 0, go, { top: [1.15, .7] })); k.glow(1.55, () => { blade(k, .18, .085, .035, .95, fr, .3, .9); }); k.glow(1.5, () => { spike(k, [.04, .4, 0], [.2, .74, 0], .055, '#ff4a10'); spike(k, [.04, .66, 0], [.18, 1.02, 0], .05, ye); spike(k, [-.04, .5, 0], [-.18, .86, 0], .05, '#ff4a10'); }); });
  });
};
CM.dragon = k => {
  const g = '#3f8f5f', dk = '#2a6348', be = '#e3c987', bn = '#efe3c4', wg = '#c9683a', w2 = '#e08a4a', bk = '#25302c';
  k.part(M.BODY, 0, .85, 0, () => {
    sweep(k, [[0, .84, -.62], [0, .85, -.42], [0, .86, -.05], [0, .92, .32], [0, 1.02, .55]], [.13, .22, .3, .29, .19], g, 9, { sq: [1, .92] }); loft(k, [[.53, .1, .3, 0, -.04], [.6, .2, .48, 0, .0], [.7, .24, .56, 0, .04]], be, { seg: 8 });
    for (let i = 0; i < 6; i++) k.push(0, 1.06 + (i > 3 ? (i - 3) * .05 : 0) - (i < 1 ? .1 : 0), -.52 + i * .2, 0, [.35, 1, 1], -.35).cone(.09, .2, 4, 0, 0, 0, wg).pop();
    bi(k, () => { k.ball(.15, .2, .78, -.32, dk, [.8, 1.1, 1.2], JO); sweep(k, [[.24, .74, -.3], [.3, .54, -.2], [.28, .44, -.4]], [.11, .075, .05], g, 5); claw(k, .28, .42, -.43, .06, dk, bn, 3, .9); k.ball(.12, .22, .82, .34, dk, [.8, 1.1, 1.1], JO); sweep(k, [[.25, .8, .36], [.33, .6, .36], [.3, .5, .5]], [.09, .06, .045], g, 5); claw(k, .3, .48, .52, .055, dk, bn, 3, .9); });
  });
  k.part(M.TAIL, 0, .84, -.55, () => { sweep(k, [[0, .84, -.55], [0, .78, -.95], [0, .74, -1.35], [0, .8, -1.75], [0, .9, -2.0]], [.17, .125, .085, .045, .02], [g, g, dk, dk], 6); for (let i = 0; i < 4; i++) k.push(0, .92 - i * .05, -.72 - i * .26, 0, [.35, 1, 1], -.5).cone(.07 - i * .008, .15, 4, 0, 0, 0, wg).pop(); k.sheet([[0, .86, -1.88], [.17, .95, -2.02], [0, 1.0, -2.36], [-.17, .95, -2.02]], wg); });
  k.part(M.HEAD, 0, 1.0, .45, () => {
    sweep(k, [[0, .98, .42], [0, 1.18, .68], [0, 1.4, .8], [0, 1.52, .98]], [.2, .145, .125, .12], g, 7); sweep(k, [[0, .84, .52], [0, 1.04, .77], [0, 1.27, .91], [0, 1.4, 1.02]], [.1, .1, .09, .08], be, 5); for (let i = 0; i < 3; i++) k.push(0, 1.2 + i * .14, .56 + i * .1, 0, [.35, 1, 1], -.8).cone(.065, .16, 4, 0, 0, 0, wg).pop();
    k.ball(.17, 0, 1.57, 1.06, g, [1.02, .9, 1.15], MI); k.box(.2, .13, .34, 0, 1.52, 1.32, g, { top: [.7, .85], bevel: .04 }); k.box(.17, .06, .34, 0, 1.4, 1.26, dk, { rx: .3 }); k.glow(1.6, () => k.box(.13, .04, .26, 0, 1.475, 1.25, '#ff7a20', { rx: .2 }));
    bi(k, () => { horn(k, [[.1, 1.68, .98], [.18, 1.82, .78], [.17, 1.86, .5]], .06, bn); horn(k, [[.15, 1.56, .96], [.27, 1.58, .8], [.3, 1.55, .65]], .04, bn, 4); eye(k, .125, 1.62, 1.16, .042, '#ffd21f', 2.2, [.7, 1, 1.1]); k.box(.08, .04, .2, .11, 1.665, 1.14, dk, { rx: .2, rz: -.3 }); k.ball(.028, .055, 1.645, 1.47, bk, [1, .7, 1], { seg: 5, rings: 3 }); for (const z of [1.32, 1.45]) k.cone(.02, .075, 3, .085, 1.53, z, bn, { rx: PI }); });
  });
  bi(k, s => k.part(s > 0 ? M.WING_L : M.WING_R, .18, 1.05, .1, () => batWing(k, { sh: [.15, 1.02, .12], el: [.72, 1.32, .16], wr: [1.18, 1.36, .4], tips: [[2.15, 1.28, .12], [2.02, 1.12, -.58], [1.45, 1.02, -1.02]], back: [.17, .95, -.45], bone: dk, skin: wg, skin2: w2, r: .055 }), 3.4));
};
CM.siege = k => {
  const w = '#7a5433', w2 = '#5d3f28', ir = '#59616b', ir2 = '#9aa5ae', red = '#a02c26', sk = '#6f9a45', dk = '#4c7030', bn = '#eadfc2', rope = '#c2a368';
  k.move(M.STATIC);
  bi(k, () => {
    k.box(.16, .18, 2.3, .42, .44, 0, w); k.metal(.5, () => { k.cone(.13, .3, 4, .42, .53, 1.14, ir, { rx: PI / 2 }); }); k.beam([.42, .58, -.35], [.42, 1.32, .12], .11, w); k.beam([.42, .58, .62], [.42, 1.32, .16], .11, w); k.metal(.5, () => k.cyl(.12, .12, .16, 6, .36, 1.28, .14, ir, { rz: -PI / 2 }));
    for (const z of [-.72, .72]) { k.push(.62, .4, z, 0, 1, 0, -PI / 2); k.cyl(.4, .4, .12, 10, 0, -.06, 0, w2); k.metal(.5, () => { loft(k, [[-.075, .415, .415], [.075, .415, .415]], ir, { seg: 10, open: true, flat: true }); k.cone(.1, .16, 4, 0, .06, 0, ir2); }); k.box(.72, .03, .09, 0, .055, 0, w, { nobottom: true }); k.box(.09, .03, .72, 0, .058, 0, w, { nobottom: true }); k.pop(); }
  });
  for (const z of [-.95, -.1, .85]) k.box(1.0, .12, .14, 0, .47, z, w2); k.rod([-.5, 1.28 + .06, .14], [.5, 1.34, .14], .05, .05, ir, 6); k.box(.86, .12, .12, 0, 1.0, .5, w2, { rx: -.5 });
  k.box(.98, .5, .06, 0, .5, 1.02, w, { rx: -.12, top: [.9, 1] }); k.metal(.5, () => { for (const x of [-.3, 0, .3]) k.cone(.05, .26, 4, x, .72 + (x ? 0 : .06), 1.03, ir2, { rx: 1.35 }); }); k.ball(.13, 0, 1.12, .98, bn, [1, .95, 1], JO); k.box(.13, .07, .1, 0, .97, 1.02, bn); for (const s of [-1, 1]) { k.ball(.034, s * .05, 1.12, 1.09, '#1c1512', [1, 1, .6], { seg: 5, rings: 3 }); horn(k, [[s * .1, 1.18, .98], [s * .27, 1.24, .98], [s * .3, 1.4, 1.02]], .045, bn, 4); }
  k.rod([.42, .6, -1.0], [.42, 2.0, -1.0], .03, .025, w2, 5); k.part(M.FLAG, .42, 1.9, -1.0, () => { for (let i = 0; i < 4; i++) { const z = -1.0 - i * .16, h = .23 - i * .035; k.sheet([[.42, 1.9 - h + .02, z], [.42, 1.9 - h + .05, z - .16], [.42, 1.88 + h - .06, z - .16], [.42, 1.88 + h, z]], i % 2 ? '#8a2320' : red); } }); k.push(0, .56, -.55); k.cyl(.12, .12, .8, 5, -.4, .06, 0, rope, { rz: -PI / 2 }); k.pop();
  // Wurfarm: Ruhelage nach vorn oben; Ausholen (-2.3) legt ihn nach hinten, dann schnellt er vor
  k.part(M.ARM_R, 0, 1.34, .14, () => { const P = (t, u = 0) => [0, 1.34 + t * .87 - u * .5, .14 + t * .5 + u * .87]; k.beam(P(-.42), P(1.2), .13, w, .15); k.metal(.5, () => { k.beam(P(.12), P(.2), .17, ir, .19); k.beam(P(.8), P(.88), .16, ir, .18); }); k.beam(P(-.62), P(-.3), .42, ir, .34); k.push(...P(1.28), 0, 1, .52 + PI / 2); loft(k, [[-.08, .13, .13], [.02, .27, .27], [.14, .31, .31]], w2, { seg: 8, flat: true, dbl: true }); k.blob(.24, 0, .2, 0, '#8d9298', [1, .95, 1], .14, LO); k.pop(); }, .12);
  // zwei Ork-Bediener schieben hinten
  bi(k, s => { k.push(.95, 0, -.95, -.15, .82); 
    legs(k, .12, .5, () => { sweep(k, [[.12, .54, 0], [.15, .3, .05], [.15, .06, -.02]], [.12, .1, .08], '#574334', 4); k.box(.16, .1, .28, .15, 0, .05, w2); });
    k.part(M.BODY, 0, .5, 0, () => { loft(k, [[.46, .2, .17], [.72, .29, .23, 0, .06], [1.02, .34, .23, 0, .14], [1.14, .17, .15, 0, .15]], [s > 0 ? red : '#5b3a24', sk, sk], { seg: 7 }); k.metal(.5, () => loft(k, [[.98, .2, .2, .24, .12], [1.12, .12, .12, .22, .12]], ir, { seg: 6, flat: true })); });
    k.part(M.HEAD, 0, 1.1, .15, () => { k.ball(.19, 0, 1.24, .24, sk, [1.05, 1, 1], LO); k.box(.26, .12, .18, 0, 1.08, .3, sk); if (s > 0) k.metal(.5, () => { loft(k, [[1.29, .22, .22, 0, .23], [1.42, .13, .14, 0, .22], [1.48, 0, 0, 0, .22]], ir, { seg: 7, flat: true }); }); else sweep(k, [[0, 1.4, .22], [0, 1.56, .14], [0, 1.42, 0]], [.06, .07, 0], '#2a1d18', 5); for (const q of [-1, 1]) { eye(k, q * .075, 1.27, .4, .03, '#ffcf3a', 2); k.cone(.025, .12, 4, q * .09, 1.14, .4, bn); k.sheet([[q * .17, 1.27, .2], [q * .38, 1.34, .12], [q * .17, 1.15, .2]], sk); } });
    for (const q of [1, -1]) sweep(k, [[q * .3, 1.02, .14], [q * .34, .86, .36], [q * .2 - .12, .82, .62]], [.085, .08, .07], sk, 4); k.pop(); });
};
CM.shadow = k => {
  const ar = '#2f2a48', ar2 = '#4a4270', ed = '#8d84b8', vi = '#8a3cff', ho = '#1f1b30', cl = '#4b1f78', in2 = '#0d0a16', st = '#a9a6c8';
  for (const [z, f] of [[.4, 1], [-.46, 0]]) bi(k, s => k.part((s > 0) === !!f ? M.LEG_L : M.LEG_R, .15, .88, z, () => { sweep(k, [[.15, .95, z], [.17, .66, z + .05], [.17, .5, z + (f ? .05 : -.08)], [.17, .1, z]], [.13, .09, .06, .055], ho, 4); k.metal(.5, () => loft(k, [[.44, .075, .075, .17, z + (f ? .05 : -.06)], [.62, .1, .1, .17, z + .04]], ar2, { seg: 4, flat: true })); k.glow(1.4, () => loft(k, [[.1, .13, .13, .17, z - .02], [.2, .06, .06, .17, z]], vi, { seg: 5, jag: .05, flat: true, open: true })); k.cyl(.07, .09, .11, 5, .17, 0, z + .02, '#5a5480'); }, .8));
  k.part(M.BODY, 0, .95, 0, () => {
    sweep(k, [[0, 1.0, -.72], [0, 1.02, -.5], [0, .98, -.05], [0, 1.0, .35], [0, 1.08, .58]], [.13, .27, .28, .28, .18], ho, 7); k.metal(.5, () => { loft(k, [[.86, .32, .1, 0, .54], [1.1, .25, .1, 0, .6], [1.24, .14, .1, 0, .58]], ar2, { seg: 6, flat: true }); k.cone(.045, .22, 4, 0, 1.05, .66, ed, { rx: 1.4 }); });
    k.box(.36, .09, .42, 0, 1.24, -.08, '#4d3040', { top: [.8, .9] });
    bi(k, () => { sweep(k, [[.14, 1.34, -.05], [.33, 1.18, .18], [.36, .86, .1]], [.13, .115, .08], ar, 5); k.metal(.6, () => { k.cone(.09, .18, 5, .35, 1.13, .2, ed, { rx: 1.2 }); k.box(.12, .1, .28, .36, .74, .15, ar2, { top: [.7, .6], oz: -.05 }); }); });
    k.metal(.55, () => { loft(k, [[1.28, .19, .16], [1.42, .2, .16], [1.66, .3, .21], [1.8, .24, .17], [1.86, .12, .11]], [ar, ar2, ar2, ar], { seg: 8, flat: true }); }); gem(k, 0, 1.64, .2, .055, .16, vi, 1.7, { seg: 4 }); k.metal(.5, () => bi(k, () => k.beam([.03, 1.58, .2], [.24, 1.76, .14], .03, ed)));
  });
  bi(k, () => drape(k, line([.22, 1.12, .52], [.24, 1.12, -.66], 5), line([.36, .52, .56], [.38, .56, -.78], 5), 2, cl, { jag: .13, amp: .7, inner: in2 }));
  drape(k, line([.24, 1.78, -.12], [-.24, 1.78, -.12], 5), line([.42, .95, -1.1], [-.42, .95, -1.1], 5), 2, cl, { jag: .18, fold: .04, inner: '#2c1048' });
  k.part(M.TAIL, 0, 1.08, -.72, () => k.glow(1.25, () => { sweep(k, [[0, 1.08, -.7], [0, 1.02, -.95], [0, .72, -1.12], [0, .45, -1.1]], [.06, .1, .09, 0], vi, 5, { flat: true }); }));
  k.part(M.HEAD, 0, 1.1, .5, () => {
    sweep(k, [[0, 1.05, .48], [0, 1.32, .72], [0, 1.55, .84]], [.2, .14, .11], ho, 6, { sq: [1.15, .8] }); sweep(k, [[0, 1.6, .8], [0, 1.52, 1.0], [0, 1.38, 1.24]], [.115, .105, .06], ho, 6); k.metal(.55, () => { k.box(.16, .08, .36, 0, 1.55, 1.02, ar2, { rx: .55, top: [.6, .9] }); horn(k, [[0, 1.64, .98], [0, 1.82, 1.1], [0, 2.0, 1.14]], .04, ed, 4); });
    bi(k, () => { eye(k, .1, 1.55, .99, .034, '#c03cff', 2.6, [.6, 1, 1.2]); k.cone(.035, .13, 4, .065, 1.66, .8, ho); }); k.glow(1.35, () => { for (let i = 0; i < 5; i++) { const t = i / 4; k.push(0, 1.7 - t * .44, .74 - t * .28, 0, [.3, 1, 1], -.95).cone(.1, .28, 4, 0, 0, 0, i % 2 ? vi : '#6a2bd0').pop(); } });
  });
  k.part(M.HEAD, 0, 1.84, 0, () => {
    k.metal(.55, () => { loft(k, [[1.84, .15, .15, 0, .02], [1.98, .175, .19, 0, .02], [2.12, .165, .18, 0, .0], [2.24, .06, .07, 0, -.03]], ar2, { seg: 8, flat: true }); k.box(.04, .32, .05, 0, 1.86, .19, ed, { top: [1, .7], oz: -.03 }); bi(k, () => horn(k, [[.14, 2.1, 0], [.3, 2.16, -.03], [.36, 2.36, .0], [.3, 2.5, .06]], .055, ed)); });
    k.box(.25, .07, .06, 0, 2.0, .165, in2); for (const s of [-1, 1]) eye(k, s * .07, 2.035, .2, .034, '#c03cff', 2.8, [1.5, .7, .5]); k.push(0, 2.2, -.06, 0, [.35, 1, 1], -.5).glow(1.3, () => k.cone(.1, .4, 5, 0, 0, 0, vi)).pop();
  }, .7);
  arms(k, .32, 1.72, s => {
    sweep(k, [[.3, 1.72, 0], [.45, 1.5, .05], [.45, 1.38, .3]], [.09, .085, .075], ar, 5); k.metal(.6, () => { loft(k, [[1.62, .19, .18, .4], [1.74, .18, .17, .38], [1.86, .06, .06, .32]], ar2, { seg: 6, flat: true }); horn(k, [[.46, 1.76, 0], [.6, 1.86, 0], [.62, 2.02, 0]], .05, ed, 4); fist(k, .45, 1.38, .36, .07, ar2); });
    if (s < 0) hold(k, .45, 1.38, .38, .85, -.55, () => { k.rod([0, -.2, 0], [0, .14, 0], .028, .028, cl, 5); k.metal(.6, () => { k.extrude([[-.24, .2], [-.05, .1], [.05, .1], [.24, .2], [.04, .18], [-.04, .18]], .07, 0, 0, 0, ed); }); k.metal(.7, () => blade(k, .16, .08, .03, 1.15, st, .25, .85)); k.glow(1.7, () => blade(k, .18, .03, .04, .95, vi, .3, .6)); });
    else { k.push(.56, 1.42, .3, .9, 1, PI / 2); k.metal(.5, () => { k.extrude([[-.2, .26], [-.24, -.02], [0, -.42], [.24, -.02], [.2, .26], [0, .32]].reverse(), .06, 0, 0, 0, ar2, { rx: -PI / 2 }); }); k.pop(); }
  });
};
// ══════════ Bosse ══════════
/** Sichelklinge aus äußerer/innerer Kante */
const crescent = (k, out, inn, d, col) => { for (let i = 0; i < out.length - 1; i++) k.extrude([inn[i], inn[i + 1], out[i + 1], out[i]], d, 0, 0, 0, col); };
const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) fn(i / n * PI * 2 + off, i); };
const jewel = (k, x, y, z, r, col, set = '#e0b040') => { k.metal(.7, () => k.ball(r * 1.35, x, y, z - r * .3, set, [1, 1, .5], LO)); k.glow(1.3, () => k.ball(r, x, y, z, col, [1, 1, .7], { seg: 6, rings: 4, smooth: false })); };
CM.b_gruk = k => {
  const sk = '#7bb04a', dk = '#557f31', li = '#a5cc6c', go = '#e8b52e', g2 = '#b9821c', red = '#b3222e', r2 = '#7a1522', er = '#f6f0e2', lea = '#6b4526', bn = '#f6ecd0';
  legs(k, .3, .46, () => { sweep(k, [[.28, .56, 0], [.36, .34, .06], [.36, .16, .02]], [.24, .2, .14], '#6a3f7a', 8); k.metal(.6, () => sweep(k, [[.36, .23, .03], [.36, .17, .02]], .17, go, 8, { flat: true })); loft(k, [[0, .16, .27, .38, .1], [.1, .16, .25, .38, .08], [.2, .13, .15, .37, .02]], lea, { seg: 8 }); horn(k, [[.38, .1, .33], [.39, .13, .45], [.38, .24, .5]], .07, lea); k.metal(.7, () => k.ball(.035, .38, .26, .5, go, [1, 1, 1], LO)); });
  k.part(M.BODY, 0, .55, 0, () => {
    loft(k, [[.42, .34, .3], [.55, .56, .52, 0, .06], [.78, .68, .64, 0, .12], [1.0, .64, .58, 0, .1], [1.2, .52, .42, 0, .02], [1.34, .34, .28]], ['#6a3f7a', sk, sk, sk, sk], { seg: 14 }); k.ball(.5, 0, .82, .3, li, [1.02, .92, .96], { seg: 12, rings: 7 }); k.ball(.035, 0, .74, .775, dk, [1, 1.2, .5], LO); bi(k, () => k.ball(.2, .23, 1.13, .36, sk, [1.15, .75, .75], MI));
    k.metal(.5, () => loft(k, [[.47, .5, .47, 0, .06], [.6, .6, .58, 0, .08]], g2, { open: true, flat: true, seg: 14 })); k.metal(.7, () => { loft(k, [[.42, .14, .05, 0, .68], [.5, .18, .06, 0, .7], [.62, .18, .06, 0, .68], [.7, .1, .04, 0, .66]], go, { seg: 8, flat: true }); }); jewel(k, 0, .56, .76, .065, '#ff2f4a');
    for (let i = 0; i < 9; i++) { const t = i / 8, a = (t - .5) * 2.3, y = 1.27 - Math.cos(a) * .27; k.metal(.7, () => k.torus(.062, .02, Math.sin(a) * .47, y, .36 + Math.cos(a) * .22, go, { seg: 7, tube: 4, rx: 1.2, rz: a * .6 })); } k.metal(.7, () => { k.cyl(.13, .13, .05, 10, 0, .92, .72, go, { rx: PI / 2 - .1 }); }); jewel(k, 0, .925, .785, .06, '#38e07a');
    // Hermelinkragen
    loft(k, [[1.13, .7, .56, 0, -.05], [1.25, .68, .53, 0, -.07], [1.38, .5, .4, 0, -.08], [1.44, .34, .27, 0, -.07]], er, { seg: 16, wave: .06, jag: .05 }); ring(9, (a, i) => { if (Math.cos(a) < .8) k.ball(.035, Math.sin(a) * .69, 1.25 - (i % 2) * .05, -.06 + Math.cos(a) * .55, '#231a1c', [.7, 1.6, .7], JO); }, .35);
    // Goldsack auf dem Rücken
    k.push(-.3, .78, -.58, .3, 1, 0, .25); k.blob(.36, 0, .16, 0, '#9a7444', [1, 1.05, .85], .08, { seg: 9, rings: 6 }); k.torus(.13, .035, 0, .5, 0, '#c9a45a', { seg: 8, tube: 4 }); loft(k, [[.5, .11, .11], [.62, .2, .19]], '#9a7444', { seg: 9, jag: 0, wave: .1, open: true, dbl: true }); k.metal(.7, () => { for (let i = 0; i < 9; i++) k.cyl(.065, .065, .022, 7, Math.sin(i * 2.4) * .1, .56 + i * .012, Math.cos(i * 2.4) * .1, i % 2 ? go : '#ffd65a', { rx: .5 * Math.sin(i * 3), rz: .6 * Math.cos(i * 5) }); }); k.pop();
  });
  drape(k, [[.62, 1.24, -.05], [.45, 1.28, -.4], [.2, 1.3, -.5], [-.1, 1.3, -.52], [-.4, 1.28, -.42], [-.62, 1.24, -.05]], [[.98, .12, -.35], [.7, .05, -.95], [.25, .04, -1.15], [-.2, .04, -1.15], [-.7, .05, -.95], [-.98, .12, -.35]], 5, (j, i) => j ? red : er, { inner: r2, bulge: .06, fold: .05 });
  k.part(M.HEAD, 0, 1.38, .05, () => {
    k.ball(.36, 0, 1.64, .12, sk, [1.18, .92, 1], { seg: 12, rings: 8 }); k.ball(.27, 0, 1.44, .24, sk, [1.35, .62, .9], { seg: 10, rings: 6 }); k.ball(.2, 0, 1.36, .24, li, [1.35, .55, .9], MI);
    k.box(.42, .085, .06, 0, 1.455, .445, '#3a1218', { top: [1.12, 1] }); for (let i = -3; i < 4; i++) { const gld = i === 1 || i === -2; (gld ? f => k.metal(.7, f) : f => f())(() => k.cone(.034, .085 + (Math.abs(i) === 3 ? .06 : 0), 4, i * .062, i % 2 ? 1.462 : 1.455, .485 - i * i * .006, gld ? go : bn)); }
    sweep(k, [[0, 1.72, .42], [0, 1.68, .6], [.0, 1.58, .74], [0, 1.52, .74]], [.07, .1, .085, .03], dk, 8); k.ball(.03, .05, 1.71, .64, '#3f6024', [1, 1, 1], JO); k.ball(.024, -.06, 1.6, .74, '#3f6024', [1, 1, 1], JO);
    bi(k, s => {
      k.sheet([[.34, 1.76, .1], [.78, 1.92, -.02], [1.08, 1.86, -.14], [.74, 1.66, -.04], [.36, 1.5, .08]], sk); k.sheet([[.36, 1.7, .115], [.74, 1.85, 0], [.98, 1.84, -.11], [.72, 1.7, -.02], [.38, 1.55, .1]], '#c98a6a'); k.metal(.7, () => { k.torus(.075, .018, .8, 1.63, -.05, go, { seg: 8, tube: 4, rx: PI / 2 }); k.torus(.06, .015, .62, 1.55, 0, go, { seg: 8, tube: 4, rx: PI / 2 }); });
      k.ball(.085, .15, 1.74, .41, '#f7f3da', [1.15, 1, .7], MI); eye(k, .15, 1.735, .465, .045, '#ffc21a', 1.6, [1, 1, .5]); k.ball(.02, .145, 1.735, .492, '#1c1006', [.8, 1.6, .5], JO); k.box(.24, .06, .1, .16, 1.81, .4, dk, { rz: .3, top: [.9, .8] }); k.ball(.06, .16, 1.66, .43, dk, [1.3, .5, .6], LO); if (s < 0) k.metal(.7, () => k.torus(.105, .014, .15, 1.74, .475, go, { seg: 12, tube: 4, rx: PI / 2 }));
    });
    // Krone
    k.metal(.7, () => { loft(k, [[1.9, .3, .29, 0, .06], [1.97, .315, .305, 0, .06], [2.02, .3, .29, 0, .06]], go, { seg: 14, open: true, flat: true, dbl: true }); ring(7, (a, i) => { k.push(Math.sin(a) * .3, 1.99, .06 + Math.cos(a) * .29, a); k.extrude([[-.1, 0], [.1, 0], [.05, .13], [0, .3 + (i ? 0 : .06)], [-.05, .13]], .035, 0, 0, 0, i % 2 ? go : '#f2c84a', { rx: .16 }); k.ball(.03, 0, .32 + (i ? 0 : .06), .05, '#fff0b0', [1, 1, 1], JO); k.pop(); }); }); ring(7, (a, i) => k.push(0, 0, .06, a).glow(1.3, () => k.ball(.036, 0, 1.96, .315, ['#ff2f4a', '#33c8ff', '#38e07a'][i % 3], [1, 1.2, .6], LO)).pop()); k.ball(.27, 0, 1.96, .06, red, [1, .75, 1], { seg: 10, rings: 5 });
  });
  arms(k, .58, 1.2, s => {
    sweep(k, [[.52, 1.2, 0], [.74, 1.0, .02], [.82, .82, .1], [.8, .74, .3]], [.18, .19, .14, .12], sk, 9); k.metal(.7, () => { k.push(.82, .82, .12, 0, 1, -.9); k.torus(.145, .03, 0, .03, 0, go, { seg: 9, tube: 4 }); k.pop(); }); fist(k, .8, .72, .42, .14, sk); k.metal(.7, () => k.torus(.05, .02, .87, .75, .53, go, { seg: 7, tube: 4, rx: PI / 2 })); jewel(k, .87, .8, .56, .03, '#b04cff');
    if (s < 0) hold(k, .8, .72, .44, .75, -.45, () => { k.rod([0, -.5, 0], [0, .82, 0], .04, .045, '#7a2f22', 8); k.metal(.7, () => { k.ball(.07, 0, -.52, 0, go, [1, 1, 1], LO); for (const y of [-.3, .2, .5]) k.torus(.05, .018, 0, y, 0, go, { seg: 8, tube: 4 }); loft(k, [[.76, .1, .1], [.84, .2, .2], [1.08, .24, .24], [1.2, .16, .16], [1.24, .07, .07]], go, { seg: 8, flat: true }); ring(8, a => { k.push(0, .98, 0, a); k.extrude([[.2, -.14], [.33, -.03], [.33, .05], [.2, .15]], .045, 0, 0, 0, g2); k.pop(); }); k.cone(.06, .2, 5, 0, 1.23, 0, '#ffe08a'); }); });
    else { k.push(.8, .74, .46, .4, 1, .75, 0); k.rod([0, -.12, 0], [0, .2, 0], .035, .03, bn, 6); k.ball(.045, -.03, -.13, 0, bn, [1, 1, 1], LO); k.ball(.045, .035, -.14, 0, bn, [1, 1, 1], LO); loft(k, [[.12, .06, .06], [.25, .16, .15], [.42, .19, .17], [.56, .12, .11], [.6, 0, 0]], ['#b56a2c', '#9a5220', '#b56a2c', '#c98242'], { seg: 9 }); k.ball(.08, .1, .46, .13, '#f0d8b0', [1, 1, .6], LO); k.pop(); }
  });
};
CM.b_morgath = k => {
  const b = '#dfe4d0', d = '#9da387', dk = '#1b211d', cl = '#26382f', c2 = '#16221d', gr = '#4dff7a', g2 = '#168244', ir = '#59635f', go = '#a8924a';
  k.part(M.ROBE, 0, 1.0, 0, () => { loft(k, [[.08, .62, .56, 0, -.06], [.35, .48, .42, 0, -.03], [.7, .32, .27], [1.02, .23, .18]], [c2, cl, cl], { seg: 20, wave: .1, jag: .13, dbl: true, inner: '#0c1210', open: true }); loft(k, [[.02, .5, .45, 0, -.06], [.5, .34, .3, 0, -.02]], '#3f5a48', { seg: 16, wave: .12, jag: .1, dbl: true, inner: dk, open: true }); });
  drape(k, line([-.12, 1.02, .2], [.12, 1.02, .2], 4), line([-.2, .12, .58], [.2, .12, .58], 4), 4, g2, { jag: .12, fold: .02, inner: c2 });
  k.part(M.BODY, 0, 1.0, 0, () => {
    loft(k, [[.94, .16, .11], [1.02, .27, .2], [1.1, .25, .16], [1.14, .13, .1]], b, { seg: 10 }); k.metal(.5, () => loft(k, [[.97, .285, .22], [1.05, .295, .23]], go, { open: true, flat: true, seg: 12 })); k.ball(.08, 0, 1.0, .235, b, [1, 1.05, .8], MI); for (const s of [-1, 1]) eye(k, s * .032, 1.01, .3, .02, gr, 2);
    sweep(k, [[0, 1.08, -.05], [0, 1.3, -.08], [0, 1.72, -.02]], .06, d, 6); for (let i = 0; i < 5; i++) k.box(.14, .05, .1, 0, 1.12 + i * .1, -.1, b, { top: [.7, .6] });
    for (const [y, r] of [[1.2, .2], [1.3, .265], [1.4, .31], [1.5, .32], [1.6, .28]]) bi(k, () => sweep(k, [[.03, y + .06, -.1], [r * .85, y + .04, -.1], [r * 1.05, y - .01, .06], [r * .6, y - .07, .2], [.05, y - .06, .235]], [.026, .032, .034, .03, .024], b, 5)); k.box(.08, .42, .045, 0, 1.17, .23, d, { top: [1.4, 1] });
    k.glow(1.6, () => { k.ball(.12, 0, 1.38, .06, gr, [1, 1.1, 1], MI); }); k.part(M.FLAME, 0, 1.36, .05, () => k.glow(1.5, () => { k.cone(.12, .36, 6, 0, 1.36, .05, g2); k.cone(.07, .26, 5, 0, 1.4, .1, gr); }));
    bi(k, () => { sweep(k, [[0, 1.68, .1], [.2, 1.72, .08], [.42, 1.7, 0]], .04, b, 6); k.push(.5, 1.7, 0, .4, 1, 0, -.15); k.ball(.2, 0, .04, 0, b, [1, .9, 1.1], { seg: 9, rings: 6 }); k.box(.2, .1, .12, 0, -.17, .14, d, { top: [1.15, 1] }); for (const s of [-1, 1]) { k.ball(.052, s * .075, .02, .17, dk, [1.1, 1, .6], LO); eye(k, s * .075, .02, .2, .024, gr, 2); } k.cone(.025, .05, 3, 0, -.09, .2, dk); for (let i = -2; i < 3; i++) k.box(.024, .045, .02, i * .035, -.115, .2, '#f5f3e2'); horn(k, [[.1, .16, 0], [.26, .26, -.04], [.3, .46, -.02], [.24, .6, .04]], .055, d, 6); k.pop(); });
    // Knochenfächer im Rücken
    for (let i = 0; i < 4; i++) bi(k, () => { const a = .28 + i * .42, L = 1.05 - i * .12; horn(k, [[Math.sin(a) * .1, 1.55, -.16], [Math.sin(a) * L * .55, 1.55 + Math.cos(a) * L * .5, -.36], [Math.sin(a) * L * .95, 1.6 + Math.cos(a) * L * .85, -.32], [Math.sin(a) * L * .98, 1.64 + Math.cos(a) * L * 1.1, -.16]], .06, i % 2 ? d : b, 6); });
  });
  drape(k, line([.4, 1.7, -.14], [-.4, 1.7, -.14], 8), line([.75, .1, -.75], [-.75, .1, -.75], 8), 5, cl, { jag: .22, fold: .05, inner: '#12402a', bulge: -.05 });
  k.part(M.HEAD, 0, 1.76, 0, () => {
    k.ball(.23, 0, 2.02, .02, b, [1, 1.1, 1.08], { seg: 12, rings: 8 }); k.box(.27, .14, .2, 0, 1.8, .11, b, { top: [1.2, 1.1], bevel: .03 }); bi(k, () => { k.ball(.06, .15, 1.88, .14, b, [1, .7, 1], LO); k.beam([.15, 1.84, .1], [.12, 1.68, .13], .045, d); }); k.box(.24, .08, .2, 0, 1.64, .13, d, { top: [1.05, 1], bevel: .025 }); horn(k, [[0, 1.66, .2], [0, 1.54, .24], [0, 1.44, .2]], .055, d); for (let i = -3; i < 4; i++) { k.box(.028, .065, .02, i * .036, 1.755, .225 - i * i * .003, '#fbf8e6', { top: [1, 1] }); k.box(.026, .045, .02, i * .034, 1.712, .22 - i * i * .003, '#f1edd4'); }
    for (const s of [-1, 1]) { k.ball(.075, s * .092, 1.97, .2, dk, [1.15, 1, .7], MI); eye(k, s * .092, 1.97, .25, .036, gr, 2.6, [1, 1, .6]); k.box(.13, .045, .06, s * .1, 2.03, .225, b, { rz: s * .35 }); k.glow(1.4, () => spike(k, [s * .15, 1.99, .22], [s * .3, 2.14, .1], .025, gr)); } k.cone(.036, .085, 3, 0, 1.84, .25, dk);
    k.metal(.5, () => { loft(k, [[2.1, .238, .255, 0, .02], [2.17, .235, .25, 0, .02]], go, { open: true, flat: true, seg: 12, dbl: true }); }); ring(9, (a, i) => { const h = .3 + (i % 2 ? .02 : .16) + (i ? 0 : .12); horn(k, [[Math.sin(a) * .21, 2.13, .02 + Math.cos(a) * .23], [Math.sin(a) * .29, 2.13 + h * .5, .02 + Math.cos(a) * .31], [Math.sin(a) * .25, 2.13 + h, .02 + Math.cos(a) * .27]], .045, i % 2 ? d : b, 5); }); jewel(k, 0, 2.135, .285, .04, gr, go);
  });
  arms(k, .44, 1.64, s => {
    sweep(k, [[.44, 1.64, 0], [.58, 1.42, .02], [.64, 1.24, .05]], [.055, .036, .05], b, 6); k.ball(.06, .64, 1.23, .06, b, [1, 1, 1], LO); sweep(k, [[.62, 1.22, .06], [.61, 1.12, .24], [.6, 1.06, .38]], [.04, .026, .036], b, 5); sweep(k, [[.67, 1.22, .06], [.65, 1.14, .26], [.63, 1.07, .38]], [.03, .02, .03], d, 5);
    drape(k, [[.5, 1.56, -.08], [.66, 1.3, .0], [.68, 1.16, .2]], [[.56, 1.0, -.2], [.78, .72, -.05], [.78, .78, .22]], 2, cl, { jag: -.1, inner: c2, type: k.cur.t }); claw(k, .61, 1.05, .46, .06, d, b, 4, 1.2);
    if (s < 0) hold(k, .61, 1.05, .46, .2, -1.0, () => { for (let i = 0; i < 15; i++) k.cyl(.034, .046, .1, 6, 0, -.95 + i * .13, 0, i % 2 ? b : d); k.rod([0, -.98, 0], [0, 1.05, 0], .022, .022, dk, 5); k.ball(.1, 0, 1.02, 0, b, [1, 1, 1.1], MI); eye(k, .08, 1.04, .045, .025, gr); eye(k, .08, 1.04, -.045, .025, gr); k.metal(.7, () => { crescent(k, [[.02, 1.12], [.3, 1.2], [.6, 1.1], [.84, .84], [.96, .44]], [[.02, .96], [.28, 1.0], [.52, .92], [.75, .72], [.95, .43]], .045, '#93a39a'); }); k.glow(1.5, () => { const p = [[.04, .95], [.28, .985], [.515, .905], [.74, .705], [.95, .42]]; for (let i = 0; i < 4; i++) k.beam([...p[i], 0], [...p[i + 1], 0], .03, gr); }); horn(k, [[-.05, 1.05, 0], [-.22, 1.12, 0], [-.32, 1.02, 0]], .05, d); });
    else k.glow(1.5, () => { k.ball(.09, .61, 1.24, .52, gr, [1, 1, 1], MI); k.cone(.085, .28, 6, .61, 1.27, .52, g2); k.cone(.04, .16, 4, .67, 1.27, .5, gr, { rz: -.4 }); });
  });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.part(M.ORBIT, 0, 1.2, 0, () => { k.push(Math.sin(a) * 1.0, 1.0 + i * .18, Math.cos(a) * 1.0, a + PI / 2); k.ball(.1, 0, 0, 0, b, [1, 1, 1.1], LO); k.box(.1, .06, .08, 0, -.13, .05, d); eye(k, .04, 0, .09, .024, gr); eye(k, -.04, 0, .09, .024, gr); k.glow(1.4, () => k.cone(.08, .32, 5, 0, 0, -.04, g2, { rx: -1.4 })); k.pop(); }, .8, i); }
};
CM.b_ymira = k => {
  const sk = '#b4d9f2', gw = '#4d9fd8', g2 = '#2c6fb0', wh = '#f3fbff', ic = '#7ad4ff', i2 = '#38a8ee', hr = '#c4dcf6', si = '#b9c9de', lip = '#4a62b8';
  k.part(M.ROBE, 0, 1.02, 0, () => {
    loft(k, [[.03, .78, .74, 0, -.08], [.22, .58, .54, 0, -.05], [.55, .36, .33, 0, -.01], [.82, .27, .22], [1.02, .185, .145]], ['#bfe2f8', gw, gw, g2], { seg: 22, wave: .08, dbl: true, inner: g2, open: true });
    ring(13, (a, i) => { const x = Math.sin(a), z = Math.cos(a) - .06; shard(k, [x * .7, .0, z * .66], [x * (.9 + (i % 2) * .08), .28 + (i % 3) * .1, z * (.86 + (i % 2) * .08)], .055, i % 2 ? ic : i2, 1.2, 5); }); 
    for (let i = 0; i < 5; i++) { const t = i / 4; gem(k, 0, .84 - t * .52, .25 + t * .2, .035 + t * .012, .11 + t * .05, wh, 1.25, { seg: 4 }); }
  });
  k.part(M.BODY, 0, 1.02, 0, () => {
    loft(k, [[.98, .19, .15], [1.1, .18, .14], [1.25, .235, .18, 0, .02], [1.36, .25, .17, 0, .01], [1.45, .2, .13], [1.51, .085, .08], [1.62, .07, .07]], [g2, gw, gw, sk, sk, sk], { seg: 12 }); bi(k, () => k.ball(.105, .1, 1.29, .12, gw, [1, .95, .8], MI)); k.metal(.6, () => { loft(k, [[.98, .205, .165], [1.05, .2, .16]], si, { open: true, flat: true, seg: 12 }); }); jewel(k, 0, 1.02, .175, .045, '#3fd0ff', si); jewel(k, 0, 1.4, .165, .035, '#3fd0ff', si); k.metal(.6, () => bi(k, () => sweep(k, [[0, 1.4, .165], [.1, 1.46, .13], [.17, 1.5, .02]], .012, si, 4)));
    // Eiskragen
    for (let i = 0; i < 6; i++) bi(k, () => { const a = .3 + i * .36, L = .62 - i * .045; shard(k, [Math.sin(a) * .14, 1.42, -.1], [Math.sin(a) * L, 1.42 + Math.cos(a) * L * 1.1, -.26 + i * .03], .062 - i * .003, i % 2 ? i2 : ic, 1.22, 5); }); bi(k, () => { k.metal(.5, () => loft(k, [[1.36, .15, .14, .24], [1.45, .13, .12, .23], [1.52, .05, .05, .2]], si, { seg: 7, flat: true })); shard(k, [.27, 1.44, 0], [.46, 1.62, 0], .045, ic, 1.2); shard(k, [.32, 1.4, 0], [.52, 1.46, .02], .04, i2, 1.2); });
  });
  drape(k, line([.26, 1.46, -.12], [-.26, 1.46, -.12], 9), line([.95, .03, -1.15], [-.95, .03, -1.15], 9), 6, (j, i) => j ? (j > 3 ? '#e4f3ff' : '#bfe2fa') : wh, { fold: .05, jag: .1, inner: gw, bulge: .15 });
  k.part(M.HEAD, 0, 1.6, 0, () => {
    k.ball(.185, 0, 1.79, .03, sk, [.95, 1.12, .98], { seg: 12, rings: 8 }); loft(k, [[1.6, .05, .05, 0, .11], [1.66, .12, .11, 0, .08], [1.74, .165, .14, 0, .05]], sk, { seg: 10 }); k.cone(.022, .07, 4, 0, 1.745, .21, '#b8dbf2'); k.box(.07, .02, .02, 0, 1.69, .2, lip); k.box(.05, .016, .02, 0, 1.675, .197, '#3c64b0');
    bi(k, () => { k.ball(.056, .075, 1.8, .175, '#f4fbff', [1.35, .8, .6], LO); k.ball(.06, .075, 1.812, .168, '#1f3a78', [1.4, .85, .6], LO); eye(k, .075, 1.798, .207, .033, '#1590ff', 2.2, [1, 1, .5]); k.box(.1, .014, .025, .075, 1.832, .195, '#28447a', { rz: .22 }); k.box(.1, .016, .02, .078, 1.87, .185, '#a8c4e0', { rz: .3 }); k.sheet([[.17, 1.8, .03], [.31, 1.9, -.04], [.18, 1.73, .02]], sk); gem(k, .19, 1.69, .05, .02, .1, i2, 1.4, { seg: 4 }); });
    // Haar: Mittelscheitel + lange Zöpfe
    k.ball(.215, 0, 1.83, -.02, hr, [1.02, 1.08, 1], { seg: 12, rings: 7, rx: -.25 }); bi(k, () => { sweep(k, [[.1, 1.95, .1], [.175, 1.88, .1], [.19, 1.72, .04], [.18, 1.54, .04], [.2, 1.38, .15], [.2, 1.18, .19], [.19, .98, .2]], [.03, .05, .045, .045, .05, .045, 0], hr, 6); k.metal(.5, () => k.torus(.055, .015, .215, 1.18, .175, si, { seg: 7, tube: 4, rx: .1 })); });
    sweep(k, [[0, 1.98, -.1], [0, 1.8, -.24], [0, 1.45, -.28], [0, 1.1, -.36], [0, .75, -.5]], [.16, .19, .18, .13, 0], ['#a9c8ea', hr, '#a9c8ea', hr], 9, { sq: [.6, 1.2] });
    // Krone aus Eis
    k.metal(.6, () => { loft(k, [[1.92, .205, .205, 0, .0], [1.975, .205, .205, 0, -.01]], si, { open: true, flat: true, seg: 14, dbl: true }); }); ring(11, (a, i) => { const f = Math.cos(a) * .5 + .5, h = .16 + f * f * .38 + (i % 2 ? -.04 : .05); shard(k, [Math.sin(a) * .19, 1.94, Math.cos(a) * .19], [Math.sin(a) * .27, 1.96 + h, Math.cos(a) * .25], .042, i % 2 ? i2 : ic, 1.3, 5); }); jewel(k, 0, 1.95, .215, .035, '#2f8cff', si);
  });
  arms(k, .25, 1.42, s => {
    sweep(k, [[.24, 1.43, 0], [.35, 1.24, .02], [.4, 1.1, .1]], [.06, .055, .048], sk, 7); sweep(k, [[.4, 1.12, .08], [.43, 1.06, .2], [.44, 1.06, .36]], [.055, .075, .14], gw, 9); k.metal(.4, () => sweep(k, [[.44, 1.06, .34], [.44, 1.06, .37]], .148, '#dcefff', 9, { flat: true })); drape(k, [[.42, 1.02, .14], [.45, .96, .24], [.45, .94, .36]], [[.46, .62, .02], [.52, .42, .14], [.5, .56, .34]], 2, '#8fcdf2', { inner: g2, type: k.cur.t }); sweep(k, [[.44, 1.06, .36], [.44, 1.06, .375]], .12, '#1d4a80', 9); claw(k, .44, 1.06, .43, .045, sk, '#eafaff', 4, .5);
    if (s < 0) hold(k, .44, 1.06, .46, .18, -.35, () => { k.metal(.6, () => { k.rod([0, -.98, 0], [0, .78, 0], .02, .026, si, 7); for (const y of [-.4, .15, .7]) k.torus(.032, .014, 0, y, 0, i2, { seg: 7, tube: 4 }); k.torus(.2, .02, 0, 1.0, 0, si, { seg: 14, tube: 4, rx: PI / 2 }); }); ring(6, a => shard(k, [Math.sin(a) * .04, 1.0 + Math.cos(a) * .04, 0], [Math.sin(a) * .36, 1.0 + Math.cos(a) * .36, 0], .042, ic, 1.35, 4)); k.glow(1.6, () => k.ball(.08, 0, 1.0, 0, '#48c8ff', [1, 1, .8], { seg: 6, rings: 4, smooth: false })); shard(k, [0, 1.2, 0], [0, 1.55, 0], .05, wh, 1.25, 4); shard(k, [0, -.96, 0], [0, -1.05, 0], .03, ic); });
    else { ring(6, a => k.glow(1.4, () => k.beam([.44, 1.3, .5], [.44 + Math.sin(a) * .15, 1.3 + Math.cos(a) * .15, .5], .02, ic))); k.glow(1.6, () => k.ball(.045, .44, 1.3, .5, '#48c8ff', [1, 1, 1], LO)); }
  });
  for (let i = 0; i < 6; i++) { const a = i * 1.047, y = .55 + (i % 3) * .4; k.part(M.ORBIT, 0, 1, 0, () => { const x = Math.sin(a) * (1.15 + (i % 2) * .15), z = Math.cos(a) * (1.15 + (i % 2) * .15); shard(k, [x, y - .14, z], [x, y + .16, z], .06, i % 2 ? ic : wh, 1.35, 5); }, .7, i * 1.3); }
};
CM.b_ignar = k => {
  const ba = '#4a3f42', b2 = '#33292d', b3 = '#63545a', la = '#ff5a12', l2 = '#ffa01e', l3 = '#ffd23c', dr = '#a3260c';
  const slab = (w, h, d, x, y, z, c, o) => rock(k, w, h, d, x, y, z, c, { seg: 8, ...o }), hot = (fn, v = 1.35) => k.glow(v, fn);
  legs(k, .33, .66, () => { hot(() => sweep(k, [[.31, .72, 0], [.38, .42, .04], [.39, .12, .02]], [.18, .15, .16], la, 7)); slab(.46, .34, .44, .37, .44, .02, ba); slab(.36, .16, .16, .38, .4, .22, b3, { rx: -.1 }); slab(.56, .3, .66, .4, .0, .08, b2); for (let i = 0; i < 3; i++) k.box(.16, .13, .18, .24 + i * .165, 0, .42, b3, { top: [.75, .6], oz: -.03 }); vein(k, [[.24, .3, .4], [.36, .22, .43], [.5, .3, .39]], .03, l2); });
  k.part(M.BODY, 0, .7, 0, () => {
    hot(() => loft(k, [[.58, .34, .28], [.8, .42, .34, 0, .02], [1.1, .6, .42, 0, .04], [1.4, .7, .44, 0, .0], [1.62, .5, .36, 0, -.04]], [dr, la, la, la], { seg: 12 }));
    slab(.62, .26, .52, 0, .56, 0, b2); k.metal(.3, () => loft(k, [[.72, .42, .36], [.8, .44, .38]], '#6d5a4a', { seg: 10, flat: true, open: true }));
    // Panzerplatten mit Spalten
    bi(k, () => { slab(.48, .42, .3, .35, 1.2, .3, ba, { ry: .35, rz: .08 }); slab(.32, .24, .2, .24, .94, .32, b3, { ry: .25 }); slab(.3, .5, .56, .6, 1.02, .0, b2, { rz: -.2 }); slab(.5, .5, .3, .3, 1.14, -.34, ba, { ry: -.3 }); slab(.36, .3, .24, .24, .84, -.28, b2); vein(k, [[.2, 1.52, .37], [.33, 1.38, .47], [.28, 1.24, .47]], .025, l2); });
    // offenes Herz
    hot(() => k.ball(.17, 0, 1.24, .4, l3, [1, 1.15, .7], { seg: 8, rings: 5, smooth: false }), 1.7); k.metal(.35, () => ring(8, a => slab(.13, .13, .13, Math.sin(a) * .23, 1.18 + Math.cos(a) * .25, .44, b3, { rz: -a }))); vein(k, [[0, 1.0, .46], [.03, .88, .42], [-.03, .74, .39]], .045, l3);
    // Kraterschultern + Vulkanrücken
    k.push(0, 1.38, -.3, 0, 1, -.35); loft(k, [[-.1, .46, .32], [.2, .36, .28], [.46, .2, .17], [.52, .15, .13]], [b2, ba, b3], { seg: 10, flat: true, open: true }); hot(() => loft(k, [[.44, .15, .13], [.47, .02, .02]], l3, { seg: 8 }), 1.7); for (const a of [.6, 2.4, 4.0, 5.3]) vein(k, [[Math.sin(a) * .17, .5, Math.cos(a) * .15], [Math.sin(a) * .3, .32, Math.cos(a) * .25], [Math.sin(a + .15) * .39, .14, Math.cos(a + .15) * .31]], .04, la, 1.5); k.pop();
    k.part(M.FLAME, 0, 1.8, -.48, () => k.glow(1.5, () => { k.cone(.15, .55, 6, 0, 1.8, -.48, la); k.cone(.09, .4, 5, .06, 1.8, -.42, l2); k.cone(.08, .34, 5, -.08, 1.8, -.52, '#ff3a08'); k.cone(.05, .28, 5, 0, 1.82, -.46, l3); }));
    for (const [x, y, z, r] of [[.34, 1.72, -.3, -.4], [-.36, 1.7, -.28, .4], [.5, 1.56, -.32, -.8], [-.52, 1.54, -.3, .8]]) k.push(x, y - .1, z, 0, 1, -.4, r).cone(.09, .42, 5, 0, 0, 0, b2).pop();
  });
  k.part(M.HEAD, 0, 1.56, .12, () => {
    hot(() => k.ball(.2, 0, 1.7, .22, la, [1.1, 1, 1], MI)); slab(.5, .28, .42, 0, 1.76, .18, ba); k.box(.5, .12, .2, 0, 1.76, .34, b3, { top: [.8, .7], bevel: .04 }); slab(.48, .2, .4, 0, 1.44, .26, b2); bi(k, () => { slab(.16, .22, .2, .19, 1.62, .32, b3); horn(k, [[.2, 1.92, .16], [.42, 1.98, .12], [.54, 2.18, .18], [.46, 2.4, .3]], .11, b2, 7); hot(() => horn(k, [[.505, 2.16, .2], [.51, 2.26, .24], [.455, 2.42, .31]], .06, la, 5), 1.4); eye(k, .105, 1.725, .435, .05, l3, 2.8, [1.5, .75, .5]); k.box(.2, .07, .1, .12, 1.765, .42, b2, { rz: .38 }); horn(k, [[.13, 1.58, .44], [.16, 1.68, .5], [.14, 1.78, .5]], .04, b3); });
    hot(() => k.box(.3, .09, .05, 0, 1.575, .425, l2), 1.6); for (let i = -2; i < 3; i++) k.cone(.034, .09, 4, i * .065, i % 2 ? 1.575 : 1.665, .455, b2, i % 2 ? {} : { rx: PI }); k.part(M.FLAME, 0, 1.98, .1, () => k.glow(1.5, () => { for (const [x, z, h, c] of [[0, .16, .34, l2], [.09, .06, .28, la], [-.09, .08, .3, la], [0, -.04, .36, '#ff3a08']]) k.cone(.075, h, 5, x, 1.98, z, c); }));
  });
  arms(k, .74, 1.46, s => {
    hot(() => sweep(k, [[.64, 1.46, 0], [.88, 1.22, 0], [.95, .94, .06], [.93, .66, .2]], [.18, .17, .14, .17], la, 8)); slab(.58, .46, .54, .84, 1.32, 0, ba, { rz: -.25 }); k.cone(.1, .3, 5, .9, 1.7, 0, b2, { rz: -.35 }); k.cone(.08, .24, 5, 1.06, 1.6, .06, b3, { rz: -.8 }); k.cone(.07, .22, 5, 1.04, 1.6, -.14, b2, { rz: -.7, rx: -.4 }); vein(k, [[.7, 1.6, .22], [.84, 1.48, .27], [1.0, 1.54, .25]], .03, l2);
    slab(.24, .24, .3, 1.0, 1.02, .02, b2); 
    if (s < 0) { // rechte Hand: Magmahammer aus Obsidian
      slab(.46, .4, .46, .95, .56, .16, ba); fist(k, .94, .5, .34, .19, b2); hold(k, .94, .5, .36, .8, -.4, () => { k.rod([0, -.4, 0], [0, .9, 0], .05, .06, b2, 7); for (const y of [-.2, .22, .44]) k.metal(.4, () => k.torus(.065, .025, 0, y, 0, '#8a6a4a', { seg: 7, tube: 4 })); hot(() => k.box(.7, .34, .34, 0, .84, 0, la)); for (const x of [-.36, .36]) k.push(x, 1.01, 0, 0, 1, 0, x > 0 ? -PI / 2 : PI / 2).box(.5, .24, .5, 0, -.08, 0, ba, { bevel: .07, top: [.85, .85] }).pop(); k.metal(.3, () => { k.box(.2, .44, .44, 0, .79, 0, b2, { bevel: .05 }); }); k.cone(.09, .26, 5, 0, 1.22, 0, b3); for (const y of [.88, 1.1]) hot(() => k.box(.52, .03, .36, 0, y, 0, l3), 1.6); });
    } else { slab(.54, .46, .54, .96, .5, .18, ba); vein(k, [[.8, .78, .44], [.95, .68, .47], [1.08, .8, .43]], .03, l2); hot(() => k.ball(.16, .95, .4, .32, la, [1, 1, 1], LO)); for (let i = 0; i < 4; i++) { const x = .77 + i * .12; k.box(.105, .15, .22, x, .36, .42, b3, { top: [.9, .8] }); k.box(.1, .15, .13, x, .22, .48, b2, { top: [1, 1.2], rx: .3 }); } slab(.14, .2, .2, .72, .32, .34, b3); }
  });
};
CM.b_sylvana = k => {
  const sk = '#9cc06a', dk = '#6d8f45', dr = '#3f4a2a', d2 = '#2b2235', pu = '#5a3570', lf = '#6f9a35', l2 = '#a4c04a', wd = '#5b4430', w2 = '#7a5c3c', gl = '#9dff3a', hr = '#b9bfa8', mu = '#d3483a', bn = '#efe6cc';
  legs(k, .13, .3, () => { sweep(k, [[.13, .36, .02], [.15, .1, .04]], [.06, .05], '#c9c2a0', 6); for (const y of [.14, .24]) k.torus(.06, .014, .145, y, .035, pu, { seg: 7, tube: 4 }); loft(k, [[0, .08, .15, .16, .1], [.08, .075, .13, .16, .08], [.14, .06, .07, .155, .04]], d2, { seg: 7 }); horn(k, [[.16, .06, .22], [.17, .08, .34], [.17, .2, .4]], .05, d2); }, .9);
  k.part(M.ROBE, 0, .92, 0, () => {
    loft(k, [[.12, .56, .52, 0, -.06], [.4, .44, .42, 0, -.06], [.72, .3, .28, 0, -.03], [.94, .22, .19]], [d2, d2, pu], { seg: 18, wave: .1, jag: .1, dbl: true, inner: '#1a1422', open: true });
    // Blätterschichten
    for (let r = 0; r < 4; r++) ring(12 - r * 2, (a, i) => { const y = .34 + r * .17, R = .47 - r * .075, x = Math.sin(a) * R, z = Math.cos(a) * R * .93 - .05, o = 1.24; k.sheet([[x * .92, y + .16, z * .92], [x * 1.08 + Math.cos(a) * .075, y + .03, z * 1.08 - Math.sin(a) * .075], [x * o, y - .13, z * o], [x * 1.08 - Math.cos(a) * .075, y + .03, z * 1.08 + Math.sin(a) * .075]], [lf, dr, l2, '#55752c'][(i + r) % 4]); }, r * .3);
  });
  k.part(M.BODY, 0, .92, 0, () => {
    loft(k, [[.88, .23, .2], [1.02, .235, .21, 0, -.02], [1.2, .29, .24, 0, -.02], [1.36, .27, .22, 0, .04], [1.46, .13, .13, 0, .1]], [pu, pu, d2, sk], { seg: 12 }); k.ball(.24, 0, 1.3, -.14, d2, [1.15, 1, .85], MI); sweep(k, [[.25, .93, .1], [0, .88, .24], [-.25, .93, .1]], .035, w2, 5); sweep(k, [[.25, .93, -.1], [0, .92, -.24], [-.25, .93, -.1]], .035, w2, 5);
    // Kräuterbeutel, Fläschchen
    k.blob(.09, -.2, .82, .2, '#8a6a42', [1, 1.15, .9], .08, { seg: 7, rings: 5 }); for (const [x, c] of [[.12, '#ff5ad0'], [.22, '#4affc0']]) { k.glow(1.4, () => k.ball(.048, x, .8, .24 - (x > .2 ? .06 : 0), c, [1, 1.1, 1], LO)); k.cyl(.018, .022, .06, 5, x, .835, .24 - (x > .2 ? .06 : 0), '#d8e8e0'); }
    // Rankenschal + Knochenkette
    ring(11, (a, i) => { const x = Math.sin(a) * .3, z = Math.cos(a) * .24 + .02; k.sheet([[x * .8, 1.42, z * .8], [x * 1.1 + Math.cos(a) * .08, 1.33, z * 1.1 - Math.sin(a) * .08], [x * 1.4, 1.2 + (i % 2) * .05, z * 1.4], [x * 1.1 - Math.cos(a) * .08, 1.33, z * 1.1 + Math.sin(a) * .08]], i % 2 ? lf : dr); }); for (let i = 0; i < 7; i++) { const a = (i - 3) * .3; k.cone(.022, .09, 4, Math.sin(a) * .22, 1.29 - Math.cos(a) * .08, .23 + Math.cos(a) * .06, bn, { rx: PI }); }
    // Rabe auf der linken Schulter
    k.push(.33, 1.4, .02, -.4); k.ball(.085, 0, .1, 0, '#23222e', [.9, 1, 1.35], MI); k.ball(.06, 0, .21, .08, '#2d2c3c', [1, 1, 1.05], LO); k.cone(.026, .1, 4, 0, .21, .13, '#c9a23a', { rx: 1.7 }); k.sheet([[0, .1, -.08], [.07, .06, -.26], [0, .04, -.3], [-.07, .06, -.26]], '#191820'); bi(k, () => { k.sheet([[.075, .15, .04], [.11, .06, -.12], [.05, .02, -.2], [.07, .04, 0]], '#191820'); eye(k, .04, .225, .115, .014, '#ff4a3a', 2.4); k.rod([.03, .03, .01], [.03, -.03, .03], .01, .01, '#c9a23a', 4); }); k.pop();
  });
  drape(k, line([.26, 1.36, -.16], [-.26, 1.36, -.16], 7), line([.6, .16, -.72], [-.6, .16, -.72], 7), 4, dr, { jag: .18, fold: .05, inner: '#27301b', bulge: -.08 });
  k.part(M.HEAD, 0, 1.42, .1, () => {
    k.ball(.215, 0, 1.6, .16, sk, [1, 1.02, 1], { seg: 11, rings: 7 }); loft(k, [[1.32, .02, .03, 0, .36], [1.38, .07, .07, 0, .31], [1.46, .15, .13, 0, .22], [1.54, .2, .17, 0, .18]], sk, { seg: 9 }); horn(k, [[0, 1.63, .34], [0, 1.6, .5], [0, 1.52, .58], [0, 1.46, .55]], .06, dk, 7); k.ball(.024, .035, 1.6, .47, mu, [1, 1, 1], JO); k.box(.15, .025, .04, 0, 1.468, .335, '#2c1a24', { rx: -.3 }); k.box(.026, .035, .02, .03, 1.47, .365, bn);
    bi(k, () => { k.ball(.055, .088, 1.65, .33, '#241c30', [1.25, .85, .5], LO); eye(k, .088, 1.65, .355, .034, gl, 2.6, [1.1, .95, .6]); k.box(.13, .035, .06, .095, 1.695, .335, dk, { rz: .4 }); k.ball(.055, .12, 1.56, .31, sk, [1, .8, .7], LO); k.sheet([[.2, 1.63, .14], [.42, 1.72, .02], [.2, 1.52, .13]], sk); k.metal(.6, () => k.torus(.035, .01, .27, 1.55, .1, '#d8a83a', { seg: 7, tube: 3, rx: PI / 2 }));
      for (let i = 0; i < 4; i++) sweep(k, [[.12 + i * .025, 1.74, .2 - i * .1], [.24 + i * .01, 1.56, .2 - i * .12], [.2 + (i % 2) * .06, 1.36, .24 - i * .13], [.26, 1.12 + (i % 2) * .08, .22 - i * .14]], [.045, .06, .045, 0], i % 2 ? hr : '#98a086', 5); });
    for (let i = -2; i < 3; i++) sweep(k, [[i * .07, 1.72, -.02], [i * .1, 1.45, -.12], [i * .12, 1.1, -.2 - (i % 2) * .05]], [.07, .07, 0], i % 2 ? hr : '#98a086', 5);
    // Hexenhut
    k.push(0, 1.74, .13, 0, 1, -.16); grid(k, [[.52, -.04], [.36, .0], [.2, .03]].map(([r, y], j) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2; return [Math.sin(a) * r, y + (j ? 0 : Math.sin(a * 3) * .05), Math.cos(a) * r]; })), d2, { closed: true, dbl: true, inner: pu }); sweep(k, [[0, .02, 0], [0, .24, -.02], [.03, .46, -.06], [.09, .64, -.16], [.2, .7, -.3], [.3, .62, -.38]], [.215, .165, .115, .075, .045, 0], d2, 10); loft(k, [[.03, .222, .222], [.12, .2, .2, 0, -.01]], pu, { seg: 12, open: true, flat: true }); k.metal(.6, () => k.box(.1, .1, .03, 0, .03, .205, '#d8a83a', { rx: -.2 }));
    for (const [x, z, s] of [[.22, .16, 1], [.3, .08, .75], [-.26, -.1, 1.1], [.14, .24, .6]]) { k.cyl(.018 * s, .024 * s, .09 * s, 5, x, -.01, z, bn); k.push(x, .07 * s, z, 0, s); loft(k, [[0, .075, .075], [.035, .06, .06], [.065, 0, 0]], mu, { seg: 8 }); k.ball(.014, .03, .045, .03, '#fff', [1, .5, 1], JO); k.ball(.012, -.03, .045, .02, '#fff', [1, .5, 1], JO); k.pop(); } for (let i = 0; i < 5; i++) { const a = 2.6 + i * .5; k.sheet([[Math.sin(a) * .2, .1, Math.cos(a) * .2], [Math.sin(a + .2) * .32, .12, Math.cos(a + .2) * .32], [Math.sin(a) * .42, .02, Math.cos(a) * .42], [Math.sin(a - .2) * .32, .1, Math.cos(a - .2) * .32]], i % 2 ? lf : l2); } k.pop();
    bi(k, () => { horn(k, [[.2, 1.82, .1], [.38, 1.94, .06], [.46, 2.12, .1], [.42, 2.28, .16]], .045, w2, 5); horn(k, [[.38, 1.94, .06], [.54, 1.98, .04], [.6, 2.08, .06]], .03, w2, 4); horn(k, [[.455, 2.1, .1], [.56, 2.2, .06], [.58, 2.3, .06]], .025, w2, 4); k.sheet([[.46, 2.1, .1], [.54, 2.08, .14], [.58, 2.0, .16], [.5, 2.02, .12]], l2); });
  });
  arms(k, .3, 1.34, s => {
    sweep(k, [[.27, 1.35, .02], [.42, 1.15, .02], [.47, 1.02, .14]], [.11, .12, .15], pu, 8); sweep(k, [[.47, 1.03, .13], [.47, 1.02, .15]], .16, d2, 8, { flat: true }); sweep(k, [[.46, 1.05, .08], [.48, .98, .24], [.48, .98, .38]], [.05, .04, .042], sk, 6); claw(k, .48, .98, .44, .055, sk, '#3a2a40', 4, 1.0);
    if (s < 0) hold(k, .48, .98, .46, .18, -.35, () => { sweep(k, [[0, -.94, 0], [.03, -.5, .02], [-.02, 0, 0], [.03, .45, -.02], [0, .8, 0], [.12, 1.05, .02], [.32, 1.12, 0], [.44, 1.0, 0], [.4, .88, 0]], [.05, .042, .036, .045, .05, .045, .036, .026, 0], [wd, w2], 7, { flat: true }); horn(k, [[0, .8, 0], [-.14, .98, .03], [-.16, 1.18, 0]], .035, wd); horn(k, [[.02, .4, 0], [.14, .5, .08], [.12, .62, .12]], .025, wd, 4); k.rod([.4, .92, 0], [.4, .8, 0], .008, .008, '#3a3a42', 4); k.metal(.5, () => { k.cone(.1, .08, 6, .4, .74, 0, '#4a4a55'); k.cyl(.075, .075, .025, 6, .4, .5, 0, '#4a4a55'); ring(4, a => k.rod([.4 + Math.sin(a) * .07, .52, Math.cos(a) * .07], [.4 + Math.sin(a) * .07, .75, Math.cos(a) * .07], .009, .009, '#4a4a55', 4)); }); k.glow(1.7, () => { k.ball(.052, .4, .6, 0, gl, [1, 1, 1], LO); k.cone(.045, .13, 5, .4, .61, 0, '#c8ff5a'); }); for (let i = 0; i < 5; i++) k.sheet([[0, -.3 + i * .22, .03], [.08, -.26 + i * .22, .1], [.05, -.18 + i * .22, .14], [-.01, -.22 + i * .22, .08]], i % 2 ? lf : l2); });
    else k.glow(1.5, () => { k.ball(.07, .48, 1.16, .5, gl, [1, 1, 1], LO); k.cone(.065, .24, 5, .48, 1.18, .5, '#4fbf2a'); });
  });
  for (let i = 0; i < 5; i++) k.part(M.ORBIT, 0, 1, 0, () => { const a = i * 1.257, x = Math.sin(a) * .9, z = Math.cos(a) * .9, y = .5 + (i % 3) * .4; k.glow(1.7, () => k.ball(.035, x, y, z, gl, [1, 1, 1], JO)); k.sheet([[x, y - .1, z], [x + .05, y - .16, z + .03], [x + .02, y - .24, z + .06], [x - .04, y - .16, z + .02]], l2); }, .9, i * 1.7);
};
CM.b_prismax = k => {
  const c = ['#b06cff', '#8a4df0', '#d9a0ff', '#6a35c8'], cy = '#5fd8ff', pk = '#ff7ad9', dk = '#2f2352', st = '#4a4168', co = '#ff4fd8', go = '#d9b8ff';
  const cr = (a, b, r, i, v = 1.12) => shard(k, a, b, r, c[i % 4], v, 6);
  legs(k, .34, .62, () => { cr([.36, .02, .02], [.3, .8, 0], .15, 1); cr([.42, .05, .14], [.42, .56, .2], .1, 2, 1.18); cr([.5, .05, -.04], [.56, .5, -.02], .085, 0); for (let i = 0; i < 4; i++) { const a = -.8 + i * .7; cr([.38 + Math.sin(a) * .06, .12, .04 + Math.cos(a) * .08], [.38 + Math.sin(a) * .34, .02, .04 + Math.cos(a) * .4], .1, i + 1); } cr([.26, .1, -.08], [.3, .42, -.26], .09, 3); });
  k.part(M.BODY, 0, .68, 0, () => {
    loft(k, [[.6, .2, .18], [.78, .32, .26], [1.0, .4, .3], [1.3, .56, .36], [1.52, .44, .3], [1.6, .2, .16]], [dk, st, dk, st, dk], { seg: 9, flat: true });
    k.glow(1.6, () => { k.ball(.2, 0, 1.16, .3, co, [1, 1.35, .75], { seg: 6, rings: 4, smooth: false }); }); k.metal(.5, () => ring(6, a => k.beam([Math.sin(a) * .27, 1.16 + Math.cos(a) * .35, .34], [Math.sin(a + 1.047) * .27, 1.16 + Math.cos(a + 1.047) * .35, .34], .045, go)));
    bi(k, () => { cr([.2, 1.02, .24], [.5, 1.6, .34], .17, 0); cr([.34, .92, .16], [.66, 1.34, .24], .15, 2); cr([.16, .74, .2], [.34, 1.0, .34], .11, 1); cr([.22, .74, .02], [.5, 1.02, .08], .13, 3); cr([.1, 1.34, .24], [.24, 1.74, .3], .1, 2, 1.2);
      // Rückenkrone aus großen Prismen
      for (let i = 0; i < 4; i++) { const a = .22 + i * .42, L = 1.15 - i * .17; cr([Math.sin(a) * .16, 1.3 - i * .06, -.22], [Math.sin(a) * L, 1.3 + Math.cos(a) * L, -.42 - (i % 2) * .1], .15 - i * .012, i, 1.18); } k.glow(1.3, () => shard(k, [.24, 1.2, -.24], [.5, 1.92, -.5], .07, cy, 1.35, 5)); shard(k, [.4, 1.1, -.18], [.86, 1.5, -.46], .06, pk, 1.35, 5); });
    cr([0, 1.3, -.28], [0, 2.42, -.5], .17, 1, 1.2); cr([0, .62, .12], [0, .92, .33], .12, 0); cr([0, .7, -.18], [0, 1.2, -.4], .16, 3); k.metal(.4, () => loft(k, [[.62, .3, .26], [.72, .35, .29]], go, { seg: 9, flat: true, open: true })); 
  });
  k.part(M.HEAD, 0, 1.56, .1, () => {
    // facettierter Diamantkopf
    k.glow(1.1, () => { loft(k, [[1.52, .05, .06, 0, .22], [1.68, .19, .2, 0, .18], [1.84, .235, .23, 0, .15], [1.96, .16, .16, 0, .13], [2.0, .05, .05, 0, .13]], [c[1], c[0], c[2], '#f0d8ff'], { seg: 7, flat: true }); }); k.box(.3, .075, .05, 0, 1.755, .36, dk, { top: [1.05, 1] }); bi(k, () => { eye(k, .085, 1.8, .39, .042, cy, 2.8, [1.5, .7, .5]); shard(k, [.05, 1.88, .34], [.24, 1.96, .38], .04, c[3], 1.1, 5); shard(k, [.16, 1.9, .1], [.4, 2.3, .02], .08, c[0], 1.2, 6); shard(k, [.19, 1.8, .1], [.5, 2.04, .06], .06, cy, 1.3, 5); shard(k, [.14, 1.62, .28], [.2, 1.42, .36], .05, c[2], 1.15, 5); }); shard(k, [0, 1.92, .2], [0, 2.42, .16], .085, pk, 1.3, 6); shard(k, [0, 1.58, .3], [0, 1.34, .38], .055, c[1], 1.15, 5);
  });
  arms(k, .68, 1.42, s => {
    k.blob(.2, .68, 1.4, 0, st, [1, 1, 1], .12, { seg: 7, rings: 5 }); cr([.62, 1.32, 0], [.92, 1.9, .02], .17, 0, 1.16); cr([.72, 1.3, .1], [1.14, 1.62, .16], .13, 2, 1.18); cr([.72, 1.3, -.1], [1.1, 1.72, -.18], .13, 1); shard(k, [.7, 1.4, .1], [.82, 1.84, .26], .06, cy, 1.35, 5); loft(k, [[.86, .09, .09, .82, .05], [1.3, .12, .12, .74, 0]], dk, { seg: 6, flat: true }); cr([.84, .84, .06], [.78, 1.26, .12], .1, 3);
    if (s < 0) { // rechte Hand: gewaltige Kristallklinge
      cr([.86, .9, .04], [.86, .5, .24], .17, 1); fist(k, .86, .54, .3, .15, st); hold(k, .86, .54, .32, .8, -.4, () => { k.metal(.4, () => k.rod([0, -.26, 0], [0, .2, 0], .05, .06, dk, 6)); k.push(0, .16, 0, 0, [1, 1, .45]); shard(k, [0, 0, 0], [.02, 1.3, 0], .2, c[0], 1.2, 6); shard(k, [.04, 0, 0], [.26, .8, 0], .12, cy, 1.35, 6); shard(k, [-.04, 0, 0], [-.28, .6, 0], .11, pk, 1.3, 6); shard(k, [.06, .1, 0], [.4, .4, 0], .09, c[2], 1.2, 5); shard(k, [-.06, .02, 0], [-.36, .24, 0], .08, c[3], 1.2, 5); k.pop(); });
    } else { cr([.84, 1.0, .02], [.88, .3, .2], .2, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047; cr([.88 + Math.sin(a) * .08, .6, .16 + Math.cos(a) * .08], [.88 + Math.sin(a) * .34, .52 + Math.cos(i * 2) * .16, .18 + Math.cos(a) * .34], .1, i + 1, 1.16); } for (let i = 0; i < 4; i++) shard(k, [.76 + i * .09, .42, .26], [.72 + i * .12, .14, .4], .055, i % 2 ? c[2] : c[1], 1.2, 5); shard(k, [.88, .4, .16], [.88, .06, .2], .09, c[3], 1.15, 6); }
  });
  for (let i = 0; i < 7; i++) { const a = i * .898, R = 1.12 + (i % 2) * .15, y = .7 + (i % 4) * .36; k.part(M.ORBIT, 0, 1, 0, () => { const x = Math.sin(a) * R, z = Math.cos(a) * R; shard(k, [x, y - .02, z], [x + .03, y + .28, z], .07, [cy, pk, c[2]][i % 3], 1.35, 6); shard(k, [x, y + .02, z], [x - .02, y - .14, z], .068, [cy, pk, c[2]][i % 3], 1.35, 6); }, .55, i); }
};
CM.b_anuket = k => {
  const go = '#efb62e', g2 = '#b57c1c', bl = '#1f57b8', b2 = '#143a80', wr = '#e2d3ac', w2 = '#bda87c', tq = '#26c0b0', red = '#c4402e', dk = '#2a1e18', wh = '#f4ecd8', sun = '#ffb01f';
  legs(k, .15, .82, () => { sweep(k, [[.15, .86, 0], [.19, .64, .03], [.19, .46, .04], [.19, .26, .0], [.19, .1, .0]], [.13, .125, .09, .1, .07], [wr, w2, wr, w2], 8); for (const [y, r, z] of [[.7, .13, .02], [.56, .115, .035], [.36, .1, .02], [.2, .09, 0]]) k.push(.18, y, z, 0, 1, .15, .2 * (y > .5 ? 1 : -1)).torus(r, .014, 0, 0, 0, '#f3e7c6', { seg: 8, tube: 3 }).pop(); k.metal(.7, () => { loft(k, [[.12, .09, .09, .19], [.2, .11, .11, .19]], go, { seg: 8, flat: true }); loft(k, [[.42, .115, .12, .19, .04], [.52, .125, .13, .19, .05]], go, { seg: 8, flat: true }); }); k.box(.17, .07, .36, .2, 0, .07, g2, { top: [.8, .8] }); k.box(.13, .07, .2, .2, .06, .06, wr, { top: [.7, .6], oz: -.03 }); });
  k.part(M.ROBE, 0, .96, 0, () => { loft(k, [[.5, .4, .34, 0, .02], [.72, .33, .28, 0, .01], [.96, .23, .18]], [wh, wh], { seg: 18, wave: .06, dbl: true, inner: '#bfae88', open: true }); k.metal(.6, () => loft(k, [[.48, .41, .35, 0, .02], [.55, .4, .34, 0, .02]], go, { seg: 18, wave: .06, open: true, flat: true })); });
  k.part(M.ROBE, 0, .96, .2, () => { k.metal(.5, () => { grid(k, [[.3, .13], [.5, .14], [.8, .11], [.96, .09]].map(([y, w]) => [-1, 0, 1].map(s => [s * w, y - (s === 0 && y < .4 ? .1 : 0), .22 + (.96 - y) * .28])), j => [go, bl, go][j], { dbl: true }); }); for (const y of [.42, .58, .74]) k.glow(1.3, () => k.ball(.035, 0, y, .235 + (.96 - y) * .28, y === .58 ? red : tq, [1, 1, .5], LO)); });
  bi(k, () => drape(k, [[.2, .94, .14], [.24, .94, .02]], [[.36, .24, .3], [.42, .3, .12]], 3, wr, { jag: .08, inner: w2 }));
  k.part(M.BODY, 0, .94, 0, () => {
    loft(k, [[.9, .22, .17], [1.02, .21, .16], [1.18, .29, .2, 0, .01], [1.38, .36, .21], [1.5, .24, .16], [1.56, .1, .1]], [w2, wr, w2, wr, wr], { seg: 12 }); for (const [y, r, z, t] of [[1.02, .22, .17, .2], [1.12, .265, .19, -.18], [1.24, .32, .21, .2]]) k.push(0, y, 0, 0, [1, 1, z / r], 0, t).torus(r, .016, 0, 0, 0, '#f3e7c6', { seg: 12, tube: 3 }).pop();
    k.metal(.7, () => { loft(k, [[.9, .25, .2], [1.0, .245, .195]], go, { seg: 12, open: true, flat: true }); }); jewel(k, 0, .95, .215, .05, red);
    // breiter Halskragen (Wesech)
    [[.44, .33, 1.32, go], [.4, .29, 1.375, bl], [.35, .25, 1.425, tq], [.295, .21, 1.465, red], [.24, .17, 1.5, go]].forEach(([rx, rz, y, c], i) => k.metal(.5, () => loft(k, [[y, rx, rz, 0, .02], [y + .045, rx - .035, rz - .03, 0, .02], [y + .055, rx - .06, rz - .05, 0, .01]], c, { seg: 16, open: true }))); ring(16, a => { if (Math.cos(a) > -.5) k.metal(.6, () => k.cone(.026, .09, 4, Math.sin(a) * .43, 1.33, .02 + Math.cos(a) * .32, go, { rx: PI })); });
    // Skarabäus
    k.metal(.6, () => { k.ball(.085, 0, 1.26, .23, bl, [1, 1.2, .6], LO); k.ball(.05, 0, 1.36, .24, go, [1, .8, .7], LO); bi(k, () => k.sheet([[.05, 1.33, .24], [.24, 1.4, .24], [.28, 1.3, .22], [.17, 1.22, .22], [.06, 1.22, .235]], go)); });
    // Sonnenscheibe hinter dem Kopf
    k.push(0, 1.86, -.3); k.metal(.6, () => { k.torus(.5, .04, 0, 0, 0, go, { seg: 24, tube: 5, rx: PI / 2 }); }); k.glow(1.45, () => { k.cyl(.47, .47, .03, 20, 0, 0, -.015, sun, { rx: PI / 2 }); }); ring(16, (a, i) => { const L = i % 2 ? .72 : .86; k.metal(.6, () => k.extrude([[-.055, .52], [.055, .52], [0, L]], .035, 0, 0, 0, i % 2 ? g2 : go, { rz: a })); }); k.pop(); k.metal(.5, () => k.beam([0, 1.4, -.18], [0, 1.45, -.3], .1, g2));
  });
  drape(k, line([.3, 1.44, -.16], [-.3, 1.44, -.16], 8), line([.55, .1, -.6], [-.55, .1, -.6], 8), 5, (j, i) => j === 0 ? go : i === 3 ? go : bl, { fold: .035, inner: b2 });
  k.part(M.HEAD, 0, 1.56, 0, () => {
    k.metal(.55, () => { k.ball(.185, 0, 1.78, .06, go, [.95, 1.15, 1], { seg: 12, rings: 8 }); loft(k, [[1.58, .09, .07, 0, .13], [1.66, .145, .12, 0, .1], [1.74, .17, .15, 0, .08]], go, { seg: 10 }); k.box(.05, .11, .05, 0, 1.72, .235, go, { top: [.6, .5], oz: -.02 }); k.box(.09, .025, .03, 0, 1.665, .22, g2); });
    bi(k, () => { k.ball(.05, .075, 1.8, .205, dk, [1.35, .8, .5], LO); eye(k, .075, 1.8, .23, .03, '#3affe0', 2.6, [1.3, .8, .5]); k.beam([.12, 1.8, .2], [.18, 1.79, .13], .022, dk); k.beam([.08, 1.77, .225], [.1, 1.7, .2], .018, dk); k.box(.11, .022, .03, .078, 1.852, .21, b2, { rz: .18 }); });
    k.metal(.5, () => sweep(k, [[0, 1.58, .16], [0, 1.44, .2], [0, 1.3, .23], [0, 1.25, .27]], [.03, .04, .045, .03], [bl, go, bl], 6));
    // Nemes-Kopftuch, gestreift
    const N = 7; for (let i = 0; i < N; i++) { const y0 = 1.44 + i * .075, y1 = y0 + .075, f = y => { const t = (y - 1.44) / .525; return [.27 - t * .05 + Math.sin(t * PI) * .035, .02 + (1 - t) * .02]; }; const [a, z] = f(y0), [b] = f(y1); bi(k, () => k.metal(.35, () => { const A = [[.12, y0, .13], [a * .86, y0, .15], [a, y0, .04], [a * .7, y0, -.18], [0, y0, -.24]], B = [[.13, y1, .13], [b * .86, y1, .15], [b, y1, .04], [b * .7, y1, -.18], [0, y1, -.24]]; if (i > 3) { A[0] = [.15, y0, .15]; B[0] = [.15, y1, .15]; } grid(k, [A.reverse(), B.reverse()], i % 2 ? bl : go, { dbl: true, inner: g2 }); })); }
    k.metal(.4, () => loft(k, [[1.94, .235, .23, 0, .0], [2.02, .2, .2, 0, -.01], [2.07, .1, .1, 0, -.02]], go, { seg: 12 })); k.metal(.6, () => loft(k, [[1.9, .215, .225, 0, .02], [1.95, .22, .23, 0, .02]], g2, { seg: 12, flat: true, open: true }));
    // Uräus-Kobra + Doppelkrone
    k.metal(.6, () => { sweep(k, [[0, 1.93, .24], [0, 2.0, .31], [0, 2.1, .29], [0, 2.17, .33]], [.03, .045, .06, .025], go, 6, { sq: [.5, 1.3] }); }); for (const s of [-1, 1]) k.glow(1.6, () => k.ball(.012, s * .02, 2.165, .345, red, [1, 1, 1], JO)); loft(k, [[2.0, .17, .17, 0, -.02], [2.2, .14, .14, 0, -.05], [2.42, .1, .1, 0, -.09], [2.5, .07, .07, 0, -.1], [2.57, .08, .08, 0, -.1], [2.63, .03, .03, 0, -.1]], wh, { seg: 10 }); k.metal(.6, () => { loft(k, [[2.02, .185, .185, 0, -.02], [2.1, .195, .195, 0, -.04]], go, { seg: 12, open: true, dbl: true, flat: true }); bi(k, () => k.sheet([[.08, 2.1, -.05], [.22, 2.16, -.06], [.25, 2.36, -.07], [.17, 2.52, -.08], [.09, 2.42, -.08]], tq)); });
  });
  arms(k, .36, 1.4, s => {
    sweep(k, [[.34, 1.41, 0], [.48, 1.2, .02], [.53, 1.06, .06], [.53, 1.0, .3]], [.1, .1, .075, .065], [wr, w2, wr], 8); k.metal(.7, () => { loft(k, [[1.34, .15, .15, .36], [1.46, .15, .14, .35], [1.52, .06, .06, .32]], go, { seg: 8, flat: true }); k.push(.46, 1.24, .02, 0, 1, 0, .55); loft(k, [[-.03, .115, .115], [.04, .115, .115]], go, { seg: 8, flat: true, open: true }); k.pop(); sweep(k, [[.53, 1.03, .16], [.53, 1.01, .27]], .088, bl, 8, { flat: true }); sweep(k, [[.53, 1.03, .14], [.53, 1.03, .165]], .1, go, 8, { flat: true }); sweep(k, [[.53, 1.01, .265], [.53, 1.0, .29]], .1, go, 8, { flat: true }); }); fist(k, .53, 1.0, .36, .07, wr); drape(k, [[.5, .98, .14], [.56, .98, .24]], [[.52, .5, .08], [.6, .58, .22]], 2, wr, { jag: .07, inner: w2, type: k.cur.t });
    if (s < 0) hold(k, .53, 1.0, .38, .22, -.4, () => { k.metal(.65, () => { for (let i = 0; i < 8; i++) k.cyl(.027, .027, .2, 7, 0, -.96 + i * .2, 0, i % 2 ? bl : go); k.torus(.13, .035, 0, .88, 0, go, { seg: 12, tube: 5, rx: PI / 2 }); k.box(.34, .06, .06, 0, .68, 0, go, { top: [1.15, 1] }); k.cone(.06, .1, 5, 0, .64, 0, g2); ring(5, (a, i) => { const b = (i - 2) * .5; k.push(0, .88, 0, 0, 1, 0, -b); k.cone(.03, .16 + (i === 2 ? .1 : 0), 4, 0, .16, 0, go); k.pop(); }); }); k.glow(1.55, () => k.ball(.09, 0, .88, 0, sun, [1, 1, .6], MI)); });
    else { hold(k, .53, 1.0, .38, .5, -.5, () => { k.metal(.6, () => { for (let i = 0; i < 5; i++) k.cyl(.025, .025, .13, 6, 0, -.25 + i * .13, 0, i % 2 ? bl : go); }); for (const z of [-.07, 0, .07]) { k.beam([0, .38, 0], [.12, .36, z], .02, g2); for (let j = 0; j < 4; j++) k.metal(.5, () => k.cyl(.018, .026, .07, 5, .13 + j * .008, .28 - j * .085, z * 1.2, j % 2 ? bl : go)); } }); }
  });
  for (let i = 0; i < 4; i++) k.part(M.ORBIT, 0, 1.1, 0, () => { const a = i * PI / 2, x = Math.sin(a), z = Math.cos(a); k.push(x * .95, .9 + (i % 2) * .4, z * .95, a); k.metal(.6, () => { k.torus(.055, .016, 0, .08, 0, go, { seg: 8, tube: 4, rx: PI / 2 }); k.box(.035, .15, .03, 0, -.12, 0, go); k.box(.13, .035, .03, 0, -.02, 0, go); }); k.pop(); }, .7, i);
};
CM.b_krakar = k => {
  const sk = '#3f9c98', d1 = '#2a6f78', d2 = '#1c4a58', be = '#e8b9a4', su = '#f4d9c4', co = '#ff7a5c', c2 = '#ffb27a', ye = '#ffd23a', bn = '#f3ead0', ir = '#5a646c', wd = '#6d4c32', bar = '#c9c2ac';
  const tent = (pts, r, n = 7) => { sweep(k, pts, pts.map((_, i) => r * (1 - i / (pts.length - 1)) ** .75), sk, 7); for (let i = 1; i < pts.length - 1; i++) for (const o of i % 2 ? [0] : [0, .5]) { const p = mix(pts[i], pts[i + 1], o), rr = r * (1 - (i + o) / (pts.length - 1)) ** .75; if (rr > .035) k.ball(rr * .42, p[0], p[1] - rr * .72, p[2] + rr * .45, su, [1, .7, 1], JO); } };
  // Lauf-Tentakel
  [[.32, .28, 0], [.42, -.02, 1], [.34, -.32, 0]].forEach(([x, z, p]) => bi(k, s => { const a = Math.atan2(x, z || .001), ax = Math.sin(a), az = Math.cos(a); k.part((s > 0) !== !!p ? M.LEG_L : M.LEG_R, x, .6, z, () => tent([[x * .6, .68, z * .7], [x + ax * .2, .44, z + az * .18], [x + ax * .46, .16, z + az * .42], [x + ax * .78, .07, z + az * .72 + .05], [x + ax * 1.02, .1, z + az * .85 + .2], [x + ax * 1.02, .26, z + az * .8 + .34], [x + ax * .88, .3, z + az * .75 + .3]], .19), .45); }));
  bi(k, s => k.part(s > 0 ? M.LEG_L : M.LEG_R, .14, .55, .3, () => tent([[.12, .66, .26], [.2, .36, .46], [.24, .1, .72], [.36, .06, .98], [.52, .16, 1.06], [.54, .3, .98]], .15), .35));
  k.part(M.BODY, 0, .6, 0, () => {
    loft(k, [[.42, .3, .28], [.6, .5, .46], [.85, .52, .48], [1.08, .44, .4, 0, .0], [1.2, .34, .32]], [d1, sk, sk, sk], { seg: 14 }); 
    // Schlund mit Zahnkränzen
    k.push(0, .86, .36, 0, 1, PI / 2 - .12); loft(k, [[-.05, .3, .26], [.1, .33, .28], [.16, .27, .23], [.05, .2, .16]], [d1, co, '#8a2436'], { seg: 14, open: true }); loft(k, [[.02, .22, .18], [.03, .01, .01]], '#2a0d18', { seg: 12, open: true }); ring(12, (a, i) => { k.push(Math.sin(a) * .235, .12, Math.cos(a) * .2, a, 1, -.75); k.cone(.034, i % 2 ? .13 : .17, 4, 0, 0, 0, bn); k.pop(); }); ring(8, a => { k.push(Math.sin(a) * .15, .06, Math.cos(a) * .12, a, 1, -.6); k.cone(.024, .09, 4, 0, 0, 0, bn); k.pop(); }, .3); k.pop(); k.glow(1.4, () => k.ball(.07, 0, .87, .4, '#3affd0', [1, .8, .5], LO));
    // Seepocken + Korallen
    for (const [x, y, z, s] of [[.44, .72, .22, 1], [.48, .82, .08, .75], [-.46, .92, .16, 1], [-.4, .64, .3, .8], [.3, 1.08, -.28, 1.1], [-.2, .9, -.44, 1]]) { k.push(x, y, z, Math.atan2(x, z), s, 1.2); loft(k, [[0, .075, .075], [.07, .045, .045], [.055, .025, .025]], bar, { seg: 6, flat: true }); k.pop(); }
  });
  k.part(M.HEAD, 0, 1.15, 0, () => {
    // riesiger Mantel
    sweep(k, [[0, 1.08, .06], [0, 1.26, .08], [0, 1.52, .0], [0, 1.82, -.16], [0, 2.08, -.38], [0, 2.26, -.62], [0, 2.34, -.82]], [.36, .44, .53, .5, .37, .2, 0], [d1, sk, sk, sk, d1, d2], 14, { sq: [.95, 1.05] });
    for (let i = 0; i < 9; i++) { const a = -1.2 + (i % 3) * 1.2 + (i > 5 ? .4 : 0), r = i / 3 | 0, y = 1.72 + r * .2, z = -.02 - r * .2, R = .47 - r * .07; k.ball(.075 - r * .01, Math.sin(a) * R, y + Math.cos(a) * .14, z + Math.cos(a) * R * .72, i % 2 ? co : c2, [1, .7, 1], LO); }
    bi(k, () => { k.push(.33, 1.42, .3, .5); k.ball(.19, 0, 0, 0, d1, [1, 1, .8], { seg: 10, rings: 7 }); k.ball(.15, .0, 0, .06, '#f7efc8', [1, 1, .85], { seg: 10, rings: 6 }); k.glow(1.35, () => k.ball(.11, 0, 0, .135, ye, [1, 1, .6], { seg: 10, rings: 5 })); k.box(.045, .16, .03, 0, -.08, .19, '#1a1208', { top: [1, 1] }); k.pop(); k.push(.33, 1.56, .36, .5, 1, .5, .32); k.box(.42, .07, .2, 0, 0, 0, d2, { top: [.8, .6], bevel: .025 }); k.pop(); 
      grid(k, [[1.5, .5, -.1], [1.75, .47, -.26], [2.0, .36, -.45], [2.2, .22, -.65]].map(([y, x, z], j) => [[x * .95, y, z], [x + [.12, .34, .36, .1][j], y + .06 + (j % 2) * .07, z - .1]]), co, { dbl: true, inner: c2 });
      // Korallenkrone
      for (const [p, q, r] of [[[.2, 1.86, .12], [.32, 2.2, .24], .05], [[.08, 1.94, .06], [.1, 2.36, .16], .055], [[.34, 1.76, .0], [.56, 2.04, .08], .045]]) { const m = mix(p, q, .5); sweep(k, [p, m, q], [r, r * .8, r * .5], co, 5); const u = mix(m, q, .1); sweep(k, [u, [u[0] + .1, u[1] + .13, u[2] + .02]], [r * .7, r * .35], c2, 5); sweep(k, [m, [m[0] - .05, m[1] + .16, m[2] + .07]], [r * .7, r * .3], c2, 5); k.ball(r * .7, ...q, c2, [1, 1, 1], JO); }
    });
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .1; sweep(k, [[x, 1.14, .4 - Math.abs(x) * .3], [x * 1.3, 1.0, .5 - Math.abs(x) * .3], [x * 1.5, .84 + (i % 2) * .06, .52 - Math.abs(x) * .3], [x * 1.9, .74 + (i % 2) * .08, .6 - Math.abs(x) * .3]], [.055, .045, .035, 0], i % 2 ? sk : d1, 5); }
  });
  arms(k, .46, 1.0, s => {
    if (s < 0) { tent([[.4, .98, .06], [.72, 1.04, .1], [.96, 1.2, .16], [1.02, 1.42, .3], [.9, 1.52, .48], [.8, 1.4, .58], [.86, 1.24, .56], [.98, 1.26, .46]], .17); // Anker als Waffe
      hold(k, .92, 1.4, .5, .85, -.35, () => { k.metal(.55, () => { k.rod([0, -.5, 0], [0, .72, 0], .05, .055, ir, 7); k.torus(.1, .028, 0, -.6, 0, ir, { seg: 9, tube: 4, rx: PI / 2 }); k.box(.09, .09, .5, 0, -.36, 0, '#7a4a34'); sweep(k, [[-.46, .3, 0], [-.4, .52, 0], [-.22, .7, 0], [0, .78, 0], [.22, .7, 0], [.4, .52, 0], [.46, .3, 0]], [.02, .055, .065, .075, .065, .055, .02], ir, 6); for (const q of [-1, 1]) k.extrude([[-.13, 0], [.13, 0], [0, .24]], .06, q * .43, .28, 0, '#8d979e', { rz: q * .15 }); }); for (let i = 0; i < 5; i++) k.metal(.5, () => k.torus(.055, .017, .02 * (i % 2), -.72 - i * .085, 0, '#7a4a34', { seg: 7, tube: 3, rx: PI / 2, rz: i % 2 ? 1.2 : 0 })); sweep(k, [[.05, -.05, .05], [-.06, .12, .06], [-.05, .25, -.06], [.06, .36, -.05]], .02, '#5f9a3a', 4); });
    } else { tent([[.4, .98, .06], [.74, .98, .12], [1.0, 1.1, .22], [1.12, 1.36, .3], [1.06, 1.62, .32], [.9, 1.74, .36], [.8, 1.62, .4], [.88, 1.52, .4]], .17); // zerbrochener Mast mit Segel
      k.push(1.08, 1.42, .32, .3, 1, .2, -.5); k.rod([0, -.7, 0], [0, .72, 0], .05, .04, wd, 7); for (let i = 0; i < 3; i++) spike(k, [(i - 1) * .025, .7, 0], [(i - 1) * .06, .86 + (i % 2) * .08, .01], .025, '#a57c50'); k.rod([-.34, .42, .02], [.38, .46, .02], .025, .025, wd, 5); grid(k, [[-.02, .3], [.2, .33], [.43, .33]].map(([y, w], j) => [-1, -.33, .33, 1].map((q, i) => [q * w, y - (j ? 0 : (i % 2) * .13), .06 + (j === 1 ? .08 : 0)])), '#e6dcc0', { dbl: true, inner: '#b9ab88' }); k.ball(.055, 0, .24, .145, '#2a2228', [1, 1, .4], LO); k.beam([-.1, .1, .11], [.1, .18, .13], .025, '#2a2228'); k.beam([.1, .1, .11], [-.1, .18, .13], .025, '#2a2228'); k.pop(); }
  });
  bi(k, s => k.part(s > 0 ? M.ARM_L : M.ARM_R, .36, 1.12, -.2, () => tent([[.3, 1.05, -.2], [.62, 1.2, -.34], [.84, 1.5, -.4], [.8, 1.86, -.34], [.94, 2.12, -.24], [1.14, 2.14, -.2], [1.14, 2.0, -.2]], .13), .35));
};
/** Federflügel (+X): Federreihen entlang des Knochens, Spitzen fächern von außen nach unten */
function featherWing(k, o) {
  const { pts, r = .05, bone, rows, tip = [1, .15, 0], root = [.1, -1, -.2] } = o; sweep(k, pts, pts.map((_, i) => r * (1.5 - i / pts.length)), bone, 6);
  const L = pts.length - 1, at = t => { const u = Math.min(L - .001, t * L), i = Math.floor(u); return mix(pts[i], pts[i + 1], u - i); };
  rows.forEach(({ n, len, w, cols, z = 0, t0 = .12, sag = 1 }, ri) => { for (let i = 0; i < n; i++) { const t = t0 + (1 - t0) * i / (n - 1), p = at(t), e = t * t * (3 - 2 * t), d = norm(mix(root, tip, e)), l = len * (.55 + .45 * Math.sin((.15 + t * .75) * PI)) * (1 + t * .25) * sag, sd = norm(cross(d, [0, 0, 1])); const A = [p[0], p[1], p[2] + z], q = f => [A[0] + d[0] * l * f, A[1] + d[1] * l * f, A[2] + d[2] * l * f - f * .02 + (i % 2) * .012]; const m = q(.62), b = q(1), s1 = m.map((v, j) => v + sd[j] * w), s2 = m.map((v, j) => v - sd[j] * w), a1 = A.map((v, j) => v + sd[j] * w * .45), a2 = A.map((v, j) => v - sd[j] * w * .45); m[2] += .025; const c = cols[i % cols.length]; k.sheet([a1, s1, b, s2, a2], c); } });
}
CM.b_zephyra = k => {
  const sk = '#c9b3d9', s2 = '#9f86b8', wh = '#eef4ff', b1 = '#a9c4f2', b2 = '#6f8fd8', b3 = '#3f55a8', go = '#e0b040', g2 = '#a87820', ye = '#ffe14a', cy = '#5fd0ff', hr = '#dfeaff', cl = '#f0a63a', dk = '#2b2b48';
  legs(k, .15, .98, () => { loft(k, [[.58, .09, .1, .19, .08], [.72, .135, .15, .18, .05], [.9, .165, .17, .15, 0], [1.02, .1, .11, .12, 0]], [b1, wh, b1], { seg: 9, wave: .07, jag: .05 }); sweep(k, [[.19, .66, .08], [.2, .46, -.08], [.2, .24, .02]], [.06, .045, .04], cl, 6); k.metal(.6, () => loft(k, [[.3, .06, .06, .2, -.01], [.4, .065, .065, .2, -.05]], go, { seg: 7, flat: true })); for (const a of [-.5, 0, .5]) { k.push(.2, .24, .02, a); sweep(k, [[0, 0, 0], [0, -.05, .12], [0, -.1, .2]], [.04, .035, .026], cl, 5); sweep(k, [[0, -.09, .19], [0, -.1, .25], [0, -.2, .29]], [.028, .024, 0], dk, 5); k.pop(); } sweep(k, [[.2, .24, .0], [.2, .17, -.12], [.2, .06, -.15]], [.035, .028, 0], dk, 5); }, .6);
  k.part(M.TAIL, 0, 1.0, -.1, () => { for (let r = 0; r < 2; r++) for (let i = 0; i < 7 - r * 2; i++) { const n = 6 - r * 2, a = (i - n / 2) * (.2 + r * .03), L = .82 - r * .28, x = Math.sin(a), z = -Math.cos(a); const p = (f, w = 0) => [x * L * f + w * Math.cos(a), 1.0 - f * .34 * L + r * .03, -.1 + z * L * f + w * Math.sin(a)]; k.sheet([p(0, -.03), p(.7, -.075), p(1), p(.7, .075), p(0, .03)], r ? wh : i % 2 ? b2 : b3); } });
  k.part(M.BODY, 0, 1.0, 0, () => {
    loft(k, [[.93, .17, .15], [1.04, .165, .13], [1.18, .15, .115], [1.34, .21, .155, 0, .015], [1.46, .23, .14], [1.54, .15, .1], [1.58, .065, .065], [1.68, .06, .06]], [b1, sk, sk, sk, sk, sk, sk], { seg: 12 }); k.metal(.65, () => { loft(k, [[1.24, .175, .135, 0, .01], [1.34, .222, .17, 0, .015], [1.41, .21, .15, 0, .02]], go, { seg: 12, open: true }); bi(k, () => k.ball(.09, .092, 1.36, .115, go, [1, .95, .85], MI)); loft(k, [[.98, .185, .165], [1.06, .18, .15]], g2, { seg: 12, open: true, flat: true }); for (let i = 0; i < 5; i++) { const a = (i - 2) * .5; k.push(0, .95, 0, a); k.extrude([[-.05, .06], [-.04, -.12], [0, -.2], [.04, -.12], [.05, .06]], .025, 0, 0, .19, i % 2 ? g2 : go, { rx: -.18 }); k.pop(); } }); jewel(k, 0, 1.33, .19, .035, cy); jewel(k, 0, 1.02, .165, .032, cy);
    ring(14, (a, i) => { const x = Math.sin(a), z = Math.cos(a); k.sheet([[x * .13, 1.58, z * .09], [x * .22 + z * .05, 1.52, z * .15 - x * .05], [x * .32, 1.44 + (i % 2) * .05, z * .23], [x * .22 - z * .05, 1.52, z * .15 + x * .05]], i % 2 ? wh : b1); });
  });
  k.part(M.HEAD, 0, 1.64, 0, () => {
    k.ball(.18, 0, 1.82, .03, sk, [.95, 1.1, 1], { seg: 12, rings: 8 }); loft(k, [[1.63, .045, .045, 0, .11], [1.69, .11, .1, 0, .08], [1.77, .16, .14, 0, .05]], sk, { seg: 10 }); sweep(k, [[0, 1.8, .19], [0, 1.77, .255], [0, 1.72, .25]], [.032, .024, 0], cl, 5); k.box(.07, .018, .02, 0, 1.7, .185, '#5a3468');
    bi(k, () => { k.ball(.05, .075, 1.835, .17, b3, [1.45, .85, .5], LO); eye(k, .075, 1.835, .2, .03, ye, 2.4, [1.2, .85, .5]); k.box(.12, .02, .03, .08, 1.885, .185, b3, { rz: .4 }); k.sheet([[.1, 1.84, .165], [.24, 1.95, .1], [.2, 1.86, .1], [.13, 1.81, .15]], b2); });
    k.metal(.6, () => { loft(k, [[1.9, .19, .195, 0, .01], [1.94, .19, .195, 0, 0]], go, { seg: 12, open: true, flat: true, dbl: true }); k.extrude([[-.05, 0], [.05, 0], [0, .16]], .025, 0, 1.92, .2, go); }); jewel(k, 0, 1.95, .225, .025, cy);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const a = (i - 3) * .36, L = .58 - r * .12 - Math.abs(i - 3) * .03, bx = Math.sin(a) * .15, tx = Math.sin(a) * (.15 + L * .75), ty = 1.95 - r * .1 + Math.cos(a) * L * .62, tz = -.14 - L * .75 - r * .05; k.sheet([[bx, 1.93 - r * .08, -.0 - r * .06], [(bx + tx) / 2 - .045, (1.93 + ty) / 2 + .05 - r * .04, tz * .45], [tx, ty, tz], [(bx + tx) / 2 + .045, (1.93 + ty) / 2 + .05 - r * .04, tz * .45]], [wh, b1, b2, b3][(i + r) % 4]); } k.ball(.188, 0, 1.86, -.02, hr, [1, 1, 1], { seg: 10, rings: 6, rx: -.35 }); bi(k, () => sweep(k, [[.15, 1.9, .06], [.19, 1.75, .03], [.2, 1.58, .06], [.22, 1.4, .1]], [.05, .05, .04, 0], hr, 5));
  });
  bi(k, s => k.part(s > 0 ? M.WING_L : M.WING_R, .16, 1.46, -.1, () => featherWing(k, { pts: [[.12, 1.45, -.1], [.45, 1.66, -.16], [.85, 1.74, -.14], [1.2, 1.62, -.1]], r: .055, bone: wh, tip: [1, -.12, -.15], root: [.12, -1, -.25], rows: [{ n: 13, len: .95, w: .075, cols: [b3, b2] }, { n: 11, len: .62, w: .075, cols: [b2, b1], z: .03 }, { n: 10, len: .34, w: .07, cols: [wh, b1], z: .055 }, { n: 9, len: .18, w: .055, cols: [wh], z: .07 }] }), 4.6));
  arms(k, .23, 1.45, s => {
    sweep(k, [[.21, 1.46, 0], [.31, 1.28, .02], [.35, 1.14, .1], [.36, 1.1, .3]], [.058, .054, .045, .035], sk, 7); k.metal(.6, () => { sweep(k, [[.352, 1.13, .13], [.36, 1.105, .26]], [.065, .05], go, 7, { flat: true }); loft(k, [[1.42, .1, .1, .23], [1.5, .09, .09, .22], [1.54, .03, .03, .2]], go, { seg: 7, flat: true }); }); for (let i = 0; i < 3; i++) k.sheet([[.3 + i * .02, 1.3 - i * .07, -.02 + i * .03], [.4, 1.26 - i * .07, -.1], [.46, 1.16 - i * .08, -.2], [.36, 1.2 - i * .07, -.06]], i % 2 ? b1 : b2); claw(k, .36, 1.1, .35, .045, sk, cl, 4, .8);
    if (s < 0) hold(k, .36, 1.1, .37, .8, -.45, () => { k.metal(.6, () => { k.rod([0, -.8, 0], [0, .62, 0], .02, .024, g2, 7); for (const y of [-.4, .2]) k.torus(.032, .013, 0, y, 0, go, { seg: 7, tube: 4 }); k.box(.24, .05, .06, 0, .58, 0, go, { top: [1.3, .7] }); }); k.glow(1.5, () => { k.extrude([[-.05, .62], [.09, .62], [.03, .86], [.13, .84], [.0, 1.28], [.02, .98], [-.09, 1.0]], .04, 0, 0, 0, '#ffd21a'); k.extrude([[.12, .6], [.2, .62], [.17, .72], [.24, .72], [.12, .94], [.14, .76], [.08, .76]], .03, 0, 0, 0, cy); k.extrude([[-.12, .6], [-.08, .76], [-.14, .76], [-.12, .94], [-.24, .72], [-.17, .72], [-.2, .62]], .03, 0, 0, 0, cy); k.cone(.03, .14, 4, 0, -.8, 0, '#ffd21a', { rx: PI }); }); });
    else k.glow(1.6, () => { k.ball(.055, .36, 1.22, .42, cy, [1, 1, 1], LO); for (let i = 0; i < 4; i++) { const a = i * 1.6; k.beam([.36, 1.22, .42], [.36 + Math.sin(a) * .1, 1.26 + (i % 2) * .05, .42 + Math.cos(a) * .1], .016, '#ffe14a'); k.beam([.36 + Math.sin(a) * .1, 1.26 + (i % 2) * .05, .42 + Math.cos(a) * .1], [.36 + Math.sin(a + .5) * .17, 1.24, .42 + Math.cos(a + .5) * .17], .012, '#ffe14a'); } });
  });
  for (let i = 0; i < 3; i++) k.part(M.ORBIT, 0, .7, 0, () => { const a = i * 2.09; k.glow(1.25, () => { sweep(k, Array.from({ length: 7 }, (_, j) => { const b = a + j * .24; return [Math.sin(b) * (.55 + i * .12), .45 + i * .3 + j * .02, Math.cos(b) * (.55 + i * .12)]; }), [0, .02, .032, .036, .032, .02, 0], '#bfe0ff', 4); }); }, 2.4, i * 2);
};
CM.b_vyraxis = k => {
  const re = '#c23324', d1 = '#8a1f1c', d2 = '#4d1518', be = '#e0a050', b2 = '#b8742e', bn = '#e9dcc0', hd = '#5b4a44', sk = '#6b1a22', s2 = '#98302a', la = '#ff7a1a', go = '#e8b52e', ye = '#ffd21f';
  k.part(M.BODY, 0, 1.0, 0, () => {
    sweep(k, [[0, .94, -1.0], [0, .96, -.72], [0, .98, -.25], [0, 1.04, .22], [0, 1.16, .58], [0, 1.3, .76]], [.19, .32, .42, .44, .34, .23], [re, re, re, re, d1], 13, { sq: [1, .95] });
    for (let i = 0; i < 7; i++) { const t = i / 6, z = .72 - t * 1.4, y = .98 - Math.sin(t * PI) * .32 - (1 - t) * -.0, w = .16 + Math.sin(t * PI) * .16; k.push(0, y - .02 + (i < 2 ? (2 - i) * .06 : 0), z, 0, 1, -.95 + t * 1.0); k.box(w * 2, .07, .28, 0, 0, 0, i % 2 ? be : b2, { top: [.85, .9], bevel: .02 }); k.pop(); } vein(k, [[-.1, 1.02, .82], [0, .96, .86], [.1, 1.02, .82]], .035, la, 1.6); k.glow(1.5, () => k.ball(.12, 0, 1.0, .74, la, [1.1, .9, .7], LO));
    // Rückenplatten in zwei Reihen
    for (let i = 0; i < 9; i++) { const t = i / 8, z = .6 - t * 1.5, y = 1.44 - Math.max(0, t - .4) * .5 + (i === 0 ? .1 : 0), h = .2 + Math.sin(t * PI) * .2; k.push(0, y - .06, z, 0, 1, -.45); k.extrude([[-.11, 0], [.11, 0], [.04, h * .7], [0, h], [-.06, h * .6]], .05, 0, 0, 0, i % 2 ? d2 : hd, { ry: PI / 2 }); k.pop(); if (i % 2) bi(k, () => k.push(.17, y - .1, z, 0, 1, -.45, -.5).cone(.06, .2, 4, 0, 0, 0, hd).pop()); }
    // Schuppenreihen an der Flanke
    bi(k, () => { for (let i = 0; i < 12; i++) { const c = i % 6, r = i / 6 | 0, z = -.62 + c * .22 + r * .1, a = 1.05 + r * .42, R = .425 - Math.abs(c - 3) * .012; k.push(Math.sin(a) * R, 1.02 + Math.cos(a) * R, z, PI / 2, 1, a - PI / 2 + PI); k.pop(); k.ball(.085, Math.sin(a) * R * .95, .99 + (z + .3) * .12 + Math.cos(a) * R * .95, z, i % 2 ? d1 : '#a82a20', [.55, .8, 1.15], JO); } });
    // Beine
    bi(k, () => { k.ball(.23, .36, .88, -.6, d1, [.8, 1.15, 1.2], { seg: 9, rings: 6 }); sweep(k, [[.42, .82, -.58], [.54, .52, -.42], [.5, .34, -.66], [.5, .2, -.62]], [.18, .12, .08, .07], re, 7); claw(k, .5, .18, -.58, .1, d1, bn, 4, .95); spike(k, [.54, .54, -.44], [.62, .66, -.3], .05, bn); k.ball(.19, .36, .98, .42, d1, [.8, 1.1, 1.1], { seg: 9, rings: 6 }); sweep(k, [[.42, .94, .44], [.56, .64, .4], [.52, .44, .62], [.52, .32, .68]], [.15, .1, .075, .065], re, 7); claw(k, .52, .3, .72, .09, d1, bn, 4, .95); spike(k, [.56, .66, .4], [.66, .74, .28], .045, bn); });
    // Narben, steckende Speere, Kettenrest
    k.rod([-.2, 1.3, -.15], [-.62, 1.95, -.5], .018, .018, '#7a5638', 5); k.rod([-.12, 1.3, -.4], [-.3, 1.78, -.86], .016, .016, '#7a5638', 5); k.sheet([[-.57, 1.87, -.46], [-.48, 1.8, -.62], [-.62, 1.68, -.66], [-.52, 1.78, -.42]], '#c9b48a'); 
  });
  k.part(M.TAIL, 0, .95, -.95, () => { const T = [[0, .95, -.92], [0, .86, -1.35], [0, .74, -1.8], [0, .68, -2.25], [0, .74, -2.7], [0, .88, -3.0]]; sweep(k, T, [.24, .18, .135, .1, .065, .04], [re, re, d1, d1, d2], 9); for (let i = 0; i < 8; i++) { const p = mix(T[Math.floor(i * .6)], T[Math.floor(i * .6) + 1], (i * .6) % 1), r = .2 - i * .018; k.push(0, p[1] + r * .8, p[2], 0, 1, -.6); k.extrude([[-.08, 0], [.08, 0], [0, .24 - i * .015]], .04, 0, 0, 0, i % 2 ? d2 : hd, { ry: PI / 2 }); k.pop(); } k.push(0, .88, -3.0); for (const [a, b] of [[.9, .2], [-.9, .2], [.35, .5], [-.35, .5], [0, -.5]]) horn(k, [[0, 0, .05], [Math.sin(a) * .2, b * .2, -.1], [Math.sin(a) * .34, b * .5, -.36]], .06, bn, 5); k.pop(); });
  k.part(M.HEAD, 0, 1.2, .62, () => {
    sweep(k, [[0, 1.2, .58], [0, 1.42, .9], [0, 1.7, 1.02], [0, 1.94, 1.08], [0, 2.02, 1.3]], [.26, .2, .175, .165, .16], [d1, re, re, re], 10); for (let i = 0; i < 6; i++) { const t = i / 5, [y, z] = [[1.05, .77], [1.25, .98], [1.44, 1.1], [1.6, 1.165], [1.75, 1.2], [1.89, 1.225]][i]; k.push(0, y, z, 0, 1, 2.25 - t * .55); k.box(.31 - t * .1, .055, .21, 0, 0, 0, i % 2 ? be : b2, { top: [.85, .8] }); k.pop(); } for (let i = 0; i < 5; i++) { const t = i / 4; k.push(0, 1.42 + t * .6, .72 + t * .22, 0, 1, -1.0); k.extrude([[-.08, 0], [.08, 0], [0, .24]], .04, 0, 0, 0, i % 2 ? d2 : hd, { ry: PI / 2 }); k.pop(); }
    k.ball(.22, 0, 2.06, 1.34, re, [1.05, .88, 1.15], { seg: 11, rings: 7 }); k.push(0, 1.98, 1.66, 0, 1, .12); k.box(.26, .17, .5, 0, 0, 0, re, { top: [.68, .9], bevel: .05 }); k.box(.12, .05, .44, 0, .16, -.02, d1, { top: [.5, .9] }); k.pop(); k.push(0, 1.8, 1.56, 0, 1, .38); k.box(.23, .08, .5, 0, 0, 0, d1, { top: [1.05, .95], bevel: .03 }); k.box(.1, .03, .36, 0, .08, -.02, '#c9506a'); k.pop(); k.glow(1.6, () => k.ball(.1, 0, 1.93, 1.42, la, [1, .7, 1.3], LO));
    bi(k, () => {
      for (const [z, h] of [[1.52, .08], [1.62, .07], [1.72, .08], [1.86, .12]]) { k.cone(.022, h, 4, .115, 1.985, z, bn, { rx: PI }); if (z < 1.8) k.cone(.02, h * .8, 4, .1, 1.87 - (z - 1.5) * .3, z, bn); }
      horn(k, [[.13, 2.2, 1.26], [.27, 2.36, 1.06], [.32, 2.52, .74], [.24, 2.72, .5]], .085, bn, 7); horn(k, [[.17, 2.12, 1.2], [.36, 2.18, 1.02], [.46, 2.28, .8]], .06, hd, 6); horn(k, [[.18, 2.0, 1.22], [.34, 1.96, 1.1], [.44, 1.98, .94]], .045, bn, 5); horn(k, [[.13, 1.86, 1.4], [.2, 1.72, 1.36], [.2, 1.6, 1.42]], .035, bn, 4); horn(k, [[.055, 2.24, 1.4], [.07, 2.42, 1.34], [.05, 2.54, 1.2]], .04, hd, 5); horn(k, [[.06, 2.14, 1.86], [.07, 2.24, 1.9]], .03, hd, 4);
      k.push(.17, 2.12, 1.44, .5); k.ball(.055, 0, 0, 0, d2, [1.3, .9, .7], LO); eye(k, .01, 0, .025, .042, ye, 2.6, [1.2, .85, .7]); k.box(.012, .055, .01, .01, -.027, .052, '#1c0a04'); k.pop(); k.box(.12, .05, .26, .15, 2.165, 1.42, d1, { rx: .3, rz: .35, top: [.8, .8] }); k.ball(.03, .07, 2.12, 1.89, d2, [1, .7, 1], JO); k.part(M.FLAME, .08, 2.14, 1.92, () => k.glow(1.5, () => k.cone(.025, .12, 4, .08, 2.13, 1.92, la)), .6);
      k.metal(.7, () => k.torus(.055, .014, .3, 2.24, .98, go, { seg: 8, tube: 4, rx: .8 }));
    });
  });
  bi(k, s => k.part(s > 0 ? M.WING_L : M.WING_R, .28, 1.32, .15, () => { batWing(k, { sh: [.24, 1.28, .18], el: [.95, 1.78, .1], wr: [1.6, 1.92, .45], tips: [[3.0, 1.78, .3], [2.95, 1.55, -.55], [2.5, 1.38, -1.25], [1.75, 1.25, -1.55]], back: [.27, 1.18, -.75], bone: d1, skin: s2, skin2: sk, r: .075, nail: bn, sag: .26 }); horn(k, [[.95, 1.78, .1], [.92, 1.98, .0], [.98, 2.12, -.08]], .05, bn); for (let i = 0; i < 4; i++) { const t = .2 + i * .2; const p = mix([.24, 1.28, .18], [.95, 1.78, .1], t); k.ball(.07, ...p, re, [1.2, .8, 1], JO); } }, 2.4));
};
CM.b_nihil = k => {
  const ar = '#34294f', a2 = '#4d3d78', a3 = '#221a36', ed = '#8f7fd0', vi = '#7a35ff', v2 = '#5a22c8', v3 = '#b46bff', vd = '#0b0714', cl = '#3a1d73', c2 = '#1a0f33', st = '#b9b2dc';
  // Schattenmantel statt Beinen, schwebend
  k.part(M.ROBE, 0, 1.0, 0, () => { loft(k, [[.24, .5, .46, 0, -.12], [.45, .44, .4, 0, -.07], [.72, .33, .28, 0, -.02], [1.0, .24, .19]], [c2, cl, a3], { seg: 18, wave: .12, jag: .16, dbl: true, inner: vd, open: true }); ring(9, (a, i) => { const x = Math.sin(a), z = Math.cos(a); k.glow(1.2, () => sweep(k, [[x * .3, .62, z * .27 - .04], [x * .4, .36, z * .36 - .12], [x * .34 + z * .08, .2, z * .34 - .24], [x * .46, .06 + (i % 3) * .05, z * .4 - .34]], [.08, .075, .045, 0], i % 2 ? v2 : cl, 5)); }); });
  k.part(M.ROBE, 0, 1.0, .1, () => { k.metal(.5, () => { for (const [x, y, w, h, r] of [[0, .98, .13, .52, 0], [.2, .96, .12, .42, .22], [-.2, .96, .12, .42, -.22]]) { k.push(x, y, .22 - Math.abs(x) * .3, x * 1.6, 1, -.22, r); k.extrude([[-w * .8, 0], [-w, -h * .6], [0, -h], [w, -h * .6], [w * .8, 0]], .035, 0, 0, 0, a2); k.extrude([[-w * .45, -.03], [-w * .5, -h * .55], [0, -h * .82], [w * .5, -h * .55], [w * .45, -.03]], .05, 0, 0, 0, ar); k.pop(); } }); gem(k, 0, .78, .31, .045, .15, v3, 1.5, { seg: 4 }); });
  k.part(M.BODY, 0, 1.0, 0, () => {
    k.metal(.5, () => { loft(k, [[.94, .24, .19], [1.06, .22, .17], [1.2, .3, .23, 0, .01], [1.42, .44, .3, 0, .02], [1.6, .42, .27], [1.7, .22, .17]], [a3, ar, a2, a2, ar], { seg: 10, flat: true }); loft(k, [[.95, .27, .22], [1.04, .265, .215]], ed, { seg: 10, flat: true, open: true });
      for (let i = 0; i < 3; i++) bi(k, () => k.beam([.02, 1.1 + i * .06, .25 + i * .015], [.24, 1.17 + i * .07, .2 + i * .02], .028, ed)); loft(k, [[1.62, .3, .24], [1.82, .36, .3, 0, -.05], [1.86, .33, .27, 0, -.05]], a3, { seg: 9, flat: true, open: true, dbl: true, inner: c2, turn: PI }); });
    // Leere im Brustpanzer
    k.push(0, 1.42, .3, 0, 1, -.08); k.ball(.13, 0, 0, 0, vd, [1, 1.15, .6], { seg: 10, rings: 6 }); k.metal(.6, () => ring(8, (a, i) => { k.push(Math.sin(a) * .15, Math.cos(a) * .17, .03, 0, 1, 0, -a); k.cone(.035, i % 2 ? .1 : .16, 4, 0, 0, 0, ed); k.pop(); })); k.glow(1.6, () => { k.ball(.055, 0, 0, .06, v3, [1, 1, .6], LO); k.torus(.105, .014, 0, 0, .05, vi, { seg: 12, tube: 4, rx: PI / 2 }); }); k.pop();
    // Rückendornen
    bi(k, () => { for (let i = 0; i < 3; i++) { const a = .45 + i * .5; k.metal(.4, () => horn(k, [[Math.sin(a) * .14, 1.5 - i * .06, -.2], [Math.sin(a) * .52, 1.55 + Math.cos(a) * .4, -.42], [Math.sin(a) * .74, 1.6 + Math.cos(a) * .85, -.36]], .07, i % 2 ? ar : a3, 5)); k.glow(1.4, () => spike(k, [Math.sin(a) * .52, 1.55 + Math.cos(a) * .4, -.4], [Math.sin(a) * .74, 1.62 + Math.cos(a) * .88, -.34], .035, vi)); } });
  });
  drape(k, line([.36, 1.66, -.18], [-.36, 1.66, -.18], 9), line([.95, .12, -1.15], [-.95, .12, -1.15], 9), 6, (j, i) => j > 3 ? c2 : j === 0 ? v2 : cl, { jag: .28, fold: .06, inner: v2, bulge: -.12 });
  k.part(M.HEAD, 0, 1.74, .02, () => {
    k.ball(.17, 0, 1.94, .06, vd, [1, 1.15, .95], MI); k.metal(.55, () => { grid(k, [[1.74, .13, .13], [1.86, .2, .2], [2.02, .215, .225], [2.14, .17, .19], [2.22, .05, .06]].map(([y, rx, rz]) => Array.from({ length: 11 }, (_, i) => { const a = .5 + i / 10 * (PI * 2 - 1); return [Math.sin(a) * rx, y, .03 + Math.cos(a) * rz]; })), (j, i) => i < 1 || i > 8 ? a2 : ar, { flat: true, dbl: true, inner: vd });
      bi(k, () => { k.extrude([[0, 0], [.14, -.02], [.1, -.2], [.03, -.26]], .03, .055, 1.92, .22, a2, { ry: .45 }); k.box(.17, .06, .07, .1, 2.02, .21, a2, { rz: .35, ry: .3 }); }); k.box(.05, .3, .06, 0, 1.96, .22, ed, { top: [.6, .8], oz: -.05 });
      ring(7, (a, i) => { const h = .34 - Math.abs(Math.sin(a / 2)) * .12; k.push(Math.sin(a) * .2, 2.1, .03 + Math.cos(a) * .2, a, 1, .18); k.extrude([[-.05, 0], [.05, 0], [.075, h * .45], [0, h], [-.03, h * .4]], .03, 0, 0, 0, i % 2 ? ed : a2); k.pop(); }); });
    for (const s of [-1, 1]) { eye(k, s * .078, 1.965, .215, .042, v3, 3, [1.4, .75, .5]); k.glow(1.4, () => sweep(k, [[s * .12, 1.97, .22], [s * .24, 2.02, .16], [s * .34, 2.1, .04]], [.026, .018, 0], vi, 4)); } jewel(k, 0, 2.15, .24, .035, '#ff3f8a', ed);
  });
  // schwebende Kronenklingen
  for (let i = 0; i < 6; i++) k.part(M.ORBIT, 0, 2.4, 0, () => { const a = i * 1.047, x = Math.sin(a) * .36, z = Math.cos(a) * .36; k.push(x, 2.4, z, a); k.metal(.5, () => { k.push(0, 0, 0, 0, [1, 1, .4]); k.cone(.05, .24, 4, 0, 0, 0, st); k.push(0, 0, 0, 0, 1, PI); k.cone(.05, .1, 4, 0, 0, 0, ed); k.pop(); k.pop(); }); k.glow(1.6, () => k.ball(.018, 0, 0, .025, vi, [1, 1, 1], JO)); k.pop(); }, .9, 0);
  arms(k, .5, 1.6, s => {
    sweep(k, [[.44, 1.58, 0], [.66, 1.34, .02], [.71, 1.16, .1], [.71, 1.1, .32]], [.13, .12, .1, .08], a3, 7);
    k.metal(.55, () => { for (let i = 0; i < 3; i++) loft(k, [[1.42 + i * .1, .3 - i * .04, .28 - i * .04, .56 - i * .02], [1.54 + i * .1, .25 - i * .04, .23 - i * .04, .53 - i * .02], [1.6 + i * .1, .1, .1, .48]], i % 2 ? a2 : ar, { seg: 8, flat: true }); horn(k, [[.62, 1.74, 0], [.84, 1.9, -.02], [.88, 2.14, .04]], .07, ed, 5); horn(k, [[.76, 1.56, 0], [1.0, 1.62, 0], [1.1, 1.8, .02]], .06, ed, 5); horn(k, [[.5, 1.8, -.04], [.58, 2.02, -.08], [.54, 2.2, -.04]], .055, ed, 5); sweep(k, [[.71, 1.17, .08], [.71, 1.1, .3]], [.135, .1], a2, 7, { flat: true }); horn(k, [[.76, 1.18, .12], [.92, 1.26, .02], [.96, 1.36, -.12]], .05, ed, 4); fist(k, .71, 1.08, .4, .1, a2); });
    vein(k, [[.5, 1.62, .235], [.6, 1.52, .27], [.72, 1.55, .245]], .022, vi, 1.6);
    if (s < 0) hold(k, .71, 1.08, .42, .75, -.6, () => { // Seelenschneide
      k.rod([0, -.34, 0], [0, .2, 0], .035, .035, c2, 6); k.metal(.6, () => { k.ball(.06, 0, -.38, 0, ed, [1, 1, 1], LO); bi(k, () => sweep(k, [[0, .2, 0], [.2, .18, 0], [.32, .28, 0], [.34, .42, 0]], [.055, .05, .035, 0], ed, 5)); k.extrude([[-.13, .22], [.13, .22], [.16, .5], [.12, .56], [.15, 1.2], [.0, 1.58], [-.15, 1.2], [-.12, .56], [-.16, .5]], .06, 0, 0, 0, a3); }); k.glow(1.6, () => { for (const q of [-1, 1]) { k.beam([q * .125, .58, 0], [q * .155, 1.2, 0], .03, vi); k.beam([q * .155, 1.2, 0], [0, 1.6, 0], .03, vi); } k.box(.045, .6, .075, 0, .56, 0, v3, { top: [.3, 1] }); k.ball(.055, 0, .4, 0, '#ff3f8a', [1, 1, .9], LO); }); for (const y of [.66, .84, 1.02]) k.metal(.5, () => bi(k, () => spike(k, [.13, y, 0], [.24, y + .06, 0], .035, a2))); });
    else k.glow(1.45, () => { k.ball(.1, .71, 1.28, .44, c2, [1, 1, 1], MI); k.torus(.15, .016, .71, 1.28, .44, v3, { seg: 12, tube: 4, rx: .5 }); k.torus(.13, .012, .71, 1.28, .44, vi, { seg: 12, tube: 4, rx: -.8, rz: .5 }); });
  });
  // zwei geisterhafte Zusatzhände
  bi(k, s => k.part(s > 0 ? M.ARM_L : M.ARM_R, .5, 1.3, -.3, () => k.glow(1.22, () => { sweep(k, [[.4, 1.25, -.3], [.8, 1.05, -.3], [1.05, 1.0, -.05]], [0, .07, .075], v2, 5); k.push(1.06, .98, .02, -.2, 1.5); claw(k, 0, 0, 0, .085, vi, v3, 4, .5); k.pop(); }), .4));
};
CM.b_seraphon = k => {
  const sk = '#ead0b8', wh = '#fff4da', w2 = '#e8d3a0', w3 = '#c9a868', go = '#f0bc3a', g2 = '#b8801e', b1 = '#3a3038', b2 = '#5a4850', cl = '#f6ecd6', red = '#a8283a', lt = '#ffcf4a', cr = '#ff9a1f', hr = '#f3dc9a', dk = '#2a1c20';
  legs(k, .13, .92, () => { k.metal(.6, () => { loft(k, [[.12, .065, .07, .16, -.02], [.3, .1, .1, .165, -.02], [.46, .085, .09, .16, .02], [.52, .11, .12, .16, .03], [.6, .08, .09, .155, .03]], go, { seg: 8, flat: true }); k.push(.16, .13, .0, 0, 1, .55); k.box(.13, .07, .28, 0, -.05, .07, g2, { top: [.7, .7], oz: -.04 }); k.pop(); k.cone(.04, .14, 4, .16, .54, .13, go); bi(k, () => 0); }); sweep(k, [[.13, .94, 0], [.155, .58, .03]], [.12, .085], cl, 8); vein(k, [[.13, .42, .11], [.17, .34, .09], [.15, .24, .085]], .016, cr); k.sheet([[.2, .4, -.06], [.36, .54, -.16], [.4, .7, -.26], [.24, .5, -.12]], wh); }, .55);
  k.part(M.ROBE, 0, .98, 0, () => { bi(k, () => { grid(k, [[.36, .3, .36], [.6, .28, .3], [.98, .19, .17]].map(([y, a, b]) => [[.1, y + (y < .4 ? -.1 : 0), b + .02], [a * .8, y, b * .75], [a, y + .04, 0], [a * .8, y - (y < .4 ? .05 : 0), -b * .8], [.03, y, -b]]), [cl, cl], { dbl: true, inner: w2 }); }); k.metal(.6, () => { grid(k, [[.32, .11], [.6, .1], [.98, .085]].map(([y, w]) => [[-w, y, .2 + (1 - y) * .27], [0, y - (y < .4 ? .1 : 0), .215 + (1 - y) * .27], [w, y, .2 + (1 - y) * .27]]), [go, red], { dbl: true }); }); });
  k.part(M.BODY, 0, 1.0, 0, () => {
    loft(k, [[.94, .19, .155], [1.08, .17, .14], [1.2, .2, .15]], cl, { seg: 10 }); k.metal(.6, () => { loft(k, [[1.12, .19, .15], [1.24, .25, .185, 0, .01], [1.4, .31, .205, 0, .02], [1.52, .27, .17], [1.58, .12, .11]], [g2, go, go, go], { seg: 10, flat: true }); bi(k, () => { k.ball(.13, .125, 1.37, .14, go, [1, .85, .65], LO); k.beam([.02, 1.16, .165], [.2, 1.25, .13], .025, g2); }); loft(k, [[.95, .215, .18], [1.03, .21, .175]], g2, { seg: 10, flat: true, open: true }); loft(k, [[1.55, .15, .14], [1.66, .13, .13, 0, .01]], g2, { seg: 9, flat: true, open: true, dbl: true }); }); sweep(k, [[0, 1.55, 0], [0, 1.72, .02]], .065, sk, 8);
    vein(k, [[.02, 1.5, .205], [-.05, 1.42, .235], [.03, 1.33, .235], [-.03, 1.24, .215], [.03, 1.17, .175]], .022, cr, 1.6); vein(k, [[-.05, 1.42, .235], [-.17, 1.46, .2], [-.24, 1.4, .17]], .018, cr, 1.6); vein(k, [[.03, 1.33, .235], [.15, 1.28, .2]], .018, cr, 1.6); jewel(k, 0, .98, .2, .04, '#ff4f3a', go);
  });
  k.part(M.HEAD, 0, 1.7, 0, () => {
    k.ball(.18, 0, 1.87, .03, sk, [.95, 1.12, 1], { seg: 12, rings: 8 }); loft(k, [[1.68, .06, .05, 0, .1], [1.74, .125, .11, 0, .075], [1.82, .165, .145, 0, .05]], sk, { seg: 10 }); k.box(.04, .085, .05, 0, 1.79, .205, sk, { top: [.6, .4], oz: -.02 }); k.box(.075, .018, .02, 0, 1.745, .185, '#a5605a');
    // Augenbinde mit glühenden Augen
    loft(k, [[1.845, .18, .19, 0, .035], [1.92, .182, .192, 0, .03]], red, { seg: 14, open: true, dbl: true }); for (const s of [-1, 1]) { eye(k, s * .07, 1.885, .215, .034, lt, 3, [1.4, .7, .4]); vein(k, [[s * .07, 1.86, .222], [s * .075, 1.79, .2], [s * .06, 1.74, .18]], .012, cr, 1.6); } drape(k, [[-.04, 1.9, -.16], [.04, 1.88, -.16]], [[-.2, 1.5, -.42], [-.08, 1.44, -.46]], 3, red, { type: k.cur.t });
    k.ball(.2, 0, 1.92, -.015, hr, [1, 1, 1], { seg: 11, rings: 7, rx: -.4 }); for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * .36; sweep(k, [[Math.sin(a) * .15, 1.98, Math.cos(a) * .15], [Math.sin(a) * .23, 1.8, Math.cos(a) * .22], [Math.sin(a) * .21, 1.62 - (i % 2) * .06, Math.cos(a) * .26], [Math.sin(a) * .28, 1.46 - (i % 2) * .08, Math.cos(a) * .32]], [.055, .065, .05, 0], i % 2 ? hr : '#d9b868', 5); }
    // zerbrochener Heiligenschein
    k.push(0, 2.24, -.06, 0, 1, .28, .1); k.glow(1.45, () => { k.torus(.3, .028, 0, 0, 0, lt, { seg: 13, tube: 5, arc: 4.2, ry: -2.6 }); k.torus(.3, .028, .05, .06, .06, lt, { seg: 4, tube: 5, arc: .9, ry: 2.05, rz: .25 }); spike(k, [.26, .02, .2], [.35, .1, .25], .02, cr); }); ring(10, (a, i) => { if (i > 1 && i < 9) k.push(Math.sin(a + PI) * .33, 0, Math.cos(a + PI) * .33, a + PI, 1, PI / 2).glow(1.4, () => k.cone(.025, .1 + (i % 2) * .06, 4, 0, 0, 0, go)).pop(); }); k.pop();
  });
  // drei Flügelpaare: Licht oben, Übergang, verkohlt unten
  bi(k, s => {
    const W = s > 0 ? M.WING_L : M.WING_R;
    k.part(W, .12, 1.48, -.14, () => featherWing(k, { pts: [[.1, 1.46, -.14], [.42, 1.86, -.24], [.82, 2.1, -.22], [1.25, 2.08, -.16]], r: .06, bone: w2, tip: [.85, .25, -.1], root: [.25, -1, -.2], rows: [{ n: 12, len: 1.05, w: .085, cols: [w2, wh] }, { n: 10, len: .68, w: .085, cols: [wh, '#fff9ea'], z: .035 }, { n: 9, len: .36, w: .08, cols: ['#fff9ea', w2], z: .06 }, { n: 8, len: .2, w: .065, cols: [go], z: .075 }] }), 2.2);
    k.part(W, .12, 1.36, -.18, () => featherWing(k, { pts: [[.1, 1.36, -.2], [.5, 1.46, -.34], [.95, 1.38, -.36]], r: .05, bone: w3, tip: [1, -.35, -.2], root: [.3, -1, -.2], rows: [{ n: 10, len: .85, w: .08, cols: [w3, '#8a6a4a'] }, { n: 8, len: .5, w: .08, cols: [w2, w3], z: .035 }, { n: 7, len: .24, w: .065, cols: [wh, w2], z: .055 }] }), 2.2, -.5);
    k.part(W, .1, 1.2, -.18, () => { featherWing(k, { pts: [[.08, 1.22, -.2], [.42, 1.08, -.4], [.75, .82, -.44]], r: .045, bone: b1, tip: [.7, -1, -.2], root: [.1, -1, -.2], rows: [{ n: 8, len: .72, w: .07, cols: [b1, b2] }, { n: 6, len: .36, w: .07, cols: [b2, b1], z: .04 }] }); k.glow(1.5, () => { for (let i = 0; i < 4; i++) k.ball(.02, .45 + i * .12, .62 - i * .09 + (i % 2) * .1, -.38, cr, [1, 1, 1], JO); }); }, 2.2, -1);
  });
  arms(k, .3, 1.47, s => {
    sweep(k, [[.28, 1.48, 0], [.42, 1.28, .02], [.47, 1.14, .08], [.47, 1.08, .3]], [.075, .075, .06, .05], sk, 8); k.metal(.6, () => { loft(k, [[1.38, .17, .16, .34], [1.48, .16, .15, .33], [1.57, .07, .07, .29]], go, { seg: 8, flat: true }); loft(k, [[1.48, .15, .14, .3], [1.58, .12, .12, .28], [1.62, .04, .04, .25]], g2, { seg: 8, flat: true }); sweep(k, [[.47, 1.13, .1], [.47, 1.085, .28]], [.09, .07], go, 8, { flat: true }); k.extrude([[0, -.1], [.13, .05], [.06, .06], [0, .2]], .025, .54, 1.12, .14, go, { ry: PI / 2 + .3 }); }); fist(k, .47, 1.06, .37, .068, sk);
    if (s < 0) hold(k, .47, 1.06, .38, .7, -.5, () => { k.metal(.6, () => { k.rod([0, -.2, 0], [0, .12, 0], .026, .026, red, 6); k.ball(.045, 0, -.22, 0, go, [1, 1, 1], LO); bi(k, () => { k.sheet([[0, .12, .02], [.26, .24, .02], [.32, .16, 0], [.16, .08, 0]], go); k.sheet([[0, .14, 0], [.2, .3, 0], [.26, .24, .0], [.08, .1, 0]], g2); }); }); jewel(k, 0, .14, .05, .03, '#ff4f3a', go); k.glow(1.5, () => { blade(k, .16, .075, .035, 1.2, lt, .22, .9); }); k.glow(1.4, () => { for (let i = 0; i < 6; i++) { const y = .35 + i * .15, q = i % 2 ? 1 : -1; k.sheet([[q * .05, y, 0], [q * .15, y + .12, .01], [q * .12, y + .32, 0], [q * .04, y + .2, 0]], i % 3 ? cr : '#ff6a1a'); } }); });
    else { // Waage des Richters
      k.metal(.6, () => { k.rod([.47, 1.0, .4], [.47, 1.52, .4], .018, .018, go, 6); k.beam([.2, 1.5, .4], [.74, 1.42, .4], .032, go); k.ball(.04, .47, 1.54, .4, go, [1, 1, 1], LO); k.cone(.03, .12, 4, .47, 1.56, .4, go); for (const [x, y] of [[.2, 1.5], [.74, 1.42]]) { ring(3, a => k.beam([x, y, .4], [x + Math.sin(a) * .1, y - .24, .4 + Math.cos(a) * .1], .009, g2)); loft(k, [[y - .29, .04, .04, x, .4], [y - .25, .11, .11, x, .4], [y - .235, .12, .12, x, .4]], go, { seg: 9, dbl: true, open: true }); } }); k.glow(1.6, () => k.ball(.05, .74, 1.23, .4, lt, [1, .9, 1], LO)); k.ball(.05, .2, 1.27, .4, dk, [1, .9, 1], LO); }
  });
  for (let i = 0; i < 4; i++) k.part(M.ORBIT, 0, 1.1, 0, () => { const a = i * PI / 2, x = Math.sin(a) * 1.0, z = Math.cos(a) * 1.0, y = .6 + i * .22; k.sheet([[x, y, z], [x + .05, y - .08, z + .02], [x + .03, y - .24, z + .05], [x - .03, y - .1, z]], i % 2 ? b1 : wh); }, .6, i * 2);
};
CM.b_xalthor = k => {
  const p1 = '#4a2494', p2 = '#6e35c8', p3 = '#2a1460', p4 = '#160b38', mg = '#c04cff', pk = '#ff5ac8', cy = '#46d8ff', ye = '#ffd84a', bn = '#d9c8f0', st = '#eae0ff', ar = '#241a44', ed = '#8c78c8';
  const neb = (j, i) => [p1, p2, p1, p3, '#7a3fd8', p3][(i * 2 + j * 3) % 6], star = (x, y, z, r = .016, c = st) => k.glow(1.8, () => k.ball(r, x, y, z, c, [1, 1, 1], JO));
  const tent = (pts, r, seg = 8) => { sweep(k, pts, pts.map((_, i) => r * (1 - i / (pts.length - 1)) ** .7), (j, i) => i === 0 || i === seg - 1 ? mg : (i + j) % 3 ? p1 : p2, seg); for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], q = r * (1 - i / (pts.length - 1)) ** .7; k.glow(1.5, () => k.ball(q * .32, a[0], a[1], a[2] + q * .85, i % 2 ? pk : cy, [1, 1, .6], JO)); } };
  // Unterleib aus kosmischen Tentakeln
  ring(7, (a, i) => { const x = Math.sin(a), z = Math.cos(a), w = (i % 2 ? 1 : -1) * .22; k.part(i % 2 ? M.LEG_L : M.LEG_R, x * .25, .85, z * .22, () => tent([[x * .2, .98, z * .18], [x * .42, .72, z * .38], [x * .55 + z * w, .42, z * .52 - x * w], [x * .72 + z * w * 1.6, .16, z * .7 - x * w * 1.6], [x * 1.0 + z * w, .08, z * .96 - x * w], [x * 1.16 - z * w * .4, .24, z * 1.1 + x * w * .4], [x * 1.08 - z * w, .36, z * 1.0 + x * w]], .15), .3, 0); }, .22);
  k.part(M.ROBE, 0, 1.0, 0, () => { loft(k, [[.42, .16, .15], [.7, .3, .28], [1.0, .42, .38]], [p4, p3], { seg: 12, open: true, wave: .1 }); });
  k.part(M.BODY, 0, 1.1, 0, () => {
    k.ball(.62, 0, 1.42, 0, p1, [1.02, 1, .92], { seg: 14, rings: 9 }); loft(k, [[.82, .3, .27], [1.0, .5, .44]], p3, { seg: 14, open: true });
    // Panzerlider über dem großen Auge
    k.push(0, 1.52, .26, 0, 1, -.05); k.ball(.42, 0, 0, .06, '#efe6ff', [1, .92, .82], { seg: 13, rings: 8 }); vein(k, [[-.36, .1, .22], [-.28, .06, .31], [-.22, .1, .35]], .012, pk, 1.3); vein(k, [[.35, -.08, .23], [.27, -.05, .32], [.22, -.1, .345]], .012, pk, 1.3); vein(k, [[.3, .18, .25], [.22, .14, .335]], .012, pk, 1.3);
    k.glow(1.4, () => { k.push(0, 0, .335); const D = (r0, r1, z0, z1, c, n = 16) => grid(k, [[r1, z1], [r0, z0]].map(([r, z]) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2; return [-Math.sin(a) * r, Math.cos(a) * r, z]; })).reverse(), c, { closed: true, dbl: true }); D(.245, .17, .0, .075, (j, i) => i % 2 ? mg : '#8a2be2'); D(.17, .1, .075, .1, (j, i) => i % 2 ? pk : ye); k.pop(); }); k.ball(.105, 0, 0, .425, '#05020c', [.62, 1.35, .4], { seg: 8, rings: 6 }); star(.05, .09, .47, .02, '#fff'); k.pop();
    k.metal(.45, () => { grid(k, [[.0, .5], [.35, .57], [.75, .6], [1.1, .58]].map(([t, r]) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - .5) * 2.5, e = .62 + t * .75 - Math.cos(a) * .2; return [Math.sin(a) * Math.cos(e - .1) * .68 * 1.05, 1.44 + Math.sin(e) * .66, Math.cos(a) * Math.cos(e - .25) * .7 + .04]; })), [ar, p4, ar], { dbl: true, flat: true }); bi(k, () => { for (let i = 0; i < 3; i++) horn(k, [[.12 + i * .17, 1.98 - i * .09, .28 - i * .08], [.22 + i * .26, 2.2 - i * .08, .34 - i * .1], [.26 + i * .34, 2.5 - i * .17, .2 - i * .1]], .075 - i * .008, i % 2 ? ed : bn, 6); }); horn(k, [[0, 2.02, .24], [0, 2.3, .36], [0, 2.62, .2]], .085, bn, 6); });
    // Schlund unter dem Auge
    k.push(0, 1.0, .42, 0, 1, .28); k.ball(.29, 0, 0, 0, p4, [1.15, .5, .6], { seg: 12, rings: 6 }); k.glow(1.5, () => k.ball(.15, 0, 0, .1, pk, [1.3, .5, .6], LO)); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.4, x = Math.sin(a) * .3, z = Math.cos(a) * .17; k.cone(.034, .15 - Math.abs(i - 4) * .01, 4, x, .1, z, bn, { rx: PI }); if (i % 2) k.cone(.032, .13, 4, x * .9, -.12, z, bn); } k.pop();
    // Nebenaugen
    for (const [x, y, z, r, c] of [[.5, 1.72, .22, .075, ye], [-.54, 1.62, .2, .085, cy], [.56, 1.3, .26, .06, cy], [-.5, 1.24, .3, .065, ye], [.36, 1.92, .1, .05, pk], [-.34, 1.94, .08, .055, ye]]) { const n = norm([x, y - 1.42, z]); k.ball(r * 1.3, x, y, z, p4, [1, 1, 1], LO); k.glow(1.4, () => k.ball(r, x + n[0] * r * .55, y + n[1] * r * .55, z + n[2] * r * .55 + .01, c, [1, 1, 1], LO)); k.ball(r * .36, x + n[0] * r * 1.35, y + n[1] * r * 1.35, z + n[2] * r * 1.35 + .02, '#05020c', [.7, 1.3, .7], JO); }
    // Sternennebel auf der Haut
    for (let i = 0; i < 18; i++) { const a = 1.3 + (i * 2.4) % 3.7, e = -.6 + (i * .73) % 1.7; star(Math.sin(a) * Math.cos(e) * .635, 1.42 + Math.sin(e) * .625, Math.cos(a) * Math.cos(e) * .575, .012 + (i % 3) * .006, [st, cy, pk][i % 3]); } for (let i = 0; i < 7; i++) { const a = 1.7 + i * .5; k.glow(1.15, () => k.ball(.16, Math.sin(a) * .52, 1.42 + Math.sin(i * 2) * .3, Math.cos(a) * .47, i % 2 ? '#8a3fe0' : '#3f4fd8', [1, .8, 1], LO)); }
    // Rückendornen
    for (let i = 0; i < 5; i++) horn(k, [[0, 1.9 - i * .22, -.36 - Math.sin(i * .8) * .16], [0, 2.02 - i * .24, -.66 - Math.sin(i * .8) * .16], [0, 2.2 - i * .26, -.84 - Math.sin(i * .8) * .12]], .08, i % 2 ? ed : bn, 5);
  });
  // Planetenring + Monde
  k.push(0, .9, 0, 0, 1, .09, .07); k.part(M.SPIN_Y, 0, 0, 0, () => { k.glow(1.25, () => { grid(k, [[.92, .0], [1.04, .012], [1.2, .0]].map(([r, y]) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; })).reverse(), (j, i) => [mg, '#6a3fe8', pk, '#4a2ab0'][(i + j * 2) % 4], { closed: true, dbl: true, flat: true }); }); ring(12, (a, i) => k.blob(.035 + (i % 3) * .015, Math.sin(a) * 1.27, Math.sin(i * 2) * .04, Math.cos(a) * 1.27, i % 2 ? ed : '#6a5a98', [1, .8, 1], .25, { seg: 5, rings: 3 })); }, .35); k.pop();
  [[1.42, .4, .13, '#3f8fd8', 0], [1.36, -.35, .1, '#e0783a', 2.1], [1.48, .75, .08, '#4fd0a0', 4.2]].forEach(([R, y, r, c, a], i) => k.part(M.ORBIT, 0, 1.4, 0, () => { const x = Math.sin(a) * R, z = Math.cos(a) * R; k.glow(1.12, () => k.ball(r, x, 1.4 + y, z, c, [1, 1, 1], { seg: 9, rings: 6 })); k.ball(r * .5, x + r * .4, 1.4 + y + r * .4, z + r * .55, '#e8f0ff', [1, .5, .8], JO); if (i === 1) k.torus(r * 1.7, r * .14, x, 1.4 + y, z, ye, { seg: 12, tube: 3, rx: .4 }); }, .5 + i * .13, i));
  arms(k, .58, 1.35, s => {
    tent([[.48, 1.32, .05], [.84, 1.3, .06], [1.08, 1.12, .16], [1.12, .96, .4], [1.08, .98, .6]].map(q => q), .19); k.metal(.45, () => { sweep(k, [[.62, 1.31, .06], [.82, 1.3, .06]], [.2, .17], ar, 7, { flat: true }); horn(k, [[.74, 1.44, .04], [.9, 1.66, 0], [1.06, 1.78, .04]], .07, bn, 5); }); 
    k.push(1.09, .97, .52, 0, 1.7); claw(k, 0, 0, 0, .1, p2, bn, 4, .55); sweep(k, [[-.04, -.05, .02], [-.06, -.14, .12], [-.02, -.13, .22]], [.04, .035, 0], p2, 5); k.pop();
    if (s < 0) { k.glow(1.5, () => { k.ball(.15, 1.09, 1.26, .68, p4, [1, 1, 1], { seg: 9, rings: 6 }); k.torus(.21, .02, 1.09, 1.26, .68, mg, { seg: 14, tube: 4, rx: .5 }); k.torus(.19, .014, 1.09, 1.26, .68, pk, { seg: 14, tube: 4, rx: -.7, rz: .5 }); k.ball(.06, 1.09, 1.26, .8, pk, [1, 1, .6], LO); }); } else { k.glow(1.5, () => { shard(k, [1.09, 1.12, .66], [1.09, 1.5, .66], .07, cy, 1.4, 5); shard(k, [1.09, 1.16, .66], [1.09, 1.04, .66], .07, cy, 1.4, 5); }); }
  });
  bi(k, s => k.part(s > 0 ? M.ARM_L : M.ARM_R, .42, 1.75, -.25, () => tent([[.36, 1.7, -.25], [.72, 1.92, -.36], [1.0, 1.86, -.4], [1.2, 2.06, -.3], [1.14, 2.32, -.2], [.98, 2.36, -.14]], .12, 7), .35));
};
CM.b_terragor = k => {
  const r1 = '#8d8f86', r2 = '#70736e', r3 = '#a8a99c', r4 = '#55585a', gr = '#6da03c', g2 = '#88b848', g3 = '#4f7d2e', sn = '#f2f7fb', wd = '#6d4a30', am = '#ffa51f', wt = '#6fc8f0', ro = '#5c4632', re = '#c25a34', stn = '#b5a78c';
  const slab = (w, h, d, x, y, z, c, o) => rock(k, w, h, d, x, y, z, c, { seg: 8, ...o }), moss = (r, x, y, z, s = [1.3, .4, 1], c = gr) => k.blob(r, x, y, z, c, s, .18, { seg: 7, rings: 3 });
  const tree = (x, y, z, s, t = 0) => { k.push(x, y, z, x * 5, s); k.cyl(.025, .035, .12, 5, 0, -.02, 0, wd); if (t) for (let i = 0; i < 3; i++) k.cone(.13 - i * .03, .15, 5, 0, .07 + i * .085, 0, i % 2 ? g2 : g3); else { k.blob(.12, 0, .2, 0, g2, [1, .95, 1], .2, { seg: 6, rings: 4 }); k.blob(.08, .08, .15, .03, gr, [1, .9, 1], .2, { seg: 5, rings: 3 }); } k.pop(); };
  legs(k, .4, .68, s => { slab(.46, .42, .46, .4, .36, 0, r2); slab(.62, .36, .68, .44, 0, .04, r1); slab(.4, .16, .22, .44, .46, .22, r3); for (let i = 0; i < 3; i++) slab(.19, .17, .24, .26 + i * .18, 0, .4, i % 2 ? r2 : r3); moss(.2, .46, .36, .12, [1.4, .35, 1.1]); for (let i = 0; i < 4; i++) sweep(k, [[.24 + i * .13, .62, .22], [.22 + i * .14, .44, .32], [.26 + i * .13, .26, .38]], [.025, .022, 0], i % 2 ? g3 : ro, 4); vein(k, [[.36, .3, .37], [.44, .22, .39], [.4, .12, .39]], .026, am); if (s > 0) tree(.64, .34, -.08, .8, 1); });
  k.part(M.BODY, 0, .75, 0, () => {
    loft(k, [[.56, .42, .36], [.76, .62, .48, 0, .0], [1.04, .78, .56, 0, -.02], [1.32, .84, .58, 0, -.08], [1.56, .72, .52, 0, -.16], [1.74, .48, .4, 0, -.22]], [r4, r2, r1, r1, r3], { seg: 11, flat: true, sq: .35, turn: .2 });
    slab(.62, .42, .26, .3, .98, .42, r3, { ry: .3 }); slab(.58, .44, .26, -.3, .96, .42, r1, { ry: -.3 }); slab(.5, .26, .24, 0, .74, .42, r2); slab(.38, .3, .24, .5, .74, .24, r1); slab(.38, .3, .24, -.5, .74, .22, r3); 
    // glühender Kern in Felsspalte + Runen
    k.glow(1.55, () => k.ball(.12, 0, 1.12, .5, am, [.8, 1.5, .5], { seg: 6, rings: 4, smooth: false })); vein(k, [[0, .98, .55], [.04, .88, .55], [-.03, .78, .535]], .035, am, 1.6); vein(k, [[.12, 1.16, .54], [.26, 1.22, .575], [.32, 1.12, .575], [.44, 1.16, .54]], .028, am, 1.5); vein(k, [[-.12, 1.16, .54], [-.26, 1.24, .565], [-.34, 1.14, .57], [-.45, 1.2, .53]], .028, am, 1.5);
    // Gebirge auf dem Rücken mit Schneegipfeln
    for (const [x, z, h, w, sc] of [[0, -.42, 1.02, .5, 1], [.36, -.36, .68, .38, .8], [-.38, -.38, .78, .4, .85], [.14, -.7, .6, .36, .7], [-.2, -.72, .52, .34, .7]]) { const y = 1.5 - (z < -.6 ? .22 : 0), n = 7, q = Array.from({ length: n }, () => .85 + k.r() * .3); const R = [[0, w], [h * .4, w * .66], [h * .68, w * .36], [h, 0]].map(([yy, r], j) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2 + j * .2, f = q[(i + j) % n]; return [x + Math.sin(a) * r * f, y + yy + (j === 2 ? (i % 2) * .07 * sc : 0), z + Math.cos(a) * r * f]; })); grid(k, R, (j, i) => j === 2 ? sn : j === 1 ? (i % 2 ? r1 : r2) : (i % 3 ? r2 : r4), { closed: true, flat: true }); }
    // Almen, Wald
    moss(.34, .46, 1.68, .02, [1.2, .32, 1]); moss(.34, -.46, 1.68, .0, [1.2, .32, 1.05], g2); moss(.22, 0, 1.72, .1, [1.5, .35, .8], g3); for (const [x, y, z, s, t] of [[.36, 1.74, .12, 1, 0], [.58, 1.7, .12, .85, 1], [.62, 1.7, -.14, 1.05, 1], [-.62, 1.7, -.12, 1.1, 1], [-.66, 1.68, .1, .8, 1], [-.16, 1.78, .08, .7, 1], [.2, 1.78, .02, .85, 1], [-.52, 1.24, -.58, .8, 1], [.5, 1.2, -.58, .9, 1]]) tree(x, y, z, s, t);
    // Turmruine + Hütte
    k.push(-.42, 1.72, .12, .4); loft(k, [[0, .13, .13], [.3, .11, .11], [.33, .135, .135], [.4, .135, .135]], [stn, '#9a8c72', stn], { seg: 8, flat: true }); ring(5, a => k.box(.05, .07, .05, Math.sin(a) * .115, .4, Math.cos(a) * .115, stn, { ry: a })); k.glow(.9, () => k.box(.045, .08, .02, 0, .16, .115, '#ffd27a')); k.box(.06, .09, .02, .0, 0, .125, wd); k.rod([0, .38, 0], [0, .72, 0], .01, .01, wd, 4); k.sheet([[0, .7, 0], [.16, .66, .02], [0, .58, 0]], re); k.pop();
    k.push(.44, 1.74, -.02, -.3, .85); k.box(.2, .13, .16, 0, 0, 0, '#c9a878'); k.extrude([[-.14, 0], [.14, 0], [0, .12]], .22, 0, .13, 0, re); k.glow(.9, () => k.box(.04, .05, .02, .05, .05, .08, '#ffd27a')); k.box(.045, .08, .02, -.04, 0, .08, wd); k.box(.03, .1, .03, .06, .17, -.03, r4); k.pop();
    // Wasserfall links über die Brust
    k.glow(1.1, () => { grid(k, [[1.02, .58, .5], [1.2, .6, .52], [1.42, .6, .48], [1.6, .56, .4], [1.72, .5, .26]].map(([y, x, z], j) => [-1, 0, 1].map(i => [x + .05 + i * (.075 - j * .008), y, z + (i ? 0 : .025)])), (j, i) => (i + j) % 2 ? wt : '#a8e4fb', { dbl: true }); }); k.ball(.1, .58, 1.0, .5, '#e8f8ff', [1.2, .5, .8], LO); k.ball(.07, .5, 1.03, .54, '#ffffff', [1, .6, .8], JO);
    // Rankengürtel
    for (let i = 0; i < 9; i++) { const x = (i - 4) * .13; sweep(k, [[x, .84, .5 - Math.abs(x) * .35], [x * 1.05, .66, .5 - Math.abs(x) * .4], [x * 1.1, .5 - (i % 3) * .06, .42 - Math.abs(x) * .3]], [.03, .025, 0], i % 2 ? g3 : ro, 4); }
  });
  k.part(M.HEAD, 0, 1.42, .3, () => {
    slab(.66, .4, .5, 0, 1.4, .5, r1); slab(.7, .17, .4, 0, 1.64, .6, r3); slab(.52, .24, .42, 0, 1.24, .56, r2); slab(.18, .24, .2, 0, 1.44, .76, r3, { rx: -.1 }); bi(k, () => { slab(.2, .3, .3, .32, 1.36, .56, r2); k.ball(.095, .155, 1.565, .735, '#241c18', [1.35, .85, .5], LO); eye(k, .155, 1.565, .765, .058, am, 3, [1.3, .85, .5]); k.box(.27, .1, .16, .16, 1.61, .73, r2, { rz: .26, top: [.85, .8] }); horn(k, [[.3, 1.72, .5], [.52, 1.8, .5], [.64, 2.0, .58], [.6, 2.16, .68]], .1, r4, 6); vein(k, [[.27, 1.5, .78], [.32, 1.4, .76], [.28, 1.32, .76]], .02, am, 1.5); });
    k.box(.36, .05, .05, 0, 1.375, .79, '#241c18'); for (const x of [-.13, -.04, .05, .14]) k.box(.06, .06, .05, x, 1.35, .8, r3, { top: [.8, 1] });
    // Moosbart mit Wurzeln
    for (let r = 0; r < 2; r++) for (let i = 0; i < 7 - r; i++) { const x = (i - (6 - r) / 2) * .095, L = .5 - Math.abs(x) * .9 - r * .1; sweep(k, [[x, 1.34 - r * .03, .74 + r * .07 - Math.abs(x) * .25], [x * 1.1, 1.34 - L * .5, .84 + r * .06 - Math.abs(x) * .3], [x * .8, 1.34 - L, .78 + r * .05 - Math.abs(x) * .2]], [.06, .055, 0], [g3, gr, g2, ro][(i + r) % 4], 4); }
    moss(.26, 0, 1.82, .54, [1.25, .35, .85]); tree(.1, 1.86, .5, .9, 0); tree(-.14, 1.85, .54, .65, 1); k.push(-.02, 1.88, .66, 0, .5); k.cyl(.02, .025, .1, 5, 0, 0, 0, sn); k.cone(.07, .07, 7, 0, .08, 0, re); k.pop();
  });
  arms(k, .84, 1.42, s => {
    slab(.6, .52, .62, .96, 1.24, -.02, r1, { rz: -.18 }); moss(.27, .98, 1.72, -.02, [1.2, .35, 1.1], s > 0 ? gr : g2); tree(1.02, 1.78, -.08, 1.05, 1); tree(.88, 1.78, .06, .75, s > 0 ? 0 : 1); slab(.36, .34, .36, 1.05, .96, .04, r4); slab(.56, .5, .56, 1.1, .54, .12, s < 0 ? r3 : r1); vein(k, [[.96, .9, .4], [1.08, .8, .42], [1.02, .7, .43], [1.16, .62, .42]], .03, am, 1.5); slab(.5, .3, .46, 1.1, .3, .2, r2); for (let i = 0; i < 3; i++) sweep(k, [[1.18, 1.12, .12 - i * .1], [1.27, .98, .14 - i * .11], [1.37, .74 - i * .05, .14 - i * .1]], [.03, .025, 0], i % 2 ? ro : g3, 4);
    for (let i = 0; i < 4; i++) { const x = .92 + i * .12; slab(.14, .2, .2, x, .28, .42, i % 2 ? r1 : r3); }
    if (s < 0) hold(k, 1.1, .4, .36, .9, -.35, () => { // entwurzelter Baum als Keule
      sweep(k, [[0, -.55, 0], [.02, -.1, 0], [-.02, .4, .02], [.02, .85, 0]], [.085, .1, .12, .17], [wd, '#7d5836', wd], 8, { flat: true }); ring(7, (a, i) => sweep(k, [[Math.sin(a) * .1, .8, Math.cos(a) * .1], [Math.sin(a) * .28, .95 + (i % 2) * .06, Math.cos(a) * .28], [Math.sin(a + .3) * .4, 1.12 - (i % 3) * .1, Math.cos(a + .3) * .4]], [.065, .045, 0], i % 2 ? wd : ro, 5)); k.blob(.21, 0, .98, 0, '#7a5a3a', [1.1, .8, 1.1], .2, { seg: 7, rings: 4 }); k.blob(.13, .1, 1.1, .05, r2, [1, 1, 1], .2, { seg: 6, rings: 4 }); for (let i = 0; i < 3; i++) { const a = i * 2.1; sweep(k, [[0, -.45 + i * .06, 0], [Math.sin(a) * .16, -.56, Math.cos(a) * .16]], [.03, .015], wd, 4); k.blob(.11, Math.sin(a) * .2, -.6, Math.cos(a) * .2, i % 2 ? g2 : gr, [1, .8, 1], .2, { seg: 5, rings: 3 }); } });
  });
  // Wolken und Vögel, die den Titanen umkreisen
  for (let i = 0; i < 4; i++) k.part(M.ORBIT, 0, 1.9, 0, () => { const a = i * 1.7, x = Math.sin(a) * 1.35, z = Math.cos(a) * 1.35, y = 1.75 + (i % 2) * .28; k.glow(1.08, () => { k.ball(.13, x, y, z, '#ffffff', [1.3, .6, 1], LO); k.ball(.09, x + z * .12, y - .01, z - x * .12, '#f2f6fb', [1.2, .65, 1], LO); k.ball(.08, x - z * .11, y - .01, z + x * .11, '#f2f6fb', [1.2, .6, 1], JO); }); }, .22, i);
  for (let i = 0; i < 4; i++) k.part(M.ORBIT, 0, 2.3, 0, () => { const a = i * 1.5, x = Math.sin(a) * .95, z = Math.cos(a) * .95, y = 2.3 + i * .08, t = [Math.cos(a), 0, -Math.sin(a)], n = [Math.sin(a), 0, Math.cos(a)]; const q = (u, v, w) => [x + t[0] * u + n[0] * v, y + w, z + t[2] * u + n[2] * v]; k.sheet([q(.04, 0, 0), q(0, .1, .05), q(-.03, 0, 0)], '#3a3d48'); k.sheet([q(.04, 0, 0), q(0, -.1, .05), q(-.03, 0, 0)], '#3a3d48'); }, .8, i * .7);
};
export const CHAR_IDS = Object.keys(CM);
const cache = new Map();
export function buildChar(id) { if (cache.has(id)) return cache.get(id); const k = new Kit(hashStr(id)); CM[id](k); const g = k.build({ aoHeight: .35 }); cache.set(id, g); return g; }
