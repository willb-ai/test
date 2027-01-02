// Parts: heads, hands, cloth, people. Local figure space is 100 units tall, feet at y = 0, up is negative, facing +x when turned.
import { Page, C, I, ell, box, pol, spl, H, W } from './codex_ink.js';
const K = Page.prototype;
const mir = p => p.map(q => [-q[0], q[1], q[2]]);

// ------------------------------------------------------------------------------------------------ tocapu: an invented set. Nobody is told what they say.
const TOC = [
  (P, a, b, c) => { P.shape(box(.1, .1, .8, .8), { fill: a, w: 1.2 }); P.shape(box(.28, .28, .44, .44), { fill: b, w: 1 }); P.solid(box(.42, .42, .16, .16)); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), a); P.shape(pol([[.38, .1], [.62, .1], [.62, .38], [.9, .38], [.9, .62], [.62, .62], [.62, .9], [.38, .9], [.38, .62], [.1, .62], [.1, .38], [.38, .38]]), { fill: b, w: 1.1 }); },
  (P, a, b) => { P.wash(box(0, 0, .5, .5), a); P.wash(box(.5, .5, .5, .5), a); P.wash(box(.5, 0, .5, .5), b); P.wash(box(0, .5, .5, .5), b); P.line([[.5, 0], [.5, 1]], { w: 1 }); P.line([[0, .5], [1, .5]], { w: 1 }); for (const [x, y] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) P.dot(x, y, .07); },
  (P, a, b) => { P.wash(pol([[0, 0], [1, 1], [0, 1]]), a); P.wash(pol([[0, 0], [1, 0], [1, 1]]), b); P.line([[0, 0, 1], [1, 1, 1]], { w: 1.1 }); P.line([[.18, .5, 1], [.18, .82, 1], [.5, .82, 1]], { w: 1.2 }); P.line([[.5, .18, 1], [.82, .18, 1], [.82, .5, 1]], { w: 1.2 }); },
  (P, a) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i + j & 1) P.solid(box(i / 4, j / 4, .25, .25), P.mono ? I.a : a, .9); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), b); P.shape(pol([[.08, .08], [.92, .08], [.5, .5], [.92, .92], [.08, .92], [.5, .5]]), { fill: a, w: 1.1 }); },
  (P, a) => { P.wash(box(0, 0, 1, 1), a); for (const [x, y] of [[.24, .24], [.76, .24], [.5, .5], [.24, .76], [.76, .76]]) P.dot(x, y, .1); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), a); for (let i = 0; i < 3; i++) P.line([[.08, .22 + i * .28, 1], [.36, .36 + i * .28, 1], [.64, .22 + i * .28, 1], [.92, .36 + i * .28, 1]], { w: 1.4 }); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), b); P.shape(pol([[.5, .06], [.94, .5], [.5, .94], [.06, .5]]), { fill: a, w: 1.1 }); P.shape(pol([[.5, .3], [.7, .5], [.5, .7], [.3, .5]]), { fill: '#f0e9d8', w: 1 }); },
  (P, a, b) => { P.wash(box(0, 0, 1, .5), a); P.wash(box(0, .5, 1, .5), b); P.line([[0, .5, 1], [.33, .5, 1], [.33, .2, 1], [.66, .2, 1], [.66, .8, 1], [.33, .8, 1]], { w: 1.4 }); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), a); P.line(ell(.5, .5, .32), { w: 1.3, closed: true }); P.line([[.5, .05], [.5, .95]], { w: 1 }); P.line([[.05, .5], [.95, .5]], { w: 1 }); P.wash(ell(.5, .5, .15), b); },
  (P, a, b) => { P.wash(box(0, 0, 1, 1), b); for (let i = 0; i < 3; i++) P.shape(pol([[.06, .34 + i * .3], [.5, .06 + i * .3], [.94, .34 + i * .3]]), { fill: a, w: 1, erase: false }); },
];
const TC = [[C.crim, C.orp, C.azur], [C.orp, C.crim, C.green], [C.indigo, '#efe6d2', C.verm], [C.verm, C.orp, C.indigo], [C.hair, C.orp, C.crim], [C.azur, C.orp, C.crim], [C.orp, C.hair, C.verm]];
K.toc = function (x, y, s, i, j) { i = (i ?? this.r() * 12 | 0) % 12; const c = TC[(j ?? this.r() * 7 | 0) % 7]; this.at(x, y, s, P => { TOC[i](P, ...c); P.line(box(0, 0, 1, 1), { closed: true, w: 1.3 }); }); };
K.tocRow = function (x, y, n, s, seed) { for (let i = 0; i < n; i++) this.toc(x + i * s, y, s, seed != null ? seed + i * 5 : undefined, seed != null ? seed + i * 3 : undefined); };

// ------------------------------------------------------------------------------------------------ hands. Origin at the wrist, pointing +x. They do most of the talking.
K.hand = function (x, y, ang, kind = 'palm', s = 1, o = {}) {
  this.at(x, y, s, P => {
    P.pw *= .82; const f = o.skin, sh = { fill: f, fa: .64, w: 1.9 }, fin = (x0, y0, a, l, w = 1.5) => { const c = Math.cos(a), n = Math.sin(a); P.shape([[x0 - n * w * .5, y0 + c * w * .5], [x0 + c * l * .6 - n * w * .52, y0 + n * l * .6 + c * w * .52], [x0 + c * l, y0 + n * l], [x0 + c * l * .6 + n * w * .52, y0 + n * l * .6 - c * w * .52], [x0 + n * w * .5, y0 - c * w * .5]], sh); };
    if (kind === 'point') { fin(4, -1.4, -.06, 8.2, 1.7); P.shape([[0, -1.9], [3, -2.6], [5.4, -2.4], [5.9, -.6], [6, .9], [5, 2.6], [1.8, 2.7], [0, 1.9]], sh); P.ticks([[5.6, -.4, 3.6, -.2], [5.6, .9, 3.6, 1]], 1.2); fin(2.2, -1.8, -.55, 4.4, 1.5); }
    else if (kind === 'palm' || kind === 'open') { for (const [a, l] of [[-.42, 6.6], [-.14, 7.4], [.12, 7], [.36, 5.8]]) fin(3.4, a * 3.6, a * .8, l, 1.45); P.shape([[0, -1.8], [3, -2.7], [5, -1.8], [5.2, 1.6], [3, 2.8], [0, 1.9]], sh); fin(1.6, -1.9, -1.05, 5, 1.6); }
    else if (kind === 'hold') { P.shape([[0, -1.9], [2.6, -3], [5.4, -2.6], [6.2, 0], [5.2, 2.6], [2, 2.8], [0, 1.9]], sh); P.ticks([[5.9, -1, 3.2, -1], [6, .4, 3.2, .4], [5.5, 1.6, 3.2, 1.6]], 1.2); fin(1.6, -1.7, -.2, 3.6, 1.6); }
    else if (kind === 'join') { P.shape([[0, -1.6], [4, -2.2], [9.4, -.4], [9.4, .4], [4, 2], [0, 1.6]], sh); P.ticks([[8.6, 0, 2, 0]], 1.1); fin(2, -1.8, -.5, 3.6, 1.4); }
  }, o.fx || 1, ang);
};
/** two-bone limb. returns the elbow. b = bend sign */
const ik = (ax, ay, hx, hy, l1, l2, b) => { const dx = hx - ax, dy = hy - ay, d = Math.min(Math.hypot(dx, dy), l1 + l2 - .2), a = Math.atan2(dy, dx), q = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) * b; return [ax + Math.cos(a + q) * l1, ay + Math.sin(a + q) * l1]; };
K.limb = function (A, E, B, w0, w1, w2, o) { const n = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, a = n(A, E), b = n(E, B), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = (p, v, w) => [p[0] + v[0] * w, p[1] + v[1] * w]; this.shape([[...f(A, a, w0), 1], f(E, m, w1), [...f(B, b, w2), 1], [...f(B, b, -w2), 1], f(E, m, -w1), [...f(A, a, -w0), 1]], o); };
/** arm from shoulder to hand target. sl: sleeve colour (Spaniard) or null (bare) */
K.arm = function (sx, sy, hx, hy, o = {}) {
  let e = o.e; if (!e) { const l = o.l || 15.5, p = ik(sx, sy, hx, hy, l, l, 1), q = ik(sx, sy, hx, hy, l, l, -1), out = hy > sy + 20 && Math.abs(hx) > Math.abs(sx) * .9; e = o.b ? (o.b > 0 ? p : q) : out ? (Math.abs(p[0]) > Math.abs(q[0]) ? p : q) : (p[1] > q[1] ? p : q); } const B = [hx, hy], d = Math.hypot(hx - e[0], hy - e[1]) || 1, ang = o.a ?? Math.atan2(hy - e[1], hx - e[0]);
  if (o.sl !== undefined && o.sl !== null) { this.limb([sx, sy], e, B, 4.6, 3.9, 2.9, { fill: o.sl, w: 2.1 }); const u = [(hx - e[0]) / d, (hy - e[1]) / d], v = [(e[0] - sx) / 15.5, (e[1] - sy) / 15.5]; if (o.bands !== false) for (const t of [.3, .6]) { this.ticks([[sx + v[0] * 15 * t - v[1] * 4, sy + v[1] * 15 * t + v[0] * 4, sx + v[0] * 15 * t + v[1] * 4, sy + v[1] * 15 * t - v[0] * 4], [e[0] + u[0] * 15 * t - u[1] * 3.3, e[1] + u[1] * 15 * t + u[0] * 3.3, e[0] + u[0] * 15 * t + u[1] * 3.3, e[1] + u[1] * 15 * t - u[0] * 3.3]], 1.4); } const cu = [hx - u[0] * 1.4, hy - u[1] * 1.4]; this.shape([[cu[0] - u[1] * 3.4, cu[1] + u[0] * 3.4, 1], [cu[0] + u[0] * 2.4 - u[1] * 3, cu[1] + u[1] * 2.4 + u[0] * 3, 1], [cu[0] + u[0] * 2.4 + u[1] * 3, cu[1] + u[1] * 2.4 - u[0] * 3, 1], [cu[0] + u[1] * 3.4, cu[1] - u[0] * 3.4, 1]], { w: 1.6, fill: '#f4efe2' }); }
  else { this.limb([sx, sy], e, B, 3.7, 3, 2, { fill: o.skin, fa: .64, w: 2 }); if (o.cuff) { const u = [(hx - e[0]) / d, (hy - e[1]) / d], cu = [hx - u[0] * 4, hy - u[1] * 4]; this.limb(cu, [cu[0] + u[0] * 1.6, cu[1] + u[1] * 1.6], [cu[0] + u[0] * 3.2, cu[1] + u[1] * 3.2], 2.8, 2.8, 2.5, { fill: C.orp, w: 1.5 }); } }
  const f = Math.cos(ang) < 0 ? -1 : 1; this.hand(hx, hy, f < 0 ? Math.PI + ang : ang, o.h || 'palm', o.hs || .95, { skin: o.skin, fx: f }); return e;
};

// ------------------------------------------------------------------------------------------------ heads. Origin at the middle of the face; 20 tall.
/** t -1..1 turns toward the viewer's right; prof: strict profile. kind: inca | king | woman | spaniard | friar | boy | old | black */
K.head = function (x, y, s, o = {}) {
  const k = o.kind || 'inca', fx = (o.t || 0) < 0 || o.prof < 0 ? -1 : 1, t = Math.abs(o.t || 0), prof = !!o.prof, hair = o.hair || C.hair, skin = o.skin, eu = ['spaniard', 'friar'].includes(k);
  this.at(x, y, s, P => {
    P.pw *= .9; const fl = { fill: skin, fa: .64, w: 2.2 }, H = (p, c = hair) => { P.shape(p, { fill: c, fa: .9, w: 2 }); };
    if (k === 'woman') H([[-9.6, 14], [-10.6, 0], [-8.4, -9], [0, -12.6], [8.4, -9], [10.6, 0], [9.6, 14], [6, 15], [-6, 15]]);
    if (prof) {
      if (!eu) H([[-9.5, 6], [-10.5, -4], [-7, -11], [0, -12.6], [5.4, -10.6], [7, -6], [4, -5.4], [2, 2], [-2, 6.4]]);
      else if (k === 'friar') H([[-8.6, 3.5], [-9, -5], [0, -7], [5.6, -5.4], [3, -3], [-1, 2]]); else H([[-8.6, 5], [-9.6, -4], [-5, -10.6], [2, -11.4], [6.4, -7], [2, -5], [0, 2], [-4, 6]]);
      const F = [[3, -9.6], [6.5, -6.4], [6.8, -3], [9.9, 1.9], [9.5, 3], [7.3, 3.4], [8, 4.9], [7, 5.9], [7.5, 7.2], [6.2, 9.6], [2.6, 10.4], [-2.4, 7.6], [-3.8, 2], [-2.6, -5], [-1, -9]]; if (k === 'friar') { F[0] = [2, -11.4]; F[14] = [-4, -10.6]; F[13] = [-7.4, -6]; F[12] = [-5, 2]; }
      P.shape(F, fl); P.line([[2.9, -1.6], [4.6, -2.9], [6.2, -1.9]], { w: 1.8 }); P.line([[3.2, -1.1], [4.8, -.4], [6, -1.2]], { w: 1.2 }); P.dot(5, -1.7, .78); P.line([[2.6, -4.6], [4.8, -5.8], [6.6, -4.8]], { w: 1.6 }); P.line([[7.6, 2.9], [8.6, 2.2]], { w: 1.2 }); P.line([[7.4, 5.1], [5, 5.5]], { w: 1.5 });
      if (k === 'old') P.ticks([[3, 1.6, 5, 3.6], [1.6, 2.6, 3.6, 5], [6.6, -7.4, 3.4, -7.6], [1.6, -.2, .2, .6]], 1); if (!eu) { H([[-3.6, -7], [6.9, -7.6], [6.6, -5.1], [1.4, -5.2], [.4, 4.6], [-4.4, 5.4]]); } else if (k !== 'friar') P.line([[-3.4, -2.6], [-1.2, -3.2], [-1.6, 1.2], [-3.2, .8]], { w: 1.4 }); else P.line([[-3.6, -2], [-1.4, -2.8], [-1.6, 1.4], [-3.4, 1]], { w: 1.4 });
      if (k === 'spaniard') { P.beard([[8, 4.3], [9, 3.6], [6.6, 6.4], [8.6, 8.6], [7.8, 13], [5, 16 + (o.beard || 0)], [1, 12.6], [-2.4, 8], [-2.6, 1.6], [0, 5.6], [4.6, 7], [5.4, 4.6]], o.bc || hair); }
      if (o.spool) P.spool(-1.8, 3.4, 3.3, o.spool);
    } else {
      const d = t * 2.4, n = 1 - t * .34;
      if (o.crop) H([[-7.8, 1], [-9.2, -4], [-7, -10], [-3, -12.6], [0, -13.2], [3, -12.6], [7, -10], [9.2, -4], [7.8, 1]]); else if (!eu && k !== 'woman') H([[-9.6, 6.4], [-10.8, -3], [-7.6, -10.6], [0, -13], [7.6, -10.6], [10.8, -3], [9.6, 6.4], [6, 7], [-6, 7]]); else if (k === 'spaniard') H([[-8.6, 4], [-9.4, -4], [-6, -10.4], [0, -12], [6, -10.4], [9.4, -4], [8.6, 4]]); else if (k === 'friar') H([[-9.2, 2], [-10, -4], [-7, -7.6], [7, -7.6], [10, -4], [9.2, 2]]);
      P.shape([[-7.7, -4], [-7.5 + t * .4, 3], [-4.8 + d * .5, 8.2], [d * .6, 10.4], [4.8 + d * .3, 8.2], [7.5 - t * .3, 3], [7.7, -4], [6, -9.6], [0, -11.4], [-6, -9.6]], fl);
      const eye = (ex, w) => { const a = o.sleep; P.line([[ex - 2.15 * w, .25], [ex, a ? 1.1 : -1.6], [ex + 2.15 * w, .15]], { w: 1.9 }); if (a) return; P.line([[ex - 2 * w, .4], [ex, 1.15], [ex + 1.9 * w, .3]], { w: 1.2 }); P.line([[ex - 1.9 * w, -1.7], [ex, -2.8], [ex + 1.9 * w, -1.8]], { w: 1.1 }); P.dot(ex + (o.look ?? t * .9) * .9 * w, -.25 + (o.down ? .6 : 0), .86); };
      eye(-3.3 + d, 1); eye(3.3 + d * .72, n); const br = o.stern ? 1.1 : 0; P.line([[-5.9 + d, -3.3 - br * .4], [-3.3 + d, -5], [-.9 + d, -3.7 + br]], { w: 1.8 }); P.line([[.9 + d, -3.7 + br], [3.3 + d * .8, -5], [5.8 * n + d * .9, -3.3 - br * .4]], { w: 1.8 });
      if (t > .2) P.line([[d + .8, -3.4], [d + .9, -.6], [d + 1.6 + t * 1.8, 2.8], [d + 1.2 + t, 3.7], [d - .6, 3.5]], { w: 1.7 }); else P.line([[-.9, -3.3], [-.7, 1.4], [-1.9, 3.3], [-.4, 4.1], [1.2, 3.9], [1.7, 3]], { w: 1.7 });
      const m = o.smile ? -.9 : o.frown ? .6 : 0; if (o.mouth === 'o') P.shape(ell(d, 6.6, 1.7, 1.4, 7), { fill: '#3a201a', w: 1.5 }); else { P.line([[-2.5 + d, 6 + m], [-1 + d, 5.7], [d, 6.1], [1 + d, 5.7], [2.4 * n + d, 6 + m]], { w: 1.7 }); P.line([[-1.3 + d, 7.1], [d, 7.6], [1.2 + d, 7.1]], { w: 1.2 }); if (o.smile) P.ticks([[-3.4 + d, 3.6, -4.4 + d, 6], [3.2 + d, 3.6, 4 + d, 6]], 1); }
      if (k === 'old') P.ticks([[-5.6 + d, 2.4, -4 + d, 5.4], [5 + d, 2.4, 3.8 + d, 5.4], [-3 + d, -7, 3 + d, -7.2], [-2.4 + d, -8.2, 2.6 + d, -8.3], [-6.8, -.4, -5.8 + d, .4]], 1.05);
      if (k === 'spaniard') P.beard([[-7.8, 1], [-7.6, 7], [-5.4, 13], [0 + d, 16 + (o.beard || 0)], [5.4, 13], [7.6, 7], [7.8, 1], [5.6, 4.6], [3 + d, 4.7], [d, 5.1], [-3 + d, 4.7], [-5.6, 4.6]], o.bc || hair, d);
      if (k === 'friar') { P.line([[-7.2, -7.4], [-3, -8.6], [3, -8.6], [7.2, -7.4]], { w: 1.4 }); P.solid([[-8.6, -6], [-9.6, -2], [-8, 1.4], [-7.4, -4]], hair, .85); P.solid([[8.6, -6], [9.6, -2], [8, 1.4], [7.4, -4]], hair, .85); }
      if (k === 'woman') { P.solid([[-8.2, -2], [-7, -8], [0, -12.4], [-.4, -9.8], [-5.6, -6.4], [-7, 1]], hair, .92); P.solid([[8.2, -2], [7, -8], [0, -12.4], [.4, -9.8], [5.6, -6.4], [7, 1]], hair, .92); }
      else if (o.crop) { P.solid([[-7.4, -3], [-7.6, -8], [0, -12.6], [7.6, -8], [7.4, -3], [5, -7], [0, -8.4], [-5, -7]], hair, .92); P.lines(Array.from({ length: 12 }, (_, i) => { const a = -2.9 + i * .24, x = Math.cos(a) * 8, y = -3 + Math.sin(a) * 9; return [[x - 1.2, y], [x, y - 1.6], [x + 1.2, y]]; }), { w: 1.2 }); } else if (!eu) { P.solid([[-8, 6], [-8.4, -5], [-5, -9.4], [5, -9.4], [8.4, -5], [8, 6], [6.9, 5.4], [7, -3.4], [5, -5.9], [-5, -5.9], [-7, -3.4], [-6.9, 5.4]], hair, .92); }
      if (o.spool) { P.spool(-8.9, 4.2, 3.4, o.spool); P.spool(8.9 - t * 1.4, 4.2, 3.4 * (1 - t * .3), o.spool); }
      if (k === 'child') { }
    }
    if (o.hat) P.hat(o.hat, prof, t, o);
  }, fx);
};
K.spool = function (x, y, r, c) { this.shape(ell(x, y, r), { fill: c, w: 1.8 }); this.line(ell(x, y, r * .5), { closed: true, w: 1.1 }); };
K.beard = function (p, c, d = 0) { this.shape(p, { fill: c, fa: .78, w: 1.8, erase: false }); const a = []; for (let i = 0; i < 9; i++) { const x = -5.4 + i * 1.35 + d * .6; a.push([[x, 6 + Math.abs(x - d) * .1], [x + this.rr(-1, 1), 9.4], [x * .8 + this.rr(-1, 1), 12.6 - Math.abs(x) * .3]]); } if (!p.prof) this.lines(a, { w: 1.1, a: .8 }); };
K.hat = function (h, prof, t, o = {}) {
  const P = this;
  if (h === 'llautu' || h === 'king' || h === 'noble') { const L = prof ? [[-9.6, -4], [-8.4, -8.6], [0, -11.2], [6.6, -8.8], [7.4, -5.6], [1, -7.6], [-6, -5.6]] : [[-9.4, -5], [-8.6, -9], [0, -11.6], [8.6, -9], [9.4, -5], [0, -7.8]]; P.shape(L, { fill: o.lc || C.verm, w: 1.8 }); for (let i = -4; i <= 4; i++) P.ticks([[i * 2 + .7, -7.4 - (4 - Math.abs(i)) * .3, i * 2 - .5, -10.9 + Math.abs(i) * .55]], 1.1); if (h === 'king') { const x0 = prof ? 2 : -5, n = prof ? 5 : 11; for (let i = 0; i < n; i++) { const x = x0 + i * (prof ? 1.15 : 1), y = prof ? -7.6 + i * .2 : -8 + Math.abs(i - 5) * .1; P.shape(box(x - .48, y, .96, 1.9), { fill: C.orp, w: .8 }); P.shape([[x - .5, y + 1.9], [x - .6, y + 4.4], [x, y + 5], [x + .6, y + 4.4], [x + .5, y + 1.9]], { fill: C.crim, w: .8 }); } if (o.feather !== false) for (const a of [-.16, .16]) P.at(prof ? 1 : 0, -10.6, 1, q => { q.shape([[-.9, 0], [-1.5, -6], [0, -11.4], [1.5, -6], [.9, 0]], { w: 1.4, fill: '#f6f2e6' }); q.solid([[-1.3, -7.4], [0, -11.2], [1.3, -7.4]]); q.line([[0, 0], [0, -11]], { w: .9 }); }, 1, a); } if (h === 'noble') P.shape([[-1.1, -10.4], [-2, -15], [0, -18.6], [2, -15], [1.1, -10.4]], { fill: o.fc || C.orp, w: 1.5 }); }
  else if (h === 'kettle') { P.shape([[-6.8, -6], [-6.6, -11], [0, -15.4], [6.6, -11], [6.8, -6]], { fill: C.silver, fa: .64, w: 2 }); P.shape([[-13, -5], [-6, -7.6], [6, -7.6], [13, -5], [6, -4.6], [-6, -4.6]], { fill: C.silver, fa: .7, w: 2 }); P.line([[0, -15], [.4, -7.6]], { w: 1.1 }); P.ticks([[-4, -9, -4.4, -12], [-2.6, -9, -2.8, -13]], 1); }
  else if (h === 'cap') { P.shape([[-9.6, -6], [-10, -9], [-4, -13], [5, -13.4], [10.6, -9.6], [9.6, -6], [0, -7.4]], { fill: o.hc || C.hair, w: 2 }); if (o.plume !== false) P.shape([[-7, -9.6], [-14, -13], [-17.6, -8], [-15, -4], [-13, -8], [-9, -8]], { fill: o.pc || C.verm, w: 1.6 }); }
  else if (h === 'brim') { P.shape([[-6.6, -6], [-6, -13.4], [0, -15], [6, -13.4], [6.6, -6]], { fill: o.hc || '#f7f3e8', w: 2 }); P.shape([[-15, -4.6], [-7, -7.6], [7, -7.6], [15, -4.6], [7, -5], [-7, -5]], { fill: o.hc || '#f7f3e8', w: 2 }); P.line([[-6.4, -8], [0, -9.4], [6.4, -8]], { w: 1.2 }); }
  else if (h === 'cloth') { P.shape([[-10.6, 8], [-11, -3], [-8, -11], [0, -13.4], [8, -11], [11, -3], [10.6, 8], [7.4, 9.6], [7.6, -3], [5, -6.4], [-5, -6.4], [-7.6, -3], [-7.4, 9.6]], { fill: o.hc || C.dark, w: 2 }); }
  else if (h === 'helm') { P.shape([[-10, -2.6], [-9.6, -9], [0, -14.4], [9.6, -9], [10, -2.6], [0, -5.2]], { fill: o.hc || C.verm, w: 2 }); P.line([[-9.8, -5.4], [0, -8.2], [9.8, -5.4]], { w: 1.2 }); P.shape([[-5, -12], [-3, -19], [0, -21], [3, -19], [5, -12], [0, -14]], { fill: o.fc || C.orp, w: 1.6 }); P.ticks([[0, -20, 0, -14], [-2, -18, -2.6, -13], [2, -18, 2.6, -13]], 1); }
  else if (h === 'sun') { P.shape([[-9, -6], [-7, -10], [0, -11.6], [7, -10], [9, -6], [0, -8]], { fill: C.orp, w: 1.7 }); P.shape(ell(0, -12.4, 3.2), { fill: C.orp, w: 1.5 }); }
  else if (h === 'shade') { for (let i = -3; i <= 3; i++) P.at(i * 1.7, -9.6, 1, q => q.shape([[-1.2, 0], [-1.9, -7], [0, -12.6], [1.9, -7], [1.2, 0]], { fill: '#f8f5ea', w: 1.4 }), 1, i * .2); P.shape([[-9, -6], [-8, -10], [0, -11.6], [8, -10], [9, -6], [0, -8.2]], { fill: C.verm, w: 1.7 }); }
  else if (h === 'hoop') { P.shape(box(-9.6, -13.4, 19.2, 6.4), { fill: C.ochre, w: 1.8 }); for (let i = 0; i < 7; i++) P.ticks([[-8.4 + i * 2.7, -13, -6.4 + i * 2.7, -7.4], [-6.4 + i * 2.7, -13, -8.4 + i * 2.7, -7.4]], 1); }
  else if (h === 'wreath') { P.shape([[-10, -4.6], [-9, -10.4], [0, -13], [9, -10.4], [10, -4.6], [0, -7.4]], { fill: C.verm, w: 1.8 }); for (let i = -4; i <= 4; i++) P.line([[i * 2.1 - .8, -7.4], [i * 2.1 + .5, -9.4], [i * 2.1 - .3, -11.6]], { w: 1.1 }); }
  else if (h === 'wool') { P.shape([[-9.6, -5], [-11, -14], [-4, -18.6], [5, -18.4], [11, -13], [9.6, -5], [0, -8]], { fill: o.hc || C.plum, w: 1.9 }); P.ticks([[-7, -8, -7.6, -14], [-3, -9, -3, -16], [1.4, -9.4, 1.6, -16.6], [5.6, -8.6, 6, -14.6]], 1.2); }
  else if (h === 'cone') { P.shape([[-9.4, -5], [-6, -15], [-2.6, -21], [2.6, -21], [6, -15], [9.4, -5], [0, -7.6]], { fill: o.hc || C.brick, w: 1.9 }); P.line([[-7.4, -10.6], [0, -12.8], [7.4, -10.6]], { w: 1.3 }); P.line([[-5, -16], [0, -17.4], [5, -16]], { w: 1.3 }); }
  else if (h === 'plume') { for (let i = -3; i <= 3; i++) P.at(i * 2.2, -9, 1, q => q.shape([[-1.2, 0], [-2.2, -8], [0, -15], [2.2, -8], [1.2, 0]], { fill: [C.verm, C.green, C.azur, C.orp][(i + 3) % 4], w: 1.4 }), 1, i * .17); P.shape([[-9, -6], [-8, -10], [0, -11.6], [8, -10], [9, -6], [0, -8]], { fill: C.orp, w: 1.7 }); }
};

// ------------------------------------------------------------------------------------------------ people
const CH = (P, pts, n, gx, gy, x0, y0, c1, c2) => P.clipTo(pts, () => { P.scrape(pts); P.wash(pts, c2 || '#f8f4e6'); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i + j & 1) P.solid(box(x0 + i * gx, y0 + j * gy, gx, gy), c1, .88); });
/** tunic decoration inside pts, whose bounds are about x -17..17, y -76..-28 */
K.cloth = function (pts, kind, o = {}) {
  const P = this, c1 = o.c1 || C.crim, c2 = o.c2 || C.orp, y0 = o.y0 ?? -52, n = o.n || 6, s = 34 / n;
  P.clipTo(pts, () => {
    if (kind === 'checker') { CH(P, pts, 12, 4.4, 5.2, -24, -80, o.ck || I.a); P.shape(pol([[-9, -78], [9, -78], [9, -70], [5, -70], [5, -65], [1.6, -65], [0, -60], [-1.6, -65], [-5, -65], [-5, -70], [-9, -70]]), { fill: C.crim, w: 1.6 }); }
    else if (kind === 'tocapu') { const q = 5.6; for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) P.toc(-25 + i * q, -78 + j * q, q); }
    else if (kind === 'waist' || kind === 'king') { P.scrape(box(-24, y0 - 1, 48, s * (kind === 'king' ? 2 : 1) + 2)); for (let j = 0; j < (kind === 'king' ? 2 : 1); j++) P.tocRow(-17 - s, y0 + j * s, n + 2, s); P.line([[-24, y0 - .6], [24, y0 - .6]], { w: 1.5 }); P.line([[-24, y0 + s * (kind === 'king' ? 2 : 1) + .6], [24, y0 + s * (kind === 'king' ? 2 : 1) + .6]], { w: 1.5 }); }
    else if (kind === 'bands') { for (const y of [-66, -46, -34]) { P.scrape(box(-24, y, 48, 4)); P.wash(box(-24, y, 48, 4), c2); P.line([[-24, y], [24, y]], { w: 1.4 }); P.line([[-24, y + 4], [24, y + 4]], { w: 1.4 }); P.line(Array.from({ length: 25 }, (_, i) => [-24 + i * 2, y + (i & 1 ? 1 : 3), 1]), { w: 1 }); } }
    else if (kind === 'yoke') { P.shape(pol([[-12, -78], [12, -78], [12, -70], [7, -70], [7, -64], [3, -64], [0, -58], [-3, -64], [-7, -64], [-7, -70], [-12, -70]]), { fill: c2, w: 1.6 }); }
    else if (kind === 'stripes') { for (let i = -4; i <= 4; i++) { P.wash(box(i * 5 - 1.2, -80, 2.6, 60), c2); P.line([[i * 5 - 1.2, -80], [i * 5.2 - 1.2, -24]], { w: 1.1 }); P.line([[i * 5 + 1.4, -80], [i * 5.2 + 1.4, -24]], { w: 1.1 }); } }
    if (kind !== 'tocapu') { const f = []; for (const [x, a, b] of [[-9, -44, -30], [-3.4, -40, -29], [4, -43, -29], [10, -46, -31], [-12, -66, -56], [12, -66, -57]]) f.push([x, a, x * 1.13, b]); P.ticks(f, 1.3, .7); }
  }); P.line(pts, { closed: true, w: 2.3 });
};
K.sandal = function (x, y, d, skin) { this.shape([[x - 2.4, y - 5], [x - 2.2 * d - .4, y - .4], [x + 2 * d, y + .2], [x + 9 * d, y + .2], [x + 9.4 * d, y - 1.8], [x + 4 * d, y - 3.6], [x + 2.3, y - 6]], { fill: skin, fa: .64, w: 1.9 }); this.line([[x - 3 * d, y + .8], [x + 9.4 * d, y + .8]], { w: 2.4 }); this.ticks([[x + 2.4 * d, y - 4, x + 4.6 * d, y + .2], [x + 5.6 * d, y - 3, x + 3 * d, y + .2], [x - 2.4, y - 4.4, x + 2.4, y - 4.8]], 1.2); };
/**
 * An Andean person. o: {s, t(turn), prof, kind, c(tunic), cloth, c1, c2, m(mantle|null), hat, spool, skin, legs:'stand'|'walk', L:{x,y,h,a,b,hold}, R:{...}, woman, lab}
 * L is the arm at the viewer's left. hold(P,x,y) draws the thing carried.
 */
K.inca = function (x, y, s, o = {}) {
  const fx = o.fx || 1; this.at(x, y, s, P => {
    const sk = o.skin === undefined ? C.skin : o.skin, c = o.c || C.crim, wo = o.woman, w = o.wide || 1; if (s < 2.2) P.pw *= .82;
    const m = o.m === undefined ? C.azur : o.m;
    if (m && !wo) { P.shape([[-13 * w, -74], [-20 * w, -56], [-23 * w, -24], [-16 * w, -19], [0, -22], [16 * w, -19], [23 * w, -24], [20 * w, -56], [13 * w, -74]], { fill: m, w: 2.3 }); P.ticks([[-19 * w, -50, -20.4 * w, -25], [19 * w, -50, 20.4 * w, -25], [-16.6 * w, -44, -17 * w, -24], [16.8 * w, -46, 17.4 * w, -24]], 1.3, .7); }
    if (!wo) { if (o.legs === 'walk') { P.limb([-3, -32], [-8, -17], [-15, -5], 5, 3.8, 2.3, { fill: sk, fa: .64 }); P.sandal(-15, -1, 1, sk); P.limb([4, -32], [11, -18], [10, -5], 5, 3.8, 2.3, { fill: sk, fa: .64 }); P.sandal(10, 0, 1, sk); } else for (const d of [-1, 1]) { P.limb([6 * d, -31], [6.6 * d, -17], [6.2 * d, -5], 4.6, 3.9, 2.3, { fill: sk, fa: .64 }); P.sandal(6.2 * d, 0, o.t > .4 ? 1 : d, sk); P.line([[7.6 * d, -14], [8.2 * d, -11]], { w: 1 }); } } else for (const d of [-1, 1]) P.sandal(5 * d, 0, d, sk);
    if (o.R?.back) P.armx(o.R, 1, o, sk); if (o.L?.back) P.armx(o.L, -1, o, sk);
    P.shape([[-3.6, -80], [-3.6, -74], [3.6, -74], [3.6, -80]], { fill: sk, fa: .64, w: 1.9 });
    const T = wo ? [[-4, -77, 1], [-12, -74], [-13.5, -62], [-13, -40], [-17, -4, 1], [0, -2.6], [17, -4, 1], [13, -40], [13.5, -62], [12, -74], [4, -77, 1], [0, -75.4]] : [[-4.4, -77, 1], [-12.6 * w, -75], [-15.4 * w, -71, 1], [-15.6 * w, -52], [-18 * w, -28, 1], [0, -26.6], [18 * w, -28, 1], [15.6 * w, -52], [15.4 * w, -71, 1], [12.6 * w, -75], [4.4, -77, 1], [0, -72.6]];
    P.shape(T, { fill: c, w: 2.4 });
    if (wo) { P.clipTo(T, () => { const q = o.c2 || C.orp; P.scrape(box(-20, -52, 40, 6)); P.wash(box(-20, -52, 40, 6), q); P.line([[-20, -52], [20, -52]], { w: 1.5 }); P.line([[-20, -46], [20, -46]], { w: 1.5 }); for (let i = -7; i < 7; i++) P.line([[i * 2.6, -51, 1], [i * 2.6 + 1.3, -47.4, 1], [i * 2.6 + 2.6, -51, 1]], { w: 1 }); P.ticks([[-7, -42, -9.4, -7], [-2, -42, -2.6, -6], [4, -42, 5, -6], [9, -42, 11.6, -8]], 1.3, .7); if (o.hem !== false) { P.wash(box(-20, -11, 40, 3.4), q); P.line([[-20, -11], [20, -11]], { w: 1.3 }); P.line([[-20, -7.6], [20, -7.6]], { w: 1.3 }); } }); if (m) { for (const d of [-1, 1]) { P.shape([[3 * d, -76], [13 * d, -75], [18 * d, -58], [19 * d, -34], [12 * d, -30], [9.6 * d, -50], [6 * d, -62]], { fill: m, w: 2.2 }); P.ticks([[13 * d, -66, 15 * d, -36], [10 * d, -66, 13 * d, -48]], 1.2, .7); } } P.line([[-7, -65.6], [7, -63.4]], { w: 1.8 }); P.shape(ell(8.6, -63.2, 2.4), { fill: '#c9cbc8', w: 1.5 }); } else P.cloth(T, o.cloth, o);
    if (m && !wo && o.knot !== false) { P.shape([[-13 * w, -75], [-5, -77], [3, -70], [7, -66], [3, -63], [-3, -66], [-12 * w, -69]], { fill: m, w: 2 }); P.shape([[13 * w, -75], [6, -77], [4, -71], [6, -66], [12 * w, -70]], { fill: m, w: 2 }); P.shape(ell(4.6, -67, 2.6, 2.3, 7), { fill: m, w: 1.8 }); P.line([[5, -65], [8, -58], [5.6, -55]], { w: 1.7 }); P.line([[4, -65], [3.4, -58.6]], { w: 1.7 }); }
    if (o.pect) { P.shape(ell(0, -60, 6.6), { fill: o.pect, w: 2 }); P.line(ell(0, -60, 4.4), { closed: true, w: 1.1 }); }
    if (o.bag) { P.line([[-11, -74], [0, -60], [12, -46]], { w: 2.2 }); P.shape(box(8, -47, 11, 11), { fill: o.bag, w: 1.8 }); P.ticks([[10, -36, 10, -32], [13, -36, 13, -32], [16, -36, 16, -32]], 1.3); }
    P.head(o.hx || 0, -87.5 + (o.hy || 0), o.hs || .98, { kind: wo ? 'woman' : 'inca', skin: sk, ...o, ...(o.head || {}) });
    if (!o.R?.back) P.armx(o.R, 1, o, sk); if (!o.L?.back) P.armx(o.L, -1, o, sk);
  }, fx); return this;
};
K.armx = function (a, d, o, sk) { if (a === null) return; a = { x: 14 * d, y: -41, h: 'palm', ...(a || { a: Math.PI / 2 + .12 * d, y: -40, x: 19.5 * d, h: 'palm' }) }; const S = [(o.sh ?? 13) * d * (o.wide || 1), -70]; if (a.hold && !a.over) a.hold(this, a.x, a.y); this.arm(S[0], S[1], a.x, a.y, { h: a.h, a: a.a, b: a.b, skin: sk, sl: o.sl, cuff: a.cuff ?? o.cuff, bands: o.sb, hs: a.hs, e: a.e }); if (a.hold && a.over) a.hold(this, a.x, a.y); };
/** A Spaniard standing. coat: 'quilt' | 'sayo' | 'mail'. o.c sayo colour, o.hose, o.hat, o.cape, o.sword */
K.span = function (x, y, s, o = {}) {
  this.at(x, y, s, P => {
    const c = o.c || C.indigo, hose = o.hose || C.brick, q = o.coat; if (s < 2.2) P.pw *= .82; const sk = o.skin === undefined ? '#e9bfa6' : o.skin;
    if (o.cape) { P.shape([[-12, -74], [-21, -54], [-23, -32], [-10, -30], [10, -30], [23, -32], [21, -54], [12, -74]], { fill: o.cape, w: 2.3 }); P.ticks([[-18, -56, -20, -34], [18, -56, 20, -34]], 1.3); }
    if (o.sword !== false) { P.at(-10, -42, 1, g => { g.shape([[-.9, 0], [-1, -26], [0, -33], [1, -26], [.9, 0]], { fill: C.silver, fa: .64, w: 1.6 }); g.line([[-5, 0], [5, 0]], { w: 2.4 }); g.line([[0, 0], [0, 6]], { w: 3 }); g.shape(ell(0, 7.2, 1.5), { w: 1.5, fill: C.silver }); }, 1, Math.PI + .5); }
    for (const d of [-1, 1]) { P.limb([5.4 * d, -38], [6.6 * d, -21], [5.8 * d, -4], 6, 4.4, 2.7, { fill: hose }); P.shape([[5.8 * d - 3, -9, 1], [5.8 * d - 3.2, 0, 1], [5.8 * d + 8 * d, .4], [5.8 * d + 8.6 * d, -2], [5.8 * d + 3, -5], [5.8 * d + 3, -9, 1]], { fill: o.boot || C.dark, w: 2 }); P.ticks([[5.6 * d - 4, -24, 5.6 * d + 4, -23.4], [5.6 * d - 4, -25.4, 5.6 * d + 4, -25]], 1.3); }
    P.shape([[-3.6, -80], [-3.8, -73], [3.8, -73], [3.6, -80]], { fill: sk, fa: .64, w: 1.9 });
    const T = o.long ? [[-4, -76, 1], [-13, -74], [-14, -66], [-11, -52], [-15, -30], [-17, -8, 1], [0, -6.6], [17, -8, 1], [15, -30], [11, -52], [14, -66], [13, -74], [4, -76, 1], [0, -73]] : [[-4, -76, 1], [-13, -74], [-14.4, -66], [-11.4, -51], [-15.6, -33, 1], [0, -31], [15.6, -33, 1], [11.4, -51], [14.4, -66], [13, -74], [4, -76, 1], [0, -73]];
    P.shape(T, { fill: q === 'quilt' ? '#efe4c6' : q === 'mail' ? '#8f9399' : c, w: 2.4 });
    P.clipTo(T, () => { if (q === 'quilt') { for (let i = -8; i < 9; i++) P.ticks([[i * 4, -80, i * 4 + 22, -28], [i * 4, -80, i * 4 - 22, -28]], 1.05, .62); } else if (q === 'mail') { for (let j = 0; j < 14; j++) P.line(Array.from({ length: 18 }, (_, i) => [-18 + i * 2.1, -76 + j * 3.4 + (i & 1) * 1.1]), { w: 1, a: .7 }); } else { P.line([[0, -74], [.4, -52]], { w: 1.6 }); for (let i = 0; i < 6; i++) P.dot(1.8, -71 + i * 3.4, .6); P.ticks([[-7, -49, -9.6, -33], [-3, -49, -3.8, -32], [3, -49, 3.8, -32], [7.4, -49, 9.8, -33], [-10, -66, -8, -56], [10, -66, 8, -56]].map(l => o.long ? [l[0], l[1], l[2] * 1.1, l[1] === -49 ? -10 : l[3]] : l), 1.3, .75); } });
    P.shape([[-11.8, -53.4], [0, -51.6], [11.8, -53.4], [11.8, -50.6], [0, -48.8], [-11.8, -50.6]], { fill: C.umber, w: 1.7 }); P.shape(box(-2, -53, 4, 4.4), { w: 1.4, fill: C.orp });
    P.shape([[-6.6, -77.6], [0, -75], [6.6, -77.6], [5.4, -74], [0, -71.4], [-5.4, -74]], { fill: '#f6f1e4', w: 1.6 });
    if (o.cross) P.shape(pol([[-1, -68], [1, -68], [1, -64.6], [4, -64.6], [4, -62.8], [1, -62.8], [1, -56], [-1, -56], [-1, -62.8], [-4, -62.8], [-4, -64.6], [-1, -64.6]]), { fill: C.verm, w: 1.3 });
    const oo = { ...o, sl: o.sl === undefined ? (q === 'quilt' ? '#efe4c6' : q === 'mail' ? '#8f9399' : c) : o.sl, sh: 13 };
    if (o.R?.back) P.armx(o.R, 1, oo, sk); if (o.L?.back) P.armx(o.L, -1, oo, sk);
    P.head(o.hx || 0, -88 + (o.hy || 0), .94, { kind: 'spaniard', skin: sk, hair: o.hair || C.dark, ...o, ...(o.head || {}) });
    if (!o.R?.back) P.armx(o.R, 1, oo, sk); if (!o.L?.back) P.armx(o.L, -1, oo, sk);
  }, o.fx || 1); return this;
};
/** Dominican: white habit, black cappa */
K.friar = function (x, y, s, o = {}) {
  this.at(x, y, s, P => {
    const sk = '#e9bfa6', B = o.c || '#2a2624'; if (s < 2.2) P.pw *= .82; P.shape([[-13, -75], [-20, -50], [-22, -3, 1], [22, -3, 1], [20, -50], [13, -75]], { fill: B, fa: .86, w: 2.4 });
    for (const d of [-1, 1]) P.shape([[3 * d, -4], [4 * d, 0], [10 * d, 0], [10 * d, -3]], { w: 1.8, fill: C.umber });
    const T = [[-5, -75], [-9, -60], [-10, -3, 1], [0, -2], [10, -3, 1], [9, -60], [5, -75]]; P.shape(T, { fill: o.habit || '#f8f4e8', w: 2.2 }); P.ticks([[-4, -58, -5.4, -6], [4, -58, 5.6, -6], [0, -54, 0, -5]], 1.2, .6); P.line([[-9.4, -50], [0, -48.6], [9.4, -50]], { w: 2.2 }); P.line([[3, -49], [4, -24], [3.4, -22]], { w: 1.4 }); for (let i = 0; i < 6; i++) P.dot(3.4 + i * .1, -46 + i * 3.6, .8);
    P.shape([[-11, -76], [-6, -79], [0, -76.6], [6, -79], [11, -76], [8, -69], [0, -65], [-8, -69]], { fill: B, fa: .86, w: 2 });
    const oo = { sl: '#f4efe2', sb: false, sh: 12 }; if (o.R?.back) P.armx(o.R, 1, oo, sk); P.head(0, -88, .94, { kind: 'friar', skin: sk, hair: C.dark, ...o, ...(o.head || {}) }); if (!o.R?.back) P.armx(o.R, 1, oo, sk); P.armx(o.L, -1, oo, sk);
  }, o.fx || 1); return this;
};
/** seated lord, frontal, on the low stool */
K.seated = function (x, y, s, o = {}) {
  this.at(x, y, s, P => {
    const sk = o.skin === undefined ? C.skin : o.skin, m = o.m || C.plum, c = o.c || C.crim; P.shape(pol([[-15, -18], [15, -18], [12.6, -13], [12.6, -4], [17, 0], [-17, 0], [-12.6, -4], [-12.6, -13]]), { fill: o.stool || C.brick, w: 2.2 });
    P.shape([[-13, -66], [-21, -48], [-26, -14], [-20, -8], [20, -8], [26, -14], [21, -48], [13, -66]], { fill: m, w: 2.4 }); P.ticks([[-20, -42, -23, -14], [20, -42, 23, -14], [-22, -34, -24, -14], [22, -34, 24, -14]], 1.3, .7);
    for (const d of [-1, 1]) { P.limb([8 * d, -14], [8 * d, -9], [7.4 * d, -4], 4.4, 3.6, 2.4, { fill: sk, fa: .64 }); P.sandal(7.4 * d, 0, d, sk); }
    const T = [[-4.4, -68, 1], [-12.6, -66], [-15.4, -62, 1], [-15, -42], [-18.6, -30], [-18, -12, 1], [0, -10], [18, -12, 1], [18.6, -30], [15, -42], [15.4, -62, 1], [12.6, -66], [4.4, -68, 1], [0, -64]];
    P.shape(T, { fill: c, w: 2.4 }); P.at(0, 9, 1, q => q.cloth(T.map(p => [p[0], p[1] - 9, p[2]]), o.cloth || 'king', o)); P.line([[-17.6, -29], [-9, -31.6], [0, -29], [9, -31.6], [17.6, -29]], { w: 1.6 });
    P.shape([[-3.6, -72], [-3.6, -65], [3.6, -65], [3.6, -72]], { fill: sk, fa: .64, w: 1.9 }); if (o.collar) { P.line([[-9, -66], [0, -58], [9, -66]], { w: 1.6 }); for (const [a, b] of [[-7, -63.6], [-3.6, -60.4], [0, -58.6], [3.6, -60.4], [7, -63.6]]) P.shape(box(a - 1.5, b - 1.2, 3, 3), { fill: C.verd, w: 1.2 }); }
    const A = { sh: 13 }; P.at(0, 9, 1, q => { q.head(0, -87.5, 1, { kind: 'inca', hat: 'king', spool: C.orp, skin: sk, ...o, ...(o.head || {}) }); q.armx(o.L || { x: -17, y: -43, h: 'hold', a: 1.3 }, -1, A, sk); q.armx(o.R || { x: 17, y: -43, h: 'hold', a: 1.8 }, 1, A, sk); });
  }, o.fx || 1); return this;
};
/** kneeling in profile, facing +x. kind 'spaniard' or 'inca' or 'friar' or 'woman' */
K.kneel = function (x, y, s, o = {}) {
  this.at(x, y, s, P => {
    const eu = ['spaniard', 'friar'].includes(o.kind), sk = o.skin === undefined ? (eu ? '#e9bfa6' : C.skin) : o.skin, c = o.c || (eu ? C.indigo : C.crim), low = o.hose || (eu ? C.brick : sk);
    if (o.kind !== 'woman' && o.kind !== 'friar') { P.limb([-1, -24], [-4, -4.4], [-25, -3.6], 7, 4.6, 2.6, { fill: low, fa: eu ? .9 : .5 }); P.shape([[-24, -7], [-31, -5], [-31, .6], [-27, .8], [-23, -1]], { fill: eu ? C.dark : sk, w: 2 }); P.limb([2, -24], [9, -4.6], [-15, -3], 7, 4.8, 2.6, { fill: low, fa: eu ? .9 : .5 }); P.shape([[-14, -6.4], [-21, -4], [-20.6, .8], [-15, .8], [-13, -.6]], { fill: eu ? C.dark : sk, w: 2 }); }
    if (o.m) P.shape([[-5, -54], [-13, -40], [-17, -12], [-8, -9], [4, -14], [6, -50]], { fill: o.m, w: 2.2 });
    const T = o.kind === 'friar' || o.kind === 'woman' ? [[-3, -56], [-9, -50], [-12, -30], [-25, -4, 1], [-8, -.4], [12, -.8, 1], [12, -12], [9, -28], [9, -46], [5, -55]] : [[-3, -56], [-9, -50], [-9.6, -34], [-15, -15, 1], [0, -12], [11, -14, 1], [9, -32], [9.6, -46], [5, -55]];
    P.shape(T, { fill: c, w: 2.4 }); P.clipTo(T, () => { if (!eu && o.cloth !== null) { P.scrape(box(-20, -32, 40, 5)); P.wash(box(-20, -32, 40, 5), o.c2 || C.orp); P.line([[-20, -32], [20, -32]], { w: 1.4 }); P.line([[-20, -27], [20, -27]], { w: 1.4 }); } P.ticks([[-3, -26, -6, -15], [3, -26, 3.4, -14], [-6, -48, -5, -36]], 1.3, .7); if (o.quilt) for (let i = -8; i < 9; i++) P.ticks([[i * 4, -60, i * 4 + 20, -10], [i * 4, -60, i * 4 - 20, -10]], 1, .6); }); if (o.kind === 'spaniard') P.line([[-9.4, -35], [0, -33.4], [9.4, -35]], { w: 3 }); P.line(T, { closed: true, w: 2.3 });
    P.shape([[-2, -59], [-3, -54], [4, -53], [4.4, -59]], { fill: sk, fa: .64, w: 1.8 }); if (o.kind === 'spaniard') P.shape([[-5, -57], [1, -54], [7, -56.6], [6, -53.6], [0, -51.6], [-5, -54]], { fill: '#f6f1e4', w: 1.5 });
    const ar = (a, d) => { if (a === null) return; a = a || { x: 20, y: -40 + d, h: 'palm' }; if (a.hold && !a.over) a.hold(P, a.x, a.y); P.arm(1, -49, a.x, a.y, { h: a.h, a: a.a, b: a.b, skin: sk, sl: eu ? (o.sl || c) : null, bands: o.kind !== 'friar' }); if (a.hold && a.over) a.hold(P, a.x, a.y); };
    ar(o.B, 2); P.head(1.5, -68 + (o.hy || 0), .94, { kind: o.kind || 'inca', prof: 1, skin: sk, hair: eu ? C.dark : C.hair, ...o, ...(o.head || {}) }); ar(o.A, 0);
  }, o.fx || 1); return this;
};
/** the front row, then scallops: an army in forty strokes */
K.crowd = function (x0, x1, y, rows, o = {}) {
  const P = this, r0 = o.r || 20; let r = r0, yy = y; const R = []; for (let i = 0; i < rows; i++) { R.push([yy, r]); yy -= r * 1.12; r *= o.sh || .9; } R.reverse(); const kinds = o.kinds || [null];
  for (const [yr, q] of R) { const n = Math.ceil((x1 - x0) / (q * 1.72)); for (let i = 0; i <= n; i++) { const x = x0 + (i + (yr % 2 > 1 ? .5 : 0)) * q * 1.72 + P.rr(-1, 1); if (o.skip?.(x, yr)) continue; if (o.spear && P.r() < o.spear) { const l = q * P.rr(2.6, 4.2); P.line([[x + q * .5, yr], [x + q * .5 + P.rr(-3, 3), yr - l]], { w: 1.6 }); P.shape([[x + q * .5 - 2.4, yr - l], [x + q * .5, yr - l - q * .6], [x + q * .5 + 2.4, yr - l]], { w: 1.2, fill: o.tip || C.silver }); } P.shape([[x - q * .9, yr + q * .7], [x - q * .92, yr - q * .2], [x, yr - q], [x + q * .92, yr - q * .2], [x + q * .9, yr + q * .7]], { fill: o.nofill ? null : P.pick(o.cols || [C.hair, C.hair, C.dark]), fa: .85, w: 1.7 }); if (q > 11 && !o.back) { P.shape([[x - q * .52, yr + q * .7], [x - q * .56, yr - q * .2], [x + q * .56, yr - q * .2], [x + q * .52, yr + q * .7]], { fill: o.nofill ? null : C.skin, fa: .64, w: 1.2 }); P.dot(x - q * .24, yr + q * .14, 1.6); P.dot(x + q * .24, yr + q * .14, 1.6); P.ticks([[x - q * .14, yr + q * .44, x + q * .14, yr + q * .44]], 1.1); if (o.band) P.ticks([[x - q * .8, yr - q * .34, x + q * .8, yr - q * .34]], 3, .9, P.pick(o.band)); } } }
};
/** a body laid out flat, head at the viewer's right. Same parts; the axis has gone over */
K.lying = function (x, y, s, o = {}) { this.at(x, y, 1, P => P.inca(0, 0, s, o), 1, Math.PI / 2); };
