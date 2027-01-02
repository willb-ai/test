// A merged road may reach from the camera to the horizon. Keep the single draw,
// but trim consecutive blocks beyond either end of the camera or light frustum.
// No index reordering, vertex copies, or extra draws. Each pass gets its own cut.
import * as THREE from 'three';

const span = 128 * 3;
const matrix = new THREE.Matrix4(), frustum = new THREE.Frustum();
const defaults = THREE.Object3D.prototype;
const hooks = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'];

function bounds(p, ix, count) {
  const boxes = [], positions = p.array, indices = ix?.array;
  for (let i = 0; i < count; i += span) {
    const box = new THREE.Box3(), end = Math.min(count, i + span);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let j = i; j < end; j++) {
      const k = (indices ? indices[j] : j) * 3, x = positions[k], y = positions[k + 1], z = positions[k + 2];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
    }
    box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
    // Include the full triangle and leave room for rounding and surface detail.
    boxes.push(box.expandByScalar(0.5));
  }
  return boxes;
}

export function trimBatch(mesh) {
  if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || !/^(road$|ground$|fused$|set:|baked:)/.test(mesh.name)) return;
  const g = mesh.geometry, mat = mesh.material;
  if (g.isInstancedBufferGeometry || mesh.morphTargetInfluences || Array.isArray(mat) || mat.transparent ||
      mat.isShaderMaterial || mat.displacementMap || mat.userData.toon?.uSway?.value ||
      mesh.customDepthMaterial || hooks.some(k => mesh[k] !== defaults[k])) return;
  const p = g.attributes.position, ix = g.index, count = ix?.count ?? p?.count;
  if (!p || p.itemSize !== 3 || p.isInterleavedBufferAttribute || !(p.array instanceof Float32Array) || count < 12 * span || g.drawRange.start || g.drawRange.count !== Infinity) return;
  const pv = p.version, iv = ix?.version;
  // Build while the level is loading, or alongside newly generated road and terrain chunks.
  const boxes = bounds(p, ix, count);
  let cut = false;
  function clip(camera) {
    if (mesh.geometry !== g || g.attributes.position !== p || g.index !== ix || p.version !== pv || ix?.version !== iv ||
        g.drawRange.start || g.drawRange.count !== Infinity) return;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(matrix);
    let first = 0, last = boxes.length;
    while (first < last && !frustum.intersectsBox(boxes[first])) first++;
    while (last > first && !frustum.intersectsBox(boxes[last - 1])) last--;
    if (first === 0 && last === boxes.length) return;
    const start = Math.min(count, first * span);
    g.setDrawRange(start, Math.min(count, last * span) - start);
    cut = true;
  }
  function restore() { if (cut) { g.setDrawRange(0, Infinity); cut = false; } }
  mesh.onBeforeRender = (r, scene, camera) => clip(camera);
  mesh.onBeforeShadow = (r, scene, camera, shadowCamera) => clip(shadowCamera);
  mesh.onAfterRender = mesh.onAfterShadow = restore;
}
