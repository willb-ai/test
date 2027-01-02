// Mesh builder, atlas and skin-weight helpers for the human generator. Everything is authored in bind space of a 1.70 m person.
import { surfOf } from './human_mat.js';
import * as THREE from 'three';
import { BONES, BONE_NAMES, BIND } from './rig.js';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
// ------------------------------------------------------------------ extra face + finger bones (appended after the 24 rig bones)
// name: [parent, x, y, z] ; face bones are in head space (before headScale), finger bones in hand space for the LEFT hand (x mirrored for right)
export const EYE = { x: 0.0318, y: 0.058, z: 0.0715, r: 0.018 };
const FACE_BONES = { jaw: [0, 0.014, 0.004] };
for (const [s, k] of [['L', 1], ['R', -1]]) { FACE_BONES['eye' + s] = FACE_BONES['lidU' + s] = FACE_BONES['lidL' + s] = [k * EYE.x, EYE.y, EYE.z]; FACE_BONES['browI' + s] = [k * 0.014, 0.079, 0.095]; FACE_BONES['browO' + s] = [k * 0.042, 0.081, 0.085]; FACE_BONES['corn' + s] = [k * 0.025, -0.0035, 0.09]; }
const FINGER = { fing1: ['hand', -0.002, -0.083, 0], fing2: ['fing1', 0, -0.033, 0], fing3: ['fing2', 0, -0.022, 0], thumb1: ['hand', -0.006, -0.03, 0.026], thumb2: ['thumb1', -0.004, -0.028, 0.016] };
export const XBONES = {}; for (const n in FACE_BONES) XBONES[n] = ['head', ...FACE_BONES[n]];
for (const [s, k] of [['L', 1], ['R', -1]]) for (const n in FINGER) { const [p, x, y, z] = FINGER[n]; XBONES[n + s] = [p + s, k * x, y, z]; }
export const ALL_BONES = [...BONE_NAMES, ...Object.keys(XBONES)], BI = Object.fromEntries(ALL_BONES.map((n, i) => [n, i]));
/** adds face+finger bones to a rig and returns a new Skeleton over all of them */
export function extendRig(rig, headScale) {
  const k = rig.k, list = [...rig.list]; for (const n in XBONES) { const [p, x, y, z] = XBONES[n], b = new THREE.Bone(), s = p === 'head' ? k * headScale : k; b.name = n; b.position.set(x * s, y * s, z * s); b.userData.rest = b.position.clone(); rig.bones[n] = b; rig.bones[p].add(b); list.push(b); }
  rig.root.updateMatrixWorld(true); return new THREE.Skeleton(list);
}
// ------------------------------------------------------------------ weights: flat arrays [bone, w, bone, w...]
const H = BIND;
export const W1 = n => [BI[n], 1];
export function torsoW(x, y, z) {
  const ax = Math.abs(x), S = x > 0 ? 'L' : 'R'; let hip = 1 - ss(0.96, 1.1, y), ch = ss(1.13, 1.28, y), sp = Math.max(0, 1 - hip - ch), nk = ss(1.43, 1.5, y) * (1 - ss(0.07, 0.12, ax)); ch -= nk * ch;
  const sh = ss(0.1, 0.2, ax) * ss(1.25, 1.37, y), a = []; if (hip > 0.01) a.push(BI.hips, hip); if (sp > 0.01) a.push(BI.spine, sp); if (ch > 0.01) a.push(BI.chest, ch * (1 - sh)); if (nk > 0.01) a.push(BI.neck, nk); if (sh > 0.01) a.push(BI['clav' + S], ch * sh * 0.45, BI['upperArm' + S], ch * sh * 0.55); return a;
}
export function armW(S) { return (x, y, z) => { const sh = ss(1.43, 1.34, y), el = ss(1.165, 1.075, y), wr = ss(0.9, 0.865, y); return [BI['clav' + S], (1 - sh), BI['upperArm' + S], sh * (1 - el), BI['foreArm' + S], el * (1 - wr), BI['hand' + S], wr]; }; }
export function legW(S) { return (x, y, z) => { const hp = ss(0.95, 0.83, y), kn = ss(0.53, 0.41, y), an = ss(0.11, 0.06, y); return [BI.hips, 1 - hp, BI['thigh' + S], hp * (1 - kn), BI['shin' + S], kn * (1 - an), BI['foot' + S], an]; }; }
/** skirts, tunic hems, robes: thighs by side, skirt bones front/back, shins for long robes */
export function skirtW(x, y, z) {
  if (y > 0.97) return torsoW(x, y, z);
  const t = ss(0.97, 0.74, y), l = ss(-0.09, 0.09, x), f = ss(-0.07, 0.07, z), sk = t * 0.42, th = t * 0.58, sn = ss(0.52, 0.2, y) * 0.75;
  const a = [BI.hips, 1 - t, BI.skirtF, sk * f * (1 - sn * .6), BI.skirtB, sk * (1 - f) * (1 - sn * .6), BI.thighL, th * l * (1 - sn), BI.thighR, th * (1 - l) * (1 - sn)]; if (sn > 0.01) { const q = th * sn + sk * sn * .6; a.push(BI.shinL, q * l, BI.shinR, q * (1 - l)); } return a;
}
export function cloakW(x, y, z) { // continuous down the back; shoulders follow chest
  const a = ss(1.42, 1.25, y), b = ss(1.12, 0.84, y), c = ss(0.74, 0.46, y), s = ss(1.36, 1.42, y) * ss(0.08, 0.2, Math.abs(x)); return [BI.chest, (1 - a) * (1 - s * .6), BI[x > 0 ? 'clavL' : 'clavR'], (1 - a) * s * .6, BI.cloak1, a * (1 - b), BI.cloak2, b * (1 - c), BI.cloak3, c];
}
// ------------------------------------------------------------------ builder
export class MB {
  constructor(q = 0) { this.q = q; this.p = []; this.n = []; this.uv = []; this.c = []; this.si = []; this.sw = []; this.idx = []; this.sf = []; this.headScale = 1; }
  get count() { return this.p.length / 3; }
  seg(n, min = 4) { return Math.max(min, Math.round(n * [.88, 0.58, 0.32][this.q])); }
  _w(w) { // keep the 4 biggest
    let n = w.length / 2; if (n > 4) { const a = []; for (let i = 0; i < w.length; i += 2) a.push([w[i], w[i + 1]]); a.sort((m, o) => o[1] - m[1]); w = a.slice(0, 4).flat(); n = 4; }
    let t = 0; for (let i = 0; i < n; i++) t += Math.max(0, w[i * 2 + 1]); t = t || 1; for (let i = 0; i < 4; i++) { this.si.push(i < n ? w[i * 2] : 0); this.sw.push(i < n ? Math.max(0, w[i * 2 + 1]) / t : 0); }
  }
  /** fn(u,v,i,j) -> {p:[x,y,z], w:[bone,weight..], c?:[r,g,b]|number, uv?:[a,b]}. cell = atlas cell. opts: closeU, cell, rep:[u,v] (cell sub-range), flip, out (centre fn or point to orient outward), skip(i,j), weld */
  grid(nu, nv, fn, o = {}) {
    const b = this.count, n = (nu + 1) * (nv + 1), P = [], cell = o.cell; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, r = fn(u, v, i, j), p = r.p; P.push(p); this.p.push(p[0], p[1], p[2]); this._w(r.w); const c = r.c ?? 1; typeof c === 'number' ? this.c.push(c, c, c) : this.c.push(c[0], c[1], c[2]);
      const t = r.uv || [u, v], q = (r.cell || cell); q ? this.uv.push(q.u(t[0]), q.v(t[1])) : this.uv.push(t[0], t[1]); const h = r.h; this.sf.push(o.surf ?? q?.k ?? 0, h ? h[0] : u * 20, h ? h[1] : 0);
    }
    const I = [], tri = (a, c, d) => { const A = P[a], B = P[c], C = P[d]; if (near(A, B) || near(B, C) || near(A, C)) return; I.push(a, c, d); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip && o.skip(i, j)) continue; const a = j * (nu + 1) + i, d = a + nu + 1; if ((i + j) & 1 || o.diag === 0) { tri(a, d, a + 1); tri(a + 1, d, d + 1); } else { tri(a, d, d + 1); tri(a, d + 1, a + 1); } }
    this._finish(b, P, I, o); return b;
  }
  tris(P, I, { w, c = 1, cell, uv, flip, out } = {}) { const b = this.count; P.forEach((p, k) => { this.p.push(...p); this._w(typeof w === 'function' ? w(p[0], p[1], p[2]) : w); const q = typeof c === 'function' ? c(p, k) : c; typeof q === 'number' ? this.c.push(q, q, q) : this.c.push(...q); const t = uv ? (typeof uv === 'function' ? uv(p, k) : uv[k]) : [.5, .5]; cell ? this.uv.push(cell.u(t[0]), cell.v(t[1])) : this.uv.push(...t); this.sf.push(cell?.k ?? 0, 0, 0); }); this._finish(b, P, [...I], { flip, out }); }
  _finish(b, P, I, o) {
    const N = P.length, acc = new Map(), key = P.map(p => (Math.round(p[0] * 5000) + 16384) * 1073741824 + (Math.round(p[1] * 5000) + 16384) * 32768 + Math.round(p[2] * 5000) + 16384);
    const nr = new Float64Array(N * 3); let dir = 0;
    for (let t = 0; t < I.length; t += 3) { const A = P[I[t]], B = P[I[t + 1]], C = P[I[t + 2]], x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = C[0] - A[0], y2 = C[1] - A[1], z2 = C[2] - A[2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      for (let k = 0; k < 3; k++) { const K = o.weld === false ? I[t + k] : key[I[t + k]]; let s = acc.get(K); if (!s) acc.set(K, s = [0, 0, 0]); s[0] += nx; s[1] += ny; s[2] += nz; }
      if (o.out) { const q = typeof o.out === 'function' ? o.out(A) : o.out; dir += nx * (A[0] - q[0]) + ny * (A[1] - q[1]) + nz * (A[2] - q[2]); } }
    const fl = o.out ? dir < 0 : !!o.flip, sg = fl ? -1 : 1;
    for (let k = 0; k < N; k++) { const s = acc.get(o.weld === false ? k : key[k]) || [0, 1, 0], l = Math.hypot(s[0], s[1], s[2]); let n = l > 1e-13 ? [s[0] / l * sg, s[1] / l * sg, s[2] / l * sg] : [0, 1, 0]; if (o.normal) n = o.normal(P[k], n, k) || n; this.n.push(n[0], n[1], n[2]); }
    for (let t = 0; t < I.length; t += 3) fl ? this.idx.push(b + I[t], b + I[t + 2], b + I[t + 1]) : this.idx.push(b + I[t], b + I[t + 1], b + I[t + 2]);
  }
  /** smooth tube through stations [{p:[x,y,z], r:[side,front]|n, c?, e?(superellipse), s?:{}}]. ref = 'front' direction of ring angle 0. opts: seg, sub (rows per span), w, cell, cap:[start,end] 0 none 1 dome, mod(a,t,rowT)->radius multiplier or offset in m, col(a,t,p) */
  tube(st, o = {}) {
    const sub = Math.max(1, Math.round((o.sub ?? 3) * [1, 0.67, 0.34][this.q])), seg = this.seg(o.seg ?? 12, o.min ?? 5), rows = [], m = st.length - 1;
    const g = (k, f) => f(st[clamp(k, 0, m)]), cr = (f, k, t) => { const a = g(k - 1, f), b = g(k, f), c = g(k + 1, f), d = g(k + 2, f); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
    const R = i => s => Array.isArray(s.r) ? s.r[i] : s.r;
    for (let k = 0; k < m; k++) for (let j = 0; j < sub + (k === m - 1 ? 1 : 0); j++) { const t = j / sub; rows.push({ p: [0, 1, 2].map(i => cr(s => s.p[i], k, t)), rx: Math.max(0, cr(R(0), k, t)), rz: Math.max(0, cr(R(1), k, t)), e: cr(s => s.e ?? (o.e ?? 2), k, t), t: (k + t) / m, c: cr(s => s.c ?? 1, k, t), v: (k + t) / m }); }
    const n = rows.length; rows.forEach((r, k) => { const a = rows[Math.max(0, k - 1)].p, b = rows[Math.min(n - 1, k + 1)].p; r.T = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); });
    const cap = o.cap || [0, 0], dome = (r, sg) => { const h = Math.min(r.rx, r.rz) * (o.capH ?? 0.7), f = (q, d) => ({ ...r, p: r.p.map((v, i) => v + r.T[i] * sg * h * d), rx: r.rx * q, rz: r.rz * q }); return this.q > 1 ? [f(0.001, .6)] : [f(0.72, 0.62), f(0.001, 1)]; };
    if (cap[0]) rows.unshift(...dome(rows[0], -1).reverse()); if (cap[1]) rows.push(...dome(rows[rows.length - 1], 1));
    const ref = o.ref || [0, 0, 1]; for (const r of rows) { const T = r.T, d = ref[0] * T[0] + ref[1] * T[1] + ref[2] * T[2]; r.F = nrm([ref[0] - T[0] * d, ref[1] - T[1] * d, ref[2] - T[2] * d]); r.S = o.side ? nrm(crs(r.F, T)).map(v => v * o.side) : crs(r.F, T).map((v, i, a) => v * (a[0] < 0 ? -1 : 1)); }
    const nv = rows.length - 1, cent = []; return this.grid(seg, nv, (u, v, i, j) => {
      const r = rows[j], a = (i % seg) / seg * TAU, ca = cos(a), sa = sin(a), e = 2 / r.e; let x = Math.sign(sa) * Math.pow(Math.abs(sa), e), z = Math.sign(ca) * Math.pow(Math.abs(ca), e), d = o.mod ? o.mod(a, r.t, r) : 0; const l = Math.hypot(x, z) || 1, rx = r.rx > .0006 ? r.rx + d : r.rx, rz = r.rz > .0006 ? r.rz + d : r.rz;
      const p = [0, 1, 2].map(q => r.p[q] + r.S[q] * x * rx + r.F[q] * z * rz); const w = typeof o.w === 'function' ? o.w(p[0], p[1], p[2], a, r.t) : o.w; return { p, w, c: o.col ? o.col(a, r.t, p, r.c) : r.c, uv: [o.ur ? lerp(o.ur[0], o.ur[1], u) : u, o.vr ? lerp(o.vr[0], o.vr[1], r.v) : r.v], h: [u * (o.strand || 12), r.t] };
    }, { surf: o.surf, cell: o.cell, skip: o.skip && ((i, j) => o.skip(i / seg * TAU, rows[j].t)), out: o.out || (A => { let bd = 1e9, bp = A; for (const r of rows) { const d = (r.p[0] - A[0]) ** 2 + (r.p[1] - A[1]) ** 2 + (r.p[2] - A[2]) ** 2; if (d < bd) bd = d, bp = r.p; } return bp; }) });
  }
  /** flat leaf-like lock of hair / feather barb through points; width, thickness */
  lock(pts, wd, th, o = {}) { const n = pts.length - 1; this.tube(pts.map((p, i) => { const t = i / n, f = o.prof ? o.prof(t) : Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)), 0.8); return { p, r: [wd * Math.max(f, 0.02), th * Math.max(f, 0.02)], c: (o.c0 ?? 0.85) + ((o.c1 ?? 1.15) - (o.c0 ?? 0.85)) * t }; }), { seg: o.seg ?? 6, sub: o.sub ?? 2, ref: o.ref || [0, 0, 1], w: o.w, cell: o.cell, cap: [0, 0], e: 2, min: 4, col: o.col, strand: o.strand, surf: o.surf }); }
  /** rigid convenience: lathe around axis with profile [[r,h]...], frame {o:[x,y,z], y:dir, } */
  lathe(prof, o = {}) { const Y = nrm(o.axis || [0, 1, 0]), A = nrm(Math.abs(Y[2]) > .9 ? crs([1, 0, 0], Y) : crs([0, 0, 1], Y)).map(v => v), X = A, Z = crs(X, Y), C = o.at || [0, 0, 0], s = this.seg(o.seg ?? 20, 6), sx = o.sx ?? 1, sz = o.sz ?? 1; return this.grid(s, prof.length - 1, (u, v, i, j) => { const a = (i % s) / s * TAU, [r, h] = prof[j], m = o.mod ? o.mod(a, j / (prof.length - 1)) : 1, x = cos(a) * r * sx * m, z = sin(a) * r * sz * m, p = [0, 1, 2].map(q => C[q] + X[q] * x + Z[q] * z + Y[q] * h); return { p, w: typeof o.w === 'function' ? o.w(...p) : o.w, c: o.col ? o.col(a, v, p) : (o.c ?? 1), uv: o.planar ? [.5 + cos(a) * .5 * r / o.planar, .5 + sin(a) * .5 * r / o.planar] : [u, v] }; }, { cell: o.cell, out: o.inside ? undefined : (o.out || (p => { const h = (p[0] - C[0]) * Y[0] + (p[1] - C[1]) * Y[1] + (p[2] - C[2]) * Y[2], k = h * .6; return [C[0] + Y[0] * k, C[1] + Y[1] * k, C[2] + Y[2] * k]; })), flip: o.flip }); }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c.map(v => Math.min(1.6, v)), 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.sf, 3)); g.setIndex(this.idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -.2, -1.2), new THREE.Vector3(1.2, 2.2, 1.2)); return g;
  }
}
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 2e-5;
export const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** monotone-ish table lookup with smooth interpolation: rows [[x, v1, v2..],...] sorted ascending */
export function table(rows, x) { const n = rows.length; if (x <= rows[0][0]) return rows[0].slice(1); if (x >= rows[n - 1][0]) return rows[n - 1].slice(1); let k = 0; while (rows[k + 1][0] < x) k++; const a = rows[Math.max(0, k - 1)], b = rows[k], c = rows[k + 1], d = rows[Math.min(n - 1, k + 2)], t = (x - b[0]) / (c[0] - b[0]), h = c[0] - b[0]; return b.slice(1).map((v, i) => { const q = i + 1, m0 = (c[q] - a[q]) / (c[0] - a[0] || 1) * h, m1 = (d[q] - b[q]) / (d[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[q] + (t3 - t2) * m1; }); }
// ------------------------------------------------------------------ colour helpers
export const rgb = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, c >> 8 & 255, c & 255]; }, hex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lerp(v, y[i], t))); };
export const shade = (c, k) => k < 0 ? mix(c, hueDark(c), -k) : mix(c, '#fff4dc', k), rgba = (c, a) => { const q = rgb(c); return `rgba(${q[0]},${q[1]},${q[2]},${a})`; };
const hueDark = c => { const [r, g, b] = rgb(c); return hex([r * .22 + 6, g * .16 + 2, b * .26 + 14]); }; // shadows drift cool
// ------------------------------------------------------------------ atlas
export class Atlas {
  constructor(size, scale) { this.size = size; this.H = size * 1.5; this.k = scale; this.cv = document.createElement('canvas'); this.cv.width = size; this.cv.height = this.H; this.g = this.cv.getContext('2d'); this.g.fillStyle = '#888'; this.g.fillRect(0, 0, size, this.H); this.sh = []; this.y = 0; this.memo = new Map(); }
  cell(key, w, h, draw) {
    if (this.memo.has(key)) return this.memo.get(key); const W = Math.max(8, Math.round(w * this.k)), Hh = Math.max(8, Math.round(h * this.k)), S = this.size;
    let s = this.sh.find(q => q.h >= Hh && q.h <= Hh * 1.6 && q.x + W <= S); if (!s) { if (this.y + Hh > this.H) { s = this.sh.find(q => q.h >= Hh && q.x + W <= S); if (!s) { console.warn('human atlas full', key); const f = this.memo.values().next().value; return f; } } else { s = { y: this.y, h: Hh, x: 0 }; this.y += Hh; this.sh.push(s); } }
    const x = s.x, y = s.y; s.x += W; const g = this.g; g.save(); g.beginPath(); g.rect(x, y, W, Hh); g.clip(); g.translate(x, y); g.scale(W / w, Hh / h); draw(g, w, h); g.restore();
    const ins = Math.min(3, W * .06), i2 = Math.min(3, Hh * .06), c = { u: a => (x + ins + clamp(a) * (W - 2 * ins)) / S, v: b => 1 - (y + i2 + clamp(b) * (Hh - 2 * i2)) / this.H, k: surfOf(key) }; this.memo.set(key, c); return c;
  }
  texture() { const t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
}
