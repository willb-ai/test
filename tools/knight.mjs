// Drive the optional Lima conversation with manual dialogue enabled. The
// shorter automation waits otherwise let the camera skip right over the board.
export async function knight(page, capture) {
  await page.evaluate(async () => {
    const G = __G, run = sec => __t.run(sec, .05);
    await run(1.3);
    G.player.place(2.1, -7.5, Math.PI, 5);
    await run(.4);
    for (let i = 0; i < 30 && G.mode !== 'play'; i++) await run(.25);
    G.player.place(-5, -7.4, -Math.PI / 2, 5);
    await run(.35);
    if (G.L.near?.label !== 'Put the king back') throw Error('Missing board prompt');
    G.test.auto = false;
  });
  try {
    await page.keyboard.press('e');
    await page.evaluate(async () => {
      await __t.run(5.96, .02);
      const text = document.querySelector('.dlg.on .dlg-text')?.textContent;
      if (!__G.L.state.board.king?.visible || !text?.startsWith('A white horse')) throw Error('Missing knight insert');
    });
    await capture('knight');
    return await page.evaluate(async () => {
      const G = __G, lines = new Set();
      for (let i = 0; i < 120 && G.mode !== 'play'; i++) {
        const line = document.querySelector('.dlg.on .dlg-text')?.textContent;
        if (line) lines.add(line);
        document.querySelector('.dlg-catch.on')?.dispatchEvent(new PointerEvent('pointerdown'));
        await __t.run(.38, .05);
      }
      await __t.run(.4, .05);
      if (G.lastError || G.mode !== 'play' || G.RUN.stage !== 4 || G.L.near || lines.size !== 6) {
        throw Error(G.lastError || 'Board conversation failed at ' + lines.size + ' lines in ' + G.mode);
      }
      return 'Lima chessboard, all six lines, back to play';
    });
  } finally { await page.evaluate(() => { __G.test.auto = true; }); }
}
