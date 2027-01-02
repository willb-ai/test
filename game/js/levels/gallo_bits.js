// GALLO, the small things: shells, a toy balance, a ball of yarn, the cut in the sand, the tide that takes it. Used only by gallo.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp } from '../core/ctx.js';
import { noise2 } from '../core/noise.js';
import { mat, tex } from '../render/materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R = rng(1527), rr = (a, b) => a + (b - a) * R();
const M = (color, o = {}) => mat({ color, rough: 0.7, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
const G0 = {}; const geo = (k, f) => G0[k] || ((G0[k] = f()).userData.shared = true, G0[k]);
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);

/** mussels and limpets crusted on rock, blue-black and wet */
export function shellClump(n = 9) {
  const g = new THREE.Group(), sh = geo('mussel', () => { const s = new THREE.SphereGeometry(1, 9, 7); s.scale(0.5, 0.34, 1); return s; }), cone = geo('limpet', () => new THREE.ConeGeometry(1, 0.7, 9));
  const dark = M('#161d2a', { rough: 0.28 }), blue = M('#27364e', { rough: 0.32 }), pale = M('#9c9a86', { rough: 0.6 });
  for (let i = 0; i < n; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 0.3, s = rr(0.045, 0.085), m = mesh(sh, i % 3 ? dark : blue, Math.cos(a) * r, s * 0.25, Math.sin(a) * r); m.scale.setScalar(s); m.rotation.set(rr(-0.5, 0.5), rr(0, 6.28), rr(-0.4, 0.4)); g.add(m); }
  for (let i = 0; i < 4; i++) { const a = rr(0, 6.28), r = 0.18 + R() * 0.2, m = mesh(cone, pale, Math.cos(a) * r, 0.01, Math.sin(a) * r); m.scale.setScalar(rr(0.03, 0.05)); g.add(m); }
  return g;
}
/** Spondylus: the thorny oyster, red as meat, spined, white at the lip. One merged shell + its lip. */
const sponGeo = () => geo('spon', () => { const parts = [], b = new THREE.SphereGeometry(1, 14, 9), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rib = 1 + 0.07 * Math.sin(a * 14); p.setXYZ(i, x * rib, y * 0.42 * (1 + 0.3 * (1 - Math.abs(y))), z * rib * 0.92); } parts.push(b);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.35 + (i % 4) * 0.17, c = new THREE.ConeGeometry(0.07, 0.55, 5); c.translate(0, 0.27, 0); c.scale(0.7 + (i % 3) * 0.25, 0.7 + (i % 3) * 0.25, 0.7 + (i % 3) * 0.25); c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * r * 1.1, 0, -Math.cos(a) * r * 1.1))); c.translate(Math.cos(a) * r, 0.3 * (1 - r * r * 0.6), Math.sin(a) * r); parts.push(c); }
  const g = mergeGeometries(parts.map(q => q.index ? q.toNonIndexed() : q)); g.computeVertexNormals(); return g; });
const lipGeo = () => geo('sponlip', () => { const b = new THREE.SphereGeometry(0.93, 12, 7); b.scale(1, 0.34, 0.92); b.translate(0, -0.1, 0); return b; });
export function spondylus(s = 0.11, color = '#c22f24') { const g = new THREE.Group(); g.add(mesh(sponGeo(), M(color, { rough: 0.45 })), mesh(lipGeo(), M('#f1e3d0', { rough: 0.5 }))); g.scale.setScalar(s); return g; }
/** a heap of shells in a shallow basket: what the raft was full of (3 draw calls) */
export function shellHeap(n = 26, r = 0.42) {
  const g = new THREE.Group(); g.add(mesh(lathe([[0, 0], [r * 0.8, 0], [r * 1.05, 0.2], [r, 0.2], [r * 0.74, 0.04], [0, 0.03]], 20), mat({ color: '#b9a06a', map: tex.get('thatch'), rough: 0.9 })));
  const A = new THREE.InstancedMesh(sponGeo(), M('#ffffff', { rough: 0.45 }), n), L = new THREE.InstancedMesh(lipGeo(), M('#f1e3d0', { rough: 0.5 }), n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i / n) * r * 0.82; o.position.set(Math.cos(a) * q, 0.1 + 0.16 * (1 - q / r), Math.sin(a) * q); o.rotation.set(rr(-0.6, 0.6), rr(0, 6), rr(-0.6, 0.6)); o.scale.setScalar(rr(0.07, 0.11)); o.updateMatrix(); A.setMatrixAt(i, o.matrix); L.setMatrixAt(i, o.matrix); A.setColorAt(i, c.set(i % 5 === 0 ? '#ece4d6' : i % 3 ? '#c22f24' : '#a4231f')); }
  A.castShadow = A.receiveShadow = true; g.add(A, L); return g;
}
/** the toy-sized balance: a rod, two little pans of beaten gold on threads, a bag of stone weights */
export function balance(s = 1) {
  const g = new THREE.Group(), wood = M('#5a3a22'), gold = mat({ color: '#e3b23c', metal: 'gold', rough: 0.3 }), thread = M('#d9cdb0'), T = new THREE.Group();
  const beam = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), wood, 0, 0.2, 0); beam.rotation.z = Math.PI / 2; T.add(beam); T.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.09, 5), thread, 0, 0.245, 0));
  for (const sx of [-1, 1]) { const pan = mesh(lathe([[0, 0], [0.03, 0.002], [0.05, 0.014], [0.052, 0.016], [0.03, 0.006], [0, 0.004]], 14), gold, sx * 0.14, 0.06 + sx * 0.012, 0); T.add(pan); for (let i = 0; i < 3; i++) { const a = i * 2.09, x = sx * 0.14 + Math.cos(a) * 0.048, z = Math.sin(a) * 0.048, m = mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.135, 4), thread, (x + sx * 0.14) / 2, 0.135 + sx * 0.006, z / 2); m.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); T.add(m); } }
  T.rotation.z = 0.08; g.add(T); for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(0.008 + i * 0.002, 7, 5), M('#3b3a3c', { rough: 0.5 }), -0.1 + i * 0.03, 0.01, 0.09));
  g.scale.setScalar(s); g.userData.beam = T; return g;
}
/** ball of cotton yarn; k = how much is left (1 whole .. 0.25 the heart of it) */
export function yarn(k = 1) {
  const g = new THREE.Group(), c = M('#e9dfc6', { rough: 0.95 }), d = M('#c9bb98', { rough: 0.95 }), r = 0.075 * (0.45 + 0.55 * k);
  g.add(mesh(new THREE.SphereGeometry(r, 14, 10), c)); for (let i = 0; i < 9; i++) { const t = mesh(new THREE.TorusGeometry(r * 1.01, r * 0.05, 4, 22), i % 2 ? c : d); t.rotation.set(i * 0.7, i * 1.9, i * 0.4); g.add(t); }
  return g;
}
/** a steel morion upside down on three stones, something grey turning over in it */
export function helmetPot() {
  const g = new THREE.Group(), st = mat({ color: '#8d949a', metal: 'steel', rough: 0.45 }), bowl = mesh(lathe([[0, 0], [0.09, 0.02], [0.15, 0.1], [0.17, 0.2], [0.24, 0.22], [0.16, 0.21], [0.14, 0.11], [0.08, 0.04], [0, 0.03]], 16), st, 0, 0.16, 0); g.add(bowl);
  g.add(mesh(new THREE.CircleGeometry(0.15, 14).rotateX(-Math.PI / 2), M('#6e6a55', { rough: 0.25 }), 0, 0.345, 0)); const hide = mesh(new THREE.SphereGeometry(0.07, 8, 6), M('#5b4632'), 0.03, 0.34, 0.02); hide.scale.set(1.4, 0.35, 0.9); g.add(hide);
  for (let i = 0; i < 3; i++) { const s = mesh(new THREE.DodecahedronGeometry(0.09, 1), M('#2c2f2c', { rough: 0.9 }), Math.cos(i * 2.09) * 0.17, 0.06, Math.sin(i * 2.09) * 0.17); s.scale.y = 0.8; g.add(s); }
  return g;
}
/** folded bale of cumbi cloth, the most saturated thing on the sea */
export function bale(color = '#c8202c', w = 0.8) {
  const g = new THREE.Group(), map = tex.get('cumbi'); for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(w - i * 0.03, 0.09, 0.52 - i * 0.02, 6, 1, 4), p = b.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) + 0.012 * Math.sin(p.getX(j) * 9 + i) + 0.01 * Math.cos(p.getZ(j) * 11)); b.computeVertexNormals(); const m = mesh(b, mat({ color: i % 2 ? color : '#ffffff', map, rough: 0.85 }), 0, 0.05 + i * 0.09, 0); m.rotation.y = (i % 2 ? 1 : -1) * 0.04; g.add(m); }
  return g;
}
/** a length of drift log to sit on, d metres high, lying across whoever faces +Z */
export function stump(d = 0.42) {
  const g = geo('stump', () => { const c = new THREE.CylinderGeometry(0.5, 0.46, 2.3, 16, 7), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * noise2(a * 1.4 + 4, y * 1.7) + 0.05 * Math.sin(a * 5 + y * 2); p.setXYZ(i, x * k, y + 0.05 * Math.sin(a * 3) * Math.sign(y), z * k); } c.computeVertexNormals(); c.rotateZ(Math.PI / 2); return c; });
  const m = mesh(g, mat({ color: '#8b8272', map: tex.get('bark'), rough: 0.9 })); m.scale.set(1, d, d); m.position.y = 0; const o = new THREE.Group(); m.position.y = d * 0.46; o.add(m); return o;
}
/** maize tipped out on wet sand */
export function maizeSpill(n = 150) {
  const g = geo('kernelcob', () => { const c = new THREE.CapsuleGeometry(0.022, 0.13, 3, 7); c.rotateZ(Math.PI / 2); return c; }), im = new THREE.InstancedMesh(g, M('#e0b63c', { rough: 0.6 }), n), o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { const a = rr(0, 6.28), r = Math.pow(R(), 0.7) * 1.5; o.position.set(Math.cos(a) * r * 1.5, 0.02 + 0.22 * Math.max(0, 1 - r * 1.6), Math.sin(a) * r); o.rotation.set(rr(-0.3, 0.3), rr(0, 6.28), rr(-0.3, 0.3)); o.scale.setScalar(rr(0.8, 1.3)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(['#e0b63c', '#c9952c', '#f0d46a', '#7c2a26'][i % 4])); }
  im.castShadow = true; im.receiveShadow = true; return im;
}

/** THE LINE. One stroke along X at z0, grown by extend(x). A dark wet cut with a thrown-up lip on each side. */
export function createLine(z0, yAt) {
  const MAX = 240, pos = new Float32Array(MAX * 6 * 3), colr = new Float32Array(MAX * 6 * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); { const nn = new Float32Array(MAX * 18); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); }
  const idx = []; for (let i = 0; i < MAX - 1; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j, b = a + 6; idx.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(idx); g.setDrawRange(0, 0);
  const m = new THREE.Mesh(g, mat({ color: '#ffffff', vertexColors: true, rough: 0.95, unique: true })); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2;
  // cross-section: lip, wall, floor, floor, wall, lip  (z offset, height, shade)
  const SEC = [[-0.25, 0.0, 0.95], [-0.125, 0.05, 1.5], [-0.06, 0.004, 0.10], [0.06, 0.002, 0.07], [0.125, 0.045, 1.4], [0.25, 0.0, 0.95]], base = new THREE.Color('#77786a');
  const L = { mesh: m, z: z0, x0: null, x1: null, n: 0, cols: [], extra: [],
    get length() { return L.x0 == null ? 0 : L.x1 - L.x0; },
    /** grow the cut to reach x (only ever outward from where it started) */
    extend(x) { if (L.x0 == null) { L.x0 = L.x1 = x; L.dir = 0; push(x); return true; } if (!L.dir) { if (Math.abs(x - L.x0) < 0.12) return false; L.dir = Math.sign(x - L.x0); } let grew = false; const STEP = 0.11; if (L.dir > 0) while (x - L.x1 >= STEP && L.n < MAX) { L.x1 += STEP; push(L.x1); grew = true; } else while (L.x0 - x >= STEP && L.n < MAX) { L.x0 -= STEP; push(L.x0); grew = true; } return grew; },
    /** the sea takes it: k 0..1 from the west end */
    wash(k) { const c = g.attributes.color; for (let i = 0; i < L.n; i++) { const t = L.cols[i], f = clamp((k * 1.25 - t) * 4); for (let j = 0; j < 6; j++) { const s = lerp(SEC[j][2], 0.93, f); c.setXYZ(i * 6 + j, base.r * s, base.g * s, base.b * s); pos[(i * 6 + j) * 3 + 1] = L.ys[i] + SEC[j][1] * (1 - f) * L.w[i] + 0.012; } } c.needsUpdate = true; g.attributes.position.needsUpdate = true; },
    ys: [], w: [], xs: [],
  };
  function push(x) { const i = L.n++, w = 0.8 + 0.35 * noise2(x * 2.1, 7.7), wob = 0.018 * noise2(x * 1.3, 2.2), y = yAt(x, z0); L.ys[i] = y; L.w[i] = w; L.xs[i] = x; L.cols[i] = R(); for (let j = 0; j < 6; j++) { const k = (i * 6 + j) * 3, s = SEC[j]; pos[k] = x; pos[k + 1] = y + s[1] * w + 0.012; pos[k + 2] = z0 + wob + s[0] * w * (1 + 0.25 * noise2(x * 5 + j, 1.1)); const sh = s[2] * (0.92 + 0.12 * noise2(x * 7, j)); colr[k] = base.r * sh; colr[k + 1] = base.g * sh; colr[k + 2] = base.b * sh; } if (L.dir < 0) resort(); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, Math.max(0, (L.n - 1) * 30)); }
  // growing westward: keep the strip ordered by x so the ribbon never folds back
  function resort() { const n = L.n, ord = [...Array(n).keys()].sort((a, b) => L.xs[a] - L.xs[b]); if (ord.every((v, i) => v === i)) return; const p2 = pos.slice(0, n * 18), c2 = colr.slice(0, n * 18), pick = a => ord.map(i => a[i]); ord.forEach((src, dst) => { pos.set(p2.subarray(src * 18, src * 18 + 18), dst * 18); colr.set(c2.subarray(src * 18, src * 18 + 18), dst * 18); }); L.ys = pick(L.ys); L.w = pick(L.w); L.xs = pick(L.xs); L.cols = pick(L.cols); }
  return L;
}
/** a sheet of spent wave that creeps up the sand: set(k) 0 = at the sea, 1 = over the line */
export function createTide(x, zSea, zTop, w, yAt) {
  const g = new THREE.PlaneGeometry(w, 1, 48, 10); g.rotateX(-Math.PI / 2); const base = g.attributes.position.array.slice(), m = new THREE.Mesh(g, mat({ color: '#9fb59a', rough: 0.08, transparent: true, opacity: 0.55, unique: true })); m.renderOrder = 3; m.frustumCulled = false;
  const T = { mesh: m, k: 0, set(k, t = 0) { T.k = k; const p = g.attributes.position, reach = lerp(zSea, zTop, k); for (let i = 0; i < p.count; i++) { const bx = base[i * 3], v = base[i * 3 + 2] + 0.5, px = x + bx, lobe = 0.9 * noise2(px * 0.16, t * 0.25) + 0.35 * noise2(px * 0.6, t * 0.4 + 3), z = lerp(zSea - 2, reach + lobe, v); p.setXYZ(i, px, yAt(px, z) + 0.02 + 0.015 * v, z); } p.needsUpdate = true; } };
  T.set(0); return T;
}
/** thin rain thread falling from a leaf tip into a pool: marks the place to fill the helmet */
export function dripLeaf() {
  const g = new THREE.Group(), leaf = new THREE.PlaneGeometry(0.75, 2.3, 4, 10), p = leaf.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 1.15, x = p.getX(i), t = y / 2.3; p.setXYZ(i, x * Math.sin(Math.PI * clamp(t * 0.92 + 0.08)) * 1.1, 2.05 + 0.5 * Math.sin(t * 2.3) - Math.abs(x) * 0.5 * t, -t * 1.5); } leaf.computeVertexNormals();
  const lm = mat({ color: '#2f7a3c', rough: 0.35, double: true, wind: 0.15 }); for (let i = 0; i < 3; i++) { const m = mesh(leaf, lm); m.rotation.y = -0.5 + i * 0.5; m.scale.setScalar(1 - i * 0.12); g.add(m); }
  const stem = mesh(new THREE.CylinderGeometry(0.035, 0.06, 2.1, 6), M('#3c5a2c'), 0, 1.05, 0.05); g.add(stem);
  const thread = mesh(new THREE.CylinderGeometry(0.006, 0.01, 1.45, 5), mat({ color: '#d6efe6', rough: 0.05, transparent: true, opacity: 0.55 }), 0, 0.75, -1.48); thread.castShadow = false; g.add(thread); g.userData.drip = new THREE.Vector3(0, 0.05, -1.48); return g;
}
