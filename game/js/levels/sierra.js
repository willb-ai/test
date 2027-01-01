// III. THE ROOF OF THE WORLD (temporary skeleton: world test)
import { G } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer } from '../game/player.js';
import * as W from './sierra_world.js';
let WORLD = null;
export default {
  sky: PRESETS.sierra_day, terrain: W.terrain,
  async build(L) { WORLD = await W.build(L); G.sierra = WORLD; },
  stages: [{ id: 'fork', enter(L, { fresh }) { if (fresh) { G.sky.set({ reset: true, ...PRESETS.sierra_day }); createPlayer({ cast: 'pizarro', x: W.P.start.x, z: W.P.start.z, yaw: -Math.PI / 2 }); } }, async run(L) { await L.until(() => false); } }],
  chronicle: { title: 'x', happened: '-', disputed: '-', sources: [] },
};
