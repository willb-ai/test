// Photoscanned CC0 rocks (tools/blender/bake_flora_rocks.py): silhouettes, normals, tone and occlusion of real boulders at three LODs.
// Loaded before the flora module is ready, so colliders fitted from the meshes never change under the player.
const SRC = new URL('../../assets/env/flora_rocks.bin', import.meta.url);
export const ROCKS = {};
try {
  const r = await fetch(SRC); if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
  for (const k in H) ROCKS[k] = { s: H[k].s, lods: H[k].l.map(([v, i, a, c, d, e]) => ({ v, p: new Int16Array(b, o + a, v * 4), n: new Int8Array(b, o + c, v * 4), c: new Uint8Array(b, o + d, v * 4), i: new Uint16Array(b, o + e, i) })) };
} catch (e) { console.warn('flora rocks: falling back to sculpted stones', e); }
/** add scanned rock k to a flora Geo. at [x,y,z], ry turn, s scale (number or [x,y,z]), tone linear rgb, moss 0..1 */
export function addRock(g, k, lod, { at = [0, 0, 0], ry = 0, s = 1, tone = [1, 1, 1], moss = 0, strata = 0 } = {}) {
  const R = ROCKS[k]; if (!R) return false; const L = R.lods[Math.min(lod, R.lods.length - 1)], q = R.s / 32767, c = Math.cos(ry), z = Math.sin(ry), S = Array.isArray(s) ? s : [s, s, s], b = g.len;
  for (let i = 0; i < L.v; i++) {
    const o = i * 4, x = L.p[o] * q * S[0], y = L.p[o + 1] * q * S[1], w = L.p[o + 2] * q * S[2]; let nx = L.n[o] / S[0], ny = L.n[o + 1] / S[1], nz = L.n[o + 2] / S[2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const ao = L.c[o + 3] / 255, f = (0.30 + 0.78 * ao) * 2 / 255;
    g.p.push(at[0] + x * c + w * z, at[1] + y, at[2] - x * z + w * c); g.n.push(nx * c + nz * z, ny, -nx * z + nz * c); g.t.push(0.9, 0.6); g.c.push(tone[0] * L.c[o] * f, tone[1] * L.c[o + 1] * f, tone[2] * L.c[o + 2] * f); g.f.push(moss, strata, 1); g.len++;
  }
  for (let i = 0; i < L.i.length; i++) g.i.push(b + L.i[i]); return true;
}
