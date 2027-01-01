// The leaves of the book, in order, and the way from any CODEX id to a leaf.
//   FOLIOS {id: folio}   ORDER [id]   folioFor(id) -> folio (made up from CODEX when the book has none)   keysFor(id) -> ids that open it
import { CODEX } from './codex.js';
import { PART1 } from './folios_1.js';
import { PART2 } from './folios_2.js';
import { PART3 } from './folios_3.js';
export const FOLIOS = { ...PART1, ...PART2, ...PART3 };
export const ORDER = Object.keys(FOLIOS);
export const FREE = new Set(['title', 'endnote']);
export const PARTS = { front: 'Of this book', gallo: 'The island', puna: 'The coast', sierra: 'The mountains', banos: 'The baths', cajamarca: 'The square', rescate: 'The ransom', vilcaconga: 'The road south', cusco: 'The navel', lima: 'The City of the Kings' };
const HEAD = { front: 'LIBRO', gallo: 'DESCVBRIMIENTO', puna: 'COSTA', sierra: 'SIERRA', banos: 'REAL DEL INGA', cajamarca: 'CONQVISTA', rescate: 'PRISION', vilcaconga: 'CAMINO', cusco: 'CIVDAD', lima: 'BVEN GOBIERNO' };
/** other names a level or the codex list may use for the same leaf */
const ALSO = {
  two_romes: 'rome romans new_rome roma',
  khipu_keeper: 'khipu quipu khipukamayuq khipukamayoq quipucamayoc', khipu_page: 'khipu_mystery', chasqui: 'chaski chasky', tambo: 'qollqa collca colca qullqa storehouse storehouses tampu', road: 'qhapaq_nan capac_nan inca_road roads', bridge: 'rope_bridge keshwa_chaca qeswachaka', mullu: 'spondylus', balsa: 'balsa_raft totora_raft', raft: 'first_raft', washing: 'molina alonso_de_molina', boys: 'felipillo martinillo interpreters', gorgona: 'isla_gorgona', line: 'isla_gallo gallo isla_del_gallo the_line', thirteen: 'trece los_trece', puna: 'puna_island isla_puna', horse: 'caballo horses', candia: 'pedro_de_candia', oracle: 'catequil huamachuco huaca', mocha: 'apacheta apu apus', vicuna: 'chaku vicunya', maize: 'sara corn', potato: 'papa chuno chunyu', coca: 'coca_leaf', condor: 'kuntur', cups: 'qero kero keros', regalia: 'maskaypacha mascapaicha mascaypacha llautu', weaving: 'qompi cumbi cloth aklla aclla acllas', chicha: 'aqha', litter: 'royal_litter', plaza: 'cajamarca cajamarca_plaza', book: 'breviary valverde_book', procession: 'taki', room: 'ransom ransom_room cuarto_del_rescate', melt: 'gold', chess: 'taptana pichca', chalcuchimac: 'challcuchima chalcuchima', brothers: 'huascar', batcloak: 'bat_cloak', night_moon: 'mama_quilla mama_killa eclipse comet', execution: 'garrote', sarpay: 'asarpay apurimac', trumpet: 'vilcaconga pututu', ceques: 'ceque cusco cuzco', calendar: 'inti_raymi inti', sky: 'yacana mayu dark_llama', mummies: 'mallki mallqui mummy', coricancha: 'qorikancha qoricancha willaq_umu golden_garden', suyus: 'tahuantinsuyu tawantinsuyu', siege: 'sacsayhuaman saqsaywaman cahuide', jauja: 'huanca guacrapaucar', lima: 'city_of_kings ciudad_de_los_reyes', world_turned: 'pachacuti', wordsquare: 'chuquillanto word_square', arms_inca: 'mace sling macana huaraca', arms_spain: 'sword arquebus crossbow steel', confession: 'ichuri', what_eat: 'gold_eaters', ranks: 'canari huanca_headdress', fires: 'night_of_fires', struck: 'censor',
};
const TO = {}; for (const k in ALSO) for (const a of ALSO[k].split(' ')) TO[a] = k;
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/[\s-]+/g, '_');
for (const id of ORDER) { const f = FOLIOS[id]; f.id = id; f.head ||= HEAD[f.lv]; }
export const leafId = id => { const n = norm(id); return FOLIOS[id] ? id : FOLIOS[n] ? n : TO[n] || id; };
export const keysFor = id => [id, ...(ALSO[id] ? ALSO[id].split(' ') : [])];

// the cord counts the player's own things
FOLIOS.khipu_page.nums = () => NUM; let NUM = [168, 0, 0, 0, 1];
FOLIOS.khipu_page.dyn = p => { const c = p?.choices || {}, n = v => Math.max(0, Math.min(9999, Math.round(+v || 0))), kills = n(c.kills ?? p?.kills); NUM = [168, n(p?.fama), n(p?.oro), n(p?.codex?.size ?? p?.codex?.length), n(p?.fe), Object.keys(c).length, n((p?.unlocked || 0) + 1), ...(kills ? [kills] : [])]; return NUM.join('.'); };
FOLIOS.khipu_page.bareText = 'silence';
// the square with letters gone: one of every family of mirrored places is always left standing
const S = FOLIOS.wordsquare; S.given = [24, 4, 19, 10, 21, 6, 13, 16, 12]; let solved = false; S.solved = () => solved; S.dyn = () => solved ? 's' : 'o'; export const setSolved = v => { solved = !!v; }; export const SQUARE = 'MICUCISUTUCUIUCUTUSICUCIM';

const MADE = new Map(), CAT = { people: 'PERSONAS', places: 'LVGARES', beasts: 'ANIMALES', plants: 'PLANTAS', arms: 'ARMAS', faith: 'CREENCIAS', customs: 'COSTVMBRES', treasure: 'TESORO' };
const caps = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z /·]/g, ' ').replace(/\s+/g, ' ').trim();
/** any id at all gives a leaf */
export function folioFor(id) {
  const k = leafId(id); if (FOLIOS[k]) return FOLIOS[k]; if (MADE.has(k)) return MADE.get(k); const e = CODEX[k] || {}, name = e.name || String(k).replace(/_/g, ' ');
  const f = { id: k, made: 1, cat: e.cat, name, native: e.native, t: name, pl: e.native && e.native !== name ? e.native : '', title: caps(name).slice(0, 34) || 'SIN NOMBRE', head: CAT[e.cat] || 'COSTVMBRES', es: 'Puse aqui la figura porque me la pidieron. Lo que es, lo dira mejor otro, que yo no lo vi sino de camino.', en: e.text || 'I have put the figure here because I was asked to. What it is, another will say better, for I only saw it in passing.', text: e.text, fact: e.fact, m: [{ h: 'a', es: 'Falta mucho.', en: 'Much is missing.' }], vig: { beasts: 'llama', plants: 'flower', arms: 'sword', treasure: 'keros', faith: 'sun', places: 'hills' }[e.cat] || 'toc', r: null, src: '' };
  MADE.set(k, f); return f;
}
