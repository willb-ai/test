// Audio engine. Every sound is synthesised in a worker into short clips (phrases, strokes, chords, effects);
// the main thread only schedules buffers, so the running cost is a few gains and one or two convolvers.
// On top of that: Mozart's Mass in C minor (recorded), streamed by mass.js. mass_map.js says which id plays which movement where; docs/api_music.md is the guide.
// API: music sfx ambience stinger duck intensity setVolume update kyrie   (+ prepare, hold, preview helpers; see bottom)
import { G, on } from '../core/ctx.js';
import { MUSIC, STINGERS, LAYERS, heldNote } from './score.js';
import { SFX, AMBIENCE } from './sfx_synth.js';
import { MassPlayer, Kyrie, Files, CUES } from './mass.js';
import { cueFor, CURDLE } from './mass_map.js';

const LOOK = 1.6, clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, sm = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- clip bank: priority queue in front of the worker(s), AudioBuffer cache behind
class Bank {
  constructor(inline = false) {
    this.map = new Map(); this.q = []; this.workers = []; this.n = 0; this.jobs = new Map(); this.inlineBusy = false; this.inline = inline;
    if (!inline) try { for (let i = 0; i < ((navigator.hardwareConcurrency || 4) > 5 ? 2 : 1); i++) this.hire(); } catch { this.inline = true; }
    if (this.inline) this.workers = [];
  }
  hire(blob = false) {
    const url = new URL('./worker.js', import.meta.url).href, src = blob ? URL.createObjectURL(new Blob([`import ${JSON.stringify(url)};`], { type: 'text/javascript' })) : url, w = new Worker(src, { type: 'module' }), me = { w, job: null, up: false }; this.workers.push(me);
    w.onmessage = e => { if (e.data.ready) { me.up = true; return; } const j = me.job; me.job = null; if (j) this.finish(j, e.data); this.pump(); };
    w.onerror = e => { e.preventDefault?.(); this.workers = this.workers.filter(x => x !== me); if (me.job) { me.job.sent = false; this.q.push(me.job); me.job = null; } try { w.terminate(); } catch { } if (!this.workers.length) { if (!me.up && !blob) try { this.hire(true); } catch { this.inline = true; } else this.inline = true; } this.pump(); };
  }
  // prio: lower runs first
  get(key, spec, prio = 5) {
    let c = this.map.get(key); if (c) { if (c.job && !c.job.sent && prio < c.job.prio) c.job.prio = prio; return c; }
    c = { key, buf: null, users: new Set(), cbs: [], job: null }; this.map.set(key, c); const j = { c, spec, prio, n: this.n++, sent: false }; c.job = j; this.q.push(j); this.pump(); return c;
  }
  finish(j, d) {
    const c = j.c; c.job = null; if (d.err) { console.warn('audio clip failed', d.err); c.dead = true; c.cbs.length = 0; return; }
    const b = new AudioBuffer({ length: d.ch[0].length, numberOfChannels: d.ch.length, sampleRate: d.sr }); d.ch.forEach((x, i) => b.copyToChannel(x, i)); c.buf = b; for (const f of c.cbs.splice(0)) f(b);
  }
  take() { let b = -1; for (let i = 0; i < this.q.length; i++) if (b < 0 || this.q[i].prio < this.q[b].prio || (this.q[i].prio === this.q[b].prio && this.q[i].n < this.q[b].n)) b = i; return b < 0 ? null : this.q.splice(b, 1)[0]; }
  pump() {
    if (this.inline) { // no worker allowed here: slice the work into idle time, one singer or string at a time
      if (this.inlineBusy || !this.q.length) return; this.inlineBusy = true; const nap = f => this.rush ? setTimeout(f, 0) : setTimeout(f, 12);
      import('./bank.js').then(({ renderSteps, render }) => { const next = () => { const j = this.take(); if (!j) { this.inlineBusy = false; return; } j.sent = true; let g; const step = () => { let r; try { r = this.rush ? { done: true, value: render(j.spec) } : (g ||= renderSteps(j.spec)).next(); } catch (e) { r = { done: true, value: { err: String(e) } }; } if (r.done) { this.finish(j, r.value); nap(next); } else nap(step); }; step(); }; nap(next); }); return;
    }
    for (const w of this.workers) if (!w.job && this.q.length) { const j = this.take(); j.sent = true; w.job = j; w.w.postMessage({ id: j.n, spec: j.spec }); }
  }
  drop(key) { const c = this.map.get(key); if (!c) return; if (c.job && !c.job.sent) this.q = this.q.filter(j => j !== c.job); this.map.delete(key); }
  release(user) { for (const [k, c] of this.map) if (c.users.delete(user) && !c.users.size) this.drop(k); }
  when(c) { return c.buf ? Promise.resolve(c.buf) : new Promise(r => c.cbs.push(r)); }
}

const MASS = 0.8, KYR = 1.35; // bench levels of the recorded music
// ---------- mixing desk, independent of realtime/offline context
class Desk {
  constructor(ctx, bank) {
    this.ctx = ctx; this.bank = bank; const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.master = g(0.9); this.music = g(0.8); this.duckN = g(1); this.hushN = g(1); this.sting = g(0.9); this.sfx = g(0.9); this.amb = g(0.75); this.ambDuck = g(1); this.pre = g(1);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -7; comp.knee.value = 6; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.16; const post = g(0.72), air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3800; air.gain.value = 3.5;
    const clip = ctx.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } clip.curve = cv;
    this.music.connect(air).connect(this.duckN).connect(this.hushN).connect(this.pre); this.sting.connect(this.pre); this.sfx.connect(this.pre); this.amb.connect(this.ambDuck).connect(this.pre); this.pre.connect(comp).connect(post).connect(clip).connect(this.master).connect(ctx.destination);
    this.rooms = {}; this.room('chamber');
    // the recorded Mass: same ducking as the score, its own level; the Kyrie joins after the compressor so that guns cannot pump the choir
    this.mass = g(MASS); this.mass.connect(this.duckN); this.ky = g(KYR); this.ky.connect(post);
    // under the Kyrie effects step back: voices, steel and crowd by more, guns and horses hardly, and they leave the choir's octaves (0.8-2.5 kHz) open
    this.sfxDip = ctx.createBiquadFilter(); this.sfxDip.type = 'peaking'; this.sfxDip.frequency.value = 1400; this.sfxDip.Q.value = 0.6; this.sfxDip.gain.value = 0; this.bodyDip = ctx.createBiquadFilter(); this.bodyDip.type = 'peaking'; this.bodyDip.frequency.value = 1500; this.bodyDip.Q.value = 0.7; this.bodyDip.gain.value = 0; this.sfxK = g(1); this.bodyK = g(1); this.body = g(1);
    this.sfx.disconnect(); this.sfxIn = g(1); this.sfxIn.connect(this.sfxDip).connect(this.sfxK).connect(this.sfx); this.body.connect(this.bodyDip).connect(this.bodyK).connect(this.sfx); this.sfx.connect(this.pre);
  }
  /** under the pause sheet the movement goes on, further off */
  massDip(b) { this.mass.disconnect(); this.dip ||= (() => { const n = this.ctx.createGain(); n.connect(this.duckN); return n; })(); this.mass.connect(this.dip); this.dip.gain.setTargetAtTime(b ? 0.4 : 1, this.ctx.currentTime, 0.25); }
  /** make room for the choir: 0 normal .. 1 the Kyrie is singing */
  yield_(k, tau = 0.4) { this.yk = k; const t = this.ctx.currentTime; for (const [p, v] of [[this.sfxK.gain, 1 - 0.5 * k], [this.bodyK.gain, 1 - 0.12 * k], [this.sfxDip.gain, -4 * k], [this.bodyDip.gain, -3 * k], [this.ambDuck.gain, 1 - 0.6 * k]]) p.setTargetAtTime(v, t, tau); }
  // one convolver per room; separate returns so ducking the music ducks its echo too
  room(id) {
    if (this.rooms[id]) return this.rooms[id]; const c = this.ctx, r = this.rooms[id] = { music: c.createGain(), sfx: c.createGain(), sting: c.createGain() };
    const spec = { k: 'ir', room: id, sr: c.sampleRate }, clip = this.bank.get(JSON.stringify(spec), spec, 0); clip.users.add('desk');
    r.ready = this.bank.when(clip).then(b => { const mk = (src, out) => { const v = c.createConvolver(), h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 130; h.Q.value = 0.5; v.normalize = false; v.buffer = b; src.connect(h).connect(v).connect(out); }; r.make = mk; r.b = b; for (const k of ['music', 'sfx', 'sting']) if (r.want?.[k]) this.open(id, k); }); return r;
  }
  open(id, k) { const r = this.room(id); (r.want = r.want || {})[k] = true; if (r.make && !r[k + 'On']) { r[k + 'On'] = true; r.make(r[k], k === 'sfx' ? this.sfx : k === 'sting' ? this.sting : this.music); } return r[k]; }
}

// ---------- a playing piece
let uid = 0;
class Track {
  constructor(desk, piece, kind = 'music', level = piece.i0) {
    this.d = desk; this.p = piece.end(); this.kind = kind; this.id = 't' + uid++; const c = desk.ctx; this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(kind === 'music' ? desk.music : desk.sting); this.wet = c.createGain(); this.wet.gain.value = 0; this.wet.connect(desk.open(piece.room, kind === 'music' ? 'music' : 'sting'));
    this.L = {}; for (const k in LAYERS) { const a = c.createGain(), b = c.createGain(); a.connect(this.out); b.connect(this.wet); this.L[k] = { a, b }; } this.level(level, 0); this.i = 0; this.loop = 0; this.t0 = null; this.src = new Set();
    this.load(kind === 'music' ? 1 : 0);
  }
  load(prio) { const seen = new Set(); this.clips = new Map(); let n = 0; for (const e of this.p.ev) if (!seen.has(e.key)) { seen.add(e.key); const c = this.d.bank.get(e.key, e.spec, prio + (e.t < 9 ? 0 : 1) + n++ * 1e-5); c.users.add(this.id); this.clips.set(e.key, c); } }
  ready(sec = 9) { const end = Math.min(sec, this.p.dur); return this.p.ev.every(e => e.t > end || this.clips.get(e.key).buf || this.clips.get(e.key).dead); }
  start(t, fade = 0) { this.t0 = t; const g = this.p.gain; for (const [n, v] of [[this.out, g], [this.wet, g * this.p.wet]]) { n.gain.cancelScheduledValues(0); n.gain.setValueAtTime(fade > 0.05 ? 0.0001 : v, t); if (fade > 0.05) n.gain.linearRampToValueAtTime(v, t + fade); } }
  level(v, tau = 1.1) { const t = this.d.ctx.currentTime; for (const k in LAYERS) { const [a, b] = LAYERS[k], g = sm(a, b, v); for (const n of [this.L[k].a, this.L[k].b]) tau ? n.gain.setTargetAtTime(g, t, g > n.gain.value ? tau * 0.6 : tau) : (n.gain.value = g); } }
  schedule(until) {
    if (this.t0 == null || this.ended) return; const ev = this.p.ev; if (!ev.length) return;
    for (;;) {
      if (this.i >= ev.length) { if (!this.p.loop) { this.ended = true; return; } this.i = 0; this.loop++; }
      const e = ev[this.i], at = this.t0 + this.loop * this.p.dur + e.t; if (at > until) return; this.i++; const c = this.clips.get(e.key); if (c.buf) this.fire(e, c.buf, at); else if (!c.dead) c.cbs.push(b => { if (!this.stopped) this.fire(e, b, at); });
    }
  }
  fire(e, b, at) {
    const c = this.d.ctx, now = c.currentTime, off = Math.max(0, now - at); if (off > b.duration - 0.1 || (off > 0.12 && b.duration < 1.5)) return;
    const s = c.createBufferSource(); s.buffer = b; const g = c.createGain(); const t = Math.max(now, at); if (off > 0.05) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.g, t + 0.15); } else g.gain.value = e.g; s.connect(g); let o = g; if (e.pan) { o = c.createStereoPanner(); o.pan.value = Math.max(-1, Math.min(1, e.pan)); g.connect(o); } const l = this.L[e.layer]; o.connect(l.a); if (e.send) { const w = c.createGain(); w.gain.value = e.send; o.connect(w); w.connect(l.b); }
    s.start(t, off); this.src.add(s); s.onended = () => { this.src.delete(s); g.disconnect(); o.disconnect(); };
  }
  stop(fade = 2) {
    if (this.stopped) return; this.stopped = this.ended = true; const t = this.d.ctx.currentTime; for (const n of [this.out, this.wet]) { const v = n.gain.value; n.gain.cancelScheduledValues(0); n.gain.setValueAtTime(v, t); n.gain.linearRampToValueAtTime(0, t + Math.max(0.03, fade)); }
    for (const s of this.src) try { s.stop(t + fade + 0.05); } catch { } setTimeout(() => { this.out.disconnect(); for (const k in this.L) { this.L[k].a.disconnect(); this.L[k].b.disconnect(); } }, fade * 1000 + 300); setTimeout(() => this.wet.disconnect(), fade * 1000 + 6500);
  }
}

// ---------- effect loudness and carry. [volume, reference distance m, reverb]
const SND = { swing: [0.3, 4, 0.05], hit_flesh: [0.6, 6, 0.08], hit_metal: [0.5, 9, 0.15], hit_shield: [0.55, 8, 0.12], parry: [0.62, 12, 0.3], block: [0.5, 9, 0.15], stagger: [0.5, 6, 0.1], death_m: [0.42, 9, 0.2], shout_m: [0.36, 12, 0.25], santiago_cry: [0.75, 40, 0.5], crossbow: [0.5, 9, 0.1], arquebus: [0.85, 45, 0.5], falconet: [1, 90, 0.7], sling: [0.38, 9, 0.1], stone_hit: [0.45, 10, 0.15], bolas: [0.4, 9, 0.05], horse_neigh: [0.42, 22, 0.3], horse_gallop: [0.5, 14, 0.08], horse_snort: [0.34, 6, 0.05], bells: [0.24, 10, 0.1], pututu: [0.55, 70, 0.8], trumpet: [0.5, 60, 0.6], drum: [0.7, 45, 0.4], church_bell: [0.5, 80, 0.7], crowd_roar: [0.6, 60, 0.4], crowd_panic: [0.5, 50, 0.4], thunder: [0.8, 1e4, 0.2], fire: [0.4, 8, 0.05], splash: [0.5, 9, 0.12], climb: [0.34, 4, 0.05], mount: [0.45, 6, 0.05], door: [0.6, 12, 0.5], sword_draw: [0.42, 8, 0.25], llama: [0.34, 10, 0.1], condor: [0.4, 40, 0.6], dog: [0.42, 22, 0.25], pray: [0.4, 9, 0.6], gold_drop: [0.5, 8, 0.45], coin: [0.34, 6, 0.2], howler: [0.5, 80, 0.8], gull: [0.4, 30, 0.2], heal: [0.5, 9, 0.2] };
Object.assign(SND, { choir: [0.3, 1e6, 0.8], hoof_hard: [0.42, 9, 0.12], hoof_soft: [0.38, 8, 0.05], hammer: [0.3, 20, 0.3], bird: [0.3, 20, 0.3] });
const STEP = [0.42, 4.5, 0.05], UI = [0.5, 1e6, 0], GAP = { horse_gallop: 0.3, crowd_roar: 0.8, crowd_panic: 0.8, santiago_cry: 1.5, thunder: 0.6, shout_m: 0.09, death_m: 0.07 };
const BODY = new Set(['falconet', 'arquebus', 'horse_gallop', 'horse_neigh', 'horse_snort', 'hoof_hard', 'hoof_soft', 'thunder', 'stone_hit']); // physical things: they keep their weight under the Kyrie
const ROOM_OF = { church: 'cathedral', plaza: 'canyon', puna_wind: 'canyon', court: 'canyon' };
const FIRST = ['ui_move', 'ui_ok', 'ui_back', 'ui_open', 'objective', 'step_sand', 'step_grass', 'step_stone', 'swing', 'hit_flesh', 'parry', 'block', 'hit_metal', 'hit_shield', 'sword_draw', 'shout_m', 'death_m', 'page', 'quill', 'coin', 'horse_snort', 'horse_gallop'];

// ---------- bounce a piece through the real graph (used for mastering checks and by the jukebox)
export async function bounce(kind, id, { sec = 30, level, sr = 32000, from = 0 } = {}) {
  const bank = new Bank(true); bank.rush = true; const ctx = new OfflineAudioContext(2, Math.ceil(sec * sr), sr), desk = new Desk(ctx, bank);
  if (kind === 'sfx') { const n = SFX[id].n, step = sec / n; for (let i = 0; i < n; i++) { const sp = { k: 'sfx', id, i }, b = await bank.when(bank.get(JSON.stringify(sp), sp)), s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = (SND[id] || STEP)[0]; s.buffer = b; s.connect(g).connect(desk.sfxIn); s.start(i * step); } return ctx.startRendering(); }
  if (kind === 'bed') { const sp = { k: 'bed', id }, s = ctx.createBufferSource(); s.buffer = await bank.when(bank.get(id, sp)); s.loop = true; s.connect(desk.amb); s.start(); return ctx.startRendering(); }
  const p = (kind === 'stinger' ? STINGERS : MUSIC)[id](), t = new Track(desk, p, 'music', level ?? p.i0); await Promise.all([...t.clips.values()].map(c => c.dead ? null : bank.when(c))); await desk.room(p.room).ready; if (from) { t.p.ev = t.p.ev.filter(e => e.t >= from - 6).map(e => ({ ...e, t: Math.max(0, e.t - from) })); t.p.dur -= from; } t.start(0); t.schedule(sec); return ctx.startRendering();
}

const NOKYRIE = { arm: () => false, ready: () => false, strike: () => false, christe: () => false, fall: () => false, end: () => false, prepare() { }, phase: 'none', active: false };
const ALL = ['music', 'sfx', 'ambience', 'stinger', 'duck', 'intensity', 'setVolume', 'update', 'prepare', 'hold', 'stopAll'];
export function createAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext, qs = new URLSearchParams(globalThis.location?.search || '');
  if (!AC || (G.test && !qs.has('audio'))) return { ...Object.fromEntries(ALL.map(k => [k, () => { }])), kyrie: NOKYRIE, ids: { music: Object.keys(MUSIC), stinger: Object.keys(STINGERS), sfx: Object.keys(SFX), ambience: Object.keys(AMBIENCE) } };
  const bank = new Bank(); let ctx = null, desk = null, cur = null, next = null, want = null, level = null, levelAt = -9, recent = [], amb = null, ambWant = null, ducked = false, voices = 0, lastFail = 0; const vol = { master: 1, music: 1, sfx: 1 }, lastPlay = new Map(), stings = [], now = () => performance.now() / 1000;
  const s0 = G.progress?.settings; if (s0) for (const k in vol) { const v = s0[k] ?? s0.volume?.[k]; if (typeof v === 'number') vol[k] = clamp01(v > 1 ? v / 100 : v); }

  const warm = p => { const P = p.end(); let n = 0; for (const e of P.ev) if (e.t < 12) bank.get(e.key, e.spec, 1 + n++ * 1e-5).users.add('warm:'); return P; };
  function open() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { }); mass?.kick(); ky?.decks.forEach(d => { if (d.blocked) { d.blocked = false; if (d.on) d.play(); } }); return; }
    try { ctx = new AC({ latencyHint: 'balanced' }); } catch { return; } desk = new Desk(ctx, bank); wireMass(); ctx.resume?.().catch(() => { }); applyVol(0); if (want) play(want, Math.max(0.5, want.fade)); if (ambWant) setAmb(ambWant); let n = 0; const ids = [...FIRST, ...Object.keys(SFX).filter(k => !FIRST.includes(k))]; for (const id of ids) for (let i = 0; i < SFX[id].n; i++) clip(id, i, 3 + n++ * 1e-4);
    if (G.quality !== 0) for (const id of ['chapter', 'codex', 'santiago', 'vista', 'discovery']) for (const e of STINGERS[id]().end().ev) bank.get(e.key, e.spec, 4).users.add('keep');
  }
  for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, open, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; const h = document.hidden; for (const d of [...mass.decks, ...ky.decks]) d.hold(h); h ? ctx.suspend().catch(() => { }) : ctx.resume().catch(() => { }); });
  function applyVol(tau = 0.08) { if (!ctx) return; const t = ctx.currentTime, s = (n, v) => tau ? n.gain.setTargetAtTime(v, t, tau) : (n.gain.value = v); s(desk.master, 0.9 * vol.master); s(desk.music, 0.8 * vol.music); s(desk.mass, MASS * vol.music); s(desk.ky, KYR * vol.music); s(desk.sting, 0.9 * vol.music); s(desk.sfx, 0.9 * vol.sfx); s(desk.amb, 0.75 * vol.sfx); s(desk.duckN, ducked ? 0.34 : 1); s(desk.ambDuck, (ducked ? 0.6 : 1) * (1 - 0.6 * (desk.yk || 0))); }
  const clip = (id, i, prio) => { const sp = { k: 'sfx', id, i }, c = bank.get(JSON.stringify(sp), sp, prio); c.users.add('sfx'); return c; };

  // ---- music
  function queue(id, fade) { next?.t.stop(0); next = null; if (!id) { cur?.stop(fade); cur = null; recent = []; purge(); return; } const p = MUSIC[id](); if (now() - levelAt > 0.4) level = p.i0; const t = new Track(desk, p, 'music', level); next = { id, t, fade, at: now() }; recent = [t.id, ...recent].slice(0, G.quality === 0 ? 1 : 2); purge(t.id); }
  function purge(also) { for (const c of bank.map.values()) for (const u of c.users) if (u[0] === 't' && !recent.includes(u) && u !== also && u !== cur?.id && !stings.some(s => s.id === u)) { c.users.delete(u); } sweepBank(); }
  function sweepBank() { for (const [k, c] of bank.map) { c.users.delete('warm:'); if (!c.users.size) bank.drop(k); } }
  // where are we? ids are answered by place (mass_map.js)
  const files = new Files(), level_ = () => G.level?.meta?.id || null, stage_ = () => { const q = G.RUN?.def?.stages?.[G.RUN.stage]; return G.level ? q?.id ?? null : null; };
  const curdleNow = () => { const f = CURDLE[level_()]; return f ? f(G.RUN?.stage || 0, G.RUN?.def?.stages?.length || 1) : 0; };
  let mass = null, ky = null, sunk = false;
  function wireMass() {
    mass = new MassPlayer(ctx, desk.mass, files); mass.wet.connect(desk.open('cathedral', 'music')); ky = new Kyrie(ctx, desk.ky, files, { allowed: inCajamarca, onphase: onKyrie, fallback: on_ => { if (on_) { want = { id: 'ambush', key: 'ambush' }; queue('ambush', 0.1); } else { want = null; queue(null, 0.6); } } });
    const r = desk.room('cathedral'); r.ready.then(() => r.make(ky.send, desk.ky)); ky.wire(); for (const d of [...mass.decks, ...ky.decks]) d.unlock(); if (inCajamarca() && kyNear()) ky.prepare();
  }
  function play(w, fade) {
    const cue = w.cue; if (!cue) { mass?.stop(fade); queue(w.id, fade); return; } const had = !!cur || !!mass.id; queue(null, fade); mass.play(cue, { fade, curdle: curdleNow(), delay: had ? fade * 0.35 : 0, onfail: () => { const f = MUSIC[w.id] ? w.id : null; if (want === w && f) { w.cue = null; queue(f, 1); } } });
  }
  function music(id, { fade = 2 } = {}) {
    if (!id || id === 'none' || id === 'silence') { want = null; if (ky?.active) { if (ky.phase === 'fall') ky.end({ fade: Math.max(0.3, fade) }); return; } if (ctx) { mass.stop(fade); queue(null, fade); } return; } // while the Kyrie sings a 'no music' belongs to it; after the fall it means silence
    if (id === 'ambush' && inCajamarca()) { want = null; kyrie.strike(); return; } // the storm has always asked for 'ambush': there, that is the Kyrie
    const cue = cueFor(id, level_(), stage_()), key = cue ? 'mass_' + cue : id; if ((!cue && !MUSIC[id]) || (cue && !CUES[cue])) return; if (want?.key === key) { if (cue && mass) mass.curdle(curdleNow()); return; }
    if (ky?.active) ky.reset(Math.min(fade, 1.5)); want = { id, fade, cue, key }; if (ctx) play(want, fade); else if (!cue) warm(MUSIC[id]());
  }
  // ---- THE KYRIE: Cajamarca only. kyrie.arm() ready(sec) strike() christe() fall() end(). Any order, any number of times, skipped or paused
  const inCajamarca = () => level_() === 'cajamarca', KY_STAGES = ['wait', 'procession', 'storm'], kyNear = () => ['mass', ...KY_STAGES].includes(stage_());
  function onKyrie(p) { const on_ = { choir: 1, christe: 0.75, fall: 1 }[p] || 0; desk.yield_(on_, p === 'choir' ? 0.9 : 0.5); if (ky.active) { want = null; mass.stop(p === 'hold' ? 1.5 : 0.15); queue(null, p === 'hold' ? 1.5 : 0.15); for (const s of stings.splice(0)) s.stop(0.3); } }
  let owed = null; const owe = b => { if (!inCajamarca()) return false; owed = b; return true; }; // asked for before the first key press: paid when sound is allowed
  const kyrie = {
    arm: () => ky ? ky.arm() : owe('arm'), ready: sec => ky?.ready(sec) || false, strike: () => ky ? ky.strike() : owe('strike'), christe: () => ky ? ky.christe() : owe('christe'), fall: () => ky ? ky.fall() : owe('fall'), end: o => ky ? ky.end(o) : (owed = null, false), prepare() { if (ky && inCajamarca()) ky.prepare(); },
    get phase() { return ky?.phase || 'none'; }, get active() { return !!ky?.active; }, get at() { return ky?.where() ?? null; }, get log() { return ky?.log || []; },
  };
  on('stage', id => { if (!ky) return; if (inCajamarca() && kyNear()) ky.prepare(); if (ky.rank && id !== 'storm') ky.reset(0.8); else if (ky.phase === 'over') ky.phase = 'none'; });
  on('level-loaded', () => { files.bad.clear(); files.keep([mass?.q?.file, inCajamarca() && 'kyrie.mp3']); });
  on('fail', () => { if (ky?.active) ky.reset(1.2); });
  // ---- stingers
  function stinger(id) {
    if (!STINGERS[id] || !ctx || ctx.state !== 'running') return; if (id === 'santiago') sfx('santiago_cry'); if (ky?.active) return; cue(STINGERS[id]()); // nothing is played over the Kyrie
  }
  function cue(p, ripe = 2.5) {
    const t = new Track(desk, p, 'sting', 1); t.ripe = ripe; t.asked = now(); stings.push(t); t.hold = p.hold || 0; for (const s of stings) if (s !== t && s.t0 != null) s.stop(0.6); // the newest wins
  }
  function press(t) { const g = desk.hushN.gain, n = ctx.currentTime, len = Math.min(t.p.dur, Math.max(...t.p.ev.map(e => e.t)) + 3); g.cancelScheduledValues(0); g.setTargetAtTime(t.hold ? 0.03 : 0.28, n, t.hold ? 0.07 : 0.18); if (t.hold && len > t.hold + 1) g.setTargetAtTime(0.28, n + t.hold + 0.5, 0.3); g.setTargetAtTime(1, n + Math.max(len, t.hold), 1.2); }
  // ---- effects
  const ray = { x: 0, y: 0, z: 0 };
  function sfx(id, { pos, vol: v = 1, rate = 1, send } = {}) {
    const S = SFX[id]; if (!S || !ctx || ctx.state !== 'running' || voices > 40) return; const t = now(), ui = id.startsWith('ui_') || id === 'objective', T = SND[id] || (id.startsWith('step_') ? STEP : ui || ['page', 'quill'].includes(id) ? UI : [0.45, 10, 0.15]); let g = T[0] * v, pan = 0, cut = 20000, wet = send ?? T[2];
    if (pos && G.camera) { const p = pos.pos || pos.position || pos, e = G.camera.matrixWorld.elements; ray.x = p.x - e[12]; ray.y = (p.y || 0) - e[13]; ray.z = p.z - e[14]; const d = Math.hypot(ray.x, ray.y, ray.z), far = Math.max(0, d - 4) / T[1]; g /= 1 + far * far * 0.6 + far * 0.7; if (g < 0.004) return; const sx = (ray.x * e[0] + ray.y * e[1] + ray.z * e[2]) / (d || 1); pan = sx * 0.8 * Math.min(1, d / 3); cut = 18000 / (1 + Math.pow(d / 70, 1.3) * 3); wet *= 1 + Math.min(1.6, far); }
    const gap = GAP[id] || 0.028, last = lastPlay.get(id); if (last && t - last.t < gap && g <= last.g * 1.5) return; const k = last && S.n > 1 ? (last.i + 1 + (Math.random() * (S.n - 1) | 0)) % S.n : Math.random() * S.n | 0; lastPlay.set(id, { t, g, i: k }); const c = clip(id, k, 0);
    const play = b => { const s = ctx.createBufferSource(), a = ctx.createGain(), P = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * (ui ? 1 : 0.95 + Math.random() * 0.1); a.gain.value = g; P.pan.value = pan; let h = s; if (cut < 12000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.4; s.connect(f); h = f; } h.connect(a).connect(P).connect(BODY.has(id) ? desk.body : desk.sfxIn); let w; if (wet > 0.02) { w = ctx.createGain(); w.gain.value = wet; P.connect(w); w.connect(desk.open(ROOM_OF[ambWant] || (id === 'parry' || T[1] > 30 ? 'canyon' : 'chamber'), 'sfx')); } voices++; s.start(); s.onended = () => { voices--; a.disconnect(); P.disconnect(); w?.disconnect(); }; };
    if (c.buf) play(c.buf); else if (!c.dead) c.cbs.push(b => { if (now() - t < 0.15 || (T[1] > 30 && now() - t < 0.6)) play(b); });
  }
  // ---- ambience
  function setAmb(id) {
    if (amb) { const o = amb, t = ctx.currentTime; o.g.gain.setTargetAtTime(0, t, 0.9); o.dead = true; setTimeout(() => { for (const s of o.src) try { s.stop(); } catch { } o.g.disconnect(); bank.release(o.uid); }, 5000); amb = null; }
    const A = AMBIENCE[id]; if (!A) return; const g = ctx.createGain(), me = amb = { g, src: [], uid: 'amb' + uid++, one: A.one.map(o => ({ o, at: ctx.currentTime + o[1] * (0.4 + Math.random()) })) }; g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 1.2); g.connect(desk.amb);
    for (const [bed, v] of A.beds) { const c = bank.get('bed:' + bed, { k: 'bed', id: bed }, 2); c.users.add(me.uid); bank.when(c).then(b => { if (me.dead) return; const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; s.loop = true; a.gain.value = 0; a.gain.setTargetAtTime(v, ctx.currentTime, 0.8); s.connect(a).connect(g); s.start(0, Math.random() * b.duration); me.src.push(s); }); }
  }
  function ambience(id) { if (id === ambWant) return; if (id && !AMBIENCE[id]) return; ambWant = id || null; if (ctx) setAmb(ambWant); }
  function ambTick(t) { if (!amb) return; for (const q of amb.one) if (t > q.at) { const [id, a, b, v, wet] = q.o; q.at = t + a + Math.random() * (b - a); const c = clip(id, Math.random() * SFX[id].n | 0, 2), me = amb; bank.when(c).then(buf => { if (me.dead) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); s.buffer = buf; s.playbackRate.value = 0.9 + Math.random() * 0.2; g.gain.value = v * (0.5 + Math.random() * 0.5); p.pan.value = Math.random() * 1.8 - 0.9; w.gain.value = wet; s.connect(g).connect(p).connect(me.g); p.connect(w).connect(desk.open(ROOM_OF[ambWant] || 'canyon', 'sfx')); s.start(); s.onended = () => { p.disconnect(); w.disconnect(); }; }); } }

  function pump() {
    if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (owed) { const b = owed; owed = null; ky[b](); }
    if (ky.rank && !inCajamarca()) { ky.reset(0.3); ky.phase = 'none'; } if (ky.loading && !inCajamarca() && !ky.decks.some(d => d.on)) ky.release(); // it does not leave the square
    const p = !!G.paused; if (p !== sunk) { sunk = p; ky.hold(p); desk.massDip(p); } ky.tick(); mass.tick();
    if (next && desk.room(next.t.p.room).b && (next.t.ready(9) || now() - next.at > 9)) { const n = next; next = null; const old = cur; cur = n.t; old?.stop(n.fade); cur.start(t + 0.12 + (old ? n.fade * 0.35 : 0), old ? Math.min(n.fade, 1.5) : Math.min(n.fade, 0.6)); cur.name = n.id; }
    cur?.schedule(t + LOOK);
    for (let i = stings.length - 1; i >= 0; i--) { const s = stings[i]; if (s.t0 == null) { if (s.ready(99)) { press(s); s.start(t + 0.03); s.schedule(t + 99); s.ended = false; s.endAt = t + s.p.dur + 6; } else if (now() - s.asked > s.ripe) { s.stop(0); stings.splice(i, 1); } } else if (t > s.endAt) { s.stop(0.1); stings.splice(i, 1); } }
    ambTick(t);
  }
  setInterval(pump, 90);
  const api = {
    music, sfx, ambience, stinger,
    duck(b) { b = !!b; if (b === ducked) return; ducked = b; applyVol(b ? 0.25 : 0.6); },
    intensity(v) { if (typeof v !== 'number' || !isFinite(v)) return level ?? 0; v = clamp01(v); levelAt = now(); if (level != null && Math.abs(v - level) < 0.01) return v; level = v; if (ctx) { cur?.level(v); next?.t.level(v, 0); mass.level(v); } return v; },
    setVolume(o = {}) { for (const k in vol) if (typeof o[k] === 'number') vol[k] = clamp01(o[k]); applyVol(); },
    update() { pump(); },
    prepare(id) { if (id === 'kyrie') { kyrie.prepare(); return; } const q = cueFor(id, level_(), stage_()); if (q && CUES[q]) { if (ctx) files.blob(CUES[q].file).catch(() => { }); return; } if (MUSIC[id] && want?.id !== id) { if (ctx) { const P = MUSIC[id]().end(); let n = 0; for (const e of P.ev) if (e.t < 12) bank.get(e.key, e.spec, 4 + n++ * 1e-5).users.add('t-prep'); recent = [...recent.slice(0, 2), 't-prep']; } else warm(MUSIC[id]()); } },
    /** AWE: the score falls to one held note for `sec` seconds, then returns. {voice:true} adds a far-off woman singing the Sun motto */
    hold(sec = 6, { voice = false } = {}) { if (ctx && ctx.state === 'running' && !ky.active) cue(heldNote(sec, voice), 4); },
    stopAll() { ky?.reset(0.3); music(null, { fade: 0.3 }); ambience(null); for (const s of stings.splice(0)) s.stop(0.2); },
    kyrie, ids: { music: [...Object.keys(MUSIC), ...Object.keys(CUES).map(k => 'mass_' + k)], stinger: Object.keys(STINGERS), sfx: Object.keys(SFX), ambience: Object.keys(AMBIENCE) },
    /** bench access for tests */ get bench() { return { ctx, desk, mass, ky, files, want }; },
    get state() { let mb = 0; for (const c of bank.map.values()) if (c.buf) mb += c.buf.length * c.buf.numberOfChannels * 4 / 1e6; return { ctx: ctx?.state || 'locked', time: ctx?.currentTime || 0, music: cur?.name || (mass?.id ? 'mass_' + mass.id : null), kyrie: kyrie.phase, waiting: next?.id || null, level, voices, sources: cur?.src.size || 0, clips: bank.map.size, queued: bank.q.length, mb: Math.round(mb), inline: bank.inline, workers: bank.workers.length }; },
  };
  on('footstep', e => { if (!e?.surface || !e.actor) return; if (e.hoof) { sfx(e.surface === 'water' ? 'step_water' : /stone|rock|wood|path/.test(e.surface) ? 'hoof_hard' : 'hoof_soft', { pos: e.actor.pos, vol: e.gait === 'walk' ? 0.55 : 1, rate: e.surface === 'wood' ? 0.8 : 1 }); return; } const id = 'step_' + e.surface; if (SFX[id]) sfx(id === 'step_rock' ? 'step_stone' : id, { pos: e.actor.pos, vol: e.actor === G.player ? 1 : 0.55 }); else sfx({ dirt: 'step_sand', rock: 'step_stone', path: 'step_stone', mud: 'step_sand' }[e.surface] || 'step_grass', { pos: e.actor.pos, vol: e.actor === G.player ? 0.9 : 0.5 }); });
  return api;
}
