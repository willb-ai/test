// Prop construction kit: merges primitives with vertex colours into a handful of draw calls per prop. Owner: props.
import * as THREE from 'three';
import { mat, patchToon, U } from '../render/materials.js';
import { G } from '../core/ctx.js';
import { T } from './props_tex.js';
import { M as SCAN } from './matlib.js';

// ---------------------------------------------------------------- palette
export const C = {
  oak: '#a9703c', oakD: '#7a4a26', oakL: '#cf9a5c', pine: '#d9ab6c', black: '#2a2430', iron: '#5c6370', rope: '#d9bd83', ropeD: '#b0894f',
  lime: '#fbf6ea', red: '#c8202c', redD: '#8e1524', wine: '#6b1230', blue: '#2b63c4', sky: '#57b0e8', navy: '#1f2f6b', gold: '#ffc93a', goldD: '#d68a10', bronze: '#c98a3c',
  steel: '#dfe8f2', silver: '#f2f6fb', leather: '#93552c', leatherD: '#5f3419', cloth: '#f3e7cb', sail: '#fff5dc', green: '#3f8f4a', leaf: '#4fae4c', leafD: '#2b7a45', clay: '#d0703a', clayD: '#98451f', straw: '#edc65d', stone: '#b9b4ac', stoneD: '#8b8a8d', bone: '#f6ecd2', skin: '#c98b62', wax: '#fff3cf', orange: '#ff8a1c', ember: '#ff5a1a', white: '#ffffff',
};
const METAL = { steel: 'steel', silver: 'steel', gold: 'gold', bronze: 'bronze' }, mcache = new Map();
/** material by short name. 'paint' 'paint2'(double) 'wood' 'steel' 'silver' 'gold' 'bronze' 'glow' 'tex:<name>' 'flag:<name>'(double+wind) 'sail:<name>' 'texd:<name>'(double) */
// canvas textures replaced by photo scans (vertex colour stays the colour: norm 1). value: [matlib id, options]
const SCANS = {
  hull: ['planks_tarred', { scale: 0.8, bump: 1.2 }], deck: ['planks', { scale: 0.7 }], plaster: ['plaster', { dust: 0.15, bump: 0.6, scale: 1.5 }], adobe: ['adobe', { dust: 0.2, norm: 0.6 }], cobble: ['cobble', { norm: 0.3 }], rooftile: ['roof_tile', { scale: 0.55, norm: 0, tint: '#ffd9c4' }], thatch: ['thatch', { bump: 1.4, norm: 0.35 }],
  leather: ['leather', {}], canvas: ['linen', { scale: 2.2, antitile: false, bump: 0.7 }], quilt: ['linen', { scale: 1.2, antitile: false }], lawn: ['grass_lush', { norm: 0 }], reed: ['thatch', { scale: 0.6, bump: 1.5, norm: 0.5 }],
};
export function M(name) {
  let m = mcache.get(name); if (m) return m; const [a, b] = name.split(':'), sc = (id, o) => SCAN(id, { vertexColors: true, norm: 1, key: 'prop', ...o });
  if (a === 'paint') m = mat({ vertexColors: true, weather: true }); else if (a === 'paint2') m = mat({ vertexColors: true, double: true });
  else if (a === 'wood') m = sc('wood', { bump: 1.2 });
  else if (METAL[a]) m = sc(a === 'bronze' ? 'bronze' : a, { metal: METAL[a] });
  else if (a === 'goldscale') m = coinMaterial('gold'); else if (a === 'silverscale') m = coinMaterial('steel');
  else if (a === 'glow') m = mat({ vertexColors: true, emissive: '#ff9a3c', emissiveIntensity: 1.6 });
  else if (a === 'glaze') m = mat({ vertexColors: true, rough: 0.25 });
  else if ((a === 'tex' || a === 'texd') && SCANS[b]) m = sc(SCANS[b][0], { ...SCANS[b][1], double: a === 'texd' });
  else if (a === 'tex') m = mat({ vertexColors: true, map: T(b), weather: true }); else if (a === 'texd') m = mat({ vertexColors: true, map: T(b), double: true });
  else if (a === 'flag') m = mat({ vertexColors: true, map: T(b), double: true, wind: 0.34, translucent: true, noShadow: true, ink: 1 }); else if (a === 'sail') m = mat({ vertexColors: true, map: T(b), double: true, wind: 0.22, translucent: true, noShadow: true, ink: 1 });
  else if (a === 'leaf') m = mat({ vertexColors: true, double: true, wind: 0.12, translucent: true });
  else m = mat({ vertexColors: true });
  mcache.set(name, m); return m;
}

/** heaped gold: a coin-scale map tilts the normal per scale, so the heap glitters as the camera moves */
function coinMaterial(metal) {
  const t = T('coins'), m = new THREE.MeshLambertMaterial({ color: metal === 'gold' ? '#ffc53a' : '#e9eef6', vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.uCoin = { value: t }; s.vertexShader = 'varying vec2 vCoin; attribute vec2 aCoin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoin = aCoin;'); s.fragmentShader = 'uniform sampler2D uCoin; varying vec2 vCoin; vec4 coinQ;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', 'coinQ = texture2D( uCoin, vCoin ); normal = normalize( normal + ( viewMatrix * vec4( ( coinQ.x - .5 ) * 1.8, 0., ( coinQ.y - .5 ) * 1.8, 0. ) ).xyz );'); };
  m.customProgramCacheKey = () => 'coin'; return patchToon(m, { metal, lightCode: 'tOut *= mix( .16, .95, coinQ.b ); tOut = min( tOut, ' + (metal === 'gold' ? 'vec3( 1.05, .68, .16 )' : 'vec3( .8, .85, .92 )') + ' * ( 1. + 1.7 * smoothstep( .9, 1., fract( coinQ.x * 41.3 + coinQ.y * 27.7 ) ) ) );', key: 'coin' });
}

// ---------------------------------------------------------------- geometry
/** LOD.k < 1 while building thins every round primitive (crowds of goldwork, distant copies) */
export const LOD = { k: 1 };
/** chamfered box; face normals stay flat, the chamfer interpolates: a soft highlight on every edge */
export function bevelBox(w, h, d, b = 0.02) {
  const H = [w / 2, h / 2, d / 2]; b = Math.min(b, H[0] * 0.48, H[1] * 0.48, H[2] * 0.48); const P = [], N = [], UV = [], I = [];
  const id = (c, a) => c * 3 + a;
  for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]; for (let a = 0; a < 3; a++) { const p = [0, 0, 0], n = [0, 0, 0]; for (let k = 0; k < 3; k++) p[k] = s[k] * (k === a ? H[k] : H[k] - b); n[a] = s[a]; P.push(...p); N.push(...n); a === 0 ? UV.push(-s[0] * p[2], p[1]) : a === 1 ? UV.push(p[0], -s[1] * p[2]) : UV.push(s[2] * p[0], p[1]); } }
  const tri = (i, j, k) => { const A = P.slice(i * 3, i * 3 + 3), B = P.slice(j * 3, j * 3 + 3), D = P.slice(k * 3, k * 3 + 3), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], g = [N[i * 3] + N[j * 3] + N[k * 3], N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1], N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]]; n[0] * g[0] + n[1] * g[1] + n[2] * g[2] >= 0 ? I.push(i, j, k) : I.push(i, k, j); };
  for (let a = 0; a < 3; a++) { const b1 = 1 << (a + 1) % 3, b2 = 1 << (a + 2) % 3, A = 1 << a; for (const s of [0, A]) { const q = [s, s | b1, s | b1 | b2, s | b2].map(c => id(c, a)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } for (const c of [0, b1, b2, b1 | b2]) { const e1 = (a + 1) % 3, e2 = (a + 2) % 3, q = [id(c, e1), id(c | A, e1), id(c | A, e2), id(c, e2)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  return raw(P, N, UV, I);
}
export function raw(P, N, UV, I, W) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (UV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); if (W) g.setAttribute('aWind', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); return g; }
/** parametric patch f(u,v)->[x,y,z,(wind)] ; uv = (u*su, v*sv) */
export function patch(f, nu, nv, su = 1, sv = 1, flip = false) { const P = [], UV = [], I = [], W = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(p[0], p[1], p[2]); W.push(p[3] || 0); UV.push(i / nu * su, j / nv * sv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); } return raw(P, null, UV, I, W); }
/** lathe, profile [[r,y],...] bottom to top; a point repeated makes a crisp edge */
export function lathe(pr, seg = 20, a0 = 0, a1 = Math.PI * 2) {
  if (LOD.k < 1) seg = Math.max(5, Math.round(seg * LOD.k));
  const P = [], N = [], UV = [], I = [], n = pr.length, seglen = []; for (let i = 0; i < n - 1; i++) seglen.push([pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]]);
  const nr = pr.map((_, i) => { let x = 0, y = 0; for (const s of [seglen[i - 1], seglen[i]]) if (s) { const l = Math.hypot(s[0], s[1]); if (l > 1e-6) { x += s[1] / l; y -= s[0] / l; } } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  let acc = 0; const vs = pr.map((p, i) => i ? acc += Math.hypot(seglen[i - 1][0], seglen[i - 1][1]) : 0);
  for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, s = Math.sin(a), c = Math.cos(a); for (let i = 0; i < n; i++) { P.push(pr[i][0] * s, pr[i][1], pr[i][0] * c); N.push(nr[i][0] * s, nr[i][1], nr[i][0] * c); UV.push(j / seg, vs[i]); } }
  for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) { if (Math.hypot(seglen[i][0], seglen[i][1]) < 1e-6) continue; const a = j * n + i, b = a + n, c = a + 1, d = b + 1; if (pr[i][0] > 1e-6) I.push(a, b, d); if (pr[i + 1][0] > 1e-6) I.push(a, d, c); } return raw(P, N, UV, I);
}
const V3 = a => a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]);
/** tube through points; r number or fn(t) */
export function tube(pts, r = 0.02, seg = 6, n = 0, closed = false, caps = true) {
  const cv = pts.length === 2 ? new THREE.LineCurve3(V3(pts[0]), V3(pts[1])) : new THREE.CatmullRomCurve3(pts.map(V3), closed, 'centripetal'); n = n || (pts.length === 2 ? 1 : pts.length * 3); if (LOD.k < 1) { seg = Math.max(4, Math.round(seg * LOD.k)); n = Math.max(pts.length - 1, Math.round(n * LOD.k)); } const fr = cv.computeFrenetFrames(n, closed), P = [], N = [], UV = [], I = [], p = new THREE.Vector3(), L = cv.getLength(), rf = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= n; i++) { const t = i / n; cv.getPointAt(t, p); const R = rf(t); for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = -Math.cos(a), s = Math.sin(a), nn = fr.normals[i], bb = fr.binormals[i], x = c * nn.x + s * bb.x, y = c * nn.y + s * bb.y, z = c * nn.z + s * bb.z; P.push(p.x + x * R, p.y + y * R, p.z + z * R); N.push(x, y, z); UV.push(t * L, j / seg); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  if (caps && !closed) for (const e of [0, n]) { cv.getPointAt(e / n, p); const t = fr.tangents[e], s = e ? 1 : -1, k = P.length / 3; P.push(p.x, p.y, p.z); N.push(t.x * s, t.y * s, t.z * s); UV.push(0.5, 0.5); for (let j = 0; j <= seg; j++) { const q = e * (seg + 1) + j; P.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); N.push(t.x * s, t.y * s, t.z * s); UV.push(0.5, 0.5); } for (let j = 0; j < seg; j++) e ? I.push(k, k + 2 + j, k + 1 + j) : I.push(k, k + 1 + j, k + 2 + j); }
  return raw(P, N, UV, I);
}
/** extrude a 2D outline [[x,y]...] (CCW) by depth d, centred on z, with optional bevel b */
export function extrude(pts, d, b = 0, holes = []) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -d / 2 + b); return g; }
/** dome-like inflated outline: for shields, leaves, cloth heaps */
export function sphere(r, ws = 14, hs = 10) { if (LOD.k < 1) { ws = Math.max(5, Math.round(ws * LOD.k)); hs = Math.max(4, Math.round(hs * LOD.k)); } return new THREE.SphereGeometry(r, ws, hs); }

// ---------------------------------------------------------------- Kit
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
let hash = 1; const rnd = () => (hash = (hash * 16807) % 2147483647) / 2147483647;
export class Kit {
  constructor() { this.b = new Map(); this.m = new THREE.Matrix4(); this.yaw = 0; this.sc = 1; this.cols = []; this.flames = []; }
  /** run fn with a local frame offset (yaw + uniform scale only, so colliders stay valid) */
  at(x, y, z, ry, fn, s = 1) { const pm = this.m.clone(), py = this.yaw, ps = this.sc; this.m.multiply(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry || 0, 0)), _s.set(s, s, s))); this.yaw += ry || 0; this.sc *= s; fn(this); this.m.copy(pm); this.yaw = py; this.sc = ps; return this; }
  /** arbitrary tilt (visual only; no colliders inside) */
  tilt(x, y, z, rx, ry, rz, fn, s = 1) { const pm = this.m.clone(); this.m.multiply(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s))); fn(this); this.m.copy(pm); return this; }
  /** add geometry. o:{x,y,z,rx,ry,rz,s,sx,sy,sz, g(gradient strength), c2(top colour), wuv(world-metre uv offset), us(uv scale)} */
  add(geo, material, color = C.white, o = {}) {
    let B = this.b.get(material); if (!B) this.b.set(material, B = { P: [], N: [], UV: [], C: [], W: [], I: [], K: [] });
    const lm = new THREE.Matrix4().compose(_v.set(o.x || 0, o.y || 0, o.z || 0), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set((o.s || 1) * (o.sx || 1), (o.s || 1) * (o.sy || 1), (o.s || 1) * (o.sz || 1)));
    const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, wa = geo.attributes.aWind, n = pa.count, ys = new Float32Array(n); let y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const y = _v.fromBufferAttribute(pa, i).applyMatrix4(lm).y; ys[i] = y; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const fm = lm.premultiply(this.m), base = B.P.length / 3, gr = o.g ?? (METAL[material] || material === 'glow' ? 0.0 : 0.16), us = o.us || 1, ou = o.wuv ? 0 : material === 'wood' ? rnd() * 7 : 0, ov = o.wuv ? 0 : material === 'wood' ? rnd() * 7 : 0; _n.getNormalMatrix(fm); _c.set(color); _c2.set(o.c2 || color);
    const det = fm.determinant() < 0;
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(fm); B.P.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(na, i).applyMatrix3(_n).normalize(); B.N.push(_v.x, _v.y, _v.z);
      const t = y1 - y0 > 1e-5 ? (ys[i] - y0) / (y1 - y0) : 1, k = 1 - gr * (1 - t) + gr * 0.2 * t, kb = 1 - gr * 0.72 * (1 - t) + gr * 0.2 * t; B.C.push((_c.r + (_c2.r - _c.r) * t) * k, (_c.g + (_c2.g - _c.g) * t) * k, (_c.b + (_c2.b - _c.b) * t) * kb);
      B.UV.push(ua ? ua.getX(i) * us + ou : 0, ua ? ua.getY(i) * us + ov : 0); B.W.push(wa ? wa.getX(i) : 0); if (material === 'goldscale') geo.userData.coin ? B.K.push(geo.userData.coin[i * 2], geo.userData.coin[i * 2 + 1]) : B.K.push(pa.getX(i) * 1.6, pa.getZ(i) * 1.6);
    }
    const ix = geo.index; if (ix) for (let i = 0; i < ix.count; i += 3) det ? B.I.push(base + ix.getX(i), base + ix.getX(i + 2), base + ix.getX(i + 1)) : B.I.push(base + ix.getX(i), base + ix.getX(i + 1), base + ix.getX(i + 2)); else for (let i = 0; i < n; i += 3) det ? B.I.push(base + i, base + i + 2, base + i + 1) : B.I.push(base + i, base + i + 1, base + i + 2);
    return this;
  }
  /** box with base at y (o.cy centres it). Wood grain follows the long axis. */
  box(w, h, d, x, y, z, color, material = 'paint', o = {}) {
    const g = bevelBox(w, h, d, o.b ?? Math.min(0.03, Math.min(w, h, d) * 0.18)), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal, yy = o.cy ? y : y + h / 2;
    if (material === 'wood') { const L = [w, h, d]; for (let i = 0; i < uv.count; i++) { const a = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2, e = [0, 1, 2].filter(k => k !== a), q = [p.getX(i), p.getY(i), p.getZ(i)], l = L[e[0]] >= L[e[1]] ? e : [e[1], e[0]]; uv.setXY(i, q[l[0]], q[l[1]]); } }
    else if (o.wuv) for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5, X = p.getX(i) + x, Y = p.getY(i) + yy, Z = p.getZ(i) + z; ax ? uv.setXY(i, Z, Y) : ay ? uv.setXY(i, X, Z) : uv.setXY(i, X, Y); }
    return this.add(g, material, color, { ...o, x, y: yy, z });
  }
  cyl(r0, r1, h, x, y, z, color, material = 'paint', o = {}) { const e = o.b ?? Math.min(0.02, h * 0.2, Math.min(r0, r1) * 0.3); return this.add(lathe([[0, 0], [Math.max(0, r0 - e), 0], [Math.max(0, r0 - e), 0], [r0, e], [r0, e], [r1, h - e], [r1, h - e], [Math.max(0, r1 - e), h], [Math.max(0, r1 - e), h], [0, h]], o.seg || 14), material, color, { ...o, x, y, z }); }
  lathe(pr, x, y, z, color, material = 'paint', o = {}) { return this.add(lathe(pr, o.seg || 18), material, color, { ...o, x, y, z }); }
  ball(r, x, y, z, color, material = 'paint', o = {}) { return this.add(sphere(r, o.seg || 12, o.hs || 8), material, color, { ...o, x, y, z }); }
  tube(pts, r, color, material = 'paint', o = {}) { return this.add(tube(pts, r, o.seg || 6, o.n || 0, o.closed, o.caps !== false), material, color, { g: 0.08, ...o }); }
  /** straight pole from a to b */
  pole(a, b, r, color, material = 'wood', o = {}) { const r1 = o.r1 ?? r; return this.add(tube([a, b], t => r + (r1 - r) * t, o.seg || 8, 1), material, color, { g: 0.1, ...o }); }
  /** sagging rope */
  rope(a, b, r = 0.018, sag = 0, color = C.rope, o = {}) { if (!sag) return this.pole(a, b, r, color, 'paint', { seg: 4, g: 0, ...o }); const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return this.add(tube(p, r, 4, o.n || 8), 'paint', color, { g: 0, ...o }); }
  /** billboarded toon flame (+ halo). size in metres of flame height */
  flame(x, y, z, size = 0.5, halo = 1) { _v.set(x, y, z).applyMatrix4(this.m); this.flames.push([_v.x, _v.y, _v.z, size * this.sc, halo]); return this; }
  /** collider in local space. {type:'box'|'cyl',x,y,z,w,h,d,r,ry,climb,ramp,walk,tag,cam} */
  col(c) { _v.set(c.x || 0, c.y || 0, c.z || 0).applyMatrix4(this.m); const s = this.sc; this.cols.push({ type: 'box', ...c, x: _v.x, y: _v.y, z: _v.z, w: c.w * s, h: c.h * s, d: c.d * s, r: c.r * s, ry: (c.ry || 0) + this.yaw }); return this; }
  /** draw another prop into this kit */
  use(propFn, x, y, z, ry, opts = {}, s = 1) { return this.at(x, y, z, ry, k => propFn.draw(k, opts), s); }
  build(name = 'prop') {
    const g = new THREE.Group(); g.name = name;
    for (const [mn, B] of this.b) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.UV, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(B.C, 3)); if (/^(flag|sail|leaf)/.test(mn)) geo.setAttribute('aWind', new THREE.Float32BufferAttribute(B.W, 1)); if (B.K.length) geo.setAttribute('aCoin', new THREE.Float32BufferAttribute(B.K, 2)); geo.setIndex(B.I); const m = new THREE.Mesh(geo, M(mn)); m.castShadow = mn !== 'glow'; m.receiveShadow = !/^(flag|sail)/.test(mn); m.name = mn; g.add(m); }
    if (this.flames.length) g.add(flameMesh(this.flames)); g.userData.colliders = this.cols; this.b.clear(); return g;
  }
}

// ---------------------------------------------------------------- toon fire
let fireMat = null;
function fireMaterial() {
  return fireMat ||= new THREE.ShaderMaterial({
    uniforms: { time: U.time }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec2 aC; attribute vec3 aI; varying vec2 vC; varying vec3 vI;
      void main(){ vC=aC; vI=aI; float s=aI.x; vec4 mv=modelViewMatrix*vec4(position,1.); if(aI.z>0.){ mv.xyz+=vec3(aC*s*2.1,0.)+normalize(-mv.xyz)*s*.5; } else { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 rt=normalize(cross(up,-mv.xyz)); mv.xyz+=rt*aC.x*s*.42+up*(aC.y*.5+.44)*s*1.1; } gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float time; varying vec2 vC; varying vec3 vI;
      void main(){ float t=time*1.9+vI.y*17.;
        if(vI.z>0.){ float d=length(vC); float k=pow(max(0.,1.-d),2.4)*vI.z*(.9+.1*sin(t*3.1)); gl_FragColor=vec4(vec3(1.,.36,.07)*k*.34,0.); return; }
        float h=vC.y*.5+.5; vec2 p=vC; p.x+=(sin(h*7.-t*4.2)*.16+sin(h*13.-t*6.7+1.7)*.09)*h; float w=sqrt(max(0.,h*3.2))*exp(-h*1.9)*1.15*(1.-h*.35); w+=.05*sin(h*19.-t*9.)*h; float d=abs(p.x)/max(w,.001);
        float e=fwidth(d)*1.2+.02; float a=1.-smoothstep(1.-e,1.,d); a*=1.-smoothstep(.9,1.,h); if(a<.01) discard;
        float q=d+h*.95; vec3 c=q<.52?vec3(1.55,1.3,.62):q<.95?vec3(1.45,.72,.1):vec3(1.15,.24,.02); gl_FragColor=vec4(c*a,a); }`
  });
}
export function flameMesh(list) { const P = [], Cn = [], F = [], I = []; list.forEach(([x, y, z, s, halo], i) => { for (const type of halo ? [halo, 0] : [0]) { const b = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, z); Cn.push(u, v); F.push(s, (i * 0.37) % 1, type); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Cn, 2)); g.setAttribute('aI', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += Math.max(...list.map(l => l[3])) * 2.5; const m = new THREE.Mesh(g, fireMaterial()); m.renderOrder = 5; m.name = 'flames'; m.userData.noOutline = true; m.castShadow = m.receiveShadow = false; return m; }

// ---------------------------------------------------------------- prop factory + placement
const templates = new Map();
/** def(draw,{cache}) -> propFn(opts) with propFn.draw(k,opts). Small option-free props share geometry between copies. opts.col:{x,z,ry,y} registers colliders immediately. */
export function def(name, draw) {
  const fn = (opts = {}) => {
    const { col, ...rest } = opts, key = name + JSON.stringify(rest); let t = templates.get(key);
    if (!t) { const k = new Kit(); hash = 1234567; const after = draw(k, rest) || null; t = k.build(name); t.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; }); t.userData.extra = after; templates.set(key, t); }
    const o = new THREE.Group(); o.name = name; for (const c of t.children) { const m = new THREE.Mesh(c.geometry, c.material); m.castShadow = c.castShadow; m.receiveShadow = c.receiveShadow; m.renderOrder = c.renderOrder; m.name = c.name; if (c.userData.noOutline) m.userData.noOutline = true; o.add(m); }
    o.userData.colliders = t.userData.colliders.map(c => ({ ...c })); if (t.userData.extra) Object.assign(o.userData, t.userData.extra); return register(o, col);
  }; fn.draw = draw; return fn;
}
export function register(o, col) { if (col) { o.position.set(col.x || 0, col.y ?? G.world.groundY(col.x || 0, col.z || 0), col.z || 0); o.rotation.y = col.ry || 0; addColliders(o, col.x || 0, o.position.y, col.z || 0, col.ry || 0); } return o; }
/** transform obj.userData.colliders into the world; handles land in obj.userData.placed */
export function addColliders(o, x, y, z, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), out = o.userData.placed = []; for (const k of o.userData.colliders || []) { const q = { ...k, x: x + k.x * c + k.z * s, y: y + k.y, z: z - k.x * s + k.z * c, ry: (k.ry || 0) + ry }; out.push(k.type === 'cyl' ? G.world.addCyl(q) : G.world.addBox(q)); } return out; }
/** place object in the level and register its colliders. y defaults to the ground. */
export function put(L, obj, x, z, ry = 0, y = null) { const yy = y ?? G.world.groundY(x, z); if (L?.add) L.add(obj, x, yy, z, ry); else { obj.position.set(x, yy, z); obj.rotation.y = ry; G.scene.add(obj); } addColliders(obj, x, yy, z, ry); return obj; }
