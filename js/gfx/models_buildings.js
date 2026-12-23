// Gebäudemodelle: BM[id] = (k, st, tier, era) => void. tier 0…5, era 0…9
import { Kit, M } from './kit.js';
import * as ARCH from './arch.js';
import { hashStr } from '../core/rng.js';
import { BM2 } from './models_buildings2.js';
const BM = {};

// ══════════ Sparsame Fassungen häufiger Bausteine (gleiche Optik, weniger Dreiecke) ══════════
/** Behält ab Dreieck t0 nur Dreiecke, für die keep(Eckindex) gilt */
function sieve(k, t0, keep) {
  const A5 = [[k.pos, 3], [k.nor, 3], [k.col, 3], [k.fxa, 4], [k.piv, 3]], n = k.pos.length / 9; let o = t0;
  for (let i = t0; i < n; i++) { if (!keep(i * 9)) continue; if (o !== i) for (const [a, m] of A5) for (let j = 0; j < 3 * m; j++) a[o * 3 * m + j] = a[i * 3 * m + j]; o++; }
  for (const [a, m] of A5) a.length = o * 3 * m;
}
const NB = { nobottom: true }, half = (r, n = 6) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * Math.PI) * r, Math.sin(i / n * Math.PI) * r]);
/** Einseitige Kreisscheibe, Blick +Z */
function disc(k, r, n, x, y, z, col) { for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318; k.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], col); } }
const LITE = {
  wall(k, w, h, d, x, y, z, st, o = {}) {
    if (st.kind !== 'wattle' && st.kind !== 'brick') return ARCH.wall(k, w, h, d, x, y, z, st, o);
    const bh = o.base ?? Math.min(.5, h * .22), H = h - bh, Y = y + bh; if (bh) k.box(w + .16, bh, d + .16, x, y, z, st.stone, { bevel: .05 }); k.box(w, H, d, x, Y, z, o.color || st.wall, NB);
    for (const [fw, off, ry] of [[w, d / 2 + .035, 0], [w, d / 2 + .035, Math.PI], [d, w / 2 + .035, Math.PI / 2], [d, w / 2 + .035, -Math.PI / 2]]) k.at(x, Y, z, ry, () => {
      if (st.kind === 'wattle') { const n = Math.max(2, Math.round(fw / .8)); for (let i = 0; i < n; i++) k.cyl(.055, .07, H + .04, 5, -fw / 2 + i * fw / n, 0, off - .02, st.beam, { open: true }); for (let i = 0; i < 2; i++) k.box(fw, .07, .06, 0, H * (.35 + i * .4), off, st.wall2, NB); }
      else { const n = Math.max(2, Math.round(H / .46)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(i % 2 ? .3 : .2, H / n * .86, .08, s * (fw / 2 - (i % 2 ? .13 : .08)), i * H / n, off, st.stone, NB); k.box(fw + .14, .11, .12, 0, H - .11, off, st.stone); for (let i = 0; i < Math.round(fw * H * .6); i++) k.box(.26, .1, .05, k.rnd(-fw * .4, fw * .4), k.rnd(.1, H - .3), off - .005, st.wall2, NB); }
    });
  },
  win(k, x, y, z, ry, st, w = .5, h = .7, o = {}) {
    k.at(x, y, z, ry, () => { const fr = o.frame || st.beam, g = o.glass || st.glass, ar = o.arch; k.box(w + .16, h + (ar ? .08 : .16), .08, 0, -.08, .02, fr); if (ar) k.extrude(half(w / 2 + .08), .08, 0, h, .02, fr);
      k.glow(.95, () => { k.box(w, h, .05, 0, 0, .06, g, NB); if (ar) k.extrude(half(w / 2), .05, 0, h, .06, g); }); if (o.cross !== false) { k.box(.045, h + (ar ? w / 2 : 0), .05, 0, 0, .09, fr, NB); k.box(w, .045, .05, 0, h * .52, .09, fr, NB); } k.box(w + .3, .07, .18, 0, -.13, .07, o.sill || st.stone);
      if (o.shutters) for (const s of [-1, 1]) k.box(w * .42, h, .05, s * (w * .76), 0, .06, o.shutters, { ry: s * -.25 });
      if (o.box) { k.box(w + .16, .15, .18, 0, -.24, .14, st.beam); for (let i = 0; i < 4; i++) k.ball(.09, -w * .4 + i * w * .27, -.05, .16, ['#ff6b81', '#ffd166', '#ff9ecb', '#fff'][i % 4], [1, 1, 1], { seg: 5, rings: 2 }); } });
  },
  door(k, x, y, z, ry, st, w = .8, h = 1.3, o = {}) {
    k.at(x, y, z, ry, () => { const c = o.color || st.door, n = Math.max(2, Math.round(w / .26)); k.box(w + .22, h + (o.arch ? 0 : .12), .1, 0, 0, .02, o.frame || st.beam, NB); if (o.arch) { k.extrude(half(w / 2 + .11), .1, 0, h, .02, o.frame || st.beam); k.extrude(half(w / 2), .07, 0, h, .07, c); }
      for (let i = 0; i < n; i++) k.box(w / n * .92, h, .07, -w / 2 + (i + .5) * w / n, 0, .07, c, NB); k.metal(.8, () => { k.box(w, .07, .03, 0, h * .22, .12, '#4a4f58', NB); k.box(w, .07, .03, 0, h * .75, .12, '#4a4f58', NB); k.box(.09, .09, .06, w * .32, h * .5, .13, '#e8c050', NB); }); if (o.step !== false) k.box(w + .5, .12, .4, 0, 0, .22, st.stone); });
  },
  barrel(k, x, y, z, s = 1, col = '#94633a') { k.at(x, y, z, 0, () => { k.cyl(.26, .19, .3, 8, 0, 0, 0, col, { open: true }); k.cyl(.19, .26, .3, 8, 0, .3, 0, col); k.metal(.7, () => { k.cyl(.25, .235, .05, 8, 0, .13, 0, '#4a4f58', { open: true }); k.cyl(.235, .25, .05, 8, 0, .43, 0, '#4a4f58', { open: true }); }); }, s); },
  crate(k, x, y, z, s = .5, col = '#b98a52', ry = 0) { k.at(x, y, z, ry, () => { const c = '#8a5f34'; k.box(s, s * .9, s, 0, s * .04, 0, col, NB); for (const q of [0, .86]) k.box(s * 1.08, s * .14, s * 1.08, 0, s * q, 0, c); k.box(s * .8, .02, s * .8, 0, s, 0, col, NB); for (let a = 0; a < 4; a++) k.at(0, 0, 0, a * Math.PI / 2, () => k.beam([-s * .42, s * .14, s / 2 + .01], [s * .42, s * .86, s / 2 + .01], s * .1, c, .03)); }); },
  sack(k, x, y, z, s = 1, col = '#d8c39a') { k.ball(.24 * s, x, y + .2 * s, z, col, [1, .95, .9], { seg: 7, rings: 4 }); k.cyl(.1 * s, .05 * s, .1 * s, 5, x, y + .38 * s, z, col); },
  logs(k, x, y, z, ry, n = 3, L = 1.4, r = .15) { k.at(x, y, z, ry, () => { for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) { const c = (i - (n - row - 1) / 2) * r * 2.02, Y = r + row * r * 1.75; k.cyl(r, r, L, 7, c, Y, -L / 2, '#8a5a34', { rx: Math.PI / 2, open: true }); disc(k, r, 7, c, Y, L / 2, '#a8794a'); disc(k, r * .72, 7, c, Y, L / 2 + .015, '#e8c792'); k.at(c, Y, -L / 2, Math.PI, () => disc(k, r, 7, 0, 0, 0, '#d9b27c')); } }); },
  lantern(k, x, y, z, g = '#ffcf7a') { k.metal(.7, () => { k.cone(.12, .16, 5, x, y + .14, z, '#3a3f46'); k.box(.13, .03, .13, x, y - .06, z, '#3a3f46'); }); k.glow(.98, () => k.cyl(.065, .065, .17, 5, x, y - .03, z, g, { open: true })); k.anchor('light', x, y, z, .7); },
  lampPost(k, x, z, st, h = 1.9) { k.cyl(.04, .07, h, 5, x, 0, z, st.beam); k.beam([x, h - .06, z], [x, h - .06, z + .36], .05, st.beam); LITE.lantern(k, x, h - .34, z + .34, st.glow); },
  flag(k, x, y, z, h, col, o = {}) { k.cyl(.03, .05, h, 4, x, y, z, '#6a4a2e', { open: true }); k.metal(.8, () => k.ball(.075, x, y + h, z, '#e8c050', [1, 1, 1], { seg: 5, rings: 3 })); const w = o.w || .95, fh = o.fh || .55, n = 4; k.part(M.FLAG, x, y + h - .1, z, () => { for (let i = 0; i < n; i++) { const a = x + i / n * w, b = x + (i + 1) / n * w, t = y + h - .1; k.sheet([[a, t, z], [b, t, z], [b, t - fh, z], [a, t - fh, z]], col); } }); },
  spire(k, r, h, x, y, z, col, col2, o = {}) { const seg = o.seg || 8, n = o.rows ?? Math.max(3, Math.round(h / .55)); for (let i = 0; i < n; i++) k.cyl(r * (1 - (i + 1) / n) * 1.04, r * (1 - i / n) * 1.08, h / n, seg, x, y + h * i / n, z, i % 2 ? col : col2, { ry: o.ry || 0, open: i > 0 }); k.metal(.8, () => { k.cyl(.02, .04, .5, 4, x, y + h - .05, z, '#e8c050', { open: true }); k.ball(.09, x, y + h + .42, z, '#e8c050', [1, 1, 1], { seg: 5, rings: 3 }); }); },
  roundTower(k, r, h, x, z, st, o = {}) { const y0 = o.y || 0, c = o.color || st.stone; k.cyl(r * .94, r * 1.12, h, 10, x, y0, z, c, { open: true }); for (let i = 0; i < Math.round(h * r * 2.6); i++) { const a = k.rnd(-2, 2), y = y0 + k.rnd(.2, h - .5), q = r * (1.12 - .18 * (y - y0) / h) * .96; k.box(.32, .17, .1, x + Math.sin(a) * q, y, z + Math.cos(a) * q, o.brick || st.wall2, { ry: a, nobottom: true }); } k.cyl(r * 1.16, r * .96, .3, 10, x, y0 + h - .3, z, c); },
};
const A = { ...ARCH, ...LITE };
// ══════════ Gemeinsame Helfer dieser Datei ══════════
const PI = Math.PI, HP = PI / 2, GOLD = '#e8c050', IRON = '#59616c', DARK = '#1d1820', WOOD = '#8f633a', WOOD2 = '#a97a4a', EARTH = '#94805a', WATER = '#5cb8e0';
const gold = (k, fn) => k.metal(.9, fn), iron = (k, fn) => k.metal(.7, fn);
const S1 = { seg: 5, rings: 3 };
/** Firstfarbe je Ausbaustufe */
const rdg = (st, t, o = {}) => ({ ridge: t >= 5 ? GOLD : t >= 3 ? st.trim : st.roof2, ...o });
/** Bodenplatte: Stufe 0 gestampfte Erde, danach Stein; ab Stufe 4 mit Randstreifen */
function pad(k, w, d, st, t) {
  if (t === 0) { k.box(w - .3, .04, d - .3, 0, 0, 0, EARTH, { bevel: .018 }); return; }
  k.box(w, .1, d, 0, 0, 0, st.stone, { bevel: .04 });
  if (t >= 4) for (const s of [-1, 1]) { k.box(w - .1, .05, .14, 0, .08, s * (d / 2 - .14), t >= 5 ? GOLD : st.trim); k.box(.14, .05, d - .4, s * (w / 2 - .14), .08, 0, t >= 5 ? GOLD : st.trim); }
}
/** Pultdach: hoch bei −Z, tief bei +Z (ry dreht) */
function lean(k, w, d, x, y, z, ry, drop, c1, c2, n = 3) {
  k.at(x, y, z, ry, () => { const a = Math.atan2(drop, d), L = Math.hypot(d, drop) / n; for (let i = 0; i < n; i++) { const f = (i + .5) / n; k.box(w, .09, L * 1.12, 0, -drop * f + (n - i) * .012, -d / 2 + d * f, i % 2 ? c1 : c2, { rx: a }); } });
}
/** Dachschale über beliebigem Querschnitt (pts rechts→links über den First), Länge entlang z. o: {th, over, eave, gable, c2, ribs, ribCol} */
function shell(k, pts, len, x, y, z, ry, col, o = {}) {
  const th = o.th ?? .11, ov = o.over ?? .18, n = pts.length;
  k.push(x, y, z, ry);
  k.extrude(pts.map(p => [p[0] * .985, p[1] - (p[1] > .05 ? .02 : 0)]), len, 0, 0, 0, o.gable || '#a97a4a');
  const P = pts.map(p => [...p]), e = o.eave ?? 0;
  if (e) for (const [a, b] of [[0, 1], [n - 1, n - 2]]) { const dx = pts[a][0] - pts[b][0], dy = pts[a][1] - pts[b][1], l = Math.hypot(dx, dy); P[a] = [pts[a][0] + dx / l * e, pts[a][1] + dy / l * e]; }
  const N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  const skin = (t0, t1, L0, L1, cf) => { for (let i = 0; i < n - 1; i++) {
    const O0 = [P[i][0] + N[i][0] * t1, P[i][1] + N[i][1] * t1], O1 = [P[i + 1][0] + N[i + 1][0] * t1, P[i + 1][1] + N[i + 1][1] * t1], I0 = [P[i][0] + N[i][0] * t0, P[i][1] + N[i][1] * t0], I1 = [P[i + 1][0] + N[i + 1][0] * t0, P[i + 1][1] + N[i + 1][1] * t0], c = cf(i);
    k.quad([...O0, L1], [...O0, L0], [...O1, L0], [...O1, L1], c); k.quad([...I0, L0], [...I0, L1], [...I1, L1], [...I1, L0], c, [.6, .6, .6, .6]);
    k.quad([...I0, L1], [...O0, L1], [...O1, L1], [...I1, L1], c, [.88, .88, .88, .88]); k.quad([...O0, L0], [...I0, L0], [...I1, L0], [...O1, L0], c, [.88, .88, .88, .88]);
    if (i === 0) k.quad([...I0, L1], [...I0, L0], [...O0, L0], [...O0, L1], c, [.75, .75, .75, .75]); if (i === n - 2) k.quad([...O1, L1], [...O1, L0], [...I1, L0], [...I1, L1], c, [.75, .75, .75, .75]);
  } };
  const L = len / 2 + ov; skin(0, th, -L, L, i => i % 2 ? (o.c2 || col) : col);
  for (let i = 0; i < (o.ribs || 0); i++) { const c = -L + .09 + i * (2 * L - .18) / Math.max(1, o.ribs - 1); skin(-.02, th + .07, c - .08, c + .08, () => o.ribCol || col); }
  k.pop();
}
const arch = (r, h, n = 8) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * PI) * r, Math.sin(i / n * PI) * h]);
const gambrel = (r, h) => [[r, 0], [r * .74, h * .62], [0, h], [-r * .74, h * .62], [-r, 0]];
/** Zahnrad, Achse z (ry=0) oder x (ry=π/2) */
function gear(k, x, y, z, ry, r, col = '#b08a4a', spd = .6) {
  k.at(x, y, z, ry, () => k.part(ry ? M.SPIN_X : M.SPIN_Z, 0, 0, 0, () => k.metal(.75, () => {
    k.cyl(r * .82, r * .82, .09, 10, 0, 0, -.045, col, { rx: HP }); k.cyl(r * .24, r * .24, .17, 6, 0, 0, -.085, IRON, { rx: HP });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.box(r * .3, r * .3, .1, Math.sin(a) * r * .84, Math.cos(a) * r * .84 - r * .15, 0, col); }
  }), spd));
}
/** Speichenrad / Wasserrad. paddles>0 = Schaufeln der Breite W */
function wheel(k, x, y, z, ry, R, W, col, spd = .5, paddles = 0) {
  k.at(x, y, z, ry, () => k.part(ry ? M.SPIN_X : M.SPIN_Z, 0, 0, 0, () => {
    for (const s of W > .15 ? [-1, 1] : [0]) { k.torus(R * .92, Math.min(.06, R * .1), 0, 0, s * W * .4, col, { rx: HP, seg: 11, tube: 3 }); for (let i = 0; i < 3; i++) { const a = i / 3 * PI, c = Math.cos(a) * R * .9, d = Math.sin(a) * R * .9; k.beam([-c, -d, s * W * .4], [c, d, s * W * .4], .07, col); } }
    k.cyl(.09, .09, W + .2, 6, 0, 0, -W / 2 - .1, IRON, { rx: HP });
    for (let i = 0; i < paddles; i++) { const a = i / paddles * PI * 2; k.push(0, 0, 0, 0, 1, 0, a); k.box(.06, R * .32, W, 0, R * .72, 0, WOOD2); k.pop(); }
  }, spd));
}
function pine(k, x, z, h, col = '#3f7f42') { k.cyl(.07, .1, h * .3, 5, x, 0, z, '#6d4a2c'); k.part(M.SWAY, x, 0, z, () => { for (let i = 0; i < 3; i++) k.cone(h * (.26 - i * .055), h * .38, 6, x, h * (.2 + i * .22), z, col, { ry: i }); }, .8); }
function pick(k, x, y, z, ry, rz = .5) { k.push(x, y, z, ry, 1, -.15, rz); k.rod([0, 0, 0], [0, .85, 0], .025, .03, WOOD, 4); iron(k, () => { k.beam([-.26, .72, 0], [0, .84, 0], .06, '#8c96a2'); k.beam([.26, .72, 0], [0, .84, 0], .06, '#8c96a2'); }); k.pop(); }
/** Haufen aus Brocken */
function heap(k, x, z, r, h, col, n = 4, o = {}) { const f = () => { k.blob(r * .8, x, h * .12, z, col, [1, h / r, 1], .14, { seg: 7 }); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + k.rnd(0, .6), q = r * k.rnd(.62, .8); k.blob(r * .25, x + Math.sin(a) * q, r * .13, z + Math.cos(a) * q, col, [1, 1, 1], .25, { seg: 5, rings: 3 }); } }; k.push(0, o.y || 0, 0); o.metal ? k.metal(o.metal, f) : o.glow ? k.glow(o.glow, f) : f(); k.pop(); }
function rails(k, x, z0, z1, y = .08) { const n = Math.max(2, Math.round((z1 - z0) / .36)); for (let i = 0; i < n; i++) k.box(.78, .05, .13, x, y, z0 + (i + .5) * (z1 - z0) / n, '#6f4c2d', { nobottom: true }); iron(k, () => { for (const s of [-1, 1]) k.box(.05, .07, z1 - z0, x + s * .25, y + .05, (z0 + z1) / 2, '#8b95a1', { nobottom: true }); }); }
function cart(k, x, y, z, ry, col, o = {}) {
  k.at(x, y, z, ry, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) iron(k, () => k.cyl(.12, .12, .06, 7, a * .27 - .03, .12, b * .24, '#4a4f58', { rz: -HP }));
    k.box(.5, .4, .72, 0, .16, 0, o.body || WOOD, { top: [1.28, 1.14] }); iron(k, () => { for (const s of [-1, 1]) k.box(.68, .06, .05, 0, .5, s * .4, IRON); for (const s of [-1, 1]) k.box(.05, .06, .84, s * .32, .5, 0, IRON); });
    const f = () => { k.blob(.3, 0, .55, 0, col, [.95, .6, 1.2], .16); for (let i = 0; i < 3; i++) k.blob(.12, -.15 + i * .15, .72, (i % 2 - .5) * .3, col, [1, 1, 1], .25, { seg: 5, rings: 3 }); }; o.metal ? k.metal(o.metal, f) : o.glow ? k.glow(o.glow, f) : f();
  }, o.s || 1);
}
/** Entfernt unterirdische Dreiecke ab Index i0 und kappt den Rest knapp unter dem Boden */
function trim(k, i0, x, z, X, Z) { const p = k.pos; sieve(k, i0 / 9, i => Math.max(p[i + 1], p[i + 4], p[i + 7]) > .02); for (let i = i0 + 1; i < p.length; i += 3) { if (p[i] < -.3) p[i] = -.3; p[i - 1] = Math.min(x + X, Math.max(x - X, p[i - 1])); p[i + 1] = Math.min(z + Z, Math.max(z - Z, p[i + 1])); } }
/** Felshügel; liefert Funktion surf(az, el) → Punkt auf der Oberfläche */
function mound(k, x, z, w, h, d, col, col2, n = 6) {
  const a = w / 2 / 1.12, c = d / 2 / 1.12; const i0 = k.pos.length; k.blob(1, x, 0, z, col, [a, h / 1.06, c], .11, { seg: 9, rings: 6 }); trim(k, i0, x, z, w / 2, d / 2);
  for (let i = 0; i < n; i++) { const p = i / n * 6.28 + .4, r = k.rnd(.32, .5) * Math.min(1, h * .45); k.blob(r, x + Math.sin(p) * Math.max(0, w / 2 - r * 1.25), r * .35, z + Math.cos(p) * Math.max(0, d / 2 - r * 1.25), i % 2 ? col : col2, [1, k.rnd(.9, 1.5), 1], .22, { seg: 6 }); }
  return (az, el, f = 1) => [x + Math.sin(az) * Math.cos(el) * a * f, Math.sin(el) * h * f, z + Math.cos(az) * Math.cos(el) * c * f];
}
/** Stollenportal mit Holz- oder Steinrahmen; Vorderkante bei z */
function portal(k, x, z, st, w = 1.05, h = 1.2, o = {}) {
  const c = o.frame || st.beam, D = o.depth || .9;
  k.box(w + .1, h + .06, D, x, 0, z - D / 2 - .06, '#5b5450'); k.box(w, h, .06, x, 0, z - .05, DARK); k.glow(1.25, () => k.box(w * .3, .1, .04, x, h * .5, z - .02, '#ff9a3c'));
  for (const s of [-1, 1]) { k.box(.2, h + .12, .26, x + s * (w / 2 + .06), 0, z, c); k.beam([x + s * (w / 2 - .02), h * .66, z + .04], [x + s * (w / 2 - .32), h, z + .04], .1, c); }
  k.box(w + .62, .22, .34, x, h + .04, z + .02, c); if (o.gem) o.gem(x, h + .3, z + .1);
  if (o.roof !== false) lean(k, w + .8, .62, x, h + .62, z + .1, 0, .22, st.roof, st.roof2, 2);
  A.lantern(k, x + w / 2 + .28, h * .72, z + .22, st.glow);
}
/** Förderturm mit laufendem Seilrad */
function headframe(k, x, z, h, st, o = {}) {
  const b = o.b || .75, c = o.col || st.beam, top = .26;
  const P = (sx, sz, f) => [x + sx * (b + (top - b) * f), h * f, z + sz * (b * .8 + (top - b * .8) * f)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam(P(sx, sz, 0), P(sx, sz, 1), .13, c);
  for (const f of h > 3.4 ? [.3, .6] : [.45]) { for (const s of [-1, 1]) { k.beam(P(-1, s, f), P(1, s, f), .09, c); k.beam(P(s, -1, f), P(s, 1, f), .09, c); } }
  for (const s of [-1, 1]) { k.beam(P(-1, s, .02), P(1, s, .45), .06, c); k.beam(P(1, s, .02), P(-1, s, .45), .06, c); }
  k.box(.9, .1, .9, x, h, z, WOOD2); const R = o.R || .42;
  for (const s of [-1, 1]) k.box(.1, R + .12, .1, x, h + .08, z + s * .22, c);
  wheel(k, x, h + R + .1, z, 0, R, .08, o.wheel || '#7d8793', .9); iron(k, () => { k.rod([x + R * .92, h + R + .1, z], [x + R * .55, .2, z], .018, .018, '#3a3f46', 4); });
  if (o.roof) A.hip(k, .95, .6, .95, x, h + R * 2 + .25, z, st.roof, st.roof2, { over: .14, rows: 3 }), [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => k.box(.07, R * 2 + .2, .07, x + q[0] * .4, h + .08, z + q[1] * .4, c));
}
function ingots(k, x, y, z, ry, col, n = 3, s = 1) { k.at(x, y, z, ry, () => k.metal(.9, () => { for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) k.box(.17, .11, .36, (i - (n - r - 1) / 2) * .2, r * .115, 0, col, { top: [.75, .88] }); }), s); }
function column(k, x, y, z, h, r, col, cap = col) { k.box(r * 2.7, .12, r * 2.7, x, y, z, cap); k.cyl(r * .86, r, h - .26, 8, x, y + .12, z, col, { smooth: true, open: true }); k.box(r * 2.7, .14, r * 2.7, x, y + h - .14, z, cap); }
function dome(k, x, y, z, r, h, col, rib, n = 0) { k.push(x, y, z, 0, [r, h, r]); k.ball(1, 0, 0, 0, col, [1, 1, 1], { dome: true, seg: 10, rings: 4 }); k.pop(); k.cyl(r * 1.07, r * 1.07, .12, 10, x, y - .06, z, rib); k.metal(.8, () => { k.cyl(.05, .09, .3, 6, x, y + h - .03, z, GOLD); k.ball(.1, x, y + h + .32, z, GOLD, [1, 1, 1], S1); }); for (let i = 0; i < n; i++) { const a = i / n * 6.283; for (let j = 0; j < 3; j++) { const p = v => [x + Math.sin(a) * Math.cos(v) * r * 1.02, y + Math.sin(v) * h * 1.02, z + Math.cos(a) * Math.cos(v) * r * 1.02]; k.beam(p(j * .48), p((j + 1) * .48), .06, rib); } } }
/** Standbild eines Königs auf Sockel, Blick +Z */
function statue(k, x, y, z, s, col, crown = GOLD, base = '#b0aba0') {
  k.at(x, y, z, 0, () => { k.box(.8, .34, .8, 0, 0, 0, base, { bevel: .05 }); const m = f => k.metal(.75, f);
    m(() => { k.cyl(.17, .33, .72, 7, 0, .34, 0, col); k.cyl(.12, .21, .34, 7, 0, 1.02, 0, col); k.ball(.15, 0, 1.5, 0, col, [1, 1.1, 1], { seg: 6, rings: 4 }); k.rod([.18, 1.25, 0], [.36, .95, .18], .06, .05, col, 5); k.rod([-.18, 1.25, 0], [-.34, .98, .2], .06, .05, col, 5); });
    gold(k, () => { k.cyl(.17, .13, .13, 6, 0, 1.58, 0, crown); k.box(.05, .95, .03, .37, .4, .22, crown); k.box(.24, .05, .06, .37, 1.02, .22, crown); }); }, s);
}
/** Marktstand mit gestreiftem Schrägdach; Verkaufsseite +Z */
function stall(k, x, z, ry, w, c1, c2, goods, y = 0) {
  k.at(x, y, z, ry, () => { const d = .95;
    for (const s of [-1, 1]) { k.box(.08, 1.75, .08, s * (w / 2 - .05), 0, -d / 2 + .05, WOOD); k.box(.08, 1.4, .08, s * (w / 2 - .05), 0, d / 2 - .05, WOOD); }
    k.box(w - .1, .6, .5, 0, 0, .12, WOOD2); k.box(w + .04, .07, .62, 0, .6, .12, '#c49a62');
    const n = Math.max(4, Math.round(w / .3)), sw = (w + .24) / n; for (let i = 0; i < n; i++) { const X = -(w + .24) / 2 + (i + .5) * sw, c = i % 2 ? c1 : c2; k.box(sw, .05, 1.28, X, 1.56, .04, c, { rx: .33 }); k.sheet([[X - sw / 2, 1.4, .65], [X - sw / 2, 1.24, .66], [X, 1.17, .66], [X + sw / 2, 1.24, .66], [X + sw / 2, 1.4, .65]], c); }
    if (goods) for (let i = 0; i < 7; i++) { const X = -w * .4 + i * w * .8 / 6, c = goods[i % goods.length]; for (const q of [0, .2]) k.ball(.1, X, .74 + q * .3, .26 - q, c, [1, .95, 1], { seg: 5, rings: 2 }); }
  });
}
function bunting(k, a, b, cols, n = 6) { const P = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * PI) * .28, a[2] + (b[2] - a[2]) * f]; for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n), m = P((i + .5) / n); k.beam(p, q, .02, '#5a4632'); k.sheet([p, [m[0], m[1] - .26, m[2]], q], cols[i % cols.length]); } }
function ballista(k, x, y, z, s = 1, col = WOOD) {
  k.at(x, y, z, 0, () => { k.cyl(.14, .24, .34, 6, 0, 0, 0, col); k.box(.16, .14, 1.1, 0, .34, .06, WOOD2); for (const q of [-1, 1]) { k.beam([0, .42, .5], [q * .52, .42, .28], .09, col); k.beam([q * .52, .42, .28], [0, .42, -.2], .02, '#efe6d0'); }
    iron(k, () => { k.rod([0, .52, -.3], [0, .52, .72], .025, .025, '#aeb6c0', 4); k.cone(.06, .16, 4, 0, .52, .72, '#dfe5ec', { rx: HP }); }); }, s); k.anchor('muzzle', x, y + .55 * s, z + .8 * s);
}
function cross(k, x, y, z, ry, s, col = '#2fae7a') { k.at(x, y, z, ry, () => { k.cyl(s * .85, s * .85, .06, 10, 0, 0, 0, '#ffffff', { rx: HP, open: true }); disc(k, s * .85, 10, 0, 0, .06, '#ffffff'); k.box(s * .36, s * 1.15, .05, 0, -s * .575, .09, col); k.box(s * 1.15, s * .36, .045, 0, -s * .18, .09, col); }); }
/** Bootsrumpf, Bug +Z, Kiel bei y=0 */
function boat(k, x, y, z, ry, L, B, H, st, o = {}) {
  k.at(x, y, z, ry, () => k.part(M.SWAY, 0, 0, 0, () => {
    const F = [-1, -.62, 0, .6, 1].map(f => f * L / 2), W = [.62, .9, 1, .74, .06].map(f => f * B / 2), Y = [1.25, .98, .85, .98, 1.4].map(f => f * H), c = o.col || WOOD, c2 = o.trim || st.trim;
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const p = (j, f, w) => [s * W[j] * w, Y[j] * f, F[j]]; for (const [f0, w0, f1, w1, C] of [[0, .45, .55, .88, c], [.55, .88, .82, .98, c], [.82, 1.02, 1, 1.04, c2]]) { const a = p(i + 1, f0, w0), b = p(i, f0, w0), d = p(i, f1, w1), e = p(i + 1, f1, w1); s > 0 ? k.quad(a, b, d, e, C) : k.quad(b, a, e, d, C); if (f0) s > 0 ? k.quad(b, a, e, d, '#7a5632') : k.quad(a, b, d, e, '#7a5632'); } }
    for (let i = 0; i < 4; i++) k.quad([-W[i] * .9, H * .56, F[i]], [-W[i + 1] * .9, H * .56, F[i + 1]], [W[i + 1] * .9, H * .56, F[i + 1]], [W[i] * .9, H * .56, F[i]], '#b98d5a');
    k.quad([W[0] * .45, 0, F[0]], [-W[0] * .45, 0, F[0]], [-W[0] * 1.02, Y[0], F[0]], [W[0] * 1.02, Y[0], F[0]], c); k.quad([-W[0] * .45, 0.01, F[0] + .05], [W[0] * .45, 0.01, F[0] + .05], [W[0], Y[0], F[0] + .05], [-W[0], Y[0], F[0] + .05], '#7a5632');
    if (o.mast) { const m = o.mast; k.cyl(.035, .06, m, 6, 0, H * .5, 0, '#7a5632'); k.beam([-B * .62, H * .5 + m * .9, .05], [B * .62, H * .5 + m * .9, .05], .05, '#7a5632'); k.beam([-B * .62, H * .5 + m * .36, .05], [B * .62, H * .5 + m * .36, .05], .05, '#7a5632');
      const q = (u, v) => [u * B * .6, H * .5 + m * (.36 + .54 * v), .08 + Math.sin(v * PI) * .26]; for (let i = 0; i < 4; i++) k.sheet([q(-1, i / 4), q(1, i / 4), q(1, (i + 1) / 4), q(-1, (i + 1) / 4)], i % 2 ? (o.sail || '#f4ecd8') : (o.sail2 || '#f4ecd8'));
      k.sheet([[0, H * .5 + m, 0], [0, H * .5 + m - .1, -.42], [0, H * .5 + m - .24, 0]], st.flag); }
    else { k.box(B * .8, .06, .2, 0, H * .66, -L * .12, '#c49a62'); k.box(B * .72, .06, .2, 0, H * .66, L * .2, '#c49a62'); for (const s of [-1, 1]) k.beam([s * B * .1, H * .75, 0], [s * B * .62, H * .98, -L * .3], .05, '#c49a62'); }
  }, .8));
}
/** Aus Stein gebauter, eckiger Turm mit Eckquadern */
function sqTower(k, w, h, x, z, st, y = 0, col = st.stone) { k.box(w, h, w, x, y, z, col); k.box(w + .16, .3, w + .16, x, y, z, st.stone, { top: [.95, .95] }); k.box(w + .1, .24, w + .1, x, y + h - .24, z, st.stone, { top: [1.08, 1.08] }); for (let i = 0; i < Math.round((h - .5) / .72); i++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(i % 2 ? .3 : .2, .32, i % 2 ? .2 : .3, x + sx * (w / 2 - .07), y + .36 + i * .72, z + sz * (w / 2 - .07), st.wall2, NB); }
/** Zeitaltertypische Zusatzdetails an einem Baukörper w×d mit Firsthöhe h (Mittelpunkt = aktueller Ursprung) */
export function eraDetail(k, st, era, w, d, h) {
  const X = w / 2, Z = d / 2, both = f => { f(-1); f(1); };
  if (era === 0) both(s => k.tube([[s * (X - .02), 0, Z + .16], [s * (X + .13), .55, Z + .2], [s * (X + .02), 1.1, Z + .1]], [.1, .075, .015], '#efe6d0', 4));
  else if (era === 1 || era === 2) both(s => k.at(s * (X + .06), 1.0, Z - .36, s * HP, () => { k.metal(.8, () => { k.cyl(.27, .27, .05, 9, 0, 0, 0, era === 1 ? '#d08a3a' : '#8f9baa', { rx: HP }); k.cyl(.09, .11, .1, 6, 0, 0, .03, era === 1 ? '#f0b860' : '#dfe5ec', { rx: HP }); }); k.box(.44, .08, .03, 0, -.04, .055, st.flag); }));
  else if (era === 3) both(s => A.banner(k, s * (X + .05), 1.32, Z - .4, s * HP, .36, .55, st.flag));
  else if (era === 4) both(s => { k.cyl(.16, .11, .24, 7, s * (X - .1), 0, Z + .24, '#c97b56'); k.cyl(.03, .03, .3, 4, s * (X - .1), .2, Z + .24, '#6d4a2c'); k.ball(.19, s * (X - .1), .6, Z + .24, '#4f9a3c', [1, 1, 1], { seg: 6, rings: 4 }); });
  else if (era === 5) { gear(k, X + .1, .95, Z - .55, HP, .36, '#c08a48', .8); gear(k, X + .1, 1.42, Z - 1.0, HP, .24, '#8b95a1', -1.2); k.metal(.6, () => { k.rod([-X - .1, .1, Z - .35], [-X - .1, h * .8, Z - .35], .07, .07, '#b87a3a', 6); k.cyl(.12, .12, .08, 6, -X - .1, h * .4, Z - .35, IRON); k.cyl(.13, .08, .14, 6, -X - .1, h * .8, Z - .35, IRON); }); }
  else if (era === 6) both(s => { k.glow(1.8, () => { for (let i = 0; i < 3; i++) k.box(.06, .16, .04, s * (X + .07), .55 + i * .3, Z - .14 - (i % 2) * .1, st.glow, { ry: HP, rz: 0 }); }); k.part(M.BOB, s * X * .8, h, Z * .7, () => k.glow(1.7, () => { k.cone(.1, .24, 5, s * X * .8, h + .06, Z * .7, st.glow); k.cone(.1, .18, 5, s * X * .8, h + .06, Z * .7, st.glow, { rx: PI }); }), .1, s * 1.3); });
  else if (era === 7) both(s => { k.tube([[s * (X - .08), h * .5, Z + .02], [s * (X + .1), h * .5 + .3, Z + .16], [s * (X + .02), h * .5 + .72, Z + .1]], [.12, .09, .015], '#3a2a28', 5); k.glow(1.9, () => k.cone(.09, .3, 5, s * (X - .06), 0.08, Z + .18, '#ff7a2a')); });
  else if (era === 8) { k.part(M.BOB, 0, h + .55, 0, () => k.glow(1.5, () => k.torus(Math.min(X, Z) * .55, .045, 0, h + .55, 0, '#ffe488', { seg: 14, tube: 4 })), .07); both(s => gold(k, () => { k.cyl(.04, .06, 1.1, 5, s * (X - .02), 0, Z + .18, GOLD); k.ball(.13, s * (X - .02), 1.2, Z + .18, '#ffe488', [1, 1, 1], S1); })); }
  else if (era === 9) { const r = Math.min(X, Z); for (const [y, q, s] of [[h + .35, .72, .5], [h + .6, .46, -.8]]) k.part(M.ORBIT, 0, y, 0, () => { k.glow(1.9, () => k.torus(r * q, .035, 0, y, 0, st.trim, { seg: 14, tube: 4 })); k.glow(1.6, () => k.box(.14, .14, .14, r * q, y - .07, 0, st.flag, { ry: .7 })); }, s); }
}

BM.house = (k, st, t, era) => {
  const w = 2.5 + t * .1, d = 2.1 + t * .08, h = 1.45 + (t >= 2 ? .1 : 0);
  if (t >= 1) k.box(3.7, .08, 3.6, 0, 0, 0, st.stone, { bevel: .04 });
  A.wall(k, w, h, d, 0, 0, 0, st);
  let y = h;
  if (t >= 2) { A.wall(k, w + .3, 1.15, d + .3, 0, h, 0, st, { base: 0, color: st.wall2 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.beam([s * (w / 2 - .1), h - .35, -d / 2 + .3 + i * (d - .6) / 3], [s * (w / 2 + .14), h, -d / 2 + .3 + i * (d - .6) / 3], .09, st.beam); y = h + 1.15; }
  const rw = w + (t >= 2 ? .3 : 0), rd = d + (t >= 2 ? .3 : 0); A.gable(k, rw, 1.25 + t * .06, rd, 0, y, 0, st.roof, st.roof2);
  A.door(k, -.45, .0, d / 2 + .07, 0, st, .72, 1.1, { arch: era > 2 });
  A.win(k, .62, .62, d / 2 + .04, 0, st, .5, .5, { shutters: st.trim, box: t >= 1 });
  A.win(k, w / 2 + .04, .62, .2, Math.PI / 2, st, .5, .5); A.win(k, -w / 2 - .04, .62, -.2, -Math.PI / 2, st, .5, .5);
  if (t >= 2) { for (const x of [-.7, .1, .9]) A.win(k, x, h + .35, rd / 2 + .04, 0, st, .42, .5, { arch: era > 3 }); A.win(k, rw / 2 + .04, h + .35, 0, Math.PI / 2, st, .45, .5); }
  A.chimney(k, w * .28, y + .35, -d * .2, 1.15, st, .42);
  if (t >= 1) { A.barrel(k, 1.55, .06, .9, .8); A.bush(k, -1.55, .05, 1.35, .28); A.lampPost(k, -1.35, .9, st, 1.5); }
  if (t >= 3) { k.at(0, y + .28, rd / 2 - .12, 0, () => { A.wall(k, .9, .55, .6, 0, 0, 0, st, { base: 0 }); A.gable(k, .7, .5, .9, 0, .55, 0, st.roof, st.roof2, { ry: Math.PI / 2, over: .14, rows: 3 }); A.win(k, 0, .1, .32, 0, st, .36, .34); }); }
  if (t >= 4) { A.roundTower(k, .62, y + 1, w / 2 + .1, -d / 2 + .1, st, { color: st.wall }); A.spire(k, .82, 1.5, w / 2 + .1, y + 1, -d / 2 + .1, st.roof, st.roof2); A.win(k, w / 2 + .1, y + .1, -d / 2 + .74, 0, st, .3, .5, { arch: true }); }
  if (t >= 5) { A.flag(k, 0, y + 1.5, 0, 1, st.flag); k.metal(.9, () => k.torus(.2, .05, 0, y + 1.72, 0, '#ffd75e', { rx: Math.PI / 2 })); }
  if (t === 0) { A.logs(k, 1.5, 0, .2, 0, 2, .9, .12); A.fence(k, -1.7, 1.7, -.95, 1.7, st.beam, .5); A.fence(k, .1, 1.7, 1.7, 1.7, st.beam, .5); }
};

// ══════════ Schloss ══════════
/** Palisadenring (Halbmaße X/Z) mit Toröffnung vorn */
function palisade(k, X, Z, gate, h, col) {
  const log = (x, z) => { const q = h * k.rnd(.9, 1.06); k.cyl(.18, .2, q, 5, x, 0, z, col, { open: true, ry: k.rnd(0, 1) }); k.cyl(0, .17, .3, 5, x, q, z, '#d9b07c', { open: true }); };
  const n = Math.round(2 * X / .56), m = Math.round(2 * Z / .56);
  for (let i = 0; i <= n; i++) { const x = -X + 2 * X * i / n; log(x, -Z); if (Math.abs(x) > gate) log(x, Z); }
  for (let i = 1; i < m; i++) for (const s of [-1, 1]) log(s * X, -Z + 2 * Z * i / m);
  for (const s of [-1, 1]) { k.box(.07, .1, 2 * Z, s * (X - .19), h * .62, 0, WOOD); k.box(X - gate, .1, .07, s * (X + gate) / 2, h * .62, Z - .19, WOOD); }
}
BM.castle = (k, st, t, era) => {
  if (t <= 1) {
    pad(k, 9.6, 9.6, st, 0); k.box(1.5, .05, 4.6, 0, .03, 2.4, '#b39c70', { bevel: .02 });
    if (t === 0) { // Holzhütte mit Palisade, Ausguck und Fahne
      palisade(k, 4.1, 4, .95, 1.15, st.beam);
      A.wall(k, 3, 1.5, 2.5, -.3, 0, -.9, st); A.gable(k, 3, 1.45, 2.5, -.3, 1.55, -.9, st.roof, st.roof2, { rows: 4 });
      A.door(k, -.3, 0, .42, 0, st, .8, 1.15); A.win(k, .75, .65, .39, 0, st, .46, .46); A.win(k, -1.3, .65, .39, 0, st, .46, .46); A.chimney(k, -1.15, 1.9, -1.4, 1.3, st, .42);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(.13, 2.5, .13, 2.9 + a * .5, 0, -2.6 + b * .5, st.beam); k.box(1.35, .1, 1.35, 2.9, 2.4, -2.6, WOOD2); for (const s of [-1, 1]) { k.box(.07, .34, 1.3, 2.9 + s * .63, 2.5, -2.6, WOOD); } k.box(1.3, .34, .07, 2.9, 2.5, -3.23, WOOD); ballista(k, 2.9, 2.5, -2.65, .85);
      for (const s of [-1, 1]) k.beam([2.9 + s * .17, 0, -1.55], [2.9 + s * .17, 2.45, -1.95], .06, WOOD); for (let i = 1; i < 6; i++) k.box(.34, .05, .06, 2.9, i * .4, -1.55 - i * .065, WOOD2);
      A.flag(k, -2.7, 0, 2.3, 3.1, st.flag, { w: 1.1, fh: .7 }); A.logs(k, 1.9, .04, 1.6, 1.2, 2, 1, .14);
      for (let i = 0; i < 6; i++) k.box(.18, .14, .16, -2 + Math.sin(i * 1.047) * .34, .04, 1.1 + Math.cos(i * 1.047) * .34, '#8f8a80', { ry: i }); k.part(M.FLAME, -2, .1, 1.1, () => k.glow(3, () => { k.cone(.17, .55, 5, -2, .1, 1.1, '#ff8a1e'); k.cone(.09, .32, 5, -2, .13, 1.1, '#ffe27a'); })); k.anchor('fire', -2, .35, 1.1, 1.2); return;
    }
    palisade(k, 4.45, 4.4, 1.25, 1.55, st.beam); // Gutshof mit Wehrturm
    for (const s of [-1, 1]) { k.box(.9, 2.5, .9, s * 1.45, 0, 4.25, st.stone, { top: [.9, .9] }); k.box(1, .1, 1, s * 1.45, 2.5, 4.25, WOOD2); A.hip(k, .85, .8, .85, s * 1.45, 3.05, 4.25, st.roof, st.roof2, { over: .14, rows: 3 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.08, .5, .08, s * 1.45 + a * .38, 2.6, 4.25 + b * .38, st.beam); A.torch(k, s * 1.45, 1.35, 4.72); } k.box(2.2, .22, .3, 0, 2.15, 4.25, st.beam);
    A.wall(k, 4, 1.8, 3, .3, 0, -1, st, { base: .6 }); A.wall(k, 4.3, 1.4, 3.3, .3, 1.8, -1, st, { base: 0, color: st.wall2 }); A.gable(k, 4.3, 1.9, 3.3, .3, 3.26, -1, st.roof, st.roof2);
    A.door(k, .3, 0, .57, 0, st, 1, 1.25, { arch: era > 2 }); for (const s of [-1, 1]) { A.win(k, .3 + s * 1.3, .85, .54, 0, st, .5, .55); A.win(k, .3 + s * 1.3, 2.25, .69, 0, st, .5, .6, { box: true }); } A.win(k, .3, 2.25, .69, 0, st, .6, .6); A.win(k, 2.49, 2.25, -1, HP, st, .5, .6);
    A.chimney(k, 1.6, 3.7, -1.7, 1.6, st, .5); A.gable(k, 1.3, .8, 1.7, .3, 3.45, .4, st.roof, st.roof2, { ry: HP, rows: 3, over: .2 }); A.win(k, .3, 3.5, 1.06, 0, st, .4, .36);
    sqTower(k, 1.7, 5.4, -2.6, -2.2, st, 0, st.kind === 'timber' || st.kind === 'brick' ? st.wall : st.stone); A.battlements(k, 1.95, 1.95, -2.6, 5.4, -2.2, st.stone, .4, .3); ballista(k, -2.6, 5.4, -2.2, 1); A.win(k, -2.6, 3.6, -1.31, 0, st, .36, .6, { cross: false }); A.win(k, -2.6, 1.9, -1.31, 0, st, .36, .6, { cross: false });
    A.flag(k, .3, 5.1, -1, 1.5, st.flag, { w: 1.1, fh: .7 }); A.banner(k, -2.6, 5, -1.26, 0, .7, .8, st.flag);
    A.barrel(k, 3.4, 0, .6); A.barrel(k, 3.3, 0, 1.2, .9); A.crate(k, 3.5, 0, 1.9, .6, undefined, .3); A.logs(k, -3, .04, .7, 0, 3, 1.2, .15); eraDetail(k.push(.3, 0, -1), st, era, 4.1, 3.2, 5.2); k.pop(); return;
  }
  const s0 = st.stone, H0 = 1.7 + (t - 2) * .25, R = 4.45, c2 = t >= 5 ? GOLD : st.roof2, tw = st.kind === 'timber' || st.kind === 'brick' || st.kind === 'marble' || st.kind === 'magic' ? st.wall : st.stone;
  k.box(9.9, .1, 9.9, 0, 0, 0, s0, { bevel: .04 }); k.box(8.4, .05, 8.4, 0, .08, 0, '#8fa866'); k.box(1.7, .06, 4.2, 0, .1, 2.8, s0);
  // Ringmauer
  k.box(2 * R, H0, .5, 0, 0, -R, s0); for (const s of [-1, 1]) { k.box(.5, H0, 2 * R, s * R, 0, 0, s0); k.box(R - .8, H0, .5, s * (R + .8) / 2, 0, R, s0); k.box(.62, .28, 2 * R, s * R, .05, 0, st.wall2); k.box(R - .9, .28, .62, s * (R + .8) / 2, .05, R, st.wall2); }
  A.battlements(k, 2 * R + .5, 2 * R + .5, 0, H0, 0, s0, .46, .5);
  for (let i = 0; i < 26; i++) { const u = k.rnd(1.9, 3.3) * (i % 2 ? 1 : -1), y = k.rnd(.45, H0 - .25), f = i % 3; f === 0 ? k.box(.36, .16, .07, u, y, R + .24, st.wall2) : k.box(.07, .16, .36, (f === 1 ? 1 : -1) * (R + .24), y, k.rnd(-3.2, 3.2), st.wall2); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const h = H0 + .9 + (t - 2) * .45 + (sz < 0 ? .6 : 0), x = sx * 4.12, z = sz * 4.12; A.roundTower(k, .76, h, x, z, st); if (t >= 3) { A.spire(k, .88, 1.5 + (t - 3) * .3, x, h, z, st.roof, c2, { rows: 4 }); if (t >= 5) A.flag(k, x, h + 2, z, .95, st.flag, { w: .7, fh: .4 }); } else A.battlementsRound(k, .86, x, h, z, s0, 7); A.win(k, x, h - .95, z + sz * .74, sz > 0 ? 0 : PI, st, .22, .45, { cross: false }); }
  // Torhaus
  for (const s of [-1, 1]) { const h = H0 + 1 + (t - 2) * .2; k.box(1, h, 1.15, s * 1.3, 0, 4.25, tw); k.box(1.14, .35, 1.3, s * 1.3, 0, 4.25, s0, { bevel: .05 }); k.box(1.14, .2, 1.28, s * 1.3, h - .2, 4.25, s0); if (t >= 3) { A.hip(k, 1, 1.1 + (t - 3) * .25, 1, s * 1.3, h, 4.25, st.roof, c2, { over: .1 }); } else A.battlements(k, 1.14, 1.28, s * 1.3, h, 4.25, s0, .32, .28); A.banner(k, s * 1.3, h - .35, 4.83, 0, .5, .75, st.flag); A.torch(k, s * .92, .95, 4.8); }
  k.box(1.7, .75, .95, 0, H0 - .15, 4.25, tw); k.box(1.7, .16, 1.1, 0, H0 + .6, 4.25, s0); A.door(k, 0, 0, 4.42, 0, st, 1.25, 1.1, { arch: true, step: false }); if (t >= 4) k.at(0, H0 + .22, 4.76, 0, () => gold(k, () => { k.cyl(.24, .24, .06, 8, 0, 0, 0, GOLD, { rx: HP }); k.cone(.13, .22, 4, 0, .16, .03, GOLD); }));
  // Terrasse + Palas
  const B = t >= 4 ? .75 : 0; if (B) { k.box(7.1, B, 5.4, 0, .1, -1, s0, { bevel: .08 }); A.stairs(k, 0, .1, 1.68, 0, 1.7, B, 1, 4, st.wall2); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(.18, .32, .18, s * (1.1 + i * .55), B + .08, 1.55, s0); }
  k.push(0, B + .08, -1.1); const w = 3.5 + (t - 2) * .2, d = 2.9 + (t - 2) * .1, h = 3 + (t - 2) * .45;
  A.wall(k, w, h, d, 0, 0, 0, st, { base: .7 }); if (t === 2) { A.battlements(k, w + .3, d + .3, 0, h, 0, s0, .4, .34); A.hip(k, w - .9, 1.2, d - .9, 0, h, 0, st.roof, st.roof2, { over: .1 }); } else { A.gable(k, w, 1.7 + (t - 3) * .25, d, 0, h + .06, 0, st.roof, st.roof2, rdg(st, t, { over: .24 })); A.gable(k, 1.4, 1.2, 1.7, 0, h + .3, d / 2 - .35, st.roof, st.roof2, rdg(st, t, { ry: HP, rows: 3, over: .14 })); A.win(k, 0, h + .42, d / 2 + .37, 0, st, .4, .45); }
  A.door(k, 0, 0, d / 2 + .07, 0, st, 1, 1.25, { arch: true, step: B === 0 }); for (const s of [-1, 1]) { A.win(k, s * 1.15, 1, d / 2 + .04, 0, st, .42, .7, { cross: t < 4 }); A.win(k, s * 1.15, h - 1.15, d / 2 + .04, 0, st, .42, .7, { arch: t < 5 }); } A.win(k, 0, h - 1.1, d / 2 + .04, 0, st, .5, .6);
  // Bergfried mit Schlossballiste
  const bh = 6.3 + (t - 2) * .95, bx = -w / 2 - .35, bz = -.95; A.roundTower(k, .95, bh, bx, bz, st, { color: tw, brick: st.wall2 }); A.battlementsRound(k, 1.12, bx, bh, bz, s0, 8); A.win(k, bx, bh - 1.5, bz + .92, 0, st, .3, .6, { arch: true }); A.win(k, bx, bh - 3.1, bz + .96, 0, st, .3, .6, { cross: false }); ballista(k, bx, bh, bz, 1.15);
  if (t >= 3) { for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .785; k.box(.12, 1.35, .12, bx + Math.sin(a) * .82, bh, bz + Math.cos(a) * .82, st.beam); } A.spire(k, 1.12, 1.9 + (t - 3) * .3, bx, bh + 1.35, bz, st.roof, c2); A.flag(k, bx, bh + 3.4 + (t - 3) * .3, bz, 1, st.flag, { w: 1, fh: .55 }); if (t >= 4) for (const a of [.0, 2.1, 4.2]) k.cyl(.0, .16, .5, 5, bx + Math.sin(a) * 1, bh - .8, bz + Math.cos(a) * 1, st.trim, { rx: PI }); } else A.flag(k, bx, bh, bz - .7, 1.7, st.flag, { w: 1.1, fh: .7 });
  if (t >= 3) { // Kapelle + Osttürme
    A.wall(k, 1.6, 1.9, 2.5, w / 2 + .85, 0, .1, st, { base: .4 }); A.gable(k, 2.5, 1.15, 1.6, w / 2 + .85, 1.96, .1, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .16 })); A.win(k, w / 2 + .85, .7, 1.4, 0, st, .46, .8, { arch: true });
    const h2 = h + 1.3 + (t - 3) * .4; A.roundTower(k, .58, h2, w / 2 + .1, -d / 2 + .1, st, { color: tw }); A.spire(k, .74, 1.7, w / 2 + .1, h2, -d / 2 + .1, st.roof, c2); A.win(k, w / 2 + .1, h2 - .95, -d / 2 + .68, 0, st, .22, .45, { cross: false });
    for (const s of [-1, 1]) A.banner(k, s * .62, h - .3, d / 2 + .1, 0, .34, 1.2, st.flag);
  }
  if (t >= 4) for (const s of [-1, 1]) { const x = s * (w / 2 + .05), z = d / 2 - .02, y0 = 1.7, h3 = h + .5 + (t - 4) * .7 - y0; k.cyl(.44, .06, .7, 8, x, y0 - .7, z, s0); A.roundTower(k, .4, h3, x, z, st, { y: y0, color: tw }); A.spire(k, .52, 1.35, x, y0 + h3, z, st.roof, c2, { rows: 3 }); A.win(k, x, y0 + h3 - .85, z + .4, 0, st, .18, .4, { cross: false }); }
  if (t >= 5) { // Prunk: goldene Statuen, zweiter Hauptturm, Fahnen
    const h4 = bh - 1.3; A.roundTower(k, .72, h4, .55, -d / 2 - .2, st, { color: tw }); A.spire(k, .92, 2.3, .55, h4, -d / 2 - .2, st.roof, GOLD); A.win(k, .55, h4 - 1.1, -d / 2 + .5, 0, st, .26, .55, { cross: false }); A.flag(k, .55, h4 + 2.6, -d / 2 - .2, .9, st.flag);
    for (const s of [-1, 1]) statue(k, s * 1.5, 0, d / 2 + .75, .8, GOLD); k.part(M.BOB, 0, h + 3.2, .2, () => k.glow(1.25, () => { k.torus(.42, .05, 0, h + 3.2, .2, GOLD); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.cone(.09, .36, 4, Math.sin(a) * .42, h + 3.22, .2 + Math.cos(a) * .42, GOLD); } }), .06);
  } else A.flag(k, w / 2 + .85, 3.1, .1, .8, st.flag, { w: .7, fh: .4 });
  k.pop();
  if (t <= 3) { A.barrel(k, 2.6, .12, 2.6); A.crate(k, 3.2, .12, 2.5, .55); A.barrel(k, -3.2, .12, 2.2, .9); } A.bush(k, -2.5, .1, 3.2, .34); A.bush(k, 2.5, .1, 3.3, .34); A.lampPost(k, -1.2, 2.6, st, 1.7); A.lampPost(k, 1.2, 2.6, st, 1.7); if (t >= 4) { pine(k, -3.3, 2.6, 1.6); pine(k, 3.3, 2.6, 1.6); }
  if (era >= 5) eraDetail(k.push(0, B + .08, -1.1), st, era, era === 9 || era === 8 ? 5.5 : w, d, era >= 8 ? bh + 1 : h), k.pop();
};

// ══════════ Rohstoffe ══════════
BM.lumber = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const b = t >= 2 ? .85 : 0, y = b + .56, h = 2.15 + t * .08, X = -.62, Z = -.5;
  if (b) { A.wall(k, 2.2, b + .1, 2.4, X, 0, Z, { ...st, kind: st.kind === 'wattle' ? 'wood' : st.kind }, { base: .25 }); }
  A.gable(k, 2.4, h, 2.1, X, y, Z, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .22, rows: 5, gableCol: st.wall })); // Nurdachhaus
  for (const s of [-1, 1]) k.beam([X + s * 1.1, y - .3, Z + 1.42], [X - s * .22, y + h + .32, Z + 1.42], .13, st.beam, .1);
  k.push(0, 0, Z + 1.18); A.door(k, X, b ? .1 : 0, .02, 0, st, .62, 1.0, { step: !b }); if (b) A.stairs(k, X, 0, .1, 0, .8, .1, .3, 1, st.stone); A.win(k, X, y + 1.05, .0, 0, st, .34, .34); k.pop();
  A.chimney(k, X - .6, y + .5, Z - .5, 1.25 + t * .05, st, .38);
  A.logs(k, 1.35, .04, -.95, 0, t >= 1 ? 3 : 2, 1.6, .155); k.cyl(.24, .3, .36, 8, 1.15, 0, 1.15, '#8a5a34'); k.cyl(.2, .2, .02, 8, 1.15, .36, 1.15, '#e2bd86');
  k.push(1.18, .38, 1.15, .5, 1, 0, -.6); k.rod([0, 0, 0], [0, .78, 0], .028, .028, WOOD2, 5); iron(k, () => k.box(.3, .2, .06, .08, -.02, 0, '#b8c2cc', { top: [.55, 1] })); k.pop();
  if (t >= 1) { k.at(.1, .08, 1.45, 0, () => { for (const s of [-1, 1]) { k.beam([s * .3, 0, -.2], [s * .3, .62, .2], .07, WOOD); k.beam([s * .3, 0, .2], [s * .3, .62, -.2], .07, WOOD); } k.cyl(.12, .12, 1.05, 7, -.52, .48, 0, '#8a5a34', { rz: -HP }); }); A.lampPost(k, -1.55, 1.2, st, 1.6); }
  if (t >= 2) { for (const z of [-1.75, -.15]) k.box(.1, 1.25, .1, 1.85, 0, z, st.beam); lean(k, 1.95, 1.25, 1.3, 1.72, -.95, HP, .45, st.roof, st.roof2, 3); }
  if (t >= 3) { k.box(.16, 3.5, .16, 1.0, 0, 0.35, st.beam); k.beam([1.0, 3.4, .35], [1.2, 3.4, 1.75], .13, st.beam); k.beam([1.0, 2.6, .35], [1.12, 3.36, 1.1], .09, st.beam); k.part(M.BOB, 1.2, 2, 1.7, () => { k.rod([1.2, 3.4, 1.7], [1.2, 1.95, 1.7], .018, .018, '#5a4632', 4); k.cyl(.14, .14, 1.2, 7, .6, 1.8, 1.7, '#8a5a34', { rz: -HP }); k.cyl(.1, .1, .02, 7, 1.8, 1.8, 1.7, '#e2bd86', { rz: -HP }); }, .05); }
  if (t >= 4) { A.gable(k, 2.05, 1.0, 1.0, X, y + .95, Z + .1, st.roof, st.roof2, rdg(st, t, { over: .14, rows: 3 })); for (const s of [-1, 1]) A.win(k, X + s * 1.04, y + .98, Z + .1, s * HP, st, .36, .4); pine(k, -1.55, -1.5, 1.7); }
  if (t >= 5) { k.at(X, y + h * .62, Z + 1.52, 0, () => { for (const s of [-1, 1]) { k.push(0, 0, 0, 0, 1, 0, s * .7); gold(k, () => { k.box(.08, 1.3, .06, 0, -.6, 0, GOLD); k.box(.42, .32, .07, s * -.16, .4, 0, '#ffe08a', { top: [1.2, 1] }); }); k.pop(); } }); A.flag(k, X, y + h - .05, Z - .9, 1, st.flag); }
  era === 5 ? gear(k, X, y + 1.62, Z + 1.3, 0, .3, '#c08a48', .8) : era === 0 || era > 5 ? k.at(X, 0, Z, 0, () => eraDetail(k, st, era, era === 6 ? 1.5 : 2.1, 2.55, y + h)) : 0;
};
BM.quarry = (k, st, t, era) => {
  const C = '#bdb5a4', C2 = '#a59c8b', hh = 1.5 + t * .32; pad(k, 5.9, 3.9, st, t);
  for (let i = 0; i < 5; i++) { const x = -2.32 + i * 1.02, a = hh * [1, .92, 1.08, .8, .52][i]; k.box(1.06, a, 1.05, x, 0, -1.36, i % 2 ? C : C2, { bevel: .1 }); if (i !== 1) k.box(.98, .1, .95, x, a - .02, -1.38, '#86a653', { bevel: .04 }); }
  for (let i = 0; i < 4; i++) k.box(1.08, hh * [.62, .5, .56, .34][i], .85, -2.26 + i * 1.06, 0, -.5, i % 2 ? C2 : C, { bevel: .08 });
  for (let i = 0; i < 3; i++) k.box(.92, hh * .24, .7, -2.3 + i * .95, 0, .22, i % 2 ? C : C2, { bevel: .06 });
  for (let i = 0; i < 9; i++) k.box(.05, .3, .04, -2.6 + i * .42, hh * .35, -.065, '#7d7566', { nobottom: true });
  A.bush(k, 1.7, hh * .52, -1.4, .26); A.rocks(k, 2.3, .05, -.9, 3, .3, C2, .35);
  k.at(1.15, 0, .15, 0, () => { const m = 2.5 + t * .22; k.box(.7, .16, .7, 0, 0, 0, st.beam); k.box(.18, m, .18, 0, .1, 0, st.beam); k.beam([.75, m - .65, 0], [-1.35, m + .28, 0], .14, WOOD); k.rod([0, m + .35, 0], [-1.3, m + .27, 0], .02, .02, '#5a4632', 4); k.box(.36, .36, .36, .72, m - .95, 0, C2); k.part(M.BOB, -1.3, 1.6, 0, () => { k.rod([-1.3, m + .25, 0], [-1.3, 1.95, 0], .018, .018, '#5a4632', 4); k.box(.52, .42, .46, -1.3, 1.5, 0, C, { bevel: .04 }); for (const s of [-1, 1]) k.beam([-1.3 + s * .26, 1.9, 0], [-1.3, 2.15, 0], .03, '#5a4632'); }, .06); if (t >= 3) wheel(k, .3, .95, .45, 0, .78, .3, st.beam, .35, 8); });
  const bl = (x, y, z, s = .42) => k.box(s * 1.3, s, s, x, y, z, C, { bevel: .03 }); bl(-1.9, .06, 1.35); bl(-1.3, .06, 1.35); bl(-1.62, .48, 1.35); if (t >= 1) { bl(-1.05, .06, .85, .36); rails(k, .1, .75, 1.85, .09); cart(k, .1, .16, 1.3, 0, C); A.lampPost(k, -2.6, 1.05, st, 1.6); } else pick(k, -.6, 0, 1.1, .4);
  if (t < 4) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(.09, b < 0 ? 1.5 : 1.2, .09, 2.25 + a * .5, 0, 1.15 + b * .45, st.beam); lean(k, 1.35, 1.25, 2.22, 1.62, 1.15, 0, .38, st.roof, st.roof2); k.box(.9, .5, .4, 2.25, 0, 1.0, WOOD2); k.box(.3, .22, .24, 2.1, .5, 1.0, C); pick(k, 2.62, 0, 1.5, .2, .2); }
  else { A.wall(k, 1.3, 1.3, 1.3, 2.12, 0, .95, st); A.gable(k, 1.3, .9, 1.3, 2.12, 1.36, .95, st.roof, st.roof2, rdg(st, t, { over: .13, rows: 3 })); A.door(k, 2.12, 0, 1.67, 0, st, .6, .95, { step: false }); A.chimney(k, 2.45, 1.7, .6, .9, st, .34); }
  if (t >= 2) { for (const x of [-2.72, -1.75, -.8]) { k.box(.08, hh * .95, .08, x, 0, .0, st.beam); } k.box(2.1, .07, .42, -1.76, hh * .7, -.12, WOOD2); for (const s of [-1, 1]) k.beam([-.62, 0, .72 + s * .13], [-.62, hh * .72, .15 + s * .13], .05, WOOD); for (let i = 1; i < 6; i++) k.box(.05, .05, .28, -.62, hh * .72 * i / 6, .72 - .57 * i / 6, WOOD2); }
  if (t >= 4) { A.torch(k, -.35, .8, -.02); }
  if (t >= 5) { k.at(-1.25, hh * .5, -.42, 0, () => { statue(k, 0, 0, 0, 1.75, '#cfc6b2', GOLD, C); }); A.flag(k, 1.76, hh * .5, -1.5, 1.6, st.flag); }
  if (t >= 1) k.at(2.12, 0, .95, 0, () => eraDetail(k, st, era, 1.25, 1.2, 2.5));
};
function wheat(k, x, z, h, col) { k.sheet([[x - .06, 0, z], [x + .06, 0, z], [x, h, z]], '#c3a840'); k.cyl(0, .075, .3, 3, x, h - .1, z, col, { ry: x * 7 }); }
BM.farm = (k, st, t, era) => {
  pad(k, 5.9, 5.9, st, 0); const soil = '#6f4a2e', soil2 = '#855a38', wc = t >= 5 ? '#ffd23e' : '#efc04a';
  const bs = era >= 1 && era <= 5 ? { ...st, kind: 'wood', wall: '#b8483a', wall2: '#a23c30', beam: '#f0e4cc' } : st, r1 = era >= 1 && era <= 3 ? '#cf9f48' : st.roof, r2 = era >= 1 && era <= 3 ? '#b88838' : st.roof2;
  const w = 2.2, d = 2.4, h = 1.3 + (t >= 2 ? .35 : 0), X = -1.65, Z = -1.5; // Scheune mit Mansarddach
  A.wall(k, w, h, d, X, 0, Z, bs); shell(k, gambrel(w / 2 + .06, 1.35), d + .06, X, h - .02, Z, 0, r1, { c2: r2, eave: .16, over: .16, gable: bs.wall, ribs: t >= 3 ? 3 : 0, ribCol: t >= 5 ? GOLD : r2 });
  k.at(X, 0, Z + d / 2 + .07, 0, () => { k.box(1.2, 1.24, .08, 0, 0, 0, bs.beam); for (const s of [-1, 1]) { k.box(.5, 1.1, .07, s * .27, .04, .05, bs.wall2); k.beam([s * .05, .08, .1], [s * .49, 1.1, .1], .07, bs.beam, .03); k.beam([s * .49, .08, .1], [s * .05, 1.1, .1], .07, bs.beam, .03); } A.win(k, 0, h + .32, 0, 0, bs, .42, .42, { glass: '#3a2a22', sill: bs.beam }); });
  const patch = (x0, x1, z0, z1, n, f) => { k.box(x1 - x0, .07, z1 - z0, (x0 + x1) / 2, .02, (z0 + z1) / 2, soil); for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * (x1 - x0) / n; k.box((x1 - x0) / n * .62, .1, z1 - z0 - .1, x, .08, (z0 + z1) / 2, soil2, { top: [.5, 1], nobottom: true }); f(x, z0 + .15, z1 - .15); } };
  const corn = (m, hh) => (x, a, b) => k.part(M.SWAY, x, .1, (a + b) / 2, () => { for (let i = 0; i < m; i++) k.at(x + k.rnd(-.07, .07), .14, a + (b - a) * i / (m - 1), 0, () => wheat(k, 0, 0, hh * k.rnd(.88, 1.1), k.rnd() < .3 ? '#d9a236' : wc)); }, 1.6, x);
  const veg = m => (x, a, b) => { for (let i = 0; i < m; i++) { const z = a + .1 + (b - a - .2) * i / (m - 1); i % 2 ? k.ball(.14, x, .24, z, '#6fb04a', [1, .8, 1], S1) : (k.ball(.13, x, .22, z, '#e8862e', [1, .8, 1], S1), k.cone(.03, .1, 3, x, .32, z, '#4f7a30')); } };
  patch(.15, 2.75, .35, 2.75, 5, corn(10 + Math.min(t, 3), .62 + t * .04)); patch(-2.75, -.85, .75, 2.75, 3, t >= 4 ? corn(10, .7) : veg(5));
  k.at(-.35, 0, 1.55, .25, () => { k.box(.08, 1.6, .08, 0, 0, 0, WOOD); k.box(1.05, .07, .07, 0, 1.12, 0, WOOD); k.part(M.SWAY, 0, .5, 0, () => { k.cyl(.16, .3, .62, 6, 0, .62, 0, st.flag); for (const s of [-1, 1]) k.cyl(.1, .08, .34, 5, s * .2, 1.15, 0, st.flag, { rz: -s * HP }); }, .5); k.ball(.18, 0, 1.45, 0, '#e2c48a', [1, 1, 1], { seg: 7, rings: 5 }); k.cyl(.32, .32, .04, 8, 0, 1.55, 0, '#a9803c'); k.cone(.19, .3, 7, 0, 1.58, 0, '#a9803c'); });
  if (t === 0) { A.fence(k, .1, 2.86, 2.8, 2.86, WOOD, .5); heap(k, .35, -1.2, .55, .7, '#dcb24e', 2); }
  if (t >= 1) { A.fence(k, .1, 2.86, 2.85, 2.86, WOOD, .5); A.fence(k, -2.85, 2.86, -.8, 2.86, WOOD, .5); A.fence(k, 2.86, .3, 2.86, 2.86, WOOD, .5);
    for (const [x, z] of [[.1, -.4], [.72, -.55]]) k.metal(0, () => k.cyl(.3, .3, .5, 9, x, .3, z, '#dcb24e', { rx: HP })); A.lampPost(k, -.4, -.35, st, 1.6); }
  if (t >= 1 && t < 5) { A.fence(k, .3, -2.8, 2.8, -2.8, WOOD, .5); for (const [x, z, a] of t >= 3 ? [[.6, -2.35, 1.2]] : [[1.1, -2.1, .6], [2.0, -1.5, 2.2]]) k.at(x, .04, z, a, () => { k.ball(.27, 0, .34, 0, '#f0a8a8', [.85, .85, 1.3], { seg: 7, rings: 5 }); k.ball(.15, 0, .42, .38, '#f0a8a8', [1, 1, 1], S1); k.cyl(.06, .07, .08, 5, 0, .4, .48, '#d98484', { rx: HP }); for (const p of [-1, 1]) for (const q of [-1, 1]) k.box(.08, .18, .08, p * .13, 0, q * .2, '#d98484'); }); }
  if (t >= 2) { const sx = -.05, sz = -2.25, sh = 2.7 + t * .22; k.cyl(.46, .48, sh, 10, sx, 0, sz, era >= 5 ? '#aab4be' : st.wall, { smooth: true }); for (let i = 1; i < 5; i++) k.cyl(.5, .5, .07, 10, sx, sh * i / 5, sz, st.beam, { open: true }); k.push(sx, sh, sz, 0, [.52, .42, .52]); k.ball(1, 0, 0, 0, t >= 5 ? GOLD : st.roof, [1, 1, 1], { dome: true, seg: 10, rings: 3 }); k.pop(); if (t >= 5) { k.cyl(.4, .42, sh * .8, 10, .85, 0, -2.4, st.wall, { smooth: true }); k.push(.85, sh * .8, -2.4, 0, [.45, .38, .45]); k.ball(1, 0, 0, 0, GOLD, [1, 1, 1], { dome: true, seg: 10, rings: 3 }); k.pop(); } }
  if (t >= 3) { k.at(1.9, 0, -1.45, 0, () => { A.wall(k, 1.6, 1.3, 1.5, 0, 0, 0, st); A.gable(k, 1.6, .95, 1.5, 0, 1.36, 0, st.roof, st.roof2, rdg(st, t, { over: .2, rows: 3 })); A.door(k, -.35, 0, .82, 0, st, .55, .95); A.win(k, .4, .5, .79, 0, st, .4, .42, { box: true }); A.chimney(k, .45, 1.75, -.35, .9, st, .34); }); }
  if (t >= 4) { k.at(2.45, 0, -2.45, 0, () => { headLegs(k, 3.4, st.beam); k.part(M.SPIN_Z, 0, 3.4, .22, () => { for (let i = 0; i < 6; i++) { k.push(0, 3.4, .22, 0, 1, 0, i / 6 * 6.283); k.box(.2, .5, .03, 0, .06, 0, i % 2 ? st.flag : '#f4ecd8', { top: [1.5, 1] }); k.pop(); } k.ball(.08, 0, 3.4, .25, GOLD, [1, 1, 1], S1); }, 1.6); }); }
  if (t >= 5) { gold(k, () => { k.cyl(.02, .04, .7, 5, X, h + 1.4, Z, GOLD); k.ball(.14, X, h + 2.15, Z, GOLD, [1.5, .9, .6], S1); k.cone(.12, .3, 4, X - .2, h + 2.12, Z, GOLD, { rz: .9 }); k.cone(.05, .14, 4, X + .22, h + 2.24, Z, '#ff8a4a', { rz: -HP }); }); A.banner(k, X, h + 1.18, Z + d / 2 + .3, 0, .45, .5, st.flag); statue(k, -.35, 0, .25, .6, GOLD); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era, w, d, h + 1.5));
};
function headLegs(k, h, c) { for (const a of [-1, 1]) for (const b of [-1, 1]) k.beam([a * .3, 0, b * .3], [a * .07, h, b * .07], .06, c); for (const y of [.3, .62]) for (const s of [-1, 1]) { const q = .3 - .23 * y; k.box(q * 2, .05, .04, 0, h * y, s * q, c); k.box(.04, .05, q * 2, s * q, h * y, 0, c); } }
/** Kleines Bergmannshaus */
function hut(k, x, z, ry, w, d, h, st, t, o = {}) { k.at(x, o.y || 0, z, ry, () => { A.wall(k, w, h, d, 0, 0, 0, st, { base: o.base }); A.gable(k, o.cross ? d : w, o.rh || .85, o.cross ? w : d, 0, h + .06, 0, st.roof, st.roof2, rdg(st, t, { ry: o.cross ? HP : 0, over: .16, rows: 3 })); if (o.door !== false) A.door(k, o.dx || 0, 0, d / 2 + .07, 0, st, .56, .95, { step: false }); if (o.win) A.win(k, o.win, .5, d / 2 + .04, 0, st, .36, .4); if (o.chim) A.chimney(k, w * .26, h + .4, -d * .2, o.chim, st, .34); }); }
const nuggets = (k, S, col, list, r = .17, m = .8) => k.metal(m, () => { for (const [a, e, q = 1] of list) { const p = S(a, e, .97); k.blob(r * q, ...p, col, [1, 1, 1], .2, { seg: 5, rings: 3 }); } });

BM.goldmine = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const h = 2.1 + t * .16, S = mound(k, -.75, -.75, 4.1, h, 2.3, '#a08a6c', '#8c775b', 7), Y = '#ffcc33';
  k.push(-.75, 0, 0); portal(k, 0, .62, st, 1.05, 1.15, { depth: 1.5, frame: t >= 4 ? st.stone : 0, gem: (x, y, z) => k.metal(.9, () => { k.cyl(.2, .2, .08, 8, x, y, z + .06, Y, { rx: HP }); }) }); k.pop();
  nuggets(k, S, Y, [[.9, .35, 1.3], [-.95, .4, 1.2], [1.3, .75], [-.5, .85, 1.3], [.4, .95], [-1.5, .3], [1.45, .3, 1.2]]); A.bush(k, -2.1, .45, -1.2, .3, '#6f9a46'); A.bush(k, -.6, h * .92, -1, .28, '#6f9a46');
  rails(k, -.75, .75, 1.9, t ? .09 : .04); cart(k, -.75, t ? .16 : .1, 1.35, 0, Y, { metal: .85 }); pick(k, -1.75, 0, .95, .3, .3);
  // Goldwaschrinne
  k.at(2.45, 0, .2, 0, () => { for (const [z, y] of [[-1.5, 1.25], [-.2, .85], [1.1, .5]]) for (const s of [-1, 1]) k.box(.07, y, .07, s * .24, 0, z, st.beam); k.push(0, .82, -.2, 0, 1, .28); k.box(.5, .06, 3, 0, 0, 0, WOOD2); for (const s of [-1, 1]) k.box(.06, .2, 3, s * .25, 0, 0, WOOD); k.box(.42, .05, 2.96, 0, .07, 0, WATER, { nobottom: true }); k.metal(.9, () => { for (let i = 0; i < 6; i++) k.box(.08, .05, .08, k.rnd(-.15, .15), .11, k.rnd(-1.3, 1.3), Y); }); k.pop(); k.cyl(.36, .3, .3, 9, 0, .02, 1.42, WOOD); k.cyl(.3, .3, .02, 9, 0, .32, 1.42, WATER); });
  if (t < 2) { A.crate(k, 1.35, .06, .75, .5, undefined, .3); if (t) { ingots(k, 1.35, .1, 1.5, .4, Y, 3); A.lampPost(k, -2.55, 1.2, st, 1.6); A.barrel(k, 1.6, .05, .1, .8); } }
  if (t >= 2) { hut(k, 1.35, .35, 0, 1.25, 1.3, 1.35 + (t >= 3 ? .9 : 0), st, t, { cross: true, chim: .8 }); if (t >= 3) A.win(k, 1.35, 1.55, 1.04, 0, st, .4, .45); ingots(k, 1.35, .1, 1.6, .2, Y, 3); A.lampPost(k, -2.55, 1.2, st, 1.6); heap(k, .35, 1.4, .36, .4, Y, 3, { metal: .85, y: .06 }); }
  if (t >= 3) { wheel(k, 1.35, 1.0, -1.05, 0, .82, .4, st.beam, .5, 8); k.box(.14, 1.05, .6, 1.35, 0, -1.05, st.beam); k.at(1.35, 0, -1.55, 0, () => { k.box(1.5, .08, .34, .4, 1.92, .5, WOOD2); k.box(1.5, .05, .22, .4, 1.98, .5, WATER); }); }
  if (t >= 4) k.at(-.75, h * .82, -.95, 0, () => { sqTower(k, 1.1, 1.6, 0, 0, st, 0, st.wall); if (t < 5) A.hip(k, 1.1, 1, 1.1, 0, 1.6, 0, st.roof, st.roof2, { over: .16 }); else { dome(k, 0, 1.7, 0, .68, .72, '#ffd24a', GOLD); } A.win(k, 0, .8, .57, 0, st, .32, .5, { arch: true }); });
  if (t >= 5) { for (const s of [-1, 1]) { A.flag(k, -.75 + s * 1.0, 1.5, .55, 1.3, st.flag, { w: .6, fh: .4 }); } k.part(M.PULSE, 0, 0, 0, () => k.glow(1.12, () => { for (const [a, e] of [[1.1, .5], [-1.15, .55], [-.2, 1.0]]) k.blob(.34, ...S(a, e), '#ffd83a', [1, 1.1, 1], .2); })); statue(k, .4, .08, 1.4, .62, GOLD); }
  if (t >= 2) k.at(1.35, 0, .35, 0, () => eraDetail(k, st, era, 1.2, 1.25, 2.3 + (t >= 3 ? .9 : 0))); else k.at(-.75, 0, .1, 0, () => eraDetail(k, st, era, 1.9, 1.2, h + .2));
};
BM.ironmine = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const ore = '#b8603a', S = mound(k, -1.35, -.8, 2.95, 1.75 + t * .12, 2.2, '#85695c', '#6f574d', 6); nuggets(k, S, ore, [[.9, .4, 1.3], [-.9, .45, 1.3], [-.3, .9, 1.2], [.6, .9], [1.4, .5, 1.2]], .19, .3);
  portal(k, -1.35, .55, st, 1.0, 1.1, { depth: 1.4 }); rails(k, -1.35, .7, 1.88, t ? .09 : .04); cart(k, -1.35, t ? .16 : .1, 1.3, 0, ore);
  const fh = 2.6 + t * .3; headframe(k, .75, -.75, fh, st, { R: .44 + t * .02, b: .72, roof: t >= 2, wheel: t >= 5 ? GOLD : '#7d8793' }); k.box(1.1, .3, 1.1, .75, 0, -.75, st.stone); k.box(.7, .06, .7, .75, .29, -.75, DARK);
  // Förderband zum Erzbunker
  k.beam([.95, .5, .2], [2.3, 1.5, 1.0], .34, WOOD2, .07); k.beam([1.0, .57, .23], [2.3, 1.56, 1.0], .24, '#3a3540', .04); for (let i = 0; i < 4; i++) k.blob(.1, 1.15 + i * .32, .74 + i * .24, .32 + i * .19, ore, [1, 1, 1], .2, S1); k.box(.08, .95, .08, 1.6, 0, .6, st.beam);
  k.at(2.3, 0, 1.0, 0, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.09, .6, .09, a * .3, 0, b * .3, st.beam); k.box(.55, .75, .55, 0, .5, 0, WOOD, { top: [1.6, 1.6] }); iron(k, () => k.box(.92, .08, .92, 0, 1.18, 0, IRON)); k.blob(.36, 0, 1.28, 0, ore, [1, .6, 1], .2); });
  heap(k, .35, 1.35, .42, .45, ore, 4, { y: .05 }); pick(k, -.5, 0, .9, -.3, -.4); if (t >= 1) { A.lampPost(k, -2.6, 1.15, st, 1.6); ingots(k, 1.15, .1, 1.6, .2, '#9aa6b4', 3); }
  if (t >= 2) { hut(k, 2.2, -1.05, 0, 1.2, 1.3, 1.35 + (t >= 4 ? .8 : 0), st, t, { win: 0, door: false }); A.chimney(k, 2.45, 1.2, -1.45, 2 + t * .25, st, .42); }
  if (t >= 3) { k.beam([-1.2, 1.9 + t * .1, -.6], [.5, fh * .72, -.75], .1, st.beam); k.beam([-1.2, 1.9 + t * .1, -.95], [.5, fh * .72, -.95], .1, st.beam); for (let i = 0; i < 5; i++) { const f = i / 4; k.box(.3, .05, .5, -1.1 + f * 1.5, 1.95 + t * .1 + f * (fh * .72 - 1.85 - t * .1), -.78, WOOD2); } gear(k, .75, 1.5, -.05, 0, .42, '#b08a4a', .7); gear(k, .27, 1.02, -.03, 0, .28, '#8b95a1', -1.05); }
  if (t >= 4) { k.at(-1.45, 1.65 + t * .1, -1, 0, () => { sqTower(k, .95, 1.5, 0, 0, st, 0, st.wall); A.hip(k, .95, .9, .95, 0, 1.5, 0, st.roof, t >= 5 ? GOLD : st.roof2, { over: .14 }); A.win(k, 0, .75, .5, 0, st, .3, .45, { arch: true }); }); }
  if (t >= 5) { A.flag(k, .75, fh + 1.95, -.75, .8, st.flag, { w: .8 }); A.banner(k, 2.2, 2, -.34, 0, .45, .55, st.flag); k.at(-.25, .08, 1.45, .3, () => k.metal(.9, () => { k.box(.5, .2, .4, 0, 0, 0, GOLD, { top: [.6, .7] }); k.box(.24, .2, .24, 0, .2, 0, GOLD); k.box(.8, .24, .34, 0, .4, 0, GOLD, { top: [1.1, 1] }); k.cone(.14, .4, 5, .4, .52, 0, GOLD, { rz: -HP }); })); }
  if (t >= 2) k.at(2.2, 0, -1.05, 0, () => eraDetail(k, st, era, 1.2, 1.25, 2.5)); else k.at(-1.35, 0, .1, 0, () => eraDetail(k, st, era, 1.8, 1.0, 2));
};
BM.coalmine = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const C = '#26242b', S = mound(k, -.72, -.8, 2.35, 1.65 + t * .1, 2.1, '#56525a', '#454149', 5); nuggets(k, S, C, [[.8, .5, 1.4], [-.8, .4, 1.4], [0, 1, 1.3], [-1.5, .7, 1.2]], .2, .55);
  portal(k, -.72, .45, st, .95, 1.05, { depth: 1.2 }); rails(k, -.72, .6, 1.86, t ? .09 : .04); cart(k, -.72, t ? .16 : .1, 1.25, 0, C, { metal: .5 });
  heap(k, 1.2, 1.15, .62, .7, C, 5, { metal: .5, y: .05 }); k.push(1.5, .3, 1.5, -.6, 1, -.35, .2); k.rod([0, 0, 0], [0, .95, 0], .025, .025, WOOD2, 4); iron(k, () => k.box(.24, .28, .05, 0, -.26, 0, '#8c96a2', { top: [1, 1] })); k.pop();
  const ex = 1.15, ez = -.75; // Maschinenhaus mit hohem Schlot
  if (t >= 1) hut(k, ex, ez, 0, 1.25, 1.35, 1.3 + (t >= 3 ? .85 : 0), st, t, { door: false, win: 0, cross: true }); else { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.09, 1.3, .09, ex + a * .5, 0, ez + b * .5, st.beam); lean(k, 1.4, 1.35, ex, 1.6, ez, 0, .4, st.roof, st.roof2); A.crate(k, ex - .1, .04, ez, .5); A.barrel(k, ex + .35, .04, ez + .3, .7, C); }
  const ch = 2.7 + t * .42, cx = 1.55, cz = -1.55; k.cyl(.2, .34, ch, 8, cx, 0, cz, st.kind === 'brick' ? st.wall2 : st.stone); for (const f of [.35, .7, .97]) k.cyl(.36 - f * .12, .36 - f * .12, .1, 8, cx, ch * f, cz, t >= 5 ? GOLD : IRON); k.anchor('smoke', cx, ch + .2, cz, 1.5);
  if (t >= 2) headframe(k, -.55, -.85, 3.3 + t * .22, st, { b: .7, R: .4, wheel: t >= 5 ? GOLD : '#7d8793', roof: t >= 4 }); // Stollen im Hügel, Turm darüber
  if (t >= 1) A.torch(k, -1.55, .9, .42); k.at(.2, .05, 1.65, 0, () => { iron(k, () => { k.cyl(.2, .13, .24, 7, 0, .2, 0, '#3f444c'); for (let i = 0; i < 3; i++) k.beam([Math.sin(i * 2.1) * .16, 0, Math.cos(i * 2.1) * .16], [0, .24, 0], .04, '#3f444c'); }); k.glow(2.4, () => k.blob(.16, 0, .45, 0, '#ff6a1e', [1, .5, 1], .2, S1)); k.anchor('light', 0, .6, 0, .7); });
  if (t >= 3) { k.beam([.2, 2.4, -.7], [1.1, 1.9, -.7], .3, WOOD2, .07); k.cyl(.2, .2, .9, 7, .62, 2.35, .05, '#7d8793', { rx: HP }); A.win(k, ex, 1.5, ez + .72, 0, st, .4, .4); }
  if (t >= 4) { k.cyl(.16, .24, ch * .82, 8, .75, 0, -1.65, st.kind === 'brick' ? st.wall2 : st.stone); k.cyl(.26, .26, .12, 8, .75, ch * .8, -1.65, IRON); k.anchor('smoke', .75, ch * .86, -1.65, 1); A.lampPost(k, -1.75, 1.3, st, 1.6); }
  if (t >= 5) { A.flag(k, -.55, 5.95, -.85, .8, st.flag, { w: .7 }); k.metal(.9, () => k.blob(.24, 1.2, .98, 1.15, '#bff4ff', [1, 1.1, 1], .12)); k.part(M.PULSE, 0, 0, 0, () => k.glow(1.8, () => { for (const [a, e] of [[.55, .8], [-.6, .75], [-1.2, .5]]) k.blob(.17, ...S(a, e, 1.0), '#ff7a2a', [1, 1, 1], .2, S1); })); }
  k.at(ex, 0, ez, 0, () => t ? eraDetail(k, st, era, 1.25, 1.3, 2.4 + (t >= 3 ? .8 : 0)) : 0);
};
BM.silvermine = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const R = '#93a3b8', R2 = '#7a8aa0', V = '#e6eef8';
  mound(k, -.35, -1.0, 2.9, 1.15, 1.6, R2, R, 5); const crag = (x, z, h, r, c, tl) => { k.push(x, 0, z, x * 3, 1, tl, -x * .08); k.cyl(r * .55, r, h * .55, 5, 0, 0, 0, c); k.cyl(0, r * .55, h * .45, 5, 0, h * .55, 0, c); k.pop(); };
  const h = 2.8 + t * .18; crag(-.45, -1.2, h, .72, R, .03); crag(-1.2, -1.05, h * .72, .6, R2, 0); crag(.35, -1.3, h * .62, .52, R2, 0); // Silberzacken
  k.metal(.95, () => { for (const [x, y, z, a] of [[-.38, 1.0, -.52, .5], [-.55, 1.6, -.72, -.4], [-1.15, .9, -.5, .3], [.4, .8, -.8, -.5], [-.85, .55, -.28, .8], [.05, .5, -.3, -.7]]) k.box(.13, .62, .1, x, y - .2, z, V, { rz: a, rx: -.22, top: [.4, .6] }); });
  k.push(-.85, 0, 0); portal(k, 0, .1, st, .85, 1.0, { depth: .9 }); k.pop(); rails(k, -.85, .25, 1.86, t ? .09 : .04); cart(k, -.85, t ? .16 : .1, 1.2, 0, V, { metal: .95 });
  // Schacht mit Haspel
  k.at(.95, 0, .55, 0, () => { k.cyl(.52, .56, .5, 10, 0, 0, 0, st.stone, { open: true }); k.torus(.5, .08, 0, .5, 0, st.stone, { seg: 10, tube: 4 }); k.cyl(.44, .44, .03, 10, 0, .42, 0, DARK); for (const s of [-1, 1]) k.box(.12, 1.7, .12, s * .6, 0, 0, st.beam); k.cyl(.1, .1, 1.3, 7, -.65, 1.15, 0, WOOD2, { rz: -HP }); wheel(k, .74, 1.15, 0, HP, .26, .05, st.beam, .8); k.rod([0, 1.1, .1], [0, .7, .1], .02, .02, '#5a4632', 4); k.cyl(.17, .13, .24, 7, 0, .5, .1, WOOD); A.gable(k, 1.35, .5, .95, 0, 1.72, 0, st.roof, st.roof2, rdg(st, t, { over: .12, rows: 3 })); });
  if (t === 0) { pick(k, .25, 0, 1.4, .2, .3); A.crate(k, 1.5, .04, 1.5, .42); } else { ingots(k, .35, .1, 1.55, .1, V, 3, .95); A.crate(k, 1.5, .08, 1.55, .42, undefined, .2); A.lampPost(k, -1.7, 1.2, st, 1.6); }
  if (t >= 2) { hut(k, 1.25, -.95, 0, 1.15, 1.2, 1.3 + (t >= 4 ? .8 : 0), st, t, { win: 0, door: false, chim: .7 }); for (const s of [-1, 1]) k.beam([-.25 + s * .13, 0, .15], [-.3 + s * .13, h * .62, -.62], .05, WOOD); for (let i = 1; i < 6; i++) k.box(.3, .05, .05, -.26, h * .62 * i / 6, .15 - .77 * i / 6, WOOD2); k.box(.8, .07, .45, -.35, h * .62, -.62, WOOD2); }
  if (t >= 3) { k.box(.16, 3.1, .16, 1.75, 0, .15, st.beam); k.rod([-.35, h * .9, -1.1], [1.75, 3.05, .15], .02, .02, '#3a3f46', 4); k.box(.5, .1, .1, 1.6, 3.05, .15, st.beam); k.part(M.BOB, .75, 2.4, -.45, () => { k.rod([.75, 3.0, -.45], [.75, 2.6, -.45], .02, .02, '#3a3f46', 4); k.box(.34, .26, .34, .75, 2.32, -.45, WOOD, { top: [1.25, 1.25] }); k.metal(.95, () => k.blob(.17, .75, 2.6, -.45, V, [1, .7, 1], .2, S1)); }, .04); }
  if (t >= 4) { k.at(1.25, 2.95, -.95, 0, () => { k.cyl(.34, .36, .5, 8, 0, -.3, 0, st.wall); A.spire(k, .46, .9, 0, .2, 0, st.roof, t >= 5 ? GOLD : st.roof2, { rows: 3 }); }); for (const s of [-1, 1]) A.banner(k, 1.25 + s * .36, 1.95, -.28, 0, .24, .5, st.flag); }
  if (t >= 4) k.part(M.BOB, -.45, h + .75, -1.2, () => k.glow(t >= 5 ? 1.5 : 1.25, () => { const c = t >= 5 ? '#fff0b8' : '#dff0ff', n = 9, P = (i, r, o) => { const a = -2.3 + i / n * 4.6; return [-.45 + Math.cos(a + PI) * r + o, h + .75 + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const a = P(i, .5, 0), b = P(i + 1, .5, 0), e = Math.sin((i + 1) / n * PI) * .2, f = Math.sin(i / n * PI) * .2, m = (p, q) => [p[0] + q * 1.0, p[1]]; const a2 = m(a, f), b2 = m(b, e); for (const s of [1, -1]) { const q = v => [v[0], v[1], -1.2 + s * .06]; s > 0 ? k.quad(q(b), q(a), q(a2), q(b2), c) : k.quad(q(a), q(b), q(b2), q(a2), c); } k.sheet([[...a, -1.14], [...b, -1.14], [...b, -1.26], [...a, -1.26]], c); k.sheet([[...a2, -1.14], [...b2, -1.14], [...b2, -1.26], [...a2, -1.26]], c); } }), .07);
  if (t >= 5) { A.flag(k, -1.2, h * .72, -1.05, .9, st.flag, { w: .7 }); k.metal(.95, () => { for (const s of [-1, 1]) k.cyl(.0, .1, .8, 5, .95 + s * .6, 1.7, .1, V); }); heap(k, .05, 1.5, .3, .35, V, 3, { metal: .95, y: .08 }); }
  if (t >= 2) k.at(1.25, 0, -.95, 0, () => eraDetail(k, st, era, 1.15, 1.15, 2.3)); else k.at(-.85, 0, -.3, 0, () => eraDetail(k, st, era, 1.6, .9, 1.9));
};
BM.crystalmine = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const cs = ['#57d8ff', '#c07aff', '#ff7ad0'], S = mound(k, -.6, -.75, 4.3, 1.6 + t * .1, 2.3, '#726c96', '#5d577e', 7);
  portal(k, -.6, .66, st, 1.05, 1.1, { depth: 1.5, frame: t >= 3 ? st.stone : 0 }); rails(k, -.6, .8, 1.88, t ? .09 : .04); cart(k, -.6, t ? .16 : .1, 1.35, 0, cs[0], { glow: 1.5 });
  const cl = (x, y, z, s, c, n = 5) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, m = i === 0; A.crystal(k, x + (m ? 0 : Math.sin(a) * .26 * s), y - .2 * s, z + (m ? 0 : Math.cos(a) * .22 * s), s * (m ? 1.7 : k.rnd(.7, 1.15)), s * (m ? .24 : .14), c, { ry: 0, rx: m ? 0 : Math.cos(a) * (Math.cos(a) < 0 ? .12 : .42), rz: m ? 0 : -Math.sin(a) * .42, glow: 1.35 }); } };
  const g = 1 + t * .13; cl(-.75, 1.35 + t * .1, -.85, g * 1.15, cs[0], 6); cl(-2.05, .55, -.75, g * .8, cs[1]); cl(.75, .75, -.85, g * .85, cs[2]); cl(-1.55, .3, .75, .5, cs[2], 4); k.anchor('light', -.7, 2.4, -.7, 1.4); k.anchor('light', .75, 1.4, -.5, .8);
  if (t < 2) { A.crate(k, 1.7, .06, .55, .55, undefined, .3); k.glow(1.4, () => k.blob(.2, 1.7, .68, .55, cs[1], [1, .7, 1], .2, S1)); pick(k, .4, 0, 1.1, -.2, -.3); if (t) { A.lampPost(k, -2.6, 1.3, st, 1.6); A.crystal(k, 2.3, .06, 1.3, .7, .13, cs[1]); } }
  else { hut(k, 2.05, -.5, 0, 1.4, 1.5, 1.4 + (t >= 4 ? .9 : 0), st, t, { win: .38, dx: -.25, cross: true }); if (t >= 4) A.win(k, 2.05, 1.6, .29, 0, st, .4, .45, { arch: true }); A.lampPost(k, -2.6, 1.3, st, 1.6); cl(2.45, .1, 1.35, .42, cs[1], 4); }
  if (t >= 2) for (let i = 0; i < Math.min(t, 4); i++) { const x = -2.3 + i * 1.3, y = 2.5 + (i % 2) * .5 + t * .12, z = -.2 - (i % 2) * .5, c = cs[(i + 1) % 3]; k.part(M.BOB, x, y, z, () => k.glow(1.6, () => { k.cone(.14, .32, 5, x, y, z, c); k.cone(.14, .2, 5, x, y, z, c, { rx: PI }); }), .12, i * 1.7); }
  if (t >= 3) for (const x of [-1.85, .65]) { k.box(.4, .2, .4, x, .06, 1.35, st.stone, { bevel: .04 }); k.cyl(.12, .19, 1.3, 6, x, .24, 1.35, st.stone); gold(k, () => k.torus(.2, .04, x, 1.62, 1.35, GOLD, { seg: 8, tube: 4 })); k.part(M.BOB, x, 1.8, 1.35, () => k.glow(1.8, () => { k.cone(.15, .36, 5, x, 1.82, 1.35, cs[0]); k.cone(.15, .2, 5, x, 1.82, 1.35, cs[0], { rx: PI }); }), .05, x); }
  if (t >= 4) { k.at(2.05, 3.25, -.5, 0, () => { k.cyl(.3, .34, .3, 8, 0, -.4, 0, st.stone); A.crystal(k, 0, -.1, 0, 1.0, .24, cs[1], { ry: 0 }); }); }
  if (t >= 5) { const y = 2.7, x = -.75, z = -.95; k.part(M.ORBIT, x, y, z, () => { gold(k, () => k.torus(1.05, .06, x, y, z, GOLD, { seg: 16, tube: 4 })); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283; k.glow(1.7, () => k.cone(.1, .3, 5, x + Math.sin(a) * 1.05, y + .05, z + Math.cos(a) * 1.05, cs[i % 3])); } }, .45); A.crystal(k, x, 2.6, z, 2.1, .4, '#a8f0ff', { ry: 0, glow: 1.5 }); A.banner(k, 1.68, 2.25, .32, 0, .3, .5, st.flag); }
  k.at(t >= 2 ? 2.05 : -.6, 0, t >= 2 ? -.5 : .05, 0, () => era >= 3 && t < 2 ? 0 : eraDetail(k, st, era, t >= 2 ? 1.35 : 1.9, 1.45, 2.6 + (t >= 4 ? .9 : 0)));
};
// ══════════ Verarbeitung ══════════
BM.sawmill = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const y = 2.1, X = -.35, up = t >= 3 ? 1.15 : 0;
  // Offene Sägehalle, hinten geschlossen
  for (const x of [-1.75, -.35, 1.05]) k.box(.17, y, .17, x, 0, .75, st.beam); for (const s of [-1, 1]) k.beam([X + s * 1.32, y - .5, .75], [X + s * .9, y, .75], .1, st.beam);
  A.wall(k, 3, y, .5, X, 0, -1.2, st, { base: .3 }); for (const s of [-1, 1]) k.box(.12, y, .12, X + s * 1.4, 0, -.2, st.beam);
  if (up) { k.box(3.1, .14, 2.5, X, y - .02, -.3, st.beam); A.wall(k, 2.9, up, 2.2, X, y + .12, -.3, st, { base: 0 }); for (const x of [-1, 0, 1]) A.win(k, X + x * .92, y + .4, .84, 0, st, .42, .5); }
  const ry = y + up + (up ? .16 : 0); A.gable(k, 3.1, 1.15 + t * .05, 2.3, X, ry + .04, -.28, st.roof, st.roof2, rdg(st, t));
  // Sägetisch: Stamm entlang x, Blatt dreht vorn
  for (const x of [-1.45, .75]) for (const z of [-.2, .5]) k.box(.12, .62, .12, x, 0, z, WOOD); for (const z of [-.12, .42]) k.box(2.6, .1, .26, X, .62, z, WOOD2); k.cyl(.2, .2, 2.2, 8, -1.55, .92, .15, '#8a5a34', { rz: -HP }); k.cyl(.16, .16, .02, 8, .66, .92, .15, '#e2bd86', { rz: -HP });
  const blade = (x, yy, z, r) => k.part(M.SPIN_Z, x, yy, z, () => k.metal(1, () => { k.cyl(r * .88, r * .88, .04, 12, x, yy, z, '#c9d2dc', { rx: HP }); for (let i = 0; i < 12; i++) { k.push(x, yy, z + .02, 0, 1, 0, i / 12 * 6.283); k.box(.17, .15, .035, 0, r * .84, -.02, '#e6ecf2', { ox: .06, top: [.2, 1] }); k.pop(); } k.cyl(.13, .13, .1, 6, x, yy, z, '#4a4f58', { rx: HP }); }), 5);
  blade(-.2, 1.02, .38, .56); if (t >= 2) blade(.62, .98, .38, .42); k.ball(.3, -.2, .06, .62, '#e6c78e', [1.5, .5, .9], { seg: 7, rings: 4 });
  // Bretterstapel + Stämme
  const planks = (x, z, n, L = 1.5) => { for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) k.box(.22, .07, L, x + (j - 1) * .25, .1 + i * .105, z, (i + j) % 2 ? '#d9b27a' : '#c99c62'); for (const s of [-1, 1]) k.box(.86, .06, .1, x, .04, z + s * L * .32, WOOD); };
  planks(2.35, .85, 4 + t, 1.6); A.logs(k, 1.7, .05, -1.05, 0, 3, 1.5, .15); if (t >= 1) { planks(-1.95, 1.4, 2, .9); A.lampPost(k, 1.45, 1.25, st, 1.7); }
  if (t >= 1) { wheel(k, -2.5, 1.08, -.4, HP, .98, .5, st.beam, .55, 8); k.box(.6, .1, 2.6, -2.5, .06, -.4, '#7d776c'); k.box(.46, .05, 2.5, -2.5, .14, -.4, WATER); k.beam([-2.3, 1.08, -.4], [-1.7, 1.08, -.4], .12, IRON); } else { A.crate(k, -2.4, .04, -.6, .55); A.barrel(k, -2.4, .04, .3); }
  if (t >= 2) { A.chimney(k, .55, ry + .3, -.95, 1.3, st, .4); for (const x of [2.72]) for (const z of [-1.7, -.4]) k.box(.1, 1.75, .1, x, 0, z, st.beam); lean(k, 1.75, 1.6, 1.95, 2.1, -1.05, HP, .4, st.roof, st.roof2); }
  if (t >= 4) { k.at(2.2, 0, .1, 0, () => { k.box(.17, 3.9, .17, 0, 0, -.1, st.beam); k.beam([0, 3.8, -.1], [0, 3.8, 1.6], .13, st.beam); k.beam([0, 2.9, -.1], [0, 3.75, .8], .09, st.beam); k.part(M.BOB, 0, 2.2, 1.2, () => { k.rod([0, 3.8, 1.2], [0, 2.3, 1.2], .018, .018, '#5a4632', 4); for (let i = 0; i < 3; i++) k.box(.9, .08, .22, 0, 2.05 + i * .09, 1.2 + (i % 2) * .04, '#d9b27a'); }, .05); }); k.at(X, ry + .32, .72, 0, () => { A.gable(k, .9, .7, .9, 0, .5, -.3, st.roof, st.roof2, { ry: HP, over: .14, rows: 3 }); A.wall(k, .8, .5, .8, 0, 0, -.4, st, { base: 0 }); A.win(k, 0, .1, .04, 0, st, .36, .36); }); }
  if (t >= 5) { gear(k, -1.55, ry + .75, 1.0, 0, .5, '#ffd24a', .5); gear(k, .85, ry + .75, 1.0, 0, .5, '#ffd24a', -.5); A.flag(k, X + 1.2, ry + 1.35, -.28, 1, st.flag); A.flag(k, X - 1.2, ry + 1.35, -.28, 1, st.flag); }
  k.at(X, 0, -1.2, 0, () => era === 4 ? 0 : eraDetail(k, st, era, 3, era >= 8 ? 1.6 : .7, ry + 1.4));
};
BM.windmill = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const Z = -.45, base = t >= 2 ? 1.1 : .35, hub = [2.55, 2.75, 3.35, 3.6, 3.9, 4.2][t], R = 1.86, body = st.kind === 'wattle' || st.kind === 'wood' ? st.wall : st.wall, seg = 8, ro = PI / 8;
  k.cyl(1.22, 1.32, base, seg, 0, 0, Z, st.stone, { ry: ro }); if (t >= 2) for (let i = 0; i < 12; i++) { const a = k.rnd(-1.2, 1.2); k.box(.3, .16, .08, Math.sin(a) * 1.18, k.rnd(.15, .8), Z + Math.cos(a) * 1.18, st.wall2, { ry: a }); }
  const H = hub + .35 - base, rA = 1.1, rB = .74; k.cyl(rB, rA, H, seg, 0, base, Z, body, { ry: ro }); for (let i = 0; i < seg; i++) { const a = i / seg * 6.283 + ro; k.beam([Math.sin(a) * rA, base, Z + Math.cos(a) * rA], [Math.sin(a) * rB, base + H, Z + Math.cos(a) * rB], .11, st.beam); }
  for (const f of t >= 2 ? [.02, .5] : [.42]) { const r = rA + (rB - rA) * f + .05; k.cyl(r, r, .12, seg, 0, base + H * f, Z, st.beam, { ry: ro, open: true }); }
  if (t >= 2) { k.cyl(1.52, 1.5, .1, seg, 0, base, Z, WOOD2, { ry: ro }); for (let i = 0; i < seg; i++) { const a = i / seg * 6.283 + ro, b = (i + 1) / seg * 6.283 + ro, p = (q, y) => [Math.sin(q) * 1.45, y, Z + Math.cos(q) * 1.45]; k.beam(p(a, base), p(a, base + .5), .07, st.beam); k.beam(p(a, base + .46), p(b, base + .46), .06, st.beam); k.beam(p(a, base - .02), [Math.sin(a) * 1.2, base - .45, Z + Math.cos(a) * 1.2], .07, st.beam); } }
  // Haube
  const top = base + H; if (t >= 4) { k.push(0, top, Z, 0, [.92, .95, .92]); k.ball(1, 0, 0, 0, t >= 5 ? '#ffd24a' : st.roof, [1, 1, 1], { dome: true, seg: 10, rings: 4 }); k.pop(); k.cyl(.98, .98, .14, 10, 0, top - .06, Z, st.trim); k.metal(.8, () => { k.cyl(.02, .04, .5, 5, 0, top + .9, Z, GOLD); k.ball(.1, 0, top + 1.42, Z, GOLD, [1, 1, 1], S1); }); } else A.spire(k, .92, 1.15, 0, top, Z, st.roof, st.roof2, { rows: 3, ry: ro });
  // Flügel
  const hz = 1.12; k.cyl(.12, .14, hz - Z + .1, 7, 0, hub, Z, st.beam, { rx: HP }); const c1 = t >= 4 ? st.flag : '#f4ecd8';
  k.part(M.SPIN_Z, 0, hub, hz, () => { gold(k, () => k.ball(.17, 0, hub, hz + .08, t >= 3 ? GOLD : IRON, [1, 1, .8], { seg: 7, rings: 4 })); for (let i = 0; i < 4; i++) { k.push(0, hub, hz, 0, 1, 0, i * HP); k.box(.09, R, .07, 0, 0, 0, st.beam); for (let j = 0; j < 5; j++) k.box(.5, .04, .04, .2, .42 + j * .34, 0, st.beam); k.box(.04, 1.42, .04, .44, .4, 0, st.beam); for (let j = 0; j < 4; j++) k.sheet([[.05, .44 + j * .34, .05], [.43, .44 + j * .34, .09], [.43, .74 + j * .34, .09], [.05, .74 + j * .34, .05]], j % 2 && t >= 2 ? c1 : '#f4ecd8'); k.pop(); } }, .7);
  const fz = Z + (t >= 2 ? 1.22 : 1.16); A.door(k, 0, 0, fz, 0, st, .62, t >= 2 ? .8 : .95, { step: t < 2 }); A.win(k, 0, hub - (t >= 2 ? 1.25 : .95), Z + (t >= 2 ? 1 : .93), 0, st, .34, .42); for (const s of [-1, 1]) A.win(k, s * 1.0, base + H * .3, Z, s * HP, st, .34, .42);
  A.sack(k, -1.3, .05, 1.25, 1); A.sack(k, -.95, .05, 1.45, .85); A.sack(k, -1.15, .4, 1.32, .8); if (t >= 1) { k.at(1.35, .08, 1.3, 0, () => { k.cyl(.36, .36, .16, 10, 0, 0, 0, '#aaa59a'); k.cyl(.08, .08, .02, 6, 0, .16, 0, DARK); }); A.lampPost(k, 1.7, .6, st, 1.5); }
  if (t >= 3) { hut(k, 1.18, -1.1, 0, 1.1, 1.2, 1.2, st, t, { door: false, win: 0, cross: true, rh: .7 }); hut(k, -1.18, -1.1, 0, 1.1, 1.2, 1.2, st, t, { door: false, win: 0, cross: true, rh: .7 }); }
  if (t >= 5) { for (const s of [-1, 1]) { A.flag(k, s * 1.55, 0, 1.6, 2.1, st.flag, { w: s > 0 ? .4 : .7, fh: .4 }); } A.banner(k, 0, base + H * .52, Z + 1.0, 0, .4, .5, st.flag); }
  k.at(0, 0, Z, 0, () => eraDetail(k, st, era, 2.3, 2, top + 1.5));
};
function loaf(k, x, y, z, s, ry = 0, c = '#d08a3e') { k.at(x, y, z, ry, () => { k.ball(.16, 0, .08, 0, c, [1.7, .8, 1], { seg: 7, rings: 4 }); for (const i of [-1, 0, 1]) k.box(.03, .03, .2, i * .12, .18, 0, '#f2d59c', { ry: .4 }); }, s); }
/** Brezel in der XY-Ebene */
function pretzel(k, x, y, z, s, col) { const P = [[.42, -.46, .1], [.25, -.18, .1], [0, .15, .07], [-.2, .48, 0], [-.48, .58, 0], [-.72, .3, 0], [-.7, -.12, 0], [-.4, -.5, 0], [0, -.62, 0], [.4, -.5, 0], [.7, -.12, 0], [.72, .3, 0], [.48, .58, 0], [.2, .48, 0], [0, .15, -.05], [-.25, -.18, .04], [-.42, -.46, .1]].map(p => p.map(v => v * s)); k.at(x, y, z, 0, () => { for (let i = 0; i < 16; i++) k.rod(P[i], P[i + 1], .13 * s, .13 * s, col, 6); }); }
BM.bakery = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const X = -.5, Z = -.55, w = 2.35, d = 2.1, h = 1.5, up = t >= 2 ? 1.15 : 0;
  A.wall(k, w, h, d, X, 0, Z, st); if (up) A.wall(k, w + .24, up, d + .2, X, h, Z, st, { base: 0, color: st.wall2 }); const y = h + up + .06, W = w + (up ? .24 : 0), D = d + (up ? .2 : 0);
  A.gable(k, D, 1.45, W, X, y, Z, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .22, gableCol: st.wall })); A.door(k, X - .6, 0, Z + d / 2 + .07, 0, st, .62, 1.02);
  // Schaufenster mit Auslage + Markise
  k.at(X + .5, 0, Z + d / 2, 0, () => { A.win(k, 0, .62, .04, 0, st, .95, .55, {}); k.box(1.15, .07, .42, 0, .5, .26, WOOD2); for (let i = 0; i < 4; i++) loaf(k, -.4 + i * .27, .57, .28, .62, 1.3, ['#d08a3e', '#c07a34', '#e0a050', '#b86f2e'][i]); const c = era % 2 ? '#e8574a' : '#f0a03c'; for (let i = 0; i < 5; i++) k.box(.25, .05, .62, -.5 + i * .25, 1.24, .28, i % 2 ? '#fff6e4' : c, { rx: .42 }); });
  // Kuppelofen rechts
  k.at(1.22, 0, -.35, 0, () => { const c = st.kind === 'wattle' ? '#c08a5c' : '#b5654a'; k.cyl(.66, .7, .5, 10, 0, 0, 0, st.stone); k.push(0, .5, 0, 0, [.64, .8, .64]); k.ball(1, 0, 0, 0, c, [1, 1, 1], { dome: true, seg: 10, rings: 4 }); k.pop(); k.torus(.6, .05, 0, .52, 0, st.wall2, { seg: 10, tube: 4 }); k.box(.62, .55, .2, 0, .48, .56, st.stone, { top: [.85, 1] }); k.part(M.PULSE, 0, 0, 0, () => k.glow(2, () => k.box(.38, .32, .05, 0, .55, .66, '#ff8a2a', { top: [.75, 1] }))); k.box(.72, .08, .4, 0, .42, .7, st.stone); k.cyl(.15, .2, 1.4 + t * .3, 7, 0, 1.15, -.15, st.stone); k.cyl(.22, .22, .12, 7, 0, 2.5 + t * .3, -.15, st.stone); k.anchor('smoke', 0, 2.75 + t * .3, -.15, 1.2); k.anchor('light', 0, .8, .9, .8); });
  A.sack(k, .75, .05, 1.35, .95, '#efe6d2'); A.sack(k, 1.15, .05, 1.5, .8, '#efe6d2'); k.push(1.72, 0, .75, -.2, 1, -.2, .1); k.rod([0, 0, 0], [0, 1.3, 0], .025, .025, WOOD2, 4); k.box(.24, .34, .04, 0, 1.25, 0, WOOD2); k.pop();
  // Brezelzeichen (Wahrzeichen)
  const ps = .55 + t * .09; if (t === 0) { k.beam([X, y + 1.05, Z + 1.0], [X, y + 1.05, Z + 1.5], .06, st.beam); pretzel(k, X, y + .62, Z + 1.42, .5, '#c98238'); } else { k.metal(t >= 5 ? .9 : .15, () => pretzel(k, X, y + .5, Z + D / 2 + .34, ps, t >= 5 ? '#ffd24a' : '#c98238')); A.lampPost(k, -1.75, 1.1, st, 1.6); k.at(-.35, .08, 1.62, 0, () => { k.box(.8, .34, .36, 0, 0, 0, WOOD); for (let i = 0; i < 3; i++) loaf(k, -.24 + i * .24, .34, 0, .75, 1.4); }); }
  if (up) for (const s of [-1, 1]) A.win(k, X + s * .62, h + .32, Z + D / 2 + .04, 0, st, .42, .5, { box: true });
  if (t >= 3) { k.at(1.22, 0, -1.4, 0, () => { A.roundTower(k, .46, 3.4 + (t - 3) * .4, 0, 0, st, { color: st.wall }); A.spire(k, .58, 1.2, 0, 3.4 + (t - 3) * .4, 0, st.roof, t >= 5 ? GOLD : st.roof2, { rows: 3 }); A.win(k, 0, 2.6 + (t - 3) * .4, .46, 0, st, .24, .42, { cross: false }); }); }
  if (t >= 4) { for (const s of [-1, 1]) k.at(X + s * W * .33, y + .42, Z, s * HP, () => { A.wall(k, .7, .5, .6, 0, 0, .12, st, { base: 0 }); A.gable(k, .7, .42, .7, 0, .5, .1, st.roof, st.roof2, { ry: HP, over: .1, rows: 2 }); A.win(k, 0, .1, .46, 0, st, .3, .3); }); k.at(1.45, .1, 1.05, 0, () => { k.cyl(.32, .32, .05, 8, 0, .5, 0, WOOD2); k.cyl(.05, .1, .5, 6, 0, 0, 0, WOOD); loaf(k, 0, .55, 0, .9, .5); }); }
  if (t >= 5) { A.flag(k, X, y + 1.35, Z - .6, .95, st.flag); bunting(k, [X - 1.2, y - .1, Z + D / 2 + .3], [X + 1.2, y - .1, Z + D / 2 + .3], ['#e8574a', '#ffd24a', '#fff6e4', '#4fae8a'], 8); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era, w - .1, d, y + 1.5));
};
BM.smelter = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const B = st.kind === 'wattle' ? '#a9714a' : st.kind === 'marble' ? '#e2d2b0' : st.kind === 'void' ? '#4f4780' : st.kind === 'magic' ? '#8f86c4' : '#a8573f', HOT = era === 9 ? '#8ff0ff' : era === 6 ? '#c07aff' : '#ff7a1e';
  const kiln = (x, z, r, h, m = true) => { k.lathe([[r * 1.08, 0], [r * 1.05, h * .12], [r, h * .14], [r * .86, h * .45], [r * .46, h * .78], [r * .4, h]], 10, x, 0, z, [st.stone, st.stone, B, B, B]); for (const [f, q] of [[.3, .95], [.52, .8], [.97, .43]]) k.metal(.7, () => k.cyl(r * q + .03, r * q + .05, .09, 10, x, h * f, z, t >= 5 ? GOLD : IRON, { open: false })); for (let i = 0; i < 12; i++) { const a = k.rnd(-1.6, 1.6), f = k.rnd(.16, .42), q = r * (1.0 - .32 * (f - .14)) + .0; k.box(.2, .1, .06, x + Math.sin(a) * q, h * f, z + Math.cos(a) * q, st.wall2, { ry: a }); } k.anchor('smoke', x, h + .15, z, 1.5); k.glow(1.9, () => k.cyl(r * .3, r * .3, .04, 8, x, h, z, HOT));
    if (m) { k.box(.78, .82, .3, x, 0, z + r * .96, st.stone, { top: [.86, 1] }); k.part(M.PULSE, 0, 0, 0, () => k.glow(2.3, () => k.box(.46, .5, .05, x, .12, z + r * .96 + .14, HOT, { top: [.7, 1] })), 1, x); k.anchor('light', x, .6, z + r + .4, 1.2); k.anchor('fire', x, .45, z + r + .2, .7); } };
  const h1 = 2.9 + t * .22; kiln(-.6, -.55, 1.12, h1);
  // Gussrinne mit glühendem Metall
  const zf = .85; k.box(.34, .16, .95, -.6, .05, zf + .3, st.stone); k.part(M.PULSE, 0, 0, 0, () => k.glow(2.2, () => { k.box(.18, .04, .92, -.6, .19, zf + .3, HOT); for (let i = 0; i < 2; i++) k.box(.3, .04, .16, -.95 + i * .7, .17, 1.58, HOT); })); k.box(1.25, .13, .34, -.6, .04, 1.58, st.stone);
  if (t < 2) { for (const a of [-1, 1]) k.box(.1, 1.35, .1, 1.75, 0, -.6 + a * .65, st.beam); for (const a of [-1, 1]) k.box(.1, 1.75, .1, .75, 0, -.6 + a * .65, st.beam); lean(k, 1.6, 1.3, 1.25, 1.95, -.6, HP, .42, st.roof, st.roof2); heap(k, 1.25, -.75, .45, .5, '#26242b', 3, { metal: .4 }); }
  heap(k, 1.3, 1.1, .42, .45, '#b8603a', 4, { y: .04 }); ingots(k, .45, .1, 1.3, .15, '#aab6c4', 3); 
  if (t >= 1) { A.lampPost(k, -1.75, 1.15, st, 1.6); k.push(1.75, .1, 1.6, .5, 1, -.3); k.rod([0, 0, 0], [0, .9, 0], .025, .025, WOOD2, 4); k.pop(); k.at(.62, .1, .25, -HP, () => { k.part(M.HAMMER, 0, .35, -.35, () => k.box(.4, .1, .7, 0, .42, 0, '#8a4a34', { top: [.8, .95] }), .8); k.box(.42, .28, .74, 0, 0, 0, WOOD); k.cyl(.05, .05, .3, 5, 0, .16, .34, IRON, { rx: HP }); }); }
  if (t >= 2) { kiln(1.12, -.95, .72, 2.4 + t * .24, false); k.part(M.PULSE, 0, 0, 0, () => k.glow(2, () => k.box(.28, .3, .05, 1.12, .25, -.18, HOT, { top: [.7, 1] }))); }
  if (t >= 3) { const y = h1 * .62; k.box(2.2, .1, .5, .3, y, .05, WOOD2); for (const x of [-.7, 1.3]) k.box(.1, y, .1, x, 0, .24, st.beam); k.box(2.2, .06, .05, .3, y + .4, .28, IRON); for (let i = 0; i < 4; i++) k.box(.05, .4, .05, -.7 + i * .68, y + .06, .28, IRON); lean(k, 1.5, .8, 1.05, 1.62, .25, 0, .22, st.roof, st.roof2, 2); }
  if (t >= 4) { k.box(.15, 3.2, .15, 1.72, 0, .45, st.beam); k.beam([1.72, 3.1, .45], [.15, 3.1, 1.0], .13, IRON); k.part(M.BOB, .5, 2, .95, () => { k.metal(.7, () => { k.rod([.5, 3.1, .9], [.5, 2.55, .9], .02, .02, IRON, 4); k.cyl(.3, .2, .42, 8, .5, 2.05, .9, '#4a4f58'); k.torus(.3, .03, .5, 2.47, .9, IRON, { seg: 8, tube: 3 }); }); k.glow(2.2, () => k.cyl(.26, .26, .03, 8, .5, 2.46, .9, HOT)); }, .05); k.at(-1.55, 0, -1.6, 0, () => { k.cyl(.17, .24, h1 * 1.12, 8, 0, 0, 0, B); k.metal(.7, () => k.cyl(.26, .26, .12, 8, 0, h1 * 1.1, 0, IRON)); k.anchor('smoke', 0, h1 * 1.17, 0, 1); }); }
  if (t >= 5) { ingots(k, 1.05, .1, 1.62, .1, '#ffd24a', 3); k.metal(.9, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.cone(.08, .4, 4, -.6 + Math.sin(a) * .5, h1 - .02, -.55 + Math.cos(a) * .5, GOLD); } }); A.banner(k, -.6, h1 * .47, .38, 0, .5, .55, st.flag); A.flag(k, 1.72, 3.2, .45, 1, st.flag, { w: .35 }); }
  k.at(-.6, 0, -.55, 0, () => eraDetail(k, st, era, era >= 8 ? 2.4 : 2.1, era >= 8 ? 2.4 : 1.7, h1 + .2));
};
function sword(k, x, y, z, s, ry, rz, c1 = '#dfe6ee', c2 = GOLD) { k.push(x, y, z, ry, s, 0, rz); k.metal(1, () => { k.box(.2, 1.3, .06, 0, .3, 0, c1); k.cone(.13, .24, 4, 0, 1.6, 0, c1, { ry: 0 }); k.box(.62, .11, .13, 0, .22, 0, c2); k.ball(.09, 0, -.1, 0, c2, [1, 1, 1], S1); }); k.cyl(.05, .05, .3, 6, 0, -.06, 0, '#6a3b24'); k.pop(); }
BM.smithy = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const X = -.55, Z = -.65, up = t >= 2 ? 1.2 : 0, h = 1.75;
  // Hinterhaus + offene Esse unter Vordach
  A.wall(k, 2.5, h, 1.7, X, 0, Z - .25, st); if (up) { A.wall(k, 2.6, up, 1.9, X, h, Z - .15, st, { base: 0, color: st.wall2 }); for (const s of [-1, 1]) A.win(k, X + s * .7, h + .32, Z + .84, 0, st, .44, .52); }
  const y = h + up + .06; A.gable(k, 2.55, 1.15, up ? 1.9 : 1.75, X, y, Z - .2, st.roof, st.roof2, rdg(st, t, { over: .2 })); for (const s of [-1, 1]) k.box(.13, 1.42, .13, X + s * 1.15, 0, 1.15, st.beam); lean(k, 2.75, 1.45, X, 1.78, .5, 0, .34, st.roof, st.roof2);
  k.at(X - .62, 0, .22, 0, () => { k.box(.95, .62, .7, 0, 0, 0, st.stone, { bevel: .04 }); k.box(.8, .72, .3, 0, .6, -.2, st.stone, { top: [.6, .8] }); k.part(M.PULSE, 0, 0, 0, () => k.glow(2.4, () => { k.blob(.24, 0, .62, .1, '#ff6a1e', [1.3, .5, .9], .2); })); k.part(M.FLAME, 0, .66, .08, () => k.glow(3, () => k.cone(.13, .36, 5, 0, .66, .08, '#ffab3a'))); k.anchor('fire', 0, .85, .1, .9); });
  A.door(k, X + .62, 0, Z + .65, 0, st, .6, 1.05, { step: false }); 
  // Amboss mit Schmiedehammer
  k.at(.32, 0, .9, 0, () => { k.cyl(.26, .3, .42, 8, 0, 0, 0, '#7a5232'); k.metal(.85, () => { k.box(.3, .14, .26, 0, .42, 0, '#4d5560', { top: [.7, .8] }); k.box(.62, .17, .28, 0, .56, 0, '#6d7784'); k.cone(.11, .34, 5, .31, .66, 0, '#6d7784', { rz: -HP }); }); k.glow(2.1, () => k.box(.36, .05, .09, -.05, .74, 0, '#ff7a2a')); k.part(M.HAMMER, -.05, .86, -.8, () => { k.rod([-.05, .92, -.85], [-.05, .92, .12], .035, .03, WOOD2, 5); k.metal(.8, () => k.box(.2, .3, .2, -.05, .79, .05, '#3f464f')); }, 1.4); });
  // Schornstein, Waffenständer, Löschfass
  const cy = X - .8; k.box(.72, 2.6 + up, .6, cy, 0, -1.55, st.kind === 'brick' ? st.wall2 : st.stone, { top: [.8, .85] }); A.chimney(k, cy, 2.5 + up, -1.55, .95, st, .54); A.barrel(k, -1.7, .05, 1.35, .85); k.cyl(.17, .17, .02, 8, -1.7, .53, 1.35, WATER);
  k.at(1.35, 0, .15, -.35, () => { for (const s of [-1, 1]) k.box(.09, 1.05, .09, s * .5, 0, 0, WOOD); k.box(1.1, .08, .08, 0, .9, 0, WOOD); k.box(1.1, .08, .14, 0, .18, .03, WOOD); for (let i = 0; i < 3; i++) sword(k, -.32 + i * .32, .95, .1, .48, 0, PI + .1, '#dfe6ee', i % 2 ? '#b87a3a' : GOLD); });
  if (t === 0) heap(k, 1.35, -.95, .42, .45, '#26242b', 3, { metal: .4 }); else { A.lampPost(k, 1.6, 1.25, st, 1.6); k.at(1.32, .08, -1.05, 0, () => { k.metal(.6, () => { k.cyl(.12, .12, 1.1, 6, -.3, .1, .3, '#8b95a1', { rz: -HP }); k.cyl(.12, .12, 1.1, 6, -.3, .1, .05, '#7d8793', { rz: -HP }); k.cyl(.12, .12, 1.1, 6, -.3, .32, .17, '#8b95a1', { rz: -HP }); }); }); }
  // Schild mit gekreuzten Schwertern
  k.at(X + .1, t >= 2 ? h + .12 + up * .9 : 1.98, Z + (up ? 1.12 : .98), 0, () => { const s = .5 + t * .07; if (t >= 3) k.push(0, .75, -.18, 0, 1.15); k.sheet([[-.4 * s, .5 * s, .02], [-.4 * s, 0, .02], [0, -.52 * s, .02], [.4 * s, 0, .02], [.4 * s, .5 * s, .02]], st.flag); k.sheet([[-.48 * s, .58 * s, 0], [-.48 * s, -.02, 0], [0, -.64 * s, 0], [.48 * s, -.02, 0], [.48 * s, .58 * s, 0]], GOLD); for (const q of [-1, 1]) sword(k, q * .42 * s, -.6 * s, .06 + q * .02, .75 * s, 0, q * .72); if (t >= 3) k.pop(); });
  if (t >= 3) { k.at(1.35, 0, -1.05, 0, () => { sqTower(k, 1.1, 3.4 + (t - 3) * .45, 0, 0, st, 0, st.wall); A.hip(k, 1.1, 1.15, 1.1, 0, 3.4 + (t - 3) * .45, 0, st.roof, t >= 5 ? GOLD : st.roof2, { over: .16 }); A.win(k, 0, 2.3, .57, 0, st, .34, .55, { arch: true }); A.win(k, 0, 1.1, .57, 0, st, .34, .5); }); }
  if (t >= 4) { gear(k, 1.93, 1.4, -.95, HP, .4, '#b08a4a', .6); k.cyl(.17, .2, 1.8 + up, 7, cy + .75, 1.8, -1.6, st.stone); k.cyl(.24, .24, .12, 7, cy + .75, 3.6 + up, -1.6, IRON); k.anchor('smoke', cy + .75, 3.9 + up, -1.6, 1); for (const s of [-1, 1]) A.banner(k, X + s * 1.18, h + 1.05, Z + .84, 0, .28, .6, st.flag); }
  if (t >= 5) { k.part(M.BOB, X, y + 1.5, Z - .2, () => sword(k, X, y + 3.25, Z - .2, 1.1, 0, PI, '#ffe9a8', '#ffb52e'), .05); k.metal(.9, () => { k.box(1.0, .22, .4, X, y + 1.18, Z - .2, GOLD, { top: [.8, .7] }); }); }
  k.at(X, 0, Z - .25, 0, () => eraDetail(k, st, era === 3 ? -1 : era, 2.45, 1.7, y + (era >= 8 && t >= 5 ? 2.6 : 1.2)));
};
BM.workshop = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const h = 1.55 + (t >= 3 ? .35 : 0), n = t >= 2 ? 3 : 2, tw = 1.15, w = n * tw, X = -2.6 + w / 2, Z = -.65, d = 2.2, th = .95 + t * .04;
  A.wall(k, w, h, d, X, 0, Z, st);
  for (let i = 0; i < n; i++) { const x0 = X - w / 2 + i * tw; k.extrude([[0, 0], [tw - .02, 0], [0, th]], d, x0, h, Z, st.wall2); k.extrude([[tw + .02, 0], [tw + .02, .12], [-.14, th + .2], [-.14, th + .05]], d + .3, x0, h, Z, i % 2 ? st.roof : st.roof2); k.glow(.95, () => k.box(.05, th * .68, d - .4, x0 - .03, h + .1, Z, st.glass)); for (const q of [-.5, 0, .5]) k.box(.07, th * .7, .06, x0 - .04, h + .1, Z + q, st.beam); if (t >= 3) k.box(.16, .12, d + .34, x0 - .1, h + th + .1, Z, t >= 5 ? GOLD : st.trim); } // Sheddach
  k.at(X - w / 2 + .78, 0, Z + d / 2 + .07, 0, () => { k.box(1.2, 1.32, .1, 0, 0, 0, st.beam); for (const s of [-1, 1]) { k.box(.52, 1.2, .07, s * .28, 0, .06, st.door); k.metal(.7, () => k.box(.5, .07, .04, s * .28, .3, .11, IRON)); k.metal(.7, () => k.box(.5, .07, .04, s * .28, .95, .11, IRON)); } });
  A.win(k, X + w / 2 - .5, .62, Z + d / 2 + .04, 0, st, .55, .52); if (n > 2) A.win(k, X + .25, .62, Z + d / 2 + .04, 0, st, .55, .52);
  gear(k, X - w / 2 + .5, h + .38, Z + d / 2 + .24, 0, .36, t >= 5 ? '#ffd24a' : '#b08a4a', .7); gear(k, X - w / 2 + 1.03, h + .26, Z + d / 2 + .24, 0, .24, '#8b95a1', -1.05);
  // Möbel + Werkbank
  k.at(-1.9, .06, 1.35, .2, () => { k.box(.42, .06, .42, 0, .38, 0, '#c99c62'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.06, b < 0 ? .95 : .38, .06, a * .17, 0, b * .17, WOOD); for (const y of [.62, .82]) k.box(.38, .09, .04, 0, y, -.17, '#c99c62'); });
  k.at(-.95, .06, 1.4, 0, () => { k.box(1.05, .08, .5, 0, .55, 0, '#c99c62'); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(.08, .55, .08, a * .44, 0, b * .18, WOOD); k.metal(.8, () => k.box(.42, .1, .03, .1, .63, 0, '#c9d2dc', { rz: .1 })); k.box(.1, .1, .16, -.3, .63, .05, '#b5483a'); });
  // Katapult im Bau
  k.at(1.95, .06, t >= 4 ? 1.0 : .55, 0, () => { const s = t >= 2 ? 1 : .88; k.push(0, 0, 0, 0, s); for (const q of [-1, 1]) { k.box(.13, .16, 2.0, q * .42, .3, 0, WOOD2); k.beam([q * .42, .4, -.35], [q * .42, 1.25, .1], .12, WOOD); k.beam([q * .42, .4, .55], [q * .42, 1.25, .1], .12, WOOD); for (const z of [-.7, .7]) { k.cyl(.3, .3, .1, 9, q * .52 - .05, .3, z, WOOD, { rz: -HP }); k.metal(.7, () => k.cyl(.1, .1, .16, 6, q * .52 - .08, .3, z, IRON, { rz: -HP })); } } k.box(.98, .13, .13, 0, 1.22, .1, WOOD2); for (const z of [-.8, .8]) k.box(.84, .13, .13, 0, .34, z, WOOD2); k.part(M.HAMMER, 0, .5, .45, () => { k.beam([0, .5, .45], [0, 1.0, -.95], .13, '#a97a4a'); k.cyl(.24, .12, .14, 7, 0, 1.0, -.95, WOOD); k.blob(.16, 0, 1.18, -.95, '#8f8a80', [1, 1, 1], .2, S1); }, -.0); k.pop(); });
  if (t >= 1) { A.lampPost(k, .75, 1.35, st, 1.7); A.crate(k, 1.15, .06, -1.35, .55, undefined, .2); A.crate(k, 1.18, .61, -1.35, .4, undefined, .5); if (t < 2) A.logs(k, 2.3, .05, -1.35, HP, 2, 1.2, .13); } else { A.logs(k, 1.6, .05, -1.35, HP, 3, 1.4, .13); }
  if (t >= 2) { A.chimney(k, X - w / 2 + .45, h + .5, Z - .7, 1.45, st, .42); }
  if (t >= 3) { k.at(2.15, 0, -1.2, 0, () => { sqTower(k, 1.2, 3.0 + (t - 3) * .4, 0, 0, st, 0, st.wall); A.hip(k, 1.2, 1.1, 1.2, 0, 3.0 + (t - 3) * .4, 0, st.roof, t >= 5 ? GOLD : st.roof2, { over: .16 }); A.win(k, 0, 1.9, .62, 0, st, .4, .55, { arch: true }); A.door(k, 0, 0, .7, 0, st, .55, .95, { step: false }); }); }
  if (t >= 4) { k.beam([2.15, 2.95, -.62], [2.15, 2.95, 1.7], .15, st.beam); k.beam([2.15, 2.2, -.62], [2.15, 2.9, .5], .1, st.beam); k.part(M.BOB, 1.95, 2.4, 1.1, () => { k.rod([2.1, 2.95, 1.1], [2.0, 2.3, 1.1], .018, .018, '#3a3f46', 4); k.metal(.7, () => k.torus(.1, .03, 2.0, 2.2, 1.1, IRON, { rx: HP, seg: 7, tube: 3 })); }, .05); gear(k, 2.8, 1.5, -1.2, HP, .42, '#b08a4a', .5); }
  if (t >= 5) { A.flag(k, 2.15, 4.8, -1.2, .8, st.flag, { w: .75 }); A.flag(k, X - w / 2 + tw * 2, h + th, Z, 1, st.flag); gear(k, X + .45, h + .5, Z + d / 2 + .22, 0, .42, '#ffd24a', -.6); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era === 5 ? -1 : era, w, d, h + th + .3));
};
// ══════════ Königreich ══════════
BM.warehouse = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const big = t >= 2, w = t >= 4 ? 5.1 : big ? 4.4 : 3.5, X = t >= 4 ? 0 : -.6, h = 1.35 + t * .06, d = 2.35, Z = -.6, rh = 1.35 + t * .05;
  A.wall(k, w, h, d, X, 0, Z, st); shell(k, arch(d / 2 + .06, rh, 8), w, X, h - .02, Z, HP, st.roof, { c2: st.roof2, eave: .06, over: .16, gable: st.wall2, ribs: 3 + Math.min(3, t), ribCol: t >= 5 ? GOLD : st.beam }); // Tonnendach
  k.box(w - .1, .3, .62, X, 0, Z + d / 2 + .38, st.stone, { bevel: .04 }); A.stairs(k, X + w / 2 - .55, 0, Z + d / 2 + .68, 0, .8, .28, .35, 2, st.stone);
  const gate = x => k.at(x, .3, Z + d / 2 + .08, 0, () => { k.box(1.2, 1.12, .08, 0, 0, 0, st.beam); for (const s of [-1, 1]) { k.box(.52, 1.02, .07, s * .28, 0, .05, st.door); k.beam([s * .06, .06, .1], [s * .5, .96, .1], .07, st.beam, .03); k.metal(.7, () => k.box(.5, .06, .03, s * .28, .5, .1, IRON)); } });
  // Quergiebel über dem Haupttor mit Lastenaufzug
  const gy = big ? 1.75 : 1.1; gate(X - (big ? .9 : .5)); if (big) gate(X + .9); k.at(X - (big ? .9 : .5), h, Z + d / 2 - .35, 0, () => { k.box(1.35, gy - .55, 1.0, 0, 0, 0, st.wall); for (const s of [-1, 1]) k.box(.14, gy - .55, .1, s * .62, 0, .5, st.beam); A.gable(k, 1.1, .75, 1.35, 0, gy - .53, 0, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .16, rows: 3 })); A.win(k, 0, .12, .52, 0, st, .42, .42); k.beam([0, gy + .02, .3], [0, gy + .02, 1.15], .1, st.beam); k.part(M.BOB, 0, gy - .7, 1.05, () => { k.rod([0, gy, 1.05], [0, gy - .55, 1.05], .018, .018, '#5a4632', 4); A.sack(k, 0, gy - .95, 1.05, .95); }, .06); });
  A.crate(k, X + w / 2 - .5, .3, Z + d / 2 + .36, .44, undefined, .2); A.barrel(k, X - w / 2 + .3, .3, Z + d / 2 + .38, .8);
  // Warenhof
  const gx = t >= 4 ? 2.45 : 2.2; A.crate(k, gx, .05, 1.25, .62, undefined, .15); A.crate(k, gx - .05, .67, 1.25, .45, '#c79a60', .5); A.barrel(k, gx - .75, .05, 1.45, .9); if (t >= 1) { A.barrel(k, gx - .62, .05, .95 + (t >= 4 ? .1 : 0), .9); A.sack(k, -2.55, .08, 1.45); A.sack(k, -2.15, .08, 1.55, .9); A.sack(k, -2.4, .45, 1.5, .85); A.lampPost(k, -.6, 1.3, st, 1.7); k.at(.55, .1, 1.45, HP, () => cart(k, 0, 0, 0, 0, '#d8c39a', { s: 1.05 })); } else A.sack(k, -2.4, .04, 1.4);
  if (t < 4) { for (const z of [-1.55, .1]) k.box(.12, 1.35, .12, 2.75, 0, z, st.beam); if (!big) { lean(k, 2.0, 1.55, 2.05, 1.7, -.7, HP, .35, st.roof, st.roof2); A.logs(k, 2.05, .05, -.8, 0, 3, 1.3, .15); } else { lean(k, 2.0, 1.15, 2.3, 1.62, -.7, HP, .28, st.roof, st.roof2); A.crate(k, 2.2, .06, -1.1, .6); A.crate(k, 2.25, .06, -.35, .55, undefined, .2); } }
  if (t >= 3) { const x = t >= 4 ? 1.95 : 1.15, z = -1.0, H = 4.1 + (t - 3) * .5; sqTower(k, 1.35, H, x, z, st, 0, st.wall); A.hip(k, 1.35, 1.3, 1.35, x, H, z, st.roof, t >= 5 ? GOLD : st.roof2, { over: .2 }); A.win(k, x, H - 1.1, z + .7, 0, st, .42, .6, { arch: true }); k.cyl(.3, .3, .06, 10, x, H - 1.75, z + .68, '#f7efd8', { rx: HP }); k.box(.04, .2, .03, x, H - 1.75, z + .76, DARK); k.box(.16, .04, .03, x + .06, H - 1.77, z + .76, DARK); }
  if (t >= 4) { sqTower(k, 1.2, 3.3, -1.95 - .1, -1.05, st, 0, st.wall); A.hip(k, 1.2, 1.1, 1.2, -2.05, 3.3, -1.05, st.roof, t >= 5 ? GOLD : st.roof2, { over: .2 }); A.win(k, -2.05, 2.5, -.42, 0, st, .36, .5); }
  if (t >= 5) { A.flag(k, 1.95, 6.4, -1, .8, st.flag, { w: .8 }); A.flag(k, -2.05, 4.35, -1.05, .9, st.flag, { w: .8 }); ingots(k, 1.45, .1, 1.5, .2, '#ffd24a', 3); for (const s of [-1, 1]) A.banner(k, s * 1.75, 1.32, Z + d / 2 + .1, 0, .36, .6, st.flag); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era, w, d, h + rh + (t >= 3 ? 1 : .2)));
};
BM.market = (k, st, t, era) => {
  pad(k, 5.9, 5.9, st, t); if (t === 0) k.box(3.4, .06, 3.4, 0, .02, .2, st.stone, { bevel: .03 }); const y = t ? .08 : 0;
  const FR = ['#e8463a', '#ffb02e', '#6cc04a'], FI = ['#8fb8d8', '#b8cfe0'], CL = ['#7a4bff', '#e46b9a', '#3aa6a0'], BR = ['#d08a3e', '#b86f2e'], W = '#fff6e4';
  stall(k, -1.95, t >= 3 ? -.2 : -1.9, t >= 3 ? HP : 0, t >= 3 ? 1.5 : 1.75, '#d8432f', W, FR, y); stall(k, 1.95, t >= 3 ? -.2 : -1.9, t >= 3 ? -HP : 0, t >= 3 ? 1.5 : 1.75, '#2f74c0', W, FI, y);
  k.at(-1.95, y, 1.9, .35, () => { k.push(0, .25, 0, 0, 1, .0); k.box(.85, .3, 1.25, 0, .12, 0, WOOD2, { top: [1.15, 1.05] }); for (let i = 0; i < 8; i++) k.ball(.14, -.27 + (i % 3) * .27, .46, -.42 + Math.floor(i / 3) * .4, i % 2 ? '#e8862e' : '#d8432f', [1, .9, 1], S1); k.pop(); for (const s of [-1, 1]) wheel(k, s * .52, .32, -.1, HP, .32, .05, WOOD, 0); k.beam([-.3, .4, .6], [-.3, .1, 1.05], .06, WOOD); k.beam([.3, .4, .6], [.3, .1, 1.05], .06, WOOD); });
  A.crate(k, 1.2, y, 2.35, .5, undefined, .3); A.barrel(k, .65, y, 2.5, .85); A.sack(k, 2.5, y, 2.5);
  if (t === 0) { A.lampPost(k, 0, -1.4, st, 1.8); k.cyl(.45, .5, .5, 9, 0, .04, .35, st.stone); k.cyl(.36, .36, .03, 9, 0, .53, .35, WATER); for (const s of [-1, 1]) k.box(.09, 1.4, .09, s * .48, 0, .35, st.beam); A.gable(k, 1.1, .45, .85, 0, 1.42, .35, st.roof, st.roof2, { over: .1, rows: 2 }); return void eraMarket(k, st, era, y, 2.7); }
  stall(k, 1.95, t >= 3 ? 1.72 : 1.55, -HP, 1.55, '#e0962a', W, BR, y); A.lampPost(k, -2.6, .75, st, 1.8);
  if (t < 3) { k.at(0, y, -2.05, 0, () => { k.cyl(.12, .16, 2.7 + t * .3, 7, 0, 0, 0, WOOD); for (const [a, q] of [[.1, 2.2], [-.15, 1.85]]) k.box(.95, .24, .06, .1 - a * 3, q, .14, WOOD2, { ry: a }); }); A.flag(k, 0, 2.5 + t * .3, -2.05, 1.1, st.flag); bunting(k, [0, 2.75, -2.05], [-2.6, 1.9, .75], ['#e8574a', '#ffd24a', '#4fae8a', '#5a8ae0'], 7); bunting(k, [0, 2.75, -2.05], [2.6, 1.8, .65], ['#e8574a', '#ffd24a', '#4fae8a', '#5a8ae0'], 7); }
  // Brunnen
  const fr = t >= 2 ? .85 : .55; k.cyl(fr, fr + .08, .42, 10, 0, y, .75, st.stone); k.cyl(fr - .13, fr - .13, .03, 10, 0, y + .4, .75, WATER); k.cyl(.12, .18, t >= 2 ? 1.05 : .8, 7, 0, y, .75, st.stone); if (t >= 2) { k.cyl(.44, .14, .2, 9, 0, y + .95, .75, st.stone); k.cyl(.38, .38, .03, 9, 0, y + 1.13, .75, WATER); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.beam([Math.sin(a) * .42, y + 1.1, .75 + Math.cos(a) * .42], [Math.sin(a) * .56, y + .42, .75 + Math.cos(a) * .56], .05, '#b8e6f6'); } if (t >= 4) statue(k, 0, y + 1.0, .75, .62, t >= 5 ? GOLD : '#b9c2cc', GOLD, st.stone); else k.ball(.14, 0, y + 1.3, .75, st.trim, [1, 1.3, 1], S1); } else k.ball(.16, 0, y + .88, .75, st.trim, [1, 1, 1], S1);
  if (t === 2) { stall(k, -1.95, .0, HP, 1.5, '#3f9a5a', W, CL, y); }
  if (t >= 3) { // Markthalle mit Uhrturm
    const Z = -2.0, w = 4.9, h = 1.5; k.box(w, .1, 1.5, 0, y, Z, st.stone); for (let i = 0; i < 6; i++) { const x = -w / 2 + .2 + i * (w - .4) / 5; column(k, x, y, Z + .6, h, .11, st.kind === 'marble' ? '#ffffff' : st.stone); } A.wall(k, w, h, .5, 0, y, Z - .45, st, { base: .3 }); k.box(w + .1, .16, 1.6, 0, y + h, Z, st.beam); A.gable(k, w, .85 + (t - 3) * .1, 1.5, 0, y + h + .2, Z, st.roof, st.roof2, rdg(st, t, { over: .14, rows: 3 }));
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) A.crate(k, s * (1.35 + i * .7), y + .1, Z + .2, .42, i ? '#c79a60' : undefined, i * .3);
    const H = 3.9 + (t - 3) * .7; sqTower(k, 1.25, H, 0, Z + .05, st, y, st.wall); A.door(k, 0, y, Z + .75, 0, st, .62, 1.05, { arch: true, step: false }); for (const [ry, dx, dz] of [[0, 0, .65], [HP, .65, 0], [-HP, -.65, 0]]) k.at(dx, H - .72, Z + .05 + dz, ry, () => { k.cyl(.42, .42, .06, 12, 0, 0, 0, t >= 5 ? GOLD : st.beam, { rx: HP, open: true }); disc(k, .42, 12, 0, 0, .06, t >= 5 ? GOLD : st.beam); k.glow(.8, () => disc(k, .34, 12, 0, 0, .08, '#fff6dc')); k.box(.045, .26, .03, 0, -.02, .1, DARK); k.box(.2, .045, .03, .08, -.02, .1, DARK); });
    A.win(k, 0, 2.05, Z + .69, 0, st, .36, .6, { arch: true }); A.hip(k, 1.25, 1.5 + (t - 3) * .2, 1.25, 0, H + y, Z + .05, st.roof, t >= 5 ? GOLD : st.roof2, { over: .2 }); A.flag(k, 0, H + 1.4 + (t - 3) * .2, Z + .05, 1.1, st.flag, { w: .9 });
  }
  if (t >= 4) { const c = ['#e8574a', '#ffd24a', '#4fae8a', '#5a8ae0']; for (const s of [-1, 1]) { k.cyl(.05, .07, 2.4, 6, s * 2.7, y, 2.7, WOOD); gold(k, () => k.ball(.09, s * 2.7, 2.5, 2.7, GOLD, [1, 1, 1], S1)); bunting(k, [s * .62, 3.1, -1.4], [s * 2.7, 2.4, 2.7], c, 9); } }
  if (t >= 5) { for (const s of [-1, 1]) { k.at(s * 2.2, 0, -2.0, 0, () => { sqTower(k, .9, 2.9, 0, 0, st, y, st.wall); dome(k, 0, 3.05, 0, .5, .5, '#ffd24a', GOLD); A.win(k, 0, 2.05, .47, 0, st, .28, .45); }); } }
  eraMarket(k, st, era, y, t >= 3 ? 6.3 + (t - 3) : 3.4);
};
function eraMarket(k, st, era, y, h) { if (era < 5) return; if (era >= 8) k.at(0, 0, era === 9 ? .75 : -1.9, 0, () => eraDetail(k, st, era, 1.9, 1.9, era === 9 ? 2.6 : h)); else k.at(0, y, -2.0, 0, () => eraDetail(k, st, era, 1.7, 1.3, 2.6)); }
BM.bank = (k, st, t, era) => {
  pad(k, 3.9, 3.9, st, t); const mc = st.kind === 'void' ? '#6d66ac' : st.kind === 'magic' ? '#dcdcf4' : st.kind === 'scale' ? '#8f7f76' : era >= 3 ? '#efe7d4' : st.stone, w = 2.9 + (t >= 2 ? .3 : 0), h = 1.65 + (t >= 2 ? .35 : 0), Z = -.45, d = 2.1, n = t >= 2 ? 6 : 4, zf = Z + d / 2 + .55;
  k.box(w + .5, .22, d + 1.35, 0, 0, Z + .25, st.stone, { bevel: .04 }); k.box(w + .3, .2, d + 1.05, 0, .2, Z + .2, mc, { bevel: .03 }); A.stairs(k, 0, 0, zf + .3, 0, 1.4, .34, .5, 3, mc);
  k.push(0, .38, 0); A.wall(k, w - .1, h, d, 0, 0, Z, st, { base: .3 }); for (let i = 0; i < n; i++) { const x = -(w - .36) / 2 + i * (w - .36) / (n - 1); if (n === 6 || i !== 9) column(k, x, 0, zf, h, .125, mc, t >= 3 ? GOLD : mc); }
  k.box(w + .16, .24, d + .95, 0, h, Z + .3, mc, { bevel: .03 }); k.box(w + .02, .08, d + .82, 0, h + .23, Z + .3, t >= 3 ? GOLD : st.trim);
  const ph = .85, ty = h + .3; A.gable(k, d + .75, ph, w - .1, 0, ty + .06, Z + .3, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .12, rows: 4, gableCol: mc })); k.at(0, ty + .32, Z + .3 + (d + .75) / 2 + .02, 0, () => gold(k, () => { k.cyl(.27, .27, .08, 12, 0, 0, 0, GOLD, { rx: HP }); k.box(.07, .26, .03, 0, -.13, .085, '#a87a1e'); k.box(.2, .06, .03, 0, .06, .085, '#a87a1e'); k.box(.2, .06, .03, 0, -.12, .085, '#a87a1e'); }));
  k.at(0, 0, Z + d / 2 + .06, 0, () => { k.box(1.0, 1.28, .1, 0, 0, 0, st.beam); k.metal(.8, () => { k.box(.82, 1.16, .08, 0, 0, .05, '#7d8793'); k.torus(.2, .035, 0, .6, .15, GOLD, { rx: HP, seg: 9, tube: 4 }); for (let i = 0; i < 3; i++) { const a = i / 3 * PI; k.beam([-Math.cos(a) * .2, .6 - Math.sin(a) * .2, .15], [Math.cos(a) * .2, .6 + Math.sin(a) * .2, .15], .035, GOLD); } }); }); for (const s of [-1, 1]) { A.win(k, s * 1.02, .5, Z + d / 2 + .04, 0, st, .36, .68, {}); A.win(k, s * (w / 2 - .01), .5, Z, s * HP, st, .4, .7); }
  k.pop();
  const coins = (x, y, z, m) => k.metal(.9, () => { for (let i = 0; i < m; i++) k.cyl(.13, .13, .045, 8, x + k.rnd(-.015, .015), y + i * .05, z, i % 2 ? '#ffd24a' : '#e8b030'); });
  if (t === 0) { coins(1.5, .42, .98, 4); A.crate(k, -1.6, .04, 1.55, .4); } else for (const s of [-1, 1]) A.lampPost(k, s * 1.72, 1.5, st, 1.5);
  if (t >= 1) { coins(.95, .1, 1.72, 5); coins(1.22, .1, 1.62, 3); coins(-1.1, .1, 1.7, 4); }
  if (t >= 2 && t < 4) for (const s of [-1, 1]) A.banner(k, s * .52, h + .3, zf + .16, 0, .3, .8, st.flag);
  if (t >= 3) { const y = h + 1.05, r = .72 + (t - 3) * .08; k.cyl(r + .06, r + .12, .75, 10, 0, y - .1, Z - .1, mc); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; A.win(k, Math.sin(a) * (r + .05), y + .22, Z - .1 + Math.cos(a) * (r + .05), a, st, .22, .32, { cross: false, sill: mc }); } dome(k, 0, y + .7, Z - .1, r + .05, .75 + (t - 3) * .1, t >= 5 ? '#ffd24a' : st.roof, t >= 4 ? GOLD : mc, t >= 4 ? 5 : 0); }
  if (t >= 4) for (const s of [-1, 1]) { k.at(s * 1.55, 0, -1.55, 0, () => { sqTower(k, .72, 3.2 + (t - 4) * .5, 0, 0, st, 0, mc); if (t >= 5) dome(k, 0, 3.8, 0, .42, .45, '#ffd24a', GOLD); else A.hip(k, .72, .8, .72, 0, 3.2, 0, st.roof, st.roof2, { over: .12, rows: 3 }); }); }
  if (t >= 5) { for (const s of [-1, 1]) statue(k, s * 1.2, .08, 1.55, .55, GOLD); k.at(0, h + 2.95, Z - .1, 0, () => k.part(M.SPIN_Y, 0, 0, 0, () => k.metal(.95, () => { k.cyl(.46, .46, .1, 14, 0, .55, -.05, '#ffd24a', { rx: HP }); k.cyl(.34, .34, .14, 12, 0, .55, -.07, '#ffe99a', { rx: HP }); k.box(.1, .4, .18, 0, .35, 0, '#c8901e'); }), .8)); }
  k.at(0, 0, Z, 0, () => eraDetail(k, st, era, era === 5 ? w - .1 : w, era === 4 || era === 0 ? 2.6 : d, h + (t >= 3 ? 3 : 1.7) + (t >= 5 && era >= 8 ? 1.2 : 0)));
};
BM.hospital = (k, st, t, era) => {
  pad(k, 5.9, 3.9, st, t); const s2 = era >= 1 && era <= 5 ? { ...st, wall: '#f6f1e6', wall2: st.kind === 'wood' ? '#e6dfcf' : st.wall2 } : st, TE = '#2fae7a', h = 1.55, up = t >= 2 ? 1.2 : 0, w = t >= 3 ? 2.6 : 3.4, X = t >= 3 ? 0 : -.55, Z = -.6, d = 2.1;
  A.wall(k, w, h, d, X, 0, Z, s2); if (up) A.wall(k, w, up, d, X, h, Z, s2, { base: 0 }); const y = h + up + .06; A.gable(k, w, 1.2, d, X, y, Z, st.roof, st.roof2, rdg(st, t, { over: .24 }));
  // Mittelrisalit mit Kreuz
  k.at(X, 0, Z + d / 2 + .1, 0, () => { A.wall(k, 1.35, h + up + .1, .5, 0, 0, 0, s2, { base: .34 }); A.gable(k, .95, .85, 1.35, 0, h + up + .16, -.15, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .16, rows: 3, gableCol: s2.wall })); cross(k, 0, h + up + .28 + (up ? 0 : .0), .35, 0, .32, TE); A.door(k, 0, 0, .33, 0, st, .78, 1.05, { arch: true, color: '#3f8a78' }); if (up) A.win(k, 0, h + .38, .29, 0, st, .5, .55); });
  const wins = (x, yy, z, o) => A.win(k, x, yy, z, 0, st, .44, .55, o); for (const s of [-1, 1]) { wins(X + s * (w / 2 - .42), .58, Z + d / 2 + .04, { box: t >= 1 }); if (up) wins(X + s * (w / 2 - .42), h + .32, Z + d / 2 + .04); }
  // Kräutergarten + Trage
  const herb = (x, z) => { k.box(1.0, .16, .6, x, .02, z, WOOD); k.box(.88, .06, .48, x, .14, z, '#5f412a'); for (let i = 0; i < 6; i++) k.ball(.1, x - .32 + (i % 3) * .32, .26, z - .12 + Math.floor(i / 3) * .25, ['#6cc04a', '#b48ae8', '#4fae8a'][i % 3], [1, 1.1, 1], S1); };
  if (t < 3) { herb(2.2, .75); herb(2.2, -.15); k.at(1.95, .05, 1.55, HP, () => { for (const s of [-1, 1]) k.beam([s * .22, .3, -.75], [s * .22, .3, .75], .05, WOOD); k.box(.42, .05, 1.1, 0, .31, 0, '#f6f1e6'); k.box(.34, .08, .22, 0, .36, -.4, '#ffffff'); for (const z of [-.5, .5]) k.box(.5, .3, .05, 0, 0, z, WOOD); k.box(.42, .015, .5, 0, .37, .2, TE); }); k.at(2.1, 0, -1.25, 0, () => { A.barrel(k, .3, .04, 0, .8); A.crate(k, -.35, .04, 0, .5, '#e6dfcf'); cross(k, -.35, .29, .27, 0, .16, TE); }); }
  if (t >= 1) { A.lampPost(k, -2.65, 1.1, st, 1.7); A.bush(k, X - 1.15, .05, 1.3, .26); A.bush(k, X + 1.1, .05, 1.35, .24); }
  A.chimney(k, X + w * .3, y + .35, Z - .4, 1.0, st, .36);
  if (t >= 3) { for (const s of [-1, 1]) k.at(s * 2.05, 0, -.35, 0, () => { const H = 1.6 + (t >= 4 ? 1.15 : 0); A.wall(k, 1.5, H, 2.6, 0, 0, 0, s2); A.gable(k, 2.6, 1, 1.5, 0, H + .06, 0, st.roof, st.roof2, rdg(st, t, { ry: HP, over: .15, rows: 3, gableCol: s2.wall })); wins(0, .6, 1.34, { box: true }); if (t >= 4) wins(0, 1.75, 1.34); A.win(k, s * .77, .6, 0, s * HP, st, .44, .55); cross(k, 0, H + .42, 1.36, 0, .2, TE); }); 
    k.at(X, y + .95, Z, 0, () => { const q = .95 + (t - 3) * .12; sqTower(k, q, 1.25, 0, 0, s2, 0, s2.wall); A.win(k, 0, .45, q / 2 + .03, 0, st, .34, .45, { arch: true, glass: '#b8ffe0' }); if (t >= 5) dome(k, 0, 1.35, 0, .62, .65, '#7ff0c0', GOLD, 5); else A.hip(k, q, 1.0, q, 0, 1.25, 0, st.roof, st.roof2, { over: .14 }); }); }
  if (t >= 4) { k.cyl(.5, .56, .3, 10, X + 1.35, .08, 1.45, st.stone); k.glow(1.35, () => k.cyl(.4, .4, .03, 10, X + 1.35, .37, 1.45, '#6ff0c0')); k.cyl(.08, .12, .6, 6, X + 1.35, .1, 1.45, st.stone); k.part(M.BOB, X + 1.35, .95, 1.45, () => k.glow(1.6, () => k.ball(.14, X + 1.35, .95, 1.45, '#a8ffdc', [1, 1.2, 1], S1)), .06); herb(-1.4, 1.5); }
  if (t >= 5) { for (const s of [-1, 1]) { A.flag(k, s * 2.05, 3.6, -.9, .95, TE, { w: .7 }); gold(k, () => { k.cyl(.03, .04, .9, 5, s * .95, .08, 1.35, GOLD); k.ball(.1, s * .95, 1.05, 1.35, GOLD, [1, 1, 1], S1); }); A.banner(k, s * .5, h + up - .02, Z + d / 2 + .37, 0, .26, 1.0, TE); } k.part(M.BOB, X, y + 4.0, Z, () => { gold(k, () => k.torus(.42, .05, X, y + 4.0, Z, GOLD, { rx: HP, seg: 14, tube: 4 })); k.glow(1.5, () => { k.box(.16, .56, .1, X, y + 3.72, Z, '#8fffd0'); k.box(.56, .16, .09, X, y + 3.92, Z, '#8fffd0'); }); }, .07); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era === 5 && t >= 3 ? -1 : era, w, era >= 8 ? d : d, y + (t >= 3 ? 3.4 + (t >= 5 ? .9 : 0) : 1.35)));
};
/** Leuchtturm mit umlaufendem Lichtkegel */
function lighthouse(k, x, z, h, st, t) { k.cyl(.75, .8, .4, 8, x, 0, z, st.stone); const n = 5; for (let i = 0; i < n; i++) { const a = i / n, r = f => .62 - .2 * f; k.cyl(r((i + 1) / n), r(a), h / n, 10, x, .35 + h * a, z, i % 2 ? st.flag === '#ffffff' ? GOLD : st.flag : '#f7f1e2', { open: true }); } const y = .35 + h; k.cyl(.62, .5, .14, 10, x, y, z, st.stone); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.box(.04, .3, .04, x + Math.sin(a) * .56, y + .12, z + Math.cos(a) * .56, IRON); } k.torus(.56, .025, x, y + .42, z, IRON, { seg: 10, tube: 3 }); k.glow(1.75, () => k.cyl(.27, .27, .5, 8, x, y + .14, z, '#ffe9a0')); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .785; k.box(.06, .55, .06, x + Math.sin(a) * .32, y + .12, z + Math.cos(a) * .32, IRON); } A.spire(k, .46, .7, x, y + .64, z, t >= 5 ? '#ffd24a' : st.roof, t >= 5 ? GOLD : st.roof2, { rows: 2 }); A.door(k, x, 0, z + .72, 0, st, .46, .85, { step: false }); A.win(k, x, h * .55, z + .54, 0, st, .22, .34, { cross: false }); k.anchor('light', x, y + .4, z, 2); k.part(M.SPIN_Y, x, y + .4, z, () => k.glow(2, () => { for (const s of [-1, 1]) k.box(.05, .1, .2, x, y + .34, z + s * .32, '#fff4c8'); }), 1); }
BM.harbor = (k, st, t, era) => {
  const zq = .15; // Kaikante; davor Wasser
  k.box(5.9, .1, 3.1, 0, 0, -1.4, t ? st.stone : EARTH, { bevel: .04 }); k.box(5.94, 1.65, .5, 0, -1.5, zq + .1, st.stone); k.box(6, .16, .62, 0, .06, zq + .08, t >= 5 ? st.trim : st.wall2, { bevel: .04 }); for (let i = 0; i < 6; i++) { k.box(.2, .3, .2, -2.6 + i * 1.04, .2, zq + .2, '#4a4f58', { top: [1.25, 1.25] }); }
  // Steg auf Pfählen
  const px = t >= 3 ? -.2 : -1.2, pw = 1.3; for (let i = 0; i < 9; i++) k.box(pw, .08, .28, px, .1, zq + .36 + i * .3, i % 2 ? WOOD2 : '#9c6f42'); for (const s of [-1, 1]) { k.box(.1, .12, 2.6, px + s * (pw / 2 - .15), -.02, zq + 1.6, WOOD); for (let i = 0; i < 3; i++) { k.cyl(.09, .1, 2.1, 6, px + s * (pw / 2 + .02), -1.5, .95 + i * .93, '#6d4a2c'); k.cone(.13, .13, 6, px + s * (pw / 2 + .02), .58, .95 + i * .93, '#d9cdb0'); } }
  // Hafenhaus
  const X = -1.75, Z = -1.7, up = t >= 2 ? 1.15 : 0, h = 1.5; A.wall(k, 2.2, h, 1.9, X, 0, Z, st); if (up) { A.wall(k, 2.4, up, 2.05, X, h, Z, st, { base: 0, color: st.wall2 }); for (const s of [-1, 1]) A.win(k, X + s * .6, h + .3, Z + 1.06, 0, st, .42, .5); } const y = h + up + .06; A.gable(k, up ? 2.4 : 2.2, 1.2, up ? 2.05 : 1.9, X, y, Z, st.roof, st.roof2, rdg(st, t, { over: .2 })); A.door(k, X + .5, 0, Z + 1.02, 0, st, .65, 1.05); A.win(k, X - .5, .62, Z + .99, 0, st, .5, .5); A.chimney(k, X - .7, y + .3, Z - .4, 1.05, st, .38);
  k.at(X, t >= 2 ? h + .02 : 1.42, Z + 1.32, 0, () => { k.torus(.27, .075, 0, .32, 0, '#f4ecd8', { rx: HP, seg: 10, tube: 3 }); k.push(0, .32, 0, 0, 1, HP); for (let i = 0; i < 4; i++) k.torus(.27, .085, 0, 0, 0, '#d8432f', { ry: i * HP, seg: 1, tube: 4, arc: .55 }); k.pop(); }); // Rettungsring
  // Hafenkran
  k.at(t >= 3 ? 1.75 : .55, 0, -.45, 0, () => { const H = 2.7 + t * .22; k.box(.85, .22, .85, 0, .05, 0, st.stone, { bevel: .04 }); k.box(.22, H, .22, 0, .2, 0, st.beam); for (const s of [-1, 1]) k.beam([s * .36, .25, 0], [0, 1.25, 0], .1, st.beam); k.beam([0, H - .7, -.75], [0, H + .45, 1.75], .15, WOOD); k.rod([0, H + .55, 0], [0, H + .42, 1.7], .02, .02, '#5a4632', 4); k.beam([0, H + .6, 0], [0, H - .1, 0], .16, st.beam); k.box(.42, .42, .42, 0, H - 1.05, -.68, st.stone); if (t >= 1) wheel(k, .28, 1.0, -.05, HP, .52, .14, st.beam, .4, 6); k.part(M.BOB, 0, 1.6, 1.65, () => { k.rod([0, H + .4, 1.65], [0, 1.95, 1.65], .02, .02, '#5a4632', 4); A.crate(k, 0, 1.35, 1.65, .5); for (const s of [-1, 1]) k.beam([s * .24, 1.85, 1.65], [0, 2.08, 1.65], .03, '#5a4632'); }, .07); });
  // Boote
  if (t < 2) boat(k, .75, -.42, 1.75, .12, 1.9, .85, .55, st); else if (t < 4) boat(k, 1.75, -.5, 1.75, 0, 2.3, 1.15, .75, st, { mast: 2.4 + t * .15, sail2: st.flag }); else boat(k, 1.85, -.5, 1.72, 0, 2.45, 1.4, .95, st, { mast: 3.5 + (t - 4) * .4, sail2: st.flag, col: t >= 5 ? '#7a4a2a' : WOOD, trim: t >= 5 ? GOLD : st.trim }); if (t >= 3) boat(k, -1.95, -.42, 1.8, -.06, 1.8, .85, .55, st, t >= 4 ? { mast: 1.9 } : {}); else if (t === 2) boat(k, .1, -.42, 1.7, 0, 1.5, .7, .5, st);
  // Fässer, Netze, Fischgestell
  A.barrel(k, 1.5, .05, -1.0, .95); A.barrel(k, 2.05, .05, -1.05, .95); if (t) A.barrel(k, 1.78, .62, -1.02, .85); A.crate(k, 2.45, .05, -.4, .55, undefined, .2);
  if (t < 2) { k.at(1.8, 0, -2.2, 0, () => { for (const s of [-1, 1]) { k.beam([s * .85, 0, -.25], [s * .85, 1.3, 0], .07, WOOD); k.beam([s * .85, 0, .25], [s * .85, 1.3, 0], .07, WOOD); } k.box(1.9, .06, .06, 0, 1.25, 0, WOOD); for (let i = 0; i < 6; i++) k.at(-.68 + i * .27, .95, 0, 0, () => { k.ball(.1, 0, .08, 0, i % 2 ? '#8fb8d8' : '#b8cfe0', [.55, 1.7, .9], { seg: 5, rings: 2 }); k.cone(.07, .14, 3, 0, -.18, 0, '#7aa3c4'); }); }); }
  if (t >= 1) { A.lampPost(k, -.35, -.35, st, 1.8); A.lampPost(k, -2.65, -.35, st, 1.8); k.box(.05, .3, .05, px + pw / 2 - .1, .16, 2.75, WOOD); k.at(-2.3, .1, -.35, 0, () => { k.torus(.2, .05, 0, .06, 0, '#c9a56a', { seg: 9, tube: 3 }); k.torus(.17, .05, 0, .14, 0, '#d8b67a', { seg: 9, tube: 3 }); }); }
  if (t >= 2) lighthouse(k, 2.1, -2.1, 2.9 + (t - 2) * .5, st, t);
  if (t >= 3) { k.at(.35, 0, -2.0, 0, () => { A.wall(k, 1.7, 1.45, 1.6, 0, 0, 0, st); shell(k, arch(.9, .85, 6), 1.62, 0, 1.43, 0, 0, st.roof, { c2: st.roof2, over: .12, gable: st.wall2, ribs: 3, ribCol: t >= 5 ? GOLD : st.beam }); k.box(.95, 1.1, .08, 0, 0, .86, st.beam); for (const s of [-1, 1]) k.box(.42, 1.0, .06, s * .22, 0, .92, st.door); }); }
  if (t >= 4) { sqTower(k, .95, 4.1 + (t - 4) * .5, -2.4, -2.3, st, 0, st.wall); A.hip(k, .95, 1.1, .95, -2.4, 4.1 + (t - 4) * .5, -2.3, st.roof, t >= 5 ? GOLD : st.roof2, { over: .16 }); A.win(k, -2.4, 3.2, -1.8, 0, st, .3, .5, { arch: true }); for (const s of [-1, 1]) A.banner(k, X + s * 1.0, y - .15, Z + 1.12, 0, .28, .7, st.flag); }
  if (t >= 5) { A.flag(k, -2.4, 5.6, -2.3, .9, st.flag, { w: .8 }); A.flag(k, .35, 2.25, -1.4, 1, st.flag, { w: .7 }); k.at(px, .16, 0, 0, () => { for (const s of [-1, 1]) { gold(k, () => { k.cyl(.05, .08, 1.5, 6, s * .52, 0, .35, GOLD); }); k.glow(1.4, () => k.ball(.13, s * .52, 1.6, .35, '#ffe9a0', [1, 1, 1], S1)); } }); statue(k, .5, .08, -.45, .72, GOLD); }
  k.at(X, 0, Z, 0, () => eraDetail(k, st, era === 3 && t >= 4 ? -1 : era, 2.1, 1.9, y + 1.3 + (t >= 4 && era >= 8 ? 2.6 : 0)));
};

Object.assign(BM, BM2);
export const BUILDING_MODELS = Object.keys(BM);
const cache = new Map();
export function buildBuilding(id, tier = 0, era = 0) {
  const key = id + '|' + tier + '|' + era; if (cache.has(key)) return cache.get(key);
  const k = new Kit(hashStr(id) + tier); BM[id](k, A.STYLE[era], tier, era); sieve(k, 0, i => k.nor[i + 1] > -.99 || k.nor[i + 4] > -.99 || k.pos[i + 1] > .2); const g = k.build(); cache.set(key, g); return g;
}
