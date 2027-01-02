// LIMA, the loud half: a table being laid, a square with nobody in it, and then nineteen men crossing it; the door; the strap; the line; the doorway. Owner: level lima.
// Nothing here counts anything. The player is never told that he cannot win.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { noGoal, G, S, W, F1, F2, LINE, PI, V3, st, stage, N, optional, scene, shot, two, close, walk, path, bark, bg, anim, sfx, near, tick, keep, hang, chess, clamp, damp, lerp, stroke, top, white, deepen, smooth, bounce, bare } from './lima_kit.js';
import { A } from './lima_world.js';
import { alcantara } from './lima_morning.js';
import { mat } from '../render/materials.js';
import { play_walk } from './lima_film.js';
const E = PI / 2, Z0 = LINE.z;
export const cook = (L, at, o) => N(L, 'cook', 'settler', at, { name: "The cook's man", faction: 'spain', hp: 120, human: { seed: 31, hat: null, skin: '#4a2c1c', eyes: '#20120a', hair: { style: 'cropped', color: '#0c0908' }, beard: { style: 'stubble', color: '#14100e' }, outfit: [['shirt', { c: '#e9e0cc' }], ['breeches', { c: '#6a5a44' }], ['shoes', { c: '#3a2617' }], ['belt', { c: '#3a2416' }]] }, ...o });
const beam = k => keep(G.fx.shaft({ pos: new V3(0, F2 + 7.3, -33.2), w: 1.45, h: 4.1, len: 17, k, face: new V3(0, 0, -1), dust: .8, soft: .3 }));
export { beam };
/** he goes down the stair like a thing that has been dropped */
function roll(a, dur = 3.4) { let t = 0; const q = new THREE.Quaternion(), ax = new V3(1, 0, 0), yq = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), E), v = new V3(); a.ghost = true; a.update = dt => { a.human.update(dt); if (t < 1) t = Math.min(1, t + dt / dur); const e = t < .15 ? t * t * 2 : lerp(.045, 1, 1 - Math.pow(1 - (t - .15) / .85, 1.7)), z = lerp(1.4, 14.2, e), y = z < 2.6 ? F1 : Math.max(0, F1 * (1 - (z - 2.6) / 10)), ang = e * PI * 6; a.pos.set(0, y, z); q.setFromAxisAngle(ax, ang); a.root.quaternion.copy(q).multiply(yq); v.set(-.85, -.17, 0).applyQuaternion(q); a.root.position.set(v.x, y + .24 + v.y, z + v.z); const s = Math.floor(ang / PI); if (s !== a._s && t < 1) { a._s = s; sfx('hit_flesh', { pos: a.pos, vol: .4, rate: .7 }); } }; }
/** over the parapet, in no order */
async function over(L, a, x) { await path(L, a, [[clamp(a.pos.x, -1, 1), -1.2], [x, .2], [x, .9]], { speed: 4.2, max: 6 }); if (a.removed) return; anim(a, 'vault'); a.ghost = true; a.noGravity = true; let t = 0; const y0 = a.pos.y, z0 = a.pos.z; a.control = dt => { t += dt; a.pos.z = z0 + t * 3.2; a.pos.y = Math.max(.05, y0 + 2.6 * t - 9 * t * t); }; await L.wait(1.1); sfx('hit_flesh', { pos: a.pos, vol: .4 }); await L.wait(1); a.remove(); }

// The pieces keep their position from Cajamarca. Push in on the white knight
// at f3, then come back to the two men beside the table.
async function putKingBack(L, p) {
  const { x, z } = A.board, y = F1 + .775, c = L.actor('cook');
  p.face(A.board);
  anim(p, 'beckon', { upper: true });
  await scene(L, () => shot([x + .35, y + .52, z + .44], [x - .08, y + .03, z + .08], 35, { handheld: 0 }), async () => {
    await L.wait(.5);
    const king = st().board.king;
    if (king) {
      king.visible = true;
      let t = 0;
      await L.until(() => {
        t = Math.min(1, t + G.dt / .38);
        king.position.y = .19 * (1 - t) ** 2;
        return t === 1;
      });
    }
    sfx('step_wood', { vol: .5, rate: 1.9 });
    await L.wait(1.3);
    shot([x + .05, y + .17, z + .48], [x - .1125, y + .05, z + .1125], 27,
      { to: [x - .06, y + .13, z + .4], dur: 7, handheld: 0 });
    await L.say(...S.white_horse.slice(0, 2));
    c.face(p);
    p.face(c);
    two(c, p, { dist: 2.5, side: p.pos.z > c.pos.z ? 1 : -1 });
    await L.say(...S.white_horse.slice(2, 4));
    close(c, { dist: 1.28, side: -.58, dur: 9 });
    await L.say(S.white_horse[4]);
    await L.wait(.7);
    await L.say(S.white_horse[5]);
    await L.wait(.8);
    c.face(A.board);
  });
}

export const noon = [
  // ============================================================ 4. NOON. The sala, the board, the knife on the plate, the white square
  stage('noon', {
    at: [1.6, F1, -5.6, PI], dress: 'house', sky: 'noon', skyO: { deep: .5 }, music: null, amb: 'court',
    async setup(L) {
      const b = await chess(L, A.board.x, F1 + .775, A.board.z, { king: false }); st().board = b; st().put = false;
      N(L, 'velazquez', 'xerez', [2.1, F1, -8.6, -.2], { name: 'Velázquez', weapon: '', offhand: '', human: { hat: 'flatcap', outfit: [['gown', { c: '#22202a' }], ['shirt', { c: '#efe6d2' }], ['hose', { c: '#1c1a20' }], ['shoes', { c: '#1c1410' }]] } }); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.011, .014, 1.1, 8), mat({ color: '#e8dcc0', surf: 'wood', rough: .5 })); hang(L.actor('velazquez'), 'handR', rod, 0, -.06, .1).rotation.x = .2; st().rod = rod;
      N(L, 'chaves', 'molina', [-1.3, F1, -9.3, .6], { name: 'Francisco de Chaves', human: { seed: 7, hat: null }, weapon: '', offhand: '' }); alcantara(L, [3.2, F1, -13.9, -E]); N(L, 'page', 'page', [6.2, F1, -9.6, -E]);
      [['g1', 'settler', 2.9, -11.7, E], ['g2', 'settler_f', 6.9, -12.6, -E], ['g3', 'settler', -2.6, -13.6, 2], ['g4', 'settler', -3.6, -14.3, .8], ['g5', 'friar', 6.9, -8.3, -E]].forEach(([id, c, x, z, y], i) => N(L, id, c, [x, F1, z, y], { weapon: '', human: { seed: 11 + i } })); cook(L, [A.board.x - 1, F1, A.board.z - .65, 1], { weapon: '', offhand: '' });
      const K = new THREE.Group(), pl = new THREE.Mesh(new THREE.CylinderGeometry(.15, .1, .02, 28), mat({ color: '#c9c6bd', rough: .25, metal: .8 })), kn = new THREE.Mesh(new THREE.BoxGeometry(.022, .008, .26), mat({ color: '#9a9aa0', rough: .2, metal: 1 })); kn.position.set(.02, .018, .01); kn.rotation.y = .7; K.add(pl, kn); L.addDyn(K, 4.5, F1 + .79, -9.1); st().knife = { x: 4.5, y: F1, z: -9.1, pos: null };
      keep(G.fx.ambient('motes', { amount: .5 })); beam(.5); bounce(1, .8);
      // Diffuse June daylight from the narrow window overlooking the square.
      keep(G.fx.light(new V3(-5.9, F1 + 3.1, -4.4), { color: '#fff4e3', intensity: 12, range: 9 }));
      keep(G.fx.shaft({ pos: new V3(-5.9, F1 + 3.7, -3.5), dir: new V3(-.12, -.61, -1).normalize(), w: .82, h: 2.35, len: 7, k: .45, soft: .55, dust: .35 }));
    },
    async run(L) {
      const p = G.player, v = L.actor('velazquez'), ch = L.actor('chaves'), al = L.actor('alcantara'), pg = L.actor('page'), gs = ['g1', 'g2', 'g3', 'g4', 'g5'].map(i => L.actor(i)); await L.wait(1); L.objective('The judge has something to say', v); await L.until(() => near(p, v, 2.6)); noGoal(); v.face(p); p.face(v); anim(v, 'raise_sword', { upper: true });
      await scene(L, () => two(p, v, { dist: 3 }), () => L.say(...S.judge));
      // the room empties toward the food and the shade. He has it to himself
      bg(() => Promise.all([path(L, v, [[.6, -4], [0, -1], [6.8, .2]]), path(L, gs[0], [[1.4, -4], [0, -1], [8.4, .4]]), path(L, gs[1], [[2.2, -5], [.4, -1], [9.8, .2]]), path(L, gs[2], [[-1, -4], [0, -1], [-7.4, .2]]), path(L, gs[3], [[-1.4, -4], [-.4, -1], [-9, .5]]), path(L, gs[4], [[2, -4], [.3, -.6], [-5.4, .6]]), path(L, pg, [[1, -4], [0, 1], [0, 13], [1.6, 20]], { speed: 1.8 }), path(L, ch, [[-3, -11], [-4.4, -4.6]]), path(L, al, [[1.4, -15.2], [.8, -17.4]])]));
      // These small things belong to the quiet room. No countdown runs over
      // the men's conversation, and no prompt survives the cry in the square.
      let out = false, t = 0, used = 0, fl = 0;
      const board = optional(L, A.board, 'Put the king back', async () => { used++; await putKingBack(L, p); }, 1.8);
      const knife = optional(L, { x: 4.1, y: F1, z: -9.1 }, 'The knife', async () => { used++; sfx('hit_metal', { vol: .12, rate: 2.2 }); await scene(L, () => shot([4.0, F1 + 1.15, -8.55], [4.5, F1 + .8, -9.1], 28, { to: [4.06, F1 + 1.1, -8.6], dur: 6 }), () => L.wait(3.4)); }, 1.5);
      const look = x => optional(L, { x, y: F1, z: -3.9 }, 'Look out', async () => { out = true; used++; await scene(L, () => shot([x * .9, F1 + 2.0, -4.3], [x * .2, 3.5, 60], 40, { to: [x * .9, F1 + 2.02, -3.9], dur: 9 }), () => L.wait(5)); }, 1.4);
      const visits = [board, knife, look(-5.9), look(5.9)];
      await L.until(() => {
        if (G.mode !== 'play') return false;
        t += G.dt;
        if ((fl -= G.dt) < 0) { fl = 5 + L.rng() * 7; sfx('bird', { vol: .12, rate: .9 }); }
        if (p.pos.z > -3.6 && t > 9) out = true;
        const done = (out && (used || t > 14)) || t > (G.test ? 9 : 140);
        if (done) visits.forEach(h => h.remove());
        return done;
      });
      await L.wait(1.6);
      // ---- across three hundred paces of open ground
      sfx('shout_m', { vol: .35, rate: .9 }); await L.say(...S.square_cry); await L.wait(1.2);
      // the film of it, up to his face. The door he still has to ask for, so the picture stops at his face
      { G.director.release(); await play_walk(L, { hide: [v, ch, al, pg, ...gs], land: { x: clamp(p.pos.x, -4, 3), y: F1, z: clamp(p.pos.z, -12, -5), yaw: 0 } }); deepen(); }
      const men = G.crowd.add({ kind: 'spaniard', count: 19, area: { x: 0, z: 104, w: 12, d: 11 }, yaw: PI, anim: 'march', drill: .1, variation: .9, seed: 3 }); men.moveTo({ dz: -50, dx: 0 }, G.test ? 4 : 1.9, { stagger: 1 }); G.crowd.add({ kind: 'commoner', count: 16, positions: Array.from({ length: 16 }, (_, i) => ({ x: i % 2 ? 78 - L.rng() * 3 : -68 + L.rng() * 3, z: 70 + i * 8, yaw: i % 2 ? -E : E })), anim: 'idle', gaze: 1 });
      let fs = 0; const steps = tick(dt => { if ((fs -= dt) < 0) { fs = .16 + L.rng() * .16; sfx('step_stone', { vol: .12 + .3 * clamp(1 - (men.positions[0]?.z - 50) / 60), rate: .75 + L.rng() * .3 }); } });
      bg(async () => { await L.wait(1); bark(gs[3], S.barks.crowd[2], 3.5); await L.wait(3.5); bark(gs[1], S.barks.crowd[0], 3.5); }); await L.wait(3);
      pg.anim.stop?.(.1); pg.place(0, 11, PI); await path(L, pg, [[0, 2], [0, -2], [clamp(p.pos.x, -4, 4), Math.min(p.pos.z + 1.4, -3.8)]], { speed: 5.2, max: 5 }); pg.face(p); p.face(pg); await scene(L, () => close(pg, { dist: 1.9 }), () => L.say(...S.page_cry)); G.audio.music('last_stand', { fade: 4 }); sfx('crowd_panic', { vol: .6 });
      // ---- the rout
      bg(() => over(L, gs[2], -8.4)); bg(async () => { await L.wait(.5); await over(L, gs[3], -12.4); }); bg(async () => { await L.wait(.3); await over(L, gs[0], 8); }); bg(async () => { await path(L, gs[1], [[0, -1], [0, -5], [6.9, -6.5]], { speed: 4, max: 5 }); gs[1].play?.('cower', { loop: true }); }); gs[4].play('kneel_pray', { loop: true });
      const rod = st().rod; v.place(4.4, -5.4, .6, F1); rod.removeFromParent(); hang(v, 'head', rod, 0, .03, .11).rotation.set(0, 0, E);
      L.cutscene(true); shot([1.8, F1 + 1.5, -7.4], [5.9, F1 + 1.9, -3.2], 40, { to: [2.2, F1 + 1.5, -7.1], dur: 8 }); await walk(L, v, 5.9, -4.0, { speed: 3.6, stop: .15, max: 3 }); v.yaw = 0; anim(v, 'vault', { speed: .8 }); v.ghost = true; v.noGravity = true; let k = 0; v.control = dt => { k += dt; v.pos.set(5.9, F1 + 1.15 * smooth(0, .8, k) - (k > 1.7 ? (k - 1.7) ** 2 * 6 : 0), lerp(-4, -1.1, smooth(.5, 1.9, k))); v.yaw = 0; }; await L.wait(2.7); v.remove(); L.cutscene(false);
      // ---- the door
      ch.place(-1.2, -4.6, .4, F1); L.objective('Chaves. The door', ch); await L.until(() => near(p, ch, 3)); noGoal(); ch.face(p); p.face(ch); await scene(L, () => two(p, ch, { dist: 2.8 }), () => L.say(...S.the_door));
      L.cutscene(true); steps(); men.remove?.(); for (const q of G.L.interacts.splice(0)) void q; p.moveTo(0, -16, { speed: 3.6 }); pg.moveTo(1.4, -15, { speed: 3.6 }); shot([2.4, F1 + 1.35, -7.2], [-.2, F1 + 1.9, -2.5], 42, { to: [2.0, F1 + 1.35, -6.8], dur: 12 }); W.doors.salaL.swing(0, 1.2); W.doors.salaR.swing(0, 1.3); ch.moveTo(-.1, -3.4, { speed: 2, face: 0 }); await L.wait(1.35); sfx('door', { vol: 1, rate: .7 }); await L.wait(1.8);
      // it would have held. He opens it himself
      const foes = [['rada', 'rada', 0, 5.6], ['c1', 'chileno', -.8, 4.8], ['c2', 'chileno_captain', .8, 4.6], ['c3', 'chileno', 0, 8]].map(([id, c, x, z], i) => { const a = N(L, id, c, [x, G.world.groundY(x, z, 5), z, PI], { human: { seed: 40 + i } }); a.nonCombat = true; return a; }); sfx('shout_m', { vol: .4 }); await L.wait(.6); W.doors.salaR.swing(1, 1.6); sfx('door', { vol: .7, rate: 1.1 }); await walk(L, ch, .5, -1.7, { speed: 1.2, max: 3 }); ch.face(foes[0]);
      shot([3.1, F1 + 1.3, 2.2], [.2, F1 + 1.35, -.2], 38, { to: [3.0, F1 + 1.3, 2.0], dur: 8 }); foes.slice(1, 3).forEach((a, i) => a.moveTo(i ? 1.0 : -.3, 1.0, { speed: 2 })); ch.moveTo(.3, -.5, { speed: 1, face: 0 }); anim(ch, 'offer_book', { upper: true }); await L.wait(1.7); anim(foes[1], 'thrust', {}); await L.wait(.3); sfx('hit_flesh', { pos: ch.pos }); G.fx.burst('blood', { x: .3, y: F1 + 1.3, z: -.4 }, { n: 6 }); ch.play('death1', { hold: true }); await L.wait(1.1);
      shot([1.2, 1.1, 20.5], [0, 2.6, 7], 40, { to: [1.1, .8, 19.6], dur: 6 }); foes.forEach((a, i) => { a.moveTo(i % 2 ? -1.9 : 1.9, -1, { speed: 3.2 }); }); roll(ch); await L.wait(3.7); L.cutscene(false);
    }, out: 'cut',
  }),
  // ============================================================ 5. THE STAND. The strap, the line, the doorway
  stage('stand', {
    at: [A.stand.x + .6, F2, A.stand.z + .5, .9], dress: 'armed', armed: true, sky: 'noon', skyO: { deep: .56 }, music: 'last_stand', amb: 'silence', fadeIn: .01,
    async setup(L) {
      const p = G.player; p.canLock = true; p.freeze(true); alcantara(L, [-2.5, F2, -27.1, -2.2], { weapon: 'sword', faction: 'spain', hp: 200 }); N(L, 'page', 'page', [-2.9, F2, -23.6, .8], { weapon: 'dagger', faction: 'spain', hp: 80 }); N(L, 'page2', 'page', [3.0, F2, -23.9, -.8], { name: 'The other page', weapon: 'dagger', faction: 'spain', hp: 80, human: { seed: 8, hat: null } }); N(L, 'chman', 'rodelero', [1.5, F2, -21.7, -.5], { name: "Chaves's man", faction: 'spain', hp: 140 }); const c = cook(L, [2.2, F2, -22.9, -.5]); try { c.human.equip('R', 'staff'); c.human.held.R.scale.set(.6, .8, .6); } catch (e) { }
      for (const id of ['alcantara', 'page', 'page2', 'chman', 'cook']) { const a = L.actor(id); a.nonCombat = true; a.essential = true; a.anim.setStance('combat'); }
      st().line = stroke(L, { x: LINE.half, z: Z0 }, { x: -LINE.half, z: Z0 }, F2, { w: .035 }); st().board = await chess(L, A.board.x, F1 + .775, A.board.z); beam(.5); bounce(.7, .3); keep(G.fx.ambient('motes', { amount: .9 })); const s0 = G.combat.santiago; G.combat.santiago = () => false; keep({ remove() { G.combat.santiago = s0; } });
      W.doors.salaL.set(1); W.doors.salaR.set(1);
    },
    async run(L) {
      const p = G.player, al = L.actor('alcantara'), C = G.combat, crew = ['page', 'page2', 'chman', 'cook'].map(i => L.actor(i)); C.setRules({ noAttack: true, callouts: false });
      // ---- the strap. Three times; it is worse each time; nobody has ever been able to do this buckle alone
      let noise = 0; const din = tick(dt => { if ((noise -= dt) < 0) { noise = 1.2 + L.rng() * 1.6; sfx(L.rng() < .5 ? 'shout_m' : 'hit_shield', { pos: { x: 0, y: F1, z: -4 }, vol: .5, rate: .8 + L.rng() * .3 }); } });
      const cx = p.pos.x, cz = p.pos.z, y = p.yaw, f = (d, s, h) => [cx + Math.sin(y) * d + Math.cos(y) * s, F2 + h, cz + Math.cos(y) * d - Math.sin(y) * s]; p.restStance = 'relaxed'; G.mode = 'play'; shot(f(1.85, .7, 1.5), f(0, .05, 1.4), 38, { to: f(1.55, .6, 1.48), dur: 24 });
      const strap = async (need, h) => { let k = 0, idle = 0; G.ui.hint('Hold {interact}: buckle the strap', 5); const c = anim(p, 'write', { loop: true, upper: true }); void c; let sn = 0; await L.until(() => { const d = G.input.down('interact') || G.input.down('light'); idle += G.dt; if (d) { k += G.dt; if ((sn -= G.dt) < 0) { sn = .34; sfx('climb', { vol: .35, rate: 1.1 + k * .2 }); } } else k = Math.max(0, k - G.dt * .8); return k >= need || idle > (G.test ? 3 : 14); }); p.anim.stop?.(.1); sfx('hit_metal', { vol: h, rate: .6 }); anim(p, 'hit', { upper: true }); G.director.shake?.(.15); await L.wait(.7); };
      await strap(1.1, .35); sfx('shout_m', { pos: { x: 0, y: F1, z: -2 }, vol: .7 }); await strap(1.5, .5); G.input.clear(); await strap(.8, .8); G.ui.hint('', .01);
      await scene(L, () => { al.face(p); p.face(al); two(p, al, { dist: 2.7 }); }, () => L.say(...S.arming)); p.freeze(false); p.draw?.(); p.autoSheathe = false; p.restStance = null; sfx('sword_draw');
      bg(() => walk(L, al, -1.45, -21.6, { speed: 2.6, stop: .25 })); L.objective('The inner door', { x: 0, y: F2 + 1, z: Z0 - .6 }); await L.until(() => Math.hypot(p.pos.x, p.pos.z - (Z0 - .7)) < 1.3); noGoal();
      // ---- the line. The camera of the beach. Nobody says anything
      const ln = st().line; p.vel.set(0, 0, 0); top(6.2, { dur: 1.3 }); bare(true); G.mode = 'play'; G.ui.hint('Hold {light} and walk', 6); let go = 0, snd = 0, on = false; p.control = dt => { const I = G.input, d = I.down('light'), m = d && Math.abs(I.move.x) > .25, mv = m || G.test?.auto; go = clamp(go + (mv ? dt / 2.6 : 0)); p.pos.x = damp(p.pos.x, LINE.half - .05 - go * (LINE.half * 2 - .5), 7, dt); p.pos.z = damp(p.pos.z, Z0 - .5, 6, dt); p.pos.y = F2 + .01; p.vel.set(0, 0, 0); p.yaw = damp(p.yaw, -.95, 6, dt); p.anim.setLocomotion?.(mv ? .5 : 0, 0, true); ln.set(go * .999); if (mv) { if (!on) { on = true; p.playRaw('draw_line', { loop: true, speed: .7 }); } if ((snd -= dt) < 0) { snd = .12; sfx('step_sand', { vol: .4, rate: .5 }); G.fx.burst('dust', ln.at(go), { n: 1, size: .3, color: '#f4efe2' }); } } else if (on) { on = false; p.anim.stop?.(.25); } };
      await L.until(() => go >= 1); p.control = null; p.anim.stop?.(.3); await L.wait(1.4); din(); bare(false); G.ui.hint('', .01);
      // ---- the doorway
      const foes = new Set(); let kills = 0, n = 0, rush = false, downs = 0, closed = false; const pool = ['chileno', 'chileno', 'chileno_captain', 'chileno'];
      const spawn = (z = -5.2) => { const i = n++, x = (i % 2 ? 1 : -1) * (.5 + (i % 3) * .5), a = N(L, 'foe' + i, pool[i % 4], [x, F1, z, PI], { human: { seed: 60 + i }, hp: 62 }); C.giveBrain(a, { group: 'chile', aggro: 40 }); foes.add(a); return a; };
      C.setRules({ noAttack: false, maxAttackers: 2, damageTaken: .62, damageDealt: 1, noRetreat: true, callouts: false, onPlayerDown: () => { downs++; bg(async () => { C.setRules({ noAttack: true }); al.essential && al.pos && bark(al, 'Francisco!', 1.4); await L.wait(1.3); p.hp = Math.max(p.hp, 46); p.anim.clip === 'knockdown' && p.playRaw('getup'); if (!closed) C.setRules({ noAttack: false }); if (downs > 2) rush = true; }); } }); C.group('chile').noRetreat = true;
      for (const a of [al, ...crew]) { a.nonCombat = false; C.giveBrain(a, { hold: true, aggro: 2.6, leash: 1.2, group: 'casa' }); } C.group('casa').noRetreat = true;
      // the threshold is as wide as two men, and none of them wants to be the first over the line
      tick(() => { if (closed) return; for (const a of foes) { if (a.dead || a.removed) continue; if (a.pos.z < -18.2) a.pos.x = clamp(a.pos.x, -.85, .85); if (a.pos.z < Z0 + .55) a.pos.z = Z0 + .55; } if (p.pos.z > Z0 - .25) { p.pos.z = Z0 - .25; p.vel.z = Math.min(0, p.vel.z); } if (p.pos.z < -25.5) p.pos.z = -25.5; if (p.pos.z > -21 && Math.abs(p.pos.x) < 1.4) p.pos.x = clamp(p.pos.x, -.95, .95); });
      await L.say(...S.threshold.map(l => [...l])); G.director.release(); p.resetCamera(0, .14); st().dead = L.on('death', e => { if (foes.has(e.actor)) { kills++; bg(async () => { await L.wait(7); if (!e.actor.removed && foes.size > 5) { foes.delete(e.actor); e.actor.remove(); } }); } });
      for (let i = 0; i < 3; i++) spawn(-9 + i * 2); let bk = 0; const B = S.barks.attackers, Q = S.barks.pizarro_fight; tick(dt => { if (closed) return; let a = 0; for (const f of foes) if (!f.dead) a++; if (a < 3 && (bk += dt) > 1.1) { bk = 0; spawn(); } });
      const phase = async (need, max) => { const k0 = kills; let t = 0; await L.until(() => { t += G.dt; return kills - k0 >= need || t > max || rush; }); }, fall = async (a, by) => { a.essential = false; const f = [...foes].find(q => !q.dead) || null; f && anim(f, 'thrust'); sfx('hit_flesh', { pos: a.pos }); C.damage(a, 999, f, { type: 'script', lethal: true }); };
      bg(async () => { await L.wait(4); bark([...foes][0], B[2], 3); await L.wait(8); bark(p, Q[2], 3); await L.wait(9); bark([...foes].find(f => !f.dead) || p, B[0], 3); });
      await phase(3, 42); await fall(crew[2]); await L.wait(1.6); await fall(crew[0]); bark(p, Q[0], 2.5); await phase(3, 36); await fall(crew[3]); bark([...foes].find(f => !f.dead) || p, B[1], 3); await L.wait(5); await fall(crew[1]); await phase(2, 24);
      // ---- Alcántara. He says a name
      C.setRules({ noAttack: true }); C.slow(.35, 2.2); L.cutscene(true); shot(() => [al.pos.x + 1.5, F2 + 1.35, al.pos.z + 1.1], () => [al.pos.x, F2 + 1.2, al.pos.z], 34, { dur: 5 }); await fall(al); await L.say(...S.alcantara_falls); await L.wait(.8); L.cutscene(false); p.resetCamera(0, .14); C.setRules({ noAttack: false }); rush = false; bark(p, Q[1], 2);
      await phase(3, 26); const rd = N(L, 'rada', 'rada', [.4, F1, -11, PI]); rd.nonCombat = true; await walk(L, rd, .5, -15.2, { speed: 2.4, max: 3 }); await L.say(...S.fight_rada.map(l => [l[0], l[1], { ...l[2], walk: true }])); await phase(1, 7);
      // ---- he gives them one of his own men to hold the sword
      closed = true; C.setRules({ noAttack: true, invincible: true }); L.cutscene(true); for (const f of foes) if (!f.dead) { f.brain = null; f.nonCombat = true; } const live = [...foes].filter(f => !f.dead); const nv = N(L, 'narvaez', 'chileno', [0, F2, Z0 + 2.3, PI], { name: 'Narváez', human: { seed: 77, hat: null }, weapon: 'sword' }); nv.nonCombat = true; live.forEach((f, i) => f.place((i % 2 ? .8 : -.8), -16.4 + i * .9, PI)); rd.ghost = true; rd.place(.1, Z0 + 3.1, PI); p.place(0, Z0 - .75, 0, F2); p.freeze(true); p.draw?.(true);
      shot([2.6, F2 + 1.35, Z0 - 2.3], [0, F2 + 1.25, Z0 + .6], 36, { to: [2.3, F2 + 1.35, Z0 - 2.0], dur: 9 }); anim(rd, 'command', {}); await L.wait(.5); sfx('shout_m', { vol: .7 }); C.slow?.(.5, 2.4); nv.ghost = true; nv.moveTo(0, Z0 + .28, { speed: 4.4, stop: .12 }); rd.moveTo(0, Z0 + 1, { speed: 4, stop: .2 }); p.playRaw('thrust', { speed: .8 }); await L.wait(.42); sfx('hit_flesh', { vol: 1 }); nv.play('stagger'); G.fx.burst('blood', { x: 0, y: F2 + 1.15, z: Z0 + .3 }, { n: 4 }); await L.wait(.35); p.anim.seek?.(.36); const hold = tick(() => { p.anim.seek?.(.36); }); await L.wait(.9);
      // while the sword is in him, the rest come in over the line
      live.slice(0, 4).forEach((f, i) => { f.ghost = true; f.moveTo([-1.6, 1.6, -2.4, 2.3][i], Z0 - [1.0, 1.1, 2.2, 2.4][i], { speed: 4.6, face: PI }); sfx('step_stone', { vol: .7 }); }); await L.wait(.8); const k = live[0] || rd; k.face(p); anim(k, 'thrust'); await L.wait(.28); G.audio.music(null, { fade: .05 }); sfx('hit_flesh', { vol: 1, rate: .8 }); G.fx.burst('blood', { x: 0, y: F2 + 1.5, z: Z0 - .7 }, { n: 5 }); hold(); p.playRaw('death_kneel', { hold: true, speed: .8 }); nv.play('death1', { hold: true }); await L.wait(1.9); C.setRules({}); st().dead?.(); p.freeze(false);
    }, out: 'cut',
  }),
];
