// The nearest soldiers of a massed crowd, drawn with the scanned people instead of the crowd's own low figures.
// chars/crowd.js calls take(list, ...) each time it sorts its people into levels of detail; whoever this accepts is left out of the crowd's near tier.
// Only models that the level has already loaded are used (nothing is fetched for this), and only for people who stand or walk: everyone else stays as they were.
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { heroReady, heroData } from './asset.js';
import { createHeroCrowd } from './crowd.js';
import { OPT as O } from '../crowd_geo.js';
const MAX = [0, 14, 36], CLIP = { 0: 'idle', 1: 'idle', 18: 'idle', 19: 'idle', 2: 'walk', 20: 'walk', 3: 'run', 4: 'run' }, C = new THREE.Color(), GUARD_BLACK = 0x15121a;
const has = (a, b, o) => o < 23 ? (a >> o) & 1 : (b >> (o - 23)) & 1;
/** which scanned crowd fits this person's kit, or null */
function kit(cls, a, b, pattern, shaft) {
  if (has(a, b, O.TORCH) || has(a, b, O.BANNER) || has(a, b, O.BROOM) || has(a, b, O.LANCE) || has(a, b, O.BUNDLE)) return null;
  if (cls === 'spaniard') return { model: 'soldier', R: has(a, b, O.SPEAR) ? 'partisan' : 'sword', L: has(a, b, O.RODELA) && !has(a, b, O.SPEAR) ? 'rodela' : null };
  if (cls === 'soldier' && has(a, b, O.HELMET)) return { model: 'guard', R: has(a, b, O.SPEAR) ? shaft > 1.8 ? 'pike_inca' : 'spear_inca' : has(a, b, O.AXE) ? 'porra_axe' : 'champi', L: has(a, b, O.SHIELD) ? 'shield_inca' : null, plain: pattern === 1 ? .1 : 1 };
  return null;
}
export function createNear(root) {
  const sets = new Map(); let dead = false;
  const tick = () => new Promise(r => setTimeout(r, 0));
  function get(k) {
    const id = [k.model, k.R, k.L, k.plain].join(); let s = sets.get(id); if (s) return s.A; sets.set(id, s = { A: null });
    createHeroCrowd({ model: k.model, max: MAX[2], clips: ['idle', 'walk', 'run'], arms: { R: k.R, L: k.L }, plain: k.plain, step: tick, lim: [4.5, 12] }).then(A => { if (!A) return; if (dead) return A.dispose(); s.A = A; A.root.matrixAutoUpdate = false; root.add(A.root); N.fresh = true; }).catch(e => console.warn('near crowd', e.message)); return null;
  }
  const N = {
    fresh: false,
    /** list: [{i, f}] candidates, A/B: the crowd's per-person texels, T: crowd time, cls(i), rep: people to keep clear of. Returns the set of accepted slots */
    take(list, A, B, T, cls, rep) {
      const out = new Set(), cap = MAX[Math.min(2, G.quality | 0)]; for (const s of sets.values()) s.A?.clear(); if (cap) list.sort((p, q) => p.f - q.f);
      for (const { i } of cap ? list : []) {
        if (out.size >= cap) break; const o = i * 20, clip = CLIP[A[o + 9]]; if (!clip || A[o + 10] > T || (A[o + 19] && T > A[o + 18] - .1)) continue; const k = kit(cls(i), B[o + 8], B[o + 9], B[o + 10], B[o + 12]); if (!k || !heroReady(k.model) || !heroData(k.model)) continue; const H = get(k); if (!H) continue;
        const el = T - A[o + 7]; let x = A[o] + A[o + 4] * el, z = A[o + 2] + A[o + 6] * el; for (const r of rep) { if (r.w <= 0) break; const dx = x - r.x, dz = z - r.y, l = Math.hypot(dx, dz); if (l < r.w) { const q = (r.z + l * (r.w - r.z) / r.w) / (l || 1); x = r.x + dx * q; z = r.y + dz * q; } }
        const v = Math.hypot(A[o + 4], A[o + 6]), e = { x, y: A[o + 1] + A[o + 5] * el, z, yaw: A[o + 3], clip, seed: 1 + (i * 2654435761 >>> 0) % 997, rate: clip === 'walk' ? Math.max(.6, v || 1.25) / 1.35 : clip === 'run' ? Math.max(2.5, v) / 4.2 : .9 + (i % 7) * .03 }, n = H.add(e); if (n < 0) continue;
        C.setHex(B[o], THREE.SRGBColorSpace); if (k.model === 'soldier') H.set(n, { dye: [C.r * 2.2 + .01, C.g * 2.2 + .01, C.b * 2.2 + .01, .65] }); else { if (k.plain === 1) H.set(n, { dye: [C.r, C.g, C.b, .85] }); else { C.setHex(B[o + 1], THREE.SRGBColorSpace); H.set(n, { dye: B[o + 1] === GUARD_BLACK || C.r < .05 ? [1, 1, 1, 0] : [C.r, C.g, C.b, .8] }); } }
        out.add(i);
      }
      for (const s of sets.values()) s.A?.update(0); return out;
    },
    /** get the scanned version of a new group ready before anyone walks up to it */
    warm(A, B, at, n, cls) { if (!(G.quality > 0)) return; for (let i = at, e = at + Math.min(n, 60); i < e; i++) { const o = i * 20, k = kit(cls(i), B[o + 8], B[o + 9], B[o + 10], B[o + 12]); if (k && heroReady(k.model) && heroData(k.model)) get(k); } },
    time(T) { for (const s of sets.values()) if (s.A) s.A.U.uT.value = T; },
    get count() { let c = 0; for (const s of sets.values()) c += s.A?.count || 0; return c; },
    dispose() { dead = true; for (const s of sets.values()) s.A?.dispose(); sets.clear(); },
  };
  return N;
}
