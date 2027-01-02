// VILCACONGA, shared staging helpers for the stages in vilcaconga.js and vilcaconga_ring.js.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, wrapPi } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { Actor } from '../core/actor.js';
import { createPlayer, createMount } from '../game/player.js';
import * as WD from './vilcaconga_world.js';
export const T = WD.T;
const PV = PRESETS.vilcaconga || {};
// ---- the level's skies: one colour idea (silver-teal, ember orange) at four hours
export const SKY = {
  dusk: { reset: true, ...(PRESETS.sierra_dusk || {}), grade: 'vilcaconga', time: 17.9, cloud: 0.5, bands: 0.8, sunEl: 6, sunAz: 262, zenith: '#0a2836', mid: '#2c5a68', horizon: '#ff8636', glow: '#ffa040', aerial: '#3a6c78', sunColor: '#ff8a44', sunI: 1.15, ambSky: '#3a8496', ambGround: '#6a4a34', ambI: 0.9, cloudLit: '#ff9a50', cloudMid: '#7a5a5c', cloudShade: '#0e2a34', stars: 0.12, fogNear: 50, fogFar: 2600, dust: 0.5, dustH: 30, dustY: -120, shafts: 0.8, sunSize: 1.8, wind: 1.2, weather: 'clear' },
  night: { reset: true, ...PV, moonAz: 14, moonEl: 25, cloud: 0.4, wind: 1.3, weather: 'clear' },
  fog: { reset: true, ...PV, moonAz: 14, moonEl: 25, cloud: 0.55, fogNear: 6, fogFar: 150, fogHeight: null, dust: 0.7, dustH: 30, dustY: 150, wind: 1.6, weather: 'mist' },
  storm: { reset: true, ...PV, moonAz: 200, moonEl: 34, cloud: 0.74, fogNear: 20, fogFar: 1500, dust: 0.5, dustH: 26, dustY: 160, wind: 1.8, weather: 'clear' },
  dawn: { reset: true, ...PV, time: 5.75, sunEl: 3, sunAz: 100, moon: 0.3, cloud: 0.45, zenith: '#16384a', mid: '#5c8c98', horizon: '#d8c8b4', glow: '#ffd0a0', aerial: '#7aa4ac', sunColor: '#ffd6b0', sunI: 0.9, ambSky: '#6aa4b4', ambGround: '#4a5450', ambI: 1.0, stars: 0.05, fogNear: 4, fogFar: 170, dust: 0.8, dustH: 40, dustY: 160, shafts: 0.9, wind: 0.7, weather: 'mist' },
  noon: { reset: true, grade: 'vilcaconga', time: 12.3, cloud: 0.9, deck: 0.9, zenith: '#6a8088', mid: '#9aaaac', horizon: '#c8cec8', glow: '#dfe2dc', aerial: '#a8b4b4', sunColor: '#eef2ee', sunI: 0.7, ambSky: '#a8bcc0', ambGround: '#8a8a80', ambI: 1.25, fogNear: 60, fogFar: 1800, dust: 0.25, dustY: 180, shafts: 0, wind: 0.6, weather: 'clear', stars: 0 },
};
export const setSky = o => T(() => G.sky.set(o));

/** one per stage: everything it starts, so that end() leaves nothing behind for the next stage */
export function stageKit(L) {
  const offs = [], objs = [];
  const K = {
    tick(fn) { const o = L.tick(fn); offs.push(o); return o; },
    on(ev, fn) { const o = L.on(ev, fn); offs.push(o); return o; },
    interact(t, label, fn, o) { const h = L.interact(t, label, fn, o); offs.push(() => h.remove()); return h; },
    add(obj, x, y, z, ry) { L.addDyn(obj, x, y, z, ry); objs.push(obj); return obj; },
    own(h) { if (h) offs.push(() => T(() => (h.remove || h.stop || h.dispose)?.call(h))); return h; },
    light(color, power, dist = 22, decay = 1.7) { const l = new THREE.PointLight(color, power, dist, decay); L.dyn.add(l); objs.push(l); return l; },
    fire(pos, o) { return K.own(T(() => G.fx.fire(pos instanceof THREE.Vector3 ? pos : new THREE.Vector3(pos.x, pos.y ?? G.world.terrainAt(pos.x, pos.z), pos.z), o))); },
    after(s, fn) { let t = 0, done = false; K.tick(dt => { if (done) return false; if ((t += dt) >= s) { done = true; T(fn); return false; } }); },
    end() { for (const o of offs.splice(0)) T(o); for (const o of objs.splice(0)) o.removeFromParent(); T(() => G.player?.setCameraMode?.('follow')); },
  };
  return K;
}
/** Start of every stage. Fresh: make the player. Otherwise: clear the last stage's people and put him where this one begins. */
export function begin(L, fresh, { x, z, yaw = 0, mounted = false, coat = 'bay', cast = 'pizarro' }) {
  let p = G.player;
  if (!fresh && p) { if (p.horse) T(() => p.dismount({ instant: true })); for (const a of [...G.actors]) if (a !== p) a.remove(); T(() => G.crowd.clear()); T(() => G.combat.setRules({})); p.place(x, z, yaw); p.hp = Math.max(p.hp, (p.maxHp || 150) * 0.7); }
  else p = createPlayer({ cast, x, z, yaw });
  Object.assign(p, { canMount: true, noJump: false, speedCap: null, canSprint: true }); p.freeze?.(false);
  if (mounted) { const c = Math.cos(yaw), s = Math.sin(yaw), m = createMount({ id: 'zaino', x: x + c * 0.1, z: z - s * 0.1, yaw, coat, name: 'Zaino' }); T(() => p.mount(m, { instant: true })); L.state.horse = m; }
  T(() => p.resetCamera?.(yaw, 0.12)); T(() => p.setCameraMode?.('follow', { cut: true }));
  return p;
}
export const npc = (L, id, cast, x, z, yaw = 0, o = {}) => L.ensure(id, { cast, x, z, yaw, ...o });
/** an NPC on his own horse */
export function rider(L, id, cast, x, z, yaw = 0, o = {}) { const a = npc(L, id, cast, x, z, yaw, o); if (!a.horse) T(() => createMount({ id: id + '_h', x, z, yaw, coat: o.coat || 'chestnut', rider: a, rideable: false })); return a; }
export const sit = a => { T(() => a.anim.setStance('sit')); return a; };
export const loop = (a, clip) => T(() => a.play(clip, { loop: true, fade: 0.3 }));
/** spoken lines while the player keeps moving */
export const walkSay = (L, lines) => L.guard(G.ui.dialogue(lines, { walk: true }));
/** Andean speech in its own tongue: the player reads it, Pizarro does not */
export const own = lines => lines.map(l => [l[0], l[1], { ...(l[2] || {}), native: true }]);
export const hint = (t, d = 7) => T(() => G.ui.hint(t, d));
export const bark = (who, t, d) => T(() => G.ui.bark(who, t, d));
export const sfx = (id, o) => T(() => G.audio.sfx(id, o));
export const music = (id, o) => T(() => G.audio.music(id, o));
export const amb = id => T(() => G.audio.ambience(id));
export const dist = (a, b) => Math.hypot((a.pos || a).x - (b.pos || b).x, (a.pos || a).z - (b.pos || b).z);
/** a sound that comes from far away: heard from its real bearing, a little softer with distance, never lost */
export function farSound(id, src, { vol = 1, rate = 1 } = {}) {
  const p = G.player.pos, dx = src.x - p.x, dz = src.z - p.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, 9);
  sfx(id, { pos: { x: p.x + dx / d * r, y: p.y + 1.5, z: p.z + dz / d * r }, vol: vol * clamp(1.15 - d / 420, 0.35, 1), rate });
}
/** words for where a sound came from, relative to where the camera looks (for players who cannot hear it) */
export function bearingWords(src) {
  const p = G.player.pos, e = G.camera.matrixWorld.elements, fx = -e[8], fz = -e[10], dx = src.x - p.x, dz = src.z - p.z, a = wrapPi(Math.atan2(dx, dz) - Math.atan2(fx, fz)), ad = Math.abs(a);
  return ad < 0.35 ? 'ahead' : ad > 2.7 ? 'behind you' : (ad < 1.1 ? 'ahead, ' : ad > 2.0 ? 'behind, ' : '') + (a > 0 ? 'to the left' : 'to the right');
}
/** a carried torch: the light follows its bearer */
export function torchLight(K, actor, { power = 46, dist: d = 22, up = 2.5 } = {}) {
  const l = K.light('#ff8a3a', power, d, 1.7); let t = Math.random() * 9;
  K.tick(dt => { if (actor.removed) { l.intensity = 0; return false; } t += dt; const q = actor.horse || actor; l.position.set(q.pos.x + Math.sin(actor.yaw) * 0.4, q.pos.y + up + (actor.horse ? 0.9 : 0), q.pos.z + Math.cos(actor.yaw) * 0.4); l.intensity = power * (0.84 + 0.1 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 23)); });
  return l;
}
/** the hill of lights. bands of fires that can go out one after another, people with torches, rivers of torches down the stair */
export function torchColumn(group, path, speed, width) {
  // Crowd.flow spaces a loop backwards from its lead. Start the lead at the
  // bottom, otherwise most of the column marches in from beyond the map.
  const start = path.slice(1).reduce((d, p, i) =>
    d + Math.hypot(p.x - path[i].x, p.z - path[i].z), 0);
  group.flow(path, speed, { width, files: 1, start, onEnd: 'loop' });
}

export function lightHill(K, { people = 0, rivers = 0, fires = 520, arc = 0 } = {}) {
  const C = G.crowd, H = { bands: [], flows: [], army: null, arcMen: null }, q = [0.55, 1, 1.25][G.quality] ?? 1;
  const ground = (x, z) => G.world.terrainAt(x, z);
  for (let i = 0; fires && i < 4; i++) { const z0 = 410 + i * 58; H.bands.push(K.own(T(() => C.fires({ area: { x: -30 + (i % 2) * 14, z: z0 + 29, w: 300 + i * 40, d: 58 }, count: Math.round(fires * q / 4), size: 0.55 + i * 0.05, glowRadius: 2.15, lit: true, seed: 21 + i, mask: (x, z) => Math.hypot(x - WD.RING.x, z - WD.RING.z) > 42 ? 1 : 0 })))); }
  if (people) H.army = K.own(T(() => C.add({ kind: 'inca_army', count: Math.round(people * q), area: { x: -30, z: 500, w: 330, d: 170, jitter: 0.5 }, torches: 0.55, anim: 'idle', drill: 0.15, yaw: { x: WD.RING.x, z: WD.RING.z }, mask: (x, z) => Math.hypot(x - WD.RING.x, z - WD.RING.z) > 46 ? 1 : 0, seed: 5 })));
  if (arc) H.arcMen = K.own(T(() => C.add({ kind: 'inca_army', count: Math.round(arc * q), area: { x: WD.RING.x, z: WD.RING.z, r0: 34, r: 58 }, torches: 0.4, anim: 'ready', drill: 0.1, yaw: { x: WD.RING.x, z: WD.RING.z }, mask: (x, z) => z > WD.RING.z - 6 ? 1 : 0, seed: 9 })));
  if (rivers) { const down = [...WD.ROAD_H].reverse().map(p => ({ x: p[0], z: p[1] })), side = [[-200, 600], [-150, 520], [-110, 450], [-74, 408]].map(p => ({ x: p[0], z: p[1] })), side2 = [[150, 610], [96, 530], [60, 460], [16, 412]].map(p => ({ x: p[0], z: p[1] }));
    for (const [path, n, w] of [[down, 150, 2.6], [side, 110, 3.4], [side2, 110, 3.4]].slice(0, rivers)) { const h = K.own(T(() => C.add({ kind: 'inca_army', count: Math.round(n * q), area: { x: path[0].x, z: path[0].z, r: 12 }, torches: 1, weapon: 'torch', anim: 'march', drill: 0.1, seed: 40 + n }))); if (h) { T(() => torchColumn(h, path, 1.9, w)); H.flows.push(h); } } }
  H.douse = i => T(() => H.bands[i]?.douse?.());
  return H;
}
/** five seconds in which nobody speaks and the lens goes wide: the player keeps the stick */
export async function awe(L, opts, hold = 5.5) { const p = G.player; T(() => G.audio.stinger('vista')); T(() => p.setCameraMode('vista', opts)); await L.wait(hold); }
export { WD, THREE, G, clamp, lerp, smooth, Actor, createMount };
