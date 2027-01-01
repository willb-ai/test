// The presence of the Sapa Inca: what he does is nothing, slowly. presence(actor) works on any Actor whose human is the model in sapa_body.js; on anybody else it only keeps the gaze.
//   const p = presence(actor, {gaze: 'ground'|'level'|'far', breath: 1})      cinema.js C.sapa() calls this for every scene
//   p.look(target, sec = 3.6)   the head comes round like a door of stone: the eyes leave first, the head follows, no overshoot. target: Vector3 | Actor | Object3D
//   p.away(sec)                 back to the ground between you
//   p.raise(k = 1, sec = 2.2)   the right hand leaves the knee; p.raise(0) puts it back. p.incline(k)  the smallest nod there is
//   p.stop()                    gives the man back to the animator
// Attested (Xerez, Pedro Pizarro, Estete, Hernando Pizarro): eyes on the ground, no glance at the visitors, an answer through a lord at his side; low stool; two women with a thin cloth before him. Muad'Dib is only in the stillness, the low lens and the light.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
const { sin, cos, atan2, hypot, PI, max, min } = Math, cl = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * t * (t * (t * 6 - 15) + 10), wrap = a => atan2(sin(a), cos(a));
const Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), A = new THREE.Vector3(), H = new THREE.Vector3(), MQ = new THREE.Quaternion();
const GAZE = { ground: [.15, -.30], level: [.02, -.02], far: [-.03, .05] };   // head pitch (down +), eye height
/** a value that only moves when told to, and then takes its time */
const slow = v => { const s = { v, a: v, b: v, t: 1, d: 1, to(b, d) { s.a = s.v; s.b = b; s.t = 0; s.d = max(.01, d); }, step(dt) { if (s.t < 1) { s.t = min(1, s.t + dt / s.d); s.v = s.a + (s.b - s.a) * ease(s.t); } return s.v; } }; return s; };
const point = (t, out) => { if (!t) return null; if (t.isVector3) return out.copy(t); if (t.human?.headPos) return t.human.headPos(out); if (t.getWorldPosition) return t.getWorldPosition(out); return out.set(t.x ?? t[0], t.y ?? t[1], t.z ?? t[2]); };
export function presence(actor, opts = {}) {
  const h = actor?.human || actor, B = h?.bones; if (!B) return { look() {}, away() {}, raise() {}, incline() {}, stop() {}, remove() {} };
  h._presence?.stop(); const g = GAZE[opts.gaze] || GAZE.ground, full = !!h.sapa; let t = 0, tgt = null, on = 1, blinkT = 5, chk = 0;
  const hy = slow(0), hp = slow(g[0]), ey = slow(0), ep = slow(g[1]), lift = slow(0), nod = slow(0), k = slow(1), auto0 = h.auto; if (full) h.auto = false;
  const aim = () => { if (!point(tgt, A)) return null; h.headPos(H); A.sub(H); h.root.getWorldQuaternion(MQ).invert(); A.applyQuaternion(MQ); return [atan2(A.x, A.z), -atan2(A.y, hypot(A.x, A.z))]; };
  const p = {
    look(target, sec = 3.6) { tgt = target; const a = aim(); if (!a) return p; const y = cl(wrap(a[0]), -1.25, 1.25), pi = cl(a[1], -.4, .5); hy.to(y * .86, sec); hp.to(pi * .8, sec); ey.to(cl(y, -.42, .42), sec * .22); ep.to(cl(-pi, -.3, .25), sec * .22); p._settle = sec * .45; return p; },
    away(sec = 4.5) { tgt = null; p._settle = 0; hy.to(0, sec); hp.to(g[0], sec); ey.to(0, sec * .5); ep.to(g[1], sec * .5); return p; },
    raise(v = 1, sec = 2.2) { lift.to(v, sec); return p; }, incline(v = 1, sec = 1.6) { nod.to(v * .13, sec); return p; }, get looking() { return !!tgt; },
    stop() { if (!on) return; on = 0; if (full) { h.over = null; h.anim.lookAt = la; h.pose.raise = 0; h.auto = auto0 ?? true; h.gaze(0, 0, 0); } else h.anim?.lookAt?.(null); if (h._presence === p) h._presence = null; },
    remove() { p.stop(); }, _settle: 0,
  };
  h._presence = p; if (!full) return p; const own = opts.ownHead;
  // told to look through the animator (C.look, dialogue, older scenes): the same slow turn instead of a glance
  const la = h.anim.lookAt; la(null); h.anim.lookAt = v => { if (v && v !== tgt) p.look(v); else if (!v && tgt) p.away(); };
  h.over = (b, dt) => {
    t += dt; if (p._settle > 0 && (p._settle -= dt) <= 0) { const a = aim(); if (a) { ey.to(cl(a[0] - hy.b, -.3, .3), hy.d * .5); ep.to(cl(-(a[1] - hp.b), -.25, .2), hy.d * .5); } }   // the eyes come back to centre as the head arrives
    if (tgt && hy.t >= 1 && (chk += dt) > .5) { chk = 0; const a = aim(); if (a && Math.abs(cl(wrap(a[0]), -1.25, 1.25) * .86 - hy.v) > .10) p.look(tgt, 2.6); }   // whoever he watches may walk
    const br = t * .62 * (opts.breath || 1), s = sin(br) * .5 + sin(br * 2 + .6) * .12, w = k.step(dt), y = hy.step(dt), x = hp.step(dt) + nod.step(dt); h.pose.raise = lift.step(dt);
    b.chest.rotation.x -= .012 * s; b.neck.rotation.x += .006 * s;
    if (!own) { b.neck.quaternion.slerp(Q.setFromEuler(E.set(x * .42, y * .40, 0)), w); b.head.quaternion.slerp(Q.setFromEuler(E.set(x * .58 + .004 * s, y * .60, -y * .05)), w); b.chest.rotation.y += y * .10; }
    h.gaze(ey.step(dt), ep.step(dt), .5); if ((blinkT -= dt) < 0) { h.blink(); blinkT = 7 + (sin(t * 12.9898) * .5 + .5) * 7; }
  };
  return p;
}
// ------------------------------------------------------------------ the veil
/** createVeil({x, y, z, yaw, w = 2.6, h = 2.3, ahead = 1.25, women = true}): the thin cloth before him, a woman at each end. {group, women, set(0..1), open(sec), close(sec), update(dt), remove()}; 1 is on the floor and he is there.
 *  His shape on the cloth is the sun's own shadow of a seated man, computed in the cloth's shader: keep the light behind him (LIGHT.veil). Baños has its own, B.veil(k). */
export async function createVeil({ x = 0, y = 0, z = 0, yaw = 0, w = 2.6, h = 2.3, ahead = 1.25, women = true, seat = .45 } = {}) {
  const { gauze } = await import('../world/hero_banos_air.js'), group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = yaw; G.scene.add(group);
  const c = gauze(w, h); c.position.set(0, h, ahead); c.userData.u?.uSit?.value.set(0, seat - h + .6, -ahead); group.add(c); const W = []; let k = 0, a = 0, b = 0, u = 1, d = 1;
  if (women) { const { createHuman } = await import('./human.js'), { CAST } = await import('./cast.js'); for (const s of [-1, 1]) { const m = createHuman({ ...CAST.mamacona.human, seed: s > 0 ? 3 : 8 }); m.root.position.set(s * (w / 2 + .12), 0, ahead); m.root.rotation.y = -s * PI / 2; m.auto = false; m.expression?.('closed'); m.side = s; group.add(m.root); W.push(m); } }
  const V = { group, women: W, cloth: c, get k() { return k; }, set(v) { k = a = b = v; u = 1; c.userData.set(v); }, open(s = 7) { a = k; b = 1; u = 0; d = s; }, close(s = 7) { a = k; b = 0; u = 0; d = s; },
    update(dt) { if (u < 1) { u = min(1, u + dt / d); k = a + (b - a) * ease(u); c.userData.set(k); } for (const m of W) { m.update(dt); const up = 1 - k; for (const S of 'LR') { const q = m.bones['upperArm' + S]; q.quaternion.slerp(Q.setFromEuler(E.set(-.5 - 1.5 * up, 0, S === 'L' ? .1 : -.1)), .9); } m.bones.head.rotation.x += .22; } },
    remove() { group.parent?.remove(group); for (const m of W) m.dispose(); c.geometry.dispose(); c.material.dispose(); } };
  V.set(0); return V;
}
// ------------------------------------------------------------------ how to photograph him
/** SHOTS(actor)[name] -> {from, look, fov}: world positions. He is always a little above the lens; leave the rest of the frame empty. */
export function SHOTS(actor) {
  const h = actor.human || actor, r = h.root, e = h.headPos(new THREE.Vector3()), yaw = (() => { const v = new THREE.Vector3(0, 0, 1).applyQuaternion(r.getWorldQuaternion(new THREE.Quaternion())); return atan2(v.x, v.z); })(), fl = r.getWorldPosition(new THREE.Vector3()).y;
  const at = (x, y, z) => new THREE.Vector3(e.x + x * cos(yaw) + z * sin(yaw), y, e.z - x * sin(yaw) + z * cos(yaw));
  return {
    throne: { from: at(0, fl + .32, 5.2), look: at(0, fl + .98, 0), fov: 24 },      // from the floor, where the visitor's eyes should be
    alone: { from: at(0, fl + .5, 17), look: at(0, e.y + 1.4, 0), fov: 26 },          // small, central, and the room is his
    face: { from: at(.35, e.y - .22, 1.7), look: at(0, e.y - .01, 0), fov: 15 },      // below the fringe; the eyes
    profile: { from: at(-2.3, e.y - .30, .5), look: at(0, e.y - .06, .05), fov: 17 }, // one edge of light on the nose and the gold
    back: { from: at(.9, e.y + .15, -2.4), look: at(-.5, e.y - .3, 3), fov: 32 },     // what he sees
    hand: { from: at(-1.1, fl + .55, 1.25), look: at(-.16, fl + .62, .42), fov: 18 },
  };
}
/** sky settings (G.sky.set({reset: true, ...LIGHT.x})); az is relative: pass his yaw to light(name, yaw) so that the sun stands where the picture needs it */
const L = { back: { az: 172, el: 9, time: 17.6, o: { cloud: .25 } }, veil: { az: 180, el: 24, time: 16, o: { cloud: .2 } }, edge: { az: 112, el: 14, time: 17.2, o: { cloud: .3 } }, noon: { az: 25, el: 68, time: 12, o: { cloud: .1 } } };
export const LIGHT = L;
export const light = (name, yaw = 0) => { const l = L[name] || L.edge, o = { time: l.time, sun: [((yaw * 180 / PI + l.az) % 360 + 360) % 360, l.el], weather: 'clear', ...l.o }; G.sky.set({ reset: true, ...o }); return o; };
/** everything else stops: the music goes, the ambience may stay. hush() ... hush(false) */
export const hush = (on = true, fade = 1.6) => { if (on) G.audio?.music?.(null, { fade }); G.audio?.duck?.(!!on); };
// ?demo=chars/sapa&shot=throne|alone|face|profile|back|hand&light=back|edge|veil|noon&veil=0..1&look=1&raise=1&cast=atahualpa_captive&set=litter&dist=metres&cam=
export async function demo(GG, q) {
  const { createHuman, preloadHumans } = await import('./human.js'), { CAST } = await import('./cast.js'), { M } = await import('../world/matlib.js'); await preloadHumans(['atahualpa', ...(q.get('veil') != null ? ['mamacona'] : [])]); const h = createHuman({ ...CAST[q.get('cast') || 'atahualpa'].human }); GG.scene.add(h.root); GG.sapaDemo = h;
  const fl = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-PI / 2), M('flagstone')), st = new THREE.Mesh(new THREE.BoxGeometry(.5, .40, .36), M('ashlar')); st.position.y = .20; for (const m of [fl, st]) { m.receiveShadow = true; m.castShadow = m === st; GG.scene.add(m); } if (q.get('stand')) st.visible = false; else h.anim.setStance('sit', { seat: .42 }); h.update(.016);
  if (q.get('set') === 'litter') { const { litter } = await import('../world/inca.js'), g = litter({ grand: true }), y = 1.0; g.position.y = y; GG.scene.add(g); st.visible = false; g.updateMatrixWorld(true); g.userData.seat.getWorldPosition(h.root.position); (GG.actors ||= []).push({ human: h, anchor: g.userData.seat, pos: h.root.position, root: h.root, update() {} }); h.update(.016); h.root.updateMatrixWorld(true); }
  light(q.get('light') || 'back', 0); const p = presence(h), V = q.get('veil') != null ? await createVeil({ x: 0, z: 0 }) : null; V?.set(+q.get('veil')); h.root.updateMatrixWorld(true); const S = SHOTS(h)[q.get('shot') || 'throne'], c = GG.camera; c.position.copy(S.from); c.fov = S.fov; c.updateProjectionMatrix(); if (q.get('dist')) { c.position.sub(S.look).setLength(+q.get('dist')).add(S.look); c.position.y = Math.max(c.position.y, 1.2); c.fov = S.fov; } c.lookAt(S.look);
  let t = 0, a = 0; GG.demoTick = dt => { t += dt; if (!a && t > .4) { a = 1; if (q.get('look')) p.look(c.position.clone(), +q.get('look') > 1 ? +q.get('look') : 3.6); if (q.get('raise')) p.raise(1, 1); } h.update(dt); V?.update(dt); };
}
