// The generated people (Pizarro, his captains, his soldiers, the Inca's guard) as living characters: same object as createHuman() returns, so actors, clips, combat and cutscenes need to know nothing.
// createHero(spec): spec.hero = key of HEROES (roster.js). loadHero(model) must have finished (preloadHeroes); otherwise it returns null and the caller uses its own people.
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { createBody } from '../body/skeleton.js';
import { createAnimator } from '../anim.js';
import { createFace } from '../body/face.js';
import { createWeapon } from '../weapons.js';
import { weaponShadow } from '../body/weapon_lod.js';
import { heroData, heroReady, partGeo } from './asset.js';
import { heroMaterial } from './material.js';
export const EXPRS = ['blinkL', 'blinkR', 'squint', 'wide', 'browIn', 'browOut', 'browDown', 'smile', 'frown', 'press', 'pucker', 'stretch', 'snarl', 'part', 'flare', 'neck'];
const STRAP = { rodela: 1, rodela_wood: 1, adarga: 1, shield_inca: 1, shield: 1 }, V3 = new THREE.Vector3(), FJ = [-.6, .3, .9, -.2, .5, -.9, .1, .7];
let auto = 1;
export function createHero(spec = {}) {
  const model = spec.model || spec.hero, H = heroData(model); if (!H || !heroReady(model)) return null;
  const seed = spec.seed ?? auto++, height = spec.height || H.height, body = createBody(H, H.joints, height), B = body.bones, k = body.k, root = body.root, meshes = [], mats = {}, face = createFace(EXPRS, seed, spec.rest || null); face.calm = !!spec.calm;
  let lod = -1, vis = true, flashT = 0, h; const grip = { L: 0, R: 0 }, gripT = { L: 0, R: 0 };
  const matOf = p => mats[p.map] ||= heroMaterial({ model, map: p.map });
  function setLod(q) {
    const top = Math.max(...H.parts.map(p => p.lod)), want = Math.min(q, top); if (want === lod) return; lod = want; for (const S of 'LR') if (h.held[S]) weaponShadow(h.held[S], Math.min(2, q)); for (const m of meshes) root.remove(m); meshes.length = 0;
    for (const p of H.parts) if (p.lod === lod) {
      const m = new THREE.SkinnedMesh(partGeo(model, p.name), matOf(p)); m.name = p.name; m.castShadow = m.receiveShadow = true; m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.6 * k); m.computeBoundingSphere = () => {}; if (p.morphs.length) m.updateMorphTargets(); root.add(m); meshes.push(m);
    }
  }
  const mounts = {}; for (const [S, sg] of [['L', 1], ['R', -1]]) { const o = new THREE.Object3D(); o.name = 'mount' + S; o.position.set(-sg * .024 * k, -.083 * k, .004 * k); B['hand' + S].add(o); mounts[S] = o; }
  const setFlash = (c, a) => { for (const n in mats) mats[n].userData.u.uFlash?.value.set(c).multiplyScalar(a); };
  h = {
    root, bones: B, height, held: { R: null, L: null }, spec, seed, skeleton: body.skeleton, mounts, face, hero: model, get auto() { return face.auto; }, set auto(v) { face.auto = v; },
    equip(side, kind) { const o = h.held[side]; if (o) { o.parent?.remove(o); h.held[side] = null; } if (kind) { const w = createWeapon(kind); w.userData.kind ||= kind; weaponShadow(w, Math.min(2, lod)); (w.userData.shield || STRAP[kind] ? B['hand' + side] : mounts[side]).add(w); h.held[side] = w; w.visible = vis; } gripT[side] = kind ? 1 : 0; return h.held[side]; },
    setGrip(side, v) { gripT[side] = v; }, setHat() {}, get hat() { return null; },
    expression(n) { face.set(n); }, get expr() { return face.name; }, talk(s = 1.5) { face.talk(s); }, blink() { face.blink(); }, gaze(x, y, hold) { face.gaze(x, y, hold); },
    flash(c = '#ffffff', dur = .12) { flashT = dur; setFlash(c, .8); }, setVisible(v) { vis = v; root.visible = v; },
    headPos(out = new THREE.Vector3()) { B.head.updateWorldMatrix(true, false); return out.set(0, .07 * k, .05 * k).applyMatrix4(B.head.matrixWorld); },
    update(dt) {
      h.anim.update(dt); if (flashT > 0 && (flashT -= dt) <= 0) setFlash('#000', 0);
      root.getWorldPosition(V3); const cam = G.camera, d = cam ? V3.distanceTo(cam.position) * Math.tan((cam.fov || 50) * Math.PI / 360) / .52 : 5, near = spec.crowd ? .6 : 1, lim = (G.quality === 0 ? [5, 12, 30] : [8, 20, 45]).map(v => v * near), q = h.forceLod ?? (d < lim[0] ? 0 : d < lim[1] ? 1 : d < lim[2] ? 2 : 3); if (q !== lod && (lod < 0 || q < lod || h.forceLod != null || d > lim[lod] * 1.1)) setLod(q);
      body.solve(); if (lod > 1) return; face.lead = h.anim.idle || null; const o = face.update(dt), K = 1 - Math.exp(-14 * dt); B.jaw.rotation.x = o.jaw;
      for (const S of 'LR') {
        const sg = S === 'L' ? 1 : -1; B['eye' + S].rotation.set(-o.gy, o.gx, 0); grip[S] += (gripT[S] - grip[S]) * K; const g = grip[S], r = 1 - g; let i = 0;
        for (const f of ['ix', 'md', 'rg', 'pk']) { const n = i++, j = FJ[(n + (S === 'L' ? 4 : 0) + seed * 3) % 8], c = r * (.13 + .065 * n + j * .07); B[f + '1' + S].rotation.set(r * (.045 - .035 * n), 0, -sg * (c + g * (1.02 + .05 * n))); B[f + '2' + S].rotation.z = -sg * (r * (.36 + .07 * n + j * .12) + g * 1.42); B[f + '3' + S].rotation.z = -sg * (r * (.20 + .03 * n) + g * .85); }
        B['th1' + S].rotation.set(r * .05 + g * .30, sg * (r * -.10 + g * -.55), -sg * (r * .10 + g * .42)); B['th2' + S].rotation.set(r * .12 + g * .40, 0, -sg * g * .35); B['th3' + S].rotation.set(r * .15 + g * .55, 0, 0);
      }
      if (!lod) for (const m of meshes) { const N = m.geometry.userData.morphs; if (N) for (let i = 0; i < N.length; i++) m.morphTargetInfluences[i] = face.weights[EXPRS.indexOf(N[i])] || 0; }
    },
    dispose() { for (const m of meshes) root.remove(m); meshes.length = 0; for (const n in mats) mats[n].dispose(); body.skeleton.dispose(); }, _meshes: meshes, setLod,
  };
  h.anim = createAnimator(h); setLod(0); return h;
}
