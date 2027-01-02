// Global game context. Every system hangs off G. See docs/ENGINE.md.
import * as THREE from 'three';
export const G = {
  renderer: null, scene: null, camera: null,
  time: 0, dt: 0, timeScale: 1, paused: false, mode: 'boot', // boot | title | play | cutscene | menu
  quality: 2,              // 0 low, 1 medium, 2 high
  test: null,              // set to {auto:true} by the headless harness
  actors: [], player: null, level: null, L: null,
  input: null, world: null, terrain: null, sky: null, pipeline: null, flora: null, crowd: null,
  combat: null, party: null, progress: null, ui: null, audio: null, director: null, fx: null,
};
// ---- events
const subs = new Map();
export function on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); return () => subs.get(ev).delete(fn); }
export function emit(ev, data) { const s = subs.get(ev); if (s) for (const f of [...s]) { try { f(data); } catch (e) { console.error('event', ev, e); } } }
// ---- maths
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const forward = (yaw, out = new THREE.Vector3()) => out.set(Math.sin(yaw), 0, Math.cos(yaw));
export const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
