// Inca roads, part 1: the line. Smooth centre line, grade profile, step plan, and roadCarve() which cuts and fills the ground under a road. Owner: roads.
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { noise2 } from '../core/noise.js';

/** What each real road type is made of. Widths in metres (docs/research/13-inca-roads.md). fill/cut = gradient of the bank the carve leaves. */
export const STYLES = {
  coast: { width: 6.5, straight: 1, surface: 'sand', edge: 'lines', stairAt: .34, sandStair: 1, smoothing: 16, fill: .3, cut: .45, depth: .1, colliders: 0 },
  valley_walled: { width: 4.4, surface: 'earth', walls: 'tapia', wallH: 2.5, trees: 1, water: 1, stairAt: 9, smoothing: 12, fill: .5, cut: .6, depth: .07, colliders: 0 },
  highland_paved: { width: 3.4, surface: 'stone', size: .42, kerb: 1, gutter: 1, drains: 17, moss: 1, stairAt: .3, smoothing: 9, fill: 6, cut: 2.2, depth: .3, retain: 1, colliders: 1 },
  stair: { width: 2.5, surface: 'stone', size: .42, kerb: 1, moss: .8, stairAt: .2, smoothing: 6, fill: 6, cut: 2.6, depth: .6, retain: 1, colliders: 1 },
  causeway: { width: 4, surface: 'stone', size: .5, kerb: 1, moss: 1, drains: 0, culverts: 11, raise: 1.15, stairAt: 9, smoothing: 22, fill: 9, cut: 3, depth: .6, retain: 1, bothWalls: 1, colliders: 1 },
  cliff_ledge: { width: 2.3, surface: 'stone', size: .62, slabby: 1, parapet: 1, moss: .35, stairAt: .28, smoothing: 7, fill: 12, cut: 7, depth: .5, retain: 1, rock: 1, colliders: 1 },
  royal: { width: 9, straight: 1, surface: 'stone', size: .66, slabby: 1, kerb: 1, walls: 'stone', wallH: 1.05, moss: .12, stairAt: .34, smoothing: 20, fill: 3, cut: 2, depth: .32, retain: 1, colliders: 1 },
  worn: { width: 2.6, surface: 'stone', size: .38, kerb: .5, moss: 1.5, missing: .42, stairAt: .36, smoothing: 7, fill: 4, cut: 1.6, depth: .22, retain: .8, colliders: 1 },
};
const H1 = (i, s) => { let x = Math.imul(i | 0, 374761393) ^ Math.imul(s | 0, 668265263); x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
export const hash = (i, j = 0, s = 0) => H1(Math.imul(i | 0, 7919) + (j | 0) * 104729, s * 31 + 17);

/** Resampled centre line with a fast nearest-point query. points: [x,z] or [x,z,y] */
export function createPath(points, { straight = 0, ds = .5, corner = 5 } = {}) {
  const P = points.map(p => Array.isArray(p) ? p : [p.x, p.z, p.y]), raw = [], n = P.length;
  if (straight || n < 3) { // ruled lines with short rounded corners
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) { raw.push(P[i].slice()); continue; }
      const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(corner, la * .45, lc * .45), A = [0, 1].map(k => b[k] + (a[k] - b[k]) * r / la), C = [0, 1].map(k => b[k] + (c[k] - b[k]) * r / lc);
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; raw.push([u * u * A[0] + 2 * u * t * b[0] + t * t * C[0], u * u * A[1] + 2 * u * t * b[1] + t * t * C[1], b[2]]); }
    }
  } else for (let i = 0; i < n - 1; i++) { // centripetal Catmull-Rom: no loops at hairpins
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)], d = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1]))), t0 = 0, t1 = i ? d(p0, p1) : d(p1, p2), t2 = t1 + d(p1, p2), t3 = t2 + (i < n - 2 ? d(p2, p3) : d(p1, p2)), q0 = i ? p0 : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]], q3 = i < n - 2 ? p3 : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]], m = Math.max(4, Math.ceil(Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / .4));
    for (let k = i ? 1 : 0; k <= m; k++) { const t = lerp(t1, t2, k / m), o = []; for (let c = 0; c < 2; c++) { const L = (a, b, ta, tb) => a + (b - a) * (t - ta) / (tb - ta), A1 = L(q0[c], p1[c], t0, t1), A2 = L(p1[c], p2[c], t1, t2), A3 = L(p2[c], q3[c], t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3); o.push(L(B1, B2, t1, t2)); } o.push(p1[2] != null && p2[2] != null ? lerp(p1[2], p2[2], k / m) : null); raw.push(o); }
  }
  const X = [], Z = [], Y = []; let L = 0; const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const N = Math.max(2, Math.round(L / ds)), st = L / N; let j = 0; for (let i = 0; i <= N; i++) { const s = Math.min(L, i * st); while (j < raw.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[j + 1]; X.push(lerp(a[0], b[0], f)); Z.push(lerp(a[1], b[1], f)); Y.push(a[2] != null && b[2] != null ? lerp(a[2], b[2], f) : null); }
  const TX = [], TZ = []; for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 2), b = Math.min(N, i + 2), x = X[b] - X[a], z = Z[b] - Z[a], l = Math.hypot(x, z) || 1; TX.push(x / l); TZ.push(z / l); }
  const CELL = 16, grid = new Map(), key = (i, k) => i * 73856093 ^ k * 19349663; let reach = 0;
  const index = R => { if (R <= reach) return; reach = R; grid.clear(); for (let i = 0; i <= N; i += 2) { const a = Math.floor((X[i] - R - 1) / CELL), b = Math.floor((X[i] + R + 1) / CELL), c = Math.floor((Z[i] - R - 1) / CELL), d = Math.floor((Z[i] + R + 1) / CELL); for (let p = a; p <= b; p++) for (let q = c; q <= d; q++) { const k = key(p, q); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(i); } } };
  const out = { s: 0, t: 0, d: 0 };
  const F = { x: 0, z: 0, tx: 0, tz: 1, nx: 0, nz: 0 };
  return {
    X, Z, Y, N, step: st, length: L, points: P,
    /** frame at distance s. n = the walker's LEFT when going along +s... (tz,-tx) */
    at(s, o = F) { const f = clamp(s / st, 0, N), i = Math.min(N - 1, f | 0), k = f - i; o.x = lerp(X[i], X[i + 1], k); o.z = lerp(Z[i], Z[i + 1], k); let tx = lerp(TX[i], TX[i + 1], k), tz = lerp(TZ[i], TZ[i + 1], k); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const ex = s < 0 ? s : s > L ? s - L : 0; o.x += tx * ex; o.z += tz * ex; o.tx = tx; o.tz = tz; o.nx = tz; o.nz = -tx; return o; },
    /** nearest point within R metres -> {s, t (signed, + = left), d} or null. The result object is reused. */
    nearest(x, z, R) { index(R); const g = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!g) return null; let b = R * R, bi = -1; for (const i of g) { const d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < b) { b = d; bi = i; } } if (bi < 0) return null; const dx = x - X[bi], dz = z - Z[bi], al = dx * TX[bi] + dz * TZ[bi], t = dx * TZ[bi] - dz * TX[bi]; out.s = clamp(bi * st + al, 0, L); out.d = Math.sqrt(b); out.t = bi === 0 && al < 0 || bi >= N - 1 && al > 0 ? Math.sign(t || 1) * out.d : t; return out; },
  };
}

/** Grade line: heights along the path, smoothed like a surveyor would, plus the plan of every step. */
export function createProfile(path, S, heightFn, hw) {
  const { N, step, X, Z, Y } = path, raw = new Float64Array(N + 1), o = {}; const own = Y.every(v => v != null);
  for (let i = 0; i <= N; i++) { if (own) { raw[i] = Y[i]; continue; } path.at(i * step, o); const c = heightFn(X[i], Z[i]); raw[i] = S.surface === 'sand' || S.raise ? c : .5 * c + .25 * (heightFn(X[i] + o.nx * hw * .7, Z[i] + o.nz * hw * .7) + heightFn(X[i] - o.nx * hw * .7, Z[i] - o.nz * hw * .7)); }
  let y = raw; const R = Math.max(1, Math.round((own ? 2 : S.smoothing) / step / 2)); for (let pass = 0; pass < 3; pass++) { const q = new Float64Array(N + 1); let s = 0; const g = i => i < 0 ? 2 * y[0] - y[Math.min(N, -i)] : i > N ? 2 * y[N] - y[Math.max(0, 2 * N - i)] : y[i]; for (let i = -R; i <= R; i++) s += g(i); for (let i = 0; i <= N; i++) { q[i] = s / (2 * R + 1); s += g(i + R + 1) - g(i - R); } y = q; }
  if (S.raise && !own) for (let i = 0; i <= N; i++) y[i] += S.raise * smooth(0, 7, i * step) * smooth(0, 7, (N - i) * step);
  if (!own) for (const c of path.points) if (c[2] != null) { // a single pinned height: lean the grade to it over 18 m each way
    let b = 0, bd = 1e9; for (let i = 0; i <= N; i++) { const d = (X[i] - c[0]) ** 2 + (Z[i] - c[1]) ** 2; if (d < bd) { bd = d; b = i; } } const dy = c[2] - y[b]; for (let i = 0; i <= N; i++) y[i] += dy * (1 - smooth(0, 18, Math.abs(i - b) * step)); }
  // where it becomes a staircase
  const steep = new Uint8Array(N + 1), w = Math.max(1, Math.round(1.5 / step)); for (let i = 0; i <= N; i++) { const a = Math.max(0, i - w), b = Math.min(N, i + w); steep[i] = Math.abs(y[b] - y[a]) / ((b - a) * step) > S.stairAt ? 1 : 0; }
  const runs = []; for (let i = 0; i <= N; i++) if (steep[i]) { let j = i; while (j < N && steep[j + 1]) j++; const last = runs[runs.length - 1]; if (last && (i - last[1]) * step < 3) last[1] = j; else runs.push([i, j]); i = j; }
  const yAt = s => { const f = clamp(s / step, 0, N), i = Math.min(N - 1, f | 0); return y[i] + (y[i + 1] - y[i]) * (f - i); };
  const steps = [], flights = [], spans = [];
  for (const [i, j] of runs) { let a = i * step, b = j * step; if (b - a < 1.6) continue; spans.push([a, b]); let s = a; while (s < b - .05) { // flights between landings, each rising the same way
      const g = Math.max(.15, Math.abs(yAt(Math.min(b, s + 2)) - yAt(s)) / Math.min(2, b - s)), want = S.sandStair ? 30 : clamp(2.5 / g, 2.4, 9); let e = b - s < want * 1.5 ? b : s + want; const ya = yAt(s), yb = yAt(e), up = yb >= ya, rise = Math.abs(yb - ya), len = e - s, grade = rise / len, r0 = clamp(.15 + .1 * grade, .16, .27), n = Math.max(1, Math.round(rise / r0)), land = S.sandStair ? 0 : Math.min(1.5, len * .24), tr = (len - land) / n, r = rise / n, base = Math.min(ya, yb), lo = up ? s : e, dir = up ? 1 : -1;
      for (let k = 0; k < n; k++) { const p = lo + dir * k * tr, q = lo + dir * ((k + 1) * tr + (k === n - 1 ? land : 0)); steps.push({ s0: Math.min(p, q), s1: Math.max(p, q), y: base + (k + 1) * r, r, dir, landing: k === n - 1 && land > .5 }); }
      flights.push({ a: s, b: e, lo, hi: lo + dir * (len - land), end: lo + dir * len, y0: base, y1: base + rise, r, n }); s = e; } }
  steps.sort((p, q) => p.s0 - q.s0);
  const stepAt = s => { let a = 0, b = steps.length - 1; while (a <= b) { const m = (a + b) >> 1, t = steps[m]; if (s < t.s0) b = m - 1; else if (s >= t.s1) a = m + 1; else return t; } return null; };
  return { yAt, y, steps, flights, spans, stepAt, isStair: s => spans.some(r => s >= r[0] && s <= r[1]), topAt: s => S.sandStair ? yAt(s) : stepAt(s)?.y ?? yAt(s) };
}

/**
 * roadCarve(points, width, opts) -> carve
 * opts: {style, height(x,z): the ground BEFORE the road (needed unless points carry [x,z,y]), smoothing, fill, cut, depth, shoulder}
 * carve(x,z,h) -> new height. carve.splat(x,z,out?) -> {path,sand,grass,..} overrides to merge. carve.dist(x,z) -> metres from the road edge (<0 on it), for flora masks.
 * Hand it on: createRoad(L, {carve, style}) so the stones sit exactly on the cut.
 */
export function roadCarve(points, width, opts = {}) {
  const S = { ...STYLES[opts.style || 'highland_paved'], ...opts }, w = width || S.width, hw = w / 2, path = createPath(points, S); let prof = null; const base = opts.height || ((x, z) => G.terrain ? G.terrain.heightAt(x, z) : 0), P = () => prof ||= createProfile(path, S, base, hw);
  const R = hw + (opts.reach || 26), sh = opts.shoulder ?? .7 + (S.gutter ? .5 : 0), dep = S.depth, plateau = S.fill > 2 ? Math.max(hw * .35, hw - .9) : hw + .8;
  const carve = (x, z, h) => { const q = path.nearest(x, z, R); if (!q) return h; const y = P().yAt(q.s), a = Math.abs(q.t), c = y - (dep + (S.raise && !S.sandStair ? .2 : 0)) * (1 - smooth(.3, 1.6, q.d - a)), e = S.depth > .2 ? 1 - smooth(hw, hw + 4, q.d - a) : 1; let v; if (h > c) v = Math.min(h, c + Math.max(0, a - hw - sh) * S.cut + Math.max(0, a - hw - sh - 3) * S.cut * .5); else v = Math.max(h, c - Math.max(0, a - plateau) * S.fill); return lerp(h, v, e); };
  const ed = (x, z) => noise2(x * .55, z * .55, 3) * .35 + noise2(x * 1.7, z * 1.7, 5) * .15;
  carve.splat = (x, z, out = {}) => { const q = path.nearest(x, z, hw + 7); if (!q) return out; const a = Math.abs(q.t) + ed(x, z), k = 1 - smooth(hw - .1, hw + .9, a);
    if (S.surface === 'sand') { if (k > 0) { out.path = Math.max(out.path || 0, k * .55); out.grass = Math.min(out.grass ?? 1, 1 - k); } return out; }
    if (k > .02) { out.path = Math.max(out.path || 0, k * (S.surface === 'earth' ? .9 : .75)); out.grass = Math.min(out.grass ?? 1, 1 - k); }
    const dust = (1 - smooth(hw + .4, hw + 3.6, a)) * .7; if (dust > 0 && !S.raise) out.dirt = Math.max(out.dirt || 0, dust); if (S.rock) { const r = 1 - smooth(hw + 3, hw + 7, a); if (r > 0) out.rock = Math.max(out.rock || 0, r); } return out; };
  carve.dist = (x, z) => { const q = path.nearest(x, z, 24); return q ? Math.abs(q.t) - hw : 24; };
  Object.assign(carve, { path, style: S, width: w }); Object.defineProperty(carve, 'profile', { get: P }); return carve;
}
