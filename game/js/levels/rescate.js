import { G } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer } from '../game/player.js';
import * as WW from './rescate_world.js';
export default { sky: PRESETS.rescate, terrain: WW.terrain, async build(L) { WW.plant(L); },
  stages: [{ id: 'x', enter(L, { fresh }) { G.sky.set({ reset: true, ...PRESETS.rescate }); createPlayer({ cast: 'pizarro', x: -60, z: 0, yaw: Math.PI / 2 }); }, async run(L) { await L.until(() => false); } }] };
