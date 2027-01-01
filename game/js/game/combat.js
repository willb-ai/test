// Combat. Few, heavy, legible fights: every blow is raised before it falls, steel can answer it, and nobody here is fodder.
// This file: the ledger of a fight (blows, guards, parries, poise, death), rules, groups, champions. Minds are in combat_ai.js, the player's hands in combat_player.js, light in combat_fx.js.
import * as THREE from 'three';
import { G, emit, on, clamp, lerp, damp, dampAngle, wrapPi, dist2, yawTo, forward } from '../core/ctx.js';
import { Actor } from '../core/actor.js';
import { CLIPS } from '../chars/anim.js';
import { TYPES, matchup, MOVES, ARCH, STRONG, WEAK, archOf, weaponType, isShield } from './combat_data.js';
import { unseatRider } from './player_mount.js';
import { createCombatFx } from './combat_fx.js';
import { createAI } from './combat_ai.js';
import { createHands } from './combat_player.js';
import { createSantiago } from './combat_santiago.js';
export { TYPES, matchup, MOVES, ARCH } from './combat_data.js';
export const demo = async (GG, q) => (await import('./combat_demo.js')).demo(GG, q);

const v = new THREE.Vector3(), w = new THREE.Vector3(), FREE = { nonLethal: false, invincible: false, noAttack: false, noRetreat: false, protect: null, protectHits: 4, attackers: null, ranged: undefined, onPlayerDown: null, damageTaken: 1, damageDealt: 1, maxAttackers: 2, callouts: true };
const DIFF = { story: 0.55, normal: 1, hard: 1.35 };
export function createCombat() {
  const fx = createCombatFx(), groups = new Map(); let rules = { ...FREE }, gen = 0, slowK = null, lastCall = -99, calls = new Map(), duel = null;
  const sfx = (id, pos, o) => id && G.audio?.sfx?.(id, { pos: pos?.pos || pos, ...o });
  // ---------------------------------------------------------------- each fighter's private ledger
  function cb(a) { return a._cb ||= { poise: poiseMax(a), max: poiseMax(a), rest: 9, act: null, block: false, blockT: 9, parryOk: 0, stag: 0, open: 0, down: 0, brace: false, root: 0, arch: archOf(a), group: null, hurtT: 9, threat: -9, sane: 0 }; }
  function poiseMax(a) { return a === G.player ? 58 : ARCH[archOf(a)].poise; }
  const typeOf = a => a.horse ? 'horse' : a === G.player ? 'sword' : a._cb?.type || ARCH[cb(a).arch].type;
  const civil = a => cb(a).arch === 'civil' && !a.combatant;
  const hostile = (a, b) => b && a !== b && !b.dead && !b.removed && !b.nonCombat && (a.brain?.force === b || b.brain?.force === a && a !== G.player || (a.faction !== b.faction && a.faction !== 'neutral' && b.faction !== 'neutral' && !civil(b)));
  const chest = (a, out = v) => out.copy(a.pos).setY(a.pos.y + (a.horse ? 0.5 : a.height * 0.72));
  const facing = (a, p, half = 1.15) => Math.abs(wrapPi(yawTo(a.pos, p.pos || p) - a.yaw)) < half;
  const push = (a, x, z) => { if (a.ext) { a.ext.x += x; a.ext.z += z; } else { a.vel.x += x; a.vel.z += z; } };
  const mod = (k, d = 1) => G.progress?.mod?.(k, d) ?? d, has = k => !!G.progress?.has?.(k); // arts learned on the road
  const freeze = s => { C.hitstop = Math.max(C.hitstop, s); };
  const shake = s => { if (G.mode === 'play') G.director?.shake?.(s); };
  /** a rare word, set small, when the right weapon meets the wrong man */
  function call(pos, text, key, color = '#f3dca6') { if (!rules.callouts || G.time - lastCall < 7) return; const n = calls.get(key) || 0; if (n >= 2) return; calls.set(key, n + 1); lastCall = G.time; G.fx.text?.(w.copy(pos).setY(pos.y + 0.55), text, { color, size: 0.8 }); }

  // ---------------------------------------------------------------- acts: one blow from first breath to recovery
  /** start a move. o: {target, hold (player charging), onDone} */
  function begin(a, move, o = {}) {
    const m = typeof move === 'string' ? MOVES[move] : move, B = cb(a); if (!m || a.dead) return null; if (B.act) end(a, false); lower(a);
    const h = a.anim.play(m.clip, { speed: 1, upper: !!m.upper || !!a.horse, fade: m.wind > 0.5 ? 0.18 : 0.07 }), natural = Math.max(0.05, h.hit || 0.3);
    const act = B.act = { m, t: 0, natural, target: o.target || null, hit: new Set(), stage: 0, hold: !!o.hold, charge: 0, done: o.onDone, dir: null, speed: 1, glint: false, power: 1 };
    // the raise is slow and hangs at the top; the fall is as fast as an arm can make it
    act.fall = Math.min(natural * 0.52, m.wind * 0.6); act.peak = natural - act.fall; const raise = m.wind - act.fall; if (raise > act.peak * 1.08 || o.hold) { act.slow = true; act.h = a.anim.play(m.clip, { speed: clamp(act.peak / Math.max(0.05, raise), 0.05, 4), upper: !!m.upper || !!a.horse, fade: Math.min(0.2, raise * 0.5) }); } else act.h = natural / m.wind > 1.02 || natural / m.wind < 0.98 ? a.anim.play(m.clip, { speed: natural / m.wind, upper: !!m.upper || !!a.horse, fade: 0.07 }) : h;
    if (a !== G.player) a.human.expression?.('anger'); return act;
  }
  function end(a, ok = true) { const B = cb(a), c = B.act; if (!c) return; B.act = null; if (c.sw) c.sw.live = false; c.done?.(ok); if (a !== G.player) a.human.expression?.('stern'); }
  /** break off whatever he was doing */
  function interrupt(a) { if (cb(a).act) { end(a, false); } }
  function stepAct(a, dt) {
    const B = cb(a), c = B.act, m = c.m, T = c.target; if (T && (T.removed || (T.dead && c.t < m.wind - 0.1 && a !== G.player && !m.shot))) { end(a, false); a.anim.stop?.(0.25); return; }
    if (c.hold) { c.charge += dt; const top = m.wind - c.fall - 0.02; if (c.t + dt > top) { c.t = top; if (c.h && !c.hung) { c.hung = true; } a.anim.seek && c.h?.active && hang(a, c); aim(a, c, dt, 5); a.vel.x *= Math.exp(-9 * dt); a.vel.z *= Math.exp(-9 * dt); return; } }
    c.t += dt; const left = m.wind - c.t;
    if (left > 0.1 && T) aim(a, c, dt, a === G.player ? 16 : left > 0.3 ? 7 : 2.2);
    if (!c.glint && left < 0.36 && a !== G.player && (T === G.player || T === rules.protect || m.unblockable)) { c.glint = true; fx.glint(a, { danger: m.unblockable, dur: m.unblockable ? 0.5 : 0.36 }); if (m.unblockable) sfx('sword_draw', a, { vol: 0.5, rate: 0.6 }); }
    if (c.slow && c.stage === 0 && left <= c.fall) { c.stage = 1; c.h = a.anim.play(m.clip, { speed: 1, upper: !!m.upper || !!a.horse, fade: 0.05 }); a.anim.seek?.(c.peak); fall(a, c); } else if (!c.slow && c.stage === 0 && left <= c.fall) { c.stage = 1; fall(a, c); }
    // ground won during the swing, never through the other man
    if (!a.horse) { const win = c.fall + 0.1, f = left < win && left > -0.06; let s = 0; if (f && m.lunge) { let want = m.lunge; if (T) want = clamp(dist2(a.pos, T.pos) - (a.radius + T.radius + (m.riposte ? 0.6 : 0.85)), -0.2, m.lunge + 0.5); s = want / (win + 0.06); } const k = 1 - Math.exp(-(f ? 26 : 12) * dt), y = c.dir ?? a.yaw; if (a.ext) { a.ext.x += (Math.sin(y) * s - a.ext.x) * k; a.ext.z += (Math.cos(y) * s - a.ext.z) * k; return stage(a, c, left, dt); } a.vel.x += (Math.sin(y) * s - a.vel.x) * k; a.vel.z += (Math.cos(y) * s - a.vel.z) * k; }
    stage(a, c, left);
  }
  function stage(a, c, left) {
    const m = c.m; if (c.stage === 1 && left <= 0) { c.stage = 2; if (m.shot) loose(a, c); else strike(a, c); if (m.dust) { forward(a.yaw, v).multiplyScalar(1.5).add(a.pos); G.fx.burst('dust', v, { n: 22 }); if (dist2(a.pos, G.player?.pos || a.pos) < 12) shake(0.3); } }
    else if (c.stage === 2 && left > -0.08 && !m.shot) strike(a, c);
    if (c.t > m.wind + 0.05 && c.sw) c.sw.live = false; if (c.t >= m.wind + m.rec) end(a, true);
  }
  function hang(a, c) { if (!c.pin) { c.pin = true; c.h = a.anim.play(c.m.clip, { speed: 0.001, fade: 0.06 }); a.anim.seek?.(c.peak * 0.92); } }
  function fall(a, c) { const m = c.m; sfx(m.swing, a, { vol: m.heavy ? 1 : 0.7, rate: m.heavy ? 0.8 : 1 }); if (!m.shot) c.sw = fx.swish(a, m); if (a === G.player) c.dir ??= a.yaw; else c.dir = a.yaw; if (a !== G.player && m.heavy) sfx('shout_m', a, { vol: 0.5 }); emit('swing', { actor: a, target: c.target, heavy: !!m.heavy }); }
  function aim(a, c, dt, k) { if (!c.target || a.horse) return; const y = yawTo(a.pos, c.target.pos); a.yaw = dampAngle(a.yaw, y, k, dt); c.dir = null; }

  function strike(a, c) {
    const m = c.m, type = m.type || weaponType(a.weapon), p = rules.protect; let n = c.hit.size;
    if (c.target && c.target === p && a.brain?.force === p) { if (c.hit.has(p)) return; if (dist2(a.pos, p.pos) < m.reach + 0.5) { c.hit.add(p); shield(a, p, m, type); } return; }
    const L = []; for (const b of G.actors) { if (c.hit.has(b) || !hostile(a, b)) continue; if (a !== G.player && b !== c.target && b !== G.player && L.length) continue; const d = dist2(a.pos, b.pos), dy = Math.abs(b.pos.y - a.pos.y); if (d > m.reach + b.radius || dy > (a.horse || b.horse ? 2.4 : 1.7)) continue; if (d > 0.55 && !facing(a, b, m.arc)) continue; if (a !== G.player && b.withdrawn) continue; L.push([b, d + (b === c.target ? -9 : 0)]); }
    L.sort((x, y) => x[1] - y[1]); for (const [b] of L) { if (n >= (m.max || 1)) break; c.hit.add(b); const k = n ? 0.7 : 1; n++; land(a, b, m.dmg * k * c.power, { type, heavy: m.heavy, unblockable: m.unblockable, poise: m.poise * (c.charged ? 1.9 : 1), knock: m.knock * (c.charged ? 1.5 : 1), crush: c.charged, riposte: m.riposte, blunt: m.blunt, move: m }); if (!cb(a).act) break; }
    if (c.stage === 2 && !c.hit.size && a === G.player && !c.wall) { c.wall = true; forward(a.yaw, w); v.copy(a.pos).setY(a.pos.y + 1.1); const r = G.world.raycast(v, w, m.reach * 0.75); if (r?.collider) { sfx('hit_metal', r.point, { vol: 0.5 }); fx.clash(r.point, 0.6); } }
  }
  function land(a, b, dmg, o) { if (a !== G.player && a.faction !== 'neutral' && b !== G.player && b !== duel?.actor) dmg *= 0.55; return damage(b, dmg, a, { ...o, melee: true }); } // soldiers trade blows all day; only you end it

  // ---------------------------------------------------------------- the one door every wound goes through
  /** info: {type, heavy, dir:{x,z}, unblockable, poise, knock, crush, riposte, melee, silent, lethal}. Returns damage actually done. */
  function damage(b, n, from = null, info = {}) {
    if (!b || b.dead || b.removed || !(n > 0)) return 0; const B = cb(b), P = b === G.player, src = from?.pos ? from : null, type = info.type || (src ? weaponType(from.weapon) : 'fist'), gm = G.mode; if (P && gm !== 'play') return 0;
    if (b.invuln > 0 && !info.ignoreInvuln) { if (P && src && info.melee && B.dodge && !B.dodgeTold) { B.dodgeTold = true; emit('evade', { actor: b, from }); hands.onDodged(from); } return 0; }
    const dx = info.dir ? info.dir.x : src ? b.pos.x - from.pos.x : 0, dz = info.dir ? info.dir.z : src ? b.pos.z - from.pos.z : 0, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l;
    const front = src ? facing(b, from, 1.25) : false, melee = !!info.melee, physical = type !== 'fall' && type !== 'fire' && type !== 'script';
    // ---- parry
    if (physical && melee && front && !info.unblockable && !info.riposte && B.parryOk > 0 && !b.horse) { parry(b, from, info); return 0; }
    // ---- guard
    let blocked = false; if (physical && B.block && front && !info.unblockable && !info.riposte && type !== 'horse') {
      const sh = isShield(b.offhand), missile = !melee, good = missile ? (sh ? 1 : type === 'sling' ? 0.45 : 0.2) : sh ? 0.92 : 0.76; blocked = true;
      const heavy = info.heavy || info.crush; v.copy(src ? from.pos : b.pos).sub(b.pos).setY(0).normalize().multiplyScalar(0.55).add(b.pos); v.y += (b.height || 1.7) * 0.72; fx.clash(v, heavy ? 1.5 : 1); sfx(sh ? 'hit_shield' : 'block', b, { vol: heavy ? 1 : 0.8 });
      B.poise -= (info.poise ?? 16) * (sh ? 0.45 : 0.7); B.rest = 0; if (P) hands.onBlocked(n, from, info, sh); push(b, nx * (heavy ? 3.4 : 1.4), nz * (heavy ? 3.4 : 1.4)); freeze(P || from === G.player ? 0.035 : 0);
      if (info.crush || info.heavy && from === G.player && has('acero_toledo') || B.poise <= 0) { lower(b); stagger(b, from, 1.25, nx, nz); sfx('stagger', b); if (from === G.player) fx.opening(b, 1.1); n *= 0.35; } else n *= 1 - good;
    }
    // ---- what hits what
    const mk = info.type === 'script' || info.riposte ? 1 : matchup(type, typeOf(b)); n *= mk; if (from === G.player) { if (physical) n *= info.riposte ? mod('riposte') : type === 'shot' ? mod('damage_ranged') : from.horse ? mod('damage_mounted') : mod(info.heavy ? 'damage_heavy' : 'damage_light'); n *= rules.damageDealt * (C.blessed > 0 ? 1.3 : 1); if (B.stag > 0 && !info.riposte) n *= 1.25; if (b.withdrawn) n *= 0.5; if (b.champion) n *= 0.85; } if (P) n *= rules.damageTaken * (DIFF[G.progress?.settings?.difficulty] ?? 1) * mod('damage_taken') * (melee ? 1 : mod('damage_taken_ranged'));
    if (from === G.player && !blocked) { if (mk >= STRONG && (info.heavy || info.crush || type === 'horse' || type === 'shot')) call(chest(b), 'Golpe maestro', 'up' + type); else if (mk <= WEAK) fx.clash(chest(b), 0.7); } // it glances; the eye can see that
    n = Math.max(blocked ? 0 : 1, Math.round(n)); if (rules.invincible && P) n = 0; if (P && n >= b.hp && !rules.onPlayerDown && G.progress?.mercy?.()) { n = Math.max(0, Math.ceil(b.hp) - 1); b.invuln = 1.2; slow(0.4, 0.8); } if (b.essential || b.protected) n = Math.min(n, Math.max(0, Math.ceil(b.hp - 1)));
    b.hp -= n; B.hurtT = 0; emit('hit', { target: b, from, amount: n, blocked, parried: false, type, heavy: !!info.heavy, riposte: !!info.riposte, strong: mk >= STRONG }); if (P && G.L?.score) G.L.score.hits++;
    b.brain?.onHurt?.(from, n); if (b.hp <= 0) { const yielded = b.yields; if (yielded) { b.hp = 1; yieldTo(b, from); return n; } kill(b, from, { ...info, type, nx, nz }); return n; }
    if (blocked || info.silent) return n;
    // ---- flesh
    chest(b); v.x -= nx * 0.25; v.z -= nz * 0.25; if (physical) { fx.hit(v, w.set(nx, 0.3, nz), info.heavy || info.riposte); sfx(type === 'sling' ? 'stone_hit' : 'hit_flesh', b, { vol: info.heavy ? 1 : 0.8 }); } b.anim.flinch?.(nx, nz, clamp(n / 30, 0.35, 1.2));
    if (P || from === G.player) { freeze(info.riposte ? 0.1 : info.heavy || info.crush ? 0.085 : P ? 0.06 : 0.045); shake(P ? clamp(n / 60, 0.14, 0.45) : info.heavy || info.riposte ? 0.24 : 0.1); } if (P) { b.invuln = Math.max(b.invuln, 0.42); }
    B.poise -= info.poise ?? clamp(n, 8, 60); B.rest = 0; const kn = info.knock ?? (info.heavy ? 4 : 1.5), armour = B.act?.m.armour && B.act.stage < 2;
    if (b.horse) { if (B.poise <= 0) { B.poise = B.max; if (info.heavy || type === 'sling' || type === 'spear') unhorse(b, from); else b.play('hit', { upper: true }); } return n; }
    if (B.poise <= 0) { interrupt(b); if (kn >= 5 || type === 'horse' || info.crush) knockdown(b, nx, nz, kn); else stagger(b, from, info.riposte ? 1.5 : 1.15, nx, nz, kn); if (from === G.player && !info.riposte && kn < 5) fx.opening(b, 1.05); }
    else if (!armour) { push(b, nx * kn, nz * kn); if (!B.act || B.act.stage === 0 && !P) { if (B.act) interrupt(b); b.play('hit'); B.stag = Math.max(B.stag, P || b.champion ? 0.2 : 0.34); b.stun = Math.max(b.stun, B.stag); } }
    return n;
  }
  function parry(b, from, info = {}) {
    const P = b === G.player, B = cb(b), F = cb(from), big = ['captain', 'capitan'].includes(F.arch) || from.champion; chest(b, v).lerp(chest(from, w), 0.5); B.parryOk = 0; B.blockT = 9; fx.parry(v, big ? 1.25 : 1); sfx('parry', b); sfx('hit_metal', b, { vol: 0.5, rate: 1.25 }); b.play('parry'); B.stag = 0; b.yaw = yawTo(b.pos, from.pos);
    F.poise -= big ? 72 : 999; F.rest = 0; interrupt(from); const broke = F.poise <= 0; if (broke) stagger(from, b, 1.55, Math.sin(b.yaw), Math.cos(b.yaw), 2.4); else { from.play('hit'); F.stag = 0.55; from.stun = 0.55; from.vel.set(Math.sin(b.yaw) * 3, 0, Math.cos(b.yaw) * 3); }
    F.open = broke ? 1.5 : 0.5; if (P) { freeze(0.13); shake(0.18); hands.onParry(from, broke); G.progress?.add?.({ fe: 2 }); if (from.faction !== b.faction) fx.opening(from, F.open); } emit('hit', { target: b, from, amount: 0, blocked: true, parried: true, type: info.type }); emit('parry', { actor: b, from, broke });
  }
  /** rules.protect: a blade meant for someone who must not die. Steel, a raised guard, or the governor's own hand stops it */
  function shield(a, X, m, type) {
    const p = G.player, B = p && cb(p), near = p && !p.dead && (dist2(p.pos, a.pos) < 2.9 || dist2(p.pos, X.pos) < 2.1); let how = null;
    if (near && (B.parryOk > 0 || B.saveOk > 0)) how = 'parried'; else if (near && B.block) how = 'blocked'; else if (p && !p.dead) { const ax = X.pos.x - a.pos.x, az = X.pos.z - a.pos.z, t = clamp(((p.pos.x - a.pos.x) * ax + (p.pos.z - a.pos.z) * az) / (ax * ax + az * az || 1)); if (Math.hypot(a.pos.x + ax * t - p.pos.x, a.pos.z + az * t - p.pos.z) < 0.62) how = 'hand'; }
    const S = C.guarding; if (how === 'parried') { S.parries++; parry(p, a, { type }); cb(a).sane++; } else if (how === 'blocked') { S.blocks++; chest(p).lerp(chest(a, w), 0.5); fx.clash(v, 1.4); sfx('block', p); stagger(a, p, 0.7, Math.sin(p.yaw), Math.cos(p.yaw), 3); cb(a).sane += 0.5; freeze(0.05); }
    else if (how === 'hand') { S.wounds++; S.hand = true; const keep = rules.invincible; p.hp = Math.max(1, p.hp - 9); rules.invincible = keep; p.play('hit'); fx.hit(chest(p), w.set(0, 1, 0), false); sfx('hit_flesh', p); freeze(0.12); shake(0.3); cb(a).sane += 2; emit('hand-wound', { actor: p, from: a }); emit('hit', { target: p, from: a, amount: 9, blocked: false, parried: false, type }); stagger(a, p, 1.4, Math.sin(a.yaw + Math.PI), Math.cos(a.yaw + Math.PI), 2); }
    else { S.hits++; X.anim.flinch?.(Math.sin(a.yaw), Math.cos(a.yaw), 0.8); fx.hit(chest(X), w.set(Math.sin(a.yaw), 0.3, Math.cos(a.yaw)), false); sfx('hit_flesh', X); freeze(0.06); emit('protect-hit', { target: X, from: a, hits: S.hits, max: rules.protectHits }); if (S.hits >= rules.protectHits) { if (rules.onProtectLost) rules.onProtectLost(X); else G.L?.fail?.('He was worth more than all of us, and he died on your own men’s swords.'); } return; }
    emit('protect-save', { how, target: X, from: a, parries: S.parries, blocks: S.blocks, hits: S.hits }); if (cb(a).sane >= (rules.saneAfter ?? 2)) { a.brain && (a.brain.force = null); cb(a).calm = true; a.brain?.standDown?.(); emit('protect-calmed', { actor: a }); }
  }
  // ---------------------------------------------------------------- bodies
  function stagger(a, from, dur, nx = 0, nz = 0, k = 2) { if (a.dead || a.horse) return; const B = cb(a); interrupt(a); lower(a); B.stag = dur; B.poise = B.max; a.stun = Math.max(a.stun, dur); push(a, nx * k, nz * k); a.play('stagger', { speed: 1.15 / Math.max(0.6, dur) }); a.human.expression?.('pain'); B.face = 0.6; emit('stagger', { actor: a, from }); }
  function knockdown(a, nx, nz, k = 5) { if (a.dead || a.horse) return; const B = cb(a); interrupt(a); lower(a); const up = a === G.player ? 1.0 : 1.9; B.stag = up + 1.3; B.down = up; B.poise = B.max; a.stun = Math.max(a.stun, B.stag); if (a === G.player) a.invuln = Math.max(a.invuln, up + 0.9); a.yaw = Math.atan2(-nx, -nz); push(a, nx * k, nz * k); a.play('knockdown', { hold: true }); G.fx.burst('dust', a.pos, { n: 12 }); sfx('stagger', a); }
  function raise(a, hold = 0.8) { const B = cb(a); if (a.dead || B.act || B.stag > 0 || a.horse) return; if (!B.block) { B.block = true; B.blockT = 0; a.play('block', { hold: true }); } B.hold = hold; }
  function lower(a) { const B = cb(a); if (!B.block) return; B.block = false; B.parryOk = 0; if (a.anim.clip === 'block') a.anim.stop?.(0.16); }
  function kill(a, from, info = {}) {
    const B = cb(a), P = a === G.player; a.hp = 0; interrupt(a); lower(a); const soft = rules.nonLethal && info.lethal !== true; if (P && rules.onPlayerDown) { a.hp = 1; knockdown(a, info.nx || 0, info.nz || 1, 4); rules.onPlayerDown(from); return; }
    if (a.horse) unhorse(a, from, true); a.dead = true; a.downed = soft; a._go?.done(false); a._follow = null; a.stun = 0; a.human.expression?.(soft ? 'pain' : 'closed'); const nx = info.nx || 0, nz = info.nz || 0, heavy = info.heavy || info.crush || info.type === 'horse' || info.type === 'shot'; a.vel.set(nx * (heavy ? 3.4 : 1.2), 0, nz * (heavy ? 3.4 : 1.2));
    if (!a.isMount) { if (nx || nz) { const y = Math.atan2(-nx, -nz); if (heavy) a.yaw = y; } a.play(soft ? (heavy ? 'knockdown' : 'death_kneel') : a.champion || B.arch === 'captain' ? 'death_kneel' : heavy ? 'death2' : 'death1', { hold: true }); } else a.clip ? a.clip('death') : a.play('death');
    sfx('death_m', a, { vol: 0.7 }); chest(a); if (!soft && (nx || nz)) G.fx.burst('blood', v, { n: 4, dir: w.set(nx, 0.4, nz) }); B.fallen = G.time; emit('death', { actor: a, from, nonLethal: soft, type: info.type });
    if (from === G.player) { if (G.L?.score) G.L.score.kills++; freeze(0.1); hands.onKill(a); G.progress?.add?.({ fe: a.champion ? 15 : 4 }); } if (duel && a === duel.actor) { slow(0.3, 1.1); duel.end('death'); }
    if (P) { hands.reset(); slow(0.35, 1.2); G.L?.fail?.(why(from, info.type)); }
  }
  const why = (from, t) => t === 'fall' ? 'The mountain took you.' : t === 'sling' ? 'A stone found you.' : t === 'horse' ? 'Ridden down.' : from?.champion ? `${from.name} was the better man today.` : 'You fell, and the company with you.';
  /** out of the saddle, hard */
  function unhorse(a, from, dying = false) { const m = a.horse; if (!m) return; const nx = Math.cos(m.yaw), nz = -Math.sin(m.yaw); m.v = Math.min(m.v || 0, 3); emit('unhorsed', { actor: a, from, mount: m }); if (a === G.player) { a.unseat?.(from); if (a.horse) return; } else { unseatRider(a, { clip: null }); a.anim.setStance('combat'); if (/lance/.test(a.weapon)) { a.human.equip('R', 'sword'); a.weapon = 'sword'; } } sfx('horse_neigh', m); if (!dying && !a.dead) { knockdown(a, nx, nz, 3); if (a.brain?.ride) a.brain.ride = null; } }
  /** legs bound: horse and man both go down */
  function trip(m, from) { if (!m || m.dead) return; const r = m.rider; m.v = 0; m.stun = 3.4; m.clip?.('death'); m.tripped = 3.6; sfx('bolas', m); sfx('horse_neigh', m); G.fx.burst('dust', m.pos, { n: 26 }); if (r) { unhorse(r, from); if (!r.dead) damage(r, 14, from, { type: 'fall', silent: true }); } emit('tripped', { mount: m, from }); }
  function yieldTo(a, from) { interrupt(a); lower(a); a.stun = 0; a.brain = null; a.nonCombat = true; a.yielded = true; a.vel.set(0, 0, 0); a.anim.stop?.(0.3); a.anim.setStance('kneel'); a.human.expression?.('stern'); slow(0.35, 1.0); emit('yield', { actor: a, from }); if (duel?.actor === a) duel.end('yield'); }

  // ---------------------------------------------------------------- things thrown
  function loose(a, c) {
    const m = c.m, T = c.target, p = fx.tip(a, new THREE.Vector3(), 0.7); if (a.pos.y + 0.9 > p.y) p.y = a.pos.y + 1.7; const at = new THREE.Vector3(), sp = m.speed; if (T) { chest(T, at); if (T.horse) at.y -= 0.35; const t0 = at.distanceTo(p) / sp, lead = a === G.player ? 0 : 0.62; at.x += (T.horse ? T.horse.vel.x : T.vel.x) * t0 * lead; at.z += (T.horse ? T.horse.vel.z : T.vel.z) * t0 * lead; } else { forward(a.yaw, at).multiplyScalar(18).add(a.pos); at.y += 1; }
    const acc = m.shot === 'bolt' ? 0.022 : m.shot === 'ball' ? 0.045 : 0.03, d = at.distanceTo(p); at.x += (Math.random() - 0.5) * d * acc * 2; at.z += (Math.random() - 0.5) * d * acc * 2; at.y += (Math.random() - 0.5) * d * acc; shoot(a, { kind: m.shot, from: p, at, speed: sp, dmg: m.dmg, type: m.type, poise: m.poise, high: m.clip === 'sling' && sp < 25 });
    sfx(m.shot === 'bolt' ? 'crossbow' : m.shot === 'ball' ? 'arquebus' : m.shot === 'bolas' ? 'bolas' : m.type === 'sling' ? 'sling' : 'swing', a); if (m.shot === 'ball') { G.fx.burst('smoke', p, { n: 18, dir: forward(a.yaw, w) }); G.fx.burst('ember', p, { n: 8, dir: w }); }
  }
  /** o: {kind, from, at | dir, speed, dmg, type, poise, high, pierce} ballistic shot with honest drop */
  function shoot(owner, o) {
    const grav = o.kind === 'ball' ? 1.5 : o.kind === 'bolt' ? 3.5 : 9.8, vel = new THREE.Vector3(); if (o.dir) vel.copy(o.dir).multiplyScalar(o.speed); else { const dx = o.at.x - o.from.x, dz = o.at.z - o.from.z, dy = o.at.y - o.from.y, d = Math.hypot(dx, dz) || 0.1, s2 = o.speed * o.speed, disc = s2 * s2 - grav * (grav * d * d + 2 * dy * s2); const th = disc > 0 ? Math.atan((s2 + (o.high && d > 9 && d < 30 ? 0 : -1) * Math.sqrt(disc)) / (grav * d)) : Math.PI / 4; const ang = o.high && d > 9 && disc > 0 ? Math.min(0.62, Math.max(th > 0.9 ? 0.5 : th, 0.3)) : th; let sp = o.speed; if (o.high && d > 9) { const k = d * d * grav / (2 * Math.cos(ang) ** 2 * Math.max(0.5, d * Math.tan(ang) - dy)); sp = Math.sqrt(k); } vel.set(dx / d * Math.cos(ang) * sp, Math.sin(ang) * sp, dz / d * Math.cos(ang) * sp); }
    const nose = new THREE.Vector3(), R = o.kind === 'bolas' ? 0.62 : o.kind === 'stone' ? 0.16 : 0.12;
    return fx.shot({ kind: o.kind, from: o.from, vel, grav, owner, shadow: o.type === 'sling' && owner !== G.player, tone: o.kind === 'stone' ? [0.62, 0.56, 0.46] : null, life: 5, test(s, a, b) {
      for (const t of G.actors) { if (t === owner || t.dead || t.removed || t.isMount || t.nonCombat) continue; if (owner ? !hostile(owner, t) : false) continue; const ht = t.horse ? 3 : t.height, y0 = t.horse ? t.horse.pos.y : t.pos.y, r = (t.horse ? 0.75 : t.radius) + R, dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-6, k = clamp(((t.pos.x - a.x) * dx + (t.pos.z - a.z) * dz) / L2), px = a.x + dx * k - t.pos.x, pz = a.z + dz * k - t.pos.z, y = lerp(a.y, b.y, k); if (px * px + pz * pz > r * r || y < y0 - 0.1 || y > y0 + ht + 0.15) continue;
        nose.set(a.x + dx * k, y, a.z + dz * k); return meet(s, t, nose); }
      const g = G.world.terrainAt(b.x, b.z); if (b.y < g) { b.y = g + 0.03; G.fx.burst(o.kind === 'stone' || o.kind === 'ball' ? 'dust' : 'stone', b, { n: 5 }); sfx('stone_hit', b, { vol: 0.35 }); return true; }
      w.copy(b).sub(a); const l = w.length(); if (l > 1e-3) { const r = G.world.raycast(a, w.multiplyScalar(1 / l), l); if (r?.collider) { b.copy(r.point); G.fx.burst('stone', b, { n: 5 }); sfx('stone_hit', b, { vol: 0.5 }); return true; } } return false; } });
    function meet(s, t, at) { const B = cb(t), d = Math.hypot(vel.x, vel.z) || 1, dir = { x: s.vel.x / d, z: s.vel.z / d };
      if (o.kind === 'bolas') { if (t.invuln > 0) return false; if (t.horse) { trip(t.horse, owner); return true; } if (B.block && isShield(t.offhand) && facing(t, owner || at, 1.2)) { fx.clash(at); sfx('hit_shield', t); return true; } damage(t, o.dmg, owner, { type: 'bolas', dir, poise: 5, knock: 0.5 }); B.root = t === G.player ? 1.5 : 2.5; sfx('bolas', t); emit('bound', { actor: t, from: owner }); return true; }
      if (t.invuln > 0) { damage(t, 1, owner, { type: o.type, dir }); return false; }
      const head = at.y > (t.horse ? t.horse.pos.y + 2.55 : t.pos.y + t.height * 0.84), k = head && owner === G.player ? 1.5 : 1; damage(t, o.dmg * k, owner, { type: o.type, dir, heavy: o.type === 'shot', poise: o.poise, knock: o.kind === 'ball' ? 6 : o.type === 'shot' ? 3 : 2 }); if (owner === G.player) hands.onShot(t, head); return true; }
  }

  // ---------------------------------------------------------------- companies of men, and when they have had enough
  function groupOf(name) { let g = groups.get(name); if (!g) groups.set(name, g = { name, all: new Set(), total: 0, lost: 0, broken: false, captain: null, exit: null, noRetreat: false, t: Math.random() * 0.3 }); return g; }
  function enlist(a, name) { const B = cb(a), g = groupOf(name || a.faction); if (B.group === g) return g; B.group?.all.delete(a); B.group = g; g.all.add(a); g.total++; if (ARCH[B.arch].leads) g.captain = a; return g; }
  function stepGroup(g, dt) {
    if ((g.t -= dt) > 0) return; g.t = 0.3; let n = 0, nerve = 0; for (const a of g.all) { if (a.removed) { g.all.delete(a); continue; } if (!a.dead && !a.withdrawn) { n++; nerve += ARCH[cb(a).arch].nerve; } } if (g.broken || !n || g.noRetreat || rules.noRetreat || g.total < 3 || [...g.all][0]?.faction === G.player?.faction) return;
    const lost = 1 - n / g.total, cap = g.captain && (g.captain.dead || g.captain.withdrawn), line = nerve / n - (cap ? 0.22 : 0); if (lost >= line - 1e-6) retreat(g);
  }
  /** they go as they came: in order, shields to the enemy, then at a march */
  function retreat(g) { if (g.broken) return; g.broken = true; let i = 0; const men = [...g.all].filter(a => !a.dead && !a.removed && !a.withdrawn && !a.champion); for (const a of men) a.brain?.withdraw?.(i++, men.length, g); if (men[0]) { sfx('pututu', men[0]); emit('withdraw', { group: g.name, count: men.length, actors: men }); if (men[0].faction === 'inca') G.progress?.add?.({ fama: 5 }); } }

  // ---------------------------------------------------------------- one man
  /** {actor,name,title,quote,theme,yields,style:'mace'|'axe'|'steel'|'spear',arena:{x,z,r},intro:true} -> Promise<'death'|'yield'> */
  async function champion(o) {
    const a = o.actor, my = gen, p = G.player; if (!a) return; if (o.name) a.name = o.name; a.champion = true; a.yields = !!o.yields; a.title = o.title || a.title; const B = cb(a); B.max = B.poise = Math.max(120, B.max); a.maxHp = a.hp = o.hp || Math.max(a.maxHp, 340); duel?.end?.('replaced');
    let res; const over = new Promise(r => { res = r; }); duel = { actor: a, end: r => { duel = null; G.ui?.bossBar?.(null); G.audio?.intensity?.(0); res(r); } }; const mine = duel; giveBrain(a, { type: o.type, hold: true }); a.brain.style = o.style || (/porra|axe/.test(a.weapon) ? 'axe' : /spear|lance/.test(a.weapon) ? 'spear' : /champi|topa|macana/.test(a.weapon) ? 'mace' : 'steel'); a.brain.arena = o.arena || null; a.brain.sleep = true;
    if (o.intro !== false && p) { // a held shot and a name
      const was = G.mode; G.mode = 'cutscene'; G.input.clear(); p.vel.set(0, 0, 0); a.face(p); p.face?.(a); G.audio?.sfx?.('drum'); const y = yawTo(p.pos, a.pos), d = dist2(p.pos, a.pos), sx = Math.cos(y), sz = -Math.sin(y); const at = (k, s, h) => [lerp(p.pos.x, a.pos.x, k) + sx * s, a.pos.y + h, lerp(p.pos.z, a.pos.z, k) + sz * s];
      const shot = G.director.shot({ from: at(Math.max(0, 1 - 4.6 / d), -1.15, 0.42), to: at(Math.max(0, 1 - 3.7 / d), -0.8, 0.5), look: [a.pos.x + sx * 0.78, a.pos.y + 1.28, a.pos.z + sz * 0.78], fov: 34, fovTo: 31, dur: G.test?.auto ? 0.2 : 3.2, ease: 'inout', handheld: 0.1 }); a.play(a.faction === 'inca' ? 'raise_sword' : 'salute');
      await Promise.all([shot, G.ui?.champion?.({ actor: a, name: a.name, title: a.title, quote: o.quote, theme: o.theme })]); if (my !== gen) return new Promise(() => {}); G.director.release(); G.mode = was === 'cutscene' || was === 'play' ? 'play' : was; p.resetCamera?.(y, 0.16);
    }
    if (duel !== mine) return over; G.ui?.bossBar?.(a); G.audio?.music?.(o.music || 'champion', { fade: 1 }); a.brain.sleep = false; a.brain.hold = false; if (p && !p.horse) hands.setLock(a); return over;
  }

  // ---------------------------------------------------------------- contract
  const giveBrain = (a, o = {}) => ai.give(a, o);
  function spawnWave(list, { group = 'wave' + (++waveN), aggro = 40, ...o } = {}) { return list.map((s, i) => { const { brain, type, mounted, coat, ...spec } = s, a = new Actor(spec); a.wave = true; giveBrain(a, { type, aggro: s.aggro ?? aggro, group: s.group || group, ...o, ...brain }); if (mounted) ai.saddle(a, { coat }); return a; }); }
  let waveN = 0;
  const alive = key => G.actors.filter(a => !a.dead && !a.removed && !a.withdrawn && !a.nonCombat && !a.isMount && !civil(a) && (a.faction === key || a._cb?.group?.name === key)).length;
  function slow(k, dur) { slowK = { t: dur }; G.timeScale = k; slowK.k = k; }
  function update(dt) {
    const raw = G.rawDt || dt; if (slowK && (slowK.t -= raw) <= 0) { if (G.timeScale === slowK.k) G.timeScale = 1; slowK = null; } C.blessed = Math.max(0, C.blessed - dt);
    for (const a of G.actors) { const B = a._cb; if (!B) continue; if (a.dead) { if (a.wave && G.time - B.fallen > 22 && G.camera.position.distanceToSquared(a.pos) > 500) a.remove(); continue; }
      B.rest += dt; B.hurtT += dt; if (B.rest > 2.2) B.poise = Math.min(B.max, B.poise + B.max * 0.5 * dt); if (B.parryOk > 0) B.parryOk -= dt; if (B.saveOk > 0) B.saveOk -= dt; if (B.open > 0) B.open -= dt; if (B.root > 0) { B.root -= dt; a.vel.x *= Math.exp(-14 * dt); a.vel.z *= Math.exp(-14 * dt); } if (B.block) { B.blockT += dt; if (a !== G.player && (B.hold -= dt) <= 0) lower(a); }
      if (B.down > 0 && (B.down -= dt) <= 0) a.play('getup'); if (B.stag > 0) { B.stag -= dt; if (a.control) { const k = Math.exp(-7 * dt); a.vel.x *= k; a.vel.z *= k; } if (B.stag <= 0 && !a.dead) a.human.expression?.(a === G.player ? 'neutral' : 'stern'); } }
    hands.update(dt); ai.update(dt); for (const a of [...G.actors]) if (a._cb?.act && !a.removed) { if (a.stun > 0 && a !== G.player) { interrupt(a); continue; } stepAct(a, dt); } for (const g of groups.values()) stepGroup(g, dt); for (const a of G.actors) if (a.tripped > 0 && (a.tripped -= dt) <= 0) { a.human.stopClips?.(0.5); a.stun = 0; }
    saint.update(dt); fx.update(dt);
  }
  function reset() { gen++; rules = { ...FREE }; C.rules = rules; groups.clear(); duel = null; C.hitstop = 0; C.blessed = 0; C.guarding = fresh(); calls.clear(); lastCall = -99; if (slowK) { G.timeScale = 1; slowK = null; } fx.clear(); hands.reset(true); saint.reset(); ai.reset(); }
  const fresh = () => ({ parries: 0, blocks: 0, hits: 0, wounds: 0, hand: false });
  /** setRules({}) restores everything. {protect:actor, attackers:[actors], protectHits, saneAfter, onProtectLost}: your own men go for him */
  function setRules(o = {}) { const old = rules.protect; if (!Object.keys(o).length) { rules = { ...FREE }; } else Object.assign(rules, o); C.rules = rules; if (rules.protect !== old) { C.guarding = fresh(); if (old) { old.protected = false; for (const a of G.actors) if (a.brain?.force === old) a.brain.force = null; } } if (rules.protect) rules.protect.protected = true; if (o.attackers) for (const a of o.attackers) { if (!a.brain?.combat) giveBrain(a, { group: 'murder', aggro: 30 }); cb(a).sane = 0; cb(a).calm = false; a.brain.force = rules.protect; } if (o.ranged !== undefined) hands.setRanged(o.ranged); return rules; }
  const C = {
    hitstop: 0, blessed: 0, rules, guarding: fresh(), fx, groups, update, reset, damage, giveBrain, spawnWave, alive, champion, setRules,
    santiago: o => saint.call(o), get lock() { return hands.lock; }, setLock: a => hands.setLock(a), get duel() { return duel?.actor || null; },
    // for the other parts of this system, and for levels that want to stage a blow
    cb, typeOf, hostile, civil, chest, facing, begin, interrupt, raise, lower, stagger, knockdown, trip, unhorse, shoot, retreat: n => { const g = groups.get(n); if (g) retreat(g); }, group: groupOf, enlist, slow, freeze, shake, sfx, call, isShield,
    mount: (a, o) => ai.saddle(a, o), setRanged: (k, o) => hands.setRanged(k, o), get ranged() { return hands.ranged; }, get riposte() { return hands.riposte; },
    get engaged() { const p = G.player; return !!p && G.actors.some(a => a.brain?.combat && a.brain.target === p && !a.dead && !a.withdrawn && !a.nonCombat && dist2(a.pos, p.pos) < 26); },
  };
  const ai = C.ai = createAI(C), hands = createHands(C), saint = createSantiago(C);
  on('trample', ev => ai.trampled(ev)); return C;
}
