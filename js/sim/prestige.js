// Vier aufeinander aufbauende Prestige-Ebenen
import { G, world, gain, stat, newWorld } from './ctx.js'; import { emit } from '../core/bus.js'; import { mul, add, flag, recompute } from './stats.js'; import { crownsFor, starsFor, sparksFor, sealsFor } from './scale.js'; import { UPGRADES, upLayer } from '../data/upgrades.js'; import { newState } from '../core/state.js'; import { RES, RES_IDS } from '../data/resources.js'; import { UNIT_IDS } from '../data/units.js'; import { safe } from '../core/num.js';
export const PREST = [
  { name: 'Wiedergeburt', cur: 'crowns', req: 50, icon: 'crowns', f: crownsFor, g: 'gain.crowns', st: 'rebirths', color: '#ffd75e', desc: 'Dein Reich zerfällt zu Legenden und ersteht stärker neu.', bonus: '+10 % Produktion und Schaden je Wiedergeburt', unlock: 'Kronen-Verbesserungen, Auto-Wiederaufbau, Frühstart, Blitzsieg',
    lose: ['Alle Gebäude und Schlossstufen', 'Rohstoffe, Waren, Kristalle, Mana, Magika', 'Forschung und Zeitalter', 'Verbesserungen (außer Prestige)', 'Truppen und Truppenstufen', 'Segen und Wellenstand'], keep: ['Königskronen und alle Kronen-Verbesserungen', 'Helden, Talente und Ausrüstung', 'Eroberte Regionen, Geheimnisse, Erfolge', 'Seelen, Diamanten, Drachenessenz, Relikte', 'Baupläne deiner Städte', 'Hauptmissionen und Statistiken'] },
  { name: 'Aufstieg', cur: 'stars', req: 250, f: starsFor, g: 'gain.stars', st: 'ascends', color: '#9fc8ff', desc: 'Du erhebst dich über das Sterbliche und greifst nach den Sternen.', bonus: '×2 Produktion und Schaden je Aufstieg', unlock: 'Sternen-Verbesserungen: fünfter Heldenplatz, Zeitfalte, Meteorregen, Sternenschild',
    lose: ['Alles, was eine Wiedergeburt kostet', 'Königskronen und Kronen-Verbesserungen', 'Seelen'], keep: ['Sternensplitter und Sternen-Verbesserungen', 'Helden, Talente und Ausrüstung', 'Regionen, Geheimnisse, Erfolge', 'Diamanten, Drachenessenz, Relikte', 'Baupläne', 'Bonus aus der Anzahl der Wiedergeburten'] },
  { name: 'Göttliche Transformation', cur: 'sparks', req: 1000, f: sparksFor, g: 'gain.sparks', st: 'transcends', color: '#fff1a8', desc: 'Du wirst zum Gott deiner Welten. Himmelreich und Kosmische Dimension öffnen sich.', bonus: '×5 Produktion und Schaden je Transformation', unlock: 'Himmelreich und Kosmische Dimension, göttliche Verbesserungen',
    lose: ['Alles, was ein Aufstieg kostet', 'Sternensplitter und Sternen-Verbesserungen', 'Relikte und Relikt-Segen'], keep: ['Göttliche Funken und göttliche Verbesserungen', 'Helden, Talente und Ausrüstung', 'Regionen, Geheimnisse, Erfolge', 'Diamanten und Drachenessenz', 'Boni aus früheren Prestige-Stufen'] },
  { name: 'Kosmische Herrschaft', cur: 'seals', req: 5000, f: sealsFor, g: 'gain.seals', st: 'dominions', color: '#ff9df5', desc: 'Raum und Zeit gehorchen dir. Ganze Königreiche verwalten sich selbst.', bonus: '×20 Produktion und Schaden je Herrschaft', unlock: 'Kosmische Siegel: Kolonien kämpfen und produzieren selbstständig, mehrere Welten gleichzeitig',
    lose: ['Alles, was eine Transformation kostet', 'Göttliche Funken und göttliche Verbesserungen'], keep: ['Kosmische Siegel und kosmische Verbesserungen', 'Helden, Talente und Ausrüstung', 'Regionen, Geheimnisse, Erfolge', 'Diamanten und Drachenessenz', 'Boni aus allen früheren Prestige-Stufen'] },
];
export const prestGain = i => { const p = PREST[i]; return Math.floor(p.f(G.s.run.best) * mul(p.g)); };
export const prestOk = i => G.s.run.best >= PREST[i].req && prestGain(i) > 0;
export function doPrestige(i) {
  if (!prestOk(i)) return false; const s = G.s, p = PREST[i], n = prestGain(i), d = newState(s.name);
  const cur = ['crowns', 'stars', 'sparks', 'seals'], keepRes = new Set(['diamond', 'essence', ...cur.slice(i)]); if (i < 1) keepRes.add('souls'); if (i < 2) for (const r of RES_IDS) if (RES[r].group === 'relic') keepRes.add(r);
  for (const r of RES_IDS) if (!keepRes.has(r)) s.res[r] = d.res[r];
  for (const id in s.up) { const u = UPGRADES[id]; if (!u) continue; const l = upLayer(u); const relic = Object.keys(u.cost).some(r => r[1] === '_'); if (l === 0 ? !(relic && i < 2) : l <= i) delete s.up[id]; }
  s.res[p.cur] = safe(s.res[p.cur] + n); s.prest.n[i]++; for (let k = 0; k <= i; k++) s.prest.best[k] = Math.max(s.prest.best[k], s.run.best); stat(p.st);
  s.research = {}; s.era = 1; s.boons = {}; s.boonOffer = null; s.rerolls = 0; s.pop = 3; s.happy = 60; s.vill = []; s.exped = []; s.event = null; s.chests = []; for (const u of UNIT_IDS) Object.assign(s.units[u], { n: 0, lvl: 1 });
  G.buffs.length = 0; s.region = 'green'; recompute(); recompute();
  const st = mul('start.res'); if (st > 1) for (const r of ['gold', 'wood', 'stone', 'food', 'planks', 'iron']) s.res[r] = safe((s.res[r] + 20) * st);
  const sw = Math.min(add('start.wave'), Math.floor(s.run.best * .7)); for (const id in s.worlds) { const w = s.worlds[id], bp = w.blueprint; s.worlds[id] = newWorld(); s.worlds[id].wave = sw; s.worlds[id].blueprint = bp; s.worlds[id].rebuild = bp?.length ? bp.slice() : null; }
  s.run = { start: s.stats.playtime || 0, best: sw, researched: 0 }; s.clock = { phase: 'day', t: 0 }; emit('sfx', 'prestige'); emit('prestige', i, n); return true;
}
