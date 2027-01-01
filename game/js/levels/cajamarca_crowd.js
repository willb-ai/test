// The thousands in the square, behind one small interface. Today it drives chars/crowd.js; game/plaza_sim.js can take its place by returning the
// same object from createPlazaCrowd(). Nothing else in the level touches the crowd in the square.
//   enter({path, speed})      everybody who is coming, out on the causeway in the order of march; they walk in and fill the square
//   hush()                    the song stops; silence goes through them in a wave, heads towards the litter
//   lane(path, width)         a way opens for the friar -> {close()}
//   panic()                   they are already in the square and try to leave it by doors that are too small
//   recoil()                  the litter has gone over: they draw back from it
//   closeUp()                 those nearest the litter step in to take the poles
//   press(x, z)               the crush against the wall      breach(x, z)   the wall is down and they go out through it
import { G } from '../core/ctx.js';
const F = 0.12, PI = Math.PI, N = n => Math.max(1, Math.round(n * ([0.42, 1, 1.3][G.quality] ?? 1)));
const TRI = { poly: [[-98, -88], [58, -32], [104, -22], [104, 26], [58, 34], [-98, 88]] };
const safe = (what, fn) => { try { return fn(); } catch (e) { console.warn('plaza crowd', what, e.message); return null; } };
export function createPlazaCrowd() {
  const C = { groups: [], lords: null, crush: null };
  const march = (kind, n, start, width, fill, path, speed, { plain, ...o } = {}) => safe(kind, () => { const g = G.crowd.add({ kind, count: N(n), positions: Array.from({ length: N(n) }, () => ({ x: path[0][0], z: path[0][1] })), ground: () => F, ...o }); g.flow(path, speed, { width, start, gap: 1.25, onEnd: 'fill', fill, fillYaw: -PI / 2, ceremonial: !plain }); return g; });
  C.enter = ({ path, speed = 1.2 }) => {
    const A = (kind, n, start, width, fill, o) => C.groups.push(march(kind, n, start, width, fill, path, speed, o));
    A('inca_sweeper', 80, 432, 9, { x0: -76, z0: -44, x1: -58, z1: 44 }, { anim: 'sweep', plain: true });
    A('singer', 340, 408, 10, { x0: -52, z0: -62, x1: -14, z1: -12 }, { anim: 'dance' });
    A('inca_guard', 380, 352, 10, { x0: -52, z0: 12, x1: -14, z1: 62 });
    A('inca_noble', 140, 292, 8, { x: 1, z: 0, r0: 10, r: 19 });
    A('gold_bearer', 110, 262, 8, { x0: 24, z0: -30, x1: 52, z1: -8 });
    A('inca_servant', 980, 236, 11, { ...TRI, mask: (x, z) => (x > 22 && !(x > 50 && z < -4 && z > -36)) || Math.abs(z) > 66 || x < -80 ? 1 : 0 });
  };
  C.hush = () => { for (const g of C.groups) safe('hush', () => g?.setAnim?.('idle', { spread: 3 })); safe('gaze', () => G.crowd.gaze?.({ x: 1, z: 0 })); };
  C.lane = (path, width = 6) => safe('lane', () => G.crowd.part(path, width, { speed: 2 })) || { close() { } };
  C.panic = () => {
    const ring = (x, z) => Math.hypot(x - 1, z) > 7 && !(x > 50 && x < 97 && z < 2 && z > -38) ? 1 : 0, flee = (kind, n, seed) => safe(kind, () => { const g = G.crowd.add({ kind, count: N(n), area: { ...TRI, mask: ring }, ground: () => F, anim: 'panic', seed }); g.scatterFrom(1, 0, { speed: 3.4, exits: [{ x: 121, z: 17, r: 4 }, { x: 104, z: -46, r: 2 }, { x: 100, z: 44, r: 2 }], vanish: false, panic: 0.6 }); return g; });
    C.groups = [flee('inca_servant', 620, 3), flee('inca_guard', 180, 4), flee('singer', 160, 5)];
    // and those who cannot get out because of those who are trying to: packed between the doors and the litter, giving way where he pushes
    C.mill = safe('mill', () => G.crowd.add({ kind: 'inca_servant', count: N(520), area: { poly: [[-92, -46], [-9, -24], [-9, 24], [-92, 46]] }, yaw: (x, z) => Math.atan2(20, -z * 0.4) + (Math.sin(x * 12.9 + z * 78.2) * 0.9), ground: () => F, anim: 'panic', seed: 6 })); C.gap = safe('gap', () => G.player && C.mill.part(G.player, 7, { speed: 2.2, run: 1 }));
    C.lords = safe('lords', () => G.crowd.add({ kind: 'inca_noble', count: N(64), area: { x: 1, z: 0, r0: 5.2, r: 8.6 }, yaw: { x: 1, z: 0 }, ground: () => F, anim: 'idle', seed: 9, weapon: 'none' }));
  };
  C.closeUp = () => safe('closeUp', () => C.lords?.setAnim?.('carry', { spread: 0.8 }));
  C.recoil = () => { safe('recoil', () => C.lords?.scatterFrom(0, 3, { speed: 3, radius: 40, vanish: false })); safe('recoil', () => C.mill?.scatterFrom(0, 3, { speed: 2.6, vanish: false })); };
  C.press = (x, z) => { C.crush = safe('press', () => G.crowd.add({ kind: 'inca_servant', count: N(380), jitter: 1, spacing: 0.9, area: { x: x - 7.5, z: z + 6, r: 13 }, yaw: { x: x + 6, z: z - 5 }, ground: () => F, anim: 'panic', seed: 14 })); };
  C.breach = (x, z) => { safe('breach', () => C.crush?.scatterFrom(x - 20, z + 16, { speed: 4.2, exits: [{ x: x + 40, z: z - 34, r: 5 }], vanish: true, panic: 0.8 })); for (const g of [...C.groups, C.mill]) safe('breach', () => g?.scatterFrom(1, 0, { speed: 3.6, exits: [{ x: x + 6, z: z - 5, r: 5 }, { x: 121, z: 17, r: 4 }], vanish: true })); };
  return C;
}
