#!/usr/bin/env node
// Headless harness. Examples (run from repo root):
//  node tools/shot.mjs --level gallo --stage 0 --run 2 --out /tmp/x.png
//  node tools/shot.mjs --demo chars/human --cam "0,1.6,3,0,1.1,0" --out a.png --cam "2,1.5,0,0,1.2,0" --out b.png
//  node tools/shot.mjs --level puna --eval "G.player.place(3,4,0)" --run 1 --out c.png --eval "return G.actors.length"
// Flags are executed in order: --run s | --cam "x,y,z,tx,ty,tz[,fov]" | --cam off | --eval js (async body; G,t in scope; return prints) | --press action[:seconds] | --out file | --wait ms(real)
// Global: --size 1280x720 (default 960x540) --q 0|1|2 (default 1) --scale 1 --auto 0 (keep dialogue/choices waiting, for UI shots) --page "query" --budget ms
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game'), A = process.argv.slice(2), glob = {}, steps = [];
for (let i = 0; i < A.length; i += 2) { const k = A[i].slice(2), v = A[i + 1]; ['size', 'q', 'scale', 'auto', 'page', 'level', 'stage', 'demo', 'budget'].includes(k) ? glob[k] = v : steps.push([k, v]); }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } }); });
await new Promise(r => srv.listen(0, r)); const [w, h] = (glob.size || '960x540').split('x').map(Number);
const executablePath = process.env.CHROMIUM_PATH || (!fs.existsSync(chromium.executablePath()) && fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const b = await chromium.launch({ executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +(glob.scale || 1) }); p.setDefaultTimeout(+(glob.budget || 240000)); let bad = 0; const seen = new Map();
p.on('console', m => { if (['error', 'warning'].includes(m.type())) { const s = m.text().slice(0, 900); if (/GPU stall|swiftshader/i.test(s)) return; const n = (seen.get(s) || 0) + 1; seen.set(s, n); if (n < 3) console.log('[' + m.type() + ']', s); if (m.type() === 'error') bad++; } else if (m.type() === 'log') console.log('[log]', m.text().slice(0, 500)); }); p.on('pageerror', e => { bad++; console.log('[pageerror]', e.stack || e.message); });
const qs = new URLSearchParams(glob.page || ''); qs.set('test', 1); qs.set('q', glob.q || 1); for (const k of ['level', 'stage', 'demo', 'auto']) if (glob[k] != null) qs.set(k, glob[k]);
await p.goto(`http://localhost:${srv.address().port}/index.html?${qs}`); await p.waitForFunction('(window.__G&&(__G.ready||__G.lastError))||/failed/.test(document.getElementById("boot-msg")?.textContent||"")'); const le = await p.evaluate('__G.lastError'); if (le) console.log('[lastError]', le);
let cam = null, nr = 0; const applyCam = `if(window.__cam){const c=window.__cam;__G.camera.position.set(c[0],c[1],c[2]);__G.camera.up.set(0,1,0);__G.camera.lookAt(c[3],c[4],c[5]);__G.camera.fov=c[6]||50;__G.camera.updateProjectionMatrix();}`;
for (const [k, v] of steps) try {
  if (k === 'run') await p.evaluate(s => __t.run(s), +v); else if (k === 'wait') await p.waitForTimeout(+v);
  else if (k === 'cam') await p.evaluate(c => { window.__cam = c === 'off' ? null : c.split(',').map(Number); }, v);
  else if (k === 'eval') { const r = await p.evaluate(async s => { const r = await (new (Object.getPrototypeOf(async function () { }).constructor)('G', 't', s))(__G, __t); return typeof r === 'object' ? JSON.stringify(r) : r; }, v); if (r !== undefined) console.log('=>', r); }
  else if (k === 'press') { const [a, s] = v.split(':'); await p.evaluate(async ([a, s]) => { __G.input.setVirtual(a, true); await __t.run(s); __G.input.setVirtual(a, false); await __t.run(0.04); }, [a, +(s || 0.07)]); }
  else if (k === 'out') { await p.evaluate(`(async()=>{${applyCam} __t.render(); await new Promise(r=>setTimeout(r,60)); ${applyCam} __t.render();})()`); fs.mkdirSync(path.dirname(path.resolve(v)), { recursive: true }); await p.screenshot({ path: v }); const i = await p.evaluate('({calls:__G.renderer.info.render.calls,tris:__G.renderer.info.render.triangles,mode:__G.mode,stage:__G.RUN.stage,done:!!__G.test.done})'); console.log('saved', v, JSON.stringify(i)); }
  else console.log('unknown step', k);
  const e = await p.evaluate('const e=__G.lastError;__G.lastError=null;e'); if (e) { bad++; console.log('[lastError]', e); }
} catch (e) { bad++; console.log('[step failed]', k, v, String(e.message).slice(0, 600)); }
console.log(bad ? `ERRORS: ${bad}` : 'OK'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
