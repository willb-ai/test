// RESCATE world: Cajamarca after the square (plaza, the hall where he sups, his lodging, the room, the forges) and, beyond a ridge,
// Pachacamac on the coast. Static only. Everything a stage changes (gold level, lights, people) hangs off W.* handles returned here.
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, ridged } from '../core/noise.js';
import { mat } from '../render/materials.js';
import * as M from '../world/monuments.js';
import * as P from '../world/props.js';

export const PACH = { x: 0, z: 760, y: 7 };            // temple centre; its stair faces north (-Z), the sea is behind it
export const HALL = { x: -127, z: -36, door: { x: -114, z: -31 } };      // supper and council (north-west hall)
export const LODGE = { x: -127, z: 36, door: { x: -114, z: 31 } };       // his lodging, the chess table (south-west hall)
export const VAULT = { x: -85, z: -47 };                                  // the room; door faces south on to the axis
export const FORGE = { x: -47, z: -58 };
export const WELL = { x: -74, z: 44 };
export const STAKE = { x: -62, z: 0 };
export const FL = .12;                                  // plaza floor
export const W = {};                                   // filled by plant()

// ---------------------------------------------------------------- ground
const valley = (x, z) => Math.max(Math.abs(x + 5) / 215, Math.abs(z) / 190);
export const roadX = z => 58 * smooth(700, 560, z) * smooth(520, 600, z);   // the pilgrim road: a slow curve in from the north-east
function height(x, z) {
  const v = valley(x, z), n = fbm(x / 170 + 3, z / 170 - 2, 4);
  let h = smooth(1, 2.6, v) * (34 + 60 * (n * .5 + .5)) + smooth(1, 1.5, v) * 3 * fbm(x / 40, z / 40, 3);
  const rz = smooth(230, 330, z) * (1 - smooth(430, 520, z)); h += rz * (70 + 55 * ridged(x / 210 + 9, z / 160, 4));   // the ridge that hides the coast
  const c = smooth(430, 520, z); if (c > 0) {
    const dune = 2.4 * fbm(x / 46 + 4, z / 30, 3) + 1.1 * Math.sin(x / 19 + z / 31); let d = PACH.y + dune + 12 * smooth(130, 420, Math.abs(x)) * (.4 + .6 * fbm(x / 120, z / 120, 2));
    d = lerp(d, PACH.y + .3 * dune, 1 - smooth(7, 26, Math.abs(x - roadX(z))));                    // the road runs level
    d = lerp(d, -14, smooth(858, 915, z + 16 * Math.sin(x / 90))); const r = Math.hypot(x - PACH.x, (z - PACH.z) * .9); d = lerp(PACH.y, d, smooth(70, 112, r)); h = lerp(h, d, c); }
  return h;
}
export const terrain = {
  size: 2000, segments: 256, height, palette: 'gold', dry: .85, water: { level: -3.2, color: '#0d6a62', deep: '#04201f', waves: .9, foam: 1 },
  splat(x, z, h, slope, n) { if (z > 470) return { sand: 1, rock: slope > .5 ? 1 : 0, path: Math.abs(x - roadX(z)) < 3.4 && z < 700 ? .8 : 0 }; const v = valley(x, z); if (v < 1.04) return { dirt: 1 }; if (v < 1.25) return { dirt: clamp(1.3 - (v - 1.04) * 5 + n * .4), dry: 1 }; return {}; },
  grass: { kind: 'ichu', density: .8, mask: (x, z) => z > 440 ? 0 : smooth(1.06, 1.3, valley(x, z)) },
  far: [{ kind: 'sea', dir: 0, arc: 1.5 }, { kind: 'andes', snow: .25 }],
};

const put = (L, o, x, z, ry = 0, y = FL) => P.put(L, o, x, z, ry, y);
const safe = (f, alt) => { try { return f(); } catch (e) { console.warn('rescate prop', e.message); return alt ? alt() : new THREE.Group(); } };

// ---------------------------------------------------------------- build
export function plant(L) {
  W.plaza = M.put(L, M.cajamarcaPlaza({ stone: 'bone', banners: true }), 0, 0, 0, 0);
  W.A = (n, i) => M.anchor(W.plaza, n, i);
  // ---- the room
  W.vault = M.put(L, M.ransomVault({ line: 'white', fill: 0 }), VAULT.x, VAULT.z, 0, FL);
  W.VA = n => M.anchor(W.vault, n);
  W.setFill = f => { W.fill = f; W.vault.userData.setFill(f); };
  W.lineMesh = []; W.vault.traverse(o => { if (o.isMesh && /glow/i.test(o.name)) W.lineMesh.push(o); }); W.showLine = b => W.lineMesh.forEach(m => { m.visible = b; });
  // a small forecourt of mud wall so the room belongs to a house, not to the square
  for (const [x, z, ry, len] of [[-95.5, -39, Math.PI / 2, 15], [-74.5, -39, Math.PI / 2, 15], [-99, -54.5, 0, 6], [-71, -54.5, 0, 6]]) M.put(L, M.adobeWall({ len, h: 3.4, th: 1.1, seed: Math.abs(x | 0), erode: .15 }), x, z, ry, FL);
  for (const x of [-88.5, -81.5]) put(L, P.torch_wall({ lit: true }), x, -40.1, 0, FL + 1.7);
  // ---- the hall where they sup, and where the council sits (P)
  const h = HALL; put(L, P.table({ w: 2.6, d: 1, cloth: true, set: true }), h.x, h.z, Math.PI / 2);
  put(L, P.chair({ kind: 'arm' }), h.x - 1.15, h.z, Math.PI / 2); put(L, P.chair({ kind: 'arm', c: '#1c5a44' }), h.x + 1.15, h.z, -Math.PI / 2);
  put(L, P.rug({ w: 6, d: 5 }), h.x, h.z, 0, FL + .01); put(L, P.brazier({ lit: true }), h.x - 3.4, h.z - 3.2); put(L, P.brazier({ lit: true }), h.x + 2.6, h.z + 3.6);
  put(L, P.bench({ w: 2.4 }), h.x + 4.5, h.z - 10, Math.PI / 2); put(L, P.table({ w: 1.8 }), h.x + 3.4, h.z - 10, Math.PI / 2); put(L, P.weapon_rack({}), h.x - 8.6, h.z - 6, Math.PI / 2); put(L, safe(() => P.armour_stand({})), h.x - 8.4, h.z - 2.5, Math.PI / 2);
  put(L, P.banner({ kind: 'burgundy', h: 4.2 }), h.x - 8.2, h.z + 3, Math.PI / 2); put(L, P.chest({}), h.x - 8, h.z + 6, Math.PI / 2); put(L, P.barrel({}), h.x + 8.4, h.z - 16); put(L, P.barrel({ lying: true }), h.x + 8, h.z - 17.5, .4);
  // council: a long table by candle further up the hall, and the stool of the man who is away
  W.council = { x: h.x, z: h.z - 26 }; put(L, P.table({ w: 4.2, d: 1.1 }), W.council.x, W.council.z, 0); for (let i = 0; i < 4; i++) { put(L, P.bench({ w: .7 }), W.council.x - 1.8 + i * 1.2, W.council.z - 1.15, 0); if (i < 3) put(L, P.bench({ w: .7 }), W.council.x - 1.8 + i * 1.2, W.council.z + 1.15, Math.PI); }
  W.sotoStool = { x: W.council.x + 1.8, z: W.council.z + 1.15 }; put(L, P.bench({ w: .7 }), W.sotoStool.x, W.sotoStool.z, Math.PI); put(L, safe(() => P.chandelier({})), W.council.x, W.council.z, 0, FL + 5.2);
  // ---- his lodging (V): mats, looms, chests for what he has touched, the table with the board
  const l = LODGE; put(L, P.table({ w: 1.1, d: 1.1, h: .74 }), l.x, l.z, 0); put(L, P.chair({ kind: 'arm' }), l.x - 1.05, l.z, Math.PI / 2);
  put(L, P.bench({ w: .8 }), l.x + 1.05, l.z, -Math.PI / 2); put(L, P.rug({ w: 7, d: 6, tex: 'tocapu' }), l.x, l.z, 0, FL + .01);
  put(L, P.brazier({ lit: true }), l.x - 2.2, l.z + 3.4); put(L, P.brazier({ lit: true }), l.x + 3, l.z - 3.2);
  W.chests = { x: l.x - 7.6, z: l.z + 9 }; for (let i = 0; i < 4; i++) put(L, P.chest({ w: 1.1 }), W.chests.x, W.chests.z + i * 1.5, Math.PI / 2); put(L, P.chest({ open: true }), W.chests.x + 1.6, W.chests.z + 2, 1.2);
  W.loom = { x: l.x + 5, z: l.z + 14 }; put(L, P.loom({}), W.loom.x, W.loom.z, -Math.PI / 2); put(L, P.loom({}), W.loom.x, W.loom.z + 4, -Math.PI / 2); for (let i = 0; i < 5; i++) put(L, P.pot_aribalo({ h: .7 + (i % 3) * .25 }), l.x - 8.2, l.z - 4 + i * 1.3, i);
  put(L, P.bed({ kind: 'mat' }), l.x - 7.4, l.z + 3, Math.PI / 2); W.bed = { x: l.x - 5.8, z: l.z + 3 }; put(L, safe(() => P.tapestry({ w: 5, h: 2.6, tex: 'tocapu', y: 1.3 })), l.x - 9.6, l.z + 12, Math.PI / 2); put(L, P.khipu_rack({}), l.x - 9, l.z - 8, Math.PI / 2);
  W.pichca = { x: l.x + 4, z: l.z + 7 }; put(L, P.rug({ w: 2.4, d: 2, tex: 'tocapu' }), W.pichca.x, W.pichca.z, .3, FL + .012);
  // ---- the yard: well, forges (cold until the melting), a few Spanish tents, a rail for horses, the camp cross
  put(L, P.well({ roof: true }), WELL.x, WELL.z, .3);
  W.forges = []; for (let i = 0; i < 9; i++) { const a = -1.15 + i * .29, x = FORGE.x + Math.sin(a) * 13, z = FORGE.z - 10 + Math.cos(a) * 13, cold = P.furnace({ lit: false }), hot = P.furnace({ lit: true }); put(L, cold, x, z, a + Math.PI); L.add(hot, x, FL, z, a + Math.PI); hot.visible = false; W.forges.push({ x, z, a, cold, hot }); }
  W.setForges = on => { for (const f of W.forges) { f.hot.visible = on; f.cold.visible = !on; } };
  for (let i = 0; i < 5; i++) put(L, P.tent_spanish({ kind: i % 2 ? 'bell' : 'ridge', c: i % 2 ? '#c8202c' : '#d8c8a0', flag: i === 2 }), -98 + i * 9, 84 + (i % 2) * 6, 2.6 + i);
  put(L, P.hitching_post({}), -100, 14, Math.PI / 2); put(L, P.cart({ load: 'hay' }), -98, 70, .7); put(L, P.cross({ h: 5.5, kind: 'timber' }), -104, -14, Math.PI / 2);
  for (const [x, z] of [[-106, -22], [-106, 22], [-70, -9], [-70, 9]]) put(L, P.brazier({ lit: true, h: 1.2 }), x, z);
  // ---- Pachacamac
  W.temple = M.put(L, M.pachacamacTemple({}), PACH.x, PACH.z, Math.PI, PACH.y); W.TA = n => M.anchor(W.temple, n);
  for (const [z0, z1] of [[560, 604], [612, 652], [660, 690]]) for (const s of [-1, 1]) { const zm = (z0 + z1) / 2, x = roadX(zm) + s * 6.5, ry = Math.atan2(roadX(z1) - roadX(z0), z1 - z0) + Math.PI / 2; M.put(L, M.adobeWall({ len: z1 - z0, h: 2.6 + (z0 % 3) * .4, th: 1.2, erode: .5, seed: z0 + s + 2, bands: s > 0 && z0 > 600 ? [[0, '#e8b27a'], [1.5, '#d8321c'], [2.1, '#fff4e0']] : undefined, friezeKind: z0 === 612 && s < 0 ? 'fish' : z0 === 660 && s > 0 ? 'wave' : undefined }), x, zm, ry); }
  W.palace = M.put(L, M.paintedPalace({ w: 40, d: 30, h: 6.4 }), -62, 676, Math.PI / 2);
  for (const [x, z, ry, s] of [[44, 668, -1.2, 11], [52, 690, -1.9, 12], [66, 640, -.8, 13], [-40, 622, 1.1, 14]]) M.put(L, M.adobeHouse({ style: 'coast', seed: s }), x, z, ry);
  const off = (x, z, r) => Math.abs(x - roadX(z)) > r && Math.hypot(x, z - PACH.z) > 84 ? 1 : 0;
  G.flora.scatter('algarrobo', { count: 14, area: { x0: -150, z0: 540, x1: 150, z1: 700 }, seed: 5, mask: (x, z) => off(x, z, 14) });
  G.flora.scatter('cactus_columnar', { count: 26, area: { x0: -220, z0: 530, x1: 220, z1: 760 }, seed: 6, mask: (x, z) => off(x, z, 10) });
  G.flora.scatter('rock_cluster', { count: 30, area: { x0: -260, z0: 520, x1: 260, z1: 840 }, seed: 7, mask: (x, z) => off(x, z, 9) });
  W.idol = idol(); const ia = W.TA('idol'); L.add(W.idol, ia.x, ia.y, ia.z, ia.yaw);
  return W;
}
/** "A stick with a face": a turned post of dark wood, two faces back to back, a rag, small offerings. Not gold. */
function idol() {
  const g = new THREE.Group(), pts = [[.09, 0], [.1, .3], [.085, .7], [.1, .95], [.16, 1.05], [.18, 1.22], [.15, 1.4], [.1, 1.5], [.12, 1.58], [.05, 1.66], [0, 1.68]].map(p => new THREE.Vector2(p[0], p[1]));
  const geo = new THREE.LatheGeometry(pts, 18), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(x, z); let k = 1; if (y > 1.02 && y < 1.45) { const f = Math.abs(Math.cos(a)); k = f > .55 ? 1.12 : .8; const eye = Math.abs(Math.abs(Math.sin(a)) - .35) < .16 && Math.abs(y - 1.3) < .05 && f > .5, mouth = Math.abs(Math.sin(a)) < .3 && Math.abs(y - 1.13) < .03 && f > .5; if (eye || mouth) { k = .25; pos.setXYZ(i, x * .86, y, z * .86); } } const n = .75 + .25 * Math.sin(y * 40 + a * 3); col[i * 3] = .3 * k * n; col[i * 3 + 1] = .17 * k * n; col[i * 3 + 2] = .09 * k * n; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); const post = new THREE.Mesh(geo, mat({ vertexColors: true, rough: .8 })); post.castShadow = true; post.name = 'post'; g.add(post);
  const rag = new THREE.Mesh(new THREE.CylinderGeometry(.13, .2, .3, 10, 1, true), mat({ color: '#7a1420', rough: .9, double: true })); rag.position.y = .82; g.add(rag);
  for (let i = 0; i < 5; i++) { const o = P.goldware(['cup', 'disc', 'maize', 'cup', 'plate'][i], {}); o.position.set(Math.sin(i * 1.3) * .5, 0, .25 + Math.cos(i * 1.3) * .3); o.rotation.y = i; g.add(o); }
  return g;
}
