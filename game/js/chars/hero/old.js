// The old Marquis of 1541: Pizarro's own generated head and hands (model 'pizarro', aged) above and inside a sewn gown of the sculpted wardrobe. One skeleton, one animation, two sets of meshes.
// The sculpted body is made without skin (`graft` in body/human.js); the head and the hands hang on its bones with the hero's own bind pose, so nothing is resampled and the face is the face of 1532.
import * as THREE from 'three';
import { createBody } from '../body/skeleton.js';
import { createHuman as sculpted, shadowProxy } from '../body/human.js';
import { eyeMaterial, eyeGeo } from '../body/skin.js';
import { get, loadTex } from '../body/load.js';
import { heroData, heroReady, partGeo } from './asset.js';
import { heroMaterial } from './material.js';
import { EXPRS } from './hero.js';
const MODEL = 'pizarro', UVBOX = [0.20885, 0.18180, 0.78972, 0.62038]; // u0 v0 u1 v1 of the face map inside the sculpted people's skin atlas (v down), printed by hero_face.py
export const OLD = { model: MODEL, sheet: 'skin_eu_old.webp', relief: 'skinn_old.webp' };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, geos = new Map();
/** twenty years of weight loss, in the model's bind space: hollow cheeks and temples, a thin neck, jowls, a longer nose and ears. e: middle of the eyes */
function age(e, x, y, z, o) {
  const X = x - e[0], a = Math.abs(X), s = Math.sign(X), Y = y - e[1], Z = z - e[2], g = (cx, cy, cz, rx, ry, rz) => Math.exp(-.5 * (((a - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 + ((Z - cz) / rz) ** 2));
  const ck = g(.047, -.058, -.018, .016, .019, .026), tp = g(.066, .030, -.030, .016, .020, .026), jw = g(.046, -.098, -.020, .015, .010, .022), eb = g(.030, -.016, .006, .012, .006, .012), nt = g(0, -.046, .026, .010, .010, .016), ear = g(.082, -.045, -.088, .012, .016, .020), nk = ss(-.125, -.150, Y) * ss(-.02, -.05, Z);
  o[0] = s * (-.0105 * ck - .0070 * tp + .0018 * jw + .001 * ear) - X * .09 * nk; o[1] = -.0026 * jw - .0036 * nt - .005 * ear + .0006 * eb; o[2] = -.0052 * ck - .0022 * tp + .0012 * eb - .0008 * nt;
}
/** head, beard and hands of one part, aged: shares everything with the part except the index and the moved positions */
function cut(H, p) {
  let r = geos.get(p.name); if (r) return r; const g = partGeo(MODEL, p.name, { cheek: -.5, jawW: -.35 }), P0 = g.attributes.position.array, n = P0.length / 3, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, m = g.attributes.aMat.array, B = H.bones, hd = B.map(b => /^(head|jaw|eye|neck)/.test(b)), hn = B.map(b => /^(hand|wr|th\d|ix|md|rg|pk)/.test(b)), fa = B.map(b => /^fore/.test(b)), e = H.joints.eyeL.map((v, i) => (v + H.joints.eyeR[i]) / 2), keep = new Uint8Array(n), whole = /^(face|teeth|rim)/.test(p.name), w = { L: H.bind.handL.slice(9), R: H.bind.handR.slice(9) };
  for (let i = 0; i < n; i++) { let a = 0, b = 0, f = 0; for (let k = 0; k < 4; k++) { const q = sw[i * 4 + k] / 255, j = si[i * 4 + k]; if (hd[j]) a += q; else if (hn[j]) b += q; else if (fa[j]) f += q; } const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2], c = w[x > 0 ? 'L' : 'R']; if (whole || (a > .4 && (m[i * 4] + m[i * 4 + 1] > 110 || y > e[1] - .10))) keep[i] = 1; else if (b + f > .6 && (b > .5 || Math.hypot(x - c[0], y - c[1], z - c[2]) < .075)) keep[i] = 2; }
  const ix = g.index.array, o = []; for (let i = 0; i < ix.length; i += 3) if (keep[ix[i]] && keep[ix[i + 1]] && keep[ix[i + 2]]) o.push(ix[i], ix[i + 1], ix[i + 2]);
  r = new THREE.BufferGeometry(); for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.userData = g.userData; if (g.morphAttributes.position) { r.morphTargetsRelative = true; r.morphAttributes.position = g.morphAttributes.position; }
  const P = P0.slice(), N0 = g.attributes.normal, K = N0.itemSize, N = N0.array.slice(), d = [0, 0, 0], q = [0, 0, 0], h = .001; if (p.name !== 'teeth') for (let i = 0; i < n; i++) if (keep[i] === 1) { const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2]; age(e, x, y, z, d); for (let k = 0; k < 3; k++) P[i * 3 + k] += d[k]; if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 2e-5) continue; const v = [N[i * K], N[i * K + 1], N[i * K + 2]], t = [0, 0, 0]; for (let k = 0; k < 3; k++) { age(e, x + (k === 0) * h, y + (k === 1) * h, z + (k === 2) * h, q); t[k] = v[k] - ((q[0] - d[0]) * v[0] + (q[1] - d[1]) * v[1] + (q[2] - d[2]) * v[2]) / h; } const l = Math.hypot(...t), s = Math.hypot(...v) / l; for (let k = 0; k < 3; k++) N[i * K + k] = Math.round(t[k] * s); }
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); const na = new THREE.BufferAttribute(N, K, true); r.setAttribute('normal', na); r.setIndex(o); geos.set(p.name, r); return r;
}
/** the scan has a collar where an open gown shows a throat: a lean neck in the colour of his own hand */
let throat = null; function neckOf(H) {
  if (throat) return throat; const g = partGeo(MODEL, 'l2'), m = g.attributes.aMat.array, P = g.attributes.position.array, U = g.attributes.uv.array, e = H.joints.eyeL.map((v, i) => (v + H.joints.eyeR[i]) / 2), c = H.bind.handL, B = H.bones, nk = B.indexOf('neck'), hd = B.indexOf('head'), ch = B.indexOf('chest'); let best = 0, bd = 9; for (let i = 0; i < P.length / 3; i++) { const d = Math.hypot(P[i * 3] - c[9], P[i * 3 + 1] - c[10] + .05, P[i * 3 + 2] - c[11]) + (255 - m[i * 4]) * .01; if (d < bd) { bd = d; best = i; } }
  const A = 28, R = 9, p = [], u = [], si = [], sw = [], mt = [], ix = []; for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const t = r / (R - 1), q = a / A * Math.PI * 2, s = Math.sin(q), k = Math.cos(q), y = e[1] - .105 - .125 * t, z = e[2] - .100 - .022 * t, cord = .0035 * Math.exp(-(((Math.abs(q > Math.PI ? q - 2 * Math.PI : q) - .55 + .25 * t) / .13) ** 2)), apple = .006 * Math.exp(-((t - .42) / .14) ** 2) * Math.max(0, k) ** 24, w = .052 + .012 * t * t; p.push(e[0] + s * (w + cord), y, z + k * (w * 1.04 + cord + apple)); u.push(U[best * 2], U[best * 2 + 1]); si.push(nk, hd, ch, 0); const h = Math.max(0, .75 - 1.5 * t), b = Math.max(0, t - .7) * 1.5; sw.push((1 - h - b) * 255, h * 255, b * 255, 0); mt.push(255, 0, 0, 90); if (r < R - 1) { const a1 = (a + 1) % A, i = r * A; ix.push(i + a, i + A + a, i + a1, i + a1, i + A + a, i + A + a1); } }
  throat = new THREE.BufferGeometry(); const S = (n, d, k, o) => throat.setAttribute(n, new THREE.BufferAttribute(d, k, o)); S('position', new Float32Array(p), 3); S('uv', new U.constructor(u), 2, true); S('skinIndex', new Uint8Array(si), 4); S('skinWeight', new Uint8Array(sw), 4, true); S('aMat', new Uint8Array(mt), 4, true); throat.setIndex(ix); throat.computeVertexNormals(); return throat;
}
let eyes = null;
/** spec: what body/human.js takes for this person, without hair and beard. Null while the hero model is not there */
export function createOld(spec, o = {}) {
  const H = heroData(MODEL); if (!H || !heroReady(MODEL)) return null; const h = sculpted({ ...spec, hair: null, beard: null, graft: 1 }), B = h.bones, k = h.height / 1.7, R = createBody(H, H.joints, h.height), names = R.skeleton.bones.map(b => b.name), skel = new THREE.Skeleton(names.map(n => B[n]), R.skeleton.boneInverses), root = h.root, mine = [], mats = {}, W = h.face.weights, I = (EX => EXPRS.map(n => EX.indexOf(n)))(Object.keys(get('human').expr));
  for (const n of ['jaw', 'eyeL', 'eyeR']) { B[n].position.copy(R.bones[n].userData.rest); B[n].userData.rest = R.bones[n].userData.rest.clone(); }
  const matOf = p => mats[p.map] ||= (() => { const m = heroMaterial({ model: MODEL, map: p.map, double: p.map === 'b' }), u = m.userData.u, [a, b, c, d] = UVBOX, q = .004 / .992; u.uAge.value = o.age ?? 1; u.uHero.value = .8; u.uOldN.value = get(OLD.relief); u.uOldC.value = get(OLD.sheet); u.uOldM.value.set(a - q * (c - a), 1 - b + q * (d - b), (c - a) / .992, (b - d) / .992); return m; })();
  let lod = -1, near = null; const add = (m, n) => { m.name = n; m.bind(skel, R.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.6 * k); m.computeBoundingSphere = () => {}; root.add(m); mine.push(m); return m; };
  function setLod(q) {
    if (q === lod) return; lod = q; near = null; for (const m of mine) root.remove(m); mine.length = 0; for (const p of H.parts) if (p.lod === q && !p.opt) { const m = add(new THREE.SkinnedMesh(cut(H, p), matOf(p)), 'old_' + p.name); m.receiveShadow = true; m.castShadow = q > 1; if (m.geometry.morphAttributes.position) m.updateMorphTargets(); }
    { const m = add(new THREE.SkinnedMesh(neckOf(H), matOf({ map: 'b' })), 'old_neck'); m.receiveShadow = true; }
    if (q < 2) add(shadowProxy(cut(H, H.parts.find(p => p.lod === 2 && !p.opt))), 'shadow');
    if (q === 0) { const m = add(new THREE.SkinnedMesh(eyes ||= eyeGeo({ joints: H.joints, eyeR: H.eyeR }, .47, H.bones, 28, 20), mats.eye ||= eyeMaterial({ iris: '#5c6a64', iris2: '#7c8a84', irisR: .46, pupil: .34, red: .55, wet: 1, sclera: '#ab9c8c' })), 'eyes'); mats.eye.userData.u.uLids.value.set(H.lids[0] + .06, H.lids[1] - .10); m.receiveShadow = true; }
  }
  const update = h.update.bind(h), dispose = h.dispose.bind(h), set = h.setLod, flash = h.flash.bind(h); let fl = 0;
  h.update = dt => { update(dt); const q = h.lod; if (q !== lod) setLod(Math.max(0, q)); if (fl > 0 && (fl -= dt) <= 0) for (const n of ['f', 'b']) mats[n]?.userData.u.uFlash.value.setRGB(0, 0, 0); if (lod < 2) { const s = h._meshes.find(m => m.name === 'shadow'), c = !!s && !s.castShadow; if (c !== near) { near = c; for (const m of mine) if (m.name !== 'eyes') m.castShadow = m.name === 'shadow' ? !c : c; } } if (!lod) for (const m of mine) { const N = m.geometry.userData.morphs; if (N && m.morphTargetInfluences) for (let i = 0; i < N.length; i++) m.morphTargetInfluences[i] = W[I[EXPRS.indexOf(N[i])]] || 0; } };
  h.flash = (c = '#ffffff', dur = .12) => { flash(c, dur); fl = dur; for (const n of ['f', 'b']) mats[n]?.userData.u.uFlash.value.set(c).multiplyScalar(.8); };
  h.setLod = q => { set(q); setLod(Math.max(0, h.lod)); }; h.dispose = () => { dispose(); for (const m of mine) root.remove(m); mine.length = 0; for (const n in mats) mats[n].dispose(); skel.dispose(); R.skeleton.dispose(); }; h.hero = 'pizarro_old'; setLod(Math.max(0, h.lod)); return h;
}
/** the skin sheets his face borrows its furrows from */
export const preloadOld = () => Promise.all([loadTex(OLD.sheet, true, { aniso: 8 }), loadTex(OLD.relief, false, { aniso: 8 })]);
