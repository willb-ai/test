// Furniture of Spanish sacred space shared by every church in churches*.js: altars, retablos, candlesticks, crosses, bells, doors, dressed images, light shafts. Owner: churches.
// Every part draws into a Kit at the Kit's current transform. `out` = the thing stands under the open sky (scanned-library materials lit by the sun) instead of inside a RoomLight.
import * as THREE from 'three';
import { U } from '../render/materials.js';
import { G } from '../core/ctx.js';
import { Kit, C, lerp, clamp, rng, STRIP, PICS } from './churches_kit.js';
const PI = Math.PI, S = Math.sin, K = Math.cos;
const OUTK = { orn: 'gold_o', silver: 'silver_o', iwood: 'wood', iplank: 'plank', paintwood: 'wood', linen: 'cloth_o', wax: 'plaster', lime: 'plaster', istone: 'sandstone', iadobe: 'adobe', dark: 'wood', floor: 'flag', canvases: 'pcanvas', panels: 'ppanel', cloth: 'pcloth', motif: 'pmotif', wall: 'pwall', roads: 'proads', ceil: 'pceil', mirror: 'silver_o' };
export const key = (k, out) => out ? OUTK[k] || k : k;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** polygon that must look at the point `ref` (or away from it): winding is fixed here, so callers never think about it */
export function F(k, kk, P, ref, c, uv, away = false) {
  const n = crs(sub(P[1], P[0]), sub(P[P.length - 1], P[0])), m = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length, a[2] + p[2] / P.length], [0, 0, 0]), d = n[0] * (ref[0] - m[0]) + n[1] * (ref[1] - m[1]) + n[2] * (ref[2] - m[2]);
  if ((d < 0) !== away) { P = P.slice().reverse(); if (Array.isArray(uv)) uv = uv.slice().reverse(); } k.face(kk, P, c, uv);
}
/** splayed opening through a wall: inner rect a (4 pts) to outer rect b (4 pts, same order) */
export function splay(k, kk, a, b, c) { const m = a.concat(b).reduce((s, p) => [s[0] + p[0] / 8, s[1] + p[1] / 8, s[2] + p[2] / 8], [0, 0, 0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F(k, kk, [a[i], a[j], b[j], b[i]], m, c); } }

// ---------------------------------------------------------------- small things
const STICK = [[.085, 0], [.09, .02], [.05, .05], [.028, .09], [.045, .13], [.024, .17], [.02, .42], [.04, .46], [.022, .5], [.02, .78], [.06, .82], [.075, .84], [.03, .86]];
/** altar candlestick with a lit wax candle. h overall height of the stick */
export function candlestick(k, x, y, z, h = .6, { out = false, lit = true, metal = 'silver', wax = .32 } = {}) {
  const s = h / .86; k.lathe(key(metal, out), STICK.map(p => [p[0] * s * (h > 1 ? .8 : 1), p[1] * s]), x, y, z, out ? C(metal === 'orn' ? '#e8b84a' : '#d8d8d2') : [1, 1, 1], { seg: 8, strip: 'plain' });
  k.lathe(key('wax', out), [[.017 * Math.max(1, s * .7), h], [.016 * Math.max(1, s * .7), h + wax], [.004, h + wax + .006]], x, y, z, p => out ? C('#f4ead0') : [lerp(.25, 1, clamp((p[1] - h) / wax)), .93, .80], { seg: 6 }); if (lit) k.candle(x, y + h + wax + .05, z, .075);
}
/** Latin cross of squared timber or stone */
export function cross(k, kk, x, y, z, h, c, { t = null, arm = .62, at = .72, ry = 0 } = {}) { t ??= h * .075; k.at(x, y, z, ry, q => { q.box(kk, t, h, t, 0, 0, 0, c, { b: t * .12 }); q.box(kk, h * arm, t, t * .96, 0, h * at, 0, c, { b: t * .12 }); }); }
/** bell hanging from a timber yoke; mouth radius r, top of yoke at y */
export function bell(k, x, y, z, r = .34, { ry = 0, swing = 0 } = {}) {
  k.at(x, y, z, [swing, ry, 0], q => { q.box('wood', r * 2.5, r * .42, r * .5, 0, -r * .42, 0, C('#5a3a22'), { b: .02 }); q.lathe('bronze', [[r, -r * 2.5], [r * .97, -r * 2.42], [r * .8, -r * 2.2], [r * .62, -r * 1.7], [r * .55, -r * 1.1], [r * .5, -r * .7], [r * .36, -r * .5], [r * .12, -r * .44]], 0, 0, 0, C('#7d6a3a'), { seg: 14 }); q.lathe('iron', [[.001, -r * 2.75], [r * .16, -r * 2.62], [r * .16, -r * 2.45], [r * .03, -r * 2.3], [r * .03, -r * .6]], 0, 0, 0, C('#2a2622'), { seg: 6 }); });
}
/** pair of plank door leaves in an opening w x h at local z=0, hinged on the jambs and swung by `open` radians toward -z */
export function doors(k, w, h, { out = true, open = 1.15, c = C('#4a2f1c'), arch = 0 } = {}) {
  const kk = out ? 'plank' : 'iplank', fe = out ? 'iron' : 'dark'; for (const s of [-1, 1]) k.at(s * w / 2, 0, 0, s * open, q => { const lw = w / 2 - .01; q.box(kk, lw, h, .07, -s * lw / 2, 0, -.035, c); for (const y of [.12, h * .36, h * .64, h - .2]) q.box(kk, lw, .13, .05, -s * lw / 2, y, .025, [c[0] * .8, c[1] * .8, c[2] * .8]); for (let i = 0; i < 3; i++) for (const y of [.185, h * .36 + .065, h * .64 + .065, h - .135]) q.lathe(fe, [[.035, 0], [.02, .025], [.001, .035]], -s * lw * (.2 + i * .3), y, .05, C('#2a2420'), { seg: 6 }); });
}
/** a length of cloth hanging from a pole between two points, with deep soft folds. c colour fn(u,v) or rgb; atlas picture name optional */
export function hanging(k, kk, a, b, drop, c, { folds = 7, depth = .12, sag = .12, pic = null, nu = 28, nv = 8, flip = false } = {}) {
  const P = pic && PICS[pic], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; k.grid(kk, nu, nv, (u, v) => { const f = S(u * folds * 2 * PI) * depth * (.35 + .65 * v), y = lerp(a[1], b[1], u) - S(u * PI) * sag * (1 - v) - v * drop * (1 + .04 * S(u * folds * 2 * PI + 1)); return [a[0] + dx * u + nx * f, y, a[2] + dz * u + nz * f]; }, { c, uv: P ? (u, v) => [lerp(P[1], P[3], u), lerp(P[4], P[2], v)] : null, flip });
}
/** linen-covered altar table. front toward +z. frontal 'silver' | 'cloth' | 'plain' */
export function altar(k, x, y, z, { w = 2.9, h = 1.02, d = .95, out = false, frontal = 'silver', candles = 6, cross: cr = true, lit = true, book = true } = {}) {
  k.at(x, y, z, 0, q => {
    q.box(key('iadobe', out), w, h - .04, d, 0, 0, 0, C('#b98a62'), { col: { climb: false } });
    if (frontal === 'silver') { q.at(0, 0, d / 2 + .012, 0, f => { f.face(key('silver', out), [[-w / 2, .04, 0], [w / 2, .04, 0], [w / 2, h - .1, 0], [-w / 2, h - .1, 0]], out ? C('#d8d8d2') : [1, 1, 1], [[0, STRIP.arab[0]], [w / (h - .14) * .5, STRIP.arab[0]], [w / (h - .14) * .5, STRIP.arab[1]], [0, STRIP.arab[1]]]); if (!out) f.frame(0, (h - .06) / 2, 0, w - .04, h - .18, .07, .04, 'silver', 'rope'); }); }
    else if (frontal === 'cloth') { const p = PICS.frontal; q.face(key('cloth', out), [[-w / 2, .02, d / 2 + .012], [w / 2, .02, d / 2 + .012], [w / 2, h - .05, d / 2 + .012], [-w / 2, h - .05, d / 2 + .012]], [1, 1, 1], [[p[1], p[2]], [p[3], p[2]], [p[3], p[4]], [p[1], p[4]]]); }
    // the fair linen: lies on the mensa, falls at both ends and a hand's breadth over the front
    const lin = key('linen', out), lc = C('#efe6d2'), o = .03; q.face(lin, [[-w / 2 - o, h, d / 2 + o], [w / 2 + o, h, d / 2 + o], [w / 2 + o, h, -d / 2], [-w / 2 - o, h, -d / 2]], lc); q.face(lin, [[-w / 2 - o, h - .14, d / 2 + o], [w / 2 + o, h - .14, d / 2 + o], [w / 2 + o, h, d / 2 + o], [-w / 2 - o, h, d / 2 + o]], lc);
    for (const s of [-1, 1]) q.grid(lin, 6, 3, (u, v) => [s * (w / 2 + o + .02 * S(u * 9) * v), h - v * .62, lerp(d / 2 + o, -d / 2, u) * (1 + .02 * v)], { c: lc, flip: s < 0 });
    const n = candles, st = key('silver', out); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5, xx = lerp(-w / 2 + .22, w / 2 - .22, t); if (Math.abs(xx) < .3 && cr) continue; candlestick(q, xx, h, -d / 2 + .2, .5 + .1 * Math.abs(t - .5) * 2, { out, lit }); }
    if (cr) { q.lathe(st, [[.11, 0], [.12, .02], [.05, .06], [.03, .1], [.05, .13], [.02, .16]], 0, h, -d / 2 + .2, out ? C('#d8d8d2') : [1, 1, 1], { seg: 8, strip: 'plain' }); cross(q, key('orn', out), 0, h + .16, -d / 2 + .2, .62, out ? C('#e8b84a') : [1, 1, 1], { t: .04 }); }
    if (book) q.at(.55, h, .12, [-.5, .25, 0], b => { b.box(key('iwood', out), .36, .03, .3, 0, .0, 0, C('#3a2416')); b.box(key('linen', out), .34, .05, .27, 0, .03, 0, C('#e8dcc0')); });
    q.mark('altar', 0, 0, d / 2 + .9, { yaw: PI });
  });
}
/** image for dressing: a carved head and hands (bust photographed from life-size polychrome wood) above a stiff bell of real velvet and brocade on a processional base */
export function dressedImage(k, x, y, z, { h = 1.75, bust = 's_dolorosa', cloth = 'velvet', out = false, c = [1, 1, 1], halo = true } = {}) {
  const P = PICS[cloth], bh = h * .5, kk = key('cloth', out), g = key('orn', out), gc = out ? C('#e8b84a') : [1, 1, 1];
  k.at(x, y, z, 0, q => {
    q.box(g, h * .62, .16, h * .5, 0, 0, 0, gc, { strip: 'rinceau', b: .02 });
    // mantle: a stiff cone falling in organ-pipe folds, open in front over a brocade skirt
    q.grid(kk, 40, 8, (u, v) => { const a = (u - .5) * 2 * PI * .96, f = 1 + .07 * S(a * 9) * v, r = lerp(.13, .46, Math.pow(v, .8)) * h * .62 * f; return [S(a) * r, .16 + bh * 1.08 * (1 - v), K(a) * r * .8 - .02]; }, { c, uv: (u, v) => [lerp(P[1], P[3], u), lerp(P[4], P[2], v * .98)] });
    q.saint(bust, 0, .16 + bh * .98, .0, h * .5, .2, out ? 'p' : '');
    if (halo) { const R = h * .2, cy = .16 + bh * .98 + h * .42; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, r1 = R * (i % 2 ? 1.5 : 1.15); q.face(g, [[S(a - .06) * R * .72, cy + K(a - .06) * R * .72, -.1], [S(a + .06) * R * .72, cy + K(a + .06) * R * .72, -.1], [S(a) * r1, cy + K(a) * r1, -.1]].reverse(), gc, [[.1, .95], [.2, .95], [.15, .97]]); } }
  });
}

// ---------------------------------------------------------------- retablo
/** Gilded altarpiece. Stands on y with its back on local z=0 and faces +z.
 *  w,h overall; rows (cuerpos) x 3 or 5 calles; cells: rows of names, bottom row first, each 's:<saint>' (niche with a statue), 'p:<picture>' (panel painting), 'r:<relief>' or ''.
 *  mirrors: small looking-glasses set in the gold as the Andean workshops loved them. */
export function retablo(k, x, y, z, { w = 7.2, h = 8, cells, ry = 0, mirrors = true, out = false, depth = .55, banco = ['p:p_pred1', 'p:p_pred2'], crest = true, tabernacle = true } = {}) {
  const O = key('orn', out), gc = out ? C('#e8b84a') : [1, 1, 1], dk = out ? C('#7a4a1e') : [.62, .56, .5], rows = cells.length, nc = cells[0].length, bh = Math.min(.95, h * .11), top = crest ? h * .1 : 0, rh = (h - bh - top) / rows, cw = nc === 1 ? [1] : nc === 3 ? [.29, .42, .29] : [.17, .2, .26, .2, .17], mir = [];
  k.at(x, y, z, ry, q => {
    q.box(O, w, bh, depth, 0, 0, depth / 2, gc, { strip: 'rinceau', b: .02 }); q.box(O, w + .16, .1, depth + .12, 0, bh - .1, depth / 2, gc, { strip: 'egg' });
    banco.forEach((b, i) => { if (!b) return; const n = b.slice(2), bx = (i ? 1 : -1) * w * .3; const ph = bh - .3, pw = Math.min(w * .3, ph * PICS[n][5]); q.pic(n, bx, bh / 2 - .03, depth + .012, pw, ph, out ? 'p' : ''); q.frame(bx, bh / 2 - .03, depth + .012, pw, ph, .06, .04, O, 'rope', gc); });
    q.face(O, [[-w / 2, bh, .06], [w / 2, bh, .06], [w / 2, h - top, .06], [-w / 2, h - top, .06]], dk, [[0, STRIP.arab[0]], [w / 2.2, STRIP.arab[0]], [w / 2.2, STRIP.arab[1]], [0, STRIP.arab[1]]]);
    for (const s of [-1, 1]) q.box(O, .12, h - top - bh, depth * .7, s * (w / 2 - .06), bh, depth * .35, dk, { strip: 'arab' });
    for (let r = 0; r < rows; r++) {
      const y0 = bh + r * rh, eh = .26, ch = rh - eh; let xa = -w / 2;
      // entablature: frieze, egg-and-dart cornice breaking forward over the columns
      q.box(O, w + .06, eh * .55, depth * .8, 0, y0 + ch, depth * .4, gc, { strip: 'rinceau' }); q.box(O, w + .22, eh * .45, depth + .1, 0, y0 + ch + eh * .55, depth / 2, gc, { strip: 'egg', b: .015 });
      for (let i = 0; i <= nc; i++) {
        const cx = xa; // column on the line between calles
        const cr = Math.min(.15, w * .02) * (1 - r * .08), sh = ch - .34; q.box(O, cr * 2.9, .2, cr * 2.9, cx, y0, depth - cr * .6, gc, { strip: 'egg', b: .02 }); q.lathe(O, [[cr * 1.25, 0], [cr * 1.3, .03], [cr, .07], [cr, sh * .33], [cr * 1.12, sh * .345], [cr * .92, sh * .36], [cr * .8, sh - .12], [cr * 1.05, sh - .1], [cr * .85, sh - .07], [cr * 1.35, sh - .01], [cr * 1.4, sh]], cx, y0 + .2, depth - cr * .6, gc, { seg: 10, strip: 'arab', rep: 2 }); q.box(O, cr * 3, .14, cr * 3, cx, y0 + ch - .14, depth - cr * .6, gc, { strip: 'egg', b: .02 });
        if (mirrors && !out) mir.push([cx, y0 + .1, depth + cr * .9 + .004, .07]);
        if (i === nc) break; const wc = cw[i] * w, mx = xa + wc / 2, it = cells[r][i] || '', kind = it[0], name = it.slice(2), ow = wc - cr * 3.4, oh = ch - .5, oy = y0 + .26; xa += wc;
        if (kind === 's') { // shell-headed niche lined in red and gold, the figure standing free in it
          const nw = ow * .86, sp = oy + oh - nw / 2, nd = depth * .62; q.archPlate(O, mx - ow / 2, mx + ow / 2, oy - .06, oy + oh + .06, mx, nw, sp, { z: depth * .72, c: gc, uv: (a, b) => [a * .45, lerp(STRIP.arab[0], STRIP.arab[1], clamp((b - oy) / (oh + .1)))], below: true }); q.at(0, 0, depth * .72, 0, f => f.reveal(O, mx, nw, oy, sp, -nd, 0, { c: dk, uv: (L, t) => [L * .5, lerp(STRIP.rinceau[0], STRIP.rinceau[1], t)] }));
          q.face(O, [[mx - nw / 2, oy, depth * .72 - nd], [mx + nw / 2, oy, depth * .72 - nd], [mx + nw / 2, oy + oh, depth * .72 - nd], [mx - nw / 2, oy + oh, depth * .72 - nd]], [dk[0] * .8, dk[1] * .7, dk[2] * .7], [[0, STRIP.arab[0]], [nw * .6, STRIP.arab[0]], [nw * .6, STRIP.arab[1]], [0, STRIP.arab[1]]]); q.box(O, nw, .07, nd, mx, oy - .06, depth * .72 - nd / 2, gc, { strip: 'rope' });
          const a = PICS[name][5], fh = Math.min(oh * .93, nw * .98 / a); q.saint(name, mx, oy + .01, depth * .72 - nd * .72, fh, .24, out ? 'p' : ''); q.mold(O, q.arc(mx, nw, sp, 0, 14), [[-.005, 0, STRIP.rope[0]], [.05, .05, STRIP.rope[1]], [.1, 0, STRIP.rope[0]]], gc, { closed: false, z: depth * .72, us: 1.5 });
          if (mirrors && !out) { mir.push([mx, oy + oh + .0, depth * .72 + .03, Math.min(.12, nw * .09)]); }
        } else if (kind === 'p' || kind === 'r') { const a = PICS[name][5]; let pw = ow, ph = pw / a; if (ph > oh) { ph = oh; pw = Math.min(ow, ph * a * 1.0); } const py = oy + oh / 2; if (kind === 'r') q.saint(name, mx, py - ph / 2, depth * .5, ph, .1, out ? 'p' : ''); else q.pic(name, mx, py, depth * .5, pw, ph, out ? 'p' : ''); q.frame(mx, py, depth * .5, pw, ph, .13, .09, O, 'rinceau', gc); }
        else if (kind === 't' && tabernacle) { // tabernacle and the silver door, six more candles
          const tw = Math.min(ow, 1.1), th = Math.min(oh * .7, 1.5), sv = key('silver', out), sc = out ? C('#d8d8d2') : [1, 1, 1]; q.box(O, tw, th, depth * .9, mx, oy - .06, depth * .75, gc, { strip: 'arab', b: .02 }); q.face(sv, [[mx - tw * .3, oy + .08, depth * 1.2 + .005], [mx + tw * .3, oy + .08, depth * 1.2 + .005], [mx + tw * .3, oy + th * .8, depth * 1.2 + .005], [mx - tw * .3, oy + th * .8, depth * 1.2 + .005]], sc, [[.05, STRIP.arab[0]], [.45, STRIP.arab[0]], [.45, STRIP.arab[1]], [.05, STRIP.arab[1]]]); q.lathe(O, [[tw * .56, 0], [tw * .5, .08], [tw * .3, .2], [tw * .1, .3], [.03, .4]], mx, oy - .06 + th, depth * .75, gc, { seg: 12, strip: 'rinceau' }); cross(q, O, mx, oy - .06 + th + .4, depth * .75, .36, gc, { t: .03 }); }
      }
    }
    if (crest) { // attic: broken curved pediment, urns, and the whole thing dissolving into scrolls against the dark
      const y0 = h - top, R = w * .2; q.mold(O, q.arc(0, w * .42, y0, 0, 18).map(p => [p[0], y0 + (p[1] - y0) * (top / (w * .21))]), [[-.02, .05, STRIP.egg[0]], [.1, .16, STRIP.egg[1]], [.16, .05, STRIP.rope[0]], [.2, .05, STRIP.rope[1]]], gc, { closed: false, z: depth * .5, us: 1.2 });
      for (const s of [-1, 1]) { q.tube(O, Array.from({ length: 14 }, (_, i) => { const t = i / 13, a = t * 3.6 * PI, r = R * .3 * (1 - t * .78); return [s * (w * .36 + K(a) * r), y0 + R * .32 + S(a) * r, depth * .5]; }), t => .07 * (1 - t * .6), gc, { seg: 6, strip: 'rope', rep: 2 }); q.lathe(O, [[.1, 0], [.16, .1], [.19, .24], [.1, .34], [.06, .4], [.1, .44], [.02, .58]], s * (w / 2 - .12), y0, depth * .6, gc, { seg: 8, strip: 'rinceau' }); }
    }
    for (const [mx, my, mz, r] of mir) { const P = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * PI + PI / 8; return [mx + K(a) * r, my + S(a) * r * 1.25, mz]; }); q.face('mirror', P, [1, 1, 1]); }
    q.col({ x: 0, y: 0, z: depth / 2, w, h, d: depth + .1, climb: false });
  });
}

// ---------------------------------------------------------------- light in dusty air
// Each beam is a sheared prism from the window to the floor. The fragment shader integrates lit dust along the view ray inside it, so it has real thickness from any angle, also from within.
const SV = `attribute vec3 aC, aN, aR, aU; attribute vec4 aQ; uniform vec4 uD[6]; uniform float uFloor; varying vec3 vL, vC, vRa, vRb, vNn; varying vec3 vK;
void main(){ int i=int(aQ.x+.5); vec3 d=uD[i].xyz; float dn=max(dot(d,aN),.08); float s=max(0.,aQ.y*min((position.y-uFloor)/max(.05,-d.y),aQ.z/dn)); vec3 p=position+d*s; vRa=aR-aN*(dot(d,aR)/dn); vRb=aU-aN*(dot(d,aU)/dn); vC=aC; vNn=aN; vK=vec3(uD[i].w,aQ.z,dn); vL=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const SF = `uniform float uTime, uFloor; uniform vec3 uC, uCamL; varying vec3 vL, vC, vRa, vRb, vNn; varying vec3 vK;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void slab(float f0,float f1,inout float a,inout float b){ float i=1./(abs(f1)<1e-5?1e-5:f1); float x=(-1.-f0)*i, y=(1.-f0)*i; a=max(a,min(x,y)); b=min(b,max(x,y)); }
void half_(float f0,float f1,inout float a,inout float b){ if(abs(f1)<1e-5){ if(f0<0.) b=-1.; return; } float t=-f0/f1; if(f1>0.) a=max(a,t); else b=min(b,t); }
void main(){ vec3 o=uCamL, d=vL-o; float tF=length(d); d/=tF; float a=0., b=tF; vec3 oc=o-vC; float fa0=dot(oc,vRa), fa1=dot(d,vRa), fb0=dot(oc,vRb), fb1=dot(d,vRb), g0=dot(oc,vNn), g1=dot(d,vNn);
  slab(fa0,fa1,a,b); slab(fb0,fb1,a,b); half_(g0,g1,a,b); half_(vK.y-g0,-g1,a,b); half_(o.y-uFloor,d.y,a,b); if(b<=a) discard; float acc=0., dt=(b-a)/6.;
  for(int j=0;j<6;j++){ float t=a+dt*(float(j)+.5+.4*(h(gl_FragCoord.xy+float(j))-.5)); float qa=fa0+fa1*t, qb=fb0+fb1*t, s=(g0+g1*t)/vK.z; vec3 p=o+d*t; float w=(1.-smoothstep(.35,1.,abs(qa)))*(1.-smoothstep(.35,1.,abs(qb))); float st=.62+.38*n(vec2(qa*3.1+qb*1.7,qb*2.6-qa*.8)); float du=.72+.28*n(p.xy*1.3+p.zz*.9+vec2(uTime*.04,-uTime*.06)); acc+=w*st*du*exp(-s*.085)*smoothstep(0.,.5,s); }
  gl_FragColor=vec4(uC*(vK.x*acc*dt*.5),1.); }`;
const MV = `attribute vec3 aN; attribute vec4 aQ; uniform vec4 uD[6]; uniform float uTime, uPx, uFloor; varying float vA; void main(){ int i=int(aQ.x+.5); vec4 d=uD[i]; float dn=max(dot(d.xyz,aN),.08), smax=min((position.y-uFloor)/max(.05,-d.y),aQ.z/dn); float t=fract(aQ.y+uTime*.003*(.5+aQ.w)); vec3 p=position+d.xyz*(t*smax)+vec3(sin(uTime*.31*aQ.w+aQ.y*40.),cos(uTime*.23+aQ.y*31.),sin(uTime*.27+aQ.w*17.))*.06; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float tw=.5+.5*sin(uTime*(1.2+aQ.w*2.)+aQ.y*90.); float px=uPx*(.004+.006*aQ.w)/max(.3,-mv.z); gl_PointSize=clamp(px,1.,4.); vA=d.w*(.25+.75*tw*tw)*(1.-t*.7)*smoothstep(0.,.06,t)*clamp(px,.12,1.); }`;
const MF = `uniform vec3 uC; varying float vA; void main(){ vec2 p=gl_PointCoord-.5; gl_FragColor=vec4(uC*vA*smoothstep(.5,.1,length(p))*2.2,1.); }`;
/** Beams of lit dust from the windows of a room. wins: [{p:[x,y,z] centre of the opening, n:[x,y,z] pointing into the room, w, h, reach (metres the beam may travel into the room along n), def:[x,y,z] direction used when the sun is elsewhere, k}]. Add the result to the church group. */
export function lightShafts(room, wins, { color = '#ffd7a0', k = 1, motes = 300, floor = .03 } = {}) {
  const P = [], Cc = [], N = [], Rr = [], Uu = [], Q = [], I = [], uD = wins.map(() => new THREE.Vector4(0, -1, 0, 0)); while (uD.length < 6) uD.push(new THREE.Vector4());
  const basis = w => { const n = new THREE.Vector3(...w.n).normalize(), up = Math.abs(n.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), r = new THREE.Vector3().crossVectors(up, n).normalize(); up.crossVectors(n, r); return [n, r, up, new THREE.Vector3(...w.p)]; };
  wins.forEach((w, wi) => { const [n, r, up, c] = basis(w), o = P.length / 3; for (const t of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(r, a * w.w / 2).addScaledVector(up, b * w.h / 2); P.push(p.x, p.y, p.z); Cc.push(c.x, c.y, c.z); N.push(n.x, n.y, n.z); Rr.push(r.x / (w.w / 2), r.y / (w.w / 2), r.z / (w.w / 2)); Uu.push(up.x / (w.h / 2), up.y / (w.h / 2), up.z / (w.h / 2)); Q.push(wi, t, w.reach ?? 8, 0); } for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) I.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[3]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(Rr, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(Uu, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I);
  const col = new THREE.Color(color), un = { uD: { value: uD }, uTime: U.time, uC: { value: new THREE.Vector3(col.r, col.g, col.b) }, uPx: { value: 540 }, uCamL: { value: new THREE.Vector3() }, uFloor: { value: floor } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SV, fragmentShader: SF, uniforms: un, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = 5; m.name = 'shafts';
  const grp = new THREE.Group(); grp.add(m); grp.name = 'light';
  if (motes) { const r = rng(77), mp = [], mq = [], mn = []; for (let i = 0; i < motes; i++) { const wi = i % wins.length, w = wins[wi], [n, rt, up, c] = basis(w); c.addScaledVector(rt, (r() - .5) * w.w * .85).addScaledVector(up, (r() - .5) * w.h * .85); mp.push(c.x, c.y, c.z); mq.push(wi, r(), w.reach ?? 8, r()); mn.push(n.x, n.y, n.z); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); pg.setAttribute('aQ', new THREE.Float32BufferAttribute(mq, 4)); pg.setAttribute('aN', new THREE.Float32BufferAttribute(mn, 3)); const pm = new THREE.Points(pg, new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, uniforms: un, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pm.frustumCulled = false; pm.renderOrder = 6; grp.add(pm); }
  const D = new THREE.Vector3(), inv = new THREE.Matrix4(); let fr = -1;
  m.onBeforeRender = (rd, sc, cam) => { const f = rd.info.render.frame; if (f === fr) return; fr = f; const e = m.matrixWorld.elements, c = e[10], s = e[8], sd = U.sunDir.value, I = Math.min(1.3, (G.sky?.sun?.intensity ?? 3) / 3), night = G.sky?.state?.night ?? 0; D.set(sd.x * c - sd.z * s, sd.y, sd.x * s + sd.z * c); un.uPx.value = rd.domElement.height; un.uCamL.value.copy(cam.position).applyMatrix4(inv.copy(m.matrixWorld).invert());
    wins.forEach((w, i) => { const fac = -(D.x * w.n[0] + D.y * w.n[1] + D.z * w.n[2]), on = fac > .18 && D.y > .08 && night < .5, u = uD[i]; if (on) u.set(-D.x, -D.y, -D.z, (.35 + .65 * fac) * I * k * (w.k ?? 1) * room.day); else { const d = w.def || [w.n[0] * .6, -.75, w.n[2] * .6], l = Math.hypot(...d); u.set(d[0] / l, d[1] / l, d[2] / l, .2 * k * (w.k ?? 1) * room.day * (1 - night * .85)); } }); };
  grp.userData.set = v => { k = v; }; return grp;
}
