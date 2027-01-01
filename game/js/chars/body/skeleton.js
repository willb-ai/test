// The shared rig (chars/rig.js) plus the bones only this body needs: half-angle joint helpers, twist carriers, fingers, jaw, eyes. All of them are children of rig bones,
// have identity rest like the rig, and are driven here; animation code never has to know about them. Meshes are stored in an A-pose: `bind` in human.hmz gives every bone's frame there.
import * as THREE from 'three';
import { createRig } from '../rig.js';
const Q = new THREE.Quaternion(), T = new THREE.Quaternion(), S = new THREE.Quaternion(), I = new THREE.Quaternion(), M = new THREE.Matrix4();
// share of the limb's roll each helper keeps
const TWIST = { shl: 0, upSw: .5, elb: 0, foreSw: 0, wr: .5, hip: 0, thSw: .5, kne: 0 };
export const KNEE = .43; // metres from the skirt bones down to the knee
export const FINGERS = ['th', 'ix', 'md', 'rg', 'pk'];
/** data: human.hmz; joints: {name:[x,y,z]} in bind space for fingers, jaw and eyes of this body; k: height / 1.7 */
export function createBody(data, joints, height) {
  const rig = createRig(height), B = rig.bones, k = rig.k, list = [], inv = [], V = new THREE.Vector3(), help = [];
  const frame = n => { const b = data.bind[n]; return { r: b, p: joints[n] || b.slice(9) }; };
  const local = (n, par) => { const a = frame(n).p, f = frame(par), x = a[0] - f.p[0], y = a[1] - f.p[1], z = a[2] - f.p[2], r = f.r; return V.set(r[0] * x + r[1] * y + r[2] * z, r[3] * x + r[4] * y + r[5] * z, r[6] * x + r[7] * y + r[8] * z).multiplyScalar(k); };
  const add = (n, par) => { const b = new THREE.Bone(); b.name = n; b.position.copy(local(n, par)); b.userData.rest = b.position.clone(); B[n] = b; B[par].add(b); return b; };
  for (const [n, [par, tgt, f]] of Object.entries(data.help)) { const b = add(n, par); help.push({ b, t: B[tgt], f, tw: TWIST[n.slice(0, -1)], at: B[tgt] }); }
  for (const s of 'LR') for (const f of FINGERS) for (let j = 1; j < 4; j++) add(f + j + s, j > 1 ? f + (j - 1) + s : 'hand' + s);
  add('jaw', 'head'); add('eyeL', 'head'); add('eyeR', 'head');
  for (const n of data.bones) { const { r, p } = frame(n); list.push(B[n]); M.set(r[0], r[3], r[6], p[0] * k, r[1], r[4], r[7], p[1] * k, r[2], r[5], r[8], p[2] * k, 0, 0, 0, 1); inv.push(M.clone().invert()); }
  // long skirts bend at the knee: the lower half of the rig's two skirt bones (cloth.js moves the weights)
  const hem = ['F', 'B'].map(s => { const n = 'hem' + s, { r, p } = frame('skirt' + s), o = new THREE.Bone(), y = -KNEE; o.name = n; o.position.set(0, y * k, 0); o.userData.rest = o.position.clone(); B['skirt' + s].add(o); B[n] = o; list.push(o); const q = [p[0] + r[3] * y, p[1] + r[4] * y, p[2] + r[5] * y]; M.set(r[0], r[3], r[6], q[0] * k, r[1], r[4], r[7], q[1] * k, r[2], r[5], r[8], q[2] * k, 0, 0, 0, 1); inv.push(M.clone().invert()); return o; });
  const pitch = q => 2 * Math.atan2(q.x, q.w), wrap = a => a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
  const skeleton = new THREE.Skeleton(list, inv);
  /** call after the animation has posed the rig */
  function solve() {
    let f = -9, b = -9; for (const s of 'LR') { const a = -wrap(pitch(B['thigh' + s].quaternion)) - wrap(pitch(B['shin' + s].quaternion)); f = Math.max(f, a); b = Math.max(b, -a); } // how far the foremost and hindmost shins lean (forward +)
    const F = -B.skirtF.rotation.x, K = B.skirtB.rotation.x; hem[0].rotation.x = F > 0 ? F - Math.min(F, Math.max(F * .12, f + .06)) : 0; hem[1].rotation.x = Math.max(-K * .8, Math.min(.55, b - .25 - K));
    for (const h of help) {
      Q.copy(h.t.quaternion); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); const l = Math.hypot(Q.y, Q.w); // swing * twist(about the limb axis)
      if (l < 1e-5) T.identity(); else T.set(0, Q.y / l, 0, Q.w / l); S.copy(Q).multiply(I.copy(T).invert()); if (h.f < 1) { if (S.w < 0) S.set(-S.x, -S.y, -S.z, -S.w); S.slerp(I.identity(), 1 - h.f); }
      if (h.tw) { I.identity().slerp(T, h.tw); S.multiply(I); } h.b.quaternion.copy(S); h.b.position.copy(h.at.position);
    }
  }
  return { rig, root: rig.root, bones: B, skeleton, k, solve, bindMatrix: new THREE.Matrix4().makeScale(k, k, k) };
}
