// I. THE ISLAND on film. Storm green, sulphur light. Long lenses for hunger, wide ones for how far it is from anywhere.
//   play_island   stage 'wake', after the chapter card, before he may get up     the place, and what it has done (opening)
//   play_alone    stage 'line', once he is over and stands still (the 6 s)      his footprints, the wind, and everybody else. Serves the player's stroke, never draws it
//   play_ship     stage 'tide', after S.tafur_refuses                          the ship tears away; specks on a beach (centrepiece). Lands with boats aboard and the ship 430 m out
//   play_fire     stage 'tide', after S.coda_song                              one fire (closing, ends black)
// Props it borrows: ctx.ship, ctx.boats (L.state.ship / L.state.boats). Without them it brings its own.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { scene, at } from '../game/cinema.js';
import { shoreZ, SPOT } from '../levels/gallo_world.js';
import * as P from '../world/props.js';
const PI = Math.PI, Z = (x, d) => shoreZ(x) + d, LX = SPOT.line[0], LZ = Z(LX, SPOT.line[1]);
const gy = (x, z) => G.world.groundY(x, z), low = (x, z, h) => [x, Math.max(gy(x, z), 0) + h, z];
const SKY = o => ({ reset: true, ...PRESETS.gallo, weather: 'clear', fogFar: 1700, ...o });
const CASTS = ['candia', 'rodelero', 'sailor', 'molina', 'settler', 'ballestero', 'piquero', 'sailor_2', 'arcabucero', 'rodelero', 'sailor', 'rodelero'], IDS = ['candia', 'peralta', 'soraluce', 'molina', 'ribera', 'halcon', 'torre', 'carrion', 'cuellar', 'briceno', 'paz', 'jaren'];
/** the level's cut in the sand has no normals and burns white from a distance: give it some */
const calmLine = C => { const q = C.L.state?.line?.mesh?.geometry; if (q && !q.attributes.normal) { const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a[i * 3 + 1] = 1; q.setAttribute('normal', new THREE.BufferAttribute(a, 3)); } };
/** the twelve who are not Ruiz, loose along the sand, all turned to the sea; level actors if they are there */
function stayers(C) {
  return IDS.map((id, i) => { const x = LX - 9 + i * 1.62 + (i % 3) * 0.5, z = LZ + 2.2 + (i * 7 % 5) * 0.75, own = C.L.actor?.(id); let a; if (own) { a = C.borrow(own); C.mark(a, x, z, PI + (i % 3 - 1) * 0.16); } else a = C.cast('s' + i, CASTS[i], x, z, PI + (i % 3 - 1) * 0.16, { hold: null, off: null, human: { seed: i + 1, hat: null } }); a.anim?.stop?.(0); a.anim?.setStance?.(id === 'jaren' ? 'kneel' : 'relaxed'); return a; });
}
// ================================================================ the place
export const play_island = scene({
  id: 'island', level: 'gallo', len: 28, demo: { stage: 'wake' },
  setup(C) { C.sky({ reset: true, ...PRESETS.gallo, weather: 'clear', deck: 0.9, sunEl: 5, exposure: 1.12, ambI: 1.3, fogFar: 1500, wind: 2 }); C.silence(0.5); C.amb('sea'); C.emit('splash', { x: 60, y: 0.2, z: shoreZ(60) - 2 }, { rate: 2 }); },
  async run(C) {
    // 1. From the water, where nobody is. Rock, rain, a strip of sand, and behind it a wall of green with no door in it.
    await C.take({ from: [-115, 1.3, -137], to: [-96, 1.5, -132], look: [30, 15, 60], lookTo: [22, 13, 60], lens: 38, dur: 7, hand: 1.6, tag: 'from the water' });
    C.sky({ weather: 'rain', exposure: 1.3, ambI: 1.6 });
    // 2. Crosses. There are nine; the sand has room for more.
    { const x = -78; await C.take({ from: low(x + 4.5, Z(x + 4.5, 18.5), 0.5), to: low(x + 2.6, Z(x + 2.6, 18.5), 0.55), look: [x - 4.5, gy(x - 4, Z(x - 4, 21)) + 0.8, Z(x - 4, 21)], lens: 45, dur: 4.5, dof: [x, 3, Z(x, 21)], range: 3, tag: 'nine' }); }
    // 3. The camp of eighty men, asleep or trying.
    { const s = SPOT.shelters; [[-39.5, 20.5, -1.2, 'sit', 'rodelero'], [-36.8, 21.4, 2.6, 'sit', 'sailor'], [-35.2, 19.6, -2.6, 'crouch', 'jinete'], [-31.6, 21.2, 2.2, 'sit', 'settler'], [-29.4, 20.2, -2.9, 'sit', 'piquero'], [-27.5, 21.8, 2.9, 'relaxed', 'rodelero']].forEach(([x, d, yaw, stance, c], i) => C.cast('camp' + i, c, x, Z(x, d), yaw, { stance, hold: null, off: null, mood: 'grief', human: { seed: 30 + i, hat: null } })); C.fire({ x: -37.6, y: gy(-37.6, Z(-37.6, 20)) + 0.05, z: Z(-37.6, 20) }, { size: 0.7, light: true });
      await C.take({ from: low(-43, Z(-43, 14.5), 1.0), to: low(-34, Z(-34, 14), 1.05), look: low(-37, Z(-37, 21), 0.75), lookTo: low(-28, Z(-28, 21), 0.8), lens: 40, dur: 6.5, tag: 'camp' }); void s; }
    C.sky({ weather: 'clear', deck: 0.9, exposure: 1.12, ambI: 1.35 });
    // 4. Up through the rain: how small a piece of sand it is, and how large a thing stands behind it.
    await C.take({ from: [-14, 7, -58], to: [-30, 61, -167], look: [-8, 3, 12], lookTo: [40, 14, 60], lens: 30, dur: 10, ease: 'heavy', free: true, tag: 'how small' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ he steps over alone
export const play_alone = scene({
  id: 'alone', level: 'gallo', len: 17, demo: { stage: 'line', player: { x: LX, z: LZ + 2, yaw: PI } },
  setup(C) { calmLine(C); C.silence(0.2); const p = G.player; C.h = p ? C.borrow(p) : C.hero(LX, LZ + 2, PI); C.look(C.h, null); },
  async run(C) {
    const h = C.h, x = h.pos.x, z = h.pos.z, y = h.pos.y;
    // 1. Above: one man on one side.
    await C.take({ from: [x + 0.2, y + 15, z - 2.6], to: [x + 0.2, y + 19, z - 3.4], look: [x, y, z - 2.7], lookTo: [x, y, z - 3.5], lens: 35, dur: 5, free: true, tag: 'above' });
    // 2. From the sea's side, through the legs of the company. A wall of trees behind him, and nobody else.
    await C.take({ from: low(x + 3.2, LZ - 7.5, 0.5), to: low(x + 2.7, LZ - 7.2, 0.52), look: [x - 0.3, y + 1.7, z], lens: 62, dur: 6, dof: h, tag: 'nobody else' });
    // 3. What he is looking at.
    await C.take({ from: at(h, -0.75, -1.6, 1.72), to: at(h, -0.6, -1.45, 1.7), look: [x + 4, 1.4, z - 26], lens: 42, dur: 6, free: true, tag: 'what he sees' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ the ship
export const play_ship = scene({
  id: 'ship', level: 'gallo', len: 64, demo: { stage: 'tide' },
  setup(C) {
    const st = C.L.state || {}, a = C.a; C.sky(SKY({ sunEl: 5, exposure: 1.02, ambI: 1.15, wind: 5.5, deck: 0.9 })); C.silence(1); C.amb('sea');
    let ship = a.ship || st.ship; if (!ship) { ship = P.caravel({ sails: 'full' }); C.prop(ship, 6, -92, 2, 0); } const boats = a.boats || st.boats || SPOT.boats.map(([x, d, ry]) => C.prop(P.longboat({ oars: true }), x, Z(x, d), PI + ry, 0.05)); Object.assign(C, { ship, boats });
    for (const o of [ship, ...boats]) { const s = { p: o.position.clone(), r: o.rotation.clone(), v: o.visible }; C.made.push(() => { o.position.copy(s.p); o.rotation.copy(s.r); o.visible = s.v; }); o.visible = true; }
    C.hide(['ruiz', 'tafur', 'sick1', 'sick2', 'sick3', 'tender'].map(i => C.L.actor?.(i)));
    calmLine(C); C.men = stayers(C); const p = G.player; C.h = p ? C.borrow(p) : C.cast('hero', 'pizarro_1527', LX, LZ + 1, PI); C.mark(C.h, LX - 1.6, LZ + 1.3, PI); C.h.anim?.setStance?.('relaxed');
    const S = C.S_ = { x: 6, z: -92, yaw: 2, v: 0, heel: 0.03, b: 0, bv: 0 }; C.tick((dt, t) => { S.x += Math.sin(S.yaw) * S.v * dt; S.z += Math.cos(S.yaw) * S.v * dt; S.b = clamp(S.b + S.bv * dt); ship.position.set(S.x, 0.35 * Math.sin(t * 0.7), S.z); ship.rotation.set(0.045 * Math.sin(t * 0.85), S.yaw, S.heel + 0.025 * Math.sin(t * 0.6)); boats.forEach((b, i) => { const k = S.b; b.position.set(lerp(SPOT.boats[i][0], S.x + (i - 1) * 8, k), 0.1 + 0.16 * Math.sin(t * 1.1 + i * 2), lerp(shoreZ(0) - 3, S.z + 11, k)); b.rotation.x = 0.06 * Math.sin(t * 1.5 + i); b.visible = k < 0.97; }); });
    C.wake = 0; C.tick(dt => { if (!C.wake) return; C.acc = (C.acc || 0) + dt * 14 * C.wake; while (C.acc > 1) { C.acc--; const s = C.rng() < 0.5 ? -1 : 1, f = 8 - C.rng() * 15; C.burst('splash', { x: S.x + Math.sin(S.yaw) * f + Math.cos(S.yaw) * 3.1 * s, y: 0.3, z: S.z + Math.cos(S.yaw) * f - Math.sin(S.yaw) * 3.1 * s }, { n: 4, size: 2.4, far: 400 }); } });
    C.sail = (x, z, yaw, v, heel = 0.1) => Object.assign(S, { x, z, yaw, v, heel });
  },
  async run(C) {
    const S = C.S_, h = C.h, ship = C.ship;
    // 1. The boats are already small. Nobody on the sand is waving.
    S.b = 0.34; S.bv = 0.012; await C.take({ from: low(LX + 6.5, LZ + 9.5, 1.25), to: low(LX + 4.6, LZ + 9.2, 1.3), look: [3, 2.6, -40], lens: 42, dur: 9, tag: 'their backs' });
    // 2. Thirteen, from the last boat. It rises and falls; they do not.
    S.b = 0.55; S.bv = 0.014; await C.take({ from: [3, 1.5, -52], to: [3.4, 1.55, -56], look: [LX, 3.1, LZ + 3], lens: 135, dur: 7, hand: 5, free: true, tag: 'from the boat' });
    // 3. Canvas. A ship does not say goodbye; it leans.
    S.b = 1; C.sail(-58, -150, 1.25, 7.5, 0.17); C.wake = 1; C.music('lament', 3);
    await C.take({ from: [-8, 0.95, -116], to: [-6, 1.2, -114], look: { of: ship, off: [0, 7.5, 2] }, lens: 28, dur: 9, lag: 0.25, hand: 3, free: true, tag: 'canvas' });
    // 4. Him.
    await C.take({ from: at(h, -1.25, 1.75, 1.5), to: at(h, -1.05, 1.5, 1.52), look: h, lens: 70, dur: 6.5, dof: h, frame: [-0.3, 0.1], free: true, tag: 'him' });
    // 5. Over the stern: the sand goes, then the trees, and the thing behind the trees does not.
    C.sail(2, -150, PI - 0.2, 6.5, 0.12); await C.take({ from: { of: ship, off: [3.4, 7.2, 1] }, to: { of: ship, off: [3.0, 7.4, 0.4] }, look: [LX, 6, LZ + 10], lens: 48, dur: 8.5, hand: 2, free: true, tag: 'over the stern' });
    // 6. The long one. It starts where you could count them.
    C.sky({ sunI: 2.3, ambI: 1.3, deck: 0.55, cloudShadow: 0, sunEl: 9 }); C.sail(20, -74, PI - 0.1, 6.2, 0.15); C.men.forEach((a, i) => C.mark(a, LX - 11 + i * 2, shoreZ(LX) + 5.2 + (i * 7 % 5) * 0.5, PI)); C.mark(h, LX - 0.4, shoreZ(LX) + 3.6, PI);
    C.shot({ path: [[LX - 1, 3.2, LZ - 15], [LX - 3, 7, LZ - 34], [LX - 10, 20, LZ - 90], [LX - 20, 34, LZ - 150], [LX - 30, 52, LZ - 215]], look: [[LX, 2.2, LZ - 4], [LX, 2, LZ - 6], [LX + 4, 0, LZ - 20], [LX + 12, 0, LZ - 60]], lens: 30, dur: 19, ease: 'in', free: true, tag: 'specks' }); await C.wait(19);
    // 7. Their side of it. A sail the size of a tooth.
    C.men.forEach((a, i) => C.mark(a, LX - 9 + i * 1.62 + (i % 3) * 0.5, LZ + 2.2 + (i * 7 % 5) * 0.75, PI)); C.mark(h, LX - 1.6, LZ + 1.3, PI); C.sky(SKY({ sunEl: 5, exposure: 1.02, ambI: 1.15, wind: 5.5, deck: 0.9 }));
    C.wake = 0; C.silence(3); C.sail(38, -560, PI - 0.1, 5, 0.06); await C.take({ from: low(LX + 1.2, LZ + 12.5, 1.5), to: low(LX + 1, LZ + 11.6, 1.5), look: [8, 7.5, -200], lens: 34, dur: 7, tag: 'a tooth' });
  },
  end(C) { const { ship, boats } = C; if (ship?.parent) { ship.visible = true; ship.position.set(40, 0, -430); ship.rotation.set(0, PI - 0.25, 0); } for (const b of boats || []) b.visible = false; for (const id of ['ruiz', 'tafur']) { const a = C.L.actor?.(id); if (a) { a.ghost = true; a.root.visible = false; } } C.a.onEnd?.(C); },
});
// ================================================================ one fire
export const play_fire = scene({
  id: 'fire', level: 'gallo', len: 34, demo: { stage: 'tide', args: { black: true } }, defaults: { fire: { x: -26, d: 17.5 } },
  setup(C) {
    calmLine(C); const fx = C.a.fire.x, fz = C.a.fire.z ?? Z(fx, C.a.fire.d); C.f = { x: fx, y: gy(fx, fz), z: fz }; C.sky(SKY({ sunEl: -9, exposure: 0.62, sunI: 0.06, ambI: 0.42, fogFar: 1100, stars: 0, wind: 1.5 })); C.silence(2); C.amb('sea');
    if (C.L.state?.ship) C.hide(C.L.state.ship); C.fire({ x: fx, y: C.f.y + 0.15, z: fz }, { size: 1.5, light: true }); C.men = stayers(C); C.men.forEach((a, i) => { const k = i * 0.52; C.mark(a, fx + Math.cos(k) * 2.7, fz + Math.sin(k) * 2.3, 0); a.yaw = Math.atan2(fx - a.pos.x, fz - a.pos.z); a.anim?.setStance?.(i % 3 ? 'sit' : 'relaxed'); });
    const p = G.player; if (p) { C.h = C.borrow(p); C.mark(p, fx - 3.3, fz - 2.6, 0.9); p.anim?.setStance?.('relaxed'); }
  },
  async run(C) {
    const f = C.f;
    // 1. Where the line was. The water has been up and gone back.
    await C.take({ from: low(LX + 7, LZ - 1.5, 0.32), to: low(LX + 4, LZ - 1.2, 0.34), look: [f.x, f.y + 0.9, f.z], lens: 45, dur: 9, tag: 'where the line was' });
    // 2. Twelve men and the one they are looking at.
    await C.take({ from: [f.x + 6.8, f.y + 1.0, f.z - 4.5], to: [f.x + 5.6, f.y + 1.05, f.z - 4.6], look: [f.x - 0.8, f.y + 0.95, f.z], lens: 48, dur: 8, tag: 'round it' });
    // 3. And what is round that.
    C.shot({ from: [f.x + 4, 5, f.z - 34], to: [f.x + 46, 88, f.z - 300], look: [f.x, f.y + 1, f.z], lookTo: [f.x + 34, 22, f.z + 60], lens: 32, dur: 18, ease: 'heavy', free: true, tag: 'round that' });
    C.go(async () => { const s0 = { ...SKY({ sunEl: -9 }) }; for (const [w, k] of [[8.2, 1], [0.16, 0], [0.12, 0.7], [0.2, 0], [3.6, 0.5], [0.15, 0]]) { await C.wait(w); C.sky({ exposure: 0.62 + k * 0.9, ambI: 0.42 + k * 0.5 }); } void s0; }); await C.wait(14); await C.black(1, 3.5);
  },
  end(C) { C.a.onEnd?.(C); },
});
void THREE; void smooth;
