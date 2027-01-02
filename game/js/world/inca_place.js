// Placement helpers shared by every Inca structure: finish(), put(), compound(). Owner: inca-arch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/ctx.js';
/** Register local colliders in the world at a placement. Returns live collider handles. */
export function addColliders(cols, x = 0, y = 0, z = 0, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry); return cols.map(k => { const X = x + k.x * c + k.z * s, Z = z - k.x * s + k.z * c, { type, pad = 0, ...o } = k, q = { ...o, x: X, y: y + k.y, z: Z, ry: (k.ry || 0) + ry }; if (type === 'cyl') return G.world.addCyl(q); const h = G.world.addBox({ ...q, w: k.w + pad }); h.w = k.w; return h; });
}
/** Build the group of a Kit and honour the optional `col:{x,z,ry,y}` shortcut */
export function finish(K, name, opts = {}, extra) { const g = K.build(name, extra); return live(g, opts); }
export function live(g, opts = {}) { if (opts.col) { const { x = 0, z = 0, ry = 0, y } = opts.col; g.userData.live = addColliders(g.userData.colliders || [], x, y ?? G.world.terrainAt(x, z), z, ry); } return g; }
/** Place obj AND its colliders. y defaults to the terrain height (a bridge uses the terrain at its near, local -Z, end). L may be null (adds to G.scene). Returns obj; handles in obj.userData.live */
export function put(L, obj, x = 0, z = 0, ry = 0, y) { const e = obj.userData.nearEnd; y = y ?? (e ? G.world.terrainAt(x - Math.sin(ry) * e, z - Math.cos(ry) * e) : G.world.terrainAt(x, z)); obj.position.set(x, y, z); obj.rotation.y = ry; (L?.group || G.scene).add(obj); obj.updateMatrixWorld(true); obj.userData.live = addColliders(obj.userData.colliders || [], x, y, z, ry); obj.userData.onPut?.(obj); return obj; }
/** Merge several placed structures into one object (one draw call per surface). list: [{obj,x,z,ry,y}] in the compound's local frame */
export function compound(list, name = 'compound') {
  const g = new THREE.Group(), by = new Map(), cols = []; g.name = name;
  for (const { obj, x = 0, z = 0, ry = 0, y = 0 } of list) {
    obj.position.set(x, y, z); obj.rotation.y = ry; obj.updateMatrixWorld(true); const s = Math.sin(ry), c = Math.cos(ry);
    for (const k of obj.userData.colliders || []) cols.push({ ...k, x: x + k.x * c + k.z * s, y: y + k.y, z: z - k.x * s + k.z * c, ry: (k.ry || 0) + ry });
    const keep = []; obj.traverse(m => { if (m === obj) return; if (m.isMesh && !m.isInstancedMesh && m.userData.surf) { const q = m.geometry.clone().applyMatrix4(m.matrixWorld); m.geometry.dispose(); const k = m.userData.surf; (by.get(k) || by.set(k, { m, list: [] }).get(k)).list.push(q); } else if (m.parent === obj) keep.push(m); });
    if (keep.length) { const h = new THREE.Group(); h.position.copy(obj.position); h.rotation.copy(obj.rotation); keep.forEach(k => h.add(k)); g.add(h); }
  }
  for (const [k, { m, list: q }] of by) { const wide = q.some(a => a.index.array instanceof Uint32Array) || q.reduce((n, a) => n + a.attributes.position.count, 0) > 65535; if (wide) q.forEach(a => { if (!(a.index.array instanceof Uint32Array)) a.setIndex(new THREE.BufferAttribute(new Uint32Array(a.index.array), 1)); }); const geo = q.length > 1 ? mergeGeometries(q) : q[0]; geo.computeBoundingSphere(); const o = new THREE.Mesh(geo, m.material); o.userData.surf = k; o.castShadow = m.castShadow; o.receiveShadow = true; o.name = name + ':' + k; g.add(o); if (q.length > 1) q.forEach(a => a.dispose()); }
  g.userData.colliders = cols; return g;
}
