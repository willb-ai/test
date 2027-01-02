// GALLO, the storm. One supercell standing over the strait: a tower eleven kilometres high, turning, lit from the side by the last
// clear strip of the west. It was ray-marched once, offline (gallo_storm_bake.js), as light and shadow,
// not as colour; every frame it costs a few texture reads, and each hour of the day gives it its own paint.
// Texture channels: r sun on the flank, g open sky on it, b how thin it is (lightning shows there), a cover.
import * as THREE from 'three';
import { G, lerp, rng } from '../core/ctx.js';
import { U } from '../render/materials.js';
import IMG, { W, H } from './gallo_storm_img.js';

const SHOW_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }';
const SHOW_F = `varying vec3 vD; uniform sampler2D tS, uN; uniform float uIllustration, uTime, uK, uAz, uMir, uFlash, uHaze; uniform vec3 uLit, uMid, uDark, uGlow, uLow, uBolt; uniform vec4 uCell;
void main(){
  vec3 d = normalize(vD); float el = asin(clamp(d.y, -1., 1.)); if (el < -.01) discard; el = max(el, 0.);
  float a = atan(d.x, d.z) - uAz; a = (a - 6.28318 * floor(a / 6.28318 + .5)) * uMir; float v = sqrt(el / 1.5708), u = a * .159155 + .5;
  // it turns: two phases of a slow flow, crossing over, so nothing ever snaps back
  float core = exp(-a * a * 2.6), sp = (.0016 + .0052 * core * smoothstep(.10, .32, v)) ; float f1 = fract(uTime * .021), f2 = fract(f1 + .5), k = abs(f1 * 2. - 1.); vec2 o = vec2(sp * 6., .0035 * core);
  vec2 wb = (texture2D(uN, vec2(u * 9., v * 3.) + uTime * .0016).rg - .5) * .0042;
  vec4 s = mix(texture2D(tS, vec2(u, v) - o * f1 + o * .5 + wb), texture2D(tS, vec2(u, v) - o * f2 + o * .5 + wb), k);
  float g = texture2D(uN, vec2(u * 15. + v * 3., v * 7. - u * 4.)).b - .5; s.r = clamp(s.r * (1. + g * .36), 0., 1.); s.a = smoothstep(.02, .97, s.a);
  s.rg = mix(s.rg, smoothstep(.18,.28,s.rg) * .28 + smoothstep(.47,.55,s.rg) * .33 + smoothstep(.76,.84,s.rg) * .39, uIllustration * .64);
  vec3 c = mix(uDark, uMid, smoothstep(.05, .75, s.g)); c = mix(c, uLow, (1. - smoothstep(.0, .30, v)) * .35); c += uLit * (pow(s.r, 2.1) * .78 + .05 * s.r); c *= .82 + .36 * s.g;
  // what goes on inside it
  vec2 q = (vec2(a, el) - uCell.xy) / uCell.zw; float in_ = exp(-dot(q, q)); c += uBolt * uFlash * in_ * (.35 + 1.3 * s.g + .8 * s.b);
  float hz = exp(-el * 17.) * uHaze; c = mix(c, uGlow, hz); float al = max(s.a * (1. - .45 * hz), hz * .62); gl_FragColor = vec4(c, al * uK); }`;


/** the panorama: four grey pictures in one file, put back together as one RGBA texture. Until it has been decoded the sky simply has no tower in it. */
let panorama = null;
function load() {
  if (panorama) return panorama; const t = panorama = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true;
  panorama.ready = (async () => { const im = new Image(); im.src = IMG; await im.decode(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H * 4; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); const s = c.getImageData(0, 0, W, H * 4).data, o = new Uint8Array(W * H * 4); for (let k = 0; k < 4; k++) for (let y = 0; y < H; y++) { const r = (k * H + H - 1 - y) * W; for (let x = 0; x < W; x++) o[(y * W + x) * 4 + k] = s[(r + x) * 4]; }
    t.dispose(); t.image = { data: o, width: W, height: H }; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; })().catch(e => console.warn('gallo storm', e)); return t;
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
export async function createStorm() {
  const pan = load(), n = new THREE.DataTexture(noiseTile(128), 128, 128, THREE.RGBAFormat); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.minFilter = n.magFilter = THREE.LinearFilter; n.needsUpdate = true;
  const u = { uIllustration: U.illustration, tS: { value: pan }, uN: { value: n }, uTime: { value: 0 }, uK: { value: 1 }, uAz: { value: Math.PI }, uMir: { value: 1 }, uFlash: { value: 0 }, uHaze: { value: 0.8 }, uCell: { value: new THREE.Vector4(0, 0.3, 0.25, 0.16) } }; for (const k of COL) u['u' + k[0].toUpperCase() + k.slice(1)] = { value: C('#000') };
  const m = new THREE.ShaderMaterial({ vertexShader: SHOW_V, fragmentShader: SHOW_F, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m); mesh.frustumCulled = false; mesh.renderOrder = -50; mesh.name = 'storm';
  const R = rng(99); let cur = null, from = null, to = null, k = 1, dur = 1, next = 2, seq = [], on = false;
  const put = v => { for (const c of COL) if (v[c]) u['u' + c[0].toUpperCase() + c.slice(1)].value.copy(v[c]); u.uK.value = v.k; u.uHaze.value = v.haze; u.uAz.value = v.az / 57.2958; u.uMir.value = v.side; cur = v; mesh.visible = v.k > 0.004; };
  const read = o => { const r = { az: 180, side: 1, k: 1, haze: 0.8, ...o }; for (const c of COL) r[c] = o[c] ? C(o[c]) : cur?.[c]?.clone() || C('#000'); return r; };
  const S = { mesh, calm: false,
    set(name) { k = 1; const o = MOODS[name]; put(read(o.k ? o : { ...MOODS.evening, k: 0 })); },
    /** repaint over time. It never slides about the sky: to stand elsewhere it thins out and gathers again */
    tween(name, d = 6) { if (!cur || d <= 0.3) return S.set(name); const o = MOODS[name]; from = cur; to = read(o.k ? o : { ...MOODS.evening, k: 0 }); if (from.k < 0.01) { from = { ...to, k: 0 }; } k = 0; dur = d; },
    /** sheet lightning far inside. a, e: radians from its middle, and up */
    flicker(a = (R() - 0.5) * 0.9, e = 0.12 + R() * 0.42, v = 1) { u.uCell.value.set(a, e, 0.13 + R() * 0.2, 0.09 + R() * 0.12); seq = [[0.05, v], [0.06, v * 0.2], [0.05, v * 0.9], [0.1, v * 0.35], [0.06, v * 0.8], [0.5, 0]]; on = true; },
    update(dt) { u.uTime.value = G.time; if (k < 1) { k = Math.min(1, k + dt / dur); const q = k * k * (3 - 2 * k), mv = Math.abs(to.az - from.az) > 3 || to.side !== from.side, h = mv && q < 0.5 ? from : to, v = { ...to, az: h.az, side: h.side, k: lerp(from.k, to.k, q) * (mv ? Math.abs(q * 2 - 1) : 1), haze: lerp(from.haze, to.haze, q) }; for (const c of COL) v[c] = from[c].clone().lerp(to[c], q); put(v); }
      if (!mesh.visible) return; next -= dt; if (next < 0) { next = 2.2 + R() * 6; if (!S.calm) S.flicker(undefined, undefined, 0.5 + R() * 0.9); }
      if (on) { const s = seq[0]; if (!s) { on = false; u.uFlash.value = 0; } else { s[0] -= dt; u.uFlash.value += (s[1] * 2.4 - u.uFlash.value) * Math.min(1, dt * 40); if (s[0] <= 0) seq.shift(); } } if (U.flash.value > 0.05) u.uFlash.value = Math.max(u.uFlash.value, U.flash.value * 2.2); },
  };
  S.set('evening'); await pan.ready; return S;
}
function noiseTile(N) { const R = rng(4), a = new Uint8Array(N * N * 4), lay = []; for (const f of [4, 8, 16, 32]) { const g = Array.from({ length: f * f * 4 }, () => R()); lay.push([f, g]); } const sm = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let s = 0, w = 0.5; for (const [f, g] of lay) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, u = sm(X - i), v = sm(Y - j), at = (p, q) => g[((q % f) * f + p % f) * 4 + c]; s += w * lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); w *= 0.5; } a[(y * N + x) * 4 + c] = Math.min(255, s / 0.94 * 255); } return a; }
