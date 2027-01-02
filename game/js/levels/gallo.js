// I. THE LINE IN THE SAND. Isla del Gallo, August 1527. Storm jade under a slot of sulphur. Verb: survive and choose.
// Stages: wake, forage, camp (the sick; optional Molina, optional Ruiz and the raft remembered), fire, climb, down, tafur, line, tide.
// Script: data/script/gallo.js (staged, not rewritten). World: gallo_world.js. Small things: gallo_bits.js.
import * as THREE from 'three';
import { G, clamp, lerp, damp } from '../core/ctx.js';
import { CANCEL } from '../core/level.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer as makePlayer } from '../game/player.js';
import { SCRIPT, reply } from '../data/script/index.js';
import { createAnimal, wander, flock } from '../chars/animals.js';
import { createHuman } from '../chars/human.js';
import { CAST } from '../chars/cast.js';
import { pathDist } from '../world/terrain.js';
import * as P from '../world/props.js';
import * as W from './gallo_world.js';
import * as B from './gallo_bits.js';
import { raiseCamp, fireSignal } from './gallo_signal.js';
import { createStorm } from './gallo_storm.js';
import { play_ship, play_fire } from '../cinema/gallo.js';

const S = SCRIPT.gallo, { Z, SPOT, TOP, TRAIL, GULLY } = W, PI = Math.PI, V3 = THREE.Vector3;
const gy = (x, z) => G.world.groundY(x, z), at = (x, d) => ({ x, z: Z(x, d) }), dn = p => p.z - W.shoreZ(p.x);
const bg = f => Promise.resolve().then(f).catch(e => { if (e !== CANCEL) console.error(e); });
const auto = () => !!G.test?.auto;
/** he wears his red cloak from the first morning to the last: the one hot colour on this coast */
const cloak = (p, on) => { try { p.human?.wear?.('cloak', on); } catch { } };
const createPlayer = o => { const p = makePlayer(o); cloak(p, true); return p; };
const NOP = () => { };

// ---------------------------------------------------------------- light and weather: one jade world, turned through a day
// The palette lives in gallo_world.js (it repaints PRESETS.gallo, so the filmed scenes share it); the tower of cloud in gallo_storm.js.
const SKY = {
  wake: { weather: 'rain', sunEl: 5, sunAz: 108, zenith: '#0b1a28', mid: '#2b5a66', horizon: '#e0a084', glow: '#ffb48c', fogColor: '#648a8e', sunColor: '#ffc0a0', exposure: 1.25, ambI: 1.35, sunI: 1.1, fogFar: 620 },  // first light, rain: rose under slate
  forage: { sunEl: 14, sunAz: 112, zenith: '#12333e', mid: '#3c8480', horizon: '#eacba2', fogFar: 1000, ambI: 1.25, exposure: 1.1 },   // it lifts for an hour
  camp: { sunEl: 12, sunAz: 118, dust: 0.3, dustH: 9, zenith: '#12303a', mid: '#3f7f7c', fogColor: '#8fa898', fogFar: 420, exposure: 1.05 },
  fire: { sunEl: 2.4, sunAz: 250, zenith: '#0a1230', mid: '#2c4668', horizon: '#ff8a50', glow: '#ff8a44', aerial: '#4a5a78', fogColor: '#7c6a72', sunColor: '#ff9a5c', ambSky: '#4a6a9a', ambGround: '#6a4a3a', cloudLit: '#e07a50', cloudMid: '#2a4560', cloudShade: '#0a1226', exposure: 0.85, sunI: 0.9, ambI: 0.85, fogFar: 800 },
  climb: { weather: 'rain', sunEl: 30, sunAz: 205, zenith: '#1a4a4a', mid: '#4a9484', horizon: '#bfd8a8', sunColor: '#e0f0c8', ambSky: '#8ad0b8', ambGround: '#6a7a50', exposure: 1.9, ambI: 2.6, sunI: 1.6, fogNear: 6, fogFar: 170, fogColor: '#74ac90', wind: 2.4 },
  top: { sunEl: 9, sunAz: 222, horizon: '#dcc092', fogFar: 2400, fogColor: '#6f9690', exposure: 1.12, ambI: 1.45, sunI: 2.0, wind: 2.2 },
  down: { sunEl: 10, sunAz: 240, fogFar: 1600, ambI: 1.6, exposure: 1.15 },
  beach: {},
  line: { sunEl: 13, sunAz: 244, exposure: 1.3, sunI: 2.5, ambI: 1.15, horizon: '#f2c48a', cloudShadow: 0 },                // the sun finds the slot
  tide: { sunEl: 3.4, sunAz: 256, zenith: '#091626', mid: '#265a66', horizon: '#f0ae74', glow: '#ffba78', exposure: 1.15, ambI: 1.6, fogFar: 1700 },
  night: { sunEl: -9, zenith: '#02060c', mid: '#0a1c26', horizon: '#15303a', glow: '#1c3c46', aerial: '#0e2630', fogColor: '#0c1e26', ambSky: '#2a4a60', cloudLit: '#1c3440', cloudMid: '#0e1e28', cloudShade: '#04090e', exposure: 0.6, sunI: 0.06, ambI: 0.42, fogFar: 700, stars: 0 },
  memory: { cloud: 0.4, deck: 0.05, cirrus: 0.5, bands: 0.5, sunEl: 26, sunAz: 205, zenith: '#1f7f92', mid: '#86c4b8', horizon: '#ffe6b4', glow: '#fff0c4', aerial: '#bcd8c4', fogColor: '#f2e2b4', fogNear: 8, fogFar: 260, ambSky: '#a8dcd8', ambGround: '#c8a870', sunColor: '#ffe8b8', sunI: 2.1, ambI: 1.2, exposure: 1.1, wind: 0.6, wet: 0 },
};
const MOOD = { wake: 'dawn', forage: 'day', camp: 'day', fire: 'ember', climb: 'wall', top: 'wall', down: 'evening', beach: 'evening', line: 'evening', tide: 'evening', night: 'night', memory: 'none' };
const sky = k => { G.sky.set({ reset: true, ...PRESETS.gallo, ...SKY[k] }); G.L.state.storm?.set(MOOD[k]); };
const skyTo = (k, dur) => { G.L.state.storm?.tween(MOOD[k], dur); return G.sky.tween({ ...PRESETS.gallo, ...SKY[k] }, dur); };

// ---------------------------------------------------------------- people
// The Thirteen, in the order they cross. [id, cast, name, look]
const T13 = [['ruiz', 'ruiz'], ['candia', 'candia'], ['peralta', 'rodelero', 'Cristóbal de Peralta', 3], ['soraluce', 'sailor', 'Domingo de Soraluce', 5], ['molina', 'molina'], ['ribera', 'settler', 'Ribera', 2],
  ['halcon', 'ballestero', 'Pedro Halcón', 4], ['torre', 'piquero', 'Juan de la Torre', 6], ['carrion', 'sailor_2', 'Antón de Carrión', 8], ['cuellar', 'arcabucero', 'Cuéllar', 1], ['briceno', 'rodelero', 'Alonso Briceño', 7], ['paz', 'sailor', 'Martín de Paz', 9], ['jaren', 'rodelero', 'García de Jarén', 11]];
const WHO = { Ribera: 'ribera', 'Juan Tafur': 'tafur', 'Cuéllar': 'cuellar', 'García de Jarén': 'jaren' };
const bare = { weapon: '', offhand: '' };
function man(L, id, x, z, yaw = 0, o = {}) { const t = T13.find(t => t[0] === id), cast = o.cast || t?.[1] || 'sailor', had = L.actor(id); const a = L.ensure(id, { cast, name: o.name || t?.[2], x, z, yaw, faction: 'spain', ...bare, human: { seed: o.seed ?? t?.[3] ?? 1, ...(cast === 'rodelero' || cast === 'piquero' || cast === 'ballestero' || cast === 'arcabucero' ? { hat: null } : {}) }, ...o.spec }); if (had && o.move !== false) a.place(x, z, yaw); a.ghost = false; return a; }
const lines = (L, beat) => beat.map(([w, t, o]) => [L.actor(WHO[w] || w) || w, t, o]);
const say = (L, beat) => L.say(...lines(L, beat));
const pose = (a, clip, o = { loop: true }) => { try { a.anim.play(clip, o); } catch { } return a; };
/** a one-shot action by the player: plays the clip, holds him for dur seconds */
const act = (L, clip, dur = 0.8, o) => { const p = G.player; p.anim.play(clip, o); return L.guard(new Promise(r => p.act(clip, dur, NOP, r))); };
const bark = (who, text, dur = 4) => G.ui.bark(who, text, dur);
function prints(L, who, zMin = -1e9) { let lx = 1e9, lz = 1e9, side = 1; L.tick(() => { const ps = typeof who === 'function' ? who() : who; for (const a of ps) { if (!a || a.dead) continue; const q = a._pr || (a._pr = { x: a.pos.x, z: a.pos.z, s: 1 }); if (Math.hypot(a.pos.x - q.x, a.pos.z - q.z) > 0.62 && a.pos.z > zMin) { q.x = a.pos.x; q.z = a.pos.z; q.s = -q.s; const c = Math.cos(a.yaw), s = Math.sin(a.yaw); G.fx.decal('foot', { x: a.pos.x + c * 0.1 * q.s, y: a.pos.y, z: a.pos.z - s * 0.1 * q.s }, { yaw: a.yaw, size: 0.15, life: 900, color: '#4c4b3c' }); } } void lx; void lz; void side; }); }

// ---------------------------------------------------------------- ambient life (fresh stages only: it lives in L.dyn)
function life(L, where = 'beach') {
  try {
    flock('seagull', 9, { x: 10, z: Z(10, -14), r: 40, h: 14, seed: 3 }); flock('pelican', 5, { x: -50, z: Z(-50, -30), r: 50, h: 9, seed: 5 });
    if (where === 'beach') { for (const [x, d] of [[-30, 3], [-44, 5], [-58, 2.5], [28, 12]]) wander(createAnimal('crab'), { x, z: Z(x, d), r: 5 }); const t = createAnimal('turtle'); wander(t, { x: 70, z: Z(70, 6), r: 4 }); }
    else { flock('parrot', 6, { x: 20, z: 60, r: 24, h: 11, seed: 9 }); wander(createAnimal('snake'), { x: SPOT.hut[0] + 5, z: SPOT.hut[1] - 5, r: 3 }); wander(createAnimal('hummingbird'), { x: 6, z: 44, r: 5, h: 1.4 }); }
  } catch (e) { console.warn('gallo life', e); }
}
/** the company at rest about the camp: who lies where */
function camp(L, { fire = false } = {}) {
  const sh = SPOT.shelters, sk = SPOT.sick, r = L.rng;
  man(L, 'ribera', sh[2][0] + 2.5, Z(sh[2][0], 19.5), 0.4, { move: false });
  const lie = (id, x, d, yaw, o) => pose(man(L, id, x, Z(x, d), yaw, o), 'sleep');
  lie('sick1', sk[0][0] - 0.5, sk[0][1] + 0.1, sk[0][2] + 1.6, { cast: 'sailor', seed: 12 }); lie('sick2', sk[1][0] - 0.5, sk[1][1] + 0.1, sk[1][2] + 1.6, { cast: 'sailor_2', seed: 13 }); pose(man(L, 'sick3', sh[1][0] + 0.8, Z(sh[1][0], sh[1][1] - 1.7), 3.3, { cast: 'rodelero', seed: 14 }), 'cower');
  lie('molina', SPOT.molina[0] - 0.5, SPOT.molina[1] + 0.1, SPOT.molina[2] + 1.6); pose(man(L, 'tender', sk[1][0] + 1.4, Z(sk[1][0], sk[1][1] - 1.5), 2.6, { cast: 'sailor', seed: 15 }), 'talk_calm');
  lie('sleeper', sh[0][0] - 0.5, sh[0][1] + 0.1, sh[0][2] + 1.6, { cast: 'piquero', seed: 16 }); man(L, 'ruiz', SPOT.ruiz[0], Z(SPOT.ruiz[0], SPOT.ruiz[1]), PI, { move: false });
  const f = SPOT.fire; [['sailor', -1.9, 0.5, 1.4, 'sailor', 20], ['sailor_2', 1.5, 1.4, -2.2, 'sailor_2', 21], ['fire3', 0.3, -2.0, 0.1, 'rodelero', 22], ['fire4', -1.2, -1.6, 0.7, 'ballestero', 23]].forEach(([id, dx, dd, yaw, cast, seed]) => { const a = man(L, id, f[0] + dx, Z(f[0] + dx, f[1] + dd), yaw, { cast, seed }); a.anim.setStance?.('sit'); });
  seat(L, ['sailor', 'sailor_2', 'fire3', 'fire4']); void fire; void r;
}
/** something to sit on, under whoever is sitting: read from where his hips really are, whatever body he has */
function seat(L, ids) {
  let n = 0.7; L.tick(dt => { n -= dt; if (n > 0) return; const v = new V3(); for (const id of ids) { const a = L.actor(id), h = a?.human?.bones?.hips; if (!h) continue; h.getWorldPosition(v); const g = gy(v.x, v.z), d = clamp(v.y - g - 0.06, 0.24, 0.62); const m = L.addDyn(B.stump(d), v.x - Math.sin(a.yaw) * 0.06, g, v.z - Math.cos(a.yaw) * 0.06, a.yaw); m.scale.x = 0.9 + (a.pos.x * 7 % 1 + 1) % 1 * 0.3; } return false; });
}
let hungerT = 0;
function mutter(L, kind = 'hunger', ids = ['sleeper', 'tender', 'fire3', 'sick3']) { const list = S.barks[kind]; let i = 0; hungerT = 14; L.tick(dt => { hungerT -= dt; if (L.state.memory || hungerT > 0 || G.mode !== 'play' || G.ui.busy) return; const p = G.player; for (const id of ids) { const a = L.actor(id); if (a && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 7) { bark(a, list[i++ % list.length], 4.5); hungerT = 34; break; } } }); }

// ---------------------------------------------------------------- the raft remembered (optional; begun by sitting with Ruiz)
function buildRaft(L) {
  // Leave the stern open for the player camera. Deck of canes at 0.86, from the scales (z -1.6) to its forward edge (z 3.1); the bare logs run on to the bow
  const g = new THREE.Group(); g.add(P.balsa_raft({ sail: true, hut: false, cargo: false })); const Y = 0.86, put = (o, x, z, ry = 0, y = Y) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const cloth = put(B.bale('#c8202c'), -1.25, 2.1, 0.2); put(B.bale('#1f5fae', 0.7), -1.45, 1.35, -0.3); put(B.bale('#e0a81e', 0.74), -1.3, 1.75, 1.2, Y + 0.36); put(B.bale('#7a1f6a', 0.66), 1.45, 0.1, 1.5);
  const heap = put(B.shellHeap(30, 0.46), 0.35, 2.45), lid = put(B.bale('#d8cdb0', 0.98), 0.35, 2.45, 0.3, Y + 0.3); lid.scale.set(1, 0.35, 1.9);
  put(B.shellHeap(22, 0.4), 1.25, 2.75, 1); put(B.shellHeap(24, 0.42), -0.55, 2.8, 2); put(B.shellHeap(20, 0.38), 0.2, 4.1, 2, 0.5); put(B.shellHeap(20, 0.38), -0.9, 4.6, 0.5, 0.5); put(P.basket({ fill: 'cotton' }), 1.6, 1.2);
  const stand = put(B.bale('#2a6a4a', 0.6), -0.75, -1.15, 0.1), bal = put(B.balance(1.25), -0.75, -1.15, 0.4, Y + 0.37); try { put(P.chest({ open: true, gold: true }), 0.45, -1.2, PI); put(P.goldware({ kind: 'crown' }), -0.1, -1.0, 0); } catch { }
  g.userData = { heap, lid, bal, Y, cloth, stand }; g.visible = false; L.add(g, 40, 0, -176, 0.5); return g;
}
async function raftMemory(L) {
  const p = G.player, raft = L.state.raft, u = raft.userData, home = { x: p.pos.x, z: p.pos.z, yaw: p.yaw }, was = L.state.skyKey || 'camp'; L.state.memory = true; L.objective('');
  await L.fade(true, 0.5); sky('memory'); G.audio.ambience('sea'); G.audio.music(null, { fade: 0.5 }); raft.visible = true; u.lid.visible = true; u.bal.visible = true; u.lid.position.set(0.35, u.Y + 0.3, 2.45); u.lid.rotation.z = 0;
  raft.updateWorldMatrix(true, true); const wp = (x, y, z) => raft.localToWorld(new V3(x, y, z)), s = wp(0.2, u.Y, 1.15); p.place(s.x, s.z, raft.rotation.y, s.y); p.setPlatform(raft, { w: 4.2, d: 4.7, z: 0.75, y: u.Y, rail: true }); p.stow?.(true); p.resetCamera(raft.rotation.y + 0.41, 0.57);
  // three of the raft's people, who do not leave it, and say nothing to him; and the pilot who took it
  const crew = [[-1.3, 5.3, PI - 0.3, 'tallan', 31], [0.1, 6.1, PI, 'tallan', 32], [1.2, 5.2, PI + 0.4, 'commoner_f', 33]].map(([x, z, ry, cast, seed], i) => { const q = wp(x, 0.52, z), a = L.ensure('raft' + i, { cast, x: q.x, z: q.z, y: q.y, yaw: raft.rotation.y + ry, faction: 'neutral', ...bare, human: { seed } }); a.noGravity = true; a.ghost = true; a.place(q.x, q.z, raft.rotation.y + ry, q.y); return a; });
  let t = 0; const bob = L.tick(dt => { t += dt; raft.position.y = 0.05 * Math.sin(t * 0.9); raft.rotation.z = 0.012 * Math.sin(t * 0.7); raft.rotation.x = 0.01 * Math.sin(t * 0.53 + 1); for (const a of crew) a.anim.lookAt?.(p); });
  await L.fade(false, 1.2);
  L.objective('Examine the scales beside the chest', wp(-.75, u.Y + .4, -1.15));
  // You can go straight to the scales. The cargo is there for the curious.
  const deck = [];
  let examining = false, took = false;
  const look = (x, z, label, fn) => {
    const h = L.interact(wp(x, u.Y + 0.4, z), label, async () => {
      if (examining) return;
      examining = true;
      h.remove();
      await fn();
      examining = false;
    }, { r: 1.65, once: false });
    deck.push(h);
  };
  look(-1.25, 2.1, 'Turn back the cloth', async () => { p.anim.play('land'); await L.wait(0.5); G.audio.sfx('page'); const c = u.cloth; let k = 0; L.tick(dt => { k = Math.min(1, k + dt * 1.6); c.children.forEach((m, i) => { m.position.x = i * 0.3 * k; m.rotation.y = i * 0.12 * k; }); return k < 1; }); });
  look(0.35, 2.45, 'Lift the mat', async () => { p.anim.play('land'); await L.wait(0.5); G.audio.sfx('page'); let k = 0; L.tick(dt => { k = Math.min(1, k + dt * 1.5); u.lid.position.y = u.Y + 0.3 + k * 0.1; u.lid.position.x = 0.35 + k * 0.95; u.lid.rotation.z = -k * 0.5; return k < 1; }); await L.wait(0.8); L.unlock('mullu');
    G.progress.choices.gallo_shell = 'mat';
    bark(p, 'A whole cargo of them.', 3);
   });
  look(-0.75, -1.15, 'Take up the balance', async () => {
    p.anim.play('land');
    await L.wait(0.5);
    took = true;
  });
  const swing = L.tick(() => { u.bal.userData.beam.rotation.z = 0.1 * Math.sin(t * 2); });
  bg(async () => {
    await L.wait(9);
    await L.until(() => took || !examining);
    if (!took) bark(L.actor('ruiz'), 'There, beside the chest. See the little pans?', 5);
  });
  await L.until(() => took);
  swing();
  L.objective('');
  deck.forEach(h => h.remove());
  // he holds it up: two pans the size of thumbnails, against all that sea
  const hand = new V3(); u.bal.visible = false; const b2 = L.addDyn(B.balance(1.25), 0, 0, 0); const hold = L.tick(() => { p.human.headPos?.(hand); b2.position.set(p.pos.x + Math.sin(p.yaw) * 0.42, (hand.y || p.pos.y + 1.6) - 0.32, p.pos.z + Math.cos(p.yaw) * 0.42); b2.rotation.y = p.yaw + 1.2; b2.userData.beam.rotation.z = 0.12 * Math.sin(G.time * 1.3); });
  p.freeze(true); p.yaw = raft.rotation.y - 0.5; p.human.setExpression?.('closed'); G.audio.sfx('coin'); { const f = new V3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), c = p.pos.clone().addScaledVector(f, 1.75).add(new V3(f.z * 0.75, 1.52, -f.x * 0.75)); await L.guard(p.setCameraMode('fixed', { pos: c.toArray(), look: b2, track: 0, fov: 30, cut: true })); } await L.wait(3.2); L.unlock('raft');
  await L.fade(true, 0.6); hold(); bob(); b2.removeFromParent(); for (const a of crew) a.remove(); p.setPlatform(null); p.freeze(false); p.stow?.(false); raft.visible = false; sky(was); ambience(was); p.place(home.x, home.z, home.yaw); p.setCameraMode('follow', { cut: true }); p.resetCamera(home.yaw); p.sheathe(true); G.audio.music('beach', { fade: 2 }); await L.fade(false, 0.8);
}
const ambience = k => { G.audio.ambience(k === 'climb' || k === 'top' ? 'jungle' : k === 'wake' ? 'rain' : 'sea'); };
/** a stage begun afresh cuts to its light; one walked into from the last finds the light already changing */
const begin = (L, k, music, fresh = true) => {
  if (fresh) {
    // The runner restores play from cutscene mode on a retry.
    if (G.mode === 'menu') G.mode = 'cutscene';
    L.state.raft.visible = false;
    L.state.memory = false;
    L.tick(dt => L.state.storm?.update(dt));
  }
  if (fresh || auto()) sky(k);
  else if (L.state.skyKey !== k) bg(() => skyTo(k, k === 'climb' ? 7 : 12));
  L.state.skyKey = k;
  ambience(k);
  if (music !== undefined) G.audio.music(music, { fade: 3 });
};

// ---------------------------------------------------------------- the ship, the boats, the men who go
function fleet(L, { far = false, rowers = false } = {}) {
  const st = L.state; if (!st.ship) { st.ship = L.add(P.caravel({ sails: 'full' }), SPOT.ship[0], 0, SPOT.ship[1], 2.0); st.boats = SPOT.boats.map(([x, d, ry]) => { const b = P.longboat({ oars: true }); L.add(b, x, 0.05, Z(x, d), PI + ry); return b; }); st.flag = P.banner({ kind: 'castile', h: 4.6 }); L.add(st.flag, 5.6, null, Z(5.6, 2.4), 1.2); }
  st.ship.visible = true; st.flag.visible = !far; st.ship.scale.setScalar(1); if (far) st.ship.position.set(60, 0, -640); else st.ship.position.set(SPOT.ship[0], 0, SPOT.ship[1]); st.ship.rotation.y = far ? 0.2 : 2.0; st.boats.forEach((b, i) => { const [x, d, ry] = SPOT.boats[i]; b.visible = !far; b.position.set(x, 0.12, Z(x, d)); b.rotation.set(0, PI + ry, 0); });
  if (rowers && !st.rowers) { st.rowers = []; st.boats.forEach((b, i) => { for (let k = 0; k < 4; k++) { const c = ['sailor', 'sailor_2', 'rodelero', 'settler'][(i + k) % 4], h = createHuman({ ...CAST[c].human, seed: 40 + i * 4 + k, ...(c === 'rodelero' ? { hat: null } : {}) }); h.anim.setStance('sit'); h.root.position.set((k % 2 ? 0.28 : -0.28), 0.0, -1.9 + k * 1.15); h.root.rotation.y = PI; b.add(h.root); for (let j = 0; j < 8; j++) h.update(0.12); st.rowers.push(h); } }); }
  if (st.rowers) st.rowers.forEach(h => h.root.visible = rowers);
}
/** Break up the files without random pairs sharing the same footprint.
 * The gap between each pair of files is a lane for the boat crew. */
function muster(i, r, boarding) {
  const b = SPOT.boats[i % 3], file = Math.floor(i / 3);
  const x = b[0] + (file % 2 ? -1 : 1) * (1.28 + Math.floor(file / 4) * 1.02) + (r() - .5) * .26;
  const d = (boarding ? .45 : 1.5) + (Math.floor(file / 2) % 2) * 1.14 + r() * .38;
  return { x, z: Z(x, d), yaw: PI + (r() - .5) * .85 };
}
function eighty(L, boarding = false) {
  const n = [26, 36, 48][G.quality] ?? 36;
  const positions = Array.from({ length: n }, (_, i) => muster(i, L.rng, boarding));
  return G.crowd?.add({ kind: 'spaniard', positions, anim: 'idle', variation: 1, seed: 7 });
}
const LINE = { get x() { return SPOT.line[0]; }, get z() { return Z(SPOT.line[0], SPOT.line[1]); } };
const waitAt = i => ({ x: LINE.x - 6.6 + (i % 7) * 2.2 + (i > 6 ? 1.1 : 0), z: LINE.z - 3.15 - (i > 6 ? 1.85 : 0) - (i % 3) * .24 });
const endAt = i => ({ x: LINE.x - 6.6 + (i % 7) * 2.2 + (i > 6 ? 1.1 : 0), z: LINE.z + 3.5 + (i > 6 ? 1.6 : 0) + (i % 2) * .37 });
function stand(a) {
  a.stop();
  a.anim.stop(.2);
  a.anim.setStance('relaxed');
  return a;
}
function thirteen(L, side) {
  return T13.map(([id], i) => {
    const q = side === 'south' ? endAt(i) : waitAt(i);
    const coming = id === 'ruiz' && side === 'north' && L.actor(id);
    const a = stand(man(L, id, q.x, q.z, side === 'south' ? PI : 0, { move: !coming }));
    if (coming) {
      a.follow(null);
      a.moveTo(q.x, q.z, { speed: 3.6, face: 0 });
    }
    return a;
  });
}
// Local tip positions from the planted draw_line take. The sword, sand and
// sound advance together even when the player is running at a low frame rate.
const stroke = [[1.50, -.56, 1.02], [1.75, -.56, 1.02], [2.15, -.28, 1.16], [2.60, .22, 1.16], [3.05, .86, .92]];
function cut(ln, x, t) {
  const n = stroke.findIndex(q => t <= q[0]);
  const [t1, x1, z1] = stroke[Math.max(n, 0)], [t0, x0, z0] = stroke[Math.max(n - 1, 0)];
  const k = n > 0 ? clamp((t - t0) / (t1 - t0)) : 0;
  const tx = x + lerp(x0, x1, k), tz = ln.z - 1.06 + lerp(z0, z1, k);
  return ln.extend(tx, tz) && { x: tx, y: gy(tx, tz) + .015, z: tz };
}
function layLine(L, full, x = LINE.x, z = LINE.z) {
  const ln = B.createLine(z, (xx, zz) => G.world.terrainAt(xx, zz));
  L.addDyn(ln.mesh);
  if (full) for (let i = 0; i <= 64; i++) cut(ln, x, 1.5 + 1.55 * i / 64);
  if (z === LINE.z) L.state.line = ln;
  return ln;
}
// Follow a short mark on foot, turning into the step and braking before
// reaching it. This never changes the camera-relative movement convention.
async function walkTo(L, x, z, speed = 2.9) {
  const p = G.player;
  p.stop();
  let done = false, pace = 0;
  // A stray obstacle must never leave input frozen. Stop at its edge if
  // the remaining distance no longer decreases for a full second.
  let best = Infinity, stalled = 0;
  p.control = dt => {
    const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
    if (d < best - .015) { stalled = 0; best = d; }
    else stalled += dt;
    if (d < .015 || stalled > 1) { p.anim.setLocomotion(0, 0, true); done = true; return; }
    const a = Math.atan2(dx, dz) - p.yaw;
    p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-17 * dt));
    pace = Math.min(pace + dt * 14, speed, Math.sqrt(18 * d));
    const travel = Math.min(d, pace * dt);
    p.pos.x += dx * travel / d;
    p.pos.z += dz * travel / d;
    p.anim.setLocomotion(pace, 0, true);
  };
  await L.until(() => done);
  p.control = null;
}
async function scoreSand(L, ln, x, speech = false) {
  const p = G.player, z = ln.z;
  await walkTo(L, x, z - 1.06);
  p.draw();
  if (speech) bark(p, S.line_draw.map(l => l[1]).join(' '), 4.25);
  const speed = speech ? 1 : 1.6;
  p.playRaw('draw_line', { speed });
  let t = 0, last = 0, finished = false;
  p.control = dt => {
    p.yaw += Math.atan2(-Math.sin(p.yaw), Math.cos(p.yaw)) * (1 - Math.exp(-15 * dt));
    t += dt * speed;
    if (t < 1.50 || finished) return;
    finished = t >= 3.05;
    const q = cut(ln, x, Math.min(t, 3.05));
    if (q && t - last > .10) {
      G.fx.burst('sand', q, { n: last ? 2 : 9, color: '#927355' });
      G.audio.sfx('step_sand', { vol: last ? .36 : .75, rate: .62 });
      last = t;
    }
  };
  await L.until(() => t >= 4.35);
  p.control = null;
  p.anim.stop(.25);
  p.sheathe(true);
}

function openBeach(L) {
  const st = L.state, gun = st.battery.gun.position;
  const x = -35, z = Z(x, 14), yaw = Math.atan2(gun.x - x, gun.z - z);
  createPlayer({ cast: 'pizarro_1527', x, z, yaw });
  life(L); camp(L);
  man(L, 'candia', x - 2.5, z - 1.6, 1.4);
  st.signalled = false;
  const crab = st.wakeCrab = createAnimal('crab');
  wander(crab, { x: x - 1, z: z - 4, r: .8 });
  crab.root.position.set(x - 1, gy(x - 1, z - 4), z - 4);
  fleet(L, { far: true });
  st.ship.position.set(75, 0, -114);
  st.ship.rotation.y = 1.1;
}

export default {
  sky: PRESETS.gallo, terrain: W.terrain, chronicle: S.chronicle,
  async build(L) { W.palette(); W.calmSea(); const st = L.state.storm = await createStorm(); L.group.add(st.mesh); W.plant(L); W.dress(L); L.state.battery = raiseCamp(L, Z); L.state.raft = buildRaft(L); const [wx, wd] = SPOT.water, leaf = B.dripLeaf(); L.add(leaf, wx, gy(wx, Z(wx, wd)), Z(wx, wd), 0.3); L.state.drip = leaf.localToWorld(leaf.userData.drip.clone()); },
  stages: [
    // Preserve the old save slots. Both a new voyage and a checkpoint
    // restart put the player on his feet, already looking down the gun.
    {
      id: 'wake',
      enter(L, { fresh }) { begin(L, 'forage', 'beach', fresh); openBeach(L); },
      async run() {},
    },
    {
      id: 'forage',
      next: L => L.state.signalled ? 'tafur' : 'camp',
      enter(L, { fresh }) {
        if (fresh) { begin(L, 'forage', 'beach', fresh); openBeach(L); }
      },
      async run(L) {
        const p = G.player, can = L.actor('candia'), gun = L.state.battery.gun;
        p.sheathe(true);
        bark(can, 'A sail, Captain! Fire the gun before she passes us!', 4);
        const st = L.state.forage = { crab: 0, shell: 0, water: 0 };
        const basket = P.basket({ fill: 'fish' }); basket.scale.setScalar(0.9); can.root.add(basket); basket.position.set(-0.42, 0.78, 0.18); can.follow(p, { dist: 2.6, side: -1.6, speed: 4.2 });
        L.objective('Signal the ship', gun, 'Walk to the cannon by the flag');
        const harvest = [];
        let busy = false;
        function gather(target, label, r, fn) {
          harvest.push(L.interact(target, label, async () => {
            if (busy) return;
            busy = true;
            try { await fn(); } finally { busy = false; }
          }, { r, once: false }));
        }
        gather(gun, 'Fire the signal', 3.1, async () => { L.state.signalled = true; });
        // crabs: they feel running feet and go under; walk, and they only sidle
        const crabs = [];
        if (L.state.wakeCrab && !L.state.wakeCrab.dead) crabs.push({ c: L.state.wakeCrab, hide: 0 });
        for (let i = -2; i < 8; i++) { const x = -4 + i * 6 + (i % 2) * 2, d = 1.2 + Math.abs(i * 1.7) % 5, c = createAnimal('crab'); wander(c, { x, z: Z(x, d), r: 4.5 }); c.root.position.set(x, gy(x, Z(x, d)), Z(x, d)); crabs.push({ c, hide: 0 }); }
        const near = { position: new V3(0, -99, 0) }; let told = false; L.state.crabs = crabs;
        const hide = L.tick(dt => { let b = null, bd = 1.65; const v = Math.hypot(p.vel.x, p.vel.z); for (const k of crabs) { if (k.got) continue; const q = k.c.root.position, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (k.hide > 0) { k.hide -= dt; if (k.hide <= 0 && d > 3) { k.c.root.visible = true; G.fx.burst('sand', q, { n: 4 }); } else if (k.hide <= 0) k.hide = 0.5; continue; } if (v > 5.2 && d < 4.2) { k.hide = 5; k.c.root.visible = false; G.fx.burst('sand', q, { n: 9 }); G.audio.sfx('step_sand', { pos: q, rate: 1.6 }); if (!told) { told = true; G.ui.hint?.('They feel running feet.', 5); } continue; } if (d < bd) { bd = d; b = k; } } near.k = b; if (b) near.position.copy(b.c.root.position); else near.position.set(0, -99, 0); });
        gather(near, 'Catch', 1.65, async () => { const k = near.k; if (!k || k.got) return; k.got = true; await act(L, 'land', 0.45); k.c.root.visible = false; k.c.dead = true; G.fx.burst('sand', k.c.root.position, { n: 6 }); G.audio.sfx('splash', { vol: 0.4, rate: 1.5 }); st.crab++; });
        // shellfish: a knife between shell and rock
        for (const [x, d] of SPOT.shellRocks) { const zz = Z(x, d), y = Math.max(gy(x, zz), 0.1), m = B.shellClump(10); const rock = G.flora.place('rock', x, zz - 0.5, { scale: 0.9, collide: false }); void rock; L.addDyn(m, x, y + 0.06, zz); gather(m, 'Pry loose', 1.7, async () => { await act(L, 'land', 0.8); G.audio.sfx('stone_hit', { vol: 0.5 }); G.fx.burst('stone', m.position, { n: 5 }); m.removeFromParent(); st.shell++; }); }
        // rainwater: stand where the leaf lets go of it
        const dp = L.state.drip;
        gather(dp, 'Fill the skin', 2, async () => {
          await act(L, 'land', 1);
          G.audio.sfx('splash', { vol: 0.5 });
          st.water++;
        });

        // The men have been foraging since before he woke. A catch or a visit
        // to either end of camp brings Candía over with the last of it.
        const visiting = () => ['ruiz', 'sick1', 'sick2', 'sick3', 'molina', 'sailor'].some(id => {
          const q = L.actor(id).pos;
          return Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 5;
        });
        // A sailor with a basket is also a way in if the player wanders
        // past the catch or gets out ahead of the conversation.
        let asked = false;
        gather(can, 'Share rations at camp', 1.9, async () => { asked = true; });
        await L.until(() => !busy && (L.state.signalled || asked || st.crab || st.shell || st.water || visiting()));
        harvest.forEach(h => h.remove());
        hide();
        for (const k of crabs) if (!k.got) k.c.root.visible = true;
        L.objective('');
        if (L.state.signalled) {
          can.stop();
          await fireSignal(L);
          basket.removeFromParent();
          L.tick(() => { bg(() => L.fade(false, .4)); return false; });
          return;
        }
        L.state.ship.visible = false;
        await L.guard(Promise.race([L.until(() => can.pos.distanceTo(p.pos) < 4), L.wait(1.2)]));
        if (st.crab) await say(L, S.candia_crabs);
        const pick = await L.choice(S.choices.gallo_crab); L.state.crab = pick;
        if (pick === 'self') { await act(L, 'eat', 2.2); await say(L, S.gallo_crab__self); }
        await say(L, S.candia_shell);
        can.stop();
        // Cross the sand in sight of the player. He can be ignored or overtaken.
        bg(async () => {
          const r = L.actor('ruiz').pos;
          await can.moveTo(r.x - 1.6, r.z - 1.5, { speed: 2.7, timeout: 32 });
          can.face(p);
          await L.wait(8);
          await can.moveTo(SPOT.shelters[2][0] + 3, Z(SPOT.shelters[2][0], 18.5), { speed: 1.7 });
          basket.removeFromParent();
        });
      },
    },
    // ============================================================ 3. CAMP: water, a hand, a word. Molina's soup. Ruiz's shell.
    {
      id: 'camp',
      enter(L, { fresh }) { begin(L, 'camp', 'beach', fresh); if (fresh) { const q = at(-5, 13); createPlayer({ cast: 'pizarro_1527', x: q.x, z: q.z, yaw: 1.05 }); life(L); camp(L); } },
      async run(L) {
        const p = G.player, crabPick = L.state.crab ?? G.progress.choices?.gallo_crab; let helped = false, occupied = false;
        mutter(L, 'hunger');
        L.state.memory = false;
        // Walking dialogue leaves input live. Keep one visit from cutting
        // another short, and retire unused prompts when the fire falls quiet.
        const visits = [];
        function visit(a, label, fn, { r }) {
          const h = L.interact(a, label, async () => {
            if (occupied) return;
            occupied = true;
            h.remove();
            try { await fn(); } finally { occupied = false; }
          }, { r, once: false });
          visits.push(h);
        }
        const s1 = L.actor('sick1'), s2 = L.actor('sick2'), s3 = L.actor('sick3'), tender = L.actor('tender'), mol = L.actor('molina');
        visit(s1, 'Give him water', async () => { await act(L, 'land', 0.7); G.audio.sfx('splash', { vol: 0.3, rate: 1.4 }); s1.anim.play('drink'); await L.wait(1.6); pose(s1, 'sleep'); helped = true; }, { r: 2 });
        visit(s2, 'Look at him', async () => { p.face?.(s2); bark(p, S.barks.pizarro[1], 3.5); await L.wait(0.8); await L.guard(Promise.race([tender.moveTo(s2.pos.x + 0.7, s2.pos.z - 0.5, { speed: 1.4 }), L.wait(4)])); pose(tender, 'kneel_pray', {}); s2.yaw += 0.9; pose(s2, 'wounded'); await L.wait(1.4); helped = true; }, { r: 2 });
        visit(s3, 'Get him on his feet', async () => { bark(p, S.barks.pizarro[0], 3.5); await L.wait(0.9); s3.anim.play('wake'); await L.wait(2.2); s3.anim.stop?.(0.3); s3.moveTo(SPOT.fire[0] + 2.4, Z(SPOT.fire[0], SPOT.fire[1] - 1.4), { speed: 1.0 }); helped = true; }, { r: 2 });
        // optional: Molina and the hide that is trying to become soup
        const pot = L.addDyn(B.helmetPot(), SPOT.molina[0] + 1.4, null, Z(SPOT.molina[0] + 1.4, SPOT.molina[1] - 1.8)); pot.position.y += 0.18; const steam = G.fx.emitter('steam', pot.position.clone().setY(pot.position.y + 0.4), { rate: 5, size: 0.5 });
        visit(mol, 'Tend to Molina', async () => { mol.anim.play('wake'); mol.anim.setStance?.('relaxed'); await act(L, 'land', 0.5); if (crabPick === 'sick') { await say(L, S.gallo_crab__sick); mol.anim.play('eat'); await L.wait(1.5); } await say(L, S.sick_shelter); helped = true; }, { r: 2.2 });
        // optional: Ruiz, a red shell, and what was on the raft
        const ruiz = L.actor('ruiz'), shell = L.addDyn(B.spondylus(0.13), ruiz.pos.x + 0.6, ruiz.pos.y + 0.56, ruiz.pos.z + 0.1), bal = L.addDyn(B.balance(1.1), ruiz.pos.x + 0.95, ruiz.pos.y + 0.5, ruiz.pos.z + 0.1); shell.rotation.z = 0.3;
        const sick = () => L.objective('See to the sick', mol, 'Molina is beside the cooking pot');
        const fire = at(...SPOT.fire);
        const atFire = () => Math.hypot(p.pos.x - fire.x, p.pos.z - fire.z);
        sick();
        visit(ruiz, 'Ask about the shell', async () => {
          L.state.memory = true;
          ruiz.face(p);
          await say(L, S.ruiz_shell.slice(0, 2));
          await raftMemory(L);
          await say(L, S.ruiz_shell.slice(2));
          L.state.memory = false;
          if (helped) {
            L.objective('Go to the fire under the rocks', fire);
            G.audio.music('lament', { fade: 2 });
            sky('fire');
          } else {
            sick();
            bark(ruiz, 'Molina’s awake. I heard him coughing under the palms.', 5);
          }
        }, { r: 3 });
        // A player who hears the men singing can walk directly to them.
        await L.until(() => !occupied && (helped || atFire() < 16));
        const f = { x: fire.x, y: gy(fire.x, fire.z) + 0.15, z: fire.z };
        L.state.flame = G.fx.fire(f, { size: 1.3, light: true });
        bg(() => skyTo('fire', auto() ? 0.2 : 40));
        G.audio.music('lament', { fade: 6 });
        L.objective('Go to the fire under the rocks', fire);
        if (atFire() > 16) bark(tender, 'Hear them singing down by the rocks?', 4);
        steam.rate = 3;
        await L.until(() => !occupied && atFire() < 10);
        visits.forEach(h => h.remove());
      },
    },
    // ============================================================ 4. FIRE: a tune stops dead when he walks into the light
    {
      id: 'fire',
      enter(L, { fresh }) { if (fresh) { begin(L, 'fire', 'lament'); const q = at(SPOT.fire[0] + 24, 13); createPlayer({ cast: 'pizarro_1527', x: q.x, z: q.z, yaw: -1.55 }); life(L); camp(L); } else { begin(L, 'fire', undefined, false); return; } const f = SPOT.fire, fz = Z(f[0], f[1]); L.state.flame = G.fx.fire({ x: f[0], y: gy(f[0], fz) + 0.15, z: fz }, { size: 1.3, light: true }); },
      async run(L) {
        const p = G.player, f = SPOT.fire, fz = Z(f[0], f[1]), singers = ['sailor', 'sailor_2', 'fire3', 'fire4'].map(id => L.actor(id)); for (const a of singers) pose(a, 'talk_calm');
        L.objective('Go to the fire under the rocks', { x: f[0], y: gy(f[0], fz), z: fz });
        await L.until(() => Math.hypot(p.pos.x - f[0], p.pos.z - fz) < 8.5);
        G.audio.music(null, { fade: .15 });
        for (const a of singers) { a.anim.stop?.(.15); a.anim.lookAt?.(p); }
        L.objective('');
        await say(L, S.fire_hush); await say(L, S.over_the_fire);
        for (const a of singers) a.anim.lookAt?.(null); const ruiz = L.actor('ruiz'); ruiz.anim.setStance?.('relaxed'); ruiz.follow(p, { dist: 3, side: 1.2, speed: 4.4 });
        L.objective('Climb to the lookout', { x: TRAIL[1][0], y: TRAIL[1][2], z: TRAIL[1][1] }, 'Nobody has relieved him since yesterday'); await L.until(() => p.pos.x > f[0] + 30);
      },
    },
    // ============================================================ 5. CLIMB: the dripping trees, the log, the rock, the crown. Nobody speaks.
    {
      id: 'climb',
      enter(L, { fresh }) { begin(L, 'climb', null, fresh); G.audio.ambience('rain'); if (fresh) { createPlayer({ cast: 'pizarro_1527', x: TRAIL[0][0] - 2, z: TRAIL[0][1] - 2, yaw: -0.3 }); life(L, 'jungle'); const r = man(L, 'ruiz', TRAIL[0][0] - 4, TRAIL[0][1] - 4, 0.3); r.follow(G.player, { dist: 3, side: 1.2, speed: 4.4 }); } man(L, 'lookout', TOP.x - 5.2, TOP.z - 3.2, 1.2, { cast: 'sailor', seed: 17 }); L.state.ship = L.state.ship || null; fleet(L, { far: true }); L.state.ship.visible = false; },
      async run(L) {
        const p = G.player, ruiz = L.actor('ruiz'), look = L.actor('lookout'); L.objective('Climb to the lookout', { x: TOP.x, y: 48.6, z: TOP.z });
        L.state.storm.calm = false;
        L.state.flame?.remove?.();
        // Ruiz knows where the path leaves the beach. Give him a head start
        // and let him wait at the first bend, without gating the player's route.
        const stopLead = leadOn(L, ruiz, [[-22, 7], [-8, 7], [7, 8], ...TRAIL.slice(0, 4)], 4.6);
        // the storm walks over the island
        let lt = 6; const stopStorm = L.tick(dt => { lt -= dt; if (lt < 0) { lt = 7 + L.rng() * 9; G.sky.lightning?.(); } });
        // things on the way: the empty house, the log, the rock
        const [hx, hz] = SPOT.hut; bg(async () => { await L.reach(hx + 2, hz - 2, 5); G.audio.stinger('discovery'); L.unlock('ceiba_canoe'); });
        bg(async () => { await L.until(() => p.pos.y > 19 && p.pos.y < 26 && p.pos.x > 56); let t = 0, y0 = p.pos.y; await L.until(() => { t += G.dt; if (p.pos.y > y0 + 1.5) { y0 = p.pos.y; t = 0; } return t > 9 || p.pos.y > 27; }); if (p.pos.y < 27) G.ui.hint?.('Walk into the rock and keep pushing to climb', 6); });
        // Ruiz will not be left behind by a fall or a rock step
        const catchUp = L.tick(() => { if (ruiz && !ruiz._go && Math.hypot(ruiz.pos.x - p.pos.x, ruiz.pos.z - p.pos.z) > 16 && p.grounded !== false && p.state === 'move') { const q = nearTrail(p.pos, -5); ruiz.place(q.x, q.z, p.yaw); } });
        await L.until(() => Math.hypot(p.pos.x - TOP.x, p.pos.z - TOP.z) < 10 && p.pos.y > 46);
        stopStorm(); stopLead(); catchUp();
        // AWE: the green wall of a continent, lightning far inside it. Five seconds and no one says a word.
        G.ui.setObjective(''); G.ui.marker(null); ruiz.follow(null); ruiz.moveTo(TOP.x + 1.5, TOP.z + 2.2, { speed: 1.5, face: PI / 2 }); bg(() => skyTo('top', auto() ? 0.2 : 5)); G.audio.stinger('vista');
        // Free orbit. A player scanning past the headland can catch the sail
        // before anyone speaks. Let the watch do the work if we look inland.
        L.state.sawSailFirst = undefined;
        const fed = (L.state.crab ?? G.progress.choices?.gallo_crab) === 'lookout';
        p.setCameraMode('vista', { yaw: PI / 2 - .12, pitch: .02, dist: 8.5, fov: 72, height: 2.4, pace: 2.2, ease: 2.8, orbit: 0 });
        const ship = L.state.ship;
        ship.position.set(70, 0, -560);
        ship.rotation.y = .15;
        ship.visible = true;
        let sv = 5.5;
        const stopSail = L.tick(dt => {
          ship.position.z += sv * dt;
          ship.position.x -= sv * .1 * dt;
          if (ship.position.z > -150) sv = damp(sv, 0, .5, dt);
        });
        let elapsed = 0, seen = 0, flashed = false, pointed = false;
        await L.until(() => {
          elapsed += G.dt;
          if (!flashed && elapsed >= 2.9) { flashed = true; G.sky.lightning?.(); }
          const bearing = Math.atan2(ship.position.x - p.pos.x, ship.position.z - p.pos.z);
          const looking = Math.cos(p.cam.viewYaw - bearing) > .985 && Math.abs(p.cam.viewPitch - .06) < .17;
          seen = looking && elapsed > 2.8 ? seen + G.dt : 0;
          if (seen >= .36) return true;
          if (!pointed && elapsed >= (fed ? 4.3 : 6.4)) {
            pointed = true;
            look.face(ship.position);
            pose(look, 'point', { loop: false });
            if (fed) bark(look, S.barks.lookout[2], 3);
          }
          return elapsed >= (fed ? 6.6 : 8.5) || p.pos.y < 43;
        });
        const first = seen >= .36 && !pointed;
        L.state.sawSailFirst = first;
        ruiz.face(ship.position);
        look.face(ship.position);
        if (first) { p.face(ship.position); pose(p, 'point', { loop: false }); }
        p.setCameraMode('vista', { look: ship, pitch: .085, dist: 6, side: 1.65, fov: 34, pace: 2.2, ease: first ? 1.7 : 3.4 });
        await L.wait(first ? 1.9 : 3.8);
        await say(L, first ? S.lookout_first : S.lookout_sail);
        await L.wait(1.3);
        if (fed) { look.face(p); await L.wait(0.5); await L.say([look, S.gallo_crab__lookout[0][1], S.gallo_crab__lookout[0][2]]); }
        stopSail(); bark(look, S.barks.lookout[1], 5); L.unlock('gorgona'); p.setCameraMode('follow', { ease: 2.5 });
      },
    },
    // ============================================================ 6. DOWN: the mud gully, a ship coming to anchor
    {
      id: 'down',
      enter(L, { fresh }) { begin(L, 'down', 'beach', fresh); if (fresh) { createPlayer({ cast: 'pizarro_1527', x: TOP.x - 2, z: TOP.z - 1, yaw: -2.6 }); life(L, 'jungle'); man(L, 'ruiz', TOP.x + 1.5, TOP.z + 2.2, 2); man(L, 'lookout', TOP.x - 5.2, TOP.z - 3.2, 1.2, { cast: 'sailor', seed: 17 }); fleet(L, { far: true }); L.state.ship.position.set(56, 0, -300); } },
      async run(L) {
        const p = G.player, ship = L.state.ship, ruiz = L.actor('ruiz'); ruiz?.follow(p, { dist: 4, side: 1, speed: 6 }); L.objective('Get down to the beach', { x: GULLY[0][0], y: GULLY[0][2], z: GULLY[0][1] }, 'The mud gully is quickest');
        const stopLead = leadOn(L, ruiz, GULLY.slice(0, 4), 5.1);
        if (ruiz) p.setCameraMode('vista', { yaw: -2.6, pitch: .33, dist: 6, fov: 65, ease: 2, hold: 3, pace: 3.4 });
        let sv = 6; const approach = L.tick(dt => { const tx = SPOT.ship[0], tz = SPOT.ship[1], d = Math.hypot(ship.position.x - tx, ship.position.z - tz); sv = d < 40 ? damp(sv, 0.4, 1, dt) : sv; if (d > 1.5) { ship.position.x += (tx - ship.position.x) / d * sv * dt; ship.position.z += (tz - ship.position.z) / d * sv * dt; ship.rotation.y = damp(ship.rotation.y, d < 60 ? 2.0 : 0.15, 0.4, dt); } });
        // the gully is a slide: once he is in it the mud does the rest
        let inG = false, hinted = false, mudT = 0; const slide = L.tick(dt => { const d = pathDist(p.pos.x, p.pos.z, GULLY), on = d < 2.6 && p.pos.y > 4 && p.pos.y < 45.5; if (on && !inG && !hinted) { hinted = true; G.ui.marker(at(40, 12)); G.ui.hint?.('{sprint} downhill, then {dodge}: slide', 6); } inG = on; if (on && p.state === 'slide') { mudT -= dt; if (mudT < 0) { mudT = 0.12; G.fx.burst('dust', p.pos, { n: 3, color: '#3d3423' }); } const q = nearPath(GULLY, p.pos, 4); p.impulse?.(new V3(q.x - p.pos.x, 0, q.z - p.pos.z).normalize().multiplyScalar(9 * dt)); } if (ruiz && !ruiz._go && Math.hypot(ruiz.pos.x - p.pos.x, ruiz.pos.z - p.pos.z) > 20 && p.state === 'move') ruiz.place(p.pos.x - Math.sin(p.yaw) * 4, p.pos.z - Math.cos(p.yaw) * 4, p.yaw); });
        await L.until(() => dn(p.pos) < 26 && p.pos.y < 4);
        stopLead(); approach(); slide(); G.ui.marker(null);
      },
    },
    // ============================================================ 7. TAFUR: leave for every man; and a ball of cotton yarn
    {
      id: 'tafur',
      enter(L, { fresh }) {
        begin(L, 'beach', null, fresh);
        if (fresh) {
          const q = at(-16, 11);
          createPlayer({ cast: 'pizarro_1527', x: q.x, z: q.z, yaw: PI / 2 });
          life(L);
        }
        fleet(L);
        L.state.crowd = eighty(L);
        thirteen(L, 'north');
        const t = at(2.4, 9.7);
        man(L, 'tafur', t.x, t.z, -.8, { cast: 'jinete', name: 'Juan Tafur', seed: 2, spec: { human: { seed: 2, hat: null } } });
        // Camp actors are reused. Cancel their previous movement AND pose
        // before moving them off their stools.
        [['sailor', -12, 5.2], ['sailor_2', 4.5, 9.1], ['guard1', 6.1, 7.5], ['guard2', 7.3, 6.9]].forEach(([id, x, d], i) => {
          stand(man(L, id, x, Z(x, d), -.8, { name: i > 1 ? 'Soldier' : undefined, cast: i > 1 ? 'rodelero' : id, seed: 20 + i, spec: i > 1 ? { weapon: 'halberd' } : {} }));
        });
      },
      async run(L) {
        const p = G.player, taf = L.actor('tafur'), poet = L.actor('sailor_2');
        L.objective('Meet Captain Tafur by the boats', taf);
        taf.face(p);
        pose(taf, 'beckon', { loop: false });
        await L.reach(taf.pos.x, taf.pos.z, 4.4);
        L.objective('');
        L.cutscene(true);
        taf.face(p);
        p.yaw = Math.atan2(taf.pos.x - p.pos.x, taf.pos.z - p.pos.z);
        L.cam.twoShot(p, taf, { side: 1, dist: 4.2 });
        await say(L, S.tafur_lands);
        const palm = taf.human.mounts.R;
        const yarn = B.yarn();
        yarn.position.x = .044;
        palm.add(yarn);
        pose(taf, 'read');
        L.cam.closeup(taf, { side: -.55, up: -.22, dist: 2.1, fov: 40 });
        await say(L, [...S.tafur_yarn, ...S.tafur_verse]);
        L.unlock('verse');
        yarn.removeFromParent();
        yarn.traverse(o => o.geometry?.dispose());
        taf.anim.stop(.3);
        L.cutscene(false);
        const pick = await L.choice(S.choices.gallo_verse);
        poet.face(p);
        L.cutscene(true);
        L.cam.twoShot(taf, poet, { side: 1, dist: 3.5 });
        await say(L, reply(S, 'gallo_verse', pick));
        L.state.crowd?.moveTo(i => muster(i, L.rng, true), 1.2, { stagger: .45 });
        G.audio.sfx('crowd_roar', { vol: .22 });
        ['sailor', 'sailor_2', 'guard1', 'guard2'].forEach((id, i) => {
          const b = SPOT.boats[Math.min(i, 2)], x = b[0] + (i === 3 ? 1.45 : -.25);
          L.actor(id).moveTo(x, Z(x, 3.5), { speed: 1.7 + i * .18 });
        });
        L.cam.twoShot(p, taf, { side: 1, dist: 4 });
        await say(L, S.men_leave);
        L.cutscene(false);
        taf.moveTo(2.4, Z(2.4, 3.6), { speed: 2, face: 0 });
      },
    },
    // ============================================================ 8. THE LINE
    {
      id: 'line',
      enter(L, { fresh }) {
        begin(L, 'line', null, fresh);
        if (fresh) {
          createPlayer({ cast: 'pizarro_1527', x: LINE.x + 2, z: LINE.z + .4, yaw: -PI / 2 });
          life(L);
          fleet(L);
          L.state.crowd = eighty(L, true);
          const t = at(2.4, 3.6);
          man(L, 'tafur', t.x, t.z, 0, { cast: 'jinete', name: 'Juan Tafur', seed: 2, spec: { human: { seed: 2, hat: null } } });
          thirteen(L, 'north');
        }
        layLine(L, false);
      },
      async run(L) {
        const p = G.player, x = LINE.x, z = LINE.z, y = gy(x, z), men = T13.map(t => L.actor(t[0]));
        prints(L, () => [p, ...men], z - 14);
        const mark = { x, z, y };
        L.objective('Draw a line in the sand', mark);
        await L.useOnce(mark, 'Draw the line', { r: 4.2 });
        L.objective('');
        p.freeze(true);
        p.setCameraMode('fixed', { pos: [x + 1.8, y + 1.34, z + 3.2], look: [x, y + .72, z - .68], fov: 42, ease: .65 });
        await scoreSand(L, L.state.line, x, true);
        L.unlock('line');
        const pick = await L.choice(S.choices.gallo_line);
        const answer = reply(S, 'gallo_line', pick);
        if (answer.length) bark(p, answer[0][1], 2.7);

        p.setCameraMode('fixed', { pos: [x - 4.8, y + .91, z + 2.2], look: [x, y + .92, z + .16], fov: 42, ease: .6 });
        L.objective('Step towards Peru');
        const clear = G.ui.hint('{interact}  Cross the line', 0);
        await L.until(() => G.mode === 'play' && (G.input.down('interact') || Math.hypot(G.input.move.x, G.input.move.y) > .3));
        clear();
        L.objective('');
        await walkTo(L, x, z + 1.64, 2.15);

        // One dissenter starts the rush, depending on the appeal. The men
        // walk parallel paths into two ranks without blocking the rescue.
        const first = { gold: 'cuellar', god: 'peralta', glory: 'candia' }[pick];
        const jar = L.actor('jaren');
        const jq = { x: x + 1.13, z: z - .68 };
        men.forEach((a, i) => {
          if (a === jar) return;
          bg(async () => {
            if (a.id !== first) await L.wait(.23 + (i % 4) * .21 + (i > 6 ? .35 : 0));
            const e = endAt(i);
            await L.guard(a.moveTo(e.x, e.z, { speed: 2.23 + (i % 3) * .32 + (i > 6 ? .6 : 0), face: PI, stop: .18 }));
          });
        });
        p.setCameraMode('fixed', { pos: [x - 1.6, y + 2.35, z + 4.95], look: [x + .6, y + 1, z - 1.5], fov: 55, ease: .68 });
        p.control = dt => {
          p.yaw += (PI - p.yaw) * (1 - Math.exp(-8 * dt));
          p.anim.setLocomotion(0, 0, true);
        };
        await L.guard(jar.moveTo(jq.x, jq.z, { speed: 2.45, face: 0, stop: .12, timeout: 3.3 }));
        jar.anim.setStance('kneel');
        pose(jar, 'wounded');
        p.control = null;
        p.freeze(false);
        p.resetCamera(PI);
        p.setCameraMode('follow', { ease: .68 });
        bark(jar, S.cross_jaren[0][1], 3.5);
        L.objective('Help Jarén across', jar, 'Or cut a new line behind him.');
        let rescue;
        const carry = L.interact(jar, 'Help Jarén across', () => { rescue = 'carry'; }, { r: 3.7 });
        const redraw = L.interact({ x: jq.x, y, z: jq.z - 1.65 }, 'Move the line behind him', () => { rescue = 'redraw'; }, { r: 1.7 });
        await L.until(() => rescue);
        carry.remove();
        redraw.remove();
        L.objective('');
        p.freeze(true);
        const jx = jar.pos.x, jz = jar.pos.z;
        if (rescue === 'redraw') {
          const ln = layLine(L, false, jx, jz - .95);
          await scoreSand(L, ln, jx, false);
        } else {
          await walkTo(L, jx, jz + .67);
          jar.anim.stop(.3);
          jar.anim.setStance('relaxed');
          p.anim.play('drag', { loop: true });
          // Keep his feet advancing with the pull instead of allowing the
          // unpiloted actor update to reset him to idle on every frame.
          jar.stop();
          jar.control = NOP;
          const distance = z + 1.18 - jz;
          let t = 0;
          p.control = dt => {
            t = clamp(t + dt / 1.72);
            const s = t * t * (3 - 2 * t);
            const pace = distance * 6 * t * (1 - t) / 1.72;
            p.yaw = PI;
            p.pos.z = jz + .67 + distance * s;
            p.anim.setLocomotion(pace, 0, true);
            jar.pos.z = jz + distance * s;
            jar.anim.setLocomotion(pace, 0, true);
          };
          await L.until(() => t === 1);
          p.control = null;
          jar.control = null;
          p.anim.stop(.32);
          pose(jar, 'wounded');
        }
        p.freeze(false);
        L.cutscene(true);
        L.cam.twoShot(p, jar, { dist: 3.4 });
        await say(L, S.thirteen);
        L.unlock('thirteen');
        L.cutscene(false);
      },
    },
    // ============================================================ 9. TIDE: the sail shrinks; footprints on one side only; one fire
    {
      id: 'tide',
      enter(L, { fresh }) { begin(L, 'tide', null, fresh); if (fresh) { createPlayer({ cast: 'pizarro_1527', x: LINE.x, z: LINE.z + 2.2, yaw: PI }); life(L); fleet(L, {}); const t = at(2, 2.6); man(L, 'tafur', t.x, t.z, 0, { cast: 'jinete', name: 'Juan Tafur', seed: 2, spec: { human: { seed: 2, hat: null } } }); thirteen(L, 'south'); layLine(L, true); } fleet(L, { rowers: true }); G.crowd?.clear?.(); for (const id of ['sailor', 'sailor_2', 'guard1', 'guard2']) L.remove(id); },
      async run(L) {
        const p = G.player, st = L.state, z0 = LINE.z, taf = L.actor('tafur'), ruiz = L.actor('ruiz'), men = T13.map(t => L.actor(t[0])); prints(L, () => [p, ruiz], z0 - 14);
        // their corn, tipped out on the wet sand
        const mq = at(LINE.x + 7.5, 4.6), spill = L.addDyn(B.maizeSpill(170), mq.x, gy(mq.x, mq.z) + 0.01, mq.z), sack = L.addDyn(P.sack(), mq.x + 1.2, null, mq.z - 0.4); sack.rotation.z = 1.35; sack.position.y += 0.2; void spill;
        taf.face(p);
        L.cutscene(true);
        L.cam.closeup(taf, { dist: 2.6, fov: 38, up: -.18 });
        await say(L, S.tafur_refuses);
        L.cutscene(false);
        // Ruiz crosses back. The boats pull. The ship stands out.
        const b0 = st.boats[1]; ruiz.moveTo(b0.position.x, b0.position.z + 2.2, { speed: 1.6 }).then(() => { ruiz.ghost = true; ruiz.root.visible = false; }); taf.moveTo(st.boats[0].position.x + 1, st.boats[0].position.z + 2.2, { speed: 1.6 }).then(() => { taf.root.visible = false; });
        await L.wait(1.25); st.flag.visible = false;
        // the ship tears away from them (filmed); it lands with the boats aboard and a sail four hundred metres out
        await play_ship(L, { land: { x: LINE.x - 1.6, z: z0 + 1.3, yaw: PI }, onEnd() { st.ship.visible = true; st.ship.position.set(40, 0, -430); st.ship.rotation.set(0, PI - 0.25, 0); for (const b of st.boats) b.visible = false; for (const a of [ruiz, taf]) if (a) { a.stop?.(); a.ghost = true; a.root.visible = false; } } }); const ship = st.ship; let bt = 0; G.audio.music('lament', { fade: 4 });
        L.tick(dt => { bt += dt; ship.position.z -= 3.4 * dt; ship.position.x += 0.5 * dt; ship.rotation.z = 0.05 + 0.02 * Math.sin(bt * 0.6); if (ship.position.z < -1500) { ship.visible = false; return false; } });
        // DAUNTING: the wide lens, his back, the sea with a ship going away on it
        L.objective(''); p.setCameraMode('vista', { yaw: PI, pitch: 0.13, dist: 11, fov: 62, height: 3.0, pace: 2.4, cut: true, orbit: 0.8, hold: 1.6 }); st.storm.calm = true;
        // the tide comes for the line
        const tide = B.createTide(LINE.x, W.shoreZ(LINE.x), z0 + 0.7, 40, (x, z) => G.world.terrainAt(x, z)); L.addDyn(tide.mesh); let tk = 0, told = false, gathered = false; L.tick(dt => { tk += dt; const k = clamp(tk / 11), surge = 0.5 + 0.5 * Math.sin(tk * 0.55); tide.set(k * (0.8 + 0.2 * surge), tk); st.line?.wash(clamp((k - 0.72) * 3.6)); if (k > 0.8 && !told && !gathered) { told = true; bg(() => say(L, S.tide)); } });
        // Light the fire while it is still far off. The first man to leave
        // the beach draws the eye inland. The player can linger for the tide.
        const f = at(-26, 17.5), fy = gy(f.x, f.z);
        const fire = G.fx.fire({ x: f.x, y: fy + .15, z: f.z }, { size: 1.25, smoke: 1, light: true });
        const party = men.filter(a => a !== ruiz);
        const arrivals = party.map((a, i) => bg(async () => {
          const k = i * .52;
          await L.wait(.12 * (i % 5));
          stand(a);
          const gx = f.x + Math.cos(k) * 2.7, gz = f.z + Math.sin(k) * 2.3;
          await L.guard(a.moveTo(gx, gz, { speed: 2.95 + (i % 3) * .25, stop: .22 }));
          a.face(f);
          if (i % 3) a.anim.setStance('kneel');
        }));
        const home = { x: f.x, y: fy, z: f.z };
        L.objective('Join the men by the fire', home);
        await L.reach(f.x, f.z, 12);
        gathered = true;
        p.setCameraMode('follow', { ease: .55 });
        G.audio.music(null, { fade: 4 });
        bg(() => skyTo('night', auto() ? .2 : 6));
        await L.reach(f.x, f.z, 5.5);
        L.objective('');
        for (const a of party) a.anim.lookAt?.(p);
        await say(L, S.coda_song);
        await L.guard(Promise.race([Promise.all(arrivals), L.wait(2.5)]));
        W.palette(SKY.night); fire.remove?.(); await play_fire(L, { fire: { x: f.x, z: f.z }, black: true, land: { x: p.pos.x, z: p.pos.z, yaw: p.yaw }, onEnd() { W.palette(); } }); await L.fade(true, 0.5);
      },
    },
  ],
};
const nearPath = (pts, q, ahead = 0) => { let m = 1e9, bi = 0, bt = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((q.x - a[0]) * dx + (q.z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(q.x - a[0] - dx * t, q.z - a[1] - dz * t); if (d < m) { m = d; bi = i; bt = t; } } let a = pts[bi], b = pts[bi + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), s = bt * len + ahead; while (s > len && bi < pts.length - 2) { s -= len; bi++; a = pts[bi]; b = pts[bi + 1]; len = Math.hypot(b[0] - a[0], b[1] - a[1]); } while (s < 0 && bi > 0) { bi--; a = pts[bi]; b = pts[bi + 1]; len = Math.hypot(b[0] - a[0], b[1] - a[1]); s += len; } const t = clamp(s / len); return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t) }; };
const nearTrail = (q, ahead) => nearPath(TRAIL, q, ahead);


// Ruiz takes the trail first and pauses at bends. Pass him or leave the
// track and he falls in behind. Neither route depends on his arrival.
function leadOn(L, a, route, speed) {
  if (!a) return () => {};
  const p = G.player, dist = (x, z, q) => Math.hypot(x-q.x, z-q.z);
  let i = 0;
  for (let k = 1; k < route.length; k++) {
    if (dist(route[k][0], route[k][1], p.pos) < dist(route[i][0], route[i][1], p.pos)) i = k;
  }
  a.stop();
  const stop = L.tick(() => {
    if (a.removed) return false;
    const far = dist(a.pos.x, a.pos.z, p.pos);
    if (far > 23 || i === route.length && !a._go) {
      a.stop(); a.follow(p, { dist: 3, side: 1, speed }); return false;
    }
    if (a._go || far > 11 || G.mode !== 'play') return;
    const [x,z] = route[i++];
    a.moveTo(x, z, { speed, stop: .6, timeout: 8 });
  });
  return () => { stop(); a.stop(); };
}
