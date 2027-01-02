// Cloak as a three-link verlet chain with body and ground collision, skirts as springs pushed by the thighs.
import * as THREE from 'three';
import { I, clamp, lerp } from './anim_core.js';
import { U } from '../render/materials.js';
const V = () => new THREE.Vector3(), LEN = [0.4, 0.4, 0.34], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), qa = new THREE.Quaternion(), x = V(), y = V(), z = V(), a = V(), b = V(), c = V(), u = V(), m4 = new THREE.Matrix4(), t3 = V(), nb = V(), dn = V();
export function createCloth(B, k) {
  const pts = [V(), V(), V(), V()], old = [V(), V(), V(), V()], sk = { f: 0, fv: 0, b: 0, bv: 0, z: 0 }, bones = [B.cloak1, B.cloak2, B.cloak3]; let fresh = true, t = Math.random() * 10, lx = 0, lz = 0;
  const toLocal = (p, r, cy, sy, o) => { const dx = p.x - r.x, dz = p.z - r.z; return o.set(dx * cy - dz * sy, p.y - r.y, dx * sy + dz * cy); }, toWorld = (p, r, cy, sy, o) => o.set(r.x + p.x * cy + p.z * sy, r.y + p.y, r.z - p.x * sy + p.z * cy);
  const knee = [V(), V()], ank = [V(), V()], hip = V();
  return {
    reset() { fresh = true; },
    update(dt, ctx, root, P, o) {
      const r = root.position, cy = Math.cos(o.ry), sy = Math.sin(o.ry); t += dt;
      if (bones[0]) {
        const C = ctx.chest, QC = ctx.qChest; a.set(0, 0.16, -0.12).multiplyScalar(k).applyQuaternion(QC).add(C); if (ctx.tilt) a.applyQuaternion(ctx.tilt); toWorld(a, r, cy, sy, pts[0]);
        c.set(0, -1, 0).applyQuaternion(QC); // lie of the back
        if (fresh) { lx = r.x; lz = r.z; for (let i = 1; i < 4; i++) { b.copy(a); b.y -= LEN.slice(0, i).reduce((p, v) => p + v, 0) * k; b.z -= 0.03 * i * k; b.y = Math.max(b.y, 0.03); toWorld(b, r, cy, sy, pts[i]); old[i].copy(pts[i]); } fresh = false; }
        hip.copy(ctx.hips); for (let s = 0; s < 2; s++) { knee[s].copy(ctx.knee[s]); ank[s].copy(ctx.ankle[s]); }
        const rvx = (r.x - lx) / dt, rvz = (r.z - lz) / dt; lx = r.x; lz = r.z; const n = dt > 0.022 ? 2 : 1, h = Math.min(dt, 0.05) / n, w = U?.wind?.value, wx = (w?.x || 0) * 0.5, wz = (w?.y || 0) * 0.5, gust = 0.6 + 0.4 * Math.sin(t * 1.7) + 0.3 * Math.sin(t * 4.1), floor = o.ride ? -0.05 * k : 0.035, HQ = B.hips.quaternion, upright = clamp((1 - 2 * (HQ.x * HQ.x + HQ.z * HQ.z)) * 1.8 - 0.35) * (1 - o.lie); nb.set(0, 0, -1).applyQuaternion(QC); dn.set(0, -1, 0).applyQuaternion(QC); // the cloak lies along a bent back
        for (let it = 0; it < n; it++) for (let i = 1; i < 4; i++) {
          const p = pts[i], l = old[i], vx = (p.x - l.x) / h, vy = (p.y - l.y) / h, vz = (p.z - l.z) / h, dr = 3.6; l.copy(p); const sp = Math.min(1, 7.5 / (1e-3 + Math.hypot(vx - rvx, vy, vz - rvz))); // drag against still air gives the billow at a run
          const ux = rvx * (1 - sp) + vx * sp, uz = rvz * (1 - sp) + vz * sp; p.x += (ux + (wx * gust - vx) * dr * h) * h; p.y += (vy * sp - 16 * h - vy * dr * 0.7 * h) * h; p.z += (uz + (wz * gust - vz) * dr * h) * h;
          for (let pass = 0; pass < 2; pass++) { // hang from above, stay outside the body, rest on the floor
            b.subVectors(p, pts[i - 1]); const L = b.length() || 1, want = LEN[i - 1] * k; p.copy(pts[i - 1]).addScaledVector(b, want / L); toLocal(p, r, cy, sy, b); const bx = b.x, by = b.y, bz = b.z, gy = floor + ctx.ground; if (nb.y > -0.2 && o.lie < 0.5) { const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, al = ex * dn.x + ey * dn.y + ez * dn.z, out = ex * nb.x + ey * nb.y + ez * nb.z; if (al < 0.66 * k && out < -0.01) b.addScaledVector(nb, -0.01 - out); } if (upright > 0.3) { const top = Math.max(gy, a.y - 0.1 * i * k); if (b.y > top) b.y = top; }
            if (upright > 0.3) { let back; if (b.y > hip.y) { const f = clamp((b.y - hip.y) / Math.max(0.05, C.y - hip.y), 0, 1.3); back = lerp(hip.z, C.z, f) - 0.145 * k; } else { back = hip.z - 0.14 * k; for (let s = 0; s < 2; s++) { const K = knee[s], A = ank[s]; const f = b.y > K.y ? clamp((hip.y - b.y) / Math.max(0.05, hip.y - K.y)) : 1 + clamp((K.y - b.y) / Math.max(0.05, K.y - A.y)), zz = f <= 1 ? lerp(hip.z, K.z, f) : lerp(K.z, A.z, f - 1); back = Math.min(back, zz - 0.1 * k); } back = Math.max(back, hip.z - 0.62 * k); } if (o.ride) back = hip.z - (0.15 + 0.1 * i) * k; if (b.z > back) b.z = lerp(b.z, back, upright); b.x = clamp(b.x, -0.3 * k + hip.x, 0.3 * k + hip.x); }
            if (b.y < gy) { toLocal(pts[i - 1], r, cy, sy, c); b.y = gy; const dy = c.y - gy, want2 = Math.sqrt(Math.max(0, want * want - dy * dy)); let hx = b.x - c.x, hz = b.z - c.z, hl = Math.hypot(hx, hz); if (hl < 0.02) { hx = 0; hz = -1; hl = 1; } b.x = c.x + hx / hl * want2; b.z = c.z + hz / hl * want2; } // excess length pools on the floor
            const ix = (b.x - bx) * 0.9, iy = (b.y - by) * 0.9, iz = (b.z - bz) * 0.9; l.x += ix * cy + iz * sy; l.y += iy; l.z += -ix * sy + iz * cy; // contact kills speed, it never adds it
            toWorld(b, r, cy, sy, p);
          }
        }
        qa.copy(QC); if (ctx.tilt) qa.premultiply(ctx.tilt); z.set(1, 0, 0).applyQuaternion(qa); t3.copy(z); qi.copy(qa); toLocal(pts[0], r, cy, sy, a);
        for (let i = 0; i < 3; i++) { toLocal(pts[i + 1], r, cy, sy, b); u.subVectors(b, a).normalize(); y.copy(u).negate(); x.copy(t3).addScaledVector(y, -t3.dot(y)).normalize(); z.crossVectors(x, y); q.setFromRotationMatrix(m4.makeBasis(x, y, z)); bones[i].quaternion.copy(qi.invert()).multiply(q); qi.copy(q); a.copy(b); }
      }
      if (B.skirtF) { // thighs push the hem, the hem swings on after them
        let f = -2, bk = -2; for (const th of [B.thighL, B.thighR]) { u.set(0, -1, 0).applyQuaternion(th.quaternion); const g = Math.atan2(u.z, Math.max(-u.y, 0.05)); f = Math.max(f, g); bk = Math.max(bk, -g); }
        const drag = clamp(o.accel.z * 0.045, -0.2, 0.3) * (1 - o.lie), lim = 1.5, tf = -clamp(Math.max(0.02, f) * 0.88 - drag, -0.1, lim), tb = clamp(Math.max(0.02, bk) * 0.85 + drag, -0.1, 1.1); const s = Math.min(dt, 0.033);
        sk.fv += ((tf - sk.f) * 210 - sk.fv * 17) * s; sk.f += sk.fv * s; if (sk.f > -Math.max(0, f) * 0.72) { sk.f = -Math.max(0, f) * 0.72; sk.fv = Math.min(0, sk.fv); } sk.bv += ((tb - sk.b) * 170 - sk.bv * 14) * s; sk.b += sk.bv * s; if (sk.b < Math.max(0, bk) * 0.7) { sk.b = Math.max(0, bk) * 0.7; sk.bv = Math.max(0, sk.bv); }
        sk.z += (-P[I.hr + 2] * 0.8 - sk.z) * Math.min(1, 10 * s); B.skirtF.rotation.set(sk.f, 0, sk.z); B.skirtB.rotation.set(sk.b, 0, sk.z);
      }
    },
  };
}
