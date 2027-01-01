// Sculpted hair and beards: clumped shells over the head surface plus tapering locks.
import { BI, clamp, lerp, ss, TAU, sin, cos, nrm, add, table } from './human_build.js';
import { toBind } from './human_head.js';
const PI = Math.PI, abs = Math.abs, bump = (x, s) => Math.exp(-x * x / (2 * s * s)), hash = n => { const s = sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
// hair end height by |phi| (0 front .. PI back). above .05 it hugs the scalp; below it hangs free
const STYLE = {
  short: { line: [[0, .124], [.35, .124], [.62, .113], [.82, .098], [1.0, .072], [1.16, .046], [1.27, .05], [1.4, .083], [1.8, .083], [2.0, .05], [2.3, .004], [PI, -.004]], th: .010, n: 26, g: .30, tip: .006, twist: .6 },
  swept: { line: [[0, .121], [.3, .126], [.6, .121], [.85, .102], [1.05, .074], [1.2, .050], [1.3, .052], [1.42, .03], [1.65, -.012], [2.1, -.034], [PI, -.046]], th: .0135, n: 15, g: .74, tip: .016, twist: 1.5, curl: -.5, vol: .55 },
  bob: { line: [[0, .117], [.35, .119], [.62, .104], [.85, .082], [1.02, .045], [1.12, .012], [1.3, -.012], [1.7, -.024], [2.3, -.034], [PI, -.040]], th: .0145, n: 22, g: .40, tip: .008, twist: .35, curl: .9, part: 1 },
  bowl: { line: [[0, .099], [.5, .097], [.8, .088], [.98, .062], [1.15, .037], [1.5, .030], [2, .018], [PI, .004]], th: .0145, n: 24, g: .30, tip: .004, twist: .15, curl: .7 },
  andean: { line: [[0, .104], [.5, .101], [.78, .088], [.95, .050], [1.08, .002], [1.3, -.022], [1.8, -.032], [PI, -.040]], th: .0135, n: 20, g: .38, tip: .005, twist: .1, curl: .35 },
  cropped: { line: [[0, .117], [.4, .116], [.7, .104], [.9, .084], [1.05, .060], [1.2, .05], [1.35, .08], [1.8, .083], [2.05, .05], [2.35, .012], [PI, .004]], th: .0075, n: 40, g: .22, tip: .0015, twist: .3 },
  curly: { line: [[0, .117], [.4, .118], [.7, .105], [.95, .08], [1.12, .048], [1.3, .035], [1.6, .03], [2.1, .0], [PI, -.012]], th: .018, n: 17, g: .3, tip: .006, twist: .9, curls: 1 },
  tonsure: { line: [[0, .117], [.5, .114], [.8, .100], [1.0, .074], [1.18, .05], [1.32, .07], [1.8, .078], [2.05, .04], [2.3, .006], [PI, .0]], th: .0085, n: 30, g: .32, tip: .003, twist: .1, from: .150 },
  long: { line: [[0, .124], [.3, .119], [.6, .098], [.85, .070], [1.05, .03], [1.2, -.06], [1.45, -.20], [2, -.30], [PI, -.33]], th: .0115, n: 16, g: .34, tip: .018, twist: .05, part: 1, center: 1, back: 1 },
  bun: { line: [[0, .122], [.4, .121], [.7, .106], [.92, .084], [1.1, .058], [1.3, .055], [1.6, .05], [2.1, .012], [PI, .0]], th: .011, n: 22, g: .36, tip: .002, twist: .2, part: 1, center: 1, bun: 1 },
  canari: { line: [[0, .118], [.4, .117], [.7, .102], [.95, .078], [1.15, .05], [1.4, .02], [1.8, -.06], [2.3, -.17], [PI, -.2]], th: .013, n: 15, g: .4, tip: .02, twist: .2, part: 1, center: 1, back: 1 },
};
export function buildHair(B, H, cell, hair, o = {}) {
  const S = STYLE[hair.style]; if (!S) return; const q = B.q, hs = H.hs, seed = (hair.seed || 1) * 3.17, n = S.n, nu = q === 0 ? Math.min(84, Math.max(60, n * 4)) : q === 1 ? 30 : 14, nv = [11, 6, 4][q], nh = [5, 2, 1][q], rec = H.f.age > .5 && hair.style !== 'tonsure' && !H.F ? (H.f.age - .5) * .02 : 0, cover = o.hat ? .72 : 1, TH = S.th * (hair.vol ?? 1) * (1 - H.C * -.1), SH = .052, g = q > 1 ? 0 : S.g;
  const hang = S.line.some(r => r[1] < SH - .01), rows = nv + 1 + (hang ? nh * 2 : 0) + 1;
  const col = i => {
    const phi = (i % nu) / nu * TAU - PI, a = abs(phi), pts = []; let end = table(S.line, a)[0] + rec * bump(a - .5, .25);
    const ph = t => { const f = (phi / TAU * n + S.twist * (phi > 0 ? 1 : -1) * t + .5 + hash(seed) * .5); const k = Math.floor(f), qn = f - k; return [Math.sqrt(Math.max(0, 1 - (2 * qn - 1) ** 2)), k]; };
    const [pe, ke] = ph(1); if (q < 2) end -= S.tip * ((pe - .6) * 1.3 + (hash(ke + seed) - .5) * .9) * (a < .8 ? (hair.style === 'swept' ? .12 : hair.style === 'bob' || hair.style === 'short' ? .35 : .8) : 1); const e0 = Math.max(end, SH), from = S.from ?? .2299;
    const prt = S.part ? phi - (S.center ? 0 : .32) : 9, dir = s => { let e = s > .112 ? (s - .112) / .118 * PI / 2 : 0; return [sin(phi) * cos(e), sin(e), cos(phi) * cos(e)]; };
    let lastC = 1;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, s = lerp(from, e0, Math.pow(t, .9)), P = H.at(phi, s), [pr, k] = ph(t), hangs = end < SH, tp = (hangs ? 1 : .22 + .78 * ss(1.0, .84, t)) * (S.from ? ss(0, .12, t) * .9 + .1 : 1), cov = o.hat ? lerp(.25, 1, ss(.088, .05, s)) : 1;
      let th = TH * cov * tp * (1 + g * (pr - .62) * 1.3 + (hash(k * 1.7 + seed) - .5) * g * .5); th *= 1 + (S.vol || 0) * bump(a, .7) * bump(t - .72, .2) * 1.1; if (S.curls && q < 2) th *= 1 + .42 * sin(t * 24 + k * 2.1) * (.5 + pr * .5);
      if (S.part) th *= 1 - .75 * bump(prt, .07) * ss(0, .25, t) * ss(1.3, .5, a);
      const d = dir(s); lastC = lerp(.62, 1.14, pr) * lerp(.9, 1.06, hash(k + seed)) * lerp(1.08, .86, t); pts.push({ p: add(P, d, th + .0006), c: lastC, v: t * .5, s });
    }
    const L = pts[nv], d0 = [sin(phi), 0, cos(phi)];
    if (hang) {
      const len = Math.max(0, SH - end), inner = [];
      for (let j = 1; j <= nh; j++) { const t = j / nh, [pr, k] = ph(1 + t * .2), y = L.s - len * t; let p = [L.p[0], y, L.p[2]]; const fl = len * .10 * t * (S.back ? .3 : 1), cu = (S.curl || 0) * -.011 * ss(.45, 1, t) * ss(0, .04, len); p = add(p, d0, fl + cu + g * .006 * (pr - .6)); if (S.back) { const bk = ss(-.05, -.14, y); p[2] = Math.min(p[2], lerp(p[2], -.098 - bk * .012, ss(0, .12, len * t) * ss(1.1, 1.5, a))); p[0] *= lerp(1, .9, t * ss(.05, .2, len)); } const w = lerp(.016, .004, t * t); inner.unshift({ p: add(p, d0, -w * ss(0, .02, len)), c: .5, v: .9, s: y }); pts.push({ p, c: lerp(.62, 1.12, pr) * lerp(.9, .78, t), v: .5 + t * .4, s: y }); }
      for (const x of inner) pts.push(x);
    }
    const e = H.at(phi, e0); pts.push({ p: add(e, d0, -.006), c: .5, v: .95, s: e0 }); return { phi, pts };
  };
  const C = Array.from({ length: nu }, (_, i) => col(i)); const wt = (y) => y > -.06 ? [BI.head, 1] : [BI.head, ss(-.34, -.05, y), BI.neck, .25 * ss(-.05, -.12, y), BI.chest, ss(-.08, -.3, y)];
  if (S.from) { const c0 = H.at(0, .2299); void c0; }
  B.grid(nu, rows - 1, (u, v, i, j) => { const k = C[i % nu], P = k.pts[j]; return { p: toBind(hs, P.p), w: wt(P.p[1]), c: P.c, uv: [(u * n * .25) % 1, P.v], h: [u * n * 11, P.s === undefined ? 0 : j <= nv + (hang ? nh : 0) ? Math.pow(j / (nv + (hang ? nh : 0)), S.back || hang ? 1.4 : 1) : .80] }; }, { cell, out: undefined, flip: false });
  if (S.bun && !o.hat) B.tube([[0, .09, -.098, .018], [0, .088, -.118, .034], [0, .084, -.138, .036], [0, .08, -.156, .018]].map(([x, y, z, r]) => ({ p: toBind(hs, [x, y, z]), r: [r * 1.25, r] })), { ref: [0, 1, 0], seg: 14, w: [BI.head, 1], cell, cap: [0, 1], col: a => .85 + .25 * abs(sin(a * 4)) });
  // loose locks give the silhouette life
  if (q === 0 && !o.hat) {
    const lk = (ph, s0, ds, sway, w, lift) => { const P = []; for (let i = 0; i < 5; i++) { const t = i / 4, s = s0 - ds * t, p = H.at(ph + sway * t, s), d = H.nAt(p); P.push(toBind(hs, add(p, d, TH * .75 + lift * sin(PI * t * .8) - t * t * .003))); } B.lock(P, w, w * .42, { w: [BI.head, 1], cell, ref: nrm([sin(ph), .15, cos(ph)]), c0: .8, c1: 1.15 }); };
    if (hair.style === 'swept') { for (const [p, s, d, sw, w, l] of [[.20, .125, -.075, .34, .0135, .016], [-.08, .124, -.082, -.24, .0145, .019], [.06, .125, -.06, .5, .010, .013], [.48, .121, -.066, .5, .013, .014], [-.38, .122, -.07, -.5, .0135, .015], [-.58, .118, -.05, -.55, .010, .012], [.74, .110, -.04, .75, .011, .010], [-.76, .108, -.04, -.75, .011, .010], [1.02, .085, .05, .35, .008, .004], [-1.02, .085, .05, -.35, .008, .004]]) lk(p, s, d, sw, w, l); }
    if (hair.style === 'bob') for (const [p, s, d, sw, w, l] of [[.3, .14, .03, .35, .011, .006], [.2, .142, .032, -.45, .012, .007], [-.35, .13, .05, -.34, .011, .005], [.72, .12, .06, .22, .011, .003], [-.78, .115, .065, -.18, .011, .003]]) lk(p, s, d, sw, w, l);
    if (hair.style === 'andean' || hair.style === 'bowl') for (let i = 0; i < 9; i++) { const p = lerp(-.72, .72, i / 8) + (hash(i + seed) - .5) * .06; lk(p, .136, .036 + hash(i * 3 + seed) * .006, (hash(i * 5 + seed) - .5) * .12, .0095, .002); }
    if (hair.style === 'short') for (let i = 0; i < 8; i++) { const p = lerp(-.55, .6, i / 7); lk(p, .124, -.03, .16 + (hash(i + seed) - .5) * .2, .0085, .005); }
    if (hair.style === 'long' || hair.style === 'canari') for (const sg of [1, -1]) lk(sg * .5, .125, .075, sg * .42, .010, .002);
  }
}
// ------------------------------------------------------------------ beards
const BEARD = { // top line by |phi|, bottom s, thickness, chin length, point (0 round..1 pointed), clump count
  full: { top: [[0, -.0175], [.2, -.0165], [.33, -.006], [.44, .004], [.7, .013], [.95, .027], [1.12, .046], [1.3, .055]], bot: -.064, th: .0115, len: .020, pt: .45, n: 19, edge: 1.28, mo: 1 },
  short: { top: [[0, -.0175], [.2, -.0165], [.33, -.008], [.5, .0], [.75, .010], [1, .028], [1.15, .046], [1.3, .05]], bot: -.056, th: .0062, len: .006, pt: .2, n: 24, edge: 1.26, mo: .8 },
  thin: { top: [[0, -.0190], [.14, -.0185], [.26, -.017], [.42, -.0195], [.62, -.0165], [.85, -.006], [1.02, .012], [1.15, .034], [1.24, .05]], bot: -.054, th: .0046, len: .019, pt: 1, n: 17, edge: 1.2, mo: .78 },
  thin_long: { top: [[0, -.0185], [.14, -.018], [.28, -.016], [.45, -.017], [.66, -.012], [.9, .002], [1.05, .022], [1.16, .04], [1.24, .05]], bot: -.056, th: .0052, len: .036, pt: .85, n: 15, edge: 1.22, mo: 1.05 },
  pointed: { top: [[0, -.0175], [.18, -.0165], [.3, -.009], [.45, -.008], [.7, -.002], [.95, .016], [1.1, .038], [1.25, .05]], bot: -.056, th: .0066, len: .024, pt: 1, n: 20, edge: 1.24, mo: 1.15 },
  goatee: { top: [[0, -.0175], [.18, -.0160], [.28, -.006], [.4, -.01], [.48, -.026], [.55, -.034]], bot: -.056, th: .0068, len: .018, pt: .8, n: 12, edge: .5, mo: 1 },
  big: { top: [[0, -.0175], [.2, -.0165], [.32, -.004], [.44, .008], [.7, .020], [.95, .034], [1.12, .05], [1.3, .058]], bot: -.07, th: .0185, len: .046, pt: .3, n: 15, edge: 1.32, mo: 1.5, curls: 1 },
  scruff: { top: [[0, -.0175], [.2, -.0165], [.33, -.006], [.5, .003], [.75, .012], [1, .028], [1.15, .046], [1.3, .05]], bot: -.06, th: .0075, len: .010, pt: .15, n: 15, edge: 1.27, mo: 1, rag: 1 },
};
export const STUBBLE = { stubble: 1, shadow: .55, thin: .7, thin_long: .5, goatee: .55, pointed: .45, full: .4, short: .5, big: .3, scruff: .7 };
export function buildBeard(B, H, cell, beard) {
  const S = BEARD[beard?.style]; if (!S) return; const q = B.q, hs = H.hs, seed = (beard.seed || 1) * 5.3, nu = [S.n * 4, 20, 10][q] & ~1, nv = [10, 6, 3][q], g = q > 1 ? 0 : .42;
  B.grid(nu, nv + 2, (u, v, i, j) => {
    const phi = lerp(-S.edge, S.edge, u), a = abs(phi), tp = table(S.top, a)[0], f = u * S.n + .5, k = Math.floor(f), pr = Math.sqrt(Math.max(0, 1 - (2 * (f - k) - 1) ** 2)), rag = (hash(k + seed) - .5), t = clamp((j - 1) / nv), edge = j === 0 || j === nv + 2;
    const cb = bump(phi, lerp(.62, .30, S.pt)), side = ss(S.edge, S.edge - .22, a), s = lerp(tp + (q < 1 ? (pr - .5) * -.0025 : 0), lerp(S.bot, -.042, ss(.5, 1.3, a)), t), P = H.at(phi, s), N = H.nAt(P);
    let th = S.th * (.18 + .82 * sin(PI * clamp(.06 + t * .86))) * lerp(.06, 1, side) * (1 + g * (pr - .6) * 1.5 + rag * g); if (S.curls) th *= 1 + .3 * sin(t * 15 + k * 2); const ln = (S.len * cb * (1 + rag * (S.rag ? 1.2 : .5) + (pr - .5) * .35) + S.len * .22 * ss(1.1, .6, a)) * ss(.3, 1, t) * (edge ? .9 : 1);
    let p = edge ? add(P, N, -.003) : add(P, N, Math.max(.0004, th)); if (ln > 0) { p = add(p, [0, -1, .22], ln); p[0] *= 1 - S.pt * .55 * ss(.35, 1, t) * ss(.0, .02, ln); if (edge && j > 1) p = add(p, [0, .25, -1], .012); }
    return { p: toBind(hs, p), w: H.weight(phi, s, P), c: edge ? .55 : lerp(.64, 1.16, pr) * lerp(1.05, .88, t) * (1 + rag * .18), uv: [(u * 3) % 1, t], h: [u * S.n * 10, j > nv + 1 ? .8 : t] };
  }, { cell, flip: false });
  if (S.mo) for (const sg of [1, -1]) { // moustache: two overlapping sculpted locks per side
    for (const [z, pts] of [[0, [[.0015, .0068], [.009, .0062], [.018, .0022], [H.mw + .004, -.0052], [H.mw + .0065, -.0135]]], [1, [[.004, .0092], [.013, .0078], [.022, .0032], [H.mw + .008, -.0035], [H.mw + .0115, -.0098]]]]) {
      if (q > 1 && z) continue; const wp = []; const P = pts.map(([x, s]) => { const ph = H.phiAt(sg * x, s), p = H.at(ph, s), n = H.nAt(p); wp.push(H.weight(ph, s, p)); return toBind(hs, add(p, n, .0022 * S.mo + z * .0006)); });
      const n = P.length - 1; B.tube(P.map((p, i) => { const t = i / n, w = Math.pow(sin(PI * clamp(.16 + t * .82)), .7) * .0042 * S.mo; return { p, r: [Math.max(w, .0003), Math.max(w * .62, .0003)], c: lerp(.82, 1.12, t) }; }), { seg: 7, sub: 2, ref: [0, .35, 1], cell, w: (x, y, zz, a, t) => wp[Math.round(t * n)] });
    }
  }
  if (q === 0) for (let i = 0; i < 5; i++) { const x = (i - 2) * .0075 * (1.2 - S.pt * .6), P0 = H.at(H.phiAt(x, -.036), -.036), P = [0, 1, 2, 3].map(t => toBind(hs, [x * (1 - t * .16 * S.pt), P0[1] + .004 - t * (S.len * .33 + .006) * (1 - abs(i - 2) * .12), P0[2] + S.th * .75 - t * t * .0012])); B.lock(P, .0068, .004, { w: [BI.jaw, 1], cell, c0: .9, c1: 1.18 }); }
}
