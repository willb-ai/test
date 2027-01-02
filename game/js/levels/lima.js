// IX. THE CROSS. The City of the Kings, Thursday 23 and Sunday 26 June 1541. Owner: level lima.
// An old man's small pleasures; then holding a door; then one gesture. Staging only: the words are in data/script/lima.js.
// Files: lima_world (the house on its axis), lima_kit (light, verbs, the strokes), lima_morning (stages 0-3), lima_noon (stages 4-5), lima_floor (stage 6).
import { terrain, plant } from './lima_world.js';
import { S } from './lima_kit.js';
import { morning } from './lima_morning.js';
import { noon } from './lima_noon.js';
import { floor } from './lima_floor.js';
export default { sky: { preset: 'lima' }, terrain, async build(L) { await plant(L); }, stages: [...morning, ...noon, ...floor], chronicle: S.chronicle };
