// VILCACONGA, second half: the ring on the slope, the morning, the general. See vilcaconga.js for the order of stages.
import { play_dawn } from '../cinema/vilcaconga.js';
import * as THREE from 'three';
import { G, clamp, lerp, smooth, yawTo } from '../core/ctx.js';
import { SCRIPT, reply, echo } from '../data/script/index.js';
import { createMount } from '../game/player.js';
import * as WD from './vilcaconga_world.js';
import { T, SKY, setSky, stageKit, begin, npc, rider, sit, loop, walkSay, own, hint, bark, sfx, music, amb, dist, farSound, torchLight, lightHill, awe } from './vilcaconga_kit.js';
const S = SCRIPT.vilcaconga, R = WD.RING, PL = WD.PLAIN, V3 = THREE.Vector3;
const pick = (a, i) => a[i % a.length];
const FIVE = ['Hernández', 'Toro', 'Miguel Ruiz', 'Marquina', 'Francisco Martín'];
/** the men in the ring: the same in the night and in the morning */
function ringMen(L, { night = true } = {}) {
  sit(npc(L, 'soto', 'soto', R.x - 4.2, R.z + 3.6, 2.2)); T(() => L.actor('soto').human.expression('pain'));
  npc(L, 'sotoman', 'jinete', R.x - 1.5, R.z - 11.5, Math.PI, { name: "Soto's trumpeter", weapon: 'trumpet', offhand: false });
  npc(L, 'namer', 'rodelero', R.x + 4.6, R.z - 0.6, Math.PI / 2, { name: 'Rodelero' });
  const w = npc(L, 'weeper', 'jinete', R.x + 2.2, R.z + 6.4, -0.6, { name: 'Horseman' }); loop(w, 'weep');
  for (const [i, x, z, yaw, coat] of [[0, 3.2, 7.2, 2.4, 'grey'], [1, -1.5, 5.5, 0.8, 'chestnut'], [2, 0.8, 8.6, -1.2, 'dun'], [3, -5.5, 7.4, 1.9, 'black']]) if (!L.actor('rh' + i)) T(() => createMount({ id: 'rh' + i, x: R.x + x, z: R.z + z, yaw, coat, rideable: false, calm: true }));
  T(() => G.crowd.add({ kind: 'spaniard', count: 30, area: { x: R.x, z: R.z, r0: 10.5, r: 13.2 }, yaw: (x, z) => Math.atan2(x - R.x, z - R.z), anim: night ? 'ready' : 'idle', mask: (x, z) => z > R.z - 9 ? 1 : 0.25, seed: 4 }));
}
function lightning(K, every = 11) { let t = 4; K.tick(dt => { if ((t -= dt) <= 0) { t = every * (0.6 + Math.random() * 0.9); T(() => G.sky.lightning()); } }); }

// ================================================================================================ 4. THE RING
const START4 = { x: 8, z: 300 };
const ring = {
  id: 'ring',
  enter(L, { fresh }) {
    setSky(SKY.storm); amb('puna_wind'); music('battle_sierra', { fade: 1 });
    const yaw = yawTo(START4, R);
    begin(L, fresh, { x: START4.x, z: START4.z, yaw, mounted: true });
    const a = rider(L, 'almagro', 'almagro', START4.x + 3, START4.z - 3, yaw, { coat: 'black', offhand: 'torch' }); T(() => a.follow(G.player, { dist: 1.8, side: 1.8, speed: 12 }));
    const j = rider(L, 'trumpeter', 'jinete', START4.x - 3, START4.z - 4, yaw, { coat: 'chestnut', name: 'Trumpeter', weapon: 'trumpet', offhand: false }); T(() => j.follow(G.player, { dist: 2.6, side: -1.8, speed: 12 }));
    const m = rider(L, 'martinillo', 'martinillo', START4.x, START4.z - 8, yaw, { coat: 'dun' }); T(() => m.follow(a, { dist: 2, side: -0.5, speed: 12 }));
    ringMen(L); T(() => WD.world.arena?.enter?.(L));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, A = id => L.actor(id), alm = A('almagro'), soto = A('soto');
    torchLight(K, alm, { power: 50, dist: 24 });
    K.fire({ x: R.x, z: R.z + 1 }, { size: 1.5, light: 70 });
    const hill = lightHill(K, { people: 1500, rivers: 3, fires: 700, arc: 240 });
    lightning(K, 10);
    await L.fade(false, 1);
    // ---- break in. A loose line between you and the gap; the rest watch from the dark.
    L.objective('Break through to the ring', { x: R.x, y: R.y, z: R.z });
    const gap = T(() => G.combat.spawnWave([{ cast: 'inca_macero', x: R.x - 7, z: R.z - 30 }, { cast: 'inca_lancero', x: R.x - 2, z: R.z - 33 }, { cast: 'inca_hachero', x: R.x + 4, z: R.z - 31 }, { cast: 'inca_macero', x: R.x + 9, z: R.z - 27 }, { cast: 'inca_hondero', x: R.x + 14, z: R.z - 36 }, { cast: 'inca_lancero', x: R.x - 13, z: R.z - 35 }].map(e => ({ ...e, yaw: Math.PI })), { group: 'gap', aggro: 48 }), []) || [];
    for (const e of [gap[0], gap[3]]) if (e) torchLight(K, e, { power: 24, dist: 13, up: 2.1 });
    K.after(3, () => gap[1] && bark(gap[1], S.barks.enemy[0], 3.5)); K.after(9, () => gap[2] && bark(gap[2], S.barks.enemy[2], 3.5));
    await L.until(() => dist(p, R) < 11.5);
    T(() => G.combat.retreat('gap')); K.after(5, () => { for (const e of gap) if (!e.dead && !e.removed && dist(e, R) > 16) T(() => e.remove()); else if (!e.dead) T(() => e.remove()); });
    T(() => hill.arcMen?.moveTo?.({ dx: 0, dz: 16 }, 1.4)); music(null, { fade: 3 }); sfx('horse_neigh', { pos: R });
    L.objective('');
    if (p.horse) { T(() => p.horse.halt?.()); await L.wait(0.8); T(() => p.dismount()); await L.wait(1.4); }
    for (const id of ['almagro', 'trumpeter', 'martinillo']) T(() => A(id).follow(null)); T(() => A('martinillo').moveTo(R.x - 2, R.z - 2, { speed: 3 })); T(() => alm.moveTo(R.x + 2.5, R.z - 6, { speed: 3 }));
    bark('Soldier', pick(S.barks.ring, 0), 4);
    // ---- Soto, with his back to a saddle
    L.objective('Find Soto', soto);
    await L.useOnce(soto, 'Speak', { r: 3.2 });
    await L.say(...S.soto_found);
    K.after(5, () => bark('Soldier', pick(S.barks.ring, 2), 5));
    // ---- the five. Their names, slowly; their faces if he wants them.
    const dead = WD.world.dead || [], mid = dead[2] || { x: R.x + 6.5, z: R.z };
    L.objective('The dead', { x: mid.x, y: R.y, z: mid.z });
    dead.forEach((d, i) => K.interact({ x: d.x - 0.9, y: R.y, z: d.z }, 'Uncover his face', async () => { T(() => p.face?.({ x: d.x, z: d.z })); T(() => p.play('kneel_pray', { fade: 0.3 })); await L.wait(1.6); L.toast(FIVE[i]); T(() => p.play('cross_self', { upper: true })); }, { r: 1.5 }));
    await L.reach(mid.x - 1.5, mid.z, 4.2);
    T(() => A('namer').face(p.pos));
    await L.say(...S.the_five);
    // ---- away from the fire
    const spot = { x: R.x - 9.5, z: R.z - 7.5 };
    T(() => soto.anim.setStance('relaxed')); T(() => soto.moveTo(spot.x, spot.z, { speed: 1.1, face: 0.6 }));
    L.objective('Speak with Soto, away from the fire', soto);
    await L.until(() => dist(soto, spot) < 2 && dist(p, soto) < 3.4);
    await L.say(...S.soto_truth);
    const c = await L.choice(S.choices.vilca_soto);
    if (c === 'water') T(() => p.play('offer_book', { upper: true }));
    await L.say(...reply(S, 'vilca_soto', c), ...echo(S, 'resc_verdict', G.progress.choices));
    // ---- the wait. The two camps are so near that voices carry.
    L.objective('Wait for light', { x: R.x + 1.2, y: R.y, z: R.z - 0.8 }, 'Sit by the fire.');
    await L.useOnce({ x: R.x + 1.2, y: R.y, z: R.z - 0.8 }, 'Sit', { r: 2.6 });
    L.objective(''); T(() => p.freeze(true)); T(() => p.anim.setStance('sit')); T(() => A('martinillo').moveTo(R.x + 2.6, R.z + 0.4, { speed: 1.4, face: Math.PI }));
    T(() => p.setCameraMode('vista', { look: { x: R.x - 10, y: R.y + 26, z: R.z + 120 }, dist: 5.5, fov: 50, height: 1.1, pitch: 0.02 }));
    music('lament', { fade: 4 }); await L.wait(5);
    await L.say(...S.voices);
    await L.wait(2.5); T(() => G.sky.lightning());
    await L.fade(true, 2.2); T(() => p.anim.setStance('relaxed')); T(() => p.freeze(false)); K.end();
  },
};

// ================================================================================================ 5. THE MORNING
const dawn = {
  id: 'dawn',
  enter(L, { fresh }) {
    setSky(SKY.dawn); amb('puna_wind'); music(null, { fade: 1 });
    const st = { x: R.x + 2, z: R.z + 19 }, yaw = yawTo(st, { x: -8, z: 440 });
    begin(L, fresh, { x: st.x, z: st.z, yaw, mounted: true });
    const a = rider(L, 'almagro', 'almagro', st.x + 3.2, st.z - 0.5, yaw, { coat: 'black' }); T(() => a.follow(G.player, { dist: -0.6, side: -3, speed: 12 }));
    const s = rider(L, 'soto', 'soto', st.x - 3.2, st.z - 0.5, yaw, { coat: 'grey' }); T(() => s.follow(G.player, { dist: -0.6, side: 3, speed: 12 }));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, C = G.crowd;
    await play_dawn(L, { black: true });
    const st = { x: R.x + 2, z: R.z + 19 }, yaw = yawTo(st, { x: -8, z: 440 });
    // the ring has grown in the night
    T(() => G.crowd.add({ kind: 'horseman', count: 44, area: { x: R.x, z: R.z + 17, w: 64, d: 5 }, yaw, anim: 'idle', seed: 6, mask: (x, z) => Math.abs(x - st.x) > 6 ? 1 : 0 }));
    T(() => G.crowd.add({ kind: 'spaniard', count: 26, area: { x: R.x, z: R.z + 10, w: 40, d: 6 }, yaw, anim: 'ready', seed: 8 }));
    K.fire({ x: R.x, z: R.z + 1 }, { size: 0.8, light: 20 });
    // the second sun: the hill still burning through the mist, before the real one is up
    const hill = lightHill(K, { fires: 900 });
    const glow = K.light('#ff7a2a', 0, 400, 1.2); glow.position.set(-30, R.y + 90, 520);
    const army = K.own(T(() => C.add({ kind: 'inca_army', count: Math.round(700 * ([0.6, 1, 1.2][G.quality] ?? 1)), area: { x: -20, z: 452, w: 230, d: 70, jitter: 0.5 }, torches: 0.5, anim: 'ready', drill: 0.2, yaw: { x: R.x, z: R.z }, seed: 15 })));
    await L.fade(false, 2.5);
    await L.wait(3);
    await walkSay(L, S.dawn);
    L.objective('Ride at them', { x: -30, y: G.world.terrainAt(-30, 500), z: 500 });
    music('battle_sierra', { fade: 1.5 }); sfx('trumpet', { pos: p.pos });
    T(() => G.sky.tween({ time: 6.5, sunEl: 8 }, 40));
    // hill by hill they go back into the white
    let stage = 0; const marks = [400, 428, 462, 490];
    K.tick(() => { if (stage < 4 && p.pos.z > marks[stage]) { hill.douse(stage); if (stage === 0) { sfx('pututu', { pos: { x: -30, y: 200, z: 470 } }); T(() => army.moveTo({ dx: 0, dz: 150 }, 3.6)); music(null, { fade: 5 }); } if (stage === 2) T(() => army.remove()); stage++; } });
    await L.until(() => p.pos.z > 492 || stage >= 4);
    L.objective('');
    // what is left: a few torches planted in the grass, and nobody
    for (const [x, z] of [[-36, 506], [-22, 512], [-44, 520], [-14, 500], [-52, 504]]) K.fire({ x, z }, { size: 0.35, light: false, smoke: 0.4 });
    await awe(L, { look: { x: -40, y: G.world.terrainAt(-40, 600) + 10, z: 600 }, dist: 7, fov: 60, height: 1.6, pitch: -0.05, pace: 2.2 }, 7);
    await L.fade(true, 1.6); K.end();
  },
};

// ================================================================================================ 6. THE GENERAL
const POST = { x: PL.x + 9, z: PL.z - 9 };
const general = {
  id: 'general',
  enter(L, { fresh }) {
    setSky(SKY.noon); amb('puna_wind'); music(null, { fade: 1 });
    const st = { x: PL.x - 5, z: PL.z - 66 };
    begin(L, fresh, { x: st.x, z: st.z, yaw: 0 });
    npc(L, 'chalcuchimac', 'chalcuchimac', PL.x + 3, PL.z - 45, Math.PI);
    npc(L, 'guard1', 'piquero', PL.x + 4.6, PL.z - 44, Math.PI, { name: 'Guard' }); npc(L, 'guard2', 'rodelero', PL.x + 1.4, PL.z - 43.8, Math.PI, { name: 'Guard' });
    npc(L, 'martinillo', 'martinillo', PL.x + 0.8, PL.z - 46.6, 2.4);
    npc(L, 'valverde', 'valverde', PL.x - 2, PL.z - 27, Math.PI);
    npc(L, 'almagro', 'almagro', PL.x - 9, PL.z - 50, 1.6); npc(L, 'soto', 'soto', PL.x - 10.5, PL.z - 48.2, 1.4);
    npc(L, 'juan', 'juan', PL.x + 6.5, PL.z - 28.5, Math.PI + 0.5);
    T(() => G.crowd.add({ kind: 'spaniard', count: 40, area: { x: PL.x, z: PL.z, r0: 26, r: 31 }, yaw: { x: POST.x, z: POST.z }, anim: 'idle', mask: (x, z) => z > PL.z - 20 ? 1 : 0, seed: 3 }));
    T(() => G.crowd.add({ kind: 'horseman', count: 16, area: { x: PL.x - 36, z: PL.z - 34, w: 22, d: 14 }, yaw: 1.2, anim: 'idle', seed: 5 }));
    T(() => G.crowd.add({ kind: 'inca_army', count: 60, area: { x: PL.x + 40, z: PL.z - 30, w: 18, d: 30 }, yaw: { x: POST.x, z: POST.z }, anim: 'idle', livery: ['earth3', 'ochre'], weapon: 'spear', drill: 0, seed: 7 }));
    T(() => G.crowd.add({ kind: 'bearer', count: 40, area: { x: PL.x - 30, z: PL.z - 70, w: 30, d: 16 }, anim: 'sit', seed: 9 }));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, A = id => L.actor(id), ch = A('chalcuchimac'), val = A('valverde');
    K.fire({ x: PL.x - 34, z: PL.z - 20 }, { size: 0.7, light: false });
    await L.fade(false, 2);
    L.objective('The general has asked for you', ch);
    await L.useOnce(ch, 'Hear him', { r: 3.4 });
    T(() => ch.face(p.pos)); T(() => A('martinillo').face(p.pos));
    await L.say(...own(S.chalcuchimac_asks));
    const c = await L.choice(S.choices.vilca_general);
    await L.say(...reply(S, 'vilca_general', c).map((l, i) => i ? own([l])[0] : l));
    // ---- Jaquijahuana. The order is his and is not a choice.
    await L.fade(true, 1.2);
    T(() => ch.place(POST.x - 0.5, POST.z + 0.5, -2.2)); T(() => val.place(POST.x - 3.4, POST.z + 2.6, yawTo({ x: POST.x - 3.4, z: POST.z + 2.6 }, POST)));
    T(() => A('guard1').place(POST.x + 2.4, POST.z + 3.4, -2.6)); T(() => A('guard2').place(POST.x - 1, POST.z + 5.2, 3)); T(() => A('martinillo').place(POST.x - 5.4, POST.z + 4.4, 1.2));
    T(() => A('juan').place(PL.x + 5, PL.z - 22.4, 0.3)); T(() => A('almagro').place(PL.x - 8, PL.z - 19, 0.9)); T(() => A('soto').place(PL.x - 10.5, PL.z - 18, 0.8));
    p.place(PL.x - 2, PL.z - 19, yawTo({ x: PL.x - 2, z: PL.z - 19 }, POST)); T(() => p.resetCamera(p.yaw, 0.1));
    L.objective(''); L.cutscene(true); await L.fade(false, 1.5);
    T(() => L.cam.closeup(val, { dist: 1.7, side: -0.5, dur: 8, fov: 30 })); await L.say(S.stake[0]);
    T(() => L.cam.closeup(ch, { dist: 1.5, side: 0.4, dur: 9, fov: 28 })); await L.say(S.stake[1]);
    L.cutscene(false); T(() => G.ui.letterbox(false));
    L.objective('Stay, or go', null, 'It is the same either way.');
    let t = 0; K.tick(dt => { t += dt; });
    await L.until(() => t > 9 || dist(p, POST) > 27);
    // faces only: the light comes up on them from below the frame
    L.objective(''); L.cutscene(true);
    const fl = K.light('#ff6a1c', 0, 16, 1.6); fl.position.set(POST.x + 0.3, PL.y + 0.5, POST.z - 0.6); let fk = 0; K.tick(dt => { fk = Math.min(1, fk + dt * 0.18); fl.intensity = 60 * fk * (0.8 + 0.2 * Math.sin(G.time * 13) * Math.sin(G.time * 7.1)); });
    sfx('fire', { pos: POST });
    T(() => L.cam.closeup(val, { dist: 1.5, side: 0.5, dur: 5, fov: 28 })); T(() => val.human.expression('pain')); await L.wait(4);
    T(() => L.cam.closeup(ch, { dist: 1.25, side: -0.35, up: 0.02, dur: 7, fov: 26, push: 0.1 })); T(() => ch.human.expression('shout')); await L.say(...own(S.stake_end));
    await L.fade(true, 0.5); await L.wait(2); L.unlock('stake');
    // ---- after. Ash on everyone.
    L.cutscene(false); T(() => G.ui.letterbox(false)); fl.intensity = 0;
    K.own(T(() => G.fx.emitter('smoke', new V3(POST.x, PL.y + 1.2, POST.z), { rate: 5, area: 1 }))); const ash = T(() => G.fx.ambient('ash', { amount: 0.8 }));
    p.place(PL.x + 0.5, PL.z - 27.5, Math.PI); T(() => p.resetCamera(Math.PI, 0.12)); T(() => val.place(PL.x - 1.2, PL.z - 26.5, Math.PI)); T(() => val.follow(p, { dist: 0.3, side: 1.3, speed: 2 }));
    p.speedCap = 1.8; music('lament', { fade: 3 });
    await L.fade(false, 2.5);
    L.objective('Walk', { x: PL.x - 4, y: PL.y, z: PL.z - 74 });
    const ej = echo(S, 'puna_justice', G.progress.choices); if (ej.length) { await L.wait(1.5); await walkSay(L, ej); }
    await L.until(() => p.pos.z < PL.z - 38);
    await walkSay(L, S.valverde_two);
    await L.until(() => p.pos.z < PL.z - 62);
    L.objective(''); p.speedCap = null; await L.fade(true, 2.5); T(() => ash?.stop?.()); K.end();
  },
};
export const ringStages = [ring, dawn, general];
