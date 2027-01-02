// Andean outfits by the ids listed under "Wanted outfits" in docs/CHARACTERS.md. Garments: tools/blender/garments_inca.py. Designs: patterns_inca.js. o = { c, c2, c3, n } from the cast.
// Every outfit is complete: a tunic or a gown, and something on the feet. Colours are vegetable and insect dyes on wool: deep, a little uneven, never flat.
// Atahualpa himself is dressed in cast_atahualpa.js; `inca_sapa` here is the same rank for anyone else who needs it (processions, mummies, paintings).
import { addOutfit as add } from './outfits.js';
import { Color, SRGBColorSpace as S } from 'three';
import './patterns_inca.js';
// the cloth shader calms loud dyes, so they go in a little stronger; the whites are held back, undyed cotton and alpaca being cream
const dye = c => { if (typeof c !== 'string') return c; const k = new Color(c), h = k.getHSL({}, S); return '#' + k.setHSL(h.h, Math.min(1, h.s * 1.22), h.l > .6 ? .6 + (h.l - .6) * .78 : h.l, S).getHexString(); };
const addOutfit = (id, v) => add(id, o => v({ ...o, c: dye(o.c), c2: dye(o.c2), c3: dye(o.c3) }));
const GOLD = '#dcab48', SILVER = '#c4c6c8', BRONZE = '#96683a', CREAM = '#d8ccb2', K = '#1a1513', CRIM = '#741420', OCHRE = '#b98724';
const P = p => ({ pattern: p }), T = (c, pattern) => ({ c, pattern, tint: 1 }), HEM = P('hem_zig'), TOC = P('tocapu_sheet');
/** tunic with the designs laid in its slots: field, stepped yoke, belt of squares, worked hem */
const unku = (g, cloth, yoke, belt = TOC, hem = HEM) => [g, { cloth, yoke, belt, hem }];
const mantle = (g, c, b = c) => [g, { cloth: typeof c === 'string' ? { c } : c, border: typeof b === 'string' ? { c: b } : b }], m = c => ({ gold: c, metal: c });
const fringe = (c, band = OCHRE) => ['kneefringe', { fringe: c, band }];

// ---- princes
addOutfit('inca_sapa', o => ({ outfit: [unku('unku_sapa', o.c || '#7e1420', '#b98424'), 'cloak_bat', 'collar_emerald', 'earspools', 'wristlets', fringe(CRIM), 'sandals_gold'], hat: 'llautu_royal' }));
addOutfit('inca_sapa_young', o => ({ outfit: [unku('unku_sapa', o.c || '#a8701e', o.c3 || '#6e1422'), mantle('yacolla', o.c2 || CREAM, o.c3 || '#6e1422'), 'disc_sun', 'earspools', 'wristlets', fringe(o.c3 || CRIM), 'sandals_gold'], hat: 'llautu_royal' }));
addOutfit('inca_sapa_captive', o => ({ outfit: [unku('unku', o.c || '#3a2030', '#1c1516', { c: '#54303a' }, { c: '#2a1a20' }), 'cloak_bat', 'earspools', 'sandals'], hat: 'llautu_royal' }));
addOutfit('inca_deposed', o => ({ outfit: [unku('unku', o.c || '#6a5a4a', '#4a3a30', { c: '#54463a' }, { c: '#3e3229' }), 'ropes', 'sandals'], hat: null }));
// dead kings, dressed and fed as if living
addOutfit('mallki', o => ({ outfit: [unku('unku_sapa', o.c || '#4a1420', '#96701e'), mantle('cloak_bat', o.c2 || '#6a5236', o.c3 || '#3a1420'), 'collar_emerald', 'earspools', 'wristlets', 'mask_gold', 'sandals_gold'], hat: 'llautu_royal' }));
// ---- lords and captains
addOutfit('inca_orejon', o => {
  const n = o.n || 0, bearer = n === 3 && o.c === o.c2, met = [GOLD, SILVER, GOLD, SILVER][n];
  return { outfit: [unku('unku', bearer ? T(o.c, 'lines') : o.c || '#48224f', bearer ? '#111a31' : n === 1 ? o.c3 || '#5e1820' : K, bearer ? P('key') : TOC), ...(bearer ? [['disc', m(SILVER)]] : [mantle('yacolla', o.c2 || CREAM, n % 2 ? o.c3 || OCHRE : o.c2 || CREAM)]), ['earspools', { gold: met }], ...(n === 0 || n === 2 ? [['wristlets', m(met)]] : []), fringe(bearer ? '#8f8264' : o.c3 || CRIM), 'sandals'], hat: ['llautu_noble', bearer ? { cord: '#1b2a49', cord2: '#8f8264', gold: SILVER } : { cord: o.c3 || '#6e1c28' }] };
});
addOutfit('khipu_keeper', o => ({ outfit: [unku('unku', o.c || '#5d4a33', '#3a2c26', P('key')), 'khipu', ['earspools', { gold: '#8a6a44' }], 'sandals'], hat: ['llautu', { cord: o.c3 || '#8e2f22' }] }));
addOutfit('inca_general', o => {
  const n = o.n || 0; return { outfit: [unku('unku_short', o.c || '#5a1420', K, n === 1 ? P('key') : TOC), ['quilted', { quilt: ['#c9b88e', '#8a5a34', '#5a4a44', '#b8a67c'][n], binding: o.c3 || '#8e2f22' }], ['disc', m(n === 2 ? BRONZE : GOLD)], mantle('yacolla_war', o.c2 || '#1d1a20', o.c3 || OCHRE), ['earspools', { gold: n === 2 ? SILVER : GOLD }], ['wristlets', m(n === 2 ? BRONZE : GOLD)], fringe(o.c3 || CRIM), 'sandals'],
    hat: ['helmet_crest', [{}, { feather: '#1f4c54', dark: '#c98a24' }, { cane: '#2a2422', feather: '#2a2422', dark: '#8a2418', metal: BRONZE }, { feather: '#d8ccb2', dark: '#7e1e24' }][n]] };
});
addOutfit('inca_guard', o => ({ outfit: [['unku_checker', { cloth: o.c2 || CREAM, check: o.c || '#17141a', yoke: o.c3 || CRIM, belt: o.c3 || CRIM, hem: { c: o.c3 || CRIM } }], ['earspools', m(GOLD)], ['wristlets', m(GOLD)], fringe(o.c3 || CRIM), 'sandals'], hat: 'helmet_guard' }));
// ---- the host, by companies: 0 maces, 1 slings, 2 spears, 3 axes
addOutfit('inca_soldier', o => {
  const n = o.n || 0, coat = ['quilted', { quilt: ['#cdbb90', '#b8a67c', '#a88a5a', '#7c4430'][n], binding: o.c3 || '#6e2a20' }];
  return { outfit: [unku('unku_short', [o.c || '#7e1e24', T(o.c || '#274a66', 'lines'), T(o.c || CREAM, 'stepped'), o.c || '#1f4c44'][n], [K, o.c, o.c2 || '#7e1e24', K][n], n === 1 || n === 2 ? { c: o.c2 || CREAM } : P('key')), ...(n === 1 ? ['satchel'] : [coat]), ...(n === 0 || n === 2 ? [['backshield', { face: o.c }]] : []), ...(n === 3 ? [['disc', m(BRONZE)]] : []), fringe(['#8e2f22', OCHRE, '#1f3f5c', CREAM][n]), 'sandals'],
    hat: ['helmet_wood', ['llautu', { cord: CREAM, cord2: '#8e2f22' }], 'helmet_cane', ['helmet_crest', { cane: '#4a3020', feather: '#7c3222', dark: K, metal: BRONZE }]][n] };
});
addOutfit('inca_runner', o => ({ outfit: [['unku_runner', { cloth: o.c || CREAM, check: o.c2 || '#17141a', yoke: o.c3 || '#8e2f22', belt: o.c3 || '#8e2f22', hem: { c: o.c3 || '#8e2f22' } }], ...(o.n ? [] : ['satchel', fringe(CREAM)]), 'sandals'], hat: o.n ? ['llautu', { cord: o.c3 || '#8e2f22', cord2: CREAM }] : 'chasqui_plume' }));
addOutfit('inca_singer', o => ({ outfit: [unku('unku', P('diamond'), o.c2 || '#7c2026', { c: o.c2 || '#7c2026' }), mantle('yacolla', o.c2 || '#7c2026', o.c || OCHRE), fringe(o.c3 || '#7c2026'), 'sandals'], hat: 'feather_crown' }));
addOutfit('priest_sun', o => ({ outfit: [unku('unku_long', o.c || '#e0d6bf', o.c3 || '#b98724', P('hem_gold'), { c: o.c3 || '#b98724' }), mantle('yacolla', o.c2 || '#d8ccb2', o.c3 || '#b98724'), 'disc_sun', 'earspools', 'wristlets', 'sandals'], hat: 'sun_crown' }));
// ---- the many
addOutfit('runa', o => {
  const n = o.n || 0; return { outfit: [['unku_plain', { cloth: [o.c || '#7a5434', T(o.c || '#5c4636', 'rows'), T(o.c || '#8a7452', 'lines'), T(o.c || '#cbbfa2', 'rows')][n] }], ...(n === 2 ? [] : [mantle('yacolla_short', o.c2 || '#54382a', n === 1 ? '#8a7452' : o.c2 || '#54382a')]), ...(n === 1 ? [] : ['chuspa']), 'sandals'], hat: n === 2 ? null : ['llautu', [{}, { cord: '#8a2a26', cord2: '#c9b27a' }, {}, { cord: '#cbbfa2', cord2: '#274a66' }][n]] };
});
addOutfit('puna_islander', o => ({ outfit: [['unku_plain', { cloth: T(o.c || '#bfb190', o.n % 2 ? 'rows' : 'lines') }], 'shell_collar', ['wristlets', m(SILVER)], 'sandals'], hat: ['huanca_band', { wool: o.c2 || '#1f5c60', stripe: o.c3 || '#8e2f22' }] }));
addOutfit('puna_lord', o => ({ outfit: [unku('unku', T(o.c || '#1b5c60', 'rows'), '#123c40', P('key')), mantle('yacolla', o.c2 || '#154a50', o.c3 || OCHRE), 'shell_collar', ['earspools', m(GOLD)], ['wristlets', m(GOLD)], 'sandals'], hat: ['feather_crown', { blue: '#1f5c60' }] }));
addOutfit('canari', o => ({ outfit: [unku('unku_short', o.c || '#1a181e', o.c3 || '#a33424', { c: o.c3 || '#a33424' }, { c: o.c3 || '#a33424' }), ...(o.n % 2 ? ['quilted'] : ['satchel']), fringe(o.c3 || '#a33424'), 'sandals'], hat: 'canari_hoop' }));
addOutfit('huanca', o => ({ outfit: [['unku_plain', { cloth: T(o.c || '#56682c', 'lines') }], mantle('yacolla_short', o.c2 || '#6e3420', o.c3 || CREAM), fringe(o.c3 || CREAM), 'sandals'], hat: 'huanca_band' }));
addOutfit('chachapoya', o => ({ outfit: [unku('unku_short', T(o.c || '#cfc4aa', 'stepped'), o.c2 || '#2c5e42', { c: o.c2 || '#2c5e42' }, { c: o.c2 || '#2c5e42' }), 'pelt', fringe(o.c2 || '#2c5e42'), 'sandals'], hat: 'chacha_turban' }));
// ---- women
const gown = (c, hem, belt) => [['acsu', { cloth: c, hem }], ['chumpi', { belt: belt || P('key') }]];
addOutfit('warmi', o => { const n = o.n || 0; return { outfit: [...gown(n === 1 ? T(o.c || '#4a3a30', 'rows') : o.c || '#6e2630', o.c2 || '#2c4a66'), mantle('lliclla', n % 2 ? o.c2 || '#2c4a66' : T(o.c2 || '#2c4a66', 'rows'), o.c || '#6e2630'), ['tupu', { metal: n === 3 ? SILVER : BRONZE }], 'sandals'], hat: n === 2 ? null : ['nanaca', { cloth: [CREAM, '#54382a', CREAM, '#3a2c30'][n], border: o.c || '#6e2630' }] }; });
addOutfit('aclla', o => ({ outfit: [...gown(o.c || '#ddd2ba', o.c2 || '#8e1e28', TOC), mantle('lliclla', o.c || '#ddd2ba', o.c2 || '#8e1e28'), ['tupu', { metal: GOLD }], 'sandals'], hat: ['nanaca', { cloth: o.c || '#ddd2ba', border: o.c2 || '#8e1e28' }] }));
addOutfit('mamacona', o => ({ outfit: [...gown(o.c || '#e0d6bf', o.n ? P('tocapu_sheet') : o.c3 || '#b98724', TOC), mantle('lliclla', o.c2 || '#d8ccae', o.c3 || '#b98724'), ['tupu_big', { metal: GOLD }], ['wristlets', m(GOLD)], 'sandals_gold'], hat: ['nanaca', { cloth: o.n ? o.c || '#1c1a2a' : o.c2 || '#d8ccae', border: o.c3 || '#b98724' }] }));
addOutfit('nusta', o => ({ outfit: [...gown(o.c || '#7e1626', o.c3 || '#b98724', TOC), mantle('lliclla', T(o.c2 || '#ddd2ba', 'rows'), o.c || '#7e1626'), ['tupu_big', { metal: GOLD }], ['wristlets', m(GOLD)], 'sandals_gold'], hat: 'flower_band' }));
