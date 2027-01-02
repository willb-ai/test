// Staging helpers for cajamarca.js: stage scope, people, talk, holds, the camp on the slope, and a headless test driver.
import * as THREE from 'three';
import { G, clamp } from '../core/ctx.js';
import { Actor } from '../core/actor.js';
import { createPlayer } from '../game/player.js';
import { createHorse, createAnimal } from '../chars/animals.js';
import { SCRIPT } from '../data/script/index.js';
import { W, F, CAMP, put, interior, setBreach, lod } from './cajamarca_world.js';
export const S = SCRIPT.cajamarca, PI = Math.PI, auto = () => !!G.test?.auto;
const OFF = [];
/** run when the stage ends or restarts */
export const later = fn => (OFF.push(fn), fn);
/** every stage starts from the same state whether fresh or continued: only the player is carried over */
export function begin(L, fresh, { sky, x, z, yaw = 0, y, music, amb, keep = false, inside = 'night', breach = false }) {
  for (const f of OFF.splice(0)) try { f(); } catch (e) { /* already gone */ }
  if (!fresh) { for (const a of [...G.actors]) if (a !== G.player) a.remove(); G.crowd?.clear(); G.fx?.reset?.(); L.cam.release(); G.mode = 'play'; }
  if (G.mode === 'menu') G.mode = 'play';   // a retry comes back from the game-over page
  G.pipeline?.duotone?.(null); G.pipeline?.desat?.(0); G.timeScale = 1; G.ui.letterbox?.(false); G.ui.counter?.('caj', null); G.cajVia = []; document.body.classList.remove('caj-own');
  G.sky.set({ reset: true, ...sky }); G.combat.setRules({}); interior(inside); setBreach(breach); G.cajGuard = false;
  if (fresh || !G.player) createPlayer({ cast: 'pizarro', x, z, yaw });
  const p = G.player; if (fresh || !keep) p.place(x, z, yaw, y ?? G.world.groundY(x, z, 2.5)); p.freeze?.(false); p.anim?.setStance?.('relaxed'); p.coldness = 0; p.canClimb = false; p.setCameraMode?.('follow'); p.resetCamera?.(yaw);
  if (music !== undefined) G.audio.music(music, { fade: 2.5 }); if (amb !== undefined) G.audio.ambience(amb);
  tick(L, lod); tick(L, stay); return p;
}
/** a man at his post is not furniture on wheels: walked into, he gives a hand's breadth and comes back */
function stay(dt) { for (const a of G.actors) { if (a === G.player || a._go || a._follow || a.anchor || a.brain || a.control || a.dead) { a.cajHome = null; continue; } const h = a.cajHome ||= { x: a.pos.x, z: a.pos.z }, dx = h.x - a.pos.x, dz = h.z - a.pos.z; if (dx * dx + dz * dz > 2) { h.x = a.pos.x; h.z = a.pos.z; continue; } const k = 1 - Math.exp(-9 * dt); a.pos.x += dx * k; a.pos.z += dz * k; } }
export const tick = (L, fn) => later(L.tick(fn));
export const inter = (L, t, label, fn, o) => { const h = L.interact(t, label, fn, o); later(h.remove); return h; };
export const onEv = (L, ev, fn) => later(L.on(ev, fn));
/** a prop for this stage only, with its colliders */
export function dyn(L, o, x, z, ry = 0, y = F) { put({ add: (ob, X, Y, Z, RY) => L.addDyn(ob, X, Y, Z, RY) }, o, x, z, ry, y); later(() => { for (const c of o.userData.placed || []) G.world.remove(c); o.parent?.remove(o); }); return o; }
export const light = (pos, o) => { const l = G.fx?.light?.(pos, o); if (l) later(() => l.remove?.()); return l; };
export const fire = (pos, o) => { const l = G.fx?.fire?.(pos, o); if (l) later(() => l.remove?.(true)); return l; };
/** somebody on a floor we know (never on the thatch) */
export function npc(L, id, cast, x, z, yaw = 0, o = {}) { const a = L.ensure(id, { cast, x, z, yaw, y: o.y ?? G.world.groundY(x, z, 1.6), ...o }); if (o.stance) a.anim?.setStance?.(o.stance); if (o.hold) a.human?.equip?.('R', o.hold); return a; }
export function beast(L, id, vis, x, z, yaw = 0, o = {}) { const a = L.ensure(id, { visual: vis, x, z, yaw, y: o.y ?? G.world.groundY(x, z, 1.6), faction: 'neutral', name: o.name || '', radius: o.radius || 0.5 }); a.nonCombat = true; return a; }
export const horse = (L, id, x, z, yaw, coat) => beast(L, id, createHorse({ coat, tack: true }), x, z, yaw, { radius: 0.7 });
export const animal = (L, id, kind, x, z, yaw) => beast(L, id, createAnimal(kind), x, z, yaw, { radius: 0.3 });
// ---------------------------------------------------------------- talk
const OWN = new Set(['atahualpa', 'inca_noble', 'Crowd']);
if (typeof document !== 'undefined' && !document.getElementById('caj-css')) { const s = document.createElement('style'); s.id = 'caj-css'; s.textContent = '.caj-own .dlg-text,.caj-own .dlg-text span{font-style:italic;color:#f3d48a}'; document.head.append(s); }
/** a leaf for the codex; never over a picture: it waits until he has the reins again */
export const unlock = (L, id) => { L.until(() => G.mode === 'play').then(() => L.unlock(id)).catch(() => { }); };
/** lines: [[who,text,{mood}]...]. own: Andean speakers get the second subtitle colour (the player understands; Pizarro does not) */
export async function say(L, lines, { walk, own = false } = {}) {
  if (!lines?.length) return; const o = walk == null ? undefined : { walk };
  if (!own) return L.guard(G.ui.dialogue(lines, o));
  try { for (const l of lines) { document.body.classList.toggle('caj-own', OWN.has(l[0])); await L.guard(G.ui.dialogue([l], o)); } } finally { document.body.classList.remove('caj-own'); }
}
/** a staged exchange: letterbox, camera by the caller, control back afterwards */
export async function scene(L, fn) { L.cutscene(true); try { await fn(); } finally { L.cutscene(false); G.ui.letterbox?.(false); } }
export const shot = (L, o) => { L.cam.shot({ dur: 6, ...o }); };
/** objective, plus the way there for the test driver */
export function hallOf(q) { for (const t of ['N', 'S', 'P', 'V']) { const ds = W.A[t + '.door']; if (!ds) continue; let b = null, bd = 1e9; for (const d of ds) { const dd = Math.hypot(q.x - d.x, q.z - d.z); if (dd < bd) { bd = dd; b = d; } } const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw), dep = (q.x - b.x) * nx + (q.z - b.z) * nz; if (dep < -1.2 && dep > -21 && Math.abs((q.x - b.x) * nz - (q.z - b.z) * nx) < 11) return { tag: t, d: b, nx, nz }; } return null; }
export function goal(L, text, target = null, via = [], sub = '') {
  L.objective(text, target, sub); const p = G.player, tp = target && (target.pos || target.position || target), h = p && hallOf(p.pos), ht = tp && hallOf(tp), thru = (q, s) => [[q.d.x - q.nx * 3 * s, q.d.z - q.nz * 3 * s], [q.d.x + q.nx * 3 * s, q.d.z + q.nz * 3 * s]];
  if (h?.tag !== ht?.tag) via = [...(h ? thru(h, 1) : []), ...via, ...(ht ? thru(ht, -1) : [])];
  G.cajVia = via.map(v => Array.isArray(v) ? { x: v[0], z: v[1] } : v);
}
export const bark = (who, text, dur = 3.2) => { if (!G.ui.busy) G.ui.bark(who, text, dur); };
/** stay and hold {interact}: resolves when held long enough */
export function hold(L, target, label, secs, { r = 2.4, onPull, canPull } = {}) {
  let t = 0, done = false; if (auto()) secs = Math.min(secs, 0.3);
  const h = inter(L, target, label, () => { }, { r, once: false });
  if (onPull) h.holdProgress = 0;
  tick(L, dt => {
    const held = L.near === h && G.input.down('interact');
    const pulling = held && (!canPull || canPull());
    t = Math.max(0, t + (pulling ? dt : -dt * 0.6));
    const u = clamp(t / secs);
    if (onPull) {
      h.holdProgress = u;
      onPull(u, held);
    } else G.ui.counter?.('caj', t > 0.05 && u < 1 ? { label, value: Math.round(u * 100), max: 100, bar: true } : null);
    if (u >= 1) { done = true; h.remove(); return false; }
  });
  return L.until(() => done);
}
export const vista = (o) => G.player?.setCameraMode?.('vista', o);
export const follow = () => G.player?.setCameraMode?.('follow');
// ---------------------------------------------------------------- the army on the slope: tents by day, a sky of fires by night
export function camp(L, { lit = true, tents = true } = {}) {
  const q = [0.45, 1, 1.4][G.quality] ?? 1, area = { x0: CAMP.x0, z0: CAMP.z0, x1: CAMP.x1, z1: CAMP.z1 }, o = {};
  try { if (tents) o.tents = G.crowd.add({ kind: 'tent_row', count: Math.round(950 * q), area, seed: 4, jitter: 0.5 }); } catch (e) { console.warn('camp tents', e.message); }
  try { o.fires = G.crowd.fires({ area: { ...area, x0: CAMP.x0 - 30 }, count: Math.round(800 * q), lit, size: 1.5, glow: true, seed: 6 }); } catch (e) { console.warn('camp fires', e.message); }
  return o;
}
/** Spaniards massed in a hall (instanced). pts: [{x,z,yaw}] */
export const men = (pts, anim = 'idle', o = {}) => { try { return G.crowd.add({ kind: 'spaniard', positions: pts, anim, ground: () => F, ...o }); } catch (e) { console.warn('men', e.message); return null; } };
export const grid = (x0, z0, x1, z1, nx, nz, yaw, R = Math.random, jit = 0.25) => { const out = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ x: x0 + (x1 - x0) * (nx > 1 ? i / (nx - 1) : 0.5) + (R() - 0.5) * jit, z: z0 + (z1 - z0) * (nz > 1 ? j / (nz - 1) : 0.5) + (R() - 0.5) * jit, yaw: typeof yaw === 'function' ? yaw(i, j) : yaw }); return out; };
// ---------------------------------------------------------------- headless driver: walks the real player to the objective and uses what it finds
export function installBot() {
  if (!G.test || G.test.caj) return; const f = new THREE.Vector3();
  G.test.caj = async (t, secs = 40, untilStage = 99) => {
    let T = 0; const I = G.input;
    while (T < secs && !G.test.done && G.RUN.stage < untilStage && !G.lastError) {
      const L = G.L, p = G.player; let tg = null;
      if (p && L && G.mode === 'play') { const via = G.cajVia || []; while (via.length && Math.hypot(via[0].x - p.pos.x, via[0].z - p.pos.z) < 2.2) via.shift(); const g = via[0] || L.goal; tg = g ? (g.pos || g.position || g) : null; }
      if (tg) { const dx = tg.x - p.pos.x, dz = tg.z - p.pos.z, d = Math.hypot(dx, dz) || 1; G.camera.getWorldDirection(f); const l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l; const k = d < 0.5 ? 0 : 1; I.setAxis(k * ((dx / d) * -fz + (dz / d) * fx), k * ((dx / d) * fx + (dz / d) * fz)); I.setVirtual('sprint', d > 8); } else I.setAxis(0, 0);
      I.setVirtual('interact', !!L?.near && ((T * 10) | 0) % 6 !== 5); I.setVirtual('block', !!G.cajGuard && ((T * 10) | 0) % 8 < 3);
      await t.run(0.1); T += 0.1;
    }
    I.setAxis(0, 0); I.setVirtual('interact', false); I.setVirtual('sprint', false); I.setVirtual('block', false); const p = G.player;
    return { stage: G.RUN.stage, id: G.level?.stages[G.RUN.stage]?.id, done: !!G.test.done, T: +T.toFixed(1), at: p && [p.pos.x | 0, +p.pos.y.toFixed(1), p.pos.z | 0], goal: G.L?.goal && (G.L.goal.id || [G.L.goal.x | 0, G.L.goal.z | 0]), via: (G.cajVia || []).length, mode: G.mode, near: G.L?.near?.label };
  };
}
