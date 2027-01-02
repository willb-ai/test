// PUNA, the crossing: the great balsa under the player, the fleet, swells to ride, a sail to trim, a horse that shifts, lashings that go.
import * as THREE from 'three';
import { G, clamp, lerp, damp, dampAngle, wrapPi, rng } from '../core/ctx.js';
import { mat } from '../render/materials.js';
import * as P from '../world/props.js';
import { createHorse } from '../chars/animals.js';
import { bake } from './puna_world.js';

const PI = Math.PI, V3 = THREE.Vector3, v1 = new V3();
let proto = null;
/** one baked sail raft; copies share its geometry */
function fleetRaft(spanish = true) { if (!proto) { proto = {}; } const k = spanish ? 's' : 'n'; if (!proto[k]) { const r = P.balsa_raft({ sail: true, spanish, cargo: true }); proto[k] = bake(r); } return proto[k].clone(); }
export function resetProto() { proto = null; }

/** course helpers: pts [[x,z],...] -> {len, at(s,out)->{x,z,yaw}, project(x,z)->s} */
export function course(pts) {
  const seg = [], P2 = []; let len = 0; const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let j = 0; j < 12; j++) { const t = j / 12; P2.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]); } } P2.push(pts[pts.length - 1].slice());
  for (let i = 0; i < P2.length - 1; i++) { const l = Math.hypot(P2[i + 1][0] - P2[i][0], P2[i + 1][1] - P2[i][1]); seg.push([len, l]); len += l; }
  const at = (s, out = {}) => { s = clamp(s, 0, len - 0.01); let i = 0; while (i < seg.length - 1 && seg[i + 1][0] <= s) i++; const t = (s - seg[i][0]) / (seg[i][1] || 1), a = P2[i], b = P2[i + 1]; out.x = lerp(a[0], b[0], t); out.z = lerp(a[1], b[1], t); out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return out; };
  const project = (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < P2.length - 1; i++) { const a = P2[i], b = P2[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < bd) { bd = d; best = seg[i][0] + t * seg[i][1]; } } return { s: best, d: bd }; };
  return { len, at, project };
}

/**
 * The player's raft. createRaft(L, {x,z,yaw, path, s0}) -> R
 * R.g (outer, heading) R.deck (inner, rolls: the platform) R.seat(x,z,ry)->Object3D to anchor an Actor on | R.board(player) | R.update runs by itself
 * R.helm true while the player steers | R.auto (helmsman speed) | R.hold (0..1 scales speed, for scenes) | R.s progress along path | R.heel extra roll | R.spread 0..1 logs apart
 */
export function createRaft(L, { x = 0, z = 0, yaw = 0, path = null, s0 = 0 } = {}) {
  const g = new THREE.Group(), deck = new THREE.Group(); g.add(deck); g.name = 'raft'; let model;
  try { model = P.balsa_raft({ sail: true, hut: false, cargo: false, spanish: true, breakable: true }); } catch { model = P.balsa_raft({ sail: true, hut: false, cargo: false }); }
  const logs = model.userData.logs || []; for (const l of logs) l.traverse(o => { o.userData.keep = true; }); bake(model); deck.add(model);
  const horse = createHorse({ coat: 'bay', tack: true }); horse.root.position.set(0.15, 0.83, 2.1); horse.root.rotation.y = 0.12; deck.add(horse.root);
  // a cloth tied over the horse's eyes is the men's business; here: bales and jars lashed by the mast
  for (const [kd, px, pz, ry] of [['sack', -1.9, 2.6, 0.4], ['sack', 1.95, 2.9, 1.2], ['barrel', 2.0, 1.55, 0]]) { try { const o = kd === 'sack' ? P.sack({}) : P.barrel({}); o.position.set(px, 0.83, pz); o.rotation.y = ry; deck.add(o); } catch { /* */ } }
  // knots the player can relash: small coils on the cross-beams
  const KN = [[-1.5, -3.2], [1.4, -2.2], [-1.2, -0.7], [1.5, 0.3], [0.1, -1.6]], knots = KN.map(([kx, kz], i) => { const o = new THREE.Group(); let coil; try { coil = P.rope_coil({ r: 0.2 }); } catch { coil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 14), mat({ color: '#c9a25a', rough: 1 })); coil.rotation.x = PI / 2; } o.add(coil); const glow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0, depthWrite: false })); glow.rotation.x = PI / 2; glow.position.y = 0.05; o.add(glow); o.position.set(kx, 0.86, kz); deck.add(o); const wp = new V3(); return { i, o, glow, loose: false, tied: 0, height: 0.2, get pos() { return o.getWorldPosition(wp); } }; });
  const helmO = new THREE.Object3D(); helmO.position.set(0.1, 0.83, -4.25); deck.add(helmO); const hp = new V3(), sheetO = new THREE.Object3D(); sheetO.position.set(-1.6, 0.83, 0.7); deck.add(sheetO); const sp = new V3();
  g.position.set(x, 0.05, z); g.rotation.y = yaw; L.addDyn(g);
  const R = { g, deck, model, horse, knots, logs, x, z, yaw, v: 0, s: s0, path, helm: false, auto: 0.62, hold: 1, heel: 0, roll: 0, pitch: 0, spread: 0, trim: 1, luff: 0, surge: 0, shoalT: 0, t: 0, off: 0, steer: 0, swellHit: 0,
    helmTarget: { height: 0.3, get pos() { return helmO.getWorldPosition(hp); } }, sheetTarget: { height: 0.3, get pos() { return sheetO.getWorldPosition(sp); } },
    seat(px, pz, ry = 0, y = 0.83) { const o = new THREE.Object3D(); o.position.set(px, y, pz); o.rotation.y = ry; deck.add(o); return o; },
    board(p, px = 0, pz = -2.6) { g.updateMatrixWorld(true); const w = deck.localToWorld(new V3(px, 0.83, pz)); p.place(w.x, w.z, R.yaw, w.y); p.setPlatform(deck, { w: 4.4, d: 5.6, y: 0.83, x: 0, z: -1.6, rail: true }); p.canClimb = false; p.noJump = true; },
    local(p) { return deck.worldToLocal(v1.copy(p.pos)); },
    world(px, pz, y = 0.83) { g.updateMatrixWorld(true); return deck.localToWorld(new V3(px, y, pz)); },
  };
  const sail = []; model.traverse(o => { if (o.isMesh && /sail/i.test(o.material?.name || o.name || '')) sail.push(o); });
  R.update = dt => {
    R.t += dt; const p = G.player, I = G.input; let want = R.auto;
    // steering: the player at the oar, or the paddler who holds it otherwise
    let steer = 0; const pr = R.path ? R.path.project(R.x, R.z) : null; if (pr) R.s = pr.s; const tgt = R.path ? R.path.at(R.s + 26, {}) : null, bearing = tgt ? Math.atan2(tgt.x - R.x, tgt.z - R.z) : R.yaw;
    if (R.helm && G.mode === 'play') { steer = clamp(-I.move.x, -1, 1); want = 1; if (pr && pr.d > 55) steer = clamp(wrapPi(bearing - R.yaw) * 2, -1, 1); } else steer = clamp(wrapPi(bearing - R.yaw) * 1.6, -1, 1);
    R.steer = damp(R.steer, steer, 4, dt); R.yaw += R.steer * 0.42 * dt * clamp(R.v / 2.5, 0.3, 1.2);
    R.luff = Math.max(0, R.luff); const trim = R.luff > 0 ? 0.45 : 1; R.surge = Math.max(0, R.surge - dt); R.shoalT = Math.max(0, R.shoalT - dt);
    const top = 3.5 * want * trim * R.hold * (R.surge > 0 ? 1.8 : 1) * (R.shoalT > 0 ? 0.3 : 1) * (1 - 0.5 * R.spread); R.v = damp(R.v, top, R.surge > 0 ? 1.6 : 0.7, dt);
    R.x += Math.sin(R.yaw) * R.v * dt; R.z += Math.cos(R.yaw) * R.v * dt;
    const bob = 0.07 * Math.sin(R.t * 1.1) + 0.04 * Math.sin(R.t * 1.9 + 1) + 0.3 * R.swellHit; R.swellHit = damp(R.swellHit, 0, 1.2, dt);
    // roll: the heel of the load against where the captain stands
    let lean = 0; if (p && p.platform?.o === deck) lean = clamp(R.local(p).x / 1.9, -1, 1);
    const rollTo = R.heel - lean * 0.12 * (R.heel ? 1.6 : 0.5) + 0.035 * Math.sin(R.t * 0.9) - R.steer * 0.05 + 0.1 * R.spread * Math.sin(R.t * 2.3); R.roll = damp(R.roll, rollTo, 2.2, dt); R.pitch = damp(R.pitch, 0.03 * Math.sin(R.t * 1.3 + 0.5) - 0.12 * R.swellHit + (R.surge > 0 ? -0.05 : 0), 2.5, dt);
    g.position.set(R.x, 0.05 + bob, R.z); g.rotation.y = R.yaw + 0.06 * R.spread * Math.sin(R.t * 1.7); deck.rotation.set(R.pitch, 0, R.roll);
    for (let i = 0; i < logs.length; i++) { const l = logs[i], h = l.userData.home; if (!h) continue; l.position.x = h.x + (i - 4) * 0.11 * R.spread; l.position.y = h.y + 0.05 * R.spread * Math.sin(R.t * 3 + i * 1.7); l.rotation.y = 0.03 * R.spread * Math.sin(R.t * 1.3 + i); }
    for (const s of sail) s.scale.x = 1 + (R.luff > 0 ? 0.06 * Math.sin(R.t * 17) : 0);
    for (const k of knots) { k.glow.material.opacity = k.loose ? 0.55 + 0.35 * Math.sin(R.t * 6) : 0; k.o.scale.setScalar(k.loose ? 1 + 0.15 * Math.sin(R.t * 9) : 1); }
    horse.anim?.setLocomotion?.(0, 0, true); horse.update?.(dt);
    if (R.v > 1 && Math.random() < dt * 2.5) { const w = R.world((Math.random() - 0.5) * 3, 5.2, 0.1); G.fx?.burst?.('splash', w, { n: 3 + (R.surge > 0 ? 8 : 0) }); }
  };
  L.tick(dt => { R.update(dt); });
  return R;
}

/**
 * The fleet: rafts that keep station round a leader point moving along the same course.
 * createFleet(L, {path, slots:[[dx(right), ds(ahead), spanish]], lead:fn()->s}) -> {rafts:[{g, slot, seat(x,z,ry)}], update}
 */
export function createFleet(L, { path, slots, lead }) {
  const Rn = rng(9), rafts = slots.map(([dx, ds, spanish = true], i) => { const g = new THREE.Group(), m = fleetRaft(spanish); g.add(m); L.addDyn(g); return { g, m, dx, ds, ph: Rn() * 6, i, x: 0, z: 0, yaw: 0, init: false, seat(px, pz, ry = 0) { const o = new THREE.Object3D(); o.position.set(px, 0.83, pz); o.rotation.y = ry; g.add(o); return o; } }; }), q = {};
  const F = { rafts, t: 0, spread: 1, update(dt) { F.t += dt; const s = lead(); for (const r of rafts) { path.at(s + r.ds, q); const rx = Math.cos(q.yaw), rz = -Math.sin(q.yaw), tx = q.x + rx * r.dx * F.spread + 2 * Math.sin(F.t * 0.13 + r.ph), tz = q.z + rz * r.dx * F.spread + 2 * Math.cos(F.t * 0.11 + r.ph); if (!r.init) { r.x = tx; r.z = tz; r.yaw = q.yaw; r.init = true; } r.x = damp(r.x, tx, 0.8, dt); r.z = damp(r.z, tz, 0.8, dt); r.yaw = dampAngle(r.yaw, q.yaw, 1.2, dt); r.g.position.set(r.x, 0.05 + 0.08 * Math.sin(F.t * 1.0 + r.ph), r.z); r.g.rotation.set(0.025 * Math.sin(F.t * 1.2 + r.ph), r.yaw, 0.03 * Math.sin(F.t * 0.9 + r.ph * 2)); } } };
  F.update(0.016); L.tick(dt => F.update(dt)); return F;
}

/** swells that roll up from astern; square to one at the oar and the raft is carried. -> {update} */
export function createSwells(L, R, { every = 13, on = () => true } = {}) {
  const gm = new THREE.PlaneGeometry(150, 5, 40, 2); gm.rotateX(-PI / 2); const ps = gm.attributes.position; for (let i = 0; i < ps.count; i++) { const u = ps.getX(i) / 75; ps.setY(i, 0.55 * (1 - u * u) * (1 - Math.abs(ps.getZ(i)) / 2.5)); } gm.computeVertexNormals();
  const mk = () => { const m = new THREE.Mesh(gm, new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0, depthWrite: false, fog: true })); m.renderOrder = 3; m.visible = false; L.addDyn(m); return { m, d: -999, on: false, done: false }; }, S = [mk(), mk()]; let t = 5, n = 0;
  const up = dt => { t -= dt; if (t <= 0 && on()) { t = every; const s = S[n++ % 2]; s.on = true; s.done = false; s.yaw = R.path ? R.path.at(R.s + 10, {}).yaw : R.yaw; s.x = R.x - Math.sin(s.yaw) * 75; s.z = R.z - Math.cos(s.yaw) * 75; }
    for (const s of S) { if (!s.on) continue; s.x += Math.sin(s.yaw) * 11 * dt; s.z += Math.cos(s.yaw) * 11 * dt; const rel = (R.x - s.x) * Math.sin(s.yaw) + (R.z - s.z) * Math.cos(s.yaw); s.m.visible = true; s.m.position.set(s.x, 0.12, s.z); s.m.rotation.y = s.yaw; s.m.material.opacity = 0.55 * clamp(1 - Math.abs(rel) / 80);
      if (!s.done && rel < 1.5) { s.done = true; R.swellHit = 1; const sq = Math.abs(wrapPi(R.yaw - s.yaw)); if (R.helm && sq < 0.26) { R.surge = 3.4; G.audio?.sfx?.('splash'); L.state.surfed = (L.state.surfed || 0) + 1; G.fx?.burst?.('splash', R.world(0, 5.5, 0.2), { n: 26 }); } } if (rel < -80) { s.on = false; s.m.visible = false; } } };
  L.tick(up); return { swells: S };
}
