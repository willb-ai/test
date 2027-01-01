// Arms and men: what beats what, how long a blow takes to fall, and how each kind of fighter thinks. No numbers here ever reach the screen.
// A matchup is physical common sense (docs/research/07 s.7): horses ride down loose foot, spears and bolas stop horses, slings hurt the exposed and ring off steel.

/** id -> {name, es, strong:[ids it beats], weak:[ids that shrug it off], note} */
export const TYPES = {
  sword: { name: 'Steel sword', es: 'Espada', strong: ['sling', 'bolas', 'shot'], weak: ['mace'], note: 'Cuts cotton and wood. Useless at the end of another man’s reach.' },
  mace: { name: 'Star mace', es: 'Champi', strong: ['sword', 'lance'], weak: ['horse'], note: 'Needs no edge. What it lands on breaks, helmet or not.' },
  axe: { name: 'Two-handed axe', es: 'Hacha', strong: ['spear', 'sword'], weak: ['horse', 'shot'], note: 'Slow as a falling tree, and about as easy to stop.' },
  spear: { name: 'Spear', es: 'Lanza', strong: ['horse', 'lance'], weak: ['axe'], note: 'A horse will not run on to a point it can see.' },
  sling: { name: 'Sling', es: 'Honda', strong: ['horse', 'lance', 'shot'], weak: ['sword', 'mace'], note: 'Breaks a sword in two and kills a bareheaded man. A shield turns it.' },
  bolas: { name: 'Ayllu', es: 'Boleadoras', strong: ['horse', 'lance'], weak: ['spear'], note: 'Three stones and a cord, for the legs of horses.' },
  shot: { name: 'Crossbow and gun', es: 'Ballesta y arcabuz', strong: ['mace', 'axe', 'captain'], weak: [], note: 'One shot. Then a very long time.' },
  horse: { name: 'Horse', es: 'Caballo', strong: ['mace', 'sword', 'axe', 'sling', 'shot'], weak: ['spear', 'bolas'], note: 'On the flat, terror. On a slope, a tired animal.' },
  lance: { name: 'Horseman’s lance', es: 'Lanza jineta', strong: ['mace', 'sword', 'axe', 'sling', 'shot'], weak: ['spear'], note: 'Three metres of ash with the whole horse behind it.' },
  captain: { name: 'Captain', es: 'Capitán', strong: [], weak: ['sling'], note: 'He has done this before.' },
};
export const STRONG = 1.5, WEAK = 0.6;
/** multiplier for a blow of type `att` landing on a man of type `def` */
export function matchup(att, def) { const a = TYPES[att], d = TYPES[def]; if (!a || !d) return 1; if (a.strong.includes(def)) return STRONG; if (a.weak.includes(def)) return WEAK; return 1; }

/** wind: seconds from first movement to impact. rec: recovery after it. reach m, arc = half angle (rad), lunge = metres gained during the swing */
const M = (clip, wind, rec, dmg, o = {}) => ({ clip, wind, rec, dmg, poise: 16, reach: 2.05, arc: 0.95, lunge: 0.7, max: 1, knock: 1.5, swing: 'swing', ...o });
export const MOVES = {
  // ---- the player: steel, fast to start, honest about its recovery
  light1: M('light1', 0.21, 0.36, 21, { max: 2, lunge: 1.1, chain: 0.14 }),
  light2: M('light2', 0.2, 0.36, 23, { max: 2, lunge: 1.0, chain: 0.14 }),
  light3: M('light3', 0.32, 0.5, 36, { max: 3, lunge: 1.3, poise: 30, knock: 3, arc: 1.15, chain: 0.32 }),
  thrust: M('thrust', 0.27, 0.44, 27, { lunge: 2.6, reach: 2.35, arc: 0.5, poise: 20, chain: 0.2, pierce: true }),
  sweep: M('light2', 0.25, 0.42, 20, { max: 4, arc: 1.75, lunge: 0.5, poise: 20, chain: 0.2, knock: 2.4 }),
  heavy: M('heavy', 0.44, 0.58, 46, { max: 3, lunge: 1.5, reach: 2.25, arc: 1.05, poise: 48, heavy: true, knock: 4, hold: 0.17 }),
  riposte: M('riposte', 0.18, 0.44, 78, { lunge: 1.6, reach: 2.7, arc: 0.7, poise: 60, riposte: true, knock: 4 }),
  saddle: M('light1', 0.24, 0.36, 34, { reach: 3.0, arc: 1.7, lunge: 0, upper: true, poise: 32, max: 2, knock: 4 }),
  saddle_lance: M('lance_thrust', 0.3, 0.46, 52, { reach: 3.5, arc: 0.9, lunge: 0, upper: true, poise: 60, knock: 6, type: 'lance' }),
  // ---- the army of Tawantinsuyu
  mace_side: M('mace_swing', 0.66, 0.62, 23, { lunge: 1.2, arc: 0.95, poise: 24 }),
  mace_back: M('mace_swing', 0.5, 0.7, 20, { lunge: 1.0, arc: 1.0, poise: 24 }),
  mace_over: M('mace_over', 0.9, 0.85, 34, { lunge: 1.5, arc: 0.55, poise: 46, heavy: true, knock: 3.5 }),
  spear_poke: M('spear_thrust', 0.58, 0.55, 19, { reach: 2.95, arc: 0.34, lunge: 1.0, poise: 16, pierce: true }),
  spear_long: M('spear_thrust', 0.82, 0.75, 28, { reach: 3.1, arc: 0.34, lunge: 2.2, poise: 30, pierce: true }),
  axe_wide: M('axe_swing', 0.95, 0.9, 34, { reach: 2.5, arc: 1.35, lunge: 1.1, poise: 60, heavy: true, knock: 5, armour: true }),
  axe_down: M('mace_over', 1.05, 1.0, 44, { reach: 2.35, arc: 0.5, lunge: 1.5, poise: 70, heavy: true, knock: 4, armour: true }),
  shove: M('parry', 0.3, 0.6, 7, { reach: 1.9, arc: 0.9, lunge: 0.5, poise: 30, knock: 5, blunt: true }),
  // ---- captains: the blow the sun warns you about cannot be parried, only refused
  leap: M('mace_over', 1.12, 1.05, 46, { reach: 2.5, arc: 0.95, lunge: 5.2, poise: 90, heavy: true, unblockable: true, knock: 6, armour: true, dust: true }),
  reap: M('axe_swing', 1.02, 0.95, 38, { reach: 2.9, arc: 2.3, lunge: 0.9, poise: 90, heavy: true, unblockable: true, knock: 6, armour: true, dust: true }),
  quick1: M('mace_swing', 0.5, 0.3, 18, { lunge: 1.5, poise: 22, armour: true }),
  quick2: M('light2', 0.42, 0.34, 18, { lunge: 1.2, poise: 22, armour: true }),
  quick3: M('mace_over', 0.78, 0.95, 32, { lunge: 1.7, arc: 0.6, poise: 44, heavy: true, knock: 4, armour: true }),
  // ---- men of Castile (and of Chile)
  cut1: M('light1', 0.5, 0.42, 21, { lunge: 1.3 }), cut2: M('light2', 0.42, 0.45, 21, { lunge: 1.1 }), cut3: M('light3', 0.62, 0.7, 30, { lunge: 1.4, poise: 32, heavy: true }),
  stab: M('thrust', 0.55, 0.55, 25, { reach: 2.3, arc: 0.4, lunge: 2.2, pierce: true }), cleave: M('heavy', 0.85, 0.8, 40, { lunge: 1.6, poise: 50, heavy: true, knock: 4 }),
  ruin: M('heavy', 1.1, 0.95, 46, { reach: 2.5, arc: 1.2, lunge: 3.6, poise: 90, heavy: true, unblockable: true, knock: 6, armour: true }),
  pike: M('spear_thrust', 0.62, 0.65, 26, { reach: 3.1, arc: 0.32, lunge: 1.1, pierce: true, poise: 24 }),
  murder: M('thrust', 0.95, 0.7, 20, { reach: 2.4, arc: 0.6, lunge: 1.9, poise: 10, pierce: true }), // a Spaniard who wants the Inca dead
  // ---- at a distance (wind = release)
  sling: M('sling', 1.3, 0.55, 25, { shot: 'stone', speed: 21, type: 'sling', poise: 22, lunge: 0 }),
  sling_flat: M('sling', 1.15, 0.5, 31, { shot: 'stone', speed: 31, type: 'sling', poise: 30, lunge: 0 }),
  bolas: M('bolas_throw', 1.25, 0.8, 8, { shot: 'bolas', speed: 15, type: 'bolas', poise: 10, lunge: 0 }),
  javelin: M('throw', 0.85, 0.7, 24, { shot: 'spear', speed: 19, type: 'spear', poise: 26, lunge: 0 }),
  rock: M('throw', 0.6, 0.6, 12, { shot: 'stone', speed: 14, type: 'sling', poise: 14, lunge: 0 }),
  bolt: M('crossbow_fire', 0.85, 0.5, 62, { shot: 'bolt', speed: 58, type: 'shot', poise: 60, lunge: 0, swing: null }),
  ball: M('arquebus_fire', 1.1, 0.9, 95, { shot: 'ball', speed: 110, type: 'shot', poise: 120, lunge: 0, swing: null }),
};

/** how a fighter of each trade fights. guard = chance of meeting a blow he can see; nerve = share of the line that must fall before he will leave it */
const A = (type, moves, o = {}) => ({ type, moves, poise: 38, ring: 3.5, engage: 6.5, walk: 1.5, run: 4.6, cool: [1.3, 2.8], guard: 0, parry: 0, nerve: 0.62, armour: 1, flank: 0.3, ...o });
export const ARCH = {
  macero: A('mace', [['mace_side', 3], ['mace_side+mace_back', 2], ['mace_over', 2]], { guard: 0.42, poise: 42 }),
  hondero: A('sling', [['rock', 1]], { ranged: [['sling', 3], ['sling_flat', 1]], near: 7.5, far: 21, ring: 14, cool: [2.4, 4.2], poise: 14, nerve: 0.5, run: 5.2 }),
  lancero: A('spear', [['spear_poke', 3], ['spear_long', 1], ['spear_poke+spear_poke', 1]], { guard: 0.34, ring: 3.9, flank: 0.75, brace: true, poise: 34 }),
  hachero: A('axe', [['axe_wide', 3], ['axe_down', 2]], { poise: 80, ring: 3.7, cool: [1.8, 3.4], walk: 1.3, run: 4.1, nerve: 0.75 }),
  bolas: A('bolas', [['mace_side', 1]], { ranged: [['bolas', 1]], near: 5, far: 15, ring: 9, cool: [3, 5], poise: 20, flank: 0.6 }),
  guard: A('mace', [['mace_side+mace_back', 3], ['mace_over', 2], ['shove+mace_side', 1]], { guard: 0.55, parry: 0.12, poise: 62, nerve: 1.1 }),
  captain: A('captain', [['quick1+quick2', 3], ['mace_over', 2], ['shove+quick3', 1], ['leap', 1]], { guard: 0.5, parry: 0.16, poise: 110, leads: true, cool: [1.4, 2.6], nerve: 1.1, ring: 3.8 }),
  // Castile
  rodelero: A('sword', [['cut1+cut2', 3], ['cut3', 1], ['stab', 2]], { guard: 0.5, parry: 0.1, poise: 46, cool: [0.8, 1.9] }),
  piquero: A('spear', [['pike', 1]], { guard: 0.2, ring: 3.9, brace: true, poise: 40, cool: [0.9, 2] }),
  jinete: A('lance', [['cut1+cut2', 2], ['stab', 1]], { guard: 0.3, poise: 50, cool: [0.9, 2] }),
  ballestero: A('shot', [['stab', 1]], { ranged: [['bolt', 1]], near: 5.5, far: 30, ring: 15, cool: [8, 10], poise: 24, sidearm: 'sword', reload: 'crossbow_reload' }),
  arcabucero: A('shot', [['cleave', 1]], { ranged: [['ball', 1]], near: 5.5, far: 30, ring: 15, cool: [14, 18], poise: 28, sidearm: 'sword', reload: 'crossbow_reload' }),
  swordsman: A('sword', [['cut1+cut2', 2], ['stab', 2], ['cleave', 1]], { guard: 0.28, parry: 0.12, poise: 40 }),
  capitan: A('captain', [['cut1+cut2', 2], ['stab', 2], ['cut1+cut2+cut3', 2], ['ruin', 1]], { guard: 0.45, parry: 0.2, poise: 100, leads: true, cool: [1, 2.2], nerve: 1.1 }),
  civil: A('sword', [], { civil: true, run: 4, poise: 10, nerve: 0 }),
};
/** patterns a champion works through, one list per phase. A dash is a breath: he waits, and watches */
export const CHAMPION = {
  mace: [['quick1', 'mace_over', 'quick1+quick2', 'leap'], ['quick1+quick2+quick3', 'leap', 'shove+mace_over', 'reap'], ['quick1+quick2+quick3', 'leap+reap', 'quick1+leap', 'quick1+quick2+quick1+quick3']],
  axe: [['axe_wide', 'axe_down', 'axe_wide', 'reap'], ['axe_wide+axe_down', 'leap', 'shove+axe_wide', 'reap'], ['axe_wide+axe_wide+axe_down', 'leap+reap', 'axe_down+reap']],
  steel: [['cut1+cut2', 'stab', 'cut3', 'ruin'], ['cut1+cut2+cut3', 'stab+cleave', 'ruin', 'cut1+stab'], ['cut1+cut2+cut3', 'stab+stab+ruin', 'cut1+cut2+ruin']],
  spear: [['spear_poke', 'spear_poke+spear_long', 'reap'], ['spear_poke+spear_poke+spear_long', 'reap', 'leap'], ['spear_long+reap', 'spear_poke+spear_poke+leap', 'spear_long+spear_long']],
};
const KIND = { sailor: 'swordsman', friar: 'civil', interpreter: 'civil', noble: 'civil', priest: 'civil', king: 'civil', civil: 'civil' };
/** the trade of an actor, from his cast kind, faction and what is in his hand */
export function archOf(a, type) {
  if (type && ARCH[type]) return type; const k = a.kind, w = a.weapon || ''; if (k === 'captain') return a.faction === 'inca' || /champi|porra|topa|spear_inca|macana/.test(w) ? 'captain' : 'capitan';
  if (KIND[k]) return KIND[k]; if (ARCH[k]) return k === 'hondero' && !/huaraca/.test(w) && w ? weaponArch(w) : k; return weaponArch(w);
}
const weaponArch = w => /huaraca/.test(w) ? 'hondero' : /bolas/.test(w) ? 'bolas' : /spear|javelin|pike/.test(w) ? 'lancero' : /porra|axe/.test(w) ? 'hachero' : /champi|macana|topa/.test(w) ? 'macero' : /partisan|halberd|lance/.test(w) ? 'piquero' : /crossbow/.test(w) ? 'ballestero' : /arquebus/.test(w) ? 'arcabucero' : /sword|dagger|rapier/.test(w) ? 'swordsman' : 'civil';
/** what a thing in the hand hits like */
export const weaponType = w => !w ? 'fist' : /lance/.test(w) ? 'lance' : /huaraca/.test(w) ? 'sling' : /bolas/.test(w) ? 'bolas' : /spear|partisan|pike|javelin|halberd/.test(w) ? 'spear' : /porra|axe/.test(w) ? 'axe' : /champi|macana|topa|staff/.test(w) ? 'mace' : /crossbow|arquebus/.test(w) ? 'shot' : 'sword';
export const isShield = o => !!o && /rodela|adarga|shield/.test(o);
/** the player's missile arms. load = seconds of honest work before it will speak again */
export const RANGED = {
  crossbow: { move: 'bolt', load: 6.4, dmg: 82, speed: 62, spread: 0.004, sfx: 'crossbow', ammo: 12, kick: 0.12 },
  arquebus: { move: 'ball', load: 12, dmg: 150, speed: 120, spread: 0.02, sfx: 'arquebus', ammo: 6, kick: 0.5 },
};
