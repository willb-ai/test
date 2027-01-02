// Which music answers which id, where. Levels keep asking for the ids they always asked for; this table decides who plays.
// '<cue>' a movement of the Mass (mass_cues.js) | null the synthesised score (score.js): Inca places and people, and fights that are theirs
// Lookup order: level.stage, level.*, *. Anything not named stays synthesised. Ids 'mass_<cue>' ask for a movement outright.
// The Kyrie is not in this table and cannot be asked for by id: see audio.kyrie.
export const MAP = {
  '*': { title: 'quitollis', credits: 'benedictus', battle_puna: 'gloria', ransom: 'quoniam', lima_morning: 'incarnatus', last_stand: 'sedes' },
  gallo: { lament: { tide: 'gratias', '*': null } },
  puna: { beach: { embark: 'laudamus', sea: 'domine', '*': 'domine' } },
  sierra: { sierra_explore: { fork: 'laudamus', stair: 'gratias', puna: 'domine', '*': null } },
  banos: { cajamarca_eve: { return: 'incarnatus', orders: null, '*': null } },
  cajamarca: { cajamarca_eve: 'incarnatus' },
  rescate: { ransom: 'quoniam', trial: 'benedictus' },
  vilcaconga: { ride_night: 'credo', battle_sierra: 'fugue' },
  cusco: { battle_sierra: 'fugue', cusco_glory: { entry: 'sanctus', founding: 'osanna', '*': null } },
};
/** The ransom goes bad as the room fills: 0 clean .. 1 (rescate, by stage) */
export const CURDLE = { rescate: (i, n) => n > 1 ? Math.max(0, i / (n - 1) - 0.15) / 0.85 : 0 };
export function cueFor(id, level, stage) {
  if (id.startsWith('mass_')) return id.slice(5); const look = q => q === undefined ? undefined : q && typeof q === 'object' ? (q[stage] !== undefined ? q[stage] : q['*']) : q; const a = look(MAP[level]?.[id]); return a !== undefined ? a : MAP['*'][id] ?? null;
}
