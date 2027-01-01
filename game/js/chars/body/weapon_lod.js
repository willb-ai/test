// What a held weapon costs at distance: fewer shadow casters first, then one vertex-coloured proxy mesh per weapon kind.
import * as THREE from 'three';
import { mat } from '../../render/materials.js';
const proxies = new Map();
export function weaponShadow(w, q) { let best = null, n = -1; w.traverse(o => { if (o.isMesh) { o.castShadow = q < 1; const c = o.geometry.attributes.position?.count || 0; if (c > n) { n = c; best = o; } } }); if (q === 1 && best) best.castShadow = true; far(w, q > 1); }
function proxy(w, parts, kind) {
  let g = proxies.get(kind); if (g) return g; const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3(); w.updateWorldMatrix(true, true); const inv = w.matrixWorld.clone().invert();
  for (const o of parts) { const a = o.geometry.attributes, c = o.material.vertexColors && a.color, k = o.material.color, b = pos.length / 3, n = a.position.count; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); col.push(k.r * (c ? c.getX(i) : 1), k.g * (c ? c.getY(i) : 1), k.b * (c ? c.getZ(i) : 1)); } const ix = o.geometry.index; for (let i = 0; i < (ix ? ix.count : n); i++) idx.push((ix ? ix.getX(i) : i) + b); }
  g = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx); proxies.set(kind, g); return g;
}
function far(w, on) {
  let P = w.userData.farP; if (!P) { if (!on || !w.userData.kind) return; const parts = []; w.traverse(o => { const m = o.material; if (o.isMesh && !o.isSkinnedMesh && o.visible && !Array.isArray(m) && !m.transparent && !m.map) parts.push(o); }); P = w.userData.farP = { parts, mesh: null }; if (parts.length > 1) { P.mesh = new THREE.Mesh(proxy(w, parts, w.userData.kind), mat({ color: '#ffffff', vertexColors: true })); w.add(P.mesh); } }
  if (P.mesh && P.on !== on) { P.on = on; P.mesh.visible = on; for (const o of P.parts) o.visible = !on; }
}
