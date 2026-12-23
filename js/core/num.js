// Zahlensystem: doubles, geklemmt auf ±1e300 – nie NaN oder Infinity.
export const MAX_NUM = 1e300;
export function safe(n, fallback = 0) {
  if (typeof n !== 'number' || n !== n) return fallback;
  if (n > MAX_NUM) return MAX_NUM;
  if (n < -MAX_NUM) return -MAX_NUM;
  return n;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const powSafe = (b, e) => {
  if (b <= 0) return 0;
  const l = Math.log10(b) * e;
  return l > 300 ? MAX_NUM : l < -300 ? 0 : Math.pow(b, e);
};
const SUF = ['', ' Tsd', ' Mio', ' Mrd', ' Bio', ' Brd', ' Trio', ' Trd', ' Qdrio', ' Qdrd', ' Quinto', ' Quintd'];
const nf = [0, 1, 2].map(d => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d }));
let mode = 'suffix';
export const setNumberMode = m => { mode = m; };
export function fmt(n, dec) {
  n = safe(n);
  if (n < 0) return '−' + fmt(-n, dec);
  if (n < 1000) return n < 10 ? nf[dec ?? 1].format(n) : n < 100 ? nf[dec ?? 1].format(n) : nf[dec ?? 0].format(Math.floor(n));
  if (n < 10000 && mode !== 'sci') return nf[0].format(Math.floor(n));
  const e = Math.floor(Math.log10(n) + 1e-9), t = Math.floor(e / 3);
  if (mode === 'sci' || t >= SUF.length) {
    let m = n / Math.pow(10, e);
    if (m >= 9.995) return '1e' + (e + 1);
    return m.toFixed(2).replace('.', ',') + 'e' + e;
  }
  const m = n / Math.pow(1000, t);
  return nf[m < 10 ? 2 : m < 100 ? 1 : 0].format(m) + SUF[t];
}
export const fmtInt = n => fmt(Math.floor(safe(n)), 0);
export const pct = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + ' %';
export function fmtMul(v) { return '×' + (v < 10 ? v.toFixed(2).replace('.', ',') : fmt(v)); }
export function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, q = s % 60;
  if (d) return `${d} T ${h} Std`;
  if (h) return `${h} Std ${m} Min`;
  if (m) return `${m}:${String(q).padStart(2, '0')} Min`;
  return `${q} s`;
}
/** Summe einer geometrischen Kostenreihe ab Stufe `lvl` für n Käufe. */
export function geoCost(base, g, lvl, n) {
  if (n <= 0) return 0;
  if (Math.abs(g - 1) < 1e-9) return safe(base * n);
  const first = safe(base * powSafe(g, lvl));
  return safe(first * (powSafe(g, n) - 1) / (g - 1));
}
/** Maximale Käufe mit Budget. */
export function geoMax(base, g, lvl, budget) {
  const first = safe(base * powSafe(g, lvl));
  if (budget < first || first >= MAX_NUM) return 0;
  if (Math.abs(g - 1) < 1e-9) return Math.floor(budget / base);
  return Math.max(0, Math.floor(Math.log(budget * (g - 1) / first + 1) / Math.log(g) + 1e-9));
}
