// Inca architecture geometry kit: accumulates merged geometry per surface plus local-space colliders. Owner: inca-arch.
import * as THREE from 'three';
import { rng, clamp, lerp } from '../core/ctx.js';
import { surf, tileOf } from './inca_mat.js';

const cc = new Map();
/** linear [r,g,b] from hex, optional brightness */
export function C(hex, k = 1) { const key = hex + k; if (!cc.has(key)) { const c = new THREE.Color(hex); cc.set(key, [c.r * k, c.g * k, c.b * k]); } return cc.get(key); }
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// local stone colours (Cajamarca trachyte is pale; Cusco andesite is blue-black; Sacsayhuaman limestone is silver-grey)
export const STONE = { granite: '#e0d2b8', trachyte: '#e6d6b4', andesite: '#77849a', basalt: '#59647a', limestone: '#cfd0cb', rose: '#d9a78d', field: '#dccdb0', adobe: '#dba667', mud: '#d9a869' };
export const PAINT = { white: '#fbf5e6', red: '#c43a2a', ochre: '#eeb03c', gloss: '#a8201f', cream: '#f4e3bd' };
export const STRAW = '#f3d385', ROPE = '#c79a55', WOOD = '#9a6538', GOLD = '#ffd257', SILVER = '#eef2f6', GRASS = '#7cc043';

const v3 = new THREE.Vector3(), nm3 = new THREE.Matrix3(), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const STONEY = new Set(['ashlar', 'ashlar_big', 'polygonal', 'fieldstone']); // blocks are single stones: never show painted joints on them
class Bucket { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; } }

export class Kit {
  constructor(seed = 1) { this.b = new Map(); this.stack = [new THREE.Matrix4()]; this.cols = []; this.r = rng(seed * 7919 + 13); this.uo = [this.r() * 10, 0]; this.objs = []; }
  get m() { return this.stack[this.stack.length - 1]; }
  /** run fn in a child frame. rot = ry number or [rx,ry,rz] */
  at(x, y, z, rot, fn) { const e = Array.isArray(rot) ? new THREE.Euler(...rot, 'YXZ') : new THREE.Euler(0, rot || 0, 0), k = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z); this.stack.push(this.m.clone().multiply(k)); try { fn(this); } finally { this.stack.pop(); } return this; }
  bk(k) { let b = this.b.get(k); if (!b) this.b.set(k, b = new Bucket()); return b; }
  vert(b, p, n, uv, c, w = 0) { v3.set(...p).applyMatrix4(this.m); b.p.push(v3.x, v3.y, v3.z); nm3.setFromMatrix4(this.m); v3.set(...n).applyMatrix3(nm3).normalize(); b.n.push(v3.x, v3.y, v3.z); b.u.push(uv[0], uv[1]); b.c.push(c[0], c[1], c[2]); b.w.push(w); return b.p.length / 3 - 1; }
  /** index triple, auto-oriented to agree with its vertex normals */
  tri(b, i, j, k) {
    const P = b.p, N = b.n, ax = P[j * 3] - P[i * 3], ay = P[j * 3 + 1] - P[i * 3 + 1], az = P[j * 3 + 2] - P[i * 3 + 2], bx = P[k * 3] - P[i * 3], by = P[k * 3 + 1] - P[i * 3 + 1], bz = P[k * 3 + 2] - P[i * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, d = nx * (N[i * 3] + N[j * 3] + N[k * 3]) + ny * (N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1]) + nz * (N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]); d >= 0 ? b.i.push(i, j, k) : b.i.push(i, k, j);
  }
  /** world-size planar UV for a face with normal n */
  uv(k, p, n) { const t = tileOf(k); if (Math.abs(n[1]) > 0.75) return [p[0] / t[0], p[2] / t[1]]; return [(Math.abs(n[2]) >= Math.abs(n[0]) ? p[0] : p[2]) / t[0] + this.uo[0], p[1] / t[1]]; }
  /** planar polygon (convex). c = one colour or one per point. o:{n,uv,w} */
  poly(k, pts, c, o = {}) { const b = this.bk(k), n = o.n || norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), many = Array.isArray(c[0]); const id = pts.map((p, i) => this.vert(b, p, o.ns ? o.ns[i] : n, o.uv ? o.uv[i] : this.uv(k, p, n), many ? c[i] : c, o.w ? o.w[i] : 0)); for (let i = 1; i < id.length - 1; i++) this.tri(b, id[0], id[i], id[i + 1]); }
  /** rounded-edge block, base centre at x,y,z. o:{bev,jit,taper(top scale),skip:'bottom'} */
  block(k, x, y, z, w, h, d, c, o = {}) {
    if (STONEY.has(k)) k = 'rock'; const b = this.bk(k), bv = Math.min(o.bev ?? 0.05, w * 0.45, h * 0.45, d * 0.45), tp = o.taper ?? 1, tz = o.taperZ ?? tp, id = [], r = this.r, jit = o.jit || 0, S = [w / 2, h / 2, d / 2], dark = o.dark ?? 0.86, top = o.top ?? 1.06, uo = k === 'rock' ? r() * 7 : 0;
    for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1], j = [(r() - 0.5) * jit, (r() - 0.5) * jit, (r() - 0.5) * jit]; id.push([0, 1, 2].map(a => { const p = [0, 1, 2].map(e => s[e] * (S[e] - (e === a ? 0 : bv)) + j[e]); const sx = s[1] > 0 ? tp : 1, sz = s[1] > 0 ? tz : 1; p[0] *= sx; p[2] *= sz; const P = [x + p[0], y + h / 2 + p[1], z + p[2]], n = [0, 0, 0]; n[a] = s[a]; const q2 = this.uv(k, P, n); if (k === 'rock') { q2[0] += uo; q2[1] += uo * 0.7; } return this.vert(b, P, n, q2, mul(c, s[1] > 0 ? top : dark)); })); }
    const Q = (a, e, f, g) => { this.tri(b, a, e, f); this.tri(b, e, g, f); };
    for (let a = 0; a < 3; a++) { const e = (a + 1) % 3, f = (a + 2) % 3, A = 1 << a, E = 1 << e, F = 1 << f; for (const s of [0, A]) { if (o.noBottom && a === 1 && !s) continue; Q(id[s][a], id[s | E][a], id[s | F][a], id[s | E | F][a]); } for (const s of [0, A]) for (const t of [0, E]) { if (o.noBottom && ((a === 1 && !s) || (e === 1 && !t))) continue; Q(id[s | t][a], id[s | t | F][a], id[s | t][e], id[s | t | F][e]); } }
    for (let q = 0; q < 8; q++) if (!(o.noBottom && !(q & 2))) this.tri(b, id[q][0], id[q][1], id[q][2]);
  }
  /** tube along points. rad number|fn(t) ; flat caps */
  tube(k, pts, rad, c, o = {}) {
    const b = this.bk(k), sd = o.sides || 6, rings = []; let L = 0; const up0 = o.up || [0.01, 1, 0.02];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], e = pts[Math.min(pts.length - 1, i + 1)], t = norm(sub(e, a)); let s = norm(cross(Math.abs(t[1]) > 0.95 ? [1, 0, 0.01] : up0, t)), q = cross(t, s); if (i) L += Math.hypot(...sub(p, pts[i - 1])); const R = typeof rad === 'function' ? rad(i / (pts.length - 1)) : rad, ring = [];
      for (let j = 0; j <= sd; j++) { const an = j / sd * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), n = [0, 1, 2].map(z => s[z] * cs + q[z] * sn); ring.push(this.vert(b, [0, 1, 2].map(z => p[z] + n[z] * R), n, [j / sd, L], Array.isArray(c[0]) ? c[i] : c, o.w ? o.w(i / (pts.length - 1)) : 0)); } rings.push(ring);
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sd; j++) { this.tri(b, rings[i][j], rings[i][j + 1], rings[i + 1][j]); this.tri(b, rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]); }
    if (o.caps !== false) for (const [e, s] of [[0, -1], [pts.length - 1, 1]]) { const a = pts[Math.max(0, e - (e ? 1 : 0))], f = pts[e ? e : 1], t = mul(norm(sub(f, a)), s), ring = rings[e], cen = this.vert(b, pts[e], t, [0.5, 0.5], Array.isArray(c[0]) ? c[e] : c), ids = ring.map(q => { const P = b.p.slice(q * 3, q * 3 + 3); b.p.push(...P); v3.set(...t).transformDirection(this.m); b.n.push(v3.x, v3.y, v3.z); b.u.push(0, 0); b.c.push(...b.c.slice(q * 3, q * 3 + 3)); b.w.push(0); return b.p.length / 3 - 1; }); for (let j = 0; j < sd; j++) this.tri(b, cen, ids[j], ids[j + 1]); }
  }
  /** surface of revolution: prof = [[r,y],...] smooth */
  lathe(k, prof, c, o = {}) {
    const b = this.bk(k), sd = o.sides || 24, rings = [], t = tileOf(k); let L = 0;
    prof.forEach((p, i) => { const a = prof[Math.max(0, i - 1)], e = prof[Math.min(prof.length - 1, i + 1)]; let nr = e[1] - a[1], ny = -(e[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; if (o.inside) { nr = -nr; ny = -ny; } if (i) L += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); const ring = []; for (let j = 0; j <= sd; j++) { const an = j / sd * Math.PI * 2, s = Math.sin(an), q = Math.cos(an); ring.push(this.vert(b, [s * p[0], p[1], q * p[0]], [s * nr, ny, q * nr], [an * (o.uR || Math.max(1, prof[0][0])) / t[0], L / t[1]], Array.isArray(c[0]) ? c[i] : c)); } rings.push(ring); });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sd; j++) { this.tri(b, rings[i][j], rings[i][j + 1], rings[i + 1][j]); this.tri(b, rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]); }
  }
  ball(k, x, y, z, r, c, o = {}) { const sy = o.sy || 1, n = o.rings || 6; this.at(x, y, z, o.rot || 0, () => this.lathe(k, Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI; return [Math.max(0.0005, Math.cos(a) * r), Math.sin(a) * r * sy]; }), c, { sides: o.sides || 10 })); }
  /** grid surface P(u,v)->[x,y,z]; smooth numeric normals; out = hint direction or fn(p) */
  grid(k, nu, nv, P, c, o = {}) {
    const b = this.bk(k), pts = [], t = tileOf(k); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(P(i / nu, j / nv)); const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], id = []; let sg = 0; const nrm = (i, j) => norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))); if (o.whole) { for (let j = 0; j <= nv; j++) { const n = nrm(nu >> 1, j), h = o.out; sg += n[0] * h[0] + n[1] * h[1] + n[2] * h[2]; } }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j); let n = nrm(i, j); const h = typeof o.out === 'function' ? o.out(p) : o.out; if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 0.5) { n = nrm(i, clamp(j, 1, nv - 1)); if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 0.5) n = h ? norm(h) : [0, 1, 0]; } if (o.whole) { if (sg < 0) n = mul(n, -1); } else if (h && n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) n = mul(n, -1); const u = i / nu, v = j / nv; id.push(this.vert(b, p, n, o.uv ? o.uv(u, v, p) : [u * (o.lu || 1) / t[0], v * (o.lv || 1) / t[1]], typeof c === 'function' ? c(u, v, p) : c, o.w ? o.w(u, v) : 0)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * (nu + 1) + i], e = id[j * (nu + 1) + i + 1], f = id[(j + 1) * (nu + 1) + i], g = id[(j + 1) * (nu + 1) + i + 1]; this.tri(b, a, e, f); this.tri(b, e, g, f); }
  }
  // ---- colliders (local frame, base y)
  col(x, y, z, w, h, d, o = {}) { const { ry = 0, ...rest } = o, p = new THREE.Vector3(x, y, z).applyMatrix4(this.m), e = this.m.elements; const c = { type: 'box', x: p.x, y: p.y, z: p.z, w, h, d, ry: ry + Math.atan2(e[8], e[10]), ...rest }; this.cols.push(c); return c; }
  cyl(x, y, z, r, h, o = {}) { const p = new THREE.Vector3(x, y, z).applyMatrix4(this.m), c = { type: 'cyl', x: p.x, y: p.y, z: p.z, r, h, ...o }; this.cols.push(c); return c; }
  build(name, extra = {}) {
    const g = new THREE.Group(); g.name = name; for (const [k, b] of this.b) {
      if (!b.i.length) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (k === 'sway') q.setAttribute('aWind', new THREE.Float32BufferAttribute(b.w, 1)); q.setIndex(b.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1)); q.computeBoundingSphere(); q.computeBoundingBox();
      const m = new THREE.Mesh(q, surf(k)); m.name = name + ':' + k; m.userData.surf = k; m.castShadow = k !== 'water' && k !== 'glow'; m.receiveShadow = true; g.add(m);
    } g.userData.colliders = this.cols; Object.assign(g.userData, extra); return g;
  }
}
