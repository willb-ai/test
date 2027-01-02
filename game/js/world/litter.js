// The royal litter of Atahualpa, Cajamarca 1532: a door of gold carried on men's shoulders, standing in a cliff of scarlet feathers. Owner: litter.
// Model, feathers and occlusion: tools/blender/litter/build.py -> assets/litter/litter.bin; surfaces: textures.py. What is attested and what is invented: docs/CHARACTERS.md "The litter".
//   litter({grand, col}) -> Group, travelling +Z, ground at y = 0. userData: seat (anchor), seatY, bearers [{x, z, under?}], poleY, platform {w, d, y}, ready (Promise). Filled on the spot when the model is loaded, otherwise as soon as it is.
//   preloadLitter()      -> Promise. Starts by itself when this module is imported.
// Six draw calls. LOD by size on screen (so a long lens gets the full model): 0 ~110k triangles, 1 ~20k, 2 ~3k.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { patchCinematic, U } from '../render/materials.js';
import { M } from './matlib.js';
import { live } from './inca_place.js';

const ROOT = new URL('../../assets/litter/', import.meta.url), Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
let kit = null, loading = null;
const bitmap = async f => { const r = await fetch(new URL(f, ROOT)); if (!r.ok) throw new Error('litter: ' + f + ' ' + r.status); return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const texture = (img, srgb, repeat) => { const t = new THREE.Texture(img); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.shared = true; t.needsUpdate = true; return t; };
export function preloadLitter() {
  return loading ||= Promise.all([fetch(new URL((Q.get('litterbin') || 'litter') + '.bin', ROOT)).then(r => { if (!r.ok) throw new Error('litter.bin ' + r.status); return r.arrayBuffer(); }), ...['chase.jpg', 'feather.webp', 'panel.jpg', 'cloth.webp'].map(bitmap)])
    .then(([buf, chase, feather, panel, cloth]) => kit = unpack(buf, { chase: texture(chase), feather: texture(feather), panel: texture(panel, false, true), cloth: texture(cloth, true) })).catch(e => { console.warn(String(e)); loading = null; return null; });
}
preloadLitter();

// ---------------------------------------------------------------- surfaces
const STAIN = { value: 0 }; // 0..1, follows grade.duo
const AOV = { vertexPars: 'attribute float aAo; varying float vAo;', vertexCode: 'vAo = aAo;' };
function materials(T) {
  const std = (o, h) => patchCinematic(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), h), own = { userData: {} };
  // beaten sheet: gold of high carat, silver gone grey. The chasing is in the normal map, its blue channel says what hands and weather reach (bright, smooth) and what they do not (soot, chicha, blood)
  const metal = std({ metalness: 1, roughness: .40, normalMap: T.chase, normalScale: new THREE.Vector2(1.05, 1.05) }, { ...AOV, key: 'litter-metal', rim: 0, paint: 0, moves: true, vertexPars: AOV.vertexPars + ' varying vec3 vLp;', vertexCode: AOV.vertexCode + ' vLp = position;', uniforms: { uStain: STAIN }, fragPars: 'varying float vAo; varying vec3 vLp; uniform float uStain;',
    colorCode: `float lCav = texture2D(normalMap, vNormalMapUv).b, lNz = texture2D(uNoise, vNormalMapUv * 1.7).r, lNf = texture2D(uNoise, vNormalMapUv * 11.).g, lRun = texture2D(uNoise, vec2(vLp.x * 1.9 + vLp.z * 1.7, vLp.y * .16)).r, lBig = texture2D(uNoise, vLp.xy * .31 + vLp.z * .23).g;
      float lDirt = (1. - smoothstep(.20, .50, lCav)) * .85 + smoothstep(.52, .72, lRun) * .42 + smoothstep(.50, .74, lNz) * .30; lDirt = clamp(lDirt + pow(1. - vAo, 1.5) * .9, 0., 1.);
      diffuseColor.rgb *= mix(vec3(1.), vec3(.40, .22, .09), lDirt) * mix(vec3(1.05, 1.02, 1.), vec3(.86, .70, .55), smoothstep(.38, .66, lBig)); tRough = .25 + .16 * (lNz - .4) + .18 * (lNf - .45) + .36 * lDirt - .08 * smoothstep(.55, .8, lCav);`,
    lightCode: 'float lA = mix(.16, 1., vAo); tOut *= lA * mix(vec3(.24, .17, .11), vec3(1.3), smoothstep(-.10, .22, tRw.y + (lNf - .5) * .06)) * mix(.42, 1.5, smoothstep(.36, .64, texture2D(uNoise, tRw.xy * .8 + tRw.z * .5).r * .75 + lNz * .25)); /* what a sheet sees below the horizon is a dark crowd, and above it never an empty sky */ tOut += diffuseColor.rgb * diffuseColor.rgb * vec3(1., .62, .4) * (dot(tAmb, vec3(.33)) * .50 + tLit * tSunLum * .12 + tPt * .2) * lA; { float lG = smoothstep(.30, .60, 1. - diffuseColor.b / max(diffuseColor.r, 1e-3)); tOut = mix(tOut, dot(tOut, vec3(.2126, .7152, .0722)) * mix(vec3(1.72, .86, .11), vec3(1.40, .95, .055), uStain), lG * mix(.85 * smoothstep(.08, .42, tOut.b / max(tOut.r, 1e-4)), .76, uStain)); } /* gold stains all it mirrors, a blue sky too; under a near-monochrome grade (Cajamarca at noon) it is held at the one hue that grade spares */ if (uStain > .001) { float q = max(tOut.r, tOut.g); if (q > .62) tOut *= mix(1., (.62 + .42 * (1. - exp((.62 - q) * .9))) / q, uStain); } /* and never burns out to white */' });
  metal.onBeforeCompile = (f => function (s, r) { f.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 lMn = vec3((texture2D(normalMap, vNormalMapUv).xy * 2. - 1.) * normalScale, 1.); lMn.z = sqrt(max(.05, 1. - dot(lMn.xy, lMn.xy))); normal = normalize(tbn * lMn);'); })(metal.onBeforeCompile); // blue is not z
  const wood = M('wood', { vertexColors: true, norm: 1, scale: .8, rough: .14, unique: true });
  const cloth = std({ map: T.cloth, roughness: .9, metalness: 0, side: THREE.DoubleSide }, { ...AOV, key: 'litter-cloth', surf: 'cloth', detail: 1, sheen: .5, moves: true, fragPars: 'varying float vAo;', lightCode: 'tOut *= mix(.25, 1., vAo);' });
  // a feathered panel from further off than one can count feathers, and the ground under the single ones
  const shell = std({ roughness: .74, metalness: 0 }, { ...AOV, key: 'litter-shell', rim: .2, paint: .05, moves: true, sheen: .12, fragPars: 'varying float vAo; uniform sampler2D uPanel;', uniforms: { uPanel: { value: T.panel } }, vertexPars: AOV.vertexPars + ' varying vec2 vPn;', vertexCode: AOV.vertexCode + ' vPn = uv;', colorCode: 'vec4 lp = texture2D(uPanel, vPn); diffuseColor.rgb *= (.10 + 3.0 * lp.r * lp.r * lp.r) * mix(.72, 1.35, texture2D(uNoise, vPn * 1.3).g);', lightCode: 'tOut *= mix(.20, 1., vAo);' });
  shell.onBeforeCompile = (f => function (s, r) { f.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('varying float vAo; uniform', 'varying float vAo; varying vec2 vPn; uniform').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vPn), s1 = dFdy(vPn); vec3 T_ = normalize(q0 * s1.t - q1 * s0.t), B_ = normalize(-q0 * s1.s + q1 * s0.s); vec2 h_ = lp.gb * 2. - 1.; float dt_ = s0.s * s1.t - s0.t * s1.s; if (abs(dt_) > 1e-14) normal = normalize(normal + (T_ * h_.x + B_ * h_.y) * sign(dt_) * 1.5); }`); })(shell.onBeforeCompile);
  // single feathers: cards of two quads, bent in the shader, stirring from the quill
  const feather = std({ roughness: .5, metalness: 0, side: THREE.DoubleSide, alphaTest: .42, vertexColors: false }, { key: 'litter-feather', rim: .3, paint: 0, moves: true, translucent: true, sheen: .4, surf: 'none', uniforms: { uFeather: { value: T.feather } },
    vertexPars: 'attribute vec4 aF; varying vec2 vFu; varying vec3 vFx; uniform float uStir;', // aF: kind, stir, phase, ao
    vertexCode: `{ float v_ = position.y; vFu = vec2((floor(mod(aF.x, 4.)) + position.x + .5) * .25, (aF.x < 3.5 ? .5 : 0.) + v_ * .5); vFx = vec3(position.x * 2., v_, aF.w);
      vec3 w_ = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float ws_ = length(uWind), g_ = sin(dot(w_.xz, vec2(.9, .6)) - uTime * 1.35 + w_.y * .5), f_ = sin(uTime * (4.6 + aF.z * 3.) + aF.z * 40. + w_.y * 3.), b_ = v_ * v_ * aF.y;
      transformed.z += b_ * (.05 + (.10 + .30 * max(0., g_)) * min(ws_, 1.6) + .035 * f_ * (.4 + ws_)); transformed.x += b_ * (.05 * g_ + .05 * f_) * min(ws_, 1.5) * 2.; transformed.z -= abs(position.x) * .10; }`,
    fragPars: 'varying vec2 vFu; varying vec3 vFx; uniform sampler2D uFeather; vec4 lF; float lQ;',
    colorCode: `lF = texture2D(uFeather, vFu); vec2 dz_ = fwidth(vFu) * 1024.; diffuseColor.a = lF.a * (1. + .35 * clamp(log2(max(dz_.x, dz_.y)), 0., 3.)); diffuseColor.rgb *= .16 + 1.25 * lF.r * lF.r; diffuseColor.rgb *= mix(.62, 1.08, smoothstep(.25, .95, vFx.y)); vec2 lW = fwidth(vFx.xy); lQ = 1. - smoothstep(.05, .30, max(lW.x * .5, lW.y)); tRough = mix(.95, .56 - .16 * lF.r, lQ); tSheenW *= lQ;`,
    lightCode: `{
      float black = 1. - smoothstep(.01, .05, tAl);
      float tips = smoothstep(.55, 1., vFx.y);
      float back = smoothstep(.25, .92, -dot(tV, tSunL));
      float barb = (.22 + .78 * lF.r) * (.18 + .82 * abs(vFx.x));
      // Transmitted sun breaks up along individual barbs. A cool sky
      // reflection picks out the tips when the camera faces the king.
      vec3 edge = vec3(.065, .085, .12) + tSunC * (.025 + .36 * back);
      tOut += black * (edge * tips * barb + vec3(.55, .75, 1.25) *
        toonSky(tRw, .45) * (.012 + .13 * tFres * tFres * tFres * lQ) * (.4 + .6 * tShadow));
      tOut *= mix(.16, 1., vFx.z);
    }` });
  feather.onBeforeCompile = (f => function (s, r) { f.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
    { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vFx.xy), s1 = dFdy(vFx.xy); float dt_ = sign(s0.s * s1.t - s0.t * s1.s); vec3 T_ = normalize(q0 * s1.t - q1 * s0.t) * dt_, B_ = normalize(-q0 * s1.s + q1 * s0.s) * dt_; vec2 h_ = lF.gb * 2. - 1.; normal = normalize(normal + (T_ * (h_.x * .9 + vFx.x * .30) + B_ * (h_.y * .9 + (vFx.y - .55) * .55)) * lQ); }`); })(feather.onBeforeCompile);
  for (const m of [metal, cloth, shell, feather]) { const k = m.customProgramCacheKey; m.customProgramCacheKey = () => 'litter3|' + m.userData.lk + k(); } metal.userData.lk = 'm'; cloth.userData.lk = 'c'; shell.userData.lk = 's'; feather.userData.lk = 'f';
  return { metal, wood, cloth, shell, feather };
}

// ---------------------------------------------------------------- unpacking
function unpack(buf, T) {
  const n0 = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), B = 4 + n0, K = { mats: materials(T), lods: [[], [], []], H };
  for (const m of H.meshes) {
    const g = new THREE.BufferGeometry(), N = m.n, p = new Uint16Array(buf, B + m.p, N * 3), t = new Uint16Array(buf, B + m.t, N * 2), c = new Uint8Array(buf, B + m.c, N * 4), P = new Float32Array(N * 3), uv = new Float32Array(N * 2), C = new Float32Array(N * 3), ao = new Uint8Array(N), isWood = m.g === 'wood';
    for (let i = 0; i < N; i++) { const a = c[i * 4 + 3] / 255, k = isWood ? .25 + .75 * a : 1; ao[i] = c[i * 4 + 3]; for (let j = 0; j < 3; j++) { P[i * 3 + j] = m.lo[j] + (m.hi[j] - m.lo[j]) * p[i * 3 + j] / 65535; const v = c[i * 4 + j] / 255; C[i * 3 + j] = v * v * k; } for (let j = 0; j < 2; j++) uv[i * 2 + j] = m.tl[j] + (m.th[j] - m.tl[j]) * t[i * 2 + j] / 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, B + m.nr, N * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1, true));
    g.setIndex(new THREE.BufferAttribute(m.w === 2 ? new Uint16Array(buf, B + m.i, m.ni) : new Uint32Array(buf, B + m.i, m.ni), 1)); g.computeBoundingSphere(); g.userData.shared = true; K.lods[m.lod].push({ g, k: m.g });
  }
  { // the feathers
    const F = H.plumes, n = F.n, p = new Uint16Array(buf, B + F.p, n * 3), d = new Int8Array(buf, B + F.d, n * 3), f = new Int8Array(buf, B + F.f, n * 3), s = new Uint8Array(buf, B + F.s, n * 2), c = new Uint8Array(buf, B + F.c, n * 4), k = new Uint8Array(buf, B + F.k, n * 2), I = new Float32Array(n * 16), C = new Float32Array(n * 3), A = new Float32Array(n * 4), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      Y.set(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]).normalize(); Z.set(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); const l = s[i * 2] / 255, w = s[i * 2 + 1] / 255, o = i * 16;
      I[o] = X.x * w; I[o + 1] = X.y * w; I[o + 2] = X.z * w; I[o + 4] = Y.x * l; I[o + 5] = Y.y * l; I[o + 6] = Y.z * l; I[o + 8] = Z.x * l; I[o + 9] = Z.y * l; I[o + 10] = Z.z * l; for (let j = 0; j < 3; j++) { I[o + 12 + j] = F.lo[j] + (F.hi[j] - F.lo[j]) * p[i * 3 + j] / 65535; const v = c[i * 4 + j] / 255; C[i * 3 + j] = v * v; } I[o + 15] = 1;
      A[i * 4] = k[i * 2]; A[i * 4 + 1] = k[i * 2 + 1] / 255; A[i * 4 + 2] = (i * .61803) % 1; A[i * 4 + 3] = c[i * 4 + 3] / 255;
    }
    // the long ones at the edge bend (two quads), the small ones of the field do not (one)
    const card = (rows, from, to) => { const g = new THREE.BufferGeometry(), x = [], nn = [], ix = []; for (let r = 0; r <= rows; r++) for (const u of [-.5, .5]) { x.push(u, r / rows, 0); nn.push(0, 0, 1); } for (let r = 0; r < rows; r++) { const a = r * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(x, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); g.setAttribute('aF', new THREE.InstancedBufferAttribute(A.subarray(from * 4, to * 4), 4)); g.userData.shared = true; return { g, n: to - from, im: new THREE.InstancedBufferAttribute(I.subarray(from * 16, to * 16), 16), ic: new THREE.InstancedBufferAttribute(C.subarray(from * 3, to * 3), 3) }; };
    K.plumes = [card(2, 0, F.edge), card(1, F.edge, n)]; K.plumes1 = [card(1, 0, Math.round(F.edge * .46))]; { const P = K.plumes1[0], a = P.im.array.slice(); for (let i = 0; i < a.length; i += 16) for (let j = 0; j < 3; j++) a[i + j] *= 1.6; P.im = new THREE.InstancedBufferAttribute(a, 16); } // the edge is stored shuffled, so any head of it is an even thinning
  }
  return K;
}
/** LOD by the height of the thing in the picture, not by distance: the cinema uses long lenses */
class ScreenLOD extends THREE.LOD {
  update(cam) { STAIN.value = G.pipeline?.grade?.duo ?? 0; const L = this.levels; if (L.length < 2) return; const e = this.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[13] + 3 - c[13], e[14] - c[14]) * Math.tan((cam.fov || 50) * Math.PI / 360) / .466, f = this.userData.force ?? (Q.get('litterlod') != null ? +Q.get('litterlod') : d < [14, 24, 32][G.quality ?? 1] ? 0 : d < 110 ? 1 : 2); this._currentLevel = f; for (let i = 0; i < L.length; i++) L[i].object.visible = i === f; }
}
const SPH = new THREE.Sphere(new THREE.Vector3(0, 3.6, 0), 6.6);
function fill(gr) {
  const K = kit; if (!K || gr.userData.filled) return gr; gr.userData.filled = true; const lod = new ScreenLOD(); lod.name = 'litter-lod';
  K.lods.forEach((list, q) => {
    const g = new THREE.Group(); for (const { g: geo, k } of list) { const m = new THREE.Mesh(geo, K.mats[k]); m.name = 'litter:' + k; m.castShadow = true; m.receiveShadow = true; g.add(m); }
    for (const P of q ? q < 2 ? K.plumes1 : [] : K.plumes) { const im = new THREE.InstancedMesh(P.g, K.mats.feather, 0); im.instanceMatrix = P.im; im.instanceColor = P.ic; im.count = P.n; im.boundingSphere = SPH; im.receiveShadow = true; im.castShadow = false; im.name = 'litter:feathers'; im.dispose = () => { }; g.add(im); }
    lod.addLevel(g, q); g.visible = q === 2;
  });
  gr.add(lod); gr.updateMatrixWorld(true); return gr;
}

/** Royal litter, travelling +Z, ground at y = 0. {grand: false} is a lord's, two thirds the size, two poles' worth of men */
export function litter(o = {}) {
  const gr = new THREE.Group(), grand = o.grand !== false, k = grand ? 1 : .68, seat = new THREE.Object3D(), B = []; gr.name = 'litter'; seat.position.set(0, 2.12 * k, -.31 * k); gr.add(seat);
  for (const z of grand ? [-5, -4.05, -3.45, -2.55, 2.55, 3.45, 4.05, 5] : [-3, -2.1, 2.1, 3]) for (const x of grand ? [-2.3, -1.05, 1.05, 2.3] : [-.72, .72]) B.push({ x: x + (B.length + (B.length >> 2) & 1 ? .17 : -.17) * k, z }); if (grand) for (const z of [-1.2, 0, 1.2]) for (const x of [-1.05, 1.05]) B.push({ x: x * .84, z, under: true }); // the pole lies on a shoulder, not on a head
  Object.assign(gr.userData, { seat, seatY: seat.position.y, bearers: B, poleY: 1.42 * k, platform: { w: 2.5 * k, d: 3.1 * k, y: 1.65 * k }, colliders: [] });
  const put = () => { fill(gr); if (!grand) gr.getObjectByName('litter-lod')?.scale.setScalar(k); return gr; }; gr.userData.ready = kit ? Promise.resolve(put()) : preloadLitter().then(put); return live(gr, o);
}

// ?demo=world/litter&view=front|throne|low|side|back|q|plate|feather|far|mid&light=back|edge|noon&litterbin=_hood&litterlod=0&man=1&bear=1&wind=1
export async function demo(GG, q) {
  const { light } = await import('../chars/sapa.js'), fl = new THREE.Mesh(new THREE.CircleGeometry(600, 64).rotateX(-Math.PI / 2), M('flagstone')); fl.receiveShadow = true; GG.scene.add(fl); await preloadLitter(); const g = litter({ grand: true }); GG.scene.add(g); g.updateMatrixWorld(true); GG.litterDemo = g; let h = null, cr = null;
  if (q.get('man') !== '0') { const { createHuman, preloadHumans } = await import('../chars/human.js'), { CAST } = await import('../chars/cast.js'); await preloadHumans(['atahualpa']); h = createHuman({ ...CAST.atahualpa.human }); GG.scene.add(h.root); h.anim.setStance('sit', { seat: .42 }); g.userData.seat.getWorldPosition(h.root.position); (GG.actors ||= []).push({ human: h, anchor: g.userData.seat, pos: h.root.position, root: h.root, update() { } }); }
  if (q.get('bear')) { try { cr = GG.crowd.add({ kind: 'inca_noble', positions: g.userData.bearers.map(b => ({ x: b.x, z: b.z, yaw: 0 })), anim: 'carry', ground: () => 0, seed: 77, drill: 1, weapon: 'none', livery: 'lord' }); } catch (e) { console.warn(e.message); } }
  const V = { front: [[0, 1.2, 17], [0, 3.1, 0], 30], throne: [[0, 1.5, 6.2], [0, 2.9, -.3], 38], low: [[1.6, .7, 5.2], [0, 3.6, -.4], 52], q: [[6.5, 1.7, 9.5], [0, 2.9, 0], 38], side: [[14, 1.8, 1], [0, 3, 0], 32], back: [[-4, 1.4, -13], [0, 3.1, 0], 34], plate: [[2.0, 2.9, 1.1], [1.0, 3.0, -1.0], 40], feather: [[1.9, 4.6, .9], [1.55, 4.4, -1.1], 34], close: [[.9, 2.5, 2.9], [0, 2.75, -.5], 40], deck: [[-1.9, 2.5, 3.0], [0, 1.8, .3], 42], hand: [[3.4, 1.9, 3.4], [1.0, 1.5, 1.6], 36], mid: [[3, 1.7, 30], [0, 3, 0], 22], far: [[10, 2, 300], [0, 3.5, 0], 10] }, v = (V[q.get('view')] || V.front), c = GG.camera;
  light(q.get('light') || 'edge', 0); if (q.get('wind')) U.wind.value.set(+q.get('wind'), .4); c.position.set(...v[0]); c.fov = v[2]; c.updateProjectionMatrix(); c.lookAt(...v[1]); GG.litterView = (n, lt) => { const w = V[n]; window.__cam = [...w[0], ...w[1], w[2]]; if (lt) light(lt, 0); }; GG.demoTick = dt => h?.update(dt);
}
