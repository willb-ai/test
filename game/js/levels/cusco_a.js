// cusco level, part A: the road in. mist (Manco) -> terraces (the last fight) -> sunrise (the city) -> entry. Owner: level cusco.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import { mat } from '../render/materials.js';
import { basket, pot_aribalo } from '../world/props.js';
import { INTERLUDES, reply } from '../data/script/index.js';
import { PRESETS } from '../render/sky.js';
import { CUSCO_SKY, groundH } from '../world/hero_cusco.js';
import { play_sunrise } from '../cinema/cusco.js';
import { play_mist, MEET, meetAt } from './cusco_film.js';
import { S, V3, gy, dist, P, begin, veilCity, npc, sit, scene, barks, vista, yawTo } from './cusco_kit.js';
/** the minute the disc stands clear: gold on the roofs, rose and violet in the valley air */
export const SUNRISE = { dust: .24, horizon: '#ffa24a', glow: '#ffd27a', aerial: '#8a6c9c', mid: '#8a7cb8', zenith: '#1c2f86', ambSky: '#5f68d8', shafts: .8 };
const RIDGE = { fogNear: 28, fogFar: 145, fogMax: 1, dustH: 60 };
const ring = (x, z, r0, r1, n, seed = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + seed, r = r0 + ((i * 7 + seed * 3) % 5) / 5 * (r1 - r0), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; return { x: px, z: pz, y: gy(px, pz), yaw: a + Math.PI }; });
const fire = (x, z, size, light, dy = 0) => { try { return G.fx.fire(new V3(x, groundH(x, z) + dy, z), { size, light, smoke: 1 }); } catch { return null; } };
const tw = (o, d) => { try { G.sky.tween(o, d)?.catch?.(() => { }); } catch { } };

// ------------------------------------------------------------------ 0. MIST. Morning after the stake. A young man in a yellow mantle walks out of it.
export const mist = {
  id: 'mist',
  async enter(L, { fresh }) {
    const { sc } = await begin(L, fresh, { sky: 'dawn', skyX: { weather: 'mist', fogNear: 5, fogFar: 150, sunI: .22, ambI: .6, stars: .25, cloud: .8, dust: 1, dustH: 80, zenith: '#161c34', mid: '#434a64', horizon: '#8f8a9c', glow: '#b8a8a4', aerial: '#6a6e84', fogColor: '#6a6e84' }, x: -31.5, z: -491, yaw: -.46, north: true, veil: true, camp: false, smoke: .3, amb: 'night_camp' });
    fire(-30, -488, 1, 2.2, .1); G.crowd.add?.({ kind: 'spaniard', count: 15, positions: ring(-30, -488, 2.3, 4.6, 15, 2).filter(q => Math.hypot(q.x + 31.5, q.z + 491) > 1.6), anim: 'sit' });
    sit(npc(L, 'candia', 'candia', -27.4, -489.2, -1.2)); npc(L, 'juan', 'juan', -33.5, -486.5, 2.4); npc(L, 'soto', 'soto', -21.5, -478, 1.5); npc(L, 'valverde', 'valverde', -45.6, -495, .6).anim.setStance?.('kneel'); npc(L, 'martinillo', 'martinillo', -34.6, -489.8, 1.2);
    const m = npc(L, 'manco', 'manco', -60, -440, 2.7); [[-62, -437], [-58.4, -436.4], [-61, -433.6]].forEach(([x, z], i) => npc(L, 'lord' + i, i ? 'inca_noble' : 'commoner_m', x, z, 2.7)); void m; void sc;
  },
  async run(L) {
    const sc = L.state.sc, manco = L.actor('manco'), mar = L.actor('martinillo'), lords = [0, 1, 2].map(i => L.actor('lord' + i));
    if (!L.state.intro) { L.state.intro = true; G.mode = 'cutscene'; await L.guard(G.ui.interlude(INTERLUDES.cusco)); await L.guard(G.ui.chapter(L.def.meta)); G.mode = 'play'; }
    await L.wait(1.5); manco.moveTo(-47, -459.6, { speed: 1 }); lords.forEach((a, i) => a.moveTo(-49.6 + i * .9, -455.6 + (i % 2) * 1.3, { speed: 1 }));
    G.audio.sfx('horse_snort', { vol: .6 }); L.actor('juan').face(manco.pos); L.objective('The road out of camp', manco);
    await L.until(() => dist(P(), manco.pos) < 14 || P().z > -476);
    { const at = (a, f, l) => { const q = meetAt(f, l); a?.stop(); a?.place(q.x, q.z, f > 1 ? MEET.yaw + Math.PI : MEET.yaw, gy(q.x, q.z)); }, me = meetAt(3);
      await play_mist(L, { hide: [manco, ...lords, mar, L.actor('juan')], land: { ...me, yaw: MEET.yaw + Math.PI, y: gy(me.x, me.z) }, onEnd() { at(manco, 0, 0); lords.forEach((a, i) => at(a, -2.2 - i * .9, [-1.3, 1.3, .2][i])); at(mar, 3.4, -1.5); } }); }
    manco.face(P()); G.player.face?.(manco.pos);
    await scene(L, () => L.cam.closeup(manco, { dist: 2.6, side: .5, dur: 9, push: .5, fov: 30 }), async () => { await L.wait(2.6); }, S.manco_meets);
    manco.follow(G.player, { dist: .2, side: 1.7, speed: 4.6 }); mar.follow(G.player, { dist: .9, side: -1.9, speed: 4.6 }); lords.forEach((a, i) => a.follow(manco, { dist: 7 + i, side: i - 1, speed: 4.2 })); L.actor('juan')?.follow(G.player, { dist: 8, side: -2.2, speed: 4.6 });
    L.objective('Walk on with him', { x: -58, y: groundH(-58, -432), z: -432 }); G.audio.music('sierra_explore', { fade: 6 });
    await L.until(() => P().z > -456); await L.say(...S.manco_walk);
    const pick = await L.choice(S.choices.cusco_home); await L.say(...reply(S, 'cusco_home', pick));
    // the sky ahead is the wrong colour for dawn
    G.audio.sfx('pututu', { vol: .7 }); if (L.state.flames) L.state.flames.visible = true; if (L.state.walls) L.state.walls.visible = true; tw({ ...PRESETS.cusco, ...CUSCO_SKY.burning, weather: 'clear', ...RIDGE }, 7); G.audio.music(null, { fade: 3 });
    L.objective('Smoke on the pass', { x: -58, y: groundH(-58, -430), z: -430 }); await L.reach(-58, -431, 6);
  },
};

// ------------------------------------------------------------------ 1. TERRACES. Quisquis holds the crest and burns what he leaves. Short, in firelight.
export const terraces = {
  id: 'terraces',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'burning', skyX: RIDGE, veil: true, x: -57.5, z: -434, yaw: -.28, north: true, flames: true, walls: true, camp: false, smoke: 1, music: 'battle_sierra', amb: 'puna_wind', party: ['juan', 'soto', 'candia'] });
    fire(-40, -412, 3.4, 3, 2.6); fire(-46, -386, 3.2, 3, 2.6); fire(-96, -390, 3, false, 2.6); fire(-36, -428, 1.6, false); fire(-102, -405, 1.8, false);
    for (const [x, z] of [[-44, -420], [-90, -398], [-60, -380]]) try { G.fx.emitter('ember', new V3(x, groundH(x, z) + 2, z), { rate: 16, area: 9 }); G.fx.emitter('smoke', new V3(x + 6, groundH(x, z) + 3, z - 4), { rate: 3, area: 5 }); } catch { }
  },
  async run(L) {
    const pass = { x: -67, y: groundH(-67, -402), z: -402 }; L.objective('Break through to the crest', pass); G.audio.sfx('pututu');
    G.combat.spawnWave([{ cast: 'inca_macero', x: -60, z: -417, yaw: 3 }, { cast: 'inca_macero', x: -66.5, z: -414.5, yaw: 3 }, { cast: 'inca_hachero', x: -63, z: -411, yaw: 3 }, { cast: 'inca_hondero', x: -47, z: -405.5, yaw: 3.6 }], { group: 'crest', aggro: 30 });
    await L.until(() => G.combat.alive('crest') === 0);
    await L.wait(1.2); G.audio.sfx('drum'); L.objective('The terrace above the road', { x: -78, y: groundH(-78, -390), z: -390 });
    G.combat.spawnWave([{ cast: 'inca_captain', x: -76, z: -391, yaw: 2.6 }, { cast: 'inca_lancero', x: -81, z: -388, yaw: 2.6 }, { cast: 'inca_lancero', x: -71.5, z: -387, yaw: 2.9 }, { cast: 'inca_hondero', x: -93, z: -395, yaw: 2 }, { cast: 'inca_hondero', x: -61, z: -381, yaw: 3.3 }], { group: 'lip', aggro: 34 });
    await L.until(() => G.combat.alive('lip') === 0);
    // they do not chase and they do not stay: horns, and a river of torches going down the far slope. Nobody speaks.
    L.state.hush = true; G.audio.music(null, { fade: 4 }); L.objective('', null); for (let i = 0; i < 3; i++) { G.audio.sfx('pututu', { vol: .9 - i * .2 }); await L.wait(1.1); }
    try { const pos = []; for (let i = 0; i < 240; i++) { const x = -128 + (i % 20) * 3.1 + (i * 13 % 7) * .2, z = -352 + Math.floor(i / 20) * 3.2; pos.push({ x, z, y: gy(x, z), yaw: .3 }); } const h = G.crowd.add({ kind: 'inca_army', count: pos.length, positions: pos, anim: 'march', torches: true }); h?.moveTo?.({ dx: .3, dz: 1 }, 2.6); } catch { }
    const give = vista({ yaw: -.5, pitch: .12, dist: 7.5, fov: 62, pace: 2.2 }); L.objective('Let them go', null); await L.wait(9);
    tw({ ...PRESETS.cusco, ...CUSCO_SKY.dawn, ...RIDGE }, 5); await L.wait(4); give();
  },
};

// A break in the silent line along the descent. One basket has tipped
// across the paving. The woman gathering the seed stops to watch the ridge.
function seedOnTheRoad(L) {
  const { sc, C } = L.state, random = rng(1533);
  const x = -57.5, z = -271, mark = { x, y:gy(x,z), z };
  const [a,b] = C.anchors.pillars;
  const sky = { x:(a.x+b.x)/2, y:(a.y+b.y)/2, z:(a.z+b.z)/2 };
  const woman = npc(L,'sower','commoner_f',x+.85,z+.25,-1.95,{ weapon:null });
  woman.anim.setStance('kneel');
  woman.anim.lookAt(mark);
  const fallen = L.addDyn(basket({ fill:'maize' }),x,mark.y+.21,z);
  fallen.rotation.z = 1.33;
  L.addDyn(pot_aribalo({ h:.71 }),x+1.57,gy(x+1.57,z-.34),z-.34,.58);

  const cob = new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),
    mat({ color:'#ffffff', rough:.9 }),28);
  const pose = new THREE.Object3D(), color = new THREE.Color();
  for (let i=0; i<cob.count; ++i) {
    const t = (i/cob.count)**1.65, dx = x-.46-t*5.9, dz = z+2.02*t+(random()-.5)*1.12;
    pose.position.set(dx,gy(dx,dz)+.025,dz);
    pose.scale.set(.045,.043,.114);
    pose.rotation.set(0,random()*Math.PI,0);
    pose.updateMatrix();
    cob.setMatrixAt(i,pose.matrix);
    cob.setColorAt(i,color.set(i%3 ? '#ec9a34' : '#9e2631'));
  }
  L.addDyn(cob);
  // The road carries on without a prompt or a pause. Only someone who
  // follows the spilled maize sees her rise and turn away from the soldiers.
  let noticed = false;
  sc.tick(() => {
    if (G.mode !== 'play' || noticed || dist(P(),mark)>7.5) return;
    noticed = true;
    woman.anim.setStance('relaxed');
    woman.face(sky); woman.anim.lookAt(sky);
    G.ui.bark(L.actor('martinillo'),S.barks.seed,3.3);
    return false;
  });
  // A single use keeps the view clear while he's looking. If he
  // walks away before the camera settles, offer another look on his return.
  const offer = () => sc.find(woman,'Follow her gaze',async () => {
    const back = vista({ look:sky, pitch:-.18, height:1.78, dist:2, side:.8, fov:19, orbit:.15, pace:null, ease:2.2 });
    let time = 0;
    await L._wait(dt => (time+=dt)>6.5 || dist(P(),woman.pos)>4.8);
    back();
    if (time>2.2) L.unlock('calendar');
    else offer();
  },{ r:3.2 });
  offer();
}

// ------------------------------------------------------------------ 2. SUNRISE. AWE. Nobody speaks for ten seconds; then one man, and only this.
export const sunrise = {
  id: 'sunrise',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'dawn', skyX: RIDGE, veil: true, x: -66.5, z: -403, yaw: -.25, north: true, valley: true, flames: true, camp: false, smoke: .75, amb: 'puna_wind' }); L.state.hush = true;
    const p = G.player; npc(L, 'manco', 'manco', -64.4, -404.6, .12).follow(p, { dist: .5, side: 2.1, speed: 4.6 }); npc(L, 'martinillo', 'martinillo', -63.6, -406.4, .12).follow(p, { dist: 10, side: 1.6, speed: 4.6 });
    npc(L, 'juan', 'juan', -68.6, -405, .12).follow(p, { dist: .8, side: -2.3, speed: 4.6 }); npc(L, 'soto', 'soto', -70.4, -407, .12).follow(p, { dist: 10.4, side: -1.6, speed: 4.6 }); npc(L, 'candia', 'candia', -66, -408, .12).follow(p, { dist: 12, side: .4, speed: 4.6 });
    fire(-96, -390, 1.6, false, 2); fire(-46, -386, 1.4, false, 2);
  },
  async run(L) {
    const { sc, C } = L.state;
    // One can follow the paving round the spur, or cut across the field.
    // Both reach the skyline. Don't pull a walker back to the old camera mark.
    L.objective('Follow the road', { x:-75, y:gy(-75,-390), z:-390 });
    await L.until(() => P().z >= -391 || dist(P(), { x:-63.5, z:-389 }) < 3.2);
    L.objective('', null);
    const { x, z } = P();
    const seen = await play_sunrise(L, {
      x: Math.max(-82, Math.min(-59,x)), z, light: SUNRISE, land: { x, z, yaw: .15, y: P().y },
      onEnd() { G.sky.set({ reset: true, ...PRESETS.cusco, ...CUSCO_SKY.sunrise, ...SUNRISE }); },
    });
    if (seen === 'instant' || seen === 'error') {
      const give = vista({ yaw: .2, pitch: .12, dist: 9, fov: 50, pace: 1.5 });
      await L.wait(6); await L.say(...S.sunrise); give();
    }
    // Leave the skyline unobstructed until he walks down the first slope.
    sc.tick(() => {
      if (P().z > -350) { L.unlock('ceques'); return false; }
    });
    seedOnTheRoad(L);
    L.objective('Go down to the city', { x: -62.4, y: gy(-62.4,-119), z: -119 });
    await L.until(() => P().z >= -123 && Math.abs(P().x+62.4)<5);
  },
};

// ------------------------------------------------------------------ 3. ENTRY. No resistance. A street one horse wide each side of running water; crowds silent, then not.
export const entry = {
  id: 'entry',
  async enter(L, { fresh }) {
    await begin(L, fresh, { sky: 'morning', x: -63.4, z: -118, yaw: 0, phase: 'entry', camp: false, smoke: 1, music: 'procession', amb: 'town' }); L.state.hush = true;
    const p = G.player; npc(L, 'manco', 'manco', -61.4, -118.6, 0).follow(p, { dist: .3, side: 1.7, speed: 4.4 }); npc(L, 'soto', 'soto', -63.8, -121, 0).follow(p, { dist: 11, side: -.6, speed: 4.4 }); npc(L, 'martinillo', 'martinillo', -61.2, -121.4, 0).follow(p, { dist: 12, side: 1, speed: 4.4 });
    npc(L, 'juan', 'juan', -63.6, -124, 0).follow(p, { dist: 12.6, side: -.8, speed: 4.4 }); npc(L, 'valverde', 'valverde', -61.6, -125, 0).follow(p, { dist: 13.6, side: .9, speed: 4.4 });
    // they have come out onto the sand as well: two banks of people and a lane between them, all the way to the stone of the Sun
    try { const A = [-51, -46], B = [-25, 0], d = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / d, uz = (B[1] - A[1]) / d, banks = [[], [], []]; for (const s of [-1, 1]) for (let r = 0; r < 7; r++) for (let i = 0; i < 40; i++) { const t = i / 39 * d + Math.sin(i * 7 + r * 3) * .3, o = s * (6.6 + r * 1.15 + Math.sin(i * 3.1 + r) * .25 + (i < 6 ? (6 - i) * .8 : 0)), x = A[0] + ux * t + uz * o, z = A[1] + uz * t - ux * o; if (x < -58.5 || z < -49.5 || (i * 5 + r * 3) % 11 === 0) continue; (r === 0 && i % 6 === 0 ? banks[2] : banks[(i + r) % 2]).push({ x, z, y: .03, yaw: Math.atan2(-uz * s, ux * s) + Math.sin(i * 5 + r) * .2 }); }
      ['commoner', 'commoner_f', 'inca_noble'].forEach((kind, k) => { const h = G.crowd.add({ kind, count: banks[k].length, positions: banks[k], anim: 'idle' }); const P0 = L.state.C.people ||= {}; (P0.square ||= []).push(h); }); } catch (e) { console.warn('banks', e.message); }
    try { const pos = []; for (let i = 0; i < 22; i++) pos.push({ x: -63.6 + (i % 2) * 2.2, z: -141 - Math.floor(i / 2) * 1.7, y: gy(-62.5, -141 - Math.floor(i / 2) * 1.7), yaw: 0 }); G.crowd.add({ kind: 'spaniard', count: pos.length, positions: pos, anim: 'march' })?.flow?.([[-62.5, -139], [-62.5, -58], [-46, -42], [-30, -30]], 1.5, { width: 2.4, onEnd: 'stop' }); } catch { }
  },
  async run(L) {
    const sc = L.state.sc, C = L.state.C, men = ['soto', 'juan'].map(i => L.actor(i)); L.objective('Enter the city', { x: -55, y: .1, z: -49 });
    await L.until(() => P().z > -100); await L.say(...S.entry);
    await L.reach(-56, -50, 6); L.objective('', null); const give = vista({ yaw: .85, pitch: -.03, dist: 8, fov: 66, height: .4, pace: 2 }); await L.wait(5.5);
    // silent, then not
    try { for (const h of C.people?.square || []) h.setAnim?.('cheer', { spread: 2.5 }); for (const h of C.people?.roofs || []) h.setAnim?.('wave', { spread: 3 }); } catch { } G.audio.sfx('crowd_roar'); L.state.hush = false; G.audio.music('cusco_glory', { fade: 3 });
    barks(L, sc, S.barks.streets, men, { first: 7, every: [16, 26] }); await L.wait(3); give();
    L.objective('Cross the sand to the stone of the Sun', { x: -18, y: .1, z: 4.6 }); await L.reach(-18, 5.4, 4.5);
    L.unlock('suyus'); await L.wait(1.5);
  },
};
