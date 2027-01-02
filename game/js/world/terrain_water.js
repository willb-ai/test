// Stylised sea, lake and river surfaces. Owner: terrain.
import * as THREE from 'three';
import { toonUniforms, GLSL } from '../render/materials.js';
import { clamp, lerp, smooth } from '../core/ctx.js';
import { COMMON } from './terrain_glsl.js';
const SURF = COMMON + `
uniform vec3 wShal, wMid, wDeep, wFoamC; uniform vec4 wP; // waves, foam, opacity, hasProfile
uniform sampler2D wProf; uniform sampler2D wOut; uniform vec4 wOutI; // outer ground map: half extent, -, -, valid
float wWave(vec2 p, float t, out vec2 g){
  vec4 a = vec4(dot(p, vec2(.82, .57)), dot(p, vec2(-.35, .94)), dot(p, vec2(.99, -.17)), dot(p, vec2(.5, -.86)));
  vec4 k = vec4(.115, .19, .31, .47), ph = a * k - t * vec4(.85, 1.15, 1.5, 1.9), am = vec4(.42, .26, .12, .07); vec4 c = cos(ph) * k * am;
  g = c.x * vec2(.82, .57) + c.y * vec2(-.35, .94) + c.z * vec2(.99, -.17) + c.w * vec2(.5, -.86); return dot(sin(ph), am);
}
// swell sets that stand up, curl white and run onto the beach. s = metres from shore
#ifdef GT_SURF
float wRoller(float s, float phase){
  // Steep face, long back. Collapse into a thin sheet on the last few metres.
  float d = fract(phase + s * .064) - .5;
  float a = 1. - smoothstep(0., d < 0. ? .146 : .29, abs(d));
  return a * smoothstep(.4, 8., s) * (1. - smoothstep(22., 46., s));
}
#else
float wBreak(float s, vec2 p, float t, out float crest){
  float n = TX(gtZ, p * .009).r, ph = s * .060 + t * .115 + n * 1.1, f = fract(ph), w = smoothstep(2., 12., s) * (1. - smoothstep(38., 64., s)); float prof = pow(1. - abs(f - .5) * 2., 3.5); crest = prof; return w * prof;
}
#endif
`;
const VERT = `#define GT_VERT
uniform float uTime; uniform vec2 uWind;
${SURF}
varying vec3 vW; varying float vH;
#ifdef RIVER
attribute vec4 aFlow; varying vec4 vFlow;
#endif
void main(){
  vec4 w = modelMatrix * vec4(position, 1.); vH = 0.;
#ifdef RIVER
  vFlow = aFlow; w.y += sin(aFlow.x * 1.7 - uTime * 3.) * .03 + sin(aFlow.x * .9 + aFlow.y * 3. - uTime * 2.1) * .03;
#else
  float D = distance(w.xz, cameraPosition.xz), fade = (1. - smoothstep(60., 260., D)) * wP.x; vec2 g; float cr;
#ifdef GT_SURF
  fade = wP.x * (1. - smoothstep(95., 220., length(w.xz)));
  if (max(abs(w.x), abs(w.z)) < gtI.x) {
    float gy = gtGround(w.xz);
    float s = max(0., -gy * 12.);
    float phase = gtSwell(w.xz, uTime);
    fade *= smoothstep(7., 31., s);
    vH = gtLift(w.x) * (1. - smoothstep(2., 22., s))
       + gtRunup(phase + s * .064) * (1. - smoothstep(1., 7., s))
       + .61 * wRoller(s, phase);
  }
  vH += wWave(w.xz, uTime, g) * fade; w.y += vH;
#else
  if (max(abs(w.x), abs(w.z)) < gtI.x) { float s = TX(gtN, (((w.xz + gtI.x) / gtI.y) * gtI.z + .5) / (gtI.z + 1.)).a; fade *= smoothstep(-1., 9., s); w.y += wBreak(s, w.xz, uTime, cr) * 1.15 * min(1.5, wP.x) * step(.45, wP.x) * (1. - smoothstep(60., 260., D)); }
  vH = wWave(w.xz, uTime, g) * fade; w.y += vH;
#endif
#endif
  vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `#define TOON_STEPS 3
${GLSL.all}
${SURF}
varying vec3 vW; varying float vH;
#ifdef RIVER
varying vec4 vFlow;
#endif
vec2 wRip(vec2 p, float t){ // small ripples: gradient of two drifting noise fields
  const float e = .012; vec2 a = p * .085 + vec2(t * .030, t * .021), b = p * mat2(.15, .11, -.11, .15) - vec2(t * .041, -t * .033);
  float a0 = texture2D(gtZ, a).r, b0 = texture2D(gtZ, b).r;
  return vec2(a0 - texture2D(gtZ, a + vec2(e, 0.)).r, a0 - texture2D(gtZ, a + vec2(0., e)).r) + .7 * vec2(b0 - texture2D(gtZ, b + vec2(e, 0.)).r, b0 - texture2D(gtZ, b + vec2(0., e)).r);
}
void main(){
  vec2 p = vW.xz; vec3 V = cameraPosition - vW; float D = length(V); V /= D; float near_ = 1. - smoothstep(20., 130., D), t = uTime, foam = 0., dep, shore = 99.;
#ifdef RIVER
  float side = abs(vFlow.y), sp = vFlow.w, fall = smoothstep(.10, .5, vFlow.z); dep = (1. - side * side) * 1.5 + .03; vec2 fp = vec2(vFlow.y * 2.2, vFlow.x * .16);
  vec2 f1 = vec2(vFlow.y * .22 + .2, vFlow.x * .035 - t * .05 * sp), f2 = vec2(vFlow.y * .47, vFlow.x * .075 - t * .11 * sp);
  float s1 = texture2D(gtZ, f1 + texture2D(gtZ, f2 * .5).rg * .05).r, s2 = texture2D(gtZ, f2).r, st = s1 * .55 + s2 * .45; vec2 g = (vec2(st - .5, s2 - .5)) * (.5 + fall);
  foam = smoothstep(.70 - fall * .42, .76 - fall * .40, st) * (.7 + .3 * fall); foam = max(foam, smoothstep(.86, .93, side + (s2 - .5) * .30)); dep *= 1. - .3 * st;
#else
  bool inG = max(abs(p.x), abs(p.y)) < gtI.x; float gy;
  vec2 offshore = vec2(0.);
  if (inG) {
#ifdef GT_SURF
    vec4 bed = gtNrm(p); gy = gtGround(p); shore = max(0., -gy * 12.);
    offshore = bed.xy / max(.06, length(bed.xy));
#else
    gy = gtGroundS(p); shore = gtNrm(p).a;
#endif
  } else { vec2 ou = (p / wOutI.x) * .5 + .5; gy = wOutI.w > .5 && max(abs(ou.x - .5), abs(ou.y - .5)) < .495 ? texture2D(wOut, ou).r : gtI.w - 30.; shore = (gtI.w - gy) * 6.; }
  dep = vW.y - gy; if (dep < 0.) discard; vec2 g; wWave(p, t, g); g *= wP.x * (1. - smoothstep(80., 500., D)) * 1.5;
#ifdef GT_SURF
  // Tilt the reflections over each breaker, following the local beach slope.
  float phase = gtSwell(p, t), roller = wRoller(shore, phase) * near_;
  float lip = fract(phase + shore * .064) - .5;
  g *= smoothstep(7., 31., shore);
  float slope = (wRoller(shore + .17, phase) - wRoller(shore - .17, phase)) * (.61 / .34);
  g += offshore * slope;
#endif
#endif
  vec2 r = wRip(p, t) * mix(.30, .95, near_) * (.45 + .55 * min(1.5, wP.x));
#ifdef GT_SURF
  r *= mix(.15, .54, smoothstep(0., 1.5, dep));
#endif
  vec3 N = normalize(vec3(-g.x + r.x, 1., -g.y + r.y));
  float fr = pow(1. - clamp(dot(N, V), 0., 1.), 4.) * .92 + .03; 
  // body colour: three clean steps of depth
#ifdef RIVER
  float dn = dep * 2.6;
#else
  float dn = dep + (texture2D(gtZ, p * .03).r - .5) * 1.1 * smoothstep(.4, 2., dep);
#endif
  vec3 c = mix(wShal, wMid, smoothstep(.25, 2.8, dn)); c = mix(c, wDeep, smoothstep(3.5, 11., dn));
  float E = dot(uSunColor, vec3(.33)); vec3 L = uSunColor * (.55 + .45 * clamp(dot(N, uSunDir), 0., 1.)) * toonCloudShade(vW) + (uSkyMid * .30 + uSkyHorizon * .16) * (.35 + .65 * min(1., E * 1.6)); c *= L;
  c += wShal * L * smoothstep(.12, .75, vH) * .45 * near_;                         // light through the wave backs
  // reflected sky and the mirrored skyline of the far ranges
  vec3 R = reflect(-V, normalize(vec3(N.x * .55, N.y, N.z * .55))); R.y = abs(R.y); vec3 sky = mix(uSkyHorizon, uSkyMid, smoothstep(.0, .30, R.y)); sky = mix(sky, uSkyZenith, smoothstep(.25, .9, R.y) * .55);
  if (wP.w > .5) { vec2 rn = normalize(R.xz); vec4 pr = texture2D(wProf, vec2(atan(rn.x, rn.y) / 6.28318 + 1., .5)); float el = R.y / max(.05, length(R.xz)); float m = 1. - smoothstep(-.012, .012, el - pr.r); sky = mix(sky, mix(uFogAerial * .62 + .02, uSkyHorizon * 1.02, smoothstep(-.03, .03, el - pr.g + r.x * .5)), m * .8); }
#ifdef GT_SURF
  // Reflect the cloud deck from the live sky probe, retaining the far headland profile.
  sky = mix(sky, toonSky(R, .23), .58 * smoothstep(.015, .18, R.y) * smoothstep(.0, .2, uEnvK));
  fr *= mix(.72, .50, smoothstep(4., 60., shore));
  c += wShal * L * roller * .34;
#endif
  c = mix(c, sky, clamp(fr * 1.05, 0., .95));
  // glints: crisp little sparks strung along the sun's road
  vec3 H = normalize(uSunDir + V); float sp0 = max(dot(R, uSunDir), 0.); float tw = texture2D(gtZ, p * mat2(.083, .061, -.061, .083) + vec2(t * .016, -t * .011)).b * .30 + texture2D(gtZ, p * mat2(.17, -.11, .11, .17) - vec2(t * .021, t * .008)).b * .40 + texture2D(gtZ, p * .023 + t * .004).r * .30;
#ifdef GT_SURF
  c += uSunColor * (.26 * pow(sp0, 40.) + 1.4 * pow(sp0, 210.) * smoothstep(.34, .78, tw));
#else
  c += uSunColor * (smoothstep(.955, .975, sp0 + (tw - .5) * .05) * .5 + smoothstep(.70, .76, tw + pow(sp0, 9.) * .17) * smoothstep(.6, .97, sp0) * .9);
#endif
#ifndef RIVER
  // light web drifting over shallows
  vec2 q = p * .105; float wa = texture2D(gtZ, q + vec2(t * .012, t * .009) + r * .02).g, wb = texture2D(gtZ, q * .83 - vec2(t * .010, -t * .013)).g; float web = 1. - smoothstep(.0, .10, min(wa, wb)); c += (wFoamC * .07 + wShal * .08) * L * web * (1. - smoothstep(3., 12., dep)) * (1. - smoothstep(30., 110., D)) * (1. - fr);
#ifdef GT_SURF
  // Broken, narrow leading edge. Leave a drifting web behind the receding
  // sheet, then let the water clear between this breaker and the next.
  vec2 drift = offshore * (.026 * sin(6.2831853 * phase)) + vec2(t * .008, -t * .011);
  vec4 cells = texture2D(gtZ, p * .18 + drift + r * .055);
  vec4 flecks = texture2D(gtZ, p * mat2(.39, .22, -.22, .39) + drift * 1.8);
  float bubbles = 1. - smoothstep(.025, .30, min(cells.g, flecks.g * 1.3));
  float swell = texture2D(gtZ, p * .044 + drift * .3).r;
  float churn = swell * .55 + cells.r * .3 + flecks.r * .15;
  float edge = dep + (.5 - churn) * .20 + (.5 - flecks.r) * .033;
  float wash = 1. - smoothstep(.025, .105, edge);
  float veil = 1. - smoothstep(.08, .34, edge);
  float curl = smoothstep(.42, .84, roller + .9 * (churn - .5)) * (1. - smoothstep(12., 28., shore));
  float trail = smoothstep(-.02, .07, lip) * (1. - smoothstep(.07, .34, lip));
  trail *= smoothstep(1., 5., shore) * (1. - smoothstep(22., 45., shore));
  float froth = max(veil, trail) * (.72 * bubbles + .35 * smoothstep(.49, .75, churn));
  foam = max(froth, max(.74 * wash, curl) * (.5 + .46 * bubbles));
  foam = max(foam, .36 * smoothstep(.70, 1., vH + churn - .5) * near_);
  foam *= mix(1., .32, smoothstep(30., 130., D));
#else
  // foam: lace at the edge, lines marching in, breakers
  float n1 = texture2D(gtZ, p * .085 + t * .006).r, n2 = texture2D(gtZ, p * mat2(.13, .07, -.07, .13) - t * .010).r, lw_ = texture2D(gtZ, p * .05).r, lace = min(texture2D(gtZ, p * mat2(.13, .08, -.08, .13) + lw_ * .6 + vec2(0., t * .01)).g, texture2D(gtZ, p * .12 - lw_ * .5).g + .12), nz = n1 * .6 + n2 * .4; float fs = 1. + smoothstep(50., 300., D) * 2.;
  float e0 = .07 + .11 * min(1.4, wP.x) * (.6 + .4 * sin(t * .55 + texture2D(gtZ, p * .013).r * 9.)); foam = smoothstep(.03 * fs, -.03, dep - e0 * (.45 + 1.1 * nz));
  float lw = .16 + .10 * min(wP.x, 1.5), ph = shore * (.34 - .06 * min(wP.x, 1.5)) + t * .30 + (n1 - .5) * 2.6, ln = abs(fract(ph) - .5) * 2.; float reach = 4. + 7. * min(1.5, wP.x);
  foam = max(foam, smoothstep(lw + .12, lw - .02, ln + (n2 - .5) * .55 + shore / reach * .25) * (1. - smoothstep(reach * .6, reach, shore + (n1 - .5) * 6.)) * .9 * step(.0, shore));
  if (wP.x > .45 && inG) { // rollers: a white lip, then lace dragged behind it
    float cr, b = wBreak(shore, p, t, cr), top = smoothstep(.56, .70, b + (nz - .5) * .6), f2 = fract(shore * .060 + t * .115 + texture2D(gtZ, p * .009).r * 1.1), tail = smoothstep(.50, .53, f2) * (1. - smoothstep(.53, .84 + .2 * (n1 - .5), f2)); tail *= tail;
    foam = max(foam, max(top, smoothstep(.34 * tail, .34 * tail - .10, lace) * step(.03, tail)) * smoothstep(2., 7., shore) * (1. - smoothstep(26., 48., shore)));
  }
  float cap = smoothstep(.62, .74, vH * .9 + (nz - .5) * .9) * smoothstep(.7, 1.1, wP.x) * near_; foam = max(foam, cap * .8);
#endif
#endif
  foam = clamp(foam * wP.y, 0., 1.); vec3 fc = wFoamC * (uSunColor * .95 * mix(.35, 1., smoothstep(.06, .42, uSunDir.y)) * toonCloudShade(vW) + uSkyMid * .30 + .06 * uSkyHorizon); float fl_ = smoothstep(.02, .30, texture2D(gtZ, p * mat2(.15, .09, -.09, .15) + t * .008).g) * .6 + .4 * texture2D(gtZ, p * .11 - t * .004).r; fc *= mix(vec3(.72, .88, .98), vec3(1.03), mix(1., smoothstep(.25, .6, fl_), near_)); c = mix(c, fc, foam);
#ifdef RIVER
  dep = dep * 2. + .6;
#endif
#ifdef GT_SURF
  // See the bed through ankle-deep water without losing the reflected sky.
  float a = mix(.16, .98, smoothstep(.0, 1.75, dep)) * wP.z;
  a = max(a, max(foam, fr)) * smoothstep(0., .026, dep);
#else
  float a = mix(.42, .97, smoothstep(.0, 2.6, dep)) * wP.z; a = max(a, fr * .95); a = max(a, foam); a *= smoothstep(.0, .05, dep + foam);
#endif
  c = toonFog(c, vW); gl_FragColor = vec4(c, clamp(a, 0., 1.));
  #include <colorspace_fragment>
}`;
const C = c => { const q = new THREE.Color(c); return new THREE.Vector3(q.r, q.g, q.b); };
function makeMat(base, w, extra, river) {
  const hi = new THREE.Color(w.color || '#25b7c4'), de = new THREE.Color(w.deep || '#0d4fa8'), sh = w.shallow ? new THREE.Color(w.shallow) : hi.clone().lerp(new THREE.Color('#a8f5e0'), 0.45);
  return new THREE.ShaderMaterial({ defines: { RECIPROCAL_PI: 0.3183098861837907, ...(river ? { RIVER: 1 } : {}) }, uniforms: toonUniforms({ ...base, wShal: { value: C(sh) }, wMid: { value: C(hi) }, wDeep: { value: C(de) }, wFoamC: { value: C(w.foamColor || '#ffffff') }, wP: { value: new THREE.Vector4(w.waves ?? 0.5, w.foam === false ? 0 : w.foam === true || w.foam == null ? 1 : w.foam, w.opacity ?? 1, extra.prof ? 1 : 0) }, wProf: { value: extra.prof }, wOut: { value: extra.out }, wOutI: { value: new THREE.Vector4(extra.outHalf || 1, 0, 0, extra.out ? 1 : 0) } }), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, side: THREE.DoubleSide });
}
// Anchor the fine mesh to the bay. A grid following the camera used to
// retessellate the breakers every 1.25 m, especially in long shots of the boats.
function coastGrid(coast, extent) {
  const axis = (lo, hi, step) => {
    const row = [];
    for (let i = 0; i <= (hi - lo) / step; i++) row.push(lo + i * step);
    for (let i = 1; i <= 42; i++) {
      const d = i * step + .043 * i * i, k = (i / 42) ** 8;
      row.unshift(lerp(lo - d, -extent, k));
      row.push(lerp(hi + d, extent, k));
    }
    return row;
  };
  const xs = axis(-84, 84, 1), zs = axis(-34, 14, .375), stride = xs.length;
  const pos = new Float32Array(stride * zs.length * 3), idx = [];
  xs.forEach((x, i) => {
    const bend = coast(clamp(x, -84, 84)) * (1 - smooth(84, 180, Math.abs(x)));
    zs.forEach((z, j) => {
      const a = i + j * stride;
      pos[a * 3] = x;
      pos[a * 3 + 2] = z + bend * (1 - smooth(35, 135, Math.abs(z)));
      if (i && j) idx.push(a - stride - 1, a - 1, a - stride, a - stride, a - 1, a);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
/** camera-following warped grid, fine near the eye, out to the horizon */
export function buildWater(base, w, extra) {
  if (w.coast) {
    const m = new THREE.Mesh(coastGrid(w.coast, extra.extent), makeMat(base, w, extra, false));
    m.name = 'water'; m.position.y = w.level; m.frustumCulled = false; m.renderOrder = 2;
    Object.assign(m.userData, { noOutline: true, water: true, coast: true });
    // One upper surface. Avoid double blending a crest with its own back face.
    m.material.side = THREE.FrontSide;
    return m;
  }
  const n = 112, pos = new Float32Array((n + 1) * (n + 1) * 3), idx = [], ext = extra.extent, f = u => Math.sign(u) * (Math.abs(u) * 70 + Math.pow(Math.abs(u), 6) * (ext - 70));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = (j * (n + 1) + i) * 3; pos[k] = f(i / n * 2 - 1); pos[k + 2] = f(j / n * 2 - 1); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), ext * 1.5);
  const m = new THREE.Mesh(g, makeMat(base, w, extra, false)); m.position.y = w.level; m.frustumCulled = false; m.renderOrder = 2; m.name = 'water'; m.userData.noOutline = true; m.userData.water = true;
  m.userData.follow = cam => { const s = 1.25; if (extra.fixed) { m.position.x = clamp(Math.round(cam.x / s) * s, -extra.fixed, extra.fixed); m.position.z = clamp(Math.round(cam.z / s) * s, -extra.fixed, extra.fixed); } else { m.position.x = Math.round(cam.x / s) * s; m.position.z = Math.round(cam.z / s) * s; } };
  return m;
}
/** resample river control points to ~3 m, widths and levels interpolated (Catmull-Rom) */
export function riverPath(r) {
  const P = r.pts.map(p => Array.isArray(p) ? { x: p[0], z: p[1], w: p[2], y: p[3] } : p), out = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c.x - b.x, c.z - b.z) / 3)); for (let k = 0; k < n + (i === P.length - 2 ? 1 : 0); k++) { const t = k / n; out.push({ x: cr(a.x, b.x, c.x, d.x, t), z: cr(a.z, b.z, c.z, d.z, t), w: lerp(b.w ?? r.width ?? 8, c.w ?? r.width ?? 8, t), y: b.y != null && c.y != null ? lerp(b.y, c.y, t) : null }); } }
  let s = 0; out.forEach((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; p.nx = dz / l; p.nz = -dx / l; if (i) s += Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z); p.s = s; }); return out;
}
/** give the path water levels that only ever run downhill, and cut its bed into the height grid */
export function carveRiver(r, path, H, n, half, cell, heightAt) {
  const depth = r.depth ?? 1.1, bank = r.bank ?? 5; let y = Infinity; for (const p of path) { if (p.y == null) { let m = heightAt(p.x, p.z); for (const k of [-1, -0.5, 0.5, 1]) m = Math.min(m, heightAt(p.x + p.nx * p.w * 0.5 * k, p.z + p.nz * p.w * 0.5 * k)); p.y = m - 0.25; } y = p.y = Math.min(y - 0.003, p.y); }
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < path.length - 1; i++) path[i].y = Math.min(path[i - 1].y, (path[i - 1].y + path[i].y + path[i + 1].y) / 3);
  if (r.carve === false) return; const best = new Map(); // nearest path point per touched vertex
  for (const p of path) { const R = p.w / 2 + bank + 2, i0 = Math.max(0, Math.floor((p.x - R + half) / cell)), i1 = Math.min(n, Math.ceil((p.x + R + half) / cell)), j0 = Math.max(0, Math.floor((p.z - R + half) / cell)), j1 = Math.min(n, Math.ceil((p.z + R + half) / cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * cell - half - p.x, j * cell - half - p.z); if (d > R) continue; const k = j * (n + 1) + i, b = best.get(k); if (!b || d < b.d) best.set(k, { d, p }); } }
  for (const [k, { d, p }] of best) { const hw = p.w / 2, bed = p.y - depth * Math.sqrt(Math.max(0, 1 - (d / (hw + 0.6)) ** 2)) - 0.05; if (d < hw + 0.6) H[k] = Math.min(H[k], bed); else { const t = smooth(hw + 0.6, hw + 0.6 + bank, d), lip = p.y + 0.18; H[k] = H[k] > lip ? lerp(lip, H[k], t) : lerp(Math.max(H[k], lip), H[k], t); } }
}
export function buildRiver(base, w, r, path, extra) {
  const C7 = 7, n = path.length, pos = new Float32Array(n * C7 * 3), fl = new Float32Array(n * C7 * 4), idx = [];
  for (let i = 0; i < n; i++) { const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], sl = Math.max(0, (a.y - b.y) / Math.max(0.5, b.s - a.s)); for (let k = 0; k < C7; k++) { const v = k / (C7 - 1) * 2 - 1, o = i * C7 + k, hw = p.w / 2 + 0.5; pos[o * 3] = p.x + p.nx * v * hw; pos[o * 3 + 1] = p.y; pos[o * 3 + 2] = p.z + p.nz * v * hw; fl.set([p.s, v, sl, (r.speed ?? 1) * (1 + sl * 3)], o * 4); if (i < n - 1 && k < C7 - 1) idx.push(o, o + 1, o + C7, o + 1, o + C7 + 1, o + C7); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aFlow', new THREE.BufferAttribute(fl, 4)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, makeMat(base, { ...w, ...r }, extra, true)); m.renderOrder = 2; m.name = 'river'; m.userData.noOutline = true; m.userData.water = true; return m;
}
