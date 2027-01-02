// node --test tools/perf_quality.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { frameBudget, initialQuality, pixelRatio } from '../game/js/render/quality.js';

test('Apple GPUs and masked Mac renderers default to Fine', () => {
  assert.equal(initialQuality('ANGLE (Apple, Apple M5)', { userAgent: '' }, 1470), 1);
  assert.equal(initialQuality('', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }, 1470), 1);
  assert.equal(initialQuality('Apple GPU', { userAgent: 'iPhone Mobile' }, 390), 0);
  assert.equal(initialQuality('SwiftShader', { userAgent: 'Macintosh' }, 1470), 0);
  assert.equal(initialQuality('GeForce', { userAgent: 'Windows' }, 1920), 2);
});

test('Retina, external 5K and phone screens stay within budget', () => {
  for (const [w, h, dpr] of [[1470, 956, 2], [1710, 1107, 2], [5120, 2880, 1], [390, 844, 3]]) {
    for (const [q, max] of [950000, 2200000, 4400000].entries()) {
      const r = pixelRatio(q, w, h, dpr);
      assert.ok(r > 0 && r <= dpr);
      assert.ok(Math.floor(w * r) * Math.floor(h * r) <= max);
    }
  }
});

test('sustained slow frames trim resolution, even below 20 fps', () => {
  for (const fps of [8, 15, 20, 30, 45]) {
    const budget = frameBudget();
    let frame = 0;
    while (++frame <= fps * 3 && !budget.sample(1 / fps)) {}
    assert.ok(frame / fps >= 0.85 && frame / fps < 3);
  }
});

test('an isolated stall or suspended tab does not lower detail', () => {
  const budget = frameBudget();
  for (const dt of [0.24, 1 / 60, 1 / 60, 15, 1 / 60]) assert.equal(budget.sample(dt), 0);
  for (let i = 0; i < 120; i++) assert.equal(budget.sample(1 / 60), 0);
});

test('recovery takes 15 seconds at both 60 and 120 Hz', () => {
  for (const fps of [60, 120]) {
    const budget = frameBudget();
    for (let i = 0; i < 15 * fps - 1; i++) assert.equal(budget.sample(1 / fps), 0);
    assert.equal(budget.sample(1 / fps) || budget.sample(1 / fps), -1);
  }
});
