// Run against node tools/serve.mjs. With no arguments, enter every checkpoint.
// node tools/campaign.mjs vilcaconga rescate cusco --films --shots=/tmp/shots
// gallo --walk checks both opening routes and plays through the chapter. Use --shots=/tmp/island to capture the coast.
// gallo --lookout tests the wait, food and camera branches on the summit.
// lima --knight tests the optional chessboard encounter.
// --films runs seven scenes on matching sets and reaches the eighth through
// actual riding and trumpet inputs. --only=answer,eclipse filters saved stills.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const args = process.argv.slice(2), levels = args.filter(a => !a.startsWith('--'));
const films = args.includes('--films'), shots = args.find(a => a.startsWith('--shots='))?.slice(8);
const select = args.find(a => a.startsWith('--only='))?.slice(7).split(',');
const takes = {
  vilcaconga: { gorge: ['bridge'], ride: ['rivers', 24, { litHill: true }], dawn: ['dawn'] },
  rescate: { offer: ['room', 13], rain: ['gold', 34, { from: .30, fill: .36 }], eclipse: ['eclipse', 24], last: ['post'] },
};
if (!levels.length) levels.push(...'gallo puna sierra banos cajamarca rescate vilcaconga cusco lima'.split(' '));
const executablePath = process.env.CHROMIUM_PATH || (!fs.existsSync(chromium.executablePath()) && fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
let errors = 0;
function fail(...args) { console.error(...args); errors++; }
try {
  const p = await browser.newPage({ viewport: { width: 1024, height: 576 } });
  p.setDefaultTimeout(240000);
  p.on('pageerror', e => fail(e.message));
  p.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) fail(m.text().slice(0, 420)); });
  p.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) fail(r.status(), r.url()); });
  async function capture(name) {
    if (!shots || (select && !select.includes(name))) return;
    fs.mkdirSync(shots, { recursive: true });
    await p.evaluate(async () => { await document.fonts.ready; __t.render(); });
    await p.screenshot({ path: shots + '/' + name + '.png' });
  }
  await p.goto('http://localhost:8168/?test=1&q=0&pack=0&level=' + levels[0]);
  await p.waitForFunction(() => window.__G?.ready || window.__G?.lastError);
  for (const level of levels) {
    const stages = await p.evaluate(async level => {
      const { LEVELS } = await import('/js/levels/index.js'), G = __G;
      if (G.lastError) throw Error(G.lastError);
      const index = LEVELS.findIndex(m => m.id === level);
      if (index < 0) throw Error('unknown level ' + level);
      if (G.RUN.index !== index) { G.mode = 'play'; await G.RUN.load(index); }
      if (G.progress.settings.guide) throw Error('Unexpected guidance');
      return G.RUN.def.stages.map(s => s.id);
    }, level);
    console.log(level, stages.length, 'checkpoints');
    for (const [i, id] of stages.entries()) {
      const result = await p.evaluate(async i => {
        if (i) { __G.mode = 'play'; __G.RUN.startStage(i); }
        await __t.settle(); await __t.run(.5, .05);
        const { player, lastError, mode } = __G;
        return lastError || (!player || !player.pos.toArray().every(Number.isFinite) ? 'bad player' : mode);
      }, i);
      console.log(level, i, id, result);
      if (!['play','cutscene','menu','dialogue'].includes(result)) fail('Unexpected stage state', result);
      if (level === 'gallo' && id === 'forage' && shots) {
        await p.evaluate(async () => {
          __G.player.resetCamera(2.16, .15);
          await __t.run(.15, .05);
        });
        await capture('coast');
      }
      if (level === 'gallo' && i === 0 && args.includes('--walk')) {
        await (await import('./island.mjs')).island(p);
        console.log(await (await import('./ascent.mjs')).ascent(p));
        await p.evaluate(() => { __G.test.done = false; });
      }
      if (level === 'gallo' && id === 'climb' && args.includes('--lookout')) {
        console.log(await (await import('./ascent.mjs')).lookout(p));
        await capture('sail');
      }
      if (level === 'lima' && id === 'noon' && args.includes('--knight')) {
        console.log(await (await import('./knight.mjs')).knight(p, capture));
      }
      if (level === 'cusco' && i === 4) await capture('haukaypata');
      if (films && level === 'vilcaconga' && id === 'trumpet') {
        await (await import('./rescue.mjs')).rescue(p, capture);
        continue;
      }
      if (films && level === 'cajamarca' && i === 6) await (await import('./heave.mjs')).heave(p, capture);
      if (shots && level === 'banos' && i === 3) {
        await p.evaluate(() => {
          __G.camera.position.set(29, 9.3, -101);
          __G.camera.lookAt(23, 7.4, -108);
          __G.camera.updateMatrixWorld();
        });
        await capture('spillways');
      }
      const take = takes[level]?.[id];
      if (!films || !take) continue;
      const [name, at, opts = {}] = take;
      await p.evaluate(async ([level, name, opts]) => {
        const m = await import('/js/cinema/' + level + '.js'), L = __G.L;
        if (name === 'eclipse') Object.assign(opts, { moon: L.state.moon, x: L.actor('ata').pos.x, z: L.actor('ata').pos.z });
        window.filmResult = null;
        m['play_' + name](L, { ...opts, force: true }).then(v => window.filmResult = v);
      }, [level, name, opts]);
      if (at && shots) { await p.evaluate(async t => __t.run(t, .05), at); await capture(name); }
      if (name === 'eclipse' && shots) {
        await p.evaluate(() => __t.run(11.5, .05));
        await capture('watchers');
        await p.evaluate(() => __t.run(7, .05));
        await capture('descent');
      }
      const status = await p.evaluate(async () => {
        for (let n = 0; n < 75 && !window.filmResult; n++) await __t.run(1, .05);
        return __G.lastError || window.filmResult;
      });
      if (status !== 'watched') fail(name, status); else console.log(name, status);
      if (name === 'eclipse') {
        const cleanup = await p.evaluate(async () => {
          const { play_eclipse } = await import('/js/cinema/rescate.js');
          const { skipScene } = await import('/js/game/cinema.js');
          const film = play_eclipse(__G.L, { force: true, moon: __G.L.state.moon });
          await __t.run(35, .05);
          if (!__G.scene.getObjectByName('Above Cajamarca')) return false;
          skipScene();
          await __t.run(1, .05);
          return await film === 'skipped' && !__G.scene.getObjectByName('Above Cajamarca') && __G.mode === 'play';
        });
        console.log('Clean exit from the heavens', cleanup);
        if (!cleanup) fail('Skip did not release the heavens');
        const visible = await p.evaluate(async () => {
          const { SCRIPT } = await import('/js/data/script/index.js');
          const lines = SCRIPT.rescate.eclipse, G = __G, before = G.mode;
          G.mode = 'cutscene'; G.test.auto = false;
          let done = false;
          G.L.say(...lines).then(() => { done = true; });
          const texts = [];
          for (const line of lines) {
            await __t.run(4, .05);
            const box = document.querySelector('.dlg.on .dlg-text');
            if (box?.textContent !== line[1]) break;
            texts.push(box.textContent);
            document.querySelector('.dlg-catch').dispatchEvent(new PointerEvent('pointerdown'));
          }
          await __t.run(.25, .05); // settle the LevelCtx guard before switching stages
          if (!done) throw Error('Dialogue did not release control');
          G.test.auto = true; G.mode = before;
          return [texts.length, lines.length, texts.some(t => t.includes('sixth seal'))];
        });
        console.log('Visible dialogue', visible);
        if (!visible[2] || visible[0] !== visible[1]) fail('Dialogue missing');
      }
    }
  }
} finally { await browser.close(); }
if (errors) process.exitCode = 1;
