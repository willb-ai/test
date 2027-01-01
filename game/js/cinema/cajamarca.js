// V. CAJAMARCA on film. White-hot noon, black sky, only red and gold alive; then a red dusk.
//   play_arrival   stage 'arrive', after the chapter card     dusk hail, a colossal square with nobody in it
//   play_procession stage 'procession'                         the square fills like a lock, and goes silent  (centrepiece)
//   play_silence   stage 'procession', after S.salid           the held breath behind the doors; hands back before the word is given
//   play_gun       stage 'storm', first thing                  the choir enters on the gun (climax). Lands as he breaks for the litter: Christe
//   play_fall      stage 'storm', when the third heave goes    the litter goes over; the Kyrie comes back. Nobody speaks
//   play_table     stage 'dusk', at the end                    a table laid for two
// Anchors default to the level's own set (G.caj.A = userData.anchors of cajamarcaPlaza). Axis: east gate (+X) -> west sun gate (-X).
import * as THREE from 'three';
import { G, lerp, clamp, smooth } from '../core/ctx.js';
import { scene, at, ringOf, ranksOf } from '../game/cinema.js';
import { SCRIPT } from '../data/script/index.js';
import { PRESETS } from '../render/sky.js';
import * as I from '../world/inca.js';
import * as P from '../world/props.js';
const S = SCRIPT.cajamarca, PI = Math.PI, F = 0.12, ground = () => F;
const anc = C => C.a.A || G.caj?.A || {}, door = (C, t, i) => (anc(C)[t + '.door'] || [])[i] || { x: -114, y: F, z: -31.2, yaw: PI / 2 }, into = (d, k, side = 0) => [d.x - Math.sin(d.yaw) * k + Math.cos(d.yaw) * side, d.z - Math.cos(d.yaw) * k - Math.sin(d.yaw) * side];
const ROAD = [[560, -10], [430, -4], [320, 6], [210, 15], [126, 17], [104, 10], [86, 2], [60, 0], [1, 0]], TRI = [[-98, -88], [58, -32], [104, -22], [104, 26], [58, 34], [-98, 88]];
/** the litter under way: gold, macaw, and a lord who does not move. yaw = way it travels */
async function litter(C, x, z, yaw) {
  let g; try { g = I.litter({ grand: true }); } catch (e) { g = new THREE.Group(); } C.prop(g, x, z, yaw, F); let seat = g.userData.seat; if (!seat?.isObject3D) { seat = new THREE.Object3D(); seat.position.y = 2.2; g.add(seat); }
  const lord = await C.sapa('lord', 'atahualpa_litter', x, z, yaw, { y: F, stance: 'sit', anchor: seat }), B = (g.userData.bearers || []).slice(0, 40), bear = B.length ? C.crowd({ kind: 'inca_noble', positions: B.map(b => ({ x: x + b.x, z: z + b.z, yaw })), anim: 'carry', ground, seed: 77, drill: 1, weapon: 'none', livery: 'lord' }) : null;
  const o = { g, lord, seat, bear, x, z, yaw, v: 0, show(v) { g.visible = v; lord.root.visible = v; bear?.setVisible?.(v); }, set(X, Z, Y = o.yaw) { o.x = X; o.z = Z; o.yaw = Y; g.position.set(X, F, Z); g.rotation.y = Y; const c = Math.cos(Y), s = Math.sin(Y); if (bear) for (let k = 0; k < B.length; k++) bear.set(k, { x: X + B[k].x * c + B[k].z * s, z: Z - B[k].x * s + B[k].z * c, yaw: Y }); } };
  C.tick(dt => { if (o.v) o.set(o.x + Math.sin(o.yaw) * o.v * dt, o.z + Math.cos(o.yaw) * o.v * dt); }); o.set(x, z, yaw); return o;
}
/** everyone in his place in the square. Exported so a level can stand its own crowd exactly where the picture left it: const g = fillSquare(o => G.crowd.add(o), n) */
export function fillSquare(add, k = 1) {
  const a = (kind, n, area, o = {}) => add({ kind, count: Math.round(n * k), area, yaw: -PI / 2, ground, ...o });
  return [a('inca_sweeper', 80, { x0: -76, z0: -44, x1: -58, z1: 44 }), a('singer', 340, { x0: -52, z0: -62, x1: -14, z1: -12 }), a('inca_guard', 380, { x0: -52, z0: 12, x1: -14, z1: 62 }), a('inca_noble', 140, { x: 1, z: 0, r0: 11, r: 20 }, { weapon: 'none', mask: (x, z) => x > 0 || Math.abs(z - 4) > 4.2 ? 1 : 0 }), a('gold_bearer', 110, { x0: 26, z0: -30, x1: 54, z1: -10 }),
    a('inca_servant', 1150, { poly: TRI, mask: (x, z) => (x > 24 && !(x > 50 && z < -4 && z > -36) && !(z > -10 && z < 6)) || Math.abs(z) > 66 || x < -80 ? 1 : 0 })];
}
/** THE KYRIE. Heard here and nowhere else in the game. beat: arm (strings, in the held silence) ready (seconds to the gun: their last bar) strike (choir, on the gun) christe (soprano, he breaks for the litter) fall (the litter goes over) end (silence).
 *  Guarded: nothing happens while the audio has no kyrie. Levels use it too: kyrie('end') on the hand. */
export const kyrie = (beat, o) => { const K = G.audio?.kyrie || G.kyrie; try { return K?.[beat]?.(o); } catch (e) { console.warn('kyrie', beat, e.message); } };
/** each beat once per scene, and in order: a skipped scene leaves the Mass exactly where a watched one does */
const beat = (C, b) => { C.mass ||= new Set(); if (!C.mass.has(b)) { C.mass.add(b); kyrie(b); } };
const NOON = { reset: true, ...PRESETS.cajamarca_noon, sunAz: 265, sunEl: 22, dust: 0.3, dustH: 26 };
// ================================================================ the procession. He is kept from us as long as it can be borne: brooms, a door, an order of march, a back against the sun.
export const play_procession = scene({
  id: 'procession', level: 'cajamarca', len: 104, demo: { stage: 'wait', args: { land: { x: -116.6, z: -31.2, yaw: PI / 2, y: F } } }, defaults: { lines: true },
  async setup(C) {
    C.sky(NOON); C.silence(0.5); C.amb('plaza'); if (C.a.hide) C.hide(C.a.hide);
    const m = (kind, n, o = {}) => C.crowd({ kind, positions: Array.from({ length: C.n(n) }, () => ({ x: ROAD[0][0], z: ROAD[0][1] })), ground, ...o }), Q = C.Q = { sw: m('inca_sweeper', 80, { anim: 'sweep' }), si: m('singer', 300, { anim: 'dance' }), gu: m('inca_guard', 380), no: m('inca_noble', 140, { weapon: 'none' }), go: m('gold_bearer', 110), se: m('inca_servant', 700) };
    C.flow = (s0, v = 1.25) => { let s = s0; for (const [k, w, len] of [['sw', 9, 15], ['si', 10, 46], ['gu', 10, 52], ['no', 8, 62], ['go', 8, 28], ['se', 11, 0]]) { Q[k]?.flow(ROAD, v, { width: w, start: s, gap: 1.3, onEnd: 'stop', ceremonial: k !== 'sw' }); s -= len; } };
    C.full = fillSquare(o => C.crowd(o), 1.5); C.full.forEach(g => g?.setVisible?.(false)); C.flow(436);
    C.lit = await litter(C, 126, 17, -PI / 2); C.lit.show(false);
  },
  async run(C) {
    const Q = C.Q, show = (on, full) => { for (const k in Q) Q[k]?.setVisible?.(on); C.full.forEach(g => g?.setVisible?.(full)); }, d = door(C, 'P', 0), lit = C.lit;
    // 1. Nothing. A mile of white floor, and at the far end of it something is sweeping.
    C.flow(446); C.shot({ from: [-84, 1.5, 1], to: [-77, 1.6, 1.4], look: [119, 9.5, 17], lens: 72, dur: 12, tag: 'far gate' }); await C.wait(4); C.music('procession', 7); C.sfx('pututu', { vol: 0.45 }); await C.wait(6);
    // 2. Brooms. What a floor sees.
    C.flow(470); await C.take({ from: [88, 0.34, -2.5], to: [87.2, 0.4, -2.1], look: [104, 1.1, 10.5], lens: 75, dur: 5.5, dof: [99, 0.8, 7], range: 5, clear: 0.2, tag: 'brooms' });
    // 3. Behind them, outside: a door for giants, and the sun standing in the other one.
    C.flow(520); await C.take({ from: [163, 1.9, 20], to: [150, 1.75, 19], look: [60, 13, 12], lens: 30, dur: 9, tag: 'giant door' });
    // 4. From God's side: the order of march, drawn on the ground.
    C.flow(561); await C.take({ from: [66, 47, 5], to: [30, 56, 2], look: [65.9, 0, 5], lookTo: [29.9, 0, 2], lens: 40, dur: 8, free: true, roll: 52, rollTo: 62, tag: 'above' });
    // 5. From the dark, where the other men are.
    { const h = C.hero(...into(d, 2.4, -0.7), d.yaw); for (const [i, c, k, s] of [[0, 'rodelero', 3.1, 1.5], [1, 'piquero', 4.2, -2.3]]) C.cast('in' + i, c, ...into(d, k, s), d.yaw, { y: F });
      C.sky({ dust: 0.04, shafts: 0.1 }); const c0 = into(d, 7.4, 0.5), c1 = into(d, 6, 0.3); await C.take({ from: [c0[0], 1.15, c0[1]], to: [c1[0], 1.2, c1[1]], look: [d.x + 60, 5.5, d.z + 20], lens: 30, dur: 7, tag: 'from the dark' });
      await C.take({ from: at(h, 0.95, 1.5, 1.5), to: at(h, 0.8, 1.35, 1.52), look: h, lens: 70, dur: 5, dof: h, frame: [-0.34, 0.12], tag: 'pizarro' }); C.sky({ dust: 0.3, shafts: 0.35 }); }
    // 6. HIM, from behind and below: a sun carried into the sun. No face.
    C.flow(600, 1.1); lit.show(true); lit.set(76, 0.8, -PI / 2); lit.v = 1.1;
    await C.take({ from: { of: lit.g, off: [0.8, 1.0, -12] }, to: { of: lit.g, off: [-0.4, 0.9, -9.5] }, look: { of: lit.g, off: [0, 3.9, 0] }, lens: 34, dur: 9, free: true, tag: 'the back' });
    // 7. Gold, carried on men, coming out of a door made for something larger.
    lit.set(128, 17.6, -PI / 2 - 0.25); lit.v = 1.1; C.flow(478, 1.1); for (const k of ['go', 'se']) Q[k]?.setVisible?.(false);
    await C.take({ from: [6, 1.8, -14], to: [9, 2.0, -13], look: { of: lit.g, off: [0, 5.2, 0] }, lens: 135, dur: 10, hand: 0.5, dof: lit.g, range: 14, tag: 'long lens' });
    // 8. He stops. They all stop. The song is taken away.
    show(false, true); lit.v = 0; lit.set(1, 0, -PI / 2); C.full[1]?.setAnim?.('dance'); C.shot({ from: [34, 5.6, 0], to: [25, 5.0, 0], look: [-127, 13, 0], lens: 32, dur: 13, ease: 'settle', free: true, tag: 'the stop' });
    await C.wait(2); C.sfx('drum', { vol: 0.9 }); C.silence(0.5); C.full.forEach(g => g?.setAnim?.('idle', { spread: 2.4, from: { x: 1, z: 0 }, speed: 26 })); await C.wait(7.5);
    // 9. Nobody breathes. Held far longer than is comfortable. The shadow of the gate has reached him.
    C.skyTo({ sunEl: 15 }, 12); await C.take({ from: [-103, 27, 0], to: [-102, 25.5, 0], look: [40, 0, 2], lens: 26, dur: 10, free: true, tag: 'the lock is full' });
    // 10. From the ground. There is a black sky, and there is him, with the light going off his face. Then, for the first time, he looks at something: the dark doorways. At us.
    if (C.a.lines) { C.skyTo({ sunEl: 11 }, 9); C.shot({ from: [-7.2, 0.7, 2.6], to: [-6.6, 0.65, 2.3], look: { of: lit.g, off: [0, 4.9, 0] }, lens: 40, dur: 18, dof: lit.lord, free: true, tag: 'from the ground' }); await C.wait(4); await C.say(S.empty_square, { own: true }); await C.wait(1); C.look(lit.lord, new THREE.Vector3(-114, 1.6, -31));
      await C.take({ from: [-6.2, 2.7, -3.6], to: [-5.6, 2.8, -3.2], look: lit.lord, lens: 85, dur: 6, dof: lit.lord, frame: [0.06, 0.05], free: true, tag: 'the look' }); }
  },
  end(C) { C.a.onEnd?.(C); C.music(null, 0.5); },
});

// ================================================================ the arrival: dusk, hail, and nobody
export const play_arrival = scene({
  id: 'arrival', level: 'cajamarca', len: 40, demo: { stage: 'arrive', args: { land: { x: -104, z: 0, yaw: PI / 2, y: F } } },
  setup(C) {
    C.sky({ reset: true, ...PRESETS.sierra_dusk, grade: 'cajamarca_night', sunAz: 269, sunEl: 7, sunI: 1.7, weather: 'hail', cloud: 0.7, fogFar: 1400, wind: 1.8, dust: 0.5, shafts: 0.9 }); C.silence(1); C.amb('puna_wind'); if (C.a.hide) C.hide(C.a.hide);
    const path = [[-240, 0], [-127, 0], [-40, 0], [40, 0]], mk = (kind, n, w, start, gap, o = {}) => { const g = C.crowd({ kind, positions: Array.from({ length: n }, () => ({ x: -240, z: 0 })), ground, seed: 3, ...o }); return s => g?.flow(path, 1.2, { width: w, start: start + s, gap, onEnd: 'stop' }); };
    const a = mk('horseman', 24, 3.4, 108, 3.4), b = mk('spaniard', 84, 4.5, 64, 1.7); C.col = s => { a(s); b(s); }; C.col(0);
  },
  async run(C) {
    // 1. The sun-gate against the last light. Something the size of insects comes in under it.
    C.sfx('thunder', { vol: 0.4 }); await C.take({ from: [-46, 0.75, 2], to: [-50, 0.8, 1.6], look: [-127, 13.5, 0], lens: 32, dur: 12, tag: 'sun gate' });
    // 2. One man under it, hail on iron, looking for somebody to be afraid of.
    { const h = C.hero(-112, -1.5, PI / 2); C.walk(h, -96, -1.5, { speed: 1.25 }); C.col(-24); await C.take({ from: { of: h, off: [1.1, 1.5, 2.1] }, look: h, lens: 75, dur: 6, lag: 0.12, hand: 1, dof: h, frame: [0.3, 0.1], tag: 'the man' });
    // 3. From the little fort: how large it is, and how few they are.
      C.col(52); C.mark(h, -30, -1.4, PI / 2); C.walk(h, -16, -1.4, { speed: 1.2 }); await C.take({ from: [104, 27, 9], to: [98, 31, 9], look: [-60, 0, 0], lens: 38, dur: 11, tag: 'how few' });
    // 4. He stops. The doors are all open. All of them are dark.
      C.mark(h, -24, -1.4, PI / 2); await C.take({ from: [-33, 1.25, 0.4], to: [-31.5, 1.3, 0], look: [119, 8, 4], lens: 26, dur: 9, tag: 'nobody' }); }
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the held silence. Ends with the player in the doorway and the word not yet said.
const ready = async C => { C.sky({ ...NOON, sunEl: 17 }); C.silence(0.6); C.amb('plaza'); if (C.a.hide) C.hide(C.a.hide); C.full = C.a.crowd ? [] : fillSquare(o => C.crowd(o), 1.3); C.lit = C.a.lit ? null : await litter(C, 1, 0, -PI / 2); };
export const play_silence = scene({
  id: 'silence', level: 'cajamarca', len: 46, demo: { stage: 'wait', args: { land: { x: -116.6, z: -31.2, yaw: PI / 2, y: F } } }, defaults: { book: null, bookAt: { x: -8.6, z: 5.3 } },
  async setup(C) { await ready(C); C.amb(null); if (!C.a.book) { const b = P.book({ open: true }); b.rotation.z = PI; C.prop(b, C.a.bookAt.x, C.a.bookAt.z, 0.7, F + 0.09); } },
  async run(C) {
    const A = anc(C), d = door(C, C.a.hall || 'P', 0), T = A.usnuTop || { x: 78, y: 8.5, z: -19 }, lord = C.lit?.lord || C.a.lit?.ata, K = C.a.bookAt;
    // 1. A book on a floor. Strings, under it, as if they had been there for some time. And then how much floor.
    beat(C, 'arm'); C.light({ x: K.x - 0.5, y: 1.7, z: K.z + 0.6 }, { color: '#fff2dc', intensity: 7, range: 4.5 }); await C.take({ path: [[K.x + 0.75, 0.72, K.z + 0.95], [K.x + 1.1, 1.0, K.z + 1.5], [K.x + 7, 8, K.z + 9], [K.x + 16, 27, K.z + 22]], look: [[K.x, 0.15, K.z], [K.x - 0.3, 0.15, K.z], [K.x - 4, 0, K.z - 1], [K.x - 16, 0, K.z - 6]], lens: 36, dur: 14, ease: 'heavy', free: true, tag: 'the book' });
    // 2. The gunner: a slow match, and nothing else moving. Far under his hand, the square.
    { const c = C.cast('candia', 'candia', T.x - 1.7, T.z + 3.2, -PI / 2, { y: T.y, stance: 'crouch', hold: 'torch' }); c.noGravity = true; C.emit('smoke', { x: T.x - 2.1, y: T.y + 1.1, z: T.z + 3.0 }, { rate: 2, size: 0.3 }); await C.take({ from: [T.x + 1.6, T.y + 1.35, T.z + 3.1], to: [T.x + 1.2, T.y + 1.3, T.z + 2.9], look: [-20, 2, 8], lens: 40, dur: 6.5, dof: c, free: true, frame: [0, -0.1], tag: 'the match' }); }
    // 3. The horse, behind the door. Rags in the bells.
    { C.sky({ dust: 0.05, shafts: 0.15 }); const e = door(C, 'N', 4), p = into(e, 4.2, 0), q = into(e, 3.2, 1.25); C.horse('h', p[0], p[1], e.yaw, 'black'); C.cast('groom', 'jinete', q[0], q[1], e.yaw - 1.3, { y: F, hold: null, off: null }); C.sfx('horse_snort', { vol: 0.18, rate: 0.8 });
      const f = into(e, 7.6, -1.5), t = into(e, 7.1, -1.3); await C.take({ from: [f[0], 1.5, f[1]], to: [t[0], 1.5, t[1]], look: [e.x, 1.75, e.z], lens: 40, dur: 5.5, tag: 'the horse' }); }
    // 4. All of them, and not a sound from any. One shred of straw the brooms missed.
    C.sky({ dust: 0.3, shafts: 0.35 }); C.burst('leaves', { x: -20, y: 0.6, z: 30 }, { n: 3, dir: new THREE.Vector3(-1, 0.2, 0) }); await C.take({ from: [-98, 1.1, -24], to: [-96, 1.1, -24], look: [10, 4.2, 0], lens: 60, dur: 7, tag: 'not a sound' });
    // 5. He is looking at the door.
    if (lord) { C.look(lord, new THREE.Vector3(d.x, 1.6, d.z)); await C.take({ from: [-8.4, 2.2, -3.4], to: [-7.4, 2.3, -3], look: lord, lens: 100, dur: 6, dof: lord, free: true, fill: 2, frame: [0.05, 0.05], tag: 'he looks back' }); }
    // 6. One breath.
    { C.sky({ dust: 0.06, shafts: 0.2 }); const h = C.hero(...into(d, 1.9, 0.2), d.yaw); await C.take({ from: at(h, -0.5, 1.35, 1.6), to: at(h, -0.42, 1.05, 1.61), look: h, lens: 75, dur: 7, dof: h, frame: [0.32, 0.08], tag: 'one breath' }); }
  },
  end(C) { if (C.torn) kyrie('end'); else beat(C, 'arm'); C.a.onEnd?.(C); },
});
// ================================================================ THE GUN. The choir comes in with it. Long, wide and slow: it is not exciting, it is enormous. Nobody has a line.
export const play_gun = scene({
  id: 'gun', level: 'cajamarca', len: 58, demo: { stage: 'wait', args: { land: { x: -110, z: -30, yaw: PI / 2 - 0.3, y: F } } },
  async setup(C) { C.sky({ ...NOON, sunEl: 17, dust: 0.07, shafts: 0.2, exposure: 0.92 }); C.amb(null); if (C.a.hide) C.hide(C.a.hide); C.full = C.a.crowd ? [] : fillSquare(o => C.crowd(o), 1.3); C.lit = C.a.lit ? null : await litter(C, 1, 0, -PI / 2); beat(C, 'arm'); C.duo({ keep: ['red', 'gold'], amount: 1, dur: 0.3 }); },
  async run(C) {
    const A = anc(C), T = A.usnuTop || { x: 78, y: 8.5, z: -19 }, gun = C.a.gun || { x: T.x - 3, y: T.y + 1, z: T.z }, puff = (x, z, y = 0.4, n = 6, size = 2.5) => C.burst('dust', { x, y, z }, { n, size });
    // 1. Behind the gunner, and the whole square under him, and the sun in the far gate. The last bar of the strings. Then.
    { const c = C.cast('candia', 'candia', gun.x + 1.4, gun.z + 1.9, -PI / 2, { y: T.y, hold: 'torch' }); c.noGravity = true; } C.shot({ from: [T.x + 15, T.y + 6.2, T.z + 9], to: [T.x + 12, T.y + 11.5, T.z + 7.6], look: [-26, 0, 7], lens: 30, dur: 10.5, ease: 'heavy', free: true, tag: 'the gun' }); kyrie('ready', 2); await C.wait(2);
    beat(C, 'strike'); C.sfx('falconet', { vol: 1 }); C.light(gun, { color: '#ffb25a', intensity: 120, range: 34, life: 0.18 }); for (let i = 0; i < 6; i++) C.burst('smoke', { x: gun.x - 3 - i * 2.2, y: gun.y + 0.2, z: gun.z + i * 0.5 }, { n: 3, size: 1.3, color: '#a8a39a' }); G.fx.flash?.(gun, { size: 5, gain: 5, life: 0.2, color: '#ffe2b0' }); G.pipeline.flash('#ffffff', 0.18); C.shake(0.35);
    // every door at once: sixty horse, which is all there were
    const out = (e, s, v, start) => [[into(e, 9), into(e, -12), [lerp(e.x, 1, 0.45), e.z * 0.55], [lerp(e.x, 1, 0.62) + s * 20, s * 13], [lerp(e.x, 1, 0.4) + s * 40, s * 30]], v, { width: 3.2, gap: 3.4, start, onEnd: 'loop' }], north = [];
    C.go(async () => { await C.wait(1.1); for (const t of ['N', 'S']) for (let i = 0; i < 10; i++) { const e = door(C, t, i), s = t === 'N' ? -1 : 1, g = C.crowd({ kind: 'horseman', positions: Array.from({ length: 3 }, () => ({ x: into(e, 9)[0], z: into(e, 9)[1] })), ground, seed: i + (s > 0 ? 10 : 0) }); g?.flow(...out(e, s, 7.2, 5)); if (s < 0) north.push([g, e]); }
      await C.wait(0.9);   /* the choir has its full voice two seconds in: that is when the whole square breaks */ C.full.forEach((g, i) => g?.scatterFrom?.(i % 2 ? -30 : 20, i % 2 ? 60 : -60, { speed: 2.9, exits: [{ x: 121, z: 17, r: 4 }, { x: 104, z: -46, r: 2 }], vanish: false, panic: 0.6 })); });
    await C.wait(8.5);
    // 2. The long wall, and out of every dark door in it, a horse. Most of these people have never seen one.
    { const e = door(C, 'N', 2), f = into(e, -17, 9), t = into(e, -19, 6), m = door(C, 'N', 6); for (let i = 1; i < 10; i++) { const q = into(door(C, 'N', i), -3); puff(q[0], q[1], 0.4, 2, 1.6); } north.forEach(([g, e], i) => g?.flow(...out(e, -1, 5.2, 7 + (i % 3) * 1.1))); C.sfx('horse_gallop', { vol: 0.4 }); await C.take({ from: [f[0], 1.5, f[1]], to: [t[0], 2.4, t[1]], look: [m.x, 3.4, m.z + 9], lens: 30, dur: 8, tag: 'every door' }); }
    // 3. From where the Mass is addressed. It moves like water somebody has put his hand in.
    await C.take({ from: [18, 96, 10], to: [8, 74, 4], look: [14, 0, 6], lookTo: [3, 0, 1], lens: 32, dur: 12, ease: 'linear', free: true, roll: 12, rollTo: 24, tag: 'from above' });
    // 4. And he sits over it and does not move. The litter sways a little. That is the men under it.
    { const L = C.lit, l = L?.lord || C.a.lit?.ata; if (L) C.tick((dt, t) => { L.g.rotation.z = 0.028 * Math.sin(t * 1.5) + 0.014 * Math.sin(t * 2.7); }); for (let i = 0; i < 5; i++) puff(-4 + i * 3, 6 - i * 2.6, 0.5, 5, 3); await C.take({ from: [-15, 0.9, 8.5], to: [-12.5, 0.95, 7], look: l ? { of: l, off: [0, 0.75, 0] } : [1, 4.4, 0], lens: 55, dur: 11, fill: 0.01, free: true, tag: 'he does not move' }); }
    // 5. Into the sun. All that white floor, and everyone on it running toward a door for two men.
    for (let i = 0; i < 8; i++) puff(-50 + i * 13, -22 + (i * 17 % 44), 0.5, 7, 4); C.sky({ dust: 0.34, shafts: 0.5 }); await C.take({ from: [72, 6.5, 24], to: [63, 4.2, 20], look: [-127, 15, 0], lens: 36, dur: 11, free: true, tag: 'into the sun' });
    // 6. One man comes out of one door. A single voice.
    { const d = door(C, C.a.hall || 'P', 0), p = into(d, 1.5, 0), q = into(d, -16, 0), h = C.hero(p[0], p[1], d.yaw, { hold: 'sword', off: 'adarga' }); C.look(h, new THREE.Vector3(1, 4, 0)); C.light(h, { color: '#ffe6c8', intensity: 5, range: 7, dy: 2.3 }); beat(C, 'christe'); C.go(async () => { await C.wait(1.6); await C.walk(h, q[0], q[1], { speed: 3.4 }); }); C.shot({ from: at(h, 1.6, 9.5, 1.3), to: at(h, 1.1, 8.2, 1.35), look: h, lens: 60, dur: 5.2, lag: 0.12, dof: h, frame: [-0.12, 0.1], free: true, tag: 'one man' }); await C.wait(5.2); }
  },
  end(C) { if (C.torn) kyrie('end'); else for (const b of ['arm', 'strike', 'christe']) beat(C, b); C.a.onEnd?.(C); },
});
// ================================================================ THE LITTER. The Kyrie comes back as it goes over. Then there is a good deal of room round one man.
export const play_fall = scene({
  id: 'fall', level: 'cajamarca', len: 43, demo: { stage: 'wait', args: { land: { x: -2.4, z: 6.7, yaw: PI, y: F } } },
  async setup(C) { C.sky({ ...NOON, sunEl: 15, dust: 0.3, shafts: 0.4, exposure: 1, ambI: 1.35 }); C.amb(null); C.duo({ keep: ['red', 'gold'], amount: 1, dur: 0 }); if (C.a.hide) C.hide(C.a.hide); C.full = C.a.crowd ? [] : fillSquare(o => C.crowd(o), 1); C.full.forEach((g, i) => i !== 3 && g?.setAnim?.('panic')); C.lit = await litter(C, 1, 0, -PI / 2); C.lit.g.rotation.order = 'YXZ'; C.tilt = -0.1; C.tick((dt, t) => { C.lit.g.rotation.z = C.tilt + (C.down ? 0 : 0.03 * Math.sin(t * 1.9)); }); C.air('feathers', { amount: 0.4 }); },
  async run(C) {
    const { lit } = C, l = lit.lord, lerpTilt = (a, b, sec, e = x => x * x) => { const t0 = C.t; C.tick(() => { const k = clamp((C.t - t0) / sec); C.tilt = lerp(a, b, e(k)); return k < 1; }); };
    // 1. From under it. He has one hand on the rail, and he is not looking down.
    lerpTilt(-0.1, -0.3, 6); await C.take({ from: [-7.5, 0.55, 7.2], to: [-6.8, 0.5, 6.6], look: { of: l, off: [0, 0.5, 0] }, lens: 46, dur: 6.5, fill: 0.01, free: true, tag: 'under it' });
    // 2. Over. It takes a long time: there is a great deal of gold in it, and they are still trying to hold it up.
    beat(C, 'fall'); C.slow(0.6); C.shot({ from: [-27, 12, 23], to: [-22, 9.5, 19], look: [0, 2.6, 1.2], lens: 42, dur: 9, free: true, tag: 'over' }); await C.wait(0.8); lerpTilt(C.tilt, -0.98, 2.3); await C.wait(2.2); C.down = true; lit.bear?.scatterFrom?.(0, -2, { speed: 2.4, vanish: false }); for (const g of C.full) g?.scatterFrom?.(0, 3, { speed: 3, radius: 60, vanish: false }); C.burst('dust', { x: -1, y: 0.4, z: 4 }, { n: 16, size: 3 }); C.burst('feathers', { x: -1, y: 2.5, z: 4 }, { n: 30 }); C.sfx('stone_hit', { vol: 0.5, rate: 0.6 }); C.shake(0.25);
    l.anchor = null; C.mark(l, -1.8, 5.2, -PI / 2 - 0.25, F); l.anim?.stop?.(0.1); l.anim?.setStance?.('sit', { seat: 0.1 }); await C.wait(5.2); C.slow(1);
    // 3. Feathers. He has sat up. He has arranged himself. There is nobody within ten metres of him, and it is the first time in his life that he has touched the ground.
    await C.take({ from: [-8.6, 0.42, 6.9], to: [-7.2, 0.45, 6.5], look: { of: l, off: [0, 0.72, 0] }, lens: 58, dur: 12, ease: 'linear', fill: 0.7, fillColor: '#ffe2b0', free: true, dof: l, range: 1.6, frame: [0.12, -0.05], tag: 'the ground' });
    // 4. Up, and up. One red point in a white place.
    await C.take({ from: [-2.6, 17, 11], to: [-2.2, 62, 15], look: [-1.8, 0, 5], lookTo: [-1.2, 0, 4], lens: 35, dur: 14, ease: 'heavy', free: true, roll: -8, rollTo: 10, tag: 'one point' });
  },
  end(C) { if (C.torn) kyrie('end'); else beat(C, 'fall'); C.a.onEnd?.(C); },
});
// ================================================================ red dusk. Supper.
export const play_table = scene({
  id: 'table', level: 'cajamarca', len: 46, demo: { stage: 'dusk', args: { black: true } }, defaults: { table: { x: -128, z: -54 } },
  async setup(C) { C.sky({ reset: true, ...PRESETS.cajamarca_dusk, sunAz: 264, sunEl: 5 }); C.silence(1); C.amb('puna_wind'); if (C.a.hide) C.hide(C.a.hide); const d = door(C, 'P', 0); C.hide(['ata_c', 'page', 'guard0']); C.ata = await C.sapa('ata', 'atahualpa_captive', d.x + 7, d.z + 1.2, -PI / 2, { y: F }); C.h = C.hero(d.x + 7.4, d.z - 1.1, -PI / 2); },
  async run(C) {
    const d = door(C, 'P', 0), t = C.a.table, a = C.ata, h = C.h;
    // 1. What the brooms cleaned this morning.
    C.sfx('trumpet', { vol: 0.25, rate: 0.85 }); await C.take({ from: [26, 0.55, 7], to: [22, 0.6, 6], look: [-127, 12, 0], lens: 36, dur: 11, tag: 'the floor' });
    // 2. Two men and a door. One of them is holding his hand shut.
    C.walk(a, d.x - 3, d.z + 0.5, { speed: 0.8 }); C.go(() => C.walk(h, d.x + 2.4, d.z - 1, { speed: 0.8 })); C.shot({ from: [d.x + 17, 1.3, d.z - 1], to: [d.x + 15.6, 1.35, d.z - 0.8], look: [d.x, 2.1, d.z + 0.3], lens: 50, dur: 15, tag: 'two men' }); await C.wait(4.5); await C.say(S.table, { hold: 1.5 }); await C.wait(1.5);
    // 3. The table. It has been laid since yesterday. Nobody is in the picture.
    C.skyTo({ sunEl: 1.5, sunI: 0.5 }, 12); C.shot({ from: [t.x + 4.9, 1.38, t.z - 1.8], to: [t.x + 3.7, 1.3, t.z - 1.4], look: [t.x, 0.95, t.z], lens: 42, dur: 15, ease: 'settle', tag: 'the table' }); await C.wait(11); await C.black(1, 3); await C.wait(1);
  },
  end(C) { C.a.onEnd?.(C); },
});
