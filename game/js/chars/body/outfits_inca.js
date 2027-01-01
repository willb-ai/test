// Andean outfits by the ids listed under "Wanted outfits" in docs/CHARACTERS.md. Garments: tools/blender/garments_inca.py. Designs: patterns_inca.js. o = { c, c2, c3, n } from the cast.
// Every outfit is complete: tunic or gown, and something on the feet.
import { addOutfit } from './outfits.js';
import './patterns_inca.js';
const GOLD = '#e2b64e', SILVER = '#c9ccd0', BRONZE = '#9a6a3a', W = '#e6dcc6', K = '#1a1513', R = '#a3182a';
const P = (pattern, c) => c ? { c, pattern, tint: 1 } : { pattern };
/** a noble's tunic: field, stepped yoke, belt of tocapu, embroidered hem */
const unku = (name, c, yoke, belt = P('tocapu_sheet'), o = {}) => [name, { cloth: c, yoke, belt, hem: P('hem_zig'), ...o }];
const metal = m => ({ gold: m, metal: m });
addOutfit('inca_sapa', o => ({ outfit: [unku('unku_sapa', o.c || R, '#d99a26'), ['cloak_bat', { cloth: { c: '#35261f' }, border: { c: '#35261f' } }], 'collar_emerald', 'earspools', 'wristlets', 'kneefringe', 'sandals_gold'], hat: 'llautu_royal' }));
