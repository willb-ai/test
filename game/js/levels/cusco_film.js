// cusco on film, staged for this level's road. The other three (sunrise, hall, one bed) are cinema/cusco.js; this is its opening, `play_manco`, blocked again so that
// he walks on the paving and the man he is walking towards does not stand between him and the lens. Owner: level cusco.
import { scene } from '../game/cinema.js';
import { groundH } from '../world/hero_cusco.js';
/** the straight of the road below the camp, where the two of them meet */
export const MEET = { from: [-50.4, -453], to: [-40.8, -471.6] }; { const a = MEET.from, b = MEET.to, d = Math.hypot(b[0] - a[0], b[1] - a[1]); MEET.dx = (b[0] - a[0]) / d; MEET.dz = (b[1] - a[1]) / d; MEET.yaw = Math.atan2(MEET.dx, MEET.dz); }
/** a point f metres before him and l to his left, as he stands at the meeting place */
export const meetAt = (f, l = 0) => ({ x: MEET.to[0] + MEET.dx * f + MEET.dz * l, z: MEET.to[1] + MEET.dz * f - MEET.dx * l });
export const play_mist = scene({
  id: 'mist', level: 'cusco', len: 31, demo: { stage: 'mist' },
  setup(C) {
    C.hide(...(C.a.hide || [])); C.silence(1); C.amb('puna_wind'); const [x, z] = MEET.from, yaw = MEET.yaw; C.m = C.cast('manco', 'manco', x, z, yaw, { mood: 'neutral', hold: null, off: null });
    C.men = [[-1.3, -2.4], [1.2, -3.1], [.1, -4.6]].map(([l, f], i) => C.cast('l' + i, i === 1 ? 'commoner_m' : 'inca_noble', x + MEET.dx * f + MEET.dz * l, z + MEET.dz * f - MEET.dx * l, yaw, { hold: null, off: null })); const h = meetAt(3.4, 2); C.h = C.hero(h.x, h.z, yaw + Math.PI);
  },
  async run(C) {
    const { m } = C, y = (p, h) => [p.x, groundH(p.x, p.z) + .12 + h, p.z], go = v => { C.go(() => C.walk(m, ...MEET.to, { speed: v })); C.men.forEach((a, i) => { const p = meetAt(-2.3 - i * .9, [-1.3, 1.3, .2][i]); C.go(() => C.walk(a, p.x, p.z, { speed: v })); }); };
    // 1. The road, and something on it that was not there before. Nobody moves but the mist.
    go(1.0); await C.take({ from: y(meetAt(11), .95), to: y(meetAt(9.6), 1), look: { of: m, off: [0, 1.2, 0] }, lens: 88, dur: 10, lag: .3, free: true, tag: 'something' });
    // 2. Mud to the knee. No litter.
    await C.take({ from: { of: m, off: [-.1, .36, 2.9] }, to: { of: m, off: [-.2, .38, 2.4] }, look: { of: m, off: [0, .5, 0] }, lens: 55, dur: 4.5, lag: .15, dof: { of: m, off: [0, .5, 0] }, free: true, tag: 'mud' });
    // 3. Past a man in steel who has stopped moving.
    await C.take({ from: y(meetAt(5.2, 2.9), 1.55), to: y(meetAt(4.9, 2.8), 1.55), look: { of: m, off: [0, 1.35, 0] }, lens: 50, dur: 5, lag: .2, dof: m, free: true, tag: 'steel' });
    // 4. He stops. He looks at them as at a river he has been told he can cross.
    await C.until(() => Math.hypot(m.pos.x - MEET.to[0], m.pos.z - MEET.to[1]) < .5, 4); m.stop?.(); m.place(...MEET.to, MEET.yaw, groundH(...MEET.to) + .1); C.look(m, C.h);
    C.shot({ from: y(meetAt(2.5, .8), 1.5), to: y(meetAt(1.9, .55), 1.55), look: m, lens: 70, dur: 11, ease: 'settle', dof: m, frame: [-.22, .08], tag: 'manco' }); await C.wait(2.5); C.card('Manco', 'son of Huayna Capac', 5); await C.wait(8);
  },
  end(C) { C.a.onEnd?.(C); },
});
