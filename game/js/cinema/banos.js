// IV. THE BATHS on film. Bone, apricot steam, vermilion; the ride out has the sun behind it, the court has it in your eyes. Soto's level.
//   play_causeway  stage 'orders', before S.orders            twenty riders on a ruled line across a marsh (opening)
//   play_ranks     stage 'ranks', first thing                 the silence of the army
//   play_veil      stage 'court', after S.hernando_arrives    the veil, the hand, the fringe, the ground, and then the eyes (centrepiece). Lands B.veil(1)
//   play_fires     stage 'return', after S.report             what was lit behind them (closing)
// Needs the set from world/hero_banos.js: ctx.B, or L.B.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { scene, at } from '../game/cinema.js';
import { SCRIPT } from '../data/script/index.js';
import { toWorld, BANOS_SKY } from '../world/hero_banos.js';
import * as P from '../world/props.js';
const S = SCRIPT.banos, PI = Math.PI, EAST = PI / 2, WEST = -PI / 2, B = C => C.a.B || C.L.B;
/** court-local: x across, z toward the gate, y above the court's floor */
const W = (x, z, y = 0) => { const w = toWorld(x, z, y); return [w.x, w.y, w.z]; };
const keep = C => { C.tick(dt => { if (C.a.update !== false && C.L.ticks.size < 3) B(C).update?.(dt); }); if (C.a.hide) C.hide(C.a.hide); };
/** a file of riders on the royal line, s metres from the town. They keep to it by themselves */
function file(C, s0, n, v, o = {}) {
  const b = B(C), R = []; for (let i = 0; i < n; i++) { const p = b.pathAt(Math.max(0, s0 - (i ? 3.5 + (i >> 1) * 3.8 : 0))), hero = i < (o.heroes ?? 3); if (hero) { const r = C.rider('r' + i, i ? 'jinete' : 'soto', p.x, p.z, p.yaw, ['black', 'bay', 'grey', 'chestnut', 'dun'][i % 5], { off: null }); R.push({ ...r, s: s0 - (i ? 3.5 + (i >> 1) * 3.8 : 0), lat: i ? (i % 2 ? 1.25 : -1.25) : 0 }); } }
  const rest = Math.max(0, n - R.length), g = rest ? C.crowd({ kind: 'horseman', positions: Array.from({ length: rest }, (_, k) => { const p = b.pathAt(Math.max(0, s0 - 3.5 - ((k + R.length) >> 1) * 3.8)); return { x: p.x, z: p.z, yaw: p.yaw }; }), seed: 5, anim: 'march' }) : null, f = { R, lead: R[0], s: s0, v, set(s) { for (const r of R) r.s += s - f.s; f.s = s; step(0); } };
  const step = dt => { f.s += f.v * dt; for (const r of R) { r.s += f.v * dt; const p = b.pathAt(Math.max(0, r.s)), h = r.horse, c = Math.cos(p.yaw), sn = Math.sin(p.yaw); h.pos.x = p.x + c * r.lat; h.pos.z = p.z - sn * r.lat; h.pos.y = Math.max(p.y, G.world.groundY(h.pos.x, h.pos.z, p.y + 1)); h.yaw = p.yaw; h.anim?.setLocomotion?.(f.v, 0, true); h.speed = f.v; } if (g) for (let k = 0; k < rest; k++) { const s = f.s - 3.5 - ((k + R.length) >> 1) * 3.8, p = b.pathAt(Math.max(0, s)), l = k % 2 ? 1.25 : -1.25; g.set(k, { x: p.x + Math.cos(p.yaw) * l, z: p.z - Math.sin(p.yaw) * l, yaw: p.yaw, anim: 'march' }); } };
  for (const r of R) { r.horse.control = () => {}; r.horse.ownPhysics = true; r.horse.update = function (dt) { this.sync(); this.human.update(dt); }; } C.tick(step); step(0); return f;
}
const off = C => { const p = G.player; if (!p) return; C.hide(p); if (p.horse) C.hide(p.horse); C.hide(G.actors.filter(a => a !== p && /^(jin|jh)\d|martinillo/.test(a.id || ''))); };
// ================================================================ twenty men on a ruled line
export const play_causeway = scene({
  id: 'causeway', level: 'banos', len: 36, demo: { stage: 'orders' }, defaults: { s: 120 },
  setup(C) { keep(C); off(C); C.sky({ ...BANOS_SKY.day, weather: 'clear' }); C.silence(1); C.amb('puna_wind'); C.f = file(C, C.a.s, 20, 1.9); },
  async run(C) {
    const f = C.f, h = f.lead.horse, b = B(C);
    // 1. From the reeds: the water has them twice.
    f.set(150); { const p = b.pathAt(132); await C.take({ from: [p.x - 6, 0.55, p.z + 52], to: [p.x + 2, 0.6, p.z + 49], look: [p.x, 4.2, p.z], lens: 50, dur: 9, tag: 'reeds' }); }
    // 2. Him.
    f.set(150); await C.take({ from: { of: h, off: [2.3, 1.9, 3.6] }, to: { of: h, off: [1.9, 2.0, 3.2] }, look: f.lead.man, lens: 75, dur: 6, lag: 0.1, hand: 0.9, dof: f.lead.man, frame: [0.3, 0.1], free: true, tag: 'soto' });
    // 3. What they are riding toward. White columns standing up out of the earth, and the plain in front of them is not a plain.
    f.set(210); { const p = b.pathAt(196); C.sfx('pututu', { vol: 0.25 }); await C.take({ from: [p.x - 26, 5, p.z + 5], to: [p.x - 20, 24, p.z + 6], look: [p.x + 90, 6, p.z - 8], lookTo: [p.x + 200, 4, p.z - 40], lens: 28, dur: 13, ease: 'start', tag: 'the line' }); }
    // 4. Bells.
    await C.take({ from: { of: h, off: [1.7, 0.75, 2.2] }, look: { of: h, off: [0, 1.0, 0.6] }, lens: 60, dur: 4.5, lag: 0.08, hand: 1, dof: { of: h, off: [0, 1, 0.8] }, free: true, tag: 'bells' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the ranks
export const play_ranks = scene({
  id: 'ranks', level: 'banos', len: 44, demo: { stage: 'ranks' }, defaults: { s: 380 },
  setup(C) { keep(C); off(C); C.silence(0.6); C.amb('puna_wind'); C.f = file(C, C.a.s, 7, 1.5, { heroes: 4 }); },
  async run(C) {
    const f = C.f, h = f.lead.horse, b = B(C), P0 = s => b.pathAt(s), side = (s, t, y) => { const p = b.pathAt(s); return [p.x + Math.cos(p.yaw) * t, p.y + y, p.z - Math.sin(p.yaw) * t]; };
    // 1. Seven horses, from behind, at the height of a man. It could be a wood they are riding into.
    f.set(C.a.s); C.sfx('bells', { vol: 0.35 }); await C.take({ from: side(C.a.s - 33, 0.4, 1.7), to: side(C.a.s - 24, 0.2, 1.8), look: side(C.a.s + 40, 0, 3), lens: 40, dur: 7, tag: 'in' });
    // 2. Up. And up. There is no edge.
    await C.take({ from: side(C.a.s - 22, 1, 3), to: side(C.a.s - 46, 4, 62), look: side(C.a.s + 30, 0, 0), lookTo: side(C.a.s + 95, 0, 0), lens: 26, dur: 14, ease: 'heavy', free: true, tag: 'up' });
    // 3. From inside the ranks. They pass. Nobody looks.
    { const s = C.a.s + 48; f.set(s - 9); await C.take({ from: side(s, 8.3, 1.55), to: side(s + 1.4, 8.3, 1.55), look: side(s - 4, -2, 1.75), lookTo: side(s + 7, -2, 1.9), lens: 50, dur: 8, free: true, dof: side(s, 0, 1.6), range: 4, tag: 'inside' }); }
    // 4. A very long lens, head on: a seam of horsemen in a cloth of men.
    { const s = C.a.s + 60; f.set(s); await C.take({ from: side(s + 74, 0.3, 2.3), to: side(s + 70, 0.3, 2.3), look: { of: h, off: [0, 1.7, 0] }, lens: 190, dur: 8, hand: 0.6, dof: h, range: 7, tag: 'seam' }); }
    // 5. His face, and what it is trying not to do.
    await C.take({ from: { of: h, off: [-2.2, 2.0, 3.2] }, to: { of: h, off: [-1.9, 2.05, 2.9] }, look: f.lead.man, lens: 85, dur: 5, lag: 0.1, hand: 0.9, dof: f.lead.man, frame: [-0.28, 0.08], free: true, tag: 'face' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the veil
export const play_veil = scene({
  id: 'veil', level: 'banos', len: 72, demo: { stage: 'court' },
  async setup(C) {
    keep(C); off(C); const b = B(C), an = b.anchors, T = an.throne; C.silence(0.3); C.amb('court'); b.veil(0); C.made.push(() => b.veil(C.a.lands ?? 1));
    C.hide(G.actors.filter(a => /^(ata|vw\d|w\d|noble|hernando|hh)$/.test(a.id || ''))); C.ata = await C.sapa('ata', 'atahualpa', T.x, T.z, T.yaw, { y: T.y, stance: 'sit' }); C.ata.noGravity = true; C.ata.play('sit_throne', { loop: true, fade: 0 }); { const sh = []; C.ata.root.traverse(o => { if (o.isMesh && o.castShadow) { sh.push(o); o.castShadow = false; } }); C.shade = () => { for (const o of sh) o.castShadow = true; sh.length = 0; }; }   /* one shape on the gauze, not two */ C.look(C.ata, new THREE.Vector3(...W(0, -9.6, 0.4)));
    G.scene.traverse(o => { const u = o.userData.u?.uSit; if (u?.value?.isVector3) { const v = u.value.clone(); u.value.y -= 60; C.made.push(() => u.value.copy(v)); } });   // the cloth paints its own sitter; we have brought the man
    C.women = (an.veilWoman || []).slice(0, 2).map((a, i) => { const k = C.cast('veil' + i, 'mamacona', a.x, a.z, a.yaw, { y: a.y, mood: 'closed', hold: null, off: null }); k.noGravity = true; return k; });
    C.riders = [[an.parley, 'soto', 'black'], [an.parley2, 'hernando', 'grey']].map(([a, c, k]) => { const r = C.rider(c, c, a.x, a.z, WEST, k, { off: null, hold: null }); return r; });
    // the lords: barefoot, a token load on each back, foreheads toward the ground
    C.lords = [[-2.6, -5.2], [-1.15, -5.9], [1.35, -5.7], [2.9, -5.1], [4.2, -6.2], [-4.1, -6.3]].map(([x, z], i) => { const w = W(x, z), k = C.cast('lord' + i, 'inca_noble', w[0], w[2], WEST + (i % 3 - 1) * 0.07, { y: C.floor(w[0], w[2], w[1] + 0.6), stance: 'kneel', hold: null, off: null, mood: 'closed' }); C.look(k, new THREE.Vector3(...W(x, z - 1.2, -1))); const q = P.sack({ c: ['#8a6a44', '#5c3a2a', '#9a8a68'][i % 3] }); q.scale.setScalar(0.42); q.position.set(0, 0.95, -0.26); k.root.add(q); C.made.push(() => q.parent?.remove(q)); return k; });
  },
  async run(C) {
    const b = B(C), a = C.ata, T = b.anchors.throne, E = W(0, -14.4, 3.25), chest = W(0, -14.2, 2.95), ground = new THREE.Vector3(...W(0, -9.6, 0.4));
    // 1. A very long floor, and at the end of it a small square of light with somebody in it.
    await C.take({ from: W(0, 47, 0.55), to: W(0, 38, 0.6), look: W(0, -14, 5.6), lens: 40, dur: 11, tag: 'the floor' });
    // 2. Along the ground, past the backs. The veil is where they are not looking.
    C.shot({ from: W(-5.4, -2.6, 0.85), to: W(-2.2, -2.9, 0.8), look: W(-1.4, -6, 0.95), lookTo: W(0.4, -11, 2.2), lens: 45, dur: 9, dof: C.lords[1], free: true, tag: 'backs' }); await C.wait(4.5); C.rack(W(0, -12, 2.6), 2.2, 3); await C.wait(4.5);
    // 3. The gauze. A shape. It does not move, and neither does anything else.
    await C.take({ from: W(0, -6.6, 1.35), to: W(0, -7.5, 1.4), look: W(0, -14.4, 3.5), lens: 48, dur: 9, free: true, tag: 'the shape' });
    // 4. Two women, as if the cloth were water.
    { const k0 = C.t; C.tick(() => { b.veil(smooth(0, 1, (C.t - k0 - 1) / 7.5)); }); C.amb(null); const w = C.women[0]; if (w) await C.take({ from: at(w, 1.0, 1.55, 1.25), to: at(w, 0.85, 1.4, 1.2), look: at(w, 0, 0.3, 1.25), lens: 65, dur: 3.6, dof: w, free: true, tag: 'the women' });
    // 5. Low, and the light behind him. The cloth goes down past him and he is not changed by it.
      await C.take({ from: W(-0.5, -7.0, 1.5), to: W(-0.3, -7.9, 1.72), look: W(0, -14.4, 3.45), lens: 50, dur: 9, free: true, tag: 'down' }); }
    // 6. A hand. The fringe. He is looking at the ground between them, as one looks at weather.
    C.shade(); const hl = C.light({ x: E[0] + 1.3, y: chest[1] + 0.5, z: E[2] + 1.3 }, { color: '#ffd49a', intensity: 3, range: 3 }); C.go(async () => { await C.wait(4.4); hl?.set?.({ intensity: 0 }); });
    { const B_ = a.human?.bones?.handR, q = new THREE.Vector3(E[0] + 0.4, chest[1] - 0.5, E[2] + 0.16); if (B_?.getWorldPosition) { a.root.updateMatrixWorld(true); B_.getWorldPosition(q); } q.x += 0.05; await C.take({ from: [q.x + 1.25, q.y + 0.34, q.z + 0.5], to: [q.x + 1.15, q.y + 0.3, q.z + 0.42], look: [q.x, q.y, q.z], lens: 100, dur: 4.5, free: true, dof: [q.x, q.y, q.z], tag: 'the hand' }); }
    await C.take({ from: [E[0] + 2.3, E[1] - 0.85, E[2] + 0.75], to: [E[0] + 2.0, E[1] - 0.75, E[2] + 0.65], look: a, lens: 80, dur: 7, free: true, dof: a, frame: [0.12, 0.1], tag: 'not looking' });
    // 7. What he would see if he looked: two wet men on animals, small, with the sun in their faces. Over his shoulder.
    await C.take({ from: [T.x - 2.7, T.y + 1.85, T.z + 0.95], to: [T.x - 2.5, T.y + 1.8, T.z + 0.8], look: W(0, 7, 1.9), lens: 42, dur: 7, free: true, dof: C.riders[0].man, range: 6, tag: 'over him' });
    // 8. He looks.
    C.shot({ from: [E[0] + 2.5, E[1] - 0.28, E[2] + 0.02], to: [E[0] + 1.75, E[1] - 0.16, E[2] + 0.01], look: a, lens: 85, dur: 13, ease: 'settle', free: true, dof: a, frame: [0, 0.06], tag: 'the eyes' }); await C.wait(3.5); C.look(a, new THREE.Vector3(E[0] + 6, E[1] - 0.1, E[2])); C.sfx('drum', { vol: 0.35, rate: 0.6 }); await C.wait(9); void ground;
  },
  end(C) { const b = B(C); b.veil(C.a.lands ?? 1); C.amb('court'); C.a.onEnd?.(C); },
});
// ================================================================ what was lit behind them
export const play_fires = scene({
  id: 'fires', level: 'banos', len: 38, demo: { stage: 'return', args: { black: true } },
  setup(C) { keep(C); C.silence(1.5); C.amb('night_camp'); const b = B(C), g = b.anchors.townGate; C.g = g; C.hide(G.actors.filter(a => /^(piz|martinillo)$/.test(a.id || ''))); C.piz = C.cast('piz', 'pizarro', g.x + 9, g.z - 1.2, EAST, { hold: null, off: null }); C.fl = b.people?.fires || []; if (!C.fl.length) C.fl = [C.fires({ area: { x0: 10, z0: 30, x1: 372, z1: 340 }, count: 500, size: 0.7, lit: false })].filter(Boolean); },
  async run(C) {
    const g = C.g, p = C.piz; for (const f of C.fl) { f.douse?.(); f.ignite?.({ from: { x: 180, z: 20 }, speed: 13, spread: 3 }); }
    // 1. His back, and a great deal of night.
    await C.take({ from: [g.x + 2.5, g.y + 1.55, g.z - 2.6], to: [g.x + 4.2, g.y + 1.6, g.z - 2.2], look: [g.x + 80, g.y + 5, g.z - 6], lens: 40, dur: 12, tag: 'his back' });
    // 2. His face, with them in it.
    await C.take({ from: at(p, -0.9, 1.7, 1.6), to: at(p, -0.75, 1.5, 1.6), look: p, lens: 75, dur: 7, dof: p, frame: [-0.28, 0.1], tag: 'his face' });
    // 3. The marsh has all of them twice.
    C.shot({ from: [-205, 2.2, 205], to: [-196, 30, 214], look: [60, 6, 120], lookTo: [110, 2, 110], lens: 30, dur: 17, ease: 'heavy', tag: 'the plain' }); await C.wait(13); await C.black(1, 3);
  },
  end(C) { C.a.onEnd?.(C); },
});
