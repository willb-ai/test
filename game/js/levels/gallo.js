import { G } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer } from '../game/player.js';
import * as W from './gallo_world.js';
export default { sky: PRESETS.gallo, terrain: W.terrain, async build(L) { W.plant(L); },
 stages: [{ id: 'x', enter(L, { fresh }) { createPlayer({ cast: 'pizarro_1527', x: -20, z: 0, yaw: Math.PI / 2 }); }, async run(L) { await L.until(() => false); } }] };
