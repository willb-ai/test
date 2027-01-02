// Level runner + LevelCtx ("L"), the API level scripts use. See docs/ENGINE.md.
import * as THREE from 'three';
import { G, emit, on, dist2, rng } from './ctx.js';
import { Actor, actorById } from './actor.js';
import { LEVELS } from '../levels/index.js';
import { MATERIALS, FILES } from './preload_list.js';
import { sweepTextures } from '../render/texpack.js';
import { preloadMaterials, keepMaterials, materialsIdle } from '../world/matlib.js';
export const CANCEL = Symbol('cancel');
class LevelCtx {
  constructor(def) { this.def = def; this.group = new THREE.Group(); this.group.name = 'level'; G.scene.add(this.group); this.dyn = new THREE.Group(); G.scene.add(this.dyn); this.waits = new Set(); this.subs = []; this.ticks = new Set(); this.zones = []; this.interacts = []; this.state = {}; this.rng = rng(7); this.cancelled = false; this.token = 0; this.cam = G.director; this.score = { start: 0, hits: 0, kills: 0, deaths: 0 }; }
  // ---- waiting (game time; rejects with CANCEL if the stage is torn down)
  _wait(check) { return new Promise((res, rej) => { const w = { check, res, rej }; this.waits.add(w); }); }
  wait(s) { if (G.test?.auto) s = Math.min(s, 0.25); let t = 0; return this._wait(dt => (t += dt) >= s); }
  until(fn) { return this._wait(() => fn()); }
  /** race any promise with cancellation: const r = await L.guard(G.ui.choice(...)) */
  guard(p) { const tk = this.token; let st = 0, v; p.then(x => { st = 1; v = x; }, e => { st = 2; v = e; }); return this._wait(() => st > 0).then(() => { if (tk !== this.token) throw CANCEL; if (st === 2) throw v; return v; }); }
  // ---- scene
  /** static set dressing; lives for the whole level */
  add(obj, x, y, z, ry) { if (x != null) obj.position.set(x, y ?? G.world.groundY(x, z), z); if (ry != null) obj.rotation.y = ry; this.group.add(obj); return obj; }
  /** dynamic object; removed when a stage is restarted */
  addDyn(obj, x, y, z, ry) { if (x != null) obj.position.set(x, y ?? G.world.groundY(x, z), z); if (ry != null) obj.rotation.y = ry; this.dyn.add(obj); return obj; }
  spawn(spec) { return new Actor(spec); }
  /** get-or-create a named actor: safe to call from every stage's enter() */
  ensure(id, spec) { const a = actorById(id); if (a && !a.dead) return a; if (a) a.remove(); return new Actor({ ...spec, id }); }
  actor(id) { return actorById(id); }
  remove(id) { actorById(id)?.remove(); }
  /** per-frame callback until stage restart/level end. Return false to stop. */
  tick(fn) { this.ticks.add(fn); return () => this.ticks.delete(fn); }
  on(ev, fn) { const off = on(ev, fn); this.subs.push(off); return off; }
  /** interactable: shows "[E] label" when near. fn may be async. returns handle with remove(). opts:{r, once, y, hold} */
  interact(target, label, fn, { r = 2.2, once = true } = {}) { const h = { target, label, fn, r, once, get p() { return target.pos || target.position || target; }, remove: () => { const i = this.interacts.indexOf(h); if (i >= 0) this.interacts.splice(i, 1); } }; this.interacts.push(h); return h; }
  /** resolves when the player uses it */
  useOnce(target, label, opts) { let used = false; this.interact(target, label, () => { used = true; }, { ...opts, once: true }); return this.until(() => used); }
  reach(x, z, r = 3) { return this.until(() => Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < r); }
  // ---- story
  objective(text, target = null, sub = '') { this.goal = target; G.ui.setObjective(text, sub); G.ui.marker(target); if (text && G.progress?.settings?.guide) G.audio.sfx('objective'); }
  // Each argument is already one [speaker, text, options] tuple or line object.
  // Flattening tuples here makes dialogue() discard the speaker AND the line.
  say(...lines) { return this.guard(G.ui.dialogue(lines)); }
  choice(c) { return this.guard(G.ui.choice(c)).then(id => { if (c.id) { G.progress.choices[c.id] = id; emit('choice', { id: c.id, pick: id }); } return id; }); }
  fade(black, dur = 0.8) { return this.guard(G.ui.fade(black, dur)); }
  toast(t, o) { G.ui.toast(t, o); }
  unlock(codexId) { G.progress.unlock(codexId); }
  /** Begin/end a cutscene: player input off, letterbox on */
  cutscene(on_) { G.mode = on_ ? 'cutscene' : 'play'; if (G.player) { G.player.vel.set(0, 0, 0); } if (on_) { G.input.clear(); G.ui.letterbox(true); } else this.cam.release(); }
  fail(reason, quote) { if (this.failed) return; this.failed = true; this.score.deaths++; emit('fail', reason); RUN.fail(reason, quote); }
  // called by runner
  update(dt) {
    for (const f of [...this.ticks]) { try { if (f(dt) === false) this.ticks.delete(f); } catch (e) { console.error('tick', e); this.ticks.delete(f); } }
    for (const w of [...this.waits]) { let d = false; try { d = w.check(dt); } catch (e) { this.waits.delete(w); w.rej(e); continue; } if (d) { this.waits.delete(w); w.res(); } }
    this.updateInteract();
  }
  updateInteract() {
    let best = null, bd = 1e9; if (G.mode === 'play' && G.player) for (const h of this.interacts) { const p = h.p, d = Math.hypot(p.x - G.player.pos.x, p.z - G.player.pos.z); if (d < h.r && Math.abs((p.y || 0) - G.player.pos.y) < 3 && d < bd) { bd = d; best = h; } }
    this.near = best; G.ui.prompt(best ? best.label : null); if (best && G.input.pressed('interact')) { G.input.consume('interact'); if (best.once) best.remove(); Promise.resolve(best.fn()).catch(e => { if (e !== CANCEL) console.error(e); }); }
  }
  teardownStage() { this.token++; for (const w of this.waits) w.rej(CANCEL); this.waits.clear(); this.ticks.clear(); this.interacts.length = 0; this.subs.forEach(f => f()); this.subs.length = 0; for (const a of [...G.actors]) a.remove(); G.player = null; disposeTree(this.dyn); this.dyn.clear(); G.crowd?.clear(); G.combat.reset(); G.party.reset(); G.fx?.reset?.(); this.cam.release(); G.ui.reset(); G.timeScale = 1; this.failed = false; }
}
export function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose(); if (c.isInstancedMesh || c.isBatchedMesh) c.dispose(); }); }
/** the GPU side of everything a level drew with: programs, and every texture that can come back from its source. Materials and textures live on in their modules' caches and are uploaded again when asked for. */
function disposeLook(...roots) {
  const mats = new Set(), props = G.renderer.properties; for (const r of roots) r.traverse(c => { for (const m of [].concat(c.material || [], c.customDepthMaterial || [])) mats.add(m); });
  const drop = t => { if (!t?.isTexture || t.userData.shared || t.isRenderTargetTexture || t.isDataArrayTexture) return; const d = t.source?.data; if (d && (d instanceof HTMLImageElement || (d instanceof HTMLCanvasElement && d.width > 4) || ArrayBuffer.isView(d.data))) t.dispose(); };
  for (const m of mats) { for (const k in m) if (m[k]?.isTexture) drop(m[k]); const u = props.get(m).uniforms; for (const k in u || {}) drop(u[k]?.value); m.dispose(); }
}
export const RUN = {
  index: -1, stage: 0, def: null, busy: false,
  async load(i, stage = 0) {
    if (RUN.busy) return;
    RUN.busy = true;
    const meta = LEVELS[i];
    let scans = 0, people = 0, land = 0, loading = true;
    const report = () => {
      if (loading) G.ui.loading(meta, .05 + .25 * scans + .3 * people + .2 * land);
    };
    try {
      if (!meta) throw new RangeError('Unknown chapter');
      // Direct links run before the game clock starts. The title has already faded out.
      if (!G.ui.faded) await G.ui.fade(true, G.test || !G.ready ? 0 : .6, true);
      RUN.unload();
      const wish = G.pipeline.wish;
      if (wish != null && G.progress.settings.quality == null && wish < G.quality) G.pipeline.setQuality(wish);
      G.pipeline.wish = null; RUN.index = i; G.mode = 'cutscene'; G.input.clear();
      report();
      const ids = MATERIALS[meta.id] || [];
      keepMaterials(ids);
      // Characters and textures don't need a completed terrain. Let all three start together.
      const prepareWorld = async () => {
        const def = (await meta.load()).default;
        RUN.def = G.level = def; def.meta = meta; G.sky.set(def.sky || {}); G.terrain = null;
        const L = G.L = new LevelCtx(def);
        await frame();
        if (def.terrain) {
          const { createTerrain } = await import('../world/terrain.js');
          G.terrain = createTerrain(def.terrain); L.group.add(G.terrain.group);
        }
        land = 1; report(); return L;
      };
      const prepared = await Promise.allSettled([
        prepareWorld(),
        preloadMaterials(ids, k => { scans = k; report(); }),
        import('../chars/human.js').then(m => m.preloadLevel(meta.id, k => { people = k; report(); }))
      ]);
      // Don't leave an in-flight terrain builder mutating a retry or the title after a failed fetch.
      const failed = prepared.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
      const L = prepared[0].value;
      await frame(); await RUN.def.build(L); G.ui.loading(meta, .9);
      await materialsIdle(); await frame(); sweepTextures(G.scene);
      if (!G.test) { G.ui.loading(meta, .95); await frame(); await G.pipeline.warm(); ahead(i); }
      G.ui.loading(meta, 1); G.ui.loading(null); L.score.start = G.time; emit('level-loaded', meta);
      const index = typeof stage === 'string' ? RUN.def.stages.findIndex(s => s.id === stage) : stage;
      RUN.startStage(RUN.def.stages[index] ? index : 0);
    } catch (error) {
      G.ui.loading(null);
      if (G.test) throw error;
      loadFailure(error, i, stage);
    } finally {
      loading = false; RUN.busy = false;
    }
  },
  async startStage(s) {
    const L = G.L, def = RUN.def; L.teardownStage(); await Promise.resolve(); const tk = L.token; let fresh = true; G.input.clear();
    try { for (RUN.stage = s; RUN.stage < def.stages.length; RUN.stage++) { const st = def.stages[RUN.stage]; G.progress.checkpoint(RUN.index, RUN.stage); emit('stage', st.id); await st.enter?.(L, { fresh }); if (fresh) sweepTextures(G.scene); if (!G.player) console.error('stage did not create a player', st.id); if (fresh) { G.player?.resetCamera?.(); G.ui.fade(false, 0.8); } fresh = false; if (G.mode === 'cutscene' && !G.director.active) G.mode = 'play'; await st.run(L); if (tk !== L.token) throw CANCEL;
      // An optional route can rejoin the story later without entering, saving
      // or briefly displaying the stages the player chose to pass by.
      const next = st.next?.(L);
      if (next != null) {
        const i = def.stages.findIndex(stage => stage.id === next);
        if (i <= RUN.stage) throw new Error('Invalid stage after ' + st.id + ': ' + next);
        RUN.stage = i - 1;
      }
    } }
    catch (e) { if (e === CANCEL || tk !== L.token) return; if (!G.test) loadFailure(e, RUN.index, RUN.stage);
      else { console.error('stage error', def.stages[RUN.stage]?.id, e); G.lastError = String(e.stack || e); }
      return; }
    RUN.complete();
  },
  async complete() {
    const L = G.L, meta = LEVELS[RUN.index]; G.progress.complete(RUN.index, L.score); emit('level-complete', meta); G.mode = 'menu'; G.input.unlockPointer(); if (RUN.def.chronicle) await G.ui.chronicle({ ...RUN.def.chronicle, score: L.score, time: G.time - L.score.start }); if (G.test?.single) { G.test.done = true; return; }
    if (RUN.index + 1 < LEVELS.length) RUN.load(RUN.index + 1); else { await G.ui.credits(); RUN.toTitle(); }
  },
  async fail(reason, quote) { G.timeScale = 0.35; setTimeout(() => { G.timeScale = 1; }, 900); G.mode = 'menu'; G.input.unlockPointer(); const r = await G.ui.gameOver({ reason, quote }); if (r === 'quit') return RUN.toTitle(); await G.ui.fade(true, G.test ? 0 : 0.5); RUN.startStage(RUN.stage); },
  unload() { const L = G.L; if (!L) return; L.teardownStage(); disposeLook(L.group, L.dyn); disposeTree(L.group); G.scene.remove(L.group, L.dyn); G.terrain?.dispose?.(); G.terrain = null; G.world.clear(); G.flora.clear(); G.L = null; G.level = null; },
  async toTitle() { if (!G.ui.faded) await G.ui.fade(true, G.test ? 0 : 0.6, true); RUN.unload(); G.mode = 'title'; await G.ui.title(); },
};
function loadFailure(error, i, stage) {
  console.error('chapter', error); G.lastError = String(error?.stack || error);
  G.mode = 'menu'; G.ui.fade(true, 0); RUN.unload();
  G.ui.loadFailed().then(choice => {
    if (choice === 0 && LEVELS[i]) return RUN.load(i, stage);
    return RUN.toTitle();
  });
}
const frame = () => G.test ? Promise.resolve() : new Promise(r => requestAnimationFrame(() => r()));
// ---- the next chapter comes down the line while this one is played: one file at a time, quietly, into the browser's own cache
let aheadOf = -1;
async function ahead(i) {
  // The portable build embeds every asset and has no separate modules to preload.
  if (import.meta.url.startsWith('file:')) return;
  if (aheadOf === i || navigator.connection?.saveData) return; aheadOf = i; const have = new Set(FILES[LEVELS[i].id] || []), next = (FILES[LEVELS[i + 1]?.id] || []).filter(f => !have.has(f)), base = new URL('../../', import.meta.url), pause = ms => new Promise(r => setTimeout(r, ms));
  await pause(15000); for (const f of next) { if (aheadOf !== i) return; while (RUN.busy || document.visibilityState !== 'visible') await pause(2000); const href = new URL(f, base).href;
    if (f.endsWith('.js')) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = href; l.fetchPriority = 'low'; document.head.append(l); await pause(60); } else { try { await (await fetch(href, { priority: 'low' })).blob(); } catch { return; } await pause(120); } }
}
