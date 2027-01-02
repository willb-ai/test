// The one body material: a vertex attribute `aSurf` = (kind, strand, tip) tells skin, hair, eyes, cloth, leather, mail, feathers and folded-in metal apart inside a single draw call.
import * as THREE from 'three';
import * as RM from '../render/materials.js';
export const SURF = { cloth: 0, skin: 1, hair: 2, eye: 3, tooth: 4, leather: 5, mail: 6, feather: 7, metal: 8, gem: 9, brow: 10 };
const PREFIX = [['face', 1], ['skin', 1], ['ear', 1], ['hair', 2], ['beard', 2], ['iris', 3], ['blind', 3], ['dark', 4], ['mail', 6], ['le', 5], ['cu', 5], ['fur', 2], ['pelt', 2], ['fe', 7], ['emer', 9], ['pearl', 9], ['masc', 0]];
export const surfOf = key => { for (const [p, k] of PREFIX) if (key.startsWith(p)) return k; return 0; };
const PARS = `
varying vec3 vSurf, vHP;
float hH1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float hN1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hH1(i), hH1(i + 1.), f); }
float hH3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hH3(i), hH3(i + vec3(1., 0., 0.)), f.x), mix(hH3(i + vec3(0., 1., 0.)), hH3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(hH3(i + vec3(0., 0., 1.)), hH3(i + vec3(1., 0., 1.)), f.x), mix(hH3(i + vec3(0., 1., 1.)), hH3(i + vec3(1.)), f.x), f.y), f.z); }
// hanging folds: noise drawn out along the fall of the cloth, pinched toward belt and shoulders
float hFold(vec3 p){ vec3 q = vec3(p.x * 15., p.y * 2.6, p.z * 15.) + hN3(p * 5.) * 1.4; float a = hN3(q), b = hN3(vec3(p.x * 46., p.y * 11. + p.x * 9., p.z * 46.)); return a * .8 + b * .2; }
bool hIs(float k){ return abs(vSurf.x - k) < .45; }
`;
// runs right after the albedo is known
const COLOR = `
{
  tSkinW = 0.; float dz = length(vViewPosition);
  if (hIs(1.)) { tSkinW = 1.; tDetK = 0.; float a = hN3(vHP * 70.), b = mix(.5, hN3(vHP * 420.), 1. - smoothstep(.15, .5, length(fwidth(vHP)) * 420.)); diffuseColor.rgb *= mix(vec3(1.), vec3(.93, .86, .84) + vec3(.13, .25, .28) * a, .75); diffuseColor.rgb *= 1. + (b - .5) * .10 * smoothstep(6., 1.5, dz); tRough = .50 + (a - .5) * .16; }
  else if (hIs(2.) || hIs(10.)) { float w = fwidth(vSurf.y), k1 = 1. - smoothstep(.35, 1.1, w), k2 = 1. - smoothstep(.35, 1.1, w * 3.1), s1 = hN1(vSurf.y), s2 = hN1(vSurf.y * 3.1 + 7.); float m = .5 + (s1 - .5) * k1 + (s2 - .5) * .8 * k2; diffuseColor.rgb *= .50 + .95 * m; diffuseColor.rgb += diffuseColor.rgb * vec3(.35, .18, .06) * m * vSurf.z;
    if (hIs(2.) && vSurf.z > 1. - (.10 + .16 * hH1(floor(vSurf.y * .8) + 3.)) * smoothstep(9., 5., dz) * hH1(floor(vSurf.y * 1.7))) discard;
    tRough = .40 + .18 * (1. - m); tDetK = 0.; tSheenW = .35; }
  else if (hIs(3.)) { tRough = .10; tDetK = 0.; diffuseColor.rgb *= vec3(.86, .82, .79); tSheenW = 0.; }
  else if (hIs(4.)) { tRough = .22; tDetK = 0.; tSheenW = 0.; }
  else if (hIs(5.)) { float a = hN3(vHP * 46.), b = hN3(vHP * 240.); diffuseColor.rgb *= .80 + .26 * a + .16 * b; tRough = .42 + .34 * a; tDetK = .16; tSheenW = .1; }
  else if (hIs(6.)) { tRough = .36; tDetK = 0.; tSheenW = .15; }
  else if (hIs(7.)) { float u = vSurf.y / 12., c = abs(abs(u - .5) - .25) * 4., q = vSurf.z * 95. + (1. - c) * 16.; if (c < .30 * hH1(floor(q * .5)) * smoothstep(9., 5., dz)) discard; float fq = fwidth(q), b = mix(.5, hN1(q * 1.7), 1. - smoothstep(.3, .9, fq)); diffuseColor.rgb *= .80 + .32 * b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .52, .38), smoothstep(.90, .96, c) * .7); tRough = .42; tDetK = 0.; tSheenW = .6; }
  else if (hIs(8.)) { tRough = .30; tDetK = 0.; tSheenW = 0.; }
  else if (hIs(9.)) { tRough = .10; tDetK = 0.; tSheenW = 0.; }
  else { float a = hN3(vHP * 9.), b = hN3(vHP * 31.); float f = hFold(vHP); diffuseColor.rgb *= (.84 + .20 * a + .12 * b) * (.74 + .46 * f); tDetK = .62; tSheenW = .55; }
}
`;
// micro relief on the geometric normal: hair strands, pores, hide grain
const NORMAL = `
{
  float hh = 0., amp = 0., dz = length(vViewPosition), px = max(length(dFdx(vHP)), length(dFdy(vHP)));
  #define HF(f) (1. - smoothstep(.12, .42, px * f))
  if (hIs(2.) || hIs(10.)) { float w = fwidth(vSurf.y); hh = hN1(vSurf.y) + .5 * hN1(vSurf.y * 3.1 + 7.); amp = .0011 * (1. - smoothstep(.3, .9, w)); }
  else if (hIs(7.) && dz < 6.) { float u = vSurf.y / 12., c = abs(abs(u - .5) - .25) * 4.; hh = hN1((vSurf.z * 95. + (1. - c) * 16.) * 1.7) + 2. * smoothstep(.86, .97, c); amp = .0006 * (1. - smoothstep(.3, .9, fwidth(vSurf.z * 95.))); }
  else if (hIs(1.) && dz < 5.) { hh = hN3(vHP * 1100.) * .55 * HF(1100.) + hN3(vHP * 520.) * HF(520.) + .8 * hN3(vHP * 120.) * HF(120.); amp = .00016 * smoothstep(5., 1.2, dz); }
  else if (hIs(5.) && dz < 9.) { hh = hN3(vHP * 260.) * HF(260.) + .9 * hN3(vHP * 90.) * HF(90.); amp = .0005 * smoothstep(9., 2., dz); }
  else if (hIs(0.) && dz < 26.) { hh = hFold(vHP); amp = .013 * smoothstep(26., 12., dz); }
  if (amp > 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 gr = sign(det) * (dFdx(hh) * R1 + dFdy(hh) * R2) * amp; float gl = length(gr), mx = abs(det) * .9; if (gl > mx) gr *= mx / max(gl, 1e-12); vec3 nn = abs(det) * normal - gr; if (abs(det) > 1e-14 && dot(nn, nn) > 1e-26) { nn = normalize(nn); if (!any(isnan(nn))) normal = normalize(mix(normal, nn, smoothstep(.06, .25, abs(normalize(vViewPosition).x * normal.x + normalize(vViewPosition).y * normal.y + normalize(vViewPosition).z * normal.z)))); } }
}
`;
const cache = new Map();
/** cached by map + flash colour */
export function bodyMat(map, flash = null) {
  const k = map.uuid + (flash || ''); let m = cache.get(k); if (m) return m;
  if (!RM.SURFACES) { m = RM.mat({ color: '#ffffff', map, vertexColors: true, skinned: true, rim: .5, ...(flash ? { emissive: flash, emissiveIntensity: .8 } : {}) }); cache.set(k, m); return m; } // older material set without micro surfaces
  m = new THREE.MeshLambertMaterial({ color: '#ffffff', map, vertexColors: true }); if (flash) { m.emissive.set(flash); m.emissiveIntensity = .55; }
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 aSurf; varying vec3 vSurf, vHP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vHP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL); };
  m.customProgramCacheKey = () => 'human-body-1'; RM.patchToon(m, { skinned: true, map, rim: .4, sheen: .55, rough: .8, fragPars: PARS, colorCode: COLOR, key: 'human1' }); if (m.userData.toon?.uDet) { m.userData.toon.uDet.value.x = 1 / .048; m.userData.toon.uDet.value.y *= .75; } cache.set(k, m); return m;
}
