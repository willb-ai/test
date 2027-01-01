// V. SANTIAGO!  Cajamarca, 15-16 November 1532.
import { G } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer } from '../game/player.js';
import * as CW from './cajamarca_world.js';
export default {
  sky: PRESETS.cajamarca_night, terrain: CW.terrain,
  async build(L) { await CW.build(L); },
  stages: [{ id: 'arrive', enter(L, { fresh }) { G.sky.set({ reset: true, ...PRESETS.cajamarca_night }); if (fresh) createPlayer({ cast: 'pizarro', x: -60, z: 0, yaw: Math.PI / 2 }); }, async run(L) { await L.until(() => false); } }],
  chronicle: { title: 'Santiago!', happened: '', disputed: '', sources: [] },
};
