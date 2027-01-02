// What people wear and carry. Liveries follow docs/research/07 (chequered squadrons, quilted helmets, square shields, pikes of thirty palms, star maces).
import * as THREE from 'three';
import { OPT as O } from './crowd_geo.js';
const c = new THREE.Color(), hsl = {}; const pack = (hex, dl = 0, dh = 0, ds = 0) => { c.set(hex); c.getHSL(hsl, THREE.SRGBColorSpace); c.setHSL((hsl.h + dh + 1) % 1, Math.min(1, Math.max(0, hsl.s + ds)), Math.min(1, Math.max(0, hsl.l + dl)), THREE.SRGBColorSpace); return c.getHex(THREE.SRGBColorSpace); };
export const PATTERN = { plain: 0, checker: 1, band: 2, stripes: 3, tocapu_band: 4, diamond: 5, tocapu: 6, stepped: 7 };
/** a, b cloth; trim hem and yoke; hat helmet or band; mantle; leg */
export const LIVERY = {
  guard: { a: '#f2e9d2', b: '#15121a', trim: '#c01a2c', hat: '#c8a24a', mantle: '#15121a', pattern: 'checker' },
  chequer_red: { a: '#f4ead2', b: '#c22a22', trim: '#8a1626', hat: '#e2cf9e', mantle: '#b5232e', pattern: 'checker' },
  crimson: { a: '#b01c2c', b: '#f0bf3c', trim: '#f0e2c0', hat: '#d8c08a', mantle: '#7a1220', pattern: 'band' },
  ochre: { a: '#d0922a', b: '#7c1a1e', trim: '#f2e6c8', hat: '#c9ab72', mantle: '#8a5418', pattern: 'band' },
  bone: { a: '#efe5cb', b: '#b5232e', trim: '#c9962c', hat: '#e9dcb6', mantle: '#efe5cb', pattern: 'band' },
  indigo: { a: '#24407e', b: '#f0e4c4', trim: '#d8402c', hat: '#cdb888', mantle: '#16264e', pattern: 'stripes' },
  black: { a: '#1c1922', b: '#e0a828', trim: '#c01a2c', hat: '#3a2f2a', mantle: '#121018', pattern: 'stepped' },
  green: { a: '#2c6e50', b: '#f0c040', trim: '#f2e6c8', hat: '#c9ab72', mantle: '#1a4634', pattern: 'diamond' },
  blue: { a: '#1f4fa8', b: '#f0c040', trim: '#f2ead2', hat: '#2a5fc0', mantle: '#173a7c', pattern: 'band' },
  // the men under the poles (anonymous Relacion: eighty lords "in very rich blue livery"): indigo on alpaca, three vats, a narrow worked belt, undyed hems
  bearer_deep: { a: '#1b3461', b: '#997e50', trim: '#b4a383', hat: '#142445', mantle: '#131c33', pattern: 'tocapu_band' },
  bearer_mid: { a: '#254878', b: '#b3a582', trim: '#172444', hat: '#202b50', mantle: '#182544', pattern: 'band' },
  bearer_worn: { a: '#33496b', b: '#a08a5a', trim: '#22304a', hat: '#2a3c5c', mantle: '#1d2b48', pattern: 'tocapu_band' },
  // lords who walk: dark fine cloth, the colour kept for a belt and a border
  court: { a: '#4a1420', b: '#a9822e', trim: '#a8925c', hat: '#5e1822', mantle: '#8f826a', pattern: 'tocapu_band' },
  court_dark: { a: '#241a2c', b: '#9a7a34', trim: '#8c2430', hat: '#5e1822', mantle: '#1d1b2c', pattern: 'tocapu' },
  court_ochre: { a: '#8a6424', b: '#4a1420', trim: '#c8b88c', hat: '#5e1822', mantle: '#262238', pattern: 'tocapu_band' },
  white: { a: '#f4eedd', b: '#f4eedd', trim: '#d8b050', hat: '#f4eedd', mantle: '#f4eedd', pattern: 'plain' },
  lord: { a: '#a51c30', b: '#f0bc34', trim: '#f0bc34', hat: '#b5232e', mantle: '#f2e8d0', pattern: 'tocapu_band' },
  lord_gold: { a: '#dfa326', b: '#8a1626', trim: '#f6e6b0', hat: '#b5232e', mantle: '#a51c30', pattern: 'tocapu' },
  lord_violet: { a: '#552260', b: '#f0bc34', trim: '#f0bc34', hat: '#b5232e', mantle: '#f2e8d0', pattern: 'tocapu_band' },
  singer: { a: '#f0bc34', b: '#b5232e', trim: '#8a1626', hat: '#b5232e', mantle: '#b5232e', pattern: 'diamond' },
  earth: { a: '#a8642e', b: '#e8c070', trim: '#6a3418', hat: '#8a4a26', mantle: '#7a4a2a', pattern: 'plain' },
  earth2: { a: '#8a3a30', b: '#e8c070', trim: '#4a2018', hat: '#6a3a26', mantle: '#4a5a6a', pattern: 'stripes' },
  earth3: { a: '#c9ae84', b: '#7a4028', trim: '#7a4028', hat: '#a8642e', mantle: '#8a5a38', pattern: 'band' },
  earth4: { a: '#4f6a4a', b: '#e8d4a0', trim: '#b8502c', hat: '#8a4a26', mantle: '#9a4a30', pattern: 'plain' },
  spain: { a: '#3a2a26', b: '#3a2a26', trim: '#6a4a34', hat: '#b9c2cc', mantle: '#5a1e22', pattern: 'plain', arm: '#3a2a26', leg: '#54483e' },
  spain2: { a: '#6a2022', b: '#6a2022', trim: '#caa060', hat: '#b9c2cc', mantle: '#2a2a34', pattern: 'plain', arm: '#8a7a5c', leg: '#3a3230' },
  spain3: { a: '#8e7c5a', b: '#8e7c5a', trim: '#5a4630', hat: '#b9c2cc', mantle: '#33402e', pattern: 'plain', arm: '#6a5a44', leg: '#2e2a2c' },
  spain4: { a: '#2c3a4e', b: '#2c3a4e', trim: '#b9a06a', hat: '#b9c2cc', mantle: '#1e1c22', pattern: 'plain', arm: '#2c3a4e', leg: '#5a2a28' },
};
const SKIN = ['#b0714a', '#a8683f', '#9c6239', '#bb7c52', '#a56a45'], SKIN_ES = ['#d6a07a', '#c98c62', '#e0b090', '#cf9670'], COATS = [['#7a3f1e', '#1a1210'], ['#3a2018', '#120c0c'], ['#9a5426', '#6a3416'], ['#b9b2a8', '#5a5450'], ['#1f1a1c', '#0c0a0c'], ['#c79a5c', '#2a1a12']];
/** kind presets. weapons: list drawn per squad of `squad` men; the front rank carries `front` */
export const KINDS = {
  inca_army: { cls: 'soldier', anim: 'guard', drill: .9, variation: .35, jitter: .05, livery: ['crimson', 'bone', 'crimson', 'ochre', 'chequer_red', 'indigo'], weapons: ['pike', 'spear', 'mace', 'pike', 'spear', 'axe'], shields: .35, helmet: 1, crest: .0, banners: 100, squad: 10, opts: [O.FRINGE] },
  inca_guard: { cls: 'soldier', anim: 'guard', drill: 1, variation: .12, jitter: .015, livery: 'guard', weapons: ['mace'], shields: 0, helmet: 1, crest: 1, banners: 0, squad: 10, disc: 1, spools: 1, metal: 0, opts: [O.FRINGE] },
  inca_noble: { cls: 'civil', anim: 'idle', drill: .3, variation: .4, jitter: .2, livery: ['court', 'court_dark', 'court_ochre'], mix: 1, mantle: 1, crown: .55, disc: .6, spools: 1, metals: [0, 1, 0, 2, 0, 1] },
  // the lords of the litter: no cloak to catch in the poles, silver and gold on their heads and ears, a disc on a few
  litter_bearer: { cls: 'civil', anim: 'shoulder', drill: .85, variation: .3, jitter: .05, livery: ['bearer_deep', 'bearer_mid', 'bearer_deep', 'bearer_worn'], mix: 1, weapons: ['none'], fillet: true, disc: .30, spools: 1, metals: [1, 1, 0, 1, 0] },
  inca_servant: { cls: 'civil', anim: 'idle', drill: .6, variation: .25, jitter: .12, livery: 'white' },
  inca_sweeper: { cls: 'civil', anim: 'sweep', drill: .7, variation: .2, jitter: .1, livery: 'chequer_red', weapons: ['broom'] },
  aclla: { cls: 'civil', anim: 'idle', drill: .5, variation: .25, jitter: .1, livery: 'white', female: 1, mantleCol: '#b5232e' },
  commoner: { cls: 'civil', anim: 'idle', drill: 0, variation: 1, jitter: .45, livery: ['earth', 'earth2', 'earth3', 'earth4'], mantle: .5, female: .45 },
  commoner_f: { cls: 'civil', anim: 'idle', drill: 0, variation: 1, jitter: .45, livery: ['earth2', 'earth3', 'earth4'], female: 1 },
  bearer: { cls: 'civil', anim: 'carry', drill: .2, variation: .7, jitter: .15, livery: ['earth', 'earth3', 'bone'], bundle: 1 },
  gold_bearer: { cls: 'civil', anim: 'carry', drill: .3, variation: .4, jitter: .1, livery: ['white', 'bone'], gold: 1 },
  singer: { cls: 'civil', anim: 'sing', drill: .95, variation: .2, jitter: .06, livery: ['singer', 'lord'], crown: 1, mantle: 1, disc: .5, metal: 0 },
  spaniard: { cls: 'spaniard', anim: 'idle', drill: .2, variation: .8, jitter: .25, livery: ['spain', 'spain2', 'spain3', 'spain4'], weapons: ['sword', 'spear', 'sword'], shields: .4, steelhat: .8, mantle: .25, es: 1, squad: 1 },
  rider: { cls: 'spaniard', livery: ['spain', 'spain2', 'spain3', 'spain4'], weapons: ['lance'], shields: .5, steelhat: 1, es: 1, squad: 1 },
  horseman: { species: 'horse', riders: 'rider', anim: 'idle', drill: .1, variation: .6, jitter: .12 },
  tent_row: { species: 'tent', anim: 'idle', drill: 0, variation: .5, jitter: .10 },
};
KINDS.puna_warrior = { ...KINDS.inca_army, livery: ['earth3', 'earth'], helmet: 0, weapons: ['spear', 'mace'], banners: 0, drill: .2 };
const W = { mace: O.MACE, axe: O.AXE, spear: O.SPEAR, pike: O.SPEAR, broom: O.BROOM, torch: O.TORCH, banner: O.BANNER, sword: O.SWORD, lance: O.LANCE, sling: O.SLING };
const h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** write one person's (or horse's, or tent's) look into the B texels at q */
export function dress(B, q, o, p, k, R) {
  const v = o.variation, j = () => (R() - .5) * v, set = (i, a, b, c, d) => { B[q + i] = a; B[q + i + 1] = b; B[q + i + 2] = c; B[q + i + 3] = d; };
  if (o.species === 'horse') { const h = o.coat ? [].concat(o.coat) : COATS, cc = h[R() * h.length | 0], [a, b] = Array.isArray(cc) ? cc : [cc, '#1a1210']; set(0, pack(a, j() * .08), pack(b), pack(['#8a1c24', '#2a3a5a', '#5a4428'][R() * 3 | 0]), 0); set(8, 0, 0, 0, 0); set(12, 1, 1 + j() * .06, 1, 0); return; }
  if (o.species === 'tent') { const big = R() < .06; set(0, pack(o.cloth || '#f3ecdc', j() * .07, j() * .015), pack('#e8dcc0'), pack(big ? '#c9962c' : ['#b5232e', '#c9962c', '#2a4a86', '#b5232e'][h2(p.block ?? (k / 40 | 0), 3) * 4 | 0]), 0); set(8, 0, 0, 0, 0); set(12, 1, (big ? 1.5 : 1) * (1 + j() * .3), 1 + j() * .2, 0); B[q + 18] = R() < .55 ? .45 + .55 * R() : .1; return; }
  // squads keep one livery and one weapon; the block id wins when the formation has streets
  const row = p.rb ?? p.row ?? (k / 10 | 0), col = p.cb ?? p.col ?? k % 10, sq = o.squad || 10, id = p.block ?? (p.row != null ? (p.row / sq | 0) * 31 + (p.col / sq | 0) : k / (sq * 10) | 0), pick = (l, s) => l[(h2(id + 1, s) * 997 | 0) % l.length];
  let L = o.livery; if (typeof L === 'function') L = L(k, p); if (Array.isArray(L)) L = o.variation > .6 || sq === 1 || o.mix ? L[R() * L.length | 0] : L[id % L.length]; if (typeof L === 'string') L = LIVERY[L] || LIVERY.crimson; const pat = PATTERN[o.pattern || L.pattern] ?? 0, es = o.es;
  let weap = o.weapon; if (typeof weap === 'function') weap = weap(k, p); if (weap == null) { const l = o.weapons || ['none']; weap = sq === 1 ? l[R() * l.length | 0] : l[id % l.length]; } if (o.torches && R() < o.torches) weap = 'torch'; if (o.banners && (p.row != null ? row % 10 === 0 && col % Math.max(4, o.banners / 10) === 4 : k % o.banners === 5)) weap = 'banner';
  let o1 = 0, o2 = 0; const on = (x, y = 1) => { if (x && (y >= 1 || R() < y)) { if (x < 23) o1 |= 1 << x; else o2 |= 1 << (x - 23); return true; } return false; }; const fem = o.female && R() < o.female;
  if (fem) { on(O.LONG); on(O.HAIR); on(O.NANACA, .8); on(O.MANTLE); } else { on(O.TUNIC); on(O.LEGS); on(O.HAIR); const crown = o.crown && on(O.CROWN, o.crown); if (o.helmet) { on(O.HELMET, o.helmet); on(O.CREST, o.crest || (weap === 'banner' || row === 0 ? .9 : .0)); } else if (o.steelhat) on(O.STEELHAT, o.steelhat); else if (o.fillet) on(O.FILLET); else if (!crown && !es) on(O.LLAUTU); on(O.MANTLE, o.mantle || (o.helmet && row === 0 ? .8 : 0)); }
  on(W[weap]); if (weap !== 'pike' && weap !== 'banner' && weap !== 'torch' && !(o.weapons?.[0] === 'broom')) { const s = o.shields || 0; if (!es && o.helmet) { if (s && (row % 10 === 0 || (weap === 'mace' && h2(id, 5) < s * 1.6))) on(O.SHIELD); } else if (es) on(O.RODELA, s); } for (const x of o.opts || []) on(x); on(O.DISC, o.disc || (o.helmet && row === 0 ? .7 : 0)); on(O.SPOOLS, o.spools || 0); on(O.BUNDLE, o.bundle || 0); on(O.GOLDJAR, o.gold || 0);
  const skin = es ? SKIN_ES[R() * 4 | 0] : SKIN[R() * 5 | 0], sk = pack(o.skin || skin, j() * .05), dl = j() * .07, dh = j() * .02, big = v > .6; const A = big ? pack(L.a, dl * 1.6, dh * 1.5) : pack(L.a, dl, dh);
  set(0, A, pack(L.b, dl * .6), pack(L.trim), sk); set(4, L.arm ? pack(L.arm, dl) : fem ? sk : sk, L.leg ? pack(L.leg, dl) : sk, pack(o.hatCol || L.hat, j() * .08), pack(o.mantleCol || L.mantle, j() * .08)); set(8, o1, o2, pat, o.metal ?? (o.metals ? o.metals[R() * o.metals.length | 0] : o.helmet ? 2 : 0));
  set(12, weap === 'pike' ? (o.pike || 2.5) * (1 + j() * .06) : weap === 'spear' ? 1.1 : 1, (es ? .99 : .945) * (fem ? .94 : 1) * (1 + j() * .09), 1 + j() * .12, pack(es ? ['#3d2619', '#1d1a22', '#5d3820', '#8d8a88'][R() * 4 | 0] : '#15121a'));
}
