// VIII. CUSCO on film. Saffron sun on black stone. The level grows quieter as it grows grander, and so does the camera.
//   play_manco     stage 'mist', when the player is near him, before S.manco_meets     a young man walks out of the mist (opening)
//   play_sunrise   stage 'sunrise', at the edge; holds ten seconds of nobody speaking, then S.sunrise  (centrepiece; ctx.say:false keeps the line for the level)
//   play_hall      stage 'huayna', when he is through the door                         the household of the dead
//   play_one_bed   stage 'casana', instead of the last shot                            one man in a hall (closing, ends black)
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { scene, at } from '../game/cinema.js';
import { veilCity } from '../levels/cusco_kit.js';
import { SCRIPT } from '../data/script/index.js';
import { CUSCO_SKY, groundH } from '../world/hero_cusco.js';
const S = SCRIPT.cusco, PI = Math.PI, EAST = PI / 2, city = C => C.a.city || C.L.state?.C || G.cusco, V = (x, y, z) => new THREE.Vector3(x, y, z);
const g = (x, z, h) => [x, groundH(x, z) + h, z];
const clearOf = (C, re) => C.hide(G.actors.filter(a => re.test(a.id || '')));
// ================================================================ out of the mist
export const play_manco = scene({
  id: 'manco', level: 'cusco', len: 29, demo: { stage: 'mist' }, defaults: { from: [-58, -446], to: [-46, -466] },
  setup(C) {
    C.silence(1); C.amb('puna_wind'); clearOf(C, /^(manco|lord\d|martinillo|juan|soto|candia|valverde)$/); const [x, z] = C.a.from, [X, Z] = C.a.to, yaw = Math.atan2(X - x, Z - z); C.yaw = yaw; C.dx = Math.sin(yaw); C.dz = Math.cos(yaw);
    C.m = C.cast('manco', 'manco', x, z, yaw, { mood: 'closed' }); C.men = [[-1.5, -2.2], [1.3, -2.8], [0.2, -4.2]].map(([l, b], i) => C.cast('l' + i, i === 1 ? 'commoner_m' : 'inca_noble', x + Math.cos(yaw) * l + C.dx * b, z - Math.sin(yaw) * l + C.dz * b, yaw, { hold: null, off: null })); const p = G.player; C.h = p ? C.hero(X + C.dx * 4, Z + C.dz * 4, yaw + PI) : null;
  },
  async run(C) {
    const { m, dx, dz } = C, [X, Z] = C.a.to, go = (v = 1.05) => { C.go(() => C.walk(m, X, Z, { speed: v })); C.men.forEach((a, i) => C.go(() => C.walk(a, X - dx * (2.3 + i * 0.9) + [-1.3, 1.4, 0.3][i] * dz, Z - dz * (2.3 + i * 0.9) - [-1.3, 1.4, 0.3][i] * dx, { speed: v }))); };
    // 1. The road, and something on it that was not there before.
    go(1.0); await C.take({ from: [X + dx * 9, groundH(X + dx * 9, Z + dz * 9) + 1.2, Z + dz * 9], to: [X + dx * 8, groundH(X + dx * 8, Z + dz * 8) + 1.2, Z + dz * 8], look: { of: m, off: [0, 1.25, 0] }, lens: 95, dur: 9, lag: 0.3, tag: 'something' });
    // 2. Mud to the knee. No litter.
    await C.take({ from: { of: m, off: [1.5, 0.28, 2.3] }, to: { of: m, off: [1.2, 0.3, 2.0] }, look: { of: m, off: [0, 0.42, 0] }, lens: 60, dur: 4, lag: 0.15, dof: { of: m, off: [0, 0.4, 0] }, free: true, tag: 'mud' });
    // 3. He stops. He looks at them as at a river he has been told he can cross.
    await C.until(() => Math.hypot(m.pos.x - X, m.pos.z - Z) < 0.5, 6); C.look(m, C.h); C.shot({ from: at(m, 0.55, 2.3, 1.45), to: at(m, 0.4, 1.6, 1.52), look: m, lens: 75, dur: 11, ease: 'settle', dof: m, frame: [-0.22, 0.08], tag: 'manco' }); await C.wait(2.5); C.card('Manco', 'son of Huayna Capac', 5); await C.wait(8);
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the navel of the world
export const play_sunrise = scene({
  id: 'sunrise', level: 'cusco', len: 29, demo: { stage: 'sunrise' }, defaults: { x: -63.5, z: -389, say: true },
  setup(C) {
    C.sky({ reset: true, ...PRESETS.cusco, ...CUSCO_SKY.dawn }); C.silence(1.5); C.amb('puna_wind'); clearOf(C, /^(manco|martinillo|juan|soto|candia)$/); const { x, z } = C.a; C.set = city(C);
    C.h = C.hero(x, z, 0.1); C.p = [['manco', 3.0, -0.9, 0.12], ['juan', -2.6, -0.6, 0.2], ['soto', -4.5, -1.5, 0.1], ['martinillo', 4.5, -1.8, 0.05], ['candia', -0.9, -2.9, 0.1]].map(([c, a, b, w]) => C.cast(c, c, x + a, z + b, w, { hold: null, off: null })); [C.h, ...C.p].forEach(a => C.look(a, V(5, 4, 60)));
    if (C.set?.smoke) { C.set.smoke(0.7); C.made.push(() => C.set.smoke(0.42)); }
  },
  async run(C) {
    const { x, z } = C.a, [manco, juan] = C.p, y = groundH(x, z);
    // Stay on their side of the pass. The reverse angles let the cloud
    // clear behind the camera. No cut to a street the player hasn't entered.
    await C.take({ from: at(juan,.7,1.7,1.5), to: at(juan,.55,1.45,1.54), look: juan, lens: 61, dur: 3.4, dof: juan, frame: [-.23,.16], tag: 'juan' });
    C.look(manco,C.h);
    unveil(C);
    C.skyTo({ ...PRESETS.cusco, ...CUSCO_SKY.sunrise, sunEl: 9.6 }, 3);
    await C.take({ from: at(manco,-.8,1.55,1.5), to: at(manco,-.7,1.4,1.5), look: manco, lens: 59, dur: 3.2, dof: manco, frame: [.22,.16], tag: 'manco watches them' });

    // The real ridge pillars bracket the sunrise at Carmenca. Hold a long
    // lens above the roofs until the disc clears the saddle between them.
    const [left,right] = C.set.anchors.pillars.slice(1,3);
    const mid = (left.x + right.x)/2;
    C.look(manco, V(5,4,60));
    C.skyTo({ ...PRESETS.cusco, ...CUSCO_SKY.sunrise }, 6);
    await C.take({ from: [x,y+2.3,z+1], look: [mid,(left.y+right.y)/2+12,left.z], lens: 125, dur: 4, hand: 0, free: true, tag: 'between the stones' });

    // Rise with the light, from just behind the men. Each camera point is
    // above the actual sloping road, even if the player took the outer bend.
    C.set.ignite(1, 6);
    if (C.a.light) C.skyTo({ ...PRESETS.cusco, ...CUSCO_SKY.sunrise, ...C.a.light }, 7);
    C.shot({ path: [g(x+.8,z-8.5,1.6),g(x+.6,z-7,2.4),g(x+1.5,z-3,6),g(x+5,z+12,15)],
      look: [[x+7,y+4,z+60],[x+12,y+3,z+90],[x+34,y-2,z+170],[4,47,-6]],
      lens: 26, lensTo: 22, dur: 14, ease: 'heavy', free: true, tag: 'the city' });
    await C.wait(2); C.music('cusco_glory',7); await C.wait(10);
    if (C.a.say !== false) await C.say(S.sunrise, { hold: 2.5 }); else await C.wait(2);
    await C.wait(2);
  },
  end(C) {
    if (C.torn) return;
    unveil(C);
    C.set.ignite(1);
    C.set.smoke(.42);
    G.sky.set({ reset: true, ...PRESETS.cusco, ...CUSCO_SKY.sunrise });
    G.audio.music('cusco_glory', { fade: 6 });
    C.a.onEnd?.(C);
  },
});
// Also runs when jumping over the film, including before its setup.
function unveil(C) {
  if (C.revealed) return;
  C.revealed = true;
  C.set ||= city(C);
  veilCity(C.L,false);
  C.set.populate('sunrise');
}
// ================================================================ the household of the dead
export const play_hall = scene({
  id: 'hall', level: 'cusco', len: 50, demo: { stage: 'huayna', args: { land: { x: 92, z: 0, yaw: EAST, y: 0.05 } } },
  setup(C) { C.silence(0.6); C.amb('court'); clearOf(C, /^(page|lady)$/); const k = city(C)?.anchors?.kings || {}; C.K = { door: k.door || { x: 66, y: 0, z: 0 }, king: k.huayna || { x: 111, y: 1.05, z: 0 }, seats: k.seats || [] }; C.h = C.hero(68, 0, EAST, { y: 0.05, hold: null, off: null }); C.s = C.K.seats.filter(s => s.x < 104 && s.z > 0).sort((a, b) => a.x - b.x); },
  async run(C) {
    const { h, K } = C, k = K.king, s = C.s, a = s[Math.min(2, s.length - 1)] || { x: 86, y: 0.4, z: 6, yaw: PI }, zs = Math.sign(a.z) || 1;
    // 1. From among them. A door opens in the far wall and a small live thing comes in.
    C.go(() => C.walk(h, 90, 0, { speed: 0.95, timeout: 60 })); await C.take({ from: [101.5, 1.35, zs * (Math.abs(a.z) + 0.6)], to: [99.5, 1.4, zs * (Math.abs(a.z) + 0.5)], look: [66, 2.3, -zs * 0.5], lens: 42, dur: 10, free: true, tag: 'from among them' });
    // 2. What is laid in their laps. Cloth nobody living may wear; nothing moves in it.
    await C.take({ from: [a.x - 4, a.y + 1.35, a.z - zs * 3.4], to: [a.x + 7.5, a.y + 1.45, a.z - zs * 3.4], look: [a.x - 3.2, a.y + 1.15, a.z], lookTo: [a.x + 8.3, a.y + 1.2, a.z], lens: 42, dur: 12, free: true, tag: 'laps' });
    // 3. He walks as one walks in a sickroom.
    C.look(h, V(a.x, 1.6, a.z)); await C.take({ from: { of: h, off: [-1.0, 1.55, 2.4] }, to: { of: h, off: [-0.8, 1.55, 2.0] }, look: h, lens: 65, dur: 6, lag: 0.12, dof: h, frame: [0.26, 0.08], free: true, tag: 'sickroom' });
    // 4. The axis. At the end of it, higher than the rest, the father of everyone in this story.
    C.look(h, V(k.x, k.y + 1, k.z)); await C.take({ from: [76, 1.0, 0.02], to: [86, 1.5, 0.02], look: [k.x, 3.2, 0], lens: 32, dur: 11, ease: 'heavy', free: true, tag: 'the axis' });
    // 5. He has been waiting, politely, for five years.
    C.light({ x: k.x - 1.9, y: k.y + 2.3, z: k.z + 1.5 }, { color: '#ffcf90', intensity: 3.2, range: 4.5, flicker: 0.15 }); await C.take({ from: [k.x - 5.2, k.y + 0.9, 1.0], to: [k.x - 3.5, k.y + 1.1, 0.7], look: [k.x, k.y + 1.55, k.z], lens: 62, dur: 9, ease: 'settle', free: true, dof: [k.x, k.y + 1.2, k.z], tag: 'huayna capac' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ one man in a hall
export const play_one_bed = scene({
  id: 'one_bed', level: 'cusco', len: 30, demo: { stage: 'casana', args: { black: true } },
  setup(C) { C.silence(1); C.amb('night_camp'); clearOf(C, /^quispe$/); const b = city(C)?.anchors?.casana?.bed || { x: -46, z: -76.5 }; C.b = b; C.h = C.hero(b.x + 0.1, b.z + 0.62, 0, { y: 0.05, stance: 'sit', hold: null, off: null, mood: 'closed' }); },
  async run(C) {
    const { b, h } = C; C.music('lament', 6); await C.take({ from: [b.x + 1.7, 1.15, b.z + 2.6], to: [b.x + 1.5, 1.15, b.z + 2.35], look: h, lens: 62, dur: 8, dof: h, frame: [0.25, 0.08], free: true, tag: 'him' });
    C.shot({ from: [b.x + 3.2, 1.5, b.z + 3.2], to: [-10.5, 7.6, -58.8], look: [b.x, 1.1, b.z + 0.5], lookTo: [-44, 2.6, -74.5], lens: 30, dur: 20, ease: 'heavy', free: true, tag: 'the hall' }); await C.wait(17); await C.black(1, 3.5);
  },
  end(C) { C.a.onEnd?.(C); },
});
void clamp; void lerp; void smooth;
