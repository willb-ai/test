// Massed people: up to ~30,000 instanced figures posed entirely on the GPU, with four levels of detail, drill, waves of bowing, lanes, flight and processions;
// plus white tents by the thousand and fields of fire. See docs/ENGINE.md (chars/crowd.js) and the JSDoc on add() for the full option list.
import * as THREE from 'three';
import { G, clamp, rng } from '../core/ctx.js';
import { U, patchToon, toonUniforms, GLSL } from '../render/materials.js';
import { OPT, WARDROBE, personGeo, personFar, personTiny, horseGeo, tentGeo, shadowQuad, spriteQuad } from './crowd_geo.js';
import { WIDTH, ANIM, DATA_GLSL, vertexPars, injectVertex, FRAG_PARS, COLOR, LIGHT, VARY } from './crowd_glsl.js';
import { createFires, torchMaterial } from './crowd_fires.js';
import { KINDS, dress } from './crowd_dress.js';
import { createNear } from './hero/near.js';
export { ANIM, KINDS }; export { demo } from './crowd_demo.js';
const PI2 = Math.PI * 2, wrap = a => { a = (a + Math.PI) % PI2; return a < 0 ? a + Math.PI : a - Math.PI; }, NEVER = 1e9;
const SP = { person: 0, horse: 1, tent: 2 };
/** which figure variant an instance uses, from its option masks */
const variant = (cls, m1, m2) => { const h = o => o < 23 ? (m1 >> o) & 1 : (m2 >> (o - 23)) & 1; return Math.max(0, WARDROBE.findIndex(w => w.cls === cls && w.test(h))); };
// detail distances (metres at a 50 degree lens) and instance caps per quality level
// the shared material may or may not offer the physically based helpers; fill in what is missing so the crowd compiles on both
const PBR = /toonGGX/.test(GLSL.all), SHIM = `
float tRough = .9, tSkinW = 0., tSheenW = 0., tDetK = 1.; const float uSheen = .6;
float toonF5(float x){ x = clamp(1. - x, 0., 1.); float q = x * x; return q * q * x; }
vec3 toonSky(vec3 d, float r){ return mix(uSkyGround, mix(uSkyHorizon, uSkyZenith, smoothstep(0., .8, d.y)), smoothstep(-.12 - r * .3, .12 + r * .3, d.y)) * .8; }
float toonGGX(vec3 N, vec3 V, vec3 L, float a){ vec3 H = normalize(L + V + 1e-5); float nh = max(dot(N, H), 0.), q = nh * nh * (a * a - 1.) + 1.; return max(dot(N, L), 0.) * a * a / (3.1416 * q * q) * .25; }
`, SHIM_LIGHT = 'vec3 tRw = (vec4(reflect(-tV, tN), 0.) * viewMatrix).xyz; float tHo = 1.;\n';
const TIER = [{ near: 8, mid: 24, far: 75, cap: [30, 180, 700] }, { near: 12, mid: 38, far: 115, cap: [26, 170, 900] }, { near: 20, mid: 70, far: 220, cap: [130, 800, 3000] }];
export function createCrowd() {
  let cap = 0, A, B, tA, tB, spec, px2, tx, tz, tyaw, spd, arc, lat, wait, md, hx, hz, hyaw, host; // per-slot state
  let T = 0, frame = 0, groups = [], fires = [], lanes = [], used = [], allA = true, allB = true, gaze = null, camKey = '', dirtyCull = true; const rowsA = new Set(), rowsB = new Set();
  const root = new THREE.Group(); root.name = 'crowd'; root.matrixAutoUpdate = false; G.scene.add(root);
  const shared = { uA: { value: null }, uB: { value: null }, uT: { value: 0 }, uPx: { value: .002 }, uRep: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uGaze: { value: new THREE.Vector4(0, 0, 30, 0) }, uFireK: { value: 0 }, uTentLit: { value: 0 } };
  // ---------------------------------------------------------------- storage
  function reserve(n) {
    if (n <= cap) return; let c = Math.max(2048, cap); while (c < n) c *= 2; const rows = Math.ceil(c / WIDTH); c = rows * WIDTH; const grow = (K, old, len) => { const a = new K(len); if (old) a.set(old); return a; };
    A = grow(Float32Array, A, c * 20); B = grow(Float32Array, B, c * 20); spec = grow(Uint8Array, spec, c); px2 = grow(Float32Array, px2, c); md = grow(Uint8Array, md, c); host = grow(Int32Array, host, c); for (const k of ['tx', 'tz', 'tyaw', 'spd', 'arc', 'lat', 'wait', 'hx', 'hz', 'hyaw']) { const a = grow(Float32Array, ({ tx, tz, tyaw, spd, arc, lat, wait, hx, hz, hyaw })[k], c); k === 'tx' ? tx = a : k === 'tz' ? tz = a : k === 'tyaw' ? tyaw = a : k === 'spd' ? spd = a : k === 'arc' ? arc = a : k === 'lat' ? lat = a : k === 'wait' ? wait = a : k === 'hx' ? hx = a : k === 'hz' ? hz = a : hyaw = a; }
    tA?.dispose(); tB?.dispose(); const mk = d => { const t = new THREE.DataTexture(d, WIDTH * 5, rows, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }; tA = mk(A); tB = mk(B); shared.uA.value = tA; shared.uB.value = tB; cap = c; allA = allB = true; for (const t of tiers) t.grow(c);
  }
  const rowA = i => rowsA.add(i / WIDTH | 0), rowB = i => rowsB.add(i / WIDTH | 0);
  function alloc(n) { let at = 0; used.sort((a, b) => a[0] - b[0]); for (const u of used) { if (u[0] - at >= n) break; at = Math.max(at, u[0] + u[1]); } reserve(at + n); const u = [at, n]; used.push(u); return u; }
  function upload() {
    const go = (t, rows, all) => { if (!all && !rows.size) return; t.clearUpdateRanges(); if (!all && rows.size < t.image.height * .7) for (const r of rows) t.addUpdateRange(r * WIDTH * 20, WIDTH * 20); t.needsUpdate = true; rows.clear(); }; if (!tA) return; go(tA, rowsA, allA); go(tB, rowsB, allB); allA = allB = false;
  }
  // ---------------------------------------------------------------- meshes, one per (species, class, tier)
  const tiers = [];
  function toon(sp, tiny) {
    const m = new THREE.MeshLambertMaterial({ color: '#fff' }); m.onBeforeCompile = s => { injectVertex(s, '', false); Object.assign(s.uniforms, shared); }; m.customProgramCacheKey = () => 'crowd3' + sp + tiny;
    return patchToon(m, { surf: 'cloth', skin: true, moves: true, rim: tiny ? .25 : .4, sheen: .6, vertexPars: vertexPars(sp, tiny, true), fragPars: PBR ? FRAG_PARS : SHIM + FRAG_PARS, colorCode: COLOR, lightCode: PBR ? LIGHT : SHIM_LIGHT + LIGHT, key: 'crowd4' + sp + tiny });
  }
  function depth(sp) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { injectVertex(s, vertexPars(sp, false, false), true); Object.assign(s.uniforms, shared, { uWind: U.wind }); }; m.customProgramCacheKey = () => 'crowdD3' + sp; return m; }
  const mats = {}, lazyMat = (k, f) => mats[k] || (mats[k] = f());
  function tier(name, geo, sp, tiny, cast, shade) { // shade: a lighter geometry that casts the shadow for this tier (nobody counts the folds in a shadow)
    const t = { name, n: 0, nc: 0, mesh: null, attr: null, cast, grow(c) { const a = new THREE.InstancedBufferAttribute(new Float32Array(c), 1); a.setUsage(THREE.DynamicDrawUsage); if (t.attr) a.array.set(t.attr.array.subarray(0, Math.min(t.attr.array.length, c))); t.attr = a; for (const m of [t.mesh, t.sh]) if (m) { m.geometry.dispose(); m.geometry.setAttribute('aId', a); } },
      make() { const g = geo(); g.setAttribute('aId', t.attr); const m = new THREE.Mesh(g, lazyMat(sp + tiny, () => sp === 'shadow' ? blobMat() : sp === 'torch' ? torchMaterial(shared) : toon(sp, tiny))); m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'crowd:' + name; if (sp === 'shadow') m.renderOrder = 1; else if (sp === 'torch') m.renderOrder = 7; else { m.receiveShadow = true; m.castShadow = cast; } if (cast && shade) { m.castShadow = false; const s = shade(), h = t.sh = new THREE.Mesh(s, lazyMat('shade', () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); s.setAttribute('aId', t.attr); h.frustumCulled = false; h.matrixAutoUpdate = false; h.name = 'crowd:' + name + ':shade'; h.castShadow = true; h.customDepthMaterial = lazyMat('d' + sp, () => depth(sp)); s.instanceCount = 0; h.onBeforeShadow = (r, o, c, sc) => { s.instanceCount = sc.right > 205 ? 0 : t.nc; }; h.onAfterShadow = () => { s.instanceCount = 0; }; root.add(h); } else if (cast) { m.customDepthMaterial = lazyMat('d' + sp, () => depth(sp)); m.onBeforeShadow = (r, o, c, sc) => { g.instanceCount = sc.right > 205 ? 0 : t.nc; }; m.onAfterShadow = () => { g.instanceCount = t.n; }; } t.mesh = m; root.add(m); return m; },
      flush() { if (!t.n && !t.mesh) return; const m = t.mesh || t.make(); m.visible = t.n > 0; if (t.sh) t.sh.visible = t.nc > 0; m.geometry.instanceCount = t.n; if (t.n) { t.attr.clearUpdateRanges(); t.attr.addUpdateRange(0, t.n); t.attr.needsUpdate = true; } } }; tiers.push(t); return t;
  }
  function blobMat() { // long flat shadows for everyone beyond the shadow map: what makes ranks read from a hilltop
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor ?? THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: toonUniforms(shared),
      vertexShader: `attribute float aId; uniform vec3 uSunDir; uniform vec2 uWind; varying vec2 vP; varying vec3 vW; varying float vK, vR;\n${DATA_GLSL}
void main(){ int id = int(aId + .5); vec4 A0 = tA(id, 0), A1 = tA(id, 1), A4 = tA(id, 4), A2 = tA(id, 2), B3 = tB(id, 3); vec3 r = A0.xyz + A1.xyz * (uT - A1.w); r.xz = makeRoom(r.xz); float h = B3.y * 1.72; int an = int(A2.y + .5); if (an == 5) h *= .74; else if (an == 11 || an == 6) h *= .5;
vec2 d = -uSunDir.xz; float l = length(d), e = max(uSunDir.y, .02); d = l > 1e-3 ? d / l : vec2(0., 1.); float g = dot(A4.xy, d), L = clamp(h * l / max(.05, e + g * l), .30, 11.); float w = .25 * B3.y * B3.z; vec2 s = vec2(-d.y, d.x), q = s * position.x * w * 1.25 + d * (mix(-.24 * B3.z, L, position.z)); vP = vec2(position.x, position.z); vR = L / w; vW = vec3(r.x + q.x, r.y + .07 + dot(q, A4.xy), r.z + q.y); vK = smoothstep(.0, .10, uSunDir.y) ; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: GLSL.all + `varying vec2 vP; varying vec3 vW; varying float vK, vR; void main(){ float y = vP.y, hw = y < .58 ? .80 : y < .80 ? .92 : .42; float a = (1. - smoothstep(hw - .25, hw + .1, abs(vP.x))) * smoothstep(0., .06, y) * (1. - smoothstep(.90, 1., y)); float lum = clamp(dot(uSunColor, vec3(.33)) * 1.2, 0., 1.); vec3 c = vec3(.66, .60, .46) * a * vK * lum * (1. - .25 * y); float L = length(vW - cameraPosition), x = max(0., L - uFogNear) / max(1., uFogFar - uFogNear); c *= exp(-x * 1.7); gl_FragColor = vec4(c, 1.); }` });
  }
  const near = WARDROBE.map((w, i) => tier(w.cls + i + ':near', () => personGeo(w.cls, 0, w.opts), 'person', false, true, () => personFar(w.opts, w.cls))), midOut = [OPT.FRINGE, OPT.SPOOLS, OPT.SLING], mid = WARDROBE.map((w, i) => tier(w.cls + i + ':mid', () => personGeo(w.cls, 1, w.opts.filter(o => !midOut.includes(o))), 'person', false, true, () => personFar(w.opts, w.cls))), far = WARDROBE.map((w, i) => tier(w.cls + i + ':far', () => personFar(w.opts, w.cls), 'person', false, false)), tiny = tier('tiny', personTiny, 'person', true, false);
  const hNear = tier('horse:near', () => horseGeo(0), 'horse', false, true), hMid = tier('horse:mid', () => horseGeo(1), 'horse', false, true), tNear = tier('tent:near', () => tentGeo(0), 'tent', false, true), tFar = tier('tent:far', () => tentGeo(1), 'tent', false, true), blob = tier('shadow', shadowQuad, 'shadow', false, false), torch = tier('torch', spriteQuad, 'torch', false, false);
  // ---------------------------------------------------------------- visibility + level of detail, run from scene.onBeforeRender so it always matches the final camera
  const pv = new THREE.Matrix4(), hist = new Uint32Array(256), cp = new THREE.Vector3(); let late = new Int32Array(4096), vis = new Int32Array(4096), vd = new Float32Array(4096);
  const crowdNear = createNear(root); // the closest soldiers are the scanned ones
  function cull(cam) {
    const q = clamp(G.quality | 0, 0, 2), R = TIER[q], key = cam.matrixWorld.elements.map(v => v.toFixed(3)).join() + cam.fov + q; if (key === camKey && !dirtyCull) return; camKey = key; dirtyCull = false;
    pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = pv.elements; cp.setFromMatrixPosition(cam.matrixWorld); const pl = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { let a = e[3] + s * e[i], b = e[7] + s * e[4 + i], c = e[11] + s * e[8 + i], d = e[15] + s * e[12 + i], l = Math.hypot(a, b, c) || 1; pl.push(a / l, b / l, c / l, d / l); }
    const zoom = Math.tan(cam.fov * Math.PI / 360) / .4663, buf = G.renderer.domElement.height || 540; shared.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / buf; for (const t of tiers) t.n = 0; let m = 0; hist.fill(0);
    const sun = G.sky?.sun, sh = sun?.shadow?.camera?.right || 26, sx = sun?.target.position.x || 0, sz = sun?.target.position.z || 0, sh2 = (sh * .8) ** 2, day = U.sunDir.value.y > .01 && U.night.value < .9;
    for (const g of groups) { if (!g.visible) continue; if (vis.length < m + g.n * 2) { const n = (m + g.n * 2) * 2; const a = new Int32Array(n), b = new Float32Array(n); a.set(vis); b.set(vd); vis = a; vd = b; }
      const end = g.at + g.slots; for (let i = g.at; i < end; i++) { const k = i - g.at; if ((g.riders ? k % g.cap : k) >= g.n || md[i] === 9) continue; const o = i * 20, el = T - A[o + 7], x = A[o] + A[o + 4] * el, y = A[o + 1] + 1 + A[o + 5] * el, z = A[o + 2] + A[o + 6] * el, dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = (spec[i] >> 4 ? 3.2 : 1.3) + (d < 24 ? 7 : 0);
        if (pl[0] * x + pl[1] * y + pl[2] * z + pl[3] < -r || pl[4] * x + pl[5] * y + pl[6] * z + pl[7] < -r || pl[8] * x + pl[9] * y + pl[10] * z + pl[11] < -r || pl[12] * x + pl[13] * y + pl[14] * z + pl[15] < -r) continue;
        const f = d * zoom; vis[m] = i; vd[m++] = f; if (!(spec[i] >> 4)) hist[Math.min(255, f | 0)]++; } }
    // tighten the tier distances when a scene is so dense that the caps would overflow
    const lim = [R.near, R.mid, R.far]; { let acc = 0, t = 0, base = 0; for (let b = 0; b < 256 && t < 3; b++) { while (t < 3 && b >= lim[t]) { t++; base = acc; } if (t > 2) break; acc += hist[b]; if (acc - base > R.cap[t]) { lim[t] = b; t++; base = acc - hist[b]; } } lim[1] = Math.max(lim[1], lim[0]); lim[2] = Math.max(lim[2], lim[1]); }
    const hand = []; let nl = 0; if (late.length < m) late = new Int32Array(m * 2); const put = (t, i) => { t.attr.array[t.n++] = i; };
    for (let k = 0; k < m; k++) {
      const i = vis[k], f = vd[k], s = spec[i] >> 4, c = spec[i] & 15, o = i * 20, inSh = (A[o] - sx) ** 2 + (A[o + 2] - sz) ** 2 <= sh2; if (s === 1) put(f < lim[0] * 1.3 ? hNear : hMid, i); else if (s === 2) put(f < lim[1] * .8 ? tNear : tFar, i); else if (f < lim[0]) { const w = WARDROBE[c].cls; if (q && (w === 'soldier' || w === 'spaniard')) hand.push({ i, f }); else put(near[c], i); } else if (f < lim[1]) { if (inSh) put(mid[c], i); else { late[nl++] = i; } } else if (f < lim[2]) put(far[c], i); else put(tiny, i);
      if (day && f < 1100 && (!inSh || (!s && f >= lim[1]))) put(blob, i); if (!s && (B[o + 8] >> OPT.TORCH) & 1) put(torch, i);
    }
    if (hand.length || crowdNear.count) { const got = crowdNear.take(hand, A, B, T, i => WARDROBE[spec[i] & 15].cls, shared.uRep.value); for (const { i } of hand) if (!got.has(i)) put(near[spec[i] & 15], i); }
    for (const t of tiers) t.nc = t.n; for (let k = 0; k < nl; k++) put(mid[spec[late[k]] & 15], late[k]); for (const t of tiers) t.flush();
  }
  const prevHook = G.scene.onBeforeRender; G.scene.onBeforeRender = function (r, s, cam, rt) { prevHook?.call(this, r, s, cam, rt); if (cam !== G.camera && !cam.isPerspectiveCamera) return; if (!groups.length && !tiers.some(t => t.n)) return; upload(); cull(cam); };
  // ---------------------------------------------------------------- ground
  const surf = (x, z, g) => g?.ground ? g.ground(x, z) : G.terrain ? G.terrain.heightAt(x, z) : 0, exact = (x, z, g) => g?.ground ? g.ground(x, z) : G.world ? G.world.groundY(x, z, g?.y ?? Infinity, .6) : 0;
  // ---------------------------------------------------------------- firelight on people: nearest flame, looked up on a grid
  let fgrid = null; function fireGrid() { fgrid = new Map(); for (const f of fires) for (const p of f.lights) { const k = (Math.floor(p.x / 9) * 73856093) ^ (Math.floor(p.z / 9) * 19349663); let a = fgrid.get(k); if (!a) fgrid.set(k, a = []); a.push(p); } }
  function lightSlot(i) { const o = i * 20; if (spec[i] >> 4 === 2) return; const x = A[o], z = A[o + 2]; let bd = 81, bx = 0, bz = 0; if (fgrid?.size) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = fgrid.get(((Math.floor(x / 9) + a) * 73856093) ^ ((Math.floor(z / 9) + b) * 19349663)); if (l) for (const p of l) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bx = p.x - x; bz = p.z - z; } } }
    const d = Math.sqrt(bd), k = d < 9 ? Math.min(1, 1.15 * (1 - d / 9) ** 1.6) : 0; if (B[o + 18] !== k || k > 0) { B[o + 16] = bx / (d || 1); B[o + 17] = bz / (d || 1); B[o + 18] = k; rowB(i); } }
  const relight = () => { fireGrid(); for (const g of groups) for (let i = g.at; i < g.at + g.slots; i++) lightSlot(i); };
  // ---------------------------------------------------------------- placing
  const S2 = (s, c) => s << 4 | c;
  function gait(i, v, g) { const o = i * 20, A3 = o + 12, el = T - A[o + 7]; A[A3] = (A[A3] + A[A3 + 1] * el) % (PI2 * 64); if (v < .02) return; const horse = spec[i] >> 4 === 1, run = !horse && v > 2.5; let amp, stride; if (horse) { amp = clamp(v / 9); stride = v > 4 ? 3.2 + v * .42 : 1.9; } else if (run) { amp = .95; stride = 2.2 + .25 * v; } else { amp = clamp(.24 + .2 * v, .2, .62); stride = 3.55 * Math.sin(amp); } A[A3 + 3] = amp; A[A3 + 1] = PI2 * v / stride; }
  function setVel(i, vx, vy, vz) { const o = i * 20, el = T - A[o + 7]; A[o] += A[o + 4] * el; A[o + 1] += A[o + 5] * el; A[o + 2] += A[o + 6] * el; A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = T; rowA(i); }
  function slotAnim(i, a, start = T, dur = .35) { const o = i * 20 + 8, cur = A[o + 1]; if (cur === a && A[o + 2] <= T) return; const k = A[o + 3] > 0 ? clamp((T - A[o + 2]) / A[o + 3]) : 1; if (k > .5) A[o] = cur; A[o + 1] = a; A[o + 2] = start; A[o + 3] = dur; rowA(i); }
  const mountAnim = a => a === ANIM.march || a === ANIM.procession ? ANIM.h_walk : a === ANIM.flee || a === ANIM.panic ? ANIM.h_gallop : ANIM.h_idle;
  function anim(g, i, a, start, dur) { if (g.riders) { const k = (i - g.at) % g.cap; slotAnim(g.at + k, a >= 30 ? a : mountAnim(a), start, dur); } else slotAnim(i, a, start, dur); }
  function slope(i, g) { const o = i * 20, x = A[o], z = A[o + 2], e = .8; A[o + 16] = (surf(x + e, z, g) - surf(x - e, z, g)) / (2 * e); A[o + 17] = (surf(x, z + e, g) - surf(x, z - e, g)) / (2 * e); }
  function sync(g, i) { // rider follows horse slot
    if (!g.riders) return; const k = i - g.at; if (k >= g.cap) return; const o = i * 20, r = (i + g.cap) * 20; for (let j = 0; j < 8; j++) A[r + j] = A[o + j]; A[r + 1] += g.seat; for (let j = 12; j < 20; j++) A[r + j] = A[o + j]; rowA(i + g.cap); md[i + g.cap] = md[i] === 9 ? 9 : 0; }
  // ---------------------------------------------------------------- formation layout
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j], ax = a.x ?? a[0], az = a.z ?? a[1], bx = b.x ?? b[0], bz = b.z ?? b[1]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  /**
   * Turn an area into ranks. area: {x,z,r} disc | {x,z,r0,r} ring | {x0,z0,x1,z1} | {x,z,w,d,yaw} oriented block (w = frontage, d = depth) | {path:[[x,z]..],w} ribbon | {poly:[..]}
   * + {mask(x,z)->0..1, files, ranks, dx (between files), dz (between ranks), blocks:[across,deep], gap (street between blocks), jitter 0..1, lane:{x,z,yaw,w}|{path,w}, slopeMax}
   */
  function layout(area, count, { spacing, jitter = .06, seed = 3, yaw, mask, slopeMax } = {}) {
    const a = area, R = rng(seed), out = []; mask = a.mask || mask; slopeMax = a.slopeMax ?? slopeMax; jitter = a.jitter ?? jitter; let cx, cz, w, d, ry = 0, inside = () => true;
    if (a.path) { const P = pathOf(a.path), ww = a.w || 4, dx = a.dx || spacing || 1.1, files = Math.max(1, Math.round(ww / dx)), dz = a.dz || (count ? Math.max(.7, P.len * files / count) : dx * 1.2), ranks = Math.floor(P.len / dz); for (let r = 0; r < ranks && out.length < (count || 1e9); r++) for (let f = 0; f < files && out.length < (count || 1e9); f++) { const q = P.at(r * dz), l = (f - (files - 1) / 2) * dx; out.push({ x: q.x + q.nx * l + (R() - .5) * jitter, z: q.z + q.nz * l + (R() - .5) * jitter, yaw: yawOf(yaw, q.x, q.z, q.yaw), row: r, col: f }); } return out; }
    if (a.poly) { const xs = a.poly.map(p => p.x ?? p[0]), zs = a.poly.map(p => p.z ?? p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; w = x1 - x0; d = z1 - z0; inside = (x, z) => inPoly(a.poly, x, z); }
    else if (a.r != null) { cx = a.x; cz = a.z; w = d = a.r * 2; const r0 = a.r0 || 0; inside = (x, z) => { const l = Math.hypot(x - cx, z - cz); return l <= a.r && l >= r0; }; } else if (a.x0 != null) { cx = (a.x0 + a.x1) / 2; cz = (a.z0 + a.z1) / 2; w = Math.abs(a.x1 - a.x0); d = Math.abs(a.z1 - a.z0); } else { cx = a.x; cz = a.z; w = a.w; d = a.d; ry = a.yaw || 0; }
    const lanes_ = (a.lane ? [].concat(a.lane) : []).map(l => l.path ? { P: pathOf(l.path), w: l.w } : { P: pathOf([[l.x - Math.sin(l.yaw || 0) * 2000, l.z - Math.cos(l.yaw || 0) * 2000], [l.x + Math.sin(l.yaw || 0) * 2000, l.z + Math.cos(l.yaw || 0) * 2000]]), w: l.w });
    if (a.r0 != null && a.grid !== true) { // concentric ranks
      const go = sp => { out.length = 0; let k = 0; for (let r = Math.max(a.r0, .5); r <= a.r; r += sp * 1.1, k++) { const n = Math.max(1, Math.floor(PI2 * r / sp)); for (let i = 0; i < n; i++) { const t = (i + (k & 1) * .5) / n * PI2, x = cx + Math.sin(t) * r + (R() - .5) * jitter * sp * 2, z = cz + Math.cos(t) * r + (R() - .5) * jitter * sp * 2; if (mask && mask(x, z) < R()) continue; if (lanes_.some(l => l.P.dist(x, z) < l.w / 2)) continue; out.push({ x, z, yaw: yawOf(yaw, x, z, t + Math.PI), row: k, col: i }); } } }; let sp = spacing || Math.sqrt(Math.PI * (a.r ** 2 - a.r0 ** 2) / Math.max(1, count)); go(sp); if (!spacing) for (let k = 0; k < 10 && out.length < count; k++) go(sp *= .97); if (count && out.length > count) out.length = count; return out;
    }
    const s = Math.sin(ry), c = Math.cos(ry), bl = a.blocks, gap = a.gap ?? 6, ok = (x, z) => { if (!inside(x, z)) return false; if (mask && mask(x, z) < R()) return false; for (const l of lanes_) if (l.P.dist(x, z) < l.w / 2) return false; if (slopeMax != null && Math.hypot(surf(x + 1, z) - surf(x - 1, z), surf(x, z + 1) - surf(x, z - 1)) / 2 > slopeMax) return false; return true; };
    const gen = (dx, dz, max) => { out.length = 0; const files = a.files || Math.max(1, Math.floor((w - (bl ? gap * (bl[0] - 1) : 0)) / dx)), ranks = a.ranks || Math.max(1, Math.floor((d - (bl ? gap * (bl[1] - 1) : 0)) / dz)), bf = bl ? Math.ceil(files / bl[0]) : files, br = bl ? Math.ceil(ranks / bl[1]) : ranks; for (let r = 0; r < ranks; r++) for (let f = 0; f < files; f++) { if (out.length >= max) return; const bi = Math.floor(f / bf), bj = Math.floor(r / br), lx = (f - (files - 1) / 2) * dx + (bl ? (bi - (bl[0] - 1) / 2) * gap : 0) + (R() - .5) * jitter * dx * 2, lz = -(r - (ranks - 1) / 2) * dz - (bl ? (bj - (bl[1] - 1) / 2) * gap : 0) + (R() - .5) * jitter * dz * 2, x = cx + lx * c + lz * s, z = cz - lx * s + lz * c; if (ok(x, z)) out.push({ x, z, yaw: yawOf(yaw, x, z, ry), row: r, col: f, block: bl ? bj * bl[0] + bi : undefined, rb: bl ? r - bj * br : r, cb: bl ? f - bi * bf : f }); } };
    let dx = a.dx || spacing || 0, dz = a.dz || (dx ? dx * (a.dx ? 1 : 1.15) : 0); if (!dx) { dx = Math.sqrt(Math.max(1, w * d) / Math.max(1, count)); dz = dx; for (let k = 0; k < 12; k++) { gen(dx, dz, Infinity); if (out.length >= count) break; const f = clamp(Math.sqrt(Math.max(1, out.length) / count), .55, .985); dx *= f; dz *= f; } } else gen(dx, dz, Infinity);
    if (count && out.length > count) { if (a.dx || a.files || spacing) out.length = count; else { const k = out.length / count, o2 = []; for (let i = 0; i < count; i++) o2.push(out[Math.floor(i * k)]); return o2; } } return out;
  }
  const yawOf = (y, x, z, d = 0) => y == null ? d : typeof y === 'function' ? y(x, z) : typeof y === 'object' ? Math.atan2((y.pos || y.position || y).x - x, (y.pos || y.position || y).z - z) : y;
  function pathOf(pts) {
    if (pts.len) return pts; const p = pts.map(q => ({ x: q.x ?? q[0], z: q.z ?? q[q.length - 1] })), L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); const len = L[L.length - 1];
    const raw = s => { s = clamp(s, 0, len); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, z: p[i - 1].z + (p[i].z - p[i - 1].z) * t }; };
    const at = s => { const q = raw(s), a = raw(s - 1.6), b = raw(s + 1.6), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; if (s < 0) { q.x += dx / l * s; q.z += dz / l * s; } else if (s > len) { q.x += dx / l * (s - len); q.z += dz / l * (s - len); } q.yaw = Math.atan2(dx, dz); q.nx = dz / l; q.nz = -dx / l; return q; };
    const project = (x, z) => { let bd = 1e18, bs = 0, side = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], dx = p[i].x - a.x, dz = p[i].z - a.z, l2 = dx * dx + dz * dz || 1; let t = ((x - a.x) * dx + (z - a.z) * dz) / l2; t = clamp(t, i === 1 ? -50 : 0, i === p.length - 1 ? 50 : 1); const qx = a.x + dx * t, qz = a.z + dz * t, d = (x - qx) ** 2 + (z - qz) ** 2; if (d < bd) { bd = d; bs = L[i - 1] + Math.sqrt(l2) * t; side = ((x - qx) * dz - (z - qz) * dx) / Math.sqrt(l2); } } return { s: bs, lat: side, d: Math.sqrt(bd) }; };
    return { len, at, project, dist: (x, z) => project(x, z).d };
  }
  // ---------------------------------------------------------------- per-slot simulation: velocities are piecewise constant, the GPU extrapolates between updates
  const pos = { x: 0, z: 0 }, tgt = { x: 0, z: 0 };
  function still(g, i) { const o = i * 20; if (A[o + 4] || A[o + 5] || A[o + 6]) setVel(i, 0, 0, 0); A[o + 13] = 0; }
  function arrive(g, i) { md[i] = 0; gait(i, 0, g); setVel(i, 0, 0, 0); A[i * 20 + 13] = 0; A[i * 20 + 1] = surf0(g, A[i * 20], A[i * 20 + 2]); slope(i, g); anim(g, i, g.rest, T, .45); g.moving--; if (fires.length) lightSlot(i); }
  const surf0 = (g, x, z) => (g.ground || !g.exact) ? surf(x, z, g) : exact(x, z, g);
  function move(g, i, vx, vz, tau, face = true) {
    const o = i * 20, v = Math.hypot(vx, vz); gait(i, v, g); setVel(i, vx, 0, vz); const y1 = surf0(g, A[o] + vx * tau, A[o + 2] + vz * tau); A[o + 5] = clamp((y1 - A[o + 1]) / tau, -14, 14); if (Math.abs(y1 - A[o + 1]) > 6) { A[o + 1] = y1; A[o + 5] = 0; }
    if (face && v > .05) { const d = wrap(Math.atan2(vx, vz) - A[o + 3]); A[o + 3] += Math.abs(d) < .01 ? d : d * (1 - Math.exp(-tau * 7)); } if (g.tick++ % 7 === 0) { slope(i, g); if (fires.length) lightSlot(i); }
  }
  function step(g, i, tau) {
    const m = md[i], o = i * 20; if (!m || m === 9) return; if (T < wait[i]) return; const el = T - A[o + 7], x = A[o] + A[o + 4] * el, z = A[o + 2] + A[o + 6] * el;
    if (m === 1) { const dx = tx[i] - x, dz = tz[i] - z, d = Math.hypot(dx, dz); if (d < .04) { const dy = wrap(tyaw[i] - A[o + 3]); if (Math.abs(dy) > .03) { still(g, i); A[o + 3] += dy * (1 - Math.exp(-tau * 6)); rowA(i); } else arrive(g, i); } else { const v = Math.min(spd[i], d / tau); if (A[o + 9] !== g.walkA) anim(g, i, g.walkA); move(g, i, dx / d * v, dz / d * v, tau, !g.strafe); } }
    else if (m === 2) { if (A[o + 9] !== g.walkA) anim(g, i, g.walkA); move(g, i, Math.sin(tyaw[i]) * spd[i], Math.cos(tyaw[i]) * spd[i], tau); }
    else if (m === 3) { const F = g.F; if (!F) return arrive(g, i); let s = arc[i] + spd[i] * tau; if (F.onEnd === 'loop' && s > F.P.len) { s -= F.P.len + F.pad; arc[i] = s; const q = F.P.at(s); setVel(i, 0, 0, 0); A[o] = q.x + q.nx * lat[i]; A[o + 2] = q.z + q.nz * lat[i]; A[o + 1] = surf0(g, A[o], A[o + 2]); A[o + 3] = q.yaw; return; } if (s > F.P.len + .05 && F.onEnd === 'vanish') { md[i] = 9; g.moving--; return; } if (F.onEnd === 'fill' && s > F.P.len) { const t = F.fill[F.k++]; if (!t) { md[i] = 9; g.moving--; return; } tx[i] = t.x; tz[i] = t.z; tyaw[i] = t.yaw; md[i] = 1; return; } if (F.onEnd === 'stop' && F.lead >= F.P.len) { g.home(i); return arrive(g, i); } arc[i] = s; const q = F.P.at(s); if (A[o + 9] !== g.walkA) anim(g, i, g.walkA); let vx = (q.x + q.nx * lat[i] - x) / tau, vz = (q.z + q.nz * lat[i] - z) / tau; const v = Math.hypot(vx, vz), mx = spd[i] * 2.2 + .3; if (v > mx) { vx *= mx / v; vz *= mx / v; } move(g, i, vx, vz, tau); }
    else if (m === 4) { const E = g.E; if (T > E.until) { g.home(i); return arrive(g, i); } const r = A[o + 14]; let ax = x - E.x, az = z - E.z, l = Math.hypot(ax, az) || 1; ax /= l; az /= l; let far_ = l > (E.radius || 1e9); if (far_ && E.calm) { g.home(i); return arrive(g, i); } if (E.exits) { let b = 1e18, ex = null; for (const q of E.exits) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) { b = d; ex = q; } } const d = Math.sqrt(b) || 1; if (d < (ex.r || 2.5) && E.vanish) { md[i] = 9; g.moving--; return; } const k = clamp(.35 + l * .03, 0, .92) ; ax = ax * (1 - k) + (ex.x - x) / d * k; az = az * (1 - k) + (ex.z - z) / d * k; } const n = Math.sin(T * (1.1 + r) + r * 40) * .5 + Math.sin(T * 2.7 + r * 90) * .25, c = Math.cos(n), s = Math.sin(n); let vx = ax * c - az * s, vz = ax * s + az * c; const ll = Math.hypot(vx, vz) || 1; vx *= spd[i] / ll; vz *= spd[i] / ll; if (E.bounds) { const b = E.bounds; if ((x + vx * .6 < b.x0 && vx < 0) || (x + vx * .6 > b.x1 && vx > 0)) vx *= -.3; if ((z + vz * .6 < b.z0 && vz < 0) || (z + vz * .6 > b.z1 && vz > 0)) vz *= -.3; } if (E.block?.(x + vx * .5, z + vz * .5)) { if (!E.block(x + vx * .5, z)) vz = 0; else if (!E.block(x, z + vz * .5)) vx = 0; else { vx *= -.5; vz *= -.5; } } move(g, i, vx, vz, tau); }
  }
  // ---------------------------------------------------------------- public API
  const C = {
    ANIM, KINDS, layout, root, shared,
    get total() { return groups.reduce((a, g) => a + g.n, 0); }, get groups() { return groups.map(g => g.h); }, get stats() { return Object.fromEntries(tiers.filter(t => t.n).map(t => [t.name, t.n])); },
    /**
     * add({kind, count, positions|area, yaw, anim, ...}) -> handle
     *  kind       inca_army inca_guard inca_noble inca_servant commoner commoner_f aclla bearer gold_bearer singer spaniard horseman tent_row (KINDS)
     *  positions  [{x,z,yaw?,y?}]   or   area (see layout)
     *  yaw        radians | {x,z} or actor to face | (x,z)=>yaw
     *  anim       idle guard march kneel prostrate bow cheer flee panic sing wave sit carry sweep fight ready dance fall talk procession
     *  drill      0..1, 1 = every man on the same beat (default by kind) ;  variation 0..1 colour/height/phase irregularity
     *  livery     name | [names] | {a,b,trim,pattern,hat,...} ; weapon 'spear'|'pike'|'mace'|'axe'|'sling'|'torch'|'banner'|'broom'|'none'|fn(i,slot) ; shields 0..1 ; torches 0..1 ; banners (one per n men)
     *  ground     fn(x,z)->y overrides terrain/colliders ; y fixed search height for G.world.groundY ; gaze 0..1 heads follow crowd.gaze() target ; scale
     */
    add(o = {}) {
      const K = KINDS[o.kind] || KINDS.commoner, seed = o.seed ?? (groups.length * 97 + 13), R = rng(seed), sp = SP[K.species || 'person'], variation = o.variation ?? K.variation ?? .5, drill = o.drill ?? (o.sync ? 1 : K.drill ?? .5), opt = { ...K, ...o, variation };
      let list = o.positions || layout(o.area || { x: 0, z: 0, r: 20 }, o.count || 0, { spacing: o.spacing, jitter: o.jitter ?? K.jitter, seed, yaw: o.yaw, mask: o.mask, slopeMax: o.slopeMax }); if (o.positions && o.count && o.count < list.length) list = list.slice(0, o.count);
      const n = list.length, riders = !!K.riders, slots = Math.max(1, n) * (riders ? 2 : 1), u = alloc(slots), a0 = ANIM[o.anim ?? K.anim] ?? 0, gnd = typeof o.ground === 'function' ? o.ground : o.ground != null ? () => o.ground : null;
      const g = { at: u[0], n, cap: Math.max(1, n), slots, riders, seat: .50, visible: true, rest: a0, walkA: ANIM.march, moving: 0, ground: gnd, y: o.y, exact: !gnd && n <= 3500, tick: 0, drill, kind: o.kind, home(i) { const q = i * 20; hx[i] = A[q]; hz[i] = A[q + 2]; hyaw[i] = A[q + 3]; } };
      for (let k = 0; k < n; k++) {
        const p = list[k], i = g.at + k, q = i * 20, off = R() * (1 - drill); md[i] = 0; host[i] = k; A.fill(0, q, q + 20); B.fill(0, q, q + 20); const y = p.y ?? (gnd ? gnd(p.x, p.z) : exact(p.x, p.z, g)); A[q] = p.x; A[q + 1] = y; A[q + 2] = p.z; A[q + 3] = (p.yaw ?? yawOf(o.yaw, p.x, p.z, 0)) + (R() - .5) * .25 * variation * (1 - drill * .8); A[q + 7] = T; A[q + 8] = A[q + 9] = riders ? mountAnim(a0) : a0; A[q + 10] = T - 10; A[q + 12] = off * PI2; A[q + 14] = off; A[q + 15] = .4;
        if (a0 === ANIM.march || a0 === ANIM.procession || a0 === ANIM.carry || a0 === ANIM.flee || a0 === ANIM.panic) { const v = o.markTime ?? 0, w = a0 === ANIM.flee || a0 === ANIM.panic ? 3.8 : 1.3; gait(i, v || w, g); }
        g.home(i); slope(i, g); tyaw[i] = A[q + 3]; dress(B, q, opt, p, k, R); spec[i] = S2(sp, sp ? 0 : variant(K.cls, B[q + 8], B[q + 9])); if (o.gaze) B[q + 19] = o.gaze; if (o.scale) B[q + 13] *= o.scale;
        if (riders) { const r = i + g.cap, rq = r * 20; B.fill(0, rq, rq + 20); dress(B, rq, { ...KINDS[K.riders], ...o, kind: K.riders, variation }, p, k, R); spec[r] = S2(0, variant('spaniard', B[rq + 8], B[rq + 9])); A.fill(0, rq, rq + 20); A[rq + 8] = A[rq + 9] = ANIM.ride; A[rq + 10] = T - 10; sync(g, i); }
      }
      allA = allB = true; if (fires.length) { if (!fgrid) fireGrid(); for (let i = g.at; i < g.at + slots; i++) lightSlot(i); } dirtyCull = true; groups.push(g); if (!sp) crowdNear.warm(A, B, g.at, n, i => WARDROBE[spec[i] & 15].cls); return g.h = handle(g, u);
    },
    /**
     * fires({positions|area, count, size, intensity, lit, glow, light}) a field of flames: campfires on a hillside, a mountain of torches, lamps on a wall.
     * -> {setIntensity(v), ignite({from,speed}|{duration}), douse(), remove(), count, positions}. lit:false starts dark, ready for ignite(). People and tents within 9 m are lit by them.
     */
    fires(o = {}) { let l = o.positions || layout(o.area, o.count || 100, { spacing: o.spacing, jitter: o.jitter ?? .45, seed: o.seed ?? 21, mask: o.mask, slopeMax: o.slopeMax }); l = l.map(p => ({ ...p, y: p.y ?? exact(p.x, p.z), sx: 0, sz: 0 })); if (!o.ground) for (const p of l) { if (p.flat) continue; p.sx = (surf(p.x + .8, p.z) - surf(p.x - .8, p.z)) / 1.6; p.sz = (surf(p.x, p.z + .8) - surf(p.x, p.z - .8)) / 1.6; } const f = createFires(l, o, shared, root); f.onRemove = () => { fires = fires.filter(x => x !== f); relight(); }; fires.push(f); relight(); return f; },
    /** A bow travels outward from a point through everyone. opts {hold (s, default 4, Infinity = until rise()), kind 'bow'|'kneel'|'prostrate', groups:[handles], radius, ragged} */
    bowWave(x, z, speed = 18, { hold = 4, kind = 'bow', groups: only, radius = 1e9, ragged = .25 } = {}) { const k = { bow: 0, kneel: 1, prostrate: 2 }[kind] || 0; let end = 0; each(only, (g, i) => { const o = i * 20, d = Math.hypot(A[o] - x, A[o + 2] - z); if (d > radius || spec[i] >> 4) return; const t = d / speed + ((i * .6180339) % 1) * ragged; end = Math.max(end, t); A[o + 18] = T + t; A[o + 19] = Math.min(hold, 5e4) + k * 1e5; rowA(i); }); return { duration: end, rise: (rx = x, rz = z, sp = speed) => C.rise(rx, rz, sp, { groups: only, radius }) }; },
    /** release a held bow, again as a wave */
    rise(x, z, speed = 18, { groups: only, radius = 1e9 } = {}) { each(only, (g, i) => { const o = i * 20; if (!A[o + 19]) return; const d = Math.hypot(A[o] - x, A[o + 2] - z); if (d > radius) return; const k = Math.floor(A[o + 19] / 1e5); A[o + 19] = Math.max(.9, T + d / speed + ((i * .7548776) % 1) * .3 - A[o + 18]) + k * 1e5; rowA(i); }); },
    /**
     * Open a lane. Point/actor ({x,z} or something with .pos/.position): people keep clear of it as it moves (width = clear diameter). Path [[x,z],..]: ranks side-step to leave a street `width` wide.
     * opts for paths {speed of stepping 1.3, run: wave speed along the path, squeeze (how far the press spreads), face:true turn to the lane, groups}. -> {close()}
     */
    part(target, width = 4, { speed = 1.3, run = 0, squeeze, face = false, groups: only } = {}) {
      if (!Array.isArray(target)) { const l = { t: target, w: width }; lanes.push(l); return { close() { lanes = lanes.filter(x => x !== l); } }; }
      const P = pathOf(target), half_ = width / 2, R = squeeze ?? Math.max(half_ * 2.4, half_ + 4), moved = new Set(); each(only, (g, i) => { if (spec[i] >> 4 || md[i]) return; const o = i * 20, q = P.project(A[o], A[o + 2]); if (q.d >= R || q.s < -half_ || q.s > P.len + half_) return; const s = q.lat < 0 ? -1 : 1, nd = half_ + q.d * (R - half_) / R, c = P.at(q.s); g.home(i); tx[i] = A[o] + c.nx * s * (nd - q.d); tz[i] = A[o + 2] + c.nz * s * (nd - q.d); tyaw[i] = face ? Math.atan2(-c.nx * s, -c.nz * s) : hyaw[i]; spd[i] = speed * (.85 + .3 * ((i * .618) % 1)); wait[i] = T + (run ? q.s / run : 0) + ((i * .7548) % 1) * .35; md[i] = 1; g.moving++; g.strafe = true; g.walkA = ANIM.march; moved.add(g); g.parted = (g.parted || new Set()).add(i); });
      return { close({ speed: v = speed } = {}) { for (const g of moved) { if (!groups.includes(g)) continue; for (const i of g.parted || []) { tx[i] = hx[i]; tz[i] = hz[i]; tyaw[i] = hyaw[i]; spd[i] = v; wait[i] = T + ((i * .7548) % 1) * .4; if (!md[i]) g.moving++; md[i] = 1; } g.parted = null; } } };
    },
    /** Heads of everyone added with gaze>0 follow this target within radius. null releases them. */
    gaze(target, { radius = 30, amount = 1 } = {}) { gaze = target ? { t: target, r: radius, k: amount } : null; },
    /** lamplight inside tents 0..1 (also automatic at night unless set) */
    tentLight: null,
    /** every person within r of x,z: fn(index, {x,y,z}, handle) */
    clear() { for (const g of groups) g.dead = true; for (const f of [...fires]) { f.onRemove = null; f.remove(); } groups = []; fires = []; used = []; lanes = []; gaze = null; fgrid = null; crowdNear.take([], A, B, T, null, []); for (const t of tiers) { t.n = 0; if (t.mesh) t.mesh.visible = false; } dirtyCull = true; C.tentLight = null; },
    update(dt) {
      frame++; T += dt; shared.uT.value = T; crowdNear.time(T); if (crowdNear.fresh) { crowdNear.fresh = false; dirtyCull = true; } let any = false; for (const g of groups) { if (g.h._onTick) g.h._onTick(dt); if (!g.moving) continue; any = true; if (g.F) g.F.lead += g.F.speed * dt; const S = Math.max(1, Math.min(6, Math.ceil(g.n / 2500))), tau = Math.max(dt, 1 / 120) * S; for (let k = frame % S; k < g.n; k += S) { const i = g.at + k; if (md[i] && md[i] !== 9) { step(g, i, tau); sync(g, i); } } if (g.moving <= 0) { g.moving = 0; g.strafe = false; const r = g.done; g.done = null; r?.(); } }
      if (any) dirtyCull = true;
      // who do people make room for?
      const rp = shared.uRep.value; let n = 0; const rep = (x, z, h, r) => { if (n < 10) rp[n++].set(x, z, h, r); }; for (const l of lanes) { const p = l.t.pos || l.t.position || l.t; rep(p.x, p.z, l.w / 2, l.w * 1.25 + .8); } const pl = G.player; if (pl?.pos && !pl.ghost) { const big = pl.state === 'ride' || pl.horse; rep(pl.pos.x, pl.pos.z, big ? 1.35 : .62, big ? 3.1 : 1.45); } if (groups.length) for (const a of G.actors) { if (n >= 10) break; if (a === pl || a.dead || a.removed || !a.pos) continue; const d = (a.pos.x - G.camera.position.x) ** 2 + (a.pos.z - G.camera.position.z) ** 2; if (d < 1600) rep(a.pos.x, a.pos.z, .55, 1.3); } for (; n < 10; n++) rp[n].w = 0;
      const gz = shared.uGaze.value; if (gaze) { const p = gaze.t.pos || gaze.t.position || gaze.t; gz.set(p.x, p.z, gaze.r, gz.w + (gaze.k - gz.w) * (1 - Math.exp(-dt * 2.2))); } else gz.w *= Math.exp(-dt * 2.5);
      let fk = 0; for (const f of fires) { fk = Math.max(fk, f.level()); if (frame % 12 === 1) f.look(G.camera); } const nt = U.night.value; shared.uFireK.value = fk * (.12 + .88 * nt); shared.uTentLit.value = C.tentLight ?? nt;
    },
    dispose() { C.clear(); crowdNear.dispose(); G.scene.remove(root); G.scene.onBeforeRender = prevHook; for (const t of tiers) t.mesh?.geometry.dispose(); tA?.dispose(); tB?.dispose(); },
  };
  const each = (only, fn) => { for (const g of groups) { if (only && ![].concat(only).includes(g.h)) continue; for (let i = g.at; i < g.at + g.slots; i++) if ((i - g.at) % g.cap < g.n && md[i] !== 9) fn(g, i); } dirtyCull = true; };
  function handle(g, u) {
    const mine = fn => { if (!g.dead) for (let k = 0; k < g.n; k++) if (md[g.at + k] !== 9) fn(g.at + k, k); dirtyCull = true; }, begin = (i, m) => { if (!md[i]) g.moving++; md[i] = m; }, rnd = i => (i * .6180339887) % 1;
    const go = speed => { g.F = null; g.parted = null; g.strafe = false; g.walkA = g.kind === 'bearer' || g.kind === 'gold_bearer' ? ANIM.carry : speed > 2.5 ? ANIM.run : g.ceremonial ? ANIM.procession : ANIM.march; }, when = () => new Promise(r => { if (!g.moving) r(); else { const p = g.done; g.done = () => { p?.(); r(); }; } });
    const h = {
      kind: g.kind, get count() { return g.n; }, get moving() { return g.moving > 0; }, get index() { return g.at; },
      /** live positions [{x,y,z,yaw}] (allocates; for occasional use) */
      get positions() { const l = []; mine(i => { const o = i * 20, e = T - A[o + 7]; l.push({ x: A[o] + A[o + 4] * e, y: A[o + 1] + A[o + 5] * e, z: A[o + 2] + A[o + 6] * e, yaw: A[o + 3] }); }); return l; },
      /** nearest member to a point -> {i,x,y,z,yaw,d} | null */
      nearest(x, z) { let b = null, bd = 1e18; mine((i, k) => { const o = i * 20, e = T - A[o + 7], X = A[o] + A[o + 4] * e, Z = A[o + 2] + A[o + 6] * e, d = (X - x) ** 2 + (Z - z) ** 2; if (d < bd) { bd = d; b = { i: k, x: X, y: A[o + 1], z: Z, yaw: A[o + 3] }; } }); if (b) b.d = Math.sqrt(bd); return b; },
      /** change pose. spread: seconds of raggedness. from:{x,z}+speed makes it travel as a wave. who(i, pos)->bool limits it */
      setAnim(name, { spread = .35, from = null, speed = 20, fade = .5, who = null } = {}) { const a = ANIM[name] ?? 0; if (!who) g.rest = a; mine((i, k) => { const o = i * 20; if (who && !who(k, { x: A[o], z: A[o + 2] })) return; const t = T + (from ? Math.hypot(A[o] - from.x, A[o + 2] - from.z) / speed : 0) + rnd(i) * spread * (1 - g.drill * .7); if ((a === 2 || a === 3 || a === 4 || a === 12 || a === 20) && !md[i]) { const v = A[o + 13]; if (!v) gait(i, a === 3 || a === 4 ? 3.8 : 1.25, g); } anim(g, i, a, t, fade); if (g.riders) sync(g, i); }); return h; },
      /** dest: fn(i,{x,z,yaw})->{x,z,yaw?} per person | {dx,dz} shift the formation | {x,z,yaw?} move its centre there keeping shape | number: march on this heading until stop(). Resolves on arrival. */
      moveTo(dest, speed = 1.35, { stagger = .3, yaw = null, strafe = false } = {}) { go(speed); g.strafe = strafe; let cx = 0, cz = 0, c = 0, cy = 0; if (dest && typeof dest === 'object' && dest.x != null) { mine(i => { cx += A[i * 20]; cz += A[i * 20 + 2]; c++; }); cx /= c || 1; cz /= c || 1; cy = A[g.at * 20 + 3]; }
        mine((i, k) => { const o = i * 20; spd[i] = speed * (1 + (rnd(i) - .5) * .16 * (1 - g.drill)); wait[i] = T + rnd(i + 7) * stagger * (1 - g.drill); if (typeof dest === 'number') { tyaw[i] = dest; begin(i, 2); return; } let t; if (typeof dest === 'function') t = dest(k, { x: A[o], z: A[o + 2], yaw: A[o + 3] }); else if (dest.dx != null || dest.dz != null) t = { x: A[o] + (dest.dx || 0), z: A[o + 2] + (dest.dz || 0) }; else { const r = dest.yaw != null ? dest.yaw - cy : 0, s = Math.sin(r), cc = Math.cos(r), x = A[o] - cx, z = A[o + 2] - cz; t = { x: dest.x + x * cc + z * s, z: dest.z - x * s + z * cc, yaw: dest.yaw }; } if (!t) return; tx[i] = t.x; tz[i] = t.z; hx[i] = t.x; hz[i] = t.z; tyaw[i] = hyaw[i] = t.yaw ?? yaw ?? Math.atan2(t.x - A[o], t.z - A[o + 2]); begin(i, 1); }); return when(); },
      /** run from a danger. {speed, radius (beyond it people stop if calm), exits:[{x,z,r}], vanish (gone once through an exit), bounds:{x0,z0,x1,z1}, block(x,z)->bool, duration, spread (reaction ripple m/s), panic 0..1} */
      scatterFrom(x, z, { speed = 4.2, radius = 0, calm = false, exits = null, vanish = true, bounds = null, block = null, duration = 1e6, spread = 22, panic = .3 } = {}) { go(speed); g.E = { x, z, radius: radius || (calm ? 40 : 0), calm, exits, vanish, bounds, block, until: T + duration }; mine(i => { const o = i * 20, r = rnd(i), d = Math.hypot(A[o] - x, A[o + 2] - z); spd[i] = speed * (.75 + .5 * r); wait[i] = T + d / spread + r * .5; A[o + 14] = r; begin(i, 4); anim(g, i, rnd(i + 3) < panic ? ANIM.panic : ANIM.run, wait[i], .25); }); return h; },
      /** walk along a path in column: path [[x,z],..]. {width, files, gap (between ranks), onEnd 'stop'|'loop'|'vanish'|'fill', fill: area to form up in, keep: use present positions, ceremonial: slow hieratic step} */
      flow(path, speed = 1.1, { width = 4, files = 0, gap = 1.3, onEnd = 'stop', fill = null, fillYaw, keep = false, ceremonial = false, start = 0, teleport = true } = {}) {
        g.ceremonial = ceremonial; go(speed); const P = pathOf(path), nf = files || Math.max(1, Math.round(width / 1.15)), ranks = Math.ceil(g.n / nf), F = g.F = { P, speed, onEnd, lead: start, pad: 0, k: 0, fill: fill ? layout(fill, g.n, { yaw: fillYaw }) : [] }; if (onEnd === 'loop') { gap = (P.len + 2) / ranks; F.pad = 2; }
        let mx = -1e9; mine((i, k) => { const o = i * 20; if (keep) { const q = P.project(A[o], A[o + 2]); arc[i] = q.s; lat[i] = clamp(q.lat, -width / 2, width / 2); } else { const r = k / nf | 0, c = k % nf; arc[i] = start - r * gap + (rnd(i) - .5) * .3 * (1 - g.drill); lat[i] = (c - (nf - 1) / 2) * (width / nf) + (rnd(i + 9) - .5) * .35 * (1 - g.drill); if (teleport) { const q = P.at(arc[i]); A[o] = q.x + q.nx * lat[i]; A[o + 2] = q.z + q.nz * lat[i]; A[o + 1] = surf0(g, A[o], A[o + 2]); A[o + 3] = q.yaw; A[o + 4] = A[o + 5] = A[o + 6] = 0; A[o + 7] = T; } } mx = Math.max(mx, arc[i]); spd[i] = speed; wait[i] = T; begin(i, 3); }); if (keep) F.lead = mx; allA = true; return onEnd === 'loop' ? h : when();
      },
      /** halt where they stand */
      stop(name) { if (name) g.rest = ANIM[name] ?? g.rest; mine(i => { if (md[i]) { g.home(i); arrive(g, i); sync(g, i); } }); g.moving = 0; g.F = null; const r = g.done; g.done = null; r?.(); return h; },
      /** turn on the spot: yaw | {x,z}/actor */
      face(y, { time = .8 } = {}) { mine(i => { const o = i * 20; tyaw[i] = yawOf(y, A[o], A[o + 2], 0); if (time <= 0) { A[o + 3] = tyaw[i]; rowA(i); return; } tx[i] = A[o]; tz[i] = A[o + 2]; wait[i] = T + rnd(i) * time * (1 - g.drill); begin(i, 1); }); return h; },
      /** put one member somewhere at once */
      set(k, p) { const i = g.at + k, o = i * 20; setVel(i, 0, 0, 0); if (p.x != null) A[o] = p.x; if (p.z != null) A[o + 2] = p.z; A[o + 1] = p.y ?? surf0(g, A[o], A[o + 2]); if (p.yaw != null) A[o + 3] = p.yaw; if (p.anim) anim(g, i, ANIM[p.anim] ?? 0); if (p.hide != null) md[i] = p.hide ? 9 : 0; g.home(i); sync(g, i); rowA(i); dirtyCull = true; return h; },
      get hidden() { let c = 0; for (let k = 0; k < g.n; k++) if (md[g.at + k] === 9) c++; return c; },
      bowWave: (x, z, s, o) => C.bowWave(x, z, s, { ...o, groups: [h] }), rise: (x, z, s) => C.rise(x, z, s, { groups: [h] }), part: (p, w, o) => C.part(p, w, { ...o, groups: [h] }),
      gaze(v = 1) { for (let i = g.at; i < g.at + g.slots; i++) B[i * 20 + 19] = v; allB = true; return h; },
      /** carried torches on/off for a fraction of the people */
      torches(f = 1) { mine(i => { const o = i * 20 + 8; const hand = (1 << OPT.MACE) | (1 << OPT.SPEAR) | (1 << OPT.AXE) | (1 << OPT.BROOM) | (1 << OPT.BANNER); if (rnd(i + 5) < f) B[o] = (B[o] & ~hand) | 1 << OPT.TORCH; else B[o] &= ~(1 << OPT.TORCH); if (!(spec[i] >> 4)) spec[i] = variant(WARDROBE[spec[i] & 15].cls, B[o], B[o + 1]); rowB(i); }); return h; },
      setVisible(v) { g.visible = v; dirtyCull = true; return h; },
      setCount(n) { g.n = clamp(n | 0, 0, g.cap); dirtyCull = true; return h; },
      remove() { if (g.dead) return; g.dead = true; groups = groups.filter(x => x !== g); used = used.filter(x => x !== u); g.done = null; dirtyCull = true; },
    }; return h;
  }
  reserve(2048); return C;
}
