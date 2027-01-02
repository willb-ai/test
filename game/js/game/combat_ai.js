// How men fight when they mean to live: they circle, they wait for a friend to draw your eye, one steps in, the others give him room.
// A blow costs a token. Only so many are out at once, and never two in the same instant, so that every one of them can be read and answered.
import * as THREE from 'three';
import { G, emit, clamp, damp, dampAngle, wrapPi, dist2, yawTo, forward } from '../core/ctx.js';
import { CLIPS } from '../chars/anim.js';
import { MOVES, ARCH, CHAMPION, archOf, isShield } from './combat_data.js';
import { createMount, mountRider } from './player_mount.js';
const v = new THREE.Vector3(), w = new THREE.Vector3(), rnd = Math.random, pick = L => { let s = 0; for (const e of L) s += e[1]; let r = rnd() * s; for (const e of L) if ((r -= e[1]) <= 0) return e[0]; return L[0][0]; };
export function createAI(C) {
  const { cb } = C, threat = new Map(); let slotT = 0;
  const T = t => { let e = threat.get(t); if (!e) threat.set(t, e = { last: -9, lastShot: -9, slots: [] }); return e; };
  const live = a => a && !a.dead && !a.removed && !a.nonCombat;
  const busy = a => a._cb?.act || a.brain?.state === 'press';
  /** may this man strike that one now? */
  function token(a, t, shot) {
    const e = T(t), P = t === G.player, now = G.time; let n = 0; if (!shot) for (const b of G.actors) if (b !== a && b.brain?.target === t && !b.dead && busy(b) && !b._cb?.act?.m.shot) n++; if (shot) { if (now - e.lastShot < (P ? 1.15 : 0.5)) return false; e.lastShot = now; return true; }
    let max = 2; if (P) { let near = 0; for (const b of G.actors) if (b.brain?.target === t && !b.dead && !b.withdrawn && dist2(b.pos, t.pos) < 9) near++; max = near >= 5 ? C.rules.maxAttackers : 1; if (C.cb(t).stag > 0 || C.cb(t).down > 0) return false; if (C.riposte) return false; }
    if (n >= max || now - e.last < (P ? 0.55 : 0.2)) return false; e.last = now; return true;
  }
  const unseen = a => { const c = G.camera; c.getWorldDirection(w); v.copy(a.pos).sub(c.position); v.y = 0; w.y = 0; return v.dot(w) < 0; };

  function give(a, o = {}) {
    const type = archOf(a, o.type), A = ARCH[type], B = cb(a); B.arch = type; B.type = A.type; B.max = o.poise || A.poise; B.poise = B.max; if (o.combatant) a.combatant = true;
    const b = a.brain = { combat: true, moves: true, type, A, aggro: o.aggro ?? 18, leash: o.leash ?? 60, hold: !!o.hold, escort: o.escort || null, side: o.side ?? 0, home: { x: a.pos.x, z: a.pos.z, yaw: a.yaw }, target: null, force: null, state: 'watch', t: 0, cool: 0.6 + rnd() * 1.2, retarget: rnd() * 0.4, slot: null, seed: rnd() * 6.28, queue: [], ammo: 1, guardT: 0, drift: rnd() < 0.5 ? 1 : -1, phase: 0, pat: 0, stuck: 0, go: null };
    C.enlist(a, o.group); a.anim.setStance('relaxed');
    b.update = (actor, dt) => { think(a, b, dt); return true; };
    b.onHurt = (from, n) => { if (b.sleep) return; if (a.champion) { b.took = G.time - (b.tookT || -9) < 1.6 ? (b.took || 0) + 1 : 1; b.tookT = G.time; if (b.took >= 2 && !B.act) { b.took = 0; b.turnBack = 0.26; } } b.hold = false; b.calm = 0; if (from && C.hostile(a, from) && (!b.target || rnd() < 0.5)) { b.target = from; b.retarget = 1.5; } for (const m of B.group?.all || []) if (m !== a && !m.brain?.target && m.brain?.combat && !m.brain.sleep && dist2(m.pos, a.pos) < 20) { m.brain.target = from; m.brain.hold = false; } };
    b.withdraw = (i, n, g) => { b.state = 'withdraw'; b.t = 0; b.rank = i; a.withdrawn = true; C.interrupt(a); const p = G.player?.pos || a.pos; let x = 0, z = 0; for (const m of g.all) { x += m.pos.x; z += m.pos.z; } x /= g.all.size; z /= g.all.size; const e = g.exit, y = e ? yawTo(a.pos, e) : Math.atan2(x - p.x, z - p.z); b.exit = y; b.queue.length = 0; if (i === 0) a.play('command', { upper: true }); };
    b.standDown = () => { b.force = null; b.target = null; b.state = 'calm'; b.t = 0; C.interrupt(a); };
    b.remount = () => {}; if (a.horse) b.ride = ride(a, b); return b;
  }
  /** put a man on a horse and teach the pair to charge */
  function saddle(a, { coat, horse } = {}) { const m = horse || createMount({ x: a.pos.x, z: a.pos.z, yaw: a.yaw, coat: coat || ['bay', 'chestnut', 'grey', 'dun', 'black'][a.uid % 5], faction: a.faction, rideable: false }); mountRider(a, m); m.combatMount = true; if (!a.brain?.combat) give(a, {}); a.brain.ride = ride(a, a.brain); return m; }

  // ---------------------------------------------------------------- choosing a man
  function seek(a, b) {
    if (b.force) { b.target = live(b.force) || b.force === C.rules.protect ? b.force : null; if (b.target) return; b.force = null; } let best = null, bs = 1e9; const R = b.target ? b.leash : b.aggro;
    for (const t of G.actors) { if (!live(t) || t.withdrawn || t.isMount || !C.hostile(a, t)) continue; let d = dist2(a.pos, t.pos); if (d > R || Math.abs(t.pos.y - a.pos.y) > 9) continue; if (t === G.player && t.hidden && d > 4 && !b.target) continue; if (t === b.target) d -= 2.5; if (b.type === 'bolas' && t.horse) d -= 30; if (b.type === 'lancero' && t.horse) d -= 5; let n = 0; for (const o of G.actors) if (o !== a && o.brain?.target === t && !o.dead) n++; d += n * (t === G.player ? 0.7 : 2.2); if (d < bs) { bs = d; best = t; } }
    if (best !== b.target) { b.target = best; if (best && b.state === 'watch') { b.state = 'circle'; a.anim.setStance(b.A.type === 'shot' ? 'aim' : 'combat'); a.anim.lookAt?.(best); emit('alert', { actor: a, target: best }); } }
  }
  // ---------------------------------------------------------------- feet
  function walk(a, b, x, z, speed, dt, face) {
    let dx = x - a.pos.x, dz = z - a.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; let s = Math.min(speed, d * 2.4); if (d < 0.12) s = 0;
    if (s > 0.8 && a.speed < s * 0.25) { b.stuck += dt; if (b.stuck > 0.45) b.slip = 0.9; } else b.stuck = Math.max(0, b.stuck - dt); if (b.slip > 0) { b.slip -= dt; const k = b.drift * 1.15, c = Math.cos(k), q = Math.sin(k), X = dx * c - dz * q; dz = dx * q + dz * c; dx = X; if (b.slip <= 0) { b.stuck = 0; b.drift *= -1; } }
    for (const o of G.actors) { if (o === a || o.dead || o.faction !== a.faction) continue; const ex = a.pos.x - o.pos.x, ez = a.pos.z - o.pos.z, q = ex * ex + ez * ez; if (q < 1.7 && q > 1e-4) { const f = (1.7 - q) * 0.55; dx += ex * f; dz += ez * f; } }
    const T = G.terrain; if (T && T.waterLevel != null) { const wy = T.heightAt(a.pos.x + dx * 1.2, a.pos.z + dz * 1.2); if (wy < T.waterLevel - 0.9) s = 0; }
    const k = 1 - Math.exp(-(s > 2.4 ? 7 : 9) * dt); a.vel.x += (dx * s - a.vel.x) * k; a.vel.z += (dz * s - a.vel.z) * k; const y = face ? yawTo(a.pos, face.pos || face) : s > 0.3 ? Math.atan2(dx, dz) : a.yaw; a.yaw = dampAngle(a.yaw, y, face ? 8 : 7, dt); return d;
  }
  const still = (a, dt, face) => { const k = Math.exp(-10 * dt); a.vel.x *= k; a.vel.z *= k; if (face) a.yaw = dampAngle(a.yaw, yawTo(a.pos, face.pos || face), 7, dt); };

  // ---------------------------------------------------------------- one mind, one frame
  function think(a, b, dt) {
    const B = cb(a), A = b.A; b.t += dt; b.cool -= dt; if (B.act) return; if (a.stun > 0) return; if (B.root > 0) { still(a, dt, b.target); return; }
    if (b.state === 'withdraw') return leave(a, b, dt); if (b.sleep) { still(a, dt, G.player); return; } if (b.state === 'calm') { const p = G.player; if (b.t < 2.4 && p) walk(a, b, a.pos.x - Math.sin(a.yaw) * 2, a.pos.z - Math.cos(a.yaw) * 2, 1.1, dt, p); else still(a, dt); if (b.t > 0.3 && b.t < 0.5) a.anim.setStance('relaxed'); return; }
    if ((b.retarget -= dt) <= 0) { b.retarget = 0.45 + rnd() * 0.2; seek(a, b); } const t = b.target;
    if (!t || ((t.dead || t.removed || t.withdrawn || t.nonCombat) && t !== C.rules.protect)) { b.target = null; if (b.state !== 'watch') { b.state = 'watch'; b.queue.length = 0; b.retarget = 0; C.lower(a); a.anim.setStance('relaxed'); a.anim.lookAt?.(null); a.human.expression?.('neutral'); } return rest(a, b, dt); }
    if (A.civil) return flee(a, b, t, dt); const d = dist2(a.pos, t.pos);
    if (b.leash < 200 && !b.force && Math.hypot(a.pos.x - b.home.x, a.pos.z - b.home.z) > b.leash && !b.escort) { b.target = null; b.retarget = 2; return; }
    if (b.queue.length && B.stag <= 0) return combo(a, b, t, d, dt); if (A.ranged && !b.force) return ranged(a, b, t, d, dt); if (A.brace && t.horse && brace(a, b, t, d, dt)) return; if (B.brace) unbrace(a);
    if (a.champion || b.arena) return champion(a, b, t, d, dt); melee(a, b, t, d, dt);
  }
  function rest(a, b, dt) {
    const e = b.escort; if (e && !e.dead) { const ry = e.yaw, D = 2.2 + (b.side ? 0 : 1), x = e.pos.x - Math.sin(ry) * D + Math.cos(ry) * (b.side || 0), z = e.pos.z - Math.cos(ry) * D - Math.sin(ry) * (b.side || 0), d = Math.hypot(x - a.pos.x, z - a.pos.z); if (d > 70) { a.place(x, z); return; } if (d > (b.trail ? 0.7 : 1.9)) { b.trail = true; walk(a, b, x, z, clamp(d * 1.3, 1.2, d > 8 ? 6.4 : Math.max(3.4, e.speed + 0.5)), dt); } else { b.trail = false; still(a, dt); } return; }
    const h = b.home, d = Math.hypot(h.x - a.pos.x, h.z - a.pos.z); if (d > 1.2 && !b.hold && !b.stay) walk(a, b, h.x, h.z, 1.5, dt); else { still(a, dt); if (d < 1.4) a.yaw = dampAngle(a.yaw, h.yaw, 2, dt); }
  }
  /** civilians are never a target: they get out of the way with what they can carry */
  function flee(a, b, t, dt) { const d = dist2(a.pos, t.pos); if (d < 11) { const y = yawTo(t.pos, a.pos) + Math.sin(b.seed) * 0.5; walk(a, b, a.pos.x + Math.sin(y) * 6, a.pos.z + Math.cos(y) * 6, d < 7 ? b.A.run : 2.4, dt); } else still(a, dt, t); }

  function melee(a, b, t, d, dt) {
    const B = cb(a), A = b.A, e = b.slot, ring = A.ring + (t.horse ? 0.8 : 0); if (b.state === 'watch') b.state = 'circle';
    if (b.state === 'press') { const m = MOVES[b.plan[0]], want = m.reach + m.lunge * 0.55 + t.radius - 0.25; if (b.t > 2.6 || (t === G.player && cb(t).down > 0)) { b.state = 'circle'; b.cool = 0.5; return; } if (d <= want) { b.state = 'strike'; b.queue = b.plan.slice(); return combo(a, b, t, d, dt); } walk(a, b, t.pos.x, t.pos.z, A.run * (d > 5 ? 1 : 0.62), dt, t); return; }
    if (b.state === 'back') { const y = yawTo(t.pos, a.pos); if (b.t > 0.9 || d > ring) b.state = 'circle'; else { walk(a, b, a.pos.x + Math.sin(y) * 2, a.pos.z + Math.cos(y) * 2, 1.9, dt, t); return; } }
    if (d > ring + 5) { walk(a, b, t.pos.x + Math.sin(e ?? b.seed) * ring, t.pos.z + Math.cos(e ?? b.seed) * ring, d > 12 ? A.run : A.run * 0.8, dt, d < 9 ? t : null); return; }
    if (b.cool <= 0 && B.stag <= 0) { const late = t === G.player && unseen(a) ? 0.7 : 0; if (d < A.engage + (t.horse ? 2 : 0) && b.cool < -late && token(a, t)) { b.plan = (b.force === C.rules.protect && b.force ? 'murder' : pick(A.moves)).split('+'); b.state = 'press'; b.t = 0; if (rnd() < 0.3) C.sfx('shout_m', a, { vol: 0.5 }); return; } if (b.cool < -1.5) b.cool = 0.25; }
    // the long part of any fight: looking for the gap
    const y = (e ?? yawTo(t.pos, a.pos)) + Math.sin(G.time * 0.5 + b.seed) * 0.22, r = ring + Math.sin(G.time * 0.9 + b.seed * 2) * 0.35; const gap = walk(a, b, t.pos.x + Math.sin(y) * r, t.pos.z + Math.cos(y) * r, d < ring - 1 ? 2.4 : A.walk + (Math.abs(d - ring) > 1.6 ? 1.4 : 0), dt, t); if (B.block && gap > 2.5) C.lower(a);
  }
  function combo(a, b, t, d, dt) {
    const id = b.queue.shift(), m = MOVES[id], A = b.A; if (!m) return; if (d > m.reach + m.lunge + 1.6 && !m.shot) { b.queue.length = 0; b.state = 'circle'; b.cool = 0.4; return; }
    const more = b.queue.length, mv = more ? { ...m, rec: Math.min(m.rec, 0.26) } : m; C.begin(a, mv, { target: t, onDone: ok => { if (!ok) { b.queue.length = 0; } if (!b.queue.length) { b.state = a.champion ? 'circle' : 'back'; b.t = 0; b.cool = A.cool[0] + rnd() * (A.cool[1] - A.cool[0]) * (a.champion ? 0.5 : 1); if (cb(t).hurtT < 1) b.cool += 0.3; } } });
  }
  // ---------------------------------------------------------------- stones and bolts
  function ranged(a, b, t, d, dt) {
    const A = b.A, B = cb(a); if (A.sidearm) { const close = d < 3.6; if (close !== !!b.side2 && B.stag <= 0) { b.side2 = close; b.prime ??= a.weapon; const k = close ? A.sidearm : b.prime; a.human.equip('R', k); a.weapon = k; a.anim.setStance(close ? 'combat' : 'aim'); a.anim.stop?.(0.2); } if (close) { B.type = 'sword'; return melee(a, b, t, d, dt); } B.type = A.type; }
    if (d < A.near && !A.sidearm) { if (d < 2.3 && b.cool < 0.5 && token(a, t)) { b.queue = pick(A.moves).split('+'); return combo(a, b, t, d, dt); } const y = yawTo(t.pos, a.pos) + b.drift * 0.5; walk(a, b, a.pos.x + Math.sin(y) * 5, a.pos.z + Math.cos(y) * 5, A.run, dt, null); b.cool = Math.max(b.cool, 0.35); return; }
    if (b.los === undefined || (b.losT -= dt) <= 0) { b.losT = 0.5; C.chest(a, v); v.y += 0.35; C.chest(t, w); b.los = G.world.clear_los(v.clone(), w.clone()); for (const o of G.actors) if (b.los && o !== a && o !== t && !o.dead && o.faction === a.faction && !(MOVES.sling === MOVES[A.ranged[0][0]])) { const k = clamp(((o.pos.x - a.pos.x) * (t.pos.x - a.pos.x) + (o.pos.z - a.pos.z) * (t.pos.z - a.pos.z)) / (d * d)); if (k > 0.05 && k < 0.95 && Math.hypot(a.pos.x + (t.pos.x - a.pos.x) * k - o.pos.x, a.pos.z + (t.pos.z - a.pos.z) * k - o.pos.z) < 0.6) b.los = false; } }
    if (A.reload && b.cool > 0 && b.fired) { still(a, dt, t); if (!a.anim.busy && b.cool > 0.6) a.play(A.reload, { speed: 0.55 }); return; }
    if (b.cool <= 0 && d < A.far + 8 && b.los && token(a, t, true)) { b.fired = true; const id = b.volley ? 'sling' : pick(A.ranged); b.volley = false; C.begin(a, MOVES[id], { target: t, onDone: ok => { b.cool = ok ? A.cool[0] + rnd() * (A.cool[1] - A.cool[0]) : 0.8; b.shift = rnd() < 0.4 ? 1.6 : 0; } }); return; }
    const y = (b.slot ?? yawTo(t.pos, a.pos)) + (b.los ? 0 : b.drift * 0.5); if (!b.los || d > A.far || b.shift > 0) { b.shift -= dt; const r = clamp(d, A.near + 2, A.ring + 4); walk(a, b, t.pos.x + Math.sin(y + (b.shift > 0 ? b.drift * 0.35 : 0)) * r, t.pos.z + Math.cos(y + (b.shift > 0 ? b.drift * 0.35 : 0)) * r, d > A.far ? A.run : 2.3, dt, d < 24 ? t : null); } else still(a, dt, t);
  }
  // ---------------------------------------------------------------- spears against horses
  function brace(a, b, t, d, dt) {
    const B = cb(a), m = t.horse, coming = Math.abs(wrapPi(yawTo(m.pos, a.pos) - m.yaw)) < 0.9 && (m.v || 0) > 2.5; if (d > 17 || (!coming && !B.brace)) return false; if (B.brace && ((!coming && d > 5) || m.v < 1.2 && d < 4)) { unbrace(a); return false; }
    still(a, dt, m); if (!B.brace) { B.brace = true; a.anim.setStance('crouch'); const h = a.play('spear_thrust', { speed: 0.02 }); a.anim.seek?.((CLIPS.spear_thrust?.hit || 0.3) * 0.82); C.sfx('shout_m', a, { vol: 0.5 }); emit('brace', { actor: a, against: t }); } return true;
  }
  function unbrace(a) { const B = cb(a); if (!B.brace) return; B.brace = false; a.anim.setStance('combat'); a.anim.stop?.(0.2); }
  /** a horse has run into a man: player_mount.js asks, we answer */
  function trampled(ev) {
    const { mount: m, rider: R, target: t, speed } = ev; if (!t || t.dead) return; const B = t._cb; if (!ev.foe) { ev.handled = false; return; } if (C.civil(t) || t.withdrawn) { ev.handled = true; t.vel.x += Math.cos(m.yaw) * 4; t.vel.z -= Math.sin(m.yaw) * 4; return; }
    if (B?.brace && C.facing(t, m, 0.9)) { ev.handled = true; m.v = 0; m.rear?.(); C.sfx('hit_flesh', m); G.fx.burst('dust', m.pos, { n: 14 }); m.hp -= 34; emit('impaled', { mount: m, rider: R, by: t }); if (m.hp <= 0) { C.unhorse(R, t); m.hp = 0; m.dead = true; m.clip?.('death'); } else if (R) { C.damage(R, 22, t, { type: 'spear', poise: 99, heavy: true }); } C.stagger(t, R, 0.8, Math.sin(m.yaw), Math.cos(m.yaw), 4); return; }
    ev.handled = true; const k = clamp(speed / 12), sx = Math.sin(m.yaw), sz = Math.cos(m.yaw), s = Math.sign((t.pos.x - m.pos.x) * sz - (t.pos.z - m.pos.z) * sx) || 1, hill = clamp(1 - Math.max(0, m.grade || 0) * 1.5, 0.35, 1), dx = sx + sz * s * 0.6, dz = sz - sx * s * 0.6; C.damage(t, (18 + 44 * k) * hill, R, { type: 'horse', heavy: k > 0.5, dir: { x: dx, z: dz }, knock: 4 + 5 * k * hill, poise: 30 + 90 * k * hill }); G.fx.burst('dust', t.pos, { n: 12 }); if (R === G.player) C.shake(0.2);
  }
  // ---------------------------------------------------------------- horsemen: charge, pass through, wheel, come again
  function ride(a, b) {
    let st = 'form', t = 0, dir = a.yaw, turn = 1, hit = new Set(), lance = 0;
    return (m, dt) => {
      const B = cb(a); t += dt; lance -= dt; if (a.dead || m.tripped > 0) { m.drive(dt, null, 0, { brake: true }); return; } if (b.sleep) { m.drive(dt, null, 0); return; } if ((b.retarget -= dt) <= 0) { b.retarget = 0.5; const was = b.target; seek(a, b); if (b.target && b.target !== was) { st = 'form'; t = 0; } } const T = b.target;
      if (!T || T.dead || T.removed) { const e = b.escort; b.target = null; if (e && !e.dead) { const q = e.horse || e, x = q.pos.x - Math.sin(q.yaw) * 4 + Math.cos(q.yaw) * (b.side || 2.5), z = q.pos.z - Math.cos(q.yaw) * 4 - Math.sin(q.yaw) * (b.side || 2.5), d = Math.hypot(x - m.pos.x, z - m.pos.z); m.drive(dt, d > 2 ? Math.atan2(x - m.pos.x, z - m.pos.z) : null, clamp(d * 1.1, 1.5, 11)); } else m.drive(dt, null, 0); return; }
      const P = T.horse?.pos || T.pos, d = dist2(m.pos, P), y = yawTo(m.pos, P); a.anim.aim(clamp(wrapPi(y - m.yaw), -1.2, 1.2), -0.12);
      if (st === 'form') { m.drive(dt, y, d < 9 ? 4 : 9); if (d < 9 && t > 2.2) { st = 'away'; t = 0; dir = m.yaw; } else if (Math.abs(wrapPi(y - m.yaw)) < 0.3 && d > 7) { st = 'charge'; t = 0; hit.clear(); if (rnd() < 0.5) C.sfx('santiago_cry', a, { vol: 0.5 }); } }
      else if (st === 'charge') { const aim = y + clamp(1.15 / Math.max(d, 1.2), 0, 0.5) * turn; m.drive(dt, aim, 12.2); if (d < 3.6 && lance <= 0 && !B.act) { lance = 1.6; C.begin(a, MOVES[/lance|partisan/.test(a.weapon) ? 'saddle_lance' : 'saddle'], { target: T }); } if (d < 2.2 || t > 6 || Math.abs(wrapPi(y - m.yaw)) > 1.3) { st = 'away'; t = 0; dir = m.yaw; turn = -turn; } }
      else { m.drive(dt, dir + Math.sin(t) * 0.15 * turn, 9); if (t > 1.7 || m.stuck > 0.4) { st = 'form'; t = 0; } }
    };
  }
  // ---------------------------------------------------------------- one man worth remembering
  function champion(a, b, t, d, dt) {
    const B = cb(a), P = CHAMPION[b.style || 'steel'], h = a.hp / a.maxHp, ph = Math.min(P.length - 1, h > 0.66 ? 0 : h > 0.33 ? 1 : 2), ring = 3.9; if (ph > b.phase) { b.phase = ph; b.pat = 0; b.cool = 1.5; b.pause = 1.5; B.poise = B.max; B.max *= 1.1; C.sfx(a.faction === 'inca' ? 'pututu' : 'drum', a); a.play(a.faction === 'inca' ? 'raise_sword' : 'command'); emit('champion-phase', { actor: a, phase: ph }); volley(a); } if (b.pause > 0) { b.pause -= dt; still(a, dt, t); return; }
    if (b.turnBack > 0) { b.turnBack -= dt; still(a, dt, t); if (b.turnBack <= 0 && d < 3.4) { C.raise(a, 0.6); b.counter = 0.5; } return; } if (b.counter > 0) { still(a, dt, t); if ((b.counter -= dt) <= 0 && d < 3.6) { C.lower(a); b.plan = [b.phase ? 'shove' : 'quick1', /axe/.test(b.style) ? 'axe_wide' : b.style === 'spear' ? 'spear_poke' : b.style === 'steel' ? 'cut3' : 'quick3']; b.queue = b.plan.slice(); return combo(a, b, t, d, dt); } return; } // he lets two land, then he has your measure
    const A = b.arena; if (A && Math.hypot(a.pos.x - A.x, a.pos.z - A.z) > A.r) { walk(a, b, A.x, A.z, 2.6, dt, t); return; }
    if (b.state === 'press') { const m = MOVES[b.plan[0]], want = m.reach + m.lunge * 0.7 + t.radius - 0.2; if (d <= want) { b.state = 'strike'; b.queue = b.plan.slice(); return combo(a, b, t, d, dt); } if (b.t > 3.5) { b.state = 'circle'; b.cool = 0.3; return; } walk(a, b, t.pos.x, t.pos.z, d > 6 ? 4.6 : 3.1, dt, t); return; }
    if (b.cool <= 0 && !(t === G.player && cb(t).down > 0)) { const L = P[ph]; b.plan = L[b.pat++ % L.length].split('+'); b.state = 'press'; b.t = 0; return; }
    const y = yawTo(t.pos, a.pos) + b.drift * 0.45; if (rnd() < dt * 0.25) b.drift *= -1; walk(a, b, t.pos.x + Math.sin(y) * ring, t.pos.z + Math.cos(y) * ring, 1.35, dt, t);
  }
  /** a captain lifts his hand and the slingers let go together */
  function volley(a) { const g = cb(a).group; if (!g) return; let n = 0; for (const m of g.all) if (!m.dead && m.brain?.A.ranged && m.brain.target) { m.brain.cool = 0.15 * n++; m.brain.volley = true; } if (n) T(G.player).lastShot = -9; }
  // ---------------------------------------------------------------- leaving, with their backs straight
  function leave(a, b, dt) { const p = G.player; if (b.t < 0.05 + b.rank * 0.12) { still(a, dt, p); return; } const y = b.exit + (b.rank % 3 - 1) * 0.07; if (b.t < 2.6 && p) { if (isShield(a.offhand) && b.t > 0.3) C.raise(a, 0.4); walk(a, b, a.pos.x + Math.sin(y) * 4, a.pos.z + Math.cos(y) * 4, 1.5, dt, p); } else { a.anim.setStance('relaxed'); walk(a, b, a.pos.x + Math.sin(y) * 5, a.pos.z + Math.cos(y) * 5, 3.1, dt); } const d = p ? dist2(a.pos, p.pos) : 99; if (!b.keep && (d > 62 || (b.t > 16 && d > 26 && unseen(a)) || b.t > 45)) a.remove(); }

  // ---------------------------------------------------------------- shared between them
  /** places round each target, spread so that nobody stands in another man's swing and the bold ones work round behind */
  function slots() {
    const by = new Map(); for (const a of G.actors) { const b = a.brain; if (!b?.combat || a.dead || a.withdrawn || !b.target || a.horse) continue; let L = by.get(b.target); if (!L) by.set(b.target, L = []); L.push(a); }
    for (const [t, L] of by) { for (const a of L) { const b = a.brain, y = yawTo(t.pos, a.pos); let want = b.slot == null ? y : b.slot + wrapPi(y - b.slot) * 0.5; const flank = b.A.flank > 0.5 || (a.uid % 3 === 0 && L.length > 2); if (flank && !a.champion) { const back = wrapPi(t.yaw + Math.PI + b.drift * 1.05); want += clamp(wrapPi(back - want), -0.35, 0.35) * b.A.flank; } b.slot = want; } L.sort((a, b) => wrapPi(a.brain.slot) - wrapPi(b.brain.slot)); const n = L.length, min = Math.min(0.85, Math.PI * 1.7 / n); if (n > 1) for (let it = 0; it < 3; it++) for (let i = 0; i < n; i++) { const a = L[i].brain, c = L[(i + 1) % n].brain; if (n === 2 && i === 1) break; let g = wrapPi(c.slot - a.slot); if (g < 0 && g > -0.01) g = 0; if (g >= 0 && g < min) { const k = (min - g) * 0.5; a.slot -= k; c.slot += k; } } }
  }
  /** he sees it coming: some men get a shield in the way */
  function warn(att, t, heavy) { for (const a of G.actors) { const b = a.brain; if (!b?.combat || a.dead || a === att || !C.hostile(att, a)) continue; if (a !== t && dist2(a.pos, att.pos) > 2.6) continue; const B = cb(a); if (B.act || B.stag > 0 || B.brace || B.root > 0 || b.sleep || !C.facing(a, att, 1.0) || dist2(a.pos, att.pos) > 4) continue; const g = b.withdrawn ? 0.9 : b.A.guard * (B.hurtT < 0.7 ? 1.25 : 1) * (isShield(a.offhand) ? 1 : 0.7); if (rnd() < g) { C.raise(a, 0.55 + rnd() * 0.4); if (!heavy && rnd() < b.A.parry) B.parryOk = 0.45; } } }
  function update(dt) { if ((slotT -= dt) <= 0) { slotT = 0.35; slots(); for (const t of [...threat.keys()]) if (t?.dead || t?.removed) threat.delete(t); }
    for (const a of G.actors) { const b = a.brain; if (!b?.combat) continue; if (a._follow && !a.dead) { b.saved ||= { ...a._follow }; if ((b.look = (b.look || 0) - dt) <= 0) { b.look = 0.5; seek(a, b); } if (b.target && dist2(a.pos, b.target.pos) < 13) { a._follow = null; b.resume = true; } } else if (b.resume && !b.target && b.state === 'watch' && !b.escort) { a.follow(b.saved.target, b.saved); b.resume = false; b.saved = null; } }
    for (const m of G.actors) if (m.isMount && !m.combatBalk) { m.combatBalk = true; const prev = m.balk; m.balk = (x, z, h) => { if (prev?.(x, z, h)) return true; if (h.v > 8.5 || h.tripped > 0) return false; for (const s of G.actors) if (s._cb?.brace && !s.dead && s.faction !== h.faction && Math.hypot(s.pos.x - x, s.pos.z - z) < 1.9 && C.facing(s, h, 0.9)) return true; return false; }; } }
  return { give, saddle, update, warn, volley, trampled, reset() { threat.clear(); } };
}
