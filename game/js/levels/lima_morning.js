// LIMA, the quiet half: Thursday's oranges; Sunday before light; the garden; Mass at home. Owner: level lima.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { G, S, W, F1, PI, V3, st, stage, N, use, go, optional, scene, shot, two, close, walk, path, bark, bg, echoes, anim, sfx, near, tick, keep, hang, chess, caption, hero, bare, setSky, deepen, clamp, damp, reply, pickOf } from './lima_kit.js';
import { A } from './lima_world.js';
import { mat } from '../render/materials.js';
import { createWeapon } from '../chars/weapons.js';

const E = PI / 2; let stepCol = null; const unstep = () => { if (stepCol) G.world.remove(stepCol); stepCol = null; };
/** orchard steps: two rails, four treads, and something to stand on */
function steps(L, x, z, yaw) { const g = new THREE.Group(), w = mat({ color: '#7a5636', surf: 'wood', rough: .8 }), b = (sx, sy, sz, px, py, pz, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), w); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); }; for (const s of [-1, 1]) { b(.06, 1.5, .08, s * .3, .7, .28, -.3); b(.06, 1.45, .06, s * .3, .68, -.3, .3); } for (let i = 0; i < 4; i++) b(.62, .045, .2, 0, .24 + i * .27, .46 - i * .09); b(.66, .05, .36, 0, 1.3, 0); L.addDyn(g, x, 0, z, yaw); return g; }
function orange(leaf = true) { const g = new THREE.Group(), o = new THREE.Mesh(new THREE.SphereGeometry(.052, 18, 14), mat({ color: '#f07a12', rough: .55 })); o.scale.y = .94; g.add(o); if (leaf) for (const r of [.5, -.7]) { const q = new THREE.PlaneGeometry(.045, .1, 2, 4); q.translate(0, .05, 0); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / .1; p.setX(i, p.getX(i) * Math.sin(Math.min(1, t * 1.05) * PI) * 1.1); p.setZ(i, .03 * t * t); } const m = new THREE.Mesh(q, mat({ color: '#2c6a2a', double: true, rough: .5 })); m.position.y = .045; m.rotation.set(.9, r * 2, 0); g.add(m); } g.traverse(m => m.castShadow = true); return g; }
/** pick: the fruit comes down to the hand. Three to a basket */
async function pick(L, pts, label, text, basket, i0 = 0) {
  const inB = (o, i) => { const a = i * 2.4; o.position.set(Math.cos(a) * .09, .17 + .05 * (i > 3), Math.sin(a) * .09); basket.add(o); };
  for (let i = 0; i < pts.length; i++) { const [x, y, z, r] = pts[i], o = orange(); o.scale.setScalar(1.25); L.addDyn(o, x, y, z, i * 2); L.objective(text, { x, y, z }); await L.useOnce({ x, y: G.player.pos.y, z }, label, { r: r || 1.7 }); const p = G.player; p.face({ x, z }); anim(p, 'beckon', { upper: true }); await L.wait(.45); sfx('climb', { vol: .3, rate: 1.5 }); const a = o.position.clone(), b = new V3(); let t = 0; await L.until(() => { t += G.dt * 2.2; b.copy(basket.getWorldPosition(b)).setY(b.y + .2); o.position.lerpVectors(a, b, clamp(t)); return t >= 1; }); inB(o, i + i0); }
  G.ui.setObjective('', ''); G.ui.marker(null);
}
function basketOn(a) { const b = P.basket({}); b.scale.setScalar(.8); b.traverse(m => m.castShadow = true); b.position.set(-.3, a.height * .5, .22); a.root.add(b); return b; }
const francisca = (L, at) => N(L, 'francisca', 'child', at, { name: 'Francisca', human: { outfit: [['anacu', { c: '#8a1f2c', c2: '#e8c060' }], ['lliclla', { c: '#f0e6d2', c2: '#c0392b' }]], hair: { style: 'long', color: '#1a1210' }, hat: null, seed: 4 } });
const alcantara = (L, at, o) => N(L, 'alcantara', 'soto', at, { name: 'Martín de Alcántara', weapon: '', offhand: '', human: { hat: null, outfit: [['shirt', { c: '#efe6d2' }], ['doublet', { c: '#4a4f3e', c2: '#2e3228', sleeves: 'fitted', skirt: .22 }], ['hose', { c: '#3a3a34' }], ['boots', { c: '#3a2618', h: 'knee' }], ['belt', { c: '#2a1a10', buckle: 1, scabbard: 1 }]], hair: { style: 'swept', color: '#5a5048' }, beard: { style: 'full', color: '#6a6058' } }, ...o });
export { alcantara, francisca, steps, orange, basketOn };

// ---------------------------------------------------------------- bowls: three balls, a jack, a wall. No score
function bowls(L, hint) {
  const R = .11, B = [], lane = { x0: 36.7, x1: 41.75, z0: -21.5, z1: 29.5 }, mk = (x, z, r, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat({ color: c, surf: 'wood', rough: .35 })); m.castShadow = true; L.addDyn(m, x, .05 + r, z); const b = { m, r, p: m.position, v: new V3(), hit: 0 }; B.push(b); return b; };
  const jack = mk(39.4, 3.4, .055, '#e8dcc0'); mk(40.1, 4.6, R, '#3a2014'); mk(38.5, 2.2, R, '#3a2014'); const mine = [0, 1, 2].map(i => mk(38.2 + i * .34, 18.4, R, '#8a4a22')); let held = null, charge = 0, wind = false;
  const ax = new V3(), q = new THREE.Quaternion();
  tick(dt => { for (const b of B) { if (b === held) continue; const s = b.v.length(); if (s < .01) { b.v.set(0, 0, 0); continue; } b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.max(0, 1 - (.55 * dt) / Math.max(.25, s) - .12 * dt)); ax.set(b.v.z, 0, -b.v.x).normalize(); b.m.quaternion.premultiply(q.setFromAxisAngle(ax, s * dt / b.r)); for (const [k, lo, hi] of [['x', lane.x0, lane.x1], ['z', lane.z0, lane.z1]]) if (b.p[k] < lo + b.r || b.p[k] > hi - b.r) { b.p[k] = clamp(b.p[k], lo + b.r, hi - b.r); b.v[k] *= -.45; if (s > .5) sfx('step_wood', { pos: b.p, vol: .7 }); } }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a === held || b === held) continue; ax.subVectors(b.p, a.p).setY(0); const d = ax.length(), r = a.r + b.r; if (d > r || d < 1e-4) continue; ax.multiplyScalar(1 / d); const u = a.v.dot(ax) - b.v.dot(ax), ma = a.r ** 3, mb = b.r ** 3; a.p.addScaledVector(ax, (d - r) * .5); b.p.addScaledVector(ax, (r - d) * .5); if (u > 0) { a.v.addScaledVector(ax, -1.7 * u * mb / (ma + mb)); b.v.addScaledVector(ax, 1.7 * u * ma / (ma + mb)); sfx('hit_shield', { pos: a.p, vol: clamp(u * .25, .1, .8), rate: 1.5 }); } } });
  const offer = () => mine.forEach(b => b.h = L.interact({ pos: b.p }, 'Pick up the ball', () => { mine.forEach(e => e.h?.remove()); held = b; anim(G.player, 'bow_low', { speed: 1.8 }); hint(); G.ui.hint('Hold {light}, let go to bowl', 6); }, { r: 1.5, once: true })); offer();
  tick(dt => { if (!held) return; const p = G.player, I = G.input; held.p.set(p.pos.x + Math.sin(p.yaw - .7) * .36, p.pos.y + .82 - charge * .25, p.pos.z + Math.cos(p.yaw - .7) * .36); if (G.mode !== 'play') return; if (I.down('light')) { charge = Math.min(1, charge + dt / 1.1); wind = true; } else if (wind) { const v = 2.2 + 6.2 * charge, y = p.cam?.viewYaw ?? p.yaw, b = held; p.yaw = y; anim(p, 'beckon', { speed: 1.4 }); b.p.set(p.pos.x + Math.sin(y) * .6, .05 + b.r, p.pos.z + Math.cos(y) * .6); b.p.x = clamp(b.p.x, lane.x0 + .2, lane.x1 - .2); b.v.set(Math.sin(y) * v, 0, Math.cos(y) * v); sfx('step_wood', { vol: .5, rate: .6 }); held = null; charge = 0; wind = false; (st().bowled = (st().bowled || 0) + 1); offer(); } });
  return { balls: B, jack, get held() { return held; } };
}

export const morning = [
  // ============================================================ 0. ORANGES. Thursday: a man in mail comes to the garden
  stage('oranges', {
    intro: true, date: 'Thursday 23 June 1541', at: [31.9, 1.32, 13.2, -2.2], look: -2.6, dress: 'house', sky: 'thursday', music: 'lima_morning', amb: 'court',
    setup(L) {
      const p = G.player; steps(L, 31.9, 13.2, -.7); unstep(); stepCol = G.world.addBox({ x: 31.9, y: 0, z: 13.2, w: .8, h: 1.32, d: .8, climb: false }); p.pos.y = 1.32; p.freeze?.(true);
      const r = N(L, 'rada', 'rada', [17, 0, 21, E], { weapon: '', offhand: '' }); r.nonCombat = true; N(L, 'page', 'page', [26.9, 0, -5.4, 0]).face(0); L.state.basket = basketOn(p);
    },
    async run(L) {
      const p = G.player, r = L.actor('rada'); await L.wait(1.2); bg(() => bark(L.actor('page'), S.barks.house[2], 4)); sfx('step_stone', { pos: r.pos }); L.objective('Someone is at the garden gate', r); await path(L, r, [[22.6, 21], [27.6, 18.6], [29.9, 15.4]], { speed: 1.5 }); r.face(p); p.face(r); G.ui.setObjective('', ''); G.ui.marker(null);
      await scene(L, () => shot([27.2, 1.55, 17.4], [31.2, 1.75, 13.7], 42, { to: [27.6, 1.6, 16.9], dur: 16 }), async () => { await L.say(...S.oranges.slice(0, 2)); close(r, { dist: 1.9, side: -.5 }); await L.say(...S.oranges.slice(2)); });
      const pick_ = await L.choice(S.choices.lima_orange); if (pick_ === 'ask') await scene(L, () => two(p, r), () => L.say(...reply(S, 'lima_orange', 'ask')));
      // down off the steps, and round the tree
      p.freeze(false); await pick(L, [[32.1, 2.45, 13.6, 2.2], [33.6, 1.9, 15.3, 1.9], [26.9, 1.95, 14.9, 1.9]], 'Pick', 'Pick some oranges', L.state.basket); r.moveTo(27.2, 17.6, { speed: 1.3, face: p.yaw }); await use(L, 'Give them to him', r, 'Give him the oranges', 2.2);
      r.face(p); p.face(r); anim(p, 'offer_book', { upper: true }); const b = L.state.basket; await L.wait(1); b.removeFromParent(); r.root.add(b); b.position.set(-.28, r.height * .5, .26);
      await scene(L, () => shot(() => [(p.pos.x + r.pos.x) / 2 + 1.9, 1.5, (p.pos.z + r.pos.z) / 2 + 1.3], () => [(p.pos.x + r.pos.x) / 2, 1.25, (p.pos.z + r.pos.z) / 2], 38, { dur: 8 }), async () => { if (pick_ !== 'ask') await L.say(...reply(S, 'lima_orange', 'give')); else await L.wait(2.4); });
      bg(() => path(L, r, [[24.6, 20.8]], { speed: 1.35 })); await L.until(() => r.pos.x < 25.4 || !r._go); await L.wait(.6); r.face(p);
      await scene(L, () => { shot([29.5, 1.5, 19.6], [24.6, 1.5, 20.8], 34, { to: [28.9, 1.5, 19.8], dur: 14 }); }, () => L.say(...S.oranges_gate)); r.face(-E); bg(() => path(L, r, [[22.4, 21], [14, 21]], { speed: 1.4 })); await L.wait(3.2); unstep();
    },
  }),
  // ============================================================ 1. BEFORE LIGHT. Bare feet on tile
  stage('dawn', {
    date: 'Sunday 26 June', at: [A.bed.x, F1, A.bed.z + .6, .6], dress: 'shirt', sky: 'dark', skyO: { deep: .3 }, music: null, amb: 'town',
    setup(L) {
      const c = P.candle({}); L.addDyn(c, -19.1, F1 + .76, -8.2); keep(G.fx.light(new V3(-18.8, F1 + 1.25, -8), { color: '#ffa04a', intensity: 9, range: 9, flicker: .4 }));
      N(L, 'page', 'page', [-2.3, F1, .4, -E]); N(L, 'sweeper', 'commoner_f', [3.4, 0, 47, PI], { name: 'An old woman', weapon: 'broom', human: { hair: { style: 'long', color: '#a8a49c' }, face: { age: .9 } } }).play?.('sweep', { loop: true }); L.actor('sweeper').nonCombat = true;
    },
    async run(L) {
      await L.wait(1); await use(L, 'Dress, in the dark', { x: W.chair.position.x, y: F1, z: W.chair.position.z }, 'Dress', 1.9); await L.fade(true, .5); sfx('page', { vol: .4, rate: .7 }); { const p = G.player; hero([p.pos.x, F1, p.pos.z, .4], 'bare'); G.player.resetCamera(.3, .1); } await L.wait(.5); await L.fade(false, .7);
      const p = G.player; L.objective('Go down. Wake nobody', { x: A.bedDoor.x, y: F1 + 1, z: A.bedDoor.z }); await L.until(() => p.pos.z > -3.1); p.moveScale = .62;
      // REMEMBER THIS SHOT: the lens on the tiles; an old man's feet; the gallery running away into blue
      p.setCameraMode('fixed', { pos: [-5.6, F1 + .2, .5], look: [-15, F1 + .75, -.5], track: .22, fov: 36, cut: true }); st().low = true; bare(true); let lap = 0; tick(dt => { if (!st().low) return false; if (p.speed > .3 && (lap += dt) > .62) { lap = 0; sfx('step_stone', { pos: p.pos, vol: .16, rate: .7 }); } });
      const pg = L.actor('page'); L.objective('', null); L.goal = pg; await L.until(() => p.pos.x > -5.9); st().low = false; bare(false); p.setCameraMode('follow', { cut: true }); p.resetCamera(E, .1); p.moveScale = .8; await L.until(() => near(p, pg, 2.6)); pg.face(p); p.face(pg);
      await scene(L, () => two(p, pg, { dist: 2.8 }), async () => { await L.say(...S.dawn_page); await L.say(...echoes('e', 'resc_nail')); }); pg.face(-E); bg(() => path(L, pg, [[-9, .2], [-15, .2]], { speed: 1.6 })); sfx('rooster', { vol: .35 });
      // the sun comes as he goes down
      bg(async () => { await L.until(() => p.pos.z > 9); G.sky.tween({ sunEl: 7, sunAz: 110, time: 6.4, sunI: 1.25, ambI: .95, stars: 0, zenith: '#2f6f90', mid: '#9ab8b4', horizon: '#ffd9a8', glow: '#ffc888', ambSky: '#98bcd4', ambGround: '#c8a888', aerial: '#d8c4ae' }, 14); G.audio.music('lima_morning', { fade: 6 }); });
      await go(L, 'Go to the gate', A.gate, 3.4); const w = L.actor('sweeper'); try { p.setCameraMode('vista', { hold: 7, ease: 3, dist: 9, look: { x: 0, y: 6, z: 128 }, fov: 62, height: 1.2 }); } catch (e) { } await L.wait(5.5); bark(w, '...', .1); await use(L, 'Speak with the old woman', w, 'Good morning', 2.6); w.anim.stop?.(.3); w.face(p); p.face(w); await scene(L, () => two(p, w, { dist: 3, side: -1 }), () => L.say(...S.old_woman)); w.play('sweep', { loop: true }); await L.wait(2.2);
    },
  }),
  // ============================================================ 2. THE GARDEN. A child, a king, a basket; a game under the wall
  stage('garden', {
    at: [22.9, F1, .2, 0], look: .35, dress: 'house', sky: 'garden', music: 'lima_morning', amb: 'court',
    async setup(L) {
      francisca(L, [26.9, 0, -5.7, .3]); N(L, 'sailor', 'sailor', [38.1, 0, 20.6, PI]); N(L, 'miller', 'settler', [40.6, 0, 20.9, PI], { name: 'The miller' }); N(L, 'petitioner', 'settler', [36.0, 0, 16.4, E], { name: 'A settler', human: { seed: 9, hat: 'hat_black' } }); alcantara(L, [10.9, F1, .2, PI]); N(L, 'page', 'page', [25.6, 0, 8.6, 0], { weapon: 'kero' });
      await chess(L, A.board.x, F1 + .775, A.board.z, { king: false }); st().bowls = bowls(L, () => { st().held = true; }); keep(G.fx.ambient('petals', { amount: .25, color: '#ffffff' })); keep(G.fx.ambient('motes', { amount: .35 })); st().bowled = 0; st().held = false;
    },
    async run(L) {
      const p = G.player, f = L.actor('francisca'), al = L.actor('alcantara'); bg(async () => { await L.wait(3); bark(L.actor('page'), S.barks.house[1], 5); });
      // optional: the cups in their niche
      optional(L, { x: A.niche.x, y: F1, z: A.niche.z + .5 }, 'The two cups', async () => { al.face(p); p.face({ x: A.niche.x + .4, z: -3 }); await scene(L, () => shot([6.6, F1 + 1.55, .9], [9.9, F1 + 1.35, -1], 40, { to: [7.1, F1 + 1.5, .6], dur: 18 }), () => L.say(...S.almagro_grave)); });
      // optional: bowls under the wall
      const s = L.actor('sailor'), pe = L.actor('petitioner'); optional(L, { x: 38.6, y: 0, z: 19.6 }, 'Bowl', async () => { s.face(p); await scene(L, () => two(p, s), () => L.say(...S.bowls)); G.ui.hint('The ball is where it lies', 4); }, 1.9);
      bg(async () => { await L.until(() => (st().bowled || 0) >= 1); await L.wait(3.5); if (G.mode === 'play') { s.face(p); await L.say(...echoes('e', 'gallo_verse')); } await L.until(() => st().bowled >= 2); await L.wait(3); pe.face(p); bark(s, 'Good.', 2); });
      optional(L, pe, 'Hear him', async () => { pe.face(p); p.face(pe); await scene(L, () => two(p, pe), async () => { await L.say(...S.petition.slice(0, 3)); await L.wait(1.4); await L.say(...S.petition.slice(3)); }); anim(pe, 'bow_low'); bg(() => path(L, pe, [[30.2, 20.6], [22.4, 21], [12, 22]])); }, 2);
      // Francisca with the king in her fist
      await use(L, 'Find Francisca', f, 'Francisca', 2.4); f.face(p); p.face(f); const k = P.chess_piece({ type: 'king', white: true }); k.scale.setScalar(1.3); hang(f, 'handR', k, 0, 0, .05);
      await scene(L, () => shot(() => [f.pos.x + 1.7, .95, f.pos.z + 1.5], () => [(f.pos.x * 2 + p.pos.x) / 3, .98, (f.pos.z * 2 + p.pos.z) / 3], 36, { dur: 14 }), () => L.say(...S.francisca_king)); k.removeFromParent(); hang(p, 'handL', k, 0, 0, .05); st().king = k;
      const b = basketOn(f); b.scale.setScalar(.62); b.position.set(0, f.height * .5, .26); f.follow(p, { dist: 1.1, side: .8, speed: 3.2 }); let talked = false; const talk = async () => { if (talked) return; talked = true; await L.say(...S.francisca_walk); await L.wait(5); await L.say(...echoes('e', 'cusco_maize')); };
      bg(async () => { await L.wait(2.5); await talk(); }); await pick(L, [[26.9, 1.85, 8.2, 2], [32.6, 1.9, 9.4, 2]], 'Pick', 'Fill the basket', b); await pick(L, [[A.fig.x - .9, 1.75, A.fig.z + 1.6, 2.4]], 'Pick a fig', 'The first figs, at the far end', b, 3);
      await L.until(() => talked); sfx('church_bell', { vol: .35 }); await L.wait(1); f.follow(null); f.follow(p, { dist: 1.3, speed: 3.4 });
      await go(L, 'Hear Mass at home. They have asked you not to go out', { x: 13.4, y: F1, z: -1.2 }, 2.6);
    },
  }),
  // ============================================================ 3. MASS. He kneels, and stays as long as he likes. The priest will not look at him
  stage('mass', {
    at: [15, F1, -6.2, PI], dress: 'house', sky: 'mass', skyO: { deep: .78 }, music: 'silence', amb: 'church',
    setup(L) {
      keep(G.fx.light(new V3(15.2, F1 + 2.3, -16), { color: '#ffb060', intensity: 13, range: 13, flicker: .25 })); keep(G.fx.ambient('motes', { amount: .5 })); N(L, 'friar', 'friar', [15.2, F1 + .18, -15.9, PI], { weapon: '' });
      const k = [francisca(L, [16.8, F1, -12.1, PI]), alcantara(L, [13.2, F1, -11.3, PI]), N(L, 'g1', 'settler', [18.1, F1, -10.2, PI], { human: { seed: 3, hat: null } }), N(L, 'g2', 'settler_f', [12, F1, -9.2, PI]), N(L, 'page', 'page', [17.3, F1, -8.4, PI], { human: { hat: null } })]; for (const a of k) a.play('kneel_pray', { loop: true });
      const w = 1.1, o = { pos: new V3(20.1, F1 + 5.2, -14.2), w, h: 3.2, len: 9, k: .8, face: new V3(1, 0, 0) }; try { keep(G.fx.shaft(o)); } catch (e) { }
    },
    async run(L) {
      const p = G.player, fr = L.actor('friar'); await use(L, 'Kneel', { x: 15.2, y: F1, z: -12.9 }, 'Kneel', 1.7); p.place(15.2, -12.55, PI, F1); p.freeze(true); p.play('kneel_pray', { loop: true });
      L.cutscene(true); shot([12.3, F1 + .9, -13.9], [15.5, F1 + 1.15, -12.9], 38, { to: [12.7, F1 + .95, -14.2], dur: 20 }); sfx('pray', { vol: .5 }); await L.wait(3); fr.face(0); await L.wait(1.3); sfx('bells', { vol: .25, rate: 1.4 }); shot([14.5, F1 + .75, -11.5], [15.3, F1 + 1.75, -16.4], 34, { to: [14.55, F1 + .8, -11.9], dur: 14 }); fr.face({ x: 18, z: -9 }); await L.say(...S.mass_home); fr.face(PI); await L.wait(3.5); L.cutscene(false);
      // his own time. Nothing tells him to get up
      p.freeze(true); p.setCameraMode('fixed', { pos: [15.2, F1 + 1.5, -7.2], look: [15.2, F1 + 1.7, -17], track: .05, fov: 44 }); let t = 0; G.ui.hint('Stay as long as you like. {interact}: rise', 7); await L.until(() => { t += G.dt; return t > 2.5 && (G.input.pressed('interact') || Math.hypot(G.input.move.x, G.input.move.y) > .5) || t > (G.test ? 6 : 90); }); G.input.consume('interact'); p.anim.stop(.5); p.freeze(false); await L.wait(1.2);
    },
  }),
];
