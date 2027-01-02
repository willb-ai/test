// Everyone in the game who stands on two legs. createHuman(spec) is the one door: it hands the part to
//   1. the Sapa Inca's own model            (sapa_body.js)
//   2. a generated model listed in hero/roster.js, once it is loaded
//      (or a generated face over the sewn wardrobe: KITS in the roster, hero/kit.js)
//   3. the sculpted people of body/         (body/human.js, docs/CHARACTERS.md)
// and translates the words older call sites still use ({outfit:[['cuera',{}]], hat:'hat_felt', skin:'#4a2c1e', face:{age:.9}}) into the new wardrobe.
import { CAST } from './cast.js';
import { createHuman as createBody, preloadHumans as preloadBody, PEOPLE, person } from './body/human.js';
import './body/cast.js';
import { SAPA, sapaFor, preloadSapa } from './sapa_cast.js';
import { createFrom, preloadHeroes, ROLES, kitOf } from './hero/roster.js';
import { createKit, preloadKits } from './hero/kit.js';
import { loadCrowdPeople } from './crowd_geo.js';
import { LEVEL_PEOPLE, ALWAYS } from './level_people.js';
export { PEOPLE, LEVEL_PEOPLE };
export { demo } from './body/demo.js';
/** the cast id or people id a spec plays */
const partOf = s => typeof s === 'string' ? s : s.person || s.heroId || null;

// ------------------------------------------------------------------ old words -> new wardrobe
const HAT = { flatcap_black: ['flatcap', { felt: '#1c191b' }], hat_felt: 'hat_black', mascapaicha: 'llautu_royal', bonnet: 'bonete', cap_red: 'cap_wool', veil: 'coif', llautu_red: 'llautu', llautu_plain: 'llautu', llautu_blue: 'llautu', llautu_sling: 'llautu', nanaca_white: 'nanaca', helmet_crest_red: 'helmet_crest' };
const HAIR = { bun: 'long_f', swept: 'swept', thin: 'thin_old' }, BEARD = { full: 'beard_full', short: 'beard_full', thin: 'beard_thin', thin_long: 'beard_old', big: 'beard_big', pointed: 'beard_pointed', goatee: 'goatee', scruff: 'scruff', stubble: null, shadow: null };
/** dyes of the old toon palette, sobered for real cloth */
const dye = h => { if (!/^#[0-9a-f]{6}$/i.test(h || '')) return h; const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), l = c[0] * .3 + c[1] * .59 + c[2] * .11; return '#' + c.map(v => Math.round((v + (l - v) * .24) * (l < 40 ? 1 : .88)).toString(16).padStart(2, '0')).join(''); };
const c1 = o => o.c ? { c: dye(o.c) } : {}, CLOTH = {
  cuera: o => [[o.torn ? 'jerkin_torn' : 'jerkin', c1(o)]], plate: () => [['breastplate', {}]], mail: () => ['cota'], boots: o => [[o.h === 'thigh' ? 'boots_tall' : 'boots', c1(o)]], cape: o => [[(o.len || 0) > .8 ? 'cloak' : 'cape', c1(o)]],
  gown: o => [['gown_plain', c1(o)]], sayo: o => [[o.waist === 'high' ? 'coat_old' : 'sayo', c1(o)]], belt: o => [o.scabbard ? 'belt' : 'belt_pouch'], unku: o => [['unku_plain', { cloth: { c: dye(o.c), pattern: o.pattern === 'stripes' ? 'lines' : 'rows', tint: 1 } }]], anacu: o => [['acsu', { cloth: dye(o.c), hem: dye(o.c2) }], ['chumpi', { belt: { pattern: 'key' } }]],
  lliclla: o => [['lliclla', { cloth: { c: dye(o.c), pattern: 'rows', tint: 1 }, border: { c: dye(o.c2) } }]], yacolla: o => [['yacolla', { cloth: { c: dye(o.c) }, border: { c: dye(o.border || o.c) } }]], shirt: o => [[o.open ? 'shirt_ragged' : 'shirt', c1(o)]], gownf: o => [['kirtle', c1(o)], 'apron'],
};
const KEEP = new Set('hose breeches doublet shoes towel sandals brigandine escaupil neckcloth alpargatas chain rosary disc tupu satchel bandolier quiver'.split(' '));
function dress(list) { const o = []; for (const e of list) { const [n, p = {}] = Array.isArray(e) ? e : [e]; if (CLOTH[n]) o.push(...CLOTH[n](p)); else if (KEEP.has(n)) o.push([n, c1(p)]); } if (o.some(e => (e[0] || e) === 'coat_old')) return o.filter(e => !/^(shirt|belt_pouch)$/.test(Array.isArray(e) ? e[0] : e)); return o; }
/** old or new spec -> spec of body/human.js. New specs (skin as an object, or `fit`) pass through untouched */
function translate(s) {
  const id = partOf(s), base = PEOPLE[id], o = { person: id }; if (s.seed != null) o.seed = s.seed; if (!base) return { ...s, person: PEOPLE[s.preset] ? s.preset : 'rodelero' };
  for (const k in s) { const v = s[k]; switch (k) {
    case 'person': case 'heroId': case 'hero': case 'seed': case 'vary': case 'palette': case 'build': case 'height': case 'headScale': case 'bloodshot': case 'preset': case 'noHero': case 'crowd': break;
    case 'skin': if (typeof v === 'string') { const dark = parseInt(v.slice(1, 3), 16) < 96; o.skin = { ...o.skin, tone: v, ...(dark ? { flush: .2 } : {}) }; if (dark) o.race = { african: .8 }; } else o.skin = { ...o.skin, ...v }; break;
    case 'eyes': o.eyes = typeof v === 'string' ? { iris: v, red: .4 } : v; break;
    case 'face': if (v.age > .8) { const f = base.sex === 'f', an = /^(an|f_an)/.test(person(s, s.seed).skin.sheet); o.skin = { ...o.skin, sheet: f ? 'f_old' : an ? 'an_old' : 'eu_old', relief: 'old' }; o.face = { ...base.face, headFat: -.45, eyeBag: .6, laughLine: .6, cheekVol: -.5, jawDrop: .2 }; } break;
    case 'hair': { const b = person(s, s.seed).hair || {}, st = v?.style; o.hair = v && { ...b, ...v, style: !st ? b.style : st === 'long' ? base.sex === 'f' ? 'long_f' : 'long' : HAIR[st] || st }; if (v?.color) { o.hair.color2 = null; o.brows = { ...base.brows, color: v.color }; } break; }
    case 'beard': o.beard = v && BEARD[v.style] !== null ? { ...v, style: BEARD[v.style] || v.style } : null; if (v && BEARD[v.style] === null) o.skin = { ...o.skin, beardShade: 1 }; break;
    case 'outfit': o.outfit = s.fit ? v : dress(v); break; case 'fit': break;
    case 'hat': o.hat = hatOf(v); break; default: o[k] = v;
  } }
  return o;
}
const hatOf = v => v == null ? null : typeof v === 'string' ? HAT[v] || v : v;

// ------------------------------------------------------------------ the door
const companies = new Map();
export function createHuman(spec = {}) {
  const source = typeof spec === 'string' ? { person: spec } : spec, id = partOf(source);
  // Give the kit picker and the fallback scan the same recruit. Ordinary actors
  // have no explicit seed, so previously they always skipped the sewn wardrobe.
  let s = source, h = null;
  if (ROLES[id]?.squad && s.seed == null) {
    const seed = (companies.get(id) || 0) + 1;
    companies.set(id, seed);
    s = { ...s, seed };
  }
  if (SAPA[id]) h = sapaFor(id, s);
  else if (kitOf(id, s.seed) && s.heroId !== null) { h = createKit(id, translate({ ...s, person: id })); if (h) { const set = h.setHat; h.setHat = k => set(hatOf(k)); } }
  if (!h && ROLES[id] && !s.outfit && s.heroId !== null) h = createFrom(id, s.seed, s);
  if (!h) { h = createBody(translate({ ...s, person: id })); const set = h.setHat; h.setHat = k => set(hatOf(k)); }
  h.castId = id; return h;
}

// ------------------------------------------------------------------ loading
/** people of one level (or any list of cast ids / specs). lods: which detail levels to build ahead of time. Nobody else is loaded; anyone who turns up unannounced streams in */
export async function preloadHumans(ids, lods, onStep) {
  if (typeof lods === 'function') { onStep = lods; lods = null; } ids = Array.isArray(ids) ? ids : ids && LEVEL_PEOPLE[ids] ? [...ALWAYS, ...LEVEL_PEOPLE[ids]] : ALWAYS;
  const sapa = ids.some(i => SAPA[partOf(i)]), body = ids.filter(i => !SAPA[partOf(i)]).map(i => typeof i === 'string' ? i : translate(i)).filter(i => PEOPLE[partOf(i)]); let a = 0, b = 0; const step = () => onStep?.(.35 * a + .65 * b);
  await Promise.all([loadCrowdPeople(), sapa ? preloadSapa().catch(e => console.warn('sapa', e.message)) : null, preloadKits(ids.map(partOf)), preloadHeroes(ids.map(partOf), k => { a = k; step(); }), preloadBody(body, lods || [1, 2], k => { b = k; step(); })]); onStep?.(1);
}
/** the people of a level, by id: called by core/level.js before the level is built */
export const preloadLevel = (id, onStep) => preloadHumans(id, null, onStep);
