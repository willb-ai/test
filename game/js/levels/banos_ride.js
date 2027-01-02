// banos, part 2: the horse under you, the boy behind you, and how lines are spoken. Owner: level banos.
// HANDLING (invented for play; no meter anywhere): the horse has a hidden tension 0..1. What feeds it is physical and on screen
// (pikes close on both sides, a vent that is about to blow, hot water, a man stepping toward him). What you can read is also physical:
// how fast he breathes (puffs at the muzzle, the snort), the bells getting quicker as he starts to jog by himself, a toss of the head,
// and at the end a shy. What you can do is sit deep and take up the reins (hold `block`; `dodge` is the full halt the mount already has).
import * as THREE from 'three';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { SCRIPT } from '../data/script/index.js';
export const S = SCRIPT.banos;
const V3 = THREE.Vector3, v1 = new V3();

// ------------------------------------------------------------------ breath: a few soft sprites, shared texture
let puffTex = null;
function puffTexture() {
  if (puffTex) return puffTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,248,236,.85)'); r.addColorStop(.45, 'rgba(255,240,222,.32)'); r.addColorStop(1, 'rgba(255,236,214,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); puffTex = new THREE.CanvasTexture(c); puffTex.colorSpace = THREE.SRGBColorSpace; return puffTex;
}
/** puffs(L, n) -> emit(pos, dir, {size, life, rise, a}) ; tick(dt) is hooked by the caller */
export function createPuffs(L, n = 14) {
  const list = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0, fog: false })); s.visible = false; s.renderOrder = 20; L.addDyn(s); list.push({ s, t: 1, life: 1, v: new V3(), size: 1, a: .5 }); }
  let k = 0; return {
    tint(c) { for (const q of list) q.s.material.color.set(c); },
    emit(pos, dir, { size = .34, life = 1.5, rise = .35, a = .5, speed = .9 } = {}) { const q = list[k++ % n]; q.s.position.copy(pos); q.v.copy(dir).multiplyScalar(speed); q.v.y += rise; q.t = 0; q.life = life; q.size = size; q.a = a; q.s.visible = true; },
    tick(dt) { for (const q of list) if (q.s.visible) { q.t += dt; const u = q.t / q.life; if (u >= 1) { q.s.visible = false; continue; } q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-1.6 * dt)); q.v.y += .12 * dt; const sc = q.size * (1 + 3.2 * u); q.s.scale.set(sc, sc, 1); q.s.material.opacity = q.a * Math.sin(Math.min(1, u * 5) * 1.5708) * (1 - u) * (1 - u); } },
  };
}
export const muzzle = (m, out = new V3()) => out.set(m.pos.x + Math.sin(m.yaw) * 1.42, m.pos.y + 1.52, m.pos.z + Math.cos(m.yaw) * 1.42);

// ------------------------------------------------------------------ the handling itself
/** createHandling(L) -> H. H.zone({walk, walkCap, jog, cap, stress(pos,m)->per second, silent, still}); H.T hidden tension; H.shies, H.jogTime */
export function createHandling(L) {
  const H = { T: 0, Z: {}, rein: false, shies: 0, jogTime: 0, reinTime: 0, warned: false, breath: 1, puffs: createPuffs(L), onShy: null, creep: 0 };
  H.zone = z => { H.Z = z || {}; H.warned = false; if (z?.T != null) H.T = z.T; };
  const sfx = (id, o) => G.audio?.sfx?.(id, o);
  L.on('footstep', e => { const p = G.player; if (!p?.horse || e.actor !== p.horse || e.foot !== 0) return; const v = Math.abs(p.horse.v), k = smooth(1.2, 6, v); sfx('bells', { pos: p.pos, vol: .1 + .6 * k, rate: .9 + .5 * k });
    if (H.Z.sparks && v > 3.2 && G.terrain?.surfaceAt?.(p.pos.x, p.pos.z) === 'rock') G.fx?.burst?.('spark', v1.set(p.horse.pos.x, p.horse.pos.y + .05, p.horse.pos.z), { n: 5 }); }); // Betanzos: their shoes struck fire from the stone
  L.tick(dt => {
    const p = G.player, m = p?.horse; H.puffs.tick(dt); if (!p) return; if (!m) { p.speedCap = null; return; } const Z = H.Z, I = G.input, play = G.mode === 'play';
    const rein = play && (I.down('block') || I.down('dodge')); H.rein = rein; if (rein) H.reinTime += dt;
    let s = Z.stress ? Z.stress(p.pos, m) || 0 : 0; if (Z.walk && m.v > 3) s += .04;
    if (rein) H.T -= dt * (Math.abs(m.v) < .5 ? .6 : .42); else if (s > 0) H.T += s * dt; else H.T -= dt * (Z.settle ?? .07); H.T = clamp(H.T, 0, 1);
    // gait: at a walk he is yours; as he winds up he offers a jog whether you asked or not
    if (Z.walk) { const jog = smooth(.5, .82, H.T); p.speedCap = rein ? 1.25 : lerp(Z.walkCap ?? 2.15, Z.jog ?? 4.1, jog); if (m.v > 2.9) H.jogTime += dt; } else p.speedCap = Z.cap ?? null;
    if (Z.still && play && !rein && H.T > .55) { const k = (H.T - .55) * 1.1 * dt; m.pos.x += Math.sin(m.yaw) * k; m.pos.z += Math.cos(m.yaw) * k; H.creep += k; } // he will not stand: a step, another
    if (H.T > .74 && !H.warned) { H.warned = true; m.clip?.('startle'); sfx('horse_snort', { pos: m.pos, vol: .7 }); } if (H.T < .5) H.warned = false;
    if (H.T >= 1) { H.T = .5; H.shies++; H.warned = false; m.refuse?.('fear'); const side = (H.shies % 2 ? 1 : -1) * .5; m.pos.x += Math.cos(m.yaw) * side; m.pos.z -= Math.sin(m.yaw) * side; H.onShy?.(); }
    // breath you can see and hear. Slow and long when he is easy; short and hard when he is not.
    H.breath -= dt; if (H.breath <= 0) { const t = H.T; H.breath = lerp(3.1, .62, t) * (m.v > 6 ? .6 : 1); const q = muzzle(m), d = v1.set(Math.sin(m.yaw), -.25, Math.cos(m.yaw)); H.puffs.emit(q, d, { size: lerp(.26, .4, t), life: lerp(1.9, 1.1, t), a: lerp(.34, .62, t), speed: lerp(.7, 1.9, t) }); if (t > .35) H.puffs.emit(q, d.set(Math.sin(m.yaw + .3), -.2, Math.cos(m.yaw + .3)), { size: .3, life: 1.1, a: .4 * t, speed: 1.6 }); if (t > .45 && Math.random() < t) sfx('horse_snort', { pos: m.pos, vol: .25 + .4 * t, rate: 1 + .2 * t }); }
  });
  return H;
}

// ------------------------------------------------------------------ the boy on the crupper
/** seat an actor behind the saddle of a mount. Returns undo(). */
export function pillion(actor, mount) {
  const seat = mount.seat, o = new THREE.Object3D(); (seat.parent || mount.root).add(o); o.position.copy(seat.position); o.quaternion.copy(seat.quaternion); o.translateZ(-.78); o.translateY(-.06);
  actor.anchor = o; actor.ghost = true; actor.pillion = mount; actor.anim?.setStance?.('ride'); actor.human?.expression?.('closed');
  return () => { o.removeFromParent(); if (actor.anchor === o) actor.anchor = null; actor.pillion = null; actor.anim?.setStance?.('relaxed'); };
}
export function unpillion(actor, x, z, yaw) { const o = actor.anchor; if (o) { o.removeFromParent(); actor.anchor = null; } actor.pillion = null; actor.ghost = false; actor.anim?.setStance?.('relaxed'); actor.place(x, z, yaw); }

// ------------------------------------------------------------------ speech. Own-tongue lines (the player reads them, Soto does not) are set in italic.
const OWN = { veil_speech: [1, 2, 3, 4], veil_silence: [0], hernando_arrives: [2], he_speaks: [0, 2, 3], he_counts: [0, 1], banos_mats__promise: [1], banos_mats__ask: [1], cup: [0, 2, 3], banos_cup__after: [1], banos_cup__pour: [0, 1, 2], cup_returned: [0, 1], cup_silver: [1], horse_question: [0, 3], banos_horse__fringe: [0], banos_horse__short: [0], those_who_moved: [0], he_answers: [0] };
function ownStyle(on) { try { if (!document.getElementById('banos-own')) { const st = document.createElement('style'); st.id = 'banos-own'; st.textContent = '.dlg.own .dlg-text{font-style:italic;letter-spacing:.01em}.dlg.own .dlg-name{font-style:italic}'; document.head.append(st); } document.querySelector('.dlg')?.classList.toggle('own', !!on); } catch { } }
/** say a beat of the script by id. who(castId) may map a speaker to an actor. opts: {walk, only:[indices], each(i,line) before each line} */
export async function beat(L, id, opts = {}) {
  const lines = S[id] || []; try {
    for (let i = 0; i < lines.length; i++) { if (opts.only && !opts.only.includes(i)) continue; const [who, text, o] = lines[i], a = opts.who?.(who, i) || (who === 'pizarro' ? L.actor('piz') : null) || who; ownStyle(OWN[id]?.includes(i)); await opts.each?.(i, lines[i]); await L.guard(G.ui.dialogue([{ who: a, text, mood: o?.mood }], opts.walk != null ? { walk: opts.walk } : {})); }
  } finally { ownStyle(false); }
}
/** one bark from the script, never twice in a row */
let lastBark = ''; export function bark(kind, who) { const list = S.barks[kind] || [], pick = list.filter(t => t !== lastBark); const t = pick[Math.floor(Math.random() * pick.length)]; if (!t) return; lastBark = t; G.ui.bark(who || G.player, t, 3.2); }
