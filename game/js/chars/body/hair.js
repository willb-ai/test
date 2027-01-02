// Hair, beard, brow and lash shading (cards, see tools/blender/hair_cast.py). Split from skin.js: hair belongs to the head and cast specialist.
// Two draws: a core (alpha test) that writes depth, then everything thinner than that blended over it. Strand coverage must stay honest in the far mips or cards turn into paper.
import * as THREE from 'three';
import { patchToon } from '../../render/materials.js';
import { get } from './load.js';
import { NOISE } from './glsl.js';
const C = c => c instanceof THREE.Color ? c.clone() : new THREE.Color(c), U = v => ({ value: v });
// ------------------------------------------------------------------ hair cards. Sheet: R strand tone, G coverage, B root 0 .. tip 1 depth
const HAIR_PARS = NOISE + 'varying vec3 vHP; uniform vec3 uFlash; uniform vec4 uHairK; float hS, hD;';
const HAIR_COLOR = `
{
  vec4 h = texture2D(map, vMapUv, .8); vec2 dxy = fwidth(vMapUv) * vec2(textureSize(map, 0)) * 1.7; float mip = clamp(log2(max(dxy.x, dxy.y)), 0., 5.), cov = min(1., h.g * (1.0 + mip * .05)); hS = h.r; hD = h.b;
  cov *= smoothstep(.02, .17, hD + (h.r - .5) * .10);     // only cards on the hairline start at the sheet's root: they come out of the skin thin
  // every strand keeps its own shade close up; from afar they average out
  float sv = mix(h.r, .5, min(1., mip * .12)); diffuseColor = vec4(vColor.rgb * (.30 + 1.35 * sv), cov);
  tRough = .42; tDetK = 0.; tSheenW = 0.;
  #ifdef HAIR_SOFT
  if (cov > .70 || cov < .02) discard; diffuseColor.a = smoothstep(.02, .70, cov);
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
  const t = map || get('hair.webp'), m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: soft ? 0 : .70, transparent: soft, depthWrite: !soft }); if (soft) m.defines = all ? { HAIR_ALL: 1 } : { HAIR_SOFT: 1 };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', ''); }; m.customProgramCacheKey = () => 'hairN' + soft;
  const u = m.userData.u = { uFlash: U(new THREE.Color(0, 0, 0)), uHairK: U(new THREE.Vector4(gloss, 1, 0, 0)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .45, sheen: 0, rim: .25, vertexPars: 'varying vec3 vHP;', vertexCode: 'vHP = position;', fragPars: HAIR_PARS, colorCode: HAIR_COLOR, lightCode: HAIR_LIGHT, uniforms: u, key: 'hairB2' + soft + all });
}
let depth = null; export const hairDepth = () => depth ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: get('hair.webp'), alphaTest: .3 });
