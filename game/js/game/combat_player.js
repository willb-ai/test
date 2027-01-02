// The player's hands. Light: a three-beat chain that bends with the stick (toward = thrust, across = sweep). Heavy: held, it gathers. Guard: the first instant of it is a parry, and a parry opens a man.
// Legs, dodge, lock-on and lens belong to player.js; this file only asks.
import * as THREE from 'three';
import { G, emit, on, clamp, damp, dampAngle, wrapPi, dist2, yawTo, forward } from '../core/ctx.js';
import { MOVES, RANGED, isShield } from './combat_data.js';
import { createSight } from './combat_fx.js';
const v = new THREE.Vector3(), w = new THREE.Vector3(), o3 = new THREE.Vector3(), CHAIN = ['light1', 'light2', 'light3'], COST = { light1: 5, light2: 5, light3: 8, thrust: 8, sweep: 8, heavy: 15, riposte: 0, saddle: 4, saddle_lance: 7 };
export function createHands(C) {
  const sight = createSight(), H = { lock: null, ranged: null, riposte: null }; let p = null, step = 0, chainT = 0, buf = null, heavyAct = null, lastGuard = -9, parryOk = 0.2, couch = null, couchT = new Map(), R = null, aimed = false, was = null, engaged = false, engT = 0, scaled = false, cryT = 0, lance = false, steadyT = 0, foot = null;
  const cb = a => C.cb(a), can = () => G.mode === 'play' && p && !p.dead && !p.frozen && p.stun <= 0 && !G.director.active && !p.anchor;
  const mod = (k, d = 1) => G.progress?.mod?.(k, d) ?? d, spend = n => { if (n) p.useStamina?.(n); };
  const camYaw = () => p.cam?.moveYaw ?? p.cam?.yaw ?? (G.camera.getWorldDirection(w), Math.atan2(w.x, w.z));
  const stick = () => { const m = G.input.move, l = Math.hypot(m.x, m.y); return l > 0.35 ? { mag: l, yaw: camYaw() + Math.atan2(-m.x, m.y) } : null; };
  function adopt() { if (p === G.player) return; p = G.player; foot = null; buf = heavyAct = couch = null; step = 0; aimed = false; was = null; H.riposte = null; if (!p) return; lance = !!(p.spec.lance ?? p.kind === 'jinete'); setRanged(C.rules.ranged !== undefined ? C.rules.ranged : p.spec.ranged !== undefined ? p.spec.ranged : 'crossbow'); }
  /** who does he mean? the man he has chosen, or the one most nearly in the way */
  function mean(range = 4.6, yaw = null) {
    const L = p.lockTarget; if (L && !L.dead && dist2(L.pos, p.pos) < range + 3 && C.hostile(p, L)) return L; const s = stick(), y = yaw ?? s?.yaw ?? (G.input.device === 'kbm' ? camYaw() * 1 : p.yaw); let b = null, bs = 1e9;
    for (const a of G.actors) { if (!C.hostile(p, a)) continue; const d = dist2(a.pos, p.pos); if (d > range || Math.abs(a.pos.y - p.pos.y) > 2.6) continue; const g = Math.abs(wrapPi(yawTo(p.pos, a.pos) - y)); if (g > 2.1 && d > 1.8) continue; const q = d + g * 1.7 + (a.withdrawn ? 4 : 0) - (cb(a).open > 0 ? 2 : 0) - (a.brain?.target === p ? 0.4 : 0); if (q < bs) { bs = q; b = a; } } return b;
  }
  /** the blade already on its way to him, or to the man he is protecting */
  function danger() { let b = null, bt = 9; for (const a of G.actors) { const c = a._cb?.act; if (!c || a === p || a.dead || c.m.shot || (c.target !== p && c.target !== C.rules.protect)) continue; const t = c.m.wind - c.t; if (t > -0.05 && t < bt && dist2(a.pos, p.pos) < 5) { bt = t; b = a; } } return b; }

  function light() {
    const B = cb(p); if (p.state === 'ride') return saddle(false); const open = openMan(); if (open) return riposte(open); if (p.exhausted) return; const t = mean(), s = stick(); let id = CHAIN[step % 3];
    if (s && t) { const y = yawTo(p.pos, t.pos), off = Math.abs(wrapPi(s.yaw - y)), d = dist2(p.pos, t.pos); if (off < 0.6 && d > 2.5 && step === 0) id = 'thrust'; else if (off > 0.95 && off < 2.3) id = 'sweep'; }
    go(id, t); step = id === 'light3' ? 0 : id === 'thrust' ? 1 : id === 'sweep' ? 2 : step + 1; chainT = 1.15;
  }
  function go(id, t, o = {}) { const B = cb(p), m = MOVES[id]; if (B.block) C.lower(p); spend(COST[id] || 0); C.ai.warn(p, t, !!m.heavy); const act = C.begin(p, m, { target: t, ...o }); if (act && !t) { const s = stick(); act.dir = s ? s.yaw : p.yaw; if (s) p.yaw = s.yaw; } p.strafe = t || (act?.dir ?? null); return act; }
  const openMan = () => { let b = null, bd = 3.4; for (const a of G.actors) if (a._cb?.open > 0 && !a.dead && C.hostile(p, a)) { const d = dist2(a.pos, p.pos); if (d < bd && Math.abs(wrapPi(yawTo(p.pos, a.pos) - p.yaw)) < 1.9) { bd = d; b = a; } } return b; };
  function riposte(t) { H.riposte = t; cb(t).open = 0; p.invuln = Math.max(p.invuln, 0.5); go('riposte', t, { onDone: () => { H.riposte = null; } }); emit('riposte', { actor: p, target: t }); }
  function heavy() { if (p.state === 'ride') return; if (p.exhausted) return; heavyAct = go('heavy', mean(5), { hold: true }); step = 0; }
  function release() { const c = heavyAct; heavyAct = null; if (!c || cb(p).act !== c) return; const k = clamp((c.charge - 0.2) / 0.9); c.hold = false; c.power = 1 + k * 0.9; c.charged = k >= 1; spend(k * 10); c.target ||= mean(5); if (!c.target) c.dir = p.yaw; }

  // ---------------------------------------------------------------- from the saddle
  function saddle() { const m = p.horse; if (!m) return; const t = mean(5.5, p.yaw); C.begin(p, /lance/.test(p.weapon) ? 'saddle_lance' : 'saddle', { target: t }); spend(4); }
  /** the lance tucked hard under the arm and the horse doing the work */
  function couching(dt) {
    const m = p.horse, want = m && p.state === 'ride' && can() && !C.rules.noAttack && G.input.down('heavy') && !p.aiming; for (const [k, t] of couchT) t <= dt ? couchT.delete(k) : couchT.set(k, t - dt);
    if (!want) { if (couch) { couch.stop?.(0.2); couch = null; } return; } if (!couch) { couch = p.anim.play('lance_thrust', { speed: 0.001, upper: true, fade: 0.15 }); p.anim.seek?.(0.34); } if (m.v < 4.5) return;
    const ln = /lance/.test(p.weapon), reach = ln ? 3.9 : 2.7; for (const a of G.actors) { if (!C.hostile(p, a) || couchT.has(a) || a.horse === m) continue; const dx = a.pos.x - m.pos.x, dz = a.pos.z - m.pos.z, f = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw), s = Math.abs(dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw)); if (f < 0.2 || f > reach || s > 1.25) continue; if (a._cb?.brace && C.facing(a, m, 0.9) && !ln) continue; couchT.set(a, 1.2); const d = (ln ? 34 : 22) + m.v * (ln ? 6.5 : 3.6); C.damage(a, d, p, { type: ln ? 'lance' : 'sword', heavy: true, crush: m.v > 8, knock: 4 + m.v * 0.45, poise: 120, dir: { x: Math.sin(m.yaw), z: Math.cos(m.yaw) }, melee: true }); m.v *= 0.9; C.shake(0.28); break; }
  }
  // ---------------------------------------------------------------- guard and parry
  function guard(dt) {
    const B = cb(p), I = G.input, down = can() && I.down('block') && p.state === 'move' && !p.aiming && !C.rules.noGuard; if (I.pressed('block') && down) { const gap = G.time - lastGuard; parryOk = gap < 0.32 ? 0.07 : 0.2 * mod('parry_window'); lastGuard = G.time; if (B.act && B.act.stage === 2 || B.act && B.act.t < B.act.m.wind * 0.5) { C.interrupt(p); heavyAct = null; } if (!B.act && !p.exhausted) { raise(); B.parryOk = parryOk; B.saveOk = parryOk > 0.1 ? 0.34 : 0.1; } }
    if (!down) { if (B.block) { C.lower(p); } return; } if (!B.act && !B.block && B.stag <= 0 && !p.anim.busy && !p.exhausted) raise(); if (p.exhausted && B.block) { C.lower(p); return; }
    const d = danger() || mean(7); p.strafe = d || camYaw(); if (d) p.yaw = dampAngle(p.yaw, yawTo(p.pos, d.pos), 20, dt); if (B.block && I.pressed('light') && isShield(p.offhand)) { I.consume('light'); C.lower(p); C.begin(p, { ...MOVES.shove, wind: 0.2, rec: 0.35, poise: 46 }, { target: mean(3) }); spend(8); }
  }
  function raise() { const B = cb(p); B.block = true; B.blockT = 0; B.hold = 9; p.anim.play('block', { hold: true }); if (B.poise <= 8) B.poise = 20; }
  // ---------------------------------------------------------------- crossbow and arquebus: one answer, then a long silence
  function setRanged(kind, o = {}) { if (!kind) { R = H.ranged = null; if (p) { if (aimed) lowerBow(); p.canAim = false; } return null; } const D = RANGED[kind]; if (!D) return null; R = H.ranged = { kind, D, load: o.loaded === false ? 0 : 1, ammo: o.ammo ?? D.ammo, step: 0 }; if (p) p.canAim = true; return R; }
  function raiseBow() { aimed = true; was = { R: p.weapon, L: p.offhand, sheathed: p.sheathed, stance: p.anim.stance }; p.draw?.(true); p.human.equip('R', R.kind); p.human.equip('L', null); p.weapon = R.kind; p.offhand = null; if (p.state === 'move') p.anim.setStance('aim'); C.sfx('sword_draw', p, { vol: 0.3 }); C.lower(p); C.interrupt(p); heavyAct = null; steadyT = 0; emit('aim', { actor: p, on: true, kind: R.kind }); }
  function lowerBow() { aimed = false; if (!was) return; p.human.equip('R', was.R); p.human.equip('L', was.L); p.weapon = was.R; p.offhand = was.L; if (p.state === 'move') p.anim.setStance(engaged ? 'combat' : p.restStance || 'relaxed'); if (/crossbow|arquebus/.test(p.anim.clip || '')) p.anim.stop(0.15); if (was.sheathed && !engaged) p.sheathe?.(true); if (R && R.load < 1) R.load = Math.floor(R.load * 3 + 1e-3) / 3; was = null; emit('aim', { actor: p, on: false }); }
  function shooting(dt) {
    const want = R && can() && p.aiming && (p.state === 'move' || p.state === 'ride') && !C.rules.noAttack; if (want !== aimed) want ? raiseBow() : lowerBow(); if (!aimed) { sight.update(false, 1, true, dt); return; }
    const I = G.input; steadyT += dt; const still = p.speed < 0.5, steady = steadyT > 0.35 && still && !p.exhausted; sight.update(true, R.load, steady, dt);
    if (R.load < 1) { if (R.ammo <= 0) return; const go = p.speed < 2.2 || p.state === 'ride'; if (go) { const a = R.load; R.load = Math.min(1, R.load + dt / R.D.load); if (Math.floor(a * 3) !== Math.floor(R.load * 3)) C.sfx(R.load >= 1 ? 'hit_metal' : 'climb', p, { vol: 0.35, rate: 1.4 }); } if (!p.anim.busy && R.load < 0.97) p.anim.play('crossbow_reload', { speed: 2.5 / Math.max(1.5, R.D.load / (R.kind === 'arquebus' ? 3 : 2)), upper: p.state === 'ride' }); if (R.load >= 1) { p.anim.stop(0.25); steadyT = 0.1; emit('reloaded', { actor: p, kind: R.kind }); } if (I.pressed('light')) I.consume('light'); return; }
    if (I.pressed('light') || I.pressed('heavy')) { I.consume('light'); I.consume('heavy'); if (R.ammo > 0) fire(steady); }
  }
  function fire(steady) {
    const D = R.D, dir = p.aimDir ? p.aimDir(new THREE.Vector3()) : G.camera.getWorldDirection(new THREE.Vector3()), from = G.camera.position; let far = 90, hit = G.world.raycast(from, dir, far); if (hit) far = hit.t; for (const a of G.actors) { if (!C.hostile(p, a)) continue; C.chest(a, v).sub(from); const t = v.dot(dir); if (t < 1.5 || t > far) continue; v.addScaledVector(dir, -t); if (v.length() < 0.85) far = Math.min(far, t); }
    const at = dir.clone().multiplyScalar(far).add(from), sp = D.spread * (steady ? 0.35 : 2.6) * far; at.x += (Math.random() - 0.5) * sp; at.y += (Math.random() - 0.5) * sp; at.z += (Math.random() - 0.5) * sp; const muzzle = C.fx.tip(p, new THREE.Vector3(), 1); if (muzzle.y < p.pos.y + 0.8) muzzle.y = p.pos.y + 1.45; const gun = R.kind === 'arquebus';
    C.shoot(p, { kind: gun ? 'ball' : 'bolt', from: muzzle, at, speed: D.speed, dmg: D.dmg, type: 'shot', poise: gun ? 140 : 80 }); p.anim.play(gun ? 'arquebus_fire' : 'crossbow_fire', { upper: p.state === 'ride' }); if (gun) p.anim.seek?.(0.28); C.sfx(D.sfx, p); C.shake(D.kick); R.load = 0; R.ammo--; steadyT = 0; if (gun) { G.fx.burst('smoke', muzzle, { n: 26, dir }); G.fx.burst('ember', muzzle, { n: 14, dir }); G.pipeline?.flash?.('#ffd9a0', 0.1); } emit('shot', { actor: p, kind: R.kind, ammo: R.ammo }); startle(gun);
  }
  /** nobody in this hemisphere had heard that sound before */
  function startle(gun) { if (!gun) return; for (const a of G.actors) if (a.brain?.combat && C.hostile(p, a) && dist2(a.pos, p.pos) < 24 && !a._cb.act?.m.armour) { a.brain.cool = Math.max(a.brain.cool, 1.1); a.anim.flinch?.(Math.sin(p.yaw), Math.cos(p.yaw), 0.6); } for (const a of G.actors) if (a.isMount && a.faction !== p.faction && dist2(a.pos, p.pos) < 16) a.rear?.(); }

  // ---------------------------------------------------------------- answers from the ledger
  H.onParry = (from, broke) => { buf = null; cryT = 0; p.anim.setStance('combat'); };
  H.onBlocked = (n, from, info, sh) => { spend(Math.min(30, n * (sh ? 0.45 : 0.75))); if (C.cb(p).stag <= 0) p.anim.flinch?.(Math.sin(p.yaw + Math.PI), Math.cos(p.yaw + Math.PI), 0.5); };
  H.onDodged = from => { if (from.horse) return; const F = cb(from); F.open = Math.max(F.open, 0.95); C.slow(0.42, 0.3); C.fx.opening(from, 0.95); };
  H.onKill = () => {}; H.onShot = () => {};
  H.setLock = a => { if (!G.player) return; if (p !== G.player) adopt(); p.lock ? p.lock(a || null) : (p.lockTarget = a || null); };
  H.setRanged = setRanged; Object.defineProperty(H, 'lock', { get: () => G.player?.lockTarget || null });
  on('dodge', e => { if (e.actor !== p || !p || e.from) return; const B = cb(p); B.dodgeTold = false; B.dodge = true; if (B.act) { C.interrupt(p); heavyAct = null; } C.lower(p); buf = null; p.strafe = null; });
  /** the lance is a horseman's: it comes to hand with the saddle and goes back with it */
  function carry() { const m = p.horse, up = lance && m && p.state === 'ride' && !p.dead; if (up && !foot) { foot = { w: p.weapon, o: p.offhand, m }; p.draw?.(true); p.human.equip('R', 'lance'); p.weapon = 'lance'; if (m.human?.lance) m.human.lance.visible = false; } else if (foot && !m) { const f = foot; foot = null; p.human.equip('R', f.w === 'lance' ? 'sword' : f.w); p.weapon = f.w === 'lance' ? 'sword' : f.w; if (f.m.human?.lance) f.m.human.lance.visible = true; } }
  on('key', k => { if (k === 'KeyG' && G.mode === 'play') C.santiago(); });

  H.update = dt => {
    adopt(); if (!p || p.removed) return; const B = cb(p), I = G.input; if ((engT -= dt) <= 0) { engT = 0.25; const e = C.engaged; if (e !== engaged) { engaged = e; emit('combat-' + (e ? 'start' : 'end'), {}); } } if ((chainT -= dt) <= 0) step = 0;
    if (p.state === 'move' && !p.crouching && !aimed && /^(relaxed|combat)$/.test(p.anim.stance)) { const s = engaged || p.lockTarget ? 'combat' : 'relaxed'; if (p.anim.stance !== s && !(s === 'relaxed' && p.restStance && p.restStance !== 'relaxed')) { p.anim.setStance(s); if (s === 'combat') p.draw?.(); } }
    const bound = B.root > 0; if (bound) { p.moveScale = 0.05; scaled = true; if (I.pressed('light') || I.pressed('jump') || I.pressed('dodge')) { B.root -= 0.3; I.consume('light'); I.consume('dodge'); I.consume('jump'); p.anim.flinch?.(Math.random() - 0.5, Math.random() - 0.5, 0.6); } } else if (B.block) { p.moveScale = 1.7; scaled = true; } else if (scaled) { p.moveScale = 1; scaled = false; }
    if (!B.act && !B.block && p.strafe != null && !p.keepStrafe) p.strafe = null; if (!aimed) carry(); shooting(dt); couching(dt); guard(dt); if (heavyAct && (!I.down('heavy') || !can())) release(); if (heavyAct && cb(p).act !== heavyAct) heavyAct = null;
    if (!can() || C.rules.noAttack || aimed || bound) { buf = null; if (!can() && B.act && p.stun > 0 && B.stag > 0) C.interrupt(p); return; } if (p.state !== 'move' && p.state !== 'ride') { buf = null; return; }
    if (I.pressed('light') && !B.block) buf = { k: 'light', t: 0.34 }; if (I.pressed('heavy')) { if (I.down('block') && (G.progress?.fe ?? 0) >= 100) { I.consume('heavy'); C.santiago(); return; } buf = { k: 'heavy', t: 0.34 }; if (B.block) C.lower(p); }
    if (!buf) return; if ((buf.t -= dt) < 0) { buf = null; return; } const c = B.act; if (c) { if (c.stage < 2 || c.t < c.m.wind + (c.m.chain ?? 0.3)) return; } else if (p.anim.clip && /stagger|knockdown|getup/.test(p.anim.clip) || B.stag > 0) return; const k = buf.k; buf = null; k === 'light' ? light() : heavy();
  };
  H.reset = full => { buf = heavyAct = couch = null; step = 0; H.riposte = null; sight.update(false, 1, true, 0); couchT.clear(); if (aimed && p && !p.removed && !p.dead) lowerBow(); aimed = false; was = null; engaged = false; scaled = false; if (full) p = foot = null; };
  return H;
}
