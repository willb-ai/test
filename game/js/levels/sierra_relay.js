// The men at the posts. The news outruns the expedition and takes a
// different road above the huts. Nothing in this file advances the chapter.
import { G } from '../core/ctx.js';
import { CANCEL } from '../core/level.js';
import { SCRIPT } from '../data/script/index.js';

const text = SCRIPT.sierra.relay;
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const at = (road, s, side = 0) => {
  const q = road.at(s, {});
  return { x: q.x + q.nx*side, z: q.z + q.nz*side, y: q.y, yaw: q.yaw };
};
function aside(actor, words, seconds = 4) {
  if (actor && !actor.removed && G.mode === 'play' && distance(actor.pos, G.player.pos) < 13)
    G.ui.bark(actor, words, seconds);
}
function launch(task) {
  task().catch(e => { if (e !== CANCEL) console.error('Sierra relay', e); });
}
function messenger(L, id, p) {
  return L.ensure(id, { cast: 'chasqui', x: p.x, z: p.z, yaw: p.yaw, faction: 'neutral' });
}
async function call(L, a, vol = .65) {
  a.play('blow_pututu');
  await L.wait(.6);
  if (!a.removed) G.audio.sfx('pututu', { pos: a.pos, vol });
}
// The valley walls leave little room for error and the bends above the
// relay huts are hairpins. Follow short chords, not the next visible turn.
async function run(a, road, from, to, { side = 0, speed = 5, step = 7 } = {}) {
  for (let s = from; s < to; s += step) {
    const q = at(road, Math.min(to, s + step), side);
    if (a.removed || !(await a.moveTo(q.x, q.z, { speed, stop: .56, timeout: 6 }))) return false;
  }
  return !a.removed;
}

// The first shell comes from behind. The man passes on the landward verge,
// then waits at the junction to find out which road the strangers take.
export function coast(L, WD) {
  const r = WD.roads.coast, a = messenger(L, 'coastal_runner', at(r, 227, -2.5));
  launch(async () => {
    await call(L, a);
    if (a.removed) return;
    await run(a, r, 227, r.length-82, { side: -2.5, speed: 7.3, step: 18 });
  });
}

export function valley(L, WD) {
  const r = WD.roads.valley, a = L.actor('coastal_runner');
  const b = messenger(L, 'valley_runner', at(r, 47, -.9));
  // Start again at the turn even if the player sprinted past the first man.
  a.stop();
  launch(async () => {
    const turn = at(r, 1, .65);
    if (!await a.moveTo(turn.x, turn.z, { speed: 5.4, stop: .6, timeout: 7 })) return;
    if (!await run(a, r, 1, 29, { side: .65, speed: 4.6 })) return;
    launch(() => call(L, b, .5));
    if (!await run(a, r, 29, 47, { side: .65, speed: 5.5 })) return;
    // The two men run shoulder to shoulder for the spoken handoff.
    aside(a, text.report);
    launch(async () => {
      await L.wait(1.6);
      if (!b.removed) aside(b, text.reply);
    });
    launch(() => run(b, r, 47, r.length-1, { side: -.7, speed: 5.7 }));
    if (!await run(a, r, 47, 66, { side: .7, speed: 5.5 })) return;
    a.face(WD.P.fork);
    L.interact(a, 'Offer water', async () => {
      L.state.waterShared = true;
      a.face(G.player.pos); a.play('drink'); L.unlock('chasqui');
      await L.wait(1.8);
      if (a.removed) return;
      a.face(WD.P.stairFoot); a.play('point');
      aside(L.actor('martinillo'), text.brother, 6);
    }, { r: 3 });
  });
}

// Take the road through the pass. A straight line from the mender to the
// post would put the envoy on the far side of the terraces from the player.
export function departCamp(L, WD) {
  const a = L.actor('ciquinchara'), r = WD.roads.paved;
  for (let i = 0; i < 2; i++) {
    L.actor('porter'+i)?.follow(a, { dist: 2.8+i, side: i ? -.82 : .82, speed: 4 });
  }
  launch(async () => {
    const turn = at(r, 17);
    if (!await a.moveTo(turn.x, turn.z, { speed: 2.4, stop: .8, timeout: 12 })) return;
    await run(a, r, 17, 120, { speed: 2.7 });
  });
}

// From this height the tail of the column is still in the green valley.
// Raise the distant file only when someone actually takes the high path.
function fileBelow(WD) {
  const road = [];
  for (const r of [WD.roads.valley, WD.roads.paved]) {
    const end = r === WD.roads.paved ? 86 : r.length;
    for (let s = 0; s < end; s += 5) {
      const q = r.at(s, {});
      road.push([q.x, q.z]);
    }
  }
  const positions = Array.from({ length: 80 }, () => ({ x: road[0][0], z: road[0][1] }));
  const men = G.crowd.add({ kind: 'spaniard', anim: 'march', positions, banners: 17, seed: 1532 });
  men?.flow(road, 1.28, { width: 2.55, files: 2, gap: 2.75, start: 145, onEnd: 'vanish' });
}

export function highRoad(L, WD) {
  const r = WD.roads.paved, track = WD.roads.lookout, a = L.actor('chasqui');
  const junction = at(r, 106), crown = at(track, 129);
  const callBack = () => {
    if (a.removed || distance(G.player.pos, crown) > 35) return;
    G.audio.sfx('pututu', { pos: WD.P.stairFoot, vol: .45 });
  };
  let race = false, started = false, finished = false, seen = false;
  const invite = L.interact(a, 'Race him', () => depart(true), { r: 3.2 });
  function depart(challenge) {
    if (started) return;
    started = true; race = challenge; invite.remove();
    if (race) L.unlock('chasqui');
    launch(async () => {
      await call(L, a);
      if (a.removed || !await run(a, r, 97, 106, { side: .68, speed: 5 })) return;
      if (!await run(a, track, -3, 129, { speed: race ? 4.75 : 3.5, step: 2.9 })) return;
      finished = true;
      a.face(WD.P.fork);
      await call(L, a, .5);
      await L.wait(2.2);
      callBack();
    });
  }

  // A passer-by can follow him without accepting a race. A climber can take
  // the direct line up the rock and beat him to the crest.
  L.tick(() => {
    if (G.mode !== 'play') return;
    const p = G.player.pos;
    if (!started && distance(p, junction) < 4.8) depart(false);
    if (!seen && p.y > 88 && distance(p, crown) < 19) {
      seen = true; fileBelow(WD);
    }
    if (distance(p, crown) > 5 || Math.abs(p.y-crown.y) > 4) return;
    if (race) {
      const won = !finished;
      if (won) G.progress.add({ fama: 10 });
      aside(L.actor('juan'), won ? text.won : text.lost);
    }
    return false;
  });
  L.interact(crown, 'Look back', () => {
    const pl = G.player;
    pl.face(WD.P.camp);
    pl.setCameraMode('vista', { yaw: -.17, pitch: .59, dist: 9, fov: 51, hold: 8, ease: 2.7, pace: 1.65 });
    L.unlock('road');
    launch(async () => {
      await L.wait(4);
      if (!a.removed) aside(L.actor('martinillo'), text.below, 6);
    });
  }, { r: 3.6 });
  if (L.state.waterShared) launch(async () => {
    await L.wait(1.6);
    if (!a.removed && !started) aside(L.actor('martinillo'), text.water, 5);
  });
}
