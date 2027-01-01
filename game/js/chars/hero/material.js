// The scans' own maps in the game's light. aMat (per vertex): r skin, g hair/beard, b metal, a occlusion. orm texture: G roughness, B metal.
// Every surface gets its own close-up grain on top of the baked maps: weave on cloth (the game's own detail layer), pores on bare skin of the body, fine dents on iron.
import * as THREE from 'three';
import { patchCinematic } from '../../render/materials.js';
import { heroTex, mapName } from './asset.js';
const V = v => ({ value: v });
const VP = 'attribute vec4 aMat; varying vec4 vMat; varying vec3 vHP;\n#ifdef USE_INSTANCING\nattribute vec4 aTint; attribute vec3 aTint2; varying vec4 vTint; varying vec3 vTint2;\n#endif\n', VC = 'vMat = aMat; vHP = position;\n#ifdef USE_INSTANCING\nvTint = aTint; vTint2 = aTint2;\n#endif\n';
const FP = `varying vec4 vMat; varying vec3 vHP; uniform vec3 uFlash, uSkinT, uHairT; uniform vec4 uDye; uniform float uWear;
#ifdef USE_INSTANCING
varying vec4 vTint; varying vec3 vTint2;
#endif
float hH(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hH(i), hH(i + vec3(1,0,0)), f.x), mix(hH(i + vec3(0,1,0)), hH(i + vec3(1,1,0)), f.x), f.y), mix(mix(hH(i + vec3(0,0,1)), hH(i + vec3(1,0,1)), f.x), mix(hH(i + vec3(0,1,1)), hH(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
const COLOR = `
float hSk = vMat.r, hHr = vMat.g, hMe = 0., hCl;
#ifdef USE_METALNESSMAP
hMe = texture2D(metalnessMap, vMetalnessMapUv).b;
#endif
hCl = clamp(1. - hSk - hHr - hMe, 0., 1.);
{ // people of one model differ in skin, hair, dye and wear
  vec3 c = diffuseColor.rgb, kS = uSkinT, kH = uHairT; vec4 dy = uDye; float we = uWear;
  #ifdef USE_INSTANCING
  kS *= vTint2; dy = vTint.a > 0. ? vTint : dy;
  #endif
  float l = dot(c, vec3(.2126, .7152, .0722)); vec3 w = mix(c, dy.rgb * l * 2.2, dy.a * hCl); w = mix(w, w * kS, hSk); w = mix(w, l * kH, hHr * step(0., kH.r));
  if (we > 0.) { float n = hN(vHP * 9.) * .6 + hN(vHP * 31.) * .4, d = smoothstep(.62 - we * .35, .95, n + smoothstep(.75, .05, vHP.y) * .45 * we); w = mix(w, mix(w * .8, vec3(.19, .15, .105), .45), d * we * (1. - hSk * .6)); }
  diffuseColor.rgb = w * (1. - .9 * vMat.a);
}
tSkinW = hSk; tSheenW = .45 * hCl + .25 * hHr; tDetK = 0.;
#ifdef HERO_BODY
tDetK = hCl * .38;
#endif
`;
const GRAIN = `
{ float dz = length(vViewPosition), k = 1. - smoothstep(1.2, 4.5, dz);
  #ifdef HERO_BODY
  if (k > .01 && hSk + hMe > .1) { // pores and dents from a little height field in the body's own space
    vec3 p = vHP * mix(1500., 240., hMe); float h = hN(p) * .6 + hN(p * 2.1 + 7.) * .4; h = mix(-max(.5 - h, 0.) * .00016, (h - .5) * .00007, hMe) * k * (hSk + hMe); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g); }
  #endif
}
`;
/** o: {model, map, double, body} */
export function heroMaterial(o) {
  const t = k => heroTex(mapName(o.model, o.map, k)), m = new THREE.MeshStandardMaterial({ map: t('col'), normalMap: t('nrm'), roughnessMap: t('orm'), metalnessMap: t('orm'), roughness: 1, metalness: 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide }); if (o.map !== 'f') m.defines = { ...m.defines, HERO_BODY: '' };
  const u = m.userData.u = { uFlash: V(new THREE.Color(0, 0, 0)), uSkinT: V(new THREE.Color(1, 1, 1)), uHairT: V(new THREE.Vector3(-1, -1, -1)), uDye: V(new THREE.Vector4(1, 1, 1, 0)), uWear: V(0) };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GRAIN); }; m.customProgramCacheKey = () => 'heroGrain1';
  return patchCinematic(m, { skinned: !o.still, surf: 'cloth', sheen: .4, rough: .6, paint: 0, rim: .22, vertexPars: VP, vertexCode: VC, fragPars: FP, uniforms: u, key: 'hero3' + (o.map === 'f' ? 'f' : ''), colorCode: COLOR, lightCode: 'tOut *= 1. - .85 * smoothstep(.45, .9, vMat.a); tOut += uFlash;\n' });
}
