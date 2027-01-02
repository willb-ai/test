// VII. THE TRUMPET IN THE DARK. Vilcaconga, November 1533. Verb: chase and rescue. Colour: moon silver-teal, torch ember.
// Stages: gorge (awe, the keeper, the lady of the river, leading a horse over the grass bridge) > ride (the knife ridge by night, two old partners)
// > trumpet (lost in the folds: call, and listen for the answer) > ring (break in; the five; Soto; the wait) > dawn (riding into mist at people who
// have gone) > general (Chalcuchimac's question; Jaquijahuana). The script is data/script/vilcaconga.js; this file only stages it.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, wrapPi, yawTo } from '../core/ctx.js';
import { SCRIPT, INTERLUDES, reply } from '../data/script/index.js';
import * as WD from './vilcaconga_world.js';
import { createMount } from '../game/player.js';
import { T, SKY, setSky, stageKit, begin, npc, rider, sit, loop, walkSay, own, hint, bark, sfx, music, amb, dist, farSound, bearingWords, torchLight, torchColumn, lightHill, awe } from './vilcaconga_kit.js';
import { play_bridge, play_rivers, play_answer } from '../cinema/vilcaconga.js';
import { ringStages } from './vilcaconga_ring.js';
const S = SCRIPT.vilcaconga, B = WD.BRIDGE, V3 = THREE.Vector3;
const pick = (a, i) => a[i % a.length];

// ================================================================================================ 1. THE GORGE
const gorge = {
  id: 'gorge',
  enter(L, { fresh }) {
    setSky(SKY.dusk);
    const p = begin(L, fresh, { x: WD.START.x, z: WD.START.z, yaw: yawTo(WD.START, { x: -14, z: -548 }) });
    amb('river'); music(null, { fade: 2 });
    // the bridge head: the keeper among his osiers, the interpreter, the partner, the horses
    sit(npc(L, 'keeper', 'commoner_m', 8.4, -489.4, -1.9, { name: 'Bridge keeper' }));
    npc(L, 'martinillo', 'martinillo', 6.2, -487.2, 0.9);
    npc(L, 'almagro', 'almagro', 3.6, -483.5, 2.6);
    if (!L.actor('zaino')) createMount({ id: 'zaino', x: -3.6, z: -484.5, yaw: 0.5, coat: 'bay', name: 'Zaino', rideable: false });
    npc(L, 'page', 'page', -4.9, -483.6, 1.2);
    if (!L.actor('alm_h')) createMount({ id: 'alm_h', x: 5.4, z: -481.6, yaw: 2.2, coat: 'black', rideable: false });
    // native allies: Cañari who have their own account with the lords of Cusco
    npc(L, 'canari1', 'canari_warrior', -2.2, -478.6, 0.1); npc(L, 'canari2', 'canari_warrior', 1.9, -477.8, -0.3); npc(L, 'huanca1', 'huanca_warrior', -7.5, -489, 1.3);
    // the lady's keeper, at her door
    { const a = Math.PI / 2 + 0.25; npc(L, 'mamacona', 'mamacona', WD.HOUSE.x + Math.sin(a) * 4.4, WD.HOUSE.z + Math.cos(a) * 4.4, a); }
    // the column, strung out down the road behind
    T(() => G.crowd.add({ kind: 'horseman', count: 14, area: { path: [{ x: -52, z: -672 }, { x: -44, z: -630 }, { x: -38, z: -606 }], w: 5 }, yaw: 0.2, anim: 'idle', seed: 3 }));
    T(() => G.crowd.add({ kind: 'spaniard', count: 18, area: { x: -14, z: -500, w: 16, d: 14 }, anim: 'idle', yaw: { x: 0, z: -470 }, seed: 5 }));
    T(() => G.crowd.add({ kind: 'bearer', count: 34, area: { x: 22, z: -512, w: 20, d: 22 }, anim: 'sit', seed: 7 }));
    T(() => G.crowd.add({ kind: 'inca_army', count: 26, area: { x: -22, z: -476, w: 18, d: 8 }, anim: 'idle', livery: ['earth3', 'ochre'], weapon: 'spear', yaw: { x: 0, z: -436 }, drill: 0, seed: 11 }));
    T(() => G.crowd.add({ kind: 'spaniard', count: 7, area: { x: 0, z: B.s + 14, w: 12, d: 6 }, anim: 'idle', yaw: { x: 0, z: -436 }, torches: 0.6, seed: 13 }));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, A = id => L.actor(id), H = A('zaino');
    if (!L.state.intro) { L.state.intro = true; await L.fade(true, 0); T(() => G.audio.ambience(null)); await L.guard(G.ui.interlude(INTERLUDES.vilcaconga)); amb('river'); L.fade(false, 1.6); await L.guard(G.ui.chapter(L.def.meta)); await play_bridge(L); amb('river'); }
    T(() => WD.world.houseLamp.intensity = 14);
    K.fire({ x: WD.HOUSE.x + 0.6, y: G.world.terrainAt(WD.HOUSE.x, WD.HOUSE.z) + 0.25, z: WD.HOUSE.z + 0.3 }, { size: 0.32, light: false, smoke: 0.3 });
    const condors = T(() => G.L && import('../chars/animals.js').then(m => T(() => m.flock('condor', 5, { x: 30, z: -436, r: 70, h: -18 }))));
    // nothing here is for climbing, and the river does not give people back
    p.canClimb = false; K.tick(() => { if (p.pos.y < -45 && !p.dead) { L.fail('The river took you.', 'Apurímac: the lord who speaks.'); return false; } });
    const gate = G.world.addBox({ x: 0, y: -1, z: B.n - 4.2, w: 3.2, h: 4, d: 0.5, cam: false, climb: false }); K.own({ remove: () => G.world.remove(gate) });
    T(() => A('canari1').place(0, B.n - 4.9, Math.PI));
    // ---- AWE: nobody speaks until he has walked to the edge and looked down
    L.objective('Walk to the edge', { x: WD.OVER.x, y: 1, z: WD.OVER.z });
    let sarpayDone = false;
    K.interact(A('mamacona'), 'Go in', async () => { if (sarpayDone) return; sarpayDone = true; T(() => A('mamacona').face(p.pos)); await L.say(...S.sarpay); L.unlock('sarpay'); sfx('discovery'); }, { r: 3.2 });
    K.tick(() => { if (dist(p, WD.HOUSE) < 26 && !L.state.houseSeen) { L.state.houseSeen = true; T(() => p.setCameraMode('vista', { look: { x: WD.HOUSE.x, y: G.world.terrainAt(WD.HOUSE.x, WD.HOUSE.z) + 2, z: WD.HOUSE.z }, dist: 5, fov: 44, hold: 3.5, pace: null })); K.after(4.5, () => p.setCameraMode('follow')); } });
    await L.reach(WD.OVER.x, WD.OVER.z, 6.5);
    L.objective('');
    music(null, { fade: 1 });
    await awe(L, { look: { x: -120, y: -60, z: WD.zc(-120) }, dist: 6.5, fov: 64, height: 2.2, pitch: 0.42, pace: 2.2 }, 6.5);
    L.unlock('bridge');
    T(() => p.setCameraMode('follow'));
    // ---- the keeper
    L.objective('Speak to the bridge keeper', A('keeper'));
    await L.useOnce(A('keeper'), 'Speak', { r: 3.4 });
    T(() => A('almagro').face(A('keeper').pos)); T(() => A('martinillo').face(A('keeper').pos));
    await L.say(...S.bridge_keeper);
    // one of the Cañari goes first, to show that it holds
    T(() => A('canari2').moveTo(0.3, B.s + 8, { speed: 1.5, timeout: 90 }));
    // ---- the crossing
    L.objective('Lead your horse across', { x: 0, y: 0, z: B.s + 6 }, 'Walk. When he snorts, stop and hold {interact}: talk to him.');
    await L.useOnce(H, 'Take the rein', { r: 3 });
    G.world.remove(gate); T(() => A('canari1').moveTo(-4.4, B.n - 9.5, { speed: 1.6, face: 0.6 }));
    T(() => A('page').moveTo(-8, -488, { speed: 1.4 }));
    await crossing(L, K, H);
    // ---- the far bank: fire, and a man coming down out of the dusk
    L.objective('');
    for (const b of WD.world.bowls || []) K.fire({ x: b.x, y: G.world.terrainAt(b.x, b.z) + 1.3, z: b.z }, { size: 0.9, light: 50 });
    sfx('fire', { pos: { x: 0, y: 2, z: B.s + 9 } });
    const road = WD.world.roadR, s0 = road ? road.at(70) : { x: 20, z: -350 }, s1 = road ? road.at(16) : { x: 4, z: -384 };
    const m = rider(L, 'messenger', 'jinete', s0.x, s0.z, Math.PI, { coat: 'grey', name: 'Rider' });
    sfx('horse_gallop', { pos: m.pos }); T(() => m.moveTo(s1.x, s1.z, { speed: 6, stop: 1.5 }));
    await Promise.race([L.until(() => dist(m, p) < 9), L.wait(9)]);
    T(() => m.face(p.pos)); T(() => p.face?.(m.pos)); T(() => m.human.expression('fear'));
    await L.say(...S.messenger);
    music('ride_night', { fade: 3 });
    await L.fade(true, 0.9); p.canClimb = true; K.end();
  },
};
// The bridge is alive: it has its own swing, the wind adds to it, and a horse hates it. Nothing on screen but the horse tells you how he is.
async function crossing(L, K, H) {
  const p = G.player, br = WD.world.bridge?.userData || {}, onDeck = a => a.pos.z > B.n - 1 && a.pos.z < B.s + 1;
  Object.assign(p, { canMount: false }); T(() => H.setRideable(false));
  let balk = 0, warn = 0, next = 5.5, calmT = 0, gustV = 0, t = 0, nBalk = 0, barkI = 0, taught = false, settled = 0;
  // the rein: a line from his hand to the horse's head
  const rein = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Array(21).fill(0), 3)), new THREE.LineBasicMaterial({ color: '#1c1410' })); rein.frustumCulled = false; K.add(rein);
  const hp = new V3(), hh = new V3();
  const soothe = K.interact(H, 'Hold to steady him', () => { }, { r: 0, once: false });
  T(() => G.sky.tween({ ...SKY.night, reset: undefined }, 75));
  H.control = dt => {
    const d = dist(p, H), want = balk > 0 ? 0 : d > 2.7 ? Math.min(2.6, (d - 2.3) * 1.5) : 0;
    if (balk > 0 && onDeck(H) && balk > 0.6) { H.drive(dt, null, 0, { brake: true }); return; }
    H.drive(dt, want > 0 ? Math.atan2(p.pos.x - H.pos.x, p.pos.z - H.pos.z) : null, want);
  };
  const stopCrossing = K.tick(dt => {
    t += dt; const deck = onDeck(p), v = Math.hypot(p.vel.x, p.vel.z), talking = G.input.down('interact') && dist(p, H) < 5;
    soothe.r = warn > 0 || balk > 0 ? 5 : 0;
    p.noJump = deck || onDeck(H); p.canSprint = !(deck || dist(p, H) < 9); p.speedCap = deck ? 2.3 : 3.2;
    // Take up the slack gradually. Stay within speaking range when he
    // plants his feet, but always let the player step back towards him.
    if (balk > 0) {
      const pulling = p.vel.x * (p.pos.x - H.pos.x) + p.vel.z * (p.pos.z - H.pos.z) > 0;
      p.speedCap = pulling ? clamp((4.2 - dist(p, H)) * 2, 0, 1.1) : 1.1;
    }
    // rein
    T(() => { p.human.bones?.handR ? p.human.bones.handR.getWorldPosition(hp) : hp.set(p.pos.x, p.pos.y + 1.0, p.pos.z); H.visual?.bones?.head ? H.visual.bones.head.getWorldPosition(hh) : hh.set(H.pos.x + Math.sin(H.yaw) * 1.25, H.pos.y + 1.55, H.pos.z + Math.cos(H.yaw) * 1.25); });
    const a = rein.geometry.attributes.position; for (let i = 0; i < 7; i++) { const q = i / 6; a.setXYZ(i, lerp(hp.x, hh.x, q), lerp(hp.y, hh.y, q) - Math.sin(q * Math.PI) * clamp(3.6 - hp.distanceTo(hh), 0.02, 0.6), lerp(hp.z, hh.z, q)); } a.needsUpdate = true;
    // wind
    gustV = Math.max(0, gustV - dt * 0.45); T(() => br.setSway?.(1 + gustV * 1.7 + (balk > 0 ? 0.5 : 0)));
    if (!deck && !onDeck(H) && !balk) return;
    if (!taught && deck) { taught = true; bark('almagro', pick(S.barks.bridge, 0), 4); }
    next -= dt;
    if (warn > 0) { warn -= dt; if (warn <= 0) { // the gust lands
        gustV = 1; T(() => br.kick?.((Math.random() < 0.5 ? -1 : 1) * 2.4)); T(() => G.director.shake(0.25)); T(() => G.fx.burst('dust', new V3(p.pos.x - 6, p.pos.y + 1, p.pos.z), { n: 14, dir: new V3(1, 0.1, 0) })); sfx('condor', { vol: 0.5 });
        if (v > 1.1 && calmT < 0.5) { balk = 3.2; nBalk++; settled = 0; T(() => H.clip('startle')); sfx('horse_neigh', { pos: H.pos }); T(() => br.kick?.(3)); T(() => p.impulse?.(new V3(0, 0, -1), 1.5)); if (nBalk === 1) hint('He will not move. Stand still and hold {interact}: talk to him.', 6); else bark('canari1', pick(S.barks.bridge, 2), 4); }
        else if (barkI++ === 0) bark('martinillo', pick(S.barks.bridge, 1), 4);
        next = 6.5 + Math.random() * 3.5; } }
    else if (next <= 0 && balk <= 0) { warn = 1.7; T(() => H.clip('nod')); sfx('horse_snort', { pos: H.pos, vol: 1.3 }); T(() => G.fx.burst('leaves', new V3(p.pos.x - 14, p.pos.y + 2, p.pos.z + 2), { n: 18, dir: new V3(1, 0, 0) })); }
    calmT = talking && v < 0.5 ? calmT + dt : Math.max(0, calmT - dt);
    if (talking && v < 0.5 && Math.floor(t * 0.5) !== Math.floor((t - dt) * 0.5)) T(() => p.play?.('talk_calm', { upper: true, fade: 0.2 }));
    if (balk > 0) { if (talking && v < 0.5) { settled += dt; if (settled > 1.3) { balk = 0; sfx('horse_snort', { pos: H.pos, vol: 0.7 }); T(() => H.clip('nod')); next = 11; } } else balk = Math.max(0.7, balk - dt * 0.2); }
  });
  await L.until(() => p.pos.z > B.s + 3.5);
  // he follows you off, or is brought
  await Promise.race([L.until(() => H.pos.z > B.s + 0.5), L.wait(7)]);
  if (H.pos.z < B.s + 0.5) T(() => H.place(0.8, B.s + 2.5, 0));
  stopCrossing(); soothe.remove();
  H.control = null; T(() => br.setSway?.(1)); Object.assign(p, { noJump: false, canSprint: true, speedCap: null, canMount: true });
  rein.visible = false;
}

// ================================================================================================ 2. THE RIDE
const ride = {
  id: 'ride',
  enter(L, { fresh }) {
    setSky(SKY.night); amb('puna_wind'); music('ride_night', { fade: 2 });
    const r = WD.world.roadR, s = r ? r.at(8) : { x: 2, z: -392, yaw: 0.3 };
    begin(L, fresh, { x: s.x, z: s.z, yaw: s.yaw ?? 0.3, mounted: true });
    const a = rider(L, 'almagro', 'almagro', s.x - 1.2, s.z - 4.5, s.yaw ?? 0.3, { coat: 'black', offhand: 'torch' }); T(() => a.follow(G.player, { dist: 1.6, side: 0.5, speed: 9 }));
    const m = rider(L, 'martinillo', 'martinillo', s.x + 1, s.z - 9, s.yaw ?? 0.3, { coat: 'dun' }); T(() => m.follow(a, { dist: 1.8, side: -0.4, speed: 9 }));
    const j = rider(L, 'trumpeter', 'jinete', s.x - 0.5, s.z - 13.5, s.yaw ?? 0.3, { coat: 'chestnut', name: 'Trumpeter', weapon: 'trumpet', offhand: false }); T(() => j.follow(m, { dist: 1.8, side: 0.4, speed: 9 }));
    T(() => G.crowd.add({ kind: 'horseman', count: 22, area: { x: 0, z: B.s + 8, w: 14, d: 10 }, anim: 'idle', yaw: 0.2, seed: 3 }));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, road = WD.world.roadR, len = road?.length || 520, alm = L.actor('almagro');
    const sOf = () => { const q = WD.ridgeAt(p.pos.x, p.pos.z); return q[2]; };
    torchLight(K, alm, { power: 60, dist: 26 });
    for (const b of WD.world.bowls || []) K.fire({ x: b.x, y: G.world.terrainAt(b.x, b.z) + 1.3, z: b.z }, { size: 0.9, light: 40 });
    lightHill(K, { fires: 760 }); K.fire({ x: WD.RING.x, z: WD.RING.z + 1 }, { size: 1.5, light: 30 });
    await L.fade(false, 1.2);
    L.objective('Ride up the ridge', { x: WD.SHOULDER.x, y: WD.SHOULDER.y, z: WD.SHOULDER.z }, 'Soto is somewhere above.');
    // things met on the way up: a burned post-house still glowing, a helmet on the steps
    if (WD.world.chaskiAt) { const c = WD.world.chaskiAt, x = c.x + c.nx * 5, z = c.z + c.nz * 5; K.own(T(() => G.fx.emitter('ember', new V3(x, G.world.terrainAt(x, z) + 0.4, z), { rate: 7, area: 1.6 }))); K.own(T(() => G.fx.emitter('smoke', new V3(x, G.world.terrainAt(x, z) + 0.6, z), { rate: 2.5, area: 1.2 }))); const l = K.light('#ff5a1c', 16, 12); l.position.set(x, G.world.terrainAt(x, z) + 0.8, z); }
    let barkN = 0, lastBark = 0;
    K.tick(dt => { lastBark += dt; const s = sOf(); if (lastBark > 38 && !G.ui.busy && s > 40 && s < len - 60) { lastBark = 0; const who = barkN % 2 ? 'trumpeter' : 'martinillo'; bark(L.actor(who), pick(S.barks.ride, barkN++), 4.5); } });
    await L.until(() => sOf() > 70);
    await walkSay(L, S.ride_1);
    await L.until(() => sOf() > len * 0.46);
    hint('The stair steepens. He will pick his own pace.', 5);
    await walkSay(L, S.ride_2);
    await L.until(() => sOf() > len * 0.6);
    const c = await L.choice(S.choices.vilca_partner);
    await walkSay(L, reply(S, 'vilca_partner', c));
    await L.until(() => dist(p, WD.SHOULDER) < 16);
    // ---- DAUNTING: a mountain of lights, and under it one small ring with a fire in it. Nobody speaks.
    L.objective(''); music(null, { fade: 2.5 });
    await play_rivers(L, { litHill: true });
    await walkSay(L, S.torches);
    await L.wait(1.2);
    await L.fade(true, 0.8); K.end();
  },
};

// ================================================================================================ 3. THE TRUMPET
const PICKET = { x: 64, z: 118 }, CALL_FROM = WD.CALL_FROM;
const trumpet = {
  id: 'trumpet',
  enter(L, { fresh }) {
    setSky(SKY.fog); amb('puna_wind'); music(null, { fade: 1 });
    const yaw = yawTo(CALL_FROM, WD.RING);
    begin(L, fresh, { x: CALL_FROM.x, z: CALL_FROM.z, yaw, mounted: true });
    const a = rider(L, 'almagro', 'almagro', CALL_FROM.x + 3, CALL_FROM.z - 3, yaw, { coat: 'black', offhand: 'torch' }); T(() => a.follow(G.player, { dist: 1.8, side: 1.6, speed: 10 }));
    const j = rider(L, 'trumpeter', 'jinete', CALL_FROM.x - 3, CALL_FROM.z - 4, yaw, { coat: 'chestnut', name: 'Trumpeter', weapon: 'trumpet', offhand: false }); T(() => j.follow(G.player, { dist: 2.6, side: -1.8, speed: 10 }));
    const m = rider(L, 'martinillo', 'martinillo', CALL_FROM.x, CALL_FROM.z - 8, yaw, { coat: 'dun' }); T(() => m.follow(a, { dist: 2, side: -0.5, speed: 10 }));
  },
  async run(L) {
    const K = stageKit(L), p = G.player, alm = L.actor('almagro'), tr = L.actor('trumpeter');
    torchLight(K, alm, { power: 52, dist: 24 });
    K.fire({ x: WD.RING.x, z: WD.RING.z + 1 }, { size: 1.5, light: 30 });
    await L.fade(false, 1.2);
    let calls = 0, cool = 0, found = false, picketDone = false, picket = [], busy = false;
    const blow = async () => {
      if (cool > 0 || busy || (calls === 1 && !picketDone)) return;
      cool = 5.5; calls++;
      // The third outgoing note is part of the film. The stage owns its lifetime.
      if (calls === 3) { busy = true; return; }
      T(() => tr.play('blow_trumpet', { upper: true }));
      K.after(.55, () => sfx('trumpet', { pos: tr.pos, vol: 1.2 }));
      const n = calls; await L.wait(2.6);
      if (n === 1) { // a shell, much too near
        busy = true; farSound('pututu', PICKET, { vol: 1.3 }); hint('[a conch: ' + bearingWords(PICKET) + ', very near]', 4);
        await L.wait(1.4); await walkSay(L, S.trumpet_1);
        picket = T(() => G.combat.spawnWave([{ cast: 'inca_macero', x: PICKET.x - 3, z: PICKET.z + 2 }, { cast: 'inca_lancero', x: PICKET.x + 2, z: PICKET.z - 2 }, { cast: 'inca_hondero', x: PICKET.x + 5, z: PICKET.z + 6 }, { cast: 'inca_hachero', x: PICKET.x - 6, z: PICKET.z + 7 }], { group: 'picket', aggro: 70 }), []) || [];
        if (!picket.length) { picketDone = true; busy = false; return; }
        for (const e of picket.slice(0, 2)) torchLight(K, e, { power: 26, dist: 14, up: 2.1 });
        K.fire({ x: PICKET.x, z: PICKET.z }, { size: 0.7, light: 26 }); music('battle_sierra', { fade: 0.6 });
        bark(picket[0], S.barks.enemy[1], 4);
        L.objective('Cut through, or ride round them', null, 'Four men at a covered fire.'); busy = false; return;
      }
      if (n === 2) { busy = true; await L.wait(3.2); hint('[nothing. Wind.]', 3.5); await walkSay(L, S.trumpet_2); busy = false; L.objective('Sound the trumpet', null, 'Go further in, and call again.'); return; }
      // every repeat after the film: a Castilian trumpet, cracked and off the note
      farSound('trumpet', WD.RING, { vol: 0.9, rate: 0.84 }); K.after(0.55, () => farSound('trumpet', WD.RING, { vol: 0.8, rate: 0.79 }));
      hint('[a trumpet, cracked: ' + bearingWords(WD.RING) + ']', 4.5);
    };
    const call = K.interact(p, 'Sound the trumpet', blow, { r: 1, once: false });
    K.tick(dt => {
      cool -= dt;
      if (picket.length && !picketDone) {
        const left = picket.filter(e => !e.dead && !e.removed);
        // A rider who has flanked the fire can leave the patrol behind.
        // Don't require every pursuer to be 75 metres away in the mist.
        const past = p.pos.z > PICKET.z + 14 && dist(p, PICKET) > 52;
        if (left.every(e => dist(e, p) > (past ? 24 : 75))) {
          picketDone = true; music(null, { fade: 2 });
          for (const e of left) T(() => e.remove());
          L.objective('Sound the trumpet', null, 'Again.');
        }
      }
      // A prompt is a promise that pressing the button does something.
      call.r = cool > 0 || busy || (calls === 1 && !picketDone) ? 0 : 1;
    });
    L.objective('Sound the trumpet', null, '{interact}: call. Then listen.');
    await L.wait(1.5);
    bark(tr, pick(S.barks.ride, 3), 3);
    // drifting lights in the hollow: a file of torches crossing the bench, to be waited out or gone round
    const file = K.own(T(() => G.crowd.add({ kind: 'inca_army', count: 40, area: { x: -120, z: 210, r: 8 }, torches: 1, weapon: 'torch', anim: 'march', drill: 0.1, seed: 77 })));
    T(() => torchColumn(file, [{ x: -150, z: 236 }, { x: -70, z: 214 }, { x: 10, z: 230 }, { x: 96, z: 214 }, { x: 190, z: 236 }], 1.5, 2.4));
    let passed = false, clear = false;
    K.tick(() => {
      if (!found) return;
      if (!passed && Math.abs(p.pos.z - 224) < 25 && file?.nearest(p.pos.x, p.pos.z)?.d < 20) {
        passed = true; bark(alm, S.barks.ride[3], 3);
      }
      // The fog lifts beyond the hollow while the player still has the reins.
      if (!clear && dist(p, WD.RING) < 149) {
        clear = true;
        G.sky.tween({ fogFar: 315, dust: .4 }, 5);
        farSound('trumpet', WD.RING, { vol: .75, rate: .79 });
      }
    });
    await L.until(() => calls === 3);
    L.objective('');
    await play_answer(L, { litRing: true });
    await walkSay(L, S.trumpet_3);
    L.unlock('trumpet'); music('ride_night', { fade: 2 });
    found = true; busy = false;
    L.objective('Follow the answer', null, 'Call again whenever you lose it.');
    hint('[a trumpet, cracked: ' + bearingWords(WD.RING) + ']', 4.5);
    await L.until(() => dist(p, WD.RING) < 78);
    L.objective(''); await L.fade(true, 0.7); K.end();
  },
};

export default {
  sky: SKY.dusk, terrain: WD.terrain,
  async build(L) { await WD.build(L); },
  stages: [gorge, ride, trumpet, ...ringStages],
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + ' The painted house stood above the river and its keeper is recorded; her meeting with Pizarro is not. The scale of the bridge towers and the number of torches are exaggerated for drama.' },
};
