// Pultumarca, part 1: steam and water. Volumes of vapour marched through a small 3D noise, knee-deep vapour that a horse parts, a planar mirror, running and boiling water.
// Owner: hero_banos. Everything here reads the shared sky uniforms, so any preset lights it.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { U, GLSL, toonUniforms, mat } from '../render/materials.js';
const V3 = THREE.Vector3;
// ------------------------------------------------------------------ 3D noise: R billows (worley-perlin), G soft perlin
let n3 = null;
export function noise3D() {
  if (n3) return n3; const n = 48, d = new Uint8Array(n * n * n * 2), R = rng(1532), gr = f => { const g = new Float32Array(f * f * f * 3); for (let i = 0; i < f ** 3; i++) { const z = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - z * z); g.set([q * Math.cos(a), q * Math.sin(a), z], i * 3); } return g; }, pt = f => { const g = new Float32Array(f ** 3 * 3); for (let i = 0; i < g.length; i++) g[i] = R(); return g; };
  const P = [3, 6, 12].map(f => [f, gr(f)]), W = [4, 8].map(f => [f, pt(f)]), s = t => t * t * t * (t * (t * 6 - 15) + 10);
  const perlin = ([f, g], x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, q = (a, b, c) => { const o = (((k + c) % f) * f * f + ((j + b) % f) * f + (i + a) % f) * 3; return g[o] * (u - a) + g[o + 1] * (v - b) + g[o + 2] * (w - c); }, U_ = s(u), V_ = s(v), W_ = s(w); return lerp(lerp(lerp(q(0, 0, 0), q(1, 0, 0), U_), lerp(q(0, 1, 0), q(1, 1, 0), U_), V_), lerp(lerp(q(0, 0, 1), q(1, 0, 1), U_), lerp(q(0, 1, 1), q(1, 1, 1), U_), V_), W_); };
  const worley = ([f, g], x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const o = (((k + c + f) % f) * f * f + ((j + b + f) % f) * f + (i + a + f) % f) * 3, dx = i + a + g[o] - x, dy = j + b + g[o + 1] - y, dz = k + c + g[o + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let k = 0, o = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o += 2) { const x = i / n, y = j / n, z = k / n, p = perlin(P[0], x, y, z) * .9 + perlin(P[1], x, y, z) * .45 + perlin(P[2], x, y, z) * .22, w = worley(W[0], x, y, z) * .65 + worley(W[1], x, y, z) * .35; d[o] = clamp(.5 * (p * .9 + .5) + .62 * w - .06) * 255; d[o + 1] = clamp(p * .75 + .5) * 255; }
  n3 = new THREE.Data3DTexture(d, n, n, n); n3.format = THREE.RGFormat; n3.type = THREE.UnsignedByteType; n3.wrapS = n3.wrapT = n3.wrapR = THREE.RepeatWrapping; n3.minFilter = n3.magFilter = THREE.LinearFilter; n3.unpackAlignment = 1; n3.needsUpdate = true; return n3;
}
/** shared by all vapour: trail of whoever last walked here, firelight from below, overall amount */
export const AIR = { trail: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 99, 0)) }, fire: { value: new THREE.Color(0, 0, 0) }, amount: { value: 1 }, sunY: { value: 0 }, n3: { value: null } };
const LIB = `
uniform mediump sampler3D uN3; uniform vec4 uTrail[10]; uniform vec3 uFire; uniform float uAmt;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / pow(1. + g2 - 2. * g * c, 1.5); }
// light scattered by vapour toward the eye. T = how much sun gets in here, up = 0 foot .. 1 crown
vec3 vapour(vec3 rd, float T, float up){
  float c = dot(rd, uSunDir); vec3 s = uSunColor * vec3(1., .93, .84) * (.74 + .10 * hg(c, .55) + .03 * hg(c, .86)) * T * (1. - uNight * .6);
  vec3 a = mix(uSkyGround * .40 + uSkyMid * .26, uSkyMid * .42 + uSkyZenith * .22, .35 + .65 * up); return s + a * (1. - .55 * uNight) + uFire * (1.15 - up); }
// 0 in the wake of a walker, 1 elsewhere
float wake(vec2 p){ float k = 1.; for (int i = 0; i < 10; i++) { vec4 q = uTrail[i]; if (q.w <= 0.) continue; float r = q.w * (1. + q.z * .25), a = smoothstep(r * .45, r * 1.5, length(p - q.xy)); k *= mix(a, 1., clamp(q.z / 7., 0., 1.)); } return k; }
`;
const AU = o => toonUniforms({ uN3: { value: noise3D() }, uTrail: AIR.trail, uFire: AIR.fire, uAmt: AIR.amount, ...o });
const STEPS = () => [7, 13, 22][G.quality | 0] || 13;
// ------------------------------------------------------------------ rising columns
const CONE_V = 'attribute vec4 iP, iQ; attribute vec3 iR; varying vec3 vW; flat varying vec4 vP, vQ; flat varying vec3 vR; void main(){ vP = iP; vQ = iQ; vR = iR; float y = position.y * iQ.y, r = (iP.w + (iQ.x - iP.w) * position.y) * 1.02 / .92; vec3 w = iP.xyz + vec3(position.x * r + iQ.z * y, y, position.z * r + iQ.w * y); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }';
const CONE_F = GLSL.all + LIB + `varying vec3 vW; flat varying vec4 vP, vQ; flat varying vec3 vR;
float dens(vec3 p, out float h){ float y = p.y, H = vQ.y; h = clamp(y / H, 0., 1.); if (y < 0. || y > H) return 0.; float r = mix(vP.w, vQ.x, h); vec2 q = p.xz - vQ.zw * y; if (dot(q, q) > r * r) return 0.;
  float mh = smoothstep(0., .3, h); q += (vec2(sin(y * 7.3 / H + vR.x * 9. - uTime * .03), cos(y * 9.1 / H + vR.x * 5. + uTime * .021)) * .20 + vec2(sin(y * 19. / H + vR.x * 3.), cos(y * 23. / H - vR.x * 7.)) * .09) * r * mh; float R = dot(q, q) / (r * r * .55);
  float S = mix(1.5, .8, smoothstep(0., .3, h)) / (vQ.x * 1.1); vec3 u = vec3(q.x, y * .85 - uTime * vR.y, q.y) * S + vR.x; float a = texture(uN3, u).r, b = texture(uN3, u * 2.9 + vec3(0., -uTime * vR.y * S * .6, 0.)).r, n = a * .68 + b * .32;
  float body = (1. - R) * mix(1.3, .8, h), er = mix(.5, 1.25, smoothstep(.0, .8, h)); float d = smoothstep(0., .45, body - (1. - n) * er * 1.5 + .10);
  return d * smoothstep(0., .02, h) * (1. - smoothstep(.6, 1., h)) * mix(1.6, .5, h); }
void main(){
  vec3 o = cameraPosition - vP.xyz, d = normalize(vW - cameraPosition); float k = (vQ.x - vP.w) / vQ.y; vec2 oq = o.xz - vQ.zw * o.y, dq = d.xz - vQ.zw * d.y; float r0 = vP.w + k * o.y, kr = k * d.y, A = dot(dq, dq) - kr * kr, B = dot(oq, dq) - r0 * kr, Cc = dot(oq, oq) - r0 * r0, D = B * B - A * Cc; if (D <= 0. || A < 1e-5) discard; D = sqrt(D); float t0 = max((-B - D) / A, 0.), t1 = (-B + D) / A;
  if (abs(d.y) > 1e-4) { float a = -o.y / d.y, b = (vQ.y - o.y) / d.y; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } if (t1 <= t0) discard;
  const int N = STEPS; float dt = (t1 - t0) / float(N), t = t0 + dt * ign(gl_FragCoord.xy), T = 1.; vec3 c = vec3(0.); float h, hh, sig = vR.z * uAmt; vec3 L = uSunDir;
  for (int i = 0; i < N; i++) { vec3 p = o + d * t; float e = dens(p, h); if (e > .01) { float r = mix(vP.w, vQ.x, h); float s1 = dens(p + L * r * .28, hh), s2 = dens(p + L * r * .8, hh); float lt = exp(-(s1 * 1.3 + s2 * 1.7 + e * .25) * sig * r * .55); lt = mix(lt, 1., .10); float a = 1. - exp(-e * sig * dt); c += T * a * vapour(d, lt, h); T *= 1. - a; if (T < .02) break; } t += dt; }
  float al = 1. - T; if (al < .004) discard; c /= al; vec3 wp = cameraPosition + d * (t0 + t1) * .5; c = mix(c, toonFog(c, wp), .6); gl_FragColor = vec4(c, al); }`;
/** columns of steam. list [{x,y,z,r0,r1,h,lean:[x,z] (metres of drift per metre of rise),speed,density}] -> Mesh (one draw) */
export function steamColumns(list) {
  const g0 = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, .5, 0), cap = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2).translate(0, 1, 0), g = new THREE.InstancedBufferGeometry(), P = [...g0.attributes.position.array, ...cap.attributes.position.array], n0 = g0.attributes.position.count; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([...g0.index.array, ...[...cap.index.array].map(i => i + n0)]);
  const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3); const cam = new V3(); const order = list.map((_, i) => i); const A = (k, v, s) => { const q = new THREE.InstancedBufferAttribute(v, s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); }; A('iP', a, 4); A('iQ', b, 4); A('iR', c, 3); g.instanceCount = n;
  const fill = () => { order.forEach((k, i) => { const s = list[k]; a.set([s.x, s.y, s.z, s.r0], i * 4); b.set([s.r1, s.h, s.lean?.[0] ?? .25, s.lean?.[1] ?? .05], i * 4); c.set([k * .37, s.speed ?? 5, (s.density ?? 1) * (s.k ?? 1) * 2.6 / Math.sqrt(s.r1 * 8)], i * 3); }); for (const k of ['iP', 'iQ', 'iR']) g.attributes[k].needsUpdate = true; }; fill();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, defines: { STEPS: STEPS() }, uniforms: AU(), vertexShader: CONE_V, fragmentShader: CONE_F })); m.frustumCulled = false; m.renderOrder = 4; m.name = 'steamColumns'; m.userData.list = list; m.userData.fill = fill;
  m.onBeforeRender = (r, s, c_) => { if (c_ !== G.camera) return; cam.copy(c_.position); const D = i => (list[i].x - cam.x) ** 2 + (list[i].z - cam.z) ** 2; let sorted = true; for (let i = 1; i < n; i++) if (D(order[i - 1]) < D(order[i])) { sorted = false; break; } if (!sorted) { order.sort((p, q) => D(q) - D(p)); fill(); } const S = STEPS(); if (m.material.defines.STEPS !== S) { m.material.defines.STEPS = S; m.material.needsUpdate = true; } }; return m;
}
// ------------------------------------------------------------------ a standing bank of vapour (box, world axes)
const BANK_F = GLSL.all + LIB + `varying vec3 vW; uniform vec3 uB0, uB1; uniform float uK, uSig;
float dens(vec3 p, out float h){ vec3 q = (p - uB0) / (uB1 - uB0); h = q.y; vec2 e = smoothstep(vec2(0.), vec2(.22, .16), q.xz) * smoothstep(vec2(0.), vec2(.22, .16), 1. - q.xz); vec3 u = p * vec3(.021, .026, .021) + vec3(uTime * .006, -uTime * .03, 0.); float a = texture(uN3, u).r, b = texture(uN3, u * 3.3 + uTime * .01).r, n = a * .68 + b * .32; float top = .34 + .75 * texture(uN3, vec3(p.xz * .0085, uTime * .004)).g; return clamp((e.x * e.y * 1.5 * (1. - smoothstep(top * .55, top * 1.15, h)) + (n - .66) * 1.7) * 2., 0., 1.); }
void main(){ vec3 o = cameraPosition, d = normalize(vW - o), iv = 1. / (d + 1e-6), a = (uB0 - o) * iv, b = (uB1 - o) * iv, mn = min(a, b), mx = max(a, b); float t0 = max(max(mn.x, mn.z), max(mn.y, 0.)), t1 = min(mx.x, min(mx.y, mx.z)); if (t1 <= t0) discard; const int N = STEPS; t1 = min(t1, t0 + 75.); float dt = (t1 - t0) / float(N), t = t0 + dt * ign(gl_FragCoord.xy), T = 1., h, hh; vec3 c = vec3(0.);
  for (int i = 0; i < N; i++) { float e = dens(o + d * t, h); if (e > .01) { vec3 p = o + d * t; float lt = exp(-(dens(p + uSunDir * 5., hh) * 1.1 + dens(p + uSunDir * 14., hh) * 1.0)); float al = 1. - exp(-e * uSig * dt); c += T * al * vapour(d, .08 + .92 * lt, h); T *= 1. - al; if (T < .02) break; } t += dt; }
  float al = (1. - T); if (al < .004) discard; c /= al; c = mix(c, toonFog(c, o + d * (t0 + 8.)), .8); gl_FragColor = vec4(c, al * uK * uAmt); }`;
export function steamBank(x0, x1, y0, y1, z0, z1, { sig = .11 } = {}) {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(.5, .5, .5), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { STEPS: STEPS() }, uniforms: AU({ uB0: { value: new V3(x0, y0, z0) }, uB1: { value: new V3(x1, y1, z1) }, uK: { value: 1 }, uSig: { value: sig } }), vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: BANK_F }));
  m.position.set(x0, y0, z0); m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.renderOrder = 5; m.name = 'steamBank'; return m;
}
// ------------------------------------------------------------------ the shroud: inside the bank the sky and the far ranges drown in the same vapour as the ground does (the shared dust term only reaches geometry)
/** a shell round the lens. mesh.userData.k = 0..1 */
export function steamShroud(R = 230) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, uniforms: AU({ uK: { value: 0 } }), vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL.all + LIB + `varying vec3 vW; uniform float uK; void main(){ vec3 d = normalize(vW - cameraPosition); float L = 2600.; float f = toonFogAmt(cameraPosition + d * L, d, L); vec3 u = d * 1.4 + vec3(uTime * .004, -uTime * .012, 0.); float n = texture(uN3, u).r * .65 + texture(uN3, u * 3.1).r * .35; f = max(f, (1. - smoothstep(.2, .8, d.y)) * .985); f = clamp(f * (.9 + .4 * (n - .5) * smoothstep(.05, .5, d.y)), 0., 1.); vec3 c = toonFogCol(d, f) * (.93 + .2 * (n - .5)); gl_FragColor = vec4(c, f * uK); }` }));
  m.renderOrder = 3; m.frustumCulled = false; m.name = 'steamShroud'; m.visible = false; m.onBeforeRender = (r, s, c) => { m.position.copy(c.position); m.updateMatrixWorld(); }; return m;
}
// ------------------------------------------------------------------ ground vapour: a stack of thin shells following the ground. This is what a horse parts.
const SHELL_V = 'attribute float iL; attribute float aM; varying vec3 vW; varying float vL, vM; uniform float uH; void main(){ vL = iL; vM = aM; vec3 p = position; p.y += .04 + iL * uH; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }';
const SHELL_F = GLSL.all + LIB + `varying vec3 vW; varying float vL, vM; uniform float uK;
void main(){ float L = length(vW - cameraPosition); if (vM < .01) discard; float wk = wake(vW.xz); vec3 u = vec3(vW.x * .09 + uTime * .012, vL * .35 - uTime * .035, vW.z * .09); float a = texture(uN3, u).r, b = texture(uN3, u * 3.7 + vec3(uTime * .02, 0., 0.)).r, n = a * .62 + b * .38; float e = smoothstep(.30 + .42 * vL, .78 + .15 * vL, n + .12 * (vM - .5)) * vM * wk; e *= (1. - vL * .55) * smoothstep(.6, 3.2, L) * (1. - smoothstep(70., 130., L));
  float al = e * uK * uAmt; if (al < .004) discard; vec3 d = (vW - cameraPosition) / L; vec3 c = vapour(d, (.25 + .75 * vL) * (1.1 - a * .5), .3 + .7 * vL); gl_FragColor = vec4(mix(c, toonFog(c, vW), .8), al); }`;
/** pts: grid of nx*nz cells over a rect; y(x,z) surface; m(x,z) 0..1 amount. layers ~6 */
export function steamShells(x0, x1, z0, z1, cell, y, m, { layers, h = 1.3, k = .2 } = {}) {
  layers ??= [3, 6, 9][G.quality | 0] || 6; const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), P = [], M = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); P.push(x, y(x, z), z); M.push(m(x, z)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (M[a] + M[b] + M[c] + M[d] > .02) I.push(a, c, b, b, c, d); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 1)); g.setIndex(I); g.setAttribute('iL', new THREE.InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => (i + .5) / layers), 1)); g.instanceCount = layers; g.computeBoundingSphere();
  const q = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: AU({ uH: { value: h }, uK: { value: k * 6 / layers } }), vertexShader: SHELL_V, fragmentShader: SHELL_F })); q.renderOrder = 6; q.name = 'steamShells'; return q;
}
// ------------------------------------------------------------------ drifting puffs
const PUFF_V = `attribute vec4 iA; attribute vec3 iB; uniform float uTime; varying vec2 vU; varying float vS, vA, vH; varying vec3 vW; uniform vec4 uTrail[10];
void main(){ vU = position.xy; vS = fract(iA.x * .37 + iA.z * .73 + iB.z); float l = fract(uTime * iB.y + vS); vec3 c = iA.xyz; float s = iA.w * (.45 + .9 * l); c += vec3(l * iA.w * .9, l * iA.w * iB.z, l * iA.w * .25);
  for (int i = 0; i < 10; i++) { vec4 q = uTrail[i]; if (q.w <= 0.) continue; vec2 d = c.xz - q.xy; float L = length(d) + .01; c.xz += d / L * max(0., q.w * 2.2 - L) * .7 * max(0., 1. - q.z / 6.); }
  vec3 f = c - cameraPosition; float L = length(f); vA = iB.x * smoothstep(0., .25, l) * smoothstep(1., .5, l) * smoothstep(s * .35, s * 1.3, L); vH = l; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])), u = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])); vW = c + r * position.x * s + u * position.y * s * .8; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const PUFF_F = GLSL.all + LIB + `varying vec2 vU; varying float vS, vA, vH; varying vec3 vW; void main(){ float r = length(vU); if (r > 1. || vA < .01) discard; float n = texture(uN3, vec3(vU * .22 + vS * 3., vS + uTime * .02)).r, n2 = texture(uN3, vec3(vU * .62 - vS, vS * 5. + uTime * .035)).r; float a = smoothstep(.0, .95, (1. - r) * 1.35 + (n * .65 + n2 * .35 - .66) * 1.9 * (.4 + r)); vec3 d = normalize(vW - cameraPosition); vec3 sn = normalize(vec3(vU.x, vU.y, .6)); float lt = .55 + .45 * dot(normalize((viewMatrix * vec4(uSunDir, 0.)).xyz), sn); vec3 c = vapour(d, lt * (1.15 - a * .45), .35 + .5 * vH); gl_FragColor = vec4(mix(c, toonFog(c, vW), .8), a * vA * uAmt); }`;
/** list [{x,y,z,s,a,rate,rise}] */
export function steamPuffs(list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => [p.x, p.y, p.z, p.s])), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => [p.a ?? .5, p.rate ?? .07, p.rise ?? 1.1])), 3)); g.instanceCount = list.length;
  const b = new THREE.Box3(); for (const p of list) b.expandByPoint(new V3(p.x, p.y, p.z)); b.expandByScalar(12); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: AU(), vertexShader: PUFF_V, fragmentShader: PUFF_F })); m.renderOrder = 7; m.name = 'steamPuffs'; return m;
}
// ------------------------------------------------------------------ water
const RIP = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 99, 0)) }; let ripI = 0;
/** drop a ring on any of this file's water */
export function ripple(x, z, k = 1) { RIP.value[ripI++ % 6].set(x, z, 0, k); }
export function airTick(dt) { for (const q of RIP.value) q.z += dt; for (const q of AIR.trail.value) q.z += dt; }
let ti = 0, lx = 1e9, lz = 1e9;
/** leave a wake in the vapour */
export function wakeAt(x, z, r = 1.5) { const T = AIR.trail.value; if (Math.hypot(x - lx, z - lz) > r * .75) { ti = (ti + 1) % 10; lx = x; lz = z; } T[ti].set(x, z, 0, r); }
const RIPG = `uniform vec4 uRip[6]; vec2 rings(vec2 p){ vec2 g = vec2(0.); for (int i = 0; i < 6; i++) { vec4 q = uRip[i]; if (q.z > 9.) continue; vec2 d = p - q.xy; float L = length(d) + 1e-3, f = q.z * 1.5, e = exp(-abs(L - f) * 1.5) * exp(-q.z * .45) * q.w; g += d / L * sin((L - f) * 7.) * e; } return g; }`;
/** Mirror water. rects [[x0,x1,z0,z1],...] world, y. hotSide(x,z)->0..1 baked. Only things on layer 2 are reflected: call mirror.reflect(obj). */
export function mirrorWater(rects, y, { hot = () => 0, res = .5, deep = ['#0c2f38', '#1f8f8a'], cell = 4 } = {}) {
  const P = [], Cc = [], I = [], Nn = []; for (const [x0, x1, z0, z1] of rects) { const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), o = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); P.push(x, y, z); Nn.push(0, 1, 0); Cc.push(hot(x, z), 0, 0); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aHot', new THREE.Float32BufferAttribute(Cc.filter((_, i) => i % 3 === 0), 1)); g.setIndex(I); g.computeBoundingSphere();
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: false }), TM = new THREE.Matrix4(), on = { value: 0 }, u = { tRe: { value: rt.texture }, uTM: { value: TM }, uOn: on, uRip: RIP, uCold: { value: new THREE.Color(deep[0]) }, uHotC: { value: new THREE.Color(deep[1]) } };
  const m = new THREE.Mesh(g, mat({ unique: true, surf: 'none', rim: 0, rough: .06, color: '#ffffff', key: 'banosMirror', uniforms: u, vertexPars: 'attribute float aHot; varying float vHot; varying vec4 vRe; uniform mat4 uTM;', vertexCode: 'vHot = aHot; vRe = uTM * modelMatrix * vec4(transformed, 1.);', fragPars: RIPG + 'uniform sampler2D tRe; uniform float uOn; uniform vec3 uCold, uHotC; varying float vHot; varying vec4 vRe;',
    lightCode: `{ vec2 p = tWP.xz; vec3 V = normalize(cameraPosition - tWP); float L = length(cameraPosition - tWP); float a = texture2D(uNoise, p * .045 + uTime * .004).r - texture2D(uNoise, p * .05 - uTime * .005).g, b = texture2D(uNoise, p * .31 + uTime * .02).r - texture2D(uNoise, p * .29 - uTime * .017).g; vec2 n = vec2(a * .018 + b * .010 * (1. + 2.5 * vHot), b * .012 - a * .012) * 1.2 / (1. + L * .07) + rings(p) * .06; vec3 N = normalize(vec3(n.x, 1., n.y)); float nv = clamp(dot(N, V), 0., 1.);
      float f = .10 + .90 * pow(1. - nv, 2.6); vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 rs = toonSky(R, .04); vec2 uv = vRe.xy / vRe.w + n * vec2(1.6, 2.4); vec3 rr = texture2D(tRe, clamp(uv, .002, .998)).rgb; rs = mix(rs, rr, uOn);
      float swirl = smoothstep(.35, .65, vHot + (texture2D(uNoise, p * .06 + uTime * .006).r - .5) * .9 * (1. - abs(vHot * 2. - 1.))); vec3 body = mix(uCold, uHotC, swirl); float bed = texture2D(uNoise, p * .12 + n * 2.).r; body *= (.75 + .5 * bed); float sh = clamp(dot(tSunC, vec3(.33)) * tLit, 0., 6.); tOut = body * (dot(tAmb, vec3(.33)) * 1.1 + sh * .42) * (1. - f) + rs * f; tOut += uSunColor * tLit * pow(max(dot(R, uSunDir), 0.), 900.) * 12.; }` }));
  m.receiveShadow = true; m.renderOrder = 1; m.name = 'mirror'; const vc = new THREE.PerspectiveCamera(); vc.layers.set(2); const cp = new V3(), fw = new V3(), up = new V3(), tg = new V3(), pl = new THREE.Plane(), q4 = new THREE.Vector4(), cpv = new THREE.Vector4(); let busy = false; m.userData.enabled = true; m.userData.range = 130; const ctr = g.boundingSphere.center;
  /** put an object (and children) in the reflection */
  m.userData.reflect = o => { o?.traverse?.(c => c.layers.enable(2)); return o; };
  m.onBeforeRender = (R, scene, cam) => {
    if (busy || cam === vc || !cam.isPerspectiveCamera || R.shadowMap.isRendering) return; const d = Math.hypot(cam.position.x - ctr.x, cam.position.z - ctr.z); if (!m.userData.enabled || (G.quality | 0) < 1 && !m.userData.force || d > m.userData.range || cam.position.y < y + .02) { on.value = 0; return; }
    busy = true; const cur = R.getRenderTarget(), K = m.userData.res || res, W = Math.max(64, (cur?.width || R.domElement.width) * K | 0), H = Math.max(64, (cur?.height || R.domElement.height) * K | 0); if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    cp.setFromMatrixPosition(cam.matrixWorld); fw.set(0, 0, -1).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld); vc.position.set(cp.x, 2 * y - cp.y, cp.z); tg.set(cp.x + fw.x, 2 * y - cp.y - fw.y, cp.z + fw.z); vc.up.set(up.x, -up.y, up.z); vc.lookAt(tg); vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix); vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
    TM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(tg.set(0, 1, 0), fw.set(0, y - .02, 0)).applyMatrix4(vc.matrixWorldInverse); cpv.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const pm = vc.projectionMatrix, e = pm.elements; q4.set((Math.sign(cpv.x) + e[8]) / e[0], (Math.sign(cpv.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cpv.multiplyScalar(2 / cpv.dot(q4)); e[2] = cpv.x; e[6] = cpv.y; e[10] = cpv.z + 1; e[14] = cpv.w;
    const ob = scene.onBeforeRender; scene.onBeforeRender = () => {}; const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; m.visible = false; R.setRenderTarget(rt); R.clear(); R.render(scene, vc); m.visible = true; R.shadowMap.autoUpdate = au; R.setRenderTarget(cur); scene.onBeforeRender = ob; on.value = 1; busy = false;
  }; return m;
}
/** Running / boiling water sheets, one merged mesh. quads: {p:[4 xyz], hot 0..1, boil 0..1, flow:[x,z] m/s} */
export function liveWater(quads) {
  const P = [], K = [], F = [], I = [], N = [], hits = new THREE.Vector4(); for (const q of quads) {
    if (q.hits) { const [a, b] = q.hits; hits.set(a[0], a[2], b[0], b[2]); }
    const o = P.length / 3; for (const p of q.p) { P.push(...p); N.push(0, 1, 0); K.push(q.hot ?? 0, q.boil ?? 0, q.hits ? 1 : q.jet ? 2 : 0); F.push(...(q.flow || [0, 0])); } for (let i = 1; i < q.p.length - 1; i++) I.push(o, o + i, o + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2)); g.setIndex(I); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat({ unique: true, double: true, surf: 'none', rim: 0, rough: .08, key: 'banosLive', uniforms: { uRip: RIP, uHits: { value: hits } }, vertexPars: 'attribute vec3 aK; attribute vec2 aF; varying vec3 vK; varying vec2 vF;', vertexCode: 'vK = aK; vF = aF;', fragPars: RIPG + 'uniform vec4 uHits; varying vec3 vK; varying vec2 vF;',
    lightCode: `{ vec2 p = tWP.xz; vec3 V = normalize(cameraPosition - tWP); vec2 f = vF; float ph = fract(uTime * .5), ph2 = fract(ph + .5); 
      #define WV(q) (vec2(texture2D(uNoise, (q) * .55).r, texture2D(uNoise, (q) * .55 + .37).g) - .5)
      vec2 w = mix(WV(p - f * ph * 2.) , WV(p - f * ph2 * 2. + .5), abs(ph * 2. - 1.)); vec2 n = w * (.16 + .30 * min(length(f), 1.)) + rings(p) * .10;
      float foam = smoothstep(.16, .34, w.x + w.y * .5) * min(length(f), 1.) * .35;
      if (vK.y > .01) { vec2 c = p * 1.15, ic = floor(c); for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = ic + vec2(float(i), float(j)), h = fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5); float t = fract(uTime * (.9 + h.x) + h.y); vec2 d = c - g - .2 - .6 * h; float L = length(d), r = t * .75, e = (1. - smoothstep(0., .16, abs(L - r))) * (1. - t); n += d / (L + .02) * e * .9 * vK.y; foam += (e * .55 + (1. - smoothstep(.0, .30, L)) * (1. - t) * .8) * vK.y; } }
      float heat = vK.x;
      if (vK.z > .5 && vK.z < 1.5) {
        vec2 d0 = p - uHits.xy, d1 = p - uHits.zw;
        float seam = .5 * (d0.x + d1.x) + .6 * w.x + .23 * sin(p.y * 2.4 - uTime);
        heat = mix(.42, 1. - smoothstep(-.48, .48, seam), 1. - smoothstep(1., 8., d0.y));
        for (int j = 0; j < 2; j++) {
          vec2 d = j == 0 ? d0 : d1;
          float r = length(d), ring = sin(17. * r - 8. * uTime + w.y * 3.);
          n += d / (r + .02) * ring * .27 * (1. - smoothstep(.06, 1.5, r));
          foam += (1. - smoothstep(.09, .5, r + w.x * .26)) * (.76 + w.y);
        }
      }
      vec3 Nn = normalize(vec3(n.x, 1., n.y));
      if (vK.z > 1.5) {
        vec3 side = normalize(cross(dFdx(tWP), dFdy(tWP)));
        Nn = normalize(side + vec3(n.x, n.y, .13 * w.y));
        foam += .28;
      }
      float nv = clamp(dot(Nn, V), 0., 1.), fr = .05 + .95 * pow(1. - nv, 4.); vec3 R = reflect(-V, Nn); R.y = abs(R.y); vec3 body = mix(vec3(.010, .045, .075), vec3(.10, .46, .43), heat); float am = dot(tAmb, vec3(.33)), sl = clamp(dot(tSunC, vec3(.33)) * tLit, 0., 6.); tOut = body * (am * 1.2 + sl * .5); tOut = mix(tOut, toonSky(R, .08), fr); tOut += uSunColor * tLit * pow(max(dot(R, uSunDir), 0.), 300.) * 5.; tOut = mix(tOut, vec3(.85, .92, .90) * (tAmb + tSunC * tLit * .4), clamp(foam, 0., .9)); tOut += uFireW * vK.x * .3; }`.replace(' tOut += uFireW * vK.x * .3;', '') }));
  m.receiveShadow = true; m.name = 'liveWater'; m.renderOrder = 1; return m;
}
// ------------------------------------------------------------------ gauze: lit from behind, it shows the shape of whoever sits behind it
/** local plane w x h hanging from y=0, facing +Z. head/torso = positions in the veil's local space of the sitter; sunLocal set every frame */
export function gauze(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 48, 24).translate(0, -h / 2, 0), u = AU({ uRaise: { value: 0 }, uSit: { value: new V3(0, -h + 1.05, -1.2) }, uSz: { value: new THREE.Vector2(w, h) }, uInv: { value: new THREE.Matrix4() }, uGlow: { value: 1 } });
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'uniform float uTime, uRaise; uniform vec2 uSz; varying vec2 vU; varying vec3 vW, vL; varying float vF; void main(){ vU = uv; vec3 p = position; float d = -p.y / uSz.y, s = p.x * 4.2; float fold = sin(s + sin(s * .37) * 1.6 + d * .8) * .5 + sin(s * 2.3 + 1.7 + d * 1.5) * .28; p.y *= 1. - uRaise * .97; p.y -= uRaise * uSz.y * .93 + sin(uv.x * 3.1416) * .10 * (1. - d); p.z += fold * (.035 + .05 * d) + sin(uTime * .8 + p.x * 1.1 + d * 2.) * .05 * d; vF = fold; vL = p; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL.all + LIB + `uniform mat4 uInv; uniform vec3 uSit; uniform vec2 uSz; uniform float uGlow, uRaise; varying vec2 vU; varying vec3 vW, vL; varying float vF;
    void main(){ vec3 d = normalize(vW - cameraPosition), ls = normalize((uInv * vec4(uSunDir, 0.)).xyz); // project the sitter along the sun onto the cloth
      float back = smoothstep(-.1, -.5, ls.z); vec3 q = vL - uSit; float k = q.z / (ls.z - 1e-4); vec2 s = q.xy - ls.xy * k * step(ls.z, 0.); float hd = length((s - vec2(0., .50)) * vec2(1., .86)) - .145, fr = length((s - vec2(0., .66)) * vec2(.75, 1.5)) - .12, bo = length(max(abs(vec2(s.x, s.y + .12)) - vec2(.20 - .05 * s.y, .36), 0.)) - .10, kn = length(max(abs(s - vec2(0., -.42)) - vec2(.36, .05), 0.)) - .14; float sd = min(min(hd, fr), min(bo, kn)), shd = smoothstep(-.012, .05, sd);
      float th = .5 + .5 * sin(vL.x * 240.) * sin(vL.y * 240.), near_ = 1. - smoothstep(1.5, 5., length(vW - cameraPosition)); float dens = .50 + .16 * vF; dens = clamp(dens + near_ * (th - .5) * .35, .2, .95);
      float hem = smoothstep(.985, 1., 1. - vU.y) + smoothstep(.992, 1., abs(vU.x * 2. - 1.)); float c = max(dot(d, uSunDir), 0.); vec3 lit = uSunColor * vec3(1., .86, .66) * (.16 + .30 * pow(c, 6.)) * back * shd * uGlow, amb = (uSkyMid * .25 + uSkyHorizon * .18) * (1. - .7 * uNight) + uFire * .9 * shd; vec3 col = lit * (1.05 - .35 * vF) + amb * (.7 + .3 * vF); col = mix(col, vec3(.45, .03, .03) * (amb * 2. + lit), clamp(hem, 0., 1.) * .8);
      float al = mix(dens, .93, (1. - shd) * .55 * back); gl_FragColor = vec4(mix(col, toonFog(col, vW), .6), al); }` })); m.renderOrder = 8; m.name = 'gauze'; m.userData.u = u; m.onBeforeRender = () => { u.uInv.value.copy(m.matrixWorld).invert(); }; /** 0 held up, 1 lowered to the floor */ m.userData.set = k => { u.uRaise.value = clamp(k); m.visible = k < .999; }; return m;
}
