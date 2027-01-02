// LIMA staging kit: stage wrapper, the light that follows you indoors, small verbs, the two strokes, the board. Owner: level lima.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, clamp, lerp, damp, smooth } from '../core/ctx.js';
import { createPlayer } from '../game/player.js';
import { disposeTree } from '../core/level.js';
import { SCRIPT, INTERLUDES, reply, echo } from '../data/script/index.js';
import { mat } from '../render/materials.js';
import { noise2 } from '../core/noise.js';
import { inside, W, LINE, F1, F2 } from './lima_world.js';
import { createBoard, fromFEN, GAMES } from './rescate_chess.js';
import { play_house } from '../cinema/lima.js';

/** the script's 'closed' is a guarded face; the face rig's 'closed' is two shut eyes. Words untouched */
const guarded = o => Array.isArray(o) ? o.map(guarded) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'mood' && v === 'closed' ? 'neutral' : guarded(v)])) : o;
export const S = guarded(SCRIPT.lima), PI = Math.PI, V3 = THREE.Vector3;
export const st = () => G.L.state;
export const pickOf = id => G.progress?.choices?.[id];
// ---------------------------------------------------------------- light. Outdoors the sky does everything. Indoors the blue is taken away and what is left comes off lime and floor.
/** azimuths are the real ones for June at twelve degrees south: the sun goes round by the north, and the house turns its back to it */
export const SKY = {
  thursday: { time: 15.6, sunAz: 222, sunEl: 38, cloud: .35 },
  dark: { time: 5.4, sunAz: 113, sunEl: -5, cloud: .3, ambI: 1.5, moon: 0, stars: .7, zenith: '#16324a', mid: '#3d6f84', horizon: '#c98a62', glow: '#e8a070', ambSky: '#5f8fb4', ambGround: '#5a5a66', aerial: '#6a8a98' },
  first: { time: 6.4, sunAz: 110, sunEl: 7, cloud: .3, sunI: 1.25, ambI: .9, zenith: '#2f6f90', mid: '#9ab8b4', horizon: '#ffd9a8', glow: '#ffc888', sunColor: '#ffc890', stars: 0, aerial: '#d8c4ae' },
  garden: { time: 8.6, sunAz: 138, sunEl: 43, cloud: .4, sunI: 1.15 },
  mass: { time: 10, sunAz: 120, sunEl: 40, cloud: .5 },
  noon: { time: 12.1, sunAz: 179, sunEl: 31, cloud: .5, sunI: 1.2 },
};
const IN = { ambSky: new THREE.Color('#dfe6ec'), ambGround: new THREE.Color('#e2d6c2') }, OUT = { ambSky: new THREE.Color('#98bcd4'), ambGround: new THREE.Color('#d8c0a0') }, c1 = new THREE.Color(), c2 = new THREE.Color();
let env = null;
export function setSky(name, o = {}) {
  const b = { ...SKY[name], ...o }; G.sky.set({ reset: true, preset: 'lima', ...b }); const a = new THREE.Color(b.ambSky || OUT.ambSky), g = new THREE.Color(b.ambGround || OUT.ambGround); env = { k: -1, deep: b.deep ?? .5, a, g, ex: b.exposure ?? 1, off: null };
  const roof = () => { const c = G.camera.position; return inside(c.x, c.y, c.z) ? 1 : 0; }, put = k => { env.k = k; G.sky.set({ indoor: k * env.deep, sunIn: 1, exposure: lerp(env.ex, env.ex * 1.12, k), ambSky: '#' + c1.copy(a).lerp(IN.ambSky, k).getHexString(), ambGround: '#' + c2.copy(g).lerp(IN.ambGround, k).getHexString() }); };
  lean(); let k = -1; const e = env; tick(dt => { if (env !== e) return false; const w = roof(); if (k < 0) k = w; else k = damp(k, w, 2.6, dt); if (Math.abs(k - e.k) > .015) put(k); });
}
export const deepen = v => { if (env) { env.deep = v ?? env.deep; env.k = -9; } };

/** the two nearest faces get everything; the rest of the room is drawn as the eye has it */
function lean() {
  let t = 0; const A = [], dir = new V3(), behind = a => (a.pos.x - G.camera.position.x) * dir.x + (a.pos.y + 1 - G.camera.position.y) * dir.y + (a.pos.z - G.camera.position.z) * dir.z < -.1; tick(dt => {
    if ((t -= dt) > 0) return; t = .25; A.length = 0; G.camera.getWorldDirection(dir); const c = G.camera, f = Math.tan(c.fov * PI / 360) / .52; for (const a of G.actors) if (a !== G.player && a.human && !String(a.id).startsWith('cine:')) { a._d = a.pos.distanceTo(c.position) * f; A.push(a); }
    A.sort((p, q) => p._d - q._d); const play = G.mode === 'play' && !G.director.active; A.forEach((a, i) => { const was = a.human.forceLod; a.human.forceLod = !a._still && !(!play && behind(a)) && ((i < 2 && a._d < 2.8 && !play) || a._d < 2.2) ? null : a._d < 12 ? 1 : 2; if (a._still && was !== a.human.forceLod) a.human.update(0); }); const h = G.player?.human; if (h) h.forceLod = (play && G.player.canLock) || (!play && behind(G.player)) ? 1 : null;
  });
}
// ---------------------------------------------------------------- stage wrapper
let FX = [], OFF = [];
export const keep = h => { if (h) FX.push(h); return h; };
export const tick = fn => { const off = G.L.tick(fn); OFF.push(off); return off; };
function wipe(L) {
  for (const a of [...G.actors]) if (a !== G.player) a.remove(); disposeTree(L.dyn); L.dyn.clear(); G.crowd?.clear(); G.combat.reset(); for (const f of FX) { try { (f.remove || f.stop || f.dispose)?.call(f, true); } catch (e) { } } FX = []; for (const o of OFF) o(); OFF = []; L.interacts.length = 0; noGoal(); G.director.release(); white(0, 0);
}
export const DRESS = {   // what he has on
  shirt: { outfit: [['sayo', { c: '#efe8da', len: .62 }], ['shirt', { c: '#f4efe4' }]], hat: null },
  bare: { outfit: [['shirt', { c: '#f4efe4' }], ['sayo', { c: '#1b1920', len: .74, waist: 'high' }], ['hose', { c: '#1b1920' }], ['belt', { c: '#2c1b12', high: 1 }], ['towel', { c: '#f3eee2' }]], hat: null },
  house: { hat: null },
  armed: { outfit: [['doublet', { c: '#1b1920', c2: '#121016', sleeves: 'fitted', skirt: .18 }], ['plate', { tassets: 0, pauldrons: 0, trim: 0, c: '#8a8f98' }], ['breeches', { c: '#1b1920' }], ['hose', { c: '#1b1920' }], ['shoes', { c: '#f4efe4' }], ['belt', { c: '#2c1b12', buckle: 1, scabbard: 1 }]], hat: null },
};
export function hero(at, dress, armed) {
  const [x, y, z, yaw] = at, p = createPlayer({ cast: 'pizarro_1541', x, z, yaw, y, human: { noHero: true, ...(DRESS[dress] || {}) }, ...(armed ? {} : { weapon: '', offhand: '' }) });
  p.canClimb = false; p.canLock = !!armed; p.canAim = false; p.autoSheathe = !armed; if (!armed) { p.canSprint = false; p.speedCap = 3.1; } return p;
}
/** o: {at:[x,y,z,yaw], dress, armed, sky, skyO, music, amb, intro, date, fadeIn, out:'fade'|'cut', setup(L), run(L)} */
export function stage(id, o) {
  return {
    id,
    async enter(L, { fresh }) {
      bare(false); if (fresh) { FX = []; OFF = []; env = null; white(0, 0); } else wipe(L);
      const p = hero(o.at, o.dress, o.armed); setSky(o.sky, o.skyO); if (o.music !== undefined) G.audio.music(o.music, { fade: 3 }); G.audio.ambience(o.amb || 'court'); W.doors.salaL?.set(1); W.doors.salaR?.set(1);
      await o.setup?.(L); p.resetCamera(o.look ?? o.at[3], .12);
    },
    async run(L) {
      if (o.intro && !st().intro) { st().intro = true; G.mode = 'cutscene'; G.ui.fade(true, 0); await L.guard(G.ui.interlude(INTERLUDES.lima)); await L.guard(G.ui.chapter(G.level.meta)); G.mode = 'play'; G.director.release(); await play_house(L, { land: { x: o.at[0], y: o.at[1], z: o.at[2], yaw: o.at[3] }, hide: G.actors.filter(a => a !== G.player) }); deepen(); }
      if (o.fadeIn !== 0) G.ui.fade(false, o.fadeIn ?? 1.6); if (o.date) caption(o.date); await o.run(L); noGoal(); if (o.out !== 'cut') await L.fade(true, 1.4);
    },
  };
}
// ---------------------------------------------------------------- small verbs
export const noGoal = () => { if (G.L) G.L.goal = null; G.ui.setObjective('', ''); G.ui.marker(null); };
export const caption = t => G.ui.toast(t, { dur: 6.5, kind: 'date' });
export const N = (L, id, cast, at, o = {}) => L.ensure(id, { cast, x: at[0], y: at[1], z: at[2], yaw: at[3] || 0, ...o });
export const face = (a, ...b) => b.forEach(q => q.face(a));
export const anim = (a, clip, o) => { try { return a.play?.(clip, o); } catch (e) { return null; } };
export const sfx = (id, o) => G.audio.sfx(id, o);
export const near = (a, b, r) => Math.hypot(a.pos.x - (b.pos || b).x, a.pos.z - (b.pos || b).z) < r;
/** objective + the player's own act */
export async function use(L, text, target, label, r = 2.3) { L.objective(text, target); await L.useOnce(target, label, { r }); noGoal(); }
export async function go(L, text, a, r = 2.2) { L.objective(text, { x: a.x, y: a.y + 1, z: a.z }); await L.until(() => Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z) < r && Math.abs(G.player.pos.y - a.y) < 1.6); noGoal(); }
export function optional(L, target, label, fn, r = 2.2) { return L.interact(target, label, async () => { if (G.L.state.busy) return; await fn(); }, { r, once: true }); }
export async function scene(L, shot, fn) { L.cutscene(true); try { shot?.(); await fn(); } finally { L.cutscene(false); } }
export const shot = (from, look, fov = 40, o = {}) => G.director.shot({ from, look, fov, dur: 9, ...o });
export const two = (a, b, o) => G.director.twoShot(a, b, { dur: 14, dist: 3.2, ...o });
export const close = (a, o) => G.director.closeup(a, { dur: 12, dist: 1.6, push: .2, ...o });
export const walk = (L, a, x, z, o = {}) => L.guard(Promise.race([a.moveTo(x, z, { speed: 1.5, ...o }), L.wait(o.max || 14)]));
export const path = async (L, a, pts, o = {}) => { for (const [x, z] of pts) { if (a.removed || a.dead) return; await walk(L, a, x, z, { stop: .5, ...o }); } };
export const bark = (who, t, d = 4) => G.ui.bark(who, t, d);
export const bg = fn => { Promise.resolve().then(fn).catch(() => { }); };
export const echoes = (k, cid) => { const p = pickOf(cid) || { resc_nail: 'pretend', gallo_verse: 'silence', cusco_maize: 'leave' }[cid]; return S[`echo__${cid}__${p}`] || []; };
/** a plane of white over everything, k 0..1 */
let wEl = null;
export function white(k, dur = .5) { if (typeof document === 'undefined') return; if (!wEl) { if (!k) return; wEl = document.createElement('div'); wEl.style.cssText = 'position:fixed;inset:0;background:#f6f1e6;pointer-events:none;opacity:0;z-index:5'; (document.getElementById('ui')?.parentNode || document.body).insertBefore(wEl, document.getElementById('ui')); } wEl.style.transition = `opacity ${dur}s ease`; void wEl.offsetWidth; wEl.style.opacity = k; }
/** nothing on the glass but the picture */
export function bare(on) { if (typeof document === 'undefined') return; if (!document.getElementById('lima-css')) { const e = document.createElement('style'); e.id = 'lima-css'; e.textContent = 'body.lima-bare .hud .compass,body.lima-bare .hud .vitals,body.lima-bare .hud .life,body.lima-bare .hud .side,body.lima-bare .hud .topstack{opacity:0!important;transition:opacity .6s}'; document.head.append(e); } document.body.classList.toggle('lima-bare', !!on); }
/** stand like something painted */
export const still = a => { a.update = () => { }; a.frozen = true; a._still = true; };
/** what the white court and the lit floor give back into the rooms at noon */
export const bounce = (a = 1, b = 1) => { if (a) keep(G.fx.light(new V3(0, F1 + 2.4, -5.2), { color: '#fff0dc', intensity: 15 * a, range: 15 })); if (b) keep(G.fx.light(new V3(0, F2 + 1.1, -22.8), { color: '#ffdfae', intensity: 20 * b, range: 13 })); };
/** attach a small mesh to a bone */
export function hang(a, bone, obj, x, y, z) { const b = a.human.bones?.[bone] || a.root; obj.position.set(x, y, z); b.add(obj); return obj; }
export const merge = (g, name = 'merged') => {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), out = new THREE.Group(); out.name = name;
  g.traverse(m => { if (!m.isMesh || !m.visible || m.material.transparent) return; let q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); const key = m.material.uuid + Object.keys(q.attributes).sort().join(); if (!by.has(key)) by.set(key, [m.material, []]); by.get(key)[1].push(q); });
  for (const [m, l] of by.values()) { const q = mergeGeometries(l, false); if (!q) continue; const e = new THREE.Mesh(q, m); e.castShadow = false; e.receiveShadow = true; out.add(e); } return out;
};
/** the third game, as it was left: eight years of dust on it. king: the white king is on the board */
export async function chess(L, x, y, z, { king = true } = {}) {
  const b = await createBoard(L, { x, y, z, yaw: PI / 2, s: .075 }); b.set?.(fromFEN(GAMES.third.fen)); const g = b.group; let K = null; g.traverse(o => { if (o.userData.p === 'K') K = o; }); if (K) K.removeFromParent(); const m = merge(g, 'board'); m.position.copy(g.position); m.rotation.copy(g.rotation); g.removeFromParent(); L.addDyn(m); if (K) { K.visible = king; m.add(K); } return { group: m, king: K };
}
// ---------------------------------------------------------------- the two strokes
/** a scored line on a lime floor from a to b ({x,z}), w wide. kind 'steel' = a bright cut with a burr of lime; 'finger' = a soft track wiped in white dust. set(0..1) */
export function stroke(L, a, b, y, { w = .05, kind = 'steel' } = {}) {
  const n = 64, P = [], Cc = [], I = [], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len, fin = kind === 'finger', SEC = fin ? [[-1.5, 1.5], [-.95, 1.9], [-.55, .34], [.5, .3], [.95, 1.75], [1.5, 1.45]] : [[-1.7, 1.3], [-.7, 2.1], [-.3, .1], [.3, .08], [.75, 2.2], [1.8, 1.3]];
  for (let i = 0; i <= n; i++) { const t = i / n, e = Math.min(1, t * 14, (1 - t) * 14 + .25), q = .022 * noise2(t * 5, fin ? 8 : 3), ww = w * (.6 + .4 * e) * (1 + .3 * noise2(t * 16, 5)); for (const [s, v] of SEC) { const j = s * ww * (1 + .22 * noise2(t * 40, s * 3)) + q; P.push(a.x + dx * t + nx * j, y + .012 + (Math.abs(s) > .6 && Math.abs(s) < 1 ? .006 : 0), a.z + dz * t + nz * j); const k = v * (.92 + .1 * noise2(t * 50, s)); Cc.push(k * .92, k * .86, k * .76); } if (i < n) for (let j = 0; j < 5; j++) { const p = i * 6 + j, r = p + 6; I.push(p, p + 1, r, p + 1, r + 1, r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); g.setDrawRange(0, 0);
  const m = new THREE.Mesh(g, mat({ color: '#ffffff', vertexColors: true, rough: .95, unique: true, double: true })); m.receiveShadow = true; m.frustumCulled = false; L.addDyn(m); let k = 0; return { mesh: m, get k() { return k; }, set(v) { k = clamp(v); g.setDrawRange(0, Math.round(k * n) * 30); }, at: v => ({ x: a.x + dx * v, y: y + .02, z: a.z + dz * v }) };
}
/** straight down on the threshold: the camera of the beach. Up on the screen is the door, and the plaza. */
export const top = (h = 6.2, o = {}) => G.director.shot({ from: [LINE.x, F2 + h, LINE.z - .62], look: [LINE.x, F2, LINE.z - .35], fov: 42, dur: 1.6, handheld: 0, ...o });
/** is he pulling down? key, stick, mouse or finger */
export const pulling = () => { const I = G.input; return I.down('light') || I.down('interact') || I.move.y < -.35 || I.look.y > .004; };
export { G, W, LINE, F1, F2, clamp, lerp, damp, smooth, reply, echo };
