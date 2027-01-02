// Shaders for fx.js. Everything is lit by the same sun and sky uniforms as the world, so dust glows against the light and goes blue in shade.
// Blending is premultiplied everywhere: rgb already carries its weight, alpha 0 is pure light, alpha 1 hides what is behind.
import { GLSL } from './materials.js';
const N = `
float fxH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fxV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fxH(i), fxH(i + vec2(1., 0.)), f.x), mix(fxH(i + vec2(0., 1.)), fxH(i + 1.), f.x), f.y); }
float fxF(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * fxV(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return v; }
`;
// shared light for anything made of haze: N faces the lens as a soft ball, d is thickness
const HAZE = `
uniform vec3 fxPLp[4], fxPLc[4];
vec3 fxAmb(vec3 n){ return mix(uSkyGround * .55, mix(uSkyMid, uSkyHorizon, .5) * .62, n.y * .5 + .5); }
vec3 fxPoint(vec3 wp){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 d = fxPLp[i] - wp; float q = dot(d, d); c += fxPLc[i] / (1.2 + q); } return c; }
vec3 fxHaze(vec3 alb, vec3 n, float d, vec3 wp, float back){
  vec3 v = normalize(wp - cameraPosition); float c = dot(v, uSunDir), wrap = clamp(dot(n, uSunDir) * .62 + .38, 0., 1.);
  float through = exp(-d * 1.9 * (1. - wrap)); float fwd = (pow(max(c, 0.), 9.) * 2.1 + pow(max(c, 0.), 2.5) * .5) * (1. - d * .72) * back;
  return alb * (fxAmb(n) + uSunColor * (wrap * through * .8 + fwd)); }
float fxFar(vec3 wp){ return exp(-max(0., length(wp - cameraPosition) - uFogNear) / max(1., uFogFar - uFogNear) * 2.2); }
`;
export const QUAD_V = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
// ---------------------------------------------------------------- sprite atlas, 4 x 4. rg normal, b thickness / tone, a coverage
export const CELLS = { puff: 0, puff1: 1, puff2: 2, puff3: 3, wisp: 4, wisp1: 5, glow: 6, core: 7, leaf: 8, feather: 9, flake: 10, drop: 11, chip: 12, petal: 13, glint: 14, crown: 15 };
export const ATLAS_F = N + `
varying vec2 vUv; uniform float fxCell;
float puff(vec2 p, float s){ vec2 w = vec2(fxF(p * 1.5 + s * 13.1), fxF(p * 1.5 + s * 13.1 + 31.)) - .5; vec2 q = p + w * .62; float n = fxF(q * 2.3 + s * 5.7), m = fxF(q * 5.2 + s * 9.); float r = length(p * vec2(1., 1.08)); return max(0., (1. - smoothstep(.12, .93, r + (n - .5) * .78)) * (.62 + .5 * n + .3 * (m - .5))); }
float wisp(vec2 p, float s){ p.x += .22 * sin(p.y * 2.6 + s * 4.) + .5 * (fxF(p * 1.3 + s * 3.) - .5); float n = fxF(vec2(p.x * 3.4, p.y * 1.1) + s * 8.); float e = (1. - smoothstep(.1, .9, abs(p.x) * 1.35)) * (1. - smoothstep(.35, .97, abs(p.y))); return max(0., e * smoothstep(.34, .78, n) * 1.15); }
float H(vec2 p){ return fxCell < 3.5 ? puff(p, fxCell + 1.) : wisp(p, fxCell); }
void main(){
  vec2 p = vUv * 2. - 1.; float r = length(p); vec3 n = vec3(0., 0., 1.); float b = .5, a = 0.;
  if (fxCell < 5.5) { float h = H(p), e = .035; vec2 g = vec2(H(p + vec2(e, 0.)) - h, H(p + vec2(0., e)) - h) / e; n = normalize(vec3(-g * .55 + p * .55, .75)); b = clamp(h, 0., 1.); a = smoothstep(0., .72, h) * (1. - smoothstep(.86, .99, max(abs(p.x), abs(p.y)))); }
  else if (fxCell < 6.5) { a = pow(max(0., 1. - r), 2.4); b = a; }
  else if (fxCell < 7.5) { a = exp(-r * r * 22.) + .22 * pow(max(0., 1. - r), 3.); b = a; }
  else if (fxCell < 8.5) { float w = .36 * pow(max(0., 1. - p.y * p.y), .8) * (1. - .25 * p.y); float d = abs(p.x + .06 * sin(p.y * 3.)) ; a = smoothstep(.02, -.02, d - w); float vein = smoothstep(.03, .0, d) + .4 * smoothstep(.05, .0, abs(fract((p.y + d * .9) * 5.) - .5) - .02) * step(d, w); b = .55 + .25 * fxF(p * 4.) + .2 * vein; n = normalize(vec3(p.x * 2.2, .2 * p.y, 1.)); }
  else if (fxCell < 9.5) { float c = .10 * sin(p.y * 1.7 + .4), w = .22 * smoothstep(-1., -.55, p.y) * pow(max(0., 1. - max(0., p.y) * max(0., p.y)), .6); float d = p.x - c, barb = fract(abs(d) * 1.1 - p.y * 9.); float split = smoothstep(.0, .12, abs(p.y - .18 - abs(d) * .8)) ; a = smoothstep(.02, -.02, abs(d) - w * (.9 + .1 * barb)) * mix(1., split, step(0., d)) * step(-.75, p.y); a = max(a, smoothstep(.022, .006, abs(d)) * step(-.96, p.y) * step(p.y, .8)); b = .5 + .28 * barb + .3 * smoothstep(.03, .0, abs(d)); n = normalize(vec3(sign(d) * .5, 0., 1.)); }
  else if (fxCell < 10.5) { float q = atan(p.y, p.x), k = cos(q * 6.) * .5 + .5; a = pow(max(0., 1. - r), 1.5) * (.55 + .45 * k) + exp(-r * r * 40.) * .6; b = .9; }
  else if (fxCell < 11.5) { vec2 q = p * vec2(1.9, .95); float d = length(q); a = smoothstep(.95, .55, d); b = .35 + .65 * smoothstep(.5, .0, length(q - vec2(-.25, .3))); n = normalize(vec3(q, .5)); }
  else if (fxCell < 12.5) { vec2 q = p; float d = max(dot(q, vec2(.9, .3)), max(dot(q, vec2(-.5, .85)), max(dot(q, vec2(-.75, -.5)), dot(q, vec2(.45, -.9))))) + (fxF(p * 3.) - .5) * .18; a = smoothstep(.66, .62, d); float f = step(.0, dot(q, vec2(.6, -.5)) + .1); n = normalize(vec3(mix(-.7, .6, f), mix(.5, -.4, f), .7)); b = .5 + .5 * fxF(p * 6.); }
  else if (fxCell < 13.5) { float w = .62 * sqrt(max(0., 1. - p.y * p.y)) * (.72 + .28 * p.y); float notch = .16 * exp(-p.x * p.x * 40.); a = smoothstep(.03, -.03, abs(p.x) - w) * step(p.y, .94 - notch); b = .62 + .3 * p.y + .1 * fxF(vec2(p.x * 9., p.y * 2.)); n = normalize(vec3(p.x * 1.4, p.y * .5, 1.)); }
  else if (fxCell < 14.5) { a = exp(-r * r * 26.) + .55 * exp(-abs(p.y) * 46.) * pow(max(0., 1. - abs(p.x)), 2.5) + .16 * exp(-abs(p.x) * 50.) * pow(max(0., 1. - abs(p.y)), 4.); b = a; }
  else { float y = p.y * .5 + .5, x = abs(p.x), w = .25 + .55 * y; float lobes = .62 + .32 * abs(sin(p.x * 8.5 + 1.)) ; a = smoothstep(.10, .0, abs(x - w * .9)) * step(y, lobes) * (1. - y * .6) + .7 * smoothstep(.10, .03, length(vec2(p.x + .2, (y - .78) * 1.6))) + .6 * smoothstep(.08, .02, length(vec2(p.x - .34, (y - .68) * 1.6))) + .35 * step(y, .3) * step(x, w) * (1. - y * 3.); b = .8; n = normalize(vec3(p.x, .4, .8)); }
  gl_FragColor = vec4(n.xy * .5 + .5, b, clamp(a, 0., 1.));
}`;
// ---------------------------------------------------------------- particles: born on the CPU, live on the GPU
export const PART_V = GLSL.uniforms + HAZE + `
attribute vec4 a0, a1, a2, a3, a4, a5, a6; uniform float fxNow;
varying vec2 vUv, vUv0; varying vec4 vC; varying vec3 vWP, vR, vU, vPL; varying vec4 vM; varying vec2 vG; // vG: floor, softness; vM: lit, add, heat, thickness gain
void main(){
  float age = fxNow - a0.w, k = age / a1.w; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float dr = max(a2.z, .04), ex = exp(-dr * age), vt = (1. - ex) / dr, lag = age - vt, s = a5.x; vec3 vel = a1.xyz * ex; vel.y -= a2.w * vt; vel.xz += uWind * a5.w * (1. - ex);
  vec3 p = a0.xyz + a1.xyz * vt; p.y -= a2.w * lag / dr; p.xz += uWind * (a5.w * lag);
  if (a4.w > 0.) { vec3 f = p * .55 + s * 17.; float t = fxNow * .7; p += a4.w * min(1., age * 1.4) * vec3(sin(f.y * 1.7 + t * 1.3) + .5 * sin(f.z * 3.1 - t * 2.), .55 * sin(f.x * 1.9 + t), cos(f.y * 1.4 - t * 1.1) + .5 * sin(f.x * 2.7 + t * 1.7)); }
  float sz = mix(a2.x, a2.y, 1. - pow(1. - k, 2.2)); float lo = a4.z + (a6.y > .5 && a6.y < 1.5 ? sz * .12 : .015); bool down = p.y < lo; p.y = max(p.y, lo);
  vec3 toC = cameraPosition - p; float D = length(toC); toC /= max(D, .001); sz = max(sz, D * (a6.y < .5 ? .0030 : a6.y > 1.5 ? .0012 : 0.)); vec3 R, Up; float sp = length(vel);
  if (a5.z > 0. && !down) { Up = vel / max(sp, .001); R = normalize(cross(Up, toC)); float L = sz + sp * a5.z; R *= sz; Up *= L; }
  else if (a6.y > 1.5) { float a = a4.y * age * (down ? 0. : 1.) + s * 40., b = a4.y * age * (down ? 0. : .63) + s * 91.; if (down) { a = 1.57; } vec3 h = vec3(cos(s * 50. + b), 0., sin(s * 50. + b)); vec3 q = vec3(-h.z * cos(a), sin(a), h.x * cos(a)); R = h * sz; Up = (down ? vec3(-h.z, 0., h.x) : q) * sz; if (down) p.y += .006; }
  else { float a = s * 6.283 * step(.5, abs(a4.y) + step(.5, a6.y)) + a4.y * age, c = cos(a), n = sin(a); vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); R = (X * c + Y * n) * sz; Up = (Y * c - X * n) * sz; }
  vec3 wp = p + R * position.x + Up * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  vG = vec2(a4.z, sz * .45 + .01); float cell = a4.x; vUv0 = position.xy * .5 + .5; vUv = (vec2(mod(cell, 4.), floor(cell / 4.)) + mix(vec2(.01), vec2(.99), vUv0)) * .25; vWP = wp; vR = normalize(R); vU = normalize(Up);
  float al = a6.x * smoothstep(0., max(a6.w, .001), k) * (1. - smoothstep(a3.w, 1., k)) * (a6.y > .5 && a6.y < 1.5 ? smoothstep(.25, 1.1 + sz, D) : 1.);
  vC = vec4(a3.rgb, al); vM = vec4(a6.y, a6.z, a5.y * pow(1. - k, 3.), s); vPL = a6.y > .5 ? fxPoint(p) : vec3(0.);
  if (a6.y < .5) vC.a *= .72 + .5 * sin(fxNow * (9. + s * 30.) + s * 70.) * step(.01, a4.w) + .28 * step(a4.w, .01);
}`;
export const PART_F = GLSL.all + HAZE + `
uniform sampler2D fxAtlas; uniform float fxNow; varying vec2 vUv, vUv0; varying vec4 vC; varying vec3 vWP, vR, vU, vPL; varying vec4 vM; varying vec2 vG;
void main(){
  vec2 uv = vUv; bool haze = vM.x > .5 && vM.x < 1.5;
  if (haze) { vec2 w = texture2D(uNoise, vUv0 * .55 + vM.w * 7. + fxNow * .035).rg - .5; w *= (1. - abs(vUv0 * 2. - 1.)); uv += w * .085; }
  vec4 t = texture2D(fxAtlas, uv); float a = t.a * vC.a; if (haze) a *= smoothstep(-.1, 1., (vWP.y - vG.x) / vG.y); if (a < .003) discard; vec3 n2 = vec3(t.rg * 2. - 1., 0.); n2.z = sqrt(max(.05, 1. - dot(n2.xy, n2.xy))); vec3 c;
  if (vM.x < .5) { c = vC.rgb * fxFar(vWP); }
  else if (haze) { vec3 F = cross(vR, vU), n = normalize(vR * n2.x + vU * n2.y + normalize(cameraPosition - vWP) * n2.z); c = fxHaze(vC.rgb, n, t.b, vWP, 1.) + vC.rgb * vPL * (.4 + .6 * (1. - t.b)); c += vM.z * vec3(2.6, .72, .12) * t.b; c = toonFog(c, vWP); }
  else { vec3 F = normalize(cross(vR, vU)), n = normalize(vR * n2.x + vU * n2.y + F * n2.z); vec3 V = normalize(cameraPosition - vWP); if (dot(n, V) < 0.) n = -n; float nl = dot(n, uSunDir); vec3 al = vC.rgb * (.55 + .8 * t.b);
    c = al * (fxAmb(n) + uSunColor * (max(nl, 0.) + .45 * max(-nl, 0.)) + vPL); if (vM.x > 2.5) { float h = pow(max(dot(reflect(-V, n), uSunDir), 0.), 18.); c = al * (.25 + fxAmb(n)) + vec3(5., 3.4, 1.2) * h * uSunColor + al * uSunColor * max(nl, 0.) + al * vPL * 2.; } c = toonFog(c, vWP); }
  gl_FragColor = vec4(c * a, a * (1. - vM.y));
}`;
// ---------------------------------------------------------------- flames
export const FIRE_V = GLSL.uniforms + `
attribute vec4 f0, f1; varying vec2 vP; varying vec4 vF; varying vec3 vWP; uniform float fxNow;
void main(){ vec3 p = f0.xyz; float s = f0.w; vec3 d = cameraPosition - p; d.y = 0.; d = normalize(d + vec3(1e-4, 0., 0.)); vec3 r = vec3(d.z, 0., -d.x);
  float y = position.y * .5 + .5; vec2 w = uWind * (.10 + .05 * sin(fxNow * 2.3 + f1.x * 9.)); vec3 wp = p + r * position.x * s * .78 + vec3(0., y * s * 1.95 - s * .12, 0.) + vec3(w.x, 0., w.y) * y * y * s * .8 + d * s * f1.y;
  vP = vec2(position.x, y); vF = vec4(f1.x, f1.z, f1.w, s); vWP = wp; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`;
export const FIRE_F = GLSL.uniforms + HAZE + `
uniform float fxNow; varying vec2 vP; varying vec4 vF; varying vec3 vWP;
float nz(vec2 p){ return texture2D(uNoise, p).r; }
void main(){
  float y = vP.y, t = fxNow * (.95 + .25 * vF.x), sd = vF.x * 3.7; vec2 p = vP; p.x += (texture2D(uNoise, vec2(sd + p.x * .10, y * .32 - t * .42)).g - .5) * 1.25 * smoothstep(.02, .9, y); p.x += .12 * sin(y * 6. - t * 7. + sd * 9.) * y;
  float n = nz(vec2(p.x * .20 + sd, y * .26 - t * .62)) * .62 + nz(vec2(p.x * .52 + sd * 2., y * .50 - t * 1.05)) * .38;
  float body = .86 * pow(max(0., 1. - y), .74) * smoothstep(-.10, .16, y) + .03, d = 1. - abs(p.x) / max(body, .02);
  float f = d * .98 + (n - .50) * 2.9 - y * .36; f *= smoothstep(1., .72, y); float e = smoothstep(.0, .55, f), core = smoothstep(.45, 1.35, f + (1. - y) * .25);
  vec3 c = vec3(1., .16, .018) * e * 1.5 + vec3(1., .42, .07) * pow(e, 2.) * 1.7 * core + vec3(1., .74, .34) * core * core * 2.6; c += vec3(.10, .16, .5) * smoothstep(.12, .0, y) * e * .5;
  float k = vF.y * fxFar(vWP); gl_FragColor = vec4(c * k, clamp(e * .5 * k, 0., 1.)); }`;
// ---------------------------------------------------------------- marks: flat shapes laid in the world. Same vertex stage for light (rings, cuts) and ground decals
export const MARK_V = GLSL.uniforms + `
attribute vec4 m0, m1, m2, m3, m4; uniform float fxNow; varying vec2 vP; varying vec4 vC, vA; varying vec3 vWP, vX, vY; varying float vK, vT;
void main(){ float age = fxNow - m0.w, k = age / m1.w; if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } float g = m4.x > 0. ? mix(m4.x, 1., 1. - pow(1. - k, m4.y)) : 1.;
  vec3 wp = m0.xyz + (m1.xyz * position.x + m2.xyz * position.y) * g; vP = position.xy; vC = m3; vA = m4; vWP = wp; vX = m1.xyz; vY = m2.xyz; vK = k; vT = m2.w; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`;
export const LIGHT_F = GLSL.all + HAZE + N + `
uniform float fxNow; varying vec2 vP; varying vec4 vC, vA; varying vec3 vWP, vX, vY; varying float vK, vT;
void main(){
  float r = length(vP), a = atan(vP.y, vP.x), i = 0., al = 0.; vec3 c = vC.rgb;
  if (vT < .5) { float w = .020 + .05 * vK, br = .25 + .75 * smoothstep(.3, .7, texture2D(uNoise, vec2(a * .16 + vA.z, vA.z)).r); i = exp(-pow((r - .90) / w, 2.)) * br + .10 * smoothstep(.45, .9, r) * smoothstep(.95, .9, r) * br; i *= pow(1. - vK, 1.7); }
  else if (vT < 1.5) { // a cut: the far edge of a blade's travel, drawn by what it stirred
    float q = a - 1.5708; q -= 6.2832 * floor((q + 3.14159) / 6.2832); q *= vA.w; float half_ = vA.z * .5, head = mix(-half_, half_ * 1.02, min(1., vK * 2.1)), back = head - q; float seen = step(0., back) * step(-half_, q); float tail = exp(-back * (1.5 + 5. * vK)); 
    float edge = smoothstep(.995, .965, r) * (exp(-(.97 - r) * 46.) * 1.25 + .26 * exp(-(.97 - r) * 9.)); float st = texture2D(uNoise, vec2(r * 1.6, q * .09 + vC.a * .1)).b; i = seen * tail * edge * (.62 + .6 * st) * smoothstep(1., .55, vK) * smoothstep(0., .25, half_ + q + .05); }
  else if (vT < 2.5) { float x = vP.x, y = vP.y * .5 + .5, h = min(1., vK * 2.6); float w = .30 * (1. - y) + .02; i = exp(-pow(x / w, 2.) * 3.) * smoothstep(h, h - .12, y) * smoothstep(h - .95, h, y) * (1. - vK) * 1.2; }
  else if (vT < 3.5) { i = (exp(-r * r * 14.) * 1.2 + .35 * pow(max(0., 1. - r), 2.)) * pow(1. - vK, 1.5) * (1. - smoothstep(.8, 1., r)); }
  else { float w = .10 + .12 * vK, n = texture2D(uNoise, vec2(a * .48 + vA.z, r * .5 - vK * .4)).r; al = exp(-pow((r - .78) / w, 2.)) * smoothstep(.22, .72, n) * pow(1. - vK, 1.3) * vC.a; if (al < .003) discard; c = toonFog(fxHaze(vC.rgb, normalize(vec3(vP.x, 1.6, -vP.y)), al * .8, vWP, 1.) + vC.rgb * fxPoint(vWP), vWP); gl_FragColor = vec4(c * al, al); return; }
  i *= vC.a * fxFar(vWP); if (i < .002) discard; gl_FragColor = vec4(c * i, 0.); }`;
export const DECAL_F = GLSL.all + HAZE + N + `
uniform float fxNow; varying vec2 vP; varying vec4 vC, vA; varying vec3 vWP, vX, vY; varying float vK, vT;
float ov(vec2 p, vec2 c, vec2 r){ return length((p - c) / r) - 1.; }
float shape(vec2 p){ // height of a pressed mark, 0 flat .. 1 deep
  if (vT < 2.5) { float a = smoothstep(.12, -.12, ov(p, vec2(.0, .34), vec2(.36, .50))), b = smoothstep(.12, -.12, ov(p, vec2(.03, -.55), vec2(.27, .32))); return max(a, max(b, .55 * smoothstep(.2, -.1, ov(p, vec2(.04, -.2), vec2(.22, .42))))); }
  if (vT < 3.5) { float o = ov(p, vec2(0., .02), vec2(.72, .84)), i = ov(p, vec2(0., -.22), vec2(.46, .74)); return smoothstep(.1, -.08, max(o, -i)) + .25 * smoothstep(.1, -.1, o); }
  float w = (fxV(vec2(p.y * 7. + vA.z * 9., 2.)) - .5) * .25; return smoothstep(.62, .12, abs(p.x + w)) * smoothstep(1., .93, abs(p.y)); }
void main(){
  float r = length(vP), a = 0., fade = 1. - smoothstep(vA.w, 1., vK); vec3 alb = vC.rgb, n = normalize(cross(vY, vX)); if (n.y < 0.) n = -n; float s = vA.z; vec2 q = vP;
  if (vT < 1.5 || (vT > 6.5 && vT < 7.5)) { float ang = atan(q.y, q.x), nn = fxF(q * 2.2 + s * 9.), m = r + (nn - .5) * .95 + .10 * sin(ang * 5. + s * 20.); float g = vT < .5 ? min(1., vK * 60.) : 1.; a = smoothstep(.62 * g + .02, .50 * g, m); vec2 c = q * 5. + s * 11., id = floor(c); float h = fxH(id + s); a = max(a, smoothstep(.2, .1, length(fract(c) - .5 - (h - .5) * .3) / (.4 + h)) * step(.80, h) * smoothstep(1., .5, r));
    if (vT > .5 && vT < 1.5) { a = smoothstep(.95, .1, m) * .86; alb *= .5 + nn; } else { float edge = smoothstep(.30 * g, .60 * g, m); alb *= mix(1., .55, edge) * (.75 + .5 * nn); a *= mix(1., .72, edge); } }
  else if (vT < 3.5 || (vT > 4.5 && vT < 5.5)) { float e = .05, h = shape(q); vec2 g = vec2(shape(q + vec2(e, 0.)) - h, shape(q + vec2(0., e)) - h) / e; vec3 w = normalize(vX) * g.x + normalize(vY) * g.y; float l = dot(w, normalize(vec3(uSunDir.x, 0., uSunDir.z) + 1e-4)); float dk = clamp(h * .42 + max(-l, 0.) * .10, 0., .7), lt = clamp(max(l, 0.) * .10, 0., .4) * (1. - h);
    fade *= vC.a * smoothstep(1., .9, max(abs(q.x), abs(q.y))); vec3 c = toonFog(alb * 1.15 * (fxAmb(n) + uSunColor), vWP); gl_FragColor = vec4((c * lt + alb * .16 * fxAmb(n) * dk) * fade, max(dk, lt) * fade); return; }
  else if (vT < 4.5) { float w = 0.; for (int i = 0; i < 3; i++) { float ph = vK * 1.5 - float(i) * .22; if (ph > 0.) w += exp(-pow((r - ph * .95) / .05, 2.)) * max(0., 1. - ph); } a = w * smoothstep(1., .8, r) * vC.a; if (a < .004) discard; vec3 c = toonFog(alb * (fxAmb(n) + uSunColor * .6), vWP); gl_FragColor = vec4(c * a, a * .7); return; }
  else { float an = atan(q.y, q.x) / 6.2832 + .5, k = 0.; for (int i = 0; i < 7; i++) { float fi = float(i), b = fxH(vec2(fi, s)) ; float d = abs(fract(an - b + .5) - .5) * r * 6.28 + (fxV(vec2(r * 9., fi * 7. + s)) - .5) * .12 * r; k = max(k, smoothstep(.035 * (1. - r), .0, d) * step(r, .4 + .6 * fxH(vec2(s, fi)))); } a = k * .8; }
  a *= fade * vC.a; if (a < .004) discard; vec3 c = alb * (fxAmb(n) + uSunColor * max(0., dot(n, uSunDir)) + fxPoint(vWP)); if (vT < .5 || vT > 6.5) { vec3 V = normalize(cameraPosition - vWP); c += uSunColor * pow(max(0., dot(reflect(-V, normalize(n + (fxF(q * 6.) - .5) * .2)), uSunDir)), 40.) * .5; } gl_FragColor = vec4(toonFog(c, vWP) * a, a); }`;
// ---------------------------------------------------------------- fields: rain, snow, sand, motes. A box of weather that follows the lens, wrapped so it never ends
export const FIELD_V = GLSL.uniforms + HAZE + `
attribute vec4 s0; uniform float fxNow, fxMode, fxTurb, fxLow, fxSpin, fxFill; uniform vec3 fxVel, fxBox; uniform vec4 fxSize, fxCells, fxRoofO; uniform sampler2D fxRoof; uniform vec3 fxCol, fxCol2, fxO;
varying vec2 vUv, vUv0; varying vec4 vC; varying vec3 vWP, vR, vU, vPL; varying float vS; varying vec2 vG;
void main(){
  float q = fract(s0.w * 7.13), q2 = fract(s0.w * 31.7); vec3 v = fxVel * (.75 + .5 * q); v.xz += uWind * fxSize.w; vec3 c = cameraPosition; vec3 p = s0.xyz * fxBox + v * fxNow;
  if (fxTurb > 0.) p += fxTurb * vec3(sin(fxNow * (.5 + q) + s0.x * 40.) + .5 * sin(fxNow * 1.7 + s0.z * 60.), .5 * sin(fxNow * (.7 + q2 * .6) + s0.y * 50.), cos(fxNow * (.45 + q2) + s0.z * 44.));
  p = mod(p - c - fxO + fxBox * .5, fxBox) - fxBox * .5 + c + fxO; vec2 ruv = (p.xz - fxRoofO.xy) * fxRoofO.z; float roof = max(abs(ruv.x - .5), abs(ruv.y - .5)) < .5 ? texture2D(fxRoof, ruv).r : fxRoofO.w;
  if (fxLow > 0.) p.y = roof + pow(s0.y, 2.2) * fxLow + .02; float gone = p.y < roof - .05 ? 1. : 0.;
  vec3 e = abs(p - c - fxO) / (fxBox * .5); float al = (1. - smoothstep(.72, 1., max(e.x, e.z))) * (fxLow > 0. ? 1. : 1. - smoothstep(.85, 1., e.y));
  vec3 toC = c - p; float D = length(toC); toC /= max(D, .01); float sz = fxSize.x * mix(1., q2 * 1.5 + .3, fxSize.z); if (fxMode > .5 && sz < .2) { float mn = D * .0025; al *= pow(min(1., sz / mn), .45); sz = max(sz, mn); } vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), R, U_;
  if (fxMode < .5) { U_ = normalize(v); R = normalize(cross(U_, toC)) * max(sz, D * .0010); // Cap the nearest streaks in screen space so they don't cross a face like wires.
    U_ *= min(fxSize.y * (.6 + .8 * q), .035 * D);
    al *= smoothstep(.65, 2.6, D) * (.58 + .42 * q2); }
  else if (fxMode > 1.5) { float a = fxSpin * fxNow * (.6 + q) + s0.x * 40., b = fxSpin * .6 * fxNow * (.5 + q2) + s0.z * 40.; vec3 h = vec3(cos(b), 0., sin(b)); R = h * sz; U_ = vec3(-h.z * cos(a), sin(a), h.x * cos(a)) * sz * fxSize.y; al *= smoothstep(.3, .9, D); }
  else { float a = s0.x * 6.28 + fxSpin * fxNow * (q - .5), cs = cos(a), sn = sin(a); R = (X * cs + Y * sn) * sz; U_ = (Y * cs - X * sn) * sz * fxSize.y; if (fxMode > .9) al *= smoothstep(.3, .6 + sz * 1.3, D); if (sz > 1.) al *= smoothstep(-.15, .55, (p.y - roof) / (sz * fxSize.y)); }
  if (gone > .5 || al <= 0. || s0.w > fxFill) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 wp = p + R * position.x + U_ * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); float cell = fxCells.x + floor(q * fxCells.y); vUv0 = position.xy * .5 + .5; vUv = (vec2(mod(cell, 4.), floor(cell / 4.)) + mix(vec2(.01), vec2(.99), vUv0)) * .25; vC = vec4(mix(fxCol, fxCol2, q2), al); vWP = wp; vR = normalize(R); vU = normalize(U_); vPL = fxPoint(p); vS = s0.w; vG = vec2(roof, sz * fxSize.y * .7);
}`;
export const FIELD_F = GLSL.all + HAZE + `
uniform sampler2D fxAtlas; uniform float fxNow, fxAlpha, fxAdd, fxGlint, fxMode, fxKind; varying vec2 vUv, vUv0; varying vec4 vC; varying vec3 vWP, vR, vU, vPL; varying float vS; varying vec2 vG;
void main(){
  vec3 v = normalize(vWP - cameraPosition); float cs = max(dot(v, uSunDir), 0.), a; vec3 c;
  if (fxMode < .5) { float x = vUv0.x * 2. - 1.; a = (1. - x * x) * smoothstep(0., .5, vUv0.y) * smoothstep(1., .7, vUv0.y) * fxAlpha * vC.a; c = vC.rgb * (fxAmb(vec3(0., .4, 0.)) * 1.1 + uSunColor * (.18 + 1.6 * pow(cs, 8.) + .35 * pow(cs, 2.)) + vPL); c = toonFog(c, vWP); gl_FragColor = vec4(c * a, a * (1. - fxAdd)); return; }
  vec2 uv = vUv; if (fxKind > .5) uv += (texture2D(uNoise, vUv0 * .5 + vS * 9. + fxNow * .02).rg - .5) * .09 * (1. - abs(vUv0 * 2. - 1.)); vec4 t = texture2D(fxAtlas, uv); a = t.a * fxAlpha * vC.a; if (fxKind > .5) { float r = length(vUv0 * 2. - 1.); a *= smoothstep(1., .15, r) * smoothstep(0., 1., (vWP.y - vG.x) / vG.y); t.rg = mix(vec2(.5), t.rg, .55); } if (a < .002) discard; vec3 n2 = vec3(t.rg * 2. - 1., 0.); n2.z = sqrt(max(.05, 1. - dot(n2.xy, n2.xy)));
  if (fxMode > 1.5) { vec3 n = normalize(vR * n2.x + vU * n2.y + normalize(cross(vR, vU)) * n2.z); if (dot(n, v) > 0.) n = -n; float nl = dot(n, uSunDir); c = vC.rgb * (.55 + .8 * t.b) * (fxAmb(n) + uSunColor * (max(nl, 0.) + .6 * max(-nl, 0.)) + vPL); c += fxGlint * uSunColor * vec3(1., .75, .35) * pow(max(dot(reflect(v, n), uSunDir), 0.), 16.) * 4.; }
  else if (fxKind > .5) c = fxHaze(vC.rgb, normalize(vR * n2.x + vU * n2.y - v * n2.z), t.b, vWP, 1.) + vC.rgb * vPL * .7;
  else if (fxGlint > .5) { float tw = .5 + .5 * sin(fxNow * (1.1 + 2. * fract(vS * 17.)) + vS * 90.); if (fxGlint > 1.5) { tw = pow(tw, 5.) * step(.25, fract(fxNow * .05 + vS * 3.)); c = vC.rgb * tw * fxFar(vWP); } else c = vC.rgb * (uSunColor * (.05 + .9 * pow(cs, 5.) + .22 * pow(cs, 1.5)) + fxAmb(vec3(0., 1., 0.)) * .10 + vPL * 1.4) * (.35 + .9 * tw * tw); gl_FragColor = vec4(c * a, a * (1. - fxAdd)); return; }
  else c = vC.rgb * (fxAmb(vec3(0., .6, 0.)) + uSunColor * (.4 + .8 * pow(cs, 6.)) + vPL);
  c = toonFog(c, vWP); gl_FragColor = vec4(c * a, a * (1. - fxAdd)); }`;
// ---------------------------------------------------------------- a shaft of light: a box of lit air, integrated along the eye ray
export const SHAFT_V = 'varying vec3 vL, vE, vW; uniform mat4 fxInv; uniform vec3 fxCamW; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vE = (fxInv * vec4(fxCamW, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
export const SHAFT_F = GLSL.uniforms + `
uniform float fxNow, fxK, fxDust, fxSoft, fxRound; uniform vec3 fxTint, fxCamW; uniform mat4 fxFwd; varying vec3 vL, vE, vW;
void main(){
  vec3 d = normalize(vL - vE), i = 1. / (abs(d) + 1e-5) * sign(d + 1e-9), a = (vec3(-.5) - vE) * i, b = (vec3(.5) - vE) * i, lo = min(a, b), hi = max(a, b); float t0 = max(0., max(lo.x, max(lo.y, lo.z))), t1 = min(hi.x, min(hi.y, hi.z)); if (t1 <= t0) discard;
  float s = 0., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), L = length((fxFwd * vec4(d * (t1 - t0), 0.)).xyz);
  for (int k = 0; k < 7; k++) { vec3 p = vE + d * mix(t0, t1, (float(k) + j) / 7.), w = (fxFwd * vec4(p, 1.)).xyz; vec2 q = abs(p.xy) * 2.; float e = fxRound > .5 ? 1. - smoothstep(1. - fxSoft, 1., length(q)) : (1. - smoothstep(1. - fxSoft, 1., q.x)) * (1. - smoothstep(1. - fxSoft, 1., q.y)); float y = p.z + .5; e *= smoothstep(0., .02, y) * mix(1., .38, y) * smoothstep(1., .9, y);
    float n = texture2D(uNoise, w.xy * .07 + vec2(fxNow * .011, -fxNow * .006) + w.z * .05).r * .6 + texture2D(uNoise, w.zy * .19 - vec2(fxNow * .013, fxNow * .009)).g * .4; s += e * mix(1., smoothstep(.28, .78, n) * 1.8, fxDust); }
  float od = s / 7. * L; gl_FragColor = vec4(fxTint * fxK * (1. - exp(-od * .16)) , 0.); }`;
export const RIB_V = 'attribute vec4 color4; varying vec4 vC; varying float vS; attribute float side; void main(){ vC = color4; vS = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
export const RIB_F = 'varying vec4 vC; varying float vS; void main(){ float e = 1. - vS * vS; gl_FragColor = vC * e; }';
