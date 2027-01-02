// cusco level: shared staging helpers. Owner: level cusco. (scope, stage cuts, people, watchers, test driver)
import { receiveHouseholds } from '../world/cusco/haukaypata.js';
import * as THREE from 'three';
import { G, clamp, rng } from '../core/ctx.js';
import { disposeTree } from '../core/level.js';
import { SCRIPT } from '../data/script/index.js';
import { PRESETS } from '../render/sky.js';
import { CUSCO_SKY, groundH } from '../world/hero_cusco.js';
import { createPlayer } from '../game/player.js';
/** the script says 'closed' of a guarded face; the faces themselves take the word for shut eyes. Here it is a shut mouth. */
const face = o => Array.isArray(o) ? o.length && typeof o[0] === 'string' && o[2]?.mood === 'closed' ? [o[0], o[1], { ...o[2], mood: 'stern' }] : o.map(face) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, face(v)])) : o;
export const S = face(SCRIPT.cusco), V3 = THREE.Vector3, TAU = Math.PI * 2;
export const gy = (x, z) => groundH(x, z) + .04, yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), P = () => G.player.pos;
/** night over the city: indigo, a low moon, stars; the gold comes from fire */
export const NIGHT = { ...PRESETS.cajamarca_night, time: 23.2, cloud: .12, stars: 1, dust: .18, fogNear: 60, fogFar: 1900 };
export const DUSK = { ...PRESETS.cusco, time: 17.9, sunEl: 5, sunAz: 205, sunI: 1.1, ambI: .7, zenith: '#1b1f52', mid: '#7a4a62', horizon: '#ff8a2c', glow: '#ffb040', dust: .5, stars: .1, shafts: 1 };
export function setSky(name, extra = {}) { const o = name === 'night' ? NIGHT : name === 'dusk' ? DUSK : { ...PRESETS.cusco, ...(CUSCO_SKY[name] || {}) }; G.sky.set({ reset: true, ...o, ...extra }); }

/** everything a stage registers, so that the next stage can start clean without a level teardown */
export function scope(L) {
  const offs = [], sc = {
    tick(fn) { const o = L.tick(fn); offs.push(o); return o; }, on(ev, fn) { const o = L.on(ev, fn); offs.push(o); return o; },
    interact(t, label, fn, o) { const h = L.interact(t, label, fn, o); offs.push(() => h.remove()); return h; },
    use(t, label, o) { let used = false; sc.interact(t, label, () => { used = true; }, { ...o, once: true }); return L.until(() => used); },
    /** optional thing worth walking over to: prompt, then fn once */
    find(t, label, fn, o) { return sc.interact(t, label, fn, { r: 2.6, ...o, once: true }); },
    end() { for (const f of offs.splice(0)) try { f(); } catch { } },
  }; return sc;
}
// The paving belongs to the mountain. The town, including its banners,
// smoke and far terraces, stays out of sight behind the cloud on the pass.
export function veilCity(L, hidden) {
  const { C, T, ring, life, households } = L.state;
  C.group.visible = !hidden;
  T?.hide(hidden);
  ring?.hide(hidden);
  if (life) life.visible = !hidden;
  for (const g of households) g.visible = !hidden;
}
/**
 * Start a stage. fresh: the world was wiped by the runner. Otherwise we cut: black, clear the last stage's people, place everything anew, so both ways are the same.
 * o: {sky, skyX, cast, x, z, y, yaw, phase, pop, party, mummies, smoke, music, amb, north, camp}
 */
export async function begin(L, fresh, o) {
  if (!fresh) { await L.fade(true, .7); L.state.sc?.end(); for (const a of [...G.actors]) a.remove(); G.player = null; disposeTree(L.dyn); L.dyn.clear(); G.crowd?.clear?.(); G.combat.reset(); G.party.reset(); G.fx?.reset?.(); L.cam.release(); G.ui.letterbox?.(false); G.timeScale = 1; }
  const sc = L.state.sc = scope(L), C = L.state.C; L.state.hush = false; G.ui.setObjective?.('', ''); G.ui.marker?.(null);
  setSky(o.sky || 'morning', o.skyX); await C.mummies(!!o.mummies); if (o.mummies) for (const g of C.group.children) if (g.type === 'Group' && !g.name && g.children[0]?.name === 'cusco') L.state.T?.adopt(g, .05, 13); C.smoke(o.smoke ?? 1);
  if (o.grade) G.pipeline?.setGrade?.({ ...(G.pipeline.grades?.cusco || {}), ...o.grade }, 0);
  if (L.state.north) L.state.north.visible = !!o.north; if (L.state.flames) L.state.flames.visible = !!o.flames; if (L.state.walls) L.state.walls.visible = !!o.walls; if (L.state.post) L.state.post.visible = !!o.post; if (L.state.camp) L.state.camp.visible = o.camp !== false;
  const p = createPlayer({ cast: o.cast || 'pizarro', x: o.x, z: o.z, yaw: o.yaw || 0 }); if (o.y != null) p.place(o.x, o.z, o.yaw || 0, o.y);
  if (o.phase) { C.populate(o.phase, o.pop); if (!o.shut && !o.veil) receiveHouseholds(C, o.phase); } sc.tick(dt => { C.update(dt); });
  veilCity(L, !!o.veil); C.ignite(o.gold ?? (o.sky === 'dawn' || o.sky === 'burning' ? 0 : o.sky === 'night' ? .08 : 1));
  for (const m of L.state.ground || []) if (o.valley) G.terrain.group.add(m); else m.removeFromParent(); // the valley's own shadow matters on the pass, not on the sand
  shut(L, o.shut);
  { const g = L.state.gold; if (g?.emissive) { L.state.goldWas ||= [g.emissive.clone(), g.emissiveIntensity]; if (o.gild) { g.emissive.set('#ffb03a'); g.emissiveIntensity = o.gild; } else { g.emissive.copy(L.state.goldWas[0]); g.emissiveIntensity = L.state.goldWas[1]; } } }
  if (o.party) G.party.deploy(L, { ids: o.party, x: o.x, z: o.z, yaw: o.yaw || 0 });
  G.audio.music(o.music || null, { fade: 3 }); G.audio.ambience(o.amb || null); G.mode = 'play';
  if (!fresh) { p.resetCamera?.(o.yaw || 0); L.fade(false, 1).catch(() => { }); }
  return { p, sc, C };
}
/** inside one of the great halls nothing else of the city is drawn; the open door is a white glare. in: name of the hall, or nothing to open the world again */
function shut(L, name) {
  const C = L.state.C, was = L.state.shut; if (was) { for (const [o, v] of was) o.visible = v; L.state.shut = null; } if (!name) return; const list = L.state.shut = [], off = o => { list.push([o, o.visible]); o.visible = false; };
  for (const o of C.group.children) { if (o.name !== name && o.visible && !o.getObjectByName(name)) off(o); } const ct = C.group.getObjectByName('cusco'); if (ct?.getObjectByName(name)) for (const o of ct.children) if (o.name !== name && o.visible) off(o);
  for (const o of L.group.children) if (o !== C.group && o.visible && !o.getObjectByName(name) && !o.isLight) off(o);
  // a black shell behind the stones, so that no joint lets the sky in
  const box = new THREE.Box3().setFromObject(C.group.getObjectByName(name)), c = box.getCenter(new V3()), w = box.getSize(new V3()), q = new THREE.Mesh(new THREE.BoxGeometry(w.x - .8, 34, w.z - .8), new THREE.MeshBasicMaterial({ color: '#060406', fog: false, side: THREE.BackSide })); q.position.set(c.x, 16.6, c.z); L.dyn.add(q);
}
/** a person of the stage (neutral unless told). y given for anyone under a roof or a beam */
export function npc(L, id, cast, x, z, yaw = 0, o = {}) { const a = L.ensure(id, { cast, x, z, yaw, faction: 'neutral', ...o, y: o.y ?? gy(x, z) }); a.nonCombat = true; return a; }
export const sit = a => { a.anim.setStance?.('sit'); return a; }, kneel = a => { a.anim.setStance?.('kneel'); return a; }, stand = a => { a.anim.setStance?.('relaxed'); return a; };
/** letterboxed talk with a held frame; control returns afterwards */
export async function scene(L, frame, ...beats) { L.cutscene(true); try { frame?.(); for (const b of beats) typeof b === 'function' ? await b() : await L.say(...b); } finally { L.cutscene(false); G.ui.letterbox?.(false); G.mode = 'play'; } }
/** one of the written barks now and then, from whoever is nearest of `who`; never while the stage is hushed */
export function barks(L, sc, lines, who, { first = 14, every = [26, 44], r = 16 } = {}) {
  let t = first, i = 0; const R = rng(lines.length * 7 + 3);
  sc.tick(dt => { if (G.mode !== 'play' || L.state.hush || G.ui.busy) return; t -= dt; if (t > 0) return; t = every[0] + R() * (every[1] - every[0]); const c = (typeof who === 'function' ? who() : who).filter(a => a && !a.dead && dist(a.pos, P()) < r).sort((a, b) => dist(a.pos, P()) - dist(b.pos, P()))[0]; if (!c) { t = 4; return; } G.ui.bark(c, lines[i++ % lines.length]); });
}
/** a small warm light that can be carried: lantern, candle, brazier glow. No shadow. */
export function glow(L, x, y, z, { color = '#ffb35a', i = 14, d = 16 } = {}) { const l = new THREE.PointLight(color, i, d, 1.6); l.position.set(x, y, z); L.dyn.add(l); return l; }
/** a lantern: a lit horn box on a ring, with its light */
export function lantern(L) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.16, .24, .16), new THREE.MeshBasicMaterial({ color: '#ffd28a' })), cap = new THREE.Mesh(new THREE.ConeGeometry(.15, .1, 4), new THREE.MeshBasicMaterial({ color: '#20160c' })); cap.position.y = .17; cap.rotation.y = Math.PI / 4; g.add(m, cap);
  const l = new THREE.PointLight('#ffb35a', 22, 20, 1.5); g.add(l); L.dyn.add(g); g.userData.light = l; return g;
}
/**
 * Eyes in the dark. list: [{a:actor, range, cos, look?:()=>bool, up?:bool}] ; a man sees you if you are inside his cone and range (crouching cuts the range to 40 %),
 * on his level (or he is looking up and you stand within 3.2 m of the roof edge given by edge(x,z)->bool). 0.9 s of grace, then onSeen(who).
 */
export function watch(L, sc, list, { onSeen, edge = () => true, grace = .9 } = {}) {
  let seen = 0, done = false; const st = { alert: null };
  sc.tick(dt => {
    if (done || G.mode !== 'play' || !G.player) return; const p = G.player, pp = p.pos; let who = null;
    for (const w of list) { const a = w.a; if (!a || a.dead || a.removed || (w.look && !w.look())) continue; const dx = pp.x - a.pos.x, dz = pp.z - a.pos.z, d = Math.hypot(dx, dz), dy = pp.y - a.pos.y, r = (w.range || 10) * (p.crouching ? .4 : 1) * (p.speed > 4.5 ? 1.25 : 1); if (d > r) continue;
      if (Math.abs(dy) > 2.5) { if (!(w.up && dy > 0 && !p.crouching && edge(pp.x, pp.z))) continue; } else if (d > 1.2 && (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d < (w.cos ?? .35)) continue; who = a; break; }
    if (who) { seen += dt; if (st.alert !== who) { st.alert = who; who.face?.(pp); G.audio.sfx('ui_back', { vol: .5 }); } if (seen > grace) { done = true; onSeen?.(who); } } else { seen = Math.max(0, seen - dt * .7); if (seen === 0) st.alert = null; }
  }); return st;
}
/** walk an actor along points for ever (or once), pausing at each; returns {at} */
export function patrol(L, a, pts, { speed = 1.1, pause = 2.5, loop = true } = {}) {
  const st = { i: 0, stop: false }; (async () => { try { for (; !st.stop;) { const q = pts[st.i]; await L.guard(a.moveTo(q[0], q[1], { speed, stop: .3 })); if (st.stop) break; q[2]?.(a); await L.wait(q[3] ?? pause); st.i++; if (st.i >= pts.length) { if (!loop) break; st.i = 0; } } st.done = true; } catch { } })(); return st;
}
/** vista: the camera eases wide while he keeps walking; returns a function that gives the camera back */
export function vista(o) { G.player.setCameraMode('vista', { pace: 2.6, ease: 2.4, ...o }); return () => G.player?.setCameraMode('follow'); }
/** hold still: resolves once the player has not moved for `s` seconds */
export function stillFor(L, s) { let t = 0; if (G.test?.auto) s = Math.min(s, .4); return L._wait(dt => { t = G.player.speed > .25 ? 0 : t + dt; return t >= s; }); }

// ---------------------------------------------------------------- headless driver: steers the real player through G.input (tools/shot.mjs --eval "return await G.bot.go(t, x, z)")
export function installBot() {
  if (!G.test) return; const I = G.input, yawCam = () => { const c = G.camera.position, p = P(); return Math.atan2(p.x - c.x, p.z - c.z); };
  const B = G.bot = {
    /** run to x,z. o: {r, max seconds, sprint, crouch, jump:true to hop when stuck, y: also needs |y - p.y| < 1.5} */
    async go(t, x, z, o = {}) {
      const r = o.r ?? 1.2, max = o.max ?? 40; let el = 0, stuck = 0, last = P().clone(); if (o.crouch && !G.player.crouching) G.player.crouch(true); if (o.sprint) I.setVirtual('sprint', true);
      while (el < max && G.player && !G.player.dead) { const p = P(), d = Math.hypot(x - p.x, z - p.z); if (d < r && (o.y == null || Math.abs(p.y - o.y) < 1.5)) break; const rel = Math.atan2(x - p.x, z - p.z) - yawCam(), m = o.slow ? .5 : 1; I.setAxis(-Math.sin(rel) * m, Math.cos(rel) * m); await t.run(.1); el += .1;
        if (p.distanceTo(last) < .12) { if (++stuck > 6 && o.jump !== false) { I.setVirtual('jump', true); await t.run(.07); I.setVirtual('jump', false); stuck = 0; } } else stuck = 0; last.copy(p); }
      I.setAxis(0, 0); I.setVirtual('sprint', false); if (o.crouch && G.player?.crouching) G.player.crouch(false); await t.run(.1); const p = G.player ? P() : { x: 0, y: 0, z: 0 }; return { ok: el < max, t: +el.toFixed(1), at: [p.x, p.y, p.z].map(n => +n.toFixed(1)) };
    },
    async path(t, pts, o) { let r; for (const q of pts) { r = await B.go(t, q[0], q[1], { ...o, ...(q[2] || {}) }); if (!r.ok) return { ...r, failedAt: q }; } return r; },
    async use(t) { I.setVirtual('interact', true); await t.run(.07); I.setVirtual('interact', false); await t.run(.3); return G.L.near?.label || null; },
    /** fight whatever is hostile until none is left or time runs out */
    async fight(t, key, max = 90) { let el = 0; while (el < max && G.combat.alive(key) > 0 && G.player && !G.player.dead) { const foe = G.actors.filter(a => !a.dead && a.faction === 'inca' && a.brain).sort((a, b) => dist(a.pos, P()) - dist(b.pos, P()))[0]; if (!foe) break; const d = dist(foe.pos, P()); if (d > 2) { const rel = Math.atan2(foe.pos.x - P().x, foe.pos.z - P().z) - yawCam(); I.setAxis(-Math.sin(rel), Math.cos(rel)); await t.run(.15); el += .15; } else { I.setAxis(0, 0); I.setVirtual('light', true); await t.run(.07); I.setVirtual('light', false); await t.run(.3); el += .37; } } I.setAxis(0, 0); return { left: G.combat.alive(key), t: +el.toFixed(1), hp: G.player?.hp }; },
    where() { const p = P(); return { at: [p.x, p.y, p.z].map(n => +n.toFixed(1)), stage: G.RUN.def.stages[G.RUN.stage]?.id, mode: G.mode, obj: G.L.goal ? 1 : 0, hp: G.player.hp, done: !!G.test.done }; },
  };
}
