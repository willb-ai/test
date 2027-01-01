// The pen. A page is a list of ink, wash and scrape operations in a 1000 x 1414 space (the real 14.5 x 20.5 cm leaf),
// so it can be rendered at any size, drawn on stroke by stroke, and never changes between visits (seeded by page id).
import { rng, clamp } from '../core/ctx.js';
import { CAPS, MIN, DIG } from './codex_hand.js';
export const W = 1000, H = 1414;
/** pigments as they were when wet (docs/research/09 section 6); paper is kept pale and nearly neutral */
export const C = { crim: '#a81d3f', verm: '#d8452a', brick: '#b9552f', orp: '#f0bf2a', ochre: '#c99b42', azur: '#3b70b8', sky: '#8fb4d6', indigo: '#2c4470', green: '#5a9a4b', verd: '#3f8f83', silver: '#55575c', rose: '#eec6b4', skin: '#d9a684', tan: '#c08a5c', dark: '#3a2c26', hair: '#241c19', bone: '#f6f1e2', plum: '#6d2a52', stone: '#b9b2a2', umber: '#7b5a3e', orange: '#e08a2c' };
export const I = { a: '#1c1510', thin: '#4a3829', sec: '#2b211a', friar: '#73472a', cens: '#33353b', red: '#b23f34', later: '#15171c' };
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** sample a path: points are [x,y] (smooth) or [x,y,1] (corner). Catmull-Rom between corners. */
export function spl(p, closed, n = 7) {
  const N = p.length, out = []; if (N < 3 && !closed) return p.map(q => [q[0], q[1]]);
  const g = i => closed ? p[(i + N) % N] : p[clamp(i, 0, N - 1)], m = closed ? N : N - 1;
  for (let i = 0; i < m; i++) {
    const b = g(i), c = g(i + 1), a = b[2] ? b : g(i - 1), d = c[2] ? c : g(i + 2), st = b[2] && c[2] ? 1 : n;
    for (let j = 0; j < st; j++) { const t = j / st, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); }
  }
  if (!closed) out.push([p[N - 1][0], p[N - 1][1]]); return out;
}
export const ell = (x, y, rx, ry = rx, n = 10, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 6.2832; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
export const box = (x, y, w, h) => [[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]];
export const pol = p => p.map(q => [q[0], q[1], 1]);

export class Page {
  constructor(id) { this.id = id; this.ops = []; this.r = rng(hash(id)); this.M = [1, 0, 0, 1, 0, 0]; this.S = []; this.pw = 1; this.clip = null; this.wood = false; this.lab = true; this.col = I.a; }
  rr(a, b) { return a + (b - a) * this.r(); }
  pick(a) { return a[this.r() * a.length | 0]; }
  /** local group: translate, scale (negative fx mirrors), rotate */
  at(x, y, s, fn, fx = 1, rot = 0) {
    const m = this.M, c = Math.cos(rot), n = Math.sin(rot), A = [c * s * fx, n * s * fx, -n * s, c * s, x, y]; const pw = this.pw;
    this.M = [m[0] * A[0] + m[2] * A[1], m[1] * A[0] + m[3] * A[1], m[0] * A[2] + m[2] * A[3], m[1] * A[2] + m[3] * A[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    fn(this); this.M = m; this.pw = pw; return this;
  }
  get k() { return Math.hypot(this.M[0], this.M[1]); }
  X(p) { const m = this.M; return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]; }
  clipTo(pts, fn) { const o = this.clip; this.clip = { p: pts.map(q => this.X(q)), up: o }; fn(this); this.clip = o; }
  _op(o) { o.clip = this.clip; this.ops.push(o); return o; }
  /** resample to even steps, add the slow wobble of a hand, give width by pressure */
  _rib(q, w, { taper = 1, wob = 1, closed = false, nib = 0, over = 0 } = {}) {
    let L = 0; const d = [0]; for (let i = 1; i < q.length; i++) { L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); d.push(L); } if (L < .4) { q = [q[0], [q[0][0] + 1, q[0][1] + .6]]; d[1] = L = 1.2; d.length = 2; }
    const st = clamp(L / 90, 1.6, 6), n = Math.max(2, Math.ceil(L / st)) + 1, c = new Float32Array(n * 2), h = new Float32Array(n); let j = 0;
    const A = (this.wood ? .5 : 1) * wob * Math.min(1.25, L / 70), f1 = 6.28 / this.rr(60, 110), f2 = 6.28 / this.rr(24, 40), p1 = this.r() * 6.28, p2 = this.r() * 6.28, p3 = this.r() * 6.28;
    for (let i = 0; i < n; i++) {
      const s = L * i / (n - 1); while (j < d.length - 2 && d[j + 1] < s) j++; const t = (s - d[j]) / (d[j + 1] - d[j] || 1), a = q[j], b = q[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const e = closed ? Math.min(1, Math.min(s, L - s) / 14) : 1, o = A * e * (Math.sin(s * f1 + p1) + .4 * Math.sin(s * f2 + p2));
      c[i * 2] = a[0] + dx * t - dy / l * o; c[i * 2 + 1] = a[1] + dy * t + dx / l * o;
      let pr = 1 + .16 * Math.sin(s * f1 * 1.7 + p3); if (nib) pr = .34 + .82 * Math.abs(Math.sin(Math.atan2(dy, dx) + .66)) + .06 * Math.sin(s * .5 + p3);
      if (taper && !closed) pr *= Math.min(1, .55 + s / (w * 3)) * Math.min(1, .35 + (L - s) / (w * (5 * taper)));
      h[i] = w * .5 * pr;
    } return { c, h, L };
  }
  line(pts, o = {}) { const w = (o.w || 2.3) * this.pw * (this.wood ? 1.55 : 1), q = spl(pts, o.closed).map(p => this.X(p)); if (o.closed) q.push(q[0]); this._op({ t: 'i', s: [this._rib(q, w, o)], col: o.col || this.col, a: o.a ?? .94 }); return this; }
  lines(arr, o) { for (const a of arr) this.line(a, o); return this; }
  /** closed part: scrapes what is under it, lays wash, then contour */
  shape(pts, o = {}) {
    const q = spl(pts, true).map(p => this.X(p));
    if (o.erase !== false) this._op({ t: 'e', p: q });
    if (o.fill) this._op({ t: 'w', p: q, col: o.fill, a: o.fa ?? .9, j: this.rr(-1.6, 1.6), j2: this.rr(-1.4, 1.4), sd: this.r() * 1e6 | 0 });
    if (o.hatch) this.hatch(pts, o.hatch === true ? {} : o.hatch);
    if (o.w !== 0) this.line(pts, { ...o, closed: true }); return this;
  }
  wash(pts, col, a = .85) { const q = spl(pts, true).map(p => this.X(p)); this._op({ t: 'w', p: q, col, a, j: this.rr(-1.6, 1.6), j2: this.rr(-1.4, 1.4), sd: this.r() * 1e6 | 0 }); return this; }
  scrape(pts) { this._op({ t: 'e', p: spl(pts, true).map(p => this.X(p)) }); return this; }
  /** parallel strokes clipped to a shape; gap in page px */
  hatch(pts, { ang = .5, gap = 6.5, w = 1.3, col, a = .8, cross, fan = .03, skip = 0 } = {}) {
    if (this.wood) { w *= 1.6; gap *= 1.15; }
    const q = spl(pts, true, 4).map(p => this.X(p)), c = Math.cos(ang), s = Math.sin(ang), R = q.map(p => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c]); let y0 = 1e9, y1 = -1e9; for (const p of R) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const L = []; for (let y = y0 + gap * .5; y < y1; y += gap * this.rr(.82, 1.18)) { const xs = []; for (let i = 0; i < R.length; i++) { const A = R[i], B = R[(i + 1) % R.length]; if ((A[1] > y) !== (B[1] > y)) xs.push(A[0] + (y - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); } xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) { if (this.r() < skip) continue; const a0 = xs[i] + this.rr(0, 3), a1 = xs[i + 1] - this.rr(0, 4); if (a1 - a0 < 2) continue; const d = (a1 - a0) * this.rr(-fan, fan); L.push([a0 * c - y * s, a0 * s + y * c, a1 * c - (y + d) * s, a1 * s + (y + d) * c]); } }
    this._op({ t: 'h', L, w: w * this.pw, col: col || this.col, a }); if (cross) this.hatch(pts, { ang: ang + 1.35, gap, w, col, a, skip }); return this;
  }
  /** free straight strokes in local space: [x0,y0,x1,y1] */
  ticks(arr, w = 1.5, a = .85, col) { this._op({ t: 'h', L: arr.map(l => { const p = this.X(l), q = this.X([l[2], l[3]]); return [p[0], p[1], q[0], q[1]]; }), w: w * this.pw * (this.wood ? 1.5 : 1), col: col || this.col, a }); return this; }
  dot(x, y, r = 2, col) { const q = ell(x, y, r, r, 7).map(p => this.X(p)); this._op({ t: 'f', p: q, col: col || this.col }); return this; }
  solid(pts, col, a = .93) { this._op({ t: 'f', p: spl(pts, true).map(p => this.X(p)), col: col || this.col, a }); return this; }

  // ------------------------------------------------------------------ writing. Letters are skeletons followed by a cut nib.
  _word(str, x, y, size, o) {
    const caps = o.caps, S = [], k = size / (caps ? 14 : 10), sl = o.slant ?? (caps ? 0 : .12), up = []; let cx = x;
    for (let i = 0; i < str.length; i++) {
      let ch = str[i], g, kk = k, y0 = y; if (ch === ' ') { cx += size * (caps ? .42 : .62); continue; }
      if (/[0-9]/.test(ch)) { g = DIG[ch]; kk = k * (caps ? 1 : .95); } else if (caps) g = CAPS[ch] || CAPS['·']; else if (CAPS[ch] && /[A-ZÑÇ]/.test(ch)) { g = CAPS[ch]; kk = k * 1.08; } else { if (ch === 's' && i < str.length - 1 && /[a-z]/.test(str[i + 1]) && o.longs !== false) ch = 'ſ'; g = MIN[ch] || MIN['.']; }
      const jy = this.rr(-.05, .05) * size, js = this.rr(.94, 1.06); for (const st of g.s) { const q = spl(st.p.map(p => [p[0], p[1], st.k ? 1 : 0]), false, 4).map(p => { const X = cx + (p[0] + p[1] * sl) * kk * js, Y = y0 + jy - p[1] * kk * js; return o.rot ? this.X([o.rot[0] + (X - o.rot[0]) * o.rot[2] - (Y - o.rot[1]) * o.rot[3], o.rot[1] + (X - o.rot[0]) * o.rot[3] + (Y - o.rot[1]) * o.rot[2]]) : this.X([X, Y]); }); if (Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < size * .2 * this.k && st.p.length < 3) { const r = (o.w || size * .13) * this.k * .8, a = q[0], b = q[q.length - 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; S.push(this._rib([[m[0] - r * .7, m[1] + r * .5], m, [m[0] + r * .7, m[1] - r * .5]], r * 2, { wob: .1, nib: 0, taper: 0 })); continue; } S.push(this._rib(q, (o.w || size * (caps ? .125 : .13)) * this.k, { wob: .25, nib: 1, taper: .5 })); }
      cx += (g.w + (caps ? 3.1 : .7)) * kk * (o.track || 1);
    } if (S.length) this._op({ t: 'i', s: S, col: o.col || this.col, a: o.a ?? .95, txt: 1, halo: o.halo }); return cx;
  }
  /** width in page units of a run of text */
  measure(str, size, caps) { str = norm(str, caps); let w = 0; const k = size / (caps ? 14 : 10); for (const ch of str) { if (ch === ' ') { w += size * (caps ? .42 : .62); continue; } const c = caps || /[A-ZÑÇ]/.test(ch), g = /[0-9]/.test(ch) ? DIG[ch] : c ? CAPS[ch] || CAPS['·'] : MIN[ch] || MIN['.']; w += (g.w + (caps ? 3.1 : .7)) * k * (c && !caps ? 1.08 : 1); } return w; }
  /** roman capitals: titles and labels on bodies. Backwards N, V for U, points between words */
  cap(str, x, y, size = 20, o = {}) { str = norm(str, true); const w = this.measure(str, size, true) * (o.track || 1); let s = size, tr = 1; if (o.fit && w > o.fit) { s = size * Math.max(.72, o.fit / w); tr = Math.min(1, o.fit / (this.measure(str, s, true))); } else if (o.fill && o.fit) tr = Math.min(1.5, o.fit / w); const ww = this.measure(str, s, true) * tr, x0 = o.al === 'c' ? x - ww / 2 : o.al === 'r' ? x - ww : x; const a = o.r || 0; if (this.lab && !a && o.room !== false && !this.slip([x0 - 9, y - s - 9, ww + 18, s + 18])) this._op({ t: 'k', p: [[x0 - 7, y - s - 6], [x0 + ww + 3, y - s - 7], [x0 + ww + 5, y + 6], [x0 - 6, y + 7]].map(p => this.X(p)) }); this._split(str, x0, y, s, { ...o, caps: 1, track: tr, rot: a ? [x, y, Math.cos(a), Math.sin(a)] : null }); return this; }
  /** on a dark ground the writer left the paper bare for his words */
  slip(b) { if (!this.chip) return false; const [x, y, w, h] = b, q = [[x, y, 1], [x + w, y + this.rr(-2, 2), 1], [x + w, y + h, 1], [x, y + h + this.rr(-2, 2), 1]]; this.scrape(q); this.wash(q, '#f7efd6', .55); return true; }
  _split(str, x, y, s, o) { for (const w of str.split(' ')) { x = this._word(w, x, y, s, o) + s * (o.caps ? .42 : .62) * (o.track || 1); } return x; }
  /** cursive run, one line, optional angle */
  say(str, x, y, size = 15, o = {}) { str = norm(str); const w = this.measure(str, size), x0 = o.al === 'c' ? x - w / 2 : o.al === 'r' ? x - w : x, a = o.r || 0; if (this.lab && !a && o.room !== false && !this.slip([x0 - 9, y - size * 1.5, w + 18, size * 2.25])) this._op({ t: 'k', p: [[x0 - 7, y - size * 1.6], [x0 + w + 4, y - size * 1.6], [x0 + w + 4, y + size * .8], [x0 - 7, y + size * .8]].map(p => this.X(p)) }); this._split(str, x0, y, size, { ...o, rot: a ? [x, y, Math.cos(a), Math.sin(a)] : null }); return this; }
  /** wrapped cursive block; sizes may step down line by line. returns y of the last baseline. strike(lineIndex,x0,x1,y) hook */
  block(str, x, y, width, size, o = {}) {
    const ws = norm(str).split(/\s+/), lead = o.lead || 2.25, steps = o.steps || []; let i = 0, ln = 0, yy = y;
    while (i < ws.length) { const s = steps[ln] || size, sp = s * .62; let w = 0, j = i; while (j < ws.length) { const a = this.measure(ws[j].replace(/[{}]/g, ''), s); if (j > i && w + a > width) break; w += a + sp; j++; } w -= sp; let ex = j < ws.length && j - i > 1 ? (width - w) / (j - i - 1) : 0; if (ex > sp * 1.1) ex = 0; let xx = x; if (ln) yy += s * lead; for (; i < j; i++) { let t = ws[i]; const a = t.includes('{'), b = t.includes('}'); t = t.replace(/[{}]/g, ''); if (a) this._str = true; const x1 = this._word(t, xx, yy, s, o); if (this._str) o.strike?.(ln, xx, x1 + sp, yy, s); if (b) this._str = false; xx = x1 + sp + ex; } ln++; } return yy;
  }
}
export const norm = (s, caps) => { s = String(s).replace(/ñ/g, '\u0001').replace(/Ñ/g, '\u0002').replace(/ç/g, '\u0003').replace(/Ç/g, '\u0004').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ').replace(/\u0002/g, 'Ñ').replace(/\u0003/g, 'ç').replace(/\u0004/g, 'Ç').replace(/[’‘]/g, "'").replace(/[“”"«»]/g, ''); if (caps) s = s.toUpperCase().replace(/U/g, 'V').replace(/J/g, 'I'); return s; };

// ------------------------------------------------------------------------------------------------ rendering
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const path = (g, p) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); };
const clipOn = (g, c) => { for (; c; c = c.up) { path(g, c.p); g.clip(); } };
let NOISE = null; function grain() { if (NOISE) return NOISE; const n = 256, c = mk(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), r = rng(77), lo = []; for (let o = 0; o < 4; o++) { const m = 8 << o; lo.push({ m, v: Array.from({ length: m * m }, () => r()) }); } const sm = t => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, a = .5; for (const { m, v: q } of lo) { const X = x / n * m, Y = y / n * m, i = X | 0, j = Y | 0, f = sm(X - i), e = sm(Y - j), I = (i + 1) % m, J = (j + 1) % m; v += a * ((q[j * m + i] * (1 - f) + q[j * m + I] * f) * (1 - e) + (q[J * m + i] * (1 - f) + q[J * m + I] * f) * e); a *= .62; } v = clamp((v - .42) * 2.2 + (r() - .5) * .5); const k = (y * n + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 0; d.data[k + 3] = v * 255; } g.putImageData(d, 0, 0); return NOISE = c; }
function rib(g, s) { const { c, h } = s, n = h.length, R = []; g.moveTo(c[0], c[1]); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = c[b * 2] - c[a * 2], dy = c[b * 2 + 1] - c[a * 2 + 1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * h[i], ny = dx / l * h[i]; g.lineTo(c[i * 2] + nx, c[i * 2 + 1] + ny); R.push(c[i * 2] - nx, c[i * 2 + 1] - ny); } for (let i = n - 1; i >= 0; i--) g.lineTo(R[i * 2], R[i * 2 + 1]); g.closePath(); }
function wash(g, o) {
  g.save(); g.translate(o.j, o.j2); path(g, o.p); g.fillStyle = o.col; g.globalAlpha = o.a * .88; g.fill(); g.clip(); g.lineJoin = 'round'; g.strokeStyle = o.col;
  for (const [w, a] of [[16, .1], [7, .2], [3, .32]]) { g.lineWidth = w; g.globalAlpha = a; g.stroke(); } // pigment gathers where the puddle dries last
  const r = rng(o.sd), x = o.p.map(p => p[0]), y = o.p.map(p => p[1]), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0;
  if (w * h > 900) for (let i = 0; i < 3; i++) { const R = (.25 + .3 * r()) * Math.max(w, h), X = x0 + w * r(), Y = y0 + h * r(), G = g.createRadialGradient(X, Y, 0, X, Y, R); G.addColorStop(0, o.col); G.addColorStop(.75, o.col + 'aa'); G.addColorStop(1, o.col + '00'); g.fillStyle = G; g.globalAlpha = .2; g.fillRect(X - R, Y - R, 2 * R, 2 * R); }
  g.restore();
}
/** build the finished ink and wash layers of a Page at pixel scale k */
export function bake(P, w, h) {
  const ink = mk(w, h), col = mk(w, h), a = ink.getContext('2d'), b = col.getContext('2d'), k = w / W; a.scale(k, h / H); b.scale(k, h / H); let L = 0, A = 0; const min = .62 / k;
  for (const o of P.ops) {
    o.at = L; const g = o.t === 'w' ? b : a; g.save(); if (o.clip) { clipOn(g, o.clip); }
    if (o.t === 'i') { g.fillStyle = o.col; g.globalAlpha = o.a; if (o.halo) { g.save(); g.shadowColor = '#6a4a2c'; g.shadowBlur = 16 * k; g.globalAlpha = .5; g.beginPath(); for (const s of o.s) rib(g, s); g.fill('nonzero'); g.restore(); } g.beginPath(); for (const s of o.s) { rib(g, s); L += s.L * (o.txt ? .22 : 1) + 8; } g.fill('nonzero'); }
    else if (o.t === 'h') { g.strokeStyle = o.col; g.globalAlpha = o.a; g.lineWidth = Math.max(o.w, min); g.lineCap = 'round'; g.beginPath(); for (const l of o.L) { g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); } g.stroke(); L += o.L.length * 14; }
    else if (o.t === 'f') { path(g, o.p); g.fillStyle = o.col; g.globalAlpha = o.a ?? .95; g.fill(); L += 10; }
    else if (o.t === 'e') { a.globalCompositeOperation = 'destination-out'; path(a, o.p); a.fill(); b.save(); if (o.clip) clipOn(b, o.clip); b.globalCompositeOperation = 'destination-out'; path(b, o.p); b.fill(); b.restore(); }
    else if (o.t === 'k') { a.globalCompositeOperation = 'destination-out'; a.globalAlpha = .9; path(a, o.p); a.fill(); }
    else if (o.t === 'w') { o.at = A; A += 1; wash(g, o); }
    g.restore();
  }
  const n = grain(); for (const [g, al] of [[b, .2], [a, .14]]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = al; const pt = g.createPattern(n, 'repeat'); pt.setTransform?.(new DOMMatrix().scale(Math.max(.5, k * 1.1))); g.fillStyle = pt; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  return { ink, col, L: L || 1, A: A || 1, P, w, h };
}
/** lay a baked page on g. p 0..1: ink goes on first (0..0.68), then colour (0.6..1) */
export function lay(g, B, p = 1, scratch = {}) {
  const put = c => { g.globalCompositeOperation = 'multiply'; g.drawImage(c, 0, 0, g.canvas.width, g.canvas.height); g.globalCompositeOperation = 'source-over'; };
  if (p >= 1) { put(B.col); put(B.ink); return; }
  const k = B.w / W, pi = clamp(p / .68), pw = clamp((p - .6) / .4), m = scratch.m ||= mk(B.w, B.h), t = scratch.t ||= mk(B.w, B.h), x = t.getContext('2d'), mg = m.getContext('2d');
  const thru = (layer, draw) => { mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, B.w, B.h); mg.save(); mg.scale(k, B.h / H); draw(); mg.restore(); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, B.w, B.h); x.drawImage(layer, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); put(t); };
  if (pw > 0) thru(B.col, () => { for (const o of B.P.ops) if (o.t === 'w') { const q = clamp(pw * (B.A + 5) - o.at, 0, 5) / 5; if (q <= 0) continue; mg.globalAlpha = q; path(mg, o.p); mg.fillStyle = mg.strokeStyle = '#000'; mg.fill(); mg.lineWidth = 8; mg.stroke(); } });
  if (pi > 0) thru(B.ink, () => { const end = pi * B.L; mg.lineCap = mg.lineJoin = 'round'; mg.strokeStyle = mg.fillStyle = '#000'; for (const o of B.P.ops) { if (o.at > end) break; if (o.t === 'i') { let L = o.at; for (const s of o.s) { const full = s.L * (o.txt ? .22 : 1) + 8, f = clamp((end - L) / full); L += full; if (f <= 0) break; mg.lineWidth = s.h[s.h.length >> 1] * 2 + 7; mg.beginPath(); mg.moveTo(s.c[0], s.c[1]); const n = Math.max(1, Math.round((s.h.length - 1) * f)); for (let i = 1; i <= n; i++) mg.lineTo(s.c[i * 2], s.c[i * 2 + 1]); mg.stroke(); } } else if (o.t === 'h') { const n = Math.ceil(clamp((end - o.at) / (o.L.length * 14 + 1)) * o.L.length); mg.lineWidth = o.w + 3; mg.beginPath(); for (let i = 0; i < n; i++) { const l = o.L[i]; mg.moveTo(l[0], l[1]); mg.lineTo(l[2], l[3]); } mg.stroke(); } else if (o.t === 'f') { path(mg, o.p); mg.fill(); } } });
}
const LEAF = new Map();
/** the leaf itself: rag paper, laid and chain lines, a little handling at the fore-edge. side 'v' (left) or 'r' (right) */
export function paper(w, h, side = 'r', seed = 1) {
  const key = [w, h, side, seed % 4].join(); if (LEAF.has(key)) return LEAF.get(key); const c = mk(w, h), g = c.getContext('2d'), r = rng(900 + seed % 4), k = w / W; if (LEAF.size > 12) LEAF.delete(LEAF.keys().next().value);
  g.fillStyle = ['#efeadb', '#edeadd', '#f0eadc', '#ece8d9'][seed % 4]; g.fillRect(0, 0, w, h); const n = grain();
  for (const [s, a, col] of [[21, .03, '#b7ab8e'], [2.3, .012, '#8d8a80'], [.7, .1, '#a59c86']]) { const t = mk(256, 256), q = t.getContext('2d'); q.drawImage(n, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, 256, 256); const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().translate(r() * 200, r() * 200).scale(s * Math.max(.6, k * 1.4))); g.globalAlpha = a * 2.2; g.fillStyle = p; g.fillRect(0, 0, w, h); }
  g.globalAlpha = .05; g.fillStyle = '#5b5340'; const lp = Math.max(3, Math.round(5.5 * k)); for (let y = 0; y < h; y += lp) g.fillRect(0, y, w, 1); g.globalAlpha = .085; for (let x = 40 * k; x < w; x += 97 * k) { g.fillRect(x + (r() - .5) * 2, 0, Math.max(1, 1.6 * k), h); }
  g.globalAlpha = .5; for (let i = 0; i < 26; i++) { g.strokeStyle = r() < .5 ? '#cfc6ae' : '#b9ae94'; g.globalAlpha = .28; g.lineWidth = .8 * k + .2; const x = r() * w, y = r() * h, a = r() * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9 * k, y + Math.sin(a) * 9 * k, x + Math.cos(a + 1) * 16 * k, y + Math.sin(a + 1) * 16 * k); g.stroke(); }
  const gut = side === 'v' ? w : 0, G = g.createLinearGradient(gut, 0, side === 'v' ? 0 : w, 0); G.addColorStop(0, 'rgba(58,46,34,.5)'); G.addColorStop(.03, 'rgba(70,58,44,.24)'); G.addColorStop(.11, 'rgba(90,78,60,.07)'); G.addColorStop(.3, 'rgba(255,255,255,.0)'); G.addColorStop(.97, 'rgba(120,100,66,.03)'); G.addColorStop(1, 'rgba(120,96,60,.2)'); g.globalAlpha = 1; g.fillStyle = G; g.fillRect(0, 0, w, h);
  const cx = side === 'v' ? 0 : w, cy = h, D = g.createRadialGradient(cx, cy, 0, cx, cy, w * .34); D.addColorStop(0, 'rgba(140,112,70,.24)'); D.addColorStop(1, 'rgba(140,112,70,0)'); g.fillStyle = D; g.fillRect(0, 0, w, h); // where thumbs turn it
  LEAF.set(key, c); return c;
}
/** what soaked through from the other side: its title and lines, backwards and brown */
export function bleed(g, B, a = .2) { const w = g.canvas.width, h = g.canvas.height, t = mk(w >> 1, h >> 1), x = t.getContext('2d'); x.translate(w >> 1, 0); x.scale(-1, 1); x.drawImage(B.ink, 0, 0, w >> 1, h >> 1); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#8a6540'; x.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.drawImage(t, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
