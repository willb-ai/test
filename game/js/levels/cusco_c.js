// cusco level, part C: night. roofs (follow the lantern) -> priests (follow the bundle to the temple wall) -> garden. No fighting: eyes, thatch, moonlight. Owner: level cusco.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { reply } from '../data/script/index.js';
import * as props from '../world/props.js';
import { axisY } from '../world/hero_cusco.js';
import { S, V3, gy, dist, P, begin, npc, sit, scene, barks, vista, watch, patrol, lantern, glow } from './cusco_kit.js';
const TY = -7, street = z => axisY(z) + .05, torch = a => { try { G.fx.fire(a.root, { size: .3, light: 1.3, dy: 1.95, smoke: 0 }); } catch { } return a; };
const nearLane = (x, z) => x > 14.4 && x < 25.6;

// ------------------------------------------------------------------ 6. ROOFS. His own men with a lantern and a crowbar; two Cañari talking about home. Stay above, stay unseen.
export const roofs = {
  id: 'roofs',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'night', x: 14.7, z: 51.4, y: .05, yaw: 0, phase: 'night', amb: 'night_camp' });
    try { G.fx.fire(new V3(47, .3, -38.5), { size: 1, light: 2 }); } catch { }
    npc(L, 'loot1', 'rodelero', 20.7, 58, 0, { y: street(58) }); npc(L, 'loot2', 'ballestero', 19.4, 56.6, 0, { y: street(56.6) });
    torch(npc(L, 'can1', 'canari_warrior', 9.6, 111.2, 1.2, { y: 11.05 })); npc(L, 'can2', 'canari_warrior', 11.8, 112.4, -1.9, { y: 11.05 });
    const st = L.state.store; sit(npc(L, 'candia', 'candia', st.seat.x, st.seat.z, 0, { y: st.seat.y })); glow(L, st.x, st.y + 2.2, st.z + 1, { i: 5, d: 9, color: '#ffb35a' });
  },
  async run(L) {
    const sc = L.state.sc, C = L.state.C, st = L.state.store, l1 = L.actor('loot1'), l2 = L.actor('loot2'), c1 = L.actor('can1'), c2 = L.actor('can2'), candia = L.actor('candia'), lamp = lantern(L);
    let pausing = false, inside = false; sc.tick(() => { if (!inside && l1 && !l1.removed) lamp.position.set(l1.pos.x + .3, l1.pos.y + .9, l1.pos.z + .2); });
    const start = C.routes.sun.start; L.objective('Follow the lantern from above', { x: start.x, y: 1, z: start.z + .4 }, 'Climb the pegs. {crouch} to keep low.');
    const fail = who => L.fail(who === c1 || who === c2 ? 'The Cañari saw a man on the roofs, and called out.' : 'They saw you, and the lantern went out.', 'By morning the whole square would know where the Governor walks at night.');
    watch(L, sc, [{ a: l2, range: 14, up: true, look: () => pausing }, { a: c2, range: 9, cos: .5 }, { a: c1, range: 6, cos: .5 }], { onSeen: fail, edge: nearLane });
    let told = false; sc.tick(() => { if (!told && dist(P(), c1.pos) < 24 && P().y > 9) { told = true; G.ui.bark('', S.barks.roofs[1]); } }); let creak = 0; sc.tick(dt => { creak -= dt; if (creak < 0 && G.player.speed > 4.2 && P().y > 6 && G.mode === 'play') { creak = 14; G.ui.bark('', S.barks.roofs[0]); } });
    sc.find({ x: 10, y: 11, z: 62 }, 'Look up', async () => { const g = vista({ pitch: -.85, dist: 3.2, fov: 70, pace: 1.2 }); await L.wait(6.5); L.unlock('sky'); g(); }, { r: 2.6 });
    // they wait for nobody, but they are slow: a door, a listen, a jar
    await Promise.race([L.until(() => P().y > 9), L.wait(45)]); L.objective('Follow the lantern from above', l1);
    const stop = async z => { l1.moveTo(20.7, z, { speed: 1.15 }).catch(() => { }); await L.guard(l2.moveTo(19.4, z - 1.6, { speed: 1.15 })); l1.face({ x: 17, z }); G.audio.sfx('hit_metal', { pos: l1.pos, vol: .5 }); await L.wait(2); l2.face({ x: 19.4, z: z - 30 }); pausing = true; G.audio.sfx('stone_hit', { pos: l1.pos, vol: .6 }); G.ui.bark('', S.barks.roofs[2]); await L.wait(5.5); pausing = false; };
    await stop(77); await stop(99);
    l1.moveTo(21.9, 100.5, { speed: 1 }).catch(() => { }); await L.guard(l2.moveTo(21.8, 99.2, { speed: 1 })); await L.wait(1); inside = true; lamp.position.set(st.door.x - .9, st.door.y + .25, st.door.z + 1.5); l1.remove(); l2.remove(); G.audio.sfx('door', { vol: .6 });
    const down = { x: 30.5, y: 11.5, z: 109.6 }; L.objective('They have gone in. Get down into the court', down, 'Along the thatchers\u2019 boards'); const inCourt = () => P().y < 2.5 && P().x > 26 && P().x < 74 && P().z > 62 && P().z < 112; await Promise.race([sc.use(down, 'Climb down', { r: 3.2 }), L.until(inCourt)]); // he may as well have jumped
    if (!inCourt()) { await L.fade(true, .6); G.player.place(st.out.x, st.out.z, Math.PI / 2, st.out.y); G.player.resetCamera?.(Math.PI / 2); await L.fade(false, .8); } G.audio.sfx('stone_hit', { vol: .5 });
    L.objective('The store', st.inside); await L.until(() => dist(P(), st.inside) < 2.4 || dist(P(), candia.pos) < 3);
    // the truth of the beasts, last version
    await scene(L, () => L.cam.closeup(candia, { dist: 2.1, side: .6, up: -.45, dur: 16, push: .3, fov: 34 }), S.candia_birds); await L.wait(1.5);
  },
};

// ------------------------------------------------------------------ 7. PRIESTS. A bundle goes down the street of the Sun without a light. See where it is put.
export const priests = {
  id: 'priests',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'night', gild: .055, x: 28, z: 111, y: 11.45, yaw: 0, phase: 'night', amb: 'night_camp' });
    npc(L, 'pr1', 'priest_sun', 20, 122, 0, { y: street(122) }); npc(L, 'pr2', 'mamacona', 20.6, 120.4, 0, { y: street(120.4) }); const b = npc(L, 'pr3', 'inca_litter_bearer', 19.5, 118.8, 0, { y: street(118.8) }); try { const g = props.gold_idol(); g.scale.setScalar(.55); g.position.set(0, 1.05, .34); b.root.add(g); } catch { }
    torch(npc(L, 'can3', 'canari_warrior', 34, 124.5, 0, { y: 7.25 })); torch(npc(L, 'can4', 'canari_warrior', 12, 180, Math.PI, { y: 7.65 }));
  },
  async run(L) {
    const sc = L.state.sc, A = L.state.C.anchors, pr = [1, 2, 3].map(i => L.actor('pr' + i)), c3 = L.actor('can3'), c4 = L.actor('can4'); let pausing = false, gone = false;
    const fail = who => L.fail(pr.includes(who) ? 'They scattered into the dark, and the bundle with them.' : 'The Cañari saw a man on the roofs, and called out.', 'By morning the whole square would know where the Governor walks at night.');
    watch(L, sc, [{ a: pr[0], range: 13, up: true, look: () => pausing && !gone }, { a: c3, range: 7, cos: .5 }, { a: c4, range: 8, cos: .5 }], { onSeen: fail, edge: nearLane });
    patrol(L, c3, [[34.2, 121.5, a => a.face(Math.PI / 2)], [33.8, 126, a => a.face(.6)], [27.5, 126.2, a => a.face(-Math.PI / 2)], [34, 124.5, a => a.face(Math.PI / 2)]], { speed: 1, pause: 4.5 });
    L.objective('See where they take it', pr[0], 'Keep to the roofs');
    { let low = 0, done = false; sc.tick(dt => { if (done || G.mode !== 'play') return; low = P().y < axisY(P().z) + 2.5 && P().x > 2 && P().x < 42 && P().z < 212 ? low + dt : 0; if (low > 3.5) { done = true; fail(pr[0]); } }); } // no way back up from down there, and boots on stone carry
    sc.find({ x: 5, y: TY + 12.5, z: 209.2 }, 'Look up', async () => { const g = vista({ pitch: -.85, dist: 3.2, fov: 70, pace: 1.2 }); await L.wait(6.5); L.unlock('sky'); g(); }, { r: 2.6 });
    (async () => { await Promise.race([L.until(() => P().z > 118 && P().y < 9.6), L.wait(40)]);
      const go = async (z, hold) => { pr.forEach((a, i) => a.moveTo(20 + (i - 1) * .55, z - i * 1.5, { speed: 1.2 }).catch(() => { })); await L.until(() => pr[0].pos.z > z - .8); if (hold) { pausing = true; pr[0].face({ x: 20, z: z - 30 }); await L.wait(hold); pausing = false; } };
      await go(150, 6); await go(181, 5); await go(206, 0); gone = true; pr.forEach(a => a.remove()); G.audio.sfx('door', { vol: .4 }); })().catch(() => { });
    await L.until(() => P().z > 206 && P().y < 7 && P().y > 3); L.objective('Along the wall of the temple', { x: -22.9, y: TY + 12.5, z: 250 });
    await L.until(() => dist(P(), { x: -22.9, z: 250 }) < 3.5 && P().y > 3);
    // the garden from above, by the moon. Nobody speaks.
    L.state.hush = true; L.objective('', null); const give = vista({ yaw: -Math.PI / 2 + .25, pitch: .5, dist: 5, fov: 62, pace: 1.2 }); await L.wait(6.5); give();
    await sc.use({ x: -22.9, y: TY + 12.5, z: 252 }, 'Climb down into the garden', { r: 4 });
  },
};

// ------------------------------------------------------------------ 8. THE GARDEN. Maize of gold, planted so firmly that no wind uproots it. A real moth on a gold leaf.
export const garden = {
  id: 'garden',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'night', skyX: { ambI: 1.15, sunI: 1.1 }, gild: .055, x: -30.4, z: 232.6, y: TY - 1.45, yaw: -.55, amb: 'night_camp' }); L.state.hush = true;
    for (const [x, y, z] of [[-35.4, 1.5, 230.2], [-48.2, 3.4, 234], [-38.6, 3.4, 264.4], [-26.4, 1.5, 258.2], [-52.4, 5.3, 259]]) { try { G.fx.fire(new V3(x, TY - y + .1, z), { size: .22, light: 0, smoke: 0 }); } catch { } glow(L, x, TY - y + 1.1, z, { i: 9, d: 15, color: '#ffa64a' }); } // small fires, kept all night
    npc(L, 'gardener', 'commoner_m', -43.4, 258.4, 2.4, { y: TY - 3.35 }).play?.('sweep', { loop: true });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.07, .05), new THREE.MeshBasicMaterial({ color: '#d8d2c0', side: THREE.DoubleSide })); m.position.set(-42.2, TY - 2.2, 256.2); L.dyn.add(m); let t = 0;
    L.state.sc.tick(dt => { t += dt; m.rotation.set(Math.sin(t * 38) * .9, t * .4, .3); m.position.y = TY - 2.2 + Math.sin(t * 1.7) * .05; m.position.x = -42.2 + Math.sin(t * .6) * .12; });
  },
  async run(L) {
    const sc = L.state.sc, man = L.actor('gardener'), cob = { x: -42.3, y: TY - 3.4, z: 256.3 };
    const give = vista({ yaw: -.75, pitch: .12, dist: 5.5, fov: 56, pace: 1.6 }); L.objective('The garden', man); await L.until(() => dist(P(), man.pos) < 4.2); give();
    man.face(P()); await L.say(...S.garden);
    L.objective('', null); await sc.use(cob, 'The cob', { r: 3 });
    const pick = await L.choice(S.choices.cusco_maize); if (pick === 'take') { G.player.play?.('throw'); G.audio.sfx('gold_drop'); G.progress.add?.({ oro: 40 }); } await L.say(...reply(S, 'cusco_maize', pick)); man.play?.('sweep', { loop: true }); await L.wait(4);
  },
};
