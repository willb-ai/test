// Procedural surface textures, each built from one height field so colour, normal and roughness agree. All tile unless noted (banners).
// tex.get(name, {repeat:[x,y], seed, color, colors:[...], size, ...}) -> cached sRGB texture; userData.metres = [w,h] real size of one repeat;
// userData.normalMap() -> matching normal map (rgb) with roughness in alpha, picked up automatically by mat(). tex.canvas(w,h,draw(ctx,w,h)) -> new texture.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const rgb = (c, k = 1) => `rgb(${c.map(v => cl(v * k, 0, 255) | 0).join(',')})`;
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// ---- tiling value noise
function tileNoise(seed) {
  const r = rng(seed * 977 + 13), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = r();
  const n1 = (x, y, px, py, o) => { const fx = x * px, fy = y * py, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const g = (a, b) => T[((((a % px) + px) % px) * 57 + (((b % py) + py) % py) * 131 + o * 719) & 4095]; return mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), t); };
  return (x, y, px = 4, py = px, oct = 4) => { let s = 0, a = 0.5, w = 0; for (let o = 0; o < oct; o++) { s += a * n1(x, y, px, py, o); w += a; a *= 0.5; px *= 2; py *= 2; } return s / w; };
}
// ---- fast noise bank: whole tiling fbm fields, computed once and then only looked up
const bank = new Map();
/** n*n Float32Array of tiling fbm, 0..1, mean ~.5. fx,fy = lattice cells across the tile at the first octave */
function field(n, fx, fy = fx, oct = 5, seed = 1, gain = 0.5) {
  const k = [n, fx, fy, oct, seed, gain].join(); if (bank.has(k)) return bank.get(k); const F = new Float32Array(n * n), r = rng(seed * 7717 + fx * 31 + fy); let a = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const px = Math.min(n, fx << o), py = Math.min(n, fy << o), g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = r(); const X0 = new Int32Array(n), X1 = new Int32Array(n), XT = new Float32Array(n); for (let x = 0; x < n; x++) { const f = x / n * px, i = f | 0, t = f - i; X0[x] = i; X1[x] = (i + 1) % px; XT[x] = t * t * t * (t * (t * 6 - 15) + 10); }
    for (let y = 0; y < n; y++) { const f = y / n * py, j = f | 0, t0 = f - j, t = t0 * t0 * t0 * (t0 * (t0 * 6 - 15) + 10), A = j * px, B = ((j + 1) % py) * px; for (let x = 0, q = y * n; x < n; x++, q++) { const u = XT[x], p = g[A + X0[x]], s = g[B + X0[x]]; const l = p + (g[A + X1[x]] - p) * u, m = s + (g[B + X1[x]] - s) * u; F[q] += a * (l + (m - l) * t); } } tot += a; a *= gain; if ((fx << o) >= n && (fy << o) >= n) break; }
  for (let i = 0; i < F.length; i++) F[i] = cl((F[i] / tot - 0.5) * 1.35 + 0.5); bank.set(k, F); return F;
}
/** bilinear wrapped lookup, u v in tiles */
function bil(F, n, u, v) { u = (u - Math.floor(u)) * n; v = (v - Math.floor(v)) * n; const i = u | 0, j = v | 0, a = u - i, b = v - j, i1 = (i + 1) % n, j1 = (j + 1) % n, p = F[(j % n) * n + i % n], q = F[(j % n) * n + i1], r = F[j1 * n + i % n], s = F[j1 * n + i1]; return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b; }
function make(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); c.relief = draw(x, w, h) || null; return c; }
function toTex(c, { repeat, clamp, metres, pixel } = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; if (pixel) t.magFilter = THREE.NearestFilter;
  if (repeat) t.repeat.set(...[].concat(repeat, repeat).slice(0, 2)); if (metres) t.userData.metres = metres; return t;
}
/** per-pixel painter: f(u,v,x,y,out[3]) */
function px(c, w, h, f) { const im = c.createImageData(w, h), d = im.data, o = [0, 0, 0]; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { f(x / w, y / h, x, y, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255; } c.putImageData(im, 0, 0); }
/** paint colour, height (metres) and roughness factor (.5 = material value) in one go: f(u,v,x,y,o) writes o[0..2] rgb 0-255, o[3] height, o[4] roughness */
function bake(c, w, h, metres, f) {
  const im = c.createImageData(w, h), d = im.data, H = new Float32Array(w * h), R = new Float32Array(w * h), o = [0, 0, 0, 0, 0.5]; for (let y = 0, i = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4, q++) { o[4] = 0.5; f(x / w, y / h, x, y, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255; H[q] = o[3]; R[q] = o[4]; }
  c.putImageData(im, 0, 0); return { H, R, w, h, m: metres };
}
/** height read back from a hand-drawn canvas: bright = high */
function fromLum(c, w, h, metres, amp, rough = 0.5) { const d = c.getImageData(0, 0, w, h).data, H = new Float32Array(w * h), R = new Float32Array(w * h).fill(rough); for (let i = 0; i < H.length; i++) H[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255 * amp; return { H, R, w, h, m: metres }; }
function normalTex({ H, R, w, h, m }) {
  const N = new Uint8Array(w * h * 4), kx = w / (2 * m[0]), ky = h / (2 * m[1]); for (let y = 0, q = 0; y < h; y++) { const a = ((y + 1) % h) * w, b = ((y - 1 + h) % h) * w; for (let x = 0; x < w; x++, q++) { const gx = (H[y * w + (x + 1) % w] - H[y * w + (x - 1 + w) % w]) * kx, gy = (H[a + x] - H[b + x]) * ky, l = 127.5 / Math.sqrt(gx * gx + gy * gy + 1), i = ((h - 1 - y) * w + x) * 4; N[i] = 127.5 - gx * l; N[i + 1] = 127.5 + gy * l; N[i + 2] = 127.5 + l; N[i + 3] = cl(R[q]) * 255; } }
  const t = new THREE.DataTexture(N, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t;
}
// wrapped power diagram (weighted Voronoi): per pixel {id, edge distance px}
function power(w, h, pts, ax = 1) {
  const N = pts.length, id = new Int16Array(w * h), ed = new Float32Array(w * h), cell = 32, gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), B = Array.from({ length: gw * gh }, () => []);
  for (let k = 0; k < N; k++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = pts[k].x + a * w, Y = pts[k].y + b * h; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const dx = Math.max(i * cell - X, 0, X - (i + 1) * cell), dy = Math.max(j * cell - Y, 0, Y - (j + 1) * cell); if (dx * dx + dy * dy < pts.reach * pts.reach) B[j * gw + i].push([X, Y, pts[k].w, k]); } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const L = B[(y / cell | 0) * gw + (x / cell | 0)]; let d1 = 1e9, b = null; for (const p of L) { const dx = (x - p[0]) * ax, dy = y - p[1], d = dx * dx + dy * dy - p[2]; if (d < d1) { d1 = d; b = p; } }
    let e = 1e9; if (b) for (const p of L) { if (p === b) continue; const dx = (x - p[0]) * ax, dy = y - p[1], d = dx * dx + dy * dy - p[2], s = (d - d1) / (2 * Math.hypot((p[0] - b[0]) * ax, p[1] - b[1]) + 1e-3); e = e === 1e9 ? s : smin(e, s, 7); }
    id[y * w + x] = b ? b[3] : 0; ed[y * w + x] = Math.max(0, e);
  } return { id, ed };
}
function scatterCells(r, w, h, n, smin_, srange, ax, pack, wk) { const P = []; let t = 0; while (P.length < n && t++ < 5000) { const x = r() * w, y = r() * h, s = smin_ + r() * r() * srange; if (P.every(p => { let dx = Math.abs(p.x - x), dy = Math.abs(p.y - y); dx = Math.min(dx, w - dx) * ax; dy = Math.min(dy, h - dy); return Math.hypot(dx, dy) > (p.s + s) * pack; })) P.push({ x, y, s, w: s * s * wk, t: r(), q: r() }); } return P; }
/** shared stone skin: D = distance to joint (m), id. Worn faces, pits, bedding, dark washed joints, a breath of lichen */
function stoneSkin(c, w, h, m, dist, pal, joint, { pillow = 0.05, edge = 0.05, grain = 0.004, tint = 0.2, mortar = 0 }) {
  const n = 512, A = field(n, 4, 4, 6, 11), B = field(n, 24, 24, 4, 12), C2 = field(n, 90, 90, 2, 13), E = field(n, 6, 7, 5, 14), q = { d: 0, id: 0, t: 0.5, t2: 0.5 };
  return bake(c, w, h, m, (u, v, x, y, o) => {
    dist(u, v, x, y, q); const d = q.d, a = bil(A, n, u + q.t * 3.7, v + q.t2 * 5.1), b = bil(B, n, u + q.t2 * 2.3, v), g = bil(C2, n, u, v), e = bil(E, n, u + q.t, v), face = ss(0, edge, d), pit = ss(0.70, 0.86, b) * face, p = pal[q.id % pal.length];
    o[3] = face * edge * 0.55 + (1 - Math.exp(-d / (edge * 3.2))) * pillow + (a - 0.5) * 0.022 * face + (b - 0.5) * 0.008 + (g - 0.5) * grain - pit * 0.008;
    const occ = mix(0.20, 1, Math.pow(ss(0, edge * 0.8, d), 0.7)) * mix(0.84, 1, ss(0, edge * 4, d)); let l = (0.90 + (q.t - 0.5) * tint + (a - 0.5) * 0.42 + (g - 0.5) * 0.12 - pit * 0.22) * occ; const li = ss(0.66, 0.80, e) * face, wa = (e - 0.5) * 0.14 + (q.t2 - 0.5) * 0.12, j = 1 - face;
    o[0] = mix(p[0] * l * (1 + wa), joint[0] * (mortar ? 0.75 + a * 0.5 : occ + 0.25), j * (mortar || 0.6)); o[1] = mix(p[1] * l, joint[1] * (mortar ? 0.75 + a * 0.5 : occ + 0.25), j * (mortar || 0.6)); o[2] = mix(p[2] * l * (1 - wa), joint[2] * (mortar ? 0.75 + a * 0.5 : occ + 0.25), j * (mortar || 0.6));
    o[0] = mix(o[0], o[0] * 0.95 + 14, li); o[1] = mix(o[1], o[1] * 0.98 + 13, li); o[2] = mix(o[2], o[2] * 0.9, li); o[4] = 0.5 + (b - 0.5) * 0.3 - (a - 0.5) * 0.35 + j * 0.25;
  });
}
const wrapDraw = (c, w, h, x, y, rad, fn) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (x + a > -rad && x + a < w + rad && y + b > -rad && y + b < h + rad) { c.save(); c.translate(x + a, y + b); fn(); c.restore(); } };
const INCA = ['#c8102e', '#f6c324', '#f7f0dc', '#1c1a22', '#1f6fb5', '#0f8a5f', '#7a2a86', '#e8731a'];
// 20 tocapu glyphs on a unit square (strict geometry, as on the Dumbarton Oaks royal tunic)
function glyph(c, k, s, a, b, d) {
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * s, y * s, w * s + 0.5, h * s + 0.5); }; R(0, 0, 1, 1, a);
  const poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] * s, p[i + 1] * s); c.fill(); };
  switch (k % 20) {
    case 0: for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) & 1) R(i / 4, j / 4, 0.25, 0.25, b); break;
    case 1: R(0.12, 0.12, 0.76, 0.76, b); R(0.26, 0.26, 0.48, 0.48, a); R(0.4, 0.4, 0.2, 0.2, d); break;
    case 2: for (let i = 0; i < 6; i++) { R(i / 6, i / 6, 1 / 6, 1 / 6, b); R(i / 6, ((i + 1) % 6) / 6, 1 / 6, 1 / 6, d); R(i / 6, ((i + 3) % 6) / 6, 1 / 6, 1 / 6, b); } break;
    case 3: poly(b, 0, 0, 1, 0, 0, 1); poly(d, 0.1, 0.1, 0.55, 0.1, 0.1, 0.55); poly(d, 0.9, 0.9, 0.45, 0.9, 0.9, 0.45); break;
    case 4: R(0.4, 0, 0.2, 1, b); R(0, 0.4, 1, 0.2, b); R(0.42, 0.42, 0.16, 0.16, d); for (const [x, y] of [[0.1, 0.1], [0.7, 0.1], [0.1, 0.7], [0.7, 0.7]]) R(x, y, 0.2, 0.2, d); break;
    case 5: poly(b, 0.5, 0.04, 0.96, 0.5, 0.5, 0.96, 0.04, 0.5); poly(d, 0.5, 0.28, 0.72, 0.5, 0.5, 0.72, 0.28, 0.5); break;
    case 6: for (let i = 0; i < 4; i++) { const o = i * 0.125; c.strokeStyle = i & 1 ? d : b; c.lineWidth = s * 0.07; c.strokeRect((o + 0.06) * s, (o + 0.06) * s, (0.88 - 2 * o) * s, (0.88 - 2 * o) * s); } break;
    case 7: R(0.1, 0.1, 0.35, 0.8, b); R(0.55, 0.1, 0.35, 0.35, d); R(0.55, 0.55, 0.35, 0.35, b); break;
    case 8: for (let i = 0; i < 5; i++) { const q = i * 0.1; R(q, 0.8 - i * 0.2, 1 - 2 * q, 0.2, i & 1 ? d : b); } break;
    case 9: for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { R(0.07 + i * 0.31, 0.07 + j * 0.31, 0.24, 0.24, (i + j) & 1 ? d : b); R(0.14 + i * 0.31, 0.14 + j * 0.31, 0.1, 0.1, a); } break;
    case 10: R(0, 0, 0.5, 0.5, b); R(0.5, 0.5, 0.5, 0.5, b); R(0.17, 0.17, 0.16, 0.16, d); R(0.67, 0.67, 0.16, 0.16, d); R(0.67, 0.17, 0.16, 0.16, d); R(0.17, 0.67, 0.16, 0.16, d); break;
    case 11: poly(b, 0, 0, 0.5, 0.5, 0, 1); poly(b, 1, 0, 0.5, 0.5, 1, 1); R(0.42, 0.06, 0.16, 0.16, d); R(0.42, 0.78, 0.16, 0.16, d); break;
    case 12: for (let i = 0; i < 4; i++) { R(i * 0.25, 0, 0.125, 1, b); } R(0, 0.44, 1, 0.12, d); break;
    case 13: R(0.15, 0.15, 0.7, 0.14, b); R(0.15, 0.15, 0.14, 0.7, b); R(0.15, 0.71, 0.55, 0.14, b); R(0.56, 0.43, 0.14, 0.42, b); R(0.43, 0.43, 0.14, 0.14, d); break; // squared spiral
    case 14: for (let i = 0; i < 4; i++) poly(i & 1 ? d : b, 0, i * 0.25, 0.5, i * 0.25 + 0.16, 1, i * 0.25, 1, i * 0.25 + 0.1, 0.5, i * 0.25 + 0.26, 0, i * 0.25 + 0.1); break;
    case 15: for (let y = 0; y < 5; y++) { const hw = [1, 2, 3, 2, 1][y] / 6; R(0.5 - hw, y * 0.2, hw * 2, 0.2, b); } R(0.4, 0.4, 0.2, 0.2, a); break; // stepped cross
    case 16: R(0, 0, 1, 0.33, b); R(0, 0.67, 1, 0.33, d); for (let i = 0; i < 4; i++) R(0.06 + i * 0.25, 0.42, 0.13, 0.16, i & 1 ? b : d); break;
    case 17: poly(b, 0, 0, 1, 1, 0, 1); c.strokeStyle = d; c.lineWidth = s * 0.09; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo((0 + i * 0.36) * s, 0); c.lineTo((1 + i * 0.36) * s, s); c.stroke(); } break;
    case 18: R(0.08, 0.08, 0.84, 0.84, b); R(0.2, 0.2, 0.26, 0.26, a); R(0.54, 0.2, 0.26, 0.26, a); R(0.2, 0.54, 0.26, 0.26, a); R(0.54, 0.54, 0.26, 0.26, a); R(0.28, 0.28, 0.1, 0.1, d); R(0.62, 0.62, 0.1, 0.1, d); break;
    default: R(0, 0, 0.5, 1, b); R(0.3, 0.3, 0.4, 0.4, d); R(0.42, 0.42, 0.16, 0.16, a);
  }
}
function weave(c, w, h, amt, step = 4) { c.save(); c.globalAlpha = amt; for (let y = 0; y < h; y += step) { c.fillStyle = (y / step) & 1 ? '#000' : '#fff'; c.fillRect(0, y, w, step / 2); } for (let x = 0; x < w; x += step) { c.globalAlpha = amt * 0.5; c.fillStyle = (x / step) & 1 ? '#000' : '#fff'; c.fillRect(x, 0, step / 2, h); } c.restore(); }
function washes(c, w, h, r, n, alpha, dark = '#1b1440', light = '#fff6d8') { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rad = w * (0.08 + r() * 0.2), cc = r() < 0.5 ? dark : light; wrapDraw(c, w, h, x, y, rad, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, rad), q = hex(cc); g.addColorStop(0, `rgba(${q},${alpha * r()})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(-rad, -rad, rad * 2, rad * 2); }); } }
// ---- heraldry
function castle(c, x, y, s, gold, sky) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = gold; c.fillRect(-0.42, -0.02, 0.84, 0.44); for (const [tx, tw, th] of [[-0.42, 0.24, 0.34], [-0.13, 0.26, 0.46], [0.18, 0.24, 0.34]]) { c.fillRect(tx, -th, tw, th + 0.1); for (let i = 0; i < 3; i++) c.fillRect(tx - 0.02 + i * (tw + 0.04) * 0.39, -th - 0.09, (tw + 0.04) * 0.22, 0.1); c.fillStyle = sky; c.fillRect(tx + tw / 2 - 0.03, -th + 0.1, 0.06, 0.11); c.fillStyle = gold; } c.fillStyle = sky; c.beginPath(); c.arc(0, 0.2, 0.1, Math.PI, 0); c.lineTo(0.1, 0.42); c.lineTo(-0.1, 0.42); c.fill(); c.strokeStyle = 'rgba(60,20,0,.55)'; c.lineWidth = 0.018; for (const yy of [0.1, 0.22, 0.33]) { c.beginPath(); c.moveTo(-0.42, yy); c.lineTo(-0.11, yy); c.moveTo(0.11, yy); c.lineTo(0.42, yy); c.stroke(); } c.restore(); }
function lion(c, x, y, s, col, crown) { // lion rampant, facing dexter
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-0.10, -0.26); c.bezierCurveTo(0.10, -0.30, 0.20, -0.08, 0.17, 0.10); c.bezierCurveTo(0.20, 0.22, 0.10, 0.28, 0.02, 0.24); c.bezierCurveTo(-0.06, 0.12, -0.14, 0.02, -0.16, -0.12); c.fill(); // body
  c.beginPath(); c.arc(-0.10, -0.30, 0.13, 0, 7); c.fill(); c.beginPath(); c.moveTo(-0.16, -0.36); c.lineTo(-0.30, -0.28); c.lineTo(-0.27, -0.22); c.lineTo(-0.14, -0.22); c.fill(); // head, muzzle
  for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.42; c.beginPath(); c.moveTo(-0.10 + Math.cos(a) * 0.1, -0.28 + Math.sin(a) * 0.1); c.lineTo(-0.08 + Math.cos(a + 0.1) * 0.21, -0.26 + Math.sin(a + 0.1) * 0.21); c.lineTo(-0.10 + Math.cos(a + 0.4) * 0.11, -0.28 + Math.sin(a + 0.4) * 0.11); c.fill(); }
  c.lineWidth = 0.075; const limb = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); const X = p[p.length - 2], Y = p[p.length - 1]; for (const o of [-0.045, 0, 0.045]) { c.beginPath(); c.arc(X - 0.03, Y + o, 0.025, 0, 7); c.fill(); } };
  limb(-0.08, -0.12, -0.24, -0.14, -0.34, -0.20); limb(-0.08, -0.02, -0.22, 0.02, -0.33, -0.03); limb(0.08, 0.20, -0.08, 0.26, -0.20, 0.40); limb(0.12, 0.20, 0.16, 0.32, 0.06, 0.43);
  c.lineWidth = 0.045; c.beginPath(); c.moveTo(0.15, 0.14); c.bezierCurveTo(0.36, 0.16, 0.18, -0.10, 0.34, -0.22); c.stroke(); c.beginPath(); c.ellipse(0.35, -0.27, 0.05, 0.09, 0.3, 0, 7); c.fill();
  c.fillStyle = crown; c.beginPath(); c.moveTo(-0.21, -0.41); c.lineTo(-0.22, -0.50); c.lineTo(-0.16, -0.45); c.lineTo(-0.11, -0.52); c.lineTo(-0.06, -0.45); c.lineTo(0, -0.5); c.lineTo(-0.01, -0.41); c.fill(); c.restore();
}
// ---------------------------------------------------------------- the library: name -> [w,h,metres,draw(ctx,w,h,opts,rng) -> relief?, {anti}]
const LIB = {
  // imperial coursed ashlar: cushioned blocks, no mortar, courses shrinking upward
  ashlar: [1024, 1024, [3, 3], (c, w, h, o, r) => {
    const rows = [], hs = [1.25, 1.1, 1.02, 0.9, 0.73], sum = hs.reduce((a, b) => a + b); let y = 1; for (const k of hs) { const rh = k / sum, n = 4 + (r() * 2 | 0), ws = Array.from({ length: n }, () => 0.7 + r() * 0.7), t = ws.reduce((a, b) => a + b), xs = []; let x = r() * 0.12; for (const q of ws) { xs.push(x); x += q / t; } rows.push({ y0: y - rh, y1: y, xs, t: ws.map(() => [r(), r()]) }); y -= rh; }
    const pal = (o.colors || ['#9d9890', '#b5a68e', '#8f9096', '#bda987', '#a1968c']).map(hex), W = field(512, 14, 14, 3, 15);
    return stoneSkin(c, w, h, [3, 3], (u, v, x, y, q) => { const wob = (bil(W, 512, u, v) - 0.5) * 0.016; let ri = 0; while (ri < 4 && v < rows[ri].y0) ri++; const R = rows[ri], n = R.xs.length; let X = u; if (X < R.xs[0]) X += 1; let b = n - 1; while (b > 0 && X < R.xs[b]) b--; const e = b + 1 < n ? R.xs[b + 1] : R.xs[0] + 1; q.d = Math.max(0, smin(smin(X - R.xs[b], e - X, 0.03), smin(v - R.y0, R.y1 - v, 0.03), 0.03) * 3 + wob); q.id = ri * 7 + b * 3; q.t = R.t[b][0]; q.t2 = R.t[b][1]; }, pal, hex(o.joint || '#3a322e'), { pillow: 0.045, edge: 0.035 });
  }],
  // Cusco / Sacsayhuaman polygonal: giant interlocking pillowed stones, tight dark seams
  polygonal: [1024, 1024, [5, 5], (c, w, h, o, r) => {
    const P = scatterCells(r, 512, 512, 34, 22, 62, 0.8, 0.72, 0.8); P.reach = 200; const { id, ed } = power(512, 512, P, 0.8), W = field(512, 18, 18, 3, 16), pal = (o.colors || ['#938f8c', '#aa9d8a', '#83858c', '#b3a287', '#9b9189']).map(hex);
    return stoneSkin(c, w, h, [5, 5], (u, v, x, y, q) => { const k = id[((v * 512) | 0) * 512 + ((u * 512) | 0)]; q.d = Math.max(0, (bil(ed, 512, u, v) + (bil(W, 512, u, v) - 0.5) * 4) * 5 / 512); q.id = k; q.t = P[k].t; q.t2 = P[k].q; }, pal, hex(o.joint || '#2e2826'), { pillow: 0.15, edge: 0.05 });
  }],
  fieldstone: [1024, 1024, [2.5, 2.5], (c, w, h, o, r) => {
    const P = scatterCells(r, 512, 512, 120, 11, 30, 0.72, 0.74, 0.7); P.reach = 130; const { id, ed } = power(512, 512, P, 0.72), W = field(512, 24, 24, 3, 17), pal = (o.colors || ['#99876f', '#83807f', '#a8906b', '#8c7a6a', '#77797f', '#b09d7a']).map(hex);
    return stoneSkin(c, w, h, [2.5, 2.5], (u, v, x, y, q) => { const k = id[((v * 512) | 0) * 512 + ((u * 512) | 0)]; q.d = Math.max(0, (bil(ed, 512, u, v) - 2.5 + (bil(W, 512, u, v) - 0.5) * 9) * 2.5 / 512); q.id = k * 5; q.t = P[k].t; q.t2 = P[k].q; }, pal, hex(o.joint || '#8a6a48'), { pillow: 0.05, edge: 0.022, tint: 0.32, mortar: 1 });
  }],
  // living rock, no joints
  rock: [1024, 1024, [6, 6], (c, w, h, o, r) => { const n = 512, A = field(n, 3, 3, 7, 21), B = field(n, 3, 14, 6, 22), C2 = field(n, 40, 40, 4, 23), K = field(n, 5, 4, 4, 24), a = hex(o.color || '#a08a72'), b = mixc(a, [70, 52, 50], 0.55); return bake(c, w, h, [6, 6], (u, v, x, y, q) => { const t = bil(A, n, u, v), s = bil(B, n, u, v + t * 0.13), g = bil(C2, n, u, v), cr = 0.3 * ss(0.030, 0.002, Math.abs(bil(K, n, u + t * 0.12, v) - 0.5)), k = s * 0.6 + t * 0.4; q[3] = t * 0.22 + Math.abs(s - 0.5) * 0.24 + g * 0.03 - cr * 0.07; const l = (0.72 + k * 0.5 + (g - 0.5) * 0.22) * (1 - cr * 0.55); for (let i = 0; i < 3; i++) q[i] = mix(b[i], a[i], ss(0.25, 0.7, k)) * l; q[4] = 0.5 + (g - 0.5) * 0.4; }); }, { anti: 1 }],
  sand: [1024, 1024, [4, 4], (c, w, h, o, r) => { const n = 512, A = field(n, 4, 4, 5, 31), B = field(n, 3, 3, 3, 32), g = field(n, 170, 170, 2, 33), a = hex(o.color || '#e2bd86'), b = mixc(a, [150, 92, 62], 0.4); return bake(c, w, h, [4, 4], (u, v, x, y, q) => { const t = bil(A, n, u, v), wv = bil(B, n, u, v), ph = (v * 22 + wv * 5.5 + t * 0.8) % 1, rp = ph < 0.68 ? ph / 0.68 : (1 - ph) / 0.32, gr = bil(g, n, u * 2, v * 2), amp = 0.35 + 0.65 * ss(0.3, 0.6, wv); q[3] = rp * 0.014 * amp + t * 0.05 + gr * 0.0022; const l = 0.90 + (rp - 0.5) * 0.14 * amp + (t - 0.5) * 0.2 + (gr - 0.5) * 0.16; for (let i = 0; i < 3; i++) q[i] = mix(a[i], b[i], cl((0.55 - t) * 1.6)) * l; q[4] = 0.6; }); }, { anti: 1 }],
  adobe: [1024, 1024, [3, 3], (c, w, h, o, r) => {
    const n = 512, A = field(n, 5, 5, 6, 41), S = field(n, 14, 90, 3, 42), W = field(n, 3, 3, 5, 43), T = field(n, 60, 60, 3, 44), base = hex(o.color || '#cf9d66'), lo = mixc(base, [128, 72, 52], 0.5), rows = 10, off = Array.from({ length: rows }, (_, i) => (i & 1 ? 0.5 : 0) + r() * 0.15), tone = Array.from({ length: 70 }, () => r());
    const straw = []; for (let i = 0; i < 260; i++) straw.push([r(), r(), r() * 3.14, 0.008 + r() * 0.02]); const out = bake(c, w, h, [3, 3], (u, v, x, y, q) => {
      const ry = v * rows, ri = ry | 0, fy = ry - ri, bx = (u * 6 + off[ri] + 6) % 6, bi = bx | 0, fx = bx - bi, t = bil(T, n, u, v), e = Math.min(Math.min(fx, 1 - fx) * 0.5, Math.min(fy, 1 - fy) * 0.3) + (t - 0.5) * 0.03, worn = ss(0.48, 0.62, bil(W, n, u, v)), a = bil(A, n, u, v), s = bil(S, n, u, v), j = (1 - ss(0.0, 0.028, e)) * worn;
      q[3] = (a - 0.5) * 0.05 + (s - 0.5) * 0.008 + (t - 0.5) * 0.012 - j * 0.022 - worn * 0.01; const l = (0.95 + (a - 0.5) * 0.4 + (s - 0.5) * 0.12 + (t - 0.5) * 0.16 + worn * (tone[ri * 7 + bi] - 0.5) * 0.2) * (1 - j * 0.5), k = cl((0.52 - a) * 2 + worn * 0.3); for (let i = 0; i < 3; i++) q[i] = mix(base[i], lo[i], k * 0.6) * l; q[4] = 0.55 + (t - 0.5) * 0.2; });
    c.globalAlpha = 0.4; for (const [x, y, a, l] of straw) { c.strokeStyle = l > 0.018 ? '#f2d890' : '#6b4228'; c.lineWidth = w / 700; wrapDraw(c, w, h, x * w, y * h, 40, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * l * w, Math.sin(a) * l * h); c.stroke(); }); } c.globalAlpha = 1; return out;
  }],
  plaster: [1024, 1024, [4, 4], (c, w, h, o, r) => { const n = 512, A = field(n, 3, 3, 6, 51), S = field(n, 7, 40, 4, 52), K = field(n, 5, 5, 4, 53), T = field(n, 50, 50, 3, 54), b = hex(o.color || '#efe7d6'); return bake(c, w, h, [4, 4], (u, v, x, y, q) => { const a = bil(A, n, u, v), s = bil(S, n, u + a * 0.06, v), t = bil(T, n, u, v), cr = 0.35 * ss(0.012, 0.001, Math.abs(bil(K, n, u, v) - 0.5)) * ss(0.5, 0.64, a), l = 0.96 + (a - 0.5) * 0.22 + (s - 0.5) * 0.12 + (t - 0.5) * 0.05 - cr * 0.3; q[3] = a * 0.03 + s * 0.012 + t * 0.003 - cr * 0.006; q[0] = b[0] * l; q[1] = b[1] * (l - (0.5 - a) * 0.05); q[2] = b[2] * (l - (0.5 - a) * 0.12); q[4] = 0.5 + (s - 0.5) * 0.5; }); }, { anti: 1 }],
  // ichu thatch: layered bundles, combed vertically, ragged shadowed ends
  thatch: [1024, 1024, [2, 2], (c, w, h, o, r) => {
    const g = hex(o.color || '#c79a4c'), rows = 5, rh = h / rows; c.fillStyle = rgb(g, 0.30); c.fillRect(0, 0, w, h);
    for (let k = rows; k >= -1; k--) { const y0 = k * rh; for (let i = 0; i < 1500; i++) { const x = r() * w, l = rh * (1.0 + r() * 0.5), t = r(), y = y0 - rh * 0.15, lean = (r() - 0.5) * 22, q = r(), cc = mixc(mixc(g, [246, 222, 160], t * t * 0.8), q < 0.2 ? [70, 48, 34] : [120, 104, 88], q < 0.42 ? 0.6 : 0); for (const a of [-w, 0, w]) { if (x + a < -24 || x + a > w + 24) continue; const gr = c.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, rgb(cc, 0.28)); gr.addColorStop(0.3, rgb(cc, 0.72)); gr.addColorStop(1, rgb(cc, 1.05)); c.strokeStyle = gr; c.lineWidth = 1.3 + r() * 3; c.beginPath(); c.moveTo(x + a, y); c.quadraticCurveTo(x + a + lean * 0.3, y + l * 0.5, x + a + lean, y + l); c.stroke(); } } }
    return fromLum(c, w, h, [2, 2], 0.05, 0.6);
  }],
  wood: [1024, 1024, [1.5, 1.5], (c, w, h, o, r) => wood(c, w, h, o, r, 1, [1.5, 1.5])],
  planks: [1024, 1024, [2, 2], (c, w, h, o, r) => wood(c, w, h, o, r, 5, [2, 2])],
  bark: [512, 1024, [1, 2], (c, w, h, o, r) => { const n = 512, A = field(n, 9, 3, 5, 61), B = field(n, 7, 4, 3, 62), T = field(n, 60, 40, 3, 63), a = hex(o.color || '#7d6350'), b = mixc(a, [26, 18, 18], 0.7); return bake(c, w, h, [1, 2], (u, v, x, y, q) => { const d = bil(B, n, u, v) * 0.12, k = Math.abs(bil(A, n, u + d, v) - 0.5) * 2, t = bil(T, n, u, v), l = ss(0.02, 0.34, k); q[3] = Math.pow(l, 0.6) * 0.03 + t * 0.008; for (let i = 0; i < 3; i++) q[i] = mix(b[i], a[i] * (0.85 + k * 0.4), l) * (0.85 + t * 0.3); q[4] = 0.6; }); }],
  rope: [256, 256, [0.2, 0.2], (c, w, h, o) => { const a = hex(o.color || '#c49a58'), T = field(256, 30, 30, 3, 64); return bake(c, w, h, [0.2, 0.2], (u, v, x, y, q) => { const t = ((u + v) * 2) % 1, e = Math.sin(t * Math.PI), fib = Math.sin((u * 9 - v * 3) * Math.PI * 2) * 0.5 + 0.5, n = bil(T, 256, u, v), l = 0.22 + 0.72 * Math.pow(e, 0.7) + fib * 0.1 + (n - 0.5) * 0.3; q[0] = cl(a[0] * l, 0, 255); q[1] = cl(a[1] * l, 0, 255); q[2] = cl(a[2] * l, 0, 255); q[3] = e * 0.018 + fib * 0.002 + n * 0.002; q[4] = 0.55; }); }],
  // the royal all-tocapu field. opts.grid (8), colors
  tocapu: [512, 512, [0.6, 0.6], (c, w, h, o, r) => { const n = o.grid || 6, s = w / n, P = o.colors || INCA; let last = -1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let k; do k = r() * 20 | 0; while (k === last); last = k; const a = r() * P.length | 0, b = (a + 1 + (r() * (P.length - 2) | 0)) % P.length; let d = (b + 1 + (r() * (P.length - 2) | 0)) % P.length; if (d === a) d = (d + 1) % P.length; c.save(); c.translate(i * s, j * s); glyph(c, k, s, P[a], P[b], P[d]); c.restore(); } c.strokeStyle = '#1a1420'; c.lineWidth = s * 0.05; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, h); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } weave(c, w, h, 0.05); }],
  // single horizontal tocapu waistband. Tiles in x; not in y
  tocapu_band: [1024, 128, [1.2, 0.15], (c, w, h, o, r) => { const P = o.colors || INCA; for (let i = 0; i < 8; i++) { const a = r() * P.length | 0, b = (a + 2 + (r() * 3 | 0)) % P.length; c.save(); c.translate(i * h, 0); glyph(c, (i * 7 + 3) % 20, h, P[a], P[b], P[(b + 2) % P.length]); c.restore(); } c.strokeStyle = '#1a1420'; c.lineWidth = 7; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * h, 0); c.lineTo(i * h, h); c.stroke(); } c.strokeStyle = P[1]; c.lineWidth = 12; c.strokeRect(-20, 4, w + 40, h - 8); weave(c, w, h, 0.05); }],
  // the army tunic: black and white squares, blood red. opts.yoke draws a red stepped yoke (non tiling vertical)
  checker: [512, 512, [0.6, 0.6], (c, w, h, o) => { const n = o.grid || 8, s = w / n, A = o.colors || ['#f6f1e4', '#1b1822', '#c8102e']; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { c.fillStyle = (i + j) & 1 ? A[1] : A[0]; c.fillRect(i * s, j * s, s + 1, s + 1); } if (o.yoke) { c.fillStyle = A[2]; for (let j = 0; j < n / 2; j++) { const k = (n / 2 - j); c.fillRect((n / 2 - k) * s, j * s, k * 2 * s, s); } } weave(c, w, h, 0.07); }],
  cloth: [256, 256, [0.5, 0.5], (c, w, h, o, r) => { c.fillStyle = o.color || '#f4f0ea'; c.fillRect(0, 0, w, h); washes(c, w, h, r, 16, 0.10); weave(c, w, h, 0.07); const a = tileNoise(6); c.globalAlpha = 0.05; for (let i = 0; i < 90; i++) { c.fillStyle = r() < 0.5 ? '#000' : '#fff'; c.fillRect(r() * w, (r() * h / 2 | 0) * 2, 10 + r() * 30, 2); } c.globalAlpha = 1; }],
  // finest Inca tapestry: wide bands with interlocking steps and frets
  cumbi: [512, 512, [0.8, 0.8], (c, w, h, o, r) => {
    const P = o.colors || ['#c8102e', '#f6c324', '#1c1a22', '#f7f0dc', '#7a2a86', '#0f8a5f'], B = [[0, 80, 0], [80, 16, 1], [96, 96, 2], [192, 16, 1], [208, 80, 0], [288, 12, 3], [300, 104, 4], [404, 12, 3], [416, 96, 0]]; for (const [y, bh, k] of B) { c.fillStyle = P[k % P.length]; c.fillRect(0, y, w, bh); }
    for (let i = 0; i < 8; i++) { const x = i * 64; c.fillStyle = P[1]; for (let k = 0; k < 4; k++) c.fillRect(x + k * 8, 104 + k * 20, 64 - k * 16, 20); c.fillStyle = P[0]; for (let k = 0; k < 2; k++) c.fillRect(x + 16 + k * 8, 112 + k * 20, 32 - k * 16, 16); }
    for (let i = 0; i < 4; i++) { c.save(); c.translate(i * 128 + 14, 308); glyph(c, [13, 15, 9, 6][i], 88, P[4 % P.length], P[3], P[1]); c.restore(); c.fillStyle = P[1]; c.fillRect(i * 128 + 110, 312, 8, 80); c.fillStyle = P[5 % P.length]; c.fillRect(i * 128 + 120, 312, 8, 80); } for (let i = 0; i < 16; i++) { c.fillStyle = P[i & 1 ? 1 : 3]; c.fillRect(i * 32 + 8, 32, 16, 16); c.fillRect(i * 32 + 8, 456, 16, 16); c.fillRect(i * 32 + 8, 240, 16, 16); } weave(c, w, h, 0.06);
  }],
  rug: [512, 512, [2, 2], (c, w, h, o, r) => { const P = (o.colors || ['#9c1230', '#173f7a', '#f2cf7c', '#f7ead0', '#1f7a5a']); c.fillStyle = P[0]; c.fillRect(0, 0, w, h); const F = (i, k, lw) => { c.strokeStyle = P[k]; c.lineWidth = lw; c.strokeRect(i, i, w - 2 * i, h - 2 * i); }; F(16, 1, 32); F(36, 2, 6); F(56, 3, 26); F(74, 2, 6); for (let i = 0; i < 14; i++) for (const [x, y] of [[56 + i * 30.8, 56], [56 + i * 30.8, h - 56], [56, 56 + i * 30.8], [w - 56, 56 + i * 30.8]]) { c.fillStyle = P[i & 1 ? 0 : 4]; c.save(); c.translate(x, y); c.rotate(0.785); c.fillRect(-7, -7, 14, 14); c.restore(); } const star = (x, y, s, a, b) => { c.save(); c.translate(x, y); for (let k = 0; k < 2; k++) { c.rotate(0.785); c.fillStyle = a; c.fillRect(-s, -s, 2 * s, 2 * s); } c.fillStyle = b; c.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2); c.rotate(0.785); c.fillStyle = a; c.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); c.restore(); }; for (const [x, y] of [[170, 170], [342, 170], [170, 342], [342, 342]]) star(x, y, 46, P[1], P[2]); star(256, 256, 40, P[2], P[4]); for (const [x, y] of [[256, 130], [256, 382], [130, 256], [382, 256]]) star(x, y, 18, P[3], P[1]); weave(c, w, h, 0.07); washes(c, w, h, r, 14, 0.12); }],
  leather: [512, 512, [0.6, 0.6], (c, w, h, o, r) => { const n = 512, A = field(n, 4, 4, 5, 71), B = field(n, 34, 34, 3, 72), a = hex(o.color || '#74442a'); return bake(c, w, h, [0.6, 0.6], (u, v, x, y, q) => { const t = bil(A, n, u, v), g = Math.abs(bil(B, n, u, v) - 0.5) * 2, cr = ss(0, 0.16, g), l = 0.80 + (t - 0.5) * 0.7 + cr * 0.18; q[3] = cr * 0.0016 + t * 0.006; for (let i = 0; i < 3; i++) q[i] = cl(a[i] * l, 0, 255); q[4] = 0.62 - t * 0.35; }); }, { anti: 1 }],
  // Triana-style azulejo (default) | opts.kind 'terracotta' floor | 'roof' barrel tiles
  tile: [512, 512, [1.2, 1.2], (c, w, h, o, r) => {
    if (o.kind === 'roof') { const A = field(512, 20, 20, 4, 81), T = Array.from({ length: 64 }, () => r()); return bake(c, w, h, [1.6, 1.6], (u, v, x, y, q) => { const cx = u * 8, i = cx | 0, fx = cx - i, ry = v * 4 + (i & 1) * 0.5, j = ry | 0, fy = ry - j, hump = Math.sin(fx * Math.PI), t = T[((j % 4) * 8 + i) & 63], n = bil(A, 512, u, v), l = (0.35 + 0.65 * hump) * (fy > 0.93 ? 0.5 : 0.92 + fy * 0.1) * (0.74 + t * 0.5) + (n - 0.5) * 0.3; q[0] = cl(184 * l, 0, 255); q[1] = cl(92 * l, 0, 255); q[2] = cl(58 * l, 0, 255); q[3] = hump * 0.07 + fy * 0.018 + n * 0.004; q[4] = 0.5; }); }
    if (o.kind === 'terracotta') { const n = 4, A = field(512, 10, 10, 5, 82), T = Array.from({ length: 16 }, () => r()); return bake(c, w, h, [1.2, 1.2], (u, v, x, y, q) => { const a = u * n, b = v * n, i = a | 0, j = b | 0, e = Math.min(a - i, 1 - a + i, b - j, 1 - b + j), k = ss(0.008, 0.03, e), t = bil(A, 512, u, v), l = (0.72 + T[j * 4 + i] * 0.3 + (t - 0.5) * 0.5); q[0] = mix(96, 196 * l, k); q[1] = mix(78, 106 * l, k); q[2] = mix(62, 70 * l, k); q[3] = k * 0.006 + t * 0.003; q[4] = mix(0.8, 0.36 + (0.5 - t) * 0.3, k); }); }
    const n = 4, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { c.save(); c.translate(i * s + s / 2, j * s + s / 2); c.fillStyle = '#fbf6ea'; c.fillRect(-s / 2, -s / 2, s, s); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fillStyle = '#1c55b8'; c.beginPath(); c.moveTo(-s / 2, -s / 2); c.lineTo(-s * 0.16, -s / 2); c.quadraticCurveTo(-s * 0.2, -s * 0.2, -s / 2, -s * 0.16); c.fill(); c.fillStyle = '#f2b21c'; c.beginPath(); c.arc(-s / 2, -s / 2, s * 0.17, 0, 1.6); c.lineTo(-s / 2, -s / 2); c.fill(); c.fillStyle = '#16875f'; c.beginPath(); c.ellipse(0, -s * 0.27, s * 0.06, s * 0.16, 0, 0, 7); c.fill(); } c.fillStyle = '#1c55b8'; c.save(); c.rotate(0.785); c.fillRect(-s * 0.13, -s * 0.13, s * 0.26, s * 0.26); c.restore(); c.fillRect(-s * 0.13, -s * 0.13, s * 0.26, s * 0.26); c.fillStyle = '#f2b21c'; c.beginPath(); c.arc(0, 0, s * 0.085, 0, 7); c.fill(); c.strokeStyle = 'rgba(40,40,70,.6)'; c.lineWidth = 2; c.strokeRect(-s / 2, -s / 2, s, s); c.restore(); } washes(c, w, h, r, 10, 0.10);
  }],
  paper: [512, 512, [0.4, 0.4], (c, w, h, o, r) => { const N = tileNoise(9), a = hex(o.color || '#f7f0df'); px(c, w, h, (u, v, x, y, q) => { const n = N(u, v, 3, 3, 5), l = 1 + (n - 0.5) * 0.08 + (((y % 9) < 1) ? -0.012 : 0); q[0] = cl(a[0] * l, 0, 255); q[1] = cl(a[1] * l, 0, 255); q[2] = cl(a[2] * (l - (0.5 - n) * 0.04), 0, 255); }); if (o.text) { c.fillStyle = 'rgba(38,24,34,.82)'; for (let y = 46; y < h - 40; y += 19) { let x = 42; while (x < w - 60) { const l = 10 + r() * 34; if (x + l > w - 40) break; c.fillRect(x, y + (r() - 0.5) * 1.5, l, 6.5); x += l + 7; } } } }],
  // ragged red saltire on white (Tercio / Burgundy). Not tiling
  cross_burgundy: [512, 512, [1.5, 1.5], (c, w, h, o, r) => {
    const fld = o.field || '#fbf7ec', red = o.color || '#cf1226'; c.fillStyle = fld; c.fillRect(0, 0, w, h); const L = Math.hypot(w, h) * 0.47;
    for (const a of [Math.atan2(h, w), -Math.atan2(h, w)]) { c.save(); c.translate(w / 2, h / 2); c.rotate(a); const t = w * 0.050; c.fillStyle = red; c.beginPath(); c.moveTo(-L, -t); for (let i = 0; i < 7; i++) { const x = -L + (i + 0.55) * (2 * L / 7); c.lineTo(x - t * 0.5, -t); c.lineTo(x - t * 1.15, -t * 2.25); c.lineTo(x + t * 0.25, -t * 2.25); c.lineTo(x + t * 0.95, -t); } c.lineTo(L, -t); c.lineTo(L, t); for (let i = 6; i >= 0; i--) { const x = -L + (i + 0.25) * (2 * L / 7); c.lineTo(x + t * 0.95, t); c.lineTo(x + t * 0.25, t * 2.25); c.lineTo(x - t * 1.15, t * 2.25); c.lineTo(x - t * 0.5, t); } c.lineTo(-L, t); c.closePath(); c.fill(); c.fillStyle = 'rgba(70,0,20,.28)'; c.fillRect(-L, t * 0.35, L * 2, t * 0.65); c.fillStyle = 'rgba(255,140,110,.35)'; c.fillRect(-L, -t, L * 2, t * 0.28); c.restore(); }
    weave(c, w, h, 0.05); washes(c, w, h, r, 12, 0.08);
  }],
  // royal standard: quarterly Castile and Leon. Not tiling
  banner_castile: [512, 512, [1.5, 1.5], (c, w, h, o, r) => {
    const R = '#cf1226', W = '#fbf7ec', Y = '#f7bf22', V = '#8b2a86', a = w / 2, b = h / 2; c.fillStyle = R; c.fillRect(0, 0, a, b); c.fillRect(a, b, a, b); c.fillStyle = W; c.fillRect(a, 0, a, b); c.fillRect(0, b, a, b);
    castle(c, a / 2, b / 2 + b * 0.04, a * 0.82, Y, '#1d5cb8'); castle(c, a * 1.5, b * 1.5 + b * 0.04, a * 0.82, Y, '#1d5cb8'); lion(c, a * 1.5, b * 0.53, a * 0.92, V, Y); lion(c, a * 0.5, b * 1.53, a * 0.92, V, Y); c.strokeStyle = Y; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); weave(c, w, h, 0.05); washes(c, w, h, r, 10, 0.10);
  }],
  // hammered gold sheet: plates, tacks, thousands of small dents
  goldleaf: [1024, 1024, [1.4, 1.4], (c, w, h, o, r) => { const n = 512, A = field(n, 5, 5, 5, 91), B = field(n, 22, 22, 2, 92), S = field(n, 3, 3, 4, 93), a = hex(o.color || '#ffc53a'); return bake(c, w, h, [1.4, 1.4], (u, v, x, y, q) => { const t = bil(A, n, u, v), b = bil(B, n, u, v), s = bil(S, n, u, v), X = (u * 2) % 1, Y = (v * 2) % 1, e = Math.min(X, 1 - X, Y, 1 - Y), seam = 1 - ss(0.002, 0.009, e), lip = ss(0.008, 0.014, e) * (1 - ss(0.018, 0.03, e)); let tk = 0; if (e < 0.06) { const ax = (X * 5) % 1 - 0.5, ay = (Y * 5) % 1 - 0.5, d = X < 0.06 || X > 0.94 ? Math.hypot((Math.min(X, 1 - X) - 0.038) * 5, ay) : Math.hypot(ax, (Math.min(Y, 1 - Y) - 0.038) * 5); tk = ss(0.085, 0.05, d); } const pat_ = ss(0.56, 0.74, s) * 0.35, l = (0.95 + (t - 0.5) * 0.14) * (1 - seam * 0.7) * (1 - pat_ * 0.5); q[3] = (b - 0.5) * 0.010 + (t - 0.5) * 0.020 - seam * 0.006 + lip * 0.003 + tk * 0.006; q[0] = cl(a[0] * l, 0, 255); q[1] = cl(a[1] * l * (1 - pat_ * 0.25), 0, 255); q[2] = cl(a[2] * l, 0, 255); q[4] = 0.40 + (s - 0.5) * 0.5 + seam * 0.3 + pat_ * 0.4; }); }],
  // soft round sprite etc. for anyone who needs a puff
  puff: [128, 128, [1, 1], (c, w, h) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }],
  // rows of chasing for silver/steel (engraved breastplate bands)
  engraved: [512, 512, [0.3, 0.3], (c, w, h, o, r) => { const k_ = w / 256; c.save(); c.scale(k_, k_); w /= k_; h /= k_; c.fillStyle = o.color || '#e9eef6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(30,34,46,.75)'; c.lineWidth = 2.4; for (let k = 0; k < 2; k++) { const x = 64 + k * 128; c.strokeRect(x - 26, -6, 52, h + 12); for (let y = 0; y < 4; y++) { c.beginPath(); c.moveTo(x, y * 64); c.bezierCurveTo(x + 34, y * 64 + 16, x - 34, y * 64 + 48, x, y * 64 + 64); c.moveTo(x, y * 64); c.bezierCurveTo(x - 34, y * 64 + 16, x + 34, y * 64 + 48, x, y * 64 + 64); c.stroke(); } } c.restore(); return fromLum(c, w * k_, h * k_, [0.3, 0.3], 0.0016, 0.45); }],
};
LIB.cross_burgundy[0] = LIB.cross_burgundy[1] = LIB.banner_castile[0] = LIB.banner_castile[1] = 1024; LIB.tocapu[0] = LIB.tocapu[1] = LIB.cumbi[0] = LIB.cumbi[1] = 1024;
function wood(c, w, h, o, r, boards, m) {
  const n = 512, A = field(n, 2, 6, 4, 101), F = field(n, 5, 150, 3, 102), K = field(n, 3, 24, 4, 103), a = hex(o.color || '#8f6138'), dk = mixc(a, [34, 20, 18], 0.66), lt = mixc(a, [236, 200, 150], 0.3), T = Array.from({ length: boards }, () => [r(), r(), r()]);
  const nails = []; if (boards > 1) for (let b = 0; b < boards; b++) for (const s of [-1, 1]) for (const k of [0.25, 0.75]) nails.push([((0.5 - T[b][1] + 1) % 1) + s * 0.024, (b + k) / boards]);
  return bake(c, w, h, m, (u, v, x, y, q) => {
    const bf = v * boards, b = bf | 0, fy = bf - b, t = T[b], uu = (u + t[1]) % 1, wv = bil(A, n, uu, v + t[2]), g = Math.sin((v * (boards > 1 ? 7 * boards : 22) * 3.1416 + wv * 15 + t[0] * 20)) * 0.5 + 0.5, f = bil(F, n, uu, v), s = bil(K, n, uu, v), k = g * 0.45 + f * 0.55; let l = (boards > 1 ? 0.78 + t[0] * 0.36 : 1) * (0.86 + (s - 0.5) * 0.5), H = k * 0.0035 + s * 0.004;
    const split = ss(0.74, 0.80, f) * ss(0.5, 0.7, s); l *= 1 - split * 0.6; H -= split * 0.004; if (boards > 1) { const e = Math.min(fy, 1 - fy) / boards * m[1], j = ss(0.001, 0.007, e), jx = Math.abs(uu - 0.5) * m[0], j2 = ss(0.001, 0.005, jx), w_ = Math.min(j, j2); l *= mix(0.12, 1, w_); H += w_ * 0.012 + t[2] * 0.004; for (const p of nails) { const d = Math.hypot((u - p[0]) * m[0], (v - p[1]) * m[1]); if (d < 0.03) { l *= mix(0.25, 1, ss(0.006, 0.012, d)) * mix(0.75, 1, ss(0.01, 0.03, d)); } } }
    for (let i = 0; i < 3; i++) q[i] = cl((k < 0.5 ? mix(dk[i], a[i], 0.3 + k * 1.4) : mix(a[i], lt[i], (k - 0.5) * 1.6)) * l, 0, 255); q[3] = H; q[4] = 0.62 - k * 0.3;
  });
}
LIB.rooftile = [LIB.tile[0], LIB.tile[1], [1.6, 1.6], (c, w, h, o, r) => LIB.tile[3](c, w, h, { ...o, kind: 'roof' }, r)];
const NOTILE = new Set(['cross_burgundy', 'banner_castile', 'puff']), cache = new Map(), canv = new Map();
export const tex = {
  names: Object.keys(LIB), colors: INCA,
  /** opts: repeat (number|[x,y]), seed, color, colors[], + per texture (grid, yoke, kind, text, field, joint). Unknown names return a plain white cloth and warn once. */
  get(name, o = {}) {
    const k = name + JSON.stringify(o); if (cache.has(k)) return cache.get(k); let L = LIB[name]; if (!L) { console.warn('tex: unknown texture', name); L = LIB.cloth; }
    const { repeat, ...rest } = o, ck = name + JSON.stringify(rest); let b = canv.get(ck);
    if (!b) { const s = G.quality < 1 && L[0] >= 1024 ? 0.5 : 1, c = make(L[0] * s, L[1] * s, (x, w, h) => L[3](x, w, h, rest, rng((rest.seed || 1) * 7919 + name.length))); b = { c, t: toTex(c, { clamp: NOTILE.has(name), metres: L[2] }), n: null }; canv.set(ck, b); }
    const t = b.t.clone(); t.needsUpdate = true; if (repeat) t.repeat.set(...[].concat(repeat, repeat).slice(0, 2)); t.name = name; t.userData.metres = L[2]; t.userData.antiTile = L[4]?.anti || 0;
    if (b.c.relief || b.n) { let nt = null; t.userData.normalMap = () => { if (nt) return nt; if (!b.n) { b.n = normalTex(b.c.relief); b.c.relief = null; } nt = b.n.clone(); nt.needsUpdate = true; nt.repeat.copy(t.repeat); nt.offset.copy(t.offset); nt.userData.rough = 1; return nt; }; } cache.set(k, t); return t;
  },
  /** raw HTMLCanvasElement of a library texture (UI can use it as a background) */
  image(name, o = {}) { return tex.get(name, o).image; },
  canvas(w, h, draw, o = {}) { return toTex(make(w, h, (x, a, b) => { draw(x, a, b); }), o); },
  /** draw one tocapu glyph k (0-19) of size s at the ctx origin */
  glyph, field, bil,
};
// ---------------------------------------------------------------- micro surface library: 256^2 x 8 layers. rg = height gradient (.5 = flat), b = height, a = gloss variation
export function detailArray() {
  const n = 256, L = 8, D = new Uint8Array(n * n * 4 * L), F = (a, b, o, s, g) => field(n, a, b, o, s, g), H = new Float32Array(n * n), r = rng(77), TAU = Math.PI * 2;
  const pts = (k) => { const P = []; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) P.push([(i + 0.15 + r() * 0.7) / k, (j + 0.15 + r() * 0.7) / k]); return P; }, worley = (P, k, u, v) => { const ci = u * k | 0, cj = v * k | 0; let d = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((cj + j + k) % k) * k + (ci + i + k) % k]; let dx = Math.abs(p[0] - u), dy = Math.abs(p[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); d = Math.min(d, dx * dx + dy * dy); } return Math.sqrt(d) * k; };
  const P1 = pts(26), P2 = pts(9), a1 = F(7, 7, 6, 201, 0.62), a2 = F(40, 40, 3, 202), a3 = F(4, 4, 4, 203), b1 = F(5, 5, 4, 204), sl = F(3, 32, 2, 205), sw = F(32, 3, 2, 206), m1 = F(2, 120, 2, 207), m2 = F(5, 5, 3, 208), w1 = F(3, 40, 4, 209), w2 = F(2, 7, 3, 210), g1 = F(110, 110, 2, 211), hd = F(18, 18, 4, 212);
  const fn = [
    (u, v, i) => a1[i] * 1.1 + a2[i] * 0.35 - ss(0.60, 0.80, a2[i]) * 0.6 + g1[i] * 0.12,
    (u, v, i) => { const U = u * 48, V = v * 48, s = ((U | 0) + (V | 0)) & 1 ? 1 : 0, a = Math.sin((U % 1) * Math.PI), b = Math.sin((V % 1) * Math.PI), x = s ? a * 0.55 + b * b * 0.1 : b * 0.55 + a * a * 0.1; return x * (0.55 + 0.9 * (s ? sw[i] : sl[i])) + b1[i] * 0.5; },
    (u, v, i) => m1[i] * 0.07 + m2[i] * 1.3 + g1[i] * 0.10,
    (u, v, i) => { const d = worley(P1, 26, u, v); return ss(0.0, 0.42, d) * 0.5 + hd[i] * 0.3 + b1[i] * 0.4; },
    (u, v, i) => w1[i] * 0.9 + Math.sin(v * TAU * 9 + w2[i] * 14) * 0.16 - ss(0.66, 0.8, w1[i]) * 0.5,
    (u, v, i) => { const p = (v * 9 + b1[i] * 2.2) % 1; return (p < 0.7 ? p / 0.7 : (1 - p) / 0.3) * 0.55 * ss(0.3, 0.7, a3[i]) + g1[i] * 0.22 + b1[i] * 0.5; },
    (u, v, i) => ss(0, 0.22, Math.abs(hd[i] - 0.5)) * 0.8 + b1[i] * 0.6,
    (u, v, i) => { const d = worley(P2, 9, u, v); return Math.min(1, d * d * 1.3) * 0.9 + b1[i] * 0.3 + g1[i] * 0.03; },
  ];
  for (let l = 0; l < L; l++) {
    let m = 0, sq = 0, gs = 0; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const h = H[i] = fn[l](x / n, y / n, i); m += h; sq += h * h; } m /= n * n; const sd = Math.sqrt(Math.max(1e-9, sq / (n * n) - m * m)), gx = (x, y) => H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], gy = (x, y) => H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x];
    for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) { const a = gx(x, y), b = gy(x, y); gs += a * a + b * b; } const k = 0.5 / (Math.sqrt(gs / (n * n / 4)) * 2.2), rv = [a3, b1, m2, hd, w2, a3, a3, m2][l];
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const q = (l * n * n + i) * 4; D[q] = cl(0.5 + gx(x, y) * k) * 255; D[q + 1] = cl(0.5 + gy(x, y) * k) * 255; D[q + 2] = cl(0.5 + (H[i] - m) / sd * 0.2) * 255; D[q + 3] = rv[i] * 255; }
  }
  const t = new THREE.DataArrayTexture(D, n, n, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
