// Fields of fire: campfires, torch lines, a hillside of lights. Two draw calls per field however many flames it holds.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import { toonUniforms, GLSL, mat } from '../render/materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spriteQuad } from './crowd_geo.js';
import { DATA_GLSL } from './crowd_glsl.js';
const FLAME_FS = `
varying vec2 vP; varying vec4 vD; varying vec3 vW; 
void main(){ // vD: seed, pixel size, level, size
  vec2 p = vP; float far_ = 1. - smoothstep(5., 16., vD.y), t = uTime * 1.25 + vD.x * 37.; vec3 c = vec3(0.);
  if (far_ < .99) { // painted tongues: a teardrop eaten by rising noise
    vec2 q = vec2(p.x * 1.15, p.y * .5 + .5); float F = 0., hot = 0.;
    for (int i = 0; i < 4; i++) { float fi = float(i), sd = vD.x * 7. + fi * .37, hgt = .98 - .17 * fi + .10 * sin(t * (2.1 + fi) + sd * 9.), y = q.y / hgt; if (y > 1.) continue;
      float n = texture2D(uNoise, vec2(q.x * .30 + sd, q.y * .22 - t * .62)).r, n2 = texture2D(uNoise, vec2(q.x * .85 + sd * 2., q.y * .55 - t * 1.25)).g, x = q.x - (fi - 1.5) * .17 * (1. - y * .6) * sin(sd * 12. + 1.) * 1.6 - (n - .5) * 1.5 * y * y - (n2 - .5) * .35 * y;
      float w = (.25 - .03 * fi) * sqrt(clamp(y * 9., 0., 1.)) * pow(1. - y, .75), f = 1. - abs(x) / max(w, 1e-3); f -= (n2 - .30) * 1.7 * y; F = max(F, smoothstep(0., .55, f) * (1. - .55 * y)); hot = max(hot, smoothstep(.35, 1., f) * (1. - y)); }
    c = mix(vec3(1.5, .20, .012), vec3(2.9, .92, .09), smoothstep(.15, .75, F)) * F; c = mix(c, vec3(3.9, 2.35, .72), hot * .85); vec2 b = vec2(p.x, p.y + .55); c += vec3(1.2, .34, .05) * .22 * exp(-dot(b, b) * 3.2);
    float sp = texture2D(uNoise, vec2(p.x * 2.3 + vD.x * 5., p.y * 1.1 - t * .9)).b; c += vec3(2.6, .9, .14) * step(.985, sp) * smoothstep(1., .2, abs(p.x) + abs(p.y) * .6) * .8;
  }
  float r = length(p), fl = .78 + .22 * sin(t * 7.) * sin(t * 4.3 + 1.7); vec3 s = vec3(4.6, 2.0, .46) * exp(-r * r * 7.) * fl + vec3(1.5, .5, .09) * .30 * exp(-r * r * 2.2); // from far away: a star
  c = mix(c, s * mix(.75, 1., far_), far_); c *= (1. - smoothstep(.85, 1., max(abs(p.x), abs(p.y)))) * vD.z;
  float L = length(vW - cameraPosition), x = max(0., L - uFogNear) / max(1., uFogFar - uFogNear); c *= exp(-x * 1.5) ; gl_FragColor = vec4(c, 1.); }`;
const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false };
const PLACE = `
  vec3 toC = normalize(cameraPosition - base); vec3 rt = normalize(vec3(toC.z, 0., -toC.x)), up = normalize(mix(vec3(0., 1., 0.), cross(toC, rt) * sign(cross(toC, rt).y + 1e-4), .35)); float D = length(cameraPosition - base), s = size, px = D * uPx, mn = px * uMinPx; float k = max(1., mn / s); s *= k; 
  vec3 w = base + rt * position.x * s * .62 + up * (position.y * s + s * .82) + toC * .15; if (k > 1.) w = base + (rt * position.x + up * position.y) * s + vec3(0., .5, 0.); vP = position.xy; vW = base; vD = vec4(seed, s * 2. / px, lv * mix(1., .42, smoothstep(1., 3.5, k)) * (.55 + .75 * fract(seed * 91.7)), size); if (lv < .004) w = vec3(0., -1e5, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);`;
/** Material for torches carried by crowd members: reads hand position from the crowd textures */
export function torchMaterial(shared) {
  return new THREE.ShaderMaterial({ ...blend, uniforms: toonUniforms({ ...shared, uMinPx: { value: 2.2 } }), vertexShader: `attribute float aId; uniform float uTime, uPx, uMinPx; varying vec2 vP; varying vec4 vD; varying vec3 vW;\n${DATA_GLSL}
void main(){ int id = int(aId + .5); vec4 A0 = tA(id, 0), A1 = tA(id, 1), B3 = tB(id, 3); float seed = fract(float(id) * .6180339), size = .26 + .07 * fract(seed * 17.), lv = 1.; vec3 base = A0.xyz + A1.xyz * (uT - A1.w); base.xz = makeRoom(base.xz); float c = cos(A0.w), s_ = sin(A0.w); vec3 o = vec3(-.36, 2.02, .48) * B3.y; base += vec3(c * o.x + s_ * o.z, o.y, -s_ * o.x + c * o.z);${PLACE} }`, fragmentShader: GLSL.all + FLAME_FS });
}
let hearthGeo = null; function hearth() { if (hearthGeo) return hearthGeo; const l = []; for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, g = new THREE.CylinderGeometry(.035, .05, .62, 6, 1); g.rotateZ(.95).translate(.24, .17, 0).rotateY(a); l.push(g); } for (let i = 0; i < 9; i++) { const a = i * .698, g = new THREE.SphereGeometry(.09 + .03 * Math.sin(i * 5), 7, 5); g.scale(1.2, .8, 1).translate(.50, .04, 0).rotateY(a); l.push(g); } const k = l.map((g, i) => { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0).map((_, j) => (i < 6 ? [.035, .02, .014] : [.16, .14, .12])[j % 3]); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }); hearthGeo = mergeGeometries(k); hearthGeo.userData.shared = true; return hearthGeo; }
/** createFires: see crowd.fires() */
export function createFires(list, o, shared, parent) {
  const n = list.length, R = rng(o.seed || 11), a = new Float32Array(n * 4), b = new Float32Array(n * 4), U = { uGo: { value: 0 }, uLv: { value: o.intensity ?? 1 }, uMinPx: { value: o.minPx ?? 2.4 } };
  list.forEach((p, i) => { a.set([p.x, p.y + (o.lift || 0), p.z, p.size ?? (o.size ?? .55) * (.75 + R() * .5)], i * 4); b.set([R(), o.lit === false ? 1e7 : -10, p.sx || 0, p.sz || 0], i * 4); });
  const mk = (g, m, ro) => { g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aD', bA); g.instanceCount = n; const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = ro; parent.add(e); return e; }, bA = new THREE.InstancedBufferAttribute(b, 4), uni = toonUniforms({ ...shared, ...U });
  const HEAD = 'attribute vec4 aP, aD; uniform float uTime, uPx, uMinPx, uT, uLv; varying vec2 vP; varying vec4 vD; varying vec3 vW;\n', LV = 'float lit = smoothstep(0., .9, uT - aD.y); lit *= 1. + .9 * exp(-max(0., uT - aD.y) * 2.2) * step(.01, lit); float lv = uLv * lit;';
  const meshes = [mk(spriteQuad(), new THREE.ShaderMaterial({ ...blend, uniforms: uni, vertexShader: HEAD + `void main(){ vec3 base = aP.xyz; float seed = aD.x, size = aP.w; ${LV}${PLACE} }`, fragmentShader: GLSL.all + FLAME_FS }), 6)];
  if (o.glow !== false) { // warm pool on the ground, tilted to the slope
    const r = o.glowRadius ?? 4.2; meshes.push(mk(spriteQuad(), new THREE.ShaderMaterial({ ...blend, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide, uniforms: uni, vertexShader: HEAD + `void main(){ ${LV} vec2 q = position.xy * ${r.toFixed(2)} * (aP.w / .55); vec3 w = aP.xyz + vec3(q.x, .03 + dot(q, aD.zw), q.y); vP = position.xy; vW = w; vD = vec4(aD.x, 0., lv, 0.); if (lv < .004) w = vec3(0., -1e5, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: GLSL.all + `varying vec2 vP; varying vec4 vD; varying vec3 vW; void main(){ float r = length(vP), f = pow(max(0., 1. - r), 2.2) * (.9 + .1 * sin(uTime * 8. + vD.x * 50.)) * vD.z * mix(.30, 1., uNight); float n = texture2D(uNoise, vW.xz * .22).r; f *= .7 + .6 * n; float L = length(vW - cameraPosition), x = max(0., L - uFogNear) / max(1., uFogFar - uFogNear); gl_FragColor = vec4(vec3(.62, .215, .045) * f * exp(-x * 1.5), 1.); }` }), 1)); }
  let logs = null; if (o.hearth !== false) { logs = new THREE.InstancedMesh(hearth(), mat({ vertexColors: true, surf: 'wood' }), 20); logs.count = 0; logs.frustumCulled = false; logs.castShadow = logs.receiveShadow = true; parent.add(logs); } const M = new THREE.Matrix4(), last = new THREE.Vector3(1e9, 0, 0), near = [];
  const h = {
    /** charred logs and hearth stones appear at the twenty nearest fires */
    look(cam) { if (!logs || last.distanceToSquared(cam.position) < 9) return; last.copy(cam.position); near.length = 0; for (let i = 0; i < n; i++) { const d = (list[i].x - last.x) ** 2 + (list[i].z - last.z) ** 2 + (list[i].y - last.y) ** 2; if (d < 3600) near.push([d, i]); } near.sort((p, q) => p[0] - q[0]); logs.count = Math.min(20, near.length); for (let k = 0; k < logs.count; k++) { const i = near[k][1], s = a[i * 4 + 3] / .55; logs.setMatrixAt(k, M.makeRotationY(i * 2.4).scale(new THREE.Vector3(s, s, s)).setPosition(a[i * 4], a[i * 4 + 1], a[i * 4 + 2])); } logs.instanceMatrix.needsUpdate = true; },
    count: n, positions: list, meshes, lights: o.light === false ? [] : list,
    /** all at once (intensity 0..1+) */
    setIntensity(v) { U.uLv.value = v; return h; }, get intensity() { return U.uLv.value; },
    /** light them one by one. {from:{x,z}, speed (m/s)} a wave, or {duration} scattered like stars coming out */
    ignite({ from, speed = 60, duration = 6, delay = 0, spread = .8 } = {}) { const T = shared.uT.value + delay, r = rng(5); let end = 0; for (let i = 0; i < n; i++) { const t = from ? Math.hypot(list[i].x - from.x, list[i].z - from.z) / speed + r() * spread : (r() ** 1.6) * duration; b[i * 4 + 1] = T + t; end = Math.max(end, t); } bA.needsUpdate = true; h._k0 = T; h._k1 = T + Math.max(.5, end); return h; },
    douse() { for (let i = 0; i < n; i++) b[i * 4 + 1] = 1e7; bA.needsUpdate = true; h._k0 = h._k1 = 1e7; return h; },
    level() { const T = shared.uT.value, k = h._k1 == null ? (o.lit === false ? 0 : 1) : Math.max(0, Math.min(1, (T - h._k0) / (h._k1 - h._k0))); return k * U.uLv.value; },
    remove() { for (const m of meshes) { parent.remove(m); m.geometry.dispose(); m.material.dispose(); } if (logs) { parent.remove(logs); logs.dispose(); } h.onRemove?.(); },
  }; return h;
}
