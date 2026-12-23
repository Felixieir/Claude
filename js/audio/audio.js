// Prozedurale Audio-Engine (WebAudio, keine Dateien): generative Musik je Stimmung/Region, Ambiente, Soundeffekte.
// Sparsam für iPad: Zupf-, Glocken- und Trommelklänge werden einmalig in Puffer gerechnet, danach 1 Quelle + 1 Gain je Ton.
const mf = m => 440 * Math.pow(2, (m - 69) / 12), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAX_VOICES = 24, MAX_SFX = 18, MIN_GAP = .04, LOOKAHEAD = .35;

// ══════════ Tonleitern, Regionen, Stimmungen ══════════
const SC = { ion: [0, 2, 4, 5, 7, 9, 11], lyd: [0, 2, 4, 6, 7, 9, 11], mix: [0, 2, 4, 5, 7, 9, 10], dor: [0, 2, 3, 5, 7, 9, 10], aeo: [0, 2, 3, 5, 7, 8, 10], har: [0, 2, 3, 5, 7, 8, 11], phr: [0, 1, 3, 5, 7, 8, 10], phd: [0, 1, 4, 5, 7, 8, 10] };
const BRIGHT = [[0, 4, 5, 3], [0, 3, 0, 4], [0, 5, 3, 4], [0, 2, 3, 4]], DORIC = [[0, 3, 0, 6], [0, 6, 3, 0], [0, 2, 6, 3]], DARK = [[0, 5, 6, 0], [0, 3, 5, 4], [0, 5, 2, 6], [0, 6, 5, 6]], EAST = [[0, 1, 0, 6], [0, 1, 3, 0], [0, 6, 1, 0]], LYDIAN = [[0, 1, 0, 4], [0, 1, 5, 4], [0, 4, 1, 0]];
// root: MIDI-Grundton, war: Tonleiter im Kampf, birds/crick/wave/wind/drip: Ambiente-Pegel
const REG = {
  green:   { root: 50, sc: 'ion', pr: BRIGHT, war: 'aeo', arp: 'harp', lead: 'flute', cut: 1500, sp: 1, birds: 1, crick: 1, wave: 1, wind: 0 },
  snow:    { root: 52, sc: 'dor', pr: DORIC, war: 'aeo', arp: 'bell', lead: 'ocarina', cut: 1100, sp: .9, birds: .15, crick: 0, wave: .6, wind: .5 },
  volcano: { root: 48, sc: 'phr', pr: EAST, war: 'phr', arp: 'lute', lead: 'horn', cut: 900, sp: .95, birds: 0, crick: 0, wave: .5, wind: .6, rumble: 1 },
  cursed:  { root: 45, sc: 'har', pr: DARK, war: 'har', arp: 'dulc', lead: 'reed', cut: 800, sp: .85, birds: .1, crick: .7, wave: .5, wind: .4 },
  crystal: { root: 54, sc: 'lyd', pr: LYDIAN, war: 'aeo', arp: 'glass', lead: 'ocarina', cut: 1400, sp: .85, birds: 0, crick: 0, wave: .3, wind: .2, drip: 1 },
  desert:  { root: 52, sc: 'phd', pr: EAST, war: 'phd', arp: 'lute', lead: 'reed', cut: 1200, sp: 1.05, birds: .12, crick: .8, wave: .3, wind: .5 },
  water:   { root: 51, sc: 'lyd', pr: LYDIAN, war: 'dor', arp: 'mallet', lead: 'ocarina', cut: 800, sp: .85, birds: 0, crick: 0, wave: 1.4, wind: 0, drip: .8 },
  sky:     { root: 55, sc: 'lyd', pr: LYDIAN, war: 'dor', arp: 'harp', lead: 'flute', cut: 1900, sp: 1, birds: .7, crick: .2, wave: 0, wind: .7 },
  dragon:  { root: 50, sc: 'har', pr: DARK, war: 'phd', arp: 'lute', lead: 'horn', cut: 1000, sp: 1, birds: .05, crick: .3, wave: .5, wind: .5, rumble: .6 },
  shadow:  { root: 49, sc: 'aeo', pr: DARK, war: 'phr', arp: 'dulc', lead: 'choir', cut: 650, sp: .75, birds: 0, crick: 0, wave: .2, wind: .7 },
  heaven:  { root: 48, sc: 'ion', pr: BRIGHT, war: 'dor', arp: 'bell', lead: 'choir', cut: 2200, sp: .9, birds: .5, crick: 0, wave: 0, wind: .25 },
  cosmic:  { root: 47, sc: 'lyd', pr: LYDIAN, war: 'phr', arp: 'synth', lead: 'choir', cut: 1300, sp: .85, birds: 0, crick: 0, wave: 0, wind: .35, rumble: .5 },
};
// beat: Schritte je Schlag, bar: Schritte je Takt
const MOOD = {
  day:    { bpm: 82, beat: 3, bar: 12, vol: .85, pad: .8, arp: .8, bass: .75, lead: .85, leadP: .65 },
  night:  { bpm: 54, beat: 2, bar: 8, vol: .75, pad: 1, arp: .6, bass: .55, lead: .6, leadP: .45 },
  menu:   { bpm: 64, beat: 3, bar: 12, vol: .95, pad: 1.05, arp: .85, bass: .8, lead: .9, leadP: .8 },
  battle: { bpm: 122, beat: 4, bar: 16, vol: .8, pad: .7, arp: 0, bass: .95, lead: .9, leadP: .6, war: true },
  boss:   { bpm: 138, beat: 4, bar: 16, vol: .85, pad: .85, arp: 0, bass: 1.05, lead: 1, leadP: .75, war: true, boss: true },
};
const LEAD = { // Obertöne, Einschwingzeit, Vibrato (Cent), Pegel
  flute: { h: [1, .32, .1, .03], a: .06, vib: 9, v: .1 }, ocarina: { h: [1, .08, .12], a: .08, vib: 6, v: .11 }, reed: { h: [.6, .5, .9, .35, .5, .2, .22], a: .05, vib: 16, v: .055 },
  horn: { h: [.9, 1, .7, .45, .25, .14, .07], a: .07, vib: 4, v: .065 }, choir: { h: [1, .55, .3, .32, .1, .05], a: .28, vib: 12, v: .07 },
};
const RHY = { // Melodierhythmen: [Schritt, Länge]
  12: [[[0, 3], [3, 2], [5, 1], [6, 6]], [[0, 2], [2, 1], [3, 3], [6, 3], [9, 3]], [[0, 5], [5, 1], [6, 2], [8, 1], [9, 3]], [[0, 6], [6, 3], [9, 2], [11, 1]], [[3, 3], [6, 6]]],
  8: [[[0, 4], [4, 4]], [[0, 3], [3, 1], [4, 4]], [[2, 2], [4, 4]], [[0, 6], [6, 2]]],
  16: [[[0, 6], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 6], [14, 2]], [[0, 3], [3, 3], [6, 2], [8, 8]], [[0, 8], [8, 4], [12, 4]]],
};

// ══════════ Klangpuffer ══════════
function finish(d, sr, peak = .9) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); const f = Math.min(d.length, Math.floor(sr * .04)), k = m ? peak / m : 0; for (let i = 0; i < d.length; i++) d[i] *= k * (i > d.length - f ? (d.length - i) / f : 1); return d; }
/** Gezupfte Saite (Karplus-Strong). Liefert exakte Grundfrequenz */
function pluck(sr, f, dur, o) {
  const s = o.s, N = Math.max(8, Math.round(sr / f - s)), d = new Float32Array(Math.floor(sr * dur)), pp = Math.floor(N * o.pos); let lp = 0; const e = new Float32Array(N);
  for (let i = 0; i < N; i++) { lp += (Math.random() * 2 - 1 - lp) * o.bright; e[i] = lp; }
  let mean = 0; for (const v of e) mean += v / N;
  for (let i = 0; i < d.length; i++) d[i] = i < N ? e[i] - mean - (i >= pp ? e[i - pp] - mean : 0) * .7 : o.damp * ((1 - s) * d[i - N] + s * (i > N ? d[i - N - 1] : 0));
  return { d: finish(d, sr), f: sr / (N + s) };
}
/** Additive Synthese: Teiltöne [Verhältnis, Pegel, Abklingzeit] */
function partials(sr, f, dur, P, click = 0) { const d = new Float32Array(Math.floor(sr * dur)); for (const [r, a, t] of P) { const w = 2 * Math.PI * f * r / sr; if (f * r > sr * .45) continue; for (let i = 0; i < d.length; i++) d[i] += Math.sin(w * i) * a * Math.exp(-i / sr / t); } const n = Math.floor(sr * .002); for (let i = 0; i < d.length; i++) { if (i < n) d[i] *= i / n; if (click && i < sr * .02) d[i] += (Math.random() * 2 - 1) * click * (1 - i / sr / .02); } return { d: finish(d, sr), f }; }
const INST = {
  harp: (sr, f) => pluck(sr, f, 2.6, { s: .32, bright: .38, pos: .35, damp: .9975 }), lute: (sr, f) => pluck(sr, f, 1.6, { s: .4, bright: .8, pos: .14, damp: .993 }),
  dulc: (sr, f) => pluck(sr, f, 2.8, { s: .22, bright: .55, pos: .09, damp: .997 }),
  bell: (sr, f) => partials(sr, f, 2.6, [[1, 1, .9], [2, .5, .6], [3.01, .25, .35], [4.2, .16, .25], [5.43, .08, .16]]), glass: (sr, f) => partials(sr, f, 2.4, [[1, 1, 1], [2.76, .35, .5], [5.4, .14, .22], [1.004, .6, 1]]),
  mallet: (sr, f) => partials(sr, f, 1.3, [[1, 1, .42], [3.93, .28, .1], [9.2, .08, .04]], .05), synth: (sr, f) => partials(sr, f, 2, [[1, 1, .6], [1.006, .8, .6], [2, .5, .4], [3.01, .3, .25], [4, .18, .16], [6.02, .08, .1]]),
};
const SHOT = {
  clang: sr => partials(sr, 1000, 1.1, [[1, .7, .3], [1.47, .5, .26], [2.09, .55, .2], [2.56, .35, .17], [3.42, .3, .12], [4.9, .2, .08], [.51, .3, .2]], .5).d,
  taiko: sr => { const d = new Float32Array(sr * .9 | 0); let p = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += 2 * Math.PI * (52 + 78 * Math.exp(-t * 26)) / sr; lp += ((Math.random() * 2 - 1) - lp) * .16; d[i] = Math.sin(p) * Math.exp(-t * 5.5) + lp * 1.3 * Math.exp(-t * 38); } return finish(d, sr); },
  tom: sr => { const d = new Float32Array(sr * .45 | 0); let p = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += 2 * Math.PI * (128 + 90 * Math.exp(-t * 34)) / sr; lp += ((Math.random() * 2 - 1) - lp) * .35; d[i] = Math.sin(p) * Math.exp(-t * 11) + lp * .8 * Math.exp(-t * 48); } return finish(d, sr); },
  snare: sr => { const d = new Float32Array(sr * .24 | 0); let p = 0, l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1, h = n - l; l = n; p += 2 * Math.PI * 185 / sr; d[i] = h * .5 * Math.exp(-t * 21) + Math.sin(p) * .5 * Math.exp(-t * 30); } return finish(d, sr); },
  shaker: sr => { const d = new Float32Array(sr * .1 | 0); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; d[i] = (n - l) * Math.min(1, t * 80) * Math.exp(-t * 48); l = n; } return finish(d, sr); },
  cym: sr => { const d = new Float32Array(sr * 1.8 | 0), F = [3170, 4210, 5330, 6740, 8110, 9470]; let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; let s = (n - l) * .8; l = n; for (const f of F) s += Math.sin(2 * Math.PI * f * t + 2 * Math.sin(t * f * 1.7)) * .13; d[i] = s * Math.exp(-t * 2.8) * Math.min(1, t * 400); } return finish(d, sr); },
  noise: sr => { const d = new Float32Array(sr * 2 | 0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return d; },
  brown: sr => { const n = sr * 5 | 0, x = sr * .5 | 0, a = new Float32Array(n + x); let l = 0; for (let i = 0; i < a.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .1; a[i] = l; } const d = a.slice(0, n); for (let i = 0; i < x; i++) { const k = i / x; d[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k); } let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); return d.map(v => v / m * .9); },
  rain: sr => { const n = sr * 4 | 0, d = new Float32Array(n); let l = 0, s = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; s += (w - s) * .5; d[i] = (s - l) * .16; l += (s - l) * .08; } for (let q = 0; q < 520; q++) { const o = Math.random() * n | 0, f = rnd(900, 4200), a = Math.random() ** 3 * .45, L = sr * .012 | 0; for (let i = 0; i < L; i++) d[(o + i) % n] += Math.sin(2 * Math.PI * f * i / sr * (1 + i / L * .3)) * a * Math.exp(-i / L * 5); } return d; },
  cricket: sr => { const d = new Float32Array(sr * .62 | 0); for (let i = 0; i < d.length; i++) { const t = i / sr; let e = 0; for (let q = 0; q < 4; q++) { const u = t - .01 - q * .052; if (u > 0 && u < .04) e = Math.sin(u / .04 * Math.PI) ** 2; } d[i] = (Math.sin(2 * Math.PI * 4350 * t) + .25 * Math.sin(2 * Math.PI * 8700 * t)) * e * .7; } return d; },
};

// ══════════ Engine (läuft auch auf OfflineAudioContext, z. B. für Tests) ══════════
export function createEngine(ctx, vols = {}) {
  const sr = ctx.sampleRate, bufs = new Map(), insts = new Map(), waves = new Map(), voices = [], last = {}, now = () => ctx.currentTime;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const mkBuf = d => { const b = ctx.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); return b; };
  const shot = n => { if (!bufs.has(n)) bufs.set(n, mkBuf(SHOT[n](sr))); return bufs.get(n); };
  /** Instrumentpuffer in passender Oktavlage (höchstens ±7 Halbtöne verstimmt) */
  const inst = (n, f) => { const o = clamp(Math.round(Math.log2(f / 110)), -1, 4), k = n + o; if (!insts.has(k)) { const r = INST[n](sr, 110 * 2 ** o); insts.set(k, { b: mkBuf(r.d), f: r.f }); } return insts.get(k); };
  const wave = n => { if (!waves.has(n)) { const h = LEAD[n].h, re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((v, i) => im[i + 1] = v); waves.set(n, ctx.createPeriodicWave(re, im)); } return waves.get(n); };
  // ── Ausgangskette: Busse → Kompressor → weiche Begrenzung ──
  const clip = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } clip.curve = curve; clip.connect(ctx.destination);
  const post = gain(.72, clip), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22; comp.connect(post);
  const master = gain(1, comp), bus = { master, music: gain(1, master), sfx: gain(1, master), ambient: gain(1, master) }, duck = gain(1, bus.music);
  const conv = ctx.createConvolver(); { const L = Math.floor(sr * 1.7), ir = ctx.createBuffer(2, L, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * (.65 - .5 * t); d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * .012 ? 0 : 1); } } conv.buffer = ir; } conv.connect(gain(.8, master));
  const wetM = gain(.26, conv), wetS = gain(1, conv); bus.music.connect(wetM); const sfxWet = gain(1, wetS); // Hallanteil der Effekte folgt der Effektlautstärke
  const setVol = (k, v, t = .05) => { const g = clamp(+v || 0, 0, 1) ** 2; if (bus[k]) bus[k].gain.setTargetAtTime(g, now(), t); if (k === 'sfx') sfxWet.gain.setTargetAtTime(g, now(), t); };
  for (const k of Object.keys(vols)) { bus[k].gain.value = clamp(vols[k], 0, 1) ** 2; if (k === 'sfx') sfxWet.gain.value = bus[k].gain.value; }
  const purge = t => { for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < t) { const v = voices[i]; if (v.n) try { v.n.disconnect(); } catch { /* bereits getrennt */ } voices.splice(i, 1); } };
  const panner = (p, to) => { if (!ctx.createStereoPanner) return to; const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); n.connect(to); return n; };

  // ── Tonbausteine ──
  const env = (g, t, a, d, v) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + a); g.exponentialRampToValueAtTime(Math.max(1e-4, v * .001), t + Math.max(d, a + .01)); };
  function smp(b, to, t, v, rate = 1, dur = 0) { const s = ctx.createBufferSource(), g = gain(v, to); s.buffer = b; s.playbackRate.value = rate; s.connect(g); s.start(t); const L = b.duration / rate; if (dur && dur < L) { g.gain.setValueAtTime(v, t + dur); g.gain.setTargetAtTime(0, t + dur, .05); s.stop(t + dur + .3); } s.onended = () => g.disconnect(); return t + (dur && dur < L ? dur + .3 : L); }
  const note = (n, f, to, t, v, dur) => { const i = inst(n, f); return smp(i.b, to, t, v, f / i.f, dur); };

  // ══════════ Musik ══════════
  let cur = null, mood = null, region = 'green';
  const deg = (L, d) => { const s = L.scale, n = s.length, o = Math.floor(d / n); return L.root + s[d - o * n] + o * 12; };
  function layer(m) {
    const D = MOOD[m], R = REG[region], g = gain(0, duck), t = now(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(D.vol, t + (D.war ? .5 : 1.8));
    const padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = R.cut * (m === 'night' ? .65 : D.war ? 1.25 : 1); padF.Q.value = .4; padF.connect(g);
    const root = D.war ? (R.root > 50 ? R.root - 12 : R.root) : R.root;
    return { m, D, R, g, padF, root, scale: SC[D.war ? R.war : m === 'night' && R.sc === 'ion' ? 'mix' : R.sc], pr: D.war ? DARK : R.pr, bar: 0, step: 0, next: t + .12, sec: 0, pos: 9, dur: 60 / (D.bpm * (D.war ? 1 : R.sp)) / D.beat };
  }
  function motif(L) { const mk = () => pick(RHY[L.D.bar]).map(([s, l]) => [s, l, pick([-2, -1, -1, 1, 1, 2, 0])]); const a = mk(), b = mk(); return [a, b, a, mk(), a, b, mk(), [[0, L.D.bar, 0]]]; }
  function section(L) { L.sec++; L.prog = pick(L.pr); L.mot = motif(L); L.sing = L.sec === 1 ? L.m === 'menu' : Math.random() < L.D.leadP; L.pat = pick([[0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 2, 4], [0, 1, 2, 4, 3, 2], [0, 2, 4, 3, 1, 2]]); L.dance = L.m === 'day' && Math.random() < .45; }
  function pad(L, t, len, c) { // ein Oszillator je Stimme, gemeinsamer Filter
    const v = .034 * L.D.pad, N = [c, c + 2, c + 4].map(d => { let m = deg(L, d); while (m < 55) m += 12; while (m > 67) m -= 12; return m; }); if (L.D.boss || L.m === 'menu') N.push(N[0] - 12);
    N.forEach((m, i) => { const o = ctx.createOscillator(), g = gain(0, L.padF); o.type = 'sawtooth'; o.frequency.value = mf(m); o.detune.value = (i - 1) * 5; o.connect(g); const a = Math.min(len * .35, L.D.war ? .25 : .9), r = Math.min(1.2, len * .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + len - .05); g.gain.linearRampToValueAtTime(0, t + len + r); o.start(t); o.stop(t + len + r + .02); o.onended = () => g.disconnect(); voices.push({ end: t + len + r }); });
  }
  function lead(L, t, m, len, v, type) {
    const I = LEAD[type], o = ctx.createOscillator(), g = gain(0, L.g), l = ctx.createOscillator(), lg = gain(0, o.detune), d = len * .96; o.setPeriodicWave(wave(type)); o.frequency.value = mf(m); l.frequency.value = 5.1; l.connect(lg); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(I.vib, t + Math.min(.5, d * .7)); o.connect(g);
    const p = I.v * v, a = Math.min(I.a, d * .4); o.detune.setValueAtTime(-22, t); o.detune.linearRampToValueAtTime(0, t + .06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.linearRampToValueAtTime(p * .72, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d + .1); o.start(t); l.start(t); o.stop(t + d + .15); l.stop(t + d + .15); o.onended = () => { g.disconnect(); lg.disconnect(); }; voices.push({ end: t + d + .1 });
  }
  function bass(L, t, m, len, v) { const o = ctx.createOscillator(), g = gain(0, L.g); o.type = 'triangle'; o.frequency.value = mf(m); o.connect(g); env(g.gain, t, .012, len, v); o.start(t); o.stop(t + len + .02); o.onended = () => g.disconnect(); voices.push({ end: t + len }); }
  const drum = (L, n, t, v, r = 1) => voices.push({ end: smp(shot(n), L.g, t, v * rnd(.88, 1), r * rnd(.985, 1.015)) });
  let at = 0; const free = n => { let c = n; for (const v of voices) if (v.end > at) c++; return c <= MAX_VOICES; }; // Stimmen, die zum geplanten Zeitpunkt noch klingen
  function step(L, t) {
    const { D, R } = L, s = L.step, b8 = L.bar % 8; if (s === 0) { if (b8 === 0) section(L); L.c = L.prog[L.bar % 4]; }
    const c = L.c, bar = D.bar * L.dur, low = m => { while (m > 47) m -= 12; while (m < 34) m += 12; return m; };
    if (s === 0 && free(4)) pad(L, t, bar, c);
    if (!D.war) {
      if (free(1) && (s === 0 || (s === D.bar / 2 && L.m !== 'night'))) bass(L, t, low(deg(L, s ? c + 4 : c)), L.dur * D.bar * .5, .17 * D.bass);
      // Zupfbegleitung
      const pi = L.pat[s % 6] , on = L.m === 'night' ? s % 2 === 0 && (s < 6 || Math.random() < .4) : L.m === 'menu' ? true : (L.bar + s) % 12 !== 11 && (s % 3 !== 2 || Math.random() < .6);
      if (on && free(1)) { const T = [c, c + 2, c + 4, c + 7, c + 9][pi]; let m = deg(L, T) + 12; if (m > 84) m -= 12; voices.push({ end: note(R.arp, mf(m), L.g, t + rnd(.008), (s % D.beat ? .1 : .15) * D.arp, 1.4) }); }
      if (L.m === 'day' && b8 === 7 && s >= 6 && free(1)) voices.push({ end: note(R.arp, mf(deg(L, 7 + s - 6) + 12), L.g, t, .09, 1.2) }); // Auftakt-Lauf
      if (L.dance) { if (s % 6 === 0) drum(L, 'tom', t, .1, .8); else if (s % 6 === 4) drum(L, 'tom', t, .045, 1.35); if (s % 3 === 2) drum(L, 'shaker', t, .035); }
    } else {
      const acc = s % 4 === 0;
      if (s % 2 === 0 && free(1)) bass(L, t, low(deg(L, s === 14 ? c + 4 : c)), L.dur * 1.9, (acc ? .2 : .13) * D.bass);
      // Streicher-Ostinato
      const P = D.boss ? [0, 0, 7, 0, 0, 5, 0, 4, 0, 0, 7, 0, 8, 7, 5, 4] : [0, 0, 4, 0, 2, 0, 4, 0, 0, 0, 4, 0, 5, 4, 2, 4]; if ((s % 2 === 0 || D.boss || s > 11) && free(1)) { const o = ctx.createOscillator(), g = gain(0, L.padF); let m = deg(L, c + P[s]); while (m < 50) m += 12; while (m > 72) m -= 12; o.type = 'sawtooth'; o.frequency.value = mf(m); o.connect(g); env(g.gain, t, .008, L.dur * 1.5, acc ? .085 : .055); o.start(t); o.stop(t + L.dur * 1.6); o.onended = () => g.disconnect(); voices.push({ end: t + L.dur * 1.6 }); }
      const K = D.boss ? [1, 0, 0, .5, 0, 0, .8, 0, 1, 0, .5, 0, .8, 0, .6, .6] : [1, 0, 0, 0, 0, 0, .7, 0, .9, 0, 0, .5, 0, 0, .6, 0]; if (K[s]) drum(L, 'taiko', t, K[s] * .34); if (s === 4 || s === 12) drum(L, 'snare', t, .13); if (s % 2 && Math.random() < .5) drum(L, 'tom', t, .07, rnd(.95, 1.2)); if (b8 % 4 === 3 && s > 11) drum(L, 'tom', t, .12 + (s - 11) * .025, 1.35 - (s - 12) * .13); if (s === 0 && b8 % 4 === 0) drum(L, 'cym', t, .09); if (s % 4 === 2) drum(L, 'shaker', t, .045);
      if (D.boss && s === 0 && L.bar % 2 === 0 && free(2)) { lead(L, t, low(deg(L, c)) + 24, bar * 1.8, .8, 'choir'); lead(L, t, low(deg(L, c + 4)) + 24, bar * 1.8, .7, 'choir'); }
    }
    // Melodie: Motive, betonte Töne auf Akkordtöne gezogen
    if (L.sing) for (const [q, l, dl] of L.mot[b8]) if (q === s) {
      let d = L.pos + dl; if (s % (D.bar / 2) === 0) { let best = d, bd = 9; for (let k = -1; k < 4; k++) for (const x of [0, 2, 4]) { const y = c + x + k * 7, e = Math.abs(y - d) + (y === L.pos ? .5 : 0); if (e < bd) { bd = e; best = y; } } d = best; } d = clamp(d, 5, 15); L.pos = d;
      if (free(1)) { let m = deg(L, d) + 12; const top = D.war ? 76 : 86; while (m > top) m -= 12; lead(L, t, m, l * L.dur, D.lead * (s ? .85 : 1), D.war ? (L.D.boss || Math.random() < .8 ? 'horn' : R.lead) : R.lead); if (Math.random() < .12 && l > 3 && !D.war && free(1)) voices.push({ end: note(R.arp, mf(m + 12), L.g, t + l * L.dur * .5, .06, 1) }); }
    }
    if (++L.step >= D.bar) { L.step = 0; L.bar++; }
  }
  function fade(L, d) { const t = now(), g = L.g.gain; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); } g.setTargetAtTime(0, t, d / 3.5); dying.push({ L, end: t + d + .6 }); }
  const dying = [];
  function restart(d) { if (cur) fade(cur, d); cur = mood ? layer(mood) : null; }
  function setMood(m) { if (!MOOD[m] || m === mood) return; const war = MOOD[m].war; mood = m; restart(war ? .8 : 2.2); }
  function setRegion(id) { if (!REG[id] || id === region) return; region = id; if (cur) restart(2.2); amb(); }

  // ══════════ Ambiente ══════════
  const loops = {}; let weather = 'clear', nextBird = 0, nextCrick = 0, nextDrip = 0, nextThunder = 0, ambOn = false;
  /** Dauerschleife mit Filter und langsamer Schwankung; wird bei Pegel 0 abgebaut */
  function loop(id, b, type, f, q, v, lfo, depth, rate = 1) {
    let l = loops[id]; if (v <= 0) { if (l) { l.g.gain.setTargetAtTime(0, now(), .7); const t = now() + 4; l.s.stop(t); l.o.stop(t); l.s.onended = () => { l.g.disconnect(); l.am.disconnect(); }; delete loops[id]; } return; }
    if (!l) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), am = gain(1), g = gain(0, bus.ambient), o = ctx.createOscillator(), og = gain(depth, am.gain); s.buffer = shot(b); s.loop = true; s.connect(fl); fl.connect(am); am.connect(g); o.connect(og); o.start(); s.start(now(), rnd(1)); l = loops[id] = { s, fl, am, g, o, og }; fl.type = type; }
    l.s.playbackRate.value = rate; l.o.frequency.value = lfo; l.og.gain.value = depth; l.fl.frequency.setTargetAtTime(f, now(), 1); l.fl.Q.value = q; l.g.gain.setTargetAtTime(v, now(), 1.2);
  }
  function amb() {
    if (!ambOn) return; const R = REG[region], w = weather;
    loop('waves', 'brown', 'lowpass', 620, .3, .1 * R.wave * (w === 'storm' ? 1.7 : 1), .11, .55);
    const W = { clear: .05 * R.wind, fog: .05 + .04 * R.wind, rain: .06, storm: .26, snow: .13, sand: .22 }[w]; loop('wind', 'brown', 'bandpass', { storm: 420, snow: 640, sand: 900, fog: 260 }[w] || 380, { snow: 1.6, sand: 1.1 }[w] || .8, W * 2.2, w === 'storm' ? .23 : .13, .5, w === 'sand' ? 1.8 : 1.25);
    loop('rain', 'rain', 'highpass', w === 'storm' ? 380 : 700, .3, w === 'storm' ? .5 : w === 'rain' ? .34 : 0, .07, .12); loop('rumble', 'brown', 'lowpass', 95, .8, .22 * (R.rumble || 0), .19, .45, .6);
  }
  const wetNow = () => weather === 'rain' || weather === 'storm';
  function bird(t) { // Tonfolge auf einem einzigen Oszillator
    const o = ctx.createOscillator(), g = gain(0), p = panner(rnd(-.8, .8), bus.ambient), f = rnd(2300, 4100), n = 2 + (rnd(5) | 0), k = pick([0, 1, 2]), v = rnd(.012, .034); g.connect(p); let x = t; for (let i = 0; i < n; i++) { const d = k === 2 ? .045 : rnd(.07, .13), a = f * (k === 1 ? 1 + i * .06 : rnd(.92, 1.12)); o.frequency.setValueAtTime(a * (k ? .84 : 1.2), x); o.frequency.exponentialRampToValueAtTime(a * (k === 1 ? 1.18 : .95), x + d); g.gain.setValueAtTime(0, x); g.gain.linearRampToValueAtTime(v, x + d * .3); g.gain.linearRampToValueAtTime(0, x + d); x += d + (k === 2 ? .03 : rnd(.03, .1)); } o.connect(g); o.start(t); o.stop(x + .02); o.onended = () => { g.disconnect(); if (p !== bus.ambient) p.disconnect(); };
  }
  function owl(t) { for (const [d, l] of [[0, .18], [.32, .5]]) { const o = ctx.createOscillator(), g = gain(0, bus.ambient); o.frequency.setValueAtTime(395, t + d); o.frequency.linearRampToValueAtTime(350, t + d + l); o.connect(g); g.connect(sfxWet); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.028, t + d + .06); g.gain.linearRampToValueAtTime(0, t + d + l); o.start(t + d); o.stop(t + d + l + .02); o.onended = () => g.disconnect(); } }
  function ambient(t) {
    const R = REG[region], night = mood === 'night', calm = mood === 'day' || mood === 'menu';
    if (calm && t > nextBird) { nextBird = t + rnd(1.2, 5) / Math.max(.15, R.birds) * (weather === 'clear' ? 1 : 3); if (R.birds > 0 && !wetNow()) bird(t + .05); }
    if (night && !wetNow() && weather !== 'snow' && t > nextCrick) { nextCrick = t + rnd(.55, 1.3); if (R.crick) smp(shot('cricket'), bus.ambient, t + .03, rnd(.015, .035) * R.crick, rnd(.94, 1.06)); if (R.crick && Math.random() < .03) owl(t + .2); }
    if (R.drip && t > nextDrip) { nextDrip = t + rnd(1, 4.5); const g = gain(1, bus.ambient), f = rnd(700, 1500); g.connect(sfxWet); const o = ctx.createOscillator(), e = gain(0, g); o.frequency.setValueAtTime(f, t + .05); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + .12); o.connect(e); env(e.gain, t + .05, .004, .16, .03 * R.drip); o.start(t + .05); o.stop(t + .24); o.onended = () => { e.disconnect(); g.disconnect(); }; }
    if (weather === 'storm' && t > nextThunder) { if (nextThunder) play('thunder', { vol: rnd(.3, .65), rate: rnd(.8, 1.1), pan: rnd(-.7, .7) }, true); nextThunder = t + rnd(7, 18); }
  }

  // ══════════ Soundeffekte ══════════
  function play(name, { vol = 1, rate = 1, pan = 0 } = {}, toAmb = false) {
    const F = SFX[name]; if (!F) return false; const t0 = now(); if (t0 - (last[name] ?? -9) < MIN_GAP) return false; purge(t0);
    const n = voices.filter(v => v.sfx).length, big = F.big; // Fanfaren haben Vorrang
    if (!big && (n >= MAX_SFX || voices.length >= MAX_VOICES)) return false; last[name] = t0;
    vol = clamp(+vol || 0, 0, 2); rate = clamp(+rate || 1, .25, 4); const out = gain(vol * (F.v ?? 1)), p = pan ? panner(pan, toAmb ? bus.ambient : bus.sfx) : toAmb ? bus.ambient : bus.sfx; out.connect(p); const w = F.wet ?? .1, wg = w ? gain(w, sfxWet) : null; if (wg) out.connect(wg);
    const t = t0 + .005, r = rate; let end = t; const mark = e => { end = Math.max(end, e); }; let R0 = REG[region].root % 12; R0 = 60 + (R0 > 7 ? R0 - 12 : R0);
    const S = {
      key: R0,
      /** Oszillator: Frequenz f0→f1. o: {a Anstieg, sw Gleitzeit, fm:[Hz, Hub], lp} */
      tone(type, f0, f1, at, d, v, o = {}) { const T = t + at / r, D = d / r, x = ctx.createOscillator(), g = gain(0, out); if (LEAD[type]) x.setPeriodicWave(wave(type)); else x.type = type; x.frequency.setValueAtTime(f0 * r, T); if (f1 !== f0) x.frequency.exponentialRampToValueAtTime(Math.max(10, f1 * r), T + (o.sw ? o.sw / r : D)); let e = x; if (o.lp) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp * r; q.Q.value = o.q ?? 1; x.connect(q); e = q; } e.connect(g); if (o.fm) { const m = ctx.createOscillator(), mg = gain(o.fm[1] * r, x.frequency); m.frequency.value = o.fm[0] * r; m.connect(mg); m.start(T); m.stop(T + D + .05); m.onended = () => mg.disconnect(); } env(g.gain, T, (o.a ?? .004) / r, D, v); x.start(T); x.stop(T + D + .05); x.onended = () => g.disconnect(); mark(T + D + .05); },
      /** Gefiltertes Rauschen: Filterfrequenz f0→f1 */
      noise(type, f0, f1, q, at, d, v, o = {}) { const T = t + at / r, D = d / r, x = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = gain(0, out), lim = sr * .45; x.buffer = shot('noise'); x.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(Math.min(lim, f0 * r), T); if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(clamp(f1 * r, 20, lim), T + D); x.connect(fl); fl.connect(g); env(g.gain, T, (o.a ?? .003) / r, D, v); x.start(T, rnd(1.5)); x.stop(T + D + .05); x.onended = () => g.disconnect(); mark(T + D + .05); },
      hit(b, at, v, k = 1, d = 0) { mark(smp(shot(b), out, t + at / r, v, k * r, d)); },
      str(i, m, at, v, d = 0) { mark(note(i, mf(m) * r, out, t + at / r, v, d)); },
      /** Bläserton mit weichem Verlauf */
      brass(m, at, d, v, type = 'horn') { const T = t + at / r, D = d / r, x = ctx.createOscillator(), g = gain(0, out), f = mf(m) * r; x.setPeriodicWave(wave(type)); x.frequency.setValueAtTime(f * .97, T); x.frequency.linearRampToValueAtTime(f, T + .06); x.connect(g); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + Math.min(.06, D * .3)); g.gain.linearRampToValueAtTime(v * .75, T + D * .75); g.gain.linearRampToValueAtTime(0, T + D); x.start(T); x.stop(T + D + .02); x.onended = () => g.disconnect(); mark(T + D); },
    };
    F.f(S); voices.push({ end: end + .05, sfx: true, n: out }); if (wg || p !== bus.sfx) { const tail = voices[voices.length - 1].n; tail.disconnect = (d => () => { d.call(tail); if (wg) wg.disconnect(); if (p !== bus.sfx && p !== bus.ambient) p.disconnect(); })(tail.disconnect); }
    if (F.duck) { const g = duck.gain, x = now(); g.cancelScheduledValues(x); g.setTargetAtTime(.3, x, .08); g.setTargetAtTime(1, x + F.duck / r, .7); }
    return true;
  }
  /** Takt der Engine: plant Musik bis until voraus */
  function tick(until = now() + LOOKAHEAD) {
    const t = now(); purge(t); for (let i = dying.length - 1; i >= 0; i--) if (dying[i].end < t) { dying[i].L.g.disconnect(); dying[i].L.padF.disconnect(); dying.splice(i, 1); }
    if (cur) { if (cur.next < t - .05) cur.next = t + .05; let n = 0; while (cur.next < until && n++ < 4000) { at = cur.next; step(cur, at); cur.next += cur.dur; } }
    if (ambOn) ambient(t);
  }
  return { ctx, setVol, setMood, setRegion, play, tick, setWeather(w) { weather = ['clear', 'rain', 'storm', 'snow', 'fog', 'sand'].includes(w) ? w : 'clear'; if (weather === 'storm') nextThunder = now() + rnd(2, 5); amb(); }, startAmbient() { ambOn = true; amb(); }, get voices() { return voices.length; }, output: clip };
}

// ══════════ Rezepte ══════════ v: Pegel, wet: Hall, duck: Musik absenken (s), big: ignoriert Stimmenlimit
const chord = (S, i, notes, at, gap, v, d) => notes.forEach((n, q) => S.str(i, S.key + n, at + q * gap, v, d));
const SFX = {
  click: { wet: .03, f: S => { S.tone('sine', 1150, 620, 0, .05, .22); S.noise('bandpass', 2600, 1800, 1.5, 0, .025, .16); } },
  open: { wet: .12, f: S => { S.noise('bandpass', 500, 2600, .9, 0, .17, .16, { a: .06 }); S.str('harp', S.key + 7, .02, .2, .5); S.str('harp', S.key + 12, .08, .2, .6); } },
  close: { wet: .08, f: S => { S.noise('bandpass', 2200, 420, .9, 0, .15, .15, { a: .02 }); S.str('harp', S.key + 12, 0, .17, .3); S.str('harp', S.key + 7, .06, .17, .4); } },
  tab: { wet: .04, f: S => { S.str('mallet', S.key + 12, 0, .26, .3); S.noise('highpass', 3000, 3000, .5, 0, .02, .06); } },
  error: { wet: .04, f: S => { S.tone('square', 196, 185, 0, .13, .13, { lp: 900 }); S.tone('square', 147, 139, .13, .2, .14, { lp: 800 }); } },
  buy: { wet: .1, f: S => { S.hit('clang', 0, .13, 2.5, .15); S.hit('clang', .06, .15, 3.1, .3); S.str('harp', S.key + 16, .05, .22, .7); S.str('harp', S.key + 19, .11, .22, .8); } },
  upgrade: { wet: .22, f: S => { chord(S, 'harp', [0, 4, 7, 12, 16], 0, .055, .26, 1.1); S.noise('bandpass', 700, 5200, 1.4, 0, .45, .11, { a: .3 }); S.str('bell', S.key + 24, .3, .16); S.hit('taiko', 0, .22, 1.3); } },
  levelup: { wet: .28, duck: .9, f: S => { [0, 4, 7, 12].forEach((n, i) => S.brass(S.key + n, i * .1, i === 3 ? .75 : .14, .13)); S.brass(S.key + 7, .3, .75, .09); chord(S, 'bell', [12, 16, 19, 24], .3, .07, .17); S.noise('highpass', 4000, 8000, .7, .28, .7, .06, { a: .15 }); } },
  build: { wet: .1, f: S => { for (let i = 0; i < 3; i++) { S.noise('bandpass', 900 + i * 120, 400, 2.5, i * .13, .08, .42); S.tone('triangle', 210 + i * 24, 110, i * .13, .1, .36); } S.hit('clang', .39, .12, 1.4, .3); S.str('harp', S.key + 12, .42, .2, .8); } },
  place: { wet: .1, f: S => { S.tone('sine', 150, 52, 0, .24, .6); S.noise('lowpass', 1500, 220, .7, 0, .2, .4); S.noise('bandpass', 2400, 1400, 1, .03, .12, .08); } },
  sell: { wet: .1, f: S => { S.noise('lowpass', 1600, 300, .6, 0, .18, .28); for (let i = 0; i < 4; i++) S.hit('clang', .07 + i * .055, .13, 3.4 - i * .28, .16); } },
  coin: { wet: .08, f: S => { S.tone('square', 1318, 1318, 0, .06, .05, { lp: 5200 }); S.tone('square', 1760, 1760, .055, .24, .055, { lp: 5200 }); S.hit('clang', 0, .1, 3.5, .2); } },
  collect: { wet: .1, f: S => { S.tone('sine', 620, 1240, 0, .12, .2); S.str('mallet', S.key + 19, .04, .24, .4); S.str('mallet', S.key + 24, .1, .22, .5); } },
  chest: { wet: .25, duck: .8, f: S => { S.tone('sawtooth', 95, 150, 0, .34, .1, { lp: 700, fm: [23, 22], a: .08 }); S.noise('bandpass', 700, 380, 4, 0, .3, .12, { a: .1 }); S.hit('tom', .3, .26, .8); chord(S, 'harp', [0, 4, 7, 11, 12, 16, 19, 24], .34, .055, .2, 1.4); for (let i = 0; i < 5; i++) S.hit('clang', .5 + i * .07, .07, 2.8 + (i % 3) * .4, .2); } },
  reward: { wet: .26, f: S => { chord(S, 'bell', [7, 12, 16, 19], 0, .085, .2); chord(S, 'harp', [12, 16, 19, 24], .02, .085, .18, 1.2); S.noise('highpass', 5000, 9000, .7, .1, .5, .045, { a: .2 }); } },
  research: { wet: .35, f: S => { chord(S, 'glass', [0, 7, 14, 18, 21], 0, .1, .2); S.tone('sine', 220, 880, 0, .7, .08, { a: .3 }); S.noise('bandpass', 1200, 4200, 5, .1, .7, .09, { a: .35 }); } },
  hammer: { wet: .12, f: S => { S.hit('clang', 0, .3, rnd(1.55, 1.75), .5); S.noise('highpass', 3500, 3500, .5, 0, .03, .2); S.tone('triangle', 330, 200, 0, .06, .24); } },
  chop: { wet: .06, f: S => { S.noise('bandpass', 1300, 520, 1.8, 0, .07, .55); S.tone('triangle', 270, 120, 0, .1, .42); S.noise('highpass', 2600, 2600, .6, .01, .04, .1); } },
  mine: { wet: .14, f: S => { S.hit('clang', 0, .19, rnd(2.1, 2.4), .3); S.noise('bandpass', 2200, 900, 1.5, 0, .06, .34); S.noise('lowpass', 900, 400, .7, .05, .16, .13); } },
  arrow: { wet: .04, v: .8, f: S => { S.noise('bandpass', 1400, 3600, 2.6, 0, .13, .3, { a: .02 }); S.tone('triangle', 420, 170, 0, .07, .2); } },
  cannon: { wet: .2, f: S => { S.tone('sine', 145, 36, 0, .42, .78); S.noise('lowpass', 2600, 160, .7, 0, .4, .62); S.noise('highpass', 2400, 1800, .6, 0, .05, .2); } },
  fireball: { wet: .14, f: S => { S.noise('bandpass', 380, 1500, 1, 0, .4, .5, { a: .08 }); S.noise('lowpass', 700, 260, .8, .06, .45, .36, { a: .06 }); S.tone('sawtooth', 160, 74, 0, .35, .1, { lp: 600, fm: [31, 26] }); } },
  ice: { wet: .3, f: S => { for (let i = 0; i < 5; i++) S.str('glass', 88 + pick([0, 3, 5, 7, 10]) + i, i * .035, .13, .4); S.noise('highpass', 6500, 3200, 1, 0, .26, .15); S.noise('bandpass', 3600, 5200, 7, .02, .3, .12, { a: .05 }); } },
  lightning: { wet: .22, f: S => { S.noise('highpass', 5200, 900, .8, 0, .1, .5); S.tone('sawtooth', 1900, 90, 0, .16, .2, { fm: [87, 620] }); for (let i = 0; i < 3; i++) S.noise('bandpass', rnd(2000, 5000), 1200, 2, .07 + i * .05, .05, .3); S.tone('sine', 110, 42, .02, .3, .34); } },
  holy: { wet: .42, f: S => { for (const n of [0, 7, 12, 16]) S.tone('choir', mf(S.key + n), mf(S.key + n), 0, .95, .07, { a: .12 }); chord(S, 'bell', [24, 28, 31], 0, .06, .13); S.noise('highpass', 6000, 9000, .7, 0, .6, .045, { a: .2 }); } },
  arcane: { wet: .3, f: S => { S.tone('sine', 330, 990, 0, .3, .24, { fm: [66, 210], a: .02 }); S.tone('triangle', 1480, 370, .06, .3, .12, { fm: [13, 70] }); S.noise('bandpass', 1800, 5200, 6, 0, .3, .14, { a: .08 }); } },
  sword: { wet: .1, f: S => { S.noise('bandpass', 1100, 4200, 1.8, 0, .11, .25, { a: .03 }); S.hit('clang', .055, .21, rnd(2.2, 2.7), .35); S.noise('highpass', 5000, 5000, .6, .055, .04, .13); } },
  hit: { wet: .05, f: S => { S.noise('lowpass', 1900, 320, .8, 0, .09, .5); S.tone('sine', 190, 70, 0, .12, .5); } },
  crit: { wet: .16, f: S => { S.noise('lowpass', 3400, 300, .8, 0, .15, .55); S.tone('sine', 230, 48, 0, .24, .62); S.hit('clang', .01, .26, 1.9, .5); S.tone('square', 880, 1760, .02, .12, .05, { lp: 5000 }); } },
  explosion: { wet: .28, f: S => { S.tone('sine', 118, 27, 0, .75, .8); S.noise('lowpass', 3800, 90, .6, 0, .95, .72); S.noise('bandpass', 900, 260, .8, .06, .6, .24); for (let i = 0; i < 4; i++) S.noise('bandpass', rnd(900, 2600), 500, 3, .18 + i * .09, .05, .14); } },
  death: { wet: .12, f: S => { S.tone('sawtooth', 235, 68, 0, .36, .19, { lp: 950, fm: [19, 24] }); S.noise('bandpass', 750, 260, 1.3, .02, .34, .24); S.tone('sine', 120, 45, .2, .22, .3); } },
  roar: { wet: .34, big: true, f: S => { S.tone('sawtooth', 78, 124, 0, 1.25, .3, { lp: 720, q: 3, fm: [27, 32], a: .18, sw: .4 }); S.tone('sawtooth', 121, 56, .1, 1.2, .24, { lp: 1250, q: 4, fm: [41, 38], a: .15 }); S.noise('bandpass', 520, 300, 1.2, .03, 1.2, .44, { a: .2 }); S.noise('bandpass', 1700, 900, 2, .1, .9, .13, { a: .25 }); } },
  growl: { wet: .14, f: S => { S.tone('sawtooth', 88, 62, 0, .58, .28, { lp: 520, q: 4, fm: [24, 27], a: .08 }); S.noise('bandpass', 420, 260, 2, 0, .55, .2, { a: .1 }); } },
  horn: { wet: .4, big: true, duck: 1.6, f: S => { for (const [n, v] of [[-12, .17], [-5, .13]]) S.brass(S.key + n, 0, .55, v); for (const [n, v] of [[-12, .15], [-5, .15], [0, .15], [-24, .15]]) S.brass(S.key + n, .5, 1.5, v); S.hit('taiko', 0, .32, .9); S.hit('taiko', .5, .5, .85); } },
  victory: { wet: .34, big: true, duck: 2.6, f: S => { [[7, 0, .16], [7, .17, .1], [7, .3, .16], [12, .47, .42], [9, .9, .2], [11, 1.1, .2], [12, 1.32, 1.35]].forEach(([n, a, d]) => S.brass(S.key + n, a, d, .15)); for (const n of [0, 4, 7]) S.brass(S.key + n, 1.32, 1.4, .09); S.brass(S.key - 12, 1.32, 1.4, .13); S.hit('taiko', .47, .34); S.hit('taiko', 1.32, .5); S.hit('cym', 1.32, .17); chord(S, 'bell', [12, 16, 19, 24], 1.4, .09, .12); } },
  defeat: { wet: .38, big: true, duck: 2.6, f: S => { [[7, 0, .5], [5, .48, .5], [3, .96, .55], [2, 1.5, 1.5]].forEach(([n, a, d]) => S.brass(S.key + n - 5, a, d, .14)); for (const n of [-17, -10, -14]) S.brass(S.key + n, 1.5, 1.6, .1, 'choir'); S.hit('taiko', 0, .32, .75); S.hit('taiko', 1.5, .5, .62); } },
  boss: { wet: .42, big: true, duck: 2.4, f: S => { S.hit('taiko', 0, .62, .7); S.hit('taiko', .42, .4, .75); S.hit('taiko', .62, .66, .62); for (const n of [-24, -12, -11, -6]) S.brass(S.key + n, .62, 1.7, .13); S.tone('sawtooth', 58, 41, .62, 1.7, .22, { lp: 420, fm: [6, 5], a: .1 }); S.noise('lowpass', 420, 110, .7, .6, 1.5, .4, { a: .1 }); S.hit('cym', .62, .17, .7); } },
  heal: { wet: .32, f: S => { chord(S, 'harp', [7, 12, 14, 19], 0, .075, .2, 1); S.tone('sine', 523, 784, 0, .55, .12, { a: .16 }); S.noise('bandpass', 2600, 4600, 3, .05, .5, .05, { a: .22 }); } },
  ult: { wet: .4, big: true, duck: 1.2, f: S => { S.noise('bandpass', 260, 5200, 1.2, 0, .55, .34, { a: .5 }); S.tone('sawtooth', 82, 660, 0, .55, .15, { lp: 2400, a: .45 }); S.tone('sine', 135, 30, .54, .95, .78); S.noise('lowpass', 5200, 130, .6, .54, .95, .5); for (const n of [0, 7, 12]) S.brass(S.key + n, .55, .95, .11); S.hit('cym', .54, .22); } },
  summon: { wet: .38, f: S => { S.tone('sine', 98, 392, 0, .7, .24, { fm: [9, 26], a: .3 }); for (const n of [0, 3, 7]) S.tone('choir', mf(S.key + n), mf(S.key + n), .14, .85, .06, { a: .3 }); S.noise('bandpass', 420, 2700, 3, 0, .7, .2, { a: .45 }); S.str('bell', S.key + 12, .62, .2); S.hit('tom', .62, .3, .75); } },
  prestige: { wet: .5, big: true, duck: 3.6, f: S => { S.noise('bandpass', 200, 7000, 1, 0, 1.3, .24, { a: 1.2 }); S.tone('sine', 65, 262, 0, 1.3, .26, { a: 1 }); for (const n of [-12, 0, 4, 7, 12, 16]) S.tone('choir', mf(S.key + n), mf(S.key + n), 1.2, 2.7, .065, { a: .25 }); chord(S, 'harp', [0, 4, 7, 12, 16, 19, 24, 28, 31], 1.2, .08, .17, 1.8); chord(S, 'bell', [12, 19, 24], 1.25, .24, .15); S.hit('taiko', 1.2, .6, .7); S.hit('cym', 1.2, .22); for (const n of [0, 7]) S.brass(S.key + n, 1.2, 1.9, .1); } },
  thunder: { wet: .42, v: .9, f: S => { S.noise('highpass', 2400, 700, .6, 0, .12, .34); S.noise('lowpass', 1300, 75, .6, .02, 2.2, .72, { a: .03 }); S.noise('lowpass', 240, 60, .9, .35, 2.1, .52, { a: .35 }); S.tone('sine', 66, 28, .03, 1.5, .5, { a: .05 }); } },
  meteor: { wet: .34, big: true, f: S => { S.noise('bandpass', 2600, 340, 1.6, 0, .75, .36, { a: .5 }); S.tone('sine', 920, 130, 0, .72, .1, { a: .4 }); S.tone('sine', 112, 24, .7, 1.1, .85); S.noise('lowpass', 3300, 80, .6, .7, 1.2, .72); for (let i = 0; i < 4; i++) S.noise('bandpass', rnd(700, 2000), 400, 3, .95 + i * .11, .07, .15); } },
  portal: { wet: .45, f: S => { S.tone('sine', 140, 420, 0, .9, .2, { fm: [5.5, 34], a: .3 }); S.tone('triangle', 213, 633, 0, .9, .1, { fm: [7.3, 48], a: .3 }); S.noise('bandpass', 320, 3300, 5, 0, .95, .28, { a: .55 }); S.str('glass', S.key + 18, .5, .15); S.str('glass', S.key + 24, .62, .15); } },
  notify: { wet: .2, f: S => { S.str('bell', S.key + 12, 0, .23, .7); S.str('bell', S.key + 19, .12, .23, 1); } },
  achievement: { wet: .32, big: true, duck: 1.4, f: S => { [[0, 0, .1], [4, .1, .1], [7, .2, .1], [12, .3, .85]].forEach(([n, a, d]) => S.brass(S.key + n, a, d, .13)); for (const n of [4, 7]) S.brass(S.key + n, .3, .85, .08); chord(S, 'bell', [12, 16, 19, 24, 28], .32, .075, .15); S.hit('tom', .3, .32); S.hit('cym', .3, .11, 1.2); } },
};
export const SFX_NAMES = Object.keys(SFX), MOOD_NAMES = Object.keys(MOOD), AUDIO_REGIONS = Object.keys(REG);

// ══════════ Öffentliche Schnittstelle: wirft nie, vor init() werden Einstellungen nur gemerkt ══════════
const state = { vol: { master: .9, music: .7, sfx: .85, ambient: .7 }, mood: 'menu', region: 'green', weather: 'clear', held: false };
let E = null, timer = 0;
const safe = fn => (...a) => { try { return fn(...a); } catch (e) { if (!safe.warned) { safe.warned = true; console.warn('Audio:', e && e.message); } } };
const run = () => { if (!timer) timer = setInterval(safe(() => { if (E && E.ctx.state === 'running') E.tick(); }), 100); };
const wake = () => { const c = E && E.ctx; if (c && c.state !== 'running' && c.state !== 'closed') { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } };
export const audio = {
  init: safe(() => {
    if (E) { if (!state.held) wake(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; const ctx = new C();
    { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } // iOS-Freischaltung
    E = createEngine(ctx, state.vol); E.setRegion(state.region); E.setWeather(state.weather); E.setMood(state.mood); E.startAmbient(); state.held = false; wake(); run();
  }),
  setVolume: safe((kind, v) => { if (!(kind in state.vol)) return; state.vol[kind] = clamp(+v || 0, 0, 1); if (E) E.setVol(kind, state.vol[kind]); }),
  setMood: safe(m => { if (!MOOD[m]) return; state.mood = m; if (E) E.setMood(m); }),
  setRegion: safe(id => { if (!REG[id]) return; state.region = id; if (E) E.setRegion(id); }),
  setWeather: safe(w => { if (w === state.weather) return; state.weather = w; if (E) E.setWeather(w); }),
  play: safe((name, o) => { if (E && E.ctx.state === 'running') E.play(name, o || {}); }),
  suspend: safe(() => { state.held = true; clearInterval(timer); timer = 0; if (E && E.ctx.state === 'running') { const p = E.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }),
  resume: safe(() => { state.held = false; if (E) { wake(); run(); } }),
  /** Diagnose für Tests */
  get engine() { return E; },
};
