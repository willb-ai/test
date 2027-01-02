import * as THREE from 'three';
import { G, emit } from './core/ctx.js';
import { createInput } from './core/input.js';
import { createWorld } from './core/world.js';
import { createDirector } from './core/director.js';
import { RUN } from './core/level.js';
import { separate } from './core/actor.js';
import { MATERIALS } from './core/preload_list.js';
import { materialsIdle } from './world/matlib.js';
import { createPipeline } from './render/pipeline.js';
import { initialQuality } from './render/quality.js';
import { createSky } from './render/sky.js';
import { createFx } from './render/fx.js';
import { createFlora } from './world/flora.js';
import { createCrowd } from './chars/crowd.js';
import { createCombat } from './game/combat.js';
import { createParty } from './game/party.js';
import { createProgress } from './game/progress.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';
const q = new URLSearchParams(location.search), boot = document.getElementById('boot'), bar = document.getElementById('boot-bar');
if (q.has('test')) G.test = { auto: q.get('auto') !== '0', single: true };
const canvas = document.getElementById('view'); G.canvas = canvas; G.RUN = RUN; G.THREE = THREE;
async function start() {
  const step = (p, m) => { bar.style.width = p + '%'; if (m) document.getElementById('boot-msg').textContent = m; return G.test ? null : new Promise(r => setTimeout(r, 0)); };
  G.progress = createProgress();
  G.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); G.renderer.shadowMap.enabled = true; G.renderer.shadowMap.type = THREE.PCFSoftShadowMap; G.renderer.toneMapping = THREE.NoToneMapping;
  // Ask the context we actually draw into. A throwaway WebGL context can select another GPU.
  const gl = G.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  G.qualityOverride = /^[012]$/.test(q.get('q')) ? Number(q.get('q')) : null;
  const setting = G.qualityOverride ?? G.progress.settings.quality;
  G.quality = [0, 1, 2].includes(setting) ? setting : initialQuality(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', navigator, innerWidth);
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 4000); G.camera.position.set(0, 4, 10);
  G.input = createInput(canvas); G.world = createWorld(); G.director = createDirector(); await step(20, 'Mustering the company…');
  G.sky = createSky(); G.pipeline = createPipeline(); G.fx = createFx(); await step(45, 'Shoeing the horses…');
  G.flora = createFlora(); G.crowd = createCrowd(); G.combat = createCombat(); G.party = createParty(); await step(65, 'Hearing Mass…');
  // scanned materials and sculpted people, when those modules provide a preloader
  const first = q.has('level') || q.has('demo') ? [] : MATERIALS.title || []; // each level brings its own (core/level.js)
  const progress = [0, 0];
  const report = (i, k) => { progress[i] = k; bar.style.width = 66 + 10 * progress[0] + 12 * progress[1] + '%'; };
  const warn = e => console.warn('preload', e.message);
  await Promise.all([
    import('./world/matlib.js').then(m => m.preloadMaterials(first, k => report(0, k))).catch(warn),
    import('./chars/human.js').then(m => m.preloadHumans(undefined, k => report(1, k))).catch(warn)
  ]);
  G.audio = createAudio(); G.ui = createUI(document.getElementById('ui')); await step(90); resize(); addEventListener('resize', resize); await document.fonts?.ready; step(100); boot.classList.add('done'); setTimeout(() => { if (boot.classList.contains('done')) boot.remove(); }, 900);
  if (q.has('demo')) { const m = await import(`./${q.get('demo')}.js`); G.mode = 'play'; await m.demo(G, q); G.demoReady = true; }
  else if (q.has('level')) { const { LEVELS } = await import('./levels/index.js'); const i = LEVELS.findIndex(l => l.id === q.get('level')); await RUN.load(i, /^\d+$/.test(q.get('stage') || '0') ? +(q.get('stage') || 0) : q.get('stage')); }
  else { G.mode = 'title'; G.ui.title(); }
  G.ready = true; if (!G.test) requestAnimationFrame(loop);
}
function resize() { const w = innerWidth, h = innerHeight; G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); G.pipeline.resize(w, h); G.ui.resize?.(w, h); }
let last = 0;
function loop(t) { requestAnimationFrame(loop); const elapsed = last ? (t - last) / 1000 : 1 / 60, raw = Math.min(0.05, elapsed); last = t; tick(raw);
  // Keep UI time, input and sound running, but don't draw partial scenes under opaque plates.
  if (G.ui.coversWorld || (G.mode === 'title' && (!G.demoTick || G.ui.faded))) return;
  G.pipeline.render(raw, elapsed);
}
export function tick(raw) {
  G.rawDt = raw; G.input.update(); const stop = G.paused || G.combat.hitstop > 0; if (G.combat.hitstop > 0) G.combat.hitstop -= raw; const dt = stop ? 0 : raw * G.timeScale; G.dt = dt; G.time += dt;
  if (dt > 0) {
    G.L?.update(dt); G.combat.update(dt); G.party.update(dt); for (const a of [...G.actors]) if (!a.removed) a.update(dt); separate(dt); G.crowd.update(dt); G.demoTick?.(dt);
  }
  if (!G.director.active) G.player?.updateCamera?.(raw); G.director.update(raw);
  if (dt > 0) { G.sky.update(dt); G.terrain?.update?.(dt); G.flora.update(dt); G.fx.update(dt); }
  G.ui.update(raw); G.audio.update(raw);
}
// Headless harness: await __t.run(seconds) steps game time deterministically without rendering.
window.__G = G; window.__t = { tick, async run(s, step = 1 / 30) { await materialsIdle(); const n = Math.ceil(s / step); for (let i = 0; i < n; i++) { tick(step); for (let k = 0; k < 6; k++) await Promise.resolve(); } await materialsIdle(); }, async settle() { for (let i = 0; i < 50; i++) await new Promise(r => setTimeout(r, 0)); }, render() { G.pipeline.render(1 / 60); } };
start().catch(e => {
  console.error('BOOT', e); G.lastError = String(e.stack || e);
  boot.classList.remove('done'); document.body.append(boot);
  boot.querySelector('#boot-msg').textContent = 'The voyage failed. ' + e.message;
  const retry = document.createElement('button'); retry.textContent = 'Try again'; retry.onclick = () => location.reload();
  boot.querySelector('.boot-in').append(retry);
});
