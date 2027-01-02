// Skin, eye and hair shading. All three sit on render/materials.js (same sun, shadows, sky, fog, AO hand-off) and replace only what flesh, cornea and hair do with the light.
import * as THREE from 'three';
import { patchToon } from '../../render/materials.js';
import { get } from './load.js';
import { G } from '../../core/ctx.js';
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

// ------------------------------------------------------------------ self shading: V(w) = c + b.w + w'Mw baked per vertex by tools/blender/light.py, turned with the bones, asked for every light
const SELF_V = 'attribute vec4 aSh0, aSh1, aSh2; varying vec4 vS0, vS1, vS2;', SELF_VC = `
{ mat3 R = normalMatrix;
#ifdef USE_SKINNING
  R = R * mat3(bindMatrixInverse) * mat3(skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * mat3(bindMatrix);
#endif
  R[0] = normalize(R[0]); R[1] = normalize(R[1]); R[2] = normalize(R[2]); vec4 a = aSh0 * 4., d = aSh1 * 4., o = aSh2 * 4.; mat3 M = mat3(d.x, o.x, o.z, o.x, d.y, o.y, o.z, o.y, d.z); M = R * M * transpose(R);
  vS0 = vec4(a.x, R * a.yzw); vS1 = vec4(M[0][0], M[1][1], M[2][2], aSh1.w); vS2 = vec4(M[0][1], M[1][2], M[0][2], aSh2.w); }`;
const SELF = `varying vec4 vS0, vS1, vS2;
float selfVis(vec3 l){ float v = vS0.x + dot(vS0.yzw, l) + dot(vS1.xyz, l * l) + 2. * (vS2.x * l.x * l.y + vS2.y * l.y * l.z + vS2.z * l.x * l.z); return .06 + .94 * smoothstep(.05, .88, v); }
`;
// ------------------------------------------------------------------ skin
const SKIN_PARS = NOISE + SELF + `
varying vec4 vMask; varying vec3 vHP; varying vec2 vDu; uniform vec3 uTone, uHairC, uBeardC, uLipC, uFlash; uniform vec4 uHairA, uDirtA; uniform sampler2D uMaskT, uPore; float pGloss, pThin, pPore, pOil; vec3 pCoat;
`;
// uHairA: scalp stubble, beard shadow, painted brow, flush   uDirtA: dirt, sweat, blood flush of exertion, gloss
const SKIN_COLOR = `
{
  float dz = length(vViewPosition); vec3 tex = diffuseColor.rgb; diffuseColor.rgb = tex * uTone; pThin = vMask.b; float gl = texture2D(normalMap, vMapUv).b; vec3 hm = vec3(0.);
  if (vMapUv.y > .3345) { vec2 hu = vec2(vMapUv.x, (vMapUv.y - .3345) / .6655); hm = texture2D(uMaskT, hu).rgb; }
  float n1 = pN(vHP * 46.), n2 = pN(vHP * 210.), n0 = pN(vHP * 19. + 3.), fn = 1. - smoothstep(.6, 2.2, dz), st = mix(.5, smoothstep(.15, .9, pN(vec3(vHP.x * 1500., vHP.y * 700., vHP.z * 1500.))), fn), cu = vS2.w, ao = clamp(vS1.w, 0., 1.), head = smoothstep(1.47, 1.51, vHP.y) * step(abs(vHP.x), .12), lip = smoothstep(.15, .8, vMask.r);
  float lm = dot(diffuseColor.rgb, vec3(.3, .59, .11)); pPore = texture2D(uPore, vDu * 42.).b;
  // three layers under the surface. Melanin: what the sun of a year on the road did to forehead, nose, cheekbones and nape; less of it under the jaw, in the sockets and the palms
  float out_ = smoothstep(.55, 1., ao) * (.55 + .45 * smoothstep(-.4, .6, cu)); diffuseColor.rgb *= mix(vec3(1.05, 1.06, 1.07), vec3(.93, .865, .80), out_ * (.35 + .5 * n0) * uSunB);
  // haemoglobin: nose, cheeks, ears, knuckles red; a cool, bloodless forehead and temples; blue-brown hollows round the eyes
  float fl = (vMask.g * (.45 + .75 * n1) + .35 * smoothstep(.25, .9, cu) * (1. - head)) * uHairA.w + uDirtA.z * (.3 + .7 * n1) * (.3 + vMask.g); diffuseColor.rgb *= mix(vec3(1.), vec3(1.04, .81, .78), clamp(fl, 0., 1.)); diffuseColor.rgb *= 1. + (n2 - .5) * vec3(.05, .075, .07) + (n1 - .5) * vec3(.03, .07, .08);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.80, .71, .74), (1. - smoothstep(.35, .80, ao)) * .75 * head);
  // veins: barely there, temples, neck and back of the hand
  float ve = abs(pN(vHP * vec3(34., 15., 34.) + n0 * 3.) - .5); diffuseColor.rgb *= mix(vec3(1.), vec3(.90, .985, 1.0), (1. - smoothstep(.0, .05, ve)) * .55 * fn * (1. - lip) * (1. - clamp(vMask.g, 0., 1.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uLipC * (.86 + .22 * n2), lip * .85);
  diffuseColor.rgb *= 1. - (1. - pPore) * .22 * fn;
  float sc = hm.r * uHairA.x; diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .42, uHairC * (.7 + .6 * st), smoothstep(.25, .9, sc)), sc * (.66 + .34 * st));
  float bd = hm.g * uHairA.y; diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(.60, .66, .74), uBeardC, .45), bd * (.35 + .75 * (1. - st)));
  diffuseColor.rgb = mix(diffuseColor.rgb, uHairC * .9, hm.b * uHairA.z * .85);
  // dust settles in creases and where nobody wipes it
  float dt = uDirtA.x * smoothstep(.30, .78, pN(vHP * 17.) * .6 + n2 * .28 + (1. - gl) * .28 + .12 * smoothstep(1.35, .1, vHP.y) - cu * .12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .135, .085) * (.5 + n1), dt * .55);
  // oil: forehead, nose, chin and the ridges shine, cheeks and neck are matt
  float oil = clamp(gl * 1.15 + .25 * smoothstep(.1, .8, cu) * head - .12, 0., 1.) * uDirtA.w * (1. - dt * .8) * (1. - .7 * max(sc, 0.)), sw = uDirtA.y * smoothstep(.35, .75, n1 * .6 + .4 * gl); pOil = oil + sw;
  tRough = clamp(.70 - .30 * oil - .24 * sw - .16 * lip + .10 * (n2 - .5) + .16 * (.5 - pPore), .22, .92); pGloss = .42 + .85 * oil + .9 * sw + .25 * lip; tDetK = 0.;
}
`;
// pores over the sculpted relief, in real millimetres
const SKIN_NORMAL = 'vec3 tGN2 = normal;' + NRM('1.25') + `
{ float dz = length(vViewPosition), k = (1. - smoothstep(.9, 3.4, dz)) * uPoreK * (1. - .8 * smoothstep(.15, .8, vMask.r)); if (k > .01) {
  vec2 m = texture2D(uPore, vDu * 42.).rg * 2. - 1.; m += (texture2D(uPore, vDu.yx * 17. + .37).rg * 2. - 1.) * .5; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDu), s1 = dFdy(vDu); vec3 q1p = cross(q1, tGN2), q0p = cross(tGN2, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float d2 = max(dot(T, T), dot(B, B)); normal = normalize(normal + (T * m.x + B * m.y) * (d2 == 0. ? 0. : inversesqrt(d2)) * k); } }
`;
const SKIN_LIGHT = `
{
  // flesh keeps its own hue: half the colour of a sunset, a red wall or an orange plain is held off the skin, as a film light would
  vec3 LW = vec3(.2126, .7152, .0722); vec3 sunC = mix(vec3(dot(tSunC, LW)) * vec3(1.10, .975, .86), tSunC, .66), amb0 = mix(vec3(dot(tAmb, LW)) * vec3(1.16, .97, .84), tAmb, .36);
  float lift = selfVis(tSunL), shd = tShadow * lift, ao = clamp(vS1.w, 0., 1.), cu = clamp(vS2.w, -1., 1.);
  // diffusion: red travels furthest, so it sees the smoothest normal, the widest terminator and the softest shadow
  vec3 w = vec3(.22, .105, .06) * (1. + .9 * pThin + .3 * max(cu, 0.)), Nr = normalize(mix(tGN2, tN, .30)), Ng = normalize(mix(tGN2, tN, .75)), nl = vec3(dot(Nr, tSunL), dot(Ng, tSunL), dot(tN, tSunL));
  vec3 sk = clamp((nl + w) / (1. + w), 0., 1.); sk *= mix(vec3(1.), sk, .30); vec3 ss = vec3(pow(shd, .80), shd, pow(shd, 1.08)); ss = mix(ss, ss * vec3(1.06, .95, .92), 4. * shd * (1. - shd) * .7); vec3 sun = sunC * sk * ss;
  // light that comes through: ears, nostrils, fingers
  float thin = clamp(pThin * 1.3 + .14 * max(cu, 0.) + .05 * tFres, 0., 1.4), back = pow(clamp(dot(-tV, tSunL) * .65 + .35, 0., 1.), 2.) * clamp(.45 - nl.x, 0., 1.); sun += sunC * vec3(1.05, .22, .075) * back * thin * mix(.30, 1., tShadow);
  // sky: bounced twice inside a hollow it comes out redder
  vec3 occ = pow(vec3(ao), vec3(.85, 1.15, 1.25)); vec3 amb = amb0 * occ * mix(vec3(1.), vec3(1.04, .99, .96), .8) * 1.22;
  // the reflector a cameraman would hold: a face turned from a low sun still gets some of it back, from where we stand
  amb += (sunC * .15 + vec3(.037, .033, .029)) * (.35 + .65 * clamp(dot(Ng, tV), 0., 1.)) * mix(.45, 1., ao);
  vec3 pt = vec3(0.), ps = vec3(0.); float a1 = tRough * tRough, a2 = min(1., a1 * 2.4);
  #if NUM_POINT_LIGHTS > 0
  { vec3 tL, tE; float tD, v;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    tL = pointLights[ i ].position + vViewPosition; tD = length( tL ); tL /= max( tD, 1e-3 ); tE = pointLights[ i ].color * ( getDistanceAttenuation( tD, pointLights[ i ].distance, pointLights[ i ].decay ) * RECIPROCAL_PI ); tE = mix( vec3( dot( tE, LW ) ) * vec3( 1.30, .97, .62 ), tE, .36 ); v = selfVis( tL );
    { vec3 k3 = clamp( ( vec3( dot( Nr, tL ), dot( Ng, tL ), dot( tN, tL ) ) + w * 1.3 ) / ( 1. + w * 1.3 ), 0., 1. ); pt += tE * k3 * vec3( pow( v, .7 ), v, v * v * .3 + v * .7 ); } ps += tE * v * ( .7 * min( toonGGX( tN, tV, tL, max( a1, .03 ) ), 9. ) + .5 * toonGGX( tN, tV, tL, a2 ) );
  }
  #pragma unroll_loop_end
  }
  #endif
  #if NUM_SPOT_LIGHTS > 0
  { vec3 tL, tE; float tD, v;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
    tL = spotLights[ i ].position + vViewPosition; tD = length( tL ); tL /= max( tD, 1e-3 ); tE = spotLights[ i ].color * ( getDistanceAttenuation( tD, spotLights[ i ].distance, spotLights[ i ].decay ) * getSpotAttenuation( spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, dot( tL, spotLights[ i ].direction ) ) * RECIPROCAL_PI ); tE = mix( vec3( dot( tE, LW ) ), tE, .7 ); v = selfVis( tL );
    { vec3 k3 = clamp( ( vec3( dot( Nr, tL ), dot( Ng, tL ), dot( tN, tL ) ) + w ) / ( 1. + w ), 0., 1. ); pt += tE * k3 * v; pt += tE * vec3( 1.05, .22, .08 ) * pThin * pow( clamp( dot( -tV, tL ), 0., 1. ), 3. ) * .5; } ps += tE * v * ( .7 * min( toonGGX( tN, tV, tL, max( a1, .03 ) ), 9. ) + .5 * toonGGX( tN, tV, tL, a2 ) );
  }
  #pragma unroll_loop_end
  }
  #endif
  float cav = clamp(.5 + .5 * dot(tN, tGN2), 0., 1.); cav = mix(1., smoothstep(.80, 1., cav), .45) * mix(1., .55 + .45 * pPore, 1. - smoothstep(.8, 2.6, length(vViewPosition)));
  tOut = tAlb * (sun + amb + pt * .94) * mix(1., cav, .5);
  // oil film: a tight lobe riding on a broad one
  float f5 = toonF5(clamp(dot(tV, normalize(tSunL + tV)), 0., 1.)), g = .62 * min(toonGGX(tN, tV, tSunL, max(a1, .03)), 10.) + .55 * min(toonGGX(tN, tV, tSunL, a2), 8.);
  vec3 sp = sunC * g * shd * (.028 + .45 * f5) + ps * .030; sp += mix(amb0 * .9, toonSky(tRw, tRough), .7) * (.026 + .5 * toonF5(tNV) * (1. - tRough * .75)) * tHo * ao * ao * mix(.45, 1., tShadow);
  // vellus hair catches grazing light
  sp += tAlb * pow(tFres, 3.5) * .30 * ao * (amb0 + sunC * shd * clamp(.4 + .6 * nl.x, 0., 1.) * .5 + pt * .3);
  tOut += sp * pGloss * cav; tOut += uFlash; tSunPart = dot(tAlb * sun + sp * .5, vec3(.33));
}
tSunPart = clamp(tSunPart / max(dot(tOut, vec3(.33)), 1e-4), 0., 1.);
`;
// painters pick skin too orange: measured skin never has red more than about 3.3 times its blue (linear), even dark skin. Hue and value stay, excess chroma goes
const fleshy = c => { const L = c.r * .2126 + c.g * .7152 + c.b * .0722, r = c.r / Math.max(c.b, 1e-4), lim = 2.1 + 1.3 * Math.min(1, Math.max(0, (.34 - L) / .26)); if (r <= lim) return c; const k = Math.min(1, L * (lim - 1) / Math.max(1e-4, (c.r - L) + lim * (L - c.b))); return c.setRGB(L + (c.r - L) * k, L + (c.g - L) * k, L + (c.b - L) * k); };
/** o: skin sheet id, age 'young'|'mid'|'old', tone, hairColor, beardColor, scalp, beardShade, brow, flush, lip, dirt, sweat, gloss, bump, sunburn (0..1 how much the sun has worked on the ridges) */
export function skinMaterial(o) {
  const m = new THREE.MeshLambertMaterial({ map: get('skin_' + o.sheet + '.webp'), normalMap: get('skinn_' + o.relief + '.webp') }); m.normalScale.setScalar(o.bump ?? 1); withNormals(m, SKIN_NORMAL);
  const tone = fleshy(C(o.tone || '#c69a7c')); if (/^(an|f_an)/.test(o.sheet)) tone.multiply(new THREE.Color().setRGB(.84, .80, .68)); // highland bronze: deeper and browner than the European sheets' balance gives
  const u = m.userData.u = { uTone: U(new THREE.Color(tone.r / MEAN.r, tone.g / MEAN.g, tone.b / MEAN.b)), uHairC: U(C(o.hairColor || '#2a1d17').multiplyScalar(.9)), uBeardC: U(C(o.beardColor || o.hairColor || '#2a1d17')), uLipC: U(C(o.lip || '#e2a8a0')), uFlash: U(new THREE.Color(0, 0, 0)), uHairA: U(new THREE.Vector4(o.scalp ?? .9, o.beardShade ?? 0, o.brow ?? 0, o.flush ?? .55)), uDirtA: U(new THREE.Vector4(o.dirt ?? .12, o.sweat ?? .15, 0, o.gloss ?? 1)), uMaskT: U(get('mask.webp')), uPore: U(get('skinp.webp')), uSunB: U(o.sunburn ?? .8), uPoreK: U(o.pores ?? { young: .36, mid: .50, old: .62 }[o.relief] ?? .5) };
  return patchToon(m, { skin: true, skinned: true, surf: 'none', rim: .15, vertexPars: SELF_V + 'attribute vec4 aMask; attribute vec2 aDu; varying vec4 vMask; varying vec3 vHP; varying vec2 vDu;', vertexCode: 'vMask = aMask; vHP = position; vDu = aDu;' + SELF_VC, fragPars: SKIN_PARS.replace('uniform vec3 uTone', 'uniform float uSunB, uPoreK; uniform vec3 uTone'), colorCode: SKIN_COLOR, lightCode: SKIN_LIGHT, uniforms: u, key: 'skin9' });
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
  float inn = -side * p.x, car = smoothstep(.66, .84, inn + .10 * vn - .25 * max(p.y, 0.)); scl = mix(scl, scl * vec3(.98, .66, .60), .55 * smoothstep(.30, .80, abs(p.x))); scl = mix(scl, vec3(.42, .17, .135), car); // pink toward the corners, the caruncle in the inner one
  scl *= mix(vec3(1.), vec3(.74, .58, .54), 1. - smoothstep(.0, .13, min(uLids.x - p.y, p.y - uLids.y) + .02)); // blood of the lid margin shines through the wet edge
  diffuseColor.rgb = mix(scl, ir, 1. - smoothstep(.93, 1.07, r)); 
  // the lids, lashes and socket keep the ball in soft shadow; its top edge is darkest
  float up = smoothstep(uLids.x + .02, uLids.x - .44, p.y), lo = smoothstep(uLids.y - .06, uLids.y + .20, p.y), co = smoothstep(.98, .42, abs(p.x)); eAO = (.16 + .84 * up) * (.5 + .5 * lo) * (.26 + .74 * co); diffuseColor.rgb *= .30 + .70 * eAO; diffuseColor.rgb *= mix(1., 1.45, eCor);
  tRough = mix(.30, .05, eCor); tDetK = 0.;
}
`;
const EYE_LIGHT = `
{ { vec3 LW = vec3(.2126, .7152, .0722); tSunC = mix(vec3(dot(tSunC, LW)), tSunC, .5); tAmb = mix(vec3(dot(tAmb, LW)), tAmb, .5); tPt = mix(vec3(dot(tPt, LW)), tPt, .6); }
  // matte part is lit by the eyeball's own round normal, the film by the cornea
  vec3 B = normalize(mix(tN, normalize(vEX) * vEye.x + normalize(vEY) * vEye.y + normalize(vEZ) * max(vEye.z, .05), .999)); float nl = dot(B, tSunL); vec3 w = vec3(.35, .24, .2), sk = clamp((nl + w) / (1. + w), 0., 1.);
  float caust = eCor * clamp(.75 - .9 * dot(vec2(dot(tSunL, normalize(vEX)), dot(tSunL, normalize(vEY))), vEye.xy) * 1.6, .35, 1.7);
  tOut = tAlb * (tSunC * sk * mix(tShadow, 1., .08) * mix(1., caust, eCor) * mix(.5, 1., eAO) + tAmb * 1.15 * (.4 + .6 * eAO) + tPt * .9);
  float F = .025 + .75 * toonF5(tNV) * .6; vec3 sky = toonSky(tRw, .12) + tAmb * 2.2 * smoothstep(.10, .55, tRw.y) * (.6 + .4 * smoothstep(-.3, .5, tRw.x * .7 + .2)); // a window of sky always lives in the upper half of an eye
  float vis = smoothstep(.02, .5, eAO); tOut += (sky * F * 1.5 * mix(.5, 1., tShadow) + tSunC * (min(toonGGX(tN, tV, tSunL, .012), 60.) * .05 + min(toonGGX(tN, tV, tSunL, .06), 20.) * .02) * tShadow + tPtSpec * .09) * uEyeA.w * vis;
  // one clean catchlight high on the cornea: the thing that makes an eye look alive
  { vec3 rv = reflect(-tV, normalize(mix(B, tN, .6))); float kx = dot(rv, normalize(vec3(-.40, .46, .79))), k2 = dot(rv, normalize(vec3(.55, .2, .8))); tOut += (vec3(.085, .088, .095) + tAmb * 5.5 + tSunC * .16 * mix(.35, 1., tShadow) + tPt * 2.5) * (smoothstep(.962, .985, kx) + .10 * smoothstep(.93, .99, k2)) * eCor * smoothstep(.0, .12, eAO) * uEyeA.w * .60; }
  // tear line along the lower lid
  float tl = exp(-pow((vEye.y - uLids.y - .035) / .035, 2.)) * (1. - .5 * eCor); tOut += (tAmb * 1.2 + tSunC * tShadow * .35 + tPt * .4) * tl * .20 * uEyeA.w; tOut += uFlash; tSunPart = .3;
}
`;
export function eyeMaterial(o = {}) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }), ir = C(o.iris || '#4a2c16'); const u = m.userData.u = { uIris: U(ir), uIris2: U(o.iris2 ? C(o.iris2) : ir.clone().lerp(new THREE.Color(.42, .22, .07), .45).multiplyScalar(1.25)), uSclera: U(C(o.sclera || '#cfc4ba')), uFlash: U(new THREE.Color(0, 0, 0)), uEyeA: U(new THREE.Vector4(o.irisR ?? .47, o.pupil ?? .36, o.red ?? .35, o.wet ?? 1)), uLids: U(new THREE.Vector2(.45, -.42)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .2, rim: 0, vertexPars: EYE_V, vertexCode: EYE_VC, fragPars: EYE_PARS, colorCode: EYE_COLOR, lightCode: EYE_LIGHT, uniforms: u, key: 'eye6' });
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
  vec4 h = texture2D(map, vMapUv); vec2 dxy = fwidth(vMapUv) * vec2(textureSize(map, 0)); float mip = clamp(log2(max(dxy.x, dxy.y)), 0., 5.), cov = min(1., h.g * (1.05 + mip * .15)); hS = h.r; hD = h.b;
  // every strand keeps its own shade close up; from afar they average out
  float sv = mix(h.r, .5, min(1., mip * .12)); diffuseColor = vec4(vColor.rgb * (.30 + 1.35 * sv), cov);
  tRough = .42; tDetK = 0.; tSheenW = 0.;
  #ifdef HAIR_SOFT
  if (cov > .55 || cov < .02) discard; diffuseColor.a = smoothstep(.0, .55, cov) * .97;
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
  vec3 tint = tAlb / max(max(tAlb.r, max(tAlb.g, tAlb.b)), .02), sun = tSunC * tShadow; float occ = mix(1., .45 + .55 * hS, .8) * (.62 + .38 * uHairK.y) * mix(.38, 1., smoothstep(.0, .42, hD)); { vec3 LW = vec3(.2126, .7152, .0722); tAmb = mix(vec3(dot(tAmb, LW)), tAmb, .6); sun = mix(vec3(dot(sun, LW)), sun, .7); tPt = mix(vec3(dot(tPt, LW)), tPt, .7); }
  tOut = tAlb * (sun * wr * 1.05 + tAmb * 1.15 + tPt) * occ; tOut += sun * smoothstep(-.25, .5, nl) * (vec3(.055) * pow(s1, 110.) * uHairK.x + tint * .11 * pow(s2, 26.) * uHairK.x + tint * .03 * pow(s2, 7.)) * occ;
  float b = pow(clamp(dot(-tV, tSunL), 0., 1.), 4.); tOut += sun * tint * (.02 + tAlb) * b * 1.4 * (.3 + .7 * tFres); tOut += tint * toonSky(reflect(-tV, normalize(tN + T * .3)), .55) * .030 * occ * uHairK.x; tOut += tPt * tint * .10 * pow(tFres, 2.); tOut += uFlash; tSunPart = dot(tAlb * sun * wr, vec3(.33));
}
tSunPart = clamp(tSunPart / max(dot(tOut, vec3(.33)), 1e-4), 0., 1.);
`;
export function hairMaterial({ soft = false, gloss = 1, map = null, all = false } = {}) {
  const t = map || get('hair.webp'), m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: soft ? 0 : .55, transparent: soft, depthWrite: !soft }); if (!soft && G.quality > 1) m.alphaToCoverage = true; if (soft) m.defines = all ? { HAIR_ALL: 1 } : { HAIR_SOFT: 1 };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', ''); }; m.customProgramCacheKey = () => 'hairN' + soft;
  const u = m.userData.u = { uFlash: U(new THREE.Color(0, 0, 0)), uHairK: U(new THREE.Vector4(gloss, 1, 0, 0)) };
  return patchToon(m, { skinned: true, surf: 'none', rough: .45, sheen: 0, rim: .25, vertexPars: 'varying vec3 vHP;', vertexCode: 'vHP = position;', fragPars: HAIR_PARS, colorCode: HAIR_COLOR, lightCode: HAIR_LIGHT, uniforms: u, key: 'hair7' + soft + all });
}
let depth = null; export const hairDepth = () => depth ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: get('hair.webp'), alphaTest: .3 });
