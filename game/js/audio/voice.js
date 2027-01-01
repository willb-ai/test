// Formant singing: glottal pulse (band-limited) through five moving vowel resonances per singer.
// Latin is parsed from plain syllables, so scores read  "Sal:A3*4 ve:G3*2.A3*2.D3*6 , Re:A3*2 ..."
import { run, TAU, hz, rng, cl, sm, mix, buf, done, spread, contour, biquad, noise, addTo } from './dsp.js';
const H = 32, SR = 24000;
// [F1..F5],[dB],[bandwidth] per vowel, by voice type (classic sung-vowel measurements)
const V = {
  bass: { a: [[600, 1040, 2250, 2450, 2750], [0, -7, -9, -9, -20], [60, 70, 110, 120, 130]], e: [[400, 1620, 2400, 2800, 3100], [0, -12, -9, -12, -18], [45, 80, 100, 120, 120]], i: [[260, 1750, 2600, 3050, 3340], [0, -26, -16, -22, -28], [60, 90, 100, 120, 120]], o: [[420, 750, 2400, 2600, 2900], [0, -10, -21, -20, -36], [45, 80, 100, 120, 120]], u: [[340, 620, 2400, 2675, 2950], [0, -17, -30, -28, -36], [45, 80, 100, 120, 120]] },
  tenor: { a: [[650, 1080, 2650, 2900, 3250], [0, -6, -7, -8, -22], [80, 90, 120, 130, 140]], e: [[420, 1700, 2600, 3200, 3580], [0, -14, -12, -14, -20], [70, 80, 100, 120, 120]], i: [[300, 1870, 2800, 3250, 3540], [0, -15, -18, -20, -30], [45, 90, 100, 120, 120]], o: [[430, 800, 2600, 2800, 3000], [0, -10, -12, -12, -26], [70, 80, 100, 130, 135]], u: [[350, 640, 2700, 2900, 3300], [0, -18, -17, -14, -26], [45, 60, 100, 120, 120]] },
  alto: { a: [[760, 1150, 2800, 3500, 4750], [0, -8, -21, -28, -50], [80, 90, 120, 130, 140]], e: [[440, 1700, 2700, 3300, 4750], [0, -18, -22, -28, -50], [60, 80, 120, 150, 200]], i: [[360, 1900, 2700, 3700, 4750], [0, -18, -24, -30, -50], [50, 100, 120, 150, 200]], o: [[460, 820, 2830, 3500, 4750], [0, -9, -16, -26, -50], [70, 80, 100, 130, 135]], u: [[360, 700, 2530, 3500, 4750], [0, -12, -28, -36, -55], [50, 60, 170, 180, 200]] },
};
V.soprano = V.alto;
const NASAL = [[280, 1000, 2100, 2700, 3300], [0, -18, -24, -26, -34], [70, 140, 160, 180, 200]], LIQ = [[360, 1150, 2400, 2800, 3300], [0, -13, -18, -20, -30], [70, 120, 140, 160, 180]];

export function parseSyl(s) {
  s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ae|oe/g, 'e').replace(/y/g, 'i').replace(/qu/g, 'kw').replace(/gn/g, 'n').replace(/ch/g, 'k').replace(/ph/g, 'f').replace(/h/g, '').replace(/ll/g, 'l').replace(/[xz]/g, 's');
  const m = s.match(/^([^aeiou]*)([aeiou]+)([^aeiou]*)$/); if (!m) return { on: '', v: ['a'], co: '' };
  return { on: m[1], v: [...m[2]], co: m[3] };
}
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midi(s) { const m = /^([A-Ga-g])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error('note ' + s); return NOTE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; }
// chant text -> phrases [{t, notes:[{t,d,m,v,...}], syl:[{t,d,on,v,co}]}]. u = seconds per unit
export function parseChant(str, u, tr = 0) {
  const ph = []; let cur = null, t = 0;
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') continue;
    if (tok[0] === ',' || tok[0] === '/') { t += tok[0] === ',' ? u : u * (+tok.slice(1) || 1); cur = null; continue; }
    const [syl, ns] = tok.split(':'); if (!cur) ph.push(cur = { t, notes: [], syl: [] }); const s0 = t - cur.t, v = syl.endsWith('!') ? 1.15 : 1;
    for (const qq of ns.split('.')) { const q = qq.replace(/[!~]/g, ''), [nn, k] = q.split('*'), d = (k ? +k : 1) * u, tl = qq.includes('~'); cur.notes.push({ t: t - cur.t, d, m: midi(nn) + tr, v: qq.includes('!') ? 1.15 : v, trill: tl }); t += d; }
    cur.syl.push({ t: s0, d: t - cur.t - s0, ...parseSyl(syl.replace('!', '')) });
  }
  return { phrases: ph, dur: t };
}

// one singer -> mono buffer
function singer(notes, syl, end, sr, o) {
  const T = V[o.type], r = rng(o.seed * 613 + 11), { P, A } = contour(notes, end, sr, { port: 0.085, att: 0.09, rel: 0.2, vibR: 5.2, vibD: 0.13, vibDelay: 0.3, dip: 0.06, swell: 0.16, drift: 0.07, ...o.c, seed: o.seed, late: o.late || 0 });
  const b = buf(end, sr), fs = o.fs || 1, late = o.late || 0, n = b.length, eff = o.effort ?? 0.6;
  const F = new Float64Array(5), G = new Float64Array(5), B = new Float64Array(5), a = new Float64Array(5), bb = new Float64Array(5), g = new Float64Array(5), y1 = new Float64Array(5), y2 = new Float64Array(5);
  const Ft = new Float64Array(5), Gt = new Float64Array(5), Bt = new Float64Array(5); let lvl = 1, k = 0, init = false, x1 = 0, x2 = 0, ph = r(), tl = 0, lpv = 0, jit = 0, ca = 1, caS = 1, fn = 0, fnF = 5000, n1 = 0, n2 = 0, nb = 0, nbR = 0, dt = 0.01, am = 0, sh = 0;
  const kt = 1 - Math.exp(-TAU * mix(900, 5200, eff) / sr), tp = 0.42, tn = mix(0.22, 0.12, eff), te = tp + tn, jump = Math.PI / 2 / tn;
  const set = (q, w) => { for (let i = 0; i < 5; i++) { Ft[i] += q[0][i] * w; Gt[i] += q[1][i] * w; Bt[i] += q[2][i] * w; } };
  for (let i = 0; i < n; i++) {
    if (i % H === 0) {
      const t = i / sr - late, j = (i / H) | 0; while (k < syl.length - 1 && t >= syl[k + 1].t - 0.05) k++;
      const s = syl[k], tt = t - s.t, rem = s.d - tt; Ft.fill(0); Gt.fill(0); Bt.fill(0); ca = 1; fn = 0;
      let w = 1; const on = s.on[0], on2 = s.on[1];
      if (on && tt < 0.07) {
        const c = 1 - sm(0.0, 0.07, tt), last = s.on[s.on.length - 1];
        if ('mn'.includes(on)) { set(NASAL, c); w -= c; ca = mix(1, 0.5, c); } else if ('lrjwv'.includes(on)) { set(LIQ, c); w -= c; ca = mix(1, on === 'r' ? 0.3 + 0.3 * Math.sin(tt * 320) : 0.5, c); }
        else if (on === 's') { ca = sm(0.0, 0.06, tt); fn = tt < 0.03 ? 0.55 : 0; fnF = 5600; } else if (on === 'f') { ca = sm(0, 0.06, tt); fn = tt < 0.03 ? 0.2 : 0; fnF = 3500; }
        else if ('tdpbkgc'.includes(on)) { ca = sm('dbg'.includes(on) ? -0.02 : 0.01, 0.055, tt); fn = tt > -0.004 && tt < 0.02 ? ('dbg'.includes(on) ? 0.25 : 0.6) : 0; fnF = on === 't' || on === 'd' ? 4200 : on === 'p' || on === 'b' ? 1100 : 2100; }
        if (last === 'r' && s.on.length > 1 && tt > 0) ca *= 0.7 + 0.3 * Math.sin(tt * 300);
      }
      const nx = syl[k + 1], gap = !nx || nx.t - s.t > s.d + 0.02;
      if (s.co && rem < 0.14) { const c = sm(0.14, 0.03, rem), q = s.co[0]; if ('mn'.includes(q)) { set(NASAL, c * w); w *= 1 - c; ca *= mix(1, 0.55, c); } else if ('lr'.includes(q)) { set(LIQ, c * w); w *= 1 - c; ca *= mix(1, 0.6, c); } else if (q === 's') { ca *= 1 - sm(0.1, 0.05, rem); if (rem < 0.085 && rem > (gap ? -0.06 : 0.0)) { fn = 0.3; fnF = 5400; } } else ca *= 1 - sm(0.06, 0.03, rem); }
      const vs = s.v; if (vs.length === 1) set(T[vs[0]], w); else { const first = 'iu'.includes(vs[0]), x = first ? sm(0.03, 0.13, tt) : sm(s.d * 0.62, s.d * 0.9, tt); set(T[vs[0]], w * (1 - x)); set(T[vs[1]], w * x); }
      const f0 = hz(P[j]); if (Ft[0] < f0 * 1.02) Ft[0] = f0 * 1.02; if (Ft[1] < f0 * 2 && f0 > 380) Ft[1] = mix(Ft[1], f0 * 2, 0.6);
      const q = init ? 0.06 : 1; init = true; let lev = 1e-6; // vowels glide; each is levelled so a narrow 'i' carries as well as an open 'a'
      for (let h = 1; h < 9; h++) { let w = 0; for (let z = 0; z < 4; z++) { const u = (h * f0 - Ft[z] * fs) / (Bt[z] * 0.7); w += Math.pow(10, Gt[z] / 10) / (1 + u * u); } lev += w / (h * h); }
      lvl += (Math.pow(0.35 / Math.sqrt(lev), 0.6) - lvl) * (i ? 0.05 : 1);
      for (let z = 0; z < 5; z++) {
        F[z] += (Ft[z] * fs - F[z]) * q; B[z] += (Bt[z] * 1.25 - B[z]) * q; G[z] += (Gt[z] - G[z]) * q; const bw = B[z] * (1 + f0 / 900), rr = Math.exp(-Math.PI * bw / sr), f = Math.min(F[z], sr * 0.46);
        a[z] = 2 * rr * Math.cos(TAU * f / sr); bb[z] = -rr * rr; g[z] = (1 - rr * rr) * 0.5 * Math.pow(10, G[z] / 20) * Math.pow(f / F[0], 0.55 + eff * 0.35) * (z % 2 ? -1 : 1);
      }
      { const rr = Math.exp(-Math.PI * 1400 / sr); nb = 2 * rr * Math.cos(TAU * Math.min(fnF, sr * 0.45) / sr); nbR = -rr * rr; }
      jit += (r() - 0.5) * 0.003 - jit * 0.1; dt = f0 * (1 + jit) / sr; sh = 1 + (r() - 0.5) * 0.08; am = A[j] * lvl;
    }
    caS += (ca - caS) * 0.004; ph += dt; if (ph >= 1) ph -= 1; // glottal flow derivative with a band-limited closure
    let s = ph < tp ? 0.5 * Math.PI / tp * Math.sin(Math.PI * ph / tp) : ph < te ? -jump * Math.sin(Math.PI / 2 * (ph - tp) / tn) : 0; const d = ph - te; if (d >= 0 && d < dt) { const t = d / dt; s -= jump * 0.5 * (1 - t) * (1 - t) * 1; } else if (d < 0 && d > -dt) { const t = 1 + d / dt; s += jump * 0.5 * t * t; }
    const nz = r() * 2 - 1, open = ph < te ? 1 : 0.35; tl += (s - tl) * kt; let x = (tl * 0.25 * sh + nz * (o.breath ?? 0.05) * open) * am * caS, y = 0;
    lpv += (x - lpv) * 0.9; x = lpv; const dx = x - x2; x2 = x1; x1 = x;
    for (let z = 0; z < 5; z++) { const yy = g[z] * dx + a[z] * y1[z] + bb[z] * y2[z]; y2[z] = y1[z]; y1[z] = yy; y += yy; }
    const nn = nz * 0.06 + nb * n1 + nbR * n2; n2 = n1; n1 = nn; b[i] = y * 3 + nn * fn * (o.cons ?? 0.5) * Math.max(am, 0.25) * 0.4;
  }
  return b;
}

// A body of singers on one line (or several lines). opts: type,n,oct (fraction singing an octave below), effort,width
export const choir = (p, o) => run(choirG(p, o));
export function* choirG(phrase, { sr = SR, type = 'tenor', n = 10, seed = 1, effort = 0.55, width = 1, below = 0, loose = 0.03, c = {}, breath = 0.05, cons = 0.5 } = {}) {
  const end = phrase.notes[phrase.notes.length - 1].t + phrase.notes[phrase.notes.length - 1].d + 0.6, L = buf(end, sr), R = buf(end, sr), r = rng(seed * 37 + 1);
  for (let i = 0; i < n; i++) {
    const low = i < Math.round(n * below), notes = low ? phrase.notes.map(q => ({ ...q, m: q.m - 12 })) : phrase.notes;
    const b = singer(notes, phrase.syl, end, sr, { type: low ? 'bass' : type, seed: seed * 100 + i, late: 0.05 + r() * loose * 2, fs: 0.94 + r() * 0.12, effort: cl(effort + (r() - 0.5) * 0.15), breath, cons: cons * 0.7, c: { jit: loose * 0.35, drift: 0.1, ...c } });
    spread(L, R, b, 0, (0.7 + r() * 0.5) * (low ? 1.2 : 1), n > 1 ? cl((i / (n - 1) - 0.5) * 2 * width * (i % 2 ? 1 : 0.9), -1, 1) : 0); yield;
  }
  return done([L, R], sr, 0.8);
}
// One voice alone, close: ornamented, breath in it, a long vibrato that arrives late.
export function solo(phrase, { sr = SR, type = 'alto', seed = 1, effort = 0.5, breath = 0.1, c = {} } = {}) {
  const end = phrase.notes[phrase.notes.length - 1].t + phrase.notes[phrase.notes.length - 1].d + 0.5;
  const b = singer(phrase.notes, phrase.syl, end, sr, { type, seed, effort, breath, cons: 0.35, late: 0.04, c: { port: 0.12, att: 0.14, rel: 0.3, vibR: 5.4, vibD: 0.55, vibDelay: 0.4, dip: 0.04, swell: 0.55, drift: 0.05, trillBy: 3, ...c } });
  biquad(b, sr, 'hp', 140); return done([b], sr, 0.8);
}

// ---------- shouts, screams, crowds: speech-like pitch arcs, pressed voice
export function shout(word, { sr = SR, n = 1, base = 55, arc = [0, 5, -3], dur = 0.5, seed = 1, type = 'tenor', effort = 1, loose = 0.03, breath = 0.18, rough = 0.5, len } = {}) {
  const ss = word.split('-').map(parseSyl), L = buf(dur + 0.5 + loose * 3, sr), R = buf(dur + 0.5 + loose * 3, sr), r = rng(seed * 411 + 5);
  for (let i = 0; i < n; i++) {
    const dd = dur * (0.92 + r() * 0.16), b0 = base + (r() - 0.5) * (n > 1 ? 7 : 1), steps = 7, w = len || ss.map((_, k) => k === ss.length - 1 ? 1.5 : 1), W = w.reduce((a, x) => a + x, 0); let t = 0;
    const syl = ss.map((s, k) => { const d = dd * w[k] / W, q = { t, d, ...s }; t += d; return q; });
    const notes = Array.from({ length: steps }, (_, k) => { const x = k / (steps - 1) * (arc.length - 1), j = Math.min(arc.length - 2, Math.floor(x)); return { t: dd * k / steps, d: dd / steps, m: b0 + mix(arc[j], arc[j + 1], x - j), v: 1 - 0.3 * k / steps }; });
    const b = singer(notes, syl, L.length / sr, sr, { type, seed: seed * 50 + i, late: 0.01 + r() * loose * 2, fs: 0.95 + r() * 0.12, effort, breath, cons: 0.9, c: { port: 0.1, att: 0.02, rel: 0.1, vibD: 0.05, dip: 0, swell: 0, drift: 0.2 } });
    if (rough) { let z = 0; for (let j = 0; j < b.length; j++) { z += (r() - 0.5) * 0.2 - z * 0.02; b[j] = Math.tanh(b[j] * 2.2) * (1 + z * rough * 2); } }
    spread(L, R, b, 0, 0.6 + r() * 0.5, n > 1 ? r() * 1.7 - 0.85 : 0);
  }
  return done(n > 1 ? [L, R] : [L], sr, 0.85);
}
export function murmur({ sr = SR, sec = 12, n = 14, seed = 1, base = 50, energy = 0.3, type = 'tenor' } = {}) { // many people talking at once, no word distinguishable
  const r = rng(seed * 97), L = buf(sec, sr), R = buf(sec, sr), cs = ['', 'm', 't', 'k', 'l', 's', 'n', 'p', 'r'], vs = 'aaeiou';
  for (let i = 0; i < n; i++) {
    let t = r() * 1.5; const b0 = base + r() * 12 - 4, notes = [], syl = [];
    while (t < sec - 0.6) { const words = 3 + (r() * 9 | 0), p0 = b0 + r() * 3; for (let k = 0; k < words && t < sec - 0.5; k++) { const d = 0.11 + r() * 0.16; notes.push({ t, d, m: p0 + (r() - 0.5) * 4 - k * 0.35, v: 0.5 + r() * 0.5 }); syl.push({ t, d, on: cs[r() * cs.length | 0], v: [vs[r() * 6 | 0]], co: '' }); t += d; } t += 0.3 + r() * (2.6 - energy * 2); notes[notes.length - 1].d *= 1.3; }
    const gate = new Float32Array(Math.ceil(sec * 50) + 2); for (const q of notes) for (let j = q.t * 50 | 0; j < (q.t + q.d) * 50; j++) if (j < gate.length) gate[j] = q.v;
    const b = singer(notes, syl, sec, sr, { type: r() < 0.25 && type !== 'bass' ? 'alto' : type, seed: seed * 30 + i, effort: 0.3 + energy * 0.5, breath: 0.12, fs: 0.94 + r() * 0.14, cons: 0.5, c: { port: 0.06, att: 0.02, vibD: 0, dip: 0.3, swell: 0, drift: 0.2 } });
    let e = 0; for (let j = 0; j < b.length; j++) { e += (gate[(j / sr * 50) | 0] - e) * 0.002; b[j] *= e; } spread(L, R, b, 0, 0.35 + r() * 0.8, r() * 1.8 - 0.9);
  }
  return done([L, R], sr, 0.7);
}
