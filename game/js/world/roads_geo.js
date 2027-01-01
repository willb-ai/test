// Inca roads, part 2: stone. Fitted irregular paving (power-diagram cells), rubble blocks, tapia, sheets. Everything merges into one vertex-coloured buffer per chunk. Owner: roads.
import * as THREE from 'three';
import { mat } from '../render/materials.js';
import { clamp, lerp } from '../core/ctx.js';
import { noise2 } from '../core/noise.js';
import { hash } from './roads_path.js';
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** quarry palettes: a few stones each, plus soil and lichen */
export const QUARRY = {
  granite: { s: ['#a39b90', '#8d8a86', '#b3a694', '#97897b', '#7d7f84', '#b8ab9b', '#a48f7c'], soil: '#54432f', lichen: '#c98a3a', pale: '#c9cbb0' },
  andesite: { s: ['#77777c', '#8a8580', '#66686f', '#92897f', '#5e5b5e', '#7c736b'], soil: '#40362c', lichen: '#b8813a', pale: '#b4bba8' },
  limestone: { s: ['#c9b096', '#b99377', '#d6c2a6', '#a98468', '#c49e86', '#dccab0'], soil: '#6b4a33', lichen: '#c9762c', pale: '#d9d6c0' },
  coast: { s: ['#54392c', '#6d4a36', '#43302a', '#7b5a44', '#5c463c', '#37292a'], soil: '#a9825a', lichen: '#8a5a38', pale: '#b59a7c' },
};
const QC = new Map(); export function quarry(q) { const k = typeof q === 'string' ? q : 'x'; if (typeof q !== 'string') return { s: q.s.map(lin), soil: lin(q.soil || '#54432f'), lichen: lin(q.lichen || '#c98a3a'), pale: lin(q.pale || '#c9cbb0') }; if (!QC.has(k)) { const v = QUARRY[k] || QUARRY.granite; QC.set(k, { s: v.s.map(lin), soil: lin(v.soil), lichen: lin(v.lichen), pale: lin(v.pale) }); } return QC.get(k); }
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], col = lin;

export const M = {
  // foot-polished tops are the pale ones: they also lose their roughness, so low sun runs along the road
  stone: () => mat({ vertexColors: true, surf: 'stone', detail: 1.15, rough: .86, rim: .15, paint: .18, weather: true, key: 'roadstone', colorCode: '#ifdef TOON_DETAIL\n{ float rl = dot(diffuseColor.rgb, vec3(.3, .6, .1)); tRough = mix(.9, .52, smoothstep(.24, .5, rl)); }\n#endif\n' }),
  earth: () => mat({ vertexColors: true, surf: 'sand', detail: 1.3, rough: .95, rim: 0, paint: .3, weather: true }),
  sand: () => mat({ vertexColors: true, surf: 'sand', detail: .9, rough: .93, rim: 0, paint: .12, transparent: true, depthWrite: false, polygonOffset: 2 }),
  wood: () => mat({ vertexColors: true, surf: 'wood', detail: 1.2, rim: .2 }),
  grass: () => mat({ vertexColors: true, double: true, wind: .5, surf: 'none', rough: .8, rim: .5, translucent: true }),
  water: () => mat({ color: '#2c4a48', surf: 'none', rough: .06, rim: 0, transparent: true, opacity: .8 }),
  far: () => mat({ vertexColors: true, surf: 'none', rough: .9, rim: 0, noShadow: false }),
  veryfar: () => mat({ vertexColors: true, surf: 'none', rough: .9, rim: 0, double: true, polygonOffset: 14 }),
};
export class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; this.w = null; this.cs = 3; }
  get n() { return this.p.length / 3; }
  v(x, y, z, c, k = 1) { this.p.push(x, y, z); this.c.push(c[0] * k, c[1] * k, c[2] * k); if (this.cs === 4) this.c.push(c[3] ?? 1); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** strip between two equal rows of vertex ids */
  strip(A, B) { for (let k = 0; k < A.length - 1; k++) this.i.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]); }
  build() { if (!this.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, this.cs)); if (this.w) g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 1)); g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
/** keep the part of polygon P where a*x+b*y <= c */
export function clip(P, a, b, c) { const o = []; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 0) o.push(p); if (d < 0 && e > 0 || d > 0 && e < 0) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; }
/**
 * Fitted stones over a (u,v) field: a power diagram on a jittered grid, so big stones shoulder small ones aside. Chunk-safe: same seed, same stones.
 * gu,gv mean stone size, jit 0..1, vary 0..1 size spread, v0..v1 band, gap joint width. cb(poly[[u,v]..], site[u,v], rnd(k)->0..1)
 */
export function cells(u0, u1, v0, v1, { gu = .42, gv = gu * .8, jit = .8, vary = .8, gap = .018, seed = 1 }, cb) {
  const I0 = Math.floor(u0 / gu) - 2, I1 = Math.ceil(u1 / gu) + 2, J0 = Math.floor(v0 / gv) - 2, J1 = Math.ceil(v1 / gv) + 2, W = J1 - J0 + 1, pts = [];
  for (let i = I0; i <= I1; i++) for (let j = J0; j <= J1; j++) pts.push([i + .5 + (j & 1 ? .25 : -.25) + (hash(i, j, seed) - .5) * jit, j + .5 + (hash(i, j, seed + 1) - .5) * jit, (hash(i, j, seed + 2) ** 2 - .3) * .62 * vary, i, j]);
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k], u = a[0] * gu, v = a[1] * gv; if (u < u0 || u >= u1 || v < v0 - gv * .45 || v > v1 + gv * .45) continue;
    let P = [[a[0] - 1.4, a[1] - 1.4], [a[0] + 1.4, a[1] - 1.4], [a[0] + 1.4, a[1] + 1.4], [a[0] - 1.4, a[1] + 1.4]]; const ci = (k / W) | 0, cj = k % W;
    for (let di = -2; di <= 2 && P.length > 2; di++) for (let dj = -2; dj <= 2; dj++) { if (!di && !dj) continue; const ii = ci + di, jj = cj + dj; if (jj < 0 || jj >= W || ii < 0) continue; const b = pts[ii * W + jj]; if (!b) continue; const dx = b[0] - a[0], dy = b[1] - a[1]; P = clip(P, dx, dy, (b[0] * b[0] + b[1] * b[1] - a[0] * a[0] - a[1] * a[1] + a[2] - b[2]) / 2); }
    P = clip(clip(P, 0, 1, v1 / gv), 0, -1, -v0 / gv); if (P.length < 3) continue;
    P = P.map(p => [p[0] * gu, p[1] * gv]); const Q = P.filter((p, n) => { const q = P[(n + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .03; }); if (Q.length < 3) continue;
    let cx = 0, cy = 0; for (const p of Q) { cx += p[0]; cy += p[1]; } cx /= Q.length; cy /= Q.length; let r = 0; for (const p of Q) r += Math.hypot(p[0] - cx, p[1] - cy); r /= Q.length; if (r < .045) continue;
    cb(Q, [cx, cy, r], n => hash(a[3], a[4], seed + 7 + n), gap);
  }
}
/**
 * One stone from a footprint. map(u,v,h,out[3]) -> world, c colour, o:{top,thick,gap,bevel,dome,hi,round,wear}. hi: rounded rim, 3 rings; else 6-sided slab.
 */
const T3 = [0, 0, 0];
export function stone(B, poly, ctr, map, c, o) {
  const { top = 0, thick = .12, gap = .016, bevel = .03, dome = 0, hi = true, tilt = 0, seed = 0, dark = .34, round = .24, edge = .8 } = o, [cx, cy, r] = ctr; let P = poly;
  if (hi && r > .1) { const q = []; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], k = round; q.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)], [lerp(a[0], b[0], 1 - k), lerp(a[1], b[1], 1 - k)]); } P = q; }
  const n = P.length, tx = (hash(seed, 1) - .5) * tilt / r, ty = (hash(seed, 2) - .5) * tilt / r, ring = (inset, h, k, wob) => { const f = Math.max(.1, 1 - inset / r), R = []; for (let i = 0; i < n; i++) { const w = wob ? 1 + (hash(seed, i + 9) - .5) * wob : 1, u = cx + (P[i][0] - cx) * f * w, v = cy + (P[i][1] - cy) * f * w; map(u, v, h + (u - cx) * tx + (v - cy) * ty + (hi && wob ? (hash(seed, i + 40) - .5) * bevel * .5 : 0), T3); R.push(B.v(T3[0], T3[1], T3[2], c, k)); } return R; }, join = (A, D) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.i.push(A[i], A[j], D[j], A[i], D[j], D[i]); } };
  const b = Math.min(bevel, r * .4);
  if (!hi) { const a = ring(gap, top - thick, dark), d = ring(gap + b * .6, top, 1); join(a, d); for (let i = 1; i < n - 1; i++) B.i.push(d[0], d[i], d[i + 1]); return; }
  const a = ring(gap * .8, top - thick, dark, .05), d = ring(gap, top - b * .95, edge, .06), e = ring(gap + b * .42, top - b * .28, lerp(edge, 1, .6), .04), f = ring(gap + b * 1.15, top, 1, .03); join(a, d); join(d, e); join(e, f);
  let g = f; if (r > .25) { g = ring(r * .5, top + dome * .8, 1.02, .1); join(f, g); } map(cx, cy, top + dome + (hash(seed, 3) - .5) * .004, T3); const m = B.v(T3[0], T3[1], T3[2], c, 1.03); for (let i = 0; i < n; i++) B.i.push(g[i], g[(i + 1) % n], m);
}
// rounded irregular block: unit cube grid pulled toward a pebble
const BOX = {}; function unitBox(m) { if (BOX[m]) return BOX[m]; const id = new Map(), V = [], I = [], at = (x, y, z) => { const k = x * 100 + y * 10 + z; if (!id.has(k)) { id.set(k, V.length); V.push([x / m * 2 - 1, y / m * 2 - 1, z / m * 2 - 1]); } return id.get(k); }; const face = f => { for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) I.push(f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j), f(i + 1, j + 1), f(i, j + 1)); }; face((i, j) => at(j, i, 0)); face((i, j) => at(i, j, m)); face((i, j) => at(0, j, i)); face((i, j) => at(m, i, j)); face((i, j) => at(i, 0, j)); face((i, j) => at(j, m, i)); return BOX[m] = { V, I }; }
/** dry-stone block centred at x,y,z (base at y), size w(along yaw's right) h d, rounded and knocked about */
export function block(B, x, y, z, w, h, d, yaw, c, { seed = 0, hi = true, round = .2, jit = .13, tip = 0, roll = 0 } = {}) {
  const U = unitBox(hi ? 2 : 1), cs = Math.cos(yaw), sn = Math.sin(yaw), b0 = B.n; if (!hi) round = 0;
  for (let k = 0; k < U.V.length; k++) { const q = U.V[k], l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2], f = 1 - round * Math.max(0, l - 1) * .5 + (hi && l <= 1.01 ? .04 : 0), j = n => 1 + (hash(seed, k * 3 + n) - .5) * jit * 2; let px = q[0] * f * j(0) * w / 2, py = (q[1] * f * j(1) + 1) * h / 2, pz = q[2] * f * j(2) * d / 2; py += px * roll + pz * tip; B.v(x + px * cs + pz * sn, y + py, z - px * sn + pz * cs, c, lerp(.5, 1, clamp(q[1] * .5 + .55)) * (q[1] > .5 ? 1.05 : 1)); } for (const i of U.I) B.i.push(b0 + i);
}
/** grass tuft: a few bent blades */
export function tuft(B, x, y, z, h, n, c0, c1, seed) { B.w ||= []; for (let i = 0; i < n; i++) { const a = hash(seed, i) * 6.283, r = hash(seed, i, 1) * h * .22, l = h * (.55 + hash(seed, i, 2) * .6), b = l * (.25 + hash(seed, i, 3) * .7), w = .006 + h * .012, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, dx = Math.sin(a), dz = Math.cos(a), t = hash(seed, i, 4), c = mixc(c0, c1, t); const A = B.v(px - dz * w, y - .02, pz + dx * w, c, .5), D = B.v(px + dz * w, y - .02, pz - dx * w, c, .5), E = B.v(px + dx * b * .35 - dz * w * .8, y + l * .6, pz + dz * b * .35 + dx * w * .8, c, .9), F = B.v(px + dx * b * .35 + dz * w * .8, y + l * .6, pz + dz * b * .35 - dx * w * .8, c, .9), T = B.v(px + dx * b, y + l * .95, pz + dz * b, c, 1.2); B.w.push(0, 0, h * .5, h * .5, h); B.i.push(A, D, F, A, F, E, E, F, T); } }
/** tree-trunk post */
export function trunk(B, x, y, z, h, r, c, seed, lean = .05) { const a = hash(seed, 1) * 6.28, lx = Math.sin(a) * lean * h, lz = Math.cos(a) * lean * h, R = [], m = 9; for (let k = 0; k <= 5; k++) { const t = k / 5, q = []; for (let i = 0; i < m; i++) { const g = i / m * 6.283, rr = r * (1.05 - t * .25) * (1 + (hash(seed, i, 5) - .5) * .3 + noise2(i * .9, t * 4, seed & 7) * .12) * (k === 5 ? .75 : 1); q.push(B.v(x + lx * t * t + Math.sin(g) * rr, y - .4 + (h + .4) * t + (k === 5 ? (hash(seed, i, 6) - .4) * .12 : 0), z + lz * t * t + Math.cos(g) * rr, c, .7 + t * .35 + (hash(seed, i, 7) - .5) * .25)); } q.push(q[0]); R.push(q); } for (let k = 0; k < 5; k++) for (let i = 0; i < m; i++) B.i.push(R[k][i], R[k][i + 1], R[k + 1][i + 1], R[k][i], R[k + 1][i + 1], R[k + 1][i]); const t = B.v(x + lx, y + h, z + lz, c, .8); for (let i = 0; i < m; i++) B.i.push(R[5][i], R[5][i + 1], t); }
