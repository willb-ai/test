// SIERRA, the living part: camps, the people of the road, herds and birds, the valley of tents. Static dressing in dress(); everything else is raised per stage.
import * as THREE from 'three';
import { G, clamp, rng } from '../core/ctx.js';
import * as PROPS from '../world/props.js';
import * as INCA from '../world/inca.js';
import { mat, tex } from '../render/materials.js';
import { roadProps as RP } from '../world/roads.js';
import { createHorse, flock } from '../chars/animals.js';

const PI = Math.PI, gy = (x, z) => G.terrain.heightAt(x, z), tryy = (f, d) => { try { return f(); } catch (e) { console.warn('sierra life:', e.message); return d; } };
const put = (L, o, x, z, ry = 0, y) => PROPS.put(L, o, x, z, ry, y ?? gy(x, z));
const man = (L, id, cast, x, z, yaw = 0, o = {}) => { const a = L.ensure(id, { cast, x, z, yaw, faction: o.faction || (/(inca|commoner|chasqui|mamacona|aclla|priest|child)/.test(cast) ? 'neutral' : 'spain'), name: o.name }); if (o.sit || o.bare) tryy(() => { a.human.equip('R', null); a.human.equip('L', null); }); if (o.sit) { tryy(() => a.anim.setStance('sit')); tryy(() => { const y = G.world.groundY(x, z), st = INCA.wall({ len: .74, h: .44, style: 'ashlar' }); st.userData.colliders = []; st.position.set(x - Math.sin(yaw) * .16, y - .03, z - Math.cos(yaw) * .16); st.rotation.y = yaw; st.scale.z = Math.min(1, .5 / (st.userData.th || .8)); L.dyn.add(st); }); } if (o.clip) loop(L, a, o.clip, o.every || 5); return a; };
function loop(L, a, clip, every) { let t = Math.random() * every; L.tick(dt => { if (a.removed || a.dead) return false; if ((t -= dt) < 0 && !a.anim?.busy && !a._go) { t = every * (.7 + Math.random() * .6); tryy(() => a.play(clip)); } }); }
const horse = (L, id, x, z, yaw, coat) => tryy(() => L.ensure(id, { visual: createHorse({ coat }), x, z, yaw, faction: 'neutral', name: 'Horse' }));
const herd = (kind, n, o) => tryy(() => flock(kind, n, o));

/** everything that stays for the whole level: camps, fires, stations, the shirt on the pole */
export async function dress(L, WD) {
  const P = WD.P, c = P.camp, T = G.terrain; WD.spots = {}; WD.stations = { barber: { x: c.x + 7, z: c.z - 9 }, farrier: { x: c.x + 13, z: c.z + 7 }, tumbler: { x: c.x - 1, z: c.z + 13 } };
  T.clearGrass?.(c.x, c.z, 58, 58); T.clearGrass?.(P.puna.x, P.puna.z, 52, 52);
  // ---- Serran: a small wooden patched Spanish camp in a very large valley
  const tents = [[-14, -12, .5, 'bell', '#c8202c'], [-4, -17, -.1, 'ridge'], [8, -17, -.4, 'ridge'], [17, -8, -1.2, 'bell', '#2c4a9a'], [19, 4, -1.7, 'ridge'], [10, 17, 2.7, 'ridge'], [-12, 16, 2.2, 'ridge'], [-19, 4, 1.5, 'ridge']];
  for (const [x, z, ry, kind, col] of tents) tryy(() => put(L, PROPS.tent_spanish({ kind, c: col, flag: kind === 'bell' }), c.x + x, c.z + z, ry, 19));
  tryy(() => put(L, PROPS.campfire({ pot: true }), c.x + 1, c.z - 1, 0, 19)); tryy(() => put(L, PROPS.campfire({ size: .8 }), c.x - 9, c.z + 10, 1, 19)); WD.spots.campFire = { x: c.x + 1, y: 19, z: c.z - 1 };
  tryy(() => put(L, PROPS.hitching_post(), c.x + 14.5, c.z + 8.5, .5, 19)); tryy(() => put(L, PROPS.weapon_rack(), c.x - 6, c.z - 12, .2, 19)); tryy(() => put(L, PROPS.banner({ kind: 'castile', h: 5 }), c.x - 15, c.z + 1, 1.5, 19)); tryy(() => put(L, PROPS.cross({ h: 2.6 }), c.x - 16.5, c.z - 4, 1.5, 19));
  for (const [x, z, k] of [[5, -11, 'barrel'], [6.2, -11.6, 'crate'], [-3, 8, 'crate'], [12, -4, 'sack'], [13, -3.2, 'sack'], [9, -8.2, 'chair'], [-2, -4, 'bench']]) tryy(() => put(L, PROPS[k](), c.x + x, c.z + z, x, 19));
  // ---- the tambo: the keeper's place by the road, his cords, the cooking fire, jars
  const tb = P.tambo, kx = tb.x - 19, kz = tb.z - 13; WD.spots.keeper = { x: kx, z: kz }; WD.spots.tamboFire = { x: kx + 5, y: 62.4, z: kz + 6 };
  tryy(() => put(L, PROPS.khipu_rack(), kx - 1.2, kz - 1.4, .8, 62.4)); tryy(() => put(L, PROPS.campfire({ pot: true }), kx + 5, kz + 6, 0, 62.4)); for (let i = 0; i < 7; i++) tryy(() => put(L, PROPS.pot_aribalo(), kx + 2 + (i % 4) * 1.1, kz - 3 - (i >> 2) * 1.1, i, 62.4)); for (let i = 0; i < 5; i++) tryy(() => put(L, PROPS.basket(), kx - 3 - (i % 3) * .9, kz + 1.5 + (i >> 1) * .8, i, 62.4));
  tryy(() => put(L, PROPS.loom(), P.weavers.x + 4.2, P.weavers.z + 4.6, 2.2 + PI, 44)); WD.spots.potato = { x: 210, y: gy(210, 216), z: 216 }; WD.spots.llamas = { x: tb.x - 6, y: 62.4, z: tb.z + 24 };
  // ---- the cold camp on the puna: cotton tents, frost, one fire that matters
  const u = P.puna; for (const [x, z, ry] of [[-10, 6, 1.2], [-4, 12, .4], [7, 11, -.5], [13, 3, -1.4], [11, -8, -2.2]]) tryy(() => put(L, PROPS.tent_spanish({ kind: 'ridge' }), u.x + x, u.z + z, ry, 200));
  tryy(() => put(L, PROPS.campfire({ pot: true }), u.x + 1, u.z + 2, 0, 200)); WD.spots.punaFire = { x: u.x + 1, y: 200, z: u.z + 2 }; tryy(() => put(L, PROPS.hitching_post(), u.x - 9, u.z - 9, 1, 200)); tryy(() => put(L, PROPS.cross({ h: 2.4 }), u.x + 15, u.z - 2, -1.2, 200));
  for (const [x, z, k] of [[4, -3, 'crate'], [5, -2, 'sack'], [-3, 5, 'barrel'], [2, 6, 'bench']]) tryy(() => put(L, PROPS[k](), u.x + x, u.z + z, x, 200));
  // ---- the keeper of dust: coca, wool, a little red shell, a very small fire
  const h = P.huaca; WD.spots.dust = { x: h.x + 2.5, z: h.z + 2 }; tryy(() => put(L, PROPS.campfire({ size: .5 }), h.x + 3.6, h.z + 3.4, 0)); for (let i = 0; i < 3; i++) tryy(() => put(L, PROPS.pot_aribalo(), h.x + 1 + i * .7, h.z - 1 + i * .3, i)); tryy(() => put(L, PROPS.basket(), h.x + 4, h.z + .6, 1));
  // ---- the fort: their banner on the gate-post is a Spanish shirt
  const A = WD.fort, sp = A.W(4.6, -63, 29); WD.spots.shirt = sp; tryy(() => { const post = RP.post({ h: 5.2 }); put(L, post, sp.x, sp.z, 0, sp.y); const f = shirt(); f.position.set(sp.x + .08, sp.y + 5.0, sp.z); L.group.add(f); WD.shirt = f; });
}
/** a fine linen shirt, tied to a pole by one shoulder and filled by the wind: body, two sleeves, an open neck */
function shirt() {
  const W = 1.9, H = 1.35, tx = tex.canvas(256, 192, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#efe7d6'; x.beginPath(); for (const [i, [u, v]] of [[.30, .05], [.42, .03], [.47, .10], [.5, .30], [.53, .10], [.58, .03], [.70, .05], [.98, .44], [.90, .56], [.69, .36], [.70, .70], [.73, .97], [.5, .99], [.27, .97], [.30, .70], [.31, .36], [.10, .56], [.02, .44]].entries()) i ? x.lineTo(u * w, v * h) : x.moveTo(u * w, v * h); x.fill(); x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 60; i++) { x.strokeStyle = i % 3 ? 'rgba(120,96,70,.10)' : 'rgba(255,255,255,.3)'; x.lineWidth = 1 + i % 4; const a = (i * 37 % 100) / 100 * w; x.beginPath(); x.moveTo(a, 0); x.quadraticCurveTo(a + 14 - i % 29, h * .5, a + 6, h); x.stroke(); } x.fillStyle = 'rgba(112,82,52,.22)'; x.fillRect(0, h * .9, w, h * .1); });
  const g = new THREE.PlaneGeometry(W, H, 26, 14); g.translate(W * .18, -H / 2, 0); const m = mat({ map: tx, double: true, rough: .95, surf: 'cloth' }); m.alphaTest = .5; const o = new THREE.Mesh(g, m); o.castShadow = true; o.name = 'cloth:shirt'; const P = g.attributes.position, B = P.array.slice();
  o.userData.wind = t => { for (let i = 0; i < P.count; i++) { const x = B[i * 3], y = B[i * 3 + 1], k = Math.max(0, Math.min(1, (x + .55) / 1.7)), a = k * k; P.setXYZ(i, x - a * .18, y + a * .34 + Math.sin(t * 5 + x * 3) * .05 * k, Math.sin(t * 6.2 - x * 4.4 + y * 2) * .24 * k + Math.sin(t * 2.3 + y * 3) * .12 * k); } P.needsUpdate = true; g.computeVertexNormals(); }; o.userData.wind(0); return o;
}
/** the halted column: soldiers, porters, a few horsemen. Crowd figures, kept beyond arm's reach */
export function column(L, at, yaw, n = 12, far = false) {
  const R = rng(9), pos = k => Array.from({ length: k }, (_, i) => { const b = 3 + i * 1.5 + R(), s = (i % 3 - 1) * 1.2 + (R() - .5) * .5; return { x: at.x - Math.sin(yaw) * b + Math.cos(yaw) * s, z: at.z - Math.cos(yaw) * b - Math.sin(yaw) * s, yaw: yaw + (R() - .5) * .6 }; });
  tryy(() => G.crowd.add({ kind: 'spaniard', positions: pos(n), anim: 'idle' })); const q = pos(n + 10).slice(n);
  tryy(() => G.crowd.add({ kind: 'bearer', positions: q, anim: far ? 'sit' : 'idle' })); tryy(() => G.crowd.add({ kind: 'horseman', positions: pos(n + 14).slice(n + 10), anim: 'idle' }));
}
export function coast(L, WD) {
  const P = WD.P; herd('pelican', 5, { x: 250, z: 470, r: 40, h: 14 }); herd('seagull', 9, { x: 180, z: 462, r: 30, h: 9 }); herd('crab', 6, { x: 226, z: 452, r: 9 });
  man(L, 'fisher', 'tallan', 121, 417.5, 2.2, { clip: 'talk1', every: 7 }); man(L, 'fisherw', 'commoner_f', 122.6, 418.6, -1.2); man(L, 'fchild', 'child', 124, 416.6, -2);
  man(L, 'farmer1', 'commoner_m', 138, 352, 1, { clip: 'sweep', every: 3 }); man(L, 'farmer2', 'commoner_f', 171, 330, -2, { clip: 'sweep', every: 4 }); man(L, 'spinner', 'commoner_f', 156.5, 318, 2.6, { name: 'Herder' }); herd('llama', 5, { x: 176, z: 316, r: 7 });
}
/** Serran on an ordinary morning: the barber, the farrier, Morillo who tumbles, a man darning, a man fetching water */
export function camp(L, WD, c) {
  const s = WD.stations; man(L, 'barber', 'rodelero', s.barber.x, s.barber.z, 2.3, { name: 'The Barber', bare: true, clip: 'talk1', every: 3 }); man(L, 'shaved', 'piquero', s.barber.x + .75, s.barber.z - .7, 2.3, { sit: true });
  man(L, 'farrier', 'ballestero', s.farrier.x, s.farrier.z, .4, { name: 'The Farrier', bare: true, clip: 'mace_over', every: 4 }); horse(L, 'camphorse', s.farrier.x + .5, s.farrier.z + 1.7, 2, 'chestnut'); horse(L, 'camphorse2', c.x + 17.5, c.z + 9.5, 2.6, 'grey'); horse(L, 'camphorse3', c.x + 16, c.z + 12, 2.2, 'black');
  man(L, 'morillo', 'sailor', s.tumbler.x, s.tumbler.z, -2.6, { bare: true, name: 'Morillo' }); man(L, 'watch1', 'arcabucero', s.tumbler.x - 2.4, s.tumbler.z + 1.6, 2, { clip: 'laugh', every: 6 }); man(L, 'watch2', 'sailor_2', s.tumbler.x + 2.2, s.tumbler.z + 2.2, -2.4, { clip: 'cheer', every: 8 });
  man(L, 'bearded', 'piquero', c.x - 6.5, c.z - 6, 1.2, { clip: 'talk2', every: 6 }); man(L, 'mender', 'ballestero', c.x - 15.5, c.z + 11.5, 1.8, { sit: true, clip: 'write', every: 2.5 });
  const w = man(L, 'water', 'jinete', c.x - 18, c.z + 14, 0, { bare: true }); let k = 0; const pts = [[c.x - 18, c.z + 14], [c.x - 12, c.z + 9.5]]; const go = () => { if (w.removed) return; k ^= 1; w.moveTo(pts[k][0], pts[k][1], { speed: 1.3 }).then(() => L.wait(4)).then(go, () => { }); }; go();
  man(L, 'cook', 'friar', c.x + 2.3, c.z - 2.2, -2.4, { clip: 'talk_calm', every: 6 }); tryy(() => G.crowd.add({ kind: 'spaniard', positions: [[8, 8], [9.5, 9], [-9, -14], [15, -2], [16, -3.4], [4, 15], [-17, -2], [0, -14]].map(([x, z], i) => ({ x: c.x + x, z: c.z + z, yaw: i * 1.7 })), anim: 'idle' }));
  herd('dog', 1, { x: c.x + 3, z: c.z + 4, r: 6 });
}
let tum = 0;
export function tumble(L) { const m = L.actor('morillo'); if (!m) return; const seq = ['dodge_f', 'knockdown', 'getup', 'cheer']; (async () => { for (const k of seq) { tryy(() => m.play(k)); await L.wait(k === 'knockdown' ? 1.3 : .9); } })().catch(() => { }); G.audio.sfx('crowd_roar', { vol: .15 }); tum++; }
export function tambo(L, WD) {
  const P = WD.P, rd = WD.roads.paved, k = WD.spots.keeper, q = rd.at(97, {}); man(L, 'chasqui', 'chasqui', q.x + q.nx * 2.2, q.z + q.nz * 2.2, q.yaw + PI / 2, { clip: 'talk_calm', every: 9 });
  man(L, 'keeper', 'commoner_m', k.x, k.z, -2.2, { name: 'Khipu keeper', sit: true, clip: 'write', every: 4 }); man(L, 'store1', 'inca_sweeper', k.x + 9, k.z - 2, 1, { clip: 'sweep', every: 2.5 }); man(L, 'store2', 'commoner_f', k.x + 3.6, k.z + 7.4, 2.8, { clip: 'talk_calm', every: 7 });
  const w = P.weavers, dx = Math.sin(2.2), dz = Math.cos(2.2); man(L, 'mamacona', 'mamacona', w.x + dx * 3.6, w.z + dz * 3.6, 2.2, { name: 'Mamacona' }); man(L, 'doorguard', 'inca_guard', w.x + dx * 4.2 + dz * 2.2, w.z + dz * 4.2 - dx * 2.2, 2.2); man(L, 'aclla1', 'aclla', w.x + dx * 4.6 - dz * 2.6, w.z + dz * 4.6 + dx * 2.6, 2.6, { sit: true, clip: 'write', every: 3 });
  man(L, 'farm1', 'commoner_m', 206, 222, 1.2, { clip: 'sweep', every: 3 }); man(L, 'farm2', 'commoner_f', 213, 212, -1.8, { clip: 'sweep', every: 3.6 }); man(L, 'farm3', 'child', 214.5, 213.5, 2);
  herd('llama', 9, { x: WD.spots.llamas.x, z: WD.spots.llamas.z, r: 9 }); herd('alpaca', 5, { x: 228, z: 196, r: 8 }); herd('condor', 2, { x: 230, z: 150, r: 60, h: 46 }); herd('guinea_pig', 6, { x: k.x + 6, z: k.z + 3, r: 3 });
  tryy(() => G.crowd.add({ kind: 'bearer', positions: Array.from({ length: 9 }, (_, i) => ({ x: P.tambo.x + 30 + (i % 3) * 9, z: P.tambo.z - 20 + i * 5, yaw: i })), anim: 'carry' }));
}
export function heights(L, WD) { herd('condor', 3, { x: 320, z: 90, r: 70, h: 30 }); herd('viscacha', 4, { x: 262, z: 150, r: 8 }); herd('hawk', 1, { x: 270, z: 150, r: 30, h: 20 }); }
export function fort(L, WD) { { let t = 0; L.tick(dt => { WD.shirt?.userData.wind?.(t += dt); }); } const A = WD.fort; for (const f of A.flames) f.on = .55; A.group.traverse(o => { const g = o.geometry?.attributes.iA; if (o.name !== 'flame' || !g || o.userData.low) return; o.userData.low = true; for (let i = 0; i < g.count; i++) { g.setW(i, g.getW(i) * .46); g.setY(i, g.getY(i) - .1); } g.needsUpdate = true;
    const m = o.material; m.fragmentShader = m.fragmentShader.replace('smoothstep(.02,.1,d)', 'smoothstep(0.,.5,d)*.8').replace('smoothstep(.22,.3,d)', 'smoothstep(.12,.7,d)').replace('smoothstep(.42,.5,d)', 'smoothstep(.35,.95,d)'); m.needsUpdate = true; });
   herd('condor', 1, { x: 360, z: -60, r: 90, h: 50 }); }
export function coldCamp(L, WD, c) {
  man(L, 'jinete', 'jinete', c.x + 2.4, c.z + 3.6, -2.4, { sit: true, clip: 'talk1', every: 8 }); man(L, 'piquero', 'piquero', c.x - .6, c.z + 3.8, 2.4, { sit: true }); man(L, 'sleeper', 'rodelero', c.x + 3, c.z + .4, -1.2, { sit: true, clip: 'drink', every: 9 });
  horse(L, 'coldhorse1', c.x - 10.5, c.z - 10.5, .6, 'grey'); horse(L, 'coldhorse2', c.x - 12, c.z - 7, 1.2, 'chestnut');
  tryy(() => G.crowd.add({ kind: 'spaniard', positions: [[8, 6], [9, 4.6], [-6, 9], [12, -3], [-12, 2], [6, -9], [7.5, -10]].map(([x, z], i) => ({ x: c.x + x, z: c.z + z, yaw: i * 2.1 })), anim: 'sit' })); tryy(() => G.crowd.add({ kind: 'bearer', positions: Array.from({ length: 14 }, (_, i) => ({ x: c.x + 16 + (i % 5) * 1.6, z: c.z + 8 + (i / 5 | 0) * 1.7, yaw: -2 })), anim: 'sit' }));
}
export function puna(L, WD) {
  const P = WD.P, cw = WD.roads.causeway, q = cw.at(128, {}), h = P.huaca, d = WD.spots.dust;
  herd('vicuna', 14, { x: P.herd.x, z: P.herd.z, r: 22 }); herd('vicuna', 8, { x: -60, z: 40, r: 18, seed: 5 }); herd('condor', 3, { x: -220, z: 0, r: 110, h: 60 }); herd('flamingo', 7, { x: -190, z: 40, r: 14 }); herd('ibis', 5, { x: -233, z: -40, r: 10 }); herd('viscacha', 5, { x: h.x + 10, z: h.z - 8, r: 7 }); herd('fox', 1, { x: -130, z: 60, r: 20 });
  man(L, 'herder', 'commoner_m', q.x + q.nx * .6, q.z + q.nz * .6, q.yaw + PI, { name: 'Herder' }); herd('llama', 8, { x: q.x + q.nx * 7, z: q.z + q.nz * 7, r: 7, pack: true });
  man(L, 'keeper_dust', 'priest_sun', d.x, d.z, Math.atan2(cw.at(96, {}).x - d.x, cw.at(96, {}).z - d.z), { name: 'Old man', sit: true });
}
export function pass(L, WD) { const rd = WD.roads.pass, q = rd.at(60, {}); man(L, 'relay1', 'chasqui', q.x + q.nx * 2.4, q.z + q.nz * 2.4, q.yaw - PI / 2, { clip: 'blow_pututu', every: 14 }); herd('condor', 2, { x: -300, z: -180, r: 80, h: 50 }); herd('vicuna', 6, { x: -250, z: -150, r: 14 }); }
/** beyond the last pass: white tents for half a league, pitched by nations: each block its own rows, its own square, lanes wide enough for a column between them. The fires lie in the lanes */
function camp1532() {
  const R = rng(1532), tents = [], fires = [], men = [], P = { x0: -470, x1: -96, z0: -566, z1: -352 }, town = (x, z) => Math.hypot(x + 208, z + 442) < 66, ok = (x, z) => { const y = gy(x, z); return y < 186 && !town(x, z) && Math.hypot(gy(x + 4, z) - y, gy(x, z + 4) - y) < 2.4 && Math.hypot(x + 351, z + 358) > 24; };
  for (let j = 0, z = P.z1; z > P.z0; z -= 26 + R() * 4, j++) for (let x = P.x0 + (j % 2) * 15; x < P.x1; x += 30 + R() * 7) {
    const cx = x + R() * 5, cz = z + (R() - .5) * 6, yaw = Math.sin(x * .013 + z * .02) * .5 + (R() - .5) * .18, c = Math.cos(yaw), s = Math.sin(yaw), nx = 6 + (R() * 1.8 | 0), nz = 5 + (R() * 1.5 | 0), hollow = R() > .5; if (R() < .05) continue;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const hole = hollow && a > 0 && a < nx - 1 && b > 0 && b < nz - 1; const u = (a - (nx - 1) / 2) * 4.3 + (R() - .5) * 1.1, v = (b - (nz - 1) / 2) * 4.4 + (R() - .5) * 1.1, X = cx + u * c + v * s, Z = cz - u * s + v * c; if (!ok(X, Z)) continue; if (hole) { if (R() < .5) men.push({ x: X, z: Z, yaw: R() * 6.3 }); continue; } tents.push({ x: X, z: Z, yaw: yaw + (b < nz / 2 ? 0 : PI) }); if (R() < .34) fires.push({ x: X + s * 2.7 + c * 1.4, z: Z + c * 2.7 - s * 1.4 }); }
    if (hollow) fires.push({ x: cx, z: cz }); }
  return { tents, fires: fires.filter(p => ok(p.x, p.z)), men };
}
export function valley(L, WD) {
  const C = WD.camp1532 ||= camp1532(), lim = G.quality ? 3000 : 1400; tryy(() => G.crowd.add({ kind: 'tent_row', positions: C.tents.length > lim ? C.tents.slice(0, lim) : C.tents, seed: 4 }));
  tryy(() => G.crowd.add({ kind: 'inca_army', positions: C.men.slice(0, G.quality ? 420 : 200), anim: 'idle', seed: 8 })); WD.fires = tryy(() => G.crowd.fires({ positions: C.fires, lit: false, size: 1.5, glow: true, seed: 3 })); herd('condor', 2, { x: -330, z: -300, r: 70, h: 40 });
}
/** headless driver: steer the real player with the stick toward a point. await G.sierra.go(t, x, z, {r, max, sprint}) */
export async function testDrive(t, x, z, o = {}) {
  const r = o.r ?? 2.5, max = o.max ?? 60; let T = 0, stuck = 0, last = 1e9;
  while (T < max) {
    const p = G.player?.pos; if (!p) break; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < r) break;
    if (G.mode === 'play') { const f = new THREE.Vector3(); G.camera.getWorldDirection(f); const cy = Math.atan2(f.x, f.z), a = Math.atan2(dx, dz) - cy; G.input.setAxis(-Math.sin(a) * (o.flip ? -1 : 1), Math.cos(a)); G.input.setVirtual('sprint', !!o.sprint); if (d > last - .02) { if (++stuck % 12 === 11) { G.input.setVirtual('jump', true); } } else stuck = 0; last = d; } else G.input.setAxis(0, 0);
    await t.run(.2); G.input.setVirtual('jump', false); T += .2;
  }
  G.input.setAxis(0, 0); G.input.setVirtual('sprint', false); const p = G.player?.pos; return p ? { x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), T: +T.toFixed(1), mode: G.mode, stage: G.RUN.stage } : null;
}
