// GALLO, the storm. One supercell standing over the strait: a tower eleven kilometres high, turning, lit from the side by the last
// clear strip of the west. It is ray-marched ONCE into a panorama when the level loads (in tiles, so no graphics card chokes), as light
// and shadow, not as colour; every frame afterwards it costs two texture reads, and each hour of the day gives it its own paint.
// Texture channels: r sun on the flank, g open sky on it, b how thin it is (lightning shows there), a cover.
import * as THREE from 'three';
import { G, lerp, rng } from '../core/ctx.js';
import { U } from '../render/materials.js';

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
  if (h > 7.2) { vec2 an2 = q.xz - vec2(3.5, 3.); float ra = length(an2 * vec2(.72, 1.)), ma = bill(vec3(p.x * .55, 2., p.z * .55)), ed = fb2(vec3(p.x * .16, 9., p.z * .16)); float base = 9.7 + 1.0 * ma - 1.5 * smoothstep(13., 4., ra) + .5 * n; float e = min((h - base) * 1.6, (11.9 - .10 * ra - h) * 1.3); e = min(e, (12.5 + 12. * (ed - .42) - ra) * .5); d = max(d, smoothstep(0., .7, e) * .8); }
  // outriders: a low shelf, torn, all the way round the horizon
  { float a = atan(p.x, p.z), rr = length(p.xz), bn = fb2(vec3(sin(a) * 2.6, 1., cos(a) * 2.6)), k = 21. + 5. * sin(a * 2. + 1.) - rr, top = 2.2 + 4.2 * bn * bn * 2.; float e = min((h - 1.25 - .5 * n) * 1.8, (top - h) * 1. + (n - .5) * 3.); e = min(e, 4.5 - abs(k) + (n - .5) * 3.); d = max(d, smoothstep(0., .8, e) * .9); }
  return d; }
float rain(vec3 p){ if (p.y > 1.7) return 0.; vec2 q = p.xz - CO.xz; float st = n3(vec3(p.x * 1.7 + p.y * .35, 0., p.z * 1.7)) * .6 + n3(vec3(p.x * .42 + p.y * .2, 5., p.z * .42)) * .7; return smoothstep(6.6, 3., length(q - vec2(3.4, .6))) * smoothstep(.45, 1.05, st) * .5; }
void main(){
  float az = (vUv.x - .5) * 6.28318, el = vUv.y * vUv.y * 1.5708; vec3 rd = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
  float t = .5 / max(rd.y, .012), t1 = min(12.3 / max(rd.y, .012), 58.); t = clamp(t * 0.4, 1., 9.); float T = 1., li = 0., sk = 0., th = 0., w = 0., j = h3(vec3(gl_FragCoord.xy, 1.)); float stp = (t1 - t) / float(STEPS); stp = clamp(stp, .08, .42); t += stp * j * .2;
  for (int i = 0; i < STEPS + 120; i++) { if (t > t1 || T < .015) break; vec3 p = rd * t; float d = dens(p, true), ra = rain(p), dd = d * 1.7 + ra * .30;
    if (dd > .004) { float s = 0.; if (d > .004) { s += dens(p + uL * .35, false) * .5; s += dens(p + uL * 1.0, false) * .9; s += dens(p + uL * 2.3, false) * 1.3; s += dens(p + uL * 4.8, false) * 1.7; } else s = 1.6; float occ = dens(p + vec3(0., -.9, -.5), false) + dens(p + vec3(-.4, .9, -.6), false) * .8;
      float a = 1. - exp(-dd * min(stp, .05 + .45 * (1. - T) * stp)), L = exp(-s * 1.15) * (1. - .55 * exp(-d * 3.)) * 1.5, A = exp(-occ * 1.1) * (.45 + .55 * smoothstep(.5, 9., p.y)); li += T * a * L; sk += T * a * A; w += T * a; T *= 1. - a; }
    t += dd < .004 ? stp : min(stp, .05 + .45 * (1. - T) * stp); }
  float al = 1. - T; gl_FragColor = vec4(clamp(li / max(w, .001), 0., 1.), clamp(sk / max(w, .001), 0., 1.), 1. - smoothstep(.0, 1., al * al) * .8, al); }`;
const V2 = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SHOW_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }';
const SHOW_F = `varying vec3 vD; uniform sampler2D tS, uN; uniform float uTime, uK, uAz, uMir, uFlash, uHaze; uniform vec3 uLit, uMid, uDark, uGlow, uLow, uBolt; uniform vec4 uCell;
void main(){
  vec3 d = normalize(vD); float el = asin(clamp(d.y, -1., 1.)); if (el < -.01) discard; el = max(el, 0.);
  float a = (atan(d.x, d.z) - uAz) * uMir, v = sqrt(el / 1.5708), u = a * .159155 + .5;
  // it turns: two phases of a slow flow, crossing over, so nothing ever snaps back
  float core = exp(-a * a * 2.6), sp = (.0016 + .0052 * core * smoothstep(.10, .32, v)) ; float f1 = fract(uTime * .021), f2 = fract(f1 + .5), k = abs(f1 * 2. - 1.); vec2 o = vec2(sp * 6., .0035 * core);
  vec2 wb = (texture2D(uN, vec2(u * 9., v * 3.) + uTime * .0016).rg - .5) * .0042;
  vec4 s = mix(texture2D(tS, vec2(u, v) - o * f1 + o * .5 + wb), texture2D(tS, vec2(u, v) - o * f2 + o * .5 + wb), k);
  float g = texture2D(uN, vec2(u * 26., v * 11.)).r - .5; s.r = clamp(s.r * (1. + g * .5), 0., 1.); s.a = smoothstep(.02, .97, s.a);
  vec3 c = mix(uDark, uMid, smoothstep(.05, .75, s.g)); c = mix(c, uLow, (1. - smoothstep(.0, .30, v)) * .35); c += uLit * pow(s.r, 1.5) * .80;
  // what goes on inside it
  vec2 q = (vec2(a, el) - uCell.xy) / uCell.zw; float in_ = exp(-dot(q, q)); c += uBolt * uFlash * in_ * (.35 + 1.3 * s.g + .8 * s.b);
  float hz = exp(-el * 17.) * uHaze; c = mix(c, uGlow, hz); gl_FragColor = vec4(c, s.a * uK * (1. - .55 * hz)); }`;

let baked = null, bakedQ = -1;
function bake() {
  const Q = G.quality, W = [1024, 2048, 2560][Q] ?? 2048, H = [320, 512, 640][Q] ?? 512, rd = G.renderer; if (baked && bakedQ === Q) return baked;
  baked?.dispose(); const rt = baked = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.colorSpace = THREE.NoColorSpace; bakedQ = Q;
  const sc = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.ShaderMaterial({ vertexShader: V2, fragmentShader: BAKE, defines: { STEPS: [90, 130, 150][Q] ?? 130 }, uniforms: { uL: { value: new THREE.Vector3(-0.86, 0.13, -0.42).normalize() } }, depthTest: false, depthWrite: false, toneMapped: false }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  const was = rd.getRenderTarget(), ac = rd.autoClear; rd.autoClear = false; const NX = 8, NY = 2; rt.scissorTest = true; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { rt.scissor.set(i * W / NX, j * H / NY, W / NX, H / NY); rd.setRenderTarget(rt); rd.render(sc, cam); rd.getContext().flush(); } rt.scissorTest = false; rd.setRenderTarget(was); rd.autoClear = ac; q.geometry.dispose(); m.dispose(); return rt;
}
const C = h => new THREE.Color(h), COL = ['lit', 'mid', 'dark', 'glow', 'low', 'bolt'];
/** MOODS: az = where it stands (degrees, 180 = over the open sea to the north, 90 = over the mainland); side: 1 the sun is to its west, -1 to its east */
export const MOODS = {
  dawn: { az: 196, side: -1, k: 1, lit: '#e8a888', mid: '#2c5a62', dark: '#0a1c26', glow: '#e9b58a', low: '#4a6f70', bolt: '#bfe0ff', haze: 0.9 },
  day: { az: 190, side: -1, k: 1, lit: '#f0cfa0', mid: '#3a7a76', dark: '#102a33', glow: '#ecd2a0', low: '#5c8a84', bolt: '#cfe6ff', haze: 0.85 },
  evening: { az: 182, side: 1, k: 1, lit: '#ffc88c', mid: '#2f6d6c', dark: '#0b2029', glow: '#f6c98c', low: '#4f7f7c', bolt: '#cfe6ff', haze: 0.85 },
  wall: { az: 104, side: 1, k: 1, lit: '#ffc182', mid: '#2b6a68', dark: '#081b23', glow: '#9fb79c', low: '#3f7470', bolt: '#d8ecff', haze: 0.7 },
  ember: { az: 176, side: 1, k: 1, lit: '#ff8a4c', mid: '#2a4a60', dark: '#0a1424', glow: '#ff9a5a', low: '#5a5560', bolt: '#cfe0ff', haze: 0.9 },
  night: { az: 170, side: 1, k: 1, lit: '#22384a', mid: '#10202e', dark: '#04080e', glow: '#1a2c38', low: '#0e1c26', bolt: '#b8d4ff', haze: 0.8 },
  none: { k: 0 },
};
export function createStorm() {
  const rt = bake(), n = new THREE.DataTexture(noiseTile(128), 128, 128, THREE.RGBAFormat); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.minFilter = n.magFilter = THREE.LinearFilter; n.needsUpdate = true;
  const u = { tS: { value: rt.texture }, uN: { value: n }, uTime: { value: 0 }, uK: { value: 1 }, uAz: { value: Math.PI }, uMir: { value: 1 }, uFlash: { value: 0 }, uHaze: { value: 0.8 }, uCell: { value: new THREE.Vector4(0, 0.3, 0.25, 0.16) } }; for (const k of COL) u['u' + k[0].toUpperCase() + k.slice(1)] = { value: C('#000') };
  const m = new THREE.ShaderMaterial({ vertexShader: SHOW_V, fragmentShader: SHOW_F, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m); mesh.frustumCulled = false; mesh.renderOrder = -50; mesh.name = 'storm';
  const R = rng(99); let cur = null, from = null, to = null, k = 1, dur = 1, next = 2, seq = [], on = false;
  const put = v => { for (const c of COL) if (v[c]) u['u' + c[0].toUpperCase() + c.slice(1)].value.copy(v[c]); u.uK.value = v.k; u.uHaze.value = v.haze; u.uAz.value = v.az / 57.2958; u.uMir.value = v.side; cur = v; mesh.visible = v.k > 0.004; };
  const read = o => { const r = { az: 180, side: 1, k: 1, haze: 0.8, ...o }; for (const c of COL) r[c] = o[c] ? C(o[c]) : cur?.[c]?.clone() || C('#000'); return r; };
  const S = { mesh, calm: false,
    set(name) { k = 1; const o = MOODS[name]; put(read(o.k ? o : { ...MOODS.evening, k: 0 })); },
    /** repaint over time. It does not walk about the sky: it stays where it stands unless the new mood is a cut */
    tween(name, d = 6) { if (!cur || d <= 0.3) return S.set(name); const o = MOODS[name]; from = cur; to = read(o.k ? o : { ...MOODS.evening, k: 0 }); to.az = cur.az; to.side = cur.side; k = 0; dur = d; },
    /** sheet lightning far inside. a, e: radians from its middle, and up */
    flicker(a = (R() - 0.5) * 0.9, e = 0.12 + R() * 0.42, v = 1) { u.uCell.value.set(a, e, 0.13 + R() * 0.2, 0.09 + R() * 0.12); seq = [[0.05, v], [0.06, v * 0.2], [0.05, v * 0.9], [0.1, v * 0.35], [0.06, v * 0.8], [0.5, 0]]; on = true; },
    update(dt) { u.uTime.value = G.time; if (k < 1) { k = Math.min(1, k + dt / dur); const q = k * k * (3 - 2 * k), v = { ...to, k: lerp(from.k, to.k, q), haze: lerp(from.haze, to.haze, q) }; for (const c of COL) v[c] = from[c].clone().lerp(to[c], q); put(v); }
      if (!mesh.visible) return; next -= dt; if (next < 0) { next = 2.2 + R() * 6; if (!S.calm) S.flicker(undefined, undefined, 0.5 + R() * 0.9); }
      if (on) { const s = seq[0]; if (!s) { on = false; u.uFlash.value = 0; } else { s[0] -= dt; u.uFlash.value += (s[1] * 2.4 - u.uFlash.value) * Math.min(1, dt * 40); if (s[0] <= 0) seq.shift(); } } if (U.flash.value > 0.05) u.uFlash.value = Math.max(u.uFlash.value, U.flash.value * 2.2); },
  };
  S.set('evening'); return S;
}
function noiseTile(N) { const R = rng(4), a = new Uint8Array(N * N * 4), lay = []; for (const f of [4, 8, 16, 32]) { const g = Array.from({ length: f * f * 4 }, () => R()); lay.push([f, g]); } const sm = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let s = 0, w = 0.5; for (const [f, g] of lay) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, u = sm(X - i), v = sm(Y - j), at = (p, q) => g[((q % f) * f + p % f) * 4 + c]; s += w * lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); w *= 0.5; } a[(y * N + x) * 4 + c] = Math.min(255, s / 0.94 * 255); } return a; }
