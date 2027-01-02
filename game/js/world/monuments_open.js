// Open-air monuments: gates, walls, pyramid, gnomon, circles, outcrop, ramparts, cliff fort, cloth, bridge towers.
import * as THREE from 'three';
import { K, C, ST, mul, mix, TILE, clamp, lerp, smooth, hash, attach, GLYPHS, P2 } from './monuments_kit.js';
import { mat, tex, U } from '../render/materials.js';
import { noise2, fbm, ridged } from '../core/noise.js';

const col = c => Array.isArray(c) ? c : C(c);
/** protruding stepped trapezoid frame with a dark blind panel: reads as a deep multi-jamb recess. local z=0 plane */
export function blindDoor(k, key, x, y, w, h, c, { n = 3, d = .5, g = .5, t = .76, dark = .16, panel } = {}) {
  const o = e => [[x - w / 2 - e, y], [x + w / 2 + e, y], [x + w / 2 * t + e, y + h + e * 1.1], [x - w / 2 * t - e, y + h + e * 1.1]];
  for (let i = 0; i < n; i++) { const e0 = (i + 1) * g, e1 = i * g, z1 = d * (n - i) / n, A = o(e0), B = o(e1); k.extr(key, [A[0], B[0], B[3], B[2], B[1], A[1], A[2], A[3]], [], (X, Y, q) => [X, Y, z1 * (1 - q)], mul(c, 1.03 - i * .07), { back: false, skip: (a, b) => a.y === y && b.y === y }); }
  const P = o(0); k.face(key, P.map(p => [p[0], p[1], .03]), panel || (p => mul(c, lerp(dark * 1.6, dark * .5, (p[1] - y) / h))));
}
/** Colossal trapezoid portal. h total height. Default: a low sill wall with a man-sized door closes the foot; open:true clears it for processions. */
export function sunGate({ h = 30, open = false, stone = 'gold', disc = true, seed = 1, sill = .2, steps = true, relief = true } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), W = h * .6, T = W * .74, th = h * .24, ow = h * .2, oh = h * .76, ot = .68, n = 4, jd = th * .07, jg = h * .022, hx = y => lerp(W, T, y / h);
  const out = g => [[-W, 0], [-(ow + g), 0], [-(ow * ot + g), oh + g * 1.2], [ow * ot + g, oh + g * 1.2], [ow + g, 0], [W, 0], [T, h], [-T, h]], bz = .05, cf = p => mul(c, lerp(.68, 1.08, p[1] / h)), skip = (a, b) => a.y === b.y && (a.y === 0);
  for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => { for (let j = 0; j < n; j++) k.extr('mega', out((n - j) * jg), [], (x, y, t) => [x, y, th / 2 - bz * y - (j + t) * jd], cf, { back: false, sideC: p => mul(cf(p), .86 - j * .03), skip }); k.extr('mega', out(0), [], (x, y, t) => [x, y, t ? 0 : th / 2 - bz * y - n * jd], cf, { back: false, sideC: p => mul(cf(p), .74), skip }); });
  for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => { const g = n * jg, yo = oh + g * 1.2, P = (x, y) => [x, y, th / 2 - bz * y], E = (x0, x1, f0, f1) => [P(x0, 0), P(x1, 0), P(f1, yo), P(f0, yo)], ow1 = ow + g, otw = ow * ot + g; k.masonry('mega', ...E(-W, -ow1, -hx(yo), -otw), cf, { ch: h * .062 }); k.masonry('mega', ...E(ow1, W, otw, hx(yo)), cf, { ch: h * .062 }); k.masonry('mega', P(-hx(yo), yo), P(hx(yo), yo), P(T, h), P(-T, h), cf, { ch: h * .062 }); });
  for (const s of [1, -1]) { const A = s > 0 ? [[W, 0, th / 2], [W, 0, -th / 2], [T, h, -th / 2 + bz * h], [T, h, th / 2 - bz * h]] : [[-W, 0, -th / 2], [-W, 0, th / 2], [-T, h, th / 2 - bz * h], [-T, h, -th / 2 + bz * h]]; k.masonry('mega', ...A, cf, { ch: h * .062 }); }
  // stepped crest
  for (const [f, y, e] of [[.96, 0, .05], [.62, .05, .045], [.3, .095, .05]]) k.slab('mega', 0, h * (1 + y), 0, T * 2 * f, h * e, (th / 2 - bz * h) * 2 * lerp(1.06, .8, y * 10), mul(c, 1.04), { b: .05, bev: .25 });
  if (relief) for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => { const e = h * .105, y = oh + n * jg * 1.2 + h * .03; k.at(0, y, th / 2 - bz * y, [-Math.atan(bz), 0, 0], () => { const N = 7; for (let i = 0; i < N; i++) if (!(disc && i === 3)) k.relief('mega', (i - N / 2) * e * 1.16 + e * .08, 0, e, e * .2, [0, 3, 5, 1, 5, 3, 0][i], mul(c, .98)); if (disc) k.at(0, e / 2, e * .02, [Math.PI / 2, 0, 0], () => k.lathe('gold', [[0, e * .16], [e * .2, e * .15], [e * .3, e * .09], [e * .42, e * .12], [e * .62, e * .06], [e * .64, 0]].map(p => [p[0], p[1]]).reverse(), C('#ffc53a'), { sides: 40 })); }); });
  if (steps) for (let i = 0; i < 3; i++) k.slab('mega', 0, i * .4, 0, W * 2 + h * .2 * (1 - i / 3) , .4, th + h * .2 * (1 - i / 3), mul(c, .9), { bev: .06, col: true });
  const base = steps ? 1.2 : 0; if (!open) { const sh = h * sill + base; k.at(0, 0, 0, 0, () => { k.wall({ x0: -ow * 1.02, x1: ow * 1.02, h: sh, th: th * .36, b: 0, doors: [{ x: 0, w: 1.9, h: 2.9 + base }], jn: 3, jd: .28, jg: .3, c: mul(c, .86), lo: .7, hi: 1, col: false }); }); const sw = ow * .97, zz = -th * .18; for (const s of [-1, 1]) k.col(s * (sw + .9) / 2, 0, zz, sw - .9, sh, th * .36); k.col(0, 2.9 + base, zz, 1.9, sh - 2.9 - base, th * .36); k.mark('door', 0, base, 0, { w: 1.9, h: 2.9, yaw: 0 }); } else k.mark('door', 0, base, 0, { w: ow * 1.9, h: oh, yaw: 0 });
  const px = (W + ow) / 2; for (const s of [-1, 1]) k.col(s * px, 0, 0, W - ow, h, th * .86); k.col(0, oh, 0, ow * 2, h - oh, th * .6, { walk: true }); k.mark('sun', 0, oh * .62, 0);
  return k.build('sunGate', { size: { w: W * 2, h: h * 1.14, d: th, opening: { w: ow * 2, h: oh } } });
}
/** One unbroken fitted plane leaning inward, 10 m tocapu in relief, slots of light. Front +Z. */
export function colossalWall({ len = 120, h = 32, th = 0, slots = 4, doors = 1, stone = 'bone', band = true, batter = .15, beams = false, seed = 2, bench = true, glyph = h * .3, relief = null } = {}) {
  th ||= 5 + batter * h; const k = new K(seed), c = col(ST[stone] || stone), D = Array.from({ length: doors }, (_, i) => ({ x: doors === 1 ? 0 : lerp(-len * .36, len * .36, i / (doors - 1)), w: 2.4, h: 4.2, t: .78 })), pitch = len / (slots || 1), W = Array.from({ length: slots }, (_, i) => ({ x: -len / 2 + pitch * (i + .5) + (doors % 2 && slots % 2 && i === (slots - 1) / 2 ? pitch * .0 : 0), y: h * .3, w: h * .045, h: h * .5, t: .7, jk: 1.2 })).filter(w => !D.some(d => Math.abs(d.x - w.x) < 3 && w.y < d.h + 2));
  k.wall({ x0: -len / 2, x1: len / 2, h, th, b: batter, bb: .02, doors: D, wins: W, jn: 2, jd: .8, jg: .9, c, lo: .66, hi: 1.08 });
  k.slab('mega', 0, h, -(batter * h + th - .02 * h) / 2, len, h * .035, th - batter * h + 1.2, mul(c, 1.05), { bev: .3 });
  if (bench) for (let x = -len / 2, i = 0; i <= D.length; i++) { const e = i < D.length ? D[i].x - 3 : len / 2; if (e - x > 1) k.slab('mega', (x + e) / 2, 0, .7, e - x, 1.1, 2.6, mul(c, .86), { bev: .14, col: true }); x = e + 6; }
  if (band) { const a = Math.atan(batter), N = Math.floor(len / pitch), y = h * .56; k.at(0, y, -batter * y, [-a, 0, 0], () => { const seq = relief || [0, 5, 4, 1, 3, 7]; for (let i = 0; i <= N; i++) { const x = -len / 2 + pitch * i, s = glyph; if (x - s / 2 < -len / 2 + 1 || x + s / 2 > len / 2 - 1) continue; k.relief('mega', x - s / 2, -s / 2, s, s * .13, seq[(i + seq.length) % seq.length], mul(c, .97)); } }); }
  for (const d of D) k.mark('door', d.x, 0, -th / 2, { w: d.w, h: d.h, yaw: 0 }); for (const w of W) k.mark('slot', w.x, w.y + w.h / 2, -th / 2);
  if (beams) for (const w of W) k.beam([w.x - w.w / 2, w.y, 0], [w.w, 0, 0], [0, w.h, 0], [0, -(w.y + w.h * .5), h * 1.1], [1, .86, .6], 1.1, { soft: .3 });
  return k.build('colossalWall', { size: { w: len, h, d: th } });
}
/** Stepped pyramid of the Sun. Stair up the front, sun-slot portal on the summit. */
export function steppedSunPyramid({ tiers = 7, base = 92, h = 44, stone = 'gold', top = .24, gate = true, seed = 3, niches = true } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), th = h / tiers, sw = base * .13, bat = .16, prof = i => lerp(base, base * top, i / (tiers - 1 || 1)); let W;
  for (let i = 0; i < tiers; i++) { W = prof(i); k.slab('mega', 0, i * th, 0, W, th, W, mul(c, 1 - .02 * (i % 2)), { b: bat, bev: .35, lo: .68, hi: 1.02, top: mul(c, 1.1) }); k.col(0, i * th, 0, W - bat * th, th, W - bat * th);
    if (niches) for (let q = 0; q < 4; q++) k.at(0, i * th, 0, q * Math.PI / 2, () => k.at(0, 0, W / 2, [-Math.atan(bat), 0, 0], () => { const nh = th * .56, nw = nh * .5, n = Math.max(1, Math.floor((W - (q ? 4 : sw + 6)) / (nh * 2.1))), m = q ? n : n & ~1; for (let a = 0; a < m; a++) { let x = (a - (m - 1) / 2) * nh * 2.1; if (!q) x += Math.sign(x) * (sw / 2); if (Math.abs(x) < W / 2 - nw) blindDoor(k, 'mega', x, th * .16, nw, nh, c, { n: 2, d: th * .05, g: th * .05 }); } })); }
  // stair, one straight flight with colossal stepped cheeks
  const zt = W / 2 - .5, run = base * .5 + h * .18 - zt; k.stairs('fine', 0, 0, zt + run, sw, h, run, mul(c, 1.02), { step: .42, sides: false });
  for (let i = 0; i < tiers; i++) { const z = zt + run * (1 - i / tiers), dz = run / tiers; for (const s of [-1, 1]) { k.slab('mega', s * (sw / 2 + 1.4), 0, z - dz / 2, 2.8, (i + 1) * th + .5, dz, mul(c, .97), { bev: .2, lo: .74 }); k.col(s * (sw / 2 + 1.4), 0, z - dz / 2, 2.8, (i + 1) * th + .5, dz); } }
  k.mark('foot', 0, 0, zt + run + 2, { yaw: Math.PI }); k.mark('summit', 0, h, W / 2 - 4, { yaw: 0 });
  const g = k.build('steppedSunPyramid', { size: { w: base, h: h + (gate ? 20 : 0), d: base } }); if (gate) attach(g, sunGate({ h: h * .4, open: true, stone, steps: false, seed: 7 }), 0, h, -W * .1); return g;
}
/** Intihuatana: the hitching post of the Sun, cut from one rock. */
export function gnomon({ h = 15, stone = 'silver', seed = 4, gold = true } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), s = h / 15, B = (x, y, z, w, H, d, ry = 0, b = .05) => k.at(x * s, y * s, z * s, ry, () => k.slab('rock', 0, 0, 0, w * s, H * s, d * s, c, { b, bev: .22 * s, lo: .72, hi: 1.08, col: true }));
  // irregular stepped living plinth, each ledge turned a few degrees as if the rock grew that way
  B(0, 0, 0, 19, 1, 15, .03); B(-.6, 1, -.3, 15.6, 1, 11.6, -.03); B(.5, 2, .2, 12, 1.1, 9, .04); B(4.4, 3.1, 1, 3.2, 1.2, 5, .04); B(-3.6, 3.1, -1.2, 3.6, .7, 4.6, .04); B(0, 3.1, .1, 6.4, .9, 5.4, .04); B(0, 4, 0, 5, .7, 4, .04);
  k.stairs('rock', -1 * s, 0, 10.4 * s, 2.6 * s, 3.1 * s, 6 * s, c, { step: .34, sides: true });
  // the shaft: four unequal leaning planes, wedge head
  const y0 = 4.6 * s, y1 = h, b = [[-1.7, 1.25], [1.45, 1.45], [1.75, -1.2], [-1.4, -1.4]], t = [[-.95, .75], [.7, .95], [1.05, -.7], [-.75, -.85]], cf = p => mul(c, lerp(.8, 1.16, p[1] / h)), V = (q, y) => [q[0] * s, y, q[1] * s], dip = [.0, .55, .9, .2]; const m = .1;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, e = (P, a, f) => [lerp(P[a][0], P[f][0], m), lerp(P[a][1], P[f][1], m)]; k.quad('rock', V(e(b, i, j), y0), V(e(b, j, i), y0), V(e(t, j, i), y1 - dip[j] * s), V(e(t, i, j), y1 - dip[i] * s), cf); const o = (i + 3) % 4; k.quad('rock', V(e(b, i, o), y0), V(e(b, i, j), y0), V(e(t, i, j), y1 - dip[i] * s), V(e(t, i, o), y1 - dip[i] * s), p => mul(cf(p), 1.08)); }
  k.face('rock', [0, 1, 2, 3].flatMap(i => { const a = (i + 3) % 4, j = (i + 1) % 4, e = f => [lerp(t[i][0], t[f][0], m), lerp(t[i][1], t[f][1], m)]; return [V(e(a), y1 - dip[i] * s), V(e(j), y1 - dip[i] * s)]; }), mul(c, 1.2), { n: [0, 1, 0] });
  if (gold) { k.at(0, 0, 0, 0, () => { const f = .86, y = lerp(y0, y1, f) ; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, L = (q, g) => [lerp(b[q][0], t[q][0], g) * 1.045 * s, lerp(y0, y1, g), lerp(b[q][1], t[q][1], g) * 1.045 * s]; k.quad('gold', L(i, f - .025), L(j, f - .025), L(j, f + .025), L(i, f + .025), C('#ffc53a')); } }); }
  k.cyl(0, 4.6 * s, 0, 1.55 * s, h - 4.6 * s); k.mark('top', 0, h, 0); k.mark('stand', -1 * s, 3.1 * s, 3.4 * s, { yaw: Math.PI });
  return k.build('gnomon', { size: { w: 19 * s, h, d: 15 * s } });
}
/** Ring geometry of the sunken amphitheatre. Lower your terrain with sunkenHeight() inside it. */
export const sunkenSpec = ({ rings = 9, r0 = 11, tread = 4.6, rise = 2.9 } = {}) => ({ rings, r0, tread, rise, R: r0 + rings * tread, depth: rings * rise });
/** terrain height offset (<=0) to add at distance from the centre: keeps terrain under the masonry */
export const sunkenHeight = (dx, dz, o) => { const s = sunkenSpec(o), r = Math.hypot(dx, dz); return r > s.R + .5 ? 0 : -s.depth - 1; };
/** Moray-like bowl of perfect concentric terraces. Rim at y=0, floor at y=-rings*rise. */
export function sunkenCircles(opt = {}) {
  const { rings, r0, tread, rise, R, depth } = sunkenSpec(opt), { stone = 'rose', green = true, seg = 96, seed = 5, altar = true } = opt, k = new K(seed), c = col(ST[stone] || stone), prof = [];
  for (let i = 0; i < rings; i++) { const y = -depth + i * rise, r = r0 + i * tread, g = [C('#8fd044'), C('#a9d94a'), C('#d9cf55')][i % 3]; k.lathe('fine', [[r + .05, y], [r + .4, y + rise]], p => mul(c, .45), { sides: seg, inside: true, flat: true }); k.ringMasonry('fine', q => r + .03 + (q - y) * .12, y, y + rise, 0, P2, p => mul(c, lerp(.72, 1.06, (p[1] - y) / rise)), { ch: .95, inside: true, ratio: 2.2 }); k.lathe('fine', [[r + 1.0, y + rise], [r + .35, y + rise]], mul(c, 1.12), { sides: seg, flat: true }); if (i < rings - 1) k.lathe(green ? 'grass' : 'earth', [[r + 1, y + rise], [r + tread, y + rise]].reverse(), green ? p => mul(g, .85 + .3 * hash(p[0] * 2 | 0, p[2] * 2 | 0)) : mul(c, 1), { sides: seg, flat: true }); }
  // lathe with flat top: orientation fix handled by inside flag; rim paving
  k.lathe('fine', [[R - tread + 1, 0.02], [R + 5, 0.02]].reverse(), mul(c, 1.05), { sides: seg, flat: true });
  k.lathe('fine', [[r0, -depth + .02], [0, -depth + .02]], mul(c, 1.16), { sides: seg, flat: true });
  // inlaid floor: dark ring and eight rays
  k.lathe('fine', [[r0 * .8, -depth + .05], [r0 * .7, -depth + .05]], mul(C(ST.basalt), 1), { sides: seg, flat: true }); for (let i = 0; i < 8; i++) k.at(0, -depth + .05, 0, i * P2 / 8, () => k.quad('fine', [-.35, 0, r0 * .7], [.35, 0, r0 * .7], [.12, 0, 2.6], [-.12, 0, 2.6], C(ST.basalt)));
  if (altar) { k.at(0, -depth, 0, 0, () => { k.slab('fine', 0, 0, 0, 4.4, .5, 4.4, c, { bev: .1, col: true }); k.slab('fine', 0, .5, 0, 3, .5, 3, mul(c, 1.05), { bev: .1, col: true }); k.lathe('gold', [[1.05, 1], [1.1, 1.2], [.9, 1.28], [0, 1.16]], C('#ffc53a'), { sides: 32 }); }); k.mark('altar', 0, -depth + 1, 0); }
  // four radial stairs (ramps) and floating-stone steps between
  for (let q = 0; q < 4; q++) k.at(0, 0, 0, q * P2 / 4 + P2 / 8, () => { for (let i = 0; i < rings; i++) { const y = -depth + i * rise, r = r0 + i * tread; k.at(0, 0, 0, Math.PI, () => k.stairs('fine', 0, y, -(r - tread * .62) , 3.4, rise, tread * .7, mul(c, 1.1), { step: .29 })); } });
  k.mark('floor', 0, -depth, r0 * .6); k.mark('rim', 0, 0, R + 2, { yaw: Math.PI });
  const N = 28; for (let i = 0; i < rings; i++) { const r = r0 + i * tread + .2, y = -depth + i * rise, last = i === rings - 1, w = last ? 5 : tread, rm = r + w / 2; for (let j = 0; j < N; j++) { const a = (j + .5) / N * P2; if (j % 7 === 3) { /* stair bay: split around 3.4 m ramp */ const half = Math.PI * 2 * rm / N / 2; for (const s of [-1, 1]) k.at(0, 0, 0, a, () => { if (half > 2.3) k.col(s * (1.75 + half) / 2, -depth - 2, rm, half - 1.75, i * rise + rise + 2, w); }); k.at(0, 0, 0, a, () => k.col(0, -depth - 2, r + tread * .1 + (w - tread * .1) / 2, 3.5, i * rise + rise + 2, w - tread * .1, {})); } else k.at(0, 0, 0, a, () => k.col(0, -depth - 2, rm, P2 * (rm + w / 2) / N, i * rise + rise + 2, w)); } }
  k.cyl(0, -depth - 2, 0, r0, 2);
  return k.build('sunkenCircles', { size: { r: R + 5, depth }, height: (dx, dz) => sunkenHeight(dx, dz, opt) });
}
/** lump of living rock: smooth displaced mound */
function rockMass(k, x, y, z, rx, ry, rz, c, seed, o = {}) {
  const nu = o.nu || 44, nv = o.nv || 20, P = (u, v) => { const a = u * P2, e = v * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), q = Math.pow(Math.cos(e), .42), Y = Math.pow(Math.sin(e), .8); const n = fbm(ca * 1.3 + seed, sa * 1.3 + Y * 1.2 + seed, 4), rr = 1 + (n - .5) * .5 + Math.sin(a * 5 + seed + Y * 3) * .05 - .12 * Math.sin(Y * 16 + n * 6) * (1 - Y) * .5; return [x + sa * q * rx * rr, y + Y * ry * (.86 + n * .28) - .5, z + ca * q * rz * rr]; };
  k.grid('rock', nu, nv, P, p => mul(c, .74 + .34 * clamp((p[1] - y) / ry) + .1 * noise2(p[0] * .3, p[2] * .3)), {}); if (o.col !== false) { k.cyl(x, y, z, Math.min(rx, rz) * .86, ry * .84, { climb: true }); }
}
/** Carved huaca: a cut boulder with stepped voids, seats, channels. Front +Z is the great cut plane. */
export function carvedOutcrop({ r = 15, h = 15, stone = 'silver', seed = 6, water = true } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), w = r * 1.5, f = r * .62, bat = .07;
  rockMass(k, 0, 0, -r * .72, r * 1.05, h * 1.12, r * .8, c, seed * 1.7, { col: false }); rockMass(k, -r * .75, 0, r * .1, r * .5, h * .55, r * .5, mul(c, .96), seed + 3, { nu: 30, nv: 12, col: false }); rockMass(k, r * .85, 0, -r * .2, r * .42, h * .42, r * .5, mul(c, .98), seed + 9, { nu: 30, nv: 12, col: false });
  // the cut plane with receding half-chakana voids: negative steps in negative steps
  const H = h * .84, st = (cx, y0, n, sx, sy, g) => { const p = []; for (let i = 0; i < n; i++) { const W = (n - i) * sx + g; p.push([cx - W, y0 + i * sy + (i ? g : 0)], [cx - W, y0 + (i + 1) * sy + g]); } return [...p, ...p.map(q => [2 * cx - q[0], q[1]]).reverse()]; };
  const outl = [[-w / 2, 0], [w / 2, 0], [w / 2 - .6, H * .72], [w * .36, H * .72], [w * .36, H * .9], [w * .2, H * .9], [w * .2, H], [-w * .26, H], [-w * .26, H * .86], [-w * .4, H * .86], [-w * .4, H * .6], [-w / 2 + .4, H * .6]], cf = p => mul(c, lerp(.78, 1.14, p[1] / H));
  const V = [[0, h * .13, 4, r * .088, h * .125]], L = 3; for (let j = 0; j < L; j++) { const g = (L - 1 - j) * .55, hs = V.map(v => st(...v, g)).concat([-1, 1].map(s => [[s * w * .41 - 1 - g * .5, h * .2 - g * .3], [s * w * .41 + 1 + g * .5, h * .2 - g * .3], [s * w * .41 + .74 + g * .5, h * .2 + 3.4 + g * .5], [s * w * .41 - .74 - g * .5, h * .2 + 3.4 + g * .5]])); k.extr('rock', outl, hs, (x, y, t) => [x, y, f - bat * y - (j + t) * 1.15], cf, { back: false, sides: true, sideC: p => mul(cf(p), .72 - j * .1), skip: (a, b) => a.y === 0 && b.y === 0 }); }
  k.face('rock', [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, H * .72, -bat * H], [-w / 2, H * .72, -bat * H]].map(p => [p[0] * .96, p[1], p[2] + f - 3.5]), p => mul(c, .2)); k.extr('rock', outl, [], (x, y, t) => [x, y, f - bat * y - 3.4 - t * r], cf, { back: false, front: false, skip: (a, b) => a.y === 0 && b.y === 0 });
  // positive seats & steps spilling forward (walkable)
  for (let i = 0; i < 4; i++) { const W = w * (1 - i * .2); k.slab('rock', 0, 0, f + 3.6 - i * 1.0, W, .4 * (i + 1), 1.6, mul(c, 1 + i * .03), { bev: .06, col: true }); } k.slab('rock', -w * .3, 0, f + 2.4, 3, 2.3, 3, mul(c, 1.02), { bev: .1, col: true }); k.slab('rock', -w * .3 - 1.6, 0, f + 2.2, 2, 3.5, 2.4, mul(c, 1.02), { bev: .1, col: true }); k.slab('rock', w * .33, 0, f + 2.2, 2.6, 1.5, 3.4, mul(c, 1.02), { bev: .1, col: true });
  if (water) { let y = h * .13, z = f; k.slab('rock', 0, 1.6, f - .4, 1.6, .5, 2.4, mul(c, 1.05), { bev: .08 }); k.quad('water', [-.45, 2.12, f - 1], [-.45, 2.12, f + .82], [.45, 2.12, f + .82], [.45, 2.12, f - 1], C('#3fd6c8')); k.grid('water', 2, 6, (u, v) => [(u - .5) * .9, 2.12 - v * v * 2.0, f + .8 + v * 3.9], C('#8ff0e6'), {}); k.slab('rock', 0, 0, f + 6, 4.4, .34, 3.4, mul(c, .95), { bev: .08, col: true }); k.quad('water', [-1.8, .37, f + 7.3], [1.8, .37, f + 7.3], [1.8, .37, f + 4.7], [-1.8, .37, f + 4.7], C('#2fc4bd')); k.mark('spring', 0, .4, f + 8.5, { yaw: Math.PI }); }
  k.slab('rock', 0, 0, f - 1.3, w * .55, h * .13, 2.6, mul(c, .8), { bev: .05, col: true }); k.mark('chamber', 0, h * .13, f - 1.4, { yaw: 0 }); k.col(0, 0, f - 2.6 - r * .5, w, H * .84, r, { climb: true }); for (const s of [-1, 1]) k.cyl(s * r * .8, 0, -r * .05, r * .42, h * .45, { climb: true }); k.mark('seat', -w * .3, 2.3, f + 2.4, { yaw: 0 }); k.mark('top', 0, H * .84, 0);
  return k.build('carvedOutcrop', { size: { w: r * 2.6, h, d: r * 2.2 } });
}
/** Sawtooth cyclopean ramparts stepping up to the horizon. Front +Z. Terrain behind may rise to userData.size.h. */
export function zigzagRampart({ len = 220, tiers = 3, tooth = 20, depth = 9, h = [10, 8.5, 7], setback = 11, stone = 'silver', seed = 8, gate = true, backfill = 22 } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), N = Math.max(2, Math.round(len / tooth)), e = len / N, H = i => Array.isArray(h) ? h[i % h.length] : h, bat = .13, zAt = i => -i * (setback + 1.5); let Y = 0; const mid = N >> 1; const ys = [];
  const plan = (i, off) => { const P = []; for (let j = 0; j <= N; j++) { const x = -len / 2 + j * e, z = zAt(i) - off; P.push([x, z]); if (j < N) P.push([x + e * .36, z + depth - off * .0]); } return P; };
  for (let i = 0; i < tiers; i++) {
    const hh = H(i), A = plan(i, 0), T = plan(i, bat * hh), cf = p => mul(c, lerp(.64, 1.1, (p[1] - Y) / hh) * (1 - i * .01)); ys.push(Y + hh);
    for (let j = 0; j < A.length - 1; j++) { const a = A[j], b = A[j + 1], ta = T[j], tb = T[j + 1]; const Qd = [[a[0], Y, a[1]], [b[0], Y, b[1]], [tb[0], Y + hh, tb[1]], [ta[0], Y + hh, ta[1]]]; k.quad('poly', ...Qd, p => mul(cf(p), .42)); k.cyclopean('poly', ...Qd, cf, { size: 3.3 - i * .35, dep: .42 }); const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx); k.at(a[0], Y, a[1], ry, () => { k.slab('fine', L / 2, hh - .1, -bat * hh * .6 - .5, L + .3, 1.1, 2, mul(c, 1.08), { bev: .22 }); k.col(L / 2, 0, -2.2, L, hh + 1, 4.2, { climb: true }); }); }
    // salient corner megaliths: single stones taller than three men
    for (let j = 0; j < N; j++) { const x = -len / 2 + (j + .36) * e, z = zAt(i) + depth; let y = Y; for (const [s, q] of [[1, .42], [.8, .3], [.62, .22]]) { const sh = hh * q, in_ = bat * (y - Y); k.at(x, y, z - 1.5 - in_, Math.atan2(depth, e * .36) * -0 + .14, () => k.slab('rock', 0, 0, 0, 3.6 * s + 1.2, sh, 3.6 * s + .6, mul(c, .96 + hash(j, i) * .1), { b: .1, bev: .4 })); y += sh; } }
    const nz = i < tiers - 1 ? plan(i + 1, 0) : plan(i, backfill), ty = Y + hh; for (let j = 0; j < T.length - 1; j++) k.quad('grass', [T[j][0], ty, T[j][1] - 1], [T[j + 1][0], ty, T[j + 1][1] - 1], [nz[j + 1][0], ty, nz[j + 1][1]], [nz[j][0], ty, nz[j][1]], mul(C('#b9c95a'), .9));
    const zb = i < tiers - 1 ? -(setback + 20) : -backfill; k.col(0, Y, zAt(i) - 2 + zb / 2, len, hh, -zb);
    if (gate) { const gx = -len / 2 + (mid + .36 + (i - 1) * 2) * e + e * .5, z = zAt(i) + 1.5, run = hh * 1.15; k.at(gx, Y, z, 0, () => { k.stairs('fine', 0, 0, run + depth * .5, 4, hh, run, mul(c, 1.05), { step: .36 }); k.slab('mega', 0, 0, depth * .25 - .5, 4, hh, depth * .5 + 1, mul(c, .9), { bev: .05 }); k.col(0, 0, depth * .25 - .5, 4, hh, depth * .5 + 1); for (const s of [-1, 1]) { k.slab('mega', s * 3.1, 0, depth * .5 + 1, 2.2, hh + 5.4, 3, c, { b: .035, bev: .25, col: true }); } k.slab('mega', 0, hh + 5.4, depth * .5 + 1, 8.6, 1.9, 3.4, mul(c, 1.08), { bev: .3 }); k.col(0, hh + 5.4, depth * .5 + 1, 8.6, 1.9, 3.4); k.mark('gate', 0, 0, run + depth * .5 + 1, { yaw: Math.PI }); k.mark('gateTop', 0, hh, 0); }); }
    Y += hh;
  }
  k.mark('crown', 0, Y, zAt(tiers - 1) - 8); return k.build('zigzagRampart', { size: { w: len, h: Y, d: tiers * (setback + 1.5) + depth + backfill, tiers: ys } });
}
/** Cathedral-scale fort growing out of a cliff, switchback stair climbing its face. Front +Z; foot of cliff at y=0. */
export function cliffFortress({ w = 200, cliff = 52, fort = 46, stone = 'rose', rock = 'rock', seed = 9, legs = 6 } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), rc = mix(col(ST[rock] || rock), c, .5), back = -84, sw = 46, lh = cliff / legs, rec = 3.9, zs = i => i % 2 ? -3.2 : .6, zT = -6, in_ = x => smooth(36, 24, Math.abs(x));
  const top = x => cliff * (1 - Math.pow(clamp((Math.abs(x) - 62) / (w / 2 - 62)), 1.5) * .96) * (1 + (fbm(x * .05, 2, 3) - .5) * .3 * smooth(40, 75, Math.abs(x)));
  const front = (x, v) => { const y = v * cliff, but = Math.pow(Math.abs(Math.sin(x * .13 + Math.sin(x * .05) * 2)), .6), str = Math.round(v * 7 + noise2(x * .05, 1) * 1.5) / 7; return lerp(14 - str * 22 + but * 7 + (fbm(x * .08 + 9, y * .06, 4) - .5) * 9 - Math.pow(Math.abs(x) / (w / 2), 4) * 34, zT - 3 + (1 - v) * 3, in_(x)); };
  k.grid('rock', 150, 40, (u, v) => { const x = (u - .5) * w; return [x, v * top(x), front(x, v)]; }, p => mul(rc, .6 + .46 * clamp(p[1] / cliff) + .2 * (noise2(p[0] * .12, p[1] * .5) - .5)), {});
  k.grid('rock', 70, 12, (u, v) => { const x = (u - .5) * w, e = 1 - Math.pow(clamp((Math.abs(x) - 62) / (w / 2 - 62)), 2) * .4; return [x, top(x) + Math.sin(v * Math.PI) * 1.2 * (1 - in_(x)), lerp(front(x, 1), back * e, v)]; }, mul(rc, 1.05), {});
  // switchback stair: pale ribbons of stone cantilevered off the dark carved face, two lanes so each leg clears the one above
  for (let i = 0; i < legs; i++) { const g = i % 2 ? -1 : 1, y = i * lh, zc = zs(i), z = zc + 1.9, L = sw - 6, x0 = -g * L / 2, sc = mul(c, 1.22); k.at(x0, 0, zc, -g * Math.PI / 2, () => k.stairs('fine', 0, y, 0, 3.4, lh, L, sc, { step: .34, sides: false }));
    const qa = i ? 0 : .084, P = (q, dy, zz) => [x0 + g * q * L, Math.max(.01, y + q * lh + dy), zz], F = (a0, b0, c0, d0, cc) => g > 0 ? k.quad('mega', a0, b0, c0, d0, cc) : k.quad('mega', b0, a0, d0, c0, cc); F(P(qa, -2.4, z), P(1, -2.4, z), P(1, 1, z), P(qa, 1, z), sc); F(P(qa, 1, z), P(1, 1, z), P(1, 1, z - .55), P(qa, 1, z - .55), mul(sc, 1.1)); F(P(1, -.2, z - .55), P(qa, -.2, z - .55), P(qa, 1, z - .55), P(1, 1, z - .55), mul(sc, .8)); F(P(1, -2.4, z), P(qa, -2.4, z), P(qa, -2.4, -7), P(1, -2.4, -7), mul(c, .5));
    for (let q = 1; q < 6; q++) { const X = x0 + g * q / 6 * L, yy = y + q / 6 * lh; k.slab('mega', X, Math.max(0, yy - 6.4), -5.2, 1.5, 5, z + 4.4 , mul(c, .84), { bev: .12 }); }
    const ex = g * (L / 2 + 2.9), py = i < 2 ? 0 : (i - 1) * lh + 3.5; if (i > 1) { k.slab('mega', ex + g * 2.5, (i - 1) * lh, -2, 1, 3.6, 8.6, mul(c, .95), { bev: .1, col: true }); k.slab('mega', ex, (i - 1) * lh, -6.1, 6, 3.6, .6, mul(c, .7), { bev: .05, col: true }); } k.slab('mega', ex, py, -2, 6, (i + 1) * lh - py, 8.6, mul(c, 1.02), { b: 0, bev: .22, lo: .66, hi: 1.1, col: true }); if (i > 3) k.slab('mega', ex + g * 2.7, (i + 1) * lh, -2, .6, 1.1, 8.6, sc, { bev: .12, col: true }); k.slab('mega', ex, (i + 1) * lh, 2, 6, 1.1, .6, sc, { bev: .12, col: true });
    const cw = L / 12; for (let q = i ? 0 : 1; q < 12; q++) k.col(x0 + g * (q + .5) * cw, y + Math.max(0, q / 12 * lh - 2), z - .27, cw, (q + 1) / 12 * lh + 1 - Math.max(0, q / 12 * lh - 2), .55); k.mark('landing', ex, (i + 1) * lh, -2); }
  k.mark('stairFoot', -19.2, 0, 4.6, { yaw: Math.PI }); k.slab('mega', 0, cliff - 5, zT - 6, sw + 18, 5, 15, mul(c, .98), { b: .04, bev: .3, col: true }); k.mark('terrace', 0, cliff, zT - 4, { yaw: 0 });
  // the fort: battered monoliths rising like organ pipes round one immense portal
  const Z = zT - 25, T = [[0, 0, 36, 1, 26], [-23, 2, 15, .8, 22], [23, 2, 15, .88, 22], [-38, 1, 16, .52, 22], [38, 1, 16, .64, 22], [-53, -2, 16, .3, 22], [54, -2, 17, .4, 22], [-11, -14, 19, 1.2, 22], [13, -16, 17, 1.06, 22]];
  for (const [x, dz, W, f, d] of T) { const H = fort * f + 7, y = cliff - 7, z = Z + dz; k.slab('mega', x, y, z, W, H, d, mul(c, .97 + hash(x, dz) * .07), { b: [W * .0022, .06], bev: .7, lo: .62, hi: 1.08, top: mul(c, 1.1) }); k.col(x, y, z, W, H, d); k.slab('mega', x, y + H, z, W * .84, 1.6, d * .78, mul(c, 1.02), { bev: .3 });
    if (x && dz > -10) for (const q of [-1, 1]) k.at(x + q * W * .2, y, z + d / 2, [-Math.atan(.06), 0, 0], () => blindDoor(k, 'mega', 0, 7 + (H - 7) * .36, 1.5, (H - 7) * .36, c, { n: 2, d: .8, g: .5, dark: .1 })); }
  k.at(0, cliff - 7, Z + 13, [-Math.atan(.06), 0, 0], () => { blindDoor(k, 'mega', 0, 7, 8.4, 21, c, { n: 5, d: 2.6, g: .85, dark: .1 }); for (let i = 0; i < 3; i++) k.relief('mega', (i - 1.5) * 8.4 + .9, 37, 6.6, .9, [3, 0, 3][i], mul(c, .98)); }); k.mark('gate', 0, cliff, Z + 14, { w: 8.4, h: 21, yaw: 0 });
  const y2 = cliff + fort * 1.2 + 1.2; k.at(-11, 0, Z - 14, 0, () => { k.lathe('mega', [[8.4, y2], [7.9, y2 + 7], [7.2, y2 + 7.2], [6, y2 + 7.2], [5.6, y2 + 13], [5, y2 + 13.2], [3.8, y2 + 13.2], [3.5, y2 + 18], [0, y2 + 18.4]], p => mul(c, .8 + .3 * (p[1] - y2) / 18), { sides: 40, flat: true }); k.mark('top', 0, y2 + 18, 0); });
  k.col(0, 0, zT - 3 - 30, 56, cliff, 60); for (const s of [-1, 1]) { k.col(s * 46, 0, -40, 36, cliff * .96, 84, { climb: true }); k.col(s * 74, 0, -34, 22, cliff * .6, 60, { climb: true }); }
  return k.build('cliffFortress', { size: { w, h: y2 + 18, d: 100 } });
}
// ------------------------------------------------------------------ cloth
const WAVE = `{ float a_=uv.y, t_=uTime*.55+uPh; float w1=sin(position.y*.16*uK+t_+position.x*.12)*1.0, w2=sin(position.y*.37*uK-t_*1.7+position.x*.31)*.35; float k_=smoothstep(0.,1.,a_)*uAmp; transformed.z += (w1+w2)*k_; transformed.x += sin(position.y*.1*uK+t_*.7)*.35*k_; float dy=(cos(position.y*.16*uK+t_+position.x*.12)*.16*uK+cos(position.y*.37*uK-t_*1.7+position.x*.31)*.13*uK)*k_, dx=(cos(position.y*.16*uK+t_+position.x*.12)*.12+cos(position.y*.37*uK-t_*1.7+position.x*.31)*.11)*k_; vNormal=normalize(normalMatrix*vec3(-dx,-dy,1.)); }`;
/** huge weighted cloth. w x len, hangs from y=0 down. tex optional */
export function clothSheet({ w = 5, len = 30, map, color = '#fff', amp = 1, phase = 0, fringe = true } = {}) {
  const g = new THREE.PlaneGeometry(w, len, Math.max(4, Math.round(w * 1.2)), Math.round(len * 1.6)).translate(0, -len / 2, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); // uv.y: 0 at the top
  const m = mat({ unique: true, map, color, double: true, translucent: true, rim: .15, key: 'sheet', uniforms: { uAmp: { value: amp }, uPh: { value: phase }, uK: { value: 30 / Math.max(12, len) } }, vertexPars: 'uniform float uAmp,uPh,uK;', vertex: WAVE }); m.side = THREE.DoubleSide;
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.name = 'cloth'; o.frustumCulled = true; return o;
}
const bc = new Map();
/** woven banner art: one enormous emblem, flat fields, tocapu hem */
export function bannerTex(kind = 'sun', f = '#c8102e', a = '#ffc53a', k = '#17131c') {
  const id = kind + f + a + k; if (bc.has(id)) return bc.get(id); const t = tex.canvas(256, 1536, (x, W, H) => {
    x.fillStyle = f; x.fillRect(0, 0, W, H); x.fillStyle = k; x.fillRect(0, 0, 14, H); x.fillRect(W - 14, 0, 14, H); x.fillStyle = a; x.fillRect(20, 0, 7, H); x.fillRect(W - 27, 0, 7, H);
    const G8 = (gi, X, Y, s, c1, c2) => { const e = s / 12; for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const v = GLYPHS[gi](i, 11 - j); if (v) { x.fillStyle = v === 2 ? c1 : c2; x.fillRect(X + i * e, Y + j * e, e + .7, e + .7); } } };
    if (kind === 'sun') { const Y = 330; x.fillStyle = a; for (let i = 0; i < 24; i++) { x.save(); x.translate(W / 2, Y); x.rotate(i * P2 / 24); x.beginPath(); x.moveTo(-7, 62); x.lineTo(7, 62); x.lineTo(0, i % 2 ? 84 : 98); x.fill(); x.restore(); } x.beginPath(); x.arc(W / 2, Y, 60, 0, P2); x.fill(); x.fillStyle = k; x.beginPath(); x.arc(W / 2, Y, 40, 0, P2); x.fill(); x.fillStyle = f; x.beginPath(); x.arc(W / 2, Y, 24, 0, P2); x.fill(); }
    if (kind === 'step') for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? a : k; const s = (9 - i) * 12; for (let q = 0; q < 5; q++) x.fillRect(W / 2 - s + q * s / 5, 330 - s + (4 - q) * s / 5 * 0 + q * 0, (s - q * s / 5) * 2, 2 * s * (q + 1) / 5); }
    if (kind === 'chakana') G8(0, 40, 230, W - 80, a, k); if (kind === 'eye') G8(5, 40, 230, W - 80, a, k);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) G8([2, 1, 5, 3, 6, 4, 7, 0, 1][r * 3 + i], 34 + i * 64, H - 330 + r * 64, 58, r % 2 ? '#fff4dc' : a, k); x.fillStyle = k; x.fillRect(0, H - 352, W, 12); x.fillRect(0, H - 130, W, 10); x.fillStyle = a; for (let i = 0; i < 26; i++) x.fillRect(i * 10 + 2, H - 112, 5, 112);
    x.globalAlpha = .1; x.fillStyle = '#000'; for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2);
  }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false; t.needsUpdate = true; t.anisotropy = 8; bc.set(id, t); return t;
}
/** 30 m banner. pole:true stands on its own mast, otherwise hangs from origin top (set y yourself). */
export function bannerColossal({ len = 30, w = len * .17, kind = 'sun', field = '#c8102e', accent = '#ffc53a', dark = '#17131c', pole = true, amp = .9, phase = 0 } = {}) {
  const k = new K(3), H = len + 4; if (pole) { k.slab('mega', 0, 0, 0, 3, 1.2, 3, C(ST.bone), { bev: .2, b: .1, col: true }); k.tube('wood', [[0, 0, 0], [0, H * .5, 0], [0, H, 0]], t => .34 - t * .16, C('#8a4a2a')); k.tube('wood', [[-w * .56, H - 2.2, .35], [w * .56, H - 2.2, .35]], .16, C('#8a4a2a')); k.ball('gold', 0, H + .5, 0, .6, .6, .6, C('#ffc53a')); for (const s of [-1, 1]) k.ball('gold', s * w * .58, H - 2.2, .35, .28, .28, .28, C('#ffc53a')); k.cyl(0, 0, 0, .4, H); }
  const g = k.build('bannerColossal', { size: { w, h: H, d: 2 } }), c = clothSheet({ w, len, map: bannerTex(kind, field, accent, dark), amp: amp * clamp(len / 30, .3, 1.2), phase }); c.position.set(0, pole ? H - 2.3 : 0, pole ? .5 : 0); g.add(c); return g;
}
/** Layered macaw-feather parasol, r metres. Poles optional. Origin at ground under the centre. */
export function featherCanopy({ r = 4, h = 5.2, poles = 4, colors = ['#ffb81c', '#e0122c', '#12a5b8', '#ffb81c', '#d4102a'], seed = 4, drop = .32 } = {}) {
  const k = new K(seed), rows = colors.length + 1, F = (r0, y0, a, L, sl, W, c) => { const dir = [Math.sin(a), Math.cos(a)], sx = Math.cos(a), sz = -Math.sin(a), P = (q, t) => { const R = r0 + L * t * Math.cos(sl), y = y0 - L * t * Math.sin(sl) - t * t * L * .12; return [dir[0] * R + sx * q, y + .05 * (1 - Math.abs(q) / W), dir[1] * R + sz * q]; }, c0 = mul(c, .7), c1 = mul(c, 1.15); k.quad('flat', P(-W * .5, 0), P(-W * .9, .62), P(W * .9, .62), P(W * .5, 0), p => c0); k.face('flat', [P(-W * .9, .62), P(-W * .45, .93), P(0, 1), P(W * .45, .93), P(W * .9, .62)], c1); };
  for (let i = rows - 1; i >= 0; i--) { const t = i / rows, r0 = r * (t * .92 + .03), y0 = h + r * drop * (1 - t * t) + (rows - i) * .03, L = r / rows * 1.75, n = Math.max(10, Math.round(P2 * (r0 + L) / (r * .11))), c = C(colors[Math.min(i, colors.length - 1)]); for (let j = 0; j < n; j++) F(r0, y0, (j + (i % 2) / 2) / n * P2, L * (.92 + k.r() * .16), .16 + t * .62, P2 * (r0 + L) / n * .5, mul(c, .88 + k.r() * .24)); }
  k.lathe('cloth', [[0, h + r * drop - .12], [r * .5, h + r * drop * .72 - .12], [r * 1.02, h - .2]], C('#7a0f1c'), { sides: 28, inside: true }); k.ball('gold', 0, h + r * drop + .15, 0, r * .09, r * .12, r * .09, C('#ffc53a'));
  for (let i = 0; i < poles; i++) { const a = (i + .5) / poles * P2, x = Math.sin(a) * r * .74, z = Math.cos(a) * r * .74; k.tube('gold', [[x, 0, z], [x, h + .25, z]], .075, C('#ffc53a')); k.cyl(x, 0, z, .14, h); k.ball('gold', x, .12, z, .2, .14, .2, C('#ffc53a')); } for (let i = 0; i < 24; i++) { const a = i / 24 * P2, x = Math.sin(a) * r * 1.0, z = Math.cos(a) * r * 1.0; k.ball('gold', x, h - .42, z, .05, .12, .05, C('#ffc53a'), { rings: 4, sides: 6 }); }
  return k.build('featherCanopy', { size: { r, h: h + r * drop } });
}
/** ceremonial fire bowl, 3 m across by default. light pools on the ground; attach fx/point light at anchors.fire */
export function fireBowl({ r = 1.5, h = 1.9, stone = 'andesite', lit = true, metal = 'bronze', pool = true } = {}) {
  const k = new K(2); bowlInto(k, 0, 0, 0, r, h, col(ST[stone] || stone), metal, lit, pool); return k.build('fireBowl', { size: { r, h } });
}
export function bowlInto(k, x, y, z, r, h, c, metal = 'bronze', lit = true, pool = true, key = 'fine') {
  k.at(x, y, z, 0, () => { k.slab(key, 0, 0, 0, r * 1.5, h * .24, r * 1.5, c, { bev: .08 }); k.slab(key, 0, h * .24, 0, r * 1.05, h * .4, r * 1.05, mul(c, 1.05), { b: .12, bev: .08 }); k.lathe(metal, [[r * .3, h * .62], [r * .62, h * .7], [r * .92, h * .9], [r, h * 1.06], [r * .97, h * 1.1], [r * .86, h * 1.08], [r * .7, h * .98], [0, h * .95]], C(metal === 'gold' ? '#ffc53a' : '#c98a3c'), { sides: 36 }); k.cyl(0, 0, 0, r, h * 1.05); k.lathe('glow', [[r * .82, h * 1.0], [0, h * 1.03]], [3.2, .9, .12], { sides: 20, flat: true }); if (lit) { k.flame(0, h * 1.0, 0, r * .95); k.flame(r * .3, h * .98, r * .2, r * .6); if (pool) k.pool(0, .06, 0, r * 5, r * 5, [1, .42, .1], .5); } k.mark('fire', 0, h * 1.25, 0); });
}
/** Twin pylons for a rope bridge across a chasm. Spans local Z: near tower at +gap/2, far at -gap/2; deck at y=0. */
export function chasmBridgeTowers({ gap = 60, h = 17, stone = 'rose', w = 11, sag = 4.5, cables = true, bridge = false, deckW = 1.5, seed = 12 } = {}) {
  const k = new K(seed), c = col(ST[stone] || stone), sw = (w - 3.4) / 2;
  for (const s of [1, -1]) k.at(0, 0, s * (gap / 2 + 3.2), s > 0 ? 0 : Math.PI, () => { // outward +Z
    for (const q of [-1, 1]) { k.slab('mega', q * (1.7 + sw / 2), -.5, 0, sw, h * .8, 6.4, c, { b: [.028, .05], bev: .3, lo: .62, hi: 1.05 }); k.col(q * (1.7 + sw / 2), -.5, 0, sw, h * .8, 6.4); k.slab('mega', q * (1.7 + sw / 2 + .5), -.5, 0, sw + 2, 2.2, 8.4, mul(c, .9), { b: .08, bev: .2 }); k.slab('mega', q * (1.7 + sw * .5), h * .8 + 2.3, 0, sw * .6, 2.4, 4, mul(c, 1.05), { b: .05, bev: .25 }); k.at(q * (1.7 + sw / 2), 0, 3.2, [-.05, 0, 0], () => k.relief('mega', -sw * .36, h * .42, sw * .72, .28, q > 0 ? 3 : 4, mul(c, .98))); k.tube('wood', [[q * 1.9, 3.4, -4.6], [q * 1.9, 3.4, 4.4]], .42, C('#7a4a2c')); k.mark('cable', q * 1.9, 3.4, -3.4); }
    k.slab('mega', 0, h * .8 - 1.3, 0, w - .6, 3.7, 5.6, mul(c, 1.03), { b: .03, bev: .3 }); k.slab('mega', 0, h * .8 + 2.3, 0, 3.6, 3.4, 3.4, mul(c, 1.06), { b: .06, bev: .25 }); k.at(0, h * .8 + 4.1, 1.75, [Math.PI / 2, 0, 0], () => k.lathe('gold', [[1.25, 0], [1.2, .14], [.7, .2], [.5, .34], [0, .36]], C('#ffc53a'), { sides: 32 })); k.slab('fine', 0, -1.5, 1.75, w + 3, 1.5, 9.6, mul(c, .86), { bev: .15, col: true }); k.mark('approach', 0, 0, 6.5, { yaw: Math.PI });
    // anchor beams and back-stays
    if (cables) for (const q of [-1, 1]) for (const d of [0, .34]) k.tube('rope', [[q * (1.9 + d), 3.9 + d * .4, 0], [q * (2.5 + d), 1.7, 6], [q * (3 + d), -.8, 10]], .17, C('#d8a95c'), { sides: 7 }); });
  const Y = (t, top) => top - 4 * sag * t * (1 - t) * (top ? 1 : 1); if (cables) for (const q of [-1, 1]) for (const d of [0, .34]) { const pts = Array.from({ length: 33 }, (_, i) => { const t = i / 32; return [q * (1.9 + d - Math.sin(t * Math.PI) * .85), 3.9 + d * .4 - 4 * (sag + 2.3) * t * (1 - t), lerp(gap / 2 + 3, -gap / 2 - 3, t)]; }); k.tube('rope', pts, .15, C('#d8a95c'), { sides: 7 }); }
  if (bridge) { const N = Math.round(gap / .55); for (let i = 0; i < N; i++) { const t = (i + .5) / N, y = -4 * sag * t * (1 - t), z = lerp(gap / 2, -gap / 2, t); k.slab('wood', 0, y - .12, z, deckW + .2 * k.r(), .12, .42, mul(C('#c89a5c'), .8 + k.r() * .35), { bev: .03 }); if (i % 2 === 0) for (const q of [-1, 1]) { const tx = q * (1.9 - Math.sin(t * Math.PI) * .85), ty = 3.9 - 4 * (sag + 2.3) * t * (1 - t) ; k.tube('rope', [[q * deckW / 2, y, z], [(q * deckW / 2 + tx) / 2 + q * .05, (y + ty) / 2, z + .25], [tx, ty, z + .5]], .03, C('#cf9f52'), { sides: 4, caps: false }); } } const S = Math.ceil(gap / 1.1); for (let i = 0; i < S; i++) { const t = (i + .5) / S, y = -4 * sag * t * (1 - t); k.col(0, y - .4, lerp(gap / 2, -gap / 2, t), deckW, .4, gap / S + .1, { tag: 'bridge' }); } }
  return k.build('chasmBridgeTowers', { size: { w, h: h + 3, d: gap + 14 }, deck: z => { const t = clamp(.5 - z / gap); return -4 * sag * t * (1 - t); } });
}
export { rockMass };
