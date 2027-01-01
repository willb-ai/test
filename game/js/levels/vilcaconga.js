// PLACEHOLDER for the vilcaconga level (system-test slab). Level agent replaces this whole file.
import { G } from '../core/ctx.js';
import { fbm } from '../core/noise.js';
import { Actor } from '../core/actor.js';
import { createPlayer } from '../game/player.js';
export default {
  sky: { time: 9 },
  terrain: { size: 300, segments: 150, height: (x, z) => fbm(x / 60, z / 60, 4) * 6 * Math.min(1, Math.hypot(x, z) / 40), water: null },
  async build(L) { G.world.addBox({ x: 6, z: 8, w: 4, h: 3, d: 4 }); G.flora.scatter('ichu', { count: 400, area: { x: 0, z: 0, r: 90 } }); },
  stages: [{ id: 'start', enter(L, { fresh }) { if (fresh) createPlayer({ cast: 'pizarro', x: 0, z: 0 }); L.ensure('foe', { cast: 'inca_macero', x: 0, z: 9, yaw: Math.PI }); }, async run(L) { L.objective('Walk to the marker', { x: 0, y: 0, z: 30 }); await L.reach(0, 30, 4); } }],
  chronicle: { title: 'Placeholder', happened: '—', disputed: '—', sources: [] },
};
