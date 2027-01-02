// I. THE LINE IN THE SAND. Isla del Gallo, August 1527. Storm jade under a slot of sulphur. Verb: survive and choose.
// Stages: wake, forage, camp (the sick; optional Molina, optional Ruiz and the raft remembered), fire, climb, down, tafur, line, tide.
// Script: data/script/gallo.js (staged, not rewritten). World: gallo_world.js. Small things: gallo_bits.js.
import * as THREE from 'three';
import { G, clamp, lerp, damp } from '../core/ctx.js';
import { CANCEL } from '../core/level.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer as makePlayer } from '../game/player.js';
import { SCRIPT, reply, INTERLUDES } from '../data/script/index.js';
import { createAnimal, wander, flock } from '../chars/animals.js';
import { createHuman } from '../chars/human.js';
import { CAST } from '../chars/cast.js';
import { pathDist } from '../world/terrain.js';
import * as P from '../world/props.js';
import * as W from './gallo_world.js';
import * as B from './gallo_bits.js';
import { createStorm } from './gallo_storm.js';
import { play_island, play_alone, play_ship, play_fire } from '../cinema/gallo.js';

const S = SCRIPT.gallo, { Z, SPOT, TOP, TRAIL, GULLY } = W, PI = Math.PI, V3 = THREE.Vector3;
const gy = (x, z) => G.world.groundY(x, z), at = (x, d) => ({ x, z: Z(x, d) }), dn = p => p.z - W.shoreZ(p.x);
const bg = f => Promise.resolve().then(f).catch(e => { if (e !== CANCEL) console.error(e); });
const auto = () => !!G.test?.auto;
/** he wears his red cloak from the first morning to the last: the one hot colour on this coast */
const cloak = (p, on) => { try { p.human?.wear?.('cloak', on); } catch { } };
const createPlayer = o => { const p = makePlayer(o); cloak(p, true); return p; };
let heardInterlude = false; const NOP = () => { };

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
const FULL = { ruiz: 'Bartolomé Ruiz', candia: 'Pedro de Candía', molina: 'Alonso de Molina', ribera: 'Nicolás de Ribera', cuellar: 'Francisco de Cuéllar' };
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
  lie('sleeper', sh[0][0] - 0.5, sh[0][1] + 0.1, sh[0][2] + 1.6, { cast: 'piquero', seed: 16 }); man(L, 'ruiz', SPOT.ruiz[0], Z(SPOT.ruiz[0], SPOT.ruiz[1]), PI, { move: false }).anim.setStance?.('sit');
  const f = SPOT.fire; [['sailor', -1.9, 0.5, 1.4, 'sailor', 20], ['sailor_2', 1.5, 1.4, -2.2, 'sailor_2', 21], ['fire3', 0.3, -2.0, 0.1, 'rodelero', 22], ['fire4', -1.2, -1.6, 0.7, 'ballestero', 23]].forEach(([id, dx, dd, yaw, cast, seed]) => { const a = man(L, id, f[0] + dx, Z(f[0] + dx, f[1] + dd), yaw, { cast, seed }); a.anim.setStance?.('sit'); });
  seat(L, ['sailor', 'sailor_2', 'fire3', 'fire4', 'ruiz']); void fire; void r;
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
/** the eighty: most of them a crowd in the shallows by the boats */
function eighty(L, anim = 'kneel', boarding = false) { const r = L.rng, pos = [], n = [26, 36, 48][G.quality] ?? 36; for (let i = 0; i < n; i++) { const b = SPOT.boats[i % 3], x = boarding ? b[0] + (r() - 0.5) * 5 + (i % 2 ? 2 : -2) : -22 + r() * 46, d = boarding ? b[1] + 0.2 + r() * 2.6 : -0.4 + r() * 4.2; pos.push({ x, z: Z(x, d), yaw: PI + (r() - 0.5) * 0.8 }); } try { return G.crowd.add({ kind: 'spaniard', positions: pos, anim, variation: 1, seed: 7 }); } catch (e) { console.warn('gallo crowd', e); return null; } }
const LINE = { get x() { return SPOT.line[0]; }, get z() { return Z(SPOT.line[0], SPOT.line[1]); }, half: 7.5, need: 10 };
/** where each of the Thirteen waits (north of the line) and ends (south of it) */
const waitAt = i => ({ x: LINE.x - 7 + (i % 7) * 2.3 + (i > 6 ? 1.1 : 0), z: LINE.z - 5.2 - (i > 6 ? 2.1 : 0) - (i % 3) * 0.5 });
const endAt = i => ({ x: LINE.x - 5.4 + (i % 7) * 1.8 + (i > 6 ? 0.9 : 0), z: LINE.z + 3.4 + (i > 6 ? 1.5 : 0) + (i % 2) * 0.4 });
function thirteen(L, side) { return T13.map(([id], i) => { const q = side === 'south' ? endAt(i) : waitAt(i), a = man(L, id, q.x, q.z, side === 'south' ? PI : 0); a.anim.setStance?.('relaxed'); a.anim.stop?.(0.2); return a; }); }
function layLine(L, full) { const st = L.state; st.line?.mesh.removeFromParent(); const ln = st.line = B.createLine(LINE.z, (x, z) => G.world.terrainAt(x, z)); L.addDyn(ln.mesh); if (full) for (let x = LINE.x - 5.5; x <= LINE.x + 5.5; x += 0.1) ln.extend(x); return ln; }
const topCam = (p, w = 0) => p.setCameraMode('fixed', { pos: [LINE.x, gy(LINE.x, LINE.z) + 21 + w, LINE.z - 1.9], look: [LINE.x, gy(LINE.x, LINE.z), LINE.z - 2.2], track: 0, fov: 42 });

export default {
  sky: PRESETS.gallo, terrain: W.terrain, chronicle: S.chronicle,
  async build(L) { W.palette(); W.calmSea(); const st = L.state.storm = await createStorm(); L.group.add(st.mesh); W.plant(L); W.dress(L); L.state.raft = buildRaft(L); const [wx, wd] = SPOT.water, leaf = B.dripLeaf(); L.add(leaf, wx, gy(wx, Z(wx, wd)), Z(wx, wd), 0.3); L.state.drip = leaf.localToWorld(leaf.userData.drip.clone()); },
  stages: [
    // ============================================================ 1. WAKE: rain, first light, a crab. He gets up in his own time.
    {
      id: 'wake',
      enter(L, { fresh }) { begin(L, 'wake', null, fresh); const [x, d] = SPOT.wake; if (fresh) { createPlayer({ cast: 'pizarro_1527', x, z: Z(x, d), yaw: -2.4 }); life(L); } camp(L); },
      async run(L) {
        const p = G.player, [x, d] = SPOT.wake, z = Z(x, d); p.stow?.(true); cloak(p, false); p.anim.play('sleep', { loop: true }); p.act('sleep', 1e6, NOP);
        const crab = L.state.wakeCrab = createAnimal('crab'); wander(crab, { x: x + 1.5, z: z - 2.2, r: 1.2 }); crab.root.position.set(x + 1.5, gy(x + 1.5, z - 2.2), z - 2.2);
        const wakeCam = () => p.setCameraMode('fixed', { pos: [x + 2.6, gy(x + 2.6, z - 3.6) + 0.22, z - 3.6], look: [x - 0.4, gy(x, z) + 0.5, z + 0.6], track: 0, fov: 38, cut: true }); wakeCam();
        if (!heardInterlude && !auto()) { heardInterlude = true; await L.guard(G.ui.interlude(INTERLUDES.gallo)); await L.guard(G.ui.chapter(L.def.meta)); L.state.storm.set('evening'); await play_island(L, { land: { x, z, yaw: -2.4 } }); sky('wake'); G.audio.ambience('rain'); p.anim.play('sleep', { loop: true }); p.act('sleep', 1e6, NOP); wakeCam(); }
        if (!auto()) {
          let rising = false;
          const wake = L.interact(p, 'Get up', () => { rising = true; });
          await L.until(() => rising || G.input.pressed('jump') || Math.hypot(G.input.move.x, G.input.move.y) > .4);
          wake.remove();
        }
        p.anim.play('wake'); p.act('wake', 2.4, NOP); p.setCameraMode('follow', { ease: 3 }); await L.wait(2.4); p.stow?.(false); cloak(p, true);
        // Let him walk the moment he stands. The crab underfoot is already
        // catchable while Ribera gives the count, even with long subtitles.
        const rib = L.actor('ribera');
        L.state.tallyDone = false;
        bg(async () => {
          await L.guard(Promise.race([rib.moveTo(x + 1.8, z + 1.2, { speed: 1.5 }), L.wait(3)]));
          rib.face(p);
          await say(L, S.wake);
          L.state.tallyDone = true;
          await rib.moveTo(SPOT.dead[0] + .7, Z(SPOT.dead[0], SPOT.dead[1] - 1.6), { speed: 1.2 });
          if (!rib.removed) pose(rib, 'kneel_pray');
        });
      },
    },
    // ============================================================ 2. FORAGE: crabs on the wet sand, shells on the rocks, rain off the leaves
    {
      id: 'forage',
      enter(L, { fresh }) { begin(L, 'forage', 'beach', fresh); if (fresh) { L.state.wakeCrab = null; L.state.tallyDone = true; const q = at(-4, 7); createPlayer({ cast: 'pizarro_1527', x: q.x, z: q.z, yaw: 1.6 }); life(L); camp(L); } const q = at(-8, 9); man(L, 'candia', q.x, q.z, 1.5, { move: fresh }); },
      async run(L) {
        const p = G.player, can = L.actor('candia');
        p.sheathe(true);
        const st = L.state.forage = { crab: 0, shell: 0, water: 0 };
        const basket = P.basket({ fill: 'fish' }); basket.scale.setScalar(0.9); can.root.add(basket); basket.position.set(-0.42, 0.78, 0.18); can.follow(p, { dist: 2.6, side: -1.6, speed: 4.2 });
        L.objective('Find something to eat', at(-7, 4), 'Or see how the men have fared');
        const harvest = [];
        let busy = false;
        function gather(target, label, r, fn) {
          harvest.push(L.interact(target, label, async () => {
            if (busy) return;
            busy = true;
            try { await fn(); } finally { busy = false; }
          }, { r, once: false }));
        }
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
        gather(can, 'Look in the basket', 3, async () => { asked = true; });
        await L.until(() => !busy && (asked || st.crab || st.shell || st.water || visiting()));
        harvest.forEach(h => h.remove());
        hide();
        for (const k of crabs) if (!k.got) k.c.root.visible = true;
        L.objective('');
        await L.guard(Promise.race([L.until(() => can.pos.distanceTo(p.pos) < 4), L.wait(5)]));
        await L.until(() => L.state.tallyDone);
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
        visit(mol, 'Sit with Molina', async () => { mol.anim.play('wake'); mol.anim.setStance?.('sit'); await act(L, 'land', 0.5); if (crabPick === 'sick') { await say(L, S.gallo_crab__sick); mol.anim.play('eat'); await L.wait(1.5); } await say(L, S.sick_shelter); helped = true; }, { r: 2.2 });
        // optional: Ruiz, a red shell, and what was on the raft
        const ruiz = L.actor('ruiz'), shell = L.addDyn(B.spondylus(0.13), ruiz.pos.x + 0.6, ruiz.pos.y + 0.56, ruiz.pos.z + 0.1), bal = L.addDyn(B.balance(1.1), ruiz.pos.x + 0.95, ruiz.pos.y + 0.5, ruiz.pos.z + 0.1); shell.rotation.z = 0.3;
        const sick = () => L.objective('See to the sick', s3.pos, 'Under the palm shelters');
        const fire = at(...SPOT.fire);
        const atFire = () => Math.hypot(p.pos.x - fire.x, p.pos.z - fire.z);
        L.objective('See to the sick', s3.pos, 'Or ask Ruiz about the shell');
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
        await L.wait(1.6);
        await say(L, S.fire_hush); await L.wait(1.2); await say(L, S.over_the_fire);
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
      enter(L, { fresh }) { begin(L, 'beach', null, fresh); if (fresh) { const q = at(30, 14); createPlayer({ cast: 'pizarro_1527', x: q.x, z: q.z, yaw: -1.5 }); life(L); const r = at(33, 15); man(L, 'ruiz', r.x, r.z, -1.5); } fleet(L, {}); const st = L.state; st.crowd = eighty(L, 'kneel'); thirteen(L, 'north').forEach(a => { if (a.id === 'ruiz') { const r = at(26, 12); if (!fresh) a.follow(null); a.moveTo(waitAt(0).x, waitAt(0).z, { speed: 2 }); void r; } }); const t = at(3, 4.5); man(L, 'tafur', t.x, t.z, 0.2, { cast: 'jinete', name: 'Juan Tafur', seed: 2, spec: { human: { seed: 2, hat: null } } }); [['sailor', -4, 6.5], ['sailor_2', 8.5, 7.5], ['guard1', 1.2, 3.6], ['guard2', 5.2, 3.8]].forEach(([id, x, d], i) => man(L, id, at(x, d).x, at(x, d).z, 0.1, {  name: i > 1 ? 'Soldier' : undefined, cast: i < 1 ? 'sailor' : i < 2 ? 'sailor_2' : 'rodelero', seed: 20 + i, spec: i > 1 ? { weapon: 'halberd' } : {} })); },
      async run(L) {
        const p = G.player, taf = L.actor('tafur'), poet = L.actor('sailor_2'), st = L.state; L.objective('Go down to the boats', taf);
        if (Math.hypot(p.pos.x - taf.pos.x, p.pos.z - taf.pos.z) > 14) {
          p.setCameraMode('vista', { look: taf, pitch: .09, dist: 5, fov: 59, ease: 2, hold: 3, pace: 3.4 });
          taf.face(p); pose(taf, 'beckon', { loop: false });
        }
        await L.until(() => Math.hypot(p.pos.x - taf.pos.x, p.pos.z - taf.pos.z) < 6); G.ui.setObjective(''); G.ui.marker(null);
        L.cutscene(true); taf.face(p); L.cam.twoShot(p, taf, { side: 1, dist: 4.2 }); await say(L, S.tafur_lands); L.cutscene(false);
        // he walks a few steps up the sand, away from the kneeling men, with something small in his hand
        const up = at(6, 8); await L.guard(Promise.race([taf.moveTo(up.x, up.z, { speed: 1.3 }), L.wait(7)])); const ball = L.addDyn(B.yarn(0.5)); const hp = new V3(); const hold = L.tick(() => { taf.human.headPos?.(hp); ball.position.set(taf.pos.x + Math.sin(taf.yaw) * 0.36, (hp.y || taf.pos.y + 1.6) - 0.42, taf.pos.z + Math.cos(taf.yaw) * 0.36); ball.rotation.y += G.dt * 0.4; }); taf.face(p); pose(taf, 'offer_book', {});
        L.objective('Hear him', taf); await L.until(() => Math.hypot(p.pos.x - taf.pos.x, p.pos.z - taf.pos.z) < 5.5); G.ui.setObjective(''); G.ui.marker(null);
        L.cutscene(true); taf.face(p); L.cam.shot({ from: [taf.pos.x + 1.1, taf.pos.y + 1.45, taf.pos.z + 1.2], to: [taf.pos.x + 0.75, taf.pos.y + 1.32, taf.pos.z + 0.85], look: ball.position, fov: 30, dur: 14 }); await say(L, S.tafur_yarn); pose(taf, 'read', {}); await say(L, S.tafur_verse); L.unlock('verse'); L.cutscene(false); hold(); ball.removeFromParent();
        // the whole beach is waiting to see his face
        const pick = await L.choice(S.choices.gallo_verse); poet.face(p); await say(L, reply(S, 'gallo_verse', pick));
        // and then they go, all of them
        st.crowd?.setAnim?.('idle', { spread: 2 }); bg(async () => { await L.wait(1.5); await L.guard(Promise.resolve(st.crowd?.moveTo?.((_, { x, z }) => { const b = SPOT.boats.reduce((m, q) => Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m), bx = b[0] + clamp((x - b[0]) * 0.5, -3, 3) + (x > b[0] ? 1 : -1); return { x: bx, z: Math.min(z, Z(bx, b[1] + 2.6)), yaw: PI }; }, 1.15, { stagger: 1 }))); }); G.audio.sfx('crowd_roar', { vol: 0.25 }); const leav = S.barks.leaving; ['sailor', 'sailor_2', 'guard1', 'guard2'].forEach((id, i) => { const a = L.actor(id), b = SPOT.boats[i % 3]; a.moveTo(b[0] + (i - 1.5), Z(b[0], b[1] + 2.2), { speed: 1.5 + i * 0.2 }); }); taf.moveTo(at(2, 2.6).x, at(2, 2.6).z, { speed: 1.3, face: 0 });
        L.objective('Watch them go'); bg(async () => { await L.wait(3); bark(L.actor('sailor'), leav[0], 4); await L.wait(6); bark(L.actor('guard1'), leav[2], 4); await L.wait(6); bark(poet, leav[1], 5); });
        await L.wait(5); L.objective('Speak with Tafur', taf); await L.until(() => Math.hypot(p.pos.x - taf.pos.x, p.pos.z - taf.pos.z) < 6); taf.face(p); await say(L, S.men_leave); G.ui.setObjective(''); G.ui.marker(null); await L.wait(1);
      },
    },
    // ============================================================ 8. THE LINE: one stroke, from straight above; and then the waiting
    {
      id: 'line',
      enter(L, { fresh }) { begin(L, 'line', null, fresh); if (fresh) { createPlayer({ cast: 'pizarro_1527', x: LINE.x + 5, z: LINE.z + 0.4, yaw: -1.57 }); life(L); fleet(L, {}); L.state.crowd = eighty(L, 'idle', true); const t = at(2, 2.6); man(L, 'tafur', t.x, t.z, 0, { cast: 'jinete', name: 'Juan Tafur', seed: 2, spec: { human: { seed: 2, hat: null } } }); man(L, 'sailor_2', at(9, 3).x, at(9, 3).z, 0, { cast: 'sailor_2', seed: 21 }); } thirteen(L, 'north'); layLine(L, false); },
      async run(L) {
        const p = G.player, ln = L.state.line, z0 = LINE.z, men = T13.map(t => L.actor(t[0])); prints(L, () => [p, ...men], z0 - 14);
        // The stroke begins where he stands. Both ends of the same groove
        // can grow, so starting in the middle or hitting the edge is recoverable.
        L.objective('Draw the line', { x: LINE.x, y: gy(LINE.x, z0), z: z0 });
        await L.until(() => Math.abs(p.pos.z - z0) < 6.5 && Math.abs(p.pos.x - LINE.x) < LINE.half + 1);
        L.objective('');
        p.freeze(true); p.draw?.(); G.audio.sfx('sword_draw'); topCam(p);
        G.ui.hint?.('Hold {light} and walk sideways', 9); G.audio.music(null, { fade: 2 });
        const edge = LINE.half + 1;
        let drawing = false, dust = 0;
        p.yaw = p.pos.x < LINE.x ? PI / 2 : -PI / 2;
        p.control = dt => {
          const I = G.input, held = G.mode === 'play' && I.down('light');
          const toward = p.pos.x < LINE.x ? 1 : -1;
          // Forward also works on a stick. Keep going in the same direction
          // through the centre unless the player turns left or right.
          const axis = Math.abs(I.move.x) > .3 ? Math.sign(I.move.x)
            : Math.abs(I.move.y) > .3 ? ln.dir || toward : 0;
          p.pos.z = damp(p.pos.z, z0 - .06, 6, dt);
          p.vel.set(0, 0, 0);
          const nx = clamp(p.pos.x + axis * 1.35 * dt, LINE.x - edge, LINE.x + edge);
          if (!held || !axis || nx === p.pos.x) {
            if (drawing) { drawing = false; p.anim.stop?.(.3); }
            p.anim.setLocomotion?.(0, 0, true);
            return;
          }
          p.yaw = damp(p.yaw, axis > 0 ? PI / 2 : -PI / 2, 8, dt);
          p.pos.x = nx;
          const tip = nx + axis * .85;
          if (ln.x0 != null) ln.dir = axis;
          if (ln.extend(tip) && (dust -= dt) <= 0) {
            dust = .1;
            G.fx.burst('sand', { x: tip, y: p.pos.y + .03, z: z0 }, { n: 2, color: '#6c7064' });
            G.audio.sfx('step_sand', { vol: .35, rate: .55 });
          }
          if (!drawing) { drawing = true; p.anim.play('draw_line', { loop: true, speed: .7 }); }
          p.anim.setLocomotion?.(.6, 0, true);
        };
        const words = async () => {
          await L.until(() => ln.length > 1); await say(L, [S.line_draw[0]]);
          await L.until(() => ln.length > 5.6); await say(L, [S.line_draw[1]]);
        };
        await Promise.all([words(), L.until(() => ln.length >= LINE.need).then(() => {
          p.control = null; p.anim.stop?.(.4); p.sheathe?.(true); G.ui.hint?.('', .01);
        })]);
        await L.wait(1.2); L.unlock('line');
        const pick = await L.choice(S.choices.gallo_line); await say(L, reply(S, 'gallo_line', pick));
        // he steps over alone. Then six seconds: his footprints, the wind.
        L.objective('Step over'); p.freeze(false); p.yaw = 0; p.moveScale = 0.5; await L.until(() => p.pos.z > z0 + 1.7); G.ui.setObjective(''); p.moveScale = 1; p.vel.set(0, 0, 0); p.yaw = PI; const cx = p.pos.x + 3, cz = z0 - 7.4, ex = p.pos.x - 0.3 - cx, ez = p.pos.z - cz, inLens = a => { const q = a?.pos; if (!q) return false; const k = clamp(((q.x - cx) * ex + (q.z - cz) * ez) / (ex * ex + ez * ez)); return Math.hypot(q.x - cx - ex * k, q.z - cz - ez * k) < 1.05; };
        const blk = [...men, L.actor('tafur'), L.actor('sailor_2')].filter(inLens); for (const a of blk) a.root.visible = false;
        await play_alone(L, { onEnd() { for (const a of blk) a.root.visible = true; }, land: { x: p.pos.x, z: Math.max(p.pos.z, z0 + 1.7), yaw: PI } });
        p.setCameraMode('vista', { yaw: PI, pitch: 0.23, dist: 7.6, fov: 64, height: 3.1, pace: 2.4, cut: true, orbit: 1 }); const holdBank = L.tick(() => { if (p.pos.z < z0 + 0.9) { p.pos.z = z0 + 0.9; p.vel.z = Math.max(0, p.vel.z); } });
        // THE THIRTEEN. Long uneven gaps. Most cross without a word.
        const name = a => G.fx.text?.({ x: a.pos.x, y: a.pos.y + 2.05, z: a.pos.z }, FULL[a.id] || a.name, { size: 0.7, color: '#efe6c8', dur: 4.5 }), go = (a, q, speed) => L.guard(Promise.race([a.moveTo(q.x, q.z, { speed, stop: 0.3 }), L.wait(40)])), brink = (a, k = 0.9) => go(a, { x: a.pos.x * 0.4 + endAt(men.indexOf(a)).x * 0.6, z: z0 - k }, 1.4);
        const over = async (a, speed = 1.5) => { const i = men.indexOf(a); await go(a, endAt(i), speed); a.face(PI); name(a); G.audio.sfx('step_sand', { pos: a.pos, vol: 0.5 }); }, gap = s => L.wait(s * 0.8), M = id => L.actor(id), boats = { x: LINE.x, z: z0 - 30 };
        await gap(1.5); await over(M('ruiz'), 2.3); await say(L, S.cross_ruiz);
        await gap(15); const can = M('candia'); await brink(can); can.face(boats); await gap(2.2); pose(can, 'shrug', {}); await gap(1.6); await over(can, 1.2); await say(L, S.cross_candia);
        await gap(8); const per = M('peralta'); await brink(per); pose(per, 'cross_self', {}); await gap(2.4); await over(per);
        await gap(4); await over(M('soraluce'), 4.4);
        await gap(9); const mol = M('molina'); await go(mol, { x: endAt(4).x, z: z0 - 0.8 }, 0.75); await say(L, S.cross_molina); await over(mol, 0.7);
        await gap(6); const rib = M('ribera'); await brink(rib, 0.7); pose(rib, 'read', {}); await gap(2.5); rib.anim.stop?.(0.3); await over(rib, 1.0); await say(L, S.cross_ribera);
        await gap(10); const hal = M('halcon'); await go(hal, { x: hal.pos.x + 1, z: z0 - 15 }, 1.5); hal.face(boats); await gap(3); hal.face(PI); await gap(1.2); await over(hal, 1.9);
        await gap(6); const tor = M('torre'), car = M('carrion'); await over(tor, 1.6); tor.face(car); pose(tor, 'beckon', {}); await gap(2.5); await over(car, 1.3);
        await gap(7); const cue = M('cuellar'); await brink(cue); pose(cue, 'shrug', {}); await say(L, S.cross_cuellar); await over(cue, 1.5);
        await gap(8); const bri = M('briceno'); await brink(bri, 1.0); pose(bri, 'kneel_pray', {}); await gap(3.6); bri.anim.stop?.(0.4); await gap(0.8); await over(bri, 1.3);
        await gap(6); const paz = M('paz'); await go(paz, { x: paz.pos.x, z: z0 - 3.4 }, 0.9); paz.face(boats); await gap(2.6); await go(paz, { x: endAt(11).x, z: z0 - 0.9 }, 0.9); paz.face(boats); await gap(2.2); await over(paz, 1.5);
        // Jarén, last, on his hands and knees, and he cannot make the last yard
        await gap(11); const jar = M('jaren'), jq = { x: LINE.x + LINE.half * 0.55, z: z0 - 2.1 }; pose(jar, 'crawl'); await go(jar, jq, 0.45); pose(jar, 'wounded'); p.setCameraMode('vista', { look: jar, pitch: .32, dist: 5, fov: 55, hold: 3.5, ease: 1.8 });
        await say(L, S.cross_jaren); holdBank();
        L.objective('Jarén', jar); p.setCameraMode('follow', { ease: 2.5 });
        let jd = false; const hA = L.interact(jar, 'Carry him over', async () => { hB.remove(); p.freeze(true); pose(jar, 'crawl'); p.anim.play('drag', { loop: true }); const e = endAt(12); let k = 0; const a0 = { x: jar.pos.x, z: jar.pos.z }, p0 = { x: p.pos.x, z: p.pos.z }; await L.until(() => { k = Math.min(1, k + G.dt / 3.2); jar.place(lerp(a0.x, e.x, k), lerp(a0.z, e.z, k), PI); p.pos.x = lerp(p0.x, e.x + 0.2, k); p.pos.z = lerp(p0.z, e.z + 1.0, k); p.yaw = PI; return k >= 1; }); p.anim.stop?.(0.3); p.freeze(false); pose(jar, 'wounded'); name(jar); jd = true; }, { r: 2.2 });
        const hB = L.interact({ x: jq.x, y: gy(jq.x, z0), z: z0 - 3.4 }, 'Move the line', async () => { hA.remove(); p.freeze(true); p.draw?.(); p.place(jq.x + 1.5, z0 - 3.3, -PI / 2); p.anim.play('draw_line', { loop: true, speed: 0.7 }); const l2 = B.createLine(z0 - 3.3, (x, z) => G.world.terrainAt(x, z)); L.addDyn(l2.mesh); let x = jq.x + 0.9; await L.until(() => { x -= G.dt * 0.9; p.pos.x = x + 0.75; l2.extend(x); return x < jq.x - 1.4; }); p.anim.stop?.(0.3); p.sheathe?.(true); p.freeze(false); name(jar); jd = true; }, { r: 2.0 });
        await L.until(() => jd); L.objective(''); await L.wait(2.5); await say(L, S.thirteen); L.unlock('thirteen'); await L.wait(1.5);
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
        const tq = { x: LINE.x + 1.5, z: z0 - 2.4 }; await L.guard(Promise.race([taf.moveTo(tq.x, tq.z, { speed: 1.4 }), L.wait(9)])); taf.face(p); await say(L, S.tafur_refuses);
        // Ruiz crosses back. The boats pull. The ship stands out.
        const b0 = st.boats[1]; ruiz.moveTo(b0.position.x, b0.position.z + 2.2, { speed: 1.6 }).then(() => { ruiz.ghost = true; ruiz.root.visible = false; }); taf.moveTo(st.boats[0].position.x + 1, st.boats[0].position.z + 2.2, { speed: 1.6 }).then(() => { taf.root.visible = false; });
        await L.wait(6); st.flag.visible = false;
        // the ship tears away from them (filmed); it lands with the boats aboard and a sail four hundred metres out
        await play_ship(L, { land: { x: LINE.x - 1.6, z: z0 + 1.3, yaw: PI }, onEnd() { st.ship.visible = true; st.ship.position.set(40, 0, -430); st.ship.rotation.set(0, PI - 0.25, 0); for (const b of st.boats) b.visible = false; for (const a of [ruiz, taf]) if (a) { a.stop?.(); a.ghost = true; a.root.visible = false; } } }); const ship = st.ship; let bt = 0; G.audio.music('lament', { fade: 4 });
        L.tick(dt => { bt += dt; ship.position.z -= 3.4 * dt; ship.position.x += 0.5 * dt; ship.rotation.z = 0.05 + 0.02 * Math.sin(bt * 0.6); if (ship.position.z < -1500) { ship.visible = false; return false; } });
        // DAUNTING: the wide lens, his back, the sea with a ship going away on it
        L.objective(''); p.setCameraMode('vista', { yaw: PI, pitch: 0.13, dist: 11, fov: 62, height: 3.0, pace: 2.4, cut: true, orbit: 0.8, hold: 8 }); st.storm.calm = true;
        // the tide comes for the line
        const tide = B.createTide(LINE.x, W.shoreZ(LINE.x), z0 + 0.7, 40, (x, z) => G.world.terrainAt(x, z)); L.addDyn(tide.mesh); let tk = 0, told = false, gathered = false; L.tick(dt => { tk += dt; const k = clamp((tk - 8) / 46), surge = 0.5 + 0.5 * Math.sin(tk * 0.55); tide.set(k * (0.8 + 0.2 * surge), tk); st.line?.wash(clamp((k - 0.72) * 3.6)); if (k > 0.8 && !told && !gathered) { told = true; bg(() => say(L, S.tide)); } });
        // Light the fire while it is still far off. The first man to leave
        // the beach draws the eye inland. The player can linger for the tide.
        const f = at(-26, 17.5), fy = gy(f.x, f.z);
        const fire = G.fx.fire({ x: f.x, y: fy + .15, z: f.z }, { size: 1.25, smoke: 1, light: true });
        const gather = (a, i) => {
          a.moveTo(f.x + Math.cos(i * .55) * 2.6, f.z + Math.sin(i * .55) * 2.2,
            { speed: 1.35 + (i % 3) * .15 }).then(ok => { if (ok) a.face(f); });
        };
        bg(async () => {
          await L.wait(7);
          for (const [i, a] of men.entries()) {
            if (gathered) return;
            if (a.id === 'ruiz') continue;
            gather(a, i); await L.wait(i === 1 ? 6 : 1.4);
          }
        });
        L.objective('Go up to the fire when you are ready', { x: f.x, y: fy, z: f.z });
        await L.until(() => Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < 12);
        gathered = true; p.setCameraMode('follow', { ease: 3 });
        L.objective(''); G.audio.music(null, { fade: 4 });
        // night. One fire, a dozen men, and the tune from the first evening.
        bg(() => skyTo('night', auto() ? 0.2 : 14)); men.forEach((a, i) => { if (a.id !== 'ruiz') { a.stop(); a.place(f.x + Math.cos(i * 0.55) * 2.6, f.z + Math.sin(i * 0.55) * 2.2, 0); a.face(f); a.anim.setStance?.(i % 3 ? 'sit' : 'relaxed'); } });
        await L.until(() => Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < 5.5); await L.wait(2); for (const a of men) a.anim.lookAt?.(p); await say(L, S.coda_song); await L.wait(1.5); W.palette(SKY.night); fire.remove?.(); await play_fire(L, { fire: { x: f.x, z: f.z }, black: true, land: { x: p.pos.x, z: p.pos.z, yaw: p.yaw }, onEnd() { W.palette(); } }); await L.fade(true, 0.5);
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
