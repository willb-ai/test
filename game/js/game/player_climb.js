// Walls, ledges and steep ground. Anything with climb:true, and any slope too steep to walk, can be gone up by a man with breath left in him.
import * as THREE from 'three';
import { G, clamp, lerp, damp, dampAngle, wrapPi, smooth } from '../core/ctx.js';
const o = new THREE.Vector3(), d = new THREE.Vector3(), n3 = new THREE.Vector3(), q = new THREE.Vector3();
export const REACH = 1.93, WALL = 0.345, STEEP = 0.735, EASY = 0.79; // normal.y limits: steeper than STEEP must be climbed (42.7 deg), gentler than EASY (37.8 deg) can be stood on again
// how far clip climb_up has lifted the body at each fraction of its length (1.9 m in all)
const RISE = [[0, 0], [0.3, 0.57], [0.55, 1.27], [0.75, 1.63], [1, 1.9]], rise = s => { for (let i = 1; i < RISE.length; i++) if (s <= RISE[i][0]) { const [a, b] = RISE[i - 1], [c, e] = RISE[i]; return lerp(b, e, (s - a) / (c - a)); } return 1.9; }, unrise = y => { for (let i = 1; i < RISE.length; i++) if (y <= RISE[i][1]) { const [a, b] = RISE[i - 1], [c, e] = RISE[i]; return lerp(a, c, (y - b) / (e - b)); } return 1; };
const grip = c => c.climb !== false && !c.ramp;
export function createClimber(p) {
  const W = G.world, C = { nx: 0, nz: 1, ny: 0, kind: 'wall', col: null, hang: false, leap: null, lock: 0, still: 0, tilt: 0 };
  const k = (p.height || 1.7) / 1.7, hands = REACH * k;
  /** nearest face in front of a point, looking along -n */
  C.face = (x, y, z, nx, nz, far = 1.1, back = 0.3) => { o.set(x + nx * back, y, z + nz * back); d.set(-nx, 0, -nz); return W.raycast(o, d, far + back, c => !c.ramp && c.y1 - c.y0 > 0.1); };
  C.fits = (x, y, z, h = 1.2, r = 0.24) => { q.set(x, y + 0.03, z); return W.resolve(q, r, h, 0.3).length === 0; };
  /** top of whatever stands just beyond (x,z) in direction -n, if it is within reach. Returns y or null. */
  C.ledge = (x, y, z, nx, nz, reach = 2.15, depth = 0.34) => { const lx = x - nx * (WALL + depth), lz = z - nz * (WALL + depth), g = W.ground(lx, lz, y + reach, 0); if (g.y < y + 0.46 || g.y > y + reach) return null; if (!g.collider && W.normal(lx, lz, n3).y < 0.7) return null; return C.fits(lx, g.y, lz) ? g : null; };
  C.can = () => p.canClimb && !p.exhausted && p.stamina > 4 && C.lock <= 0;
  C.startWall = (hit, ledgeY = null) => { C.kind = 'wall'; C.col = hit.collider; C.nx = hit.nx; C.nz = hit.nz; C.leap = null; C.still = 0; const x = hit.point.x + hit.nx * WALL, z = hit.point.z + hit.nz * WALL; p.warp(x, ledgeY == null ? p.pos.y : ledgeY - hands, z); enter(); };
  C.startSlope = () => { W.normal(p.pos.x, p.pos.z, n3); const l = Math.hypot(n3.x, n3.z) || 1; C.kind = 'slope'; C.col = null; C.nx = n3.x / l; C.nz = n3.z / l; C.ny = n3.y; C.leap = null; enter(); };
  function enter() { p.crouching = false; p.stow(true); p.vel.set(0, 0, 0); p.ext.set(0, 0, 0); p.setState('climb'); p.emitFx('climb'); p.grounded = false; }
  C.drop = (push = 0) => { C.lock = 0.35; p.tiltTo = 0; p.setState('air'); p.vel.set(C.nx * push, 0, C.nz * push); p.coyote = 9; };
  const stand = () => { p.tiltTo = 0; C.lock = 0.25; p.grounded = true; p.vel.set(0, 0, 0); p.setState('move'); };
  C.mantle = (top, nx, nz, o2 = {}) => {
    const x0 = p.pos.x, y0 = p.pos.y, z0 = p.pos.z, H = top - y0, s0 = H >= 1.9 * k ? 0 : Math.min(0.62, unrise(1.9 - H / k)), sp = o2.speed || (H < 1.2 ? 1.7 : 1.45), dur = (1 - s0) * 1.05 / sp, yaw = Math.atan2(-nx, -nz), go = WALL + 0.4; p.stow(true); p.tiltTo = 0; p.ext.set(0, 0, 0);
    p.playRaw('climb_up', { speed: sp, fade: 0.1 }); if (s0 > 0.02) p.anim.seek(s0 * 1.05); p.emitFx('climb');
    p.act('mantle', dur, (u, dt) => { const s = s0 + (1 - s0) * u, f = smooth(0.5, 0.97, s), want = top - (1.9 - rise(s)) * k; p.pos.set(x0 - nx * go * f, lerp(y0, want, clamp(u * 7)), z0 - nz * go * f); p.yaw = dampAngle(p.yaw, yaw, 20, dt); }, () => { p.pos.y = W.groundY(p.pos.x, p.pos.z, top + 0.1, 0.3); stand(); C.lock = 0.1; });
  };
  /** hand on it and over: low walls, benches, baggage */
  C.vault = (top, nx, nz, span) => {
    const x0 = p.pos.x, y0 = p.pos.y, z0 = p.pos.z, H = top - y0, v = clamp(Math.hypot(p.vel.x, p.vel.z), 3.6, 6.8), dist = span + 1.15, dur = clamp(dist / v, 0.38, 0.7), x1 = x0 - nx * dist, z1 = z0 - nz * dist, y1 = W.groundY(x1, z1, y0 + 0.5, 0.4), yaw = Math.atan2(-nx, -nz), peak = Math.max(0.1, H - 0.42); p.playRaw('vault', { speed: 0.68 / dur }); p.emitFx('climb');
    p.act('vault', dur, (u, dt) => { p.pos.set(lerp(x0, x1, u), lerp(y0, y1 > y0 - 0.5 ? y1 : y0, u) + peak * Math.pow(Math.sin(Math.PI * clamp(u * 1.02)), 0.75), lerp(z0, z1, u)); p.yaw = dampAngle(p.yaw, yaw, 20, dt); }, () => { const g = W.groundY(p.pos.x, p.pos.z, p.pos.y, 0.4); p.vel.set(-nx * v * 0.92, 0, -nz * v * 0.92); if (p.pos.y - g < 0.45) { p.pos.y = g; p.grounded = true; p.setState('move'); } else { p.setState('air'); } C.lock = 0.1; });
  };
  /** what does a man running at this do about it? returns true if he did something. push = seconds he has been leaning on it */
  C.meet = (dirX, dirZ, push, jump, speed) => {
    if (!p.canClimb) return false; const y = p.pos.y; let hit = null; for (const hy of [0.55, 1.05, 1.6]) { o.set(p.pos.x, y + hy, p.pos.z); d.set(dirX, 0, dirZ); const r = W.raycast(o, d, 0.5 + speed * 0.05 + (jump ? 0.45 : 0), c => c.walk !== false || grip(c)); if (r && r.collider && !r.collider.ramp && (!hit || r.t < hit.t - 0.02)) hit = r; }
    if (!hit) return false; const c = hit.collider, face = -(hit.nx * dirX + hit.nz * dirZ); if (face < 0.62) return false; const px = hit.point.x + hit.nx * WALL, pz = hit.point.z + hit.nz * WALL, L = C.ledge(px, y, pz, hit.nx, hit.nz, 2.15, 0.16);
    if (L && !(L.collider && L.collider.walk === false)) { const H = L.y - y;
      if (H < 1.2 && (jump || speed > 2.4)) { let span = 0; for (let s = 0.3; s <= 1.5; s += 0.15) { const g = W.groundY(px - hit.nx * (WALL + s), pz - hit.nz * (WALL + s), y + 0.5, 0.05); const top = W.groundY(px - hit.nx * (WALL + s), pz - hit.nz * (WALL + s), L.y, 0.1); if (top < L.y - 0.35 && g > y - 2.5) { span = s; break; } } if (span && C.fits(px - hit.nx * (span + 1), y + 0.5, pz - hit.nz * (span + 1), 1.0)) { p.warp(px, y, pz); C.vault(L.y, hit.nx, hit.nz, span); return true; } }
      if (c.climb !== false && (jump || push > (H < 1.2 ? 0.1 : 0.2))) { if (H > hands + 0.06) { if (!C.can()) return false; p.warp(px, y, pz); } else p.warp(px, y, pz); C.mantle(L.y, hit.nx, hit.nz); return true; } return false; }
    if (grip(c) && C.can() && c.y1 > y + 1.5 && c.y0 < y + 1.3 && (jump || push > 0.24)) { C.startWall(hit); return true; } return false;
  };
  /** in the air: catch an edge, or a face, that he is steering for */
  C.grab = (dirX, dirZ) => {
    if (!C.can()) return false; for (const hy of [1.75, 1.1]) { o.set(p.pos.x, p.pos.y + hy * k, p.pos.z); d.set(dirX, 0, dirZ); const r = W.raycast(o, d, 0.78, grip); if (!r || !r.collider) continue; if (-(r.nx * dirX + r.nz * dirZ) < 0.5) continue; const px = r.point.x + r.nx * WALL, pz = r.point.z + r.nz * WALL, L = C.ledge(px, p.pos.y, pz, r.nx, r.nz, 2.3, 0.16);
      if (L) { const H = L.y - p.pos.y; if (H < 1.3 && p.vel.y > 1) return false; if (H < 1.5) { p.warp(px, p.pos.y, pz); C.mantle(L.y, r.nx, r.nz); } else C.startWall(r, L.y); return true; } if (r.collider.y1 > p.pos.y + 1.3) { C.startWall(r); return true; } } return false;
  };
  /** back over an edge and let yourself down by the hands */
  C.lower = () => { const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw), y = p.pos.y; for (let s = 0.3; s < 1.15; s += 0.14) { const g = W.groundY(p.pos.x + sx * s, p.pos.z + sz * s, y, 0.1); if (g < y - 2.1) { o.set(p.pos.x + sx * (s + 0.25), y - 0.5, p.pos.z + sz * (s + 0.25)); d.set(-sx, 0, -sz); const r = W.raycast(o, d, 1.4, grip); if (!r || !r.collider || !C.can()) return false; C.nx = r.nx; C.nz = r.nz; C.startWall(r, y); p.yaw = Math.atan2(-r.nx, -r.nz); p.anim.play('hang', { fade: 0.2, loop: true }); C.hang = true; return true; } } return false; };
  function spend(a) { p.useStamina(a); return p.exhausted; }
  C.update = (dt, I) => {
    const iy = I.y, ix = I.x, mag = Math.hypot(ix, iy); let ux = ix, uy = iy; if (C.leap) { C.leap.t += dt; ux = C.leap.x; uy = C.leap.y; if (C.leap.t > 0.34) C.leap = null; } const L = C.leap, vx = L ? 4.2 : 1.25 * p.climbSpeed, vy = L ? 4.6 : (uy > 0 ? 1.45 : 2.1) * p.climbSpeed; p.noise = mag > 0.1 ? 0.35 : 0.1;
    if (I.pressed('jump')) { if (!L) { if (iy < -0.35) { C.drop(4.6); p.vel.y = 5.2; p.yaw = wrapPi(p.yaw + Math.PI); C.lock = 0.5; p.coyote = 9; p.emitFx('jump'); return; } if (!spend(12)) { const a = mag > 0.25 ? Math.atan2(ix, iy) : 0; C.leap = { t: 0, x: Math.sin(a), y: Math.cos(a) }; p.emitFx('jump'); } } }
    if (I.pressed('dodge') || I.pressed('crouch')) { I.consume('dodge'); I.consume('crouch'); C.drop(0.6); return; }
    if (mag > 0.1 || L) { C.still = 0; if (spend((L ? 2 : uy > 0.2 ? 5.6 : 3.2) * dt * (1 + 0.5 * p.thin))) { C.drop(0.4); p.emitFx('slip'); return; } } else C.still += dt;
    return C.kind === 'wall' ? wall(dt, ux, uy, vx, vy, mag) : slope(dt, ux, uy, vx, vy);
  };
  function wall(dt, ux, uy, vx, vy, mag) {
    // right-hand side of a man facing the wall
    const rx = C.nz, rz = -C.nx, x0 = p.pos.x, y0 = p.pos.y, z0 = p.pos.z; let x = x0 + rx * ux * vx * dt, z = z0 + rz * ux * vx * dt, y = y0 + uy * vy * dt;
    const top = C.ledge(x0, y0, z0, C.nx, C.nz, 2.2, 0.14); let atTop = false;
    if (top) { const H = top.y - y; if (H < hands + 0.03) { atTop = true; if (uy > 0.35) { C.hang = false; p.stopRaw('hang', 0.1); C.mantle(top.y, C.nx, C.nz); return; } if (uy > -0.3) y = top.y - hands; } }
    if (C.hang !== atTop) { C.hang = atTop; if (atTop) p.playRaw('hang', { fade: 0.18, loop: true }); else p.stopRaw('hang', 0.18); }
    const ly = atTop ? y + 1.45 : y + 1.05; let hit = C.face(x, ly, z, C.nx, C.nz, 0.95), ok = hit && (hit.collider ? grip(hit.collider) : false);
    if (hit && !hit.collider) { p.pos.set(x, y, z); C.startSlope(); return; } // the masonry has given way to living rock
    if (!ok && !hit) { hit = C.face(x, y + 0.35, z, C.nx, C.nz, 0.95); ok = hit && hit.collider && grip(hit.collider); if (!ok && Math.abs(ux) > 0.2) { // round an outside corner
        const s = Math.sign(ux); o.set(x + rx * s * 0.45 - C.nx * (WALL + 0.3), ly, z + rz * s * 0.45 - C.nz * (WALL + 0.3)); d.set(-rx * s, 0, -rz * s); const r = W.raycast(o, d, 1.3, grip); if (r && r.collider) { C.nx = r.nx; C.nz = r.nz; C.col = r.collider; p.warp(r.point.x + r.nx * (WALL + 0.02), y0, r.point.z + r.nz * (WALL + 0.02)); return; } x = x0; z = z0; hit = C.face(x, ly, z, C.nx, C.nz, 0.95); ok = hit && hit.collider && grip(hit.collider); } }
    if (!ok) { if (uy > 0.1 && !hit) { const g = W.ground(x0 - C.nx * 0.75, z0 - C.nz * 0.75, y0 + 1, 0.2); if (g.y > y0 - 0.6) { C.mantle(Math.max(g.y, y0 + 0.05), C.nx, C.nz); return; } } y = Math.min(y, y0); hit = C.face(x0, y + 1.05, z0, C.nx, C.nz, 0.95) || C.face(x0, y + 0.3, z0, C.nx, C.nz, 0.95); if (!hit || !hit.collider || !grip(hit.collider)) { C.drop(0.5); return; } }
    if (Math.abs(ux) > 0.2) { const s = Math.sign(ux); o.set(x, y + 1.05, z); d.set(rx * s, 0, rz * s); const r = W.raycast(o, d, 0.46, c => !c.ramp); if (r && r.collider) { if (grip(r.collider)) { C.nx = r.nx; C.nz = r.nz; C.col = r.collider; p.warp(r.point.x + r.nx * WALL, y0, r.point.z + r.nz * WALL); return; } x = x0; z = z0; } } // inside corner
    const g = W.ground(x, z, y, 0.12); if (g.y >= y - 0.02 && uy < 0) { p.pos.set(x, g.y, z); C.hang = false; p.stopRaw('hang', 0.15); stand(); return; } if (g.y > y) y = g.y;
    if (hit && Math.abs(hit.nx) + Math.abs(hit.nz) > 0.5) { C.nx = hit.nx; C.nz = hit.nz; C.col = hit.collider; const wx = hit.point.x + hit.nx * WALL, wz = hit.point.z + hit.nz * WALL; x = damp(x, wx, 24, dt); z = damp(z, wz, 24, dt); }
    // a cornice or a lintel overhead stops him
    if (uy > 0) { o.set(x + C.nx * 0.05, y + 1.5, z + C.nz * 0.05); d.set(0, 1, 0); const r = W.raycast(o, d, 0.55); if (r) y = Math.min(y, y0); }
    p.vel.set((x - x0) / dt, (y - y0) / dt, (z - z0) / dt); p.pos.set(x, y, z); p.tiltTo = 0; p.yaw = dampAngle(p.yaw, Math.atan2(-C.nx, -C.nz), 14, dt);
  }
  function slope(dt, ux, uy, vx, vy) {
    const x0 = p.pos.x, z0 = p.pos.z, y0 = p.pos.y; W.normal(x0, z0, n3); const l = Math.hypot(n3.x, n3.z) || 1, nx = n3.x / l, nz = n3.z / l; C.ny = damp(C.ny, n3.y, 8, dt); const a = wrapPi(Math.atan2(nx, nz) - Math.atan2(C.nx, C.nz)) * (1 - Math.exp(-7 * dt)), c = Math.cos(a), s = Math.sin(a), ox = C.nx; C.nx = ox * c + C.nz * s; C.nz = C.nz * c - ox * s;
    const rx = C.nz, rz = -C.nx, h = Math.max(0.16, n3.y), x = x0 + (rx * ux * vx - nx * uy * vy * h) * dt, z = z0 + (rz * ux * vx - nz * uy * vy * h) * dt; p.pos.set(x, y0, z);
    o.set(x0, y0 + 0.9, z0); d.set(-C.nx, 0, -C.nz); const r = W.raycast(o, d, 0.75, cc => grip(cc) && cc.y1 > y0 + 1.4); if (r && r.collider && uy > 0) { C.startWall(r); return; } // a wall stands on the rock
    W.resolve(p.pos, 0.3, 1.6, 0.9); const g = W.ground(p.pos.x, p.pos.z, y0, 0.9); p.pos.y = g.y; if (g.collider) { stand(); return; } const n1 = W.normal(p.pos.x, p.pos.z, n3).y, ahead = W.normal(p.pos.x - C.nx * 0.7, p.pos.z - C.nz * 0.7, q).y; if (n1 > EASY || (uy > 0 && ahead > 0.9 && n1 > 0.66)) { stand(); p.warp(p.pos.x, p.pos.y, p.pos.z); return; } const wl = p.waterAt(p.pos.x, p.pos.z); if (wl != null && wl - p.pos.y > 1.3) { p.tiltTo = 0; C.lock = 0.3; p.setState('swim'); return; }
    p.vel.set((p.pos.x - x0) / dt, (p.pos.y - y0) / dt, (p.pos.z - z0) / dt); p.tiltTo = Math.PI / 2 - Math.acos(clamp(C.ny)); p.yaw = dampAngle(p.yaw, Math.atan2(-C.nx, -C.nz), 12, dt);
  }
  return C;
}
