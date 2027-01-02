// Horses you can ride: one physics for the player's mount, NPC riders and loose horses answering a whistle.
// Gaits come from speed (walk 1.7, trot 4, canter 7, gallop 12 m/s). Weight is in the turning: the faster it goes, the wider it goes. It will not climb a wall, leap off a cliff or run on to a pike.
import * as THREE from 'three';
import { G, emit, clamp, lerp, damp, wrapPi, smooth, dist2, yawTo } from '../core/ctx.js';
import { Actor } from '../core/actor.js';
import { createHorse } from '../chars/animals.js';
const qa = new THREE.Quaternion(), pa = new THREE.Vector3(), sc = new THREE.Vector3(), tmp = new THREE.Vector3(), EY = new THREE.Euler(0, 0, 0, 'YXZ');
export const GAIT = { walk: 1.7, trot: 4, canter: 7, gallop: 12.2 };
const surf = (x, z, c) => c ? (/wood|deck|bridge|plank|beam/.test(c.tag || '') ? 'wood' : 'stone') : G.terrain?.surfaceAt?.(x, z) || 'stone';
const waterAt = (x, z) => { const T = G.terrain; if (!T) return null; if (T.waterAt) return T.waterAt(x, z); return T.waterLevel != null && T.heightAt(x, z) < T.waterLevel ? T.waterLevel : null; };
/** createMount({x,z,yaw,coat,tack,barding,id,name,faction,rideable,rider}) -> Actor with .drive .halt .rear .jump .come .seat .v .stamina .gait */
export function createMount(spec = {}) {
  const coat = spec.coat || 'bay', visual = spec.visual || createHorse({ tack: true, seed: spec.seed ?? G.actors.length + 1, ...spec, coat });
  const m = new Actor({ hp: 160, kind: 'horse', faction: 'neutral', radius: 0.62, ...spec, cast: undefined, human: undefined, weapon: null, offhand: null, visual });
  Object.assign(m, { isMount: true, coat, rider: null, v: 0, w: 0, grade: 0, stamina: 100, maxStamina: 100, winded: false, speedCap: null, topSpeed: spec.topSpeed || GAIT.gallop, calm: !!spec.calm, balk: null, nonCombat: true, seat: visual.seat, gait: 'stand', ownPhysics: true, turnRate: 1 });
  m.root.rotation.order = 'YXZ'; let refuse = 0, halting = 0, air = 0, hold = 0, fy = m.pos.y, think = 0, aheadY = 0, call = null, stuck = 0, rest = 0, hard = false, handle = null, pace = 0, trampT = new Map(), wet = false, free = 0, side = 0;
  const fwd = (o = tmp) => o.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)), W = () => G.world;
  m.setRideable = on => { if (handle) { handle.remove(); handle = null; } if (on && G.L?.interact && spec.rideable !== false) handle = G.L.interact(m, spec.label || 'Mount', () => { if (G.player && !G.player.horse) G.player.mount(m); }, { r: 2.4, once: false }); };
  visual.onStep = (i, v) => emit('footstep', { actor: m, foot: i, surface: wet ? 'water' : surf(m.pos.x, m.pos.z, m.groundCol), hoof: true, gait: m.gait, v, silver: !!spec.silverShoes });
  m.clip = (n, o) => visual.play ? visual.play(n, o) : m.anim.play(n, o);
  /** pull up hard; the quarters go under and the dust flies */
  m.halt = () => { if (halting > 0) return; if (m.v > 3) m.clip('halt'); halting = 0.9; };
  m.rear = () => { if (m.dead || !m.grounded || hold > 0) return null; m.v = 0; hold = 1.9; G.audio?.sfx?.('horse_neigh', { pos: m.pos }); emit('mount-rear', { mount: m, rider: m.rider }); return m.clip('rear'); };
  m.jump = (power = 1) => { if (!m.grounded || hold > 0 || m.dead) return false; m.vel.y = 6.6 * power; m.grounded = false; air = 0; m.pos.y += 0.02; emit('mount-jump', { mount: m }); return true; };
  m.refuse = (why = 'slope') => { if (refuse > 0) return; refuse = 0.9; m.clip(m.v > 4 ? 'halt' : 'startle'); m.v = Math.min(m.v, 0.6) * 0; G.audio?.sfx?.('horse_snort', { pos: m.pos }); emit('mount-refuse', { mount: m, rider: m.rider, why }); };
  /** trot over to somebody and wait there */
  m.come = (who = G.player) => { if (m.dead || m.rider) return; call = { who, t: 0 }; stuck = 0; if (dist2(m.pos, who.pos) > 75) { const y = (G.player?.cam?.viewYaw ?? who.yaw) + Math.PI; for (const r of [26, 18, 12]) { const x = who.pos.x + Math.sin(y) * r, z = who.pos.z + Math.cos(y) * r; if (!steep(x, z)) { m.place(x, z, y + Math.PI); break; } } } };
  const steep = (x, z) => G.terrain ? W().normal(x, z, pa).y < 0.8 || (waterAt(x, z) ?? -1e9) - W().terrainAt(x, z) > 1.2 : false;
  const g0 = (x, z, y, step) => W().groundY(x, z, y, step);
  // ------------------------------------------------------------------ one step of horse. dir = world yaw or null, want = m/s
  m.drive = (dt, dir, want, o = {}) => {
    refuse = Math.max(0, refuse - dt); halting = Math.max(0, halting - dt); hold = Math.max(0, hold - dt); if (m.speedCap != null) want = Math.min(want, m.speedCap); if (m.winded) want = Math.min(want, GAIT.canter); if (m.dead || m.stun > 0) { want = 0; dir = null; }
    const sp = Math.abs(m.v), d = dir == null ? 0 : wrapPi(dir - m.yaw), ad = Math.abs(d); let turnMax = lerp(2.7, 0.92, smooth(0.5, 11.5, sp)) * m.turnRate, acc = sp < 2 ? 4.5 : sp < 7 ? 6.5 : 4.2, dec = o.brake ? 15 : 4.2, tw = 0;
    if (dir == null) want = 0; else if (ad > 2.15 && sp > 3.2) { want = 0; dec = 15; if (sp > 6.5) m.halt(); } else { if (ad > 0.7) want *= sp > 3 ? 0.72 : ad > 1.5 ? 0.16 : 0.45; tw = clamp(d * 3.4, -turnMax, turnMax); } if (halting > 0) { want = 0; dec = 17; } if (hold > 0 || refuse > 0.25) { want = 0; tw *= refuse > 0.25 ? 1 : 0; dec = 20; }
    m.w = damp(m.w, m.grounded ? tw : 0, sp > 7 ? 4.5 : 7, dt); m.yaw = wrapPi(m.yaw + m.w * dt); fwd(pa); const sx = pa.x, sz = pa.z;
    // ---- what is in front of his nose
    if ((think -= dt) <= 0 && m.grounded) { think = 0.06; const L = 2.1 + sp * 0.1, y = m.pos.y, a = g0(m.pos.x + sx * 1.2, m.pos.z + sz * 1.2, y, 0.9), b = g0(m.pos.x + sx * L, m.pos.z + sz * L, y, 1.6); aheadY = b; m.grade = clamp((b - y) / L, -1.5, 1.5); const moving = (want > 0.2 || sp > 0.5) && refuse <= 0 && ad < 1.2;
      if (moving) {
        const wl = waterAt(m.pos.x + sx * 2.2, m.pos.z + sz * 2.2); if (wl != null && wl - W().terrainAt(m.pos.x + sx * 2.2, m.pos.z + sz * 2.2) > 1.45) m.refuse('water'); else if (m.balk && m.balk(m.pos.x + sx * (2.6 + sp * 0.22), m.pos.z + sz * (2.6 + sp * 0.22), m)) m.refuse('fear'); else {
          // a wall, a log, a line of baggage: over it if it is low and he is moving, otherwise no
          const probe = 1.5 + sp * 0.34; tmp.set(m.pos.x, y + 0.62, m.pos.z); const r = W().raycast(tmp, pa, probe + 1.2, c => c.walk !== false || c.y1 - y > 0.6); let low = false;
          if (r && r.collider) { const c = r.collider, top = c.y1 - y, face = -(r.nx * sx + r.nz * sz); if (c.ramp) low = true; else if (top > 0.5 && top < 1.28 && face > 0.55 && sp > 4.2 && r.t < 0.9 + sp * 0.3) { m.jump(top > 1 ? 1.06 : 0.94); low = true; } else if (top <= 0.55) low = true; else if (r.t < 1.15 + sp * 0.12 && face > 0.6 && sp > 3) { m.v = damp(m.v, 0, 20, 0.06); if (sp > 6) m.halt(); } }
          if (!low && m.grounded) { const near = (a - y) / 1.2; if (!r?.collider?.ramp && ((m.grade > 0.74 && near > 0.5) || (r && !r.collider && r.t < 1.9 && m.grade > 0.66))) m.refuse('slope');
            else if (y - b > 1.5 || y - a > 1.2) { const down = W().terrainAt(m.pos.x + sx * L, m.pos.z + sz * L); let far = 0; if (sp > 7) for (let q = 3.2; q < 7.2; q += 0.6) if (g0(m.pos.x + sx * q, m.pos.z + sz * q, y, 0.8) > y - 0.9) { far = q; break; } if (far) m.jump(1.05); else if (y - b > 2 || down < y - 1.5 && m.grade < -0.85) m.refuse('drop'); } }
        }
      } }
    const gr = m.grade * (m.v >= 0 ? 1 : -1); want *= 1 - clamp(gr, 0, 0.7) * 0.75 - clamp(-gr - 0.25, 0, 0.6) * 0.5; const wl = waterAt(m.pos.x, m.pos.z), deep = wl != null ? wl - m.pos.y : 0; if (deep > 0.25) want *= lerp(0.75, 0.3, smooth(0.25, 1.3, deep)); if ((deep > 0.12) !== wet) { wet = deep > 0.12; if (wet && sp > 2) { G.fx?.burst?.('splash', m.pos, { n: 14 }); G.audio?.sfx?.('splash', { pos: m.pos }); } }
    if (m.grounded) m.v += clamp(want - m.v, -dec * dt, acc * dt); else m.v *= Math.exp(-0.15 * dt);
    if (m.v > 9.2 && m.grounded) { m.stamina -= 6.5 * dt; rest = 0; if (m.stamina <= 0) { m.stamina = 0; m.winded = true; G.audio?.sfx?.('horse_snort', { pos: m.pos }); } } else if ((rest += dt) > 0.5) { m.stamina = Math.min(m.maxStamina, m.stamina + (sp < 2 ? 22 : 12) * dt); if (m.stamina > 40) m.winded = false; }
    // ---- move, with two circles: shoulders and croup
    const x0 = m.pos.x, z0 = m.pos.z; m.pos.x += sx * m.v * dt; m.pos.z += sz * m.v * dt; if (!m.ghost) { let bx = 0, bz = 0, n = 0; for (const s of [0.72, -0.62]) { tmp.set(m.pos.x + sx * s, m.pos.y, m.pos.z + sz * s); const ax = tmp.x, az = tmp.z, hs = W().resolve(tmp, 0.45, 1.9, m.grounded ? 0.55 : 0.35); if (hs.length) { const px = tmp.x - ax, pz = tmp.z - az; if (Math.abs(px) > Math.abs(bx)) bx = px; if (Math.abs(pz) > Math.abs(bz)) bz = pz; n++; const lat = (px * sz - pz * sx) * Math.sign(s); if (Math.abs(lat) > 0.002) m.yaw += clamp(lat * 1.2, -2 * dt, 2 * dt); } } if (n) { m.pos.x += bx; m.pos.z += bz; const against = -(bx * sx + bz * sz); if (against > 0.002) m.v = Math.max(Math.min(m.v, 1.2), m.v - against / Math.max(dt, 1e-3) * 0.9); } }
    const TT = G.terrain; if (TT?.half) { const e = TT.half - 2; m.pos.x = clamp(m.pos.x, -e, e); m.pos.z = clamp(m.pos.z, -e, e); } const G1 = W().ground(m.pos.x, m.pos.z, m.pos.y, m.grounded ? 0.75 : 0.35); m.groundCol = G1.collider;
    if (m.grounded) { const dy = G1.y - m.pos.y; if (dy < -0.55 - sp * dt * 1.3) { m.grounded = false; m.vel.y = clamp(m.grade * sp * 0.5, -3, 1); air = 0; } else m.pos.y = Math.abs(dy) < 0.02 ? G1.y : damp(m.pos.y, G1.y, 22, dt) ; }
    else { air += dt; m.vel.y -= 19 * dt; m.pos.y += m.vel.y * dt; if (m.pos.y <= G1.y && m.vel.y <= 0) { const v = -m.vel.y; m.pos.y = G1.y; m.vel.y = 0; m.grounded = true; think = 0; if (v > 4) { emit('land', { actor: m, v }); G.fx?.burst?.('dust', m.pos, { n: 10 }); } if (v > 15) { W() && m.rider?.hurt?.((v - 14) * 5, null, { type: 'fall', unblockable: true }); m.v *= 0.3; } } }
    m.vel.x = sx * m.v; m.vel.z = sz * m.v; m.speed = dt > 0 ? Math.hypot(m.pos.x - x0, m.pos.z - z0) / dt : 0; stuck = want > 1 && m.speed < 0.35 && m.grounded ? stuck + dt : Math.max(0, stuck - dt * 2); m.stuck = stuck;
    pace = damp(pace, m.v, 12, dt); m.gait = !m.grounded ? 'leap' : sp < 0.12 ? 'stand' : sp < 2.5 ? 'walk' : sp < 4.9 ? 'trot' : sp < 8.6 ? 'canter' : 'gallop'; m.anim.setLocomotion(m.speed < 0.15 && Math.abs(m.v) < 0.6 ? 0 : pace, m.w, m.grounded);
    if (m.v > 5.2 && m.rider) trample(sx, sz, dt); for (const [k, t] of trampT) t <= dt ? trampT.delete(k) : trampT.set(k, t - dt);
    sync(dt);
  };
  function trample(sx, sz) { for (const a of G.actors) { if (a === m || a === m.rider || a.dead || a.anchor || a.isMount || a.noTrample || trampT.has(a)) continue; const dx = a.pos.x - (m.pos.x + sx * 1.15), dz = a.pos.z - (m.pos.z + sz * 1.15); if (dx * dx + dz * dz > 1.15 || Math.abs(a.pos.y - m.pos.y) > 1.4) continue; trampT.set(a, 1.1); const R = m.rider, foe = a.faction !== R.faction && a.faction !== 'neutral', k = m.v / 12, s = Math.sign(dx * sz - dz * sx) || 1, ev = { mount: m, rider: R, target: a, speed: m.v, foe, handled: false }; emit('trample', ev); if (!ev.handled) { a.vel.x += sx * m.v * 0.5 + sz * s * 3.5; a.vel.z += sz * m.v * 0.5 - sx * s * 3.5; if (foe) a.hurt(Math.round(14 + 34 * k), R, { type: 'horse', heavy: k > 0.55, dir: { x: sx, z: sz } }); } m.v *= foe ? 0.9 : 0.96; } }
  function sync() { m.root.position.copy(m.pos); m.root.rotation.y = m.yaw; }
  m.sync = sync;
  /** copies the saddle into an actor's root so that rider and horse never slip apart */
  m.carry = R => { m.seat.updateWorldMatrix(true, false); m.seat.matrixWorld.decompose(pa, qa, sc); EY.setFromQuaternion(qa, 'YXZ'); R.pos.copy(pa); R.yaw = EY.y; R.root.rotation.order = 'YXZ'; R.root.position.copy(pa); R.root.rotation.set(EY.x * 0.72, EY.y, EY.z); };
  const place = m.place.bind(m); m.place = (x, z, yaw, y) => { place(x, z, yaw, y); m.v = m.w = 0; m.grounded = true; refuse = halting = hold = 0; sync(); if (m.rider && m.rider !== G.player) m.carry(m.rider); return m; };
  // ------------------------------------------------------------------ nobody in the saddle, or an NPC in it
  function wayTo(dt, x, z, speed, stop) { const d = Math.hypot(x - m.pos.x, z - m.pos.z); if (d < stop) { m.drive(dt, null, 0, { brake: m.v > 3 }); return d; } let dir = Math.atan2(x - m.pos.x, z - m.pos.z); if (stuck > 0.7) { free = 1.1; side = side || (Math.sin(m.uid * 7.1) > 0 ? 1 : -1); if (stuck > 1.6) { side = -side; stuck = 0; } } if (free > 0) { free -= dt; dir += side * 1.25; } else side = 0; m.drive(dt, dir, Math.min(speed, 1.2 + (d - stop) * 1.15)); return d; }
  m.update = dt => {
    if (m.invuln > 0) m.invuln -= dt; if (m.stun > 0) m.stun -= dt; if (m.rider?.removed) m.rider = null; const R = m.rider; if (R && R === G.player && R.horse === m && !R.dead) return; // his rider steps him, so the pair stay locked together
    if (m.dead) { m.drive(dt, null, 0, { brake: true }); visual.update(dt); return; }
    const g = m._go || (R && R._go), f = m._follow || (R && R._follow); if (m.control) m.control(dt); else if (g) { g.t -= dt; const d = wayTo(dt, g.x, g.z, g.speed, Math.max(g.stop, 0.9)); if (d < Math.max(g.stop, 0.9)) g.done(true); else if (g.t <= 0) { m.place(g.x, g.z); g.done(true); } }
    else if (f) { const t = f.target.horse || f.target, ry = t.yaw, x = t.pos.x - Math.sin(ry) * (f.dist + 1.5) + Math.cos(ry) * f.side, z = t.pos.z - Math.cos(ry) * (f.dist + 1.5) - Math.sin(ry) * f.side, d = Math.hypot(x - m.pos.x, z - m.pos.z); if (d > 80) m.place(x, z, ry); else wayTo(dt, x, z, clamp(d * 1.5 + Math.hypot(t.vel.x, t.vel.z), 1.5, 12), 1.6); }
    else if (call) { call.t += dt; const d = wayTo(dt, call.who.pos.x, call.who.pos.z, dist2(m.pos, call.who.pos) > 14 ? 10 : 4, 2.7); if (d < 2.7) { call = null; m.clip('nod'); emit('mount-arrived', { mount: m }); } else if (call.t > 9) { const w = call.who, y = w.yaw + 2.4; m.place(w.pos.x + Math.sin(y) * 2.8, w.pos.z + Math.cos(y) * 2.8, w.yaw); call = null; } }
    else if (R?.brain?.ride) R.brain.ride(m, dt, R); else if (m.brain) { if (!m.brain.update(m, dt)) m.drive(dt, null, 0); } else if (m._face) { const y = m._face.yaw ?? yawTo(m.pos, m._face.at.pos || m._face.at); m.drive(dt, Math.abs(wrapPi(y - m.yaw)) > 0.04 ? y : null, 0.01); if ((m._face.t -= dt) <= 0) m._face = null; } else m.drive(dt, null, 0);
    visual.update(dt); if (R) m.carry(R);
  };
  const die = m.hurt.bind(m); m.hurt = (n, from, info) => { const r = die(n, from, info); if (!m.dead) { if (!m.calm && m.grounded && n > 18 && hold <= 0 && m.v < 3) m.rear(); else m.clip('hit'); } return r; };
  const rem = m.remove.bind(m); m.remove = () => { handle?.remove(); handle = null; if (m.rider && m.rider !== G.player) m.rider.anchor = null; rem(); };
  sync(); m.setRideable(!spec.rider); if (spec.rider) mountRider(spec.rider, m); return m;
}
/** put an NPC in the saddle. His moveTo / follow / face orders then move the horse. */
export function mountRider(actor, m) { m.rider = actor; actor.horse = m; actor.anchor = m.seat; actor.ghost = true; actor.mounted = true; m.faction = actor.faction; m.setRideable(false); actor.anim.setStance('ride'); m.carry(actor); const go = actor.face.bind(actor); actor.face = t => { if (actor.horse) m.face(t); else go(t); }; return m; }
export function unseatRider(actor, { clip = 'dismount', side = 1 } = {}) { const m = actor.horse; if (!m) return; actor.horse = null; m.rider = null; m.faction = 'neutral'; actor.anchor = null; actor.ghost = false; actor.mounted = false; const x = m.pos.x + Math.cos(m.yaw) * side * 1.15, z = m.pos.z - Math.sin(m.yaw) * side * 1.15; actor.root.rotation.set(0, m.yaw, 0); actor.place(x, z, m.yaw, G.world.groundY(x, z, m.pos.y + 0.8)); actor.anim.setStance('relaxed'); if (clip) actor.play(clip === 'dismount' ? 'land' : clip); m.setRideable(true); }
