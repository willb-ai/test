// SIERRA, the frame budget. Static sets are merged by material, far rock swaps to a light mesh, small things stop drawing and throwing shadows with distance, and people behind him wear their lighter mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, clamp, smooth } from '../core/ctx.js';

const V = new THREE.Vector3(), M = new THREE.Matrix4(), S3 = new THREE.Vector3();
const sig = g => Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return k + a.itemSize + a.array.constructor.name + (a.normalized ? 'n' : ''); }).join() + (g.index ? 'i' : '') + Object.keys(g.morphAttributes).length;
const ghost = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.geometry.isInstancedBufferGeometry && !Array.isArray(o.material) && !o.material.isShaderMaterial && !o.userData.live && !o.morphTargetInfluences && !/flame|glow|cloth|smoke|fire/.test(o.name + o.material.name) && !(o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender);
/** fold many placed sets into one draw call per material. roots: Object3D already placed under L.group. Anything animated or instanced is left where it is */
export function fold(L, name, roots) {
  const by = new Map(), out = new THREE.Group(); out.name = name; let n = 0;
  for (const r of roots) { if (!r) continue; r.updateWorldMatrix(true, true); const take = []; r.traverse(o => { if (o.visible && ghost(o)) take.push(o); });
    for (const o of take) { const k = o.material.uuid + sig(o.geometry) + (o.castShadow ? 1 : 0); let e = by.get(k); if (!e) by.set(k, e = { m: o.material, c: o.castShadow, r: o.receiveShadow, g: [], o: [] }); e.g.push([o.geometry, o.matrixWorld.clone()]); e.o.push(o); } }
  const c = new THREE.Vector3(); let k = 0; for (const e of by.values()) for (const [, m] of e.g) { c.add(V.setFromMatrixPosition(m)); k++; } if (!k) return null; c.multiplyScalar(1 / k); out.position.copy(c); M.makeTranslation(-c.x, -c.y, -c.z);
  for (const e of by.values()) { if (e.g.length < 2 && e.o[0].parent === roots[0]) continue; let g = null; try { g = mergeGeometries(e.g.map(([q, m]) => { const d = q.clone(); d.applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m)); d.userData = {}; return d; })); } catch (x) { g = null; } if (!g) continue;
    const m = new THREE.Mesh(g, e.m); m.castShadow = e.c; m.receiveShadow = e.r; m.name = name; g.computeBoundingSphere(); out.add(m); for (const o of e.o) o.parent.remove(o); n += e.o.length; }
  L.group.add(out); out.userData.folded = n; return out;
}
/** a rough mesh out of a fine one: vertices gathered on a grid, each cell keeps its most central vertex */
export function rough(g, cells = 12) {
  g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), q = Math.max(s.x, s.y, s.z) / cells, P = g.attributes.position, n = P.count, id = new Map(), to = new Int32Array(n), keep = [], best = [];
  for (let i = 0; i < n; i++) { const x = (P.getX(i) - b.min.x) / q, y = (P.getY(i) - b.min.y) / q, z = (P.getZ(i) - b.min.z) / q, k = (x | 0) + (y | 0) * 97 + (z | 0) * 9409, d = (x % 1 - .5) ** 2 + (y % 1 - .5) ** 2 + (z % 1 - .5) ** 2; let j = id.get(k); if (j == null) { id.set(k, j = keep.length); keep.push(i); best.push(d); } else if (d < best[j]) { best[j] = d; keep[j] = i; } to[i] = j; }
  const ix = [], I = g.index, N = I ? I.count : n; for (let t = 0; t < N; t += 3) { const a = to[I ? I.getX(t) : t], c = to[I ? I.getX(t + 1) : t + 1], d = to[I ? I.getX(t + 2) : t + 2]; if (a !== c && c !== d && a !== d) ix.push(a, c, d); }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], sz = a.itemSize, ar = new a.array.constructor(keep.length * sz), ba = new THREE.BufferAttribute(ar, sz, a.normalized); for (let i = 0; i < keep.length; i++) for (let c = 0; c < sz; c++) ba.setComponent(i, c, a.getComponent(keep[i], c)); o.setAttribute(k, ba); } o.setIndex(ix); o.computeBoundingSphere(); return o;
}
/** split a field of big scanned rocks into near (full) and far (rough) instances, sorted as the camera moves. returns update(camera) */
function rockLod(m, near, far) {
  if (!m.isInstancedMesh || m.count < 5) return null; const all = m.instanceMatrix.array.slice(), n = m.count, lo = new THREE.InstancedMesh(rough(m.geometry, 8), m.material, n), at = []; m.updateWorldMatrix(true, false); for (let i = 0; i < n; i++) { M.fromArray(all, i * 16).premultiply(m.matrixWorld); V.setFromMatrixPosition(M); S3.setFromMatrixScale(M); at.push([V.x, V.y, V.z, m.geometry.boundingSphere ? m.geometry.boundingSphere.radius * Math.max(S3.x, S3.y, S3.z) : 10]); }
  lo.name = m.name + ':far'; lo.castShadow = m.castShadow; lo.receiveShadow = true; m.parent.add(lo); lo.position.copy(m.position); lo.quaternion.copy(m.quaternion); lo.scale.copy(m.scale); lo.frustumCulled = m.frustumCulled = false; m.userData.lod = lo.userData.lod = true; let key = '';
  return c => { let a = 0, b = 0, k = ''; const A = m.instanceMatrix.array, B = lo.instanceMatrix.array, hit = []; for (let i = 0; i < n; i++) { const q = at[i], d = Math.hypot(q[0] - c.x, q[1] - c.y, q[2] - c.z) - q[3]; const w = d < near ? 1 : d < far ? 2 : 0; hit.push(w); k += w; } if (k === key) return; key = k;
    for (let i = 0; i < n; i++) { if (hit[i] === 1) A.set(all.subarray(i * 16, i * 16 + 16), a++ * 16); else if (hit[i] === 2) B.set(all.subarray(i * 16, i * 16 + 16), b++ * 16); } m.count = a; lo.count = b; m.visible = a > 0; lo.visible = b > 0; m.instanceMatrix.needsUpdate = lo.instanceMatrix.needsUpdate = true; };
}
/** build the whole thing once the level stands; call tick() from every stage */
export function thrift(L, WD) {
  const T = G.terrain, A = WD.fort, items = [], lods = [], roads = []; L.group.updateMatrixWorld(true);
  if (A) A.group.traverse(m => { if (/^rocks:(cliff|wallcliff)$/.test(m.name)) { const u = rockLod(m, 4, 420); if (u) lods.push(u); } });
  const airs = new Set(A?.airs || []), sea = (A?.airs || []).find(o => o.name === 'cloudSea');
  for (const o of L.group.children) { if (o === T.group || airs.has(o)) continue; if (/^road:/.test(o.name)) { roads.push(o); continue; }
    o.traverse(m => { if (!m.isMesh || m.userData.lod || m.isSkinnedMesh || !m.visible || m.material?.isShaderMaterial || /flame|pools|glow|cloth/.test(m.name)) return; let s = m.boundingSphere || m.geometry.boundingSphere; if (!s) { (m.isInstancedMesh ? m : m.geometry).computeBoundingSphere(); s = m.boundingSphere || m.geometry.boundingSphere; } if (!s) return; const c = s.center.clone().applyMatrix4(m.matrixWorld), r = s.radius * m.matrixWorld.getMaxScaleOnAxis(); if (!isFinite(r) || r > 900) return; items.push([m, c.x, c.y, c.z, r, m.castShadow]); }); }
  const q = G.quality, K = [55, 90, 150][q] ?? 90, SH = [18, 30, 46][q] ?? 30; let t = 0;
  if (sea) sea.visible = false; let soft = false;
  return () => { t = 0; return dt => {
    const c = G.camera.position, film = G.mode === 'cutscene';
    if (sea) { const east = c.x > 112 && c.z < 320, k = east ? smooth(72, 92, c.y) : 0; sea.visible = k > .01; sea.userData.set?.(k); for (const o of airs) if (o !== sea) o.visible = east && Math.hypot(c.x - 300, c.z + 60) < 240; }
    // men more than an arm's length from the lens wear the middle mesh while he walks; films keep every thread
    for (const a of G.actors) { const h = a.human; if (!h) continue; const d = Math.hypot(a.pos.x - c.x, a.pos.y - c.y, a.pos.z - c.z); if (!film && a !== G.player) { h.forceLod = d < 2.6 ? null : d < 9 ? 1 : d < 30 ? 2 : 3; a._far = d > 130; if (a._far !== a._was) { a._was = a._far; a.root.visible = !a._far; } } else { if (h.forceLod != null) h.forceLod = null; if (a._was) { a._was = false; a.root.visible = true; } } }
    if ((t -= dt) > 0) return; t = .35;
    for (const u of lods) u(c);
    if (!soft) for (const o of G.scene.children) if (o.isSprite && o.material.map?.image?.width === 64 && o.material.map.image.getContext) { soft = true; const k = o.material.map.image, x = k.getContext('2d'); x.clearRect(0, 0, 64, 64); for (const [a, b, r] of [[27, 34, 19], [38, 29, 17], [34, 40, 15], [25, 25, 12]]) { const q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, 'rgba(226,232,246,.17)'); q.addColorStop(1, 'rgba(226,232,246,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); } o.material.map.needsUpdate = true; break; } // his breath is a wisp, not a disc
    for (const [m, x, y, z, r, cs] of items) { const d = Math.hypot(x - c.x, y - c.y, z - c.z) - r; m.visible = d < 24 + r * K && (m.name !== 'set:town' || c.z < -140); if (cs) m.castShadow = d < (/^set:/.test(m.name) ? 26 : 12 + Math.min(r, 26) * 3 + (r > 2 ? SH : 0)); }
    for (const o of L.dyn.children) { if (o.isLight) continue; V.copy(o.position); if (!V.x && !V.z && o.children[0]) o.children[0].getWorldPosition(V); const near = Math.hypot(V.x - c.x, V.y - c.y, V.z - c.z) < SH; if (o.userData.near === near) continue; o.userData.near = near; o.traverse(m => { if (!m.isMesh) return; m.userData.cs ??= m.castShadow; m.castShadow = near && m.userData.cs; }); }
    for (const g of roads) for (const m of g.children) { if (!m.isMesh) continue; if (m.userData.cs == null) m.userData.cs = m.castShadow; if (!m.userData.cs) continue; const s = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); m.castShadow = Math.hypot(s.center.x - c.x, s.center.y - c.y, s.center.z - c.z) - s.radius < 4; }
  }; };
}
/** the villages, camps and tambo: everything standing round these points becomes a handful of meshes */
export function foldTowns(L, WD) {
  const P = WD.P, T = G.terrain.group, skip = new Set([T, WD.fort?.group, ...(WD.fort?.airs || [])]), Z = [['tambo', P.tambo, 78], ['weavers', P.weavers, 16], ['serran', P.camp, 34], ['puna', P.puna, 32], ['huaca', P.huaca, 18], ['palace', P.palace, 46], ['town', { x: P.valley.x + 95, z: P.valley.z - 30 }, 90]], used = new Set();
  for (const [n, p, r] of Z) { const roots = L.group.children.filter(o => !skip.has(o) && !used.has(o) && !/^road:/.test(o.name) && (o.position.x || o.position.z) && Math.hypot(o.position.x - p.x, o.position.z - p.z) < r); roots.forEach(o => used.add(o)); try { const g = fold(L, 'set:' + n, roots); if (g) used.add(g); } catch (e) { console.warn('fold', n, e.message); } }
}
void clamp;
