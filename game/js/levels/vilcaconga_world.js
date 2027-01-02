// VILCACONGA, the place. North (-Z) the dry gorge of the Apurimac and its two bridges; south of it a knife ridge climbing into the moon,
// a folded bench where nothing can be seen, a ruined corral where Soto's men stand in a ring, and the hill that "stood up". Far south-east,
// the plain of Jaquijahuana. Used only by vilcaconga.js. Pure functions first (terrain), then build(L) (scenery).
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { flatten, pathDist } from '../world/terrain.js';
import { mat } from '../render/materials.js';
import { createRoad, roadCarve } from '../world/roads.js';
import * as INCA from '../world/inca.js';
import * as P from '../world/props.js';
import * as MON from '../world/monuments.js';

// The finished battle set for this ridge belongs to world/arenas.js. Until it exists this file builds its own ring; when it does, its ground and
// scenery are laid over ours (the ring floor itself stays flat, because the staging stands on it). ?noarena=1 keeps ours.
let ARENA = null; try { const m = await import('../world/arenas.js'); if (typeof m.arenaVilcacongaRidge === 'function' && m.arenaVilcacongaRidge.plan && !/noarena/.test(globalThis.location?.search || '')) ARENA = m.arenaVilcacongaRidge; } catch (e) { ARENA = null; }
export const T = (f, d = null) => { try { return f(); } catch (e) { console.warn('[vilca] ' + (e?.message || e)); return d; } };
// ------------------------------------------------------------------------------------------------ the line of the land
export const DEPTH = 128;
export const zc = x => -436 + 34 * Math.sin(x / 160) + 14 * (Math.sin(x / 67 + 1) - Math.sin(1));
export const rimW = x => 32 + 30 * smooth(24, 150, Math.abs(x)) + 8 * noise2(x / 40, 3.3) * smooth(20, 80, Math.abs(x));
const floorW = x => 10 + 5 * noise2(x / 50, 9.1);
export const BRIDGE = { x: 0, z: -436, len: 64, n: -468, s: -404 };
export const TWIN = { x: -34 };
/** crest of the knife ridge = the road, [x, z, y] */
export const RIDGE = [[0, -398, 0], [24, -342, 19], [-8, -270, 50], [36, -192, 86], [6, -112, 122], [60, -38, 152], [112, 38, 176]];
export const CALL_FROM = { x: 96, z: 58 };
export const SHOULDER = { x: 112, z: 38, y: 176 };
export const RING = { x: -30, z: 372, y: 168, r: 15 };
export const PLAIN = { x: 455, z: 455, y: 188, r: 100 };
export const OVER = { x: 54, z: zc(54) - rimW(54) - 5 };
export const HOUSE = { x: -84, z: -524 };
export const START = { x: -33, z: -592 };
export const ROAD_N = [[-52, -676], [-40, -612], [-14, -548], [0, -506], [0, -477]];
export const ROAD_H = [[-30, 392], [-8, 440], [-52, 500], [-18, 566], [-44, 660]];
let aPlan;
const arenaPlan = () => { if (aPlan === undefined) { aPlan = null; if (ARENA) try { const q = ARENA.plan({ x: RING.x, y: RING.y, z: RING.z, ry: 0 }); if (q && typeof q.height === 'function' && (q.hx || 0) < 280 && (q.hz || 0) < 280) aPlan = q; } catch (e) { aPlan = null; } } return aPlan; };
const along = (pts, x, z) => { let m = 1e9, y = 0, s = 0, acc = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (L * L)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < m) { m = d; y = lerp(a[2], b[2], t); s = acc + L * t; } acc += L; } return [m, y, s]; };
export const ridgeAt = (x, z) => along(RIDGE, x, z);

function south(x, z, n, n2) {
  const [dR, yR] = along(RIDGE, x, z);
  const O = 150 * smooth(-420, 140, z) ** 1.2 * (0.55 + 0.3 * fbm(x / 170 + 3, z / 170, 3)) + 55 * ridged(x / 150 + 1.3, z / 150, 3) * smooth(-400, -250, z);
  const fall = 74 * (1 - Math.exp(-((Math.max(0, dR - 3.5) / 40) ** 1.6)));
  let h = lerp(O, yR - fall + 5 * n2 * smooth(6, 34, dR) + 9 * n * smooth(20, 80, dR), 1 - smooth(90, 220, dR));
  // the bench: hummocks and one long hollow where the mist lies
  const wB = smooth(10, 80, z) * (1 - smooth(210, 330, Math.abs(x - 30)));
  const bench = 176 - (z - 38) * 0.025 + 7 * noise2(x / 41 + 5, z / 41) + 3 * noise2(x / 14, z / 14 + 2) - 17 * Math.exp(-(((z - 170) / 55) ** 2));
  h = lerp(h, bench, wB);
  // the hill that stood up
  const wH = smooth(392, 432, z) * (1 - smooth(260, 380, Math.abs(x + 30)));
  const hill = 168 + 240 * smooth(392, 660, z) ** 0.8 * (0.8 + 0.2 * Math.cos((x + 30) / 210)) + 9 * ridged(x / 60, z / 60, 2) * smooth(400, 470, z);
  h = lerp(h, hill, wH);
  h = flatten(h, x, z, RING.x, RING.z, RING.r + 1, RING.y, 14);
  h = flatten(h, x, z, PLAIN.x, PLAIN.z, PLAIN.r, PLAIN.y, 70);
  return h;
}
export function base(x, z) {
  const n = fbm(x / 90, z / 90, 4), n2 = noise2(x / 23, z / 23), c = zc(x), d = z - c, ad = Math.abs(d);
  let h;
  if (d < 0) { h = 2.5 * n + 1.2 * n2 * smooth(40, 90, -d) + 34 * smooth(70, 260, -d) * (0.5 + 0.6 * fbm(x / 140 + 7, z / 140, 3)) * smooth(30, 120, Math.abs(x + 20)); h = flatten(h, x, z, 0, -484, 15, 0, 22); h = flatten(h, x, z, OVER.x, OVER.z, 5, 0.6, 9); h = flatten(h, x, z, HOUSE.x, HOUSE.z, 9, 4, 12); }
  else h = south(x, z, n, n2);
  const wr = rimW(x), wf = floorW(x);
  if (ad < wr) { const t = clamp((ad - wf) / (wr - wf)), k = t ** 2.4, ledge = 5 * Math.sin(t * 19 + n2 * 2) * t * (1 - t); h = lerp(-DEPTH + 2.5 * n2, h, k) + ledge; }
  return h;
}
// roads: cut before the terrain is made
let carves = null;
function getCarves() { return carves ||= [T(() => roadCarve(ROAD_N, 3.6, { style: 'highland_paved', height: base })), T(() => roadCarve(RIDGE.map(p => [p[0], p[1]]), 2.7, { style: 'stair', height: base })), T(() => roadCarve(ROAD_H, 2.6, { style: 'stair', height: base }))]; }
export function height(x, z) {
  let h = base(x, z); for (const c of getCarves()) if (c) h = c(x, z, h);
  const a = arenaPlan(); if (a) { const d = Math.hypot(x - RING.x, z - RING.z); if (d < 600) { let q = h; try { q = a.height(x, z, h); } catch (e) { q = h; } if (Number.isFinite(q)) h = flatten(q, x, z, RING.x, RING.z, RING.r + 1, RING.y, 10); } }
  return h;
}

export const terrain = {
  size: 1360, segments: 512, height, palette: 'puna', dry: 0.8,
  splat(x, z, h, slope, n) {
    let o = {}; for (const c of getCarves()) if (c?.splat) o = c.splat(x, z, o) || o;
    const a = arenaPlan(); if (a?.splat) try { o = a.splat(x, z, h, slope, n, o) || o; } catch (e) { }
    const d = Math.abs(z - zc(x)); if (d < rimW(x) + 6) { o.rock = Math.max(o.rock || 0, 1 - smooth(rimW(x) - 2, rimW(x) + 6, d + n * 3)); }
    const dr = Math.hypot(x - RING.x, z - RING.z); if (dr < 22) { o.dirt = 1 - smooth(13, 21, dr + n * 3); }
    const dp = Math.hypot(x - PLAIN.x, z - PLAIN.z); if (dp < 60) { o.dirt = Math.max(o.dirt || 0, (1 - smooth(16, 40, dp + n * 6)) * 0.9); }
    return o;
  },
  rivers: [{ pts: Array.from({ length: 15 }, (_, i) => { const x = -700 + i * 100; return [x, zc(x), 20, -DEPTH + 4.5 - i * 0.12]; }), width: 20, depth: 3, speed: 2.4, carve: false }],
  grass: { kind: 'ichu', density: 0.8, mask: (x, z) => { const d = Math.abs(z - zc(x)); return smooth(rimW(x) + 3, rimW(x) + 14, d) * smooth(12, 19, Math.hypot(x - RING.x, z - RING.z)) * smooth(20, 44, Math.hypot(x - PLAIN.x, z - PLAIN.z)); }, height: 0.8 },
  far: { kind: 'andes', height: 1.3, snow: 0.5, seed: 7 },
};

// ------------------------------------------------------------------------------------------------ scenery
const W = {};
export const world = W;
const gy = (x, z) => G.world.terrainAt(x, z);
const ROPE = '#c9a25c';
function tube(pts, r, color, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, o.seg || 16, r, 6, false), m = new THREE.Mesh(g, mat({ color, rough: 0.95, ...o.mat })); m.castShadow = true; return m; }

/** the shrine post of the river's lady: thick as a man, dark with old offerings, a gold girdle, a woman's fine dress */
function sarpayPost() {
  const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 2.5, 18, 6), mat({ color: '#2a1512', rough: 0.55 })); post.position.y = 1.25; post.castShadow = true; g.add(post);
  const p = post.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.05 * Math.sin(a * 3 + y * 4) + 0.03 * Math.sin(y * 17 + a); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } post.geometry.computeVertexNormals();
  const girdle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 28), mat({ color: '#ffc53a', metal: 'gold', rough: 0.3 })); girdle.rotation.x = Math.PI / 2; girdle.position.y = 1.55; g.add(girdle);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20), mat({ color: '#ffc53a', metal: 'gold', rough: 0.25 })); disc.rotation.x = Math.PI / 2; disc.position.set(0, 1.86, 0.33); g.add(disc);
  // the dress: a wrapped cone of cumbi with a bright band
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.62, 1.35, 22, 5, true), mat({ color: '#a8192c', rough: 0.9, double: true })); dress.position.y = 0.7; dress.castShadow = true; g.add(dress);
  const q = dress.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + 0.06 * Math.sin(a * 9) * (0.5 - q.getY(i) / 1.35); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } dress.geometry.computeVertexNormals();
  for (const [y, c, r0, r1] of [[1.16, '#f2b632', 0.44, 0.46], [0.32, '#1f6fb0', 0.585, 0.605], [0.22, '#f7f1e2', 0.6, 0.62]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 0.07, 22, 1, true), mat({ color: c, rough: 0.85, double: true })); b.position.y = y; g.add(b); }
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.34, 8), mat({ color: '#ffd76a', metal: 'gold', rough: 0.3 })); pin.position.set(0.12, 1.3, 0.42); pin.rotation.z = 2.6; g.add(pin);
  return g;
}
/** what is left of the common bridge: cables burned through, hanging down both walls */
function burnedTwin(L) {
  const g = new THREE.Group(), R = rng(31), x = TWIN.x, c = zc(x), w = rimW(x) - 1;
  for (const e of [-1, 1]) {
    const z0 = c + e * w, y0 = gy(x, z0 + e * 3) + 0.2;
    for (let i = 0; i < 5; i++) { const ox = (i - 2) * 0.42, len = 9 + R() * 16, sw = (R() - 0.5) * 3; g.add(tube([[x + ox, y0 + 0.3, z0 + e * 2.5], [x + ox, y0 + 0.1, z0 - e * 0.4], [x + ox + sw * 0.3, y0 - len * 0.5, z0 - e * 1.6], [x + ox + sw, y0 - len, z0 - e * (1.2 + R())]], i === 0 || i === 4 ? 0.1 : 0.13, i % 2 ? '#3a2a1c' : '#6a5030')); }
    // stone towers with the anchor beam still in them
    for (const s of [-1, 1]) { const t = T(() => INCA.wall({ len: 1.5, h: 2.6, style: 'ashlar' })); if (t) T(() => INCA.put(L, t, x + s * 1.9, z0 + e * 2.2, Math.PI / 2, y0 - 0.2)); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 5.2, 10), mat({ color: '#241a14', rough: 1 })); beam.rotation.z = Math.PI / 2; beam.position.set(x, y0 + 0.45, z0 + e * 3.4); beam.castShadow = true; g.add(beam);
  }
  L.add(g); return g;
}
function flag(tex, w, h, color) { return T(() => G.fx.flag({ tex, w, h, color })) || new THREE.Group(); }

export async function build(L) {
  const F = G.flora, q = [0.6, 1, 1.2][G.quality] ?? 1, N = n => Math.round(n * q), cr = getCarves();
  W.L = L;
  // ---- roads: the royal road down to the river, the stair up the ridge, the stair on the hill
  W.roadN = cr[0] && T(() => createRoad(L, { carve: cr[0], style: 'highland_paved', width: 3.6, stone: 'andesite', seed: 3 }));
  W.roadR = cr[1] && T(() => createRoad(L, { carve: cr[1], style: 'stair', width: 2.7, stone: 'granite', seed: 5 }));
  W.roadH = cr[2] && T(() => createRoad(L, { carve: cr[2], style: 'stair', width: 2.6, stone: 'granite', seed: 9 }));
  // ---- the lords' bridge: two pylons the height of a church, and grass rope between them
  W.bridge = T(() => INCA.put(L, INCA.rope_bridge({ len: BRIDGE.len, sag: 4.6, width: 1.9, abutments: true, swayAmp: 1 }), BRIDGE.x, BRIDGE.z, 0, 0));
  W.towers = T(() => MON.put(L, MON.chasmBridgeTowers({ gap: BRIDGE.len + 12, h: 15, stone: 'rose', w: 10.4, sag: 3.2, cables: true, bridge: false }), BRIDGE.x, BRIDGE.z, 0, 0.05));
  W.twin = T(() => burnedTwin(L));
  G.world.addBox({ x: TWIN.x, y: gy(TWIN.x, zc(TWIN.x) - rimW(TWIN.x) - 2) - 1, z: zc(TWIN.x) - rimW(TWIN.x) + 0.5, w: 5, h: 3, d: 1, cam: false, climb: false });
  // ---- the keeper's house by the bridge head, his osiers and coils
  W.keeperHut = T(() => INCA.put(L, INCA.house({ w: 6.4, d: 4.6, h: 2.5, style: 'fieldstone', paint: 'none', niches: false, doors: [{ at: 0, w: 1, h: 1.7 }] }), 15, -492, -Math.PI / 2));
  for (const [x, z, ry] of [[9.5, -488.6, 0.4], [10.4, -486.8, 1.9], [8.6, -486.2, 0.9], [11.6, -495.5, 2.5]]) T(() => P.put(L, P.rope_coil({}), x, z, ry));
  T(() => P.put(L, P.basket({}), 9.2, -490.4, 0.3)); T(() => P.put(L, P.pot_aribalo({}), 12.2, -488.2, 1));
  // bundles of cut grass for next year's cables
  { const R = rng(5), g = new THREE.Group(); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.5 + R() * 0.5, 8), mat({ color: i % 3 ? '#b99a4c' : '#8f9a44', rough: 1 })); b.rotation.z = Math.PI / 2 + (R() - 0.5) * 0.2; b.rotation.y = (R() - 0.5) * 0.4; b.position.set(6.4 + (i % 3) * 0.1, 0.2 + ((i / 3) | 0) * 0.33, -492.5 + (i % 3) * 0.42); b.castShadow = true; g.add(b); } g.position.y = gy(6.5, -492); L.add(g); }
  // ---- the painted house of the river's lady, on its knoll
  W.house = T(() => INCA.put(L, INCA.house({ w: 8.6, d: 6.6, h: 3.6, style: 'adobe', paint: 'red', doors: [{ at: 0, w: 2.1, h: 2.7 }], niches: true }), HOUSE.x, HOUSE.z, Math.PI / 2 + 0.25));
  W.post = sarpayPost(); { const a = Math.PI / 2 + 0.25; L.add(W.post, HOUSE.x - Math.sin(a) * 0.4, gy(HOUSE.x, HOUSE.z) + 0.05, HOUSE.z - Math.cos(a) * 0.4, a); }
  W.houseLamp = new THREE.PointLight('#ff9a4a', 0, 9, 1.8); W.houseLamp.position.set(HOUSE.x + 0.6, gy(HOUSE.x, HOUSE.z) + 1.9, HOUSE.z + 0.3); L.group.add(W.houseLamp);
  for (const [dx, dz] of [[5.5, 3], [5.8, -2.6]]) T(() => P.put(L, P.pot_aribalo({}), HOUSE.x + dx, HOUSE.z + dz, dx));
  T(() => INCA.put(L, INCA.apacheta({ h: 2.1 }), OVER.x - 4.5, OVER.z - 2.5, 0.6));
  // ---- the south landing: two fire bowls, so the far end can be looked at
  W.bowls = []; for (const s of [-1, 1]) { const b = T(() => MON.put(L, MON.fireBowl({ r: 0.8, h: 1.25, lit: false, pool: false }), s * 7.2, BRIDGE.s + 9.5, 0)); W.bowls.push({ x: s * 7.2, z: BRIDGE.s + 9.5 }); }
  // ---- on the ridge: distance stones, the pass cairn, a burned post-house
  if (W.roadR) { for (const s of [70, 250, 430]) T(() => W.roadR.place(INCA.apacheta({ h: 1.1 + (s % 3) * 0.3 }), s, s % 140 ? 1 : -1, 2.6)); W.chaskiAt = W.roadR.at(Math.min(W.roadR.length - 20, 330)); }
  T(() => INCA.put(L, INCA.apacheta({ h: 3.2 }), SHOULDER.x + 7, SHOULDER.z + 3, 1.2));
  // ---- the ring: a ruined corral of field stone, open to the north
  W.arena = null; if (arenaPlan()) try { W.arena = await ARENA(L, { plan: arenaPlan() }); } catch (e) { console.warn('[vilca] arena', e?.message || e); W.arena = null; }
  W.ringWalls = []; if (!W.arena) { const R = rng(12), n = 11; for (let i = 0; i < n; i++) { if (i === 0 || i === 5) continue; const a = (i / n) * Math.PI * 2, len = 6.6 + R() * 1.2, h = 0.8 + R() * 0.7; T(() => INCA.put(L, INCA.wall({ len, h, style: 'fieldstone', niches: 0, seed: i + 3 }), RING.x + Math.sin(a) * RING.r, RING.z - Math.cos(a) * RING.r, -a + Math.PI, RING.y - 0.1)); } }
  W.dead = []; for (let i = 0; i < 5; i++) { const x = RING.x + 6.5 + (i % 2) * 0.5, z = RING.z - 4 + i * 1.75; const c = T(() => P.put(L, P.corpse_cover({ seed: i + 1 }), x, z, Math.PI / 2 + (i - 2) * 0.06)); W.dead.push({ x, z, obj: c }); }
  T(() => P.put(L, P.campfire({ lit: false }), RING.x, RING.z + 1, 0));
  // ---- Jaquijahuana: a bare square with a low wall, a cross, and a post the camera will not look at
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; T(() => INCA.put(L, INCA.wall({ len: 44, h: 1.3, style: 'fieldstone', niches: 0, seed: 20 + i, doors: i === 0 ? [{ at: 0, w: 4, h: 3 }] : undefined }), PLAIN.x + Math.sin(a) * 24, PLAIN.z - Math.cos(a) * 24, -a + Math.PI, PLAIN.y - 0.05)); }
  T(() => P.put(L, P.cross({ h: 4.2 }), PLAIN.x - 15, PLAIN.z + 15, 0.8));
  { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.2, 10), mat({ color: '#3a2a20', rough: 1 })); post.castShadow = true; L.add(post, PLAIN.x + 9, PLAIN.y + 1.6, PLAIN.z - 9); const R = rng(8); for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 0.4 + R() * 1.1, b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.3 + R() * 0.7, 6), mat({ color: '#6a5034', rough: 1 })); b.position.set(PLAIN.x + 9 + Math.sin(a) * r, PLAIN.y + 0.16 + R() * 0.3, PLAIN.z - 9 + Math.cos(a) * r); b.rotation.set(Math.PI / 2 + (R() - 0.5) * 0.5, a, (R() - 0.5) * 0.4); b.castShadow = true; L.group.add(b); } }
  T(() => P.put(L, P.tent_spanish({}), PLAIN.x - 40, PLAIN.z - 8, 1.2)); T(() => P.put(L, P.tent_spanish({}), PLAIN.x - 44, PLAIN.z + 6, 1.7));

  // ---- plants and stone
  const can = (x, z) => Math.abs(z - zc(x)) - rimW(x), dRoad = (x, z) => Math.min(pathDist(x, z, ROAD_N), pathDist(x, z, RIDGE), Math.hypot(x, z + 484) - 10, Math.hypot(x - HOUSE.x, z - HOUSE.z) - 9, Math.hypot(x - OVER.x, z - OVER.z) - 5);
  const north = { x0: -260, z0: -680, x1: 260, z1: -440 };
  T(() => F.scatter('molle', { count: N(34), area: north, mask: (x, z) => smooth(8, 20, can(x, z)) * smooth(7, 12, dRoad(x, z)) * (1 - smooth(120, 220, can(x, z))), seed: 3, scale: [0.9, 1.5], collide: true }));
  T(() => F.scatter('cactus_columnar', { count: N(60), area: { x0: -300, z0: -560, x1: 300, z1: -330 }, mask: (x, z) => smooth(2, 6, can(x, z)) * (1 - smooth(20, 60, can(x, z))) * smooth(5, 8, dRoad(x, z)), seed: 7, scale: [0.8, 1.6], collide: true }));
  T(() => F.scatter('agave', { count: N(150), area: { x0: -300, z0: -620, x1: 300, z1: -330 }, mask: (x, z) => smooth(1, 4, can(x, z)) * (1 - smooth(30, 90, can(x, z))) * smooth(3.5, 6, dRoad(x, z)), seed: 9, scale: [0.8, 1.7] }));
  T(() => F.scatter('cactus_opuntia', { count: N(70), area: north, mask: (x, z) => smooth(3, 8, can(x, z)) * smooth(4, 7, dRoad(x, z)) * (1 - smooth(60, 140, can(x, z))), seed: 11, scale: [0.8, 1.4] }));
  T(() => F.scatter('bush', { count: N(120), area: north, mask: (x, z) => smooth(4, 12, can(x, z)) * smooth(4, 7, dRoad(x, z)), seed: 13, scale: [0.7, 1.3] }));
  T(() => F.scatter('cliff_rock', { count: N(36), area: { x0: -330, z0: -500, x1: 330, z1: -380 }, mask: (x, z) => { const c = can(x, z); return c > -16 && c < 3 && Math.abs(x) > 16 && Math.abs(x - TWIN.x) > 7 && Math.hypot(x - OVER.x, z - OVER.z) > 9 ? 1 : 0; }, seed: 17, scale: [0.9, 2.2], slopeMax: 9 }));
  T(() => F.scatter('boulder', { count: N(40), area: north, mask: (x, z) => smooth(3, 10, can(x, z)) * smooth(6, 10, dRoad(x, z)), seed: 19, scale: [0.6, 1.6], collide: true }));
  T(() => F.scatter('rock', { count: N(160), area: north, mask: (x, z) => smooth(1, 5, can(x, z)) * smooth(2.6, 5, dRoad(x, z)), seed: 23, scale: [0.5, 1.4] }));
  T(() => F.scatter('flower_mix', { count: N(240), area: { x: HOUSE.x, z: HOUSE.z, r: 34 }, mask: (x, z) => smooth(6, 9, Math.hypot(x - HOUSE.x, z - HOUSE.z)), seed: 29 }));
  T(() => F.scatter('cantuta', { count: N(16), area: { x: HOUSE.x, z: HOUSE.z, r: 18 }, mask: (x, z) => smooth(7, 9, Math.hypot(x - HOUSE.x, z - HOUSE.z)), seed: 31, scale: [1, 1.5] }));
  // the ridge: bare, a few things that make a shape against the moon
  // Reserve the four mounts and the follow camera a clearing at checkpoint load.
  const clearCamp = (x, z) => smooth(13, 19, Math.hypot(x - CALL_FROM.x, z - CALL_FROM.z + 4));
  const dRidge = (x, z) => pathDist(x, z, RIDGE), ridgeBox = { x0: -120, z0: -400, x1: 220, z1: 60 };
  T(() => F.scatter('puya_raimondii', { count: N(16), area: ridgeBox, mask: (x, z) => clearCamp(x, z) * smooth(3.5, 6, dRidge(x, z)) * (1 - smooth(10, 18, dRidge(x, z))) * smooth(-360, -300, z), seed: 37, scale: [0.9, 1.5], collide: true, slopeMax: 0.8 }));
  T(() => F.scatter('polylepis', { count: N(44), area: ridgeBox, mask: (x, z) => clearCamp(x, z) * smooth(5, 9, dRidge(x, z)) * (1 - smooth(22, 50, dRidge(x, z))), seed: 41, scale: [0.8, 1.5], collide: true, slopeMax: 0.75 }));
  T(() => F.scatter('boulder', { count: N(60), area: ridgeBox, mask: (x, z) => clearCamp(x, z) * smooth(3.2, 6, dRidge(x, z)) * (1 - smooth(30, 70, dRidge(x, z))), seed: 43, scale: [0.6, 2.2], collide: true }));
  T(() => F.scatter('rock', { count: N(260), area: ridgeBox, mask: (x, z) => clearCamp(x, z) * smooth(1.8, 3.5, dRidge(x, z)) * (1 - smooth(14, 30, dRidge(x, z))), seed: 47, scale: [0.5, 1.5] }));
  T(() => F.scatter('puya', { count: N(120), area: ridgeBox, mask: (x, z) => clearCamp(x, z) * smooth(2.5, 5, dRidge(x, z)) * (1 - smooth(20, 40, dRidge(x, z))), seed: 53, scale: [0.8, 1.6] }));
  T(() => F.scatter('cliff_rock', { count: N(26), area: ridgeBox, mask: (x, z) => { const d = dRidge(x, z); return d > 12 && d < 46 ? clearCamp(x, z) : 0; }, seed: 59, scale: [1, 2.6], slopeMax: 9 }));
  // the bench: tors to be lost among, old trees, a tarn's worth of reeds in the hollow
  const bench = { x0: -170, z0: 50, x1: 230, z1: 400 }, dRing = (x, z) => Math.hypot(x - RING.x, z - RING.z);
  W.tors = T(() => F.scatter('cliff_rock', { count: N(30), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(26, 40, dRing(x, z)) * smooth(14, 26, Math.hypot(x - SHOULDER.x, z - SHOULDER.z)), seed: 61, scale: [1.3, 3.2], slopeMax: 9 })) || [];
  T(() => F.scatter('boulder', { count: N(110), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(19, 26, dRing(x, z)), seed: 67, scale: [0.7, 2.6], collide: true }));
  T(() => F.scatter('polylepis', { count: N(90), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(24, 34, dRing(x, z)) * (0.35 + 0.65 * smooth(-0.2, 0.3, noise2(x / 50, z / 50 + 9))), seed: 71, scale: [0.9, 1.7], collide: true }));
  T(() => F.scatter('puya_raimondii', { count: N(12), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(30, 44, dRing(x, z)), seed: 73, scale: [1, 1.6], collide: true }));
  T(() => F.scatter('rock', { count: N(300), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(17, 22, dRing(x, z)), seed: 79, scale: [0.5, 1.6] }));
  T(() => F.scatter('moss_rock', { count: N(70), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(20, 30, dRing(x, z)), seed: 83, scale: [0.7, 1.8], collide: true }));
  T(() => F.scatter('lupin', { count: N(260), area: bench, mask: (x, z) => clearCamp(x, z) * smooth(20, 30, dRing(x, z)) * smooth(0, 0.4, noise2(x / 30 + 4, z / 30)), seed: 89 }));
  // the hill: nothing but stone and grass, so that the only things on it are the lights
  T(() => F.scatter('boulder', { count: N(50), area: { x0: -240, z0: 400, x1: 200, z1: 640 }, mask: (x, z) => smooth(3.5, 7, pathDist(x, z, ROAD_H)), seed: 97, scale: [0.8, 2.8], collide: true }));
  // the plain
  T(() => F.scatter('rock', { count: N(80), area: { x: PLAIN.x, z: PLAIN.z, r: 90 }, mask: (x, z) => smooth(27, 34, Math.max(Math.abs(x - PLAIN.x), Math.abs(z - PLAIN.z))), seed: 101, scale: [0.5, 1.2] }));
  T(() => F.scatter('molle', { count: 7, area: { x: PLAIN.x, z: PLAIN.z, r: 95 }, mask: (x, z) => smooth(36, 50, Math.hypot(x - PLAIN.x, z - PLAIN.z)), seed: 103, scale: [1, 1.5], collide: true }));
  // unseen walls: the ends of the world
  for (const [x, z, w, d] of [[0, -700, 700, 6], [-330, -560, 6, 300], [330, -560, 6, 300]]) G.world.addBox({ x, y: -20, z, w, h: 90, d, cam: false, climb: false });
  return W;
}
