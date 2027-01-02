// V. SANTIAGO!  Cajamarca, night of 15 to nightfall of 16 November 1532.
// Blue-black night, then white-hot day where only red and gold survive, then a blood-orange dusk. Script: data/script/cajamarca.js (staged, not rewritten).
// Stages: arrive, watch, ground, mass, wait, procession, storm, dusk. Each starts directly and rebuilds its own cast (see begin()).
import * as THREE from 'three';
import { G, on, emit, clamp, lerp } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { reply, echo, INTERLUDES } from '../data/script/index.js';
import * as P from '../world/props.js';
import { play_arrival } from '../cinema/cajamarca.js';
import * as CW from './cajamarca_world.js';
import { W, F } from './cajamarca_world.js';
import { S, PI, auto, begin, later, tick, inter, onEv, dyn, light, fire, npc, horse, animal, say, scene, unlock, shot, goal, bark, hold, vista, follow, camp, men, grid, installBot } from './cajamarca_kit.js';
import { REST } from './cajamarca_day.js';

const NIGHT = { ...PRESETS.cajamarca_night }, R = () => Math.random();
const A = () => W.A, door = (tag, i) => W.A[tag + '.door'][i], inside = (a, d) => ({ x: a.x - Math.sin(a.yaw) * d, z: a.z - Math.cos(a.yaw) * d });

const fadeIn = fresh => { if (!fresh) G.ui.fade(false, 1.2); };
/** the watch fires the spy saw: men round them, inside the doors and out */
function watchFires(L, spots) { const out = []; spots.forEach(([x, z], i) => { dyn(L, P.campfire({ lit: true, size: 1.1 }), x, z, i); fire({ x, y: F + 0.25, z }, { size: 1, light: 2.2, smoke: 0.3 }); const pts = []; for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, r = 2.1 + (k % 3) * 0.55; pts.push({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, yaw: a + PI }); } out.push(men(pts.slice(0, 4), 'sit', { seed: 30 + i }), men(pts.slice(4), 'idle', { seed: 60 + i })); }); return out; }

const stages = [
  // ================================================================ I. the empty town, and the slope
  {
    id: 'arrive',
    async enter(L, { fresh }) {
      installBot();
      const p = begin(L, fresh, { sky: { ...PRESETS.sierra_dusk, grade: 'cajamarca_night', sunAz: 266, sunEl: 7, sunI: 1.7, weather: 'hail', cloud: 0.78, fogFar: 1400, wind: 1.8 }, x: -214, z: 0, yaw: PI / 2, music: null, amb: 'puna_wind' });
      const Z = L.state.z = { camp: camp(L, { lit: false }) };
      Z.juan = npc(L, 'juan', 'juan', -226, 6, PI / 2); Z.juan.follow(p, { dist: 7, side: 3.4, speed: 5 });
      npc(L, 'hernando', 'hernando', -228, -6, PI / 2).follow(p, { dist: 9, side: -3.6, speed: 5 }); npc(L, 'page', 'page', -232, 3, PI / 2).follow(p, { dist: 13, side: 1.6, speed: 5 });
      // the column behind: it comes in after him and spreads along the walls
      const path = [[-420, 0], [-127, 0], [-84, 0]]; Z.col = men(grid(0, 0, 1, 1, 6, 12, 0), 'march', { seed: 3 }); const go = () => Z.col?.flow(path, 1.25, { width: 6, start: 160, gap: 1.6, onEnd: 'fill', fill: { x0: -104, z0: -18, x1: -78, z1: 18 }, fillYaw: PI / 2 }); go();
      try { Z.hor = G.crowd.add({ kind: 'horseman', positions: grid(0, 0, 1, 1, 2, 10, 0), ground: () => F, seed: 8 }); Z.hor.flow(path, 1.25, { width: 4, start: 132, gap: 3.2, onEnd: 'fill', fill: { x0: -104, z0: 22, x1: -84, z1: 52 }, fillYaw: PI / 2 }); } catch (e) { console.warn(e.message); }
      animal(L, 'llama', 'llama', 24, 31, 2); 
      if (fresh && !L.state.intro) { L.state.intro = true; await G.ui.interlude(INTERLUDES.cajamarca); }
      fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, a = A();
      if (!L.state.card) { L.state.card = true; await L.guard(G.ui.chapter(L.def.meta)); }
      G.audio.sfx('thunder', { vol: 0.5 }); goal(L, 'Enter the square', { x: -104, y: F, z: 0 });
      await L.reach(-118, 0, 10);
      // AWE: nobody in it. Under the gate, then how large it is, then he is standing in the middle of it and has to walk on alone.
      await play_arrival(L, { hide: [Z.col, Z.hor, Z.juan, L.actor('hernando'), L.actor('page'), L.actor('llama')], land: { x: -26, z: -1.4, yaw: PI / 2, y: F }, onEnd() { L.actor('hernando')?.place(-37, -6, PI / 2, F); Z.juan.place(-32, 2.6, PI / 2, F); L.actor('page')?.place(-40, 1, PI / 2, F); } });
      G.sky.tween({ weather: 'clear', cloud: 0.5 }, auto() ? 0.2 : 18);
      goal(L, 'Climb the little fort', { x: a.usnuTop.x, y: a.usnuTop.y, z: a.usnuTop.z }, [[a.usnuFoot.x - 4, a.usnuFoot.z], [a.usnuFoot.x + 2, a.usnuFoot.z]]);
      inter(L, { x: 1, y: F, z: 0 }, 'Look at the ground', () => { unlock(L, 'plaza'); bark(Z.juan, 'Swept. This morning.'); }, { r: 7 });
      inter(L, L.actor('llama'), 'Let it be', () => { unlock(L, 'llama'); G.audio.sfx('llama'); });
      await L.until(() => p.pos.y > a.usnuTop.y - 1.2 && Math.hypot(p.pos.x - a.usnuTop.x, p.pos.z - a.usnuTop.z) < 8);
      // DAUNTING: the fires begin on the far slope and do not stop. Long hold before anyone speaks.
      G.ui.setObjective(''); G.ui.marker(null); Z.juan.follow(null); Z.juan.place(a.usnuTop.x + 3.2, a.usnuTop.z + 2.6, PI / 2, a.usnuTop.y); 
      G.audio.music('cajamarca_eve', { fade: 6 }); const T = a.usnuTop;
      await scene(L, async () => {
        p.place(T.x + 1.2, T.z, PI / 2, T.y); shot(L, { from: [119, 15, -13], to: [121, 19, -14], look: [720, 66, -10], lookTo: [720, 46, -10], fov: 44, dur: auto() ? 1 : 22, ease: 'linear' });
        Z.camp.fires?.ignite?.({ from: { x: 560, z: 0 }, speed: auto() ? 900 : 34, spread: 0.6 }); G.sky.tween({ ...NIGHT, time: 19.6 }, auto() ? 0.2 : 16);
        await L.wait(19); light({ x: T.x + 4.2, y: T.y + 2.2, z: T.z - 0.9 }, { color: '#ffb478', intensity: 4, range: 9 }); Z.juan.place(T.x + 0.9, T.z + 1.35, PI / 2 - 0.1, T.y);
        shot(L, { from: [T.x + 5.2, T.y + 1.66, T.z + 0.2], to: [T.x + 4.8, T.y + 1.65, T.z + 0.3], look: [T.x + 1, T.y + 1.5, T.z + 0.72], fov: 27, dur: 14, ease: 'linear' }); await L.wait(3); await say(L, S.fires); await L.wait(3.5);
      });
      unlock(L, 'fires'); await L.wait(2);
    },
  },
  // ================================================================ II. the night watch
  {
    id: 'watch',
    async enter(L, { fresh }) {
      installBot(); const a = CW.W.A, T = a.usnuTop;
      const p = begin(L, fresh, { sky: { ...NIGHT }, x: T.x, z: T.z, yaw: -PI / 2, y: T.y, music: 'cajamarca_eve', amb: 'night_camp', keep: true });
      const Z = L.state.z = { camp: camp(L, { lit: true }), done: new Set() };
      // council brazier at the foot of the fort
      dyn(L, P.brazier({ lit: true }), 50, -11); fire({ x: 50, y: F + 0.95, z: -11 }, { size: 0.6, light: 2.4, smoke: 0.15 });
      npc(L, 'hernando', 'hernando', 51.6, -9.6, -2.3); npc(L, 'soto', 'soto', 48.4, -9.8, 2.3); npc(L, 'juan', 'juan', 50.2, -13, 0);
      npc(L, 'candia', 'candia', T.x + 3, T.z + 1.5, PI / 2, { y: T.y });
      // the posts
      const d5 = door('N', 5), hi = inside(d5, 5.5); Z.jin = npc(L, 'jinete', 'jinete', hi.x + 1.4, hi.z, d5.yaw + 1.2, { weapon: null, offhand: null }); Z.h0 = horse(L, 'h0', hi.x, hi.z - 0.4, d5.yaw + 0.25, 'bay');
      a['N.hide'].forEach((h, i) => { if ((i === 4 || i === 6)) horse(L, 'hn' + i, h.x - Math.sin(h.yaw) * 4.5, h.z - Math.cos(h.yaw) * 4.5, h.yaw + (i % 2 ? 0.5 : -0.4), ['black', 'chestnut', 'grey', 'dun', 'bay'][i % 5]); });
      const ds = door('S', 2); Z.page = npc(L, 'page', 'page', ds.x - Math.sin(ds.yaw) * 0.6, ds.z - Math.cos(ds.yaw) * 0.6, ds.yaw);
      const dn = door('N', 2); Z.bal = npc(L, 'ballestero', 'ballestero', dn.x + 2.6, dn.z + 1.6, dn.yaw + 0.5);
      Z.juanPost = { x: 108, z: 14 }; Z.val = npc(L, 'valverde', 'valverde', -131.3, -99.1, PI, { stance: 'sit', weapon: null, offhand: null });
      dyn(L, P.candle({ lit: true }), -132.4, -98.2, 0, F + 0.0); light({ x: -132.4, y: F + 0.5, z: -98.2 }, { color: '#ffb060', intensity: 2.2, range: 8, flicker: 0.3 }); light({ x: -128.9, y: F + 1.7, z: -97.0 }, { color: '#ff9a4c', intensity: 0.8, range: 5, flicker: 0.2 });
      Z.fires = watchFires(L, [[-96, -34], [-60, -84], [24, -52], [58, 42], [-20, 70], [-96, 40]]);
      Z.barkers = [[-94, -32.4, 0], [-58.2, -82.6, 1], [25.6, -50.4, 2], [-94.4, 41.4, 3]].map(([x, z, i]) => [npc(L, 'rod' + i, i % 2 ? 'piquero' : 'rodelero', x, z, R() * 6), S.barks.night[i]]);
      try { Z.hs = G.crowd.add({ kind: 'horseman', riders: 0, positions: a['S.hide'].map(h => ({ x: h.x - Math.sin(h.yaw) * 5, z: h.z - Math.cos(h.yaw) * 5, yaw: h.yaw + 0.3 })), ground: () => F, seed: 5 }); } catch (e) { console.warn(e.message); }
      fadeIn(false);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, a = A(), T = a.usnuTop, C = G.progress.choices || {};
      for (const [m, line] of Z.barkers) { let said = false; tick(L, () => { if (!said && Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) < 6.5) { said = true; bark(m, line, 4); return false; } }); }
      goal(L, 'Go down to the captains', L.actor('hernando'), [[a.usnuFoot.x + 2, a.usnuFoot.z], [a.usnuFoot.x - 3, a.usnuFoot.z]]);
      await L.reach(50, -11, 4.2);
      await scene(L, async () => { const h = L.actor('hernando'); p.face?.(h); shot(L, { from: [44.5, 1.7, -6.5], to: [45.5, 1.75, -7.5], look: [50.4, 1.45, -11.2], fov: 40, dur: 14 }); await say(L, S.council); await say(L, echo(S, 'puna_word', C)); });
      // walk the posts, in any order; nobody is obliged to talk
      const posts = { candia: L.actor('candia'), horse: Z.jin, young: Z.page, song: Z.bal }, need = Object.keys(posts), left = () => need.filter(k => !Z.done.has(k));
      const via = { candia: [[a.usnuFoot.x - 3, a.usnuFoot.z], [a.usnuFoot.x + 2, a.usnuFoot.z]], horse: [], young: [], song: [] };
      const next = () => { const l = left(); if (!l.length) return; let k = l[0], bd = 1e9; for (const q of l) { const d = Math.hypot(posts[q].pos.x - p.pos.x, posts[q].pos.z - p.pos.z); if (d < bd) { bd = d; k = q; } } goal(L, 'Walk the posts', posts[k], via[k], `${need.length - l.length} of ${need.length}`); };
      const post = (k, who, lines, label = 'Stand with him', after) => inter(L, who, label, async () => { who.face(p); await say(L, lines, { walk: true }); Z.done.add(k); G.progress.add?.({ fe: 4 }); after?.(); next(); }, { r: 2.6 });
      post('candia', posts.candia, S.post_candia, 'Stand with him', () => { unlock(L, 'arms_spain'); inter(L, posts.candia, 'Stay a while', async () => { await say(L, [...S.candia_beasts, ...echo(S, 'gallo_crab', C)], { walk: true }); unlock(L, 'candia'); }, { r: 2.6 }); });
      // the horse will not settle until somebody he knows puts a hand on him
      let calm = false; tick(L, dt => { if (calm) return false; if (Math.hypot(p.pos.x - Z.h0.pos.x, p.pos.z - Z.h0.pos.z) < 9 && R() < dt * 0.35) { G.audio.sfx('horse_snort', { pos: Z.h0.pos, vol: 0.7 }); Z.h0.anim?.play?.('rear'); } });
      hold(L, Z.h0, 'Steady the horse', 1.6, { r: 2.8 }).then(() => { calm = true; G.audio.sfx('horse_snort', { pos: Z.h0.pos, vol: 0.3, rate: 0.8 }); unlock(L, 'horse'); post('horse', Z.jin, S.post_horse, 'Speak'); }, () => { });
      post('young', Z.page, S.post_young);
      let sung = false; tick(L, () => { if (!sung && Math.hypot(p.pos.x - Z.bal.pos.x, p.pos.z - Z.bal.pos.z) < 12) { sung = true; bark(Z.bal, S.post_song[0][1], 6); return false; } });
      post('song', Z.bal, S.post_song.slice(sung ? 0 : 0));
      // optional: Juan at the gate, looking at the slope; Soto by the southern doors
      const juan = L.actor('juan'); juan.moveTo(Z.juanPost.x, Z.juanPost.z, { speed: 1.5, face: PI / 2 }); inter(L, juan, 'Stand with him', async () => { await say(L, S.post_juan, { walk: true }); }, { r: 2.6 });
      // the secretary by the northern fire, off everybody's way
      const xz = npc(L, 'xerez', 'xerez', 20.4, -50.4, 1.97, { name: 'Xerez', hold: 'book_open' }); inter(L, xz, 'Stand with him', async () => { await say(L, S.post_xerez, { walk: true }); }, { r: 2.6 });
      const soto = L.actor('soto'); soto.moveTo(60, 38, { speed: 1.5, face: 0 }); if (echo(S, 'banos_cup', C).length) inter(L, soto, 'Stand with him', async () => { await say(L, echo(S, 'banos_cup', C), { walk: true }); }, { r: 2.6 });
      L.actor('hernando').moveTo(-90, -30, { speed: 1.6 });
      next(); await L.until(() => !left().length);
      // CONFESSION. A storeroom corner, one candle, the friar on an upturned jar with his face turned away.
      const d4 = door('P', 4); goal(L, 'Find the friar', Z.val, [[d4.x + 5, d4.z], [d4.x - 5, d4.z], [-121, -97.6]]); G.cajVia.splice(3);
      await hold(L, { x: -130.1, y: F, z: -97.4 }, 'Kneel', 1.2, { r: 2.4 });
      await scene(L, async () => {
        p.place(-130.2, -97.3, 2.6, F); p.anim.setStance('kneel'); shot(L, { from: [-127.3, 1.25, -95.2], to: [-127.9, 1.2, -95.6], look: [-131, 0.95, -98.4], fov: 36, dur: 40 });
        await L.wait(1.5); await say(L, S.confess_open); const pick = await L.choice(S.choices.caja_confess); await say(L, reply(S, 'caja_confess', pick));
        shot(L, { from: [-127.9, 1.2, -99.9], to: [-128.2, 1.18, -99.7], look: [-131, 0.98, -98.1], fov: 34, dur: 20 }); Z.val.play?.('cross_self'); G.audio.sfx('pray', { vol: 0.6 });
        await say(L, S.absolution); G.audio.stinger('amen'); G.progress.add?.({ fe: 40 }); unlock(L, 'confession'); await L.wait(2);
        p.anim.setStance('relaxed'); Z.val.anim.setStance('relaxed'); Z.val.face(p); shot(L, { from: [-127.6, 1.6, -96], look: [-130.8, 1.45, -98.4], fov: 38, dur: 20 });
        await say(L, S.valverde_asks);
      });
      await L.fade(true, 1);
    },
  },
  // ================================================================ III. walking the ground: horse, foot and the guns
  {
    id: 'ground',
    async enter(L, { fresh }) {
      installBot(); const a = CW.W.A;
      const p = begin(L, fresh, { sky: { ...NIGHT, time: 3.4, moonEl: 52, cloud: 0.1 }, x: -125.5, z: -64.6, yaw: -2.2, y: F, music: 'cajamarca_eve', amb: 'night_camp' });
      const Z = L.state.z = { camp: camp(L, { lit: true }) };
      const fl = CW.flourPlan(); L.addDyn(fl, -129.5, F + 0.80, -66.8, 0.3); later(() => fl.parent?.remove(fl)); dyn(L, P.candle({ lit: true, n: 3 }), -130.5, -66.5, 0, F + 0.79); light({ x: -129.6, y: F + 1.5, z: -66.6 }, { color: '#ffb868', intensity: 2.2, range: 9, flicker: 0.25 });
      fire({ x: CW.BRZ.x, y: F + 0.95, z: CW.BRZ.z }, { size: 0.6, light: 2, smoke: 0.1 });
      Z.cap = [npc(L, 'hernando', 'hernando', -131, -65.2, 1.9), npc(L, 'soto', 'soto', -128.2, -68.6, -0.4), npc(L, 'candia', 'candia', -131.2, -68.2, 0.8), npc(L, 'juan', 'juan', -127.4, -65.4, -2.4)];
      men(grid(-135, -58, -119, -47, 6, 5, () => R() * 6, R, 1.6), 'sit', { seed: 12 }); Z.fires = watchFires(L, [[-60, -84], [58, 42], [-96, 40]]);
      fadeIn(false);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, a = A(), [her, soto, candia, juan] = Z.cap;
      goal(L, 'The plan', { x: -129.5, y: F, z: -66.8 });
      await L.useOnce({ x: -129.5, y: F, z: -66.8 }, 'Look at the plan', { r: 3 });
      await scene(L, async () => { shot(L, { from: [-129.1, 3.1, -64.9], to: [-129.3, 2.5, -65.5], look: [-129.5, 0.9, -66.8], fov: 40, dur: 9 }); await L.wait(5); });
      Z.cap.forEach((c, i) => c.follow(p, { dist: 3.4 + (i >> 1) * 2, side: (i % 2 ? 1 : -1) * (3.2 + i * 0.4), speed: 5 }));
      // 1. the horse: the long hall
      const d1 = door('N', 1), d2p = door('P', 2); goal(L, 'Walk the ground with them', { x: d1.x + 1.5, y: F, z: d1.z + 4 });
      await L.reach(d1.x + 1.5, d1.z + 4, 5); her.face(p);
      await L.choice({ id: 'caja_horse', prompt: 'Sixty horses. How do they come out?', options: [{ id: 'all', text: 'Every door at once', hint: 'A wall of horses.' }, { id: 'ends', text: 'The two ends first', hint: 'Close the square, then the middle.' }] });
      // 2. the middle of it: where he will stop, and where you will be
      goal(L, 'Walk to where he will stop', { x: 1, y: F, z: 0 });
      await L.reach(1, 0, 5); G.audio.stinger('vista'); vista({ look: { x: 119, y: 12, z: 17 }, fov: 58, pitch: -0.1, pace: 2 }); G.ui.setObjective(''); G.ui.marker(null); await L.wait(5);
      await L.choice({ id: 'caja_stand', prompt: 'And where do you wait?', options: [{ id: 'lodging', text: 'In my lodging, with twenty', hint: 'A hundred paces from here.' }, { id: 'hall', text: 'In the hall, with the horse', hint: 'Nearer the gate he comes in by.' }] });
      follow(); unlock(L, 'plaza');
      // 3. the guns
      goal(L, 'The little fort', { x: a.usnuFoot.x - 2, y: F, z: a.usnuFoot.z }); await L.reach(a.usnuFoot.x - 2, a.usnuFoot.z, 4.5);
      await scene(L, async () => { candia.follow(null); candia.place(a.usnuFoot.x - 4.4, a.usnuFoot.z + 1.8, 1.9, F); her.follow(null); her.place(a.usnuFoot.x - 4.2, a.usnuFoot.z - 2, 1.2, F); shot(L, { from: [a.usnuFoot.x - 9, 1.6, a.usnuFoot.z + 3], to: [a.usnuFoot.x - 8, 1.7, a.usnuFoot.z + 2], look: [a.usnuFoot.x + 6, 5, a.usnuFoot.z - 1], fov: 44, dur: 30 });
        const g = await L.choice(S.choices.caja_guns); await say(L, reply(S, 'caja_guns', g)); await say(L, S.posts_done); });
      await L.fade(true, 1);
    },
  },
  // ================================================================ IV. Mass before light
  {
    id: 'mass',
    async enter(L, { fresh }) {
      installBot();
      const p = begin(L, fresh, { sky: { ...NIGHT, time: 5.1, moonEl: 8, stars: 0.5, cloud: 0.25 }, x: -119, z: -80, yaw: 0.5, y: F, music: null, amb: 'church', inside: 'predawn' });
      const Z = L.state.z = { camp: camp(L, { lit: true }) };
      dyn(L, P.altar({ field: true, lit: true }), -127, -46.4, PI); light({ x: -127, y: F + 1.6, z: -47.8 }, { color: '#ffc070', intensity: 3, range: 14, flicker: 0.2 }); dyn(L, P.banner({ kind: 'maria', h: 4.4 }), -131.5, -45.6, PI);
      Z.val = npc(L, 'valverde', 'valverde', -127, -48.6, 0);
      Z.rows = men(grid(-134, -90, -120.5, -57, 7, 13, 0, R, 0.35).filter(q => Math.hypot(q.x - CW.BRZ.x, q.z - CW.BRZ.z) > 3.4 && Math.hypot(q.x + 129.5, q.z + 66.8) > 2.2 && !(Math.abs(q.x + 127) < 1.5 && q.z > -66)), 'kneel', { seed: 21, drill: 0.3 });
      Z.cap = [npc(L, 'hernando', 'hernando', -124.6, -54.4, 0, { stance: 'kneel' }), npc(L, 'juan', 'juan', -129.4, -54.4, 0, { stance: 'kneel' }), npc(L, 'soto', 'soto', -131.6, -54.8, 0, { stance: 'kneel' }), npc(L, 'candia', 'candia', -122.6, -55, 0, { stance: 'kneel' })];
      fadeIn(false);
    },
    async run(L) {
      const p = G.player, Z = L.state.z;
      G.audio.sfx('pray', { vol: 0.4 }); goal(L, 'Take your place', { x: -127, y: F, z: -53.6 });
      await hold(L, { x: -127, y: F, z: -53.6 }, 'Kneel', 1, { r: 2.2 });
      G.ui.setObjective(''); G.ui.marker(null); p.freeze?.(true); p.place(-127, -53.6, 0, F); p.anim.setStance('kneel'); vista({ look: { x: -127, y: 3, z: -46 }, fov: 46, pitch: -0.06 });
      Z.val.play?.('raise_cross'); await L.wait(3); await say(L, S.mass, { walk: true });
      // the light comes in by the doors while they are still on their knees
      { let k = 0; const D = auto() ? 0.2 : 14; tick(L, dt => { k = Math.min(1, k + dt / D); CW.interior('dawn', 0.35 + 0.65 * k); if (k >= 1) return false; }); await L.guard(G.sky.tween({ ...PRESETS.sierra, time: 6.25, sunAz: 96, sunEl: 7, shafts: 1, dust: 0.5, stars: 0 }, D)); } G.audio.stinger('amen'); G.progress.add?.({ fe: 30 });
      await L.wait(2); p.anim.setStance('relaxed'); p.freeze?.(false); follow(); Z.rows?.setAnim('idle', { spread: 2.5 }); Z.cap.forEach(c => c.anim.setStance('relaxed'));
      // he walks the length of the hall in front of them, not loud
      goal(L, 'Walk down the hall', { x: -118.5, y: F, z: -86 }); Z.rows?.face?.({ x: -112, z: -62 });
      await L.reach(-118.5, -86, 4);
      p.face?.({ x: -130, z: -60 }); vista({ look: { x: -132, y: 1.4, z: -52 }, fov: 50 });
      const pick = await L.choice(S.choices.caja_speech); await say(L, reply(S, 'caja_speech', pick), { walk: false }); follow();
      await L.wait(2); await L.fade(true, 1.2);
    },
  },
  ...REST,
];
export default {
  sky: NIGHT, terrain: CW.terrain,
  async build(L) { await CW.build(L); },
  stages,
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + ' How the horse was to come out, and whether Pizarro waited in his lodging or with the horse, are the player’s to settle: the witnesses disagree about the second. The steadying of a horse and the walk across the square by moonlight are invented. Architecture is exaggerated for drama.' },
};
