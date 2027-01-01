// The afternoon of 16 November 1532 in the plaza of Cajamarca as a living simulation: every person an agent. See docs/api_plaza.md.
//   const sim = createPlazaSim({ litter });  L.tick(dt => sim.update(dt));  sim.enter(); ... sim.still(); sim.parley(); sim.signal(); await sim.until('breach'); sim.aftermath();
//   createPlazaCrowd() returns the same thing behind the small interface levels/cajamarca_crowd.js defines (stand, lane, panic, closeUp, recoil, press, breach, show).
// Files: plaza_sim_core.js (the simulation, deterministic, no THREE) | plaza_sim_fx.js (figures through chars/crowd.js, dust, debris, worn ground) | this (API, hooks, demo).
import * as THREE from 'three';
import { G, emit, clamp } from '../core/ctx.js';
import { createCore, ST, ROLE, PLAZA, BREACH, plazaHalf, passable } from './plaza_sim_core.js';
import { createFigures, createDust, createDebris, createWear, FIGURES } from './plaza_sim_fx.js';
export { ST, ROLE, PLAZA, BREACH, FIGURES, plazaHalf, passable };
const H = 1 / 30, PI = Math.PI;
/**
 * createPlazaSim(opts) -> sim
 *  count        people (default by G.quality: 2400 / 6000 / 8000)      seed         1532
 *  origin       {x,y,z,ry} of the plaza (default the world origin, as levels/cajamarca_world.js places it)
 *  litter       Object3D of Atahualpa's litter (world/inca.js litter({grand:true})): its userData.bearers anchors become the carrying places
 *  driveLitter  true: the sim moves/sags/tips that object; false: read sim.litter and do it yourself (default true when a litter is given)
 *  carry        false: the level has its own men under the poles; the sim then only packs lords round the litter
 *  plaza        the monument (for its userData.breach()); or onBreach(sim) to bring the wall down yourself
 *  autoBreach   true: the wall gives when simulated pressure passes the threshold. false: only the 'crush' / 'wall-strain' events fire and you call sim.breach()
 *  auto         true: the player, mounts and Spanish actors displace the crowd without anyone calling push()
 *  hostileActors true: Spanish actors other than the player are 'hostile' (people run from them; bearers they reach fall). The player never is.
 *  kinds        overrides for FIGURES (crowd.js kind ids per role)       dust / debris / wear: false to switch a layer off
 *  lethality 1, strainMin 30, strainLimit 600, breachDelay 3.5, bearerGrit 2.4, riders (by quality 20/36/60), enterFiles 8
 */
export function createPlazaSim(o = {}) {
  const q = clamp(G.quality | 0, 0, 2), n = Math.max(300, o.count ?? [2400, 6000, 8000][q]), T = { x: 0, y: 0, z: 0, ry: 0, ...(o.origin || {}) }, c = Math.cos(T.ry), s = Math.sin(T.ry), F = o.floor ?? .12;
  const toL = (wx, wz, out) => { const a = wx - T.x, b = wz - T.z; out.x = a * c - b * s; out.z = a * s + b * c; return out; }, toW = (lx, lz, out = {}) => { out.x = T.x + lx * c + lz * s; out.y = T.y + F; out.z = T.z - lx * s + lz * c; return out; }, tl = { x: 0, z: 0 };
  // colliders become blocked cells: walls, the usnu, fire bowls. The wall that falls and the litter itself are left to the simulation
  const near = [], solid = (lx, lz) => { const w = toW(lx, lz); near.length = 0; for (const k of G.world.near(w.x, w.z, .1, near)) { if (k.tag === 'breach' || k.tag === 'litter' || k.y1 < T.y + F + .7 || k.y0 > T.y + 2.2) continue; if (k.type === 'cyl') { if ((w.x - k.x) ** 2 + (w.z - k.z) ** 2 < k.r * k.r) return true; } else { const dx = w.x - k.x, dz = w.z - k.z, ax = dx * k.cos - dz * k.sin, az = dx * k.sin + dz * k.cos; if (Math.abs(ax) < k.w / 2 && Math.abs(az) < k.d / 2) return true; } } return false; };
  const subs = new Map(), beats = {}, fire = (type, d) => { beats[type] = core ? core.t : 0; const e = { type, t: core ? core.t : 0, ...d }; if (e.x != null) { const w = toW(e.x, e.z); e.x = w.x; e.z = w.z; } for (const f of [...(subs.get(type) || []), ...(subs.get('*') || [])]) { try { f(e); } catch (er) { console.error('plaza', type, er); } } emit('plaza', e); };
  const lit = o.litter || null, slots = lit?.userData?.bearers?.length ? lit.userData.bearers.map(b => ({ f: b.z, s: b.x })) : null;
  let core = null; core = createCore({ n, seed: o.seed, solid, litterSlots: slots, carry: o.carry, lethality: o.lethality, strainMin: o.strainMin, strainLimit: o.autoBreach === false ? 1e9 : o.strainLimit, breachDelay: o.breachDelay, bearerGrit: o.bearerGrit, enterFiles: o.enterFiles, minCarriers: o.minCarriers, emit: (t, d) => onCore(t, d) });
  const fig = createFigures(core, T, { kinds: o.kinds, floor: F }), dust = o.dust === false ? null : createDust(core, T, {}), debris = o.debris === false ? null : createDebris(core, T, { floor: F }), wear = o.wear === false ? null : createWear(core, T, { floor: F });
  // the lords' litters (small, ours) and the Inca's (yours, or none)
  const drive = lit && o.driveLitter !== false, lift = o.litterLift ?? 0, small = []; if (o.lordLitters !== false) import('../world/inca.js').then(I => { for (let k = 1; k < 3; k++) { const m = I.litter({ grand: false }); m.position.y = PARK; G.scene.add(m); small[k] = m; } }).catch(() => { });
  const PARK = -9000; let tip = 0;
  function placeLitters(dt) {
    for (let k = 0; k < core.litters.length; k++) { const L = core.litters[k], m = k ? small[k] : drive ? lit : null; if (!m) continue; if (L.x > 300) { if (k) m.position.y = PARK; continue; } const w = toW(L.x, L.z); let roll = L.roll * .25, drop = L.sag * (k ? 1.25 : .5);
      if (!k && L.down) { tip = Math.min(1, tip + dt / 2.6); const e = tip * tip * (3 - 2 * tip); roll = -.98 * e; drop = -.56 * e + L.sag * .5 * (1 - e); } else if (k && L.down) roll = .5 * L.sag;
      m.position.set(w.x, w.y + lift - drop, w.z); m.rotation.set(0, L.yaw + T.ry, roll, 'YXZ'); }
  }
  function onCore(type, d) {
    if (type === 'signal') { fig.flinch(d.x, d.z); }
    if (type === 'breach') { try { (o.onBreach || (() => o.plaza?.userData?.breach?.()))(sim); } catch (e) { console.warn('plaza breach', e.message); } dust?.burst(BREACH.x, BREACH.z, BREACH.ox, BREACH.oz); }
    fire(type, d);
  }
  // who the crowd makes room for without being told
  function autoPush() {
    const P = G.player; if (P?.pos && !P.ghost) { toL(P.pos.x, P.pos.z, tl); const big = P.state === 'ride' || P.horse; core.push(tl.x, tl.z, big ? 1.5 : .75, big ? 1.5 : 1, false, (P.vel?.x || 0) * c - (P.vel?.z || 0) * s, (P.vel?.x || 0) * s + (P.vel?.z || 0) * c, big ? 6 : 0); }
    let k = 0; for (const a of G.actors) { if (a === P || a.dead || a.removed || !a.pos || k > 40) continue; toL(a.pos.x, a.pos.z, tl); if (Math.abs(tl.x) > 130 || Math.abs(tl.z) > 120) continue; const sp = a.faction === 'spain'; if (!sp && a.faction !== 'neutral') continue; k++; core.push(tl.x, tl.z, .7, 1, sp && o.hostileActors !== false && !a.nonCombat, 0, 0, sp && o.hostileActors !== false ? 6 : 0); }
  }
  let acc = 0, ms = 0, msMax = 0, msW = 0, frames = 0, dead = false, chk = 0;
  const sim = {
    core, n, ST, ROLE, beats,
    get phase() { return core.phase; }, get t() { return core.t; }, get breached() { return core.breached; },
    // ---- phases
    /** the procession pours in through the east gate in its true order. {duration s for the column to pass the gate (pace clamps to 1.0-2.2 m/s), from 0..1 already in} */
    enter(e) { core.enter(e); fire('enter', {}); return sim; },
    /** everyone in place at once (no walking) */
    form() { core.form(); return sim; },
    /** song stops, every figure goes to attention: the held silence */
    still() { if (core.phase === 'enter' || core.phase === 'idle') core.form(); core.still(); return sim; },
    /** the friar walks out: heads follow `target` ({x,z} world or an actor) */
    parley(target) { core.parley(); try { G.crowd.gaze?.(target || toW(-5, 4), { radius: 260, amount: .7 }); } catch (e) { /* */ } return sim; },
    /** Trujillo's roar */
    roar() { core.roar(); return sim; },
    /** guns, trumpets, doors. {x,z} world position of the guns (default the usnu); riders */
    signal(e = {}) { const g = e.x != null ? toL(e.x, e.z, {}) : PLAZA.guns; try { G.crowd.gaze?.(null); } catch (er) { /* */ } core.signal({ x: g.x, z: g.z, riders: e.riders ?? o.riders ?? [20, 36, 60][q] }); return sim; },
    /** bring the wall down now (for a level that times it to music). delay: seconds of leaning first */
    breach(delay = 0) { if (!core.breached) { core.forceBreach(); core.tBreach = core.t + delay; } return sim; },
    /** the emptied plaza. {clear:true} removes the living at once (for a cut); otherwise they run out */
    aftermath(e) { core.aftermath(e); return sim; },
    // ---- per frame
    update(dt) {
      if (dead) return; if ((chk++ & 31) === 0 && !fig.alive()) { sim.dispose(); return; } if (dt <= 0) return; frames++;
      acc += dt; let k = 0; while (acc >= H - 1e-6 && k < 3) { if (o.auto !== false) autoPush(); const t0 = performance.now(); core.step(H); const e = performance.now() - t0; ms += (e - ms) * .05; if (e > msMax) msMax = e; acc -= H; k++; wear?.update(); } if (acc > H * 3) acc = 0;
      const t1 = performance.now(); if (k) fig.write(); msW += (performance.now() - t1 - msW) * .05; placeLitters(dt); dust?.update(dt, core.phase === 'enter' ? .5 : core.phase === 'after' ? .6 : 1); debris?.update();
    },
    /** run the simulation forward without drawing (cuts, tests). Fixed steps, so it stays deterministic */
    warp(sec, until) { const m = Math.ceil(sec / H); for (let i = 0; i < m; i++) { core.step(H); G.crowd.update(H); wear?.update(); if ((i & 7) === 0) { dust?.update(H * 8, 1); debris?.update(); } if (until && until(core)) break; } fig.write(); placeLitters(3); return sim; },
    // ---- hooks for the player, horses and actors (world coordinates)
    /** nearest person within r -> {i, x, z, d, role, state, vx, vz} | null */
    nearest(x, z, r = 3) { toL(x, z, tl); const a = core.nearest(tl.x, tl.z, r); if (!a) return null; const w = toW(a.x, a.z); a.x = w.x; a.z = w.z; return a; },
    /** how hard the press is here: 0 open ground, ~.3 shoulder to shoulder, > .6 dangerous */
    pressureAt(x, z) { toL(x, z, tl); return core.pressureAt(tl.x, tl.z); },
    /** {density people/m2, pressure, speed, vx, vz (world), slow 0..1: how much of his own speed a man keeps here} (one shared object) */
    flowAt(x, z) { toL(x, z, tl); const f = core.flowAt(tl.x, tl.z), vx = f.vx * c + f.vz * s, vz = -f.vx * s + f.vz * c; f.vx = vx; f.vz = vz; f.slow = clamp(1.1 - f.density * .22 - f.pressure * .8, .25, 1); return f; },
    /** displace the crowd round a point for the coming step; call every frame while it applies. {hostile, vx, vz, fear} */
    push(x, z, r = 1, force = 1, e = {}) { toL(x, z, tl); core.push(tl.x, tl.z, r, force, !!e.hostile, (e.vx || 0) * c - (e.vz || 0) * s, (e.vx || 0) * s + (e.vz || 0) * c, e.fear || 0); },
    /** Atahualpa's litter: pos (world), yaw, bearers under the poles, pool of lords ready to step in, upright, sag 0..1, roll; topple(): seven or eight men heave it over; strike(k): k bearers fall */
    litter: { get pos() { const L = core.LM; return toW(L.x, L.z); }, get yaw() { return core.LM.yaw + T.ry; }, get bearers() { return core.LM.carriers; }, get places() { return core.LM.need; }, get pool() { return core.LM.pool; }, get upright() { return core.LM.upright; }, get sag() { return core.LM.sag; }, get roll() { return core.LM.roll; }, get moving() { return core.LM.moving; },
      topple() { core.topple(); }, strike(k = 1) { core.strike(k); } },
    on(type, fn) { if (!subs.has(type)) subs.set(type, new Set()); subs.get(type).add(fn); return () => subs.get(type).delete(fn); },
    /** Promise for the next event of a type: formed still signal crush wall-strain breach litter-down empty ... Resolves at once if `past` and it has already happened */
    until(type, past = true) { return past && beats[type] != null ? Promise.resolve({ type }) : new Promise(r => { const off = sim.on(type, e => { off(); r(e); }); }); },
    stats() { const k = core.count(), r = G.renderer.info.render; return { n, phase: core.phase, t: +core.t.toFixed(2), simMs: +ms.toFixed(3), simMsMax: +msMax.toFixed(2), writeMs: +msW.toFixed(3), standing: k[ST.STAND], entering: k[ST.ENTER], running: k[ST.PANIC] + k[ST.OUT], fallen: k[ST.FALLEN], down: k[ST.DEAD], helping: k[ST.HELP], atLitter: k[ST.HOLD] + k[ST.TOSLOT], bearers: core.LM.carriers, escaped: core.counts.escaped, inside: core.inside, strain: +core.strain.toFixed(1), load: +core.load.toFixed(1), breached: core.breached, helped: core.counts.helped, crushed: core.counts.crushed, trampled: core.counts.trampled, ridden: core.counts.ridden, debris: debris?.count || 0, calls: r.calls, tris: r.triangles }; },
    hash: () => core.hash(),
    setVisible(b) { fig.setVisible(b); for (const m of [dust?.mesh, debris?.mesh, wear?.mesh, ...small]) if (m) m.visible = b; return sim; },
    dispose() { if (dead) return; dead = true; fig.dispose(); dust?.dispose(); debris?.dispose(); wear?.dispose(); for (const m of small) m?.parent?.remove(m); if (G.plaza === sim) G.plaza = null; },
  };
  G.plaza = sim; return sim;
}
/**
 * Drop-in for levels/cajamarca_crowd.js: same methods, now simulated. The level keeps its own litter, bearers and wall; `C.sim` is the full simulation.
 * In cajamarca_crowd.js:   export { createPlazaCrowd } from '../game/plaza_sim.js';
 */
export function createPlazaCrowd(o = {}) {
  G.plaza?.dispose?.(); const sim = createPlazaSim({ carry: false, autoBreach: false, lordLitters: false, plaza: G.caj?.plaza, onBreach() { }, ...o }), off = G.L?.tick ? G.L.tick(dt => sim.update(dt)) : null; if (!off) { const p = G.demoTick; G.demoTick = dt => { p?.(dt); sim.update(dt); }; }
  const C = { sim, groups: [],
    stand() { sim.form(); sim.still(); sim.warp(.1); try { G.crowd.gaze?.({ x: 1, z: 0 }); } catch (e) { /* */ } },
    show(on) { sim.setVisible(on); }, setVisible(on) { sim.setVisible(on); },
    lane() { return { close() { } }; },                 // the axis is already an open street from the west halls to the litter
    panic() { if (sim.phase !== 'signal') { sim.still(); sim.signal(); } },
    closeUp() { sim.roar(); },                           // the lords are already pressing in; the shout is what the moment adds
    recoil() { sim.litter.topple(); },
    press() { if (sim.phase !== 'signal') { sim.still(); sim.signal(); sim.warp(25); } },
    breach() { sim.breach(0); },
    dispose() { off?.(); sim.dispose(); } };
  return C;
}
// ---------------------------------------------------------------- ?demo=game/plaza_sim&phase=enter|still|signal|crush|breach|after&t=seconds&n=count&cam=eye|usnu|top|gate|wall|litter&seed=
export const CAMS = { eye: [-26, 1.72, 6.5, 40, 2.6, -4, 62], usnu: [72, 10.6, -16, -10, -6, 6, 58], top: [150, 150, 125, 14, 0, -6, 46], gate: [92, 1.75, 24, 118, 4, 17, 60], wall: [93, 9.5, -27, 106, 0, -46, 62], litter: [-13, 1.75, 5, 1, 2.6, 0, 55], high: [-120, 38, 60, 30, 0, -10, 50], plain: [170, 9, -70, 108, 2, -46, 50] };
export async function demo(G_, qs) {
  const phase = qs.get('phase') || 'still', n = +(qs.get('n') || 0) || undefined, t = qs.get('t') != null ? +qs.get('t') : null, camN = qs.get('cam') || 'eye', after = phase === 'after';
  const MO = await import('../world/monuments.js'), { putLocal } = await import('../world/monuments_kit.js'), { mat } = await import('../render/materials.js');
  G.sky.set(after ? { reset: true, preset: 'cajamarca_dusk', sunAz: 268, sunEl: 5.5, dust: .95, shafts: 1 } : { reset: true, preset: qs.get('sky') || 'cajamarca_noon', sunAz: 104, sunEl: 44, dust: .3, dustH: 34, shafts: .7, fogNear: 90, fogFar: 3600 }); G.sky.update(.02);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-PI / 2), mat({ color: '#cdb48a', surf: 'sand', rough: .95 })); gm.position.y = -.02; gm.receiveShadow = true; G.scene.add(gm);
  const plaza = MO.cajamarcaPlaza({}); putLocal(null, plaza, 0, 0, 0, 0);
  let litter = null; try { const I = await import('../world/inca.js'); litter = I.litter({ grand: true }); litter.position.y = -9000; G.scene.add(litter); } catch (e) { console.warn('litter', e.message); }
  const sim = createPlazaSim({ count: n, seed: +(qs.get('seed') || 1532), plaza, litter, strainLimit: qs.get('limit') ? +qs.get('limit') : undefined }); window.__sim = sim; const log = []; sim.on('*', e => { if (!/bearer/.test(e.type)) log.push(e.type + '@' + e.t.toFixed(1)); }); sim.log = log;
  const prev = G.demoTick; G.demoTick = dt => { prev?.(dt); sim.update(dt); };
  if (phase === 'enter') { sim.enter({ duration: +(qs.get('dur') || 420), from: +(qs.get('from') || 0) }); sim.warp(t ?? 60); }
  else if (phase === 'still') { sim.still(); sim.warp(t ?? .2); }
  else { sim.still(); sim.warp(.2); sim.signal(); if (phase === 'signal') sim.warp(t ?? 5); else if (phase === 'crush') sim.warp(t ?? 19); else { sim.warp(240, c => c.breached); if (phase === 'breach') sim.warp(t ?? 7); else { sim.warp(70); sim.litter.topple(); sim.aftermath(); sim.warp(t ?? 45); sim.aftermath({ clear: true }); sim.warp(1); } } }
  if (phase !== 'enter' && phase !== 'still' && !after) G.pipeline.duotone?.({ keep: ['red', 'gold'], amount: 1, dur: 0 });
  for (let k = 0; k < 15; k++) { G.crowd.update(H); sim.update(H); } // let pose blends land
  const cm = CAMS[camN] || CAMS.eye; window.__cam = [...cm]; G.camera.position.set(cm[0], cm[1], cm[2]); G.camera.lookAt(cm[3], cm[4], cm[5]); G.camera.fov = cm[6]; G.camera.updateProjectionMatrix();
  console.log('plaza', phase, JSON.stringify(sim.stats()), log.join(' '), 'hash', sim.hash());
}
