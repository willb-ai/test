// II. BLOOD ON THE BALSAS. Verb: command and surf. Colour: molten tangerine into ultramarine.
// The heart is a double visit: Tumbes alive and painted in 1528, as Candia tells it on the water; the same streets, burnt and empty, in 1532.
// Stages: embark, sea (the oar, the swell, the sheet), tumbes_1528 (play Candia), sunset (the horse, the fleet, Tumala, the knots), estero
// (the cross, the bell, the feast), night (the ring of fires), battle (arenaPunaNight), morning (the reckoning), tumbes_ash.
import * as THREE from 'three';
import { G, clamp, lerp, rng, wrapPi, emit } from '../core/ctx.js';
import { createPlayer, createMount } from '../game/player.js';
import { PRESETS } from '../render/sky.js';
import { SCRIPT, INTERLUDES, reply } from '../data/script/index.js';
import { createAnimal, createHorse, wander, flock } from '../chars/animals.js';
import * as P from '../world/props.js';
import { play_loading, play_sails, play_ashes } from '../cinema/puna.js';
import { W, PLAN, TUM, EMB, EST, shoreM, shoreP, terrain, build, show, sea, rooster, plank, cloth } from './puna_world.js';
import { createRaft, createFleet, createSwells, course, resetProto, whitewater } from './puna_sea.js';

const S = SCRIPT.puna, PI = Math.PI, V3 = THREE.Vector3;
const OWN = new Set(['puna_chief', 'commoner_f']);
/** lines spoken in an Andean tongue: the player reads them, Pizarro does not. Marked ‹ › until the dialogue box has a second colour */
const tongue = lines => lines.map(l => OWN.has(l[0]) ? [l[0], '\u2039 ' + l[1] + ' \u203a', { ...(l[2] || {}), own: true, lang: 'own' }] : l);
const sky = o => G.sky.set({ reset: true, ...o });
const SUNSET = { ...PRESETS.puna, sunAz: 232 }, EMBSKY = { sunEl: 15, sunI: 1.3, horizon: '#ffb45a', mid: '#c06a70', zenith: '#1c2a86' };
const next = async L => { await L.fade(true, 0.7); G.RUN.startStage(G.RUN.stage + 1); await L.until(() => false); };
const npc = (L, id, cast, m, o = {}) => { const a = L.ensure(id, { cast, x: m.x, z: m.z, y: m.y, yaw: m.yaw ?? 0, ...o }); return a; };
const NPC = npc;
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;
const pl = () => G.player;
const vista = (o) => { try { pl()?.setCameraMode?.('vista', o); } catch (e) { console.warn(e); } };
const follow = () => { try { pl()?.setCameraMode?.('follow'); } catch (e) { console.warn(e); } };
const unlock = (L, ...ids) => { for (const id of ids) try { L.unlock(id); } catch { /* */ } };
const sit = a => { try { a.anim.setStance('sit'); } catch { /* */ } return a; };
const loop = (a, clip, o = {}) => { try { a.play(clip, { loop: true, ...o }); } catch { /* */ } return a; };
const bark = (who, t, d) => { try { G.ui.bark(who, t, d); } catch { /* */ } };
const hint = (t, d) => { try { G.ui.hint?.(t, d); } catch { /* */ } };
const ring = (c, n, r, f) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2 + (f || 0); return { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, yaw: a + PI }; });

// A child runs out of Candía's little procession. The cock or a gunshot
// can take his attention away before he gets back.
function shellChild(L, T, at, p) {
  const child = L.actor('kid4'), mat = T.at('shells');
  let taken = false, moving = false;
  const stop = L.tick(() => {
    if (G.mode !== 'play' || !near(p.pos, T.at('square'), 13)) return;
    moving = true;
    child.stop();
    const run = async () => {
      for (const [leg, q] of [at(7, .25), at(17.6, -3.9)].entries()) {
        if (!await child.moveTo(q.x, q.z, { speed: 5.5, stop: .55, timeout: 5 }) || taken || child.removed) return;
        if (leg === 0) {
          child.face(p); child.play('beckon', { upper: true });
          await L.wait(.8);
          if (taken || child.removed) return;
        }
      }
      child.face(mat); child.play('point');
      await L.wait(5);
      if (taken || child.removed) return;
      child.follow(p, { dist: 5.4, side: 2.2, speed: 5.2 });
      moving = false;
    };
    run().catch(e => { if (typeof e !== 'symbol') console.warn('shells', e); });
    return false;
  });
  L.interact(mat, 'Look closer', () => {
    unlock(L, 'mullu');
    p.face(mat); p.play('kneel_pray', { loop: false });
    vista({ look: mat, dist: 2.1, side: .74, pitch: .88, fov: 46, ease: .85, hold: 1.6, pace: 1.4 });
    if (G.progress.choices?.gallo_shell === 'mat') bark(p, S.shell_mat, 5);
  }, { r: 2.85 });
  return () => { taken = true; stop(); if (moving) child.stop(); };
}

// The guide knows the corners. The player need never step on one. Wait
// before turning out of sight unless the player has found a shorter way.
function leadThroughTown(L, guide, path) {
  const end = path[path.length - 1];
  const dist = q => Math.hypot(q.x - end.x, q.z - end.z);
  guide.stop();
  let i = 0, called = false;
  const off = L.tick(() => {
    if (guide.removed || i === path.length) return false;
    if (guide._go || G.mode !== 'play') return;
    const p = pl();
    if (!near(p.pos, end, 13) && !near(guide.pos, p.pos, 15) && dist(p.pos) > dist(guide.pos) + 3) {
      if (!called) { guide.face(p); guide.play('beckon', { upper: true }); called = true; }
      return;
    }
    const q = path[i++];
    called = false;
    guide.moveTo(q.x, q.z, { speed: near(guide.pos, p.pos, 8) ? 4.8 : 3.7, stop: .42, timeout: 6 });
  });
  return () => { off(); guide.stop(); };
}

// the courses over the water
const C1 = () => course([[EMB.x + 2, shoreM(EMB.x + 2) - 12], [EMB.x + 6, 205], [EMB.x + 22, 150], [EMB.x + 34, 95], [EMB.x + 36, 40], [EMB.x + 34, -10]]);
const C2 = () => course([[EMB.x + 36, 60], [EMB.x + 34, 0], [EMB.x + 30, -70], [EST.x + 6, -140], [EST.x + 3, -195], [EST.x + 2, shoreP(EST.x + 2) + 6]]);
const SLOTS = [[14.5, 3], [0, 46], [-15, 22], [27, 30], [-26, -12], [15, -30], [-9, -44], [34, -52], [-38, -58], [4, -76], [-22, -92], [26, -98], [48, -20], [-52, -30]];

function onRaft(L, R, fleet, { tumala = false } = {}) {
  const p = createPlayer({ cast: 'pizarro', x: R.x, z: R.z, yaw: R.yaw, canClimb: false }); R.board(p);
  const f = npc(L, 'felipillo', 'felipillo', R, { weapon: null }); f.anchor = R.seat(-1.55, -2.7, 0.9);
  const pd = npc(L, 'paddler', 'puna_warrior', R, { weapon: null, faction: 'neutral', name: 'Paddler' }); pd.anchor = R.seat(0.95, -4.35, -0.2);
  const pd2 = npc(L, 'paddler2', 'puna_warrior', R, { weapon: null, faction: 'neutral', name: 'Paddler' }); pd2.anchor = R.seat(-1.9, 0.9, 0.4); sit(pd2);
  if (fleet) { const r0 = fleet.rafts[0], r1 = fleet.rafts[1]; const j = npc(L, 'juan', 'juan', R, { offhand: null }); j.anchor = r0.seat(-1.7, 0.4, -PI / 2); const c = npc(L, 'candia', 'candia', R); c.anchor = r0.seat(-1.6, -1.3, -PI / 2 + 0.3); const s = npc(L, 'sailor_a', 'sailor', R); s.anchor = r0.seat(0.2, -4.3, 0); const ru = npc(L, 'ruiz', 'ruiz', R, { weapon: null }); ru.anchor = r1.seat(0.1, -4.3, 0); const h = npc(L, 'hernando', 'hernando', R, { offhand: null }); h.anchor = fleet.rafts[2].seat(1.6, -0.5, PI / 2); }
  return p;
}
function helm(L, R) {
  let h, shown = false;
  function take() {
    R.helm = !R.helm;
    const p = pl();
    if (R.helm) {
      const w = R.world(.1, -3.9);
      p.place(w.x, w.z, R.yaw, w.y); p.freeze(true);
      p.setCameraMode('boat', { target: R.g, dist: 14, pitch: .24, height: 2.4, fov: 60 });
      if (!shown) { hint('{move} Steer   {interact} Release', 4); shown = true; }
    } else { p.freeze(false); follow(); }
    h.label = R.helm ? 'Let go' : 'Take oar';
  }
  // While a crisis needs hands on deck the paddler has the oar. The player
  // rides the deck's own transform, so the raft's velocity is applied once.
  function open() {
    h ||= L.interact(R.helmTarget, 'Take oar', take, { r: 1.88, once: false });
  }
  function drop() { if (R.helm) take(); h?.remove(); h = null; }
  open();
  return { drop, open };
}

// The stern goes first, then the two sides pull apart together. Choose the
// next beam by looking at the whipping ends. Tension falls with each repair.
async function saveRaft(L, R, p) {
  const [stern, port, starboard] = R.knots, open = new Map();
  let chosen = null, warning = false;
  function breakLoose(k) {
    k.loose = true;
    G.audio.sfx('wood_creak', { pos: k.pos, rate: .83 + k.i * .13 });
    G.fx?.burst?.('splash', k.pos, { n: 12 });
    open.set(k, L.interact(k, 'Lash it', () => { chosen ||= k; }, { r: 1.22, once: false }));
  }
  breakLoose(stern);
  L.objective('Lash the knots before she opens', stern);
  const stop = L.tick(dt => {
    R.spread = clamp(R.spread + dt * .028 * open.size);
    if (!warning && R.spread > .55) { warning = true; bark(L.actor('paddler2'), S.barks.raft[2], 3); }
    if (R.spread >= 1) { L.fail('The raft came apart under the horses.', S.barks.raft[2]); return false; }
  });
  while (open.size) {
    await L.until(() => chosen);
    const k = chosen;
    p.stop(); p.freeze(true);
    p.yaw = Math.atan2(k.pos.x - p.pos.x, k.pos.z - p.pos.z);
    p.playRaw('lash'); G.audio.sfx('climb');
    await L.wait(.94);
    k.loose = false; R.spread = Math.max(0, R.spread - .23);
    open.get(k).remove(); open.delete(k);
    p.freeze(false); chosen = null;
    if (k === stern) { breakLoose(port); breakLoose(starboard); }
    L.goal = open.keys().next().value || null; G.ui.marker(L.goal);
  }
  stop(); L.objective('');
}

export default {
  sky: SUNSET, terrain,
  async build(L) { resetProto(); await build(L); },
  stages: [
    // ------------------------------------------------------------------ 0. the beach: rafts loading
    { id: 'embark',
      enter(L) {
        const E = W.sets.embark; show('embark'); sea('gold'); sky({ ...SUNSET, ...EMBSKY }); G.audio.ambience('sea'); G.audio.music('beach', { fade: 3 });
        const s = E.at('start'); createPlayer({ cast: 'pizarro', x: s.x, z: s.z, yaw: s.yaw });
        const R = L.state.R = createRaft(L, { x: E.at('own').x, z: E.at('own').z, yaw: PI }); R.hold = 0; R.auto = 0;
        npc(L, 'hernando', 'hernando', E.at('hernando')); npc(L, 'ruiz', 'ruiz', E.at('ruiz'), { weapon: null }); const f = npc(L, 'felipillo', 'felipillo', { x: s.x + 1, z: s.z + 1 }, { weapon: null }); f.follow(pl(), { dist: 1.1, side: -0.8, speed: 4.6 });
        const hm = E.at('horses'); for (let i = 0; i < 2; i++) { const h = L.spawn({ id: 'horse' + i, visual: createHorse({ coat: i ? 'chestnut' : 'grey', tack: true }), x: hm.x + i * 2.2 - 1, z: hm.z + i * 0.6, yaw: hm.yaw + PI + i * 0.3, name: '' }); h.isMount = true; }
        npc(L, 'groom', 'sailor_2', { x: hm.x + 0.4, z: hm.z - 1.4, yaw: 0 }); loop(npc(L, 'juan', 'juan', { x: hm.x - 2.4, z: hm.z - 0.6, yaw: 1.2 }, { offhand: null }), 'talk_calm'); npc(L, 'candia', 'candia', { x: E.at('fire').x + 1.6, z: E.at('fire').z - 0.4, yaw: -1.8 });
        const rf = E.marks.raft || []; G.crowd.add({ kind: 'spaniard', positions: rf.flatMap((m, i) => [{ x: m.x + 3.4, z: m.z + 7, yaw: PI }, { x: m.x - 3.2, z: m.z + 9, yaw: PI + 0.4 }, { x: m.x + 1, z: m.z + 12 + i, yaw: PI - 0.3 }]), anim: 'carry' });
        G.crowd.add({ kind: 'puna_warrior', positions: rf.flatMap(m => [{ x: m.x - 3.6, z: m.z + 4.6, yaw: 0.6 }, { x: m.x + 3.8, z: m.z + 3.2, yaw: -0.8 }]), anim: 'idle', weapon: false });
        try { flock('seagull', 9, { x: EMB.x, z: EMB.z - 30, r: 40, h: 14 }); flock('pelican', 4, { x: EMB.x + 40, z: EMB.z - 60, r: 30, h: 8 }); } catch { /* */ }
      },
      async run(L) {
        const E = W.sets.embark, R = L.state.R;
        if (!L.state.intro) { L.state.intro = true; G.mode = 'cutscene'; await L.guard(G.ui.interlude(INTERLUDES.puna)); await L.guard(G.ui.chapter(L.def.meta)); G.mode = 'play'; const s = E.at('start'); await play_loading(L, { land: { x: s.x, z: s.z, yaw: s.yaw } }); sky({ ...SUNSET, ...EMBSKY }); G.audio.ambience('sea'); G.audio.music('beach', { fade: 3 }); }
        L.objective('Go down to the rafts', E.at('ruiz'));
        const h = L.actor('hernando'); L.interact(h, 'The letter', async () => { await L.say(...S.hernando_contract); }, { r: 2.4 });
        await L.until(() => near(pl().pos, E.at('ruiz'), 9)); await L.say(...S.embark);
        const own = R.world(0, -5.6, 0); L.objective('Go aboard', own); await L.useOnce(own, 'Go aboard', { r: 3.4 }); unlock(L, 'balsa');
        await next(L);
      } },
    // ------------------------------------------------------------------ 1. easy water: the oar, the swell, the sheet
    { id: 'sea',
      enter(L) {
        show('embark'); sea('gold'); sky({ ...SUNSET, sunEl: 11, sunI: 1.25, horizon: '#ffa040' }); G.audio.ambience('sea'); G.audio.music('beach', { fade: 2 });
        const path = L.state.path = C1(), a = path.at(6, {}), R = L.state.R = createRaft(L, { x: a.x, z: a.z, yaw: a.yaw, path }); const F = L.state.F = createFleet(L, { path, slots: SLOTS.slice(0, 6), lead: () => R.s }); onRaft(L, R, F);
        L.state.H = helm(L, R); createSwells(L, R, { every: 15, on: () => R.s > 20 && R.s < path.len - 40 });
        // shoals: water breaking white over sand
        L.state.shoals = [[70, 9], [128, -10], [176, 8]].map(([s, off]) => {
          const q = path.at(s), x = q.x + Math.cos(q.yaw) * off, z = q.z - Math.sin(q.yaw) * off;
          const g = whitewater(13, 8, .18, s);
          L.addDyn(g, x, .14, z, q.yaw + .3);
          return { x, z, g };
        });
        try { flock('pelican', 5, { x: a.x + 30, z: a.z - 80, r: 50, h: 9 }); } catch { /* */ }
      },
      async run(L) {
        const R = L.state.R, path = L.state.path; L.objective('Take the steering oar', R.helmTarget, 'or let the paddler keep it');
        L.tick(() => {
          for (const s of L.state.shoals) {
            s.g.material.opacity = .78 + .14 * Math.sin(G.time * 2 + s.x);
            s.g.scale.setScalar(1 + .08 * Math.sin(G.time * 1.3 + s.z));
            if (s.hit) continue;
            const dx = s.x - R.x, dz = s.z - R.z, c = Math.cos(R.yaw), sn = Math.sin(R.yaw);
            const ahead = dx * sn + dz * c, across = dx * c - dz * sn;
            if (R.helm && !s.warned && ahead > 9 && ahead < 26 && Math.abs(across) < 6.5) {
              s.warned = true; bark(L.actor('paddler'), 'Shoal! Keep clear of the white water!', 2.5);
            }
            if (Math.hypot(dx, dz) < 6.5) {
              s.hit = true; R.shoalT = 2.6; R.surge = 0;
              G.director?.shake?.(.35); G.audio.sfx('splash');
            }
          }
        });
        await L.until(() => R.s > 34); L.objective('Follow Ruiz across', L.actor('ruiz')); loop(L.actor('felipillo'), 'kneel_pray', { loop: false }); await L.say(...S.raft_lashings);
        await L.until(() => R.s > 100);
        R.luff = 1;
        L.objective('The sail is spilling. Haul the sheet', R.sheetTarget);
        const hand = L.actor('paddler2');
        G.audio.sfx('wood_creak', { pos: R.sheetTarget.pos });
        bark(hand, 'The line by the fire! Haul!', 2.4);
        let hauled = false, t = 0;
        const hi = L.interact(R.sheetTarget, 'Haul sheet', () => { hauled = true; }, { r: 1.45 });
        await L.until(() => hauled || (t += G.dt) > 10);
        hi.remove(); R.luff = 0;
        if (hauled) { G.audio.sfx('climb'); R.surge = 4; }
        else bark(hand, 'I have it.', 2);
        L.objective('Follow Ruiz across', L.actor('ruiz'));
        await L.until(() => R.s > path.len - 52);
        // Candia, on the next raft, begins. The rest is his.
        L.state.H.drop(); L.cutscene(true); const c = L.actor('candia'); if (c) L.cam.closeup(c, { dist: 2.4, side: 0.7, dur: 4, push: 0.3, fov: 36 }); loop(c, 'point', { loop: false }); await L.wait(3.2); L.cutscene(false);
        await next(L);
      } },
    // ------------------------------------------------------------------ 2. Tumbes, 1528. Play Candia. Nobody has a word in common.
    { id: 'tumbes_1528',
      enter(L) {
        const T = W.sets.alive, at = (x, z, yaw = 0, y) => ({ ...T.W(x, z, y ?? 0), y: y != null ? TUM.y + y : undefined, yaw: T.yaw(yaw) }), npc = (L, id, cast, m, o) => NPC(L, id, cast, m, { faction: 'neutral', ...o }); L.state.at = at;
        show('alive'); sea('day'); sky({ ...PRESETS.puna, grade: 'cusco', time: 8.6, sunEl: 36, sunAz: 128, cloud: 0.3, bands: 0.2, zenith: '#0c48c0', mid: '#3f98e4', horizon: '#ffe6bc', glow: '#ffd890', aerial: '#62b2c4', sunColor: '#ffe0aa', sunI: 1.6, ambSky: '#8fb0f0', ambGround: '#d89858', ambI: 1.15, cloudLit: '#fff6e0', cloudMid: '#f0c8a8', cloudShade: '#8a90c8', fogNear: 220, fogFar: 4600, dust: 0.14, shafts: 0.45, sunSize: 1.2 });
        G.audio.ambience('town'); G.audio.music('sierra_explore', { fade: 3 });
        const b = at(0, 88, PI); createPlayer({ cast: 'candia', x: b.x, z: b.z, yaw: b.yaw }); pl().canSprint = true;
        const g = npc(L, 'orejon', 'inca_noble', at(0.9, 74, 0), { name: 'The lord\u2019s man' }); g.wp = 0;
        // the people: lining the street, in the square; heads follow the stranger
        const R = rng(28), line = []; for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, z = 9 + (i >> 1) * 2.2 + R(), x = s * (4.7 + R() * 1.6); if (Math.abs(z - 30) < 3 && s < 0) continue; line.push({ ...T.W(x, z), yaw: T.yaw(-s * PI / 2 + (R() - 0.5) * 0.5) }); }
        const sq = []; for (let i = 0; i < 44; i++) { const x = (R() - 0.5) * 56, z = (R() - 0.5) * 7; if (Math.abs(x) < 4.2) continue; sq.push({ ...T.W(x, z), yaw: T.yaw(Math.atan2(-x, 6 - z)) }); }
        const mk = (kind, pos, anim) => { try { return G.crowd.add({ kind, positions: pos, anim, gaze: 0.8, weapon: false }); } catch (e) { console.warn('crowd', e); return null; } };
        L.state.cr = [mk('commoner', line.filter((_, i) => i % 3 !== 2), 'idle'), mk('commoner_f', line.filter((_, i) => i % 3 === 2), 'idle'), mk('commoner', sq.filter((_, i) => i % 2), 'idle'), mk('commoner_f', sq.filter((_, i) => !(i % 2)), 'talk')].filter(Boolean);
        const bch = []; for (let i = 0; i < 12; i++) bch.push({ ...T.W(-26 + R() * 52, 90 + R() * 14), yaw: T.yaw(R() * 6) }); mk('commoner', bch, 'idle');
        const up = []; for (let i = 0; i < 26; i++) { const x = -26 + R() * 52; if (Math.abs(x + 2) < 4.5) continue; up.push({ ...T.W(x, -37.5 - R() * 2), yaw: T.yaw((R() - 0.5) * 0.6) }); } mk('commoner', up, 'idle');
        try { G.crowd.gaze(pl(), { radius: 26, amount: 1 }); } catch { /* */ }
        // children who follow
        for (let i = 0; i < 5; i++) { const c = npc(L, 'kid' + i, 'child', at(-3 + i * 1.5, 82 + (i % 2) * 2, 0)); c.follow(pl(), { dist: 2.6 + i * 0.7, side: (i - 2) * 1.1, speed: 5.2 }); }
        // the women who want to see if the beard is real
        npc(L, 'beard1', 'commoner_f', at(-5.4, 30, -PI / 2)); npc(L, 'beard2', 'commoner_f', at(-5.9, 31.4, -PI / 2 - 0.4)); npc(L, 'beard3', 'child', at(-5.0, 28.8, -PI / 2 + 0.3));
        // the washing
        const w = T.at('wash'), wp = (dx, dz, yaw) => ({ x: w.x + dx, z: w.z + dz, yaw }); const af = npc(L, 'africano', 'sailor_2', wp(0, 0, w.yaw), { name: '', human: { skin: '#4a2c1e', hair: { style: 'short', color: '#14100e' } } }); loop(af, 'laugh');
        loop(npc(L, 'wash1', 'commoner_f', wp(1.1, 0.5, w.yaw - 2)), 'offer_book'); loop(npc(L, 'wash2', 'commoner_f', wp(-1, 0.7, w.yaw + 2.2)), 'talk1'); npc(L, 'wash3', 'commoner_m', wp(0.3, 1.8, w.yaw + PI));
        const mo = npc(L, 'molina', 'molina', wp(3.6, -2.6, w.yaw + 1.2), { weapon: null, offhand: null }); loop(mo, 'shrug'); loop(npc(L, 'stare1', 'commoner_f', wp(4.8, -1.6, w.yaw - 1.6)), 'talk_calm');
        // the lady under the boughs, the weavers, the cock, the pig
        const ar = T.at('arbour'); loop(npc(L, 'lady', 'aclla', { x: ar.x, z: ar.z + 1.2, yaw: ar.yaw + PI }, { name: 'The lady', offhand: 'kero' }), 'talk_calm', { upper: true });
        const lm = T.at('loom'); sit(npc(L, 'weaver', 'commoner_f', { x: lm.x, z: lm.z, yaw: lm.yaw }, { name: 'Weaver' }));
        const ck = at(3.2, 3, 0), cage = rooster(); L.addDyn(cage, ck.x, TUM.y, ck.z, 0.6); L.state.cage = cage; npc(L, 'sailor_c', 'sailor', at(4.4, 3.6, -2));
        try { const pig = L.spawn({ id: 'pig', visual: createAnimal('pig'), x: at(6, 1.5).x, z: at(6, 1.5).z, name: '', faction: 'neutral' }); pig.isMount = true; wander(pig, { x: at(2, 0).x, z: at(2, 0).z, r: 7 }); const ll = L.spawn({ id: 'llama', visual: createAnimal('llama'), x: at(-14, -3).x, z: at(-14, -3).z, name: '', faction: 'neutral' }); ll.isMount = true; wander(ll, { x: at(-12, -2).x, z: at(-12, -2).z, r: 4 }); } catch (e) { console.warn('puna: animals', e); }
        // the garden: hummingbirds, and the lord's cat
        try { const gd = T.at('garden'); flock('hummingbird', 4, { x: gd.x, z: gd.z + 4, r: 5, h: 1.4 }); const cat = L.spawn({ id: 'cat', visual: createAnimal('puma', { scale: 0.42 }), x: gd.x - 1.5, z: gd.z + 5, yaw: 2, name: '', faction: 'neutral' }); cat.isMount = true; try { cat.play('sleep', { loop: true }); } catch { /* */ } flock('parrot', 7, { x: TUM.x, z: TUM.z + 30, r: 34, h: 15 }); flock('seagull', 6, { x: TUM.x, z: TUM.z - 86, r: 30, h: 12 }); } catch (e) { console.warn('puna: birds', e); }
        // the five doors and the summit
        for (let i = 0; i < 2; i++) npc(L, 'guard' + i, 'inca_guard', at(i % 2 ? 3.1 : -3.1, -11.5, 0), { faction: 'neutral' });
        const d = T.at('dais'); sit(npc(L, 'lord', 'inca_noble', { x: d.x, z: d.z, y: d.y, yaw: d.yaw + PI }, { name: 'Lord of Tumbes', offhand: 'kero' })); for (let i = 0; i < 3; i++) npc(L, 'att' + i, i % 2 ? 'aclla' : 'inca_noble', at(1 + (i < 2 ? -1 : 1) * (2.8 + (i % 2) * 1.5), -55.8 - (i % 2) * 0.9, 0, 13.5), { faction: 'neutral' });
        const pk = T.at('plank'), pm = plank(); L.addDyn(pm, pk.x, pk.y, pk.z, pk.yaw); L.state.plank = pm;
      },
      async run(L) {
        const T = W.sets.alive, at = L.state.at, g = L.actor('orejon'), p = pl(), lord = L.actor('lord');
        try { await L.guard(G.ui.chapter({ num: '', title: 'Tumbes', place: 'As Candia tells it', date: '1528' })); } catch (e) { if (typeof e === 'symbol') throw e; }
        unlock(L, 'what_eat');
        // the lord's man walks ahead whenever you come near him
        const WP = [[0, 62], [0, 40], [0, 6], [0, -9.5], [0, -29.5], [-2, -49.8, 13.5], [-4.6, -53.4, 13.5]]; L.tick(() => { if (g.wp < WP.length && !g._go && near(p.pos, g.pos, 8)) { const q = WP[g.wp++], w = at(q[0], q[1]); g.moveTo(w.x, w.z, { speed: 2.3, face: T.yaw(0) }); try { g.play('beckon', { upper: true }); } catch { /* */ } } });
        L.objective('Go up into the town', g);
        // beard
        L.until(() => near(p.pos, at(-3, 30), 5.5)).then(async () => { const a = L.actor('beard1'), b = L.actor('beard2'); a.follow(p, { dist: 0.95, side: 0.5, speed: 2.6 }); await L.wait(2.6); a.follow(null); a.face(p); a.play('offer_book', { upper: true }); await L.wait(1.6); loop(a, 'laugh'); loop(b, 'laugh'); loop(L.actor('beard3'), 'cheer'); await L.wait(3); a.moveTo(at(-5.4, 30).x, at(-5.4, 30).z, { speed: 1.6 }); }).catch(() => { });
        // the washing: Candia's voice on the water, years later
        L.until(() => near(p.pos, T.at('wash'), 8)).then(async () => { unlock(L, 'washing'); await L.say(...S.candia_washing); }).catch(() => { });
        L.interact(L.actor('lady'), 'Take the cup', async () => { L.actor('lady').play('offer_book', { upper: true }); await L.wait(0.8); p.play('drink'); G.audio.sfx('heal'); unlock(L, 'capullana'); await L.wait(1.5); loop(L.actor('lady'), 'laugh', { loop: false }); }, { r: 2.2 });
        const callChildBack = shellChild(L, T, at, p);
        L.interact(L.actor('cat') || T.at('garden'), 'The lord\u2019s cat', () => { L.state.cat = true; try { L.actor('cat').play('wake'); } catch { /* */ } }, { r: 2 });
        L.interact(L.state.cage, 'Open the cage', async () => { callChildBack(); const c = L.state.cage, b = c.userData.bird, t0 = G.time; G.audio.sfx('rooster'); L.tick(() => { const t = G.time - t0; b.position.z = Math.min(1.1, t * 0.7); b.position.y = 0.04 * Math.abs(Math.sin(t * 9)) * (t < 1.6 ? 1 : 0); b.rotation.x = t > 1.7 && t < 4.4 ? -0.5 * Math.sin((t - 1.7) * 1.16) ** 2 : 0; return t < 6; }); await L.wait(1.8); for (const h of L.state.cr.slice(2)) h.setAnim('cheer', { spread: 0.6 }); for (let i = 0; i < 5; i++) { const k = L.actor('kid' + i); k.follow(null); const q = ring(c.position, 5, 2.2)[i]; k.moveTo(q.x, q.z, { speed: 4.5 }).then(() => loop(k, 'cheer')); } await L.wait(5); for (const h of L.state.cr.slice(2)) h.setAnim('idle', { spread: 1 }); for (let i = 0; i < 5; i++) L.actor('kid' + i)?.follow(p, { dist: 2.6 + i * 0.7, side: (i - 2) * 1.1, speed: 5.2 }); }, { r: 2.2 });
        await L.until(() => p.pos.z >= at(0, 10).z); L.objective('Follow him to the house of five doors', g, 'or look about the town first');
        await L.until(() => p.pos.z >= at(0, -25).z); L.objective('Climb to the lord', T.at('top'));
        await L.until(() => p.pos.y > TUM.y + 12.6 && near(p.pos, T.at('top'), 7));
        // AWE: the painted town, the sea, the ship very small on it
        L.objective(''); G.audio.music(null, { fade: 2 }); G.audio.stinger('vista'); vista({ yaw: PI + 0.25, pitch: 0.16, dist: 7.5, fov: 62, height: 2.2, pace: 2.2 }); await L.wait(6.5); follow();
        const gm = T.at('gun'); L.objective('Show them the gun', gm); await L.useOnce(gm, 'Fire at the plank', { r: 2.2 });
        // the shot
        callChildBack();
        const pk = T.at('plank'); p.place(gm.x, gm.z, Math.atan2(pk.x - gm.x, pk.z - gm.z), gm.y); L.cutscene(true); L.cam.shot({ from: [gm.x - 3.5, gm.y + 2.1, gm.z + 4.5], look: [pk.x, pk.y + 1.4, pk.z], fov: 40, dur: 3.2 }); let fire = { hit: 0.9 }; try { fire = p.play('arquebus_fire') || fire; } catch { /* */ } await L.wait(Math.max(0.6, fire.hit || 0.9));
        G.audio.sfx('arquebus'); G.pipeline?.flash?.('#fff4d8', 0.18); G.director?.shake?.(0.6); const mz = new V3(p.pos.x + Math.sin(p.yaw) * 1.3, p.pos.y + 1.45, p.pos.z + Math.cos(p.yaw) * 1.3); G.fx.burst('smoke', mz, { n: 26, dir: new V3(Math.sin(p.yaw), 0.15, Math.cos(p.yaw)) }); G.fx.burst('spark', mz, { n: 18 });
        const top = L.state.plank.userData.top, t0 = G.time; L.tick(() => { const t = G.time - t0; top.position.set(-t * 2.2, 1.76 + 2.4 * t - 4.9 * t * t, -t * 0.8); top.rotation.set(t * 5, 0, t * 3); if (top.position.y < 0.1) { top.position.y = 0.06; top.rotation.set(PI / 2, 0, 0.4); return false; } }); G.fx.burst('dust', new V3(pk.x, pk.y + 1.5, pk.z), { n: 14 });
        for (const h of L.state.cr) { try { h.bowWave(p.pos.x, p.pos.z, 40, { kind: 'prostrate', hold: 7 }); } catch { h.setAnim('kneel'); } } for (let i = 0; i < 3; i++) { const a = L.actor('att' + i); if (a) try { a.play(i % 2 ? 'cower' : 'knockdown'); } catch { /* */ } } try { lord.play('knockdown'); } catch { /* */ } for (let i = 0; i < 5; i++) { const k = L.actor('kid' + i); if (k) { k.follow(null); loop(k, 'cower'); } }
        G.audio.ambience(null); await L.wait(3.4);   // nobody speaks
        // he gets up, and gives the thunder a drink
        L.cam.shot({ from: [gm.x + 2.6, gm.y + 1.7, gm.z + 2.4], look: [gm.x, gm.y + 1.3, gm.z], fov: 34, dur: 6 }); try { lord.anim.setStance('relaxed'); await L.guard(lord.play('getup').done); } catch (e) { if (typeof e === 'symbol') throw e; } await L.guard(lord.moveTo(gm.x + Math.sin(p.yaw) * 1.5 + 0.5, gm.z + Math.cos(p.yaw) * 1.5, { speed: 1.5, stop: 0.5, timeout: 9 })); lord.face(p); p.face(lord); await L.wait(0.6); try { lord.play('offer_book', { upper: true }); } catch { /* */ } G.audio.sfx('splash', { vol: 0.5 }); G.fx.burst('splash', mz, { n: 8 }); await L.wait(1.4);
        G.audio.ambience('town'); await L.say(...S.candia_gun); unlock(L, 'candia'); for (const h of L.state.cr) { try { h.rise(p.pos.x, p.pos.z, 12); } catch { h.setAnim('idle'); } } await L.wait(2.5); L.cutscene(false);
        await next(L);
      } },
    // ------------------------------------------------------------------ 3. sunset on the strait: the horse, the fleet, Tumala, the knots
    { id: 'sunset',
      enter(L) {
        show(); sea('sunset'); sky({ ...SUNSET, sunEl: 6 }); G.audio.ambience('sea'); G.audio.music(null, { fade: 1 });
        const path = L.state.path = C2(), a = path.at(4, {}), R = L.state.R = createRaft(L, { x: a.x, z: a.z, yaw: a.yaw, path }); const F = L.state.F = createFleet(L, { path, slots: SLOTS.slice(0, 11), lead: () => R.s }); onRaft(L, R, F); L.state.H = helm(L, R); createSwells(L, R, { every: 17, on: () => R.s > 10 && R.s < 150 && !L.state.quiet });
        // Tumala's own raft, out of the north-east
        const tr = L.state.TR = createFleet(L, { path, slots: [[-70, 120, false]], lead: () => R.s }); const t = npc(L, 'tumala', 'puna_chief', R, { weapon: null, faction: 'neutral' }); t.anchor = tr.rafts[0].seat(1.5, 0.6, PI / 2); for (let i = 0; i < 2; i++) { const s = npc(L, 'son' + i, 'puna_warrior', R, { weapon: null, faction: 'neutral', name: 'Son of Tumbal\u00e1' }); s.anchor = tr.rafts[0].seat(0.4 - i * 1.2, -1.2 - i, PI / 2); }
        try { flock('pelican', 6, { x: a.x - 40, z: a.z - 90, r: 50, h: 10 }); } catch { /* */ }
      },
      async run(L) {
        const R = L.state.R, F = L.state.F, TR = L.state.TR.rafts[0], path = L.state.path, p = pl(); L.objective('Hold the course for Pun\u00e1', L.actor('ruiz'));
        // the horse shifts
        await L.until(() => R.s > 26); R.heel = 0.2; try { R.horse.anim.play('rear'); } catch { /* */ } G.audio.sfx('horse_neigh'); bark(L.actor('paddler2'), S.barks.raft[0], 3); L.state.H.drop(); L.objective('Stand on the high side', R.knots[0]); let lvl = 0, tt = 0; await L.until(() => { tt += G.dt; lvl = Math.abs(R.roll) < 0.075 ? lvl + G.dt : 0; return lvl > 2.2 || tt > 20; }); R.heel = 0; L.state.H.open(); bark(L.actor('paddler'), S.barks.raft[1], 3.5); L.objective('Hold the course for Pun\u00e1', L.actor('ruiz'));
        // AWE: the fleet under sail at sunset. Eight seconds of nothing.
        await L.until(() => R.s > 62); L.state.quiet = true; L.state.H.drop(); L.objective(''); R.hold = 0; await play_sails(L, { onEnd() { R.board(p); } }); sky({ ...SUNSET, sunEl: 3.4 }); G.audio.ambience('sea'); R.hold = 0.55; G.sky.tween({ sunEl: 2.5 }, 10); vista({ yaw: R.yaw + PI - 0.5, pitch: 0.05, dist: 10, fov: 64, height: 2.6, orbit: 0.02, pace: null }); await L.wait(1.6); await L.say(...S.sunset); await L.wait(4.5); follow(); R.hold = 1;
        // Tumala closes
        L.state.TR.rafts[0].dx = -9.5; L.state.TR.rafts[0].ds = 1; await L.until(() => R.s > 104 && Math.hypot(TR.x - R.x, TR.z - R.z) < 16); R.hold = 0.35; L.cutscene(true); const fp = R.world(1.2, -1.8, 2.3), tp = TR.g.position; L.cam.shot({ from: [fp.x + 2.5 * Math.cos(R.yaw), fp.y + 0.3, fp.z - 2.5 * Math.sin(R.yaw)], look: [tp.x, 1.9, tp.z], fov: 38, dur: 8 });
        await L.say(...tongue(S.tumala_offer)); const pick = await L.choice(S.choices.puna_raft); await L.say(...tongue(reply(S, 'puna_raft', pick)));
        if (pick === 'beside') { const t = L.actor('tumala'); t.anchor = R.seat(1.75, -1.1, -PI / 2); sit(t); for (let i = 0; i < 2; i++) { const s = L.actor('son' + i); s.anchor = R.seat(1.8, 0.2 + i * 0.9, -PI / 2); sit(s); } } else F.spread = 1.8;
        L.cutscene(false); R.hold = 1; L.state.H.open(); L.state.quiet = false; L.objective('Hold the course for Pun\u00e1', L.actor('ruiz'));
        // the knots go
        await L.until(() => R.s > 150); L.state.quiet = true; L.state.H.drop(); R.hold = 0.45; G.director?.shake?.(0.4); G.audio.sfx('stagger'); try { R.horse.anim.play('rear'); } catch { /* */ } await L.say(...S.lashings_go);
        await saveRaft(L, R, p);
        L.state.H.open();
        R.hold = 0.8; const rs = G.time; L.tick(dt => { R.spread = Math.max(0, R.spread - dt * 0.3); return G.time - rs < 4; }); unlock(L, 'balsa');
        L.cutscene(true); const f = L.actor('felipillo'), tm = L.actor('tumala'); if (f && tm) L.cam.twoShot(f, tm, { dist: pick === 'beside' ? 3.6 : 7, side: 1, dur: 7 }); await L.say(...tongue(S.lashings_held)); L.cutscene(false);
        await L.until(() => R.s > path.len - 14 || G.test?.auto);
        await next(L);
      } },
    // ------------------------------------------------------------------ 4. El Estero: the cross where no Christian should have been
    { id: 'estero',
      enter(L) {
        const E = W.sets.estero; show('estero'); sea('dusk'); sky({ ...PRESETS.puna, time: 18.6, sunEl: -1.5, sunAz: 240, cloud: 0.7, bands: 0.9, zenith: '#0e1250', mid: '#6a3068', horizon: '#ff6a24', glow: '#ff8a2a', sunI: 0.5, ambSky: '#4a4ab8', ambGround: '#7a3c2a', ambI: 0.9, wet: 0.9, dust: 0.3, fogFar: 1800, stars: 0.15 }); try { G.fx.weather('rain', 0.22); } catch { /* */ }
        G.audio.ambience('jungle'); G.audio.music(null, { fade: 1 });
        const s = E.at('land'); createPlayer({ cast: 'pizarro', x: s.x, z: s.z, yaw: s.yaw }); const p = pl();
        const f = npc(L, 'felipillo', 'felipillo', { x: s.x - 1, z: s.z + 1 }, { weapon: null }); f.follow(p, { dist: 0.9, side: -0.8, speed: 4.8 }); const j = npc(L, 'juan', 'juan', { x: s.x + 2, z: s.z + 2 }, { offhand: null }); j.follow(p, { dist: 2.4, side: 1.5, speed: 4.6 }); const c = npc(L, 'candia', 'candia', { x: s.x + 3, z: s.z + 3 }); c.follow(p, { dist: 4, side: -2, speed: 4.4 }); const h = npc(L, 'hernando', 'hernando', { x: s.x - 3, z: s.z + 3 }); h.follow(p, { dist: 4.6, side: 2.4, speed: 4.4 });
        const ch = E.at('chief'); const t = npc(L, 'tumala', 'puna_chief', { x: ch.x, z: ch.z, yaw: ch.yaw }, { weapon: null, faction: 'neutral' }); sit(t); for (let i = 0; i < 2; i++) sit(npc(L, 'son' + i, 'puna_warrior', { x: ch.x + (i ? 1.5 : -1.5), z: ch.z - 0.4, yaw: ch.yaw + (i ? -0.3 : 0.3) }, { weapon: null, faction: 'neutral', name: 'Son of Tumbal\u00e1' }));
        const d = E.at('door'); npc(L, 'oldwoman', 'commoner_f', { x: d.x, z: d.z, yaw: d.yaw + PI }, { name: 'Old woman', human: { face: { age: 0.95 }, hair: { color: '#b8b4ae' } } });
        // children, hidden in the huts until the bell
        const R = rng(3), hut = E.at('hut'); for (let i = 0; i < 8; i++) { const k = npc(L, 'kid' + i, 'child', { x: hut.x + (R() - 0.5) * 18 - 6, z: hut.z + (R() - 0.5) * 14 - 8 }); k.human.setVisible?.(false); }
        // the feast: dancers round the fires, people on the mats
        const fires = E.marks.fire || []; try { L.state.dancers = G.crowd.add({ kind: 'puna_warrior', positions: fires.flatMap((m, i) => ring(m, 9, 3.1, i)), anim: 'dance', weapon: false }); L.state.sitters = G.crowd.add({ kind: 'commoner', positions: ring(E.at('chief'), 18, 7.5).filter(q => Math.hypot(q.x - E.at('store').x, q.z - E.at('store').z) > 6), anim: 'sit' }); } catch (e) { console.warn('crowd', e); }
        for (const m of fires) { try { G.fx.fire(new V3(m.x, m.y + 0.25, m.z), { size: 1.3, light: true }); } catch { /* */ } }
        L.state.drumOn = true; let dt0 = 0, n = 0; L.tick(dt => { if (!L.state.drumOn) return; dt0 -= dt; if (dt0 <= 0) { n++; dt0 = n % 4 === 3 ? 0.62 : 0.31; G.audio.sfx('drum', { pos: E.at('drums'), vol: 0.7, rate: n % 4 === 0 ? 0.8 : 1 }); } });
      },
      async run(L) {
        const E = W.sets.estero, p = pl(), f = L.actor('felipillo'); unlock(L, 'puna');
        L.objective('Go up into the village', E.at('cross')); await L.until(() => near(p.pos, E.at('cross'), 9));
        // a tall cross, here
        L.objective(''); vista({ look: E.at('cross'), pitch: -0.32, dist: 5.5, fov: 58, pace: 2.2 }); await L.wait(5); follow();
        const bell = E.at('bell'); L.objective('Ring the bell', bell); await L.useOnce(bell, 'Ring the bell', { r: 2 }); G.audio.sfx('church_bell', { pos: bell }); G.audio.sfx('bells', { pos: bell }); p.play('pull_up', { upper: true }); L.objective('');
        const spots = ring(p.pos, 8, 2.6, 0.4); for (let i = 0; i < 8; i++) { const k = L.actor('kid' + i); k.human.setVisible?.(true); k.moveTo(spots[i].x, spots[i].z, { speed: 5.4, stop: 0.5, timeout: 9 }).then(() => { k.face(p); loop(k, 'cheer'); }); } try { L.state.kids = G.crowd.add({ kind: 'commoner', scale: 0.66, positions: ring(p.pos, 22, 5.2, 0.2).map((q, i) => ({ ...q, x: q.x + Math.sin(i * 7) * 1.2, z: q.z + Math.cos(i * 5) * 1.2 })), anim: 'cheer' }); } catch { /* */ }
        await L.wait(2.8); await L.say(...S.cross_children);
        const ow = L.actor('oldwoman'); L.objective('The painted door', ow); await L.useOnce(ow, 'Speak to her', { r: 2.6 }); L.cutscene(true); f.follow(null); await L.guard(f.moveTo(ow.pos.x + Math.sin(ow.yaw + 1) * 1.6, ow.pos.z + Math.cos(ow.yaw + 1) * 1.6, { speed: 3, timeout: 4 })); f.face(ow); L.cam.twoShot(ow, f, { dist: 3.2, side: -1, dur: 9 }); await L.say(...tongue(S.molina_dead)); L.cutscene(false); f.follow(p, { dist: 0.9, side: -0.8, speed: 4.8 });
        // the feast. Nobody interprets it.
        const t = L.actor('tumala'); G.sky.tween({ sunEl: -7, stars: 0.6, ambI: 0.7 }, 30); L.objective('Sit with Tumbal\u00e1', t); await L.until(() => near(p.pos, t.pos, 4.5)); await L.say(...tongue(S.feast)); L.objective('Walk through the feast', null);
        const cl = E.at('clubs'); L.interact(cl, 'Look under the mat', () => { L.state.saw = true; p.play('kneel_pray', { loop: false }); }, { r: 2 });
        await L.wait(9); const st = E.at('store'); f.follow(null); f.moveTo(E.at('storeOut').x, E.at('storeOut').z, { speed: 3.4 }).then(() => { try { f.play('beckon', { upper: true }); } catch { /* */ } }); L.objective('Felipillo wants a word', E.at('storeOut')); await L.until(() => near(p.pos, E.at('storeOut'), 3.2));
        L.cutscene(true); L.state.drumOn = true; f.face(p); L.cam.closeup(f, { dist: 1.7, side: 0.5, dur: 10, push: 0.2 }); await L.say(...S.felipillo_report); const pick = await L.choice(S.choices.puna_word);
        if (pick === 'look') { L.cam.shot({ from: [cl.x + 1.6, cl.y + 1.1, cl.z + 2.2], look: [cl.x + 0.6, cl.y, cl.z - 0.4], fov: 34, dur: 7 }); } await L.say(...reply(S, 'puna_word', pick)); unlock(L, 'boys'); L.cutscene(false); void st;
        await next(L);
      } },
    // ------------------------------------------------------------------ 5. the night watch: a ring of fires round one small camp
    { id: 'night',
      enter(L) {
        const A = W.arena; show('camp'); sea('night'); sky({ ...PLAN.sky }); A.enter(L); calm(A); G.audio.ambience('night_camp'); G.audio.music(null, { fade: 1 });
        const s = A.at('camp'); createPlayer({ cast: 'pizarro', x: s.x - 9, z: s.z + 4, yaw: PI / 2 + 0.4 }); const p = pl();
        try { G.fx.fire(new V3(s.x, s.y + 0.2, s.z - 3), { size: 0.9, light: true }); } catch { /* */ }
        const tz = A.W(-9.5, 6.2), t = npc(L, 'tumala', 'puna_chief', { x: tz.x, z: tz.z, yaw: PI / 2 }, { weapon: null, faction: 'neutral' }); sit(t); const f = npc(L, 'felipillo', 'felipillo', { x: tz.x + 1.6, z: tz.z - 1.2, yaw: -1.2 }, { weapon: null });
        const bw = A.W(2.2, -1.2); sit(npc(L, 'sergeant', 'rodelero', { x: bw.x, z: bw.z, yaw: 2.2 }, { weapon: null, offhand: null, name: 'Sergeant' })); loop(npc(L, 'barber', 'sailor', { x: bw.x + 0.75, z: bw.z - 0.5, yaw: -1 }, { name: 'The Barber', weapon: 'dagger' }), 'talk_calm');
        const gl = A.at('gapL'); loop(npc(L, 'juan', 'juan', { x: gl.x + 1.5, z: gl.z + 2.5, yaw: PI }), 'point', { loop: false }); const tw = A.at('tower'); npc(L, 'ballestero', 'ballestero', { x: tw.x + 4, z: tw.z + 1.5, yaw: PI });
        const R = rng(8); [[7, 7], [-3, 9], [14, -4], [-16, 2], [5, -9]].forEach(([x, z], i) => { const w = A.W(x, z); const a = npc(L, 'man' + i, ['rodelero', 'piquero', 'arcabucero', 'sailor_2', 'rodelero'][i], { x: w.x, z: w.z, yaw: R() * 6 }); if (i % 2) sit(a); });
        npc(L, 'valverde', 'valverde', A.at('cross'), {}).play?.('kneel_pray', { loop: true }); void f; void p;
      },
      async run(L) {
        const A = W.arena, p = pl(), t = L.actor('tumala'), f = L.actor('felipillo');
        L.cutscene(true); L.cam.twoShot(t, f, { dist: 3.4, side: 1, dur: 9 }); await L.say(...tongue(S.tumala_bound)); L.cutscene(false);
        L.objective('Walk the sentries', L.actor('barber')); await L.until(() => near(p.pos, L.actor('barber').pos, 4.5)); await L.say(...S.night_barber);
        const cr = A.at('cross'); L.interact(cr, 'Pray', async () => { try { await L.guard(G.progress.pray({ text: ['Salve Regina, mater misericordiae, vita, dulcedo et spes nostra, salve.', 'Hail, holy Queen, mother of mercy, our life, our sweetness and our hope.'], dur: 5, fill: 40 })); } catch (e) { if (typeof e === 'symbol') throw e; } }, { r: 2.6 });
        let bk = 0; L.tick(dt => { for (let i = 0; i < 3; i++) { const m = L.actor('man' + (i * 2)); if (m && !m.spoke && near(p.pos, m.pos, 4) && G.time - bk > 14 && !L.state.hush) { m.spoke = true; bk = G.time; bark(m, S.barks.camp_night[i], 4.5); } } });
        // the drums, and the fires lit in threes
        const j = L.actor('juan'); L.objective('Walk the sentries', j); L.state.drumOn = true; let d0 = 0, n = 0; L.tick(dt => { if (!L.state.drumOn) return; d0 -= dt; if (d0 <= 0) { n++; d0 = n % 3 === 0 ? 0.9 : 0.36; G.audio.sfx('drum', { pos: A.at('farBank'), vol: 0.9, rate: 0.85 }); } }); A.drums(true);
        await L.until(() => near(p.pos, j.pos, 5)); A.lightRing(16); L.objective(''); L.state.hush = true; vista({ yaw: A.yaw(PI), pitch: 0.02, dist: 6, fov: 66, height: 2.1, pace: 2 }); await L.wait(5.5); await L.say(...S.night_drums); await L.wait(6); follow();
        const b = L.actor('ballestero'); L.objective('Walk the sentries', b); await L.until(() => near(p.pos, b.pos, 5) && (A.state.ring ?? 1) > 0.8);
        // the drums stop. Three seconds.
        L.state.drumOn = false; A.drums(false); G.audio.ambience(null); L.objective(''); await L.wait(3); await L.say(...S.alarm); G.audio.sfx('trumpet', { pos: p.pos });
        await next(L);
      } },
    // ------------------------------------------------------------------ 6. before dawn: the fight in the burning camp
    { id: 'battle',
      enter(L) {
        const A = W.arena; show('camp'); sea('night'); sky({ ...PLAN.sky }); A.enter(L); A.lightRing(1.5); A.fleetBurns?.(true); G.audio.ambience('night_camp'); G.audio.music('battle_puna', { fade: 1 }); G.audio.intensity?.(0.7);
        const s = A.at('camp'); createPlayer({ cast: 'pizarro', x: s.x, z: s.z - 4, yaw: A.yaw(PI) });
        const ally = (id, cast, x, z, o) => { const w = A.W(x, z), a = npc(L, id, cast, { x: w.x, z: w.z, yaw: A.yaw(PI) }, o); try { G.combat.giveBrain(a, { group: 'company', aggro: 26, leash: 40 }); } catch (e) { console.warn(e); } return a; };
        ally('hernando', 'hernando', -6, -9); ally('juan', 'juan', 5, -10); ally('candia', 'candia', -2, -12.5); ally('rod1', 'rodelero', 10, -13); ally('rod2', 'rodelero', -12, -14); ally('ball', 'ballestero', 2, -7);
        const sf = A.at('surf'); for (let i = 0; i < 3; i++) { const m = createMount({ x: sf.x + i * 3 - 3, z: sf.z - 5 - (i % 2) * 2, yaw: A.yaw(PI + i * 0.4), coat: ['bay', 'grey', 'chestnut'][i] }); m.keep = true; (L.state.mounts ||= []).push(m); } L.state.mounts = L.state.mounts.slice(-3);
      },
      async run(L) {
        const A = W.arena, p = pl(), C = G.combat; const wave = (name, list) => C.spawnWave(list.map(([cast, m, o]) => ({ cast, x: m.x, z: m.z, yaw: A.yaw(0), ...o })), { group: name, aggro: 90, leash: 200 });
        const off = (m, dx, dz) => ({ x: m.x + dx, z: m.z + dz }), left = n => L.until(() => C.alive(n) <= 0); let tw;
        // 1: over the channel, at the gaps in the stakes
        L.objective('Hold the stakes', A.at('gapL')); A.assault?.(1.1); await L.wait(1.5); const f0 = A.at('ford', 0), f1 = A.at('ford', 1), w1 = wave('w1', [['puna_warrior', off(f0, -1, 6)], ['puna_warrior', off(f0, 2, 9)], ['puna_warrior', off(f0, 0, 12), { weapon: 'macana' }], ['puna_warrior', off(f1, 1, 7)], ['puna_warrior', off(f1, -2, 10), { weapon: 'macana' }], ['inca_hondero', off(f1, 3, 3)]]); bark(w1[0], S.barks.enemy[2], 3);
        tw = 0; await L.until(() => C.alive('w1') <= 1 || (tw += G.dt) > 80); bark(L.actor('juan'), S.barks.battle[2], 3.5);
        // 2: "The animals first!" They go round by the surf for the horses
        A.burnTents?.(); const sf = A.at('surf'), sl = A.at('spawnL'), sr = A.at('spawnR'); const w2 = wave('w2', [['puna_warrior', off(sl, 0, 16)], ['puna_warrior', off(sl, 2, 19), { weapon: 'macana' }], ['puna_warrior', off(sr, 0, 15)], ['puna_warrior', off(sr, -2, 18)], ['inca_hondero', off(sr, 1, 12)]]); for (const a of w2) { a.brain.home = { x: sf.x, z: sf.z - 5, yaw: 0 }; } bark(w2[0], S.barks.enemy[0], 3.5); L.objective('To the horses', off(sf, 0, -5)); await L.wait(2.5); bark(L.actor('rod1'), S.barks.battle[3], 3);
        tw = 0; await L.until(() => C.alive('w2') <= 0 || (tw += G.dt) > 80);
        // Hernando is hit
        const h = L.actor('hernando'), j = L.actor('juan'); if (h && !h.dead) { try { h.brain = null; h.stop(); h.play('wounded', { loop: true }); } catch { /* */ } L.cutscene(true); L.cam.closeup(h, { dist: 2.2, side: 0.6, dur: 6 }); await L.say(...S.hernando_hit); L.cutscene(false); L.objective('Lift him', h); let lifted = false; L.interact(h, 'Lift him', () => { lifted = true; }, { r: 2.4 }); tw = 0; await L.until(() => lifted || (tw += G.dt) > 25); try { h.play('getup'); } catch { /* */ } try { C.giveBrain(h, { group: 'company', aggro: 14, leash: 12 }); } catch { /* */ } } void j;
        // the gun; the tower comes down; the last of them, in step
        const gun = A.at('gun'); L.objective('Fire the falconet', gun); let fired = false; L.interact(gun, 'Fire the falconet', () => { fired = true; }, { r: 2.6 }); const w3 = wave('w3', [['puna_warrior', off(A.at('gapL'), -1, -3)], ['puna_warrior', off(A.at('gapL'), 1.5, -5), { weapon: 'macana' }], ['puna_warrior', off(A.at('gapR'), 0, -3)], ['puna_warrior', off(A.at('gapR'), 2, -5)], ['inca_captain', off(A.at('gapR'), -2, -6), { name: 'War captain of Pun\u00e1' }]]); bark(w3[4], S.barks.enemy[1], 3.5);
        tw = 0; await L.until(() => fired || C.alive('w3') <= 0 || (tw += G.dt) > 60); if (fired) { G.audio.sfx('falconet', { pos: gun }); G.pipeline?.flash?.('#ffe2b0', 0.2); G.director?.shake?.(0.9); const fb = A.at('farBank'); try { G.fx.burst('smoke', new V3(gun.x, gun.y + 1, gun.z - 1.5), { n: 40, dir: new V3(0, 0.2, -1) }); A.crowds.host?.scatterFrom(fb.x, fb.z + 10, { speed: 5, radius: 60 }); } catch { /* */ } bark(L.actor('candia'), S.barks.battle[0], 3); } A.fellTower?.(); L.objective('Drive them into the water', null);
        tw = 0; await L.until(() => C.alive('w3') <= 0 || (tw += G.dt) > 90); for (const g of ['w1', 'w2', 'w3']) try { C.retreat(g); } catch { /* */ }
        // morning comes up behind them
        L.objective(''); G.audio.music(null, { fade: 4 }); G.audio.stinger('victory'); A.dawn?.(12); try { A.crowds.host?.setAnim('flee'); A.crowds.host?.moveTo({ dx: 0, dz: -1 }, 3); } catch { /* */ } await L.wait(7);
        await next(L);
      } },
    // ------------------------------------------------------------------ 7. noon: the reckoning
    { id: 'morning',
      enter(L) {
        const A = W.arena; show('camp'); sea('noon'); A.enter(L); calm(A, true); sky({ ...PRESETS.puna, time: 11.5, sunEl: 52, sunAz: 60, cloud: 0.55, bands: 0.5, zenith: '#2a4aa8', mid: '#8aa0c8', horizon: '#ffdcae', glow: '#ffe2b8', sunColor: '#fff0d8', sunI: 1.25, ambSky: '#8a9ad8', ambGround: '#b0805a', ambI: 1.0, dust: 0.55, dustH: 30, fogFar: 2200, shafts: 0.4, sunSize: 1 });
        G.audio.ambience('sea'); G.audio.music('lament', { fade: 4 });
        const s = A.at('camp'); createPlayer({ cast: 'pizarro', x: s.x + 6, z: s.z + 9, yaw: A.yaw(PI) }); const p = pl();
        const c = A.W(-2, -6); for (let i = 0; i < 3; i++) { const a = npc(L, 'chief' + i, 'puna_warrior', { x: c.x + (i - 1) * 1.1, z: c.z, yaw: A.yaw(0) }, { weapon: null, faction: 'neutral', name: 'A chief of Pun\u00e1' }); try { a.anim.setStance('kneel'); } catch { /* */ } }
        for (let i = 0; i < 4; i++) { const w = A.W(-7 + i * 1.3, -10.5 - (i % 2)); npc(L, 'tumb' + i, 'tallan', { x: w.x, z: w.z, yaw: A.yaw(0.4) }, { weapon: 'porra_axe', name: 'Man of Tumbes' }); }
        const fw = A.W(0.5, -3.5); npc(L, 'felipillo', 'felipillo', { x: fw.x, z: fw.z, yaw: A.yaw(0.8) }, { weapon: null }); const hw = A.W(3.4, -4.4); npc(L, 'hernando', 'hernando', { x: hw.x, z: hw.z, yaw: A.yaw(-2.4) }); const vw = A.W(2.6, -7.4); npc(L, 'valverde', 'valverde', { x: vw.x, z: vw.z, yaw: A.yaw(-0.6) }); const jw = A.W(4.8, -2.2); npc(L, 'juan', 'juan', { x: jw.x, z: jw.z, yaw: A.yaw(-2.6) }, { offhand: null });
        const tw = A.W(-9.5, 6.2); sit(npc(L, 'tumala', 'puna_chief', { x: tw.x, z: tw.z, yaw: PI / 2 }, { weapon: null, faction: 'neutral' }));
        const R = rng(12); for (let i = 0; i < 7; i++) { const w = A.W(-18 + R() * 40, -16 + R() * 10); try { const o = P.corpse_cover({ c: i % 3 ? '#b8a88a' : '#7d1f2a', cross: i % 3 === 0 }); L.addDyn(o, w.x, null, w.z, R() * 6); } catch { /* */ } }
        try { flock('seagull', 12, { x: s.x, z: s.z + 26, r: 34, h: 16 }); } catch { /* */ } void p;
      },
      async run(L) {
        const A = W.arena, p = pl(), f = L.actor('felipillo'), t = L.actor('tumala'), j = L.actor('juan');
        L.objective('Go to the prisoners', f); await L.until(() => near(p.pos, f.pos, 4.5)); L.cutscene(true); L.cam.twoShot(f, L.actor('chief1'), { dist: 4.6, side: -1, dur: 9 }); await L.say(...S.reckoning); const pick = await L.choice(S.choices.puna_justice); await L.say(...reply(S, 'puna_justice', pick));
        // off screen. Axes lifted; cut to gulls.
        for (let i = 0; i < 4; i++) { try { L.actor('tumb' + i).play('raise_sword'); } catch { /* */ } } if (pick === 'watch') { L.cam.closeup(j, { dist: 1.5, side: -0.5, dur: 3.2, push: 0.1 }); await L.wait(3.0); } const s = A.at('surf'); L.cam.shot({ from: [s.x, 2.2, s.z - 6], look: [s.x + 6, 19, s.z + 30], lookTo: [s.x - 8, 22, s.z + 34], fov: 42, dur: 7 }); G.audio.music(null, { fade: 1 }); await L.wait(5.5);
        for (let i = 0; i < 3; i++) L.remove('chief' + i);
        // Tumala is let go
        const w = A.W(2, 4); p.place(w.x + 2.2, w.z - 0.6, PI / 2 * 3); try { t.anim.setStance('relaxed'); } catch { /* */ } t.place(w.x - 4, w.z + 2, PI / 2); const fw = { x: w.x + 1.6, z: w.z + 1.4 }; f.place(fw.x, fw.z, -2); L.cam.twoShot(t, f, { dist: 4.4, side: 1, dur: 10 }); await L.guard(t.moveTo(w.x + 0.4, w.z - 0.4, { speed: 1.3, timeout: 6 })); t.face(p); await L.say(...tongue(S.tumala_freed.slice(0, 1))); t.face(f); await L.say(...S.tumala_freed.slice(1)); const fd = A.at('gapL'); t.moveTo(fd.x, fd.z - 6, { speed: 1.4 }); L.cam.shot({ from: [w.x + 5, 1.9, w.z + 3], look: [fd.x, 1.2, fd.z], fov: 36, dur: 5 }); await L.wait(4); L.cutscene(false);
        await next(L);
      } },
    // ------------------------------------------------------------------ 8. Tumbes, 1532. The same streets.
    { id: 'tumbes_ash',
      enter(L) {
        const T = W.sets.ash, at = (x, z, yaw = 0, y) => ({ ...T.W(x, z, y ?? 0), y: y != null ? TUM.y + y : undefined, yaw: T.yaw(yaw) }); L.state.at = at;
        show('ash'); sea('ash'); sky({ ...PRESETS.puna, time: 16.5, sunEl: 9, sunAz: 236, cloud: 0.92, deck: 0.9, weather: 'rain', zenith: '#1a1c34', mid: '#4a4660', horizon: '#c8642e', glow: '#e0702a', aerial: '#5a5064', fogColor: '#6a5a60', sunI: 0.55, ambSky: '#6a70a0', ambGround: '#5a4238', ambI: 0.95, fogNear: 14, fogFar: 700, wet: 1, dust: 0.2, shafts: 0.3 });
        G.audio.ambience('rain'); G.audio.music(null, { fade: 1 });
        const b = at(0, 101, PI); createPlayer({ cast: 'pizarro', x: b.x, z: b.z, yaw: b.yaw }); const p = pl();
        const j = npc(L, 'juan', 'juan', at(2, 104), { offhand: null }); j.follow(p, { dist: 2.2, side: 1.6, speed: 4.4 }); const c = npc(L, 'candia', 'candia', at(-2.5, 105)); c.follow(p, { dist: 3.2, side: -1.8, speed: 4.4 }); const f = npc(L, 'felipillo', 'felipillo', at(-1, 95, PI), { weapon: null });
        const om = at(21, -22.5, 1.3); sit(npc(L, 'oldman', 'commoner_m', om, { name: 'Old man', human: { face: { age: 1 }, hair: { color: '#c8c4be' } } }));
        const pk = T.at('plank'), pm = plank(); pm.userData.top.visible = false; pm.traverse(o => { if (o.isMesh) o.material = o.material.clone(), o.material.color?.multiplyScalar(0.25); }); L.addDyn(pm, pk.x, pk.y, pk.z, pk.yaw);
        try { flock('seagull', 5, { x: TUM.x, z: TUM.z - 80, r: 30, h: 12 }); } catch { /* */ }
      },
      async run(L) {
        const T = W.sets.ash, at = L.state.at, p = pl(), f = L.actor('felipillo'), c = L.actor('candia'), j = L.actor('juan');
        unlock(L, 'tumbes'); L.objective('Go up into the town', at(0, 2)); // the same words as in 1528
        L.interact(T.at('bird'), 'The red bird', () => { L.state.bird = true; p.play('kneel_pray', { loop: false }); }, { r: 3 });
        const street = leadThroughTown(L, f, [81, 67, 53, 39, 25, 12, 4].map(z => at(-1.2, z)));
        // Street depth still counts if the player walks round the houses.
        await L.until(() => p.pos.z >= at(0, 49).z);
        vista({ yaw: T.yaw(PI), pitch: .08, dist: 6.5, fov: 62, height: 2.2, pace: 2, hold: 5 });
        await L.until(() => p.pos.z >= at(0, 10).z);
        street(); follow(); L.objective('');
        c.follow(null); c.moveTo(at(0, -9).x, at(0, -9).z, { speed: 2.2 });
        f.face(at(-16, 16));
        await L.say(...S.tumbes_ash);
        // Two sails. Juan sees them before the player turns.
        j.stop(); j.face(T.at('beach')); j.play('point'); bark(j, S.sails, 4);
        const shore = leadThroughTown(L, j, [20, 35, 50, 65, 80, 96].map(z => at(1, z)));
        f.follow(p, { dist: 2.5, side: -1.4, speed: 6 });
        vista({ yaw: T.yaw(0), pitch: .04, dist: 6, fov: 63, ease: 2, hold: 3 });

        L.objective('Sails. Go down to the shore', at(0, 96)); const bs = at(6, 122), sm = createMount({ x: bs.x, z: bs.z, yaw: T.yaw(PI), coat: 'black' }); const so = npc(L, 'soto', 'soto', bs); try { G.combat.mount?.(so, { mount: sm }); } catch { /* */ } if (!so.mounted && !so.horse) { try { const { mountRider } = await import('../game/player.js'); mountRider(so, sm); } catch (e) { console.warn('puna: soto walks', e); } }
        const ships = [0, 1].map(i => { let o = null; try { o = P.caravel({ sails: 'full' }); const w = at(-40 + i * 90, 215 + i * 40); L.addDyn(o, w.x, 0, w.z, T.yaw(PI + 0.3)); } catch { /* */ } return o; }); void ships;
        await L.until(() => p.pos.z <= at(0, 83).z); shore(); follow(); L.cutscene(true); const land = at(3, 100); (sm.rider ? sm : so).moveTo?.(land.x, land.z, { speed: 4.2, timeout: 9 }); L.cam.shot({ from: [land.x - 5, TUM.y - 1, land.z - 4], look: [bs.x, 1.6, bs.z], lookTo: [land.x, TUM.y + 0.5, land.z], fov: 38, dur: 5 }); await L.wait(4.6);
        try { await L.guard(G.ui.champion({ actor: so, name: 'Hernando de Soto', title: 'First lance of the Indies' })); } catch (e) { if (typeof e === 'symbol') throw e; } L.cam.twoShot(so, p, { dist: 4.2, side: 1, dur: 8 }); await L.say(...S.soto_arrives); L.cutscene(false);
        // evening among the ruins: an old man who stayed
        G.sky.tween({ sunEl: 1, horizon: '#d8501e', ambI: .8, fogFar: 520 }, 40);
        const om = L.actor('oldman'), coals = T.W(22, -21.8, .1);
        G.fx?.fire?.(new V3(coals.x, coals.y, coals.z), { size: .92, smoke: .9, sparks: .4, light: true });
        bark(f, S.street, 4);
        // The gap between the burnt houses lies beyond the old shell mat.
        // Cutting diagonally from the shore sent Felipillo into the back wall.
        const path = [72, 58, 44, 30, 16, 2].map(z => at(1.2, z));
        path.push(at(12, -2), at(23.45, -4), at(23.45, -15), at(23.45, -22.5));
        const garden = leadThroughTown(L, f, path);
        L.objective('Walk with Felipillo', f);
        vista({ yaw: T.yaw(PI), pitch: .08, dist: 5.4, fov: 64, hold: 3, ease: 1.7 });
        // A shortcut through the ruins can leave the interpreter on the wrong side
        // of a wall. After a short wait by the coals, cut to the conversation.
        let waited = 0;
        await L.until(() => {
          if (!near(p.pos, om.pos, 10)) { waited = 0; return false; }
          waited += G.dt;
          return near(f.pos, om.pos, 3.5) || waited >= 7;
        });
        garden();
        if (!near(f.pos, om.pos, 3.5)) {
          const last = path[path.length - 1];
          await L.fade(true, .35);
          f.place(last.x, last.z, T.yaw(-PI / 2));
          await L.fade(false, .45);
        }
        f.face(om); om.face(f); L.objective('');
        L.cutscene(true); L.cam.twoShot(f, om, { dist: 3.4, side: -1, dur: 12 }); await L.say(...S.the_name);
        // The news is already travelling. The same shell calls on the next road.
        G.audio.sfx('pututu', { pos: T.W(27, -39, 4), vol: .55 });
        await L.wait(2.65);
        G.audio.sfx('pututu', { pos: T.W(4, -61, 14), vol: .42 });
        await L.wait(1.9);
        // the same street, and the hills; somewhere behind them a man who has known for a year
        L.cutscene(false); void j; await play_ashes(L, { black: true });
      } },
  ],
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + ' The walk through Tumbes in 1528 is assembled from Cieza\u2019s account of the first landings (the washing, the cock, the shot plank and the maize beer poured into the gun); its streets follow the ruin at Cabeza de Vaca only loosely, and the town is painted brighter and built taller than the record allows. The swells, the shifting horse and the falconet fired across the channel are play.' },
};
/** the camp before the alarm, or after the fight: no burning tents, no tower fire, no embers */
function calm(A, after = false) {
  try { A.crowds.camp?.setIntensity(after ? 0.25 : 0); A.crowds.towerF?.setIntensity(0); A.fleetBurns?.(false); const a = A.air_ || {}; a.S1?.userData?.set?.(after ? 0.5 : 0); if (a.em) a.em.visible = after; for (const f of A.flames || []) f.on = after ? 0.2 : 0; if (after) { for (const k of ['wall', 'wood', 'ring']) A.crowds[k]?.douse?.(); A.crowds.host?.setCount?.(0); A.crowds.foes?.setCount?.(0); } } catch (e) { console.warn('puna: calm', e); }
}
