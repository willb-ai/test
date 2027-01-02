// Gallo. The company is down to drying its bedding and the last of the sailcloth.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import * as P from '../world/props.js';

const rack = P.def('gallo_drying_rack', k => {
  for (const x of [-3, 3]) {
    k.pole([x, -.45, 0], [x, 3.66, 0], .082, '#694431', 'wood', { r1: .049 });
    k.col({ x, w: .15, h: 3.6, d: .15, climb: false });
    const end = x * 1.42;
    k.pole([end, -.34, .12], [end, .49, -.14], .05, '#674228');
    k.rope([x, 3.43, 0], [end, .27, -.06], .015, .05);
    for (let i = 0; i < 5; i++) k.rope([x - .08, 3.32 + .033*i, .05], [x + .08, 3.32 + .033*i, .05], .021);
  }
  k.rope([-3, 3.38, 0], [3, 3.38, 0], .024, .38);
  k.col({ w: 5.8, h: 3.3, d: .32, climb: false });
});

function weave(dye, stripe) {
  const paper = document.createElement('canvas');
  paper.width = 256; paper.height = 512;
  const c = paper.getContext('2d');
  c.fillStyle = dye;
  c.fillRect(0, 0, 256, 512);
  c.fillStyle = stripe;
  for (const x of [10, 15, 239, 244]) c.fillRect(x, 0, 2, 512);
  for (const y of [20, 400, 410, 468, 480]) c.fillRect(0, y, 256, y === 410 ? 48 : 3);
  for (let i = 0; i < 8; i++) {
    c.save(); c.translate(i*32 + 16, 434); c.rotate(Math.PI / 4);
    c.fillStyle = dye; c.fillRect(-11, -11, 22, 22);
    c.fillStyle = stripe; c.fillRect(-5, -5, 10, 10); c.restore();
  }
  for (let i = 0; i < 512; i += 2) {
    c.fillStyle = 'rgba(64,29,11,.09)'; c.fillRect(0, i, 256, 1);
    c.fillStyle = 'rgba(255,235,211,.08)'; c.fillRect(i, 0, 1, 512);
  }
  const map = new THREE.CanvasTexture(paper);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .94 });
}

function drying(parent, mat, n, width, drop, offset) {
  const g = new THREE.PlaneGeometry(1, 1, 32, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = .5 - p.getY(i), x = offset + u*width;
    const fold = Math.sin(24*u + n + 1.1*v) + .4*Math.sin(54*u - 1.8*v);
    p.setXYZ(i, x + .09*v*fold, 3 + .38*x*x/9 - v*(drop + .048*fold),
      .01 + v*(.22 + .05*n) + (.025 + .066*v)*fold + .07*Math.sin(v*7));
  }
  g.computeVertexNormals();
  const cloth = new THREE.Mesh(g, mat);
  cloth.castShadow = cloth.receiveShadow = true;
  parent.add(cloth);
}

export function raiseCamp(L, Z) {
  const put = (o, x, d, yaw = 0) => P.put(L, o, x, Z(x, d), yaw);
  const fabrics = [weave('#d7bea0', '#7e3529'), weave('#6c3123', '#dca96e'),
    weave('#415660', '#d3b27c'), weave('#ead8ae', '#796043')];
  for (const [x, d, yaw, index] of [[-24, 15, .24, 0], [-42, 12.5, -.35, 1], [-58, 15, .28, 2]]) {
    const poles = put(rack(), x, d, yaw);
    for (let i = 0; i < 4; i++)
      drying(poles, fabrics[(index + i) % 4], i, [1.38, 1.19, 1.5, 1.22][i],
        [2.37, 1.79, 2.21, 2.68][(index + i) % 4], -2.16 + i*1.43);
  }
  const gun = put(P.falconet({ elev: .13 }), -25, 8.2, 2.62);
  put(P.banner({ kind: 'castile', h: 4.4 }), -23.2, 8.9, -.28);
  put(P.barrel({}), -22.1, 9, .5);
  put(P.crate({ open: true }), -22.6, 10, .22);
  put(P.rope_coil(), -23.65, 9.93, 1);
  return { gun };
}

export async function fireSignal(L) {
  const gun = L.state.battery.gun, p = G.player, ship = L.state.ship;
  const muzzle = gun.localToWorld(new THREE.Vector3(0, .97, 1.06));
  const axis = gun.getWorldDirection(new THREE.Vector3()), start = gun.position.clone();
  L.cutscene(true);
  p.face(gun.position);
  p.anim.play('land');
  await L.wait(.35);
  G.audio.sfx('falconet', { pos: muzzle });
  G.pipeline?.flash?.('#ffd89a', .22);
  G.director.shake(.6);
  G.fx.burst('smoke', muzzle, { n: 45, dir: axis.clone().setY(.28) });
  G.fx.burst('sand', start, { n: 14 });
  let t = 0;
  const recoil = L.tick(dt => {
    t += dt;
    gun.position.copy(start).addScaledVector(axis, -Math.min(1, t * 12) * .24 * Math.exp(-4*t));
  });
  await L.wait(.8);
  recoil(); gun.position.copy(start);
  const reply = ship.position.clone().setY(3);
  G.fx.burst('smoke', reply, { n: 36, size: 3 });
  G.audio.sfx('falconet', { vol: .48, rate: .77 });
  G.ui.bark(L.actor('candia'), 'They heard us! Boats in the water!', 2.5);
  await L.wait(1.1);
  await L.fade(true, .3);
  L.cutscene(false);
}
