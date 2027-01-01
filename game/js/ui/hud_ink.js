// Pen, pigment and paper: the drawing hand shared by portraits, title art and icons. Mineral colours follow docs/research/09 (codices as objects).
import { rng } from '../core/ctx.js';
export const PAPER = '#f2e8c8', INK = '#1b130c', INK2 = '#4a3623';
export const MIN = { crimson: '#a3203f', vermilion: '#d2452b', brick: '#b5542e', orpiment: '#edbf2f', ochre: '#c79a3e', azurite: '#3f6fb0', indigo: '#2f4565', green: '#5f9a4a', jade: '#2f8f7a', silver: '#b9bcc0', rose: '#e9b9a4' };
export const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
export const mix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const shade = (c, k) => k < 0 ? mix(c, '#120c10', -k) : mix(c, '#fff6e0', k);
/** push a costume colour toward clean mineral pigment so nothing goes muddy on paper */
export const pigment = c => { const [r, g, b] = hexRgb(c), m = (r + g + b) / 3, k = 1.28; return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(m + (v - m) * k + 6))).toString(16).padStart(2, '0')).join(''); };
export const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Catmull-Rom through points -> dense polyline */
export function spline(p, closed = false, step = 5) {
  const n = p.length, out = [], g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); out.push([f(0), f(1)]); } }
  if (!closed) out.push(p[n - 1]); return out;
}
/** A hand with a seed. All drawing in the caller's coordinate space. */
export function hand(x, seed = 1) {
  const R = rng(seed); let ph = R() * 50;
  const wob = s => Math.sin(s * .11 + ph) * .34 + Math.sin(s * .047 + ph * 2.1) * .42;
  const H = {
    R, x,
    path(p, closed) { const q = spline(p, closed); x.beginPath(); q.forEach((v, i) => i ? x.lineTo(v[0], v[1]) : x.moveTo(v[0], v[1])); if (closed) x.closePath(); return q; },
    /** one pen stroke: swelling in the middle, blunt start, tapered end */
    line(p, { w = 1.5, c = INK, closed = false, taper = .45, straight = false, a = 1 } = {}) {
      const q = straight ? p : spline(p, closed, 3); let L = [0]; for (let i = 1; i < q.length; i++) L[i] = L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); const T = L[L.length - 1] || 1, l = [], r = []; ph = R() * 50;
      for (let i = 0; i < q.length; i++) { const A = q[Math.max(0, i - 1)], B = q[Math.min(q.length - 1, i + 1)], d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / d, ny = (B[0] - A[0]) / d, t = L[i] / T, o = wob(L[i]) * .6, hw = w * .5 * (closed ? 1 : (.72 + .28 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * (1 - taper * Math.max(0, (t - .6) / .4))) * (1 + .12 * Math.sin(L[i] * .3 + ph)); l.push([q[i][0] + nx * (o + hw), q[i][1] + ny * (o + hw)]); r.push([q[i][0] + nx * (o - hw), q[i][1] + ny * (o - hw)]); }
      x.save(); x.globalAlpha *= a; x.fillStyle = c; x.beginPath(); l.forEach((v, i) => i ? x.lineTo(...v) : x.moveTo(...v)); for (let i = r.length - 1; i >= 0; i--) x.lineTo(...r[i]); x.closePath(); x.fill('nonzero'); x.restore();
    },
    /** flat pigment, slightly out of register with the line */
    wash(p, c, { a = .975, off = 1, straight = false } = {}) { x.save(); x.globalAlpha *= a; x.fillStyle = c; x.translate((R() - .5) * off * 2, (R() - .5) * off * 2); if (straight) { x.beginPath(); p.forEach((v, i) => i ? x.lineTo(...v) : x.moveTo(...v)); x.closePath(); } else H.path(p, true); x.fill(); x.restore(); },
    shape(p, c, o = {}) { if (c) H.wash(p, c, o); H.line(p, { w: o.w || 1.6, closed: true, c: o.ink || INK, straight: o.straight }); },
    clip(p, fn, straight) { x.save(); if (straight) { x.beginPath(); p.forEach((v, i) => i ? x.lineTo(...v) : x.moveTo(...v)); x.closePath(); } else H.path(p, true); x.clip(); fn(); x.restore(); },
    /** parallel hatching inside the current clip */
    hatch(x0, y0, x1, y1, { gap = 4, ang = .5, w = .8, c = INK, a = .55 } = {}) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2, ca = Math.cos(ang), sa = Math.sin(ang); x.save(); x.beginPath(); x.rect(x0, y0, x1 - x0, y1 - y0); x.clip(); for (let d = -r; d < r; d += gap * (.85 + R() * .3)) { const j = R() * 4; H.line([[cx - sa * d - ca * (r - j), cy + ca * d - sa * (r - j)], [cx - sa * d + ca * (r - j), cy + ca * d + sa * (r - j)]], { w, c, a }); } x.restore(); },
    dot(px, py, r, c = INK) { x.fillStyle = c; x.beginPath(); x.ellipse(px, py, r * (1 + R() * .1), r, R() * 3, 0, 7); x.fill(); },
    ring(px, py, r, o = {}) { const p = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; p.push([px + Math.cos(a) * r, py + Math.sin(a) * r * (o.sq || 1)]); } H.shape(p, o.c, { w: o.w || 1.3, off: o.off ?? .6, a: o.a ?? .95 }); },
  };
  return H;
}
/** rag paper: mottling, laid lines, a breath of edge tone */
export function paper(x, w, h, seed = 3, base = PAPER) {
  const R = rng(seed); x.save(); x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const px = R() * w, py = R() * h, r = (.08 + R() * .22) * Math.max(w, h), g = x.createRadialGradient(px, py, 0, px, py, r), c = R() < .5 ? '211,196,156' : '255,250,230'; g.addColorStop(0, `rgba(${c},${.1 + R() * .14})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  x.fillStyle = 'rgba(110,84,44,.045)'; for (let i = 0; i < w; i += 3.4) x.fillRect(i, 0, .9, h); x.fillStyle = 'rgba(110,84,44,.07)'; for (let i = 30 + R() * 20; i < w; i += 88) x.fillRect(i, 0, 1.2, h);
  for (let i = 0; i < w * h / 900; i++) { x.fillStyle = `rgba(90,66,36,${R() * .16})`; x.fillRect(R() * w, R() * h, 1 + R() * 2, .7); }
  const e = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .42, w / 2, h / 2, Math.hypot(w, h) * .56); e.addColorStop(0, 'rgba(160,126,70,0)'); e.addColorStop(1, 'rgba(150,112,58,.26)'); x.fillStyle = e; x.fillRect(0, 0, w, h); x.restore();
}
/** The ragged Cross of Burgundy: one lopped branch from a to b, as polygon points */
export function raguly(x0, y0, x1, y1, w, { n = 5, stub = .8 } = {}) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux, up = [], dn = [], s = L / n, h = w / 2; const P = (t, o) => [x0 + ux * t + nx * o, y0 + uy * t + ny * o];
  for (let i = 0; i < n; i++) { const t = i * s; up.push(P(t, -h), P(t + s * .42, -h), P(t + s * .58, -h - w * stub), P(t + s * .84, -h - w * stub), P(t + s * .74, -h)); dn.push(P(t, h), P(t + s * .08, h), P(t + s * .26, h + w * stub), P(t + s * .52, h + w * stub), P(t + s * .4, h)); }
  up.push(P(L, -h)); dn.push(P(L, h)); return up.concat(dn.reverse());
}
