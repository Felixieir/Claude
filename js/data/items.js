// Zufallsgegenstände. Basiswert je Slot × Seltenheit × Stufe
export const SLOTS = { weapon: 'Waffe', armor: 'Rüstung', ring: 'Ring', relic: 'Artefakt' };
export const ITEM_BASES = {
  weapon: [['Kurzschwert', 'sword'], ['Langschwert', 'sword'], ['Kriegsaxt', 'axe'], ['Streithammer', 'hammer'], ['Jagdbogen', 'bow'], ['Runenstab', 'staff'], ['Dolchpaar', 'dagger'], ['Glefe', 'spear'], ['Zepter', 'staff'], ['Sense', 'axe']],
  armor: [['Lederwams', 'chest'], ['Kettenhemd', 'chest'], ['Plattenharnisch', 'chest'], ['Magierrobe', 'robe'], ['Schuppenpanzer', 'chest'], ['Wächterschild', 'shield'], ['Kronhelm', 'helm']],
  ring: [['Siegelring', 'ring'], ['Bernsteinring', 'ring'], ['Schlangenring', 'ring'], ['Mondsteinring', 'ring'], ['Seelenband', 'ring'], ['Drachenauge', 'ring']],
  relic: [['Uralter Kelch', 'cup'], ['Sternkompass', 'orb'], ['Schädel des Propheten', 'skull'], ['Buch der Zeit', 'book'], ['Phönixfeder', 'feather'], ['Kristallherz', 'gem'], ['Horn der Titanen', 'horn']],
};
export const PREFIX = ['Rostige', 'Solide', 'Geschärfte', 'Runenbesetzte', 'Königliche', 'Uralte', 'Göttergeschmiedete', 'Sternengeborene'];
export const SUFFIX = ['des Bären', 'des Falken', 'der Glut', 'des Winters', 'der Gier', 'des Sturms', 'der Ahnen', 'des Drachen', 'der Schatten', 'des Lichts', 'der Ewigkeit', 'des Königs'];
/** Affixe: [Effekt, Basiswert, Text]; self.* wirkt auf den Träger, sonst global */
export const AFFIX = {
  weapon: [['self.dmg', .2], ['self.as', .06], ['self.crit', .03], ['self.ab', .15], ['self.steal', .015], ['dmg.hero', .06], ['dmg.boss', .1], ['dmg.fire', .08], ['dmg.ice', .08], ['dmg.bolt', .08], ['dmg.holy', .08], ['dmg.arcane', .08]],
  armor: [['self.hp', .2], ['self.armor', .02], ['self.regen', .003], ['hp.unit', .06], ['hp.castle', .08], ['hp.hero', .06], ['thorns', .2], ['hp.wall', .1]],
  ring: [['self.crit', .025], ['self.cd', -.03], ['self.xp', .12], ['loot.gold', .08], ['loot.item', .06], ['critdmg', .08], ['prod.gold', .08], ['dmg.unit', .05], ['dmg.tower', .05]],
  relic: [['prod.all', .05], ['dmg.all', .05], ['prod.fp', .08], ['prod.mana', .08], ['loot.souls', .1], ['self.ult', .2], ['exp.loot', .1], ['prod.food', .1], ['loot.all', .05], ['ev.loot', .1]],
};
export const SELF = { dmg: 'Heldenschaden (Träger)', as: 'Angriffstempo (Träger)', hp: 'Leben (Träger)', crit: 'Kritische Chance (Träger)', ab: 'Fähigkeitsschaden (Träger)', ult: 'Ultimative (Träger)', steal: 'Lebensraub (Träger)', armor: 'Rüstung (Träger)', regen: 'Regeneration/s (Träger)', cd: 'Abklingzeit (Träger)', xp: 'Erfahrung (Träger)', move: 'Lauftempo (Träger)' };
