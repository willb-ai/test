// Coat, mane and tack of the horses in one draw call; the other animals use it too (no aKind attribute = all coat). aKind per vertex: 0 coat, 1 mane and tail, 2 woven tack, 3 leather, 4 hoof, eye, nostril.
// Everything is drawn from the bind position, so it stays on the animal when it moves; detail fades with distance before it can shimmer.
import * as THREE from 'three';
import { patchToon } from '../render/materials.js';
import { NOISE } from './body/glsl.js';
const PARS = NOISE + `varying float vKind; varying vec3 vBP; uniform float uTall; float hK, hHair, hCoat, hTack;
// short coat lies back along the barrel, down the neck, shoulder and legs: coordinates that are slow along the hair and fast across it
vec3 lay(vec3 p){ float leg = smoothstep(.98, .78, p.y), nk = smoothstep(.45, .7, p.z) * smoothstep(1.15, 1.35, p.y); vec3 a = vec3(p.x * 210., (p.y + .35 * p.z) * 210., p.z * 30.), b = vec3(p.x * 210., p.y * 30., p.z * 210.); return mix(a, b, max(leg, nk * .7)); }
float coatH(vec3 p){ return pN(lay(p)) * .6 + pN(lay(p) * .47 + 7.) * .4; }
float strand(vec3 p){ float s = p.z < -.7 ? p.x * 150. : p.z * 165. + p.y * 34.; return pN(vec3(s, p.y * 1.3, p.x * 70.)) * .6 + pN(vec3(s * 2.3, p.y * 2., p.z * 60.)) * .4; }
`;
const COLOR = `{
  hK = floor(vKind + .5); hCoat = step(hK, .5); hHair = step(.5, hK) * step(hK, 1.5); hTack = step(1.5, hK) * step(hK, 3.5); float dz = length(vViewPosition), nr = 1. - smoothstep(3.5, 13., dz), lu = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, lu * vec3(1.08, .99, .88), hTack > .5 ? .30 : .26) * (hTack > .5 ? .72 : .88); // sun-bleached, never a pure primary
  if (hCoat > .5) {
    float h = coatH(vBP), b = pN(vBP * 5.) * .6 + pN(vBP * 15.) * .4; diffuseColor.rgb *= (.90 + .22 * b) * mix(1., .76 + .48 * h, nr); tRough = .46 + .22 * b;
    float d = smoothstep(.85, .02, vBP.y / uTall) * (.35 + .65 * pN(vBP * vec3(26., 11., 26.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .175, .115), d * .55); tRough = mix(tRough, .95, d);
  } else if (hHair > .5) {
    float s = strand(vBP), nv = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (nv < (s - .34) * 1.5 * (1. - smoothstep(6., 16., dz))) discard; // the lock frays into strands where it turns away
    diffuseColor.rgb *= mix(1., .38 + 1.2 * s, 1. - smoothstep(6., 22., dz)); tRough = .42;
  } else if (hK < 2.5) { float w = sin(vBP.z * 900. + vBP.y * 250.) * sin(vBP.y * 900. + vBP.x * 500.), n = pN(vBP * 34.), m = pN(vBP * 9.); diffuseColor.rgb *= (.74 + .30 * n + .22 * m) * (1. + .16 * w * (1. - smoothstep(1.5, 5., dz))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .18, .12), .24 * smoothstep(.45, .8, m)); tRough = .92; }
  else if (hK < 3.5) { float n = pN(vBP * 46.), m = pN(vBP * 13.); diffuseColor.rgb *= .62 + .44 * n + .30 * m; tRough = .40 + .3 * m; }
  else tRough = .28;
}`;
const NORMAL = `{ vec3 P = vBP, B = vec3(0.); float dz = length(vViewPosition), e = .0016, nr = 1. - smoothstep(3., 12., dz);
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), R1 = cross(q1, normal), R2 = cross(normal, q0); float det = dot(q0, R1), h = 0.;
  if (hK < .5) h = coatH(P) * .0016 * nr + (pN(P * 11.) + .5 * pN(P * 24.)) * .0045; else if (hK < 1.5) h = strand(P) * .0035 * (1. - smoothstep(5., 18., dz)); else if (hK < 2.5) h = (pN(P * 60.) * .0016 + pN(P * 17.) * .005) * nr; else if (hK < 3.5) h = pN(P * 70.) * .0014 * nr;
  vec3 gr = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); normal = normalize(abs(det) * normal - clamp(gr, -abs(det), abs(det)) * .8); }`;
const LIGHT = `{ // hair throws its light along the lie of the coat, not at a point
  if (hCoat + hHair > .5) { vec3 T = hHair > .5 ? normalize((viewMatrix * vec4(0., -1., .12, 0.)).xyz) : normalize(cross(tN, normalize(cross((viewMatrix * vec4(0., -1., 0., 0.)).xyz, tN) + 1e-4))); vec3 H = normalize(tSunL + tV); float th = dot(T, H), s1 = pow(max(1. - th * th, 0.), hHair > .5 ? 26. : 9.), lit = clamp(tNL0 * 1.2 + .1, 0., 1.);
    tOut += tSunC * tShadow * lit * s1 * mix(vec3(.055), sqrt(max(tAlb, 0.)), .32) * (hHair > .5 ? .34 : .15); tOut += tAmb * pow(tFres, 3.) * mix(vec3(.10), tAlb, .5) * .55 * tHo; } }`;
/** a material per horse; the program is shared */
export function horseMaterial(tall = 1) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', NORMAL); }; m.customProgramCacheKey = () => 'horseN1';
  return patchToon(m, { skinned: true, surf: 'none', rough: .6, sheen: 0, rim: .35, key: 'horse2', uniforms: { uTall: { value: tall } }, vertexPars: 'attribute float aKind; varying float vKind; varying vec3 vBP;', vertexCode: 'vKind = aKind; vBP = position;\n', fragPars: PARS, colorCode: COLOR, lightCode: LIGHT });
}
