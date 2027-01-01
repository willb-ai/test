// Animation core: pose channels, keyframe sampling and the full-body solver (spine FK, arm + leg two-bone IK, hand orientation).
// A pose is a flat Float32Array of channels, so stances, locomotion, clips and crossfades all blend in one space and are solved once.
//
// Authoring space: metres for a 1.70 m person standing at the root. Arm/leg X is OUTWARD for that side (so poses mirror trivially).
//   h  [x,y,z]   hips offset from standing        hr [x,y,z] hips rotation (YXZ: +x lean forward, +y turn left, +z left side up)
//   s / c        spine / chest rotation           n  head rotation (split over neck and head)
//   R / L        hand position, expressed as if the torso were upright: it is carried along by the torso (Rs/Ls: 1 = pinned to the ground frame instead)
//   Rd / Ld      direction of the thumb = weapon shaft/blade       Rt: aim the blade at this point instead
//   Rf / Lf      direction of the fingers                           Re / Le: elbow direction
//   fR / fL      foot [x, z, y=0, pitch(+toe down)=0, yaw outward=.15, knee outward=.12]
//   g / go       left hand grips the right hand's weapon, at this offset along the shaft     lie: body lies along the terrain     sh: shoulder shrug
import * as THREE from 'three';
import { BONES } from './rig.js';
export const N = 57;
export const I = { h: 0, hr: 3, s: 6, c: 9, n: 12, R: 15, Rd: 18, Rf: 21, Re: 24, Rs: 27, L: 28, Ld: 31, Lf: 34, Le: 37, Ls: 40, fR: 41, fL: 47, g: 53, go: 54, lie: 55, sh: 56 };
export const GROUPS = { H: [0, 6], T: [6, 12], N: [12, 15], R: [15, 28], L: [28, 41], fR: [41, 47], fL: [47, 53], g: [53, 55], lie: [55, 56], sh: [56, 57] };
export const GROUP_OF = (() => { const o = []; for (const k in GROUPS) for (let i = GROUPS[k][0]; i < GROUPS[k][1]; i++) o[i] = k; return o; })();
const KEY_GROUP = { h: 'H', hr: 'H', s: 'T', c: 'T', n: 'N', R: 'R', Rd: 'R', Rf: 'R', Re: 'R', Rs: 'R', Rt: 'R', L: 'L', Ld: 'L', Lf: 'L', Le: 'L', Ls: 'L', Lt: 'L', fR: 'fR', fL: 'fL', g: 'g', go: 'g', lie: 'lie', sh: 'sh' };
const FOOT = [0.11, 0, 0, 0, 0.15, 0.12];
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = t => { t = clamp(t); return t * t * (3 - 2 * t); }, sstep = (a, b, v) => ss((v - a) / (b - a));
/** Natural elbow direction for a hand position (outward-x space). */
function defaultElbow(x, y, z, out, o) { const up = sstep(1.45, 1.85, y), fwd = sstep(0.05, 0.4, z), hang = 1 - sstep(0.9, 1.15, y); out[o] = 0.38 + 0.35 * up + 0.12 * (x < 0 ? 1 : 0) - 0.18 * hang; out[o + 1] = -0.75 * (1 - up) * (1 - hang) - 0.3; out[o + 2] = -0.75 + 0.45 * fwd + 0.95 * up; }
/** Writes a pose object over an existing channel array. Returns the set of groups touched. */
export function writePose(P, p, touched) {
  for (const k in p) {
    const v = p[k], i = I[k]; touched?.add(KEY_GROUP[k]);
    if (k === 'fR' || k === 'fL') { for (let j = 0; j < 6; j++) P[i + j] = v[j] ?? FOOT[j]; }
    else if (k === 'Rt' || k === 'Lt') continue;
    else if (v === 0 && (k === 'Rd' || k === 'Rf' || k === 'Ld' || k === 'Lf')) P[i] = P[i + 1] = P[i + 2] = 0;
    else if (k === 'Rd' || k === 'Rf' || k === 'Ld' || k === 'Lf') { const l = Math.hypot(v[0], v[1], v[2]) || 1; for (let j = 0; j < 3; j++) P[i + j] = v[j] / l; }
    else if (Array.isArray(v)) for (let j = 0; j < v.length; j++) P[i + j] = v[j]; else P[i] = v;
  }
  for (const S of ['R', 'L']) {
    if (p[S] && !p[S + 'e']) { const i = I[S]; defaultElbow(P[i], P[i + 1], P[i + 2], P, I[S + 'e']); }
    const t = p[S + 't']; if (t) { const i = I[S], d = I[S + 'd'], x = t[0] - P[i], y = t[1] - P[i + 1], z = t[2] - P[i + 2], l = Math.hypot(x, y, z) || 1; P[d] = x / l; P[d + 1] = y / l; P[d + 2] = z / l; }
  } return P;
}
export const STAND = { h: [0, -0.012, 0], hr: [0, 0, 0], s: [0, 0, 0], c: [0, 0, 0], n: [0, 0, 0], R: [0.25, 0.9, 0.05], L: [0.25, 0.9, 0.05], Rd: 0, Rf: 0, Ld: 0, Lf: 0, Rs: 0, Ls: 0, fR: [0.11], fL: [0.11], g: 0, go: 0.35, lie: 0, sh: 0 };
export const pose = (p, base) => writePose(base ? new Float32Array(base) : writePose(new Float32Array(N), STAND), p);
export const copy = (a, b) => { for (let i = 0; i < N; i++) a[i] = b[i]; return a; };
// ---- keyframed clips (monotone cubic: eases into holds, never overshoots a planted hand or foot)
/** keys: [[t, pose], ...] each pose inherits the previous key. Groups never mentioned stay transparent (live base shows through). */
export function compile(keys, base, loop) {
  const n = keys.length, T = new Float32Array(n), V = [], touched = new Set(); let cur = base ? new Float32Array(base) : pose({});
  for (let i = 0; i < n; i++) { T[i] = keys[i][0]; cur = writePose(new Float32Array(cur), keys[i][1], touched); V.push(cur); }
  const first = V[0]; // a group introduced later than the first key starts at its first authored value
  const seen = new Set(); for (let i = 0; i < n; i++) for (const k in keys[i][1]) { const g = KEY_GROUP[k]; if (!seen.has(g)) { seen.add(g); for (let j = 0; j < i; j++) for (let q = GROUPS[g][0]; q < GROUPS[g][1]; q++) V[j][q] = V[i][q]; } }
  if (loop) V[n - 1] = new Float32Array(first);
  const M = V.map(() => new Float32Array(N));
  for (let c = 0; c < N; c++) for (let i = 0; i < n; i++) {
    let a = i - 1, b = i + 1, ha, hb; if (loop) { if (i === 0 || i === n - 1) { a = n - 2; b = 1; ha = T[n - 1] - T[n - 2]; hb = T[1] - T[0]; } } else if (a < 0 || b >= n) continue;
    ha ??= T[i] - T[a]; hb ??= T[b] - T[i]; const da = (V[i][c] - V[a][c]) / ha, db = (V[b][c] - V[i][c]) / hb; if (da * db <= 0) continue; const w1 = 2 * hb + ha, w2 = hb + 2 * ha; M[i][c] = (w1 + w2) / (w1 / da + w2 / db);
  }
  return { T, V, M, n, groups: touched };
}
const LEAD = (() => { const a = new Float32Array(N); for (let i = 0; i < N; i++) { const g = GROUP_OF[i]; a[i] = g === 'H' ? 0.035 : g === 'T' ? (i < 9 ? 0.02 : 0.008) : g === 'N' ? -0.03 : 0; } return a; })();
/** Samples with overlap: hips lead, spine follows, hands are on time, head drags. */
export function sample(C, t, P, overlap = 1, wrap = 0) {
  const { T, V, M, n } = C; for (let c = 0; c < N; c++) {
    let u = t + LEAD[c] * overlap; if (wrap) { u = ((u - T[0]) % wrap + wrap) % wrap + T[0]; } if (u <= T[0]) { P[c] = V[0][c]; continue; } if (u >= T[n - 1]) { P[c] = V[n - 1][c]; continue; }
    let i = 0; while (T[i + 1] < u) i++; const h = T[i + 1] - T[i], x = (u - T[i]) / h, x2 = x * x, x3 = x2 * x, a = V[i][c], b = V[i + 1][c];
    P[c] = a === b ? a : a * (2 * x3 - 3 * x2 + 1) + b * (3 * x2 - 2 * x3) + h * (M[i][c] * (x3 - 2 * x2 + x) + M[i + 1][c] * (x3 - x2));
  } return P;
}
// ---- solver
const V3 = () => new THREE.Vector3(), Q4 = () => new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), m4 = new THREE.Matrix4(), YAX = new THREE.Vector3(0, 1, 0);
export const eul = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
const rest = n => new THREE.Vector3(BONES[n][1], BONES[n][2], BONES[n][3]);
const RS = {}; for (const n in BONES) RS[n] = rest(n);
const PALM = 0.083, CHEST0 = new THREE.Vector3(0, 1.22, 0), LEG = RS.shinL.length() + RS.footL.length();
const hp = V3(), sp = V3(), cp = V3(), qH = Q4(), qS = Q4(), qC = Q4(), qs = Q4(), qc = Q4(), qt = Q4(), qi = Q4(), v = V3(), w = V3(), x = V3(), y = V3(), z = V3(), tgt = V3(), d = V3(), f = V3(), pole = V3(), axis = V3(), jointA = V3(), jointB = V3(), up1 = V3(), lo1 = V3(), cl = V3(), qCl = Q4(), qU = Q4(), qF = Q4(), qHand = Q4(), tmp = V3(), rPalm = V3(), rDir = V3(), qN = Q4(), qW = Q4(), IDQ = Q4();
function basis(q, X, Y, Z) { return q.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); }
/** two-bone IK. bend +1: joint bends toward pole (knee: pole = knee direction), elbow uses -1 (pole = elbow direction, forearm folds away from it). Outputs qU,qF (root space), jointB (mid), returns reached end in tgt */
function twoBone(A, T, P, offA, offB, k, bend) {
  const a = offA.length() * k, b = offB.length() * k; axis.subVectors(T, A); let D = axis.length(); if (D < 1e-4) { axis.set(0, -1, 0); D = 1e-4; } axis.divideScalar(D); D = clamp(D, Math.abs(a - b) + 0.05 * k, (a + b) * 0.9985);
  P.addScaledVector(axis, -P.dot(axis)); if (P.lengthSq() < 1e-5) { P.set(0.01, 0, bend); P.addScaledVector(axis, -P.dot(axis)); } P.normalize();
  const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca); jointB.copy(A).addScaledVector(axis, a * ca).addScaledVector(P, a * sa); T.copy(A).addScaledVector(axis, D);
  up1.subVectors(jointB, A).normalize(); lo1.subVectors(T, jointB).normalize(); x.crossVectors(axis, P).multiplyScalar(-bend).normalize();
  y.copy(up1).negate(); z.crossVectors(x, y); basis(qU, x, y, z); v.copy(offA).normalize().applyQuaternion(qU); qU.premultiply(qt.setFromUnitVectors(v, up1));
  y.copy(lo1).negate(); z.crossVectors(x, y); basis(qF, x, y, z); v.copy(offB).normalize().applyQuaternion(qF); qF.premultiply(qt.setFromUnitVectors(v, lo1));
}
const setLocal = (bone, parentQ, worldQ) => bone.quaternion.copy(qi.copy(parentQ).invert()).multiply(worldQ);
/**
 * Solve channels onto the skeleton. ctx: {k, look:{w,yaw,pitch}, footY:[R,L] ground offset, footN:[R,L] {px,pz} slopes, drop, tilt:Quaternion|null, limitLegs, and outputs hips, chest, qChest, knee[2], ankle[2]}
 */
export function solve(B, P, ctx) {
  const k = ctx.k; eul(qH, P[3], P[4], P[5]); eul(qs, P[6], P[7], P[8]); eul(qc, P[9], P[10], P[11]); hp.set(P[0], 0.93 + P[1], P[2]).multiplyScalar(k); hp.y += ctx.drop;
  if (ctx.limitLegs > 0) { let lim = 1e9; for (let s = 0; s < 2; s++) { const i = s ? I.fL : I.fR, sd = s ? 1 : -1; v.copy(s ? RS.thighL : RS.thighR).applyQuaternion(qH); const dx = P[i] * sd - (P[0] + v.x), dz = P[i + 1] - (P[2] + v.z), r2 = dx * dx + dz * dz, L2 = (LEG * 0.992) ** 2, ank = 0.07 + P[i + 2] + ctx.footY[s] / k, m = Math.sqrt(Math.max(0.05, L2 - r2)) + ank - v.y; if (m < lim) lim = m; } const over = hp.y / k - lim; if (over > 0) hp.y -= over * k * ctx.limitLegs; }
  B.hips.position.copy(hp); B.hips.quaternion.copy(qH); B.spine.quaternion.copy(qs); B.chest.quaternion.copy(qc);
  sp.copy(RS.spine).multiplyScalar(k).applyQuaternion(qH).add(hp); qS.multiplyQuaternions(qH, qs); cp.copy(RS.chest).multiplyScalar(k).applyQuaternion(qS).add(sp); qC.multiplyQuaternions(qS, qc);
  ctx.hips.copy(hp); ctx.chest.copy(cp); ctx.qChest.copy(qC);
  // head
  eul(qN, P[12], P[13], P[14]); const L = ctx.look; if (L && L.w > 0.001) { eul(qW, L.pitch, L.yaw, 0); qt.copy(qC).invert().multiply(qW); const a = 2 * Math.acos(clamp(Math.abs(qt.w), 0, 1)), lim = 1.25; if (a > lim) qt.copy(IDQ).slerp(qW.copy(qC).invert().multiply(eul(qi, L.pitch, L.yaw, 0)), lim / a); qN.slerp(qt, L.w); }
  B.neck.quaternion.copy(IDQ).slerp(qN, 0.42); B.head.quaternion.copy(qi.copy(B.neck.quaternion).invert()).multiply(qN);
  // arms, right first (the left may grip its weapon)
  for (let s = 0; s < 2; s++) {
    const sd = s ? 1 : -1, S = s ? 'L' : 'R', o = s ? I.L : I.R, rs = P[o + 12], g = s ? P[I.g] : 0;
    tgt.set(P[o] * sd, P[o + 1], P[o + 2]); const dy = (P[o + 1] - 1.39), dz = P[o + 2], dist = Math.hypot(P[o] - 0.185, dy, dz);
    v.copy(tgt).sub(CHEST0).multiplyScalar(k).applyQuaternion(qC).add(cp); tgt.multiplyScalar(k); tgt.y += ctx.drop * rs; tgt.lerp(v, 1 - rs);
    d.set(P[o + 3] * sd, P[o + 4], P[o + 5]); f.set(P[o + 6] * sd, P[o + 7], P[o + 8]); pole.set(P[o + 9] * sd, P[o + 10], P[o + 11]);
    if (rs < 1) { const lrp = (a) => { v.copy(a).applyQuaternion(qC); a.lerp(v, 1 - rs); }; lrp(d); lrp(f); lrp(pole); }
    if (g > 0.001) { v.copy(rPalm).addScaledVector(rDir, P[I.go] * k); w.copy(v).sub(cp); w.x -= 0.16 * k; w.addScaledVector(rDir, -w.dot(rDir)).normalize(); v.addScaledVector(w, -PALM * k); tgt.lerp(v, g); d.lerp(rDir, g); f.lerp(w, g); } // palm, not wrist, closes on the shaft
    // shoulder girdle follows the hand
    const hy = clamp(dy / Math.max(dist, 0.25), -1, 1), raise = sstep(-0.25, 1, hy) * 0.5 + P[I.sh], pro = clamp(dz / 0.5, -0.6, 1) * sstep(0.3, 0.52, dist) * 0.3 + (P[o] < 0.05 ? 0.16 : 0) * (1 - Math.max(0, hy));
    eul(qt, 0, -sd * pro, sd * raise); const cb = s ? B.clavL : B.clavR; cb.quaternion.copy(qt); qCl.multiplyQuaternions(qC, qt); cl.copy(s ? RS.clavL : RS.clavR).multiplyScalar(k).applyQuaternion(qC).add(cp); jointA.copy(s ? RS.upperArmL : RS.upperArmR).multiplyScalar(k).applyQuaternion(qCl).add(cl);
    const ua = s ? B.upperArmL : B.upperArmR, fa = s ? B.foreArmL : B.foreArmR, ha = s ? B.handL : B.handR; twoBone(jointA, tgt, pole, s ? RS.foreArmL : RS.foreArmR, s ? RS.handL : RS.handR, k, -1);
    // hand frame: thumb axis d0 = forearm z, finger axis f0 = forearm direction
    const wd = Math.min(1, d.length()), wf = Math.min(1, f.length()); w.set(0, 0, 1).applyQuaternion(qF); z.copy(w).multiplyScalar(1 - wd).add(d); if (z.lengthSq() < 1e-4) z.copy(w); z.normalize(); y.copy(lo1).multiplyScalar(1 - wf).add(f); if (y.lengthSq() < 1e-4) y.copy(lo1); y.normalize();
    if (!s && ctx.tip > 0) { const py = tgt.y - y.y * PALM * k * -1, lim = (ctx.ground + ctx.tipMin - py) / (ctx.tip * k); if (z.y < lim && lim < 0.9) { const h = Math.hypot(z.x, z.z) || 1, q = Math.sqrt(1 - lim * lim) / h; z.set(z.x * q, lim, z.z * q); if (h < 1e-3) z.z = Math.sqrt(1 - lim * lim); z.normalize(); } } // blades rest on the ground, never under it
    const keep = wf * (1 - wd); z.addScaledVector(y, -z.dot(y) * keep); if (z.lengthSq() < 1e-4) z.copy(w); z.normalize(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 2e-3) { y.copy(w).multiplyScalar(-Math.sign(z.dot(lo1)) || -1).addScaledVector(z, 0); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-4) y.set(sd, 0, 0).addScaledVector(z, -z.x * sd); } y.normalize().negate(); x.crossVectors(y, z); basis(qHand, x, y, z);
    // wrist limit, then share the roll with the forearm so sleeves do not candy-wrap
    qt.copy(qF).invert().multiply(qHand); if (qt.w < 0) qt.set(-qt.x, -qt.y, -qt.z, -qt.w); let ang = 2 * Math.atan2(qt.y, qt.w); ang = ang > Math.PI ? ang - 2 * Math.PI : ang; qi.setFromAxisAngle(YAX, clamp(ang, -2.2, 2.2) * 0.5); qF.multiply(qi);
    setLocal(ua, qCl, qU); setLocal(fa, qU, qF); setLocal(ha, qF, qHand);
    if (!s) { rPalm.copy(tgt).addScaledVector(y, -PALM * k); rDir.copy(z); }
  }
  // legs
  for (let s = 0; s < 2; s++) {
    const sd = s ? 1 : -1, i = s ? I.fL : I.fR, yaw = P[i + 4] * sd, pit = P[i + 3]; jointA.copy(s ? RS.thighL : RS.thighR).multiplyScalar(k).applyQuaternion(qH).add(hp); tgt.set(P[i] * sd * k, (0.07 + P[i + 2]) * k + ctx.footY[s], P[i + 1] * k);
    pole.set(0, 0, 1).applyQuaternion(qH); pole.multiplyScalar(0.6); pole.x += Math.sin(yaw) * 0.45; pole.z += Math.cos(yaw) * 0.45; v.set(sd, 0, 0).applyQuaternion(qH); pole.addScaledVector(v, P[i + 5]);
    twoBone(jointA, tgt, pole, s ? RS.shinL : RS.shinR, s ? RS.footL : RS.footR, k, 1);
    if (jointB.y < 0.055 * k + ctx.ground && ctx.limitLegs > 0) { // a knee on the ground splays instead of sinking
      const a = RS.shinL.length() * k, D = v.subVectors(tgt, jointA).length(); axis.copy(v).divideScalar(D); const b = RS.footL.length() * k, ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), rr = a * Math.sqrt(1 - ca * ca), cy = jointA.y + axis.y * a * ca; if (rr > 1e-3 && pole.y < -0.05) { const c = clamp((0.055 * k + ctx.ground - cy) / (rr * pole.y), -1, 1), sn = Math.sqrt(1 - c * c); w.crossVectors(axis, pole); if (w.x * sd < 0) w.negate(); pole.multiplyScalar(c).addScaledVector(w, sn); twoBone(jointA, tgt, pole, s ? RS.shinL : RS.shinR, s ? RS.footL : RS.footR, k, 1); } }
    eul(qt, pit + ctx.footN[s].x, yaw, ctx.footN[s].z); setLocal(s ? B.thighL : B.thighR, qH, qU); setLocal(s ? B.shinL : B.shinR, qU, qF); setLocal(s ? B.footL : B.footR, qF, qt); ctx.knee[s].copy(jointB); ctx.ankle[s].copy(tgt);
  }
  if (ctx.tilt) { B.hips.position.applyQuaternion(ctx.tilt); B.hips.quaternion.premultiply(ctx.tilt); }
}
