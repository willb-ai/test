// MOZART, Mass in C minor K. 427 (live, 2011, CC0), cut to fit play. Files in assets/music, times in mass_cues.js (written by tools/music/cut.py).
// Long music streams through <audio> elements wired into the graph; only seams and the Kyrie's entries are short decoded buffers, so a loop or an
// entry is exact to the sample while minutes of music never sit in memory.
//   MassPlayer  one cue at a time: play, loop across a decoded seam, or end and rest like a movement in a church
//   Kyrie       the climax of Cajamarca. It follows the player: arm strike christe fall end
import { CUES, KYRIE } from './mass_cues.js';
const BASE = new URL('../../assets/music/', import.meta.url), href = f => new URL(f, BASE).href, clamp = (v, a, b) => v < a ? a : v > b ? b : v, real = () => performance.now() / 1000;
const LAG = 0.03; // an element reports itself about this far ahead of what the graph hears (measured in Chrome)
const SILENT = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
/** gain curve, equal power */
const ramp = (p, t, from, to, d) => { p.cancelScheduledValues(t); if (d <= 0.004) { p.setValueAtTime(to, t); return; } const n = 24, c = new Float32Array(n), up = to > from; for (let i = 0; i < n; i++) { const k = i / (n - 1), s = up ? Math.sin(k * Math.PI / 2) : 1 - Math.cos(k * Math.PI / 2); c[i] = from + (to - from) * s; } try { p.setValueCurveAtTime(c, t, d); } catch { p.setValueAtTime(to, t); } };

// ---------- files: compressed bytes only, kept while wanted
class Files {
  constructor() { this.blobs = new Map(); this.bad = new Set(); }
  blob(f) { let b = this.blobs.get(f); if (!b) { b = { url: null }; b.p = fetch(href(f)).then(r => { if (!r.ok) throw new Error(r.status + ' ' + f); return r.blob(); }).then(x => { if (this.blobs.get(f) === b) b.url = URL.createObjectURL(x.type.startsWith('audio') ? x : x.slice(0, x.size, 'audio/mpeg')); return b.url; }); b.p.catch(() => { this.bad.add(f); this.blobs.delete(f); }); this.blobs.set(f, b); } return b.p; }
  /** decode a short file. A tick near the start tells where the decoder put sample zero (MP3 padding differs between browsers). */
  async clip(ctx, f) {
    const r = await fetch(href(f)); if (!r.ok) throw new Error(r.status + ' ' + f); const a = await r.arrayBuffer(), b = await new Promise((ok, no) => { const p = ctx.decodeAudioData(a, ok, no); p?.then?.(ok, no); });
    const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.17 | 0); let k = 0, m = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > m) { m = v; k = i; } } return { b, zero: m > 0.05 ? k / b.sampleRate + KYRIE.tick : 0 };
  }
  keep(list) { for (const [f, b] of this.blobs) if (!list.includes(f)) { if (b.url) URL.revokeObjectURL(b.url); this.blobs.delete(f); } }
}
// ---------- a media element, wired once and reused for ever (so one gesture unlocks it)
class Deck {
  constructor(ctx, out) {
    this.ctx = ctx; const e = this.el = new Audio(); e.preload = 'auto'; e.preservesPitch = e.webkitPreservesPitch = e.mozPreservesPitch = false; this.g = ctx.createGain(); this.g.gain.value = 0; this.node = ctx.createMediaElementSource(e); this.node.connect(this.g); this.to(out); this.file = null; this.on = false; this.err = false;
    e.addEventListener('error', () => { if (this.file) { this.err = true; this.onerr?.(this); } });
  }
  to(out) { if (this.out === out) return; this.g.disconnect(); this.g.connect(out); this.out = out; }
  unlock() { if (this.file || this.open) return; const e = this.el; e.src = SILENT; const p = e.play(); p?.then(() => { this.open = true; if (!this.file) e.pause(); }, () => { }); }
  load(file, url) { this.stop(); this.file = file; this.err = false; this.el.src = url; this.el.load(); }
  seek(t) { this.want = t; try { this.el.currentTime = t; } catch { } }
  play() { this.on = true; this.held = false; const p = this.el.play(); p?.catch?.(e => { if (e?.name === 'NotAllowedError') this.blocked = true; }); return p; }
  get t() { return this.el.currentTime; }
  get live() { return this.on && !this.el.paused && this.el.readyState >= 3 && !this.el.seeking; }
  fade(to, d, at = this.ctx.currentTime) { const v = this.lvl ?? 0; this.lvl = to; ramp(this.g.gain, at, v, to, d); }
  stop(d = 0) { this.on = false; clearTimeout(this.tm); const e = this.el; if (d > 0) { this.fade(0, d); this.tm = setTimeout(() => e.pause(), d * 1000 + 60); } else { this.g.gain.cancelScheduledValues(0); this.g.gain.value = 0; this.lvl = 0; if (!e.paused) e.pause(); } e.playbackRate = this.rate || 1; }
  hold(b) { if (b) { if (this.on && !this.el.paused) { this.held = true; this.el.pause(); } } else if (this.held) { this.held = false; if (this.on) this.play(); } }
}
/** Pass the music from a decoded buffer to a deck playing the same bars: start it unheard, draw it level with the buffer by rate, then cross. */
class Relay {
  constructor(ctx, deck, src, g, pos, until, to, done) { Object.assign(this, { ctx, deck, src, g, pos, until, to, done }); this.ok = 0; this.state = 0; }
  tick() {
    const { ctx, deck } = this, t = ctx.currentTime, p = this.pos(t); if (this.state === 2) return true;
    if (this.state === 0) { if (!deck.el.seeking && deck.el.readyState >= 2 && p >= (deck.want ?? 0) - 0.06) { if (p - deck.want > 0.5) { deck.seek(p + 0.35); return false; } deck.play(); this.state = 1; } else if (t > this.until + 0.5) return this.finish(t); return false; }
    if (deck.live) { const e = deck.t - p - LAG; this.err = e; if (Math.abs(e) > 0.6) { deck.seek(p + 0.15); this.ok = 0; } else { deck.el.playbackRate = Math.abs(e) < 0.006 ? 1 : clamp(1 - e * 1.2, 0.9, 1.1); this.ok = Math.abs(e) < 0.01 ? this.ok + 1 : 0; } }
    if (this.ok > 2 || t > this.until - 0.35) return this.finish(t); return false;
  }
  finish(t) { this.state = 2; const d = 0.28; this.deck.el.playbackRate = this.deck.rate || 1; if (!this.deck.on) this.deck.play(); this.deck.fade(this.to, d, t); ramp(this.g.gain, t, this.to, 0, d); try { this.src.stop(t + d + 0.05); } catch { } this.done?.(this); return true; }
  drop(d = 0.05) { if (this.state === 2) return; this.state = 2; const t = this.ctx.currentTime, v = this.g.gain.value; ramp(this.g.gain, t, v, 0, d); try { this.src.stop(t + d + 0.05); } catch { } }
}
const spin = (ctx, clip, off, at, to, d = 0) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clip.b; g.gain.value = 0; s.connect(g); ramp(g.gain, at, 0, to, d); s.start(at, Math.max(0, clip.zero + off)); return { s, g }; };

// ---------- the movements
export class MassPlayer {
  constructor(ctx, out, files) {
    this.ctx = ctx; this.files = files; const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; }; this.in = g(1); this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.3; this.dyn = g(1); this.in.connect(this.lp).connect(this.dyn).connect(out); this.wet = g(0); this.dyn.connect(this.wet);
    this.decks = [new Deck(ctx, this.in), new Deck(ctx, this.in)]; for (const d of this.decks) d.onerr = () => { if (d !== this.a) return; const q = this.q; if (!q || d.el.src.startsWith('blob')) return this.fail(); this.stuck = true; this.started = false; this.files.blob(q.file).then(u => { if (this.q !== q || this.a !== d) return; d.load(q.file, u); if (q.start) d.seek(q.start); this.stuck = false; }, () => { if (this.q === q) this.fail(); }); }; /* a host without byte ranges or the right type: take the whole file */ this.clips = new Map(); this.id = null;
  }
  level(v, tau = 1.2) { this.v = v; this.dyn.gain.setTargetAtTime(0.6 + 0.4 * v, this.ctx.currentTime, tau); }
  /** 0 clean .. 1 gone bad: flatter, duller, further off. For the ransom */
  curdle(k) { this.sour = k = clamp(k || 0, 0, 1); const t = this.ctx.currentTime; this.lp.frequency.setTargetAtTime(20000 * Math.pow(0.16, k), t, 1.5); this.wet.gain.setTargetAtTime(0.55 * k, t, 1.5); for (const d of this.decks) { d.rate = 1 - 0.045 * k; d.el.playbackRate = d.rate; } }
  play(id, { fade = 2, gain = 1, curdle = 0, delay = 0, onfail } = {}) {
    const q = CUES[id]; if (!q || this.files.bad.has(q.file)) { onfail?.(); return false; } this.stop(fade); const d = this.decks.find(x => x !== this.old) || this.decks[0]; this.id = id; this.q = q; this.a = d; this.b = this.decks.find(x => x !== d); this.onfail = onfail; this.gain = gain; this.turns = 0; this.rest = null; this.cued = false; this.curdle(curdle); this.at = real() + delay; this.fadeIn = Math.min(fade, 4); this.started = false;
    const url = this.files.blobs.get(q.file)?.url; if (q.start && !url) { this.stuck = true; this.files.blob(q.file).then(u => { if (this.q !== q || this.a !== d) return; d.load(q.file, u); d.seek(q.start); this.stuck = false; }, () => { if (this.q === q) this.fail(); }); } else { this.stuck = false; d.load(q.file, url || href(q.file)); if (q.start) d.seek(q.start); } // a seek needs the whole file on hosts without byte ranges
    if (q.loop) this.seam(q); return true;
  }
  begin() { this.started = true; this.a.play(); this.a.lvl = 0; this.wait = true; }
  seam(q) { if (!this.clips.has(q.seam)) { this.clips.clear(); this.clips.set(q.seam, null); this.files.clip(this.ctx, q.seam).then(c => this.clips.has(q.seam) && this.clips.set(q.seam, c), () => { }); } }
  fail() { const f = this.onfail; console.warn('music file missing, using the synthesised score', this.q?.file); this.files.bad.add(this.q?.file); this.stop(0); f?.(); }
  stop(fade = 2) { this.relay?.drop(fade); this.relay = null; if (this.a) { this.a.stop(fade); this.old = this.a; } this.b && this.b.on && this.b.stop(fade); this.id = null; this.q = null; this.onfail = null; }
  hold(b) { for (const d of this.decks) d.hold(b); }
  kick() { for (const d of this.decks) if (d.blocked && d.on) { d.blocked = false; d.play(); } }
  tick() {
    const q = this.q, a = this.a; if (!q) return; const now = real(); if (!this.started) { if (now >= this.at && !this.stuck) this.begin(); return; }
    if (this.wait) { if (a.live) { this.wait = false; a.fade(this.gain * q.gain, this.fadeIn); } return; }
    if (this.relay) { if (this.relay.tick()) { const r = this.relay; this.relay = null; this.lastErr = r.err; this.a = r.deck; this.b = a; this.cued = false; } return; }
    if (q.loop) {
      const [ls, le] = q.loop, pre = q.pre, c = this.clips.get(q.seam);
      if (!this.cued && a.t > ls + 8) { this.cued = true; const b = this.b; this.files.blob(q.file).then(u => { if (this.q !== q || b !== this.b) return; if (b.file !== q.file || !b.el.src.startsWith('blob')) b.load(q.file, u); b.rate = a.rate; b.seek(ls + 1.9); }, () => { }); }
      const left = (le - pre - a.t) / (a.rate || 1);
      if (c && left < 0.35 && left > -0.3) { const t = this.ctx.currentTime + Math.max(0.01, left), lv = this.gain * q.gain, r = spin(this.ctx, c, Math.max(0, -left), t, lv, 0.1); r.s.playbackRate.value = a.rate || 1; r.g.connect(this.in); a.fade(0, 0.1, t); const o = a; setTimeout(() => { if (o !== this.a || this.relay) o.stop(0); }, 900); this.turns++; const rt = a.rate || 1, t0 = t, off = Math.max(0, -left); this.relay = new Relay(this.ctx, this.b, r.s, r.g, x => ls - pre + off + (x - t0) * rt, t + (pre + q.post) / rt, lv); return; }
      if (left <= -0.3 || a.el.ended) { this.turns++; a.seek(ls); if (a.el.paused) a.play(); } // no seam decoded: a plain jump
    } else if (a.el.ended && !this.rest) { a.on = false; this.rest = now + q.rest[0] + Math.random() * (q.rest[1] - q.rest[0]); this.turns++; }
    else if (this.rest && now > this.rest) { this.rest = null; a.seek(q.start || 0); a.play(); a.fade(this.gain * q.gain, 1); }
  }
  get pos() { return this.a?.t ?? 0; }
}

// ---------- THE KYRIE
const ORDER = { none: 0, hold: 1, choir: 2, christe: 3, fall: 4, over: 5 };
export class Kyrie {
  /** out: bus after the compressor. o: {allowed(), onphase(phase), fallback(play)} */
  constructor(ctx, out, files, o) { this.ctx = ctx; this.files = files; this.o = o; this.out = ctx.createGain(); this.out.gain.value = 1; this.out.connect(out); this.send = ctx.createGain(); this.send.gain.value = 0.16; this.out.connect(this.send); this.decks = []; this.phase = 'none'; this.heads = {}; this.relays = []; this.src = []; this.log = []; }
  wire(n = 3) { while (this.decks.length < n) { const d = new Deck(this.ctx, this.out); this.decks.push(d); } }
  /** fetch and decode ahead; safe to call often */
  prepare() {
    if (this.loading) return this.loading; this.wire(); const T = KYRIE.clips, get = k => this.files.clip(this.ctx, T[k].file).then(c => { this.heads[k] = c; }, e => { console.warn('kyrie', k, e.message); });
    const body = this.files.blob(KYRIE.body).then(u => { this.url = u; for (const d of this.decks) d.load(KYRIE.body, u); this.park(); }, e => { this.nobody = true; console.warn('kyrie body', e.message); });
    return this.loading = Promise.all([body, get('hold'), get('strike').then(() => get('christe')).then(() => get('fall')).then(() => get('loop'))]);
  }
  release() { this.loading = null; const u = this.files.blobs.get(KYRIE.body)?.url; if (u) setTimeout(() => URL.revokeObjectURL(u), 1000); this.files.blobs.delete(KYRIE.body); this.heads = {}; this.url = null; this.nobody = false; for (const d of this.decks) { d.stop(0); d.file = null; d.el.removeAttribute('src'); d.el.load(); } }
  get rank() { return ORDER[this.phase]; }
  get active() { const r = this.rank; return r > 0 && r < 5; }
  set(p) { if (this.phase === p) return; this.phase = p; this.log.push([p, this.ctx.currentTime]); this.o.onphase?.(p); }
  /** pre-seek the silent decks to the next places they may be needed */
  park() { if (!this.url) return; const E = KYRIE.entry, list = this.rank < 2 ? [E.strike, E.christe, E.fall] : this.rank === 2 ? [E.christe, E.fall] : this.rank === 3 ? [E.fall] : []; const free = this.decks.filter(d => !d.on && !d.res); list.forEach((s, i) => { const d = free[i]; if (d && d.spot !== s) { d.spot = s; d.seek(s + 2.2); } }); }
  // everything sounding now goes, quickly; its hall rings on through the send
  cut(d, at = this.ctx.currentTime) { for (const q of this.src) { const g = q.g.gain; g.cancelScheduledValues(at); g.setValueAtTime(q.lv, at); g.linearRampToValueAtTime(0, at + d); try { q.s.stop(at + d + 0.05); } catch { } } this.src = []; for (const r of this.relays) { r.state = 2; r.deck.stop(0); r.deck.spot = null; r.deck.res = false; } this.relays = []; const k = this.cur; if (k) { k.g.gain.cancelScheduledValues(at); k.g.gain.setValueAtTime(k.lvl ?? 1, at); k.g.gain.linearRampToValueAtTime(0, at + d); k.lvl = 0; k.on = false; k.spot = null; clearTimeout(k.tm); k.tm = setTimeout(() => k.el.pause(), (at - this.ctx.currentTime + d) * 1000 + 40); } this.cur = null; }
  add(clip, off, at, lv, d = 0) { const r = spin(this.ctx, clip, off, at, lv, d); r.g.connect(this.out); r.lv = lv; r.at = at; r.off = off; this.src.push(r); r.s.onended = () => { this.src = this.src.filter(x => x !== r); r.g.disconnect(); }; return r; }
  /** play movement time `m` at ctx time `at` from decoded clip k, then hand over to a deck */
  enter(k, at, cut, fade = 0.005) {
    const C = KYRIE.clips[k], h = this.heads[k]; this.cut(cut, at); const deck = this.decks.filter(d => !d.on && !d.res).sort((a, b) => (b.spot === C.at) - (a.spot === C.at))[0] || this.decks[0]; if (deck.spot !== C.at) { deck.stop(0); deck.spot = C.at; deck.seek(C.at + 2.2); } clearTimeout(deck.tm);
    if (!h) { if (this.nobody || deck.err || !this.url) return this.lost(); deck.seek(C.at); deck.lvl = 0; deck.play(); deck.fade(1, 0.03, at); this.cur = deck; this.base = null; return true; } // not decoded yet: the element alone, a little late
    const r = this.add(h, 0, at, 1, fade); this.pos = t => C.at + (t - at); this.base = { k, at }; if (this.nobody) return true; deck.res = true;
    const R = new Relay(this.ctx, deck, r.s, r.g, this.pos, at + C.len, 1, x => { this.cur = deck; deck.res = false; deck.spot = null; this.lastErr = x.err; this.src = this.src.filter(q => q !== r); this.relays = this.relays.filter(q => q !== x); this.base = null; this.park(); }); this.relays.push(R); return true;
  }
  lost() { if (this.missing) return true; this.o.fallback?.(true); this.missing = true; return true; }
  // ---- the five calls
  arm() {
    if (!this.o.allowed()) return false; if (this.active) return true; this.reset(); this.prepare(); this.set('hold'); this.last = null; this.tick(); return true;
  }
  /** optional: "the gun goes in `sec` seconds". Turns the strings into their last bar so that it ends on the gun. */
  ready(sec = KYRIE.bar6) { if (this.phase !== 'hold' || !this.heads.hold) return false; const C = KYRIE.clips.hold, t = this.ctx.currentTime, L = KYRIE.bar6, off = Math.max(0, L - sec), at = t + Math.max(0.02, sec - L); this.cut(0.16, at); this.add(this.heads.hold, C.bar + off, at, 1, 0.1); this.last = this.add(this.heads.hold, C.loop[0], at + L - off, 1, 0.02); this.loopSrc(this.last); return true; }
  loopSrc(r) { const C = KYRIE.clips.hold, z = this.heads.hold.zero; r.s.loop = true; r.s.loopStart = z + C.loop[0]; r.s.loopEnd = z + C.loop[1]; }
  /** the guns. The choir's first note leaves the speakers with the next audio block, whatever the strings are doing */
  strike() {
    if (!this.o.allowed()) return false; if (this.rank >= 2 && this.rank < 5) return true; if (this.rank === 5) this.reset(); this.prepare(); const t = this.ctx.currentTime + 0.008; this.struck = t; this.set('choir'); this.turns = 0; if (!this.heads.strike && !this.url && !this.nobody) { this.pend = { k: 'strike', by: real() + 2.5 }; return true; } this.enter('strike', t, 0.05); return true;
  }
  /** he breaks for the litter: on the next beat the choir gives way to the bar before the soprano */
  christe() {
    if (!this.o.allowed() || this.rank >= 3) return this.active; if (this.rank < 2) this.prepare(); const t = this.ctx.currentTime, p = this.where(t); let w = 0.01; if (this.rank === 2 && p != null) { const b = KYRIE.beats.find(x => x > p + 0.03); if (b && b - p < 1.2) w = b - p; } this.set('christe'); this.turns = 0; if (!this.heads.christe && !this.url && !this.nobody) { this.pend = { k: 'christe', by: real() + 2.5 }; return true; } this.pend = null; this.enter('christe', t + w, 0.5, 0.25); return true;
  }
  /** the litter goes: the Kyrie returns on the instant */
  fall() { if (!this.o.allowed() || this.rank >= 4) return this.active; if (this.rank < 2) this.prepare(); this.set('fall'); if (!this.heads.fall && !this.url && !this.nobody) { this.pend = { k: 'fall', by: real() + 2.5 }; return true; } this.pend = null; this.enter('fall', this.ctx.currentTime + 0.008, 0.22); return true; }
  /** silence. The hall rings for a couple of seconds after it */
  end({ fade = 0.45 } = {}) { this.pend = null; if (!this.active) return false; this.cut(Math.max(0.03, fade)); this.set('over'); if (this.missing) { this.missing = false; this.o.fallback?.(false); } return true; }
  /** forget everything (retry, another level) */
  reset(fade = 0.3) { this.end({ fade }); this.phase = 'none'; this.turns = 0; this.pend = null; this.park(); }
  where(t = this.ctx.currentTime) { if (this.phase === 'hold') return null; if (this.base && this.pos) return this.pos(t); return this.cur ? this.cur.t : null; }
  hold(b) { // pause: buffers and elements stop together and take up where they were
    if (b === !!this.held) return; const t = this.ctx.currentTime; if (!this.active) { this.held = null; return; }
    if (b) { const p = this.where(t), h = this.phase === 'hold' ? this.holdPos(t) : null; this.cut(0.18); this.held = { p, h }; } else { const { p, h } = this.held; this.held = null; if (this.phase === 'hold') { if (this.heads.hold) this.startHold(h ?? KYRIE.clips.hold.loop[0], 0.4); return; } if (p == null) return; const d = this.decks.find(x => !x.on && !x.res) || this.decks[0]; d.stop(0); d.spot = null; d.seek(p); d.lvl = 0; d.play(); d.fade(1, 0.5); this.cur = d; this.base = null; }
  }
  holdPos(t) { const C = KYRIE.clips.hold, r = this.last; if (!r) return null; const [a, b] = C.loop; let x = r.off + (t - r.at); while (x > b) x -= b - a; return Math.max(a, x); }
  startHold(off, d) { const at = this.ctx.currentTime + 0.02, r = this.last = this.add(this.heads.hold, off, at, 1, d); this.loopSrc(r); }
  tick() {
    if (!this.active || this.held) return; if (this.phase === 'hold') { if (!this.last && this.heads.hold) this.startHold(0, 0.05); return; }
    if (this.pend) { if (this.heads[this.pend.k] || this.url) { const k = this.pend.k; this.pend = null; this.enter(k, this.ctx.currentTime + 0.01, 0.05); } else if (this.nobody || real() > this.pend.by) { this.pend = null; this.lost(); } return; }
    for (const r of [...this.relays]) r.tick(); const p = this.where(); if (p == null) return; const E = KYRIE.entry, [ls, le] = KYRIE.loop;
    // left alone, the movement runs by itself: choir, soprano, and after two turns of her verse the return and the close
    if (this.phase === 'choir' && p > E.christe + 1) { this.set('christe'); this.park(); }
    if (this.phase === 'christe') { const left = le - KYRIE.clips.loop.pre - p; if (this.turns < KYRIE.turns && this.cur && this.heads.loop && left < 0.3 && left > -0.2) { this.turns++; const at = this.ctx.currentTime + Math.max(0.01, left), C = KYRIE.clips.loop, deck = this.decks.find(d => !d.on && !d.res && d !== this.cur) || this.decks.find(d => d !== this.cur); this.cut(0.1, at); deck.spot = null; deck.res = true; deck.seek(ls + 2); const r = this.add(this.heads.loop, 0, at, 1, 0.1); this.pos = t => ls - C.pre + (t - at); this.base = { k: 'loop', at }; this.relays.push(new Relay(this.ctx, deck, r.s, r.g, this.pos, at + C.len, 1, x => { this.cur = deck; deck.res = false; this.base = null; this.src = this.src.filter(q => q !== r); this.relays = this.relays.filter(q => q !== x); this.park(); })); } else if (p > E.fall + 1) this.set('fall'); }
    if (this.phase === 'fall' && this.cur && (this.cur.el.ended || p > KYRIE.close)) { this.cut(0.1); this.set('over'); }
  }
}
export { Files, CUES, KYRIE };
