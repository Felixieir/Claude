// Minimaler Event-Bus. Sim sendet, Grafik/UI/Audio hören zu.
const map = new Map();
export function on(ev, fn) { if (!map.has(ev)) map.set(ev, []); map.get(ev).push(fn); return () => { const a = map.get(ev); const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }; }
export function emit(ev, a, b, c) { const l = map.get(ev); if (l) for (let i = 0; i < l.length; i++) l[i](a, b, c); }
