#!/usr/bin/env node
// What to publish of game/. Run from anywhere:
//   node tools/ship.mjs [--out dir]          file list, count, size, batches (at most 250 files and 60 MB each); --out also copies the files and writes ship.json beside them (dir/ship.json, files in dir/game)
//   node tools/ship.mjs --lists 1            measure what every level loads and rewrite game/js/core/preload_list.js (run after levels change their materials or people)
//   node tools/ship.mjs --verify dir [--levels a,b] [--stages first]   load levels from the shipped copy with tools/perf.mjs; fails on any missing file or page error
// Code is found by following imports from index.html, so an unused module is left out and a missing one is an error. Assets: everything under assets/, fonts/, css/ except sources and notes (licences stay).
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].slice(2)] = process.argv[i + 1];
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '..', 'game'), ALL = 'gallo puna sierra banos cajamarca rescate vilcaconga cusco lima'.split(' '), MB = n => (n / 1048576).toFixed(1);
const DEMO = /(^|[/_])demo\.js$/, MAXN = 250, MAXB = 60 * 1048576;
function walk(d, o = []) { for (const e of fs.readdirSync(path.join(GAME, d), { withFileTypes: true })) { const f = path.posix.join(d, e.name); if (e.isDirectory()) walk(f, o); else o.push(f); } return o; }
export function collect() {
  const code = new Set(), bad = [], todo = ['js/main.js'], exists = f => fs.existsSync(path.join(GAME, f)) && fs.statSync(path.join(GAME, f)).isFile();
  while (todo.length) {
    const f = todo.pop(); if (code.has(f)) continue; code.add(f); const s = fs.readFileSync(path.join(GAME, f), 'utf8'), dir = path.posix.dirname(f), add = (r, must) => { let t = r === 'three' ? 'vendor/three.module.min.js' : r.startsWith('three/addons/') ? 'vendor/jsm/' + r.slice(13) : /^\.\.?\//.test(r) ? path.posix.join(dir, r) : null; if (!t || DEMO.test(t)) return; if (exists(t)) todo.push(t); else if (must) bad.push(`${f} imports ${r}`); };
    for (const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\1/g)) add(m[2], !/^\s*\/\//.test(s.slice(s.lastIndexOf('\n', m.index) + 1, m.index)) && /^(\.|three)/.test(m[2]) && /\.js$|^three$/.test(m[2]));
    for (const m of s.matchAll(/(['"`])(\.\.?\/[\w./-]+\.js)\1/g)) add(m[2], false); // import(name) with the name in a table
    for (const m of s.matchAll(/import\(`(\.\.?\/[\w./-]*)\$\{[^}]*\}\.js`\)/g)) { if (f === 'js/main.js') continue; /* ?demo= */ for (const x of fs.readdirSync(path.join(GAME, dir, m[1]))) if (/\.js$/.test(x)) add('./' + path.posix.join(m[1], x), false); }
  }
  const files = ['index.html', ...code, ...walk('css'), ...walk('fonts'), ...walk('assets'), ...walk('vendor').filter(f => /LICEN[CS]E/i.test(f))].filter(f => !/_src\.\w+$|\.(md|blend|psd|py|map)$/i.test(f) && !path.basename(f).startsWith('.'));
  const have = new Set(files), left = walk('.').filter(f => !have.has(f)); return { files: [...have].map(f => ({ f, n: fs.statSync(path.join(GAME, f)).size })), left, bad };
}
function batches(files) { const o = []; let b = null; for (const x of files) { if (x.n > MAXB) throw new Error('over the batch limit by itself: ' + x.f); if (!b || b.files.length >= MAXN || b.bytes + x.n > MAXB) o.push(b = { files: [], bytes: 0 }); b.files.push(x.f); b.bytes += x.n; } return o; }
const perf = (args, t) => spawnSync('node', [path.join(HERE, 'perf.mjs'), ...args], { encoding: 'utf8', timeout: t, maxBuffer: 1e8 });
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await run();
async function run() {
if (A.lists) { // one level at a time, each in its own browser
  const P = path.join(GAME, 'js/core/preload_list.js'), old = await import(P + '?' + Date.now()), M = { ...old.MATERIALS }, F = { ...old.FILES }, tmp = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'ship-')), 'l.json');
  const requested = A.levels ? A.levels.split(',') : ALL;
  for (const id of requested) {
    // Profile a cold level. Reading the previous list would keep obsolete downloads forever.
    const r = perf(['--levels', id, '--stages', 'first', '--preload', '0', '--pack', '0', '--top', '0', '--q', '2', '--size', '480x270', '--out', tmp], 580000);
    if (r.status !== 0 || !fs.existsSync(tmp)) {
      console.error(id, 'FAILED, keeping previous preload lists', (r.stderr || r.stdout || 'timeout').slice(-600));
      process.exit(1);
    }
    const d = JSON.parse(fs.readFileSync(tmp))[id]; fs.rmSync(tmp);
    M[id] = d.mats.sort();
    F[id] = [...new Set(d.netFinal.map(e => e[0].replace(/^\//, '')))].filter(f => f !== 'index.html').sort();
    console.log(id, M[id].length, 'scans', F[id].length, 'files');
  }
  const ids = ALL.filter(i => F[i]), common = ids.length > 1 ? F[ids[0]].filter(f => ids.every(i => F[i].includes(f))) : []; for (const i of ids) F[i] = F[i].filter(f => !common.includes(f)); // what all share is already here when a level starts
  fs.writeFileSync(P, `// Written by tools/ship.mjs --lists 1: what each level asks for. MATERIALS: scans of world/matlib.js. FILES: what it downloads beyond what every level shares, relative to index.html.\nexport const MATERIALS = ${JSON.stringify(M)};\nexport const FILES = ${JSON.stringify(F)};\n`); console.log('wrote', P);
} else if (A.verify) {
  let fail = 0; for (const id of A.levels ? A.levels.split(',') : ALL) { const r = perf(['--root', path.join(path.resolve(A.verify), 'game'), '--levels', id, '--stages', A.stages || 'first', '--top', '0', '--size', '480x270'], 580000), bad = /MISSING FILES.*|ERRORS.*|Target crashed/.exec(r.stdout + r.stderr), ok = r.status === 0 && !bad && /GPU/.test(r.stdout); if (!ok) fail++; console.log(id.padEnd(12), ok ? 'ok  ' : 'FAIL', ok ? /ready.*files/.exec(r.stdout)?.[0] || '' : bad?.[0] || (r.stderr || 'timeout').slice(0, 300)); } process.exit(fail ? 1 : 0);
} else {
  const { files, left, bad } = collect(), B = batches(files), tot = files.reduce((a, x) => a + x.n, 0); if (bad.length) { console.log('MISSING IMPORTS', bad); process.exit(2); }
  console.log(`${files.length} files, ${MB(tot)} MB, ${B.length} batches`); B.forEach((b, i) => console.log(`  batch ${i + 1}: ${b.files.length} files, ${MB(b.bytes)} MB`)); const g = {}; for (const x of files) { const k = x.f.split('/').slice(0, 2).join('/'); g[k] = (g[k] || 0) + x.n; } console.log('  ' + Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${MB(n)}`).join('  ')); console.log('left out', left.length, 'files,', MB(left.reduce((a, f) => a + fs.statSync(path.join(GAME, f)).size, 0)), 'MB:', left.join(' '));
  if (A.out) { const D = path.resolve(A.out), G2 = path.join(D, 'game'); if (fs.existsSync(G2)) { console.log('refusing to write over', G2); process.exit(3); } for (const x of files) { const t = path.join(G2, x.f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(GAME, x.f), t); } fs.writeFileSync(path.join(D, 'ship.json'), JSON.stringify({ count: files.length, bytes: tot, batches: B }, null, 1)); console.log('copied to', D); }
}
}
