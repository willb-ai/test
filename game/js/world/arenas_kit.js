// Shared machinery for the battle arenas: placement, anchors, light pool, scanned rocks, and GPU air (smoke, embers, spindrift, cloud sea, lightning, glowing surf). Owner: arenas.
// Nothing here needs per-frame JS to look alive: everything moves on U.time. arena.update(dt) only drives events, flicker and the light pool.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { mat, U, GLSL, toonUniforms } from '../render/materials.js';
import { createWeapon } from '../chars/weapons.js';
export const V3 = THREE.Vector3, PI = Math.PI, P2 = PI * 2;
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), S3 = new V3(), T3 = new V3();
// ---------------------------------------------------------------- scanned CC0 rock and timber (assets/arenas/rocks.glb)
let rockP = null;
/** await once before building; resolves to {name:{geo,mat,size}}. Names: crag cliff wallcliff cluster block rubble log branch pebbles */
export function loadRocks() {
  return rockP ||= import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('../../assets/arenas/rocks.glb', import.meta.url).href)).then(g => {
    const N = { boulder_01: 'crag', mountainside: 'cliff', namaqualand_cliff_02: 'wallcliff', namaqualand_boulder_02: 'cluster', namaqualand_boulder_03: 'block', rock_07: 'rubble', dead_tree_trunk_02: 'log', dry_branches_medium_01: 'branch', namaqualand_rocks_01: 'pebbles' }, out = {};
    g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (!m.isMesh) return; const k = N[m.name] || N[m.parent?.name]; if (!k) return; const ge = m.geometry; ge.applyMatrix4(m.matrixWorld); ge.userData.shared = true; ge.computeBoundingBox(); for (const t of [m.material.map, m.material.normalMap]) if (t) { t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; } out[k] = { geo: ge, map: m.material.map, nrm: m.material.normalMap, size: ge.boundingBox.getSize(new V3()) }; }); return out;
  }).catch(e => { console.warn('arena rocks missing, using plain stones', e.message); const ge = new THREE.IcosahedronGeometry(.5, 3); ge.userData.shared = true; return new Proxy({}, { get: (_, k) => k === 'then' ? undefined : { geo: ge, map: null, nrm: null, size: new V3(1, 1, 1) } }); });
}
/** instanced rocks. list: [x,y,z,scale|[sx,sy,sz],ry,rx,rz]; tint multiplies the scan; wood for timber */
export function rockField(R, kind, list, { tint = '#ffffff', shadow = true, weather = false, paint = .25 } = {}) {
  const r = R[kind], wood = kind === 'log' || kind === 'branch', m = new THREE.InstancedMesh(r.geo, mat({ color: tint, map: r.map, normalMap: r.nrm || false, normalScale: 1.15, surf: wood ? 'wood' : 'stone', detail: .8, rough: .86, paint, weather }), list.length);
  list.forEach((p, i) => { const s = p[3]; Array.isArray(s) ? S3.set(...s) : S3.setScalar(s ?? 1); m.setMatrixAt(i, M4.compose(T3.set(p[0], p[1], p[2]), Q.setFromEuler(EU.set(p[5] || 0, p[4] || 0, p[6] || 0, 'YXZ')), S3)); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'rocks:' + kind; return m;
}
/** any small object (group of meshes) repeated many times. list: [x,y,z,scale,ry,rx,rz] */
export function repeat(obj, list, shadow = true) {
  const g = new THREE.Group(); obj.position.set(0, 0, 0); obj.updateMatrixWorld(true); obj.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, list.length); list.forEach((p, i) => { S3.setScalar(p[3] ?? 1); M4.compose(T3.set(p[0], p[1], p[2]), Q.setFromEuler(EU.set(p[5] || 0, p[4] || 0, p[6] || 0, 'YXZ')), S3).multiply(o.matrixWorld); m.setMatrixAt(i, M4); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); }); return g;
}
/** weapons left in the field: stuck upright (kind shaft) or lying. list: [x,y,z,ry,lean] */
export function planted(kind, list, { sink = .25, flat = false } = {}) { const w = new THREE.Group(), c = createWeapon(kind); c.rotation.set(0, 0, 0); w.add(c); const b = new THREE.Box3().setFromObject(c), up = flat ? 0 : -b.min.y - sink; c.position.y = up; return repeat(w, list.map(([x, y, z, ry = 0, lean = 0]) => flat ? [x, y + .05, z, 1, ry, PI / 2 + lean] : [x, y, z, 1, ry, lean])); }
// ---------------------------------------------------------------- air
const quad = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
const inst = (g, n, a, s) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const ADD = { ...PREMUL, blendDst: THREE.OneFactor };
/**
 * Columns of real-looking smoke or dust: billows lit by the sun or moon on one side and by the fire below.
 * list: [x,y,z,size(m at the foot),height(m),alpha 0..1,fire glow 0..1]. opts {puffs per column 12, color, lean (1) how far the wind carries it, rise (m/s), spread, glow}
 * mesh.userData: set(alpha), fire(v)
 */
export function smoke(list, { puffs = 12, color = '#2b2624', lean = 1, rise = 3.2, spread = 1, glow = '#ffa23c', order = 8, soft = 1 } = {}) {
  const A = [], B = [], C = []; list.forEach((p, k) => { for (let i = puffs - 1; i >= 0; i--) { A.push(p[0], p[1], p[2], p[3]); B.push(p[4], (k * .377 + .13) % 1, p[5] ?? .8, p[6] ?? .5); C.push(i / puffs, (i * .618 + k * .31) % 1); } });
  const g = quad(A.length / 4); inst(g, 'iA', A, 4); inst(g, 'iB', B, 4); inst(g, 'iC', C, 2);
  const u = { uCol: { value: new THREE.Color(color) }, uGlow: { value: new THREE.Color(glow) }, uAl: { value: 1 }, uFi: { value: 1 }, uPrm: { value: new THREE.Vector4(lean, rise, spread, soft) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: toonUniforms(u), vertexShader: `attribute vec4 iA, iB; attribute vec2 iC; uniform float uTime; uniform vec2 uWind; uniform vec4 uPrm; varying vec2 vU, vR; varying vec3 vW, vRt, vUp, vTo; varying vec4 vD; varying float vL;
void main(){ float H = iB.x, l = fract(uTime * uPrm.y / H + iC.x + iB.y); vec3 c = iA.xyz; float e = mix(l * l, l, .45); c.y += H * e; float ws = length(uWind) + .25; vec2 wd = (uWind + vec2(.001)) / (length(uWind) + .0014); c.xz += wd * H * uPrm.x * ws * (.16 * l + .42 * l * l);
  float q = iC.y * 6.283; c.xz += vec2(cos(q), sin(q)) * iA.w * (.25 + 1.1 * l) * uPrm.z * .7; c.xz += vec2(sin(l * 7. + q), cos(l * 6. + q)) * iA.w * .35 * l; float s = iA.w * (1.05 + 2.6 * pow(l, .72)) * uPrm.z;
  vec3 to = normalize(cameraPosition - c), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt); float a = q + (iC.y - .5) * 2.4 * l; vR = vec2(cos(a), sin(a)); vU = position.xy; vW = c + (rt * position.x + up * position.y) * s; vRt = rt; vUp = up; vTo = to; vL = l; float d = distance(cameraPosition, c);
  vD = vec4(iB.z * smoothstep(0., .07, l) * pow(1. - l, .7) * smoothstep(s * .15, s * 1.1 + 1., d), iB.w, iC.y, s); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); if (vD.x < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: GLSL.all + `uniform vec3 uCol, uGlow; uniform float uAl, uFi; uniform vec4 uPrm; varying vec2 vU, vR; varying vec3 vW, vRt, vUp, vTo; varying vec4 vD; varying float vL;
float bl(vec2 p){ return texture2D(uNoise, p).r * .56 + texture2D(uNoise, p * 2.13 + .3).g * .30 + texture2D(uNoise, p * 4.7 + .7).r * .14; }
void main(){ float r = length(vU); if (r > 1.) discard; vec2 p = mat2(vR.x, -vR.y, vR.y, vR.x) * vU, q = p * .16 + vec2(vD.z * 7.3, vD.z * 3.1 - uTime * .010); float n = bl(q), n2 = bl(q + vec2(.018, .0)) , n3 = bl(q + vec2(.0, .018)); float d = (1. - r * r) * 1.02 + (n - .5) * 2.3 - .22; float a = smoothstep(0., .62 * uPrm.w, d) * vD.x * uAl; if (a < .004) discard;
  vec2 gr = vec2(n - n2, n - n3) * 9.; gr = vec2(vR.x * gr.x + vR.y * gr.y, -vR.y * gr.x + vR.x * gr.y); vec3 N = normalize(vRt * (vU.x * .9 + gr.x) + vUp * (vU.y * .9 + gr.y) + vTo * (.35 + .6 * sqrt(max(0., 1. - r * r))));
  float nl = dot(N, uSunDir), lit = clamp(nl * .62 + .38, 0., 1.); lit *= lit; float thru = pow(max(0., dot(-vTo, uSunDir)), 6.) * (1. - smoothstep(.0, .8, d)) * 1.6; vec3 amb = mix(uSkyGround, mix(uSkyHorizon, uSkyZenith, .55), .5 + .5 * N.y) * mix(.62, .30, uNight); vec3 c = uCol * (amb + uSunColor * .318 * (lit + thru));
  float under = clamp(.55 - .65 * N.y, 0., 1.), fl = .82 + .18 * sin(uTime * 6.3 + vD.z * 40.) * sin(uTime * 3.7); c += uGlow * (vD.y * uFi * exp(-vL * 5.2) * (.12 + under * under) * 2.3 * fl); c = toonFog(c, vW); gl_FragColor = vec4(c * a, a); }` }));
  m.frustumCulled = false; m.renderOrder = order; m.name = 'smoke'; m.userData.set = v => { u.uAl.value = v; m.visible = v > .003; }; m.userData.fire = v => { u.uFi.value = v; }; m.userData.u = u; return m;
}
/**
 * Particles in a box that follows the camera. kind: ember | ash | snow (spindrift streaks) | dust | rain | mote
 * opts {n, size (box metres), vel:[x,y,z], scale, color, alpha, y0,y1 world height limits}
 */
export function airborne(kind, o = {}) {
  const D = { ember: { n: 520, size: 46, vel: [1.6, 1.5, .5], scale: .022, col: [5, 1.35, .16], a: 1, st: .05, add: 1 }, ash: { n: 420, size: 34, vel: [.9, -.35, .3], scale: .028, col: [.30, .28, .27], a: .8, st: 0 }, snow: { n: 1500, size: 42, vel: [13, -.6, 3], scale: .022, col: [1, 1, 1], a: .75, st: .055 }, dust: { n: 600, size: 40, vel: [3, .1, 1], scale: .03, col: [.9, .72, .5], a: .35, st: .02 }, rain: { n: 1400, size: 34, vel: [3, -17, 1], scale: .011, col: [.75, .9, 1], a: .32, st: .05 }, mote: { n: 260, size: 18, vel: [.12, .03, .08], scale: .010, col: [2.2, 1.5, .8], a: .8, st: 0, add: 1 } }[kind];
  const qn = [.45, .8, 1][G.quality] ?? 1, n = Math.round((o.n ?? D.n) * qn), R = rng(77), a = []; for (let i = 0; i < n; i++) a.push(R(), R(), R(), R()); const g = quad(n); inst(g, 'iS', a, 4); const c = o.color ? new THREE.Color(o.color).multiplyScalar(o.gain ?? 1) : new THREE.Color(...D.col);
  const u = { uBox: { value: o.size ?? D.size }, uVel: { value: new V3(...(o.vel || D.vel)) }, uSz: { value: o.scale ?? D.scale }, uC: { value: c }, uA: { value: o.alpha ?? D.a }, uSt: { value: o.streak ?? D.st }, uY: { value: new THREE.Vector2(o.y0 ?? -1e4, o.y1 ?? 1e4) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...(D.add ? ADD : PREMUL), uniforms: toonUniforms(u), vertexShader: `attribute vec4 iS; uniform float uTime, uBox, uSz, uSt; uniform vec3 uVel; uniform vec2 uY; varying vec2 vU; varying vec3 vW; varying float vA, vS;
void main(){ vec3 v = uVel * (.6 + .8 * iS.w), s = iS.xyz * uBox + v * uTime; s += vec3(sin(uTime * 1.3 + iS.w * 40.), cos(uTime * 1.1 + iS.x * 50.), sin(uTime * .9 + iS.y * 60.)) * (.5 + .03 * uBox) * .5; vec3 h = vec3(uBox * .5), p = mod(s - cameraPosition + h, uBox) - h; vec3 w = cameraPosition + p; float d = length(p); vec3 to = -p / max(d, .01);
  float sz = uSz * (.5 + 1.1 * iS.w * iS.w) * max(1., d * .055); vec3 ax = v * uSt + vec3(0., 1e-4, 0.), al = ax - to * dot(ax, to); float L = length(al); vec3 up = L > 1e-3 ? al / L : vec3(0., 1., 0.), rt = normalize(cross(up, to)); w += rt * position.x * sz + up * position.y * (sz + L * .5); vU = position.xy; vW = w; vS = iS.w;
  vA = smoothstep(.5, 1.6, d) * (1. - smoothstep(uBox * .36, uBox * .5, d)) * smoothstep(uY.x, uY.x + 1.5, w.y) * (1. - smoothstep(uY.y - 6., uY.y, w.y)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: GLSL.all + `uniform vec3 uC; uniform float uA; varying vec2 vU; varying vec3 vW; varying float vA, vS; void main(){ float r = length(vU), f = exp(-r * r * 3.2) * smoothstep(1., .7, r); ${D.add ? `float tw = ${kind === 'ember' ? '.35 + .65 * step(.25, fract(vS * 31. + uTime * (.7 + vS * 2.)))' : '1.'}; gl_FragColor = vec4(uC * f * vA * uA * tw, 0.);` : `vec3 l = mix(uSkyHorizon, uSkyZenith, .4) * .7 + uSunColor * .34 * (.45 + .8 * pow(max(0., dot(normalize(vW - cameraPosition), uSunDir)), 4.)); float a = f * vA * uA; gl_FragColor = vec4(uC * l * a, a);`} }` }));
  m.frustumCulled = false; m.renderOrder = 9; m.name = 'air:' + kind; m.userData.set = v => { u.uA.value = v * (o.alpha ?? D.a); m.visible = v > .003; }; m.userData.u = u; return m;
}
/** sparks thrown up by particular fires. list: [x,y,z,radius,height] */
export function sparks(list, { per = 26, color = [7, 1.9, .2], speed = 1 } = {}) {
  const A = [], B = [], R = rng(5); for (const p of list) for (let i = 0; i < per; i++) { A.push(p[0], p[1], p[2], p[3] || 1); B.push(R(), R(), R(), p[4] || 9); } const g = quad(A.length / 4); inst(g, 'iA', A, 4); inst(g, 'iB', B, 4); const u = { uC: { value: new V3(...color) }, uA: { value: 1 }, uK: { value: speed } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, uniforms: toonUniforms(u), vertexShader: `attribute vec4 iA, iB; uniform float uTime, uK; uniform vec2 uWind; varying vec2 vU; varying float vA; void main(){ float l = fract(uTime * uK * (.16 + .2 * iB.z) + iB.x), a = iB.y * 6.283; vec3 c = iA.xyz + vec3(cos(a), 0., sin(a)) * iA.w * sqrt(iB.z) * (.6 + .8 * l); c.y += iB.w * l * (.5 + iB.z); c.xz += uWind * (1.5 + iB.w * .5) * l * l; c += vec3(sin(uTime * 3. + iB.x * 40.), 0., cos(uTime * 2.6 + iB.y * 40.)) * .35 * l; float d = distance(c, cameraPosition), s = .016 * (.6 + iB.z) * max(1., d * .07); vec3 to = normalize(cameraPosition - c), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt); c += rt * position.x * s + up * position.y * s * 1.9; vU = position.xy; vA = (1. - l) * smoothstep(0., .05, l) * (.4 + .6 * step(.3, fract(l * 9. + iB.x * 7.))); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.); }`, fragmentShader: `uniform vec3 uC; uniform float uA; varying vec2 vU; varying float vA; void main(){ float r = dot(vU, vU); gl_FragColor = vec4(uC * exp(-r * 3.) * (1. - step(1., r)) * vA * uA, 0.); }` }));
  m.frustumCulled = false; m.renderOrder = 9; m.name = 'sparks'; m.userData.set = v => { u.uA.value = v; }; return m;
}
/**
 * A sea of cloud filling the gulf below: stacked slices of one heightfield, so crags cut through it softly and it has body when you look down into it.
 * opts {y top, depth, r radius, scale (m per noise tile), color, layers, x,z hole?}. userData.flash(v, x, z) lights it from inside.
 */
export function cloudSea({ x = 0, z = 0, y = -60, depth = 34, r = 2600, scale = 620, color = '#ffffff', layers, drift = 1, cover = .5 } = {}) {
  const n = layers ?? [7, 11, 16][G.quality] ?? 11, g = new THREE.InstancedBufferGeometry(), c = new THREE.CircleGeometry(1, 64, 0, P2).rotateX(-PI / 2), rg = new THREE.RingGeometry(.0001, 1, 64, 18).rotateX(-PI / 2); { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getX(i), p.getZ(i)), k = q * q; p.setX(i, p.getX(i) * (q > 1e-3 ? k / q : 0)); p.setZ(i, p.getZ(i) * (q > 1e-3 ? k / q : 0)); } } c.dispose(); g.index = rg.index; g.setAttribute('position', rg.attributes.position); g.instanceCount = n; inst(g, 'iL', Array.from({ length: n }, (_, i) => i / (n - 1)), 1);
  const u = { uP: { value: new THREE.Vector4(y, depth, r, scale) }, uO: { value: new V3(x, 0, z) }, uCol: { value: new THREE.Color(color) }, uFl: { value: new V3(0, 0, 0) }, uDr: { value: drift }, uN: { value: n }, uCv: { value: cover }, uAl: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: toonUniforms(u), vertexShader: `attribute float iL; uniform vec4 uP; uniform vec3 uO; varying vec3 vW; varying float vL, vR; void main(){ vL = iL; vR = length(position.xz); vec3 w = uO + vec3(position.x * uP.z, uP.x - uP.y * (1. - iL), position.z * uP.z); w.y -= vR * vR * 30.; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: GLSL.all + `uniform vec4 uP; uniform vec3 uCol, uFl; uniform float uDr, uN, uCv, uAl; varying vec3 vW; varying float vL, vR;
float hgt(vec2 p){ vec2 q = p / uP.w, d = vec2(uTime * .0011, uTime * .0006) * uDr; float a = texture2D(uNoise, q * .55 + d).r, b = texture2D(uNoise, q * 1.9 - d * 1.3 + a * .05).g, c = texture2D(uNoise, q * 6.1 + d * 2.1).r, e = texture2D(uNoise, q * 17. - d * 3.).g; return a * .50 + b * .28 + c * .15 + e * .07; }
void main(){ float h = hgt(vW.xz), H = clamp((h - .5) * 2.1 + uCv + .18, 0., 1.), d = H - vL; float a = clamp(smoothstep(-.02, .13, d) * mix(.62, .9, 1. - vL), 0., 1.) * smoothstep(1., .9, vR) * uAl; if (a < .01) discard;
  vec2 s = normalize(uSunDir.xz + 1e-4) * uP.w * .016; float h2 = hgt(vW.xz + s), rel = clamp(.5 + (h - h2) * (7. + 9. * (1. - uSunDir.y)), 0., 1.), top = smoothstep(.0, .8, vL); vec3 amb = mix(uSkyGround * .6 + uSkyHorizon * .3, mix(uSkyHorizon, uSkyZenith, .5), .35 + .65 * top) * .75; float back = pow(max(0., dot(normalize(vW - cameraPosition), uSunDir)), 5.);
  vec3 c = uCol * (amb * (.55 + .45 * top) + uSunColor * .318 * (rel * rel * 1.25 + .12 + back * .9 * (1. - smoothstep(.0, .3, d))) * (.3 + .7 * top)); c = toonFog(c, vW); float fd = length(vW.xz - uFl.yz); c += vec3(.75, .88, 1.15) * uFl.x * exp(-fd / 260.) * (.5 + 1.2 * (1. - vL)) * (.5 + h); gl_FragColor = vec4(c * a, a); }` }));
  m.frustumCulled = false; m.renderOrder = 2; m.name = 'cloudSea'; m.userData.flash = (v, fx, fz) => u.uFl.value.set(v, fx ?? u.uFl.value.y, fz ?? u.uFl.value.z); m.userData.u = u; m.userData.set = v => { u.uAl.value = v; }; return m;
}
/** branched bolt between two points. mesh.userData.strike() flashes it once; call userData.update(dt) */
export function bolt(a, b, { seed = 1, w = 1.6, branches = 7, color = [3.2, 4.4, 7.5] } = {}) {
  const R = rng(seed * 911 + 3), P = [], D = [], W = [], I = []; const line = (p, q, k, dep) => { const n = Math.max(6, Math.round(p.distanceTo(q) / 9)), d = q.clone().sub(p), L = d.length(), o = new V3(), pts = []; let off = new V3(); for (let i = 0; i <= n; i++) { const t = i / n; off.x += (R() - .5) * L * .045; off.z += (R() - .5) * L * .045; off.y += (R() - .5) * L * .02; pts.push(o.copy(p).addScaledVector(d, t).addScaledVector(off, Math.sin(t * PI) ** .6).clone()); } pts.forEach((v, i) => { const t = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = P.length / 3; for (const e of [-1, 1]) { P.push(v.x, v.y, v.z); D.push(t.x, t.y, t.z); W.push(e * w * k * (1 - .55 * i / n), k); } if (i < n) I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }); if (dep < 2) for (let i = 0; i < (dep ? 2 : branches); i++) { const v = pts[1 + (R() * (n - 2) | 0)], e = v.clone().add(new V3((R() - .5) * L * .55, -L * (.12 + R() * .22), (R() - .5) * L * .55)); line(v, e, k * .42, dep + 1); } };
  line(new V3(...a), new V3(...b), 1, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); const u = { uI: { value: 0 }, uC: { value: new V3(...color) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec3 aD; attribute vec2 aW; varying float vE, vK; void main(){ vec3 to = normalize(cameraPosition - position), s = normalize(cross(aD, to)); float d = distance(cameraPosition, position); vE = sign(aW.x); vK = aW.y; gl_Position = projectionMatrix * viewMatrix * vec4(position + s * aW.x * max(1.4, d * .0042), 1.); }`, fragmentShader: `uniform float uI; uniform vec3 uC; varying float vE, vK; void main(){ float e = abs(vE), c = exp(-e * e * 26.), h = exp(-e * 3.4) - .033; gl_FragColor = vec4((vec3(9.) * c + uC * .5 * h) * uI * (.35 + .65 * vK), 0.); }` })); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; m.name = 'bolt'; let t = 9;
  m.userData.strike = () => { t = 0; }; m.userData.hold = v => { t = 9; u.uI.value = v; m.visible = v > 0; m.userData.held = v > 0; }; m.userData.update = dt => { if (m.userData.held) return 1; if (t > .8) { m.visible = false; return 0; } t += dt; const v = Math.max(Math.exp(-t * 11), t > .13 ? Math.exp(-(t - .13) * 9) * .9 : 0, t > .3 ? Math.exp(-(t - .3) * 7) * .5 : 0); u.uI.value = v; m.visible = v > .02; return v; }; return m;
}
/** breaking waves that glow blue as they fold. strip lies on the water: origin at the tide line, +v out to sea. len along x, reach seaward (+z local) */
export function glowSurf({ len = 260, reach = 46, curve = () => 0, y = .12, color = [.04, .9, 1.7] } = {}) {
  const nx = 90, nz = 26, g = new THREE.PlaneGeometry(len, reach, nx, nz).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = p.getZ(i) / reach + .5; uv.setXY(i, x, v); p.setXYZ(i, x, y, curve(x) + v * reach); }
  const u = { uC: { value: new V3(...color) }, uA: { value: 1 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: toonUniforms(u), vertexShader: `uniform float uTime; varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL.all + `uniform vec3 uC; uniform float uA; varying vec2 vU; varying vec3 vW; void main(){ float x = vU.x, v = vU.y, s = 0.; float n0 = texture2D(uNoise, vec2(x * .012, .3)).r, n1 = texture2D(uNoise, vec2(x * .05, v * 1.1 + uTime * .03)).g, n2 = texture2D(uNoise, vec2(x * .31, v * 7. + uTime * .11)).r, n3 = texture2D(uNoise, vW.xz * .9).b; for (int i = 0; i < 4; i++) { float k = float(i), ph = fract(uTime * .052 + k * .25 + n0 * .22), c = 1. - ph, e = v - c - (n1 - .5) * .10 - (n0 - .5) * .1, cr = exp(-pow(max(0., e), 1.) * 16.) * step(0., e) * .32 + exp(-e * e * 2600.) * 1.2 + exp(-abs(e) * 42.) * .5, br = smoothstep(.02, .28, c) * 0. + smoothstep(.95, .35, c); s += cr * br * smoothstep(.30, .55, texture2D(uNoise, vec2(x * .03 + k * .31, uTime * .012)).r + .14) * (.35 + 1.1 * n2); }
      s += pow(n3, 14.) * 5. * smoothstep(.6, .0, v) * n1; s += exp(-v * 26.) * (.25 + .5 * n2) * .8; float L = distance(vW, cameraPosition); s *= exp(-L * .0035); vec3 c = uC * s + vec3(.35, .8, .9) * smoothstep(.9, 2.2, s) * .8; gl_FragColor = vec4(c * uA * smoothstep(1., .85, v), 0.); }` })); m.renderOrder = 4; m.frustumCulled = false; m.name = 'glowSurf'; m.userData.set = v => { u.uA.value = v; }; return m;
}
/** firelight lying on dark water: streaks that reach from each flame toward the lens. list: [x,y(water),z,size,intensity] */
export function fireGlint(list, { color = [3.2, 1.0, .14], reach = .42 } = {}) {
  const A = [], B = []; for (const p of list) { A.push(p[0], p[1], p[2], p[3]); B.push(p[4] ?? 1); } const g = quad(list.length); inst(g, 'iA', A, 4); inst(g, 'iB', B, 1); const u = { uC: { value: new V3(...color) }, uRe: { value: reach }, uA: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: toonUniforms(u), vertexShader: `attribute vec4 iA; attribute float iB; uniform float uRe; varying vec2 vU; varying vec3 vW; varying float vI; void main(){ vec2 d = cameraPosition.xz - iA.xz; float L = length(d); d /= max(L, .1); vec2 s = vec2(-d.y, d.x); float v = position.y * .5 + .5; vec3 w = vec3(iA.x, iA.y, iA.z); w.xz += d * v * min(L * .9, L * uRe + iA.w * 3.) + s * position.x * iA.w * (.9 + 1.1 * v); vU = vec2(position.x, v); vW = w; vI = iB; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: GLSL.all + `uniform vec3 uC; uniform float uA; varying vec2 vU; varying vec3 vW; varying float vI; void main(){ float n = texture2D(uNoise, vW.xz * vec2(.33, .33) + vec2(uTime * .05, uTime * .09)).r * .6 + texture2D(uNoise, vW.xz * 1.1 - vec2(uTime * .11, uTime * .05)).g * .4; float x = vU.x + (n - .5) * 1.6 * (.2 + vU.y), e = exp(-x * x * 5.) * smoothstep(1., .1, vU.y) * smoothstep(0., .03, vU.y), b = smoothstep(.40, .68, n); gl_FragColor = vec4(uC * e * (.10 + b * 1.5) * vI * uA * (.85 + .15 * sin(uTime * 7. + vW.x)), 0.); }` })); m.frustumCulled = false; m.renderOrder = 5; m.name = 'glint'; m.userData.set = v => { u.uA.value = v; }; return m;
}
/** advancing bank of dust that swallows everything: call .burst(x,y,z,dir,size). One pool, several bursts alive */
export function dustFront({ n = 90, color = '#d9a877' } = {}) {
  const A = new Float32Array(n * 4).fill(-999), B = new Float32Array(n * 4), C = new Float32Array(n * 4); const g = quad(n); const at = (k, a) => { const t = new THREE.InstancedBufferAttribute(a, 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); return t; }, a = at('iA', A), b = at('iB', B), c = at('iC', C); let w = 0; const R = rng(31), u = { uCol: { value: new THREE.Color(color) }, uT: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: toonUniforms(u), vertexShader: `attribute vec4 iA, iB, iC; uniform float uT; varying vec2 vU, vR; varying vec3 vW, vRt, vUp, vTo; varying float vA, vS; void main(){ float t = uT - iB.w, life = iC.w, l = t / max(life, .01); if (l < 0. || l > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } float e = (1. - exp(-t * 1.5)) / 1.5; vec3 p = iA.xyz + iB.xyz * e; p.y = max(p.y, iA.y + .2) + t * iC.z; float s = iA.w * (.35 + 1.5 * (1. - exp(-t * 1.3)) + .25 * t / life); vec3 to = normalize(cameraPosition - p), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt); float an = iC.x * 6.28 + t * (iC.x - .5) * .5; vR = vec2(cos(an), sin(an)); vU = position.xy; vW = p + (rt * position.x + up * position.y) * s; vRt = rt; vUp = up; vTo = to; vS = iC.x; vA = iC.y * smoothstep(0., .12, t) * pow(1. - l, 1.3) * smoothstep(s * .1, s * .9 + .8, distance(cameraPosition, p)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: GLSL.all + `uniform vec3 uCol; varying vec2 vU, vR; varying vec3 vW, vRt, vUp, vTo; varying float vA, vS; float bl(vec2 p){ return texture2D(uNoise, p).r * .56 + texture2D(uNoise, p * 2.13 + .3).g * .3 + texture2D(uNoise, p * 4.7 + .7).r * .14; } void main(){ float r = length(vU); if (r > 1.) discard; vec2 p = mat2(vR.x, -vR.y, vR.y, vR.x) * vU, q = p * .17 + vS * 7.; float n = bl(q), d = (1. - r * r) + (n - .5) * 2.2 - .2, a = smoothstep(0., .7, d) * vA; if (a < .004) discard; vec2 gr = vec2(n - bl(q + vec2(.018, 0.)), n - bl(q + vec2(0., .018))) * 8.; vec3 N = normalize(vRt * (vU.x + gr.x) + vUp * (vU.y + gr.y) + vTo * .7); float lit = clamp(dot(N, uSunDir) * .6 + .4, 0., 1.); vec3 c = uCol * (mix(uSkyGround, mix(uSkyHorizon, uSkyZenith, .5), .5 + .5 * N.y) * .62 + uSunColor * .318 * (lit * lit + pow(max(0., dot(-vTo, uSunDir)), 5.) * (1. - d * .5))); c = toonFog(c, vW); gl_FragColor = vec4(c * a, a); }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.name = 'dustFront';
  m.userData.burst = (x, y, z, { dir = [0, 0, 1], speed = 9, size = 3, n: k = 24, spread = 1, width = 8, life = 7, alpha = .8, rise = .35, yaw = 0 } = {}) => { for (let i = 0; i < k; i++) { const j = w++ % n, q = (R() - .5) * width, s = speed * (.25 + R()); A.set([x + Math.cos(yaw) * q, y + R() * size * .6, z - Math.sin(yaw) * q, size * (.6 + R() * .9)], j * 4); B.set([(dir[0] + (R() - .5) * spread) * s, (dir[1] + R() * .35) * s * .6, (dir[2] + (R() - .5) * spread) * s, u.uT.value + R() * .25], j * 4); C.set([R(), alpha * (.6 + .4 * R()), rise * R(), life * (.6 + .7 * R())], j * 4); } a.needsUpdate = b.needsUpdate = c.needsUpdate = true; }; m.userData.update = dt => { u.uT.value += dt; }; m.userData.clear = () => { for (let i = 0; i < n; i++) C[i * 4 + 3] = .001, B[i * 4 + 3] = -99; b.needsUpdate = c.needsUpdate = true; }; return m;
}
// ---------------------------------------------------------------- the arena object
/** Common behaviour of every arena. Local frame: +Z is where the player enters and looks away from; -Z is the spectacle. */
export class Arena {
  constructor(name, L, plan) {
    Object.assign(this, { name, L, plan, x: plan.x, y: plan.y, z: plan.z, ry: plan.ry, sky: plan.sky, anchors: {}, cover: [], cols: [], crowds: {}, ticks: [], flames: [], resets: [], t: 0, state: {} }); this.c = Math.cos(this.ry); this.s = Math.sin(this.ry);
    this.group = new THREE.Group(); this.group.name = 'arena:' + name; this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.ry; (L?.group || G.scene).add(this.group); this.group.updateMatrixWorld(true);
  }
  /** local -> world */
  W(x, z, y = 0) { return { x: this.x + x * this.c + z * this.s, y: this.y + y, z: this.z - x * this.s + z * this.c }; }
  P(x, z) { const w = this.W(x, z); return [w.x, w.z]; }
  yaw(a) { return a + this.ry; }
  /** ground height in local metres */
  g(x, z) { const w = this.W(x, z); return G.world.terrainAt(w.x, w.z) - this.y; }
  /** add a visual (local coords) */
  add(o, x, y, z, ry) { if (x != null) o.position.set(x, y, z); if (ry != null) o.rotation.y = ry; this.group.add(o); return o; }
  /** add world-space FX (they use world positions or follow the camera) */
  air(o) { (this.L?.group || G.scene).add(o); (this.airs ||= []).push(o); return o; }
  /** add an object carrying userData.colliders / anchors / fires; y null = on the ground */
  put(o, x = 0, z = 0, ry = 0, y = null, prefix = '') {
    const Y = y ?? this.g(x, z); this.add(o, x, Y, z, ry); const c = Math.cos(ry), s = Math.sin(ry), T = q => ({ ...q, x: x + q.x * c + q.z * s, y: Y + (q.y || 0), z: z - q.x * s + q.z * c }); o.userData.world = (o.userData.colliders || []).map(q => this.col({ ...T(q), ry: (q.ry || 0) + ry }));
    for (const [n, a] of Object.entries(o.userData.anchors || {})) { const f = v => ({ ...T(v), yaw: (v.yaw || 0) + ry }); for (const v of [].concat(a)) this.mark(prefix + n, f(v)); } return o;
  }
  /** collider in local coords (y local) */
  col(q) { const w = this.W(q.x, q.z, q.y || 0), o = { ...q, ...w, ry: (q.ry || 0) + this.ry }, c = q.type === 'cyl' ? G.world.addCyl(o) : G.world.addBox(o); this.cols.push(c); return c; }
  /** a place to hide behind. Registers for the AI: arena.cover = [{x,y,z,r,h}] world */
  hide(x, z, r, h, y) { const w = this.W(x, z, y ?? this.g(x, z)); this.cover.push({ ...w, r, h }); }
  mark(name, q) { const w = { ...q, ...this.W(q.x, q.z, q.y ?? this.g(q.x, q.z)), yaw: this.yaw(q.yaw || 0) }; (this.anchors[name] ||= []).push(w); return w; }
  /** named spot in world space {x,y,z,yaw} */
  at(name, i = 0) { const a = this.anchors[name]; if (!a) { console.warn('arena', this.name, 'has no anchor', name); return { ...this.W(0, 0), yaw: 0 }; } return a[i % a.length]; }
  tick(f) { this.ticks.push(f); return f; }
  onReset(f) { this.resets.push(f); }
  /** flame sources (local). kind of light pool: the n nearest to the player become real flickering lights */
  burn(list) { for (const p of list) { const w = this.W(p[0], p[2], p[1]); this.flames.push({ ...w, k: p[3] ?? 1, on: 1 }); } return this.flames.slice(-list.length); }
  lights(n = 3, { color = '#ff8a3a', power = 60, dist = 26, decay = 1.7, lift = 1.6 } = {}) { this.pool = Array.from({ length: n }, () => { const l = new THREE.PointLight(color, 0, dist, decay); (this.L?.group || G.scene).add(l); return l; }); this.poolO = { power, lift, list: [], t: 9 }; }
  /** crowd helper in local coords: positions [{x,z,yaw}] or fn; stored so reset() can rebuild them */
  crowd(id, make) { (this.makers ||= {})[id] = make; return this.crowds[id]; }
  populate() { for (const [k, f] of Object.entries(this.makers || {})) { const h = f(G.crowd); if (h) this.crowds[k] = h; } return this; }
  /** Call at the start of every stage that happens here: rebuilds crowd and fires (the runner wipes them), puts the scenery back and starts the clock. */
  enter(L = this.L) { this.reset(); this.populate(); if (L) { L.tick(dt => { this.update(dt); }); } return this; }
  reset() { this.seq = []; for (const f of this.resets) f(); this.t = 0; }
  /** run fn after s seconds of arena time */
  after(s, fn) { (this.seq ||= []).push([this.t + s, fn]); }
  update(dt) {
    this.t += dt; if (this.seq?.length) for (const e of [...this.seq]) if (this.t >= e[0]) { this.seq.splice(this.seq.indexOf(e), 1); e[1](); } for (const f of this.ticks) f(dt, this.t);
    if (this.pool) { const o = this.poolO, p = G.player?.pos || G.camera.position; if ((o.t += dt) > .4) { o.t = 0; const a = this.flames.filter(f => f.on > .02); for (const f of a) f.d = ((f.x - p.x) ** 2 + (f.z - p.z) ** 2 + (f.y - p.y) ** 2) / (f.k * f.k); a.sort((q, r) => q.d - r.d); o.list = a.slice(0, this.pool.length); } this.pool.forEach((l, i) => { const f = o.list[i]; if (!f) { l.intensity = 0; return; } const same = l.userData.f === f; if (!same) { l.userData.v = (l.userData.v ?? 1) - dt * 5; if (l.userData.v <= 0 || l.userData.f == null) { l.userData.f = f; l.userData.v = 0; } } else l.userData.v = Math.min(1, (l.userData.v ?? 0) + dt * 4); const q = l.userData.f; l.position.set(q.x, q.y + o.lift * Math.sqrt(q.k), q.z); const t = this.t + i * 7.1; l.intensity = o.power * q.k * q.on * Math.max(0, l.userData.v) * (.82 + .1 * Math.sin(t * 11) * Math.sin(t * 7.3) + .1 * Math.sin(t * 3.1)); }); }
  }
  dispose() { this.group.removeFromParent(); for (const o of this.airs || []) o.removeFromParent(); for (const l of this.pool || []) l.removeFromParent(); for (const c of this.cols) G.world.remove(c); this.cols.length = 0; for (const h of Object.values(this.crowds)) h?.remove?.(); }
}
/** normalised plan: origin and facing, and world<->local helpers for the height functions */
export function makePlan(o, d) { const p = { x: 0, y: 0, z: 0, ry: 0, blend: 30, ...d, ...o }, c = Math.cos(p.ry), s = Math.sin(p.ry); p.local = (x, z) => { const a = x - p.x, b = z - p.z; return [a * c - b * s, a * s + b * c]; };
  /** merge into a level's own height function: height:(x,z)=>plan.height(x,z,base(x,z)) */
  p.height = (x, z, h) => { const [a, b] = p.local(x, z), w = h == null ? 1 : p.weight(a, b); return w <= 0 ? h : lerp(h ?? 0, p.y + p.field(a, b), w); };
  p.splat = (x, z, h, sl, n, o2 = {}) => { const [a, b] = p.local(x, z), w = p.weight(a, b); if (w > .01) { const q = p.paint(a, b, h - p.y, sl, n); for (const k in q) o2[k] = w > .99 ? q[k] : lerp(o2[k] ?? 0, q[k], w); } return o2; };
  p.weight ||= (a, b) => { const e = Math.max(Math.abs(a) - p.hx, Math.abs(b) - p.hz); return 1 - smooth(0, p.blend, e); };
  p.terrain = { size: 2 * Math.max(p.hx, p.hz) + 2 * p.blend, height: (x, z) => p.height(x + 0, z + 0), splat: (x, z, h, sl, n) => p.splat(x, z, h, sl, n), ...(p.terrainOpts || {}) }; return p; }
export { clamp, lerp, smooth, rng };
