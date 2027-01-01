// Companies and armies out of the same scanned people, instanced. One documented entry:
//
//   const A = await createHeroCrowd({ model: 'soldier' | 'guard', max: 400, clips: ['idle', 'walk', 'run', 'bow'] , role: 'rodelero' });
//   const i = A.add({ x, y, z, yaw, seed, clip: 'walk', phase: 0..1, rate: 1, scale: 1 });      // seed alone decides skin, hair, dye, wear, size
//   A.set(i, { x, y, z, yaw, clip, phase, rate, visible });   A.update(dt);   A.dispose();       // call update once per frame before rendering
//
// arms: { R: 'sword', L: 'rodela' } puts things in their hands (one crowd per set of arms).  lim: [metres of the 20k mesh, of the 5k mesh].
// Faces and headgear differ too: heads.js gives every model six heads, the seed picks one (or head: 0..5).
// A.root is added to the scene by you. Poses are baked once from the real animator (so the army moves like the heroes), kept in one float texture, and skinned on the GPU.
// Three meshes per model: under 8 m the 20k one, under 26 m the 5k one, beyond that 1.6k. People who speak or fight should be createHuman() actors; swap one in by A.set(i, {visible: false}).
// chars/crowd.js hands its nearest soldiers to this through hero/near.js, so nobody in arm's reach is a low figure.
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { loadHero, heroData, partGeo } from './asset.js';
import { heroMaterial } from './material.js';
import { createHero } from './hero.js';
import { createWeapon } from '../weapons.js';
import { ROLES } from './roster.js';
import { lookFor } from './vary.js';
import { headsOf, N_HEADS, TW } from './heads.js';
import { loadHmz } from '../body/load.js';
const FR = 32, PARS = `
uniform highp sampler2D uBones; attribute vec4 aClip; attribute vec4 skinIndex; attribute vec4 skinWeight; uniform float uT; uniform float uBn; uniform highp sampler2D uHeads; uniform int uHeadRows;
vec4 hHead() { int h = int(aClip.w + .5); return texelFetch(uHeads, ivec2(gl_VertexID % ${TW}, gl_VertexID / ${TW} + h * uHeadRows), 0); }
mat4 hBone(float b, float row) { ivec2 p = ivec2(int(b) * 4, int(row)); return mat4(texelFetch(uBones, p, 0), texelFetch(uBones, p + ivec2(1, 0), 0), texelFetch(uBones, p + ivec2(2, 0), 0), texelFetch(uBones, p + ivec2(3, 0), 0)); }
mat4 hSkin(float row) { return hBone(skinIndex.x, row) * skinWeight.x + hBone(skinIndex.y, row) * skinWeight.y + hBone(skinIndex.z, row) * skinWeight.z + hBone(skinIndex.w, row) * skinWeight.w; }
mat4 hPose() { float f = fract(aClip.y + uT * aClip.z) * ${FR}., a = floor(f), b = mod(a + 1., ${FR}.); return hSkin(aClip.x + a) * (1. - (f - a)) + hSkin(aClip.x + b) * (f - a); }
`;
function pose(s, u, normals) { Object.assign(s.uniforms, u); s.vertexShader = PARS + s.vertexShader.replace('#include <beginnormal_vertex>', 'mat4 hM = hPose();\n#include <beginnormal_vertex>\nobjectNormal = mat3(hM) * objectNormal;').replace('#include <begin_vertex>', (normals ? '' : 'mat4 hM = hPose();\n') + '#include <begin_vertex>\nvec4 hH = hHead(); transformed = hH.w > .5 ? (hM * vec4(transformed + hH.xyz, 1.)).xyz : vec3(0., -999., 0.);'); }
const WALK = { idle: 0, walk: 1.35, march: 1.35, jog: 2.6, run: 4.2 };
/** run the real animator through one loop of every clip -> rows of bone matrices */
async function bake(model, clips, arms, step = async () => {}) {
  const A = await import('../anim.js'), h = createHero({ model, seed: 3, height: 1.7, idle: 'hang' }), sk = h.skeleton, n = sk.bones.length, D = new Float32Array(n * 16 * FR * clips.length), info = {}, held = []; h.root.visible = false; /* a far camera must not thin out the poses */ for (const q of ['R', 'L']) if (arms?.[q]) held.push({ w: h.equip(q, arms[q]), kind: arms[q], M: [] }); for (let k = 0; held.length && k < 60; k++) { h.anim.update(1 / 60); h.update(1 / 60); } h.root.updateMatrixWorld(true); let row = 0; h.auto = false;
  for (const c of clips) {
    const s = WALK[c], def = A.CLIPS[c]; let dur = s ? 1 / A.gaitInfo(s).f : def ? def.dur : 4; if (s != null) { for (let k = 0; k < 90; k++) { h.anim.setLocomotion(s, 0, true); h.anim.update(1 / 60); } if (s) for (let k = 0; k < 400 && h.anim.phase > .03; k++) h.anim.update(1 / 240); } else h.anim.play(c);
    for (let f = 0; f < FR; f++) { h.update(1e-4); h.root.position.set(0, h.root.position.y, 0); h.root.updateMatrixWorld(true); sk.update(); D.set(sk.boneMatrices.subarray(0, n * 16), (row + f) * n * 16); for (const e of held) e.M.push(e.w.matrixWorld.clone()); h.anim.update(dur / FR); } info[c] = { row, dur }; row += FR; h.anim.stop?.(0); h.anim.setLocomotion(0); await step();
  }
  held.forEach(e => { e.w = null; }); h.dispose(); const t = new THREE.DataTexture(D, n * 4, row, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return { t, info, n, held };
}
const baked = new Map();
export async function createHeroCrowd(o) {
  const { model = 'soldier', max = 300, clips = ['idle', 'walk', 'run'] } = o, role = { m: model, squad: 1, ...(ROLES[o.role] || {}) }; if (!await loadHero(model)) return null; if (['soldier', 'guard'].includes(model)) await loadHmz('hero/' + model + '_kit').catch(() => null); const key = [model, clips, o.arms?.R, o.arms?.L].join(); if (!baked.has(key)) baked.set(key, await bake(model, clips, o.arms, o.step)); const P = baked.get(key), H = heroData(model), k = 1;
  const root = new THREE.Group(); root.name = 'heroes:' + model; const U = { uBones: { value: P.t }, uT: { value: 0 }, uBn: { value: P.n } }, L = [1, 2, 3].map(q => { const p = H.parts.find(e => e.lod === q && !e.opt); return make(headsOf(model, p.name), q); }), N = []; let n = 0; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), V = new THREE.Vector3(), FRU = new THREE.Frustum(), SP = new THREE.Sphere(new THREE.Vector3(), 1.3);
  function make(hd, q) {
    const src = hd.g, UH = { ...U, uHeads: { value: hd.t }, uHeadRows: { value: hd.rows } }, g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'aMat']) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index); const m = heroMaterial({ model, map: 'b', still: true }), pre = m.onBeforeCompile, ck = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { pre.call(m, s, r); pose(s, UH, true); }; m.customProgramCacheKey = () => ck.call(m) + 'heroI';
    const I = new THREE.InstancedMesh(g, m, max), at = (nm, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nm, a); return a; }; I.aClip = at('aClip', 4); I.aTint = at('aTint', 4); I.aTint2 = at('aTint2', 4); I.frustumCulled = false; I.castShadow = q < 3; I.receiveShadow = true; I.count = 0;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => pose(s, UH, false); d.customProgramCacheKey = () => 'heroID'; I.customDepthMaterial = d; root.add(I); return I;
  }
  // what they carry: one instanced mesh per piece, put in the hand with the grip matrices that were baked beside the pose
  const arms = P.held.map(e => { const w = createWeapon(e.kind), M = []; w.updateMatrixWorld(true); w.traverse(c => { if (!c.isMesh) return; const I = new THREE.InstancedMesh(c.geometry, c.material, max); I.frustumCulled = false; I.castShadow = true; I.receiveShadow = true; I.count = 0; M.push([I, w.matrixWorld.clone().invert().multiply(c.matrixWorld)]); root.add(I); }); return { e, M }; }), MA = new THREE.Matrix4(), MB = new THREE.Matrix4();
  if (role.plain || o.plain) for (const I of L) { const m = I.material, ck = m.customProgramCacheKey; m.defines = { ...m.defines, HERO_LIV: '' }; m.customProgramCacheKey = () => ck.call(m) + 'L'; m.userData.u.uPlain.value = o.plain ?? role.plain; }
  const api = {
    root, max, U, clear() { n = 0; }, get count() { return n; },
    add(e = {}) { if (n >= max) return -1; const s = e.seed ?? n + 1, lk = lookFor(role, s); N[n] = { x: 0, y: 0, z: 0, yaw: 0, clip: clips[0], phase: (s * .618) % 1, rate: .94 + .12 * ((s * .37) % 1), scale: 1, visible: true, ...e, h: (H.height / 1.7) * (lk.heightK || 1), skin: lk.skinT || [1, 1, 1], dye: lk.dye || [1, 1, 1, 0], wear: lk.wear || 0, head: e.head ?? (s * 7 + (s * .618 * 6 | 0)) % N_HEADS }; return n++; },
    set(i, e) { Object.assign(N[i], e); },
    update(dt) {
      U.uT.value += dt; const cam = G.camera, z = Math.tan(cam.fov * Math.PI / 360) / .466; cam.updateMatrixWorld(); FRU.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let na = 0; const c = [0, 0, 0], lim = o.lim || (G.quality === 0 ? [5, 18] : [8, 26]);
      for (let i = 0; i < n; i++) { const e = N[i]; if (!e.visible) continue; V.set(e.x, e.y, e.z); const d = V.distanceTo(cam.position) * z; SP.center.set(e.x, e.y + .9, e.z); SP.radius = d < 25 ? 7 : 1.3; if (!FRU.intersectsSphere(SP)) continue; const q = d < lim[0] ? 0 : d < lim[1] ? 1 : 2, I = L[q], j = c[q]++, f = P.info[e.clip] || P.info[clips[0]], s = e.h * e.scale; M4.compose(V, Q.setFromAxisAngle(UP, e.yaw), S.set(s, s, s)); I.setMatrixAt(j, M4); I.aClip.setXYZW(j, f.row, e.phase, e.rate / f.dur, e.head); I.aTint.setXYZW(j, ...e.dye); I.aTint2.setXYZW(j, ...e.skin, e.wear);
        if (arms.length && d < 45) { const t = ((e.phase + U.uT.value * e.rate / f.dur) % 1 + 1) % 1 * FR | 0; for (const a of arms) { MA.multiplyMatrices(M4, a.e.M[f.row + Math.min(t, FR - 1)]); for (const [I2, m] of a.M) I2.setMatrixAt(na, MB.multiplyMatrices(MA, m)); } na++; } }
      for (const a of arms) for (const [I] of a.M) { I.count = na; I.visible = na > 0; if (na) I.instanceMatrix.needsUpdate = true; }
      L.forEach((I, q) => { I.count = c[q]; I.visible = c[q] > 0; if (c[q]) { I.instanceMatrix.needsUpdate = I.aClip.needsUpdate = I.aTint.needsUpdate = I.aTint2.needsUpdate = true; } });
    },
    dispose() { root.parent?.remove(root); for (const a of arms) for (const [I] of a.M) I.dispose(); for (const I of L) { I.material.dispose(); I.customDepthMaterial.dispose(); I.dispose(); } },
  };
  return api;
}
