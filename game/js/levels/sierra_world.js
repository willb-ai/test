// SIERRA, the world: one mountain from the sea to the last pass. Heights, the Qhapaq Nan in six road types, and everything that stands still.
// East half: coast -> valley -> camp at Serran -> tambo -> giant stair -> cliff ledge -> the fort stair. West half (beyond the snow ridge): puna, causeway, huaca, the pass, the valley of tents.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { noise2, fbm, ridged } from '../core/noise.js';
import { flatten } from '../world/terrain.js';
import { createRoad, roadCarve, roadProps as RP } from '../world/roads.js';
import * as INCA from '../world/inca.js';
import * as PROPS from '../world/props.js';
import { planFort, arenaFortStair } from '../world/arenas_fort.js';
import { loadRocks, rockField } from '../world/arenas_kit.js';

const pl = (k, v) => { if (v <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (v <= k[i][0]) { const a = k[i - 1], b = k[i]; return lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])); } return k[k.length - 1][1]; };
const bump = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
export const SIZE = 1000, FORT = { x: 300, y: 120, z: -60, ry: 0 };
/** named places; y is filled in by build() */
export const P = {
  start: { x: 236, z: 431 }, fork: { x: 140, z: 428 }, palace: { x: 214, z: 402 }, camp: { x: 198, z: 272 }, tambo: { x: 270, z: 190 }, weavers: { x: 214, z: 214 }, sum1: { x: 196, z: 152 },
  stairFoot: { x: 240, z: 166 }, fortFoot: { x: 300, z: 6 }, court: { x: 300, z: -116 }, post: { x: 306, z: -128 },
  puna: { x: -96, z: 150 }, huaca: { x: -326, z: 17 }, sum2: { x: -290, z: 62 }, herd: { x: -150, z: -20 }, chase: { x: -240, z: -80 }, pass: { x: -335, z: -255 }, sum3: { x: -318, z: -259 }, valley: { x: -300, z: -420 }, down: { x: -352, z: -335 },
};
// Finding a walkable summit moves the interaction point. Keep the terrain seeds
// fixed so replaying a stage never moves a mountain or the search area with it.
const summits = { sum1: { ...P.sum1 }, sum2: { ...P.sum2 }, sum3: { ...P.sum3 } };
const EAST = [[-500, 172], [-250, 160], [-60, 126], [30, 118], [110, 100], [160, 64], [210, 38], [250, 20], [300, 14], [380, 5.5], [440, 2.6], [462, 0.4], [500, -7]];
const WEST = [[-500, 149], [-345, 151], [-300, 206], [-255, 247], [-215, 236], [-150, 203], [250, 199], [330, 168], [420, 8], [462, 0.4], [500, -7]];
function base(x, z) {
  const kx = smooth(150, 30, x), e = pl(EAST, z) - smooth(345, 480, x) * smooth(330, 190, z) * 70, w0 = pl(WEST, z);
  let w = w0 + smooth(-270, -430, x) * 95 * smooth(330, 240, z) * smooth(-230, -120, z) + smooth(-430, -500, x) * 60; // western wall of the puna
  const crest = Math.exp(-(((z + 255) / 42) ** 2)) * smooth(22, 95, Math.abs(x + 335)) * 52 * smooth(80, 0, x); w += crest;       // the last ridge, notched at the pass
  w += smooth(-345, -395, z) * smooth(40, 120, x) * 40;                                                                       // valley closes to the east
  let h = lerp(e, w, kx); const up = smooth(430, 250, z);
  const rk = smooth(210, 70, z), rc = lerp(64, 96, rk), rw = lerp(45, 75, rk), rg = Math.exp(-(((x - rc) / rw) ** 2));
  h += lerp(105, 150, rk) * rg * up * (1 - .35 * smooth(-300, -450, z)) + ridged(x / 110 + 3, z / 110, 4, 2) * 34 * up * rg; // the snow ridge between the two halves
  const rough = lerp(.25, 1, up); h += fbm(x / 46, z / 46, 4) * 6.5 * rough + fbm(x / 11, z / 11, 3) * 1.1 * rough;
  if (z > 380) h += Math.max(0, noise2(x / 38, z / 24, 4)) * 2.2 * smooth(380, 410, z) * smooth(466, 440, z);                    // dunes
  h += bump(x, z, summits.sum1.x, summits.sum1.z, 26, 34) + bump(x, z, summits.sum2.x, summits.sum2.z, 25, 36) + bump(x, z, summits.sum3.x, summits.sum3.z, 13, 8);
  h -= bump(x, z, -190, 40, 46, 3.5) + bump(x, z, -235, -40, 38, 3);                                                          // bofedal hollows under the causeway
  h = flatten(h, x, z, P.camp.x, P.camp.z, 27, 19, 14); h = flatten(h, x, z, P.tambo.x, P.tambo.z, 31, 62.4, 14); h = flatten(h, x, z, P.weavers.x, P.weavers.z, 9, 44, 8);
  h = flatten(h, x, z, -328, 18, 13, 221, 8); h = flatten(h, x, z, P.puna.x, P.puna.z, 24, 200, 14); h = flatten(h, x, z, P.palace.x, P.palace.z, 34, 4.2, 12); h = flatten(h, x, z, P.valley.x, P.valley.z + 10, 120, 150, 70);
  return h;
}
// ---- the roads. [x, z, y?]
export const ROADS = {
  coast: { style: 'coast', w: 6.5, p: [[472, 436], [300, 431], [140, 428], [64, 428]], o: { posts: true } },
  chincha: { style: 'valley_walled', w: 4.6, p: [[64, 428], [10, 425], [-50, 430], [-120, 427]], o: { stone: 'coast', trees: true } },
  valley: { style: 'valley_walled', w: 4.4, p: [[140, 424], [147, 386], [163, 340], [161, 300]], o: { stone: 'coast', trees: true } },
  paved: { style: 'highland_paved', w: 3.6, p: [[161, 300, 17.6], [164, 268, 19], [174, 236, 26], [198, 204, 40], [222, 180, 54], [240, 166, 62.4]] },
  // A foot track from the runners' huts to the look-out, descending again
  // just short of the paved stair. Leave the spine of the main road intact.
  lookout: { style: 'worn', w: 1.65, o: { lod: .45 }, p: [
    [196.5,201,42.4],[189,196,47],[181,190,52],[179,185,56],
    [191,182,62],[204,179,68],[208,175,71],[202,172,75],
    [185,167,82],[177,163,86],[184,159,91],[201,157,100],
    [202,153,103],
    [194,151,106],[199,149,106],[216,143,96],[230,143,87],
    [232,148,84],[219,153,80],[217,157,77],[225,159,72],[238,162.5,64],
  ] },
  stair: { style: 'stair', w: 3, p: [[240, 166, 62.4], [256, 157, 73], [283, 140, 93]] },
  ledge: { style: 'cliff_ledge', w: 2.5, p: [[283, 140, 93], [298, 106, 110], [300, 64, 119], [300, 28, 119.6]] },
  causeway: { style: 'causeway', w: 4, p: [[-112, 132, 200], [-165, 64, 200], [-212, -8, 200.4], [-240, -80, 201]] },
  worn: { style: 'worn', w: 2.6, p: [[-214, -6], [-258, 2], [-298, 12], [-320, 16]] },
  pass: { style: 'highland_paved', w: 3.4, p: [[-240, -80, 201], [-268, -128, 211], [-298, -180, 226], [-326, -226, 240], [-335, -255, 246.5], [-345, -292, 227], [-352, -335, 197], [-350, -372, 166]] },
};
export const PROF = {}; const plan = planFort(FORT), carves = {}; let H = (x, z) => plan.height(x, z, base(x, z));
// the far side of the gulf: foothills that come up out of the cloud, instead of a wall where the fort's own ground stops
{ const prev = H; H = (x, z) => { const h = prev(x, z), k = Math.max(smooth(436, 450, x), smooth(-184, -200, z), smooth(66, 80, z)) * smooth(325, 348, x) * smooth(150, 128, z) * smooth(-380, -330, z); if (k <= 0) return h; const t = Math.max(smooth(440, 590, x), smooth(-188, -345, z), smooth(68, 146, z)), b = base(x, z); return lerp(h, lerp(34, b, Math.pow(t, 1.25)) + (ridged(x / 64 + 7, z / 64, 4) - .35) * 46 * Math.min(1, 4 * t * (1 - t) + .15), k); }; }
// the fort's first landing is laid on made ground: fill under the paving, a straight drop at its edge
{ const prev = H; H = (x, z) => { const h = prev(x, z), k = smooth(40, 33, z) * smooth(-2, 4, z) * smooth(9.4, 7.4, Math.abs(x - 300)); return k > 0 ? Math.max(h, lerp(h, 119.5, k)) : h; }; }
for (const k in ROADS) { const r = ROADS[k], prev = H, c = carves[k] = roadCarve(r.p, r.w, { style: r.style, height: prev }); H = (x, z) => c(x, z, prev(x, z)); }
const list = Object.values(carves); PROF.H = H; PROF.base = base; PROF.plan = plan; PROF.carves = carves;
/** metres to the nearest road edge (<0 on it) */
export const roadDist = (x, z) => { let d = 99; for (const c of list) d = Math.min(d, c.dist(x, z)); return d; };
const spots = [[P.camp, 27], [P.tambo, 31], [P.puna, 24], [P.palace, 34], [P.weavers, 9]], inSpot = (x, z, m = 0) => spots.some(([p, r]) => Math.hypot(x - p.x, z - p.z) < r + m);
const green = (x, z) => smooth(70, 30, Math.abs(x - 158 + (z - 340) * .1)) * smooth(292, 310, z) * smooth(404, 388, z); // the irrigated valley floor
const inFort = (x, z) => x > 108 && z < 156 && z > -252;
export const terrain = {
  size: SIZE, segments: 700, height: H, palette: 'andes', dry: .92, snowLine: 263,
  splat(x, z, h, sl, n) {
    let o = {}; if (z > 398 + noise2(x / 24, 3) * 8) { o.sand = 1; o.grass = 0; o.dry = 0; o.dirt = 0; o.rock = smooth(.5, .7, sl); }
    const g = green(x, z); if (g > .05) { o.grass = g; o.dry = 1 - g; }
    if (inSpot(x, z, -3)) { o.dirt = .85; }
    if (x < 40 && h < 199.2 && z > -120 && z < 140) { o.grass = .9; o.dry = .2; o.dirt = smooth(198.2, 197, h) * .7; }              // bofedal: the only green on the puna
    o = plan.splat(x, z, h, sl, n, o); for (const c of list) c.splat(x, z, o); return o;
  },
  grass: { kind: 'ichu', density: .75, mask: (x, z) => z > 396 || inSpot(x, z) || (inFort(x, z) && Math.abs(x - 300) < 12) ? 0 : green(x, z) > .3 ? .35 : 1 },
  water: { level: 0, waves: .5, color: '#3f8f96', deep: '#174a66', foam: 1 },
  far: [{ kind: 'andes', height: 1.5, snow: .6, heroes: 9 }, { kind: 'sea', dir: 0, arc: 2.1 }],
};
export const sky = plan.sky;

/** highest ground near a point: where a Cross goes */
function peak(p, r = 14) { let b = { x: p.x, z: p.z, y: -1e9 }; for (let x = p.x - r; x <= p.x + r; x += 1.5) for (let z = p.z - r; z <= p.z + r; z += 1.5) { const y = G.terrain.heightAt(x, z); if (y > b.y) b = { x, z, y }; } return b; }
const gy = (x, z) => G.terrain.heightAt(x, z);

export async function build(L) {
  const W = { roads: {}, P, plan, roadDist }, T = G.terrain, R = rng(168), add = (o, x, z, ry = 0, y) => INCA.put(L, o, x, z, ry, y ?? gy(x, z));
  for (const k in ROADS) W.roads[k] = createRoad(L, { carve: carves[k], style: ROADS[k].style, seed: 5 + k.length, lod: .62, ...(ROADS[k].o || {}) });
  for (const k in P) P[k].y = gy(P[k].x, P[k].z); for (const k of ['sum1', 'sum2', 'sum3']) Object.assign(P[k], peak(summits[k], k === 'sum1' ? 5 : 12));
  const rd = W.roads, clear = (x, z, w, d = w) => T.clearGrass?.(x, z, w, d);
  // ---------------- coast: the painted adobe tambo, ruled road between posts, the sea on the left hand
  const MA = await import('../world/monuments.js').catch(() => null);
  try { if (MA?.paintedPalace) { const pal = MA.paintedPalace({ w: 46, d: 34, h: 7.2 }); MA.put(L, pal, P.palace.x, P.palace.z, 0, 4.2); } } catch (e) { console.warn('sierra palace', e.message); }
  try { for (const [x, z, len, ry, h] of [[180, 421, 34, 0, 2.6], [258, 422, 40, .02, 3.1], [110, 436, 30, 0, 2.4], [150, 398, 18, 1.45, 2.8]]) MA.put(L, MA.adobeWall({ len, h, th: 1.1, erode: .5, seed: x | 0, bands: x === 258 ? [[0, '#a8432c'], [1.1, '#d9a441'], [2.1, '#efe6d2']] : null }), x, z, ry, gy(x, z) - .1);
    for (const [x, z, ry, paint] of [[120, 408, .3, '#b5442e'], [104, 414, -.2, null], [176, 408, 0, '#d8a23a']]) MA.put(L, MA.adobeHouse({ w: 7.5, d: 6, paint, seed: x | 0 }), x, z, ry, gy(x, z)); } catch (e) { console.warn('sierra adobe', e.message); }
  rd.coast.place(RP.topu({ stone: 'coast' }), 150, 1, 1.6); for (const s of [40, 120, 210, 290]) rd.coast.place(RP.cairn({ h: .8, seed: s }), s, -1, 1.4);
  // ---------------- valley: fields, the fork
  rd.valley.place(RP.topu({ h: 2.2 }), 60, -1, 1.4);
  // ---------------- Serran camp ground (tents are per stage), tambo with its storehouses in ranks
  const tb = P.tambo; add(INCA.tambo({ w: 44, d: 34 }), tb.x + 2, tb.z + 6, -2.2, 62.4); clear(tb.x, tb.z, 64);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const x = tb.x + 34 + r * 9.5 + i * 1.2, z = tb.z - 26 + i * 8.6 - r * 3, y = gy(x, z); add(INCA.qollqa({ round: r !== 1, r: 2.5, h: 3 + (i % 2) * .3 }), x, z, -Math.PI / 2, y - .25); clear(x, z, 8); }
  add(INCA.house({ w: 11, d: 6, style: 'fieldstone', paint: 'red' }), P.weavers.x, P.weavers.z, 2.2, 44); clear(P.weavers.x, P.weavers.z, 16);
  RP.chaskiHuts(L, rd.paved, 96, { off: 1.2 }); rd.paved.place(RP.topu({}), 70, 1, 1.3); rd.paved.place(RP.slabStack({}), 130, -1, 1.2);
  for (const [i, s] of [3, 24, 53, 85, rd.lookout.length-7].entries()) {
    rd.lookout.place(RP.cairn({ h: i ? .84 : 1.3, stone: 'granite', seed: 14+i }), s, i%2 ? 1 : -1, .58);
  }

  rd.stair.place(RP.cairn({ h: 1.1, stone: 'granite' }), 8, -1, 1.2); rd.ledge.place(RP.apacheta({ h: 2.4 }), 6, -1, 1.5);
  // ---------------- the fort: a stair on the edge of the world. Empty: its crowds are never raised.
  const A = W.fort = await arenaFortStair(L, { plan }); A.makers = {}; for (const f of A.flames) f.on = 0;
  W.fortAt = (lx, lz, ly = 0) => A.W(lx, lz, ly);
  // ---------------- puna: causeway, apachetas, the huaca under its overhang, crosses are raised by the player
  rd.causeway.place(RP.apacheta({ h: 2.8, seed: 3 }), 118, 1, 2.6); rd.causeway.place(RP.topu({ h: 2.4 }), 40, -1, 1.2); RP.chaskiHuts(L, rd.pass, 58, { off: 1.1 });
  rd.pass.place(RP.apacheta({ h: 3.6, seed: 9 }), 196, -1, 3); rd.pass.place(RP.topu({ h: 2.8 }), 150, 1, 1.2);
  const hu = P.huaca; try { add(INCA.huaca({}), hu.x - 5, hu.z + 3, 1.35, gy(hu.x - 5, hu.z + 3) - .3); clear(hu.x, hu.z, 22); } catch (e) { console.warn('huaca', e.message); }
  { const rk = await loadRocks(), g = new THREE.Group(); g.name = 'overhang'; g.position.set(hu.x - 7, 221, hu.z + 1); // the rock that shelters him: three crags leaning together over the shelf
    g.add(rockField(rk, 'crag', [[-9, -3, 0, [13, 15, 17], .6, .1, .2], [-5, 8.5, 1, [15, 6.5, 15], 2.2, .05, -.2], [-3, -4, 14, [11, 12, 10], 4.1, 0, -.15], [-3, -4, -13, [10, 11, 10], 1.3, 0, -.1]], { tint: '#b98a76', weather: true })); L.group.add(g); }
  // ---------------- beyond the pass: Cajamarca, small and far, on the valley floor
  const v = P.valley; try { add(INCA.plaza_wall({ w: 62, d: 50, h: 4.5, gates: [{ side: 's', at: 0, w: 4, h: 6 }] }), v.x + 90, v.z - 20, .2, 150); add(INCA.kallanka({ len: 50, width: 11, doors: 5 }), v.x + 90, v.z - 42, .2, 150); add(INCA.usnu({}), v.x + 84, v.z - 16, .2, 150); add(INCA.tower({}), v.x + 128, v.z - 58, 0, gy(v.x + 128, v.z - 58)); } catch (e) { console.warn('town', e.message); }
  // ---------------- flora by altitude
  const F = G.flora, off = (m = 2.5) => (x, z) => roadDist(x, z) > m && !inSpot(x, z, 2) && !(inFort(x, z) && x > 270) ? 1 : 0, S = (kind, count, area, o = {}) => { try { F.scatter(kind, { count, area, seed: (count * 7 + kind.length) | 0, mask: off(o.m), slopeMax: o.slope ?? .6, scale: o.scale, collide: o.collide }); } catch (e) { console.warn('flora', kind, e.message); } };
  S('algarrobo', 26, { x0: 40, z0: 392, x1: 470, z1: 426 }, { collide: true }); S('cactus_columnar', 40, { x0: 180, z0: 300, x1: 470, z1: 420 }, { collide: true }); S('cactus_opuntia', 50, { x0: 60, z0: 380, x1: 460, z1: 450 }); S('agave', 40, { x0: 150, z0: 200, x1: 300, z1: 420 });
  S('molle', 34, { x0: 110, z0: 292, x1: 200, z1: 400 }, { collide: true, m: 4 }); S('maize', 900, { x0: 112, z0: 300, x1: 206, z1: 396 }, { m: 5 }); S('quinoa', 260, { x0: 170, z0: 226, x1: 232, z1: 262 }, { m: 3 }); S('potato_row', 200, { x0: 186, z0: 196, x1: 236, z1: 232 }, { m: 3 });
  S('cantuta', 40, { x0: 150, z0: 150, x1: 300, z1: 300 }); S('lupin', 90, { x0: 150, z0: 120, x1: 300, z1: 260 }); S('polylepis', 40, { x0: 170, z0: 90, x1: 300, z1: 200 }, { collide: true, m: 4 }); S('puya', 50, { x0: 180, z0: 40, x1: 300, z1: 200 }, { slope: .8 });
  S('boulder', 60, { x0: 150, z0: 20, x1: 300, z1: 300 }, { collide: true, m: 4, slope: .9 }); S('rock_cluster', 90, { x0: 100, z0: 20, x1: 340, z1: 420 }, { slope: .9 }); S('moss_rock', 50, { x0: 150, z0: 100, x1: 300, z1: 260 }, { slope: .9 });
  S('puya_raimondii', 26, { x0: -420, z0: -200, x1: 20, z1: 260 }, { collide: true, m: 5 }); S('puya', 70, { x0: -420, z0: -260, x1: 20, z1: 260 }, { slope: .8 }); S('boulder', 90, { x0: -440, z0: -300, x1: 30, z1: 280 }, { collide: true, m: 4, slope: .9 });
  S('rock_cluster', 160, { x0: -460, z0: -480, x1: 40, z1: 300 }, { slope: .95 }); S('polylepis', 24, { x0: -400, z0: -40, x1: -280, z1: 90 }, { collide: true }); S('flower_mix', 160, { x0: -300, z0: -120, x1: -100, z1: 140 }); S('totora', 200, { x0: -240, z0: -70, x1: -150, z1: 80 }, { m: 3 });
  S('cliff_rock', 30, { x0: -440, z0: -300, x1: -200, z1: -210 }, { slope: 1 }); S('molle', 30, { x0: -480, z0: -490, x1: -120, z1: -350 }, { collide: false });
  try { const { mapRoad } = await import('../ui/map.js'); for (const k in ROADS) mapRoad?.(ROADS[k].p.map(p => [p[0], p[1]])); } catch (e) { }
  return W;
}
