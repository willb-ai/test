// cusco level, part B: the living city (free), then Coricancha and its scars. Owner: level cusco.
import { G } from '../core/ctx.js';
import { echo } from '../data/script/index.js';
import * as props from '../world/props.js';
import { axisY } from '../world/hero_cusco.js';
import { Actor } from '../core/actor.js';
import { createAnimal } from '../chars/animals.js';
import { S, gy, dist, P, begin, npc, sit, scene, barks, vista, yawTo, DUSK } from './cusco_kit.js';
const TY = -7, crowd = o => { try { return G.crowd.add(o); } catch (e) { console.warn('crowd', e.message); return null; } };
const spots = (list, yaw, y) => list.map(([x, z, a]) => ({ x, z, y: y ?? gy(x, z), yaw: a ?? (typeof yaw === 'function' ? yaw(x, z) : yaw) }));
const grid = (x0, z0, nx, nz, dx, dz, yaw, y, jig = .5) => { const o = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + i * dx + Math.sin(i * 12.9 + j * 78.2) * jig, z = z0 + j * dz + Math.cos(i * 33.1 + j * 7.7) * jig; o.push({ x, z, y: y ?? gy(x, z), yaw: (typeof yaw === 'function' ? yaw(x, z) : yaw) + Math.sin(i * 5 + j * 3) * .5 }); } return o; };

/** the people of an ordinary morning: market, sweepers, weavers, the company at its tents, the idle and the curious */
export function dayLife(L, { camp = true, market = true } = {}) {
  if (market) { crowd({ kind: 'commoner', count: 18, positions: spots([...Array(9)].flatMap((_, i) => { const x = -92 - (i % 5) * 7.5 + (i > 4 ? 3 : 0), z = i > 4 ? 18 : 10, s = i > 4 ? -1 : 1; return [[x - .8, z - s * 1.1, i > 4 ? Math.PI : 0], [x + .9, z - s * 1.3, i > 4 ? Math.PI : 0]]; }), 0, -.36), anim: 'sit' });
    crowd({ kind: 'commoner_f', count: 30, positions: grid(-126, 3, 10, 3, 4.1, 6.2, (x, z) => x * .7 + z, -.36, 1.3), anim: 'idle' }); crowd({ kind: 'commoner', count: 16, positions: grid(-150, -30, 4, 4, 9, 7, (x, z) => x + z * .3, -.36, 2.5), anim: 'idle' }); }
  crowd({ kind: 'inca_sweeper', count: 9, positions: spots([[-46, -30], [-30, 18], [-8, -38], [12, 36], [30, 12], [44, 20], [-50, 8], [24, -12], [52, -8]], (x, z) => x * .9 + z * .4, .03), anim: 'idle' });
  crowd({ kind: 'commoner', count: 44, positions: [...grid(-56, 46.6, 18, 2, 3.1, 1.2, Math.PI, .03, .6), ...grid(34, 46.6, 4, 2, 3.4, 1.2, Math.PI, .03, .6)], anim: 'idle' });
  crowd({ kind: 'inca_noble', count: 10, positions: spots([[-26, 6], [-24.6, 7.2], [-27, 8.4], [-10, -16], [-8.8, -17.2], [-11, -18.4], [58, 10], [59, 11.4], [57.4, -12], [58.6, -13.2]], (x, z) => Math.atan2(-18 - x, -6 - z), .03), anim: 'idle' });
  crowd({ kind: 'inca_guard', count: 6, positions: spots([[63, -5.2], [63, 5.2], [63, -8], [63, 8], [-30, -54], [-34, -54]], (x, z) => x > 0 ? -Math.PI / 2 : 0, .03), anim: 'guard' });
  // the square is never empty: loads crossing from the bridge to the street of the Sun and back, knots of talk, people sitting on the kerb in the first warmth
  const line = (n, pts, sp, w) => crowd({ kind: n % 2 ? 'commoner' : 'bearer', count: n, positions: Array.from({ length: n }, (_, i) => ({ x: pts[0][0] - 3 - (i % 2) * 1.4, z: pts[0][1] + Math.floor(i / 2) * 1.9 * Math.sign(pts[1][1] - pts[0][1] || 1), y: .03, yaw: 0 })), anim: 'walk' })?.flow?.(pts, sp, { width: w, onEnd: 'loop' });
  line(26, [[-56, 2], [-44, 12], [-6, 30], [17, 46], [20, 52.5]], 1.15, 2.2); line(19, [[56, -34], [32, -23], [18, -23], [-6, -21], [-26, -36], [-56, -46]], 1.05, 1.8);
  for (const [k, kind] of [[0, 'commoner'], [1, 'commoner_f']]) crowd({ kind, count: 30, positions: [[-34, 16], [-46, -14], [2, 18], [26, 24], [36, 2], [50, -22], [6, -24], [-14, 38], [44, 34], [22, 42]].flatMap(([x, z], i) => Array.from({ length: 3 }, (_, j) => { const a = (j * 2 + k) / 6 * 6.283 + i, r = 1.1 + (j + k) % 3 * .25; return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, y: .03, yaw: a + Math.PI }; })), anim: 'idle' });
  crowd({ kind: 'aclla', count: 5, positions: [64, 73, 86, 95, 104].map(z => ({ x: 77.5, z, y: axisY(z) + .04, yaw: -Math.PI / 2 })), anim: 'sit' });
  if (camp) crowd({ kind: 'spaniard', count: 16, positions: spots([...Array(16)].map((_, i) => { const a = i / 16 * 6.283, r = 2.2 + (i % 3) * .8; return [47 + Math.sin(a) * r, -38.5 + Math.cos(a) * r, a + Math.PI]; }), 0, .03), anim: 'sit' });
  for (const [x, z] of [[-138, 22], [-133, 26], [-141, 28], [-112, -22]]) try { const a = new Actor({ visual: createAnimal('llama'), x, z, y: -.36, yaw: x * .3, faction: 'neutral', hp: 40 }); a.nonCombat = true; } catch { }
}

// ------------------------------------------------------------------ 4. THE CITY. Free. Three things want him; the rest is there to be walked over to.
export const city = {
  id: 'city',
  async enter(L, { fresh }) {
    if (L.goal == null && Object.keys(L.state.cityDone || {}).length > 2) L.state.cityDone = {}; await begin(L, fresh, { sky: 'morning', x: -16, z: 8.5, yaw: .2, phase: 'day', music: 'cusco_glory', amb: 'plaza' }); dayLife(L);
    sit(npc(L, 'keeper', 'commoner_m', -120.4, 7.4, 1.1, { name: 'Khipu keeper', y: -.34 }));
    npc(L, 'felipillo', 'felipillo', -60.6, -103, .4, { y: .04 }); npc(L, 'almagro', 'almagro', -64.6, -108.5, .2, { y: .04 }); npc(L, 'martinillo', 'martinillo', -58.8, -92, 3.3, { y: .04 });
    crowd({ kind: 'spaniard', count: 10, positions: grid(-64.4, -113, 2, 5, 2.4, -1.8, 0, .04, .2), anim: 'idle' }); for (const [x, z] of [[-60.6, -109.6], [-60.8, -113.4]]) try { L.addDyn(props.llama_pack(), x, .04, z, .1); } catch { }
    npc(L, 'sold1', 'rodelero', 33, -29, 2.2, { y: .04 }); npc(L, 'sold2', 'ballestero', -2.5, -46, .6, { y: .04 }); npc(L, 'sold3', 'arcabucero', 16.6, 48.5, 3.4, { y: .04 }); sit(npc(L, 'candia', 'candia', 44.6, -37.2, 1.2, { y: .04 })); npc(L, 'juan', 'juan', 49.4, -41, -.6, { y: .04 });
    // At the foot of the Acllawasi, just before the road narrows to one horse either side.
    const sancho = npc(L, 'sancho', 'xerez', 24.6, 50.4, -.3, { y: .04, name: 'Pedro Sancho' });
    sancho.anim.lookAt?.({ x: 26, y: 10, z: 56 });
    L.state.sc.find(sancho, 'Pedro Sancho', async () => {
      sancho.face(G.player); sancho.anim.lookAt?.(G.player);
      await scene(L, () => L.cam.twoShot(G.player, sancho, { dist: 3.4, side: 1, dur: 12 }), S.sancho_walls);
      L.unlock('two_romes');
    }, { r: 2.8 });
    npc(L, 'local1', 'commoner_m', -99.6, 13.6, 1, { y: -.34 }); npc(L, 'local2', 'commoner_f', -98.2, 14.4, -2, { y: -.34 }); npc(L, 'page', 'page', -13, 11.5, -2.5, { y: .04 });
  },
  async run(L) {
    const sc = L.state.sc, A = L.state.C.anchors, keeper = L.actor('keeper'), fel = L.actor('felipillo'), top = A.summit, foot = { x: -40, y: .1, z: 26.6 };
    const todo = [{ id: 'cord', label: 'the cord-keeper on Kusipata', t: keeper }, { id: 'gate', label: 'Felipillo at the north gate', t: fel }, { id: 'tower', label: 'the tower', t: foot }];
    const show = () => { const left = todo.filter(q => !q.done); if (!left.length) return L.objective('Go down the street of the Sun', { x: 20, y: TY, z: 186 }); const near = left.slice().sort((a, b) => dist(a.t.pos || a.t, P()) - dist(b.t.pos || b.t, P()))[0]; L.objective('Walk the city', near.t, left.map(q => q.label).join(' · ')); }, kept = L.state.cityDone ||= {}, done = id => { kept[id] = todo.find(q => q.id === id).done = true; show(); }; for (const q of todo) q.done = !!kept[q.id]; // a fall does not undo the morning
    show(); let tShow = 0; sc.tick(dt => { if ((tShow += dt) > 4 && G.mode === 'play' && !G.ui.busy) { tShow = 0; const left = todo.filter(q => !q.done); if (left.length > 1) { const near = left.slice().sort((a, b) => dist(a.t.pos || a.t, P()) - dist(b.t.pos || b.t, P()))[0]; if (L.goal !== near.t) { L.goal = near.t; G.ui.marker(near.t); } } } });
    barks(L, sc, [...S.barks.soldiers, S.barks.streets[1], S.barks.plaza[1]], ['sold1', 'sold2', 'sold3', 'juan'].map(i => L.actor(i)), { first: 9, every: [18, 30], r: 11 });
    barks(L, sc, S.barks.locals, ['local1', 'local2'].map(i => L.actor(i)), { first: 5, every: [14, 22], r: 10 });
    // the second set of books
    let heard = false; sc.tick(() => { if (!heard && G.mode === 'play' && dist(P(), keeper.pos) < 9) { heard = true; const e = echo(S, 'sierra_paper', G.progress.choices); if (e.length) L.say(...e).catch(() => { }); } });
    sc.find(keeper, 'Speak with the cord-keeper', async () => { await scene(L, () => L.cam.twoShot(G.player, keeper, { dist: 3.6, side: -1, dur: 14 }), S.khipu_jauja); L.unlock('jauja'); done('cord'); }, { r: 3 });
    // Felipillo, in new boots
    sc.find(fel, 'Felipillo', async () => { await scene(L, () => L.cam.twoShot(G.player, fel, { dist: 3.2, side: 1, dur: 12 }), S.felipillo_goes); fel.moveTo(-62.5, -150, { speed: 1.5 }).then(() => fel.remove()).catch(() => { }); L.actor('almagro')?.moveTo(-63.5, -152, { speed: 1.4 }).catch(() => { }); done('gate'); }, { r: 2.8 });
    // Sunturwasi: up the flying steps to the lantern
    let up = !!kept.tower; sc.tick(() => { if (up || G.mode !== 'play' || P().y < top.y - 2.7 || dist(P(), top) > 6.5) return; up = true; (async () => { await L.fade(true, .35); G.player.place(top.x, top.z, .9, top.y + .05); G.player.resetCamera?.(.9); await L.fade(false, .5); L.objective('', null); L.state.hush = true; const give = vista({ orbit: .12, pitch: .22, dist: 9, fov: 66, pace: 1.5 }); G.audio.music(null, { fade: 2 }); await L.wait(9); L.unlock('citua'); G.audio.music('cusco_glory', { fade: 5 }); give(); await L.fade(true, .6); G.player.place(foot.x, foot.z - 1.2, Math.PI, .05); G.player.resetCamera?.(Math.PI); await L.fade(false, .8); L.state.hush = false; done('tower'); })().catch(() => { }); });
    // things worth walking over to
    sc.find({ x: -36.4, y: .1, z: 53.6 }, 'Look at the cloth', async () => { const g = vista({ yaw: 0, pitch: -.32, dist: 4.5, fov: 46 }); await L.wait(5); L.unlock('tocapu'); g(); }, { r: 3 });
    sc.find({ x: -65.2, y: .1, z: 0 }, 'Watch the water', async () => { const g = vista({ yaw: Math.PI, pitch: .3, dist: 5, fov: 58 }); G.ui.bark(G.player, S.barks.streets[0]); await L.wait(5); g(); }, { r: 3.4 });
    sc.find({ x: 78.6, y: axisY(86), z: 86 }, 'Watch her hands', async () => { const g = vista({ yaw: -Math.PI / 2, pitch: .2, dist: 3.4, fov: 42 }); await L.wait(5); L.unlock('weaving'); g(); }, { r: 2.6 });
    sc.find({ x: 46, y: .1, z: -36 }, 'Sit with the men', async () => { G.player.anim.setStance?.('sit'); G.player.freeze?.(true); for (const [i, who] of [[0, 'candia'], [1, 'juan'], [2, 'candia']]) { G.ui.bark(L.actor(who), S.barks.soldiers[i]); await L.wait(5); } G.player.freeze?.(false); G.player.anim.setStance?.('relaxed'); G.progress.add?.({ fe: 5 }); }, { r: 2.4 });
    await L.until(() => todo.every(q => q.done)); await L.reach(20, 186, 5);
  },
};

// ------------------------------------------------------------------ 5. CORICANCHA. The walls fit without mortar; along them, at a man's height, rows of small square holes.
export const coricancha = {
  id: 'coricancha',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'noon', skyX: { time: 10.4, sunEl: 50, sunAz: 60 }, x: 20, z: 188, y: TY + .05, yaw: 0, phase: 'day', amb: 'court' }); dayLife(L, { market: false });
    npc(L, 'priest_sun', 'priest_sun', 9.6, 204.6, Math.PI, { y: TY + .05 }); npc(L, 'valverde', 'valverde', 21.6, 186, 0, { y: TY + .05 }).follow(G.player, { dist: 2.6, side: 1.5, speed: 4.2 });
    crowd({ kind: 'inca_noble', count: 12, positions: [...grid(-8, 194, 3, 2, 1.8, 1.8, .6, TY + .04, .3), ...grid(38, 194, 3, 2, 1.8, 1.8, -.6, TY + .04, .3)], anim: 'idle' });
  },
  async run(L) {
    const sc = L.state.sc, A = L.state.C.anchors, priest = L.actor('priest_sun'), val = L.actor('valverde'), door = A.sunRoom.door;
    L.objective('The wall of the Sun', { x: 8, y: TY, z: 205.6 });
    await sc.use({ x: 8, y: TY, z: 205.4 }, 'Put a finger in the hole', { r: 3 });
    G.player.place(8, 205.2, 0, TY + .05); G.player.play?.('point'); await scene(L, () => L.cam.twoShot(G.player, priest, { dist: 3.2, side: -1, up: .2, dur: 12 }), async () => { await L.wait(1.6); }, S.nail_holes); L.unlock('coricancha');
    // in through the double-jambed gate; the old man goes ahead
    L.objective('Go in', { x: 33, y: TY, z: 250 }); priest.moveTo(19.6, 210, { speed: 1.5 }).catch(() => { });
    await L.until(() => P().z > 214 && P().x > 0); priest.place(door.x - 1.5, door.z + 1.7, -Math.PI / 2, TY + .05); L.state.hush = true; const give = vista({ yaw: .35, pitch: -.1, dist: 7, fov: 64, pace: 2 }); await L.wait(5); give(); L.state.hush = false;
    for (const [k, label] of [['moon', 'The house of the Moon'], ['stars', 'The house of the Stars'], ['thunder', 'The house of the Thunder']]) { const a = A[k]; a && sc.find(a, 'Look in', async () => { G.ui.toast(label); const g = vista({ pitch: -.12, dist: 3, fov: 58 }); await L.wait(4); g(); }, { r: 3.4 }); }
    L.objective('The room of the Sun', door); await L.until(() => dist(P(), door) < 3.4);
    // a slot, a dark room, a covered shape on a bench. He is stopped at the sill by an old man's flat hand.
    G.player.place(door.x - 1.9, door.z - .2, Math.PI / 2, TY + .05); val.stop(); val.place(door.x - 3.4, door.z - 1.9, Math.PI / 2, TY + .05); priest.place(door.x - .5, door.z + .5, -Math.PI / 2, TY + .05); priest.play?.('refuse');
    await scene(L, () => L.cam.shot({ from: [door.x - 5.6, TY + 2, door.z + 1.6], to: [door.x - 4.4, TY + 1.9, door.z + 1.2], look: [A.sunRoom.sun.x, A.sunRoom.sun.y, A.sunRoom.sun.z + 8], fov: 40, dur: 16 }), async () => { await L.wait(2.2); }, S.sun_room);
    val.follow(G.player, { dist: 3, side: 1.5, speed: 4.2 }); L.objective('Leave him to sleep', { x: 33, y: TY, z: 250 }); try { G.sky.tween(DUSK, 9)?.catch?.(() => { }); } catch { }
    await L.reach(33, 250, 7); await L.wait(1);
  },
};
