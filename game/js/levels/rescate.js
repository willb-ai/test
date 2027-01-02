// VI. A ROOM FULL OF GOLD. Cajamarca, 16 November 1532 to 4 August 1533. Intrigue; no combat anywhere.
// Fourteen days out of eight months. Each stage is one of them: black, a date, the day, black.
// Script: data/script/rescate.js (staged, not rewritten). World: rescate_world.js. Chess: rescate_chess.js. Verbs and sky: rescate_kit.js.
// Lines written here and not in the script file are marked OURS; they are the few words the council needs to answer what the player found.
import * as THREE from 'three';
import { G, emit, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { echo } from '../data/script/index.js';
import * as P from '../world/props.js';
import { play_room, play_gold, play_eclipse, play_post } from '../cinema/rescate.js';
import * as WW from './rescate_world.js';
import { createBoard, fromFEN, toFEN, START } from './rescate_chess.js';
import { S, PI, V3, SK, st, fire, keep, tick, stage, caption, N, sit, stance, seat, unseat, beat, ask, use, go, optional, scene, two, close, shot, anim, pAnim, vista, follow, sfx, bark, nativeTongue, skyObj, sign, crowd, pulse } from './rescate_kit.js';

const { W, HALL, LODGE, VAULT, FORGE, WELL, STAKE, PACH, FL } = WW, E = PI / 2, Wt = -PI / 2;   // E: facing +X (east); Wt: facing -X (west)
const ch = () => G.progress.choices || {};
const near = (x, z, r) => Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < r;
const P0 = (x, z, y = FL) => ({ x, y, z });
const ATA = 'atahualpa_captive';
const BOARD_Y = FL + .79;

// ---------------------------------------------------------------- people and fires that most days share
function camp(L, o = {}) {
  const out = {};
  if (o.guards !== false) { out.g1 = N(L, 'guard1', 'rodelero', -87.4, -39, 0); out.g2 = N(L, 'guard2', 'piquero', -82.6, -39, 0); }
  if (o.fires !== false) { for (const [x, z] of [[-106, -22], [-106, 22], [-70, -9], [-70, 9]]) fire(x, FL + 1.35, z, { size: .7, light: o.night ? 1.6 : .6 }); }
  if (o.hall) { fire(HALL.x - 3.4, FL + 1, HALL.z - 3.2, { size: .55, light: 1.5 }); fire(HALL.x + 2.6, FL + 1, HALL.z + 3.6, { size: .55, light: 1.5 }); }
  if (o.lodge) { fire(LODGE.x - 2.2, FL + 1, LODGE.z + 3.4, { size: .55, light: 1.5 }); fire(LODGE.x + 3, FL + 1, LODGE.z - 3.2, { size: .55, light: 1.5 }); }
  if (o.household) { out.w1 = stance(N(L, 'weaver1', 'aclla', W.loom.x + 1.1, W.loom.z, Wt), 'kneel'); out.w2 = stance(N(L, 'weaver2', 'mamacona', W.loom.x + 1.1, W.loom.z + 4, Wt), 'kneel'); out.lord = N(L, 'lord1', 'inca_noble', LODGE.x + 4.2, LODGE.z - 5, -2.2); out.serv = N(L, 'servant', 'commoner_f', LODGE.x + 2.5, LODGE.z + 2.6, -2.4); }
  if (o.men) crowd({ kind: 'spaniard', count: o.men, area: { x0: -100, z0: 72, x1: -58, z1: 96 }, anim: 'idle', seed: 4 });
  if (o.horses) try { import('../chars/animals.js').then(A => { for (let i = 0; i < 3; i++) { const h = A.createHorse({ coat: ['bay', 'grey', 'chestnut'][i] }); L.addDyn(h.root, -99.2, FL, 11 + i * 2.2, E); tick(L, dt => h.update?.(dt)); } }); } catch (e) { }
  if (o.llamas) import('../chars/animals.js').then(A => { try { for (let i = 0; i < 3; i++) keep(A.wander(A.createAnimal('llama'), { x: WELL.x + 8, z: WELL.z + 10, r: 7 })); } catch (e) { } });
  return out;
}
const ata = (L, x, z, yaw) => N(L, 'ata', ATA, x, z, yaw);
/** the board on his table; pieces laid from a state */
async function board(L, state) { const b = await createBoard(L, { x: LODGE.x, y: BOARD_Y, z: LODGE.z, yaw: E }); b.set(state || fromFEN(START)); return b; }
const CHESS_CAM = { from: [LODGE.x - 2.15, FL + 1.78, LODGE.z + .62], look: [LODGE.x + .35, FL + .86, LODGE.z - .02], fov: 40, dur: 1.6 };
/** sit down to it: camera over Pizarro's shoulder, his opponent beyond the board, the door and the weather beyond him */
async function sitting(L, B, o) {
  seat(LODGE.x - 1.05, LODGE.z, E); L.cutscene(true); G.ui.letterbox?.(false); G.director.shot({ ...CHESS_CAM, to: [LODGE.x - 1.95, FL + 1.62, LODGE.z + .5], dur: 2.5 });
  const talk = ls => L.guard(G.ui.dialogue(ls, { walk: true })); let r;
  try { r = await B.play({ G, ...o, onMove: async (n, who, m, s2) => { const ls = who === 'white' ? o.lines?.[n] : null; if (ls?.length) await talk(ls); await o.after?.(n, who, m, s2); } }); } finally { L.cutscene(false); unseat(); }
  return r;
}
function setOut(L, list) { const out = []; for (const [kind, x, z, y = FL, ry = 0, s = 1] of list) { try { const o = P.goldware(kind, {}); o.scale.setScalar(s); L.addDyn(o, x, y, z, ry); out.push(o); } catch (e) { } } return out; }
const silence = (L, s) => L.wait(s);

// ================================================================= I. SUPPER, the night of the square
const supper = stage('supper', {
  intro: true, at: [-99, -29, Wt], sky: SK.night, amb: 'night_camp', music: null, date: 'Cajamarca. Saturday night, 16 November 1532',
  setup(L) {
    camp(L, { night: true, hall: true, guards: false }); const a = sit(ata(L, HALL.x + 1.15, HALL.z, Wt));
    N(L, 'barber', 'settler', HALL.x + 3.4, HALL.z - 8.8, 0, { name: 'The barber' }); N(L, 'farrier', 'sailor_2', HALL.x + 4.6, HALL.z - 10, Wt, { name: 'The farrier' }); N(L, 'tumbler', 'sailor', HALL.x + 2.4, HALL.z - 11, .4, { name: 'The tumbler' });
    N(L, 'page', 'page', HALL.x - 2.6, HALL.z + 2.2, 2.2); N(L, 'doorman', 'rodelero', -113, -29.3, E); N(L, 'doorman2', 'ballestero', -113, -32.7, E);
    crowd({ kind: 'spaniard', count: 26, area: { x0: -100, z0: 6, x1: -66, z1: 22 }, anim: 'idle', torches: .4, seed: 9 });
    fire(HALL.x, FL + 1.1, HALL.z, { size: .12, light: .9 });
  },
  async run(L) {
    const a = L.actor('ata'), p = G.player; G.audio.ambience('night_camp');
    await use(L, 'Go in to supper', P0(HALL.x - 1.15, HALL.z), 'Sit', 1.8); seat(HALL.x - 1.15, HALL.z, E); await silence(L, 1.5);
    G.audio.music('ransom', { fade: 6 }); await scene(L, two(p, a, { side: -1 }), () => beat(L, 'supper'));
    await use(L, 'Pour for him', P0(HALL.x, HALL.z), 'Pour', 2.6); pAnim('offer_book', { upper: true }); sfx('splash', { vol: .3, rate: 1.6 }); await silence(L, 1.2);
    const three = ['barber', 'farrier', 'tumbler'].map(i => L.actor(i)); anim(three[2], 'laugh'); anim(three[0], 'talk1');
    await scene(L, shot({ from: [HALL.x - 2.4, FL + 1.5, HALL.z - 1.6], to: [HALL.x - .6, FL + 1.55, HALL.z - 4], look: [HALL.x + 3.4, FL + 1.3, HALL.z - 10], fov: 34, dur: 9 }), () => beat(L, 'supper_three'));
    await use(L, 'Break the bread', P0(HALL.x, HALL.z), 'Break bread', 2.6); pAnim('eat', { upper: true }); await silence(L, 1.2);
    await scene(L, close(a, { side: -.5, dist: 1.7 }), () => beat(L, 'supper_mending'));
    await use(L, 'Push the dish across to him', P0(HALL.x, HALL.z), 'Offer the dish', 2.6); pAnim('offer_book', { upper: true }); await silence(L, 1);
    await scene(L, two(p, a, { side: 1, dist: 2.8 }), async () => { await beat(L, 'supper_count'); await L.say(...echo(S, 'sierra_count', ch())); await L.say(...echo(S, 'banos_mats', ch())); });
    await silence(L, 2); anim(a, 'eat', { upper: true });                                  // he finally reaches for bread
    await scene(L, close(a, { side: .45, dist: 1.4 }), async () => { await beat(L, 'supper_question'); await ask(L, 'resc_name'); });
    L.unlock('brothers'); unseat();
  },
});

// ================================================================= II. THE OFFER and the line
const offer = stage('offer', {
  at: [-85, -33, PI], sky: SK.morning, fill: 0, line: false, date: 'The next morning',
  setup(L) {
    camp(L, {}); ata(L, VAULT.x - 2.6, VAULT.z + 1, E); N(L, 'hernando', 'hernando', VAULT.x + 2.8, VAULT.z + 2.4, -2.2); N(L, 'xerez', 'xerez', VAULT.x + 1.6, VAULT.z + 3.6, PI, { name: 'The notary' });
    N(L, 'quispe_sisa', 'quispe_sisa', -90.4, -33.4, 1.9); stance(N(L, 'qs_woman', 'mamacona', -91.4, -32.4, 1.9), 'relaxed');
    const c = P.chair({ kind: 'arm' }); L.addDyn(c, -93.6, FL, -35.2, 1.2); st().chair = c;
  },
  async run(L) {
    const a = L.actor('ata'), h = L.actor('hernando'), x = L.actor('xerez'), q = L.actor('quispe_sisa'), p = G.player, r = W.VA('reach');
    await go(L, 'Go in. He has asked for you', VAULT.x, VAULT.z + 2.6, 1.8);
    await play_room(L);
    G.audio.music('ransom', { fade: 4 });
    await a.moveTo(r.x, r.z + 1.1, { speed: 1.2, face: PI }); anim(a, 'point'); sfx('step_stone'); await silence(L, 1.2);
    await beat(L, 'offer', 0, 2);
    const ct = n => G.ui.counter?.('resc', { label: 'Paces', value: n, max: 12 }); let n0 = 0, last = p.pos.clone(); ct(0); const off = tick(L, () => { if (p.pos.distanceTo(last) > .8) { last.copy(p.pos); ct(++n0 > 12 ? 12 : n0); } });
    await go(L, 'Pace the room, wall to wall', VAULT.x - 5.2, VAULT.z, 1.3); await go(L, 'Pace the room, wall to wall', VAULT.x + 5.2, VAULT.z, 1.3); off(); G.ui.counter?.('resc', null);
    caption('Twenty-two feet by seventeen. The line is higher than a man can reach.');
    await scene(L, two(p, a, { side: 1, dist: 3.4 }), () => beat(L, 'offer', 2, 4));
    await use(L, 'Have it set down', x, 'Tell the notary'); await x.moveTo(r.x + 1.2, r.z + 1, { speed: 1.5, face: PI }); anim(x, 'write'); sfx('quill'); await silence(L, 1.1); W.showLine(true); G.fx.burst?.('dust', new V3(r.x, r.y, r.z + .2), { n: 14 }); sfx('quill', { rate: .8 }); await silence(L, 1.4);
    await a.moveTo(VAULT.x - 1, VAULT.z + 2.2, { speed: 1.2, face: 0 }); anim(x, 'read');
    await scene(L, shot({ from: [VAULT.x + 1.6, FL + 1.55, VAULT.z + 4.1], to: [VAULT.x + .4, FL + 1.6, VAULT.z + 4.3], look: () => [(p.pos.x + a.pos.x) / 2, FL + 1.5, (p.pos.z + a.pos.z) / 2], fov: 36, dur: 9 }), () => beat(L, 'offer_signed'));
    L.unlock('room'); a.moveTo(-88.6, -34.6, { speed: 1.3, face: Wt });
    await go(L, 'He is waiting in the yard', -87.6, -33.4, 2.2);
    await scene(L, two(a, q, { side: -1, dist: 3.6 }), () => beat(L, 'sister'));
    // the player's only business here
    await use(L, 'Offer her a chair', st().chair, 'Bring the chair', 2.4); const c = st().chair, from = c.position.clone(), to = new V3(-90.9, FL, -34.4); let t = 0; pAnim('offer_book', { upper: true }); sfx('step_wood');
    await L.until(() => { t += G.dt / 1.2; c.position.lerpVectors(from, to, Math.min(1, t)); c.rotation.y = 1.2 + Math.min(1, t) * .7; return t >= 1; });
    await silence(L, 1.6); q.face?.(p); await silence(L, 1.4); await q.moveTo(-90.75, -34.25, { speed: .9, stop: .25, face: 1.9 }); sit(q); await silence(L, 2.5);
  },
});

// ================================================================= III. THE FIRST LOAD, and the first game
const gold = stage('gold', {
  at: [-84, -31, E], sky: SK.dusk, fill: .07, date: 'Some weeks later. The first load from the south',
  async setup(L) {
    camp(L, { lodge: true, household: true, men: 30, horses: true }); ata(L, -87.4, -36.6, E);
    const h = crowd({ kind: 'gold_bearer', count: 100, area: { path: [[112, 17], [40, 3], [-40, 0], [-76, -18], [-85, -38]], w: 1.2, dz: 2 }, anim: 'march', seed: 3 });
    try { h?.flow([[112, 17], [40, 3], [-40, 0], [-76, -18], [-85, -37]], 1.25, { width: 1.4, files: 1, gap: 2, onEnd: 'vanish', ceremonial: true }); } catch (e) { }
    setOut(L, [['jar', VAULT.x + .4, VAULT.z + 1.2, FL, .4, 1.5], ['cup', VAULT.x - .5, VAULT.z + .4, FL, 1], ['plate', VAULT.x + 1.3, VAULT.z + .3, FL, 2], ['llama', VAULT.x - 1.2, VAULT.z + 1.4, FL, 2.6]]);
    st().B = await board(L);
  },
  async run(L) {
    const a = L.actor('ata'), p = G.player; G.audio.music(null, { fade: 2 });
    L.objective('Watch them come in', P0(-70, -14)); vista({ yaw: E - .25, pitch: .05, dist: 7, fov: 58, height: 1.2 }, 9); sfx('pututu', { vol: .3 }); await silence(L, 9); follow(); G.audio.music('ransom', { fade: 5 });
    bark(L.actor('guard1'), S.barks.gold_guards[1], 4);
    await go(L, 'Go into the room', VAULT.x + .2, VAULT.z + 2.4, 1.6); a.moveTo(VAULT.x - 1.6, VAULT.z + 3, { speed: 1.4, face: 2.6 }); await silence(L, 4);
    await beat(L, 'gold_first');
    await use(L, 'A jar like a child\'s head', P0(VAULT.x + .4, VAULT.z + 1.2), 'Lift it', 1.8); pAnim('offer_book', { upper: true }); sfx('gold_drop', { vol: .5 }); L.unlock('room'); await silence(L, 2);
    a.moveTo(LODGE.x + 1.05, LODGE.z, { speed: 2.2, face: Wt, timeout: 25 }).then(() => sit(a));
    await use(L, 'He has asked to be shown the game', P0(LODGE.x - 1.05, LODGE.z), 'Sit at the board', 1.8); a.place(LODGE.x + 1.05, LODGE.z, Wt, FL); sit(a);
    const c1 = S.chess_1; let r = await sitting(L, st().B, { game: 'first', helpDepth: 3, canLeave: false, hintAfter: 12, label: 'Show him how it ends', lines: { 1: c1.slice(0, 3), 2: c1.slice(3, 6) } });
    if (r.result !== 'white') r = await sitting(L, st().B, { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', style: 'learner', canLeave: false, hintAfter: 3, label: 'Show him how it ends' });   // mate in one, with the tower
    seat(LODGE.x - 1.05, LODGE.z, E); await scene(L, close(a, { side: .5, dist: 1.6 }), () => beat(L, 'chess_1_end')); unseat(); L.unlock('chess');
  },
});

// ================================================================= IV. NOON IN THE ROOM; THE RAINS; what he says at supper
const rain = stage('rain', {
  at: [-85, -42.3, PI], sky: SK.noon, fill: .3, date: 'December. Gold from the temple at Cusco',
  async setup(L) {
    camp(L, { lodge: true, household: true }); const a = ata(L, VAULT.x + 2.3, VAULT.z + .3, 2.4); anim(a, 'talk_calm', { loop: true });
    st().plates = setOut(L, [['sheet', VAULT.x - 2.2, VAULT.z + 3.4, FL + .0, .2, 1.6], ['sheet', VAULT.x - 2.25, VAULT.z + 3.45, FL + .05, .5, 1.6], ['sheet', VAULT.x - 2.1, VAULT.z + 3.35, FL + .1, -.3, 1.6], ['plate', VAULT.x - 3.1, VAULT.z + 3.6, FL, 1, 1.4]]);
    N(L, 'page', 'page', LODGE.x + 2.6, LODGE.z + 5.4, -2.6); st().B = await board(L);
  },
  async run(L) {
    const a = L.actor('ata'), p = G.player, o = st().opt = {};
    await use(L, 'Plates, like planks from a box', P0(VAULT.x - 2.2, VAULT.z + 3.4), 'Put a finger through the hole', 1.9); pAnim('offer_book', { upper: true }); sfx('coin', { vol: .4 }); await beat(L, 'gold_plates');
    await go(L, 'Stand with him in the light', a.pos.x - 1.2, a.pos.z + .6, 1.5); await silence(L, 1.5);
    await scene(L, shot({ from: [VAULT.x + .2, FL + 1.3, VAULT.z + 2.6], to: [VAULT.x + .9, FL + 1.45, VAULT.z + 2.2], look: () => [a.pos.x, FL + 1.35, a.pos.z], fov: 38, dur: 14 }), () => beat(L, 'gold_talk'));
    // Wait until the king is out of earshot before Xerez speaks.
    await a.moveTo(VAULT.x, VAULT.z + 6, { speed: 1.6, timeout: 6 });
    a.place(LODGE.x + 1.05, LODGE.z, Wt, FL);
    const x = N(L, 'xerez', 'xerez', VAULT.x + 1.6, VAULT.z + 3.6, PI, { name: 'Xerez' });
    x.face(p); p.face(x);
    await scene(L, two(p, x), () => beat(L, 'triumph'));
    await silence(L, 3);
    // ---- that evening
    await L.fade(true, 1); G.sky.set({ reset: true, ...SK.rain }); G.audio.ambience('rain'); a.place(LODGE.x + 1.05, LODGE.z, Wt, FL); sit(a); p.place(-118, 33.5, Wt, FL); p.resetCamera?.(Wt); caption('January 1533. The rains'); G.ui.fade(false, 1.2);
    await use(L, 'He has set out the board', P0(LODGE.x - 1.05, LODGE.z), 'Sit at the board', 1.8);
    const c2 = S.chess_2; await sitting(L, st().B, { game: 'second', maxMoves: 6, minMoves: 4, label: 'Your move', lines: { 1: c2.slice(0, 2), 2: c2.slice(2, 4), 3: c2.slice(4, 6), 4: S.riddle_answer } });
    // ---- the household, at his own pace: four small things, none required
    stance(a, 'relaxed'); a.place(LODGE.x + 1.6, LODGE.z + 1.2, 2.2, FL); const page = L.actor('page'), serv = L.actor('servant');
    optional(L, 'bat_cloak', page, 'The page is staring at his cloak', async () => { anim(a, 'shrug'); await beat(L, 'bat_cloak'); L.unlock('batcloak'); });
    optional(L, 'chests', serv, 'What she is picking up', async () => { anim(serv, 'offer_book'); await beat(L, 'chests'); });
    optional(L, 'ear', P0(-115.4, 31), 'Stand in the draught of the door', async () => { G.sky.tween?.({ wind: 2.4 }, 1); sfx('thunder', { vol: .25 }); a.moveTo(-117.4, 32.4, { speed: 1.2, face: E }); await silence(L, 2.2); await beat(L, 'ear'); });
    optional(L, 'pichca', P0(W.pichca.x, W.pichca.z), 'His own game: beans and a marked stick', async () => { await a.moveTo(W.pichca.x + .9, W.pichca.z + .3, { speed: 1.4, face: Wt }); stance(a, 'kneel'); anim(a, 'throw'); sfx('stone_hit', { vol: .3, rate: 1.8 }); await beat(L, 'pichca'); stance(a, 'relaxed'); });
    await use(L, 'Supper is laid. Or look about his house first', P0(LODGE.x - 1.05, LODGE.z), 'Sit to supper', 1.8);
    a.place(LODGE.x + 1.05, LODGE.z, Wt, FL); sit(a); seat(LODGE.x - 1.05, LODGE.z, E); await silence(L, 1.5); anim(a, 'weep');
    await scene(L, close(a, { side: -.45, dist: 1.5 }), async () => { await beat(L, 'huascar_test'); await ask(L, 'resc_huascar'); }); unseat();
    // Keep the depth continuous with the following January checkpoint.
    await play_gold(L, { from: W.fill, fill: .36, black: true });
  },
});

// ================================================================= V. THE LIAR ON THE COAST (he sends them to rob a god)
const oracle = stage('oracle', {
  at: [-86, -27, E], sky: SK.morning, fill: .36, date: 'Early January 1533',
  setup(L) {
    camp(L, { men: 24, llamas: true }); ata(L, -79.5, -29.5, Wt); N(L, 'valverde', 'valverde', -80.6, -27.4, -2.2); N(L, 'hernando', 'hernando', -97.4, 12, E);
    crowd({ kind: 'horseman', count: 14, area: { x0: -96, z0: 15, x1: -80, z1: 26 }, yaw: E, seed: 5 });
  },
  async run(L) {
    const a = L.actor('ata'), v = L.actor('valverde'), h = L.actor('hernando'), p = G.player;
    await go(L, 'He has something to tell you', a.pos.x - 1.8, a.pos.z + .6, 2);
    await scene(L, two(a, v, { side: 1, dist: 3.6 }), () => beat(L, 'pachacamac'));
    v.moveTo(-103, -12.5, { speed: 1.5, face: Wt }).then(() => stance(v, 'kneel')); a.moveTo(-96, -4, { speed: 1.1, face: E });
    L.objective('Walk with him', a); await L.until(() => near(a.pos.x, a.pos.z, 2.6) && Math.hypot(a.pos.x - v.pos.x, a.pos.z - v.pos.z) > 7); await beat(L, 'pachacamac_hill');
    await use(L, 'Send Hernando to the coast', h, 'Send him'); anim(h, 'salute'); sfx('trumpet', { vol: .5 }); sfx('horse_neigh'); await silence(L, 1.5); sfx('horse_gallop');
  },
});

// ================================================================= VI. PACHACAMAC. The player is Hernando Pizarro.
const pachacamac = stage('pachacamac', {
  cast: 'hernando', mounted: true, at: [WW.roadX(546), 546, 0], sky: SK.coast, amb: 'sea', music: null, fill: .36,
  date: 'Pachacamac, on the coast, 30 January 1533. Hernando Pizarro, with twenty horse',
  setup(L) {
    const sf = W.TA('stairFoot'), su = W.TA('summit');
    crowd({ kind: 'commoner', count: 150, area: { x0: sf.x - 34, z0: sf.z - 16, x1: sf.x - 5, z1: sf.z + 8 }, yaw: 0, anim: 'sit', seed: 2 }); st().pil = crowd({ kind: 'commoner_f', count: 120, area: { x0: sf.x + 5, z0: sf.z - 16, x1: sf.x + 34, z1: sf.z + 8 }, yaw: 0, anim: 'kneel', seed: 7 });
    crowd({ kind: 'horseman', count: 8, area: { x0: sf.x - 4, z0: sf.z - 34, x1: sf.x + 4, z1: sf.z - 22 }, yaw: 0, seed: 12 });
    N(L, 'keeper1', 'priest_sun', sf.x - 2.2, sf.z - 1.5, PI, { name: 'A keeper of the door' }); N(L, 'keeper2', 'priest_sun', sf.x + 2.2, sf.z - 1.5, PI, { name: 'A keeper of the door' }); N(L, 'keeper3', 'priest_sun', su.x + 1.4, su.z - 2.2, PI + .5, { name: 'A keeper of the door' });
    W.idol.visible = true; W.idol.rotation.set(0, W.idol.rotation.y, 0); W.idol.getObjectByName('post').rotation.set(0, 0, 0);
    try { import('../chars/animals.js').then(A => { keep(A.flock?.('seagull', 9, { x: PACH.x, z: PACH.z + 40, r: 60, h: 34 })); }); } catch (e) { }
  },
  async run(L) {
    const p = G.player, sf = W.TA('stairFoot'), su = W.TA('summit'), od = W.TA('oracleDoor'), oi = W.TA('oracleInside'), id = W.TA('idol');
    L.objective('Ride to the painted house', P0(sf.x, sf.z, sf.y)); await L.until(() => p.pos.z > 596);
    vista({ look: new V3(PACH.x, PACH.y + 20, PACH.z), pitch: -.12, dist: 8, fov: 60, pace: null }, 8); G.audio.stinger('vista'); await L.reach(sf.x, sf.z - 6, 9);      // AWE: nobody speaks
    follow(); try { if (p.mounted || p.state === 'ride') p.dismount({ instant: false }); } catch (e) { } sfx('horse_snort');
    for (const k of ['keeper1', 'keeper2']) { const a = L.actor(k); a?.moveTo(a.pos.x + Math.sign(a.pos.x - sf.x) * 2.6, a.pos.z, { speed: .8, face: PI }); }
    L.objective('Go up. They fast a year for this stair', P0(su.x, su.z, su.y)); await L.until(() => p.pos.y > su.y - 1.2 && Math.hypot(p.pos.x - su.x, p.pos.z - su.z) < 12);
    vista({ yaw: 0, pitch: .08, dist: 9, fov: 62, height: 2 }, 7); L.unlock('pachacamac'); G.audio.music('lament', { fade: 4 }); await silence(L, 5); follow(); L.actor('keeper3')?.moveTo(su.x + 4.5, su.z - 1, { speed: .8, face: Wt });
    await go(L, 'The top door', oi.x, oi.z, 1.7); G.audio.ambience('church'); fire(id.x + .9, id.y + .25, id.z + .6, { size: .1, light: .8 }); await silence(L, 2);
    await use(L, 'A cupboard. A stick with a face', P0(id.x, id.z, id.y), 'Break it', 2.1);
    pAnim('heavy'); await silence(L, .45); sfx('hit_shield', { rate: .7 }); sfx('stone_hit'); const post = W.idol.getObjectByName('post'); let t = 0; G.fx.burst?.('dust', new V3(id.x, id.y + 1, id.z), { n: 26 }); G.director.shake?.(.25);
    await L.until(() => { t += G.dt * 2.4; post.rotation.x = -Math.min(1.45, t * t); return t > 1.3; }); sfx('crowd_panic', { vol: .35 }); try { st().pil?.bowWave?.(sf.x, sf.z, 20, { kind: 'prostrate', hold: 60 }); G.crowd.bowWave?.(sf.x, sf.z, 20, { kind: 'prostrate', hold: 60 }); } catch (e) { }
    // "For a moment I looked up." Nothing happens. That is the scene.
    G.audio.music(null, { fade: 1 }); L.cutscene(true); G.director.shot({ from: [id.x + .4, id.y + 1.2, id.z + 2.6], look: [id.x, id.y + 1.1, id.z], lookTo: [id.x, id.y + 6, id.z + .4], fov: 50, fovTo: 58, dur: 4.5, ease: 'inout' }); await silence(L, 7.5); L.cutscene(false);
  },
});

// ================================================================= VII. SOMETHING IS EATING THE MOON (9 February 1533, before dawn)
const eclipse = stage('eclipse', {
  at: [W_BED().x, W_BED().z, E], sky: SK.eclipse, fill: .45, amb: 'night_camp', music: null, date: 'Before dawn, 9 February 1533',
  setup(L) {
    camp(L, { night: true, lodge: true, household: true }); ata(L, -92, 10.5, Wt + .5); N(L, 'page', 'page', -93.2, 12.4, Wt + .4); N(L, 'valverde', 'valverde', -93.6, 8.2, Wt + .9); N(L, 'quispe_sisa', 'quispe_sisa', WELL.x + 1.5, WELL.z - .6, -2);
    st().town = crowd({ kind: 'commoner', count: 340, area: { x0: -78, z0: -34, x1: -14, z1: 40 }, yaw: Wt, anim: 'wave', torches: .3, jitter: .5, seed: 21 });
    crowd({ kind: 'commoner_f', count: 120, area: { x0: -70, z0: -30, x1: -24, z1: 34 }, yaw: Wt, anim: 'kneel', jitter: .5, seed: 22 });
    st().moon = skyObj({ kind: 'moon', az: 270, el: 47, size: 5.2, eclipse: true });
    // Let the square fall away under the close shots. The pulses stop at dawn.
    const cries = st().cries = { audible: true };
    const hear = (every, id, options) => pulse(L, every, () => {
      if (cries.audible) sfx(id, options());
    });
    hear(2.2, 'drum', () => ({ vol: .5, rate: .8 + L.rng() * .3 }));
    hear(7, 'pututu', () => ({ vol: .4 }));
    hear(5, 'dog', () => ({ vol: .45, rate: 1.2 }));
    hear(3.4, 'crowd_roar', () => ({ vol: .18, rate: 1.3 }));
  },
  async run(L) {
    const a = L.actor('ata'), p = G.player, q = L.actor('quispe_sisa'), o = st().opt = {}; pAnim('wake');
    await go(L, 'Something is wrong outside', -112.4, 31, 1.8);
    L.objective('Find him', a); await L.until(() => near(a.pos.x, a.pos.z, 12)); vista({ yaw: Wt, pitch: -.42, dist: 6, fov: 64 }, 7); await L.until(() => near(a.pos.x, a.pos.z, 3)); await silence(L, 1.5);
    follow();
    st().cries.audible = false;
    await play_eclipse(L, { moon: st().moon, x: a.pos.x, z: a.pos.z, yaw: a.yaw });
    await scene(L, shot({ from: [a.pos.x + 3.2, FL + 1.25, a.pos.z + 2.2], to: [a.pos.x + 2.6, FL + 1.2, a.pos.z + 3], look: () => [a.pos.x - .6, FL + 2.3, a.pos.z - .4], fov: 44, dur: 16 }), () => beat(L, 'eclipse'));
    const pick = await L.choice(S.choices.resc_eclipse);
    if (pick === 'shout') {
      // One voice travels across the square. The choice itself is the action.
      pAnim('cheer', { upper: true }); sfx('shout_m', { rate: .94 });
      await silence(L, .7);
      sfx('crowd_roar', { vol: .62, rate: 1.08 }); await silence(L, 1.6);
    } else {
      pAnim('pray'); sfx('pray', { vol: .35 }); await silence(L, 1.5);
    }
    await L.say(...(S['resc_eclipse__' + pick] || []));
    // The moon was still in shadow when it set. Let daylight find the square.
    L.objective('', null); vista({ yaw: Wt, pitch: -.36, dist: 6.5, fov: 60 }, 9);
    G.sky.tween?.({ ambSky: '#497189', ambGround: '#352630', ambI: 1.15, horizon: '#bf7655', stars: .15 }, 8);
    try { st().town?.setAnim('idle', { spread: 3 }); } catch (e) { }
    await silence(L, 8); L.unlock('night_moon'); follow();
    // ---- first light, at the well
    await L.fade(true, 1); skyObj(null); G.sky.set({ reset: true, ...SK.morning, time: 6.4, sunEl: 6 }); G.crowd?.clear(); a.place(-116.6, 31, E, FL); L.actor('valverde')?.remove(); L.actor('page')?.place(-117.4, 33, E, FL); p.place(-96, 26, 0, FL); p.resetCamera?.(.9); G.audio.ambience('court'); G.audio.music('ransom', { fade: 4 }); caption('Three weeks after that supper'); G.ui.fade(false, 1.2);
    await use(L, 'His sister is at the well', q, 'Speak to her'); await scene(L, two(p, q, { side: 1, dist: 3 }), () => beat(L, 'huascar_truth')); L.unlock('brothers');
    let done = null; const h = L.interact(a, 'Say it to his face', () => { done = 'c'; }, { r: 2.4 }); L.objective('Go to him. Or let it lie, and go in to Mass', a);
    await L.until(() => done || near(-104, -14, 3.2)); h.remove(); if (done) { o.confront = true; await scene(L, two(p, a, { side: -1, dist: 2.9 }), () => beat(L, 'huascar_confront')); }
  },
});
function W_BED() { return { x: LODGE.x - 5.8, z: LODGE.z + 3 }; }

// ================================================================= VIII. THE LINE IS REACHED; the other partner arrives (Easter eve)
const almagro = stage('almagro', {
  at: [-85, -33.5, PI], sky: SK.dusk, fill: .9, music: null, date: 'Easter eve, 12 April 1533',
  setup(L) {
    camp(L, { men: 20, household: true, lodge: true }); ata(L, -93, -29.5, E - .3);
    N(L, 'almagro', 'almagro', -40, 1, Wt); N(L, 'rada', 'rada', -38, -1.4, Wt);
    st().col = crowd({ kind: 'spaniard', count: 96, area: { x0: -36, z0: -4, x1: 40, z1: 4 }, yaw: Wt, anim: 'march', jitter: .4, seed: 31 }); st().cav = crowd({ kind: 'horseman', count: 22, area: { x0: 44, z0: -4, x1: 92, z1: 4 }, yaw: Wt, seed: 32 });
    for (let i = 0; i < 3; i++) N(L, 'sold' + i, ['arcabucero', 'ballestero', 'piquero'][i], -108.6 + i * 1.3, 26.5 + (i % 2) * 1.2, 2.4 + i * .5);
  },
  async run(L) {
    const a = L.actor('ata'), al = L.actor('almagro'), ra = L.actor('rada'), p = G.player;
    // AWE: the gold at the line. Walked into; nobody speaks.
    await go(L, 'The room', VAULT.x + .2, VAULT.z + 3.2, 1.5); vista({ yaw: PI + .35, pitch: .02, dist: 5.2, fov: 66, height: 1 }, 8); G.audio.stinger('vista'); await silence(L, 8); follow(); L.unlock('room');
    sfx('trumpet'); await silence(L, 1.2); sfx('horse_neigh', { vol: .5 }); try { st().col?.moveTo({ dx: -1, dz: 0 }, 1.3); st().cav?.moveTo({ dx: -1, dz: 0 }, 1.3); } catch (e) { }
    al.moveTo(-84.6, -38.2, { speed: 1.9, face: PI, timeout: 40 }); ra.moveTo(-82.4, -36.4, { speed: 1.9, face: PI, timeout: 40 });
    await go(L, 'Someone has come', -85, -35, 2.2); vista({ yaw: E + .1, pitch: .04, dist: 7, fov: 56 }, 7); G.audio.music('trial', { fade: 5 });
    await L.until(() => Math.hypot(al.pos.x + 84.6, al.pos.z + 38.2) < 3 || near(al.pos.x, al.pos.z, 4)); follow(); try { st().col?.stop?.(); st().cav?.stop?.(); st().col?.setAnim('idle'); } catch (e) { }
    await al.moveTo(VAULT.x + .6, VAULT.z + 3.3, { speed: 1.6, face: PI, timeout: 12 }); await go(L, 'Go in after him', VAULT.x - .8, VAULT.z + 3.6, 1.7);
    await scene(L, shot({ from: [VAULT.x - 3.6, FL + 1.5, VAULT.z + 1.6], to: [VAULT.x - 2.8, FL + 1.55, VAULT.z + 2.6], look: () => [al.pos.x, FL + 1.55, al.pos.z], fov: 42, dur: 12 }), () => beat(L, 'almagro_arrives'));
    pulse(L, 9, () => { const g = L.actor('guard' + (1 + (L.rng() * 2 | 0))); if (g && near(g.pos.x, g.pos.z, 14) && G.mode === 'play' && !G.ui.busy) bark(g, S.barks.almagristas[L.rng() * 3 | 0], 4); });
    L.objective('He is watching them from the yard', a); await L.until(() => near(a.pos.x, a.pos.z, 2.6)); await beat(L, 'almagro_seen');
    ra.moveTo(-90.6, -31.4, { speed: 1.5, face: Wt }); await use(L, 'Almagro\'s man wants a word', ra, 'Hear him'); await scene(L, two(p, ra, { side: -1 }), () => beat(L, 'rada_protector'));
    // ---- the thumbnail, some days on
    await L.fade(true, 1); G.sky.set({ reset: true, ...SK.late }); a.place(-110.4, 28.4, 2.6, FL); ra.place(-111.8, 29.6, 2, FL); p.place(-100, 22, Wt, FL); p.resetCamera?.(Wt + .5); caption('Some days later'); G.ui.fade(false, 1.2);
    for (let i = 0; i < 3; i++) anim(L.actor('sold' + i), 'talk1'); anim(a, 'offer_book', { upper: true });
    L.objective('He has something to show you', a); await L.until(() => near(a.pos.x, a.pos.z, 3)); a.face?.(p);
    await scene(L, close(a, { side: .5, dist: 1.5 }), async () => { await beat(L, 'thumbnail'); await ask(L, 'resc_nail'); });
  },
});

// ================================================================= IX. THE GENERAL; the fountain; the third game, under the sky
const general = stage('general', {
  at: [-94, 8, 2.6], sky: SK.late, fill: .72, date: '25 April 1533. Hernando is back from the coast',
  async setup(L) {
    camp(L, { lodge: true, household: true, horses: true, men: 20 }); sit(ata(L, LODGE.x + 3.4, LODGE.z + 1.2, E));
    N(L, 'hernando', 'hernando', -97, 12.4, 1.2); N(L, 'chalcuchimac', 'chalcuchimac', -106, 31.4, Wt); stance(N(L, 'porter', 'inca_litter_bearer', -108.2, 32.6, Wt, { name: 'A porter' }), 'carry');
    N(L, 'juan', 'juan', VAULT.x - 2.4, VAULT.z + 3.3, E); N(L, 'soto', 'soto', -66, -24, 2); L.addDyn(P.cross({ h: 2.4, kind: 'post', cairn: false }), -64.6, FL, -25.4, 0); for (let i = 0; i < 3; i++) L.addDyn(P.sack({ c: '#d8c070' }), -65 + i * .5, FL, -26 + (i % 2) * .5, i);
    st().fountain = setOut(L, [['fountain', VAULT.x - 2.6, VAULT.z + 2.2, FL + .0, .6, 1.5]])[0]; st().B = await board(L);
  },
  async run(L) {
    const a = L.actor('ata'), h = L.actor('hernando'), c = L.actor('chalcuchimac'), po = L.actor('porter'), p = G.player, o = st().opt = {};
    await use(L, 'Hernando', h, 'Hear him'); sfx('coin', { vol: .3 }); await scene(L, two(p, h, { side: 1 }), () => beat(L, 'hernando_back')); L.unlock('pachacamac');
    await go(L, 'He has brought the general. Watch from the corner', LODGE.x + 6.5, LODGE.z - 4.4, 1.8); p.freeze?.(true);
    // at the threshold he takes a load from a porter's back and puts it on his own
    L.cutscene(true); G.director.shot({ from: [-116.6, FL + 1.5, 33.6], to: [-118.4, FL + 1.45, 33.4], look: () => [c.pos.x, FL + 1.5, c.pos.z], fov: 36, dur: 14 });
    await c.moveTo(-109.4, 32, { speed: 1, face: E + PI }); anim(c, 'beckon'); await silence(L, 1.2); stance(po, 'relaxed'); stance(c, 'carry'); await silence(L, 1);
    await c.moveTo(LODGE.x + 5, LODGE.z + 1.2, { speed: .8, timeout: 25 }); stance(c, 'kneel'); anim(c, 'weep'); G.director.closeup(c, { dist: 1.5, side: .5, dur: 14 }); L.unlock('chalcuchimac');
    await beat(L, 'chalcuchimac_in'); await silence(L, 1.5); L.cutscene(false); p.freeze?.(false);
    c.moveTo(-112, 31, { speed: 1 }).then(() => c.moveTo(-70, -22, { speed: 1.3, timeout: 50, face: PI }));
    L.objective('Speak to him', a); await L.until(() => near(a.pos.x, a.pos.z, 2.8)); await beat(L, 'chalcuchimac_after');
    optional(L, 'fire', L.actor('soto'), 'What Soto is doing with the straw', async () => { c.place(-65.4, -24.6, Wt, FL); await beat(L, 'chalcuchimac_fire'); });
    await use(L, 'Juan has found something in the room', st().fountain, 'Turn the little handle', 2.2); sfx('splash', { vol: .35, rate: 1.8 }); G.fx.burst?.('splash', new V3(VAULT.x - 2.6, FL + .5, VAULT.z + 2.2), { n: 6 }); anim(L.actor('juan'), 'laugh'); await beat(L, 'gold_fountain'); await silence(L, 1.5);
    // ---- night, the door open, no moon
    await L.fade(true, 1); G.sky.set({ reset: true, ...SK.stars }); G.audio.ambience('night_camp'); a.place(LODGE.x + 1.05, LODGE.z, Wt, FL); sit(a); p.place(-118, 33.5, Wt, FL); p.resetCamera?.(Wt); caption('That night. No moon'); G.ui.fade(false, 1.2);
    await use(L, 'The board', P0(LODGE.x - 1.05, LODGE.z), 'Sit at the board', 1.8); const c3 = S.chess_3;
    await sitting(L, st().B, { game: 'third', maxMoves: 6, minMoves: 3, lines: { 1: c3.slice(0, 2), 2: c3.slice(2, 4), 3: c3.slice(4, 6) } });
    stance(a, 'relaxed'); a.moveTo(-108.5, 30.2, { speed: 1.3, face: E + .4 }); await go(L, 'He has gone to the door', -109.6, 32, 2); anim(a, 'point');
    vista({ yaw: E + .5, pitch: -.62, dist: 5, fov: 68 }, 12); await silence(L, 2.5); await beat(L, 'chess_3_sky'); await silence(L, 2); follow();
    await scene(L, two(p, a, { side: 1, dist: 2.8 }), async () => { await beat(L, 'chess_wager'); await ask(L, 'resc_cups'); });
  },
});

// ================================================================= X. HERNANDO GOES; NINE FORGES; THE EMPTY ROOM; THE COMET
const melt = stage('melt', {
  at: [-95, 6, 1.2], sky: SK.morning, fill: .9, date: 'June 1533. Hernando sails with the King\'s fifth',
  setup(L) {
    camp(L, { men: 20 }); ata(L, -91.5, 9.2, 2.2); N(L, 'hernando', 'hernando', -89.6, 11.6, -1.2);
    try { for (let i = 0; i < 4; i++) L.addDyn(P.llama_pack({ gold: true }), -86 + i * 2.6, FL, 14 + (i % 2) * 1.4, E); } catch (e) { }
    W.forges.forEach((f, i) => { const s = N(L, 'smith' + i, i % 3 ? 'commoner_m' : 'tallan', f.x - Math.sin(f.a) * 1.5, f.z - Math.cos(f.a) * 1.5, f.a, { name: 'Smith' }); stance(s, 'kneel'); });
    st().pieces = setOut(L, [['jar', -84.2, -37, FL, 0, 1.5], ['maize', -85.2, -36.6, FL, 1, 1.7], ['fountain', -86.2, -37, FL, .4, 1.5]]);
  },
  async run(L) {
    const a = L.actor('ata'), h = L.actor('hernando'), p = G.player;
    await go(L, 'Hernando is leaving', -91, 8, 2.6); anim(a, 'weep'); await scene(L, two(a, h, { side: 1, dist: 3.2 }), () => beat(L, 'hernando_leaves')); h.moveTo(-60, 12, { speed: 2, timeout: 30 });
    // ---- the melting. Nobody comments. No music.
    await L.fade(true, 1); G.sky.set({ reset: true, ...SK.dusk, dust: .9 }); W.setForges(true); G.audio.music(null, { fade: 1 }); G.audio.ambience('court'); a.place(-93, -30, E, FL); h.remove();
    W.forges.forEach((f, i) => { const fl = fire(f.x, FL + 1.5, f.z, { size: .8, light: i % 3 === 1 ? 2 : 0, smoke: .6, sparks: 1 }); stance(L.actor('smith' + i), 'relaxed'); anim(L.actor('smith' + i), 'blow_pututu', { loop: true }); });
    pulse(L, 1.3, () => sfx('fire', { vol: .25, rate: .8 + L.rng() * .4 })); p.place(-85, -33, PI, FL); p.resetCamera?.(E); caption('The melting. Nine forges, from May to July'); G.ui.fade(false, 1.2);
    const names = ['the jar', 'the maize', 'the little fountain'], fills = [.62, .34, .1]; let pick = 'burn';
    for (let i = 0; i < 3; i++) {
      const pc = st().pieces[i], f = W.forges[2 + i * 2], sm = L.actor('smith' + (2 + i * 2)), tx = f.x - Math.sin(f.a) * 2.6, tz = f.z - Math.cos(f.a) * 2.6;
      await use(L, 'Carry ' + names[i] + ' to the fire', pc, 'Take it up', 2); stance(p, 'carry'); p.restStance = 'carry'; sfx('gold_drop', { vol: .4 }); const off = tick(L, () => { pc.position.set(p.pos.x + Math.sin(p.yaw) * .42, p.pos.y + 1.02, p.pos.z + Math.cos(p.yaw) * .42); pc.rotation.y = p.yaw; });
      await go(L, 'Carry ' + names[i] + ' to the fire', tx, tz, 1.7); off(); p.restStance = null; stance(p, 'relaxed'); sm?.face?.(p);
      if (i === 2) { await silence(L, 2.5); await beat(L, 'melt'); pick = await L.choice(S.choices.resc_melt); await L.say(...(S['resc_melt__' + pick] || [])); }
      if (i < 2 || pick === 'burn') { pc.visible = false; G.fx.burst?.('ember', new V3(f.x, FL + 1.6, f.z), { n: 30 }); G.fx.burst?.('gold', new V3(f.x, FL + 1.2, f.z), { n: 12 }); sfx('fire'); sfx('gold_drop', { rate: .6 }); } else { pc.position.set(tx + .8, FL, tz + .6); }
      W.setFill(fills[i]); await silence(L, 2.2);
    }
    L.unlock('melt');
    // ---- the room, empty
    await L.fade(true, 1.2); W.setFill(0); W.setForges(false); G.sky.set({ reset: true, ...SK.late }); for (const f of st().pieces) f.visible = false; L.addDyn(P.chest({ open: true, gold: true, w: 1.3 }), VAULT.x, FL, VAULT.z - 1, 0); setOut(L, [['bar', VAULT.x + 1, VAULT.z - .6, FL, .3, 1.4], ['bar', VAULT.x + 1.1, VAULT.z - .9, FL + .08, 1.1, 1.4]]);
    a.place(VAULT.x - 2.4, VAULT.z + .4, E, FL); p.place(-85, -34, PI, FL); p.resetCamera?.(PI); caption('July. It has been cried in the square that he has paid'); sfx('trumpet', { vol: .6 }); G.ui.fade(false, 1.4);
    await go(L, 'The room', VAULT.x + .4, VAULT.z + 2.4, 1.6); vista({ yaw: PI + .3, pitch: .03, dist: 5, fov: 66 }, 6); await silence(L, 5); follow();
    await scene(L, two(p, a, { side: -1, dist: 3.6 }), () => beat(L, 'room_empty'));
    // Xerez, writing afterwards, places a fiery sign toward Cusco about
    // twenty days before 26 July. Southeast here is +X, +Z.
    await L.fade(true, 1);
    G.sky.set({ reset: true, ...SK.stars, starShift: 19 }); G.audio.ambience('night_camp');
    const light = skyObj({ kind: 'comet', az: 44, el: 26, size: 7, k: 1.85, roll: .84 });
    const glow = light.mesh.material;
    glow.opacity = .07;
    a.place(-76, 2, E + .4, FL); anim(a, 'laugh');
    const watch = ['rodelero', 'ballestero', 'sailor'].map((cast, i) => {
      const s = N(L, 'lad' + i, cast, -74.6 + i * .9, 3.6 - i * 1.5, Wt - .3 + i * .3);
      anim(s, 'laugh'); return s;
    });
    const page = N(L, 'page', 'page', -77.2, .6, E);
    p.place(-92, -6, 1.1, FL); p.resetCamera?.(1.1); caption('A night in July'); G.ui.fade(false, 1.2);
    L.objective('He is laughing with the watch', a); await L.until(() => near(a.pos.x, a.pos.z, 5));
    G.audio.music(null); L.objective('', null);
    // He sees it first. The watch follow his gaze as the light clears the haze.
    const up = light.dir.clone().multiplyScalar(500).add(a.pos);
    const notice = man => { man.face(up); man.anim.lookAt?.(up); };
    notice(a);
    vista({ yaw: .69, pitch: -.29, dist: 6, fov: 55, ease: 3 }, 12);
    let elapsed = 0, next = 0;
    const off = tick(L, dt => {
      elapsed += dt;
      glow.opacity = .07 + .93 * smooth(.3, 3.8, elapsed) * (1 - smooth(6, 11, elapsed));
      if (next < watch.length && elapsed > .8 + next * .46) notice(watch[next++]);
    });
    await silence(L, .55); anim(a, 'point');
    await silence(L, 3.95); await beat(L, 'comet');
    page.anim.lookAt?.(a); await silence(L, 3.5); off(); follow();
  },
});

// ================================================================= XI. THE RUMOUR. Find out what is true, before they sit.
const rumour = stage('rumour', {
  at: [-110, 26, Wt + .4], sky: SK.late, fill: 0, music: 'trial', date: 'Late July. They say an army is coming from the south',
  setup(L) {
    camp(L, { lodge: true, men: 40 }); sit(ata(L, LODGE.x + 1.05, LODGE.z, Wt));
    N(L, 'felipillo', 'felipillo', -106.5, 40, 1.2); N(L, 'witness', 'commoner_m', -80, -26.5, Wt, { name: 'A man from the road' }); N(L, 'almagro', 'almagro', -83.4, -25, Wt + .5); N(L, 'soto', 'soto', -98, 12, E); N(L, 'rada', 'rada', -84.6, -28.4, .6);
    for (let i = 0; i < 2; i++) L.addDyn(P.sack({ c: '#d8c070' }), -79.2 + i * .6, FL, -27.6 - i * .4, i); for (let i = 0; i < 3; i++) stance(N(L, 'dicer' + i, ['chileno', 'chileno', 'chileno_captain'][i], -69 + Math.sin(i * 2.1) * 1.1, 14 + Math.cos(i * 2.1) * 1.1, i * 2.1 + PI), 'kneel');
    N(L, 'trader', 'settler', -92, 62, 1); N(L, 'buyer', 'arcabucero', -90.8, 63, -2);
  },
  async run(L) {
    const a = L.actor('ata'), f = L.actor('felipillo'), w = L.actor('witness'), al = L.actor('almagro'), so = L.actor('soto'), p = G.player, ev = st().ev = {};
    await use(L, 'Go in to him', P0(LODGE.x - 1.05, LODGE.z), 'Sit down', 1.8); seat(LODGE.x - 1.05, LODGE.z, E); await scene(L, close(a, { side: .45, dist: 1.5 }), () => beat(L, 'rumour')); unseat();
    // ---- what can be found out. Only Soto and the inquiry are needed; the rest changes what you can say at the table.
    const leads = () => G.ui.counter?.('resc', { label: 'What you know', value: Object.keys(ev).length, max: 4 }); leads();
    optional(L, 'felipillo', f, 'Felipillo, at the women\'s door', async () => { await scene(L, two(p, f, { side: 1 }), () => beat(L, 'felipillo_want')); ev.felipillo = true; leads(); });
    optional(L, 'maize', P0(-79, -27.8), 'Look in the man\'s load', async () => { pAnim('offer_book', { upper: true }); caption('Seed maize, and a hoe blade. A man going home to plant.'); ev.maize = true; leads(); }, 1.6);
    optional(L, 'men', L.actor('dicer2'), 'Almagro\'s men, dicing', async () => { for (let i = 0; i < 3; i++) { bark(L.actor('dicer' + i), S.barks.almagristas[i], 3.6); await L.wait(3.2); } ev.men = true; leads(); });
    optional(L, 'prices', L.actor('trader'), 'What things cost now', async () => { bark(L.actor('trader'), S.barks.prices[0], 3.6); await L.wait(3.2); bark(L.actor('buyer'), S.barks.prices[2], 3.6); });
    await use(L, 'Send Soto to Huamachuco, to see for himself', so, 'Send him'); anim(so, 'salute'); sfx('horse_neigh'); so.moveTo(-40, 6, { speed: 3.4, timeout: 30 }).then(() => so.remove()); sfx('horse_gallop', { vol: .6 });
    await use(L, 'Almagro has a witness. Hear him', w, 'Hear the witness', 2.8);
    L.cutscene(true); G.director.twoShot(w, f.place(-81.4, -27.8, E + .3, FL), { side: -1, dist: 3.4, dur: 14 }); anim(w, 'weep'); nativeTongue(true); await L.say(S.inquiry[0]); nativeTongue(false); await L.say(...S.inquiry.slice(1));
    const t = await L.choice(S.choices.resc_tongue); if (t === 'press') ev.press = true; G.director.closeup(f, { dist: 1.5, side: -.4, dur: 10 }); await L.say(...(S['resc_tongue__' + t] || [])); L.cutscene(false); leads();
    await go(L, 'The council sits tonight. Go in when you are ready', HALL.door.x + 1.4, HALL.door.z, 2); G.ui.counter?.('resc', null);
  },
});

// ================================================================= XII. THE COUNCIL, by candle. The outcome is fixed; what is said is not.
// OURS: four short exchanges, one for each thing the player found. They change what is said and nothing else.
const OURS = {
  maize: { text: 'The load on the man\'s back', lines: [['pizarro', "The witness had seed maize on his back. And a hoe.", { mood: 'closed' }], ['almagro', "Armies eat, Francisco.", { mood: 'neutral' }]] },
  felipillo: { text: 'The interpreter and the women\'s door', lines: [['pizarro', "The boy who turned his words wants one of his women.", { mood: 'closed' }], ['valverde', "Then bring me another tongue. There is none.", { mood: 'stern' }]] },
  men: { text: 'Almagro\'s men and their shares', lines: [['pizarro', "Your men are dicing for shares they have not got.", { mood: 'stern' }], ['almagro', "They are. That is what I said.", { mood: 'smirk' }]] },
  press: { text: 'The witness said more than was given', lines: [['pizarro', "The man spoke a long while. We were given six words.", { mood: 'closed' }], ['Riquelme', "It is written down as it was given.", { mood: 'stern' }]] },
};
const council = stage('council', {
  at: [-116.5, -31, Wt], sky: SK.night, fill: 0, amb: 'night_camp', music: 'trial', date: 'That night',
  setup(L) {
    camp(L, { night: true, guards: false, hall: true }); const c = W.council;
    sit(N(L, 'almagro', 'almagro', c.x - 1.8, c.z - 1.15, 0)); sit(N(L, 'riquelme', 'settler', c.x - .6, c.z - 1.15, 0, { name: 'Riquelme' })); sit(N(L, 'valverde', 'valverde', c.x + .6, c.z - 1.15, 0)); sit(N(L, 'xerez', 'xerez', c.x + 1.8, c.z - 1.15, 0, { name: 'The secretary' }));
    sit(N(L, 'rada', 'rada', c.x - 1.8, c.z + 1.15, PI)); N(L, 'doorman', 'rodelero', -113, -29.3, E);
    for (const dx of [-1.4, 0, 1.4]) { try { L.addDyn(P.candle({ n: 1 }), c.x + dx, FL + .8, c.z, 0); } catch (e) { } fire(c.x + dx, FL + 1.06, c.z, { size: .08, light: dx ? .7 : 1.2 }); }
    try { L.addDyn(P.book({ open: true }), c.x + 1.5, FL + .8, c.z - .2, .4); } catch (e) { }
  },
  async run(L) {
    const c = W.council, p = G.player, ev = st().ev || {}, al = L.actor('almagro');
    await use(L, 'Take your place', P0(c.x - .6, c.z + 1.15), 'Sit', 1.8); seat(c.x - .6, c.z + 1.15, PI); await silence(L, 1.5);
    // Soto's empty stool is in the frame throughout
    const wide = shot({ from: [c.x + 4.6, FL + 1.5, c.z + 3.4], to: [c.x + 4, FL + 1.45, c.z + 2.6], look: [c.x - .4, FL + 1.1, c.z - .2], fov: 40, dur: 30 });
    L.cutscene(true); wide(); await beat(L, 'council');
    const have = Object.keys(OURS).filter(k => ev[k]); let left = [...have];
    while (left.length) { const pick = await L.choice({ prompt: 'What you found. Put it on the table, or keep it.', options: [...left.map(k => ({ id: k, text: OURS[k].text })), { id: 'none', text: 'Say nothing more' }] }); if (!pick || pick === 'none') break; left = left.filter(k => k !== pick); await L.say(...OURS[pick].lines); if (G.test?.auto && left.length < have.length - 1) break; }
    G.director.shot({ from: [c.x + 1.2, FL + 1.3, c.z - 2.8], to: [c.x + .9, FL + 1.3, c.z - 2.4], look: () => [p.pos.x, FL + 1.25, p.pos.z], fov: 34, dur: 12 });
    const v = await L.choice(S.choices.resc_verdict); await L.say(...(S['resc_verdict__' + v] || [])); await silence(L, 1.2);
    await sign(L); G.audio.music('lament', { fade: 4 }); await silence(L, 2); L.cutscene(false); unseat(); L.unlock('struck');
  },
});

// ================================================================= XIII. SATURDAY, 26 JULY
const POS_LAST = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
const last = stage('last', {
  at: [-116, 33, Wt], sky: SK.late, fill: 0, music: 'lament', date: 'Saturday, 26 July 1533. Late afternoon',
  async setup(L) { camp(L, { lodge: true, guards: false }); sit(ata(L, LODGE.x + 1.05, LODGE.z, Wt)); N(L, 'page', 'page', -116.4, 29.2, E); st().B = await board(L); },
  async run(L) {
    const a = L.actor('ata'), p = G.player;
    await use(L, 'He has set out the pieces himself', P0(LODGE.x - 1.05, LODGE.z), 'Sit at the board', 1.8);
    const r = await sitting(L, st().B, { game: 'last', maxMoves: 3, canLeave: false, label: 'Your move', stopBeforeReply: 3 });
    st().board = toFEN(r.state); ch().resc_board = st().board;                               // his move is pending. Lima returns to it.
    seat(LODGE.x - 1.05, LODGE.z, E); await silence(L, 3);
    await scene(L, close(a, { side: .5, dist: 1.5 }), async () => { await beat(L, 'last_game'); await silence(L, 2); await beat(L, 'last_game_fire'); }); unseat();
    // ---- the square
    await L.fade(true, 1.4); await square(L);
  },
});
async function square(L) {
  const p = G.player, a = L.actor('ata'); G.sky.set({ reset: true, ...SK.sunset }); G.audio.music(null); G.audio.ambience('plaza'); st().B?.group && (st().B.group.visible = true);
  L.addDyn(P.cross({ h: 3, kind: 'post', cairn: false }), STAKE.x, FL, STAKE.z, 0); for (let i = 0; i < 7; i++) L.addDyn(P.sack({ c: '#8a6a3a' }), STAKE.x + Math.sin(i * .9) * .9, FL, STAKE.z + Math.cos(i * .9) * .9, i);
  const ring = []; for (let i = 0; i < 30; i++) { const an = i / 30 * PI * 2; ring.push({ x: STAKE.x + Math.sin(an) * 11, z: STAKE.z + Math.cos(an) * 11, yaw: an + PI }); }
  st().ring = crowd({ kind: 'spaniard', positions: ring, anim: 'idle', torches: 1, seed: 41 }); for (let i = 0; i < 8; i++) { const an = i / 8 * PI * 2 + .3; fire(STAKE.x + Math.sin(an) * 10.4, FL + 2.1, STAKE.z + Math.cos(an) * 10.4, { size: .3, light: i % 2 ? 1.4 : 0, smoke: .2 }); }
  st().flat = crowd({ kind: 'commoner', count: 260, area: { x0: -48, z0: -30, x1: 10, z1: 30 }, yaw: Wt, anim: 'kneel', jitter: .6, seed: 42 }); crowd({ kind: 'commoner_f', count: 90, area: { x0: -100, z0: 12, x1: -76, z1: 30 }, yaw: PI, anim: 'kneel', jitter: .6, seed: 43 });
  const v = N(L, 'valverde', 'valverde', STAKE.x + 1.2, STAKE.z + 1, Wt), g1 = N(L, 'esc1', 'rodelero', -106, 24, 0), g2 = N(L, 'esc2', 'piquero', -104, 24, 0), faces = [N(L, 'face1', 'arcabucero', STAKE.x - 3.4, STAKE.z + 5.6, 2.6), N(L, 'face2', 'sailor', STAKE.x + 4, STAKE.z + 5.2, -2.5), N(L, 'face3', 'juan', STAKE.x - 5.4, STAKE.z - 3, 1.1)];
  stance(a, 'relaxed'); a.place(-105, 25.6, PI, FL); p.place(-103, -7, E, FL); p.resetCamera?.(E); const home = { x: -103, z: -7 }; caption('The square, at the hour of his capture'); G.ui.fade(false, 1.6);
  // Pizarro stands far off. The player has only where he stands, and where he looks.
  tick(L, () => { const dx = p.pos.x - home.x, dz = p.pos.z - home.z, d = Math.hypot(dx, dz); if (d > 7) { p.pos.x = home.x + dx / d * 7; p.pos.z = home.z + dz / d * 7; } }); L.objective('Stand where you can bear to', null);
  sfx('trumpet'); await L.wait(2); try { st().flat?.bowWave?.(a.pos.x, a.pos.z, 9, { kind: 'prostrate', hold: 600 }); G.crowd.bowWave?.(-105, 25, 9, { kind: 'prostrate', hold: 600 }); } catch (e) { }
  a.moveTo(STAKE.x - .5, STAKE.z + .9, { speed: 1, timeout: 60, face: E }); g1.moveTo(STAKE.x - 2, STAKE.z + 2.4, { speed: 1, timeout: 60, face: PI }); g2.moveTo(STAKE.x + 1, STAKE.z + 2.8, { speed: 1, timeout: 60, face: PI });
  await L.wait(9); await beat(L, 'square'); await L.until(() => Math.hypot(a.pos.x - STAKE.x, a.pos.z - STAKE.z) < 2.2); await L.wait(2);
  // faces and hands: the friar, the man, the men who watch. Never the post itself once it begins.
  L.cutscene(true); const D = G.director; D.closeup(v, { dist: 1.3, side: -.4, dur: 9 }); await beat(L, 'baptism', 0, 2); D.closeup(a, { dist: 1.25, side: .4, dur: 9 }); await beat(L, 'baptism', 2, 3);
  D.shot({ from: [v.pos.x - .2, FL + 1.15, v.pos.z + 1.3], to: [v.pos.x - .3, FL + 1.2, v.pos.z + 1.1], look: () => [v.pos.x - .25, FL + 1.12, v.pos.z - .1], fov: 26, dur: 8 }); anim(v, 'offer_book', { upper: true }); await beat(L, 'baptism', 3, 5);
  sfx('splash', { vol: .25, rate: 1.9 }); D.closeup(faces[0], { dist: 1.2, side: .3, dur: 6 }); await L.say(S.name[0]); a.face?.(p);
  D.closeup(p, { dist: 1.6, side: -.45, dur: 10, push: .35 }); await L.say(S.name[1]); await silence(L, 2.2);                                   // camera on Pizarro when the name is said; no music
  D.closeup(a, { dist: 1.2, side: -.35, dur: 8 }); await beat(L, 'children'); await silence(L, 1.2);
  // the cord: cut to his face and do not cut back. The Creed goes out one voice at a time.
  D.closeup(p, { dist: 1.25, side: .35, dur: 22, push: .3, fov: 30 }); sfx('pray', { vol: .7 }); await beat(L, 'cord'); for (let i = 0; i < 4; i++) { await L.wait(1.7); sfx('pray', { vol: .55 - i * .14, rate: 1 - i * .04 }); } anim(p, 'weep'); pAnim('weep'); await L.wait(5.5); L.unlock('execution');
  await L.fade(true, 2); L.cutscene(false);
  // ---- night. The square empty, one post.
  G.crowd?.clear(); for (const k of ['ata', 'esc1', 'esc2', 'face1', 'face2', 'face3']) L.actor(k)?.remove(); G.sky.set({ reset: true, ...SK.stars, starShift: 20.3, stars: 1.8 }); G.audio.ambience('night_camp'); G.audio.music('lament', { fade: 6 });
  v.place(STAKE.x + 1.4, STAKE.z + 1.2, Wt, FL); stance(v, 'kneel'); try { L.addDyn(P.barrel({ open: true, r: .16, h: .3 }), STAKE.x + 2, FL, STAKE.z + .6, 0); } catch (e) { } home.x = -80; home.z = -4; p.place(-96, -5, E, FL); p.resetCamera?.(E); caption('That night'); G.ui.fade(false, 2);
  await use(L, 'Cross the square', v, 'Valverde', 2.6); stance(v, 'relaxed'); v.face?.(p); await scene(L, two(p, v, { side: 1, dist: 3 }), () => beat(L, 'valverde_after'));
    await play_post(L, { black: true });
}

// ================================================================= XIV. SOTO RETURNS. The moon, 4 August.
const soto = stage('soto', {
  at: [-84, -3, E], sky: SK.late, fill: 0, music: null, date: 'Some days later',
  async setup(L) {
    camp(L, { lodge: true, guards: false }); L.addDyn(P.cross({ h: 3, kind: 'post', cairn: false }), STAKE.x, FL, STAKE.z, 0); N(L, 'soto', 'soto', -18, 1, Wt); N(L, 'page', 'page', -116.2, 29.4, E);
    st().B = await board(L, fromFEN(st().board || ch().resc_board || POS_LAST)); try { G.player.human?.setHat?.('hat_felt'); } catch (e) { }
  },
  async run(L) {
    const so = L.actor('soto'), p = G.player; sfx('horse_gallop', { vol: .5 }); so.moveTo(-78, -2, { speed: 3, timeout: 40, face: Wt });
    L.objective('Soto is back', so); await L.until(() => near(so.pos.x, so.pos.z, 5)); anim(so, 'cheer');
    await scene(L, shot({ from: [-72, FL + 1.5, -6.4], to: [-73.6, FL + 1.45, -6.8], look: () => [so.pos.x - 1, FL + 1.45, so.pos.z], fov: 40, dur: 8 }), async () => { await beat(L, 'soto_returns', 0, 1); so.face?.(P0(STAKE.x, STAKE.z)); G.director.shot({ from: [so.pos.x - 2.2, FL + 1.6, so.pos.z - 2.4], look: [STAKE.x, FL + 1.6, STAKE.z], fov: 34, dur: 6 }); await silence(L, 2.4); await beat(L, 'soto_returns', 1, 2); G.director.twoShot(p, so, { side: 1, dist: 3, dur: 12 }); await beat(L, 'soto_returns', 2, 4); });
    await silence(L, 1); await beat(L, 'soto_after'); so.moveTo(-40, 14, { speed: 1.6, timeout: 40 });
    // ---- epilogue: 4 August. The sun is down; the moon comes up already dark, in the east gate. The town begins to shout.
    await L.fade(true, 1.6); so.remove(); G.sky.set({ reset: true, ...SK.moonrise }); G.audio.ambience('night_camp'); st().moon = skyObj({ kind: 'moon', az: 84, el: 7.5, size: 5.6, eclipse: true });
    const rising = st().moon;
    let phase = .34;
    rising.phase(phase);
    tick(L, dt => {
      phase = Math.min(1, phase + dt / 102);
      rising.phase(phase);
      return phase < 1;
    });
    crowd({ kind: 'commoner', count: 300, area: { x0: -40, z0: -40, x1: 60, z1: 40 }, yaw: E, anim: 'wave', torches: .25, jitter: .6, seed: 51 }); pulse(L, 2.4, () => sfx('drum', { vol: .4, rate: .8 + L.rng() * .3 })); pulse(L, 4, () => sfx('crowd_roar', { vol: .16, rate: 1.3 })); pulse(L, 6, () => sfx('dog', { vol: .4 }));
    p.place(-90, 2, E, FL); p.resetCamera?.(E); caption('4 August 1533. The moon rises in eclipse'); G.ui.fade(false, 2); vista({ yaw: E, pitch: -.1, dist: 7, fov: 52 }, 9); await silence(L, 7); follow();
    await use(L, 'The board is as he left it', P0(LODGE.x - 1.05, LODGE.z), 'Sit', 1.8); seat(LODGE.x - 1.05, LODGE.z, E); await silence(L, 2); await beat(L, 'moon');
    // He may shout, or not. End on the board: the other man's move.
    let shouted = 0, t = 0; st().press = true; G.ui.hint?.('{interact}: shout to her. Or do not', 6); L.cutscene(true); G.ui.letterbox?.(true); G.director.shot({ ...CHESS_CAM, to: [LODGE.x - .75, FL + 1.32, LODGE.z + .3], lookTo: [LODGE.x + .1, FL + .82, LODGE.z], fov: 40, fovTo: 30, dur: 16 });
    await L.until(() => { t += G.dt; if (G.input.pressed('interact') && shouted < 3) { G.input.consume('interact'); shouted++; sfx('shout_m', { rate: .9 }); } return t > 15; }); st().press = false; ch().resc_moon = shouted ? 'shout' : 'silent';
    G.audio.music('lament', { fade: 3 }); await silence(L, 3); L.cutscene(false); unseat();
  },
});

export default {
  sky: PRESETS.rescate, terrain: WW.terrain,
  async build(L) { WW.plant(L); },
  stages: [supper, offer, gold, rain, oracle, pachacamac, eclipse, almagro, general, melt, rumour, council, last, soto],
  chronicle: {
    ...S.chronicle,
    invented: S.chronicle.invented + ' Pachacamac is played as Hernando Pizarro, who led that ride; the Governor stayed in Cajamarca. The things found before the council (the seed maize, the men dicing) and the four short exchanges they lead to are ours; the vote is not. The chess positions are ours. Buildings are larger than they were.',
  },
};
