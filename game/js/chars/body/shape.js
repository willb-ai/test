// Identity: turns {sex, age, body, face} into vertices. One topology for everybody, so garments, hair, brows and every LOD simply follow the base vertices they are bound to.
import * as THREE from 'three';
import { get } from './load.js';
const MACRO = new Set(['female', 'child', 'old', 'femaleOld', 'muscle', 'heavy', 'lean', 'asian', 'african']), shapes = new Map();
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
let base = null;
/** the template: positions, triangles, lookup helpers */
export function human() {
  if (base) return base; const H = get('human'); if (!H) throw new Error('people assets are not loaded: await preloadHumans() first'); const a = H.a, n = a.pos.length / 3, P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) P[i] = a.pos[i] * H.posScale;
  // expression support: only quads touched by a face morph are re-lit when morph normals are built
  const hit = new Uint8Array(n); for (const e of Object.values(H.expr)) { const [o, c] = e.p; for (let i = o; i < o + c; i++) hit[a.mi[i]] = 1; } const fq = []; for (let i = 0; i < a.quads.length; i += 4) if (hit[a.quads[i]] || hit[a.quads[i + 1]] || hit[a.quads[i + 2]] || hit[a.quads[i + 3]]) fq.push(i);
  return base = { H, a, n, P, faceQuads: fq, expr: Object.keys(H.expr) };
}
function addMorph(V, B, name, w) {
  const m = B.H.morphs[name]; if (!m) { console.warn('people: unknown morph', name); return; } if (m.full) { const d = B.a['mac_' + name], s = m.full * w; for (let i = 0; i < V.length; i++) V[i] += d[i] * s; return; }
  const e = w < 0 ? m.n : m.p; if (!e) return; sparse(V, B, e, Math.abs(w));
}
export function sparse(V, B, [o, c, s], w) { const { mi, mv } = B.a, k = s * w; for (let i = o; i < o + c; i++) { const j = mi[i] * 3; V[j] += mv[i * 3] * k; V[j + 1] += mv[i * 3 + 1] * k; V[j + 2] += mv[i * 3 + 2] * k; } }
export function normalsOf(V, B, list, out = new Float32Array(V.length)) {
  const q = B.a.quads, N = list ? list.length : q.length / 4; for (let t = 0; t < N; t++) { const i = list ? list[t] : t * 4, a = q[i] * 3, b = q[i + 1] * 3, c = q[i + 2] * 3, d = q[i + 3] * 3, ux = V[c] - V[a], uy = V[c + 1] - V[a + 1], uz = V[c + 2] - V[a + 2], vx = V[d] - V[b], vy = V[d + 1] - V[b + 1], vz = V[d + 2] - V[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const j of [a, b, c, d]) { out[j] += x; out[j + 1] += y; out[j + 2] += z; } }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; } return out;
}
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let fixes = null;
/** proportions every person gets on top of the base mesh: a slightly smaller head carried higher, a neck that shows, trapezius that slopes instead of a coat hanger. Offsets live in D, so clothes, hair and hats follow */
function poise(B) {
  if (fixes) return fixes; const { a, P, n, H } = B, d = fixes = new Float32Array(n * 3), id = Object.fromEntries(H.bones.map((b, i) => [b, i])), W = (i, ...bs) => { let w = 0; for (let k = 0; k < 4; k++) if (bs.includes(a.wi[i * 4 + k])) w += a.ww[i * 4 + k] / 255; return w; }, hb = [id.head, id.jaw, id.eyeL, id.eyeR], nb = [id.neck];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x), wh = W(i, ...hb), wn = W(i, ...nb); let dx = 0, dy = 0, dz = 0;
    const w = clamp(wh + wn * ss(1.43, 1.53, y)); dx += -x * .045 * w; dy += ((1.70 - y) * .035 + .012) * w; dz += (-(z - .03) * .035 - .004) * w; // head 3-4 % smaller about its crown, chin clear of the chest
    const t = wn * ss(1.42, 1.47, y) * (1 - .7 * wh); dx -= x * .085 * t; dz -= (z - .035) * .06 * t; // slimmer neck
    if (ax < .26 && wh < .5) { const up = ss(1.34, 1.455, y); dy -= (.020 * ss(.045, .095, ax) * (1 - ss(.15, .215, ax)) + .006) * up * (1 - w); } // sloping shoulders
    d[i * 3] = dx; d[i * 3 + 1] = dy; d[i * 3 + 2] = dz;
  }
  // what the plane sharpening may touch: the face, not eyelids, inner mouth or the ears' folds
  const E = ['eyeL', 'eyeR'].map(b => { const p = H.bind[b]; return [p[9], p[10], p[11]]; }), m = B.planeW = new Float32Array(n); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let w = W(i, ...hb) * ss(.0, .05, z) * (1 - a.mask[i * 4 + 2] / 255); for (const e of E) w *= ss(.019, .030, Math.hypot(x - e[0], y - e[1], (z - e[2]) * .6)); if (Math.abs(x) < .034 && Math.abs(y - 1.512) < .016) w *= .35; m[i] = w; }
  return d;
}
/** sculptor's trick: push the face away from a smoothed copy of itself, so brow, cheekbone, nose and jaw become planes instead of balloon */
function planes(V, B, k) {
  const m = B.planeW, q = B.a.quads; if (!B.faceE) { const o = []; for (let i = 0; i < q.length; i += 4) { let any = false; for (let j = 0; j < 4; j++) if (m[q[i + j]] > 0) any = true; if (any) for (let j = 0; j < 4; j++) o.push(q[i + j], q[i + (j + 1) % 4]); } B.faceE = o; }
  const E = B.faceE, S = V.slice(), A = new Float32Array(V.length), c = new Uint8Array(B.n); for (let it = 0; it < 14; it++) { A.fill(0); c.fill(0); for (let e = 0; e < E.length; e += 2) { const a = E[e] * 3, b = E[e + 1] * 3; for (let j = 0; j < 3; j++) { A[a + j] += S[b + j]; A[b + j] += S[a + j]; } c[E[e]]++; c[E[e + 1]]++; } for (let i = 0; i < B.n; i++) if (c[i] && m[i] > 0) for (let j = 0; j < 3; j++) S[i * 3 + j] = .4 * S[i * 3 + j] + .6 * A[i * 3 + j] / c[i]; }
  for (let i = 0; i < B.n; i++) if (m[i] > 0) for (let j = 0; j < 3; j++) { const d = V[i * 3 + j] - S[i * 3 + j]; V[i * 3 + j] += clamp(d, -.004, .004) * k * m[i]; }
}
/** spec.sex 'm'|'f' (or 0..1), spec.age years, spec.child 0..1, spec.body / spec.face: {morph: weight}, spec.race {asian, african} -> {V, N, D (offset from the template), joints} */
export function shapeOf(spec) {
  const key = JSON.stringify([spec.sex, spec.age, spec.child, spec.body, spec.face, spec.race]); let S = shapes.get(key); if (S) return S; const B = human(), V = B.P.slice(), fem = spec.sex === 'f' ? 1 : +spec.sex || 0, age = spec.age ?? 32, old = clamp((age - 32) / 46, -.15, 1.2);
  if (fem) { addMorph(V, B, 'female', fem); addMorph(V, B, 'femaleOld', fem * clamp((age - 26) / 44, 0, 1.2)); } if (old && fem < 1) addMorph(V, B, 'old', old * (1 - fem)); if (spec.child) addMorph(V, B, 'child', spec.child);
  for (const g of [spec.race, spec.body, spec.face]) for (const [n, w] of Object.entries(g || {})) if (w && n !== 'planes') addMorph(V, B, n, w);
  const po = poise(B), pk = (1 - .5 * (spec.child || 0)); for (let i = 0; i < V.length; i++) V[i] += po[i] * pk; planes(V, B, spec.face?.planes ?? (spec.child ? 0 : fem ? .15 : .32));
  const D = new Float32Array(V.length); for (let i = 0; i < D.length; i++) D[i] = V[i] - B.P[i];
  const joints = {}, mean = (ids, o = [0, 0, 0]) => { for (const i of ids) for (let k = 0; k < 3; k++) o[k] += V[i * 3 + k] / ids.length; return o; }; let er = 0;
  for (const s of 'LR') { const ids = B.a['eye' + s], c = joints['eye' + s] = mean(ids); let r = 0; for (const i of ids) r += Math.hypot(V[i * 3] - c[0], V[i * 3 + 1] - c[1], V[i * 3 + 2] - c[2]) / ids.length; er += r / 2; }
  // finger joints move with the average offset of the skin they own
  const acc = {}, nb = B.H.bones; for (let i = 0; i < B.n; i++) for (let j = 0; j < 2; j++) { const w = B.a.ww[i * 4 + j], n = nb[B.a.wi[i * 4 + j]]; if (w > 100 && /^(th|ix|md|rg|pk)\d/.test(n)) { const a = acc[n] ||= [0, 0, 0, 0]; a[0] += D[i * 3] * w; a[1] += D[i * 3 + 1] * w; a[2] += D[i * 3 + 2] * w; a[3] += w; } }
  for (const n in acc) { const a = acc[n], p = B.H.bind[n]; joints[n] = [p[9] + a[0] / a[3], p[10] + a[1] / a[3], p[11] + a[2] / a[3]]; }
  const jb = B.H.bind.jaw; joints.jaw = [jb[9], jb[10] + (joints.eyeL[1] - B.H.bind.eyeL[10]) * .5, jb[11]];
  S = { V, D, N: normalsOf(V, B), joints, eyeR: er, key }; shapes.set(key, S); return S;
}
/** moves points that were authored on the template along with the body: P (n*3) + sum(bw * D[id]) */
export function follow(P, id, bw, D, scale = 1) { const n = P.length / 3, o = new Float32Array(P.length); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { let v = P[i * 3 + k]; for (let j = 0; j < 3; j++) v += D[id[i * 3 + j] * 3 + k] * bw[i * 3 + j] * scale; o[i * 3 + k] = v; } return o; }
/** adds morph attributes (face expressions) for vertices bound by id/bw */
export function addExpressions(geo, S, id, bw, withN = true) {
  const B = human(), n = id.length / 3; if (!S.ex) S.ex = B.expr.map(e => { const d = new Float32Array(B.P.length); sparse(d, B, B.H.expr[e].p, 1); const V = new Float32Array(d.length); for (let i = 0; i < V.length; i++) V[i] = S.V[i] + d[i]; const a = normalsOf(V, B, B.faceQuads), b = S.N0 ||= normalsOf(S.V, B, B.faceQuads); for (let i = 0; i < V.length; i++) V[i] = a[i] - b[i]; return [d, V]; });
  const P = [], N = []; for (const [d, dn] of S.ex) { P.push(new THREE.BufferAttribute(follow(new Float32Array(n * 3), id, bw, d), 3)); if (withN) N.push(new THREE.BufferAttribute(follow(new Float32Array(n * 3), id, bw, dn), 3)); }
  geo.morphAttributes.position = P; if (withN) geo.morphAttributes.normal = N; geo.morphTargetsRelative = true; return geo;
}
/** skin geometry. part: 'head' | 'body' | 'all'; hide: Uint8Array per base vertex (1 = covered by clothing) */
export function skinGeo(S, lod, part, hide, shade) {
  const B = human(), a = B.a, L = 'l' + lod, meta = B.H.parts[L], nV = a[L + '_id'].length / 3, hv = meta.headVerts, ht = meta.headTris, ids = a[L + '_id'], bwq = a[L + '_bw'], ix = a[L + '_ix'], uv = a[L + '_uv'], t0 = part === 'body' ? ht : 0, t1 = part === 'head' ? ht : ix.length / 3; const map = new Int32Array(nV).fill(-1), list = [], idx = [];
  const gone = i => hide && hide[ids[i * 3]] && hide[ids[i * 3 + 1]] && hide[ids[i * 3 + 2]];
  for (let t = t0; t < t1; t++) { const p = ix[t * 3], q = ix[t * 3 + 1], r = ix[t * 3 + 2]; if (hide && gone(p) && gone(q) && gone(r)) continue; for (const v of [p, q, r]) { if (map[v] < 0) { map[v] = list.length; list.push(v); } idx.push(map[v]); } }
  const n = list.length, id = new Uint16Array(n * 3), bw = new Float32Array(n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Uint16Array(n * 2), DU = new Float32Array(n * 2), LT = get('light'), SL = new Int8Array(n * 12), M = new Uint8Array(n * 4), wi = new Uint8Array(n * 4), ww = new Uint8Array(n * 4), acc = new Map();
  for (let i = 0; i < n; i++) {
    const v = list[i]; acc.clear(); let m = [0, 0, 0, 0]; const l12 = new Float32Array(12); for (let j = 0; j < 3; j++) { const b = ids[v * 3 + j], w = bwq[v * 3 + j] / 65535; id[i * 3 + j] = b; bw[i * 3 + j] = w; if (!w) continue; if (LT) { const sh = LT.a.sh; for (let k = 0; k < 10; k++) l12[k < 7 ? k : k + 1] += sh[b * 10 + k] * w; l12[7] += LT.a.ao[b] / 2 * w * (shade ? 1 - .62 * shade[b] : 1); l12[11] += LT.a.cu[b] * w; } for (let k = 0; k < 3; k++) { P[i * 3 + k] += S.V[b * 3 + k] * w; N[i * 3 + k] += S.N[b * 3 + k] * w; } for (let k = 0; k < 4; k++) { m[k] += a.mask[b * 4 + k] * w; const q = a.ww[b * 4 + k]; if (q) acc.set(a.wi[b * 4 + k], (acc.get(a.wi[b * 4 + k]) || 0) + q * w); } }
    packW(acc, wi, ww, i); for (let k = 0; k < 4; k++) M[i * 4 + k] = m[k]; U[i * 2] = uv[v * 2]; U[i * 2 + 1] = uv[v * 2 + 1]; metric(uv[v * 2] / 65535, uv[v * 2 + 1] / 65535, DU, i * 2); if (!LT) { l12[0] = 32; l12[7] = 127; } for (let k = 0; k < 12; k++) SL[i * 12 + k] = Math.round(clamp(l12[k], -127, 127)); const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); { const ib = new THREE.InterleavedBuffer(SL, 12); for (let k = 0; k < 3; k++) g.setAttribute('aSh' + k, new THREE.InterleavedBufferAttribute(ib, 4, k * 4, true)); } g.setAttribute('aDu', new THREE.BufferAttribute(DU, 2)); g.setAttribute('aMask', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(wi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(ww, 4, true)); g.setIndex(idx); g.userData = { id, bw }; return g;
}
const cum = (c, w, k) => { const n = 1024, a = new Float32Array(n + 1); for (let i = 0; i < n; i++) a[i + 1] = a[i] + 1 + k * Math.exp(-Math.pow(((i + .5) / n - c) / w, 4)); for (let i = 0; i <= n; i++) a[i] /= a[n]; return a; }, inv = (a, y) => { let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (a[m] <= y) lo = m; else hi = m; } return (lo + (y - a[lo]) / Math.max(1e-6, a[hi] - a[lo])) / (a.length - 1); };
let HU = null, HV = null;
/** atlas uv -> uv in metres (undoes the magnified face of tools/blender/body.py), so pores have one size everywhere */
function metric(u, v, o, i) { HU ||= cum(.5, .215, 3); HV ||= cum(.40, .25, 1.6); if (v > .3345) { o[i] = inv(HU, u) * .669 * 1.07; o[i + 1] = inv(HV, (v - .3345) / .6655) * .353 * 1.07; } else if (u > .474) { o[i] = u * 1.36; o[i + 1] = v * 1.77; } else { o[i] = u * 3.3; o[i + 1] = v * 5.2; } }
export function packW(acc, wi, ww, i) { const e = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((s, x) => s + x[1], 0) || 1; let r = 255; e.forEach(([b, w], k) => { const q = Math.round(w / t * 255); wi[i * 4 + k] = b; ww[i * 4 + k] = q; r -= q; }); ww[i * 4] += r; }
