// createHuman for the sculpted people: same signature as chars/human.js. Assets must be in memory first: await preloadHumans(ids). Guide for everyone who adds people, hair or clothes: docs/CHARACTERS.md
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { createAnimator } from '../anim.js';
import { createWeapon } from '../weapons.js';
import { loadHmz, loadTex, loadImage, get, sampler } from './load.js';
import { createBody } from './skeleton.js';
import { human, shapeOf, skinGeo, addExpressions, follow, packW } from './shape.js';
import { skinMaterial, eyeMaterial, eyeGeo, hairMaterial, hairDepth, MEAN } from './skin.js';
import { loadFabrics, clothGeo, clothMaterial, hideOf, nearEdge } from './cloth.js';
import { createFace } from './face.js';
import { weaponShadow } from './weapon_lod.js';
import { PEOPLE, person } from './people.js';
const C = c => new THREE.Color(c), looks = new Map(), LOD = [0, 1, 2], nameOf = e => Array.isArray(e) ? e[0] : e, optsOf = e => Array.isArray(e) ? e[1] || {} : {};
// ------------------------------------------------------------------ assets
const assetsOf = s => ({ hmz: ['human', ...(s.outfit || []).map(e => 'g_' + nameOf(e)), ...(s.hat ? ['g_' + nameOf(s.hat)] : []), ...(s.hair?.style ? ['h_' + s.hair.style] : []), ...(s.beard?.style ? ['h_' + s.beard.style] : [])], sheet: s.skin.sheet, relief: s.skin.relief });
const BUILD = 2500;
/** loads what these people need. ids: names in PEOPLE or specs. onStep(0..1). Resolves when createHuman can be called for them */
export async function preloadHumans(ids, lods = [1, 0], onStep) {
  if (typeof lods === 'function') { onStep = lods; lods = [1, 0]; } ids ||= Object.keys(PEOPLE).filter(i => PEOPLE[i].preload !== false);
  const specs = ids.flatMap(i => { const id = typeof i === 'string' ? i : i.person, n = PEOPLE[id]?.vary ? PEOPLE[id].variants || 6 : 1; return Array.from({ length: n }, (_, k) => person(i, k + 1)); }).filter(Boolean), hm = new Set(['human', 'g_unku_plain']), sheets = new Set(), rel = new Set(); for (const s of specs) { const a = assetsOf(s); a.hmz.forEach(n => hm.add(n)); sheets.add(a.sheet); rel.add(a.relief); }
  let n = 0; const jobs = [loadFabrics(), loadTex('brows.webp'), loadTex('mask.webp'), loadHmz('light'), loadTex('skinp.webp', false, { aniso: 8, repeat: true }), loadTex('hair.webp', false, { aniso: 8 }), ...[...sheets].flatMap(s => [loadTex('skin_' + s + '.webp', true, { aniso: 8 }), loadImage('skin_' + s + '.webp')]), ...[...rel].map(s => loadTex('skinn_' + s + '.webp', false, { aniso: 8 })), ...[...hm].map(loadHmz)], total = jobs.length + specs.length * lods.length;
  await Promise.all(jobs.map(j => j.then(() => onStep?.(++n / total), () => onStep?.(++n / total)))); const t0 = performance.now(); let tick = t0; // geometry ahead of time, but never more than BUILD ms of it: the rest is made when its owner first shows up (a few ms each)
  for (const q of lods) for (const s of specs) { if (performance.now() - t0 < BUILD) geoOf(lookOf(s), q); onStep?.(++n / total); if (performance.now() - tick > 40) { await new Promise(r => setTimeout(r, 0)); tick = performance.now(); } }
}
/** is everything this spec needs in memory? */
const have = s => { const a = assetsOf(s); return get('human') && get('hair.webp') && get('skinp.webp') && get('brows.webp') && get('mask.webp') && get('fabrics') && a.hmz.every(get) && get('skin_' + a.sheet + '.webp') && get('skinn_' + a.relief + '.webp'); };
// ------------------------------------------------------------------ geometry, shared by everyone with the same spec
function lookOf(s) { const k = JSON.stringify(s); let L = looks.get(k); if (!L) looks.set(k, L = { s, S: shapeOf(s), lod: [], lids: null }); return L; }
/** an outfit that is missing or still being sewn never leaves anyone undressed: unless something is worn over both breast and loins they get the plain tunic */
function decent(o) { const B = human(), A = get('g_unku_plain'); if (!A) return o; let up = 0, lo = 0; for (const p of o) { const id = p.asset.a.g0_id; if (!id || p.asset === A) { if (p.asset === A) return o; continue; } for (let i = 0; i < id.length; i += 3) { const y = B.P[id[i] * 3 + 1], x = Math.abs(B.P[id[i] * 3]), z = B.P[id[i] * 3 + 2]; if (x < .1 && z > 0) { if (y > 1.14 && y < 1.3) up++; else if (y > .82 && y < .93) lo++; } } } if (up < 30 || lo < 12) o.unshift({ asset: A, opts: {} }); return o; }
function piecesOf(s) { return decent(pieces_(s)).sort((a, b) => a.asset.layer - b.asset.layer); }
function pieces_(s) { const o = []; for (const e of [...(s.outfit || []), ...(s.hat ? [s.hat] : [])]) { const A = get('g_' + nameOf(e)); if (A) o.push({ name: nameOf(e), asset: A, opts: optsOf(e) }); else console.warn('people: garment not loaded', nameOf(e)); } return o.sort((a, b) => a.asset.layer - b.asset.layer); }
function bound(id, bw) { const a = human().a, n = id.length / 3, wi = new Uint8Array(n * 4), ww = new Uint8Array(n * 4), m = new Map(); for (let i = 0; i < n; i++) { m.clear(); for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) { const q = a.ww[id[i * 3 + j] * 4 + k] * bw[i * 3 + j]; if (q) { const b = a.wi[id[i * 3 + j] * 4 + k]; m.set(b, (m.get(b) || 0) + q); } } packW(m, wi, ww, i); } return [wi, ww]; }
function at(S, id, bw, of) { const P = new Float32Array(id.length); if (of) P.set(of); for (let i = 0; i < id.length / 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) P[i * 3 + k] += S.V[id[i * 3 + j] * 3 + k] * bw[i * 3 + j]; return P; }
function norms(P, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex([...ix]); g.computeVertexNormals(); return g.attributes.normal.array; }
function mouth(S) { // teeth and tongue ride in the clothing mesh: same draw call, own colours
  const a = human().a, P = at(S, a.th_id, a.th_bw, a.th_of), n = P.length / 3, [wi, ww] = bound(a.th_id, a.th_bw), co = new Float32Array(n * 3), c = C('#fff'); for (let i = 0; i < n; i++) { c.setRGB(a.th_co[i * 3] / 255 * .84, a.th_co[i * 3 + 1] / 255 * .76, a.th_co[i * 3 + 2] / 255 * .66, THREE.SRGBColorSpace); co.set([c.r * .7, c.g * .7, c.b * .7], i * 3); }
  const tn = a.tg_id.length, tid = new Uint16Array(tn * 3), tb = new Float32Array(tn * 3); for (let i = 0; i < tn; i++) { tid[i * 3] = tid[i * 3 + 1] = tid[i * 3 + 2] = a.tg_id[i]; tb[i * 3] = 1; } const TP = at(S, tid, tb), [ti, tw] = bound(tid, tb), tc = new Float32Array(tn * 3); c.set('#8c3f3a'); for (let i = 0; i < tn; i++) tc.set([c.r, c.g, c.b], i * 3);
  return [{ n, P, N: norms(P, a.th_ix), C: co, wi, ww, ix: a.th_ix, fabric: 'eye', ao: new Uint8Array(n).fill(70) }, { n: tn, P: TP, N: norms(TP, a.tg_ix), C: tc, wi: ti, ww: tw, ix: a.tg_ix, fabric: 'eye', ao: new Uint8Array(tn).fill(50) }];
}
function farEyes(S, s, seg, ring) { const g = eyeGeo(S, .47, human().H.bones, seg, ring), e = g.attributes.aEye.array, n = e.length / 4, co = new Float32Array(n * 3), ir = C(s.eyes?.iris || '#4a2c16'), w = C('#b9aca0'); for (let i = 0; i < n; i++) { const r = Math.hypot(e[i * 4], e[i * 4 + 1]), c = r < .2 ? [.01, .008, .008] : r < .5 ? [ir.r * .8, ir.g * .8, ir.b * .8] : [w.r * .55, w.g * .52, w.b * .5]; co.set(c, i * 3); } return { n, P: g.attributes.position.array, N: g.attributes.normal.array, C: co, wi: g.attributes.skinIndex.array, ww: g.attributes.skinWeight.array, ix: g.index.array, fabric: 'eye' }; }
/** undoes the packing of save_hair (glib.py): one record per card edge pair, positions as steps in byte planes, indices as steps */
function unpackHair(A, q) { const p = 'g' + q + '_', a = A.a, K = A['x' + q]; if (K) return K; const b = a[p + 'pk'], n = b.length / 6, m = n / 2, v = (c, i) => (b[c * n + i] | b[3 * n + c * n + i] << 8) << 16 >> 16, P = new Float32Array(n * 3), id = new Uint16Array(n * 3), bw = new Float32Array(n * 3), co = new Uint8Array(n * 4); for (let c = 0; c < 3; c++) { let x = 0; for (let i = 0; i < m; i++) { x = (x + v(c, i)) << 16 >> 16; P[i * 6 + c] = x * A.posScale; P[i * 6 + 3 + c] = (x + v(c, m + i)) * A.posScale; } } for (let i = 0; i < m; i++) for (let e = 0; e < 2; e++) { const o = i * 2 + e; for (let c = 0; c < 3; c++) { id[o * 3 + c] = a[p + 'id'][i * 3 + c]; bw[o * 3 + c] = a[p + 'bw'][i * 3 + c] / 255; } for (let c = 0; c < 4; c++) co[o * 4 + c] = a[p + 'co'][i * 4 + c]; } const d = a[p + 'di'], ix = new Uint16Array(d.length); for (let i = 0, x = 0; i < d.length; i++) ix[i] = x = (x + d[i]) & 65535; const [wi, ww] = bound(id, bw); return A['x' + q] = { n, P, id, bw, co, ix, wi, ww, uv: a[p + 'uv'] }; }
/** hair asset -> refitted arrays at a detail level; roots under a hat are dropped */
function hairOf(S, A, q, color, color2, hide, seed = 1) {
  const { n, P: P0, id, bw, co: t, ix: ix0, wi, ww, uv } = unpackHair(A, Math.min(q, A.lods - 1));
  let P = follow(P0, id, bw, S.D); if (A.ref) P = follow(P, id, bw, shapeOf(A.ref).D, -1); let ix = ix0; if (hide && !A.over) { const o = [], h = i => hide[id[i * 3]] + hide[id[i * 3 + 1]] + hide[id[i * 3 + 2]] > 1; for (let i = 0; i < ix.length; i += 3) if (!(h(ix[i]) || h(ix[i + 1]) || h(ix[i + 2]))) o.push(ix[i], ix[i + 1], ix[i + 2]); ix = o; }
  const N = at({ V: S.N }, id, bw), co = new Float32Array(n * 3), c1 = C(color), c2 = C(color2 || color), c = C('#000'); for (let i = 0; i < n; i++) { const g = t[i * 4 + 1] / 255, f = color2 ? THREE.MathUtils.smoothstep(g, .5 - (color2 ? .25 : 0), .5 + .25) : 0; c.copy(c1).lerp(c2, f).multiplyScalar((.62 + .76 * t[i * 4] / 255) * (.25 + .75 * t[i * 4 + 2] / 255) * (q ? 1.25 : 1)); co[i * 3] = c.r; co[i * 3 + 1] = c.g; co[i * 3 + 2] = c.b; }
  return { n, P, N, C: co, ix, id, bw, wi, ww, uv };
}
function hairGeo(h, S, morph) { const g = new THREE.BufferGeometry(), set = (n, a, k, q) => g.setAttribute(n, new THREE.BufferAttribute(a, k, q)); set('position', h.P, 3); set('normal', h.N, 3); set('color', h.C, 3); set('uv', h.uv, 2, true); set('skinIndex', h.wi, 4); set('skinWeight', h.ww, 4, true); g.setIndex(h.ix instanceof Array ? h.ix : new THREE.BufferAttribute(h.ix, 1)); if (morph) addExpressions(g, S, h.id, h.bw, false); return g; }
/** brows and lashes: cards from the body asset */
function browGeo(S, s, face) {
  const a = human().a, parts = [], b = s.brows || {}, hc = C(b.color || s.hair?.color || '#1d1411'), lc = C(s.lashes?.color || '#0d0908'); for (const [n, c, lift, k] of [[b.style ? 'eyebrow' + String(b.style).padStart(3, '0') : 'eyebrow001', hc, .0010, b.grow || 0], ['eyelashes0' + (s.lashes?.style || 2), lc, 0, 0]]) { const q = 'c_' + n + '_'; if (a[q + 'id']) parts.push([q, c, lift, k]); }
  let n = 0; for (const p of parts) n += a[p[0] + 'id'].length / 3; const id = new Uint16Array(n * 3), bw = new Float32Array(n * 3), of = new Float32Array(n * 3), uv = new Uint16Array(n * 2), co = new Float32Array(n * 3), ix = []; let o = 0;
  for (const [q, c, lift] of parts) { const m = a[q + 'id'].length / 3; id.set(a[q + 'id'], o * 3); bw.set(a[q + 'bw'], o * 3); of.set(a[q + 'of'], o * 3); uv.set(a[q + 'uv'], o * 2); for (let i = 0; i < m; i++) { co[(o + i) * 3] = c.r; co[(o + i) * 3 + 1] = c.g; co[(o + i) * 3 + 2] = c.b; of[(o + i) * 3 + 2] += lift; } for (const t of a[q + 'ix']) ix.push(t + o); o += m; }
  const P = at(S, id, bw, of), N = at({ V: S.N }, id, bw), [wi, ww] = bound(id, bw); for (let i = 0; i < n; i++) if (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) < .3) { const e = S.joints[P[i * 3] > 0 ? 'eyeL' : 'eyeR'], d = [0, 1, 2].map(k => P[i * 3 + k] - e[k]), l = Math.hypot(...d); for (let k = 0; k < 3; k++) N[i * 3 + k] = d[k] / l; } // lashes hang on helper vertices that have no surface
  // lower lashes are short and sparse, not a comb; upper ones a touch shorter too
  for (let i = parts.length > 1 || !s.brows ? a[parts[0][0] + 'id'].length / 3 : 0; i < n; i++) { const e = S.joints[P[i * 3] > 0 ? 'eyeL' : 'eyeR'], d = [0, 1, 2].map(k => P[i * 3 + k] - e[k]), l = Math.hypot(...d), lid = S.eyeR * 1.05, low = d[1] < 0; if (l > lid) { const q = (lid + (l - lid) * (low ? .42 : .86)) / l; for (let k = 0; k < 3; k++) P[i * 3 + k] = e[k] + d[k] * q; } if (low) for (let k = 0; k < 3; k++) co[i * 3 + k] = co[i * 3 + k] * .5 + .5 * [.10, .055, .04][k]; }
  return hairGeo({ P, N, C: co, uv, wi, ww, ix, id, bw }, S, true);
}
const tmp = [0, 0, 0];
function skinExtra(S, s, lod, hide) { // far skin, coloured per vertex from the same sheets
  const g = skinGeo(S, lod, 'all', hide), n = g.attributes.position.count, A = lookSampler(s.skin.sheet), M = lookSampler('mask'), uv = g.attributes.uv.array, mk = g.attributes.aMask.array, co = new Float32Array(n * 3), tone = C(s.skin.tone), hc = C(s.hair?.color || '#1d1411'), bc = C(s.beard?.color || s.hair?.color || '#1d1411'), c = C('#000'), sc = s.skin.scalp ?? .9, bd = s.skin.beardShade ?? 0;
  for (let i = 0; i < n; i++) { const u = uv[i * 2] / 65535, v = uv[i * 2 + 1] / 65535; A(u, v, tmp); c.setRGB(tmp[0], tmp[1], tmp[2], THREE.SRGBColorSpace); c.r *= tone.r / MEAN.r; c.g *= tone.g / MEAN.g; c.b *= tone.b / MEAN.b; if (mk[i * 4] > 90) { c.g *= .78; c.b *= .76; } if (v > .3345) { M(u, (v - .3345) / .6655, tmp); c.lerp(hc, tmp[0] * sc * .8); c.lerp(bc, tmp[1] * bd * .5); c.lerp(hc, tmp[2] * .7); } co[i * 3] = c.r; co[i * 3 + 1] = c.g; co[i * 3 + 2] = c.b; }
  return { n, P: g.attributes.position.array, N: g.attributes.normal.array, C: co, wi: g.attributes.skinIndex.array, ww: g.attributes.skinWeight.array, ix: g.index.array, fabric: 'skin' };
}
const samplers = new Map(); function lookSampler(n) { let s = samplers.get(n); if (!s) samplers.set(n, s = sampler(n === 'mask' ? get('mask.webp').image : get('skin_' + n + '.webp').image, 192)); return s; }
function geoOf(L, q) {
  if (L.lod[q]) return L.lod[q]; const t0 = performance.now(), { s, S } = L, B = human(), P = piecesOf(s), o = { list: [] }, hide = new Uint8Array(B.n); let any = false; for (const p of P) { const h = hideOf(p.asset); if (h) { any = true; for (let i = 0; i < h.length; i++) hide[i] |= h[i]; } } const H = any ? hide : null, E = H && q < 2 ? nearEdge(H) : null, hatA = s.hat && get('g_' + nameOf(s.hat)), hh = hatA ? hideOf(hatA) : null, ex = [], add = (kind, geo, k) => o.list.push({ kind, geo, ...k });
  // graft: clothes only, head and hands come from a generated model (hero/old.js)
  const hairs = []; if (!s.graft) for (const [e, face] of [[s.hair, 0], [s.beard, 1]]) if (e?.style) { const A = get('h_' + e.style); if (A) hairs.push([A, e, face]); else console.warn('people: hair not loaded', e.style); }
  if (s.graft) ; else if (q === 0) {
    const g = skinGeo(S, 0, 'head', H, E); addExpressions(g, S, g.userData.id, g.userData.bw); add('skin', g, { morph: true }); const b = skinGeo(S, 0, 'body', H, E); if (b.index.count) add('skin', b); add('eyes', s.hero ? eyeGeo(S, .47, B.H.bones) : eyeGeo(S, .47, B.H.bones, 20, 12)); ex.push(...mouth(S)); add('brows', browGeo(S, s), { morph: true });
    for (const [A, e, face] of hairs) { const g2 = hairGeo(hairOf(S, A, s.hero ? 0 : 1, e.color, e.color2, face ? null : hh), S, !!face); add('hair', g2, { morph: !!face }); add('soft', g2, { morph: !!face }); } // the soft fringe pass is for heroes
  } else {
    if (q === 1) add('skin', skinGeo(S, 1, 'all', H, E)); else ex.push(skinExtra(S, s, 2, H)); ex.push(farEyes(S, s, q === 1 ? 12 : 6, q === 1 ? 7 : 3));
    for (const [A, e, face] of hairs) { const h = hairOf(S, A, q, e.color, e.color2, face ? null : hh), U = new Float32Array(h.n * 2); for (let i = 0; i < h.n * 2; i++) U[i] = h.uv[i] / 65535; ex.push({ ...h, U, fabric: 'hair' }); }
  }
  if (P.length || ex.length) add('cloth', clothGeo(S, P, q, ex)); if (q === 0) S.ex = null; /* 5 MB of scratch per face: rebuilt in the rare case of a new hat */ L.ms = performance.now() - t0; return L.lod[q] = o;
}
function lidsOf(L) { // where the lid edges cross the middle of the eye, in eyeball radii
  if (L.lids) return L.lids; const S = L.S, r = S.eyeR; let up = 0, lo = 0; for (const s of 'LR') { const c = S.joints['eye' + s]; let a = 1e9, b = -1e9; const own = new Set(human().a['eye' + s]); for (let i = 0; i < S.V.length / 3; i++) { if (own.has(i)) continue; const x = S.V[i * 3] - c[0], y = S.V[i * 3 + 1] - c[1], z = S.V[i * 3 + 2] - c[2]; if (Math.abs(x) > .35 * r || z < .55 * r || Math.hypot(x, y, z) > 1.28 * r) continue; if (y > 0) a = Math.min(a, y); else b = Math.max(b, y); } up += (a < 1 ? a : r * .45) / r / 2; lo += (b > -1 ? b : -r * .45) / r / 2; } return L.lids = [up, lo];
}
// ------------------------------------------------------------------ shadows: one small mesh (the far detail level, drawn in by a centimetre) casts for everybody; only in a close-up do the real clothes and hair cast their own
let proxyMat = null; const proxies = new WeakMap(), hush = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export function shadowProxy(src) {
  let g = proxies.get(src); if (!g) { g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index); g.setDrawRange(0, 0); proxies.set(src, g); }
  if (!proxyMat) { proxyMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); proxyMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position - normal * .011;'); }; }
  const m = new THREE.SkinnedMesh(g, hush), all = src.index.count; m.name = 'shadow'; m.castShadow = true; m.customDepthMaterial = proxyMat; m.onBeforeShadow = () => g.setDrawRange(0, all); m.onAfterShadow = () => g.setDrawRange(0, 0); return m;
}
// ------------------------------------------------------------------ instances
// if this machine cannot compile the cloth shader nobody is shown at all: better an empty place than an undressed person
let bare = false, watching = false; function watchCloth() { const R = G.renderer; if (watching || !R) return; watching = true; const was = R.debug.onShaderError; R.debug.onShaderError = (gl, prog, vs, fs) => { if (/uFab/.test(gl.getShaderSource(fs) || '')) bare = true; if (was) was(gl, prog, vs, fs); else console.error('shader', gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)); }; }
let auto = 1, live = 0; const BIX = {}, BEND = [...'LR'].flatMap(S => [['elb' + S, 'foreArm' + S, .9], ['foreSw' + S, 'foreArm' + S, .35], ['upperArm' + S, 'foreArm' + S, .45], ['kne' + S, 'shin' + S, 1.0], ['shin' + S, 'shin' + S, .25], ['thigh' + S, 'shin' + S, .3], ['hip' + S, 'thigh' + S, .9], ['shl' + S, 'upperArm' + S, .55], ['upSw' + S, 'upperArm' + S, .3], ['foreArm' + S, 'hand' + S, .2]]).concat([['spine', 'spine', 2.2], ['chest', 'chest', .8]]); const FJ = [-.6, .3, .9, -.2, .5, -.9, .1, .7]; const V3 = new THREE.Vector3(), STRAP = { rodela: 1, rodela_wood: 1, adarga: 1, shield_inca: 1, shield: 1 };
export function createHuman(spec = {}) {
  watchCloth();   const seed = spec.seed ?? auto++; let L = lookOf(person(spec, seed)); const s0 = L.s, height = s0.height || 1.7, body = createBody(human().H, L.S.joints, height), B = body.bones, k = body.k, root = body.root, meshes = [], mats = {}, face = createFace(human().expr, seed, s0.rest), lids = lidsOf(L); let pend = !have(s0), wantQ = 0; if (s0.child) B.head.scale.setScalar(1 + .26 * s0.child); face.calm = !!s0.calm;
  let lod = -1, vis = true, near = null, flashT = 0, hat = s0.hat ?? null, h; const grip = { L: 0, R: 0 }, gripT = { L: 0, R: 0 };
  const matOf = kind => mats[kind] ||= kind === 'skin' ? skinMaterial({ ...s0.skin, hairColor: s0.hair?.color, beardColor: s0.beard?.color }) : kind === 'eyes' ? eyeMaterial(s0.eyes) : kind === 'cloth' ? clothMaterial({ dust: s0.dust, rust: s0.rust }) : kind === 'hair' ? hairMaterial({ gloss: s0.hair?.gloss }) : kind === 'soft' ? hairMaterial({ soft: true, gloss: s0.hair?.gloss }) : hairMaterial({ soft: true, map: get('brows.webp'), all: true, gloss: .5 });
  function setLod(q) {
    if (pend) { wantQ = q; return; } if (q === lod) return; lod = q; for (const S of 'LR') if (h.held[S]) weaponShadow(h.held[S], q); for (const m of meshes) root.remove(m); meshes.length = 0;
    for (const e of geoOf(L, q).list) {
      const m = new THREE.SkinnedMesh(e.geo, matOf(e.kind)); m.name = e.kind; if (e.morph) m.morphTargetInfluences = face.weights; m.receiveShadow = true; m.castShadow = q > 1; m.userData.caster = e.kind === 'skin' || e.kind === 'cloth' || e.kind === 'hair'; if (e.kind === 'hair') m.customDepthMaterial = hairDepth(); m.renderOrder = e.kind === 'brows' ? 1 : e.kind === 'soft' ? 2 : 0;
      m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.5 * k); m.computeBoundingSphere = () => {}; root.add(m); meshes.push(m);
    }
    if (q < 2) { const far = geoOf(L, 2).list[0]; if (far) { const m = shadowProxy(far.geo); m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = meshes[0].boundingSphere; m.computeBoundingSphere = () => {}; root.add(m); meshes.push(m); near = null; } }
  }
  const mounts = {}; for (const [S, sg] of [['L', 1], ['R', -1]]) { const o = new THREE.Object3D(); o.name = 'mount' + S; o.position.set(-sg * .024 * k, -.083 * k, .004 * k); B['hand' + S].add(o); mounts[S] = o; }
  const setFlash = (c, a) => { for (const n in mats) mats[n].userData.u.uFlash.value.set(c).multiplyScalar(a); };
  h = {
    root, bones: B, height, held: { R: null, L: null }, spec: s0, seed, skeleton: body.skeleton, mounts, face, get auto() { return face.auto; }, set auto(v) { face.auto = v; },
    equip(side, kind) { const o = h.held[side]; if (o) { o.parent?.remove(o); h.held[side] = null; } if (kind) { const w = createWeapon(kind); w.userData.kind ||= kind; weaponShadow(w, lod); (w.userData.shield || STRAP[kind] ? B['hand' + side] : mounts[side]).add(w); h.held[side] = w; w.visible = vis; } gripT[side] = kind ? 1 : 0; return h.held[side]; },
    setGrip(side, v) { gripT[side] = v; },
    setHat(kind) { kind ||= null; if (JSON.stringify(kind) === JSON.stringify(hat)) return; hat = kind; const go = () => { L = lookOf({ ...L.s, hat: kind }); const q = lod; lod = -1; setLod(Math.max(0, q)); }; if (kind && !get('g_' + nameOf(kind))) loadHmz('g_' + nameOf(kind)).then(() => hat === kind && go(), () => {}); else go(); }, get hat() { return nameOf(hat); },
    expression(n) { face.set(n); }, get expr() { return face.name; }, talk(s = 1.5) { face.talk(s); }, blink() { face.blink(); }, gaze(x, y, hold) { face.gaze(x, y, hold); },
    flash(c = '#ffffff', dur = .12) { flashT = dur; setFlash(c, .8); }, setVisible(v) { vis = v; root.visible = v; },
    headPos(out = new THREE.Vector3()) { B.head.updateWorldMatrix(true, false); return out.set(0, .085 * k, .03 * k).applyMatrix4(B.head.matrixWorld); },
    update(dt) {
      if (bare) root.visible = false; h.anim.update(dt); if (flashT > 0 && (flashT -= dt) <= 0) setFlash('#000', 0);
      root.getWorldPosition(V3); const cam = G.camera, d = cam ? V3.distanceTo(cam.position) * Math.tan((cam.fov || 50) * Math.PI / 360) / .52 : 5, reach = s0.hero ? 1.5 : live > 24 ? .6 : live > 12 ? .8 : 1, mid = (!s0.hero && G.actors?.length > 14 ? 11 : 17) * reach, q = h.forceLod ?? (G.quality === 0 ? (d < 4 * reach ? 0 : d < 11 * reach ? 1 : 2) : d < 5 * reach ? 0 : d < mid ? 1 : 2);
      if (q !== lod && (lod < 0 || Math.abs(q - lod) > 1 || q < lod || h.forceLod != null || d > [5.6 * reach, mid * 1.1, 1e9][lod])) setLod(q);
      if (lod < 2) { const c = lod === 0 && d < 2.6; if (c !== near) { near = c; for (const m of meshes) m.castShadow = m.name === 'shadow' ? !c : c && m.userData.caster; } }
      body.solve(); if (lod > 1) return;
      if (mats.cloth) { const u = mats.cloth.userData.u.uBend.value, A = b => 2 * Math.acos(Math.min(1, Math.abs(B[b].quaternion.w))); for (const [n, a, k] of BEND) { const i = BIX[n] ??= human().H.bones.indexOf(n), v = Math.min(1, Math.max(0, A(a) - .12) * k); if (i >= 0) u[i] = v; } } { const g = h.anim.idle; face.lead = g || null; } const o = face.update(dt), K = 1 - Math.exp(-14 * dt); B.jaw.rotation.x = o.jaw; B.jaw.position.z = B.jaw.userData.rest.z + o.jaw * .006 * k;
      for (const S of 'LR') {
        const e = B['eye' + S], sg = S === 'L' ? 1 : -1; e.rotation.set(-o.gy, o.gx - sg * .012, 0); grip[S] += (gripT[S] - grip[S]) * K; const g = grip[S], r = 1 - g; let i = 0;
        for (const f of ['ix', 'md', 'rg', 'pk']) { const n = i++, j = FJ[(n + (S === 'L' ? 4 : 0) + seed * 3) % 8], c = r * (.13 + .065 * n + j * .035); B[f + '1' + S].rotation.set(r * (.030 - .022 * n), 0, -sg * (c + g * (1.02 + .05 * n))); B[f + '2' + S].rotation.z = -sg * (r * (.36 + .07 * n + j * .05) + g * 1.42); B[f + '3' + S].rotation.z = -sg * (r * (.20 + .03 * n) + g * .85); }
        B['th1' + S].rotation.set(r * .05 + g * .30, sg * (r * -.10 + g * -.55), -sg * (r * .10 + g * .42)); B['th2' + S].rotation.set(r * .12 + g * .40, 0, -sg * g * .35); B['th3' + S].rotation.set(r * .15 + g * .55, 0, 0);
      }
      const e = mats.eyes; if (e) e.userData.u.uLids.value.set(lids[0] + (lids[1] - lids[0]) * .85 * o.lid - o.gy, lids[1] - o.gy);
    },
    dispose() { if (!h.gone) { h.gone = true; live--; } for (const m of meshes) root.remove(m); meshes.length = 0; for (const n in mats) mats[n].dispose(); body.skeleton.dispose(); }, _meshes: meshes, _look: () => L, setLod, get lod() { return lod; },
  };
  live++; h.anim = createAnimator(h); setLod(G.camera && !s0.hero && G.actors?.length > 6 ? 1 : 0);
  if (pend) preloadHumans([{ ...s0 }], []).then(() => { pend = false; if (!h.gone) setLod(wantQ); }, () => {}); // nobody announced him: he steps in as soon as his clothes are here, never before
  return h;
}
export { PEOPLE, person, hairOf };
