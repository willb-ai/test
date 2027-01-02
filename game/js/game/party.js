// The company on its feet: who is with you, how they walk, how they fight, what they will do if you ask, and how they come to trust you.
//
// G.party: recruit(id,{quiet}) -> Promise | setActive([up to 3 ids]) | deploy(L,{x,z,yaw?,ids?,mounted?}) -> [Actor] | members [Actor] | allyCommand(n, moveId?) -> bool
//          xp(id,n) | reset()  (runner; the men are gone, the roll stays)
// also:    roster [ids] active [ids] | available(level?) [ids] | status(id) | adopt(actor,id) | stow() | hold(bool) | near(r) | raise(frac) | slots() | busy
//          buff({mods,dur}) | modOf(name) | freeze(bool)   levels: freeze(true) in a staged scene to keep them standing where you put them
// events:  party-join(id) party-bond({id,word}) party-order({id,move,actor}) party-down({id,actor}) party-up({id,actor}) party-find({target,actor}) trumpet({actor})
// Keys 1-3: tap, and he does whatever makes sense; hold, and choose from his four orders. Key 4: stay here / to me.
// Companions are never killed. They go down, they are left alone, and they get up, or you go and get them.
import * as THREE from 'three';
import { G, on, emit, clamp, damp, dampAngle, wrapPi, dist2, yawTo, lerp } from '../core/ctx.js';
import { Actor, actorById } from '../core/actor.js';
import { COMPANIONS, ROLL, USUAL, bondIndex, bondWord, levelFor, needFor } from './party_roster.js';
import { createBridge } from './party_bridge.js';
import { lowerThird, orderRing, musterStrip, keyName } from '../ui/party_dom.js';
import { createAnimal } from '../chars/animals.js';
import { createMount, unseatRider } from './player.js';
export { COMPANIONS, ROLL, bondIndex, bondWord, levelFor, needFor };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), rnd = Math.random, INCA = /^(inca|puna)/;
const hostile = (a, b) => G.combat?.hostile ? G.combat.hostile(a, b) : a.faction !== b.faction && a.faction !== 'neutral' && b.faction !== 'neutral';
const level = () => Math.max(0, G.RUN?.index ?? G.progress?.last?.level ?? 0);
const sfx = (id, a, o) => G.audio?.sfx?.(id, { pos: a?.pos, ...o });

export function createParty() {
  const roll = new Map(); // id -> {xp, seen, downs}
  let active = [], men = [], buffs = [], crumbs = [], marks = new Map(), hushed = new Map(), holdAt = null, frozen = false, ring = null, press = null, strip = null, stripT = 0, near = 0, nearT = 0, used = new Set(), cards = [], card = 0, tally = { d: 0 };
  const leader = () => G.player, lead = () => { const p = G.player; return p?.horse || p; };

  // ================================================================ one companion
  class Man {
    constructor(id, actor) { this.id = id; this.def = COMPANIONS[id]; this.a = actor; this.cool = {}; this.tasks = []; this.task = null; this.order = null; this.down = 0; this.idle = 3 + rnd() * 5; this.stuck = 0; this.think = rnd() * 0.3; this.aim = null; this.moving = false; this.wet = false; this.ward = []; this.slip = 0; this.hand = 1; this.beast = this.def.beast; }
    get lv() { return levelFor(roll.get(this.id)?.xp ?? 0); }
    might() { return 0.85 + this.lv * 0.012; }
    moves() { const lv = this.lv; return this.def.moves.map(m => ({ ...m, locked: m.at > lv, cool: clamp((this.cool[m.id] || 0) / m.cd) })); }
    ready(m) { return m.at <= this.lv && !(this.cool[m.id] > 0) && !this.down && !(m.do.some(d => d[0] === 'glory') && used.has(this.id + m.id)); }
  }
  const of = a => a ? men.find(c => c.a === a) : undefined;
  const face = (c, t, dt, k = 7) => { c.a.yaw = dampAngle(c.a.yaw, yawTo(c.a.pos, t.pos || t), k, dt); };
  /** walk. returns distance left. A mounted man walks his horse. */
  function go(c, x, z, speed, dt, look) {
    const a = c.a, dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz) || 1e-4; if (a.horse) { const m = a.horse; if (a.brain) a.brain._go = { x, z, speed: speed * 1.5 }; return Math.hypot(x - m.pos.x, z - m.pos.z); }
    let ux = dx / d, uz = dz / d; if (speed > 0.9 && a.speed < 0.22 * speed) { c.stuck += dt; if (c.stuck > 0.5 && c.slip <= 0) { c.slip = 0.8; c.hand = -c.hand; } } else c.stuck = Math.max(0, c.stuck - dt * 1.5);
    if (c.slip > 0) { c.slip -= dt; const k = c.hand * 1.2, cs = Math.cos(k), sn = Math.sin(k); [ux, uz] = [ux * cs - uz * sn, ux * sn + uz * cs]; }
    for (const o of men) { if (o === c || o.down) continue; const ex = a.pos.x - o.a.pos.x, ez = a.pos.z - o.a.pos.z, q = ex * ex + ez * ez; if (q < 1.2 && q > 1e-4) { ux += ex * (1.2 - q) * 0.7; uz += ez * (1.2 - q) * 0.7; } }
    const s = Math.min(speed, d * 2.6 + 0.2), k = 1 - Math.exp(-(a.grounded ? 8 : 2) * dt); a.vel.x += (ux * s - a.vel.x) * k; a.vel.z += (uz * s - a.vel.z) * k; if (look) face(c, look, dt); else if (s > 0.35) a.yaw = dampAngle(a.yaw, Math.atan2(a.vel.x, a.vel.z), 8, dt); return d;
  }
  const stand = (c, dt) => { const k = Math.exp(-11 * dt); c.a.vel.x *= k; c.a.vel.z *= k; if (c.a.brain) c.a.brain._go = null; };

  // ================================================================ following: along the way you actually went, not through the wall
  function trail() { const p = lead(); if (!p) return; const L = crumbs[crumbs.length - 1]; if (L && Math.hypot(p.pos.x - L.x, p.pos.z - L.z) > 14) crumbs.length = 0; if (!L || crumbs.length === 0 || Math.hypot(p.pos.x - L.x, p.pos.z - L.z) > 0.9) { crumbs.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z }); if (crumbs.length > 70) crumbs.shift(); } }
  const waterAt = (x, z) => { const T = G.terrain; if (!T) return null; if (T.waterAt) return T.waterAt(x, z); return T.waterLevel != null && T.heightAt(x, z) < T.waterLevel ? T.waterLevel : null; };
  function open(a, x, z) { // can he simply walk there?
    v1.set(a.pos.x, a.pos.y + 0.75, a.pos.z); const gy = G.world.groundY(x, z, a.pos.y, 1.2); v2.set(x, gy + 0.75, z); if (Math.abs(gy - a.pos.y) > 1.1 + Math.hypot(x - a.pos.x, z - a.pos.z) * 0.7) return false; if (!G.world.clear_los(v1.clone(), v2.clone())) return false; const w = waterAt(x, z); return !(w != null && w - G.world.terrainAt(x, z) > 1.1);
  }
  const offscreen = pos => { const cam = G.camera; if (!cam) return true; v1.copy(pos); v1.y += 1; v1.project(cam); return v1.z > 1 || Math.abs(v1.x) > 1.15 || Math.abs(v1.y) > 1.3; };
  function place(c, i) { // where he would like to be standing
    const p = lead(), walk = p.speed < 2.3 && p.speed > 0.4, keep = c.def.seat === 'keep' && near, ry = p.yaw, side = i === 0 ? 1.35 : i === 1 ? -1.5 : 0.5, back = keep ? 6.5 + i : walk && i < 2 ? 0.25 : 2.2 + i * 0.85, wide = p === G.player ? 1 : 1.9;
    return { x: p.pos.x - Math.sin(ry) * back * wide + Math.cos(ry) * side * wide, z: p.pos.z - Math.cos(ry) * back * wide - Math.sin(ry) * side * wide, back: back * wide };
  }
  function follow(c, i, dt) {
    const a = c.a, p = lead(); if (!p) return stand(c, dt); if (holdAt) { const h = holdAt.get(c) || a.pos, d = dist2(a.pos, h); d > 0.8 ? go(c, h.x, h.z, 2.2, dt) : stand(c, dt); return rest(c, i, dt, d < 1); }
    const s = place(c, i), d = Math.hypot(s.x - a.pos.x, s.z - a.pos.z), dp = dist2(a.pos, p.pos), dy = Math.abs(a.pos.y - p.pos.y);
    if (a.grounded && (dp > 46 || (dp > 9 || dy > 6) && (c.stuck > 1.6 || dy > 7) && (c.lost = (c.lost || 0) + dt) > 2.5) && leader().grounded !== false && !/climb|swim|air/.test(leader().state || '')) { rejoin(c); return; }
    if (dp < 9 && dy < 5) c.lost = 0;
    if ((c.think -= dt) <= 0) { c.think = 0.28 + rnd() * 0.1; c.aim = null; if (!open(a, s.x, s.z)) { let k = -1; for (let n = crumbs.length - 1; n >= 0; n--) { const q = crumbs[n]; if (Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 1.3) continue; if (open(a, q.x, q.z)) { k = n; break; } } c.aim = k >= 0 ? crumbs[k] : crumbs[Math.max(0, crumbs.length - 4)] || null; } }
    const want = c.moving ? 0.5 : p.speed > 0.5 ? 0.9 : 1.9; if (d > want && !(dp < 2.1 && p.speed < 0.4)) {
      c.moving = true; c.idle = Math.max(c.idle, 2.5); if (c.fid) { c.fid = false; a.anim.stop?.(0.25); } if (c.bent) { c.bent = false; a.anim.setStance?.('relaxed'); } const t = c.aim || s, run = this_run(p.speed, d, c.beast); go(c, t.x, t.z, run, dt, null);
    } else { c.moving = false; stand(c, dt); rest(c, i, dt, true); }
  }
  const this_run = (v, d, beast) => clamp(v * 1.02 + (d - 0.8) * (d > 4 ? 1.1 : 0.7), 1.1, (beast ? 8.5 : 6.6) + Math.max(0, d - 12) * 0.25);
  function rejoin(c) { const p = lead(); for (let n = crumbs.length - 1; n >= 0; n--) { const q = crumbs[n], d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < 5 || !offscreen(q)) continue; c.a.place(q.x, q.z, yawTo(q, p.pos)); c.stuck = c.lost = 0; c.think = 0; return; }
    const y = (G.player?.cam?.yaw ?? p.yaw) + Math.PI; for (const r of [7, 5, 3.5]) for (const o of [0, 0.5, -0.5]) { const x = p.pos.x + Math.sin(y + o) * r, z = p.pos.z + Math.cos(y + o) * r; if (offscreen(v2.set(x, p.pos.y, z).clone()) && Math.abs(G.world.groundY(x, z, p.pos.y + 1) - p.pos.y) < 3) { c.a.place(x, z, yawTo({ x, z }, p.pos)); c.stuck = c.lost = 0; c.think = 0; return; } } }
  /** nothing is happening, which is most of a soldier's life */
  function rest(c, i, dt, still) {
    const a = c.a, p = leader(); if (!still || !p) return; c.idle -= dt; if (p.speed < 0.3 && !a.anim.busy && !c.fid) { const y = yawTo(a.pos, p.pos), out = c.out ?? 0; if (Math.abs(wrapPi(y + out - a.yaw)) > 0.5) a.yaw = dampAngle(a.yaw, y + out, 2.6, dt); } else if (p.speed >= 0.3 && !c.fid) a.yaw = dampAngle(a.yaw, lead().yaw, 2, dt);
    if (c.idle > 0 || G.mode !== 'play' || near) return; c.idle = 11 + rnd() * 16; c.out = (rnd() - 0.5) * 3.4; if (G.party.busy) return; const clip = c.def.idle[rnd() * c.def.idle.length | 0]; if (clip && dist2(a.pos, p.pos) < 16) { a.play(clip, { upper: !c.beast && !/sit|eat/.test(clip) }); if (c.beast && /sit|graze|lie/.test(clip)) c.fid = true; }
  }
  /** a loose horse keeps his own counsel, and comes along */
  function heel(c, dt) { const m = c.a, p = G.player; if (m.rider || holdAt || frozen || near || !p || p.horse === m || p.horse || (c.think -= dt) > 0) return; c.think = 1.5; const d = dist2(m.pos, p.pos); if (d > 13 && d < 90 && !m._go) m.come?.(p); }
  /** deep water: he swims, badly */
  function wade(c, dt) { const a = c.a; if (a.horse || a.isMount) return; const w = waterAt(a.pos.x, a.pos.z), deep = w != null && w - G.world.terrainAt(a.pos.x, a.pos.z) > 1.25 && a.pos.y < w + 0.3; if (deep !== c.wet) { c.wet = deep; a.noGravity = deep; a.vel.y = 0; a.anim.setStance?.(deep ? 'swim' : 'relaxed'); } if (deep) { a.vel.y = 0; a.pos.y = damp(a.pos.y, w - (c.beast ? 0.5 : 1.12), 8, dt); } }

  // ================================================================ a mind: combat's when there is somebody to fight, ours the rest of the time
  function mind(c) {
    const a = c.a; if (c.beast === 'horse') return; let b = null; if (c.def.seat === 'fight' && G.combat?.giveBrain) { try { G.combat.giveBrain(a, { type: c.beast ? 'swordsman' : undefined, aggro: 13, leash: 24, group: 'company' }); b = a.brain; } catch (e) { console.warn('party brain', e); } }
    const think = b?.update, rideB = b?.ride; if (!b) b = a.brain = { moves: true }; if (c.def.seat === 'keep') a.nonCombat = true; c.b = b; b.moves = true;
    b.update = (_, dt) => {
      wade(c, dt); if (frozen) { stand(c, dt); return true; } if (c.down) { stand(c, dt); return true; } if (c.task) { stepTask(c, dt); return true; } const i = men.indexOf(c);
      if (think && !c.wet) { const p = lead(), x = a.vel.x, z = a.vel.z; if (p) { const h = holdAt?.get(c) || p.pos; b.home = b.target ? { x: h.x, z: h.z, yaw: a.yaw } : { x: a.pos.x, z: a.pos.z, yaw: a.yaw }; } think(a, dt); if (b.target || a._cb?.act || a._cb?.stag > 0 || b.state !== 'watch') { c.fought = 1; return true; } a.vel.x = x; a.vel.z = z; }
      follow(c, i, dt); return true;
    };
    if (a.horse) { b.ride = (m, dt, R) => { if (frozen || c.down) return m.drive(dt, null, 0); if (rideB && near && !c.task && b.target) return rideB(m, dt, R); if (rideB && near && !c.task) { rideB(m, dt, R); if (b.target) return; } b._go = null; if (c.task) stepTask(c, dt); else follow(c, men.indexOf(c), dt); const g = b._go, d = g ? Math.hypot(g.x - m.pos.x, g.z - m.pos.z) : 0; m.drive(dt, d > 1 ? Math.atan2(g.x - m.pos.x, g.z - m.pos.z) : null, g ? clamp(g.speed, 1.2, 12) * clamp(d / 3, 0.3, 1) : 0); }; }
  }

  // ================================================================ orders
  const foesNear = (c, r, from) => { const o = from || c.a, L = []; for (const f of G.actors) { if (f.dead || f.removed || f.nonCombat || f.withdrawn || f.yielded || f.isMount || !hostile(c.beast === 'horse' ? G.player || c.a : c.a, f) || G.combat?.civil?.(f)) continue; const d = dist2(o.pos, f.pos), e = G.player ? dist2(G.player.pos, f.pos) : d; if (Math.min(d, e) < r && Math.abs(f.pos.y - o.pos.y) < 12) L.push(f); } return L.sort((x, y) => dist2(o.pos, x.pos) - dist2(o.pos, y.pos)); };
  const strongest = L => L.length ? L.reduce((m, f) => (f.champion ? 1e4 : 0) + f.maxHp + f.hp * 0.2 > (m.champion ? 1e4 : 0) + m.maxHp + m.hp * 0.2 ? f : m) : null;
  const choose = (c, r, pick, skip) => { const L = foesNear(c, r).filter(f => !skip?.has(f)); if (pick === 'strong') return strongest(L); const t = G.player?.lockTarget; return t && L.includes(t) ? t : L[0]; };
  const blow = (c, f, dmg, o = {}) => { if (!f || f.dead || f.removed) return; if (G.combat?.damage) G.combat.damage(f, dmg, c.a, { melee: !o.far, type: o.type, heavy: o.heavy, knock: o.knock, poise: o.poise ?? (o.heavy ? 60 : 30), dir: { x: f.pos.x - c.a.pos.x, z: f.pos.z - c.a.pos.z } }); if (o.stun && !f.dead && !f.champion) { f.stun = Math.max(f.stun || 0, o.stun); if (f._cb) f._cb.root = Math.max(f._cb.root || 0, o.stun); } };
  const clip = (c, n, o) => n && !c.a.horse ? c.a.play(n, o) : n ? c.a.play(n, { ...o, upper: true }) : null;
  const gem = (p, color, r = 1.2) => G.fx?.ring?.(p.clone ? p.clone() : p, { color, r });
  /** each effect: (c, params) -> undefined (done at once) | step(dt) -> true when finished | false = could not be done */
  const DO = {
    strike(c, o) {
      const hit = new Set(); let t = choose(c, o.r, o.pick), st = 'run', T = 0, H = 0, left = o.chain || 1; if (!t) return false; const a = c.a, reach = o.pierce ? 2.5 : 1.9; G.combat?.interrupt?.(a); a.anim.setStance?.('combat');
      if (a.horse) { if (c.b) { c.b.target = t; c.b.force = t; } let s = 0; return dt => { s += dt; if (c.b?.ride) { c.task = null; c.b.ride(a.horse, dt, a); c.task = true; } if (s > 7 || t.dead) { if (c.b) c.b.force = null; return true; } }; }
      return dt => {
        T += dt; if (t.dead || t.removed || t.withdrawn) { if (st === 'run') { t = choose(c, o.r, o.pick, hit); if (!t) return true; } }
        if (st === 'run') { const d = dist2(a.pos, t.pos) - t.radius; if (d < reach) { st = 'hit'; T = 0; const k = clip(c, o.clip, { fade: 0.1, speed: 1.1 }); H = clamp((k?.hit || 0.35), 0.12, 0.9); c._len = clamp(k?.dur || 0.9, 0.5, 1.5); sfx(c.beast ? 'dog' : 'swing', a); stand(c, 1); } else { go(c, t.pos.x, t.pos.z, o.run || 5.5, dt, d < 4 ? t : null); if (T > 5) return true; } }
        else if (st === 'hit') { stand(c, dt); face(c, t, dt, 12); if (T >= H) { st = 'rest'; hit.add(t); blow(c, t, o.dmg, o); let n = (o.hits || 1) - 1; if (n > 0) for (const f of foesNear(c, 3.2, a)) { if (n <= 0) break; if (f === t || Math.abs(wrapPi(yawTo(a.pos, f.pos) - a.yaw)) > (o.arc || 1)) continue; blow(c, f, o.dmg * 0.7, o); n--; } } }
        else { stand(c, dt); if (T > c._len * 0.8) { if (--left > 0) { const q = choose(c, o.r, o.pick, hit); if (q) { t = q; st = 'run'; T = 0; return; } } return true; } }
      };
    },
    shot(c, o) {
      const a = c.a, n = o.n || 1, seen = new Set(); let t = choose(c, 34, o.pick), T = 0, fired = 0, next = 0, land = []; if (!t) return false; G.combat?.interrupt?.(a); a.anim.setStance?.(/arquebus|crossbow/.test(o.clip) ? 'aim' : 'combat'); let k = null;
      return dt => {
        T += dt; stand(c, dt); if (!t.removed) face(c, t, dt, 10); if (!k && T > 0.15) { k = clip(c, o.clip, { fade: 0.12 }); next = T + clamp(k?.hit || 0.4, 0.2, 1.3); }
        if (k && fired < n && T >= next) {
          fired++; next = T + (o.gap || 0.5); if (n > 1 && fired > 1 || t.dead) { seen.add(t); const L = foesNear(c, 34); t = L.find(f => !seen.has(f)) || L[0] || t; if (!o.sky && fired > 1) { k = clip(c, o.clip, { fade: 0.1, speed: 1.25 }); } } if (o.sfx) sfx(o.sfx, a);
          const from = o.sky ? v1.set(a.pos.x - Math.sin(a.yaw) * 9 + (rnd() - 0.5) * 14, a.pos.y + 3, a.pos.z - Math.cos(a.yaw) * 9 + (rnd() - 0.5) * 14).clone() : v1.set(a.pos.x + Math.sin(a.yaw) * 0.7, a.pos.y + a.height * 0.82, a.pos.z + Math.cos(a.yaw) * 0.7).clone(), to = v2.set(t.pos.x, t.pos.y + 1.15, t.pos.z).clone(), fly = Math.max(0.04, from.distanceTo(to) / o.speed);
          G.fx?.projectile?.({ kind: o.kind, from, to, speed: o.speed, arc: o.arc, owner: a, ghost: true, visual: true }); if (o.sfx === 'arquebus') G.fx?.burst?.('smoke', from, { n: 16, dir: v1.set(Math.sin(a.yaw), 0.3, Math.cos(a.yaw)) }); land.push({ at: T + fly, t, p: to });
        }
        for (let i = land.length - 1; i >= 0; i--) if (T >= land[i].at) { const e = land.splice(i, 1)[0]; if (o.area) { G.fx?.burst?.('ember', e.p, { n: 26 }); G.fx?.burst?.('smoke', e.p, { n: 14 }); sfx('fire', { pos: e.p }); const f = G.fx?.fire?.(e.p, { size: 0.9, light: false }); tally.fires = (tally.fires || []); tally.fires.push({ f, p: e.p.clone(), r: o.area, t: o.burn || 3, k: 0, c }); for (const q of foesNear(c, 60)) if (dist2(q.pos, e.p) < o.area) blow(c, q, o.dmg, { far: true, type: 'fire', poise: 50 }); } else blow(c, e.t, o.dmg, { far: true, type: { ball: 'shot', bolt: 'shot', stone: 'sling', spear: 'spear', bolas: 'bolas' }[o.kind], heavy: o.heavy, stun: o.stun }); }
        if (fired >= n && !land.length && T > next + 0.35) { a.anim.setStance?.('relaxed'); return true; }
      };
    },
    hush(c, o) {
      const L = foesNear(c, o.r).filter(f => !hushed.has(f)); if (!L.length) return false; if (o.pick === 'strong') { const s = strongest(L); L.splice(0, L.length, s); } const k = clip(c, o.clip, { fade: 0.2 }); let T = 0; const at = Math.min(0.6, k?.hit || 0.35); stand(c, 1); if (L[0] && !c.a.isMount) c.a.face(L[0]);
      return dt => { T += dt; stand(c, dt); if (L[0]) face(c, L[0], dt); if (T < at) return; for (const f of L.slice(0, o.n || 99)) { if (f.dead) continue; const b = f.brain, d = o.dur * (f.champion ? 0.35 : 0.85 + rnd() * 0.3); if (b) { b.target = b.target || c.a; if (b.sleep) continue; b.sleep = true; b.queue && (b.queue.length = 0); b.state === 'press' && (b.state = 'circle'); G.combat?.interrupt?.(f); G.combat?.lower?.(f); } else f.stun = d; f.anim?.setStance?.('relaxed'); f.anim?.lookAt?.(c.a); hushed.set(f, d); } return true; };
    },
    draw(c, o) { let L = foesNear(c, o.r); if (!L.length) return false; if (o.n) L = o.pick === 'strong' ? [strongest(L)] : L.slice(0, o.n); for (const f of L) if (f.brain && !f.brain.force) { f.brain.force = c.a; f.brain.target = c.a; tally.draw = (tally.draw || []); tally.draw.push({ f, a: c.a, t: o.dur }); } clip(c, 'beckon', { upper: true }); c.a.nonCombat = false; },
    mark(c, o) { let L = foesNear(c, o.r || 30); if (o.pick === 'strong') L = L.sort((a, b) => (b.champion ? 1e4 : b.maxHp) - (a.champion ? 1e4 : a.maxHp)); L = L.slice(0, o.n || 20); if (!L.length && c.def.moves.find(m => m.id === c.order)?.war) return false; for (const f of L) marks.set(f, { t: o.dur, k: (o.mult || 1), beat: 0 }); clip(c, o.clip, { upper: true }); emit('party-mark', { actor: c.a, targets: L, dur: o.dur }); },
    ward(c, o) { const w = { mods: o.mods, t: o.dur * lerp(0.9, 1.15, c.lv / 50), who: o.self ? c.a : null }; buffs.push(w); clip(c, o.clip, { upper: !/pray|bow|read|write/.test(o.clip || '') }); if (o.light) { const p = G.player; if (p) { G.fx?.burst?.('holy', v1.copy(p.pos).setY(p.pos.y + 1).clone(), { n: 24 }); } } },
    mend(c, o) { const L = o.all ? [G.player, ...men.filter(x => !x.down).map(x => x.a)] : [G.player]; clip(c, o.clip, { upper: true }); for (const a of L) if (a && !a.dead) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * o.hp * (G.progress?.mod?.('heal') ?? 1)); sfx('heal', G.player); },
    raise(c, o) { let n = 0; for (const x of men) if (x.down) { up(x, o.hp); n++; } return undefined; },
    breath() { const p = G.player; if (p) { p.stamina = p.maxStamina || 100; p.exhausted = false; } },
    faith(c, o) { let T = 0; stand(c, 1); clip(c, o.clip); sfx('pray', c.a); return dt => { T += dt; stand(c, dt); G.progress.add({ fe: o.n * dt / 2.2 }); return T >= 2.2; }; },
    glory(c, o) { used.add(c.id + c.order); G.progress.add({ fama: o.n }); sfx('quill', c.a); },
    horn(c) { sfx('trumpet', c.a, { vol: 1.2 }); emit('trumpet', { actor: c.a }); },
    beside(c, o) { let T = 0; const a = c.a; return dt => { T += dt; const p = lead(); if (!p) return true; const y = p.yaw, f = o.front ? 1.5 : 0.2, s = o.front ? 0.2 : 1.15, x = p.pos.x + Math.sin(y) * f + Math.cos(y) * s, z = p.pos.z + Math.cos(y) * f - Math.sin(y) * s, d = go(c, x, z, 7.2, dt); return d < 0.9 || T > 3; }; },
    come(c) { const a = c.a; if (a.come) { if (!a.rider) a.come(G.player); } else return DO.beside(c, {}); },
    kick(c, o) { const L = foesNear(c, o.r, c.a).filter(f => dist2(f.pos, c.a.pos) < o.r); if (!L.length) return false; const a = c.a; a.face(a.yaw + wrapPi(yawTo(a.pos, L[0].pos) + Math.PI - a.yaw)); let T = 0; const k = a.clip ? a.clip('kick') : a.play('kick'); return dt => { T += dt; if (T > (k?.hit || 0.38)) { for (const f of L.slice(0, 2)) blow(c, f, o.dmg, { type: 'horse', heavy: true, knock: 8 }); return true; } }; },
    rear(c) { const a = c.a; if (a.rear) a.rear(); else a.play('rear'); },
    /** out in front, as far as he is sure of, and a hand pointing */
    guide(c) {
      const g = G.L?.goal, t = g && (g.pos || g.position || g), p = lead(); if (!t || !p) { clip(c, c.beast ? 'shake' : 'shrug'); return false; } const y = yawTo(p.pos, t), d = Math.min(13, Math.max(0, dist2(p.pos, t) - 2)), gx = p.pos.x + Math.sin(y) * d, gz = p.pos.z + Math.cos(y) * d; let T = 0, st = 0; const a = c.a; G.ui?.marker?.(g);
      return dt => { T += dt; if (!st) { if (go(c, gx, gz, 5.2, dt) < 1.1 || T > 4 || c.stuck > 0.9) { st = 1; T = 0; stand(c, 1); } } else { stand(c, dt); face(c, t, dt, 9); if (st === 1 && T > 0.35) { st = 2; clip(c, 'point'); } if (T > 3.4 || dist2(a.pos, lead().pos) < 2.2 && T > 1.6) return true; } };
    },
    seek(c, o) {
      const p = lead(), a = c.a; let best = null, bd = o.r; for (const q of G.L?.interacts || []) { const at = q.p; if (!at || of(q.target) || q.target?.isMount || q._help) continue; const d = dist2(at, p.pos); if (d < bd && d > 1.5) { bd = d; best = at; } } const ex = { best, r: o.r, from: p.pos }; emit('party-seek', ex); best = ex.best; if (!best) { c.a.say?.(c.beast ? '…' : 'Nothing. I looked.', 2); clip(c, c.beast ? 'shake' : 'shrug'); return false; } let st = 0, T = 0;
      return dt => { T += dt; if (!st) { const d = go(c, best.x, best.z, c.beast ? 8 : 5.4, dt); if (d < 1.7 || T > 12 || c.stuck > 1.4) { st = 1; T = 0; stand(c, 1); clip(c, c.beast ? (o.sit ? 'sit' : 'bark') : 'point'); gem(v1.set(best.x, best.y ?? a.pos.y, best.z), '#f0c65a', 1.5); if (c.beast) sfx('dog', a); emit('party-find', { target: best, actor: a }); } } else { stand(c, dt); face(c, best, dt, 9); if (T > 9 || T > 1.5 && dist2(lead().pos, best) < 2.6) { a.anim.stop?.(0.3); return true; } } };
    },
  };
  function stepTask(c, dt) {
    c.age = (c.age || 0) + dt; if (typeof c.task === 'function') { let d; try { d = c.task(dt); } catch (e) { console.error('party order', c.id, c.order, e); d = true; } if (!d && c.age < 24) return; if (c.age >= 24) c.tasks.length = 0; }
    c.task = null; while (c.tasks.length) { const [n, o] = c.tasks.shift(), r = DO[n]?.(c, o); if (typeof r === 'function') { c.task = r; return; } } c.order = null; if (c.b?.home) { c.b.retarget = 0; }
  }
  /** returns true if he went to do it */
  function give(c, m) {
    if (!c || !c.ready(m) || c.task) return false; c.order = m.id; const L = m.do; if (m.war && !foesNear(c, 34).length) { c.order = null; return false; } const first = DO[L[0][0]](c, L[0][1]); if (first === false) { c.order = null; if (!m.war) { c.cool[m.id] = Math.min(4, m.cd); stripT = 3; } return false; }
    c.age = 0; c.fid = false; c.tasks = L.slice(1); if (typeof first === 'function') c.task = first; else { c.task = () => true; } if (c.beast === 'horse') stepHorse(c); c.cool[m.id] = m.cd * (G.progress?.mod?.('ally_cooldown') ?? 1); stripT = 4.5; if (m.bark) c.a.say?.(m.bark, clamp(1.4 + m.bark.length * 0.05, 1.8, 4.5)); P.xp(c.id, 5); sfx('ui_ok', null, { vol: 0.5 }); emit('party-order', { id: c.id, move: m.id, actor: c.a }); return true;
  }
  const horses = new Set(); function stepHorse(c) { horses.add(c); }
  /** what would he do, if he had the sense you hope he has? */
  function sensible(c) {
    const war = foesNear(c, 22).length > 0, L = c.def.moves.filter(m => c.ready(m)), p = G.player, hurt = p && p.hp < p.maxHp * 0.6, fallen = men.some(x => x.down), has = (m, n) => m.do.some(d => d[0] === n);
    const score = m => { let s = m.at * 0.02; if (war) s += m.war ? 3 : 0; else if (m.war) return -1; if (has(m, 'mend')) s += hurt ? 4 : -2; if (has(m, 'raise')) s += fallen ? 5 : 0; if (has(m, 'faith')) s += G.progress.fe < 60 ? 1.2 : -1; if (!war && has(m, 'guide')) s += G.L?.goal && dist2(p.pos, G.L.goal.pos || G.L.goal.position || G.L.goal) > 25 ? 2 : -1; if (!war && has(m, 'seek')) s += 1.4; if (has(m, 'breath')) s += p?.stamina < (p?.maxStamina || 100) * 0.4 ? 2.5 : -0.5; if (has(m, 'glory')) s -= 0.3; if (!war && has(m, 'ward') && m.do.length === 1) s += 0.4; if (has(m, 'hush')) s += foesNear(c, 9).length > 2 ? 1.5 : 0; if (has(m, 'come')) s += dist2(c.a.pos, p.pos) > 5 ? 3 : -1; return s; };
    return L.map(m => [score(m), m]).filter(e => e[0] >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  }

  // ================================================================ going down and getting up
  function struck(c) { const a = c.a; if (c.down || a.hp > 1.01) { if (c.b && !c.task) c.b.calm = 0; return; } c.down = 14; c.task = null; c.tasks.length = 0; a.hp = 1; a.nonCombat = true; G.combat?.interrupt?.(a); G.combat?.lower?.(a); if (a.horse) unseatRider(a, { clip: null }); a.play(c.beast ? 'lie' : 'knockdown'); const r = roll.get(c.id); if (r) r.downs = (r.downs || 0) + 1; for (const f of G.actors) if (f.brain?.target === a) { f.brain.target = null; if (f.brain.force === a) f.brain.force = null; } stripT = 4; emit('party-down', { id: c.id, actor: a });
    if (G.L?.interact) c.help = G.L.interact(a, `Help ${c.def.name.split(' ')[0]} up`, () => up(c, 0.5), { r: 2.2, once: true }), c.help._help = true; }
  function up(c, f = 0.4) { if (!c.down) return; c.down = 0; const a = c.a; a.hp = Math.max(a.hp, a.maxHp * f); a.nonCombat = c.def.seat === 'keep'; a.invuln = 2; a.stun = 0; if (a._cb) { a._cb.down = a._cb.stag = 0; } c.help?.remove?.(); c.help = null; a.anim.setStance?.('relaxed'); a.play(c.beast ? 'shake' : 'getup'); c.idle = 4; emit('party-up', { id: c.id, actor: a }); }

  // ================================================================ what the company is worth
  const gift = n => { let k = 1; for (const c of men) if (!c.down) k *= c.def.gift.mods[n] ?? 1; return k; };
  const ward = (n, who) => { let k = 1; for (const b of buffs) if (b.who === who && b.mods[n] != null) k *= b.mods[n]; return k; };
  let bridge = null;

  const P = {
    COMPANIONS, get roster() { return ROLL.filter(i => roll.has(i)); }, get active() { return active.slice(); }, get members() { return men.map(c => c.a); }, busy: false,
    /** everyone who could march on this level */
    available: (lv = level()) => ROLL.filter(i => roll.has(i) && COMPANIONS[i].from <= lv && COMPANIONS[i].to >= lv),
    status(id) { const r = roll.get(id), d = COMPANIONS[id]; if (!d) return null; const x = r?.xp ?? needFor(d.start), lv = levelFor(x), c = men.find(m => m.id === id), at = level(); return { id, known: !!r, here: !!r && d.from <= at && d.to >= at, gone: d.to < at, marching: active.includes(id), deployed: !!c, down: !!c?.down, trust: lv, bond: bondWord(id, lv), bondStep: bondIndex(lv), toNext: lv >= 50 ? 1 : (x - needFor(lv)) / Math.max(1, needFor(lv + 1) - needFor(lv)), moves: d.moves.map(m => ({ ...m, known: m.at <= lv })), where: d.to < at ? (at >= 8 && d.later) || d.after : '', fate: G.progress?.finished ? d.fate : '', downs: r?.downs || 0 }; },

    /** somebody joins. Shows his name once; resolves when it has been read. */
    recruit(id, { quiet = false } = {}) {
      const d = COMPANIONS[id]; if (!d) { console.warn('no companion', id); return Promise.resolve(false); } let r = roll.get(id); if (!r) roll.set(id, r = { xp: needFor(d.start), seen: false, downs: 0 }); if (r.seen && !quiet) return Promise.resolve(true); const first = !r.seen; r.seen = true; if (active.length < 3 && !active.includes(id) && P.available().includes(id)) active.push(id); if (first) { emit('party-join', id); G.progress?.save?.(); } if (quiet || !first) return Promise.resolve(true);
      return new Promise(res => { cards.push({ kind: 'join', over: d.title, name: d.name, line: d.join, dur: 6, sting: 'discovery', id, res }); });
    },
    /** who marches: up to three. Unknown or absent names are dropped. */
    setActive(ids = []) { const can = P.available(); active = [...new Set(ids)].filter(i => can.includes(i)).slice(0, 3); emit('party-active', active.slice()); G.progress?.save?.(); return active.slice(); },
    /** put them on the ground beside you. `ids` overrides the choice (and recruits quietly). Safe to call from every stage's enter(). */
    deploy(L, { x, z, yaw, ids = null, mounted = false, spread = 1.7 } = {}) {
      const p = G.player; x ??= p ? p.pos.x : 0; z ??= p ? p.pos.z : 0; yaw ??= p ? p.yaw : 0; if (ids) for (const i of ids) if (!roll.has(i)) P.recruit(i, { quiet: true }); let want = ids ? ids.filter(i => COMPANIONS[i]) : active.filter(i => P.available().includes(i)); if (!ids && !want.length) want = P.setActive(USUAL[level()] || []); if (ids) active = want.slice(0, 3);
      for (const c of men.slice()) if (!want.includes(c.id)) dismiss(c);
      want.forEach((id, k) => { if (men.some(c => c.id === id)) return; const d = COMPANIONS[id], s = (k % 2 ? -1 : 1) * spread * (k === 0 ? 0.8 : 1), b = 1.6 + k * 0.7, px = x - Math.sin(yaw) * b + Math.cos(yaw) * s, pz = z - Math.cos(yaw) * b - Math.sin(yaw) * s; let a = actorById(id); if (a && (a.dead || a.removed)) { a.remove(); a = null; }
        if (!a) { if (d.beast === 'horse') a = p?.myHorse && !p.myHorse.removed ? p.myHorse : createMount({ ...d.spec, id, name: d.name, x: px, z: pz, yaw }); else if (d.beast) a = new Actor({ id, name: d.name, kind: 'hound', faction: 'spain', hp: 120, radius: 0.34, visual: createAnimal(d.beast, { ...d.spec }), x: px, z: pz, yaw }); else a = new Actor({ cast: d.cast, x: px, z: pz, yaw, ...(d.actor || {}), id: id, name: d.name.split(' ').length > 2 ? d.name : d.name, faction: 'spain' }); } P.adopt(a, id, mounted && !d.beast); });
      men.sort((a, b) => want.indexOf(a.id) - want.indexOf(b.id)); crumbs.length = 0; holdAt = null; return P.members;
    },
    /** an actor the level already made becomes a companion */
    adopt(a, id, mounted = false) { const c = new Man(id, a); a.companion = id; a._follow = null; a._go?.done(false); if (!c.beast && !a._seat) { const set = a.anim.setStance.bind(a.anim); a._seat = true; a.anim.setStance = s => set(a.horse ? 'ride' : s); } // in the saddle there is one stance
      if (c.beast !== 'horse') { a.faction = 'spain'; a.essential = true; a.maxHp = Math.round(a.maxHp * (1 + c.lv * 0.012) * (G.progress?.mod?.('ally_hp') ?? 1)); a.hp = a.maxHp; } men.push(c); if (mounted && !a.horse && G.combat?.mount) G.combat.mount(a, {}); mind(c); if (a.horse) { a.horse.noTrample = true; } return c; },
    /** they stop being yours to order; the actors stay where they are */
    stow() { for (const c of men.slice()) release(c); men = []; strip?.clear(); },
    /** stay here / to me */
    hold(v = !holdAt) { holdAt = v ? new Map(men.map(c => [c, { x: c.a.pos.x, z: c.a.pos.z }])) : null; const c = men.find(x => !x.down && !x.beast); if (men.length) { G.player?.play?.(v ? 'point' : 'beckon', { upper: true }); c?.a.say?.(v ? 'We’ll hold here.' : 'Coming.', 1.8); } emit('party-hold', v); return !!holdAt; },
    get frozen() { return frozen; }, get holding() { return !!holdAt; },
    /** staged scenes: they stand where they are put and answer to nobody */
    freeze(v = true) { frozen = !!v; if (v) for (const c of men) { c.task = null; c.tasks.length = 0; } },
    /** n: 1..3 = your companions in order; 4 = stay / come. move: an id from his moves, or nothing and he uses his judgement. */
    allyCommand(n, move) { if (n === 4) { P.hold(); return true; } const c = men[n - 1]; if (!c || c.down) return false; if (c.task) return false; const m = move ? c.def.moves.find(x => x.id === move) : sensible(c); if (m && give(c, m)) return true; stripT = 3.5; if (!move) c.a.play(c.beast ? 'nod' : 'shrug', { upper: true }); return false; },
    /** trust, earned. n is service, not levels; most things are worth 5 to 60. */
    xp(id, n) { const r = roll.get(id), d = COMPANIONS[id]; if (!r || !(n > 0)) return; const a = levelFor(r.xp); r.xp = Math.min(needFor(50), r.xp + n); const b = levelFor(r.xp); if (a === b) return; emit('party-trust', { id, trust: b }); const m = d.moves.filter(x => x.at > a && x.at <= b), w = bondIndex(b) > bondIndex(a) ? bondWord(id, b) : ''; if (w) emit('party-bond', { id, word: w }); if (w || m.length) cards.push({ kind: 'bond', over: w ? `${d.name} — ${w}` : d.name, name: m[0]?.name || w, line: m[0] ? m[0].text : d.gift.text, dur: 5, sting: 'levelup', id }); },
    /** lift everyone who is down */
    raise(f = 0.5) { for (const c of men) if (c.down) up(c, f); else c.a.hp = Math.min(c.a.maxHp, c.a.hp + c.a.maxHp * f); },
    near: r => { const p = G.player; return !!p && men.some(c => !c.down && !c.a.removed && dist2(c.a.pos, p.pos) < r); },
    buff({ mods, dur = 10 }) { buffs.push({ mods, t: dur, who: null }); },
    modOf: n => gift(n) * ward(n, null),
    /** for a HUD that wants to draw them itself (then set G.party.strip = false) */
    slots: () => men.map((c, i) => { const m = c.order ? c.def.moves.find(x => x.id === c.order) : sensible(c), all = c.def.moves.filter(x => x.at <= c.lv), cd = m ? 0 : Math.min(1, ...all.map(x => (c.cool[x.id] || 0) / x.cd)); return { id: c.id, key: 'ally' + (i + 1), name: c.def.name, move: m?.name || '', cool: cd, down: !!c.down, hp: c.a.hp / c.a.maxHp, actor: c.a }; }),
    strip: true,
    // ---- called from elsewhere in this folder
    of, struck, wardOn: a => a === G.player ? 1 : ward('damage_taken', a), markOn: f => marks.get(f)?.k ?? 1, mercy() { const p = G.player; G.fx?.burst?.('holy', v1.copy(p.pos).setY(p.pos.y + 1.2).clone(), { n: 18 }); sfx('pray', p); G.pipeline?.flash?.('#fff4d8', 0.3); },
    wake(f) { if (hushed.has(f)) { hushed.delete(f); if (f.brain) f.brain.sleep = false; } },
    /** called by progress at every checkpoint: whoever the story has already brought in is on the roll, so any level can be started cold */
    autoJoin(lv) { for (const id of ROLL) if (!roll.has(id) && COMPANIONS[id].from <= lv) roll.set(id, { xp: needFor(COMPANIONS[id].start + Math.max(0, lv - COMPANIONS[id].from) * 2), seen: COMPANIONS[id].from < lv, downs: 0 }); const can = P.available(lv); active = active.filter(i => can.includes(i)); if (!active.length) active = (USUAL[lv] || []).filter(i => can.includes(i)); if (stageKey !== lv + ':' + (G.RUN?.stage ?? 0)) { stageKey = lv + ':' + (G.RUN?.stage ?? 0); used.clear(); } },
    serialize: () => ({ roll: Object.fromEntries([...roll].map(([k, r]) => [k, { xp: Math.round(r.xp), seen: !!r.seen, downs: r.downs | 0 }])), active: active.slice() }),
    hydrate(d) { roll.clear(); active = []; const R = d && typeof d.roll === 'object' && d.roll || {}; for (const k in R) if (COMPANIONS[k]) roll.set(k, { xp: clamp(+R[k]?.xp || 0, 0, needFor(50)), seen: !!R[k]?.seen, downs: R[k]?.downs | 0 }); if (Array.isArray(d?.active)) active = d.active.filter(i => roll.has(i)).slice(0, 3); },
    /** a new campaign */
    wipe() { roll.clear(); active = []; used.clear(); P.reset(); },
    /** the stage is being torn down: every actor is already gone */
    reset() { men = []; buffs = []; crumbs = []; marks.clear(); hushed.clear(); holdAt = null; frozen = false; closeRing(); press = null; near = 0; P.busy = false; horses.clear(); tally = { d: 0 }; for (const c of cards) c.res?.(false); cards = []; card = 0; strip?.clear(); },

    update(dt) {
      G.progress?.update?.(dt); (bridge ||= createBridge(P))(dt); const p = G.player; speakCards(dt); if (!p) return; for (let i = men.length - 1; i >= 0; i--) if (men[i].a.removed) men.splice(i, 1); trail();
      if ((nearT -= dt) <= 0) { nearT = 0.4; near = men.length ? foesNear(men[0], 24).filter(f => !f.brain?.sleep || hushed.has(f)).length : 0; }
      for (let i = buffs.length - 1; i >= 0; i--) if ((buffs[i].t -= dt) <= 0) buffs.splice(i, 1);
      for (const [f, d] of hushed) { if (d - dt <= 0 || f.dead || f.removed) { hushed.delete(f); if (f.brain) { f.brain.sleep = false; f.brain.cool = Math.max(f.brain.cool || 0, 0.5 + rnd()); } } else hushed.set(f, d - dt); }
      for (const [f, m] of marks) { if ((m.t -= dt) <= 0 || f.dead || f.removed) { marks.delete(f); continue; } if ((m.beat -= dt) <= 0) { m.beat = 1.6; gem(f.pos, m.k > 1 ? '#d8402c' : '#f0c65a', 0.9); } }
      if (tally.draw) tally.draw = tally.draw.filter(e => { if ((e.t -= dt) > 0 && !e.f.dead && !of(e.a)?.down) return true; if (e.f.brain?.force === e.a) e.f.brain.force = null; return false; });
      if (tally.fires) tally.fires = tally.fires.filter(e => { e.t -= dt; if ((e.k -= dt) <= 0) { e.k = 0.5; for (const q of foesNear(e.c, 60)) if (dist2(q.pos, e.p) < e.r * 0.8) blow(e.c, q, 6, { far: true, type: 'fire', poise: 4 }); } if (e.t > 0) return true; e.f?.remove?.(); return false; });
      let up1 = 0; for (const c of men) { for (const k in c.cool) if (c.cool[k] > 0) c.cool[k] -= dt; if (c.down > 0) { const k = c.beast ? 'lie' : 'knockdown'; if ((c.beast ? !c.a.anim.busy : c.a.anim.clip !== k) && !c.a.removed) c.a.play(k, { fade: 0.12 }); if (!near) c.down -= dt * 2.5; else c.down -= dt * 0.35; if (c.down <= 0) { c.down = 0.01; up(c, 0.35); } } else if (!near && c.a.hp < c.a.maxHp) c.a.hp = Math.min(c.a.maxHp, c.a.hp + c.a.maxHp * 0.03 * dt); if (c.beast === 'horse') { if (c.task) stepTask(c, dt); else heel(c, dt); } if (c.a.speed > 1 && dist2(c.a.pos, p.pos) < 10) up1 = 1; }
      if (up1 && p.speed > 1) { tally.d += p.speed * dt; if (tally.d > 120) { tally.d = 0; for (const c of men) P.xp(c.id, 6); } } // miles are worth something
      P.busy = men.some(c => !!c.task); keys(dt); hud(dt);
    },
  };
  let stageKey = '';
  function release(c) { const a = c.a; if (a.removed) return; c.help?.remove?.(); a.companion = null; a.essential = false; if (c.beast !== 'horse') { a.brain = null; a.nonCombat = false; } }
  function dismiss(c) { release(c); men.splice(men.indexOf(c), 1); if (c.a !== G.player?.horse && !c.a.removed) { c.a.horse?.remove?.(); c.a.remove(); } }

  // ================================================================ the keys
  const KEYS = ['ally1', 'ally2', 'ally3'];
  function keys(dt) {
    const I = G.input; if (!I) return; if (G.mode !== 'play' || frozen) { closeRing(); press = null; return; } if (I.pressed('ally4') && men.length) P.hold();
    if (!press) for (let n = 0; n < 3; n++) if (I.pressed(KEYS[n]) && men[n]) { press = { n, t: 0, x: 0, y: 0, pick: -1 }; break; } if (!press) return; const k = KEYS[press.n], c = men[press.n]; if (!c) { closeRing(); press = null; return; } press.t += G.rawDt || dt;
    if (!I.down(k)) { const r = ring, n = press.n + 1, i = press.pick; closeRing(); press = null; if (!r) P.allyCommand(n); else if (i >= 0) { const m = c.def.moves[i]; if (!P.allyCommand(n, m.id)) { c.a.play(c.beast ? 'nod' : 'shrug', { upper: true }); sfx('ui_back', null, { vol: 0.6 }); } } return; }
    if (press.t > 0.26 && !ring && !c.down) { ring = orderRing(c.def.name, c.moves()); ring.was = G.timeScale; G.timeScale = 0.22; sfx('ui_open', null, { vol: 0.5 }); }
    if (ring) { press.x = clamp(press.x + I.look.x * 26, -1.4, 1.4); press.y = clamp(press.y - I.look.y * 26, -1.4, 1.4); let x = press.x, y = press.y; if (Math.hypot(I.move.x, I.move.y) > 0.4) { x = I.move.x; y = I.move.y; press.x = x; press.y = y; } I.look.x = I.look.y = I.move.x = I.move.y = 0; const i = Math.hypot(x, y) < 0.42 ? -1 : Math.abs(y) >= Math.abs(x) ? (y > 0 ? 0 : 2) : x > 0 ? 1 : 3; if (i !== press.pick) { press.pick = i; ring.pick(i); if (i >= 0) sfx('ui_move', null, { vol: 0.5 }); } }
  }
  function closeRing() { if (!ring) return; ring.remove(); if (G.timeScale === 0.22) G.timeScale = ring.was || 1; ring = null; }
  function hud(dt) { stripT -= dt; if (!men.length) return; strip ||= musterStrip(); const show = P.strip && G.mode === 'play' && !ring && !frozen && (near > 0 || stripT > 0); if (show) strip.set(P.slots().map(s => ({ ...s, name: s.name.split(' ').slice(-1)[0] === s.name ? s.name : short(s.name), key: keyName(s.key) }))); strip.show(show); }
  const short = n => ({ 'Pedro de Candia': 'Candia', 'Hernando de Soto': 'De Soto', 'Fray Vicente de Valverde': 'Valverde', 'Francisco de Xerez': 'Xerez', 'Diego de Almagro': 'Almagro', 'Bartolomé Ruiz': 'Ruiz', 'Hernando Pizarro': 'Hernando', 'Juan Pizarro': 'Juan', 'Gonzalo Pizarro': 'Gonzalo', 'Pedro Pizarro': 'Pedro', 'Manco Inca': 'Manco' }[n] || n);
  function speakCards(dt) { if (card > 0) { card -= dt; return; } if (!cards.length || G.mode !== 'play' || near) return; const c = cards.shift(); card = G.test?.auto ? 0.1 : c.dur + 0.8; lowerThird(c); G.audio?.stinger?.(c.sting); if (c.res) { let t = G.test?.auto ? 0.05 : c.dur, off = setInterval(() => { if ((t -= 0.1) <= 0) { clearInterval(off); c.res(true); } }, 100); } }

  // ================================================================ what earns trust
  on('death', e => { const c = of(e.from); if (c) P.xp(c.id, 12); else if (e.from === G.player) for (const m of men) if (!m.down && dist2(m.a.pos, e.actor.pos) < 16) P.xp(m.id, 5); });
  on('party-up', e => P.xp(e.id, 15)); on('vista', () => { for (const c of men) P.xp(c.id, 40); });
  on('stage', () => { for (const c of men) P.xp(c.id, 60); });
  on('level-complete', () => { const M = new Set(active); for (const [id] of roll) { const d = COMPANIONS[id]; if (d.from <= level() && d.to >= level()) P.xp(id, M.has(id) ? 420 : 210); } });
  on('pray', () => { const v = men.find(c => c.id === 'valverde'); if (v) P.xp('valverde', 25); });
  if (G.progress?.roster) P.hydrate(G.progress.roster); return P;
}

/** --demo game/party : the company on a parade ground. ?ids=a,b,c  ?foes=n  ?screen=party|skills  ?line=1 (everyone in a row)  ?mounted=1 */
export async function demo(G, q) { return (await import('./party_demo.js')).demo(G, q); }
