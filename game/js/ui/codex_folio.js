// A folio is an opening: the picture on the left leaf, the secretary's prose on the right. This file sets both out.
import { G, rng } from '../core/ctx.js';
import { Page, W, H, C, I, box, bake, lay, paper, bleed, hash, ell, pol } from './codex_ink.js';
import './codex_kit.js'; import './codex_beast.js';
import { ART as A1 } from './codex_art1.js';
import { ART as A2 } from './codex_art2.js';
import { ART as A3 } from './codex_art3.js';
import { ART as A4 } from './codex_art4.js';
import { FOLIOS, ORDER, folioFor, leafId } from '../data/folios.js';
export const ART = { ...A1, ...A2, ...A3, ...A4 };
const ROM = n => { let s = ''; for (const [v, r] of [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { s += r; n -= v; } return s; };
export const ids = () => ORDER;
export const num = id => { id = leafId(id); const i = ORDER.indexOf(id); return i < 0 ? ORDER.length + 1 + hash(id) % 40 : i + 1; };

const DARK = new Set('fires trumpet night_moon chess melt citua calendar litter0 puna0'.split(' '));
/** the picture leaf (verso, at our left) */
export function picture(f) {
  const P = new Page(f.id + 'v'), n = num(f.id); if (f.wood) P.wood = true;
  if (f.bare) { P._done = 1; ART[f.art || f.id]?.(P, f); corner(P, n, 'v'); return P; }
  P.chip = DARK.has(f.art || f.id); P.clipTo(box(61, 336, 853, 958), () => (ART[f.art || f.id] || ART.any)(P, f)); P.chip = false;
  const fr = [[[56, 338], [918, 333]], [[61, 328], [58, 1302]], [[914, 326], [917, 1300]], [[52, 1296], [922, 1293]]]; for (const l of fr) P.line(l, { w: 3.4 });
  if (f.double) for (const l of [[[70, 346], [906, 343]], [[70, 340], [68, 1290]], [[905, 340], [907, 1288]], [[66, 1286], [910, 1284]]]) P.line(l, { w: 1.4, col: I.red });
  P.cap(f.head || 'CONQVISTA', 487, 150, 38, { al: 'c', w: 5.4, halo: 1 });
  const T = f.title, two = T.length > 15; if (two) { const k = T.indexOf('/') > 0 ? T.split('/') : split2(T); P.cap(k[0].trim(), 487, 262, 74, { al: 'c', fit: 840, fill: k[0].length > 7, w: 11.5, halo: 1 }); P.cap(k[1].trim(), 487, 316, 32, { al: 'c', fit: 830, w: 5, halo: 1 }); } else P.cap(T, 487, 300, 104, { al: 'c', fit: 840, fill: T.length > 5, w: 15, halo: 1 });
  if (f.cap) P.say(f.cap, 90, 1348, 23, { col: I.sec }); corner(P, n, 'v'); return P;
}
const split2 = t => { const w = t.replace(/·/g, ' ').split(/\s+/); let i = 1, L = w[0].length; while (i < w.length - 1 && L + w[i].length < 13) L += w[i++].length + 1; return [w.slice(0, i).join(' '), w.slice(i).join(' ')]; };
function corner(P, n, side) { const r = rng(n * 7 + 3), x = side === 'v' ? 62 : 938, al = side === 'v' ? 'l' : 'r'; P.say(String(n), x, 74, 30, { al, col: I.sec }); if (r() < .2) { const X = side === 'v' ? x + 74 : x - 74; P.say(String(n + 1 + (r() * 3 | 0)), X, 66, 22, { al, col: I.thin }); P.line([[X - (side === 'v' ? 4 : 44), 64], [X + (side === 'v' ? 42 : 2), 52]], { w: 2.4 }); } }

/** the prose leaf (recto, at our right) */
export function prose(f, next = ORDER[ORDER.indexOf(f.id) + 1]) {
  const P = new Page(f.id + 'r'), n = num(f.id), nx = FOLIOS[next]; P.col = I.sec; corner(P, n, 'r');
  if (f.bareText) { P.scrape(box(1, 1, 1, 1)); ART[f.bareText]?.(P, f); corner(P, n, 'r'); return P; }
  const mx = 120, width = f.m?.some(m => m.at !== 'foot') ? 600 : 780; if (f.head2 !== ' ') P.cap(f.head2 || 'CAPITVLO ' + ROM(n).toUpperCase(), 487, 122, 25, { al: 'c', w: 3.4 });
  let y = P.block(f.es, mx, 232, width, 27, { steps: [52, 37, 37], lead: 2.12, strike: f.strike ? (ln, x0, x1, yy, s) => { (P._cuts ||= []).push([x0, x1, yy, s]); } : null }) + 30;
  if (P._cuts) for (const [x0, x1, yy, s] of P._cuts) { if (f.strike === 'straight') for (const k of [.62, .3]) P.line([[x0 - 5, yy - s * k], [(x0 + x1) / 2, yy - s * k + 2], [x1, yy - s * k]], { w: 3.6, col: I.cens, a: .82, wob: 1.4 }); else if (f.strike === 'wavy') { const p = []; for (let x = x0 - 6; x < x1; x += 9) p.push([x, yy - s * .42 + ((x / 9 | 0) & 1 ? 7 : -7)]); P.line(p, { w: 3.4, col: I.cens, a: .85 }); } else P.lines([[[x0, yy + 6], [x1 - 6, yy - s * 1.25]]], { w: 3.6, col: I.cens, a: .8 }); }
  if (f.bigX) P.lines([[[150, 330], [420, 640], [690, 900]], [[700, 320], [430, 620], [140, 910]]], { w: 7, col: I.cens, a: .78 });
  P.line([[mx + width * .34, y], [mx + width * .5, y - 7], [mx + width * .66, y]], { w: 2 }); P.line([[mx + width * .5, y - 7], [mx + width * .54, y + 8], [mx + width * .46, y + 11], [mx + width * .5, y - 7]], { w: 1.8 });
  let my = 250, by = Math.max(y + 62, 900); const H1 = { f: { col: I.friar, size: 18.5, slant: .42 }, a: { col: I.later, size: 19, slant: -.02, longs: false }, s: { col: I.thin, size: 18, slant: .2 }, c: { col: I.cens, size: 21, slant: .1 } };
  for (const m of f.m || []) { const o = H1[m.h], foot = m.at === 'foot' || (m.h === 'a' && m.at !== 'side'), txt = m.es; if (m.h === 'f' && m.at === 'sky') continue; if (foot) { P.line([[mx - 26, by - 26], [mx - 30, by + 20]], { w: 2.2, col: o.col }); by = P.block(txt, mx, by, 740, o.size * 1.2, { ...o, lead: 2 }) + 62; } else { P.line([[754, my - 12], [738, my - 4], [752, my + 4]], { w: 1.8, col: o.col }); my = P.block(txt, 764, my, 200, o.size, { ...o, lead: 1.95 }) + 66; } }
  if (f.vig && by < 1120) P.at(0, 0, 1, () => (VIG[f.vig] || ART[f.vig])?.(P, 487, Math.min(1270, (by + 1340) / 2 + 40), Math.min(1, (1330 - by) / 260)));
  if (nx) P.say((nx.es || nx.title || 'fin').replace(/[{}]/g, '').split(/\s+/)[0].toLowerCase(), 880, 1368, 27, { al: 'r' }); return P;
}
/** small tail-pieces for prose leaves with room at the foot */
const VIG = {
  llama: (P, x, y, k) => { P.llama(x - 110 * k, y, 1.5 * k, { pack: C.verm }); P.llama(x + 110 * k, y, 1.5 * k, { c: '#a8784c', pack: C.azur }); }, condor: (P, x, y, k) => P.condor(x, y - 50 * k, 1.5 * k), toc: (P, x, y, k) => { for (let i = 0; i < 9; i++) P.toc(x - 270 * k + i * 60 * k, y - 90 * k, 60 * k); },
  keros: (P, x, y, k) => { P.kero(x - 60 * k, y, 6 * k); P.kero(x + 60 * k, y, 6 * k); }, flower: (P, x, y, k) => { for (let i = -2; i <= 2; i++) P.flower(x + i * 74 * k, y, 170 * k, i & 1 ? C.orp : C.verm); }, maize: (P, x, y, k) => { for (let i = -2; i <= 2; i++) P.maize(x + i * 90 * k, y, 190 * k); }, khipu: (P, x, y, k) => P.khipu(x - 210 * k, y - 160 * k, 420 * k, 150 * k, [12, 168, 40, 3, 62, 205, 9, 31], { places: 3 }),
  fires: (P, x, y, k) => { for (let i = -4; i <= 4; i++) P.fire(x + i * 62 * k, y - (i & 1) * 20, 2 * k); }, hills: (P, x, y, k) => { for (const [d, w, h, c] of [[-170, 230, 150, C.verd], [150, 260, 170, C.azur], [-20, 260, 200, C.brick]]) P.mountain(x + d * k, y, w * k, h * k, { fill: c, snow: 1 }); }, ship: (P, x, y, k) => P.ship(x, y - 20, 1 * k), sword: (P, x, y, k) => { P.swordX(x - 90 * k, y - 70 * k, 260 * k, 1.2); P.mace(x + 190 * k, y, 180 * k, -.9); }, birds: (P, x, y, k) => { for (let i = -2; i <= 2; i++) P.bird(x + i * 90 * k, y - 50 * k, 2 * k, { c: [C.verm, C.green, C.orp, C.azur, C.green][i + 2], c2: [C.orp, C.azur, C.verm, C.orp, C.verm][i + 2] }); }, book: (P, x, y, k) => P.book(x, y, 110 * k, { red: 1 }), sun: (P, x, y, k) => P.sun(x, y - 80 * k, 44 * k), moon: (P, x, y, k) => P.moon(x, y - 70 * k, 60 * k), snake: (P, x, y, k) => P.snake(x, y - 40 * k, 3 * k),
};
/** not yet seen: pricked, ruled in lead, waiting */
export function blank(f, side) { const P = new Page(f.id + side + 'b'), L = []; const x0 = side === 'v' ? 60 : 120, x1 = side === 'v' ? 915 : 880; P.col = '#8d8a86'; for (let i = 0; i < 24; i++) { const y = 340 + i * 41.5; L.push([x0, y, x1, y + P.rr(-.8, .8)]); P.dot(side === 'v' ? 24 : 976, y, 2, '#6b6257'); } for (const x of [x0, x1]) L.push([x, 300, x, 1330]); P.ticks(L, 1, .5, '#8d8f92'); if (side === 'v') { P.say(f.stub || 'aqui falta la pintura', 90, 1348, 20, { col: '#8b8378' }); } else P.say('falta', 880, 1368, 20, { al: 'r', col: '#8b8378' }); corner(P, num(f.id), side); return P; }

// ------------------------------------------------------------------------------------------------ caches
const PG = new Map(), BK = new Map(), LV = new Map(); const cap = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
const live = f => f.dyn ? f.dyn(G.progress) : '';
export function page(id, side, open = true, next = side === 'r' ? ORDER[ORDER.indexOf(leafId(id)) + 1] : null) { const f = folioFor(id), k = [id, side, open ? 1 : 0, live(f), next].join('|'); if (!PG.has(k)) { PG.set(k, open ? side === 'v' ? picture(f) : prose(f, next) : blank(f, side)); cap(PG, 40); } return [PG.get(k), k]; }
export function baked(id, side, w, open, next) { const [P, k] = page(id, side, open, next), h = Math.round(w * H / W), q = k + '|' + w; if (!BK.has(q)) { BK.set(q, bake(P, w, h)); cap(BK, 14); } else { const b = BK.get(q); BK.delete(q); BK.set(q, b); } return BK.get(q); }
export const uncache = id => { for (const m of [PG, BK, LV]) for (const k of m.keys()) if (k.startsWith(id + '|')) m.delete(k); };
/** a finished leaf with paper under it. p < 1 gives an unfinished one and is not cached */
export function leaf(id, side, w, { open = true, p = 1, into, order = ORDER } = {}) {
  const i = order.indexOf(leafId(id)), neighbour = i < 0 ? null : order[i + (side === 'v' ? -1 : 1)] ?? null;
  const h = Math.round(w * H / W), k = [id, side, open ? 1 : 0, live(folioFor(id)), w, neighbour].join('|'); if (p >= 1 && !into && LV.has(k)) { const c = LV.get(k); LV.delete(k); LV.set(k, c); return c; }
  const c = into || Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (!c._base || c._bk !== k) { const b = document.createElement('canvas'); b.width = w; b.height = h; const q = b.getContext('2d'); q.drawImage(paper(w, h, side, num(id)), 0, 0); if (neighbour && open && FOLIOS[neighbour]) bleed(q, showThrough(neighbour, side === 'v' ? 'r' : 'v', w), side === 'v' ? .1 : .17); c._base = b; c._bk = k; }
  g.drawImage(c._base, 0, 0); lay(g, baked(id, side, w, open, side === 'r' ? neighbour : undefined), p, c._s ||= {}); if (p >= 1 && !into) { c._base = null; c._s = null; LV.set(k, c); cap(LV, 16); } return c;
}
const ST = new Map(); function showThrough(id, side, w) { const k = id + side; if (!ST.has(k)) { const f = folioFor(id), P = new Page(k + 't'); if (side === 'v' && !f.bare) { const T = f.title.replace(/[/]/g, ' '); P.cap(f.head || '', 487, 150, 38, { al: 'c', w: 5.4 }); P.cap(T, 487, 290, 84, { al: 'c', fit: 840, w: 14 }); } else for (let i = 0; i < 12; i++) P.ticks([[120, 250 + i * 60, 700, 250 + i * 60]], 7, .3); ST.set(k, bake(P, 360, 509)); cap(ST, 50); } return ST.get(k); }

/** for cards, toasts and chapter transitions: draw the picture of a folio into ctx at 0,0,w,h.
 *  progress 0..1: ink, then colour. side: 'v' picture (default) or 'r' prose. crop: only the framed picture, filling w x h */
export function drawFolio(ctx, w, h, id, { progress = 1, side = 'v', crop = false, paper: pp = true } = {}) {
  const pw = Math.max(240, Math.round(crop ? w / .853 : Math.min(w, h * W / H))), key = '_f' + id + side + pw; const C0 = drawFolio[key] ||= {}; if (drawFolio._last !== key) { delete drawFolio[drawFolio._last]; drawFolio._last = key; drawFolio[key] = C0; }
  const L = progress >= 1 ? leaf(id, side, pw) : (C0.c = leaf(id, side, pw, { p: progress, into: C0.c || Object.assign(document.createElement('canvas'), { width: pw, height: Math.round(pw * H / W) }) })); void pp;
  if (crop) { const s = pw / W, sw = 850 * s, sh = Math.min(956 * s, sw * h / w), sy = 338 * s + (956 * s - sh) * .5; ctx.drawImage(L, 62 * s, sy, sw, sh, 0, 0, w, h); } else { const q = Math.min(w / L.width, h / L.height); ctx.drawImage(L, (w - L.width * q) / 2, (h - L.height * q) / 2, L.width * q, L.height * q); } return L;
}

export { ORDER, FOLIOS, folioFor };
