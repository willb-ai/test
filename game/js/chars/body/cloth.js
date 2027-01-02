// Everything a person wears is one draw call: garments are separate skinned meshes on disk, refitted to the wearer's body, then merged. One material covers linen to gold:
// the surface comes from a layer of `fabric` (texture array: tone, normal xy, roughness), the design from a layer of `pattern` (drawn on canvas in patterns.js), the colour from the outfit entry.
import * as THREE from 'three';
import { patchToon } from '../../render/materials.js';
import { packTexture } from '../../render/texpack.js';
import { get, once, loadImage } from './load.js';
import { shapeOf, follow, human } from './shape.js';
import { patternLayer, patternTex } from './patterns.js';
import { NOISE } from './glsl.js';
// order = column order of fabrics.webp, tools/blender/fabrics.py. [tiles per metre, normal strength, roughness, metal 0..1, tone contrast, sheen, crease amount, spec]
export const FABRIC = {
  linen: [4, .8, .88, 0, .5, .35, .6, .035], wool: [3, 1.1, .95, 0, .6, .9, .5, .02], cumbi: [6, .9, .82, 0, .45, .8, .35, .04], velvet: [5, .5, .9, 0, .35, 1.6, .4, .02], leather: [2.2, 1.0, .52, 0, .7, .1, .5, .05], suede: [3, .7, .9, 0, .5, .7, .5, .02],
  mail: [9, 1.5, .34, 1, .9, 0, 0, .5], steel: [1.6, .7, .36, 1, .5, 0, 0, .5], gold: [3.2, .9, .30, 1, .25, 0, 0, .5], quilt: [5, 1.3, .92, 0, .5, .5, .4, .02], plait: [12, 1.3, .9, 0, .7, .4, 0, .03], feather: [6, .8, .5, 0, .8, .8, 0, .05], fur: [6, 1.2, .95, 0, .9, 1.2, 0, .03], fringe: [14, 1.4, .85, 0, .8, .6, 0, .04],
  skin: [1, 0, .55, 0, 0, .2, 0, .03], hair: [7, .6, .7, 0, .35, .5, 0, .005], gem: [1, 0, .08, 0, 0, 0, 0, .09], eye: [1, 0, .15, 0, 0, 0, 0, .05], crease: [1, 1, .9, 0, 0, 0, 0, 0],
};
export const FAB = Object.fromEntries(Object.keys(FABRIC).map((k, i) => [k, i])); const NF = Object.keys(FABRIC).length, SHEETS = 15, BLANK = 15;
const SRC = { crease: 14, hair: 12, skin: BLANK, gem: BLANK, eye: BLANK }; // fabrics that reuse another tile; sheet column 14 is the crease relief
/** fabrics_a.webp (tone, nx, ny) + fabrics_b.webp (roughness) : vertical strips of 512 px tiles -> texture array */
export const loadFabrics = () => once('fabrics', async () => {
  const [A, Bi] = await Promise.all([loadImage('fabrics_a.webp'), loadImage('fabrics_b.webp')]), S = A.width, px = (im) => { const c = document.createElement('canvas'); c.width = S; c.height = S * SHEETS; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S * SHEETS); return g.getImageData(0, 0, S, S * SHEETS).data; }, a = px(A), b = px(Bi), d = new Uint8Array(S * S * 4 * (SHEETS + 1));
  for (let i = 0; i < S * S * SHEETS; i++) { d[i * 4] = a[i * 4]; d[i * 4 + 1] = a[i * 4 + 1]; d[i * 4 + 2] = a[i * 4 + 2]; d[i * 4 + 3] = b[i * 4]; } d.fill(128, S * S * 4 * SHEETS);
  const t = new THREE.DataArrayTexture(d, S, S, SHEETS + 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; packTexture(t); return t;
});
const keys = Object.keys(FABRIC), U = v => ({ value: v }), LA = keys.map(k => new THREE.Vector4(...FABRIC[k].slice(0, 4))), LB = keys.map(k => new THREE.Vector4(...FABRIC[k].slice(4))), LC = keys.map((k, i) => SRC[k] ?? i);
const PARS = NOISE + `
precision highp sampler2DArray; uniform sampler2DArray uFab, uPat; uniform vec4 uLA[${NF}], uLB[${NF}]; uniform float uLC[${NF}]; uniform vec3 uFlash; uniform vec3 uDirtC; varying vec4 vMat; varying vec2 vFu, vPu; varying vec3 vHP; varying float vBend; float cMetal, cAO, cSpec, cSheen;
`;
const COLOR = `
{
  int L = int(vMat.x * 255. + .5); vec4 la = uLA[L], lb = uLB[L]; cMetal = la.w; cAO = vMat.z; cSheen = lb.y; cSpec = lb.w; float dz = length(vViewPosition);
  vec4 t = texture(uFab, vec3(vFu * la.x, uLC[L])); float pt = vMat.y * 255. - 1.;
  if (pt > -.5) { vec4 p = texture(uPat, vec3(vPu, floor(pt + .5))); diffuseColor.rgb *= p.rgb; float g = smoothstep(.75, .25, p.a); cMetal = max(cMetal, g); } // pattern alpha below .5 = metal thread
  float tone = mix(.5, t.r, 1. - smoothstep(6., 22., dz)); diffuseColor.rgb *= 1. + (tone - .5) * 2. * lb.x;
  float n1 = pN(vHP * 7.), n2 = pN(vHP * 38.), n3 = pN(vec3(vFu * vec2(420., 5.), 2.)), n4 = pN(vec3(vFu * vec2(4., 380.), 5.)); diffuseColor.rgb *= .92 + .16 * n1;
  if (cMetal < .5) { // plant and insect dyes on hand-spun yarn: never a pure primary, every thread took the dye a little differently, and the sun has been at it
    float lu = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), sa = 1. - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 1e-3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lu) * vec3(1.06, .99, .90), (.10 + .24 * sa * sa) + .10 * (n1 - .5));
    diffuseColor.rgb *= mix(vec3(1.), vec3(.80, .74, .70), sa * .55) * (1. + ((n3 * .35 + n4 * .65) - .5) * .26 * (1. - smoothstep(3., 11., dz)) * (1. - step(float(L_LEA), float(L)) * step(float(L), float(L_SUE)))); } tRough = clamp(la.z + (t.a - .5) * .55 + (n2 - .5) * .12, .08, 1.); tDetK = 0.; tSkinW = 0.;
  float wear = vMat.w * 2. - 1.; // + ridge, - crevice
  if (cMetal < .5) { float ed = smoothstep(.15, .8, wear + (n2 - .5) * .7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + .012, ed * .40); }
  else { float rust = .7 * smoothstep(.56, .86, n1 * .30 + n2 * .70 - wear * .34) * uDirtC.z * step(L_STEEL_A, float(L)) * step(float(L), L_STEEL_B); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.115, .050, .022), rust * .75); cMetal *= 1. - rust * .8; tRough = mix(tRough, .85, rust); tRough *= 1. - .30 * smoothstep(.1, .8, wear); diffuseColor.rgb *= .62 + .38 * smoothstep(-.6, .1, wear); }
  // road dust climbs from the hem and sits in the folds
  float hem = smoothstep(.75, .02, vHP.y) * uDirtC.y, du = uDirtC.x * (.16 + .84 * smoothstep(.30, .95, hem * .85 + n2 * .28 + .10 * n1)) * (.8 + .4 * n2); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.20, .145, .095), diffuseColor.rgb * 1.5 + .03, .35), du * .55 * (1. - .6 * cMetal)); tRough = mix(tRough, .95, du * .7);
}
`.replace('L_LEA', FAB.leather + '.').replace('L_SUE', FAB.suede + '.').replace('L_STEEL_A', FAB.mail + '.').replace('L_STEEL_B', FAB.steel + '.');
const NORMAL = `
{ // cotangent frame from the cloth's own metres, so weave never stretches with the texture atlas
  int L = int(vMat.x * 255. + .5); vec4 la = uLA[L]; float cr = uLB[L].z, dz = length(vViewPosition); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vFu), s1 = dFdy(vFu); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dt = max(dot(T, T), dot(B, B)), sc = dt == 0. ? 0. : inversesqrt(dt); cGN = normal;
  float ff = 1. - smoothstep(4., 16., dz); vec2 m = (texture(uFab, vec3(vFu * la.x, uLC[L])).gb * 2. - 1.) * la.y * ff; 
  if (cr > 0.) m += (texture(uFab, vec3(vFu * 1.15 + .3, 14.)).gb * 2. - 1.) * cr * 1.2 * (1. - smoothstep(10., 40., dz)) ;
  if (cr > 0. && vBend > .02) { // cloth that is being bent gathers across the limb: ridges round the elbow, the knee, the waist
    vec2 q = vec2(vFu.y * 1.9 + .2 * vFu.x, vFu.x * .62 + .1); m += (texture(uFab, vec3(q, 14.)).bg * 2. - 1.) * vec2(.5, 1.) * vBend * 2.4 * min(1., cr * 1.8) * (1. - smoothstep(8., 30., dz)); }
  normal = normalize(normal + (T * m.x + B * m.y) * sc * 1.1); }
`;
const LIGHT = `
{
  float ao = mix(.18, 1., cAO); vec3 sun = tSunC * tShadow; float vis = mix(.55, 1., cAO); vec3 T2 = tAlb / max(max(tAlb.r, max(tAlb.g, tAlb.b)), .02);
  // dielectric: wrapped a little like thick wool, colour bleeds into its own folds
  vec3 wrap = vec3(clamp((tNL0 + .10) / 1.10, 0., 1.)); vec3 col = tAlb * (sun * wrap * vis + tAmb * ao * mix(T2, vec3(1.), .35 + .65 * ao) * 1.08 + tPt * vis);
  float sh = pow(tFres, 2.6) * cSheen; col += sqrt(max(tAlb, 0.)) * sh * (tAmb * .42 * ao + sun * clamp(.35 + .65 * tNL0, 0., 1.) * .30 * vis + tPt * .22);
  float F = (cSpec + (1. - cSpec) * toonF5(tNV) * (1. - .9 * tRough)) * min(1., cSpec * 50.); /* far hair (spec .005) must not mirror a blue sky */ vec3 sp = sun * min(toonGGX(tN, tV, tSunL, tA), 16.) * (cSpec + .4 * toonF5(clamp(dot(tV, normalize(tSunL + tV)), 0., 1.))) + tPtSpec * cSpec; sp += toonSky(tRw, tRough) * F * tHo * ao * mix(.5, 1., tShadow) * (1. - .6 * tRough); col += sp * vis;
  // metal
  if (cMetal > .01) { vec3 F0 = tAlb, Fm = F0 + (1. - F0) * toonF5(tNV) * (1. - .7 * tRough); vec3 env = toonSky(tRw, tRough); float hz = smoothstep(-.35, .25, tRw.y); env = mix(tAmb * 1.25, env, mix(.35, .9, hz)) * mix(.5, 1., tShadow) * tHo * ao; // dark ground in the lower half gives plate its shape
    vec3 m = Fm * (env * 1.25 + sun * (min(toonGGX(tN, tV, tSunL, max(tA, .03)), 40.) + .5 * toonGGX(tN, tV, tSunL, .5)) * vis + tPtSpec * 1.1 + tPt * .35) + F0 * F0 * (tAmb * .35 + sun * clamp(tNL0, 0., 1.) * .35) * ao; col = mix(col, m, clamp(cMetal, 0., 1.)); sp = m; }
  tOut = col + uFlash; tSunPart = clamp(dot(tAlb * sun * wrap + sp * .5, vec3(.33)) / max(dot(tOut, vec3(.33)), 1e-4), 0., 1.);
}
`;
export function clothMaterial(o = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'vec3 cGN;\nvoid main() {').replace('#include <normal_fragment_maps>', NORMAL); }; m.customProgramCacheKey = () => 'clothN1';
  const u = m.userData.u = { uFab: U(get('fabrics')), uPat: { get value() { return patternTex(); } }, uLA: U(LA), uLB: U(LB), uLC: U(LC), uBend: U(new Float32Array(80)), uFlash: U(new THREE.Color(0, 0, 0)), uDirtC: U(new THREE.Vector3(o.dust ?? .35, 1, o.rust ?? .5)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .5, sheen: 0, rim: .3, vertexPars: 'attribute vec4 aMat; attribute vec2 aFu, aPu; varying vec4 vMat; varying vec2 vFu, vPu; varying vec3 vHP; varying float vBend; uniform float uBend[80];', vertexCode: 'vMat = aMat; vFu = aFu; vPu = aPu; vHP = position; vBend = 0.;\n#ifdef USE_SKINNING\nvBend = dot(skinWeight, vec4(uBend[int(skinIndex.x)], uBend[int(skinIndex.y)], uBend[int(skinIndex.z)], uBend[int(skinIndex.w)]));\n#endif\n', fragPars: PARS, colorCode: COLOR, lightCode: LIGHT, uniforms: u, key: 'cloth8h' });
}
// ------------------------------------------------------------------ garments
const refs = new Map(), refD = ref => { if (!ref) return null; const k = JSON.stringify(ref); let d = refs.get(k); if (!d) refs.set(k, d = shapeOf(ref).D); return d; };
/** base vertices this garment hides */
export function hideOf(A) { if (!A.a.hide) return null; if (!A.hide) { A.hide = new Uint8Array(human().n); for (let i = 0; i < A.hide.length; i++) A.hide[i] = A.a.hide[i >> 3] >> (i & 7) & 1; } return A.hide; }
/** how close a base vertex is to the edge of something worn over it: 1 under the edge .. 0 a few centimetres away. Collars, cuffs, hems and cloaks sit in their own shade because of this */
export function nearEdge(h, steps = 4) { const B = human(), q = B.a.quads; let w = Float32Array.from(h); for (let k = 0; k < steps; k++) { const s = new Float32Array(B.n), c = new Uint8Array(B.n); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[i % 4 === 3 ? i - 3 : i + 1]; s[a] += w[b]; s[b] += w[a]; c[a]++; c[b]++; } const o = w.slice(); for (let i = 0; i < B.n; i++) if (c[i]) o[i] = Math.max(h[i], .45 * w[i] + .55 * s[i] / c[i]); w = o; } return w; }
/** a loose sleeve or tunic is pressed to the body where a tighter garment over it ends, so it never breaks through at the armhole or the hem */
function tuck(F, V, id, bw, i, m) { let x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2], a = 0, b = 0, c = 0; for (let j = 0; j < 3; j++) { const q = id[i * 3 + j] * 3, w = bw[i * 3 + j]; a += V[q] * w; b += V[q + 1] * w; c += V[q + 2] * w; } const dx = x - a, dy = y - b, dz = z - c, l = Math.hypot(dx, dy, dz); if (l < .009) return; const k = Math.max(.009 / l, 1 - .85 * m); F[i * 3] = a + dx * k; F[i * 3 + 1] = b + dy * k; F[i * 3 + 2] = c + dz * k; }
/** tunic g under coat o: between armpit and coat hem the tunic is out of sight, but its loose side panels follow the arms and would swing out through the coat. That part is left out; yoke, sleeves and hem stay */
function under(g, o) {
  let hem = 9; for (let i = 0; i < o.n; i++) hem = Math.min(hem, o.P[i * 3 + 1]); hem += .05; const P = g.P, hid = new Uint8Array(g.n), ix = [];
  for (let i = 0; i < g.n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y > 1.25 || y < hem) continue; for (let j = 0; j < o.n; j++) if ((x - o.P[j * 3]) ** 2 + (y - o.P[j * 3 + 1]) ** 2 + (z - o.P[j * 3 + 2]) ** 2 < .017) { hid[i] = 1; break; } }
  for (let i = 0; i < g.ix.length; i += 3) if (!(hid[g.ix[i]] || hid[g.ix[i + 1]] || hid[g.ix[i + 2]])) ix.push(g.ix[i], g.ix[i + 1], g.ix[i + 2]); g.ix = ix;
}
/** what hangs from the skirt bones below the knee goes over to their lower halves (skeleton.js) */
function kneeSkirt(pos, wi, ww, v, n) {
  const H = human().H.bones, f = H.indexOf('skirtF'), b = H.indexOf('skirtB'), N = H.length; for (let i = v; i < v + n; i++) { const s = THREE.MathUtils.smoothstep(-pos[i * 3 + 1], -.64, -.36); if (s <= 0) continue;
    for (let j = 0; j < 4; j++) { const q = wi[i * 4 + j], w = ww[i * 4 + j]; if (!w || (q !== f && q !== b)) continue; const m = Math.round(w * s), to = N + (q === b ? 1 : 0); let e = -1; for (let l = 0; l < 4; l++) if (!ww[i * 4 + l]) { e = l; break; } if (e < 0 || m >= w) wi[i * 4 + j] = s > .5 ? to : q; else if (m) { wi[i * 4 + e] = to; ww[i * 4 + e] = m; ww[i * 4 + j] = w - m; } } } }
/** mantles were draped over arms held out; the people stand with their arms down, so the spare width falls in against the back instead of standing out like a shelf */
function drop(P, n) { const S = THREE.MathUtils.smoothstep; for (let i = 0; i < n; i++) { const x = P[i * 3], ax = Math.abs(x), y = P[i * 3 + 1], z = P[i * 3 + 2]; if (ax < .18) continue; const back = S(-z, -.01, .07), k = 1 - .26 * S(1.44 - y, 0, .14) - .34 * back * S(1.30 - y, 0, .22); P[i * 3 + 2] -= .022 * back * S(ax, .18, .3); P[i * 3] = Math.sign(x) * (.18 + (ax - .18) * k); } }
const col = new THREE.Color();
/** pieces: [{asset, opts}] sorted inner to outer. opts: {<slot>: '#colour' | {c, fabric, pattern, uv}, c: default} -> one BufferGeometry */
export function clothGeo(S, pieces, lod, extra = []) {
  const parts = []; let nV = 0, nI = 0;
  pieces.forEach((p, pi) => {
    const A = p.asset, a = A.a, q = 'g' + Math.min(lod, A.lods - 1) + '_', n = a[q + 'pos'].length / 3, D = S.D, R = refD(A.ref), P = new Float32Array(n * 3), id = a[q + 'id'], bw = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { P[i] = a[q + 'pos'][i] * A.posScale; bw[i] = a[q + 'bw'][i] / 255; }
    let F = follow(P, id, bw, D); if (R) F = follow(F, id, bw, R, -1);
    // inner layers lose what an outer layer covers
    let ix = a[q + 'ix']; const over = pieces.slice(pi + 1).filter(o => o.asset.layer > A.layer && o.asset.a.hide).map(o => hideOf(o.asset)); if (over.length && !A.keep) { const c = new Uint8Array(n); for (let i = 0; i < n; i++) c[i] = over.some(h => h[id[i * 3]] && h[id[i * 3 + 1]] && h[id[i * 3 + 2]]) ? 1 : 0; const o = []; for (let i = 0; i < ix.length; i += 3) if (!(c[ix[i]] && c[ix[i + 1]] && c[ix[i + 2]])) o.push(ix[i], ix[i + 1], ix[i + 2]); ix = o; }
    let sh = null; if (lod < 2) { const ov = pieces.slice(pi + 1).filter(o => o.asset.layer > A.layer && o.asset.a.hide); if (ov.length) { const e = ov.map(o => o.near ||= nearEdge(hideOf(o.asset), 3)); sh = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (const w of e) for (let j = 0; j < 3; j++) m = Math.max(m, w[id[i * 3 + j]]); sh[i] = 1 - .55 * m; if (m > .05) tuck(F, S.V, id, bw, i, m); } } }
    if (/^yacolla/.test(p.name)) drop(F, n);
    parts.push({ name: p.name, n, sh, P: F, N: a[q + 'nrm'], ix, a, q, A, o: p.opts || {} }); nV += n; nI += ix.length;
  });
  for (const o of parts) if (/^quilted/.test(o.name)) for (const g of parts) if (/^unku/.test(g.name)) { nI -= g.ix.length; under(g, o); nI += g.ix.length; }
  for (const e of extra) { nV += e.n; nI += e.ix.length; }
  const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), fu = new Float32Array(nV * 2), pu = new Float32Array(nV * 2), mt = new Uint8Array(nV * 4), co = new Float32Array(nV * 3), wi = new Uint8Array(nV * 4), ww = new Uint8Array(nV * 4), idx = new (nV > 65535 ? Uint32Array : Uint16Array)(nI); let v = 0, t = 0;
  for (const g of parts) {
    const { a, q, A, o, n } = g, sl = a[q + 'sl'], slots = A.slots.map(s => { const e = o[s.name] ?? (s.main ? o.c : null), d = typeof e === 'string' ? { c: e } : e || {}; col.set(d.c || s.color || '#888888'); const pt = d.pattern === undefined ? s.pattern : d.pattern; if (pt && !d.c && !s.color) col.set('#ffffff'); else if (pt && !d.tint) col.set('#ffffff'); return { r: col.r, g: col.g, b: col.b, f: FAB[d.fabric || s.fabric] ?? 0, p: pt ? patternLayer(pt) + 1 : 0, s: d.uv || 1 }; });
    pos.set(g.P, v * 3); for (let i = 0; i < n; i++) { const s = slots[sl[i]] || slots[0], j = v + i; for (let k = 0; k < 3; k++) nor[j * 3 + k] = g.N[i * 3 + k] / 127; fu[j * 2] = a[q + 'uv'][i * 2] / 4096 * s.s; fu[j * 2 + 1] = a[q + 'uv'][i * 2 + 1] / 4096 * s.s; if (a[q + 'pu']) { pu[j * 2] = a[q + 'pu'][i * 2] / 65535; pu[j * 2 + 1] = a[q + 'pu'][i * 2 + 1] / 65535; } mt[j * 4] = s.f; mt[j * 4 + 1] = s.p; mt[j * 4 + 2] = a[q + 'ao'][i] * (g.sh ? g.sh[i] : 1); mt[j * 4 + 3] = a[q + 'we'] ? a[q + 'we'][i] : 128; co[j * 3] = s.r; co[j * 3 + 1] = s.g; co[j * 3 + 2] = s.b; }
    wi.set(a[q + 'wi'], v * 4); ww.set(a[q + 'ww'], v * 4); kneeSkirt(pos, wi, ww, v, n); for (let i = 0; i < g.ix.length; i++) idx[t++] = g.ix[i] + v; v += n;
  }
  for (const e of extra) { pos.set(e.P, v * 3); nor.set(e.N, v * 3); co.set(e.C, v * 3); wi.set(e.wi, v * 4); ww.set(e.ww, v * 4); for (let i = 0; i < e.n; i++) { const j = v + i; mt[j * 4] = FAB[e.fabric]; mt[j * 4 + 2] = e.ao?.[i] ?? 255; mt[j * 4 + 3] = 128; if (e.U) { fu[j * 2] = e.U[i * 2]; fu[j * 2 + 1] = e.U[i * 2 + 1]; } } for (let i = 0; i < e.ix.length; i++) idx[t++] = e.ix[i] + v; v += e.n; }
  const g = new THREE.BufferGeometry(), set = (n, a, k, q) => g.setAttribute(n, new THREE.BufferAttribute(a, k, q)); set('position', pos, 3); set('normal', nor, 3); set('aFu', fu, 2); set('aPu', pu, 2); set('aMat', mt, 4, true); set('color', co, 3); set('skinIndex', wi, 4); set('skinWeight', ww, 4, true); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
