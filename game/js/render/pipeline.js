// Frame pipeline: HDR scene -> AO + contact shadow -> volumetric light -> bloom, halation, anamorphic streak -> god rays -> (dof) -> film grade -> FXAA, grain, vignette.
// Opaque materials write the share of ambient light into alpha, so occlusion only darkens ambient light and contact shadows only remove sunlight. There are no outlines.
import * as THREE from 'three';
import { G, clamp, lerp, on } from '../core/ctx.js';
import { U } from './materials.js';
import { packTick } from './texpack.js';
import { trimBatch } from './batches.js';
import { frameBudget, pixelRatio } from './quality.js';
const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = 'uniform sampler2D tDepth; uniform vec2 uNF; float rawZ(vec2 uv){ return texture2D(tDepth, uv).r; } float linZ(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }\n';
const LUM = 'float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }\nfloat ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\n';
// r ambient occlusion, g contact shadow toward the sun
const AO_F = DEPTH + LUM + `varying vec2 vUv; uniform vec2 uPx, uTan; uniform vec3 uSunV; uniform float uCon;
vec3 vp(vec2 uv, float z){ return vec3((uv * 2. - 1.) * uTan * z, -z); }
void main(){
  float d = rawZ(vUv); if (d >= 1.) { gl_FragColor = vec4(1.); return; } float z = linZ(d); if (z > 220.) { gl_FragColor = vec4(1.); return; } vec3 P = vp(vUv, z);
  vec2 dx = vec2(uPx.x, 0.), dy = vec2(0., uPx.y); vec3 r = vp(vUv + dx, linZ(rawZ(vUv + dx))) - P, l = P - vp(vUv - dx, linZ(rawZ(vUv - dx))), t = vp(vUv + dy, linZ(rawZ(vUv + dy))) - P, b = P - vp(vUv - dy, linZ(rawZ(vUv - dy)));
  vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float R = .7 + z * .030, sr = min(R / z / (2. * uTan.y), .16), n = ign(gl_FragCoord.xy), a = 6.2831 * n, o = 0.; vec2 asp = vec2(uTan.y / uTan.x, 1.);
  for (int i = 0; i < AO_N; i++) { float f = (float(i) + .5) / float(AO_N), an = a + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(an), sin(an)) * asp * sr * f; vec3 q = vp(uv, linZ(rawZ(uv))) - P; float L = length(q); o += max(0., dot(q, N) / (L + 1e-4) - .10) * smoothstep(R * 1.7, R * .3, L); }
  float con = 1.;
  if (uCon > 0. && z < 60. && dot(N, uSunV) > .02) { float D = .10 + z * .022; vec3 S = P + N * (.012 + z * .0012), st = uSunV * D / float(CON_N); for (int i = 0; i < CON_N; i++) { vec3 q = S + st * (float(i) + n + .15); vec2 uv = q.xy / (-q.z * uTan) * .5 + .5; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) break; float dz = -q.z - linZ(rawZ(uv)); if (dz > .004 + z * .0009 && dz < .10 + z * .02) { con = smoothstep(.2, 1., float(i) / float(CON_N)) * .6; break; } } con = mix(con, 1., smoothstep(35., 60., z)); }
  gl_FragColor = vec4(clamp(1. - o * 2.1 / float(AO_N), 0., 1.), con, 0., 1.);
}`;
// depth-aware 1D blur, used for AO and for the light shafts
const BLUR_F = DEPTH + `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir;
void main(){ float z = linZ(rawZ(vUv)); vec4 s = texture2D(tA, vUv) * .2; float w = .2; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 uv = vUv + uDir * float(i); float q = linZ(rawZ(uv)), k = (.2 - .035 * abs(float(i))) * exp(-abs(q - z) / (z * .04 + .05)); s += texture2D(tA, uv) * k; w += k; } gl_FragColor = s / w; }`;
// single scattering through the real shadow maps
const VOL_F = '#include <packing>\n' + DEPTH + LUM + `varying vec2 vUv; uniform vec2 uTan; uniform mat4 uCamM, uM0, uM1; uniform sampler2D tS0, tS1, uNoise; uniform vec3 uCam, uVol; uniform vec2 uB; uniform float uTime, uFar1;
void main(){
  float z = linZ(rawZ(vUv)); vec3 rd = (uCamM * vec4((vUv * 2. - 1.) * uTan, -1., 0.)).xyz; float k = length(rd); rd /= k; float L = min(z * k, uVol.x), n = ign(gl_FragCoord.xy), a = 0., tau = 0., pt = 0.;
  for (int i = 0; i < VOL_N; i++) {
    float f = (float(i) + n) / float(VOL_N), t = L * f * (.35 + .65 * f), dt = t - pt; pt = t; vec3 p = uCam + rd * t; float v = 1.; vec3 c = (uM0 * vec4(p, 1.)).xyz;
    if (max(abs(c.x - .5), abs(c.y - .5)) < .49 && c.z < 1.) v = step(c.z + uB.x, unpackRGBAToDepth(texture2D(tS0, c.xy)));
    else if (uFar1 > .5) { c = (uM1 * vec4(p, 1.)).xyz; if (max(abs(c.x - .5), abs(c.y - .5)) < .49 && c.z < 1.) v = step(c.z + uB.y, unpackRGBAToDepth(texture2D(tS1, c.xy))); }
    float ns = texture2D(uNoise, p.xz * .021 + vec2(uTime * .006, p.y * .017)).r * .6 + texture2D(uNoise, p.xz * .071 + vec2(p.y * .06, -uTime * .013)).g * .4, dn = exp(-max(p.y - uVol.z, 0.) / 26.) * (.35 + 1.5 * smoothstep(.25, .8, ns));
    a += v * dn * dt * exp(-tau); tau += dn * dt * .006;
  }
  gl_FragColor = vec4(1. - exp(-a * uVol.y), 0., 0., 1.);
}`;
const PRE_F = LUM + `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx;
vec3 k(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * uPx).rgb, vec3(40.)); float m = max(c.r, max(c.g, c.b)); return c * (.012 + smoothstep(.9, 2.2, m)) / (1. + .05 * m); }
void main(){ gl_FragColor = vec4((k(vec2(-1., -1.)) + k(vec2(1., -1.)) + k(vec2(-1., 1.)) + k(vec2(1., 1.))) * .25, 1.); }`;
const STREAK_F = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uStep, uCut;
void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -7; i <= 7; i++) { float f = float(i), k = exp(-abs(f) * .30); vec3 c = texture2D(tA, vUv + vec2(f * uStep * uPx.x, 0.)).rgb; float m = max(c.r, max(c.g, c.b)); s += c * (uCut > 0. ? smoothstep(uCut, uCut * 3., m) : 1.) * k; w += k; } gl_FragColor = vec4(s / w, 1.); }`;
const DOWN_F = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; vec3 t(float x, float y){ return texture2D(tA, vUv + vec2(x, y) * uPx).rgb; }
void main(){ gl_FragColor = vec4(t(0., 0.) * .25 + (t(-1., -1.) + t(1., -1.) + t(-1., 1.) + t(1., 1.)) * .125 + (t(-2., 0.) + t(2., 0.) + t(0., -2.) + t(0., 2.)) * .0625, 1.); }`;
const UP_F = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uK; vec3 t(float x, float y){ return texture2D(tA, vUv + vec2(x, y) * uPx).rgb; }
void main(){ gl_FragColor = vec4((t(0., 0.) * 4. + (t(-1., 0.) + t(1., 0.) + t(0., -1.) + t(0., 1.)) * 2. + t(-1., -1.) + t(1., -1.) + t(-1., 1.) + t(1., 1.)) / 16. * uK, 1.); }`;
const RAY_F = DEPTH + LUM + `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uSun; uniform float uAsp;
void main(){ vec2 d = (uSun - vUv) / float(RAY_N) * .92; float j = ign(gl_FragCoord.xy); vec2 p = vUv + d * j; float w = 1., s = 0.;
  for (int i = 0; i < RAY_N; i++) { float sky = step(1., rawZ(p)); vec2 q = (p - uSun) * vec2(uAsp, 1.); s += sky * smoothstep(.7, 4., lum(texture2D(tA, p).rgb)) * exp(-dot(q, q) * 4.) * w; w *= .955; p += d; }
  gl_FragColor = vec4(vec3(s / float(RAY_N) * 1.7), 1.); }`;
const DOF_F = DEPTH + `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform vec4 uDof;
float coc(float z){ return clamp((abs(z - uDof.x) - uDof.y) / max(z, .1) * uDof.z, 0., 1.); }
void main(){ float c0 = coc(linZ(rawZ(vUv))); vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 22; i++) { float f = float(i), r = sqrt((f + .5) / 22.) * 9., a = f * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx; float c = coc(linZ(rawZ(uv))); float k = max(c, .02) * step(r * .08, max(c, c0) + .15); vec3 t = min(texture2D(tA, uv).rgb, vec3(6.)); k *= 1. + .5 * max(t.r, max(t.g, t.b)); s += t * k; w += k; } gl_FragColor = vec4(s / max(w, 1e-3), c0); }`;
const COMP_F = DEPTH + LUM + `varying vec2 vUv; uniform sampler2D tA, tBloom, tHal, tStreak, tAO, tRay, tDof, tVol; uniform vec2 uPx, uTan; uniform mat4 uCamM; uniform vec3 uWbS, uWbA; uniform float uAdapt; uniform vec3 uRayC, uVolC, uSunW, uShTint, uHiTint, uDs, uDm, uDh, uHalC; uniform vec4 uTone, uGrade, uDof; uniform float uBloomK, uHalK, uStreakK, uExp, uDuo, uDesat, uDrown, uAoOn, uVolOn, uRayOn, uLift; uniform vec4 uKeep[4];
// Lottes filmic curve on the peak channel, so a saturated colour keeps its hue right up into the shoulder; a third of per-channel response lets fire go yellow and the sun go white
vec3 curve(vec3 x){ x = max(x, 1e-6); return pow(x, vec3(uTone.x)) / (pow(x, vec3(uTone.x * uTone.y)) * uTone.z + uTone.w); }
vec3 tone(vec3 c){ float m = max(c.r, max(c.g, c.b)) + 1e-6; float p = curve(vec3(m)).x; vec3 r = c / m; float q = clamp(p, 0., 1.); r = mix(r, vec3(1.), pow(q, 7.) * .55); return mix(r * p, curve(c), .34); }
vec3 toS(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hueOf(vec3 c){ float M = max(c.r, max(c.g, c.b)), m = min(c.r, min(c.g, c.b)), d = M - m + 1e-5; float h = M == c.r ? (c.g - c.b) / d : M == c.g ? 2. + (c.b - c.r) / d : 4. + (c.r - c.g) / d; return fract(h / 6. + 1.); }
void main(){
  vec4 src = texture2D(tA, vUv); vec3 c = min(src.rgb, vec3(60.)); float d = rawZ(vUv), dye = 0.;
  // Signed ambient fraction from the Sapa Inca material. Preserve his
  // colours even where the bloom from the sky has lowered saturation.
  float keepMaterial = smoothstep(.0, .09, -src.a);
  src.a = abs(src.a);
#ifdef HQ
  if (uAoOn > 0. && d < 1.) { vec2 a = texture2D(tAO, vUv).rg; float amb = clamp(src.a, 0., 1.), ao = mix(.22 + .78 * a.r, 1., .0), k = mix(.30, 1., amb); vec3 tint = pow(vec3(ao), vec3(1.15, 1.08, 1.) - .25 * clamp(c / (max(c.r, max(c.g, c.b)) + 1e-4), 0., 1.)); c *= mix(vec3(1.), tint, k); c *= 1. - (1. - a.g) * (1. - amb) * .80; }
#endif
  // The eye discounts the light: alpha says how much of this pixel is sun and how much is sky, so dividing by that mixture recovers the dye, paint or skin itself. Only bare, undyed surfaces may drown later.
  if (d < 1. && uAdapt > 0.) { float nr = exp(-linZ(d) / 200.); vec3 w = max(mix(uWbS, uWbA, clamp((src.a - .1) / .9, 0., 1.)), vec3(.22)), r = c / w; if (c.r > c.g) r.g = min(r.g, r.r * .92); float rm = max(r.r, max(r.g, r.b)), rs = (rm - min(r.r, min(r.g, r.b))) / (rm + 1e-4); dye = smoothstep(.50, .86, rs) * nr; r *= lum(c) / max(lum(r), 1e-4); c = mix(c, r, uAdapt * (.55 + .45 * dye) * nr); }
#ifdef HQ
  if (uDof.w > .001) { vec4 b = texture2D(tDof, vUv); c = mix(c, b.rgb, smoothstep(.04, .45, b.a) * uDof.w); }
  if (uVolOn > 0.) { vec3 rd = normalize((uCamM * vec4((vUv * 2. - 1.) * uTan, -1., 0.)).xyz); float s = .5 + .5 * dot(rd, uSunW); float v = texture2D(tVol, vUv).r * (.10 + .55 * pow(s, 5.) + .7 * pow(s, 40.)) * uVolOn * (d < 1. ? 1. : .18); c += uVolC * v; }
#endif
  c += texture2D(tBloom, vUv).rgb * uBloomK; vec3 hb = texture2D(tHal, vUv).rgb; c += uHalC * max(hb.r, max(hb.g, hb.b)) * uHalK;
#ifdef HQ
  c += texture2D(tStreak, vUv).rgb * uStreakK; if (uRayOn > 0.) c += uRayC * texture2D(tRay, vUv).r * uRayOn;
#endif
  c *= uExp;
  float l = lum(c), h = hueOf(c), M = max(c.r, max(c.g, c.b)), sat = (M - min(c.r, min(c.g, c.b))) / (M + 1e-4), kp = 0.;
  for (int i = 0; i < 4; i++) { float dh = abs(fract(h - uKeep[i].x + .5) - .5); kp = max(kp, uKeep[i].z * (1. - smoothstep(uKeep[i].y * .6, uKeep[i].y, dh)) * smoothstep(uKeep[i].w - .09, uKeep[i].w + .09, sat)); } kp *= smoothstep(.006, .03, M);
  // drown the frame in one hue: shadows, mids and lights each lean to their own colour; the counter-colour (keep) is spared
  c = max(vec3(0.), mix(vec3(l), c, (uGrade.y + .10 * dye) * (1. - uDesat))); float s = smoothstep(.0, .55, l);
  if (uDrown > 0.) { vec3 t = mix(mix(uDs, uDm, smoothstep(.01, .16, l)), uDh, smoothstep(.25, 1.3, l)); c = mix(c, t * l, uDrown * (1. - .8 * dye) * (1. - .85 * kp) * (1. - .5 * smoothstep(1.5, 5., l))); }
  c *= mix(uShTint, uHiTint, s);
  if (uDuo > 0.) { vec3 bw = vec3(1.03, 1., .95) * l * 1.06; vec3 kc = max(vec3(0.), mix(vec3(l), c, 1.28)) * 1.12; c = mix(c, mix(bw, kc, max(kp, keepMaterial)), uDuo); }
  c = tone(c); c = toS(c); c = c * (1. - uLift) + uLift * uShTint * .5; c = pow(max(c, 0.), vec3(uGrade.z));
  gl_FragColor = vec4(c, lum(c));
}`;
const FIN_F = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform vec4 uFlashC; uniform float uVig, uLines, uT, uAsp; uniform vec3 uVigC; uniform float uGrain;
float L(vec2 o){ return texture2D(tA, vUv + o * uPx).a; }
float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
void main(){
  vec4 m = texture2D(tA, vUv); vec3 c = m.rgb; float nw = L(vec2(-1., -1.)), ne = L(vec2(1., -1.)), sw = L(vec2(-1., 1.)), se = L(vec2(1., 1.)), mn = min(m.a, min(min(nw, ne), min(sw, se))), mx = max(m.a, max(max(nw, ne), max(sw, se)));
  if (mx - mn > max(.035, mx * .11)) { vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); float r = max((nw + ne + sw + se) * .03125, .0078), q = 1. / (min(abs(d.x), abs(d.y)) + r); d = clamp(d * q, -8., 8.) * uPx; vec4 a = .5 * (texture2D(tA, vUv + d * (1. / 3. - .5)) + texture2D(tA, vUv + d * (2. / 3. - .5))), b = a * .5 + .25 * (texture2D(tA, vUv - d * .5) + texture2D(tA, vUv + d * .5)); c = (b.a < mn || b.a > mx) ? a.rgb : b.rgb; }
  vec2 p = (vUv - .5) * vec2(uAsp, 1.); float r = length(p);
  if (uLines > .001) { float a = atan(p.y, p.x) * 38.2, i = floor(a), f = abs(fract(a) - .5) * 2., t = floor(uT * 22.), k = h1(i + t * 17.); float ln = step(.52, k) * smoothstep(1., .25, f * (1.2 + k)) * smoothstep(.30 + .28 * h1(i * 3.1 + t), .98, r * 1.05); c = mix(c, vec3(1.), ln * uLines * .85); }
  c *= mix(vec3(1.), uVigC, uVig * smoothstep(.30, 1.15, r)); c = mix(c, uFlashC.rgb, uFlashC.a);
  { vec2 g = floor(gl_FragCoord.xy / max(1., .00085 / uPx.y)); float t = floor(uT * 24.); vec3 q = fract(vec3(g.xyx) * vec3(.1031, .1030, .0973) + t * vec3(.137, .071, .191)); q += dot(q, q.yzx + 33.33); float n = fract((q.x + q.y) * q.z) + fract((q.x + q.z) * q.y) - 1.; float y = dot(c, vec3(.3, .6, .1)); c += n * uGrain * (.35 + 1.1 * sqrt(max(y, 0.)) * (1. - y)); }
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  gl_FragColor = vec4(c, 1.);
}`;
// ---------------------------------------------------------------- grades
// con contrast, sat saturation, gam gamma, exp exposure, bloom, vig vignette, lift, sh/hi split tone multipliers (legacy), and LOOK V2: ds/dm/dh = hue the shadows/mids/lights drown in, drown 0..1 how far,
// keep = counter-colours that refuse to drown (and survive duo), hal halation, streak anamorphic flare, grain, duo 0..1 infrared near-monochrome, adapt 0..1 how far the eye discounts coloured light so skin, dye and paint keep their own hue
const g = (con, sat, gam, exp, bloom, vig, lift, sh, hi, x) => ({ con, sat, gam, exp, bloom, vig, lift, sh, hi, ds: '#808080', dm: '#808080', dh: '#808080', drown: 0, hal: 0.5, streak: 0.35, grain: 0.016, duo: 0, adapt: 0.3, keep: ['red', 'gold'], ...x });
export const GRADES = {
  neutral: g(0.20, 1.12, 1, 1.12, 0.5, 0.26, 0, '#f2f0ff', '#fff8ec', { ds: '#4a5878', dm: '#a89070', dh: '#ffe4bc', drown: 0.10 }), vivid: g(0.24, 1.26, 1, 1.0, 0.6, 0.30, 0, '#eceaff', '#fffaf0'),
  warm: g(0.22, 1.14, 1, 1.0, 0.65, 0.34, 0, '#f4e8f4', '#fff0d8', { ds: '#5a4458', dm: '#c08a50', dh: '#ffd898', drown: 0.20 }), cold: g(0.22, 1.02, 1, 0.98, 0.5, 0.34, 0, '#e0ecff', '#f0f8ff', { ds: '#22405a', dm: '#5f88a4', dh: '#dcecf4', drown: 0.28 }),
  storm: g(0.26, 1.06, 1, 0.95, 0.6, 0.42, 0, '#e0f4ec', '#fcfde4', { ds: '#0c3a34', dm: '#3c8068', dh: '#f0e080', drown: 0.35 }), dusk: g(0.24, 1.18, 1, 1.0, 0.8, 0.38, 0, '#ece0ff', '#fff0dc', { ds: '#33265c', dm: '#c05a40', dh: '#ffb060', drown: 0.28 }),
  night: g(0.18, 1.10, 1, 1.25, 0.8, 0.40, 0, '#e4eaff', '#fff8ec', { ds: '#041c44', dm: '#1a5496', dh: '#dce8ff', drown: 0.56, adapt: 0.12, keep: ['orange', 'gold'] }), moon: g(0.22, 0.95, 1, 1.25, 0.85, 0.42, 0, '#dce8ff', '#f4faff', { ds: '#0c2430', dm: '#4c7c8c', dh: '#e0f0f0', drown: 0.40, keep: ['orange', 'gold'] }),
  gold: g(0.28, 1.22, 1, 1.0, 1.0, 0.46, 0, '#f0e0f0', '#fff0cc', { ds: '#2c1408', dm: '#c07818', dh: '#ffd468', drown: 0.35, streak: 0.6 }), bone: g(0.20, 0.96, 1, 1.05, 0.65, 0.26, 0, '#f4f0f4', '#fffaf0', { ds: '#6a5448', dm: '#d0ac80', dh: '#fff0d4', drown: 0.35 }),
  white_hot: g(0.40, 1.0, 1, 1.2, 1.0, 0.30, 0, '#ffffff', '#fffaf0', { duo: 0.92, hal: 0.9 }), blood: g(0.32, 1.10, 1, 0.92, 0.8, 0.50, 0, '#fbe0e4', '#ffe8dc', { ds: '#1c0408', dm: '#a02414', dh: '#ff8848', drown: 0.45 }),
  memory: g(0.08, 0.86, 0.95, 1.08, 1.0, 0.20, 0.03, '#f6f0ff', '#fffaf0', { ds: '#706070', dm: '#c8b090', dh: '#fff2dc', drown: 0.4, hal: 1 }), lime: g(0.20, 1.06, 1, 1.02, 0.65, 0.24, 0, '#eef2f4', '#fffaf0', { ds: '#5a7078', dm: '#d8ccb0', dh: '#fffaf0', drown: 0.18 }),
  // ---- one world per level
  gallo: g(0.27, 1.12, 1, 1.18, 0.75, 0.48, 0, '#e4f6ee', '#fdfde6', { fill: 1.1, ds: '#0a342c', dm: '#2f7a5c', dh: '#f4dc4c', drown: 0.3, keep: ['red', 'yellow'], hal: 0.5 }),
  puna: g(0.26, 1.18, 1, 1.02, 0.95, 0.42, 0, '#ece4ff', '#fff2e0', { fill: 1.6, ds: '#241a78', dm: '#d0502c', dh: '#ffa838', drown: 0.26, keep: ['blue', 'gold'], adapt: 0.5, hal: 0.9, streak: 0.6 }),
  puna_night: g(0.22, 1.16, 1, 1.45, 0.9, 0.46, 0, '#e4eaff', '#fff6ea', { fill: 1.8, ds: '#081050', dm: '#2c50b8', dh: '#c8dcff', drown: 0.34, keep: ['orange', 'gold'], adapt: 0.12, hal: 0.9 }),
  sierra: g(0.23, 1.20, 1, 1.18, 0.7, 0.30, 0, '#f0ecff', '#fff6e8', { fill: 1.2, ds: '#2c3c84', dm: '#c47850', dh: '#ffc898', drown: 0.2, keep: ['cyan', 'red', 'blue'], adapt: 0.45, hal: 0.6 }),
  banos: g(0.36, 1.22, 1, 1.0, 0.75, 0.26, 0, '#fff2ea', '#fffaf2', { ds: '#34505c', dm: '#dca070', dh: '#fff0d6', drown: 0.08, keep: ['red', 'cyan', 'gold'], adapt: 0.4, hal: 0.7, streak: 0.3 }),
  cajamarca_night: g(0.22, 1.16, 1, 2.05, 0.95, 0.48, 0, '#e6e6ff', '#fff4e6', { fill: 1.8, ds: '#0c0a44', dm: '#3a3cae', dh: '#ccd0ff', drown: 0.4, keep: ['orange', 'gold'], adapt: 0.12, hal: 1 }),
  cajamarca_noon: g(0.54, 1.10, 1, 1.05, 1.0, 0.34, 0, '#ffffff', '#fffcf4', { duo: 0.95, keep: [[0.985, 0.045, 0.66], [0.112, 0.05, 0.86], [0.635, 0.045, 0.64, 0.38]], hal: 1, streak: 0.5, grain: 0.026 }),
  cajamarca_dusk: g(0.32, 1.14, 1, 1.02, 1.0, 0.50, 0, '#ffeaec', '#fff0e0', { fill: 2.2, ds: '#2a0630', dm: '#c4300e', dh: '#ff9838', drown: 0.30, keep: ['red', 'gold'], adapt: 0.5, hal: 1, streak: 0.6 }),
  rescate: g(0.32, 1.20, 1, 1.55, 1.1, 0.56, 0, '#eefaf0', '#fff2d4', { fill: 2.6, ds: '#04241c', dm: '#b87414', dh: '#ffd058', drown: 0.2, keep: ['green', 'red'], adapt: 0.06, hal: 1, streak: 0.8 }),
  vilcaconga: g(0.26, 1.04, 1, 1.45, 0.95, 0.46, 0, '#e4f4f8', '#f8fffc', { fill: 1.3, ds: '#062028', dm: '#3c8494', dh: '#dcf0ec', drown: 0.42, keep: ['orange', 'red'], adapt: 0.15, hal: 0.9 }),
  cusco: g(0.25, 1.20, 1, 1.32, 0.95, 0.42, 0, '#eee8ff', '#fff4dc', { fill: 1.5, ds: '#3a2c70', dm: '#c88420', dh: '#ffd250', drown: 0.16, keep: ['magenta', 'cyan'], adapt: 0.72, hal: 0.8, streak: 0.7 }),
  lima: g(0.24, 1.06, 1, 1.04, 0.65, 0.26, 0, '#f0f6fa', '#fffcf4', { ds: '#5c7480', dm: '#d8cbb0', dh: '#fffaf0', drown: 0.22, keep: ['red', 'orange'], hal: 0.6, streak: 0.15 }),
  title: g(0.34, 1.18, 1, 1.02, 1.1, 0.55, 0, '#f6e6ff', '#fff0dc', { ds: '#200826', dm: '#c8341c', dh: '#ffae3c', drown: 0.34, keep: ['gold', 'red'], adapt: 0.42, hal: 1, streak: 0.8 }),
};
// hue centre, half width, minimum saturation
const HUES = { magenta: [0.89, 0.07, 0.5], red: [0.985, 0.045, 0.62], gold: [0.112, 0.05, 0.80], orange: [0.06, 0.04, 0.66], yellow: [0.15, 0.04, 0.6], green: [0.36, 0.11, 0.5], cyan: [0.5, 0.07, 0.4], blue: [0.62, 0.08, 0.5], violet: [0.77, 0.07, 0.5] };
export function createPipeline() {
  const R = G.renderer, V2 = THREE.Vector2, C = h => new THREE.Color(h); R.info.autoReset = false; R.setClearColor('#000', 1);
  const hdr = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'), T = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, V = k => ({ value: k });
  const fsG = new THREE.BufferGeometry(); fsG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const fsS = new THREE.Scene(), fsM = new THREE.Mesh(fsG), fsC = new THREE.Camera(); fsM.frustumCulled = false; fsS.add(fsM); fsS.matrixAutoUpdate = fsS.matrixWorldAutoUpdate = false;
  const mk = (f, u, defines, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...extra });
  const uD = V(null), uNF = V(new V2(0.1, 4000));
  const uTan = V(new V2()), uCamM = V(new THREE.Matrix4()), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const ao = mk(AO_F, { tDepth: uD, uNF, uPx: V(new V2()), uTan, uSunV: V(new THREE.Vector3()), uCon: V(1) }, { AO_N: 9, CON_N: 7 }), blur = mk(BLUR_F, { tDepth: uD, uNF, tA: V(null), uDir: V(new V2()) }), vol = mk(VOL_F, { tDepth: uD, uNF, uTan, uCamM, uM0: V(new THREE.Matrix4()), uM1: V(new THREE.Matrix4()), tS0: V(null), tS1: V(null), uNoise: U.noise, uCam: V(new THREE.Vector3()), uVol: V(new THREE.Vector3(110, 0.02, 0)), uB: V(new V2(-0.0006, -0.0012)), uTime: U.time, uFar1: V(0) }, { VOL_N: 16 }), streak = mk(STREAK_F, { tA: V(null), uPx: V(new V2()), uStep: V(1), uCut: V(0) });
  const pre = mk(PRE_F, { tA: V(null), uPx: V(new V2()) }), down = mk(DOWN_F, { tA: V(null), uPx: V(new V2()) }), up = mk(UP_F, { tA: V(null), uPx: V(new V2()), uK: V(1) }, undefined, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
  const ray = mk(RAY_F, { tDepth: uD, uNF, tA: V(null), uSun: V(new V2()), uAsp: V(1) }, { RAY_N: 20 }), dofU = V(new THREE.Vector4(5, 1, 3, 0)), dof = mk(DOF_F, { tDepth: uD, uNF, tA: V(null), uPx: V(new V2()), uDof: dofU });
  const cu = { tDepth: uD, uNF, uTan, uCamM, tA: V(null), tBloom: V(null), tHal: V(null), tStreak: V(blank), tAO: V(null), tRay: V(null), tDof: V(null), tVol: V(null), uPx: V(new V2()), uRayC: V(C('#fff')), uVolC: V(C('#fff')), uSunW: U.sunDir, uShTint: V(C('#fff')), uHiTint: V(C('#fff')), uDs: V(C('#fff')), uDm: V(C('#fff')), uDh: V(C('#fff')), uHalC: V(new THREE.Color(1, 0.22, 0.05)), uWbS: V(C('#fff')), uWbA: V(C('#fff')), uAdapt: V(0.3), uTone: V(new THREE.Vector4(1.4, 0.97, 1, 1)), uGrade: V(new THREE.Vector4(0.16, 1.1, 1, 1)), uDof: dofU, uBloomK: V(0.6), uHalK: V(0), uStreakK: V(0), uExp: V(1), uDuo: V(0), uDesat: V(0), uDrown: V(0), uAoOn: V(0), uVolOn: V(0), uRayOn: V(0), uLift: V(0), uKeep: V([0, 1, 2, 3].map(() => new THREE.Vector4(0, 0.05, 0, 0.6))) };
  const comp = { hq: mk(COMP_F, cu, { HQ: 1 }), lq: mk(COMP_F, cu) }, fu = { tA: V(null), uPx: V(new V2()), uFlashC: V(new THREE.Vector4(1, 1, 1, 0)), uVig: V(0.2), uVigC: V(new THREE.Color(0.10, 0.08, 0.13)), uLines: V(0), uT: V(0), uAsp: V(1), uGrain: V(0.03) }, fin = mk(FIN_F, fu);
  const rt = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o }); return t; };
  let W = 1, H = 1, q = -1, main, ldr, aoT, aoB, volT, volB, stA, stB, rayT, dofT, mips = [], scale = 1, step = 0, defsQ = -1;
  const budget = frameBudget();
  const STEPS = [1, 0.92, 0.84, 0.76, 0.68, 0.6];
  function alloc() {
    for (const t of [main, ldr, aoT, aoB, volT, volB, stA, stB, rayT, dofT, ...mips]) { t?.depthTexture?.dispose(); t?.dispose(); } const Q = G.quality, w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; main = rt(w, h, { depthBuffer: true, depthTexture: dt, samples: Q >= 2 ? 4 : 0 }); ldr = rt(w, h, { type: THREE.UnsignedByteType });
    // The composite reads AO/contact from .rg and both shaft masks from .r. Keep 8 bits per channel.
    const rg = { type: THREE.UnsignedByteType, format: THREE.RGFormat }, red = { type: THREE.UnsignedByteType, format: THREE.RedFormat };
    const hq = Q >= 1, vs = Q >= 2 ? 2 : 3;
    aoT = hq ? rt(w / 2, h / 2, rg) : null; aoB = hq ? rt(w / 2, h / 2, rg) : null;
    volT = hq ? rt(w / vs, h / vs, red) : null; volB = hq ? rt(w / vs, h / vs, red) : null;
    stA = hq ? rt(w / 8, h / 8) : null; stB = hq ? rt(w / 8, h / 8) : null; if (defsQ !== Q) { defsQ = Q; vol.defines.VOL_N = Q >= 2 ? 26 : 15; vol.needsUpdate = true; ao.defines.AO_N = Q >= 2 ? 14 : 9; ao.needsUpdate = true; } rayT = Q >= 1 ? rt(w / 4, h / 4, red) : null; dofT = null; mips = []; const n = Q >= 1 ? 6 : 5, b0 = Q >= 1 ? 2 : 4; for (let i = 0; i < n; i++) mips.push(rt(w / b0 / (1 << i), h / b0 / (1 << i))); q = Q; uD.value = dt;
  }
  const pass = (m, target, clear = false) => { fsM.material = m; R.setRenderTarget(target); R.render(fsS, fsC); }, px = (u, t) => u.value.set(1 / t.width, 1 / t.height);
  // ---------------------------------------------------------------- animated look parameters
  const resolveG = x => { const b = { ...GRADES.neutral, ...(typeof x === 'string' ? GRADES[x] : x) }; const nrm = h => { const c = C(h), l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; return c.multiplyScalar(1 / Math.max(l, 0.02)); }; return { ...b, sh: C(b.sh), hi: C(b.hi), ds: nrm(b.ds), dm: nrm(b.dm), dh: nrm(b.dh) }; }; let gr = resolveG('neutral'), gFrom = gr, gTo = gr, gT = 1, gDur = 0; const mixG = (a, b, t) => { const o = {}; for (const k in b) o[k] = k === 'keep' ? (t < 0.5 ? a[k] : b[k]) : b[k].isColor ? a[k].clone().lerp(b[k], t) : lerp(a[k], b[k], t); return o; };
  const fl = { c: C('#fff'), t: 1, d: 0 }, ease = { vig: 0, vigT: 0, des: 0, desT: 0, lin: 0, linT: 0, duo: 0, duoF: 0, duoT: 0, duoK: 1, duoD: 0, dof: 0, dofT: 0 }, sunP = new THREE.Vector3(), SF = new V2(), cp = new THREE.Vector3(); let rayK = 0, clock = 0;
  const P = {
    grades: GRADES,
    resize(w, h) {
      const Q = G.quality, dpr = window.devicePixelRatio || 1;
      const ratio = G.test ? Math.min(dpr, Q >= 2 ? 1.75 : Q >= 1 ? 1.25 : 1) : pixelRatio(Q, w, h, dpr);
      R.setDrawingBufferSize(Math.max(1, w), Math.max(1, h), ratio);
      R.getDrawingBufferSize(SF);
      if (W === SF.x && H === SF.y && q === Q && main && main.width === Math.max(2, Math.round(W * scale)) && main.height === Math.max(2, Math.round(H * scale))) return;
      W = SF.x; H = SF.y; alloc();
    },
    /** 0 low, 1 medium, 2 high. Also switches shadow cascades (sky reads G.quality). */
    setQuality(n) { budget.reset(); P.wish = null; G.lean = 0;
      if (n === G.quality && main && !step) return;
      G.quality = n; scale = 1; step = 0; P.resize(innerWidth, innerHeight); G.scene?.traverse(o => { for (const m of [].concat(o.material || [])) if (m.userData.toon) m.needsUpdate = true; }); },
    /** name from GRADES or a partial {con,sat,gam,exp,bloom,vig,lift,sh,hi}; dur seconds */
    setGrade(name = 'neutral', dur = 1) { if (typeof name === 'string' && !GRADES[name]) name = 'neutral'; gFrom = gr; gTo = resolveG(name || 'neutral'); gT = dur > 0 ? 0 : 1; gDur = dur; if (!dur) gr = gTo; },
    /** {focus: metres | Object3D | Vector3, range: sharp half-depth (m), amount 0..1} or null */
    setDof(o) { P.dof = o || null; ease.dofT = o ? o.amount ?? 1 : 0; },
    flash(color = '#fff', dur = 0.25) { fl.c.set(color); fl.t = 0; fl.d = Math.max(0.01, dur); },
    vignette(v = 0) { ease.vigT = v; }, desat(v = 0) { ease.desT = clamp(v); }, speedlines(v = 0) { ease.linT = clamp(v); },
    /** keep: hue names (red gold orange yellow green cyan blue violet) or degrees. null / amount 0 turns it off. */
    duotone(o) { ease.duoF = ease.duo; ease.duoT = o ? o.amount ?? 1 : 0; ease.duoK = 0; ease.duoD = o?.dur ?? 0.8; if (o) P.duoKeep = o.keep || ['red', 'gold']; },
    /** compile what the level needs while the screen is still black. ms: patience */
    async warm(ms = 9000) { if (!main) P.resize(innerWidth, innerHeight); R.setRenderTarget(main); let p = null; try { p = R.compileAsync(G.scene, G.camera); } catch (e) { console.warn('warm', e.message); } R.setRenderTarget(null); if (p) await Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, ms))]); },
    /** automatic quality as it stands */ get auto() { return { scale, step, lean: G.lean || 0, wish: P.wish, ms: budget.ms }; },
    /** the current look parameters (read only) */ get grade() { return gr; },
    /** drop every temporary effect (used between scenes) */
    resetFx() { Object.assign(ease, { vig: 0, vigT: 0, des: 0, desT: 0, lin: 0, linT: 0, duo: 0, duoF: 0, duoT: 0, duoK: 1, dof: 0, dofT: 0 }); fl.t = 1; fl.d = 0; P.dof = null; },
    render(dt = 1 / 60, elapsed = dt) {
      if (q !== G.quality) P.resize(innerWidth, innerHeight); if (!main) P.resize(innerWidth, innerHeight); const Q = q, cam = G.camera, sky = G.sky, HQ = Q >= 1; clock += dt; R.info.reset();
      // hold the frame rate: first fewer pixels (small steps nobody sees), then leaner shadows and plants (G.lean 1, 2). If that is still not enough the next level loads one quality lower (core/level.js reads P.wish)
      const automatic = G.qualityOverride == null && G.progress?.settings?.quality == null;
      if (G.test || !automatic || document.hidden || G.RUN?.busy || G.paused || !G.L) budget.reset();
      else {
        const change = budget.sample(elapsed);
        if (change > 0) {
          if (step < STEPS.length - 1) { scale = STEPS[++step]; alloc(); }
          else if ((G.lean || 0) < 2) G.lean = (G.lean || 0) + 1;
          else if (Q > 0) P.wish = Q - 1;
        } else if (change < 0) {
          P.wish = null;
          if (G.lean) G.lean--;
          else if (step > 0) { scale = STEPS[--step]; alloc(); }
        }
      }
      // ---- ease parameters
      if (gT < 1) { gT = Math.min(1, gT + dt / gDur); gr = mixG(gFrom, gTo, gT * gT * (3 - 2 * gT)); } const k = 1 - Math.exp(-dt * 7); ease.vig += (ease.vigT - ease.vig) * k; ease.des += (ease.desT - ease.des) * k; ease.lin += (ease.linT - ease.lin) * (1 - Math.exp(-dt * 14)); ease.dof += (ease.dofT - ease.dof) * k; if (ease.duoK < 1) { ease.duoK = ease.duoD > 0 ? Math.min(1, ease.duoK + dt / ease.duoD) : 1; ease.duo = lerp(ease.duoF, ease.duoT, ease.duoK * ease.duoK * (3 - 2 * ease.duoK)); } if (fl.t < fl.d) fl.t += dt;
      // ---- scene
      cam.updateMatrixWorld(); sky?.sync?.(); R.setRenderTarget(main); R.clear(); R.render(G.scene, cam); sky?.unhide?.(); packTick(); uNF.value.set(cam.near, cam.far); const sun2 = HQ && sky?.state?.sunVisible > 0.02;
      { const t = Math.tan(cam.fov / 114.5916); uTan.value.set(t * cam.aspect, t); uCamM.value.copy(cam.matrixWorld); }
      const sh0 = sky?.sun?.shadow, sh1 = sky?.far?.shadow, blurTo = (A, B, k) => { blur.uniforms.tA.value = A.texture; blur.uniforms.uDir.value.set(k / A.width, 0); pass(blur, B); blur.uniforms.tA.value = B.texture; blur.uniforms.uDir.value.set(0, k / A.height); pass(blur, A); };
      if (HQ) { ao.uniforms.uSunV.value.copy(U.sunDir.value).transformDirection(cam.matrixWorldInverse); ao.uniforms.uCon.value = sky?.sun?.intensity > 0.05 ? 1 : 0; px(ao.uniforms.uPx, aoT); pass(ao, aoT); blurTo(aoT, aoB, 1); cu.tAO.value = aoT.texture; cu.uAoOn.value = 1; } else cu.uAoOn.value = 0;
      // ---- light shafts: march the shadow map through dust
      const shafts = sky?.state?.shafts ?? 0.3; if (HQ && sh0?.map && shafts > 0.01 && sky.sun.intensity > 0.02) { const u = vol.uniforms; u.tS0.value = sh0.map.texture; u.uM0.value.copy(sh0.matrix); u.uFar1.value = sh1?.map && sky.far.castShadow ? 1 : 0; u.tS1.value = sh1?.map?.texture || sh0.map.texture; if (sh1) u.uM1.value.copy(sh1.matrix); u.uCam.value.copy(cam.position); u.uVol.value.set(Q >= 2 ? 170 : 130, 0.0015 + shafts * 0.0075, U.dust.value.z); pass(vol, volT); blurTo(volT, volB, 1); cu.tVol.value = volT.texture; cu.uVolC.value.copy(U.sunColor.value).lerp(U.skyGlow.value, 0.25); cu.uVolOn.value = 0.25 + shafts * 0.95; } else cu.uVolOn.value = 0;
      // ---- bloom pyramid; a horizontal streak is pulled from its third level
      pre.uniforms.tA.value = main.texture; px(pre.uniforms.uPx, main); pass(pre, mips[0]); for (let i = 1; i < mips.length; i++) { down.uniforms.tA.value = mips[i - 1].texture; px(down.uniforms.uPx, mips[i - 1]); pass(down, mips[i]); }
      if (HQ && gr.streak > 0) { const u = streak.uniforms; u.tA.value = mips[2].texture; px(u.uPx, mips[2]); u.uStep.value = 1.6; u.uCut.value = 1.1; pass(streak, stA); u.tA.value = stA.texture; u.uStep.value = 9; u.uCut.value = 0; pass(streak, stB); cu.tStreak.value = stB.texture; cu.uStreakK.value = gr.streak * 0.55; } else cu.uStreakK.value = 0;
      R.autoClear = false; for (let i = mips.length - 1; i > 0; i--) { up.uniforms.tA.value = mips[i].texture; px(up.uniforms.uPx, mips[i]); up.uniforms.uK.value = 0.8; pass(up, mips[i - 1]); } R.autoClear = true; cu.tBloom.value = mips[0].texture; cu.tHal.value = mips[Math.min(2, mips.length - 1)].texture; cu.uBloomK.value = gr.bloom * 0.16; cu.uHalK.value = gr.hal * 0.06;
      // ---- god rays past silhouettes beyond the shadow maps
      let want = 0; if (sun2) { sunP.copy(U.sunDir.value); cam.getWorldDirection(cp); const f = cp.dot(sunP); if (f > 0.15) { sunP.multiplyScalar(1000).add(cam.position).project(cam); want = clamp(1.6 - Math.hypot(sunP.x, sunP.y) * 0.62) * clamp((f - 0.15) * 3); ray.uniforms.uSun.value.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5); } } rayK += (want - rayK) * (G.test ? 1 : 1 - Math.exp(-dt * 6)); if (rayK > 0.01 && HQ) { ray.uniforms.tA.value = main.texture; ray.uniforms.uAsp.value = cam.aspect; pass(ray, rayT); cu.tRay.value = rayT.texture; cu.uRayC.value.copy(U.skyGlow.value).lerp(U.sunColor.value, 0.4); cu.uRayOn.value = rayK * (0.25 + 0.5 * shafts); } else cu.uRayOn.value = 0;
      // ---- dof
      if (HQ && ease.dof > 0.01) { const f = P.dof?.focus; let z = typeof f === 'number' ? f : f ? cam.position.distanceTo(f.isObject3D ? f.getWorldPosition(cp) : f.pos || f) : dofU.value.x; if (!dofT) dofT = rt(main.width / 2, main.height / 2); dofU.value.set(z, P.dof?.range ?? Math.max(0.5, z * 0.18), 2.2, ease.dof); dof.uniforms.tA.value = main.texture; px(dof.uniforms.uPx, dofT); pass(dof, dofT); cu.tDof.value = dofT.texture; } else dofU.value.w = 0;
      // ---- composite + final
      { // tone curve constants from contrast: mid grey stays put, the shoulder reaches white at hdrMax
        const a = 1.12 + gr.con * 1.25, d = 0.97, mi = 0.18, mo = 0.175, hm = 9, am = Math.pow(mi, a), ah = Math.pow(hm, a), dm = Math.pow(mi, a * d), dh = Math.pow(hm, a * d), dn = (dh - dm) * mo; cu.uAdapt.value = gr.adapt; const nz = c => c.multiplyScalar(1 / Math.max(0.02, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722)); nz(cu.uWbS.value.copy(U.sunColor.value)); if (sky?.hemi) nz(cu.uWbA.value.copy(sky.hemi.color).lerp(sky.hemi.groundColor, 0.35)); cu.uTone.value.set(a, d, (-am + ah * mo) / dn, (dh * am - ah * dm * mo) / dn); }
      { const K = ease.duo > 0.001 && P.duoKeep || gr.keep || []; cu.uKeep.value.forEach((v, i) => { const x = K[i]; if (x == null) return v.set(0, 0.05, 0, 0.6); const a = Array.isArray(x) ? x : typeof x === 'number' ? [((x / 360) % 1 + 1) % 1, 0.05, 0.6] : HUES[x] || HUES.red; v.set(a[0], a[1], a[3] ?? 1, a[2] ?? 0.6); }); }
      cu.tA.value = main.texture; px(cu.uPx, main); cu.uShTint.value.copy(gr.sh); cu.uHiTint.value.copy(gr.hi); cu.uDs.value.copy(gr.ds); cu.uDm.value.copy(gr.dm); cu.uDh.value.copy(gr.dh); cu.uDrown.value = gr.drown; U.person.value = (gTo?.fill || 1) + 1.5 * Math.max(0, gr.drown - .1) + gr.duo; cu.uGrade.value.set(gr.con, gr.sat, gr.gam, 0); cu.uExp.value = gr.exp * (sky?.state?.exposure ?? 1); cu.uLift.value = gr.lift; cu.uDuo.value = Math.max(ease.duo, gr.duo); cu.uDesat.value = ease.des; pass(HQ ? comp.hq : comp.lq, ldr);
      fu.tA.value = ldr.texture; px(fu.uPx, ldr); fu.uVig.value = clamp(gr.vig + ease.vig); fu.uGrain.value = gr.grain * (G.noGrain ? 0 : 1); fu.uLines.value = ease.lin; fu.uT.value = clock; fu.uAsp.value = cam.aspect; const fk = fl.t < fl.d ? 1 - fl.t / fl.d : 0; tmpS.copy(fl.c).convertLinearToSRGB(); fu.uFlashC.value.set(tmpS.r, tmpS.g, tmpS.b, fk * fk); pass(fin, null);
    },
  }; const tmpS = C('#fff'); on('stage', P.resetFx);
  on('level-loaded', () => {
    // Roads and terrain add chunks as the player moves.
    G.L.group.traverse(o => {
      trimBatch(o);
      if (o === G.terrain?.group || o.name?.startsWith('road:')) o.addEventListener('childadded', e => trimBatch(e.child));
    });
  });
  return P;
}
