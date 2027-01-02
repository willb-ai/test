// V. SANTIAGO!  The day: the long white wait, the procession, the book, half an hour, and the dusk. Second half of cajamarca.js.
import * as THREE from 'three';
import { G, dampAngle, wrapPi } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { reply, echo } from '../data/script/index.js';
import * as P from '../world/props.js';
import * as I from '../world/inca.js';
import { play_procession, play_silence, play_gun, play_fall, play_table, kyrie, KEEP } from '../cinema/cajamarca.js';
import * as CW from './cajamarca_world.js';
import { W, F } from './cajamarca_world.js';
import { carry } from '../world/standards.js';
import { createLitterfall, LEFT } from '../game/plaza_sim_fx.js';
import { mat } from '../render/materials.js';
import { makeSquare, shade } from './cajamarca_crowd.js';
import { S, PI, auto, begin, later, tick, inter, onEv, dyn, light, fire, npc, horse, animal, say, scene, unlock, shot, goal, bark, hold, vista, follow, camp, men, grid, installBot } from './cajamarca_kit.js';

const DAY = { ...PRESETS.cajamarca_noon }, R = () => Math.random(), q = () => [0.42, 1, 1.3][G.quality] ?? 1, N = n => Math.max(1, Math.round(n * q()));
const door = (tag, i) => W.A[tag + '.door'][i];
const fadeIn = fresh => { if (!fresh) G.ui.fade(false, 1.2); };
// The gap between the two foremost bearers on the inner pole. Travel there
// under normal collision resolution, then put both hands on the moving shaft.
function takePole(p, litter) {
  const grip = { at: new THREE.Vector3(), effort: 0 };
  let clip;
  function reach(dt) {
    const dx = grip.at.x - p.pos.x, dz = grip.at.z + .52 - p.pos.z;
    const d = Math.hypot(dx, dz), speed = Math.min(3.7, d * 11);
    p.vel.set(dx, 0, dz).setLength(speed);
    p.speed = speed;
    p.yaw = dampAngle(p.yaw, d > .55 ? Math.atan2(dx, dz) : PI, 15, dt);
    p.anim.setLocomotion(clip ? 0 : speed);
  }
  function release() {
    if (p.control === reach) { p.control = null; p.stop(); p.anim.setLocomotion(0); }
    if (clip) { clip.stop(.25); clip = null; }
  }
  later(release);
  return {
    canPull() {
      if (p.state !== 'move' || (p.control && p.control !== reach)) { release(); return false; }
      litter.localToWorld(grip.at.set(1.05, litter.userData.poleY, 4.55));
      p.control = reach;
      if (!clip?.active) {
        if (Math.hypot(grip.at.x - p.pos.x, grip.at.z + .52 - p.pos.z) > .12 || Math.abs(wrapPi(p.yaw - PI)) > .2) return false;
        clip = p.playRaw('heave', { prop: grip });
      }
      return true;
    },
    strain(u, held) { grip.effort = u; if (!held) release(); },
    release,
  };
}
/** where he chose to wait: his lodging, or the hall with the horse (the witnesses disagree) */
const stand = () => { const hall = G.progress.choices?.caja_stand === 'hall', d = hall ? door('N', 1) : door('P', 0), nx = Math.sin(d.yaw), nz = Math.cos(d.yaw); return { hall, d, nx, nz, in: { x: d.x - nx * 2.6, z: d.z - nz * 2.6 }, out: { x: d.x + nx * 3, z: d.z + nz * 3 }, yaw: d.yaw, tag: hall ? 'N' : 'P' }; };
/** keep him behind the doors: he asked them to stay out of sight */
function hidden(L, tag) { tick(L, () => { const p = G.player, ds = W.A[tag + '.door']; let b = ds[0], bd = 1e9; for (const d of ds) { const dd = Math.hypot(p.pos.x - d.x, p.pos.z - d.z); if (dd < bd) { bd = dd; b = d; } } const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw), dep = (p.pos.x - b.x) * nx + (p.pos.z - b.z) * nz; if (dep > -0.9 && bd < 30) { p.pos.x -= nx * (dep + 0.9); p.pos.z -= nz * (dep + 0.9); } }); }
/** the king's standard, and the man who will not put it down. One in the level */
function ensign(L, x, z, yaw) { const m = npc(L, 'ensign', 'rodelero', x, z, yaw, { weapon: null, offhand: null }); try { carry(m.human, 'R', { kind: 'plusultra' }); } catch (e) { console.warn('ensign', e.message); } return m; }
/** what is left on the ground. Cloth, hide, feathers, a little gold: thick where they stood round him, a drift of it toward the gate, and at the wall a tide line. One headdress by itself on the bare stone. Returns a disposer */
function aftermath() {
  const k = [0.5, 1, 1.6][G.quality] ?? 1, n = v => v * k | 0, X = createLitterfall({ cloak: n(330), rag: n(260), sandal: n(560), feather: n(330), standard: n(26), disc: n(44) }, { shadows: G.quality > 0, fine: G.quality > 0 }); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => (r() + r() + r() - 1.5) / 1.5;
  const a = W.A, bx = a.breach?.x ?? 108, bz = a.breach?.z ?? -49, WOOL = ['#5a1620', '#6b5436', '#9c9078', '#4a1018', '#7d6d52', '#a39a84', '#1f2f4f', '#26395f', '#1f2f4f'], PL_ = ['#7c1a20', '#b08a34', '#1f5a44', '#24406c', '#a9a08a', '#221d20'], pick = l => l[r() * l.length | 0];
  // A bearer’s mantle and one sandal. Reserve their places before filling the pools.
  X.put('cloak', -5.02, F + .015, 2.84, -.38, '#182d54', .93);
  X.put('sandal', -5.62, F + .016, 3.59, .85, '#462819');
  const one = (x, z) => { if ((x + 5.4) ** 2 + (z - 3.2) ** 2 < 2.6 || (x + 11.6) ** 2 + (z - 7.6) ** 2 < 2) return; const q = r(), kind = q < 0.25 ? 'cloak' : q < 0.42 ? 'rag' : q < 0.74 ? 'sandal' : q < 0.955 ? 'feather' : q < 0.975 ? 'standard' : 'disc', y = F + 0.03; X.put(kind, x, y, z, r() * 6.283, kind === 'sandal' ? '#4a3220' : kind === 'feather' ? pick(PL_) : kind === 'disc' ? (r() < 0.4 ? '#b9b6ae' : '#c8913a') : kind === 'standard' ? '#6a1620' : pick(WOOL), 0.85 + r() * 0.4); if (kind === 'sandal' && r() < 0.3) X.put('sandal', x + 0.2, y, z + 0.22, r() * 6.283, '#4a3220', 1); };
  for (let i = 0, N_ = n(520); i < N_; i++) { const t = r() * 6.283, d = 3.5 + 15 * r() ** 1.7; one(1 + Math.cos(t) * d * 1.25, Math.sin(t) * d); }                    // round him: they did not leave
  for (let i = 0, N_ = n(360); i < N_; i++) { const u = r() ** 0.7; one(14 + u * 82, 2 + u * 14 + g() * (26 - 17 * u)); }                                     // toward the gate
  for (let i = 0, N_ = n(430); i < N_; i++) { const d = 14 * r() ** 1.8, w = g() * 13, c = Math.cos(a.breach?.yaw || 0), v = -Math.sin(a.breach?.yaw || 0); one(bx - 1.5 - d * 0.9 + w * c, bz + d * 0.45 + w * v); }   // the wall
  for (let i = 0, N_ = n(240); i < N_; i++) one(-62 + r() * 160, (r() - 0.5) * 92);                                                                          // and everywhere, one thing at a time
  // the headdress of somebody whose name nobody wrote down
  const c = new THREE.Group(), T = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; c.add(o); return o; }, wool = mat({ color: '#3a0d14', surf: 'cloth', rough: .95 }), gold = mat({ color: '#b98a3a', metal: 'gold', rough: .45 }), pl = mat({ color: '#a79c86', surf: 'cloth', rough: .9, double: true }), dk = mat({ color: '#241d1c', surf: 'cloth', rough: .9, double: true });
  for (const [i, h] of [-0.018, 0, 0.018].entries()) T(new THREE.Mesh(new THREE.TorusGeometry(0.097 - i * 0.001, 0.0105, 7, 40).rotateX(PI / 2), wool), 0, h, 0); T(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.109, 0.026, 36, 1, true, -1.2, 2.4), Object.assign(gold, { side: THREE.DoubleSide })), 0, 0, 0.001); T(new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 10, 0, 6.3, 0, 1.1).rotateX(PI / 2), gold), 0, 0.025, 0.088); { const f = LEFT.feather(true); for (const [q, m, w] of [[-0.22, dk, 0.85], [0.03, pl, 1], [0.27, dk, 0.8]]) { const o = T(new THREE.Mesh(f, m), q * 0.13, 0.02 + 0.17 * w, 0.092, -PI / 2, 0, 0); o.rotation.set(-PI / 2 + 0.12, 0, q, 'ZXY'); o.scale.setScalar(w); } }
  const p = new THREE.Group(); c.rotation.set(-1.32, 0, 0.1); c.position.y = 0.105; p.add(c); p.position.set(-5.4, F + 0.02, 3.2); p.rotation.y = 2.3; p.scale.setScalar(1.15); p.name = 'headdress'; G.scene.add(p);
  return () => { X.dispose(); G.scene.remove(p); p.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } }); for (const m of [wool, gold, pl, dk]) m.dispose(); };
}
/** the ranks behind the doors */
function ranks(tag, anim = 'idle', n = 5, seed = 2) { const out = []; (W.A[tag + '.hide'] || []).forEach((h, i) => { const nx = Math.sin(h.yaw), nz = Math.cos(h.yaw); for (let k = 0; k < n; k++) out.push({ x: h.x - nx * (1.5 + (k % 3) * 1.3) + nz * ((k / 3 | 0) * 1.4 - 0.7 + (i % 2) * 0.4), z: h.z - nz * (1.5 + (k % 3) * 1.3) - nx * ((k / 3 | 0) * 1.4 - 0.7), yaw: h.yaw + (R() - 0.5) * 0.5 }); }); return men(out, anim, { seed }); }
function riders(tag, seed) { try { return G.crowd.add({ kind: 'horseman', positions: (W.A[tag + '.hide'] || []).flatMap((h, i) => [0, 1].map(k => ({ x: h.x - Math.sin(h.yaw) * (6 + k * 3.4) + Math.cos(h.yaw) * (k ? 1.2 : -1.2), z: h.z - Math.cos(h.yaw) * (6 + k * 3.4) - Math.sin(h.yaw) * (k ? 1.2 : -1.2), yaw: h.yaw }))), ground: () => F, seed }); } catch (e) { console.warn(e.message); return null; } }
/** his face, level, from where a man would have to stand to be looked at */
const _h = new THREE.Vector3();
function face(L, a, dist, side, dy, fov, dur) { let h = null; try { h = a.human.headPos(_h); } catch (e) { /* */ } const x = h?.x ?? a.pos.x, y = h?.y ?? a.pos.y + 1.2, z = h?.z ?? a.pos.z; shot(L, { from: [x - dist, y + dy, z + side], to: [x - dist * 0.86, y + dy, z + side * 0.8], look: [x, y - 0.06, z], fov, dur }); }

export const REST = [
  // ================================================================ V. the wait. Hours compressed: the sun crawling over an empty, colossal square.
  {
    id: 'wait',
    async enter(L, { fresh }) {
      installBot(); const st = stand();
      const p = begin(L, fresh, { sky: { ...DAY, sunAz: 96, sunEl: 30 }, x: -121, z: -52, yaw: PI / 2, y: F, music: null, amb: 'plaza', inside: 'day' });
      const Z = L.state.z = { camp: camp(L, { lit: false }) };
      ranks('P', 'idle', 5, 2); ranks('N', 'idle', 3, 3); riders('N', 4); riders('S', 5); G.fx.ambient?.('motes', { amount: 0.6 });
      Z.rod = npc(L, 'rodelero', 'rodelero', -116.6, -45.6, 1.2); Z.her = npc(L, 'hernando', 'hernando', -124.5, -57, 0.6); Z.val = npc(L, 'valverde', 'valverde', -124, -60.9, 1.9); npc(L, 'juan', 'juan', -122.8, -70, 1.9);
      ensign(L, -130.6, -52.4, 1.5); Z.boy = npc(L, 'page', 'page', -134.2, -77.5, -PI / 2); try { G.fx.decal('spill', { x: -133.9, y: F + 0.02, z: -77.4 }, { size: 0.9, color: '#3a2a20', life: 1e6, alpha: 0.55 }); } catch (e) { /* */ }
      Z.dog = animal(L, 'dog', 'dog', 70, -52, -2); fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, slit = { x: -116.4, y: F, z: -64 }; hidden(L, 'P');
      const lapse = async (az, el, cam, dur = 11, mid) => scene(L, async () => { const D = auto() ? 0.25 : dur; shot(L, { ...cam, dur: D + 3 }); mid?.(); await L.guard(G.sky.tween({ sunAz: az, sunEl: el }, D)); await L.wait(1.5); });
      const watch = async () => { goal(L, 'Wait', slit, [], 'Watch the square from the door'); await L.useOnce(slit, 'Watch the square', { r: 2.6 }); G.ui.setObjective(''); G.ui.marker(null); };
      let n1 = false; tick(L, () => { if (!n1 && Math.hypot(p.pos.x - Z.rod.pos.x, p.pos.z - Z.rod.pos.z) < 5) { n1 = true; say(L, S.wait_noon, { walk: true }).catch(() => { }); return false; } });
      // the boy: a dark patch on the floor. Stand in front of him so nobody sees. Optional.
      inter(L, Z.boy, 'Stand in front of him', async () => { await say(L, S.wait_boy, { walk: true }); Z.boy.moveTo(-116.8, -80.4, { speed: 1.3, face: PI / 2 }); }, { r: 2.6 });
      await watch();
      await lapse(96, 76, { from: [-113.4, 1.7, -63.2], to: [-113.2, 1.8, -63.6], look: [60, 12, -16], fov: 44 }, 11, () => { Z.dog.moveTo(20, 58, { speed: 5.5 }); G.audio.sfx('dog', { vol: 0.25 }); });
      bark(Z.rod, S.barks.wait[0], 3); await L.wait(3.5); bark(L.actor('juan'), S.barks.wait[1], 3);
      // the message: a courtesy asked on behalf of frightened people
      const d1 = door('P', 1), mar = Z.mar = npc(L, 'martinillo', 'martinillo', d1.x + 4, d1.z, -PI / 2); Promise.resolve(mar.moveTo(d1.x - 3.4, d1.z, { speed: 2.4 })).then(() => mar.removed || mar.moveTo(-121.4, -61.6, { speed: 2.2, face: PI }), () => { });
      G.ui.setObjective('The interpreter is back'); G.ui.marker(mar); { let t0 = 0; await L.until(() => mar.pos.x < -117 || (t0 += G.dt) > 9); } goal(L, 'The interpreter is back', mar); await L.until(() => Math.hypot(p.pos.x - mar.pos.x, p.pos.z - mar.pos.z) < 3.4);
      await scene(L, async () => { mar.stop?.(); mar.place(-120.6, -61.9, PI, F); p.place(-120.9, -64.2, 0, F); shot(L, { from: [-127.2, 1.55, -64.9], to: [-126.5, 1.55, -64.5], look: [-122, 1.35, -61.6], fov: 46, dur: 30 }); await say(L, S.wait_hide); }); mar.moveTo(-123.6, -58.6, { speed: 1.4, face: PI });
      await watch();
      await lapse(262, 58, { from: [-96, 46, 96], to: [-92, 44, 92], look: [30, 0, -14], fov: 40 }, 12, () => { Z.dog.place(-40, -70, 1.2, F); Z.dog.moveTo(-10, -30, { speed: 3 }); });
      bark(Z.rod, S.barks.wait[2], 3);
      goal(L, 'Hernando', Z.her); await L.until(() => Math.hypot(p.pos.x - Z.her.pos.x, p.pos.z - Z.her.pos.z) < 3.2);
      await scene(L, async () => { Z.her.place(-121.2, -62.1, PI, F); p.place(-120.7, -64.3, 0, F); shot(L, { from: [-126.6, 1.6, -66], to: [-126, 1.6, -65.6], look: [-120.8, 1.45, -63], fov: 34, dur: 30 }); await say(L, S.wait_message); });
      await watch(); G.audio.sfx('pututu', { vol: 0.25 });
      await lapse(265, 29, { from: [-70, 2.2, 3], to: [-60, 2.6, 3], look: [119, 14, 14], fov: 36 }, 12);
      await L.fade(true, 1.2);
    },
  },
  // ================================================================ VI. the procession, and the book
  {
    id: 'procession',
    async enter(L, { fresh }) {
      installBot(); const st = stand(), C = G.progress.choices || {};
      const p = begin(L, fresh, { sky: { ...DAY, sunAz: 265, sunEl: 29, dust: 0.1, shafts: 0.2 }, x: st.in.x, z: st.in.z, yaw: st.yaw, y: F, music: null, amb: 'plaza', inside: 'dayx' });
      const Z = L.state.z = { camp: camp(L, { lit: false }), st };
      ranks('P', 'ready', 5, 2); ranks('N', 'ready', 3, 3); riders('N', 4); riders('S', 5);
      Z.val = npc(L, 'valverde', 'valverde', st.in.x - st.nx * 0.6 + st.nz * 2.5, st.in.z - st.nz * 0.6 - st.nx * 2.5, st.yaw); Z.mar = npc(L, 'martinillo', 'martinillo', st.in.x - st.nx * 0.9 - st.nz * 2.5, st.in.z - st.nz * 0.9 + st.nx * 2.5, st.yaw);
      if (C.caja_guns === 'hall') { const d = door('S', 0); dyn(L, P.falconet({}), d.x - Math.sin(d.yaw) * 1.5, d.z - Math.cos(d.yaw) * 1.5, d.yaw); npc(L, 'candia', 'candia', d.x - Math.sin(d.yaw) * 2.5 + 1.2, d.z - Math.cos(d.yaw) * 2.5, d.yaw); } else npc(L, 'candia', 'candia', W.A.usnuTop.x + 2, W.A.usnuTop.z - 2, -PI / 2, { y: W.A.usnuTop.y, stance: 'crouch' });
      Z.lit = makeSquare(L); Z.crowd = Z.lit.crowd; fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, st = Z.st, a = W.A, V = Z.val, M = Z.mar, land = { x: st.in.x, z: st.in.z, yaw: st.yaw, y: F };
      hidden(L, st.tag); G.ui.setObjective(''); G.ui.marker(null); G.cajVia = [];
      // AWE. Singing, far off, in thousands; then the square has filled like a lock, and he has asked where he is to lodge.
      await play_procession(L, { land, hide: [V, M], sq: Z.lit });
      unlock(L, 'procession'); unlock(L, 'litter'); const lit = Z.lit;
      // He said: let me speak to him first. It is the player who lets him.
      vista({ look: { x: 1, y: 4, z: 0 }, fov: 34, pitch: -0.03, pace: 2.2 }); goal(L, 'He asked to speak to him first', V); V.face(p); await L.wait(3);
      await L.useOnce(V, 'Let him go', { r: 3.4 }); G.ui.setObjective(''); G.ui.marker(null);
      // THE BOOK. Two backs and one litter.
      const lane = Z.crowd.lane([[-100, 3.5], [-9, 3.5]], 6);
      await scene(L, async () => {
        V.place(-30, 3.2, PI / 2, F); M.place(-32.4, 4.6, PI / 2, F); V.moveTo(a.valverde.x, a.valverde.z, { speed: 1.5, face: PI / 2 }); M.moveTo(a.valverde.x - 1.8, a.valverde.z + 1.5, { speed: 1.5, face: PI / 2 });
        shot(L, { from: [-40, 1.75, 4.4], to: [-13, 1.8, 4.3], look: [1, 3.3, 0], fov: 38, dur: auto() ? 0.3 : 17, ease: 'linear' }); await L.wait(17);
        shot(L, { from: [-12.6, 1.7, 6.4], to: [-11.4, 1.75, 6.1], look: [0.6, 2.9, 0.6], fov: 36, dur: 40 }); await say(L, S.book_1, { own: true });
        await say(L, S.book_2, { own: true });
        // he takes it shut, strikes the helping arm away, opens it himself, and looks
        V.play?.('offer_book'); await L.wait(1.6); lit.ata.human?.equip?.('R', 'breviary'); V.human?.equip?.('L', null); V.play?.('hit'); G.audio.sfx('page', { vol: 0.8 });
        face(L, lit.ata, 2.3, 0.75, -0.12, 30, 12); lit.ata.play?.('read'); await L.wait(6);
        shot(L, { from: [-9.4, 1.5, 1.2], to: [-9.0, 1.55, 1.6], look: [1, 3.1, 0.2], fov: 34, dur: 30 }); await say(L, S.book_3, { own: true });
        // thrown, not in rage: as one returns a thing. Open, face down, five paces off.
        lit.ata.play?.('throw_book'); await L.wait(0.7); lit.ata.human?.equip?.('R', null); G.audio.sfx('page', { vol: 1, rate: 0.7 }); const bk = P.book({ open: true }); bk.rotation.z = PI; dyn(L, bk, -8.6, 5.3, 0.7, F + 0.09); Z.book = true;
        shot(L, { from: [-10.3, 0.42, 6.3], to: [-10.2, 0.5, 6.2], look: [-5.6, 1.1, 3.7], fov: 34, dur: 6 }); await L.wait(3.5);
        face(L, lit.ata, 1.9, -0.55, -0.02, 27, 14); await say(L, S.book_4, { own: true });
        V.moveTo(st.out.x, st.out.z, { speed: 5.6 }); M.moveTo(st.out.x + 2, st.out.z + 2, { speed: 5.2 });
        shot(L, { from: [st.in.x, 1.7, st.in.z], look: () => [V.pos.x, 1.5, V.pos.z], fov: 30, dur: 30 }); await L.wait(2.5); await say(L, S.salid);
      });
      lane.close?.(); unlock(L, 'book');
      // the held silence, and the strings under it. ONE BREATH. Then he says it, not loudly, and the gun goes.
      await play_silence(L, { sq: Z.lit, hall: st.tag, book: true, bookAt: { x: -8.6, z: 5.3 }, hide: [V, M, L.actor('candia')], land });
      follow(); p.resetCamera?.(st.yaw); G.timeScale = auto() ? 1 : 0.6; goal(L, 'Give the word', null);
      await L.useOnce(p, 'Santiago', { r: 3 }); G.timeScale = 1; G.ui.setObjective('');
      await say(L, S.santiago, { walk: true });
    },
  },
  // ================================================================ VII. half an hour
  {
    id: 'storm',
    async enter(L, { fresh }) {
      installBot(); const st = stand(), at = { x: st.d.x + st.nx * 12, z: st.d.z + st.nz * 12, y: F }; at.yaw = Math.atan2(1 - at.x, -at.z);
      const p = begin(L, fresh, { sky: { ...DAY, sunAz: 266, sunEl: 36, ambI: 1.1, dust: 0.2, dustH: 9, shafts: 0.3 }, x: at.x, z: at.z, yaw: at.yaw, y: F, amb: null, inside: 'day' });
      const Z = L.state.z = { st, at }; Z.lit = makeSquare(L); Z.crowd = Z.lit.crowd; Z.crowd.stand(); try { p.human?.equip?.('L', 'adarga'); } catch (e) { /* */ }
    },
    /** half an hour, from the moment he is out of the door: everyone who is in it */
    loose(L) {
      const Z = L.state.z, { st, at } = Z, p = G.player, C = G.progress.choices || {};
      G.pipeline.duotone?.({ keep: KEEP, amount: 1, dur: 0.4 }); if (Z.crowd.sim.phase !== 'signal') Z.crowd.panic(C.caja_horse === 'ends' ? 12 : 9);   // the horse, the way he settled it in the night: from both ends first, and the press is already tighter
      // he cannot run through people: he goes at the pace of the press, and it carries him a little
      tick(L, () => { if (G.player !== p) return false; const f = Z.crowd.sim.flowAt(p.pos.x, p.pos.z), busy = G.mode === 'play' && !Z.open; p.speedCap = busy ? 1.7 + 5.2 * f.slow : null; if (busy && f.density > .4) { const k = Math.min(1, f.density * .25) * G.dt * 1.6; p.vel.x += f.vx * k; p.vel.z += f.vz * k; } }); later(() => { p.speedCap = null; });
      // twenty foot at his back
      Z.foot = [0, 1, 2, 3].map(i => { const m = npc(L, 'foot' + i, i % 2 ? 'rodelero' : 'ballestero', at.x - st.nx * (1 + i) + st.nz * (i % 2 ? 1.4 : -1.4), at.z - st.nz * (1 + i) - st.nx * (i % 2 ? 1.4 : -1.4), at.yaw); m.follow(p, { dist: 2.4 + i * 1.1, side: (i % 2 ? 1 : -1) * (1.3 + i * 0.4), speed: 6.4 }); return m; });
      Z.ens = ensign(L, at.x - st.nx * 1.5 + st.nz * 3.2, at.z - st.nz * 1.5 - st.nx * 3.2, at.yaw); Z.ens.follow(p, { dist: 1.2, side: 3.4, speed: 6.6 });
      Z.men = men(grid(0, 0, 1, 1, 4, 4, 0), 'march', { seed: 31, weapon: 'sword' }); Z.men?.flow([[at.x, at.z], [-40, -6], [-8, -3]], 6, { width: 13, start: 17, gap: 2.6, onEnd: 'stop' });
    },
    async run(L) {
      const p = G.player, Z = L.state.z, loose = () => this.loose(L);
      // THE GUN, and the choir with it. Seen once: a retry takes up where he breaks for the litter.
      if (L.state.down || L.state.gun) {
        // Rewind returns a stepper. Until it finishes the simulation is frozen.
        // Rebuild under black in slices, including the retry after the fall.
        const seconds = L.state.down ? 34 : G.progress.choices?.caja_horse === 'ends' ? 12 : 9;
        const advance = Z.crowd.rewind(seconds);
        await L.until(() => !advance(12));
        if (L.state.down) Z.crowd.fallen();
        else kyrie('christe');
        loose();
        G.ui.fade(false, 0.8);
      } else await play_gun(L, { hall: Z.st.tag, land: Z.at, sq: Z.lit, onEnd() { L.state.gun = true; loose(); } });
      const lit = Z.lit, ata = lit.ata, a = W.A;
      // the voice has the square to itself at first; then the men about him
      let bt = 11, bi = 0, du = 0; tick(L, dt => { bt -= dt; du -= dt; if (bt < 0 && G.mode === 'play' && !Z.quiet && !Z.over) { bt = 8 + R() * 5; bark(Z.foot[bi % 4], S.barks.storm[bi % 2], 2.2); bi++; G.audio.sfx(bi % 2 ? 'horse_gallop' : 'crowd_panic', { vol: 0.35 }); } if (du < 0 && !Z.quiet) { du = 0.5; try { G.fx.burst('dust', { x: p.pos.x + (R() - 0.5) * 30, y: F, z: p.pos.z + (R() - 0.5) * 30 }, { n: 5, size: 2.4 }); } catch (e) { /* */ } } });
      if (!L.state.down) {
      const pole = { x: -3.6, y: F, z: 1.6 }; goal(L, 'To the litter', pole);
      await L.reach(pole.x, pole.z, 5.5);
      // he sits above it perfectly still. When the player reaches the pole and looks up, he is looking down at him.
      G.ui.setObjective(''); G.ui.marker(null);
      await scene(L, async () => { shot(L, { from: [p.pos.x - 0.4, 1.5, p.pos.z + 0.3], to: [p.pos.x - 0.2, 1.55, p.pos.z + 0.2], look: () => [ata.pos.x, ata.pos.y + 1.25, ata.pos.z], fov: 24, dur: 6 }); await L.wait(3.2); });
      // the bearers fall and others take their place, without a cry, over and over
      Z.foot.forEach((m, i) => { m.follow(null); m.moveTo(1 + Math.sin(i * 1.6 + 0.8) * 4.1, Math.cos(i * 1.6 + 0.8) * 4.1, { speed: 4 }); });
      let want = 0, rate = 3; tick(L, dt => { if (Z.over) return false; Z.crowd.lean += (want + 0.02 * Math.sin(G.time * 1.9) - Z.crowd.lean) * Math.min(1, dt * rate); });
      const hands = takePole(p, lit.g);
      for (let r = 0; r < 3; r++) {
        goal(L, 'Pull the litter down', pole, [], ['', 'Again', 'Again'][r]);
        // Take up the weight quickly, then strain against it. Letting go gives the lords ground.
        await hold(L, pole, 'Heave', 2.2, { r: 3, canPull: hands.canPull, onPull(u, held) {
          hands.strain(u, held);
          want = -(0.10 * Math.min(1, u * 6) + (0.18 + r * 0.04) * u);
        } });
        hands.release();
        L.cam.shake(0.10 + r * 0.03);
        if (r < 2) { lit.relieve(5 + r * 3); G.audio.sfx('hit_shield', { vol: 0.5 }); await L.wait(1.1); want = 0; rate = 1.4; if (r === 1) bark(Z.foot[0], S.barks.storm[2], 2.8); G.ui.setObjective(''); await L.wait(3); rate = 3; }
      }
      // over it goes, and the Kyrie comes back with it
      G.ui.setObjective(''); G.ui.marker(null);
      Z.over = true; await play_fall(L, { sq: Z.lit, hide: [...Z.foot, Z.ens, Z.men], land: { x: -2.4, z: 6.7, yaw: PI, y: F }, onEnd() { G.pipeline.duotone?.({ keep: KEEP, amount: 1, dur: 0 }); Z.open = true; ata.anchor = null; ata.place(-1.8, 5.2, PI + 0.5, F); ata.anim?.setStance?.('sit', { seat: 0.1 }); } }); L.state.down = true; } else { Z.over = Z.open = true; Z.crowd.clear(-1.8, 5.2, 7); ata.anchor = null; ata.place(-1.8, 5.2, PI + 0.5, F); ata.anim?.setStance?.('sit', { seat: 0.1 }); }
      { const c = G.world.addBox({ x: 1, y: F, z: 0.4, w: 5.4, h: 4.6, d: 6 }); later(() => G.world.remove(c)); }   // the wreck of it: nobody walks through it, lens included
      // and then a soldier's blade, from the side: your own men
      const blades = [[-9, 10, 'rodelero'], [5.5, 11.5, 'rodelero'], [-9.5, 2.5, 'piquero']].map(([x, z, c], i) => npc(L, 'blade' + i, c, x, z, 0, { weapon: 'sword' }));
      let saved = 0, hand = false; onEv(L, 'protect-calmed', () => saved++); onEv(L, 'hand-wound', () => { hand = true; });
      G.combat.setRules({ protect: ata, attackers: blades, protectHits: 6, saneAfter: 2, invincible: true }); G.cajGuard = true;
      goal(L, 'Keep their blades off him', ata, [], 'Stand over him. Guard.'); p.place(-2.4, 6.7, PI, F); p.resetCamera?.(PI - 0.35);
      let T = 0; tick(L, dt => { T += dt; }); await L.until(() => saved >= 2 || (hand && T > 7) || T > (auto() ? 6 : 45));
      G.combat.setRules({}); G.cajGuard = false; for (const b of blades) { b.brain = null; b.stop(); b.face(p); } Z.quiet = true;
      if (!hand) { p.play?.('hit'); G.audio.sfx('hit_flesh', { vol: 0.9 }); L.cam.shake(0.35); } G.timeScale = 0.55; kyrie('end');
      // they have stopped. They stand where they stopped, off the lens, and look at it
      blades.forEach((b, i) => { const q = [[-7.2, 1.6], [-9.4, 5.4], [4.6, 11.4]][i]; b.place(q[0], q[1], Math.atan2(-2.2 - q[0], 5.6 - q[1]), F); }); [...Z.foot, Z.ens].forEach((m, i) => { const q = [[-10.8, 8.6], [-7.4, 12.6], [6.4, 9.2], [8.2, 12.4], [-11.6, 2.2]][i]; m.follow?.(null); m.stop?.(); m.place(q[0], q[1], Math.atan2(-2.2 - q[0], 5.6 - q[1]), F); });
      await scene(L, async () => { p.stop?.(); p.place(-2.4, 6.9, -0.7, F); shot(L, { from: [-4.1, 1.5, 9.3], to: [-3.9, 1.52, 9.0], look: [-2.3, 1.5, 6.9], fov: 30, dur: 9 }); await L.wait(0.7); await say(L, S.hand); G.timeScale = 1;
        // the two men on the ground, faces a hand apart, noise gone
        ata.place(-1.8, 5.2, 0, F); p.stop?.(); p.place(-2.62, 5.84, 2.233, F); p.anim?.stop?.(0.1); p.anim?.setStance?.('kneel'); ata.face(p); p.face?.(ata); p.anim?.lookAt?.(ata); ata.anim?.lookAt?.(p); ata.anim?.setStance?.('kneel');
        shot(L, { from: [-0.6, 1.0, 7.75], to: [-0.95, 1.02, 7.3], look: [-2.2, 1.0, 5.5], fov: 30, dur: 30 }); await L.wait(3.4); await say(L, S.hand_after, { own: true }); await L.wait(2.5); p.anim?.setStance?.('relaxed'); });
      // the wall: very many people trying to go the same way
      const bx = a.breach?.x ?? 108, bz = a.breach?.z ?? -49; Z.crowd.press(bx, bz);
      G.ui.setObjective(''); G.ui.marker(null); await L.wait(1.5);
      await scene(L, async () => {
        // from among them, over their heads: there is a wall, and the plain on the other side of it
        shot(L, { from: [bx - 12.6, 2.15, bz + 15.6], to: [bx - 11.4, 2.3, bz + 14], look: [bx, 5, bz - 1.2], fov: 46, dur: 9, ease: 'linear' }); G.audio.sfx('crowd_panic', { vol: 0.8 }); await L.wait(6);
        CW.setBreach(true); L.cam.shake(0.7); G.audio.sfx('stone_hit', { vol: 1, rate: 0.5 }); G.audio.sfx('thunder', { vol: 0.4, rate: 0.6 }); Z.crowd.breach(bx, bz);
        const wx = Math.cos(W.A.breach.yaw), wz = -Math.sin(W.A.breach.yaw); for (let i = 0; i < 6; i++) try { G.fx.burst('dust', { x: bx + (i - 2.5) * 2.6 * wx, y: F + 1, z: bz + (i - 2.5) * 2.6 * wz }, { n: 18, size: 4 }); } catch (e) { /* */ }
        await L.wait(4.2);
        // and from the plain: they come out through it and go on going
        shot(L, { from: [bx + 42, 4.4, bz - 17.4], to: [bx + 43.4, 5.2, bz - 18], look: [bx + 3, 3.4, bz - 1], fov: 31, dur: 12, ease: 'linear' }); await L.wait(7.5); G.audio.sfx('trumpet', { vol: 0.5 }); await L.wait(2);
      });
      unlock(L, 'hand'); await L.fade(true, 1.6);
    },
  },
  // ================================================================ VIII. red dusk, and a table laid for two
  {
    id: 'dusk',
    async enter(L, { fresh }) {
      installBot(); const a = W.A;
      const p = begin(L, fresh, { sky: { ...PRESETS.cajamarca_dusk, sunAz: 264, ambI: 1.35 }, x: -18, z: 3, yaw: PI / 2, y: F, music: null, amb: 'puna_wind', inside: 'dusk', breach: true });
      const Z = L.state.z = { camp: camp(L, { lit: false }) }; G.pipeline.duotone?.(null);
      // what is left on the ground is cloth, feathers and gold. The rest the player does not need to be shown.
      let lit; try { lit = I.litter({ grand: true }); shade(lit); L.addDyn(lit, 1, F + 0.68, 0); lit.rotation.set(0, -PI / 2, -0.98, 'YXZ'); later(() => lit.parent?.remove(lit)); } catch (e) { /* */ }
      later(aftermath());
      // A glancing reflection off the litter, low enough to catch the edge
      // of the fallen band in the shadow of the poles.
      light({ x: -5.7, y: F + .62, z: 4.05 }, { color: '#ffc385', intensity: 2.6, range: 2.8 });
      try { G.fx.ambient?.('ash', { amount: 0.3 }); G.fx.ambient?.('feathers', { amount: 0.2 }); } catch (e) { /* */ }
      { const bk = P.book({ open: true }); bk.rotation.z = PI; dyn(L, bk, -8.6, 5.3, 0.7, F + 0.09); }
      // torches moving slowly
      try { Z.tor = [0, 1, 2].map(i => { const g = G.crowd.add({ kind: 'spaniard', positions: [0, 1, 2].map(k => ({ x: 20 + i * 20, z: -20 + k })), ground: () => F, torches: 1, weapon: 'torch', seed: 40 + i, anim: 'march' }); g.flow([[30 + i * 22, -34 + i * 9], [70 - i * 30, 30 - i * 8], [-30 + i * 26, 40 - i * 30], [30 + i * 22, -34 + i * 9]], 0.7, { width: 3, gap: 2.2, start: 6 + i * 9, onEnd: 'loop' }); return g; }); } catch (e) { console.warn(e.message); }
      const bx = a.breach?.x ?? 108, bz = a.breach?.z ?? -49; Z.her = npc(L, 'hernando', 'hernando', bx - 5.4, bz + 8.4, 2.4); Z.juan = npc(L, 'juan', 'juan', bx - 3.4, bz + 9.6, -2.2);
      Z.val = npc(L, 'valverde', 'valverde', -11.6, 7.6, 2.2, { weapon: 'torch', offhand: null }); light(Z.val, { color: '#ff9a50', intensity: 2.2, range: 9, flicker: 0.4, dy: 1.9 });
      // the table, still laid. Two places.
      dyn(L, P.table({ w: 2.6, d: 1.1, cloth: true, set: true }), -128, -54, PI / 2); dyn(L, P.chair({}), -128, -52.2, PI); dyn(L, P.chair({}), -128, -55.8, 0); dyn(L, P.candle({ lit: true, n: 3 }), -128, -54, 0, F + 0.8); light({ x: -128, y: F + 1.5, z: -54 }, { color: '#ffb868', intensity: 2.6, range: 10, flicker: 0.25 });
      const d0 = door('P', 0); Z.ata = npc(L, 'ata_c', 'atahualpa_captive', d0.x + 3.2, d0.z + 0.6, PI / 2); Z.ata.nonCombat = true; Z.page = npc(L, 'page', 'page', d0.x + 1.6, d0.z - 1.6, PI / 2); npc(L, 'guard0', 'rodelero', d0.x + 1.8, d0.z + 2.9, PI / 2, { weapon: 'torch' }); light({ x: d0.x + 5.2, y: F + 2.1, z: d0.z + 2.6 }, { color: '#ffa860', intensity: 1.8, range: 9, flicker: 0.35 });
      fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, a = W.A, C = G.progress.choices || {};
      // Give the wind the first few seconds. Stay on the same side of the axis
      // as the last view of the men at the poles, then show how few remain.
      await scene(L, async () => {
        shot(L, { from: [-6.64, F + .48, 3.56], to: [-6.81, F + .52, 3.63],
          look: [-5.39, F + .14, 3.30], fov: 32, dur: 6, handheld: .015 });
        await L.wait(4.6);
        shot(L, { from: [19, 3.6, -9], to: [22, 4.4, -10],
          look: [-5.4, 2.8, 3.2], fov: 38, dur: 7, handheld: 0 });
        await L.wait(3);
        G.audio.sfx('trumpet', { vol: .28 });
        await L.wait(2.5);
      });
      follow();
      goal(L, 'The wall', Z.her, [[58, 8], [98, 4], [102, -32]]);
      inter(L, Z.val, 'Stand with him', async () => { await say(L, S.valverde_book, { walk: true }); unlock(L, 'two_books'); }, { r: 3 });
      await L.until(() => Math.hypot(p.pos.x - Z.her.pos.x, p.pos.z - Z.her.pos.z) < 4.5);
      Z.her.face(p); await say(L, S.after, { walk: true }); unlock(L, 'book_table');
      const d0 = door('P', 0); goal(L, 'Supper', Z.ata, [[d0.x + 6, d0.z]]);
      await L.until(() => Math.hypot(p.pos.x - Z.ata.pos.x, p.pos.z - Z.ata.pos.z) < 4);
      // two places, still laid
      await play_table(L, { table: { x: -128, z: -54 }, black: true, hide: [Z.ata, Z.page, L.actor('guard0')] });
    },
  },
];
