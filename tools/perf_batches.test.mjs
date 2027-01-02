// node --test tools/perf_batches.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from '../game/vendor/three.module.min.js';

const loader = registerHooks({
  resolve(id, context, next) {
    return id === 'three' ? { shortCircuit: true, url: new URL('../game/vendor/three.module.min.js', import.meta.url).href } : next(id, context);
  },
});
const { trimBatch } = await import('../game/js/render/batches.js');
loader.deregister();

function road(indexed) {
  const strip = new THREE.PlaneGeometry(8, 240, 8, 320);
  const mesh = new THREE.Mesh(indexed ? strip : strip.toNonIndexed(), new THREE.MeshLambertMaterial());
  mesh.name = 'road';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(12, 3, 41);
  mesh.updateMatrixWorld();
  return mesh;
}

for (const indexed of [true, false]) test('trim offscreen strips and restore the full geometry, indexed=' + indexed, () => {
  const m = road(indexed), g = m.geometry, p = g.attributes.position, ix = g.index, size = ix?.count ?? p.count;
  trimBatch(m);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 120);
  const sun = new THREE.OrthographicCamera(-26, 26, 26, -26, 1, 500);
  for (const c of [camera, sun]) {
    for (const dz of [-110, 0, 65, 200]) {
      c.position.set(10, 16, dz + 41);
      c.lookAt(12, 3, dz + 42);
      c.updateMatrixWorld();
      const shadow = c === sun;
      if (shadow) m.onBeforeShadow(null, null, camera, sun);
      else m.onBeforeRender(null, null, camera);
      const { start, count } = g.drawRange;
      assert.ok(count < size * 0.45);
      assert.equal(start % 3, 0); assert.equal(count % 3, 0);
      // Reference each culled triangle in world space rather than using precomputed block bounds.
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      const box = new THREE.Box3(), v = new THREE.Vector3();
      for (let t = 0; t < size; t += 3) {
        if (t >= start && t < start + count) continue;
        box.makeEmpty();
        for (let j = t; j < t + 3; j++) box.expandByPoint(v.fromBufferAttribute(p, ix ? ix.getX(j) : j).applyMatrix4(m.matrixWorld));
        assert.equal(f.intersectsBox(box), false);
      }
      if (shadow) m.onAfterShadow();
      else m.onAfterRender();
      assert.deepEqual(g.drawRange, { start: 0, count: Infinity });
    }
  }
});

test('changed geometry, explicit ranges and custom hooks remain untouched', () => {
  const m = road(true), g = m.geometry;
  trimBatch(m);
  g.attributes.position.needsUpdate = true;
  m.onBeforeRender(null, null, null);
  assert.equal(g.drawRange.count, Infinity);
  const ranged = road(true);
  ranged.geometry.setDrawRange(3, 309);
  trimBatch(ranged);
  assert.equal(ranged.onBeforeRender, THREE.Object3D.prototype.onBeforeRender);
  const custom = road(true), fn = custom.onBeforeShadow = () => {};
  trimBatch(custom);
  assert.equal(custom.onBeforeShadow, fn);
});
