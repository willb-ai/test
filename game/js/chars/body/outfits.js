// Named outfits. Dress files register them (outfits_spain.js, outfits_inca.js), cast files put them on people. Nobody is ever left undressed: an outfit that is not built yet falls back to a complete plain one.
//   addOutfit('captain_plate', { outfit: [['hose', { c: '#222' }], 'cuirass', ...], hat: 'burgonet' })      or      addOutfit(id, o => ({ outfit, hat }))   o = options from the cast: { c, c2, c3 main / second / third colour, n small number for variation, hat }
//   wear('captain_plate', { c: '#3a1226' }, 'spain') -> { outfit, hat }  spread it into addPerson. Importing order does not matter: the cast is resolved after every outfit file has run.
const O = new Map();
export const addOutfit = (id, v) => { O.set(id, v); };
export const hasOutfit = id => O.has(id);
const BASE = {
  spain: o => ({ outfit: [['hose', { c: o.c2 || '#2b2622' }], ['breeches', { c: o.c2 || '#3a2c24' }], ['doublet', { c: o.c || '#5a4432' }], 'boots', 'belt'], hat: null }),
  spain_arm: o => ({ outfit: [['hose', { c: o.c2 || '#2b2622' }], ['breeches', { c: o.c2 || '#3a2c24' }], ['doublet', { c: o.c || '#5a4432' }], 'cuirass', 'boots', 'belt'], hat: 'cabasset' }),
  inca: o => ({ outfit: [['unku_plain', { c: o.c || '#8a6a4a' }], ['yacolla', { c: o.c2 || '#5a3326' }], 'sandals'], hat: 'llautu' }),
  inca_f: o => ({ outfit: [['unku_plain', { c: o.c || '#7a2f3a' }], ['yacolla', { c: o.c2 || '#d8c9ac' }], 'sandals'], hat: null }),
};
export function wear(id, o = {}, base = 'spain') { const v = O.get(id) || BASE[base], r = typeof v === 'function' ? v(o) : { outfit: v.outfit, hat: v.hat ?? null }; if (!r.outfit?.length) return wear('', o, base); return { outfit: r.outfit, hat: o.hat !== undefined && O.has(id) ? o.hat : r.hat ?? null }; }
