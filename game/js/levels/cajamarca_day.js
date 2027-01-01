// V. SANTIAGO!  The day: the long white wait, the procession, the book, half an hour, and the dusk. Second half of cajamarca.js.
import * as THREE from 'three';
import { G, clamp, lerp } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { reply, echo } from '../data/script/index.js';
import * as P from '../world/props.js';
import * as I from '../world/inca.js';
import * as CW from './cajamarca_world.js';
import { W, F } from './cajamarca_world.js';
import { createPlazaCrowd } from './cajamarca_crowd.js';
import { S, PI, auto, begin, later, tick, inter, onEv, dyn, light, fire, npc, horse, animal, say, scene, shot, goal, bark, hold, vista, follow, camp, men, grid, installBot } from './cajamarca_kit.js';

const DAY = { ...PRESETS.cajamarca_noon }, R = () => Math.random(), q = () => [0.42, 1, 1.3][G.quality] ?? 1, N = n => Math.max(1, Math.round(n * q()));
const door = (tag, i) => W.A[tag + '.door'][i], unlock = (L, id) => { try { L.unlock(id); } catch (e) { /* no such leaf */ } };
const fadeIn = fresh => { if (!fresh) G.ui.fade(false, 1.2); };
/** where he chose to wait: his lodging, or the hall with the horse (the witnesses disagree) */
const stand = () => { const hall = G.progress.choices?.caja_stand === 'hall', d = hall ? door('N', 1) : door('P', 0), nx = Math.sin(d.yaw), nz = Math.cos(d.yaw); return { hall, d, nx, nz, in: { x: d.x - nx * 2.6, z: d.z - nz * 2.6 }, out: { x: d.x + nx * 3, z: d.z + nz * 3 }, yaw: d.yaw, tag: hall ? 'N' : 'P' }; };
/** keep him behind the doors: he asked them to stay out of sight */
function hidden(L, tag) { let told = 0; tick(L, () => { const p = G.player, ds = W.A[tag + '.door']; let b = ds[0], bd = 1e9; for (const d of ds) { const dd = Math.hypot(p.pos.x - d.x, p.pos.z - d.z); if (dd < bd) { bd = dd; b = d; } } const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw), dep = (p.pos.x - b.x) * nx + (p.pos.z - b.z) * nz; if (dep > -0.9 && bd < 30) { p.pos.x -= nx * (dep + 0.9); p.pos.z -= nz * (dep + 0.9); if (G.time - told > 12) { told = G.time; G.ui.hint?.('Stay out of sight.', 3); } } }); }
/** the ranks behind the doors */
function ranks(tag, anim = 'idle', n = 5, seed = 2) { const out = []; (W.A[tag + '.hide'] || []).forEach((h, i) => { const nx = Math.sin(h.yaw), nz = Math.cos(h.yaw); for (let k = 0; k < n; k++) out.push({ x: h.x - nx * (1.5 + (k % 3) * 1.3) + nz * ((k / 3 | 0) * 1.4 - 0.7 + (i % 2) * 0.4), z: h.z - nz * (1.5 + (k % 3) * 1.3) - nx * ((k / 3 | 0) * 1.4 - 0.7), yaw: h.yaw + (R() - 0.5) * 0.5 }); }); return men(out, anim, { seed }); }
function riders(tag, seed) { try { return G.crowd.add({ kind: 'horseman', positions: (W.A[tag + '.hide'] || []).flatMap((h, i) => [0, 1].map(k => ({ x: h.x - Math.sin(h.yaw) * (6 + k * 3.4) + Math.cos(h.yaw) * (k ? 1.2 : -1.2), z: h.z - Math.cos(h.yaw) * (6 + k * 3.4) - Math.sin(h.yaw) * (k ? 1.2 : -1.2), yaw: h.yaw }))), ground: () => F, seed }); } catch (e) { console.warn(e.message); return null; } }
const PATH = [[560, -10], [430, -4], [320, 6], [210, 15], [126, 17], [104, 10], [86, 2], [60, 0], [1, 0]];
const plen = (() => { let l = 0; const out = [0]; for (let i = 1; i < PATH.length; i++) out.push(l += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1])); return out; })();
const along = s => { s = clamp(s, 0, plen[plen.length - 1]); let i = 1; while (i < plen.length - 1 && plen[i] < s) i++; const t = (s - plen[i - 1]) / (plen[i] - plen[i - 1] || 1), a = PATH[i - 1], b = PATH[i]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; };
/** the litter, its lord and the men under the poles. s = metres along PATH */
function makeLitter(L, s) {
  let lit; try { lit = I.litter({ grand: true }); } catch (e) { lit = new THREE.Group(); lit.userData = { bearers: [] }; }
  const seat = lit.userData.seat?.isObject3D ? lit.userData.seat : (() => { const o = new THREE.Object3D(); o.position.set(0, 2.2, 0); lit.add(o); return o; })(); L.addDyn(lit, 0, F, 0, 0); later(() => lit.parent?.remove(lit));
  const ata = L.ensure('atahualpa', { cast: 'atahualpa', x: 0, z: 0, y: F }); ata.anchor = seat; ata.anim?.setStance?.('sit'); ata.nonCombat = true;
  const B = (lit.userData.bearers || []).slice(0, 40); let bear = null; try { bear = B.length ? G.crowd.add({ kind: 'inca_noble', positions: B.map(b => ({ x: b.x, z: b.z, yaw: 0 })), anim: 'carry', ground: () => F, seed: 77, drill: 1, weapon: 'none', livery: 'lord' }) : null; } catch (e) { console.warn(e.message); }
  const out = B.map(() => 0), dist = B.map(b => Math.hypot(b.x, b.z) || 1);
  const o = { lit, ata, seat, s, tilt: 0, free: false, bear, B, place(s_) { o.s = s_; const c = along(s_); lit.position.set(c.x, F + 1.1 * Math.max(0, Math.abs(o.tilt) - 0.35), c.z); lit.rotation.set(0, c.yaw, o.tilt, 'YXZ'); const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); if (bear && !o.free) B.forEach((b, k) => { const f = 1 + out[k] / dist[k], x = b.x * f, z = b.z * f; try { bear.set(k, { x: c.x + x * cs + z * sn, z: c.z - x * sn + z * cs, yaw: c.yaw }); } catch (e) { /* */ } }); },
    /** n of them go down and as many step in out of the press and take the pole, without a cry */
    relieve(L, n) { if (!bear) return; const ks = B.map((b, k) => k).filter(k => B[k].x > 0 && !out[k]).sort(() => R() - 0.5).slice(0, n); ks.forEach((k, i) => { let t = -i * 0.35, st = 0; tick(L, dt => { if (o.free) return false; t += dt; if (st === 0 && t > 0) { st = 1; bear.set(k, { anim: 'fall' }); } else if (st === 1 && t > 1.5) { st = 2; out[k] = 3.4; bear.set(k, { anim: 'march' }); } else if (st === 2) { out[k] = Math.max(0, out[k] - dt * 1.9); if (!out[k]) { bear.set(k, { anim: 'carry' }); return false; } } }); }); },
    drop() { o.free = true; try { bear?.scatterFrom(-6, 10, { speed: 3.2, vanish: false, radius: 60 }); } catch (e) { /* */ } } };
  o.place(s); return o;
}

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
      Z.rod = npc(L, 'rodelero', 'rodelero', -116.6, -45.6, 1.2); Z.her = npc(L, 'hernando', 'hernando', -124.5, -57, 0.6); Z.val = npc(L, 'valverde', 'valverde', -126, -60.5, 1.2); npc(L, 'juan', 'juan', -122.8, -70, 1.9);
      Z.boy = npc(L, 'page', 'page', -134.2, -77.5, -PI / 2); try { G.fx.decal('spill', { x: -133.9, y: F + 0.02, z: -77.4 }, { size: 0.9, color: '#3a2a20', life: 1e6, alpha: 0.55 }); } catch (e) { /* */ }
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
      const d1 = door('P', 1), mar = Z.mar = npc(L, 'martinillo', 'martinillo', d1.x + 4, d1.z, -PI / 2); Promise.resolve(mar.moveTo(d1.x - 3.4, d1.z, { speed: 2.4 })).then(() => mar.removed || mar.moveTo(-119.5, -54.5, { speed: 2.2, face: -PI / 2 }), () => { });
      G.ui.setObjective('The interpreter is back'); G.ui.marker(mar); { let t0 = 0; await L.until(() => mar.pos.x < -117 || (t0 += G.dt) > 9); } goal(L, 'The interpreter is back', mar); await L.until(() => Math.hypot(p.pos.x - mar.pos.x, p.pos.z - mar.pos.z) < 3.4);
      await scene(L, async () => { mar.face(p); L.cam.twoShot(p, mar, { dist: 4.2, side: -1, dur: 30 }); await say(L, S.wait_hide); });
      await watch();
      await lapse(262, 58, { from: [-96, 46, 96], to: [-92, 44, 92], look: [30, 0, -14], fov: 40 }, 12, () => { Z.dog.place(-40, -70, 1.2, F); Z.dog.moveTo(-10, -30, { speed: 3 }); });
      bark(Z.rod, S.barks.wait[2], 3);
      goal(L, 'Hernando', Z.her); await L.until(() => Math.hypot(p.pos.x - Z.her.pos.x, p.pos.z - Z.her.pos.z) < 3.2);
      await scene(L, async () => { Z.her.face(p); L.cam.twoShot(p, Z.her, { dist: 4, side: 1, dur: 30 }); await say(L, S.wait_message); });
      await watch(); G.audio.music('procession', { fade: 14 });
      await lapse(265, 29, { from: [-70, 2.2, 3], to: [-60, 2.6, 3], look: [119, 14, 14], fov: 36 }, 12);
      await L.fade(true, 1.2);
    },
  },
  // ================================================================ VI. the procession, and the book
  {
    id: 'procession',
    async enter(L, { fresh }) {
      installBot(); const st = stand(), C = G.progress.choices || {};
      const p = begin(L, fresh, { sky: { ...DAY, sunAz: 265, sunEl: 29, dust: 0.1, shafts: 0.2 }, x: st.in.x, z: st.in.z, yaw: st.yaw, y: F, music: 'procession', amb: 'plaza', inside: 'dayx' });
      const Z = L.state.z = { camp: camp(L, { lit: false }), st, sp: auto() ? 14 : 1 }, sp = Z.sp;
      ranks('P', 'ready', 5, 2); ranks('N', 'ready', 3, 3); riders('N', 4); riders('S', 5);
      Z.val = npc(L, 'valverde', 'valverde', st.in.x - st.nx * 0.6 + st.nz * 2.5, st.in.z - st.nz * 0.6 - st.nx * 2.5, st.yaw); Z.mar = npc(L, 'martinillo', 'martinillo', st.in.x - st.nx * 0.9 - st.nz * 2.5, st.in.z - st.nz * 0.9 + st.nx * 2.5, st.yaw);
      if (C.caja_guns === 'hall') { const d = door('S', 0); dyn(L, P.falconet({}), d.x - Math.sin(d.yaw) * 1.5, d.z - Math.cos(d.yaw) * 1.5, d.yaw); npc(L, 'candia', 'candia', d.x - Math.sin(d.yaw) * 2.5 + 1.2, d.z - Math.cos(d.yaw) * 2.5, d.yaw); } else npc(L, 'candia', 'candia', W.A.usnuTop.x + 2, W.A.usnuTop.z - 2, -PI / 2, { y: W.A.usnuTop.y, stance: 'crouch' });
      // everyone who is coming, waiting out on the causeway in the order of march
      Z.crowd = createPlazaCrowd(); Z.crowd.enter({ path: PATH, speed: 1.2 * sp });
      Z.lit = makeLitter(L, 276); fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, st = Z.st, sp = Z.sp, a = W.A, lit = Z.lit, END = plen[plen.length - 1];
      hidden(L, st.tag); G.ui.setObjective(''); G.ui.marker(null); G.cajVia = [];
      // AWE. Singing, far off, in thousands. NOBODY SPEAKS until the litter has stopped.
      vista({ look: { x: 119, y: 11, z: 16 }, fov: 46, pitch: -0.04, pace: 2.2 }); G.audio.sfx('pututu', { vol: 0.5 });
      let gl = 0; tick(L, dt => { lit.place(Math.min(END, lit.s + 1.2 * sp * dt)); gl += dt; if (gl > 2.5 && lit.s > 430 && lit.s < END) { gl = 0; try { G.fx.flash?.({ x: lit.lit.position.x, y: 4, z: lit.lit.position.z }, { color: '#ffe9a0', size: 5, life: 0.5 }); } catch (e) { /* */ } } });
      await L.until(() => lit.s > 440); unlock(L, 'procession'); vista({ look: lit.lit.position, fov: 40, pitch: -0.03, pace: 2.2 });
      await L.until(() => lit.s >= END - 0.1);
      // the square has filled like a lock. Silence falls in a wave.
      G.audio.music(null, { fade: 1.2 }); G.audio.sfx('drum', { vol: 0.8 }); Z.crowd.hush();
      await L.wait(6);
      await scene(L, async () => { shot(L, { from: [-11, 6.4, 7], to: [-8, 5.6, 5], look: [1.4, 3.4, 0], fov: 30, dur: 30 }); await say(L, S.empty_square, { own: true }); });
      // THE BOOK. Two backs and one litter.
      const V = Z.val, M = Z.mar; const lane = Z.crowd.lane([[-100, 3.5], [-9, 3.5]], 6);
      unlock(L, 'litter');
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
        lit.ata.play?.('throw_book'); await L.wait(0.7); lit.ata.human?.equip?.('R', null); G.audio.sfx('page', { vol: 1, rate: 0.7 }); const bk = P.book({ open: true }); bk.rotation.z = PI; dyn(L, bk, -8.6, 5.3, 0.7, F + 0.09); Z.book = true; unlock(L, 'book');
        shot(L, { from: [-10.3, 0.42, 6.3], to: [-10.2, 0.5, 6.2], look: [-5.6, 1.1, 3.7], fov: 34, dur: 6 }); await L.wait(3.5);
        face(L, lit.ata, 1.9, -0.55, -0.02, 27, 14); await say(L, S.book_4, { own: true });
        V.moveTo(st.out.x, st.out.z, { speed: 5.6 }); M.moveTo(st.out.x + 2, st.out.z + 2, { speed: 5.2 });
        shot(L, { from: [st.in.x, 1.7, st.in.z], look: () => [V.pos.x, 1.5, V.pos.z], fov: 30, dur: 30 }); await L.wait(2.5); await say(L, S.salid);
      });
      lane.close?.();
      // inside the door. ONE BREATH. Dust in a slot of light. Then he says it, not loudly, and the gun goes.
      G.audio.music(null); p.place(st.in.x, st.in.z, st.yaw, F); follow(); p.resetCamera?.(st.yaw); G.timeScale = auto() ? 1 : 0.6; goal(L, 'Give the word', null);
      await L.useOnce(p, 'Santiago', { r: 3 }); G.timeScale = 1; G.ui.setObjective('');
      await say(L, S.santiago, { walk: true });
    },
  },
  // ================================================================ VII. half an hour
  {
    id: 'storm',
    async enter(L, { fresh }) {
      installBot(); const st = stand(), C = G.progress.choices || {}, a = W.A;
      const p = begin(L, fresh, { sky: { ...DAY, sunAz: 266, sunEl: 29, dust: 0.2, dustH: 9, shafts: 0.3 }, x: st.out.x, z: st.out.z, yaw: Math.atan2(1 - st.out.x, -st.out.z), y: F, music: 'ambush', amb: null, inside: 'day' });
      const Z = L.state.z = { st }; G.pipeline.duotone?.({ keep: ['red', 'gold'], amount: 1, dur: 0.4 }); try { p.human?.equip?.('L', 'adarga'); } catch (e) { /* */ }
      // the gun, and the Apostle's name
      const gun = C.caja_guns === 'hall' ? { x: door('S', 0).x, y: 1.2, z: door('S', 0).z } : { x: a.usnuTop.x - 3, y: a.usnuTop.y + 1, z: a.usnuTop.z }; Z.gun = gun;
      try { G.fx.blast?.(gun, new THREE.Vector3(-1, 0.05, 0.2), { size: 3 }); } catch (e) { /* */ } G.audio.sfx('falconet', { vol: 1 }); G.audio.stinger('santiago'); G.pipeline.flash?.('#ffffff', 0.35); L.cam.shake(0.6);
      // the litter and the men under it; the square trying to leave by two doors
      const lit = Z.lit = makeLitter(L, plen[plen.length - 1]); lit.ata.nonCombat = true;
      Z.crowd = createPlazaCrowd(); Z.crowd.panic();
      // the horse comes out
      const ends = C.caja_horse === 'ends', charge = (tag, i, delay, loop) => { const d = door(tag, i), s = tag === 'N' ? 1 : -1, pts = [[d.x - Math.sin(d.yaw) * 6, d.z - Math.cos(d.yaw) * 6], [d.x + Math.sin(d.yaw) * 10, d.z + Math.cos(d.yaw) * 10], ...loop]; L.wait(delay).then(() => { try { const g = G.crowd.add({ kind: 'horseman', positions: Array.from({ length: N(6) }, () => ({ x: pts[0][0], z: pts[0][1] })), ground: () => F, seed: i + (s > 0 ? 10 : 20), anim: 'march' }); g.flow(pts, 9.5, { width: 5, gap: 4.5, start: 4, onEnd: 'loop' }); G.audio.sfx('horse_gallop', { vol: 0.7 }); } catch (e) { console.warn(e.message); } }, () => { }); };
      for (const [tag, s] of [['N', -1], ['S', 1]]) { charge(tag, 9, 0.5, [[96, s * 14], [70, s * 4], [30, s * 26], [60, s * 40]]); charge(tag, 0, ends ? 0.5 : 0.8, [[-70, s * 40], [-40, s * 12], [-84, s * 6], [-90, s * 60]]); charge(tag, 5, ends ? 11 : 1.1, [[20, s * 30], [44, s * 14], [-20, s * 16], [-30, s * 44]]); }
      // twenty foot at his back
      Z.foot = [0, 1, 2, 3].map(i => { const m = npc(L, 'foot' + i, i % 2 ? 'rodelero' : 'ballestero', st.out.x - st.nx * (1 + i) + st.nz * (i % 2 ? 1.4 : -1.4), st.out.z - st.nz * (1 + i) - st.nx * (i % 2 ? 1.4 : -1.4), st.yaw); m.follow(p, { dist: 2.4 + i * 1.1, side: (i % 2 ? 1 : -1) * (1.3 + i * 0.4), speed: 6.4 }); return m; });
      Z.men = men(grid(0, 0, 1, 1, 4, 4, 0), 'march', { seed: 31, weapon: 'sword' }); Z.men?.flow([[st.out.x, st.out.z], [-40, -6], [-8, -3]], 4.6, { width: 5, start: 2, gap: 1.5, onEnd: 'stop' });
      fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, st = Z.st, lit = Z.lit, ata = lit.ata, a = W.A;
      G.audio.sfx('trumpet', { vol: 0.9 }); G.audio.sfx('crowd_panic', { vol: 0.8 }); G.audio.sfx('bells', { vol: 0.7 });
      let bt = 3, bi = 0, du = 0; tick(L, dt => { bt -= dt; du -= dt; if (bt < 0 && G.mode === 'play' && !Z.quiet) { bt = 7 + R() * 5; bark(Z.foot[bi % 4], S.barks.storm[bi % 2], 2.2); bi++; G.audio.sfx(bi % 2 ? 'horse_gallop' : 'crowd_panic', { vol: 0.5 }); } if (du < 0 && !Z.quiet) { du = 0.5; try { G.fx.burst('dust', { x: p.pos.x + (R() - 0.5) * 30, y: F, z: p.pos.z + (R() - 0.5) * 30 }, { n: 5, size: 2.4 }); } catch (e) { /* */ } } });
      const pole = { x: -3.6, y: F, z: 1.6 }; goal(L, 'To the litter', pole);
      await L.reach(pole.x, pole.z, 5.5);
      // he sits above it perfectly still. When the player reaches the pole and looks up, he is looking down at him.
      G.ui.setObjective(''); G.ui.marker(null);
      await scene(L, async () => { shot(L, { from: [p.pos.x - 0.4, 1.5, p.pos.z + 0.3], to: [p.pos.x - 0.2, 1.55, p.pos.z + 0.2], look: () => [ata.pos.x, ata.pos.y + 1.25, ata.pos.z], fov: 24, dur: 6 }); await L.wait(3.2); });
      // the bearers fall and others take their place, without a cry, over and over
      Z.foot.forEach((m, i) => { m.follow(null); m.moveTo(1 + Math.sin(i * 1.6 + 0.8) * 5.2, Math.cos(i * 1.6 + 0.8) * 5.2, { speed: 4 }); });
      const end = plen[plen.length - 1]; let want = 0, rate = 3; tick(L, dt => { lit.tilt += (want - lit.tilt) * Math.min(1, dt * rate); lit.place(end); });
      for (let r = 0; r < 3; r++) {
        goal(L, 'Pull the litter down', pole, [], ['', 'Again', 'Again'][r]);
        const h = hold(L, pole, 'Heave', 2.2, { r: 3 }); let k = 0; const un = tick(L, dt => { if (G.input.down('interact') && L.near) { k = Math.min(1, k + dt / 2.2); want = -(0.1 + 0.18 * k + r * 0.04); if (R() < dt * 2) L.cam.shake(0.08); } }); await h; un();
        if (r < 2) { lit.relieve(L, 5 + r * 3); G.audio.sfx('hit_shield', { vol: 0.5 }); Z.crowd.closeUp(); await L.wait(1.1); want = 0; rate = 1.4; if (r === 1) bark(Z.foot[0], S.barks.storm[2], 4); G.ui.setObjective(''); await L.wait(3); rate = 3; }
      }
      // over it goes, seen from the ground
      G.ui.setObjective(''); G.ui.marker(null);
      await scene(L, async () => {
        shot(L, { from: [-9.5, 0.9, 10], to: [-8.8, 0.95, 9.4], look: [0.6, 2.7, 1], lookTo: [-0.2, 1.4, 3.4], fov: 46, dur: 3.4 }); await L.wait(0.4); want = -0.98; rate = 2.2; G.audio.sfx('stone_hit', { vol: 0.8 }); L.cam.shake(0.5); lit.drop(); Z.crowd.recoil(); await L.wait(1.3);
        try { G.fx.burst('dust', { x: 0, y: F, z: 3.5 }, { n: 14, size: 2 }); } catch (e) { /* */ } L.cam.shake(0.4); ata.anchor = null; ata.place(-1.8, 5.2, PI + 0.5, F); ata.anim?.setStance?.('sit'); await L.wait(1.2);
      });
      // and then a soldier's blade, from the side: your own men
      const blades = [[-9, 10, 'rodelero'], [5.5, 11.5, 'rodelero'], [-9.5, 2.5, 'piquero']].map(([x, z, c], i) => npc(L, 'blade' + i, c, x, z, 0, { weapon: 'sword' }));
      let saved = 0, hand = false; onEv(L, 'protect-calmed', () => saved++); onEv(L, 'hand-wound', () => { hand = true; });
      G.combat.setRules({ protect: ata, attackers: blades, protectHits: 6, saneAfter: 2, invincible: true }); G.cajGuard = true;
      goal(L, 'Keep their blades off him', ata, [], 'Stand over him. Guard.'); p.place(-2.4, 6.7, PI, F); p.resetCamera?.(PI - 0.35);
      let T = 0; tick(L, dt => { T += dt; }); await L.until(() => saved >= 2 || (hand && T > 7) || T > (auto() ? 6 : 45));
      G.combat.setRules({}); G.cajGuard = false; for (const b of blades) { b.brain = null; b.stop(); b.face(p); } Z.quiet = true;
      if (!hand) { p.play?.('hit'); G.audio.sfx('hit_flesh', { vol: 0.9 }); L.cam.shake(0.35); } G.timeScale = 0.55; G.audio.music(null, { fade: 0.6 });
      await scene(L, async () => { p.stop?.(); p.place(-2.4, 6.9, -0.7, F); shot(L, { from: [-4.1, 1.5, 9.3], to: [-3.9, 1.52, 9.0], look: [-2.3, 1.5, 6.9], fov: 30, dur: 9 }); await L.wait(0.7); await say(L, S.hand); G.timeScale = 1;
        // the two men on the ground, faces a hand apart, noise gone
        ata.place(-1.8, 5.2, 0, F); p.stop?.(); p.place(-2.62, 5.84, 2.233, F); p.anim?.stop?.(0.1); p.anim?.setStance?.('kneel'); ata.face(p); p.face?.(ata); p.anim?.lookAt?.(ata); ata.anim?.lookAt?.(p); ata.anim?.setStance?.('kneel');
        shot(L, { from: [-0.6, 1.0, 7.75], to: [-0.95, 1.02, 7.3], look: [-2.2, 1.0, 5.5], fov: 30, dur: 30 }); await L.wait(3.4); await say(L, S.hand_after, { own: true }); unlock(L, 'hand'); await L.wait(2.5); p.anim?.setStance?.('relaxed'); });
      // the wall: very many people trying to go the same way
      const bx = a.breach?.x ?? 108, bz = a.breach?.z ?? -49; Z.crowd.press(bx, bz);
      G.ui.setObjective(''); G.ui.marker(null); await L.wait(1.5);
      await scene(L, async () => {
        shot(L, { from: [bx - 5.5, 11.5, bz + 23], to: [bx - 5, 9.8, bz + 21], look: [bx - 1, 2.4, bz - 0.5], fov: 50, dur: 9 }); G.audio.sfx('crowd_panic', { vol: 1 }); await L.wait(5.5);
        CW.setBreach(true); L.cam.shake(0.7); G.audio.sfx('stone_hit', { vol: 1, rate: 0.5 }); G.audio.sfx('thunder', { vol: 0.4, rate: 0.6 }); Z.crowd.breach(bx, bz);
        const wx = Math.cos(W.A.breach.yaw), wz = -Math.sin(W.A.breach.yaw); for (let i = 0; i < 6; i++) try { G.fx.burst('dust', { x: bx + (i - 2.5) * 2.6 * wx, y: F + 1, z: bz + (i - 2.5) * 2.6 * wz }, { n: 18, size: 4 }); } catch (e) { /* */ }
        await L.wait(3.5);
        // and from the plain: they come out through it and go on going
        shot(L, { from: [bx + 30, 1.7, bz - 9], to: [bx + 31, 2.0, bz - 9.5], look: [bx + 2, 4.5, bz - 1], fov: 44, dur: 9 }); await L.wait(5.5); G.audio.sfx('trumpet', { vol: 0.6 }); await L.wait(1.5);
      });
      await L.fade(true, 1.6);
    },
  },
  // ================================================================ VIII. red dusk, and a table laid for two
  {
    id: 'dusk',
    async enter(L, { fresh }) {
      installBot(); const a = W.A;
      const p = begin(L, fresh, { sky: { ...PRESETS.cajamarca_dusk, sunAz: 264 }, x: -18, z: 3, yaw: PI / 2, y: F, music: null, amb: 'puna_wind', inside: 'dusk', breach: true });
      const Z = L.state.z = { camp: camp(L, { lit: false }) }; G.pipeline.duotone?.(null);
      // what is left on the ground is cloth, feathers and gold. The rest the player does not need to be shown.
      let lit; try { lit = I.litter({ grand: true }); L.addDyn(lit, 1, F + 0.68, 0); lit.rotation.set(0, -PI / 2, -0.98, 'YXZ'); later(() => lit.parent?.remove(lit)); } catch (e) { /* */ }
      const r = CW.W.rngDusk = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
      for (let i = 0; i < N(26); i++) { const x = -60 + r() * 150, z = (r() - 0.5) * 80; const o = i % 3 === 0 ? P.pot_aribalo({ h: 0.5 + r() * 0.5 }) : P.rug({ w: 1.2 + r() * 1.6, d: 0.9 + r() }); if (i % 3 === 0) o.rotation.z = 1.5; dyn(L, o, x, z, r() * 6.3, F + (i % 3 === 0 ? 0.22 : 0.02)); }
      try { for (let i = 0; i < N(9); i++) dyn(L, P.goldware(['cup', 'plate', 'disc'][i % 3], {}), -20 + r() * 60, (r() - 0.5) * 30, r() * 6, F + 0.03); G.fx.ambient?.('ash', { amount: 0.5 }); G.fx.ambient?.('feathers', { amount: 0.35 }); } catch (e) { /* */ }
      { const bk = P.book({ open: true }); bk.rotation.z = PI; dyn(L, bk, -8.6, 5.3, 0.7, F + 0.09); }
      // torches moving slowly
      try { Z.tor = [0, 1, 2].map(i => { const g = G.crowd.add({ kind: 'spaniard', positions: [0, 1, 2].map(k => ({ x: 20 + i * 20, z: -20 + k })), ground: () => F, torches: 1, weapon: 'torch', seed: 40 + i, anim: 'march' }); g.flow([[30 + i * 22, -34 + i * 9], [70 - i * 30, 30 - i * 8], [-30 + i * 26, 40 - i * 30], [30 + i * 22, -34 + i * 9]], 0.7, { width: 3, gap: 2.2, start: 6 + i * 9, onEnd: 'loop' }); return g; }); } catch (e) { console.warn(e.message); }
      const bx = a.breach?.x ?? 108, bz = a.breach?.z ?? -49; Z.her = npc(L, 'hernando', 'hernando', bx - 5.4, bz + 8.4, 2.4); Z.juan = npc(L, 'juan', 'juan', bx - 3.4, bz + 9.6, -2.2);
      Z.val = npc(L, 'valverde', 'valverde', -11.6, 7.6, 2.2, { weapon: 'torch', offhand: null }); light(Z.val, { color: '#ff9a50', intensity: 2.2, range: 9, flicker: 0.4, dy: 1.9 });
      // the table, still laid. Two places.
      dyn(L, P.table({ w: 2.6, d: 1.1, cloth: true, set: true }), -128, -54, PI / 2); dyn(L, P.chair({}), -128, -52.2, PI); dyn(L, P.chair({}), -128, -55.8, 0); dyn(L, P.candle({ lit: true, n: 3 }), -128, -54, 0, F + 0.8); light({ x: -128, y: F + 1.5, z: -54 }, { color: '#ffb868', intensity: 2.6, range: 10, flicker: 0.25 });
      const d0 = door('P', 0); Z.ata = npc(L, 'ata_c', 'atahualpa_captive', d0.x + 3.2, d0.z + 0.6, -PI / 2); Z.ata.nonCombat = true; Z.page = npc(L, 'page', 'page', d0.x + 1.6, d0.z - 1.6, PI / 2); npc(L, 'guard0', 'rodelero', d0.x + 4.6, d0.z + 2.2, -PI / 2);
      fadeIn(fresh);
    },
    async run(L) {
      const p = G.player, Z = L.state.z, a = W.A, C = G.progress.choices || {};
      G.audio.sfx('trumpet', { vol: 0.35, rate: 0.9 }); vista({ look: { x: -127, y: 22, z: 0 }, fov: 50, pitch: -0.1, pace: 1.8 }); await L.wait(6); follow();
      goal(L, 'The wall', Z.her, [[58, 8], [98, 4], [102, -32]]);
      inter(L, Z.val, 'Stand with him', async () => { await say(L, S.valverde_book, { walk: true }); unlock(L, 'two_books'); }, { r: 3 });
      await L.until(() => Math.hypot(p.pos.x - Z.her.pos.x, p.pos.z - Z.her.pos.z) < 4.5);
      Z.her.face(p); await say(L, S.after, { walk: true }); unlock(L, 'book_table');
      const d0 = door('P', 0); goal(L, 'Supper', Z.ata, [[d0.x + 6, d0.z]]);
      await L.until(() => Math.hypot(p.pos.x - Z.ata.pos.x, p.pos.z - Z.ata.pos.z) < 4);
      await scene(L, async () => { Z.page.face(p); shot(L, { from: [d0.x + 7.5, 1.6, d0.z - 2.4], to: [d0.x + 6.8, 1.6, d0.z - 2], look: () => [Z.ata.pos.x, 1.5, Z.ata.pos.z], fov: 32, dur: 10 }); await L.wait(2.5); await say(L, S.table);
        // last shot: the table, still laid. Two places.
        shot(L, { from: [-123.2, 1.5, -58.6], to: [-124.2, 1.45, -57.6], look: [-128, 1.15, -53.4], fov: 34, dur: 9 }); await L.wait(7); });
      await L.fade(true, 2);
    },
  },
];
