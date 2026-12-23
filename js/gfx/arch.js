// Architektur-Bausteine auf Basis des Kits + Zeitalter-Stile
export const ERAS = ['Steinzeit', 'Bronzezeit', 'Eisenzeit', 'Mittelalter', 'Renaissance', 'Industriezeitalter', 'Magisches Zeitalter', 'Drachenzeitalter', 'Göttliches Zeitalter', 'Kosmisches Zeitalter'];
// kind: steuert Wandaufbau (wattle=Lehm/Flechtwerk, wood=Bretter, timber=Fachwerk, stone, brick, magic, scale, marble, void)
const S = (kind, wall, wall2, beam, roof, roof2, stone, trim, glow, flag) => ({ kind, wall, wall2, beam, roof, roof2, stone, trim, metal: '#8d99a8', glow, flag, door: '#6a4326', glass: '#ffd98a' });
export const STYLE = [
  S('wattle', '#c9a878', '#b58f5e', '#7a5230', '#d2a94f', '#b88a38', '#9a958a', '#8c6239', '#ffb14a', '#c8452f'),
  S('wood', '#c08a55', '#a87342', '#6d4426', '#c4622f', '#a34d24', '#a19b8f', '#d08a3a', '#ffb14a', '#d0632a'),
  S('wood', '#a9764a', '#8f6240', '#54361f', '#6b7a86', '#55636e', '#8f9299', '#7b8794', '#ffb14a', '#2f6fb5'),
  S('timber', '#efe2c4', '#dccba5', '#6a4528', '#b8402f', '#96301f', '#a3a29c', '#caa04a', '#ffc25a', '#2a55a8'),
  S('brick', '#f0dcb8', '#c97b56', '#8a5a36', '#2f6f8f', '#255a76', '#c9bda6', '#e0b04a', '#ffd07a', '#7a2a5e'),
  S('brick', '#a85a42', '#8d4735', '#3f3a3c', '#46505c', '#38414c', '#8b8580', '#b87a3a', '#ffcf6a', '#b03a2e'),
  S('magic', '#cfd0ea', '#a9a8d6', '#4d3f7d', '#5b46b8', '#46339a', '#9d9fc0', '#e6c15a', '#a58bff', '#7a4bff'),
  S('scale', '#b9a08c', '#8d6b5a', '#4a2a22', '#a02a22', '#7a1c18', '#6e625e', '#e08a2a', '#ff7a3a', '#d8321f'),
  S('marble', '#f7f2e4', '#e6dcc2', '#cfa94a', '#f0c650', '#d8a838', '#eee8d8', '#ffd75e', '#fff0b0', '#ffffff'),
  S('void', '#4a4378', '#342f5c', '#8f7bff', '#2a2350', '#1d1840', '#5a5490', '#7fe8ff', '#8ff0ff', '#e46bff'),
];
/** Wandkörper mit zeitaltertypischem Aufbau. Sockel + Fläche + Balken/Quader. */
export function wall(k, w, h, d, x, y, z, st, o = {}) {
  const bh = o.base ?? Math.min(.5, h * .22);
  if (bh) k.box(w + .16, bh, d + .16, x, y, z, st.stone, { bevel: .05 });
  const H = h - bh, Y = y + bh; k.box(w, H, d, x, Y, z, o.color || st.wall, { nobottom: true });
  const e = .035, b = Math.min(.17, w * .08);
  const faces = [[w, d / 2 + e, 0], [w, d / 2 + e, Math.PI], [d, w / 2 + e, Math.PI / 2], [d, w / 2 + e, -Math.PI / 2]];
  for (const [fw, off, ry] of faces) k.at(x, Y, z, ry, () => {
    if (st.kind === 'timber' || st.kind === 'magic' || st.kind === 'scale') {
      for (const sx of [-1, 1]) k.box(b, H, .09, sx * (fw / 2 - b / 2 + .03), 0, off, st.beam);
      k.box(fw, b, .09, 0, H - b, off, st.beam); if (H > 1.5) k.box(fw, b * .8, .08, 0, H * .46, off, st.beam);
      if (st.kind === 'timber' && H > 1.1) for (const sx of [-1, 1]) k.beam([sx * fw * .44, .02, off], [sx * fw * .24, H * .48, off], b * .62, st.beam, .07);
    } else if (st.kind === 'wood') {
      const n = Math.max(2, Math.round(H / .32)); for (let i = 0; i < n; i++) k.box(fw + .06, H / n * .82, .07, 0, i * H / n, off - .01, i % 2 ? st.wall : st.wall2);
      for (const sx of [-1, 1]) k.box(b, H, .12, sx * (fw / 2), 0, off, st.beam);
    } else if (st.kind === 'wattle') {
      const n = Math.max(3, Math.round(fw / .75)); for (let i = 0; i <= n; i++) k.cyl(.055, .07, H + .08, 5, -fw / 2 + i * fw / n, 0, off - .02, st.beam);
      for (let i = 0; i < 2; i++) k.box(fw, .07, .06, 0, H * (.35 + i * .4), off, st.wall2);
    } else {
      const c = st.kind === 'marble' ? st.trim : st.kind === 'void' ? st.trim : st.stone; // Eckquader + Gesims
      const n = Math.max(2, Math.round(H / .42)); for (let i = 0; i < n; i++) for (const sx of [-1, 1]) k.box(i % 2 ? .3 : .2, H / n * .86, .08, sx * (fw / 2 - (i % 2 ? .13 : .08)), i * H / n, off, st.kind === 'marble' ? st.wall2 : st.stone);
      k.box(fw + .14, .11, .12, 0, H - .11, off, c); if (st.kind === 'void') k.glow(1.7, () => k.box(fw * .9, .04, .05, 0, H * .12, off, st.trim));
      if (st.kind === 'brick') for (let i = 0; i < Math.round(fw * H * 1.1); i++) k.box(.22, .09, .05, k.rnd(-fw * .4, fw * .4), k.rnd(.1, H - .3), off - .005, st.wall2);
    }
  });
  return k;
}
/** Satteldach (First entlang x) mit Schindelreihen. y = Traufhöhe */
export function gable(k, w, h, d, x, y, z, col, col2, o = {}) {
  const ov = o.over ?? .32, n = o.rows ?? Math.max(3, Math.round(Math.hypot(h, d / 2) / .42)), W = w + ov * 2, D = d / 2 + ov, t = .11, dy = h * ov / (d / 2);
  k.push(x, y - dy, z, o.ry || 0); const H = h + dy;
  k.extrude([[-D + .1, 0], [D - .1, 0], [0, H - .1]], w * .985, 0, 0, 0, o.gableCol || col2, { ry: Math.PI / 2 });
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { // überlappende Reihen
    const a = i / n, b = (i + 1.18) / n, z0 = D * (1 - a), z1 = D * (1 - Math.min(1, b)), y0 = H * a, y1 = H * Math.min(1, b), c = i % 2 ? col : col2, up = t;
    const A = [-W / 2, y0 + up, s * z0], B = [W / 2, y0 + up, s * z0], C = [W / 2, y1 + up * .35, s * z1], E = [-W / 2, y1 + up * .35, s * z1];
    if (s > 0) k.quad(A, B, C, E, c, [.9, .9, 1.08, 1.08]); else k.quad(B, A, E, C, c, [.9, .9, 1.08, 1.08]);
    const F = [-W / 2, y0 - .02, s * z0], G = [W / 2, y0 - .02, s * z0]; if (s > 0) k.quad(F, G, B, A, c, [.7, .7, .8, .8]); else k.quad(G, F, A, B, c, [.7, .7, .8, .8]);
    for (const q of [-1, 1]) { const P = [q * W / 2, y0 - .02, s * z0], Q = [q * W / 2, y1 - .05, s * z1], R = [q * W / 2, y1 + up * .35, s * z1], U = [q * W / 2, y0 + up, s * z0]; if (q * s > 0) k.quad(P, U, R, Q, col2, [.8, .8, .8, .8]); else k.quad(Q, R, U, P, col2, [.8, .8, .8, .8]); }
  }
  k.quad([-W / 2, -.02, -D], [W / 2, -.02, -D], [W / 2, -.02, D], [-W / 2, -.02, D], col2, [.5, .5, .5, .5]);
  k.box(W + .1, .16, .22, 0, H - .03, 0, o.ridge || col2, { bevel: .04 }); k.pop(); return k;
}
/** Walm-/Pyramidendach mit Stufen */
export function hip(k, w, h, d, x, y, z, col, col2, o = {}) {
  const n = o.rows ?? Math.max(3, Math.round(h / .5)), ov = o.over ?? .3; let W = w + ov * 2, D = d + ov * 2; const fx = o.flat ?? 0;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, s0 = 1 - a * (1 - fx), s1 = 1 - b * (1 - fx) + .05; k.box(W * s0, h / n, D * s0, x, y + h * a, z, i % 2 ? col : col2, { top: [Math.max(.02, s1 / s0 * .97), Math.max(.02, s1 / s0 * .97)] }); }
  return k;
}
/** Kegeldach mit Ringen (+ optional geschwungen) */
export function spire(k, r, h, x, y, z, col, col2, o = {}) {
  const seg = o.seg || 8, n = o.rows ?? Math.max(3, Math.round(h / .55)), c = o.curve ?? 1; let py = 0;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, r0 = r * Math.pow(1 - a, c), r1 = r * Math.pow(1 - b, c); k.cyl(Math.max(.0, r1 * 1.04), r0 * 1.08, h / n, seg, x, y + h * a, z, i % 2 ? col : col2, { ry: o.ry || 0 }); }
  if (o.finial !== false) k.metal(.8, () => { k.cyl(.02, .04, .5, 5, x, y + h - .05, z, o.finial || '#e8c050'); k.ball(.09, x, y + h + .42, z, o.finial || '#e8c050', [1, 1, 1], { seg: 6, rings: 4 }); });
  return k;
}
/** Fenster an Position auf Wandfläche; ry: Wandrichtung (0 = Front +Z). o: arch, shutters, box(Blumen), cross */
export function win(k, x, y, z, ry, st, w = .5, h = .7, o = {}) {
  k.at(x, y, z, ry, () => {
    const fr = o.frame || st.beam; k.box(w + .16, h + .16, .08, 0, -.08, .02, fr); k.glow(.95, () => k.box(w, h, .05, 0, 0, .06, o.glass || st.glass));
    if (o.arch) { k.cyl(w / 2 + .08, w / 2 + .08, .08, 10, 0, h, -.02, fr, { rx: Math.PI / 2 }); k.glow(.95, () => k.cyl(w / 2, w / 2, .05, 10, 0, h, .04, o.glass || st.glass, { rx: Math.PI / 2 })); }
    if (o.cross !== false) { k.box(.045, h + (o.arch ? w / 2 : 0), .05, 0, 0, .09, fr); k.box(w, .045, .05, 0, h * .52, .09, fr); }
    k.box(w + .3, .07, .18, 0, -.13, .07, o.sill || st.stone);
    if (o.shutters) for (const s of [-1, 1]) k.box(w * .42, h, .05, s * (w * .76), 0, .06, o.shutters, { ry: s * -.25 });
    if (o.box) { k.box(w + .16, .15, .18, 0, -.24, .14, st.beam); for (let i = 0; i < 4; i++) k.ball(.085, -w * .4 + i * w * .27, -.05, .16, ['#ff6b81', '#ffd166', '#ff9ecb', '#fff'][i % 4], [1, 1, 1], { seg: 5, rings: 3 }); }
  }); return k;
}
export function door(k, x, y, z, ry, st, w = .8, h = 1.3, o = {}) {
  k.at(x, y, z, ry, () => {
    const c = o.color || st.door; k.box(w + .22, h + .12, .1, 0, 0, .02, o.frame || st.beam); if (o.arch) k.cyl(w / 2 + .11, w / 2 + .11, .1, 12, 0, h, -.03, o.frame || st.beam, { rx: Math.PI / 2 });
    const n = Math.max(3, Math.round(w / .22)); for (let i = 0; i < n; i++) k.box(w / n * .92, h, .07, -w / 2 + (i + .5) * w / n, 0, .07, c); if (o.arch) k.cyl(w / 2, w / 2, .07, 12, 0, h, .035, c, { rx: Math.PI / 2 });
    k.metal(.8, () => { k.box(w, .07, .03, 0, h * .22, .12, '#4a4f58'); k.box(w, .07, .03, 0, h * .75, .12, '#4a4f58'); k.ball(.05, w * .32, h * .5, .14, '#e8c050', [1, 1, 1], { seg: 5, rings: 3 }); });
    if (o.step !== false) k.box(w + .5, .12, .4, 0, 0, .22, st.stone, { bevel: .04 });
  }); return k;
}
export function chimney(k, x, y, z, h, st, s = .5) { k.box(s, h, s, x, y, z, st.kind === 'brick' ? st.wall2 : st.stone, { top: [.9, .9] }); k.box(s * 1.25, .14, s * 1.25, x, y + h, z, st.stone, { bevel: .03 }); k.box(s * .6, .06, s * .6, x, y + h + .12, z, '#2a2426'); k.anchor('smoke', x, y + h + .25, z, 1); return k; }
export function torch(k, x, y, z, ry = 0, o = {}) { k.at(x, y, z, ry, () => { k.rod([0, 0, 0], [0, .42, .16], .035, .05, '#5a3a22', 5); k.metal(.7, () => k.cyl(.09, .06, .1, 6, 0, .4, .17, '#3f444c')); k.part(M.FLAME, 0, .48, .17, () => k.glow(3.2, () => { k.cone(.085, .34, 5, 0, .48, .17, '#ff8a1e'); k.cone(.05, .2, 5, 0, .5, .17, '#ffe27a'); })); k.anchor('fire', 0, .62, .17, o.s || 1); }); return k; }
export function lantern(k, x, y, z, glow = '#ffcf7a') { k.metal(.7, () => { k.cyl(.02, .02, .14, 4, x, y + .2, z, '#3a3f46'); k.cone(.11, .1, 6, x, y + .14, z, '#3a3f46'); k.cyl(.08, .08, .03, 6, x, y - .06, z, '#3a3f46'); }); k.glow(.98, () => k.cyl(.065, .065, .17, 6, x, y - .03, z, glow)); k.anchor('light', x, y, z, .7); return k; }
export function lampPost(k, x, z, st, h = 1.9) { k.cyl(.04, .07, h, 6, x, 0, z, st.beam); k.beam([x, h - .06, z], [x, h - .06, z + .36], .05, st.beam); lantern(k, x, h - .34, z + .34, st.glow); return k; }
export function flag(k, x, y, z, h, col, o = {}) { k.cyl(.03, .05, h, 5, x, y, z, '#6a4a2e'); k.metal(.8, () => k.ball(.07, x, y + h, z, '#e8c050', [1, 1, 1], { seg: 6, rings: 4 })); const w = o.w || .95, fh = o.fh || .55, ry = o.ry || 0, n = 5; k.part(M.FLAG, x, y + h - .1, z, () => { for (let i = 0; i < n; i++) { const a = i / n * w, b = (i + 1) / n * w, t = v => o.swallow && v >= w - .001 ? fh * .28 : 0, C = Math.cos(ry), D = Math.sin(ry), P = (u, v) => [x + u * C, y + h - .1 - v, z - u * D]; k.sheet([P(a, 0), P(b, t(b)), P(b, fh - t(b)), P(a, fh)], i % 2 ? col : (o.col2 || col)); } }); return k; }
export function banner(k, x, y, z, ry, w, h, col, trim = '#e8c050') { k.at(x, y, z, ry, () => { k.box(w + .16, .06, .06, 0, 0, .05, '#6a4a2e'); k.part(M.SWAY, 0, 0, 0, () => { k.sheet([[-w / 2, 0, .07], [-w / 2, -h, .07], [0, -h - w * .4, .07], [w / 2, -h, .07], [w / 2, 0, .07]], col); k.sheet([[0, -h * .25, .09], [-w * .24, -h * .5, .09], [0, -h * .75, .09], [w * .24, -h * .5, .09]], trim); }, .2); }); return k; }
export function barrel(k, x, y, z, s = 1, col = '#94633a') { k.at(x, y, z, 0, () => { k.lathe([[.19, 0], [.25, .18], [.26, .3], [.25, .42], [.19, .6]], 9, 0, 0, 0, col); k.metal(.7, () => { k.cyl(.245, .235, .05, 9, 0, .12, 0, '#4a4f58', { open: true }); k.cyl(.235, .245, .05, 9, 0, .44, 0, '#4a4f58', { open: true }); }); }, s); return k; }
export function crate(k, x, y, z, s = .5, col = '#b98a52', ry = 0) { k.at(x, y, z, ry, () => { k.box(s, s, s, 0, 0, 0, col); for (const a of [0, 1, 2, 3]) k.at(0, 0, 0, a * Math.PI / 2, () => { k.box(s * 1.04, s * .14, .04, 0, 0, s / 2, '#8a5f34'); k.box(s * 1.04, s * .14, .04, 0, s * .86, s / 2, '#8a5f34'); k.beam([-s * .42, s * .14, s / 2 + .01], [s * .42, s * .86, s / 2 + .01], s * .1, '#8a5f34', .03); }); }); return k; }
export function sack(k, x, y, z, s = 1, col = '#d8c39a') { k.ball(.24 * s, x, y + .2 * s, z, col, [1, .95, .9], { seg: 7, rings: 5 }); k.cyl(.1 * s, .05 * s, .1 * s, 6, x, y + .38 * s, z, col); return k; }
export function logs(k, x, y, z, ry, n = 3, L = 1.4, r = .15) { k.at(x, y, z, ry, () => { for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) { const c = (i - (n - row - 1) / 2) * r * 2.02; k.cyl(r, r, L, 7, c, r + row * r * 1.75, -L / 2, '#8a5a34', { rx: Math.PI / 2 }); k.cyl(r * .72, r * .72, .02, 7, c, r + row * r * 1.75, L / 2, '#e2bd86', { rx: Math.PI / 2 }); } }); return k; }
export function fence(k, x0, z0, x1, z1, col = '#a1754a', h = .7) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / .8)); for (let i = 0; i <= n; i++) k.box(.09, h, .09, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, col, { top: [.6, .6] }); for (const y of [.25, .52]) k.beam([x0, y * h / .7, z0], [x1, y * h / .7, z1], .07, col, .05); return k; }
export function stairs(k, x, y, z, ry, w, h, d, n, col) { k.at(x, y, z, ry, () => { for (let i = 0; i < n; i++) k.box(w, h * (n - i) / n, d / n, 0, 0, d / n * (i + .5), col); }); return k; }
export function rocks(k, x, y, z, n, r, col = '#9aa0a6', spread = .5) { for (let i = 0; i < n; i++) { const s = r * k.rnd(.5, 1); k.blob(s, x + k.rnd(-spread, spread), y + s * .4, z + k.rnd(-spread, spread), col, [1, .8, 1], .28); } return k; }
export function bush(k, x, y, z, r = .4, col = '#4f9a3c') { k.part(M.SWAY, x, y, z, () => { k.blob(r, x, y + r * .7, z, col, [1, .85, 1], .16); k.blob(r * .7, x + r * .7, y + r * .5, z + r * .2, col, [1, .85, 1], .16); }, 1); return k; }
export function crystal(k, x, y, z, h, r, col, o = {}) { k.push(x, y, z, o.ry ?? k.rnd(0, 6), 1, o.rx || 0, o.rz || 0); k.glow(o.glow ?? 1.45, () => { k.cyl(r, r * .72, h * .68, 6, 0, 0, 0, col); k.cone(r, h * .32, 6, 0, h * .68, 0, col); }); k.pop(); return k; }
/** Zinnenkranz auf Rechteck */
export function battlements(k, w, d, x, y, z, col, s = .34, gap = .3) { for (const [L, off, ry] of [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]]) k.at(x, y, z, ry, () => { const n = Math.max(2, Math.floor((L + gap) / (s + gap))), st = (L - s) / (n - 1); for (let i = 0; i < n; i++) k.box(s, s * 1.15, .24, -L / 2 + s / 2 + i * st, 0, off - .12, col); }); return k; }
export function battlementsRound(k, r, x, y, z, col, n = 8) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; k.box(r * .42, .38, .22, x + Math.sin(a) * (r - .11), y, z + Math.cos(a) * (r - .11), col, { ry: a }); } return k; }
/** Runder Steinturm mit Bändern */
export function roundTower(k, r, h, x, z, st, o = {}) { const c = o.color || st.stone; k.cyl(r * .94, r * 1.12, h, o.seg || 10, x, o.y || 0, z, c); for (let i = 0; i < Math.round(h * r * 5); i++) { const a = k.rnd(0, 6.283), y = (o.y || 0) + k.rnd(.2, h - .3), q = r * (1.12 - .18 * (y - (o.y || 0)) / h) * .96; k.box(.3, .17, .1, x + Math.sin(a) * q, y, z + Math.cos(a) * q, o.brick || st.wall2, { ry: a }); } k.cyl(r * 1.16, r * .96, .3, o.seg || 10, x, (o.y || 0) + h - .3, z, c); return k; }
import { M } from './kit.js';
