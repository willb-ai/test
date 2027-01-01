// cusco level, part D: the dead and the living. mummies (noon, the whole square sits down) -> huayna (the errand to a dead man) -> founding (a post, a flag, a fringe) -> casana (one bed). Owner: level cusco.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { reply, echo } from '../data/script/index.js';
import * as props from '../world/props.js';
import { mat } from '../render/materials.js';
import { Actor } from '../core/actor.js';
import { weldStatic } from './cusco_opt.js';
import { S, V3, gy, dist, P, begin, npc, sit, kneel, scene, barks, vista, stillFor, glow, NIGHT } from './cusco_kit.js';
const KEEP = 'Keeper of Huayna Capac', inside = { indoor: 1, dust: 0, shafts: 0 }, hands = (L, k, name, spread, from) => { for (const h of L.state.C.people?.[k] || []) try { h.setAnim?.(name, { spread, from }); } catch { } };
const fire = (x, y, z, size, light) => { try { return G.fx.fire(new V3(x, y, z), { size, light, smoke: 1 }); } catch { return null; } };
/** what the dead are given: cloths, jars, plates of maize and a small fire before each, burning the food for them */
function table(L) { const grp = new THREE.Group(), seats = L.state.C.mummySeats || [], put = (o, x, y, z, ry = 0) => { if (o) { o.position.set(x, y, z); o.rotation.y = ry; grp.add(o); } }; L.dyn.add(grp); seats.forEach((s, i) => { const k = s.yaw ? -1 : 1, z = s.z + k * 2.5; try { if (i % 4 === 0) put(props.rug({ w: 2.2, d: 1.5 }), s.x, .03, z); put(props.pot_aribalo({ h: .55 + (i % 3) * .14, c: ['#8a2a1c', '#d8b070', '#5a1a24'][i % 3] }), s.x + .9 - (i % 2) * 1.8, .05, z - k * .3, i); if (i % 3 === 0) put(props.basket({ fill: 'maize' }), s.x - .2, .05, z + k * .2, i); } catch { } }); for (const [x, z] of [[13, -2.4], [13, -9.6], [-2, -6], [28, -6], [43, -6]]) { try { put(props.brazier({ h: .42, lit: false }), x, .03, z); } catch { } fire(x, .42, z, .5, x === 13 || x === 28 ? 1 : false); } weldStatic(grp); }

// ------------------------------------------------------------------ 9. MUMMIES. Pale sand, two lines of seated lords under parasols. It takes him a while to notice that none of them breathes.
export const mummies = {
  id: 'mummies',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'noon', x: -42, z: 25, yaw: 2.1, y: .05, phase: 'noon', pop: { n: .8 }, mummies: true, grade: { drown: .06, adapt: .4, sat: 1.1 }, smoke: .5, amb: null }); L.state.hush = true; table(L);
    npc(L, 'keeper', 'priest_sun', 6.2, -14.6, 0, { name: KEEP, y: .04 }); npc(L, 'crier', 'inca_noble', 48.5, -6, -Math.PI / 2, { y: .04 }); npc(L, 'page', 'page', 57, -3.5, -Math.PI / 2, { y: .04 });
  },
  async run(L) {
    const keeper = L.actor('keeper'), page = L.actor('page'), crier = L.actor('crier'); L.objective('Cross the square', { x: -4, y: .1, z: -5.4 });
    await L.until(() => P().x > -9 && Math.abs(P().z + 6) < 7); const give = vista({ yaw: Math.PI / 2, pitch: -.015, dist: 6.5, fov: 60, height: .55, pace: 1.35 }); L.objective('', null); G.audio.sfx('fire', { vol: .5 });
    await Promise.race([L.until(() => P().x > 3), L.wait(7)]);
    // food burns; a man cries out; the whole square sits, and does not cough
    crier.play?.('beckon'); G.audio.sfx('shout_m', { pos: crier.pos, vol: .9 }); await L.wait(1.1); for (const k of ['square', 'nobles', 'steps', 'singers']) hands(L, k, 'sit', 1.6, crier.pos); G.audio.sfx('step_sand', { vol: .8 }); await L.wait(2.4);
    L.objective('Be still'); await Promise.race([stillFor(L, 5), L.wait(40)]); L.objective('', null); L.unlock('mummies');
    keeper.moveTo(P().x + 2.1, P().z + .6, { speed: 1.3 }).catch(() => { }); await Promise.race([L.until(() => dist(keeper.pos, P()) < 2.8), L.wait(14)]); keeper.stop(); keeper.face(P()); G.player.face?.(keeper.pos); give();
    await scene(L, () => L.cam.twoShot(G.player, keeper, { dist: 3.4, side: 1, dur: 9 }), S.mummies_hush);
    // the page comes back along the wall of knees, and cannot report
    page.moveTo(P().x + 3.2, P().z - 1.8, { speed: 2.4 }).catch(() => { }); L.objective('The page', page); await Promise.race([L.until(() => dist(page.pos, P()) < 3.4), L.wait(30)]); page.stop(); if (dist(page.pos, P()) > 5) page.place(P().x + 2, P().z - 1, -Math.PI / 2, .05); page.face(P()); G.player.face?.(page.pos);
    await scene(L, () => L.cam.closeup(page, { dist: 2, side: -.5, dur: 15, push: .35, fov: 34 }), S.dead_errand); page.follow(G.player, { dist: 2.6, side: 1.6, speed: 4 });
    L.objective('The house of Huayna Capac', { x: 64, y: 1, z: 0 }, 'Go and ask him'); await L.until(() => P().x > 61.5 && Math.abs(P().z) < 4);
  },
};

// ------------------------------------------------------------------ 10. HUAYNA. Twelve down the sides; at the end, higher, the father of everyone in this story.
/** the place kept empty beside him: a low stool, a folded mantle */
function emptyPlace(L) { const g = new THREE.Group(), box = (w, h, d, y, m, x = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y + h / 2, z); q.castShadow = q.receiveShadow = true; g.add(q); }; box(2.6, .34, 2.4, 0, mat({ color: '#3a3634', surf: 'stone', rough: .6 })); box(1, .3, .8, .34, mat({ color: '#e0a830', metal: 'gold' })); const c = mat({ color: '#a01634', surf: 'cloth', rough: .9 }), e = mat({ color: '#e8d9b4', surf: 'cloth', rough: .9 }); box(.72, .06, .5, .64, c); box(.7, .06, .48, .70, e); box(.68, .07, .46, .76, c); L.addDyn(g, 104.6, .02, 8.3, -2.2); return { x: 104.6, y: 1, z: 8.3 }; }
/** noon at the open door, too bright to look into */
function daylight(L) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdca0').multiplyScalar(2.2), fog: false })); m.position.set(66.9, 5, 0); m.rotation.y = Math.PI / 2; L.dyn.add(m); glow(L, 69.5, 3.6, 0, { i: 15, d: 13, color: '#ffe0b0' }); }
export const huayna = {
  id: 'huayna',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'noon', skyX: inside, shut: 'hall of the dead', x: 73, z: 0, y: .05, yaw: Math.PI / 2, phase: 'day', amb: 'court' }); L.state.hush = true; L.state.empty = emptyPlace(L);
    npc(L, 'keeper', 'priest_sun', 105.9, 2.5, -Math.PI / 2, { name: KEEP, y: .05 }); const k = L.actor('keeper'); k.human?.equip?.('R', 'kero'); k.human?.equip?.('L', 'kero');
    npc(L, 'page', 'page', 71, -2.2, Math.PI / 2, { y: .05 }); npc(L, 'lady', 'mamacona', 106.2, -2.9, -Math.PI / 2, { y: .05 }); glow(L, 103, 5.5, 0, { i: 26, d: 24, color: '#ffc070' }); for (const x of [78, 92]) glow(L, x, 4.6, 0, { i: 15, d: 20, color: '#ffae60' }); daylight(L);
  },
  async run(L) {
    const sc = L.state.sc, keeper = L.actor('keeper'), king = L.state.C.anchors.kings?.huayna || { x: 111, y: 1, z: 0 }, foot = { x: 103.6, y: .1, z: 0 }; L.objective('Walk up to him', foot);
    await L.until(() => P().x > 76); const give = vista({ yaw: Math.PI / 2, pitch: -.1, dist: 7, fov: 58, height: .45, pace: 1.5 }); await L.until(() => P().x > 96); give(); await L.reach(foot.x, foot.z, 2.2);
    G.player.place(foot.x, 0, Math.PI / 2, .05); keeper.place(105.7, 2.3, -2.3, .05); L.objective('', null);
    const face = { from: [103.9, 2.5, -1.9], to: [104.9, 2.75, -1.3], look: [king.x, king.y + 1.35, king.z], fov: 32, dur: 26 }, wide = { from: [99.4, 1.35, -3.6], to: [100.4, 1.5, -3], look: [106.5, 2.1, .6], fov: 44, dur: 20 };
    await scene(L, () => L.cam.shot(wide), async () => { await L.wait(2.4); }, S.huayna_capac.slice(0, 1), () => { L.cam.shot(face); }, S.huayna_capac.slice(1));
    const pick = await L.choice(S.choices.cusco_dead), R = reply(S, 'cusco_dead', pick); G.player.human?.equip?.('L', 'kero'); keeper.human?.equip?.('R', null);
    await scene(L, () => L.cam.shot({ from: [101, 1.7, 2.6], to: [101.4, 1.7, 2.1], look: () => [105, 1.5, .8], fov: 40, dur: 14 }), R.slice(0, 1), pick === 'pious' ? () => { const e = L.state.empty; L.cam.shot({ from: [100.2, 1.7, 3.6], to: [101, 1.6, 4.4], look: [e.x, .9, e.z], fov: 34, dur: 9 }); } : null ?? (() => { }), R.slice(1), async () => { await L.wait(pick === 'pious' ? 2.2 : .6); L.cam.shot({ from: [101, 1.7, 2.6], to: [101.3, 1.75, 2.2], look: [105, 1.4, .8], fov: 40, dur: 8 }); G.player.play?.('drink'); await L.wait(1.6); keeper.play?.('bow_low'); G.audio.sfx('splash', { pos: king, vol: .35 }); await L.wait(1.6); });
    G.player.human?.equip?.('L', null); keeper.human?.equip?.('L', null);
    // he tells it himself, as one tells an old joke. You may go; he goes on telling it to the bundle
    L.objective('You have your answer', { x: 69, y: 1, z: 0 }, 'Stay, or go'); let sat = false, told = false; const seat = { x: 104.4, y: .1, z: -1.2 };
    sc.find(seat, 'Sit with him', async () => { sat = true; sit(G.player); G.player.freeze?.(true); await scene(L, () => L.cam.shot({ from: [100.2, 1.1, -3.9], to: [100.9, 1.25, -3.4], look: [107.5, 1.9, .5], fov: 40, dur: 26 }), S.huayna_story); G.player.freeze?.(false); G.player.anim.setStance?.('relaxed'); told = true;
      sc.find(keeper, 'Ask what he died of', async () => { await scene(L, () => L.cam.closeup(keeper, { dist: 2, side: .5, dur: 14, push: .3, fov: 32 }), S.huayna_box); }, { r: 3.6 }); }, { r: 3 });
    let i = 0, t = 1; const left = S.huayna_story.filter(l => l[0] === KEEP); sc.tick(dt => { if (sat || P().x > 99 || i >= left.length || G.ui.busy) return; if ((t -= dt) < 0) { t = 6.5; keeper.face(king); G.ui.bark(keeper, left[i++][1], 6); } });
    await L.until(() => P().x < 72 && (!sat || told) && G.mode === 'play');
  },
};

// ------------------------------------------------------------------ 11. FOUNDING. Full sun. A post, a flag, a fringe; the dead are carried out to see it. A few of the lords are laughing, politely.
export const founding = {
  id: 'founding',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'morning', skyX: { time: 10.6, sunEl: 52, sunAz: 52, dust: .16 }, x: 2, z: 20, y: .05, yaw: .55, phase: 'coronation', mummies: true, post: true, smoke: .8, amb: 'plaza', music: null }); table(L);
    const m = npc(L, 'manco', 'manco', -18, -7.4, .45, { y: 3.5 }); void m; for (const [i, [x, z, a]] of [[13.4, 31.6, -2.2], [14.8, 30.2, -2.0], [15.9, 28.6, -1.8], [12.4, 33.4, -2.5]].entries()) npc(L, 'lord' + i, 'inca_noble', x, z, a, { y: .04 });
    npc(L, 'notary', 'xerez', 4.4, 32.7, 2.5, { y: .04, name: 'Notary' }); npc(L, 'martinillo', 'martinillo', 11.8, 30.6, -2.3, { y: .04 }); npc(L, 'valverde', 'valverde', 2.2, 29.2, 1.2, { y: .04 }); npc(L, 'soto', 'soto', .4, 26.4, .9, { y: .04 }); npc(L, 'juan', 'juan', -.6, 28.2, 1, { y: .04 }); npc(L, 'candia', 'candia', 2.6, 24.6, .5, { y: .04 });
    try { G.crowd.add({ kind: 'spaniard', count: 34, positions: Array.from({ length: 34 }, (_, i) => ({ x: -8 + (i % 17) * 1.25, z: 36.4 + Math.floor(i / 17) * 1.4, y: .03, yaw: Math.PI })), anim: 'idle' }); } catch { }
    const flag = props.banner({ kind: 'castile', h: 7.5 }); L.addDyn(flag, 10.6, -6.4, 31.8, -.6); L.state.flag = flag;
  },
  async run(L) {
    const sc = L.state.sc, manco = L.actor('manco'), post = { x: 8, y: .8, z: 30 }; L.objective('The post', post); await L.reach(post.x, post.z, 4.6);
    await sc.use(post, 'Cut the post', { r: 4.4 }); G.player.face?.(post); G.player.human?.equip?.('R', 'dagger'); G.player.play?.('thrust'); await L.wait(.5); G.audio.sfx('hit_metal', { pos: post, vol: .5 }); G.audio.sfx('stone_hit', { vol: .5 }); await L.wait(1); G.player.human?.equip?.('R', 'sword');
    // the Crown's demand is read to men who cannot know what it is; the flag of Castile goes up; the lords put their hands to it
    const lords = [0, 1, 2, 3].map(i => L.actor('lord' + i)); let up = -6.4; sc.tick(dt => { if (up < .02) { up = Math.min(.02, up + dt * .62); L.state.flag.position.y = up; } }); lords.forEach((a, i) => i < 3 && a.play?.('raise_cross')); G.audio.sfx('trumpet', { vol: .6 });
    await scene(L, () => L.cam.shot({ from: [3.2, 1.5, 24.4], to: [4.4, 1.7, 25.4], look: [10.6, 3.2, 31.8], fov: 46, dur: 12 }), async () => { await L.wait(4.5); }, S.coronation.slice(0, 1), () => { lords[1].play?.('laugh'); lords[3].play?.('laugh'); L.cam.shot({ from: [9.4, 1.65, 27.2], to: [9.9, 1.7, 27.7], look: [13.4, 1.55, 30.8], fov: 34, dur: 9 }); }, S.coronation.slice(1), async () => { await L.wait(2); });
    // the stone of the Sun: the braid
    G.audio.music('cusco_glory', { fade: 3 }); const st = { x: -18, y: .1, z: 2.8 }; L.objective('The fringe', st); await L.reach(st.x, st.z, 5); L.state.hush = true;
    await scene(L, () => L.cam.shot({ from: [-13.6, 1.1, 6.4], to: [-14.6, 1.3, 5.2], look: [-18, 4.9, -7.2], fov: 44, dur: 10 }), async () => { await L.wait(2.2); try { manco.human?.setHat?.('mascapaicha'); } catch { } manco.play?.('raise_sword'); G.audio.sfx('pututu'); for (const k of ['square', 'nobles', 'steps', 'attendants', 'roofs']) hands(L, k, 'kneel', 3.4, manco.pos); await L.wait(4.6); });
    L.state.hush = false; L.toast?.('Same day. The shade of the wall.');
    // a colonnade of shade; he does not lower his eyes any more
    await L.fade(true, .8); manco.place(-52, -50.6, -.5, .05); manco.human?.setHat?.('mascapaicha'); G.player.place(-49.4, -46.6, Math.PI, .05); G.player.resetCamera?.(Math.PI); const mar = L.actor('martinillo'); mar.place(-54.4, -49.4, .9, .05); shade(L); await L.fade(false, .9);
    L.objective('Manco', manco); await L.until(() => dist(P(), manco.pos) < 2.8); manco.face(P()); G.player.face?.(manco.pos);
    await scene(L, () => L.cam.twoShot(G.player, manco, { dist: 3, side: 1, dur: 16 }), S.manco_fringe, async () => { await L.wait(.8); L.cam.closeup(manco, { dist: 1.9, side: .35, dur: 14, push: .3, fov: 30 }); }, echo(S, 'cusco_home', G.progress.choices), async () => { await L.wait(G.progress.choices.cusco_home === 'yes' ? 4.5 : 1.8); });
  },
};
/** posts and a long awning against the palace wall: shade to speak in */
function shade(L) { const g = new THREE.Group(), w = mat({ color: '#6a4428', surf: 'wood' }), cols = ['#b3124f', '#0c8f93', '#d98a12']; for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, 4.4, 8), w); p.position.set(-9 + i * 3.6, 2.2, 3.2); p.castShadow = true; g.add(p); } for (let i = 0; i < 5; i++) { const c = new THREE.PlaneGeometry(3.6, 7.4, 8, 10), a = c.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, -Math.cos(a.getX(k) / 1.8 * 1.57) * .35); c.computeVertexNormals(); const m = new THREE.Mesh(c, mat({ color: cols[i % 3], surf: 'cloth', double: true, translucent: true, rough: .9 })); m.rotation.x = -Math.PI / 2; m.position.set(-7.2 + i * 3.6, 4.6, 0); m.castShadow = true; g.add(m); } L.addDyn(g, -50, 0, -52, 0); }

// ------------------------------------------------------------------ 12. CASANA. A hall that could hold a small town. One camp bed, one chest, one candle.
export const casana = {
  id: 'casana',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'night', skyX: { ...inside, ambI: .5 }, shut: 'casana', x: -32, z: -62.5, y: .05, yaw: Math.PI, phase: 'night', amb: 'night_camp' }); L.state.hush = true; G.player.human?.setHat?.(null);
    glow(L, -46, 1.5, -76, { i: 9, d: 15, color: '#ffb25c' }); void NIGHT;
  },
  async run(L) {
    const sc = L.state.sc, C = L.state.C.anchors.casana, bed = { x: C.bed.x + .2, y: .1, z: C.bed.z + 1.7 }; L.objective('Your bed', bed); let t = 0; sc.tick(dt => { if (G.player.speed > .6 && (t -= dt) < 0 && P().z < -58) { t = .62; G.audio.sfx('step_stone', { vol: .25, rate: .7 }); } });
    const give = vista({ yaw: Math.PI + .45, pitch: -.13, dist: 7.5, fov: 64, height: .5, pace: 1.7 }); await L.until(() => dist(P(), bed) < 6); give(); await sc.use(bed, 'Sit down', { r: 2.8 });
    G.player.place(C.bed.x + .1, C.bed.z + .62, 0, .05); sit(G.player); G.player.freeze?.(true); const q = npc(L, 'quispe', 'quispe_sisa', -32.4, -57.6, Math.PI, { y: .05 }); try { const b = props.brazier({ h: .5 }); b.scale.setScalar(.6); b.position.set(0, .82, .42); q.root.add(b); q.anim.setStance?.('carry'); } catch { } const warm = glow(L, q.pos.x, 1.3, q.pos.z, { i: 7, d: 10 }); sc.tick(() => { if (!q.removed) warm.position.set(q.pos.x, 1.35, q.pos.z - .5); });
    L.objective('', null); q.moveTo(-41.4, -71.6, { speed: 1.25 }).catch(() => { });
    await scene(L, () => L.cam.shot({ from: [-50.2, 1.35, -73.2], to: [-49.6, 1.4, -73.6], look: () => [q.pos.x, 1.35, q.pos.z], fov: 42, dur: 9 }), async () => { await Promise.race([L.until(() => dist(q.pos, { x: -41.4, z: -71.6 }) < .8), L.wait(18)]); q.face(P()); L.cam.twoShot(G.player, q, { dist: 4, side: -1, dur: 14 }); }, S.casana, echo(S, 'resc_huascar', G.progress.choices), async () => { await L.wait(1); });
    try { const b = props.brazier({ h: .5 }); b.scale.setScalar(.6); L.addDyn(b, q.pos.x - .9, .03, q.pos.z - .6); warm.position.set(q.pos.x - .9, .9, q.pos.z - .6); } catch { } q.moveTo(-32.2, -56.4, { speed: 1.3 }).then(() => q.remove()).catch(() => { }); L.state.sc.end();
    // last shot: one man in a hall. Nobody speaks.
    L.unlock('siege'); L.cutscene(true); G.audio.music('lament', { fade: 5 }); L.cam.shot({ from: [-13, 3.4, -60.6], to: [-9.4, 4.4, -58.8], look: [-46, 2.3, -76], fov: 40, dur: 13, handheld: 0 }); await L.wait(11); await L.fade(true, 2.4); L.cutscene(false); G.player.freeze?.(false);
  },
};
void Actor; void kneel; void gy; void barks;
