// Zentrale Balancing-Stellschrauben (Herleitung und Messwerte: BALANCING.md). Tests können sie über globalThis.EK_TUNE überschreiben.
export const TUNE = {
  upMul: 2.6,   // Exponent auf das Kostenwachstum multiplikativer Verbesserungen (×-Boni)
  upAdd: 1.8,  // … additiver Verbesserungen (+%-Boni)
  lvl: 1.9,    // … der Gebäudestufen
  castle: 3.2, // Kostenwachstum je Schlossstufe
  fp: 6,      // zusätzlicher Forschungskosten-Faktor je Zeitalter
  milP: 1.5,    // Produktionssprung je Meilenstein
  hp: 1.13,     // Gegnerleben je Welle
  mid: .075,    // zusätzliche Steigung (log10) je Welle zwischen 25 und midTo
  midTo: 200,
  ...(globalThis.EK_TUNE || {}),
};
