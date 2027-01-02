// Geometry for the crowd: one figure built from lofted tubes, every vertex tagged with body part, optional-item id, material slot and joint weights.
// The pose itself lives in crowd_glsl.js. Bind pose matches chars/rig.js: standing, arms hanging, faces +Z, left = +X, 1.70 m tall.
import * as THREE from 'three';
import { get, loadHmz } from './body/load.js';
const PI = Math.PI;
/** body parts understood by the vertex shader */
export const PART = { TORSO: 0, HEAD: 1, ARML: 2, ARMR: 3, LEGL: 4, LEGR: 5, ITEMR: 6, ITEML: 7, MANTLE: 8, HBODY: 10, HNECK: 11, HFL: 12, HFR: 13, HBL: 14, HBR: 15, HTAIL: 16, STATIC: 20 };
/** optional pieces: shown per instance by a bit mask (1..22 in the first word, 23.. in the second) */
export const OPT = { HELMET: 1, CREST: 2, LLAUTU: 3, CROWN: 4, HAIR: 5, NANACA: 6, LONG: 7, LEGS: 8, MANTLE: 9, DISC: 10, SPOOLS: 11, FRINGE: 12, SHIELD: 13, MACE: 14, SPEAR: 15, AXE: 16, BROOM: 17, TORCH: 18, BANNER: 19, BUNDLE: 20, GOLDJAR: 21, RODELA: 22, STEELHAT: 23, SWORD: 24, TUNIC: 25, LANCE: 26, SLING: 27, FILLET: 28 };
/** material slots resolved in the shader */
export const MATS = { SKIN: 0, TUNIC: 1, ARM: 2, LEG: 3, FOOT: 4, HAIR: 5, HAT: 6, TRIM: 7, MANTLE: 8, METAL: 9, WOOD: 10, SHIELD: 11, FACE: 12, BUNDLE: 13, FLAME: 14, FEATHER: 15, COAT: 16, MANE: 17, TENT: 18, TENTIN: 19, BANNER: 20, BRONZE: 21, STEEL: 22, GOLD: 23 };
const P = PART, O = OPT, M = MATS;
/** figure variants: each is its own mesh at near/mid range so nobody pays for pieces they never wear. test(mask(opt)) picks the first match */
const HEADS = [O.TUNIC, O.LEGS, O.HAIR, O.MANTLE, O.DISC, O.SPOOLS];
export const WARDROBE = [
  { cls: 'soldier', opts: [...HEADS, O.HELMET, O.CREST, O.FRINGE, O.LLAUTU, O.SPEAR, O.BANNER, O.SHIELD], test: h => (h(O.SPEAR) || h(O.BANNER)) && !h(O.STEELHAT) },
  { cls: 'soldier', opts: [...HEADS, O.HELMET, O.CREST, O.FRINGE, O.LLAUTU, O.MACE, O.AXE, O.SLING, O.TORCH, O.SHIELD], test: () => true },
  // The men under the poles carry neither mantles nor the parade plumes.
  { cls: 'civil', opts: [O.TUNIC, O.LEGS, O.HAIR, O.DISC, O.SPOOLS, O.FILLET], test: h => h(O.FILLET) },
  { cls: 'civil', opts: [...HEADS, O.CROWN, O.LLAUTU, O.BROOM, O.TORCH], test: h => !h(O.LONG) && !h(O.BUNDLE) && !h(O.GOLDJAR) },
  { cls: 'civil', opts: [O.LONG, O.HAIR, O.NANACA, O.MANTLE, O.DISC, O.SPOOLS, O.TORCH], test: h => h(O.LONG) && !h(O.BUNDLE) && !h(O.GOLDJAR) },
  { cls: 'civil', opts: [O.TUNIC, O.LONG, O.LEGS, O.HAIR, O.NANACA, O.MANTLE, O.LLAUTU, O.BUNDLE, O.GOLDJAR], test: () => true },
  { cls: 'spaniard', opts: [O.TUNIC, O.LEGS, O.HAIR, O.MANTLE, O.STEELHAT, O.SPEAR, O.SWORD, O.RODELA, O.TORCH], test: h => !h(O.LANCE) },
  { cls: 'spaniard', opts: [O.TUNIC, O.LEGS, O.HAIR, O.MANTLE, O.STEELHAT, O.LANCE, O.RODELA], test: () => true },
];
/** the sculpted people, cut into parts and decimated (tools/blender/crowd_bake.py). Loaded at boot; without it the plain lofts below stand in */
export const loadCrowdPeople = () => loadHmz('crowd').catch(() => null);
const FIGS = { soldier: () => ['man'], civil: o => [o.includes(OPT.TUNIC) && 'man', o.includes(OPT.LONG) && 'woman'].filter(Boolean), spaniard: () => ['spain'] };
class Builder {
  /** q 0 near 1 mid 2 far. aG.y carries the contact shade in its fraction */
  people(cls, q, only) {
    const a = get('crowd').a, figs = FIGS[cls](only), two = figs.length > 1; for (const f of figs) { const k = f + q + '_', p = a[k + 'p'], g = a[k + 'g'], n = p.length / 3, o = this.p.length / 3, N = a[k + 'n'], w = a[k + 'w'], u = a[k + 'u'], t = a[k + 't'];
      for (let i = 0; i < n; i++) { this.p.push(p[i * 3] / 1e4, p[i * 3 + 1] / 1e4, p[i * 3 + 2] / 1e4); const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], l = Math.hypot(x, y, z) || 1; this.n.push(x / l, y / l, z / l); this.g.push(g[i * 3], g[i * 3 + 1] + (255 - a[k + 'a'][i]) / 255 * .45, g[i * 3 + 2], w[i * 2] / 255); this.h.push(w[i * 2 + 1] / 255, u[i * 2] / 1e3, u[i * 2 + 1] / 1e3); }
      // Tuck the men's hair under the fillet, including the stray locks in the baked silhouette.
      if (only.includes(O.FILLET)) for (let j = 0; j < n; j++) {
        if (g[j * 3 + 1] !== O.HAIR) continue;
        const v = (o + j) * 3, y = this.p[v + 1];
        if (y < 1.61) continue;
        const x = this.p[v], z = this.p[v + 2] - .01, k = Math.max(1, Math.hypot(x / .086, z / .104));
        this.p[v] = x / k; this.p[v + 2] = .01 + z / k;
      }
      for (let i = 0; i < t.length; i += 3) if (!(two && f === 'woman' && g[t[i] * 3 + 1] === OPT.MANTLE)) this.i.push(o + t[i], o + t[i + 1], o + t[i + 2]); }
    return this;
  }
  constructor() { this.p = []; this.n = []; this.g = []; this.h = []; this.i = []; }
  vert(p, n, part, opt, mat, w1, w2, u, v) { const k = this.p.length / 3; this.p.push(...p); const l = Math.hypot(...n) || 1; this.n.push(n[0] / l, n[1] / l, n[2] / l); this.g.push(part, opt, mat, w1); this.h.push(w2, u, v); return k; }
  /** lofted tube. rings: {c:[x,y,z], rx, rz, w1, w2, v, m(at)} bottom or top first; o:{seg, part, opt, mat, a0,a1 (open arc), sq (superellipse), flip, capA, capB, uN} */
  loft(rings, o) {
    const s = o.seg, a0 = o.a0 ?? 0, a1 = o.a1 ?? PI * 2, closed = o.a1 == null, sq = o.sq || 1, pts = [], R = rings.length;
    const pos = (r, a) => { let x = Math.sin(a), z = Math.cos(a); if (sq !== 1) { x = Math.sign(x) * Math.abs(x) ** sq; z = Math.sign(z) * Math.abs(z) ** sq; } const b = r.bump ? r.bump(a) : 0; return [r.c[0] + x * (r.rx + b), r.c[1], r.c[2] + z * ((r.rz ?? r.rx) + b)]; };
    for (let j = 0; j < R; j++) { const row = []; for (let i = 0; i <= s; i++) row.push(pos(rings[j], a0 + (a1 - a0) * i / s + (o.off || 0))); pts.push(row); }
    const up = rings[R - 1].c[1] > rings[0].c[1] ? 1 : -1, idx = [];
    for (let j = 0; j < R; j++) { const row = []; for (let i = 0; i <= s; i++) {
      const im = closed ? (i - 1 + s) % s : Math.max(0, i - 1), ip = closed ? (i + 1) % s : Math.min(s, i + 1), A = pts[j][im], B = pts[j][ip], C = pts[Math.max(0, j - 1)][i], D = pts[Math.min(R - 1, j + 1)][i];
      const t = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], b = [D[0] - C[0], D[1] - C[1], D[2] - C[2]]; let n = [b[1] * t[2] - b[2] * t[1], b[2] * t[0] - b[0] * t[2], b[0] * t[1] - b[1] * t[0]].map(v => v * up); // b x t points inward. Keep legacy shading unless outward normals are requested.
      if (Math.hypot(...n) < 1e-9) n = [0, j === 0 ? -up : up, 0]; const r = rings[j], q = pts[j][i]; row.push(this.vert(q, !!o.flip !== !!o.outward ? n.map(v => -v) : n, o.part, o.opt || 0, r.m ?? o.mat, r.w1 || 0, r.w2 ?? 0, o.uN ? i / s * o.uN : q[0], r.v ?? r.c[1]));
    } idx.push(row); }
    for (let j = 0; j < R - 1; j++) for (let i = 0; i < s; i++) { const a = idx[j][i], b = idx[j][i + 1], c = idx[j + 1][i], d = idx[j + 1][i + 1]; if ((up > 0) !== !!o.flip) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d); }
    return this;
  }
  /** parametric sheet f(u,v)->[x,y,z], both sides */
  sheet(f, nu, nv, o, two = true) {
    for (const side of two ? [1, -1] : [1]) { const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, e = 1e-3, p = f(u, v), a = f(u + e, v), b = f(u, v + e), t = [0, 1, 2].map(k => a[k] - p[k]), s = [0, 1, 2].map(k => b[k] - p[k]); const crs = (t, s) => [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; let n = crs(t, s); if (Math.hypot(...n) < 1e-9) { const u2 = u + (.5 - u) * .1, v2 = v + (.5 - v) * .1, p2 = f(u2, v2), a2 = f(u2 + e, v2), b2 = f(u2, v2 + e); n = crs([0, 1, 2].map(k => a2[k] - p2[k]), [0, 1, 2].map(k => b2[k] - p2[k])); if (Math.hypot(...n) < 1e-12) n = [0, 0, 1]; } { const l = Math.hypot(...n); n = n.map(x => x / l * side); } id.push(this.vert(p, n, o.part, o.opt || 0, o.mat, o.w1 ? o.w1(u, v) : 0, o.w2 || 0, o.uv ? o.uv(u, v)[0] : u, o.uv ? o.uv(u, v)[1] : v)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (side > 0) this.i.push(id[a], id[b], id[c], id[b], id[d], id[c]); else this.i.push(id[a], id[c], id[b], id[b], id[c], id[d]); } }
    return this;
  }
  /** only: array of option ids to keep (0 always kept) */
  done(only) {
    if (only) { const keep = new Set([0, ...only]), map = new Map(), q = { p: [], n: [], g: [], h: [], i: [] }; for (let t = 0; t < this.i.length; t += 3) { if (!keep.has(Math.floor(this.g[this.i[t] * 4 + 1] + 1e-3))) continue; for (let k = 0; k < 3; k++) { const v = this.i[t + k]; let w = map.get(v); if (w == null) { w = q.p.length / 3; map.set(v, w); for (let a = 0; a < 3; a++) { q.p.push(this.p[v * 3 + a]); q.n.push(this.n[v * 3 + a]); q.h.push(this.h[v * 3 + a]); } for (let a = 0; a < 4; a++) q.g.push(this.g[v * 4 + a]); } q.i.push(w); } } Object.assign(this, q); }
    const g = new THREE.InstancedBufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('aG', new F(this.g, 4)); g.setAttribute('aH', new F(this.h, 3)); g.setIndex(this.i); g.userData.shared = true; g.userData.tris = this.i.length / 3; return g;
  }
}
const R = (x, y, z, rx, rz, w1, w2, extra) => ({ c: [x, y, z], rx, rz, w1, w2, ...extra });
const stick = (b, y0, y1, r, o, x = 0, z = 0) => b.loft([R(x, y0, z, r), R(x, y1, z, r * .85), R(x, y1 + r * .6, z, .0005)], { seg: 4, ...o });
const lv = y => y > .93 ? y : .5 + (y - .06) * .494; // long skirts reuse the tunic's weave coordinates
const HR = [-.23, .85, .01], HL = [.23, .85, .01];
// A low, rolled metal fillet over indigo cord. Keep the silhouette clear of the poles.
// Geometry belongs to the bearers' instanced mesh, including the raised brow bosses.
function fillet(b, hy, lod, real = true) {
  const z = real ? .01 : -.004, seg = [14, 9, 6][lod];
  const ring = (h, r) => R(0, hy + h, z, r, r + .019);
  const metal = { part: P.HEAD, opt: O.FILLET, mat: M.METAL, outward: true };
  if (!lod) {
    b.loft([ring(.038, .088), ring(.044, .096), ring(.055, .093)], { ...metal, seg, mat: M.HAT });
    b.loft([ring(.050, .092), ring(.053, .099), ring(.058, .096),
      ring(.081, .092), ring(.085, .095), ring(.089, .076)], { ...metal, seg });
  } else {
    b.loft([ring(.049, .101), ring(.086, .096)], { ...metal, seg });
    if (lod === 2) return;
  }
  // A repoussé boss for the men also wearing a chest disc. The edge sinks into the band.
  b.sheet((u, v) => {
    const a = u * PI * 2, r = .0005 + v * .030;
    return [Math.sin(a) * r, hy + .071 + Math.cos(a) * r, z + .129 - .026 * v * v];
  }, lod ? 6 : 10, lod ? 1 : 3, { ...metal, opt: O.DISC }, false);
}
// ------------------------------------------------------------------ person
/** lod 0 near (~900 visible tris), 1 mid (~250). cls: soldier | civil | spaniard decides which optional pieces exist */
export function personGeo(cls, lod, only) {
  const b = new Builder(), N = lod === 0, S = n => N ? n : Math.max(4, Math.round(n * .58)), pick = (a, c) => N ? a : c, sol = cls === 'soldier', civ = cls === 'civil', spa = cls === 'spaniard';
  const real = !!get('crowd'); if (real) b.people(cls, lod, only);
  if (!real) {
  // tunic: a stiff woven rectangle, wide at the shoulder, falling straight to the knee
  const T = (y, rx, rz, z = 0) => R(0, y, z, rx, rz, Math.min(1, Math.max(0, (.93 - y) / .36)), 0, { v: y });
  b.loft(pick([T(.495, .222, .172), T(.515, .225, .175), T(.64, .212, .162), T(.80, .192, .144), T(.95, .172, .124), T(1.10, .180, .126), T(1.25, .204, .134), T(1.345, .208, .120), T(1.405, .165, .096), T(1.445, .088, .072), T(1.455, .05, .05)], [T(.5, .224, .174), T(.78, .198, .15), T(1.0, .182, .131), T(1.27, .208, .134), T(1.39, .175, .1), T(1.45, .07, .065)]), { seg: N ? 12 : 7, part: P.TORSO, opt: O.TUNIC, mat: M.TUNIC, uN: 16, sq: .9 });
  if (N) b.loft([R(0, .5, 0, .218, .168, 1), R(0, .66, 0, .17, .13, .8)], { seg: 10, part: P.TORSO, opt: O.TUNIC, mat: M.TUNIC, flip: true, uN: 16 }); // dark inside of the hem
  if (civ) b.loft(pick([T(.06, .252, .215), T(.09, .255, .218), T(.4, .222, .182), T(.7, .2, .158), T(.95, .168, .128), T(1.02, .162, .122), T(1.12, .176, .132), T(1.25, .192, .140), T(1.345, .195, .118), T(1.405, .155, .094), T(1.45, .07, .065)], [T(.07, .253, .216), T(.5, .215, .172), T(1.0, .163, .123), T(1.26, .194, .138), T(1.39, .165, .1), T(1.45, .07, .065)]).map(r => ({ ...r, w1: Math.min(.55, Math.max(0, (.93 - r.c[1]) * .7)), v: lv(r.c[1]) })), { seg: N ? 12 : 7, part: P.TORSO, opt: O.LONG, mat: M.TUNIC, uN: 16 });
  // arms (w1 elbow, w2 shoulder) with the tunic's square shoulder falling over them
  for (const s of [1, -1]) {
    const A = (y, x, r, rz, w1, w2, m, z = 0) => R(s * x, y, z, r, rz ?? r, w1, w2, { m, v: y }), part = s > 0 ? P.ARML : P.ARMR;
    b.loft(pick([A(1.425, .15, .03, .03, 0, .25, M.TUNIC), A(1.398, .178, .058, .066, 0, .6, M.TUNIC), A(1.335, .196, .062, .072, 0, .85, M.TUNIC), A(1.245, .207, .066, .075, 0, 1, M.TUNIC), A(1.235, .207, .05, .05, 0, 1, M.TUNIC)], [A(1.42, .165, .04, .04, 0, .4, M.TUNIC), A(1.37, .197, .072, .077, 0, .8, M.TUNIC), A(1.24, .209, .073, .078, 0, 1, M.TUNIC)]), { seg: S(8), part, mat: M.TUNIC, uN: 4 });
    b.loft(pick([A(1.29, .2, .044, .046, 0, 1, M.ARM), A(1.2, .207, .046, .05, .08, 1, M.ARM), A(1.125, .215, .039, .042, .5, 1, M.ARM), A(1.05, .219, .043, .044, .94, 1, M.ARM), A(.92, .228, .03, .033, 1, 1, M.ARM), A(.885, .23, .031, .038, 1, 1, M.SKIN), A(.84, .231, .034, .046, 1, 1, M.SKIN, .008), A(.79, .229, .024, .036, 1, 1, M.SKIN, .012), A(.765, .227, .004, .01, 1, 1, M.SKIN, .012)], [A(1.27, .2, .045, .046, 0, 1, M.ARM), A(1.125, .215, .041, .043, .5, 1, M.ARM), A(.9, .229, .032, .036, 1, 1, M.ARM), A(.8, .229, .03, .042, 1, 1, M.SKIN, .01), A(.76, .227, .003, .005, 1, 1, M.SKIN, .012)]), { seg: N ? 7 : 4, part, mat: M.ARM });
    // legs: w1 knee, w2 hip, ankle weight travels in u
    const L = (y, r, rz, z, w1, m, ank = 0, x = .096) => ({ c: [s * x, y, z], rx: r, rz, w1, w2: 1, m, v: ank }), lp = s > 0 ? P.LEGL : P.LEGR;
    b.loft(pick([L(.80, .076, .082, 0, 0, M.LEG), L(.60, .068, .074, .004, .04, M.LEG), L(.5, .056, .062, .01, .42, M.LEG), L(.44, .053, .056, .004, .8, M.LEG), L(.33, .056, .062, -.01, 1, M.LEG), L(.17, .037, .042, -.008, 1, M.LEG), L(.085, .036, .046, 0, 1, M.LEG, .5), L(.05, .044, .09, .035, 1, M.FOOT, 1), L(.012, .05, .125, .045, 1, M.FOOT, 1), L(0, .046, .12, .045, 1, M.FOOT, 1)], [L(.76, .074, .08, 0, 0, M.LEG), L(.48, .056, .06, .007, .5, M.LEG), L(.3, .054, .06, -.008, 1, M.LEG), L(.09, .037, .046, 0, 1, M.LEG, .5), L(.035, .047, .11, .04, 1, M.FOOT, 1), L(0, .046, .115, .045, 1, M.FOOT, 1)]), { seg: N ? 6 : 4, part: lp, opt: O.LEGS, mat: M.LEG });
    if (sol && N) b.loft([L(.435, .07, .074, .002, .85, M.TRIM), L(.395, .078, .084, 0, .95, M.TRIM), L(.36, .074, .08, -.004, 1, M.TRIM)], { seg: 7, part: lp, opt: O.FRINGE, mat: M.TRIM });
    if (civ) b.loft([L(.10, .04, .05, 0, 1, M.FOOT, 1), L(.045, .045, .1, .05, 1, M.FOOT, 1), L(0, .045, .11, .055, 1, M.FOOT, 1)], { seg: 5, part: lp, opt: O.LONG, mat: M.FOOT });
  }
  }
  // neck + head: strong jaw, high cheekbones, straight profile (face is painted in the shader from head-local coordinates)
  const hy = real ? 1.603 : 1.575, H = (y, rx, rz, z = 0, bump) => R(0, hy + y, z, rx, rz, 0, 0, { v: y, bump }), nose = k => a => { const c = Math.cos(a); return c > .96 ? k : 0; };
  if (!real) b.loft(pick([R(0, 1.40, -.005, .062, .06, 0, 0, { v: -.18, m: M.SKIN }), R(0, 1.47, 0, .051, .055, 0, 0, { v: -.11, m: M.SKIN }), H(-.108, .03, .034, .034), H(-.092, .049, .056, .024), H(-.058, .065, .078, .012), H(-.024, .073, .087, .006, nose(.02)), H(.008, .075, .091, .003, nose(.008)), H(.045, .076, .094, 0), H(.082, .066, .082, -.004), H(.11, .04, .05, -.006), H(.12, .002, .002, -.006)], [R(0, 1.42, 0, .047, .05, 0, 0, { v: -.15, m: M.SKIN }), H(-.1, .038, .044, .03), H(-.035, .072, .084, .01), H(.045, .076, .094, 0), H(.1, .05, .06, -.005), H(.12, .002, .002, -.006)]), { seg: N ? 12 : 6, part: P.HEAD, mat: M.FACE });
  // hair: straight bob behind the ears, blunt fringe
  const HA = (y, r, rz, z = -.008) => R(0, hy + y, z, r, rz, 0, 0, { v: y });
  if (!real) b.loft(pick([HA(-.085, .084, .096, -.018), HA(-.03, .089, .104, -.014), HA(.035, .087, .104, -.01), HA(.085, .073, .09), HA(.115, .044, .055), HA(.127, .002, .002)], [HA(-.085, .085, .1, -.016), HA(.04, .087, .104, -.01), HA(.1, .06, .075), HA(.127, .002, .002)]), { seg: N ? 10 : 6, part: P.HEAD, opt: O.HAIR, mat: M.HAIR, a0: PI * .30, a1: PI * 1.70 });
  if (!real) b.sheet((u, v) => { const a = (u - .5) * PI * .66, r = .083 - v * .012; return [Math.sin(a) * r, hy + .05 + v * .066, Math.cos(a) * (r + .018) - .006]; }, pick(5, 2), 1, { part: P.HEAD, opt: O.HAIR, mat: M.HAIR }, false);
  const band = (y0, y1, r, rz, o, seg = S(12)) => b.loft([R(0, hy + y0, -.004, r - .004, rz - .004, 0, 0, { v: 0 }), R(0, hy + y0 + .004, -.004, r, rz, 0, 0, { v: 0 }), R(0, hy + y1 - .004, -.004, r, rz, 0, 0, { v: 1 }), R(0, hy + y1, -.004, r - .006, rz - .006, 0, 0, { v: 1 })].slice(N ? 0 : 1, N ? 4 : 3), { seg, part: P.HEAD, ...o });
  if (sol || civ) {
    if (!real) band(.045, .078, .091, .108, { opt: O.LLAUTU, mat: M.TRIM }); // llautu: the braided headband, and one short feather
    b.sheet((u, v) => [(u - .5) * .032 * (1.3 - v), hy + .07 + v * .1, .098 - v * v * .03], 1, pick(2, 1), { part: P.HEAD, opt: O.LLAUTU, mat: M.FEATHER });
  }
  if (sol) {
    // cane and quilted-cotton helmet, pulled down to the eyes, with neck guard
    if (!real) b.loft(pick([R(0, hy + .022, -.006, .094, .112), R(0, hy + .034, -.006, .102, .12), R(0, hy + .05, -.006, .097, .114), R(0, hy + .088, -.006, .088, .104), R(0, hy + .125, -.006, .06, .072), R(0, hy + .145, -.006, .026, .03), R(0, hy + .15, -.006, .001)], [R(0, hy + .024, -.006, .1, .118), R(0, hy + .09, -.006, .087, .103), R(0, hy + .14, -.006, .035, .04), R(0, hy + .15, -.006, .001)]), { seg: S(12), part: P.HEAD, opt: O.HELMET, mat: M.HAT });
    if (!real) b.loft([R(0, hy - .075, -.03, .094, .1), R(0, hy + .03, -.012, .097, .112)], { seg: pick(6, 3), part: P.HEAD, opt: O.HELMET, mat: M.HAT, a0: PI * .5, a1: PI * 1.5 });
    b.sheet((u, v) => { const a = PI * (.03 + u * .94), r = .115 + v * (.075 + .03 * Math.sin(a)); return [0, hy + .03 + Math.sin(a) * r, -.006 + Math.cos(a) * r * .95]; }, pick(9, 4), 1, { part: P.HEAD, opt: O.CREST, mat: M.FEATHER }); // transverse-seen feather crest, front to back
  }
  if (only.includes(O.FILLET)) fillet(b, hy, lod, real);
  else if (civ) {
    // rank on a head: a wound braid, a narrow fillet of beaten metal over it, a small domed plate at the brow, and three short plumes standing behind the plate
    if (N) band(.036, .050, .0905, .1075, { opt: O.CROWN, mat: M.TRIM }); band(N ? .049 : .042, .077, .0925, .1095, { opt: O.CROWN, mat: M.METAL });
    b.sheet((u, v) => { const a = u * PI * 2, r = (.02 + v * .98) * .036; return [Math.sin(a) * r, hy + .082 + Math.cos(a) * r * 1.18, .118 - v * v * .012 - Math.cos(a) * r * .16]; }, pick(10, 5), pick(2, 1), { part: P.HEAD, opt: O.CROWN, mat: M.METAL }, false);
    for (const [x, h, l] of N ? [[-.019, .085, .28], [0, .125, 0], [.018, .095, -.24]] : [[0, .115, 0]]) b.sheet((u, v) => { const w = (u - .5) * (N ? .026 : .040) * (.55 + 1.1 * v - 1.25 * v * v * v); return [x + w - l * v * h * .6, hy + .088 + v * h, .102 - v * v * .045 + Math.abs(u - .5) * .008]; }, pick(2, 1), pick(4, 2), { part: P.HEAD, opt: O.CROWN, mat: M.FEATHER });
    b.loft([R(0, hy - .02, -.012, .095, .112), R(0, hy + .085, -.006, .086, .102), R(0, hy + .128, -.01, .07, .088), R(0, hy + .135, -.01, .001)].slice(0, 4), { seg: S(9), part: P.HEAD, opt: O.NANACA, mat: M.MANTLE, a0: PI * .26, a1: PI * 1.74 }); // folded head cloth, falling behind
    b.sheet((u, v) => [(u - .5) * .17, hy + .13 - v * .32, -.06 - Math.sin(v * 2.2) * .075 - (1 - 4 * (u - .5) ** 2) * .018], pick(3, 1), pick(4, 2), { part: P.HEAD, opt: O.NANACA, mat: M.MANTLE });
  }
  if (!spa) for (const s of [1, -1]) b.loft([R(s * .083, hy - .052, .004, .001), R(s * .088, hy - .046, .004, .018, .026), R(s * .088, hy - .012, .004, .018, .026), R(s * .083, hy - .006, .004, .001)], { seg: pick(5, 4), part: P.HEAD, opt: O.SPOOLS, mat: M.METAL, outward: only.includes(O.FILLET) });
  // square mantle knotted on the shoulder
  if (!real) b.sheet((u, v) => { const a = (u - .5) * (1.9 - v * .25), r = .15 + v * .105; return [Math.sin(a) * (r + .075), 1.415 - v * (.80 + .05 * Math.cos(a * 2)) - (1 - Math.cos(a)) * .05 * (1 - v), -Math.cos(a) * r - .012 - .01 * Math.cos(u * 25) * v]; }, pick(6, 3), pick(4, 2), { part: P.MANTLE, opt: O.MANTLE, mat: M.MANTLE, w1: (u, v) => v * v });
  if (N && !spa && !real) b.loft([R(.05, 1.372, .125, .001), R(.05, 1.39, .135, .03, .022), R(.05, 1.415, .12, .02), R(.05, 1.43, .11, .001)], { seg: 6, part: P.TORSO, opt: O.MANTLE, mat: M.MANTLE });
  if (!spa) b.sheet((u, v) => { const a = u * PI * 2, r = (.02 + v * .98) * .078; return [Math.sin(a) * r, 1.225 + Math.cos(a) * r, .156 - v * v * .03]; }, pick(12, 6), pick(2, 1), { part: P.TORSO, opt: O.DISC, mat: M.METAL }, false);
  // ---- things in hands
  const I = (opt, mat) => ({ part: P.ITEMR, opt, mat }), at = (y, r, rz) => R(HR[0], HR[1] + y, HR[2], r, rz);
  const torch = () => { stick(b, HR[1] - .25, HR[1] + .5, .014, I(O.TORCH, M.WOOD), HR[0], HR[2]); b.loft([at(.44, .02), at(.52, .042), at(.6, .036), at(.62, .001)], { seg: pick(6, 4), ...I(O.TORCH, M.FLAME) }); };
  if (sol) {
    stick(b, HR[1] - .3, HR[1] + .5, .014, I(O.MACE, M.WOOD), HR[0], HR[2]); // champi: six-pointed bronze star
    const pts = 6, sg = pts * 2, star = (y, k) => ({ ...at(y, .045), bump: a => (Math.round(a / (PI * 2) * sg) % 2 ? -.014 : .028) * k }); b.loft(N ? [at(.43, .016), { ...star(.445, 0) }, star(.47, 1), star(.5, 1), { ...star(.525, 0) }, at(.54, .016), at(.56, .001)] : [at(.43, .016), at(.47, .06), at(.5, .06), at(.55, .001)], { seg: N ? sg : 5, ...I(O.MACE, M.BRONZE) });
    stick(b, HR[1] - .45, HR[1] + .62, .016, I(O.AXE, M.WOOD), HR[0], HR[2]); b.sheet((u, v) => { const k = .045 + v * .06; return [HR[0], HR[1] + .5 + (u - .5) * 2 * k, HR[2] + .01 + v * .15 - (u - .5) ** 2 * .05]; }, pick(4, 1), pick(2, 1), I(O.AXE, M.BRONZE)); b.loft([at(.44, .024), at(.5, .034), at(.57, .03), at(.64, .001)], { seg: 5, ...I(O.AXE, M.BRONZE) });
    if (N) b.sheet((u, v) => { const y = -v * .62; return [HR[0] + (u - .5) * (.008 + .035 * Math.exp(-((v - .9) ** 2) * 60)), HR[1] + y, HR[2] + .03 + Math.sin(v * 3) * .03]; }, 1, 5, I(O.SLING, M.TRIM));
    // square shield on a small frame with a hanging cloth apron
    const hw = .25, sh = { part: P.ITEML, opt: O.SHIELD, mat: M.SHIELD, uv: (u, v) => [u, v] }; b.sheet((u, v) => [HL[0] - .06 + (u - .5) * hw * 2, HL[1] + .27 - v * .54, HL[2] + .135 - (u - .5) ** 2 * .12], pick(3, 2), pick(2, 1), sh);
    b.sheet((u, v) => [HL[0] - .06 + (u - .5) * hw * 1.9, HL[1] - .27 - v * .32, HL[2] + .12 + Math.sin(u * 19) * .008 * v], pick(6, 1), 1, { ...sh, mat: M.TRIM, w1: (u, v) => v });
    b.loft([R(HR[0], HR[1] + 1.55, HR[2], .004), R(HR[0], HR[1] + 1.56, HR[2], .012), R(HR[0], HR[1] + 1.59, HR[2], .004)], { seg: 4, ...I(O.BANNER, M.METAL) }); stick(b, HR[1] - .9, HR[1] + 1.55, .016, I(O.BANNER, M.WOOD), HR[0], HR[2]); // stiff painted square standard
    b.sheet((u, v) => [HR[0] + .03 + u * .52, HR[1] + 1.52 - v * .52, HR[2] + .01 + Math.sin(u * 3) * .02], pick(4, 1), pick(3, 1), { ...I(O.BANNER, M.BANNER), uv: (u, v) => [u, v], w1: (u) => u });
  }
  if (sol || spa) { // spear and pike: the shaft above the fist is scaled per instance
    b.loft([at(-.98, .011), at(0, .0145), at(1.2, .012)], { seg: pick(5, 3), ...I(O.SPEAR, M.WOOD) }); b.loft([at(1.18, .014), at(1.22, .016), at(1.27, .032, .008), at(1.42, .001, .001)], { seg: pick(6, 4), ...I(O.SPEAR, sol ? M.BRONZE : M.STEEL) });
    if (N && sol) b.loft([at(1.07, .018), at(1.1, .05), at(1.17, .03)], { seg: 7, ...I(O.SPEAR, M.FEATHER) }); torch();
  }
  if (civ) {
    stick(b, HR[1] - .75, HR[1] + .55, .012, I(O.BROOM, M.WOOD), HR[0], HR[2]); b.loft([at(-1.0, .12, .05), at(-.85, .08, .035), at(-.7, .018)], { seg: pick(7, 4), ...I(O.BROOM, M.BUNDLE) }); torch();
    const Bk = (y, r, rz, z) => R(0, y, z, r, rz); b.loft(pick([Bk(.90, .02, .02, -.2), Bk(.93, .15, .09, -.22), Bk(1.1, .21, .14, -.265), Bk(1.3, .2, .135, -.27), Bk(1.46, .13, .09, -.24), Bk(1.52, .02, .02, -.22)], [Bk(.9, .05, .04, -.2), Bk(1.1, .21, .14, -.265), Bk(1.36, .18, .125, -.265), Bk(1.52, .01, .01, -.22)]), { seg: S(9), part: P.TORSO, opt: O.BUNDLE, mat: M.BUNDLE }); // load in a striped cloth, tumpline across the brow
    b.loft(pick([Bk(.92, .03, .03, -.25), Bk(.97, .08, .08, -.26), Bk(1.1, .15, .15, -.28), Bk(1.24, .165, .165, -.285), Bk(1.36, .11, .11, -.28), Bk(1.41, .055, .055, -.28), Bk(1.52, .05, .05, -.28), Bk(1.57, .085, .085, -.28), Bk(1.575, .02, .02, -.28)], [Bk(.92, .04, .04, -.25), Bk(1.18, .165, .165, -.28), Bk(1.41, .055, .055, -.28), Bk(1.56, .08, .08, -.28), Bk(1.57, .01, .01, -.28)]), { seg: S(10), part: P.TORSO, opt: O.GOLDJAR, mat: M.GOLD }); // a great gold aribalo carried on the back
  }
  if (spa) {
    if (!real) b.loft(pick([R(0, hy + .03, -.002, .098, .118), R(0, hy + .036, -.002, .14, .175), R(0, hy + .05, -.002, .1, .12), R(0, hy + .1, -.004, .088, .106), R(0, hy + .14, -.004, .05, .062), R(0, hy + .157, -.004, .001)], [R(0, hy + .036, -.002, .138, .17), R(0, hy + .052, -.002, .098, .118), R(0, hy + .12, -.004, .07, .085), R(0, hy + .157, -.004, .001)]), { seg: S(12), part: P.HEAD, opt: O.STEELHAT, mat: M.STEEL }); // plain broad-brimmed war hat
    if (!real) b.sheet((u, v) => { const a = (u - .5) * 2.3; return [Math.sin(a) * (.07 - v * .02), hy - .045 - v * .09, Math.cos(a) * (.088 - v * .012) + .012]; }, pick(5, 2), pick(2, 1), { part: P.HEAD, mat: M.HAIR }, false); // beard
    b.loft([at(-.16, .012), at(-.13, .024), at(-.11, .012), at(.06, .014), at(.07, .014)], { seg: 5, ...I(O.SWORD, M.METAL) }); b.sheet((u, v) => [HR[0], HR[1] + .07 + v * .86, HR[2] + (u - .5) * .042 * (1 - v * .6)], 1, 1, I(O.SWORD, M.STEEL)); b.sheet((u, v) => [HR[0] + (v - .5) * .02, HR[1] + .065 + (v - .5) * .02, HR[2] + (u - .5) * .2], 1, 1, I(O.SWORD, M.STEEL));
    b.sheet((u, v) => { const a = u * PI * 2, r = (.02 + v * .98) * .29; return [HL[0] - .05 + Math.sin(a) * r, HL[1] + Math.cos(a) * r, HL[2] + .165 - v * v * .09]; }, pick(14, 7), pick(2, 1), { part: P.ITEML, opt: O.RODELA, mat: M.STEEL });
    b.loft([at(-1.1, .012), at(-.3, .02), at(1.9, .012)], { seg: pick(5, 3), ...I(O.LANCE, M.WOOD) }); b.loft([at(1.88, .016), at(1.96, .03, .01), at(2.12, .001)], { seg: 4, ...I(O.LANCE, M.STEEL) }); b.sheet((u, v) => [HR[0] + (u - .5) * .002, HR[1] + 1.84 - v * .16 * (1 - u * .35), HR[2] - u * .42], pick(4, 1), 1, { ...I(O.LANCE, M.TRIM), w1: u => u });
  }
  return b.done(only);
}
/** baked far figure (~200 triangles) with the silhouette of what it carries */
function farPeople(only, cls) {
  const b = new Builder().people(cls, 2, only), I = (opt, mat) => ({ part: P.ITEMR, opt, mat, seg: 3 }), at = (y, r, rz) => R(HR[0], HR[1] + y, HR[2], r, rz);
  for (const [opt, y0, y1, mat, tip] of [[O.SPEAR, -.95, 1.3, M.WOOD, cls === 'soldier' ? M.BRONZE : M.STEEL], [O.LANCE, -1, 2, M.WOOD, M.STEEL], [O.BANNER, -.85, 1.55, M.WOOD, 0], [O.MACE, -.3, .45, M.WOOD, M.BRONZE], [O.AXE, -.45, .6, M.WOOD, M.BRONZE], [O.BROOM, -.9, .5, M.WOOD, 0], [O.TORCH, -.25, .45, M.WOOD, M.FLAME]]) if (only.includes(opt)) { b.loft([at(y0, .016), at(y1, .014)], I(opt, mat)); if (tip) b.loft([at(y1 - .02, .03), at(y1 + .1, .003)], I(opt, tip)); }
  if (only.includes(O.BANNER)) b.sheet((u, v) => [HR[0] + .03 + u * .52, HR[1] + 1.52 - v * .52, HR[2] + .01], 1, 1, { part: P.ITEMR, opt: O.BANNER, mat: M.BANNER, uv: (u, v) => [u, v] }); if (only.includes(O.SHIELD)) b.sheet((u, v) => [HL[0] - .06 + (u - .5) * .5, HL[1] + .27 - v * .8, HL[2] + .08], 1, 1, { part: P.ITEML, opt: O.SHIELD, mat: M.SHIELD, uv: (u, v) => [u, v] });
  if (only.includes(O.RODELA)) b.sheet((u, v) => { const a = u * PI * 2, r = .01 + v * .28; return [HL[0] - .05 + Math.sin(a) * r, HL[1] + Math.cos(a) * r, HL[2] + .1 - v * .06]; }, 6, 1, { part: P.ITEML, opt: O.RODELA, mat: M.STEEL }); if (only.includes(O.CREST)) b.sheet((u, v) => { const a = PI * (.05 + u * .9), r = .115 + v * .09; return [0, 1.633 + Math.sin(a) * r, Math.cos(a) * r]; }, 4, 1, { part: P.HEAD, opt: O.CREST, mat: M.FEATHER });
  if (only.includes(O.FILLET)) fillet(b, 1.603, 2);
  if (only.includes(O.CROWN)) { b.loft([R(0, 1.648, -.004, .094, .111), R(0, 1.682, -.004, .094, .111)], { seg: 5, part: P.HEAD, opt: O.CROWN, mat: M.METAL }); b.sheet((u, v) => [(u - .5) * .045 * (1.1 - v * .5), 1.68 + v * .13, .10 - v * .035], 1, 1, { part: P.HEAD, opt: O.CROWN, mat: M.FEATHER }); } if (only.includes(O.NANACA)) b.sheet((u, v) => [(u - .5) * .18, 1.735 - v * .33, -.05 - Math.sin(v * 2.2) * .08], 1, 2, { part: P.HEAD, opt: O.NANACA, mat: M.MANTLE });
  for (const [o, m, r] of [[O.BUNDLE, M.BUNDLE, .2], [O.GOLDJAR, M.GOLD, .16]]) if (only.includes(o)) b.loft([R(0, .9, -.22, .05, .04), R(0, 1.12, -.27, r, r * .75), R(0, 1.36, -.26, r * .8, r * .7), R(0, 1.52, -.22, .02, .02)], { seg: 5, part: P.TORSO, opt: o, mat: m });
  return b.done(only);
}
/** ~70 triangles, still walks, kneels and raises its arms */
export function personFar(only, cls) {
  if (get('crowd') && cls) return farPeople(only, cls);
  const b = new Builder(), T = (y, rx, rz, m, extra) => R(0, y, 0, rx, rz, Math.min(1, Math.max(0, (.93 - y) / .36)), 0, { v: y, m, ...extra }), hy = 1.575;
  b.loft([T(.5, .225, .175), T(.98, .185, .135), T(1.34, .24, .14), T(1.45, .06, .06)], { seg: 5, part: P.TORSO, opt: O.TUNIC, mat: M.TUNIC, uN: 16 });
  b.loft([T(.06, .255, .22), T(.98, .165, .125), T(1.34, .215, .14), T(1.45, .06, .06)].map(r => ({ ...r, w1: r.w1 * .5, v: lv(r.c[1]) })), { seg: 5, part: P.TORSO, opt: O.LONG, mat: M.TUNIC, uN: 16 });
  for (const s of [1, -1]) {
    b.loft([R(s * .096, .7, 0, .07, .07, 0, 1, { v: 0 }), R(s * .096, .47, 0, .055, .06, .5, 1, { v: 0 }), R(s * .096, 0, .03, .045, .09, 1, 1, { v: 1 })], { seg: 3, part: s > 0 ? P.LEGL : P.LEGR, opt: O.LEGS, mat: M.LEG });
    b.loft([R(s * .2, 1.36, 0, .055, .055, 0, .9), R(s * .215, 1.12, 0, .045, .045, .5, 1), R(s * .23, .77, .01, .03, .04, 1, 1)], { seg: 3, part: s > 0 ? P.ARML : P.ARMR, mat: M.ARM });
  }
  b.loft([R(0, hy - .15, 0, .045, .045, 0, 0, { m: M.SKIN, v: -.15 }), R(0, hy - .06, .01, .072, .082, 0, 0, { m: M.FACE, v: -.06 }), R(0, hy + .03, 0, .08, .096, 0, 0, { m: M.FACE, v: .03 })], { seg: 5, part: P.HEAD, mat: M.FACE, off: PI / 5 });
  b.loft([R(0, hy + .02, -.004, .094, .112), R(0, hy + .1, -.004, .075, .09), R(0, hy + .15, -.004, .001)], { seg: 5, part: P.HEAD, mat: M.HAT, off: PI / 5 });
  b.sheet((u, v) => { const a = PI * (.05 + u * .9), r = .1 + v * .11; return [0, hy + .03 + Math.sin(a) * r, Math.cos(a) * r]; }, 2, 1, { part: P.HEAD, opt: O.CREST, mat: M.FEATHER });
  if (only.includes(O.FILLET)) fillet(b, hy, 2, false);
  b.sheet((u, v) => { const a = (u - .5) * 2, r = .07 + v * .17; return [Math.sin(a) * r, hy + .05 + Math.cos(a) * r, .05]; }, 3, 1, { part: P.HEAD, opt: O.CROWN, mat: M.FEATHER });
  b.sheet((u, v) => [(u - .5) * (.34 + v * .14), 1.42 - v * .82, -.13 - v * .11 - .04 * (1 - 4 * (u - .5) ** 2)], 1, 1, { part: P.MANTLE, opt: O.MANTLE, mat: M.MANTLE, w1: (u, v) => v });
  const item = (opt, mat, f, w1) => b.sheet(f, 1, 1, { part: P.ITEMR, opt, mat, w1 });
  item(O.SPEAR, M.WOOD, (u, v) => [HR[0] + (u - .5) * .03, HR[1] - .98 + v * 2.2, HR[2] + (u - .5) * .03]); item(O.SPEAR, M.BRONZE, (u, v) => [HR[0] + (u - .5) * .06 * (1 - v), HR[1] + 1.2 + v * .22, HR[2] + (u - .5) * .06 * (1 - v)]);
  item(O.LANCE, M.WOOD, (u, v) => [HR[0] + (u - .5) * .035, HR[1] - 1.1 + v * 3.1, HR[2] + (u - .5) * .035]); item(O.LANCE, M.TRIM, (u, v) => [HR[0] + .002 * u, HR[1] + 1.84 - v * .18, HR[2] - u * .42]);
  item(O.MACE, M.WOOD, (u, v) => [HR[0] + (u - .5) * .03, HR[1] - .2 + v * .65, HR[2] + (u - .5) * .03]); b.loft([R(HR[0], HR[1] + .42, HR[2], .03), R(HR[0], HR[1] + .5, HR[2], .065), R(HR[0], HR[1] + .55, HR[2], .005)], { seg: 3, part: P.ITEMR, opt: O.MACE, mat: M.BRONZE });
  item(O.BROOM, M.BUNDLE, (u, v) => [HR[0] + (u - .5) * .2 * (1 - v * .8), HR[1] - 1 + v * 1.5, HR[2]]); item(O.BANNER, M.WOOD, (u, v) => [HR[0] + (u - .5) * .035, HR[1] - .9 + v * 2.45, HR[2]]);
  b.sheet((u, v) => [HR[0] + .02 + u * .52, HR[1] + 1.52 - v * .52, HR[2]], 1, 1, { part: P.ITEMR, opt: O.BANNER, mat: M.BANNER, uv: (u, v) => [u, v] });
  b.sheet((u, v) => [HL[0] - .06 + (u - .5) * .5, HL[1] + .27 - v * .85, HL[2] + .08], 1, 1, { part: P.ITEML, opt: O.SHIELD, mat: M.SHIELD, uv: (u, v) => [u, v * 1.2] });
  b.sheet((u, v) => { const a = u * PI * 2, r = (.02 + v * .98) * .29; return [HL[0] - .05 + Math.sin(a) * r, HL[1] + Math.cos(a) * r, HL[2] + .12 - v * .08]; }, 5, 1, { part: P.ITEML, opt: O.RODELA, mat: M.STEEL });
  b.loft([R(0, .92, -.24, .06), R(0, 1.2, -.27, .19, .14), R(0, 1.52, -.24, .02)], { seg: 4, part: P.TORSO, opt: O.BUNDLE, mat: M.BUNDLE }); b.loft([R(0, .92, -.26, .05), R(0, 1.2, -.28, .165), R(0, 1.56, -.28, .06)], { seg: 4, part: P.TORSO, opt: O.GOLDJAR, mat: M.GOLD });
  return b.done(only);
}
/** 12-triangle card: x is a signed half-width expanded toward the camera in the shader, u/v unused */
export function personTiny() {
  const b = new Builder(), q = (y0, w0, y1, w1, mat, opt = 0, part = P.TORSO, x = 0) => { const id = [[-w0, y0], [w0, y0], [-w1, y1], [w1, y1]].map(([a, y]) => b.vert([a, y, 0], [Math.sign(a), .25, .8], part, opt, mat, 0, x, a, y)); b.i.push(id[0], id[1], id[2], id[1], id[3], id[2]); };
  q(0, .10, .5, .13, M.LEG, O.LEGS); q(0, .25, .5, .22, M.TUNIC, O.LONG); q(.5, .225, .98, .175, M.TUNIC); q(.98, .175, 1.38, .25, M.TUNIC); q(1.38, .2, 1.47, .06, M.TUNIC); q(1.45, .055, 1.6, .088, M.SKIN); q(1.6, .104, 1.74, .05, M.HAT); q(1.665, .098, 1.70, .098, M.METAL, O.CROWN); q(1.70, .022, 1.81, .016, M.FEATHER, O.CROWN);
  q(.6, .0, 2.27, .0, M.WOOD, O.SPEAR, P.ITEMR, -.33); q(.55, .2, 1.3, .2, M.SHIELD, O.SHIELD, P.TORSO, .14);
  return b.done();
}
// ------------------------------------------------------------------ horse with its tack
export function horseGeo(lod) {
  const b = new Builder(), N = lod === 0, sg = N ? 10 : 6;
  // barrel: rings along z, built as a loft on a rotated axis
  const along = (rings, o) => { const k0 = b.p.length / 3; b.loft(rings.map(r => ({ c: [0, r[0], 0], rx: r[1], rz: r[2], w1: r[4] || 0, w2: 0, v: r[0], m: r[5] })), o); for (let i = k0; i < b.p.length / 3; i++) { const j = i * 3, y = b.p[j + 1], z = b.p[j + 2], n1 = b.n[j + 1], n2 = b.n[j + 2]; const r = rings.find(q => Math.abs(q[0] - y) < 1e-6); b.p[j + 1] = r[3] - z; b.p[j + 2] = y; b.n[j + 1] = -n2; b.n[j + 2] = n1; } }; // z along body, height centre r[3]
  const B = N ? [[-.80, .02, .02, 1.28], [-.76, .17, .2, 1.24], [-.55, .27, .29, 1.2], [-.25, .28, .3, 1.15], [.1, .275, .3, 1.15], [.4, .25, .3, 1.18], [.62, .19, .25, 1.24], [.76, .08, .12, 1.3], [.78, .01, .01, 1.3]] : [[-.8, .06, .06, 1.27], [-.55, .27, .29, 1.2], [.1, .28, .3, 1.15], [.5, .23, .29, 1.2], [.78, .04, .05, 1.3]];
  along(B, { seg: sg, part: P.HBODY, mat: M.COAT });
  // neck and head as a swept tube in the yz plane
  const sweep = (pts, o) => { const k0 = b.p.length / 3, S = o.seg; b.loft(pts.map((p, i) => ({ c: [0, i, 0], rx: p[2], rz: p[3], w1: p[4] ?? 1, w2: 0, v: i, m: p[5] })), o); const row = S + 1; for (let j = 0; j < pts.length; j++) { const a = pts[Math.max(0, j - 1)], c = pts[Math.min(pts.length - 1, j + 1)], dy = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dy, dz) || 1, ty = dy / l, tz = dz / l; for (let i = 0; i < row; i++) { const q = (k0 + j * row + i) * 3, zz = b.p[q + 2], ny = b.n[q + 1], nz = b.n[q + 2]; b.p[q + 1] = pts[j][0] - tz * zz; b.p[q + 2] = pts[j][1] + ty * zz; b.n[q + 1] = ty * ny - tz * nz; b.n[q + 2] = tz * ny + ty * nz; } } };
  sweep(N ? [[1.24, .5, .15, .25, 0], [1.42, .66, .125, .21, .5], [1.62, .82, .095, .155, 1], [1.8, .95, .08, .12, 1], [1.88, 1.03, .085, .12, 1], [1.84, 1.14, .085, .115, 1], [1.72, 1.28, .062, .085, 1], [1.6, 1.4, .05, .062, 1], [1.545, 1.455, .035, .04, 1, M.MANE], [1.53, 1.47, .002, .002, 1, M.MANE]] : [[1.24, .5, .15, .25, 0], [1.62, .82, .095, .155, 1], [1.88, 1.03, .085, .12, 1], [1.72, 1.28, .062, .085, 1], [1.54, 1.46, .02, .02, 1, M.MANE]], { seg: N ? 8 : 5, part: P.HNECK, mat: M.COAT });
  b.sheet((u, v) => { const t = u, y = 1.46 + t * .5, z = .5 + t * .5; return [Math.sin(u * 30) * .01 + .012 * v, y + .03 - v * .16, z - .07 + v * .01 - .035 * (1 - v)]; }, N ? 7 : 2, 1, { part: P.HNECK, mat: M.MANE, w1: (u) => .3 + .7 * u });
  for (const s of [1, -1]) b.loft([R(s * .05, 1.93, 1.0, .022, .016, 1), R(s * .055, 2.04, 1.0, .001, .001, 1)], { seg: 3, part: P.HNECK, mat: M.COAT });
  const leg = (x, z, part, back) => { const L = (y, r, rz, dz, w1, m) => R(x, y, z + dz, r, rz, w1, 1, { m, v: y }); b.loft((N ? [L(1.2, .09, .16, 0, 0), L(.98, .08, .12, 0, 0), L(.78, .058, .075, back ? -.03 : 0, .1), L(.62, .047, .055, back ? -.05 : 0, .5), L(.5, .04, .045, back ? -.05 : 0, .95), L(.22, .034, .038, back ? -.04 : 0, 1, M.MANE), L(.1, .045, .052, back ? -.03 : .01, 1, M.MANE), L(.07, .05, .06, back ? -.01 : .02, 1, M.MANE), L(0, .062, .075, back ? 0 : .03, 1, M.MANE)] : [L(1.15, .085, .14, 0, 0), L(.62, .05, .06, back ? -.04 : 0, .5), L(.12, .04, .045, back ? -.03 : 0, 1, M.MANE), L(0, .06, .07, .02, 1, M.MANE)]), { seg: N ? 7 : 4, part, mat: M.COAT }); };
  leg(.15, .5, P.HFL, 0); leg(-.15, .5, P.HFR, 0); leg(.16, -.58, P.HBL, 1); leg(-.16, -.58, P.HBR, 1);
  b.sheet((u, v) => [(u - .5) * (.05 + .1 * Math.sin(v * 2.8)), 1.34 - v * .78, -.78 - Math.sin(v * 2.4) * .14], N ? 2 : 1, N ? 5 : 2, { part: P.HTAIL, mat: M.MANE, w1: (u, v) => v });
  // caparison cloth and high-backed war saddle
  b.sheet((u, v) => { const a = (u - .5) * 3.5; return [Math.sin(a) * .302, 1.16 + Math.cos(a) * .325, -.34 + v * .62]; }, N ? 8 : 4, 1, { part: P.HBODY, mat: M.TRIM }, false);
  b.loft([R(0, 1.44, -.02, .17, .25), R(0, 1.5, -.02, .15, .24), R(0, 1.52, -.02, .01, .01)], { seg: N ? 8 : 5, part: P.HBODY, mat: M.FOOT });
  for (const [z, h] of [[.2, .15], [-.26, .2]]) b.sheet((u, v) => { const a = (u - .5) * 2; return [Math.sin(a) * .17, 1.44 + v * h * Math.cos(a * .8), z]; }, N ? 4 : 2, 1, { part: P.HBODY, mat: M.FOOT });
  return b.done();
}
// ------------------------------------------------------------------ white cotton field tent
export function tentGeo(lod) {
  const b = new Builder(), N = lod === 0, W = 1.55, L = 2.1, H = 2.15, nu = N ? 8 : 3, nv = N ? 5 : 1, ridge = z => H - .16 * Math.max(0, Math.cos(z / L * PI / 2)) ** 1.5; // ridge sags between its two poles
  for (const s of [1, -1]) b.sheet((u, v) => { const z = (s > 0 ? u - .5 : .5 - u) * 2 * L * (1 + .05 * v), t = v, x = W * (t * .82 + .18 * t * t + .0) * (1 + .05 * Math.cos(z * 3.1) * t), y = ridge(z) * (1 - t) - .25 * Math.sin(t * PI) + (t > .99 ? -.35 : 0); return [s * x, y, -z]; }, nu, N ? 6 : 2, { part: P.STATIC, mat: M.TENT, uv: (u, v) => [u, v] });
  const end = (z, dir) => { for (const s of [1, -1]) b.sheet((u, v) => { const h = ridge(L) * (1 - v), half = W * (v * .82 + .18 * v * v), gap = dir > 0 ? .05 + .42 * v : 0, x = gap + (half - gap) * u; return [s * dir * x, h - .25 * Math.sin(v * PI) * u + (v > .99 ? -.35 : 0), z + dir * (.05 + .22 * (1 - u) * v * (dir > 0 ? 1 : 0))]; }, N ? 3 : 1, nv, { part: P.STATIC, mat: M.TENT, uv: (u, v) => [u * .3, v], }); };
  end(L, 1); end(-L, -1);
  b.sheet((u, v) => [(u - .5) * 1.0 * (.1 + v * .9), ridge(L) * (1 - v) - .05 * v, L - .12], 1, N ? 2 : 1, { part: P.STATIC, mat: M.TENTIN, uv: (u, v) => [u, v] }, false); // dark (or lamplit) doorway
  for (const z of [L, -L]) stick(b, H - .1, H + .38, .03, { part: P.STATIC, mat: M.WOOD, seg: N ? 4 : 3 }, 0, z); 
  if (N) for (const s of [1, -1]) b.sheet((u, v) => [(u - .5) * .3 * (1 - v), H + .33 - u * .0 - v * .26, s * L + .01 * v], 1, 1, { part: P.STATIC, mat: M.TRIM, w1: (u, v) => v });
  return b.done();
}
/** ground shadow streak: unit quad, x -1..1, z 0..1 */
export function shadowQuad() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0, 1, 1, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.userData.shared = true; return g; }
/** billboard quad, corners in xy -1..1 */
export function spriteQuad() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.userData.shared = true; return g; }
