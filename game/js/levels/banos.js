// IV. THE EMBASSY TO THE SUN. Pultumarca, 15 November 1532. You are Hernando de Soto. Verb: the horse, and a room. No fighting at all.
// Colour: bone, apricot steam, vermilion cloth; the ride goes east with the sun behind, the court lies due west with the sun in your eyes.
// Stages (each starts directly): orders | ranks | ford | court | cups | charge | return.   Set: world/hero_banos.js. Script: data/script/banos.js (staged, not rewritten).
// Handling of the horse lives in banos_ride.js. Nothing here tells the player how to feel: no meter, no vignette.
import * as THREE from 'three';
import { G, emit, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { mat } from '../render/materials.js';
import { createPlayer, createMount } from '../game/player.js';
import { INTERLUDES, reply } from '../data/script/index.js';
import { banosTerrain, buildBanos, BANOS_SKY, toWorld } from '../world/hero_banos.js';
import { play_causeway, play_ranks, play_veil, play_fires } from '../cinema/banos.js';
import { AIR } from '../world/hero_banos_air.js';
import { S, createHandling, pillion, unpillion, beat, bark, muzzle } from './banos_ride.js';
const V3 = THREE.Vector3, PI = Math.PI, WEST = -PI / 2, EAST = PI / 2;
const W = (x, z, y = 0) => { const w = toWorld(x, z, y); return [w.x, w.y, w.z]; }, local = p => ({ x: -90 - p.z, z: p.x - 20 }); // court-local <-> world
const opt = async (f, fb = null) => { try { return await f(); } catch (e) { console.warn('banos optional', e?.message || e); return fb; } };
let X = null; // everything that dies with a stage restart

// ------------------------------------------------------------------ shared set-up
function prep(L, fresh, { at, yaw, night = false, army = true, riders = 0, mart = 'pillion', amb = 'puna_wind' } = {}) {
  const B = L.B;
  if (fresh) {
    X = { riders: [], vents: [], t: 0 }; G.sky.set({ reset: true, ...PRESETS.banos, ...(night ? BANOS_SKY.night : BANOS_SKY.day) }); B.setNight(night); if (night) G.sky.set(NIGHT); B.veil(0); B.populate({ night, army, guards: true, n: army ? [6000, 9500, 20000][G.quality | 0] ?? 9500 : undefined }); if (army) lane(L, night);
    G.combat?.setRules?.({ noAttack: true, invincible: true }); thin(L, at.x > 150 || !army, night);
    const p = createPlayer({ cast: 'soto', x: at.x, z: at.z, yaw, mounted: true }); p.canClimb = false; p.coldness = night ? 0 : .55; p.canAim = false; p.canLock = false; if (!night) p.dismount = () => {}; // an ambassador does not get down if (p.horse) p.horse.balk = (x, z) => X?.balk?.(x, z) || false;
    L.tick(dt => { B.update(dt); if (night) AIR.fire.value.multiplyScalar(.16); if (X) X.t += dt; lods(); if (!night && B.parts?.blade) B.parts.blade.visible = Math.abs(local(G.camera.position).x) < 3.4; }); X.H = createHandling(L); X.H.puffs.tint(night ? '#4a3626' : '#ffffff'); discoveries(L); G.audio?.ambience?.(amb);
    for (let i = 0; i < riders; i++) { const r = i >> 1, s = i % 2 ? 1 : -1, x = at.x - Math.sin(yaw) * (9 + r * 3.4) + Math.cos(yaw) * s * 1.3, z = at.z - Math.cos(yaw) * (9 + r * 3.4) - Math.sin(yaw) * s * 1.3; const a = L.ensure('jin' + i, { cast: 'jinete', faction: 'spain', x, z, yaw }); a.nonCombat = true; createMount({ id: 'jh' + i, x, z, yaw, coat: ['bay', 'chestnut', 'grey', 'dun', 'black', 'bay'][i % 6], rider: a, rideable: false }); a.follow(p, { dist: 9 + r * 3.4, side: s * 1.3, speed: 9 }); X.riders.push(a); }
    G.banos = { X, B, L }; // for tests
  }
  const p = G.player, m = L.ensure('martinillo', { cast: 'martinillo', faction: 'spain', x: at.x + 1, z: at.z + 1, yaw, weapon: null, offhand: null }); m.nonCombat = true;
  if (mart === 'pillion') { if (p.horse && m.pillion !== p.horse) pillion(m, p.horse); } else if (mart) { if (m.anchor) unpillion(m, mart.x, mart.z, mart.yaw ?? yaw); else if (fresh) m.place(mart.x, mart.z, mart.yaw ?? yaw); m.human?.expression?.('fear'); }
  return p;
}
// dark, but a dark you can ride in: starlight on wet ground, and the boy behind you with a torch
const NIGHT = { ambI: 1.5, ambSky: '#33408c', ambGround: '#2a2030', exposure: 1.3, sunI: .55 };
function torchOn(L, m) {
  opt(() => m.human.equip?.('R', 'torch')); const l = new THREE.PointLight('#ff9a48', 26, 17, 1.7); L.addDyn(l); let t = 0;
  L.tick(dt => { t += dt; const a = m.pillion || m, y = a.yaw; l.position.set(a.pos.x + Math.cos(y) * -.75 - Math.sin(y) * .9, a.pos.y + 3.0, a.pos.z + Math.sin(y) * .75 - Math.cos(y) * .9); l.intensity = 26 * (.86 + .1 * Math.sin(t * 11) + .08 * Math.sin(t * 17.3 + 1)); }); return l;
}
/** what need not be drawn twice, or so finely: paving and far ranks throw no shadow worth a second pass, and the terraces seen from a quarter mile are a coarser cloth */
function thin(L, close, night) {
  const T = L.B.parts?.terraces, q = G.quality | 0; if (T) {
    const g = T.geometry, U = T.userData; if (!U.fine) { const P = g.attributes.position, nx = (() => { let i = 1; while (i < P.count && P.getX(i) > P.getX(i - 1)) i++; return i; })(), nz = P.count / nx | 0, st = 4, ix = []; U.fine = g.index; const ok = new Set(g.index.array); for (let j = 0; j + st < nz; j += st) for (let i = 0; i + st < nx; i += st) { const a = j * nx + i, b = a + st, c = a + st * nx, d = c + st; if (ok.has(a) && ok.has(d)) ix.push(a, c, b, b, c, d); } U.coarse = new THREE.BufferAttribute(new Uint32Array(ix), 1); }
    g.setIndex(close ? U.fine : U.coarse); T.castShadow = close && !night && q > 0; }
  let t = 0, n = 0; L.tick(dt => { if ((t -= dt) > 0) return; t = 1.5; n++; for (const k of L.group.children) if (n < 12 || k.name === 'road' || k.children.some(c => c.name === 'road')) k.traverse(o => { if (o.isMesh && o.castShadow && (o.name === 'caster' || o.userData.roadPiece || within(o, 'road'))) o.castShadow = false; }); G.crowd?.root?.traverse(o => { if (o.isMesh && o.castShadow && (/tent/.test(o.name) || (q < 2 && /:mid$/.test(o.name)))) o.castShadow = false; }); });
}
const within = (o, name) => { for (let i = 0; o && i < 4; i++, o = o.parent) if (o.name === name) return true; return false; };
// full faces for the film shots, the lighter figure while you ride: nobody is nearer than five metres to the lens then
function lods() {
  const play = G.mode === 'play', c = G.camera.position, f = (a, lo) => { const h = a?.human; if (h && 'forceLod' in h || h?.meshes || h) { const d = Math.hypot(a.pos.x - c.x, a.pos.z - c.z); h.forceLod = play ? (d > 30 ? 3 : d > 13 ? 2 : lo) : undefined; } };
  f(G.player, 1); for (const a of X?.riders || []) f(a, 1); f(L0('hernando'), 1); f(L0('martinillo'), 1);
}
const L0 = id => G.L?.actor(id);
// the lane itself: four more files each side of the royal road, shoulder to shoulder for its whole length, so that from the saddle there is no end to them
function lane(L, night) {
  const B = L.B, pts = B.path.filter(q => q.s > 300 && q.x > -34 && q.z > 34 && q.x < 200), cr = G.crowd; if (!cr?.add || pts.length < 4) return;
  for (const s of [-1, 1]) opt(() => cr.add({ kind: 'inca_army', count: [500, 1000, 1400][G.quality | 0] ?? 1000, area: { path: pts.map(q => [q.x + Math.cos(q.yaw) * s * 10.4, q.z - Math.sin(q.yaw) * s * 10.4]), w: 5.6, dx: 1.3, dz: 1.45 }, livery: s > 0 ? ['bone', 'crimson'] : ['chequer_red', 'bone'], weapon: night ? 'none' : 'pike', shields: 0, yaw: (x, z) => { let b = pts[0], bd = 1e9; for (const q of pts) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = q; } } return Math.atan2(b.x - x, b.z - z); }, drill: 1, variation: .1, anim: night ? 'sit' : 'guard' }));
}
// small things worth riding over to: a page for the codex and one plain sentence. Remembered for the level, so a retry does not repeat them.
const FINDS = [
  { id: 'litter', x: 196, z: 96, r: 13, text: "A litter, set down beside the lane. Eighty men's work to carry it, and nobody near it." },
  { id: 'weaving', x: 109, z: -82, r: 9, text: "A loom pegged out on the ground. The cloth on it is finer than anything in Seville." },
  { id: 'chicha', x: 112, z: -97, r: 9, text: "Jars as tall as a boy, sweating. Beer, by the smell." },
];
function discoveries(L) { const seen = L.state.finds ||= {}; L.tick(() => { const p = G.player; if (!p || G.mode !== 'play') return; for (const f of FINDS) if (!seen[f.id] && Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < f.r) { seen[f.id] = 1; L.unlock(f.id); G.audio?.stinger?.('discovery'); L.toast(f.text); } }); }
/** the men behind, back in their file after a film or a cut */
function regroup(yaw) { const p = G.player; (X.riders || []).forEach((a, i) => { const r = i >> 1, s = i % 2 ? 1 : -1, k = 9 + r * 3.4, x = p.pos.x - Math.sin(yaw) * k + Math.cos(yaw) * s * 1.3, z = p.pos.z - Math.cos(yaw) * k - Math.sin(yaw) * s * 1.3; (a.horse || a).place(x, z, yaw); }); p.resetCamera?.(yaw, .14); }
const cam = (L, o) => L.guard(L.cam.shot(o));
const music = id => G.audio?.music?.(id, { fade: 3 });
const lz = () => local(G.player.pos).z, lx = () => local(G.player.pos).x;

// ------------------------------------------------------------------ the people of the court (real humans; the four hundred are crowd)
function courtCast(L, { veil = 0, hernando = false } = {}) {
  const an = L.B.anchors, C = X.court = {}; L.B.veil(veil);
  const mk = (id, cast, a, { stance, clip, mood } = {}) => { if (!a) return null; const k = L.ensure(id, { cast, faction: 'neutral', x: a.x, z: a.z, yaw: a.yaw, weapon: null, offhand: null }); k.ghost = true; k.noGravity = true; k.nonCombat = true; k.noTrample = true; k.place(a.x, a.z, a.yaw, a.y); k.pos.y = a.y; if (stance) k.anim?.setStance?.(stance); if (clip) opt(() => k.play(clip, { loop: true, fade: 0 })); if (mood) k.human?.expression?.(mood); return k; };
  C.ata = mk('ata', 'atahualpa', an.throne, { stance: 'sit', clip: 'sit_throne', mood: 'neutral' });
  C.veilW = (an.veilWoman || []).map((a, i) => mk('vw' + i, 'mamacona', a, { mood: 'closed' }));
  C.women = (an.women || []).slice(0, 4).map((a, i) => mk('w' + i, 'aclla', a, { stance: 'kneel', mood: 'closed' }));
  C.noble = mk('noble', 'inca_noble', an.noble, { mood: 'closed' });
  C.cupW = (an.cupWomen || []).map((a, i) => mk('cw' + i, 'aclla', a, { mood: 'closed' }));
  C.caps = (an.captains || []).slice(0, 6).map((a, i) => mk('cap' + i, i % 3 === 2 ? 'inca_captain' : 'inca_noble', a, { mood: 'closed' }));
  if (an.window) C.watch = [0, 1].map(i => mk('win' + i, i ? 'commoner_f' : 'priest_sun', { ...an.window, x: an.window.x, z: an.window.z + (i ? .8 : -.8) }));
  if (hernando) hernandoIn(L, true);
  if (G.player?.horse) X.balk = (x, z) => L.B.inPool(x, z); // only he and his wives may touch that water
  return C;
}
function hernandoIn(L, instant) {
  const an = L.B.anchors, [gx, , gz] = W(0, 66), h = L.ensure('hernando', { cast: 'hernando', faction: 'spain', x: gx, z: gz, yaw: WEST }); h.nonCombat = true;
  if (!h.horse) createMount({ id: 'hh', x: gx, z: gz, yaw: WEST, coat: 'grey', rider: h, rideable: false });
  if (instant) { h.horse.place(an.parley2.x, an.parley2.z, WEST); return h; }
  const [mx, , mz] = W(0, 9); return h.moveTo(mx, mz, { speed: 4.6, stop: 1.2 }).then(() => h.moveTo(an.parley2.x, an.parley2.z, { speed: 2, stop: 1, face: WEST }));
}

// ------------------------------------------------------------------ I. ORDERS and the causeway
const orders = {
  id: 'orders',
  enter(L, { fresh }) {
    const an = L.B.anchors, p = prep(L, fresh, { at: an.start, yaw: EAST, riders: 6 });
    const piz = L.ensure('piz', { cast: 'pizarro', faction: 'spain', x: p.pos.x + .5, z: p.pos.z - 1.5, yaw: 0, weapon: null, offhand: null }); piz.nonCombat = true; piz.face?.(p.pos);
    if (fresh) opt(() => G.sky.set({ weather: 'hail' }));
  },
  async run(L) {
    const an = L.B.anchors, p = G.player, H = X.H, piz = L.actor('piz');
    if (!L.state.intro) { L.state.intro = 1; L.cutscene(true); await L.guard(G.ui.interlude(INTERLUDES.banos)); G.ui.chapter(L.def.meta); await L.wait(1.2); }
    L.cutscene(true); music(null); await cam(L, { from: [p.pos.x + 6.5, p.pos.y + 1.5, p.pos.z - 7.5], to: [p.pos.x + 5.2, p.pos.y + 1.6, p.pos.z - 6.4], look: () => [p.pos.x - .4, p.pos.y + 1.45, p.pos.z - .5], fov: 38, dur: 2.5 });
    await beat(L, 'orders'); await L.fade(true, .6); L.cutscene(false);
    await play_causeway(L, { land: { x: -262, z: 172, yaw: EAST }, onEnd() { G.sky.set(BANOS_SKY.day); regroup(EAST); L.remove('piz'); } }); if (G.ui.faded) G.ui.fade(false, .6);
    H.zone({ cap: 7.4, T: 0 }); L.objective('Ride out along the causeway', { x: -36, y: 2, z: 172 }); music('cajamarca_eve');
    G.ui.hint('{block} takes up the reins. {sprint} lets him go.', 7);
    await L.until(() => p.pos.x > -236); await beat(L, 'causeway', { walk: true });
    // marsh birds get up as the column passes
    opt(async () => { const { flock } = await import('../chars/animals.js'); const f = flock('ibis', 16, { x: -150, z: 196, r: 26, h: 7 }); if (f?.root) L.addDyn(f.root); X.birds = f; });
    await L.until(() => p.pos.x > -118);
    // first sight of it: the plain ahead is not a plain
    p.setCameraMode?.('vista', { yaw: EAST - .25, pitch: -.03, dist: 9, fov: 74, pace: 3.2, side: -1.5 }); music(null); G.audio?.stinger?.('vista'); await L.wait(5.5);
    p.setCameraMode?.('follow'); G.ui.bark(X.riders[1], S.barks.ride[2], 3.4); // "Count the tents..."
    await L.reach(-36, 172, 10);
  },
};

// ------------------------------------------------------------------ II. THE RANKS (daunting): thousands, and the only sound is your own bells
const ranks = {
  id: 'ranks',
  enter(L, { fresh }) { const an = L.B.anchors; prep(L, fresh, { at: { x: -34, z: 172 }, yaw: EAST, riders: 6 }); if (fresh) X.H.T = .1; },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, mid = an.ranksMid;
    music(null); G.audio?.ambience?.('puna_wind');
    await play_ranks(L, { land: { x: -34, z: 172, yaw: EAST }, onEnd() { regroup(EAST); } }); L.unlock('ranks'); H.T = .1;
    // one captain stands a pace into the lane to look at the animal. Nothing else in eighty thousand moves.
    const cp = B.pathAt(B.path.find(q => q.x > 118 && q.z < 166)?.s ?? 500), capt = L.ensure('lanecapt', { cast: 'inca_captain', faction: 'neutral', x: cp.x + Math.cos(cp.yaw) * 3.1, z: cp.z - Math.sin(cp.yaw) * 3.1, yaw: cp.yaw + PI / 2 }); capt.nonCombat = true; capt.ghost = true; opt(() => capt.anim.lookAt?.(p));
    H.zone({ walk: true, walkCap: 2.3, jog: 4.2, settle: .03, stress: (q, m) => .034 + .26 * smooth(15, 4, Math.hypot(q.x - capt.pos.x, q.z - capt.pos.z)) });
    L.objective('Hold him at a walk', an.fordNear); G.ui.hint('Watch his breath. {block} to take up the reins.', 7);
    await L.until(() => Math.hypot(p.pos.x - mid.x, p.pos.z - mid.z) < 14 || p.pos.z < mid.z - 10);
    await beat(L, 'ranks', { walk: true, who: w => w === 'jinete' ? X.riders[0] : null }); await L.wait(1.6); await beat(L, 'ranks_answer', { walk: true });
    // somewhere behind the tents a shell trumpet, once. Not for you.
    await L.until(() => p.pos.z < 118); G.audio?.sfx?.('pututu', { vol: .8 }); H.T = Math.min(.95, H.T + .3);
    p.setCameraMode?.('vista', { yaw: PI, pitch: -.06, dist: 8, fov: 72, pace: null, side: 1.2 }); await L.wait(7); p.setCameraMode?.('follow');
    await L.reach(an.fordNear.x, an.fordNear.z + 18, 9);
    L.state.jog = H.jogTime; L.state.shies = H.shies;
  },
};

// ------------------------------------------------------------------ III. THE FORD and the terraces in the steam
const ford = {
  id: 'ford',
  enter(L, { fresh }) { const an = L.B.anchors; prep(L, fresh, { at: { x: 183, z: 36 }, yaw: PI, riders: 6, amb: 'river' }); },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, m = () => p.horse;
    G.audio?.ambience?.('river'); H.zone({ cap: 3.4, T: H.T }); L.objective('Ride down to the stream', an.fordNear);
    await L.reach(an.fordNear.x, an.fordNear.z + 4, 6);
    await beat(L, 'ford', { walk: true }); X.riders.forEach((r, i) => { const a = an.waitingRiders[i * 3 + 1] || an.waitingRiders[i]; r.follow(null); r.moveTo(a.x, a.z + 6, { speed: 3, stop: 1.2, face: PI }); });
    if (L.state.jog > 8) bark('ride', G.player); // "Take the bells off..." only if he did trot through them
    // the current shoves at him; the water is warm, and he does not like that either
    const TT = G.terrain, wet = q => Math.abs(q.z) < 9 && q.x > 150 && q.x < 215 && (TT?.surfaceAt?.(q.x, q.z) === 'water' || q.y < .15);
    H.zone({ cap: 3.4, settle: .05, stress: q => wet(q) ? .13 : 0 }); L.objective('Ford it. Keep his head upstream', an.fordFar, 'The bridge is for men on foot');
    L.tick(dt => { const h = m(); if (h && wet(h.pos)) { h.pos.x -= .62 * dt; if (Math.abs(h.v) > 1 && Math.random() < dt * 5) B.ripple(h.pos.x, h.pos.z, 1); } });
    await L.until(() => p.pos.z < -13); G.audio?.sfx?.('horse_snort', { pos: p.pos }); bark('horse', p);
    // up through the mineral terraces. Three vents breathe in turn: a hiss, then the blast. Take him up before it, or he goes sideways.
    const c = B.path.filter(q => q.x < 178 && q.x > 112 && q.z < -30 && q.z > -95), pick = f => c[Math.floor(c.length * f)] || an.steamDeep; X.vents = [.18, .5, .8].map((f, i) => { const q = pick(f), s = i % 2 ? 1 : -1; return { x: q.x + Math.cos(q.yaw) * 5.5 * s, y: q.y, z: q.z - Math.sin(q.yaw) * 5.5 * s, ph: i * 2.9, on: 0 }; });
    const PERIOD = 8.5, vp = new V3(), up = new V3(0, 1, 0);
    L.tick(dt => { for (const v of X.vents) { const t = (X.t + v.ph) % PERIOD, was = v.on; v.on = t > 5.6 ? 1 : t > 4.4 ? .3 : 0; const d = Math.hypot(p.pos.x - v.x, p.pos.z - v.z); if (d > 70) continue;
      if (v.on === .3 && was === 0) G.audio?.sfx?.('fire', { pos: v, vol: .5, rate: 1.8 }); if (v.on === 1 && was < 1) { G.audio?.sfx?.('splash', { pos: v, vol: .9, rate: .6 }); B.surge(.8); }
      if (v.on && Math.random() < dt * (v.on === 1 ? 26 : 5)) H.puffs.emit(vp.set(v.x + (Math.random() - .5), v.y + .3, v.z + (Math.random() - .5)), up, { size: v.on === 1 ? 1.6 : .7, life: 2.4, rise: v.on === 1 ? 5.5 : 1.4, a: .5, speed: 1.2 }); } });
    H.zone({ walk: true, walkCap: 2.4, jog: 4.6, sparks: true, settle: .06, stress: q => { let s = .012; for (const v of X.vents) if (v.on) s += v.on * .55 * smooth(17, 5, Math.hypot(q.x - v.x, q.z - v.z)); return s; } });
    H.onShy = () => bark('horse', p); L.objective('Follow the paved way up through the steam', an.gate || an.gateIn, 'A hiss, then the blast. Take him up before it');
    await L.until(() => B.fog(p.pos.x, p.pos.z) > .6 || p.pos.x < 150);
    p.setCameraMode?.('vista', { pitch: -.1, dist: 7, fov: 70, pace: null }); await L.wait(6); p.setCameraMode?.('follow');
    const g = an.gate || an.gateIn; await L.reach(g.x + 4, g.z, 5.5); H.onShy = null;
  },
};

// ------------------------------------------------------------------ IV. THE COURT (awe). Veil, silence, the brother, the eyes.
const court = {
  id: 'court',
  enter(L, { fresh }) {
    const an = L.B.anchors, g = an.gateIn, p = prep(L, fresh, { at: { x: g.x + 2, z: g.z }, yaw: WEST, army: false, amb: 'court', mart: { x: g.x + 1, z: g.z + 1.6, yaw: WEST } });
    if (!fresh) { const [x, , z] = W(0, 72); if (lz() > 73) p.place(x, z, WEST); } courtCast(L, { veil: 0 });
  },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, C = X.court, mart = L.actor('martinillo'), ata = C.ata;
    G.audio?.ambience?.('court'); music(null); H.onShy = null; H.zone({ walk: true, walkCap: 2.0, jog: 3.4, settle: .08, stress: () => .016 });
    mart.follow(p, { dist: .5, side: 1.02, speed: 2.8 });
    // AWE: nobody speaks; the lens sinks and goes wide; the player rides the stone line between the two waters into the sun
    L.objective('', null); p.setCameraMode?.('vista', { yaw: WEST, pitch: -.05, dist: 10.5, fov: 78, pace: 1.1, height: 1.1 }); G.audio?.stinger?.('vista'); await L.wait(6);
    L.objective('Ride in. Slowly', an.parley);
    await L.until(() => lz() < 34); p.setCameraMode?.('vista', { yaw: WEST, pitch: -.12, dist: 6.5, fov: 70, pace: 1.1 });
    await L.until(() => lz() < 9); p.setCameraMode?.('follow');
    await L.until(() => Math.hypot(p.pos.x - an.parley.x, p.pos.z - an.parley.z) < 2.9 || lz() < 6.5);
    // ---- the veil
    L.cutscene(true); L.objective('', null); mart.follow(null); mart.place(an.interpreter.x, an.interpreter.z, WEST + .25); p.place(an.parley.x, an.parley.z, WEST);
    await cam(L, { from: W(5.5, 12, 1.5), to: W(4.2, 10.5, 1.6), look: W(0, -12, 3.1), fov: 40, dur: 4 });
    await beat(L, 'veil_speech', { only: [0, 1] });
    cam(L, { from: W(1.4, -6.4, 2.9), to: W(.9, -7.6, 3.0), look: W(0, -13.5, 3.25), fov: 30, dur: 9 }); await L.wait(1.2); // the gauze, and a shape
    await beat(L, 'veil_speech', { only: [2, 3, 4] });
    cam(L, { from: W(-3.2, 7.4, 2.0), to: W(-3.0, 7.0, 2.0), look: () => [p.pos.x, p.pos.y + 2.1, p.pos.z + .9], fov: 34, dur: 6 }); await beat(L, 'veil_untranslated');
    L.cutscene(false);
    // ---- nothing. Steam. A bird. Keep him standing.
    H.zone({ still: true, cap: 0, settle: 0, stress: () => .17, T: .2 }); L.objective('Keep him still', null); await L.wait(7); L.toast(S.barks.court[1]); await L.wait(6.5);
    if (H.creep > 1.2) bark('horse', p);
    L.cutscene(true); L.objective('', null); cam(L, { from: W(4.6, -6.5, 2.65), to: W(4.6, -6.9, 2.65), look: () => [C.noble.pos.x, C.noble.pos.y + 1.5, C.noble.pos.z], fov: 26, dur: 6 }); await beat(L, 'veil_silence'); L.cutscene(false);
    // ---- hooves: the brother
    H.zone({ still: true, cap: 0, settle: 0, stress: () => .1 }); G.audio?.sfx?.('horse_gallop', { vol: .8 }); const arr = hernandoIn(L, false); H.T = Math.min(.9, H.T + .3);
    { let inn = false; arr.then(() => { inn = true; }, () => { }); let t = 0; await L.until(dt => { t += G.dt || .03; return inn || t > 24; }); } const hern = L.actor('hernando'); if (Math.hypot(hern.pos.x - an.parley2.x, hern.pos.z - an.parley2.z) > 3) hern.horse.place(an.parley2.x, an.parley2.z, WEST);
    L.cutscene(true); p.place(an.parley.x, an.parley.z, WEST); cam(L, { from: W(-4.9, .4, 2.35), to: W(-4.5, .9, 2.35), look: () => [hern.pos.x, hern.pos.y + .95, hern.pos.z], fov: 30, dur: 6 }); await beat(L, 'hernando_arrives');
    // ---- the veil comes down (cinema/banos.js): a hand, the fringe, the ground; then he looks up
    L.cutscene(false); await play_veil(L, { land: { x: an.parley.x, z: an.parley.z, yaw: WEST }, onEnd() { B.veil(1); hern.horse?.place(an.parley2.x, an.parley2.z, WEST); } }); L.cutscene(true); L.unlock('regalia');
    const head = new V3(), hp = () => { ata.human?.headPos?.(head) || head.set(ata.pos.x, ata.pos.y + 1.25, ata.pos.z); return [head.x, head.y, head.z]; }; hp();
    cam(L, { from: [head.x + 2.3, head.y - .05, head.z + .1], to: [head.x + 1.9, head.y - .02, head.z + .1], look: hp, fov: 24, dur: 9 });
    await beat(L, 'he_speaks', { each: i => { if (i === 1) cam(L, { from: W(-4.9, .4, 2.35), to: W(-4.5, .9, 2.35), look: () => [hern.pos.x, hern.pos.y + .95, hern.pos.z], fov: 30, dur: 5 }); if (i === 3) cam(L, { from: [head.x + 1.7, head.y, head.z + .2], to: [head.x + 1.5, head.y, head.z + .15], look: hp, fov: 22, dur: 5 }); } });
    // ---- the account
    cam(L, { from: W(6, 14, 2.2), to: W(5, 12.5, 2.2), look: W(0, -13, 3), fov: 38, dur: 10 }); await beat(L, 'he_counts', { each: i => { if (i === 3) cam(L, { from: W(-3, 7.4, 2), to: W(-2.8, 7, 2), look: () => [p.pos.x, p.pos.y + 2.1, p.pos.z], fov: 32, dur: 5 }); } });
    const pick = await L.choice(S.choices.banos_mats); await beat(L, 'banos_mats__' + pick); L.cutscene(false);
  },
};

// ------------------------------------------------------------------ V. LOOK AT EVERYTHING, and the cups
const LOOKS = [
  { at: C => C.women[0], up: .9, text: "When he spits, a woman puts out her hand." },
  { at: C => C.women[1], up: .9, text: "A hair falls on his tunic. Another woman takes it." },
  { at: (C, an) => an.spoutHot, up: 0, text: S.barks.court[0] },
  { at: C => C.noble, up: 1.4, text: "The one who answered has cords in his fingers. They have not stopped since you spoke." },
  { at: C => C.watch?.[0], up: 1.4, text: "Faces at a window. Someone in there is deciding what you are." },
  { at: (C, an) => ({ x: an.parley.x - 2, y: an.parley.y, z: an.parley.z - 34 }), up: 1.3, text: "Four hundred men. Not one of them is looking at you." },
];
const cups = {
  id: 'cups',
  enter(L, { fresh }) { const an = L.B.anchors, p = prep(L, fresh, { at: an.parley, yaw: WEST, army: false, amb: 'court', mart: { x: an.interpreter.x, z: an.interpreter.z, yaw: WEST + .25 } }); if (fresh) courtCast(L, { veil: 1, hernando: true }); else X.H.zone({}); },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, C = X.court, ata = C.ata, hern = L.actor('hernando');
    // Pizarro said: look at everything. The player turns the view; what the eye rests on is noted. Four are enough; none is required.
    H.zone({ still: true, cap: 0, settle: .02, stress: () => .05, T: .1 }); L.objective('Look at everything', null);
    const pts = LOOKS.map(l => { const a = l.at(C, an); return a ? { l, a, t: 0, done: false } : null; }).filter(Boolean), dir = new V3(), to = new V3(); let n = 0, tLook = 0;
    const stop = L.tick(dt => { if (G.mode !== 'play') return; tLook += dt; G.camera.getWorldDirection(dir); for (const q of pts) { if (q.done) continue; const a = q.a.pos || q.a; to.set(a.x - G.camera.position.x, (a.y ?? 7) + q.l.up - G.camera.position.y, a.z - G.camera.position.z).normalize(); if (to.dot(dir) > .988) { if ((q.t += dt) > .8) { q.done = true; n++; G.audio?.sfx?.('quill', { vol: .5 }); L.toast(q.l.text); } } else q.t = Math.max(0, q.t - dt * 2); } });
    await L.until(() => n >= 4 || tLook > 32 || (n >= 1 && G.test?.auto && tLook > 3)); stop(); L.state.looked = n; await L.wait(1.5);
    // ---- the cups. He only looks at the first ones.
    L.cutscene(true); L.objective('', null); p.place(an.parley.x, an.parley.z, WEST);
    L.tick(() => { for (const w of C.cupW) if (w && !w.removed) { w.pos.y += (G.world.groundY(w.pos.x, w.pos.z, w.pos.y + .7) - w.pos.y) * .25; } }); // up and down the steps
    const cw = C.cupW.filter(Boolean), home = cw.map(w => ({ x: w.pos.x, z: w.pos.z, y: w.pos.y })), near = i => W(i ? -1.6 : 1.6, -4.2), walk = (w, x, z, speed = 1.5) => { w.ghost = true; return L.guard(Promise.race([w.moveTo(x, z, { speed, stop: .3 }), new Promise(r => setTimeout(r, 9000))])); };
    cw.forEach(w => opt(() => w.human.equip?.('R', 'kero')));
    cam(L, { from: W(-9, -2, 2.6), to: W(-8, -1, 2.4), look: W(-3, -8, 2.2), fov: 36, dur: 7 }); await Promise.all(cw.map((w, i) => walk(w, ...[near(i)[0], near(i)[2]].map(v => v), 1.6).catch(() => { })));
    const head = new V3(); ata.human?.headPos?.(head) || head.set(ata.pos.x, ata.pos.y + 1.25, ata.pos.z);
    await cam(L, { from: [head.x + 1.6, head.y, head.z - .3], to: [head.x + 1.5, head.y, head.z - .25], look: [head.x, head.y, head.z], fov: 22, dur: 2.6 }); // he only looks at them
    cam(L, { from: W(-9, -2, 2.6), to: W(-9.5, -2.5, 2.6), look: W(-5, -9, 2.2), fov: 36, dur: 6 }); await Promise.all(cw.map((w, i) => walk(w, home[i].x, home[i].z, 3.2).catch(() => { }))); cw.forEach(w => opt(() => w.human.equip?.('R', 'goblet'))); await L.wait(.8);
    await Promise.all(cw.map((w, i) => walk(w, ...[W(i ? -2.2 : 1.2, 1.5)[0], W(i ? -2.2 : 1.2, 1.5)[2]], 1.5).catch(() => { }))); L.unlock('cups');
    cam(L, { from: W(5, 12, 2.2), to: W(4.4, 11, 2.2), look: W(0, -13, 3), fov: 38, dur: 12 }); await beat(L, 'cup');
    cam(L, { from: W(-2.4, 2.2, 2.4), to: W(-2.2, 2.6, 2.4), look: () => [p.pos.x, p.pos.y + 2.05, p.pos.z], fov: 30, dur: 8 });
    const pick = await L.choice(S.choices.banos_cup); if (pick === 'drink') opt(() => p.play('drink')); if (pick === 'pour') { opt(() => p.play('throw')); G.audio?.sfx?.('splash', { pos: p.pos, vol: .4, rate: 1.6 }); G.fx?.burst?.('splash', new V3(p.pos.x, p.pos.y + .2, p.pos.z - 1), { n: 6 }); }
    if (pick === 'after') { opt(() => ata.play('drink')); cam(L, { from: [head.x + 1.9, head.y, head.z + .4], to: [head.x + 1.7, head.y, head.z + .3], look: [head.x, head.y, head.z], fov: 24, dur: 6 }); }
    await beat(L, 'banos_cup__' + pick); if (pick !== 'drink') { await L.wait(.6); opt(() => p.play('drink')); } L.unlock('chicha');
    // the test nobody on a horse knows is a test
    cam(L, { from: W(4.6, -6.5, 2.65), to: W(4.6, -6.9, 2.65), look: () => [C.noble.pos.x, C.noble.pos.y + 1.5, C.noble.pos.z], fov: 26, dur: 6 }); await Promise.all(cw.map((w, i) => walk(w, home[i].x, home[i].z, 1.8).catch(() => { }))); await beat(L, 'cup_returned');
    cam(L, { from: W(-4.9, .4, 2.35), to: W(-4.5, .9, 2.35), look: () => [hern.pos.x, hern.pos.y + .95, hern.pos.z], fov: 30, dur: 8 }); await beat(L, 'cup_silver', { each: i => { if (i === 1) cam(L, { from: [head.x + 1.8, head.y, head.z + .3], to: [head.x + 1.6, head.y, head.z + .25], look: [head.x, head.y, head.z], fov: 22, dur: 6 }); } });
    // he has not stopped looking at the horse
    const mz = muzzle(p.horse); cam(L, { from: [head.x + .5, head.y + .15, head.z - .9], to: [head.x + .7, head.y + .15, head.z - 1.0], look: [mz.x, mz.y, mz.z], fov: 30, dur: 10 }); await beat(L, 'horse_question', { each: i => { if (i === 2) cam(L, { from: W(-2.4, 2.2, 2.4), to: W(-2.2, 2.6, 2.4), look: () => [p.pos.x, p.pos.y + 2.05, p.pos.z], fov: 30, dur: 5 }); if (i === 3) cam(L, { from: [head.x + 1.8, head.y, head.z + .3], to: [head.x + 1.5, head.y, head.z + .25], look: [head.x, head.y, head.z], fov: 22, dur: 6 }); } });
    L.cutscene(false);
  },
};

// ------------------------------------------------------------------ VI. THE CHARGE. Spur, straight at him, and stop where you dare.
const charge = {
  id: 'charge',
  enter(L, { fresh }) { const an = L.B.anchors, p = prep(L, fresh, { at: an.parley, yaw: WEST, army: false, amb: 'court', mart: { x: an.interpreter.x, z: an.interpreter.z - 2.5, yaw: WEST + .25 } }); if (fresh) courtCast(L, { veil: 1, hernando: true }); },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, C = X.court, ata = C.ata, m = p.horse, guards = B.people?.guards;
    await L.fade(true, .7); const cf = an.chargeFrom; p.place(cf.x + 14, cf.z, WEST); L.actor('hernando')?.horse?.place(...[W(-7, 6.5)[0], W(-7, 6.5)[2]], WEST + .5); L.actor('martinillo')?.place(...[W(5.5, 3)[0], W(5.5, 3)[2]], WEST); p.resetCamera?.(WEST, .08); await L.wait(.4); await L.fade(false, .9);
    music(null); H.zone({ cap: null, T: .25, settle: 0, stress: () => 0 }); L.objective('Ride at him. Stop where you dare', null); G.ui.hint('{sprint} lets him go. {dodge} sits him down.', 6);
    // wait for a real run, then for its end
    let vmax = 0, flinched = false, out = null; const fl = () => { if (flinched) return; flinched = true; G.audio?.sfx?.('stagger', { vol: .8 }); opt(() => guards?.scatterFrom?.(m.pos.x - 6, m.pos.z, { speed: 4.2, radius: 17, duration: 1.4 })); for (const k of C.caps) if (k) { opt(() => k.play('cower')); k.human?.expression?.('fear'); const dz = Math.sign(k.pos.z - (-90)) || 1; k.ghost = true; k.moveTo(k.pos.x - 1, k.pos.z + dz * 2.4, { speed: 4 }).catch(() => { }); } for (const w of [...C.cupW, ...C.veilW, ...C.women]) w?.human?.expression?.('fear'); C.noble?.human?.expression?.('fear'); setTimeout(() => opt(() => guards?.stop?.()), 2600); };
    await L.until(() => { const v = Math.abs(m.v), z = lz(); vmax = Math.max(vmax, v); if (z < 9 && v > 5) fl(); if (z <= -2.6 && v > 2) { out = 'fringe'; return true; } if (vmax > 6 && v < .25 && z < 26) { out = 'short'; return true; } return false; });
    L.cutscene(true); L.objective('', null); fl(); G.audio?.sfx?.('horse_neigh', { pos: m.pos, vol: .6 });
    if (out === 'fringe') { const x0 = m.pos.x, z0 = m.pos.z, h = an.horseHalt; let t = 0; m.clip?.('halt'); G.fx?.burst?.('dust', m.pos, { n: 14 }); L.tick(dt => { t += dt; const u = Math.min(1, t / .8), e = 1 - (1 - u) * (1 - u); m.pos.x = lerp(x0, h.x, e); m.pos.z = lerp(z0, h.z, e); m.v = 0; m.yaw = WEST; return u < 1; }); }
    G.progress.choices.banos_horse = out; emit('choice', { id: 'banos_horse', pick: out }); L.state.horse = out;
    // He has not moved. Hold. No music. The breath goes over him.
    const head = new V3(); ata.human?.headPos?.(head) || head.set(ata.pos.x, ata.pos.y + 1.25, ata.pos.z); const d = new V3(-1, .12, 0);
    cam(L, { from: W(6.5, out === 'fringe' ? -4 : 3, 2.3), to: W(5.4, out === 'fringe' ? -5.5 : 1.5, 2.3), look: W(0, -12.5, 3), fov: 34, dur: 2.2 }); await L.wait(2.2);
    const br = L.tick(dt => { if (Math.random() < dt * 3.2) { const q = muzzle(m); H.puffs.emit(q, d, { size: .38, life: 2.2, a: .6, speed: out === 'fringe' ? 2.6 : 1.4, rise: .2 }); } });
    await cam(L, { from: [head.x + 1.15, head.y + .02, head.z + .22], to: [head.x + .8, head.y + .02, head.z + .15], look: [head.x, head.y, head.z], fov: 20, dur: 8.5 }); L.unlock('baths');
    cam(L, { from: W(-2.6, -5, 2.5), to: W(-2.4, -4.6, 2.5), look: () => [p.pos.x, p.pos.y + 2.05, p.pos.z], fov: 30, dur: 5 }); await beat(L, 'after_charge'); br();
    // back him off the mat
    { const x0 = m.pos.x, tx = an.parley.x - 1; let t = 0; L.tick(dt => { t += dt; const u = Math.min(1, t / 2.4); m.pos.x = lerp(x0, Math.max(x0, tx), u); m.v = 0; m.yaw = WEST; return u < 1; }); }
    cam(L, { from: [head.x + 1.8, head.y, head.z + .3], to: [head.x + 1.6, head.y, head.z + .25], look: [head.x, head.y, head.z], fov: 22, dur: 7 }); await beat(L, 'banos_horse__' + out);
    // he looks, without turning his head, at the gap in the rank
    cam(L, { from: W(4, -1, 2.0), to: W(9, -1.5, 2.0), look: W(22, -3.5, 1.2), fov: 40, dur: 6 }); await L.wait(1.5); await beat(L, 'those_who_moved'); await L.wait(1);
    cam(L, { from: [head.x + 2.2, head.y + .05, head.z - .3], to: [head.x + 1.9, head.y + .05, head.z - .25], look: [head.x, head.y, head.z], fov: 24, dur: 6 }); await beat(L, 'he_answers');
    await cam(L, { from: W(0, 30, 2.2), to: W(0, 52, 5), look: W(0, -13, 3), fov: 44, dur: 6 }); await L.fade(true, 1.2); L.cutscene(false);
  },
};

// ------------------------------------------------------------------ VII. THE RETURN. Night, no moon yet, and every fire in the valley lighting.
const MARSH = [[-95, 172], [-92, 185], [-118, 192], [-140, 186], [-137, 172]];
const segD = (x, z) => { let b = 1e9; for (let i = 0; i < MARSH.length - 1; i++) { const [ax, az] = MARSH[i], [bx, bz] = MARSH[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < b) b = d; } return b; };
function stones(L) {
  const g = new THREE.DodecahedronGeometry(.5, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 + .16 * Math.sin(P.getX(i) * 9 + P.getZ(i) * 7); P.setXYZ(i, P.getX(i) * k, P.getY(i) * .42 * k, P.getZ(i) * k); } g.computeVertexNormals();
  const list = []; for (let i = 0; i < MARSH.length - 1; i++) { const [ax, az] = MARSH[i], [bx, bz] = MARSH[i + 1], n = Math.round(Math.hypot(bx - ax, bz - az) / 1.9); for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const r = L.rng(), u = (j + r) / n, w = s * (1.5 + L.rng() * 1.1), l = Math.hypot(bx - ax, bz - az); list.push([ax + (bx - ax) * u + (bz - az) / l * w, az + (bz - az) * u - (bx - ax) / l * w, .5 + L.rng() * .9]); } }
  const m = new THREE.InstancedMesh(g, mat({ color: '#b9b0a0', rough: .8, surf: 'stone', detail: .8 }), list.length), o = new THREE.Object3D(); list.forEach(([x, z, k], i) => { o.position.set(x, Math.max(G.world.terrainAt(x, z), .0) + .02, z); o.rotation.set(L.rng() * .4, L.rng() * 6.28, L.rng() * .4); o.scale.set(k * 1.3, k, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.name = 'thrown'; L.addDyn(m);
}
const ret = {
  id: 'return',
  async enter(L, { fresh }) {
    const an = L.B.anchors;
    if (!fresh) { G.ui.fade(true, 0); for (const a of [...G.actors]) if (a !== G.player && a !== G.player?.horse) a.remove(); G.player?.remove?.(); G.player = null; for (const a of [...G.actors]) a.remove(); G.crowd?.clear?.(); L.ticks.clear(); L.subs.forEach(f => f()); L.subs.length = 0; }
    const p = prep(L, true, { at: { x: 183, z: 30 }, yaw: 0, night: true, riders: 6, amb: 'night_camp' }); p.resetCamera?.(0, .1);
    const g = an.townGate, piz = L.ensure('piz', { cast: 'pizarro', faction: 'spain', x: g.x + 6, z: g.z - 1.5, yaw: EAST, weapon: null }); piz.nonCombat = true; [0, 1, 2].forEach(i => { const a = L.ensure('watch' + i, { cast: ['rodelero', 'ballestero', 'piquero'][i], faction: 'spain', x: g.x + 3 + i * 1.4, z: g.z + 2.5 + (i % 2), yaw: EAST }); a.nonCombat = true; opt(() => a.human.equip?.('L', 'torch')); });
    // Hernando rides back with them, and has less to say. The stones pulled out of the causeway lie where the ground was firm enough to hold them: that is the way round
    const h = L.ensure('hernando', { cast: 'hernando', faction: 'spain', x: p.pos.x - 1.3, z: p.pos.z - 6, yaw: 0 }); h.nonCombat = true; if (!h.horse) createMount({ id: 'hh', x: p.pos.x - 1.3, z: p.pos.z - 6, yaw: 0, coat: 'grey', rider: h, rideable: false }); h.follow(p, { dist: 5.6, side: 1.35, speed: 9 });
    stones(L);
    X.fires = [[g.x + 7, g.z + 3.4], [g.x + 7, g.z - 3.4], [g.x + 1, g.z + 4]].map(([x, z]) => opt(() => G.fx.fire(new V3(x, G.world.groundY(x, z) + (x > g.x + 5 ? 1.7 : .1), z), { size: x > g.x + 5 ? .5 : .9, light: x < g.x + 5 })));
    if (!fresh) G.ui.fade(false, 1.5);
  },
  async run(L) {
    const B = L.B, an = B.anchors, p = G.player, H = X.H, mart = L.actor('martinillo');
    torchOn(L, mart); music('ride_night'); H.zone({ cap: 7.4, T: .1, settle: .08, stress: () => 0 });
    // the fires take, outward from the baths, like a sky being switched on
    opt(() => { for (const f of B.people?.fires || []) { f.douse?.(); f.ignite?.({ from: { x: 180, z: 20 }, speed: 17, spread: 3 }); } });
    L.objective('Ride back to Cajamarca', an.causewayGap); p.setCameraMode?.('vista', { yaw: .35, pitch: .22, dist: 17, fov: 70, pace: null }); await L.wait(9); p.setCameraMode?.('follow');
    await L.until(() => p.pos.x < 40 && p.pos.z > 150); await beat(L, 'return_dark', { walk: true });
    // somebody has been busy behind them (Xerez): the causeway is taken up. The horse will not step where it is soft; let him find it.
    const onWay = (x, z) => Math.abs(z - 172) < 3.2, inBox = (x, z) => x > -150 && x < -84 && z > 160 && z < 206;
    X.balk = (x, z) => (onWay(x, z) && x > -134 && x < -97) || (inBox(x, z) && !onWay(x, z) && segD(x, z) > 3.4);
    await L.until(() => p.pos.x < -78); music(null); G.audio?.sfx?.('horse_snort', { pos: p.pos });
    L.objective('The causeway is broken. Feel a way round through the marsh', { x: -137, y: 1, z: 172 }, 'He will not step where it is soft. Trust him');
    L.tick(() => { const q = p.pos, bad = !p.horse && inBox(q.x, q.z) && !onWay(q.x, q.z) && segD(q.x, q.z) > 3.4; p.moveScale = bad ? .42 : 1; if (bad && Math.random() < .03) G.audio?.sfx?.('splash', { pos: q, vol: .5 }); });
    L.on('mount-refuse', e => { if (e.mount === p.horse && Math.random() < .5) bark('horse', p); });
    await L.until(() => p.pos.x < -139 && Math.abs(p.pos.z - 172) < 4); X.balk = null; p.moveScale = 1;
    if (!p.horse) { G.ui.hint('{mount} to get back up.', 5); }
    L.objective('Report to the Governor', an.townGate); music('cajamarca_eve');
    const g = an.townGate; await L.reach(g.x + 9, g.z, 7);
    L.cutscene(true); const piz = L.actor('piz'); cam(L, { from: [g.x + 12, 4.2, g.z + 5], to: [g.x + 10.5, 4.0, g.z + 4], look: () => [piz.pos.x, piz.pos.y + 1.5, piz.pos.z], fov: 36, dur: 14 });
    await beat(L, 'report', { who: w => w === 'hernando' ? (L.actor('hernando') || null) : null, each: i => { if (i === 1) cam(L, { from: [g.x + 6.5, 4.3, g.z + 1.2], to: [g.x + 6.8, 4.3, g.z + 1], look: () => [p.pos.x, p.pos.y + 2.05, p.pos.z], fov: 28, dur: 12 }); if (i === 3) cam(L, { from: [g.x + 12, 4.2, g.z - 3], to: [g.x + 11.4, 4.2, g.z - 2.6], look: () => { const h = L.actor('hernando') || p; return [h.pos.x, h.pos.y + 1.6, h.pos.z]; }, fov: 30, dur: 8 }); } });
    await L.wait(1.2); L.cutscene(false); await play_fires(L, { land: { x: p.pos.x, z: p.pos.z, yaw: WEST }, black: true });
  },
};

// ------------------------------------------------------------------ the level
export default {
  sky: BANOS_SKY.day, terrain: banosTerrain(),
  async build(L) {
    const B = L.B = buildBanos(L, {}), an = B.anchors, g = an.townGate;
    // two faces nobody was meant to see and everybody did: a dado line of no height (hero_banos_court.js:34) and the undersides of the columns where they stand on their plinths (:38). Their normals break the lighting and they burn like lamps
    B.court?.traverse?.(o => {
      const pl = /plaster$/.test(o.name), cl = /bronze$/.test(o.name); if (!o.isMesh || !(pl || cl)) return; const P = o.geometry.attributes.position, I = o.geometry.index, N = I ? I.count : P.count, at = i => I ? I.getX(i) : i;
      const bad = pl ? i => Math.abs(P.getY(i) - 1.2) < .03 && Math.abs(P.getZ(i) + 21.18) < .25 : i => Math.abs(P.getY(i) - 2.7) < .16 && P.getZ(i) > -11 && P.getZ(i) < -6; let n = 0;
      for (let i = 0; i < N; i += 3) if (bad(at(i)) && bad(at(i + 1)) && bad(at(i + 2))) { if (I) for (const k of [1, 2]) I.setX(i + k, I.getX(i)); else for (const k of [0, 1, 2]) P.setXYZ(i + k, 0, -2, 0); n++; }
      if (n) (I || P).needsUpdate = true;
    });
    // the town end: the last wall of Cajamarca, a gate, a cross and a banner. Small, patched, human.
    await opt(async () => { const I = await import('../world/inca.js'), P = await import('../world/props.js'); I.put(L, I.wall({ len: 34, h: 4.2, style: 'fieldstone', doors: [{ at: 0, w: 4.6, h: 3.6 }] }), g.x + 2, g.z, EAST); P.put(L, P.cross({ h: 3.4 }), g.x + 6, g.z - 6, EAST); P.put(L, P.banner({ kind: 'castile', h: 5 }), g.x + 6, g.z + 6, EAST); P.put(L, P.hitching_post({}), g.x + 10, g.z + 7, 0); P.put(L, P.campfire({}), g.x + 1, g.z + 4, 0); });
    // beside the lane, set down and left: a royal litter. By the gate of the baths: a house of women's work.
    await opt(async () => { const I = await import('../world/inca.js'); I.put(L, I.litter({ grand: true }), 198, 98, 1.1); });
    await opt(async () => { const P = await import('../world/props.js'); P.put(L, P.loom({}), 109, -81, .6); for (let i = 0; i < 5; i++) P.put(L, P.pot_aribalo({}), 111 + (i % 3) * 1.2, -98 - (i / 3 | 0) * 1.3, i); });
  },
  stages: [orders, ranks, ford, court, cups, charge, ret],
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + " The handling of the horse, the vents on the terraces, the current at the ford, what Soto's eye rests on in the court, and the way round the marsh are made for play; that the causeway was broken up behind them is Xerez. The baths were a small house round a court: they are drawn far larger here." },
};
