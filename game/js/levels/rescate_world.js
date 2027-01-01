// RESCATE world: Cajamarca after the square (plaza, his lodging, the room, the forges) and, beyond a ridge, Pachacamac on the coast.
// Static only. Everything a stage changes (gold level, lights, people) hangs off W.* handles returned here.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, ridged } from '../core/noise.js';
import { mat } from '../render/materials.js';
import * as M from '../world/monuments.js';
import * as P from '../world/props.js';

export const PACH = { x: 0, z: 640, y: 7 };            // temple centre (front faces north, -Z)
export const W = {};                                   // filled by plant()

// ---------------------------------------------------------------- ground
const valley = (x, z) => Math.max(Math.abs(x + 5) / 215, Math.abs(z) / 190);
function height(x, z) {
  const v = valley(x, z), n = fbm(x / 170 + 3, z / 170 - 2, 4);
  let h = smooth(1, 2.6, v) * (34 + 60 * (n * .5 + .5)) + smooth(1, 1.5, v) * 3 * fbm(x / 40, z / 40, 3);
  // the ridge that hides the coast, then the desert shelf and the sea
  const rz = smooth(230, 330, z) * (1 - smooth(430, 520, z)); h += rz * (70 + 55 * ridged(x / 210 + 9, z / 160, 4));
  const c = smooth(430, 520, z); if (c > 0) { const dune = 2.6 * fbm(x / 46 + 4, z / 30, 3) + 1.2 * Math.sin(x / 19 + z / 31); let d = PACH.y + dune + 10 * smooth(120, 420, Math.abs(x)) * (.4 + .6 * fbm(x / 120, z / 120, 2)); d = lerp(d, -14, smooth(745, 800, z + 18 * Math.sin(x / 90))); const r = Math.hypot(x - PACH.x, (z - PACH.z) * .9); d = lerp(PACH.y, d, smooth(66, 110, r)); h = lerp(h, d, c); }
  return h;
}
export const terrain = {
  size: 1600, segments: 256, height, palette: 'gold', dry: .85, water: { level: -3.2, color: '#0d5a56', deep: '#04201f', waves: .9, foam: 1 },
  splat(x, z, h, slope, n) { if (z > 470) return { sand: 1, rock: slope > .5 ? 1 : 0 }; const v = valley(x, z); if (v < 1.04) return { dirt: 1 }; if (v < 1.25) return { dirt: clamp(1.3 - (v - 1.04) * 5 + n * .4), dry: 1 }; return {}; },
  grass: { kind: 'ichu', density: .8, mask: (x, z) => z > 440 ? 0 : smooth(1.06, 1.3, valley(x, z)) },
  far: [{ kind: 'sea', dir: 0, arc: 1.5 }, { kind: 'andes', snow: .25 }],
};

// ---------------------------------------------------------------- build
export function plant(L) {
  console.log('T build start', performance.now()|0);
  W.plaza = M.put(L, M.cajamarcaPlaza({ stone: 'bone' }), 0, 0, 0, 0);
  console.log('T plaza done', performance.now()|0);
  W.A = (n, i) => M.anchor(W.plaza, n, i);
  return W;
}
