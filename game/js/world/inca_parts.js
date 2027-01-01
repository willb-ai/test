// Inca architecture parts: battered walls with trapezoidal openings, thatch, fitted boulders, stairs, platforms. Owner: inca-arch.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../core/ctx.js';
import { C, mul, mix, STONE, PAINT, STRAW, ROPE, WOOD, GOLD } from './inca_kit.js';
export const TAPER = 0.82; // door/niche top width over bottom width
const V2 = (x, y) => new THREE.Vector2(x, y);
const k2f = x => h1(x * 3.77); const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** n openings of width w evenly spread along len */
export const spread = (n, len, o) => Array.from({ length: n }, (_, i) => ({ at: -len / 2 + (i + 0.5) * len / n, ...o }));

/**
 * Straight battered wall along X, centred, faces +-Z. o: {len,h,t(base thickness),bat,layers:[{y0,y1,key,tint,tint2}]|key+tint,
 * doors:[{at,w,h,jamb:2,lintel}], windows:[{at,y,w,h}], nichesF/nichesB:[{at,y,w,h,d}]|number, gable(rise), endBat, cap:'stone'|'mud'|'straw'|null, quoins, collide, lintelKey}
 */
export function wallRun(K, o) {
  const { len, h, t = 0.9, bat = 0.07, gable = 0, endBat = 0, collide = true } = o, key = o.key || 'ashlar', tint = o.tint || STONE.granite;
  const layers = o.layers || [{ y0: 0, y1: h, key, tint, tint2: o.tint2 }], doors = (o.doors || []).slice().sort((a, b) => a.at - b.at), windows = o.windows || [];
  const mkN = (v, side) => typeof v === 'number' ? spread(v, len, { y: Math.min(1.35, h * 0.35), w: 0.55, h: 0.8, d: Math.min(0.34, t * 0.4) }).filter(n => !doors.some(d => Math.abs(d.at - n.at) < d.w / 2 + 0.75) && !windows.some(d => Math.abs(d.at - n.at) < d.w / 2 + 0.6)) : v || [];
  const N = { 1: mkN(o.nichesF), '-1': mkN(o.nichesB) }, zf = (y, s) => s * (t / 2 - bat * y), xe = y => len / 2 - endBat * y, vt = (hh) => Math.max(0.12, hh);
  const trap = (d, grow = 0, up = 0) => { const y0 = d.y || 0, w = d.w + grow * 2, tp = d.taper ?? TAPER, hh = d.h + up; return { y0, y1: y0 + hh, at: d.at, x: y => w / 2 * (1 - (1 - tp) * (y - y0) / hh) }; };
  const shade = (L, y) => { const q = clamp(y / h), a = C(L.tint), b = C(L.tint2 || L.tint); return mul(mix(a, b, clamp((y - L.y0) / (L.y1 - L.y0 || 1))), lerp(0.74, 1.04, smooth(0, 0.9, q * 1.3 + 0.05))); };
  const face = s => {
    const ds = doors.map(d => trap(d, d.jamb === 2 && (s > 0 || d.both) ? 0.24 : 0, d.jamb === 2 && (s > 0 || d.both) ? 0.24 : 0));
    for (const L of layers) {
      const { y0, y1 } = L, polys = []; let cur = [V2(-xe(y0), y0)], left = [V2(-xe(y1), y1)];
      for (const d of ds) { if (d.y0 > y0 + 0.01 || d.y1 <= y0) continue; if (d.y1 >= y1 - 0.01) { cur.push(V2(d.at - d.x(y0), y0), V2(d.at - d.x(y1), y1), ...left.reverse()); polys.push(cur); cur = [V2(d.at + d.x(y0), y0)]; left = [V2(d.at + d.x(y1), y1)]; } else cur.push(V2(d.at - d.x(y0), y0), V2(d.at - d.x(d.y1), d.y1), V2(d.at + d.x(d.y1), d.y1), V2(d.at + d.x(y0), y0)); }
      cur.push(V2(xe(y0), y0), V2(xe(y1), y1)); if (gable && y1 >= h - 0.01) cur.push(V2(0.02, h + gable), V2(-0.02, h + gable)); cur.push(...left.reverse()); polys.push(cur);
      const hs = [...windows, ...N[s]].map(n => trap(n)).filter(n => n.y0 >= y0 && (n.y1 <= y1 || (gable && y1 >= h - 0.01)));
      for (const P of polys) {
        const xs = P.map(p => p.x), a = Math.min(...xs), e = Math.max(...xs), holes = hs.filter(n => n.at > a && n.at < e).map(n => [V2(n.at - n.x(n.y0), n.y0), V2(n.at - n.x(n.y1), n.y1), V2(n.at + n.x(n.y1), n.y1), V2(n.at + n.x(n.y0), n.y0)]);
        const all = [...P, ...holes.flat()], T = THREE.ShapeUtils.triangulateShape(P, holes), b = K.bk(L.key), nn = [0, bat, s]; const id = all.map(p => K.vert(b, [p.x, p.y, zf(p.y, s)], nn, K.uv(L.key, [p.x, p.y, 0], [0, 0, 1]), shade(L, p.y))); for (const f of T) K.tri(b, id[f[0]], id[f[1]], id[f[2]]);
      }
    }
  };
  face(1); face(-1);
  const layerAt = y => layers.find(L => y < L.y1) || layers[layers.length - 1];
  // ring of quads joining outline A(at zA) to outline B(at zB): reveals and recess frames
  const outline = (d, closed) => { const l = [[d.at - d.x(d.y0), d.y0], [d.at - d.x(d.y1), d.y1], [d.at + d.x(d.y1), d.y1], [d.at + d.x(d.y0), d.y0]]; if (closed) l.push(l[0]); return l; };
  const ring = (A, za, B, zb, at, ym, kk, k0, k1) => { for (let i = 0; i < A.length - 1; i++) { const p = [[...A[i], za(A[i][1])], [...A[i + 1], za(A[i + 1][1])], [...B[i + 1], zb(B[i + 1][1])], [...B[i], zb(B[i][1])]], L = layerAt(Math.min(A[i][1], A[i + 1][1]) + 0.01), same = Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1]) < 1e-4; let n = null; if (same) { const ex = A[i + 1][0] - A[i][0], ey = A[i + 1][1] - A[i][1], l = Math.hypot(ex, ey) || 1; n = [ey / l, -ex / l, 0]; const mx = (A[i][0] + A[i + 1][0]) / 2, my = (A[i][1] + A[i + 1][1]) / 2; if (n[0] * (at - mx) + n[1] * (ym - my) < 0) n = [-n[0], -n[1], 0]; } else n = [0, 0, Math.sign(za(0)) || 1]; const c0 = mul(C(L.tint), k0), c1 = mul(C(L.tint), k1); K.poly(kk || L.key, p, [c0, c0, c1, c1], { n, uv: same ? p.map(q => [(q[2]) / 4 + K.uo[0], (Math.abs(n[1]) > 0.7 ? q[0] : q[1]) / 3.5]) : undefined }); } };
  for (const d of doors) {
    const a = trap(d), A = outline(a), j2 = d.jamb === 2; const side = s => { if (j2 && (s > 0 || d.both)) { const g = trap(d, 0.24, 0.24), O = outline(g), dz = 0.24; ring(O, y => zf(y, s), O, y => zf(y, s) - s * dz, d.at, d.h / 2, d.key, 0.86, 0.6); const O2 = O, I = A; ring(O2, y => zf(y, s) - s * dz, I, y => zf(y, s) - s * dz, d.at, d.h / 2, d.key, 0.84, 0.9); return y => zf(y, s) - s * dz; } return y => zf(y, s); }; const zA = side(1), zB = side(-1);
    ring(A, zA, A, y => 0, d.at, d.h / 2, d.key, 0.8, 0.5); ring(A, y => 0, A, zB, d.at, d.h / 2, d.key, 0.5, 0.8);
    if (d.lintel !== false) { const w = d.w * TAPER + (j2 ? 0.5 : 0) + 0.9, lh = d.lintelH || clamp(d.h * 0.17, 0.3, 0.9), y = d.h + (j2 ? 0.24 : 0), la = layerAt(y + 0.05), lk = la.key === 'plaster' && layers[0].key !== 'plaster' ? layers[0] : la; if (y + lh < h + 0.02) for (const s of [1, -1]) K.block(o.lintelKey || lk.key, d.at, y, zf(y, s) - s * 0.16, w, lh, 0.46, mul(C(o.lintelTint || lk.tint), 1.06), { bev: 0.05, jit: 0.02 }); }
  }
  for (const n of windows) { const a = trap(n), A = outline(a, true); ring(A, y => zf(y, 1), A, y => zf(y, -1), n.at, n.y + n.h / 2, n.key, 0.7, 0.7); }
  for (const s of [1, -1]) for (const n of N[s]) { const a = trap(n), A = outline(a, true), d = n.d || 0.3, L = layerAt(n.y + 0.01), zb = y => zf(y, s) - s * d; ring(A, y => zf(y, s), A, zb, n.at, n.y + n.h / 2, n.key, 0.82, 0.5); const q = outline(a); K.poly(n.key || L.key, q.map(p => [p[0], p[1], zb(p[1])]), q.map((p, i) => mul(C(n.tint || L.tint), i === 1 || i === 2 ? 0.42 : 0.66)), { n: [0, 0, s] }); if (n.frame) K.block(n.frame, n.at, n.y - 0.09, zf(n.y, s), n.w + 0.2, 0.09, 0.12, C(GOLD)); }
  // ends and top
  for (const s of [1, -1]) if (o['end' + (s > 0 ? 'R' : 'L')] !== false) for (const L of layers) K.poly(L.key, [[s * xe(L.y0), L.y0, zf(L.y0, 1)], [s * xe(L.y0), L.y0, zf(L.y0, -1)], [s * xe(L.y1), L.y1, zf(L.y1, -1)], [s * xe(L.y1), L.y1, zf(L.y1, 1)]], [shade(L, L.y0), shade(L, L.y0), shade(L, L.y1), shade(L, L.y1)], { n: [s, endBat, 0] });
  const Lt = layers[layers.length - 1], zt = zf(h, 1), ct = mul(C(Lt.tint2 || Lt.tint), 1.08);
  if (!gable) K.poly(Lt.key, [[-xe(h), h, zt], [xe(h), h, zt], [xe(h), h, -zt], [-xe(h), h, -zt]], ct, { n: [0, 1, 0] });
  const r = K.r, capW = zt * 2 + 0.22;
  if (o.cap === 'stone') { const n = Math.max(1, Math.round(len / (o.capL || 1.7))), w = xe(h) * 2 / n; for (let i = 0; i < n; i++) K.block(Lt.key === 'plaster' ? 'ashlar' : Lt.key, -xe(h) + (i + 0.5) * w, h - 0.03, 0, w - 0.012, (o.capH || 0.3) * (0.92 + r() * 0.16), capW, mul(C(o.capTint || Lt.tint), 0.97 + r() * 0.14), { bev: 0.055, jit: 0.025 }); }
  else if (o.cap === 'straw') { const n = Math.ceil(len / 0.9); K.grid('thatch', n, 6, (u, v) => { const x = lerp(-xe(h) - 0.1, xe(h) + 0.1, u), a = v * 2 - 1, k = h1(Math.round(u * n) * 3.1 + Math.round(v * 6)); return [x, h + 0.34 * (1 - Math.abs(a) ** 1.7) - (Math.abs(a) > 0.99 ? 0.14 + k * 0.1 : 0) + k * 0.05, a * (zt + 0.3)]; }, (u, v) => mul(C(STRAW), lerp(1.05, 0.55, Math.abs(v * 2 - 1) ** 3)), { out: p => [0, 1, p[2] * 2], uv: (u, v) => [u * len / 2.2, Math.abs(v - 0.5) * 0.9] }); }
  else if (o.cap === 'mud') { const n = Math.ceil(len / 1.4); K.grid(Lt.key, n, 4, (u, v) => { const a = v * 2 - 1; return [lerp(-xe(h), xe(h), u), h + 0.2 * (1 - a * a) + (h1(Math.round(u * n)) - 0.5) * 0.07 - (Math.abs(a) > 0.99 ? 0.06 : 0), a * (zt + 0.1)]; }, ct, { out: p => [0, 1, p[2] * 2], lu: len, lv: 1 }); }
  if (o.quoins) for (const s of [1, -1]) if (o.quoins === true || o.quoins === s) quoinStack(K, s * len / 2, 0, h, t, bat, -s, Lt.key, layers, endBat);
  if (o.band) { const { y, h: bh, key: bk = 'gold', tint: bt = GOLD, d = 0.05 } = o.band; for (const s of o.band.sides || [1]) { const n = Math.max(1, Math.round(len / 1.1)), w = xe(y) * 2 / n; for (let i = 0; i < n; i++) K.at(-xe(y) + (i + 0.5) * w, y, zf(y, s), [-s * bat, 0, 0], () => K.block(bk, 0, 0, s * d * 0.4, w - 0.012, bh, d, mul(C(bt), 0.94 + r() * 0.12), { bev: 0.018, jit: 0.006 })); } }
  if (collide) { const cOpt = { climb: o.climb !== false, tag: o.tag || null }; let x = -len / 2; for (const d of doors) { const a = d.at - d.w / 2, e = d.at + d.w / 2; if (a - x > 0.05) K.col((a + x) / 2, 0, 0, a - x, h, t, cOpt); if (h - d.h > 0.1) K.col(d.at, d.h, 0, d.w, h - d.h, t, cOpt); x = e; } if (len / 2 - x > 0.05) K.col((len / 2 + x) / 2, 0, 0, len / 2 - x, h, t, cOpt); }
}
/** alternating header/stretcher corner stones */
function quoinStack(K, x, z, h, t, bat, dir, key, layers) { let y = 0, i = 0; const r = K.r; while (y < h - 0.2) { const hh = Math.min(h - y, 0.42 + r() * 0.2), w = i++ % 2 ? 1.05 : 0.6, L = layers.find(q => y + 0.1 < q.y1) || layers[0]; if (/ashlar|poly|field/.test(L.key)) K.block(L.key, x + dir * (w / 2 - 0.04), y, z, w, hh - 0.012, t - bat * 2 * (y + hh / 2) + 0.07, mul(C(L.tint), 0.96 + r() * 0.12), { bev: 0.06, jit: 0.02 }); y += hh; } }

/** square corner quoins for a frustum building */
function corner(K, x, z, h, bat, key, tint, h0 = 0) { let y = h0, i = 0; const r = K.r, sx = -Math.sign(x), sz = -Math.sign(z); while (y < h - 0.15) { const hh = Math.min(h - y, 0.42 + r() * 0.22), a = i++ % 2, w = a ? 1.1 : 0.62, d = a ? 0.62 : 1.1, off = bat * (y + hh / 2) - 0.022; K.block(key, x + sx * (w / 2 + off), y, z + sz * (d / 2 + off), w, hh - 0.01, d, mul(C(tint), 0.95 + r() * 0.13), { bev: 0.06, jit: 0.018 }); y += hh; } }

/**
 * Four-walled hall, long axis X, front +Z. o:{len,w,h,t,bat,key,tint,layers,front:[doors],back:[doors],left,right,windowsF,niches,roof:{rise,hip,over,..}|null, gableWin}
 */
export function hall(K, o) {
  const { len, w, h, t = 0.85, bat = 0.06 } = o, R = o.roof, rise = R ? R.rise ?? w * 0.6 : 0, hip = R && R.hip, ry = Math.PI / 2, base = { h, t, bat, key: o.key, tint: o.tint, tint2: o.tint2, layers: o.layers, lintelKey: o.lintelKey, lintelTint: o.lintelTint, climb: o.climb };
  const nich = (L) => o.niches === false ? 0 : Math.max(0, Math.round(L / (o.nicheGap || 2.2)));
  K.at(0, 0, w / 2 - t / 2, 0, () => wallRun(K, { ...base, len, endBat: bat, doors: o.front || [], windows: o.windowsF, nichesB: nich(len - 2), nichesF: o.outerNiches ? nich(len - 2) : 0, band: o.band }));
  K.at(0, 0, -w / 2 + t / 2, Math.PI, () => wallRun(K, { ...base, len, endBat: bat, doors: o.back || [], windows: o.windowsB, nichesB: nich(len - 2), band: o.band }));
  for (const s of [1, -1]) K.at(s * (len / 2 - t / 2 - 0.015), 0, 0, s * ry, () => wallRun(K, { ...base, len: w - t * 1.1, doors: (s > 0 ? o.right : o.left) || [], nichesB: nich(w - 3), gable: R && !hip ? rise * (1 - t / w) - 0.1 : 0, windows: o.gableWin && !hip ? [{ at: 0, y: h + rise * 0.18, w: 0.8, h: 1.1 }, ...(w > 9 ? [{ at: -w * 0.2, y: h + 0.35, w: 0.6, h: 0.9 }, { at: w * 0.2, y: h + 0.35, w: 0.6, h: 0.9 }] : [])] : [], endL: false, endR: false, band: o.band ? { ...o.band } : null }));
  if (o.quoins !== false) { const L = (o.layers || [{ key: o.key || 'ashlar', tint: o.tint || STONE.granite, y1: h }])[0]; if (/ashlar|poly|field/.test(L.key)) for (const a of [1, -1]) for (const b of [1, -1]) corner(K, a * len / 2, b * w / 2, Math.min(h, L.y1), bat, L.key, L.tint); }
  if (o.floor !== false) K.poly(o.floorKey || 'plaster', [[-len / 2 + 0.3, 0.03, w / 2 - 0.3], [len / 2 - 0.3, 0.03, w / 2 - 0.3], [len / 2 - 0.3, 0.03, -w / 2 + 0.3], [-len / 2 + 0.3, 0.03, -w / 2 + 0.3]], C(o.floorTint || '#c99a66', 0.8), { n: [0, 1, 0] });
  if (R) {
    thatch(K, { len, w, y: h, rise, hip: hip ? (R.hipRun || w * 0.42) : 0, over: R.over ?? 0.9, tint: R.tint, T: R.T, gold: R.gold });
    const n = Math.max(2, Math.round(len / (w > 9 ? 4.5 : 2.6))), cw = C(WOOD, 0.75); for (let i = 1; i < n; i++) { const x = -len / 2 + i * len / n; if (hip && Math.abs(x) > len / 2 - (R.hipRun || w * 0.42)) continue; K.tube('paint', [[x, h - 0.05, -w / 2 + 0.3], [x, h - 0.05, w / 2 - 0.3]], 0.11, cw, { sides: 5, caps: false }); for (const s of [1, -1]) K.tube('paint', [[x, h - 0.05, s * (w / 2 - 0.3)], [x, h + rise - 0.55, 0.02 * s]], 0.09, cw, { sides: 5, caps: false }); if (o.posts && i % 1 === 0) { K.tube('paint', [[x, 0, 0], [x, h + rise - 0.6, 0]], 0.19, C(WOOD, 0.9), { sides: 8, caps: false }); K.block('ashlar', x, 0, 0, 0.7, 0.22, 0.7, C(o.tint || STONE.granite), { bev: 0.06 }); K.cyl(x, 0, 0, 0.24, h, { climb: false, walk: false, cam: false }); } }
  }
}

/** Thick combed ichu thatch. Ridge along X. o:{len,w,y(wall top),rise,over,hip(run, 0=gable),T,tint,gold} */
export function thatch(K, o) {
  const { len, w, y, rise, over = 0.9, hip = 0, T = 0.55, gold = 0 } = o, W = w / 2 + over, yE = y - over * rise / (w / 2) + 0.12, yR = y + rise + 0.12, H = yR - yE, slopeL = Math.hypot(W, H), nC = clamp(Math.round(slopeL / 1.5), 3, 8), tint = C(o.tint || STRAW), xb = len / 2 + over * (hip ? 1 : 0.75), nrm = [0, W / slopeL, H / slopeL], seed = K.r() * 500, belly = 0.05 * slopeL, flare = o.flare ?? Math.min(0.75, over * rise / w);
  const slope = (run, off, xB, xT, along) => { // eave along X at z=off+run, rising to z=off
    const sl = Math.hypot(run, H), ny = run / sl, nz = H / sl, P = (x, t, d) => { const q = Math.sin(t * Math.PI) * belly * 0.6 + d, fl = Math.max(0, 1 - t * 3.2); return [x * lerp(xB, xT, t), yE + H * t + ny * q + fl * fl * flare, off + run * (1 - t) + nz * q]; };
    const nu = Math.max(3, Math.ceil(xB * 2 / (len > 60 ? 1.1 : 0.62)));
    for (let c = 0; c < nC; c++) {
      const t0 = c / nC, t1 = Math.min(1, (c + 1.25) / nC), first = c === 0, lip = first ? 0.05 : 0.15, rows = first ? 5 : 4, tb = first ? [0.02, 0, 0, 0.45, 1] : [0.02, 0, 0.4, 1], dd = first ? [-T, -T * 0.5, lip, 0.07, 0.03] : [-0.02, lip, 0.08, 0.03];
      K.grid('thatch', nu, rows - 1, (u, v) => { const j = Math.round(v * (rows - 1)), i = Math.round(u * nu), k = h1(i * 1.37 + c * 17.3 + seed + off), k2 = h1(i * 0.91 + c * 5.1 + seed), edge = j < (first ? 3 : 2); return P(u * 2 - 1, t0 + (t1 - t0) * tb[j] - (edge ? (k * 0.2 + (k2 > 0.8 ? 0.12 : 0)) / sl : 0) + (first && j === 0 ? 0.3 / sl : 0), dd[j] + (k2 - 0.5) * 0.07 * (j > 0 ? 1 : 0)); },
        (u, v) => { const j = Math.round(v * (rows - 1)), i = Math.round(u * nu), k = 0.9 + h1(i * 0.7 + c * 3 + seed) * 0.2; const s = first ? [0.34, 0.6, 1.02, 1, 0.82][j] : [0.42, 1.08, 1.0, 0.8][j]; return mul(gold && h1(i * 3.3 + c * 7) < gold ? mix(tint, C(GOLD), 0.7) : tint, s * k); },
        { whole: true, out: [0, ny, nz], uv: (u, v) => { const j = Math.round(v * (rows - 1)); return [u * xB * 2 / 2.2 + c * 0.37 + along, 0.02 + tb[j] * (t1 - t0) * sl / 2.2 + (first && j < 2 ? 0.1 : 0)]; } });
      // ragged straw tips hanging from each lip
      const step = clamp(xB * 2 / (first ? 520 : 260), first ? 0.07 : 0.13, 0.42), b = K.bk('thatch'); for (let x = -xB + 0.1; x < xB - 0.1; x += step * (0.6 + h1(x * 9.1 + c) * 0.8)) { const k = h1(x * 5.3 + c * 2.2 + seed), q = x / xB, e = 0.02 + k * 0.028 + step * 0.08, a = P(q, t0 - 0.02 / sl, lip * 0.9 + (first ? -T * 0.5 * k2f(x) : 0)), dn = (first ? 0.1 : 0.12) + k * 0.2, n = [0, ny, nz], co = mul(tint, 0.72 + k * 0.4), uu = x / 2.2; const i0 = K.vert(b, [a[0] - e, a[1] + 0.05, a[2]], n, [uu, 0.3], co), i1 = K.vert(b, [a[0] + e, a[1] + 0.05, a[2]], n, [uu + 0.05, 0.3], co), i2 = K.vert(b, [a[0] + (k - 0.5) * 0.12, a[1] - dn * nz * 0.9, a[2] + dn * ny * 0.55], n, [uu + 0.02, 0.05], mul(co, 0.85)); K.tri(b, i0, i1, i2); }
    }
    K.grid('thatch', 2, 9, (u, v) => P(u * 2 - 1, v, -T), mul(tint, 0.38), { out: [0, -ny, -nz], lu: xB * 2, lv: sl }); return P;
  };
  let P; for (const s of [0, Math.PI]) K.at(0, 0, 0, s, () => { P = slope(W, 0, xb, xb - hip, s); });
  if (hip) { for (const s of [1, -1]) K.at(s * (xb - hip), 0, 0, s * Math.PI / 2, () => slope(hip, 0, W, 0.02, s * 3.3)); for (const s of [1, -1]) for (const q of [1, -1]) { const pts = Array.from({ length: 9 }, (_, i) => { const a = P(s, i / 8, 0.02); return [a[0] + s * 0.02, a[1] - 0.03, a[2] * q]; }); K.tube('thatch', pts, t => 0.27 - t * 0.04, pts.map((_, i) => mul(tint, i % 2 ? 0.98 : 0.84)), { sides: 7 }); for (let i = 1; i < 8; i += 2) { const c = pts[i]; K.ball('rope', c[0], c[1], c[2], 0.285, C(ROPE, 0.85), { sides: 7, rings: 3, sy: 0.3 }); } } }
  else for (const s of [1, -1]) for (const q of [1, -1]) K.grid('thatch', 8, 3, (u, v) => { const p = P(s, u, lerp(-T, 0.1, v)); return [p[0] + Math.sin(v * Math.PI) * 0.1 * s + (h1(u * 31 + v * 7) - 0.5) * 0.06, p[1], p[2] * q]; }, (u, v) => mul(tint, 0.45 + v * 0.45), { out: [s, 0, 0], uv: (u, v) => [v * 0.3, u * slopeL / 2.2] });
  // ridge roll, ties and net ropes
  const hx = xb - hip + (hip ? 0.15 : 0.1), nr = Math.max(3, Math.ceil(hx * 2 / 0.8)), rr = 0.34 + Math.min(0.14, w * 0.012); K.grid('thatch', nr, 8, (u, v) => { const a = lerp(-0.35, Math.PI + 0.35, v), k = h1(Math.round(u * nr) * 2.7 + seed), q = rr * (1 + k * 0.14) * (Math.abs(u - 0.5) > 0.499 ? 0.75 : 1); return [lerp(-hx, hx, u), yR - 0.1 + Math.sin(a) * q * 1.05, Math.cos(a) * q * 1.25]; }, (u, v) => mul(gold ? mix(tint, C(GOLD), 0.55) : tint, lerp(0.7, 1.12, Math.sin(v * Math.PI))), { out: p => [0, p[1] - yR + 0.1, p[2]], uv: (u, v) => [v * 0.8, u * hx * 2 / 2.2] });
  for (const s of [1, -1]) K.ball('thatch', s * hx, yR - 0.06, 0, rr * 1.02, mul(tint, 0.8), { sides: 8, rings: 5 });
  const rope = C(ROPE, 0.8), gap = clamp(len / 46, 1.3, 2.6), n = Math.max(2, Math.round(hx * 2 / gap));
  for (let i = 0; i <= n; i++) { const x = lerp(-hx + 0.25, hx - 0.25, i / n), arc = d => Array.from({ length: 7 }, (_, j) => { const a = lerp(-0.3, Math.PI + 0.3, j / 6); return [x + (j / 6 - 0.5) * d, yR - 0.1 + Math.sin(a) * (rr * 1.05 + 0.07), Math.cos(a) * (rr * 1.25 + 0.08)]; }); K.tube('rope', arc(0.34), 0.035, rope, { sides: 4, caps: false }); K.tube('rope', arc(-0.34), 0.035, rope, { sides: 4, caps: false });
    for (const s of [1, -1]) K.tube('rope', Array.from({ length: 6 }, (_, j) => { const p = P(0, lerp(0.99, 0.02, j / 5), j === 5 ? 0.1 : 0.2); return [x * (hip ? 1 : 1), p[1], p[2] * s]; }), 0.028, rope, { sides: 4, caps: false }); }
  for (const t of [0.3, 0.66]) for (const s of [1, -1]) { const p = P(1, t, 0.17); K.tube('rope', [[-p[0], p[1], p[2] * s], [p[0], p[1], p[2] * s]], 0.032, rope, { sides: 4, caps: false }); }
  // walkable roof
  for (const s of [0, Math.PI]) K.at(0, 0, 0, s, () => K.col(0, y + 0.2, w / 4, Math.max(1, (xb - hip * 0.5) * 2), rise, w / 2, { ry: Math.PI, ramp: true, cam: false, tag: 'roof' }));
}
/** round roof */
export function thatchCone(K, { r, y, rise, over = 0.6, T = 0.4, tint }) {
  const R = r + over, yE = y - over * rise / r + 0.1, H = y + rise - yE, c = C(tint || STRAW), nC = clamp(Math.round(Math.hypot(R, H) / 1.1), 3, 6), sl = Math.hypot(R, H), nu = Math.ceil(R * 8), seed = K.r() * 99;
  for (let q = 0; q < nC; q++) { const t0 = q / nC, t1 = Math.min(1, (q + 1.2) / nC), tb = q ? [0.02, 0, 0.4, 1] : [0.1, 0, 0.4, 1], dd = q ? [0, 0.13, 0.07, 0.02] : [-T, 0.05, 0.07, 0.02]; K.grid('thatch', nu, 3, (u, v) => { const j = Math.round(v * 3), a = u * Math.PI * 2, k = h1((Math.round(u * nu) % nu) * 1.9 + q * 11 + seed), t = t0 + (t1 - t0) * tb[j] - (j < 2 ? k * 0.05 : 0), d = dd[j] + Math.sin(t * Math.PI) * 0.2, rr = Math.max(0.02, R * (1 - t) + H / sl * d); return [Math.sin(a) * rr, yE + H * t + R / sl * d, Math.cos(a) * rr]; }, (u, v) => mul(c, [q ? 0.42 : 0.3, 1.06, 1, 0.8][Math.round(v * 3)] * (0.92 + h1(Math.round(u * nu) * 2.1 + q) * 0.16)), { out: p => [p[0], 0.8, p[2]], uv: (u, v) => [u * Math.PI * 2 * R / 2.2, 0.02 + tb[Math.round(v * 3)] * (t1 - t0) * sl / 2.2] }); }
  K.ball('thatch', 0, y + rise + 0.05, 0, 0.3, mul(c, 0.95), { sy: 1.5 }); for (const d of [0.16, 0.27]) K.tube('paint', Array.from({ length: 11 }, (_, i) => [Math.sin(i / 10 * 6.283) * (0.2 + d * 0.5), y + rise - d, Math.cos(i / 10 * 6.283) * (0.2 + d * 0.5)]), 0.035, C(ROPE, 0.8), { sides: 4, caps: false });
  K.cyl(0, y + 0.2, 0, r * 0.66, rise * 0.45, { climb: true, tag: 'roof' });
}

/** Clip convex polygon to halfplane (p-m).n<=0 */
function clip(P, mx, my, nx, ny) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[0] - mx) * nx + (a[1] - my) * ny, db = (b[0] - mx) * nx + (b[1] - my) * ny; if (da <= 0) o.push(a); if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }
/** Real cyclopean masonry: every stone is its own pillowed polygon. Spans x0..x1, 0..h, face z(y) toward +Z. o:{base,top: stone sizes, key,tint,pillow,bat,hero} */
export function boulders(K, x0, x1, h, zAt, o = {}) {
  const r = K.r, base = o.base || 2, top = o.top || 0.9, key = o.key || 'rock', tint = C(o.tint || STONE.limestone), pil = o.pillow ?? 0.14, pts = [], L = x1 - x0; let y = 0, row = 0;
  while (y < h - 0.05) { let sz = lerp(base, top, Math.pow(clamp(y / h), 0.7)); if (h - y < sz * 1.35) sz = h - y; const n = Math.max(1, Math.round(L / (sz * (1.0 + r() * 0.2)))), w = L / n; for (let i = 0; i < n; i++) pts.push([x0 + (i + 0.5 + (n > 1 ? (r() - 0.5) * 0.42 : 0)) * w, y + sz / 2 + (r() - 0.5) * sz * 0.5, sz]); y += sz; row++; }
  const b = K.bk(key), bt = o.bat || 0.1, nz = [0, bt, 1];
  for (const p of pts) {
    const sk = o.sk || [0, 0]; let P = [[x0, 0], [x1, 0], [x1 + sk[1] * h, h], [x0 + sk[0] * h, h]]; const R = (p[2] * 2.6) ** 2 + 9; for (const q of pts) { if (q === p) continue; const dx = q[0] - p[0], dy = q[1] - p[1]; if (dx * dx + dy * dy > R * 2) continue; P = clip(P, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, dx, dy); } if (P.length < 3) continue;
    // chamfer sharp corners for a hand-dressed outline
    const Q = []; for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], c = P[i], e = P[(i + 1) % P.length], k = Math.min(0.22, 0.075 * p[2] / Math.max(0.3, Math.min(Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(e[0] - c[0], e[1] - c[1])))); Q.push([c[0] + (a[0] - c[0]) * k, c[1] + (a[1] - c[1]) * k], [c[0] + (e[0] - c[0]) * k, c[1] + (e[1] - c[1]) * k]); } P = Q;
    const cx = P.reduce((s, q) => s + q[0], 0) / P.length, cy = P.reduce((s, q) => s + q[1], 0) / P.length, v = 0.86 + r() * 0.24, hue = (r() - 0.5) * 0.1, co = [tint[0] * v * (1 + hue), tint[1] * v, tint[2] * v * (1 - hue)], bulge = pil * (0.7 + r() * 0.6) * Math.min(1.4, p[2] * 0.7), tip = (r() - 0.5) * 0.05, uo = r() * 5;
    const ring = (ins, dz, k, nk, edge) => P.map(q => { const dx = cx - q[0], dy = cy - q[1], l = Math.hypot(dx, dy) || 1, s = Math.min(0.85, ins / l), X = q[0] + dx * s, Y = q[1] + dy * s, n = [-dx / l * nk, -dy / l * nk + bt, 1 - nk * 0.55]; const gy = lerp(0.8, 1.04, clamp(Y / h * 1.4)); return K.vert(b, [X, Y, zAt(Y) + dz + (X - cx) * tip], n, [X / 3.2 + uo, Y / 3.2 + uo], mul(co, k * gy)); });
    const s = Math.min(1, p[2] * 0.7), A = ring(0.006, -0.1 * s - 0.04, 0.34, 0.9), B1 = ring(0.03 * s + 0.008, bulge * 0.3, 0.86, 0.7), B2 = ring(0.11 * s, bulge * 0.8, 1.0, 0.3), B3 = ring(0.34 * s, bulge, 1.05, 0.06), cen = K.vert(b, [cx, cy, zAt(cy) + bulge * 1.04], nz, [cx / 3.2 + uo, cy / 3.2 + uo], mul(co, 1.05)), N = P.length;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (const [U, D] of [[A, B1], [B1, B2], [B2, B3]]) { K.tri(b, U[i], U[j], D[i]); K.tri(b, U[j], D[j], D[i]); } K.tri(b, B3[i], B3[j], cen); }
  }
}

/** Solid flight rising toward -Z from z=0 (front foot) ; returns run length */
export function flight(K, { w, h, steps, run = 0.34, key = 'ashlar', tint = STONE.granite, rails = true, collide = true, solid = true }) {
  const n = steps || Math.max(1, Math.round(h / 0.2)), sh = h / n, r = K.r, L = n * run; for (let i = 0; i < n; i++) { const m = Math.max(1, Math.round(w / 1.6)); let x = -w / 2; for (let j = 0; j < m; j++) { const ww = j === m - 1 ? w / 2 - x : w / m * (0.85 + r() * 0.3); K.block(key, x + ww / 2, solid && i > 1 ? i * sh - sh : 0, -i * run - run * 0.75, ww - 0.008, solid && i > 1 ? sh * 2 : (i + 1) * sh, run * 1.5, mul(C(tint), 0.94 + r() * 0.14), { bev: 0.03, noBottom: true, jit: 0.008, top: 1.1 }); x += ww; } }
  if (rails) for (const s of [1, -1]) { const rw = 0.45; K.poly(key, [[s * (w / 2 + rw), 0, 0.15], [s * (w / 2 + rw), 0, -L], [s * (w / 2 + rw), h + 0.35, -L], [s * (w / 2 + rw), 0.35, 0.15]], [mul(C(tint), 0.8), mul(C(tint), 0.8), C(tint), C(tint)], { n: [s, 0, 0] }); const m = Math.max(1, Math.round(Math.hypot(L, h) / 1.5)), an = Math.atan2(h, L), sl = Math.hypot(L + 0.15, h) / m; for (let i = 0; i < m; i++) { const q = (i + 0.5) / m; K.at(s * (w / 2 + rw / 2), q * h + 0.14, 0.15 - q * (L + 0.15), [an, 0, 0], () => K.block(key, 0, 0, 0, rw + 0.06, 0.34, sl - 0.01, mul(C(tint), 1 + r() * 0.1), { bev: 0.05 })); } K.poly(key, [[s * (w / 2 + rw), 0, 0.15], [s * w / 2, 0, 0.15], [s * w / 2, 0.35, 0.15], [s * (w / 2 + rw), 0.35, 0.15]], C(tint), { n: [0, 0, 1] }); }
  if (collide) { const c = Math.min(0.55, L * 0.2); K.col(0, 0, -(L - c) / 2 + 0.1, w, h, L - c + 0.2, { ry: Math.PI, ramp: true, climb: false, tag: 'stairs' }); K.col(0, 0, -L + c / 2 - 0.2, w, h, c + 0.5, { climb: false, tag: 'stairs' }); } return L;
}

/** Battered solid platform (frustum) with paved/turf top and cap course. Centre at origin. */
export function platform(K, { w, d, h, bat = 0.12, key = 'ashlar', tint = STONE.granite, top = 'pave', topTint = '#e2cfa6', cap = true, skipFront = null, niches = 0, collide = true, boulder = null, gate = null }) {
  const r = K.r; for (let s = 0; s < 4; s++) { const L = s % 2 ? d : w, D = s % 2 ? w : d; K.at(0, 0, 0, s * Math.PI / 2, () => {
    if (boulder) { const nn = Math.max(1, Math.round(L / 14)); for (let i = 0; i < nn; i++) boulders(K, -L / 2 + i * L / nn, -L / 2 + (i + 1) * L / nn, h, y => D / 2 - bat * y, { base: boulder, top: boulder * 0.5, key: 'rock', tint, bat }); K.poly('polygonal', [[-L / 2, 0, D / 2 - 0.1], [L / 2, 0, D / 2 - 0.1], [L / 2 - bat * h, h, D / 2 - bat * h - 0.1], [-L / 2 + bat * h, h, D / 2 - bat * h - 0.1]], mul(C(tint), 0.35), { n: [0, bat, 1] }); }
    else { const c0 = mul(C(tint), 0.76), c1 = mul(C(tint), 1.02); K.poly(key, [[-L / 2, 0, D / 2], [L / 2, 0, D / 2], [L / 2 - bat * h, h, D / 2 - bat * h], [-L / 2 + bat * h, h, D / 2 - bat * h]], [c0, c0, c1, c1], { n: [0, bat, 1] }); }
    if (cap) { const LL = L - bat * h * 2 + 0.16, n = Math.max(1, Math.round(LL / 1.9)); for (let i = 0; i < n; i++) K.block(key === 'plaster' ? 'ashlar' : key, -LL / 2 + (i + 0.5) * LL / n, h - 0.34, D / 2 - bat * h - 0.27, LL / n - 0.012, 0.38 + r() * 0.03, 0.7, mul(C(tint), 1 + r() * 0.12), { bev: 0.055, jit: 0.02 }); }
  }); if (/ashlar|poly|field/.test(key) && s < 4) { const a = [1, 1, -1, -1][s], b = [1, -1, -1, 1][s]; if (!boulder) corner(K, a * w / 2, b * d / 2, h - 0.34, bat, key, tint); } }
  const tw = w / 2 - bat * h - 0.05, td = d / 2 - bat * h - 0.05; K.poly(top, [[-tw, h, td], [tw, h, td], [tw, h, -td], [-tw, h, -td]], C(topTint), { n: [0, 1, 0] }); if (collide) K.col(0, 0, 0, w - bat * h, h, d - bat * h, { tag: 'platform' });
}
