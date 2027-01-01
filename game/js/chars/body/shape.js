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
/** spec.sex 'm'|'f' (or 0..1), spec.age years, spec.child 0..1, spec.body / spec.face: {morph: weight}, spec.race {asian, african} -> {V, N, D (offset from the template), joints} */
export function shapeOf(spec) {
  const key = JSON.stringify([spec.sex, spec.age, spec.child, spec.body, spec.face, spec.race]); let S = shapes.get(key); if (S) return S; const B = human(), V = B.P.slice(), fem = spec.sex === 'f' ? 1 : +spec.sex || 0, age = spec.age ?? 32, old = clamp((age - 32) / 46, -.15, 1.2);
  if (fem) { addMorph(V, B, 'female', fem); addMorph(V, B, 'femaleOld', fem * clamp((age - 26) / 44, 0, 1.2)); } if (old && fem < 1) addMorph(V, B, 'old', old * (1 - fem)); if (spec.child) addMorph(V, B, 'child', spec.child);
  for (const g of [spec.race, spec.body, spec.face]) for (const [n, w] of Object.entries(g || {})) if (w) addMorph(V, B, n, w);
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
export function skinGeo(S, lod, part, hide) {
  const B = human(), a = B.a, L = 'l' + lod, meta = B.H.parts[L], nV = a[L + '_id'].length / 3, hv = meta.headVerts, ht = meta.headTris, ids = a[L + '_id'], bwq = a[L + '_bw'], ix = a[L + '_ix'], uv = a[L + '_uv'], t0 = part === 'body' ? ht : 0, t1 = part === 'head' ? ht : ix.length / 3; const map = new Int32Array(nV).fill(-1), list = [], idx = [];
  const gone = i => hide && hide[ids[i * 3]] && hide[ids[i * 3 + 1]] && hide[ids[i * 3 + 2]];
  for (let t = t0; t < t1; t++) { const p = ix[t * 3], q = ix[t * 3 + 1], r = ix[t * 3 + 2]; if (hide && gone(p) && gone(q) && gone(r)) continue; for (const v of [p, q, r]) { if (map[v] < 0) { map[v] = list.length; list.push(v); } idx.push(map[v]); } }
  const n = list.length, id = new Uint16Array(n * 3), bw = new Float32Array(n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Uint16Array(n * 2), M = new Uint8Array(n * 4), wi = new Uint8Array(n * 4), ww = new Uint8Array(n * 4), acc = new Map();
  for (let i = 0; i < n; i++) {
    const v = list[i]; acc.clear(); let m = [0, 0, 0, 0]; for (let j = 0; j < 3; j++) { const b = ids[v * 3 + j], w = bwq[v * 3 + j] / 65535; id[i * 3 + j] = b; bw[i * 3 + j] = w; if (!w) continue; for (let k = 0; k < 3; k++) { P[i * 3 + k] += S.V[b * 3 + k] * w; N[i * 3 + k] += S.N[b * 3 + k] * w; } for (let k = 0; k < 4; k++) { m[k] += a.mask[b * 4 + k] * w; const q = a.ww[b * 4 + k]; if (q) acc.set(a.wi[b * 4 + k], (acc.get(a.wi[b * 4 + k]) || 0) + q * w); } }
    packW(acc, wi, ww, i); for (let k = 0; k < 4; k++) M[i * 4 + k] = m[k]; U[i * 2] = uv[v * 2]; U[i * 2 + 1] = uv[v * 2 + 1]; const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aMask', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(wi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(ww, 4, true)); g.setIndex(idx); g.userData = { id, bw }; return g;
}
export function packW(acc, wi, ww, i) { const e = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((s, x) => s + x[1], 0) || 1; let r = 255; e.forEach(([b, w], k) => { const q = Math.round(w / t * 255); wi[i * 4 + k] = b; ww[i * 4 + k] = q; r -= q; }); ww[i * 4] += r; }
