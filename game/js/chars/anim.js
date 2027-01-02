// Procedural animator for the shared humanoid rig (rig.js). One pose space, solved once per frame: stance -> locomotion -> clip -> crossfade -> foot planting -> IK -> cloth.
// play(clip,{fade,speed,loop,hold,upper,prop}) -> {dur, hit, marks, done, stop()}. Clips that end fade back into whatever the body is doing underneath.
import * as THREE from 'three';
import { G, emit } from '../core/ctx.js';
import { I, N, GROUPS, GROUP_OF, copy, sample, solve, clamp, lerp, ss, sstep } from './anim_core.js';
import { createIdle } from './idle.js';
import { STANCES, stancePose, classOf, breathe, swimCycle, climbCycle, locomotion, gait } from './anim_loco.js';
import { CLIPS, variant, crossTilt, CROSS_PIVOT, DIE_CROSS } from './anim_clips.js';
import { createCloth } from './anim_cloth.js';
export { CLIPS, CROSS_PIVOT, DIE_CROSS, crossTilt };
export const STANCE_LIST = STANCES, gaitInfo = v => gait(v, 0);
export async function demo(G, q) { return (await import('./anim_demo.js')).demo(G, q); }
const PI2 = Math.PI * 2, wrap = a => { a = (a + Math.PI) % PI2; return a < 0 ? a + Math.PI : a - Math.PI; }, dampK = (k, dt) => 1 - Math.exp(-k * dt);
const P = new Float32Array(N), L = new Float32Array(N), K = new Float32Array(N), HP = new THREE.Vector3(), TV = new THREE.Vector3(), PQ = new THREE.Quaternion();
const PROP_Q = new THREE.Quaternion(), XAX = new THREE.Vector3(1, 0, 0), YAX = new THREE.Vector3(0, 1, 0);
let uid = 0, warned = new Set();
const NOOP = { dur: 0.5, hit: 0.25, marks: {}, done: Promise.resolve(false), stop() {} };
export function createAnimator(h) {
  const B = h.bones, root = h.root, k = (h.height || 1.7) / 1.7, seed = (uid++ * 2.399) % 6.283, cloth = createCloth(B, k), idle = createIdle(h, seed);
  let time = seed * 3, stance = 'relaxed', seat = 0.45, gSpeed = 0, speed = 0, turn = 0, grounded = true, phase = (seed / PI2) % 1, crawl = 0, climbPh = 0, moveMix = 0, W = 0, legClip = 1, clsR = 'none', clsL = 'none', refR, refL, air = 0, vyAir = 0, lean = 0, bank = 0, yawRate = 0, lastV = 0, idleT = 0, lastClipName = null;
  let gunQ = null, gunA = 0; const GQ = new THREE.Quaternion();
  let clip = null, snapW = 0, snapT = 1, look = null, lookYaw = 0, lookPitch = 0, lookW = 0, aimYaw = 0, aimPitch = 0, aimY = 0, aimP = 0, skip = 0, acc = 0, init = false, actor = null, hidden = [];
  const base = new Float32Array(stancePose('relaxed', 'none', 'none')), last = new Float32Array(base), snap = new Float32Array(N), snapMask = new Float32Array(N), mask = new Float32Array(N);
  const prev = new THREE.Vector3(), lv = { x: 0, y: 0, z: 0 }, dir = { x: 0, z: 1 }, sq = { y: 0, v: 0 }, fl = { x: 0, z: 0, vx: 0, vz: 0 };
  const feet = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, y: 0, p: 0, s: -1, fx: 0, fz: 0, fyaw: 0, fy: 0, fp: 0, w: 0, lim: 0.2, ox: 0, oz: 0, oyaw: 0 }));
  const ctx = { k, look: { w: 0, yaw: 0, pitch: 0 }, footY: [0, 0], footN: [{ x: 0, z: 0 }, { x: 0, z: 0 }], drop: 0, tilt: null, limitLegs: 1, ground: 0, tip: 0, tipMin: 0.01, hips: new THREE.Vector3(), chest: new THREE.Vector3(), qChest: new THREE.Quaternion(), knee: [new THREE.Vector3(), new THREE.Vector3()], ankle: [new THREE.Vector3(), new THREE.Vector3()] }, tilt = new THREE.Quaternion(), tiltTo = new THREE.Quaternion(); let prevYaw = 0, gi = 0, wasGround = true, strikeL = false, strikeR = false;
  const fnCtx = { time: 0, phase: 0, move: 0, crawl: 0, h };
  const classes = () => { const r = h.held?.R || null, l = h.held?.L || null; if (r !== refR) { refR = r; gunQ = null; clsR = classOf(r?.userData?.kind || (r ? h.heldKind?.R || 'sword' : null), r); } if (l !== refL) { refL = l; clsL = classOf(l?.userData?.kind || (l ? h.heldKind?.L || 'shield' : null), l); } };
  const unhide = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
  function finish(ok) { const c = clip; if (!c || c.resolved) return; c.resolved = true; c.resolve(ok); }
  function takeSnap(fade) { copy(snap, last); for (let i = 0; i < N; i++) snapMask[i] = clip ? mask[i] : 0; snapW = clip ? 1 : 0; snapT = Math.max(0.03, fade); }
  function play(name, o = {}) {
    classes(); const vn = CLIPS[name] ? variant(name, clsR) : name, def = CLIPS[vn]; if (!def) { if (!warned.has(name)) { warned.add(name); console.warn('anim: unknown clip', name); } return NOOP; }
    const sp = o.speed || 1, fade = o.fade ?? def.fade; takeSnap(fade); finish(false); unhide(); mask.fill(0);
    const loop = o.loop === false ? null : o.loop === true ? def.loop || [0, def.dur] : def.loop, c = clip = { def, name, t: 0, sp, fade: Math.max(0.02, fade), out: def.out, w: 0, ending: 0, loop, hold: o.hold ?? def.hold ?? false, upper: !!o.upper, resolved: false, prop: o.prop || null, seat: o.seat };
    lastClipName = name; const done = new Promise(r => c.resolve = r); return { dur: def.dur / sp, hit: def.hit / sp, marks: def.marks ? Object.fromEntries(Object.entries(def.marks).map(([a, b]) => [a, b / sp])) : {}, done, get active() { return clip === c; }, stop(f) { if (clip === c) stop(f); } };
  }
  function stop(fade = 0.2) { if (clip && !clip.ending) { clip.ending = Math.max(0.02, fade); clip.endW = clip.w; clip.endT = 0; finish(false); } }
  function resetFeet() { init = false; }
  const api = {
    CLIPS, play, stop, setLocomotion(s, t = 0, g = true) { gSpeed = s || 0; turn = t || 0; grounded = g !== false; },
    setStance(s, o) { if (!STANCES[s]) { if (!warned.has(s)) { warned.add(s); console.warn('anim: unknown stance', s); } return; } stance = s; if (o?.seat != null) seat = o.seat; else if (s === 'sit' && !o) seat = 0.45; },
    get stance() { return stance; }, lookAt(t) { look = t || null; }, aim(y = 0, p = 0) { aimYaw = y; aimPitch = p; },
    /** knock the torso from a world direction without interrupting anything (0..1.5) */
    flinch(dx, dz, a = 1) { const y = root.rotation.y, c = Math.cos(y), s = Math.sin(y); fl.vx += (dx * c - dz * s) * a * 5; fl.vz += (dx * s + dz * c) * a * 5; },
    get busy() { return !!clip && !clip.ending && !clip.loop && !(clip.hold && clip.t >= clip.def.dur && !clip.def.dead); },
    get clip() { return clip && !clip.ending ? clip.name : null; }, get clipTime() { return clip ? clip.t : 0; }, get phase() { return phase; }, get speed() { return speed; },
    get current() { if (clip && !clip.ending) return clip.name; if (!grounded && !STANCES[stance].air) return 'fall'; if (STANCES[stance].raw) return stance; return speed < 0.15 ? 'idle' : speed < 2 ? 'walk' : speed < 3.2 ? 'jog' : speed < 5 ? 'run' : 'sprint'; },
    onFoot: null, idle: idle.out, update, reset() { clip && finish(false); unhide(); clip = null; snapW = 0; sq.y = sq.v = 0; resetFeet(); cloth.reset(); },
    /** jump straight to a pose (posing statues, crowds, thumbnails) */
    seek(t) { if (clip) { clip.t = t; clip.w = 1; snapW = 0; } resetFeet(); },
  };
  function update(dt) {
    if (!(dt > 0)) return; const cam = G.camera; // far actors animate at a third of the rate
    if (cam && init && root.visible) { TV.copy(root.position).sub(cam.position); const d2 = TV.lengthSq(); skip = d2 > 120 * 120 ? 5 : d2 > 55 * 55 ? 2 : 0; if (skip) { acc += dt; if (++gi % (skip + 1)) return; dt = Math.min(acc, 0.2); } } acc = 0;
    time += dt; classes(); const inScene = root.parent && !root.parent.parent, ry = root.rotation.y, cy = Math.cos(ry), sy = Math.sin(ry), px = root.position.x, py = root.position.y, pz = root.position.z;
    // ---- what the body is really doing in the world
    if (!init) { prev.copy(root.position); prevYaw = ry; speed = gSpeed; lv.x = lv.y = lv.z = 0; for (const f of feet) { f.w = 0; f.s = -1; f.y = 0; f.fresh = true; } }
    let wx = (px - prev.x) / dt, wy = (py - prev.y) / dt, wz = (pz - prev.z) / dt; const jump = wx * wx + wz * wz > 900; if (jump) { wx = wz = wy = 0; for (const f of feet) f.fresh = true; cloth.reset(); } prev.copy(root.position);
    const kv = dampK(14, dt); lv.x += (wx * cy - wz * sy - lv.x) * kv; lv.z += (wx * sy + wz * cy - lv.z) * kv; lv.y += (wy - lv.y) * kv; const real = Math.hypot(lv.x, lv.z);
    yawRate += (clamp(wrap(ry - prevYaw) / dt, -12, 12) - yawRate) * dampK(8, dt); prevYaw = ry; const S = STANCES[stance], D = clip?.def;
    const want = S.raw || clip?.def.raw ? Math.max(gSpeed, real) : gSpeed; speed += (want - speed) * dampK(want < speed ? 16 : 11, dt); if (speed < 0.02) speed = 0;
    if (real > 0.35) { const q = dampK(12, dt), n = 1 / real; dir.x += (lv.x * n - dir.x) * q; dir.z += (lv.z * n - dir.z) * q; const l = Math.hypot(dir.x, dir.z) || 1; dir.x /= l; dir.z /= l; } else if (speed < 0.1 || real < 0.02) { dir.x += (0 - dir.x) * dampK(6, dt); dir.z += ((D?.backwards ? -1 : 1) - dir.z) * dampK(6, dt); const l = Math.hypot(dir.x, dir.z) || 1; dir.x /= l; dir.z /= l; }
    const accel = (speed - lastV) / dt; lastV = speed; lean += (clamp(accel * 0.028, -0.2, 0.22) - lean) * dampK(7, dt); bank += (clamp((yawRate + turn) * speed * 0.016, -0.3, 0.3) - bank) * dampK(7, dt);
    // ---- base: stance + breathing
    const target = stancePose(stance, clsR, clsL), kb = dampK(S.raw ? 7 : 9, dt); if (!init) copy(base, target); else for (let i = 0; i < N; i++) base[i] += (target[i] - base[i]) * kb;
    copy(P, base); if (stance === 'sit') P[1] += seat - 0.45; breathe(P, stance, time, seed, speed, clsR, api.saddle); idle.apply(P, dt, stance === 'relaxed' && speed < 0.15 && grounded && !(clip && !clip.ending) && !look ? 1 : stance === 'relaxed' && speed < 0.15 && grounded && look && !(clip && !clip.ending) ? 0.8 : 0, clsR === 'none', clsL === 'none');
    climbPh += (Math.abs(lv.y) + Math.abs(lv.x) * 0.8 + (real < 0.02 && Math.abs(lv.y) < 0.02 ? gSpeed : 0)) * dt / 1.05; if (stance === 'climb') climbCycle(P, climbPh % 1, clamp(lv.x)); else if (stance === 'swim') swimCycle(P, time, speed);
    // ---- locomotion
    const moving = !S.raw && speed > 0.22; W += ((moving ? 1 : 0) - W) * dampK(moving ? 11 : 9, dt); moveMix += ((moving ? 1 : 0) - moveMix) * dampK(moving ? 16 : 30, dt); const side = Math.abs(dir.x), ga = gait(Math.max(0.25, speed), side);
    if (moving) { const a = phase; phase = (phase + ga.f * dt) % 1; if (D?.limp) phase = (phase + 0.18 * ga.f * dt * Math.sin(phase * PI2)) % 1; if (phase < 0) phase += 1; if (phase < a) strike(1); else if (a < 0.5 && phase >= 0.5) strike(0); } else if (W < 0.05) phase = 0.28; // leave on the left foot
    crawl += Math.max(speed, 0) * dt / 0.58;
    if (W > 0.002) {
      locomotion(L, phase, { v: Math.max(0.25, speed), dx: dir.x, dz: dir.z, lean, bank, armedR: clsR === 'none' ? null : clsR, armedL: clsL === 'none' ? null : clsL, low: S.low || 0, wide: S.wide || 0, limp: !!D?.limp, gun: clsR === 'gun' }); const arm = Math.max(S.arm ?? 1, stance === 'combat' ? sstep(3.6, 5.4, speed) * 0.9 : 0);
      for (let i = 0; i < N; i++) { const g = GROUP_OF[i]; let w = W; if (g === 'R' || g === 'L' || g === 'g' || g === 'sh') w *= arm; else if (i === 4 || i === 7 || i === 10) { if (arm < 1) { L[i] = L[i] + base[i] * (1 - arm) * 0.75; } } else if (i === 13 && arm < 1) L[i] += base[i] * (1 - arm) * 0.75; else if (i === 3 || i === 6 || i === 9 || i === 12) L[i] += base[i] * 0.8 * (arm < 1 ? 1 : 0); else if (g === 'fR' || g === 'fL') w = moveMix; P[i] += (L[i] - P[i]) * w; }
      if (arm < 1) { const bob = L[1] - (-0.02 - (S.low || 0)); P[I.R + 1] += bob * -0.5 * W; P[I.L + 1] += bob * -0.5 * W; P[I.R + 2] += Math.cos(phase * PI2 * 2) * 0.008 * W; }
    }
    // Valverde carries his cross and book in front of the heavy habit.
    // The ordinary backswing would pull a sleeve through the mantle.
    if (h.hero === 'valverde' && stance === 'relaxed') {
      const swing = .022 * Math.sin(phase * PI2) * W;
      for (const i of [I.R, I.L]) {
        const side = i === I.R ? -1 : 1, occupied = !!(side < 0 ? refR : refL);
        P[i] = occupied ? .205 : .25;
        P[i + 1] = (occupied ? 1.14 : 1.03) + side * swing + .006 * Math.sin(time * 1.5);
        P[i + 2] = (occupied ? .335 : .285) - side * swing;
        P[i + 9] = .13; P[i + 10] = -.92; P[i + 11] = .08;
        if (occupied) { P[i + 3] = .045; P[i + 4] = 1; P[i + 5] = .06; }
      }
    }
    // ---- airborne
    const inAir = !grounded && !S.air; air += ((inAir ? 1 : 0) - air) * dampK(inAir ? 14 : 20, dt); if (inAir) { vyAir = Math.min(vyAir, lv.y); idleT = 0; } else if (!wasGround) { const hard = clamp(-vyAir / 9, 0, 1.6); sq.v -= 2.4 * hard; vyAir = 0; } wasGround = !inAir;
    if (air > 0.01) { const up = sstep(-2, 3, lv.y), c = CLIPS[up > 0.5 ? 'jump' : 'fall'], run = clamp(speed / 4), t = up > 0.5 ? 0.3 : time % 1.2; sample(c.K, t, K, 0); if (up <= 0.5) c.fn(K, t, fnCtx); if (up > 0.5 && run > 0.3) { K[I.fL + 1] += 0.2 * run; K[I.fR + 1] -= 0.22 * run; K[I.fL + 2] += 0.08; } const keepR = clsR === 'none' ? 1 : 0.35; for (let i = 0; i < N; i++) { const g = GROUP_OF[i]; if (!c.K.groups.has(g)) continue; P[i] += (K[i] - P[i]) * air * (g === 'R' ? keepR : g === 'L' && clsL !== 'none' ? 0.35 : 1); } }
    // ---- clip
    let raw = 0, airK = S.air ? 1 : air, lookK = 1, grabbed = 0, rawFeet = S.raw ? 1 : 0; fnCtx.time = time; fnCtx.phase = phase; fnCtx.move = clamp(speed / 0.5); fnCtx.crawl = crawl;
    if (clip) {
      const c = clip, d = c.def; c.t += dt * c.sp; if (c.loop && c.t >= c.loop[1]) { c.t = c.loop[0] + (c.t - c.loop[1]) % Math.max(0.01, c.loop[1] - c.loop[0]); } if (!c.loop && c.t >= d.dur || c.loop && c.t * 1 >= d.dur || c.age > d.dur) finish(true); c.age = (c.age || 0) + dt * c.sp;
      let w = ss(c.age / c.sp / c.fade); if (!c.loop && !c.hold) { const rest = (d.dur - c.t) / c.sp; w = Math.min(w, ss(rest / Math.min(c.out, d.dur * 0.5))); } if (c.ending) { c.endT += dt; w = c.endW * (1 - ss(c.endT / c.ending)); } c.w = w;
      if ((!c.loop && !c.hold && c.t >= d.dur) || (c.ending && c.endT >= c.ending)) { finish(!c.ending); unhide(); clip = null; mask.fill(0); }
      else {
        if (d.name === 'mount' && c.t > 0.45 && stance !== 'ride') stance = 'ride'; else if (d.name === 'dismount' && stance === 'ride') stance = 'relaxed'; // the saddle is waiting underneath when the clip lets go
        sample(d.K, c.t, K, d.overlap); d.fn?.(K, c.t, fnCtx, c); if (d.climb) climbCycle(K, climbPh % 1, clamp(lv.x)); if (d.swim) swimCycle(K, time, speed); if (d.seat) K[1] += ((c.seat ?? 0.45) - 0.45) * ss(c.t / 1.9);
        const gest = d.kind === 'gest', legsOwn = !c.upper && (!gest || d.legs) && !(S.raw && gest); legClip += ((legsOwn && (d.kind !== 'atk' && d.kind !== 'gest' && d.name !== 'dance' || speed < (d.kind === 'atk' ? 2.6 : 0.3)) ? 1 : 0) - legClip) * (c.age <= dt * c.sp ? 1 : dampK(10, dt));
        const armedR = clsR !== 'none', armedL = clsL !== 'none', useR = !(gest && armedR && !d.grab && !d.free), useL = !(gest && armedL && !d.grab && !d.free), swap = d.useL && !useR && useL; // right hand full of steel: gesture with the left
        if (swap) for (let i = 0; i < 13; i++) K[I.L + i] = K[I.R + i];
        for (let i = 0; i < N; i++) {
          const g = GROUP_OF[i]; let m = d.K.groups.has(g) || (swap && g === 'L') ? 1 : 0; if (!m && g === 'g' && (d.free || d.grab && gest && d.K.groups.has('L')) && !d.K.groups.has('g')) { m = 1; K[I.g] = 0; } if (!m) { mask[i] = 0; continue; }
          if (g === 'H' || g === 'fR' || g === 'fL') m = i < 3 || i > 5 ? legClip : gest && !d.legs ? (S.raw || speed > 0.3 ? 0 : 1) : legClip; if (gest && i < 3 && !d.legs) m = S.raw ? 0 : 1 - sstep(0.1, 0.6, speed); if (g === 'R' && !useR) m = 0; if (g === 'L' && !useL) m = 0; if (S.raw && gest && g === 'T' && stance === 'swim') m *= 0.3;
          m *= w; mask[i] = m; P[i] += (K[i] - P[i]) * m;
        }
        if (!legsOwn && !gest) { P[I.s + 1] += K[4] * w * 0.5; P[I.s] += K[3] * w * 0.3; }
        if (d.kind === 'raw') raw = w * legClip; if (d.kind === 'air') { raw = w * legClip; airK = Math.max(airK, w * legClip); } rawFeet = Math.max(rawFeet, raw > 0.3 ? 1 : 0);
        if (d.K.groups.has('N') && !gest) lookK = 1 - w; else if (d.K.groups.has('N')) lookK = 1 - 0.55 * w;
        if (d.free && w > 0.35) { const at = +(d.free.split('@')[1] || 0); if (c.t >= at) for (const s of ['R', 'L']) { const o = h.held?.[s]; if (o && o.visible && d.free.split('@')[0].includes(s) && !(c.keep)) { o.visible = false; hidden.push(o); } } } else if (hidden.length && w < 0.35 && c.age > c.fade) unhide();
        if (d.cross && c.prop && inScene) { const a = crossTilt(c.t), z = CROSS_PIVOT * k; c.prop.position.set(px + sy * z, G.world && Math.abs(G.world.terrainAt(px + sy * z, pz + cy * z) - py) < 1 ? G.world.terrainAt(px + sy * z, pz + cy * z) : py, pz + cy * z); c.prop.quaternion.setFromAxisAngle(YAX, ry).multiply(PROP_Q.setFromAxisAngle(XAX, a - Math.PI / 2)); }
      }
    }
    if (snapW > 0) { snapW -= dt / snapT; if (snapW > 0) { const w = ss(snapW); for (let i = 0; i < N; i++) { const m = snapMask[i] * w; if (m > 0) P[i] += (snap[i] - P[i]) * m; } } }
    // ---- aim offset, flinch, landing squash, turn lead
    aimY += (aimYaw - aimY) * dampK(14, dt); aimP += (aimPitch - aimP) * dampK(14, dt); if (Math.abs(aimY) + Math.abs(aimP) > 1e-3) { P[I.s + 1] += aimY * 0.45; P[I.c + 1] += aimY * 0.55; P[I.s] -= aimP * 0.4; P[I.c] -= aimP * 0.6; }
    for (const a of ['x', 'z']) { const v = 'v' + a; fl[v] += (-170 * fl[a] - 17 * fl[v]) * dt; fl[a] = clamp(fl[a] + fl[v] * dt, -0.5, 0.5); } P[I.c] += fl.z; P[I.s] += fl.z * 0.6; P[I.c + 2] -= fl.x; P[I.s + 2] -= fl.x * 0.6; P[I.n] -= fl.z * 0.9; P[I.n + 2] += fl.x * 0.9;
    sq.v += (-240 * sq.y - 22 * sq.v) * dt; sq.y = clamp(sq.y + sq.v * dt, -0.34, 0.06); P[1] += sq.y; P[3] -= sq.y * 0.7; P[I.s] -= sq.y * 0.5; P[I.n] += sq.y * 0.9; if (!S.raw && !raw && speed < 0.3) { const q = clamp(yawRate * 0.06, -0.25, 0.25); P[I.n + 1] += q * 1.2; P[I.c + 1] += q * 0.4; }
    copy(last, P);
    // ---- feet: planted in the world, stepping when the body asks for it
    const lie = clamp(P[I.lie]), gnd = inScene && G.world && airK < 0.5 && root.visible, plant = gnd && !rawFeet && lie < 0.05;
    for (let s = 0; s < 2; s++) {
      const i = s ? I.fL : I.fR, sd = s ? 1 : -1, f = feet[s], lx = P[i] * sd * k, lz = P[i + 1] * k, dxw = px + lx * cy + lz * sy, dzw = pz - lx * sy + lz * cy, dyaw = ry + P[i + 4] * sd; let ox = dxw, oz = dzw, oyaw = dyaw, oy = P[i + 2], op = P[i + 3];
      if (!plant || f.fresh) { f.x = dxw; f.z = dzw; f.yaw = dyaw; f.y = oy; f.p = op; f.s = -1; f.fresh = false; f.w = 0; }
      else if (moveMix > 0.5 && legClip * (clip ? clip.w : 0) < 0.5) { f.w *= Math.exp(-16 * dt); f.s = -1; if (f.w < 0.03) { f.x = dxw; f.z = dzw; f.yaw = dyaw; f.y = oy; f.p = op; f.w = 0; } } // peel off the ground, never snap
      else {
        const own = oy > 0.03 || Math.abs(op) > 0.32, other = feet[1 - s], atk = clip && clip.def.kind === 'atk', dist = Math.hypot(dxw - f.x, dzw - f.z), da = Math.abs(wrap(dyaw - f.yaw)), T = atk ? 0.11 : clip ? 0.2 : 0.24;
        if (own) { f.w *= Math.exp(-20 * dt); if (f.w < 0.2) { f.x = dxw; f.z = dzw; f.yaw = dyaw; f.y = oy; f.p = op; f.s = -1; } } else f.w += (1 - f.w) * dampK(f.y > 0.02 ? 40 : 18, dt);
        if (f.s < 0 && !own && (dist > (atk ? 0.09 : 0.11) * k || da > 0.42 || f.y > 0.015 || Math.abs(f.p) > 0.2) && (other.s < 0 || other.s > 0.75 || dist > 0.42 * k || f.y > 0.015)) { f.s = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; f.fy = f.y; f.fp = f.p; f.h = clamp(0.03 + dist * 0.22, 0.03, 0.13); }
        if (f.s >= 0) { f.s = Math.min(1, f.s + dt / T); const u = ss(f.s), lead = 0.5 * T * (1 - f.s); f.x = lerp(f.fx, dxw + wx * lead * 0.5, u); f.z = lerp(f.fz, dzw + wz * lead * 0.5, u); f.yaw = f.fyaw + wrap(dyaw - f.fyaw) * u; f.y = f.fy * (1 - u) + f.h * Math.sin(Math.PI * f.s); f.p = f.fp * (1 - u) + 0.35 * Math.sin(Math.PI * Math.min(1, f.s * 1.4)) * (1 - f.s); if (f.s >= 1) { f.s = -1; f.y = 0; f.p = 0; if (dist > 0.2) footEvent(s); } }
      }
      if (f.w > 0.001) { ox = lerp(ox, f.x, f.w); oz = lerp(oz, f.z, f.w); oyaw = oyaw + wrap(f.yaw - oyaw) * f.w; oy = lerp(oy, f.y, f.w); op = lerp(op, f.p, f.w); const ex = ox - px, ez = oz - pz; P[i] = (ex * cy - ez * sy) * sd / k; P[i + 1] = (ex * sy + ez * cy) / k; P[i + 2] = oy; P[i + 3] = op; P[i + 4] = clamp(wrap(oyaw - ry), -1.3, 1.3) * sd; }
      // terrain under this foot
      let gy = 0, nx = 0, nz = 0; if (gnd && lie < 0.5) { const g = G.world.ground(ox, oz, py + 0.05, 0.5); gy = Math.abs(g.y - py) > 0.62 ? 0 : clamp(g.y - py, -0.5, 0.5); if (!g.collider && G.terrain) { G.world.normal(ox, oz, TV); nx = TV.x * cy - TV.z * sy; nz = TV.x * sy + TV.z * cy; nx = clamp(nx / TV.y, -0.7, 0.7); nz = clamp(nz / TV.y, -0.7, 0.7); } }
      const q = init ? dampK(18, dt) : 1, fade = (1 - lie) * clamp(1 - oy * 2.5); ctx.footY[s] += (gy * (1 - lie) - ctx.footY[s]) * q; ctx.footN[s].x += (nz * fade - ctx.footN[s].x) * q; ctx.footN[s].z += (-nx * fade - ctx.footN[s].z) * q;
    }
    const lo = Math.min(ctx.footY[0], ctx.footY[1]), hi = Math.max(ctx.footY[0], ctx.footY[1]), dr = gnd ? Math.min(0, lo) * 0.92 + Math.max(0, lo) * 0.9 : 0; ctx.drop += (dr - ctx.drop) * (init ? dampK(12, dt) : 1);
    ctx.ground = lo; ctx.limitLegs = (1 - lie) * (1 - airK) * (raw ? 0.5 : 1);
    if (lie > 0.01 && gnd) { G.world.normal(px, pz, TV); const nx = TV.x * cy - TV.z * sy, nz = TV.x * sy + TV.z * cy; HP.set(nx, TV.y, nz).normalize(); tiltTo.setFromUnitVectors(YAX, HP); } else tiltTo.identity(); tilt.slerp(tiltTo, lie > 0.01 ? dampK(10, dt) * 1 : 1); ctx.tilt = lie > 0.01 ? tilt : null;
    // ---- gaze
    let lw = 0; if (look) { const o = look.pos || look.position || look; if (look.isObject3D) look.getWorldPosition(TV); else if (look.human?.headPos) look.human.headPos(TV); else TV.set(o.x, (o.y || 0) + (look.pos ? (look.height || 1.7) * 0.92 : 0), o.z); const ex = TV.x - px, ey = TV.y - (py + (1.56 + P[1]) * k), ez = TV.z - pz, hl = Math.hypot(ex, ez); if (hl > 0.15) { const y = wrap(Math.atan2(ex, ez) - ry), p = -Math.atan2(ey, hl), a = Math.abs(y); lw = a > 2.2 ? 0 : 1 - sstep(1.5, 2.2, a) * 0.999; const q = dampK(6, dt); lookYaw += (clamp(y, -1.25, 1.25) - lookYaw) * q; lookPitch += (clamp(p, -0.7, 0.6) - lookPitch) * q; } }
    lookW += (lw * lookK * (1 - lie) - lookW) * dampK(6, dt); ctx.look.w = clip?.def.lockGaze ? lookW * (1 - clip.w) : lookW; ctx.look.yaw = lookYaw; ctx.look.pitch = lookPitch; if (lookW > 0.01) { P[I.c + 1] += lookYaw * 0.14 * lookW; P[I.s + 1] += lookYaw * 0.08 * lookW; }
    ctx.tip = refR && refR.visible && !refR.userData?.dangle && clsR !== 'shield' ? refR.userData?.length || 0.9 : 0; ctx.tipMin = D?.tipMin ?? 0.015;
    // every sword tip, hand and heel in one go
    solve(B, P, ctx); if (clsR === 'gun' && refR?.parent) levelGun(dt); cloth.update(dt, ctx, root, P, { ry, lie, ride: stance === 'ride', speed, accel: lv, air: airK }); init = true;
  }
  /** roll a crossbow or arquebus about its own stock so the lock and bowstring always face the sky, whatever the wrist is doing */
  function levelGun(dt) {
    gunQ ??= refR.quaternion.clone(); refR.parent.updateWorldMatrix(true, false); refR.parent.getWorldQuaternion(GQ).multiply(gunQ).invert(); const ry = root.rotation.y;
    TV.set(-0.3 * Math.sin(ry), 1, -0.3 * Math.cos(ry)).applyQuaternion(GQ); const a = Math.atan2(-TV.x, -TV.z); gunA = init ? gunA + wrap(a - gunA) * dampK(25, dt) : a; refR.quaternion.copy(gunQ).multiply(GQ.setFromAxisAngle(YAX, gunA));
  }
  function footEvent(foot) { api.onFoot?.(foot ? 'L' : 'R'); if (!api.footsteps) return; if (!actor || actor.human !== h) actor = G.actors.find(a => a.human === h) || null; if (actor) emit('footstep', { actor, foot: foot ? 'L' : 'R', surface: G.terrain?.surfaceAt?.(root.position.x, root.position.z) || 'stone' }); }
  function strike(foot) { if (grounded) footEvent(foot); }
  return api;
}
