// II. THE STRAIT on film. Ultramarine, vermilion, a fire on the water. The sea level, so the camera is never quite still.
//   play_loading   stage 'embark', after the chapter card                 logs, horses, and men who built better boats (opening)
//   play_sails     stage 'sunset', in place of the eight-second vista     a fleet with suns on its sails, sailing into one (centrepiece). Needs nothing; hides ctx.hide
//   play_ashes     stage 'tumbes_ash', after S.the_name                   the same street; then the hills (closing, ends black)
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { scene, at } from '../game/cinema.js';
import { W, EMB, TUM, bake } from '../levels/puna_world.js';
import * as P from '../world/props.js';
const PI = Math.PI, gy = (x, z) => G.world.groundY(x, z), SUN = { reset: true, ...PRESETS.puna, sunAz: 232 };
let proto = null; const raft = spanish => { proto ||= {}; const k = spanish ? 's' : 'n'; if (!proto[k]) { const r = P.balsa_raft({ sail: true, spanish, cargo: true }); try { proto[k] = bake(r); } catch (e) { proto[k] = r; } } return proto[k].clone(); };
const others = C => { C.hide(G.actors.filter(a => a !== G.player)); if (G.player) C.hide(G.player); for (const h of [C.L.state?.R, ...(C.L.state?.F?.rafts || []), ...(C.L.state?.TR?.rafts || [])]) { const g = h?.g || h?.group; if (g?.isObject3D) C.hide(g); } if (C.a.hide) C.hide(C.a.hide); };
/** rafts that ride the swell in company. F.set(x,z) puts the leader down; they hold heading F.yaw at F.v */
function fleet(C, slots, x, z, yaw, v) {
  const F = { x, z, yaw, v, R: slots.map(([dx, ds, sp = true], i) => { const g = C.prop(raft(sp), 0, 0, yaw, 0); return { g, dx, ds, ph: i * 1.9 }; }), set(X, Z) { F.x = X; F.z = Z; }, pos(i) { return F.R[i].g; } };
  C.tick((dt, t) => { F.x += Math.sin(F.yaw) * F.v * dt; F.z += Math.cos(F.yaw) * F.v * dt; const c = Math.cos(F.yaw), s = Math.sin(F.yaw); for (const r of F.R) { r.g.position.set(F.x + c * r.dx + s * r.ds, 0.12 + 0.16 * Math.sin(t * 0.8 + r.ph), F.z - s * r.dx + c * r.ds); r.g.rotation.set(0.035 * Math.sin(t * 0.7 + r.ph), F.yaw + 0.04 * Math.sin(t * 0.3 + r.ph), 0.045 * Math.sin(t * 0.9 + r.ph * 2)); } }); return F;
}
const crewOn = (C, F, i, id, cast, x, z, yaw = 0, o = {}) => { const s = new THREE.Object3D(); s.position.set(x, 0.86, z); s.rotation.y = yaw; F.R[i].g.add(s); const a = C.cast(id, cast, 0, 0, F.yaw + yaw, { hold: null, off: null, anchor: s, y: 1, ...o }); a.noGravity = true; return a; };
// ================================================================ loading
export const play_loading = scene({
  id: 'loading', level: 'puna', len: 30, demo: { stage: 'embark' },
  setup(C) { C.sky({ ...SUN, sunEl: 15, sunI: 1.3, horizon: '#ffb45a', mid: '#c06a70', zenith: '#1c2a86' }); C.silence(0.6); C.amb('sea'); const E = W.sets.embark; C.E = E; C.pt = (n, i) => E?.at?.(n, i) || { x: EMB.x, z: EMB.z, yaw: 0 }; },
  async run(C) {
    const own = C.pt('own'), st = C.pt('start'), hm = C.pt('horses'), y = gy(st.x, st.z);
    // 1. Nine logs and some rope. Under the sail, nothing but light.
    await C.take({ from: [own.x - 13, 0.7, own.z - 17], to: [own.x - 9, 0.9, own.z - 18], look: [own.x + 1, 4.6, own.z], lens: 32, dur: 9, hand: 2, tag: 'logs' });
    // 2. A horse who has been asked to stand on that.
    await C.take({ from: [hm.x + 4.6, gy(hm.x + 4.6, hm.z - 4) + 1.3, hm.z - 4], to: [hm.x + 3.9, gy(hm.x + 4, hm.z - 4) + 1.35, hm.z - 4.4], look: [hm.x, gy(hm.x, hm.z) + 1.5, hm.z + 0.3], lens: 50, dur: 6, tag: 'the horse' });
    // 3. Up, to where the next land is a line somebody has drawn.
    C.music('beach', 4); await C.take({ from: [st.x + 3, y + 2.2, st.z + 7], to: [st.x + 6, y + 26, st.z + 22], look: [own.x, 2, own.z - 6], lookTo: [own.x + 20, 4, own.z - 150], lens: 30, dur: 14, ease: 'heavy', free: true, tag: 'the next land' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ suns
export const play_sails = scene({
  id: 'sails', level: 'puna', len: 50, demo: { stage: 'sunset' }, defaults: { x: EMB.x + 60, z: 10, yaw: PI + 0.35 },
  setup(C) {
    others(C); C.sky({ ...SUN, sunEl: 7.5, sunI: 1.25, bands: 0.9 }); C.silence(1); C.amb('sea');
    const F = C.F = fleet(C, [[0, 0], [15, 10, false], [-14, 16], [28, -8], [-29, 3, false], [8, 34], [-9, 46], [34, 28, false], [-38, 34], [20, 58], [-24, 66, false], [2, 76], [44, 64], [-50, 62]], C.a.x, C.a.z, C.a.yaw, 1.5);
    C.h = crewOn(C, F, 0, 'hero', 'pizarro', 1.5, 3.4, 0.25); C.r = crewOn(C, F, 0, 'ruiz', 'ruiz', -1.3, -4.4, 0); C.pad = crewOn(C, F, 1, 'pad', 'tallan', 1.4, -4.6, 0); C.f = crewOn(C, F, 0, 'feli', 'felipillo', -1.5, 1.6, -0.6, { stance: 'sit' }); crewOn(C, F, 2, 's2', 'rodelero', 1.3, 3, 0.4); crewOn(C, F, 3, 's3', 'tallan', -1.2, -4.5, 0); C.look(C.h, new THREE.Vector3(C.a.x + Math.sin(C.a.yaw) * 400, 3, C.a.z + Math.cos(C.a.yaw) * 400));
  },
  async run(C) {
    const F = C.F, q = (i, l, f, u) => ({ of: F.pos(i), off: [l, u, f] }), sun = [Math.sin(232 / 57.3), Math.cos(232 / 57.3)];
    // 1. Water. A sail comes into it with a face on, and the real one shining through.
    await C.take({ from: q(0, -sun[0] * 0 + 15, 15, 0.55), to: q(0, 12, 10, 0.7), look: q(0, 0, 0.5, 4.6), lens: 34, dur: 9, lag: 0.3, hand: 3, free: true, tag: 'a face' });
    // 2. He is not looking at the sails.
    await C.take({ from: q(0, 3.6, 5.5, 2.2), to: q(0, 3.3, 5.2, 2.25), look: C.h, lens: 70, dur: 6, lag: 0.12, hand: 1.6, dof: C.h, frame: [0.28, 0.08], free: true, tag: 'him' });
    // 3. The man at the oar, who made this, and his father before him.
    await C.take({ from: q(1, -2.6, -7.4, 1.5), to: q(1, -2.3, -7.6, 1.6), look: q(1, 0.6, 2, 3.4), lens: 32, dur: 7, lag: 0.12, hand: 1.6, free: true, tag: 'the oar' });
    // 4. Fourteen suns, sailing into the other one.
    C.skyTo({ sunEl: 3, sunI: 1.1 }, 18); C.sting('vista'); const b = F.R[0], X = F.x, Z = F.z, px = (d, s, h) => [X + sun[0] * d + sun[1] * s, h, Z + sun[1] * d - sun[0] * s]; void b;
    C.shot({ path: [px(-34, 18, 1.1), px(-52, 12, 7), px(-84, 2, 20), px(-118, -8, 31)], look: [px(40, 0, 5), px(60, 0, 2), px(90, 0, 0)], lens: 36, dur: 19, ease: 'heavy', free: true, hand: 1, tag: 'fourteen' }); await C.wait(19);
    // 5. How thin it is.
    await C.take({ from: [F.x + 4, 62, F.z + 4], to: [F.x + 2, 54, F.z - 6], look: [F.x, 0, F.z + 0.5], lookTo: [F.x - 4, 0, F.z - 12], lens: 42, dur: 8, free: true, roll: 20, rollTo: 26, tag: 'how thin' });
  },
  end(C) { C.a.onEnd?.(C); },
});
// ================================================================ ashes
export const play_ashes = scene({
  id: 'ashes', level: 'puna', len: 40, demo: { stage: 'tumbes_ash', args: { black: true } },
  setup(C) { C.silence(1); C.amb('rain'); const T = W.sets.ash; C.T = T; C.w = (x, z, u = 0) => { const q = T.W(x, z); return [q.x, gy(q.x, q.z) + u, q.z]; }; C.hide(G.actors.filter(a => a !== G.player)); const p = C.w(1.4, 40); C.h = G.player ? C.hero(p[0], p[2], T.yaw(PI)) : null; },
  async run(C) {
    const w = C.w, T = C.T, h = C.h;
    // 1. The same street, from the same place as the first time. He had been told about the colours.
    C.go(() => C.walk(h, ...[w(0.8, 24)].map(q => [q[0], q[2]])[0], { speed: 0.8 })); await C.take({ from: w(0.6, 62, 1.35), to: w(0.5, 57, 1.4), look: w(0, 0, 5.5), lens: 36, dur: 11, tag: 'the street' });
    // 2. What a child had.
    { const b = T.at?.('bird') || null, q = b ? [b.x, b.y ?? gy(b.x, b.z), b.z] : w(1, 30); await C.take({ from: [q[0] + 1.1, q[1] + 0.35, q[2] + 1.3], to: [q[0] + 0.9, q[1] + 0.3, q[2] + 1.05], look: [q[0], q[1] + 0.08, q[2]], lens: 62, dur: 6, free: true, dof: [q[0], q[1] + 0.1, q[2]], range: 0.8, tag: 'a red bird' }); }
    // 3. And the hills. Somewhere behind them is a man who has known for a year.
    C.music('lament', 5); const c = w(0, -2, 0); C.shot({ from: w(0, 30, 3), to: [c[0], TUM.y + 42, c[2] - 10], look: w(0, -10, 4), lookTo: [c[0] - 10, TUM.y + 58, c[2] + 420], lens: 30, dur: 21, ease: 'heavy', free: true, tag: 'the hills' }); await C.wait(17.5); await C.black(1, 3.5);
  },
  end(C) { C.a.onEnd?.(C); },
});
void clamp; void lerp; void smooth; void at;
