// Shared humanoid skeleton. Bind pose: standing, arms hanging, every bone's rest rotation = identity (world axes), character faces +Z, left = +X.
// With identity rests, rotation.x NEGATIVE swings a hanging limb FORWARD; spine rotation.x POSITIVE bends forward; rotation.y POSITIVE turns toward character's left;
// upperArmL rotation.z POSITIVE raises the left arm sideways, upperArmR rotation.z NEGATIVE raises the right arm sideways. Elbows bend with foreArm.x negative; knees with shin.x positive.
import * as THREE from 'three';
export const BONES = { // name: [parent, x, y, z] offset from parent in metres for a 1.70 m person
  hips: [null, 0, 0.93, 0], spine: ['hips', 0, 0.12, 0], chest: ['spine', 0, 0.17, 0], neck: ['chest', 0, 0.24, -0.01], head: ['neck', 0, 0.09, 0.01],
  clavL: ['chest', 0.05, 0.18, 0], upperArmL: ['clavL', 0.135, -0.01, 0], foreArmL: ['upperArmL', 0.03, -0.27, 0], handL: ['foreArmL', 0.015, -0.245, 0.01],
  clavR: ['chest', -0.05, 0.18, 0], upperArmR: ['clavR', -0.135, -0.01, 0], foreArmR: ['upperArmR', -0.03, -0.27, 0], handR: ['foreArmR', -0.015, -0.245, 0.01],
  thighL: ['hips', 0.09, -0.04, 0], shinL: ['thighL', 0.005, -0.42, 0.005], footL: ['shinL', 0, -0.4, -0.01],
  thighR: ['hips', -0.09, -0.04, 0], shinR: ['thighR', -0.005, -0.42, 0.005], footR: ['shinR', 0, -0.4, -0.01],
  cloak1: ['chest', 0, 0.16, -0.12], cloak2: ['cloak1', 0, -0.4, -0.02], cloak3: ['cloak2', 0, -0.4, -0.02],
  skirtF: ['hips', 0, 0, 0.1], skirtB: ['hips', 0, 0, -0.1],
};
export const BONE_NAMES = Object.keys(BONES);
/** returns {root:Group, bones:{name:Bone}, list:[Bone], skeleton} scaled for height */
export function createRig(height = 1.7) {
  const k = height / 1.7, bones = {}, list = []; for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], b = new THREE.Bone(); b.name = n; b.position.set(x * k, y * k, z * k); b.userData.rest = b.position.clone(); bones[n] = b; list.push(b); if (p) bones[p].add(b); }
  const root = new THREE.Group(); root.add(bones.hips); root.updateMatrixWorld(true); return { root, bones, list, skeleton: new THREE.Skeleton(list), k };
}
/** bind-space (root-space) position of each bone for a 1.70 m person; use for building geometry + skin weights */
export const BIND = (() => { const o = {}; for (const n of BONE_NAMES) { const [p, x, y, z] = BONES[n], q = p ? o[p] : [0, 0, 0]; o[n] = [q[0] + x, q[1] + y, q[2] + z]; } return o; })();
