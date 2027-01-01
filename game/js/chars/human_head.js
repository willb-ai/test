// Sculpted heads: an SDF face is ray-projected onto a face-shaped grid with real eyelid and lip openings, then painted in atlas space.
// FACE params (all about -1..1, 0 = average handsome): jaw chin chinL cheek hollow brow noseL noseW hook noseUp noseTip broken eye tilt lid lip mouthW head long fat neck
// browT (thickness) browA (angle: + fierce, - gentle) age 0..1 scar patch female child royal paint tornEar
import { BIND } from './rig.js';
import { BI, EYE, clamp, lerp, ss, TAU, sin, cos, nrm, crs, add, rgb, hex, mix, shade, rgba } from './human_build.js';
const HJ = BIND.head, PI = Math.PI, abs = Math.abs, hyp = Math.hypot;
const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? Math.min(a, b) - h * h / (4 * k) : Math.min(a, b); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const p = x / a, q = y / b, r = z / c, k0 = Math.sqrt(p * p + q * q + r * r), k1 = Math.sqrt(p * p / (a * a) + q * q / (b * b) + r * r / (c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hyp(px - dx * h, py - dy * h, pz - dz * h) - lerp(ra, rb, h); };
const bump = (x, s) => Math.exp(-x * x / (2 * s * s));
// surface coordinate s (metres, arc-ish height) -> ray origin y + elevation
const S0 = -0.030, S1 = 0.112, SU = 0.05, ST = 0.118, SMIN = -0.1, SMAX = S1 + ST;
export const MOUTH = -0.0035;

export function makeHead(f0 = {}, EYESCALE = 1.1) {
  const f = { jaw: 0, chin: 0, chinL: 0, cheek: 0, hollow: 0, brow: 0, noseL: 0, noseW: 0, hook: 0, noseUp: 0, noseTip: 0, broken: 0, eye: 0, tilt: 0, lid: 0, lip: 0, mouthW: 0, head: 0, long: 0, fat: 0, neck: 0, browT: 0, browA: 0, age: 0, female: 0, child: 0, ...f0 };
  const F = f.female, C = f.child, M = 1 - Math.max(F, C), er = EYE.r * (1 + f.eye * .05 + F * .075 + C * .1), ex = EYE.x, ey = EYE.y, ez = EYE.z + (F + C) * .002 - f.brow * .0012;
  const HW = 1 + f.head * .07 - F * .015, jw = .0485 + f.jaw * .0085 - F * .0075 - C * .006 + f.fat * .0075, jy = -.001 + f.jaw * -.003 + F * .005 + C * .006, chx = .0125 + f.chin * .004 + f.jaw * .002 - F * .005, chy = -.0385 - f.long * .0055 - f.chinL * .005 + F * .003 + C * .009, chz = .0795 + f.chin * .004 - F * .002 - C * .006, jr = .0165 + f.fat * .004 - F * .0015 + f.jaw * .0008;
  const nz = .0005 + f.noseL * .0078 - F * .004 - C * .0065, nty = .0225 + f.noseUp * .003 - f.hook * .0025 + F * .002 + C * .004, nw = 1 + f.noseW * .3 - F * .14 - C * .08, tr = (.0088 + f.noseTip * .0024) * (1 - F * .1);
  const cb = .0015 * (1 + f.cheek) + .001, lipU = .0052 * (1 + f.lip * .26) + F * .0006, lipL = .0066 * (1 + f.lip * .26) + F * .0006, mw = .0238 + f.mouthW * .003 - F * .0015 - C * .004, bz = .0905 + f.brow * .0028 - F * .0035 - C * .005;
  const sdf = (x, y, z) => {
    const ax = abs(x);
    let d = ell(ax, y - .0895, z + .007, .0752 * HW, .087, .0965); d = smin(d, ell(ax, y - .1, z - .032, .0615 * HW, .05, .0585 - F * .001), .02);            // cranium, forehead
    d = smin(d, ell(ax, y - .026 + f.long * .002, z - .030, .0555 + f.fat * .006 - f.long * .002, .071 + f.long * .0045, .0575), .03);                               // facial block
    d = smin(d, cap(ax, y, z, jw, jy, .006, chx, chy, chz - .006, jr, .0135), .026);                                                        // mandible
    d = smin(d, ell(ax - chx * .55, y - chy - .002, z - chz, .0125 + f.chin * .002, .0125, .0125 - F * .002), .014);                                    // chin
    d = smin(d, ell(ax - .0415 - f.cheek * .0008, y - .0325, z - .0560, .0200 + f.cheek * .0022, .0135, .0215 + cb), .026);                                                // zygomatic
    d = smin(d, cap(ax, y, z, .004, .0735, bz + .0005, .043, .0775, bz - .0165, .0078 + f.brow * .0012, .0072), .015);                                              // brow ridge
    d = smax(d, -ell(ax - .0565, y - .0885, z - .074, .016, .024, .016), .018);                                                            // temple plane
    const ho = (.15 * M + f.hollow) * .0022 - f.fat * .003; if (ho > 0) d += ho * bump(ax - .046, .0135) * bump(y - .004, .019) * ss(.02, .05, z);    // cheek hollow
    d = smax(d, -ell(ax - ex, y - .0565, z - .1045, .0180, .0120, .0165), .011);                                                                 // orbit
    d = smin(d, hyp(ax - ex, (y - ey) * 1.12, z - ez) - er * 1.085, .0055);                                                                         // lidded eyeball
    d -= (.0009 + f.age * .0016) * bump(ax - .030, .010) * bump(y - .0435, .0035);                                                                  // lower lid bag
    // nose (bends if broken)
    const nx = abs(x - f.broken * .0022 * bump(y - .046, .016) + f.broken * .0008 * bump(y - .02, .01)), hk = f.hook * .0046 * bump(y - .050, .0105) + f.broken * .0018 * bump(y - .047, .006);
    let n = cap(nx * (1.12 - .1 * F), y, z, 0, .0745, .0895 - C * .003, 0, nty + .003, .1115 + nz, .0066, tr * .86); n -= hk; n = smin(n, ell(nx, y - nty, z - .1125 - nz, tr * 1.02 * nw, tr * .86, tr), .007);
    n = smin(n, ell(nx - .0118 * nw, y - .0188, z - .1015 - nz * .6, .0062 * nw, .0068, .0088), .0055); n = smin(n, cap(nx, y, z, .017, .034, .080, .0105 * nw, .024, .094, .008, .006), .010); n = smax(n, -ell(nx - .0062 * nw, y - .0118, z - .1055 - nz, .0034 * nw, .0042, .0058), .003);
    d = smin(d, n, .0085);
    // mouth
    d = smin(d, ell(ax, y + .004, z - .0785, .027, .0215, .0165), .014);
    const lc = ax / mw, ly = MOUTH + .0042 * (1 - .28 * lc * lc) - .0012 * bump(ax, .003), cz = .0935 - 9.5 * ax * ax;
    d = smin(d, hyp(Math.max(0, ax - mw * .8), (y - ly) * 1.15, z - cz) - lipU * clamp(1.08 - lc * lc * .72, .12, 1), .0032);
    d = smin(d, hyp(Math.max(0, ax - mw * .7), (y - MOUTH + .0058), z - cz + .0015) - lipL * clamp(1.05 - lc * lc * .85, .1, 1), .0032);
    d += .0022 * bump(ax, .0032) * bump(y - .0085, .0045) + .0024 * bump(ax, .013) * bump(y + .0185 + (chy + .0385) * -.4, .0042) + .0016 * bump(ax - mw - .0025, .0035) * bump(y - MOUTH, .004);       // philtrum, mentolabial, corners
    const fold = (f.age * .0024 + f.hollow * .0006 + f.fat * .0012 + .0003); { const t = clamp((.020 - y) / .030), lx = .0185 + t * .0125; d += fold * bump(ax - lx, .0026) * ss(.026, .018, y) * ss(-.022, -.008, y); }            // nasolabial
    if (f.age > .35) { const a = (f.age - .35) * .0017; d += a * (bump(y - .104, .0016) + bump(y - .112, .0016)) * bump(ax, .03) * ss(.05, .07, z); d -= f.age * .002 * bump(ax - .048, .012) * bump(y + .022, .008); }           // forehead lines, jowl
    d = smin(d, cap(ax, y, z, 0, -.15, -.016, 0, .03, -.02, .0565 + f.neck * .008 - F * .010 - C * .010, .051 - F * .008 - C * .008), .014);                                    // neck
    return d;
  };
  const dirOf = (phi, s) => { let y = s, e = 0; if (s > S1) { y = S1; e = (s - S1) / ST * PI / 2; } else if (s < S0) { y = S0; e = (s - S0) / SU; } return [y, e]; };
  const memo = new Map();
  const at = (phi, s) => { // outermost surface along the ray
    const K = Math.round((phi + 4) * 2e4) * 262144 + Math.round((s + 1) * 1e5); const m = memo.get(K); if (m) return m; const [oy, e] = dirOf(phi, s), ce = cos(e), dx = sin(phi) * ce, dy = sin(e), dz = cos(phi) * ce; let t = .15, d = 0;
    for (let i = 0; i < 26; i++) { d = sdf(dx * t, oy + dy * t, dz * t); if (abs(d) < .00012) break; t -= d * .86; if (t < .02) { t = .02; break; } } const p = [dx * t, oy + dy * t, dz * t]; memo.set(K, p); return p;
  };
  const nAt = (p, h = .0011) => { const [x, y, z] = p, a = sdf(x + h, y - h, z - h), b = sdf(x - h, y - h, z + h), c = sdf(x - h, y + h, z - h), d = sdf(x + h, y + h, z + h); return nrm([a - b - c + d, -a - b + c + d, -a + b - c + d]); };
  const nSoft = p => { // broad planes read cleanly under cel light: blur the gradient away from eyes, nose and lips
    const x = abs(p[0]), fe = Math.max(bump(x - ex, .016) * bump(p[1] - ey, .009), bump(x, .014) * bump(p[1] - .022, .016), bump(x, .024) * bump(p[1] + .005, .009)) * ss(.03, .07, p[2]), a = nAt(p, .0013), b = nAt(p, .0115), k = .12 + .88 * fe; return nrm([b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, b[2] + (a[2] - b[2]) * k]); };
  const ao = (p, n) => { let o = 0, w = 1; for (let i = 1; i < 5; i++) { const h = .0045 * i; o += (h - Math.max(0, sdf(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h))) * w; w *= .72; } o *= 1 - .85 * bump(abs(p[0]) - .053, .012) * bump(p[1] - .012, .022); return clamp(1 - o * 26, .35, 1); };
  // eye opening
  const open = (.0066 - f.lid * .0014 + f.eye * .0012 + F * .0009 + C * .0016) * EYESCALE, lowH = .0051 + f.eye * .0006 + C * .0008 - f.age * .0004, pin = .2, pout = .605, tl = .0016 + f.tilt * .0026;
  const sph = (phi, y, r) => { const sx = sin(phi), sz = cos(phi), cx = (phi < 0 ? -ex : ex), b = sx * cx + sz * ez, c = cx * cx + ez * ez + (y - ey) * (y - ey) - r * r, D = b * b - c, t = D > 0 ? b + Math.sqrt(D) : b; return [sx * t, y, sz * t]; };
  const lidY = (phi, up) => { const t = clamp((abs(phi) - pin) / (pout - pin)), base = ey - .0006 + lerp(-.0012, tl, t); if (t <= 0 || t >= 1) return base + (up ? .0002 : -.0002); return up ? base + open * Math.pow(sin(PI * Math.pow(t, .82)), .62) * (1 + .1 * (1 - t)) : base - lowH * Math.pow(sin(PI * Math.pow(t, 1.22)), .78); };
  const eyeT = phi => clamp((abs(phi) - pin) / (pout - pin));
  const pm = Math.atan2(mw, .0845), mouthY = phi => { const m = Math.min(1.4, abs(phi) / pm); return MOUTH + .0009 * m * m - .0005 * bump(phi, .05) - f.age * .0012 * m * m + F * .0004 * m; };
  // --- weights in head space (phi, s + position)
  const jawW = (phi, s, up) => { const a = abs(phi), m = a / pm, my = mouthY(phi), back = ss(1.75, 1.05, a), nk = ss(-.055, -.085, s); let w; if (up ?? s > my + 1e-5) w = m < 1 ? .44 * m * m * m * ss(.024, 0, s - my) : lerp(.44, ss(.026, -.034, s), ss(1, 1.5, m)) * ss(.03, .0, s - my); else w = m < 1 ? lerp(1, lerp(.44, 1, ss(0, .02, my - s)), m * m * m) : lerp(lerp(.44, 1, ss(0, .02, my - s)), ss(.024, -.03, s), ss(1, 1.6, m)); return w * back * (1 - nk); };
  const weight = (phi, s, p, lid, up) => {
    const a = [], x = abs(p[0]), S = p[0] >= 0 ? 'L' : 'R'; let rest = 1; const put = (n, w) => { w *= rest; if (w > .004) { a.push(BI[n], w); rest -= w; } };
    if (lid) put(lid[0] + S, lid[1]);
    const nk = ss(-.058, -.1, s) * .9; if (nk) put('neck', nk);
    put('jaw', jawW(phi, s, up)); const g = (cx, cy, sx, sy) => bump(x - cx, sx) * bump(p[1] - cy, sy);
    if (p[2] > .03) { put('corn' + S, .75 * g(mw, MOUTH, .0095, .010) * ss(.004, .014, x)); const bu = p[1] > .081 ? .013 : .0065, wi = .9 * g(.014, .081, .011, bu), wo = .9 * g(.042, .083, .012, bu); put('browI' + S, x < .004 ? wi * .5 : wi); if (x < .004) put('browI' + (S === 'L' ? 'R' : 'L'), wi * .5); put('browO' + S, wo); }
    a.push(BI.head, Math.max(0, rest)); return a;
  };
  const uvOf = (phi, s) => { const a = abs(phi), h = a < .78 ? a / .78 * .36 : .36 + (a - .78) / (PI - .78) * .14; let v; if (s > S1) v = lerp(.665, 1, (s - S1) / ST); else if (s < S0) v = lerp(.0, .09, (s - SMIN) / (S0 - SMIN)); else v = lerp(.09, .665, (s - S0) / (S1 - S0)); return [.5 + Math.sign(phi) * h, 1 - v]; };
  /** find phi for a given front-view x at height s */
  const phiAt = (x, s) => { let p = Math.atan2(x, .088); for (let i = 0; i < 4; i++) { const q = at(p, s); p = Math.atan2(x, Math.max(.02, q[2])); } return p; };
  return { f, sdf, at, nAt, nSoft, ao, lidY, eyeT, sph, mouthY, weight, jawW, uvOf, phiAt, er, ex, ey, ez, pin, pout, pm, mw, open, lowH, bz, chy, jw, F, C, M, hs: 1 };
}
export const toBind = (hs, p) => [HJ[0] + p[0] * hs, HJ[1] + p[1] * hs, HJ[2] + p[2] * hs];

/** adds the head skin, eyeballs, lashes, teeth, ears */
export function buildHead(B, H, cells, spec, E = B) {
  const hs = H.hs, q = B.q, f = H.f, T = p => toBind(hs, p);
  // columns
  const inner = [0, .03, .06, .092, .128, .164], out = [.66, .73, .82, .95, 1.12, 1.33, 1.6, 1.92, 2.3, 2.7, PI], ne = [11, 7, 3][q]; let half = [...inner.filter((v, i) => q < 1 || i % 2 === 0), ...Array.from({ length: ne + 1 }, (_, i) => lerp(H.pin, H.pout, i / ne)), ...out.filter((v, i) => q < 1 || i % 2 === 0)];
  const cols = [...half.slice(1).reverse().map(v => -v), ...half], nc = cols.length - 1;
  // rows: {s} or special
  const top = [.23, .2, .176, .157, .142, .13, .1205].filter((v, i) => q < 1 || i % 2 === 0), R = []; const r = (s, k) => R.push({ s, k });
  top.forEach(s => r(s)); [.112, .104, .0975, .092, .087, .0825, .0785].forEach((s, i) => (q < 1 || i % 2 === 0) && r(s)); r(.0745, 'f2'); if (q < 2) r(.0700, 'f1'); if (q < 1) r(.0668, 'f0'); r(0, 'U'); r(0, 'L'); if (q < 2) r(.0487, 'g0'); r(.0452, 'g1');
  [.041, .0365, .032, .0278, .024, .0208, .0180, .0155, .0132, .0108, .0080, .0052, .0022, -.0008].forEach((s, i) => (q < 1 || (q === 1 ? i % 2 === 0 || i > 12 : [1, 5, 9].includes(i))) && r(s)); r(0, 'MU'); r(0, 'ML');
  [-.0062, -.0090, -.0120, -.0155, -.0195, -.0245, -.030, -.038, -.046, -.054, -.063, -.074, -.088, -.1].forEach((s, i) => (q < 1 || i % 2 === 1) && r(s));
  const iU = R.findIndex(v => v.k === 'U'), iM = R.findIndex(v => v.k === 'MU'), inEye = i => { const a = Math.min(abs(cols[i]), abs(cols[i + 1])), b = Math.max(abs(cols[i]), abs(cols[i + 1])); return a >= H.pin - 1e-6 && b <= H.pout + 1e-6; }, inMouth = i => Math.max(abs(cols[i]), abs(cols[i + 1])) < H.pm * 1.02;
  // under the chin the profile jumps back to the neck: find that edge per column so the jawline is one clean contour
  const edge = cols.map(phi => { if (abs(phi) > 1.05) return null; const rad = s => { const p = H.at(phi, s); return hyp(p[0], p[2]); }; let bs = 0, bd = 0, pr = rad(-.026); for (let s = -.028; s > -.085; s -= .002) { const r = rad(s); if (pr - r > bd) bd = pr - r, bs = s; pr = r; } if (bd < .006) return null; let hi = bs + .002, lo = bs; const rh = rad(hi), rl = rad(lo); for (let k = 0; k < 7; k++) { const m = (hi + lo) / 2; rad(m) > (rh + rl) / 2 ? hi = m : lo = m; } return (hi + lo) / 2; }); for (let k = 0; k < 5; k++) { const c = edge.slice(); for (let i = 1; i < nc; i++) if (c[i] != null) edge[i] = (c[i] * 2 + (c[i - 1] ?? c[i]) + (c[i + 1] ?? c[i])) / 4; }
  const rowS = (i, j) => { const e = edge[i], s = R[j].s; if (e == null || R[j].k || s > -.02) return s; const nx = R[j + 1]?.s ?? -1, pv = R[j - 1]?.k ? 9 : R[j - 1].s; if (s > e && nx <= e) return e + .0022; if (s <= e && pv > e) return e - .0030; return s; };
  const patch = f.patch ? -1 : 0, blind = spec.blindEye || 0;
  const pts = [];
  const vert = (i, j) => {
    const phi = cols[i], row = R[j], et = H.eyeT(phi), inn = et > 0 && et < 1, lidw = Math.pow(sin(PI * et), .5); let s = rowS(i, j), p, lid = null;
    if (row.k === 'U' || row.k === 'L') { s = H.lidY(phi, row.k === 'U'); if (inn) { p = H.sph(phi, s, H.er * 1.055); lid = [row.k === 'U' ? 'lidU' : 'lidL', lidw]; } else if (et === 0 || et === 1) { const a = H.at(phi, s), b = H.sph(phi, s, H.er * 1.055), w = ss(.0, .04, abs(abs(phi) - (et ? H.pout : H.pin))); p = a.map((v, k) => lerp(hyp(b[0], b[2]) < hyp(a[0], a[2]) ? b[k] : a[k], v, w)); } }
    else if (row.k === 'MU' || row.k === 'ML') { s = H.mouthY(phi) + (row.k === 'MU' ? -.0003 : .0003); const a = H.at(phi, s), m = abs(phi) / H.pm, k = m < 1 ? (1 - m * m) * .0022 : 0; p = [a[0] - sin(phi) * k, a[1], a[2] - cos(phi) * k]; }
    else { if (inn && row.k && row.k[0] === 'f') s = Math.max(s, H.lidY(phi, 1) + { f0: .0022, f1: .0048, f2: .0085 }[row.k]); if (inn && row.k === 'g0') s = Math.min(s, H.lidY(phi, 0) - .0022); p = H.at(phi, s); if (inn && row.k) { const w = { f0: .9, f1: .55, f2: .12, g0: .8, g1: .3 }[row.k]; if (w) lid = [row.k[0] === 'f' ? 'lidU' : 'lidL', w * lidw]; } }
    return { phi, s, p, lid };
  };
  for (let j = 0; j < R.length; j++) { pts.push([]); for (let i = 0; i <= nc; i++) pts[j].push(vert(i, j)); }
  const skinC = (p, n) => { const a = H.ao(p, n); return [lerp(.50, 1, a), lerp(.36, 1, a), lerp(.36, 1, a)]; };
  const soften = (p, n) => { const k = .9 * bump(abs(p[0]) - .054, .013) * bump(p[1] - .012, .020) * ss(.0, .03, p[2]); return k > .02 ? nrm(add(n, nrm([p[0] * 1.15, .012, p[2]]), k * 1.6)) : n; }, sunk = new Map();
  B.grid(nc, R.length - 1, (u, v, i, j) => { const t = pts[j][i], n = soften(t.p, H.nSoft(t.p)), mi = abs(t.phi) < H.pm; let c = skinC(t.p, n); if (R[j].k === 'U' || R[j].k === 'L') c = [.86, .74, .74]; if (mi && (R[j].k === 'MU' || R[j].k === 'ML')) c = [.72, .55, .55]; sunk.set(j * (nc + 1) + i, n); return { p: T(t.p), w: H.weight(t.phi, t.s, t.p, t.lid, R[j].k === 'MU' ? true : R[j].k === 'ML' ? false : undefined), c, uv: H.uvOf(t.phi, t.s) }; }, { cell: cells.face, skip: (i, j) => (j === iU && inEye(i)) || (j === iM && inMouth(i) && q < 2), flip: false, diag: 0, normal: (p, n, k) => { const j = Math.floor(k / (nc + 1)), g = sunk.get(k); return (R[j].k === 'MU' || R[j].k === 'ML') && abs(cols[k % (nc + 1)]) < H.pm ? nrm(add(n, g)) : nrm(add(g, n, .12)); } });
  // lid rims, eyeballs, lashes
  const ecols = Array.from({ length: [12, 8, 4][q] + 1 }, (_, i, a) => lerp(H.pin, H.pout, i / ([12, 8, 4][q])));
  for (const sd of [1, -1]) {
    const S = sd > 0 ? 'L' : 'R'; if (patch === sd) continue;
    const n = ecols.length - 1, rim = up => B.grid(n, 1, (u, v, i, j) => { const phi = sd * ecols[i], y = H.lidY(phi, up), lw = Math.pow(sin(PI * clamp(i / n)), .5), p = H.sph(phi, y, H.er * (j ? .985 : 1.056)); return { p: T(p), w: [BI[(up ? 'lidU' : 'lidL') + S], lw, BI.head, 1 - lw], c: up ? [.16, .1, .12] : [.9, .55, .52], uv: [.5, .5] }; }, { cell: cells.skin, flip: (sd > 0) === !!up });
    if (q < 2) { rim(1); rim(0); }
    // lash line: bold tapering wedge
    if (q < 2) B.grid(n + 1, 2, (u, v, i, j) => { const t = i > n ? 1 : i / n, phi = sd * (i > n ? H.pout + .05 + (H.F ? .03 : 0) : ecols[i]), y = H.lidY(phi, 1) + (i > n ? .0006 + H.F * .0014 : 0), w = (.0009 + .0016 * Math.pow(t, .9) + H.F * .0011) * (i > n ? .15 : Math.pow(sin(PI * clamp(t * .8 + .12)), .6)), r = H.er * (j === 1 ? 1.1 : 1.05), p = i > n ? H.at(phi, y).map((v, k) => v * 1.006) : H.sph(phi, y + (j === 0 ? -.0005 : j === 1 ? w * .55 : w * 1.25), r), lw = i > n ? .25 : Math.pow(sin(PI * clamp(t)), .5); return { p: T(p), w: [BI['lidU' + S], lw, BI.head, 1 - lw], c: [.10, .07, .09], uv: [.5, .5] }; }, { cell: cells.dark, flip: sd < 0 });
    // eyeball
    const bl = blind === sd; B.grid([12, 8, 6][q], [8, 6, 4][q], (u, v) => { const a = lerp(-1.25, 1.75, u) * sd, b = lerp(.8, -.8, v), c = cos(b), d = [sin(a) * c, sin(b), cos(a) * c], p = [sd * H.ex + d[0] * H.er, H.ey + d[1] * H.er, H.ez + d[2] * H.er]; return { p: T(p), w: [BI['eye' + S], 1], c: 1, uv: [.5 + d[0] * sd * .5 / .92, .5 - d[1] * .5 / .92] }; }, { cell: bl ? cells.blind : cells.iris, flip: sd < 0, normal: (p, n) => nrm([n[0] * .5, n[1] * .5 + .15, n[2] + .25]) });
  }
  // mouth interior + teeth
  if (q < 2) {
    const M0 = MOUTH; { const nb = q ? 6 : 8; B.grid(12, nb, (u, v) => { const a = lerp(-1, 1, u), b = lerp(-1, 1, v), ed = Math.pow(1 - b * b, .5) * Math.pow(1 - a * a * .96, .5), x = a * H.mw * 1.16, y0 = M0 + (b > 0 ? .0048 * b : .0080 * b) * (1 - .55 * a * a), P = H.at(H.phiAt(x, y0), y0), z = P[2] - .0034 - ed * .034; return { p: T([x * (1 - ed * .12), y0, z]), w: [BI.jaw, ss(.5, -.5, b), BI.head, 1 - ss(.5, -.5, b)], c: [lerp(.62, .2, ed), lerp(.2, .05, ed), lerp(.22, .07, ed)], uv: [.5, .5] }; }, { cell: cells.dark, flip: true }); }
    for (const up of [1, 0]) B.grid(8, 1, (u, v) => { const a = lerp(-1, 1, u), x = a * .0172, z = .0812 - a * a * .0085, y = M0 + (up ? .0005 - v * .0052 + .003 : -.0045 + v * -.004 + .001); return { p: T([x, y, z - (up ? 0 : .0015)]), w: up ? W_head : [BI.jaw, 1], c: [1.25, 1.2, 1.1], uv: [u, v] }; }, { cell: cells.teeth, flip: false });
  }
  // ears
  if (q < 2) for (const sd of [1, -1]) buildEar(B, H, sd, cells, f.tornEar && sd < 0);
  // eyebrows: sculpted tapering clumps that ride the brow bones
  const br = spec.browColor, th = .0024 * (1 + f.browT * .5) * (1 - H.F * .45) * (1 - H.C * .4), gen = f.browA - H.F * .1;
  if (q < 2) for (const sd of [1, -1]) { const S = sd > 0 ? 'L' : 'R', nb = [10, 6][q]; B.grid(nb, 3, (u, v, i, j) => { const t = u, x = lerp(.0098, .0495 - H.F * .001, t), y = .0775 - gen * .0026 * (1 - t) * 1.6 + gen * .0022 * t + .0038 * sin(PI * Math.min(1, t * .86 + .05)) * (1 - gen * .25) - .0035 * t * t + H.F * .002, w = th * Math.pow(sin(PI * clamp(.16 + t * .84)), .75) * (1 + .5 * (1 - t)) * (1 + .12 * (i & 1)), b = lerp(1, -1, v), phi = H.phiAt(sd * x, y), p = H.at(phi, y + b * w), n2 = H.nAt(p), o = (j === 0 || j === 3) ? -.0004 : .0017 + f.browT * .0006, P = add(p, n2, o); return { p: T(P), w: [BI['browI' + S], .85 * (1 - ss(.25, .85, t)), BI['browO' + S], .85 * ss(.25, .85, t), BI.head, .15], c: .9 + .22 * (i & 1), uv: [t, v] }; }, { cell: cells.hair, flip: sd < 0 }); }
}
const W_head = [BI.head, 1];
function buildEar(B, H, sd, cells, torn) {
  const hs = H.hs, o = H.at(1.72, .046), b = nrm([.46, .1, -.9]), up = nrm([.1, 1, -.16]), n = nrm(crs(up, b)).map(v => v), N = n[0] < 0 ? n.map(v => -v) : n, K = .93 + H.f.age * .08 - H.F * .08 - H.C * .06, R = [0, .34, .58, .72, .86, .97, 1.0, .93], hh = [-.0035, -.0015, .0052, .0035, .0055, .0088, .0060, -.006], nu = [16, 9][B.q];
  B.grid(nu, R.length - 1, (u, v, i, j) => { const a = (i % nu) / nu * TAU, ca = cos(a), sa = sin(a); let rx = .0165 * (ca > 0 ? 1.05 : .72), ry = sa > 0 ? .0295 : .0285; rx *= sa < 0 ? lerp(1, .55, -sa) : 1; if (torn && sa < -.3) ry *= .62 + .25 * sin(a * 9); const r = R[j] * K, x = ca * rx * r + .004, y = sa * ry * r, h = hh[j] * (ca < -.3 && j > 2 ? .45 : 1) * (sa < -.6 ? .75 : 1); const p = [0, 1, 2].map(k => o[k] + b[k] * x + up[k] * y + N[k] * (h + .004 + x * .22)); return { p: toBind(hs, [p[0] * sd, p[1], p[2]]), w: W_head, c: [[.55, .36, .36], [.66, .46, .46], [.98, .9, .9], [.8, .64, .62], [1, .94, .94], [1.02, .98, .96], [.95, .84, .82], [.7, .5, .5]][j], uv: [.5, .5] }; }, { cell: cells.ear, flip: sd < 0 });
}

// ------------------------------------------------------------------ painting
export function paintFace(g, W, Hh, H, spec) {
  const f = H.f, skin = spec.skin, X = (x, s) => { const [u, v] = H.uvOf(H.phiAt(x, s), s); return [u * W, v * Hh]; }, pU = W * .36 / .78 / .09, // px per metre (approx, front)
    red = mix(skin, '#c0303a', .34), dk = mix(skin, '#4a1420', .5), soft = (x, s, rx, ry, c, a) => { const [cx, cy] = X(x, s); g.save(); g.translate(cx, cy); g.scale(rx * pU, ry * Hh * .575 / .142); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(c, a)); q.addColorStop(.55, rgba(c, a * .5)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
  const both = (x, s, rx, ry, c, a) => { soft(x, s, rx, ry, c, a); soft(-x, s, rx, ry, c, a); };
  g.fillStyle = skin; g.fillRect(0, 0, W, Hh);
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, rgba(shade(skin, .2), .8)); gr.addColorStop(.4, rgba(skin, 0)); gr.addColorStop(.8, rgba(mix(skin, '#7a3a3a', .35), .25)); gr.addColorStop(1, rgba(mix(skin, '#6a2a3a', .5), .7)); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  let sd = (spec.seed || 1) * 7919 % 233280; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 90; i++) { g.save(); g.translate(rnd() * W, rnd() * Hh); g.rotate((rnd() - .5) * .9); g.globalAlpha = .05; g.fillStyle = rnd() > .5 ? shade(skin, .35) : mix(skin, '#8a3a34', .5); g.beginPath(); g.ellipse(0, 0, W * (.02 + rnd() * .05), W * .011, 0, 0, TAU); g.fill(); g.restore(); }
  both(.040, .030, .026, .019, red, .5 + H.F * .12 + H.C * .15); soft(0, .024, .013, .012, red, .5); soft(0, .099, .036, .018, shade(skin, .45), .4); soft(0, .047, .0045, .018, shade(skin, .6), .5); both(.038, .0395, .013, .006, shade(skin, .5), .35);
  both(.030, .0705, .020, .0065, dk, .42); both(.021, .050, .008, .006, dk, .28); both(.031, .0455, .016, .004, mix(skin, '#7a2a44', .5), .3 + f.age * .25); soft(0, -.0165, .012, .004, dk, .35); both(.050, .004, .013, .020, dk, .16 + Math.max(0, f.hollow) * .2);
  // beard shadow
  const bs = spec.stubble || 0; if (bs) { const c = mix(spec.beardColor || '#2a2024', '#3a4250', .35); g.save(); for (let i = 0; i < 46; i++) { const t = i / 45, x = lerp(-.066, .066, t), up = abs(x) < .025 ? .010 : lerp(.006, .03, ss(.025, .064, abs(x))); soft(x, lerp(up, -.040, .5), .012, (up + .045) * .62, c, bs * .2); } for (let i = 0; i < 1500; i++) { const x = (rnd() - .5) * .128, lo = -.040, hi = abs(x) < .024 ? .0105 : lerp(.004, .034, ss(.024, .066, abs(x))), s = lerp(lo, hi, rnd()); if (abs(x) < H.mw && s > -.0125 && s < .003) continue; const [a, b] = fastX(H, x, s, W, Hh); g.fillStyle = rgba(spec.beardColor || '#241c1e', bs * .5); g.fillRect(a, b, 1.1, 2.2); } g.restore(); }
  // lips
  const lipc = mix(skin, H.F ? '#b3273c' : '#a03a40', H.F ? .58 : .42 - f.age * .1), mw = H.mw * 1.02, line = (fn, n = 20) => { for (let i = 0; i <= n; i++) { const t = lerp(-1, 1, i / n), [a, b] = X(t * mw, fn(t)); i ? g.lineTo(a, b) : g.moveTo(a, b); } }, seam = t => H.mouthY(t * H.pm);
  const top = t => seam(t) + (.0058 + f.lip * .0015 + H.F * .0008) * Math.pow(1 - t * t, .8) * (1 - .2 * Math.exp(-t * t * 40)) + .0002, bot = t => seam(t) - (.0086 + f.lip * .0019 + H.F * .0006) * Math.pow(1 - t * t, .62);
  g.fillStyle = rgba(mix(lipc, '#5a1426', .22), .85); g.beginPath(); line(top); for (let i = 20; i >= 0; i--) { const t = lerp(-1, 1, i / 20), [a, b] = X(t * mw, seam(t)); g.lineTo(a, b); } g.fill(); g.fillStyle = rgba(lipc, .8); g.beginPath(); line(seam); for (let i = 20; i >= 0; i--) { const t = lerp(-1, 1, i / 20), [a, b] = X(t * mw, bot(t)); g.lineTo(a, b); } g.fill();
  soft(0, -.0085, .010, .0022, shade(skin, .75), .5); g.strokeStyle = rgba('#3a0e18', .85); g.lineWidth = W * .0042; g.lineCap = 'round'; g.beginPath(); line(seam); g.stroke(); both(H.mw + .0008, MOUTH, .0032, .0026, dk, .7);
  // nostrils
  both(.0072 * (1 + f.noseW * .15), .0138, .0042, .0026, '#2e0c12', .95); both(.0165, .0195, .0022, .006, dk, .45);
  // eyelid crease + outline
  const crease = (sg, fn, c, a, w) => { g.strokeStyle = rgba(c, a); g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16, ph = sg * lerp(H.pin + .01, H.pout + .02, t), [u, v] = H.uvOf(ph, fn(ph, t)); i ? g.lineTo(u * W, v * Hh) : g.moveTo(u * W, v * Hh); } g.stroke(); };
  for (const sg of [1, -1]) { if (f.patch && sg < 0) continue; crease(sg, (ph, t) => H.lidY(ph, 1) + .0034 + .0012 * sin(PI * t), dk, .75, W * .0042); crease(sg, (ph, t) => H.lidY(ph, 1) + .0008, '#1c0c12', .9, W * .006); crease(sg, (ph, t) => H.lidY(ph, 0) - .0007, '#5a2026', .55, W * .0032); }
  // wrinkles: dark line with a light lip under it
  const wr = (pts, a, w = 1) => { const P = pts.map(([x, s]) => X(x, s)); for (const [dy, c, k] of [[0, '#4a1a1c', a], [W * .004, shade(skin, .6), a * .5]]) { g.strokeStyle = rgba(c, k * .62); g.lineWidth = W * .0040 * w; g.beginPath(); g.moveTo(P[0][0], P[0][1] + dy); for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; g.quadraticCurveTo(P[i][0], P[i][1] + dy, mx, my + dy); } g.lineTo(P.at(-1)[0], P.at(-1)[1] + dy); g.stroke(); } }, w2 = (pts, a, w) => { wr(pts, a, w); wr(pts.map(([x, s]) => [-x, s]), a, w); };
  const ag = f.age; if (ag > .15) { const a = ss(.1, .9, ag); w2([[.018, .0195], [.0235, .012], [.0285, .002], [.030, -.007]], .25 + a * .55, 1.1); w2([[.0525, .0605], [.0565, .0622], [.0595, .0645]], a * .6, .8); w2([[.0525, .0570], [.057, .0562], [.0605, .0552]], a * .6, .8); if (ag > .4) { w2([[.052, .0545], [.0555, .0515], [.0585, .049]], a * .5, .8); w2([[.021, .0455], [.030, .0425], [.040, .0445]], a * .6); wr([[-.034, .1005], [-.012, .1025], [.012, .1018], [.034, .1005]], a * .6); wr([[-.030, .109], [-.010, .1115], [.012, .1105], [.030, .109]], a * .55); w2([[.0042, .073], [.0048, .079], [.0040, .085]], a * .7); } if (ag > .6) { wr([[-.026, .0935], [0, .0955], [.026, .0935]], a * .45); w2([[.034, -.006], [.037, -.014], [.036, -.022]], a * .5); w2([[.044, .024], [.049, .012], [.048, .000]], a * .35); w2([[.0295, -.010], [.030, -.017], [.027, -.022]], a * .5); } }
  if (f.browA > .4) w2([[.0052, .0735], [.0058, .079], [.0048, .0835]], .4);
  if (f.scar) { g.strokeStyle = rgba('#e8b0a0', .9); g.lineWidth = W * .007; g.beginPath(); for (const [i, [x, s]] of [[-.046, .094], [-.041, .078], [-.038, .046], [-.040, .026], [-.036, .010]].entries()) { const [a, b] = X(x, s); i ? g.lineTo(a, b) : g.moveTo(a, b); } g.stroke(); g.strokeStyle = rgba('#7a2a2a', .7); g.lineWidth = W * .0025; g.stroke(); }
  if (f.paint) { g.fillStyle = rgba(f.paint, .85); for (const sg of [1, -1]) for (const [s0, s1] of [[.036, .0425], [.022, .0285]]) { g.beginPath(); const P = [[.018, s0], [.062, s0 + .006], [.062, s1 + .006], [.018, s1]].map(([x, s]) => X(sg * x, s)); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); } }
  if (f.royal) { for (const sg of [1, -1]) { soft(sg * .030, .0665, .019, .005, '#5a1a12', .55); } }
  // brow underpaint
  const bc = spec.browColor; for (const sg of [1, -1]) for (let i = 0; i < 12; i++) { const t = i / 11; soft(sg * lerp(.0095, .050, t), .0775 + .0028 * sin(PI * t) - f.browA * .0036 * (1 - t) + f.browA * .002 * t - .003 * t * t + H.F * .002, .0052, .0030 * (1 - H.F * .4) * (1.1 - .5 * t), bc, .5); }
  if (spec.freckles) for (let i = 0; i < 60; i++) { const [a, b] = X((rnd() - .5) * .1, .02 + rnd() * .028); g.fillStyle = rgba('#8a4020', .35); g.beginPath(); g.arc(a, b, W * .002, 0, TAU); g.fill(); }
}
const fastX = (H, x, s, W, Hh) => { const c = Math.round(s * 125) / 125, t = Math.round(x * 250) / 250, ph = H.phiAt(t, c), [u, v] = H.uvOf(ph + (x - t) / .088, s); return [u * W, v * Hh]; };
export function paintIris(g, W, H, col, o = {}) {
  const c = W / 2; const w = g.createRadialGradient(c, c, W * .1, c, c, W * .5); w.addColorStop(0, '#fffdf6'); w.addColorStop(.6, '#f2ece2'); w.addColorStop(1, '#b49a94'); g.fillStyle = w; g.fillRect(0, 0, W, H);
  if (o.bloodshot) { g.strokeStyle = 'rgba(178,30,30,.62)'; g.lineWidth = W * .007; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + .1, s = Math.abs(cos(a)); if (s < .45) continue; let r = W * .47, x = c + cos(a) * r, y = c + sin(a) * r * .9; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { r -= W * (.03 + .02 * ((i * 7 + k * 3) % 3)); const q = a + (((i * 13 + k * 5) % 7) - 3) * .03; g.lineTo(c + cos(q) * r, c + sin(q) * r * .9); } g.stroke(); } const q = g.createRadialGradient(c, c, W * .2, c, c, W * .5); q.addColorStop(0, 'rgba(210,60,50,0)'); q.addColorStop(1, 'rgba(190,50,40,.45)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (o.blind) { const q = g.createRadialGradient(c, c, 0, c, c, W * .23); q.addColorStop(0, '#e8eef0'); q.addColorStop(.7, '#b8c8cc'); q.addColorStop(1, '#8a9a9c'); g.fillStyle = q; g.beginPath(); g.arc(c, c, W * .22, 0, TAU); g.fill(); return; }
  const R = W * (o.big ? .25 : .225); g.fillStyle = '#120a0c'; g.beginPath(); g.arc(c, c, R * 1.08, 0, TAU); g.fill(); const q = g.createLinearGradient(0, c - R, 0, c + R); q.addColorStop(0, mix(col, '#0a0608', .7)); q.addColorStop(.45, col); q.addColorStop(1, mix(col, '#ffe0a0', .55)); g.fillStyle = q; g.beginPath(); g.arc(c, c, R * .94, 0, TAU); g.fill();
  g.strokeStyle = rgba(mix(col, '#ffe8b0', .6), .45); g.lineWidth = W * .008; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.beginPath(); g.moveTo(c + cos(a) * R * .48, c + sin(a) * R * .48); g.lineTo(c + cos(a) * R * .84, c + sin(a) * R * .84); g.stroke(); }
  g.fillStyle = '#08050a'; g.beginPath(); g.arc(c, c, R * .44, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,8,14,.45)'; g.fillRect(0, 0, W, c - R * .62); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(c - R * .36, c - R * .36, R * .25, R * .21, 0, 0, TAU); g.fill(); g.globalAlpha = .75; g.beginPath(); g.arc(c + R * .4, c + R * .42, R * .1, 0, TAU); g.fill(); g.globalAlpha = 1;
}
