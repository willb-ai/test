// Called by node tools/campaign.mjs gallo --walk. No teleporting between prompts.
export async function island(page) {
  const routes = await page.evaluate(async () => {
    const G = __G, t = __t, I = G.input, L = G.L;
    const advance = async seconds => {
      await t.run(seconds, .05);
      if (G.lastError) throw new Error(G.lastError);
    };
    function check(ok, what) {
      if (!ok) throw new Error(what + ' at ' + G.RUN.stage + ', near ' + L.near?.label);
    }
    async function walk(q, radius = 1) {
      const v = G.camera.position.clone();
      for (let i = 0; i < 540; i++) {
        const p = G.player.pos;
        if (Math.hypot(q.x - p.x, q.z - p.z) < radius) break;
        G.camera.getWorldDirection(v);
        const a = Math.atan2(q.x - p.x, q.z - p.z) - Math.atan2(v.x, v.z);
        I.setAxis(-Math.sin(a), Math.cos(a));
        await advance(.05);
      }
      I.setAxis(0, 0);
      await advance(.25);
    }
    async function use(label, seconds) {
      check(L.near?.label === label, 'Expected ' + label);
      I.setVirtual('interact', true);
      await advance(.05);
      I.setVirtual('interact', false);
      await advance(seconds);
    }
    const fire = async () => {
      await walk({ x: -66, z: 9 }, 4);
      await advance(6);
      check(G.RUN.stage === 3 && L.interacts.length === 0, 'Camp did not release cleanly');
    };
    await advance(10);
    check(G.RUN.stage === 1, 'Still waiting to walk east');
    await walk(L.state.crabs[0].c.root.position);
    await use('Catch', 6);
    check(G.RUN.stage === 2, 'First catch did not bring Candía');
    await walk(L.actor('ruiz').pos);
    await use('Ask about the shell', 3);
    await use('Lift the mat', 2);
    const scales = L.interacts.find(h => h.label === 'Take up the balance');
    await walk(scales.p, .8);
    await use(scales.label, 8);
    check(!L.state.memory && G.progress.choices.gallo_shell === 'mat', 'Raft did not return');
    await walk(L.actor('sick3').pos);
    await use('Get him on his feet', 4);
    await fire();

    G.RUN.startStage(1);
    await advance(1);
    await walk(L.actor('sick3').pos, 2.5);
    await advance(6);
    check(G.RUN.stage === 2 && !L.state.forage.crab, 'Shelters still require a catch');
    await fire();
    return 'shell and shelter paths reached the fire';
  });
  console.log('Gallo', routes);
}
