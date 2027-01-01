// Skin, eye and hair shading. All three sit on render/materials.js (same sun, shadows, sky, fog, AO hand-off) and replace only what flesh, cornea and hair do with the light.
import * as THREE from 'three';
import { patchToon } from '../../render/materials.js';
import { get } from './load.js';
import { NOISE } from './glsl.js';
export const MEAN = new THREE.Color(0.775, 0.600, 0.490).convertSRGBToLinear(); // face colour every skin sheet is balanced to (tools/blender/skins.py); colours here are linear
const C = c => c instanceof THREE.Color ? c.clone() : new THREE.Color(c), U = v => ({ value: v });
// tangent-space normal kept in RG only; B carries gloss
const NRM = scale => `
#ifdef USE_NORMALMAP_TANGENTSPACE
{ vec3 mN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2. - 1., 0.); mN.xy *= normalScale * ${scale}; mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = normalize(tbn * mN); }
#endif
`;
const withNormals = (m, code, pars = '') => { m.onBeforeCompile = s => { s.fragmentShader = pars + s.fragmentShader.replace('#include <normal_fragment_maps>', code); }; m.customProgramCacheKey = () => code.length + pars; };

// ------------------------------------------------------------------ skin
const SKIN_PARS = NOISE + `
varying vec4 vMask; varying vec3 vHP; uniform vec3 uTone, uHairC, uBeardC, uLipC, uFlash; uniform vec4 uHairA, uDirtA; uniform sampler2D uMaskT; float pGloss, pThin, pCut;
`;
// uHairA: scalp stubble, beard shadow, painted brow, flush   uDirtA: dirt, sweat, blood flush of exertion, gloss
const SKIN_COLOR = `
{
  float dz = length(vViewPosition); vec3 tex = diffuseColor.rgb; diffuseColor.rgb = tex * uTone; pThin = vMask.b; pCut = 1.; float gl = texture2D(normalMap, vMapUv).b; vec3 hm = vec3(0.);
  if (vMapUv.y > .3345) { vec2 hu = vec2(vMapUv.x, (vMapUv.y - .3345) / .6655); hm = texture2D(uMaskT, hu).rgb; }
  float n1 = pN(vHP * 46.), n2 = pN(vHP * 210.), st = smoothstep(.15, .9, pN(vec3(vHP.x * 1500., vHP.y * 700., vHP.z * 1500.))), fn = 1. - smoothstep(.6, 2.2, dz); st = mix(.5, st, fn);
  // blood under the skin: nose, cheeks, ears
  float fl = vMask.g * (.35 + .65 * n1) * uHairA.w + uDirtA.z * (.3 + .7 * n1) * (.3 + vMask.g); diffuseColor.rgb *= mix(vec3(1.), vec3(1.10, .74, .70), clamp(fl, 0., 1.));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uLipC, smoothstep(.15, .8, vMask.r) * .8);
  float sc = hm.r * uHairA.x; diffuseColor.rgb = mix(diffuseColor.rgb, uHairC * (.7 + .6 * st), sc * (.62 + .38 * st));
  float bd = hm.g * uHairA.y; diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(.62, .66, .74), uBeardC, .45), bd * (.35 + .75 * (1. - st)));
  diffuseColor.rgb = mix(diffuseColor.rgb, uHairC * .9, hm.b * uHairA.z * .85);
  // dust settles in creases and where nobody wipes it
  float dt = uDirtA.x * smoothstep(.30, .78, pN(vHP * 17.) * .6 + n2 * .28 + (1. - gl) * .28 + .12 * smoothstep(1.35, .1, vHP.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .135, .085) * (.5 + n1), dt * .62);
  pGloss = gl * uDirtA.w * (1. - dt * .8) * (1. - .7 * max(sc, 0.)); float sw = uDirtA.y * smoothstep(.35, .75, n1 * .6 + .4 * gl);
  tRough = clamp(.66 - .34 * pGloss - .22 * sw - .12 * vMask.r + .10 * (n2 - .5), .2, .9); pGloss = .55 + .9 * pGloss + sw;
}
`;
const SKIN_LIGHT = `
{
  // diffusion: red travels furthest, so it sees the smoothest normal and the softest shadow
  vec3 w = vec3(.24, .095, .05) * (1. + .8 * pThin), Nr = normalize(mix(tGN2, tN, .35)), Ng = normalize(mix(tGN2, tN, .75)); vec3 nl = vec3(dot(Nr, tSunL), dot(Ng, tSunL), dot(tN, tSunL)); 
  vec3 sk = clamp((nl + w) / (1. + w), 0., 1.); sk *= mix(vec3(1.), sk, .35); vec3 ss = pow(vec3(clamp(tShadow, 0., 1.)), vec3(.80, 1., 1.06)); vec3 sun = tSunC * sk * ss;
  float back = pow(clamp(dot(-tV, tSunL) * .6 + .4, 0., 1.), 2.) * clamp(.35 - nl.x, 0., 1.); sun += tSunC * vec3(.95, .16, .045) * back * (pThin * 1.5 + .12 * pow(tFres, 2.)) * mix(.35, 1., tShadow);
  float cav = clamp(.5 + .5 * dot(tN, tGN2), 0., 1.); cav = mix(1., smoothstep(.80, 1., cav), .5); 
  vec3 amb = tAmb * mix(vec3(1.), vec3(1.10, .97, .91), .8);
  tOut = tAlb * (sun + amb + tPt * vec3(1.08, .97, .92)) * mix(1., cav, .6);
  // oil film: a tight lobe riding on a broad one
  float a1 = tRough * tRough, f5 = toonF5(clamp(dot(tV, normalize(tSunL + tV)), 0., 1.)); float g = .72 * min(toonGGX(tN, tV, tSunL, a1), 12.) + .55 * min(toonGGX(tN, tV, tSunL, min(1., a1 * 2.6)), 8.);
  vec3 sp = tSunC * g * tShadow * (.030 + .5 * f5) + tPtSpec * .05; sp += toonSky(tRw, tRough) * (.028 + .6 * toonF5(tNV) * (1. - tRough * .7)) * tHo * mix(.45, 1., tShadow);
  // vellus hair catches grazing light
  sp += tAlb * pow(tFres, 3.5) * .38 * (tAmb + tSunC * tShadow * clamp(.4 + .6 * nl.x, 0., 1.) * .5 + tPt * .3);
  tOut += sp * pGloss * cav; tOut += uFlash; tSunPart = dot(tAlb * sun + sp * .5, vec3(.33));
}
tSunPart = clamp(tSunPart / max(dot(tOut, vec3(.33)), 1e-4), 0., 1.);
`;
/** o: skin sheet id, age 'young'|'mid'|'old', tone, hairColor, beardColor, scalp, beardShade, brow, flush, lip, dirt, sweat, gloss, bump */
export function skinMaterial(o) {
  const m = new THREE.MeshLambertMaterial({ map: get('skin_' + o.sheet + '.webp'), normalMap: get('skinn_' + o.relief + '.webp') }); m.normalScale.setScalar(o.bump ?? .7); withNormals(m, 'vec3 tGN2 = normal;' + NRM('1.15'));
  const tone = C(o.tone || '#c69a7c'), u = m.userData.u = { uTone: U(new THREE.Color(tone.r / MEAN.r, tone.g / MEAN.g, tone.b / MEAN.b)), uHairC: U(C(o.hairColor || '#2a1d17').multiplyScalar(.9)), uBeardC: U(C(o.beardColor || o.hairColor || '#2a1d17')), uLipC: U(C(o.lip || '#e2a8a0')), uFlash: U(new THREE.Color(0, 0, 0)), uHairA: U(new THREE.Vector4(o.scalp ?? .9, o.beardShade ?? 0, o.brow ?? 0, o.flush ?? .55)), uDirtA: U(new THREE.Vector4(o.dirt ?? .12, o.sweat ?? .15, 0, o.gloss ?? 1)), uMaskT: U(get('mask.webp')) };
  return patchToon(m, { skin: true, skinned: true, surf: 'none', rim: .15, vertexPars: 'attribute vec4 aMask; varying vec4 vMask; varying vec3 vHP;', vertexCode: 'vMask = aMask; vHP = position;', fragPars: SKIN_PARS, colorCode: SKIN_COLOR, lightCode: SKIN_LIGHT, uniforms: u, key: 'skin3' });
}

// ------------------------------------------------------------------ eyes: one mesh, both eyeballs; the iris is a disc below a bulged cornea
const EYE_V = 'attribute vec4 aEye; varying vec4 vEye; varying vec3 vEX, vEY, vEZ, vEV;', EYE_VC = `
vEye = aEye; { mat3 b = mat3(normalMatrix);
#ifdef USE_SKINNING
  mat3 sm = mat3(bindMatrixInverse) * mat3(getBoneMatrix(skinIndex.x)) * mat3(bindMatrix); b = b * sm;
#endif
  vEX = b * vec3(1., 0., 0.); vEY = b * vec3(0., 1., 0.); vEZ = b * vec3(0., 0., 1.); }`;
const EYE_PARS = NOISE + 'varying vec4 vEye; varying vec3 vEX, vEY, vEZ, vEV; uniform vec3 uIris, uIris2, uSclera, uFlash; uniform vec4 uEyeA; uniform vec2 uLids; float eCor, eAO;';
// uEyeA: iris radius, pupil radius, redness, wetness   uLids: upper, lower lid position (local y)
const EYE_COLOR = `
{
  vec3 p = vEye.xyz, v = normalize(vViewPosition); vec3 X = normalize(vEX), Y = normalize(vEY), Z = normalize(vEZ), lv = vec3(dot(v, X), dot(v, Y), dot(v, Z)); float side = vEye.w, R = uEyeA.x;
  float rs = length(p.xy); eCor = 1. - smoothstep(R * .98, R * 1.13, rs); if (p.z < 0.) eCor = 0.;
  // bend the view ray into the chamber and land on the iris
  vec3 rd = refract(-lv, normalize(mix(p, vec3(p.xy, p.z * 1.6), .5)), .752); float zi = sqrt(max(0., 1. - R * R)) - .05, t = (zi - p.z) / min(rd.z, -.15); vec2 q = mix(p.xy, p.xy + rd.xy * max(t, 0.), eCor); float r = length(q) / R, a = atan(q.y, q.x);
  float f1 = pN(vec3(cos(a) * 9., sin(a) * 9., r * 1.3 + side * 7.)), f2 = pN(vec3(cos(a) * 30., sin(a) * 30., r * 2.5 + side * 3.)), f3 = pN(vec3(cos(a) * 75., sin(a) * 75., r * 4.)); float pu = uEyeA.y * (1. + .03 * f1);
  float fib = .55 * f2 + .45 * f3; vec3 ir = mix(uIris2, uIris, smoothstep(pu + .02, .62 + .22 * f1, r)); ir *= .45 + 1.15 * fib; ir *= 1. + .35 * smoothstep(.10, .0, abs(r - (pu + .16 + .08 * f1))); ir *= 1. - .82 * smoothstep(.80, 1.02, r); ir *= smoothstep(pu - .03, pu + .035, r);
  // caustic: light crossing the cornea gathers on the far side of the iris
  vec3 ve = vec3(.5); float vn = pN(vec3(p.xy * 26., side * 5.)), vn2 = pN(vec3(p.x * 9. + vn * 3., p.y * 60., side)); float red = uEyeA.z * smoothstep(R, .95, rs) * (.35 + .65 * smoothstep(.55, .80, vn2)) + .25 * smoothstep(.62, .95, abs(p.x));
  vec3 scl = uSclera * mix(vec3(1.), vec3(1., .62, .55), clamp(red, 0., 1.)); scl *= 1. - .10 * vn; scl = mix(scl, scl * vec3(.66, .62, .62), smoothstep(R * 1.25, R * 1.0, rs));
  diffuseColor.rgb = mix(scl, ir, 1. - smoothstep(.96, 1.05, r)); 
  // the lids, lashes and socket keep the ball in soft shadow; its top edge is darkest
  float up = smoothstep(uLids.x + .02, uLids.x - .44, p.y), lo = smoothstep(uLids.y - .06, uLids.y + .20, p.y), co = smoothstep(1.02, .55, abs(p.x)); eAO = (.16 + .84 * up) * (.5 + .5 * lo) * (.42 + .58 * co); diffuseColor.rgb *= .30 + .70 * eAO; diffuseColor.rgb *= mix(1., 1.45, eCor);
  tRough = mix(.30, .05, eCor); tDetK = 0.;
}
`;
const EYE_LIGHT = `
{
  // matte part is lit by the eyeball's own round normal, the film by the cornea
  vec3 B = normalize(mix(tN, normalize(vEX) * vEye.x + normalize(vEY) * vEye.y + normalize(vEZ) * max(vEye.z, .05), .999)); float nl = dot(B, tSunL); vec3 w = vec3(.35, .24, .2), sk = clamp((nl + w) / (1. + w), 0., 1.);
  float caust = eCor * clamp(.75 - .9 * dot(vec2(dot(tSunL, normalize(vEX)), dot(tSunL, normalize(vEY))), vEye.xy) * 1.6, .35, 1.7);
  tOut = tAlb * (tSunC * sk * mix(tShadow, 1., .08) * mix(1., caust, eCor) * mix(.5, 1., eAO) + tAmb * 1.15 * (.4 + .6 * eAO) + tPt * .9);
  float F = .025 + .75 * toonF5(tNV) * .6; vec3 sky = toonSky(tRw, .12) + tAmb * 2.2 * smoothstep(.10, .55, tRw.y) * (.6 + .4 * smoothstep(-.3, .5, tRw.x * .7 + .2)); // a window of sky always lives in the upper half of an eye
  float vis = smoothstep(.02, .5, eAO); tOut += (sky * F * 1.5 * mix(.5, 1., tShadow) + tSunC * (min(toonGGX(tN, tV, tSunL, .012), 60.) * .05 + min(toonGGX(tN, tV, tSunL, .06), 20.) * .02) * tShadow + tPtSpec * .09) * uEyeA.w * vis;
  // one clean catchlight high on the cornea: the thing that makes an eye look alive
  { vec3 rv = reflect(-tV, normalize(mix(B, tN, .6))); float kx = dot(rv, normalize(vec3(-.38, .40, .83))), k2 = dot(rv, normalize(vec3(.55, .2, .8))); tOut += (tAmb * 5.5 + tSunC * .16 * mix(.35, 1., tShadow) + tPt * 2.5) * (smoothstep(.962, .985, kx) + .10 * smoothstep(.93, .99, k2)) * eCor * smoothstep(.02, .25, eAO) * uEyeA.w * .55; }
  // tear line along the lower lid
  float tl = exp(-pow((vEye.y - uLids.y - .035) / .035, 2.)) * (1. - .5 * eCor); tOut += (tAmb * 1.2 + tSunC * tShadow * .35 + tPt * .4) * tl * .10 * uEyeA.w; tOut += uFlash; tSunPart = .3;
}
`;
export function eyeMaterial(o = {}) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }), ir = C(o.iris || '#4a2c16'); const u = m.userData.u = { uIris: U(ir), uIris2: U(o.iris2 ? C(o.iris2) : ir.clone().lerp(new THREE.Color(.42, .22, .07), .45).multiplyScalar(1.25)), uSclera: U(C(o.sclera || '#cfc4ba')), uFlash: U(new THREE.Color(0, 0, 0)), uEyeA: U(new THREE.Vector4(o.irisR ?? .47, o.pupil ?? .36, o.red ?? .35, o.wet ?? 1)), uLids: U(new THREE.Vector2(.45, -.42)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .2, rim: 0, vertexPars: EYE_V, vertexCode: EYE_VC, fragPars: EYE_PARS, colorCode: EYE_COLOR, lightCode: EYE_LIGHT, uniforms: u, key: 'eye5' });
}
/** both eyeballs around their joints, cornea bulge included */
export function eyeGeo(S, R = .47, bones, seg = 36, ring = 26) {
  const P = [], N = [], E = [], W = [], X = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const c = S.joints['eye' + s], r = S.eyeR * 1.0, b0 = P.length / 3, b = bones.indexOf('eye' + s), prof = t => { const d = Math.sin(t) / R; let z = 1; if (d < 1.16 && t < 1.5) { const q = 1 - (d / 1.16) ** 2; z = 1 + .135 * q * q * (d < .0 ? 1 : 1); } return z; };
    for (let i = 0; i <= ring; i++) { const f = i / ring, t = (f < .55 ? f / .55 * .62 : .62 + (f - .55) / .45 * 1.25); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.28318, k = prof(t), st = Math.sin(t), ct = Math.cos(t), x = st * Math.cos(a), y = st * Math.sin(a); P.push(c[0] + x * r * (k > 1 ? lerp1(k) : 1), c[1] + y * r * (k > 1 ? lerp1(k) : 1), c[2] + ct * r * k); E.push(x, y, ct * (ct > 0 ? 1 : 1), sg); N.push(x, y, ct); W.push(b, 0, 0, 0); } }
    for (let i = 0; i < ring; i++) for (let j = 0; j < seg; j++) { const a = b0 + i * (seg + 1) + j, q = a + seg + 1; X.push(a, q, a + 1, a + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(X); g.computeVertexNormals(); g.setAttribute('aEye', new THREE.Float32BufferAttribute(E, 4)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(W, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(W.map((_, i) => i % 4 ? 0 : 255), 4, true)); return g;
}
const lerp1 = k => 1 + (k - 1) * .25;

// ------------------------------------------------------------------ hair cards. Sheet: R strand tone, G coverage, B root 0 .. tip 1 depth
const HAIR_PARS = NOISE + 'varying vec3 vHP; uniform vec3 uFlash; uniform vec4 uHairK; float hS, hD;';
const HAIR_COLOR = `
{
  vec4 h = texture2D(map, vMapUv, .9); vec2 dxy = fwidth(vMapUv) * vec2(textureSize(map, 0)) * 1.8; float mip = clamp(log2(max(dxy.x, dxy.y)), 0., 5.), cov = min(1., h.g * (1.05 + mip * .15)); hS = h.r; hD = h.b;
  // every strand keeps its own shade close up; from afar they average out
  float sv = mix(h.r, .5, min(1., mip * .12)); diffuseColor = vec4(vColor.rgb * (.30 + 1.35 * sv), cov);
  tRough = .42; tDetK = 0.; tSheenW = 0.;
  #ifdef HAIR_SOFT
  if (cov > .74 || cov < .02) discard; diffuseColor.a = smoothstep(.02, .74, cov);
  #endif
  #ifdef HAIR_ALL
  diffuseColor = vec4(vColor.rgb * (.75 + .5 * h.r), min(1., h.g * (1.1 + mip * .2))); hS = .6; if (diffuseColor.a < .02) discard;
  #endif
}
`;
// Marschner in two lines: a white lobe shifted to the root, a coloured one shifted to the tip, plus forward scatter
const HAIR_LIGHT = `
{
  vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 du1 = dFdx(vMapUv), du2 = dFdy(vMapUv); vec3 T = dp1 * du2.x - dp2 * du1.x; T = dot(T, T) > 1e-16 ? normalize(T) : tUp; T = normalize(T - tN * dot(T, tN) + 1e-5); float sh = (hS - .5) * .30;
  vec3 T1 = normalize(T + tN * (-.10 + sh)), T2 = normalize(T + tN * (.14 + sh)), H = normalize(tSunL + tV); float s1 = sqrt(max(0., 1. - pow(dot(T1, H), 2.))), s2 = sqrt(max(0., 1. - pow(dot(T2, H), 2.))), nl = dot(tN, tSunL), wr = clamp((nl + .45) / 1.45, 0., 1.);
  vec3 tint = tAlb / max(max(tAlb.r, max(tAlb.g, tAlb.b)), .02), sun = tSunC * tShadow; float occ = mix(1., .45 + .55 * hS, .8) * (.62 + .38 * uHairK.y);
  tOut = tAlb * (sun * wr * 1.05 + tAmb * 1.15 + tPt) * occ; tOut += sun * smoothstep(-.25, .5, nl) * (vec3(.040) * pow(s1, 90.) * uHairK.x + tint * .085 * pow(s2, 22.) * uHairK.x) * occ;
  float b = pow(clamp(dot(-tV, tSunL), 0., 1.), 4.); tOut += sun * tint * (.02 + tAlb) * b * 1.4 * (.3 + .7 * tFres); tOut += tint * toonSky(reflect(-tV, normalize(tN + T * .3)), .55) * .030 * occ * uHairK.x; tOut += tPtSpec * .02 * tint; tOut += uFlash; tSunPart = dot(tAlb * sun * wr, vec3(.33));
}
tSunPart = clamp(tSunPart / max(dot(tOut, vec3(.33)), 1e-4), 0., 1.);
`;
export function hairMaterial({ soft = false, gloss = 1, map = null, all = false } = {}) {
  const t = map || get('hair.webp'), m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: soft ? 0 : .74, transparent: soft, depthWrite: !soft }); if (soft) m.defines = all ? { HAIR_ALL: 1 } : { HAIR_SOFT: 1 };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', ''); }; m.customProgramCacheKey = () => 'hairN' + soft;
  const u = m.userData.u = { uFlash: U(new THREE.Color(0, 0, 0)), uHairK: U(new THREE.Vector4(gloss, 1, 0, 0)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .45, sheen: 0, rim: .25, vertexPars: 'varying vec3 vHP;', vertexCode: 'vHP = position;', fragPars: HAIR_PARS, colorCode: HAIR_COLOR, lightCode: HAIR_LIGHT, uniforms: u, key: 'hair8' + soft + all });
}
let depth = null; export const hairDepth = () => depth ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: get('hair.webp'), alphaTest: .3 });
