// Spielstand: Aufbau + Migration. Neue Felder nur hier ergänzen (migrate füllt fehlende Felder auf).
import { RES_IDS } from '../data/resources.js';
import { UNIT_IDS } from '../data/units.js';
import { safe } from './num.js';
export const SAVE_VERSION = 1;
export function newWorld() { return { b: [], uid: 1, wave: 0, best: 0, wallLvl: 1, blueprint: [], fails: 0, rate: null, init: false }; }
export function newState(name = 'Königreich') {
  const res = {}; for (const r of RES_IDS) res[r] = 0;
  Object.assign(res, { gold: 60, wood: 90, stone: 40, food: 60 });
  const units = {}; for (const u of UNIT_IDS) units[u] = { n: 0, lvl: 1, x: null, z: null };
  return {
    v: SAVE_VERSION, name, created: Date.now(), last: Date.now(), res, pop: 3, happy: 55, up: {}, research: {}, era: 1, boons: {}, boonOffer: null, rerolls: 0,
    region: 'green', regions: { green: 1 }, worlds: { green: newWorld() }, units, formation: 'ring', stance: 'def',
    heroes: {}, team: [], items: [], nextItem: 1, summons: 0,
    ach: {}, main: 0, side: [], sideSeed: 1, stats: {}, run: { start: 0, best: 0, researched: 0 }, best: 0,
    prest: { n: [0, 0, 0, 0], best: [0, 0, 0, 0] }, clock: { phase: 'day', t: 0, waveOn: false }, market: { mul: {}, t: 0, rules: {} },
    auto: { collect: true, wave: false, train: true, up: true, trade: false, upg: true, ult: true, research: true, exp: true, boon: false, salvage: false, chest: true, build: true, salvageBelow: 2, upReserve: .5 },
    exped: [], event: null, evT: 60, chests: [], chT: 40, secrets: {}, vill: [], blueprintOn: true, tut: 0, seen: {},
    set: { quality: 'auto', music: .5, sfx: .7, ambient: .5, master: .8, speed: 1, numbers: 'suffix', dmgNumbers: true, shake: true, cinema: false, bossCam: true, weather: true, buy: 1, resAll: false },
  };
}
const merge = (d, s) => { for (const k in d) { if (!(k in s)) s[k] = d[k]; else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) merge(d[k], s[k]); else if (typeof d[k] === 'number' && (typeof s[k] !== 'number' || s[k] !== s[k] || !isFinite(s[k]))) s[k] = d[k]; } return s; };
/** Bringt alte/teilweise Spielstände auf den aktuellen Stand, ohne Daten zu verwerfen. */
export function migrate(s) {
  if (!s || typeof s !== 'object' || !s.res || !s.worlds) throw new Error('Kein gültiger Spielstand');
  merge(newState(s.name), s);
  for (const r in s.worlds) merge(newWorld(), s.worlds[r]);
  for (const r in s.res) s.res[r] = Math.max(0, safe(s.res[r]));
  if (!s.worlds[s.region]) s.region = 'green';
  if (!s.worlds.green) s.worlds.green = newWorld();
  s.v = SAVE_VERSION; return s;
}
