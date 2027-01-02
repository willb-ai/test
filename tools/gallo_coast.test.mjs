// node --test tools/gallo_coast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from '../game/vendor/three.module.min.js';

const hooks = registerHooks({ resolve(id, context, next) {
  const path = id === 'three' ? 'three.module.min.js' : id.startsWith('three/addons/') ? id.replace('three/addons/', 'jsm/') : '';
  return path ? { shortCircuit: true, url: new URL('../game/vendor/' + path, import.meta.url).href } : next(id, context);
} });
const { G } = await import('../game/js/core/ctx.js');
const { createGrass } = await import('../game/js/world/terrain_grass.js');
const { buildWater } = await import('../game/js/world/terrain_water.js');
const { terrain, height, shoreZ, floatFleet, surfaceAt } = await import('../game/js/levels/gallo_world.js');
const { createTide } = await import('../game/js/levels/gallo_bits.js');
hooks.deregister();

test('grass blade placement survives every detail ring', () => {
  const grass = createGrass({ base: {}, opts: terrain.grass, quality: 0, group: new THREE.Group() });
  const [near, ...others] = grass.rings.map(r => r.g.attributes.aA);
  for (const ring of others) {
    for (let i = 0; i < ring.count / 3; i++) {
      assert.deepEqual(ring.array.subarray(i * 12, i * 12 + 4), near.array.subarray(i * 20, i * 20 + 4));
    }
  }
  grass.dispose();
});

test('fixed surf grid covers the bay without seams or inverted faces', () => {
  const water = buildWater({}, terrain.water, { extent: 3850 });
  const p = water.geometry.attributes.position, indices = water.geometry.index.array;
  assert.ok(p.count < 65536);
  assert.equal(water.userData.follow, undefined);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    assert.ok(up > 0);
  }
});

test('swash wets and uncovers the shore, lifts the boats and reaches the cut only at high tide', () => {
  const gtTide = { value: new THREE.Vector3(0, 1, 0) };
  const water = buildWater({ gtTide }, terrain.water, { extent: 3850 });
  G.terrain = { heightAt: height, water };
  const boat = new THREE.Group(), ship = new THREE.Group();
  boat.position.set(2, .12, shoreZ(2) - 1.6);
  ship.position.set(6, 0, -92);
  const wet = [], lift = [], line = [], x = -2, z = shoreZ(x) + 9.5;
  for (let i = 0; i < 150; i++) {
    water.material.uniforms.uTime.value = i / 20;
    floatFleet({ ship, boats: [boat] });
    lift.push(boat.position.y);
    wet.push(surfaceAt(x, z - 8) - height(x, z - 8));
    line.push(surfaceAt(x, z) - height(x, z));
    assert.ok(Math.abs(ship.position.y - surfaceAt(6, -92)) < .3);
    assert.ok(Math.abs(boat.rotation.x) < .11);
  }
  assert.ok(Math.min(...wet) < 0 && Math.max(...wet) > 0);
  assert.ok(Math.max(...lift) - Math.min(...lift) > .08);
  assert.ok(Math.max(...line) < 0);
  const tide = createTide(x, shoreZ(x), z + .7, 40, height);
  const stage = new THREE.Group();
  stage.add(tide.mesh);
  tide.set(1);
  assert.ok(surfaceAt(x, z) > height(x, z));
  stage.clear();
  assert.equal(gtTide.value.z, 0);
});
