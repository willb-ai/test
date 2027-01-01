// Procedural heroic humans: one skinned toon mesh + up to two metal meshes, face + finger bones on top of the shared rig, cached geometry and atlases, 3 LODs.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import { createRig, BIND } from './rig.js';
import { createAnimator } from './anim.js';
import { createWeapon } from './weapons.js';
import { mat } from '../render/materials.js';
import { MB, Atlas, extendRig, clamp, lerp, shade, mix, rgba, sin, cos, TAU } from './human_build.js';
import { makeHead, buildHead, paintFace, paintIris, MOUTH } from './human_head.js';
import { buildHair, buildBeard, STUBBLE } from './human_hair.js';
import { buildOutfit, hatInfo } from './human_outfit.js';
import { bodyMat } from './human_mat.js';
import { resolveVariant, VARIANTS } from './human_vary.js';
import { CAST } from './cast.js';
const PI = Math.PI, cache = new Map(), heads = new Map();
const METAL = { gold: { color: '#f2b52a', metal: 'gold', detail: .5, rough: .26 }, steel: { color: '#aeb6c2', metal: 'steel', detail: .38, rough: .3 }, silver: { color: '#e6eaf0', metal: 'steel', detail: .4, rough: .22 }, bronze: { color: '#b9793a', metal: 'bronze', detail: .6 } };

function makeLook(spec) { // everything shared by humans with the same resolved spec
  const key = JSON.stringify(spec); let L = cache.get(key); if (L) return L;
  const hk = JSON.stringify(spec.face); let H = heads.get(hk); if (!H) heads.set(hk, H = makeHead(spec.face)); H = Object.assign(Object.create(H), { hs: spec.headScale });
  const big = spec.hero ? 1 : .5, atlas = new Atlas(1024 * big, big);
  L = { key, spec, H, atlas, lod: [], tex: null, users: 0 }; cache.set(key, L); return L;
}
function lodOf(L, q) {
  if (L.lod[q]) return L.lod[q]; const { spec, H, atlas } = L, t0 = performance.now();
  const sk = { ...spec, browColor: spec.browColor || mix(spec.hair?.color || '#2a1d17', '#0c080c', .25), beardColor: spec.beard?.color || spec.hair?.color, stubble: spec.beard ? (STUBBLE[spec.beard.style] || 0) : 0 };
  const cells = {
    face: atlas.cell('face', 512, 512, (g, w, h) => paintFace(g, w, h, H, sk)),
    iris: atlas.cell('iris', 128, 128, (g, w, h) => paintIris(g, w, h, spec.eyes || '#5a3a1e', { bloodshot: spec.bloodshot, big: H.F || H.C })),
    skin: atlas.cell('skin', 64, 64, (g, w, h) => { g.fillStyle = spec.skin; g.fillRect(0, 0, w, h); }),
    ear: atlas.cell('ear', 32, 32, (g, w, h) => { g.fillStyle = mix(spec.skin, '#c8404a', .2); g.fillRect(0, 0, w, h); }),
    dark: atlas.cell('dark', 32, 32, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }), get teeth() { return this.dark; },
    hair: atlas.cell('hair', 64, 64, (g, w, h) => hairCell(g, w, h, spec.hair?.color || sk.browColor)),
    beard: spec.beard?.color ? atlas.cell('beard', 64, 64, (g, w, h) => hairCell(g, w, h, spec.beard.color)) : null,
  };
  if (spec.blindEye) cells.blind = atlas.cell('blind', 64, 64, (g, w, h) => paintIris(g, w, h, '#fff', { blind: 1 }));
  const B = new MB(q), FB = q ? B : new MB(q), metals = {}, M = k => metals[k] || (metals[k] = new MB(q)), hat = hatInfo(spec.hat);
  buildHead(FB, H, cells, sk); if (spec.hair && !hat.noHair) buildHair(B, H, cells.hair, spec.hair, { hat: hat.covers }); if (spec.beard) buildBeard(B, H, cells.beard || cells.hair, spec.beard);
  buildOutfit({ B, M, H, atlas, cells, spec: sk, q });
  // far away the small metal parts are folded into the toon mesh: LOD1 keeps only the largest metal, LOD2 is a single draw call
  let ml = Object.entries(metals).filter(([, m]) => m.count); if (q) { ml.sort((a, b) => b[1].count - a[1].count); const keep = q === 1 ? 1 : 0, fold = ml.slice(keep); ml = ml.slice(0, keep); fold.forEach(([k, m]) => { const g = m.geometry(); g.userData.tint = FOLD[k]; fold[k] = g; }); if (fold.length) { const g = foldInto(B.geometry(), fold.map(([k]) => fold[k]), cells.dark); const o2 = { toon: g, face: null, metals: ml.map(([k, m]) => [k, m.geometry()]) }; if (!L.tex) L.tex = atlas.texture(); else L.tex.needsUpdate = true; L.ms = performance.now() - t0; return L.lod[q] = o2; } }
  const out = { toon: B.geometry(), face: q ? null : FB.geometry(), metals: ml.map(([k, m]) => [k, m.geometry()]) };
  if (!L.tex) L.tex = atlas.texture(); else L.tex.needsUpdate = true; L.ms = performance.now() - t0; return L.lod[q] = out;
}
const FOLD = Object.fromEntries(Object.entries({ gold: '#e0a32a', steel: '#b4c0d2', silver: '#dfe5ee', bronze: '#b9793a' }).map(([k, c]) => { const q = new THREE.Color(c); return [k, [q.r, q.g, q.b]]; }));
function foldInto(g, list, cell) {
  const all = [g, ...list], n = all.reduce((a, b) => a + b.attributes.position.count, 0), out = new THREE.BufferGeometry(), cu = cell.u(.5), cv = cell.v(.5);
  for (const name of Object.keys(g.attributes)) { const A = g.attributes[name], k = A.itemSize, arr = new A.array.constructor(n * k); let o = 0; for (const b of all) { const s = b.attributes[name]; if (s) arr.set(s.array, o * k); if (b !== g) { const c = s?.count ?? 0, t = b.userData.tint, mx = A.normalized ? 255 : 1; for (let i = o; i < o + c; i++) { if (name === 'uv') { arr[i * 2] = cu * (A.normalized ? 65535 : 1); arr[i * 2 + 1] = cv * (A.normalized ? 65535 : 1); } else if (name === 'aSurf') { arr[i * 3] = 8; } else if (name === 'color') for (let j = 0; j < 3; j++) arr[i * k + j] = Math.min(arr[i * k + j] / mx * 1.25, 1.2) * t[j] * mx; } } o += b.attributes.position.count; } out.setAttribute(name, new THREE.BufferAttribute(arr, k, A.normalized)); }
  const idx = []; let o = 0; for (const b of all) { const I = b.index.array; for (let i = 0; i < I.length; i++) idx.push(I[i] + o); o += b.attributes.position.count; } out.setIndex(idx); for (const b of all) b.dispose(); return out;
}
function hairCell(g, w, h, c) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, shade(c, .12)); q.addColorStop(1, shade(c, -.2)); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = rgba(i % 2 ? shade(c, .32) : shade(c, -.5), .28); g.lineWidth = 1 + (i % 3) * .6; const x = (i * 37 % 64) / 64 * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4, h * .3, x - 4, h * .6, x + 2, h); g.stroke(); } }

// ------------------------------------------------------------------ expressions: bone offsets
// jaw rad; bi/bo brow inner/outer [dy mm, dz mm]; c mouth corners [dy, dx] mm; u/l lids rad (u+ closes, l+ closes)
const EX = {
  neutral: {}, stern: { bi: -1.8, bo: .2, c: [-.9, -.3], u: .10, l: .05 }, anger: { bi: -4.6, bo: 2.2, c: [-3.4, 1.0], u: .06, l: .12, jaw: .05 }, shout: { bi: -3.2, bo: 1.8, c: [-.4, -1.2], u: -.10, l: .10, jaw: .42 },
  fear: { bi: 3.6, bo: -.6, c: [-2.2, 1.2], u: -.20, l: -.04, jaw: .13 }, joy: { bi: 1.4, bo: 2.0, c: [6.2, 3.6], u: .16, l: .24, jaw: .09 }, smirk: { bi: -.6, bo: 1.0, c: [5.0, 2.2], cR: [-.6, 0], u: .12, l: .08 },
  sorrow: { bi: 5.0, bo: -3.2, c: [-4.4, -.4], u: .18, l: .06 }, pain: { bi: -1.6, bo: -1.4, c: [-1.6, 2.6], u: .34, l: .16, jaw: .17 }, closed: { bi: -.2, bo: -.4, u: 9 }, awe: { bi: 2.4, bo: 2.2, u: -.14, jaw: .12 }, smile: { bi: .6, bo: .8, c: [4.6, 2.6], u: .1, l: .1 },
};
let auto = 1, tmpV = new THREE.Vector3();
export function createHuman(spec = {}) {
  const seed = spec.seed ?? auto++; let look = makeLook(resolveVariant(spec, seed)); const s0 = look.spec, k = (s0.height || 1.7) / 1.7, rig = createRig(s0.height || 1.7), skel = extendRig(rig, s0.headScale), B = rig.bones, root = rig.root, bindM = new THREE.Matrix4().makeScale(k, k, k);
  const meshes = []; let h = null, lod = -1, hatKind = s0.hat ?? null, vis = true, flashT = 0, flashC = '#ffffff', exName = 'neutral', blinkT = 1 + (seed * .731 % 1) * 3, blink = 0, talk = 0, t = seed * 1.7, gz = [0, 0], gzT = 0;
  const cur = { jaw: 0, bi: 0, bo: 0, cy: 0, cx: 0, cyR: 0, cxR: 0, u: 0, l: 0 };
  const matFor = (kind, flash) => { const f = flash ? { emissive: flashC, emissiveIntensity: .85 } : {}; return kind ? mat({ ...METAL[kind], vertexColors: true, skinned: true, ...f }) : bodyMat(look.tex, flash ? flashC : null); };
  function setLod(q) {
    if (lod === q) return; lod = q; for (const S of ['L', 'R']) if (h?.held[S]) weaponShadow(h.held[S], q); const g = lodOf(look, q), want = [[null, g.toon], ...(g.face ? [['face', g.face]] : []), ...g.metals]; while (meshes.length > want.length) root.remove(meshes.pop().m);
    want.forEach(([kind, geo], i) => { let e = meshes[i]; if (!e) { const m = new THREE.SkinnedMesh(geo, matFor(kind)); m.castShadow = m.receiveShadow = true; m.frustumCulled = true; m.bind(skel, bindM); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.5 * k); m.computeBoundingSphere = () => {}; root.add(m); e = meshes[i] = { m }; } e.kind = kind = kind === 'face' ? null : kind; e.m.castShadow = geo !== g.face && (q === 0 || !kind); e.m.geometry = geo; e.m.material = matFor(kind, flashT > 0); e.m.visible = vis; });
  }
  /** near: every part casts; mid: only the biggest part; far: none */
  function weaponShadow(w, q) { let best = null, n = -1; w.traverse(o => { if (o.isMesh) { o.castShadow = q < 1; const c = o.geometry.attributes.position?.count || 0; if (c > n) n = c, best = o; } }); if (q === 1 && best) best.castShadow = true; weaponFar(w, q > 1); }
  const mounts = {}; for (const [S, sg] of [['L', 1], ['R', -1]]) { const o = new THREE.Object3D(); o.name = 'mount' + S; o.position.set(-sg * .024 * k, -.083 * k, .004 * k); B['hand' + S].add(o); mounts[S] = o; }
  const grip = { L: 0, R: 0 }, gripT = { L: 0, R: 0 }; const STRAP = { rodela: 1, rodela_wood: 1, adarga: 1, shield_inca: 1, shield: 1 };
  h = {
    root, bones: B, height: 1.7 * k, held: { R: null, L: null }, spec: s0, seed, skeleton: skel, mounts, auto: true,
    equip(side, kind) { const o = h.held[side]; if (o) { o.parent?.remove(o); h.held[side] = null; } if (kind) { const w = createWeapon(kind); w.userData.kind ||= kind; weaponShadow(w, lod); (w.userData.shield || STRAP[kind] ? B['hand' + side] : mounts[side]).add(w); h.held[side] = w; w.visible = vis; } gripT[side] = kind ? 1 : 0; return h.held[side]; },
    setGrip(side, v) { gripT[side] = v; },
    setHat(kind) { if (kind === hatKind) return; hatKind = kind; look = makeLook({ ...look.spec, hat: kind }); const q = lod; lod = -1; setLod(Math.max(0, q)); },
    get hat() { return hatKind; },
    expression(name) { exName = EX[name] ? name : 'neutral'; }, get expr() { return exName; },
    talk(sec = 1.5) { talk = sec; }, blink() { blink = 1; }, gaze(x, y, hold = 2) { gz[0] = x; gz[1] = y; gzT = hold; },
    flash(c = '#ffffff', dur = .12) { flashC = c; flashT = dur; for (const e of meshes) e.m.material = matFor(e.kind, true); },
    setVisible(v) { vis = v; root.visible = v; },
    headPos(out = new THREE.Vector3()) { B.head.updateWorldMatrix(true, false); return out.set(0, .075 * k * s0.headScale, .03 * k).applyMatrix4(B.head.matrixWorld); },
    update(dt) {
      t += dt; h.anim.update(dt); if (flashT > 0 && (flashT -= dt) <= 0) for (const e of meshes) e.m.material = matFor(e.kind, false);
      root.getWorldPosition(tmpV); const cam = G.camera, d = cam ? tmpV.distanceTo(cam.position) * Math.tan((cam.fov || 50) * PI / 360) / .52 : 5, near = s0.hero ? 1.5 : 1, mid = (!s0.hero && G.actors?.length > 14 ? 11 : 17) * near, q = h.forceLod ?? (G.quality === 0 ? (d < 4 * near ? 0 : d < 11 * near ? 1 : 2) : d < 6 * near ? 0 : d < mid ? 1 : 2); if (q !== lod && (lod < 0 || Math.abs(q - lod) > 1 || q < lod || h.forceLod != null || d > [6.6 * near, mid * 1.1, 1e9][lod])) setLod(q);
      if (lod > 1) return; const K = 1 - Math.exp(-14 * dt), e = EX[exName], HS = k * s0.headScale / 1000, L = (o, v) => cur[o] += (v - cur[o]) * K;
      const c = e.c || [0, 0], cR = e.cR || c; if (talk > 0) talk -= dt; const tj = talk > 0 ? Math.max(0, .08 + .13 * sin(t * 17) * sin(t * 7.3 + 1) + .06 * sin(t * 29)) : 0;
      L('jaw', (e.jaw || 0) + tj); L('bi', e.bi || 0); L('bo', e.bo || 0); L('cy', c[0]); L('cx', c[1]); L('cyR', cR[0]); L('cxR', cR[1]); L('u', Math.min(e.u || 0, 2)); L('l', e.l || 0);
      if (h.auto && (blinkT -= dt) < 0) { blink = 1; blinkT = (s0.face?.royal ? 6 : 2.2) + Math.random() * 3.5; } if (blink > 0) blink = Math.max(0, blink - dt * 7); const bl = blink > 0 ? 1 - Math.abs(blink * 2 - 1) : 0, full = look.H.lidClose ?? (look.H.lidClose = Math.asin(clamp((look.H.open + look.H.lowH) / look.H.er, 0, .95)) * 1.06);
      B.jaw.rotation.x = cur.jaw; B.jaw.position.y = B.jaw.userData.rest.y;
      if (gzT > 0) gzT -= dt; else if (h.auto && Math.random() < dt * .6 && !s0.face?.royal) { gz[0] = (Math.random() - .5) * .22; gz[1] = (Math.random() - .5) * .08; } else if (gzT <= 0 && s0.face?.royal) gz[0] = gz[1] = 0;
      for (const S of ['L', 'R']) {
        const sg = S === 'L' ? 1 : -1, u = clamp(Math.max(cur.u > 1 ? full : cur.u, bl * full), -.25, full) + gz[1] * -.35, l = cur.l * (1 - bl); B['lidU' + S].rotation.x = u; B['lidL' + S].rotation.x = -l; const ey = B['eye' + S]; ey.rotation.y += (gz[0] - ey.rotation.y) * K; ey.rotation.x += (-gz[1] - ey.rotation.x) * K;
        const bi = B['browI' + S], bo = B['browO' + S], co = B['corn' + S], r = o => o.userData.rest; bi.position.set(r(bi).x - sg * Math.max(0, -cur.bi) * .35 * HS, r(bi).y + cur.bi * HS, r(bi).z + Math.max(0, -cur.bi) * .25 * HS); bo.position.y = r(bo).y + cur.bo * HS;
        co.position.set(r(co).x + sg * (S === 'L' ? cur.cx : cur.cxR) * HS, r(co).y + (S === 'L' ? cur.cy : cur.cyR) * HS, r(co).z - Math.abs(S === 'L' ? cur.cy : cur.cyR) * .12 * HS);
        grip[S] += (gripT[S] - grip[S]) * K; const g = grip[S], relax = 1 - g; B['fing1' + S].rotation.z = -sg * (relax * .16 + g * 1.05); B['fing2' + S].rotation.z = -sg * (relax * .22 + g * 1.5); B['fing3' + S].rotation.z = -sg * (relax * .16 + g * 1.0); B['thumb1' + S].rotation.set(relax * -.1 + g * .25, sg * g * -.5, -sg * (relax * .05 + g * .35)); B['thumb2' + S].rotation.set(g * .5, 0, -sg * g * .9);
      }
    },
    dispose() { for (const e of meshes) { root.remove(e.m); } meshes.length = 0; skel.dispose(); },
    _meshes: meshes, _look: () => look, setLod,
  };
  h.anim = createAnimator(h); setLod(G.camera && !spec.hero && G.actors?.length > 6 ? 1 : 0); return h;
}
// far weapons: every plain rigid part baked into one vertex-coloured mesh per weapon kind
const proxies = new Map();
function weaponFar(w, far) {
  const kind = w.userData.kind; if (!kind) return; let P = w.userData.far;
  if (!P) {
    if (!far) return; const parts = []; w.updateWorldMatrix(true, true); const inv = w.matrixWorld.clone().invert(); w.traverse(o => { const m = o.material; if (o.isMesh && !o.isSkinnedMesh && o.visible && !Array.isArray(m) && !m.transparent && !m.map) parts.push(o); });
    P = w.userData.far = { parts, mesh: null }; if (parts.length > 1) { let g = proxies.get(kind); if (!g) { const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3(), M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(); for (const o of parts) { const G0 = o.geometry, p = G0.attributes.position, n = G0.attributes.normal, c = G0.attributes.color, k = o.material.color, mt = o.material.userData.metal ? .9 : 1, b = pos.length / 3; M4.multiplyMatrices(inv, o.matrixWorld); N3.getNormalMatrix(M4); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M4); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); nor.push(v.x, v.y, v.z); const u = c && o.material.vertexColors; col.push(k.r * mt * (u ? c.getX(i) : 1), k.g * mt * (u ? c.getY(i) : 1), k.b * mt * (u ? c.getZ(i) : 1)); } if (G0.index) for (let i = 0; i < G0.index.count; i++) idx.push(G0.index.getX(i) + b); else for (let i = 0; i < p.count; i++) idx.push(i + b); } g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); proxies.set(kind, g); } P.mesh = new THREE.Mesh(g, mat({ color: '#ffffff', vertexColors: true })); w.add(P.mesh); }
  }
  if (P.mesh && P.on !== far) { P.on = far; P.mesh.visible = far; for (const o of P.parts) o.visible = !far; }
}
/** geometry/texture for other systems (portraits, crowds): returns {toon, metals, map} at LOD q for a cast id or spec */
export function humanParts(specOrId, q = 2, seed = 1) { const sp = typeof specOrId === 'string' ? CAST[specOrId].human : specOrId, L = makeLook(resolveVariant(sp, seed)), g = lodOf(L, q); return { toon: g.toon, metals: g.metals, map: L.tex, spec: L.spec }; }

/** build geometry + textures ahead of time (loading screens): ids = cast ids, every seed variant, at the given LODs; yields between looks */
export async function preloadHumans(ids, lods = [1, 0], onStep) { const jobs = []; for (const id of ids) { const sp = CAST[id]?.human; if (!sp) continue; const n = sp.hero || !sp.vary ? 1 : VARIANTS[sp.vary] || 1; for (let i = 0; i < n; i++) for (const q of lods) if (q !== 0 || sp.hero || i < 3) jobs.push([sp, i, q]); } for (let i = 0; i < jobs.length; i++) { const [sp, sd, q] = jobs[i]; lodOf(makeLook(resolveVariant(sp, sd)), q); onStep?.((i + 1) / jobs.length); if (i % 2) await new Promise(r => setTimeout(r, 0)); } }

// ------------------------------------------------------------------ demo: ?demo=chars/human&ids=a,b,c | all=1 ; expr=anger ; spin=1 ; seeds=6 ; lod=1 ; bare=1 ; pose=1
export async function demo(GG, q) {
  const ids = q.get('all') ? Object.keys(CAST) : (q.get('ids') || 'pizarro,atahualpa,soto,valverde,inca_guard,quispe_sisa').split(','), n = +(q.get('seeds') || 1), list = []; for (const id of ids) for (let i = 0; i < n; i++) list.push([id, i + 1]);
  GG.sky.set({ time: +(q.get('time') || 10), cloud: .3, weather: 'clear' }); const gm = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-PI / 2), mat({ color: q.get('ground') || '#7fae57' })); gm.receiveShadow = true; GG.scene.add(gm);
  const per = +(q.get('per') || Math.min(list.length, 13)), sp = +(q.get('sp') || 1.05), hs = []; list.forEach(([id, sd], i) => { const c = CAST[id], h = createHuman({ ...c.human, seed: sd }), r = Math.floor(i / per), x = (i % per - (Math.min(per, list.length - r * per) - 1) / 2) * sp; h.root.position.set(x, 0, -r * 2.2); if (q.get('lod')) h.forceLod = +q.get('lod'); if (!q.get('bare')) { if (c.weapon) h.equip('R', c.weapon); if (c.offhand) h.equip('L', c.offhand); } if (q.get('expr')) h.expression(q.get('expr')); h.auto = !q.get('still'); GG.scene.add(h.root); hs.push(h); });
  const all = list.length > per, w = Math.min(per, list.length) * sp; GG.camera.fov = 35; GG.camera.position.set(0, all ? 3.2 : 1.5, Math.max(4, w * .95)); GG.camera.lookAt(0, all ? .7 : .95, all ? -2 : 0); GG.camera.updateProjectionMatrix(); GG.demoHumans = hs; let t = 0;
  GG.demoTick = dt => { t += dt; for (const h of hs) { if (q.get('spin')) h.root.rotation.y = t * .6; if (q.get('yaw')) h.root.rotation.y = +q.get('yaw'); h.update(dt); } };
}
