// Inca architecture: baked painterly surface textures (albedo + normal) and the material table. Owner: inca-arch.
// Each surface is generated once from one height function, so the painted bevel and the lit bevel always agree.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../core/ctx.js';
import * as M from '../render/materials.js';
import { M as S } from './matlib.js';

const hash = (i, j, s = 0) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
/** tileable value noise: u,v in 0..1, px/py = lattice periods */
function vn(u, v, px, py, s) { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = mod(i, px), b = mod(i + 1, px), c = mod(j, py), d = mod(j + 1, py); return lerp(lerp(hash(a, c, s), hash(b, c, s), fx), lerp(hash(a, d, s), hash(b, d, s), fx), fy); }
const fb = (u, v, p, q, s) => vn(u, v, p, q, s) * 0.55 + vn(u, v, p * 2, q * 2, s + 1) * 0.3 + vn(u, v, p * 4, q * 4, s + 2) * 0.15;

/** fn(u,v,out) writes out.h (metres-ish) and out.r,g,b (0..1 sRGB). str = normal strength */
function bake(w, h, fn, str) {
  const H = new Float32Array(w * h), A = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4), o = { h: 0, r: 1, g: 1, b: 1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; fn((x + 0.5) / w, (y + 0.5) / h, o); H[i] = o.h; A[i * 4] = clamp(o.r) * 255; A[i * 4 + 1] = clamp(o.g) * 255; A[i * 4 + 2] = clamp(o.b) * 255; A[i * 4 + 3] = 255; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (H[y * w + (x + 1) % w] - H[y * w + (x + w - 1) % w]) * str, dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * str, l = 1 / Math.hypot(dx, dy, 1);
    N[i * 4] = (-dx * l * 0.5 + 0.5) * 255; N[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; N[i * 4 + 2] = (l * 0.5 + 0.5) * 255; N[i * 4 + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(A, true), normalMap: mk(N, false) };
}
// stones are painted near-white; the vertex tint carries the local stone colour
const stoneCol = (o, id, edge, v, n, warm = 1) => { const a = hash(id, 11, 5), b = hash(id, 29, 5), lit = 0.8 + a * 0.16 + (n - 0.5) * 0.16; const e = smooth(0, 0.35, edge); o.r = lit * (0.99 + (b - 0.5) * 0.09 * warm); o.g = lit * (0.985 + (b - 0.5) * 0.02); o.b = lit * (0.98 - (b - 0.5) * 0.1 * warm); const k = lerp(0.46, 1, Math.min(1, e * 1.5)); o.r *= k; o.g *= k * 0.97; o.b *= lerp(0.56, 1, Math.min(1, e * 1.5)); };

// --- courses of fitted rectangular stones
function ashlarFn(rows, perRow, tw, th, seed) {
  const R = [], r = rng(seed); let y = 0; const hs = Array.from({ length: rows }, (_, i) => 0.78 + r() * 0.5), sum = hs.reduce((a, b) => a + b);
  hs.forEach((h, i) => { const H = h / sum, n = perRow + Math.floor(r() * 3) - 1, ws = Array.from({ length: n }, () => 0.7 + r() * 0.75), s = ws.reduce((a, b) => a + b), off = r(); let x = 0; R.push({ y0: y, y1: y += H, off, c: ws.map((w, j) => { const c = { x0: x, x1: x += w / s, id: i * 40 + j + seed * 7 }; return c; }) }); });
  return (u, v, o) => {
    const wob = (vn(u, v, 10, 8, 3) - 0.5) * 0.006, row = R.find(q => v < q.y1) || R[rows - 1], uu = mod(u + row.off + wob * 0.4, 1), c = row.c.find(q => uu < q.x1) || row.c[row.c.length - 1];
    const dx = Math.min(uu - c.x0, c.x1 - uu) * tw, dy = Math.min(v - row.y0, row.y1 - v) * th + wob * 0.6, k = 0.075; let d = Math.min(dx, dy); if (dx < k && dy < k) d = k - Math.hypot(k - dx, k - dy); d = Math.max(0, d);
    const n = fb(u, v, 24, 16, 9), nb = vn(u, v, 90, 60, 4); const p = smooth(0, 0.085, d); o.h = p * 0.05 + smooth(0, 0.3, d) * 0.016 + n * 0.012 + nb * 0.0022;
    stoneCol(o, c.id, d / 0.12, v, n * 0.7 + nb * 0.3); const top = smooth(0.1, 0.02, (row.y1 - v) * th) * smooth(0.012, 0.03, d) * 0.1; o.r += top; o.g += top; o.b += top * 0.9;
  };
}
// --- cyclopean / polygonal / fieldstone: voronoi on a torus, exact bisector distance
function cellFn(nx, ny, tw, th, { seed, jit, bev, joint, mortar, pillow, sx = 1 }) {
  const P = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([((i + 0.5 + (j % 2) * 0.5 + (hash(i, j, seed) - 0.5) * jit) / nx) * tw / sx, ((j + 0.5 + (hash(i, j, seed + 1) - 0.5) * jit) / ny) * th, j * nx + i]);
  const W = tw / sx, at = (i, j) => { const ii = mod(i, nx), jj = mod(j, ny), p = P[jj * nx + ii]; return [p[0] + (i - ii) / nx * W, p[1] + (j - jj) / ny * th, p[2]]; };
  return (u, v, o) => {
    const wob = (vn(u, v, 12, 12, seed) - 0.5) * 0.05, x = u * W + wob, y = v * th - wob, ci = Math.floor(u * nx - 0.5), cj = Math.floor(v * ny); let b = null, bd = 1e9; const near = [];
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 3; i++) { const p = at(i, j), d = (p[0] - x) ** 2 + (p[1] - y) ** 2; near.push([p, d]); if (d < bd) { bd = d; b = p; } }
    let e = 1e9, e2 = 1e9; for (const [p, d] of near) if (p !== b) { const q = (d - bd) / (2 * Math.hypot(p[0] - b[0], p[1] - b[1])); if (q < e) { e2 = e; e = q; } else if (q < e2) e2 = q; }
    const k = bev; let d = e; if (e < k && e2 < k) d = Math.max(0, k - Math.hypot(k - e, k - e2)); d = Math.max(0, d - joint);
    const n = fb(u, v, 18, 18, seed + 4), nb = vn(u, v, 80, 80, 4); o.h = smooth(0, bev, d) * pillow + smooth(0, bev * 3.5, d) * pillow * 0.4 + n * 0.014 + nb * 0.0025; stoneCol(o, b[2] + seed * 50, d / (bev * 1.3), v, n * 0.7 + nb * 0.3, mortar ? 0.8 : 0.6);
    if (mortar && d <= 0.0001) { const q = 0.58 + n * 0.16; o.r = q * 1.02; o.g = q * 0.93; o.b = q * 0.82; o.h = 0.012 + n * 0.012; }
  };
}
const plasterFn = (u, v, o) => { const n = fb(u, v, 5, 5, 21), m = vn(u, v, 40, 22, 8), c = Math.abs(vn(u, v, 7, 7, 31) - 0.5), crack = 0.55 * smooth(0.009, 0, c) * smooth(0.62, 0.75, vn(u, v, 4, 4, 77)); const l = 0.88 + n * 0.14 + (m - 0.5) * 0.06 - crack * 0.22; o.r = l; o.g = l * 0.985; o.b = l * 0.96; o.h = n * 0.03 + m * 0.006 - crack * 0.02; };
const adobeFn = (u, v, o) => { const rows = 20, r = Math.floor(v * rows), uu = mod(u * 8 + (r % 2) * 0.5 + hash(r, 1) * 0.3, 8), i = Math.floor(uu), fx = uu - i, fy = v * rows - r, d = Math.min(Math.min(fx, 1 - fx) * 0.5, Math.min(fy, 1 - fy) * 0.2), worn = smooth(0.35, 0.6, fb(u, v, 5, 5, 3)), n = vn(u, v, 50, 50, 7), e = smooth(0.0, 0.03, d); const l = lerp(0.9, lerp(0.66, 0.84 + hash(i, r, 2) * 0.14, e), worn * 0.9) + (n - 0.5) * 0.08; o.r = l; o.g = l * 0.97; o.b = l * 0.92; o.h = lerp(0.03, e * 0.032, worn) + n * 0.006; };
const thatchFn = (u, v, o) => { // straw runs along V
  const s = (f, q, k) => vn(u + (vn(u, v, 5, 3, k + 40) - 0.5) * 0.02, v, f, q, k), a = s(150, 5, 1), b = s(70, 3, 2), c = s(26, 2, 3), n = a * 0.5 + b * 0.32 + c * 0.25, tip = Math.pow(1 - v, 3); const l = 0.68 + n * 0.4; o.r = l * 1.02; o.g = l * (0.97 - (1 - n) * 0.04); o.b = l * (0.9 - (1 - n) * 0.12); const k = 1 - tip * 0.18; o.r *= k; o.g *= k; o.b *= k; o.h = a * 0.014 + b * 0.02 + c * 0.018; };
// one dressed monolith: soft pitting, chisel facets, a little lichen. No joints, so a block reads as ONE stone
const rockFn = (u, v, o) => { const n = fb(u, v, 4, 4, 91), f = vn(u, v, 9, 11, 19), p = vn(u, v, 46, 46, 23), pit = smooth(0.72, 0.9, p), lich = smooth(0.63, 0.78, fb(u, v, 6, 6, 37)); const l = 0.84 + (n - 0.5) * 0.22 + (f - 0.5) * 0.1 - pit * 0.035; o.r = l * lerp(1, 0.99, lich); o.g = l * lerp(0.985, 1.0, lich); o.b = l * lerp(0.975, 0.92, lich); o.h = n * 0.05 + f * 0.022 - pit * 0.003; };
// plaited ichu cable: u round the rope, v along it (metres)
const braidFn = (u, v, o) => { const a = ((u * 3 + v * 7) % 1 + 1) % 1, b = Math.sin(a * Math.PI), f = vn(u, v, 40, 90, 13), g = Math.sin((u * 9 - v * 40) * Math.PI * 2) * 0.5 + 0.5; const l = 0.5 + b * 0.42 + (f - 0.5) * 0.2 + g * 0.05; o.r = l; o.g = l * (0.94 + b * 0.05); o.b = l * (0.84 + b * 0.1); o.h = b * 0.06 + f * 0.012; };
const clothFn = (u, v, o) => { const a = Math.sin(u * Math.PI * 2 * 64) * 0.5 + 0.5, b = Math.sin(v * Math.PI * 2 * 64) * 0.5 + 0.5, n = fb(u, v, 4, 6, 12), f = vn(u, v, 7, 1, 5); const l = 0.87 + n * 0.1 + (a * b - 0.25) * 0.06; o.r = l; o.g = l * 0.995; o.b = l * 0.975; o.h = f * 0.05 + a * 0.0012 + b * 0.0012; };
const paveFn = cellFn(9, 9, 5, 5, { seed: 61, jit: 0.75, bev: 0.045, joint: 0.012, mortar: true, pillow: 0.02 });
const sandFn = (u, v, o) => { const n = fb(u, v, 4, 4, 15), g = vn(u, v, 110, 110, 3), w = Math.sin((v * 9 + vn(u, v, 4, 5, 44) * 1.6) * Math.PI * 2) * 0.5 + 0.5, p = smooth(0.86, 0.95, vn(u, v, 60, 60, 9)); const l = 0.88 + (n - 0.5) * 0.16 + (g - 0.5) * 0.07 + w * 0.025 - p * 0.12; o.r = l; o.g = l * 0.985; o.b = l * 0.955; o.h = n * 0.03 + w * 0.012 + g * 0.006 + p * 0.01; };
const turfFn = (u, v, o) => { const n = fb(u, v, 7, 7, 51), b = vn(u, v, 120, 120, 6), l = 0.72 + n * 0.3 + (b - 0.5) * 0.25; o.r = l * 0.97; o.g = l; o.b = l * 0.9; o.h = n * 0.06 + b * 0.02; };
// repousse gold plate: soft hammer dimples so the matcap breaks up into moving glints
const hammerFn = (u, v, o) => { const n = fb(u, v, 14, 14, 71), l = 0.9 + n * 0.12; o.r = o.g = o.b = l; o.h = n * 0.02; };

// key: [w,h, metres per tile U, V, fn, normal strength]
const SURF = {
  ashlar: () => [1024, 512, 7, 3.5, ashlarFn(8, 10, 7, 3.5, 5), 27], ashlar_big: () => [1024, 512, 14, 7, ashlarFn(7, 10, 14, 7, 9), 24],
  polygonal: () => [1024, 512, 9, 4.5, cellFn(9, 6, 9, 4.5, { seed: 3, jit: 0.9, bev: 0.09, joint: 0.006, pillow: 0.06 }), 28],
  fieldstone: () => [512, 512, 4, 4, cellFn(10, 15, 4, 4, { seed: 15, jit: 0.85, bev: 0.035, joint: 0.016, mortar: true, pillow: 0.045, sx: 1 }), 22],
  rock: () => [512, 512, 3.2, 3.2, rockFn, 34],
  rope: () => [128, 512, 1, 1, braidFn, 20],
  adobe: () => [512, 512, 4, 4, adobeFn, 30], plaster: () => [512, 512, 5, 5, plasterFn, 16], thatch: () => [512, 512, 2.2, 2.2, thatchFn, 30], cloth: () => [256, 256, 2, 2, clothFn, 18],
  pave: () => [512, 512, 5, 5, paveFn, 30], sand: () => [512, 512, 7, 7, sandFn, 14], turf: () => [256, 256, 4, 4, turfFn, 10], hammer: () => [256, 256, 1.5, 1.5, hammerFn, 30],
};
const TILE = { sand: [7, 7], rock: [3.2, 3.2], ashlar: [7, 3.5], ashlar_big: [14, 7], polygonal: [9, 4.5], fieldstone: [4, 4], adobe: [4, 4], plaster: [5, 5], thatch: [2.2, 2.2], cloth: [2, 2], pave: [5, 5], turf: [4, 4], gold: [1.5, 1.5], sungold: [1.5, 1.5], silver: [1.5, 1.5], frieze: [1, 1], tocapu: [4, 1] };
export const tileOf = k => TILE[k] || [1, 1];
const sc = new Map();
export function surface(k) { if (!sc.has(k)) { const [w, h, , , fn, s] = SURF[k](); sc.set(k, bake(w, h, fn, s)); } return sc.get(k); }

function canvasTex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
/** 8 x 1 strip of hard geometric tocapu squares */
const tocapuTex = () => canvasTex(1024, 256, (g, W, H) => {
  const s = 128, pal = ['#c81e2b', '#f5c431', '#f6efdd', '#1a1626', '#1f5fae', '#7d2a6b', '#2f8f4e'];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) {
    const x = i * s, y = j * s, k = i + j * 8, a = pal[k % 7], b = pal[(k * 3 + 1 + (k > 6)) % 7] === a ? pal[(k + 3) % 7] : pal[(k * 3 + 1 + (k > 6)) % 7], c = pal[(k * 5 + 4) % 7]; g.fillStyle = a; g.fillRect(x, y, s, s); g.fillStyle = b; const u = s / 8, R = (X, Y, w, h) => g.fillRect(x + X * u, y + Y * u, w * u, h * u);
    switch (k % 8) {
      case 0: for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) if ((p + q) % 2) R(p * 2, q * 2, 2, 2); break;
      case 1: R(1, 1, 6, 6); g.fillStyle = a; R(2, 2, 4, 4); g.fillStyle = c; R(3, 3, 2, 2); break;
      case 2: for (let q = 0; q < 4; q++) R(q, q * 2, 8 - q * 2 > 0 ? 8 - q * 2 : 1, 1); g.fillStyle = c; R(3, 7, 2, 1); break;
      case 3: R(0, 0, 4, 4); R(4, 4, 4, 4); g.fillStyle = c; R(1, 5, 2, 2); R(5, 1, 2, 2); break;
      case 4: R(3, 0, 2, 8); R(0, 3, 8, 2); R(2, 2, 4, 4); g.fillStyle = a; R(3, 3, 2, 2); break;
      case 5: g.beginPath(); g.moveTo(x + s / 2, y); g.lineTo(x + s, y + s / 2); g.lineTo(x + s / 2, y + s); g.lineTo(x, y + s / 2); g.fill(); g.fillStyle = c; R(3, 3, 2, 2); break;
      case 6: R(0, 0, 8, 2); R(6, 2, 2, 4); R(2, 4, 4, 2); R(0, 6, 8, 2); break;
      case 7: for (let q = 0; q < 8; q++) R(q, 7 - q, 1, q + 1); g.fillStyle = c; R(1, 1, 2, 2); break;
    }
    g.fillStyle = '#1a1626'; g.fillRect(x, y, s, 5); g.fillRect(x, y, 5, s);
  }
});
/** painted stepped-fret frieze, 1 tile = one motif */
const friezeTex = () => canvasTex(256, 256, (g, s) => { g.fillStyle = '#f7f1e2'; g.fillRect(0, 0, s, s); const u = s / 8; g.fillStyle = '#c62a25'; for (let q = 0; q < 4; q++) g.fillRect(q * u, (7 - q * 2) * u - u, (8 - q * 2) * u, 2 * u); g.fillStyle = '#f2b632'; g.fillRect(0, 0, s, u * 0.55); g.fillRect(0, s - u * 0.55, s, u * 0.55); g.fillStyle = '#f7f1e2'; g.fillRect(3.3 * u, 5 * u, 1.4 * u, 1.4 * u); });

const mats = new Map();
// scanned surface behind each key: [matlib id, options]. Vertex colour stays the local stone colour (norm 1), the scan brings grain, joints and relief.
const SCAN = {
  ashlar: ['ashlar', { relief: 0.7, bump: 1.15 }], ashlar_big: ['ashlar_big', { scale: 1.9, relief: 0.8, bump: 1.2 }], polygonal: ['polygonal', { scale: 1.25, relief: 0.8, bump: 1.25 }], fieldstone: ['fieldstone', { relief: 0.7, bump: 1.2 }],
  rock: ['granite', { tri: 1, bump: 1.2 }], adobe: ['adobe', { tri: 1, dust: 0.25 }], plaster: ['plaster', { tri: 1 }], thatch: ['thatch', { tri: 1, bump: 1.4, rough: 0.05, norm: 0.6, tint: new THREE.Color(1.4, 1.36, 1.32) }], pave: ['flagstone', { tri: 1, dust: 0.3 }], sand: ['sand_fine', { tri: 1 }], turf: ['grass_alpine', { tri: 1 }],
  rope: ['rope', { antitile: false }], cloth: ['wool', { tri: 1, double: true, scale: 1.5, antitile: false }],
};
/** every mesh of this module goes through here; all use vertex colours */
export function surf(k) {
  if (mats.has(k)) return mats.get(k); let m;
  if (k === 'gold' || k === 'silver' || k === 'sungold') m = S(k === 'silver' ? 'silver' : 'gold', { unique: true, vertexColors: true, norm: 1, rim: 0.6, key: k, ...(k === 'sungold' ? { emissive: '#ff8a10', emissiveIntensity: 0.55 } : {}) });
  else if (k === 'paint') m = M.mat({ vertexColors: true }); else if (k === 'paint2') m = M.mat({ vertexColors: true, double: true });
  else if (k === 'sway') m = M.mat({ vertexColors: true, double: true, wind: 0.12 }); else if (k === 'glow') m = M.mat({ vertexColors: true, emissive: '#ffb02e', emissiveIntensity: 1.6 });
  else if (k === 'water') m = M.mat({ vertexColors: true, transparent: true, opacity: 0.78, rough: 0.1 });
  else if (k === 'tocapu') m = M.mat({ map: tocapuTex(), vertexColors: true, double: true }); else if (k === 'frieze') m = M.mat({ map: friezeTex(), vertexColors: true });
  else { const [id, o] = SCAN[k] || SCAN.rock, { tri, ...r } = o; m = S(id, { vertexColors: true, norm: 1, ...(tri ? {} : { triplanar: false, uvTile: tileOf(k) }), ...r }); }
  mats.set(k, m); return m;
}
