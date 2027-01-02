// DEV ONLY, never imported by the game: the ray-marcher that painted the storm in gallo_storm_img.js. To paint it again, open the level and run
//   const M = await import('./js/levels/gallo_storm_bake.js'); await M.paint(2048, 512)   -> the text of gallo_storm_img.js
// Four grey pictures stacked: sun on the flank, open sky on it, how thin it is, cover. u = azimuth, v = sqrt(elevation / 90 deg).
import * as THREE from 'three';
const NOISE = `
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
const mat3 RO = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
float fb(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n3(p); p = RO * p * 2.07 + 7.1; a *= .5; } return s; }
float fb2(vec3 p){ return .5 * n3(p) + .25 * n3(RO * p * 2.07 + 7.1) + .12 * n3(RO * (RO * p * 2.07 + 7.1) * 2.1); }
float bill(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * abs(n3(p) * 2. - 1.); p = RO * p * 2.1 + 3.7; a *= .52; } return s; }`;
// kilometres; the viewer stands at the origin, the tower at +Z
const BAKE = `precision highp float; varying vec2 vUv; uniform vec3 uL;
${NOISE}
const vec3 CO = vec3(0., 0., 17.);
float dens(vec3 p, bool fine){
  vec3 q = p - CO; float h = p.y; q.xz += vec2(.9 * sin(h * 1.1 + .6), .5 * cos(h * 1.7)); float r = length(q.xz), an = atan(q.x, q.z), tw = h * .55 - r * .12, c = cos(tw), s = sin(tw); vec3 qs = vec3(c * q.x - s * q.z, h, s * q.x + c * q.z);
  float n = fine ? fb(qs * vec3(.36, .55, .36) + 3.) : fb2(qs * vec3(.36, .55, .36) + 3.), d = 0.;
  // the turning skirt: tiers, each one cut back under the next, wound like a thread
  float lo = clamp((h - 1.05) / 4.2, 0., 1.), wind = h * 7.4 + an * 1. + n * 3.4, tier = .5 + .5 * sin(wind); tier = pow(tier, .45);
  float R1 = 5.6 + 3.6 * sin(3.1416 * pow(lo, .5)) + 1.15 * tier * (1. - lo * .4); float e1 = R1 - r + (n - .47) * (2.2 + 2.6 * lo) - bill(qs * .55) * 1.1 * lo; e1 = min(e1, (h - 1.05 - .35 * n) * 2.2); e1 = min(e1, (5.6 - h) * 1.2); d = max(d, smoothstep(0., .55, e1));
  // the wall cloud hanging under it
  { float e = 1.9 - length(q.xz - vec2(-1.2, -2.6)) - (1.4 - h) * .6 + (n - .5) * 2.4; e = min(e, (h - .55) * 2.); e = min(e, (2. - h) * 2.); d = max(d, smoothstep(0., .5, e)); }
  // the tower: boiling
  if (h > 4. && h < 11.8) { float b = bill(qs * vec3(.26, .30, .26) + 1.7); float e = 6.6 - .22 * (h - 4.) + .4 * sin(h * 1.4) + 5.5 * pow(smoothstep(7.2, 10.6, h), 2.) - r - b * 4.4 + 1.1 + (n - .5) * 1.3; e = min(e, (11.8 - h) * 1.4); d = max(d, smoothstep(0., .5, e)); }
  // the anvil: a roof forty kilometres wide, hung with udders
  if (h > 7.2) { vec2 an2 = q.xz - vec2(3.5, 3.); float ra = length(an2 * vec2(.72, 1.)), ma = 1. - pow(bill(vec3(p.x * .62, 2., p.z * .62)), .6), ed = fb2(vec3(p.x * .16, 9., p.z * .16)); float base = 10.1 - 1.5 * ma - 1.5 * smoothstep(13., 4., ra) + .5 * n; float e = min((h - base) * 1.6, (11.9 - .10 * ra - h) * 1.3); e = min(e, (12.5 + 12. * (ed - .42) - ra) * .5); d = max(d, smoothstep(0., .7, e) * .8); }
  // outriders: a low shelf, torn, all the way round the horizon
  { float a = atan(p.x, p.z), rr = length(p.xz), bn = fb2(vec3(sin(a) * 2.6, 1., cos(a) * 2.6)), k = 21. + 5. * sin(a * 2. + 1.) - rr, top = 2.2 + 4.2 * bn * bn * 2.; float e = min((h - 1.25 - .5 * n) * 1.8, (top - h) * 1. + (n - .5) * 3.); e = min(e, 4.5 - abs(k) + (n - .5) * 3.); d = max(d, smoothstep(0., .8, e) * .9); }
  return d; }
float rain(vec3 p){ if (p.y > 1.7) return 0.; vec2 q = p.xz - CO.xz; float st = n3(vec3(p.x * 1.7 + p.y * .35, 0., p.z * 1.7)) * .6 + n3(vec3(p.x * .42 + p.y * .2, 5., p.z * .42)) * .7; return smoothstep(6.6, 3., length(q - vec2(3.4, .6))) * smoothstep(.45, 1.05, st) * .5; }
void main(){
  float az = (vUv.x - .5) * 6.28318, el = vUv.y * vUv.y * 1.5708; vec3 rd = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
  float t = .5 / max(rd.y, .012), t1 = min(12.3 / max(rd.y, .012), 58.); t = clamp(t * 0.4, 1., 9.); float T = 1., li = 0., sk = 0., th = 0., w = 0., j = h3(vec3(gl_FragCoord.xy, 1.)); float stp = (t1 - t) / float(STEPS); stp = clamp(stp, .08, .42); t += stp * j * .2;
  for (int i = 0; i < STEPS + 120; i++) { if (t > t1 || T < .015) break; vec3 p = rd * t; float d = dens(p, true), ra = rain(p), dd = d * 1.7 + ra * .30;
    if (dd > .004) { float s = 0.; if (d > .004) { s += dens(p + uL * .35, false) * .5; s += dens(p + uL * 1.0, false) * .9; s += dens(p + uL * 2.3, false) * 1.3; s += dens(p + uL * 4.8, false) * 1.7; } else s = 1.6; float occ = dens(p + vec3(0., -.9, -.5), false) + dens(p + vec3(-.4, .9, -.6), false) * .8 + dens(p + vec3(-.28, -.16, -.22), true) * 1.5 - .5;
      float a = 1. - exp(-dd * min(stp, .05 + .45 * (1. - T) * stp)), L = exp(-s * 1.15) * (1. - .55 * exp(-d * 3.)) * 1.5, A = exp(-occ * 1.1) * (.5 + .5 * smoothstep(.5, 9., p.y)) * (.55 + .9 * bill(p * vec3(.8, 1.1, .8))); li += T * a * L; sk += T * a * A; w += T * a; T *= 1. - a; }
    t += dd < .004 ? stp : min(stp, .05 + .45 * (1. - T) * stp); }
  float al = 1. - T; gl_FragColor = vec4(clamp(li / max(w, .001), 0., 1.), clamp(sk / max(w, .001), 0., 1.), 1. - smoothstep(.0, 1., al * al) * .8, al); }`;
const V2 = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const px = (rd, rt, x, y, w, h) => { const b = new Uint8Array(w * h * 4); rd.readRenderTargetPixels(rt, x, y, w, h, b); return b; };
export async function paint(W = 2048, H = 512, steps = 130, quality = 0.86) {
  const rd = window.__G.renderer, rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), sc = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.ShaderMaterial({ vertexShader: V2, fragmentShader: BAKE, defines: { STEPS: steps }, uniforms: { uL: { value: new THREE.Vector3(-0.86, 0.13, -0.42).normalize() } }, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * 4; const c2 = cv.getContext('2d'), im = c2.createImageData(W, H * 4), ac = rd.autoClear; rd.autoClear = false; rt.scissorTest = true; const T = 128;
  for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) { rt.scissor.set(x, y, T, T); rd.setRenderTarget(rt); rd.render(sc, cam); const b = px(rd, rt, x, y, T, T); for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) for (let c = 0; c < 4; c++) { const o = ((c * H + H - 1 - (y + j)) * W + x + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = b[(j * T + i) * 4 + c]; im.data[o + 3] = 255; } }
  rd.setRenderTarget(null); rd.autoClear = ac; c2.putImageData(im, 0, 0); return `// The storm, painted once by gallo_storm_bake.js (original work, no outside source). ${W} x ${H} x 4 channels, stacked.\nexport const W = ${W}, H = ${H};\nexport default '${cv.toDataURL('image/webp', quality)}';\n`;
}
