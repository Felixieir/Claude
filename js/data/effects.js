// Zentrale Liste aller Wirkungs-Schlüssel. kind: '%' = prozentual/multiplikativ, '#' = absolute Zahl, 'c' = Chance (addiert), 'f' = Schalter
import { RES } from './resources.js';
export const FX = {
  'prod.all': ['Gesamte Produktion', '%'],
  'click': ['Ertrag beim Einsammeln', '%'], 'tax': ['Steuereinnahmen', '%'], 'chain.eff': ['Effizienz der Produktionsketten', '%'],
  'cost.build': ['Baukosten', '%'], 'cost.up': ['Gebäude-Upgradekosten', '%'], 'cost.research': ['Forschungskosten', '%'], 'cost.unit': ['Truppenkosten', '%'], 'cost.upg': ['Kosten der Verbesserungen', '%'],
  'market.price': ['Verkaufspreise am Markt', '%'], 'bank.rate': ['Bankzinsen', '%'],
  'pop.cap': ['Bevölkerungslimit', '%'], 'pop.happy': ['Zufriedenheit', '#'], 'vil.speed': ['Tempo der Bewohner', '%'], 'vil.xp': ['Erfahrung der Bewohner', '%'], 'vil.haul': ['Ertrag pro Transport', '%'], 'vil.talent': ['Chance auf seltene Talente', 'c'], 'vil.count': ['Sichtbare Dorfbewohner', '#'],
  'off.eff': ['Offline-Ertrag', 'c'], 'off.hours': ['Offline-Stunden', '#'],
  'dmg.all': ['Gesamter Schaden', '%'], 'dmg.unit': ['Truppenschaden', '%'], 'dmg.tower': ['Turmschaden', '%'], 'dmg.hero': ['Heldenschaden', '%'], 'dmg.boss': ['Schaden gegen Bosse', '%'],
  'dmg.melee': ['Nahkampfschaden', '%'], 'dmg.ranged': ['Fernkampfschaden', '%'], 'dmg.castle': ['Schaden der Schlossballiste', '%'],
  'dmg.phys': ['Physischer Schaden', '%'], 'dmg.fire': ['Feuerschaden', '%'], 'dmg.ice': ['Eisschaden', '%'], 'dmg.bolt': ['Blitzschaden', '%'], 'dmg.holy': ['Heiligschaden', '%'], 'dmg.arcane': ['Arkanschaden', '%'],
  'as.unit': ['Angriffstempo der Truppen', '%'], 'as.tower': ['Angriffstempo der Türme', '%'], 'as.hero': ['Angriffstempo der Helden', '%'],
  'hp.unit': ['Leben der Truppen', '%'], 'hp.hero': ['Leben der Helden', '%'], 'hp.castle': ['Schlossleben', '%'], 'hp.wall': ['Leben von Mauern und Toren', '%'], 'hp.build': ['Leben der Gebäude', '%'],
  'armor': ['Rüstung der Truppen', 'c'], 'crit': ['Kritische Trefferchance', 'c'], 'critdmg': ['Kritischer Schaden', '%'],
  'range.tower': ['Turmreichweite', '%'], 'range.unit': ['Reichweite der Fernkämpfer', '%'], 'move.unit': ['Lauftempo der Truppen', '%'], 'army.cap': ['Armeegröße', '#'],
  'heal': ['Heilwirkung', '%'], 'regen.castle': ['Schlossreparatur pro Sekunde', 'c'], 'regen.unit': ['Lebensregeneration der Truppen', 'c'],
  'proj.tower': ['Zusätzliche Turmprojektile', '#'], 'proj.archer': ['Zusätzliche Pfeile', '#'], 'chain': ['Kettenblitz-Sprünge', '#'], 'splash': ['Explosionsradius', '%'],
  'lifesteal': ['Lebensraub', 'c'], 'explode': ['Chance auf explodierende Pfeile', 'c'], 'revive': ['Chance auf Wiederbelebung', 'c'], 'burn': ['Brandschaden über Zeit', 'c'], 'freeze': ['Chance auf Einfrieren', 'c'], 'knock': ['Rückstoß', '%'], 'thorns': ['Dornenschaden der Mauern', '%'], 'exec': ['Hinrichtung unter Lebensschwelle', 'c'],
  'slow': ['Verlangsamung der Gegner', 'c'], 'enemy.hp': ['Leben der Gegner', '%'], 'enemy.dmg': ['Schaden der Gegner', '%'], 'meteor': ['Meteor pro Welle', '#'], 'shield': ['Schlossschild zu Wellenbeginn', 'c'],
  'loot.gold': ['Goldbeute', '%'], 'loot.all': ['Gesamte Beute', '%'], 'loot.souls': ['Seelenbeute', '%'], 'loot.essence': ['Drachenessenz-Beute', '%'], 'loot.item': ['Fundchance für Gegenstände', '%'], 'loot.rare': ['Glück (Seltenheit)', '%'], 'loot.fp': ['Forschungspunkte aus Kämpfen', '%'],
  'hero.xp': ['Heldenerfahrung', '%'], 'hero.cd': ['Abklingzeit der Fähigkeiten', '%'], 'hero.ult': ['Schaden der Ultimativen', '%'], 'hero.slots': ['Heldenplätze im Kampf', '#'], 'item.pow': ['Stärke der Ausrüstung', '%'], 'item.cost': ['Aufwertungskosten für Ausrüstung', '%'],
  'exp.speed': ['Expeditionstempo', '%'], 'exp.loot': ['Expeditionsbeute', '%'], 'exp.slots': ['Gleichzeitige Expeditionen', '#'],
  'ev.freq': ['Häufigkeit von Ereignissen', '%'], 'ev.loot': ['Belohnungen aus Ereignissen', '%'], 'boon.choice': ['Auswahl an Segen', '#'], 'boon.reroll': ['Neuwürfe bei Segen', '#'],
  'gain.crowns': ['Erhaltene Königskronen', '%'], 'gain.stars': ['Erhaltene Sternensplitter', '%'], 'gain.sparks': ['Erhaltene Göttliche Funken', '%'], 'gain.seals': ['Erhaltene Kosmische Siegel', '%'], 'gain.relic': ['Regionale Relikte', '%'],
  'start.wave': ['Startwelle nach Wiedergeburt', '#'], 'start.res': ['Startvorräte nach Wiedergeburt', '%'], 'start.castle': ['Schloss-Startstufe', '#'], 'wave.skip': ['Übersprungene Wellen bei Blitzsieg', '#'], 'colony': ['Ertrag inaktiver Regionen', 'c'], 'colony.wave': ['Automatische Wellen in Kolonien', 'f'],
  'auto.collect': ['Automatisches Einsammeln', 'f'], 'auto.up': ['Automatische Gebäude-Upgrades', 'f'], 'auto.build': ['Automatischer Wiederaufbau', 'f'], 'auto.research': ['Automatische Forschung', 'f'], 'auto.upg': ['Automatische Verbesserungen', 'f'], 'auto.train': ['Automatische Ausbildung', 'f'], 'auto.trade': ['Automatischer Handel', 'f'], 'auto.wave': ['Automatische Wellen', 'f'], 'auto.ult': ['Automatische Ultimative', 'f'], 'auto.exp': ['Automatische Expeditionen', 'f'], 'auto.boon': ['Automatische Segenswahl', 'f'], 'auto.salvage': ['Automatisches Zerlegen', 'f'], 'auto.chest': ['Automatische Schatzsuche', 'f'],
};
for (const r in RES) FX['prod.' + r] = [RES[r].name + '-Produktion', '%'];
import { UNITS } from './units.js';
for (const u in UNITS) { FX['dmg.' + u] = ['Schaden: ' + UNITS[u].plural, '%']; FX['hp.' + u] = ['Leben: ' + UNITS[u].plural, '%']; }

/** "prod.wood+.25,dmg.all*1.1,auto.collect!" → [{k,m,v}]  (+ additiv, * multiplikativ, ! Schalter) */
const cache = new Map();
export function parseFx(str) {
  if (cache.has(str)) return cache.get(str);
  const out = str.split(',').filter(Boolean).map(s => {
    s = s.trim();
    if (s.endsWith('!')) return { k: s.slice(0, -1), m: 'f', v: 1 };
    const i = s.search(/[+*]|-(?=[.\d])/);
    const op = s[i], v = parseFloat(s.slice(i + 1));
    return { k: s.slice(0, i), m: op === '*' ? '*' : '+', v: op === '-' ? -v : v };
  });
  for (const e of out) if (!FX[e.k]) throw new Error('Unbekannter Effekt: ' + e.k + ' in ' + str);
  cache.set(str, out); return out;
}
const n = v => String(Math.round(v * 1000) / 1000).replace('.', ',');
export function describeFx(e, lvl = 1) {
  const [name, kind] = FX[e.k];
  if (e.m === 'f') return name;
  if (e.m === '*') { const t = Math.pow(e.v, lvl); return `${name} ×${t < 1000 ? n(Math.round(t * 100) / 100) : t.toExponential(2).replace('.', ',')}`; }
  const v = e.v * lvl;
  if (kind === '#') return `${v >= 0 ? '+' : '−'}${n(Math.abs(v))} ${name}`;
  return `${v >= 0 ? '+' : '−'}${n(Math.abs(v) * 100)} % ${name}`;
}
export const describe = (str, lvl = 1) => parseFx(str).map(e => describeFx(e, lvl)).join(', ');
