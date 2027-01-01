// LIMA, the floor. He is down; the voice he has been confessing to comes in from the door and sits lower than he ever sat; and then one stroke. Owner: level lima.
// Order, words and silences are the script's. Nothing is explained by the picture that the lines leave open: nobody in the room looks at him.
import * as THREE from 'three';
import { G, S, W, F1, F2, LINE, PI, V3, st, stage, N, bark, bg, anim, sfx, tick, keep, chess, clamp, damp, lerp, smooth, stroke, top, white, still, pulling, hang, reply, shot, bounce } from './lima_kit.js';
import { A } from './lima_world.js';
import { alcantara } from './lima_morning.js';
import { cook, beam } from './lima_noon.js';
import { mat } from '../render/materials.js';
const Z0 = LINE.z, v = new V3();
const bone = (a, n) => { const b = a.human.bones?.[n]; if (!b) return a.pos.clone().setY(a.pos.y + .3); b.updateWorldMatrix(true, false); return b.getWorldPosition(new V3()); };
/** the small load: a square of cloth with its corners drawn up over whatever it is */
function load() { const g = new THREE.Group(), c = mat({ color: '#b9a684', surf: 'cloth', rough: .95, double: true }), s = new THREE.Mesh(new THREE.SphereGeometry(.15, 26, 18), c), p = s.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), u = y / .15, pinch = Math.max(0, u - .25); const r = 1 + .07 * Math.sin(a * 7 + u * 3) * (.4 + pinch) - .75 * pinch; p.setXYZ(i, x * r * 1.15, y * .95 + pinch * .07, z * r * .95); } s.geometry.computeVertexNormals(); g.add(s); for (let i = 0; i < 4; i++) { const e = new THREE.Mesh(new THREE.ConeGeometry(.028, .12, 7), c), a = i * PI / 2 + .6; e.position.set(Math.cos(a) * .05, .17, Math.sin(a) * .05); e.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); g.add(e); } g.traverse(m => { m.castShadow = m.receiveShadow = true; }); return g; }
const visitor = (L, at) => { const a = N(L, 'visitor', 'atahualpa_captive', at, { name: '', weapon: '', offhand: '', human: { hat: null, outfit: [['unku', { pattern: 'plain', c: '#cdbb98', c2: '#a8926a', len: .34 }], ['yacolla', { c: '#a58d68', border: '#8a7450', len: .8 }]] } }); a.nonCombat = true; const b = load(), k = a.height / 1.7; hang(a, 'chest', b, 0, .02, -.2 * k); return a; };
const lie = (a, clip, yaw) => { a.nonCombat = true; if (yaw != null) a.yaw = yaw; a.play(clip, { hold: true }); a.anim.seek?.(9); a.human.update(.016); a.human.update(.016); a.sync(); still(a); };

export const floor = [
  stage('floor', {
    at: [.25, F2, Z0 - 3.7, 0], dress: 'armed', sky: 'noon', skyO: { deep: .55, exposure: 1.04 }, music: null, amb: 'silence', fadeIn: .01,
    async setup(L) {
      const p = G.player; p.freeze(true); p.ghost = true; st().line = stroke(L, { x: -LINE.half, z: Z0 }, { x: LINE.half, z: Z0 }, F2, { w: .035 }); st().line.set(1); st().board = await chess(L, A.board.x, F1 + .775, A.board.z); beam(1.15); bounce(.5, .9); keep(G.fx.ambient('motes', { amount: 1 }));
      // where his hand falls when he reaches: measured on whatever body he has today
      p.playRaw('die_cross', { hold: true }); const read = t => { p.anim.seek(t); for (let i = 0; i < 3; i++) p.human.update(.0001); p.root.updateMatrixWorld(true); const h = bone(p, 'handR'); return { x: h.x - p.pos.x, z: h.z - p.pos.z }; }; const a = read(5), b = read(6.1); st().hand = { a, b }; p.anim.stop?.(0);
      const put = (id, c, x, y, z, yaw, o = {}) => { const q = N(L, id, c, [x, y, z, yaw], { ...o }); q.nonCombat = true; q.anim.setStance('combat'); return q; };
      const men = [put('m1', 'chileno', -1.75, F2, Z0 - 1.35, 1.9, { human: { seed: 61 } }), put('m2', 'chileno_captain', 1.9, F2, Z0 - 1.7, -2.2, { human: { seed: 62 } }), put('m3', 'chileno', 2.7, F2, Z0 - 3.5, -1.4, { human: { seed: 63 } }), put('m4', 'chileno', -2.7, F2, Z0 - 3.3, 1.2, { human: { seed: 64 } }), put('rada', 'rada', -.92, F2, Z0 + 1.45, 2.9), put('m5', 'chileno', .95, F2, Z0 + 1.9, -2.9, { human: { seed: 65 } })];
      for (const m of men) { for (let i = 0; i < 20; i++) m.human.update(.05); } st().men = men;
      lie(put('narvaez', 'chileno', .62, F2, Z0 - .62, 0, { human: { seed: 77, hat: null }, weapon: '' }), 'death1', 2.2); lie(alcantara(L, [-1.2, F2, -23.6, 0]), 'death2', -1.1); lie(N(L, 'page', 'page', [-3.6, F2, -25.4, 0]), 'death1', .7); lie(N(L, 'page2', 'page', [3.4, F2, -25.7, 0], { human: { seed: 8, hat: null } }), 'death2', 2.4); lie(cook(L, [1.9, F2, -24.6, 0]), 'death1', -.6);
      for (const [x, z, s] of [[.1, Z0 - .7, .5], [-1.1, -23.3, .6], [2, -24.3, .5], [.25, Z0 - 2.6, .35], [.2, Z0 - 3.5, .45]]) G.fx.decal('blood', new V3(x, F2, z), { size: s, life: 9999 });
    },
    async run(L) {
      const p = G.player, { a: ha, b: hb } = st().hand, men = st().men, len = 1.12, z1 = Z0 + .4, hx = (ha.x + hb.x) / 2, X = -.12 - hx, zRest = z1 - ha.z; G.mode = 'play';
      // ---- down by stages. He still has him; less and less
      p.freeze(true); p.playRaw('death_kneel', { speed: .9, hold: true }); G.director.shot({ from: [1.5, F2 + 1.3, Z0 - 1.9], to: [1.25, F2 + .3, Z0 - 1.5], look: () => [p.pos.x, F2 + .75, p.pos.z], lookTo: () => [p.pos.x, F2 + .35, p.pos.z + .3], fov: 40, dur: 4.5 }); await L.wait(1.7);
      const zs = p.pos.z, xs = p.pos.x; let k = 0, idle = 0, t = 0, drag = 0, on = false; p.control = dt => { const m = Math.hypot(G.input.move.x, G.input.move.y) > .2 || G.input.down('light'), sp = lerp(.16, .035, smooth(0, .95, k)); t += dt; idle = m ? 0 : idle + dt; const go = m || idle > 9 || G.test?.auto; if (go) { k = clamp(k + sp * dt * (m ? 1 : .6) * (G.test ? 6 : 1)); if ((drag -= dt) < 0) { drag = lerp(.8, 1.9, k); sfx('climb', { vol: .3, rate: .5 }); } } if (go !== on) { on = go; } if (p.anim.clip !== 'crawl') p.playRaw('crawl', { loop: true, fade: .7 }); p.anim.setLocomotion?.(go ? lerp(.35, .1, k) : 0, 0, true); p.vel.set(0, 0, 0); p.pos.set(lerp(xs, X, smooth(0, 1, k)), F2, lerp(zs, zRest, k)); p.yaw = damp(p.yaw, 0, 3, dt); };
      await L.until(() => k > .42); bg(async () => { await L.say(...S.cry.map(l => [l[0], l[1], { ...l[2], walk: true }])); }); await L.until(() => k >= 1); await L.wait(1.4);
      p.control = () => { p.vel.set(0, 0, 0); p.pos.set(X, F2, zRest); p.yaw = 0; if (p.anim.clip !== 'die_cross') p.playRaw('die_cross', { hold: true, fade: .5 }); p.anim.seek(lerp(4.45, 4.55, .5 + .5 * Math.sin(G.time * 1.1))); }; await L.wait(1.2);

      // ================================================================ everything stops
      for (const m of men) still(m); G.audio.ambience('silence'); white(1, .18); await L.wait(1.1); const drop = new THREE.Mesh(new THREE.SphereGeometry(.011, 12, 10), mat({ color: '#8a0f16', rough: .15 })); drop.scale.y = 1.5; drop.castShadow = true; const mh = bone(men[1], 'handR'); L.addDyn(drop, mh.x - .1, F2 + .72, mh.z + .25);
      L.cutscene(true); G.ui.letterbox(true); const hd = () => bone(p, 'head'), H = hd(); shot([drop.position.x - .55, F2 + .62, drop.position.z + .5], [drop.position.x, F2 + .74, drop.position.z], 24, { to: [drop.position.x - .5, F2 + .63, drop.position.z + .46], dur: 9 }); white(0, 2.6); await L.wait(2.4); sfx('step_sand', { vol: .5, rate: .22 });
      shot([H.x + .62, F2 + .24, H.z + .72], [H.x, H.y - .01, H.z], 32, { to: [H.x + .56, F2 + .23, H.z + .66], dur: 30 }); await L.say(...S.reveal_voice.slice(0, 4)); await L.wait(.6); await L.say(S.reveal_voice[4]);
      // ---- the tiles. Bare feet
      const sit = { x: -.28, z: Z0 + 1.02 }, vis = visitor(L, [.1, F1 + .4, -16.6, PI]); vis.ghost = true; shot([H.x + .34, F2 + .075, H.z - .05], () => [lerp(vis.pos.x, sit.x, .3), F2 + .2, Math.min(vis.pos.z, Z0 + 4)], 34, { dur: 20 }); const arrive = L.guard(Promise.race([vis.moveTo(sit.x, sit.z, { speed: .92, stop: .12, face: PI }), L.wait(9)])); let fs = 0; const pat = tick(dt => { if (vis.speed > .2 && (fs -= dt) < 0) { fs = .66; sfx('step_stone', { pos: vis.pos, vol: .22, rate: .62 }); } }); await arrive; pat(); vis.place(sit.x, sit.z, PI, F2); await L.wait(1);
      // he sits down on the floor
      vis.anim.setStance('sit', { seat: .1 }); vis.human.expression?.('neutral'); const eye = () => bone(vis, 'head'), toHim = (d = 1.25, s = .32, h = .02, f = 30, dr = 30) => { const e = eye(); shot([e.x + s, e.y + h, e.z - d], [e.x, e.y + .03, e.z], f, { to: [e.x + s * .85, e.y + h, e.z - d * .92], dur: dr }); }, toMe = (f = 30) => { const q = hd(); shot([q.x - .5, F2 + .26, q.z + .74], [q.x, q.y, q.z], f, { to: [q.x - .46, F2 + .255, q.z + .68], dur: 30 }); }, both = () => { shot([1.62, F2 + .5, Z0 - .25], [-.25, F2 + .42, Z0 + .28], 40, { to: [1.5, F2 + .5, Z0 - .25], dur: 40 }); };
      both(); vis.anim.lookAt?.(() => hd()); await L.wait(2.6); { const e = eye(); shot([e.x + .2, e.y - .02, e.z - 1.15], [e.x, e.y + .03, e.z], 26, { to: [e.x + .13, e.y - .01, e.z - .8], dur: 11 }); } await L.wait(G.test ? 1 : 6.5);
      vis.name = 'Atahualpa'; await L.say(...S.reveal_name.slice(0, 2)); toMe(); await L.wait(1.2); await L.say(S.reveal_name[2]); toHim(1.1, .25); await L.say(S.reveal_name[3]); await L.wait(1.6);
      both(); await L.say(...S.reveal_why.slice(0, 1)); toHim(1.3, .4); await L.say(...S.reveal_why.slice(1)); await L.wait(.8);
      toMe(28); await L.say(...S.reveal_absolve.slice(0, 1)); toHim(1.15, -.34); await L.say(S.reveal_absolve[1]); toMe(26); await L.say(S.reveal_absolve[2]); toHim(1.0, .22, 0, 28); await L.say(...S.reveal_absolve.slice(3)); await L.wait(1);
      both(); await L.say(...S.who_called); await L.wait(1); toHim(.95, .16, 0, 28); await L.say(...S.third_piece);
      const pick = await L.choice(S.choices.lima_piece), ans = reply(S, 'lima_piece', pick); toMe(26); await L.wait(.8); await L.say(ans[0]); toHim(1.05, .28); await L.say(...ans.slice(1)); await L.wait(1.2);
      // he is no longer talking to Atahualpa, and Atahualpa sees that, and looks down
      { const q = hd(); shot([q.x + .05, F2 + .2, q.z + .62], [q.x, q.y + .01, q.z], 26, { to: [q.x + .04, F2 + .19, q.z + .52], dur: 26 }); } await L.say(S.contrition[0]); vis.anim.lookAt?.(new V3(vis.pos.x, F2, vis.pos.z - .5)); toHim(1.15, .3); await L.wait(1.4); await L.say(S.contrition[1]); await L.wait(1);
      // he gets up, lifts his load; on his way he passes the board. We hear it. We do not see which
      toMe(28); vis.anim.setStance('relaxed'); vis.anim.lookAt?.(null); await L.wait(2); const wood = { x: A.board.x, y: F1 + .8, z: A.board.z }; for (let i = 0; i < 6; i++) { sfx('step_stone', { vol: .2 - i * .022, rate: .62 }); await L.wait(.62); } vis.remove(); await L.wait(1.4); sfx('step_wood', { pos: wood, vol: .8, rate: 1.7 }); await L.wait(1.6); await L.say(...S.the_move); await L.wait(1.4);

      // ================================================================ the last input
      // the room's noise comes back, very far away
      G.ui.letterbox(false); const far = tick(dt => { if ((fs -= dt) < 0) { fs = 2.5 + L.rng() * 3; sfx(L.rng() < .5 ? 'crowd_panic' : 'step_stone', { vol: .05, rate: .7 }); } }); const fin = stroke(L, { x: -.12, z: z1 }, { x: -.12, z: z1 - len }, F2 + .004, { w: .03, kind: 'finger' }); const white_ = G.fx.decal; void white_;
      drop.removeFromParent(); top(3.15, { from: [0, F2 + 3.3, Z0 - .5], look: [0, F2, Z0 - .2], dur: 3, fov: 44 }); L.cutscene(false); G.director.shot({ from: [0, F2 + 3.35, Z0 - .52], to: [0, F2 + 3.1, Z0 - .5], look: [0, F2, Z0 - .2], fov: 46, dur: 40, handheld: 0 }); G.ui.letterbox(false); G.mode = 'play'; G.input.clear(); let d = 0, wait = 0, asked = false, told = false, touch = false;
      p.control = dt => { const pull = d < 1 && (pulling() || (G.test?.auto && wait > 1.5)); if (pull) { d = clamp(d + dt / (touch ? 2.6 : 3.2)); if (!touch) { touch = true; sfx('step_sand', { vol: .5, rate: .4 }); } if ((drag -= dt) < 0) { drag = .22; sfx('step_sand', { vol: .22, rate: .38 }); const q = fin.at(d); G.fx.burst('dust', q, { n: 1, size: .22, color: '#f8f4ea' }); } wait = 0; } else wait += dt; fin.set(d); const tt = lerp(5, 6.1, d); p.vel.set(0, 0, 0); if (p.anim.clip !== 'die_cross') p.playRaw('die_cross', { hold: true }); p.anim.seek(tt); const hz = lerp(ha.z, hb.z, d), hxn = lerp(ha.x, hb.x, d); p.pos.set(-.12 - hxn, F2, z1 - len * d - hz); p.yaw = 0; };
      bg(async () => { await L.until(() => wait > 7 || touch); if (!touch) { told = true; G.ui.hint('Pull down', 6); } await L.until(() => wait > 20 || d >= 1); if (d <= 0 && !asked) { asked = true; await L.say(...S.morning.map(l => [l[0] === 'atahualpa_captive' ? 'voice' : l[0], l[1], { ...l[2], walk: true }])); } });
      await L.until(() => d >= 1); void told; far(); const ps = p.pos.clone(); let q = 0; p.control = dt => { q += dt; p.vel.set(0, 0, 0); p.pos.copy(ps); p.yaw = 0; if (p.anim.clip !== 'die_cross') p.playRaw('die_cross', { hold: true }); const s = q < 1.1 ? 6.1 : lerp(7.7, 9.9, smooth(0, 3.4, q - 1.1)); p.anim.seek(s); };
      // he lowers his face to it
      await L.wait(8.2); await L.fade(true, .05); G.audio.music(null, { fade: 0 }); await L.wait(3); await L.say(...S.last_word); await L.wait(3.5); p.control = null; L.unlock('lima'); L.unlock('measure'); L.unlock('struck2'); L.unlock('world_turned'); st().done = true;
    }, out: 'cut',
  }),
];
