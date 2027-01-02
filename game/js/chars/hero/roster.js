// Who in the cast is played by which generated model. human.js asks here first (createFrom); anyone not listed, or whose model is not loaded, stays with the sculpted people.
//   HEROES[model]   the model's own defaults
//   dyeC/dyeK cloth colour and share, dyes: the same per man of a squad, plain/trim: the checks become plain cloth with bands of that colour, m2: every other man of a squad is this model instead
//   ROLES[castId]   { m: model, ...fixed looks } | { m, squad: 1 } = a company: every seed is another man (face, skin, hair, build, dye, wear)
import { CAST } from '../cast.js';
import { loadHero, heroReady } from './asset.js';
import { createHero } from './hero.js';
import { lookFor } from './vary.js';
export const HEROES = { pizarro: {}, guard: {}, soldier: {}, soto: {}, valverde: {} };
/** generated faces on the sewn wardrobe (kit.js): whoever would otherwise share a face with someone he stands beside. Each entry is a face of its own: another scan, or the same one with other bones, other hair, other years */
export const KITS = {
  // Francisco at sixty-five, in the black gown of his youth
  pizarro_1541: { m: 'pizarro', own: 1, age: 1 },
  // Hernando: "a tall, heavy man, the tongue and lips thick, the tip of the nose fleshy and inflamed" (Oviedo). Juan and Gonzalo: in their twenties
  hernando: { m: 'soldier', k: .8, shape: { headFat: .8, headWide: .25, noseVol: .35, noseTipW: .75, noseWide: .45, noseFlare: .3, lipLow: .2, lipUp: .15, jawBone: .5, neckWide: .6, browOut: .3 }, nose: .55, age: -.15, cloak: ['#241a20', .92], set: { height: 1.87, hair: { style: 'bob', color: '#1d130e' }, beard: { style: 'beard_full', color: '#1a110c' }, outfit: [['hose', { c: '#1c1416' }], ['breeches_paned', { c: '#241519', c2: '#4a1d1c' }], ['doublet', { c: '#2a1418' }], ['cuirass', { steel: { c: '#57493a' } }], ['boots_tall', { c: '#241811', cuff: '#33231a' }], ['gloves', { c: '#3a2519' }], 'belt_armour'] } },
  juan: { m: 'valverde', k: 1, shape: { noseLong: -.5, noseConvex: -.3, cheekVol: .25, headFat: .1, jawBone: .25, chinOut: .2, lipLow: .35, lipUp: .3 }, age: -1, set: { hair: { style: 'swept_young', color: '#3e2714' }, beard: null, drop: ['cape'] } },
  gonzalo: { m: 'soldier', k: 1.1, shape: { headFat: -.48, headWide: -.24, cheekBone: .55, cheekVol: -.26, noseLong: .38, noseHump: .7, noseTipW: -.25, jawBone: -.3, chinWide: -.4, chinTall: .3 }, age: -.8, skinT: [.92, .86, .81], set: { hair: { style: 'short', color: '#17100c' }, beard: { style: 'goatee', color: '#17100c' }, drop: ['cape'] } },
  // Lima: the half-brother who dies beside the Marquis, the man who leads the killers, a captain of Chile
  alcantara: { m: 'soldier', k: 1, shape: { headFat: -.25, noseLong: .5, noseHump: .6, noseTipW: -.3, noseVol: -.25, cheekVol: -.3, jawBone: .1, chinTall: .3, temple: -.3 }, age: .35, set: { hair: { style: 'swept', color: '#3a2a1e', color2: '#7d756c' }, beard: { style: 'beard_full', color: '#33251b', color2: '#8a8177' } } },
  rada: { m: 'soto', k: 1, shape: { headFat: -.8, temple: -.6, cheekVol: -.8, noseLong: .5, noseHump: .5, jawBone: .4, eyeFold: .5 }, age: .7, set: { hair: { style: 'swept', color: '#4a4540', color2: '#b4aea6' }, beard: { style: 'beard_old', color: '#57524c', color2: '#b9b3aa' } } },
  chileno_captain: { m: 'valverde', k: 1, shape: { headFat: -.2, noseConvex: -.2, noseLong: -.2, jawBone: .6, chinWide: .5, browOut: .5, cheekBone: .4 }, age: .1, set: { hair: { style: 'curly', color: '#1c130e' }, beard: { style: 'beard_pointed', color: '#1c130e' } } },
  friar: { m: 'valverde', k: 1, shape: { headFat: 1, faceRound: .9, neckDouble: .6, cheekVol: .8, noseLong: -.6, noseConvex: -.6, noseVol: .5, noseTipW: .6, chinTall: -.5, jawBone: -.3 }, nose: .25, age: -.3, set: { hair: { style: 'tonsure', color: '#4a3a30' } } },
};
/** half of every Spanish company: men in the sewn wardrobe (caps, kettle hats, bare heads) under faces of their own, so a squad is not one coat and one helmet. Picked by seed */
const MATES = [
  { m: 'valverde', k: .8, shape: { noseLong: -.4, noseConvex: -.5, jawBone: .3 }, age: -.8, set: { hair: { style: 'cropped', color: '#5a3c22' }, beard: null, hat: null } },
  { m: 'soldier', k: .8, shape: { headFat: -.5, noseLong: .5, noseHump: .6, noseWide: -.4, cheekVol: -.5, chinTall: .5 }, age: -.1, set: { hair: { style: 'swept', color: '#64482e' }, beard: { style: 'beard_full', color: '#54402c' }, hat: null } },
  { m: 'valverde', k: .9, shape: { headFat: .5, jawBone: .7, noseVol: .6, noseLong: -.5, chinWide: .6, browOut: .5 }, age: .15, skinT: [.86, .80, .74], set: { hair: { style: 'short', color: '#1c1410' }, beard: { style: 'scruff', color: '#1c1410' }, hat: ['cap_wool', { c: '#6b2c20' }] } },
  { m: 'soldier', k: .9, shape: { headFat: .6, faceRound: .6, noseLong: -.5, noseVol: .3, cheekVol: .7, jawBone: -.3 }, age: -.5, skinT: [1.08, 1.06, 1.05], set: { hair: { style: 'curly', color: '#6a4630' }, beard: { style: 'goatee', color: '#5a3a26' }, hat: 'kettle' } },
  { m: 'valverde', k: .7, shape: { noseHump: .8, noseLong: .2, headFat: -.5, cheekBone: .6, lipLow: .4 }, age: .45, set: { hair: { style: 'short_grey', color: '#6d655c', color2: '#a39c92' }, beard: { style: 'beard_full', color: '#5f574f' }, hat: ['flatcap', { felt: '#2c2622' }] } },
];
const mixed = id => ROLES[id]?.m === 'soldier' && ROLES[id].squad;
/** the kit a cast id is played with, or undefined */
export const kitOf = (id, seed) => KITS[id] || (mixed(id) && seed > 0 && (seed * 5 + 1) % 2 ? MATES[(seed * 3 + mixed(id) >> 1) % MATES.length] : undefined), kitsOf = id => KITS[id] ? [KITS[id]] : mixed(id) ? MATES : [];
export const ROLES = {
  pizarro: { m: 'pizarro', cloak: 1, rest: { press: .1 } }, pizarro_1527: { m: 'pizarro', wear: .95, tint: '#8a7a66' }, pizarro_gala: { m: 'pizarro', cloak: 1 },
  soto: { m: 'soto' }, valverde: { m: 'valverde', iris: '#3a3226' },
  rodelero: { m: 'soldier', squad: 1 }, ballestero: { m: 'soldier', squad: 2 }, arcabucero: { m: 'soldier', squad: 3 }, piquero: { m: 'soldier', squad: 4 }, chileno: { m: 'soldier', squad: 5, wear: .8 },
  jinete: { m: 'soto', m2: 'soldier', squad: 6, dyes: [['#5a2a26', .6], ['#36424e', .5], ['#6a5638', .6], [0], ['#4a5038', .6], ['#705040', .55]] },
  // the Inca's army: one checkered tunic, every company in its own livery (Xerez: 'vestidos de una librea de colores a manera de escaques')
  inca_guard: { m: 'guard', squad: 1 }, inca_sweeper: { m: 'guard', squad: 2, dyes: [['#b4402c', .8]], plain: .1 },
  inca_macero: { m: 'guard', squad: 3, dyes: [['#a8321f', .85]], plain: 1, trim: '#d8b050' }, inca_lancero: { m: 'guard', squad: 4, dyes: [['#b88a34', .7]], plain: .1 },
  inca_hachero: { m: 'guard', squad: 5, dyes: [['#2c5a50', .85]], plain: 1, trim: '#d8b050' }, inca_hondero: { m: 'guard', squad: 6, dyes: [['#34608c', .8]], plain: 1, trim: '#e0d6bc' },
  inca_captain: { m: 'guard', squad: 7, dyes: [['#6a2040', .85]], plain: 1, trim: '#e6b848', heightK: 1.02 }, inca_litter_bearer: { m: 'guard', squad: 8, dyes: [['#2a4a94', .85]], plain: 1, trim: '#d9d2c0' },
};
for (const id in { ...ROLES, ...KITS }) if (CAST[id]?.human) CAST[id].human.heroId = id; // survives every {...cast.human}; costs nobody anything
/** loads every model the given cast ids need (all when omitted). Never throws: a missing model just leaves its people as they were */
export async function preloadHeroes(ids, onStep) { const want = [...new Set((ids || Object.keys(ROLES)).flatMap(i => [ROLES[i]?.m, ROLES[i]?.m2]).filter(Boolean))]; let n = 0; await Promise.all(want.map(async m => { await loadHero(m); onStep?.(++n / want.length); })); }
let auto = 1;
/** createHuman's first question: a finished hero or null */
export function createFrom(id, seed, spec = {}) { let R = ROLES[id] || (HEROES[id] && { m: id, squad: id === 'guard' || id === 'soldier' ? (seed > 1 ? 1 : 0) : 0 }); if (!R || spec.noHero || !heroReady(R.m)) return null; const s = seed ?? auto++; if (R.m2 && s % 2 && heroReady(R.m2)) R = { ...R, m: R.m2 }; return createHero({ ...HEROES[R.m], ...lookFor(R, s), ...(spec.hero && typeof spec.hero === 'object' ? spec.hero : {}), model: R.m, seed: s, crowd: !!spec.crowd }); }
