// III. THE ROAD UP on film. The mountain is the subject; the men are how you know its size.
//   play_mountain  stage 'fork', after the chapter card                        sea, road, wall (opening)
//   play_thread    stage 'fort' (first thing), or the end of 'stair'           the column as a thread on a cliff
//   play_fires     stage 'pass', after "Stay until dark" (replaces the ignite) the valley, tent by tent (centrepiece). Lands with every fire lit
//   play_down      stage 'pass', at the last reach                             down into it (closing, ends black)
// Needs the level's world handle for its roads and fires: ctx.WD or G.sierra.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { scene, at } from '../game/cinema.js';
import { P } from '../levels/sierra_world.js';
const PI = Math.PI, WD = C => C.a.WD || G.sierra, gy = (x, z) => G.world.groundY(x, z), h = (x, z, u) => [x, gy(x, z) + u, z];
const away = (C, ids = ['candia', 'hernando', 'valverde', 'soto', 'juan', 'martinillo', 'rodelero', 'zaino']) => C.hide(ids.map(i => C.L.actor?.(i)));
/** a road as a list of points for a crowd to walk, ends included */
const line = (road, n = 24, a = 0, b = 1) => Array.from({ length: n }, (_, i) => { const q = road.at(lerp(a, b, i / (n - 1)) * road.length, {}); return [q.x, q.z]; });
const S0 = (p, o) => ({ reset: true, ...PRESETS[p], ...o });
// ================================================================ sea, road, wall
export const play_mountain = scene({
  id: 'mountain', level: 'sierra', len: 40, demo: { stage: 'fork' },
  setup(C) {
    C.sky(S0('sierra_day', { time: 16.6, cloud: 0.35, sunAz: 262, sunEl: 17, wind: 1, dust: 0.1, dustH: 12, dustY: 0 })); C.silence(0.5); C.amb('sea'); away(C); if (G.player) C.hide(G.player);
    const r = [[470, 436], [300, 431], [140, 428], [64, 428]]; C.file = C.crowd({ kind: 'spaniard', positions: Array.from({ length: 84 }, (_, i) => ({ x: 232 + i * 0.5, z: 431 })), anim: 'march' }); C.cav = C.crowd({ kind: 'horseman', positions: Array.from({ length: 22 }, (_, i) => ({ x: 200 + i, z: 430 })), anim: 'march' }); C.road = r; C.flow = (s, v = 1.35) => { C.cav?.flow(r, v, { width: 2.4, start: s, gap: 3.2, onEnd: 'stop' }); C.file?.flow(r, v, { width: 2.2, start: s - 42, gap: 1.35, onEnd: 'stop' }); };
  },
  async run(C) {
    // 1. Foam. A hundred and sixty-eight men between one large thing and another.
    C.flow(232); await C.take({ from: [212, 1.1, 474], to: [205, 1.3, 473], look: [236, 4.5, 430], lookTo: [226, 4.8, 430], lens: 46, dur: 9, tag: 'foam' });
    // 2. Hooves, and the road somebody else built.
    C.flow(250); await C.take({ from: h(202, 426.4, 0.5), to: h(199, 426.6, 0.55), look: h(214, 430.5, 1.5), lens: 38, dur: 6, tag: 'somebody else\'s road' });
    // 3. Lift the eyes.
    C.flow(262); C.music('sierra_explore', 5); await C.take({ from: [258, 14, 572], to: [262, 24, 588], look: [150, 110, 190], lookTo: [122, 172, 130], lens: 24, dur: 15, ease: 'heavy', free: true, tag: 'the wall' });
    // 4. What they came from, seen from what they are going to.
    C.flow(300); await C.take({ from: h(104, 196, 15), to: h(108, 202, 14), look: [176, 4, 428], lens: 50, dur: 9, tag: 'from above' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ a thread
export const play_thread = scene({
  id: 'thread', level: 'sierra', len: 42, demo: { stage: 'fort' },
  setup(C) {
    C.sky(S0('sierra', { sunAz: 262, sunEl: 13, wind: 2.4, cloud: 0.5, dust: 0.1 })); C.silence(0.8); C.amb('puna_wind'); away(C); if (G.player) C.hide(G.player); const w = WD(C), st = w.roads.stair, lg = w.roads.ledge; C.lg = lg; C.pts = [...line(st, 12), ...line(lg, 26).slice(1)]; C.len = st.length + lg.length; C.cut0 = st.length;
    C.file = C.crowd({ kind: 'spaniard', positions: Array.from({ length: 190 }, () => ({ x: C.pts[0][0], z: C.pts[0][1] })), anim: 'march' }); C.flow = (s, v = 0.85) => { C.file?.flow(C.pts, v, { width: 0.7, start: s, gap: 1.25, onEnd: 'stop' }); };
  },
  async run(C) {
    const lg = C.lg, q = s => lg.at(clamp(s, 0, lg.length), {}), m = q(lg.length * 0.5), side = s => { const p = q(s); return p; };
    // 1. A wall with a scratch on it.
    C.flow(C.cut0 + lg.length * 0.8); await C.take({ from: [m.x - 128, m.y + 6, m.z - 26], to: [m.x - 120, m.y + 10, m.z - 14], look: [m.x, m.y + 4, m.z], lens: 34, dur: 11, free: true, tag: 'a scratch' });
    // 2. The scratch is moving.
    await C.take({ from: [m.x - 120, m.y + 10, m.z - 14], to: [m.x - 118, m.y + 11, m.z - 6], look: [m.x, m.y + 1, m.z + 10], lookTo: [m.x, m.y + 2, m.z - 8], lens: 175, dur: 10, hand: 1.2, free: true, tag: 'it moves' });
    // 3. On it. Shoulder to rock, and on the other side nothing at all.
    { const s = lg.length * 0.34, a = side(s), b = side(s + 9); await C.take({ from: [a.x - 0.95, a.y + 1.9, a.z], to: [side(s + 2).x - 0.95, side(s + 2).y + 1.85, side(s + 2).z], look: [b.x - 0.7, b.y + 0.9, b.z], lens: 30, dur: 8, hand: 1, free: true, tag: 'on it' }); }
    // 4. Straight down past their boots.
    { const a = side(lg.length * 0.55); await C.take({ from: [a.x + 1.5, a.y + 15, a.z + 3], to: [a.x - 1, a.y + 18, a.z - 3], look: [a.x - 6, a.y - 30, a.z], lookTo: [a.x - 9, a.y - 30, a.z - 5], lens: 28, dur: 9, free: true, roll: 8, tag: 'down' }); }
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ every fire
export const play_fires = scene({
  id: 'fires', level: 'sierra', len: 62, demo: { stage: 'pass' }, defaults: { x: P.sum3.x, z: P.sum3.z },
  setup(C) {
    C.sky(S0('sierra_dusk', { cloud: 0.35, weather: 'clear' })); C.silence(2); C.amb('puna_wind'); away(C); const { x, z } = C.a, V = P.valley, yaw = Math.atan2(V.x - x, V.z - z); C.yaw = yaw; C.h = C.hero(x, z, yaw);
    // the top of the pass is a road's width of ground with air on both sides: everyone stands on the road
    const R = WD(C)?.roads?.pass, q = {}; let s0 = 0; if (R?.at) { let b = 1e9; for (let d = 0; d <= R.length; d += 1) { R.at(d, q); const e = Math.hypot(q.x - x, q.z - z); if (e < b) { b = e; s0 = d; } } }
    C.on = (ds, lat = 0, u = 0) => { if (!R?.at) return [x + Math.cos(yaw) * lat + Math.sin(yaw) * ds, gy(x, z) + u, z - Math.sin(yaw) * lat + Math.cos(yaw) * ds]; const a = { ...R.at(clamp(s0 + ds, 0, R.length), {}) }, b = R.at(clamp(s0 + ds + 1, 0, R.length), {}), w = Math.atan2(b.x - a.x, b.z - a.z), X = a.x + Math.cos(w) * lat, Zz = a.z - Math.sin(w) * lat; return [X, gy(X, Zz) + u, Zz]; };
    { const o = C.on(0, 0); C.mark(C.h, o[0], o[2], yaw, o[1]); } C.men = [['hernando', -0.8, 1.9], ['soto', 1.7, -1.5], ['juan', 3.3, 1.2], ['martinillo', -2.6, -1.3], ['valverde', -3.6, 1.0], ['candia', 4.6, -0.9]].map(([c, ds, lat], i) => { const o = C.on(ds, lat); return C.cast(c, c, o[0], o[2], yaw + (i % 3 - 1) * 0.1, { y: o[1], hold: null, off: null }); }); [C.h, ...C.men].forEach(a => C.look(a, new THREE.Vector3(V.x, 150, V.z)));
    C.f = C.a.fires || WD(C)?.fires || C.fires({ area: { x0: -400, z0: -492, x1: -236, z1: -392 }, count: 620, lit: false, size: 1.5, glow: true }); C.f?.douse?.();
  },
  async run(C) {
    const { x, z, } = C.a, y = gy(x, z), V = P.valley, s = Math.sin(C.yaw), c = Math.cos(C.yaw), rel = (l, f, u) => [x + c * l + s * f, y + u, z - s * l + c * f];
    const mid = (o, p, q, k = 0.6) => { const d = (a, L = Math.hypot(a[0] - o[0], a[1] - o[1], a[2] - o[2])) => [(a[0] - o[0]) / L, (a[1] - o[1]) / L, (a[2] - o[2]) / L], A = d(p), B = d(q); return [0, 1, 2].map(i => o[i] + 30 * lerp(A[i], B[i], k)); };   // a look that holds the men and the valley both
    // 1. The last of the light leaves a valley full of something white.
    C.skyTo({ ...PRESETS.puna_night, time: 19.3, stars: 0.9 }, 26); await C.take({ from: C.on(-11, 0.3, 3.4), to: C.on(-9.5, 0.3, 3.1), look: mid(C.on(-11, 0.3, 3.4), C.on(1, 0, 2.2), [V.x, 158, V.z]), lens: 26, dur: 11, free: true, tag: 'white' });
    // 2. He counts. It is a habit.
    await C.take({ from: at(C.h, -0.9, 1.7, 1.58), to: at(C.h, -0.75, 1.45, 1.58), look: C.h, lens: 75, dur: 8, dof: C.h, frame: [0.28, 0.08], tag: 'counting' });
    // 3. One.
    { const o = { x: V.x + 6, z: V.z + 18 }; C.go(async () => { await C.wait(2); C.f?.ignite?.({ from: o, speed: 4.2, spread: 6 }); }); await C.take({ from: rel(0, 3, 2.2), to: rel(0, 4, 2.2), look: [o.x, 152, o.z], lens: 110, dur: 9, free: true, tag: 'one' }); }
    // 4. And then the rest, outward, and up the other side, and round behind, until there is a sky below as well as above.
    C.sting('vista'); C.shot({ path: [rel(-1, 2, 2.4), rel(-3, 16, 6), rel(-8, 50, 14), rel(-14, 92, 20)], look: [[V.x, 152, V.z + 20], [V.x, 150, V.z], [V.x, 148, V.z - 10], [V.x + 8, 156, V.z - 60]], lens: 27, dur: 20, ease: 'heavy', free: true, tag: 'the rest' }); await C.wait(20);
    // 5. Six men who have stopped doing anything.
    await C.take({ from: C.on(8.5, 0.5, 1.7), to: C.on(7.6, 0.2, 1.7), look: C.on(0.5, 0, 1.5), lens: 45, dur: 7, free: true, dof: C.h, range: 4, tag: 'six men' });
    // 6. Their backs, and it.
    await C.take({ from: C.on(-9, 0.2, 2.8), to: C.on(-12.5, 0.2, 4.6), look: mid(C.on(-10.5, 0.2, 3.6), C.on(1, 0, 2.2), [V.x, 160, V.z]), lens: 26, dur: 8, free: true, tag: 'and it' });
  },
  end(C) { const f = C.a.fires || WD(C)?.fires; f?.ignite?.({ from: { x: C.a.x, z: C.a.z }, speed: 1e5, spread: 0 }); G.sky.set({ reset: true, ...PRESETS.puna_night, time: 19.3, stars: 0.9 }); C.a.onEnd?.(C); },
});
// ================================================================ down into it
export const play_down = scene({
  id: 'down', level: 'sierra', len: 28, demo: { stage: 'pass', args: { black: true } },
  setup(C) { C.sky(S0('puna_night', { time: 19.6, stars: 0.9 })); C.silence(2); C.amb('puna_wind'); away(C); if (G.player) C.hide(G.player); const r = WD(C).roads.pass; C.r = r; C.pts = line(r, 40, 0.5, 1); C.f = C.a.fires || WD(C)?.fires; C.f?.ignite?.({ speed: 1e5, duration: 0.01, spread: 0 }); C.file = C.crowd({ kind: 'spaniard', positions: Array.from({ length: 96 }, () => ({ x: C.pts[0][0], z: C.pts[0][1] })), anim: 'march', torches: true }); C.file?.flow(C.pts, 1.1, { width: 1.6, start: r.length * 0.37, gap: 1.5, onEnd: 'stop' }); },
  async run(C) {
    const r = C.r, q = k => r.at(r.length * k, {}), a = q(0.8), V = P.valley;
    await C.take({ from: [a.x + 5, a.y + 1.2, a.z - 3], to: [a.x + 5.6, a.y + 1.3, a.z - 5], look: [q(0.72).x, q(0.72).y + 1.5, q(0.72).z], lens: 40, dur: 9, tag: 'torches' });
    C.shot({ from: [q(0.7).x + 2, q(0.7).y + 13, q(0.7).z + 26], to: [q(0.62).x + 6, q(0.62).y + 42, q(0.62).z + 60], look: [q(0.9).x, q(0.9).y, q(0.9).z], lookTo: [V.x - 12, 150, V.z + 20], lens: 32, dur: 19, ease: 'heavy', free: true, tag: 'a spark among them' }); await C.wait(15.5); await C.black(1, 3.5);
  },
  end(C) { C.a.onEnd?.(C); },
});
void smooth;
