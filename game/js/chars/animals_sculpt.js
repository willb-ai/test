// Organic modelling kit for every creature: a smooth-blended distance field is skinned with surface nets, painted per vertex,
// then hair, hooves, straps and tack are added on top, all weighted to one skeleton so a whole animal is 1 draw call (+ metal when close).
import * as THREE from 'three';

export const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mix3 = (a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const sst = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const hash3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** value noise 0..1 */
export function vnoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash3(X, Y, Z), hash3(X + 1, Y, Z), u), l(hash3(X, Y + 1, Z), hash3(X + 1, Y + 1, Z), u), v), l(l(hash3(X, Y, Z + 1), hash3(X + 1, Y, Z + 1), u), l(hash3(X, Y + 1, Z + 1), hash3(X + 1, Y + 1, Z + 1), u), v), w);
}
/** distance to nearest random cell point: 0 at centres, used for tufts, rosettes, scutes */
export function cells(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const a = X + i, b = Y + j, c = Z + k, dx = a + .15 + .7 * hash3(a, b, c) - x, dy = b + .15 + .7 * hash3(a + 71, b, c) - y, dz = c + .15 + .7 * hash3(a, b + 37, c) - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
  return Math.sqrt(m);
}
// ---- primitives. Mirrored ones are written for the left (+X) side and use a trailing 'L' in the bone name.
const flip = b => Array.isArray(b) ? b.map(flip) : b.endsWith('L') ? b.slice(0, -1) + 'R' : b;
/** tapered capsule. o:{k blend radius, fx width factor, s skin softness, sub carve, m mirror} */
export const cone = (bone, a, b, ra, rb, o = {}) => ({ t: 0, bone, a, b, ra, rb, ...o });
/** ellipsoid, rx = pitch of its long axis */
export const ell = (bone, c, r, o = {}) => ({ t: 1, bone, a: c, r, rot: 0, ...o });
export const ball = (bone, c, r, o) => cone(bone, c, c, r, r, o);
export function mirror(list) { const out = []; for (const p of list) { out.push(p); if (p.m) { const q = { ...p, bone: flip(p.bone), a: [-p.a[0], p.a[1], p.a[2]] }; if (p.b) q.b = [-p.b[0], p.b[1], p.b[2]]; out.push(q); } } return out; }

export class Field {
  constructor(prims, disp) {
    this.P = mirror(prims); this.disp = disp || null; this.tmp = new Float64Array(this.P.length);
    for (const p of this.P) { p.k ??= .05; p.fx ??= 1; p.s ??= .035; if (p.t === 0) { const r = Math.max(p.ra, p.rb), rx = r * Math.max(1, p.fx); p.lo = [Math.min(p.a[0], p.b[0]) - rx, Math.min(p.a[1], p.b[1]) - r, Math.min(p.a[2], p.b[2]) - r]; p.hi = [Math.max(p.a[0], p.b[0]) + rx, Math.max(p.a[1], p.b[1]) + r, Math.max(p.a[2], p.b[2]) + r]; p.cr = Math.cos(0); } else { const r = Math.max(p.r[1], p.r[2]); p.lo = [p.a[0] - p.r[0], p.a[1] - r, p.a[2] - r]; p.hi = [p.a[0] + p.r[0], p.a[1] + r, p.a[2] + r]; p.c = Math.cos(p.rot); p.sn = Math.sin(p.rot); } }
    this.lo = [0, 1, 2].map(i => Math.min(...this.P.map(p => p.lo[i]))); this.hi = [0, 1, 2].map(i => Math.max(...this.P.map(p => p.hi[i])));
  }
  one(p, x, y, z) {
    if (p.t === 0) { const fx = p.fx, ax = p.a[0], bx = (p.b[0] - ax) / fx, by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], px = (x - ax) / fx, py = y - p.a[1], pz = z - p.a[2], L = bx * bx + by * by + bz * bz; let t = L > 1e-9 ? (px * bx + py * by + pz * bz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; p._t = t; const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.ra - (p.rb - p.ra) * t) * (fx < 1 ? .5 + .5 * fx : 1); }
    const px = x - p.a[0], qy = y - p.a[1], qz = z - p.a[2], py = qy * p.c + qz * p.sn, pz = -qy * p.sn + qz * p.c, r = p.r, a = px / r[0], b = py / r[1], c = pz / r[2], k0 = Math.sqrt(a * a + b * b + c * c); if (k0 < 1e-4) return -Math.min(r[0], r[1], r[2]); const u = a / r[0], v = b / r[1], w = c / r[2]; return k0 * (k0 - 1) / Math.sqrt(u * u + v * v + w * w);
  }
  d(x, y, z) {
    let d = 1e3; const P = this.P;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], lo = p.lo, hi = p.hi, k = p.k, ex = x < lo[0] ? lo[0] - x : x > hi[0] ? x - hi[0] : 0, ey = y < lo[1] ? lo[1] - y : y > hi[1] ? y - hi[1] : 0, ez = z < lo[2] ? lo[2] - z : z > hi[2] ? z - hi[2] : 0, lim = (p.sub ? k : d + k); if (lim < 0 || ex * ex + ey * ey + ez * ez > lim * lim) continue;
      const e = this.one(p, x, y, z);
      if (p.sub) { const h = Math.max(0, Math.min(1, .5 - .5 * (e + d) / k)); d = d + (-e - d) * h + k * h * (1 - h); }
      else { let h = .5 + .5 * (e - d) / k; h = h < 0 ? 0 : h > 1 ? 1 : h; d = e + (d - e) * h - k * h * (1 - h); }
    }
    return this.disp && d < .2 ? d + this.disp(x, y, z) : d;
  }
  grad(x, y, z, e, out) { const a = this.d(x + e, y, z) - this.d(x - e, y, z), b = this.d(x, y + e, z) - this.d(x, y - e, z), c = this.d(x, y, z + e) - this.d(x, y, z - e), l = Math.hypot(a, b, c) || 1; out[0] = a / l; out[1] = b / l; out[2] = c / l; return l / (2 * e); }
  /** up to 4 bone influences -> [[bone,w]...] */
  weights(x, y, z) {
    const P = this.P, D = this.tmp; let m = 1e9, mi = 0; for (let i = 0; i < P.length; i++) { D[i] = P[i].sub ? 1e9 : this.one(P[i], x, y, z); P[i]._tt = P[i]._t; if (D[i] < m) { m = D[i]; mi = i; } }
    const W = {}, s0 = P[mi].s; for (let i = 0; i < P.length; i++) { const q = D[i] - m, s = (s0 + P[i].s) * .5; if (q > s * 5) continue; const w = Math.exp(-q / s), b = P[i].bone; if (Array.isArray(b)) { const f = (b.length - 1) * P[i]._tt, j = Math.min(b.length - 2, Math.floor(f)), g = sst(0, 1, f - j); W[b[j]] = (W[b[j]] || 0) + w * (1 - g); W[b[j + 1]] = (W[b[j + 1]] || 0) + w * g; } else W[b] = (W[b] || 0) + w; }
    const e = Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((a, b) => a + b[1], 0); for (const q of e) q[1] /= t; return e;
  }
  /** march from far along -dir (towards origin o) until the surface + off; returns point */
  hit(o, dir, off = .01, far = .9) { let t = far; for (let i = 0; i < 48; i++) { const d = this.d(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t) - off; if (d < .0015) break; t -= d * .8; if (t <= 0) { t = 0; break; } } return [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t]; }
}

export class Builder {
  constructor(boneIndex) { this.bi = boneIndex; this.p = []; this.n = []; this.c = []; this.si = []; this.sw = []; this.ix = []; }
  get count() { return this.p.length / 3; }
  w(b) { if (typeof b === 'string') b = [[b, 1]]; for (let i = 0; i < 4; i++) { this.si.push(b[i] ? this.bi[b[i][0]] ?? 0 : 0); this.sw.push(b[i] ? b[i][1] : 0); } }
  v(p, n, c, w) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.w(w); return this.count - 1; }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d) { this.ix.push(a, b, c, a, c, d); }
  /** skin a Field. h:[hx,hy,hz] voxel size; paint(p,n,ao,w)->rgb */
  surface(F, h, paint, { sym = true, ao = .06 } = {}) {
    const key = h.join(), hit = (F.cache ||= {})[key]; if (hit) { const off = this.count; for (const q of hit.v) { const cc = paint(q[0], q[1], q[2], q[3]), s = .68 + .32 * q[2]; this.v(q[0], q[1], [cc[0] * (s * .8 + .2), cc[1] * s, cc[2] * (s * .95 + .05)], q[3]); } for (const i of hit.ix) this.ix.push(i + off); return this; } const rec = F.cache[key] = { v: [], ix: [] }, off0 = this.count, ix0 = this.ix.length;
    const [hx, hy, hz] = h, nx = Math.ceil(Math.max(-F.lo[0], F.hi[0]) / hx) + 2, NX = 2 * nx + 1, y0 = F.lo[1] - hy * 1.6, NY = Math.ceil((F.hi[1] - y0) / hy) + 3, z0 = F.lo[2] - hz * 1.6, NZ = Math.ceil((F.hi[2] - z0) / hz) + 3, S = new Float32Array(NX * NY * NZ), I = (i, j, k) => i + NX * (j + NY * k);
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) { const y = y0 + j * hy, z = z0 + k * hz; for (let i = 0; i < NX; i++) { if (sym && i > nx) { S[I(i, j, k)] = S[I(2 * nx - i, j, k)]; continue; } S[I(i, j, k)] = F.d((i - nx) * hx, y, z); } }
    const id = new Int32Array(NX * NY * NZ).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8), g = [0, 0, 0], eps = Math.min(hx, hy, hz) * .5;
    for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      let m = 0; for (let q = 0; q < 8; q++) { v[q] = S[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
      x = (i - nx + x / c) * hx; y = y0 + (j + y / c) * hy; z = z0 + (k + z / c) * hz;
      for (let q = 0; q < 2; q++) { const d = F.d(x, y, z), sl = F.grad(x, y, z, eps, g), s = Math.max(-hx * .5, Math.min(hx * .5, d / Math.max(.4, sl))); x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; }
      F.grad(x, y, z, eps * 1.3, g); if (F.disp) { const D = F.disp, q = [0, 0, 0]; F.disp = null; F.grad(x, y, z, eps * 1.3, q); F.disp = D; for (let e = 0; e < 3; e++) g[e] = g[e] * .38 + q[e] * .62; const l = Math.hypot(...g) || 1; g[0] /= l; g[1] /= l; g[2] /= l; } const A = Math.max(0, Math.min(1, F.d(x + g[0] * ao, y + g[1] * ao, z + g[2] * ao) / ao * .6 + F.d(x + g[0] * ao * 2.6, y + g[1] * ao * 2.6, z + g[2] * ao * 2.6) / (ao * 2.6) * .4)), w = F.weights(x, y, z), p = [x, y, z];
      rec.v.push([p, [g[0], g[1], g[2]], A, w]); const cc = paint(p, g, A, w), s = .68 + .32 * A; id[I(i, j, k)] = this.v(p, g, [cc[0] * (s * .8 + .2), cc[1] * s, cc[2] * (s * .95 + .05)], w);
    }
    for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const a = S[I(i, j, k)] < 0; const q = (A, B, C, D, f) => { if (A < 0 || B < 0 || C < 0 || D < 0) return; f ? this.quad(A, B, C, D) : this.quad(D, C, B, A); };
      if (a !== S[I(i + 1, j, k)] < 0) q(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], a);
      if (a !== S[I(i, j + 1, k)] < 0) q(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], a);
      if (a !== S[I(i, j, k + 1)] < 0) q(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], a);
    }
    for (let i = ix0; i < this.ix.length; i++) rec.ix.push(this.ix[i] - off0); return this;
  }
  /** swept tube through points. r: number | t=>number | t=>[wide,thin]; bones: name | chain array along t | fn(t,p)->weights; c: rgb | fn(t,a) */
  tube(pts, r, bones, c, { seg = 6, n = 0, side = [1, 0, 0], cap = true } = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), N = n || Math.max(1, pts.length * 2), P = new THREE.Vector3(), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), base = this.count;
    for (let i = 0; i <= N; i++) {
      const t = i / N; pts.length > 1 ? cv.getPoint(t, P) : P.set(...pts[0]); cv.getTangent(t, T); A.set(...side).addScaledVector(T, -T.dot(A.set(...side))); if (A.lengthSq() < 1e-6) A.set(0, 1, 0.01).addScaledVector(T, -T.y); A.normalize(); B.crossVectors(T, A).normalize();
      const q = typeof r === 'function' ? r(t) : r, ra = Array.isArray(q) ? q[0] : q, rb = Array.isArray(q) ? q[1] : q; let w = bones; if (typeof bones === 'function') w = bones(t, [P.x, P.y, P.z]); else if (Array.isArray(bones) && typeof bones[0] === 'string') { const f = t * (bones.length - 1), j = Math.min(bones.length - 2, Math.floor(f)), g = f - j; w = bones.length === 1 ? bones[0] : [[bones[j], 1 - g], [bones[j + 1], g]]; }
      for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nx = A.x * ca * rb + B.x * sa * ra, ny = A.y * ca * rb + B.y * sa * ra, nz = A.z * ca * rb + B.z * sa * ra, l = Math.hypot(nx, ny, nz) || 1; this.v([P.x + A.x * ca * ra + B.x * sa * rb, P.y + A.y * ca * ra + B.y * sa * rb, P.z + A.z * ca * ra + B.z * sa * rb], l > 1e-7 ? [nx / l, ny / l, nz / l] : [A.x * ca + B.x * sa, A.y * ca + B.y * sa, A.z * ca + B.z * sa], typeof c === 'function' ? c(t, a) : c, w); }
      if (i) for (let k = 0; k < seg; k++) { const a = base + (i - 1) * seg + k, b = base + (i - 1) * seg + (k + 1) % seg; this.quad(a, b, b + seg, a + seg); }
    }
    if (cap) for (const e of [0, 1]) { const o = base + (e ? N * seg : 0); for (let k = 1; k < seg - 1; k++) e ? this.tri(o, o + k, o + k + 1) : this.tri(o, o + k + 1, o + k); }
    return this;
  }
  /** tapered hair / feather / leaf lock */
  lock(pts, w, th, bones, c, o = {}) { const tip = o.tip ?? .04, peak = o.peak ?? .3; return this.tube(pts, t => { const s = t < peak ? .55 + .45 * Math.sin(t / peak * Math.PI / 2) : tip + (1 - tip) * Math.cos((t - peak) / (1 - peak) * Math.PI / 2) ** .8; return [w * s, th * (s * .8 + .2 * (1 - t))]; }, bones, c, { seg: 5, n: 6, ...o }); }
  /** ellipsoid blob, dir optional long axis (local z) */
  blob(p, r, bone, c, { seg = 8, rings = 6, q = null, from = 0, to = 1 } = {}) {
    const R = typeof r === 'number' ? [r, r, r] : r, b = this.count, V = new THREE.Vector3(), Nn = new THREE.Vector3();
    for (let i = 0; i <= rings; i++) { const a = Math.PI * (from + (to - from) * i / rings), y = Math.cos(a), s = Math.sin(a); for (let k = 0; k <= seg; k++) { const f = k / seg * Math.PI * 2, x = Math.cos(f) * s, z = Math.sin(f) * s; V.set(x * R[0], y * R[1], z * R[2]); Nn.set(x / R[0], y / R[1], z / R[2]).normalize(); if (q) { V.applyQuaternion(q); Nn.applyQuaternion(q); } this.v([p[0] + V.x, p[1] + V.y, p[2] + V.z], [Nn.x, Nn.y, Nn.z], typeof c === 'function' ? c(x, y, z) : c, bone); if (i && k) { const o = b + i * (seg + 1) + k, u = o - seg - 1; this.quad(u - 1, u, o, o - 1); } } }
    return this;
  }
  /** lathe around +Y at p: prof [[r,y]...] ; sx,sz squash */
  lathe(p, prof, bone, c, { seg = 10, sx = 1, sz = 1, rx = 0 } = {}) {
    const b = this.count, cr = Math.cos(rx), sr = Math.sin(rx); prof.forEach(([r, y], i) => { const P = prof[Math.max(0, i - 1)], Q = prof[Math.min(prof.length - 1, i + 1)], dy = Q[1] - P[1], dr = Q[0] - P[0], l = Math.hypot(dy, dr) || 1; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, x = Math.cos(a) * r * sx, z = Math.sin(a) * r * sz, nx = Math.cos(a) * -dy / l, nz = Math.sin(a) * -dy / l, ny = dr / l; this.v([p[0] + x, p[1] + y * cr - z * sr, p[2] + y * sr + z * cr], [nx, ny * cr - nz * sr, ny * sr + nz * cr], typeof c === 'function' ? c(i, a) : c, bone); if (i && k) { const o = b + i * (seg + 1) + k, u = o - seg - 1; this.quad(u - 1, u, o, o - 1); } } });
    return this; // profile must run top -> bottom for outward faces
  }
  /** strap hugging the field: loop of rays from o in plane (u,v), angles a0..a1, ribbon width along nrm */
  strap(F, o, u, v, nrm, a0, a1, wd, c, { n = 24, off = .012, th = .006, bones = null, far = .9 } = {}) {
    const b = this.count; for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, d = [0, 1, 2].map(q => u[q] * Math.cos(a) + v[q] * Math.sin(a)), L = [], ww = typeof wd === 'function' ? wd(i / n) : wd;
      for (const s of [-1, 1]) L.push(F.hit([0, 1, 2].map(q => o[q] + nrm[q] * s * ww / 2), d, off, far)); const w = bones || F.weights(...L[0]), g = [0, 0, 0]; F.grad((L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2, (L[0][2] + L[1][2]) / 2, .02, g);
      const cc = typeof c === 'function' ? c(i / n) : c, e = [0, 1, 2].map(q => L[1][q] - L[0][q]), el = Math.hypot(...e) || 1, E = e.map(x => x / el), at = (p, k) => p.map((x, q) => x + g[q] * k);
      this.v(at(L[0], -off), E.map(x => -x), cc, w); this.v(at(L[0], th), g.map((x, q) => x - E[q] * .5), cc, w); this.v(at(L[1], th), g.map((x, q) => x + E[q] * .5), cc, w); this.v(at(L[1], -off), E, cc, w);
      if (i) for (let k = 0; k < 3; k++) { const q = b + i * 4 + k; this.orient(q - 4, q - 3, q + 1, q); }
    } return this;
  }
  /** quad whose winding is corrected to agree with its vertex normals */
  orient(a, b, c, d) { const P = this.p, N = this.n, g = (i, k) => P[i * 3 + k], ux = g(c, 0) - g(a, 0), uy = g(c, 1) - g(a, 1), uz = g(c, 2) - g(a, 2), vx = g(d, 0) - g(b, 0), vy = g(d, 1) - g(b, 1), vz = g(d, 2) - g(b, 2), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; let s = 0; for (const i of [a, b, c, d]) s += nx * N[i * 3] + ny * N[i * 3 + 1] + nz * N[i * 3 + 2]; s >= 0 ? this.quad(a, b, c, d) : this.quad(d, c, b, a); }
  /** cloth draped over the field. at(s,t)->{o,d} ray; c(s,t)->rgb; flare pushes the lower hem out */
  drape(F, at, c, { ns = 16, nt = 10, off = .014, bones = null, flare = 0, far = .9 } = {}) {
    const G = []; for (let j = -1; j <= nt + 1; j++) for (let i = -1; i <= ns + 1; i++) { const s = Math.max(0, Math.min(1, i / ns)), t = Math.max(0, Math.min(1, j / nt)), rim = i < 0 || i > ns || j < 0 || j > nt, r = at(s, t), q = F.hit(r.o, r.d, rim ? .001 : off + flare * Math.abs(2 * s - 1) ** 3, far); G.push({ q, s, t, rim }); }
    const W = ns + 3, b = this.count, P = (i, j) => G[Math.max(0, Math.min(nt + 2, j)) * W + Math.max(0, Math.min(ns + 2, i))].q;
    for (let j = 0; j < nt + 3; j++) for (let i = 0; i < W; i++) { const g = G[j * W + i], a = P(i - 1, j), e = P(i + 1, j), f = P(i, j - 1), h = P(i, j + 1), A = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], B = [h[0] - f[0], h[1] - f[1], h[2] - f[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = Math.hypot(...n) || 1; const gr = [0, 0, 0]; F.grad(...g.q, .03, gr); const sg = n[0] * gr[0] + n[1] * gr[1] + n[2] * gr[2] < 0 ? -1 : 1; n = n.map(x => x / l * sg); this.v(g.q, n, c(g.s, g.t, g.rim), bones || F.weights(...g.q)); if (i && j) { const o = b + j * W + i; this.orient(o - W - 1, o - W, o, o - 1); } }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.count * 2), 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.ix); g.computeBoundingSphere(); g.userData.shared = true; return g;
  }
}
/** bones:{name:[parent,x,y,z]} absolute bind positions, identity rests */
export function makeRig(B) {
  const root = new THREE.Group(), bones = {}, list = []; for (const n in B) { const [p, x, y, z] = B[n], b = new THREE.Bone(), q = p ? B[p] : [0, 0, 0, 0]; b.name = n; b.position.set(x - q[1], y - q[2], z - q[3]); b.userData.rest = b.position.clone(); bones[n] = b; list.push(b); (p ? bones[p] : root).add(b); }
  root.updateMatrixWorld(true); return { root, bones, list, skeleton: new THREE.Skeleton(list) };
}
export const boneIndex = B => Object.fromEntries(Object.keys(B).map((n, i) => [n, i]));
