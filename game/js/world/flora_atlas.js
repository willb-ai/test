// Painted foliage atlas: every leaf, frond, flower and bark tile the flora uses, drawn once on a canvas.
// Alpha-cut tiles are bled outward (no dark fringes) so mip-mapped foliage stays clean and bright.
import * as THREE from 'three';
import { rng } from '../core/ctx.js';
const W = 2048, H = 1024;
export const TILES = {
  frond: [0, 0, 256, 512], fern: [256, 0, 256, 512], strand: [512, 0, 256, 512], puyabloom: [768, 0, 256, 512], tuft: [1024, 0, 256, 512],
  cantuta: [1280, 0, 256, 256], daisies: [1280, 256, 256, 256], lupin: [1536, 0, 128, 512], quinoa: [1664, 0, 128, 512], plume: [1792, 0, 128, 512], vine: [1920, 0, 128, 512],
  broad: [0, 512, 256, 256], fine: [256, 512, 256, 256], jungle: [512, 512, 256, 256], mangrove: [768, 512, 256, 256], potato: [1024, 512, 256, 256], fig: [1280, 512, 256, 256], endgrain: [1536, 512, 256, 256], solid: [1792, 512, 256, 256],
  feather: [0, 768, 256, 256], palmate: [256, 768, 256, 256], bark: [512, 768, 256, 256], paper: [768, 768, 256, 256], rings: [1024, 768, 256, 256], cactus: [1280, 768, 256, 256], grain: [1536, 768, 256, 256], smooth: [1792, 768, 256, 256],
};
const OPAQUE = new Set(['endgrain', 'solid', 'bark', 'paper', 'rings', 'cactus', 'grain', 'smooth']);
/** tile-local (u 0-1, v 0=bottom 1=top) -> atlas uv, inset to keep mips from bleeding */
export function tileUV(name, u, v, out = [0, 0]) { const t = TILES[name], p = OPAQUE.has(name) ? 7 : 3; out[0] = (t[0] + p + u * (t[2] - 2 * p)) / W; out[1] = (t[1] + t[3] - p - v * (t[3] - 2 * p)) / H; return out; }

const g255 = (l, a = 1, warm = 0) => `rgba(${Math.min(255, l * 255 + warm * 40) | 0},${Math.min(255, l * 255 + warm * 14) | 0},${Math.max(0, l * 255 - warm * 60) | 0},${a})`;
/** one pointed leaf from (x,y) along ang; lum is its brightness, drawn with a lit half, a shaded half and a pale vein */
function leaf(c, x, y, ang, len, wid, lum, { fat = .42, warm = 0, vein = true } = {}) {
  c.save(); c.translate(x, y); c.rotate(ang);
  const half = s => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * .12, s * wid * .9, len * fat * 1.5, s * wid, len, 0); c.lineTo(0, 0); c.fill(); };
  c.fillStyle = g255(lum * .84, 1, warm); half(1); c.fillStyle = g255(lum, 1, warm); half(-1);
  if (vein) { c.strokeStyle = g255(Math.min(1, lum * 1.14), .8, warm); c.lineWidth = Math.max(.8, wid * .1); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * .9, 0); c.stroke(); }
  c.restore();
}
/** layered rosette of leaves filling a round clump: dark ones at the back, bright ones in front, ragged outline */
function clump(c, r, { n, len, wid, fat, lo = .56, hi = 1, R = 116, squash = 1, draw } = {}) {
  for (let i = 0; i < n; i++) {
    const t = i / n, a = r() * 6.283, rad = Math.sqrt(r()) * (R - len * .72) * (1 - t * .12), x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad * squash;
    const l = lo + (hi - lo) * Math.pow(t, .8) * (.82 + .18 * r()), ang = a + (r() - .5) * 1.5;
    draw ? draw(c, x, y, ang, l, r) : leaf(c, x, y, ang, len * (.7 + .5 * r()), wid * (.8 + .4 * r()), l, { fat });
  }
}
const P = {
  solid(c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); },
  broad(c, r) { clump(c, r, { n: 120, len: 40, wid: 12 }); },
  fine(c, r) { clump(c, r, { n: 300, len: 21, wid: 6.5, lo: .5, R: 120 }); },
  jungle(c, r) { clump(c, r, { n: 52, len: 66, wid: 19, fat: .5, lo: .5 }); },
  mangrove(c, r) { clump(c, r, { n: 74, len: 46, wid: 17, fat: .6, lo: .52 }); },
  potato(c, r) { clump(c, r, { n: 90, len: 42, wid: 17, fat: .55, lo: .55 }); },
  feather(c, r) { // bipinnate Prosopis foliage: lacy little combs
    clump(c, r, { n: 210, len: 34, R: 124, lo: .55, draw(c, x, y, a, l) { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = g255(l * .8); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(17, 3, 34, 0); c.stroke(); c.strokeStyle = g255(l); c.lineWidth = 2.3; c.lineCap = 'round'; for (let i = 3; i < 34; i += 3.9) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i, 1); c.lineTo(i + 3.4, s * 7.5 * Math.sin(Math.PI * (.14 + i / 42))); c.stroke(); } c.restore(); } });
  },
  palmate(c, r) { clump(c, r, { n: 30, R: 122, len: 40, lo: .58, draw(c, x, y, a, l) { for (let k = 0; k < 8; k++) leaf(c, x, y, a + k * .785, 32, 6.5, l * (.88 + .12 * (k & 1)), { fat: .6 }); c.fillStyle = g255(1); c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } }); },
  fig(c, r) { // deeply lobed fig leaves
    clump(c, r, { n: 40, R: 122, len: 46, lo: .52, draw(c, x, y, a, l) { for (const [d, k] of [[-1.5, .62], [1.5, .62], [-.72, .86], [.72, .86], [0, 1]]) leaf(c, x, y, a + d, 46 * k, 13, l * (d ? .94 : 1), { fat: .75 }); } });
  },
  frond(c, r) { // pinnate palm frond, rib up the middle, stem at the bottom
    for (const s of [-1, 1]) for (let i = 0; i < 36; i++) {
      const t = i / 35, y = 500 - t * 455, L = 122 * Math.pow(Math.sin(Math.PI * (.16 + .8 * t)), .6) * (.9 + .12 * r()), a = s > 0 ? -.3 - t * .62 : Math.PI + .3 + t * .62;
      const ex = 128 + Math.cos(a) * L, ey = y + Math.sin(a) * L; c.fillStyle = g255(.66 + .32 * r() + (s > 0 ? .03 : -.03)); c.beginPath(); c.moveTo(128, y + 9); c.quadraticCurveTo(128 + Math.cos(a) * L * .5, y + Math.sin(a) * L * .4 - 9, ex, ey + 4); c.quadraticCurveTo(128 + Math.cos(a) * L * .5, y + Math.sin(a) * L * .5 + 13, 128, y - 9); c.fill();
    }
    leaf(c, 128, 52, -Math.PI / 2, 48, 7, .95); c.strokeStyle = g255(1, 1, .9); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 511); c.lineTo(128, 60); c.stroke();
  },
  fern(c, r) { // lacy triangular fern frond
    for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
      const t = i / 23, y = 470 - t * 430, L = 118 * Math.pow(1 - t, .75) * (t < .08 ? .75 : 1) + 7, a = s > 0 ? -.28 : Math.PI + .28; c.save(); c.translate(128, y); c.rotate(a);
      const l = .68 + .3 * t; c.strokeStyle = g255(l * .85); c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.stroke(); for (let k = 3; k < L - 2; k += 6.2) { const q = 11 * (1 - k / L) + 3.5; for (const e of [-1, 1]) leaf(c, k, 0, e * .95, q, 3.6, l * (e < 0 ? 1 : .86), { vein: false, fat: .6 }); } leaf(c, L - 5, 0, 0, 9, 3, l, { vein: false }); c.restore();
    }
    c.strokeStyle = g255(.72, 1, 1); c.lineWidth = 4.5; c.beginPath(); c.moveTo(128, 511); c.lineTo(128, 38); c.stroke();
  },
  strand(c, r) { // weeping molle: hanging pinnate strands with pink peppercorns (tile top = attachment)
    for (let k = 0; k < 9; k++) {
      const x0 = 22 + k * 26 + r() * 8, L = 360 + r() * 130, sway = (r() - .5) * 34, l0 = .6 + .36 * r(), at = t => [x0 + sway * t * t, 4 + L * t];
      c.strokeStyle = g255(l0 * .8, 1, .4); c.lineWidth = 2.4; c.beginPath(); for (let t = 0; t <= 1; t += .05) c.lineTo(...at(t)); c.stroke();
      for (let t = .03; t < 1; t += .021) for (const s of [-1, 1]) { const [x, y] = at(t); leaf(c, x, y, Math.PI / 2 - s * .75, 21 * (1 - t * .45), 3.6, l0 * (.86 + .2 * r()), { vein: false }); }
      if (k % 2) { const t0 = .2 + r() * .4; for (let i = 0; i < 16; i++) { const [x, y] = at(t0 + i * .008); const px = x + (r() - .5) * 15, py = y + (r() - .5) * 8; c.fillStyle = ['#ff6f7d', '#f2475f', '#ff97a0'][i % 3]; c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill(); } }
    }
  },
  puyabloom(c, r) { // dense creamy-green Puya flowers between grey woolly bracts (fills the tile edge to edge, ragged sides)
    c.fillStyle = '#9aa77c'; c.fillRect(14, 0, 228, 512);
    for (let i = 0; i < 300; i++) { const x = 8 + r() * 240, y = r() * 520 - 4; leaf(c, x, y, -Math.PI / 2 + (x - 128) / 128 * 1.1 + (r() - .5) * .5, 34, 7, .55 + .2 * r(), { warm: .25 }); }
    for (let i = 0; i < 270; i++) { const x = 14 + r() * 228, y = 6 + r() * 500, s = 8 + r() * 4, a = r() * 6; for (let k = 0; k < 3; k++) { c.fillStyle = ['#fffff0', '#f3f8cf', '#e6f2b0'][(k + i) % 3]; c.beginPath(); c.ellipse(x + Math.cos(a + k * 2.1) * s * .55, y + Math.sin(a + k * 2.1) * s * .55, s * .72, s * .42, a + k * 2.1, 0, 7); c.fill(); } c.fillStyle = '#ff9d2e'; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); }
  },
  tuft(c, r) { for (let i = 0; i < 74; i++) { const t = i / 74, x = 128 + (r() - .5) * 46, e = 128 + (x - 128) * 1.2 + (r() - .5) * 190, top = 20 + r() * 200 + Math.abs(e - 128) * .7, l = .55 + .45 * t; c.fillStyle = g255(l); c.beginPath(); c.moveTo(x - 4, 512); c.quadraticCurveTo(x - 2, 300, e, top); c.quadraticCurveTo(x + 5, 310, x + 4, 512); c.fill(); if (i % 5 == 0) { c.fillStyle = g255(1, 1, .5); c.beginPath(); c.ellipse(e, top + 12, 3.4, 17, (e - 128) * .004, 0, 7); c.fill(); } } },
  cantuta(c, r) { clump(c, r, { n: 120, len: 27, wid: 8, lo: .3, hi: .62, draw(c, x, y, a, l) { c.globalCompositeOperation = 'source-over'; leaf(c, x, y, a, 26, 8, l); } }); const im = c.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) { d[i] *= .55; d[i + 2] *= .42; } c.putImageData(im, 0, 0); },
  daisies(c, r) { // grasses and small flowers, several species; painted colour
    for (let i = 0; i < 46; i++) { const x = 20 + r() * 216, e = x + (r() - .5) * 60; c.strokeStyle = `hsl(${84 + r() * 30},62%,${34 + r() * 22}%)`; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x, 170, e, 70 + r() * 120); c.stroke(); }
    const k = [['#ffd21f', '#ff8a00'], ['#ffffff', '#ffc81f'], ['#ff6fae', '#ffe36b'], ['#9a6bff', '#fff3a0'], ['#ffffff', '#ffc81f'], ['#ffb81c', '#a83c00']];
    for (let i = 0; i < 21; i++) { const x = 26 + r() * 204, y = 26 + r() * 130, s = 10 + r() * 6, q = k[i % 6]; c.strokeStyle = '#4f8f33'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y + 60, x + (128 - x) * .25, 256); c.stroke(); for (let p = 0; p < 7; p++) { const a = p * .8976; c.fillStyle = q[0]; c.beginPath(); c.ellipse(x + Math.cos(a) * s * .7, y + Math.sin(a) * s * .7, s * .62, s * .34, a, 0, 7); c.fill(); } c.fillStyle = q[1]; c.beginPath(); c.arc(x, y, s * .36, 0, 7); c.fill(); }
  },
  lupin(c, r) { // tarwi raceme: whorls of blue-violet pea flowers, white-yellow eyes
    c.fillStyle = '#6fa23d'; c.fillRect(60, 60, 8, 452); for (let w = 0; w < 21; w++) { const t = w / 20, y = 428 - t * 405, R = (47 * Math.pow(1 - t, .6) + 6) * (w < 2 ? .6 + w * .2 : 1); for (let k = 0; k < 7; k++) { const u = (k / 6 - .5) * 2 + (r() - .5) * .16, x = 64 + u * R, yy = y + Math.abs(u) * 9 + (r() - .5) * 7, s = (11 - 6 * t) * (.85 + .3 * r()); c.fillStyle = t > .88 ? ['#c8d69a', '#aebf7a'][k & 1] : ['#5a4be6', '#8069ff', '#4a63f0', '#a98bff'][(r() * 4) | 0]; c.beginPath(); c.ellipse(x, yy, s * 1.1, s * .72, u * .8, 0, 7); c.fill(); if (t < .8) { c.fillStyle = '#3a2bb0'; c.beginPath(); c.ellipse(x, yy + s * .5, s * .7, s * .26, u * .8, 0, 7); c.fill(); if (r() < .6) { c.fillStyle = '#fff3bf'; c.beginPath(); c.arc(x, yy - s * .2, s * .34, 0, 7); c.fill(); } } } }
  },
  quinoa(c, r) { c.fillStyle = g255(.7); c.fillRect(59, 20, 10, 492); for (let i = 0; i < 760; i++) { const t = r(), y = 490 - t * 470, R = 54 * Math.pow(Math.sin(Math.PI * (.1 + .84 * t)), .8), x = 64 + (r() + r() - 1) * R; c.fillStyle = g255(.58 + .42 * r()); c.beginPath(); c.arc(x, y, 4 + r() * 4.5, 0, 7); c.fill(); } },
  plume(c, r) { c.strokeStyle = g255(.8); c.lineWidth = 3; c.beginPath(); c.moveTo(64, 512); c.lineTo(64, 40); c.stroke(); for (let i = 0; i < 260; i++) { const t = r(), y = 480 - t * 450, L = (20 + 44 * Math.sin(Math.PI * (.12 + .8 * t))) * (.5 + .5 * r()), s = r() < .5 ? -1 : 1; c.strokeStyle = g255(.68 + .32 * r(), .95); c.lineWidth = 2.6; c.beginPath(); c.moveTo(64, y); c.quadraticCurveTo(64 + s * L * .5, y - 22, 64 + s * L, y - 10 + r() * 24); c.stroke(); } },
  vine(c, r) { for (let k = 0; k < 3; k++) { const x0 = 40 + k * 24, ph = r() * 6; c.strokeStyle = g255(.5, 1, .4); c.lineWidth = 4; c.beginPath(); for (let y = 0; y < 440 + k * 30; y += 8) c.lineTo(x0 + Math.sin(y * .02 + ph) * 9, y); c.stroke(); for (let y = 6; y < 430 + k * 30; y += 13) for (const s of [-1, 1]) if (r() < .8) leaf(c, x0 + Math.sin(y * .02 + ph) * 9, y, Math.PI / 2 - s * (.5 + r() * .6), 25, 8.5, .6 + .4 * r()); } },
  bark(c, r) { c.fillStyle = g255(.72); c.fillRect(0, 0, 256, 256); streaks(c, r, 150, .42, 1, 3, 12, 30, 110); streaks(c, r, 46, .26, .4, 1.5, 5, 50, 150); },
  paper(c, r) { // polylepis: sheets of cinnamon-red paper curling off in horizontal-torn flakes
    c.fillStyle = '#a8401f'; c.fillRect(0, 0, 256, 256); const col = ['#c9552b', '#de7440', '#8c2c17', '#f0995f', '#b8472a', '#731f12', '#e58a55'];
    for (let i = 0; i < 190; i++) { const x = r() * 256, y = r() * 256, w = 9 + r() * 26, h = 40 + r() * 95, q = col[(r() * 7) | 0]; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { c.save(); c.translate(x + dx, y + dy); c.fillStyle = 'rgba(70,14,8,.5)'; flake(c, w, h, 3); c.fillStyle = q; flake(c, w, h, 0); c.strokeStyle = 'rgba(255,205,160,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w * .5, -h * .42); c.quadraticCurveTo(w * .7, 0, w * .46, h * .42); c.stroke(); c.restore(); } }
  },
  rings(c, r) { c.fillStyle = g255(.8); c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { c.fillStyle = g255(.5); c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 256; x += 16) c.lineTo(x, y + 2 + Math.sin(x * .0491) * 4); for (let x = 256; x >= 0; x -= 16) c.lineTo(x, y + 9 + Math.sin(x * .0491) * 4); c.fill(); c.fillStyle = g255(.98); c.fillRect(0, y + 13, 256, 4); } streaks(c, r, 60, .6, .95, 1.5, 4, 8, 26); },
  cactus(c, r) { // one rib per tile half; pale woolly areoles with spines on the crests
    const gr = c.createLinearGradient(0, 0, 256, 0); for (let i = 0; i <= 4; i++) { gr.addColorStop(i / 4, g255(i % 2 ? .58 : 1)); } c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    for (let y = 21; y < 256; y += 42.6) for (const x of [0, 128, 256]) { c.strokeStyle = '#fff3d4'; c.lineWidth = 2.6; for (let k = 0; k < 9; k++) { const a = k * .7 + .2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 19); c.stroke(); } c.fillStyle = '#8a5a3a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(x, y - 1, 4, 0, 7); c.fill(); }
  },
  grain(c, r) { c.fillStyle = g255(.86); c.fillRect(0, 0, 256, 256); streaks(c, r, 120, .6, 1, 1.5, 6, 70, 200); streaks(c, r, 26, .38, .5, 1, 3, 40, 140); },
  smooth(c, r) { c.fillStyle = g255(.9); c.fillRect(0, 0, 256, 256); for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, w = 14 + r() * 40, h = 5 + r() * 12; c.fillStyle = g255(.72 + .28 * r(), .55); for (const dx of [-256, 0, 256]) { c.beginPath(); c.ellipse(x + dx, y, w, h, 0, 0, 7); c.fill(); } } streaks(c, r, 30, .7, .8, 1, 3, 20, 70); },
  endgrain(c) { c.fillStyle = '#f2cf92'; c.fillRect(0, 0, 256, 256); for (let R = 120; R > 4; R -= 11) { c.strokeStyle = R % 2 ? '#c98d4b' : '#dca763'; c.lineWidth = 4; c.beginPath(); for (let a = 0; a < 6.4; a += .2) c.lineTo(128 + Math.cos(a) * (R + Math.sin(a * 3) * 2), 128 + Math.sin(a) * (R + Math.cos(a * 2) * 2)); c.stroke(); } c.strokeStyle = '#7a4a24'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.stroke(); },
};
function flake(c, w, h, o) { c.beginPath(); c.moveTo(-w / 2 + o, -h / 2 + o); c.quadraticCurveTo(0, -h * .6 + o, w / 2 + o, -h / 2 + o); c.quadraticCurveTo(w * .72 + o, 0, w * .46 + o, h / 2 + o); c.quadraticCurveTo(w * .1, h * .36 + o, -w / 2 + o, h / 2 + o); c.fill(); }
function streaks(c, r, n, lo, hi, w0, w1, h0, h1) { for (let i = 0; i < n; i++) { const x = r() * 256, y = r() * 256, w = w0 + r() * (w1 - w0), h = h0 + r() * (h1 - h0); c.fillStyle = g255(lo + (hi - lo) * r()); for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { c.beginPath(); c.ellipse(x + dx, y + dy, w / 2, h / 2, 0, 0, 7); c.fill(); } } }

let cached = null;
export function floraAtlas() {
  if (cached) return cached;
  const data = new Uint8Array(W * H * 4); let seed = 11;
  for (const [name, [x0, y0, w, h]] of Object.entries(TILES)) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true }); P[name](c, rng(seed += 101));
    const d = c.getImageData(0, 0, w, h).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } r /= n || 1; g /= n || 1; b /= n || 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((y + y0) * W + x + x0) * 4, k = d[i + 3] / 255, e = k > .35 ? 1 : k / .35; data[o] = r + (d[i] - r) * e; data[o + 1] = g + (d[i + 1] - g) * e; data[o + 2] = b + (d[i + 2] - b) * e; data[o + 3] = d[i + 3]; }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; t.userData.shared = true;
  return cached = t;
}
/** tileable tone noise for rock strata and lichen: R broad patches, G fine grain, B cracks */
let rockT = null;
export function rockNoise() {
  if (rockT) return rockT; const N = 256, d = new Uint8Array(N * N * 4), r = rng(77);
  const lat = (n) => { const a = new Float32Array(n * n).map(() => r()); return (x, y) => { const fx = x / N * n, fy = y / N * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a_, b_) => a[((b_ + n) % n) * n + (a_ + n) % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = lat(5), b = lat(11), c = lat(26), e = lat(64), pts = Array.from({ length: 22 }, () => [r() * N, r() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, br = a(x, y) * .55 + b(x, y) * .3 + c(x, y) * .15, wx = x + (b(x, y) - .5) * 34, wy = y + (b(y, x) - .5) * 34; let f1 = 1e9, f2 = 1e9; for (const p of pts) { let dx = Math.abs(wx - p[0]), dy = Math.abs(wy - p[1]); dx = Math.min(dx, Math.abs(N - dx)); dy = Math.min(dy, Math.abs(N - dy)); const q = Math.hypot(dx, dy); if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
    d[i] = br * 255; d[i + 1] = (c(x, y) * .5 + e(x, y) * .5) * 255; d[i + 2] = Math.min(1, (f2 - f1) / 7) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return rockT = t;
}
