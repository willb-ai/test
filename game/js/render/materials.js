// The look of the whole game: one physically based lighting model shared by every mesh. See docs/ENGINE.md and DIRECTION "LOOK V2".
// Optional Gallo light study via ?look=paint. Normal builds compile a constant zero.
//
// mat(opts)            cached material (MeshLambertMaterial underneath, so every three.js feature still works)
// patchToon(m, opts)   give any LIT three material (Lambert/Phong/Standard/Toon) the same light, sky reflection, micro surface and fog
// patchCinematic(t, o) scanned MeshStandard/PhysicalMaterial or a whole GLB scene: same light, shadows, sky reflection, fog and grading, keeping its own PBR maps (details at the function)
// U                    shared uniforms, reference them from custom shaders (values are updated by sky/pipeline)
// GLSL.noise/.fog/.ramp  snippets for hand-written ShaderMaterials; toonUniforms() merges the uniforms they need
// tex.get(name,opts)   cached procedural textures with matching normal + roughness (see textures.js)
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { tex, detailArray } from './textures.js';
export { tex };
const v3 = (r, g, b) => ({ value: new THREE.Vector3(r, g, b) }), col = h => ({ value: new THREE.Color(h) });
// ---------------------------------------------------------------- shared uniforms
const noiseTex = makeNoise();
const painted = new URLSearchParams(globalThis.location?.search).get('look') === 'paint';
export const U = {
  time: { value: 0 }, wind: { value: new THREE.Vector2(1, 0.3) },   // wind: direction * strength (xz)
  sunDir: v3(0.5, 0.7, 0.4), sunColor: col('#fff3dc'),              // world direction TO the light, linear colour incl. intensity
  skyZenith: col('#1b63c9'), skyMid: col('#4fa4ea'), skyHorizon: col('#bfe4fb'), skyGlow: col('#ffe9b8'), skyGround: col('#8c8468'),
  fogColor: col('#bfe4fb'), fogAerial: col('#6fb2ee'), fogNear: { value: 60 }, fogFar: { value: 2600 }, fogHeight: { value: 0 }, fogMax: { value: 1 }, // fogHeight>0: valley mist up to that y
  shadowTint: col('#6f78d8'), cloudShadow: { value: 0.35 }, cloudOff: { value: new THREE.Vector2() },
  player: v3(0, -999, 0), ink: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, snow: { value: 0 }, noise: { value: noiseTex },
  flash: { value: 0 }, illustration: { value: 0 },
  // LOOK V2. env: small cube of the sky (mips = roughness), envK its strength; glowDir/ambGlow: horizontal sun-side fill; bounce: light thrown up by the ground
  env: { value: null }, envK: { value: 1 }, ambGlow: col('#000'), bounce: col('#000'), dust: { value: new THREE.Vector3(0, 30, 0) }, // dust: density per metre, scale height, base y
  shadowFit: { value: new THREE.Vector4(52, 528, 480, 1364) }, sunSoft: { value: 0.03 }, person: { value: 1 }, // person: strength of the fill that follows people (pipeline raises it in drowned grades); metres covered / depth range of both cascades; sun angular radius for penumbrae
};
const SHARED = ['illustration', 'time', 'wind', 'sunDir', 'sunColor', 'skyZenith', 'skyMid', 'skyHorizon', 'skyGlow', 'skyGround', 'fogColor', 'fogAerial', 'fogNear', 'fogFar', 'fogHeight', 'fogMax', 'shadowTint', 'cloudShadow', 'cloudOff', 'player', 'ink', 'night', 'wet', 'snow', 'noise', 'env', 'envK', 'ambGlow', 'bounce', 'dust', 'shadowFit', 'sunSoft', 'person'];
const uname = k => 'u' + k[0].toUpperCase() + k.slice(1);
/** uniforms object for a ShaderMaterial that uses GLSL.* : {...toonUniforms(), mine:{value}} */
export function toonUniforms(extra = {}) { const o = {}; for (const k of SHARED) o[uname(k)] = U[k]; return Object.assign(o, extra); }
function makeNoise() {
  // 128^2 tiling value noise: R soft fbm, G another fbm, B fine grain
  const n = 128, d = new Uint8Array(n * n * 4); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, L = [];
  for (let k = 0; k < 2; k++) { const a = []; for (let o = 0; o < 5; o++) { const p = 4 << o, g = new Float32Array(p * p); for (let i = 0; i < p * p; i++) g[i] = R(); a.push([p, g]); } L.push(a); }
  const at = (a, x, y) => { let v = 0, w = 0.5; for (const [p, g] of a) { const fx = x * p, fy = y * p, i = fx | 0, j = fy | 0; let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const i1 = (i + 1) % p, j1 = (j + 1) % p; v += w * ((g[j * p + i] * (1 - u) + g[j * p + i1] * u) * (1 - t) + (g[j1 * p + i] * (1 - u) + g[j1 * p + i1] * u) * t); w *= 0.5; } return v / 0.96875; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = at(L[0], x / n, y / n) * 255; d[i + 1] = at(L[1], x / n, y / n) * 255; d[i + 2] = R() * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// ---------------------------------------------------------------- GLSL library
const DECL = `
${painted ? 'uniform float uIllustration;' : 'const float uIllustration = 0.;'}
uniform float uTime, uFogNear, uFogFar, uFogHeight, uFogMax, uCloudShadow, uInk, uNight, uWet, uSnow, uEnvK, uSunSoft, uPerson;
uniform vec2 uWind, uCloudOff; uniform vec3 uSunDir, uSunColor, uSkyZenith, uSkyMid, uSkyHorizon, uSkyGlow, uSkyGround, uFogColor, uFogAerial, uShadowTint, uPlayer, uAmbGlow, uBounce, uDust; uniform vec4 uShadowFit; uniform sampler2D uNoise; uniform samplerCube uEnv;
`;
export function updateIllustration() {
  U.illustration.value = painted && G.L?.def?.meta?.id === 'gallo' ? 1 : 0;
}
export const GLSL = {
  uniforms: DECL,
  // toonRamp(N.L) is now plain Lambert; toonBand stays a soft threshold
  ramp: `
float toonBand(float e, float w, float x){ return smoothstep(e - w, e + w, x); }
float toonRamp(float nl){ return clamp(nl, 0., 1.); }
// sky radiance in a world direction, blurred by roughness 0..1
vec3 toonSky(vec3 rd, float rough){ return textureLod(uEnv, rd, rough * 5.2).rgb * uEnvK; }
// GGX lobe incl. N.L (multiply by light colour / PI and by F). a = roughness^2
float toonGGX(vec3 N, vec3 V, vec3 L, float a){
  float nl = clamp(dot(N, L), 0., 1.); if (nl <= 0.) return 0.; vec3 H = normalize(L + V); float nh = clamp(dot(N, H), 0., 1.), nv = clamp(dot(N, V), 0., 1.) + 1e-3, a2 = a * a, d = (nh * a2 - nh) * nh + 1.0000001;
  return min(a2 / (d * d), 2000.) * .5 / mix(2. * nl * nv, nl + nv, a) * nl; }
float toonF5(float x){ x = clamp(1. - x, 0., 1.); float q = x * x; return q * q * x; }
`,
  // vec3 toonFog(vec3 colour, vec3 worldPos): aerial perspective + a height layer of dust, lit from the sun's side
  fog: `
vec3 toonFogCol(vec3 rd, float f){
  float s = max(dot(rd, uSunDir), 0.);
  vec3 far_ = mix(uFogColor, uSkyGlow, clamp(.55 * pow(s, 10.) + .38 * s * s * s, 0., 1.)) * (1. + .55 * pow(s, 24.));
  return mix(mix(uFogAerial, uSkyGlow, .35 * s * s * s), far_, smoothstep(.12, .95, f));
}
float toonDust(vec3 rd, float L){
  if (uDust.x <= 0.) return 0.; float k = 1. / uDust.y, a = uDust.x * exp(clamp(-(cameraPosition.y - uDust.z) * k, -6., 1.5)), t = rd.y * k;
  return a * (abs(t * L) > 1e-3 ? (1. - exp(min(-L * t, 9.))) / t : L);
}
float toonFogAmt(vec3 wp, vec3 d, float L){
  float x = max(0., L - uFogNear) / max(1., uFogFar - uFogNear), f = 1. - exp(-x * (1.05 + 1.8 * x));
  f = mix(f, 1., smoothstep(.8, 1.25, x));
  if (uFogHeight > 0.) { float h = exp(-max(0., wp.y) / uFogHeight * 2.3); f = max(f, h * (1. - exp(-L * .018)) * .85); }
  f = 1. - (1. - f) * exp(-toonDust(d, L)); return min(f, uFogMax);
}
vec3 toonFog(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition; float L = length(d); d /= max(L, 1e-3); float f = toonFogAmt(wp, d, L);
  return mix(c, toonFogCol(d, f), f);
}
`,
  // float toonCloudShade(vec3 worldPos): 0..1 sunlight factor from drifting cloud shadows
  cloud: `
float toonCloudShade(vec3 wp){
  vec2 p = (wp.xz + uSunDir.xz / max(.25, uSunDir.y) * (120. - wp.y)) * .0007 + uCloudOff;
  float n = texture2D(uNoise, p).r * .68 + texture2D(uNoise, p * 2.7 + .37).g * .32;
  return 1. - uCloudShadow * smoothstep(.42, .66, n);
}
`,
};
GLSL.all = GLSL.uniforms + '\n#ifndef TOON_STEPS\n#define TOON_STEPS 3\n#endif\n' + GLSL.ramp + GLSL.fog + GLSL.cloud;
// ---- soft shadows: blocker search + rotated disc, so contact edges are crisp and far edges melt
const SHADOW = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined( TOON_NOSHADOW )
float tTap(sampler2D m, vec2 uv, float z){ return step(z, unpackRGBAToDepth(texture2D(m, uv))); }
float toonShadow(sampler2D m, vec3 c, float wide, float range, float texel, float n){
  #ifdef TOON_FINE
  float rmin = texel * 1.9;
  #else
  float rmin = texel * 1.1;
  #endif
 
#if TOON_Q == 0
  float s = 0.; for (int i = 0; i < 5; i++) { float f = (float(i) + .5) / 5., a = (n + float(i) * .381966) * 6.28319; s += tTap(m, c.xy + vec2(cos(a), sin(a)) * sqrt(f) * texel * 2., c.z); } return s / 5.;
#else
  float R = max(rmin * 2., .55 / wide), zb = 0., nb = 0.;
  for (int i = 0; i < TOON_NB; i++) { float f = (float(i) + .5) / float(TOON_NB), a = (n + float(i) * .381966) * 6.28319, d = unpackRGBAToDepth(texture2D(m, c.xy + vec2(cos(a), sin(a)) * f * R)); if (d < c.z) { zb += d; nb += 1.; } }
  if (nb < .5) return 1.; zb /= nb;
  float r = clamp((c.z - zb) * range * uSunSoft * 1.6 / wide, rmin, R), s = 0.;
  for (int i = 0; i < TOON_NS; i++) { float f = (float(i) + .5) / float(TOON_NS), a = (n + float(i) * .381966) * 6.28319; s += tTap(m, c.xy + vec2(cos(a), sin(a)) * sqrt(f) * r, c.z - r * wide * .35 / range); }
  return mix(1., s / float(TOON_NS), smoothstep(0., float(TOON_NB) * .28, nb)); // a lone tap that grazes something is no shadow: this used to show as dots on cloth and cheeks
#endif
}
#endif
`;
// ---- micro surface: triplanar height-gradient library (stone, cloth, steel, skin, wood, sand, hide, hammered) in object space, so it sticks to skinned and instanced things
const DETAIL = `
#ifdef TOON_DETAIL
uniform mediump sampler2DArray uDetail; uniform vec4 uDet; uniform float uDetK; varying vec3 vTDP, vTDN;
vec4 tTri(vec3 P, vec3 W, float lod, out vec3 g){
  vec4 s = vec4(0.); g = vec3(0.); vec4 a; const float LY = float(TOON_DETAIL);
  if (W.x > .04) { a = textureLod(uDetail, vec3(P.zy, LY), lod); s += a * W.x; g += W.x * vec3(0., a.g - .5, a.r - .5); }
  if (W.y > .04) { a = textureLod(uDetail, vec3(P.xz, LY), lod); s += a * W.y; g += W.y * vec3(a.r - .5, 0., a.g - .5); }
  if (W.z > .04) { a = textureLod(uDetail, vec3(P.xy, LY), lod); s += a * W.z; g += W.z * vec3(a.r - .5, a.g - .5, 0.); }
  return s / (W.x * step(.04, W.x) + W.y * step(.04, W.y) + W.z * step(.04, W.z));
}
#endif
`;
const LIGHTS = `
vec3 tN = normalize(normal), tV = normalize(vViewPosition), tGN = tN;
vec3 tUp = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
vec3 tWP = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
vec3 tWN = (vec4(tN, 0.) * viewMatrix).xyz;
vec3 tAlb = diffuseColor.rgb; float tDist = length(vViewPosition), tAO = 1.;
#ifdef TOON_STD
#ifdef USE_CLEARCOAT
vec3 geometryClearcoatNormal = clearcoatNormal, geometryViewDir = tV; // three's own clearcoat lines still reference these
#endif
tRough = clamp(roughnessFactor + tRough - uRough, .04, 1.); float tMet = clamp(metalnessFactor, 0., 1.);
#ifdef USE_SHEEN
tSheenW = max(tSheenW, .8 * max(material.sheenColor.r, max(material.sheenColor.g, material.sheenColor.b)));
#endif
#endif
#ifdef USE_AOMAP
tAO *= mix(1., texture2D(aoMap, vAoMapUv).r, aoMapIntensity);
#endif
#if defined( TOON_NRM ) && defined( USE_NORMALMAP )
{ float nr = texture2D( normalMap, vNormalMapUv ).a; tRough = clamp(tRough * (.55 + .9 * nr), .05, 1.); }
#endif
#ifdef TOON_BODY
{ // people are one mesh: tell skin from cloth by its colour unless colorCode set tSkinW itself
  if (tSkinW < 0.) { float M_ = max(tAlb.r, 1e-3), g_ = tAlb.g / M_, b_ = tAlb.b / M_; tSkinW = smoothstep(.10, .03, abs(g_ - .44 - .22 * M_)) * smoothstep(.16, .06, abs(b_ - .62 * g_)) * smoothstep(.03, .09, M_); }
  tRough = mix(tRough, .50, tSkinW); tSheenW *= 1. - tSkinW; tDetK *= 1. - .8 * tSkinW;
}
#endif
#ifdef TOON_DETAIL
{
  tDetK *= 1. - .82 * uIllustration;
  vec3 P = vTDP * uDet.x, W = pow(abs(normalize(vTDN + 1e-4)), vec3(5.)); W /= W.x + W.y + W.z; vec3 dx = dFdx(vTDP), dy = dFdy(vTDP), g = vec3(0.), g1;
  float px = log2(max(1e-4, max(length(dx), length(dy)) * uDet.x * 256.)), k = uDet.y * uDetK * tDetK, fA = 1. - smoothstep(10., 34., tDist), fB = 1. - smoothstep(70., 190., tDist); vec4 q = vec4(.5);
  #if TOON_Q > 0
  if (fB > .01) { q = tTri(P * .173 + .37, W, max(0., px - 2.9), g1); g += g1 * k * .75 * fB; q = mix(vec4(.5), q, fB); }
  #endif
  if (fA > .01) { vec4 b = tTri(P, W, max(0., px - .35), g1); g += g1 * k * fA; q = mix(q, b, .62 * fA); }
  float h = (q.b - .5) * 2.; tAlb *= 1. + h * uDet.z * uDetK * tDetK; tAO *= clamp(1. + min(h, 0.) * .55 * tDetK, .3, 1.); tRough = clamp(tRough + (q.a - .5) * uDet.w * uDetK, .05, 1.);
  // Mikkelsen: tilt the view normal by a height gradient known in object space
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, tN), R2 = cross(tN, sx); float det = dot(sx, R1);
  tN = normalize(abs(det) * tN * 1.0001 - sign(det) * (dot(g, dx) * R1 + dot(g, dy) * R2)); if (!(dot(tN, tN) > .5 && dot(tN, tN) < 1.5)) tN = tGN;
}
#endif
#ifndef TOON_MOVES
{ // large, slow drift of value, warmth and gloss in world space: no surface is ever one flat colour and repeats are broken up
  vec2 pp = abs(tWN.y) > .6 ? tWP.xz : vec2(tWP.x + tWP.z, tWP.y * 1.3);
  vec3 pn = texture2D(uNoise, pp * .021).rgb * .5 + texture2D(uNoise, pp * .17 + .3).rgb * .32 + texture2D(uNoise, pp * .9 + .6).rgb * .18;
  float pa = .12 + uPaint * .8, pv = (pn.r - .5) * 2.4 * pa; tAlb *= 1. + pv; tAlb = mix(tAlb, tAlb * vec3(1.14, 1.0, .80), clamp((pn.g - .42) * 3., 0., 1.) * pa); tRough = clamp(tRough + (pn.g - .5) * .35, .05, 1.);
  float sw = 1. - smoothstep(.25, .6, abs(tWN.y)), st = texture2D(uNoise, vec2((tWP.x + tWP.z) * .19, tWP.y * .013)).r; tAlb *= 1. - sw * smoothstep(.5, .72, st) * .30 * pa * 2.; // rain streaks
}
#endif
#ifdef TOON_WEATHER
{
  float wn = texture2D(uNoise, tWP.xz * .11).r;
  float sn = smoothstep(.35, .6, tWN.y * .9 + (wn - .5) * .5) * uSnow; tAlb = mix(tAlb, vec3(.80, .86, .94), sn); tRough = mix(tRough, .7, sn);
  float we = uWet * (1. - .64 * uIllustration) * (1. - .35 * wn); tAlb *= 1. - .38 * we; tRough = mix(tRough, .16 + .3 * wn, we * (.45 + .55 * clamp(tWN.y, 0., 1.)) * .85); if (tWN.y > .8) tN = normalize(mix(tN, tGN, we * .7));
}
#endif
// Keep the silhouette and suppress small highlights inside the painted planes.
if (uIllustration > .5) tN = normalize(mix(tN, tGN, .68));
tRough = mix(tRough, .62, .48 * uIllustration);
tWN = (vec4(tN, 0.) * viewMatrix).xyz;
float tNup = dot(tN, tUp), tNV = clamp(dot(tN, tV), 0., 1.);
{ vec3 nx = dFdx(tN), ny = dFdy(tN); float kv = min(.22, .35 * (dot(nx, nx) + dot(ny, ny))); float a_ = tRough * tRough; tRough = sqrt(sqrt(clamp(a_ * a_ + kv, 0., 1.))); if (!(tRough >= 0.)) tRough = uRough; } // calm sparkle
float tA = max(tRough * tRough, .012);
vec3 tAmb = ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
#pragma unroll_loop_start
for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) { tAmb += getHemisphereLightIrradiance( hemisphereLights[ i ], tN ); }
#pragma unroll_loop_end
#endif
tAmb *= RECIPROCAL_PI;
{ // the sky is not a dome of one colour: a warm side toward the sun, and the lit ground throws its colour upward
  float gs = .5 + .5 * dot(tWN, normalize(vec3(uSunDir.x, .12, uSunDir.z))); tAmb = tAmb * (.66 + .34 * gs) + uAmbGlow * gs * gs * gs + uBounce * pow(clamp(.5 - .5 * tWN.y, 0., 1.), 1.4);
}
vec3 tDir = vec3(0.), tSunL = tUp, tSunC = vec3(0.), tPt = vec3(0.), tPtSpec = vec3(0.), tSpec = vec3(0.); float tLit = 0., tShadow = 1., tNL0 = 0.;
#if NUM_DIR_LIGHTS > 0
{
  float tR, tNL; vec3 tC; float tS;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    tNL = dot( tN, directionalLights[ i ].direction ); tR = clamp( tNL, 0., 1. ); tC = directionalLights[ i ].color * RECIPROCAL_PI; tS = 1.;
    #if UNROLLED_LOOP_INDEX == 0
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined( TOON_NOSHADOW )
      if ( receiveShadow ) {
        vec3 tc = vDirectionalShadowCoord[ 0 ].xyz; vec2 te = abs( tc.xy - .5 ) * 2.; float tw = smoothstep( .80, .96, max( te.x, te.y ) ); if ( tc.z > 1. || tc.z < 0. ) tw = 1.;
        float tn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); tc.z += directionalLightShadows[ 0 ].shadowBias;
        #ifdef TOON_FINE
        tc.z -= uShadowFit.x / directionalLightShadows[ 0 ].shadowMapSize.x * ( .6 + .75 * min( 2.6, sqrt( max( 0., 1. - tNL * tNL ) ) / max( tNL, .1 ) ) ) / uShadowFit.y; // faces and folds are finer than a shadow texel: they shade themselves by their normals, the map only brings what falls on them from outside
        #endif

        if ( tw < 1. ) tS = toonShadow( directionalShadowMap[ 0 ], tc, uShadowFit.x, uShadowFit.y, 1. / directionalLightShadows[ 0 ].shadowMapSize.x, tn );
        #if NUM_DIR_LIGHT_SHADOWS > 1
        if ( tw > 0. ) { vec3 td = vDirectionalShadowCoord[ 1 ].xyz; vec2 tg = abs( td.xy - .5 ) * 2.; float tf = 1.; td.z += directionalLightShadows[ 1 ].shadowBias; if ( max( tg.x, tg.y ) < 1. && td.z < 1. ) tf = toonShadow( directionalShadowMap[ 1 ], td, uShadowFit.z, uShadowFit.w, 1. / directionalLightShadows[ 1 ].shadowMapSize.x, tn ); tf = mix( tf, 1., smoothstep( .85, 1., max( tg.x, tg.y ) ) ); tS = mix( tS, tf, tw ); }
        #else
        tS = mix( tS, 1., tw );
        #endif
        tS = mix( 1., tS, directionalLightShadows[ 0 ].shadowIntensity );
      }
      #endif
      #ifndef TOON_NOSHADOW
      tS *= toonCloudShade( tWP );
      #endif
      // Two soft breaks give a readable terminator on faces without a black contour.
      tR = mix(tR, .55 * smoothstep(.03, .17, tNL) + .42 * smoothstep(.66, .81, tNL), .78 * uIllustration);
      tS = mix(tS, .14 + .86 * smoothstep(.22, .64, tS), .6 * uIllustration);
      tSunL = directionalLights[ i ].direction; tSunC = tC; tShadow = tS; tLit = tR * tS; tNL0 = tNL;
      tDir += tC * tLit;
    #else
      tDir += tC * tR;
    #endif
  }
  #pragma unroll_loop_end
}
#endif
#if NUM_POINT_LIGHTS > 0
{
  vec3 tL, tE; float tD;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    tL = pointLights[ i ].position + vViewPosition; tD = length( tL ); tL /= max( tD, 1e-3 );
    tE = pointLights[ i ].color * ( getDistanceAttenuation( tD, pointLights[ i ].distance, pointLights[ i ].decay ) * RECIPROCAL_PI );
    tPt += tE * ( clamp( ( dot( tN, tL ) + .14 ) / 1.14, 0., 1. ) + .05 ); tPtSpec += tE * min( toonGGX( tN, tV, tL, max( tA, .03 ) ), 9. );
  }
  #pragma unroll_loop_end
}
#endif
#if NUM_SPOT_LIGHTS > 0
{
  vec3 tL, tE; float tD;
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
    tL = spotLights[ i ].position + vViewPosition; tD = length( tL ); tL /= max( tD, 1e-3 );
    tE = spotLights[ i ].color * ( getDistanceAttenuation( tD, spotLights[ i ].distance, spotLights[ i ].decay ) * getSpotAttenuation( spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, dot( tL, spotLights[ i ].direction ) ) * RECIPROCAL_PI );
    tPt += tE * clamp( dot( tN, tL ), 0., 1. ); tPtSpec += tE * min( toonGGX( tN, tV, tL, max( tA, .03 ) ), 9. );
  }
  #pragma unroll_loop_end
}
#endif
float tSunLum = dot( tSunC, vec3( .33 ) ), tFres = 1. - tNV, tSunPart = 0.; vec3 tOut;
float tAl = dot( tAlb, vec3( .3, .59, .11 ) ); vec3 tShadeAlb = max( vec3( 0. ), mix( vec3( tAl ), tAlb, 1.12 ) );
vec3 tRv = reflect( -tV, tN ), tRw = ( vec4( tRv, 0. ) * viewMatrix ).xyz; float tHo = clamp( 1. + 1.4 * dot( tRv, tGN ), 0., 1. ); tHo *= tHo; // no reflections from behind the surface
#ifdef TOON_METAL
{
  float tVal = max( tAlb.r, max( tAlb.g, tAlb.b ) ); vec3 tTint = tAlb / max( tVal, .02 ), tF0;
  #if TOON_METAL == 1
    tF0 = vec3( 1., .64, .20 ) * mix( vec3( 1. ), tTint, .18 ) * mix( 1., tVal, .35 );
  #elif TOON_METAL == 2
    tF0 = vec3( .58, .60, .63 ) * mix( vec3( 1. ), tTint, .6 ) * mix( 1., tVal, .6 );
  #else
    tF0 = vec3( .82, .47, .22 ) * mix( vec3( 1. ), tTint, .45 ) * mix( 1., tVal, .5 );
  #endif
  vec3 tF = tF0 + ( 1. - tF0 ) * toonF5( tNV ) * ( 1. - .6 * tRough ); float tE = dot( tAmb, vec3( .33 ) );
  vec3 tEnv = toonSky( tRw, tRough ); tEnv = mix( tEnv, tAmb * 1.1, .18 + .3 * tRough ); tEnv *= mix( .45, 1., tShadow ) * tHo * tAO;
  tSpec = tSunC * min( toonGGX( tN, tV, tSunL, max( tA, .02 ) ), 60. ) * tShadow;
  // broad second lobe: beaten sheet scatters the sun far wider than a mirror, and holds fire light
  vec3 tWide = tSunC * toonGGX( tN, tV, tSunL, .55 ) * tShadow * .55 + tPt * .55;
  tOut = tF * ( tEnv + tSpec + tWide + tPtSpec ); 
  #if TOON_METAL == 1
  tOut += vec3( .55, .20, .015 ) * ( tE * .22 + tLit * tSunLum * .45 + tPt * .25 ); // warm inter-reflection in the dents
  #endif
  tSunPart = dot( tF * ( tSpec + tWide ), vec3( .33 ) );
}
#else
{
  vec3 tD = tDir;
  #ifdef TOON_TRANSLUCENT
  { // light through leaves and cloth, strongest looking into the sun
    float tb = clamp( -tNL0 * .9 + .1, 0., 1. ) + .9 * pow( clamp( dot( -tV, tSunL ), 0., 1. ), 5. ); vec3 tr = mix( vec3( 1. ), tAlb / max( tAl, .03 ), .6 ); tD += tSunC * tr * tb * mix( .25, 1., tShadow ) * .55; tLit = max( tLit, tb * tShadow * .6 ); }
  #endif
  #if defined( TOON_SKIN ) || defined( TOON_BODY )
  { // light bleeds red across the terminator and through thin flesh
    vec3 w = vec3( .42, .15, .07 ), sk = clamp( ( tNL0 + w ) / ( 1. + w ), 0., 1. ); sk *= sk * .25 + .75; vec3 ss = pow( vec3( tShadow ), vec3( .6, 1., 1.15 ) ); float thin = pow( clamp( dot( -tV, tSunL ), 0., 1. ), 3. ) * pow( tFres, 2. );
    tD = mix( tD, tSunC * ( sk * ss + vec3( .9, .20, .07 ) * thin * tShadow ), tSkinW ); tShadeAlb = mix( tShadeAlb, tAlb * vec3( 1.12, .97, .92 ), tSkinW ); }
  #endif
  vec3 tF0v = vec3( .04 );
  #ifdef TOON_STD
  tF0v = mix( vec3( .04 ), tAlb, tMet ); tShadeAlb *= 1. - tMet; tAlb *= 1. - tMet;
  #endif
  #if defined( TOON_SKIN ) || defined( TOON_BODY )
  { float kS = .46 * tSkinW; tD = mix( tD, vec3( dot( tD, vec3( .2126, .7152, .0722 ) ) ) * vec3( 1.06, .98, .94 ), kS ); tAmb = mix( tAmb, vec3( dot( tAmb, vec3( .2126, .7152, .0722 ) ) ), kS * .6 ); } // faces are lit like a film lights faces: part of the sunset is held off the skin so it stays alive
  #endif
  tOut = tShadeAlb * tAmb * tAO + tAlb * ( tD * mix( 1., tAO, .5 ) + tPt );
  // specular: 4 % at normal incidence, sun lobe plus the actual sky, hidden where the surface hides it
  vec3 tF = tF0v + ( 1. - tF0v ) * toonF5( tNV ) * ( 1. - .85 * tRough ); float sunG = min( toonGGX( tN, tV, tSunL, tA ), 30. ); vec3 sunS = tSunC * sunG * tShadow * ( tF0v + .5 * toonF5( clamp( dot( tV, normalize( tSunL + tV ) ), 0., 1. ) ) );
  tSpec = sunS + tPtSpec * ( tF0v + .005 );
  #ifdef TOON_STD
  tSpec += tF0v * tMet * ( tSunC * toonGGX( tN, tV, tSunL, .55 ) * tShadow * .5 + tPt * .55 );
  #ifdef USE_CLEARCOAT
  { float cc = material.clearcoat, cr = max( material.clearcoatRoughness, .05 ), cf = ( .04 + .96 * toonF5( tNV ) ) * cc; tOut *= 1. - cf; tSpec = tSpec * ( 1. - cf ) + cc * .06 * tSunC * min( toonGGX( tN, tV, tSunL, cr * cr ), 40. ) * tShadow + toonSky( tRw, cr ) * cf * tHo * tAO; }
  #endif
  #endif
  #if TOON_Q > 0 || defined( TOON_GLOSSY )
  tSpec += toonSky( tRw, tRough ) * tF * tHo * tAO * mix( .5, 1., tShadow ) * ( 1. - .5 * tRough );
  #endif
  #if defined( TOON_SKIN ) || defined( TOON_BODY )
  tSpec += tSkinW * tSunC * min( toonGGX( tN, tV, tSunL, .10 ), 8. ) * tShadow * .018;
  #endif
  tOut += tSpec;
  #if defined( TOON_SHEEN ) || defined( TOON_BODY )
  { float sh = pow( tFres, 3.2 ) * tSheenW; tOut += sqrt( max( tAlb, 0. ) ) * sh * ( tAmb * .55 + tSunC * tShadow * clamp( .35 + .65 * tNL0, 0., 1. ) * .30 + tPt * .2 ); }
  #endif
  tSunPart = dot( tAlb * tD + sunS, vec3( .33 ) );
}
#endif
#ifdef TOON_RIM
{ // a hair of backlit dust on silhouettes, only when looking toward the light
  float tBack = clamp( dot( -tV, tSunL ), 0., 1. ), tRim = pow( tFres, 4. ) * uRim * tBack * tBack * ( 1. - smoothstep( .7, .97, tNup ) ); tOut += tSunC * tRim * mix( .1, 1., tShadow ) * ( .25 + .75 * tAlb ) * 2.2;
}
#endif
if (uIllustration > .5) {
  // Cool reflected light in the shade. Reserve the warm paper edge for the sunlit side.
  float day = 1. - uNight;
  vec3 fill = vec3(.105, .148, .205) * (1. - .76 * tLit);
  float edge = smoothstep(.65, .95, tFres) * smoothstep(-.25, .32, tNL0);
  tOut += day * (fill * tAlb + edge * tSunC * .28 * tShadow);
  tOut = mix(vec3(dot(tOut, vec3(.26,.63,.11))), tOut, 1.13);
  float mist = smoothstep(12., 245., tDist) * day;
  tOut = mix(max(tOut, 0.), vec3(.17, .38, .53), .36 * mist);
}
tSunPart = clamp( tSunPart / max( dot( tOut, vec3( .33 ) ), 1e-4 ), 0., 1. );
`;
const WIND = `
#ifdef TOON_WIND
{
  vec4 tw = vec4( transformed, 1. );
  #ifdef USE_INSTANCING
  tw = instanceMatrix * tw;
  #endif
  tw = modelMatrix * tw;
  float th = aWind < -.5 ? clamp( position.y * .14, 0., 1.4 ) : aWind; th *= uSway;
  float ws = length( uWind ); vec2 wd = ws > .001 ? uWind / ws : vec2( 1., 0. );
  float gust = sin( dot( tw.xz, wd ) * .17 - uTime * ( 1.1 + .5 * ws ) ) * .5 + .5; gust = gust * .65 + .35 * ( sin( dot( tw.xz, vec2( .31, .23 ) ) - uTime * 1.9 ) * .5 + .5 );
  float fl = sin( uTime * 5.3 + tw.x * 2.1 + tw.y * 1.7 + tw.z * 2.6 );
  vec3 wo = vec3( wd.x, -.12, wd.y ) * ( th * ws * ( .12 + .42 * gust ) ) + vec3( fl, fl * .5, -fl ) * ( th * .035 * ( .4 + ws ) );
  mvPosition.xyz += mat3( viewMatrix ) * wo; gl_Position = projectionMatrix * mvPosition;
}
#endif
`;
// object-space coordinates in metres, plus a per-instance offset so copies differ
const DETV = `
{ mat4 tM = modelMatrix;
  #ifdef USE_INSTANCING
  tM = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_SKINNING
  vTDP = position;
  #else
  vTDP = position * vec3( length( tM[ 0 ].xyz ), length( tM[ 1 ].xyz ), length( tM[ 2 ].xyz ) ) + fract( tM[ 3 ].xzy * .137 ) * 3.;
  #endif
  vTDN = normal; }
`;
// unstructured maps are sampled twice at unrelated scales and mixed by noise: no visible repeat
const ANTITILE = `
#ifdef USE_MAP
{ vec2 q_ = mat2( .76, -.65, .65, .76 ) * vMapUv * .61 + .31; float n_ = smoothstep( .38, .62, texture2D( uNoise, vMapUv * .13 ).r ); diffuseColor *= mix( texture2D( map, vMapUv ), texture2D( map, q_ ), n_ ); }
#endif
`;
// ---------------------------------------------------------------- material patching
const num = v => v === true ? 1 : +v || 0, METAL = { gold: 1, steel: 2, bronze: 3 };
// surface kinds: [layer, tile metres, slope, albedo variation, roughness variation, default roughness]
export const SURFACES = { stone: [0, 0.9, 1.5, 0.15, 0.22, 0.84], cloth: [1, 0.2, 1.0, 0.16, 0.12, 0.88], steel: [2, 0.5, 0.34, 0.05, 0.30, 0.34], skin: [3, 0.09, 0.6, 0.06, 0.2, 0.5], wood: [4, 0.9, 1.0, 0.20, 0.25, 0.72], sand: [5, 1.5, 0.9, 0.09, 0.15, 0.92], hide: [6, 0.3, 0.9, 0.14, 0.25, 0.62], hammered: [7, 0.42, 0.62, 0.05, 0.22, 0.30], none: null };
const MAPKIND = { ashlar: 'stone', polygonal: 'stone', fieldstone: 'stone', adobe: 'sand', plaster: 'sand', thatch: 'wood', wood: 'wood', planks: 'wood', grain: 'wood', bark: 'wood', rope: 'cloth', tocapu: 'cloth', tocapu_band: 'cloth', checker: 'cloth', cloth: 'cloth', cumbi: 'cloth', rug: 'cloth', leather: 'hide', tile: 'stone', rooftile: 'sand', paper: 'none', cross_burgundy: 'cloth', banner_castile: 'cloth', goldleaf: 'hammered', engraved: 'steel' };
const METALKIND = ['', 'hammered', 'steel', 'steel'];
let detTex = null; const uDetail = { value: null }, detail = () => (uDetail.value ||= detTex = detailArray());
/**
 * Give a lit three material the house shading. Call AFTER setting your own onBeforeCompile (it is chained), or use the hooks:
 * opts: surf 'stone'|'cloth'|'steel'|'skin'|'wood'|'sand'|'hide'|'hammered'|'none' micro surface (guessed from metal/skin/map name/double when omitted) | detail 0..2 its strength (1)
 *       rough 0..1 (default per surf) | metal 'gold'|'steel'|'bronze' | skin | sheen 0..1 (cloth) | translucent (leaves, cloth, sails) | rim 0..1 backlit silhouette dust (.35) | wind amount
 *       fine: close-up quality shadows (more taps, a bias that keeps thin folds from shading themselves), for the few people a camera comes near
 *       paint 0..1 extra world-space variation | weather (catches snow/wetness) | noShadow | fog:false | key (extra cache key) | ink, toonSteps: accepted and ignored
 *       hooks (GLSL strings): vertexPars, vertexCode (edit `transformed`), fragPars, colorCode (edit `diffuseColor`; may also set tRough, tSkinW 0..1, tSheenW, tDetK, and with normals `normal` is free), lightCode, alias light (edit `tOut`, have tLit,tShadow,tN,tWP,tAmb,tDir,tPt,tSunC..), uniforms{}
 */
// People and mounts never sink into a black cut-out: what a film crew does with a white card beside the camera and a pale strip of sky behind. Scaled by the light that is there, gone at a distance, so armies may still be silhouettes
const PERSON = `
{ vec3 LW = vec3(.2126, .7152, .0722); float pk = uPerson * (1. - .8 * smoothstep(12., 45., length(vViewPosition))), sL = dot(tSunC, LW), aL = dot(tAmb, LW); vec3 pc = mix(vec3(sL), tSunC, .4) * .085 + mix(vec3(aL), tAmb, .6) * .55 + .046 * mix(vec3(1.), tAmb / max(aL, .002), .55);
  tOut += (tAlb * .06 + (tAlb + .0008) * inversesqrt(max(dot(tAlb, LW), .0025)) * .34) * pc * (1. - .75 * smoothstep(.0, .12, dot(tOut, LW))) * (.30 + .70 * clamp(dot(tN, tV), 0., 1.)) * mix(.5, 1., tAO) * pk * (1. - .5 * clamp(tLit, 0., 1.)) + (tAmb * .9 + tSunC * .06 + .01) * pow(tFres, 3.) * (.10 + .5 * sqrt(max(tAlb, 0.))) * pk; }
`;
export function patchToon(m, o = {}) {
  if (o.light && !o.lightCode && o.key !== 'mwater') o = { ...o, lightCode: o.light }; // `light` is an accepted alias; 'mwater' (monuments_kit) is an old cel-shaded pool that hides the real reflections
  if (m.isShaderMaterial || m.isMeshBasicMaterial) return patchFogOnly(m, o);
  const prev = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, prevKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey.call(m) : prev ? prev.toString() : '';
  const metal = METAL[o.metal] || 0, rim = o.rim == null ? 0.35 : num(o.rim), paint = num(o.paint), sway = num(o.wind), body = !!(o.skinned && o.map && !o.surf && !metal && !o.skin), leaf = !!o.translucent && sway > 0 || m.alphaTest > 0;
  const kind = o.surf || (o.vertexPars && m.side === THREE.DoubleSide ? 'none' : metal ? METALKIND[metal] : o.skin ? 'skin' : MAPKIND[m.map?.name] || (body ? 'cloth' : leaf ? 'none' : o.translucent || o.double ? 'cloth' : o.skinned ? 'hide' : m.normalMap ? 'stone' : 'stone')), S = SURFACES[kind] || null, det = S ? (o.detail ?? (o.surf || metal || MAPKIND[m.map?.name] || body ? 1 : 0.7)) : 0;
  const rough = o.rough ?? (S ? S[5] : leaf ? 0.62 : 0.85), sheen = o.sheen ?? (kind === 'cloth' ? 0.6 : 0), moves = !!o.skinned || o.moves;
  let D = '#define TOON_STEPS 3\n'; if (metal) D += `#define TOON_METAL ${metal}\n`; if (rim > 0) D += '#define TOON_RIM\n'; if (o.skin) D += '#define TOON_SKIN\n'; if (body) D += '#define TOON_BODY\n'; if (o.weather) D += '#define TOON_WEATHER\n'; if (o.translucent) D += '#define TOON_TRANSLUCENT\n'; if (o.noShadow) D += '#define TOON_NOSHADOW\n'; if (m.isMeshStandardMaterial) D += '#define TOON_STD\n#define TOON_GLOSSY\n';
  if (det > 0) D += `#define TOON_DETAIL ${S[0]}\n`; if (moves) D += '#define TOON_MOVES\n'; if (o.fine) D += '#define TOON_FINE\n'; if (sheen > 0) D += '#define TOON_SHEEN\n'; if (rough < 0.6 && !m.isMeshStandardMaterial) D += '#define TOON_GLOSSY\n'; if (m.normalMap?.userData.rough) D += '#define TOON_NRM\n'; const nt = m.map?.userData.antiTile; if (nt) D += '#define TOON_ANTITILE\n';
  const u = { uRim: { value: rim }, uRough: { value: rough }, uPaint: { value: paint }, uSway: { value: sway }, uInkAmt: { value: 0 }, uDetK: { value: det }, uSheen: { value: sheen } }; Object.defineProperty(m.userData, 'toon', { value: u, enumerable: false, configurable: true, writable: true }); if (det > 0) { detail(); u.uDetail = uDetail; u.uDet = { value: new THREE.Vector4(1 / S[1], S[2], S[3], S[4]) }; }
  if (sway > 0) m.defaultAttributeValues = { aWind: [-1] };
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, toonUniforms(u), o.uniforms); const Q = G.quality | 0;
    s.vertexShader = (sway > 0 ? '#define TOON_WIND\nuniform float uSway; attribute float aWind;\n' : '') + (det > 0 ? 'varying vec3 vTDP, vTDN;\n' : '') + 'uniform float uTime; uniform vec2 uWind; uniform vec3 uPlayer; uniform sampler2D uNoise;\n' + (o.vertexPars || '') + '\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vertexCode || '') + (det > 0 ? DETV : '')).replace('#include <project_vertex>', '#include <project_vertex>\n' + WIND);
    s.fragmentShader = D + `#define TOON_Q ${Q}\n#define TOON_NB ${o.fine ? 14 : Q > 1 ? 9 : 6}\n#define TOON_NS ${o.fine ? 26 : Q > 1 ? 18 : 11}\n` + 'uniform float uRim, uRough, uPaint, uInkAmt, uSheen; float tRough, tSkinW, tSheenW, tDetK;\n' + GLSL.all + DETAIL + (o.fragPars || '') + '\n' + s.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + SHADOW)
      .replace('#include <map_fragment>', nt ? ANTITILE : '#include <map_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>\ntRough = uRough; tSkinW = ${o.skin ? '1.' : '-1.'}; tSheenW = uSheen; tDetK = 1.;\n` + (o.colorCode || ''))
      .replace('#include <lights_fragment_begin>', LIGHTS + (o.lightCode || '') + (o.skinned ? (o.key?.startsWith('skin') ? PERSON.replace('tOut +=', 'tOut += .5 *') : PERSON) : '')).replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '').replace('#include <aomap_fragment>', '')
      .replace('#include <opaque_fragment>', 'outgoingLight = tOut + totalEmissiveRadiance;\n#include <opaque_fragment>')
      // opaque alpha = share of the pixel that is ambient light: the pipeline darkens only that with occlusion
      .replace('#include <fog_fragment>', (o.fog === false ? '' : '#ifdef USE_FOG\n{ vec3 fd = tWP - cameraPosition; float fL = length( fd ); fd /= max( fL, 1e-3 ); float ff = toonFogAmt( tWP, fd, fL ); gl_FragColor.rgb = mix( gl_FragColor.rgb, toonFogCol( fd, ff ), ff ); tSunPart = mix( tSunPart, 1., ff ); }\n#endif\n') + '#ifdef OPAQUE\ngl_FragColor.a = 1. - .9 * clamp( tSunPart, 0., 1. );\n#endif');
  };
  const key = 'v7|' + D + '|' + (sway > 0) + '|' + (o.fog === false) + '|' + (o.key || '') + '|' + (o.vertexPars || '') + (o.vertexCode || '') + (o.fragPars || '') + (o.colorCode || '') + (o.lightCode || '') + '|' + prevKey;
  m.customProgramCacheKey = () => key + G.quality;
  const clone = m.clone; m.clone = function () { const c = clone.call(this); delete c.onBeforeCompile; delete c.customProgramCacheKey; delete c.clone; if (prev) c.onBeforeCompile = prev; c.userData = {}; return patchToon(c, o); };
  m.needsUpdate = true; return m;
}
/**
 * patchCinematic(target, opts): bring scanned PBR materials and GLB models into the game's light. target = a material, an array of them, or any Object3D (e.g. gltf.scene: every mesh below it is patched once).
 * MeshStandardMaterial / MeshPhysicalMaterial keep their own map, normalMap, roughness(Map), metalness(Map), aoMap, emissive(Map), vertex colours, skinning, morphs, instancing, sheen and clearcoat.
 * Replaced: lighting (sun + two-cascade soft shadow, sky ambient with ground bounce, point/spot lights), reflections (the live sky cube, so scene.environment is not needed), fog and in-scatter, and the alpha channel the AO pass reads.
 * Not supported: transmission, iridescence, anisotropy, envMap. Budget: at most 9 textures of your own per material.
 * opts: every patchToon option. Defaults differ: detail 0 (pass surf:'stone'.. to add close-up micro relief), paint .12, rim .25.
 *   skin:true gives subsurface skin; for a mixed body set tSkinW (0..1) in colorCode instead. match:(mesh, material) => opts | false  per-material options, false = leave alone.
 * Call it again freely: a patched material is skipped. Your own onBeforeCompile, set before the call, is chained.
 *   patchCinematic(new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, aoMap }), { weather: true });
 *   patchCinematic(gltf.scene, { match: (o, m) => /skin|face/i.test(m.name) ? { skin: true } : /steel/i.test(m.name) ? { surf: 'steel' } : {} });
 */
export function patchCinematic(target, o = {}) {
  if (Array.isArray(target)) { target.forEach(t => patchCinematic(t, o)); return target; }
  if (target?.isObject3D) { target.traverse(c => { if (!c.material) return; for (const m of [].concat(c.material)) { const e = o.match?.(c, m); if (e !== false) patchCinematic(m, { ...o, ...e, skinned: !!c.isSkinnedMesh || o.skinned, match: undefined }); } }); return target; }
  if (!target?.isMaterial || target.userData.toon || target.userData.cineFog) return target;
  if (target.isShaderMaterial) return target; if (target.isMeshBasicMaterial) { Object.defineProperty(target.userData, 'cineFog', { value: 1, enumerable: false }); return patchFogOnly(target, o); }
  return patchToon(target, { paint: 0.12, rim: 0.25, ...o, surf: o.surf || 'none', rough: o.rough ?? target.roughness ?? 0.85 });
}
/** Unlit materials: only swap the fog for aerial perspective */
function patchFogOnly(m, o) {
  if (m.isShaderMaterial) return m;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, toonUniforms(), o.uniforms); s.vertexShader = 'varying vec3 vTWP;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvTWP = cameraPosition + ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz;');
    s.fragmentShader = 'varying vec3 vTWP;\n' + GLSL.all + s.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\ngl_FragColor.rgb = toonFog( gl_FragColor.rgb, vTWP );\n#endif');
  }; m.customProgramCacheKey = () => 'v2basic'; return m;
}
// ---------------------------------------------------------------- mat()
const cache = new Map(), ids = new WeakMap(); let nid = 1;
const idOf = t => { if (!ids.has(t)) ids.set(t, nid++); return ids.get(t); };
const ser = o => { let s = ''; for (const k of Object.keys(o).sort()) { const v = o[k]; if (v == null) continue; s += k + ':' + (v.isTexture ? 't' + idOf(v) : v.isColor ? v.getHexString() : typeof v === 'object' ? 'o' + idOf(v) : v) + ';'; } return s; };
/**
 * The one material factory. Contract options: color map vertexColors double rough metal rim emissive emissiveIntensity wind transparent opacity skinned toonSteps
 * Extras: surf detail sheen skin translucent paint weather normalMap normalScale noShadow fog alphaTest emissiveMap depthWrite additive polygonOffset + patchToon hooks. unique:true returns an uncached instance you may mutate.
 * A map from tex.get() brings its own normal and roughness map along (normalMap:false turns that off).
 */
export function mat(o = {}) {
  if (o.unique) return build(o); const k = ser(o); let m = cache.get(k); if (!m) cache.set(k, m = build(o)); return m;
}
function build(o) {
  const m = new THREE.MeshLambertMaterial({ color: o.color ?? (o.metal === 'gold' ? '#ffc53a' : o.metal === 'bronze' ? '#c98a3c' : o.metal === 'steel' ? '#e6ecf4' : '#ffffff'), map: o.map || null, vertexColors: !!o.vertexColors, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, emissive: o.emissive ?? '#000000', emissiveIntensity: o.emissiveIntensity ?? 1, emissiveMap: o.emissiveMap || null, alphaTest: o.alphaTest || 0, fog: o.fog !== false });
  const nm = o.normalMap === false ? null : o.normalMap || o.map?.userData.normalMap?.(); if (nm) { m.normalMap = nm; m.normalScale.setScalar(o.normalScale ?? 1); }
  if (o.depthWrite != null) m.depthWrite = o.depthWrite; if (o.additive) m.blending = THREE.AdditiveBlending; if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -o.polygonOffset; }
  if (o.metal) m.userData.metal = o.metal; return patchToon(m, o);
}
