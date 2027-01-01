// Who in the cast is played by which generated model. human.js asks here first (createFrom); anyone not listed, or whose model is not loaded, stays with the sculpted people.
//   HEROES[model]   the model's own defaults
//   dyeC/dyeK cloth colour and share, dyes: the same per man of a squad, plain/trim: the checks become plain cloth with bands of that colour, m2: every other man of a squad is this model instead
//   ROLES[castId]   { m: model, ...fixed looks } | { m, squad: 1 } = a company: every seed is another man (face, skin, hair, build, dye, wear)
import { CAST } from '../cast.js';
import { loadHero, heroReady } from './asset.js';
import { createHero } from './hero.js';
import { lookFor } from './vary.js';
export const HEROES = { pizarro: {}, guard: {}, soldier: {}, soto: {}, valverde: {} };
export const ROLES = {
  pizarro: { m: 'pizarro', cloak: 1, rest: { press: .1 } }, pizarro_1527: { m: 'pizarro', wear: .95, tint: '#8a7a66' }, pizarro_gala: { m: 'pizarro', cloak: 1 }, pizarro_1541: { m: 'pizarro', wear: .25, hairK: 1.12 },
  soto: { m: 'soto' }, valverde: { m: 'valverde', iris: '#3a3226' },
  rodelero: { m: 'soldier', squad: 1 }, ballestero: { m: 'soldier', squad: 2 }, arcabucero: { m: 'soldier', squad: 3 }, piquero: { m: 'soldier', squad: 4 }, chileno: { m: 'soldier', squad: 5, wear: .8 },
  // the brothers: the family face, younger men
  hernando: { m: 'pizarro', cloak: 1, hairT: '#4a3022', skinT: [1.06, 1.0, .96], dyeC: '#5a2320', dyeK: .5, heightK: 1.035, rest: { press: .25, browDown: .15 } },
  juan: { m: 'soto', hairT: '#8a4a2a', skinT: [1.12, 1.08, 1.05], dyeC: '#7c2f2a', dyeK: .8, heightK: .985 }, gonzalo: { m: 'soto', hairT: '#3a2a20', skinT: [.96, .9, .86], dyeC: '#4c5a34', dyeK: .6, heightK: 1.01 },
  rada: { m: 'pizarro', hairT: '#6a5a4c', skinT: [.92, .86, .82], dyeC: '#3a3630', dyeK: .5, wear: .7 }, alcantara: { m: 'pizarro', hairT: '#7a6c60', skinT: [1.04, .98, .95], dyeC: '#54402c', dyeK: .6 }, chileno_captain: { m: 'soto', hairT: '#6a4630', skinT: [1.0, .95, .92], dyeC: '#5a4a3a', dyeK: .6, wear: .7 },
  friar: { m: 'valverde', iris: '#3c2a1c', hairT: '#8a8078', skinT: [1.05, 1.02, 1.0], heightK: .96 },
  jinete: { m: 'soto', m2: 'soldier', squad: 6, dyes: [['#5a2a26', .6], ['#36424e', .5], ['#6a5638', .6], [0], ['#4a5038', .6], ['#705040', .55]] },
  // the Inca's army: one checkered tunic, every company in its own livery (Xerez: 'vestidos de una librea de colores a manera de escaques')
  inca_guard: { m: 'guard', squad: 1 }, inca_sweeper: { m: 'guard', squad: 2, dyes: [['#b4402c', .8]], plain: .1 },
  inca_macero: { m: 'guard', squad: 3, dyes: [['#a8321f', .85]], plain: 1, trim: '#d8b050' }, inca_lancero: { m: 'guard', squad: 4, dyes: [['#b88a34', .7]], plain: .1 },
  inca_hachero: { m: 'guard', squad: 5, dyes: [['#2c5a50', .85]], plain: 1, trim: '#d8b050' }, inca_hondero: { m: 'guard', squad: 6, dyes: [['#34608c', .8]], plain: 1, trim: '#e0d6bc' },
  inca_captain: { m: 'guard', squad: 7, dyes: [['#6a2040', .85]], plain: 1, trim: '#e6b848', heightK: 1.02 }, inca_litter_bearer: { m: 'guard', squad: 8, dyes: [['#2a4a94', .85]], plain: 1, trim: '#d9d2c0' },
};
for (const id in ROLES) if (CAST[id]?.human) CAST[id].human.heroId = id; // survives every {...cast.human}; costs nobody anything
/** loads every model the given cast ids need (all when omitted). Never throws: a missing model just leaves its people as they were */
export async function preloadHeroes(ids, onStep) { const want = [...new Set((ids || Object.keys(ROLES)).flatMap(i => [ROLES[i]?.m, ROLES[i]?.m2]).filter(Boolean))]; let n = 0; await Promise.all(want.map(async m => { await loadHero(m); onStep?.(++n / want.length); })); }
let auto = 1;
/** createHuman's first question: a finished hero or null */
export function createFrom(id, seed, spec = {}) { let R = ROLES[id] || (HEROES[id] && { m: id, squad: id === 'guard' || id === 'soldier' ? (seed > 1 ? 1 : 0) : 0 }); if (!R || spec.noHero || !heroReady(R.m)) return null; const s = seed ?? auto++; if (R.m2 && s % 2 && heroReady(R.m2)) R = { ...R, m: R.m2 }; return createHero({ ...HEROES[R.m], ...lookFor(R, s), ...(spec.hero && typeof spec.hero === 'object' ? spec.hero : {}), model: R.m, seed: s, crowd: !!spec.crowd }); }
