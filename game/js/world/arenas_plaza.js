// CAJAMARCA, 16 November 1532: the colossal white plaza, a sea of red and gold round one litter, guns, dust, and the wall that goes down under the crush.
// Local frame = the plaza's own (monuments cajamarcaPlaza): origin centre of the square, EAST +X (processional gate, usnu, the army's plain), WEST -X (the halls where the Spaniards hide, the 46 m sunset gate), north -Z.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { noise2, fbm, ridged } from '../core/noise.js';
import { Arena, makePlan, loadRocks, rockField, planted, smoke, airborne, sparks, dustFront, repeat, V3, PI, P2 } from './arenas_kit.js';
import * as MO from './monuments.js';
import * as IN from './inca.js';
import * as P from './props.js';
const W_ = 230, D_ = 220, X = W_ / 2, DE = D_ * .33, F = .12;
/** half-width of the open floor at x (the halls slant in toward the east gate) */
export const plazaHalf = x => lerp(D_ / 2, DE / 2, clamp((x + X - 17) / (W_ - 34))) - 1.5;
const inside = (x, z, m = 0) => Math.abs(x) < X - 2 - m && Math.abs(z) < plazaHalf(x) - m;
export function planPlaza(o = {}) {
  const deg = (o.ry || 0) * 180 / PI;
  return makePlan(o, {
    hx: 350, hz: 240, blend: 40,
    field(x, z) { const d = Math.max(Math.abs(x + 10) - 168, Math.abs(z) - 150, 0), t = smooth(2, 46, d); let h = -.04 + t * (1.3 * fbm(x / 34, z / 34, 3) - .9); h += smooth(215, 350, x) * 26 * (.7 + .5 * fbm(x / 80, z / 60, 2)); h += smooth(170, 240, Math.abs(z)) * 46 * (.55 + .7 * ridged(x / 110, z / 110, 3)); h += smooth(-190, -330, x) * 60 * (.6 + .6 * ridged(x / 90 + 3, z / 90, 3)); return h; },
    paint(x, z, h, sl) { const f = smooth(.35, .6, fbm(x / 6, z / 19, 2) * .5 + .5); return { grass: 0, dry: .55 + .3 * f, dirt: .6 - .3 * f, path: 0, rock: smooth(.4, .7, sl) }; },
    terrainOpts: { palette: 'gold', grass: false, far: [{ kind: 'andes', height: 1.25, snow: .3, heroes: 7 }] },
    // white-hot noon: the sun stands over the east gate, so the whole sea of people is back-lit through its own dust
    sky: { preset: 'cajamarca_noon', sunAz: 104 + deg, sunEl: 44, dust: .3, dustH: 34, shafts: .7, wind: .8, fogNear: 90, fogFar: 3600 },
    night: { preset: 'cajamarca_night', moonAz: 70 + deg, moonEl: 34, moonSize: 1.5 },
    dusk: { preset: 'cajamarca_dusk', sunAz: 268 + deg, sunEl: 5.5, dust: .95, shafts: 1, sunSize: 2.4 },
  });
}
/**
 * arenaCajamarcaPlaza(L, {x,y,z,ry, plan, fill:'full'|'empty'|'after', fires:false}) -> Arena
 * anchors: start (Pizarro's door, west), litter, valverde, usnuTop, usnuFoot, cannon[4], eastGate, westGate, breach, breachOut, horse[4] (hall doors the cavalry bursts from), door[8], alley[2], circle[4] (fire bowls), plain
 * crowds: court (lords round the litter) bearers singers host (the sea) crush (packed against the wall) army (on the plain) tents | horse after charge()
 * events: procession(dur) | hush() | guns() | charge() | panic() | collapseWall() -> Promise | tipLitter() | smokeStage(0 clear,1 gunsmoke,2 dust,3 blood dusk) | duotone(bool) | night() | flood() the crowd pours out through the breach
 */
export async function arenaCajamarcaPlaza(L, o = {}) {
  const plan = o.plan || planPlaza(o), A = new Arena('plaza', L, plan), rocks = await loadRocks(), R = rng(61), q = G.quality, fill = o.fill || 'full';
  // ---- the square itself
  const pz = MO.cajamarcaPlaza({ w: W_, d: D_ }); A.put(pz, 0, 0, 0, 0); const UA = pz.userData.anchors || {};
  const wallM = pz.getObjectByName('breachWall'), rubM = pz.getObjectByName('rubble'), br = wallM.parent, bA = { x: br.position.x, z: br.position.z, ry: br.rotation.y }, nx = Math.sin(bA.ry), nz = Math.cos(bA.ry), out = nx * bA.x + nz * bA.z > 0 ? 1 : -1; rubM.scale.z = out;
  A.mark('breach', { x: bA.x - nx * out * 5, z: bA.z - nz * out * 5, y: F, yaw: Math.atan2(nx * out, nz * out) }); A.mark('breachOut', { x: bA.x + nx * out * 16, z: bA.z + nz * out * 16, yaw: Math.atan2(nx * out, nz * out) });
  for (const [n, x, z, yaw] of [['start', -X + 6, -26, PI / 2], ['litter', 1, 0, -PI / 2], ['valverde', -5, 4, PI / 2], ['eastGate', X - 4, 17, -PI / 2], ['westGate', -X + 8, 0, PI / 2], ['plain', X + 60, 17, PI / 2]]) A.mark(n, { x, z, y: F, yaw });
  for (const s of [-1, 1]) for (const x of [-62, -18, 26, 70]) { A.mark('door', { x, z: s * (plazaHalf(x) - 1), y: F, yaw: s > 0 ? PI : 0 }); if (x === -18 || x === 26) A.mark('horse', { x, z: s * (plazaHalf(x) - 3), y: F, yaw: s > 0 ? PI : 0 }); }
  for (const k of ['usnuTop', 'usnuFoot', 'cannon', 'alley']) for (const v of [].concat(UA[k] || [])) A.mark(k, { ...v });
  // ---- the litter, its canopy of macaw feathers, fire bowls on the circle of the sun
  const lit = IN.litter({ grand: true }), LT = new THREE.Group(); LT.add(lit); A.add(LT, 1, F + .02, 0, -PI / 2); A.litter = LT; const lc = A.col({ type: 'box', x: 1, y: F, z: 0, w: 3.2, h: 2.1, d: 11, ry: -PI / 2, tag: 'litter' });
  for (const [x, z, r] of [[7, 6.5, 3.4], [7, -6.5, 3.4], [-6, -8, 2.6]]) A.add(MO.featherCanopy({ r, h: 5.6 + r * .4, seed: x + z | 0 }), x, F, z, R() * 6);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, x = 1 + Math.sin(a) * 14, z = Math.cos(a) * 14; A.put(MO.fireBowl({ r: 1.25, h: 1.7, lit: !!o.fires }), x, z, 0, F); A.mark('circle', { x, z, y: F }); A.hide(x, z, 1.5, 1.7, F); }
  for (const v of (A.anchors.cannon || []).slice(0, 2)) { const [a, b] = plan.local(v.x, v.z); A.put(P.falconet({}), a, b, -PI / 2, v.y - A.y); }
  // ---- what ten thousand people drop when they run: the west half is a field of it
  const drop = (n, x0, x1, f) => Array.from({ length: n }, () => { let x, z; do { x = lerp(x0, x1, R()); z = (R() * 2 - 1) * plazaHalf(x); } while (!inside(x, z, 3) || Math.hypot(x - 1, z) < 5); return f(x, z); });
  A.add(planted('spear_inca', drop(26, -70, 40, (x, z) => [x, F, z, R() * 6, .25 + R() * .5]), { sink: .05 })); A.add(planted('champi', drop(30, -80, 60, (x, z) => [x, F, z, R() * 6, (R() - .5) * .4]), { flat: true })); A.add(planted('shield_inca', drop(22, -80, 60, (x, z) => [x, F - .02, z, R() * 6, (R() - .5) * .3]), { flat: true })); A.add(planted('kero', drop(18, -50, 30, (x, z) => [x, F, z, R() * 6, (R() - .5) * .5]), { flat: true })); A.add(planted('huaraca', drop(16, -60, 50, (x, z) => [x, F, z, R() * 6, 0]), { flat: true }));
  { const ob = MO.clothSheet({ w: 1.6, len: 2.6, color: '#c8102e', amp: 0, fringe: true }); ob.rotation.x = -PI / 2; const g2 = new THREE.Group(); g2.add(ob); A.add(repeat(g2, drop(34, -84, 70, (x, z) => [x, F + .04, z, .7 + R() * .9, R() * 6, (R() - .5) * .08]), false)); }
  A.add(rockField(rocks, 'pebbles', drop(40, -100, 100, (x, z) => [x, F - .03, z, .6 + R(), R() * 6]), { tint: '#e2c49a', shadow: false }));
  // ---- people
  const sp = [1.6, 1.3, 1.1][q], wp = (x, z, yaw, y) => ({ ...A.W(x, z), y: y == null ? undefined : A.y + y, yaw: A.yaw(yaw) }), funnel = p => { const [a, b] = plan.local(p.x, p.z), w = A.W(a + 250, 17 + (b - 17) * .1); return { ...p, x: w.x, z: w.z }; }, start = l => fill === 'empty' ? l.map(funnel) : l, home = {};
  const grid = (x0, x1, s, ok, yaw = -PI / 2) => { const l = []; for (let x = x0; x < x1; x += s) for (let z = -plazaHalf(x) + 3; z < plazaHalf(x) - 3; z += s) if (ok(x, z)) l.push(wp(x + (R() - .5) * .3, z + (R() - .5) * .3, yaw + (R() - .5) * .25)); return l; };
  const lane = (x, z) => Math.abs(z) < 3.2, blockGap = (x, z) => ((x - 16) % 17 + 17) % 17 < 2.1 || ((z + 200) % 19) < 2.1;
  const mk = (id, spec, list) => { home[id] = list; A.crowd(id, c => fill === 'after' && id !== 'army' && id !== 'tents' ? null : c.add({ ...spec, positions: start(list).map(p => ({ ...p })), ground: spec.ground ?? (A.y + F) })); };
  mk('court', { kind: 'inca_noble', anim: 'idle', drill: .4 }, Array.from({ length: [110, 170, 230][q] }, (_, i) => { const a = i * 2.399, r = 4.6 + 9.5 * Math.sqrt((i + .5) / 230), x = 1 + Math.cos(a) * r * 1.25, z = Math.sin(a) * r; return Math.abs(z) < 1.9 && Math.abs(x - 1) < 6.6 ? null : wp(x, z, -PI / 2 + (R() - .5) * .5); }).filter(Boolean));
  mk('bearers', { kind: 'inca_guard', anim: 'guard', drill: 1, livery: 'indigo', weapon: 'none' }, [-1, 1].flatMap(s => Array.from({ length: 12 }, (_, i) => wp(1 + (i - 5.5) * .92, s * 1.45, -PI / 2))).concat([-1, 1].flatMap(s => Array.from({ length: 12 }, (_, i) => wp(1 + (i - 5.5) * .92, s * 2.3, -PI / 2)))));
  mk('singers', { kind: 'singer', anim: 'sing', drill: .95 }, grid(-36, -15, sp * 1.05, (x, z) => Math.abs(z) < 26 && !lane(x, z) && ((z + 100) % 13) > 1.6));
  mk('host', { kind: 'inca_servant', livery: ['crimson', 'singer', 'lord_gold', 'chequer_red', 'crimson', 'ochre'], anim: 'idle', drill: .3, mantle: .6, jitter: .3 }, grid(16, 84, sp, (x, z) => !lane(x, z) && ((x - 34) / 50) ** 2 + (z / (plazaHalf(x) - 7)) ** 2 < 1 && Math.hypot(x - 81, z + 19) > 22));
  mk('crush', { kind: 'commoner', livery: ['crimson', 'ochre', 'chequer_red', 'earth2'], anim: 'idle', drill: .1 }, Array.from({ length: [150, 260, 380][q] }, () => { const u = (R() * 2 - 1) * 9, v = 1 + R() * R() * 15; return wp(bA.x - nx * out * v - nz * u, bA.z - nz * out * v + nx * u, Math.atan2(nx * out, nz * out) + (R() - .5) * .6); }));
  // the plain beyond the gate: blocks of the army standing in the sun, and the white city of tents on the slope
  const armyL = []; { const n = [600, 1200, 2200][q], bw = 26; for (let i = 0; armyL.length < n && i < 200; i++) { const bx = X + 44 + (i % 5) * 34 + (i / 5 | 0) % 2 * 9, bz = -118 + (i / 5 | 0) * 33; if (bz > 130) break; if (Math.abs(bz + 13 - 17) < 12) continue; for (let a = 0; a < bw; a += 1.45) for (let b = 0; b < 26; b += 1.45) if (armyL.length < n) { const w = A.W(bx + a, bz + b); armyL.push({ x: w.x, z: w.z, yaw: A.yaw(-PI / 2) }); } } }
  home.army = armyL; A.crowd('army', c => c.add({ kind: 'inca_army', positions: armyL, anim: 'guard', drill: 1, banners: 40, livery: ['crimson', 'bone', 'ochre', 'chequer_red'] }));
  A.crowd('tents', c => c.add({ kind: 'tent_row', positions: Array.from({ length: [260, 480, 760][q] }, (_, i) => { const w = A.W(X + 215 + (i % 40) * 3.6 * (1 + (i / 40 | 0) * .02) * 0 + (i / 40 | 0) * 7.5 + (R() - .5), -200 + (i % 40) * 10.2 + (R() - .5) * 2); return { x: w.x, z: w.z, yaw: A.yaw(PI / 2) }; }) }));
  if (o.fires) { A.crowd('bowls', c => c.fires({ positions: A.anchors.circle.map(p => ({ x: p.x, z: p.z, y: p.y + 1.75, size: 1.5 })), hearth: false, light: true })); A.burn(A.anchors.circle.map(p => { const [a, b] = plan.local(p.x, p.z); return [a, F + 2.2, b, 1.3]; })); A.lights(q ? 3 : 2, { power: 80, dist: 30 }); }
  // ---- air: gunsmoke that hangs white in the sun, then the dust of the stampede that turns the day to copper
  const wf = (x, z, y, ...r) => { const w = A.W(x, z, y); return [w.x, w.y, w.z, ...r]; }, ut = A.anchors.usnuTop?.[0], ul = ut ? plan.local(ut.x, ut.z) : [81, -19];
  const gun = A.air(smoke([wf(ul[0] - 4, ul[1] - 5, 9, 2.6, 30, .85, 0), wf(ul[0] - 4, ul[1] + 5, 9, 2.4, 26, .8, 0), ...[-62, -18, 26].flatMap(x => [-1, 1].map(s => wf(x, s * (plazaHalf(x) - 2), 2, 2.2, 20, .7, 0))), wf(-X + 10, -26, 2, 2.2, 22, .7, 0), wf(-X + 10, 26, 2, 2.2, 22, .7, 0)], { puffs: q ? 14 : 8, color: '#f1ece4', lean: .7, rise: 2.1, soft: 1.4 }));
  const dustC = A.air(smoke([[30, -30], [52, 22], [74, -8], [40, 44], [92, 14], [64, -38], [18, 14], [-20, -30], [-34, 24], [100, -30], [10, -52], [-60, 0]].map(([x, z], i) => wf(x, z, .5, 7 + i % 3 * 2, 26 + i % 4 * 7, .62, 0)), { puffs: q ? 12 : 7, color: '#e2b98a', lean: .55, rise: 1.5, spread: 1.5, soft: 1.8, order: 7 }));
  const dustA = A.air(airborne('dust', { n: 900, size: 60, alpha: .55, color: '#ffd9a8', gain: 1.1 })), front = A.air(dustFront({ n: q ? 150 : 80, color: '#e6c092' })), sp2 = A.air(sparks([wf(ul[0] - 5, ul[1], 9.4, 1.5, 6)], { per: 30, color: [8, 4, 1.2], speed: 2.2 })); A.tick(dt => front.userData.update(dt));
  let st = o.stage ?? 0, gA = 0, dA = 0; const ST_ = [[0, .08, .3], [1, .22, .42], [.75, 1, .7], [.45, 1, .95]];
  A.tick(dt => { const t = ST_[st], k = Math.min(1, dt * .45); gA += (t[0] - gA) * k; dA += (t[1] - dA) * k; gun.userData.set(gA); dustC.userData.set(dA * .95); dustA.userData.set(.15 + dA * .85); sp2.userData.set(gA > .5 && st === 1 ? 1 : 0); });
  /** 0 clear noon | 1 gunsmoke | 2 the dust of the stampede | 3 blood-orange dusk over the dead */
  A.smokeStage = (n, dur = 6) => { st = clamp(n | 0, 0, 3); if (n === 3) G.sky.tween(plan.dusk, dur); else G.sky.tween({ dust: ST_[st][2], shafts: .7 + .1 * st }, dur); return A; };
  A.duotone = (on = true, dur = 1.2) => { G.pipeline?.duotone?.(on ? { keep: ['red', 'gold'], amount: 1, dur } : null); return A; }; A.night = () => { G.sky.set(plan.night); return A; };
  // ---- events
  const all = ['court', 'bearers', 'singers', 'host', 'crush'], each = (ids, f) => { for (const k of ids) if (A.crowds[k]) f(A.crowds[k], k); };
  A.procession = (speed = 1.5) => Promise.all(all.map(k => { const h = A.crowds[k], H = home[k]; if (!h) return 0; h.setAnim('march'); return h.moveTo((i, p) => H[i] || p, speed, { stagger: .4 }).then(() => h.setAnim(k === 'singers' ? 'sing' : k === 'bearers' ? 'guard' : 'idle')); }));
  A.hush = () => { const c = A.at('litter'); each(['singers', 'host', 'court'], h => h.setAnim('idle', { from: { x: c.x, z: c.z }, speed: 40 })); G.crowd.gaze?.({ x: A.at('start').x, z: A.at('start').z }, { radius: 400, amount: .6 }); return A; };
  A.guns = () => { A.smokeStage(1, 3); G.pipeline?.flash?.('#fff4d8', .18); G.director?.shake?.(.5); G.audio?.sfx?.('falconet', { pos: A.at('usnuTop') }); for (const [x, z, dx, dz] of [[ul[0] - 5, ul[1] - 5, -1, .2], [ul[0] - 5, ul[1] + 5, -1, -.2]]) { const w = A.W(x, z, 9.2); front.userData.burst(w.x, w.y, w.z, { dir: [dx * A.c + dz * A.s, .05, -dx * A.s + dz * A.c], speed: 16, size: 2.2, n: 14, width: 2, spread: .5, life: 6, alpha: .9, rise: .5 }); } A.after(.5, () => G.audio?.sfx?.('arquebus', { pos: A.at('door', 2) })); return A; };
  A.charge = (speed = 9) => { const c = A.at('litter'), H = A.at.bind(A), pos = [0, 1, 2, 3].flatMap(i => { const a = A.anchors.horse[i]; return Array.from({ length: 6 }, (_, j) => ({ x: a.x + Math.cos(a.yaw) * (j - 2.5) * 1.5, z: a.z - Math.sin(a.yaw) * (j - 2.5) * 1.5, yaw: a.yaw })); }); A.crowds.horse?.remove?.(); const h = A.crowds.horse = G.crowd.add({ kind: 'horseman', positions: pos, ground: A.y + F }); G.audio?.sfx?.('horse_gallop', { pos: c }); return h.moveTo((i, p) => ({ x: c.x + (p.x - c.x) * -.55 + (i % 6 - 2.5) * 2, z: c.z + (p.z - c.z) * -.55, yaw: p.yaw }), speed); };
  let open = false; const pk = [bA.x - nx * out * 9, bA.z - nz * out * 9], free = (x, z) => { if (inside(x, z, .8) || Math.abs(x) > X + 9 || Math.abs(z) > plazaHalf(x) + 24) return true; if (x > X - 12 && Math.abs(z - 17) < 6.5) return true; const dx = x - bA.x, dz = z - bA.z, v = -(dx * nx + dz * nz) * out, u = dx * nz - dz * nx; if (Math.hypot(x - pk[0], z - pk[1]) < 15 && (v > .9 || open && Math.abs(u) < 7)) return true; return v < -1 && Math.abs(u) < 30 && v > -40; }, block = (wx, wz) => { const [a, b] = plan.local(wx, wz); return !free(a, b); }; A.passable = (wx, wz) => !block(wx, wz);
  A.panic = () => { const c = A.at('litter'), b = A.at('breach'), e = A.at('eastGate'); if (st < 2) A.smokeStage(2, 8); each(['singers', 'host', 'crush'], (h, k) => h.scatterFrom(c.x, c.z, { speed: k === 'crush' ? 1.2 : 4.4, exits: [{ x: b.x, z: b.z, r: 3 }], vanish: false, panic: .6, spread: 26, block })); A.crowds.court?.setAnim('panic', { spread: 2 }); G.audio?.sfx?.('crowd_panic', { pos: c }); A.state.panic = true; return A; };
  let fallT = -1, bc = null, done = null; const findCol = () => (pz.userData.world || []).find(c => c.tag === 'breach' && A.cols.includes(c)) || bc;
  /** the mud wall leans, holds, and goes over with everyone on it. Resolves when the way is open. */
  A.collapseWall = () => { if (fallT >= 0 || open) return Promise.resolve(A); fallT = 0; G.audio?.sfx?.('crowd_roar', { pos: A.at('breach') }); return new Promise(r => { done = r; }); };
  A.tick(dt => { if (fallT < 0) return; const was = fallT; fallT += dt; const T1 = 2.2, T2 = 3.5, w0 = A.W(bA.x, bA.z, F);
    if (fallT < T1) { wallM.rotation.x = out * (.05 * smooth(0, T1, fallT) + .006 * Math.sin(fallT * 31)); if (((was * 5) | 0) !== ((fallT * 5) | 0)) front.userData.burst(w0.x + (R() - .5) * 12 * nz, w0.y + 4.5, w0.z + (R() - .5) * 12 * nx, { n: 2, size: .9, speed: 1.5, dir: [0, -1, 0], life: 2.5, alpha: .6, width: 1 }); }
    else if (fallT < T2) { const t = (fallT - T1) / (T2 - T1); wallM.rotation.x = out * (.05 + 1.5 * t * t * t); wallM.position.y = -.5 * t * t; }
    if (was < T2 && fallT >= T2) { pz.userData.breach(); const c = findCol(); if (c) { G.world.remove(c); bc = c; } open = true; wallM.rotation.x = 0; wallM.position.y = 0; G.director?.shake?.(.9); G.audio?.sfx?.('block', { pos: w0 }); const d = [nx * out * A.c + nz * out * A.s, .12, -nx * out * A.s + nz * out * A.c];
      front.userData.burst(w0.x, w0.y + .5, w0.z, { dir: d, speed: 15, size: 6, n: 50, width: 18, yaw: A.yaw(bA.ry), spread: .9, life: 11, alpha: .95, rise: .7 }); front.userData.burst(w0.x, w0.y + .5, w0.z, { dir: d.map(v => -v * .5), speed: 7, size: 3.6, n: 22, width: 16, yaw: A.yaw(bA.ry), spread: 1.2, life: 9, alpha: .9, rise: .9 }); A.flood(); done?.(A); done = null; }
    if (fallT > T2 + 14) fallT = -1; });
  /** everyone still in the square runs for the gap and out on to the plain */
  A.flood = () => { const b = A.at('breachOut'); each(['crush', 'host', 'singers'], (h, k) => h.scatterFrom(A.at('litter').x, A.at('litter').z, { speed: 5, exits: [{ x: b.x, z: b.z, r: 5 }], vanish: true, panic: .7, spread: 400, block })); return A; };
  let tip = -1; A.tipLitter = () => { if (tip < 0) tip = 0; A.crowds.bearers?.setAnim('panic', { spread: 3 }); return A; }; A.tick(dt => { if (tip < 0 || tip > 3) return; tip += dt; const t = smooth(0, 3, tip); LT.rotation.z = .42 * t * t; LT.position.y = F + .02 - .75 * t; });
  A.onReset(() => { fallT = -1; tip = -1; LT.rotation.z = 0; LT.position.y = F + .02; wallM.visible = true; rubM.visible = false; wallM.rotation.x = 0; wallM.position.y = 0; if (open && bc) { G.world.remove(bc); const [a, b] = [bA.x, bA.z]; bc = A.col({ type: 'box', x: a, y: 0, z: b, w: 16, h: 5.4, d: 1.6, ry: bA.ry, tag: 'breach' }); (pz.userData.world ||= []).push(bc); } open = false; st = o.stage ?? 0; gA = dA = ST_[st][st ? 0 : 0] * 0; if (st) { gA = ST_[st][0]; dA = ST_[st][1]; } front.userData.clear(); A.state.panic = false; G.pipeline?.duotone?.(null); });
  A.bounds = { x0: -X + 3, x1: X - 3, z0: -D_ / 2 + 3, z1: D_ / 2 - 3, half: plazaHalf };
  A.views = {
    charge: { p: [-24, -2.2], yaw: PI / 2 + .04, pitch: -.03, who: [['rodelero', -21, 2.5, PI / 2], ['inca_noble', -13, -1, -PI / 2]] }, litter: { p: [-9.5, 4.5], yaw: PI / 2 + .42, pitch: -.12, who: [['inca_litter_bearer', -4.8, 2.6, -PI / 2 - .5]] },
    sea: { p: [ul[0] - 7, ul[1] + 3], y: 8.4 + F, yaw: -PI / 2 + .35, pitch: .2, cast: 'candia' }, breach: { p: [bA.x - nx * out * 17 + 2, bA.z - nz * out * 17], yaw: Math.atan2(nx * out, nz * out) + .1, pitch: -.04, who: [['rodelero', bA.x - nx * out * 14 - 2, bA.z - nz * out * 14 + 1, Math.atan2(nx * out, nz * out)]] },
    gate: { p: [58, 15], yaw: PI / 2, pitch: -.12, cast: 'soto' }, west: { p: [-52, 1], yaw: -PI / 2, pitch: -.14, who: [['inca_captain', -58, -1, PI / 2]] }, start: { p: [-X + 12, -24], yaw: PI / 2 + .2, pitch: -.02 },
  }; return A;
}
arenaCajamarcaPlaza.plan = planPlaza;
