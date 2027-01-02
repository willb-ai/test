// Turntable and close-ups: --demo chars/body/demo --page "ids=pizarro,atahualpa&light=portrait&view=face"
//  light: portrait (soft key, sky fill, warm rim: the flattering one; also lights portraits and cutscenes) | key (low warm sun, cool rim, haze) | noon | dusk | shade | night | fire | any preset name of render/sky.js (gallo, cusco, rescate ...)
//  view: full | bust | face | q (three-quarter face) | eye | hands | feet | back     yaw=deg  expr=  talk=1  lod=  clip=  t=  walk=1.3  equip=sword,rodela  sp=spacing  crowd=40  bare=1 (no clothes, no hair)  spin=1  still=1
// One page load, many pictures: --eval "G.demoSet({light:'dusk',view:'bust',who:1,yaw:30})" --run .3 --out b.png
import * as THREE from 'three';
import { mat } from '../../render/materials.js';
import { PRESETS } from '../../render/sky.js';
import { M } from '../../world/matlib.js';
import * as BODY from './human.js';
const { PEOPLE } = BODY;
import './cast.js';
const LIGHT = { key: { time: 16.6, cloud: .15, fogNear: 14, fogFar: 420 }, noon: { time: 11.5, cloud: .2, fogNear: 60, fogFar: 1500 }, dusk: { time: 17.9, cloud: .3, sunEl: 9, sunAz: -62, ambI: 1.15, fogNear: 10, fogFar: 320 }, shade: { time: 9.5, cloud: .9, fogNear: 25, fogFar: 600 }, night: { time: 23, cloud: .2, moonEl: 34, moonAz: 40, fogNear: 10, fogFar: 300 }, fire: { time: 21, cloud: .2, fogNear: 10, fogFar: 200 },
  portrait: { time: 15.2, cloud: .55, deck: 0, sunEl: 34, sunAz: -46, sunColor: '#ffe3c2', sunI: 2.15, ambSky: '#9db0cc', ambGround: '#8c7c6c', ambI: 1.15, bounce: .5, sunSoft: 3.2, cloudShadow: 0, fogNear: 16, fogFar: 240 } };
// fill/rim lights that go with each sky: [colour, intensity, x, y, z] as spots round the subject
const LAMPS = { portrait: [['#ffdcb4', 22, 2.6, 3.1, -3.6], ['#a9c4ff', 10, -3.4, 2.4, -2.6]], key: [['#8fb8ff', 45, -3.5, 3.2, -4]], fire: [['#8fb8ff', 30, -3.5, 3.2, -4]] };
//            cam y, target y, distance, fov, half width of one person
const VIEW = { full: [1.02, .90, 4.9, 26, .62], back: [1.02, .90, 4.9, 26, .62], bust: [1.42, 1.36, 2.1, 24, .36], face: [1.60, 1.575, 1.15, 18, .17], q: [1.60, 1.575, 1.15, 18, .17], eye: [1.60, 1.60, .5, 13, .06], hands: [1.0, .82, 1.1, 22, .4], feet: [.5, .2, 1.3, 26, .4] };
export async function demo(G, q, { createHuman, preloadHumans } = BODY) {
  const g = k => q.get(k), ids = (g('ids') || 'pizarro,atahualpa').split(',').flatMap(i => Array(+(g('seeds') || 1)).fill(i)), N = +(g('crowd') || ids.length), per = g('crowd') ? 10 : N, D = { light: g('light') || 'key', view: g('view') || 'full', yaw: +(g('yaw') || 0), who: null, side: g('side') == null ? .12 : +g('side') };
  await preloadHumans(ids, [0], g('log') ? p => console.log('load', p.toFixed(2)) : null);
  const gm = new THREE.Mesh(new THREE.CircleGeometry(90, 64).rotateX(-Math.PI / 2), g('floor') ? M(g('floor')) : mat({ color: g('ground') || '#a98258', surf: 'sand' })); gm.receiveShadow = true; G.scene.add(gm);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 9, 1), g('back') ? M(g('back')) : mat({ color: g('wall') || '#2e2320', surf: 'stone' })); wall.position.set(0, 4.5, -(+(g('wallz') || 14))); wall.receiveShadow = wall.castShadow = true; if (!g('nowall')) G.scene.add(wall);
  const lamps = [0, 1].map(() => { const s = new THREE.SpotLight('#fff', 0, 30, .6, .8, 1.6); G.scene.add(s, s.target); return s; }), fire = new THREE.PointLight('#ff8a3a', 0, 14, 1.7); G.scene.add(fire);
  const sp = +(g('sp') || (/face|q|eye/.test(D.view) && !g('crowd') ? .42 : D.view === 'bust' && !g('crowd') ? .72 : .95)), hs = [];
  const light = n => { const L = LIGHT[n]; G.sky.set(L ? { reset: true, ...L, ...(g('time') ? { time: +g('time') } : {}) } : PRESETS[n] ? { reset: true, preset: n } : LIGHT.key); G.pipeline.setGrade(PRESETS[n]?.grade || 'neutral', 0); const a = LAMPS[n] || []; lamps.forEach((s, i) => { const l = a[i]; s.intensity = l ? l[1] : 0; if (l) s.color.set(l[0]); }); fire.intensity = n === 'fire' || n === 'rescate' ? 15 : 0; };
  for (let i = 0; i < N; i++) { const id = ids[i % ids.length], o = { person: id, seed: i + 1 }; if (g('bare')) Object.assign(o, { hat: null, ...(g('bare') > 1 ? { hair: { ...PEOPLE[id].hair, style: null }, beard: null } : {}) }); const h = createHuman(o); h.root.position.set((i % per - (Math.min(per, N) - 1) / 2) * sp, 0, -Math.floor(i / per) * 1.6); if (g('lod')) h.forceLod = +g('lod'); if (g('expr')) h.expression(g('expr')); if (g('still')) h.auto = false; (g('equip') || '').split(',').forEach((w, j) => w && h.equip(j ? 'L' : 'R', w)); if (g('stance')) h.anim.setStance(g('stance')); G.scene.add(h.root); hs.push(h); }
  const frame = () => {
    const one = D.who != null || N === 1, h0 = hs[D.who || 0], x0 = one ? h0.root.position.x : 0, k = one ? h0.height / 1.7 : hs.reduce((a, h) => Math.max(a, h.height), 0) / 1.7, V = VIEW[D.view] || VIEW.full, asp = G.camera.aspect || 16 / 9, hw = (one ? 0 : (Math.min(per, N) - 1) * sp / 2) + V[4], d = Math.max(V[2] * k, hw / (Math.tan(V[3] * Math.PI / 360) * asp));
    const yaw = (D.yaw + (D.view === 'q' ? 38 : D.view === 'back' ? 180 : 0)) * Math.PI / 180; for (const h of hs) if (!g('spin')) h.root.rotation.y = yaw;
    G.camera.fov = V[3]; G.camera.position.set(x0 + D.side * d, V[0] * k, d + h0.root.position.z); G.camera.lookAt(x0, V[1] * k, h0.root.position.z); G.camera.updateProjectionMatrix(); const tx = x0, tz = h0.root.position.z;
    (LAMPS[D.light] || []).forEach((l, i) => { lamps[i].position.set(tx + l[2], l[3], tz + l[4]); lamps[i].target.position.set(tx, 1.35, tz); lamps[i].target.updateMatrixWorld(); }); fire.position.set(tx + .8, 1.15, tz + 1.35);
  };
  if (g('dof')) G.pipeline.setDof({ focus: hs[0].root, range: +g('dof'), amount: 1 });
  const set = G.demoSet = o => { Object.assign(D, o); if (o.expr != null) hs.forEach(h => h.expression(o.expr)); if (o.light) light(D.light); frame(); }; set({ light: D.light });
  const walk = +(g('walk') || 0); for (const h of hs) { if (g('clip')) { for (let i = 0; i < 30; i++) h.anim.update(1 / 60); h.anim.play(g('clip')); const T = +(g('t') || .4); for (let i = 0; i < T * 60; i++) h.update(1 / 60); } else for (let i = 0; i < 30; i++) { if (walk) h.anim.setLocomotion(walk); h.update(1 / 30); } }
  G.demoHumans = hs; let t = 0; const frozen = g('clip') && !g('live'); G.demoTick = dt => { t += dt; for (const h of hs) { if (walk) h.anim.setLocomotion(walk); if (g('spin')) h.root.rotation.y = t * .6; if (g('talk')) h.talk(1); h.update(frozen ? 1e-5 : dt); } };
}
