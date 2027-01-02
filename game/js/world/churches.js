// REAL COLONIAL CHURCHES. Owner: churches. Research and what-existed-when: docs/research/14-churches.md
// Every builder returns an Object3D at the origin, base y=0, front (door) facing +Z, carrying userData.colliders (local), userData.anchors, userData.setLight?.({day,candle,tint,amb,auto}).
// Place with put(L, obj, x, z, ry) from world/inca.js (or pass col:{x,z,ry,y}).  await churchesReady() before the first frame if you want no texture pop.
import * as THREE from 'three';
import { mat, U } from '../render/materials.js';
import { M, texturesReady, preloadMaterials } from './churches_kit.js';
import { andeanNave } from './churches_nave.js';
import * as SITES_ from './churches_sites.js';
export { andeanNave };
export * from './churches_sites.js';
export { put } from './inca_place.js';
import { put } from './inca_place.js';
export const churchesReady = () => Promise.all([texturesReady(), preloadMaterials(['adobe', 'plaster', 'plaster_flaking', 'roof_tile', 'thatch', 'wood', 'planks', 'sandstone', 'fieldstone', 'flagstone', 'linen', 'gold', 'silver', 'steel', 'granite', 'ashlar', 'ashlar_big', 'cobble', 'dirt', 'wool', 'grass_alpine'])]);

// ---------------------------------------------------------------- demo: node tools/shot.mjs --demo world/churches --page "site=nave"
const S = SITES_;
const DEMO = {
  nave: { sky: { time: 9.5, sunAz: 74, sunEl: 40, cloud: .2 }, ground: 'dirt', cam: [0.6, 1.65, 12.5, -0.2, 3.3, -20, 62], build: () => [andeanNave({ len: 34 }), 0, 0, 0] },
  nave_altar: { sky: { time: 9.5, sunAz: 74, sunEl: 40, cloud: .2 }, ground: 'dirt', cam: [-1.6, 1.7, -14.5, .5, 3.6, -26, 58], build: () => [andeanNave({ len: 34 }), 0, 0, 0] },
  nave_back: { sky: { time: 16.5, sunAz: 20, sunEl: 24, cloud: .2 }, ground: 'dirt', cam: [1.2, 1.7, 3, -.6, 2.6, 17, 62], build: () => [andeanNave({ len: 34 }), 0, 0, 0] },
  nave_side: { sky: { time: 9.5, sunAz: 74, sunEl: 40, cloud: .2 }, ground: 'dirt', cam: [3.2, 1.6, 6.5, -4.3, 2.0, 2.2, 60], build: () => [andeanNave({ len: 34 }), 0, 0, 0] },
  nave_night: { sky: { time: 22, cloud: .2 }, ground: 'dirt', cam: [0.6, 1.65, -4, -0.2, 3.3, -26, 58], build: () => [andeanNave({ len: 34 }), 0, 0, 0] },
  nave_out: { sky: { time: 16.6, sunAz: 38, sunEl: 17, cloud: .45 }, ground: 'dirt', cam: [-11.5, 1.6, 39, -2.5, 6.4, 18, 55], build: () => [andeanNave({ len: 34 }), 0, 0, 0], extra: G => { put(null, S.atriumCross(), 5.5, 31, 0, 0); } },
};
export async function demo(G, q) {
  const id = q.get('site') || 'nave', d = DEMO[id] || S.DEMO?.[id]; if (!d) throw new Error('churches demo: no site ' + id + '; have ' + [...Object.keys(DEMO), ...Object.keys(S.DEMO || {})].join(' '));
  G.sky.set({ cloud: .3, ...d.sky }); G.sky.update(.02);
  if (d.ground) { const g = new THREE.PlaneGeometry(3000, 3000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, typeof d.ground === 'string' && d.ground[0] !== '#' ? M(d.ground, d.gopt || {}) : mat({ color: d.ground })); m.receiveShadow = true; m.position.y = -.06; G.scene.add(m); }
  const [obj, x, z, ry] = d.build(G, q); put(null, obj, x, z, ry, 0); d.extra?.(G, obj); if (q.get('day')) obj.userData.setLight?.({ day: +q.get('day') }); if (q.get('candle')) obj.userData.setLight?.({ candle: +q.get('candle') });
  await churchesReady(); const c = d.cam; G.camera.position.set(c[0], c[1], c[2]); G.camera.lookAt(c[3], c[4], c[5]); G.camera.fov = c[6] || 55; G.camera.updateProjectionMatrix(); window.__cam = c; G.church = obj;
  const su = G.sky.sun; if (su?.shadow && d.shadow !== false) { const u = G.sky.update.bind(G.sky), t = new THREE.Vector3(c[3], 0, (c[2] + c[5]) / 2), e = d.shadow || 34; G.sky.update = dt => { u(dt); su.position.copy(t).addScaledVector(U.sunDir.value, 160); su.target.position.copy(t); su.target.updateMatrixWorld(); Object.assign(su.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 400 }); su.shadow.camera.updateProjectionMatrix(); }; }
}
