// CINEMA: real-time cut scenes. A scene is a small program: it casts, lights, cuts and waits; the runner guarantees the landing. Docs: docs/api_cinema.md
//   export const play_x = scene({ id:'x', level:'gallo', len:40, setup(C){...}, async run(C){...}, end(C){...} });   await play_x(L, { ...anchors, land:{x,z,yaw} });
// RULE: everything temporary is made through C (and struck for you); everything that must be true afterwards is in end(C), which must be synchronous
// and must not depend on how far run() got. Watched, skipped or torn down, the order is always: strike everything, put back what was borrowed, end(C).
import * as THREE from 'three';
import { G, clamp, lerp, rng } from '../core/ctx.js';
import { Actor, actorById } from '../core/actor.js';
import { CANCEL } from '../core/level.js';
import { PRESETS } from '../render/sky.js';
import { createHorse, createAnimal } from '../chars/animals.js';
import { CAST } from '../chars/cast.js';

const sapaMod = import('../chars/sapa.js').catch(() => null);   // his presence and his veil, when that file exists
export const SKIP = Symbol('skip'), SCENES = {}, PI = Math.PI;
const V3 = THREE.Vector3, D2R = PI / 180, ASP = 2.39, v0 = new V3(), v1 = new V3(), v2 = new V3(), v3 = new V3(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler();
// ------------------------------------------------------------------ easing. A cut lands on a camera that is already moving, so 'linear' is the default.
const EASE = { linear: t => t, inout: t => t * t * (3 - 2 * t), heavy: t => t * t * t * (t * (t * 6 - 15) + 10), out: t => 1 - (1 - t) ** 3, in: t => t * t, start: t => t < 0.35 ? t * t / (0.7 - 0.1225) : (0.1225 + 0.7 * (t - 0.35)) / 0.5775, settle: t => 1 - (t < 0.65 ? (0.1225 + 0.7 * (0.65 - t)) / 0.5775 : (1 - t) ** 2 / 0.5775) };
/** horizontal lens in mm on a 36 mm gate -> vertical fov for this screen. On a narrow screen the width is kept, within reason. */
export const mmToFov = mm => { const a = G.camera?.aspect || 16 / 9, t = Math.tan(Math.atan(18 / mm)); return clamp(2 * Math.atan(t / Math.max(0.8, Math.min(a, 16 / 9))) / D2R, 3, 82); };
/** anything -> a point. Actor = eyes; {of:actor|Object3D, off:[left,up,forward]} rides with it; {a,b,k} between two; fn(t) */
function pt(p, out, t = 0) {
  if (!p) return out; if (typeof p === 'function') p = p(t, out) || out; if (p === out) return out; if (Array.isArray(p)) return out.set(p[0], p[1], p[2]);
  if (p.of) { const o = p.of, f = p.off || [0, 0, 0], y = o.yaw ?? o.rotation?.y ?? 0, c = Math.cos(y), s = Math.sin(y); if (o.isObject3D) o.getWorldPosition(out); else out.copy(o.pos); return out.set(out.x + c * f[0] + s * f[2], out.y + f[1], out.z - s * f[0] + c * f[2]); }
  if (p.a && p.b && p.k != null) { pt(p.a, out, t); const x = out.x, y = out.y, z = out.z; pt(p.b, out, t); return out.set(lerp(x, out.x, p.k), lerp(y, out.y, p.k), lerp(z, out.z, p.k)); }
  if (p.isObject3D) return p.getWorldPosition(out); if (p.pos) return eyes(p, out); return out.set(p.x, p.y, p.z);
}
function eyes(a, out) { try { if (a.human?.headPos && !a.human.seat) { a.human.headPos(out); if (Math.abs(out.y - a.pos.y) < 4 && out.lengthSq() > 0) return out; } } catch (e) { /* plain height below */ } return out.copy(a.pos).setY(a.pos.y + (a.height || 1.7) * 0.9); }
// ------------------------------------------------------------------ the camera head
const near = [], RIG = { s: null, pos: new V3(), look: new V3(), vel: new V3(), t: 0, seed: 1, push: new V3(), want: new V3(), focus: { focus: 10, range: null, amount: 1 }, foc: null };
function startShot(s) {
  G.director.drop?.();   // a held director shot would otherwise redraw over the scene every frame
  if (s.path && !s.curve) { s.curve = new THREE.CatmullRomCurve3(s.path.map(p => pt(p, new V3()).clone()), false, 'centripetal'); s.curve.arcLengthDivisions = 60; }
  if (Array.isArray(s.look?.[0])) { s.lcurve = new THREE.CatmullRomCurve3(s.look.map(p => new V3(...p)), false, 'centripetal'); s.lcurve.arcLengthDivisions = 40; }
  s.dur = s.dur || 8; RIG.s = s; RIG.t = 0; RIG.seed = (RIG.seed * 7 + 3) % 101; RIG.push.set(0, 0, 0); RIG.cut = true; G.director.active = true; applyShot(0); RIG.cut = true; if (G.test && !s.free) inspect(s);
}
function applyShot(dt) {
  const s = RIG.s, cam = G.camera; RIG.t += dt; const u = clamp(RIG.t / s.dur), e = (EASE[s.ease] || EASE.linear)(u), le = (EASE[s.lookEase || s.ease] || EASE.linear)(u), p = RIG.want, l = v2;
  if (s.curve) s.curve.getPointAt(e, p); else if (s.orbit) { const o = s.orbit, a = lerp(o.a0, o.a1 ?? o.a0, e), r = lerp(o.r, o.r1 ?? o.r, e); pt(o.c, p, RIG.t); p.x += Math.sin(a) * r; p.z += Math.cos(a) * r; p.y += lerp(o.y ?? 0, o.y1 ?? o.y ?? 0, e); } else { pt(s.from, p, RIG.t); if (s.to) p.lerp(pt(s.to, v1, RIG.t), e); }
  if (s.lcurve) s.lcurve.getPointAt(le, l); else { pt(s.look, l, RIG.t); if (s.lookTo) l.lerp(pt(s.lookTo, v1, RIG.t), le); }
  // weight: the head and the base both take a moment to follow a living subject
  if (RIG.cut || !s.lag) { RIG.pos.copy(p); RIG.look.copy(l); } else { const k = 1 - Math.exp(-dt / Math.max(0.01, s.lag)); RIG.pos.lerp(p, k); RIG.look.lerp(l, k); } RIG.cut = false;
  const w = (s.hand ?? 0.35), t = RIG.t + RIG.seed * 13.7, px = RIG.pos; cam.position.set(px.x + w * 0.012 * (Math.sin(t * 0.71) + 0.5 * Math.sin(t * 1.63)), px.y + w * 0.014 * (Math.sin(t * 0.93 + 1) + 0.4 * Math.sin(t * 2.1)), px.z + w * 0.012 * Math.sin(t * 0.57 + 2));
  if (!s.free) clearOf(cam.position, s.clear ?? 0.3, dt);
  cam.up.set(0, 1, 0); cam.lookAt(RIG.look); const mm = s.lensTo ? s.lens * (s.lensTo / s.lens) ** e : s.lens || 35, fov = mmToFov(mm), tv = Math.tan(fov * D2R / 2), th = tv * cam.aspect;
  // compose: put the subject where it belongs in the frame (fx, fy in -1..1 of the 2.39 picture), then the breath of the operator
  const fr = s.frame, f1 = s.frameTo || fr; let fx = 0, fy = 0; if (fr) { fx = lerp(fr[0], f1[0], e); fy = lerp(fr[1], f1[1], e) * Math.min(1, cam.aspect / ASP); }
  cam.rotateY(Math.atan(fx * th) + w * 0.0011 * (Math.sin(t * 0.53) + 0.6 * Math.sin(t * 1.27 + 1))); cam.rotateX(-Math.atan(fy * tv) + w * 0.0010 * (Math.sin(t * 0.61 + 3) + 0.5 * Math.sin(t * 1.43)));
  const roll = lerp(s.roll || 0, s.rollTo ?? s.roll ?? 0, e) * D2R + w * 0.0006 * Math.sin(t * 0.37); if (roll) cam.rotateZ(roll); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  const F = RIG.foc; if (F) { let d = pt(F.a, v1, RIG.t).distanceTo(cam.position); if (F.b) { F.t += dt; const k = EASE.inout(clamp(F.t / F.dur)); d = lerp(d, pt(F.b, v1, RIG.t).distanceTo(cam.position), k); } RIG.focus.focus = d; RIG.focus.range = F.range ?? Math.max(0.35, d * 0.16); }
  cam.updateMatrixWorld();
}
/** never inside the ground, a wall or a person */
function clearOf(p, r, dt) {
  const gy = G.terrain ? G.terrain.heightAt(p.x, p.z) : 0; if (p.y < gy + r) p.y = gy + r; near.length = 0; let bx = 0, by = 0, bz = 0;
  for (const c of G.world.near(p.x, p.z, r, near)) { if (c.cam === false || p.y < c.y0 - r || p.y > c.y1 + r || c.y1 - c.y0 < 0.1) continue;
    if (c.type === 'cyl') { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3, m = c.r + r - d; if (m > 0) { if (c.y1 + r - p.y < m) by = Math.max(by, c.y1 + r - p.y); else { bx += dx / d * m; bz += dz / d * m; } } continue; }
    const dx = p.x - c.x, dz = p.z - c.z, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, mx = c.w / 2 + r - Math.abs(lx), mz = c.d / 2 + r - Math.abs(lz); if (mx <= 0 || mz <= 0) continue; let top = c.y1; if (c.ramp) top = c.y0 + (c.y1 - c.y0) * clamp((lz + c.d / 2) / c.d); const my = top + r - p.y; if (my <= 0) continue;
    if (my <= mx && my <= mz) by = Math.max(by, my); else if (mx < mz) { const s = Math.sign(lx) || 1; bx += s * mx * c.cos; bz -= s * mx * c.sin; } else { const s = Math.sign(lz) || 1; bx += s * mz * c.sin; bz += s * mz * c.cos; } }
  const A = G.actors; for (let i = 0; i < A.length; i++) { const a = A[i]; if (!a.root.visible || p.y > a.pos.y + a.height + 0.25 || p.y < a.pos.y - 0.2) continue; const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz) || 1e-3, m = (a.radius || 0.35) * 0.9 + 0.2 - d; if (m > 0) { bx += dx / d * m; bz += dz / d * m; } }
  const k = RIG.cut || dt <= 0 ? 1 : 1 - Math.exp(-dt * 7); RIG.push.x += (bx - RIG.push.x) * k; RIG.push.y += (by - RIG.push.y) * k; RIG.push.z += (bz - RIG.push.z) * k; p.add(RIG.push);
}
/** harness only: say so when a subject is behind something or the lens had to be moved out of a wall */
function inspect(s) { const c = G.camera.position, n = s.tag || JSON.stringify(s.from || s.path?.[0] || 'orbit').slice(0, 60); if (RIG.push.length() > 0.25) console.warn(`cinema: lens pushed ${RIG.push.length().toFixed(2)} m out of something`, n); if (s.los === false || typeof s.look === 'function') return; const d = v3.copy(RIG.look).sub(c), L = d.length(); if (L < 1 || L > 140) return; const h = G.world.raycast(c.clone(), d.multiplyScalar(1 / L), L - 0.6, k => k.cam !== false); if (h) console.warn(`cinema: subject hidden at ${h.t.toFixed(1)} of ${L.toFixed(1)} m`, n, h.collider?.tag || (h.collider ? h.collider.type : 'ground')); }
// ------------------------------------------------------------------ hooks into the engine: the director's update, and a memory of the sky
let skyRec = {};
export function install() {
  const D = G.director, S = G.sky; if (D && !D.cine) { const u = D.update; D.cine = true; D.update = dt => { if (RIG.s && D.active) { applyShot(G.paused ? 0 : G.dt); RUN_?.frame(dt); } u(dt); }; }
  if (S && !S.cine) { S.cine = true; for (const k of ['set', 'tween']) { const f = S[k]; S[k] = (o = {}, d) => { const { reset, preset, ...x } = o; skyRec = { ...(reset ? {} : skyRec), ...(preset ? PRESETS[preset] : {}), ...x }; return f.call(S, o, d); }; } }
}
// ------------------------------------------------------------------ words on the picture
let ui = null; const OWN = new Set(['Crowd', 'taulichusco']);
function dom() {
  if (ui?.root.isConnected) return ui; const s = document.createElement('style'); s.textContent = `
.cine{position:absolute;inset:0;pointer-events:none;z-index:5;opacity:1}
.cine-sub{position:absolute;left:50%;bottom:calc(var(--box,7vh) + 2.6vh);transform:translateX(-50%);width:min(880px,84vw);text-align:center;font:400 calc(clamp(18px,2.9vh,30px)*var(--subs,1))/1.38 var(--body);color:#f6f1e6;text-shadow:0 0 2px rgba(0,0,0,.9),0 1px 3px rgba(0,0,0,.85),0 0 22px rgba(0,0,0,.6);opacity:0;transition:opacity .22s;text-wrap:balance}
.cine-sub.on{opacity:1}.cine-sub.own{font-style:italic;color:#f3d48a}.cine-sub small{display:block;font:600 .68em/1.5 var(--display);font-style:normal;color:#f6f1e6;opacity:.72;letter-spacing:.02em}.cine-sub.own small{color:#f3d48a}
.cine-card{position:absolute;left:calc(var(--pad,4vw) + 1vw);bottom:calc(var(--box,7vh) + 6vh);color:#f6f1e6;text-shadow:0 1px 20px rgba(0,0,0,.55);opacity:0;transition:opacity 1.4s}.cine-card.on{opacity:1}.cine-card b{display:block;font:600 clamp(28px,5vh,54px)/1.05 var(--display)}.cine-card span{display:block;margin-top:.5em;font:400 clamp(15px,2.2vh,21px)/1.4 var(--body);opacity:.88}
.cine-skip{position:absolute;right:calc(var(--pad,4vw) + env(safe-area-inset-right,0px));bottom:calc(var(--box,7vh)*.5);transform:translateY(50%);font:500 15px/1 var(--body);color:#f6f1e6;opacity:0;transition:opacity .3s;padding-bottom:7px}.cine-skip.on{opacity:.9}.cine-skip i{position:absolute;left:0;bottom:0;height:2px;width:100%;transform-origin:left;transform:scaleX(0);background:#ffd469}
.cine-veil{position:absolute;inset:0;background:#000;opacity:0;z-index:-1}`; document.head.append(s);
  const mk = (c, p) => { const e = document.createElement('div'); e.className = c; p.append(e); return e; }, root = mk('cine', G.ui.el), veil = mk('cine-veil', root), sub = mk('cine-sub', root), card = mk('cine-card', root), skip = mk('cine-skip', root); sub.setAttribute('aria-live', 'polite'); skip.innerHTML = '<span>Hold to skip</span><i></i>';
  return ui = { root, veil, sub, card, skip, bar: skip.lastChild };
}
const nameOf = w => typeof w === 'object' ? w.name : w === 'voice' ? '' : w === 'pizarro' ? 'Pizarro' : CAST[w]?.name || w;
export const readTime = t => clamp(1.15 + t.length * 0.056, 1.9, 7.5);
// ------------------------------------------------------------------ the set: everything a scene may touch
let RUN_ = null;
class Set_ {
  constructor(L, spec, a) { this.L = L; this.spec = spec; this.a = a; this.t = 0; this.dead = null; this.made = []; this.back = []; this.seen = new Set(); this.hold = 0; this.hint = 0; this.veil = 0; this.rng = rng(168); this.mode0 = G.mode; this.q = [0.45, 1, 1.35][G.quality] ?? 1; this.sky0 = { ...skyRec }; this.held = false; this.fx = G.fx; this.S = a.script; }
  n(k) { return Math.max(1, Math.round(k * this.q)); }
  // ---- time
  _w(f) { if (this.dead) return Promise.reject(this.dead); const p = this.L._wait(dt => { if (this.dead) throw this.dead; return f(dt); }); p.catch(() => {}); return p; }
  wait(s) { let t = 0; return this._w(dt => (t += dt) >= s); }
  until(fn, max = 30) { let t = 0; return this._w(dt => fn() || (t += dt) > max); }
  /** something that happens meanwhile */
  go(fn, after = 0) { const p = (async () => { if (after) await this.wait(after); return fn(); })(); p.catch(e => { if (e !== SKIP && e !== CANCEL) console.error('cinema', this.spec.id, e); }); return p; }
  tick(fn) { const f = dt => this.dead ? false : fn(dt, this.t); this.L.ticks.add(f); this.made.push(() => this.L.ticks.delete(f)); return () => this.L.ticks.delete(f); }
  // ---- camera
  /** CUT to a shot and return at once. See docs/api_cinema.md for every option */
  shot(o) { if (this.dead) throw this.dead; RIG.foc = o.dof ? { a: o.dof === true ? o.look : o.dof, range: o.range } : null; G.pipeline.setDof(RIG.foc ? Object.assign(RIG.focus, { amount: o.blur ?? 1 }) : null); startShot({ ...o }); this._key(o); return this; }
  /** CUT, then hold for its length (or `hold` if shorter, to cut away while it is still moving) */
  take(o) { this.shot(o); return this.wait(o.hold ?? o.dur ?? 8); }
  rack(to, dur = 1.2, range) { const F = RIG.foc; if (F) { F.a = F.b || F.a; F.b = to; F.t = 0; F.dur = dur; if (range) F.range = range; } }
  shake(v) { G.director.shake(v); }
  // ---- people
  /** a person for this scene only: struck afterwards. o: y stance hold(right hand) off(left hand) mood name visual anchor */
  cast(id, cast, x, z, yaw = 0, o = {}) { const { stance, hold, off, mood, ...r } = o, a = new Actor({ cast, x, z, yaw, y: o.y ?? this.floor(x, z), ...r, id: 'cine:' + id, weapon: hold === undefined ? o.weapon : hold, offhand: off === undefined ? o.offhand : off }); a.nonCombat = true; a.ghost = true; a.brain = null; if (hold === null) a.human.equip?.('R', null); if (off === null) a.human.equip?.('L', null); if (stance) a.anim?.setStance?.(stance); if (mood) a.human?.expression?.(mood); if (o.anchor) a.anchor = o.anchor; this.made.push(() => { if (!a.removed) a.remove(); }); return a; }
  horse(id, x, z, yaw, coat = 'bay', o = {}) { return this.cast(id, null, x, z, yaw, { visual: createHorse({ coat, tack: true, ...o }), faction: 'neutral', radius: 0.7, ...(o.y != null ? { y: o.y } : {}) }); }
  beast(id, kind, x, z, yaw, o = {}) { return this.cast(id, null, x, z, yaw, { visual: createAnimal(kind, o), faction: 'neutral', radius: 0.3, ...(o.y != null ? { y: o.y } : {}) }); }
  /** rider and horse together. -> {horse, man} */
  rider(id, cast, x, z, yaw, coat, o = {}) { const h = this.horse(id + ':h', x, z, yaw, coat, { y: o.y }), m = this.cast(id, cast, x, z, yaw, { stance: 'ride', ...o }); m.anchor = h.human.seat || h.root; return { horse: h, man: m, pos: h.pos }; }
  /** the Sapa Inca: his own look when it exists (cast `want`), stillness always. chars/sapa.js presence() is used when present */
  async sapa(id, want, x, z, yaw, o = {}) { const a = this.cast(id, CAST[want] ? want : want.includes('captive') ? 'atahualpa_captive' : 'atahualpa', x, z, yaw, { hold: null, off: null, ...o }); try { const SAPA = await sapaMod; const p = SAPA?.presence?.(a); if (p) this._own(p); } catch (e) { /* his look is somebody else's work */ } return a; }
  /** use someone who is already on the set; he goes back where he was unless end() moves him */
  borrow(w) { const a = typeof w === 'string' ? actorById(w) : w; if (!a || this.back.some(b => b.a === a)) return a || null; const s = { a, x: a.pos.x, y: a.pos.y, z: a.pos.z, yaw: a.yaw, anchor: a.anchor, brain: a.brain, control: a.control, follow: a._follow, ghost: a.ghost, stance: a.anim?.stance, expr: a.human?.expr, vis: a.root.visible }; a.brain = null; if (a !== G.player) a.control = null; a._follow = null; a.stop?.(); this.back.push(s); return a; }
  hide(...list) { for (const o of list.flat()) { if (!o) continue; if (o.root && o.pos) { this.borrow(o); o.root.visible = false; } else if (o.setVisible) { o.setVisible(false); this.made.push(() => o.setVisible(true)); } else if (o.isObject3D && o.visible) { o.visible = false; this.made.push(() => { o.visible = true; }); } } }
  /** the player is never puppeteered: a double in the same clothes does the acting */
  hero(x, z, yaw, o = {}) { const p = G.player, id = o.cast || p?.spec?.cast || 'pizarro'; this.hide(p); const d = this.cast('hero', id, x, z, yaw, o); return d; }
  walk(a, x, z, o = {}) { if (this.dead) throw this.dead; if (a.horse) a = a.horse; const g = { stop: 0.15, timeout: 90, speed: 1.3, ...o }; const p = a.moveTo(x, z, g); const w = this._w(() => !a._go || Math.hypot(a.pos.x - x, a.pos.z - z) < 0.3).then(() => p && undefined); w.catch(() => {}); return w; }
  mark(a, x, z, yaw, y) { a.place(x, z, yaw, y ?? this.floor(x, z, a.pos.y)); return a; }
  look(a, t) { a.anim?.lookAt?.(t || null); }
  /** the floor under a roof, not the roof */
  floor(x, z, y) { return G.world.groundY(x, z, y ?? this.a.floor ?? (G.terrain ? G.terrain.heightAt(x, z) + 1.4 : 1.4)); }
  // ---- things
  prop(o, x, z, ry = 0, y) { o.position.set(x, y ?? this.floor(x, z), z); o.rotation.y = ry; this.L.dyn.add(o); this.made.push(() => { o.parent?.remove(o); o.traverse?.(m => { if (m.geometry && !m.geometry.userData.shared && m.geometry.userData.cine) m.geometry.dispose(); }); }); return o; }
  crowd(o) { try { const g = G.crowd.add({ ...o, count: o.count ? this.n(o.count) : undefined }); this.made.push(() => g.remove?.()); return g; } catch (e) { console.warn('cinema crowd', this.spec.id, e.message); return null; } }
  fires(o) { try { const g = G.crowd.fires({ ...o, count: o.count ? this.n(o.count) : undefined }); this.made.push(() => g.remove?.()); return g; } catch (e) { console.warn('cinema fires', e.message); return null; } }
  /** a face gets a small soft key from the lens's shoulder unless the shot says fill:0. fill: strength, fillColor */
  _key(o) { this.key?.remove?.(); this.key = null; const a = o.look?.pos ? o.look : null, k = o.fill ?? (a && (o.lens || 0) >= 55 ? 1 : 0); if (!k || !a || !G.fx.light) return; eyes(a, v0); v1.copy(G.camera.position).sub(v0); const d = v1.length(); if (d > 13) return; v1.normalize(); v3.set(v1.z, 0, -v1.x).multiplyScalar((o.fillSide ?? 1) * 0.75); v0.addScaledVector(v1, Math.min(1.25, d * 0.8)).add(v3); v0.y += 0.45; this.key = G.fx.light(v0, { color: o.fillColor || '#ffe0bd', intensity: 1.5 * k, range: 5 }); if (!this.keyed) { this.keyed = true; this.made.push(() => this.key?.remove?.()); } }
  _own(h) { if (h) this.made.push(() => { try { (h.remove || h.stop)?.call(h, true); } catch (e) { /* already gone */ } }); return h; }
  light(p, o) { return this._own(G.fx.light?.(p, o)); } fire(p, o) { return this._own(G.fx.fire?.(p, o)); } emit(k, p, o) { return this._own(G.fx.emitter?.(k, p, o)); } air(k, o) { return this._own(G.fx.ambient?.(k, o)); }
  beam(o) { const m = this._own(G.fx.shaft?.(o)); return m; } burst(k, p, o) { G.fx.burst?.(k, p, o); }
  // ---- light and air
  sky(o) { this.litSky = true; G.sky.set(o); } skyTo(o, d) { this.litSky = true; G.sky.tween(o, d); }
  duo(o) { this.duoed = true; G.pipeline.duotone(o); } desat(v) { this.des = true; G.pipeline.desat(v); }
  /** very rarely. Restored at the end */
  slow(k) { G.timeScale = k; }
  // ---- sound
  sfx(id, o) { G.audio.sfx(id, o); } music(id, fade = 2) { G.audio.music(id, { fade }); } amb(id) { G.audio.ambience(id); } sting(id) { G.audio.stinger(id); }
  /** the music goes; the room stays */
  silence(fade = 0.8) { G.audio.music(null, { fade }); }
  // ---- words
  /** lines from data/script. o.own: true | [indices] | fn(line) = spoken in an Andean tongue (second colour). o.gap seconds between, o.hold extra on the last */
  async say(lines, o = {}) {
    lines = (Array.isArray(lines?.[0]) ? lines : [lines]).filter(l => l?.[1]); const d = dom();
    for (let i = 0; i < lines.length; i++) { const [who, text, m = {}] = lines[i], own = Array.isArray(o.own) ? o.own.includes(i) : typeof o.own === 'function' ? o.own(lines[i]) : o.own ?? (OWN.has(who) || (CAST[who]?.faction === 'inca' && who !== 'martinillo' && who !== 'felipillo')), nm = nameOf(who);
      const a = o.as?.[who] || (who === 'pizarro' ? G.actors.find(b => b.id === 'cine:hero') : null) || actorById('cine:' + who) || actorById(who); if (a && !a.dead) a.human?.expression?.(m.mood || 'neutral');
      d.sub.classList.toggle('own', !!own); d.sub.replaceChildren(); if (nm && this.lastWho !== nm) { const s = document.createElement('small'); s.textContent = nm; d.sub.append(s); } d.sub.append(text); d.sub.classList.add('on'); this.lastWho = nm;
      await this.wait(readTime(text) + (i === lines.length - 1 ? o.hold || 0 : 0)); d.sub.classList.remove('on'); await this.wait(i < lines.length - 1 ? o.gap ?? 0.35 : 0.2); }
  }
  /** a place and a date, quietly, low left */
  card(title, sub = '', dur = 4.5) { const d = dom(); d.card.replaceChildren(); const b = document.createElement('b'), s = document.createElement('span'); b.textContent = title; s.textContent = sub; d.card.append(b, s); d.card.classList.add('on'); this.go(async () => { await this.wait(dur); d.card.classList.remove('on'); }); }
  /** our own black, over the picture and under the words. dur 0 = a cut */
  black(k, dur = 1) { this.veilTo = k; this.veilV = dur > 0 ? 1 / dur : 1e9; if (dur <= 0) { this.veil = k; dom().veil.style.opacity = k; } return dur > 0 ? this.wait(dur) : Promise.resolve(); }
  /** the player lands here when it is over */
  land(x, z, yaw, y) { const p = G.player; if (!p) return; p.place(x, z, yaw, y ?? this.floor(x, z)); this.faced = yaw; }
  // ---- called by the runner
  frame(dt) { // real time
    if (G.paused || this.dead) return; if (G.dt > 0) this.t += G.dt; if (this.veilTo != null && this.veil !== this.veilTo) { const d = this.veilTo - this.veil, m = this.veilV * dt; this.veil = Math.abs(d) <= m ? this.veilTo : this.veil + Math.sign(d) * m; dom().veil.style.opacity = this.veil.toFixed(3); }
    const I = G.input, any = I.down('skip') || I.down('interact') || I.down('jump') || I.down('pause') || I.down('light') || touching, d = ui; if (any && !this.held0 && this.t > 0.15) { this.hint = 2.2; } this.held0 = any; this.hint -= dt; this.hold = any && this.t > 0.3 ? this.hold + dt : Math.max(0, this.hold - dt * 3);
    if (d) { d.skip.classList.toggle('on', this.hint > 0 || this.hold > 0.05); d.bar.style.transform = `scaleX(${clamp(this.hold / 0.9).toFixed(2)})`; } if (this.hold >= 0.9) this.skip();
  }
  skip() { if (!this.dead) { this.dead = SKIP; } }
  strike() {
    if (this.struck) return; this.struck = true; for (const f of this.made.reverse()) try { f(); } catch (e) { console.warn('cinema strike', this.spec.id, e.message); } this.made.length = 0;
    for (const s of this.back) { const a = s.a; if (a.removed) continue; a.stop?.(); a.anchor = s.anchor; a.brain = s.brain; a.control = s.control; a._follow = s.follow; a.ghost = s.ghost; a._face = null; a.root.visible = s.vis; a.anim?.stop?.(0); if (s.stance) a.anim?.setStance?.(s.stance); a.anim?.lookAt?.(null); a.human?.expression?.(s.expr || 'neutral'); if (!s.anchor) a.place(s.x, s.z, s.yaw, s.y); }
    if (this.litSky) G.sky.set({ reset: true, ...this.sky0 }); if (this.duoed) G.pipeline.duotone(null); if (this.des) G.pipeline.desat(0); G.timeScale = 1; G.pipeline.setDof(null); RIG.s = null; RIG.foc = null;
    if (ui) { ui.sub.classList.remove('on'); ui.card.classList.remove('on'); ui.skip.classList.remove('on'); ui.veil.style.opacity = 0; }
  }
}
let touching = false; if (typeof addEventListener !== 'undefined') { addEventListener('pointerdown', e => { if (RUN_ && e.pointerType === 'touch') touching = true; }, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { touching = false; }, true); }
/** spec: {id, level, len, setup(C), run(C) async, end(C) sync}. Returns async (L, ctx) => 'watched' | 'skipped' | 'instant' */
export function scene(spec) {
  const fn = async (L, a = {}) => {
    install(); if (RUN_) { RUN_.skip(); await L.until(() => !RUN_); } const C = new Set_(L, spec, { ...spec.defaults, ...a }), auto = G.test?.auto && !a.force; let out = 'watched', done = false; RUN_ = C; if (G.crowd && !C.a.crowds) C.a.crowds = {};
    const finish = torn => { if (done) return; done = true; C.dead = C.dead || SKIP; C.torn = !!torn; C.strike(); try { if (spec.land !== false && C.a.land && G.player) C.land(C.a.land.x, C.a.land.z, C.a.land.yaw ?? G.player.yaw, C.a.land.y); spec.end?.(C); } catch (e) { console.error('cinema end', spec.id, e); } const i = L.subs.indexOf(tear); if (i >= 0) L.subs.splice(i, 1); if (RUN_ === C) RUN_ = null; if (!torn) { G.mode = C.mode0; if (!(C.mode0 === 'cutscene' && a.keepCamera)) { if (C.a.black) G.ui.fade(true, 0); G.director.release(); if (C.faced != null) G.player?.resetCamera?.(C.faced); } G.input.clear(); } };
    const tear = () => finish(true); L.subs.push(tear);
    if (auto) { finish(false); return 'instant'; }
    try {
      G.mode = 'cutscene'; G.input.clear(); if (G.player) G.player.vel.set(0, 0, 0); G.ui.letterbox(true); G.ui.setObjective?.(''); G.ui.marker?.(null); G.ui.prompt?.(null); dom(); await spec.setup?.(C); if (C.dead) throw C.dead; if (G.ui.faded) G.ui.fade(false, a.fadeIn ?? 1.2); await spec.run(C);
      C.dead = SKIP;
    } catch (e) { if (e === CANCEL) { finish(true); throw e; } if (e !== SKIP) { console.error('cinema', spec.id, e); G.lastError = G.test ? String(e.stack || e) : G.lastError; out = 'error'; } else out = 'skipped'; }
    if (done) throw CANCEL; const v = C.veil, sk = out === 'skipped'; if (sk) { G.ui.fade(true, 0.18); await L.wait(0.2); } if (done) throw CANCEL; finish(false); if (!C.a.black && (sk || v > 0.5)) { if (!sk) G.ui.fade(true, 0); await L.wait(0.06); G.ui.fade(false, 0.7); } return out;
  };
  fn.spec = spec; (SCENES[spec.level] ||= {})[spec.id] = fn; return fn;
}
/** stop whatever is playing and land it (the pause menu, a bot, a test) */
export const skipScene = () => RUN_?.skip();
export const playing = () => RUN_?.spec.id || null;
install();
// ------------------------------------------------------------------ small mathematics for blocking
export const at = (o, left = 0, fwd = 0, up = 0) => { const y = o.yaw || 0, c = Math.cos(y), s = Math.sin(y), p = o.pos || o; return [p.x + c * left + s * fwd, (p.y || 0) + up, p.z - s * left + c * fwd]; };
export const ringOf = (n, x, z, r, r2 = 0, face = 0, R = Math.random) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5 * R()) / n * 2 * PI, d = r + r2 * R(); return { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, yaw: a + (face ? 0 : PI) }; });
export const ranksOf = (x, z, yaw, files, rows, dx = 1.1, dz = 1.3, jit = 0.15, R = Math.random) => { const c = Math.cos(yaw), s = Math.sin(yaw), out = []; for (let j = 0; j < rows; j++) for (let i = 0; i < files; i++) { const a = (i - (files - 1) / 2) * dx + (R() - 0.5) * jit, b = -j * dz + (R() - 0.5) * jit; out.push({ x: x + c * a + s * b, z: z - s * a + c * b, yaw: yaw + (R() - 0.5) * jit * 0.5 }); } return out; };
// ------------------------------------------------------------------ ?demo=game/cinema&level=ID&scene=NAME&t=SECONDS  (the real level's set; its stages are not run)
export async function demo(G_, q) { const m = await import('../cinema/index.js'); return m.demo(G_, q); }
