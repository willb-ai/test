// Cutscene camera director. While active it owns G.camera; player.js must not touch the camera when G.director.active.
import * as THREE from 'three';
import { G, clamp } from './ctx.js';
const E = { linear: t => t, inout: t => t * t * (3 - 2 * t), out: t => 1 - (1 - t) ** 3, in: t => t * t * t };
const vec = (p, out) => { if (!p) return null; if (typeof p === 'function') p = p(); if (Array.isArray(p)) return out.set(p[0], p[1], p[2]); if (p.pos) return out.copy(p.pos).setY(p.pos.y + (p.height || 1.7) * 0.88); return out.copy(p); };
export function createDirector() {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), l = new THREE.Vector3(), m = new THREE.Vector3(); let shot = null, shake = 0, baseFov = 55;
  const D = {
    active: false, get baseFov() { return baseFov; },
    /** from/to/look/lookTo: [x,y,z] | Vector3 | Actor (=head) | fn. Resolves when the move ends; camera then holds until next shot or release(). */
    shot({ from, to = null, look, lookTo = null, fov = 45, fovTo = null, dur = 3, ease = 'inout', handheld = 0.25 }) { D.active = true; G.ui.letterbox(true); shot?.r?.(); return new Promise(r => { shot = { from, to, look, lookTo, fov, fovTo: fovTo ?? fov, dur, ease, handheld, t: 0, r }; apply(0); }); },
    /** Classic over-the-shoulder / close-up helpers on actors */
    closeup(actor, { dist = 1.5, side = 0.45, up = 0, dur = 3, push = 0.25, fov = 32 } = {}) { const h = actor.height * 0.9 + up, f = y => () => { const c = Math.cos(actor.yaw), s = Math.sin(actor.yaw), d = dist - y * push; return [actor.pos.x + s * d + c * side, actor.pos.y + h + 0.05, actor.pos.z + c * d - s * side]; }; return D.shot({ from: f(0), to: f(1), look: () => [actor.pos.x, actor.pos.y + h - 0.04, actor.pos.z], fov, dur, handheld: 0.12 }); },
    twoShot(A, B, { dist = 3.4, side = 1, up = 0.1, dur = 4, fov = 38 } = {}) { const g = k => () => { const mx = (A.pos.x + B.pos.x) / 2, mz = (A.pos.z + B.pos.z) / 2, dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, n = Math.hypot(dx, dz) || 1; const q = k * 0.25; return [mx + side * dz / n * dist + dx / n * q, Math.max(A.pos.y, B.pos.y) + 1.5 + up, mz - side * dx / n * dist + dz / n * q]; }; return D.shot({ from: g(-1), to: g(1), look: () => [(A.pos.x + B.pos.x) / 2, (A.pos.y + B.pos.y) / 2 + 1.35, (A.pos.z + B.pos.z) / 2], fov, dur }); },
    drop() { shot?.r?.(); shot = null; },   // hand the camera over to a cinema scene without touching letterbox or player
    release() { shot?.r?.(); shot = null; D.active = false; G.ui.letterbox(false); G.camera.fov = baseFov; G.camera.updateProjectionMatrix(); G.player?.resetCamera?.(); },
    shake(v = 0.3) { shake = Math.min(1, shake + v); }, get shakeAmt() { return shake; },
    update(dt) { // call after player camera update
      if (shot) { shot.t += dt; apply(clamp(shot.t / shot.dur)); if (shot.t >= shot.dur && shot.r) { const r = shot.r; shot.r = null; r(); } }
      if (shake > 0.002) { const t = G.time * 40, s = shake * shake * 0.35; G.camera.position.x += Math.sin(t * 1.1) * s; G.camera.position.y += Math.sin(t * 1.7 + 2) * s; G.camera.rotation.z += Math.sin(t * 1.3) * s * 0.08; shake *= Math.exp(-5 * dt); }
    },
  };
  function apply(k) { const s = shot, e = (E[s.ease] || E.inout)(k); vec(s.from, a); if (s.to) a.lerp(vec(s.to, b), e); vec(s.look, l); if (s.lookTo) l.lerp(vec(s.lookTo, m), e); if (G.terrain) a.y = Math.max(a.y, G.terrain.heightAt(a.x, a.z) + 0.25); const t = G.time, h = s.handheld * 0.03; G.camera.position.set(a.x + Math.sin(t * 0.9) * h, a.y + Math.sin(t * 1.3) * h, a.z + Math.cos(t * 0.7) * h); G.camera.up.set(0, 1, 0); G.camera.lookAt(l); G.camera.fov = s.fov + (s.fovTo - s.fov) * e; G.camera.updateProjectionMatrix(); }
  return D;
}
