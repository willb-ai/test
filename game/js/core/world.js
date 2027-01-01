// Collision world: heightfield terrain + rotated boxes + cylinders in a hash grid. Metres, Y up.
import * as THREE from 'three';
import { G } from './ctx.js';
const CELL = 8, key = (i, j) => i * 73856093 ^ j * 19349663;
export function createWorld() {
  let grid = new Map(), all = new Set(), stamp = 0;
  const cells = (c, fn) => { const r = c.bound; for (let i = Math.floor((c.x - r) / CELL); i <= Math.floor((c.x + r) / CELL); i++) for (let j = Math.floor((c.z - r) / CELL); j <= Math.floor((c.z + r) / CELL); j++) fn(key(i, j)); };
  const insert = c => { cells(c, k => { let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); }); all.add(c); return c; };
  const near = (x, z, r, out = []) => {
    stamp++; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
      const a = grid.get(key(i, j)); if (a) for (const c of a) if (c.s !== stamp && c.on) { c.s = stamp; out.push(c); }
    } return out;
  };
  // local-space distance helpers
  const local = (c, x, z) => { const dx = x - c.x, dz = z - c.z; return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos]; };
  const topAt = (c, lx, lz) => c.ramp ? c.y0 + (c.y1 - c.y0) * Math.min(1, Math.max(0, (lz + c.d / 2) / c.d)) : c.y1; // ramp rises toward local +Z
  const W = {
    near, all,
    /** Box centred on x,z, base at y, size w(x) h d(z), yaw ry. opts: climb(bool, default true), ramp(bool: slope rising to local +Z), walk(bool), tag, cam(false = camera ignores) */
    addBox({ x, y = 0, z, w, h, d, ry = 0, climb = true, ramp = false, walk = true, tag = null, cam = true }) {
      return insert({ type: 'box', x, z, w, d, y0: y, y1: y + h, cos: Math.cos(ry), sin: Math.sin(ry), ry, climb, ramp, walk, tag, cam, on: true, bound: Math.hypot(w, d) / 2, s: 0 });
    },
    addCyl({ x, y = 0, z, r, h, climb = false, walk = true, tag = null, cam = true }) { return insert({ type: 'cyl', x, z, r, y0: y, y1: y + h, climb, walk, tag, cam, on: true, bound: r, s: 0 }); },
    remove(c) { if (!c) return; cells(c, k => { const a = grid.get(k); if (a) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } }); all.delete(c); },
    clear() { grid = new Map(); all.clear(); },
    terrainAt: (x, z) => G.terrain ? G.terrain.heightAt(x, z) : 0,
    /** Highest walkable surface at x,z whose top is <= y+step. Returns {y, collider|null} */
    ground(x, z, y = Infinity, step = 0.45) {
      let best = W.terrainAt(x, z), hit = null;
      for (const c of near(x, z, 0.1)) {
        if (!c.walk) continue; let top;
        if (c.type === 'cyl') { if (Math.hypot(x - c.x, z - c.z) > c.r) continue; top = c.y1; }
        else { const [lx, lz] = local(c, x, z); if (Math.abs(lx) > c.w / 2 || Math.abs(lz) > c.d / 2) continue; top = topAt(c, lx, lz); }
        if (top > best && top <= y + step) { best = top; hit = c; }
      } return { y: best, collider: hit };
    },
    groundY: (x, z, y, step) => W.ground(x, z, y, step).y,
    /** Terrain normal */
    normal(x, z, out = new THREE.Vector3()) { const e = 0.6; return out.set(W.terrainAt(x - e, z) - W.terrainAt(x + e, z), 2 * e, W.terrainAt(x, z - e) - W.terrainAt(x, z + e)).normalize(); },
    /** Push a vertical capsule out of colliders. Mutates pos (feet). Returns array of {collider, nx, nz} touched. */
    resolve(pos, radius = 0.35, height = 1.75, step = 0.45) {
      const hits = []; for (let it = 0; it < 2; it++) for (const c of near(pos.x, pos.z, radius + 0.5)) {
        if (pos.y + height < c.y0) continue;
        if (c.type === 'cyl') {
          if (c.walk && c.y1 <= pos.y + step) continue; if (c.y1 <= pos.y) continue;
          const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz) || 1e-4, m = c.r + radius; if (d >= m) continue;
          pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; hits.push({ collider: c, nx: dx / d, nz: dz / d });
        } else {
          const [lx, lz] = local(c, pos.x, pos.z), hw = c.w / 2, hd = c.d / 2, top = topAt(c, lx, lz);
          if (c.walk && top <= pos.y + step) continue; if (top <= pos.y) continue;
          const qx = Math.max(-hw, Math.min(hw, lx)), qz = Math.max(-hd, Math.min(hd, lz)); let dx = lx - qx, dz = lz - qz, d = Math.hypot(dx, dz), nx, nz, push;
          if (d > 1e-5) { if (d >= radius) continue; nx = dx / d; nz = dz / d; push = radius - d; }
          else { const px = hw - Math.abs(lx), pz = hd - Math.abs(lz); if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; push = px + radius; } else { nx = 0; nz = Math.sign(lz) || 1; push = pz + radius; } }
          const wx = nx * c.cos + nz * c.sin, wz = -nx * c.sin + nz * c.cos; pos.x += wx * push; pos.z += wz * push; hits.push({ collider: c, nx: wx, nz: wz });
        }
      } return hits;
    },
    /** Ray vs terrain + colliders. Returns {t, point, collider|null, nx,nz} or null. dir normalised. filter(c)->bool */
    raycast(o, dir, max = 100, filter = null) {
      let best = max, hit = null; const steps = Math.ceil(max / 0.5), p = new THREE.Vector3(), seen = new Set();
      for (let i = 1, pt = 0; i <= steps; i++) {
        const t = Math.min(max, i * 0.5); if (pt > best) break; p.copy(dir).multiplyScalar(t).add(o);
        if (G.terrain && p.y < W.terrainAt(p.x, p.z)) { let a = pt, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; p.copy(dir).multiplyScalar(m).add(o); p.y < W.terrainAt(p.x, p.z) ? b = m : a = m; } if (b < best) { best = b; hit = { t: b, collider: null, nx: 0, nz: 0 }; } }
        for (const c of near(p.x, p.z, 0.6)) { if (seen.has(c) || (filter && !filter(c))) continue; seen.add(c); const r = rayC(c, o, dir); if (r && r.t < best) { best = r.t; hit = r; } }
        pt = t;
      }
      if (hit) hit.point = dir.clone().multiplyScalar(hit.t).add(o); return hit;
    },
    /** true when nothing solid between two points */
    clear_los(a, b) { const d = b.clone().sub(a), l = d.length(); if (l < 0.01) return true; return !W.raycast(a, d.multiplyScalar(1 / l), l - 0.2); },
  };
  function rayC(c, o, d) {
    if (c.type === 'cyl') {
      const ox = o.x - c.x, oz = o.z - c.z, a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), q = ox * ox + oz * oz - c.r * c.r; const D = b * b - 4 * a * q; if (D < 0 || a < 1e-9) return null;
      const t = (-b - Math.sqrt(D)) / (2 * a); if (t < 0) return null; const y = o.y + d.y * t; if (y < c.y0 || y > c.y1) return null; return { t, collider: c, nx: (ox + d.x * t) / c.r, nz: (oz + d.z * t) / c.r };
    }
    const [ox, oz] = local(c, o.x, o.z), dx = d.x * c.cos - d.z * c.sin, dz = d.x * c.sin + d.z * c.cos; let t0 = 0, t1 = 1e9, ax = -1, sg = 0;
    for (const [i, p, v, lo, hi] of [[0, ox, dx, -c.w / 2, c.w / 2], [1, o.y, d.y, c.y0, c.y1], [2, oz, dz, -c.d / 2, c.d / 2]]) {
      if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return null; continue; } let a = (lo - p) / v, b = (hi - p) / v, s = -1; if (a > b) { [a, b] = [b, a]; s = 1; } if (a > t0) { t0 = a; ax = i; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return null;
    } if (ax < 0) return null; const nx = ax === 0 ? sg : 0, nz = ax === 2 ? sg : 0; return { t: t0, collider: c, nx: nx * c.cos + nz * c.sin, nz: -nx * c.sin + nz * c.cos };
  }
  return W;
}
