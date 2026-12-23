// Gemeinsame Umgebungs-Uniforms: Sonne, Himmel, Nebel, Wetter. Alle eigenen Shader lesen hier.
import * as THREE from '../../vendor/three.module.min.js';
const C = c => new THREE.Color(c);
export const ENV = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(.4, .8, .3) }, uSunCol: { value: C('#fff') }, uTop: { value: C('#38f') }, uHor: { value: C('#bdf') }, uNight: { value: 0 }, uFogCol: { value: C('#bdf') }, uFog: { value: .0045 },
  uAmb: { value: C('#fff') }, uCloud: { value: .35 }, uWet: { value: 0 }, uFlash: { value: 0 }, uWind: { value: 1 },
};
/** Kachelbares Rauschen (RGBA = 4 unabhängige Oktavmischungen) */
export function noiseTexture(size = 256, seed = 7) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const out = new Float32Array(size * size * 4);
  for (let ch = 0; ch < 4; ch++) for (let o = 0; o < 5; o++) { const f = 4 << o, g = new Float32Array(f * f).map(rnd), a = [.5, .25, .13, .07, .05][o]; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, i = u | 0, j = v | 0; let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i1 = (i + 1) % f, j1 = (j + 1) % f; out[(y * size + x) * 4 + ch] += a * ((g[j * f + i] * (1 - p) + g[j * f + i1] * p) * (1 - q) + (g[j1 * f + i] * (1 - p) + g[j1 * f + i1] * p) * q); } }
  const b = new Uint8Array(size * size * 4); for (let i = 0; i < b.length; i++) b[i] = Math.max(0, Math.min(255, ((out[i] - .5) * 1.7 + .5) * 255));
  const t = new THREE.DataTexture(b, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const NOISE = noiseTexture();
