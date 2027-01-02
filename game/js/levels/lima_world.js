// LIMA world: the Governor's house at the City of the Kings as one white machine on a single axis. Owner: level lima. Static only.
// Everything that matters lies on x = 0, looking south (+Z): the last chamber, the scored threshold, the sala, its door, the stair, the court, the portal,
// the empty square, the gibbet. Stand at either end and you can see the other. The plan keeps Cieza's facts (strong house, two courts of approach, narrow inner door,
// stair, sala, chamber behind it, garden on the right hand); the scale is ours.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { mat } from '../render/materials.js';
import { K, C, mul } from '../world/monuments_kit.js';
import { limaPalaceShell } from '../world/monuments.js';
import { M } from '../world/matlib.js';
import * as P from '../world/props.js';
import { limaFirstChurch1541 } from '../world/churches.js';
import { Kit as CK } from '../world/churches_kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { altar as chAltar, retablo, candlestick } from '../world/churches_parts.js';

const PI = Math.PI, E = PI / 2, V3 = THREE.Vector3;
export const F1 = 5, F2 = 6;                                   // upper floor; the chamber stands a metre higher, up five steps
export const LINE = { x: 0, z: -20.5, y: F2, half: 1.12 };     // the scored line, jamb to jamb in the mouth of the inner doorway
export const A = {                                              // places, all on the ground they stand on
  bed: { x: -16.4, z: -10.6, y: F1 }, bedDoor: { x: -15, z: -2.7, y: F1 }, gallery: { x: -8, z: .2, y: F1 }, head: { x: 0, z: .6, y: F1 }, foot: { x: 0, z: 15, y: 0 }, court: { x: 0, z: 21, y: 0 }, gate: { x: 0, z: 40.5, y: 0 },
  sala: { x: 0, z: -9, y: F1 }, salaDoor: { x: 0, z: -2.7, y: F1 }, board: { x: -6.1, z: -7.4, y: F1 }, table: { x: 4.9, z: -11.2, y: F1 }, inner: { x: 0, z: -19.6, y: F2 }, chamber: { x: 0, z: -26, y: F2 }, stand: { x: -4.6, z: -28.6, y: F2 },
  oratory: { x: 15, z: -12.2, y: F1 }, oratoryDoor: { x: 15, z: -2.7, y: F1 }, niche: { x: 9.2, z: -1.7, y: F1 }, gardenTop: { x: 22.8, z: .3, y: F1 }, gardenFoot: { x: 22.8, z: 14, y: 0 }, arch: { x: 22.6, z: 21, y: 0 },
  oranges: { x: 31, z: 12, y: 0 }, fig: { x: 31.5, z: -24, y: 0 }, bowls: { x: 38.7, z: 18, y: 0 }, bench: { x: 27, z: -6, y: 0 },
};
export const W = { doors: {} };
/** is a point under the house's roofs? 0..1 */
export const inside = (x, y, z) => y > 4 && ((Math.abs(x) < 9.2 && z < -2.4 && z > -18.8) || (Math.abs(x) < 7.2 && z <= -18.5 && z > -33) || (x > -20.2 && x < -10 && z < -2.6 && z > -14.4) || (x > 10 && x < 20.2 && z < -2.6 && z > -19));

// ---------------------------------------------------------------- ground: the square, the sown flats, the bare hills that shut the valley
export const PLAZA = { x0: -72, x1: 82, z0: 44, z1: 214 };
const box = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1);
function height(x, z) { const d = Math.max(0, box(x, z, -90, 100, -62, 232)); const h = smooth(40, 190, d) * (18 * fbm(x / 120 + 2, z / 120, 4) + 6) + smooth(120, 420, d) * 46 * ridged(x / 210 + 4, z / 210 - 1, 4); const sc = Math.hypot(x - 150, z + 250); return h + 150 * Math.pow(Math.max(0, 1 - sc / 210), 1.25) * (1 + .18 * noise2(x / 26, z / 26)); }   // the cone of San Cristobal across the river
export const terrain = { size: 1100, segments: 96, height, palette: 'sand', dry: 1, splat: (x, z, h, s, n) => { const d = box(x, z, -74, 84, 42, 216); return d < 0 ? { sand: 1, dirt: .12 } : { sand: 1, rock: s > .5 ? .8 : 0, dirt: clamp(.5 + n) * (d < 40 ? 1 : .3) }; }, grass: null, far: [{ kind: 'hills' }] };

// ---------------------------------------------------------------- building
const LIME = C('#f3ede1'), WOOD = C('#5b3a26'), DARK = C('#2b1c14');
const soft = { bat: 0, round: .1, corner: .09, rough: .028, run: .02, step: 1.9, foot: 0, crown: .01 };
const slab = (k, x0, x1, z0, z1, y0, y1, o = {}) => k.mud('lime', (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, LIME, { ...soft, ...o });
/** hand-smoothed wall along x (or z if alongZ), b0..b1 thick, pierced by openings {at, w, h, sill} measured from y0. One continuous skin: no joints, every edge rubbed round */
const wob = (a, y, b) => .05 * (noise2(a * .31 + b * 1.7, y * .34) + .35 * noise2(a * 1.05 + 9, y * .95 + b)), RB = .07;
function wall(k, a0, a1, b0, b1, y0, y1, open = [], alongZ = false) {
  const L = LIME, pt = (a, y, b) => alongZ ? [b, y, a] : [a, y, b], nn = (a, y, b) => { const v = alongZ ? [b, y, a] : [a, y, b], l = Math.hypot(...v) || 1; return v.map(q => q / l); };
  const ops = open.map(q => ({ l: q.at - q.w / 2, r: q.at + q.w / 2, b: y0 + (q.sill || 0), t: y0 + (q.sill || 0) + q.h, sill: q.sill || 0 })), cut = (lo, hi, es) => { const v = new Set([lo, hi]); for (const e of es) { v.add(e); for (const d of [-RB, RB]) if (e + d > lo && e + d < hi) v.add(e + d); } const a = [...v].sort((x, y) => x - y), o = []; a.forEach((x, i) => { if (i) { const w = x - a[i - 1], n = Math.ceil(w / 1.5); for (let q = 1; q < n; q++) o.push(a[i - 1] + w * q / n); } o.push(x); }); return o; };
  const X = cut(a0, a1, ops.flatMap(o => [o.l, o.r])), Y = cut(y0, y1, ops.flatMap(o => [o.b, o.t]).filter(v => v > y0 + .01)), hole = (a, y) => ops.some(o => a > o.l && a < o.r && y > o.b && y < o.t);
  const edge = (a, y) => { let ea = 0, ey = 0; for (const o of ops) { if (y > o.b - .001 && y < o.t + .001) { if (Math.abs(a - o.l) < 1e-3) ea = 1; if (Math.abs(a - o.r) < 1e-3) ea = -1; } if (a > o.l - .001 && a < o.r + .001) { if (Math.abs(y - o.t) < 1e-3) ey = -1; if (o.sill && Math.abs(y - o.b) < 1e-3) ey = 1; } } return [ea, ey]; };
  const tri4 = (P, N) => { const U = P.map((p, i) => k.uv('lime', p, N[i])); let A = [0, 1, 2], B = [0, 2, 3]; const c = [0, 1, 2].map(i => 0), u = P[1].map((v, i) => v - P[0][i]), v = P[2].map((q, i) => q - P[0][i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (x[0] * N[0][0] + x[1] * N[0][1] + x[2] * N[0][2] < 0) { A = [0, 2, 1]; B = [0, 3, 2]; } for (const t of [A, B]) k.tri('lime', P[t[0]], P[t[1]], P[t[2]], N[t[0]], N[t[1]], N[t[2]], L, L, L, U[t[0]], U[t[1]], U[t[2]]); };
  for (const [b, s] of [[b0, -1], [b1, 1]]) { const V = (a, y) => { const [ea, ey] = edge(a, y), e = ea || ey ? RB * .6 : 0, d = wob(a, y, b) - e, h = .15, ga = (wob(a + h, y, b) - wob(a - h, y, b)) / (2 * h), gy = (wob(a, y + h, b) - wob(a, y - h, b)) / (2 * h); return [pt(a, y, b + s * d), nn(-ga + ea * .8, -gy + ey * .8, s)]; };
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) { if (hole((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2)) continue; const q = [V(X[i], Y[j]), V(X[i + 1], Y[j]), V(X[i + 1], Y[j + 1]), V(X[i], Y[j + 1])]; tri4(q.map(v => v[0]), q.map(v => v[1])); } }
  // reveals: both jambs, head, sill, in four strips so the rub of hands at the arris stays round
  const br = (a, y) => [b0 - wob(a, y, b0) + RB * .6, b1 + wob(a, y, b1) - RB * .6], strip = (p, q, na, ny) => { const P = (c, t) => { const [lo, hi] = br(c[0], c[1]); const b = t === 0 ? lo : t === 3 ? hi : t === 1 ? b0 + .2 : b1 - .2, k2 = t === 0 ? -.8 : t === 3 ? .8 : 0; return [pt(c[0], c[1], b), nn(na, ny, k2)]; }; for (let t = 0; t < 3; t++) { const v = [P(p, t), P(q, t), P(q, t + 1), P(p, t + 1)]; tri4(v.map(e => e[0]), v.map(e => e[1])); } };
  for (const o of ops) { const ys = Y.filter(y => y >= o.b - 1e-3 && y <= o.t + 1e-3), xs = X.filter(x => x >= o.l - 1e-3 && x <= o.r + 1e-3); for (let i = 0; i < ys.length - 1; i++) { strip([o.l, ys[i]], [o.l, ys[i + 1]], 1, 0); strip([o.r, ys[i]], [o.r, ys[i + 1]], -1, 0); } for (let i = 0; i < xs.length - 1; i++) { strip([xs[i], o.t], [xs[i + 1], o.t], 0, -1); if (o.sill) strip([xs[i], o.b], [xs[i + 1], o.b], 0, 1); } }
  for (const [a, n] of [[a0, -1], [a1, 1]]) tri4([pt(a, y0, b0), pt(a, y0, b1), pt(a, y1, b1), pt(a, y1, b0)], [0, 0, 0, 0].map(() => nn(n, 0, 0))); tri4([pt(a0, y1, b0), pt(a1, y1, b0), pt(a1, y1, b1), pt(a0, y1, b1)], [0, 0, 0, 0].map(() => [0, 1, 0]));
  // colliders: the solid runs between openings, the lintels, and a pane that stops men but not light
  const box = (p, q, lo, hi, o) => { if (q - p < .02 || hi - lo < .02) return; const c = (p + q) / 2, b = (b0 + b1) / 2, w = q - p, d = b1 - b0; alongZ ? k.col(b, lo, c, d, hi - lo, w, o) : k.col(c, lo, b, w, hi - lo, d, o); }; let p = a0; for (const o of [...ops].sort((u, v) => u.l - v.l)) { box(p, o.l, y0, y1); box(o.l, o.r, o.t, y1); if (o.sill) box(o.l, o.r, y0, o.t, { cam: false, climb: false }); p = o.r; } box(p, a1, y0, y1);
}
const plane = (k, key, x0, x1, z0, z1, y, c, nu = 1, nv = 1) => k.grid(key, nu, nv, (u, v) => [lerp(x0, x1, u), y, lerp(z1, z0, v)], c);
const beams = (k, x0, x1, z0, z1, y, n, alongX = true, s = .3) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n; alongX ? k.slab('wood', (x0 + x1) / 2, y, lerp(z0, z1, t), x1 - x0, s, s * .8, mul(WOOD, .8 + k.r() * .4), { bev: .03 }) : k.slab('wood', lerp(x0, x1, t), y, (z0 + z1) / 2, s * .8, s, z1 - z0, mul(WOOD, .8 + k.r() * .4), { bev: .03 }); } };

const mats = {};
const lime = () => mats.l ||= M('plaster', { vertexColors: true, norm: 1, bump: .5, scale: .8, dust: .1 });
const skin = (g, map) => g.traverse(m => { if (m.isMesh && m.material?.name?.startsWith('mon:')) { const n = map[m.material.name.slice(4)]; if (n) m.material = n(); } });
/** lime is repainted from world position: one skin over every slab. Chalk; a little tired at the foot; indoors it has taken the warmth of the floor */
const OCHRE = C('#c96f3c');
function repaint(g, floorAt, dado) { g.traverse(m => { if (!/:lime$/.test(m.name)) return; const p = m.geometry.attributes.position, c = m.geometry.attributes.color, n = m.geometry.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = floorAt ? floorAt(x, y, z) : 0, h = Math.max(0, y - f), q = .5 + .5 * noise2(x * .22 + z * .17, y * .3), d = Math.exp(-h * 1.3), w = inside(x, y + .1, z) ? 1 : 0, t = (1.26 + .1 * q) * (1 - .2 * d); if (dado && y < .93 && Math.abs(n.getY(i)) < .9) c.setXYZ(i, OCHRE[0] * 1.5, OCHRE[1] * 1.5, OCHRE[2] * 1.5); else c.setXYZ(i, t * (1 + .05 * w), t * (.965 - .03 * d), t * (.9 - .06 * d - .05 * w)); } c.needsUpdate = true; }); }

function house() {
  const k = new K(41), H1 = F1 + 9, H2 = F2 + 10.6;
  // the podium: one unbroken white plane with a stair cut in it
  slab(k, -21.4, 21.4, -34, 2.6, 0, F1 - .01, { step: 2.6, rough: .05, run: .05 }); slab(k, -8.4, 8.4, -34, -18.5, F1 - .2, F2 - .01);
  k.stairs('lime', 0, 0, 12.6, 7, F1, 10, LIME, { step: .2 }); for (const s of [-1, 1]) slab(k, s < 0 ? -4.9 : 3.5, s < 0 ? -3.5 : 4.9, 2.4, 13.6, 0, 6.3, { round: .16 });
  // south wall of the house: three doors and two slots
  wall(k, -21.4, 21.4, -3.4, -2, F1, H1, [{ at: -15, w: 1.5, h: 3.1 }, { at: -5.9, w: .95, h: 4, sill: 1.1 }, { at: 0, w: 2.8, h: 6.4 }, { at: 5.9, w: .95, h: 4, sill: 1.1 }, { at: 15, w: 2, h: 4.4 }]);
  // sala
  wall(k, -18.5, -3.4, -10.4, -9, F1, H1, [{ at: -9.5, w: 1.3, h: 2.9 }], true); wall(k, -18.5, -3.4, 9, 10.4, F1, H1, [{ at: -6.4, w: 1.4, h: 3.1 }], true);
  wall(k, -10.4, 21.4, -20.7, -18.5, F1, H1 + .6, [{ at: 0, w: 2.3, h: 6.3 }]); k.stairs('lime', 0, F1, -16.3, 6.4, F2 - F1, 2.2, LIME, { step: .2 });
  // the last chamber: higher than it is wide, one window over your head
  wall(k, -34, -20.7, -8.4, -7, F2, H2, [], true); wall(k, -34, -20.7, 7, 8.4, F2, H2, [], true); wall(k, -7, 7, -34, -32.5, F2, H2, [{ at: 0, w: 1.5, h: 4.2, sill: 5.2 }]); slab(k, -8.4, 8.4, -20.9, -19.3, H1 + .4, H2);
  // bedroom, oratory
  wall(k, -15.2, -2, -21.4, -20, F1, H1 - 2, [{ at: -7, w: .8, h: 2.2, sill: 1.5 }], true); wall(k, -21.4, -10.4, -15.2, -14, F1, H1 - 2); wall(k, -20.7, -2, 20, 21.4, F1, H1, [{ at: -14.2, w: 1.1, h: 3.4, sill: 3.6 }], true);
  // roofs, thick, and the beams under them
  const roof = (x0, x1, z0, z1, y) => slab(k, x0, x1, z0, z1, y, y + .5, { col: false, step: 3 }); roof(-10, 10, -19.5, -2.4, H1 - .5); roof(-8, 8, -33.6, -20, H2 - .5); roof(-21, -9.6, -15, -2.4, H1 - 2.5); roof(9.6, 21, -20, -2.4, H1 - .5);
  beams(k, -9, 9, -18.4, -3.5, H1 - .86, 13); beams(k, -7, 7, -32.4, -20.8, H2 - .9, 10, true, .34); beams(k, -20, -10.4, -14, -3.4, H1 - 2.8, 11, true, .24); beams(k, 10.4, 20, -18.5, -3.4, H1 - .8, 15, true, .26);
  // gallery: pillars, plain canopy on both wings, the middle bay left open to the sky
  for (const s of [-1, 1]) { for (const x of [5.6, 10.6, 15.6, 20.6]) slab(k, s * x - .55, s * x + .55, 1.1, 2.2, F1, F1 + 5.1, { round: .08 }); slab(k, s < 0 ? -21.6 : 4.9, s < 0 ? -4.9 : 21.6, -2.05, 2.75, F1 + 5.05, F1 + 6.2, { step: 2.6 }); for (const [a, b] of [[4.9, 5.1], [6.1, 10.1], [11.1, 15.1], [16.1, 20.1]]) slab(k, s < 0 ? -b : a, s < 0 ? -a : b, 1.5, 2, F1, F1 + .95); }
  slab(k, -21.4, -20.9, -2, 2, F1, F1 + .95); slab(k, 9.0, 10.3, -2.35, -1.95, F1 + 1.1, F1 + 1.2, { col: false });
  // garden side: landing, stair down, and the wall between court and trees with one arch through it
  slab(k, 21.4, 24.6, -2.4, 2.6, 0, F1 - .01); k.stairs('lime', 22.9, 0, 12.6, 2.8, F1, 10, LIME, { step: .2 }); slab(k, 24.3, 24.9, -2.8, 2.6, 0, F1 + .95); slab(k, 21.4, 24.9, -2.9, -2.4, 0, F1 + .95); for (let i = 0; i < 5; i++) slab(k, 24.3, 24.9, 2.6 + i * 2, 4.62 + i * 2, 0, F1 + .95 - i, { round: .05 });
  wall(k, 2.6, 34, 20.1, 21.5, 0, 6.6, [{ at: 21, w: 3, h: 4.6 }], true);
  // floors: burnished lime in the rooms, baked tile on the gallery
  const fl = p => { const t = .86 + .07 * noise2(p[0] * .6, p[2] * .6); return [t * 1.22, t * 1.0, t * .76]; }; for (const [x0, x1, z0, z1, y] of [[-20.4, 20.4, -18.9, -1.9, F1], [-7.3, 7.3, -32.8, -18.5, F2]]) plane(k, 'plaster', x0, x1, z0, z1, y + .006, fl, Math.ceil((x1 - x0) / 1.5), Math.ceil((z1 - z0) / 1.5));
  k.paving('pave', -20.9, 24.3, -2, 1.5, F1 + .012, C('#d8754a'), { size: .42, dep: .03 }); k.paving('pave', -4.9, 4.9, 1.5, 2.6, F1 + .012, C('#d8754a'), { size: .42, dep: .03 });
  plane(k, 'earth', -20.9, 24.3, -2, 1.5, F1 - .004, C('#a8815f')); plane(k, 'earth', -4.9, 4.9, 1.5, 2.6, F1 - .004, C('#a8815f'));
  // window lattices of turned cedar in the two slots; frames in the inner doorway
  for (const x of [-5.9, 5.9]) for (let i = 1; i < 4; i++) k.tube('wood', [[x - .475 + i * .2375, F1 + 1.1, -2.3], [x - .475 + i * .2375, F1 + 5.1, -2.3]], t => .022 + .008 * Math.sin(t * 60), WOOD, { sides: 6 });
  for (const s of [-1, 1]) k.slab('wood', s * 1.1, F2, -18.62, .16, 5.3, .22, WOOD, { bev: .03 }); k.slab('wood', 0, F2 + 5.2, -18.62, 2.7, .26, .3, WOOD, { bev: .04 });
  // Cedar trim, set against the plaster. Keep the original openings clear.
  const rail = (x, y, z, w, h, d, colour = WOOD) =>
    k.slab('wood', x, F1 + y, z, w, h, d, colour, { bev: .012 });
  for (const side of [-1, 1]) {
    const x = 9 * side, z = side < 0 ? -9.5 : -6.4, gap = side < 0 ? .65 : .7;
    for (const end of [-1, 1]) {
      const jamb = z + end * (gap + .105);
      rail(x, 0, jamb, .24, 3.1, .2);
      rail(x - .11 * side, 0, jamb, .055, 3.1, .09, DARK);
      rail(x, 0, jamb, .33, .26, .26, DARK);
      rail(x, 2.96, jamb, .32, .14, .27, DARK);
    }
    rail(x, 3.1, z, .28, .23, gap * 2 + .62);
    rail(x, 3.33, z, .38, .075, gap * 2 + .73, DARK);
    for (const [a, b] of [[-18.5, z - gap - .2], [z + gap + .2, -3.4]]) {
      rail(x, 0, (a + b) / 2, .18, .2, b - a, DARK);
      rail(x, .21, (a + b) / 2, .14, .035, b - a);
    }
  }
  // A narrow shelf with two corbels on the far side of the bedroom door.
  rail(-8.81, 1.02, -13.65, .53, .085, 3.05);
  for (const z of [-14.8, -12.5]) {
    rail(-8.97, .59, z, .22, .45, .13, DARK);
    rail(-8.84, .89, z, .43, .15, .14);
  }
  const g = k.build('limaHouse'); repaint(g, (x, y, z) => y >= F2 - .05 && Math.abs(x) < 8.3 && z < -20 ? F2 : y >= F1 - .05 && z < 2.7 ? F1 : 0); return g;
}
const MAP = { lime, wood: () => mats.w ||= M('wood', { vertexColors: true, norm: .9 }), plaster: () => mats.f ||= M('plaster', { vertexColors: true, norm: 1, bump: .35, rough: -.38, scale: 1.6 }), pave: () => mats.p ||= M('flagstone', { vertexColors: true, norm: 1, bump: .5, rough: -.12, scale: .6 }), cloth: () => mats.c ||= M('linen', { vertexColors: true, norm: 1, double: true, wind: .1 }), adobe: () => mats.a ||= M('adobe', { vertexColors: true, norm: 1 }), earth: () => mats.e ||= M('dirt', { vertexColors: true, norm: 1 }), poly: () => mats.s ||= M('sand_fine', { vertexColors: true, norm: 1, bump: .6 }), grass: () => mats.g ||= M('grass_lush', { vertexColors: true, norm: 1 }), rock: () => mats.r ||= mat({ vertexColors: true, rough: .04, surf: 'none' }), flat: () => mats.k ||= mat({ vertexColors: true, rough: .9 }) };

/** a leaf on a pin. open 0..1; the collider goes when it is open */
export function door(L, id, { x, y, z, w, h, ry = 0, dir = 1, open = 1, c = '#4f2f1d' }) {
  const k = new K(id.length * 7), n = Math.max(3, Math.round(w / .24)); for (let i = 0; i < n; i++) k.slab('wood', (i + .5) * w / n, 0, 0, w / n - .008, h, .09, mul(C(c), .8 + k.r() * .4), { bev: .012 }); for (const yy of [.3, h * .5, h - .45]) for (const s of [-1, 1]) { k.slab('flat', w / 2, yy, s * .055, w - .08, .13, .022, [.035, .034, .036], { bev: .006 }); for (let i = 0; i < n; i++) k.ball('flat', (i + .5) * w / n, yy + .065, s * .075, .024, .024, .02, [.08, .076, .07], { rings: 4, sides: 7 }); }
  const g = k.build('door'); skin(g, MAP); g.rotation.y = ry; L.add(g, x, y, z, ry); const cx = x + Math.cos(ry) * w / 2, cz = z - Math.sin(ry) * w / 2, col = G.world.addBox({ x: cx, y, z: cz, w, h, d: .2, ry, climb: false });
  const d = { id, g, col, t: open, set(t) { d.t = t; g.rotation.y = ry + dir * t * 1.72; col.on = t < .4; }, swing(to, dur = 1.2) { const a = d.t; let e = 0; d.off?.(); d.off = L.tick(dt => { e += dt / dur; const q = clamp(e); d.set(a + (to - a) * q * q * (3 - 2 * q)); return q < 1; }); } }; d.set(open); return W.doors[id] = d;
}

// ---------------------------------------------------------------- the town round the square: low, new, half finished
function town() {
  let k = new K(77); const r = rng(1535), parts = [], cutoff = () => { const g = k.build('limaTown'); repaint(g); parts.push(g); k = new K(77 + parts.length); }, H = (x, z, w, d, h, ry = 0) => k.at(x, 0, z, ry, () => {   // front faces local +Z
    const white = r() < .55, o = { bat: .012, round: .16, corner: .2, rough: .07, run: .07, step: 5, foot: .05 }; k.mud(white ? 'lime' : 'adobe', 0, 0, 0, w, h, d, white ? LIME : mul(C('#c9976a'), .8 + r() * .3), o); const s = d / 2 + .02;
    k.slab('flat', (r() - .5) * w * .4, 0, s, 1.3, 2.5, .1, [.03, .022, .02], { bev: .02 }); for (const q of [-.34, .34]) if (r() < .75) k.slab('flat', w * q, 1.3 + r(), s, .8, 1.1, .1, [.035, .027, .026], { bev: .02 }); if (r() < .4) k.slab('wood', w * .1, h * .62, s + .55, w * .5, .16, 1.2, WOOD, { bev: .03 }); for (let i = 0; i < w / 1.1; i++) k.tube('wood', [[-w / 2 + .6 + i * 1.1, h - .55, s - .3], [-w / 2 + .6 + i * 1.1, h - .6, s + .35]], .07, WOOD, { sides: 5 });
    if (r() < .5) k.mud(white ? 'lime' : 'adobe', w * .2, h - .2, -d * .1, w * .45, 2.4, d * .5, white ? LIME : C('#c08a5e'), { ...o, col: false });
  });
  let x = PLAZA.x0; while (x < PLAZA.x1) { const w = 9 + r() * 9; if (Math.abs(x + w / 2) > 7) H(x + w / 2, PLAZA.z1 + 5, w - .4, 9, 3.8 + r() * 2.4, PI); x += w; } cutoff();
  for (const s of [-1, 1]) { let z = PLAZA.z0 + 6; while (z < PLAZA.z1 - 6) { const w = 9 + r() * 10; if (!(s > 0 && z > 70 && z < 118)) H(s < 0 ? PLAZA.x0 - 5 : PLAZA.x1 + 5, z + w / 2, w - .4, 9, 3.6 + r() * 2.6, s < 0 ? E : -E); z += w; } cutoff(); }
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, q = 30 + r() * 60, X = (i % 2 ? PLAZA.x1 + q : PLAZA.x0 - q), Z = 30 + r() * 190; H(X, Z, 8 + r() * 6, 7 + r() * 4, 3.2 + r() * 2, a > 3 ? E : -E); }
  cutoff(); return parts;
}

// ---------------------------------------------------------------- the orange garden
function garden(L) {
  const k = new K(12), X0 = 21.6, X1 = 42.4, Z0 = -49, Z1 = 33.6, water = C('#1d3b3c'), lip = C('#d9cdb6');
  const earth = (x0, x1, z0, z1, y, key, c) => plane(k, key, x0, x1, z0, z1, y, p => mul(C(c), .8 + .3 * noise2(p[0] * .5 + 3, p[2] * .5)), 6, 12);
  earth(X0, X1, Z0, Z1, .03, 'earth', '#8a6b4c'); earth(36.6, 41.8, -22, 30, .05, 'poly', '#dcc59c');                         // the bowling ground, under the east wall
  for (const x of [36.5, 41.9]) k.slab('wood', x, 0, 4, .16, .26, 52, WOOD, { bev: .03 });
  // one straight channel of river water, Andean work in a Spanish garden, and the square pool it feeds
  const ch = (x0, x1, z0, z1) => { k.slab('lime', x0 - .2, 0, (z0 + z1) / 2, .4, .3, z1 - z0 + .8, lip, { bev: .05 }); k.slab('lime', x1 + .2, 0, (z0 + z1) / 2, .4, .3, z1 - z0 + .8, lip, { bev: .05 }); k.slab('lime', (x0 + x1) / 2, 0, z0 - .2, x1 - x0, .3, .4, lip, { bev: .05 }); k.slab('lime', (x0 + x1) / 2, 0, z1 + .2, x1 - x0, .3, .4, lip, { bev: .05 }); plane(k, 'rock', x0, x1, z0, z1, .17, water); };
  ch(28.7, 29.3, -44, 28); ch(26.6, 31.4, -3.4, 1.4); k.col(29, 0, -1, 5.6, .3, 5.6, {});
  for (const [z0, z1] of [[-40, -6], [4, 28]]) for (const s of [0, 1]) earth(s ? 30.6 : 25.6, s ? 35.4 : 27.6, z0, z1, .06, 'grass', s ? '#5d6e34' : '#66733a');
  k.slab('lime', 27, 0, -7.6, 2.4, .46, .55, LIME, { bev: .05, col: true });
  const g = k.build('limaGarden'); repaint(g); skin(g, { ...MAP }); L.add(g, 0, 0, 0, 0); for (const c of g.userData.colliders) G.world.addBox(c);
  const T = []; for (const z of [-36, -29, -14, 7, 14, 25.5]) { T.push([26.6, z]); T.push([32.9, z + 1.4]); } for (const [x, z] of T) { G.flora.place('orange_tree', x, z, { scale: .95 + .18 * noise2(x, z) }); } G.flora.place('fig_tree', A.fig.x, A.fig.z, { scale: 1.15 }); W.trees = T;
  for (const x of [-12.5, 12.5]) G.flora.place('orange_tree', x, 20, { scale: .9 });
  G.flora.scatter('flower_mix', { count: 70, area: { x0: 30.6, z0: -38, x1: 35.4, z1: 27 }, seed: 4, scale: [.6, 1] }); G.flora.scatter('flower_mix', { count: 30, area: { x0: 25.6, z0: -38, x1: 27.8, z1: 27 }, seed: 5, scale: [.5, .9] });
}

export async function plant(L) {
  const sh = limaPalaceShell({ z0: -52, h: 15.5, arcade: false }); repaint(sh, null, true); skin(sh, MAP); P.put(L, sh, 0, 0, 0, 0); W.shell = sh;
  // K has no surface names of ours: borrow four of its buckets, then dress them
  const h = house(); skin(h, MAP); P.put(L, h, 0, 0, 0, 0); W.house = h; for (const t of town()) { skin(t, MAP); P.put(L, t, 0, 0, 0, 0); t.traverse(o => { o.castShadow = false; }); }
  const cob = new THREE.Mesh(new THREE.PlaneGeometry(44.6, 24).rotateX(-E), M('cobble', { tint: '#d8c9ae', norm: .8, dust: .5 })); cob.receiveShadow = true; const sq = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA.x1 - PLAZA.x0 + 20, PLAZA.z1 - PLAZA.z0 + 16).rotateX(-E), M('sand_fine', { tint: '#f3eadb', norm: .85, bump: .6, scale: .5 })); sq.receiveShadow = true; sq.name = 'square'; L.add(sq, (PLAZA.x0 + PLAZA.x1) / 2, .06, (PLAZA.z0 + PLAZA.z1) / 2 + 2); L.add(cob, -2.2, .02, 14.3);
  garden(L);
  { const g = new THREE.Group(), f = { add(o, x, y, z, ry) { o.position.set(x, y ?? 0, z); o.rotation.y = ry || 0; g.add(o); return o; } }; P.put(f, limaFirstChurch1541(), 84, 94, -E, 0); bake(L, g, 'church'); } W.gib = P.gibbet({ ropes: 3 }); P.put(L, W.gib, 0, 140, 0, 0);
  // the inner door is the only one anybody could have shut
  door(L, 'salaL', { x: -1.38, y: F1, z: -2.5, w: 1.36, h: 5.2, dir: 1, open: 1 }); door(L, 'salaR', { x: 1.38, y: F1, z: -2.5, w: 1.36, h: 5.2, ry: PI, dir: -1, open: 1 });
  furnish(L);
}
/** furniture of one room becomes one mesh per material: a house costs forty calls, not two hundred */
function bake(L, g, name) {
  g.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group(); out.name = name; const rest = [];
  g.traverse(m => { if (!m.isMesh) return; if (m.material.transparent || m.isInstancedMesh || m.userData.nobake) { rest.push(m); return; } const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(m.matrixWorld); const key = m.material.uuid + Object.keys(q.attributes).sort().join(); if (!by.has(key)) by.set(key, [m.material, []]); by.get(key)[1].push(q); });
  for (const [m, l] of by.values()) { const q = mergeGeometries(l, false); if (!q) continue; const e = new THREE.Mesh(q, m); e.name = name; e.castShadow = e.receiveShadow = true; out.add(e); } for (const m of rest) { const w = m.matrixWorld.clone(); m.removeFromParent(); w.decompose(m.position, m.quaternion, m.scale); out.add(m); } L.group.add(out); return out;
}
function furnish(L) {
  let G1 = null; const room = (name, fn) => { G1 = new THREE.Group(); fn(); bake(L, G1, name); }, fake = { add(o, x, y, z, ry) { if (x != null) o.position.set(x, y ?? 0, z); if (ry != null) o.rotation.y = ry; G1.add(o); return o; } };
  const p = (o, a, ry = 0, s = 1) => { o.scale.setScalar(s); P.put(fake, o, a[0], a[2], ry, a[1]); return o; };
  // bedroom: a soldier's bed, a chest, the fur Cortes sent thrown over a chair
  room('bedroom', () => { p(P.bed({ kind: 'cot' }), [-17.6, F1, -10.8], 0, 1.15); p(P.chest({}), [-19.2, F1, -5.4], E); W.chair = p(P.chair({}), [-12.3, F1, -11.6], -.7); p(P.table({ w: 1.1, d: .6 }), [-19.1, F1, -8.2], E); p(P.prie_dieu(), [-12.2, F1, -5.2], -E); });
  // Sala. Keep the lime bright around one hanging with Pizarro’s arms.
  room('sala', () => {
    W.table = p(P.table({ w: 7.2, d: 1.25, cloth: true, set: true }), [4.9, F1, -11.2], E);
    W.table.traverse(m => { if (m.isMesh && m.material.side === THREE.DoubleSide) m.material = M('linen', { vertexColors: true, norm: 1, double: true, scale: 1.2, tint: '#f2ead8' }); });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p(P.chair({}), [4.9 + s * 1.2, F1, -14 + i * 1.4], s > 0 ? -E : E);
    p(P.rug({ w: 3.95, d: 2.75 }), [A.board.x, F1, A.board.z], E);
    p(P.tapestry({ w: 4.35, h: 2.24, y: 1.18 }), [-8.91, F1, -6.08], E);
    p(P.table({ w: .95, d: .95, h: .74 }), [A.board.x, F1, A.board.z]);
    for (const s of [-1, 1]) p(P.chair({ kind: 'arm' }), [A.board.x, F1, A.board.z + s * 1.0], s > 0 ? PI : 0);
    const y = F1 + 1.105;
    p(P.candle({ n: 3, lit: false }), [-8.76, y, -14.65], E);
    p(P.book({ open: true }), [-8.8, y, -13.7], E + .09);
    p(P.candle({ h: .11, lit: false }), [-8.73, y, -12.63]);
    p(P.candle({ h: .26, lit: false }), [-8.82, y, -12.84]);
  });
  // Soft contact under the furniture. One vertex-coloured mesh, no shadow map.
  const shade = new THREE.BufferGeometry(), points = [], rgba = [];
  function shadow(x, z, w, d, h, opacity) {
    const point = (a, r) => {
      points.push(x + Math.cos(a) * w * r, F1 + h, z + Math.sin(a) * d * r);
      rgba.push(.05, .023, .015, opacity * (1 - r));
    };
    for (let i = 0; i < 24; i++) { point(0, 0); point((i + 1) * PI / 12, 1); point(i * PI / 12, 1); }
  }
  shadow(A.board.x, A.board.z, 1.15, 1.85, .04, .6);
  shadow(4.9, -11.2, 2.35, 5.1, .014, .5);
  for (const side of [-1, 1]) {
    shadow(A.board.x, A.board.z + side, .61, .64, .04, .55);
    for (let i = 0; i < 5; i++) shadow(4.9 + side * 1.2, -14 + 1.4 * i, .7, .67, .014, .43);
  }
  shade.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shade.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  L.add(new THREE.Mesh(shade, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true })));
  // chamber: a chest, a bare wall
  room('chamber', () => { p(P.chest({ open: true }), [-3.2, F2, -31.4], .1); p(P.chair({}), [4.9, F2, -30.4], -2.4); p(P.bench({ w: 2.2 }), [6.2, F2, -25], E); });
  P.put(L, P.sheep_carcass(), -14.6, 15.4, .5, 0);
  // oratory: crimson, a little gilt, six candles; the real furniture of a house chapel of the thirties
  const k = new CK(3), x = 15.2, z = -18.4; k.box('flag', 6, .18, 3.2, x, 0, z + 1.7, [.72, .68, .6]);
  retablo(k, x, .18, z + .3, { w: 3.4, h: 3.5, depth: .36, out: true, cells: [['p:p_zach', 's:s_virgin', 'p:p_baptism']], banco: [], crest: true, mirrors: false }); chAltar(k, x, .18, z + 1.5, { w: 2.5, out: true, frontal: 'cloth', candles: 6 }); for (const s of [-1, 1]) candlestick(k, x + s * 2.4, .18, z + 2.4, 1.3, { out: true, metal: 'orn', wax: .45 });
  const o = k.build('oratory'); L.add(o, 0, F1, 0, 0); G.world.addBox({ x, y: F1, z: z + .9, w: 3.4, h: 2.4, d: 2, climb: false }); 
  // behind the altar a plain fall of the same crimson, from the beam to the floor
  { const g = new THREE.PlaneGeometry(7.2, 5.3, 150, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), d = .5 - p.getY(i) / 5.3; p.setZ(i, Math.sin(a * 11 + .5 * Math.sin(a * 2.3)) * lerp(.035, .085, d) + Math.sin(a * 4.7 + d) * .03 * d); p.setY(i, p.getY(i) - (1 - d) * .05 * Math.abs(Math.sin(a * 1.75))); } g.computeVertexNormals(); const m = new THREE.Mesh(g, M('wool', { tint: '#96131c', norm: 1, bump: .7, scale: 2.2, double: true })); m.receiveShadow = true; L.add(m, x, F1 + 2.72, z + .14, 0); }
  // the one rich thing in the white house: two falls of crimson velvet, hooked back from the inner doorway, on the chamber side
  const red = M('wool', { tint: '#96131c', norm: 1, bump: .7, scale: 2.2, double: true }), D = 7.0; for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 110, 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) {   // u 0 at the outer hook, 1 at the jamb; gathered by a cord at the height of a man's shoulder
      const u = p.getX(i) + .5, v = .5 - p.getY(i), tie = Math.exp(-Math.pow((v - .74) / .13, 2)), w = v < .74 ? lerp(2.15, .62, smooth(.05, .74, v)) : lerp(.62, .98, smooth(.74, 1, v)), f = Math.sin(u * 50 + .6 * Math.sin(v * 5 + u * 3)) * lerp(.085, .05, tie) * (1 - .25 * Math.sin(u * 11)) + .03 * Math.sin(u * 23 + v * 2);
      p.setXYZ(i, s * (1.3 + 2.15 - u * w - (1 - tie) * .02 * Math.sin(v * 9 + u * 6)), D * (1 - v) + .03 + .05 * Math.sin(u * Math.PI) * v, -.12 - .1 * (1 - tie) + f - .12 * tie * Math.sin(u * Math.PI)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, red); m.castShadow = m.receiveShadow = true; m.name = 'curtain'; L.add(m, 0, F2, -20.8, 0);
    const cord = new THREE.Mesh(new THREE.TorusGeometry(.34, .022, 8, 30).rotateX(E), mat({ color: '#c79a4a', rough: .5 })); cord.scale.set(1, 1, .55); L.add(cord, s * 3.13, F2 + D * .26, -20.98, 0); }
  { const rod = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 7.3, 12).rotateZ(E), mat({ color: '#4a2f1e', surf: 'wood', rough: .7 })); L.add(rod, 0, F2 + D + .05, -20.95, 0); }
  // the niche with the two cups from Cusco
  const cup = s => { const c = P.goldware('cup'); c.scale.setScalar(1.1); L.add(c, 9.65 + s * .2, F1 + 1.2, -1.98 + .0, 0); }; cup(-1); cup(1);
}
