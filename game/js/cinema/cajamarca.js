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
import { createPlazaCrowd } from '../game/plaza_sim.js';
const S = SCRIPT.cajamarca, PI = Math.PI, F = 0.12, ground = () => F;
const anc = C => C.a.A || G.caj?.A || {}, door = (C, t, i) => (anc(C)[t + '.door'] || [])[i] || { x: -114, y: F, z: -31.2, yaw: PI / 2 }, into = (d, k, side = 0) => [d.x - Math.sin(d.yaw) * k + Math.cos(d.yaw) * side, d.z - Math.cos(d.yaw) * k - Math.sin(d.yaw) * side];
/** the two colours that live at noon: the same as grade cajamarca_noon keeps */
export const KEEP = [[0.985, 0.045, 0.66], [0.112, 0.05, 0.86]];
/** the square, its people and the litter: the level's own (C.a.sq, levels/cajamarca_crowd.js makeSquare), or one built for this scene alone. {g, ata, lord, crowd} */
async function square(C) {
  if (C.a.sq) return C.a.sq; const g = I.litter({ grand: true }); C.prop(g, 1, 0, -PI / 2, F); g.rotation.order = 'YXZ'; const lord = await C.sapa('lord', 'atahualpa_litter', 1, 0, -PI / 2, { y: F, stance: 'sit', anchor: g.userData.seat }), crowd = createPlazaCrowd({ litter: g }); C.made.push(() => crowd.dispose()); return { g, lit: g, ata: lord, lord, crowd };
}
/** cut to a moment after the gun without a stopped frame: the crowd is carried there a little at a time under the picture that is on the screen now */
const carry = (C, Q, sec, from, slice = 24) => { const step = Q.crowd.rewind(sec, from); return C.until(() => !step(slice), 20); };
/** THE KYRIE. Heard here and nowhere else in the game. beat: arm (strings, in the held silence) ready (seconds to the gun: their last bar) strike (choir, on the gun) christe (soprano, he breaks for the litter) fall (the litter goes over) end (silence).
 *  Guarded: nothing happens while the audio has no kyrie. Levels use it too: kyrie('end') on the hand. */
export const kyrie = (beat, o) => { const K = G.audio?.kyrie || G.kyrie; try { return K?.[beat]?.(o); } catch (e) { console.warn('kyrie', beat, e.message); } };
/** each beat once per scene, and in order: a skipped scene leaves the Mass exactly where a watched one does */
const beat = (C, b) => { C.mass ||= new Set(); if (!C.mass.has(b)) { C.mass.add(b); kyrie(b); } };
const NOON = { reset: true, ...PRESETS.cajamarca_noon, sunAz: 265, sunEl: 22, dust: 0.3, dustH: 26 };
// ================================================================ the procession. He is kept from us as long as it can be borne: brooms, a door, an order of march, a back against the sun.
// The column is the simulation's own (game/plaza_sim.js): it takes seven minutes to come in, and these are its best ninety seconds. crowd.walk(u) cuts to the moment its head has walked u metres (150 the gate, 190 the axis, 268 the circle).
export const play_procession = scene({
  id: 'procession', level: 'cajamarca', len: 96, demo: { stage: 'wait', args: { land: { x: -116.6, z: -31.2, yaw: PI / 2, y: F } } }, defaults: { lines: true },
  async setup(C) { C.sky(NOON); C.silence(0.5); C.amb('plaza'); if (C.a.hide) C.hide(C.a.hide); C.Q = await square(C); C.Q.crowd.walk(138); },
  async run(C) {
    const { crowd, g, ata } = C.Q, d = door(C, 'P', 0), rides = off => ({ of: g, off });
    // 1. Nothing. A mile of white floor, and at the far end of it something is sweeping.
    crowd.walk(136); C.shot({ from: [-60, 1.5, 5], to: [-54, 1.6, 5.4], look: [119, 8.2, 17], lens: 85, dur: 12, tag: 'far gate' }); await C.wait(3.5); C.music('procession', 7); C.sfx('pututu', { vol: 0.45 }); await C.wait(6);
    // 2. Brooms. What a floor sees.
    crowd.walk(165.5); await C.take({ from: [88, 0.34, -2.5], to: [87.2, 0.4, -2.1], look: [104, 1.25, 11.5], lens: 75, dur: 6, dof: [98.5, 0.8, 11], range: 6, clear: 0.2, tag: 'brooms' });
    // 3. Behind them, outside: a door for giants, and the sun standing in the other one.
    crowd.walk(213); await C.take({ from: [163, 1.7, 23.6], to: [152, 1.62, 22.6], look: [60, 13, 12], lens: 30, dur: 8.5, tag: 'giant door' });
    // 4. From God's side: the order of march, drawn on the ground.
    crowd.walk(292); await C.take({ from: [62, 44, 5], to: [32, 54, 2], look: [61.9, 0, 5], lookTo: [31.9, 0, 2], lens: 40, dur: 8, free: true, roll: 52, rollTo: 62, tag: 'above' });
    // 5. From the dark, where the other men are.
    { const h = C.hero(...into(d, 2.4, -0.7), d.yaw); for (const [i, c, k, s] of [[0, 'rodelero', 3.1, 1.5], [1, 'piquero', 4.2, -2.3]]) C.cast('in' + i, c, ...into(d, k, s), d.yaw, { y: F });
      crowd.walk(338); C.sky({ dust: 0.04, shafts: 0.1 }); const c0 = into(d, 7.4, 0.5), c1 = into(d, 6, 0.3); await C.take({ from: [c0[0], 1.15, c0[1]], to: [c1[0], 1.2, c1[1]], look: [d.x + 60, 5.5, d.z + 20], lens: 30, dur: 6, tag: 'from the dark' });
      await C.take({ from: at(h, 0.95, 1.5, 1.5), to: at(h, 0.8, 1.35, 1.52), look: h, lens: 70, dur: 4.5, dof: h, frame: [-0.34, 0.12], tag: 'pizarro' }); C.sky({ dust: 0.3, shafts: 0.35 }); }
    // 6. HIM, from behind and below: a sun carried into the sun. No face.
    crowd.walk(196, 0, 1.1); crowd.only('front'); await C.take({ from: rides([1.6, 2.55, -17]), to: rides([-0.4, 2.35, -12.5]), look: rides([0, 4.0, 0]), lens: 40, dur: 9, free: true, tag: 'the back' });
    // 7. Gold, carried on men, coming out of a door made for something larger.
    crowd.only(null); crowd.walk(137, 0, 1.1); await C.take({ from: [4, 2.3, 7.5], to: [8, 2.5, 7.5], look: rides([0, 4.6, 0]), lens: 135, dur: 9.5, hand: 0.5, dof: g, range: 16, tag: 'long lens' });
    // 8. He stops. They all stop. The song is taken away.
    crowd.walk(262.5, 0, 1.1); crowd.only('front'); C.shot({ from: [32, 5.6, 0.6], to: [23, 5.0, 0.4], look: [-127, 13, 0], lens: 32, dur: 12, ease: 'settle', free: true, tag: 'the stop' });
    await C.wait(5); C.sfx('drum', { vol: 0.9 }); C.silence(0.5); crowd.hush(); await C.wait(5.5);
    // 9. Nobody breathes. Held far longer than is comfortable. The shadow of the gate has reached him.
    crowd.stand(); C.skyTo({ sunEl: 15, ambI: 1.35 }, 12); await C.take({ from: [-103, 27, 0], to: [-102, 25.5, 0], look: [40, 0, 2], lens: 26, dur: 9, free: true, tag: 'the lock is full' });
    // 10. From the ground. There is a black sky, and there is him, with the light going off his face. Then, for the first time, he looks at something: the dark doorways. At us.
    if (C.a.lines) {
      // The gate shades the whole court. Let reflected light from the paving
      // rake across the front rank, just below the poles.
      C.light({ x: -6.7, y: 1.15, z: 2.4 }, { color: '#ecefff', intensity: 10, range: 7.2 });
      C.skyTo({ sunEl: 11, ambI: 1.5 }, 9);
      C.shot({ from: [-12.6, 1.05, 3.2], to: [-11.6, .98, 2.8], look: rides([0, 3.84, 0]), lens: 32, dur: 18, dof: ata, free: true, tag: 'from the ground' }); await C.wait(3); await C.say(S.empty_square, { own: true }); await C.wait(0.6); C.look(ata, new THREE.Vector3(-114, 1.6, -31));
      await C.take({ from: [-6.2, 2.7, -3.6], to: [-5.6, 2.8, -3.2], look: ata, lens: 85, dur: 6, dof: ata, frame: [0.06, 0.05], free: true, tag: 'the look' }); }
  },
  end(C) { (C.Q || C.a.sq)?.crowd.stand(); C.a.onEnd?.(C); C.music(null, 0.5); },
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
const ready = async C => { C.sky({ ...NOON, sunEl: 17 }); C.silence(0.6); C.amb('plaza'); if (C.a.hide) C.hide(C.a.hide); C.Q = await square(C); if (C.Q.crowd.sim.phase !== 'still') C.Q.crowd.stand(); };
export const play_silence = scene({
  id: 'silence', level: 'cajamarca', len: 46, demo: { stage: 'wait', args: { land: { x: -116.6, z: -31.2, yaw: PI / 2, y: F } } }, defaults: { book: null, bookAt: { x: -8.6, z: 5.3 } },
  async setup(C) { await ready(C); C.amb(null); if (!C.a.book) { const b = P.book({ open: true }); b.rotation.z = PI; C.prop(b, C.a.bookAt.x, C.a.bookAt.z, 0.7, F + 0.09); } },
  async run(C) {
    const A = anc(C), d = door(C, C.a.hall || 'P', 0), T = A.usnuTop || { x: 78, y: 8.5, z: -19 }, lord = C.Q.ata, K = C.a.bookAt;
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
  async setup(C) { C.sky({ ...NOON, sunEl: 17, dust: 0.07, shafts: 0.2, exposure: 0.92 }); C.amb(null); if (C.a.hide) C.hide(C.a.hide); C.Q = await square(C); C.Q.crowd.stand(); beat(C, 'arm'); C.duo({ keep: KEEP, amount: 1, dur: 0.3 }); },
  async run(C) {
    const A = anc(C), T = A.usnuTop || { x: 78, y: 8.5, z: -19 }, gun = C.a.gun || { x: T.x - 3, y: T.y + 1, z: T.z }, { crowd, g, ata } = C.Q, puff = (x, z, y = 0.4, n = 6, size = 2.5) => C.burst('dust', { x, y, z }, { n, size });
    // 1. Behind the gunner, and the whole square under him, and the sun in the far gate. The last bar of the strings. Then.
    { const c = C.cast('candia', 'candia', gun.x + 1.4, gun.z + 1.9, -PI / 2, { y: T.y, hold: 'torch' }); c.noGravity = true; } C.shot({ from: [T.x + 15, T.y + 6.2, T.z + 9], to: [T.x + 12, T.y + 11.5, T.z + 7.6], look: [-26, 0, 7], lens: 30, dur: 10.5, ease: 'heavy', free: true, tag: 'the gun' }); kyrie('ready', 2); await C.wait(2);
    beat(C, 'strike'); crowd.signal(gun); C.sfx('falconet', { vol: 1 }); C.light(gun, { color: '#ffb25a', intensity: 120, range: 34, life: 0.18 }); for (let i = 0; i < 6; i++) C.burst('smoke', { x: gun.x - 3 - i * 2.2, y: gun.y + 0.2, z: gun.z + i * 0.5 }, { n: 3, size: 1.3, color: '#a8a39a' }); G.fx.flash?.(gun, { size: 5, gain: 5, life: 0.2, color: '#ffe2b0' }); G.pipeline.flash('#ffffff', 0.18); C.shake(0.35);
    await C.wait(8.5);
    // 2. The same second, from the floor: the long wall, and out of every dark door in it, a horse. Most of these people have never seen one.
    { const e = door(C, 'N', 3), f = into(e, -21, 7.5), t = into(e, -19, 6), m = door(C, 'N', 7); crowd.panic(0.9); for (let i = 1; i < 10; i++) { const q = into(door(C, 'N', i), -3); puff(q[0], q[1], 0.4, 2, 1.6); } C.sfx('horse_gallop', { vol: 0.4 }); await C.take({ from: [f[0], 1.5, f[1]], to: [t[0], 2.2, t[1]], look: [m.x, 2.9, m.z + 9], lens: 30, dur: 7.5, tag: 'every door' }); }
    // 3. From where the Mass is addressed. It moves like water somebody has put his hand in.
    crowd.haze(0.5); C.sky({ sunEl: 30, dust: 0.02, shafts: 0 }); await C.take({ from: [18, 92, 10], to: [8, 66, 4], look: [14, 0, 6], lookTo: [3, 0, 1], lens: 32, dur: 12, ease: 'linear', free: true, roll: 12, rollTo: 24, tag: 'from above' });
    // 4. And he sits over it and does not move. The litter sways. That is the men under it.
    C.tick((dt, t) => { crowd.lean = 0.03 * Math.sin(t * 1.5) + 0.015 * Math.sin(t * 2.7); }); C.sky({ sunEl: 34, dust: 0.1, shafts: 0.2 }); C.go(async () => { await C.wait(3); crowd.strike(4); await C.wait(3.4); crowd.strike(5); });
    await C.take({ from: [-15, 0.9, 8.5], to: [-12.5, 0.95, 7], look: { of: ata, off: [0, 0.75, 0] }, lens: 55, dur: 11, fill: 0.01, free: true, tag: 'he does not move' });
    // 5. Into the sun. All that white floor, and everyone on it running toward a door for two men.
    for (let i = 0; i < 4; i++) puff(-60 + i * 22, -30 + (i * 23 % 60), 0.3, 2, 3); crowd.haze(0.3); C.sky({ sunEl: 14, dust: 0.1, shafts: 0.3 }); await C.take({ from: [72, 6.5, 24], to: [63, 4.2, 20], look: [-127, 15, 0], lens: 36, dur: 9, free: true, tag: 'into the sun' });
    // 6. One man comes out of one door. A single voice.
    { const d = door(C, C.a.hall || 'P', 0), p = into(d, 1.5, 0), q = into(d, -16, 0), h = C.hero(p[0], p[1], d.yaw, { hold: 'sword', off: 'adarga' }); C.look(h, new THREE.Vector3(1, 4, 0)); C.light(h, { color: '#ffe6c8', intensity: 5, range: 7, dy: 2.3 }); beat(C, 'christe'); C.go(() => carry(C, C.Q, 5, gun)); C.go(async () => { await C.wait(1.6); await C.walk(h, q[0], q[1], { speed: 3.4 }); }); C.shot({ from: at(h, 1.6, 9.5, 1.3), to: at(h, 1.1, 8.2, 1.35), look: h, lens: 60, dur: 5.2, lag: 0.12, dof: h, frame: [-0.12, 0.1], free: true, tag: 'one man' }); await C.wait(5.2); }
  },
  end(C) { if (C.torn) kyrie('end'); else { for (const b of ['arm', 'strike', 'christe']) beat(C, b); const q = C.Q || C.a.sq; if (q && (q.crowd.sim.phase !== 'signal' || q.crowd.t > 20 || q.crowd.t < 4)) q.crowd.panic(10); if (q) q.crowd.lean = 0; } (C.Q || C.a.sq)?.crowd.haze(0.7); C.a.onEnd?.(C); },
});
// ================================================================ THE LITTER. The Kyrie comes back as it goes over. Then there is a good deal of room round one man.
export const play_fall = scene({
  id: 'fall', level: 'cajamarca', len: 43, demo: { stage: 'wait', args: { land: { x: -2.4, z: 6.7, yaw: PI, y: F } } },
  async setup(C) { C.sky({ ...NOON, sunEl: 33, dust: 0.1, shafts: 0.25, exposure: 0.95, ambI: 1.25 }); C.amb(null); C.duo({ keep: KEEP, amount: 1, dur: 0 }); if (C.a.hide) C.hide(C.a.hide); const own = !C.a.sq; C.Q = await square(C); if (own) C.Q.crowd.panic(24); C.Q.crowd.haze(0.35); C.tilt = C.Q.crowd.lean || -0.1; C.tick((dt, t) => { if (!C.down) C.Q.crowd.lean = C.tilt + 0.03 * Math.sin(t * 1.9); }); C.air('feathers', { amount: 0.4 }); },
  async run(C) {
    const { crowd, ata: l } = C.Q, lerpTilt = (a, b, sec, e = x => x * x) => { const t0 = C.t; C.tick(() => { const k = clamp((C.t - t0) / sec); C.tilt = lerp(a, b, e(k)); return k < 1; }); };
    // 1. From under it. He has one hand on the rail, and he is not looking down. The men give way, and there are others.
    lerpTilt(C.tilt, -0.34, 6); C.go(async () => { await C.wait(1.2); crowd.strike(4, 1); await C.wait(2); crowd.strike(5, 1); await C.wait(1.6); crowd.strike(8, 1); }); crowd.clear(-6.4, 6.3, 3.4); await C.take({ from: [-7.5, 0.55, 7.2], to: [-6.8, 0.5, 6.6], look: { of: l, off: [0, 0.5, 0] }, lens: 46, dur: 6.5, fill: 0.01, free: true, tag: 'under it' });
    // 2. Over. It takes a long time: there is a great deal of gold in it, and they are still trying to hold it up.
    beat(C, 'fall'); crowd.clear(); C.slow(0.6); C.shot({ from: [-25, 10.5, 21], to: [-20, 8, 17], look: [0, 2.6, 1.2], lens: 42, dur: 9, free: true, tag: 'over' }); await C.wait(0.8); C.down = true; crowd.recoil(); await C.wait(2.2); C.burst('dust', { x: -1, y: 0.4, z: 4 }, { n: 7, size: 2.2 }); C.burst('feathers', { x: -1, y: 2.5, z: 4 }, { n: 30 }); C.sfx('stone_hit', { vol: 0.5, rate: 0.6 }); C.shake(0.25);
    l.anchor = null; C.mark(l, -1.8, 5.2, -PI / 2 - 0.25, F); l.anim?.stop?.(0.1); l.anim?.setStance?.('sit', { seat: 0.1 }); await C.wait(5.2); C.slow(1);
    // 3. Feathers. He has sat up. He has arranged himself. There is nobody within ten metres of him, and it is the first time in his life that he has touched the ground.
    crowd.clear(-1.8, 5.2, 9); await C.take({ from: [-8.6, 0.42, 6.9], to: [-7.2, 0.45, 6.5], look: { of: l, off: [0, 0.72, 0] }, lens: 58, dur: 12, ease: 'linear', fill: 0.7, fillColor: '#ffe2b0', free: true, dof: l, range: 1.6, frame: [0.12, -0.05], tag: 'the ground' });
    // 4. Up, and up. One red point in a white place.
    await C.take({ from: [-2.6, 17, 11], to: [-2.2, 62, 15], look: [-1.8, 0, 5], lookTo: [-1.2, 0, 4], lens: 35, dur: 14, ease: 'heavy', free: true, roll: -8, rollTo: 10, tag: 'one point' });
  },
  end(C) { if (C.torn) kyrie('end'); else beat(C, 'fall'); (C.Q || C.a.sq)?.crowd.clear(-1.8, 5.2, 7); if (!C.torn) (C.Q || C.a.sq)?.crowd.fallen(); C.a.onEnd?.(C); },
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
