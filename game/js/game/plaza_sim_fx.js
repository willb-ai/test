// What the plaza simulation looks like: figures, dust, what is left on the ground. The simulation itself is plaza_sim_core.js and knows nothing of this file.
import * as THREE from 'three';
import { G, clamp, rng } from '../core/ctx.js';
import { U, toonUniforms, mat } from '../render/materials.js';
import { ST, ROLE, PLAZA } from './plaza_sim_core.js';
const PARK_Y = -9000;
/**
 * Which crowd.js kind (and options) each part of the procession wears. THE ONE PLACE TO SWAP FIGURES: when sculpted instanced LODs arrive as crowd kinds
 * (chars/hero/*), change the `kind` ids here or pass {kinds:{guard:{kind:'hero_inca_guard'}}} to createPlazaSim. Keys: sweeper singer dancer singer3 guard plate bearer lord rear rider.
 */
export const FIGURES = {
  sweeper: { kind: 'inca_sweeper' },                                                                   // chequered livery, white and red (Trujillo)
  singer: { kind: 'singer', livery: 'court_ochre', crown: .35, weapon: 'none' }, dancer: { kind: 'singer', livery: 'court', crown: .35, weapon: 'none' }, singer3: { kind: 'singer', livery: 'green', crown: .35, weapon: 'none' }, // "three squadrons in different dress"
  guard: { kind: 'inca_guard', weapon: 'none', shields: 0 },                                           // checkerboard tunics; no arms in sight (Xerez: slings and stones under the shirts)
  plate: { kind: 'inca_noble', livery: ['court_ochre', 'court', 'court_dark'], crown: 1, disc: 1, weapon: 'none' },     // plates and crowns of gold and silver
  bearer: { kind: 'litter_bearer' },  // eighty lords in rich blue (anonymous Relacion)
  lord: { kind: 'litter_bearer', livery: ['court_dark'] },
  rear: { kind: 'inca_servant', livery: ['white', 'bearer_worn', 'bone', 'court', 'white'], crown: .12, mantle: .35, weapon: 'none' },
  rider: { kind: 'horseman' },
};
const KEY = s => s.role === ROLE.SWEEPER ? 'sweeper' : s.role === ROLE.SINGER ? ['singer', 'dancer', 'singer3'][s.dress] : s.role === ROLE.GUARD ? 'guard' : s.role === ROLE.PLATE ? 'plate' : s.role === ROLE.BEARER ? 'bearer' : s.role === ROLE.LORD ? 'lord' : 'rear';
/**
 * createFigures(core, T, opts) -> {write(), flinch(), setVisible(b), alive(), dispose(), groups}
 * Backend: chars/crowd.js. Each squad is one crowd group (so LOD tiers, blob shadows, wardrobe and any future figure meshes come from the crowd system),
 * and this function writes the simulated state straight into the crowd's instance texture (layout documented at the top of chars/crowd_glsl.js).
 * To replace the figures wholesale, replace this function: it is the only code that knows how a person is drawn.
 */
export function createFigures(core, T, o = {}) {
  const cr = G.crowd, n = core.n, slot = new Int32Array(n), last = new Uint8Array(n).fill(255), groups = [], kinds = { ...FIGURES, ...(o.kinds || {}) }, base = T.y + (o.floor ?? .12), park = () => ({ x: T.x, z: T.z, y: PARK_Y, yaw: 0 });
  for (const s of core.squads) { const K = kinds[KEY(s)], liv = Array.isArray(K.livery) && s.role === ROLE.REAR ? K.livery[s.dress % K.livery.length] : K.livery; const h = cr.add({ ...K, ...(liv ? { livery: liv } : null), banners: s.banners || 0, count: s.count, positions: Array.from({ length: s.count }, park), ground: () => base, gaze: .6, seed: 400 + s.id * 7 }); for (let k = 0; k < s.count; k++) slot[s.from + k] = h.index + k; groups.push(h); }
  let riders = null, rcap = 0; const needRiders = m => { if (riders || !m) return; rcap = m; riders = cr.add({ ...kinds.rider, positions: Array.from({ length: m }, park), ground: () => base, seed: 977 }); groups.push(riders); };
  const c = Math.cos(T.ry), s_ = Math.sin(T.ry), terr = (wx, wz) => G.terrain ? Math.max(base - 2, G.terrain.heightAt(wx, wz)) : base;
  let wrote = false, vis = true; const prevHook = G.scene.onBeforeRender, hook = function (r, sc, cam, rt) { prevHook?.call(this, r, sc, cam, rt); if (wrote) { const t = cr.shared.uA.value; t.clearUpdateRanges?.(); t.needsUpdate = true; wrote = false; } }; G.scene.onBeforeRender = hook;
  const F = {
    groups, slot,
    /** push every changed agent to the GPU. Positions are extrapolated by the shader from the velocity, so this only has to run when the simulation stepped */
    write() {
      const A = cr.shared.uA.value.image.data, now = cr.shared.uT.value, { x, z, vx, vz, yaw, st, anim, dirty, rate, amp } = core, ph = core.phase_; let any = false;
      for (let i = 0; i < n; i++) {
        if (!dirty[i]) continue; dirty[i] = 0; any = true; const q = slot[i] * 20; if (st[i] === ST.PARK) { A[q + 1] = PARK_Y; A[q + 4] = A[q + 5] = A[q + 6] = 0; A[q + 7] = now; continue; }
        const lx = x[i], lz = z[i], wx = T.x + lx * c + lz * s_, wz = T.z - lx * s_ + lz * c; A[q] = wx; A[q + 1] = lx > PLAZA.X + 6 ? terr(wx, wz) : base; A[q + 2] = wz; A[q + 3] = yaw[i] + T.ry; A[q + 4] = vx[i] * c + vz[i] * s_; A[q + 5] = 0; A[q + 6] = -vx[i] * s_ + vz[i] * c; A[q + 7] = now;
        const a = anim[i]; if (a !== last[i]) { A[q + 8] = last[i] === 255 ? a : last[i]; A[q + 9] = a; A[q + 10] = last[i] === 255 ? now - 10 : now - (core.t - core.animT[i]); A[q + 11] = a === 17 ? .05 : .4; last[i] = a; }
        A[q + 12] = ph[i]; A[q + 13] = rate[i]; A[q + 15] = amp[i];
      }
      const rs = core.riders; if (rs) { needRiders(rs.length); const A2 = cr.shared.uA.value.image.data, r0 = riders.index; for (let k = 0; k < rs.length && k < rcap; k++) { const r = rs[k], q = (r0 + k) * 20, q2 = (r0 + rcap + k) * 20; if (!r.on) { if (A2[q + 1] !== PARK_Y) { A2[q + 1] = A2[q2 + 1] = PARK_Y; any = true; } continue; } const wx = T.x + r.x * c + r.z * s_, wz = T.z - r.x * s_ + r.z * c, gal = r.v > 4.5, an = r.v < .3 ? 30 : gal ? 32 : 31; A2[q] = wx; A2[q + 1] = r.x > PLAZA.X + 6 ? terr(wx, wz) : base; A2[q + 2] = wz; A2[q + 3] = r.yaw + T.ry; A2[q + 4] = r.vx * c + r.vz * s_; A2[q + 5] = 0; A2[q + 6] = -r.vx * s_ + r.vz * c; A2[q + 7] = now; if (A2[q + 9] !== an) { A2[q + 8] = A2[q + 9]; A2[q + 9] = an; A2[q + 10] = now; A2[q + 11] = .3; } A2[q + 12] = r.ph; A2[q + 13] = r.rate; A2[q + 15] = clamp(r.v / 9); for (let j = 0; j < 8; j++) A2[q2 + j] = A2[q + j]; A2[q2 + 1] += .5; A2[q2 + 8] = A2[q2 + 9] = 14; A2[q2 + 12] = r.ph; A2[q2 + 13] = r.rate; A2[q2 + 15] = clamp(r.v / 9); any = true; } }
      if (any) { wrote = true; groups[0]?.setVisible(vis); }
    },
    /** everyone ducks as the sound reaches them: a wave at the speed of sound */
    flinch(fx, fz, speed = 340, hold = .55) { const A = cr.shared.uA.value.image.data, now = cr.shared.uT.value; for (let i = 0; i < n; i++) { if (core.st[i] !== ST.STAND) continue; const q = slot[i] * 20, d = Math.hypot(core.x[i] - fx, core.z[i] - fz); A[q + 18] = now + d / speed + ((i * .618) % 1) * .12; A[q + 19] = hold; } wrote = true; },
    setVisible(b) { vis = b; for (const g of groups) g.setVisible(b); },
    /** false once the level has wiped the crowd under us */
    alive() { return cr.groups.includes(groups[0]); },
    dispose() { if (G.scene.onBeforeRender === hook) G.scene.onBeforeRender = prevHook; for (const g of groups) g.remove(); },
  };
  return F;
}
// ---------------------------------------------------------------- dust: big soft volumes raised where many feet move fast, lit from the sun side, brightest looking into the sun
const DUST_V = `attribute vec4 aP, aV, aS; uniform float uNow, uGain; uniform vec2 uWind; varying vec2 vU; varying float vA, vSeed; varying vec3 vW;
void main(){ float age = uNow - aP.w, k = age / aS.y; if (k <= 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 c = aP.xyz + aV.xyz * (1. - exp(-age * .45)) * 2.2 + vec3(uWind.x, 0., uWind.y) * age * .3; float sz = aV.w * (1. + aS.w * sqrt(k)); c.y += sz * .38;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w = c + (r * position.x + u * position.y) * sz;
  vW = w; vU = position.xy; vSeed = aS.x; vA = aS.z * uGain * smoothstep(0., .14, k) * (1. - smoothstep(.4, 1., k)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const DUST_F = `uniform sampler2D uNoise; uniform vec3 uSunDir, uSunColor, uSkyHorizon, uSkyZenith, uSoil; uniform float uFloor; varying vec2 vU; varying float vA, vSeed; varying vec3 vW;
void main(){ float d = length(vU); if (d > 1.) discard; vec2 q = vU * .5 + .5; float n = texture2D(uNoise, q * .33 + vSeed * vec2(.37, .61)).r, n2 = texture2D(uNoise, q * .8 + vSeed).g;
  float a = smoothstep(1., .1, d + (n - .5) * .8) * (.5 + .7 * n2) * vA; a *= smoothstep(uFloor - .2, uFloor + 1.4, vW.y) * smoothstep(1.2, 5., distance(vW, cameraPosition)); if (a < .003) discard;
  vec3 V = normalize(vW - cameraPosition); float fw = pow(max(dot(V, uSunDir), 0.), 5.), top = smoothstep(-.7, .8, vU.y + (n - .5) * .6);
  vec3 L = uSunColor * (.10 + .26 * top + .9 * fw) + mix(uSkyHorizon, uSkyZenith, .3) * .30; gl_FragColor = vec4(uSoil * L * a, a); }`;
export function createDust(core, T, o = {}) {
  const M = o.count ?? [220, 480, 800][clamp(G.quality | 0, 0, 2)], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(M * 4).fill(-1e6), 4), aV = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(M * 4).fill(1), 4); for (const a of [aP, aV, aS]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aV', aV); g.setAttribute('aS', aS); g.instanceCount = M;
  const gainU = { value: 1 }, now = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: DUST_V, fragmentShader: DUST_F, uniforms: toonUniforms({ uNow: now, uGain: gainU, uSoil: { value: new THREE.Color(o.soil || '#d8b78c') }, uFloor: { value: T.y + .12 } }), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
  m.frustumCulled = false; m.renderOrder = 8; m.name = 'plaza:dust'; G.scene.add(m);
  const R = rng(o.seed ?? 77), D = core.dens, c = Math.cos(T.ry), s = Math.sin(T.ry); let head = 0, t = 0, dirty = false;
  const puff = (lx, lz, y, vx, vy, vz, size, life, alpha, grow = 2.2) => { const k = head++ % M, q = k * 4; aP.array[q] = T.x + lx * c + lz * s; aP.array[q + 1] = T.y + y; aP.array[q + 2] = T.z - lx * s + lz * c; aP.array[q + 3] = t; aV.array[q] = vx * c + vz * s; aV.array[q + 1] = vy; aV.array[q + 2] = -vx * s + vz * c; aV.array[q + 3] = size; aS.array[q] = R() * 9; aS.array[q + 1] = life; aS.array[q + 2] = alpha; aS.array[q + 3] = grow; dirty = true; };
  return {
    mesh: m, puff, /** how thick it looks, for a picture */ set gain(v) { gainU.value = v; },
    /** sample the density grid: where people are many and fast, the ground comes up */
    update(dt, gain = 1) {
      t += dt; now.value = t; const tries = Math.ceil(M * dt * .55); for (let k = 0; k < tries; k++) { const ci = 2 + (R() * (D.W - 4) | 0), cj = 2 + (R() * (D.H - 4) | 0), cc = ci + cj * D.W, e = D.V[cc] * gain; if (e < 6 || R() > e * .012) continue; const nn = D.N[cc] || 1, dens = clamp(nn / 40), lx = D.x0 + (ci + R()) * 4, lz = D.z0 + (cj + R()) * 4; puff(lx, lz, .1, D.Vx[cc] / nn * .35, .35 + R() * .7, D.Vz[cc] / nn * .35, 2.6 + 3.4 * dens + R() * 1.5, 5 + R() * 5, .2 + .3 * clamp(e / 160)); }
      if (core.riders) for (const r of core.riders) if (r.on && r.v > 4 && R() < dt * 2.2) puff(r.x - Math.sin(r.yaw) * 1.5, r.z - Math.cos(r.yaw) * 1.5, .1, r.vx * .2, .5, r.vz * .2, 1.8 + R(), 3.5, .3);
      if (dirty) { aP.needsUpdate = aV.needsUpdate = aS.needsUpdate = true; dirty = false; }
    },
    /** the wall going over */
    burst(lx, lz, dx, dz, k = 26) { for (let i = 0; i < k; i++) puff(lx + (R() - .5) * 14, lz + (R() - .5) * 14, .3, dx * (2 + R() * 5), .6 + R() * 1.6, dz * (2 + R() * 5), 4 + R() * 5, 8 + R() * 6, .55, 2.8); },
    dispose() { G.scene.remove(m); g.dispose(); m.material.dispose(); },
  };
}
// ---------------------------------------------------------------- what is left: cloaks, sandals, feathers, fallen standards (one instanced mesh), and the ground worn by the stampede
const CLOTH = ['#5a1620', '#6b5436', '#9c9078', '#4a1018', '#7a5a22', '#7d6d52', '#a39a84', '#8a7c66'], PLUME = ['#7c1a20', '#b08a34', '#1f5a44', '#24406c', '#a9a08a', '#221d20'];
const merge = parts => { const p = [], n = [], ix = []; for (const g of parts) { const o = p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); } const I = g.index; if (I) for (let i = 0; i < I.count; i++) ix.push(I.getX(i) + o); else for (let i = 0; i < P.count; i++) ix.push(i + o); g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap((v, i) => i % 3 === 1 ? [] : [v]), 2)); g.setIndex(ix); return g; };
const shape = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
/** what people leave behind, at its real size, lying on y = 0 */
export const LEFT = {
  // a mantle let go at a run: it has come down on itself, one corner flung out
  cloak: f => shape(new THREE.PlaneGeometry(1.25, .95, f ? 13 : 8, f ? 10 : 6).rotateX(-Math.PI / 2), (x, y, z) => { const e = Math.max(Math.abs(x) / .625, Math.abs(z) / .475), c = x * .8 + z * .6, d = -x * .6 + z * .8, r = Math.abs(Math.sin(c * 8.5 + Math.sin(d * 5.) * 1.3)), q = Math.exp(-((x + .12) ** 2 + (z - .05) ** 2) * 7.); return [x * (1 - .24 * Math.sin(z * 5 + 1.)) - .05 * Math.sin(z * 9.), .012 + (.085 * r * r * (.35 + q) + .15 * q * (1 + .5 * Math.sin(d * 12.))) * (1 - e ** 3), z * (1 - .22 * Math.cos(x * 4.)) + .07 * Math.sin(x * 6.)]; }),
  // crumpled small: a tunic's worth, or a headcloth
  rag: f => shape(new THREE.PlaneGeometry(.62, .5, f ? 9 : 6, f ? 7 : 4).rotateX(-Math.PI / 2), (x, y, z) => { const e = Math.max(Math.abs(x) / .31, Math.abs(z) / .25), a = Math.atan2(z, x), l = Math.hypot(x, z); return [x * (1 + .2 * Math.sin(a * 3.)), .01 + (.09 * Math.exp(-l * l * 18.) + .05 * Math.abs(Math.sin(a * 2.5 + l * 16.))) * (1 - e ** 4), z * (1 + .22 * Math.cos(a * 2.))]; }),
  // a sole of hide, a heel loop, two straps of twisted wool
  sandal: f => merge([shape(new THREE.BoxGeometry(.088, .014, .265, f ? 4 : 2, 1, f ? 8 : 4), (x, y, z) => { const k = z / .1325; return [x * Math.sqrt(Math.max(.08, 1 - k * k * k * k)) * (1 - .16 * Math.cos(k * 2.2 - .6)) + .006 * k, y + .008 + .010 * k * k, z]; }), new THREE.TorusGeometry(.042, .005, 3, f ? 9 : 5, Math.PI).translate(0, .012, .045).rotateY(.25), new THREE.TorusGeometry(.040, .0045, 3, f ? 9 : 5, Math.PI).translate(0, .012, -.02).rotateY(-.3), new THREE.TorusGeometry(.036, .005, 3, f ? 8 : 4, Math.PI).rotateX(-1.1).translate(0, .014, -.085)]),
  feather: f => shape(new THREE.PlaneGeometry(.055, .36, 2, f ? 9 : 4).rotateX(-Math.PI / 2), (x, y, z) => { const k = z / .36 + .5; return [x * (.25 + 1.5 * k - 1.55 * k ** 4) + .035 * k * k, .006 + Math.abs(x) * .22 + .05 * k * k, z]; }),
  // a square standard, its pole under it
  standard: () => merge([new THREE.CylinderGeometry(.016, .018, 2.7, 6).rotateX(Math.PI / 2).translate(0, .02, 0), shape(new THREE.PlaneGeometry(.72, .76, 7, 7).rotateX(-Math.PI / 2), (x, y, z) => [x + .38, .02 + .05 * Math.abs(Math.sin(x * 9. + z * 5.)) * (.3 + x + .36), z * (1 - .14 * (x + .36)) - .85])]),
  // beaten discs and ear spools
  disc: () => merge([shape(new THREE.CircleGeometry(.082, 18).rotateX(-Math.PI / 2), (x, y, z) => { const l = Math.hypot(x, z) / .082; return [x, .012 + .016 * (1 - l * l) + .012 * x / .08, z]; }), new THREE.TorusGeometry(.081, .0035, 4, 20).rotateX(Math.PI / 2).translate(0, .012, 0)]),
};
const FOR = { 0: 'cloak', 1: 'sandal', 2: 'feather', 3: 'standard', 4: 'disc', 5: 'rag' };
/** a field of things on the ground. put(kind, x, y, z, yaw, colour, scale) */
export function createLitterfall(caps, o = {}) {
  const O = new THREE.Object3D(), col = new THREE.Color(), g = new THREE.Group(), M = {}; g.name = 'plaza:debris'; G.scene.add(g); const cloth = mat({ color: '#ffffff', surf: 'cloth', rough: .94, double: true }), hide = mat({ color: '#ffffff', surf: 'cloth', rough: .8 }), gold = mat({ color: '#ffffff', metal: 'gold', rough: .42 });
  for (const k in caps) { const m = M[k] = new THREE.InstancedMesh(LEFT[k](o.fine), k === 'disc' ? gold : k === 'sandal' ? hide : cloth, caps[k]); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!o.shadows && k !== 'feather' && k !== 'disc'; g.add(m); }
  return { mesh: g, M, get count() { let n = 0; for (const k in M) n += M[k].count; return n; }, full: k => !M[k] || M[k].count >= caps[k],
    put(k, x, y, z, yaw, c, s = 1, tilt = 0) { const m = M[k]; if (!m || m.count >= caps[k]) return; O.position.set(x, y, z); O.rotation.set(tilt, yaw, 0, 'YXZ'); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(m.count, O.matrix); m.setColorAt(m.count, col.set(c)); m.count++; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; },
    clear() { for (const k in M) M[k].count = 0; }, dispose() { G.scene.remove(g); for (const k in M) { M[k].geometry.dispose(); M[k].dispose(); } } };
}
export function createDebris(core, T, o = {}) {
  const k = [.45, 1, 1.8][clamp(G.quality | 0, 0, 2)], L = createLitterfall({ cloak: 340 * k | 0, rag: 200 * k | 0, sandal: 420 * k | 0, feather: 300 * k | 0, standard: 40, disc: 60 }, o), c = Math.cos(T.ry), s = Math.sin(T.ry), base = T.y + (o.floor ?? .12) + .015; let taken = 0;
  return { mesh: L.mesh, get count() { return L.count; }, reset() { taken = 0; L.clear(); },
    update() { const d = core.drops; for (; taken < d.length; taken++) { const e = d[taken], h = e.h, h2 = (h * 7.13) % 1, h3 = (h * 31.7) % 1, x = T.x + e.x * c + e.z * s + (h - .5) * .8, z = T.z - e.x * s + e.z * c + (h2 - .5) * .8; let k = FOR[e.kind]; if (k === 'cloak' && h2 < .35) k = 'rag'; if (k === 'sandal' && e.role === ROLE.PLATE && h2 < .5) k = 'disc';
        L.put(k, x, base, z, h * 6.283, k === 'sandal' ? '#4a3220' : k === 'feather' ? PLUME[(h * 991 | 0) % PLUME.length] : k === 'disc' ? (h2 < .3 ? '#b9b6ae' : '#c8913a') : k === 'standard' ? (h2 < .5 ? '#6a1620' : '#8c6a2a') : e.role === ROLE.BEARER ? '#1f2f4f' : e.role === ROLE.GUARD ? (h2 < .7 ? '#8f8672' : '#1b181c') : CLOTH[(h * 977 | 0) % CLOTH.length], (k === 'feather' ? .7 : .85) + h3 * .4); if (k === 'sandal' && h3 < .25) L.put('sandal', x + .2 * h, base, z + .24, h * 6.283 + 1.7 * h2, '#4a3220', 1); } },
    dispose: L.dispose };
}
export function createWear(core, T, o = {}) {
  const S = 256, W = 240, H = 228, acc = new Float32Array(S * S), data = new Uint8Array(S * S), tex = new THREE.DataTexture(data, S, S, THREE.RedFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const g = new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uMap: { value: tex }, uNoise: U.noise }, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
    fragmentShader: 'uniform sampler2D uMap, uNoise; varying vec2 vU; varying vec3 vW; void main(){ float w = texture2D(uMap, vU).r, n = texture2D(uNoise, vW.xz * .21).r, n2 = texture2D(uNoise, vW.xz * 1.7).g; float a = clamp(w * 1.5 * (.35 + n) * (.6 + .6 * n2), 0., .62); gl_FragColor = vec4(mix(vec3(1.), vec3(.50, .43, .37), a), 1.); }',
    transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.position.set(T.x, T.y + (o.floor ?? .12) + .075, T.z); m.rotation.y = T.ry; m.renderOrder = 2; m.name = 'plaza:wear'; G.scene.add(m); let tick = 0;
  return { mesh: m, update() { tick++; const { x, z, vx, vz, st, n } = core; for (let i = tick & 3; i < n; i += 4) { const s = st[i]; if (s !== ST.PANIC && s !== ST.ENTER && s !== ST.HOLD) continue; const u = (x[i] + W / 2) / W * S | 0, v = (H / 2 - z[i]) / H * S | 0; if (u < 0 || v < 0 || u >= S || v >= S) continue; const sp = Math.abs(vx[i]) + Math.abs(vz[i]); acc[u + v * S] += s === ST.ENTER ? .0012 : .004 + sp * .0035; } if (tick % 20 === 0) { for (let k = 0; k < S * S; k++) data[k] = acc[k] > 1 ? 255 : acc[k] * 255; tex.needsUpdate = true; } },
    dispose() { G.scene.remove(m); g.dispose(); tex.dispose(); } };
}
