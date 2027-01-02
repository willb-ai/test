// Pure sample-level DSP shared by the render worker and the main-thread fallback. No DOM, no WebAudio.
// Everything returns {sr, ch:[Float32Array(,Float32Array)]}. All pitches are MIDI numbers, all times seconds.
export const TAU = Math.PI * 2;
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export function rng(seed = 1) { let s = (seed >>> 0) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const run = g => { let r; do r = g.next(); while (!r.done); return r.value; }; // long renders are generators so a page without workers can slice them
export const buf = (sec, sr) => new Float32Array(Math.max(1, Math.ceil(sec * sr)));
const H = 32; // control hop in samples

// ---------- finishing
export function done(chs, sr, peak = 0.8, { tail = 0.02, dc = true } = {}) {
  let m = 1e-9;
  for (const c of chs) {
    if (dc) { let x1 = 0, y = 0; for (let i = 0; i < c.length; i++) { const x = c[i]; y = x - x1 + 0.9985 * y; x1 = x; c[i] = y; } }
    for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > m) m = a; }
  }
  const g = peak / m, f = Math.min(chs[0].length, Math.round(tail * sr));
  for (const c of chs) { const n = c.length; for (let i = 0; i < n; i++) c[i] *= g; for (let i = 0; i < f; i++) c[n - 1 - i] *= i / f; }
  return { sr, ch: chs };
}
export function makeLoop(chs, sr, xf) { // crossfade the last xf seconds into the head: seamless loop
  const k = Math.round(xf * sr);
  return chs.map(c => { const n = c.length - k, o = c.slice(0, n); for (let i = 0; i < k; i++) { const t = i / k; o[i] = c[i] * Math.sqrt(t) + c[n + i] * Math.sqrt(1 - t); } return o; });
}
export function addTo(dst, src, at, g = 1) { const o = Math.round(at); for (let i = Math.max(0, -o), n = Math.min(src.length, dst.length - o); i < n; i++) dst[o + i] += src[i] * g; }
export function spread(L, R, src, at, g, pan) { const a = (pan + 1) * Math.PI / 4; addTo(L, src, at, g * Math.cos(a)); addTo(R, src, at, g * Math.sin(a)); }

// ---------- filters (in place on a buffer)
export function biquad(x, sr, type, f, q = 0.707, gain = 0) {
  f = Math.min(f, sr * 0.48); const w = TAU * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gain / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
// swept state-variable filter: f is fn(seconds) evaluated at control rate
export function sweep(x, sr, type, f, q = 1) {
  let lo = 0, bp = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % H === 0) { g = Math.tan(Math.PI * Math.min(0.45, Math.max(10, f(i / sr)) / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = x[i] - lo, v1 = a1 * bp + a2 * v3, v2 = lo + a2 * bp + a3 * v3; bp = 2 * v1 - bp; lo = 2 * v2 - lo;
    x[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : x[i] - k * v1 - v2;
  }
  return x;
}
export function noise(sec, sr, seed = 1) { const r = rng(seed), b = buf(sec, sr); for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1; return b; }
export function env(x, sr, fn) { for (let i = 0; i < x.length; i++) x[i] *= fn(i / sr); return x; }
export const pluckEnv = (att, dec) => t => t < att ? t / att : Math.exp(-(t - att) / dec);
// sum of decaying partials: [[freq, decay, amp], ...]
export function modal(sec, sr, modes, { seed = 1, att = 0.0006, drop = 0, dropT = 0.03 } = {}) {
  const b = buf(sec, sr), r = rng(seed);
  for (const [f, d, a] of modes) {
    if (f > sr * 0.47) continue; const n = Math.min(b.length, Math.ceil(d * 7 * sr)); let ph = r() * 0.6;
    if (drop) { for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * f * (1 + drop * Math.exp(-t / dropT)) / sr; b[i] += a * Math.sin(ph) * Math.exp(-t / d) * Math.min(1, t / att); } }
    else { const w = TAU * f / sr, k = 2 * Math.cos(w), e = Math.exp(-1 / (d * sr)); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), g = a; for (let i = 0; i < n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; b[i] += y * g * Math.min(1, i / (att * sr)); g *= e; } }
  }
  return b;
}

// ---------- monophonic performance curve: how a player shapes a phrase
// notes: [{t,d,m,v,grace,scoop,trill}] -> control arrays (pitch, amp, seconds since onset)
export function contour(notes, total, sr, o = {}) {
  const { port = 0.05, att = 0.05, rel = 0.12, vibR = 5, vibD = 0.25, vibDelay = 0.25, dip = 0.2, drift = 0.06, seed = 1, late = 0, swell = 0.15, graceT = 0.085, scoopBy = 1.6, trillBy = 2, sep = false } = o;
  const n = Math.ceil(total * sr / H) + 2, P = new Float32Array(n), A = new Float32Array(n), O = new Float32Array(n), r = rng(seed * 7919 + 13);
  let k = 0, vp = r() * TAU, d1 = 0, d2 = 0, tp = 0, rate = vibR * (0.94 + r() * 0.12), last = 0;
  const N = notes.map(x => ({ ...x, t: x.t + late + (r() - 0.5) * 2 * (o.jit || 0) })); const dt = H / sr, end = N[N.length - 1].t + N[N.length - 1].d;
  for (let i = 0; i < n; i++) {
    const t = i * dt; while (k < N.length - 1 && t >= N[k + 1].t) { k++; if (r() < 0.5) rate = vibR * (0.92 + r() * 0.16); }
    const q = N[k], prev = k && !sep ? N[k - 1].m : q.m, tt = t - q.t;
    d1 += (r() - 0.5) * 0.02 - d1 * 0.004; d2 += (d1 - d2) * 0.05;
    let m = tt < 0 ? q.m : mix(prev, q.m, sm(0, port * (1 + Math.abs(q.m - prev) * 0.05), tt));
    if (q.grace != null) m = mix(q.grace, q.m, sm(graceT * 0.75, graceT * 1.25, tt));
    if (q.scoop && tt >= 0) m -= scoopBy * Math.exp(-tt / 0.075);
    const vd = vibD * sm(vibDelay, vibDelay + 0.5, tt); vp += TAU * rate * dt; let vib = Math.sin(vp) * vd;
    if (q.trill && tt > 0.18) { tp += TAU * 6.6 * dt; const s = Math.tanh(Math.sin(tp) * 3); m += trillBy * 0.5 * (s + 1) * sm(0.18, 0.4, tt); vib *= 0.2; }
    P[i] = m + vib + d2 * drift * 40;
    let a = (q.v ?? 1) * (tt < 0 ? 0 : 1); const pv = k ? N[k - 1].v ?? 1 : q.v ?? 1; if (k && tt < 0.12) a = mix(pv, q.v ?? 1, sm(0, 0.12, tt));
    const first = k === 0 || sep; a *= first ? sm(0, att, tt) : 1 - dip * Math.exp(-Math.pow(tt / 0.035, 2));
    a *= 1 + swell * (Math.sin(Math.PI * cl(tt / Math.max(0.2, q.d))) - 0.4) + vib * 0.18;
    if (sep) a *= 1 - sm(q.d - rel * 0.8, q.d + rel * 0.2, tt);
    a *= 1 - sm(end - rel * 0.5, end + rel, t);
    last += (a - last) * 0.45; A[i] = last; O[i] = tt < 0 ? 9 : tt;
  }
  return { P, A, O, H };
}

// ---------- breath flutes. kind: 'quena' (open, rich, singing) | 'antara' (stopped pipe, hollow, chiffy) | 'recorder'
export function flute(notes, { sr = 32000, kind = 'quena', seed = 1 } = {}) {
  const end = notes.reduce((a, q) => Math.max(a, q.t + q.d), 0) + 0.45;
  const cfg = {
    quena: { h: [1, 0.5, 0.3, 0.12, 0.07, 0.03], air: 0.05, tone: 0.5, chiff: 0.9, c: { port: 0.045, att: 0.07, rel: 0.16, vibR: 5.1, vibD: 0.3, vibDelay: 0.28, dip: 0.28, swell: 0.25 } },
    antara: { h: [1, 0.06, 0.34, 0.03, 0.14, 0.01], air: 0.055, tone: 0.95, chiff: 2.2, c: { sep: true, att: 0.03, rel: 0.12, vibR: 4.5, vibD: 0.06, vibDelay: 0.3, swell: 0.05 } },
    recorder: { h: [1, 0.12, 0.22, 0.04, 0.05, 0], air: 0.025, tone: 0.25, chiff: 0.5, c: { port: 0.02, att: 0.03, rel: 0.1, vibR: 4.6, vibD: 0.08, vibDelay: 0.4, dip: 0.5, swell: 0.05 } },
  }[kind];
  const one = (det, sd) => {
    const { P, A, O } = contour(notes, end, sr, { ...cfg.c, seed: sd, drift: kind === 'antara' ? 0.1 : 0.06 }), b = buf(end, sr), r = rng(sd * 31 + 5), h = cfg.h; let ph = r();
    const R = [0, 1, 2].map(() => ({ a: 0, b: 0, g: 0, y1: 0, y2: 0 })); let x1 = 0, x2 = 0, hp = 0, lp = 0, fl = 0, fl2 = 0;
    for (let i = 0; i < b.length; i++) {
      const j = (i / H) | 0, fr = (i % H) / H, on = O[j];
      if (i % H === 0) { const f = hz(P[j] + det); for (let q = 0; q < 3; q++) { const ff = Math.min(sr * 0.45, f * (kind === 'antara' ? 2 * q + 1 : q + 1)), bw = 40 + ff * 0.06, rr = Math.exp(-Math.PI * bw / sr); R[q].a = 2 * rr * Math.cos(TAU * ff / sr); R[q].b = -rr * rr; R[q].g = (1 - rr * rr) * 0.5 * Math.sqrt(300 / bw) * 3; } }
      const a = A[j] + (A[j + 1] - A[j]) * fr, m = P[j] + (P[j + 1] - P[j]) * fr, chiff = Math.exp(-on / 0.022) * cfg.chiff;
      fl += (r() - 0.5) * 0.02 - fl * 0.003; fl2 += (fl - fl2) * 0.02;
      const f = hz(m + det - 0.35 * Math.exp(-on / 0.03)); ph += f / sr; if (ph > 1) ph -= 1; const w = TAU * ph, br = cl(a * 1.05, 0.05, 1.4);
      let s = h[0] * Math.sin(w) + h[1] * br * Math.sin(2 * w + 0.4) + h[2] * br * br * Math.sin(3 * w + 0.9) + h[3] * br * br * br * Math.sin(4 * w + 0.2) + h[4] * br * br * br * Math.sin(5 * w) + h[5] * br * br * br * br * Math.sin(6 * w);
      s *= a * (1 - 0.55 * Math.exp(-on / 0.02)) * (1 + fl2 * 1.5);
      const nz = r() * 2 - 1, e = (a + 0.25 * chiff * a); let t = 0; for (let q = 0; q < 3; q++) { const z = R[q], y = z.g * (nz - x2) + z.a * z.y1 + z.b * z.y2; z.y2 = z.y1; z.y1 = y; t += y * (q ? 0.55 : 1); } x2 = x1; x1 = nz;
      hp = nz - lp; lp += (nz - lp) * 0.35; b[i] = s + e * (t * cfg.tone * (0.45 + chiff) + hp * cfg.air * (1 + chiff * 1.6));
    }
    return b;
  };
  if (kind !== 'antara') return done([biquad(one(0, seed), sr, 'pk', 1100, 0.8, kind === 'quena' ? 3 : 0)], sr, 0.8);
  const a = one(0.05, seed), c = one(-0.07, seed + 9), L = buf(end, sr), R = buf(end, sr); spread(L, R, a, 0, 0.8, -0.35); spread(L, R, c, sr * 0.012, 0.8, 0.35); return done([L, R], sr, 0.8);
}

// ---------- pututu (conch horn): lips, scoop, a brassy bloom and a tired fall
export function conch(notes, { sr = 24000, n = 1, seed = 1 } = {}) {
  const end = notes.reduce((a, q) => Math.max(a, q.t + q.d), 0) + 0.7, L = buf(end, sr), R = buf(end, sr);
  for (let v = 0; v < n; v++) {
    const ns = notes.map(x => ({ ...x, scoop: true })), { P, A, O } = contour(ns, end, sr, { port: 0.14, att: 0.16, rel: 0.35, vibR: 4.2, vibD: 0.12, vibDelay: 0.5, scoopBy: 4.5, dip: 0.3, swell: 0.3, seed: seed + v * 17, late: v * 0.045, drift: 0.14, jit: 0.02 });
    const b = buf(end, sr), r = rng(seed * 3 + v), stop = ns[ns.length - 1].t + ns[ns.length - 1].d, det = (r() - 0.5) * 0.5; let ph = 0, rg = 0, lp = 0; const amps = new Float32Array(18);
    for (let i = 0; i < b.length; i++) {
      const j = (i / H) | 0, t = i / sr, a = A[j], m = P[j] + det - 2.5 * sm(stop - 0.12, stop + 0.4, t);
      if (i % H === 0) { const f = hz(m), br = cl(a) * (1 - 0.4 * Math.exp(-O[j] / 0.15)); for (let k = 1; k < 18; k++) { const fk = k * f; amps[k] = fk > sr * 0.45 ? 0 : Math.exp(-(k - 1) * mix(0.95, 0.24, br)) * (1 + 1.6 * Math.exp(-Math.pow((fk - 720) / 260, 2)) + 0.7 * Math.exp(-Math.pow((fk - 1500) / 350, 2))); } }
      rg += (r() - 0.5) * 0.12 - rg * 0.02; ph += hz(m) / sr; if (ph > 1) ph -= 1; const w = TAU * ph * 1; let s = 0; for (let k = 1; k < 18; k++) if (amps[k] > 0.004) s += amps[k] * Math.sin(w * k + k * k * 0.15);
      const nz = r() * 2 - 1; lp += (nz - lp) * 0.2; b[i] = a * (s * (1 + rg * 0.5) + lp * 0.5 * (1 + 2 * Math.exp(-O[j] / 0.06)));
    }
    spread(L, R, b, 0, 1, n > 1 ? (v / (n - 1) - 0.5) * 1.2 : 0);
  }
  return done([L, R], sr, 0.8);
}

// ---------- vihuela de mano: Karplus-Strong, paired gut courses, pluck point, small waisted body
export function pluck(m, { sr = 32000, v = 0.7, seed = 1, dur = 0, course = true, body = 1 } = {}) {
  const f = hz(m), T = cl(5.2 - (m - 40) * 0.07, 1.5, 5.2), sec = Math.min(dur || T, T) + 0.15, out = buf(sec, sr), strings = course ? (m < 53 ? [0, 12.02] : [0, 0.045]) : [0];
  strings.forEach((det, si) => {
    const ff = f * Math.pow(2, det / 12), N = sr / ff, r = rng(seed * 101 + si * 7 + m), sm1 = mix(0.5, 0.32, v), D = N - sm1, n = Math.floor(D - 0.2), fr = D - n, ap = (1 - fr) / (1 + fr), dl = new Float32Array(n), ex = new Float32Array(n);
    let lp = 0; const k = mix(0.22, 0.62, v); for (let i = 0; i < n; i++) { const tri = i < n * 0.16 ? 1 : -0.19; lp += ((r() * 2 - 1) * 0.75 + tri * 0.6 - lp) * k; ex[i] = lp; }
    const pp = Math.max(1, Math.round(n * 0.17)); let mean = 0; for (let i = 0; i < n; i++) { dl[i] = ex[i] - 0.85 * ex[(i - pp + n) % n]; mean += dl[i]; } mean /= n; for (let i = 0; i < n; i++) dl[i] -= mean;
    const g = Math.pow(10, -3 / (ff * T * (si ? 0.8 : 1))); let p = 0, x1 = 0, ax = 0, ay = 0; const off = Math.round(si * 0.007 * sr), ga = si ? (m < 53 ? 0.4 : 0.8) : 1;
    for (let i = off; i < out.length; i++) { const x = dl[p], y = g * ((1 - sm1) * x + sm1 * x1); x1 = x; const z = ap * y + ax - ap * ay; ax = y; ay = z; dl[p] = z; if (++p >= n) p = 0; out[i] += x * ga; }
  });
  if (body) { const dry = out.slice(); biquad(out, sr, 'pk', 118, 2.2, 5); biquad(out, sr, 'pk', 225, 2.5, 5); biquad(out, sr, 'pk', 430, 2, 3); biquad(out, sr, 'pk', 2400, 1, 2); for (let i = 0; i < out.length; i++) out[i] = out[i] * 0.85 + dry[i] * 0.15; }
  const r = rng(seed + 77), nl = Math.round(0.012 * sr); for (let i = 0; i < nl; i++) out[i] += (r() * 2 - 1) * 0.05 * (1 - i / nl) * v; // flesh of the finger
  env(out, sr, t => 1 - sm(sec - 0.25, sec, t)); return done([out], sr, 0.8);
}

// ---------- bowed consort / sackbuts / organ. voices: [ [notes], [notes], ... ]
export const ens = (v, o) => run(ensG(v, o));
export function* ensG(voices, { sr = 24000, kind = 'viol', n = 3, seed = 1, soft = 0.5 } = {}) {
  const end = voices.reduce((a, v) => v.reduce((b, q) => Math.max(b, q.t + q.d), a), 0) + (kind === 'brass' ? 0.5 : 0.9), L = buf(end, sr), R = buf(end, sr), K = kind === 'brass';
  const c = K ? { port: 0.03, att: 0.07, rel: 0.18, vibD: 0.06, vibDelay: 0.5, dip: 0.35, swell: 0.22 } : { port: 0.07, att: mix(0.14, 0.5, soft), rel: 0.45, vibD: 0.14, vibR: 5.3, vibDelay: 0.3, dip: 0.12, swell: 0.3 };
  for (let vi = 0; vi < voices.length; vi++) {
    const notes = voices[vi]; for (let p = 0; p < n; p++) {
      const sd = seed + vi * 131 + p * 17, r = rng(sd), { P, A, O } = contour(notes, end, sr, { ...c, seed: sd, jit: K ? 0.008 : 0.02, late: r() * 0.02, drift: 0.05 }), b = buf(end, sr), det = (r() - 0.5) * (K ? 0.1 : 0.16);
      let ph = r(), l1 = 0, l2 = 0, l3 = 0, kf = 0.1, nl = 0, dt = 0.01, a0 = 0;
      for (let i = 0; i < b.length; i++) {
        const j = (i / H) | 0;
        if (i % H === 0) { const f = hz(P[j] + det); dt = f / sr; const a = A[j], fc = K ? f * (1.4 + 12 * a * a * (1 + 0.5 * Math.exp(-O[j] / 0.05))) : mix(900, 500, soft) + f * 1.8 + a * a * mix(4600, 1000, soft); kf = 1 - Math.exp(-TAU * Math.min(fc, sr * 0.4) / sr); }
        ph += dt; if (ph >= 1) ph -= 1; let s = 2 * ph - 1; if (ph < dt) { const t = ph / dt; s -= t + t - t * t - 1; } else if (ph > 1 - dt) { const t = (ph - 1) / dt; s -= t * t + t + t + 1; }
        a0 += (A[j] - a0) * 0.05; const nz = r() * 2 - 1; nl += (nz - nl) * 0.3; l1 += (s + (K ? 0.01 : 0.055) * (nz - nl) * (1 + 3 * Math.exp(-O[j] / 0.05)) - l1) * kf; l2 += (l1 - l2) * kf; if (K) { l3 += (l2 - l3) * kf; b[i] = l3 * a0; } else b[i] = l2 * a0;
      }
      const spreadP = (voices.length > 1 ? (vi / (voices.length - 1) - 0.5) * 0.9 : 0) + (n > 1 ? (p / (n - 1) - 0.5) * 0.7 : 0); spread(L, R, b, 0, 1 / Math.sqrt(1 + vi * 0.25), cl(spreadP, -0.9, 0.9)); yield;
    }
  }
  for (const b of [L, R]) if (K) { biquad(b, sr, 'pk', 620, 1.2, 4); biquad(b, sr, 'hp', 60); } else { biquad(b, sr, 'pk', 290, 1.6, 4); biquad(b, sr, 'pk', 520, 2, 3); biquad(b, sr, 'pk', 1250, 1.2, -4); biquad(b, sr, 'hp', 38); }
  return done([L, R], sr, 0.8);
}
export function organ(voices, { sr = 24000, seed = 1 } = {}) {
  const end = voices.reduce((a, v) => v.reduce((b, q) => Math.max(b, q.t + q.d), a), 0) + 0.3, L = buf(end, sr), R = buf(end, sr), dr = [[1, 1], [2, 0.6], [3, 0.22], [4, 0.38], [6, 0.1], [8, 0.16], [0.5, 0.35]];
  voices.forEach((ns, vi) => { for (const q of ns) { const n = Math.ceil((q.d + 0.25) * sr), b = new Float32Array(n), r = rng(seed + vi + q.m); for (const [h, a] of dr) { const f = hz(q.m) * h * (1 + (r() - 0.5) * 0.0016); if (f > sr * 0.45) continue; const w = TAU * f / sr, k = 2 * Math.cos(w), p0 = r() * TAU; let y1 = Math.sin(p0 - w), y2 = Math.sin(p0 - 2 * w); const at = (0.02 + 0.03 / h) * sr; for (let i = 0; i < n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; b[i] += y * a * Math.min(1, i / at); } }
    let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, nz = r() * 2 - 1; lp += (nz - lp) * 0.4; b[i] = (b[i] + (nz - lp) * (0.02 + 0.5 * Math.exp(-t / 0.018))) * (1 - sm(q.d - 0.02, q.d + 0.2, t)); } spread(L, R, b, q.t * sr, 1, ((vi * 0.37) % 1 - 0.5) * 0.8); } });
  return done([L, R], sr, 0.8);
}

// ---------- skins
export function skin(size = 0.5, { sr = 32000, v = 0.8, seed = 1, rim = 0 } = {}) { // size 0 tinya .. 1 great wankar
  const r = rng(seed * 57 + 3), f = mix(210, 52, Math.pow(size, 0.7)) * (0.985 + r() * 0.03), d = mix(0.06, 0.27, size), sec = d * 6 + 0.12;
  const ms = [[1, 1, 1], [1.593, 0.6, 0.62], [2.135, 0.45, 0.4], [2.295, 0.35, 0.3], [2.653, 0.28, 0.22], [2.917, 0.24, 0.2], [3.5, 0.18, 0.15], [4.06, 0.15, 0.1]].map(([q, dd, a]) => [f * q * (0.99 + r() * 0.02), d * dd, a * (0.75 + r() * 0.5) * Math.pow(v, (q - 1) * 0.7)]);
  const b = modal(sec, sr, ms, { seed, drop: 0.16 + 0.45 * v * (0.4 + size), dropT: 0.022 + size * 0.02, att: 0.0012 });
  const nz = noise(0.09, sr, seed + 5); sweep(nz, sr, 'lp', t => mix(4200, 1400, size) * (0.3 + v) * Math.exp(-t / 0.03) + 120, 0.8); env(nz, sr, pluckEnv(0.0008, mix(0.012, 0.026, size))); addTo(b, nz, 0, 1.1 * (0.4 + v));
  const ck = noise(0.03, sr, seed + 8); biquad(ck, sr, 'bp', mix(3600, 2300, size), 0.7); env(ck, sr, pluckEnv(0.0004, 0.0045)); addTo(b, ck, 0, 1.5 * v * v); // stick on hide
  if (rim) { const k = modal(0.12, sr, [[840, 0.018, 0.8], [1320, 0.012, 0.6], [2450, 0.008, 0.4]], { seed }); addTo(b, k, 0, rim); }
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * (1 + v)); return b;
}
export function drum(size, o = {}) { const sr = o.sr || 32000; return done([skin(size, { ...o, sr })], sr, 0.9); }
export function massed(size, { sr = 32000, v = 0.8, n = 6, seed = 1, slop = 0.022 } = {}) { const r = rng(seed * 13), sec = mix(0.6, 3, size), L = buf(sec, sr), R = buf(sec, sr); for (let i = 0; i < n; i++) spread(L, R, skin(size * (0.9 + r() * 0.14), { sr, v: v * (0.8 + r() * 0.3), seed: seed * 20 + i }), r() * slop * sr, 0.5 + r() * 0.5, (i / Math.max(1, n - 1) - 0.5) * 1.5); return done([L, R], sr, 0.9); }
export function colossus({ sr = 32000, seed = 1, v = 1 } = {}) { // the earth struck once
  const sec = 4.2, r = rng(seed * 77), L = buf(sec, sr), R = buf(sec, sr), sub = buf(sec, sr); let ph = 0;
  for (let i = 0; i < sub.length; i++) { const t = i / sr; ph += (36 + 62 * Math.exp(-t / 0.045)) / sr; sub[i] = Math.tanh(Math.sin(TAU * ph) * 1.8 * Math.exp(-t / 0.85)) * Math.min(1, t / 0.003); }
  spread(L, R, sub, 0, 1.25, 0); for (let i = 0; i < 9; i++) spread(L, R, skin(0.72 + r() * 0.28, { sr, v: v * (0.7 + r() * 0.3), seed: seed * 40 + i }), r() * 0.018 * sr, 0.55, (i / 8 - 0.5) * 1.7);
  for (const [b, s] of [[L, 1], [R, 2]]) { const nz = noise(1.6, sr, seed * 3 + s); sweep(nz, sr, 'lp', t => 2600 * Math.exp(-t / 0.12) + 130, 0.7); env(nz, sr, t => Math.min(1, t / 0.002) * (Math.exp(-t / 0.05) + 0.16 * Math.exp(-t / 0.5))); addTo(b, nz, 0, 1.5); }
  return done([L, R], sr, 0.95);
}
export function stomp({ sr = 32000, seed = 1, n = 40 } = {}) { // ranks of bare feet
  const r = rng(seed * 991), L = buf(0.9, sr), R = buf(0.9, sr); for (let i = 0; i < n; i++) { const f = 55 + r() * 60, b = modal(0.3, sr, [[f, 0.05, 1], [f * 2.3, 0.02, 0.4]], { seed: i, drop: 0.5, dropT: 0.02 }); spread(L, R, b, Math.abs(r() + r() - 1) * 0.05 * sr, 0.3 + r() * 0.6, r() * 1.8 - 0.9); }
  for (const [b, s] of [[L, 1], [R, 2]]) { const nz = noise(0.5, sr, seed + s * 9); biquad(nz, sr, 'bp', 900, 0.5); env(nz, sr, pluckEnv(0.02, 0.09)); addTo(b, nz, 0, 3.5); } return done([L, R], sr, 0.85);
}
export function seeds({ sr = 32000, seed = 1, v = 0.7, n = 46, len = 0.16 } = {}) { // ankle rattles of forest pods
  const r = rng(seed * 71), L = buf(len + 0.15, sr), R = buf(len + 0.15, sr); for (let i = 0; i < n; i++) { const f = 2300 + r() * 3800, b = modal(0.03, sr, [[f, 0.0035, 1], [f * 1.47, 0.002, 0.6]], { seed: i, att: 0.0002 }); spread(L, R, b, (Math.pow(r(), 1.7) * len) * sr, (0.2 + r()) * v, r() * 1.4 - 0.7); } return done([L, R], sr, 0.7);
}

// ---------- metal
export function bell(m, { sr = 32000, kind = 'church', v = 0.8, seed = 1 } = {}) {
  const f = hz(m), r = rng(seed + m), big = cl((72 - m) / 36); let ms, sec;
  if (kind === 'church') { const T = mix(1.1, 4.2, big); sec = T * 2.6; ms = [[0.5, 1.5, 0.55], [1, 1, 0.8], [1.19, 0.85, 0.75], [1.5, 0.5, 0.28], [2, 0.62, 1], [2.52, 0.3, 0.35], [2.66, 0.27, 0.3], [3.01, 0.22, 0.5], [4.16, 0.14, 0.35], [5.43, 0.09, 0.25], [6.8, 0.06, 0.18], [8.2, 0.04, 0.12]].flatMap(([q, d, a]) => { const s = 1 + (r() - 0.5) * 0.0028; return [[f * q, T * d, a * 0.6], [f * q * s, T * d * 0.95, a * 0.45]]; }); }
  else if (kind === 'gold') { sec = 4.5; ms = [[1, 1.3, 1], [1.0023, 1.25, 0.8], [2.74, 0.55, 0.28], [5.38, 0.25, 0.15], [8.9, 0.1, 0.06]].map(([q, d, a]) => [f * q, d, a]); }
  else { sec = 0.5; ms = [[1, 0.09, 1], [1.34, 0.07, 0.7], [2.11, 0.05, 0.5], [2.9, 0.03, 0.4]].map(([q, d, a]) => [f * q * (0.97 + r() * 0.06), d, a]); }
  const b = modal(sec, sr, ms, { seed, att: kind === 'gold' ? 0.012 : 0.0008 }); if (kind === 'church') { const k = noise(0.03, sr, seed); biquad(k, sr, 'bp', 2400, 0.8); env(k, sr, pluckEnv(0.0004, 0.006)); addTo(b, k, 0, 1.4 * v); } return done([b], sr, 0.8, { tail: 0.3 });
}

// ---------- sustained beds
export function drone(ms, dur, { sr = 24000, seed = 1, fade = 2.5, grit = 0.35, air = 0.1 } = {}) { // sub-bass organism: slow partials that breathe against each other
  const sec = dur + fade, L = buf(sec, sr), R = buf(sec, sr), r = rng(seed * 41);
  for (const m of ms) { const f = hz(m); for (let h = 1; h <= 9; h++) for (let s = 0; s < 2; s++) { const ff = f * h * (1 + (r() - 0.5) * 0.004); if (ff > 900) continue; const a = Math.pow(h, -mix(2.1, 0.95, grit)) * (ff < 30 ? 0.6 : 1), w = TAU * ff / sr, k = 2 * Math.cos(w), p0 = r() * TAU, l1 = 0.04 + r() * 0.13, l2 = r() * TAU, dep = h < 2 ? 0.25 : 0.7; let y1 = Math.sin(p0 - w), y2 = Math.sin(p0 - 2 * w), g = 1; const c = s ? L : R, o = s ? R : L; for (let i = 0; i < c.length; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; if (i % 64 === 0) g = a * (1 - dep * (0.5 + 0.5 * Math.sin(TAU * l1 * i / sr + l2))); c[i] += y * g; o[i] += y * g * 0.45; } } }
  if (air) for (const [b, s] of [[L, 1], [R, 2]]) { const nz = noise(sec, sr, seed * 5 + s); sweep(nz, sr, 'bp', t => 260 + 130 * Math.sin(t * 0.37 + s * 2), 1.2); addTo(b, nz, 0, air * ms.length); }
  for (const b of [L, R]) env(b, sr, t => sm(0, fade, t) * (1 - sm(dur, dur + fade, t))); return done([L, R], sr, 0.7);
}

// ---------- rooms: impulse responses. Energy-normalised stereo.
export function impulse(kind, sr) {
  const P = { cathedral: { T: 5.2, hi: 1.5, pre: 0.035, sec: 5.5, er: 14, erT: 0.14, erG: 0.5, lp: 7500 }, canyon: { T: 4.4, hi: 0.9, pre: 0.09, sec: 5.5, er: 9, erT: 1.35, erG: 1.5, lp: 4200, late: 0.3 }, chamber: { T: 1.3, hi: 0.6, pre: 0.008, sec: 1.5, er: 12, erT: 0.05, erG: 0.8, lp: 6500 } }[kind], ch = [];
  for (let c = 0; c < 2; c++) {
    const b = buf(P.sec, sr), r = rng(c * 97 + kind.length * 11); let l1 = 0, l2 = 0, l3 = 0; const k1 = 1 - Math.exp(-TAU * 320 / sr), k2 = 1 - Math.exp(-TAU * 2200 / sr), k3 = 1 - Math.exp(-TAU * P.lp / sr), st = P.pre * sr;
    for (let i = st | 0; i < b.length; i++) { const t = (i - st) / sr, n = r() * 2 - 1; l1 += (n - l1) * k1; l2 += (n - l2) * k2; l3 += (n - l3) * k3; const lo = l1, mi = l2 - l1, hi = l3 - l2, build = P.late ? sm(0, 0.9, t) * 0.8 + 0.2 : sm(0, 0.03, t); b[i] = build * (P.late || 0.32) * (lo * 1.5 * Math.exp(-6.9 * t / (P.T * 1.1)) + mi * Math.exp(-6.9 * t / P.T) + hi * Math.exp(-6.9 * t / P.hi)); }
    for (let e = 0; e < P.er; e++) { const t = P.pre + Math.pow((e + r() * 0.7 + 0.2) / P.er, 1.4) * P.erT, g = P.erG * Math.exp(-2.2 * t / (P.erT + 0.1)) * (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), w = Math.max(2, Math.round((kind === 'canyon' ? 0.0011 + t * 0.006 : 0.0002) * sr)), nz = rng(e * 7 + c); for (let i = 0; i < w * 4; i++) { const o = Math.round(t * sr) + i; if (o < b.length) b[o] += g * (kind === 'canyon' ? (nz() * 2 - 1) * Math.exp(-i / w) / Math.sqrt(w) * 1.6 : i < 2 ? 0.5 : 0); } }
    if (kind === 'canyon') biquad(b, sr, 'lp', 3400, 0.6); biquad(b, sr, 'hp', kind === 'cathedral' ? 55 : 80); ch.push(b);
  }
  let e = 0; for (const b of ch) for (let i = 0; i < b.length; i++) e += b[i] * b[i]; const g = 1 / Math.sqrt(e / 2); for (const b of ch) for (let i = 0; i < b.length; i++) b[i] *= g; return { sr, ch };
}
