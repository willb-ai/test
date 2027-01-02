// Cajamarca, 16 November 1532: the crowd as a simulation. Pure typed-array CPU sim, no THREE, no globals, no clock: step(h) is the only thing that moves time,
// and the only randomness is one seeded generator drawn in a fixed order, so two runs with the same seed and the same calls are bit-identical.
// Frame: the plaza's own (monuments cajamarcaPlaza / arenas_plaza): origin centre of the square, +X east (gate, usnu, plain), -X west (the Spaniards), -Z north. Metres.
// plaza_sim.js wraps this with world transforms, rendering and the public API; see docs/api_plaza.md.
export const ST = { PARK: 0, ENTER: 1, STAND: 2, PANIC: 3, FALLEN: 4, DEAD: 5, HELP: 6, CARRY: 7, TOSLOT: 8, HOLD: 9, OUT: 10 };
export const ROLE = { SWEEPER: 0, SINGER: 1, GUARD: 2, PLATE: 3, BEARER: 4, LORD: 5, REAR: 6 };
export const AN = { idle: 0, guard: 1, march: 2, run: 3, panic: 4, bow: 7, cheer: 8, sing: 9, sweep: 13, dance: 16, fall: 17, ready: 19, procession: 20, shoulder: 21, shoulderL: 22 };
// ---- the square (must match world/monuments_halls.js cajamarcaPlaza w=230 d=220)
export const PLAZA = { X: 115, D: 220, DE: 72.6, gateZ: 17, gateHalf: 6.5, litter: { x: 1, z: 0 }, usnu: { x: 81, z: -19, r: 25 }, guns: { x: 78, z: -19 }, breach: { x: 108, z: -48.8, ry: -Math.PI / 2 + .9, half: 8 }, doors: [[-18, -1], [26, -1], [-18, 1], [26, 1]] };
const { X, D, DE } = PLAZA, PI = Math.PI, PI2 = PI * 2;
const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot allocates in V8
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const plazaHalf = x => D / 2 + (DE / 2 - D / 2) * clamp((x + X - 17) / (2 * X - 34)) - 1.5;
const B = PLAZA.breach, bnx = Math.sin(B.ry), bnz = Math.cos(B.ry), bout = bnx * B.x + bnz * B.z > 0 ? 1 : -1, BOX = bnx * bout, BOZ = bnz * bout; // outward normal of the wall that falls
export const BREACH = { x: B.x, z: B.z, ox: BOX, oz: BOZ, in: { x: B.x - BOX * 5, z: B.z - BOZ * 5 }, out: { x: B.x + BOX * 16, z: B.z + BOZ * 16 } };
const pkx = B.x - BOX * 9, pkz = B.z - BOZ * 9;
/** can a person stand here? open = the wall is down */
export function passable(x, z, open) {
  if (Math.abs(x) < X - 2.5 && Math.abs(z) < plazaHalf(x) - .6) return true; if (x > X - 12 && x < X + 12 && Math.abs(z - PLAZA.gateZ) < PLAZA.gateHalf) return true; if (x > X + 9) return true;
  const dx = x - B.x, dz = z - B.z, v = -(dx * BOX + dz * BOZ), u = dx * bnz - dz * bnx; if ((x - pkx) ** 2 + (z - pkz) ** 2 < 225 && (v > .9 || (open && Math.abs(u) < B.half - 1))) return true; return v < -1 && v > -40 && Math.abs(u) < 30 && (open || v < -2.4) && x > X - 30;
}
function rng(seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (i, k) => { let h = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(k + 7, 0x85EBCA6B); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
// ---- grids: 1 m cells for collision and neighbours, 2 m for flow fields, 4 m for density / dust / flowAt
const GX0 = -132, GZ0 = -140, GW = 412, GH = 280, NW = GW >> 1, NH = GH >> 1, DW = GW >> 2, DH = GH >> 2;
/**
 * createCore({n, seed, solid(x,z)->bool extra blockers (colliders), groundY(x,z) for the plain, emit(type, data), enterFiles, lethality})
 * Squads (entry order) are in core.squads: [{role, from, count, ...}] so the renderer can dress them.
 */
export function createCore(o = {}) {
  let R = rng(o.seed ?? 1532); const n = o.n | 0, emit = o.emit || (() => { }), solid = o.solid || (() => false), lethal = o.lethality ?? 1;
  const f32 = () => new Float32Array(n), u8 = () => new Uint8Array(n);
  const x = f32(), z = f32(), vx = f32(), vz = f32(), yaw = f32(), sx = f32(), sz = f32(), lat = f32(), ts = f32(), ox = f32(), oz = f32(), pr = f32(), rho = f32(), vmax = f32(), tm = f32(), tm2 = f32(), hurt = f32(), crush = f32(), stuck = f32(), phase = f32(), rate = f32(), amp = f32(), animT = f32(), tPanic = f32(), bx = f32(), bz = f32();
  const st = u8(), role = u8(), anim = u8(), prev = u8(), goal = u8(), dirty = u8(), flag = u8(), squad = u8(); // flag 1 banner, 2 helper, 4 panics with arms up, 8 dropped something
  const slotOf = new Int16Array(n).fill(-1), litOf = new Int8Array(n).fill(-1);
  const C = { n, t: 0, phase: 'idle', x, z, vx, vz, yaw, st, role, anim, prev, animT, phase_: phase, rate, amp, dirty, flag, squad, pr, rho, squads: [], litters: [], riders: null, drops: [], flinch: null, breached: false, breaching: false, strain: 0, load: 0, counts: { escaped: 0, down: 0, fallen: 0, helped: 0, crushed: 0, trampled: 0, ridden: 0 }, reps: [], nrep: 0, tick: 0, wallN: 0, alive: 0, inside: 0, crushed: false, emptied: false, tBreach: 0, tSignal: 0, speed: 1.4, enterEnd: 0, ranks: 0 };
  // ------------------------------------------------------------ static grids
  const blocked = new Uint8Array(GW * GH), cellOf = (px, pz) => { const i = (px - GX0) | 0, j = (pz - GZ0) | 0; return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : i + j * GW; };
  function raster(x0, x1, z0, z1) { for (let j = Math.max(0, z0 - GZ0 | 0); j < Math.min(GH, z1 - GZ0 | 0); j++) for (let i = Math.max(0, x0 - GX0 | 0); i < Math.min(GW, x1 - GX0 | 0); i++) { const px = GX0 + i + .5, pz = GZ0 + j + .5; blocked[i + j * GW] = !passable(px, pz, C.breached) || (px < X + 24 && solid(px, pz)) ? 1 : 0; } }
  raster(GX0, GX0 + GW, GZ0, GZ0 + GH);
  const isB = (px, pz) => { const c = cellOf(px, pz); return c < 0 || blocked[c]; };
  // flow fields: distance to a set of target cells through free 2 m cells, stored as a unit direction per cell
  const FD = [0, 1, 2].map(() => ({ d: new Float32Array(NW * NH), ux: new Float32Array(NW * NH), uz: new Float32Array(NW * NH) })), nb = new Uint8Array(NW * NH), heap = new Int32Array(NW * NH * 4), hk = new Float32Array(NW * NH * 4);
  function field(F, target) {
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const a = i * 2 + j * 2 * GW; nb[i + j * NW] = blocked[a] && blocked[a + 1] && blocked[a + GW] && blocked[a + GW + 1] ? 1 : (blocked[a] + blocked[a + 1] + blocked[a + GW] + blocked[a + GW + 1] > 1 ? 2 : 0); }
    const d = F.d; d.fill(1e9); let hn = 0; const push = (c, k) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = c; hk[i] = k; }, pop = () => { const c = heap[0], k = hk[--hn], v = heap[hn]; let i = 0; for (; ;) { let a = i * 2 + 1; if (a >= hn) break; if (a + 1 < hn && hk[a + 1] < hk[a]) a++; if (hk[a] >= k) break; heap[i] = heap[a]; hk[i] = hk[a]; i = a; } heap[i] = v; hk[i] = k; return c; };
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) if (nb[i + j * NW] !== 1 && target(GX0 + i * 2 + 1, GZ0 + j * 2 + 1)) { d[i + j * NW] = 0; push(i + j * NW, 0); }
    while (hn) { const k0 = hk[0], c = pop(); if (k0 > d[c]) continue; const ci = c % NW, cj = c / NW | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= NW || j >= NH) continue; const q = i + j * NW; if (nb[q] === 1) continue; if (a && b && (nb[ci + a + cj * NW] === 1 || nb[ci + (cj + b) * NW] === 1)) continue; const nd = d[c] + (a && b ? 2.828 : 2) * (nb[q] === 2 ? 1.5 : 1); if (nd < d[q]) { d[q] = nd; if (hn < heap.length - 1) push(q, nd); } } }
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const c = i + j * NW, dc = d[c]; if (dc > 1e8) { F.ux[c] = 1; F.uz[c] = 0; continue; } const g = (a, b) => { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= NW || jj >= NH) return dc + 2; const v = d[ii + jj * NW]; return v > 1e8 ? dc + 2.5 : v; }; let gx = g(-1, 0) - g(1, 0) + .7 * (g(-1, -1) - g(1, -1) + g(-1, 1) - g(1, 1)) * .5, gz = g(0, -1) - g(0, 1) + .7 * (g(-1, -1) - g(-1, 1) + g(1, -1) - g(1, 1)) * .5; const l = hyp(gx, gz) || 1; F.ux[c] = gx / l; F.uz[c] = gz / l; }
  }
  const sx_ = { x: 0, z: 0 }; function flow(F, px, pz) { const fx = clamp((px - GX0) / 2 - .5, 0, NW - 1.001), fz = clamp((pz - GZ0) / 2 - .5, 0, NH - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, c = i + j * NW; sx_.x = (F.ux[c] * (1 - a) + F.ux[c + 1] * a) * (1 - b) + (F.ux[c + NW] * (1 - a) + F.ux[c + NW + 1] * a) * b; sx_.z = (F.uz[c] * (1 - a) + F.uz[c + 1] * a) * (1 - b) + (F.uz[c + NW] * (1 - a) + F.uz[c + NW + 1] * a) * b; return sx_; }
  function fields() { field(FD[0], (px) => px > X + 44); field(FD[1], (px, pz) => { const ax = px - B.x, az = pz - B.z, v = -(ax * BOX + az * BOZ), u = ax * bnz - az * bnx; return v > .3 && v < 3.4 && Math.abs(u) < B.half - 1; }); field(FD[2], (px, pz) => (px - 104) ** 2 + (pz - 31) ** 2 < 30); }
  fields();
  // ------------------------------------------------------------ who comes, in the order they came (Xerez, H. Pizarro, P. Pizarro, Trujillo)
  const NB = 80, SM = o.smallSlots?.length || 12, NL = SM * 2, rest = Math.max(0, n - NB - NL), q = f => Math.round(rest * f), sq = C.squads; let at = 0;
  const add = (r, count, extra) => { if (count <= 0) return; const s = { role: r, from: at, count, id: sq.length, ...extra }; for (let i = at; i < at + count; i++) { role[i] = r; squad[i] = s.id; } at += count; sq.push(s); };
  add(ROLE.SWEEPER, q(.07), { name: 'sweepers' }); add(ROLE.SINGER, q(.065), { name: 'singers1', dress: 0 }); add(ROLE.SINGER, q(.065), { name: 'dancers', dress: 1, dance: 1 }); add(ROLE.SINGER, q(.065), { name: 'singers3', dress: 2 });
  add(ROLE.GUARD, q(.15), { name: 'chequered ranks' }); add(ROLE.PLATE, q(.08), { name: 'plates and crowns' }); const bearer0 = at; add(ROLE.BEARER, Math.min(NB, n - at), { name: 'litter bearers' }); const lord0 = at; add(ROLE.LORD, Math.min(NL, n - at), { name: 'lords\' litters' });
  { let k = 0; while (at < n) { const c = Math.min(n - at, Math.max(120, q(.1))); add(ROLE.REAR, c, { name: 'squadron ' + (k + 1), dress: k % 5, banners: 70 }); k++; } }
  for (const s of sq) if (s.banners) for (let k = 5; k < s.count; k += s.banners) flag[s.from + k] |= 1;
  for (let i = 0; i < n; i++) { vmax[i] = 3.5 + 1.9 * hash(i, 1); if (hash(i, 2) < .22) flag[i] |= 2; if (hash(i, 3) < .4) flag[i] |= 4; yaw[i] = -PI / 2; st[i] = ST.PARK; x[i] = 400; z[i] = 0; anim[i] = prev[i] = AN.idle; dirty[i] = 1; }
  // ------------------------------------------------------------ where they stand: blocks with streets, the axis left open, a ring of lords round the litter
  const LANE = 4.4, entryZ = px => PLAZA.gateZ * smooth(70, 100, px);
  function makeSlots(need, xa, xb, west) {
    let out = []; for (let s = o.spacing ?? 1.3; s > .85; s -= .05) { out = []; const dr = s * 1.12; for (let px = xa; px < xb; px += dr) { const bi = Math.floor((px + 66) / 18); if ((px + 66) - bi * 18 < 2.6) continue; const hw = plazaHalf(px) - 4.5; for (let pz = LANE; pz < hw; pz += s) { const bj = Math.floor((pz - LANE) / 20); if ((pz - LANE) - bj * 20 > 17.6) continue; for (const sg of [-1, 1]) { const zz = pz * sg; if ((px - 1) ** 2 + zz * zz < 15.5 * 15.5 || (px - PLAZA.usnu.x) ** 2 + (zz - PLAZA.usnu.z) ** 2 < PLAZA.usnu.r ** 2 || (px > 62 && Math.abs(zz - entryZ(px)) < 8.5) || isB(px, zz)) continue; out.push({ x: px, z: zz, k: bi * 1e6 + (50 - bj) * 1e4 + Math.round(px * 10) / 10 + 70 - pz * .001 }); } } } if (out.length >= need) break; }
    if (out.length > need) { out.sort((a, b) => west ? b.x - a.x : a.x - b.x); out.length = need; } // keep the ranks nearest the litter: a dense mass, and the rest of the floor left enormous and empty
    out.sort((a, b) => a.k - b.k || a.z - b.z); return out;
  }
  const ring = []; for (let pz = 3.6; pz < 14; pz += 1.05) for (let px = 9; px < 15.6; px += 1.1) for (const sg of [-1, 1]) if ((px - 1) ** 2 + pz * pz < 240) ring.push({ x: px, z: pz * sg });
  // litters: rigid things carried by the people in their slots
  function litter(px, rows, cols, dx, main) { const L = { x: 400, z: PLAZA.gateZ, yaw: -PI / 2, endX: px, main, slots: [], upright: true, down: false, carriers: 0, need: rows * cols, back: main ? 6 : 3.6, u: 0, sag: 0, roll: 0, rank: 0, pool: 0, moving: false }; const offs = rows === 4 ? [-2.3, -1.45, 1.45, 2.3] : [-1.15, 1.15]; for (const s of offs) for (let c = 0; c < cols; c++) L.slots.push({ f: (c - (cols - 1) / 2) * dx, s, a: -1, want: -1, arm: s > 0 ? 0 : 1 }); C.litters.push(L); return L; }
  const LM = litter(PLAZA.litter.x, 4, 12, .92, true); if (o.litterSlots?.length) { LM.slots = o.litterSlots.slice(0, NB).map(q => ({ f: q.f, s: q.s, a: -1, want: -1, arm: q.arm || 0 })); LM.need = LM.slots.length; } const CARRY = o.carry !== false; const L1 = litter(21, 2, 6, .9, false), L2 = litter(31, 2, 6, .9, false); if (o.smallSlots?.length) for (const L of [L1, L2]) { L.slots = o.smallSlots.map(q => ({ f: q.f, s: q.s, a: -1, want: -1, arm: q.arm || 0 })); L.need = L.slots.length; }
  const FILES = o.enterFiles || 8, GAP = 1.15; let V = 1.4, T0 = 0, entered = 0;
  function plan() {
    const slW = makeSlots(bearer0, -66, 1, true), slE = makeSlots(n - lord0 - NL, 9.5, 100); let wi = 0, ei = 0, k = 0, r = 0; const order = i => { ts[i] = r; lat[i] = ((k % FILES) - (FILES - 1) / 2) * .92; if (++k % FILES === 0) r++; }; // ts holds the rank number for now
    let si = 0, ri = 0; for (let i = 0; i < n; i++) {
      if (role[i] === ROLE.BEARER) { const j = i - bearer0; if (j === 0) { if (k % FILES) { k += FILES - k % FILES; r++; } r += 2; LM.rank = r; } if (CARRY && j < LM.slots.length) { LM.slots[j].a = i; slotOf[i] = j; litOf[i] = 0; ts[i] = LM.rank + 5; if (j === LM.slots.length - 1) { r += 11; k = 0; } continue; } if (j === 0) { r += 11; k = 0; } const p = ring[ri++]; sx[i] = p.x; sz[i] = p.z; order(i); continue; }
      if (role[i] === ROLE.LORD) { const j = i - lord0, L = j < SM ? L1 : L2, li = j < SM ? 1 : 2, jj = j % SM; if (jj === 0) { if (k % FILES) { k += FILES - k % FILES; r++; } r += 1; L.rank = r; } L.slots[jj].a = i; slotOf[i] = jj; litOf[i] = li; ts[i] = L.rank + 3; if (jj === SM - 1) { r += 6; k = 0; } continue; }
      const p = (i < bearer0 ? slW[wi++] : slE[ei++]) || ring[ri++] || { x: 60, z: 40 }; sx[i] = p.x; sz[i] = p.z; order(i);
    } C.ranks = r + 1;
  }
  plan();
  const home = { slotOf: slotOf.slice(), litOf: litOf.slice(), a: C.litters.map(L => L.slots.map(s => s.a)), flag: flag.slice() };
  /** back to the morning: nobody has fallen, the wall stands. The same seed, so the same afternoon follows */
  C.reset = () => { slotOf.set(home.slotOf); litOf.set(home.litOf); flag.set(home.flag); C.litters.forEach((L, k) => { L.slots.forEach((s, j) => { s.a = home.a[k][j]; }); L.sag = L.roll = 0; L.pool = 0; }); for (const a of [ox, oz, pr, rho, tm, tm2, hurt, crush, stuck, goal, vx, vz]) a.fill(0); st.fill(ST.PARK); C.riders = null; C.strain = C.load = 0; C.crushed = C.emptied = C.breaching = false; C.drops.length = 0; C.nrep = 0; for (const k in C.counts) C.counts[k] = 0; R = rng(o.seed ?? 1532); if (C.breached) { C.breached = false; raster(70, 150, -110, -10); fields(); } };
  const S0X = X + 150, S1X = X - 10, S2X = 74;
  /** position along an agent's way in: plain -> gate -> axis -> own rank -> own place. Returns 0 while walking, 1 when there */
  const wp = { x: 0, z: 0, yaw: 0 }; function way(u, l, tx, tz) {
    const z0 = PLAZA.gateZ + l, a = S0X - S1X; if (u < a) { wp.x = S0X - u; wp.z = z0; wp.yaw = -PI / 2; return 0; } u -= a;
    const b = hyp(S1X - S2X, z0 - l); if (tx > S2X - 2) { const ex = Math.max(tx, S2X + .01), t = (S1X - ex) / (S1X - S2X), ez = z0 + (l - z0) * t, bb = b * t; if (u < bb) { const k = u / bb; wp.x = S1X + (ex - S1X) * k; wp.z = z0 + (ez - z0) * k; wp.yaw = Math.atan2(ex - S1X, ez - z0); return 0; } u -= bb; const c = hyp(tx - ex, tz - ez); if (u < c) { const k = u / c; wp.x = ex + (tx - ex) * k; wp.z = ez + (tz - ez) * k; wp.yaw = Math.atan2(tx - ex, tz - ez); return 0; } wp.x = tx; wp.z = tz; return 1; }
    if (u < b) { const k = u / b; wp.x = S1X + (S2X - S1X) * k; wp.z = z0 + (l - z0) * k; wp.yaw = Math.atan2(S2X - S1X, l - z0); return 0; } u -= b;
    const c = S2X - tx; if (u < c) { wp.x = S2X - u; wp.z = l; wp.yaw = -PI / 2; return 0; } u -= c; const e = Math.abs(tz - l); if (u < e) { wp.x = tx; wp.z = l + Math.sign(tz - l) * u; wp.yaw = tz > l ? 0 : PI; return 0; } wp.x = tx; wp.z = tz; return 1;
  }
  const setAnim = (i, a) => { if (anim[i] === a) return; prev[i] = anim[i]; anim[i] = a; animT[i] = C.t; dirty[i] = 1; };
  const restAnim = i => C.phase === 'enter' && !C.hushed && role[i] === ROLE.SINGER ? AN.sing : C.phase === 'enter' ? AN.idle : AN.guard;
  const armOf = i => C.litters[litOf[i]]?.slots[slotOf[i]]?.arm ? AN.shoulderL : AN.shoulder;
  const walkAnim = i => role[i] === ROLE.SWEEPER ? AN.sweep : role[i] === ROLE.SINGER ? (sq[squad[i]].dance ? AN.dance : AN.procession) : role[i] === ROLE.GUARD ? AN.march : AN.procession;
  function drop(i, kind) { if (C.drops.length < 4000) C.drops.push({ x: x[i], z: z[i], kind, h: hash(i, 11 + C.drops.length % 7), role: role[i], squad: squad[i] }); }
  // ------------------------------------------------------------ phases
  /** the procession. duration: seconds for the whole column to pass the gate (sets the pace, 1.0 to 2.2 m/s); from: 0..1 of the column is already in place */
  C.enter = ({ duration = 420, from = 0, at = null, pace = 0 } = {}) => {
    C.hushed = false;    if (C.phase === 'signal' || C.phase === 'after') C.reset();
    V = pace || clamp(C.ranks * GAP / duration, 1, 2.2); C.speed = V; const total = C.ranks * GAP / V; T0 = C.t - from * total - (from > 0 ? 260 * Math.min(1, from * 3) / V : 0); if (at != null) T0 = C.t - at; C.phase = 'enter'; entered = 0; C.enterEnd = T0 + total + 215 / V;
    for (let i = 0; i < n; i++) { st[i] = ST.PARK; x[i] = 400; vx[i] = vz[i] = 0; dirty[i] = 1; } for (const L of C.litters) { L.upright = true; L.down = false; L.moving = true; } stepEnter(0); return C;
  };
  /** seconds into the procession at which the head of the column (rank 0), or a litter (k), has walked u metres of its way. Way: 150 m to the gate, 190 to the axis, 268 to the circle */
  C.timeAt = (u, k = -1, pace = 0, duration = 420) => { const v = pace || clamp(C.ranks * GAP / duration, 1, 2.2), L = C.litters[k]; return L ? (u + L.back) / v + L.rank * GAP / v : u / v; };
  /** everyone in place at once */
  C.form = () => { C.enter({ from: 1 }); T0 = C.t - 1e5; stepEnter(0); return C; };
  C.still = () => { C.phase = 'still'; for (let i = 0; i < n; i++) if (st[i] === ST.STAND) setAnim(i, AN.guard); emit('still', {}); return C; };
  /** the song is taken away: those in their places go still, the nearest to the litter first */
  C.hush = () => { C.hushed = true; for (let i = 0; i < n; i++) if (st[i] === ST.STAND && anim[i] === AN.sing) setAnim(i, AN.guard); };
  C.parley = () => { C.phase = 'parley'; emit('parley', {}); return C; };
  /** the one roar Trujillo remembered, travelling out from the litter */
  C.roar = () => { for (let i = 0; i < n; i++) if (st[i] === ST.STAND) { tm2[i] = C.t + hyp(x[i] - 1, z[i]) / 45 + hash(i, 5) * .5; flag[i] |= 16; } emit('roar', {}); return C; };
  /** guns and doors. from: where the sound comes from (default the usnu). riders: how many horse */
  C.signal = ({ x: gx = PLAZA.guns.x, z: gz = PLAZA.guns.z, riders = 36 } = {}) => {
    if (C.phase === 'signal') return C; if (C.phase === 'enter' || C.phase === 'idle') C.form(); C.phase = 'signal'; C.tSignal = C.t; C.flinch = { x: gx, z: gz, t: C.t, speed: 340 };
    for (let i = 0; i < n; i++) { if (st[i] !== ST.STAND) continue; const d = hyp(x[i] - gx, z[i] - gz), dl = hyp(x[i] - 1, z[i]); tPanic[i] = C.t + d / 340 + .35 + Math.min(d / 26, dl / 18 + .8) * (.75 + .5 * hash(i, 4)); }
    for (const L of [L1, L2]) L.moving = false; spawnRiders(riders); emit('signal', { x: gx, z: gz }); return C;
  };
  C.aftermath = ({ clear = false } = {}) => { C.phase = 'after'; for (let i = 0; i < n; i++) { const s = st[i]; if (clear && s !== ST.DEAD && s !== ST.PARK && s !== ST.CARRY) { if (s === ST.FALLEN) { st[i] = ST.DEAD; continue; } st[i] = ST.PARK; x[i] = 400; dirty[i] = 1; C.counts.escaped++; } else if (s === ST.STAND || s === ST.HOLD || s === ST.TOSLOT || s === ST.HELP) { st[i] = ST.PANIC; goal[i] = 0; } } if (C.riders) for (const r of C.riders) r.leave = true; emit('aftermath', {}); return C; };
  /** nobody comes near this place from now on (plaza frame); who is there now is put outside it at once: call it on a cut. null lifts it */
  C.keep = null; C.clear = (cx, cz, r = 9) => { if (cx == null) { C.keep = null; return; } C.keep = { x: cx, z: cz, r }; for (let i = 0; i < n; i++) { const s = st[i]; if (s === ST.PARK || s === ST.CARRY || s === ST.STAND) continue; const dx = x[i] - cx, dz = z[i] - cz, d = hyp(dx, dz); if (d >= r || (s === ST.DEAD || s === ST.FALLEN) && d > 2.4) continue; const a = d > .05 ? Math.atan2(dz, dx) : hash(i, 31) * PI2, q = s === ST.DEAD || s === ST.FALLEN ? 2.6 + 3 * hash(i, 32) : r + .5 + 5 * hash(i, 32); const nx = cx + Math.cos(a) * q, nz = cz + Math.sin(a) * q; if (isB(nx, nz)) continue; x[i] = nx; z[i] = nz; dirty[i] = 1; } if (C.riders) for (const q of C.riders) { const dx = q.x - cx, dz = q.z - cz, d = hyp(dx, dz); if (d < r + 7) { q.x = cx + dx / (d || 1) * (r + 9); q.z = cz + dz / (d || 1) * (r + 9); } } };
  C.topple = () => {
    if (LM.down) return;
    LM.down = true; LM.upright = false;
    // Release replacements still running to the poles as well. Otherwise
    // they reach the empty slots and start carrying the fallen litter again.
    for (const s of LM.slots) {
      const i = s.a;
      if (i < 0) continue;
      if (st[i] === ST.CARRY || st[i] === ST.TOSLOT) st[i] = ST.HOLD;
      slotOf[i] = litOf[i] = s.a = -1;
    }
    emit('litter-down', { carriers: LM.carriers });
  };
  function breach() { if (C.breaching || C.breached) return; C.breaching = true; emit('wall-strain', { strain: C.strain }); C.tBreach = C.t + (o.breachDelay ?? 3.5); }
  C.forceBreach = breach;
  /** k of the men under the poles go down (the level's Spaniards reached them) */
  C.strike = (k = 1, side = 0) => { const sl_ = LM.slots, n0 = sl_.length, off = (C.tick * 7) % n0; for (let q = 0; q < n0; q++) { const sl = sl_[(off + q * 5) % n0]; if (k <= 0) break; if (side && sl.s * side < 0) continue; const i = sl.a; if (i >= 0 && st[i] === ST.CARRY) { sl.a = -1; slotOf[i] = -1; litOf[i] = -1; drop(i, 2); fall(i, true); emit('bearer-fell', { carriers: LM.carriers - 1, x: x[i], z: z[i] }); k--; } } };
  function openWall() { C.breached = true; C.breaching = false; raster(70, 150, -110, -10); fields(); for (let i = 0; i < n; i++) if (st[i] === ST.PANIC) { goal[i] = 0; stuck[i] = 0; } emit('breach', { x: B.x, z: B.z, strain: C.strain, t: C.t - (C.tSignal || 0) }); }
  // ------------------------------------------------------------ cavalry: moving repulsors that cut lanes
  function spawnRiders(m) { const rs = C.riders = [], DR = o.doors?.length ? o.doors : PLAZA.doors, nd = DR.length; for (let k = 0; k < m; k++) { const d = DR[k % nd], px = d[0] + (hash(k, 21) - .5) * (nd > 4 ? 1.4 : 6), pz = d[1] * (plazaHalf(px) - 2.5); rs.push({ x: px, z: pz, vx: 0, vz: 0, yaw: d[1] < 0 ? 0 : PI, t0: C.t + .7 + (k / nd | 0) * 1.1 + hash(k, 22) * .4, tx: 1 + (hash(k, 23) - .5) * 50, tz: (hash(k, 24) - .5) * 30, on: false, v: 0.1, leave: false, gone: false, ph: 0.1, rate: 0.1 }); } }
  function stepRiders(h) { const rs = C.riders; if (!rs) return; for (let k = 0; k < rs.length; k++) { const r = rs[k]; if (r.gone || C.t < r.t0) continue; r.on = true; let dx = r.tx - r.x, dz = r.tz - r.z, d = hyp(dx, dz); if (d < 6) { if (r.leave) { if (r.x > X + 60) { r.gone = true; r.on = false; continue; } r.tx = r.x < X - 14 ? X - 6 : X + 90; r.tz = PLAZA.gateZ + (hash(k, 30) - .5) * 6; } else for (let tries = 0; tries < 8; tries++) { const px = -70 + R() * 172, pz = (R() * 2 - 1) * (plazaHalf(px) - 9); if ((px - PLAZA.usnu.x) ** 2 + (pz - PLAZA.usnu.z) ** 2 < 900 || (px - 1) ** 2 + pz * pz < 64) continue; r.tx = px; r.tz = pz; break; } dx = r.tx - r.x; dz = r.tz - r.z; d = hyp(dx, dz); }
      const c = dcell(r.x, r.z), dens = c < 0 ? 0 : dN[c] / 16, want = clamp(9.5 / (1 + dens * 1.1), 2.6, 9.5); r.v += (want - r.v) * Math.min(1, h * 1.5); const lx = r.x - LM.x, lz = r.z - LM.z, ld = lx * lx * .45 + lz * lz; if (ld < 90 && !o.ridersAtLitter) { dx += lx * 30 / ld; dz += lz * 30 / ld; } if (C.keep) { const ax = r.x - C.keep.x, az = r.z - C.keep.z, d2 = ax * ax + az * az, rr = C.keep.r + 7; if (d2 < rr * rr) { dx += ax * 60 / (d2 + 1); dz += az * 60 / (d2 + 1); } } let a = Math.atan2(dx, dz) - r.yaw; a = ((a + PI) % PI2 + PI2) % PI2 - PI; r.yaw += clamp(a, -1.7 * h, 1.7 * h); let nx_ = r.x + Math.sin(r.yaw) * r.v * h, nz_ = r.z + Math.cos(r.yaw) * r.v * h; if (isB(nx_, nz_) && !r.leave) { r.yaw += 2.2 * h * (hash(k, 25) < .5 ? 1 : -1) * 3; r.v *= .9; nx_ = r.x; nz_ = r.z; r.tx = 20; r.tz = 0; } r.vx = (nx_ - r.x) / h; r.vz = (nz_ - r.z) / h; r.x = nx_; r.z = nz_; const stride = r.v > 4 ? 3.2 + r.v * .42 : 1.9; r.rate = PI2 * r.v / stride; r.ph = (r.ph + r.rate * h) % (PI2 * 64);
      rep(r.x + Math.sin(r.yaw) * .9, r.z + Math.cos(r.yaw) * .9, 2.5, 1.5, true, r.vx, r.vz, 10); } }
  /** a thing the crowd gives way to, for the coming step: the player, a horse, a Spaniard. hostile ones frighten and strike */
  function rep(px, pz, r = 1, force = 1, hostile = false, rvx = 0, rvz = 0, fear = 0) { let q = C.reps[C.nrep]; if (!q) q = C.reps[C.nrep] = { x: 0, z: 0, r: 1, f: 1, h: false, vx: 0, vz: 0, fear: 0 }; C.nrep++; q.x = px; q.z = pz; q.r = r; q.f = force; q.h = !!hostile; q.vx = rvx; q.vz = rvz; q.fear = fear || (hostile ? 7 : 0); }
  C.push = rep;
  // ------------------------------------------------------------ neighbour grid (counting sort, rebuilt every step)
  const cstart = new Int32Array(GW * GH + 1), cidx = new Int32Array(n), ccell = new Int32Array(n), dN = new Float32Array(DW * DH), dV = new Float32Array(DW * DH), dVx = new Float32Array(DW * DH), dVz = new Float32Array(DW * DH), dP = new Float32Array(DW * DH);
  const dcell = (px, pz) => { const i = (px - GX0) >> 2, j = (pz - GZ0) >> 2; return i < 0 || j < 0 || i >= DW || j >= DH ? -1 : i + j * DW; };
  const repNear = new Uint8Array(DW * DH); function markReps() { repNear.fill(0); for (let k = 0; k < C.nrep; k++) { const q = C.reps[k], R_ = Math.max(q.fear, q.r + 3) + 4, i0 = Math.max(0, (q.x - R_ - GX0) >> 2), i1 = Math.min(DW - 1, (q.x + R_ - GX0) >> 2), j0 = Math.max(0, (q.z - R_ - GZ0) >> 2), j1 = Math.min(DH - 1, (q.z + R_ - GZ0) >> 2); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) repNear[i + j * DW] = 1; } }
  C.dens = { N: dN, V: dV, Vx: dVx, Vz: dVz, P: dP, W: DW, H: DH, x0: GX0, z0: GZ0, cell: 4 };
  function buildGrid() {
    cstart.fill(0); dN.fill(0); dV.fill(0); dVx.fill(0); dVz.fill(0); dP.fill(0);
    for (let i = 0; i < n; i++) { const s = st[i]; if (s === ST.PARK) { ccell[i] = -1; continue; } const c = cellOf(x[i], z[i]); ccell[i] = c; if (c >= 0) cstart[c + 1]++; const d = dcell(x[i], z[i]); if (d >= 0 && s !== ST.DEAD) { dN[d]++; const sp = hyp(vx[i], vz[i]); dV[d] += sp; dVx[d] += vx[i]; dVz[d] += vz[i]; dP[d] += pr[i]; } }
    for (let c = 0; c < GW * GH; c++) cstart[c + 1] += cstart[c]; nAct = cstart[GW * GH]; for (let i = n - 1; i >= 0; i--) { const c = ccell[i]; if (c >= 0) cidx[--cstart[c + 1]] = i; } // after this loop cstart[c+1] is the start of cell c
  }
  let nAct = 0; const cs = c => cstart[c + 1], ce = c => c + 2 <= GW * GH ? cstart[c + 2] : nAct;
  // ------------------------------------------------------------ the procession: a drill, not a fight for space. Kinematic, in step, but anyone shoved (sim.push) steps aside and comes back
  function stepEnter(h) {
    const t = C.t - T0, stride = GAP * 2; let moving = 0;
    for (const L of C.litters) { const u = V * (t - L.rank * GAP / V) - L.back; if (u <= 0) { L.x = 400; continue; } const done = way(u, 0, L.endX, 0); const px = wp.x, pz = wp.z; L.moving = !done; if (!done) { way(u + 1.5, 0, L.endX, 0); L.yaw = Math.atan2(wp.x - px, wp.z - pz); } else L.yaw = -PI / 2; L.x = px; L.z = pz; L.u = u; }
    for (let i = 0; i < n; i++) {
      const s = st[i]; if (s !== ST.PARK && s !== ST.ENTER && !(s === ST.CARRY && (C.litters[litOf[i]]?.moving || amp[i] > 0)) && !(s === ST.STAND && (ox[i] || oz[i] || flag[i] & 16))) continue;
      if (s === ST.STAND) { if (flag[i] & 16 && C.t >= tm2[i]) { if (C.t < tm2[i] + 2.6) setAnim(i, AN.cheer); else { flag[i] &= ~16; setAnim(i, restAnim(i)); } } relax(i, h); x[i] = sx[i] + ox[i]; z[i] = sz[i] + oz[i]; dirty[i] = 1; continue; }
      if (litOf[i] >= 0) { const L = C.litters[litOf[i]]; if (L.x > 300) continue; const sl = L.slots[slotOf[i]], sn = Math.sin(L.yaw), cn = Math.cos(L.yaw), nx_ = L.x + sn * sl.f + cn * sl.s, nz_ = L.z + cn * sl.f - sn * sl.s; if (s === ST.PARK) { st[i] = ST.CARRY; x[i] = nx_; z[i] = nz_; } vx[i] = h > 0 ? (nx_ - x[i]) / h : 0; vz[i] = h > 0 ? (nz_ - z[i]) / h : 0; x[i] = nx_; z[i] = nz_; yaw[i] = L.yaw; const mv = L.moving; setAnim(i, armOf(i)); gait(i, mv ? V : 0, L.u + sl.f, stride); if (!mv) { vx[i] = vz[i] = 0; } dirty[i] = 1; moving++; continue; }
      const u = V * (t - ts[i] * GAP / V); if (u <= 0) continue; const done = way(u, lat[i], sx[i], sz[i]);
      if (s === ST.PARK) { st[i] = ST.ENTER; x[i] = wp.x; z[i] = wp.z; entered++; setAnim(i, walkAnim(i)); prev[i] = anim[i]; }
      if (done) { st[i] = ST.STAND; x[i] = sx[i]; z[i] = sz[i]; vx[i] = vz[i] = 0; ox[i] = oz[i] = 0; setAnim(i, restAnim(i)); gait(i, 0, 0, stride); tm[i] = 0; dirty[i] = 1; continue; }
      relax(i, h); const nx_ = wp.x + ox[i], nz_ = wp.z + oz[i]; if (h > 0) { vx[i] = (nx_ - x[i]) / h; vz[i] = (nz_ - z[i]) / h; } x[i] = nx_; z[i] = nz_; let a = wp.yaw - yaw[i]; a = ((a + PI) % PI2 + PI2) % PI2 - PI; yaw[i] += a * Math.min(1, h * 6 + (h === 0 ? 1 : 0)); gait(i, V, u, stride); dirty[i] = 1; moving++;
    }
    // those in place turn to face the west, where the strangers are hiding
    for (let i = 0; i < n; i++) if (st[i] === ST.STAND && yaw[i] !== -PI / 2) { let a = -PI / 2 - yaw[i]; a = ((a + PI) % PI2 + PI2) % PI2 - PI; if (Math.abs(a) < .02 || h === 0) yaw[i] = -PI / 2; else yaw[i] += a * Math.min(1, h * 3); dirty[i] = 1; }
    if (C.phase === 'enter' && !moving && t > 5 && entered >= n - NB - NL) { C.phase = 'formed'; emit('formed', { n }); }
  }
  function gait(i, v, u, stride) { if (v < .02) { amp[i] = 0; rate[i] = 0; return; } phase[i] = (PI2 * u / stride) % (PI2 * 64); rate[i] = PI2 * v / stride; amp[i] = clamp(.24 + .2 * v, .2, .62); }
  function relax(i, h) { if (!ox[i] && !oz[i] && !C.nrep) return; for (let k = 0; k < C.nrep; k++) { const q = C.reps[k], dx = x[i] - q.x, dz = z[i] - q.z, d2 = dx * dx + dz * dz, rr = q.r + .35; if (d2 < rr * rr) { const d = Math.sqrt(d2) || .01, p = (rr - d) * 6 * q.f * h; ox[i] += dx / d * p; oz[i] += dz / d * p; } } const e = Math.exp(-h * 1.3); ox[i] *= e; oz[i] *= e; if (Math.abs(ox[i]) + Math.abs(oz[i]) < .004) ox[i] = oz[i] = 0; }
  // ------------------------------------------------------------ the half hour
  const RAD = .6, RAD2 = RAD * RAD;
  function fall(i, dead) { if (st[i] === ST.DEAD) return; if (st[i] !== ST.FALLEN) { C.counts.fallen++; setAnim(i, AN.fall); if (!(flag[i] & 8) || dead) { flag[i] |= 8; drop(i, flag[i] & 1 ? 3 : 0); } } st[i] = dead ? ST.DEAD : ST.FALLEN; if (dead) C.counts.down++; vx[i] = vz[i] = 0; tm[i] = C.t + 2.2 + 3.5 * hash(i, 6); rate[i] = 0; dirty[i] = 1; }
  function stepPanic(h) {
    markReps(); const t = C.t, reps = C.reps, F0 = FD[0]; let nr = 0; let wallP = 0, wallN = 0, alive = 0, inside = 0;
    for (let i = 0; i < n; i++) {
      const s = st[i]; if (s === ST.PARK || s === ST.DEAD) continue; let px = x[i], pz = z[i]; { const dc = dcell(px, pz); nr = dc >= 0 && repNear[dc] ? C.nrep : 0; }
      if (s === ST.CARRY) { const L = C.litters[litOf[i]]; if (!L.main) { if (t > tPanicL(i)) { st[i] = ST.PANIC; tm[i] = 0; L.slots[slotOf[i]].a = -1; slotOf[i] = -1; litOf[i] = -1; } continue; } if (nr) hostile(i, px, pz, h, 1.3, o.bearerGrit ?? 2.4); continue; }
      if (s === ST.STAND) { if (t >= tPanic[i]) { const court = role[i] === ROLE.PLATE || role[i] === ROLE.BEARER; st[i] = court ? ST.HOLD : ST.PANIC; goal[i] = hash(i, 27) < .68 && sx[i] > -34 ? (sz[i] < PLAZA.gateZ ? 1 : 2) : 0; stuck[i] = 0; tm[i] = 0; ox[i] = oz[i] = 0; if (!court && hash(i, 8) < .2) { flag[i] |= 8; drop(i, hash(i, 9) < .25 ? 0 : hash(i, 9) < .7 ? 1 : 2); } if (flag[i] & 1) tm2[i] = t + 1 + 5 * hash(i, 10); } else { if (nr) { relax(i, h); x[i] = sx[i] + ox[i]; z[i] = sz[i] + oz[i]; dirty[i] = 1; } continue; } }
      if (s === ST.FALLEN) { if (pr[i] > .5) { crush[i] += h; if (crush[i] > 5 / lethal) { C.counts.trampled++; fall(i, true); continue; } } if (t > tm[i] && rho[i] < 5) { st[i] = ST.PANIC; setAnim(i, AN.run); tm[i] = 0; } else { neighbours(i, px, pz, 0, 0, h, true, nr); continue; } }
      if (s === ST.HELP) { if (t > tm[i]) { st[i] = ST.PANIC; tm[i] = 0; } else { vx[i] = vz[i] = 0; continue; } }
      // where do I want to go
      let dx, dz, want = vmax[i];
      if (st[i] === ST.OUT) { const a = (hash(i, 12) - .5) * 1.5 + (pz < 0 ? -.35 : .35) * (C.breached && pz < -30 ? 1.6 : 1); dx = Math.cos(a); dz = Math.sin(a); if (px < X + 30) { const f = flow(F0, px, pz); dx = f.x; dz = f.z; } if (px > X + 138 || Math.abs(pz) > 134) { st[i] = ST.PARK; x[i] = 400; vx[i] = vz[i] = 0; dirty[i] = 1; C.counts.escaped++; continue; } }
      else if (st[i] === ST.HOLD || st[i] === ST.TOSLOT) { let tx_, tz_; if (st[i] === ST.TOSLOT) { const sl = LM.slots[slotOf[i]]; tx_ = LM.x - sl.f; tz_ = LM.z + sl.s; } else { const a = hash(i, 13) * PI2, r = 3.6 + 2.5 * hash(i, 14); tx_ = LM.x + Math.cos(a) * r * 1.9; tz_ = LM.z + Math.sin(a) * r; } dx = tx_ - px; dz = tz_ - pz; const d = hyp(dx, dz) || 1; dx /= d; dz /= d; want = Math.min(3.2, d * 1.6); if (st[i] === ST.TOSLOT && d < .45) { st[i] = ST.CARRY; litOf[i] = 0; x[i] = tx_; z[i] = tz_; vx[i] = vz[i] = 0; yaw[i] = -PI / 2; setAnim(i, armOf(i)); rate[i] = amp[i] = 0; dirty[i] = 1; emit('bearer-replaced', { carriers: LM.carriers + 1 }); continue; } if (LM.down && st[i] === ST.HOLD && t > tm2[i]) { if (!tm2[i]) tm2[i] = t + 2 + 6 * hash(i, 15); else { st[i] = ST.PANIC; goal[i] = 0; } } }
      else { const f = flow(FD[goal[i]], px, pz); dx = f.x; dz = f.z; if (flag[i] & 1 && t < tm2[i]) want = 0;
        const dc = dcell(px, pz); if (dc > DW && dc < DW * DH - DW - 1) { const gx = clamp((dN[dc + 1] - dN[dc - 1]) * .022, -.75, .75), gz = clamp((dN[dc + DW] - dN[dc - DW]) * .022, -.75, .75); dx -= gx; dz -= gz; } } // and away from where it is thickest: this is what spreads a file into a flood
      // fear: run from horses and blades
      for (let k = 0; k < nr; k++) { const q = reps[k]; if (!q.fear) continue; const ax = px - q.x, az = pz - q.z, d2 = ax * ax + az * az; if (d2 < q.fear * q.fear && d2 > .01) { const d = Math.sqrt(d2), w = (1 - d / q.fear) * 2.2; let sxd = -q.vz, szd = q.vx; const sl = hyp(sxd, szd); if (sl > .5) { const side = (ax * sxd + az * szd) > 0 ? 1 : -1; dx += (ax / d * .5 + sxd / sl * side) * w; dz += (az / d * .5 + szd / sl * side) * w; } else { dx += ax / d * w; dz += az / d * w; } } }
      if (C.keep) { const ax = px - C.keep.x, az = pz - C.keep.z, d = hyp(ax, az), rr = C.keep.r + 2; if (d < rr) { const w = 3 * (1 - d / rr) + .4; dx += ax / (d || 1) * w; dz += az / (d || 1) * w; if (st[i] === ST.HOLD) { st[i] = ST.PANIC; goal[i] = 0; } } }
      const dl = hyp(dx, dz) || 1; dx /= dl; dz /= dl;
      const slow = clamp(1.15 - rho[i] * .11, .1, 1); want *= slow; neighbours(i, px, pz, dx * want, dz * want, h, false, nr); if (st[i] !== ST.PANIC && st[i] !== ST.OUT && st[i] !== ST.HOLD && st[i] !== ST.TOSLOT) continue;
      // walls and the slow death of a press
      let nvx = vx[i], nvz = vz[i]; const sp = hyp(nvx, nvz), cap = vmax[i] * 1.25; if (sp > cap) { nvx *= cap / sp; nvz *= cap / sp; }
      let nx_ = px + nvx * h, nz_ = pz + nvz * h; if (isB(nx_, nz_)) { const bxk = isB(nx_, pz), bzk = isB(px, nz_); pr[i] += .12 * Math.min(1, sp) + .015; if (!bxk) { nz_ = pz; nvz *= -.1; } else if (!bzk) { nx_ = px; nvx *= -.1; } else { nx_ = px; nz_ = pz; nvx *= -.2; nvz *= -.2; } }
      x[i] = nx_; z[i] = nz_; vx[i] = nvx; vz[i] = nvz; const v2 = hyp(nvx, nvz); if (v2 > .3) { let a = Math.atan2(nvx, nvz) - yaw[i]; a = ((a + PI) % PI2 + PI2) % PI2 - PI; yaw[i] += a * Math.min(1, h * 8); }
      const run = v2 > 2.5; rate[i] = PI2 * v2 / (run ? 2.2 + .25 * v2 : 1.7); phase[i] = (phase[i] + rate[i] * h) % (PI2 * 64); amp[i] = .95; dirty[i] = 1;
      if (st[i] === ST.HOLD) setAnim(i, v2 > 1.3 ? AN.run : AN.ready); else if (flag[i] & 1 && t < tm2[i]) { } else if (v2 > 1.5 || anim[i] !== AN.panic) setAnim(i, flag[i] & 4 || v2 < 1.5 ? AN.panic : AN.run);
      if (st[i] === ST.PANIC) {
        alive++; if (px < X - 2) inside++; if (px > X + 13 || (C.breached && (px - B.x) * BOX + (pz - B.z) * BOZ > 5)) { st[i] = ST.OUT; continue; }
        // memory: a man who has not moved for a while stops believing in the gate and tries the wall; after the wall, the gate again
        if (v2 < .7) stuck[i] += h; else if (stuck[i] > 0) stuck[i] -= h * .5; if (!C.breached) { if (goal[i] === 0 && stuck[i] > 2.5 + 6 * hash(i, 16) && px > 20) { goal[i] = pz < PLAZA.gateZ + (hash(i, 17) - .5) * 30 ? 1 : 2; stuck[i] = 0; } else if (goal[i] && stuck[i] > (o.patience ?? 14) * (1 + hash(i, 18))) { goal[i] = 0; stuck[i] = 0; } }
        if (!C.breached && o.breachKeep && goal[i] === 1) stuck[i] = 0;
        const p = pr[i]; if (p > .62) { crush[i] += h * (p - .5) * 2; if (crush[i] > (9 + 10 * hash(i, 19)) * (o.patience ? 6 : 1) / lethal) { C.counts.crushed++; fall(i, true); continue; } } else if (crush[i] > 0) crush[i] -= h * .3;
        if (flag[i] & 1 && t > tm2[i] && tm2[i] > 0) { tm2[i] = 0; fall(i, R() < .25); continue; } // a standard-bearer stands a moment, and goes down with it
        if (v2 > 2.5 && rho[i] > 2.5 && R() < .012 * h * rho[i]) { fall(i, false); continue; } // tripped
        const ax = px - B.x, az = pz - B.z, v = -(ax * BOX + az * BOZ), u = ax * bnz - az * bnx; if (v > 0 && v < 3.2 && Math.abs(u) < B.half + 1) { wallP += p; wallN++; }
      }
    }
    // the wall: load is what the front ranks are carrying against it; it yields when the load has stayed past what mud two feet thick will take
    const sN = wallP * (wallN > 12 ? 1 : wallN / 12); C.strain += (sN - C.strain) * Math.min(1, h * .8); C.wallN = wallN; if (!C.breached && !C.breaching && C.phase === 'signal') { const th = o.strainMin ?? 30; if (C.strain > th) { C.load += (C.strain - th) * h; if (!C.crushed && C.load > 1) { C.crushed = true; emit('crush', { strain: C.strain, at: BREACH.in }); } if (C.load > (o.strainLimit ?? 600)) breach(); } }
    if (C.breaching && t >= C.tBreach) openWall();
    C.alive = alive; C.inside = inside; if (C.phase !== 'signal' && C.phase !== 'after') return; if (!C.emptied && t - C.tSignal > 20 && inside < n * .004) { C.emptied = true; emit('empty', { down: C.counts.down, escaped: C.counts.escaped }); }
  }
  const tPanicL = i => tPanic[i] || (tPanic[i] = C.tSignal + .8 + 1.5 * hash(i, 20));
  /** blades: anyone within reach of a hostile repulsor is worn down and falls. The level decides who is hostile */
  function hostile(i, px, pz, h, reach, need) { for (let k = 0; k < C.nrep; k++) { const q = C.reps[k]; if (!q.h) continue; const d2 = (px - q.x) ** 2 + (pz - q.z) ** 2, rr = q.r + reach; if (d2 < rr * rr) { hurt[i] += h * (.5 + hash(i, 26)); if (hurt[i] > need) { const wasCarry = st[i] === ST.CARRY; if (wasCarry) { LM.slots[slotOf[i]].a = -1; slotOf[i] = -1; litOf[i] = -1; drop(i, 2); } fall(i, true); if (wasCarry) emit('bearer-fell', { carriers: LM.carriers - 1, x: px, z: pz }); } return; } } }
  /** social forces on i from everyone within arm's reach; also density, pressure, helping the fallen, side-stepping oncoming people */
  function neighbours(i, px, pz, wx, wz, h, down, nr) {
    const c = ccell[i]; let ax = 0, az = 0, cnt = 0, p = 0, mvx = 0, mvz = 0; const myvx = vx[i], myvz = vz[i], helper = flag[i] & 2 && !down && st[i] === ST.PANIC && pr[i] < .25;
    if (c >= 0) { const ci = c % GW; for (let b = -GW; b <= GW; b += GW) for (let a = -1; a <= 1; a++) { if (ci + a < 0 || ci + a >= GW) continue; const q = c + b + a; if (q < 0 || q >= GW * GH) continue; for (let k = cs(q), e = ce(q); k < e; k++) { const j = cidx[k]; if (j === i) continue; const dx = px - x[j], dz = pz - z[j], d2 = dx * dx + dz * dz; if (d2 > 1) continue; const sj = st[j]; if (sj === ST.DEAD) { if (d2 < .2) cnt += .5; continue; } cnt++; mvx += vx[j]; mvz += vz[j];
      if (sj === ST.FALLEN) { if (helper && d2 < .8 && tm[j] > C.t + .4 && R() < .5 * h) { st[i] = ST.HELP; tm[i] = C.t + 1.1; tm[j] = C.t + .9; crush[j] = 0; setAnim(i, AN.bow); vx[i] = vz[i] = 0; yaw[i] = Math.atan2(-dx, -dz); dirty[i] = 1; C.counts.helped++; } if (d2 < .16) cnt += .5; continue; }
      if (d2 < RAD2) { const d = Math.sqrt(d2) || .01, ov = RAD - d, kf = sj === ST.STAND || sj === ST.CARRY ? 1.6 : 1; ax += dx / d * ov * kf; az += dz / d * ov * kf; p += ov; }
      else if (myvx * vx[j] + myvz * vz[j] < -1) { const sp = hyp(myvx, myvz) || 1; ax += -myvz / sp * .05; az += myvx / sp * .05; } // oncoming: keep right, which is how lanes form
    } } }
    for (let k = 0; k < nr; k++) { const q = C.reps[k], dx = px - q.x, dz = pz - q.z, d2 = dx * dx + dz * dz, rr = q.r + .3; if (d2 < rr * rr) { const d = Math.sqrt(d2) || .01, ov = (rr - d) * q.f; let nx_ = dx / d, nz_ = dz / d; const sl = hyp(q.vx, q.vz); if (sl > 1) { const sxd = -q.vz / sl, szd = q.vx / sl, side = dx * sxd + dz * szd > 0 ? 1 : -1; nx_ = nx_ * .5 + sxd * side * .8; nz_ = nz_ * .5 + szd * side * .8; } ax += nx_ * ov * 1.4; az += nz_ * ov * 1.4; if (q.h && sl > 4 && d < 1.2 && !down && R() < 2.5 * h) { C.counts.ridden++; fall(i, R() < .3 * lethal); return; } } }
    rho[i] += (cnt - rho[i]) * .35; pr[i] += (p - pr[i]) * .3; if (down) return;
    // follow the people round you a little (this is what makes streams), want your own way mostly
    if (cnt > 0) { wx = wx * .85 + mvx / cnt * .15; wz = wz * .85 + mvz / cnt * .15; }
    vx[i] += ((wx - myvx) * 2.6 + ax * 55) * h; vz[i] += ((wz - myvz) * 2.6 + az * 55) * h;
  }
  // litter: height and list follow the hands under it; empty places are taken by the nearest lord
  function stepLitters(h) {
    for (const L of C.litters) { let c = 0, l = 0, r = 0; for (const s of L.slots) if (s.a >= 0 && st[s.a] === ST.CARRY) { c++; s.s < 0 ? l++ : r++; } L.carriers = c; const k = c / L.need; L.sag += ((L.down || c < 3 ? 1 : (1 - k) * .3) - L.sag) * Math.min(1, h * (L.down ? 1.5 : 2.5)); L.roll += (clamp((r - l) / L.need * 1.2, -.3, .3) - L.roll) * Math.min(1, h * 2); if (!L.main && c < 3 && C.phase === 'signal') L.down = true; }
    if (C.phase !== 'signal' || LM.down || !CARRY) { LM.pool = 0; return; } let pool = 0; for (let i = 0; i < n; i++) if (st[i] === ST.HOLD) pool++; LM.pool = pool;
    if ((C.tick & 3) === 0) for (let si = 0; si < LM.slots.length; si++) { const s = LM.slots[si]; if (s.a >= 0 && (st[s.a] === ST.CARRY || st[s.a] === ST.TOSLOT)) continue; s.a = -1; const tx_ = LM.x - s.f, tz_ = LM.z + s.s; let best = -1, bd = 400; for (let i = 0; i < n; i++) if (st[i] === ST.HOLD) { const d = (x[i] - tx_) ** 2 + (z[i] - tz_) ** 2; if (d < bd) { bd = d; best = i; } } if (best >= 0) { st[best] = ST.TOSLOT; slotOf[best] = si; s.a = best; } }
    if (LM.carriers < (o.minCarriers ?? 6) && pool === 0 && C.t - C.tSignal > 5) C.topple();
  }
  // ------------------------------------------------------------ step
  C.step = (h = 1 / 30) => {
    C.t += h; C.tick++; if (C.phase === 'idle') { C.nrep = 0; return; }
    if (C.phase === 'signal' || C.phase === 'after') { stepRiders(h); buildGrid(); stepPanic(h); stepLitters(h); }
    else { stepEnter(h); stepLitters(h); if ((C.tick & 7) === 0) buildGrid(); }
    C.nrep = 0;
  };
  // ------------------------------------------------------------ queries (plaza frame)
  C.nearest = (px, pz, r = 3) => { let best = -1, bd = r * r; const c0 = cellOf(px, pz); if (c0 < 0) return null; const R_ = Math.ceil(r), ci = c0 % GW, cj = c0 / GW | 0; for (let b = -R_; b <= R_; b++) for (let a = -R_; a <= R_; a++) { const i2 = ci + a, j2 = cj + b; if (i2 < 0 || j2 < 0 || i2 >= GW || j2 >= GH) continue; const q = i2 + j2 * GW; for (let k = cs(q), e = ce(q); k < e; k++) { const j = cidx[k], d = (x[j] - px) ** 2 + (z[j] - pz) ** 2; if (d < bd && st[j] !== ST.PARK) { bd = d; best = j; } } } return best < 0 ? null : { i: best, x: x[best], z: z[best], d: Math.sqrt(bd), role: role[best], state: st[best], vx: vx[best], vz: vz[best] }; };
  const fl = { density: 0, pressure: 0, speed: 0, vx: 0, vz: 0 };
  /** people per square metre, mean pressure, mean velocity around a point (4 m cells, bilinear) */
  C.flowAt = (px, pz) => { const fx = (px - GX0) / 4 - .5, fz = (pz - GZ0) / 4 - .5, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; let N = 0, P = 0, S = 0, Vx = 0, Vz = 0; for (let k = 0; k < 4; k++) { const ii = i + (k & 1), jj = j + (k >> 1); if (ii < 0 || jj < 0 || ii >= DW || jj >= DH) continue; const w = ((k & 1) ? a : 1 - a) * ((k >> 1) ? b : 1 - b), c = ii + jj * DW; N += dN[c] * w; P += dP[c] * w; S += dV[c] * w; Vx += dVx[c] * w; Vz += dVz[c] * w; } const m = N > .01 ? 1 / N : 0; fl.density = N / 16; fl.pressure = P * m; fl.speed = S * m; fl.vx = Vx * m; fl.vz = Vz * m; return fl; };
  C.pressureAt = (px, pz) => C.flowAt(px, pz).pressure;
  C.blocked = isB; C.regrid = buildGrid; C.LM = LM;
  /** order-sensitive checksum of the whole state, for determinism tests */
  C.hash = () => { let hsh = 2166136261 >>> 0; const mix = v => { hsh ^= v | 0; hsh = Math.imul(hsh, 16777619) >>> 0; }; for (let i = 0; i < n; i++) { mix(st[i]); mix(Math.round(x[i] * 1000)); mix(Math.round(z[i] * 1000)); mix(Math.round(vx[i] * 1000)); } mix(C.counts.down); mix(C.counts.escaped); mix(Math.round(C.strain * 1000)); return hsh.toString(16); };
  C.count = () => { const c = new Array(11).fill(0); for (let i = 0; i < n; i++) c[st[i]]++; return c; };
  return C;
}
