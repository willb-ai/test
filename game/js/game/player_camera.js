// Third-person camera. One follow rig plus composed modes (vista, boat, fixed, interior); every change of mode is a slow blend of two finished poses, so nothing ever pops.
// Convention: yaw = direction the lens looks (same as actor yaw), pitch > 0 looks DOWN. Movement on the stick is relative to `moveYaw`.
import * as THREE from 'three';
import { G, clamp, lerp, damp, dampAngle, wrapPi, yawTo, smooth } from '../core/ctx.js';
const PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M4 = new THREE.Matrix4();
const solid = c => c.cam !== false && !(c.type === 'cyl' ? c.r < 0.28 : Math.min(c.w, c.d) < 0.22) && (c.y1 - c.y0 > 0.5 || c.y0 > (G.player?.pos.y ?? 0) + 1.6);
const Pose = () => ({ pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 56 });
export const camDir = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
export const camRight = (yaw, out) => out.set(-Math.cos(yaw), 0, Math.sin(yaw));
const orient = (q, yaw, pitch, roll = 0) => q.setFromEuler(E.set(-pitch, yaw + PI, roll));
let zoom = 1, wheelOn = false;
export function createCameraRig(p) {
  if (!wheelOn && G.canvas) { wheelOn = true; G.canvas.addEventListener('wheel', e => { if (G.mode !== 'play') return; zoom = clamp(zoom * Math.exp(e.deltaY * 0.0008), 0.65, 1.7); e.preventDefault(); }, { passive: false }); }
  const C = { mode: 'follow', opts: {}, yaw: p.yaw, pitch: 0.16, moveYaw: p.yaw, viewYaw: p.yaw, viewPitch: 0.16, pace: null, tight: 0, roll: 0 };
  const A = Pose(), B = Pose(), snap = Pose(), off = new THREE.Vector3(), pivot = new THREE.Vector3(), slowPivot = new THREE.Vector3();
  let sy = C.yaw, sp = C.pitch, h = 1.5, dist = 4.5, free = 99, recover = 0, side = 0.36, fov = 56, idle = 9, bump = 0, bumpV = 0, t = 1, dur = 1, mt = 0, settle = null, hidden = false, probeT = 0, tightWant = 0, ox = 0, oy = 0, flick = 0, flickT = 0, heldMove = null, aimK = 0, lockK = 0, vd = 8, by = 0, extra = 0, started = false;
  const feet = o => p.state === 'ride' && p.horse ? o.copy(p.horse.pos) : o.copy(p.pos);
  const inPlay = () => G.mode === 'play' && !p.frozen;
  // ------------------------------------------------------------------ obstruction: one hard centre ray, four soft whiskers
  function reach(from, dir, d, right) {
    let hard = d, soft = d; const W = G.world; let r = W.raycast(from, dir, d + 0.25, solid); if (r) hard = Math.max(0.35, r.t - 0.25);
    for (let i = 0; i < 4; i++) { const a = i < 2 ? (i ? 1 : -1) * 0.3 : 0, b = i < 2 ? 0 : (i === 2 ? 0.26 : -0.22); v2.copy(dir).multiplyScalar(d).addScaledVector(right, a); v2.y += b; const l = v2.length(); v2.multiplyScalar(1 / l); r = W.raycast(from, v2, l + 0.1, solid); if (r) soft = Math.min(soft, Math.max(0.5, r.t - 0.2)); }
    return [hard, Math.min(hard, soft)];
  }
  function lift(pos, gap) { const w = G.world, y = w.terrainAt(pos.x, pos.z) + gap, wl = p.waterAt(pos.x, pos.z); if (pos.y < y) pos.y = y; if (wl != null && pos.y < wl + 0.35) pos.y = wl + 0.35; }
  // ------------------------------------------------------------------ follow
  function follow(dt, out) {
    const I = G.input, ok = inPlay() && C.mode !== 'vista' && C.mode !== 'fixed' && C.mode !== 'boat', st = p.state, riding = st === 'ride' && p.horse, v = riding ? Math.abs(p.horse.v) : Math.hypot(p.vel.x, p.vel.z), lt = p.lockTarget, kbm = I.device === 'kbm';
    aimK = damp(aimK, p.aiming ? 1 : 0, 11, dt); lockK = damp(lockK, lt ? 1 : 0, 6, dt);
    const lx = ok ? I.look.x * lerp(1, 0.55, aimK) : 0, ly = ok ? I.look.y * lerp(1, 0.55, aimK) : 0; idle = Math.abs(lx) + Math.abs(ly) > 1e-4 ? 0 : idle + dt;
    if (lt) { // keep him and the other man both in frame, over the right shoulder
      flick += lx; flickT = Math.abs(lx) > 1e-3 ? 0.25 : flickT - dt; if (flickT <= 0) flick = 0; if (Math.abs(flick) > 0.4) { p.switchTarget?.(flick > 0 ? 1 : -1); flick = 0; }
      const d = Math.hypot(lt.pos.x - p.pos.x, lt.pos.z - p.pos.z), ty = yawTo(p.pos, lt.pos) - clamp(0.5 / Math.max(1, d) + 0.1, 0, 0.35), dy = (lt.pos.y + 1) - (p.pos.y + 1.3); C.yaw = dampAngle(C.yaw, ty, 6, dt); C.pitch = damp(C.pitch + ly * 0.5, clamp(0.2 - Math.atan2(dy, Math.max(2, d)) * 0.6, -0.5, 0.7), 3.5, dt);
    } else {
      C.yaw = wrapPi(C.yaw - lx); C.pitch = clamp(C.pitch + ly, -0.95, 1.25);
      // drift in behind a moving man: gentle with a mouse in the hand, firm on pad, touch and horseback
      const delay = riding ? 0.7 : kbm ? 1.8 : 0.8, k = (riding ? 1.5 : kbm ? 0.55 : 1.3) * smooth(delay, delay + 1, idle) * clamp(v / 4) * (1 - aimK); if (k > 0 && ok) {
        const hy = riding ? p.horse.yaw : st === 'climb' ? p.yaw : Math.atan2(p.vel.x, p.vel.z), d = wrapPi(hy - C.yaw), back = Math.abs(d) > 2.5; if (!back) C.yaw = wrapPi(C.yaw + Math.sin(d) * k * dt * 1.25);
        if (!kbm || riding) C.pitch = damp(C.pitch, 0.17 - clamp(p.grade || 0, -0.6, 0.6) * 0.3, 0.55 * k, dt);
      }
      if (st === 'slide' && idle > 0.35) { C.pitch = damp(C.pitch, 0.3, 2, dt); C.yaw = dampAngle(C.yaw, p.yaw, 1.6, dt); }
      if (st === 'climb') { const a = Math.abs(wrapPi(p.yaw - C.yaw)); if (a > 1.5) C.yaw = dampAngle(C.yaw, p.yaw, 4.5, dt); else if (idle > 1.2 && v > 0.1) C.yaw = dampAngle(C.yaw, p.yaw, 1.1, dt); }
    }
    const kl = kbm && !lt ? 40 : 18; sy = dampAngle(sy, C.yaw, kl, dt); sp = damp(sp, C.pitch, kl, dt);
    // ---- interior: count walls at arm's length, feel for a ceiling
    if ((probeT -= dt) <= 0) { probeT = 0.22; if (C.mode === 'interior') tightWant = C.opts.tight ?? 1; else { v1.copy(p.pos); v1.y += 1.5; const roof = G.world.raycast(v1, UP, 6.5, solid) ? 1 : 0; let n = 0; for (let i = 0; i < 6; i++) { v2.set(Math.sin(sy + i * PI / 3), 0, Math.cos(sy + i * PI / 3)); if (G.world.raycast(v1, v2, 3.4, c => solid(c) && c.y1 > v1.y)) n++; } tightWant = clamp(roof * 0.45 + Math.max(0, n - 2) * 0.28); } } C.tight = damp(C.tight, tightWant, 2.5, dt);
    // ---- what the rig wants
    const gal = riding ? smooth(6.5, 11.5, v) : 0, run = riding ? 0 : smooth(4.6, 6.6, v), T = C.tight; let D = riding ? lerp(5.4, 5.9, gal) : st === 'climb' ? 4.9 : st === 'swim' ? 4.7 : p.crouching ? 3.7 : lerp(4.4, 4.7, run), H = riding ? 2.25 : st === 'climb' ? 1.25 : st === 'swim' ? 1.75 : p.crouching ? 1.02 : 1.5, F = lerp(56, 63, run) + gal * 12, S = riding ? 0.3 : 0.38;
    D *= zoom * lerp(1, 0.66, T); if (C.opts.dist && C.mode === 'interior') D = C.opts.dist; if (lt) { D += clamp(Math.hypot(lt.pos.x - p.pos.x, lt.pos.z - p.pos.z) * 0.22, 0, 2.2) + (lt.height > 2.2 ? 1 : 0); S = 0.55; } F = lerp(F, 60, T * 0.5); D = lerp(D, riding ? 2.9 : 2.05, aimK); S = lerp(S, 0.7, aimK); F = lerp(F, 40, aimK); H = lerp(H, riding ? 2.4 : 1.56, aimK);
    h = damp(h, H, 7, dt); dist = damp(dist, D, st === 'ride' ? 2.2 : aimK > 0.01 ? 12 : 3.2, dt); side = damp(side, S, 7, dt); fov = damp(fov, F, aimK > 0.01 ? 10 : 2.6, dt);
    // ---- the body drags the lens a little behind it
    feet(v1); const kh = riding ? 13 : lerp(15, 9.5, run), air = st === 'air' || (riding && !p.horse.grounded), falling = (riding ? p.horse.vel.y : p.vel.y) < -7, kv = !air ? 8 : falling ? 16 : 4.5; if (!started || v1.distanceToSquared(pivot) > 900) { pivot.copy(v1); slowPivot.copy(v1); started = true; }
    pivot.x = damp(pivot.x, v1.x, kh, dt); pivot.z = damp(pivot.z, v1.z, kh, dt); pivot.y = damp(pivot.y, v1.y, kv, dt); pivot.y = clamp(pivot.y, v1.y - 1.1, v1.y + 1.6);
    bumpV += (-160 * bump - 17 * bumpV) * dt; bump += bumpV * dt; const turn = riding ? p.horse.w : 0; C.roll = damp(C.roll, clamp(turn * v * 0.0022, -0.03, 0.03), 4, dt);
    camDir(sy, sp, fw); camRight(sy, rt); v1.copy(pivot); v1.y += h + bump; // head of the boom
    const hit = G.world.raycast(v1, rt, side + 0.25, solid), s = hit ? Math.max(0, hit.t - 0.25) : side; v1.addScaledVector(rt, s); v3.copy(fw).negate();
    // rising ground behind him lifts the boom over itself instead of pushing the lens into his neck
    let need = sp; if (G.terrain) for (let i = 1; i <= 4; i++) { const q = dist * i / 4, e = Math.atan2(W0(v1.x - Math.sin(sy) * q, v1.z - Math.cos(sy) * q) + 0.8 - v1.y, q); if (e > need) need = e; } extra = damp(extra, clamp(need - sp, 0, 1.1), need - sp > extra ? 14 : 3, dt); const bp = Math.min(1.35, sp + extra); camDir(sy, bp, fw); v3.copy(fw).negate();
    const [hard, soft] = reach(v1, v3, dist, rt); if (soft < free) { free = damp(free, soft, 22, dt); recover = 0.3; } else if ((recover -= dt) <= 0) free = damp(free, soft, 3.2, dt); free = Math.min(free, hard, dist + 0.6); const d = Math.min(dist, free);
    out.pos.copy(v1).addScaledVector(fw, -d); lift(out.pos, 0.35); orient(out.q, sy, sp + extra * 0.8, C.roll); out.fov = fov; C.dist = d;
  }
  // ------------------------------------------------------------------ composed modes
  function orbitInput(dt, lim, limP) { if (inPlay()) { ox -= G.input.look.x * 0.6; oy += G.input.look.y * 0.6; } ox = lim ? clamp(ox, -lim, lim) : wrapPi(ox); oy = clamp(oy, -limP, limP); if (lim) { ox = damp(ox, 0, 0.5, dt); oy = damp(oy, 0, 0.5, dt); } }
  function vista(dt, out) { // one colossal thing, one small man: the lens sinks to the ground, goes wide, and waits
    const o = C.opts; orbitInput(dt, o.orbit ?? 0.5, 0.25); feet(v1); slowPivot.x = damp(slowPivot.x, v1.x, 2.2, dt); slowPivot.z = damp(slowPivot.z, v1.z, 2.2, dt); slowPivot.y = damp(slowPivot.y, v1.y, 2.2, dt);
    const at = o.look ? (o.look.pos || o.look.position || o.look) : null, yaw = (at ? yawTo(slowPivot, at) : o.yaw ?? C.yaw) + ox, pitch = (o.pitch ?? -0.07) + oy, D = (o.dist ?? 10) * (1 + 0.05 * (1 - Math.exp(-mt * 0.12))); camRight(yaw, rt);
    v1.copy(slowPivot); v1.y += 1.3; v3.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(D * Math.cos(pitch)).addScaledVector(rt, o.side ?? 0); v3.y += pitch > 0 ? Math.sin(pitch) * D : (o.height ?? 0.9 + D * 0.06) - 1.3; const l = v3.length(); v3.multiplyScalar(1 / l); const r = G.world.raycast(v1, v3, l + 0.3, solid), want = r ? Math.max(2, r.t - 0.35) : l; vd = damp(vd, want, want < vd ? 8 : 1.5, dt);
    out.pos.copy(v1).addScaledVector(v3, Math.min(vd, l)); lift(out.pos, 0.55); orient(out.q, yaw, pitch); out.fov = o.fov ?? 76;
  }
  function boat(dt, out) { // stays level with the horizon while the deck rolls underneath
    const o = C.opts, T = o.target?.pos || o.target?.position || o.target; orbitInput(dt, 0, 0.6); if (o.target?.isObject3D) o.target.getWorldPosition(v1); else v1.copy(T || p.pos); const ty = o.yaw ?? (o.target?.yaw ?? (o.target?.isObject3D ? E.setFromQuaternion(o.target.getWorldQuaternion(out.q), 'YXZ').y : p.yaw)); by = mt < 0.001 ? ty : dampAngle(by, ty, o.lag ?? 0.9, dt);
    slowPivot.x = damp(slowPivot.x, v1.x, 5, dt); slowPivot.z = damp(slowPivot.z, v1.z, 5, dt); slowPivot.y = damp(slowPivot.y, v1.y, 1.2, dt); const yaw = by + ox, pitch = clamp((o.pitch ?? 0.2) + oy, -0.1, 1.1), D = (o.dist ?? 15) * zoom; camDir(yaw, pitch, fw); out.pos.copy(slowPivot); out.pos.y += o.height ?? 2.2; out.pos.addScaledVector(fw, -D); lift(out.pos, 0.8); orient(out.q, yaw, pitch, Math.sin(G.time * 0.6) * (o.sway ?? 0.008)); out.fov = o.fov ?? 64;
  }
  function fixed(dt, out) {
    const o = C.opts, a = o.pos || [0, 3, 0], k = o.track ?? (o.look ? 0.12 : 1); Array.isArray(a) ? out.pos.set(a[0], a[1], a[2]) : out.pos.copy(a.pos || a); feet(v1); v1.y += 1.3; slowPivot.lerp(v1, 1 - Math.exp(-3 * dt)); v2.copy(slowPivot); if (o.look) { const l = o.look; Array.isArray(l) ? v3.set(l[0], l[1], l[2]) : v3.copy(l.pos || l.position || l); v2.lerp(v3, 1 - k); } M4.lookAt(out.pos, v2, UP); out.q.setFromRotationMatrix(M4); out.fov = o.fov ?? 42;
  }
  const W0 = (x, z) => G.world.terrainAt(x, z);
  const RIG = { vista, boat, fixed };
  // ------------------------------------------------------------------ public
  /** mode: follow | interior | vista | boat | fixed. Resolves when the move has settled (wrap in L.guard). */
  C.set = (mode = 'follow', o = {}) => {
    settle?.(); settle = null; const was = C.mode; if (mode === 'default') mode = 'follow'; C.mode = mode; C.opts = o || {}; C.pace = mode === 'vista' ? (o.pace === undefined ? 3.4 : o.pace) : null; ox = oy = 0; mt = 0; vd = 99;
    if (was !== 'follow' && was !== 'interior' && (mode === 'follow' || mode === 'interior')) { C.yaw = sy = C.viewYaw; C.pitch = sp = clamp(C.viewPitch, -0.3, 0.6); free = 99; } if (mode !== 'follow' && mode !== 'interior' && (was === 'follow' || was === 'interior')) slowPivot.copy(pivot);
    snap.pos.copy(G.camera.position); snap.q.copy(G.camera.quaternion); snap.fov = G.camera.fov; off.copy(snap.pos).sub(feet(v1)); dur = o.cut ? 0.0001 : o.ease ?? (mode === 'vista' ? 4.2 : mode === 'follow' ? (was === 'vista' ? 2.6 : 1.2) : mode === 'interior' ? 0.01 : 1.6); t = 0; if (o.cut || mode === 'fixed') heldMove = C.moveYaw; return new Promise(r => settle = r);
  };
  C.reset = (yaw, pitch) => { C.yaw = sy = yaw ?? (p.state === 'ride' && p.horse ? p.horse.yaw : p.yaw); C.pitch = sp = pitch ?? 0.16; started = false; free = 99; idle = 9; heldMove = null; C.moveYaw = C.yaw; bump = bumpV = 0; C.roll = 0; t = dur; ox = oy = 0; slowPivot.copy(feet(v1)); dist = 4.5; h = p.state === 'ride' ? 2.25 : 1.5; for (let i = 0; i < 12; i++) C.update(1 / 20, true); };
  C.bump = v => { bumpV -= v; };
  C.update = (dt, quiet) => {
    const cam = G.camera; mt += dt; if (cam.rotation.order !== 'YXZ') cam.rotation.order = 'YXZ'; follow(dt, A); let P = A; if (RIG[C.mode]) { RIG[C.mode](dt, B); P = B; }
    if (C.mode === 'vista' && C.opts.hold && mt > dur + C.opts.hold) { C.set('follow'); }
    if (t < dur) { t = Math.min(dur, t + dt); const e = ease(clamp(t / dur)); feet(v1).add(off); cam.position.copy(v1).lerp(P.pos, e); lift(cam.position, 0.4); cam.quaternion.copy(snap.q).slerp(P.q, e); cam.fov = lerp(snap.fov, P.fov, e); if (t >= dur) { settle?.(); settle = null; } } else { cam.position.copy(P.pos); cam.quaternion.copy(P.q); cam.fov = P.fov; settle?.(); settle = null; }
    cam.up.set(0, 1, 0); cam.updateProjectionMatrix(); v1.set(0, 0, -1).applyQuaternion(cam.quaternion); C.viewYaw = Math.atan2(v1.x, v1.z); C.viewPitch = -Math.asin(clamp(v1.y, -1, 1));
    // the stick keeps its meaning through a cut until it is let go
    const held = Math.hypot(G.input.move.x, G.input.move.y) > 0.1; if (heldMove != null && !held) heldMove = null; C.moveYaw = heldMove ?? (C.mode === 'follow' || C.mode === 'interior' ? (t < dur ? C.viewYaw : C.yaw) : C.viewYaw);
    if (!quiet) { feet(v1); v1.y += h; const near = cam.position.distanceTo(v1); if (near < 0.62 && !hidden && p.human.root.visible) { p.human.setVisible(false); hidden = true; } else if (hidden && near > 0.8) { p.human.setVisible(true); hidden = false; } }
  };
  C.pivot = pivot; return C;
}
