// Cusco kit 6/6: the front door of the kit. Re-exports the five workshops, lays the ground, draws the far city and streams the near one.
// Owner: city planner. Data: ./plan.js. Text: docs/CUSCO_PLAN.md. Demo: ?demo=world/cusco/kit&site=<spine id|name>[&sky=][&lod=][&top=1]
//
//   const C = await createCusco(root?, { claim: { qasana: myModule } });   // ground + far city + streamer, ready to walk
//   C.update(dt)  every frame;  C.stats()  -> { near, mid, draws, tris, queue };  C.dispose()
// or piece by piece:
//   createCuscoGround()                       terrain cut by the plan (roads level, canals cut, belts stepped)
//   createFarCity(root)                       the whole city in ~30 draw calls, every unit can be switched off where a nearer model stands
//   createDistrictStreamer(root, { far })     builds units (cells of lots, landmarks, street tiles) near the camera, a few ms a frame
//   unitInto(mason, unit)                     one unit into your own Mason (district modules use this to take a cell and add to it)
import * as THREE from 'three';
import { G, clamp } from '../../core/ctx.js';
import { Mason } from './kit_mason.js';
import { lotInto } from './kit_lot.js';
import { NET, tileInto, canalInto } from './kit_net.js';
import { massInto, ushnuInto, qollqaInto, villasInto } from './kit_mass.js';
import * as P from './plan.js';
export * from './kit_mason.js'; export * from './kit_lot.js'; export * from './kit_net.js'; export * from './kit_mass.js'; export { PROPS, hook, jar, llama, basket, bundle, bowl, heap } from './kit_props.js';

// ---------------------------------------------------------------- units: everything the streamer can build, with a box to measure distance to
const lots = new Map(P.LOTS.map(l => [l.id, l]));
/** kind 'cell' (lots of one block group) | 'mark' (a palace or monument as massing) | 'net' (120 m tile of streets, canals, bridges, street furniture) */
export const UNITS = (() => {
  const U = []; for (const c of P.CELLS) if (c.lots.length) U.push({ id: c.id, kind: 'cell', district: c.district, x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1, cell: c });
  for (const l of P.LANDMARKS) { const r = Math.hypot(l.w, l.d) / 2, a = Math.abs(Math.cos(l.face || 0)), b = Math.abs(Math.sin(l.face || 0)), hw = (l.w * a + l.d * b) / 2, hd = (l.w * b + l.d * a) / 2; U.push({ id: l.id, kind: 'mark', district: P.districtAt(l.x, l.z)?.id || null, x0: l.x - Math.min(r, hw), z0: l.z - Math.min(r, hd), x1: l.x + Math.min(r, hw), z1: l.z + Math.min(r, hd), mark: l }); }
  U.push({ id: 'ushnu', kind: 'mark', district: 'haukaypata', x0: P.USHNU.x - 14, z0: P.USHNU.z - 14, x1: P.USHNU.x + 14, z1: P.USHNU.z + 14, ushnu: true });
  for (const t of NET) U.push({ id: t.id, kind: 'net', district: null, x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1, tile: t });
  for (const u of U) { u.x = (u.x0 + u.x1) / 2; u.z = (u.z0 + u.z1) / 2; u.y = P.groundAt(u.x, u.z); } return U;
})();
export const unit = id => UNITS.find(u => u.id === id);
/** build one unit into a Mason (world space). The Mason's lod decides the detail */
export function unitInto(b, u) {
  if (u.kind === 'cell') for (const id of u.cell.lots) lotInto(b, lots.get(id)); else if (u.ushnu) ushnuInto(b); else if (u.kind === 'mark') massInto(b, u.mark);
  else if (b.lod < 2) tileInto(b, u.tile); else for (const c of u.tile.canals) canalInto(b, c);   // from afar a street is a line in the terrain paint; the canal keeps its walls
  return b;
}
const dist = (u, x, z) => Math.hypot(Math.max(u.x0 - x, 0, x - u.x1), Math.max(u.z0 - z, 0, z - u.z1));
const free = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); });

// ---------------------------------------------------------------- ground
/** the plan's terrain: 1800 m, city in the middle, hills all round. opts go to createTerrain */
export async function createCuscoGround(o = {}) {
  const { createTerrain } = await import('../terrain.js');
  const T = createTerrain({ size: 1800, segments: o.segments || (G.quality > 1 ? 1024 : 768), height: P.planHeight, splat: P.planSplat, palette: 'andes', dry: .85, grass: o.grass ?? { kind: 'ichu', density: .35 }, far: o.far ?? { kind: 'andes', heroes: 6 }, ...o });
  return T;
}

// ---------------------------------------------------------------- far city: lod 2 of everything, merged into a few chunks; a unit is switched off by collapsing its own vertices
/** -> { group, hide(id), show(id), tris, draws, dispose() }. 3 x 4 chunks over the city, plus one for the granaries and farms of the valley. No shadows, no colliders */
export function createFarCity(root, { skip = [], valley = true, nx = 3, nz = 4 } = {}) {
  const g = new THREE.Group(); g.name = 'cusco:far'; const B = P.BOUNDS, ranges = new Map(), chunks = new Map(), no = new Set(skip); let tris = 0, draws = 0;
  for (const u of UNITS) { if (no.has(u.id) || no.has(u.district) && u.kind !== 'net') continue; const i = clamp(Math.floor((u.x - B.x0) / (B.x1 - B.x0) * nx), 0, nx - 1), j = clamp(Math.floor((u.z - B.z0) / (B.z1 - B.z0) * nz), 0, nz - 1), k = i + '_' + j; if (!chunks.has(k)) chunks.set(k, { k, b: new Mason(2, B.x0 + (i + .5) * (B.x1 - B.x0) / nx, 0, B.z0 + (j + .5) * (B.z1 - B.z0) / nz), units: [] }); const c = chunks.get(k), b = c.b, at = new Map(); for (const [key, q] of b.b) at.set(key, q.p.length); try { unitInto(b, u); } catch (e) { console.warn('cusco far', u.id, e.message); } const R = []; for (const [key, q] of b.b) { const a = at.get(key) || 0; if (q.p.length > a) R.push([k + ':' + key, a, q.p.length]); } ranges.set(u.id, R); }
  const meshes = new Map(); for (const c of chunks.values()) { const m = c.b.build('far.' + c.k, { cast: false }); tris += m.userData.tris; for (const o of m.children) { if (!o.geometry?.attributes.position) continue; const key = c.k + ':' + o.name.split(':').pop(); o.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage); meshes.set(key, { o, keep: o.geometry.attributes.position.array.slice() }); draws++; } g.add(m); }
  if (valley) { const b = new Mason(2, 0, 0, 0); qollqaInto(b); villasInto(b); const m = b.build('far.valley', { cast: false }); tris += m.userData.tris; draws += m.children.length; g.add(m); }
  const off = new Set(), set = (id, on) => { if (on === !off.has(id)) return; on ? off.delete(id) : off.add(id); for (const [key, a, e] of ranges.get(id) || []) { const m = meshes.get(key); if (!m) continue; const p = m.o.geometry.attributes.position; on ? p.array.set(m.keep.subarray(a, e), a) : p.array.fill(0, a, e); p.addUpdateRange(a, e - a); p.needsUpdate = true; } };
  root?.add(g); return { group: g, tris, draws, hide: id => set(id, false), show: id => set(id, true), has: id => ranges.has(id), dispose() { g.removeFromParent(); free(g); } };
}

// ---------------------------------------------------------------- streaming
/** a Mason at lod 1 that still leaves colliders: a landmark you can walk up to without paying for every stone */
class Solid extends Mason { collide(o) { const l = this.lod; this.lod = 0; super.collide(o); this.lod = l; } }
/**
 * Builds and drops units as the camera moves. Three states a unit: far (drawn by the far city), mid (lod 1, no colliders), near (lod 0, colliders, anchors).
 * o.far        a createFarCity() result: its copy of a unit is switched off while a nearer one stands
 * o.claim      { unitId | districtId : { enter(lod, unit), leave(unit), levels?: [0] | [0,1], far?: false } }  a hero module that draws this unit itself.
 *              levels = which of our levels it replaces (default [0]: we still draw it from the middle distance and afar); far:false = we never draw it
 * o.near/mid   override the distances of plan.LOD; o.ms = build time a frame (6); o.maxNear = near cells at once (plan.LOD.maxNear); o.maxMark = landmarks in full stone at once (default 0: one palace in full stone is ~300k triangles; at lod 1 with colliders the scan carries the joints. Hero modules claim them anyway)
 * o.onEnter(unit, group) / o.onLeave(unit)   near units only: put people on group.userData.anchors
 * -> { update(dt, pos?), warm(x, z), stats(), near(), anchors(type?), group, dispose() }
 */
export function createDistrictStreamer(root, o = {}) {
  const q = clamp(G.quality ?? 1, 0, 2), L = P.LOD, dNear = o.near ?? L.near[q], dMid = o.mid ?? L.mid[q], keep = L.keep, maxNear = o.maxNear ?? L.maxNear, ms = o.ms ?? 6, maxMark = o.maxMark ?? 0, far = o.far || null, claim = o.claim || {};
  const g = new THREE.Group(); g.name = 'cusco:stream'; root?.add(g); const S = new Map(), queue = []; let last = [1e9, 0, 1e9];
  const st = u => { let s = S.get(u.id); if (!s) S.set(u.id, s = { u, want: 2, have: 2, g: [null, null], cols: [], claim: claim[u.id] || (u.kind !== 'net' && claim[u.district]) || null, d: 1e9 }); return s; };
  const make = (u, lod) => { const soft = lod === 0 && u.kind === 'mark' && !u.stone, b = soft ? new Solid(1, u.x, 0, u.z) : new Mason(lod, u.x, 0, u.z); unitInto(b, u); const m = b.build(u.id + '.' + lod, { cast: lod === 0 || u.kind === 'mark' }); m.userData.unit = u.id; return m; };
  const owns = (s, lod) => s.claim && (s.claim.levels || [0]).includes(lod);
  function apply(s) { // show exactly the level we have; tell the far city and the world
    const lv = s.have; for (let i = 0; i < 2; i++) if (s.g[i]) s.g[i].visible = i === lv && !owns(s, i);
    if (far && !(s.claim && s.claim.far === false)) lv < 2 ? far.hide(s.u.id) : far.show(s.u.id);
    const nearNow = lv === 0; if (nearNow && !s.in) { s.in = true; if (owns(s, 0)) s.claim.enter?.(0, s.u); else if (s.g[0]) { s.cols = G.world ? s.g[0].userData.colliders.map(c => c.type === 'cyl' ? G.world.addCyl(c) : G.world.addBox(c)) : []; o.onEnter?.(s.u, s.g[0]); } }
    else if (!nearNow && s.in) { s.in = false; if (owns(s, 0)) s.claim.leave?.(s.u); else { for (const c of s.cols) G.world?.remove(c); s.cols = []; o.onLeave?.(s.u); } }
    if (s.claim && owns(s, 1) && !owns(s, 0)) lv === 1 ? s.claim.enter?.(1, s.u) : 0;
  }
  function step(s) { // one build towards what is wanted; returns true when it cost time
    const w = s.want; if (w === s.have) return false; let cost = false; if (w < 2 && !s.g[w] && !owns(s, w)) { try { s.g[w] = make(s.u, w); g.add(s.g[w]); } catch (e) { console.warn('cusco unit', s.u.id, w, e.message); s.g[w] = new THREE.Group(); } cost = true; } s.have = w; apply(s); return cost;
  }
  const drop = s => { for (let i = 0; i < 2; i++) if (s.g[i] && i !== s.have) { s.g[i].removeFromParent(); free(s.g[i]); s.g[i] = null; } };
  function plan(x, z) {
    const N = [], K = []; for (const u of UNITS) { const d = dist(u, x, z), s = S.get(u.id); if (d > dMid + keep * 2 && !s) continue; const t = st(u); t.d = d; const h = t.have; let w = d < dNear + (h === 0 ? keep : 0) ? 0 : d < dMid + (h <= 1 ? keep : 0) ? 1 : 2; if (t.claim && t.claim.far === false && w === 2) w = 1; t.want = w; if (w === 0 && u.kind === 'cell') N.push(t); else if (u.kind === 'mark' && !owns(t, 0)) K.push(t); }
    if (N.length > maxNear) { N.sort((a, b) => a.d - b.d); for (const t of N.slice(maxNear)) t.want = 1; }
    K.sort((a, b) => a.d - b.d); K.forEach((t, i) => { const stone = i < maxMark && t.d < dNear * .45; if (stone !== !!t.u.stone && t.g[0] && (t.have !== 0 || t.d > 1)) { t.g[0].removeFromParent(); free(t.g[0]); t.g[0] = null; if (t.have === 0) { t.have = 1; t.in && (t.in = false, t.cols.forEach(c => G.world?.remove(c)), t.cols = []); } } if (!t.g[0]) t.u.stone = stone; });
    queue.length = 0; for (const t of S.values()) if (t.want !== t.have) queue.push(t); queue.sort((a, b) => (a.want - b.want) || (a.d - b.d));
  }
  const A = {
    group: g, units: S,
    /** call every frame. pos defaults to the player, else the camera */
    update(dt, pos) { const p = pos || G.player?.pos || G.player?.position || G.camera.position, x = p.x, z = p.z; if (Math.hypot(x - last[0], z - last[2]) > 4 || queue.length) { if (Math.hypot(x - last[0], z - last[2]) > 4) { last = [x, 0, z]; plan(x, z); } const t0 = performance.now(); while (queue.length) { const s = queue.shift(); if (step(s) && performance.now() - t0 > ms) break; } if (!queue.length) for (const s of S.values()) { drop(s); if (s.have === 2 && s.d > dMid + keep * 3) S.delete(s.u.id); } } },
    /** build everything wanted around a point now (loading screen, cut to a new place) */
    warm(x, z) { last = [x, 0, z]; plan(x, z); while (queue.length) step(queue.shift()); for (const s of S.values()) drop(s); return A; },
    near: () => [...S.values()].filter(s => s.have === 0).map(s => s.u),
    /** anchors of the near units: { type:'hook'|'work'|'sit'|'door'|'fire'..., x,y,z,yaw, ... } */
    anchors(type) { const R = []; for (const s of S.values()) if (s.have === 0 && s.g[0]) for (const a of s.g[0].userData.anchors || []) if (!type || a.type === type) R.push(a); return R; },
    stats() { let near = 0, mid = 0, draws = 0, tris = 0, nt = 0; const by = {}; for (const s of S.values()) { const m = s.g[s.have]; if (s.have === 0) near++; else if (s.have === 1) mid++; if (m && m.visible) { draws += m.children.length; tris += m.userData.tris || 0; if (s.have === 0) nt += m.userData.tris || 0; const k = s.u.kind + s.have; by[k] = (by[k] || 0) + (m.userData.tris || 0); } } return { near, mid, draws, tris, nearTris: nt, by, queue: queue.length, far: far ? { draws: far.draws, tris: far.tris } : null }; },
    dispose() { for (const s of S.values()) { s.want = 2; s.have = 2; apply(s); for (const m of s.g) if (m) free(m); } S.clear(); g.removeFromParent(); },
  }; return A;
}

/** the whole planned city, ready to walk: ground (unless o.ground === false or G.terrain exists), far city, streamer. o.claim / o.skip: see above */
export async function createCusco(root, o = {}) {
  const group = new THREE.Group(); group.name = 'cusco'; (root || G.scene).add(group); let T = null; if (o.ground !== false && !G.terrain) { T = G.terrain = await createCuscoGround(o.terrain || {}); group.add(T.group); }
  const skip = [...(o.skip || []), ...Object.entries(o.claim || {}).filter(([, c]) => c.far === false).map(([k]) => k)], far = createFarCity(group, { skip }), stream = createDistrictStreamer(group, { ...o, far });
  return { group, terrain: T, far, stream, plan: P, update: (dt, pos) => stream.update(dt, pos), stats: () => stream.stats(), dispose() { stream.dispose(); far.dispose(); group.removeFromParent(); } };
}

// ---------------------------------------------------------------- demo
const NAMED = { // [eye x, z, look x, z, lift above the ground, fov]
  sand: [-80, 70, 60, -60, 1.7, 56], canal: [-107.5, 70, -100, -120, 1.7, 52, -.03], lane: [-300, -352, -250, -280, 1.7, 56], ward: [350, -40, 380, 60, 1.7, 56], roofs: [40, -70, 140, 300, 34, 56, -.12], colca: [56, -300, 40, 100, 1.7, 52], fort: [60, -420, 70, -540, 1.7, 52], east: [420, 40, 100, 20, 1.7, 52], sun: [100, 330, 106, 402, 1.7, 52],
};
export async function demo(G_, q) {
  const t0 = performance.now(); G.sky.set({ reset: true, preset: q.get('sky') || 'cusco' }); const ov = Object.fromEntries(['time', 'dust', 'dustH', 'sunEl', 'sunAz', 'cloud', 'shafts', 'fogNear', 'fogFar'].filter(k => q.has(k)).map(k => [k, +q.get(k)])); if (Object.keys(ov).length) G.sky.set(ov); G.sky.update?.(.02);
  const C = await createCusco(null, { terrain: q.has('segs') ? { segments: +q.get('segs') } : {}, near: q.has('near') ? +q.get('near') : undefined, mid: q.has('mid') ? +q.get('mid') : undefined }), t1 = performance.now(); G.cusco = C; window.__cusco = C;
  const H = (x, z) => G.terrain ? G.terrain.heightAt(x, z) : P.surfaceAt(x, z);
  const view = window.__view = name => { let c; const s = P.SPINE.find(p => p.id === name), n = NAMED[name]; if (s) c = [s.at[0], s.at[1], s.look[0], s.look[1], 1.7, s.fov || 54]; else if (n) c = n; else { const v = String(name).split(',').map(Number); if (v.length < 4 || v.some(isNaN)) throw new Error('no view ' + name + '; have ' + [...P.SPINE.map(p => p.id), ...Object.keys(NAMED)].join(' ')); c = [v[0], v[1], v[2], v[3], v[4] ?? 1.7, v[5] ?? 54]; }
    const y = H(c[0], c[1]) + c[4], d = Math.hypot(c[2] - c[0], c[3] - c[1]), ty = d > 120 ? H(c[2], c[3]) + 8 : y + (c[6] ?? .04) * d; window.__cam = [c[0], y, c[1], c[2], ty, c[3], c[5]]; G.camera.position.set(c[0], y, c[1]); G.camera.lookAt(c[2], ty, c[3]); const t = performance.now(); C.stream.warm(c[0], c[1]); const S = C.stats(); return { name, ms: Math.round(performance.now() - t), ...S }; };
  window.__top = (x = 0, z = 0, h = 900) => { window.__cam = [x, h, z + 1, x, 0, z, 60]; C.stream.warm(x, z); return C.stats(); };
  window.__info = () => { const i = G.renderer.info.render; const s = C.stats(); return { calls: i.calls, triangles: i.triangles, stream: s.tris, streamDraws: s.draws, near: s.near, mid: s.mid, by: s.by }; };
  const r = q.has('top') ? window.__top() : view(q.get('site') || 'the_square'); G.demoTick = dt => C.update(dt, G.camera.position);
  console.log('cusco kit: ground+far', Math.round(t1 - t0), 'ms; far', C.far.draws, 'draws', C.far.tris, 'tris;', JSON.stringify(r));
}
