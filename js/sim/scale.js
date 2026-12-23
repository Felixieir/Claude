// Alle Skalierungsformeln an einem Ort (siehe BALANCING.md)
import { powSafe, safe } from '../core/num.js';
import { TUNE } from '../data/tune.js'; import { milesReached } from '../data/buildings.js';
/** log10 des Gegner-HP-Multiplikators; ab Welle 4000 gedämpft → nie über ~1e290 */
export const HP_G = Math.log10(TUNE.hp);
export function hpLog(w) { const early = Math.min(w, 60) * .012 + Math.max(0, Math.min(w, TUNE.midTo) - 25) * TUNE.mid; const x = (w - 1) * HP_G + early; return x < 170 ? x : 170 + 105 * (1 - Math.exp(-(x - 170) / 105)); }
export const hpScale = w => powSafe(10, hpLog(w));
export const dmgScale = w => powSafe(10, hpLog(w) * .86);
export const goldScale = w => powSafe(10, hpLog(w) * .9);
export const waveCount = w => Math.round(Math.min(6 + w * .75, 34) + Math.min(w / 40, 16));
export const unitPow = l => (1 + .22 * (l - 1)) * powSafe(1.6, Math.floor(l / 10));
export const towerPow = l => (1 + .25 * (l - 1)) * powSafe(1.75, milesReached(l)) * powSafe(1.02, l - 1);
export const heroPow = (lvl, stars) => (1 + .15 * (lvl - 1)) * powSafe(1.055, lvl - 1) * (1 + .6 * stars);
export const heroXpNeed = lvl => safe(30 * powSafe(1.13, lvl - 1) * lvl);
export const crownsFor = w => w < 50 ? 0 : Math.floor(10 * Math.pow(w / 50, 1.6) * powSafe(1.0105, w - 50));
export const starsFor = w => w < 250 ? 0 : Math.floor(5 * Math.pow(w / 250, 1.5) * powSafe(1.0035, w - 250));
export const sparksFor = w => w < 1000 ? 0 : Math.floor(4 * Math.pow(w / 1000, 1.4) * powSafe(1.0009, w - 1000));
export const sealsFor = w => w < 5000 ? 0 : Math.floor(3 * Math.pow(w / 5000, 1.5));
