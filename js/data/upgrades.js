import { TUNE } from './tune.js';
// [id, Name, Kosten "res:basis,…", Wachstum, Max (0 = unbegrenzt), Wirkung je Stufe, Bedingung]
// Bedingung: cN = Schlossstufe, wN = höchste Welle dieses Durchlaufs, eN = Zeitalter, pN = Prestige-Ebene
export const UP_CATS = { eco: 'Wirtschaft', mil: 'Militär', def: 'Verteidigung', pop: 'Bevölkerung', mag: 'Magie', sci: 'Forschung', auto: 'Automatisierung', hero: 'Helden', pre: 'Prestige', glob: 'Global' };
const T = {
eco: [
['w1','Scharfe Äxte','gold:30',1.45,25,'prod.wood+.25','c1'],['w2','Zugochsen','gold:900,food:400',1.6,20,'prod.wood+.5','c5'],['w3','Ewiger Hain','mana:60,wood:80000',3.2,12,'prod.wood*1.3','c12'],
['s1','Eisenspitzhacken','gold:40',1.45,25,'prod.stone+.25','c1'],['s2','Flaschenzüge','gold:1100,planks:60',1.6,20,'prod.stone+.5','c5'],['s3','Steinformer-Runen','mana:80,stone:90000',3.2,12,'prod.stone*1.3','c13'],
['f1','Dreifelderwirtschaft','gold:35',1.45,25,'prod.food+.25','c1'],['f2','Bewässerung','gold:1000,stone:500',1.6,20,'prod.food+.5','c5'],['f3','Füllhorn','mana:80,food:90000',3.2,12,'prod.food*1.3','c13'],
['g1','Goldwaschen','wood:120',1.5,25,'prod.gold+.2','c2'],['g2','Tiefe Schächte','wood:2500,iron:30',1.65,20,'prod.gold+.4','c6'],['g3','Doppelte Goldproduktion','silver:900,crystal:200',30,5,'prod.gold*2','c11'],['g4','Philosophenstein','magic:25',3.4,12,'prod.gold*1.3','c16'],
['wh1','Winterweizen','gold:400',1.5,25,'prod.wheat+.3','c4'],['wh2','Goldene Ähren','silver:120',2.5,15,'prod.wheat*1.2','c10'],
['c1','Grubenlampen','gold:900',1.5,25,'prod.coal+.3','c4'],['c2','Dampfpumpen','iron:900',2.5,15,'prod.coal*1.2','c11'],
['o1','Sprengpulver','gold:1000',1.5,25,'prod.ore+.3','c4'],['o2','Erzadern-Kartierung','silver:200',2.5,15,'prod.ore*1.2','c11'],
['si1','Silberschmelze','gold:3500',1.5,25,'prod.silver+.3','c7'],['si2','Mondsilber','mana:60',2.5,15,'prod.silver*1.2','c13'],
['cr1','Resonanzhämmer','gold:9000',1.5,25,'prod.crystal+.3','c9'],['cr2','Kristallzucht','mana:120',2.5,15,'prod.crystal*1.2','c13'],
['d1','Feinschliff','crystal:500',1.6,25,'prod.diamond+.4','c11'],['d2','Druckkammern','magic:20',2.6,15,'prod.diamond*1.2','c16'],
['pl1','Bandsägen','gold:600',1.5,25,'prod.planks+.3','c3'],['pl2','Präzisionsschnitt','iron:400',2.5,15,'prod.planks*1.2','c9'],
['fu1','Zunftmeister','planks:900',1.5,25,'prod.furniture+.3','c8'],['fu2','Intarsienkunst','silver:500',2.5,15,'prod.furniture*1.2','c13'],
['i1','Blasebälge','gold:1800',1.5,25,'prod.iron+.3','c5'],['i2','Hochofen','coal:2500',2.5,15,'prod.iron*1.2','c11'],
['we1','Gussformen','iron:300',1.5,25,'prod.weapons+.3','c7'],['we2','Damaszenerstahl','silver:800',2.5,15,'prod.weapons*1.2','c13'],
['fl1','Mahlsteine','gold:700',1.5,25,'prod.flour+.3','c5'],['b1','Sauerteig','flour:200',1.5,25,'prod.bread+.3','c6'],['b2','Königliche Rezepte','silver:300',2.5,15,'prod.bread*1.2','c11'],
['ch1','Kurze Wege','planks:400,iron:50',1.7,20,'chain.eff+.1','c7'],['ch2','Manufakturen','furniture:60',2.6,12,'chain.eff*1.12','c12'],
['m1','Handelsrouten','gold:5000',1.8,20,'market.price+.08','c6'],['m2','Gildenprivileg','silver:1500',2.6,10,'market.price*1.12','c13'],
['bk1','Zinseszins','gold:25000',2.0,20,'bank.rate+.15','c9'],
['cb1','Baumeister-Zunft','gold:1500',2.2,10,'cost.build-.04','c5'],['cu1','Rationalisierung','gold:8000,planks:400',2.6,10,'cost.up-.03','c8'],
['cl1','Körbe und Karren','gold:60',1.6,20,'click+.5','c1'],['cl2','Goldene Hände','silver:200',2.2,12,'click*1.5','c9'],
],
mil: [
['u1','Kriegstraining','gold:150,food:80',1.5,0,'dmg.unit+.15','c2'],['u2','Kettenhemden','gold:180,food:100',1.5,0,'hp.unit+.15','c2'],['u3','Exerzierplatz','gold:2500,weapons:10',1.7,20,'as.unit+.04','c6'],
['sw1','Schwertmeister','iron:120',1.55,25,'dmg.sword+.25','c5'],['ar1','Eibenholzbögen','planks:150',1.55,25,'dmg.archer+.25','c4'],['sp1','Hellebarden','iron:160',1.55,25,'dmg.spear+.25','c6'],
['kn1','Plattenrüstung','weapons:20',1.6,25,'hp.knight+.3,dmg.knight+.1','c9'],['ma1','Arkane Fokusse','mana:15',1.6,25,'dmg.mage+.25','c11'],['he1','Weihwasser','bread:150',1.6,25,'heal+.2','c9'],
['ca1','Lanzenreiter','weapons:30',1.6,25,'dmg.cavalry+.25','c10'],['pa1','Heiliger Schwur','silver:400',1.6,25,'dmg.paladin+.25,hp.paladin+.1','c15'],['ct1','Gegengewichte','iron:800',1.6,25,'dmg.catapult+.25','c9'],['dr1','Drachenrüstung','essence:4',1.7,25,'dmg.dragon+.25,hp.dragon+.2','c20'],
['cr','Schwachstellen','gold:4000',1.9,15,'crit+.02','c6'],['cd','Tödliche Hiebe','weapons:40',1.8,25,'critdmg+.15','c9'],
['me1','Nahkampfschule','gold:900',1.6,25,'dmg.melee+.12','c4'],['ra1','Zielscheiben','gold:950',1.6,25,'dmg.ranged+.12','c4'],['rg1','Weitschuss','planks:900',2.0,10,'range.unit+.05','c8'],
['mv1','Eilmarsch','food:900',1.9,10,'move.unit+.06','c6'],['am1','Schildreihen','iron:500',2.2,12,'armor+.02','c8'],['ac1','Größere Zelte','food:600,wood:900',1.75,30,'army.cap+2','c4'],['ac2','Feldlager','furniture:25',2.2,20,'army.cap+4','c11'],
['ex1','Explodierende Pfeile','coal:900,crystal:40',2.0,12,'explode+.04','c10'],['ar2','Doppelschuss','magic:12',8,3,'proj.archer+1','c14'],['ls1','Blutklingen','souls:60',2.0,12,'lifesteal+.01','c11'],['rv1','Letzter Atemzug','souls:120',2.1,12,'revive+.03','c13'],
['bs1','Riesentöter','weapons:80',1.7,25,'dmg.boss+.12','c10'],['uc1','Rekrutierungsfest','bread:80',2.0,12,'cost.unit-.04','c7'],['lg1','Plünderer','gold:700',1.6,30,'loot.gold+.12','c3'],['xk1','Hinrichtung','souls:400',2.6,8,'exec+.01','c17'],
['u4','Veteranenkompanien','weapons:200',1.9,0,'dmg.unit*1.12','c12'],['u5','Mithrilrüstungen','diamond:8',1.9,0,'hp.unit*1.12','c14'],
],
def: [
['t1','Gehärtete Bolzen','gold:120,stone:60',1.5,0,'dmg.tower+.15','c2'],['t2','Schnellspanner','gold:2200,iron:20',1.7,20,'as.tower+.05','c5'],['t3','Ausguck','stone:900',2.0,12,'range.tower+.03','c5'],['t4','Zusätzliche Projektile','crystal:150,iron:900',7,4,'proj.tower+1','c10'],
['w1','Mörtelmischung','stone:120',1.5,0,'hp.wall+.25','c2'],['w2','Dornenranken','wood:3000',1.8,20,'thorns+.3','c7'],['c1','Bergfried','stone:200',1.5,0,'hp.castle+.2','c2'],['c2','Notreparatur','gold:3000',2.0,12,'regen.castle+.002','c6'],['c3','Königsballiste','planks:120',1.6,30,'dmg.castle+.3','c3'],
['b1','Stützpfeiler','stone:700',1.6,25,'hp.build+.25','c4'],['sl1','Teergräben','coal:400',2.2,10,'slow+.02','c7'],['bu1','Brandpfeile','coal:700',2.0,12,'burn+.05','c8'],['fr1','Eiskerne','crystal:200',2.2,10,'freeze+.015','c11'],
['sp1','Schrapnell','iron:700',1.9,15,'splash+.06','c8'],['kn1','Stahlkugeln','iron:500',1.9,12,'knock+.15','c8'],['ch1','Kettenblitze','mana:80,silver:900',6,4,'chain+1','c14'],['sh1','Schutzschild','mana:100',2.2,15,'shield+.05','c12'],
['mt1','Meteorbeschwörung','magic:15',3.2,8,'meteor+1','c15'],['ph1','Zielmarkierung','iron:400',1.6,25,'dmg.phys+.1','c7'],['t5','Runengeschütze','magic:30',2.0,0,'dmg.tower*1.12','c13'],['c4','Unbezwingbare Mauern','diamond:12',2.0,0,'hp.castle*1.15,hp.wall*1.15','c15'],
],
pop: [
['h1','Dachböden','wood:200',1.55,30,'pop.cap+.08','c2'],['h2','Steinhäuser','stone:9000,furniture:20',1.8,20,'pop.cap+.15','c10'],['v1','Bequeme Stiefel','food:200',1.7,15,'vil.speed+.05','c2'],['v2','Handwerksschule','gold:1200',1.7,20,'vil.xp+.2','c4'],
['v3','Größere Karren','planks:80',1.6,25,'vil.haul+.4','c3'],['v4','Talentsucher','silver:150',2.0,12,'vil.talent+.02','c9'],['v5','Einwanderung','bread:60',2.0,12,'vil.count+2','c5'],
['hp1','Marktfeste','bread:40',1.7,20,'pop.happy+2','c5'],['hp2','Badehäuser','stone:12000',1.9,15,'pop.happy+3','c9'],['hp3','Königliche Parade','furniture:80',2.1,12,'pop.happy+4','c14'],
['tx1','Steuerreform','gold:800',1.6,30,'tax+.15','c4'],['tx2','Wohlstandssteuer','furniture:40',2.6,20,'tax*1.12','c11'],['of1','Nachtschicht','gold:5000',2.0,10,'off.eff+.04','c6'],['of2','Vorratskeller','planks:700',1.9,16,'off.hours+1','c6'],
['v6','Zunftlehrlinge','furniture:120',2.0,15,'prod.all+.06','c13'],
],
mag: [
['m1','Manaquellen','crystal:60',1.55,25,'prod.mana+.3','c10'],['m2','Leylinien','magic:10',2.5,15,'prod.mana*1.2','c14'],['g1','Verzauberkunst','mana:90',1.6,25,'prod.magic+.3','c13'],['g2','Großer Kessel','souls:300',2.5,15,'prod.magic*1.2','c16'],
['fi','Ewige Flamme','mana:40',1.65,25,'dmg.fire+.15','c10'],['ic','Permafrost','mana:45',1.65,25,'dmg.ice+.15','c13'],['bo','Sturmkanalisierung','mana:50',1.65,25,'dmg.bolt+.15','c14'],['ho','Heiliges Licht','mana:55',1.65,25,'dmg.holy+.15','c14'],['ar','Arkane Verdichtung','mana:50',1.65,25,'dmg.arcane+.15','c11'],
['so1','Seelenlaternen','mana:120',1.7,25,'loot.souls+.2','c11'],['es1','Drachenruf','souls:500',1.8,25,'loot.essence+.2,prod.essence+.2','c18'],['ev1','Sternendeutung','mana:200',2.2,10,'ev.freq+.08','c12'],['ev2','Schicksalsfäden','magic:40',2.2,12,'ev.loot+.2','c15'],
['bn1','Orakel','souls:800',9,2,'boon.choice+1','c16'],['bn2','Neu gemischte Karten','souls:250',3.5,5,'boon.reroll+1','c13'],['lk1','Glücksrunen','mana:160',2.0,20,'loot.rare+.1','c13'],['al1','Elementarmeister','magic:80',2.1,0,'dmg.fire*1.1,dmg.ice*1.1,dmg.bolt*1.1,dmg.holy*1.1,dmg.arcane*1.1','c17'],
['ps1','Manaschleier','magic:60',2.2,12,'enemy.dmg-.03','c16'],
],
sci: [
['f1','Pergamentvorrat','gold:150',1.5,30,'prod.fp+.25','c3'],['f2','Bibliothek','planks:700',1.7,20,'prod.fp+.4','c7'],['f3','Gelehrtenrat','silver:1200',2.8,15,'prod.fp*1.2','c12'],['f4','Sternwarte','diamond:15',3,12,'prod.fp*1.25','c16'],
['c1','Forschungsnotizen','planks:250',2.2,12,'cost.research-.03','c6'],['k1','Feldstudien','gold:1500',1.7,25,'loot.fp+.25','c5'],['k2','Anatomie der Monster','souls:80',2.0,15,'dmg.all+.05','c11'],['k3','Ingenieurskunst','iron:1500',1.9,20,'dmg.tower+.1,hp.build+.1','c10'],['k4','Taktiklehre','weapons:120',1.9,20,'dmg.unit+.1,hp.unit+.1','c11'],
['u1','Zentrale Verwaltung','furniture:150',2.4,12,'cost.upg-.02','c13'],['x1','Kartographie','gold:12000',1.8,15,'exp.speed+.08','c8'],['x2','Schatzkunde','silver:900',1.9,20,'exp.loot+.15','c10'],
],
auto: [
['col','Automatisches Einsammeln','gold:300,wood:200',1,1,'auto.collect!','c3'],['wav','Kriegsglocke (Auto-Wellen)','gold:600',1,1,'auto.wave!','w8'],['tra','Ausbilder (Auto-Ausbildung)','weapons:40',1,1,'auto.train!','c9'],['bui','Verwalter (Auto-Gebäude-Upgrades)','furniture:60,silver:300',1,1,'auto.up!','c11'],
['tdr','Handelskontor (Auto-Handel)','silver:400',1,1,'auto.trade!','c9'],['upg','Königlicher Rat (Auto-Verbesserungen)','magic:30',1,1,'auto.upg!','c15'],['ult','Kampfinstinkt (Auto-Ultimative)','souls:150',1,1,'auto.ult!','c10'],['res','Akademie (Auto-Forschung)','magic:60',1,1,'auto.research!','c17'],
['exp','Expeditionsleiter (Auto-Expeditionen)','silver:2500',1,1,'auto.exp!','c13'],['boo','Orakelpriester (Auto-Segenswahl)','souls:600',1,1,'auto.boon!','c14'],['sal','Schrotthändler (Auto-Zerlegen)','iron:4000',1,1,'auto.salvage!','c12'],['che','Spürhunde (Auto-Schatzsuche)','gold:60000',1,1,'auto.chest!','c12'],
['off','Pflichtbewusste Wachen','gold:20000',2.4,10,'off.eff+.03,off.hours+1','c9'],
],
hero: [
['x1','Heldenlieder','gold:500',1.6,30,'hero.xp+.15','w3'],['d1','Meisterwaffen','iron:250',1.6,0,'dmg.hero+.15','c6'],['h1','Heldenmut','bread:50',1.6,0,'hp.hero+.15','c6'],['a1','Kampfrausch','weapons:60',1.8,20,'as.hero+.04','c9'],
['c1','Konzentration','mana:40',2.1,12,'hero.cd-.03','c11'],['u1','Ultimative Macht','souls:200',1.9,25,'hero.ult+.2','c12'],['s1','Dritter Heldenplatz','silver:800,souls:80',1,1,'hero.slots+1','c10'],['s2','Vierter Heldenplatz','magic:200,souls:3000',1,1,'hero.slots+1','c18'],
['i1','Meisterschmiede','iron:3000',2.0,20,'item.cost-.03','c10'],['i2','Runenschliff','magic:20',1.9,25,'item.pow+.08','c13'],['l1','Schatzjäger','gold:9000',1.8,20,'loot.item+.1','c8'],['d2','Legendenstatus','souls:1500',2.1,0,'dmg.hero*1.12','c15'],
],
glob: [
['p1','Goldenes Zeitalter','gold:2000,wood:2000,stone:2000',2.4,0,'prod.all*1.15','c5'],['d1','Kriegsruhm','gold:2500,food:2500',2.4,0,'dmg.all*1.12','c5'],['l1','Beutekunst','silver:300',2.4,0,'loot.all*1.12','c8'],['s1','Reichseinheit','souls:200,furniture:50',2.6,0,'prod.all*1.12,dmg.all*1.06','c13'],
['e1','Macht der Drachen','essence:20',2.6,0,'dmg.all*1.15','c18'],['m1','Weltenseele','magic:100',2.6,0,'prod.all*1.18','c16'],['k1','Imperiale Ordnung','diamond:30',2.6,0,'loot.all*1.15,prod.gold*1.1','c17'],
['r1','Frostherz-Segen','r_snow:4',1.8,25,'dmg.ice+.2,slow+.004,prod.all+.05','c1'],['r2','Glutkern-Segen','r_volcano:4',1.8,25,'dmg.fire+.2,prod.weapons+.1,dmg.all+.05','c1'],['r3','Fluchwurzel-Segen','r_cursed:4',1.8,25,'loot.souls+.2,lifesteal+.002,dmg.all+.05','c1'],['r4','Prismen-Segen','r_crystal:4',1.8,25,'dmg.arcane+.2,prod.crystal+.2,prod.all+.05','c1'],
['r5','Skarabäen-Segen','r_desert:4',1.8,25,'prod.gold+.25,loot.gold+.1','c1'],['r6','Perlen-Segen','r_water:4',1.8,25,'prod.mana+.2,dmg.bolt+.2,prod.all+.05','c1'],['r7','Windfeder-Segen','r_sky:4',1.8,25,'as.unit+.03,as.tower+.03,exp.loot+.1','c1'],['r8','Schuppen-Segen','r_dragon:4',1.8,25,'dmg.dragon+.3,loot.essence+.2,dmg.all+.08','c1'],
['r9','Schattentränen-Segen','r_shadow:4',1.8,25,'critdmg+.15,dmg.all+.1','c1'],['r10','Himmelslicht-Segen','r_heaven:4',1.8,0,'prod.all*1.1,hp.unit*1.1','c1'],['r11','Sternenstaub-Segen','r_cosmic:4',1.8,0,'prod.all*1.15,dmg.all*1.15','c1'],
],
pre: [
['k1','Königliches Erbe','crowns:3',1.5,0,'prod.all*1.25','p1'],['k2','Ahnenkraft','crowns:3',1.5,0,'dmg.all*1.25','p1'],['k3','Standhafte Dynastie','crowns:4',1.55,0,'hp.unit*1.2,hp.castle*1.25,hp.hero*1.2','p1'],['k4','Kriegsschatz','crowns:5',1.6,0,'loot.all*1.2','p1'],
['k5','Erinnerung der Steine (Auto-Wiederaufbau)','crowns:8',1,1,'auto.build!','p1'],['k6','Vorratskammern','crowns:4',2.2,15,'start.res*3','p1'],['k7','Gegründete Stadt','crowns:6',2.0,20,'start.castle+1','p1'],['k8','Frühstart','crowns:10',1.7,30,'start.wave+3','p1'],
['k9','Baukunst der Väter','crowns:6',2.0,12,'cost.up-.03,cost.build-.05','p1'],['k10','Alte Schriften','crowns:5',1.6,0,'prod.fp*1.3','p1'],['k11','Kronenglanz','crowns:12',1.9,0,'gain.crowns*1.12','p1'],['k12','Blitzsieg','crowns:15',2.5,10,'wave.skip+1','p1'],['k13','Königsgarde','crowns:9',1.8,20,'army.cap+3','p1'],['k14','Kolonialverwaltung','crowns:20',2.2,10,'colony+.03','p1'],
['s1','Sternenerbe','stars:1',1.6,0,'prod.all*1.6,loot.all*1.3','p2'],['s2','Sternenzorn','stars:1',1.6,0,'dmg.all*1.6','p2'],['s3','Kronensegen','stars:2',1.7,0,'gain.crowns*1.35','p2'],['s4','Zeitfalte','stars:3',2.0,15,'wave.skip+2','p2'],['s5','Heldenaufstieg','stars:2',1.8,0,'dmg.hero*1.5,item.pow*1.15','p2'],['s6','Fünfter Heldenplatz','stars:12',1,1,'hero.slots+1','p2'],['s7','Meteorregen','stars:4',2.0,10,'meteor+2,dmg.fire*1.2','p2'],['s8','Sternenschild','stars:3',1.9,10,'shield+.1,enemy.dmg-.03','p2'],['s9','Sternenkarten','stars:3',1.9,12,'start.wave+20','p2'],
['g1','Göttlicher Atem','sparks:1',1.7,0,'prod.all*3,loot.all*1.6','p3'],['g2','Göttlicher Zorn','sparks:1',1.7,0,'dmg.all*2.5,hp.unit*1.8','p3'],['g3','Sternensegen','sparks:2',1.8,0,'gain.stars*1.4','p3'],['g4','Schöpfungswort','sparks:4',2.2,10,'wave.skip+6,start.wave+60','p3'],['g5','Unsterblichkeit','sparks:3',2.0,8,'revive+.05,hp.castle*1.6','p3'],['g6','Gnade der Götter','sparks:3',2.0,10,'enemy.hp*.9','p3'],
['c1','Kosmische Autarkie','seals:1',1.8,0,'prod.all*10,dmg.all*5','p4'],['c2','Weltenverwalter (Kolonien kämpfen selbst)','seals:1',1,1,'colony.wave!,colony+.5','p4'],['c3','Raumzeit-Dehnung','seals:2',2.0,12,'wave.skip+25,off.hours+12','p4'],['c4','Funkenquell','seals:2',1.9,0,'gain.sparks*1.6','p4'],['c5','Ewiges Imperium','seals:3',2.0,0,'colony+.25,prod.all*3','p4'],
],
};
export const UPGRADES = {};
for (const cat in T) for (const [i, name, cost, g, max, fx, req] of T[cat]) { const id = cat + '_' + i; UPGRADES[id] = { id, cat, name, cost: Object.fromEntries(cost.split(',').map(c => { const [r, v] = c.split(':'); return [r, +v]; })), g: cat === 'pre' || /^r\d/.test(i) || g > 20 ? g : +Math.pow(g, fx.includes('*') ? TUNE.upMul : TUNE.upAdd).toFixed(4), max, fx, req }; }
export const UP_IDS = Object.keys(UPGRADES);
/** Welche Prestige-Stufe welche Kronen-Upgrades löscht: res-Ebene */
export const upLayer = u => u.cat !== 'pre' ? 0 : u.cost.crowns ? 1 : u.cost.stars ? 2 : u.cost.sparks ? 3 : 4;
