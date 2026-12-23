// style: siehe gfx/world.js. hp/loot: Multiplikatoren. req: höchste je erreichte Welle bzw. Prestige (p3 = Transformation nötig)
export const REGIONS = {
  green:   { name: 'Grüne Königreiche', order: 0, req: 0, cost: {}, hp: 1, loot: 1, boss: 'gruk', enemies: null, build: null, rule: 'Heimat', ruleText: 'Ausgeglichenes, fruchtbares Land.', fx: '', resBonus: 'Holz und Nahrung', palette: '#6fbf4b' },
  snow:    { name: 'Schneebedeckte Berge', order: 1, req: 30, cost: { gold: 60000, food: 30000 }, hp: 2, loot: 2.2, boss: 'ymira', enemies: { golem: 3, troll: 2, ghost: 1.5 }, build: 'icehall', rule: 'Eiseskälte', ruleText: 'Alle Gegner sind 15 % langsamer, deine Truppen 10 %. Silber ×3.', fx: 'prod.silver*3,slow+.15,move.unit-.1', resBonus: 'Silber ×3', palette: '#dff1fb' },
  volcano: { name: 'Vulkaninsel', order: 2, req: 45, cost: { gold: 4e5, iron: 5000 }, hp: 4, loot: 4.5, boss: 'ignar', enemies: { demon: 3, golem: 2, orc: 2 }, build: 'lavaforge', rule: 'Eruption', ruleText: 'Lavabomben schlagen während der Nacht ein und treffen Freund und Feind. Kohle und Erz ×3.', fx: 'prod.coal*3,prod.ore*3,dmg.fire+.25', resBonus: 'Kohle und Erz ×3', palette: '#c2452a' },
  cursed:  { name: 'Verfluchte Wälder', order: 3, req: 70, cost: { gold: 5e6, mana: 500 }, hp: 8, loot: 9, boss: 'sylvana', enemies: { spider: 3, ghost: 3, skeleton: 2 }, build: 'soulwell', rule: 'Fluchnebel', ruleText: 'Turmreichweite −15 %, dafür Seelen ×3.', fx: 'loot.souls*3,range.tower-.15,prod.wood*2', resBonus: 'Seelen ×3', palette: '#5d6b46' },
  crystal: { name: 'Kristallhöhlen', order: 4, req: 100, cost: { gold: 1e8, crystal: 5000 }, hp: 16, loot: 18, boss: 'prismax', enemies: { golem: 3, spider: 2, warlock: 2 }, build: 'prismhall', rule: 'Ewige Dämmerung', ruleText: 'Arkanschaden +50 %, Kristalle ×4, kein Tageslicht.', fx: 'prod.crystal*4,dmg.arcane+.5', resBonus: 'Kristalle ×4', palette: '#8a5bd6' },
  desert:  { name: 'Wüstenimperium', order: 5, req: 140, cost: { gold: 1e10, silver: 5e5 }, hp: 32, loot: 36, boss: 'anuket', enemies: { skeleton: 3, siege: 2, demon: 1.5 }, build: 'oasis', rule: 'Dürre', ruleText: 'Nahrung −50 %, Gold ×3.', fx: 'prod.gold*3,prod.food*.5', resBonus: 'Gold ×3', palette: '#e6be6a' },
  water:   { name: 'Unterwasserwelt', order: 6, req: 200, cost: { gold: 1e13, mana: 1e6 }, hp: 64, loot: 75, boss: 'krakar', enemies: { spider: 3, ghost: 2, golem: 1.5 }, build: 'pearlreef', rule: 'Wasserdruck', ruleText: 'Alle bewegen sich 20 % langsamer, Blitzschaden +60 %. Mana ×4.', fx: 'prod.mana*4,slow+.2,move.unit-.2,dmg.bolt+.6', resBonus: 'Mana ×4', palette: '#2f8fa8' },
  sky:     { name: 'Fliegende Inseln', order: 7, req: 300, cost: { gold: 1e18, magic: 1e6 }, hp: 128, loot: 150, boss: 'zephyra', enemies: { dragon: 3, ghost: 3, warlock: 2 }, build: 'skydock', rule: 'Höhenwind', ruleText: 'Reichweite aller Türme und Schützen +25 %, viele Flieger.', fx: 'range.tower+.25,range.unit+.25,as.tower+.15', resBonus: 'Reichweite +25 %', palette: '#9fd4ff' },
  dragon:  { name: 'Drachenlande', order: 8, req: 450, cost: { gold: 1e25, essence: 1e5 }, hp: 256, loot: 310, boss: 'vyraxis', enemies: { dragon: 4, demon: 2, troll: 2 }, build: 'dragonaltar', rule: 'Drachenzorn', ruleText: 'Drachenessenz ×5, Gegner verursachen 20 % mehr Schaden.', fx: 'loot.essence*5,prod.essence*5,enemy.dmg+.2', resBonus: 'Drachenessenz ×5', palette: '#a83c2b' },
  shadow:  { name: 'Schattenreich', order: 9, req: 700, cost: { gold: 1e35, souls: 1e9 }, hp: 512, loot: 640, boss: 'nihil', enemies: { shadow: 4, ghost: 2, warlock: 2 }, build: 'obelisk', rule: 'Endlose Nacht', ruleText: 'Es wird niemals Tag, Pausen sind halb so lang. Seelen ×5, Krit +10 %.', fx: 'loot.souls*5,crit+.1', resBonus: 'Seelen ×5', palette: '#4a3a72' },
  heaven:  { name: 'Himmelreich', order: 10, req: 1000, p3: true, cost: { gold: 1e50, stars: 50 }, hp: 1500, loot: 2000, boss: 'seraphon', enemies: { ghost: 2, shadow: 2, golem: 2, dragon: 2 }, build: 'lighthall', rule: 'Göttliche Gnade', ruleText: 'Truppen regenerieren 3 % Leben pro Sekunde. Gesamte Produktion ×5.', fx: 'prod.all*5,regen.unit+.03', resBonus: 'Alles ×5', palette: '#fff0c0' },
  cosmic:  { name: 'Kosmische Dimension', order: 11, req: 2000, p3: true, cost: { gold: 1e80, sparks: 100 }, hp: 6000, loot: 9000, boss: 'xalthor', enemies: { demon: 2, shadow: 3, dragon: 2, warlock: 2 }, build: 'stargate', rule: 'Raumkrümmung', ruleText: 'Alles ×25, doch Gegner blinzeln durch den Raum.', fx: 'prod.all*25,dmg.all*3', resBonus: 'Alles ×25', palette: '#3b1f6b' },
};
export const REGION_IDS = Object.keys(REGIONS);
// Geheime Orte je Region: tauchen als 3D-Objekte auf und werden angetippt
export const SECRETS = {
  green: ['Der singende Findling', 'Vergessene Königsgruft', 'Baum der Wünsche', 'Schmugglerbucht', 'Feenkreis'],
  snow: ['Eingefrorener Titan', 'Runenmonolith', 'Heiße Quelle', 'Wrack der Nordwind', 'Spiegeleis-Grotte'],
  volcano: ['Obsidianthron', 'Schlafender Phönix', 'Glutaltar', 'Verkohltes Archiv', 'Lavakristall'],
  cursed: ['Galgenbaum', 'Hexenkessel', 'Grab ohne Namen', 'Flüsterbrunnen', 'Wächterstatue'],
  crystal: ['Resonanzkristall', 'Zwergentor', 'Prismenaltar', 'Leuchtpilzhain', 'Versunkener Golem'],
  desert: ['Sphinx der Rätsel', 'Halb begrabener Tempel', 'Karawanenlager', 'Skarabäusgruft', 'Sonnenuhr'],
  water: ['Muschelthron', 'Gesunkene Galeone', 'Dreizack-Schrein', 'Korallenlabyrinth', 'Perle des Ozeans'],
  sky: ['Wolkenharfe', 'Luftschiffwrack', 'Windaltar', 'Nest des Greifen', 'Himmelstreppe'],
  dragon: ['Drachenfriedhof', 'Uraltes Ei', 'Schuppenthron', 'Knochenbrücke', 'Feuerschrein'],
  shadow: ['Schwarzer Spiegel', 'Tor der Klagen', 'Schattenuhr', 'Leerer Thron', 'Obelisk des Vergessens'],
  heaven: ['Lichtquelle', 'Gebrochener Flügel', 'Buch der Seelen', 'Sternenglocke', 'Goldene Leiter'],
  cosmic: ['Neutronenherz', 'Riss in der Zeit', 'Archiv der Welten', 'Singularität', 'Der erste Stern'],
};
