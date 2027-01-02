// III. THE ROOF OF THE WORLD. Coast to the last pass, October - 15 November 1532. Verb: climb. No fighting: every fort is empty and every storehouse is full.
// Stages: fork | envoy | tambo | stair | fort | puna | chase | pass. Each starts directly. World: sierra_world.js. Ambient life and small helpers: sierra_life.js.
import * as THREE from 'three';
import { G, emit, clamp, lerp } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer, createMount } from '../game/player.js';
import { SCRIPT, INTERLUDES, reply, echo } from '../data/script/index.js';
import * as PROPS from '../world/props.js';
import * as W from './sierra_world.js';
import * as LIFE from './sierra_life.js';
import * as RELAY from './sierra_relay.js';
import * as OPT from './sierra_opt.js';
import { disposeTree } from '../core/level.js';
import { play_mountain, play_thread, play_fires, play_down } from '../cinema/sierra.js';

const S = SCRIPT.sierra, P = W.P, PI = Math.PI; let WD = null;
const own = lines => lines.map(l => l[0] === 'ciquinchara' ? [l[0], '‹ ' + l[1] + ' ›', l[2]] : l);      // his own tongue: the player reads it, Pizarro does not
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pp = () => G.player.pos;
const sky = (preset, o = {}) => G.sky.set({ reset: true, ...PRESETS[preset], ...o });
const walk = (L, lines) => L.guard(G.ui.dialogue(lines, { walk: true }));
const bark = (who, list, i) => { const a = typeof who === 'string' ? G.L.actor(who) : who; if (a && !a.dead) G.ui.bark(a, list[i % list.length], 4.5); };
async function scene(L, lines, a, b, o = {}) {
  L.cutscene(true); try { if (a && b) L.cam.twoShot(a, b, { side: o.side ?? 1, dist: o.dist ?? 3.6 }); else if (a) L.cam.closeup(a, { dist: o.dist ?? 3, side: .7, dur: 8, push: .25, fov: 38 }); } catch (e) { }
  try { await L.say(...lines); } finally { if (G.L === L) { L.cutscene(false); G.ui.letterbox(false); } }
}
/** the men who walk with him. ids are cast ids; they trail the player in a loose file */
function crew(L, ids, at, yaw = 0, o = {}) {
  return ids.map((id, i) => { const back = 2.6 + (i >> 1) * 1.9, side = (i % 2 ? 1 : -1) * 1.1, x = at.x - Math.sin(yaw) * back + Math.cos(yaw) * side, z = at.z - Math.cos(yaw) * back - Math.sin(yaw) * side; const a = L.ensure(id, { cast: id, x, z, yaw, faction: 'spain' }); if (o.follow !== false) a.follow(G.player, { dist: back + 1, side, speed: 5 }); return a; });
}
const stay = a => { a.follow(null); a.stop?.(); };
function hero(L, at, yaw, o = {}) { const p = createPlayer({ cast: 'pizarro', x: at.x, z: at.z, yaw }); p.altitude = { on: !!o.alt, level: o.alt || 0 }; p.coldness = o.cold || 0; p.canClimb = true; return p; }
const alongRoad = (road, s, side = 0) => { const q = road.at(clamp(s, 0, road.length), {}); return { x: q.x + q.nx * side, z: q.z + q.nz * side, y: q.y, yaw: q.yaw }; };
/** a Cross goes up where the player stands; it stays for the rest of the level */
function summit(L, key, name, line, done) {
  const p = P[key]; if (WD.raised[key]) return; L.interact({ x: p.x, y: p.y, z: p.z }, 'Raise the Cross', async () => {
    WD.raised[key] = true; const pl = G.player, origin = { x: pl.pos.x, z: pl.pos.z }, yaw = { sum1: .12, sum2: 1.9, sum3: Math.atan2(P.valley.x - p.x, P.valley.z - p.z) }[key]; pl.vel.set(0, 0, 0); pl.face(yaw); pl.yaw = yaw; try { pl.play('raise_cross'); } catch (e) { } G.audio.sfx('church_bell', { vol: .7 }); await L.wait(1.2);
    WD.cross(L, origin, yaw); G.fx?.burst?.('holy', { x: p.x, y: p.y + 2, z: p.z }, { n: 18 }); emit('vista', { id: 'sierra_' + key, name, x: p.x, z: p.z, r: 190 }); G.progress.add?.({ fe: 20, fama: 15 });
    const m = pl.setCameraMode?.('vista', { yaw: yaw - .22, orbit: .8, pitch: .1, dist: 9, fov: 62, hold: 9, height: 2.2, pace: null }); m?.catch?.(() => { }); G.audio.music?.('sierra_explore', { fade: 3 });
    await L.wait(2.5); await walk(L, line); await L.wait(3); done?.();
  }, { r: 3.2, once: true });
}
function eatAt(L, pos, who) { L.interact(pos, 'Eat', async () => { const pl = G.player; try { pl.play('eat'); } catch (e) { } G.audio.sfx('fire'); await L.wait(1.6); pl.hp = pl.maxHp || Math.max(pl.hp, 150); pl.coldness = 0; L.state.ate = true; if (who) bark(who, S.barks.cold, 2); }, { r: 2.4, once: false }); }
const codexAt = (L, pos, id, label = 'Look', r = 3) => L.interact(pos, label, () => L.unlock(id), { r, once: true });
/** say a bark once when the player first comes near */
function near(L, pos, r, fn) { let done = false; L.tick(() => { if (!done && G.player && d2(pp(), pos) < r && G.mode === 'play') { done = true; fn(); return false; } }); }

/** stages follow each other through black: what the last one left standing is cleared, as the runner does on a fresh start */
function soft(L) { L.ticks.clear(); L.interacts.length = 0; for (const a of [...G.actors]) a.remove(); G.player = null; disposeTree(L.dyn); L.dyn.clear(); G.crowd?.clear(); G.combat.reset(); G.party.reset(); G.fx?.reset?.(); L.cam.release(); G.ui.reset(); G.ui.fade(true, 0); }
const wrap = st => ({ id: st.id, enter(L, { fresh }) { if (!fresh) soft(L); L.state.opened ||= !fresh; st.enter(L, { fresh: true }); L.tick(WD.cull()); L.actor('hernando')?.human?.wear?.('cloak', false); if (!fresh) { G.player?.resetCamera?.(); G.mode = 'play'; G.ui.fade(false, 1); } }, async run(L) { await st.run(L); if (!G.ui.faded) await L.fade(true, .7); } });
// =====================================================================================================================
const stages = [
  // ------------------------------------------------------------------ 0. THE FORK: coast road, painted adobe, the two roads
  {
    id: 'fork',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_day', { time: 16.6, cloud: .3, wind: .7, sunAz: 262, dust: .12, dustH: 14, dustY: 0 }); G.audio.ambience('sea'); G.audio.music('sierra_explore', { fade: 4 });
      hero(L, P.start, -PI / 2); const f = P.fork;
      L.ensure('soto', { cast: 'soto', x: f.x + 3, z: f.z + 1.6, yaw: -2.2 }); L.ensure('hernando', { cast: 'hernando', x: f.x + 1.5, z: f.z - 2.2, yaw: 2.6 }); L.ensure('rodelero', { cast: 'rodelero', x: f.x + 5.5, z: f.z - .6, yaw: -1.7 });
      L.ensure('juan', { cast: 'juan', x: f.x + 9, z: f.z + 1.2, yaw: -1.6 }); L.ensure('martinillo', { cast: 'martinillo', x: f.x + 7.5, z: f.z - 2.4, yaw: -1.5 });
      LIFE.column(L, { x: f.x + 14, z: f.z }, PI / 2, 12); LIFE.coast(L, WD);
    },
    async run(L) {
      if (!L.state.opened && !G.test?.skipIntro) { L.state.opened = true; G.mode = 'cutscene'; await L.guard(G.ui.interlude(INTERLUDES.sierra)); await L.guard(G.ui.chapter(L.def.meta)); await play_mountain(L, { WD, land: { x: P.start.x, z: P.start.z, yaw: -PI / 2 } }); G.mode = 'play'; }
      RELAY.coast(L, WD);
      L.objective('Join the column at the fork', P.fork); codexAt(L, alongRoad(WD.roads.coast, 150, 6.5), 'road');
      near(L, P.palace, 30, () => bark('player', ["Clay, painted like a galley. And nobody in it."], 0));
      await L.reach(P.fork.x + 4, P.fork.z, 7);
      const soto = L.actor('soto'), her = L.actor('hernando'); L.objective(''); G.player.setCameraMode?.('vista', { yaw: PI + .5, pitch: -.1, dist: 7, fov: 58, hold: 4 })?.catch?.(() => { });
      await scene(L, S.fork, soto, her); const pick = await L.choice(S.choices.sierra_fork); await scene(L, reply(S, 'sierra_fork', pick), G.player, null);
      for (const id of ['soto', 'hernando', 'juan', 'martinillo', 'rodelero']) L.actor(id)?.follow(G.player, { dist: 3 + Math.random() * 3, side: id < 'k' ? 1.2 : -1.2, speed: 5 });
      RELAY.valley(L, WD);
      const end = alongRoad(WD.roads.valley, WD.roads.valley.length - 4); L.objective('Take the mountain road', end);
      near(L, alongRoad(WD.roads.valley, 84), 8, () => bark('juan', S.barks.natives, 0)); near(L, alongRoad(WD.roads.valley, 112), 8, () => bark('hernando', S.barks.road, 2));
      near(L, alongRoad(WD.roads.chincha, 30), 14, () => bark('hernando', ["That is the other road, brother."], 0));
      await L.reach(end.x, end.z, 6);
    },
  },
  // ------------------------------------------------------------------ 1. THE ENVOY: camp at Serran. Show him the barber, the farrier, Morillo.
  {
    id: 'envoy',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra', { time: 7.4, cloud: .35, dust: .12, dustH: 16, dustY: 10 }); G.audio.ambience('night_camp'); G.audio.music('sierra_explore', { fade: 4 });
      const c = P.camp; hero(L, { x: c.x - 6, z: c.z + 4 }, 2.4); LIFE.camp(L, WD, c, { envoy: true });
      L.ensure('hernando', { cast: 'hernando', x: c.x - 9, z: c.z + 1, yaw: 1.2 }); L.ensure('soto', { cast: 'soto', x: c.x - 8.4, z: c.z + 6.6, yaw: 1.9 }); L.ensure('martinillo', { cast: 'martinillo', x: c.x - 10.5, z: c.z + 4.2, yaw: 1.5 });
      const r = alongRoad(WD.roads.paved, 44); L.ensure('ciquinchara', { cast: 'ciquinchara', x: r.x, z: r.z, yaw: yawTo(r, c), faction: 'neutral' });
      for (const i of [0, 1]) L.ensure('porter' + i, { cast: 'inca_litter_bearer', x: r.x - 1.5 - i * 1.4, z: r.z - 2 - i, yaw: yawTo(r, c), faction: 'neutral' });
    },
    async run(L) {
      const c = P.camp, ciq = L.actor('ciquinchara'), mar = L.actor('martinillo'), T = { x: c.x - 13, z: c.z + 3 };
      L.objective('A man is walking into the camp. Alone.', ciq); for (const i of [0, 1]) L.actor('porter' + i)?.moveTo(T.x - 2 - i * 1.5, T.z - 2 + i * 2, { speed: 1.5 }); await L.guard(ciq.moveTo(T.x, T.z, { speed: 1.6, stop: .6 })); ciq.face(G.player.pos);
      if (!G.test?.auto) await L.guard(G.ui.champion({ actor: ciq, name: 'Ciquinchara', title: "Atahualpa's envoy" }) || Promise.resolve()); L.unlock('ciquinchara');
      await scene(L, own(S.envoy_arrives), ciq, mar, { dist: 4.2 });
      // He has his own interests. Lead him elsewhere and he follows your
      // example. Hang back and the visit still happens, in earshot or out.
      mar.follow(ciq, { dist: 2.4, side: 1.2, speed: 3.6 });
      L.objective('Walk with Ciquinchara', ciq);
      const st = WD.stations, sights = ['tumbler', 'farrier', 'barber'];
      while (sights.length) {
        const nearby = () => sights.find(k => d2(pp(), st[k]) < 6);
        let hit = nearby() || sights[0];
        const visit = k => ciq.moveTo(st[k].x, st[k].z, { speed: 2.4, stop: 3, timeout: 11 });
        // One change of direction per leg. A player circling the tents
        // cannot trap him in an endless shuttle.
        const first = hit;
        const redirect = L.tick(() => {
          const choice = nearby();
          if (!choice || choice === hit || first !== hit) return;
          hit = choice; ciq.stop(); return false;
        });
        const reached = await L.guard(visit(hit));
        redirect();
        if (!reached || first !== hit) await L.guard(visit(hit));
        sights.splice(sights.indexOf(hit), 1);
        ciq.face(st[hit]); await L.wait(.6);
        if (hit === 'tumbler') LIFE.tumble(L);
        if (d2(pp(), ciq.pos) < 13) {
          await walk(L, own(S['envoy_' + hit]));
          if (hit === 'tumbler') { await L.wait(.5); LIFE.tumble(L); }
        } else await L.wait(2.6);
        await L.wait(.8);
      }
      // the beard
      const bd = L.actor('bearded');
      await L.guard(ciq.moveTo(bd.pos.x + .7, bd.pos.z + .3, { speed: 1.8, stop: .5, timeout: 13 }));
      L.objective('');
      const distant = d2(pp(), ciq.pos) > 7;
      if (distant) {
        L.cutscene(true);
        L.cam?.twoShot(ciq, bd, { side: 1, dist: 3.7 });
      }
      ciq.face(bd.pos); bd.face(ciq.pos); try { ciq.play('point'); } catch (e) { } await L.wait(1.1);
      try { bd.play('light1'); await L.wait(.35); ciq.play('knockdown'); G.audio.sfx('hit_flesh', { pos: ciq.pos }); } catch (e) { } await L.wait(1.6); try { ciq.play('getup'); } catch (e) { } await L.wait(1);
      await scene(L, own(S.envoy_beard), ciq, distant ? bd : G.player, { dist: 4 });
      await scene(L, own(S.envoy_count), ciq, mar, { dist: 3.6 }); const pick = await L.choice(S.choices.sierra_count); await scene(L, own(reply(S, 'sierra_count', pick)), G.player, distant ? null : ciq);
      try { ciq.play('drink', { speed: .5 }); } catch (e) { } await scene(L, own(S.envoy_gift), ciq, null, { dist: 2.6 });
      // leaving: the man who mends
      const md = L.actor('mender'); mar.follow(null); mar.moveTo(c.x - 12, c.z + 8, { speed: 1.6 }); L.objective('See him out of the camp', ciq); await L.guard(ciq.moveTo(md.pos.x + 2.1, md.pos.z + 1.2, { speed: 1.5, stop: .5 })); ciq.face(md.pos);
      await L.wait(2.5);
      if (d2(pp(), ciq.pos) < 12) await walk(L, own(S.envoy_mending));
      else await scene(L, own(S.envoy_mending), ciq, md, { dist: 4.2 });
      await L.wait(1.5);
      RELAY.departCamp(L, WD);
      for (const id of ['hernando', 'soto', 'martinillo']) L.actor(id)?.follow(G.player, { dist: 4, side: id === 'soto' ? 1.3 : -1.3, speed: 5 });
      const paved = WD.roads.paved;
      near(L, alongRoad(paved, 42), 8, () => walk(L, S.road_rome).catch(() => {}));
      L.objective('Break camp. Up the road', alongRoad(paved, 92));
      // The track forks by the huts. Either side of them is a way through.
      await L.until(() => (paved.nearest(pp().x, pp().z, 16)?.s ?? 0) >= 89);
    },
  },
  // ------------------------------------------------------------------ 2. THE TAMBO: chasqui, weavers, storehouses, the cord, hot food, the first Cross
  {
    id: 'tambo',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_day', { time: 13.2, cloud: .32, dust: .08, dustH: 30, dustY: 40 }); G.audio.ambience('puna_wind'); G.audio.music('sierra_explore', { fade: 4 });
      const a = alongRoad(WD.roads.paved, 90); hero(L, a, a.yaw, { alt: .2 }); crew(L, ['martinillo', 'juan', 'soto', 'valverde'], a, a.yaw); LIFE.tambo(L, WD);
    },
    async run(L) {
      const rd = WD.roads.paved, keeper = L.actor('keeper'), mar = L.actor('martinillo'), juan = L.actor('juan');
      const foot = alongRoad(WD.roads.stair, 5);
      L.objective('Above the huts', foot);
      summit(L, 'sum1', 'Above the storehouses', S.summit_1);
      RELAY.highRoad(L, WD);
      near(L, alongRoad(rd, 118), 7, () => bark('soto', S.barks.climb, 3)); codexAt(L, WD.spots.potato, 'potato'); codexAt(L, WD.spots.llamas, 'llama', 'Look', 5);
      // optional, on the path: the house of the women
      const mam = L.actor('mamacona'); L.interact(mam, 'Look in', async () => { juan.follow(null); await scene(L, S.mamacona_riddle, mam, G.player, { dist: 4.4 }); juan.follow(G.player, { dist: 3.5, side: 1.2, speed: 5 }); }, { r: 3.4, once: true });
      // A woman on the road heads home across the yard, to the keeper's fire.
      const cook = L.actor('store2'), fire = WD.spots.tamboFire;
      near(L, alongRoad(rd, 147), 13, () => {
        cook.face(fire); cook.play('beckon');
        cook.moveTo(fire.x - 2, fire.z + 1.4, { speed: 1.45, stop: .6, timeout: 14 });
      });
      // The keeper works beside the fire. The pass stays open if you go by.
      eatAt(L, WD.spots.tamboFire, 'soto');
      L.interact(keeper, 'Listen', async () => {
        L.unlock('tambo'); mar.follow(null);
        await L.guard(mar.moveTo(keeper.pos.x + 1.4, keeper.pos.z + 1.2, { speed: 2.4, stop: .4, timeout: 5 }));
        mar.face(keeper.pos);
        await scene(L, S.khipu_store, keeper, G.player, { dist: 4 });
        L.unlock('khipu_keeper');
        mar.follow(G.player, { dist: 3, side: -1.2, speed: 5 });
        L.interact(keeper, 'Sit', async () => {
          try { G.player.anim.setStance('sit'); } catch (e) {}
          await scene(L, S.khipu_hold, keeper, G.player, { dist: 2.8 });
          const pick = await L.choice(S.choices.sierra_paper);
          await scene(L, reply(S, 'sierra_paper', pick), keeper, G.player, { dist: 2.8 });
          try { G.player.anim.setStance('relaxed'); } catch (e) {}
          L.unlock('khipu_page');
        }, { r: 2.6 });
      }, { r: 4.2 });
      await L.until(() => G.mode === 'play' && d2(pp(), foot) < 4.5);
    },
  },
  // ------------------------------------------------------------------ 3. THE STAIR: lead the horse. Steps, then a ledge over nothing.
  {
    id: 'stair',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_day', { time: 15.2, cloud: .4, wind: 1.3, sunAz: 214, sunEl: 27, dust: .1, dustH: 40, dustY: 50 }); G.audio.ambience('puna_wind'); G.audio.music('sierra_explore', { fade: 4 });
      const a = alongRoad(WD.roads.stair, 2); hero(L, a, a.yaw, { alt: .5 }); const b = alongRoad(WD.roads.paved, WD.roads.paved.length - 5);
      const m = createMount({ x: b.x, z: b.z, yaw: b.yaw, coat: 'bay', id: 'zaino', rideable: false }); m.follow(G.player, { dist: 2.6, speed: 3.4 });
      const v = L.ensure('valverde', { cast: 'valverde', x: b.x - 2, z: b.z + 3, yaw: b.yaw }); v.follow(G.player, { dist: 2.2, side: 1.3, speed: 4 }); const s = L.ensure('soto', { cast: 'soto', x: b.x + 1, z: b.z + 6, yaw: b.yaw }); s.follow(m, { dist: 4, speed: 4 });
      LIFE.heights(L, WD);
    },
    async run(L) {
      const st = WD.roads.stair, lg = WD.roads.ledge, m = L.actor('zaino'), end = alongRoad(lg, lg.length - 3), pl = G.player; pl.canMount = false;
      const lead = () => L.objective('Lead the horse up the stair', end, 'Walk. He will not be hurried');
      lead();
      // the horse is on a rein: it keeps to the road, a few steps behind, at its own pace
      const SL = st.length, sOf = q => { const a = lg.nearest(q.x, q.z, 14), b = st.nearest(q.x, q.z, 14); return a && (!b || a.d < b.d) ? SL + a.s : b ? b.s : -5; }, ptAt = S_ => S_ < SL ? alongRoad(st, Math.max(0, S_), -.3) : alongRoad(lg, S_ - SL, -.2);
      let held = false, hs = -4, busy = false; m.follow(null);
      const balk = async why => {
        if (held) return;
        held = true; m.stop(); m.halt(); m.rear();
        L.objective('Steady the horse', m);
        G.ui.bark(pl, why, 4);
        // Keep both of them in frame, looking up the path with the player.
        pl.setCameraMode?.('vista', { yaw: yawTo(m.pos, pp()), pitch: .26, dist: d2(pp(), m.pos) + 4, fov: 68, ease: 1.2, hold: 2, pace: 1.6 })?.catch?.(() => {});
        let soothed = false, elapsed = 0;
        const steady = L.interact(m, 'Steady', () => { soothed = true; }, { r: 3.2 });
        const timer = L.tick(dt => { elapsed += dt; });
        // A reassuring hand gets him moving sooner. Otherwise he recovers his nerve.
        await L.until(() => soothed || elapsed > 9);
        timer(); steady.remove();
        if (soothed) { try { pl.play('beckon'); } catch (e) {} }
        G.audio.sfx('horse_snort', { pos: m.pos }); await L.wait(1); held = false; lead();
      };
      const rein = L.tick(() => {
        const gap = sOf(pp()) - hs;
        // Take up the slack gradually. The horse always catches up when the player waits.
        pl.speedCap = gap > 5 ? Math.max(1.6, 4.3 - (gap - 5) * .9) : null;
        if (held || busy || gap <= 4.5 || hs >= SL + lg.length - 6) return;
        busy = true;
        const ns = Math.min(hs + 4, SL + lg.length - 6), q = ptAt(ns);
        m.moveTo(q.x, q.z, { speed: 3.4, stop: 1, timeout: 4 }).then(ok => { busy = false; if (ok) hs = ns; });
      });
      near(L, alongRoad(st, 22), 6, () => walk(L, S.valverde_climb).catch(() => { })); near(L, alongRoad(st, 44), 5, () => bark('soto', S.barks.climb, 0));
      near(L, alongRoad(lg, 8), 5, () => { pl.setCameraMode?.('vista', { yaw: lg.at(40, {}).yaw - .5, pitch: .05, dist: 6.5, fov: 64, hold: 7, pace: 2.6 })?.catch?.(() => { }); G.audio.stinger?.('discovery'); L.unlock('condor'); });
      near(L, alongRoad(lg, 34), 4, () => balk(S.barks.climb[2]).catch(() => {}));
      near(L, alongRoad(lg, 62), 5, () => bark('soto', S.barks.pizarro, 1));
      near(L, alongRoad(lg, 84), 4, () => {
        if (d2(pp(), m.pos) > 5) balk("Easy. Look at me, not at it.").catch(() => {});
        else G.audio.sfx('horse_snort', { pos: m.pos });
      });
      await L.until(() => d2(pp(), end) < 5 && d2(m.pos, end) < 18 && !held);
      rein(); pl.speedCap = null;
    },
  },
  // ------------------------------------------------------------------ 4. THE FORT: a stair for an army, and nobody on it. Nobody speaks.
  {
    id: 'fort',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_dusk', { time: 17.5, cloud: .45, wind: 2, sunAz: 250, dust: .22, dustH: 60, dustY: 80, shafts: .6, snow: .35 }); G.audio.ambience('puna_wind'); G.audio.music(null, { fade: 3 });
      const a = alongRoad(WD.roads.ledge, WD.roads.ledge.length - 4); hero(L, a, PI, { alt: .7, cold: .3 }); crew(L, ['soto', 'juan', 'martinillo'], a, PI).forEach(q => q.follow(G.player, { dist: 6 + Math.random() * 3, side: Math.random() * 2 - 1, speed: 4.4 }));
      const A = WD.fort; A.reset(); L.tick(dt => A.update(dt)); LIFE.fort(L, WD);
    },
    async run(L) {
      const A = WD.fort, court = A.at('court'), pl = G.player, foot = A.at('start'); if (!L.state.thread) { L.state.thread = true; await play_thread(L, { WD, land: { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y, yaw: PI } }); } L.objective('The fort', { x: court.x, y: court.y, z: court.z });
      // The landings frame the ascent. A climber who skirts one still earns the court.
      const views = [foot, A.at('land', 0), A.at('land', 1)];
      let next = 0;
      await L.until(() => {
        if (d2(pp(), court) < 7 && Math.abs(pp().y - court.y) < 3) return true;
        for (let i = next; i < views.length; i++) {
          if (d2(pp(), views[i]) > (i ? 6 : 9)) continue;
          next = i + 1;
          if (!i) {
            pl.setCameraMode?.('vista', { yaw: PI, pitch: -.32, dist: 8, fov: 66, hold: 9, pace: 2.4 })?.catch?.(() => { });
            G.audio.stinger?.('vista'); A.gust(.9, 8);
          } else {
            A.gust(1, 6);
            if (i === 2) pl.setCameraMode?.('vista', { yaw: PI / 2 + .4, pitch: .2, dist: 7, fov: 68, hold: 6, pace: 2.6 })?.catch?.(() => { });
          }
          break;
        }
        return false;
      });
      L.objective(''); await L.wait(5);                                                      // swept floor, warm ash, five seconds of nothing
      const soto = L.actor('soto'); soto.follow(null); await L.guard(soto.moveTo(court.x + 2, court.z + 2.5, { speed: 2.6, stop: .6, timeout: 25 })); await scene(L, S.fort_empty, soto, pl, { dist: 5 });
      const bp = WD.spots.shirt; L.interact(bp, 'Look', async () => { const j = L.actor('juan'), mt = L.actor('martinillo'); j.follow(null); mt.follow(null); j.moveTo(bp.x - 1.5, bp.z + 2, { speed: 3 }); await L.guard(mt.moveTo(bp.x + 1.2, bp.z + 2.4, { speed: 3, timeout: 20 })); await scene(L, S.shirt_banner, j, pl, { dist: 4.6 }); }, { r: 3.5, once: true });
      const bowl = A.W(-4.5, -60, 29), camp = A.W(-4.5, -57.4, 29);
      soto.moveTo(bowl.x + 1.8, bowl.z + 1.8, { speed: 1.5, stop: .5, face: -3 * PI / 4, timeout: 8 });
      L.objective('Camp in the court', camp, 'Or look at what flies over the gate-post');
      await L.useOnce(camp, 'Camp', { r: 3.4 });
      await L.fade(true, 1.2); await L.wait(.6);
    },
  },
  // ------------------------------------------------------------------ 5. THE PUNA: dawn on the snow, cold camp, causeway, the keeper of dust, news of Huascar
  {
    id: 'puna',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra', { time: 6.5, cloud: .4, sunAz: 162, sunEl: 15, wind: 1.2, dust: .15, dustH: 14, dustY: 196 }); G.audio.ambience('puna_wind'); G.audio.music('sierra_explore', { fade: 6 });
      const c = P.puna; hero(L, { x: c.x - 2, z: c.z - 3 }, -2.3, { alt: 1, cold: .7 }); LIFE.coldCamp(L, WD, c); for (const [id, x, z] of [['martinillo', -6.5, -1.5], ['valverde', -7.6, .4], ['hernando', .6, -7.4]]) L.ensure(id, { cast: id, x: c.x + x, z: c.z + z, yaw: -2.1 });
      createMount({ x: c.x - 9, z: c.z - 8, yaw: 1, coat: 'bay', id: 'zaino' }); LIFE.puna(L, WD);
    },
    async run(L) {
      const cw = WD.roads.causeway, pl = G.player, mar = L.actor('martinillo'), val = L.actor('valverde'), her = L.actor('hernando'), pr = L.actor('keeper_dust');
      await L.fade(false, 2); pl.setCameraMode?.('vista', { yaw: -2.2, pitch: -.04, dist: 7.5, fov: 64, hold: 8 })?.catch?.(() => { }); G.audio.stinger?.('vista');
      eatAt(L, WD.spots.punaFire, 'hernando'); L.interact(L.actor('jinete'), 'Sit', async () => { try { pl.anim.setStance('sit'); } catch (e) { } await walk(L, S.camp_talk); try { pl.anim.setStance('relaxed'); } catch (e) { } }, { r: 2.6, once: true });
      for (const a of [mar, val, her]) a.follow(pl, { dist: 4 + Math.random() * 2, side: a === val ? 1.4 : -1.4, speed: 9 });
      const hd = L.actor('herder'); L.objective('Cross the puna', hd); summit(L, 'sum2', 'The snowline', S.summit_2);
      near(L, P.herd, 46, () => { L.unlock('vicuna'); }); near(L, alongRoad(cw, 30), 8, () => bark('hernando', S.barks.cold, 0));
      // the herder with the news comes down the causeway
      await L.until(() => d2(pp(), hd.pos) < 9); mar.follow(null); mar.moveTo(hd.pos.x + 1, hd.pos.z + 1, { speed: 4 }); await L.wait(1.5);
      await scene(L, S.huascar_news, mar, her, { dist: 4 }); mar.follow(pl, { dist: 4, side: -1.4, speed: 9 });
      // the overhang
      L.objective('Smoke under the overhang', pr, 'Someone is living up there'); await L.until(() => d2(pp(), pr.pos) < 6); L.objective(''); if (pl.horse) pl.dismount?.();
      for (const a of [mar, val]) { a.follow(null); a.moveTo(pr.pos.x + (a === val ? 2.2 : 1.2), pr.pos.z + (a === val ? 2.6 : -2.4), { speed: 4, timeout: 20 }); }
      await scene(L, S.huaca_keeper, pr, pl, { dist: 3.6 }); L.unlock('oracle'); await scene(L, S.huaca_story, pr, null, { dist: 2.6 });
      const pick = await L.choice(S.choices.sierra_huaca); await scene(L, reply(S, 'sierra_huaca', pick), pr, val, { dist: 4 }); L.unlock('mocha');
      for (const a of [mar, val]) a.follow(pl, { dist: 4, side: a === val ? 1.4 : -1.4, speed: 9 });
      const end = alongRoad(cw, cw.length - 4); L.objective('Ride on to the pass road', end, 'A Cross would stand well on the crag above'); await L.reach(end.x, end.z, 7);
    },
  },
  // ------------------------------------------------------------------ 6. THE CHASE: a man on foot, a horse on stairs
  {
    id: 'chase',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_day', { time: 14.2, cloud: .5, wind: 1.6, dust: .08, dustH: 20, dustY: 196 }); G.audio.ambience('puna_wind'); G.audio.music('ride_night', { fade: 3 });
      const rd = WD.roads.pass, a = alongRoad(rd, 4); hero(L, a, a.yaw, { alt: 1, cold: .3 }); const m = createMount({ x: a.x, z: a.z, yaw: a.yaw, coat: 'bay', id: 'zaino' }); try { G.player.mount(m, { instant: true }); } catch (e) { console.warn('mount', e.message); }
      const c = alongRoad(rd, 46, .6); L.ensure('ciquinchara', { cast: 'ciquinchara', x: c.x, z: c.z, yaw: c.yaw + PI, faction: 'neutral' }); const mb = alongRoad(WD.roads.causeway, WD.roads.causeway.length - 14);
      const mar = L.ensure('martinillo', { cast: 'martinillo', x: mb.x, z: mb.z, yaw: a.yaw }); mar.follow(G.player, { dist: 6, speed: 7.5 }); LIFE.pass(L, WD);
    },
    async run(L) {
      const rd = WD.roads.pass, ciq = L.actor('ciquinchara'), pl = G.player, m = L.actor('zaino'), goal = 186;
      L.objective('The envoy again. Catch him up', ciq); await L.until(() => d2(pp(), ciq.pos) < 26); G.audio.sfx('pututu', { pos: ciq.pos });
      // Catch him anywhere on the climb. Stopping an actor resolves moveTo(false),
      // so cancel the leg loop too, or he takes off again during the conversation.
      let caught = false, arrived = false;
      const runAhead = async () => {
        for (let s = 56; s <= goal; s += 10) {
          const q = alongRoad(rd, s, .5);
          await ciq.moveTo(q.x, q.z, { speed: 5.4, stop: 1.4, timeout: 30 });
          if (caught || ciq.removed) return;
        }
        arrived = true;
      };
      runAhead();
      let n = 0;
      const stopPace = L.tick(dt => {
        const near = rd.nearest(pp().x, pp().z, 8), on = near?.on && rd.isStair(near.s);
        m.speedCap = on ? 3.6 : 8.5;
        if (on && pl.horse === m && (n += dt) > 7) {
          n = 0; bark(pl, ["Our roads were not cut for this.", "He goes up it like a goat."], (Math.random() * 2) | 0);
          G.audio.sfx('horse_snort', { pos: m.pos });
        }
      });
      await L.until(() => d2(pp(), ciq.pos) < (arrived ? 7 : 4.5) && Math.abs(pp().y - ciq.pos.y) < 4);
      caught = true; stopPace(); ciq.stop(); ciq.face(pl.pos); m.speedCap = null; L.objective(''); if (pl.horse) pl.dismount?.(); await L.wait(1.2);
      const mar = L.actor('martinillo'); mar.follow(null); await L.guard(mar.moveTo(ciq.pos.x + 1.6, ciq.pos.z + 1.6, { speed: 7, stop: .8, timeout: 12 })); try { ciq.play('offer_book'); } catch (e) { }
      await scene(L, own(S.chase_end), ciq, pl, { dist: 4 }); L.unlock('coca'); const up = alongRoad(rd, 204); ciq.moveTo(up.x, up.z, { speed: 2.4, timeout: 90 }); await L.wait(2);
    },
  },
  // ------------------------------------------------------------------ 7. THE LAST PASS: the Cross, the valley, and every fire
  {
    id: 'pass',
    enter(L, { fresh }) {
      if (!fresh) return; sky('sierra_day', { time: 17.3, cloud: .58, wind: 2, sunAz: 268, sunEl: 9, shafts: .52, sunColor: '#ffb564', dust: .22, dustH: 30, dustY: 150 }); G.audio.ambience('puna_wind'); G.audio.music(null, { fade: 2 });
      const rd = WD.roads.pass, a = alongRoad(rd, 186); hero(L, a, a.yaw, { alt: 1, cold: .5 }); crew(L, ['candia', 'hernando', 'valverde', 'soto', 'juan', 'martinillo'], a, a.yaw).forEach((q, i) => q.follow(G.player, { dist: 5 + i * 1.3, side: i % 2 ? 1.5 : -1.5, speed: 4.4 }));
      LIFE.column(L, alongRoad(rd, 170), a.yaw, 14, true); LIFE.valley(L, WD);
    },
    async run(L) {
      const pl = G.player, p3 = P.sum3, V = P.valley, look = Math.atan2(V.x - p3.x, V.z - p3.z); let raised = WD.raised.sum3;
      // The last summit is off the road. Valverde breaks from the file and walks to it.
      const friar = L.actor('valverde');
      if (!raised) {
        friar.follow(null);
        friar.moveTo(p3.x - 1.8, p3.z + 1, { speed: 2.6, stop: .6, face: look, timeout: 18 });
      }
      L.objective('The last pass', p3);
      summit(L, 'sum3', 'The last pass', S.summit_3, () => { raised = true; });
      await L.until(() => raised);
      friar.follow(pl, { dist: 7.6, side: -1.5, speed: 4.4 });
      // eight seconds: nobody speaks
      L.objective(''); pl.setCameraMode?.('vista', { yaw: look, pitch: .36, dist: 7.5, fov: 70, hold: 9, pace: 2 })?.catch?.(() => { }); G.audio.music(null, { fade: 1 }); G.audio.intensity?.(0);
      await L.wait(8); G.sky.set({ weather: 'hail' }); G.fx?.weather?.('hail', .7); await L.wait(1.5); await walk(L, S.overlook); await L.wait(3);
      const at = { x: pp().x, z: pp().z }, mar = L.actor('martinillo');
      await L.wait(4); bark(mar, S.barks.porters, 0);
      await L.wait(5); bark(mar, S.barks.porters, 1);
      G.fx?.weather?.('hail', 0);
      // Moving on or turning away calls Hernando over. Let a still player linger.
      let t = 0;
      const clock = L.tick(dt => { t += dt; });
      await L.until(() => t > 4.5 && (d2(pp(), at) > 5 || Math.cos(pl.yaw - look) < 0 || t > 10));
      clock();
      await scene(L, S.overlook_after, L.actor('hernando'), pl, { dist: 4.4 });
      // he stays until dark. Nobody asked him to
      await play_fires(L, { WD, fires: WD.fires, x: p3.x, z: p3.z, land: { x: at.x, z: at.z, yaw: look } }); await L.wait(3);
      const e = echo(S, 'gallo_line', G.progress.choices); if (e.length) await walk(L, e);
      const dn = P.down; L.objective('Lead them down', { x: dn.x, y: dn.y, z: dn.z }); await L.reach(dn.x, dn.z, 8); await play_down(L, { WD, fires: WD.fires, black: true });
    },
  },
];

export default {
  sky: PRESETS.sierra_day, terrain: W.terrain,
  async build(L) {
    WD = await W.build(L); WD.raised = {}; WD.cross = (L_, q, w) => { const x = q.x + Math.sin(w) * 1.25, z = q.z + Math.cos(w) * 1.25; try { const c = PROPS.cross({ h: 3.4 }); c.userData.colliders = []; PROPS.put(L_, c, x, z, w, G.terrain.heightAt(x, z) - .15); L_.group.add(c); } catch (e) { console.warn('cross', e.message); } };
    await LIFE.dress(L, WD); OPT.foldTowns(L, WD); WD.cull = OPT.thrift(L, WD); G.sierra = WD; if (G.test) WD.go = LIFE.testDrive;
  },
  stages: stages.map(wrap),
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + ' The brothers at the relay posts, the high track and the race with the runner, the horse led up the stair, and the three Crosses on the summits are play, not record.' },
};
