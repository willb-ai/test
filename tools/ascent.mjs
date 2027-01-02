// Continue after island(page) in campaign.mjs gallo --walk, or start at
// ?test=1&q=0&pack=0&level=gallo&stage=fire. No teleporting between prompts.
export async function ascent(page, { branch = 'Carry him over', reverse = false } = {}) {
  return page.evaluate(async ({ branch, reverse }) => {
    const { TRAIL, GULLY, SPOT, Z } = await import('/js/levels/gallo_world.js');
    const G = __G, t = __t, I = G.input, L = G.L, p = G.player;
    const stage = () => G.RUN.def.stages[G.RUN.stage]?.id;
    function check(ok, message) {
      if (ok) return;
      const xyz = p.pos.toArray().map(v => v.toFixed(1)).join(',');
      throw Error([message, stage(), G.mode, p.state, xyz, L.near?.label, L.state.line?.length, G.lastError].join(' '));
    }
    async function advance(seconds = .05) {
      await t.run(seconds, .05);
      check(!G.lastError, 'Stage failure');
    }
    async function waitFor(condition, seconds = 15) {
      for (let i = 0; i < seconds * 5 && !condition(); i++) await advance(.2);
      check(condition(), 'Timed out');
    }
    async function walk(x, z, radius = .9) {
      const start = stage();
      const arrived = () => stage() !== start || Math.hypot(x - p.pos.x, z - p.pos.z) < radius || p.control;
      for (let i = 0; i < 450 && !arrived(); i++) {
        const yaw = Math.atan2(x - p.pos.x, z - p.pos.z) - p.cam.moveYaw;
        I.setAxis(-Math.sin(yaw), Math.cos(yaw));
        await advance();
      }
      I.setAxis(0, 0);
      check(arrived(), 'Cannot reach ' + x + ', ' + z + ' ' + p.hits.map(h => h.c?.tag));
    }
    check(!G.progress.settings.guide, 'Guidance on');
    check(!G.test.done, 'Chapter already complete');
    try {
      if (stage() === 'fire') {
        await walk(SPOT.fire[0], Z(...SPOT.fire), 4);
        await advance(6);
        await walk(-28, 8, 1);
      }
      for (const [id, route, next] of [['climb', TRAIL, 'down'], ['down', GULLY, 'tafur']]) {
        if (stage() !== id) continue;
        for (const [x, z] of route) {
          if (stage() !== id) break;
          await walk(x, z);
        }
        await waitFor(() => stage() === next);
      }
      if (stage() === 'tafur') {
        for (let i = 0; i < 5 && stage() === 'tafur'; i++) {
          const q = L.actor('tafur').pos;
          await walk(q.x, q.z, 1.8);
          await advance(4);
        }
        await waitFor(() => stage() === 'line');
      }
      if (stage() === 'line') {
        const [x, d] = SPOT.line;
        if (!p.control) await walk(x + 5, Z(x, d), .8);
        await waitFor(() => p.control);
        const side = p.pos.x < x ? 1 : -1;
        I.setVirtual('light', true);
        if (reverse) {
          // Cut to the near edge first. The shorter stroke used to trap the player there.
          I.setAxis(-side, 0);
          await advance(4);
          check(p.control && L.state.line.length < 10, 'Expected incomplete stroke');
          I.setVirtual('light', false);
          I.setAxis(0, 0);
          await advance(.3);
          I.setVirtual('light', true);
        }
        I.setAxis(side, 0);
        await waitFor(() => !p.control, 16);
        I.setAxis(0, 0);
        I.setVirtual('light', false);
        await advance(3);
        await walk(p.pos.x, Z(x, d) + 2.8, .35);
        await waitFor(() => L.interacts.some(h => h.label === branch), 80);
        const q = L.interacts.find(h => h.label === branch).p;
        await walk(q.x, q.z, .38);
        await advance(.15);
        check(L.near?.label === branch, 'Expected ' + branch);
        I.setVirtual('interact', true);
        await advance();
        I.setVirtual('interact', false);
        await waitFor(() => stage() === 'tide');
      }
      check(stage() === 'tide', 'Did not reach tide');
      await waitFor(() => L.goal?.x === -26, 30);
      const f = L.goal;
      await walk(f.x, f.z, 3.8);
      await waitFor(() => G.test.done);
      check(G.RUN.index === 0 && G.RUN.stage === G.RUN.def.stages.length, 'Unexpected chapter exit');
      return 'Gallo completed via ' + branch;
    } finally {
      I.setAxis(0, 0);
      I.setVirtual('light', false);
      I.setVirtual('interact', false);
    }
  }, { branch, reverse });
}

// Run from the climb checkpoint. Place the party on the summit for each
// retry, then use camera input only. Leave the third view ready to capture.
export async function lookout(page) {
  return page.evaluate(async () => {
    const G = __G, t = __t, times = [], savedAuto = G.test.auto;
    try {
      for (const route of ['wait', 'share', 'scan']) {
        if (times.length) { G.mode = 'play'; G.RUN.startStage(4); await t.settle(); }
        G.test.auto = true;
        await t.run(1, .05);
        const p = G.player, s = G.L.state;
        s.crab = route === 'share' ? 'lookout' : 'sick';
        p.place(96, 111, 1.6, 48.6);
        for (let i = 0; i < 16 && !s.ship?.visible; i++) await t.run(.2, .05);
        if (!s.ship?.visible) throw Error('No sail off the point');
        const start = G.time;
        G.test.auto = route !== 'scan';
        await t.run(3, .05);
        if (route === 'scan') {
          for (let i = 0; i < 8; i++) { G.input.addLook(-150, 0); await t.run(.05, .05); }
        }
        for (let i = 0; i < 69 && s.sawSailFirst === undefined; i++) await t.run(.1, .05);
        if (s.sawSailFirst !== (route === 'scan') || G.lastError) throw Error('Lookout ' + route + ' ' + G.lastError);
        times.push(G.time - start);
        await t.run(route === 'scan' ? 1.75 : 3, .05);
        if (route !== 'scan' && G.RUN.stage !== 5) throw Error('Still at the lookout');
      }
      if (!(times[0] > times[1] && times[1] > times[2])) throw Error('Lookout timing ' + times);
      return 'Time until sighting (waiting, sharing, scanning) ' + times.map(t => t.toFixed(1)).join(', ');
    } finally { G.test.auto = savedAuto; }
  });
}
