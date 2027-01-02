// PUNA, the places. One map: the mainland coast to the south (+Z) with the embarkation beach and Tumbes (alive in 1528, ash in 1532,
// the same streets), the strait, and Puna to the north (-Z) with the village of El Estero and the camp (arenaPunaNight). Used only by puna.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2 } from '../core/noise.js';
import { mat, tex } from '../render/materials.js';
import * as P from '../world/props.js';
import * as M from '../world/monuments.js';
import { fountain } from '../world/inca.js';
import { arenaPunaNight } from '../world/arenas.js';
import { createWeapon } from '../chars/weapons.js';

const PI = Math.PI;
export const PLAN = arenaPunaNight.plan({ x: 0, y: 0, z: -250, ry: 0 });
/** Tumbes: local +Z looks down the street to the sea (world -Z) */
export const TUM = { x: 60, z: 375, y: 3.2, ry: PI };
export const EMB = { x: -250, z: 262 };
export const EST = { x: -222, z: -264 };
export const shoreM = x => 252 + 9 * Math.sin(x * 0.013 + 1) + 5 * Math.sin(x * 0.041) + 4 * noise2(x / 30, 2.2);
export const shoreP = x => -223 + 4.5 * Math.sin(x / 23) + 3 * noise2(x / 17, 3);
const townK = (x, z) => 1 - smooth(74, 104, Math.hypot(x - TUM.x, z - TUM.z));
function base(x, z) {
  const n = fbm(x / 40, z / 40, 4), n2 = noise2(x / 9, z / 9);
  if (z > 0) {
    const dm = z - shoreM(x); if (dm < 0) return Math.max(-9, dm * 0.075 - 0.05 + 0.04 * n2 * Math.min(1, -dm / 8));
    let h = 0.085 * Math.min(dm, 26) + 0.45 * smooth(20, 34, dm) + 0.55 * smooth(30, 62, dm) + 0.35 * n * smooth(40, 90, dm) + 0.05 * n2 * smooth(6, 20, dm);
    h += 34 * smooth(150, 300, dm) * (0.55 + 0.5 * n) + 7 * Math.exp(-(((x + 118) / 34) ** 2)) * smooth(2, 34, dm) * (0.8 + 0.3 * n2);
    return lerp(h, TUM.y, townK(x, z));
  }
  const dp = shoreP(x) - z; if (dp < 0) return Math.max(-9, dp * 0.085 - 0.1);
  const flat = 1 - smooth(34, 52, Math.hypot(x - EST.x, z - EST.z));
  return lerp(Math.min(0.09 * dp, 1.15 + 0.4 * n + 0.1 * n2) + 6 * smooth(48, 110, dp) * (0.7 + 0.5 * n), Math.min(0.09 * dp, 1.25), flat);
}
export const height = (x, z) => PLAN.height(x, z, base(x, z));
const streetK = (x, z) => { const a = -(x - TUM.x), b = -(z - TUM.z); return Math.max(smooth(5.5, 3.2, Math.abs(a)) * smooth(64, 56, Math.abs(b + 0)), smooth(5.5, 3.2, Math.abs(b)) * smooth(56, 48, Math.abs(a))) * (b > -36 ? 1 : 0); };
function splat(x, z, h, sl, n) {
  const o = {};
  if (z > 0) { const dm = z - shoreM(x), t = townK(x, z); o.grass = 0; o.sand = smooth(46, 24, dm); o.dirt = Math.max(t * 0.85, smooth(30, 56, dm) * (0.4 + 0.3 * n)); o.dry = smooth(50, 90, dm) * (1 - t) * (0.55 + 0.4 * n); o.path = streetK(x, z) * 0.9; }
  else { const dp = shoreP(x) - z; o.grass = 0; o.sand = 1; o.dirt = smooth(30, 60, dp) * (0.5 + 0.4 * n); o.dry = 0; }
  return PLAN.splat(x, z, h, sl, n, o);
}
export const terrain = {
  ...PLAN.terrainOpts, size: 1000, segments: 512, height, splat, palette: 'coast', grass: false,
  water: { level: 0, waves: 0.75, color: '#c2562a', shallow: '#e08a3c', deep: '#3a1c4e', foam: 0.3 },
  far: [{ kind: 'jungle', dir: PI, arc: 1.5, height: 0.4 }, { kind: 'hills', dir: 0, arc: 1.5, height: 0.7 }, { kind: 'sea' }],
};
/** water colours by hour */
export const SEA = { gold: ['#d07a3a', '#f0b060', '#4a2a5a'], day: ['#2a8aa8', '#7fd0c4', '#143a7a'], sunset: ['#d4501e', '#ff9a3a', '#3a1650'], dusk: ['#5a2e58', '#b0563c', '#1a1040'], night: ['#06222e', '#0a1c24', '#02081a'], ash: ['#4a5560', '#7a8488', '#1c2430'], noon: ['#3a7e98', '#9cc8b8', '#1c3a68'] };
const _c = new THREE.Color(); const setC = (u, hex) => { if (!u) return; _c.set(hex); const v = u.value; if (v.isColor) v.copy(_c); else if (v.isVector3 || v.isVector4) { v.x = _c.r; v.y = _c.g; v.z = _c.b; } };
export function sea(name) { const c = SEA[name]; if (!c) return; G.terrain?.group.traverse(o => { const u = o.material?.uniforms; if (u?.wMid) { setC(u.wMid, c[0]); setC(u.wShal, c[1]); setC(u.wDeep, c[2]); } }); }

// ------------------------------------------------------------------ static set: a group in its own frame, with colliders and plants that can be switched off
const SIG = g => Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize).join('|') + (g.index ? 'i' : '');
/** merge plain static meshes under root by material: hundreds of props, a handful of draw calls */
export function bake(root, cell = 0) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry?.attributes?.position || o.userData.keep || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return; const mt = o.material; if (mt.transparent || /flame|steam|pool|glow|water|air/i.test(o.name + mt.name)) return; for (let q = o; q && q !== root; q = q.parent) if (!q.visible || q.userData.keep) return; let gm = o.geometry; if (gm.index) gm = gm.toNonIndexed(); if (Object.values(gm.attributes).some(a => a.isInterleavedBufferAttribute)) return; let cl = ''; if (cell && gm.attributes.position.count > 900) { gm.boundingSphere || gm.computeBoundingSphere(); v.copy(gm.boundingSphere.center).applyMatrix4(o.matrixWorld).applyMatrix4(inv); cl = Math.round(v.x / cell) + ',' + Math.round(v.z / cell); } const k = cl + mt.uuid + '#' + SIG(gm) + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : ''); (by.get(k) || by.set(k, []).get(k)).push([o, gm]); });
  for (const list of by.values()) {
    if (list.length < 2) continue; const g0 = list[0][1], names = Object.keys(g0.attributes), tot = list.reduce((s, [, g]) => s + g.attributes.position.count, 0), out = {}; for (const nm of names) out[nm] = new Float32Array(tot * g0.attributes[nm].itemSize);
    let off = 0; for (const [o, g] of list) { m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4); const n = g.attributes.position.count; for (const nm of names) { const a = g.attributes[nm], s = a.itemSize, dst = out[nm]; if (nm === 'position' || nm === 'normal') for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i); if (nm === 'position') v.applyMatrix4(m4); else v.applyMatrix3(n3).normalize(); dst[(off + i) * 3] = v.x; dst[(off + i) * 3 + 1] = v.y; dst[(off + i) * 3 + 2] = v.z; } else for (let i = 0; i < n * s; i++) dst[off * s + i] = a.array[i]; } off += n; }
    const ng = new THREE.BufferGeometry(); for (const nm of names) ng.setAttribute(nm, new THREE.BufferAttribute(out[nm], g0.attributes[nm].itemSize)); ng.computeBoundingSphere(); ng.computeBoundingBox(); const o0 = list[0][0], mm = new THREE.Mesh(ng, o0.material); mm.castShadow = o0.castShadow; mm.receiveShadow = o0.receiveShadow; mm.name = 'baked:' + o0.name; mm.userData.keep = true; root.add(mm); for (const [o] of list) o.removeFromParent();
  }
  return root;
}
/** clay walls throw the shadow of their colliders: a few hundred triangles in the shadow maps instead of a third of a million */
function casters(S, heavy = 4000) {
  const geos = []; for (const q of S.cols) { if (q.type === 'cyl' || q.ramp || q.h < 0.8 || q.w < 0.3) continue; const ins = Math.min(0.34, q.w * 0.22, q.d * 0.22), g = new THREE.BoxGeometry(q.w - ins * 2, q.h, q.d - ins * 2).toNonIndexed(); g.rotateY((q.ry || 0)); g.translate(q.x, q.y + q.h / 2 - 0.3, q.z); geos.push(g); } if (!geos.length) return;
  const n = geos.reduce((a, g) => a + g.attributes.position.count, 0), P3 = new Float32Array(n * 3); let o = 0; for (const g of geos) { P3.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(S.ry).setPosition(S.x, S.y, S.z).invert()); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.name = 'caster'; m.renderOrder = -5; m.castShadow = true; m.userData.keep = true; S.g.traverse(k => { if (k.isMesh && k.castShadow && k.geometry.attributes.position?.count > heavy && /adobe|paint|temple|mon:/i.test(k.name + (k.material.name || ''))) k.castShadow = false; }); S.g.add(m);
}
/** one small ornament, merged */
const bake1 = d => { d.traverse(o => { o.userData.keep = false; }); bake(d); return d; };
export class Scene {
  constructor(name, x, z, ry = 0, y = 0) { this.name = name; this.x = x; this.z = z; this.y = y; this.ry = ry; this.c = Math.cos(ry); this.s = Math.sin(ry); this.g = new THREE.Group(); this.g.name = 'set:' + name; this.g.position.set(x, y, z); this.g.rotation.y = ry; this.cols = []; this.live = []; this.plants = []; this.grown = []; this.marks = {}; this.isOn = true; }
  W(x, z, y = 0) { return { x: this.x + x * this.c + z * this.s, y: this.y + y, z: this.z - x * this.s + z * this.c }; }
  yaw(a) { return a + this.ry; }
  gy(x, z) { const w = this.W(x, z); return (G.terrain ? G.terrain.heightAt(w.x, w.z) : 0) - this.y; }
  add(o, x = 0, y = null, z = 0, ry = 0) { o.position.set(x, y ?? this.gy(x, z), z); o.rotation.y = ry; this.g.add(o); return o; }
  /** place an object that carries userData.colliders */
  put(o, x = 0, z = 0, ry = 0, y = null, col = true) { const Y = y ?? this.gy(x, z); this.add(o, x, Y, z, ry); if (col) { const c = Math.cos(ry), s = Math.sin(ry); for (const q of o.userData.colliders || []) this.col({ ...q, x: x + q.x * c + q.z * s, y: Y + (q.y || 0), z: z - q.x * s + q.z * c, ry: (q.ry || 0) + ry }); } for (const [n, a] of Object.entries(o.userData.anchors || {})) { const c = Math.cos(ry), s = Math.sin(ry); for (const q of [].concat(a)) (this.marks[n] ||= []).push({ ...this.W(x + q.x * c + q.z * s, z - q.x * s + q.z * c, Y + (q.y || 0)), yaw: this.yaw((q.yaw || 0) + ry) }); } return o; }
  col(q) { const w = this.W(q.x, q.z, q.y || 0); this.cols.push({ ...q, ...w, ry: (q.ry || 0) + this.ry }); }
  mark(n, x, z, yaw = 0, y = null) { const m = { ...this.W(x, z, y ?? this.gy(x, z)), yaw: this.yaw(yaw) }; (this.marks[n] ||= []).push(m); return m; }
  at(n, i = 0) { const a = this.marks[n]; return a ? a[i % a.length] : { ...this.W(0, 0), yaw: 0 }; }
  plant(kind, x, z, o = {}) { const w = this.W(x, z); this.plants.push([kind, w.x, w.z, o]); }
  on(v = true) { if (v === this.isOn && (v ? this.live.length || !this.cols.length : true) && (v ? this.grown.length || !this.plants.length : true)) return this; this.isOn = v; this.g.visible = v; if (v) { if (!this.live.length) this.live = this.cols.map(q => q.type === 'cyl' ? G.world.addCyl(q) : G.world.addBox(q)); if (!this.grown.length) this.grown = this.plants.map(([k, x, z, o]) => G.flora.place(k, x, z, o)).filter(Boolean); } else { for (const c of this.live) G.world.remove(c); this.live = []; for (const h of this.grown) h.remove(); this.grown = []; } return this; }
}
const box = (w, h, d, o) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 2, 2, 2), mat(o));
const shadow = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
/** a cloth strung between points, sagging: awning (flat) or hanging (vertical) */
export function cloth(w, len, color, { sag = 0.5, hang = false, texName = 'cloth', wind = 0.25, rep = [2, 3] } = {}) {
  const g = new THREE.PlaneGeometry(w, len, 8, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, y = p.getY(i) / len; if (hang) { p.setZ(i, 0.12 * Math.sin(x * 9 + y * 5) * (0.5 - y)); } else { p.setZ(i, -sag * (1 - 4 * y * y) * (0.7 + 0.6 * x * x) + 0.05 * Math.sin(x * 14)); } } g.computeVertexNormals(); if (!hang) g.rotateX(-PI / 2); else g.translate(0, -len / 2, 0);
  let map = null; try { map = tex.get(texName, { repeat: rep, color }); } catch { map = null; } const m = new THREE.Mesh(g, mat({ color, map, double: true, rough: 0.9, wind, translucent: true })); m.castShadow = true; m.receiveShadow = true; m.userData.keep = true; return m;
}
const canvasTex = (w, h, draw) => { const t = tex.canvas(w, h, draw); return t; };
/** a little red bird in clay-frieze squares, painted */
function birdDecal(color = '#c8281a', n = 4) {
  const B = ['....##......', '...####.....', '..#.###.....', '#####.#.....', '....###.###.', '...########.', '..#######...', '..######....', '....#..#....', '...##.##....'];
  const t = canvasTex(64 * n, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = color; for (let k = 0; k < n; k++) for (let j = 0; j < B.length; j++) for (let i = 0; i < 12; i++) if (B[j][i] === '#') c.fillRect(k * 64 + 4 + i * 4.6, 6 + j * 5, 4.1, 4.5); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * n, 1.7), mat({ map: t, transparent: true, rough: 1, unique: true })); m.material.alphaTest = 0.4; m.material.depthWrite = false; m.userData.keep = true; m.renderOrder = 1; return m;
}
/** woven reed mat with a bright border */
function matRug(w, d, c = '#c9a25a', c2 = '#b5232e') { const g = new THREE.Group(), a = box(w, 0.03, d, { color: c, map: safeTex('thatch', [2, 2]), rough: 1 }), b = box(w + 0.08, 0.02, d + 0.08, { color: c2, rough: 1 }); a.position.y = 0.03; b.position.y = 0.012; g.add(a, b); a.receiveShadow = b.receiveShadow = true; return g; }
function safeTex(name, repeat) { try { return tex.get(name, { repeat }); } catch { return null; } }
/** skin drum on a stand */
function drum(r = 0.42, h = 0.55) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.86, h, 20, 2), mat({ color: '#7a4a2a', map: safeTex('wood', [2, 1]), rough: 0.8 })), s = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.04, 20), mat({ color: '#e8d3a8', rough: 0.7 })), ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.025, 6, 20), mat({ color: '#b5232e', rough: 0.9 })); b.position.y = h / 2 + 0.1; s.position.y = h + 0.1; ring.rotation.x = PI / 2; ring.position.y = h + 0.08; for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), mat({ color: '#5a3a24' })); l.position.set(Math.sin(i * 2.1) * r * 0.8, 0.12, Math.cos(i * 2.1) * r * 0.8); l.rotation.z = Math.sin(i * 2.1) * 0.4; l.rotation.x = Math.cos(i * 2.1) * 0.4; g.add(l); } g.add(b, s, ring); return shadow(g); }
/** the cock, in a cane cage */
export function rooster() {
  const g = new THREE.Group(), bird = new THREE.Group(), S = (r, c, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat({ color: c, rough: 0.7 })); m.scale.set(sx, sy, sz); m.position.set(x, y, z); bird.add(m); return m; };
  S(0.13, '#8a2a12', 1, 0.9, 1.45, 0, 0.27, 0); S(0.085, '#d8902a', 0.9, 1.5, 0.9, 0, 0.42, 0.13); const head = S(0.055, '#c87a22', 1, 1, 1.1, 0, 0.56, 0.17); S(0.03, '#d81818', 0.5, 1.2, 1.6, 0, 0.615, 0.17); S(0.022, '#d81818', 0.6, 1.4, 0.7, 0, 0.51, 0.215);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 6), mat({ color: '#e8c050' })); beak.rotation.x = PI / 2; beak.position.set(0, 0.56, 0.235); bird.add(beak);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.16, f = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 5, 10, 1.9), mat({ color: i % 2 ? '#10302a' : '#1c1c30', rough: 0.4, metal: 0 })); f.rotation.set(0, PI / 2 + a, 0.4); f.position.set(a * 0.25, 0.3, -0.16); f.scale.set(1, 1, 2.2); bird.add(f); }
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.18, 5), mat({ color: '#d8a830' })); l.position.set(s * 0.05, 0.09, 0.02); bird.add(l); }
  g.add(bird); const cage = new THREE.Group(), cm = mat({ color: '#c9a25a', rough: 0.9 }); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 4), cm); b.position.set(Math.sin(a) * 0.3, 0.36, Math.cos(a) * 0.3); cage.add(b); } for (const y of [0.02, 0.38, 0.72]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 5, 20), cm); r.rotation.x = PI / 2; r.position.y = y; cage.add(r); } g.add(cage); bake(bird); bake(cage); g.userData = { bird, cage }; return shadow(g);
}
/** the plank Candia shoots through: two halves on trestles */
export function plank() { const g = new THREE.Group(), wm = { color: '#b98a52', map: safeTex('planks', [1, 1]), rough: 0.85 }, a = box(1.3, 0.75, 0.07, wm), b = box(1.3, 0.75, 0.07, wm); a.position.set(0, 1.0, 0); b.position.set(0, 1.76, 0); for (const s of [-1, 1]) { const l = box(0.09, 2.2, 0.09, { color: '#6d4427' }); l.position.set(s * 0.72, 1.1, -0.06); g.add(l); const f = box(0.09, 0.09, 0.9, { color: '#6d4427' }); f.position.set(s * 0.72, 0.05, 0); g.add(f); } g.add(a, b); g.userData = { top: b, low: a }; return shadow(g); }

// ------------------------------------------------------------------ Tumbes, 1528: the painted town. Local frame of the ruin: streets along x=0 and z=0, five doors at -14..-34, the stepped temple at -54, the sea at +Z.
const RED = '#d8321c', YEL = '#ffb321', WHT = '#fff4e0', MUD = M.ST.mud;
function tumbesAlive() {
  const S = new Scene('tumbes1528', TUM.x, TUM.z, TUM.ry, TUM.y), R = rng(528), PAINTS = [RED, YEL, '#1f9a92', RED, '#ffe9c8', null, YEL]; let hi = 0;
  for (let gx = -3; gx <= 3; gx++) for (let gz = -1; gz <= 3; gz++) {
    if (!gx || !gz || (gz === -1 && Math.abs(gx) < 2) || (Math.abs(gx) === 3 && gz !== 1)) continue; const cx = gx * 15 + Math.sign(gx), cz = gz * 15 + 1; if (Math.hypot(cx, cz) > 56) continue;
    const w = 9.6 + R() * 1.6, d = 8.8 + R() * 1.4, h = 3.1 + R() * 1.7, side = Math.abs(gx) === 1, ry = side ? (gx > 0 ? -PI / 2 : PI / 2) : gz > 1 && R() < 0.5 ? PI : 0;
    S.put(M.adobeHouse({ w, d, h, style: 'coast', paint: PAINTS[hi++ % 7], seed: 40 + hi }), cx, cz, ry, 0);
  }
  // the strong house: five doors deep
  for (let i = 0; i < 5; i++) S.put(M.adobeWall({ len: 21.8, h: 6.6 - i * 0.1, th: 1.5, doors: [{ at: 10.9, w: 4, h: 4.7 }], bands: [[0, MUD], [1.1, i % 2 ? YEL : RED], [3.6, WHT]], seed: 70 + i }), 0, -14 - i * 5, 0, 0);
  for (const s of [-1, 1]) S.put(M.adobeWall({ len: 22, h: 6.7, th: 1.6, bands: [[0, MUD], [1.1, RED], [3.6, WHT]], friezeKind: 'wave', seed: 80 + s }), s * 10.4, -24, PI / 2, 0);
  const bird = birdDecal(RED, 2); S.add(bird, -6, 2.6, -13.2); S.mark('bird', -6, -9, PI);
  // the stepped temple, whole and painted
  const k = new M.K(91), c = M.C(MUD), mulc = (a, f) => a.map(v => v * f);
  for (let i = 0; i < 4; i++) k.mud('paint', -2 + i, i * 3.3, -54, 62 - i * 11, 3.6, 26 - i * 4.5, mulc(c, 0.96 + i * 0.03), { bat: 0.24, round: 0.55, rough: 0.22, run: 0.3, step: 1.5, corner: 1.0, bands: [[0, c], [1.25, M.C(i % 2 ? YEL : RED)], [2.55, M.C(WHT)]] });
  { const n = 16; for (let i = 0; i < n; i++) k.mud('adobe', -2, 0, -54 + 13 + 9.5 - i * 1.06, 6, 13.2 * (i + 1) / n, 1.26, mulc(c, 1.04), { bat: 0.02, round: 0.15, rough: 0.06, run: 0, foot: 0, col: false }); k.col(-2, 0, -48, 6, 13.42, 1.6); k.col(-2, 0, -39.3, 6, 13.4, 16, { ry: PI, ramp: true }); }
  k.mud('paint', 1, 13.5, -55.5, 8, 0.45, 4.2, M.C(YEL), { bat: 0.05, round: 0.2, rough: 0.05, run: 0, foot: 0, bands: [[0, M.C(RED)], [0.22, M.C(YEL)]] });
  S.put(k.build('tumbesTemple', { size: { w: 62, h: 17, d: 26 } }), 0, 0, 0, 0);
  S.put(M.adobeWall({ len: 15, h: 4.4, th: 1.1, bands: [[0, MUD], [0.9, RED], [2.6, YEL], [3.5, WHT]], friezeKind: 'fish', seed: 93 }), 1, -59.3, 0, 13.5);
  for (const s of [-1, 1]) S.put(M.adobeWall({ len: 5, h: 4.2, th: 1, bands: [[0, MUD], [0.9, RED], [2.6, YEL], [3.5, WHT]], seed: 94 + s }), 1 + s * 7.6, -57.3, PI / 2, 13.5);
  // Candia swore to walls sheeted in gold and silver. This is how he tells it: a stepped gable with the sun on it, seen from the beach
  for (const [w, h, y] of [[13, 3.6, 17.5], [9.6, 3.2, 21], [6, 2.4, 24.1]]) S.put(M.adobeWall({ len: w, h, th: 1.3, bands: [[0, M.C(RED)], [h * 0.55, M.C(WHT)]], seed: 96 + w | 0, bat: 0.02 }), 1, -60.2, 0, y);
  const gold = mat({ color: '#ffc84a', metal: 'gold', rough: 0.25 }), silver = mat({ color: '#e8ecf2', metal: 'steel', rough: 0.3 });
  { const d = new THREE.Group(), disc = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.34], [0.9, 0.3], [1.1, 0.16], [1.9, 0.12], [2.05, 0.24], [2.55, 0.2], [2.62, 0]].reverse().map(a => new THREE.Vector2(...a)), 64), gold); disc.rotation.x = PI / 2; d.add(disc); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, L = i % 2 ? 0.75 : 1.25, ray = new THREE.Mesh(new THREE.ConeGeometry(0.2, L, 4), gold); ray.scale.z = 0.35; ray.position.set(Math.sin(a) * (2.6 + L / 2), Math.cos(a) * (2.6 + L / 2), 0.02); ray.rotation.z = -a; d.add(ray); } for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), mat({ color: '#0f8a7a', rough: 0.2 })); e.scale.z = 0.5; e.position.set(s * 0.72, 0.3, 0.33); d.add(e); } d.traverse(o => { o.userData.keep = true; }); S.add(bake1(d), 1, 21.2, -59.3); }
  for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.05, 1, 1, 1), (i + j) % 3 ? gold : silver); m.position.set(-21.5 + i * 1.66 + (R() - 0.5) * 0.06, 8.05 + j * 0.98, -43.65 - 0.24 * (1.5 + j)); m.rotation.set(-0.24, 0, (R() - 0.5) * 0.05); if (Math.abs(m.position.x + 2) < 3.4) continue; S.g.add(m); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) try { const z = 7 + i * 10.4, b = M.bannerColossal({ len: 7.2, w: 1.15, kind: ['sun', 'chakana', 'eye'][(i + (s > 0 ? 1 : 0)) % 3], field: ['#c8102e', '#1a4fb0', '#0f8a7a', '#d84a90', '#f0a818', '#5a2a9a'][(i * 2 + (s > 0 ? 1 : 0)) % 6], accent: '#ffe08a', pole: false, amp: 0.5, phase: i * 1.7 + s }); b.traverse(o => { o.userData.keep = true; o.castShadow = false; }); S.add(b, s * 6.3, 9.6, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 9.9, 8), mat({ color: '#b5232e', rough: 0.8 })); p.position.set(s * 6.3, 4.95, z - 0.12); p.castShadow = true; S.g.add(p); const pl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 10, 1, true), mat({ color: '#ffb81c', rough: 0.9, double: true })); pl.position.set(s * 6.3, 10.3, z - 0.12); pl.rotation.x = PI; S.g.add(pl); } catch (e) { if (!i) console.warn('puna: no streamers', e); }
  try { const can = M.featherCanopy({ r: 2.6, h: 3.7, poles: 4 }); S.add(can, 1, 13.95, -55.5); can.userData.keep = true; can.traverse(o => { o.userData.keep = true; }); } catch (e) { console.warn('puna: no canopy', e); }
  S.mark('top', -2, -49.5, PI, 13.5); S.mark('dais', 1, -55.5, 0, 13.95); S.mark('plank', 11, -53.5, -PI / 2, 13.5); S.mark('gun', 3.5, -52, PI / 2, 13.5); S.mark('stairFoot', -2, -30.5, PI, 0);
  for (const s of [-1, 1]) { try { const b = M.bannerColossal({ len: 11, w: 2.1, kind: 'sun', field: s > 0 ? '#c8102e' : '#1a4fb0', accent: '#ffc53a', pole: false }); b.traverse(o => { o.userData.keep = true; }); S.add(b, -2 + s * 9.5, 13.3, -47.4); } catch (e) { console.warn('puna: no banner', e); } }
  // awnings over the sea street, stalls on the cross street, the arbour of boughs
  const DYE = ['#c8102e', '#1a4fb0', '#f0a818', '#0f8a7a', '#d84a90'];
  for (let i = 0; i < 6; i++) { const z = 12 + i * 7.5, a = cloth(9.2, 3.6, DYE[i % 5], { sag: 0.45 }); S.add(a, 0, 3.3 + (i % 2) * 0.4, z, (R() - 0.5) * 0.12); }
  for (let i = 0; i < 4; i++) { const a = cloth(3.4, 7.6, DYE[(i + 2) % 5], { sag: 0.4 }); S.add(a, (i < 2 ? -1 : 1) * (14 + (i % 2) * 15), 3.1, 0, PI / 2); }
  const STALLC = ['#c8202c', '#1f5fae', '#e0a020', '#0f8a7a'];
  [[-11, 6.4], [-19, 6.6], [-27, 6.2], [12, 6.5], [21, 6.3], [29, 6.6], [-14, -6.3], [24, -6.4]].forEach(([x, z], i) => S.put(P.market_stall({ c: STALLC[i % 4], goods: 'food' }), x, z, z > 0 ? PI : 0, 0));
  S.put(P.palm_shelter({}), 8.5, -8, 0, 0); S.mark('arbour', 8.5, -6.2, 0); S.add(matRug(2.6, 1.8, '#d8b25a', '#1a4fb0'), 8.5, 0.0, -8);
  for (const [x, z, f] of [[7.2, -9, 'maize'], [9.6, -9.2, 'chili'], [-12, 5.2, 'fish'], [-18, 5.4, 'maize'], [13, 5.3, 'cotton'], [22, 5.2, 'coca'], [28, 5.4, 'potato'], [5.4, 20, 'maize'], [-5.6, 33, 'fish'], [5.2, 41, 'chili'], [-5.3, 12.4, 'cotton']]) S.put(P.basket({ fill: f }), x, z, R() * 6, 0, false);
  for (const [x, z, hh, cc] of [[6.6, -7.2, 0.95, '#b8452a'], [10.4, -7.4, 0.7, '#d98a3a'], [5.3, 15, 0.9, '#b8452a'], [-5.4, 26, 1.1, '#8a3a2a'], [5.5, 27.5, 0.8, '#d98a3a'], [-5.2, 44, 0.9, '#b8452a'], [-30, -5.4, 1, '#b8452a'], [33, 5, 0.8, '#d98a3a'], [3.2, -12, 1.2, '#b8452a'], [-3.2, -12, 1.2, '#b8452a']]) S.put(P.pot_aribalo({ h: hh, c: cc }), x, z, R() * 6, 0, hh > 1);
  S.put(P.loom({}), -6.2, 18.5, PI / 2, 0); S.put(P.loom({}), -6.3, 38, PI / 2, 0); S.put(P.loom({}), 17, -6.8, 0, 0); S.mark('loom', -4.8, 18.5, -PI / 2);
  for (const [x, z, w2, d2, a, b] of [[-5.6, 22.5, 2.2, 1.5, '#d8b25a', RED], [5.6, 34, 2.4, 1.6, '#c9a25a', '#1a4fb0'], [19, -5.2, 2.6, 1.6, '#e0c070', '#0f8a7a'], [-22, -5.4, 2.2, 1.6, '#d8b25a', RED]]) S.add(matRug(w2, d2, a, b), x, 0, z, R() * 0.3);
  // spondylus on a mat: the red shell that is worth more than gold here
  { const sm = mat({ color: '#e8452a', rough: 0.45 }), sw = mat({ color: '#f6ead8', rough: 0.5 }), gs = new THREE.SphereGeometry(0.075, 10, 6); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(gs, i % 5 ? sm : sw); m.scale.set(1.2, 0.45, 1); m.position.set(19 + (R() - 0.5) * 2, 0.07, -5.2 + (R() - 0.5) * 1.1); m.rotation.y = R() * 6; m.castShadow = true; S.g.add(m); } S.mark('shells', 19, -3.6, PI); }
  // the garden beside a fountain
  try { S.put(fountain({}), 20, -27, -PI / 2, 0); } catch (e) { console.warn('puna: no fountain', e); } S.mark('fountain', 17.6, -27, PI / 2); S.mark('garden', 21, -22, PI);
  S.put(M.adobeWall({ len: 15, h: 1.5, th: 0.7, seed: 12, bands: [[0, MUD], [0.5, YEL]] }), 19.5, -17.6, 0, 0); S.put(M.adobeWall({ len: 19, h: 1.5, th: 0.7, seed: 13, bands: [[0, MUD], [0.5, YEL]], doors: [{ at: 9.5, w: 2.4, h: 9 }] }), 12.2, -27, PI / 2, 0);
  for (let i = 0; i < 26; i++) { const x = 14 + R() * 11, z = -35 + R() * 16; if (Math.hypot(x - 20, z - 27) < 2.2) continue; S.plant(['cantuta', 'flower_mix', 'heliconia', 'fern_bush', 'flower_mix', 'cantuta'][i % 6], x, z, { scale: 0.9 + R() * 0.6 }); }
  S.plant('molle', 24.5, -33, { scale: 1.1 }); S.plant('molle', 15, -20.5, { scale: 0.8 });
  // washing place by the cistern, west of the square
  S.put(P.well({ roof: false }), -21, -9.5, 0, 0); S.mark('wash', -19, -7.2, 0.6);
  // green around the town: maize, palms, algarrobo
  for (let i = 0; i < 120; i++) { const a = R() * PI * 2, r = 64 + R() * 34, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 7 && z > 0) continue; if (z < -40 && Math.abs(x) < 40) continue; S.plant(i % 4 === 3 ? 'palm' : i % 9 === 0 ? 'algarrobo' : 'maize', x, z, { scale: 0.9 + R() * 0.5 }); }
  for (const [x, z] of [[-9, 58], [9.5, 60], [-8.5, 50], [-11, 74], [10, 79], [-9, 90], [12, 94], [8, 9], [-8.6, -9.4], [30, -12], [-36, 10], [37, 26], [-24, 52], [26, 52]]) S.plant('palm', x, z, { scale: 1 + R() * 0.5 });
  // the beach: balsas drawn up, nets drying
  S.put(P.balsa_raft({ sail: false }), -16, 111, 0.4, S.gy(-16, 111) + 0.3, false); S.put(P.balsa_raft({ sail: false, hut: false }), 19, 113, -0.5, S.gy(19, 113) + 0.3, false);
  for (const [x, z] of [[-9, 98], [11, 95], [25, 101]]) { const a = cloth(4.2, 2.2, '#8a7a5a', { hang: true, wind: 0.15, texName: 'rope' }); S.add(a, x, S.gy(x, z) + 2.3, z, R() * 3); for (const s of [-1, 1]) { const p = box(0.08, 2.4, 0.08, { color: '#6d4427' }); p.position.set(s * 2.1 * Math.cos(a.rotation.y), 1.2 + S.gy(x, z), -s * 2.1 * Math.sin(a.rotation.y)); p.position.x += x; p.position.z += z; S.g.add(p); } }
  S.mark('beach', 0, 104, PI); S.mark('square', 0, 2, PI); S.mark('street', 0, 40, PI);
  bake(S.g, 30); casters(S); return S;
}
function tumbesAsh() {
  const S = new Scene('tumbes1532', TUM.x, TUM.z, TUM.ry, TUM.y), R = rng(532); let r = null; try { r = M.tumbesRuins({ seed: 5, r: 58, smoke: true }); } catch (e) { console.warn('puna: tumbesRuins missing', e); }
  if (r) S.put(r, 0, 0, 0, 0); else for (let i = 0; i < 10; i++) S.put(M.adobeWall({ len: 8 + R() * 6, h: 2.5 + R() * 2, th: 0.9, erode: 0.7, charred: 0.6, seed: i }), (R() - 0.5) * 80, 10 + R() * 40, R() * 3, 0);
  // what is left: burnt posts of the awnings, broken jars, the dry basin, black stalks where the garden was
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const h = R() < 0.3 ? 5.5 + R() * 3.5 : 0.8 + R() * 2.2, p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, h, 7), mat({ color: '#1c1614', rough: 1 })); p.position.set(s * 6.3, h / 2 - 0.1, 7 + i * 10.4 - 0.12); p.rotation.z = (R() - 0.5) * 0.3; p.castShadow = true; S.g.add(p); }
  try { S.put(fountain({}), 20, -27, -PI / 2, 0); } catch { /* no fountain */ }
  for (let i = 0; i < 40; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.4 + R() * 0.8, 4), mat({ color: '#15110f', rough: 1 })); p.position.set(14 + R() * 11, 0.3, -35 + R() * 16); p.rotation.set((R() - 0.5) * 0.7, 0, (R() - 0.5) * 0.7); S.g.add(p); }
  for (const [x, z] of [[5.3, 15], [-5.4, 26], [3.2, -12], [-30, -5.4], [8, -8]]) { const j = P.pot_aribalo({ h: 0.9, c: '#3a2a24' }); S.put(j, x, z, R() * 6, 0.12, false); j.rotation.z = 1.45; }
  S.put(P.balsa_raft({ sail: false, hut: false, cargo: false }), 19, 113, -0.5, S.gy(19, 113) + 0.2, false);
  for (const n of ['bird', 'top', 'dais', 'plank', 'gun', 'stairFoot', 'arbour', 'fountain', 'garden', 'wash', 'beach', 'square', 'street', 'loom']) { /* same marks as the living town, filled by world() */ }
  for (const [x, z, sc] of [[-9, 58, 1.2], [9.5, 60, 1], [37, 26, 1.1]]) S.plant('palm', x, z, { scale: sc });
  for (let i = 0; i < 30; i++) { const a = R() * PI * 2, rr = 66 + R() * 30; S.plant(i % 3 ? 'bush' : 'algarrobo', Math.sin(a) * rr, Math.cos(a) * rr, { scale: 0.8 + R() * 0.5 }); }
  bake(S.g, 30); return S;
}
// ------------------------------------------------------------------ the embarkation beach, 1531
function embark() {
  const S = new Scene('embark', EMB.x, EMB.z, 0, 0), R = rng(1531), sz = x => shoreM(EMB.x + x) - EMB.z; // local z of the waterline; land is +Z
  for (const [x, ry, sail] of [[-26, 0.25, true], [-12, -0.1, true], [16, 0.12, true], [31, -0.3, false]]) { const r = P.balsa_raft({ sail, spanish: sail }); S.put(r, x, sz(x) - 3.2, PI + ry, 0.05, true); r.userData.keep = false; S.mark('raft', x, sz(x) - 3.2, PI + ry, 0.05); }
  S.mark('own', 2, sz(2) - 4.4, PI, 0.05); // where the player's own raft waits (dynamic)
  const stuff = [['crate', -20, 6, 0.9], ['crate', -19, 6.6, 0.7], ['barrel', -18, 5.2], ['barrel', -6, 7.5], ['sack', -5, 8.2], ['sack', -4.2, 7.4], ['crate', 9, 6.5, 1], ['barrel', 10.2, 6], ['barrel', 10.6, 7.2], ['sack', 22, 7], ['crate', 24, 8, 0.8], ['barrel', 25.5, 7.2], ['crate', -31, 8, 0.8], ['sack', -30, 9]];
  for (const [kd, x, dz, s] of stuff) S.put(kd === 'crate' ? P.crate({ s }) : kd === 'barrel' ? P.barrel({}) : P.sack({}), x, sz(x) + dz, R() * 6, null, kd !== 'sack');
  S.put(P.falconet({}), 5, sz(5) + 9, PI, null); S.put(P.weapon_rack({}), -11, sz(-11) + 11, 0.3, null); S.put(P.banner({ kind: 'burgundy', h: 5.5 }), 2, sz(2) + 12, PI, null);
  S.put(P.tent_spanish({ kind: 'ridge', c: '#d8b25a', flag: false }), -22, sz(-22) + 20, 0.4, null); S.put(P.tent_spanish({ kind: 'bell', c: '#c8202c' }), 20, sz(20) + 21, -0.5, null); S.put(P.campfire({ lit: true, pot: true }), 3, sz(3) + 19, 0, null); S.mark('fire', 3, sz(3) + 19);
  S.put(P.hitching_post({}), 12, sz(12) + 13, 0.2, null); S.mark('horses', 12, sz(12) + 11.5, 0.2); S.mark('start', 3, sz(3) + 24, PI); S.mark('hernando', -3, sz(-3) + 9, 0.6); S.mark('ruiz', 0, sz(0) + 3.5, PI); S.mark('letter', -9, sz(-9) + 14, -0.4);
  for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 120, dz = 24 + R() * 40; S.plant(i % 3 ? 'palm' : 'algarrobo', x, sz(x) + dz, { scale: 1 + R() * 0.6 }); }
  for (let i = 0; i < 22; i++) { const x = (R() - 0.5) * 110, dz = 14 + R() * 30; if (Math.abs(x) < 34 && dz < 26) continue; S.plant(i % 2 ? 'bush' : 'driftwood', x, sz(x) + dz * (i % 2 ? 1 : 0.3), { scale: 0.8 + R() * 0.6 }); }
  for (let i = 0; i < 14; i++) { const x = 60 + R() * 50; S.plant('mangrove', x, sz(x) + 2 + R() * 14, { scale: 1.6 + R() }); }
  bake(S.g); return S;
}
// ------------------------------------------------------------------ El Estero: the village with the cross
function estero() {
  const S = new Scene('estero', EST.x, EST.z, 0, 0), R = rng(77), sz = x => shoreP(EST.x + x) - EST.z; // local z of the waterline; land is -Z
  for (const [x, z, ry] of [[-17, 6, 0.5], [-24, -6, 1.1], [-14, -17, 0.2], [15, 4, -0.6], [23, -8, -1.2], [13, -19, -0.2], [-2, -27, 0], [-29, 12, 0.9], [29, 10, -0.9]]) S.put(P.hut_coastal({ w: 4.2 + R() * 1.4, d: 3.4 + R(), raised: 0.5 + R() * 0.3 }), x, z, ry, null);
  S.put(P.palm_shelter({}), 8, -10, 0.3, null); S.put(P.palm_shelter({}), -9, -9, -0.2, null);
  S.put(P.cross({ h: 7.5, garland: true }), 0, 9, 0, null); S.mark('cross', 0, 12, PI);
  // the bell on its frame
  { const g = new THREE.Group(), wm = { color: '#6d4427', map: safeTex('wood', [1, 2]), rough: 0.85 }; for (const s of [-1, 1]) { const p = box(0.14, 2.9, 0.14, wm); p.position.set(s * 0.8, 1.45, 0); g.add(p); } const t = box(2.0, 0.14, 0.16, wm); t.position.y = 2.85; g.add(t); let b; try { b = P.bell({ r: 0.26 }); b.position.y = 2.72; g.add(b); } catch { b = null; } const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 5), mat({ color: '#c9a25a' })); cord.position.y = 1.75; g.add(cord); g.userData.colliders = [{ type: 'cyl', x: -0.8, y: 0, z: 0, r: 0.12, h: 2.9 }, { type: 'cyl', x: 0.8, y: 0, z: 0, r: 0.12, h: 2.9 }]; shadow(g); S.put(g, 6.5, 6, 0.5, null); S.mark('bell', 6.5, 7.4, PI + 0.5); S.bellObj = b; }
  // the painted door: a crucifix, badly, with love
  { const t = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#7a5232'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#6d4628' : '#83593a'; c.fillRect(i * w / 5, 0, w / 5 - 2, h); } c.strokeStyle = '#f2e6cc'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(66, 38); c.lineTo(61, 214); c.moveTo(24, 92); c.lineTo(106, 86); c.stroke(); c.strokeStyle = '#b5232e'; c.lineWidth = 6; c.beginPath(); c.moveTo(64, 70); c.lineTo(63, 150); c.moveTo(63, 96); c.lineTo(36, 86); c.moveTo(63, 96); c.lineTo(92, 82); c.moveTo(63, 150); c.lineTo(54, 196); c.moveTo(63, 150); c.lineTo(72, 196); c.stroke(); c.fillStyle = '#b5232e'; c.beginPath(); c.arc(64, 60, 9, 0, 7); c.fill(); c.strokeStyle = '#f0c040'; c.lineWidth = 3; c.beginPath(); c.arc(64, 58, 15, 3.4, 6.0); c.stroke(); });
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.07), mat({ map: t, rough: 0.85, unique: true })); d.userData.keep = true; d.castShadow = true; const hs = S.put(M.adobeHouse({ w: 6.4, d: 5.2, h: 3, style: 'coast', seed: 31, window: false }), -8, 1, 0.9, null); void hs; const a = 0.9, dx = -6.4 / 2 + 6.4 * 0.42, lx = -8 + dx * Math.cos(a) + 2.72 * Math.sin(a), lz = 1 - dx * Math.sin(a) + 2.72 * Math.cos(a); S.add(d, lx, S.gy(lx, lz) + 1.05, lz, a + 0.5); S.mark('door', lx + Math.sin(a) * 1.6, lz + Math.cos(a) * 1.6, a + PI); }
  // the feast ground: fires, mats, drums; clubs beneath the mats
  const F = [[0, -14], [-7, -20], [8, -21]]; for (const [x, z] of F) { S.put(P.campfire({ lit: true, size: 1.3 }), x, z, 0, null, false); S.mark('fire', x, z); }
  const mats = [[-4, -12, 0.3], [5, -13.5, -0.4], [-2.5, -19, 0.8], [3.5, -18.5, 0.1], [-9, -15.5, 1.2], [11, -16.5, -0.9], [0.5, -23.5, 0]]; for (const [x, z, ry] of mats) S.add(matRug(2.6, 1.7, '#c9a25a', R() < 0.5 ? '#b5232e' : '#2c8a8a'), x, null, z, ry);
  for (const [x, z, ry] of mats.slice(0, 5)) { try { const c = createWeapon('macana'); const g = new THREE.Group(); g.add(c); c.rotation.set(0, 0, 0); g.rotation.set(PI / 2, 0, ry + 0.3); S.add(g, x + 0.9, S.gy(x, z) + 0.06, z + 0.5, 0); g.rotation.set(PI / 2 - 0.03, ry + 0.2, 0); g.userData.keep = true; } catch { /* no club */ } } S.mark('clubs', -2.5, -17.6, PI);
  for (const [x, z] of [[-5.5, -25], [-4.3, -25.6], [6, -25.5], [7.2, -24.8]]) S.add(drum(0.38 + R() * 0.1, 0.5 + R() * 0.2), x, null, z, R() * 6); S.mark('drums', 0.8, -25.2, 0);
  for (const [x, z, f] of [[-3, -10.5, 'fish'], [2.2, -11, 'maize'], [6.5, -15, 'fish'], [-6.5, -17, 'chili']]) S.put(P.basket({ fill: f }), x, z, R() * 6, null, false); for (const [x, z] of [[1.5, -12.6], [-6.2, -13.2], [9.5, -19.5], [-1, -21]]) S.put(P.pot_aribalo({ h: 0.8, c: '#b8452a' }), x, z, R() * 6, null, false);
  // the fish store at the back, dark
  S.put(M.adobeHouse({ w: 7.5, d: 5.6, h: 3.1, style: 'coast', seed: 33, window: false }), 19, -30, -0.5, null); S.mark('store', 19 + Math.sin(-0.5) * 1.2 - 0.6, -30 + Math.cos(-0.5) * 1.2, PI - 0.5); S.mark('storeOut', 19 + Math.sin(-0.5) * 5 - 0.6, -30 + Math.cos(-0.5) * 5, PI - 0.5);
  for (const [x, z] of [[14.2, -26.5], [15.2, -25.6]]) { const a = cloth(2.4, 1.5, '#a9c4d6', { hang: true, wind: 0.1, texName: 'rope' }); S.add(a, x, S.gy(x, z) + 1.9, z, 0.9); }
  S.put(P.balsa_raft({ sail: false }), -19, sz(-19) - 2.5, 0.3, 0.15, false); S.put(P.balsa_raft({ sail: false, hut: false }), 24, sz(24) - 2.2, -0.4, 0.15, false);
  S.mark('land', 2, sz(2) - 3, PI); S.mark('chief', 0, -17.5, 0); S.mark('hut', -24, -6, 1.1);
  for (let i = 0; i < 46; i++) { const a = R() * PI * 2, r = 30 + R() * 38, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > sz(x) - 8) continue; S.plant(i % 5 === 0 ? 'jungle_tree' : i % 5 === 1 ? 'fern_bush' : 'palm', x, z, { scale: 1 + R() * 0.7, collide: r > 34 }); }
  for (let i = 0; i < 12; i++) { const x = (i < 6 ? -1 : 1) * (38 + R() * 30); S.plant('mangrove', x, sz(x) - 1 - R() * 8, { scale: 1.8 + R() * 1.2 }); }
  for (const [x, z] of [[-11, 8], [12, 12], [-20, -22], [22, -20], [2, -32]]) S.plant('palm', x, z, { scale: 1.2 + R() * 0.4 });
  bake(S.g); return S;
}

// ------------------------------------------------------------------ the world
export const W = { sets: {}, arena: null };
export async function build(L) {
  const t = W.sets.alive = tumbesAlive(), a = W.sets.ash = tumbesAsh(); a.marks = { ...t.marks, ...a.marks }; W.sets.embark = embark(); W.sets.estero = estero();
  for (const s of Object.values(W.sets)) { L.group.add(s.g); s.isOn = true; s.on(false); }
  // the ship of 1528, at anchor off Tumbes; only seen in the memory
  try { const ship = P.caravel({ sails: 'furled' }); ship.position.set(TUM.x + 30, 0, shoreM(TUM.x + 30) - 84); ship.rotation.y = 1.2; L.group.add(ship); W.ship = ship; ship.visible = false; } catch (e) { console.warn('puna: no caravel', e); }
  W.arena = await arenaPunaNight(L, { plan: PLAN }); arenaShow(false);
}
export function arenaShow(v) { const A = W.arena; if (!A) return; A.group.visible = v; for (const o of A.airs || []) o.visible = v; for (const l of A.pool || []) l.visible = v; }
/** which places exist right now: 'embark' | 'alive' | 'ash' | 'estero' | 'camp' | 'sea' */
export function show(...names) { for (const [k, s] of Object.entries(W.sets)) s.on(names.includes(k)); arenaShow(names.includes('camp')); if (W.ship) W.ship.visible = names.includes('alive'); }
