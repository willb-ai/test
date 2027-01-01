// cusco level: the thatchers' walks. Boards on lashed poles along two eaves over the street of the Sun, so that the roofs' road goes on along the street instead of stopping
// at a slope of straw too steep to stand on. (That the roofs were being mended that autumn is ours; ichu thatch was laid from just such poles.) Owner: level cusco.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { mat } from '../render/materials.js';
/** rows: [{x, y top, z0, z1, side: +1 when the roof lies to +x}] */
export function walks(group, rows) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), B = [], R = []; let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (const w of rows) {
    const n = w.n || 4, half = n * .155, len = w.z1 - w.z0, drop = (w.y1 ?? w.y) - w.y, tilt = -Math.atan2(drop, len), Y = z => w.y + drop * (z - w.z0) / len;
    for (let i = 0; i < n; i++) for (let z = w.z0 - r() * .6; z < w.z1;) { const l = 2.6 + r() * 1.8; B.push([w.x + (i - (n - 1) / 2) * .31 + (r() - .5) * .03, Y(z + l / 2) - .035 + (r() - .5) * .016, z + l / 2, .265 + r() * .03, .06, l - .05, (r() - .5) * .016, .7 + r() * .5, tilt]); z += l; }
    for (let z = w.z0 + .3; z < w.z1; z += 2.35) { R.push([w.x - (w.side || 0) * .12, Y(z) - .13, z + (w.side ? (r() - .5) * .3 : 0), half * 2 + .28 + r() * .25, .055, 'x', .75 + r() * .4]); if (w.side) R.push([w.x - w.side * .8, Y(z) - .62, z, 1.15, .05, 'b' + w.side, .6 + r() * .4]); }
    for (const q of [-half + .12, half - .2]) for (let z = w.z0; z < w.z1 - 1; z += 5.2) R.push([w.x + q, Y(z + 2.6) - .21, z + 2.6, 5.7, .06, 'z', .7 + r() * .3, tilt]);
    if (drop) { for (const c of [...G.world.all]) if (c.tag === 'wood' && Math.abs(c.x - w.x) < .3 && Math.abs(c.z - (w.z0 + w.z1) / 2) < 1.5) G.world.remove(c); G.world.addBox({ x: w.x, y: Math.min(w.y, w.y1), z: (w.z0 + w.z1) / 2, w: n * .31 + .1, h: Math.abs(drop), d: len, ry: drop < 0 ? Math.PI : 0, ramp: true, climb: false, cam: false, tag: 'wood' }); }
    else G.world.addBox({ x: w.x, y: w.y - .25, z: (w.z0 + w.z1) / 2, w: n * .31 + .1, h: .25, d: len, climb: false, cam: false, tag: 'wood' });
  }
  const put = (g, L, m, name, f) => { const o = new THREE.InstancedMesh(g, m, L.length); L.forEach((q, i) => { f(q); o.setMatrixAt(i, M.compose(P, Q, S)); o.setColorAt(i, col.setScalar(q.at(-1))); }); o.name = name; o.castShadow = false; o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); return o; };
  put(new THREE.BoxGeometry(1, 1, 1), B, mat({ color: '#8a6a45', surf: 'wood', rough: .85 }), 'cusco walk boards', q => { P.set(q[0], q[1], q[2]); S.set(q[3], q[4], q[5]); Q.setFromEuler(E.set(q[8], q[6], 0)); });
  put(new THREE.CylinderGeometry(1, 1.12, 1, 8), R, mat({ color: '#6b5138', surf: 'wood', rough: .9 }), 'cusco walk poles', q => { P.set(q[0], q[1], q[2]); S.set(q[4], q[3], q[4]); const a = q[5]; Q.setFromEuler(a === 'x' ? E.set(0, 0, Math.PI / 2) : a === 'z' ? E.set(Math.PI / 2 + (q[7] || 0), 0, 0) : E.set(0, 0, (a === 'b1' ? 1 : -1) * .85)); });
}
