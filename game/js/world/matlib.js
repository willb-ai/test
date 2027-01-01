// Scanned material library: 48 CC0 photo-scanned surfaces behind one call, lit by render/materials.js. Owner: matlib.
//
//   await preloadMaterials(['adobe','ashlar'], f => bar(f))   ids omitted = everything. Never required: M() works at once (flat mean colour) and sharpens when the scan arrives.
//   mesh.material = M('adobe', { tint:'#d8a06a', scale:1, wet:0, moss:0, snow:0, paint:{color:'#b5301f', amount:.7} })     -> shared, cached material
//
// M(id, o):
//   tint     multiplies the scan. With norm:1 the scan is first divided by its own mean, so tint (or vertex colour) IS the resulting colour and the scan only brings the detail.
//   norm     0..1 (default: 1 if vertexColors, else 0)      vertexColors  multiply by the color attribute      scale  size of the pattern (2 = twice as big)
//   triplanar true (default) = object-space metres, needs no uvs, sticks to moving and instanced things. false = uses uv, where uvTile:[u,v] says how many metres one uv unit is (default 1,1)
//   flow     'x' | 'z': rotate the pattern 90 degrees on walls (planks upright, thatch along another axis)
//   antitile default: on for everything but coursed masonry, planks and tiles     bump normal strength (1)     rough offset added to scanned roughness     relief 0..1 parallax depth, uv mode only
//   wet      0..1 standing wet, pools in the low parts     moss 0..1 and snow 0..1 settle on tops and in joints      dust 0..1 pale dust on ledges
//   paint    '#colour' | {color, amount 0..1 (.75), band:[y0,y1]}   flaking mineral pigment over the surface (Tambo Colorado bands)
//   metal 'gold'|'steel'|'bronze', double, translucent, wind, transparent, opacity, emissive, emissiveIntensity, detail, surf, weather, rim, hooks (as in mat()), unique
//
// terrainLayers(ids) -> { c, n, mean, rough, index, ready }     DataArrayTexture pair (512 px) for heightfield shaders. c = sRGB albedo + height in alpha, n = normal xy, height, roughness
// MATGLSL.tile / .blend                                          stochastic tiling and height blending snippets for hand-written shaders
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { patchToon } from '../render/materials.js';
import { packTexture, freeImage } from '../render/texpack.js';
import { MANIFEST } from './matlib_manifest.js';
export { MANIFEST };
export const MATERIAL_IDS = Object.keys(MANIFEST);
const ROOT = new URL('../../assets/tex/mat/', import.meta.url);
const ALIAS = { stone: 'granite', rock: 'granite', basalt: 'volcanic', whitewash: 'plaster', mud: 'adobe', straw: 'thatch', deck: 'planks', hull: 'planks_tarred', cloth: 'linen', road: 'flagstone', gravel: 'scree', grass: 'grass_alpine', tile: 'roof_tile', bark: 'bark_rough' };
const idOf = id => MANIFEST[id] ? id : MANIFEST[ALIAS[id]] ? ALIAS[id] : (console.warn('matlib: unknown material', id), 'granite');
// micro surface family of render/materials.js laid over the scan for extreme close-ups
const SURF = { adobe: 'sand', adobe_eroded: 'sand', plaster: 'sand', plaster_flaking: 'sand', clay_cracked: 'sand', sand: 'sand', sand_fine: 'sand', sand_wet: 'sand', wood: 'wood', planks: 'wood', planks_tarred: 'wood', thatch: 'wood', bark_palm: 'wood', bark_rough: 'wood', bark_papery: 'wood', rope: 'cloth', linen: 'cloth', wool: 'cloth', leather: 'hide', gold: 'hammered', silver: 'steel', steel: 'steel', bronze: 'hammered' };

// ---------------------------------------------------------------- loading
const PACK_N = true; // the scanned normals go into BC7 too
const blank = c => { const p = document.createElement('canvas'); p.width = p.height = 1; const x = p.getContext('2d'); x.fillStyle = `rgb(${c})`; x.fillRect(0, 0, 1, 1); return p; };
const maps = new Map(), px = (r, g, b) => { const d = new Uint8Array([r, g, b, 255]); return { data: d, width: 1, height: 1 }; }, s8 = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
async function bitmap(file) { const r = await fetch(new URL(file, ROOT)); if (!r.ok) throw new Error('matlib: ' + file + ' ' + r.status); return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
function slot(id) {
  let s = maps.get(id); if (s) return s; const m = MANIFEST[id];
  const mk = (srgb, c) => { const t = new THREE.Texture(); t.image = blank(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = [2, 4, 8][G.quality ?? 1] || 4; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.userData.shared = true; return t; };
  maps.set(id, s = { id, c: mk(true, m.c.map(v => s8(Math.min(1, v)))), n: mk(false, [128, 128, 128]), p: null, done: false }); s.c.name = id; return s;
}
const scan = id => Promise.all([bitmap(id + '_c.webp'), bitmap(id + '_n.jpg')]); let busy = 0; const idle = [];
function load(id) {
  const s = slot(id); return s.p ||= (busy++, scan(id)).then(([c, n]) => { for (const [t, im] of [[s.c, c], [s.n, n]]) { t.dispose(); t.image = im; t.needsUpdate = true; } packTexture(s.c); if (!PACK_N || !packTexture(s.n)) freeImage(s.n); s.done = true; return s; }).catch(e => { console.warn(String(e)); s.p = null; return s; }).finally(() => { if (!--busy) while (idle.length) idle.pop()(); });
}
/** resolves when nothing is on its way any more */
export const materialsIdle = () => busy ? new Promise(r => idle.push(r)) : Promise.resolve();
/** every material asked for so far (tools/ship.mjs writes the per-level lists from it) */
export const wantedMaterials = () => [...maps.keys()];
/** drop the scans a level does not need; whoever asks again gets them back from the browser cache */
export function keepMaterials(ids) { const k = new Set(ids.map(idOf)); for (const [id, s] of maps) if (s.done && !k.has(id)) { for (const t of [s.c, s.n]) { t.dispose(); t.image = blank(t === s.c ? MANIFEST[id].c.map(v => s8(Math.min(1, v))) : [128, 128, 128]); t.needsUpdate = true; } s.done = false; s.p = null; } }
/** fetch and decode scans. ids: array of ids, or nothing for all of them. onProgress(0..1) */
export async function preloadMaterials(ids, onProgress) { if (typeof ids === 'function') [ids, onProgress] = [onProgress, ids]; ids = Array.isArray(ids) ? ids : MATERIAL_IDS; const L = [...new Set(ids.map(idOf))]; let n = 0; onProgress?.(0); await Promise.all(L.map(i => load(i).then(() => onProgress?.(++n / L.length)))); return L; }
/** raw textures of one material, for people who know what they are doing: {c (sRGB albedo), n (normal xy, height), done} */
export function materialMaps(id) { id = idOf(id); load(id); return slot(id); }

// ---------------------------------------------------------------- GLSL
export const MATGLSL = {
  // two taps of the texture shifted by random offsets that change with slow noise: no lattice, no blur, no seams (after Inigo Quilez)
  tile: `
vec4 tmHash4(float i){ return fract(sin(vec4(i, i + 1., i + 17.3, i + 18.3)) * vec4(437.585, 281.371, 719.13, 173.51)); }
// out: two uv offsets and the blend between them. n = slow noise 0..1
void tmPick(float n, out vec2 a, out vec2 b, out float f){ float k = n * 9., i = floor(k); f = k - i; a = tmHash4(i).xy; b = tmHash4(i + 1.).xy; }
`,
  // tmOver(base height, layer height, layer weight, softness) -> how much of the layer shows: high parts of the layer win first, low parts of the base fill first
  blend: `
float tmOver(float hb, float hl, float w, float s){ float a = hb + (1. - w), b = hl + w, m = max(a, b) - s; a = max(a - m, 0.); b = max(b - m, 0.); return w <= .001 ? 0. : w >= .999 ? 1. : b / max(a + b, 1e-4); }
`,
};
const VPARS = 'varying vec3 vTmP, vTmN, vTmW, vTmX;\n', VCODE = `
{ mat4 tmM = modelMatrix;
#ifdef USE_INSTANCING
  tmM = modelMatrix * instanceMatrix;
#endif
  vec3 tmS = vec3(length(tmM[0].xyz), length(tmM[1].xyz), length(tmM[2].xyz));
  vTmP = transformed * tmS; vTmN = objectNormal / max(tmS, vec3(1e-4));
#ifdef USE_INSTANCING
  vTmP += fract(instanceMatrix[3].xzy * .137) * 5.;
#endif
  vTmW = mat3(tmM) * (objectNormal / max(tmS * tmS, vec3(1e-6))); vTmX = (tmM * vec4(transformed, 1.)).xyz; }
`;
const FPARS = `
uniform sampler2D tmC, tmN; uniform vec4 tmA, tmR, tmL, tmPt, tmB; uniform vec3 tmMean; uniform vec2 tmUT; varying vec3 vTmP, vTmN, vTmW, vTmX;
vec3 tmG = vec3(0.), tmDx, tmDy; vec2 tmGu = vec2(0.); float tmH = .5;
${MATGLSL.tile}${MATGLSL.blend}
void tmTap(vec2 uv, vec2 dx, vec2 dy, float nz, out vec3 c, out vec3 n){
#if defined( TM_ANTI ) && TOON_Q > 0
  vec2 a, b; float f; tmPick(nz, a, b, f); vec3 c1 = textureGrad(tmC, uv + a, dx, dy).rgb, c2 = textureGrad(tmC, uv + b, dx, dy).rgb, n1 = textureGrad(tmN, uv + a, dx, dy).rgb, n2 = textureGrad(tmN, uv + b, dx, dy).rgb;
  f = smoothstep(.25, .75, f + .35 * (n2.b - n1.b)); c = mix(c1, c2, f); n = mix(n1, n2, f);
#else
  c = textureGrad(tmC, uv, dx, dy).rgb; n = textureGrad(tmN, uv, dx, dy).rgb;
#endif
  n.xy = n.xy * 2. - 1.;
}
`;
const CCODE = `
{
  vec3 c, n, alb = vec3(0.); tmH = 0.; tmDx = dFdx(vTmP); tmDy = dFdy(vTmP); float K = tmA.x, D = length(cameraPosition - vTmX);
#ifdef TM_UV
  vec2 uv = vUv * tmUT * K, dx = dFdx(uv), dy = dFdy(uv);
  #if defined( TM_RELIEF ) && TOON_Q > 0
  { // one-step parallax: joints sink, faces stand out
    vec3 V = normalize(cameraPosition - vTmX), px_ = dFdx(vTmX), py_ = dFdy(vTmX), Nw = normalize(cross(px_, py_)); float det = dx.x * dy.y - dx.y * dy.x; if (abs(det) > 1e-12 && D < 30.) { vec3 T = (px_ * dy.y - py_ * dx.y) / det, B_ = (py_ * dx.x - px_ * dy.x) / det; float vn = max(abs(dot(V, Nw)), .35); vec2 vt = vec2(dot(V, T) / dot(T, T), dot(V, B_) / dot(B_, B_)) / vn; float h0 = textureGrad(tmN, uv, dx, dy).b; uv += clamp(vt * (h0 - .75) * tmB.w * (1. - smoothstep(12., 30., D)), vec2(-.04), vec2(.04)); } }
  #endif
  float nz = texture2D(uNoise, uv * .17).r; tmTap(uv, dx, dy, nz, alb, n); tmH = n.b; tmGu = n.xy;
#else
  vec3 W = pow(abs(normalize(vTmN + 1e-5)), vec3(6.)); W = max(W / (W.x + W.y + W.z) - .06, 0.); W /= W.x + W.y + W.z;
  vec3 P = vTmP * K, dx = tmDx * K, dy = tmDy * K;
  if (W.x > 0.) { 
  #ifdef TM_TURN
    tmTap(vec2(P.y, P.z), vec2(dx.y, dx.z), vec2(dy.y, dy.z), texture2D(uNoise, P.zy * .17).r, c, n); tmG += W.x * vec3(0., n.x, n.y);
  #else
    tmTap(P.zy, dx.zy, dy.zy, texture2D(uNoise, P.zy * .17).r, c, n); tmG += W.x * vec3(0., n.y, n.x);
  #endif
    alb += c * W.x; tmH += n.b * W.x; }
  if (W.y > 0.) { 
  #ifdef TM_TURNY
    tmTap(P.zx, dx.zx, dy.zx, texture2D(uNoise, P.xz * .17 + .4).r, c, n); tmG += W.y * vec3(n.y, 0., n.x);
  #else
    tmTap(P.xz, dx.xz, dy.xz, texture2D(uNoise, P.xz * .17 + .4).r, c, n); tmG += W.y * vec3(n.x, 0., n.y);
  #endif
    alb += c * W.y; tmH += n.b * W.y; }
  if (W.z > 0.) { 
  #ifdef TM_TURN
    tmTap(P.yx, dx.yx, dy.yx, texture2D(uNoise, P.xy * .17 + .7).r, c, n); tmG += W.z * vec3(n.y, n.x, 0.);
  #else
    tmTap(P.xy, dx.xy, dy.xy, texture2D(uNoise, P.xy * .17 + .7).r, c, n); tmG += W.z * vec3(n.x, n.y, 0.);
  #endif
    alb += c * W.z; tmH += n.b * W.z; }
#endif
  float lum = dot(alb, vec3(.2126, .7152, .0722)); tRough = clamp(tmR.x + tmR.y * lum + tmR.z * tmH + tmR.w, .06, 1.);
  alb *= mix(vec3(1.), 1. / tmMean, tmA.y);
#ifndef TM_METAL
  tDetK *= smoothstep(6., 1.5, D) * .8;
#endif
#ifdef TM_LAYERS
  vec3 WN = normalize(vTmW); vec4 nq = texture2D(uNoise, vTmX.xz * .11 + vTmX.y * .07), nr = texture2D(uNoise, (abs(WN.y) > .6 ? vTmX.xz : vec2(vTmX.x + vTmX.z, vTmX.y)) * .53 + .21); float nn = nq.r * .6 + nr.g * .4;
  if (tmPt.w > 0.) { // mineral paint: worn from the high spots, flaking in patches, thin everywhere
    float in_ = smoothstep(tmB.x - .03, tmB.x + .03, vTmX.y + (nr.r - .5) * .05) * (1. - smoothstep(tmB.y - .03, tmB.y + .03, vTmX.y + (nr.r - .5) * .05)); float k = tmOver(tmH * .6, .5 + (nn - .5) * 1.6 + (nr.b - .5) * .12, clamp(tmPt.w, 0., 1.), .12) * in_;
    alb = mix(alb, tmPt.rgb * mix(1., lum / dot(tmMean, vec3(.2126, .7152, .0722)), .55) * (.88 + .24 * nr.r), k * .94); tRough = mix(tRough, .82, k); }
  if (tmL.y > 0.) { float w = clamp((WN.y * .55 + .25 + (nn - .5) * 1.5) * 1.1 + tmL.y * 1.35 - .95, 0., 1.), k = tmOver(tmH, nr.b * .5 + .2, w * (1. - smoothstep(.0, .5, -WN.y)), .18); alb = mix(alb, mix(vec3(.035, .055, .010), vec3(.17, .20, .035), smoothstep(.25, .75, nr.r * .6 + nr.b * .4)) * (.75 + .5 * nq.g), k); tRough = mix(tRough, .96, k); tmG *= 1. - .5 * k; }
  if (tmL.w > 0.) { float k = smoothstep(.2, .9, WN.y + (nn - .5) * .8) * tmL.w * (1. - .5 * tmH); alb = mix(alb, vec3(.44, .34, .23), k * .75); tRough = mix(tRough, .97, k); }
  if (tmL.x > 0.) { float pool = smoothstep(.55, .2, tmH + (nn - .5) * .6) * smoothstep(.7, .95, WN.y), k = tmL.x; alb *= 1. - .45 * k; tRough = mix(tRough, mix(.32, .07, pool), k * .85); tmG *= 1. - .8 * pool * k; }
  if (tmL.z > 0.) { float w = clamp(smoothstep(.25, .75, WN.y + (nn - .5) * .7) * 1.2 * tmL.z, 0., 1.), k = tmOver(tmH * .8, .45 + nr.b * .1, w, .2); alb = mix(alb, vec3(.78, .84, .93), k); tRough = mix(tRough, .62, k); tmG *= 1. - .75 * k; }
#endif
  diffuseColor.rgb *= alb; 
}
`;
// tilt the view normal by the scanned normals, known as directions in object space (Mikkelsen's surface gradient): no tangents, works on anything
const NCODE = `
{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1), B = tmA.z;
#ifdef TM_UV
  vec2 mu = vUv * tmUT; float gx = dot(tmGu, dFdx(mu)) * B, gy = dot(tmGu, dFdy(mu)) * B;
#else
  float gx = dot(tmG, tmDx) * B, gy = dot(tmG, tmDy) * B;
#endif
  vec3 q = abs(det) * normal + sign(det) * (gx * R1 + gy * R2); float l = length(q); if (l > 1e-12) normal = q / l;
}
`;
// ---------------------------------------------------------------- M()
const cache = new Map(), ser = o => Object.keys(o).sort().map(k => { const v = o[k]; return k + ':' + (v == null ? '' : v.isColor ? v.getHexString() : v.isTexture ? v.uuid : typeof v === 'object' ? JSON.stringify(v) : v); }).join(';'), ncol = new THREE.Color();
export function M(id, o = {}) {
  id = idOf(id); const key = id + '|' + ser(o); let m = o.unique ? null : cache.get(key); if (m) { load(id); return m; } m = build(id, o); if (!o.unique) cache.set(key, m); return m;
}
function build(id, o) {
  const s = slot(id), info = MANIFEST[id]; load(id); const metal = o.metal ?? (id === 'gold' ? 'gold' : id === 'silver' || id === 'steel' ? 'steel' : id === 'bronze' ? 'bronze' : undefined);
  const m = new THREE.MeshLambertMaterial({ color: o.tint ?? o.color ?? '#ffffff', vertexColors: !!o.vertexColors, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, emissive: o.emissive ?? '#000000', emissiveIntensity: o.emissiveIntensity ?? 1 }), uvm = o.triplanar === false; if (uvm) m.defines = { ...(m.defines || {}), USE_UV: '' };
  const anti = o.antitile ?? !info.t, paint = o.paint ? typeof o.paint === 'string' || o.paint.isColor ? { color: o.paint } : o.paint : null, layers = !!(o.wet || o.moss || o.snow || o.dust || paint), pc = paint ? ncol.set(paint.color) : null, relief = uvm && o.relief !== 0 && info.t ? (o.relief ?? 0.5) * 0.05 : 0;
  const D = (uvm ? '#define TM_UV\n' : '') + (anti ? '#define TM_ANTI\n' : '') + (layers ? '#define TM_LAYERS\n' : '') + (relief ? '#define TM_RELIEF\n' : '') + (o.flow === 'x' ? '#define TM_TURN\n' : '') + (o.flow === 'z' ? '#define TM_TURNY\n' : '') + (metal ? '#define TM_METAL\n' : '');
  const u = { tmC: { value: s.c }, tmN: { value: s.n }, tmA: { value: new THREE.Vector4(1 / (info.m * (o.scale ?? 1)), o.norm ?? (o.vertexColors ? 1 : 0), o.bump ?? 1, 0) }, tmR: { value: new THREE.Vector4(...info.r, o.rough ?? 0) }, tmL: { value: new THREE.Vector4(o.wet || 0, o.moss || 0, o.snow || 0, o.dust || 0) }, tmPt: { value: paint ? new THREE.Vector4(pc.r, pc.g, pc.b, paint.amount ?? 0.75) : new THREE.Vector4(0, 0, 0, 0) }, tmB: { value: new THREE.Vector4(...(paint?.band || [-1e5, 1e5]), 0, relief) }, tmMean: { value: new THREE.Vector3(...info.c).max(new THREE.Vector3(0.004, 0.004, 0.004)) }, tmUT: { value: new THREE.Vector2(...(o.uvTile || [1, 1])) } };
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', NCODE); }; m.customProgramCacheKey = () => 'matlib2';
  patchToon(m, { surf: SURF[id] || 'stone', detail: o.detail ?? (metal ? 0.6 : 0.5), sheen: o.sheen, metal, rim: o.rim ?? 0.25, translucent: o.translucent, wind: o.wind, weather: o.weather ?? true, noShadow: o.noShadow, fog: o.fog, skinned: o.skinned, rough: o.roughBase, key: 'matlib' + (o.key || ''), uniforms: { ...u, ...o.uniforms }, vertexPars: VPARS + (o.vertexPars || ''), vertexCode: (o.vertexCode || '') + VCODE, fragPars: D + FPARS + (o.fragPars || ''), colorCode: CCODE + (o.colorCode || ''), lightCode: o.lightCode || '' });
  m.name = 'M:' + id; m.userData.matlib = { id, u }; return m;
}
// ---------------------------------------------------------------- texture arrays for the heightfield
const arrays = new Map();
export function terrainLayers(ids, size = 512) {
  ids = ids.map(idOf); const key = ids.join() + size; if (arrays.has(key)) return arrays.get(key); const N = ids.length, C = new Uint8Array(size * size * 4 * N), B = new Uint8Array(size * size * 4 * N), S = size * size * 4;
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, size, size, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = [1, 4, 8][G.quality ?? 1] || 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; t.needsUpdate = true; return t; };
  ids.forEach((id, k) => { const c = MANIFEST[id].c.map(v => s8(Math.min(1, v))), r = 200; for (let i = k * S; i < (k + 1) * S; i += 4) { C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; C[i + 3] = 128; B[i] = B[i + 1] = B[i + 2] = 128; B[i + 3] = r; } });
  const out = { c: mk(C, true), n: mk(B, false), ids, size, index: Object.fromEntries(ids.map((i, k) => [i, k])), mean: ids.map(i => new THREE.Vector3(...MANIFEST[i].c)), metres: ids.map(i => MANIFEST[i].m), ready: null };
  let cv = null; const read = im => { cv ||= Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d', { willReadFrequently: true }); cv.clearRect(0, 0, size, size); cv.drawImage(im, 0, 0, size, size); return cv.getImageData(0, 0, size, size).data; };
  out.ready = Promise.all(ids.map((id, k) => scan(id).then(im => { const a = read(im[0]), q = new Uint8Array(a), b = read(im[1]), R = MANIFEST[id].r, o = k * S; for (let i = 0; i < S; i += 4) { const h = b[i + 2] / 255, l = (q[i] * 0.2126 + q[i + 1] * 0.7152 + q[i + 2] * 0.0722) / 255; C[o + i] = q[i]; C[o + i + 1] = q[i + 1]; C[o + i + 2] = q[i + 2]; C[o + i + 3] = b[i + 2]; B[o + i] = b[i]; B[o + i + 1] = b[i + 1]; B[o + i + 2] = b[i + 2]; B[o + i + 3] = 255 * Math.min(1, Math.max(0.05, R[0] + R[1] * l * l + R[2] * h)); } im[0].close(); im[1].close(); }).catch(e => console.warn(String(e))))).then(() => { for (const t of [out.c, out.n]) { t.needsUpdate = true; packTexture(t); } cv = null; return out; }).finally(() => { if (!--busy) while (idle.length) idle.pop()(); }); busy++;
  arrays.set(key, out); return out;
}
// Screenshots and headless tests must never catch a half-loaded surface: __t.run() waits for materialsIdle().
/** showcase: --demo world/matlib   ?ids=a,b  */
export async function demo(G_, q) {
  const ids = q?.get('ids')?.split(',') || MATERIAL_IDS, n = Math.ceil(Math.sqrt(ids.length * 1.9)), S = G_.scene; G_.sky.set({ time: +(q?.get('time') || 16.2), cloud: 0.3 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), M('sand_fine')); gr.receiveShadow = true; S.add(gr); const sg = new THREE.SphereGeometry(0.62, 64, 40), bg = new THREE.BoxGeometry(1.5, 1.5, 0.5), opt = JSON.parse(q?.get('o') || '{}');
  ids.forEach((id, i) => { const x = (i % n - (n - 1) / 2) * 2.5, z = -Math.floor(i / n) * 2.6, m = M(id, opt), b = new THREE.Mesh(bg, m), s = new THREE.Mesh(sg, m); b.position.set(x - 0.35, 0.75, z); b.rotation.y = 0.25; s.position.set(x + 0.55, 0.62, z + 0.85); for (const e of [b, s]) { e.castShadow = e.receiveShadow = true; S.add(e); } });
  G_.camera.position.set(0, 7.5, 12); G_.camera.lookAt(0, 0, -4);
}
