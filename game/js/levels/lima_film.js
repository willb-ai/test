// LIMA on film: the walk across the square, staged for this level. The opening and the closing are cinema/lima.js; this one stops at his face, because the door is still to be asked for. Owner: level lima.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { scene, at } from '../game/cinema.js';
import { F1, W } from './lima_world.js';
const PI = Math.PI, NOON = { reset: true, preset: 'lima', time: 12.1, sunAz: 179, sunEl: 31, cloud: .5, sunI: 1.2 };
const ROW = Array.from({ length: 13 }, (_, i) => i ? { x: [-1.5, 1.4, -.3, -2.6, 2.5, .7, -1.7, 1.8, -3.1, 3.2, -.6, .9][i - 1], z: 1.3 + Math.floor((i - 1) / 2) * 1.25 + (i % 3) * .35 } : { x: 0, z: 0 });   // not a rank: a street's worth of men who have stopped talking to each other
export const play_walk = scene({
  id: 'walk', level: 'lima', len: 42, demo: { stage: 'none', player: { cast: 'pizarro_1541', x: 0, y: F1, z: -11, yaw: 0 } },
  setup(C) {
    C.sky(NOON); C.silence(.4); C.amb('court'); W.doors.salaL?.set(1); W.doors.salaR?.set(1); if (G.player) C.hide(G.player);
    C.h = C.cast('hero', 'pizarro_1541', .4, -9.5, 0, { y: F1, hold: null, off: null, mood: 'neutral', human: { hat: null } }); C.h.root.visible = false;
    C.men = ROW.map((r, i) => { const a = C.cast('chile' + i, i ? (i % 4 === 3 ? 'chileno_captain' : 'chileno') : 'rada', r.x, 178 + r.z, PI, { human: i ? { seed: i * 3 + 1 } : undefined, mood: 'stern' }); a.human.forceLod = i < 1 ? 0 : i < 5 ? 1 : 2; return a; });
    C.folk = [[-69, 96, 1.57], [-68, 112, 1.5], [78, 126, -1.57], [-68.5, 138, 1.6], [77, 88, -1.5]].map(([x, z, w], i) => C.cast('folk' + i, ['commoner_f', 'settler', 'sailor', 'commoner_m', 'friar'][i], x, z, w, { hold: null, off: null })); C.folk.forEach(a => C.look(a, C.men[0]));
    let fs = 0, rng = C.rng; C.loud = .1; C.tick(dt => { if ((fs -= dt) < 0) { fs = .13 + rng() * .14; C.sfx('step_sand', { vol: C.loud * (.7 + rng() * .5), rate: .7 + rng() * .3 }); } });
    C.adv = (z, v) => C.men.forEach((a, i) => { a.stop?.(); C.mark(a, ROW[i].x, z + ROW[i].z, PI); a.moveTo(ROW[i].x, z + ROW[i].z - 70, { speed: v * (1 + (i % 3) * .012), stop: .2, timeout: 90 })?.catch?.(() => { }); });
  },
  async run(C) {
    // 1. A table laid for twenty
    await C.take({ from: [6.4, F1 + 1.25, -7.6], to: [5.8, F1 + 1.3, -7.2], look: [3.4, F1 + .85, -12], lens: 42, dur: 5, free: true, tag: 'the table' });
    // 2. What the door has in it: nothing, and, at the far edge of nothing, some men
    C.loud = .14; C.adv(176, 1.7); await C.take({ from: [0, F1 + 1.6, -8.5], to: [0, F1 + 1.62, -5.2], look: [0, F1 - .4, 60], lens: 50, dur: 9, free: true, tag: 'through the door' });
    // 3. Three hundred paces, in no hurry. People have come to their doors
    C.loud = .22; C.adv(140, 1.7); await C.take({ from: [-63, 1.55, 104], to: [-62, 1.55, 101], look: { of: C.men[0], off: [0, 1.2, 0] }, lens: 60, dur: 7, lag: .3, hand: 1, free: true, tag: 'doorways' });
    C.loud = .42; C.adv(108, 1.5); await C.take({ from: [1.3, .4, 92.5], to: [1.0, .42, 92.5], look: { of: C.men[0], off: [-.3, 1.25, 0] }, lens: 70, dur: 7.5, lag: .3, free: true, dof: C.men[0], range: 6, tag: 'walking' });
    // 4. From where nobody was standing: a white square, thirteen shadows, one line to the door
    C.loud = .2; C.adv(101, 1.5); await C.take({ from: [0, 40, 102.5], to: [0, 37, 94], look: [0, 0, 102.4], lookTo: [0, 0, 93.9], lens: 36, dur: 7.5, free: true, hand: .1, los: false, tag: 'one line' });
    // 5. Him, hearing it. He has the look of a man asked to get up from table
    C.sky({ sunI: .35 }); C.loud = .12; C.men.forEach(a => { a.root.visible = false; }); C.h.root.visible = true; C.look(C.h, new THREE.Vector3(0, F1 + 1.4, 10)); await C.take({ from: at(C.h, -.7, 1.6, 1.52), to: at(C.h, -.6, 1.35, 1.54), look: C.h, lens: 75, dur: 5.5, dof: C.h, frame: [.26, .08], free: true, tag: 'him' });
  },
  end(C) { W.doors.salaL?.set(1); W.doors.salaR?.set(1); C.a.onEnd?.(C); },
});
