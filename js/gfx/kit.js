// Modell-Kit: baut Low-Poly-Modelle als EINE Geometrie mit Vertexfarben + Animations-Attributen.
// Blickrichtung aller Modelle: +Z. Ursprung: Bodenmitte. y = Unterkante der Primitive (außer sphere/torus: Mittelpunkt).
import * as THREE from '../../vendor/three.module.min.js';
import { mulberry } from '../core/rng.js';

/** Animationstypen (aFx.x). amp/speed = aFx.y, phase = aFx.z, w = Emission (>0) oder Metall (<0) */
export const M = {
  STATIC: 0, SPIN_Z: 1, SPIN_Y: 2, SPIN_X: 3, FLAG: 4, BOB: 5, FLAME: 6, SWAY: 7, PULSE: 8, HAMMER: 9, ORBIT: 10,
  BODY: 20, LEG_L: 21, LEG_R: 22, ARM_L: 23, ARM_R: 24, HEAD: 25, WING_L: 26, WING_R: 27, TAIL: 28, ROBE: 29,
};
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Kit {
  constructor(seed = 1) {
    this.pos = []; this.nor = []; this.col = []; this.fxa = []; this.piv = [];
    this.mat = new THREE.Matrix4(); this.stack = []; this.r = mulberry(seed);
    this.cur = { t: 0, a: 0, p: 0, piv: V(0, 0, 0) }; this.em = 0; this.jit = 0.045;
    this.anchors = { smoke: [], fire: [], light: [], flag: [], muzzle: [] };
  }
  rnd(a = 0, b = 1) { return a + (b - a) * this.r(); }
  // ── Transformations-Stapel ──
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.mat.clone());
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    if (Array.isArray(s)) _s.set(...s); else _s.set(s, s, s);
    this.mat.multiply(_m.compose(_p.set(x, y, z), _q, _s)); return this;
  }
  pop() { this.mat = this.stack.pop(); return this; }
  at(x, y, z, ry, fn, s = 1) { this.push(x, y, z, ry, s); fn(this); this.pop(); return this; }
  // ── Animation ──  Drehpunkt in lokalen Koordinaten
  move(type, px = 0, py = 0, pz = 0, amp = 1, phase = 0) { this.cur = { t: type, a: amp, p: phase, piv: V(px, py, pz).applyMatrix4(this.mat) }; return this; }
  still() { this.cur = { t: 0, a: 0, p: 0, piv: V(0, 0, 0) }; return this; }
  part(type, px, py, pz, fn, amp = 1, phase = 0) { const o = this.cur; this.move(type, px, py, pz, amp, phase); fn(this); this.cur = o; return this; }
  /** Emission: 0–1 = nur nachts (Fenster), >1 = dauerhaft (Wert−1) */
  glow(v, fn) { const o = this.em; this.em = v; fn(this); this.em = o; return this; }
  metal(v, fn) { return this.glow(-v, fn); }
  /** Stoff, der pro Figur eingefärbt wird (weiß/hellgrau malen) */
  cloth(fn) { return this.glow(-2, fn); }
  anchor(kind, x, y, z, s = 1) { const p = V(x, y, z).applyMatrix4(this.mat); this.anchors[kind].push([p.x, p.y, p.z, s]); return this; }
  // ── Rohdreiecke ──
  tri(a, b, c, col, na, nb, nc, shade) {
    const A = V(...a).applyMatrix4(this.mat), B = V(...b).applyMatrix4(this.mat), C = V(...c).applyMatrix4(this.mat);
    let n = B.clone().sub(A).cross(C.clone().sub(A));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    const flip = this.mat.determinant() < 0; let P = [A, B, C];
    let N;
    if (na) { const nm = new THREE.Matrix3().getNormalMatrix(this.mat); N = [na, nb, nc].map(q => V(...q).applyMatrix3(nm).normalize()); } else N = [n, n, n];
    if (flip) { P = [A, C, B]; if (na) N = [N[0], N[2], N[1]]; else { n.negate(); } }
    _c.set(col);
    const j = 1 + (this.r() - .5) * 2 * this.jit, f = this.cur;
    for (let i = 0; i < 3; i++) {
      const s = j * (shade ? shade[flip ? [0, 2, 1][i] : i] : 1);
      this.pos.push(P[i].x, P[i].y, P[i].z); this.nor.push(N[i].x, N[i].y, N[i].z);
      this.col.push(Math.min(1, _c.r * s), Math.min(1, _c.g * s), Math.min(1, _c.b * s));
      this.fxa.push(f.t, f.a, f.p, this.em); this.piv.push(f.piv.x, f.piv.y, f.piv.z);
    }
  }
  quad(a, b, c, d, col, shade) { const j = this.jit; const J = 1 + (this.r() - .5) * 2 * j; this.jit = 0; const sh = (shade || [1, 1, 1, 1]).map(v => v * J); this.tri(a, b, c, col, 0, 0, 0, [sh[0], sh[1], sh[2]]); this.tri(a, c, d, col, 0, 0, 0, [sh[0], sh[2], sh[3]]); this.jit = j; }
  // ── Primitive ──
  /** Quader. o: {top:[sx,sz] Verjüngung, bevel, ry, rx, rz, ox,oz Versatz oben} */
  box(w, h, d, x, y, z, col, o = {}) {
    this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0);
    const X = w / 2, Z = d / 2, tx = X * (o.top ? o.top[0] : 1), tz = Z * (o.top ? o.top[1] : 1), ox = o.ox || 0, oz = o.oz || 0;
    const b = Math.min(o.bevel || 0, X * .9, Z * .9, h * .45), lo = .8, hi = 1.04;
    if (!b) {
      const B = [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]], T = [[-tx + ox, h, -tz + oz], [tx + ox, h, -tz + oz], [tx + ox, h, tz + oz], [-tx + ox, h, tz + oz]];
      for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; this.quad(B[k], B[i], T[i], T[k], col, [lo, lo, hi, hi]); }
      this.quad(T[3], T[2], T[1], T[0], col, [hi, hi, hi, hi]); if (!o.nobottom) this.quad(B[0], B[1], B[2], B[3], col, [.7, .7, .7, .7]);
    } else {
      const ring = (ax, az, yy, cx = 0, cz = 0) => [[-ax + b, yy, -az], [ax - b, yy, -az], [ax, yy, -az + b], [ax, yy, az - b], [ax - b, yy, az], [-ax + b, yy, az], [-ax, yy, az - b], [-ax, yy, -az + b]].map(p => [p[0] + cx, p[1], p[2] + cz]);
      const inset = (ax, az, yy, cx, cz) => { const a = ax - b, c = az - b; return [[-a, yy, -c], [a, yy, -c], [a, yy, -c], [a, yy, c], [a, yy, c], [-a, yy, c], [-a, yy, c], [-a, yy, -c]].map(p => [p[0] + (cx || 0), p[1], p[2] + (cz || 0)]); };
      const R = [inset(X, Z, 0), ring(X, Z, b), ring(tx, tz, h - b, ox, oz), inset(tx, tz, h, ox, oz)], S = [.72, .82, 1.02, 1.1];
      for (let l = 0; l < 3; l++) for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; this.quad(R[l][k], R[l][i], R[l + 1][i], R[l + 1][k], col, [S[l], S[l], S[l + 1], S[l + 1]]); }
      const t = R[3]; this.quad(t[5], t[3], t[1], t[0], col, [1.06, 1.06, 1.06, 1.06]);
    }
    this.pop(); return this;
  }
  /** Zylinder/Kegel. o: {smooth, rx, rz, ry, open} */
  cyl(rt, rb, h, seg, x, y, z, col, o = {}) {
    this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0);
    const sl = (rb - rt) / h;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * 6.28318, b = (i + 1) / seg * 6.28318, ca = Math.sin(a), sa = Math.cos(a), cb = Math.sin(b), sb = Math.cos(b);
      const p0 = [ca * rb, 0, sa * rb], p1 = [cb * rb, 0, sb * rb], q0 = [ca * rt, h, sa * rt], q1 = [cb * rt, h, sb * rt];
      if (o.smooth) { const na = [ca, sl, sa], nb = [cb, sl, sb]; this.tri(p0, p1, q1, col, na, nb, nb, [.82, .82, 1.03]); if (rt > 0) this.tri(p0, q1, q0, col, na, nb, na, [.82, 1.03, 1.03]); }
      else if (rt > 0) this.quad(p0, p1, q1, q0, col, [.82, .82, 1.03, 1.03]); else this.tri(p0, p1, [0, h, 0], col, 0, 0, 0, [.82, .82, 1.05]);
      if (!o.open) { if (rt > 0) this.tri([0, h, 0], q0, q1, col, 0, 0, 0, [1.05, 1.05, 1.05]); if (rb > 0) this.tri([0, 0, 0], p1, p0, col, 0, 0, 0, [.7, .7, .7]); }
    }
    this.pop(); return this;
  }
  cone(r, h, seg, x, y, z, col, o) { return this.cyl(0, r, h, seg, x, y, z, col, o); }
  /** Kugel (Mittelpunkt x,y,z). s: Skalierung [x,y,z]; o: {smooth=true, seg, rings, top (0..1 Kuppel)} */
  ball(r, x, y, z, col, s = [1, 1, 1], o = {}) {
    this.push(x, y, z, o.ry || 0, s, o.rx || 0, o.rz || 0);
    const seg = o.seg || 8, rings = o.rings || 5, v1 = o.dome ? Math.PI / 2 : Math.PI, sm = o.smooth !== false;
    const P = (i, j) => { const a = i / seg * 6.28318, b = j / rings * v1, sb = Math.sin(b); return [Math.sin(a) * sb, Math.cos(b), Math.cos(a) * sb]; };
    const S = p => .86 + .18 * (p[1] * .5 + .5), X = p => p.map(v => v * r);
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), n = sm ? [a, b, c, d] : [];
      if (j > 0) this.tri(X(a), X(c), X(b), col, n[0], n[2], n[1], [S(a), S(c), S(b)]);
      if (j < rings - 1 || o.dome) this.tri(X(a), X(d), X(c), col, n[0], n[3], n[2], [S(a), S(d), S(c)]);
    }
    this.pop(); return this;
  }
  /** Fels/Laubklumpen: verformte Kugel, facettiert */
  blob(r, x, y, z, col, s = [1, 1, 1], rough = .22, o = {}) {
    this.push(x, y, z, this.rnd(0, 6), s);
    const seg = o.seg || 6, rings = o.rings || 4, g = [];
    for (let j = 0; j <= rings; j++) { g[j] = []; const b = j / rings * Math.PI; const pole = j === 0 || j === rings, k0 = 1 + (this.r() - .5) * rough; for (let i = 0; i < seg; i++) { const a = (i + (j % 2) * .5) / seg * 6.28318, k = r * (pole ? k0 : 1 + (this.r() - .5) * 2 * rough); g[j][i] = [Math.sin(a) * Math.sin(b) * k, Math.cos(b) * k, Math.cos(a) * Math.sin(b) * k]; } g[j][seg] = g[j][0]; }
    const S = p => .74 + .34 * (p[1] / r * .5 + .5);
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = g[j][i], b = g[j][i + 1], c = g[j + 1][i + 1], d = g[j + 1][i]; if (j > 0) this.tri(a, c, b, col, 0, 0, 0, [S(a), S(c), S(b)]); if (j < rings - 1) this.tri(a, d, c, col, 0, 0, 0, [S(a), S(d), S(c)]); }
    this.pop(); return this;
  }
  torus(R, r, x, y, z, col, o = {}) {
    this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); const n = o.seg || 12, m = o.tube || 5, arc = o.arc || 6.28318;
    const P = (i, j) => { const a = i / n * arc, b = j / m * 6.28318, k = R + r * Math.cos(b); return [Math.sin(a) * k, r * Math.sin(b), Math.cos(a) * k]; };
    const N = (i, j) => { const a = i / n * arc, b = j / m * 6.28318; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); this.tri(a, b, c, col, N(i, j), N(i + 1, j), N(i + 1, j + 1)); this.tri(a, c, d, col, N(i, j), N(i + 1, j + 1), N(i, j + 1)); }
    this.pop(); return this;
  }
  /** Rotationskörper: profile = [[r,y],…] von unten nach oben */
  lathe(profile, seg, x, y, z, col, o = {}) { this.push(x, y, z, o.ry || 0); for (let i = 0; i < profile.length - 1; i++) { const [r0, y0] = profile[i], [r1, y1] = profile[i + 1]; const c = Array.isArray(col) ? col[i % col.length] : col; if (y1 - y0 > 1e-4) this.cyl(Math.max(r1, 0), Math.max(r0, 0), y1 - y0, seg, 0, y0, 0, c, { open: i > 0 && i < profile.length - 2, smooth: o.smooth }); else for (let k = 0; k < seg; k++) { const a = k / seg * 6.28318, b = (k + 1) / seg * 6.28318, A = [Math.sin(a), 0, Math.cos(a)], B = [Math.sin(b), 0, Math.cos(b)], q = (v, r) => [v[0] * r, y0, v[2] * r]; if (r0 > r1) this.quad(q(A, r0), q(B, r0), q(B, r1), q(A, r1), c); else this.quad(q(B, r0), q(A, r0), q(A, r1), q(B, r1), c); } } this.pop(); return this; }
  /** Balken zwischen zwei Punkten */
  beam(a, b, w, col, d = w) {
    const A = V(...a), B = V(...b), L = A.distanceTo(B), dir = B.clone().sub(A).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    this.stack.push(this.mat.clone()); this.mat.multiply(_m.compose(A, q, _s.set(1, 1, 1))); this.box(w, L, d, 0, 0, 0, col); this.pop(); return this;
  }
  rod(a, b, r0, r1, col, seg = 6) {
    const A = V(...a), B = V(...b), L = A.distanceTo(B), dir = B.clone().sub(A).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    this.stack.push(this.mat.clone()); this.mat.multiply(_m.compose(A, q, _s.set(1, 1, 1))); this.cyl(r1, r0, L, seg, 0, 0, 0, col, { smooth: seg > 5 }); this.pop(); return this;
  }
  /** Schlauch durch Punkte mit Radien (Hälse, Schwänze, Tentakel) */
  tube(pts, radii, col, seg = 7) { for (let i = 0; i < pts.length - 1; i++) { this.rod(pts[i], pts[i + 1], radii[i], radii[i + 1], Array.isArray(col) ? col[i % col.length] : col, seg); if (i) this.ball(radii[i] * 1.0, ...pts[i], Array.isArray(col) ? col[i % col.length] : col, [1, 1, 1], { seg, rings: 4 }); } return this; }
  /** Beidseitige Fläche aus Punktliste (konvex, Fächer) – Umhänge, Flügelhäute, Flaggen */
  sheet(pts, col) { for (let i = 1; i < pts.length - 1; i++) { this.tri(pts[0], pts[i], pts[i + 1], col); this.tri(pts[0], pts[i + 1], pts[i], col); } return this; }
  /** Polygon (xy, gegen den Uhrzeigersinn) entlang z extrudiert, zentriert auf z */
  extrude(poly, depth, x, y, z, col, o = {}) { this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); const h = depth / 2, n = poly.length; for (let i = 1; i < n - 1; i++) { this.tri([...poly[0], h], [...poly[i], h], [...poly[i + 1], h], col); this.tri([...poly[0], -h], [...poly[i + 1], -h], [...poly[i], -h], col); } for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; this.quad([...a, h], [...a, -h], [...b, -h], [...b, h], col, [.92, .92, .92, .92]); } this.pop(); return this; }
  // ── Abschluss ──
  build(o = {}) {
    const n = this.pos.length / 3, col = new Float32Array(this.col);
    if (o.ground !== false) { const H = o.aoHeight || .9; for (let i = 0; i < n; i++) { const y = this.pos[i * 3 + 1]; if (y < H) { const k = .7 + .3 * Math.max(0, y) / H; col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k; } } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(this.fxa), 4)); g.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(this.piv), 3));
    g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.25; g.userData.anchors = this.anchors; g.userData.height = g.boundingBox.max.y; g.userData.tris = n / 3;
    return g;
  }
}

// ══════════ Material ══════════
export const KU = { uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 1 }, uRim: { value: new THREE.Color('#9fc4ff') }, uRimI: { value: .35 }, uSnow: { value: 0 }, uWet: { value: 0 }, uClipY: { value: 1e6 } };
const VERT = /* glsl */`
attribute vec4 aFx; attribute vec3 aPivot; uniform float uTime, uWind; varying float vEm; varying float vPulse; varying vec3 vKW;
#ifdef KIT_CHAR
attribute vec4 iAnim; attribute vec4 iTint; varying vec4 vTint;
#endif
mat3 kRX(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 kRY(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 kRZ(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void kitMove(inout vec3 p, inout vec3 n){
  float t=aFx.x,a=aFx.y,ph=aFx.z; vec3 q=p-aPivot; vEm=aFx.w; vPulse=1.;
  #ifdef USE_INSTANCING
    float o=instanceMatrix[3].x*.37+instanceMatrix[3].z*.53;
  #else
    float o=modelMatrix[3].x*.37+modelMatrix[3].z*.53;
  #endif
  mat3 R=mat3(1.); bool rot=false; float T=uTime;
  #ifdef KIT_CHAR
    vTint=iTint; float w=iAnim.x,am=iAnim.y,at=iAnim.z,md=iAnim.w; o=iAnim.x*.1+instanceMatrix[3].x;
  #else
    float w=T*2.+o,am=0.,at=0.,md=0.;
  #endif
  if(t<.5){} 
  else if(t<1.5){R=kRZ(T*a+ph+o);rot=true;}
  else if(t<2.5){R=kRY(T*a+ph+o);rot=true;}
  else if(t<3.5){R=kRX(T*a+ph+o);rot=true;}
  else if(t<4.5){float d=length(q.xz);float s=sin(T*5.+o+ph-d*2.6)*d*.22*a*uWind;q+=n*0.+vec3(-q.z,0.,q.x)/max(d,.001)*s;q.y+=sin(T*4.+o-d*2.)*d*.05*a;}
  else if(t<5.5){q.y+=sin(T*1.6+ph+o)*a;R=kRY(sin(T*.7+ph)*.25);rot=true;}
  else if(t<6.5){float k=q.y;q.y*=1.+.22*sin(T*13.+ph+o)+.12*sin(T*23.+ph);q.x+=sin(T*9.+ph+k*5.+o)*.12*k*a;q.z+=cos(T*8.+ph+k*4.+o)*.1*k*a;vPulse=.85+.15*sin(T*17.+ph);}
  else if(t<7.5){float k=max(q.y,0.);k*=k;float s=(sin(T*1.5+o+ph)+.45*sin(T*3.3+o*1.7+q.x))*.012*a*uWind;q.x+=s*k;q.z+=s*k*.6;q.y+=sin(T*4.+q.x*3.+o)*.015*a*uWind*min(k,1.);}
  else if(t<8.5){vPulse=.62+.38*sin(T*2.+ph+o);}
  else if(t<9.5){float c=fract(T*.55*a+ph+o);float s=c<.65?-c/.65:-(1.-c)/.35;R=kRX(s*.9);rot=true;}
  else if(t<10.5){R=kRY(T*a+ph+o);rot=true;q.y+=sin(T*1.8+ph)*.12;}
  #ifdef KIT_CHAR
  else {
    float st=sin(w)*am, sw=0.;
    if(at>0.){ sw = at<.35? -2.3*smoothstep(0.,.35,at) : mix(-2.3,.85,smoothstep(.35,.55,at))*(1.-smoothstep(.6,1.,at)); }
    if(t<20.5){R=kRY(st*.12)*kRX(am*.1+(at>.35?.18*(1.-at):0.));rot=true;}
    else if(t<21.5){R=kRX(st*.8*a);rot=true;}
    else if(t<22.5){R=kRX(-st*.8*a);rot=true;}
    else if(t<23.5){float g=-st*.7*a; if(md>.5&&md<1.5)g=sw; else if(md>1.5&&md<2.5)g=-1.35+st*.1; else if(md>2.5&&md<3.5)g=at>0.?-1.5:g; else if(md>3.5&&md<4.5)g=-1.9*smoothstep(0.,.4,at)*(1.-smoothstep(.75,1.,at))+g; R=kRX(g);rot=true;}
    else if(t<24.5){float g=st*.7*a; if(md>1.5&&md<2.5)g=-1.35-st*.1; else if(md>2.5&&md<3.5)g=at>0.?-1.5+.5*smoothstep(0.,.4,at)*(1.-step(.45,at)):g; else if(md>3.5&&md<4.5)g=-2.4*smoothstep(0.,.4,at)*(1.-smoothstep(.75,1.,at))+g; else if(md>4.5)g=-1.2-.6*sin(T*6.); else if(at>0.)g=sw; R=kRX(g);rot=true;}
    else if(t<25.5){R=kRY(sin(T*.9+o)*.22*(1.-am))*kRX(sin(T*1.7+o)*.05+(at>0.?.15:0.));rot=true;}
    else if(t<26.5){R=kRZ(sin(T*a*(1.+am*.6)+ph+o)*.75+.1);rot=true;}
    else if(t<27.5){R=kRZ(-sin(T*a*(1.+am*.6)+ph+o)*.75-.1);rot=true;}
    else if(t<28.5){float d=length(q);R=kRY(sin(T*2.4+ph+o-d*.9)*.35*a);rot=true;}
    else {float k=clamp(-q.y,0.,2.);q.x+=sin(T*3.+q.z*3.+o)*.05*k*a;q.z+=-am*k*.18+sin(w*1.+q.x*2.)*.06*k*am;}
  }
  #endif
  if(rot){q=R*q;n=R*n;}
  p=q+aPivot;
  #ifdef KIT_CHAR
    if(t<21.||t>22.5){p.y+=abs(sin(w))*.07*am*(1.+p.y*.15)+sin(T*2.1+o)*.012*p.y*(1.-am);}
  #endif
}
`;
/** o.chars: instanzierte Figuren mit iAnim/iTint. o.lambert: günstigere Beleuchtung */
export function kitMaterial(o = {}) {
  const Mat = o.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const p = { vertexColors: true, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide };
  if (!o.lambert) { p.roughness = .82; p.metalness = 0; }
  const mat = new Mat(p);
  if (o.chars) mat.defines = { ...(mat.defines || {}), KIT_CHAR: '' };
  const own = { uGhost: { value: o.ghost || 0 }, uGhostCol: { value: new THREE.Color('#58ff9a') }, uGrow: { value: 1e6 } };
  mat.userData.u = own;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, KU, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <beginnormal_vertex>', 'vec3 kP=position; vec3 kN=normal; kitMove(kP,kN); vec3 objectNormal=kN;')
      .replace('#include <begin_vertex>', 'vec3 transformed=kP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 kw=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        kw=instanceMatrix*kw;
        #endif
        vKW=(modelMatrix*kw).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vEm; varying float vPulse; varying vec3 vKW; uniform float uNight,uRimI,uGhost,uSnow,uWet,uGrow,uTime; uniform vec3 uRim,uGhostCol;
      #ifdef KIT_CHAR
      varying vec4 vTint;
      #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vKW.y>uGrow) discard;
        #ifdef KIT_CHAR
        if(vTint.r>=0.) diffuseColor.rgb*=vTint.rgb; else if(vEm<-1.5) diffuseColor.rgb*=-vTint.rgb;
        #endif`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifndef KIT_CHAR
        { vec3 wn=inverseTransformDirection(normal,viewMatrix); float sn=smoothstep(.45,.8,wn.y)*uSnow; if(vEm<=0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,.98),sn); }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float kM=vEm<-1.5?0.:clamp(-vEm,0.,1.); roughnessFactor=mix(roughnessFactor,.32,kM); roughnessFactor=mix(roughnessFactor,.45,uWet*.6);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor=(vEm<-1.5?0.:clamp(-vEm,0.,1.))*.45;`)
      .replace('#include <opaque_fragment>', `
        { vec3 V2=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normalize(normal),V2),0.,1.),3.); outgoingLight+=uRim*fr*uRimI*(.35+diffuseColor.rgb);
          if(vEm>1.) outgoingLight+=diffuseColor.rgb*(vEm-1.)*vPulse*1.6; else if(vEm>0.) outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(2.6,1.75,.85)*vPulse,vEm*uNight*.95);
          #ifdef KIT_CHAR
          outgoingLight=mix(outgoingLight,vec3(1.6),clamp(vTint.a,0.,1.)*.75);
          #endif
          if(uGrow<1e5){float e=smoothstep(.35,0.,uGrow-vKW.y);outgoingLight+=vec3(1.,.72,.25)*e*1.5;}
          if(uGhost>.5){outgoingLight=mix(outgoingLight,uGhostCol*(.6+.4*fr*2.),.62);diffuseColor.a=.62;} }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'kit' + (o.chars ? 'C' : 'S') + (o.lambert ? 'L' : 'P');
  return mat;
}
/** Passendes Schattenmaterial (gleiche Bewegung) */
export function kitDepth(o = {}) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  if (o.chars) m.defines = { ...(m.defines || {}), KIT_CHAR: '' };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, KU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', 'vec3 kP=position; vec3 kN=vec3(0.,1.,0.); kitMove(kP,kN); vec3 transformed=kP;'); };
  m.customProgramCacheKey = () => 'kitD' + (o.chars ? 'C' : 'S'); return m;
}
/** Instanzierter Figuren-Pool: 1 Draw-Call je Modell */
export class CharPool {
  constructor(geometry, cap, mat, depth, shadow = true) {
    const g = geometry.clone(); this.cap = cap; this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4).fill(1), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage); this.tint.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAnim', this.anim); g.setAttribute('iTint', this.tint);
    this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.customDepthMaterial = depth; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, ry, s, phase, walk, atk, mode, r = 1, g = 1, b = 1, flash = 0, tilt = 0) {
    if (this.n >= this.cap) return; const i = this.n++; _e.set(tilt, ry, 0, 'YXZ'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s, s, s)); this.mesh.setMatrixAt(i, _m);
    const a = this.anim.array, t = this.tint.array, k = i * 4; a[k] = phase; a[k + 1] = walk; a[k + 2] = atk; a[k + 3] = mode; t[k] = r; t[k + 1] = g; t[k + 2] = b; t[k + 3] = flash;
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { for (const a of [this.mesh.instanceMatrix, this.anim, this.tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * (a.itemSize)); a.needsUpdate = true; } } }
  dispose() { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}
