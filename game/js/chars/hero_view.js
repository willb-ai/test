// Look at a generated hero model in the game's own renderer: ?demo=chars/hero_view&file=atahualpa_src&preset=cusco&view=full|bust|face&yaw=0
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchCinematic } from '../render/materials.js';
import { M } from '../world/matlib.js';
export async function demo(G, q) {
  const g = (await new GLTFLoader().loadAsync('assets/people/hero/' + (q.get('file') || 'atahualpa_src') + '.glb')).scene;
  const box = new THREE.Box3().setFromObject(g), s = 1.95 / (box.max.y - box.min.y); g.scale.setScalar(s); g.position.y = -box.min.y * s;
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) if (t) t.anisotropy = 8; } });
  if (q.get('metal')) g.traverse(o => { if (o.isMesh) { o.material.metalness = +q.get('metal'); } });
  if (q.get('nomr')) g.traverse(o => { if (o.isMesh) { o.material.metalnessMap = null; o.material.metalness = 0; } });
  patchCinematic(g, {});
  const pivot = new THREE.Group(); pivot.add(g); pivot.rotation.y = +(q.get('yaw') || 0) * Math.PI / 180; G.scene.add(pivot);
  const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), M(q.get('ground') || 'flagstone')); gr.receiveShadow = true; G.scene.add(gr);
  G.sky.set({ reset: true, preset: q.get('preset') || 'cusco', ...(q.get('sky') ? JSON.parse(q.get('sky')) : {}) });
  const v = { full: [0, 1.05, 4.6, 1.0, 30], low: [0, .3, 3.9, 1.2, 36], bust: [0, 1.5, 1.9, 1.48, 28], face: [0, +(q.get('fy') || 1.62), 1.05, +(q.get('fy') || 1.62) - .02, 24] }[q.get('view') || 'full'];
  G.camera.fov = v[4]; G.camera.position.set(v[0], v[1], v[2]); G.camera.lookAt(0, v[3], 0); G.camera.updateProjectionMatrix();
}
