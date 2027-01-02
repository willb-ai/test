// Exercise the actual trumpet interaction and ride around the picket using movement inputs.
export async function rescue(p, capture) {
  const report = await p.evaluate(async () => {
    const G = __G, I = G.input, t = __t, { playing } = await import('/js/game/cinema.js');
    const f = G.camera.position.clone(), course = [[145, 110], [114, 176], [57, 208], [-30, 372]];
    const trace = [];
    const call = async () => {
      const label = G.L.near?.label;
      I.setVirtual('interact', true); await t.run(.05, .05); I.setVirtual('interact', false);
      await t.run(.2, .05);
      trace.push([label, G.player.pos.x | 0, G.player.pos.z | 0, playing()]);
    };
    window.ride = async secs => {
      let stuck = 0, last = G.player.pos.clone();
      for (let i = 0; i < secs * 20 && G.RUN.stage === 2; i++) {
        const pos = G.player.pos;
        let [x, z] = course[0];
        if (course.length > 1 && Math.hypot(x - pos.x, z - pos.z) < 13) { course.shift(); [x,z] = course[0]; }
        if (i % 20 === 0) { stuck = last.distanceTo(pos) < 2 ? stuck + 1 : 0; last.copy(pos); }
        G.camera.getWorldDirection(f);
        const yaw = Math.atan2(x - pos.x, z - pos.z) - Math.atan2(f.x, f.z) + (stuck ? (stuck % 3 === 1 ? 1.35 : -1.35) : 0);
        I.setAxis(-Math.sin(yaw), Math.cos(yaw)); I.setVirtual('sprint', true);
        await t.run(.05, .05);
      }
      I.setAxis(0, 0); I.setVirtual('sprint', false);
    };
    await t.run(2); await call(); await t.run(1); await ride(16);
    for (let i = 0; i < 12 && !G.L.near; i++) await ride(1);
    await call(); await t.run(6);
    G.test.auto = false;
    await call(); await t.run(3);
    return [trace, playing(), G.lastError];
  });
  console.log('Rescue calls', report);
  if (report[1] === 'answer') await capture('answer');
  const result = await p.evaluate(async () => {
    __G.test.auto = true;
    await __t.run(30, .05);
    await ride(42);
    return [__G.RUN.stage, __G.player.pos.toArray(), __G.lastError];
  });
  console.log('Ride after answer', result);
  if (result[0] !== 3 || report[1] !== 'answer' || result[2]) process.exitCode = 1;
}
