// Actor: anything that stands, walks, fights. Visual comes from chars/human.js (or an animal).
import * as THREE from 'three';
import { G, emit, clamp, dampAngle, dist2, yawTo, wrapPi } from './ctx.js';
import { createHuman } from '../chars/human.js';
import { CAST } from '../chars/cast.js';
let uid = 1;
export class Actor {
  /** spec: {id, name, cast:'atahualpa' | human:{...createHuman spec}, faction, x,z,y?,yaw, hp, kind, weapon, offhand, radius} */
  constructor(spec) {
    this.uid = uid++; this.id = spec.id || 'a' + this.uid; this.spec = spec;
    const cast = spec.cast ? CAST[spec.cast] : null; if (spec.cast && !cast) console.warn('unknown cast', spec.cast);
    this.name = spec.name || cast?.name || ''; this.faction = spec.faction || cast?.faction || 'neutral'; this.kind = spec.kind || cast?.kind || 'civil';
    this.human = spec.visual || createHuman({ ...(cast?.human || {}), ...(spec.human || {}) }); this.root = this.human.root; this.anim = this.human.anim;
    this.height = this.human.height || 1.7; this.radius = spec.radius || 0.35;
    this.pos = new THREE.Vector3(spec.x || 0, 0, spec.z || 0); this.pos.y = spec.y ?? G.world.groundY(this.pos.x, this.pos.z); this.vel = new THREE.Vector3(); this.yaw = spec.yaw || 0;
    this.maxHp = this.hp = spec.hp ?? cast?.hp ?? 100; this.poise = 0; this.dead = false; this.grounded = true; this.invuln = 0; this.stun = 0;
    this.turnSpeed = 9; this.control = null; // control: fn(dt) overriding movement (player, rider, cutscene)
    this.brain = null;                        // brain: {update(actor,dt)} set by combat/party/levels
    this._go = null; this._follow = null; this._face = null; this.noGravity = false; this.ghost = false; this.speed = 0; this.anchor = null; // anchor: Object3D to ride (litter, horse seat)
    const w = spec.weapon ?? cast?.weapon, o = spec.offhand ?? cast?.offhand; if (w) this.human.equip('R', w); if (o) this.human.equip('L', o); this.weapon = w || null; this.offhand = o || null;
    G.scene.add(this.root); G.actors.push(this); this.sync();
  }
  get alive() { return !this.dead; }
  place(x, z, yaw, y) { this.pos.set(x, y ?? G.world.groundY(x, z), z); if (yaw != null) this.yaw = yaw; this.vel.set(0, 0, 0); this._go = null; this.sync(); return this; }
  /** Walk to a point. resolves true on arrival, false if interrupted */
  moveTo(x, z, { speed = 1.6, stop = 0.35, face = null, timeout = 60 } = {}) { this._go?.done(false); return new Promise(r => { this._go = { x, z, speed, stop, t: timeout, last: 0, done: v => { this._go = null; if (v && face != null) this._face = { yaw: face, t: 1.5 }; r(v); } }; }); }
  follow(target, { dist = 2.5, speed = 4.5, side = 0 } = {}) { this._follow = target ? { target, dist, speed, side } : null; }
  stop() { this._go?.done(false); this._follow = null; this.vel.x = this.vel.z = 0; }
  /** face a yaw, or an {x,z} */
  face(t) { this._face = { yaw: typeof t === 'number' ? t : null, at: typeof t === 'number' ? null : t, t: 1.5 }; }
  play(name, opts) { return this.anim.play(name, opts); }
  say(text, dur) { return G.ui.bark(this, text, dur); }
  steer(tx, tz, speed, dt) { const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1; const k = 1 - Math.exp(-10 * dt); this.vel.x += (dx / d * speed - this.vel.x) * k; this.vel.z += (dz / d * speed - this.vel.z) * k; this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), this.turnSpeed, dt); }
  update(dt) {
    if (this.invuln > 0) this.invuln -= dt; if (this.stun > 0) this.stun -= dt;
    if (this.anchor) { this.anchor.updateWorldMatrix(true, false); const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(); this.anchor.matrixWorld.decompose(p, q, new THREE.Vector3()); this.pos.copy(p); this.yaw = e.setFromQuaternion(q, 'YXZ').y; this.sync(); this.human.update(dt); return; }
    if (!this.dead && this.stun <= 0) {
      if (this.control) this.control(dt);
      else {
        let moved = false;
        if (this._go) { const g = this._go, d = Math.hypot(g.x - this.pos.x, g.z - this.pos.z); g.t -= dt; if (d < g.stop) g.done(true); else if (g.t <= 0) { this.place(g.x, g.z); g.done(true); } else { this.steer(g.x, g.z, g.speed, dt); moved = true; if (this.speed < 0.15 * g.speed) { g.last += dt; if (g.last > 2.5) { g.last = 0; const a = Math.random() * 6.3; this.pos.x += Math.sin(a) * .6; this.pos.z += Math.cos(a) * .6; } } else g.last = 0; } }
        else if (this._follow) { const f = this._follow, t = f.target, p = t.pos, ry = t.yaw; const gx = p.x - Math.sin(ry) * f.dist + Math.cos(ry) * f.side, gz = p.z - Math.cos(ry) * f.dist - Math.sin(ry) * f.side, d = Math.hypot(gx - this.pos.x, gz - this.pos.z); if (d > 60) this.place(gx, gz); else if (d > (this._fm ? 0.6 : 1.6)) { this._fm = true; this.steer(gx, gz, clamp(d * 1.4, 1.2, f.speed * (d > 9 ? 1.6 : 1)), dt); moved = true; } else this._fm = false; }
        else if (this.brain) moved = !!this.brain.update(this, dt);
        if (!moved && !this.brain?.moves) { const k = Math.exp(-12 * dt); this.vel.x *= k; this.vel.z *= k; }
        if (this._face && !moved) { const y = this._face.yaw ?? yawTo(this.pos, this._face.at.pos || this._face.at); this.yaw = dampAngle(this.yaw, y, 7, dt); if ((this._face.t -= dt) <= 0) this._face = null; }
      }
    } else if (!this.control) { const k = Math.exp(-6 * dt); this.vel.x *= k; this.vel.z *= k; }
    if (!this.ownPhysics) this.physics(dt);
    this.sync(); this.human.update(dt);
  }
  physics(dt) {
    const px = this.pos.x, pz = this.pos.z; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (!this.ghost) this.hits = G.world.resolve(this.pos, this.radius, this.height);
    const g = G.world.groundY(this.pos.x, this.pos.z, this.pos.y);
    if (this.noGravity) { this.pos.y += this.vel.y * dt; }
    else { this.vel.y -= 22 * dt; this.pos.y += this.vel.y * dt; if (this.pos.y <= g || (this.grounded && this.vel.y <= 0 && this.pos.y - g < 0.4)) { if (!this.grounded && this.vel.y < -9) emit('land', { actor: this, v: -this.vel.y }); this.pos.y = g; this.vel.y = 0; this.grounded = true; } else this.grounded = false; }
    this.speed = dt > 0 ? Math.hypot(this.pos.x - px, this.pos.z - pz) / dt : 0; if (!this.control) this.anim.setLocomotion(this.speed, 0, this.grounded);
  }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  /** Generic damage entry. combat.js may replace via G.combat.damage */
  hurt(amount, from, info = {}) { return G.combat.damage(this, amount, from, info); }
  remove() { this._go?.done(false); const i = G.actors.indexOf(this); if (i >= 0) G.actors.splice(i, 1); this.root.parent?.remove(this.root); this.removed = true; this.human.dispose?.(); }
}
export const actorById = id => G.actors.find(a => a.id === id);
export const enemiesOf = a => G.actors.filter(b => b.alive && b.faction !== a.faction && b.faction !== 'neutral' && a.faction !== 'neutral' && !b.nonCombat);
export function separate(dt) { // cheap crowd separation between actors
  const A = G.actors; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.dead || b.dead || a.anchor || b.anchor || a.ghost || b.ghost) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, r = a.radius + b.radius, d2 = dx * dx + dz * dz; if (d2 > r * r || d2 < 1e-6 || Math.abs(a.pos.y - b.pos.y) > 1.5) continue; const d = Math.sqrt(d2), p = (r - d) * 0.5 * Math.min(1, dt * 14), wa = a === G.player ? 0.3 : 1, wb = b === G.player ? 0.3 : 1; a.pos.x -= dx / d * p * wa; a.pos.z -= dz / d * p * wa; b.pos.x += dx / d * p * wb; b.pos.z += dz / d * p * wb; }
}
