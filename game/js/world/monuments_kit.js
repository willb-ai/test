// Monument geometry kit: merged buckets per surface, trapezoid walls with stepped jambs, tocapu reliefs,
// vertex-baked interior light, volumetric beams, flames and steam. Owner: production design (monuments).
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { mat, tex, U, toonUniforms, GLSL } from '../render/materials.js';

const cc = new Map(), P2 = Math.PI * 2;
/** linear rgb triple from hex */
export function C(hex, k = 1) { const q = hex + k; if (!cc.has(q)) { const c = new THREE.Color(hex); cc.set(q, [c.r * k, c.g * k, c.b * k]); } return cc.get(q); }
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** local stone colours */
export const ST = { mud: '#e8b27a', mudpale: '#f4d3a2', mudred: '#c9744a', bone: '#f7e9d0', sand: '#e8c894', rose: '#e0a483', gold: '#f6d3a2', andesite: '#5f6f8c', basalt: '#3f4a63', lime: '#d5d6cf', silver: '#c9ccc9', rock: '#b79a78', earth: '#dcab6c', white: '#fdf8ec', red: '#b8281f', dusk: '#8f7f9c' };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ------------------------------------------------------------------ baked textures (albedo + normal from one height function)
const hash = (i, j, s = 0) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
function vn(u, v, px, py, s) { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = mod(i, px), b = mod(i + 1, px), c = mod(j, py), d = mod(j + 1, py); return lerp(lerp(hash(a, c, s), hash(b, c, s), fx), lerp(hash(a, d, s), hash(b, d, s), fx), fy); }
function bake(w, h, fn, str) {
  const H = new Float32Array(w * h), A = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4), o = { h: 0, k: 1, warm: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; fn((x + 0.5) / w, (y + 0.5) / h, o); H[i] = o.h; A[i * 4] = clamp(o.k * (1 + o.warm)) * 255; A[i * 4 + 1] = clamp(o.k) * 255; A[i * 4 + 2] = clamp(o.k * (1 - o.warm)) * 255; A[i * 4 + 3] = 255; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = (H[y * w + (x + 1) % w] - H[y * w + (x + w - 1) % w]) * str, dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * str, l = 1 / Math.hypot(dx, dy, 1); N[i * 4] = (-dx * l * 0.5 + 0.5) * 255; N[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; N[i * 4 + 2] = (l * 0.5 + 0.5) * 255; N[i * 4 + 3] = 255; }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(A, true), normalMap: mk(N, false) };
}
// megalithic courses: few huge stones, hairline joints, paired lifting bosses
function megaFn(tw, th, rows, per, seed, joint, bosses = .3) {
  const r = rng(seed), hs = Array.from({ length: rows }, () => 0.75 + r() * 0.7), S = hs.reduce((a, b) => a + b); let y = 0;
  const R = hs.map((h, i) => { const n = per + (r() * 2 | 0), ws = Array.from({ length: n }, () => 0.55 + r()), s = ws.reduce((a, b) => a + b), off = r(); let x = 0; return { y0: y, y1: y += h / S, off, c: ws.map((w, j) => ({ x0: x, x1: x += w / s, k: 0.945 + r() * 0.055, w: (r() - 0.5) * 0.035, boss: r() < bosses })) }; });
  return (u, v, o) => {
    const wob = (vn(u, v, 12, 10, 3) - 0.5) * 0.004, vv = mod(v + wob, 1), row = R.find(q => vv < q.y1) || R[rows - 1], uu = mod(u + row.off + wob, 1), c = row.c.find(q => uu < q.x1) || row.c[row.c.length - 1];
    const xl = (uu - c.x0) * tw, xr = (c.x1 - uu) * tw, yb = (vv - row.y0) * th, yt = (row.y1 - vv) * th, d = Math.min(xl, xr, yb, yt), n = vn(u, v, 9, 9, 5) * 0.5 + vn(u, v, 30, 30, 6) * 0.3 + vn(u, v, 110, 110, 7) * 0.2;
    o.h = smooth(0, joint * 3.5, d) * joint * 1.6 + n * 0.02; o.k = c.k * (0.93 + n * 0.1) * lerp(o.jk || 0.66, 1, smooth(joint * 0.2, joint * 1.3, d)) * lerp(0.95, 1, smooth(0, 0.6, d)); o.k += smooth(joint * 4, joint * 1.5, yt) * smooth(0, joint * 1.5, yt) * 0.05; o.warm = c.w;
    if (c.boss) { const W = (c.x1 - c.x0) * tw; for (const f of [0.28, 0.72]) { const q = Math.hypot((xl - W * f), (yb - 0.45) * 1.15), b = smooth(0.26, 0.12, q); o.h += b * 0.11; o.k += b * 0.07 - smooth(0.34, 0.24, Math.hypot(xl - W * f, (yb - 0.3))) * (1 - b) * 0.2; } }
  };
}
// cyclopean polygonal: voronoi with pillowed faces
function polyFn(nx, ny, tw, th, seed) {
  const P = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const big = hash(i, j, seed + 7); P.push([((i + 0.5 + (j % 2) * 0.5 + (hash(i, j, seed) - 0.5) * 0.75) / nx) * tw, ((j + 0.5 + (hash(i, j, seed + 1) - 0.5) * 0.7) / ny) * th, 0.86 + hash(i, j, 3) * 0.14, (hash(i, j, 4) - 0.5) * 0.08, big * big * 1.6]); }
  return (u, v, o) => {
    const wob = (vn(u, v, 10, 10, seed) - 0.5) * 0.35, x = u * tw + wob, y = v * th - wob, ci = Math.floor(u * nx), cj = Math.floor(v * ny); let b = null, bd = 1e9; const near = [];
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const ii = mod(i, nx), jj = mod(j, ny), p = P[jj * nx + ii], q = [p[0] + (i - ii) / nx * tw, p[1] + (j - jj) / ny * th], d = (q[0] - x) ** 2 + (q[1] - y) ** 2 - p[4]; near.push([q, d, p]); if (d < bd) { bd = d; b = near[near.length - 1]; } }
    let e = 1e9; for (const n of near) if (n !== b) e = Math.min(e, (n[1] - bd) / (2 * Math.hypot(n[0][0] - b[0][0], n[0][1] - b[0][1])));
    const n = vn(u, v, 14, 14, 5) * 0.6 + vn(u, v, 60, 60, 6) * 0.4; o.h = smooth(0, 0.35, e) * 0.16 + smooth(0, 1.2, e) * 0.16 + n * 0.05; o.k = b[2][2] * (0.9 + n * 0.14) * lerp(0.34, 1, smooth(0.01, 0.12, e)) * lerp(0.86, 1, smooth(0, 0.7, e)); o.warm = b[2][3];
  };
}
// living rock: strata and cracks
const rockFn = (u, v, o) => { const w = vn(u, v, 5, 5, 2) * 0.13 + vn(u, v, 11, 11, 8) * 0.05, s = vn(u * 0.5, v + w, 2, 22, 3), n = vn(u, v, 20, 26, 4) * 0.5 + vn(u, v, 70, 70, 5) * 0.5, cr = Math.abs(vn(u + w, v, 7, 3, 9) - 0.5); o.h = s * 0.5 + n * 0.1 - smooth(0.03, 0, cr) * 0.16; o.k = 0.74 + s * 0.2 + n * 0.1 - smooth(0.022, 0.003, cr) * 0.18; o.warm = (s - 0.5) * 0.1; };
// hammer-dressed granite: peck marks, chips, mineral blooms. Joints come from geometry, not paint
const grainFn = (u, v, o) => { const a = vn(u, v, 4, 4, 31), b = vn(u, v, 13, 13, 32), c = vn(u, v, 47, 47, 33), d = vn(u, v, 128, 128, 34), e = vn(u, v, 230, 230, 35), pk = smooth(.62, .8, c * .6 + d * .4), chip = smooth(.74, .8, b * .55 + c * .45), vein = smooth(.035, .0, Math.abs(vn(u + b * .06, v + a * .1, 5, 3, 37) - .5)); o.h = a * .25 + b * .16 + c * .1 + d * .05 + e * .025 - pk * .07 - chip * .16; o.k = .80 + a * .08 + b * .07 + (d - .5) * .07 + (e - .5) * .09 - pk * .07 - chip * .05 + vein * .06; o.warm = (a - .5) * .09 + (b - .5) * .05; };
// hand-smoothed mud plaster: palm sweeps, straw flecks, shrinkage cracks
const mudFn = (u, v, o) => { const a = vn(u, v, 3, 4, 51), b = vn(u + a * .06, v, 7, 16, 52), c = vn(u, v, 40, 40, 53), d = vn(u, v, 190, 190, 54), sw = Math.sin((v * 22 + a * 5 + b * 2) * 6.2832) * .5 + .5; let st = 0; for (let q = 0; q < 2; q++) { const A = q ? .5 : -.35, x = u * 46 + (q ? 0 : 7), y = v * 46, rx = Math.floor(x), ry = Math.floor(y), h = hash(mod(rx, 46), mod(ry, 46), 60 + q); if (h > .62) { const t = h * 40, fx = x - rx - .5 - (hash(rx % 46, ry % 46, 62) - .5) * .4, fy = y - ry - .5, cx = Math.cos(t), sx = Math.sin(t), l = fx * cx + fy * sx, w = -fx * sx + fy * cx; st = Math.max(st, smooth(.045, .015, Math.abs(w)) * smooth(.38, .3, Math.abs(l))); } } const cr = Math.abs(vn(u + c * .012, v + b * .02, 6, 6, 56) - .5), crk = smooth(.012, .002, cr) * smooth(.45, .6, vn(u, v, 4, 4, 57)); o.h = a * .5 + b * .3 + sw * .035 + c * .05 + d * .03 + st * .05 - crk * .25; o.k = .80 + a * .08 + b * .05 + (c - .5) * .06 + (d - .5) * .07 + st * .14 - crk * .26; o.warm = (b - .5) * .06 + st * .03; };
const B = {}, baked = { mud: () => bake(1024, 1024, mudFn, 15), grain: () => bake(1024, 1024, grainFn, 26), mega: () => bake(1024, 768, megaFn(36, 27, 6, 4, 11, 0.045), 30), fine: () => bake(512, 512, megaFn(8, 8, 7, 5, 5, 0.03, 0), 60), poly: () => bake(768, 768, polyFn(7, 7, 20, 20, 21), 20), rock: () => bake(512, 512, rockFn, 14) };
const bk = n => B[n] || (B[n] = baked[n]());
// ------------------------------------------------------------------ surfaces
// weathering in world space: long vertical stains, sun-bleached crowns; fine grain near camera
const WEATHER = `{ float ws_ = 1. - smoothstep(.45,.8,abs(tWN.y)); float st_ = texture2D(uNoise, vec2((tWP.x+tWP.z)*.085, tWP.y*.006)).r; float gr_ = texture2D(uNoise, (abs(tWN.y)>.6? tWP.xz : vec2(tWP.x+tWP.z, tWP.y))*.9).g; tOut *= (1. - ws_*.26*smoothstep(.48,.72,st_)) * (.94+.12*gr_); float sh_ = 1.-tLit, lo_ = exp(-max(0.,tWP.y)*.09); tOut += sh_ * tAlb * dot(tAmb,vec3(.33)) * (vec3(.20,.10,.30) + lo_*vec3(.42,.26,.10)*(1.-abs(tWN.y))); }`;
// clay: bounce glow near the ground, violet shade, rain streaks. FLAKE: pigment lost in scabs, mud showing through
const MUD = `{ float ws_ = 1. - smoothstep(.45,.8,abs(tWN.y)); float st_ = texture2D(uNoise, vec2((tWP.x+tWP.z)*.16, tWP.y*.012)).r; tOut *= 1. - ws_*.22*smoothstep(.5,.7,st_); float sh_ = 1.-tLit, lo_ = exp(-max(0.,tWP.y)*.16); tOut += sh_*tAlb*dot(tAmb,vec3(.33))*(vec3(.20,.07,.26) + lo_*vec3(.75,.38,.14)*(1.-abs(tWN.y))); }`;
const FLAKE = `{ vec2 p_ = vec2(tWP.x+tWP.z*.9, tWP.y*1.2); float n_ = texture2D(uNoise,p_*.11).r*.62 + texture2D(uNoise,p_*.47).g*.38; float f_ = smoothstep(.56,.585,n_), e_ = smoothstep(.53,.56,n_)-f_; vec3 irr_ = tOut/max(tAlb,vec3(.04)); tOut = mix(tOut, irr_*vec3(.66,.34,.13), f_*.92); tOut *= 1.-e_*.25; }`;
const INNER = `{ float q_ = texture2D(uNoise,(abs(tWN.y)>.6? tWP.xz : vec2(tWP.x+tWP.z,tWP.y))*.35).r-.5; vec3 g_ = normalize(vNormal); float bump_ = dot(tN - g_, normalize(vec3(.35,.8,.45))); tOut = tAlb*(1.+.3*q_ + 1.5*bump_) + tAlb*tPt*3.; }`;
const INPAVE = `{ float q_ = texture2D(uNoise,tWP.xz*.22).r; vec3 g_ = normalize(vNormal); float bump_ = dot(tN - g_, normalize(vec3(.35,.8,.45))); float fr_ = pow(1.-clamp(dot(tN,tV),0.,1.),4.); tOut = tAlb*(1.+.3*(q_-.5)+1.2*bump_)*(1.+fr_*2.6*smoothstep(.3,.7,q_)) + tAlb*tPt*3.; }`;
// polished sheet gold in a dark room: amber depths, hot bars where it finds the sun slot, the fires, the floor
const IGOLD = `{ vec3 r_ = reflect(-tV,tN); vec3 w_ = (vec4(r_,0.)*viewMatrix).xyz; float il_ = dot(tAlb, vec3(.33)); float n_ = texture2D(uNoise, tWP.xz*.31+tWP.y*.27).r-.5; w_ = normalize(w_ + n_*.5);
  float az_ = atan(w_.x,w_.z); float fire_ = smoothstep(.34,.02,abs(w_.y-.02))*(.35+.65*smoothstep(.2,.95,.5+.5*sin(az_*5.+n_*4.))); float sky_ = smoothstep(.55,.95,w_.y); float slot_ = smoothstep(.80,.97,dot(w_,normalize(vec3(-.55,.72,.25)))) + smoothstep(.86,.985,dot(w_,normalize(vec3(.0,.38,-.92))))*.8; float fr_ = pow(1.-clamp(dot(tN,tV),0.,1.),3.);
  vec3 c_ = vec3(.20,.065,.008) + vec3(1.05,.43,.06)*fire_ + vec3(.42,.19,.035)*sky_ + vec3(3.4,2.1,.72)*slot_ + vec3(.9,.45,.1)*fr_; tOut = c_*(tAlb*.55+il_*.75) + c_*tPt*.5; }`;
export const TILE = { lime: [6.3, 6.3], adobe: [4.2, 4.2], iadobe: [4.2, 4.2], paint: [4.2, 4.2], mega: [6.5, 6.5], fine: [5.3, 5.3], pave: [5.9, 5.9], ipave: [5.9, 5.9], poly: [6.1, 6.1], rock: [26, 26], imega: [6.5, 6.5], ifine: [5.3, 5.3], gold: [3.2, 3.2], igold: [3.2, 3.2], jgold: [1.9, 1.9], thatch: [3, 3], ithatch: [3, 3], plaster: [7, 7], iplaster: [7, 7], earth: [9, 9], iearth: [9, 9], wood: [2, 2], iwood: [2, 2], iflat: [4, 4], irock: [26, 26], cloth: [2, 2], water: [6, 6], grass: [5, 5], glow: [1, 1], flat: [4, 4], bronze: [2, 2], far: [36, 27], rope: [1, 1] };
const mats = {};
function surface(k) {
  if (mats[k]) return mats[k]; const t = (n, o) => tex.get(n, o), nm = (m, n, s = 1) => { m.normalMap = bk(n).normalMap; m.normalScale.set(s, s); return m; };
  const inner = (map, n, o = {}) => { const m = mat({ unique: true, vertexColors: true, map, rim: 0, light: INNER, key: 'inner', fog: true, ink: 0, ...o }); return n ? nm(m, n, .7) : m; };
  const mk = {
    mega: () => nm(mat({ unique: true, vertexColors: true, map: bk('grain').map, rough: .82, paint: .2, rim: .12, ink: 0, weather: true, light: WEATHER, key: 'wth' }), 'grain', .8),
    fine: () => nm(mat({ unique: true, vertexColors: true, map: bk('grain').map, rough: .78, paint: .2, rim: .12, ink: 0, weather: true, light: WEATHER, key: 'wth' }), 'grain', .7),
    pave: () => nm(mat({ unique: true, vertexColors: true, map: bk('grain').map, rough: .55, paint: .3, rim: 0, ink: 0, weather: true }), 'grain', .5),
    poly: () => nm(mat({ unique: true, vertexColors: true, map: bk('grain').map, rough: .86, paint: .22, rim: .12, ink: 0, weather: true, light: WEATHER, key: 'wth' }), 'grain', 1),
    adobe: () => nm(mat({ unique: true, vertexColors: true, map: bk('mud').map, rough: .95, paint: .28, rim: .1, ink: 0, weather: true, light: MUD, key: 'mud' }), 'mud', .9),
    paint: () => nm(mat({ unique: true, vertexColors: true, map: bk('mud').map, rough: .9, paint: .1, rim: .1, ink: 0, weather: true, light: MUD + FLAKE, key: 'mudpaint' }), 'mud', .7),
    lime: () => nm(mat({ unique: true, vertexColors: true, map: bk('mud').map, rough: .85, paint: .05, rim: .1, ink: 0, light: MUD, key: 'mud' }), 'mud', .45),
    iadobe: () => inner(bk('mud').map, 'mud'),
    far: () => mat({ unique: true, vertexColors: true, map: bk('grain').map, rough: .9, paint: .2, rim: .1, ink: 0, weather: true, light: WEATHER, key: 'wth' }),
    rock: () => nm(mat({ unique: true, vertexColors: true, map: bk('rock').map, paint: .35, rim: .2, ink: 0, weather: true, light: WEATHER, key: 'wth' }), 'rock', 1.1),
    imega: () => inner(bk('grain').map, 'grain'), ifine: () => inner(bk('grain').map, 'grain'), ipave: () => inner(bk('grain').map, 'grain', { light: INPAVE, key: 'inpave' }), iplaster: () => inner(null), ithatch: () => inner(t('thatch')), iearth: () => inner(t('plaster')), iwood: () => inner(t('wood')), iflat: () => inner(null), irock: () => inner(bk('rock').map, 'rock'),
    igold: () => mat({ unique: true, vertexColors: true, map: t('goldleaf'), rim: 0, rough: .3, ink: 0, key: 'igold2', light: IGOLD }),
    jgold: () => mat({ unique: true, vertexColors: true, map: t('goldleaf'), rim: 0, rough: .3, ink: 0, key: 'igold2', light: IGOLD }),
    gold: () => mat({ unique: true, vertexColors: true, map: t('goldleaf'), metal: 'gold' }), bronze: () => mat({ unique: true, vertexColors: true, metal: 'bronze' }),
    thatch: () => mat({ unique: true, vertexColors: true, map: t('thatch'), paint: .4, rim: .3, weather: true }), plaster: () => mat({ unique: true, vertexColors: true, map: t('plaster'), paint: .15, rim: .25, ink: 0, weather: true, light: WEATHER, key: 'wth' }),
    earth: () => mat({ unique: true, vertexColors: true, map: t('plaster'), paint: .35, rim: 0, weather: true, ink: 0 }), wood: () => mat({ unique: true, vertexColors: true, map: t('wood'), rim: .3 }), rope: () => mat({ unique: true, vertexColors: true, map: t('rope'), rim: .3 }),
    cloth: () => mat({ unique: true, vertexColors: true, map: t('cloth'), double: true, translucent: true }), flat: () => mat({ unique: true, vertexColors: true, rim: .4 }), grass: () => mat({ unique: true, vertexColors: true, paint: .6, rim: .1, weather: true, ink: 0 }),
    glow: () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }), water: () => waterMat(),
  }[k]; if (!mk) throw new Error('surface ' + k); const m = mats[k] = mk(); m.name = 'mon:' + k; return m;
}
function waterMat() {
  return mat({ unique: true, vertexColors: true, rim: 0, rough: .1, ink: 0, key: 'mwater', light: `{ vec2 p_=tWP.xz*.16; float a_=texture2D(uNoise,p_+uTime*.014).r, b_=texture2D(uNoise,p_*1.7-uTime*.02).r; float c_=smoothstep(.035,.0,abs(a_-b_)); vec3 r_=(vec4(reflect(-tV,tN),0.)*viewMatrix).xyz; float f_=pow(1.-clamp(tNV,0.,1.),3.); tOut = tAlb*(dot(tAmb,vec3(.33))+dot(tSunC,vec3(.33))*tLit*.8)*1.1; tOut = mix(tOut, mix(uSkyHorizon,uSkyMid,clamp(r_.y*1.4+(a_-.5)*.6,0.,1.))*(.25+.9*dot(tAmb,vec3(.4))), .2+.7*f_); tOut += c_*vec3(.55,.8,.75)*(.25+.5*tLit); }` });
}
/** patch a unique material set by name for external users */
export const surf = surface;

// ------------------------------------------------------------------ tocapu relief glyphs: f(i,j) on 0..n-1 -> height 0|1|2
const N8 = 12, c5 = (N8 - 1) / 2;
export const GLYPHS = [
  (i, j) => { const x = Math.abs(i - c5), y = Math.abs(j - c5); return x < 1 && y < 1 ? 0 : (x + y < 6.6 && Math.ceil(x) + Math.ceil(y) <= 7 && (x < 2 || y < 2 || x + y < 5)) ? 2 : Math.max(x, y) > 5 ? 1 : 0; }, // chakana
  (i, j) => { const k = Math.max(Math.abs(i - c5), Math.abs(j - c5)); return k > 4.6 ? 1 : k > 3.6 ? 0 : k > 1.6 ? 2 : k > .6 ? 0 : 2; },          // nested squares
  (i, j) => ((i >> 1) + (j >> 1)) % 6 < 3 ? 2 : 0,                                                                                                // stepped diagonals
  (i, j) => { const a = i >> 1, b = j >> 1; return a >= b ? (a + b) % 2 ? 1 : 2 : 0; },                                                          // stair
  (i, j) => { const m = [[1, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 0, 1], [1, 0, 0, 1, 0, 1], [1, 0, 1, 1, 0, 1], [1, 0, 0, 0, 0, 1]]; return m[5 - (j >> 1)][i >> 1] * 2; }, // key spiral
  (i, j) => { const x = Math.abs(i - c5), y = Math.abs(j - c5), d = x + y; return d < 2 ? 2 : d < 4 ? 0 : d < 6 ? 2 : d < 8 ? 0 : 1; },               // diamond eye
  (i, j) => ((i / 3 | 0) + (j / 3 | 0)) % 2 ? 2 : 0,                                                                                              // checker
  (i, j) => { const y = j >> 1, x = (i >> 1) % 6, z = y < 3 ? y : 5 - y; return x === z * 2 || x === z * 2 + 1 ? 2 : 0; },                          // meander
];
export const GN = N8;

const noise3 = (x, y, z) => { const f = (a, b, s) => { const i = Math.floor(a), j = Math.floor(b); let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v); }; return (f(x + y * .31, z - y * .17, 5) + f(x - z * .4, y + z * .2, 9)) / 2; };
class Bucket { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; } }
const _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();

export class K {
  constructor(seed = 1) { this.b = new Map(); this.st = [new THREE.Matrix4()]; this.cols = []; this.r = rng(seed * 6007 + 5); this.lights = []; this.extra = []; this.fl = []; this.sm = []; this.pl = []; this.anch = {}; this.fire = []; }
  get m() { return this.st[this.st.length - 1]; }
  at(x, y, z, rot, fn) { const e = Array.isArray(rot) ? new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ') : new THREE.Euler(0, rot || 0, 0); this.st.push(this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z))); try { fn(this); } finally { this.st.pop(); } return this; }
  /** object-space point of a local one */
  w(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.m); return { x: v.x, y: v.y, z: v.z }; }
  mark(name, x, y, z, more) { const p = { ...this.w(x, y, z), ...more }; if (more && more.yaw != null) { const e = this.m.elements; p.yaw = more.yaw + Math.atan2(e[8], e[10]); } this.anch[name] ? Array.isArray(this.anch[name]) ? this.anch[name].push(p) : this.anch[name] = [this.anch[name], p] : this.anch[name] = p; return p; }
  bk(k) { let b = this.b.get(k); if (!b) this.b.set(k, b = new Bucket()); return b; }
  tri(k, a, b, c, na, nb, nc, ca, cb, cc_, ua, ub, uc) {
    const B = this.bk(k), M = this.m; _n3.setFromMatrix4(M); for (const [p, n, q, u] of [[a, na, ca, ua], [b, nb, cb, ub], [c, nc, cc_, uc]]) { _v.set(p[0], p[1], p[2]).applyMatrix4(M); B.p.push(_v.x, _v.y, _v.z); _v.set(n[0], n[1], n[2]).applyMatrix3(_n3).normalize(); B.n.push(_v.x, _v.y, _v.z); B.c.push(q[0], q[1], q[2]); B.u.push(u[0], u[1]); }
  }
  uv(k, p, n) { const t = TILE[k]; if (Math.abs(n[1]) > .78) return [p[0] / t[0], p[2] / t[1]]; const h = Math.hypot(n[0], n[2]), tx = n[2] / h, tz = -n[0] / h; return [(p[0] * tx + p[2] * tz) / t[0], p[1] / Math.max(.3, h) / t[1]]; }
  /** convex planar polygon, CCW seen from outside. c: rgb | fn(p,n)->rgb */
  face(k, pts, c, o = {}) {
    let n = o.n || norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (!isFinite(n[0]) || Math.hypot(...n) < .5) n = norm(cross(sub(pts[2], pts[0]), sub(pts[pts.length - 1], pts[0]))); const f = typeof c === 'function', cs = pts.map(p => f ? c(p, n) : c), us = o.uv || pts.map(p => this.uv(k, p, n));
    for (let i = 1; i < pts.length - 1; i++) this.tri(k, pts[0], pts[i], pts[i + 1], n, n, n, cs[0], cs[i], cs[i + 1], us[0], us[i], us[i + 1]);
  }
  quad(k, a, b, c, d, col, o) { this.face(k, [a, b, c, d], col, o); }
  /** height-graded tint: dark at the foot, bleached at the crown */
  grade(c, h, lo = .72, hi = 1.06) { return p => mul(c, lo + (hi - lo) * clamp(p[1] / h)); }
  /**
   * Soft eroded clay solid on a rounded-rectangle plan. bat = lean per metre, round = shoulder radius, top(x,z)->height factor,
   * bands [[y0,hex|rgb],...] crisp paint from y0 up, run = rain-gully depth, rough = hand-made wobble
   */
  mud(key, x, y, z, w, h, d, c, { bat = .07, round = .5, rough = .12, run = .1, top, bands, cap, step = 1.1, foot = .1, seed = this.r() * 99, col = true, charred = 0, corner = .6, crown = .12 } = {}) {
    const m = Math.min(w, d) / 2, rr = Math.min(m * .9, corner), B = [], hx = w / 2, hz = d / 2, seg = (x0, z0, x1, z1, nx, nz) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i < n; i++) B.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n), nx, nz]); }, arc = (cx, cz, a) => { for (let i = 0; i < 4; i++) { const q = a + i / 4 * Math.PI / 2; B.push([cx + Math.sin(q) * rr, cz + Math.cos(q) * rr, Math.sin(q), Math.cos(q)]); } };
    seg(-hx + rr, hz, hx - rr, hz, 0, 1); arc(hx - rr, hz - rr, 0); seg(hx, hz - rr, hx, -hz + rr, 1, 0); arc(hx - rr, -hz + rr, Math.PI / 2); seg(hx - rr, -hz, -hx + rr, -hz, 0, -1); arc(-hx + rr, -hz + rr, Math.PI); seg(-hx, -hz + rr, -hx, hz - rr, -1, 0); arc(-hx + rr, hz - rr, -Math.PI / 2); B.push(B[0]);
    const R_ = Math.min(round, h * .4, m * .8), ys = new Set([0, .25, .7]); const nr = Math.max(2, Math.round((h - R_) / 1.25)); for (let i = 1; i <= nr; i++) ys.add(lerp(.7, h - R_, i / nr)); if (h < 1.4) { ys.delete(.7); ys.delete(.25); } const bs = bands ? bands.filter(b => b[0] > .05 && b[0] < h - R_ - .05) : []; for (const b of bs) { ys.add(b[0] - .012); ys.add(b[0] + .012); }
    const rows = [...ys].filter(q => q <= h - R_ + .001).sort((a, b) => a - b).map(q => [0, q]); for (const a of [.35, .7, 1.1, 1.5]) rows.push([R_ * (1 - Math.cos(a)), h - R_ + R_ * Math.sin(a)]); rows.push([lerp(R_, m, .5), h + crown * .6], [m, h + crown]);
    const bc = bands ? bands.map(b => [b[0], Array.isArray(b[1]) ? b[1] : C(b[1])]) : null, V = [], nB = B.length; let L = 0; const per = [0]; for (let i = 1; i < nB; i++) per.push(per[i - 1] + Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1]));
    rows.forEach(([e, yy], j) => { if (j) L += Math.hypot(e - rows[j - 1][0], yy - rows[j - 1][1]); for (let i = 0; i < nB; i++) { const b = B[i], t = clamp((e + bat * Math.min(yy, h)) / m), sx = clamp(b[0], -(hx - m), hx - m), sz = clamp(b[1], -(hz - m), hz - m); let px = lerp(b[0], sx, t), pz = lerp(b[1], sz, t); const f = top ? top(px + x, pz + z) : 1, Y = yy * f, k = yy / h, fade = 1 - t, n1 = noise3(px * .33 + seed, Y * .4, pz * .33), n2 = noise3(px * 1.1 + seed, Y * 1.2, pz * 1.1); const gul = run * Math.pow(Math.max(0, noise3((px + pz) * .95 + seed, Y * .05, 3) - .5) * 2.2, 1) * (.25 + k * k), ft = yy < .01 ? foot : yy < .3 ? foot * .25 : 0, D = ((n1 - .5) * 2 * rough + (n2 - .5) * rough * .6 - gul) * fade + ft; px += b[2] * D; pz += b[3] * D; let cc = mul(c, (.80 + .26 * k) * (.92 + n2 * .16) * (1 - gul * 1.6)); if (bc && yy <= h - R_ + .01 || bc && cap == null) { for (const q of bc) if (yy >= q[0]) cc = mul(q[1], .9 + n2 * .18); } else if (cap) cc = mul(cap, .95 + n2 * .1); if (yy < .3) cc = mul(cc, .86); if (charred) { const ch = clamp((k * 1.15 + (n1 - .5) * 1.5 - 1 + charred) * 1.6); cc = mix(cc, [.022, .018, .02], ch * .93); } V.push({ p: [x + px, y + Y + (n2 - .5) * rough * .4 * (yy > h - R_ ? 1 : 0), z + pz], c: cc, u: [per[i] / TILE[key][0], L / TILE[key][1]] }); } });
    const nv = rows.length, at = (i, j) => V[clamp(j, 0, nv - 1) * nB + (i < 0 ? nB - 2 : i >= nB ? 1 : i)], N = V.map((_, q) => { const i = q % nB, j = q / nB | 0; const n = norm(cross(sub(at(i + 1, j).p, at(i - 1, j).p), sub(at(i, j + 1).p, at(i, j - 1).p))); return j >= nv - 2 || !isFinite(n[0]) || Math.hypot(...n) < .5 ? [0, 1, 0] : n; }); for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nB - 1; i++) { const a = j * nB + i, b = a + 1, cq = b + nB, dq = a + nB, A = V[a], E = V[b], F = V[cq], G_ = V[dq]; this.tri(key, A.p, E.p, F.p, N[a], N[b], N[cq], A.c, E.c, F.c, A.u, E.u, F.u); this.tri(key, A.p, F.p, G_.p, N[a], N[cq], N[dq], A.c, F.c, G_.c, A.u, F.u, G_.u); }
    if (y > .3) this.face(key, Array.from({ length: nB - 1 }, (_, i) => V[nB - 2 - i].p), mul(c, .62), { n: [0, -1, 0] });
    if (col) this.col(x, y, z, w - bat * h, h * (typeof top === 'function' ? top(x, z) : 1) + crown, d - bat * h, col === true ? {} : col);
  }
  /** soft-edged clay relief from a bitmap f(i,j) (j up) of nx x ny cells of size e, raised dep on the local z=0 plane */
  clay(key, x, y, nx, ny, e, dep, f, c) { const g = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && f(i, j) ? 1 : 0, b = e * .3; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!g(i, j)) continue; const X = x + i * e, Y = y + j * e, l = g(i - 1, j), r = g(i + 1, j), u = g(i, j + 1), d = g(i, j - 1), x0 = X + (l ? 0 : b), x1 = X + e - (r ? 0 : b), y0 = Y + (d ? 0 : b), y1 = Y + e - (u ? 0 : b); this.quad(key, [x0, y0, dep], [x1, y0, dep], [x1, y1, dep], [x0, y1, dep], mul(c, 1.05)); if (!l) this.quad(key, [X, Y, 0], [x0, y0, dep], [x0, y1, dep], [X, Y + e, 0], mul(c, .9)); if (!r) this.quad(key, [x1, y0, dep], [X + e, Y, 0], [X + e, Y + e, 0], [x1, y1, dep], mul(c, .9)); if (!u) this.quad(key, [x0, y1, dep], [x1, y1, dep], [X + e, Y + e, 0], [X, Y + e, 0], mul(c, 1.1)); if (!d) this.quad(key, [X, Y, 0], [X + e, Y, 0], [x1, y0, dep], [x0, y0, dep], mul(c, .66)); } }
  /** one dressed stone on a planar patch. P(x,y,d)->pos ; rect xa..xb, ya..yb ; returns nothing */
  stone(key, P, xa, xb, ya, yb, d, bv, c, rag = 0) {
    const r = this.r, j = () => (r() - .5) * rag, O = [[xa, ya], [xb, ya], [xb, yb], [xa, yb]], I = [[xa + bv + j(), ya + bv + j()], [xb - bv + j(), ya + bv + j()], [xb - bv + j(), yb - bv + j()], [xa + bv + j(), yb - bv + j()]], o = O.map(p => P(p[0], p[1], 0)), t = I.map(p => P(p[0], p[1], d)); this.face(key, t, c); const ce = [mul(c, .72), mul(c, .86), mul(c, 1.08), mul(c, .86)]; for (let i = 0; i < 4; i++) { const q = (i + 1) % 4; this.face(key, [o[i], o[q], t[q], t[i]], ce[i]); }
  }
  /** courses of fitted stone over the planar quad bl,br,tr,tl. ch course height, holes: [{x0,x1,y0,y1,t}] in metres from bl, t = top/bottom width ratio */
  masonry(key, bl, br, tr, tl, cf, { ch = 1.2, dep, holes = [], boss = .06, ratio = 1.9 } = {}) {
    const r = this.r; if (ratio === 1.9 && ch > 2) ratio = 2.3; const H = Math.hypot(...sub(tl, bl)), W0 = Math.hypot(...sub(br, bl)), n = norm(cross(sub(br, bl), sub(tl, bl))), d0 = dep ?? Math.min(.13, .035 + ch * .05), bv = Math.min(.12, .03 + ch * .04), ux = norm(sub(br, bl)), L = y => { const v = y / H; return [0, 1, 2].map(i => lerp(bl[i], tl[i], v)); }, Rr = y => { const v = y / H; return [0, 1, 2].map(i => lerp(br[i], tr[i], v)); };
    const P = (x, y, d) => { const a = L(y); return [a[0] + ux[0] * x + n[0] * d, a[1] + ux[1] * x + n[1] * d, a[2] + ux[2] * x + n[2] * d]; }; let y = 0; while (y < H - .05) { let h = ch * (.72 + r() * .62) * (1.18 - .36 * y / H); if (H - y - h < ch * .45) h = H - y; const y1 = y + h, ym = y1 - .01, a0 = L(y), a1 = L(ym), off = Math.max(0, dot(sub(a1, a0), ux)), xl = off, xr = Math.min(dot(sub(Rr(y), a0), ux), dot(sub(Rr(ym), a0), ux)); let F = [[Math.max(0, off), xr]];
      for (const q of holes) if (q.y0 < y1 - .02 && q.y1 > y + .02) { const v = clamp((Math.max(y, q.y0) - q.y0) / (q.y1 - q.y0)), m = (q.x0 + q.x1) / 2, hw = (q.x1 - q.x0) / 2 * lerp(1, q.t ?? .76, v), X0 = m - hw, X1 = m + hw, N = []; for (const [a, b] of F) { if (X1 <= a || X0 >= b) N.push([a, b]); else { if (X0 - a > .15) N.push([a, X0]); if (b - X1 > .15) N.push([X1, b]); } } F = N; }
      for (const [a, b] of F) { let x = a; while (x < b - .02) { let w = ch * ratio * (.5 + r() * .95); if (b - x - w < ch * .55) w = b - x; const j = .012 + ch * .006, cc = mul(cf(P(x + w / 2, y + h / 2, 0), n), .93 + r() * .14), D = d0 * (.55 + r() * .8), Q = (X, Y, d) => { const A = L(Y), s0 = dot(sub(A, a0), ux); return [A[0] + ux[0] * (X - s0) + n[0] * d, A[1] + ux[1] * (X - s0) + n[1] * d, A[2] + ux[2] * (X - s0) + n[2] * d]; };
          this.stone(key, Q, x + j, x + w - j, y + j, y1 - j, D, bv, [cc[0] * (1 + (r() - .5) * .05), cc[1], cc[2] * (1 + (r() - .5) * .06)], bv * .5); if (r() < boss && w > ch) for (const f of [.3, .7]) this.stone(key, (X, Y, d) => Q(X, Y, d + D), x + w * f - .11, x + w * f + .11, y + h * .22, y + h * .22 + .2, .09, .06, cc); x += w; } } y = y1; }
  }
  /** cyclopean polygonal stones: true voronoi cells, pillowed */
  cyclopean(key, bl, br, tr, tl, cf, { size = 2.6, dep = .3 } = {}) {
    const r = this.r, H = Math.hypot(...sub(tl, bl)), W = Math.max(Math.hypot(...sub(br, bl)), Math.hypot(...sub(tr, tl))), n = norm(cross(sub(br, bl), sub(tl, bl))), ny = Math.max(1, Math.round(H / size)), nx = Math.max(1, Math.round(W / size)), S = []; for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) S.push([(i + .5 + (j & 1) * .5 + (r() - .5) * .8) / nx, (j + .5 + (r() - .5) * .75) / ny, r() * .5 * size * size * .35]);
    const M = (u, v, d) => [0, 1, 2].map(i => lerp(lerp(bl[i], br[i], u), lerp(tl[i], tr[i], u), v) + n[i] * d); for (const s of S) { let p = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const q of S) { if (q === s) continue; const dx = (q[0] - s[0]) * W, dy = (q[1] - s[1]) * H, D = dx * dx + dy * dy; if (D > size * size * 9) continue; const m = (D + s[2] - q[2]) / 2, f = a => (a[0] - s[0]) * W * dx + (a[1] - s[1]) * H * dy - m, N = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], fa = f(a), fb = f(b); if (fa <= 0) N.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); N.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } } p = N; if (p.length < 3) break; }
      if (p.length < 3) continue; const g = [0, 1].map(i => p.reduce((a, b) => a + b[i], 0) / p.length), rr = Math.min(...p.map(a => Math.hypot((a[0] - g[0]) * W, (a[1] - g[1]) * H))); if (rr < .12) continue; const c = mul(cf(M(g[0], g[1], 0), n), .88 + r() * .2), D = dep * (.7 + r() * .5) * Math.min(1, rr / size * 2.2), ring = (k, d) => p.map(a => { const q = 1 - k / Math.max(rr, .2); return M(g[0] + (a[0] - g[0]) * q, g[1] + (a[1] - g[1]) * q, d); }), A = ring(.03, -.02), B_ = ring(Math.min(rr * .25, .13), D * .62), T = ring(Math.min(rr * .6, .5), D), cen = M(g[0], g[1], D * 1.06), nm = (q, a) => norm([0, 1, 2].map(i => n[i] * q + (a[i] - cen[i]) / (rr * 1.3)));
      for (let i = 0; i < p.length; i++) { const q = (i + 1) % p.length; this.face(key, [A[i], A[q], B_[q], B_[i]], mul(c, .8)); const nb = [nm(1.1, B_[i]), nm(1.1, B_[q])], nt = [nm(3.5, T[i]), nm(3.5, T[q])], U = a => this.uv(key, a, n); this.tri(key, B_[i], B_[q], T[q], nb[0], nb[1], nt[1], c, c, c, U(B_[i]), U(B_[q]), U(T[q])); this.tri(key, B_[i], T[q], T[i], nb[0], nt[1], nt[0], c, c, c, U(B_[i]), U(T[q]), U(T[i])); this.tri(key, T[i], T[q], cen, nt[0], nt[1], n, c, c, c, U(T[i]), U(T[q]), U(cen)); } }
  }
  /** fitted stones on a battered ring wall. rad(y) radius */
  ringMasonry(key, rad, y0, y1, a0, a1, cf, { ch = 1.1, inside = false, ratio = 1.9 } = {}) { const r = this.r; let y = y0; while (y < y1 - .05) { let h = ch * (.75 + r() * .55); if (y1 - y - h < ch * .45) h = y1 - y; const R0 = rad(y), da = ch / R0; let a = a0; while (a < a1 - .001) { let w = da * ratio * (.55 + r() * .8); if (a1 - a - w < da * .6) w = a1 - a; const s = inside ? -1 : 1, j = .016 / R0, P = (q, Y, d) => { const R1 = rad(Y) + s * d; return [Math.sin(s * q) * R1, Y, Math.cos(s * q) * R1]; }, c = mul(cf([0, y + h / 2, 0]), .92 + r() * .15), A = s > 0 ? [a + j, a + w - j] : [-(a + w) + j, -a - j]; const bq = .07 / R0, D = .07 + r() * .06, O = [[A[0], y + .016], [A[1], y + .016], [A[1], y + h - .016], [A[0], y + h - .016]], I = [[A[0] + bq, y + .08], [A[1] - bq, y + .08], [A[1] - bq, y + h - .08], [A[0] + bq, y + h - .08]], o = O.map(p => P(p[0], p[1], 0)), t = I.map(p => P(p[0], p[1], D)); this.face(key, t, c); for (let i = 0; i < 4; i++) { const q = (i + 1) % 4; this.face(key, [o[i], o[q], t[q], t[i]], mul(c, [.72, .88, 1.08, .88][i])); } a += w; } y += h; } }
  /** flagstones with worn edges over a rect, top at y. skip(x,z)->bool */
  paving(key, x0, x1, z0, z1, y, c, { size = 2, skip, dep = .05 } = {}) { const r = this.r; let z = z0; while (z < z1 - .05) { let h = size * (.7 + r() * .5); if (z1 - z - h < size * .5) h = z1 - z; let x = x0; while (x < x1 - .05) { let w = size * (.8 + r() * 1.1); if (x1 - x - w < size * .6) w = x1 - x; if (!skip || !skip(x + w / 2, z + h / 2, w, h)) this.stone(key, (X, Z, d) => [X, y - dep + d + (r() - .5) * .006, -Z], x + .014, x + w - .014, -z - h + .014, -z - .014, dep * (.85 + r() * .3), .045, mul(c, .9 + r() * .18), .03); x += w; } z += h; } }
  /** battered block. b = inset per metre of height (number | [bx,bz]); bev = chamfer */
  slab(k, x, y, z, w, h, d, c, o = {}) {
    const bb = Array.isArray(o.b) ? o.b : [o.b || 0, o.b || 0], bv = Math.min(o.bev ?? .12, h * .3, w * .2, d * .2), ring = (Y, e) => { const hx = w / 2 - bb[0] * Y - e, hz = d / 2 - bb[1] * Y - e, q = bv * .8; return [[-hx + q, hz], [hx - q, hz], [hx, hz - q], [hx, -hz + q], [hx - q, -hz], [-hx + q, -hz], [-hx, -hz + q], [-hx, hz - q]].map(p => [x + p[0], y + Y, z + p[1]]); };
    const A = ring(0, 0), B_ = ring(h - bv, 0), T = ring(h, bv), lo = o.lo ?? .78, hi = o.hi ?? 1.04, cf = typeof c === 'function' ? c : (p => mul(c, lerp(lo, hi, clamp((p[1] - y) / h))));
    const mk = (o.blocks ?? true) && /^i?(mega|fine|poly)$/.test(k) && h > 1.7, ch = o.ch ?? clamp(h * .17, .75, 4); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; if (mk && i % 2 === 0 && Math.hypot(A[i][0] - A[j][0], A[i][2] - A[j][2]) > 1.3) { this.face(k, [A[i], A[j], B_[j], B_[i]], p => mul(cf(p), .66)); this.masonry(k, A[i], A[j], B_[j], B_[i], cf, { ch }); } else this.face(k, [A[i], A[j], B_[j], B_[i]], cf); this.face(k, [B_[i], B_[j], T[j], T[i]], cf); } this.face(o.topKey || k, T, o.top ? o.top : cf, { n: [0, 1, 0] }); if (o.bottom ?? y > .3) this.face(k, [...A].reverse(), mul(c, .5), { n: [0, -1, 0] });
    if (o.col) this.col(x, y, z, w - bb[0] * h * (o.colIn ?? 0), h, d - bb[1] * h * (o.colIn ?? 0), o.col === true ? {} : o.col);
  }
  /** extrude an XY outline (CCW seen from +Z) with holes. pos(x,y,t) with t 0 front .. 1 back. parts: front/back/side/edge flags */
  extr(k, out, holes, pos, c, o = {}) {
    const V = p => new THREE.Vector2(p[0], p[1]); let O = out.map(V); if (THREE.ShapeUtils.isClockWise(O)) O.reverse(); const Hs = (holes || []).map(h => { const q = h.map(V); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; }), all = [...O, ...Hs.flat()], F = THREE.ShapeUtils.triangulateShape(O, Hs), cf = typeof c === 'function' ? c : () => c;
    const face = (t, rev, key) => { const P = all.map(p => pos(p.x, p.y, t)); for (const f of F) { const q = rev ? [P[f[2]], P[f[1]], P[f[0]]] : [P[f[0]], P[f[1]], P[f[2]]]; this.face(key, q, cf); } };
    if (o.front !== false) face(0, false, k); if (o.back !== false) face(1, true, o.backKey || k);
    const side = (q, key, col) => { for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (o.skip && o.skip(a, b)) continue; this.face(key, [pos(b.x, b.y, 0), pos(a.x, a.y, 0), pos(a.x, a.y, 1), pos(b.x, b.y, 1)], col); } };
    if (o.sides !== false) { side(O, o.sideKey || k, o.sideC || cf); for (const h of Hs) side(h, o.sideKey || k, o.sideC || cf); }
  }
  /**
   * Long wall in the local XY plane, front at z=0 facing +Z, body behind. Trapezoid openings with n stepped jambs.
   * o:{x0,x1,h,th,b(batter front),bb(batter back),doors:[{x,w,h,t}],wins:[{x,y,w,h,t}],niches:[...],jn,jd,jg,c,cin(colour inside reveals),key,backKey,backC,col}
   */
  wall(o) {
    const { x0, x1, h, th = 2, b = .06, bb = 0, doors = [], wins = [], niches = [], jn = 2, jd = .35, jg = .45, key = 'mega', c, tp = .76 } = o, cf = typeof c === 'function' ? c : this.grade(c, h, o.lo, o.hi), cR = typeof o.cin === 'function' ? o.cin : o.cin ? () => o.cin : p => mul(cf(p), .8);
    const top = o.top || (() => h), notch = (d, g) => { const w = d.w / 2 + g, H = d.h + g * 1.15, t = d.t ?? tp; return [[d.x - w, 0], [d.x - w * t, H], [d.x + w * t, H], [d.x + w, 0]]; }, hole = (d, g) => { const w = d.w / 2 + g, t = d.t ?? tp, y = d.y - g * .8, H = d.h + g * 1.7; return [[d.x - w, y], [d.x + w, y], [d.x + w * t, y + H], [d.x - w * t, y + H]]; };
    const D = [...doors].sort((a, q) => a.x - q.x), outl = g => { const p = [[x0, 0]]; for (const d of D) p.push(...notch(d, g)); p.push([x1, 0], [x1, h], [x0, h]); return p; }, Z = (y, z) => -b * y - z;
    for (let j = 0; j < jn; j++) { const g = (jn - j) * jg, holes = [...wins, ...niches].map(d => hole(d, d.nj ? g * .5 : g * (d.jk ?? 1) * .6)); this.extr(key, outl(g), holes, (x, y, t) => [x, y, Z(y, (j + t) * jd)], cf, { back: false, sideC: p => mul(cR(p), 1 - j * .05), skip: (a, q) => a.y === q.y && (a.y === 0 || a.y === h) || a.x === q.x && (a.x === x0 || a.x === x1) }); }
    const z0 = jn * jd; this.extr(key, outl(0), wins.map(d => hole(d, 0)), (x, y, t) => [x, y, t ? -th + bb * y : Z(y, z0)], cf, { sideC: cR, back: false, skip: (a, q) => a.y === q.y && (a.y === 0 || a.y === h) || a.x === q.x && (a.x === x0 || a.x === x1) });
    if (o.back !== false) this.extr(o.backKey || key, outl(0), wins.map(d => hole(d, 0)), (x, y) => [x, y, -th + bb * y], o.backC || cf, { front: false, sides: false });
    if ((o.blocks ?? true) && /^i?(mega|fine)$/.test(key)) { const g = jn * jg, hs = [...D.map(d => ({ x0: d.x - d.w / 2 - g - x0, x1: d.x + d.w / 2 + g - x0, y0: -1, y1: d.h + g * 1.15, t: d.t ?? tp })), ...[...wins, ...niches].map(d => { const e = (d.nj ? g * .5 : g * (d.jk ?? 1) * .6), w = d.w / 2 + e; return { x0: d.x - w - x0, x1: d.x + w - x0, y0: d.y - e * .8, y1: d.y + d.h + e * .9, t: d.t ?? tp }; })]; this.masonry(key, [x0, 0, 0], [x1, 0, 0], [x1, h, Z(h, 0)], [x0, h, Z(h, 0)], cf, { ch: o.ch ?? clamp(h * .12, .85, 4.2), holes: hs, boss: o.boss }); }
    const ec = p => mul(cf(p), 1.02); this.face(key, [[x0, h, Z(h, 0)], [x1, h, Z(h, 0)], [x1, h, -th + bb * h], [x0, h, -th + bb * h]], ec); this.face(key, [[x1, 0, 0], [x1, 0, -th], [x1, h, -th + bb * h], [x1, h, Z(h, 0)]], ec); this.face(key, [[x0, 0, -th], [x0, 0, 0], [x0, h, Z(h, 0)], [x0, h, -th + bb * h]], ec);
    if (o.col !== false) { let x = x0; for (const d of D) { const a = d.x - d.w / 2 * .93; if (a > x) this.col((x + a) / 2, 0, -th / 2, a - x, h, th, o.colo); this.col(d.x, d.h, -th / 2, d.w, h - d.h, th, o.colo); x = d.x + d.w / 2 * .93; } if (x1 > x) this.col((x + x1) / 2, 0, -th / 2, x1 - x, h, th, o.colo); }
  }
  /** tocapu square s x s at x,y (lower-left) raised dep*height off the local z=0 plane */
  relief(k, x, y, s, dep, gi, c, o = {}) {
    const f = typeof gi === 'function' ? gi : GLYPHS[mod(gi, GLYPHS.length)], n = N8, e = s / n, g = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : f(i, j), cT = o.ct || mul(c, 1.06), z = q => q * dep / 2 * (o.inv ? -1 : 1);
    for (let j = 0; j < n; j++) { let i = 0; while (i < n) { const v = g(i, j); let q = i + 1; while (q < n && g(q, j) === v) q++; if (v) this.quad(k, [x + i * e, y + j * e, z(v)], [x + q * e, y + j * e, z(v)], [x + q * e, y + (j + 1) * e, z(v)], [x + i * e, y + (j + 1) * e, z(v)], v === 2 ? cT : c); i = q; } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = g(i, j); if (!v) continue; const X = x + i * e, Y = y + j * e, l = g(i - 1, j), r = g(i + 1, j), u = g(i, j + 1), d = g(i, j - 1), cs = mul(c, .8); if (l < v) this.quad(k, [X, Y, z(l)], [X, Y, z(v)], [X, Y + e, z(v)], [X, Y + e, z(l)], cs); if (r < v) this.quad(k, [X + e, Y, z(v)], [X + e, Y, z(r)], [X + e, Y + e, z(r)], [X + e, Y + e, z(v)], cs); if (u < v) this.quad(k, [X, Y + e, z(v)], [X + e, Y + e, z(v)], [X + e, Y + e, z(u)], [X, Y + e, z(u)], cs); if (d < v) this.quad(k, [X, Y, z(d)], [X + e, Y, z(d)], [X + e, Y, z(v)], [X, Y, z(v)], mul(c, .6)); }
  }
  /** straight flight climbing toward -Z, foot at z. solid sides */
  stairs(k, x, y, z, w, h, run, c, o = {}) {
    const n = Math.max(2, Math.round(h / (o.step || .3))), a = h / n, r = run / n, x0 = x - w / 2, x1 = x + w / 2; const sg = Math.max(2, Math.min(10, Math.round(w / .7))), nose = Math.min(.05, a * .2); for (let i = 0; i < n; i++) { const Y = y + i * a, Z = z - i * r, jit = .94 + this.r() * .12, k1 = mul(c, (.82 + .18 * i / n) * jit), sag = u => -.05 * Math.pow(Math.max(0, 1 - Math.abs(u - .5) * 2.2), 1.5) * Math.min(1, a / .3) + (hash(i, u * 50 | 0, 5) - .5) * .012; for (let q = 0; q < sg; q++) { const u0 = q / sg, u1 = (q + 1) / sg, X0 = lerp(x0, x1, u0), X1 = lerp(x0, x1, u1), s0 = sag(u0), s1 = sag(u1); this.quad(k, [X0, Y, Z], [X1, Y, Z], [X1, Y + a - nose + s1, Z], [X0, Y + a - nose + s0, Z], mul(k1, .8)); this.quad(k, [X0, Y + a - nose + s0, Z], [X1, Y + a - nose + s1, Z], [X1, Y + a + s1, Z - nose], [X0, Y + a + s0, Z - nose], mul(k1, 1.18)); this.quad(k, [X0, Y + a + s0, Z - nose], [X1, Y + a + s1, Z - nose], [X1, Y + a, Z - r], [X0, Y + a, Z - r], mul(k1, 1.06)); } if (o.sides !== false) { this.quad(k, [x1, y, Z], [x1, y, Z - r], [x1, Y + a, Z - r], [x1, Y + a, Z], k1); this.quad(k, [x0, y, Z - r], [x0, y, Z], [x0, Y + a, Z], [x0, Y + a, Z - r], k1); } }
    if (o.col !== false) this.col(x, y, z - run / 2, w, h, run, { ry: Math.PI, ramp: true, climb: false });
  }
  /** surface of revolution around local Y; prof [[r,y]..] bottom to top (outside). inside flips */
  lathe(k, prof, c, o = {}) {
    const sd = o.sides || 32, a0 = o.a0 || 0, a1 = o.a1 ?? P2, t = TILE[k], flat = o.flat, N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], e = prof[Math.min(prof.length - 1, i + 1)], nr = e[1] - a[1], ny = -(e[0] - a[0]), l = Math.hypot(nr, ny) || 1; return [nr / l, ny / l]; }); let L = 0; const cf = typeof c === 'function' ? c : () => c;
    for (let i = 0; i < prof.length - 1; i++) { const A = prof[i], B = prof[i + 1], dl = Math.hypot(B[0] - A[0], B[1] - A[1]); let nA = N[i], nB = N[i + 1]; if (flat) { const l = dl || 1; nA = nB = [(B[1] - A[1]) / l, -(B[0] - A[0]) / l]; } const s = o.inside ? -1 : 1;
      for (let j = 0; j < sd; j++) { const q = lerp(a0, a1, j / sd), w = lerp(a0, a1, (j + 1) / sd), P = (r, an) => [Math.sin(an) * r[0], r[1], Math.cos(an) * r[0]], M = (n, an) => [Math.sin(an) * n[0] * s, n[1] * s, Math.cos(an) * n[0] * s], R = Math.max(A[0], B[0], .1), u0 = q * R / t[0], u1 = w * R / t[0], v0 = L / t[1], v1 = (L + dl) / t[1], a = P(A, q), b = P(A, w), d = P(B, w), e = P(B, q), flatTop = Math.abs(B[1] - A[1]) < 1e-3, U = p => flatTop ? [p[0] / t[0], p[2] / t[1]] : null;
        const T = (x, y, z, n1, n2, n3, ux, uy, uz) => o.inside ? this.tri(k, x, z, y, n1, n3, n2, cf(x), cf(z), cf(y), ux, uz, uy) : this.tri(k, x, y, z, n1, n2, n3, cf(x), cf(y), cf(z), ux, uy, uz);
        const ua = U(a) || [u0, v0], ub = U(b) || [u1, v0], ud = U(d) || [u1, v1], ue = U(e) || [u0, v1]; if (A[0] > 1e-4) T(a, b, d, M(nA, q), M(nA, w), M(nB, w), ua, ub, ud); if (B[0] > 1e-4) T(a, d, e, M(nA, q), M(nB, w), M(nB, q), ua, ud, ue); } L += dl; }
  }
  ball(k, x, y, z, rx, ry, rz, c, o = {}) { const n = o.rings || 8, sd = o.sides || 14, cf = typeof c === 'function' ? c : () => c, P = (i, j) => { const a = -Math.PI / 2 + i / n * Math.PI, q = j / sd * P2; return [Math.cos(a) * Math.sin(q), Math.sin(a), Math.cos(a) * Math.cos(q)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < sd; j++) { const V = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], W = V.map(p => [x + p[0] * rx, y + p[1] * ry, z + p[2] * rz]), M = V.map(p => norm([p[0] / rx, p[1] / ry, p[2] / rz])), u = [[j / sd, i / n], [(j + 1) / sd, i / n], [(j + 1) / sd, (i + 1) / n], [j / sd, (i + 1) / n]], cs = W.map(p => cf(p)); if (i) this.tri(k, W[0], W[1], W[2], M[0], M[1], M[2], cs[0], cs[1], cs[2], u[0], u[1], u[2]); if (i < n - 1) this.tri(k, W[0], W[2], W[3], M[0], M[2], M[3], cs[0], cs[2], cs[3], u[0], u[2], u[3]); } }
  tube(k, pts, rad, c, o = {}) {
    const sd = o.sides || 8, R = typeof rad === 'function' ? rad : () => rad, rings = []; let L = 0; pts.forEach((p, i) => { const t = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), s = norm(cross(Math.abs(t[1]) > .95 ? [1, 0, .01] : [.01, 1, .02], t)), q = cross(t, s), r = R(i / (pts.length - 1)); if (i) L += Math.hypot(...sub(p, pts[i - 1])); rings.push(Array.from({ length: sd + 1 }, (_, j) => { const a = j / sd * P2, n = [0, 1, 2].map(e => s[e] * Math.cos(a) + q[e] * Math.sin(a)); return { p: [0, 1, 2].map(e => p[e] + n[e] * r), n, u: [j / sd, L / (TILE[k] || [1, 1])[1]] }; })); });
    const cf = typeof c === 'function' ? c : () => c; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sd; j++) { const a = rings[i][j], b = rings[i][j + 1], d = rings[i + 1][j + 1], e = rings[i + 1][j]; this.tri(k, a.p, b.p, d.p, a.n, b.n, d.n, cf(a.p), cf(b.p), cf(d.p), a.u, b.u, d.u); this.tri(k, a.p, d.p, e.p, a.n, d.n, e.n, cf(a.p), cf(d.p), cf(e.p), a.u, d.u, e.u); }
    if (o.caps !== false) for (const e of [0, rings.length - 1]) { const t = norm(sub(pts[e ? e : 1], pts[e ? e - 1 : 0])), n = e ? t : mul(t, -1), q = rings[e].slice(0, sd).map(v => v.p); this.face(k, e ? q : q.reverse(), cf, { n }); }
  }
  /** smooth parametric grid P(u,v)->[x,y,z]; out = hint fn/dir; per-vertex normals by differences */
  grid(k, nu, nv, P, c, o = {}) {
    const pts = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(P(i / nu, j / nv)); const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], Ns = [], cf = typeof c === 'function' ? c : () => c, t = TILE[k];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let n = norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))); if (o.flip) n = mul(n, -1); Ns.push(n); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const id = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(q => q[1] * (nu + 1) + q[0]); if (o.flip) id.reverse(); const p = id.map(q => pts[q]), n = id.map(q => Ns[q]), u = o.uv ? id.map(q => o.uv((q % (nu + 1)) / nu, Math.floor(q / (nu + 1)) / nv)) : p.map(q => { const fn = norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))); return this.uv(k, q, Math.abs(fn[1]) > .78 ? [0, 1, 0] : fn); }), cs = p.map((q, w) => cf(q, n[w])); this.tri(k, p[0], p[1], p[2], n[0], n[1], n[2], cs[0], cs[1], cs[2], u[0], u[1], u[2]); this.tri(k, p[0], p[2], p[3], n[0], n[2], n[3], cs[0], cs[2], cs[3], u[0], u[2], u[3]); }
  }
  // ---- light & air
  /** baked light for i* surfaces: point {x,y,z,c,i,r}. i = intensity at 1 m-ish, r = soft radius */
  light(x, y, z, c, i, r = 4) { const p = this.w(x, y, z); this.lights.push({ ...p, c, i, r }); }
  flame(x, y, z, s) { const p = this.w(x, y, z); this.fl.push([p.x, p.y, p.z, s]); this.fire.push({ ...p, size: s }); }
  steam(x, y, z, s, a = 1) { const p = this.w(x, y, z); this.sm.push([p.x, p.y, p.z, s, a]); }
  /** additive pool of light on a floor */
  pool(x, y, z, rx, rz, c, i, ry = 0) { const p = this.w(x, y, z), e = this.m.elements; this.pl.push([p.x, p.y, p.z, rx, rz, ry + Math.atan2(e[8], e[10]), c[0] * i, c[1] * i, c[2] * i]); }
  /** crisp rectangular patch of sun on a floor */
  patch(x, y, z, w, d, c, i, ry = 0) { this.pool(x, y, z, w / 2, d / 2, c, i, ry); this.pl[this.pl.length - 1].push(1); }
  /** parallel shaft: corner o, edges u and v of the slot, direction*length d (all local) */
  beam(o, u, v, d, c, i, opt) { const M = this.m, q = new THREE.Matrix4().extractRotation(M), V = a => new THREE.Vector3(...a).applyMatrix4(q), O = new THREE.Vector3(...o).applyMatrix4(M), op = opt && opt.at ? { ...opt, at: opt.at.map(a => V(a).toArray()) } : opt; this.extra.push(beamMesh(O, V(u), V(v), V(d), c, i, op)); return this.extra[this.extra.length - 1]; }
  // ---- colliders, local base-y
  col(x, y, z, w, h, d, o = {}) { const { ry = 0, ...rest } = o, p = this.w(x, y, z), e = this.m.elements, c = { type: 'box', x: p.x, y: p.y, z: p.z, w, h, d, ry: ry + Math.atan2(e[8], e[10]), ...rest }; this.cols.push(c); return c; }
  cyl(x, y, z, r, h, o = {}) { const p = this.w(x, y, z), c = { type: 'cyl', x: p.x, y: p.y, z: p.z, r, h, ...o }; this.cols.push(c); return c; }
  build(name, extra = {}) {
    const g = new THREE.Group(); g.name = name; const add = m => { g.add(m); return m; };
    for (const [k, b] of this.b) { if (!b.p.length) continue; if (/^i[a-z]/.test(k) && this.lights.length) { tessellate(b, k === 'iwood' || k === 'ithatch' ? Math.max(9, this.tess || 3) : this.tess || 3); this.bakeLight(b); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); q.computeBoundingSphere(); q.computeBoundingBox();
      const m = add(new THREE.Mesh(q, surface(k))); m.name = name + ':' + k; m.castShadow = !/^(water|glow|earth|iearth)$/.test(k); m.receiveShadow = k !== 'glow'; }
    if (this.fl.length) add(flameMesh(this.fl)); if (this.sm.length) add(steamMesh(this.sm, this.airTint)); if (this.pl.length) add(poolMesh(this.pl)); for (const m of this.extra) add(m);
    g.userData = { colliders: this.cols, anchors: this.anch, fires: this.fire, ...extra }; return g;
  }
  bakeLight(b) {
    const A = this.amb || [.06, .07, .11]; for (let i = 0; i < b.p.length; i += 3) { let r = A[0], g = A[1], l = A[2]; const ny = b.n[i + 1]; r += A[0] * ny * .3; g += A[1] * ny * .3; l += A[2] * ny * .35;
      for (const L of this.lights) { const dx = L.x - b.p[i], dy = L.y - b.p[i + 1], dz = L.z - b.p[i + 2], d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, nl = (dx * b.n[i] + dy * b.n[i + 1] + dz * b.n[i + 2]) / d, k = L.i * Math.max(0, nl * .8 + .2) / (d2 + L.r * L.r) * L.r; if (k > 0) { r += L.c[0] * k; g += L.c[1] * k; l += L.c[2] * k; } } b.c[i] *= r; b.c[i + 1] *= g; b.c[i + 2] *= l; }
  }
}
/** split every edge longer than max; crack-free because the choice depends only on the edge */
function tessellate(b, max) {
  for (let pass = 0; pass < 6; pass++) { const P = b.p, N = b.n, U_ = b.u, Cc = b.c, o = new Bucket(); let any = false; const m2 = max * max, V = i => ({ p: P.slice(i * 3, i * 3 + 3), n: N.slice(i * 3, i * 3 + 3), c: Cc.slice(i * 3, i * 3 + 3), u: U_.slice(i * 2, i * 2 + 2) }), mid = (a, q) => { const h = (x, y) => x.map((v, i) => (v + y[i]) / 2); return { p: h(a.p, q.p), n: norm(h(a.n, q.n)), c: h(a.c, q.c), u: h(a.u, q.u) }; }, put = (...v) => { for (const q of v) { o.p.push(...q.p); o.n.push(...q.n); o.c.push(...q.c); o.u.push(...q.u); } }, L = (a, q) => (a.p[0] - q.p[0]) ** 2 + (a.p[1] - q.p[1]) ** 2 + (a.p[2] - q.p[2]) ** 2 > m2;
    for (let t = 0; t < P.length / 9; t++) { const a = V(t * 3), q = V(t * 3 + 1), c = V(t * 3 + 2), ab = L(a, q), bc = L(q, c), ca = L(c, a), n = ab + bc + ca; if (!n) { put(a, q, c); continue; } any = true; const d = ab && mid(a, q), e = bc && mid(q, c), f = ca && mid(c, a);
      if (n === 3) put(a, d, f, d, q, e, f, e, c, d, e, f); else if (n === 1) { if (ab) put(a, d, c, d, q, c); else if (bc) put(q, e, a, e, c, a); else put(c, f, q, f, a, q); } else { if (!ab) put(a, q, e, a, e, f, f, e, c); else if (!bc) put(q, c, f, q, f, d, d, f, a); else put(c, a, d, c, d, e, e, d, q); } }
    b.p = o.p; b.n = o.n; b.u = o.u; b.c = o.c; if (!any) break; }
}
// ------------------------------------------------------------------ air shaders
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
const NOISE3 = `uniform sampler2D uNoise; uniform float uTime; float n3(vec3 p){ return texture2D(uNoise, p.xy*.07+p.z*.031).r*.6+texture2D(uNoise, p.zy*.11-p.x*.02+uTime*.006).g*.4; }`;
/** Volumetric parallel light shaft. Drawn on back faces so things standing in it stay as silhouettes. mesh.userData.set(intensity) */
export function beamMesh(o, u, v, d, c, i = 1, { soft = .18, fade = .55, dust = 1, floor = null, at = null, dens = .11 } = {}) {
  const M = new THREE.Matrix4().makeBasis(u, v, d).setPosition(o), g = new THREE.BoxGeometry(1, 1, 1).translate(.5, .5, .5); if (floor != null && d.y < 0) { const a = g.attributes.position; for (let q = 0; q < a.count; q++) if (a.getZ(q) > .5) a.setZ(q, clamp((o.y + a.getX(q) * u.y + a.getY(q) * v.y - floor) / -d.y, .001, 1)); g.computeBoundingSphere(); }
  const I = at || [[0, 0, 0]], m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...ADD, side: M.determinant() > 0 ? THREE.BackSide : THREE.FrontSide, uniforms: { uNoise: U.noise, uTime: U.time, uC: { value: new THREE.Vector3(...c) }, uI: { value: i }, uS: { value: soft }, uF: { value: fade }, uD: { value: dust }, uK: { value: dens } }, 
    vertexShader: `varying vec3 vP, vO; varying vec3 vW, vCw; void main(){ mat4 mm=modelMatrix*instanceMatrix; vP=position; vO=(inverse(mm)*vec4(cameraPosition,1.)).xyz; vec4 w=mm*vec4(position,1.); vW=w.xyz; vCw=cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE3 + `uniform vec3 uC; uniform float uI,uS,uF,uD,uK; varying vec3 vP,vO,vW,vCw;
    void main(){ vec3 rd=vP-vO; vec3 iv=1./(rd+vec3(1e-6)); vec3 t0=-vO*iv,t1=(1.-vO)*iv; vec3 a=min(t0,t1); float tn=max(max(a.x,a.y),max(a.z,0.)); if(tn>1.) discard; float wl=length(vW-vCw)*(1.-tn); float s=0.; const int N=9; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
      for(int i=0;i<N;i++){ float t=mix(tn,1.,(float(i)+j)/float(N)); vec3 p=vO+rd*t; vec2 e=smoothstep(vec2(0.),vec2(uS),p.xy)*smoothstep(vec2(0.),vec2(uS),1.-p.xy); float n=n3(mix(vCw,vW,t)+vec3(0.,-uTime*.15,0.)); s+=e.x*e.y*mix(1.,pow(1.-p.z,1.),uF)*mix(1.,smoothstep(.25,.75,n)*1.7,uD*.7); }
      float L=1.-exp(-s/float(N)*wl*uK); gl_FragColor=vec4(uC*(L*uI),1.); }` }), I.length); I.forEach((a, q) => m.setMatrixAt(q, new THREE.Matrix4().makeTranslation(a[0], a[1], a[2]).multiply(M))); m.computeBoundingSphere(); m.computeBoundingBox(); m.renderOrder = 5; m.name = 'beam'; m.userData.set = k => { m.material.uniforms.uI.value = k; }; m.userData.base = i; return m;
}
const quadI = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; }, bound = (g, a, pad) => { const s = new THREE.Box3(); for (const p of a) s.expandByPoint(new THREE.Vector3(p[0], p[1], p[2])); s.expandByScalar(pad); g.boundingBox = s; g.boundingSphere = s.getBoundingSphere(new THREE.Sphere()); };
/** stylised toon fire: camera-facing tongues, [x,y,z,size] */
export function flameMesh(a) {
  const g = quadI(a.length); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), 4)); bound(g, a, 6);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { uNoise: U.noise, uTime: U.time }, vertexShader: `attribute vec4 iA; varying vec2 vU; varying float vS; void main(){ vU=vec2(position.x,position.y); vS=iA.x*3.1+iA.z*1.7; vec3 c=(modelMatrix*vec4(iA.xyz,1.)).xyz; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); gl_Position=projectionMatrix*viewMatrix*vec4(c+r*position.x*iA.w*.75+vec3(0.,position.y*iA.w*2.1-iA.w*.15,0.),1.); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU; varying float vS; void main(){ float y=vU.y; float n=texture2D(uNoise,vec2(vU.x*.16+vS,y*.22-uTime*.42)).r*.65+texture2D(uNoise,vec2(vU.x*.4-vS,y*.5-uTime*.75)).g*.35; float x=vU.x+(n-.5)*.9*y; float w=(1.-y)*(.35+.65*smoothstep(0.,.25,y))*.95; float d=w-abs(x)+(n-.5)*.75*(.25+y); float a=smoothstep(.02,.1,d), b=smoothstep(.22,.3,d), c=smoothstep(.42,.5,d); vec3 col=vec3(1.9,.32,.03)*a+vec3(1.5,1.0,.12)*b+vec3(1.2,1.3,.9)*c; gl_FragColor=vec4(col*smoothstep(1.,.75,y),1.); }` })); m.renderOrder = 6; m.name = 'flame'; return m;
}
/** slow vapour: [x,y,z,size,alpha] */
export function steamMesh(a, tint = [1, 1, 1]) {
  const g = quadI(a.length); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a.flatMap(p => p.slice(0, 4))), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(a.map(p => p[4])), 1)); bound(g, a, 14);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: toonUniforms({ uTintS: { value: new THREE.Vector3(...tint) }, uA: { value: tint[0] < .5 ? .8 : .42 } }), vertexShader: `attribute vec4 iA; attribute float iB; uniform float uTime; varying vec2 vU; varying float vS,vB,vL; void main(){ vU=position.xy; vS=fract(iA.x*.37+iA.z*.73); vB=iB; float l=fract(uTime*.045+vS); vL=l; vec3 c=(modelMatrix*vec4(iA.xyz,1.)).xyz; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float s=iA.w*(.6+.8*l); gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(position.x*s+l*s*.5)+vec3(0.,(position.y*1.5+l*1.1-.2)*s,0.),1.); }`,
    fragmentShader: GLSL.uniforms + `uniform vec3 uTintS; uniform float uA; varying vec2 vU; varying float vS,vB,vL; void main(){ vec2 p=vec2(vU.x,vU.y*2.-1.); float n=texture2D(uNoise,p*.13+vec2(vS*3.,-uTime*.02+vS)).r*.6+texture2D(uNoise,p*.31+vec2(-vS,-uTime*.035)).g*.4; float d=1.-length(p*vec2(1.,.95)); float a=smoothstep(.0,1.,d+(n-.5)*1.25)*smoothstep(0.,.35,vL)*smoothstep(1.,.45,vL); float k=mix(.28,1.,clamp(uSunDir.y*2.+.3,0.,1.)); gl_FragColor=vec4(mix(uSkyHorizon,vec3(1.,.97,.9),.6)*uTintS*(.82+.4*n), a*vB*uA); }` })); m.renderOrder = 7; m.name = 'steam'; return m;
}
/** additive floor light pools [x,y,z,rx,rz,ry,r,g,b] */
export function poolMesh(a) {
  const P = [], Uu = [], Cc = [], I = []; a.forEach((p, i) => { const c = Math.cos(p[5]), s = Math.sin(p[5]); for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const x = u * p[3], z = v * p[4]; P.push(p[0] + x * c + z * s, p[1], p[2] - x * s + z * c); Uu.push(u + (p[9] ? 10 : 0), v); Cc.push(p[6], p[7], p[8]); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uu, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uTime: U.time, uNoise: U.noise }, vertexShader: `varying vec2 vU; varying vec3 vC,vW; void main(){ vU=uv; vC=color; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 vU; varying vec3 vC,vW; uniform float uTime; uniform sampler2D uNoise; void main(){ if(vU.x>5.){ vec2 q=1.-abs(vec2(vU.x-10.,vU.y)); float n1=texture2D(uNoise,vW.xz*.13).r, n2=texture2D(uNoise,vW.xz*.71+.3).g, n3=texture2D(uNoise,vW.zx*2.9).r; float g=.34+.45*smoothstep(.3,.75,n1)+.34*(n2-.5)+.42*(n3-.5); gl_FragColor=vec4(vC*max(g,.05)*(.72+.28*q.x)*smoothstep(0.,.16,q.x)*smoothstep(0.,.05,q.y),1.); return; } float d=max(0.,1.-length(vU)); gl_FragColor=vec4(vC*(d*d*.8+smoothstep(.35,.7,d)*.12)*(1.+.06*sin(uTime*7.+vC.r*20.)),1.); }` })); m.renderOrder = 4; m.name = 'pools'; return m;
}
// ------------------------------------------------------------------ placement
/** add to level AND register colliders. Same contract as inca.js put(L,obj,x,z,ry,y) */
export function putLocal(L, obj, x = 0, z = 0, ry = 0, y = null) {
  const Y = y ?? (G.terrain ? G.terrain.heightAt(x, z) : 0), c = Math.cos(ry), s = Math.sin(ry); if (L && L.add) L.add(obj, x, Y, z, ry); else { obj.position.set(x, Y, z); obj.rotation.y = ry; (L && L.isObject3D ? L : G.scene).add(obj); }
  obj.userData.live = obj.userData.world = (obj.userData.colliders || []).map(q => { const o = { ...q, x: x + q.x * c + q.z * s, y: Y + (q.y || 0), z: z - q.x * s + q.z * c, ry: (q.ry || 0) + ry }; return q.type === 'cyl' ? G.world.addCyl(o) : G.world.addBox(o); }); return obj;
}
/** object-space anchor -> world {x,y,z,yaw}; name + optional index */
export function anchor(obj, name, i = 0) { let a = obj.userData.anchors?.[name]; if (Array.isArray(a)) a = a[i]; if (!a) return null; obj.updateWorldMatrix(true, false); const v = new THREE.Vector3(a.x, a.y, a.z).applyMatrix4(obj.matrixWorld), e = obj.matrixWorld.elements; return { ...a, x: v.x, y: v.y, z: v.z, yaw: (a.yaw || 0) + Math.atan2(e[8], e[10]) }; }
/** merge sub-monument into a parent group with its colliders and anchors */
export function attach(parent, child, x, y, z, ry = 0, prefix = '') {
  child.position.set(x, y, z); child.rotation.y = ry; parent.add(child); const c = Math.cos(ry), s = Math.sin(ry), T = q => ({ ...q, x: x + q.x * c + q.z * s, y: y + (q.y || 0), z: z - q.x * s + q.z * c }), P = parent.userData;
  for (const q of child.userData.colliders || []) P.colliders.push({ ...T(q), ry: (q.ry || 0) + ry }); for (const [n, a] of Object.entries(child.userData.anchors || {})) { const f = v => ({ ...T(v), ...(v.yaw != null ? { yaw: v.yaw + ry } : {}) }); P.anchors[prefix + n] = Array.isArray(a) ? a.map(f) : f(a); } for (const f of child.userData.fires || []) (P.fires ||= []).push(T(f)); return child;
}
export { P2, clamp, lerp, smooth, rng, hash, vn, mod };
