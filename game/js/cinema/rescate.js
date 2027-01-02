// VI. THE ROOM on film. Gold in darkness, emerald in the shade. A chamber piece: small moves, long silences.
//   play_room      stage 'offer', before he lifts his arm                    an empty room and how high a man can reach (opening)
//   play_gold      between 'rain' and 'oracle', or at the top of 'almagro'    five months, one wall (centrepiece). Lands with ctx.fill in the room
//   play_eclipse   stage 'eclipse', when he is found, before S.eclipse        something is eating the moon, and he is the only one not looking up
//   play_post      stage 'last', end of square()                             one post, and the sky (closing, ends black)
// The dying is not shown. It is not shown from here either.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { scene, at } from '../game/cinema.js';
import { W, VAULT, STAKE, FL } from '../levels/rescate_world.js';
import { watch } from './heavens.js';
import { SK } from '../levels/rescate_kit.js';
const PI = Math.PI, E = PI / 2, VX = VAULT.x, VZ = VAULT.z, V = (x, y, z) => new THREE.Vector3(x, y, z), room = (x, y, z) => [VX + x, FL + y, VZ + z];
const nobody = C => { C.hide(G.actors.filter(a => a !== G.player)); if (G.player) C.hide(G.player); };
/** a moon of our own, if the level has not put one up. az, el in degrees */
function moon(C, az, el, deg, color) {
  const own = C.a.moon || C.L.state?.moon; if (own?.color) {
    // The level owns the moon. Restore its bearing on a skip as well.
    const move = (az, el) => own.set?.({ az, el });
    C.made.push(() => move(az, el));
    return { color: (c, k) => own.color(c, k), az, el, move, phase: own.phase, own: true };
  }
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: true, depthWrite: false })); m.renderOrder = -5; m.frustumCulled = false; C.prop(m, 0, 0, 0, 0); m.geometry.userData.cine = true; let a = az / 57.3, e = el / 57.3; const d = 1400; m.scale.setScalar(Math.tan(deg / 114.6) * d); C.tick(() => m.position.set(G.camera.position.x + Math.sin(a) * Math.cos(e) * d, G.camera.position.y + Math.sin(e) * d, G.camera.position.z + Math.cos(a) * Math.cos(e) * d)); return { color: (c, k = 1) => m.material.color.set(c).multiplyScalar(k), az, el, move: (A, E) => { a = A / 57.3; e = E / 57.3; } };
}
// ================================================================ the room
export const play_room = scene({
  id: 'room', level: 'rescate', len: 30, demo: { stage: 'offer' },
  async setup(C) { nobody(C); C.sky({ reset: true, ...SK.dusk }); C.silence(0.6); C.amb('court'); const f0 = W.fill || 0; W.setFill?.(0); C.made.push(() => W.setFill?.(f0)); C.ata = await C.sapa('ata', 'atahualpa_captive', VX - 1.2, VZ - 2.2, PI, { y: FL }); C.p = C.cast('piz', 'pizarro_gala', VX + 1.9, VZ + 2.6, PI - 0.5, { y: FL, hold: null, off: null }); C.look(C.p, C.ata); },
  async run(C) {
    const a = C.ata;
    // 1. A door, a floor, a wall with nothing on it, and a man's back.
    await C.take({ from: room(0.6, 1.3, 10.5), to: room(0.4, 1.35, 7.2), look: room(-0.6, 2.4, -4), lens: 32, dur: 10, free: true, tag: 'a wall' });
    // 2. He measures it. Not with his hand: with his eyes, and then with his hand.
    C.look(a, V(...room(-1.4, 3.4, -5))); await C.take({ from: at(a, 1.15, 0.75, 1.15), to: at(a, 1.0, 0.7, 1.2), look: a, lens: 62, dur: 8, free: true, dof: a, frame: [0.2, 0.1], tag: 'with his eyes' });
    // 3. Small in it, and it is his idea.
    await C.take({ from: room(4.6, 7.4, 3.6), to: room(4.2, 7.8, 3.2), look: room(-1, 1.2, -2), lens: 26, dur: 9, free: true, tag: 'his idea' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ gold
export const play_gold = scene({
  id: 'gold', level: 'rescate', len: 56, demo: { stage: 'rain' }, defaults: { from: 0.02, fill: 0.86 },
  async setup(C) {
    nobody(C); C.sky({ reset: true, ...SK.morning }); C.silence(0.6); C.amb('court'); W.setFill?.(C.a.from); W.showLine?.(true); C.k = C.a.from; C.to = C.a.from; C.rate = 0; C.acc = 0; C.tick(dt => { if (C.k >= C.to) return; C.k = Math.min(C.to, C.k + C.rate * dt); C.acc += dt; if (C.acc > 0.12 || C.k >= C.to) { C.acc = 0; W.setFill?.(C.k); } if (C.rng() < dt * 1.6) C.sfx('gold_drop', { vol: 0.28, rate: 0.8 + C.rng() * 0.4 }); });
    C.grow = (to, sec) => { C.to = to; C.rate = (to - C.k) / sec; }; C.sun = C.light({ x: VX + 0.4, y: FL + 2.3, z: VZ + 4.6 }, { color: '#ffcf80', intensity: 15, range: 14 }); C.fireL = C.light({ x: VX - 3.5, y: FL + 2.2, z: VZ + 2.5 }, { color: '#ff9a3c', intensity: 7, range: 10, flicker: 0.5 });
    C.bear = C.crowd({ kind: 'gold_bearer', positions: Array.from({ length: 46 }, (_, i) => ({ x: -60 + i * 2, z: -6, yaw: -E })), anim: 'carry', ground: () => FL }); C.bear?.flow?.([[112, 17], [40, 3], [-40, 0], [-70, -14], [-84, -30], [-85, -40]], 1.15, { width: 1.2, start: 205, gap: 1.9, onEnd: 'stop', ceremonial: true });
    C.ata = await C.sapa('ata', 'atahualpa_captive', VX - 3.1, VZ + 1.3, PI - 0.5, { y: FL }); C.ata.root.visible = false;
  },
  async run(C) {
    // 1. They come in by the door the light comes in by.
    C.music('ransom', 5); await C.take({ from: [VX + 5.5, FL + 0.9, VZ + 15], to: [VX + 4.6, FL + 1.0, VZ + 14], look: [VX - 1, FL + 3.1, VZ + 4], lens: 32, dur: 8, tag: 'they come in' });
    // 2. Five months. One wall. The sun goes over it every few seconds and each time there is more to look at.
    C.grow(lerp(C.a.from, C.a.fill, .55), 15); { const t0 = C.t; C.tick(() => { const u = (C.t - t0) * 0.8, d = Math.max(0, Math.sin(u)); if (C.night || !C.sun) return; C.sun.set?.({ intensity: 3 + 18 * d, color: d > 0.45 ? '#ffe0a0' : '#ff9a50' }); }); }
    await C.take({ from: room(3.9, 1.15, 3.4), to: room(3.2, 1.55, 2.7), look: room(-3.2, 1.3, -3.4), lookTo: room(-3.0, 2.2, -3.6), lens: 28, dur: 15, free: true, tag: 'five months' });
    // 3. Close. Faces, ears of maize, a llama as long as a hand. All of it is looking somewhere.
    C.grow(lerp(C.a.from, C.a.fill, .78), 9); await C.take({ from: room(1.6, 2.15, -0.4), to: room(-1.4, 2.2, -0.7), look: room(0.6, 1.45, -3.9), lookTo: room(-2.4, 1.5, -3.9), lens: 50, dur: 10, free: true, dof: room(-1, 1, -3.4), range: 3, tag: 'faces' });
    // 4. Night. The line on the wall, and how far there is to go. He has come to see what he costs.
    C.night = true; C.sun?.set?.({ intensity: 3.5, color: '#5ab0a0' }); C.sky({ reset: true, ...SK.night }); C.grow(C.a.fill, 10); C.silence(3); C.ata.root.visible = true; C.look(C.ata, V(...room(-1.2, 4.4, -4.6)));
    await C.take({ from: room(2.8, 0.55, 3.8), to: room(2.3, 0.6, 3.3), look: room(-2.2, 3.0, -2.6), lens: 30, dur: 12, free: true, tag: 'what he costs' });
    await C.take({ from: at(C.ata, 0.85, 1.35, 1.4), to: at(C.ata, 0.7, 1.15, 1.45), look: C.ata, lens: 78, dur: 9, free: true, dof: C.ata, frame: [-0.2, 0.08], fillColor: '#ffd890', tag: 'him' });
  },
  end(C) { W.setFill?.(C.a.fill); W.showLine?.(true); C.a.onEnd?.(C); },
});
// ================================================================ the moon
export const play_eclipse = scene({
  id: 'eclipse', level: 'rescate', len: 62, demo: { stage: 'eclipse' }, defaults: { x: -92, z: 10.5, yaw: -E + 0.5 },
  async setup(C) {
    nobody(C); C.silence(0.5); C.amb('night_camp'); C.sky({ reset: true, ...SK.eclipse, ambI: 1.05 }); C.m = moon(C, 270, 47, 5.2, '#f4f0e2'); const { x, z, yaw } = C.a; C.ata = await C.sapa('ata', 'atahualpa_captive', x, z, yaw, { y: FL });
    if (!C.L.state?.town) C.crowd({ kind: 'commoner', count: 340, area: { x0: -78, z0: -34, x1: -14, z1: 40 }, yaw: -E, anim: 'wave', torches: 0.3, jitter: 0.5, seed: 21, ground: () => FL });
    C.w = C.cast('w', 'commoner_f', x + 26, z - 6, -E, { y: FL, hold: null, off: null, mood: 'fear' }); C.look(C.w, V(x - 400, 430, z)); C.w.play?.('beckon', { loop: true });
    C.dark = sec => {
      const t0 = C.t;
      C.tick(() => {
        const k = clamp((C.t - t0) / sec);
        if (C.m.phase) C.m.phase(k - 1);
        else C.m.color(k < .5 ? '#f4f0e2' : '#9a2c16', lerp(1.5, .85, k));
        return k < 1;
      });
    };
  },
  async run(C) {
    const a = C.ata, { x, z } = C.a, sky = (d, h) => [x - d, h, z];
    // 1. She is whole. Then there is a tooth-mark.
    C.dark(13); await C.take({ from: [x + 34, FL + 1.2, z - 9], to: [x + 31, FL + 1.25, z - 8], look: sky(300, 318), lens: 45, dur: 10, free: true, tag: 'her' });
    // 2. Everyone who can shout is shouting, so that she will be let go.
    C.sky({ ambI: 2.6, exposure: 1.5 }); for (const [dx, dz] of [[30, -4], [38, 8], [46, -9], [26, 9]]) C.light({ x: x + dx, y: FL + 2.6, z: z + dz }, { color: '#ff9440', intensity: 16, range: 15, flicker: 0.4 });
    C.sfx('crowd_roar', { vol: 0.35, rate: 1.2 }); C.sfx('drum', { vol: 0.5 }); await C.take({ from: [x + 19, FL + 2.6, z - 12], to: [x + 21, FL + 3.0, z - 8], look: [x + 50, FL + 1.1, z + 2], lens: 42, dur: 8, tag: 'everyone' });
    await C.take({ from: at(C.w, 0.9, 1.25, 1.2), to: at(C.w, 0.8, 1.1, 1.25), look: C.w, lens: 70, dur: 5, dof: C.w, frame: [-0.2, 0.06], fill: 1.7, fillColor: '#ffab74', tag: 'a woman' });
    // 3. And there is an emptiness in the crowd, and he is standing in it, and the moon is over him, and he is looking at the ground.
    C.amb(null); C.m.move?.(252, 36); C.sky({ ambI: 2.6, exposure: 1.5 }); const red = C.light({ x: x + 1.2, y: FL + 2.4, z: z + 2.2 }, { color: '#d8502a', intensity: 26, range: 9 }); await C.take({ from: [x + 3.1, FL + 0.28, z + 1.0], to: [x + 2.4, FL + 0.3, z + 0.75], look: [x - 40, FL + 25, z - 13], lens: 24, dur: 8, ease: 'heavy', free: true, tag: 'an emptiness' });
    // The watchers see both parties. No voice interprets what they have seen.
    C.sky({ exposure: 1.35 });
    red?.set?.({ intensity: 5.5, color: '#f49255' });
    await watch(C, x, z, FL);
    // 4. He knows what it means. He does not say so until he is asked.
    C.m.move?.(270, 47); C.sky({ ambI: 1.5, exposure: 1.2 }); red?.set?.({ intensity: 6 });
    C.look(a, V(x - 4, FL + 0.6, z + 2)); C.shot({ from: at(a, 0.55, 1.5, 1.25), to: at(a, 0.45, 1.2, 1.32), look: a, lens: 78, dur: 12, ease: 'settle', free: true, dof: a, frame: [0.18, 0.08], fill: 0.8, fillColor: '#ff8a5a', tag: 'he knows' }); await C.wait(6.5); C.look(a, V(x - 300, 320, z)); await C.wait(5);
  },
  end(C) { C.L.state?.moon?.phase?.(0); C.amb('night_camp'); C.a.onEnd?.(C); },
});
// ================================================================ one post
export const play_post = scene({
  id: 'post', level: 'rescate', len: 32, demo: { stage: 'last', args: { black: true } },
  async setup(C) { nobody(C); C.hide(C.L.state?.ring, C.L.state?.flat); C.sky({ reset: true, ...SK.stars, starShift: 20.3, stars: 1.9, ambI: 2.2, exposure: 1.35 }); C.silence(2); C.amb('night_camp'); const P = await import('../world/props.js'); if (!C.a.post) C.prop(P.cross({ h: 3, kind: 'post', cairn: false }), STAKE.x, STAKE.z, 0, FL); C.v = C.cast('v', 'valverde', STAKE.x + 1.5, STAKE.z + 1.3, -2.2, { y: FL, hold: null, off: null, stance: 'kneel' }); },
  async run(C) {
    const { x, z } = STAKE; C.music('lament', 6);
    // 1. A very large white square, and one upright thing in it.
    await C.take({ from: [x + 46, FL + 1.3, z + 5], to: [x + 38, FL + 1.35, z + 4], look: [x - 6, FL + 6.5, z], lens: 34, dur: 11, tag: 'one upright thing' });
    // 2. Lie down where he lay, and look at what was there. They had a name for the dark places in it: a llama, and her young.
    C.shot({ from: [x - 5.5, FL + 0.5, z + 2.2], to: [x - 4.6, FL + 0.35, z + 1.8], look: [x, FL + 2.2, z], lookTo: [x + 9, FL + 46, z - 4], lens: 24, dur: 20, ease: 'heavy', free: true, tag: 'what was there' }); await C.wait(16); await C.black(1, 4);
  },
  end(C) { C.a.onEnd?.(C); },
});
void E;
