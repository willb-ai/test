// CAJAMARCA, the place. Plaza centre at the origin; north = -Z; east (+X) is the causeway, the baths and the army on the slope;
// west (-X) is the empty town and its hill. Used only by cajamarca.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, tex } from '../render/materials.js';
import * as M from '../world/monuments.js';
import * as P from '../world/props.js';
import * as I from '../world/inca.js';

export const PL = { w: 230, d: 220 }, F = 0.12;
/** the far slope where the army lies */
/** the brazier in his lodging */
export const BRZ = { x: -128, z: -78 };
export const CAMP = { x0: 470, x1: 980, z0: -560, z1: 560 };
/** the causeway to the baths */
export const CAUSEWAY = [[126, 17], [210, 15], [320, 6], [430, -4], [520, -10]];
const plazaK = (x, z) => 1 - smooth(150, 215, Math.max(Math.abs(x + 8) * 0.92, Math.abs(z)));
export function height(x, z) {
  const n = fbm(x / 140, z / 140, 4), n2 = noise2(x / 23, z / 23, 3);
  let h = -0.4 + 1.6 * n + 0.25 * n2;                                   // valley floor: a league of open plain
  const e = smooth(400, 1000, x + 60 * noise2(z / 210, 2.2)); h += e * e * (150 + 70 * n) + smooth(350, 540, x) * 9;   // the slope of tents
  h += 95 * Math.exp(-(((x + 560) / 210) ** 2) - ((z + 120) / 240) ** 2) * (0.8 + 0.3 * ridged(x / 80, z / 80, 3));      // the town's hill
  h += smooth(170, 520, -x) * (10 + 6 * n);
  h += smooth(420, 1000, Math.abs(z)) ** 1.6 * (170 + 90 * n);          // valley walls
  return lerp(h, -0.06, plazaK(x, z));
}
export const terrain = {
  size: 2300, segments: 208, height, palette: 'gold', dry: 0.9,
  splat(x, z, h, slope, n) { const k = plazaK(x, z), o = {}; if (k > 0.02) o.dirt = smooth(0.02, 0.5, k + n * 0.15); return o; },
  grass: { kind: 'ichu', density: 0.55, mask: (x, z) => 1 - smooth(0.0, 0.35, plazaK(x, z)), height: 0.55 },
  far: [{ kind: 'andes', height: 1.5, snow: 0.25, seed: 11 }],
};
export const W = { plaza: null, A: {}, breach: null };
const safe = (name, fn) => { try { const r = fn(); r?.catch?.(e => console.warn('cajamarca: skipped', name, String(e.message || e).slice(0, 120))); return r; } catch (e) { console.warn('cajamarca: skipped', name, String(e.message || e).slice(0, 120)); return null; } };
/** prop on a known floor height (halls have roofs: never let groundY pick the thatch) */
export const put = (L, o, x, z, ry = 0, y = F) => P.put(L, o, x, z, ry, y);

/** the plan of the square, drawn with a finger in spilled flour */
export function flourPlan() {
  const t = tex.canvas(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h); const g = c.createRadialGradient(256, 256, 40, 256, 256, 250); g.addColorStop(0, 'rgba(244,238,222,.96)'); g.addColorStop(.75, 'rgba(240,232,214,.8)'); g.addColorStop(1, 'rgba(240,232,214,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const R = rng(5); c.fillStyle = 'rgba(250,246,236,.5)'; for (let i = 0; i < 260; i++) { const a = R() * 6.3, r = 170 + R() * 80; c.beginPath(); c.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 1 + R() * 5, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(70,48,30,.82)'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 9;
    const L_ = (...p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
    L_([120, 110], [120, 225]); L_([120, 290], [120, 400]); L_([150, 100], [400, 215]); L_([150, 410], [400, 295]); L_([410, 228], [410, 282]);   // three halls, the gate side
    c.lineWidth = 5; c.beginPath(); c.arc(262, 256, 14, 0, 7); c.stroke(); c.strokeRect(366, 222, 26, 22);                                      // where he will stop; the little fort
    for (const [x, y] of [[170, 132], [230, 158], [290, 186], [350, 214], [170, 380], [230, 354], [290, 326], [350, 298], [132, 150], [132, 190], [132, 330], [132, 370]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.stroke(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), mat({ map: t, transparent: true, rough: 1 })); m.renderOrder = 2; m.receiveShadow = true; return m;
}

export async function build(L) {
  const p = W.plaza = M.cajamarcaPlaza({ w: PL.w, d: PL.d }); M.put(L, p, 0, 0, 0); W.A = p.userData.anchors || {}; W.breach = p.userData.breach; G.caj = W;
  const R = rng(41), q = [0.6, 1, 1.2][G.quality] ?? 1, N = n => Math.round(n * q);
  // the last lip of the fort stair is a hand too high for a walking man: an unseen ramp over the top four treads
  { const T = W.A.usnuTop, top = 8.46 + F - 0.12, e = T.x - 3; G.world.addBox({ x: e - 1.7, y: top - 2.41, z: T.z, w: 3.9, h: 2.41, d: 2.6, ry: Math.PI / 2, ramp: true, cam: false }); G.world.addBox({ x: e - 0.15, y: top - 1, z: T.z, w: 0.6, h: 1, d: 3.9, cam: false }); }
  // the wall that will come down: keep its collider in our own hands so a retry can stand it up again
  { const live = p.userData.live || p.userData.world || [], c = live.find(k => k.tag === 'breach'); W.bc = c ? { live: c, spec: { ...c } } : null; }
  cullHalls(p); slimShadows(p); paving(p);
  const still = new THREE.Group(), town = new THREE.Group(); L.group.add(still, town); const L0 = L, into = g => ({ add(o, x, y, z, ry) { o.position.set(x, y ?? G.world.groundY(x, z), z); if (ry != null) o.rotation.y = ry; g.add(o); return o; }, group: g });
  const gift = new THREE.Group(); L0.group.add(gift); L = into(still);
  // ---- the lodging (north-west hall): cloth baled to the roof, a brazier, benches
  const bale = (x, z, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const k = r(), o = k < 0.45 ? P.crate({ s: 0.7 + r() * 0.3 }) : k < 0.8 ? P.sack({ c: ['#d9bd8c', '#b8452a', '#c9a24a', '#7a2f3a'][i % 4] }) : P.pot_aribalo({ h: 0.7 + r() * 0.5 }); put(L, o, x + (r() - 0.5) * 2.6, z + (r() - 0.5) * 1.1, r() * 6.3); } };
  safe('bales', () => { bale(-133.5, -92, 9, 1); bale(-129, -91.2, 7, 2); bale(-124, -92, 6, 3); bale(-134, -100, 6, 4); for (let i = 0; i < 5; i++) put(L, P.crate({ s: 0.9 }), -134.2 + (i % 3) * 0.95, -93 - (i / 3 | 0) * 0.3, 0, F + (i > 2 ? 0.9 : 0)); put(L, P.rug({ w: 2.6, d: 1.8 }), -130, -98.5, 0.2); put(L, P.pot_aribalo({ h: 0.55 }), -131.3, -99.6, 0); });
  safe('brazier', () => { put(L, P.brazier({ lit: true }), BRZ.x, BRZ.z); for (const [dx, dz, ry] of [[-2.1, 0, 1.57], [2.1, 0, -1.57], [0, 2.2, 3.14]]) put(L, P.bench({ w: 1.6 }), BRZ.x + dx, BRZ.z + dz, ry); put(L, P.weapon_rack({}), -134.6, -62, 1.57); put(L, P.armour_stand(), -134.4, -56, 1.57); put(L0, P.banner({ kind: 'burgundy', h: 4 }), -134.2, -59, 1.57); });   // cloth is never welded: it moves
  safe('table', () => { put(L, P.table({ w: 2.4, d: 1.1 }), -129.5, -66.8, 0); for (const [x, z] of [[-133, -70], [-133, -60], [-125, -73]]) put(L, P.sack({}), x, z, R() * 6); });
  // ---- the halls of the horse: hitching rails, fodder, saddles' worth of clutter
  safe('rails', () => { for (const tag of ['N', 'S']) (W.A[tag + '.hide'] || []).forEach((a, i) => { if (i !== 3 && i !== 7) return; const s = tag === 'N' ? -1 : 1; put(L, P.hitching_post(), a.x - Math.sin(a.yaw) * 6, a.z - Math.cos(a.yaw) * 6, a.yaw); put(L, P.basket({ fill: 'maize' }), a.x - Math.sin(a.yaw) * 4 + s, a.z - Math.cos(a.yaw) * 4, 0); }); });
  // ---- the fort: Candia's two guns look east
  safe('guns', () => { const L = into(gift); const c = W.A.cannon || []; for (const i of [2, 3]) if (c[i]) put(L, P.falconet({}), c[i].x + 2.5, c[i].z, Math.PI / 2, c[i].y); if (c[0]) { put(L, P.crate({ s: 0.6 }), c[0].x + 1, c[0].z + 1.5, 0.4, c[0].y); put(L, P.barrel?.({}) || P.crate({}), c[1].x + 1, c[1].z - 1.5, 0, c[1].y); } });
  // ---- things a town leaves when it leaves in a hurry (nothing on the swept floor of the square itself)
  safe('left', () => { const L = into(gift); for (const [x, z, k] of [[-118, 12, 0], [-112, -112, 1], [-101, 112, 2], [96, 30, 0], [100, -30, 1]]) put(L, [P.pot_aribalo({ h: 1.1 }), P.basket({ fill: 'maize' }), P.loom?.({}) || P.basket({})][k], x, z, R() * 6); });
  // ---- what is brought to the foot of the throne, and was still there when they swept
  safe('offerings', () => { const L = into(gift), r = rng(23), T = W.A.usnuTop || { x: 78, z: -19 }; for (let i = 0; i < N(26); i++) { const k = r(), x = T.x - 15.5 - r() * 3.2, z = T.z - 9 + r() * 21, o = k < 0.45 ? P.pot_aribalo({ h: 0.35 + r() * 0.75 }) : k < 0.7 ? P.basket({ fill: 'maize' }) : P.rug({ w: 0.9 + r() * 0.6, d: 0.6 + r() * 0.4 }); put(L, o, x, z, r() * 6.3, k < 0.7 ? F : F + 0.03); } });
  safe('wear', () => wear(L0));
  // ---- the town behind the sunset gate: kanchas along the street, shut and silent
  L = into(town);
  safe('town', () => {
    const r = rng(9); for (let i = 0; i < N(9); i++) { const s = i % 2 ? 1 : -1, x = -168 - (i >> 1) * 27 - r() * 6, z = s * (17 + r() * 5), ry = s > 0 ? Math.PI : 0, y = G.terrain.heightAt(x, z + s * 6); const o = i % 3 === 0 ? I.kancha({ w: 20, d: 16 }) : I.house({ w: 9 + r() * 4, d: 6 + r() * 2 }); I.put(L, o, x, z + s * (i % 3 === 0 ? 8 : 3), ry); }
    for (let i = 0; i < N(9); i++) { const a = r() * 6.3, d = 230 + r() * 210, x = -190 + Math.cos(a) * d * 0.55 - 120, z = Math.sin(a) * d; if (Math.abs(z) < 34 || plazaK(x, z) > 0) continue; I.put(L, r() < 0.3 ? I.qollqa({}) : I.house({ w: 8 + r() * 5, d: 6 + r() * 2 }), x, z, r() * 6.3); }
  });
  L = L0; town.traverse(o => { if (o.isMesh && !/thatch|plaster|fieldstone|kancha:|adobe/.test(o.name + o.material.name)) o.castShadow = false; }); still.traverse(o => { if (o.isMesh) o.castShadow = false; }); fuse(L, town); fuse(L, still); fuse(L, gift); W.still = still; W.gift = gift; W.town = town; G.terrain?.group?.traverse?.(o => { if (o.name === 'caster') { o.castShadow = false; o.visible = false; } });
  safe('road', async () => { const { createRoad } = await import('../world/roads.js'); createRoad(L, { points: CAUSEWAY, width: 7, style: 'highland_paved', colliders: false }); });
  // ---- plants: only outside the walls
  const out = (x, z) => plazaK(x, z) <= 0 ? 1 : 0, Fl = G.flora;
  safe('flora', () => {
    Fl.scatter('molle', { count: N(60), area: { x0: -640, z0: -420, x1: 330, z1: 420 }, mask: (x, z) => out(x, z) * (Math.abs(z) > 30 || x > 0 ? 1 : 0) * (x < -140 || Math.abs(z) > 150 ? 1 : 0.25), seed: 3, scale: [0.8, 1.4], collide: true });
    Fl.scatter('agave', { count: N(150), area: { x0: -500, z0: -400, x1: 420, z1: 400 }, mask: out, seed: 5, scale: [0.7, 1.3] });
    Fl.scatter('maize', { count: N(900), area: { x0: 170, z0: 40, x1: 400, z1: 260 }, mask: (x, z) => out(x, z) * (noise2(x / 60, z / 60, 2) > -0.1 ? 1 : 0), seed: 7 });
    Fl.scatter('rock_cluster', { count: N(40), area: { x0: -600, z0: -450, x1: 450, z1: 450 }, mask: out, seed: 8, scale: [0.6, 1.8] });
    Fl.scatter('totora', { count: N(260), area: { x0: 240, z0: -160, x1: 430, z1: 20 }, mask: out, seed: 12 });
  });
}

/** Monumental interiors come as one mesh for all four halls: cut them by hall, draw only what a lens could see, and never into the shadow map (the roof already casts) */
function cullHalls(p) {
  const HC = ['N', 'S', 'P', 'V'].map(t => { const ds = W.A[t + '.door'] || []; let x = 0, z = 0; for (const d of ds) { x += (d.x - Math.sin(d.yaw) * 11) / ds.length; z += (d.z - Math.cos(d.yaw) * 11) / ds.length; } return { x, z, ds, yaw: ds[0]?.yaw || 0 }; }), todo = [];
  p.updateMatrixWorld(true); p.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /^mon:i/.test(o.material.name || '')) todo.push(o); }); W.halls = HC.map(h => ({ ...h, far: [] }));
  for (const o of todo) {
    o.castShadow = false; const g = o.geometry, P = g.attributes.position, ix = g.index, n = ix ? ix.count : P.count; if (n < 3000) continue;
    const out = [[], [], [], []], v = new THREE.Vector3(); for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; v.set((P.getX(a) + P.getX(b) + P.getX(c)) / 3, 0, (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3).applyMatrix4(o.matrixWorld); let k = 0, bd = 1e9; HC.forEach((h, j) => { const nx = Math.sin(h.yaw), nz = Math.cos(h.yaw), d = Math.abs((v.x - h.x) * nx + (v.z - h.z) * nz) + 0.12 * Math.hypot(v.x - h.x, v.z - h.z); if (d < bd) { bd = d; k = j; } }); out[k].push(a, b, c); }
    out.forEach((I_, k) => { if (!I_.length) return; const q = new THREE.BufferGeometry(); for (const nm in g.attributes) q.setAttribute(nm, g.attributes[nm]); q.setIndex(I_); const bb = new THREE.Box3(); for (let i = 0; i < I_.length; i += 2) bb.expandByPoint(v.fromBufferAttribute(P, I_[i])); q.boundingBox = bb; q.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, o.material); m.name = o.name + k; m.receiveShadow = o.receiveShadow; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); if (/iwood|ithatch/.test(o.material.name)) W.halls[k].far.push(m); });
    o.parent.remove(o);
  }
}
/** what a lens can see of the town, the rafters and the small shadows. Runs a few times a second. */
let lodT = 0; const _d = new THREE.Vector3();
export function lod(dt = 1) { if ((lodT -= dt) > 0) return; lodT = 0.15; const c = G.camera.position; G.camera.getWorldDirection(_d);
  G.scene.getObjectByName('crowd')?.traverse(m => { if (/^crowd:tent/.test(m.name)) { m.castShadow = false; m.layers.mask = c.x > -140 ? 1 : 0; } });   // tents a kilometre off, and behind the gate until he is through it
  if (W.town) { W.town.visible = c.x < -150 || _d.x < 0.25; const near = c.x < -150; if (W.town.userData.near !== near) { W.town.userData.near = near; W.town.traverse(o => { if (o.isMesh) { o.userData.cs ??= o.castShadow; o.castShadow = near && o.userData.cs; } }); } }
  if (W.still) W.still.visible = c.x < -60 || Math.abs(c.z) > 70 && c.y < 16;
  if (W.gift) { W.gift.visible = Math.hypot(c.x - 66, c.z + 14) * Math.tan((G.camera.fov || 50) * Math.PI / 360) < 34; const near = Math.hypot(c.x - 62, c.z + 12) < 40; if (W.gift.userData.near !== near) { W.gift.userData.near = near; W.gift.traverse(o => { if (o.isMesh) o.castShadow = near; }); } }
  people(c);
  for (const a of G.actors) { const r = a.human?.root || a.visual?.root; if (!r) continue; const on = Math.hypot(a.pos.x - c.x, a.pos.z - c.z) < 24 && (a.cajRank ?? 0) < 5; if (a.cajSh === on && a.cajN === r.children.length) continue; a.cajN = r.children.length; a.cajSh = on; r.traverse(o => { if (o.isMesh) { o.userData.cs ??= o.castShadow; let w = false; for (let q = o.parent; q && q !== r; q = q.parent) if (/^weapon:/.test(q.name)) { w = true; break; } o.castShadow = on && o.userData.cs && !(w && /gold|paint|glaze/.test(o.material.name || '')); } }); }
  for (const h of W.halls || []) { const nx = Math.sin(h.yaw), nz = Math.cos(h.yaw), dx = c.x - h.x, dz = c.z - h.z, on = Math.abs(dx * nx + dz * nz) < 26 && Math.abs(dx * nz - dz * nx) < 75; for (const m of h.far) m.visible = on; } }
/** full faces for whoever is nearest the lens (walking about: for him, or whoever he is stood in front of), plain bodies further down the line (the Inca keeps his own rule): a hall of captains is not ten portraits at once */
const _r = []; function people(c) {
  _r.length = 0; for (const a of G.actors) { const h = a.human; if (!h?.bones || a.root.visible === false) continue; a.cajD = Math.hypot(a.pos.x - c.x, a.pos.y + 1.2 - c.y, a.pos.z - c.z) * Math.tan((G.camera.fov || 50) * Math.PI / 360) / 0.52; _r.push(a); }
  _r.sort((a, b) => a.cajD - b.cajD); const play = G.mode === 'play', top = _r[0]?.cajD < 2 ? _r[0] : G.player; _r.forEach((a, i) => { a.cajRank = i; const d = a.cajD; if (!a.human.sapa) a.human.forceLod = (play ? a === top : i === 0 && d < 7 || d < 2.4) ? 0 : i < (play ? 4 : 6) && d < (play && G.quality < 2 ? 8 : 16) ? 1 : 2; });
}
function slimShadows(root) { root.traverse(o => { if (o.isMesh && /rope|paint|flat|glow/.test(o.material?.name || '')) o.castShadow = false; }); }
/** put many still things into a few meshes: same material, one draw */
export function fuse(L, group) {
  group.updateMatrixWorld(true); const by = new Map(); group.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.morphTargetInfluences || Array.isArray(o.material) || !o.visible) return; const sig = o.material.uuid + Object.keys(o.geometry.attributes).sort().map(k => k + o.geometry.attributes[k].itemSize + o.geometry.attributes[k].array.constructor.name).join() + o.castShadow + o.receiveShadow; if (!by.has(sig)) by.set(sig, []); by.get(sig).push(o); });
  for (const list of by.values()) { if (list.length < 2) continue; try { const gs = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.morphAttributes = {}; return g.applyMatrix4(o.matrixWorld); }), m = new THREE.Mesh(mergeGeometries(gs), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.name = 'fused'; (group || L.group).add(m); for (const o of list) o.parent.remove(o); gs.forEach(g => g.dispose()); } catch (e) { console.warn('fuse', e.message); } }
}
/** the slabs of the axis lie a hand above the earth: keep them apart at any distance */
function paving(p) { const seen = new Map(); p.traverse(o => { if (!o.isMesh || !/^mon:(earth|pave)$/.test(o.material.name || '')) return; let m = seen.get(o.material); if (!m) { const e = /earth/.test(o.material.name); m = o.material; m.polygonOffset = true; m.polygonOffsetFactor = e ? 1.5 : -0.5; m.polygonOffsetUnits = e ? 6 : -2; seen.set(o.material, m); } o.material = m; if (/earth|pave/.test(m.name)) o.castShadow = false; }); }
/** a floor four generations have walked on: dust the brooms push to the foot of the walls, darker paths, the pale ring where he always stops */
function wear(L) {
  const tx = (seed, f) => tex.canvas(256, 256, (c, w, h) => { const im = c.createImageData(w, h), D = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / h * 2 - 1, n = fbm(x / 46 + seed, y / 19 + seed, 4) * 0.5 + 0.5, g = noise2(x / 2.1 + seed, y / 2.1, 2) * 0.5 + 0.5, i = (y * w + x) * 4; D[i] = D[i + 1] = D[i + 2] = 205 + 50 * g; D[i + 3] = 255 * clamp(f(u, v, n)) * (0.7 + 0.3 * g); } c.putImageData(im, 0, 0); });
  const soft = (u, v) => smooth(1, 0.35, Math.hypot(u, v)), R = rng(77), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  const lay = (name, map, list) => { const m = mat({ map, transparent: true, rough: 1 }); m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; const I_ = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, list.length); list.forEach(([x, z, a, w, d, c], i) => { I_.setMatrixAt(i, m4.compose(new THREE.Vector3(x, F + 0.075 + (i % 7) * 0.002, z), q4.setFromEuler(e.set(0, a, 0)), new THREE.Vector3(w, 1, d))); I_.setColorAt(i, col.set(c)); }); I_.name = 'wear:' + name; I_.receiveShadow = true; I_.renderOrder = 1; I_.frustumCulled = false; L.group.add(I_); };
  const drift = [], path = [];
  for (const t of ['N', 'S', 'P', 'V']) { const ds = W.A[t + '.door'] || []; ds.forEach((d, i) => { const nx = Math.sin(d.yaw), nz = Math.cos(d.yaw), tx_ = nz, tz_ = -nx; for (let k = 0; k < 2; k++) { const s = (k - 0.5) * 7.4 + (R() - 0.5) * 2; drift.push([d.x + nx * (1.5 + R() * 1.4) + tx_ * (s + 3.6), d.z + nz * (1.5 + R() * 1.4) + tz_ * (s + 3.6), d.yaw, 7 + R() * 5, 2.6 + R() * 2.4, '#e9c99b']); } path.push([d.x + nx * 9, d.z + nz * 9, d.yaw + Math.PI / 2, 22, 5 + R() * 2, '#5d4430']); }); }
  for (let i = 0; i < 34; i++) drift.push([-90 + R() * 185, (R() - 0.5) * 120, 0.25 + R() * 0.5, 14 + R() * 20, 4 + R() * 7, R() < 0.5 ? '#f0d9b4' : '#d8b488']); for (let i = 0; i < 26; i++) path.push([-95 + R() * 190, (R() - 0.5) * 130, R() * 3, 10 + R() * 22, 5 + R() * 12, '#6a4d36']);
  lay('path', tx(3, (u, v, n) => soft(u, v) * smooth(0.35, 0.75, n) * 0.5), path); lay('drift', tx(11, (u, v, n) => soft(u, v) * smooth(0.42, 0.66, n) * 0.85), drift);
}
/** by day the hills behind him give up their colour: under that grade one thing may be gold, and it is carried on men */
function drain(day) { const c = new THREE.Color(1, 1, 1); if (day) c.setRGB(0.74, 0.98, 1.75); G.terrain?.group?.traverse?.(o => { const m = o.material; if (m?.color && !m.transparent) m.color.copy(c); }); }
/** the halls are lit by what comes in at the doors: nothing at night but firelight, a blade at dawn, a furnace at noon */
const INSIDE = { night: ['#332a2b', 0], predawn: ['#4a3a44', 0], dawn: ['#d8a890', 0.7], day: ['#4a4038', 1], dayx: ['#4a4038', 0], dusk: ['#c86a4a', 0.5] };
export function interior(mode = 'night', k = 1) {
  const [hex, beams] = INSIDE[mode] || INSIDE.night, c = new THREE.Color(hex).multiplyScalar(k); drain(/^day/.test(mode)); if (!W.plaza) return;
  W.plaza.traverse(o => { if (!o.isMesh) return; if (/^mon:i/.test(o.material.name || '')) o.material.color.copy(c); else if (o.name === 'beam' || o.name === 'pools') { o.visible = beams > 0; } });
}

/** the mud wall by the fort: standing, or down */
export function setBreach(down) {
  if (!W.plaza) return; W.plaza.traverse(o => { if (/^breachWall/.test(o.name)) o.visible = !down; else if (/^rubble/.test(o.name)) o.visible = !!down; });
  const b = W.bc; if (!b) return; if (down && b.live) { G.world.remove(b.live); b.live = null; } else if (!down && !b.live) { const s = b.spec; b.live = G.world.addBox({ x: s.x, y: s.y0, z: s.z, w: s.w, h: s.y1 - s.y0, d: s.d, ry: s.ry, tag: 'breach' }); }
}
