// ?demo=chars/sapa_demo&view=full|low|bust|face|hands|back&yaw=&preset=&stance=stand|sit&clip=&walk=1&t=seconds&lod=&sky={...}&kind=
import * as THREE from 'three';
import { createSapa, preloadSapa } from './sapa_body.js';
import { M } from '../world/matlib.js';
export async function demo(G, q) {
  await preloadSapa(); const h = createSapa({ sapa: q.get('kind') || 'court', seed: 1 }), Y = +(q.get('yaw') || 0) * Math.PI / 180; h.root.rotation.y = Y; G.scene.add(h.root); if (q.get('lod')) h.forceLod = +q.get('lod'); G.sapaDemo = h;
  const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), M(q.get('ground') || 'flagstone')); gr.receiveShadow = true; G.scene.add(gr);
  const seat = +(q.get('seat') || .42), sit = q.get('stance') === 'sit'; if (sit) { h.anim.setStance('sit', { seat }); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, seat - .02, .36), M('ashlar')); b.position.y = (seat - .02) / 2; b.castShadow = b.receiveShadow = true; h.root.add(b); } if (q.get('clip')) h.anim.play(q.get('clip'), { loop: true });
  h.follow = !!q.get('follow'); if (q.get('pose') !== '0') h.pose[sit ? 'sit' : 'stand'] = 1; if (q.get('raise')) h.pose.raise = +q.get('raise');
  G.sky.set({ reset: true, ...(q.get('preset') ? { preset: q.get('preset') } : { time: 10, sun: [35, 42], cloud: .3, weather: 'clear' }), ...(q.get('sky') ? JSON.parse(q.get('sky')) : {}) }); if (q.get('expr')) h.expression(q.get('expr')); if (q.get('gaze')) h.gaze(...q.get('gaze').split(',').map(Number), 99); h.sit = +(q.get('sitk') ?? (sit ? 1 : 0)); if (q.get('auto') === '0') h.auto = false;
  const v = { full: [0, 1.05, 4.6, .95, 30], low: [0, .3, 3.9, 1.1, 36], bust: [0, 1.5, 1.9, 1.42, 28], face: [0, 1.62, 1.05, 1.6, 20], far: [0, 1.6, 30, 1, 12], hands: [.3, 1.1, 1.5, .9, 32] }[q.get('view') || 'full'], dy = sit ? seat - .93 + .05 : 0;
  G.camera.fov = v[4]; G.camera.position.set(v[0], v[1] + (v[1] > 1.1 ? dy : 0), v[2]); G.camera.lookAt(0, v[3] + dy * (v[3] > 1.2 ? 1 : .5), 0); G.camera.updateProjectionMatrix();
  const w = +(q.get('walk') || 0); let t = 0; G.demoTick = dt => { t += dt; if (w) { h.anim.setLocomotion(w); h.root.position.set(0, 0, 0); } h.update(dt); };
}
