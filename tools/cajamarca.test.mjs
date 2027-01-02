// Run with node --test tools/cajamarca.test.mjs. No renderer or sound required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCore, ST } from '../game/js/game/plaza_sim_core.js';

test('the fall cancels replacements already on their way to the poles', () => {
  let replacements = 0;
  const sim = createCore({
    n: 1150, seed: 1532, carry: true, bearerGrit: Infinity, minCarriers: 0,
    emit(event) { if (event === 'bearer-replaced') replacements++; },
  });
  sim.form().still().signal({ riders: 16 });
  const advance = seconds => {
    for (let i = 0; i < seconds * 30; i++) sim.step();
  };
  advance(9);
  sim.strike(5, 1);
  advance(5);
  assert.ok(replacements > 0, 'a lord took a fallen bearer’s place');
  sim.strike(8, 1);
  for (let i = 0; i < 30 && !sim.st.includes(ST.TOSLOT); i++) sim.step();
  assert.ok(sim.st.includes(ST.TOSLOT), 'some replacements are still approaching');
  assert.equal(sim.LM.down, false);
  const beforeFall = replacements;
  sim.topple();
  advance(10);
  assert.equal(replacements, beforeFall);
  assert.equal(sim.LM.carriers, 0);
  assert.ok(sim.LM.slots.every(slot => slot.a === -1));
});
