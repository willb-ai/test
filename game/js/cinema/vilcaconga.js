// VII. THE MOUNTAIN OF LIGHTS on film. Teal night, torch amber. Nothing is seen until it is carried past a flame.
//   play_bridge    stage 'gorge', after the chapter card                       a rope over a very deep place (opening)
//   play_rivers    stage 'ride', at the shoulder, in place of the awe()        a mountain of lights, and the bit that isn't moving (centrepiece)
//   play_answer    stage 'trumpet', on the third call, before S.trumpet_3      a trumpet, badly played
//   play_dawn      stage 'dawn', first thing                                   what the fog was hiding, which is fewer people (closing)
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { scene, at } from '../game/cinema.js';
import { BRIDGE, RING, SHOULDER } from '../levels/vilcaconga_world.js';
import { SKY, lightHill } from '../levels/vilcaconga_kit.js';
const PI = Math.PI, g = (x, z) => G.world.terrainAt(x, z), h = (x, z, u) => [x, g(x, z) + u, z], V = (x, y, z) => new THREE.Vector3(x, y, z);
const nobody = C => { C.hide(G.actors.filter(a => a !== G.player)); if (G.player) C.hide(G.player); };
const hill = (C, o) => { const H = lightHill({ own: x => C._own(x) }, o); return H; };
/** the thirty-odd who are left, back to back round one fire */
function ring(C, n = 34, mood) { const P = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, r = 6.4 + (i % 3) * 0.7; return { x: RING.x + Math.sin(a) * r, z: RING.z + Math.cos(a) * r, yaw: a }; }); const c = C.crowd({ kind: 'spaniard', positions: P, anim: mood || 'guard' }); if (!C.a.litHill && !C.a.litRing) C.fire({ x: RING.x, y: g(RING.x, RING.z) + 0.1, z: RING.z }, { size: 1.5, light: true }); return c; }
// ================================================================ rope
export const play_bridge = scene({
  id: 'bridge', level: 'vilcaconga', len: 30, demo: { stage: 'gorge' },
  setup(C) { C.sky(SKY.dusk); C.silence(0.6); C.amb('puna_wind'); },
  async run(C) {
    const b = BRIDGE, y = Math.max(g(b.x, b.n - 2), g(b.x, b.s + 2)), m = (b.n + b.s) / 2;
    // 1. What it is over.
    await C.take({ from: [b.x + 46, y - 72, m + 14], to: [b.x + 42, y - 64, m + 11], look: [b.x, y - 8, m], lens: 26, dur: 9, free: true, tag: 'over' });
    // 2. Grass. They make it again every year, and every year it is the same bridge.
    await C.take({ from: [b.x + 1.2, y + 1.5, b.n - 7], to: [b.x + 0.5, y + 1.3, b.n - 3], look: [b.x, y - 2.5, m], lookTo: [b.x, y - 4, m + 8], lens: 30, dur: 7, hand: 1, free: true, tag: 'grass' });
    // 3. And after it, the ridge.
    C.music('sierra_explore', 5); await C.take({ from: [b.x - 42, y + 14, b.n - 26], to: [b.x - 58, y + 44, b.n - 46], look: [b.x, y - 6, m], lookTo: [SHOULDER.x - 40, SHOULDER.y + 6, SHOULDER.z], lens: 32, dur: 14, ease: 'heavy', free: true, tag: 'the ridge' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ rivers
export const play_rivers = scene({
  id: 'rivers', level: 'vilcaconga', len: 50, demo: { stage: 'ride' },
  setup(C) {
    nobody(C); C.sky({ ...SKY.night, exposure: 1.1 }); C.silence(1.2); C.amb('puna_wind'); hill(C, { people: 700, rivers: 3, fires: C.a.litHill ? 0 : 900 }); ring(C);
    const s = SHOULDER, yaw = Math.atan2(RING.x - s.x, RING.z - s.z); C.yaw = yaw; C.p = C.rider('piz', G.player?.spec?.cast || 'pizarro', s.x, s.z, yaw, 'bay', { hold: null, off: null }); C.al = C.rider('alm', 'almagro', s.x + 2.6 * Math.cos(yaw), s.z - 2.6 * Math.sin(yaw), yaw, 'black', { hold: null, off: 'torch' }); C.tor = C.light({ x: s.x + 3.4 * Math.cos(yaw), y: g(s.x, s.z) + 3, z: s.z - 3.4 * Math.sin(yaw) }, { color: '#ff9a40', intensity: 20, range: 14, flicker: 0.5 });
    for (const r of [C.p, C.al]) C.look(r.man, V(RING.x, RING.y + 50, RING.z + 80));
  },
  async run(C) {
    const s = SHOULDER, y = g(s.x, s.z), c = Math.cos(C.yaw), sn = Math.sin(C.yaw), rel = (l, f, u) => [s.x + c * l + sn * f, y + u, s.z - sn * l + c * f];
    // 1. Two riders come up against what looks like the sky.
    await C.take({ from: rel(0.8, -12, 0.9), to: rel(1.0, -9.5, 1.1), look: [RING.x + 20, RING.y + 52, RING.z + 90], lens: 32, dur: 9, tag: 'the sky' });
    // 2. Neither of them says what it is.
    await C.take({ from: at(C.p.man, -1.1, 2.1, 0.62), to: at(C.p.man, -0.95, 1.85, 0.66), look: C.p.man, lens: 72, dur: 6, dof: C.p.man, frame: [0.26, 0.08], free: true, fillColor: '#ffb070', tag: 'neither' });
    // 3. It is moving. It comes down off the mountain in three rivers.
    C.music('ride_night', 5); await C.take({ from: [RING.x - 162, RING.y + 78, RING.z - 125], to: [RING.x - 130, RING.y + 64, RING.z - 110], look: [RING.x - 6, RING.y + 104, RING.z + 140], lens: 24, dur: 10, free: true, tag: 'rivers' });
    // 4. Between the torches. Feet, wool, bronze. They are not hurrying either.
    await C.take({ from: h(-34, 436, 1.35), to: h(-33, 434, 1.4), look: h(-12, 462, 2.4), lens: 50, dur: 6, free: true, tag: 'between' });
    // 5. And under it, one small ring with a fire in it.
    C.silence(3); C.shot({ from: [RING.x + 30, RING.y + 118, RING.z - 96], to: [RING.x + 12, RING.y + 46, RING.z - 46], look: [RING.x - 4, RING.y + 30, RING.z + 90], lookTo: [RING.x, RING.y + 1, RING.z + 4], lens: 32, dur: 17, ease: 'heavy', free: true, tag: 'the bit that is not moving' }); await C.wait(17);
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the answer
// the nearest ground with nothing standing on it and no boulder between the lens and the riders: this hillside is mostly stones
const open = (x, z) => {
  let best = [1e9, x, z]; for (let r = 0; r <= 60; r += 5) for (let k = 0; k < (r ? 12 : 1); k++) {
    const X = x + Math.cos(k * 0.5236) * r, Z = z + Math.sin(k * 0.5236) * r, h = g(X, Z); let bad = r * 0.03;
    for (let q = 0; q < 24; q++) { const d = 2 + (q % 3) * 3, u = X + Math.cos(q * 0.7854) * d, v = Z + Math.sin(q * 0.7854) * d, t = g(u, v); bad += Math.max(0, Math.abs(t - h) - 0.12 * d) + Math.min(6, Math.abs((G.world.groundY(u, v, t + 30) ?? t) - t) * 3); }
    if (bad < best[0]) best = [bad, X, Z]; if (bad < 0.6) return [X, Z];
  } return [best[1], best[2]];
};
export const play_answer = scene({
  id: 'answer', level: 'vilcaconga', len: 30, demo: { stage: 'trumpet' }, defaults: { call: true },
  setup(C) {
    nobody(C); C.sky({ ...SKY.fog, fogFar: 210 }); C.silence(0.3); C.amb('puna_wind'); const P = G.player?.pos || { x: 40, z: 160 }, [x, z] = open(P.x, P.z), yaw = Math.atan2(RING.x - x, RING.z - z); C.q = { x, z, yaw }; C.tr = C.rider('tr', 'jinete', x, z, yaw, 'chestnut', { hold: 'trumpet', off: null }); C.p = C.rider('piz', G.player?.spec?.cast || 'pizarro', x - 3 * Math.cos(yaw), z + 3 * Math.sin(yaw), yaw, 'bay', { hold: null, off: null }); C.light({ x: x + Math.cos(yaw) * 2, y: g(x, z) + 3.2, z: z - Math.sin(yaw) * 2 }, { color: '#ff9a40', intensity: 18, range: 13, flicker: 0.4 });
    ring(C); C.man = C.cast('hurt', 'rodelero', RING.x + 2.2, RING.z - 2.6, PI + 0.4, { hold: 'trumpet', off: null, human: { hat: null, seed: 8 }, mood: 'pain', stance: 'kneel' }); C.soto = C.cast('soto', 'soto', RING.x + 0.6, RING.z - 3.4, PI, { hold: null, off: null, mood: 'pain' });
  },
  async run(C) {
    const t = C.tr.man, s = C.soto;
    // 1. He blows into a grey wall.
    C.shot({ from: at(t, 1.5, 1.9, 1.32), to: at(t, 1.35, 1.7, 1.32), look: t, lens: 46, dur: 6.5, dof: t, free: true, frame: [-0.15, 0.06], tag: 'he blows' }); await C.wait(1.2); t.play?.('blow_trumpet', { upper: true }); await C.wait(.55); C.sfx('trumpet', { vol: 0.9 }); await C.wait(4.75);
    // 2. Nothing. A good deal of it.
    C.amb(null); await C.take({ from: at(C.p.man, 0.4, -5.6, 0.9), to: at(C.p.man, 0.3, -5.1, 0.9), look: at(C.p.man, 0, 30, 1.6), lens: 38, dur: 6, free: true, tag: 'nothing' });
    // 3. On the far side of it: a man whose mouth is cut, who never could hold the top one.
    C.shot({ from: [RING.x + 3.2, g(RING.x + 3, RING.z - 5) + 0.9, RING.z - 5.6], to: [RING.x + 2.9, g(RING.x + 3, RING.z - 5) + 0.95, RING.z - 5.0], look: C.man, lens: 55, dur: 7.5, dof: C.man, free: true, fillColor: '#ffae6a', tag: 'the answer' }); await C.wait(1.8); C.man.play?.('blow_trumpet', { upper: true }); await C.wait(.55); C.sfx('trumpet', { vol: 0.75, rate: 0.84 }); await C.wait(0.55); C.sfx('trumpet', { vol: 0.6, rate: 0.79 }); await C.wait(4.55);
    // 4. Soto lifts his head.
    C.look(s, V(C.q.x, g(C.q.x, C.q.z) + 2, C.q.z)); await C.take({ from: at(s, -0.7, 1.6, 1.5), to: at(s, -0.6, 1.4, 1.5), look: s, lens: 75, dur: 6, dof: s, free: true, frame: [0.24, 0.08], fillColor: '#ffae6a', tag: 'soto' }); C.amb('puna_wind');
  },
  end(C) { C.amb('puna_wind'); C.a.onEnd?.(C); },
});
// ================================================================ morning
export const play_dawn = scene({
  id: 'dawn', level: 'vilcaconga', len: 34, demo: { stage: 'dawn' },
  setup(C) { nobody(C); C.sky({ ...SKY.dawn, fogFar: 90 }); C.silence(1); C.amb('puna_wind'); hill(C, { people: 420, fires: 260 }); ring(C, 30, 'guard'); C.men = ['soto', 'rodelero', 'almagro'].map((c, i) => C.cast('d' + i, c, RING.x - 2 + i * 1.9, RING.z + 7.6 + (i % 2) * 0.5, 0.1 * (i - 1), { hold: null, off: null, human: i === 1 ? { hat: null, seed: 4 } : undefined })); },
  async run(C) {
    // 1. Backs, and a wall of milk.
    await C.take({ from: h(RING.x + 1.6, RING.z + 1.5, 1.5), to: h(RING.x + 1.3, RING.z + 2.4, 1.5), look: [RING.x, g(RING.x, RING.z + 20) + 2.6, RING.z + 30], lens: 35, dur: 8, tag: 'milk' });
    // 2. It goes. The hill has been there all night, and so have they.
    C.skyTo({ ...SKY.dawn, fogFar: 900, fogNear: 40, dust: 0.25 }, 13); C.shot({ from: h(RING.x + 2.6, RING.z - 6, 2.2), to: h(RING.x + 3.2, RING.z - 13, 7), look: [RING.x - 4, RING.y + 8, RING.z + 40], lookTo: [RING.x - 6, RING.y + 42, RING.z + 130], lens: 34, dur: 16, ease: 'heavy', free: true, tag: 'the hill' }); await C.wait(16);
    // 3. Nobody cheers. Somebody sits down.
    { const a = C.men[0]; await C.take({ from: at(a, 0.8, 1.7, 1.5), to: at(a, 0.65, 1.5, 1.5), look: a, lens: 72, dur: 8, dof: a, frame: [-0.25, 0.08], free: true, tag: 'soto' }); }
  },
  end(C) { C.a.onEnd?.(C); },
});
void lerp; void smooth; void clamp;
