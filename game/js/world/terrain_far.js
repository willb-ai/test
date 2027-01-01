// Beyond the playable edge: apron landscape (static) and giant ranges (parallax backdrop). Owner: terrain.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, wrapPi } from '../core/ctx.js';
import { COMMON, ROCK } from './terrain_glsl.js';
import { fbm, noise2, ridged } from '../core/noise.js';
const TAU = Math.PI * 2;
/**
 * far: one entry or an array. entry = { kind:'andes'|'hills'|'jungle'|'desert'|'sea', dir:yaw (0 = +Z, PI = north), arc: radians covered (default all round), soft, height:1, snow:0..1, seed, dist }
 * The entry without arc is the default that fills what the others leave.
 */
export function normFar(far) {
  const L = (Array.isArray(far) ? far : [far || { kind: 'hills' }]).map(e => typeof e === 'string' ? { kind: e } : { ...e }).map(e => ({ height: 1, snow: 1, seed: 3, soft: 0.3, dist: 1, ...e, kind: { mountains: 'andes', ocean: 'sea', coast: 'sea', forest: 'jungle', plain: 'hills', snow: 'andes' }[e.kind] || e.kind }));
  L.sort((a, b) => (a.arc == null ? 1 : 0) - (b.arc == null ? 1 : 0)); return L;
}
export function farWeights(L, th, out) {
  let left = 1; for (let i = 0; i < L.length; i++) { const e = L[i]; let w = i === L.length - 1 && e.arc == null ? 1 : 1; if (e.arc != null) { const a = Math.abs(wrapPi(th - (e.dir || 0))); w = 1 - smooth(e.arc / 2 - e.soft / 2, e.arc / 2 + e.soft / 2, a); if (e.arc >= TAU) w = 1; } out[i] = w * left; left -= out[i]; }
  if (left > 1e-4) out[L.length - 1] += left; return out;
}
const crown = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const r = noise2((i + a) * 1.37 + 0.5, (j + b) * 2.11 + 0.3, 5) * 0.5 + 0.5, q = noise2((i + a) * 2.71 + 0.2, (j + b) * 1.13 + 0.7, 6) * 0.5 + 0.5, d = Math.hypot(i + a + 0.2 + r * 0.6 - x, j + b + 0.2 + q * 0.6 - z); m = Math.max(m, (0.6 + 0.6 * q) * Math.sqrt(Math.max(0, 1 - d * d * 1.6))); } return m; };
/** landscape height between the grid and the ranges; d = metres outside the playable square */
export function apronHeight(e, x, z, d, y0, wl) {
  const s = e.seed, H = e.height;
  switch (e.kind) {
    case 'sea': return (wl ?? y0) - 6 - 22 * smooth(0, 260, d);
    case 'andes': return y0 + H * (34 * smooth(0, 160, d) * (0.55 + 0.6 * fbm(x / 150, z / 150, 4, 2, 0.5, s)) + 250 * smooth(90, 950, d) * Math.pow(ridged(x / 620 + s, z / 620, 5, s), 1.25));
    case 'hills': return y0 + H * (80 * smooth(0, 480, d) * (0.5 + 0.6 * fbm(x / 210 + s, z / 210, 4, 2, 0.5, s)) + 40 * smooth(300, 900, d));
    case 'desert': return y0 + H * (16 * smooth(0, 200, d) * (0.5 + 0.7 * fbm(x / 120, z / 120, 3, 2, 0.5, s)) + 190 * smooth(160, 950, d) * Math.pow(ridged(x / 540 + s, z / 540, 4, s), 1.5));
    case 'jungle': return y0 + H * ((17 + 7 * crown(x / 15, z / 15) + 8 * fbm(x / 60, z / 60, 2)) * smooth(7, 17, d) + 150 * smooth(50, 800, d) * (0.45 + 0.6 * fbm(x / 260 + s, z / 260, 4, 2, 0.5, s)));
  } return y0;
}
/** giant backdrop: r in metres, t = 0..1 across the range belt, px/pz world metres */
function rangeHeight(e, x, z, r, t, th, heroes) {
  const s = e.seed, H = e.height;
  if (e.kind === 'sea') return -260;
  if (e.kind === 'andes') {
    const c1 = Math.exp(-Math.pow((t - 0.28 - 0.06 * noise2(th * 2.4, s)) / 0.13, 2)), c2 = Math.exp(-Math.pow((t - 0.68 - 0.07 * noise2(th * 1.9, s + 9)) / 0.17, 2));
    const wx = x + 120 * noise2(x / 420, z / 420, s + 3), wz = z + 120 * noise2(x / 420 + 7, z / 420, s + 4), rg = ridged(wx / 830 + s * 3.1, wz / 830, 6, s), sw = 0.72 + 0.42 * noise2(th * 1.3 + 4, s * 1.7);
    let h = c1 * (150 + 330 * Math.pow(rg, 1.2)) + c2 * sw * (200 + 920 * Math.pow(rg, 1.35));
    for (const p of heroes) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > p.w * 1.5) continue; const a = Math.atan2(dx, dz) + 0.55 * noise2(x / 380, z / 380, s + 5), u = d / p.w, arete = 1 + 0.55 * Math.abs(Math.sin(a * p.k / 2 + p.ph)) + 0.30 * u * Math.abs(Math.sin(a * p.k * 1.5 + p.ph * 2)) - 0.18, q = Math.max(0, 1 - u * arete), hh = p.h * Math.pow(q, 1.32) + 260 * smooth(0, 0.25, u) * q * (ridged(x / 330, z / 330, 4, s + 8) - 0.5); const gap = Math.max(0, 1 - Math.abs(h - hh) / 130); h = Math.max(h, hh) + 32 * gap * gap * Math.min(1, hh / 60); }
    return H * h * smooth(0, 0.1, t);
  }
  if (e.kind === 'desert') return H * (Math.exp(-Math.pow((t - 0.4) / 0.22, 2)) * (70 + 420 * Math.pow(ridged(x / 760 + s, z / 760, 5, s), 1.3)));
  if (e.kind === 'jungle') return H * (Math.exp(-Math.pow((t - 0.3) / 0.16, 2)) * (130 + 150 * fbm(x / 330, z / 330, 4, 2, 0.5, s)) + Math.exp(-Math.pow((t - 0.72) / 0.2, 2)) * (250 + 360 * Math.pow(ridged(x / 900 + s, z / 900, 5, s), 1.1)));
  return H * (Math.exp(-Math.pow((t - 0.3) / 0.16, 2)) * (90 + 120 * fbm(x / 420, z / 420, 4, 2, 0.5, s)) + Math.exp(-Math.pow((t - 0.72) / 0.2, 2)) * (170 + 230 * fbm(x / 640 + 3, z / 640, 4, 2, 0.5, s + 2)));
}
function gridNormals(pos, nu, nv) { // nu columns (wrapping), nv rows
  const n = new Float32Array(pos.length), at = (u, v, k) => pos[(v * (nu + 1) + u) * 3 + k];
  for (let v = 0; v < nv; v++) for (let u = 0; u <= nu; u++) {
    const ua = (u - 1 + nu) % nu, ub = (u + 1) % nu, va = Math.max(0, v - 1), vb = Math.min(nv - 1, v + 1);
    const ax = at(ub, v, 0) - at(ua, v, 0), ay = at(ub, v, 1) - at(ua, v, 1), az = at(ub, v, 2) - at(ua, v, 2), bx = at(u, vb, 0) - at(u, va, 0), by = at(u, vb, 1) - at(u, va, 1), bz = at(u, vb, 2) - at(u, va, 2);
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (y < 0) { x = -x; y = -y; z = -z; } const l = Math.hypot(x, y, z) || 1, i = (v * (nu + 1) + u) * 3; n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
  } return n;
}
/** cut a wrapped grid into angular sectors so the frustum can drop most of it */
function sectors(nu, nv, sec, attrs, material, group, opt = {}) {
  const w = nu / sec; for (let s = 0; s < sec; s++) {
    const g = new THREE.BufferGeometry(), idx = [], cols = w + 1;
    for (const [name, arr, size] of attrs) { const a = new arr.constructor(cols * nv * size); for (let v = 0; v < nv; v++) a.set(arr.subarray((v * (nu + 1) + s * w) * size, (v * (nu + 1) + s * w + cols) * size), v * cols * size); g.setAttribute(name, new THREE.BufferAttribute(a, size, arr.constructor !== Float32Array)); }
    for (let v = 0; v < nv - 1; v++) for (let u = 0; u < w; u++) { const a = v * cols + u, b = a + 1, c = a + cols, d = c + 1; if ((u + v) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    g.setIndex(idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.receiveShadow = !!opt.receive; m.castShadow = false; m.matrixAutoUpdate = false; m.userData.noOutline = true; m.name = opt.name || 'far'; group.add(m);
  }
}
/** static landscape ring from the grid edge (half) out to radius R */
export function buildApron({ half, R, heightOut, splatOut, far, material, group }) {
  const per = 96 * 4, rows = 44, nu = per, P = new Float32Array((nu + 1) * rows * 3), A = new Uint8Array((nu + 1) * rows * 4), B = new Uint8Array((nu + 1) * rows * 4), C = new Uint8Array((nu + 1) * rows), w = new Float32Array(far.length);
  for (let v = 0; v < rows; v++) {
    const t = Math.max(0, v - 1) / (rows - 2), k = (Math.pow(28, t) - 1) / 27;
    for (let u = 0; u <= nu; u++) {
      const side = Math.floor((u % nu) / 96), f = (u % 96) / 96 * 2 - 1; let sx, sz; if (side === 0) { sx = f; sz = 1; } else if (side === 1) { sx = 1; sz = -f; } else if (side === 2) { sx = -f; sz = -1; } else { sx = -1; sz = f; }
      const l = Math.hypot(sx, sz), x = lerp(sx * half, sx / l * R, k), z = lerp(sz * half, sz / l * R, k), i = (v * (nu + 1) + u), y = heightOut(x, z); P[i * 3] = x; P[i * 3 + 1] = v === 0 ? y - 14 : y; P[i * 3 + 2] = z;
    }
  }
  const N = gridNormals(P, nu, rows);
  for (let i = 0; i < (nu + 1) * rows; i++) { const r = splatOut(P[i * 3], P[i * 3 + 2], P[i * 3 + 1], N[i * 3 + 1]), a = i * 4; for (let k = 0; k < 4; k++) { A[a + k] = clamp(r.a[k]) * 255; B[a + k] = clamp(r.b[k]) * 255; } farWeights(far, Math.atan2(P[i * 3], P[i * 3 + 2]), w); let c = 0; far.forEach((e, j) => { if (e.kind === 'jungle') c += w[j]; }); const d = Math.max(Math.abs(P[i * 3]), Math.abs(P[i * 3 + 2])) - half; C[i] = clamp(c * smooth(-2, 8, d)) * 255; if (c > 0.01) { A[a + 3] *= 1 - C[i] / 255; } }
  sectors(nu, rows, 8, [['position', P, 3], ['normal', N, 3], ['aA', A, 4], ['aB', B, 4], ['aC', C, 1]], material, group, { receive: true, name: 'apron' });
  return P;
}
/** giant ranges; returns skyline profile for water reflections */
export function buildRanges({ r0, r1, y0, far, material, group, quality }) {
  const nu = quality > 1 ? 1152 : 768, rows = quality > 1 ? 64 : 48, P = new Float32Array((nu + 1) * rows * 3), K = new Uint8Array((nu + 1) * rows * 4), w = new Float32Array(far.length);
  const snap = (x, z) => { const th = Math.round(Math.atan2(x, z) / TAU * nu) / nu * TAU, v = Math.round((Math.hypot(x, z) - r0) / (r1 - r0) * (rows - 1)) / (rows - 1), r = lerp(r0, r1, v); return { x: Math.sin(th) * r, z: Math.cos(th) * r }; }; // summits sit on a vertex, so they stay sharp
  const hero = far.map(e => { if (e.kind !== 'andes') return []; const R = rng(e.seed * 97 + 5), n = e.heroes ?? 7, L = []; for (let i = 0; i < n; i++) { const th = e.arc != null && e.arc < TAU ? e.dir + (((i + 0.5) / n) - 0.5) * e.arc * 0.9 + (R() - 0.5) * 0.15 : (i + R() * 0.7) / n * TAU, rr = lerp(r0, r1, 0.60 + R() * 0.16), h = (1020 + R() * 420), W = h * (1.05 + R() * 0.35); L.push({ ...snap(Math.sin(th) * rr, Math.cos(th) * rr), h, w: W, k: 3 + Math.floor(R() * 3), ph: R() * 6 }); if (i % 3 === 0) { const o = W * 0.42, a = th + 1.5; L.push({ ...snap(Math.sin(th) * rr + Math.sin(a) * o, Math.cos(th) * rr + Math.cos(a) * o), h: h * 0.9, w: W * 0.8, k: 4, ph: R() * 6 }); } } return L; });
  const prof = new Float32Array(1024 * 4);
  for (let v = 0; v < rows; v++) { const t = v / (rows - 1); for (let u = 0; u <= nu; u++) {
    const th = (u % nu) / nu * TAU, r = lerp(r0, r1, t), x = Math.sin(th) * r, z = Math.cos(th) * r, i = v * (nu + 1) + u; farWeights(far, th, w); let y = 0, sn = 0, gr = 0, de = 0, hs = 0; for (let j = 0; j < far.length; j++) { if (w[j] < 0.002) continue; const e = far[j], h = rangeHeight(e, x, z, r, t, th, hero[j]); y += h * w[j]; if (e.kind === 'andes') { sn += w[j] * e.snow; hs += w[j] * e.height; } else if (e.kind === 'jungle') gr += w[j]; else if (e.kind === 'desert') de += w[j]; }
    if (v === 0) y = -30; if (v === rows - 1) y = Math.min(y, 0) - 60; P[i * 3] = x; P[i * 3 + 1] = y0 + y; P[i * 3 + 2] = z; K[i * 4] = clamp(sn) * 255; K[i * 4 + 1] = clamp(gr) * 255; K[i * 4 + 2] = clamp(de) * 255; K[i * 4 + 3] = clamp(hs / 2) * 255;
    if (u < nu) { const b = Math.floor(th / TAU * 1024), el = y / r; for (let q = 0; q < Math.ceil(1024 / nu) + 1; q++) { const o = ((b + q) % 1024) * 4; if (el > prof[o]) { prof[o] = el; prof[o + 1] = sn > 0.2 ? Math.max(0.02, el * 0.45 + 0.02) : 9; } } }
  } }
  const N = gridNormals(P, nu, rows); sectors(nu, rows, 12, [['position', P, 3], ['normal', N, 3], ['aK', K, 4]], material, group, { name: 'range' }); return prof;
}
/** the first ranks of forest giants: trunks, domed crowns, emergent kapoks above the roof */
export function buildForest({ half0, reach, far, heightAt, material, group, quality, wl }) {
  if (!far.some(e => e.kind === 'jungle')) return; const R = rng(77), w = new Float32Array(far.length), lists = Array.from({ length: 12 }, () => []), per = half0 * 8, step = Math.max([11, 8, 6.5][quality], per / [150, 260, 380][quality]), deep = [120, 260, 420][quality];
  const at = (side, a, b) => [[a, b, -a, -b][side], [b, -a, -b, a][side]], wet = (x, z) => wl != null && heightAt(x, z) < wl + 0.4;
  const add = (side, a, d, front) => { let [x, z] = at(side, a, half0 + d), coast = false; if (wet(x, z)) { if (!front) return; const k = a / half0; for (; d < 190 && wet(x, z); d += 5) [x, z] = at(side, k * (half0 + d), half0 + d); if (d >= 190) return; coast = true; } // across water the wall starts at the far shore
    farWeights(far, Math.atan2(x, z), w); let j = 0, H = 1; far.forEach((e, i) => { if (e.kind === 'jungle') { j += w[i]; H = e.height; } }); if (R() > j * 1.5 - 0.4) return; lists[Math.floor((Math.atan2(x, z) / TAU + 0.5) * 11.999)].push({ x, z, d: coast ? 40 : d, H: coast ? Math.min(H, 1.2) : H, front, coast, e: R() < (front ? 0.05 : 0.09), s: 0.8 + R() * 0.55, r: R() * 6.3, v: R() }); };
  for (let side = 0; side < 4; side++) for (let a = -half0 - 8; a < half0 + 8; a += step * (0.7 + 0.6 * R())) add(side, a, 7 + R() * 8, true);
  for (let k = 0; k < deep; k++) { const d = 18 + Math.pow(R(), 1.6) * reach; add(Math.floor(R() * 4), (R() * 2 - 1) * (half0 + d), d, false); }
  const icoA = new THREE.IcosahedronGeometry(1, 2).attributes.position, icoB = new THREE.IcosahedronGeometry(1, 1).attributes.position; let ico = icoA;
  const puff = (out, cx, cy, cz, rx, ry, seed, tone) => { // a crown is a shell of scanned branch cards round a small dark heart: no hull to show its facets
    const lod = ico === icoB, n = lod ? 15 : 30, Q = rng((seed * 1000 | 0) + 7), b0 = out.p.length / 3; for (let i = 0; i < icoB.count; i++) { const x = icoB.getX(i), y = icoB.getY(i), z = icoB.getZ(i); out.p.push(cx + x * rx * 0.62, cy + y * ry * 0.6, cz + z * rx * 0.62); out.n.push(x, y, z); out.c.push(tone - 4, 0.3 + 0.25 * y); out.t.push(0, 0); }
    for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.75, a = i * 2.39996 + seed * 5, s = Math.sqrt(Math.max(0, 1 - y * y)), rr = 0.72 + 0.34 * Q(), dx = Math.cos(a) * s, dz = Math.sin(a) * s, px = cx + dx * rx * rr, py = cy + y * ry * rr, pz = cz + dz * rx * rr; let fx = dx + (Q() - 0.5) * 1.1, fy = y * 0.8 + (Q() - 0.5) * 0.9, fz = dz + (Q() - 0.5) * 1.1, l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; let ux = (Q() - 0.5) * 1.2, uy = 1, uz = (Q() - 0.5) * 1.2; const d = ux * fx + uy * fy + uz * fz; ux -= d * fx; uy -= d * fy; uz -= d * fz; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const rx_ = uy * fz - uz * fy, ry_ = uz * fx - ux * fz, rz_ = ux * fy - uy * fx, w = rx * (lod ? 0.82 : 0.60) * (0.85 + 0.4 * Q());
      for (const [e, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const qx = px + (rx_ * e + ux * t) * w, qy = py + (ry_ * e + uy * t) * w, qz = pz + (rz_ * e + uz * t) * w; out.p.push(qx, qy, qz); const nx = qx - cx, ny = (qy - cy) * 1.3 + rx * 0.15, nz = qz - cz, m = Math.hypot(nx, ny, nz) || 1; out.n.push(nx / m, ny / m, nz / m); out.c.push(tone, clamp(0.5 + 0.5 * (qy - cy) / (ry * 1.1))); out.t.push(e * 0.5 + 0.5 + 1, t * 0.5 + 0.5); } } void b0; }; const puffOld = (out, cx, cy, cz, rx, ry, seed, tone) => { for (let i = 0; i < ico.count; i++) { const x = ico.getX(i), y = ico.getY(i), z = ico.getZ(i), n = 1 + 0.42 * noise2(x * 2.3 + seed, z * 2.3 + y * 1.9, 3) + 0.26 * noise2(x * 5 + seed, z * 5 - y * 4, 4), l = Math.hypot(x, y * 1.15 + 0.12, z); out.p.push(cx + x * rx * n, cy + y * ry * n * (y < 0 ? 0.72 : 1), cz + z * rx * n); out.n.push(x / l, (y * 1.15 + 0.12) / l, z / l); out.c.push(tone, 0.5 + 0.5 * y); } };
  const trunk = (out, x, y0, z, y1, r) => { const S = 6; for (let i = 0; i < S; i++) for (const [q, t] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const a = (i + q) / S * TAU, rr = r * (t ? 0.7 : 1.5), c = Math.cos(a), s = Math.sin(a); out.p.push(x + c * rr, t ? y1 : y0, z + s * rr); out.n.push(c, 0, s); out.c.push(-1, t); out.t.push(0, 0); } }; void puffOld;
  for (const L of lists) { if (!L.length) continue; const o = { p: [], n: [], c: [], t: [] };
    for (const t of L) {
      const g = heightAt(t.x, t.z), k = half0 / (half0 + t.d), base = t.front && !t.coast ? heightAt(t.x * k, t.z * k) : g, r = (t.front ? 7.4 : 6) * t.s, ax = Math.cos(t.r), az = Math.sin(t.r); ico = t.d < 60 ? icoA : icoB;
      if (t.e) { const top = base + 21 * t.s * t.H + 4; trunk(o, t.x, Math.min(base, g) - 2, t.z, top + 1, 0.95); puff(o, t.x, top + 1.5, t.z, r * 1.35, r * 0.66, t.r, t.v); puff(o, t.x + ax * r * 0.95, top + 3.4, t.z + az * r * 0.95, r * 0.85, r * 0.55, t.r + 3, t.v); puff(o, t.x - az * r, top, t.z + ax * r, r * 0.8, r * 0.5, t.r + 5, t.v * 0.8); }
      else if (t.front) { const top = base + (12.5 + 8 * t.v) * t.H; ico = icoB; puff(o, t.x - az * r * 0.8, base + 8.5 * t.H, t.z + ax * r * 0.8, r * 0.8, r * 0.7, t.r + 8, t.v * 0.5); ico = icoA; trunk(o, t.x, Math.min(base, g) - 2, t.z, top, 0.42); puff(o, t.x, top, t.z, r, r * 0.92, t.r, t.v); puff(o, t.x + ax * r * 0.7, top - r * 0.6, t.z + az * r * 0.7, r * 0.82, r * 0.66, t.r + 2, t.v * 0.8); ico = icoB; puff(o, t.x * (1 - 2.5 / half0) - az * 2, base + 1.2, t.z * (1 - 2.5 / half0) + ax * 2, 3.6 * t.s, 3.1 * t.s, t.r + 4, t.v * 0.9); puff(o, t.x + az * 4, base + 4.6, t.z - ax * 4, 4.4 * t.s, 4 * t.s, t.r + 6, t.v * 0.6); }
      else { puff(o, t.x, g + 0.8, t.z, r * 1.1, r * 0.85, t.r, t.v); if (t.d < 70) puff(o, t.x + ax * r * 0.8, g - r * 0.15, t.z + az * r * 0.8, r * 0.75, r * 0.6, t.r + 2, t.v * 0.8); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(o.c, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(o.t, 2)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.name = 'forest'; m.matrixAutoUpdate = false; m.receiveShadow = false; group.add(m);
  }
}
export const FOREST_COLOR = `
{
  vec3 P = gtW, N = normalize(gtWN); gtNw = N; float D = distance(cameraPosition, P); vec2 K = gtVK.xy; bool core = K.x < -2.; if (core) K.x += 4.;
  if (K.x < -.5) { diffuseColor.rgb = mix(gtP[9], gtP[11], .45 + .4 * texture2D(gtZ, vec2(P.x + P.z, P.y * .2) * .2).r) * mix(.9, .4, K.y); tRough = .9; }
  else {
    vec3 leaf = vec3(.35); if (!core) { vec2 uv = gtT; uv.x -= 1.; uv = gtFt.xy + uv * gtFt.zw; vec4 t = texture2D(gtFl, uv); vec2 fw = fwidth(uv) * vec2(4096., 2048.); float ml = max(0., log2(max(fw.x, fw.y))); if (t.a * (1. + ml * .25) < .42) discard; leaf = t.rgb / .62; }
    float z = texture2D(gtZ, P.xz * .017 + K.x).r, h = clamp(K.y * .75 + (z - .5) * .6 + .12, 0., 1.); vec3 c = mix(gtP[24], gtP[25], smoothstep(.15, .60, h)); c = mix(c, gtP[26], smoothstep(.60, 1., h) * .7); c *= .70 + .6 * fract(K.x * 7.3); c = mix(c, c * vec3(1.35, 1.0, .55), step(.82, K.x) * .6); c = mix(c, c * vec3(.62, .85, .95), step(K.x, .25) * .6);
    c *= leaf * mix(.25, 1.1, smoothstep(.0, .75, K.y)); if (core) c *= .5; diffuseColor.rgb = c * (1. + .10 * gtGust(P.xz)); tRough = .62; 
  }
}
`;
// ---------------------------------------------------------------- range shading
export const RANGE_PARS = COMMON + `
varying vec3 gtW; varying vec3 gtL; varying vec3 gtWN; varying vec4 gtVK; uniform vec4 gtHz; // y0, -, snowline, haze distance
vec3 gtNw;
` + ROCK;
export const RANGE_COLOR = `
{
  vec3 P = gtL; vec3 N = normalize(gtWN), dx = dFdx(P), dy = dFdy(P), nd, nd2; float h = P.y - gtHz.x, hs = max(.25, gtVK.a * 2.);
  float ro, hh, r2, h2, D = distance(cameraPosition, gtW); vec3 c = gtRock(P, N, dx, dy, .05, D, nd, ro, hh); 
#ifndef GT_LOW
  vec3 c2 = gtRock(P + 90., N, dx, dy, .16, D, nd2, r2, h2); c = mix(c, c2, .4); nd = nd * .8 + nd2 * .45;
#endif
  vec4 z = texture2D(gtZ, P.xz * .0027), zz = texture2D(gtZ, P.xz * .0095, .6); float ang = atan(P.x, P.z), flute = nd.x * cos(ang) - nd.z * sin(ang) + .5, flu2 = z.g * .4 + zz.r * .6;
  // green or ochre skirts climbing into bare rock
  float line = gtHz.z * hs; vec3 low = mix(gtP[3], gtP[4], smoothstep(.4, .55, z.r)); low = mix(low, mix(gtP[0], gtP[1], z.r), smoothstep(line * .55, line * .12, h + (z.r - .5) * 120.) * .8);
  float turf = smoothstep(.42, .62, N.y + (zz.r - .5) * .35 + .12) * (1. - smoothstep(line * .62, line * .95, h + (zz.r - .5) * 130.)); c = mix(c, low, turf * (1. - gtVK.b));
  vec3 cc = mix(gtP[24], gtP[25], smoothstep(.35, .65, z.r * .5 + zz.r * .5 + nd.y * .3)); cc = mix(cc, gtP[26], smoothstep(.6, .8, zz.a) * .35); c = mix(c, cc, gtVK.g * smoothstep(.25, .45, N.y + .15));
  c = mix(c, mix(gtP[7], gtP[14], smoothstep(.35, .65, z.r)), gtVK.b * .65 * smoothstep(.35, .7, N.y));
  // snow and ice
  float sa = (h - line) / (190. * hs) + .5 + (zz.r - .5) * 1.5 + (z.r - .5) * .9 + (N.y - .50) * 1.9 + nd.y * .5 + (flute - .5) * .25 + smoothstep(line * 1.3, line * 2.2, h) * .75;
  float sn = smoothstep(.46, .56, sa) * smoothstep(.05, .2, gtVK.r);
  vec3 sc = mix(gtP[16], gtP[17], smoothstep(.34, .5, zz.r * .6 + z.r * .4)); 
  float ice = smoothstep(.52, .70, z.r + .12) * smoothstep(line * 2.1, line * 1.2, h), crev = smoothstep(.16, .0, abs(fract(h * .011 + zz.r * 1.6) - .5)); sc = mix(sc, vec3(.50, .82, .99), ice * (.25 + .5 * crev));
  float pl = clamp(dot(nd, vec3(.75, .12, .45)), -1., .6); sc = mix(sc, gtP[15] * .92, smoothstep(.05, -.45, pl) * .75);
  c = mix(c, sc, sn); vec3 nS = normalize(N + vec3(nd.x, nd.y * .25, nd.z) * .85);
  gtNw = normalize(mix(normalize(N + nd * .95), nS, sn)); diffuseColor.rgb = c * (1. + .10 * sn); tRough = mix(.9, .5, sn);
}
`;
export const APRON_LIGHT = `
{ // in foul weather the fogged heights melt into the cloud instead of standing pale against it
  vec3 rd = gtW - cameraPosition; float L = length(rd), x = max(0., L - uFogNear) / max(1., uFogFar - uFogNear), f = 1. - exp(-x * (1.15 + 1.9 * x)); diffuseColor.a *= 1. - smoothstep(.55, .95, f) * smoothstep(.015, .075, rd.y / L);
}
`;
export const RANGE_LIGHT = `
{
  vec3 rd = gtW - cameraPosition; float L = length(rd); rd /= L; float h = gtW.y - gtHz.x;
  float f = (1. - exp(-L / gtHz.w)) * .80; float foot = exp(-max(0., h) / 130.) * .62; f = max(f * (1. - .28 * smoothstep(200., 900., h)), foot);
  f = mix(1., f, smoothstep(500., 1900., uFogFar)); f = min(f, max(uFogMax, .0)); vec3 hz = mix(uFogAerial, uFogColor, smoothstep(.15, .75, f) * .8 + foot * .3); float sg = max(dot(rd, uSunDir), 0.); hz = mix(hz, uSkyGlow, .5 * pow(sg, 6.));
  float storm = 1. - smoothstep(600., 1900., uFogFar); if (storm > 0.) diffuseColor.a *= 1. - smoothstep(0., .35, storm) * smoothstep(60., mix(700., 260., storm), h + (texture2D(gtZ, gtW.xz * .0011 + uTime * .002).r - .5) * 260.); // heads lost in the cloud
  tOut = mix(tOut, hz, clamp(f, 0., 1.));
}
`;
