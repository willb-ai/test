// Every cut scene by level, and the cutting room used by ?demo=game/cinema&level=ID&scene=NAME&t=SECONDS[&stage=ID][&prove=1]. See docs/api_cinema.md
import { G } from '../core/ctx.js';
import { SCENES, skipScene, playing } from '../game/cinema.js';
import { createPlayer } from '../game/player.js';
export const LEVEL_IDS = ['gallo', 'puna', 'sierra', 'banos', 'cajamarca', 'rescate', 'vilcaconga', 'cusco', 'lima'];
export const load = id => import(`./${id}.js`);
const toks = s => s.split(/(-?\d+(?:\.\d+)?|[",:{}[\]]+)/).filter(Boolean), differ = (a, b) => a !== b && !(Math.abs(+a - +b) < 0.13);
/** the world breathes (a horse shifts its weight): numbers within 12 cm count as the same */
const near = ref => { const A = toks(ref); return d => { const B = toks(d); return A.length === B.length && !A.some((v, i) => differ(v, B[i])); }; };
const diff = (a, b) => { const A = a.split('"'), B = b.split('"'), o = []; for (let i = 0; i < Math.max(A.length, B.length) && o.length < 6; i++) if (A[i] !== B[i] && !near(A[i] || '')(B[i] || '')) o.push((A[i] || '-').slice(0, 90) + ' => ' + (B[i] || '-').slice(0, 90)); return o.join(' ; '); };
const r = v => Math.round(v * 20) / 20;
/** everything that must be the same however the scene was left */
export function digest() {
  const L = G.L, A = G.actors.map(a => [a.id, r(a.pos.x), r(a.pos.y), r(a.pos.z), r(a.yaw), a.anim?.stance || '', a.root.visible, !!a.anchor, a.hp].join()).sort();
  return JSON.stringify({ mode: G.mode, ts: G.timeScale, cam: G.director.active, fov: r(G.camera.fov), A, crowd: G.crowd.total ?? 0, groups: G.crowd.groups?.length ?? G.crowd.groups?.size ?? 0, dyn: L.dyn.children.length, ticks: L.ticks.size, subs: L.subs.length, sky: [G.sky.state.time, G.sky.state.cloud, G.sky.state.grade, G.sky.state.weather].map(v => typeof v === 'number' ? r(v) : v), dof: !!G.pipeline.dof, box: document.getElementById('ui').classList.contains('boxed'), playing: playing(), end: L.state.cineEnd });
}
export async function demo(G_, q) {
  const { LEVELS } = await import('../levels/index.js'), id = q.get('level') || 'cajamarca', i = LEVELS.findIndex(l => l.id === id); await load(id); const S = SCENES[id] || {}, name = q.get('scene') || Object.keys(S)[0], play = S[name]; if (!play) { console.error('no such scene', id, name, Object.keys(S).join(' ')); return; }
  const def = (await LEVELS[i].load()).default, D = play.spec.demo || {}, sid = q.get('stage') ?? D.stage, real = sid && sid !== 'none' ? def.stages.find(s => s.id === sid) : null, auto = G.test ? G.test.auto : false; if (sid && sid !== 'none' && !real) console.warn('no stage', sid);
  const set = v => { if (G.test) G.test.auto = v; }, args = { ...D.args };
  def.stages = [{
    id: 'cinema',
    async enter(L, o) { set(true); if (real) await real.enter(L, o); else { if (def.sky) G.sky.set(def.sky); createPlayer({ cast: 'pizarro', x: 0, z: 0, ...D.player }); }  if (real && D.player && G.player) { const p = D.player; G.player.place(p.x, p.z, p.yaw || 0, p.y); } await D.prep?.(L, args); set(false); G.ui.fade(false, 0); },
    async run(L) {
      const C = G.cine; C.L = L; if (q.get('prove')) { await L.until(() => C.go); return L.until(() => false); }
      do { C.out = null; C.out = await play(L, args); C.T = G.time; if (!G.test) await L.wait(3); } while (!G.test); await L.until(() => false);
    },
  }];
  G.cine = { skip: skipScene, digest, play: a => play(G.L, { ...args, ...a }), len: play.spec.len, name, scenes: Object.keys(S), out: null,
    /** run it four ways and compare where it lands. t = the harness */
    async prove(t, who = name) { const play = S[who], args = { ...play.spec.demo?.args }, L = G.L, out = {}, len = play.spec.len, go = async (k, at) => { let res = null, err = null; play(L, { ...args }).then(v => { res = v; }, e => { err = String(e); }); const t0 = G.time; if (at != null) { await t.run(Math.max(0.05, at)); skipScene(); } while (!res && !err && G.time - t0 < len * 2 + 20) { await t.run(0.5); await new Promise(f => setTimeout(f, 0)); } await t.run(1); out[k] = { res: err || res, T: +(G.time - t0).toFixed(1), d: digest() }; };
      await go('start', 0); await go('middle', len * 0.5); await go('late', len * 0.95); await go('watched', null); set(true); await go('instant', null); set(false); const ref = out.start.d, eq = near(ref), same = Object.entries(out).map(([k, v]) => `${k}:${v.res}@${v.T}s ${eq(v.d) ? 'SAME' : 'DIFFERENT'}`); const bad = Object.entries(out).find(([, v]) => !eq(v.d)); return who + '  ' + same.join(' | ') + (bad ? '\n   ' + bad[0] + ': ' + diff(ref, bad[1].d) : ''); } };
  G.cine.proveAll = async t => { const o = []; for (const k of Object.keys(S)) o.push(await G.cine.prove(t, k)); return o.join('\n'); };
  await G.RUN.load(i, 0); const T = +(q.get('t') || 0); if (T && window.__t) await window.__t.run(T); void auto;
}
