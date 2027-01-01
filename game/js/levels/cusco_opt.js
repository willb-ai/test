// cusco level: what makes a capital affordable. Merges the city set into a few large meshes, gives the heavy fixed pieces a plain cut for the distance,
// and lets one cheap set of hidden casters throw every shadow of the town. Owner: level cusco. Nothing here changes what stands where.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
const V3 = THREE.Vector3, HEAVY = new Set(['pale', 'thatch', 'stone', 'far']), NOCAST = new Set(['pale0', 'water', 'straw', 'glow', 'sand', 'cloth']), nm = o => o.name.replace(/^cz:/, '');
/** merge meshes of one material (same attributes) into world space. Returns the geometry; ranges[i] = [index start, index count] of every part */
function weld(list, ranges) {
  let nv = 0, ni = 0; for (const m of list) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ni), names = Object.keys(list[0].geometry.attributes), arr = {}; for (const k of names) { const a = list[0].geometry.attributes[k]; arr[k] = new a.array.constructor(nv * a.itemSize); }
  let v = 0, i = 0; const p = new V3(), nM = new THREE.Matrix3(); for (const m of list) { const g = m.geometry, n = g.attributes.position.count, E = m.matrixWorld, plain = E.elements[0] === 1 && E.elements[5] === 1 && E.elements[10] === 1, ox = E.elements[12], oy = E.elements[13], oz = E.elements[14]; nM.getNormalMatrix(E);
    for (const k of names) { const a = g.attributes[k], o = v * a.itemSize; arr[k].set(a.array.length === n * a.itemSize ? a.array : a.array.subarray(0, n * a.itemSize), o);
      if (k === 'position') { const q = arr[k]; if (plain) { if (ox || oy || oz) for (let j = o; j < o + n * 3; j += 3) { q[j] += ox; q[j + 1] += oy; q[j + 2] += oz; } } else for (let j = o; j < o + n * 3; j += 3) { p.set(q[j], q[j + 1], q[j + 2]).applyMatrix4(E); q[j] = p.x; q[j + 1] = p.y; q[j + 2] = p.z; } }
      else if (k === 'normal' && !plain) { const q = arr[k], s = a.itemSize, K = q instanceof Int8Array ? 127 : 1; for (let j = o; j < o + n * s; j += s) { p.set(q[j], q[j + 1], q[j + 2]).applyMatrix3(nM).normalize().multiplyScalar(K); q[j] = p.x; q[j + 1] = p.y; q[j + 2] = p.z; } } }
    const flip = E.determinant() < 0, i0 = i; if (g.index) { const s = g.index.array; for (let j = 0; j < g.index.count; j++) idx[i++] = s[j] + v; } else for (let j = 0; j < n; j++) idx[i++] = j + v; if (flip) for (let j = i0; j < i; j += 3) { const t = idx[j]; idx[j] = idx[j + 1]; idx[j + 1] = t; } ranges?.push([i0, i - i0]); v += n; }
  for (const k of names) { const a = list[0].geometry.attributes[k]; out.setAttribute(k, new THREE.BufferAttribute(arr[k], a.itemSize, a.normalized)); } out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}
/** a plain cut of a geometry: vertices fall together on a grid of c metres; faces that vanish are dropped. bare: positions only, for shadows */
export function coarse(g, c, bare = false) {
  const P = g.attributes.position.array, N = g.attributes.normal?.array, ns = g.attributes.normal?.itemSize || 3, K = g.attributes.normal?.normalized ? 127 : 1, I = g.index.array, cell = new Map(), vert = new Map(), pos = [], src = [], idx = [], out = new THREE.BufferGeometry(), id = new Int32Array(P.length / 3).fill(-1), cid = new Int32Array(P.length / 3);
  const at = i => { if (id[i] >= 0) return id[i]; const a = i * 3, k = Math.round(P[a] / c) * 73856093 ^ Math.round(P[a + 1] / c * 1.4) * 19349663 ^ Math.round(P[a + 2] / c) * 83492791; let q = cell.get(k); if (q == null) cell.set(k, q = i); cid[i] = q; if (bare) { let v = vert.get(q); if (v == null) { v = src.length; vert.set(q, v); src.push(i); pos.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); } return id[i] = v; }
    const b = i * ns, o = Math.round(N[b] / K * 1.4) * 49 + Math.round(N[b + 1] / K * 1.4) * 7 + Math.round(N[b + 2] / K * 1.4), kk = q * 400 + o + 180; let v = vert.get(kk); if (v == null) { v = src.length; vert.set(kk, v); src.push(i); pos.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); } return id[i] = v; };
  const seen = new Set(); for (let t = 0; t < I.length; t += 3) { const a = at(I[t]), b = at(I[t + 1]), d = at(I[t + 2]), x = cid[I[t]], y = cid[I[t + 1]], z = cid[I[t + 2]]; if (x === y || y === z || x === z) continue; const u = Math.min(x, y, z), w = Math.max(x, y, z), s = u * 7919 + w * 104729 + (x + y + z); if (seen.has(s)) continue; seen.add(s); idx.push(a, b, d); }
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); if (!bare) for (const k in g.attributes) { if (k === 'position') continue; const a = g.attributes[k], s = a.itemSize, r = new a.array.constructor(src.length * s); src.forEach((i, j) => { for (let q = 0; q < s; q++) r[j * s + q] = a.array[i * s + q]; }); out.setAttribute(k, new THREE.BufferAttribute(r, s, a.normalized)); }
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}
const still = (g, mat, name) => { const m = new THREE.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false; return m; };
/** group static meshes under `root` by material and weld them. Instanced, skinned, animated (userData.keep, update) things are left alone. o:{cell} */
export function weldStatic(root, { cell = 1e9, cast = true } = {}) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), skip = new Set(); root.traverse(o => { if (o.userData.update || o.userData.keep || o.isLOD) o.traverse(q => skip.add(q)); });
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o) || Array.isArray(o.material) || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.morphTargetInfluences || !o.visible) return; const g = o.geometry, A = g.attributes; if (!A.position || Object.values(A).some(a => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute) || (g.drawRange.start || g.drawRange.count !== Infinity)) return;
    if (o.material.userData.toon?.value?.uSway?.value > 0 && !A.aWind) { const p = A.position, w = new Float32Array(p.count); for (let i = 0; i < p.count; i++) w[i] = Math.min(1.4, Math.max(0, p.getY(i) * .14)); g.setAttribute('aWind', new THREE.BufferAttribute(w, 1)); }
    const c = (g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere)).center.clone().applyMatrix4(o.matrixWorld), k = [o.material.uuid, o.castShadow | 0, o.renderOrder, Math.floor(c.x / cell), Math.floor(c.z / cell), ...Object.entries(g.attributes).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([n, a]) => n + a.itemSize + a.array.constructor.name + (a.normalized | 0))].join('|'); (by.get(k) || by.set(k, []).get(k)).push(o); });
  let saved = 0; for (const L of by.values()) { if (L.length < 2) continue; const names = Object.keys(L[0].geometry.attributes); for (const o of L) { const a = {}; for (const n of names) a[n] = o.geometry.attributes[n]; } const m = new THREE.Mesh(weld(L), L[0].material); m.name = 'weld:' + L[0].name; m.castShadow = cast && L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.renderOrder = L[0].renderOrder; m.matrix.copy(inv); m.matrixAutoUpdate = false; for (const o of L) { o.parent.remove(o); } root.add(m); saved += L.length - 1; } return saved;
}
/**
 * The city set. Call once after buildCusco. -> { update(camera position), hide(bool), stats }
 * near cells keep their cut stones exactly as built; beyond, the plain walls of whole wards are one mesh, with the near wards' share switched off.
 */
export function thrift(city, { drop, shade = [] } = {}) {
  const ct = city.group.getObjectByName('cusco'), root = new THREE.Group(); root.name = 'cusco welded'; ct.updateMatrixWorld(true); const any = [], lods = []; for (const c of ct.children) c.isLOD ? lods.push(c) : any.push(c);
  const far = [], cells = [], solid = [], put = m => { root.add(m); return m; }, mats = {}, key = (c, s) => Math.floor(c.x / s) + ',' + Math.floor(c.z / s);
  // ---- fixed pieces
  const by = new Map(); for (const m of any) { const n = nm(m), s = n === 'far' ? 330 : n === 'thatch' ? 260 : n === 'pale' || n === 'stone' ? 170 : 1e9, k = n + '|' + key(m.geometry.boundingSphere.center, s); (by.get(k) || by.set(k, []).get(k)).push(m); mats[n] = m.material; }
  const thin = g => { const P = g.attributes.position.array, I = g.index.array, o = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; if (!drop((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) o.push(I[i], I[i + 1], I[i + 2]); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(o), 1)); return g; };
  for (const [k, L] of by) { const n = k.split('|')[0], g = weld(L); if (drop && (n === 'far' || n === 'thatch' || n === 'lo' || n === 'straw' || n === 'wood')) thin(g); if (!g.index.count) continue; const t = g.index.count / 3; if (!NOCAST.has(n) && n !== 'gold' && n !== 'plaster') solid.push(t > 900 ? coarse(g, n === 'pale' ? 1.3 : .9, true) : g); const full = put(still(g, mats[n], 'cw:' + n)); if (HEAVY.has(n) && t > 1500) { const lo = put(still(coarse(g, n === 'pale' ? 1.1 : n === 'thatch' ? 1.5 : .8), mats[n], 'cw:' + n + ':plain')); far.push({ full, lo, b: g.boundingBox, d: n === 'pale' ? 120 : 75 }); } }
  // ---- cells with a near and a plain version
  const plain = new Map(); for (const L of lods) { const [a, b] = L.levels, o = L.position, c = { x: o.x, y: o.y, z: o.z, near: a.object, on: null, parts: [], wide: L.name.includes('130:') }; a.object.traverse(m => { m.castShadow = false; }); root.add(a.object); a.object.position.copy(o); a.object.updateMatrixWorld(true); a.object.visible = false; cells.push(c);
    for (const m of b.object.children) { const k = nm(m) + '|' + key(o, 210); (plain.get(k) || plain.set(k, []).get(k)).push([m, c]); } }
  for (const [k, L] of plain) { const r = [], g = weld(L.map(q => q[0]), r), m = put(still(g, L[0][0].material, 'cw:' + k.split('|')[0] + ':ward')); solid.push(g); const all = g.index.array.slice(); L.forEach(([, c], i) => c.parts.push({ g, all, r: r[i] })); void m; }
  // ---- the one set of casters
  solid.push(...shade);
  const cm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), groups = new Map(), casters = []; for (const g of solid) { const b = new THREE.BufferGeometry(); b.setAttribute('position', g.attributes.position); b.setIndex(new THREE.BufferAttribute(g.index.array.slice(), 1)); const k = key(g.boundingSphere.center, 230), q = new THREE.Mesh(b); q.updateMatrixWorld(); (groups.get(k) || groups.set(k, []).get(k)).push(q); }
  for (const L of groups.values()) { const g = weld(L), n = g.index.count, m = new THREE.Mesh(g, cm); m.name = 'cw:caster'; m.castShadow = true; m.matrixAutoUpdate = false; m.onBeforeShadow = () => g.setDrawRange(0, n); m.onBeforeRender = () => g.setDrawRange(0, 0); put(m); casters.push(m); }
  ct.parent.add(root); ct.parent.remove(ct);
  // small fixed things outside the chunks: banners, flames
  const road = city.group.parent?.children.find(o => o.name.startsWith('road:')) || city.group.children.find(o => o.name.startsWith('road:')), minor = [];
  if (road) { const add = road.add; road.add = function (...m) { for (const o of m) o.traverse(q => { q.castShadow = false; const n = q.geometry?.index?.count; if (n > 42000) { const g = coarse(q.geometry, .09); q.geometry.dispose(); q.geometry = g; } }); return add.apply(this, m); }; road.traverse(m => { m.castShadow = false; }); } // paving throws nothing worth a second drawing
  const D = [34, 46, 70][G.quality ?? 1], api = { root, cells, casters, far, hidden: false,
    /** welded props of a group are only drawn within `far` metres of the eye */
    near(group, far) { group.updateMatrixWorld(true); for (const m of group.children) { const b = new THREE.Box3().setFromObject(m), q = { m, b, far }; if (!b.isEmpty()) minor.push(q); } },
    update(c) { for (const q of minor) q.m.visible = q.b.distanceToPoint(c) < q.far; if (api.hidden) return; for (const m of casters) m.visible = Math.hypot(m.geometry.boundingSphere.center.x - c.x, m.geometry.boundingSphere.center.z - c.z) < m.geometry.boundingSphere.radius + 200; for (const f of far) { const d = Math.hypot(Math.max(f.b.min.x - c.x, 0, c.x - f.b.max.x), Math.max(f.b.min.y - c.y, 0, c.y - f.b.max.y), Math.max(f.b.min.z - c.z, 0, c.z - f.b.max.z)), n = d < f.d * (f.full.visible ? 1.06 : 1); f.full.visible = n; f.lo.visible = !n; }
      for (const q of cells) { const d = Math.hypot(q.x - c.x, (q.y - c.y) * .8, q.z - c.z), n = d < D * (q.on ? 1.08 : 1) + (q.wide ? 24 : 0); if (n === q.on) continue; q.on = n; q.near.visible = n; for (const p of q.parts) { const a = p.g.index; if (n) a.array.fill(0, p.r[0], p.r[0] + p.r[1]); else a.array.set(p.all.subarray(p.r[0], p.r[0] + p.r[1]), p.r[0]); a.addUpdateRange(p.r[0], p.r[1]); a.needsUpdate = true; } } },
    /** a welded group that arrives late (the dead carried into the square): plain shadow, plain cut beyond `d` metres */
    adopt(group, c = .09, d = 30) { if (group.userData.thrifty) return; group.userData.thrifty = true; group.updateMatrixWorld(true); const all = []; group.traverse(m => { if (m.isMesh && m.geometry.index) all.push(m); }); const parts = []; for (const m of all) { m.castShadow = false; if (m.geometry.index.count < 9000) continue; const g = m.geometry, P = g.attributes.position.array, I = g.index.array, cut = new Map(); for (let i = 0; i < I.length; i += 3) { const k = Math.floor(P[I[i] * 3] / 15); (cut.get(k) || cut.set(k, []).get(k)).push(I[i], I[i + 1], I[i + 2]); }
        for (const ix of cut.values()) { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); const own = coarse(h, .004), lo = coarse(h, c), sh = coarse(h, c * 1.8, true), full = still(own, m.material, m.name), plainM = still(lo, m.material, m.name + ':plain'), n = sh.index.count, cs = new THREE.Mesh(sh, cm); cs.castShadow = true; cs.matrixAutoUpdate = false; cs.onBeforeShadow = () => sh.setDrawRange(0, n); cs.onBeforeRender = () => sh.setDrawRange(0, 0); m.parent.add(full, plainM, cs); own.computeBoundingBox(); far.push({ full, lo: plainM, b: own.boundingBox, d }); parts.push(full); }
        m.parent.remove(m); } return parts.length; },
    hide(b) { api.hidden = b; root.visible = !b; },
    stats: () => ({ full: far.map(f => [f.full.name, f.full.geometry.index.count / 3 | 0, f.lo.geometry.index.count / 3 | 0]), casters: casters.map(m => m.geometry.index.count / 3 | 0), wards: plain.size, cells: cells.length }) };
  return api;
}
/**
 * The two great halls as built carry their light in vertex colour. Here: cane that faced the sky is turned to face the floor, the light is opened up, and gold is moved from red to gold.
 * k: gain on stone and cloth
 */
export function halls(city) {
  const D = new THREE.Color(); void D; for (const [name, k, warm] of [['hall of the dead', 2.1, .030], ['casana', 1.35, .012]]) { const h = city.group.getObjectByName(name); if (!h) continue; h.traverse(m => {
    if (!m.isMesh || !/inner/.test(m.name)) return; const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, q = C.array, s = C.itemSize, top = C.normalized ? (q instanceof Uint8Array ? 255 : 65535) : 1, cl = v => top === 1 ? v : Math.max(0, Math.min(top, Math.round(v * top))), gold = /Gold/.test(m.name), cane = /Cloth/.test(m.name);
    for (let i = 0; i < P.count; i++) { let r = q[i * s] / top, a = q[i * s + 1] / top, b = q[i * s + 2] / top; const y = P.getY(i);
      if (cane && y > 12) { if (N.getY(i) > 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); const f = warm * (1.25 - (y - 12) / 22) * (.75 + .5 * ((i * 7919) % 97) / 97); r = Math.max(r * k, f * 1.5); a = Math.max(a * k, f * .86); b = Math.max(b * k, f * .5); }
      else if (gold) { const l = Math.max(r, a, b) * k; r = l * 1.05; a = Math.max(a * k, l * .8); b = Math.max(b * k, l * .42); } else { r *= k; a *= k; b *= k * 1.06; }
      q[i * s] = cl(r); q[i * s + 1] = cl(a); q[i * s + 2] = cl(b); } C.needsUpdate = true; N.needsUpdate = true;
    if (cane) { const I = g.index.array, p = P.array, w = P.itemSize; for (let t = 0; t < g.index.count; t += 3) { const a = I[t] * w, b = I[t + 1] * w, c = I[t + 2] * w; if (p[a + 1] < 12 || p[b + 1] < 12 || p[c + 1] < 12) continue; if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) > 0) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } } g.index.needsUpdate = true; } }); }
}

/** a welded heap of small wares: finer detail than any eye at three metres needs is folded away, and its shadow comes from a rough copy */
export function thin(root, c = .022, over = 15000) {
  const cm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const m of [...root.children]) { if (!m.isMesh || !m.geometry.index || m.geometry.index.count / 3 < over) continue; const n0 = m.geometry.index.count / 3; m.updateMatrixWorld(); m.geometry = coarse(m.geometry, c); if (m.castShadow) { m.castShadow = false; const sh = coarse(m.geometry, .11, true), n = sh.index.count, q = new THREE.Mesh(sh, cm); q.castShadow = true; q.matrix.copy(m.matrix); q.matrixAutoUpdate = false; q.onBeforeShadow = () => sh.setDrawRange(0, n); q.onBeforeRender = () => sh.setDrawRange(0, 0); q.name = 'wares shadow'; root.add(q); } m.name += ' thin ' + n0; }
}
