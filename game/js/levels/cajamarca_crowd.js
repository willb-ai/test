// The thousands in the square and the man above them. The people are game/plaza_sim.js (docs/api_plaza.md): every one of them an agent, the men under the poles too.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import * as I from '../world/inca.js';
import { createPlazaCrowd } from '../game/plaza_sim.js';
import { F } from './cajamarca_world.js';
import { later } from './cajamarca_kit.js';
export { createPlazaCrowd };
/** the litter, its lord, and everyone else. Nobody is in the square yet: crowd.stand(), crowd.walk(), crowd.signal() put them there */
export function makeSquare(L) {
  const lit = I.litter({ grand: true }), seat = lit.userData.seat; lit.position.set(1, F, 0); lit.rotation.set(0, -Math.PI / 2, 0, 'YXZ'); L.addDyn(lit, 1, F, 0, -Math.PI / 2); later(() => lit.parent?.remove(lit)); shade(lit);
  const ata = L.ensure('atahualpa', { cast: 'atahualpa_litter', x: 1, z: 0, y: F }); ata.anchor = seat; ata.nonCombat = true; ata.ghost = true; ata.anim?.setStance?.('sit'); import('../chars/sapa.js').then(S => { if (!ata.removed) S.presence(ata); }).catch(() => { });
  // The foot soldiers can arrive well before the player. Let the strikes
  // at each pull dislodge the bearers, and reserve the fall for the third.
  const crowd = createPlazaCrowd({ litter: lit, bearerGrit: Infinity, minCarriers: 0 }); later(() => crowd.dispose());
  return { g: lit, lit, seat, ata, lord: ata, crowd, relieve(n) { crowd.strike(n, 1); } };
}
/** his litter is a hundred and fifty thousand triangles of chased gold. Its shadow does not need them: the next level of detail casts it */
export function shade(lit) {
  Promise.resolve(lit.userData.ready).then(() => { const lod = lit.getObjectByName('litter-lod'); if (!lod || lod.userData.shade) return; lod.userData.shade = true; const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), L = lod.levels; if (L.length < 2) return;
    for (const q of [0, 1]) L[q].object.traverse(o => { if (o.isMesh) o.castShadow = false; }); for (const o of [...L[1].object.children]) { if (!o.isMesh || o.isInstancedMesh || /shell/.test(o.name) && G.quality < 1) continue; const m = new THREE.Mesh(o.geometry, mat); m.name = 'litter:shade'; m.castShadow = true; m.onBeforeRender = () => { }; m.renderOrder = -10; lod.add(m); } });
}
