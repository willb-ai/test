// cusco level: the wards of the nations round the core. Every lot of the master plan (world/cusco/plan.js: an owner, a trade, a wall habit, a colour) is set down once
// on the valley sides and along the road in, in the order of the homelands, instead of the plain fill. From afar: one mesh a material and quarter; near: the real yard. Owner: level cusco.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import { LOTS } from '../world/cusco/plan.js';
import { Mason } from '../world/cusco/kit_mason.js';
import { lotInto } from '../world/cusco/kit_lot.js';
import { groundH, CUSCO_PLAN } from '../world/hero_cusco.js';
import { northCarve, saphiX, tullX } from '../world/hero_cusco_plan.js';
/** a middle-distance mason that still leaves things to bump into */
class Solid extends Mason { collide(o) { const l = this.lod; this.lod = 0; super.collide(o); this.lod = l; } }
// where the plain fill is taken away (hero frame)
export const CLEAR = [[-252, -79, -116, 304], [132, 244, -114, 324], [-57, 64, -222, -114], [64.5, 121, -156, -54], [-24, 96, 305.5, 396], [93.5, 121, 187, 305], [-62, -25, 307, 342]], cleared = (x, z) => CLEAR.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
const road = (x, z) => z < -108 ? northCarve().dist(x, z) : 99;
// quarter: [name, x0, x1, z0, z1, districts in order]
const Q = [
  ['hanan core', -56, 60, -212, -114.5, ['yachaywasi', 'cusicancha', 'panaca'], 2.4], ['coracora side', 67, 119, -152, -56, ['panaca', 'stores', 'cusicancha'], 2.4], ['hurin core', -18, 92, 307, 400, ['stores', 'panaca'], 2.4],
  ['west low', -166, -80, 54, 306, ['pichu', 'chaquillchaca']], ['west high', -268, -172, -96, 300, ['cayaocachi', 'quillipata', 'chaquillchaca']], ['kusipata north', -168, -76, -118, -52, ['quillipata', 'pichu']],
  ['east low', 133, 196, -112, 322, ['munaycenca', 'tococachi']], ['east high', 200, 262, -60, 322, ['pumacurcu', 'rimacpampa', 'kantutpata', 'tococachi', 'munaycenca']],
  ['carmenca', -214, 34, -338, -212, ['carmenca', 'huacapuncu', 'kantutpata']], ['hawk road', -214, -84, -208, -122, ['huacapuncu', 'carmenca', 'chaquillchaca']], ['under the hawk', 36, 128, -300, -216, ['pumacurcu', 'kantutpata', 'carmenca']], ['west heights', -360, -275, -120, 320, ['chaquillchaca', 'cayaocachi', 'quillipata']], ['far bank', 134, 262, 326, 404, ['munaycenca', 'rimacpampa', 'tococachi']], ['tail', -230, -76, 310, 440, ['rimacpampa', 'pichu', 'munaycenca']],
];
export function layRing() {
  const pool = {}, out = []; for (const l of LOTS) (pool[l.district] ||= []).push(l); for (const l of LOTS) if (Math.max(l.w, l.d) < 44) pool[l.district].push({ ...l, id: l.id + 'b', seed: l.seed + 7919, n: l.n + 311, hook: null, h: l.h * (.9 + (l.n % 5) * .05) }); const R = rng(168);
  for (const [name, x0, x1, z0, z1, ds, lane = 3.2] of Q) { let k = 0, guard = 0, z = z0, row = 0; const take = (W, D) => { for (let t = 0; t < ds.length * 2; t++) { const p = pool[ds[k % ds.length]]; k += t % 2 ? 1 : 0; if (!p?.length) { k++; continue; } const i = p.findIndex(l => l.w <= W && l.d <= D); if (i >= 0) { k++; return p.splice(i, 1)[0]; } k++; } return null; };
    while (z < z1 - 16 && guard < 900) { let x = x0 + R() * 5, deep = 0; const face = row % 2 ? Math.PI : 0, made = []; while (x < x1 - 14) { const l = take(Math.min(46, x1 - x), Math.min(46, z1 - z)); if (!l) break; const cx = x + l.w / 2, cz = z + l.d / 2, hs = []; for (const u of [-.5, 0, .5]) for (const v of [-.5, 0, .5]) hs.push(groundH(cx + u * l.w, cz + v * l.d)); const low = Math.min(...hs), high = Math.max(...hs), r = Math.hypot(l.w, l.d) / 2;
        const bad = road(cx, cz) < r + 2.5 || high - low > 13 || Math.abs(cx - saphiX(cz)) < l.w / 2 + 4.5 || Math.abs(cx - tullX(cz)) < l.w / 2 + 4.5; if (bad) { pool[l.district].push(l); x += 7; if (++guard > 900) break; continue; }
        const y = Math.max(low + 1, hs[4] + (high - hs[4]) * .35), gz = cz + (face ? -1 : 1) * l.d / 2, c = { ...l, x: cx, z: cz, y, ry: face + (R() - .5) * .07, low, high, gateY: Math.min(y, groundH(cx, gz)), q: name }; out.push(c); made.push(c); deep = Math.max(deep, l.d); x += l.w + lane + (R() < .14 ? 4 + R() * 6 : R() * 1.5); }
      if (!deep) { z += 12; row++; continue; } if (face) for (const c of made) c.z += deep - c.d; z += deep + (row % 2 ? 2.4 : 5.4 + R() * 2); row++; } }
  return out;
}
/** -> { group, update(c), casters:[geometry], lots, stats } */
export function buildRing(L) {
  const lots = layRing(), g = new THREE.Group(); g.name = 'cusco ring'; L.group.add(g); const Z = new Map(); const side = l => l.z < -50 ? 'north' : l.x > 60 ? 'east' : 'west', mid = { north: [-60, -220], east: [190, 140], west: [-200, 140] }; // three welds, not fourteen: what is out of sight behind the eye costs less than asking for it piece by piece
  for (const l of lots) { const k = side(l); if (!Z.has(k)) Z.set(k, { b: new Mason(2, mid[k][0], 0, mid[k][1]), L: [] }); Z.get(k).L.push(l); }
  const S = [], casters = [], parts = new Map(); for (const [k, q] of Z) { const own = []; for (const l of q.L) { const at = new Map(); for (const [n, e] of q.b.b) at.set(n, e.p.length); try { lotInto(q.b, l); } catch (e) { console.warn('ring', l.id, e.message); } const s = { l, r: [], on: null, g: null, box: null, rad: Math.hypot(l.w, l.d) / 2 }; for (const [n, e] of q.b.b) { const a = at.get(n) || 0; if (e.p.length > a) s.r.push([k + ':' + n, a, e.p.length]); } own.push(s); S.push(s); }
    const m = q.b.build('ring.' + k, { cast: false }); for (const o of [...m.children]) { const a = o.geometry.attributes.position; if (!a) continue; parts.set(k + ':' + o.name.split(':').pop(), { a, keep: a.array.slice() }); const w = new Float32Array(a.array); for (let i = 0; i < w.length; i += 3) { w[i] += m.position.x; w[i + 1] += m.position.y; w[i + 2] += m.position.z; } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.BufferAttribute(w, 3)); c.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: w.length / 3 }, (_, i) => i), 1)); c.computeBoundingSphere(); casters.push(c); } g.add(m); void own; }
  for (const s of S) { const l = s.l; s.box = G.world.addBox({ x: l.x, z: l.z, y: l.low - 1, w: l.w - .4, d: l.d - .4, h: l.y - l.low + 4.2, ry: l.ry, climb: false }); }
  const show = (s, far) => { for (const [k, a, e] of s.r) { const p = parts.get(k); if (!p) continue; far ? p.a.array.set(p.keep.subarray(a, e), a) : p.a.array.fill(0, a, e); p.a.addUpdateRange(a, e - a); p.a.needsUpdate = true; } };
  const gap = (l, c) => { const dx = c.x - l.x, dz = c.z - l.z, k = Math.cos(l.ry), q = Math.sin(l.ry), u = Math.abs(dx * k - dz * q) - l.w / 2, v = Math.abs(dx * q + dz * k) - l.d / 2; return Math.hypot(Math.max(0, u), Math.max(0, v), Math.max(0, c.y - l.y - 12)); };
  let t = 0; const A = { group: g, lots, casters, S, hidden: false, max: [2, 4, 7][G.quality ?? 1], reach: [26, 40, 60][G.quality ?? 1],
    /** the few yards beside the eye are real: walls with thickness, work in the sun, a gate to walk through */
    update(c, all) { if (A.hidden) return; if (!all && t++ % 6) return; for (const s of S) s.d = gap(s.l, c); const N = S.filter(s => s.d < A.reach).sort((a, b) => a.d - b.d).slice(0, A.max), want = new Set(N);
      for (const s of S) if (s.g && !want.has(s) && s.d > A.reach * .2 + (s.on ? 8 : 0)) { g.remove(s.g); s.g.traverse(o => o.geometry?.dispose()); for (const q of s.cols) G.world.remove(q); s.g = null; s.on = false; show(s, true); s.box = G.world.addBox(s.boxSpec || (s.boxSpec = { x: s.l.x, z: s.l.z, y: s.l.low - 1, w: s.l.w - .4, d: s.l.d - .4, h: s.l.y - s.l.low + 4.2, ry: s.l.ry, climb: false })); }
      for (const s of N) { if (s.g) continue; const b = new Solid(1, s.l.x, 0, s.l.z); try { lotInto(b, s.l); } catch (e) { console.warn('ring near', s.l.id, e.message); continue; } s.g = b.build('yard.' + s.l.id, { cast: false }); g.add(s.g); s.on = true; G.world.remove(s.box); s.cols = s.g.userData.colliders.map(q => q.type === 'cyl' ? G.world.addCyl(q) : G.world.addBox(q)); show(s, false); if (!all) break; } },
    hide(b) { A.hidden = b; g.visible = !b; }, stats: () => ({ lots: lots.length, near: S.filter(s => s.g).length, by: lots.reduce((o, l) => (o[l.q] = (o[l.q] || 0) + 1, o), {}) }) };
  void CUSCO_PLAN; return A;
}
/** run fn while the plain fill's own boxes are kept out of the world */
export async function withoutFill(fn) { const W = G.world, add = W.addBox; W.addBox = o => !o.tag && o.climb == null && o.ry == null && o.w > 18 && o.w < 42 && o.d > 16 && o.d < 36 && cleared(o.x, o.z) ? null : add(o); try { return await fn(); } finally { W.addBox = add; } }
