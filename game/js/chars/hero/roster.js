// Who in the cast is played by which generated model. human.js asks here first (createFrom); anyone not listed, or whose model is not loaded, stays with the sculpted people.
//   HEROES[model]   the model's own defaults
//   ROLES[castId]   { m: model, ...fixed looks } | { m, squad: 1 } = a company: every seed is another man (face, skin, hair, build, dye, wear)
import { CAST } from '../cast.js';
import { loadHero, heroReady } from './asset.js';
import { createHero } from './hero.js';
import { lookFor } from './vary.js';
export const HEROES = { pizarro: {}, guard: {}, soldier: {}, soto: {}, valverde: {} };
export const ROLES = {
  pizarro: { m: 'pizarro', rest: { press: .1 } }, pizarro_1527: { m: 'pizarro', wear: .95, tint: '#8a7a66' }, pizarro_gala: { m: 'pizarro', cloak: 1 }, pizarro_1541: { m: 'pizarro', wear: .25, hairK: 1.12 },
  soto: { m: 'soto' }, valverde: { m: 'valverde' },
  rodelero: { m: 'soldier', squad: 1 }, ballestero: { m: 'soldier', squad: 2 }, arcabucero: { m: 'soldier', squad: 3 }, piquero: { m: 'soldier', squad: 4 }, chileno: { m: 'soldier', squad: 5, wear: .8 },
  inca_guard: { m: 'guard', squad: 1 },
};
for (const id in ROLES) if (CAST[id]?.human) CAST[id].human.heroId = id; // survives every {...cast.human}; costs nobody anything
/** loads every model the given cast ids need (all when omitted). Never throws: a missing model just leaves its people as they were */
export async function preloadHeroes(ids, onStep) { const want = [...new Set((ids || Object.keys(ROLES)).map(i => ROLES[i]?.m).filter(Boolean))]; let n = 0; await Promise.all(want.map(async m => { await loadHero(m); onStep?.(++n / want.length); })); }
let auto = 1;
/** createHuman's first question: a finished hero or null */
export function createFrom(id, seed, spec = {}) { const R = ROLES[id] || (HEROES[id] && { m: id, squad: id === 'guard' || id === 'soldier' ? (seed > 1 ? 1 : 0) : 0 }); if (!R || spec.noHero || !heroReady(R.m)) return null; const s = seed ?? auto++; return createHero({ ...HEROES[R.m], ...lookFor(R, s), ...(spec.hero && typeof spec.hero === 'object' ? spec.hero : {}), model: R.m, seed: s, crowd: !!spec.crowd }); }
