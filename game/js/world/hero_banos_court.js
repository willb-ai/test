// Pultumarca, part 2: the royal house. Local frame: +Z toward the rider, y = 0 the court floor, x to the right of someone looking out of the gallery's left... (local +X = rider's left).
// Real plan kept (Xerez): a court, a stone pool with steps fed by one scalding and one cold pipe, glossy red plaster, painted eaves, a room of four lime-white bell vaults, a gallery looking on an orchard.
import * as THREE from 'three';
import { K, C, ST, mul, mix, lerp, clamp, beamMesh } from './monuments_kit.js';
import { mat, tex, U } from '../render/materials.js';
import { noise2, fbm } from '../core/noise.js';
/** every dimension the rest of the set needs (court-local metres) */
export const COURT = { halfW: 43, front: 74, back: -24, pool: [[1.95, 29.5, 10, 62], [-29.5, -1.95, 10, 62]], waterY: -.14, path: 1.25, parley: 6.5, throne: [0, 2.0, -14.4], slot: { w: 6.4, h: 15.5, t: .74 }, roofY: 17, meet: [10.5, 20.5, -1.2, 7], portal: { w: 7, h: 12.5 } };
// polished plaster: lime burnished with a stone over red earth and bitumen. Long soft reflections, trowel waves, a few craze lines
const GLOSS = c => mat({ unique: true, vertexColors: true, color: '#fff', rough: .26, surf: 'sand', detail: .22, rim: .05, key: 'banosGloss', fragPars: '', lightCode: `{ vec2 p = vec2(tWP.x + tWP.z, tWP.y); float a = texture2D(uNoise, p * .05).r - .5, b = texture2D(uNoise, p * .23).g - .5, e = .03; vec3 tt = normalize(cross(tUp, tN) + 1e-4), bb = tUp; float ga = texture2D(uNoise, p * .19 + vec2(e, 0.)).r - texture2D(uNoise, p * .19).r, gb = texture2D(uNoise, p * .19 + vec2(0., e)).r - texture2D(uNoise, p * .19).r; tN = normalize(tN + (tt * ga + bb * gb) * .28); tWN = (vec4(tN, 0.) * viewMatrix).xyz; tRough = clamp(tRough + a * .22 + b * .12, .12, .7); float cr = smoothstep(.014, .0, abs(texture2D(uNoise, p * .37).r - .5)); tAlb *= (1. + a * .35 + b * .18) * (1. - .35 * cr); float dr = smoothstep(.55, .8, texture2D(uNoise, vec2(p.x * .31, p.y * .018)).r); tAlb *= 1. - .25 * dr; }` });
const BLACK = () => mat({ unique: true, vertexColors: true, rough: .32, surf: 'stone', detail: .6, rim: .1, key: 'banosBlack' });
const ICHU = () => { const t = tex.get('thatch'); return mat({ unique: true, vertexColors: true, map: t, surf: 'wood', detail: 1.2, rough: .9, paint: .5, rim: .25, weather: true }); };
/** the three custom surfaces ride on kit keys that this build does not use otherwise */
const REMAP = { bronze: GLOSS, rope: BLACK, thatch: ICHU, igold: null };
export function buildCourt({ seed = 1532 } = {}) {
  const k = new K(seed), A = COURT, white = C('#f3e7cf'), red = C('#7e120d'), red2 = C('#5a0c0b'), bone = mul(C('#d9c6a4'), .92), blk = C('#15161a'), dark = mul(C('#3b3a40'), .9), R = k.r;
  // ---------------------------------------------------------------- ground: dark dressed flags round the mirror
  const fl = (x0, x1, z0, z1, y = 0, c = mul(bone, .62), size = 2.1) => { k.quad('pave', [x0, y - .07, z1], [x1, y - .07, z1], [x1, y - .07, z0], [x0, y - .07, z0], mul(c, .35)); k.paving('pave', x0, x1, z0, z1, y, c, { size }); k.col((x0 + x1) / 2, y - 1.5, (z0 + z1) / 2, x1 - x0, 1.5, z1 - z0, { climb: false }); };
  fl(-42, -30.4, 2, 73); fl(30.4, 42, 2, 73); fl(-30.4, 30.4, 63, 73); fl(-9, 9, .2, 9.1, 0, mul(bone, .8), 1.7); fl(-30.4, -9, .2, 9.1); fl(21.4, 30.4, .2, 9.1); fl(9, 21.4, 7.9, 9.1); fl(-42, 42, -7, .2); 
  // black kerbs: a single hard line round each half of the mirror
  const kerb = (x, z, w, d, h = .3) => k.slab('rope', x, -.5, z, w, .5 + h, d, blk, { bev: .05, blocks: false }); for (const s of [-1, 1]) { kerb(s * 29.95, 36, .9, 54); kerb(s * 15.9, 62.5, 29, .9); kerb(s * 15.9, 9.5, 29, .9); }
  // ---------------------------------------------------------------- the path one horse wide, with the two channels cut in its shoulders
  { let z = 73; const zs = []; while (z > 9.2) { const h = Math.min(z - 9.1, 1.5 + R() * 1.1); k.slab('mega', 0, -.75, z - h / 2, 2.5 - R() * .05, .87, h - .03, mul(bone, .93 + R() * .14), { bev: .045, blocks: false }); z -= h; } k.col(0, -1.5, 41, 2.5, 1.62, 64, { climb: false });
    for (const s of [-1, 1]) { k.slab('rope', s * 1.32, -.75, 36, .14, .84, 54, blk, { bev: .03, blocks: false }); k.slab('rope', s * 1.9, -.75, 36, .16, .84, 54, blk, { bev: .03, blocks: false }); k.quad('rope', [s * 1.6 - .25, -.12, 63], [s * 1.6 + .25, -.12, 63], [s * 1.6 + .25, -.12, 9], [s * 1.6 - .25, -.12, 9], mul(blk, .6)); } }
  // ---------------------------------------------------------------- the pool where hot and cold meet: three steps down, two spouts out of one black block
  { const [x0, x1, z0, z1] = A.meet, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < 4; i++) { const e = i * .55, y1 = -i * .34, y0 = y1 - .34, a = x0 + e, b = x1 - e, c = z0 + e, d = z1 - e, q = mul(bone, .95 - i * .12); k.quad('fine', [a, y0, c], [b, y0, c], [b, y1, c], [a, y1, c], q); k.quad('fine', [b, y0, d], [a, y0, d], [a, y1, d], [b, y1, d], q); k.quad('fine', [a, y0, d], [a, y0, c], [a, y1, c], [a, y1, d], q); k.quad('fine', [b, y0, c], [b, y0, d], [b, y1, d], [b, y1, c], q); const e2 = e + .55; for (const [p0, p1, r0, r1] of [[a, b, c, c + .55], [a, b, d - .55, d], [a, a + .55, c, d], [b - .55, b, c, d]]) k.quad('fine', [p0, y0, r1], [p1, y0, r1], [p1, y0, r0], [p0, y0, r0], mul(q, 1.08)); } k.quad('fine', [x0, -1.5, z1], [x1, -1.5, z1], [x1, -1.5, z0], [x0, -1.5, z0], mul(bone, .5));
    k.slab('rope', x0 - .45, 0, cz, .9, .34, z1 - z0 + 1.8, blk, { bev: .05 }); k.slab('rope', x1 + .45, 0, cz, .9, .34, z1 - z0 + 1.8, blk, { bev: .05 }); k.slab('rope', cx, 0, z1 + .45, x1 - x0, .34, .9, blk, { bev: .05 }); 
    k.slab('rope', x1 + .7, 0, cz, 1.9, 2.3, 4.4, blk, { bev: .12, b: .05, blocks: false, col: true });
    // The water runs between two low cheeks of black stone. Sinter gathers at
    // the hot outlet, deepest at the lip, unlike the clean cut of the cold one.
    for (const s of [-1, 1]) {
      const z = cz + s * 1.1, hot = s < 0;
      k.slab('rope', x1 - .5, 1.26, z, 1.3, .23, .54, mul(blk, 1.3), { bev: .034 });
      for (const side of [-1, 1]) {
        k.slab('rope', x1 - .5, 1.48, z + side * .221, 1.3, .21, .098, blk, { bev: .016 });
        if (hot) k.slab('fine', x1 - .86, 1.683, z + side * .221, .56, .02, .086, mul(bone, .67), { bev: .007 });
      }
      k.mark(hot ? 'spoutHot' : 'spoutCold', x1 - 1.15, 1.57, z);
    }
    k.mark('bath', cx, -.3, cz, { yaw: 0 }); k.mark('bathEdge', cx - 2, 0, z1 + 1.6, { yaw: Math.PI }); }
  // ---------------------------------------------------------------- gallery floor and the steps up to it
  for (let i = 0; i < 4; i++) k.slab('mega', 0, i * .3, -15.2 - i * .35, 76 - i * .8, .3, 17.2 - i * .7, mul(bone, .9 + i * .02), { bev: .05, blocks: false, topKey: 'pave' }); k.col(0, 0, -15.5, 74, 1.2, 16, { climb: false }); k.col(0, 0, -6.9, 24, 1.2, 1.6, { ry: Math.PI, ramp: true, climb: false });
  k.slab('rope', 0, 1.2, -14.2, 9.6, .28, 7.2, blk, { bev: .05 }); k.slab('rope', 0, 1.48, -14.5, 6.2, .28, 5, blk, { bev: .05 }); k.col(0, 1.2, -14.4, 6.2, .56, 5, { climb: false }); k.col(0, 1.2, -10.9, 6, .56, 1.6, { ry: Math.PI, ramp: true, climb: false });
  // ---------------------------------------------------------------- back wall: one plane of wet red, leaning away, with the slot the sun goes down in
  const sl = A.slot, N = []; for (const s of [-1, 1]) for (const x of [9.6, 16.4, 23.2, 30]) N.push({ x: s * x, y: 3.2, w: 2.5, h: 7.6, t: .76, jk: .9 }); const redG = p => mul(mix(red2, red, clamp(p[1] / 15)), 1); const wh = p => p[1] > 14.2 ? white : redG(p);
  k.at(0, 1.2, -21.4, 0, () => { k.wall({ x0: -36, x1: 36, h: 16.4, th: 3.2, b: .045, bb: .0, jn: 2, jd: .42, jg: .55, key: 'bronze', c: redG, cin: p => mul(red2, .8), blocks: false, doors: [{ x: 0, w: sl.w, h: sl.h, t: sl.t }], niches: N }); for (const s of [-1, 1]) k.slab('plaster', s * 20.2, 0, .01, 31.4, .19, .07, white, { bev: .018 }); });
  // white jambs round the slot and a white dado line: lime over red, as Inca plasterers finished it
  for (const s of [-1, 1]) { const w0 = sl.w / 2 + 1.1, w1 = w0 * sl.t + .1; k.face('plaster', s > 0 ? [[w0, 1.2, -21.28], [w0 + .55, 1.2, -21.28], [w1 + .55, 17.0, -22.0], [w1, 17.0, -22.0]] : [[-w0 - .55, 1.2, -21.28], [-w0, 1.2, -21.28], [-w1, 17.0, -22.0], [-w1 - .55, 17.0, -22.0]], white); }
  // ---------------------------------------------------------------- piers: eight leaning monoliths, black to the knee, red above, white capital band
  for (const s of [-1, 1]) for (const x of [11.5, 20, 28.5, 37]) { const z = -8.6; k.slab('rope', s * x, 1.2, z, 3.5, 1.5, 3.1, blk, { bev: .1, b: .03, blocks: false }); k.slab('bronze', s * x, 2.7, z, 3.3, 11.6, 2.9, p => mul(mix(red2, red, clamp((p[1] - 2) / 11)), 1.05), { bev: .14, b: .036, blocks: false, bottom: false }); k.slab('plaster', s * x, 14.3, z, 2.62, .8, 2.2, white, { bev: .06 }); k.slab('bronze', s * x, 15.1, z, 3.1, 1.0, 2.7, red, { bev: .08 }); k.col(s * x, 1.2, z, 3.2, 14, 2.9); }
  // eaves beam, painted to match, with a stepped white meander the length of it
  k.slab('bronze', 0, 16.0, -8.5, 82, 1.5, 3.2, red, { bev: .1, blocks: false }); for (let i = 0; i < 40; i++) { const x = -39 + i * 2; for (const [a, b, w, h] of [[0, 0, .5, .8], [.5, .4, .5, .4], [1, 0, .5, .4]]) k.face('plaster', [[x + a, 16.35 + b, -6.88], [x + a + w, 16.35 + b, -6.88], [x + a + w, 16.35 + b + h, -6.88], [x + a, 16.35 + b + h, -6.88]], white); }
  for (let i = 0; i < 21; i++) k.tube('wood', [[-40 + i * 4, 17.5, -4.2], [-40 + i * 4, 17.1, -23.6]], .24, C('#4a2c1c'), { sides: 7 });
  // ---------------------------------------------------------------- roof: four metres of ichu in courses, sagging like a hide, eaves low as a brow
  { const W = 45, zf = -2.6, zb = -28, y0 = 15.6, rise = 12.5, tiers = 7, zc = (zf + zb) / 2, hd = (zf - zb) / 2, sag = x => -.9 * Math.exp(-((x / 20) ** 2)) + .5 * (x / W) ** 2;
    for (const s of [1, -1]) for (let t = 0; t < tiers; t++) { const a = t / tiers, b = (t + 1.22) / tiers, nx = 84; k.grid('thatch', nx, 3, (u, v) => { const q = lerp(a, Math.min(1, b), v), x = (u * 2 - 1) * (W - q * 7.5), lip = v < .01 ? -.5 - noise2(x * 1.9 + t * 7, s * 3 + t) * .34 - noise2(x * 7.1, t * 5 + s) * .16 : 0; const e = Math.sin(q * Math.PI / 2), z = zc + s * (hd * (1 - q * .97) + (1 - v) * .34), y = y0 + rise * (q * .86 + .14 * e) + lip + sag(x) * (1 - .4 * q) + (1 - v) * .25; return [x, y, z]; }, p => mul(mix(C('#6f5230'), C('#c9a25c'), clamp(.35 + .5 * noise2(p[0] * .5, p[1] * 1.3) + .3)), .9), { flip: s < 0 }); }
    for (const s of [-1, 1]) k.grid('thatch', 14, 6, (u, v) => { const q = v, z = zc + (u * 2 - 1) * hd * (1 - q * .97) * s * -1; return [s * (W - q * 7.5 + .2 * Math.sin(u * 40)), y0 + rise * q - (v < .01 ? .4 + noise2(z * 2, 3) * .3 : 0) + .4, z]; }, mul(C('#9a7a48'), .9));
    k.grid('thatch', 84, 3, (u, v) => { const x = (u * 2 - 1) * 38, a = v * Math.PI; return [x, y0 + rise + sag(x) * .6 - .1 + Math.sin(a) * .75, zc + Math.cos(a) * 1.1]; }, mul(C('#8a6a3c'), .95)); for (let i = 0; i < 19; i++) { const x = -36 + i * 4; k.tube('wood', [[x - .5, y0 + rise - 1.0 + sag(x) * .6, zc + 1.9], [x, y0 + rise + 1.05 + sag(x) * .6, zc], [x + .5, y0 + rise - 1.0 + sag(x) * .6, zc - 1.9]], .13, C('#3b2416'), { sides: 6 }); }
    k.quad('iearth', [-W, 15.75, zf + .6], [-W, 15.75, zb], [W, 15.75, zb], [W, 15.75, zf + .6], C('#2a1a10')); k.face('thatch', [[-W, 15.1, zf + .1], [W, 15.1, zf + .1], [W, 16, zf - .1], [-W, 16, zf - .1]], C('#4c3a22')); }
  // ---------------------------------------------------------------- side walls: 15 m, glossy red between white, running out of sight into steam
  for (const s of [-1, 1]) k.at(s * A.halfW, 0, 24.5, -s * Math.PI / 2, () => { const L = 49, n = []; for (let i = 0; i < 7; i++) n.push({ x: -42 + i * 14, y: 1.5, w: 4.2, h: 8.4, t: .74, jk: 1.1 }); k.wall({ x0: -L, x1: L, h: 14, th: 3.4, b: .06, bb: .04, jn: 3, jd: .42, jg: .62, key: 'bronze', c: p => p[1] < 1.15 ? blk : mul(mix(red2, red, clamp(p[1] / 12)), 1), cin: p => mul(red2, .75), blocks: false, niches: n, backKey: 'mega', backC: bone }); k.slab('plaster', 0, 14, -1.9, L * 2, 1.1, 3.6, white, { bev: .1 }); k.slab('bronze', 0, 15.1, -1.9, L * 2 + .4, .45, 4.1, red, { bev: .06 }); });
  // ---------------------------------------------------------------- the gate: unpainted giant stone, a hole for gods with a path for one horse
  k.at(0, 0, A.front + 3, Math.PI, () => { const g = A.portal; k.wall({ x0: -45, x1: -13, h: 12, th: 4, b: .05, bb: .05, jn: 0, key: 'mega', c: bone }); k.wall({ x0: 13, x1: 45, h: 12, th: 4, b: .05, bb: .05, jn: 0, key: 'mega', c: bone }); k.wall({ x0: -13.4, x1: 13.4, h: 19.5, th: 6.5, b: .07, bb: .07, jn: 4, jd: .5, jg: .85, key: 'mega', c: bone, doors: [{ x: 0, w: g.w, h: g.h, t: .72 }] }); k.slab('mega', 0, 19.5, -3.2, 25.6, 1.6, 5.6, mul(bone, 1.03), { bev: .2 }); }); fl(-3.5, 3.5, 72.8, 81, 0, mul(bone, .8), 1.6);
  // Two lengths of dark cochineal frame the open gate from the far bank.
  // A folded lower edge and bands of camelid fibre remain legible in the steam.
  for (const s of [-1, 1]) {
    const x = s * 8.4, top = 18.86, hem = 1.9 + .15 * s, rod = A.front + 8.47;
    k.tube('wood', [[x - 2.02, top, rod], [x + 2.02, top, rod]], .12, C('#4a2919'));
    for (const end of [-1, 1]) {
      const pin = x + end * 1.83;
      k.tube('wood', [[pin, top, rod - .56], [pin, top, rod + .12]], .11, C('#4a2919'));
      k.ball('gold', x + end * 2.02, top, rod, .16, .16, .16, C('#c9a24d'), { sides: 8, rings: 4 });
    }
    const cloth = (u, v) => {
      const q = 1 - v, fold = Math.sin(u * 27 + s * q * 2.2) + .4 * Math.sin(u * 44 - q);
      return [x + (u - .5) * 3.24 + .2 * q * q, lerp(hem + .058 * fold, top, v),
        rod + .09 + 1.35 * q + q * (.16 * fold + .25 * Math.sin(v * Math.PI))];
    };
    for (const [a, b, tint] of [[0, .04, red2], [.04, .055, white], [.055, .11, red], [.11, .127, C('#c99847')], [.127, .15, red2], [.15, .165, white], [.165, 1, C('#801324')]]) {
      k.grid('cloth', 26, b === 1 ? 10 : 1, (u, v) => cloth(u, lerp(a, b, v)), tint);
    }
  }
  // ---------------------------------------------------------------- four bell vaults, lime white "as snow"
  for (const [x, H] of [[-47, 25], [-64, 31], [47, 25], [64, 31]]) k.at(x, -1, -33, 0, () => { const Rb = 8.2, pr = []; for (let i = 0; i <= 26; i++) { const t = i / 26, r = t < .97 ? Rb * (Math.pow(1 - Math.pow(t, 2.3), .62) * .92 + .08 * (1 - t)) + .28 : .3; pr.push([r * (1 + .012 * Math.sin(t * 90)), t * H]); } pr.push([.34, H + .9], [.0, H + 1.1]); k.lathe('plaster', pr, p => mul(C('#fff6e4'), .80 + .2 * clamp(p[1] / H)), { sides: 56 }); k.cyl(0, 0, 0, Rb, H); });
  // the sun through the slot, falling the length of the path
  k.mark('throne', 0, 2.04, -14.4, { yaw: 0 }); k.mark('veil', 0, 5.15, -12.3, { yaw: 0 }); k.mark('veilWoman', -2.75, 1.76, -12.2, { yaw: .35 }); k.mark('veilWoman', 2.75, 1.76, -12.2, { yaw: -.35 }); for (const [x, z] of [[-1.5, -12.9], [1.5, -12.9], [-2.2, -14], [2.2, -14], [-1.7, -15.6], [1.7, -15.6]]) k.mark('women', x, 1.76, z, { yaw: 0 }); k.mark('noble', 3.9, 1.48, -11.6, { yaw: .2 }); k.mark('interpreter', 1.9, 0, 2.6, { yaw: 2.9 });
  for (const s of [-1, 1]) for (const i of [0, 1, 2, 3]) k.mark('captains', s * (6.2 + i * 1.5), 1.2, -9.4 + (i % 2) * .9, { yaw: -s * .25 }); k.mark('cupWomen', -7.4, 1.2, -10.4, { yaw: .3 }); k.mark('cupWomen', -8.6, 1.2, -11.2, { yaw: .3 });
  k.mark('parley', 0, 0, 4.6, { yaw: Math.PI }); k.mark('parley2', -2.6, 0, 5.4, { yaw: Math.PI }); k.mark('horseHalt', 0, 1.2, -8.6, { yaw: Math.PI, note: 'muzzle 1.6 m from the veil line: the breath reaches him' }); k.mark('matEdge', 0, .0, -2.6, { yaw: Math.PI }); k.mark('chargeFrom', 0, .12, 30, { yaw: Math.PI }); k.mark('gate', 0, 0, 77, { yaw: Math.PI }); k.mark('gateIn', 0, .12, 70, { yaw: Math.PI }); k.mark('midPath', 0, .12, 38, { yaw: Math.PI }); k.mark('window', -23, 1.2, -19.5, { yaw: 0, note: 'for the watchers at the window' }); k.mark('orchard', -58, 0, 12, {}); for (const s of [-1, 1]) k.mark('bowls', s * 8.2, 0, -1.2);
  for (const s of [-1, 1]) k.at(s * 8.2, 0, -1.4, 0, () => { k.lathe('rope', [[.95, 0], [.8, .18], [.34, .4], [.34, .8], [.9, 1.15], [1.15, 1.5], [1.05, 1.5], [.7, 1.25], [0, 1.2]], mul(blk, 1.5), { sides: 30 }); k.cyl(0, 0, 0, .9, 1.5); });
  // his stool: a low tiana of gold over wood, on a cumbi mat of crimson
  k.at(0, 1.76, -14.5, 0, () => { k.slab('cloth', 0, .0, .5, 3.4, .05, 3.0, C('#a3121c'), { bev: .02, blocks: false }); k.slab('cloth', 0, .05, .5, 2.9, .01, 2.5, C('#e0a428'), { bev: .004, blocks: false }); k.slab('cloth', 0, .06, .5, 2.7, .01, 2.3, C('#8a0d18'), { bev: .004, blocks: false }); k.slab('gold', 0, .07, 0, .78, .05, .46, C('#ffd257'), { bev: .015, blocks: false }); k.slab('gold', 0, .12, 0, .34, .15, .3, C('#ffd257'), { bev: .02, blocks: false }); k.grid('gold', 12, 3, (u, v) => { const x = (u - .5) * .82; return [x, .27 + x * x * .42, (.5 - v) * .44]; }, C('#ffd257')); });
  const g = k.build('banosCourt', { size: { w: 92, h: 32, d: 110 }, floorY: 0 }), mats = {}; g.traverse(m => { if (!m.isMesh) return; const s = m.name.split(':')[1]; if (REMAP[s]) { m.material = mats[s] ||= REMAP[s](); } });
  return g;
}
/** the blade of sun on the axis; dir = world direction the light travels, court placement given */
export function sunBlade(origin, right, sunDir, h, w, floorY) { const d = sunDir.clone().negate(), L = (h + 1.5) / Math.max(.05, -d.y); return beamMesh(origin.clone().addScaledVector(right, -w / 2), right.clone().multiplyScalar(w), new THREE.Vector3(0, h, 0), d.multiplyScalar(L), [1, .78, .5], .55, { soft: .12, fade: .5, floor: floorY, dens: .035 }); }
