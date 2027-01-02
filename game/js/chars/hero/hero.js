// The generated people (Pizarro, his captains, his soldiers, the Inca's guard) as living characters: same object as createHuman() returns, so actors, clips, combat and cutscenes need to know nothing.
// createHero(spec): spec.hero = key of HEROES (roster.js). loadHero(model) must have finished (preloadHeroes); otherwise it returns null and the caller uses its own people.
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { createBody } from '../body/skeleton.js';
import { createAnimator } from '../anim.js';
import { createFace } from '../body/face.js';
import { createWeapon } from '../weapons.js';
import { weaponShadow } from '../body/weapon_lod.js';
import { shadowProxy } from '../body/human.js';
import { heroData, heroReady, partGeo } from './asset.js';
import { createMantle } from './mantle.js';
import { heroMaterial } from './material.js';
import { eyeMaterial, eyeGeo } from '../body/skin.js';
const eyes = new Map(); const eyesOf = (n, H) => { let g = eyes.get(n); if (!g) eyes.set(n, g = eyeGeo({ joints: H.joints, eyeR: H.eyeR }, .47, H.bones, 28, 20)); return g; };
export const EXPRS = ['blinkL', 'blinkR', 'squint', 'wide', 'browIn', 'browOut', 'browDown', 'smile', 'frown', 'press', 'pucker', 'stretch', 'snarl', 'part', 'flare', 'neck'];
const STRAP = { rodela: 1, rodela_wood: 1, adarga: 1, shield_inca: 1, shield: 1 }, V3 = new THREE.Vector3(), FJ = [-.6, .3, .9, -.2, .5, -.9, .1, .7];
let auto = 1;
export function createHero(spec = {}) {
  const model = spec.model || spec.hero, H = heroData(model); if (!H || !heroReady(model)) return null;
  const seed = spec.seed ?? auto++, height = spec.height || H.height * (spec.heightK || 1), body = createBody(H, H.joints, height), B = body.bones, k = body.k, root = body.root, meshes = [], mats = {}, face = createFace(EXPRS, seed, { blinkL: .1, blinkR: .1, squint: .12, press: .12, ...(spec.rest || {}) }); face.calm = !!spec.calm;
  let light = spec.crowd ? .35 : /^(soldier|guard)$/.test(model) ? .5 : .75, lod = -1, vis = true, flashT = 0, near = null, h; const grip = { L: 0, R: 0 }, gripT = { L: 0, R: 0 };
  const matOf = p => mats[p.map] ||= look(heroMaterial({ model, map: p.map, double: p.opt === 'cloak' || p.map === 'b' }));
  function look(m) { const u = m.userData.u; if (spec.skinT) u.uSkinT.value.setRGB(...spec.skinT); if (spec.hairT) u.uHairT.value.set(...spec.hairT); else if (spec.hairK) u.uHairT.value.set(-1, -1, -1); if (spec.dye) u.uDye.value.set(...spec.dye); else if (spec.tint) { const c = new THREE.Color(spec.tint); u.uDye.value.set(c.r, c.g, c.b, .5); } u.uWear.value = spec.wear || 0; u.uHero.value = light; if (spec.plain) u.uPlain.value = spec.plain; if (spec.trim) u.uTrim.value.set(spec.trim); return m; }
  let mantle;
  function setLod(q) {
    const top = Math.max(...H.parts.map(p => p.lod)), want = Math.min(q, top); if (want === lod) return; lod = want; for (const S of 'LR') if (h.held[S]) weaponShadow(h.held[S], Math.min(2, q)); for (const m of meshes) root.remove(m); meshes.length = 0;
    for (const p of H.parts) if (p.lod === lod && (!p.opt || spec[p.opt])) {
      if (model === 'pizarro' && p.opt === 'cloak') {
        mantle ||= createMantle(B, root, k, matOf(p));
        root.add(mantle.mesh); meshes.push(mantle.mesh);
        continue;
      }
      const m = new THREE.SkinnedMesh(partGeo(model, p.name, spec.shape), matOf(p)); m.name = p.name; m.castShadow = m.receiveShadow = true; m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.6 * k); m.computeBoundingSphere = () => {}; if (m.geometry.morphAttributes.position) m.updateMorphTargets(); root.add(m); meshes.push(m);
    }
    if (lod === 0 && H.eyeR) { const m = new THREE.SkinnedMesh(eyesOf(model, H), mats.eye ||= eyeMaterial({ iris: spec.iris || H.iris, iris2: H.iris2 || spec.iris2 || H.iris, irisR: .46, pupil: .36, red: .3, wet: 1, sclera: '#b9aca0', ...(spec.eye || {}) })); m.name = 'eyes'; if (H.lids) mats.eye.userData.u.uLids.value.set(H.lids[0] + .06, H.lids[1] - .10); m.receiveShadow = true; m.bind(body.skeleton, body.bindMatrix); m.frustumCulled = false; root.add(m); meshes.push(m); }
    // a light mesh throws the shadow (two cascades); only in a close-up do the real parts cast their own
    near = null; if (lod < 2 && top > 1) for (const p of H.parts) if (p.lod === 2 && (!p.opt || spec[p.opt]) && !(model === 'pizarro' && p.opt === 'cloak')) { const m = shadowProxy(partGeo(model, p.name, spec.shape)); m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.6 * k); m.computeBoundingSphere = () => {}; root.add(m); meshes.push(m); }
  }
  const mounts = {}; for (const [S, sg] of [['L', 1], ['R', -1]]) { const o = new THREE.Object3D(); o.name = 'mount' + S; o.position.set(-sg * .024 * k, -.083 * k, .004 * k); B['hand' + S].add(o); mounts[S] = o; }
  const setFlash = (c, a) => { for (const n in mats) mats[n].userData.u.uFlash?.value.set(c).multiplyScalar(a); };
  h = {
    root, bones: B, height, held: { R: null, L: null }, spec, seed, skeleton: body.skeleton, mounts, face, hero: model, get auto() { return face.auto; }, set auto(v) { face.auto = v; },
    equip(side, kind) { const o = h.held[side]; if (o) { o.parent?.remove(o); h.held[side] = null; } if (kind) { const w = createWeapon(kind); w.userData.kind ||= kind; weaponShadow(w, Math.min(2, lod)); (w.userData.shield || STRAP[kind] ? B['hand' + side] : mounts[side]).add(w); h.held[side] = w; w.visible = vis; } gripT[side] = kind ? 1 : 0; return h.held[side]; },
    setGrip(side, v) { gripT[side] = v; }, /** optional garments of this model, e.g. wear('cloak', true) */
    wear(k, on = true) { spec[k] = on ? 1 : 0; const q = lod; lod = -1; setLod(Math.max(0, q)); }, setHat() {}, get hat() { return null; },
    expression(n) { face.set(n); }, get expr() { return face.name; }, talk(s = 1.5) { face.talk(s); }, blink() { face.blink(); }, gaze(x, y, hold) { face.gaze(x, y, hold); },
    /** strength of the light that goes with him (0..1): the player has 1 */
    set light(v) { if (v !== light) { light = v; for (const n in mats) if (mats[n].userData.u.uHero) mats[n].userData.u.uHero.value = v; } }, get light() { return light; },
    flash(c = '#ffffff', dur = .12) { flashT = dur; setFlash(c, .8); }, setVisible(v) { vis = v; root.visible = v; },
    headPos(out = new THREE.Vector3()) { B.head.updateWorldMatrix(true, false); return out.set(0, .07 * k, .05 * k).applyMatrix4(B.head.matrixWorld); },
    update(dt) {
      if (G.player?.human === h) h.light = 1;
      h.anim.update(dt); if (flashT > 0 && (flashT -= dt) <= 0) setFlash('#000', 0);
      root.getWorldPosition(V3); const cam = G.camera, d = cam ? V3.distanceTo(cam.position) * Math.tan((cam.fov || 50) * Math.PI / 360) / .52 : 5, ck = spec.crowd ? .6 : 1, lim = (G.quality === 0 ? [5, 12, 30] : [6.5, 16, 40]).map(v => v * ck), q = h.forceLod ?? (d < lim[0] ? 0 : d < lim[1] ? 1 : d < lim[2] ? 2 : 3); if (q !== lod && (lod < 0 || q < lod || h.forceLod != null || d > lim[lod] * 1.1)) setLod(q);
      if (lod < 2) { const c = lod === 0 && d < 2.6; if (c !== near) { near = c; for (const m of meshes) if (m.name !== 'eyes' && m !== mantle?.mesh) m.castShadow = m.name === 'shadow' ? !c : c; } }
      body.solve(); if (mantle?.mesh.parent) mantle.update(dt, h.anim); if (lod > 1) return; if (lod) { B.jaw.rotation.x = 0; } face.lead = h.anim.idle || null; const o = face.update(dt), K = 1 - Math.exp(-14 * dt); B.jaw.rotation.x = lod ? 0 : o.jaw; B.jaw.position.z = B.jaw.userData.rest.z + B.jaw.rotation.x * .006 * k;
      for (const S of 'LR') {
        const sg = S === 'L' ? 1 : -1; B['eye' + S].rotation.set(-o.gy, o.gx, 0); grip[S] += (gripT[S] - grip[S]) * K; const g = grip[S], r = 1 - g; let i = 0;
        for (const f of ['ix', 'md', 'rg', 'pk']) { const n = i++, j = FJ[(n + (S === 'L' ? 4 : 0) + seed * 3) % 8], c = r * (.13 + .065 * n + j * .07); B[f + '1' + S].rotation.set(r * (.045 - .035 * n), 0, -sg * (c + g * (1.02 + .05 * n))); B[f + '2' + S].rotation.z = -sg * (r * (.36 + .07 * n + j * .12) + g * 1.42); B[f + '3' + S].rotation.z = -sg * (r * (.20 + .03 * n) + g * .85); }
        B['th1' + S].rotation.set(r * .05 + g * .30, sg * (r * -.10 + g * -.55), -sg * (r * .10 + g * .42)); B['th2' + S].rotation.set(r * .12 + g * .40, 0, -sg * g * .35); B['th3' + S].rotation.set(r * .15 + g * .55, 0, 0);
      }
      if (!lod) for (const m of meshes) { const N = m.geometry.userData.morphs; if (N) for (let i = 0; i < N.length; i++) m.morphTargetInfluences[i] = face.weights[EXPRS.indexOf(N[i])] || 0; }
    },
    dispose() { for (const m of meshes) root.remove(m); meshes.length = 0; for (const n in mats) mats[n].dispose(); mantle?.mesh.geometry.dispose(); body.skeleton.dispose(); }, _meshes: meshes, setLod,
  };
  h.anim = createAnimator(h); setLod(0); return h;
}
