// GALLO, the place: one small island in the bight of a continent. North (-Z) is the open sea and Panama; the beach looks at it.
// East, across a strait, the mainland. South, inland and uphill, lies everything else. Used only by gallo.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { pathDist } from '../world/terrain.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, tex } from '../render/materials.js';
import * as P from '../world/props.js';
import { PRESETS } from '../render/sky.js';

// The island's light. Slate and deep jade over a strip of warm gold in the west: the yellow is kept for the strip, never for the air.
const DAY = { time: 16.9, cloud: 0.9, deck: 0.72, cirrus: 0, bands: 0.25, sunEl: 7, sunAz: 258, zenith: '#0a1c28', mid: '#2a6a6a', horizon: '#ecc48c', glow: '#ffcf98', aerial: '#3f706e', fogColor: '#7c9e94', sunColor: '#ffd2a0', sunI: 1.5, ambSky: '#5c9c9c', ambGround: '#5c5a44', ambI: 1.15, cloudLit: '#a8b0a0', cloudMid: '#1f4f54', cloudShade: '#0a1e26', fogNear: 30, fogFar: 1300, dust: 0.16, dustH: 20, shafts: 0.6, wet: 0.6, cloudShadow: 0.2, wind: 2, sunSize: 1.1, sunDisc: 0.8, moon: 0,
  grade: { con: 0.3, sat: 1.1, gam: 1, exp: 1.04, bloom: 0.6, vig: 0.34, lift: 0, ds: '#0c2c34', dm: '#3a7470', dh: '#ffdca6', drown: 0.15, keep: ['red', 'gold', 'orange'], hal: 0.5 } };
/** call with more colours before a filmed scene that should play in another hour; with none, to put the day back */
export const palette = more => Object.assign(PRESETS.gallo, DAY, more); palette();
/** The entire beach shares one ground material. Give it the same tidal cycle as the surf. */
export function calmSea() {
  const group = G.terrain?.group;
  for (const name of ['water', 'ground']) {
    const m = group?.getObjectByName(name)?.material;
    if (!m || m.defines?.GT_SURF) continue;
    m.defines = { ...m.defines, GT_SURF: 1 };
    m.needsUpdate = true;
  }
}

// CPU counterpart of GT_SURF. Use the render clock, seabed triangles and
// wave phases for movement, foot splashes and the three points under each hull.
export function surfaceAt(x, z, bed = G.terrain.heightAt(x, z)) {
  const { gtTide, uTime, wP } = G.terrain.water.material.uniforms;
  const t = uTime.value, tide = gtTide.value, s = Math.max(0, -12 * bed);
  const phase = t * .15 + .054 * Math.sin(x * .21 + t * .48) + .081 * Math.sin(x * .073 - z * .041 - t * .28) + s * .064;
  const d = phase - Math.floor(phase) - .5;
  let y = tide.z * (1 - smooth(.5, 1.5, Math.abs(x - tide.x) / tide.y)) * (1 - smooth(2, 22, s));
  y += (.083 - .148 * Math.cos(2 * Math.PI * (phase - .09))) * (1 - smooth(1, 7, s));
  y += .61 * (1 - smooth(0, d < 0 ? .146 : .29, Math.abs(d))) * smooth(.4, 8, s) * (1 - smooth(22, 46, s));
  const swell = .42 * Math.sin((x * .82 + z * .57) * .115 - t * .85)
    + .26 * Math.sin((-x * .35 + z * .94) * .19 - t * 1.15)
    + .12 * Math.sin((x * .99 - z * .17) * .31 - t * 1.5)
    + .07 * Math.sin((x * .5 - z * .86) * .47 - t * 1.9);
  return y + swell * wP.value.x * (1 - smooth(95, 220, Math.hypot(x, z))) * smooth(7, 31, s);
}

function floatHull(hull, length, beam, grounded) {
  if (!hull?.visible) return;
  const { x, z } = hull.position, yaw = hull.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw);
  const bow = surfaceAt(x + sn * length, z + cs * length), stern = surfaceAt(x - sn * length, z - cs * length);
  const side = surfaceAt(x + cs * beam, z - sn * beam), mid = surfaceAt(x, z);
  // Drawn up on the sand, the boats pivot about their keels until lifted clear.
  const lift = grounded ? smooth(.01, .21, mid) : 1;
  hull.position.y = grounded ? .10 + .67 * lift * mid : .08 + mid * .62 + (bow + stern) * .19;
  hull.rotation.set(clamp((stern - bow) / (2 * length), -.09, .09) * lift, yaw,
    clamp((side - mid) / beam, -.10, .10) * lift, 'YXZ');
}
export function floatFleet(st) {
  floatHull(st.ship, 7, 2.4, false);
  for (const b of st.boats || []) floatHull(b, 2.1, .65, true);
}

/** the way up, [x, z, y]: ravine, stream, log, rock step, ridge, crown */
export const TRAIL = [[24, 10, 1.9], [18, 24, 4.2], [6, 38, 7.5], [4, 54, 10.5], [16, 66, 13], [34, 70, 15.5], [50, 74, 18.5], [60, 82, 20.5], [64, 90, 27.5], [60, 102, 31.5], [66, 116, 37], [80, 124, 43], [92, 120, 47.5], [98, 112, 48.6]];
export const TOP = { x: 98, z: 112 };
/** the slide back down: a mud gully on the seaward side */
export const GULLY = [[88, 104, 46], [80, 92, 40], [76, 76, 33], [82, 60, 25], [78, 44, 17], [66, 32, 10], [56, 22, 4.5], [50, 14, 2.2]];
export const shoreZ = x => -9 + 7 * Math.sin(x * 0.021 + 1.9) + 3 * Math.sin(x * 0.053) - 46 * smooth(84, 118, Math.abs(x + 4)) + 3.5 * noise2(x / 22, 3.1);
const along = (pts, x, z) => { let m = 1e9, y = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < m) { m = d; y = lerp(a[2], b[2], t); } } return [m, y]; };
export const gorge = { x: 25, z: 68, ang: 0.34 };
export function height(x, z) {
  const n = fbm(x / 34, z / 34, 4), n2 = noise2(x / 9, z / 9, 5), dn = z - shoreZ(x), de = 114 - x - 8 * noise2(z / 24, 1.7) - 5 * noise2(z / 9, 4.1), dw = x + 126 + 9 * noise2(z / 26, 2.3), ds = 172 - z + 10 * noise2(x / 30, 8.1), d = Math.min(dn, de, dw, ds);
  if (d < 0) { const k = lerp(0.075, 0.34, Math.max(smooth(74, 106, Math.abs(x + 4)), smooth(0, 25, dn - d))); return Math.max(-14, d * k - 0.05 * n2 * Math.min(1, -d / 6) - smooth(0, 60, -d) * 3); }
  // sand: a long wet slope, a berm, then a flat under the trees
  const beach = 0.066 * Math.min(d, 24) + 0.25 * smooth(15, 19, d) + 0.06 * n2 * smooth(3, 12, d);
  const inland = smooth(26, 74, dn) * smooth(0, 12, de) * smooth(0, 16, dw) * smooth(0, 26, ds);
  const hill = 50 * Math.exp(-(((x - 92) / 44) ** 2) - ((z - 114) / 46) ** 2) + 27 * Math.exp(-(((x + 78) / 46) ** 2) - ((z - 86) / 44) ** 2) + 16 * Math.exp(-(((x - 10) / 60) ** 2) - ((z - 118) / 40) ** 2);
  let h = beach + inland * (3.5 + hill * (0.94 + 0.16 * n) + 7 * ridged(x / 46, z / 46, 4) * smooth(8, 30, hill) + 3 * n);
  // rocky heads at both ends of the bay
  const head = smooth(78, 100, Math.abs(x + 4)) * (1 - smooth(30, 70, z)); h += head * (1 - smooth(28, 60, dn)) * smooth(0, 7, d) * (6 + 7 * ridged(x / 19, z / 19, 3));
  const [dt, yt] = along(TRAIL, x, z), [dg, yg] = along(GULLY, x, z); let kt = 1 - smooth(1.7, 8.5, dt); if (x > 58 && z > 80.5 && z < 92) kt = 1 - smooth(2.6, 6, dt);
  h = lerp(h, yt + 0.12 * n2, kt * smooth(0, 6, dn - 12)); if (dt > 2 && dt < 15) h += 2.6 * smooth(2, 6, dt) * (1 - smooth(8, 15, dt)) * smooth(40, 56, dn) * (0.6 + 0.5 * n2);
  h = lerp(h, yg - 0.5 + 0.35 * smooth(0.6, 2.4, dg), (1 - smooth(2.2, 7, dg)) * smooth(0, 1, dg < 12 ? 1 : 0) * (1 - (1 - smooth(3, 7, dt)) * 0.0));
  // the stream gorge the log lies across
  { const c = Math.cos(gorge.ang), s = Math.sin(gorge.ang), u = (x - gorge.x) * c + (z - gorge.z) * s, v = -(x - gorge.x) * s + (z - gorge.z) * c, w = 1 - smooth(1.7, 3.6, Math.abs(u + 1.4 * Math.sin(v / 9))); h -= w * (1 - smooth(20, 32, Math.abs(v))) * 5.2; }
  // crown of the hill: a bare shelf of rock, and the drop to the strait
  const dc = Math.hypot(x - TOP.x, z - TOP.z); h = Math.min(h, lerp(48.3 - 0.16 * Math.max(0, dc - 7), h, smooth(24, 40, dc))); h = lerp(48.6, h, smooth(6, 12, dc)); if (de < 9) h *= smooth(-0.5, 7.5, de) ** 0.55;
  return h;
}
export const terrain = {
  size: 440, get segments() { return [200, 288, 352][G.quality] ?? 288; }, height, palette: { base: 'jungle', sand: ['#867b69', '#b6a88c', '#dbcaab'], rock: ['#1d2624', '#394541', '#68736a'] },
  water: { coast: shoreZ, level: 0, color: '#236368', deep: '#0a2936', shallow: '#72a89d', waves: 1.15, foam: 1, foamColor: '#b4d0d2', beach: 2.1 },
  splat(x, z, h, slope, n) {
    const dt = pathDist(x, z, TRAIL), dg = pathDist(x, z, GULLY), o = {}, dn = z - shoreZ(x);
    if (dn < 30 && h > -3 && Math.abs(x + 4) < 92) { o.sand = 1 - smooth(21, 29, dn + n * 6); o.rock = 0; o.dirt = smooth(20, 27, dn + n * 5) * 0.9; o.grass = smooth(24, 31, dn + n * 6); }
    if (dn > 24) { const t = 1 - smooth(0.9, 2.5, dt + n * 0.8), g = 1 - smooth(1.2, 3, dg + n * 0.5); if (Math.max(t, g) > 0.02) { o.dirt = Math.max(t, g); o.grass = 1 - Math.max(t, g); o.rock = smooth(0.62, 0.78, slope); } o.canopy = smooth(13, 24, Math.min(dt, dg)) * smooth(38, 56, dn) * (1 - smooth(0.62, 0.8, slope)) * (114 - x > 14 ? 1 : 0); }
    if (Math.hypot(x - TOP.x, z - TOP.z) < 9) { o.rock = 1 - smooth(5, 9, Math.hypot(x - TOP.x, z - TOP.z) + n * 2); o.canopy = 0; }
    return o;
  },
  grass: { kind: 'lush', density: 0.9, mask: (x, z) => smooth(25, 32, z - shoreZ(x)) * smooth(1.0, 2.4, pathDist(x, z, TRAIL)), height: 0.9, color: '#3f6a34' },
  far: [{ kind: 'jungle', dir: 1.62, arc: 2.0, soft: 0.5, height: 1.5, seed: 5 }, { kind: 'sea' }],
};

export function plant() {
  const F = G.flora, dn = (x, z) => z - shoreZ(x), dt = (x, z) => Math.min(pathDist(x, z, TRAIL), pathDist(x, z, GULLY)), top = (x, z) => Math.hypot(x - TOP.x, z - TOP.z), q = [0.7, 1, 1.15][G.quality], N = n => Math.round(n * q);
  const box = { x0: -118, z0: -60, x1: 110, z1: 160 };
  // the wall of trees behind the sand
  F.scatter('jungle_tree', { count: N(46), area: { x0: -100, z0: 14, x1: 96, z1: 44 }, mask: (x, z) => smooth(31, 36, dn(x, z)) * (1 - smooth(50, 60, dn(x, z))) * smooth(5, 8, dt(x, z)), seed: 3, scale: [0.9, 1.35], collide: true });
  F.scatter('palm', { count: N(34), area: { x0: -90, z0: 2, x1: 88, z1: 30 }, mask: (x, z) => smooth(21, 25, dn(x, z)) * (1 - smooth(31, 36, dn(x, z))) * smooth(3.5, 5, dt(x, z)), seed: 8, scale: [0.85, 1.3], collide: true });
  F.scatter('jungle_thicket', { count: N(90), area: box, mask: (x, z) => smooth(29, 33, dn(x, z)) * (1 - smooth(44, 54, dn(x, z))) * smooth(3.6, 5.5, dt(x, z)) + (dn(x, z) > 44 && dt(x, z) > 4 && dt(x, z) < 9 ? 0.9 : 0) * (top(x, z) > 15 ? 1 : 0), seed: 5, scale: [0.8, 1.5], collide: true });
  // along the climb: close, tall, dripping
  F.scatter('jungle_tree', { count: N(70), area: box, mask: (x, z) => dn(x, z) > 40 && top(x, z) > 20 ? smooth(3.8, 5.5, dt(x, z)) * (1 - smooth(13, 20, dt(x, z))) : 0, seed: 13, scale: [0.85, 1.3], collide: true });
  F.scatter('heliconia', { count: N(150), area: box, mask: (x, z) => dn(x, z) > 27 && top(x, z) > 10 ? smooth(1.5, 2.3, dt(x, z)) * (1 - smooth(6, 9, dt(x, z))) : 0, seed: 21, scale: [0.8, 1.6] });
  F.scatter('fern_bush', { count: N(300), area: box, mask: (x, z) => dn(x, z) > 25 && top(x, z) > 8 ? smooth(1.1, 1.8, dt(x, z)) * (1 - smooth(5, 9, dt(x, z))) + (dn(x, z) < 36 ? 0.35 : 0) : 0, seed: 31, scale: [0.8, 1.7] });
  F.scatter('moss_rock', { count: N(70), area: box, mask: (x, z) => dn(x, z) > 32 ? smooth(1.9, 2.8, dt(x, z)) * (1 - smooth(5, 8, dt(x, z))) : 0, seed: 41, scale: [0.5, 1.4], collide: true });
  F.scatter('bush', { count: N(70), area: { x: TOP.x, z: TOP.z, r: 24 }, mask: (x, z) => smooth(8, 11, top(x, z)) * smooth(2, 3, dt(x, z)), seed: 51, scale: [0.7, 1.3] });
  // what the sea has left
  F.scatter('driftwood', { count: 26, area: { x0: -92, z0: -24, x1: 90, z1: 12 }, mask: (x, z) => { const d = dn(x, z); return smooth(9, 12, d) * (1 - smooth(17, 20, d)) * (Math.abs(x + 4) < 24 && d < 21 ? 0 : 1); }, seed: 61, scale: [0.8, 1.5], collide: true });
  F.scatter('log', { count: 7, area: { x0: -88, z0: -20, x1: 84, z1: 14 }, mask: (x, z) => { const d = dn(x, z); return d > 13 && d < 20 && Math.abs(x) > 16 ? 1 : 0; }, seed: 67, scale: [0.9, 1.5], collide: true });
  F.scatter('rock', { count: N(80), area: box, mask: (x, z) => { const d = dn(x, z); return d > -4 && d < 16 ? smooth(44, 64, Math.abs(x + 4)) : 0; }, seed: 71, scale: [0.6, 1.8], collide: true });
  F.scatter('rock_cluster', { count: N(34), area: box, mask: (x, z) => { const d = dn(x, z); return d > -6 && d < 10 ? smooth(58, 76, Math.abs(x + 4)) : 0; }, seed: 73, scale: [0.7, 1.5], collide: true });
  F.scatter('cliff_rock', { count: N(34), area: box, mask: (x, z) => { const d = dn(x, z); return d > -5 && d < 16 ? smooth(80, 92, Math.abs(x + 4)) : 0; }, seed: 79, scale: [0.6, 1.3], collide: true });
  // stacks standing off the heads: the frame of every view down the beach
  for (const [x, z, s, r] of [[-104, -62, 1.5, .4], [-118, -84, 1.1, 2], [-96, -50, 1, 3.1], [97, -58, 1.4, 1.2], [112, -84, 1.8, 2.6], [124, -66, 1.2, .3], [88, -44, .9, 4], [-132, -66, 1.3, 5]]) F.place('cliff_rock', x, z, { scale: s, ry: r, collide: true });
}

// ---------------------------------------------------------------- the camp and the things men leave: static, for the whole level
/** beach coordinates: x along the shore, d metres up the sand from the waterline */
export const Z = (x, d) => shoreZ(x) + d;
export const SPOT = {
  wake: [-16, 15], shelters: [[-36, 21.5, 3.0], [-29, 22.5, 3.2], [-22, 21.5, 3.3], [-15, 22.4, 3.05]], sick: [[-47, 20.5, 2.9], [-41, 21.5, 3.1]], molina: [-54, 19.5, 2.75],
  dead: [-14, 20.5], ruiz: [1, 17.5], fire: [-66, 14], water: [21.5, 24.5], line: [-2, 9.5], boats: [[-9, -1.2, 0.25], [2, -1.6, -0.2], [12, -1.0, 0.1]], ship: [6, -92], hut: [-6, 60], shellRocks: [[45, 1.5], [49, 3.5], [53.5, 1], [57, 4], [50.5, 6.5], [60, 2]],
};
export function dress(L) {
  const surf = G.terrain.water.userData;
  surf.update = () => floatFleet(L.state);
  surf.surfaceAt = (x, z, bed) => bed > 1.4 ? 0 : surfaceAt(x, z, bed);
  const still = [], keep = o => { still.push(o); return o; }, put = (o, x, d, ry = 0) => { P.put(L, o, x, Z(x, d), ry); return keep(o); }, pl = (o, x, z, ry) => { P.put(L, o, x, z, ry); return keep(o); }, S = SPOT;
  for (const [x, d, ry] of [...S.shelters, ...S.sick, [S.molina[0], S.molina[1], S.molina[2]]]) { put(P.palm_shelter(), x, d, ry); put(P.bed({ kind: 'mat' }), x - 0.5, d + 0.1, ry + 0.1); }
  // what a company of eighty owns after a year
  put(P.barrel({ lying: true, open: true }), -25, 19, 0.8); put(P.barrel({ open: true }), -31.5, 20.3, 0); put(P.crate({ open: true }), -19, 19.6, 0.4); put(P.rope_coil(), -26.5, 19.6, 0); put(P.basket({ fill: 'maize' }), -30.6, 20.9, 0); put(P.sack(), -33, 20.2, 1); put(P.sack(), -18, 20.8, 2);
  put(P.weapon_rack(), -50.5, 18.2, 2.6); put(P.campfire({ lit: false }), -26, 17.5, 0); P.put(L, P.campfire({ lit: true, size: 0.7 }), S.molina[0] + 1.4, Z(S.molina[0] + 1.4, S.molina[1] - 1.8), 0);
  P.put(L, P.campfire({ lit: true, size: 1.2 }), S.fire[0], Z(S.fire[0], S.fire[1]), 0); for (const [dx, dd, ry] of [[-2.2, 0.6, 1.2], [1.8, 1.6, -0.5], [0.4, -2.3, 1.7]]) { const l = G.flora.place('log', S.fire[0] + dx, Z(S.fire[0] + dx, S.fire[1] + dd), { scale: 0.8, ry, collide: true }); void l; }
  // the two from the night, and the ones before them
  put(P.corpse_cover({ c: '#5b4a3a', cross: false }), S.dead[0], S.dead[1], 0.3); put(P.corpse_cover({ c: '#6d5b47', cross: false }), S.dead[0] + 1.5, S.dead[1] + 0.2, 0.42);
  for (let i = 0; i < 9; i++) { const x = -78 - (i % 5) * 2.1 + (i > 4 ? 1 : 0), d = 21 + (i > 4 ? 2.4 : 0); put(P.cross({ h: 1.25 + (i % 3) * 0.12, cairn: i % 2 === 0 }), x, d, 0.1 * (i % 3) - 0.1); }
  // Ruiz's seat, the drip, the lookout's roof and the cross somebody put up there in better weather
  pl(P.palm_shelter(), TOP.x - 7, TOP.z - 4.5, 0.6); pl(P.cross({ h: 4.2, cairn: true }), TOP.x + 2.5, TOP.z - 3.2, -0.9);
  // the islanders left rather than share it: one house in the trees, its fire cold, a pot, a canoe hauled up and never fetched
  const [hx, hz] = S.hut; pl(P.hut_coastal(), hx, hz, 2.2); pl(P.pot_aribalo({ h: 0.55, c: '#8a4a2c' }), hx + 2.6, hz - 1.2, 0); pl(P.campfire({ lit: false }), hx + 2.2, hz - 3, 0); pl(P.basket({ fill: 'chili' }), hx + 3.3, hz - 2.2, 0);
  bake(L, still);
  // the log over the stream gorge: a walkable beam
  { const c = Math.cos(gorge.ang), s = Math.sin(gorge.ang), len = 10.5, y = Math.min(height(gorge.x - c * 5, gorge.z - s * 5), height(gorge.x + c * 5, gorge.z + s * 5)) - 0.1, geo = new THREE.CylinderGeometry(0.42, 0.52, len, 12, 8), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getY(i); p.setX(i, p.getX(i) * (1 + 0.08 * Math.sin(a * 2.1)) + 0.06 * Math.sin(a * 0.9)); } geo.computeVertexNormals(); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, mat({ color: '#5a4a38', map: tex.get('bark'), rough: 0.9 })); m.castShadow = m.receiveShadow = true; const yaw = Math.atan2(c, s); L.add(m, gorge.x, y, gorge.z, yaw); G.world.addBox({ x: gorge.x, y: y - 0.5, z: gorge.z, w: 0.6, h: 0.98, d: len, ry: yaw, tag: 'beam' }); LOG.y = y + 0.48; LOG.yaw = yaw; }
}
export const LOG = { y: 0, yaw: 0 };

/** everything above that will never move again: one mesh per material per stretch of beach */
function bake(L, objs) {
  const bins = new Map(), m4 = new THREE.Matrix4(); for (const o of objs) { o.updateWorldMatrix(true, true); const cell = Math.round(o.position.x / 34) + ',' + Math.round(o.position.z / 60), take = []; o.traverse(c => { if (c.isMesh && !c.isSkinnedMesh && !c.isInstancedMesh && !Array.isArray(c.material) && c.visible && !c.material.transparent) take.push(c); });
    for (const c of take) { let g = c.geometry.clone().applyMatrix4(m4.copy(c.matrixWorld)); if (g.index) g = g.toNonIndexed(); g.morphAttributes = {}; const key = cell + '|' + c.material.uuid + '|' + Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize).join() + '|' + c.castShadow; if (!bins.has(key)) bins.set(key, { mat: c.material, cast: c.castShadow, gs: [], from: [] }); const b = bins.get(key); b.gs.push(g); b.from.push(c); } }
  for (const b of bins.values()) { const g = mergeGeometries(b.gs); if (!g) continue; const m = new THREE.Mesh(g, b.mat); m.castShadow = b.cast; m.receiveShadow = true; m.name = 'camp'; L.group.add(m); for (const c of b.from) c.removeFromParent(); }
}
