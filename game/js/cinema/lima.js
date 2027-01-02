// IX. THE CITY OF THE KINGS on film. White lime, grey-blue air, one red. The house is a single line and so is the camera: everything that matters happens on x = 0.
//   play_house     first stage ('oranges'), after the chapter card                 an empty square, a white door, oranges (opening)
//   play_crossing  stage noon, on S.square_cry                                    they walk across it; somebody opens the door (centrepiece). Lands with the sala doors standing open
//   play_visitor   stage floor, between S.reveal_voice and S.reveal_name          bare feet on tile, a small load, and then his eyes. NEVER earlier: this is the answer to who the Voice is
//   play_open      stage floor, after the last stroke and the kiss                the door nobody shut (closing, ends black; S.last_word and the title belong to the level, after it)
// The last stroke is the player's. Nothing here draws it or shows it finished before he has.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { scene, at } from '../game/cinema.js';
import { A, F1, F2, LINE, W } from '../levels/lima_world.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), doors = k => { W.doors.salaL?.set(k); W.doors.salaR?.set(k); };
const BASE = { reset: true, preset: 'lima' }, NOON = { ...BASE, time: 12.1, sunAz: 179, sunEl: 31, cloud: 0.5, sunI: 1.2 }, IN = { indoor: 0.55, ambSky: '#f3e6d2', ambGround: '#e2c6a0', exposure: 1.1 };
// ================================================================ the house
export const play_house = scene({
  id: 'house', level: 'lima', len: 40, demo: { stage: 'none', player: { cast: 'pizarro_1541', x: 31.9, y: 1.32, z: 13.2, yaw: -2.2 } },
  setup(C) {
    C.sky({ ...BASE, time: 15.6, sunAz: 222, sunEl: 34, cloud: 0.35 }); C.silence(1); C.amb('court'); doors(1); const p = G.player; if (p) C.hide(p);
    C.woman = C.cast('woman', 'commoner_f', -3.2, 58, 0.3, { hold: null, off: null }); C.rada = C.cast('cloak', 'rada', -31, 92, 2.2, { hold: null, off: null, mood: 'closed' });
    C.old = C.cast('old', 'pizarro_1541', 31.6, 12.6, -2.1, { hold: null, off: null, mood: 'neutral' });
  },
  async run(C) {
    // 1. The square. Nine years old and mostly empty. At the far side of it, a door.
    C.go(() => C.walk(C.woman, 9, 62, { speed: 0.8 })); await C.take({ from: [2.6, 1.0, 168], to: [2.0, 1.15, 156], look: [0, 5.2, 40], lens: 52, dur: 10, tag: 'the square' });
    // 2. Through it. The same line goes on: court, stair, hall, and a small dark doorway at the end.
    await C.take({ path: [[0, 1.5, 62], [0, 1.6, 44], [0, 2.1, 27], [0, 5.4, 15]], look: [[0, 3.4, 20], [0, 4.2, 5], [0, 6.2, -6], [0, 7.2, -20]], lens: 30, dur: 12, ease: 'inout', free: true, tag: 'the line' });
    // 3. A man with one cloak, standing where he can see all that.
    C.look(C.rada, V(0, 4, 40)); await C.take({ from: at(C.rada, 0.9, 1.9, 1.5), to: at(C.rada, 0.75, 1.7, 1.52), look: C.rada, lens: 75, dur: 5, dof: C.rada, frame: [-0.28, 0.08], tag: 'one cloak' });
    // 4. Water, leaves, and an old man's white shoes.
    C.music('lima_morning', 5); await C.take({ from: [29, 0.62, -3], to: [29, 0.7, 2], look: [30.6, 1.7, 13], lens: 40, dur: 7, free: true, tag: 'water' });
    C.old.play?.('beckon'); await C.take({ from: [28.4, 1.5, 9.2], to: [28.8, 1.55, 9.5], look: C.old, lens: 65, dur: 6, dof: C.old, frame: [0.2, 0.05], free: true, tag: 'the old man' });
  },
  end(C) { doors(1); C.a.onEnd?.(C); },
});
// ================================================================ they walk across it
export const play_crossing = scene({
  id: 'crossing', level: 'lima', len: 54, demo: { stage: 'none', player: { cast: 'pizarro_1541', x: 0, y: F1, z: -11, yaw: 0 } }, defaults: { lands: 1 },
  setup(C) {
    C.sky(NOON); C.silence(0.4); C.amb('court'); doors(1); const p = G.player; if (p) C.hide(p); C.h = C.cast('hero', 'pizarro_1541', 0.6, -12.6, 0, { y: F1, hold: null, off: null, mood: 'neutral' });
    C.men = Array.from({ length: 13 }, (_, i) => { const a = C.cast('chile' + i, i === 0 ? 'rada' : ['rodelero', 'piquero', 'ballestero', 'jinete', 'settler', 'sailor'][i % 6], ((i * 37) % 13 - 6) * 1.15 * (i ? 1 : 0), 178 + (i ? 1.4 + (i % 5) * 1.15 : 0), PI, { human: i ? { seed: i * 3 + 1, hat: null } : undefined, mood: 'stern' }); return a; });
    C.folk = [[-69, 96, 1.57], [-68, 112, 1.5], [78, 126, -1.57], [-68.5, 138, 1.6], [77, 88, -1.5]].map(([x, z, w], i) => C.cast('folk' + i, ['commoner_f', 'settler', 'sailor', 'commoner_m', 'friar'][i], x, z, w, { hold: null, off: null })); C.folk.forEach(a => C.look(a, C.men[0]));
    C.chaves = C.cast('chaves', 'jinete', -0.5, -4.1, 0, { y: F1, hold: null, off: null, human: { hat: null, seed: 5 }, mood: 'fear' }); C.chaves.noGravity = true;
    C.adv = (z, v) => { for (const [i, a] of C.men.entries()) { a.stop?.(); const x = a.pos.x, zz = z + (i ? 1.4 + (i % 5) * 1.15 : 0); C.mark(a, x, zz, PI); a.moveTo(x * 0.8, zz - 60, { speed: v, stop: 0.2, timeout: 60 }).catch?.(() => {}); } };
  },
  async run(C) {
    // 1. A table laid for twenty. Flies. Somebody has gone quiet.
    await C.take({ from: [6.4, F1 + 1.25, -7.6], to: [5.8, F1 + 1.3, -7.2], look: [3.4, F1 + 0.85, -12], lens: 42, dur: 6, free: true, tag: 'the table' });
    // 2. What the window has in it: nothing, and, at the far edge of nothing, some men.
    C.adv(176, 1.7); C.shot({ from: [0, F1 + 1.6, -8.5], to: [0, F1 + 1.62, -6.5], look: [0, F1 - 0.4, 60], lens: 50, dur: 9, free: true, tag: 'through the door' }); await C.wait(9);
    // 3. Three hundred paces, in no hurry. Everyone has come out to see.
    C.adv(140, 1.8); await C.take({ from: [-63, 1.55, 104], to: [-62, 1.55, 101], look: { of: C.men[0], off: [0, 1.2, 0] }, lens: 60, dur: 7, lag: 0.3, hand: 1, free: true, tag: 'doorways' });
    await C.take({ from: [1.5, 0.35, 97], to: [1.2, 0.38, 98], look: { of: C.men[0], off: [0, 1.1, 0] }, lens: 80, dur: 7, lag: 0.3, free: true, dof: C.men[0], range: 5, tag: 'walking' });
    // 4. God's view: a white square, thirteen shadows, one line to the door.
    C.adv(108, 1.8); await C.take({ from: [3, 58, 92], to: [1, 52, 84], look: [0, 0, 103], lookTo: [0, 0, 93], lens: 34, dur: 7, free: true, tag: 'one line' });
    // 5. Him, hearing it. He has the look of a man asked to get up from table.
    C.look(C.h, V(0, F1 + 1.4, 10)); await C.take({ from: at(C.h, -0.7, 1.6, 1.52), to: at(C.h, -0.6, 1.4, 1.54), look: C.h, lens: 75, dur: 5, dof: C.h, frame: [0.26, 0.08], free: true, tag: 'him' });
    // 6. Two leaves of a door, shut. It would have held for an hour. A careful man puts his hand on it.
    doors(0); C.mark(C.chaves, -0.5, -4.1, 0, F1); await C.take({ from: [1.5, F1 + 1.45, -14.5], to: [1.0, F1 + 1.5, -11.8], look: [0, F1 + 2.2, -2.5], lens: 40, dur: 6.5, free: true, tag: 'shut' });
    C.chaves.play?.('beckon'); C.sfx('door', { vol: 1 }); { const t0 = C.t; C.tick(() => { const k = smooth(0, 1, (C.t - t0) / 2.4); doors(k); return k < 1; }); } C.light({ x: 0, y: F1 + 2, z: -1 }, { color: '#fff2dc', intensity: 9, range: 9 });
    await C.take({ from: [0.1, F1 + 0.5, -15.5], to: [0.1, F1 + 0.5, -14.9], look: [0, F1 + 2.0, -2.5], lens: 34, dur: 6.5, free: true, tag: 'opened' });
  },
  end(C) { doors(C.a.lands); C.a.onEnd?.(C); },
});
// ================================================================ the visitor
export const play_visitor = scene({
  id: 'visitor', level: 'lima', len: 52, demo: { stage: 'none', player: { cast: 'pizarro_1541', x: 0.5, y: F2, z: LINE.z - 1.6, yaw: PI } }, defaults: { x: 0.3, z: LINE.z - 1.5, y: F2, from: -1.2 },
  async setup(C) {
    C.sky({ ...NOON, ...IN, indoor: 0.75, cloud: 0.2, exposure: 1.25 }); C.silence(0.2); C.amb(null); C.desat(0.35); const p = G.player, { x, y, z } = C.a; if (p) C.hide(p); C.face = [x, y + 0.16, z];
    C.lie = C.cast('lying', 'pizarro_1541', x + 0.1, z, 0, { y, hold: null, off: null, mood: 'pain', human: { hat: null } }); C.lie.noGravity = true; C.lie.play?.('die_cross', { hold: true, fade: 0 }); for (let i = 0; i < 4; i++) { C.lie.anim?.seek?.(4.5); C.lie.human?.update?.(0.03); } C.lie.root.updateMatrixWorld(true); { const b = C.lie.human?.bones?.head; if (b) { const h = b.getWorldPosition(new THREE.Vector3()); C.face = [h.x, Math.max(h.y, y + 0.12), h.z]; } } C.tick(() => { C.lie.anim?.seek?.(4.5); }); C.pov = on => { C.lie.root.visible = !on; };   /* through his eyes, he is not in the way */
    C.him = await C.sapa('guest', 'atahualpa_captive', 0, C.a.from, PI, { y: F1, mood: 'neutral' }); C.him.noGravity = true; C.tick(() => { const a = C.him; a.pos.y = a.pos.z > -16.2 ? F1 : a.pos.z < -18.5 ? F2 : lerp(F1, F2, smooth(0, 1, (-16.2 - a.pos.z) / 2.3)); });
    try { const P = await import('../world/props.js'), b = P.sack({ c: '#a8916a' }); b.scale.setScalar(0.5); b.position.set(0, 1.02, -0.24); C.him.root.add(b); C.load = b; C.made.push(() => b.parent?.remove(b)); } catch (e) { /* without his load, then */ }
    C.stand = [[-1.5, -18.0, 2.9, 'rodelero'], [1.6, -17.6, 3.4, 'piquero'], [-2.1, -23.0, 0.7, 'jinete'], [2.3, -23.4, -0.8, 'ballestero'], [-2.9, -20.2 - 1.9, 1.3, 'settler']].map(([X, Z, w, c], i) => { const a = C.cast('still' + i, c, X, Z, w, { y: Z < -18.5 ? F2 : F2 - 0.5, human: { seed: i + 3, hat: null }, stance: 'combat', mood: 'anger' }); a.noGravity = true; a.pos.y = Z < -18.5 ? F2 : F1 + 0.45; const u = a.update.bind(a); let n = 0; a.update = dt => { if (n++ < 6) u(dt); }; return a; });
    C.beam({ from: [0, 12.5, -32], to: [0, F2, -21], radius: 1.1, opacity: 0.3 }); 
  },
  async run(C) {
    const a = C.him, [X, Y, Z] = C.face, low = Y + 0.02;
    C.pov(true);
    // 1. Everything has stopped. Along the floor, between the boots of standing men, the bright door; and somebody in it, far off, with the light behind him.
    C.go(async () => { await C.wait(2.5); await C.walk(a, 0, -15.6, { speed: 0.72 }); });
    await C.take({ from: [X - 0.25, low + 0.05, Z - 0.9], to: [X - 0.2, low + 0.05, Z - 0.8], look: [0, F1 + 1.5, -3], lens: 38, dur: 11, free: true, hand: 0.15, tag: 'somebody in it' });
    // 2. Feet. Bare, in no hurry, on tile. He walks as if the floor were his and he had taken it off as a courtesy.
    C.mark(a, 0, -13.2, PI, F1); C.go(() => C.walk(a, 0, -15.3, { speed: 0.4 })); await C.take({ from: [0.75, lerp(F1, F2, 0.45) + 0.2, -17.5], to: [0.7, lerp(F1, F2, 0.45) + 0.2, -17.6], look: { of: a, off: [0, 0.16, 0] }, lens: 60, dur: 6.5, lag: 0.15, free: true, hand: 0.15, dof: { of: a, off: [0, 0.15, 0] }, tag: 'feet' });
    // 3. The load on his back, tied in a square of cloth: what anyone carried who came before the Inca. He carries it between the swords.
    C.mark(a, 0.1, -16.6, PI, F1); C.go(() => C.walk(a, 0.15, LINE.z + 0.75, { speed: 0.6 })); await C.take({ from: [-0.95, F1 + 1.35, -14.4], to: [-0.75, F1 + 1.75, -16.2], look: { of: a, off: [0, 1.2, 0] }, lens: 50, dur: 8, lag: 0.2, free: true, hand: 0.15, tag: 'the load' });
    C.pov(false);
    // 4. He sits down on the floor. He has never in his life sat lower than another man.
    C.mark(a, 0.2, LINE.z + 0.3, PI, F2); a.anim?.setStance?.('sit', { seat: 0.1 }); C.load?.position.set(-0.55, 0.05, 0.25); C.look(a, V(X, Y - 0.1, Z - 0.3)); await C.take({ from: [2.2, F2 + 0.45, LINE.z - 1.15], to: [2.05, F2 + 0.48, LINE.z - 1.1], look: [0.3, F2 + 0.68, LINE.z - 0.1], lens: 45, dur: 8, free: true, hand: 0.15, tag: 'lower' });
    C.pov(true);
    // 5. From the floor: a shape against a bright door, near enough to touch. Then he looks. At the face. Held as long as the baths were.
    C.shot({ from: [X - 0.05, low + 0.1, Z - 0.1], to: [X - 0.03, low + 0.16, Z + 0.1], look: a, lens: 58, dur: 17, ease: 'settle', free: true, hand: 0.12, fill: 0.01, dof: a, frame: [0, 0.05], tag: 'the eyes' }); await C.wait(5); C.look(a, V(X, Y + 0.05, Z)); C._key({ look: a, fill: 0.9, fillColor: '#ffe6c8' }); await C.wait(12);
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the door nobody shut
export const play_open = scene({
  id: 'open', level: 'lima', len: 40, demo: { stage: 'none', player: { cast: 'pizarro_1541', x: 0.3, y: F2, z: LINE.z - 1.5, yaw: PI }, args: { black: true } },
  setup(C) { C.sky({ ...NOON, cloud: 0.25 }); C.silence(2); C.amb('court'); doors(1); C.hide(G.actors.filter(a => a !== G.player)); if (G.player) C.hide(G.player); },
  async run(C) {
    // One move. It starts with the back to the room, and goes out by every door he never closed: inner, hall, stair, court, gate, and the white square with nobody in it.
    C.go(async () => { const t0 = C.t; await C.wait(5); void t0; C.sky({ indoor: 0 }); });
    C.shot({ path: [[0, F2 + 0.9, LINE.z - 0.3], [0, F1 + 2.2, -14], [0, F1 + 1.9, -2.5], [0, F1 + 2.4, 6], [0, 4.2, 20], [0, 3.4, 42], [0, 9, 84], [0, 26, 142]], look: [[0, F1 + 2.1, 0], [0, F1 + 1.7, 20], [0, F1, 50], [0, 3.6, 70], [0, 3.2, 100], [0, 3, 130], [0, 9, 200], [0, 42, 330]], lens: 30, dur: 30, ease: 'inout', free: true, hand: 0.15, tag: 'out' }); await C.wait(27);
    // And back: how it looks from out there. A white house, a dark door, open.
    await C.take({ from: [0, 1.5, 128], to: [0, 1.5, 131], look: [0, 5.2, 40], lens: 85, dur: 8, tag: 'open' }); await C.black(1, 4);
  },
  end(C) { doors(1); C.a.onEnd?.(C); },
});
void clamp; void A;
