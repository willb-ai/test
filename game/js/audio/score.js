// THE SCORE.
// Two mottos, one the mirror of the other, run through everything:
//   the Cross   A G A D   the "Sal-ve" of the solemn Salve Regina (the same la-sol-la-re Josquin built a whole motet on). It falls.
//   the Sun     D E D A   its exact inversion. It rises. In "ransom" the two are sounded together and fit.
// THEME_A (the company, "Non nobis") grows out of the first, THEME_B (Atahualpa) out of the second, ROAD and FAREWELL belong to the land.
// Research rule kept: in war the Inca side has drums, conch and voices only; flutes are for longing and distance.
import { midi, parseChant } from './voice.js';
import { rng } from './dsp.js';

const CUTS = { base: [-1, 0], low: [0.08, 0.3], mid: [0.32, 0.55], high: [0.6, 0.85] };
export const LAYERS = CUTS;
const TRIM = { drone: 0.34, colossus: 1.25, pluck: 1.55, recorder: 0.62, solo: 0.72, bell: 1.45, conch: 1.5, seeds: 1.4, stomp: 1.3 }; // bench balance between instruments
const num = s => s.includes('/') ? s.split('/').reduce((a, b) => a / b) : +s;

export class Piece {
  constructor(o) { Object.assign(this, { bpm: 60, bar: 4, bars: 16, loop: true, room: 'cathedral', wet: 1, gain: 1, i0: 0.6, human: 1 }, o); this.ev = []; this.b = 60 / this.bpm; this.r = rng(this.seed || this.bpm * 7 + this.bars); this.dur = this.bars * this.bar * this.b; }
  at(bar) { return bar * this.bar * this.b; }
  push(t, spec, layer, g, pan, send) { this.ev.push({ t: Math.max(0, t), spec, layer, g: g * (TRIM[spec.k] || 1), pan: pan || 0, send: send ?? 0.4 }); }
  // "A4:2 (C5)B4:1 /D5:1 G4:2~ r:1 , ..."  (x) grace, / scoop, ~ trill, ! louder, ? softer
  notes(str, tr = 0) {
    const out = []; let t = 0, d = 1; for (const tok of str.trim().split(/\s+/)) {
      if (tok === '|') continue; if (tok === ',') { out.push(null); continue; }
      const m = /^(\/)?(?:\((.+?)\))?(.+?)(?::([\d./]+))?([~!?]*)$/.exec(tok); if (m[4]) d = num(m[4]);
      if (m[3] === 'r') out.push(null); else out.push({ t, d, ms: m[3].split('+').map(x => midi(x) + tr), v: m[5].includes('!') ? 1.15 : m[5].includes('?') ? 0.65 : 0.88, scoop: !!m[1], grace: m[2] ? midi(m[2]) + tr : undefined, trill: m[5].includes('~') }); t += d;
    } return out;
  }
  // a sung or blown line: legato inside each phrase, a breath between
  line(k, layer, bar, str, { g = 0.3, pan = 0, send, tr = 0, p = 3, soft = 0.5, seed = 1 } = {}) {
    const ns = this.notes(str, tr); let cur = [], i = 0; const flush = () => { if (!cur.length) return; const t0 = cur[0].t, n = cur.map(q => ({ t: +((q.t - t0) * this.b).toFixed(4), d: +(q.d * this.b).toFixed(4), m: q.ms[0], v: q.v, ...(q.scoop && { scoop: true }), ...(q.grace != null && { grace: q.grace }), ...(q.trill && { trill: true }) })); this.push(this.at(bar) + t0 * this.b, k === 'viol' || k === 'brass' || k === 'organ' ? { k, v: [n], p, soft, seed: seed + i } : k === 'conch' ? { k, n, p, seed: seed + i } : { k, n, seed: seed + i }, layer, g, pan, send); i++; cur = []; };
    for (const q of ns) q ? cur.push(q) : flush(); flush(); return this;
  }
  // block harmony as voice-led parts: every chord needs the same number of notes inside a ';' group
  pad(k, layer, bar, str, { g = 0.25, pan = 0, send, tr = 0, p = 2, soft = 0.8, seed = 5 } = {}) {
    let off = 0; for (const grp of str.split(';')) { const ns = this.notes(grp, tr), end = ns.reduce((a, q) => q ? Math.max(a, q.t + q.d) : a, 0), first = ns.find(Boolean), v = first.ms.map((_, i) => { const o = []; for (const q of ns) if (q) { const m = q.ms[i] ?? q.ms[q.ms.length - 1], l = o[o.length - 1]; if (l && l.m === m && k === 'viol') l.d = +((q.t + q.d) * this.b - l.t).toFixed(4); else o.push({ t: +(q.t * this.b).toFixed(4), d: +(q.d * this.b).toFixed(4), m, v: q.v }); } return o; }); this.push(this.at(bar) + off * this.b, { k, v, p, soft, seed }, layer, g, pan, send); off += end; } return this;
  }
  pluck(layer, bar, str, { g = 0.3, pan = -0.1, send, tr = 0, v = 0.55, strum = 0.028 } = {}) { for (const q of this.notes(str, tr)) if (q) q.ms.forEach((m, i) => this.push(this.at(bar) + q.t * this.b + i * strum + (this.r() - 0.5) * 0.014 * this.human, { k: 'pluck', m, v: Math.round((v * q.v + this.r() * 0.08) * 5) / 5, seed: 1 + (this.r() * 2 | 0) }, layer, g * q.v * (0.92 + this.r() * 0.16), pan, send)); return this; }
  chant(layer, bar, str, { g = 0.4, pan = 0, send, tr = 0, u = 0.5, type = 'tenor', n = 10, effort = 0.5, below = 0, width = 1, seed = 1, breath, loose, cons } = {}) { const c = parseChant(str, u * this.b, tr); c.phrases.forEach((ph, i) => this.push(this.at(bar) + ph.t - 0.06, { k: 'choir', ph: { notes: ph.notes, syl: ph.syl }, o: { type, n, effort, below, width, seed: seed + i, breath, loose, cons } }, layer, g, pan, send)); return this; }
  solo(layer, bar, str, { g = 0.4, pan = 0, send, tr = 0, u = 0.5, type = 'alto', effort = 0.5, breath = 0.1, seed = 1, c } = {}) { const q = parseChant(str, u * this.b, tr); q.phrases.forEach((ph, i) => this.push(this.at(bar) + ph.t - 0.04, { k: 'solo', ph: { notes: ph.notes, syl: ph.syl }, o: { type, effort, breath, seed: seed + i, c } }, layer, g, pan, send)); return this; }
  // patterns: X accent, x stroke, - ghost, . rest
  beat(layer, bar, kind, pat, { step = 0.5, rep = 1, g = 0.4, pan = 0, send, fill } = {}) {
    const s = pat.replace(/[\s|]/g, ''), L = s.length * step * this.b; for (let q = 0; q < rep; q++) { const u = fill && q % fill[1] === fill[1] - 1 ? fill[0].replace(/[\s|]/g, '') : s; for (let i = 0; i < u.length; i++) { const c = u[i]; if (c === '.') continue; const v = c === 'X' ? 1 : c === 'x' ? 0.7 : 0.4, sp = { ...kind, v: kind.k === 'mass' || kind.k === 'drum' || kind.k === 'seeds' || kind.k === 'colossus' ? v : undefined, seed: 1 + (this.r() * 3 | 0) }; this.push(this.at(bar) + q * L + i * step * this.b + (this.r() - 0.5) * 0.012 * this.human, sp, layer, (kind.size < 0.3 ? 1.9 : 1) * g * (c === 'X' ? 1.25 : c === 'x' ? 0.72 : 0.34) * (0.93 + this.r() * 0.14), pan, send ?? (this.bpm > 100 ? 0.14 : 0.35)); } } return this;
  }
  hit(layer, bar, { g = 0.8, send = 0.5, v = 1 } = {}) { [].concat(bar).forEach((b, i) => this.push(this.at(b), { k: 'colossus', seed: 1 + i % 3, v }, layer, g, 0, send)); return this; }
  bell(layer, bar, m, { g = 0.25, kind = 'church', pan = 0, send = 0.6 } = {}) { [].concat(bar).forEach(b => this.push(this.at(b), { k: 'bell', m: midi(m), kind, seed: 1, v: 0.8 }, layer, g, pan, send)); return this; }
  drone(layer, bar, ns, bars, { g = 0.4, grit = 0.35, air = 0.08, send = 0.15, fade = 3 } = {}) { const seg = this.bar * this.b * 4; let t = this.at(bar), left = bars * this.bar * this.b, i = 0; while (left > 0.1) { const d = Math.min(left, seg < 9 ? seg * 2 : seg); this.push(t, { k: 'drone', m: ns.split('+').map(midi), d: +d.toFixed(3), fade, grit, air, seed: 1 + i++ % 2 }, layer, g, 0, send); t += d; left -= d; } return this; }
  end() { const keys = new Map(); this.ev.sort((a, b) => a.t - b.t); for (const e of this.ev) { e.key = JSON.stringify(e.spec); keys.set(e.key, e.spec); } this.specs = keys; return this; }
}

const WANKAR = { k: 'mass', size: 0.9, p: 6 }, WAR = { k: 'mass', size: 0.62, p: 6 }, ONE = { k: 'drum', size: 0.8 }, TINYA = { k: 'drum', size: 0.12 }, TINYAS = { k: 'mass', size: 0.16, p: 4 }, SEED = { k: 'seeds', len: 0.12 }, RIM = { k: 'drum', size: 0.4, rim: 1 }, STOMP = { k: 'stomp' };

// ---- themes (all in D; transpose with tr)
const THEME_A = 'A3:2 G3:1 A3:1 | D3:4 | A3:2 C4:1 B3:1 | A3:4 | , D4:2 C4:1 A3:1 | G3:2 A3:1 F3:1 | E3:1 F3:1 G3:1 E3:1 | D3:4';
const HARM_A = 'D2+A2+D3+F3:4 | Bb1+F2+D3+F3:4 | F2+C3+F3+A3:3 G2+D3+G3+B3:1 | D2+A2+D3+F3:4 ; Bb1+F2+D3+F3:3 F2+C3+F3+A3:1 | C2+G2+C3+E3:2 F2+C3+F3+A3:2 | C2+G2+C3+G3:2 A1+E2+C#3+E3:2 | D2+A2+D3+F3:4';
const BASS_A = 'D2:4 | Bb1:4 | F2:3 G2:1 | D2:4 | Bb1:3 F2:1 | C2:2 F2:2 | C2:2 A1:2 | D2:4';
const NON_NOBIS = 'Non:A3*4 no:G3*2 bis:A3*2 Do:D3*6 mi:D3*2 ne:A3*4 non:C4*2 no:B3*2 bis:A3*7 , Sed:D4*4 no:C4*2 mi:A3*2 ni:G3*4 tu:A3*2 o:F3*2 da:E3*2 glo:F3*2.G3*2 ri:E3*2 am:D3*7';
const THEME_B = 'D4:2 E4:1 D4:1 | A4:4 | G4:1 A4:1 C5:2 | A4:3.5 r:.5 | D5:2 C5:1 A4:1 | G4:1 A4:1 E4:2 | G4:1 E4:1 D4:1 C4:1 | D4:4';
const HARM_B = 'D2+A2+D3:4 | D2+A2+D3:4 | C2+G2+C3:4 | A1+E2+A2:4 ; F2+C3+F3:4 | C2+G2+C3:4 | G1+D2+G2:4 | D2+A2+D3:4';
const ROAD = ['E5:1.5 (D5)D5:.5 C5:1 D5:1 | A4:4', 'C5:1 D5:1 /E5:1 G5:1 | E5:4', '/A5:2 G5:1 E5:1 | D5:1 E5:.5 D5:.5 C5:2', 'A4:1 C5:.5 D5:.5 C5:1 G4:1 | A4:4'];
const FAREWELL = 'E5:3 (G5)F5:.5 E5:.5 | D5:2 C5:2 | D5:2.5 E5:.5 D5:.5 C5:.5 | B4:3.5 r:.5 | C5:2 E5:1 /A5:1 | (B5)A5:1.5 G5:.5 E5:2 | F5:1 E5:1 D5:1 B4:1 | A4:4';
const FARE_H = 'A2+E3+A3+C4:4 | F2+C3+A3+C4:4 | D2+D3+A3+F4:4 | E2+B2+G#3+E4:4 ; A2+E3+A3+C4:4 | C3+E3+G3+C4:4 | D2+D3+A3+D4:2 E2+B2+G#3+D4:2 | A2+E3+A3+C4:4';
const DIES = 'Di:F3 es:E3 i:F3 rae:D3 di:E3 es:C3 il:D3 la:D3'; // the true incipit, then our own continuation
const riff = (r, t, f) => `${r}:.5 ${r}:.5 ${t}:.5 ${r}:.5 ${r}:.5 ${f}:.5 ${t}:.5 ${r}:.5`, half = (a, b, c, d, e, f) => `${a}:.5 ${a}:.5 ${b}:.5 ${c}:.5 ${d}:.5 ${d}:.5 ${e}:.5 ${f}:.5`;
const split3 = 'A3:1.5 G3:1.5 A3:1 | D3:3.5 r:.5 | A3:1.5 C4:1.5 B3:1 | A3:3.5 r:.5 | D4:1.5 C4:1.5 A3:1 | G3:1.5 A3:1.5 F3:1 | E3:1.5 F3:1.5 G3:.5 E3:.5 | D3:3.5 r:.5'; // Theme A marching in 3+3+2

export const MUSIC = {
  // Title: a voice across a desert, a fleet of men answering, the theme, then the emptiness again.
  title() {
    const p = new Piece({ bpm: 66, bars: 34, i0: 1, room: 'cathedral' });
    p.drone('base', 0, 'D1+D2+A2', 34, { g: 0.34, grit: 0.45 }).hit('base', [0, 4], { g: 0.62 });
    p.solo('base', 1, 'a:D4*4 a:E4*2 a:D4*2 a:A4*8 , a:G4.A4 a:C5*3 a:A4*6', { g: 0.34, send: 0.9 });
    p.chant('base', 5, 'Sal:A3*4 ve:G3*2.A3*2.D3*7 , Re:A3*2 gi:C4*2.B3*2 na:A3*8', { g: 0.4, below: 0.4, n: 14, effort: 0.35 });
    p.hit('base', [9, 13], { g: 0.55 }).line('viol', 'base', 9, THEME_A, { g: 0.34, p: 4 }).pad('viol', 'base', 9, HARM_A, { g: 0.3, seed: 9 }).beat('base', 9, ONE, 'X.....x.|X..x..x.', { rep: 4, g: 0.24 });
    p.pluck('base', 9, 'D3:1 A3:1 D4:1 F4:1 | Bb2:1 F3:1 D4:1 F4:1 | F3:1 C4:1 G3:1 D4:1 | D3:1 A3:1 F4:2 | Bb2:1 F3:1 D4:1 F4:1 | C3:1 G3:1 F3:1 C4:1 | C3:1 G3:1 A2:1 E3:1 | D3:1 A3:1 D4:2', { g: 0.2 });
    p.hit('base', [17, 19, 21, 23, 24.5], { g: 0.72 }).line('brass', 'base', 17, THEME_A, { g: 0.34, p: 4 }).line('brass', 'base', 17, BASS_A, { g: 0.24, p: 2, seed: 8 }).pad('viol', 'base', 17, HARM_A, { g: 0.34, tr: 12, seed: 4 }).chant('base', 17, NON_NOBIS, { g: 0.42, below: 0.35, n: 16, effort: 0.8 });
    p.bell('base', [17, 21, 25], 'D4', { g: 0.24 }).beat('base', 17, WAR, 'X..x..x.|X..x..xx', { rep: 4, g: 0.3 });
    p.hit('base', 25, { g: 0.8 }).line('quena', 'base', 27, 'r:1 D5:2 E5:1 D5:1 /A5:5 r:2 G5:1 E5:1 D5:6', { g: 0.2, send: 1 }).chant('base', 30, 'Sal:A3*4 ve:G3*2.A3*2.D3*9', { g: 0.24, n: 8, effort: 0.25, type: 'bass' });
    return p;
  },
  menu() {
    const p = new Piece({ bpm: 63, bars: 20, gain: 1.35, room: 'chamber', i0: 0.5 });
    p.pluck('base', 0, 'D3+A3:1 D4:1 G3:1 A3:1 | D3:1 A3:1 D4:1 F4:1 | F3+A3:2 G3+C4:1 B3:1 | D3+A3:1 D4:1 E4:1 F4:1 | Bb2+D4:2 C4:1 A3:1 | C3+G3:2 F3+A3:1 F3:1 | C3+E3:1 F3:1 A2+G3:1 E3:1 | D3:1 A3:1 D4:2', { g: 0.34, send: 0.5 });
    p.pluck('base', 8, 'D3+D4:2 E4:1 D4:1 | F3:1 C4:1 A4:2 | C3+G4:1 A4:1 C5:2 | A2+A4:1 E4:1 C4:1 E3:1 | F3+D5:2 C5:1 A4:1 | C3+G4:1 A4:1 E4:2 | G2+G4:1 E4:1 D4:1 C4:1 | D3+D4:1 A3:1 D3:2', { g: 0.32, send: 0.5 });
    p.pad('viol', 'low', 0, HARM_A, { g: 0.16 }).pad('viol', 'low', 8, HARM_B, { g: 0.16 }).drone('base', 0, 'D2+A2', 20, { g: 0.14, grit: 0.15 }).pluck('base', 17, 'A3:1 G3:1 A3:1 D3:3', { g: 0.24, send: 0.8 }); return p;
  },
  // Isla del Gallo: hunger. The motto keeps breaking off before its last note; only at the very end does it fall home.
  beach() {
    const p = new Piece({ bpm: 52, bars: 24, room: 'canyon', i0: 0.45 });
    p.drone('base', 0, 'D1+A1+D2', 24, { g: 0.3, grit: 0.5, air: 0.2 }).pluck('base', 0, 'r:2 D3:1 A3:5 | A3:1 G3:1 A3:6 | r:8 | D3:1 A3:1 C4:6 | A3:1 G3:1 A3:6', { g: 0.3, send: 0.7 });
    p.pad('viol', 'base', 6, 'D2+A2+F3:8 | F1+C2+F2:8 ; G1+D2+Bb2:4 A1+E2+A2:12', { g: 0.24 }).line('viol', 'low', 8, 'A3:2 G3:1 A3:5 , C4:2 Bb3:1 G3:1 A3:4', { g: 0.26, p: 2, soft: 0.7 });
    p.solo('low', 14, 'u:D4*6 u:C4*2 a:A3*6 , u:F4*3 u:E4 u:D4*4 a:E4*8', { g: 0.24, send: 1, breath: 0.16 }).pad('viol', 'base', 14, 'D2+A2+F3:8 | C2+G2+E3:8 ; Bb1+F2+D3:8 | A1+E2+C#3:8', { g: 0.24, seed: 7 });
    p.pluck('base', 14, 'D3:1 A3:3 | r:4 | C3:1 G3:3 | r:4 | Bb2:1 F3:3 | r:4 | A2:1 E3:3', { g: 0.24, send: 0.7 }).beat('mid', 0, ONE, 'x.......|......-.', { rep: 12, g: 0.3, send: 0.7 }).beat('high', 0, WAR, 'X..x..x.', { rep: 24, g: 0.28 }).line('brass', 'high', 14, 'A3:4 G3:2 A3:2 D3:7', { g: 0.24, p: 3 });
    p.pluck('base', 22, 'A3:1.5 G3:1 A3:1.5 D3:4', { g: 0.34, send: 0.8 }); return p;
  },
  // Puna: first full battle. Theme A itself marches in 3+3+2.
  battle_puna() {
    const p = new Piece({ bpm: 132, bars: 32, room: 'canyon', wet: 0.6, i0: 0.75 }), E = 2;
    p.beat('base', 0, WANKAR, 'X..x..x.|X..x..xx', { rep: 16, g: 0.44, fill: ['X..x..x.|XxxXxxXx', 4] }).beat('low', 0, TINYAS, 'x-xx-xx-', { rep: 32, g: 0.16, pan: 0.3 }).beat('mid', 0, SEED, 'x.x.x.x.', { rep: 32, g: 0.12, pan: -0.4 }).drone('base', 0, 'E1+E2', 32, { g: 0.18, grit: 0.7 });
    const e = riff('E2', 'G2', 'B2'), ef = riff('E2', 'F2', 'G2'), c = riff('C2', 'G2', 'E2'), d = riff('D2', 'A2', 'F#2'), run = [e, e, c, d].join(' | '), th = [e, c, half('G2', 'B2', 'D3', 'A2', 'C#3', 'E3'), e].join(' | '), th2 = [c, half('D2', 'A2', 'F#2', 'G2', 'B2', 'D3'), half('D2', 'F#2', 'A2', 'B1', 'D#2', 'F#2'), e].join(' | ');
    [[0, [e, ef, e, ef].join(' | ')], [4, run], [8, th], [12, th2], [16, [e, ef, e, ef].join(' | ')], [20, run], [24, th], [28, th2]].forEach(([b, q]) => p.line('viol', 'low', b, q, { g: 0.3, p: 3, soft: 0, send: 0.2 }));
    p.line('conch', 'base', 4, 'B3:3 E4:5', { g: 0.3, p: 3, send: 0.9 }).line('conch', 'base', 20, 'E4:2 B3:6', { g: 0.3, p: 3, send: 0.9 });
    p.line('brass', 'mid', 8, split3, { tr: E, g: 0.34, p: 4 }).line('brass', 'high', 8, split3, { tr: E + 12, g: 0.2, p: 3, seed: 6 }).chant('high', 8, 'Ex:A3*3 sur:G3*3 ge:A3*2 Do:D3*4 mi:D3*2 ne:D3*2 , /-1 ex:A3*3 sur:C4*3 ge:B3*2 De:A3*4 us:A3*3', { tr: E, g: 0.34, n: 12, below: 0.4, effort: 0.9 });
    p.chant('mid', 18, 'ha:E3*2! /4 ha:E3*2! /8 ha:G3*2! /2 ha:E3*2!', { g: 0.4, n: 14, below: 0.5, effort: 1, type: 'tenor' }).hit('mid', [0, 8, 16, 24], { g: 0.6, send: 0.3 });
    p.line('brass', 'mid', 24, split3, { tr: E, g: 0.34, p: 5, seed: 3 }).line('brass', 'mid', 24, split3, { tr: E + 12, g: 0.18, p: 3, seed: 7 }).chant('mid', 24, 'De:A3*3 us:G3*3 in:A3*2 ad:D3*4 iu:D3*3 , to:A3*3 ri:C4*3 um:B3*2 me:A3*4 um:A3*3 , in:D4*3 ten:C4*3 de:A3*2 Do:G3*3 mi:A3*3 ne:F3*2 , /-1 in:E3*3 ten:F3*3 de:G3.E3 a:D3*6', { tr: E, g: 0.34, n: 12, below: 0.4, effort: 0.85 }); return p;
  },
  // The Inca road. Mostly air. The tune arrives like weather, and the valley hands it back.
  sierra_explore() {
    const p = new Piece({ bpm: 58, bars: 56, gain: 1.12, room: 'canyon', i0: 0.4 });
    p.pluck('base', 0, 'A2:1 E3:1 B3:2 | r:3 C4:1 | E4:4 | r:4 | F2:1 C3:1 A3:2 | r:2 G3:1 A3:1 | E4:4 | r:4', { g: 0.3, send: 0.7, v: 0.45 });
    ROAD.forEach((s, i) => p.line('quena', 'base', 8 + i * 3, s, { g: 0.16, send: 0.9, pan: 0.15, seed: 3 })); // each phrase, then a bar of sky
    p.pluck('base', 8, 'F2:1 C3:1 A3:2 | A2:1 E3:3 | r:3 E4:1 | C3:1 G3:1 E4:2 | A2:1 E3:1 C4:2 | r:4 | F2:1 C3:1 A3:2 | G2:1 D3:1 A2:1 E3:1 | r:2 B3:1 G3:1 | F2:1 C3:1 A3:1 G2:1 | A2:1 E3:1 A3:1 C4:1 | E4:4', { g: 0.26, send: 0.7, v: 0.45 });
    p.drone('low', 4, 'A1+E2', 16, { g: 0.13, grit: 0.15, air: 0.15 }).pad('viol', 'low', 8, 'F2+C3+A3:4 | A2+E3+C4:8 ; C3+G3+E4:4 | A2+E3+C4:8 ; F2+C3+A3:4 | G2+D3+B3:2 A2+E3+C4:6 ; F2+C3+A3:3 G2+D3+B3:1 | A2+E3+C4:8', { g: 0.15, soft: 1 });
    p.line('antara', 'base', 22, 'A4:.5 r:.5 C5:.5 r:.5 D5:.5 r:.5 E5:1.5 r:5.5 D5:.5 r:.5 C5:.5 r:.5 A4:1.5', { g: 0.085, pan: -0.5, send: 1.1 }).line('antara', 'base', 22, 'r:.5 G4:.5 r:.5 A4:.5 r:.5 C5:.5 r:1.5 E5:1.5 r:4.5 E5:.5 r:.5 D5:.5 r:.5 G4:.5 A4:1.5', { g: 0.07, pan: 0.55, send: 1.2, seed: 5 });
    p.pluck('base', 27, 'D3:1 A3:1 F4:2 | r:4 | C3:1 G3:1 E4:2 | r:3 D4:1 | Bb2:1 F3:1 D4:2 | r:2 C4:1 A3:1 | E3:1 B3:1 E4:2 | r:4', { g: 0.28, send: 0.7, v: 0.45 }).pad('viol', 'low', 27, 'D2+A2+F3+A3:8 | C2+G2+E3+G3:8 ; Bb1+F2+D3+F3:8 | E2+B2+E3+G#3:8', { g: 0.16, soft: 1 });
    p.line('quena', 'base', 36, 'E5:1.5 (D5)D5:.5 C5:1 D5:1 | A4:3 r:1 | C5:1 D5:1 /E5:1 G5:1 | E5:3 r:1 | /A5:2 (C6)B5:.5 A5:.5 G5:1 | E5:1.5 D5:.5 E5:2 , | D5:1 C5:.5 D5:.5 C5:1 G4:1 | A4:4', { g: 0.2, send: 0.9, seed: 11 });
    p.pad('viol', 'base', 36, 'F2+C3+A3+C4:4 | A2+E3+A3+C4:4 | C3+G3+C4+E4:4 | A2+E3+A3+C4:4 ; F2+C3+A3+C4:4 | C3+G3+C4+E4:4 | F2+C3+A3+C4:3 G2+D3+G3+B3:1 | A2+E3+A3+E4:4', { g: 0.2, soft: 0.9 }).pluck('base', 36, 'F2:1 C3:1 A3:1 C4:1 | A2:1 E3:1 A3:1 C4:1 | C3:1 G3:1 C4:1 E4:1 | A2:1 E3:1 A3:2 | F2:1 C3:1 A3:1 C4:1 | C3:1 G3:1 C4:1 E4:1 | F2:1 C3:1 A3:1 B3:1 | A2:1 E3:1 B3:1 E4:3', { g: 0.24, send: 0.6, v: 0.45 });
    p.line('antara', 'mid', 36, 'A4:.5 C5:.5 E5:.5 C5:.5 A4:.5 C5:.5 D5:.5 C5:.5 | A4:.5 C5:.5 E5:.5 C5:.5 A4:.5 G4:.5 A4:.5 G4:.5 | C5:.5 D5:.5 E5:.5 D5:.5 C5:.5 D5:.5 G5:.5 D5:.5 | A4:.5 C5:.5 E5:.5 C5:.5 A4:1', { g: 0.1, pan: -0.5, send: 0.8 });
    p.beat('mid', 8, ONE, 'x.....-.|..x...-.', { rep: 24, g: 0.22, send: 0.5 }).beat('high', 8, TINYA, 'x-.x-.x-', { rep: 48, g: 0.16, pan: 0.3 }).beat('high', 8, SEED, 'x...x...', { rep: 48, g: 0.14, pan: -0.3 }).line('viol', 'high', 36, 'A3:3 C4:1 | E4:4 | E4:3 D4:1 | C4:4 | C4:2 D4:2 | E4:4 | D4:1 C4:2 B3:1 | A3:4', { g: 0.3, p: 4 });
    p.line('quena', 'base', 48, 'r:2 E5:2 D5:1 C5:1 A4:5 r:3 G4:1 A4:6', { g: 0.08, send: 1.4, pan: -0.4, seed: 21 }); return p;
  },
  // The vigil: men who cannot sleep, singing under their breath.
  cajamarca_eve() {
    const p = new Piece({ bpm: 50, bars: 26, room: 'cathedral', i0: 0.45 }), K = 'Mi:D3*2.F3.G3 se:A3*3 re:A3.G3.F3*2 , re:F3.G3.A3.Bb3 me:A3*2.G3 i:F3.E3 De:D3*7', C = 'Par:A3*2.C4.D4 ce:D4*3 mi:C4.B3.A3*2 , hi:A3.C4.B3.A3 Do:G3*2.F3 mi:G3.E3 ne:D3*7';
    p.drone('base', 0, 'D1+D2', 26, { g: 0.24, grit: 0.25 }).chant('base', 2, K, { g: 0.34, n: 6, type: 'bass', effort: 0.2, breath: 0.1, width: 0.6, send: 0.7 }).chant('base', 8, C, { g: 0.34, n: 8, effort: 0.25, breath: 0.1, width: 0.7, send: 0.8 }).chant('base', 14, K, { g: 0.38, n: 12, effort: 0.3, below: 0.4, send: 0.8, seed: 4 });
    p.pad('viol', 'low', 8, 'D2+A2+F3:4 | A1+E2+C3:4 | G1+D2+B2:1.5 C2+G2+E3:1 D2+A2+F3:5.5', { g: 0.18, soft: 1 }).pad('viol', 'low', 14, 'D2+A2+F3:4 | F2+C3+A3:5.5 C2+G2+E3:1 D2+A2+F3:5.5', { g: 0.2, soft: 1, seed: 8 });
    p.pluck('base', 6.5, 'D3:1 A3:1 D4:3', { g: 0.2, send: 0.7 }).pluck('base', 12.5, 'F3:1 C4:1 A3:3', { g: 0.2, send: 0.7 }).bell('base', [0, 20], 'D4', { g: 0.1, send: 1.4, pan: 0.5 }).line('quena', 'base', 21, 'r:1 D4:3 E4:1 D4:1 A4:8', { g: 0.13, send: 1.5, pan: -0.5 }).beat('mid', 0, ONE, 'x.......|........', { rep: 13, g: 0.3 }).line('viol', 'high', 14, 'A3:4 | C4:4 | C4:1.5 B3:1 A3:5.5', { g: 0.26, p: 3 }); return p;
  },
  // The Sapa Inca comes. One blow, then nothing. Thousands on one breath. "Intip churin, Sapa Inka": Son of the Sun, the only Inca.
  procession() {
    const p = new Piece({ bpm: 54, bars: 32, room: 'canyon', wet: 1.1, i0: 0.8 }), CH = 'In:D3*2 tip:D3*2 chu:E3*1 rin:D3*3 , /7 Sa:D3*2 pa:E3*1 In:D3*1 ka:A3*6';
    p.drone('base', 0, 'D1+A1+D2', 32, { g: 0.42, grit: 0.6, air: 0.15 }).hit('base', [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28], { g: 0.95, send: 0.6 });
    for (let b = 4; b < 28; b += 4) p.chant('base', b, CH, { g: b < 12 ? 0.34 : 0.46, n: b < 12 ? 10 : 16, type: 'bass', below: b < 12 ? 0.3 : 0.5, effort: b < 12 ? 0.5 : 0.85, loose: 0.02, cons: 0.9, seed: b < 12 ? 1 : 2 });
    p.beat('low', 4, STOMP, '..x...x.', { rep: 24, g: 0.4, send: 0.5 }).beat('low', 4, SEED, '..x...x.', { rep: 24, g: 0.2, send: 0.5 }).line('conch', 'base', 2, 'A3:1 D4:5', { g: 0.3, p: 3, send: 1 }).line('conch', 'base', 15, 'D4:1 A3:3', { g: 0.26, p: 3, send: 1 });
    p.chant('mid', 12, 'a:D4*4 a:E4*2.D4*2 a:A4*8 a:G4*2.A4*2.C5*4 a:A4*7 , a:D5*4 a:C5*2.A4*2 a:G4*2.A4*2.E4*4 a:G4*2.E4*2.D4*2.C4*2 a:D4*8', { g: 0.32, type: 'alto', n: 10, effort: 0.55, send: 0.9 }).pad('viol', 'mid', 12, HARM_B, { g: 0.24, seed: 2 });
    p.line('antara', 'mid', 20, 'D4:.5 r:.5 A4:.5 r:.5 D4:.5 r:.5 A4:.5 r:.5 | D4:.5 r:.5 A4:.5 r:.5 C5:.5 r:.5 A4:.5 r:.5 | C4:.5 r:.5 G4:.5 r:.5 C4:.5 r:.5 G4:.5 r:.5 | A3:.5 r:.5 E4:.5 r:.5 A4:.5 r:.5 E4:.5 r:.5', { g: 0.15, pan: -0.6, send: 0.7 }).line('antara', 'mid', 20, 'r:.5 E4:.5 r:.5 D5:.5 r:.5 E4:.5 r:.5 D5:.5 | r:.5 E4:.5 r:.5 D5:.5 r:.5 D5:.5 r:.5 G4:.5 | r:.5 D4:.5 r:.5 C5:.5 r:.5 D4:.5 r:.5 C5:.5 | r:.5 C4:.5 r:.5 G4:.5 r:.5 C5:.5 r:.5 G4:.5', { g: 0.15, pan: 0.6, send: 0.7, seed: 7 });
    p.line('brass', 'high', 20, THEME_B, { tr: -12, g: 0.34, p: 5 }).beat('high', 20, TINYAS, '-x-x-x-x|xxxxxxxX', { rep: 4, g: 0.24, step: 0.25 * 2, send: 0.5 }).beat('high', 27, TINYAS, '--------xxxxxxxx', { step: 0.25, g: 0.3, send: 0.5 });
    p.solo('base', 29, 'a:D4*2 a:E4.D4 a:A4*10', { g: 0.3, send: 1.3 }); return p;
  },
  // Cajamarca, the trap closes. Dies irae over 3+3+2; three minutes of history in one.
  ambush() {
    const p = new Piece({ bpm: 144, bars: 40, room: 'cathedral', wet: 0.55, i0: 0.85 });
    p.beat('base', 0, WANKAR, 'X..X..X.|X..x..xx', { rep: 12, g: 0.5, fill: ['XxxXxxXx|XxXxXxXX', 4] }).beat('base', 28, WANKAR, 'X..X..X.|X..x..xx', { rep: 6, g: 0.5 }).beat('low', 0, RIM, '.xx.xx.x', { rep: 24, g: 0.14, pan: 0.35 }).beat('low', 28, RIM, '.xx.xx.x', { rep: 12, g: 0.14, pan: 0.35 }).drone('base', 0, 'D1+D2', 40, { g: 0.2, grit: 0.8 });
    const o = 'D2:.5 D2:.5 F2:.5 D2:.5 D2:.5 G#2:.5 A2:.5 F2:.5', c = riff('C2', 'E2', 'G2'), bb = riff('Bb1', 'D2', 'F2'), a = riff('A1', 'C2', 'E2'), f = riff('F2', 'A2', 'C3'), gg = riff('G1', 'B1', 'D2');
    [[0, o, o, c, o], [4, o, o, c, o], [8, bb, c, a, o], [12, o, o, c, o], [16, o, o, c, o], [20, bb, c, a, o], [28, o, c, bb, o], [32, f, gg, o, o], [36, bb, c, o, o]].forEach(([b, ...q]) => p.line('viol', 'low', b, q.join(' | '), { g: 0.32, p: 4, soft: 0, send: 0.2 }));
    p.chant('base', 4, 'Di:F3*4 es:E3*4 i:F3*4 rae:D3*4 di:E3*4 es:C3*4 il:D3*4 la:D3*4 , /-1 sol:F3*4 vet:F3*2.G3*2 sae:F3*4 clum:E3*4 in:D3*4 fa:C3*2.E3*2 vil:D3*4 la:D3*3', { g: 0.44, n: 18, below: 0.45, effort: 0.9 });
    p.chant('mid', 16, 'Di:F4*4 es:E4*4 i:F4*4 rae:D4*4 di:E4*4 es:C4*4 il:D4*4 la:D4*4', { g: 0.3, type: 'alto', n: 8, effort: 0.8 }).chant('base', 16, 'Di:F3*4 es:E3*4 i:F3*4 rae:D3*4 di:E3*4 es:C3*4 il:D3*4 la:D3*4', { g: 0.44, n: 18, below: 0.45, effort: 0.95, seed: 3 });
    p.line('brass', 'mid', 12, 'D3:1.5 A3:1.5 F3:1 | D3:3 r:1 | C3:1.5 G3:1.5 E3:1 | D3:3', { g: 0.34, p: 5 }).line('brass', 'mid', 20, 'F3:1.5 Bb3:1.5 A3:1 | G3:1.5 C4:1.5 Bb3:1 | A3:1.5 G3:1.5 E3:1 | D3:3.5', { g: 0.34, p: 5 }).line('brass', 'high', 8, 'r:8 D4:.5 D4:.5 A4:1 D5:2 r:4 D4:.5 D4:.5 D4:.5 D4:.5 A4:2 | D5:1.5 A4:1.5 D5:1', { g: 0.24, p: 2, seed: 4, pan: 0.4 });
    p.bell('mid', [0, 4, 8, 12, 16, 20, 28, 32], 'D4', { g: 0.2 }).hit('base', [0, 8, 16, 24, 28, 36], { g: 0.8, send: 0.4 });
    p.solo('base', 24.5, 'a:A4*6 a:G4*2 a:A4*4 a:D4*12', { g: 0.4, send: 1.2 }) // everything stops: one voice above the dust, the Cross motto
      .line('brass', 'base', 28, 'A3:4 G3:2 A3:2 D3:8 , A3:4 C4:2 B3:2 A3:8 , D4:4 C4:2 A3:2 D3:7', { g: 0.38, p: 6, seed: 7 }).chant('mid', 28, 'San:A3*8 te:G3*4.A3*4 Ia:D3*8 co:D3*7 , be:A3*8 o:C4*4.B3*4 ra:A3*15', { g: 0.36, n: 14, below: 0.4, effort: 0.9 }); return p;
  },
  // The gold room. Vihuela glitter in the dark; the two mottos, his and yours, locked together and agreeing.
  ransom() {
    const p = new Piece({ bpm: 72, bars: 32, room: 'cathedral', wet: 0.8, i0: 0.5 }), R = ['D3:.5 A3:.5 D4:.5 E4:.5 F4:.5 E4:.5 D4:.5 A3:.5', 'Bb2:.5 F3:.5 D4:.5 E4:.5 F4:.5 E4:.5 D4:.5 F3:.5', 'G2:.5 D3:.5 Bb3:.5 D4:.5 E4:.5 D4:.5 Bb3:.5 D3:.5', 'A2:.5 E3:.5 A3:.5 D4:.5 E4:.5 D4:.5 A3:.5 E3:.5'];
    for (const b of [0, 4, 8, 12, 16, 20, 26]) p.pluck('base', b, R.join(' | '), { g: 0.2, v: 0.45, send: 0.45 });
    p.drone('base', 0, 'D1+D2', 32, { g: 0.26, grit: 0.3 }); const gold = [['D6', 1.25], ['A5', 2.75], ['E6', 3.5], ['F5', 5.25], ['A5', 7], ['D6', 9.125], ['C6', 10.75], ['A5', 12.5], ['E5', 13.25], ['D6', 17.25], ['F6', 18.5], ['A5', 21.75], ['E6', 24.125], ['D6', 26.5], ['A5', 28.75], ['D5', 30.25]]; gold.forEach(([n, b], i) => p.bell('base', b, n, { kind: 'gold', g: 0.085, pan: i % 2 ? 0.6 : -0.6, send: 0.9 }));
    p.line('viol', 'base', 4, 'A3:4 G3:2 A3:2 D3:7', { g: 0.3, p: 3, soft: 0.7 }).line('quena', 'base', 8, 'D5:4 E5:2 D5:2 A5:7', { g: 0.19, send: 0.9 });
    for (const b of [12, 20]) p.line('viol', 'base', b, 'A3:4 G3:2 A3:2 D3:7', { g: 0.3, p: 4, soft: 0.6, pan: -0.3 }).line('quena', 'base', b, 'D5:4 E5:2 D5:2 A5:7', { g: 0.18, send: 0.9, pan: 0.3, seed: 4 });
    p.pad('viol', 'low', 12, 'D2+A2+F3:4 | Bb1+F2+D3:4 | G1+D2+Bb2:4 | A1+E2+A2:4 ; D2+A2+F3:4 | Bb1+F2+D3:4 | G1+D2+Bb2:4 | A1+E2+A2:4', { g: 0.2, soft: 1 }).chant('mid', 16, 'o:D3*8 o:F3*8 o:D3*8 a:E3*7 , o:D3*8 o:F3*8 o:G3*8 a:A3*7', { g: 0.28, n: 10, below: 0.5, effort: 0.25, type: 'bass' });
    p.line('quena', 'base', 24, 'D5:1 C5:1 A4:2 G4:1 A4:1 D4:3', { g: 0.18, send: 1.1 }).beat('mid', 0, ONE, 'x.....x.|........', { rep: 16, g: 0.24 }).beat('high', 0, TINYA, 'x.-x.-x.', { rep: 32, g: 0.14 }).line('viol', 'high', 16, 'F4:4 | F4:4 | G4:4 | E4:4 | A4:4 | F4:4 | G4:2 Bb4:2 | A4:4', { g: 0.2, p: 3 }); return p;
  },
  // The verdict. Dies irae at the pace of a bell.
  trial() {
    const p = new Piece({ bpm: 46, bars: 20, room: 'cathedral', i0: 0.6 });
    p.drone('base', 0, 'D1+A1', 20, { g: 0.4, grit: 0.55, air: 0.12 }).drone('mid', 4, 'D2+Eb2', 12, { g: 0.13, grit: 0.5 }).bell('base', [0, 2, 4, 6, 8, 10, 12, 14, 16], 'D3', { g: 0.24, send: 0.9 });
    p.chant('base', 2, 'Di:F3*3 es:E3*3 i:F3*3 rae:D3*6 , di:E3*3 es:C3*3 il:D3*3 la:D3*6 , sol:F3*3 vet:F3.G3*2 sae:F3*3 clum:E3*6 , in:D3*3 fa:C3.E3*2 vil:D3*3 la:D3*8', { g: 0.44, n: 10, type: 'bass', below: 0.3, effort: 0.4, send: 0.8 });
    p.pad('viol', 'low', 2, 'D2+A2+D3:8 | C2+G2+E3:3 D2+A2+D3:5 ; Bb1+F2+D3:4.5 A1+E2+C#3:3.5 | D2+A2+D3:1.5 A1+E2+C3:1.5 D2+A2+D3:5', { g: 0.2, soft: 1 }).line('quena', 'base', 12, 'D4:3 E4:1 D4:2 A4:7', { g: 0.16, send: 1.3, pan: 0.4 }).line('viol', 'base', 15, 'A3:3 G3:1 A3:2 D3:8', { g: 0.24, p: 3 });
    p.beat('mid', 0, { k: 'mass', size: 0.95, p: 4 }, 'x.......|..-.....', { rep: 10, g: 0.4 }).chant('high', 12, 'la:A4*4.Bb4*4 cri:A4*4 mo:G4*2.F4*2 sa:E4*8', { g: 0.26, type: 'alto', n: 6, effort: 0.4 }); return p;
  },
  // Farewell to Atahualpa: a harawi for quena-quena, then the women, then the strings of the men who did it.
  lament() {
    const p = new Piece({ bpm: 50, bars: 30, room: 'canyon', i0: 0.6 });
    p.drone('base', 0, 'A1+E2', 30, { g: 0.2, grit: 0.2, air: 0.12 }).line('quena', 'base', 1, FAREWELL, { g: 0.15, send: 0.9, seed: 5 }).pad('viol', 'low', 5, FARE_H.split(';')[1], { g: 0.16, soft: 1 });
    p.solo('base', 11, 'a:E4*6 a:F4.E4 a:D4*4 a:C4*4 a:D4*5 a:E4.D4.C4 a:B3*7 , a:C4*4 a:E4*2 a:A4*2 a:A4*3.G4 a:E4*4 a:F4*2.E4*2 a:D4*2.B3*2 a:A3*8', { g: 0.33, send: 0.8 }).pad('viol', 'base', 11, FARE_H, { g: 0.22, soft: 0.9, seed: 3 });
    p.line('viol', 'base', 20, FAREWELL, { tr: -12, g: 0.46, p: 6, soft: 0.45 }).pad('viol', 'base', 20, FARE_H, { g: 0.34, soft: 0.8, seed: 6 }).line('quena', 'base', 20, 'r:8 | A5:4 | B5:3.5 r:.5 | A5:4 | G5:4 | F5:2 E5:2 | C5:4', { g: 0.13, send: 1, seed: 8 }).chant('mid', 20, 'o:A3*8 o:A3*8 o:A3*8 a:G#3*7 , o:A3*8 o:G3*8 o:F3*4 a:E3*4 a:E3*8', { g: 0.26, n: 10, below: 0.5, effort: 0.3 }).beat('mid', 11, ONE, 'x.......', { rep: 17, g: 0.22, send: 0.7 }).beat('high', 20, WANKAR, 'x.....x.', { rep: 8, g: 0.3 }).bell('base', 28, 'A3', { g: 0.16, send: 1 }); return p;
  },
  // Night ride to Vilcaconga. Twelve-eight hooves, and a trumpet that asks a question until the dark answers.
  ride_night() {
    const p = new Piece({ bpm: 116, bars: 32, room: 'canyon', wet: 0.8, i0: 0.7 }), T = 1 / 3, arp = (a, b, c) => `${a}:1/3 ${b}:1/3 ${c}:1/3 ${b}:1/3 ${c}:1/3 ${b}:1/3 `.repeat(2), H = [arp('D3', 'A3', 'D4'), arp('D3', 'A3', 'F4'), arp('Bb2', 'F3', 'D4'), arp('C3', 'G3', 'E4'), arp('D3', 'A3', 'D4'), arp('F3', 'C4', 'A3'), arp('G2', 'D3', 'Bb3'), arp('A2', 'E3', 'C#4')];
    for (const b of [0, 8, 16, 24]) p.pluck('base', b, H.join(' '), { g: 0.2, v: 0.65, send: 0.3 }); p.beat('base', 0, WAR, 'X.xx.x', { step: T, rep: 64, g: 0.26, fill: ['X.xXxx', 8] }).beat('low', 0, TINYA, 'x-xx-x', { step: T, rep: 64, g: 0.13, pan: 0.3 }).beat('low', 0, SEED, 'x..x..', { step: T, rep: 64, g: 0.14, pan: -0.3 }).drone('base', 0, 'D1+D2', 32, { g: 0.24, grit: 0.5 });
    p.line('viol', 'mid', 8, 'A3:3 G3:1 | A3:2 D3:2 | F3:2 D4:2 | C4:4 | D4:3 C4:1 | A3:2 F3:2 | G3:2 Bb3:2 | A3:4', { g: 0.34, p: 4, soft: 0.3 }).line('brass', 'base', 4, 'D4:1/3 D4:1/3 D4:1/3 A4:3', { g: 0.26, p: 1, send: 0.9, pan: -0.2 }).line('brass', 'base', 13, 'D4:1/3 D4:1/3 D4:1/3 A4:3', { g: 0.26, p: 1, send: 0.9, pan: -0.2 }).line('brass', 'base', 22.5, 'A4:1/3 A4:1/3 A4:1/3 D5:4', { g: 0.11, p: 1, send: 1.6, pan: 0.7, seed: 9 });
    p.line('viol', 'base', 16, 'D2:4 | D2:4 | Bb1:4 | C2:4 | D2:4 | F2:4 | G1:4 | A1:4', { g: 0.3, p: 3, soft: 0.2 }).chant('mid', 24, 'Sal:A3*6 ve:G3*2.A3*4.D3*4 , /-1 Re:F3*4 gi:D4*4 na:C4*7 , /-1 Ma:D4*6 ter:C4*2 mi:A3*4 se:F3*4 ri:G3*4 cor:Bb3*4 di:A3*8', { g: 0.36, n: 12, below: 0.4, effort: 0.8 }).line('brass', 'high', 24, 'A3:3 G3:1 | A3:2 D3:2 | F3:2 D4:2 | C4:4 | D4:3 C4:1 | A3:2 F3:2 | G3:2 Bb3:2 | A3:4', { g: 0.3, p: 4 }).hit('mid', [0, 8, 16, 24], { g: 0.5, send: 0.4 }); return p;
  },
  // Their mountain, their war: conches first, the Sun motto as a battle cry, the Spaniards' tune fighting upward through it.
  battle_sierra() {
    const p = new Piece({ bpm: 126, bars: 32, room: 'canyon', wet: 0.75, i0: 0.75 }), A = -5;
    p.beat('base', 0, WANKAR, 'X..X..x.|X.xX..xx', { rep: 16, g: 0.5, fill: ['X..X..x.|XXxXXxXX', 4] }).beat('low', 0, STOMP, 'x...x...', { rep: 32, g: 0.26 }).beat('low', 0, TINYAS, '-xx-xx-x', { rep: 32, g: 0.16, pan: -0.3 }).beat('mid', 0, SEED, 'xxxxxxxx', { rep: 32, g: 0.1 }).drone('base', 0, 'A0+A1+E2', 32, { g: 0.2, grit: 0.8 }).hit('base', [0, 8, 16, 24], { g: 0.75 });
    p.line('conch', 'base', 0, 'A3:2 E4:6', { g: 0.32, p: 4, send: 1 }).line('conch', 'base', 16, 'E4:1 E4:1 A3:6', { g: 0.32, p: 4, send: 1, seed: 5 });
    for (const b of [4, 20]) p.chant('mid', b, 'hai:A3*3! lli:A3*3! hai:A3*2! lli:E4*6 , /1 hai:A3*3! lli:B3*3! hai:A3*2! lli:E4*6', { g: 0.44, n: 16, below: 0.5, effort: 1, loose: 0.025, seed: b });
    const o = riff('A1', 'C2', 'E2'), f = riff('F1', 'A1', 'C2'); for (const b of [4, 8, 12, 20, 24, 28]) p.line('viol', 'low', b, (b % 8 ? b % 16 === 4 ? [o, o, riff('G1', 'D2', 'B1'), o] : [f, half('G1', 'B1', 'D2', 'C2', 'E2', 'G2'), half('G1', 'B1', 'D2', 'E1', 'G#1', 'B1'), o] : [o, f, half('C2', 'E2', 'G2', 'D2', 'F#2', 'A2'), o]).join(' | '), { g: 0.34, p: 4, soft: 0, send: 0.2 });
    p.line('brass', 'mid', 8, split3, { tr: A + 12, g: 0.34, p: 5 }).line('brass', 'mid', 24, split3, { tr: A + 12, g: 0.36, p: 5, seed: 4 }).line('brass', 'high', 24, 'E2:3.5 r:.5 | A1:3.5 r:.5 | C2:2 D2:2 | A1:3.5 r:.5 | F2:3.5 r:.5 | G2:2 C2:2 | G2:2 E2:2 | A1:3.5', { g: 0.3, p: 3, tr: 12 });
    p.chant('high', 24, 'San:E4*4 cta:D4*2.E4*2 Ma:A3*4 ri:A3*3 a:A3 , /-1 o:E4*4 ra:G4*2.F#4*2 pro:E4*4 no:E4*3 bis:E4', { g: 0.34, n: 12, below: 0.4, effort: 0.95 }); return p;
  },
  // Cusco: Te Deum under a roof of gold, and beneath it the music of the people whose city this is.
  cusco_glory() {
    const p = new Piece({ bpm: 74, bars: 40, room: 'cathedral', i0: 0.7 }), T1 = 'Te:E3*4 De:G3*2.A3*2 um:A3*4 lau:A3*2 da:G3*2.C4*2.B3*2 mus:A3*9 , /2', T2 = 'te:A3*2 Do:C4*2.D4*2 mi:C4*2 num:B3*2.A3*2 con:G3*2 fi:A3*2 te:C4*2.B3*2 mur:A3*9', HT = 'C2+G2+C3+E3:2 F2+C3+F3+A3:2 | A1+E2+A2+C3:2 F2+C3+F3+A3:1 C2+G2+C3+E3:1 | C2+G2+C3+E3:1 G1+D2+G2+B2:1 D2+A2+D3+F#3:6 ; F2+C3+F3+A3:2 G2+D3+G3+B3:1 C2+G2+C3+E3:1 | G1+D2+G2+B2:1 F2+C3+F3+A3:1 C2+G2+C3+E3:1 F2+C3+F3+A3:1 | C2+G2+C3+E3:1 G1+D2+G2+B2:1 D2+A2+D3+F#3:6';
    p.drone('base', 0, 'D1+D2+A2', 40, { g: 0.24, grit: 0.3 });
    const te = (b, big) => { p.chant('base', b, T1, { g: 0.44, n: big ? 18 : 12, below: 0.35, effort: big ? 0.85 : 0.55, seed: big ? 2 : 1 }).chant('base', b + 4, T2, { g: 0.44, n: big ? 18 : 12, below: 0.35, effort: big ? 0.85 : 0.55, seed: big ? 5 : 3 }).pad('organ', 'base', b, HT, { g: big ? 0.3 : 0.22 }); if (big) p.pad('organ', 'base', b, HT, { g: 0.16, tr: 12, seed: 3 }).line('brass', 'mid', b, 'E3:2 G3:1 A3:1 | A3:2 A3:1 G3:1 | C4:1 B3:1 A3:5 r:1 | A3:1 C4:1 D4:1 C4:1 | B3:1 A3:1 G3:1 A3:1 | C4:1 B3:1 A3:5', { tr: 12, g: 0.24, p: 4 }).hit('base', [b, b + 2.5, b + 4, b + 6.5], { g: 0.6 }).bell('base', [b, b + 2.5, b + 4, b + 6.5], 'D4', { g: 0.22 }).bell('base', [b + 0.5, b + 3, b + 4.5, b + 7], 'A4', { g: 0.14, pan: 0.4 }); };
    te(0, false); p.bell('base', [0, 2.5, 6.5], 'D4', { g: 0.14 });
    p.line('antara', 'base', 8, THEME_B.replace(' r:.5', ' ,').replace('3.5', '4'), { g: 0.2, send: 0.8 }).pad('viol', 'base', 8, HARM_B, { g: 0.24 }).beat('base', 8, ONE, 'x..x..x.', { rep: 8, g: 0.2 }).beat('low', 8, SEED, 'x..x..x.', { rep: 8, g: 0.18 });
    p.chant('base', 16, 'a:D4*4 a:E4*2.D4*2 a:A4*8 a:G4*2.A4*2.C5*4 a:A4*7 , a:D5*4 a:C5*2.A4*2 a:G4*2.A4*2.E4*4 a:G4*2.E4*2.D4*2.C4*2 a:D4*8', { g: 0.34, type: 'alto', n: 10, effort: 0.6 }).pad('viol', 'base', 16, 'D2+A2+D3+F#3:4 | D2+A2+D3+F#3:4 | C2+G2+C3+E3:4 | A1+E2+A2+C3:4 ; F2+C3+F3+A3:4 | C2+G2+C3+E3:4 | G1+D2+G2+B2:3 C2+G2+C3+E3:1 | D2+A2+D3+F#3:4', { g: 0.32, tr: 12, seed: 3 }).line('antara', 'mid', 16, ('D5:.5 r:.5 A4:.5 r:.5 '.repeat(2) + '| ').repeat(8), { g: 0.1, pan: -0.5 }).beat('base', 16, WAR, 'X..x..x.', { rep: 8, g: 0.3 }).hit('base', [16, 20], { g: 0.6 });
    te(24, true); p.hit('base', 32, { g: 0.9 }); p.solo('base', 33.5, 'a:D4*4 a:E4*2.D4*2 a:A4*10', { g: 0.32, send: 1.2 }).line('viol', 'base', 36, 'A3:3 G3:1 A3:2 D3:9', { g: 0.24, p: 2 }); return p;
  },
  // A Sunday morning in Lima. Diferencias on "Guardame las vacas", the romanesca every vihuelist of the 1530s knew.
  lima_morning() {
    const p = new Piece({ bpm: 92, bar: 3, bars: 58, gain: 1.35, room: 'chamber', wet: 0.9, i0: 0.5 });
    const B = ['F2+C3:3', 'F3:3', 'C3+G3:3', 'E3:3', 'D3+A3:3', 'F3:3', 'A2+E3:3', 'C#3:3', 'F2+C3:3', 'F3:3', 'C3+G3:3', 'E3:3', 'D3+A3:3', 'A2+E3:3', 'D3+A3:3', 'D3:3'], bass = B.join(' | ');
    p.pluck('base', 0, bass, { g: 0.26, v: 0.5 }).pluck('base', 0, 'A4:2 Bb4:1 | C5:2 A4:1 | G4:2 A4:1 | G4:3 | F4:2 G4:1 | A4:2 F4:1 | E4:2 D4:1 | E4:3 | A4:2 Bb4:1 | C5:2 D5:1 | C5:1 Bb4:1 A4:1 | G4:3 | F4:1 E4:1 D4:1 | E4:1.5 D4:.5 C#4:1 | D4:3 | r:3', { g: 0.32, v: 0.6 });
    p.pluck('base', 16, bass, { g: 0.26, v: 0.5 }).pluck('base', 16, 'A4:.5 G4:.5 A4:.5 Bb4:.5 C5:.5 A4:.5 | C5:.5 D5:.5 C5:.5 Bb4:.5 A4:1 | G4:.5 A4:.5 G4:.5 F4:.5 E4:.5 F4:.5 | G4:2 E4:1 | F4:.5 E4:.5 F4:.5 G4:.5 A4:.5 F4:.5 | A4:.5 Bb4:.5 A4:.5 G4:.5 F4:1 | E4:.5 F4:.5 E4:.5 D4:.5 C#4:.5 D4:.5 | E4:3 | C5:1 A4:.5 Bb4:.5 C5:1 | F5:1 E5:.5 D5:.5 C5:1 | E5:1 C5:.5 D5:.5 E5:.5 C5:.5 | G4:3 | A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 F4:.5 | E4:.5 F4:.5 E4:.5 D4:.5 C#4:1 | D4:3 | r:3', { g: 0.3, v: 0.6 });
    p.pluck('base', 32, bass, { g: 0.24, v: 0.45 }).line('recorder', 'base', 32, 'A4:2 Bb4:1 | C5:2 A4:1 | (A4)G4:2 A4:1 | G4:2.5 r:.5 | F4:2 G4:1 | A4:2 F4:1 | (F4)E4:2 D4:1 | E4:2.5 r:.5 | A4:1.5 Bb4:.5 C5:1 | C5:1 D5:1 F5:1 | E5:1.5 D5:.5 C5:1 | G4:2.5 r:.5 | F4:1 E4:1 D4:1 | E4:1.5 D4:.5 C#4:1 | D4:5', { g: 0.24, send: 0.6, tr: 12 }).pad('viol', 'low', 32, 'F3+A3+C4:6 | C3+G3+E4:6 | D3+A3+F4:6 | A2+E3+C#4:6 ; F3+A3+C4:6 | C3+G3+E4:6 | D3+A3+F4:3 | A2+E3+C#4:3 | D3+A3+D4:6', { g: 0.17, soft: 1 });
    p.pluck('mid', 32, 'C4:.5 F4:.5 A4:.5 F4:.5 C4:.5 F4:.5 | A3:.5 C4:.5 F4:.5 C4:.5 A3:.5 C4:.5 | G3:.5 C4:.5 E4:.5 C4:.5 G3:.5 C4:.5 | G3:.5 C4:.5 E4:.5 C4:.5 G3:1', { g: 0.16, pan: 0.4, v: 0.4 }).bell('base', 48, 'F4', { g: 0.09, send: 1.5, pan: 0.5 }).pluck('base', 50, 'A3:2 G3:1 | A3:3 | D3:5', { g: 0.24, v: 0.4, send: 0.9 }).line('viol', 'high', 48, 'A3:6 | G3:3 A3:3 | D3:9', { g: 0.24, p: 2 }); return p;
  },
  // The last stand: a woman's voice, a drum, and the theme that began as a march.
  last_stand() {
    const p = new Piece({ bpm: 56, bars: 30, room: 'cathedral', i0: 0.35 }), V = 'a:A4*4 a:G4*2 a:A4*2 a:D4*7 , a:A4*4 a:C5*2.B4*2 a:A4*7 , a:D5*4 a:C5*2.A4*2 a:G4*4 a:A4*2.F4*2 a:E4*2.F4*2 a:G4*2.E4*2 a:D4*8';
    p.beat('base', 0, WANKAR, 'X....-..', { rep: 27, g: 0.5, send: 0.7 }).drone('base', 0, 'D1+D2', 30, { g: 0.24, grit: 0.25 }).solo('base', 2, V, { g: 0.33, send: 0.7, effort: 0.45 }).pad('viol', 'low', 11, HARM_B.split(';')[0], { g: 0.24 }).solo('base', 11, 'a:D4*4 a:E4*2.D4*2 a:A4*7 , a:G4*2.A4*2.C5*4 a:A4*8', { g: 0.3, send: 1, seed: 7 });
    p.solo('base', 18, V, { g: 0.44, send: 0.7, effort: 0.7, seed: 9 }).pad('viol', 'base', 18, HARM_A, { g: 0.3, seed: 7 }).chant('low', 18, 'In:D3*4 ma:D3*2.C3*2 nus:D3*7 , tu:F3*4 as:G3*4 Do:F3*4 mi:D3*2 ne:D3 , com:D3*4 men:D3*2.F3*2 do:E3*4 spi:F3*4 ri:E3*4 tum:C#3*4 me:D3*3 um:D3*5', { g: 0.34, n: 12, below: 0.4, effort: 0.4 });
    p.beat('mid', 2, WAR, '..x..x-.', { rep: 24, g: 0.34, send: 0.5 }).beat('high', 2, TINYAS, 'x-x-x-xx', { rep: 24, g: 0.2 }).line('brass', 'high', 18, THEME_A, { g: 0.32, p: 5 }).hit('high', [2, 6, 10, 14, 18, 20, 22, 24], { g: 0.6 }).bell('base', 27, 'D4', { g: 0.2, send: 1 }); return p;
  },
  // Credits: the whole road again, in order.
  credits() {
    const p = new Piece({ bpm: 66, bars: 58, room: 'cathedral', i0: 1, loop: true });
    ROAD.forEach((s, i) => p.line('quena', 'base', 2 + i * 2, s, { g: 0.24, send: 0.9, seed: 2 })); p.pluck('base', 0, 'A2:1 E3:1 A3:1 B3:1 | A2:1 E3:1 C4:2 | F2:1 C3:1 A3:1 C4:1 | A2:1 E3:1 A3:1 C4:1 | C3:1 G3:1 C4:1 E4:1 | A2:1 E3:1 A3:1 C4:1 | F2:1 C3:1 A3:1 C4:1 | G2:1 D3:1 A3:1 C4:1 | F2:1 C3:1 A3:1 G2:1 | A2:1 E3:1 A3:2', { g: 0.26 }).pad('viol', 'base', 2, 'F2+C3+A3:4 | A2+E3+C4:4 | C3+G3+E4:4 | A2+E3+C4:4 ; F2+C3+A3:4 | G2+D3+B3:2 A2+E3+C4:2 | F2+C3+A3:3 G2+D3+B3:1 | A2+E3+C4:4', { g: 0.22 });
    p.line('viol', 'base', 11, FAREWELL, { tr: -12, g: 0.34, p: 5 }).pad('viol', 'base', 11, FARE_H, { g: 0.26 }).solo('base', 15, 'a:C4*4 a:E4*2 a:A4*2 a:A4*3.G4 a:E4*4 a:F4*2.E4*2 a:D4*2.B3*2 a:A3*8', { g: 0.3 });
    p.drone('base', 19, 'D1+D2', 39, { g: 0.3 }).hit('base', [20, 24, 28], { g: 0.6 }).chant('base', 20, 'a:D4*4 a:E4*2.D4*2 a:A4*8 a:G4*2.A4*2.C5*4 a:A4*7 , a:D5*4 a:C5*2.A4*2 a:G4*2.A4*2.E4*4 a:G4*2.E4*2.D4*2.C4*2 a:D4*8', { g: 0.34, type: 'alto', n: 10 }).chant('base', 20, 'In:D3*4 tip:E3*2 chu:D3*2 rin:A3*7 , Sa:G3*2 pa:A3*2 In:C4*4 ka:A3*7', { g: 0.38, n: 12, type: 'bass', below: 0.5, effort: 0.7 }).pad('viol', 'base', 20, HARM_B, { g: 0.26, tr: 12 }).beat('base', 20, WAR, 'X..x..x.', { rep: 8, g: 0.28 });
    for (const [b, big] of [[30, 0], [40, 1]]) { p.chant('base', b, NON_NOBIS, { g: 0.42, n: big ? 18 : 10, below: 0.35, effort: big ? 0.9 : 0.5, seed: 1 + big }).pad('viol', 'base', b, HARM_A, { g: 0.32, tr: 12 }).line('viol', 'base', b, BASS_A, { g: 0.28 }); if (big) p.line('brass', 'base', b, THEME_A, { tr: 12, g: 0.26, p: 4 }).pad('organ', 'base', b, HARM_A, { g: 0.22 }).hit('base', [b, b + 2, b + 4, b + 6], { g: 0.7 }).bell('base', [b, b + 2, b + 4, b + 6], 'D4', { g: 0.22 }).beat('base', b, WAR, 'X..x..x.', { rep: 8, g: 0.3 }); }
    p.chant('base', 49, 'A:G3*4.Bb3*4 men:A3*12', { g: 0.4, n: 12, effort: 0.4 }).chant('base', 49, 'A:G2*8 men:D2*12', { g: 0.4, n: 8, type: 'bass', effort: 0.4, tr: 12 }).bell('base', 50, 'D4', { g: 0.2 }).line('quena', 'base', 53, 'D5:2 E5:1 D5:1 /A5:7', { g: 0.18, send: 1.3 }); return p;
  },
  // A rival steps out. Short loop, all threat and poise.
  champion() {
    const p = new Piece({ bpm: 108, bars: 16, room: 'canyon', wet: 0.7, i0: 0.75 });
    p.beat('base', 0, WANKAR, 'X.....x.|..x...xx', { rep: 8, g: 0.52 }).hit('base', [0, 4, 8, 12], { g: 0.75 }).beat('low', 0, TINYAS, '..xx..x-', { rep: 16, g: 0.22, pan: 0.3 }).drone('base', 0, 'D1+A1+D2', 16, { g: 0.34, grit: 0.85 }).line('viol', 'low', 4, 'D2:1.5 D2:1.5 Eb2:1 | D2:1.5 D2:1.5 C2:1 | D2:1.5 D2:1.5 F2:1 | Eb2:1.5 C2:1.5 D2:1 | D2:1.5 D2:1.5 Eb2:1 | D2:1.5 D2:1.5 C2:1 | G2:1.5 F2:1.5 Eb2:1 | D2:3.5', { g: 0.38, p: 4, soft: 0 });
    p.line('conch', 'base', 0, 'D4:1 A3:5', { g: 0.3, p: 3, send: 0.9 }).chant('mid', 4, 'hu:D3*3! hu:D3*3! hu:E3*2! ha:D3*7 , hu:D3*3! hu:D3*3! hu:E3*2! ha:A3*7', { g: 0.4, n: 14, type: 'bass', below: 0.5, effort: 0.9 }).line('brass', 'mid', 8, 'D3:2 E3:1 D3:1 | A3:6 r:2 | G3:1.5 A3:1.5 C4:1 | A3:4 | G3:1.5 E3:1.5 C3:1 | D3:6', { g: 0.36, p: 5 }).beat('high', 8, WAR, 'XxxXxxXx', { rep: 8, g: 0.32 }).chant('high', 8, 'a:D4*4 a:E4*2.D4*2 a:A4*12', { g: 0.3, type: 'alto', n: 8, effort: 0.8 }); return p;
  },
};

// ---------- stingers: played over ducked music. `hold` = seconds of near-silence pressed into the music first
// the held breath for an AWE view: everything else falls away to one open fifth and, if asked, one distant voice
export function heldNote(sec, voice) { const p = new Piece({ bpm: 60, bar: 1, bars: Math.ceil(sec), loop: false, room: 'canyon' }); p.hold = sec; p.drone('base', 0, 'D1+D2+A2', Math.max(1, sec - 2), { g: 0.5, grit: 0.25, fade: 2.5 }).pad('viol', 'base', 0, `D3+D4:${Math.max(2, sec - 1).toFixed(1)}`, { g: 0.14, soft: 1, p: 3, send: 1 }); if (voice) p.solo('base', Math.min(2, sec / 3), 'a:D4*2 a:E4*1 a:D4*1 a:A4*8', { g: 0.16, send: 1.4 }); return p; }

export const STINGERS = {
  vista() { const p = new Piece({ bpm: 60, bars: 4, loop: false, room: 'canyon' }); p.hold = 0.2; p.pad('viol', 'base', 0, 'F2+C3+A3+C4:3 C3+G3+C4+E4:2 D3+A3+D4+F#4:8', { g: 0.4, p: 4, soft: 0.6 }).line('quena', 'base', 0.25, '/A5:2 G5:1 E5:1 /F#5:1 A5:5', { g: 0.24, send: 1 }).chant('base', 1.25, 'a:A3*13', { g: 0.34, n: 12, below: 0.3, effort: 0.5 }).line('brass', 'base', 1.25, 'D3:7', { g: 0.2, p: 4 }).bell('base', 1.25, 'D4', { g: 0.24 }).bell('base', 2.25, 'A4', { g: 0.12 }).push(p.at(1.25), { k: 'colossus', seed: 1, v: 0.7 }, 'base', 0.45, 0, 0.5); return p; },
  victory() { const p = new Piece({ bpm: 92, bars: 5, loop: false }); p.pad('brass', 'base', 0, 'D3+A3+D4:1.5 C3+G3+E4:1.5 D3+A3+F#4:1 | F3+C4+A4:2 G3+D4+B4:2 | D3+A3+F#4+A4:6', { g: 0.4, p: 3 }).pad('organ', 'base', 2, 'D2+A2+D3+F#3+A3:7', { g: 0.24 }).chant('base', 0, 'Glo:A3*3 ri:G3*3 a:A3*2 De:C4*4 o:B3*4.A3*12', { g: 0.42, n: 16, below: 0.35, effort: 0.85 }).bell('base', [0, 1, 2, 2.5, 3], 'D4', { g: 0.2 }).hit('base', [0, 2], { g: 0.7 }); return p; },
  defeat() { const p = new Piece({ bpm: 50, bars: 3, loop: false }); p.hit('base', 0, { g: 0.7 }).line('viol', 'base', 0, 'A3:2 G3:1 A3:1 D3:6', { g: 0.38, p: 4 }).pad('viol', 'base', 0, 'D2+A2+F3:3 Bb1+F2+D3:2 D2+A2+D3:5', { g: 0.28 }).bell('base', 1, 'D3', { g: 0.26 }).chant('base', 1, 'o:D3*12', { g: 0.3, n: 8, type: 'bass', effort: 0.25 }); return p; },
  codex() { const p = new Piece({ bpm: 76, bars: 2, loop: false, room: 'chamber' }); p.push(0, { k: 'sfx', id: 'page', i: 0 }, 'base', 0.5, 0, 0.2); p.pluck('base', 0.1, 'D3:.5 A3:.5 D4:.5 E4:.5 A4:3', { g: 0.34 }).bell('base', 0.6, 'D6', { kind: 'gold', g: 0.07 }); p.push(0.5, { k: 'sfx', id: 'quill', i: 1 }, 'base', 0.3, 0.3, 0.1); return p; },
  levelup() { const p = new Piece({ bpm: 88, bars: 3, loop: false }); p.pluck('base', 0, 'D3+A3+D4:.5 F#4:.5 A4:.5 D5:2', { g: 0.34 }).bell('base', 0, 'D5', { g: 0.16 }).bell('base', 0.375, 'A5', { g: 0.1 }).pad('viol', 'base', 0, 'D3+A3+F#4:5', { g: 0.26, soft: 0.3 }).chant('base', 0.25, 'a:A3*2.D4*6', { g: 0.24, n: 8, effort: 0.4 }); return p; },
  // the cry itself is the sfx 'santiago_cry' (fired with this if the caller has not); here: the blow, bells, hooves, the saint's name
  santiago() { const p = new Piece({ bpm: 100, bars: 5, loop: false }); const t = -0.4; p.push(t + 1.5, { k: 'colossus', seed: 2, v: 1 }, 'base', 0.9, 0, 0.5); ['D4', 'A4', 'D5', 'F#4', 'A4', 'D5'].forEach((n, i) => p.push(t + 1.5 + i * 0.32, { k: 'bell', m: midi(n), kind: 'church', seed: 1, v: 0.8 }, 'base', 0.17, i % 2 ? 0.5 : -0.5, 0.7)); for (let i = 0; i < 5; i++) p.push(t + 1.55 + i * 1.0, { k: 'sfx', id: 'horse_gallop', i: i % 3 }, 'base', 0.42 * (1 - i * 0.14), 0.2, 0.5); const b = (t + 1.5) / p.b / 4; p.chant('base', b, 'San:A3*3 te:A3 Ia:D4*4 co:C4.B3 be:A3*10', { g: 0.42, n: 16, below: 0.35, effort: 0.9 }).pad('viol', 'base', b, 'D3+A3+D4+F#4:9', { g: 0.34, soft: 0.1 }); return p; },
  chapter() { const p = new Piece({ bpm: 54, bars: 2, loop: false, room: 'canyon' }); p.hit('base', 0, { g: 1 }).drone('base', 0, 'D1+A1+D2', 1.3, { g: 0.5, grit: 0.7, fade: 2.5 }).chant('base', 0.02, 'o:D3*4.E3*2.D3*2 a:A3*6', { g: 0.44, n: 16, type: 'bass', below: 0.5, effort: 0.7 }); return p; },
  discovery() { const p = new Piece({ bpm: 66, bars: 2, loop: false, room: 'canyon' }); p.line('quena', 'base', 0, 'D5:.75 E5:.5 D5:.5 /A5:3.5', { g: 0.24, send: 1 }).pluck('base', 0, 'D3:.5 A3:.5 D4:.5 E4:3', { g: 0.3 }).bell('base', 0.45, 'A5', { kind: 'gold', g: 0.09 }); return p; },
  death() { const p = new Piece({ bpm: 50, bars: 2, loop: false }); p.solo('base', 0, 'a:A4*3 a:G4 a:A4*2 a:D4*8', { g: 0.42, send: 1 }).push(0, { k: 'mass', size: 0.95, p: 6, v: 0.9, seed: 2 }, 'base', 0.6, 0, 0.7); return p; },
  amen() { const p = new Piece({ bpm: 60, bars: 3, loop: false }); [['A:D3*4 men:D3*12', 'tenor', 0], ['A:Bb3*2.G3*2 men:A3*12', 'tenor', 2], ['A:G2*4 men:D2*12', 'bass', 4], ['A:G3*4 men:F#3*12', 'tenor', 6]].forEach(([s, type, sd]) => p.chant('base', 0, s, { type, g: 0.3, n: 5, effort: 0.35, seed: 1 + sd })); return p; },
};
