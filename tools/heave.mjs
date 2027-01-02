// Use continuous held input (including the step up to the pole) and watch for the fall.
export async function heave(page, capture) {
  const state = await page.evaluate(async () => {
    const G = __G, I = G.input, t = __t;
    const f = G.camera.position.clone();
    for (let i = 0; i < 1200 && G.RUN.stage === 6 && !G.lastError; i++) {
      const p = G.player, L = G.L, goal = L.goal?.pos || L.goal;
      const hold = L.near?.label === 'Heave';
      if (!hold && G.mode === 'play' && goal) {
        G.camera.getWorldDirection(f);
        const angle = Math.atan2(goal.x - p.pos.x, goal.z - p.pos.z) - Math.atan2(f.x, f.z);
        I.setAxis(-Math.sin(angle), Math.cos(angle));
      } else I.setAxis(0, 0);
      I.setVirtual('sprint', !hold); I.setVirtual('interact', hold);
      await t.run(.05, .05);
      if (L.near?.holdProgress > .4) return 'pulling';
    }
    return G.lastError || 'missed';
  });
  console.log('Heave', state);
  if (state === 'pulling') {
    await capture('heave');
    const fall = await page.evaluate(async () => {
      for (let i = 0; i < 30 && !__G.L.state.down && __G.RUN.stage === 6; i++) await __t.run(.5, .05);
      __G.input.clear(); __G.input.setAxis(0, 0);
      return !!__G.L.state.down || __G.RUN.stage === 7;
    });
    console.log('Litter down', fall);
    if (!fall) process.exitCode = 1;
  } else process.exitCode = 1;
}
