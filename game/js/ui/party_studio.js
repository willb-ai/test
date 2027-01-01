// One figure, one hard light, and the dark. Renders a companion to a 2D canvas with transparent ground, graded like the rest of the film.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { U } from '../render/materials.js';
import { createHuman, preloadHumans } from '../chars/human.js';
import { CAST } from '../chars/cast.js';
import { createAnimal } from '../chars/animals.js';
import { COMPANIONS } from '../game/party_roster.js';
/** every person has a weather: sky, glow, edge light. pose: clip and the moment to hold it; stance; turn: body yaw; gaze */
export const MOOD = {
  candia: { sky: '#7a2608', glow: '#ff8a2c', edge: '#ffb060', turn: 0.5, stance: 'relaxed', look: 'smirk' },
  ruiz: { sky: '#0b4a52', glow: '#9fd8b8', edge: '#a8ffe6', turn: -0.6, look: 'neutral' },
  hernando: { sky: '#3a0a14', glow: '#d8402c', edge: '#ff8c6a', turn: 0.35, look: 'stern' },
  juan: { sky: '#8a4a10', glow: '#ffd05c', edge: '#ffe2a0', turn: -0.45, look: 'joy' },
  gonzalo: { sky: '#123a6a', glow: '#8fc4ff', edge: '#bfe0ff', turn: 0.6, look: 'smirk' },
  soto: { sky: '#8c1a0c', glow: '#ff5a24', edge: '#ffb27a', turn: -0.5, look: 'smirk' },
  pedro: { sky: '#4a4a2a', glow: '#e6d68a', edge: '#fff0b8', turn: 0.4, look: 'neutral' },
  xerez: { sky: '#3a2c1c', glow: '#e8c88a', edge: '#ffe0a8', turn: -0.35, look: 'neutral' },
  valverde: { sky: '#20242c', glow: '#cfd6de', edge: '#eef4ff', turn: 0.3, look: 'stern' },
  felipillo: { sky: '#0c3a34', glow: '#4fc9a0', edge: '#9cffd8', turn: 0.75, look: 'stern' },
  martinillo: { sky: '#2a4a7a', glow: '#f0b070', edge: '#ffd8a8', turn: -0.4, look: 'neutral' },
  almagro: { sky: '#3c2a08', glow: '#d89a1c', edge: '#ffd060', turn: -0.3, look: 'smirk' },
  quispe_sisa: { sky: '#5a0a3c', glow: '#ff4a7c', edge: '#ffb0c4', turn: 0.45, look: 'neutral' },
  guacrapaucar: { sky: '#2a4a14', glow: '#c8e05a', edge: '#eaffa0', turn: 0.4, look: 'stern' },
  chilche: { sky: '#101c3c', glow: '#5a84e0', edge: '#a8c8ff', turn: -0.5, look: 'stern' },
  manco: { sky: '#7a3a00', glow: '#ffb400', edge: '#ffe070', turn: 0.25, look: 'neutral' },
  moro: { sky: '#4a1c0c', glow: '#e87a3c', edge: '#ffb890', turn: 0.75 }, zaino: { sky: '#6a3410', glow: '#ffa84a', edge: '#ffd09a', turn: 0.95 },
};
const cache = new Map(); let rig = null;
function studio() {
  if (rig) return rig; const S = new THREE.Scene(), key = new THREE.DirectionalLight('#fff', 3), edge = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#000', 0.3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.01; const sc = key.shadow.camera; sc.left = sc.bottom = -1.7; sc.right = sc.top = 1.7; sc.near = 0.5; sc.far = 12; S.add(key, key.target, edge, edge.target, hemi);
  const post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uOff: { value: new THREE.Vector2() }, tA: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tA, tD; uniform vec2 uPx, uOff;
vec3 curve(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ vec4 s = vec4(0.); for (int i = 0; i < 4; i++) { vec2 o = (vec2(float(i - (i / 2) * 2), float(i / 2)) - .5 + uOff) * uPx; float m = step(texture2D(tD, vUv + o).r, .99999); vec3 c = min(texture2D(tA, vUv + o).rgb, vec3(30.)) * .92; float M = max(c.r, max(c.g, c.b)) + 1e-6; vec3 p = curve(vec3(M)); c = mix(c / M * p.x, curve(c), .4); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.14); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); c = mix(c, c * c * (3. - 2. * c), .16); s += vec4(c * m, m); }
  gl_FragColor = s / 24.; }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), ps = new THREE.Scene(); q.frustumCulled = false; ps.add(q); return rig = { S, key, edge, hemi, post, ps, pc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cam: new THREE.PerspectiveCamera(22, 1, 0.1, 50) };
}
/** loads what figure(id) needs; companions of other levels are not in memory yet. Await it before figure() */
export const prepare = id => { const d = COMPANIONS[id]; return d?.cast && CAST[d.cast] ? preloadHumans([d.cast], [0]).catch(() => {}) : Promise.resolve(); };
/** canvas (w x h) of a companion, or null if the renderer is not there. Cached. */
export function figure(id, w = 560, h = 760) {
  const k = id + w + 'x' + h; if (cache.has(k)) return cache.get(k); const R = G.renderer, d = COMPANIONS[id]; if (!R || !d) return null; let c = null; try { c = shoot(id, d, w, h); } catch (e) { console.warn('portrait', id, e); } cache.set(k, c); return c;
}
export const clearFigures = () => cache.clear();
function shoot(id, d, w, h) {
  const R = G.renderer, s = studio(), m = MOOD[id] || MOOD.juan, keep = [], set = (k, v) => { const u = U[k]; if (!u) return; keep.push([u, u.value?.clone ? u.value.clone() : u.value]); if (u.value?.clone) Array.isArray(v) ? u.value.set(...v) : u.value.copy(v); else u.value = v; }; let who;
  if (d.beast) who = createAnimal(d.beast, { ...d.spec, seed: 3, noFx: true, calm: true }); else { const C = CAST[d.cast]; who = createHuman({ ...C.human, seed: 5 }); who.forceLod = 0; if (C.weapon) who.equip('R', C.weapon); if (C.offhand) who.equip('L', C.offhand); }
  const root = who.root, parentPos = G.camera.position.clone(); root.position.set(0, 0, 0); root.rotation.y = m.turn; s.S.add(root); G.camera.position.set(0, 1.4, 4); // whoever measures distance to the lens should see us standing close
  try {
    who.auto = false; who.anim.setLocomotion(0, 0, true); if (m.stance) who.anim.setStance(m.stance); who.expression?.(m.look || 'neutral'); for (let i = 0; i < 50; i++) who.update(1 / 30); if (m.clip) { const k = who.anim.play(m.clip[0]), T = (k?.dur || 1) * (m.clip[1] || (k?.hit || 0.4) / (k?.dur || 1)); for (let t = 0; t < T; t += 1 / 30) who.update(1 / 30); }
    if (!d.beast) { who.auto = false; for (const S of ['L', 'R']) { const b = who.bones['lidU' + S]; if (b && b.rotation.x > 0.35) b.rotation.x = 0.1; } }
    const H = who.height || 1.7, beast = d.beast === 'horse', dog = d.beast === 'dog', side = m.turn > 0 ? -1 : 1; root.updateMatrixWorld(true);
    // camera: a little below the eye, long lens. framed from mid-thigh so the face carries
    const cy = beast ? 1.35 : dog ? 0.5 : H * 0.72, span = beast ? 2.75 : dog ? 1.3 : H * 0.66, cam = s.cam, dist = span / 2 / Math.tan(11 / 57.2958); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(0, cy - (beast || dog ? 0 : 0.12), dist); cam.lookAt(0, cy, 0); cam.updateMatrixWorld();
    const L = new THREE.Vector3(side * 1, 0.5, 0.42).normalize(), E = new THREE.Vector3(-side * 0.85, 0.42, -0.75).normalize(); s.key.position.copy(L).multiplyScalar(6).add(new THREE.Vector3(0, cy, 0)); s.key.target.position.set(0, cy, 0); s.edge.position.copy(E).multiplyScalar(6); s.key.color.set('#fff0dc').lerp(new THREE.Color(m.edge), 0.18); s.key.intensity = 6; s.edge.color.set(m.edge); s.edge.intensity = 10; s.hemi.color.set(m.glow); s.hemi.groundColor.set(m.sky); s.hemi.intensity = 0.55; const half = beast ? 2 : 1.5; Object.assign(s.key.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); s.key.shadow.camera.updateProjectionMatrix();
    set('fogNear', 900); set('fogFar', 9000); set('fogHeight', 0); set('fogMax', 0); set('envK', 0.35); set('detK', 0.55); set('night', 0); set('wet', 0); set('snow', 0); set('cloudShadow', 0); set('sunDir', L); set('sunColor', s.key.color.clone().multiplyScalar(6)); set('ambGlow', [0, 0, 0]); set('bounce', new THREE.Color(m.sky).multiplyScalar(0.12)); set('dust', [0, 30, 0]); set('shadowFit', [half * 2, 11.5, half * 2, 11.5]);
    const W = w * 2, HH = h * 2, rt = new THREE.WebGLRenderTarget(W, HH, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(W, HH) }), out = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType }), old = R.getRenderTarget(), cc = R.getClearColor(new THREE.Color()).clone(), ca = R.getClearAlpha(), ac = R.autoClear; R.autoClear = true; R.setClearColor(0, 0);
    s.post.uniforms.tA.value = rt.texture; s.post.uniforms.tD.value = rt.depthTexture; s.post.uniforms.uPx.value.set(1 / W, 1 / HH); R.setRenderTarget(out); R.clear();
    for (const [ox, oy] of [[0, 0], [5, 2], [2, 7], [7, 5], [3, 4], [6, 1]]) { cam.setViewOffset(W, HH, ox, oy, W, HH); R.autoClear = true; R.setRenderTarget(rt); R.clear(); R.render(s.S, cam); s.post.uniforms.uOff.value.set(-ox, oy); R.autoClear = false; R.setRenderTarget(out); R.render(s.ps, s.pc); } cam.clearViewOffset(); /* six shifted exposures: soft edges, no grain */ const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(out, 0, 0, w, h, px); R.setRenderTarget(old); R.setClearColor(cc, ca); R.autoClear = ac; rt.depthTexture.dispose(); rt.dispose(); out.dispose();
    for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]; if (a > 0 && a < 255) for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] * 255 / a); }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), row = w * 4; for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row); g.putImageData(im, 0, 0); return c;
  } finally { for (const [u, v] of keep.reverse()) v?.clone ? u.value.copy(v) : u.value = v; G.camera.position.copy(parentPos); s.S.remove(root); who.dispose?.(); }
}
