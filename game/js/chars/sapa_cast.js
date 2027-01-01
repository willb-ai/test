// Which cast ids are the Sapa Inca, and how each is dressed. human.js asks sapaFor(id, spec) before anything else; until his model is loaded the sculpted man in body/cast_atahualpa.js stands in.
//   atahualpa          the baths, the audience: everything on
//   atahualpa_litter   Cajamarca, 16 November: the same man on the litter
//   atahualpa_captive  a prisoner who still holds court (Pedro Pizarro saw him keep fringe, women and bat-hair mantle): feathers gone
//   atahualpa_last     26 July 1533: no fringe, no disc, a plain dark band and the dark mantle. Anyone who passes hat: null gets this one too
import { CAST } from './cast.js';
import { createSapa, sapaReady } from './sapa_body.js';
export { preloadSapa } from './sapa_body.js';
export const SAPA = { atahualpa: 'court', atahualpa_litter: 'litter', atahualpa_captive: 'captive', atahualpa_last: 'last' };
const copy = (id, of) => CAST[id] ||= { ...CAST[of], human: { ...CAST[of].human, person: id, heroId: id } }; copy('atahualpa_litter', 'atahualpa'); copy('atahualpa_last', 'atahualpa_captive');
for (const id in SAPA) CAST[id].human.heroId ||= id;
export const sapaFor = (id, spec = {}) => SAPA[id] && sapaReady() ? createSapa({ sapa: spec.hat === null ? 'last' : SAPA[id], seed: spec.seed }) : null;
