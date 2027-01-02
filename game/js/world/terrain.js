// Terrain: painterly heightfield (quadtree LOD), GPU grass, water, rivers, and the world beyond the edge. Owner: terrain.
//
// createTerrain({
//   size, segments,            playable square in metres; cells across (rounded so the grid is 64*2^k; default is ~1.5 m cells)
//   height(x,z),               called once per grid vertex at load. The grid also reaches ~15% past the edge, blending into `far`.
//   splat(x,z,h,slope,n),      optional. slope = 0 flat .. 1 vertical (sine of the angle; 0.5 = 30 deg, 0.7 = 45 deg), n = noise -1..1.
//                              Return only the layers you care about; they OVERRIDE the automatic ones (rock on steeps, sand at the tide, snow above snowLine...).
//                              Layers are PAINTED IN ORDER, each covering what is under it: grass < dry(gold grass) < dirt < terrace < sand < rock < path < snow.
//   palette,                   'andes' | 'puna' | 'coast' | 'jungle' | 'desert' | 'gold' | {base, grass:[dark,mid,light], dry, dirt, rock, sand, snow, path, terrace, canopy}
//   snowLine,                  metres; automatic snow above it
//   dry: 0..1,                 how much of the automatic turf is gold (default by palette)
//   water:{level,color,deep,shallow,waves 0..1.5 (>.45 gives breakers),foam,opacity,beach (height of auto sand above water, default 1.1)},
//   rivers:[{pts:[[x,z,width?,y?],...], width, depth, bank, speed, carve:true}]  (also water.rivers). Beds are cut for you; water only runs downhill.
//   grass:{kind:'lush'|'ichu'|'dune', density, mask(x,z), height, color} | false      default: lush/ichu wherever turf shows
//   far: kind | {kind:'andes'|'hills'|'jungle'|'desert'|'sea', dir, arc, height, snow, seed, heroes} | [several; the one without arc fills the rest]
// }) -> { group,size,half,heightAt,normalAt,surfaceAt,waterLevel,update,dispose, + waterAt(x,z)->y|null, clearGrass(x,z,w,d?,ry?), grassAt(x,z), inside(x,z,margin) }
// Helpers for height functions: terraces(h,step,sharp), flatten(h,x,z,cx,cz,r,y,soft), pathDist(x,z,pts).
import * as THREE from 'three';
import { G, on, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { U, patchToon } from '../render/materials.js';
import { buildPalette, noiseAtlas, scanUniforms, GROUND_PARS, GROUND_COLOR } from './terrain_glsl.js';
import { normFar, farWeights, apronHeight, buildApron, buildRanges, RANGE_PARS, RANGE_COLOR, RANGE_LIGHT, APRON_LIGHT, buildForest, FOREST_COLOR } from './terrain_far.js';
import { buildWater, buildRiver, riverPath, carveRiver } from './terrain_water.js';
import { createGrass } from './terrain_grass.js';
import { floraAtlas, atlasRect } from './flora_atlas.js';
const K = 64, V1 = K + 1;
// ---------------------------------------------------------------- helpers for level scripts
/** quantise a slope into agricultural terraces. step = riser height, sharp 0..1 */
export function terraces(h, step = 2.2, sharp = 0.82) { const q = h / step, i = Math.floor(q), f = q - i, e = clamp((f - sharp) / (1 - sharp)); return (i + f * 0.06 + e * e * (3 - 2 * e) * 0.94) * step; }
/** blend h to a level pad of height y round (cx,cz) */
export function flatten(h, x, z, cx, cz, r, y, soft = r * 0.6) { return lerp(y, h, smooth(r, r + soft, Math.hypot(x - cx, z - cz))); }
/** distance from x,z to a polyline [[x,z],...] */
export function pathDist(x, z, pts) { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], ax = a[0] ?? a.x, az = a[1] ?? a.z, dx = (b[0] ?? b.x) - ax, dz = (b[1] ?? b.z) - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < m) m = d; } return Math.sqrt(m); }
let sharedIndex = null;
function nodeIndex() { // K x K grid + skirt, shared by every node
  if (sharedIndex) return sharedIndex; const ix = []; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * V1 + i, b = a + 1, c = a + V1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const S = V1 * V1, e = [i => i, i => K * V1 + i, i => i * V1, i => i * V1 + K]; for (let s = 0; s < 4; s++) for (let i = 0; i < K; i++) { const a = e[s](i), b = e[s](i + 1), c = S + s * V1 + i, d = c + 1; if (s === 0 || s === 3) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
  return sharedIndex = new THREE.BufferAttribute(new Uint16Array(ix), 1);
}
const dataTex = (arr, w, h, format, type, linear, mips) => { const t = new THREE.DataTexture(arr, w, h, format, type); t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : linear ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = !!mips; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t; };
export function createTerrain(o = {}) {
  const size = o.size || 400, half0 = size / 2, margin = clamp(size * 0.16, 30, 90), half = half0 + margin, full = half * 2, quality = G.quality ?? 1;
  const wantCell = o.segments ? size / o.segments : size <= 500 ? 1.3 : 1.7, n = clamp(32 << Math.round(Math.log2(full / wantCell / 32) - 0.12), 128, 1024), cell = full / n, N1 = n + 1;
  const user = o.height || (() => 0), water = o.water || null, wl = water ? water.level ?? 0 : null, far = normFar(o.far), palName = typeof o.palette === 'string' ? o.palette : o.palette?.base || 'andes';
  const rivers = [...(o.rivers || []), ...(water?.rivers || [])].map(r => ({ r, path: riverPath(r) })), snowLine = o.snowLine ?? Infinity, dryness = o.dry ?? { puna: 0.9, gold: 0.75, coast: 0.3, desert: 0.7, jungle: 0.08 }[palName] ?? 0.3;
  const group = new THREE.Group(); group.name = 'terrain'; const offs = [];
  // ---------------------------------------------------------------- heights
  let lo = 1e9, hi = -1e9, sum = 0, cnt = 0; for (let k = 0; k < 64; k++) { const t = k / 16, s = Math.floor(t), f = (t - s) * 2 - 1, x = [f, 1, -f, -1][s] * half0, z = [1, -f, -1, f][s] * half0, h = user(x, z); if (Number.isFinite(h)) { lo = Math.min(lo, h); hi = Math.max(hi, h); if (wl == null || h > wl) { sum += h; cnt++; } } }
  const y0 = cnt ? sum / cnt : 0, fw = new Float32Array(far.length), apr = new Float32Array(far.length);
  /** ground anywhere in the world: the level's own function inside, melting into the far landscape outside */
  function world(x, z) {
    const d = Math.max(Math.abs(x), Math.abs(z)) - half0; if (d <= 0) { const h = user(x, z); return Number.isFinite(h) ? h : 0; }
    farWeights(far, Math.atan2(x, z), fw); let f = 0; for (let i = 0; i < far.length; i++) if (fw[i] > 0.002) { let h = apronHeight(far[i], x, z, d, y0, wl); if (wl != null && far[i].kind !== 'sea') h = Math.max(h, wl + 1.5 + d * 0.03); f += h * fw[i]; }
    const s = 220, cx = clamp(x, -half0, half0), cz = clamp(z, -half0, half0); let a; if (d < s) { a = user(x, z); if (!Number.isFinite(a)) a = user(cx, cz); const e = user(cx, cz); a = clamp(a, e - 12 - d * 0.5, e + 12 + d * 0.5); } else a = f; return lerp(a, f, smooth(0, s * 0.75, d));
  }
  const H = new Float32Array(N1 * N1); for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) H[j * N1 + i] = world(i * cell - half, j * cell - half);
  const grid = (x, z) => { let fx = (x + half) / cell, fz = (z + half) / cell; fx = fx < 0 ? 0 : fx > n ? n : fx; fz = fz < 0 ? 0 : fz > n ? n : fz; const i = Math.min(n - 1, fx | 0), j = Math.min(n - 1, fz | 0), k = j * N1 + i; fx -= i; fz -= j; const b = H[k + 1], c = H[k + N1]; if (fx + fz <= 1) { const a = H[k]; return a + fx * (b - a) + fz * (c - a); } const d = H[k + N1 + 1]; return d + (1 - fx) * (c - d) + (1 - fz) * (b - d); };
  for (const q of rivers) carveRiver(q.r, q.path, H, n, half, cell, grid);
  const heightAt = (x, z) => x < -half || x > half || z < -half || z > half ? world(x, z) : grid(x, z);
  const normalAt = (x, z, out = new THREE.Vector3()) => { const e = cell * 0.75; return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); };
  // ---------------------------------------------------------------- normals, hollows, distance to shore
  const NX = new Float32Array(N1 * N1), NZ = new Float32Array(N1 * N1), CV = new Float32Array(N1 * N1), SD = new Float32Array(N1 * N1);
  for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) { const k = j * N1 + i, l = i ? k - 1 : k, r = i < n ? k + 1 : k, u = j ? k - N1 : k, d = j < n ? k + N1 : k, x = (H[l] - H[r]) / ((r - l) * cell), z = (H[u] - H[d]) / ((d - u) / N1 * cell), q = 1 / Math.hypot(x, 1, z); NX[k] = x * q; NZ[k] = z * q; }
  { // separable box blur -> relative height = painted occlusion
    const R = Math.max(2, Math.round(7 / cell)), blur = new Float32Array(N1 * N1), tmp = new Float32Array(N1 * N1), w = 2 * R + 1; for (let j = 0; j < N1; j++) { let s = 0; for (let q = -R; q <= R; q++) s += H[j * N1 + clamp(q, 0, n)]; for (let i = 0; i < N1; i++) { tmp[j * N1 + i] = s / w; s += H[j * N1 + Math.min(n, i + R + 1)] - H[j * N1 + Math.max(0, i - R)]; } }
    for (let i = 0; i < N1; i++) { let s = 0; for (let q = -R; q <= R; q++) s += tmp[clamp(q, 0, n) * N1 + i]; for (let j = 0; j < N1; j++) { blur[j * N1 + i] = s / w; s += tmp[Math.min(n, j + R + 1) * N1 + i] - tmp[Math.max(0, j - R) * N1 + i]; } } for (let k = 0; k < CV.length; k++) CV[k] = clamp((blur[k] - H[k]) / 2.6, -1, 1);
  }
  if (water) { // chamfer distance in metres from dry land
    const A = cell, B = cell * 1.414, big = 400; for (let k = 0; k < SD.length; k++) SD[k] = H[k] >= wl ? 0 : big; for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) { const k = j * N1 + i; let v = SD[k]; if (!v) continue; if (i) v = Math.min(v, SD[k - 1] + A); if (j) { v = Math.min(v, SD[k - N1] + A); if (i) v = Math.min(v, SD[k - N1 - 1] + B); if (i < n) v = Math.min(v, SD[k - N1 + 1] + B); } SD[k] = v; }
    for (let j = n; j >= 0; j--) for (let i = n; i >= 0; i--) { const k = j * N1 + i; let v = SD[k]; if (!v) continue; if (i < n) v = Math.min(v, SD[k + 1] + A); if (j < n) { v = Math.min(v, SD[k + N1] + A); if (i < n) v = Math.min(v, SD[k + N1 + 1] + B); if (i) v = Math.min(v, SD[k + N1 - 1] + B); } SD[k] = v; }
  }
  const hf = THREE.DataUtils.toHalfFloat, NT = new Uint16Array(N1 * N1 * 4); for (let k = 0; k < N1 * N1; k++) { NT[k * 4] = hf(NX[k]); NT[k * 4 + 1] = hf(NZ[k]); NT[k * 4 + 2] = hf(CV[k]); NT[k * 4 + 3] = hf(Math.min(400, SD[k])); }
  // ---------------------------------------------------------------- what the ground is made of
  const beach = water ? water.beach ?? 1.1 : 0, L = { c: 0, a: [0, 0, 0, 0], b: [0, 0, 0, 0] };
  function layers(x, z, h, ny, inner) {
    const slope = Math.sqrt(Math.max(0, 1 - ny * ny)), n1 = fbm(x / 42, z / 42, 3), n2 = noise2(x / 9.5, z / 9.5, 2), cold = Number.isFinite(snowLine) ? smooth(snowLine - 70, snowLine - 5, h + n1 * 14) : 0;
    let grass = 1 - cold * 0.5, dry = smooth(0.62 - dryness * 0.9, 1.0 - dryness * 0.75, 0.5 + 0.95 * fbm(x / 120, z / 120, 3, 2, 0.45, 7) + n2 * 0.05 + slope * 0.25 + cold * 0.5), dirt = smooth(0.44, 0.60, slope + n2 * 0.12) * 0.9 + smooth(0.50, 0.66, n1 * 0.7 + n2 * 0.35) * 0.5, rock = smooth(0.50, 0.66, slope + n1 * 0.10 + n2 * 0.04), sand = 0, snow = cold ? smooth(snowLine - 7, snowLine + 7, h + n1 * 16 + n2 * 4) * (1 - smooth(0.60, 0.80, slope)) : 0, path = 0, terrace = 0, can = 0;
    if (water) { sand = 1 - smooth(wl + beach * 0.75, wl + beach * 1.25, h + n2 * beach * 0.3); rock *= 1 - sand * 0.5; }
    if (inner && o.splat) { const s = o.splat(x, z, h, slope, n1); if (s) { if (s.grass != null) grass = s.grass; if (s.dry != null) dry = s.dry; if (s.dirt != null) dirt = s.dirt; if (s.rock != null) rock = s.rock; if (s.sand != null) sand = s.sand; if (s.snow != null) snow = s.snow; if (s.path != null) path = s.path; if (s.terrace != null) terrace = s.terrace; if (s.canopy != null) can = s.canopy; } }
    else if (!inner) { farWeights(far, Math.atan2(x, z), fw); far.forEach((e, i) => { if (e.kind === 'desert') { sand = Math.max(sand, fw[i]); grass *= 1 - fw[i]; } else if (e.kind === 'jungle') can += fw[i] * smooth(5, 11, Math.max(Math.abs(x), Math.abs(z)) - half0); }); if (can > 0.3) { rock *= 1 - can; dirt *= 1 - can; sand *= 1 - can; } }
    L.c = clamp(can); const a = L.a, b = L.b; a[0] = clamp(grass); a[1] = clamp(dry); a[2] = clamp(dirt); a[3] = clamp(rock); b[0] = clamp(sand); b[1] = clamp(snow); b[2] = clamp(path); b[3] = clamp(terrace); return L;
  }
  const sn = o.splatRes || clamp(n, 256, 1024), sc = full / sn, SA = new Uint8Array(sn * sn * 4), SB = new Uint8Array(sn * sn * 4), GM = new Uint8Array(sn * sn * 4), gOpt = o.grass === false || o.grass === null || o.grass === 0 ? null : { kind: palName === 'puna' || palName === 'gold' ? 'ichu' : palName === 'coast' || palName === 'desert' ? 'dune' : 'lush', ...(o.grass || {}) };
  const rv = new Uint8Array(rivers.length ? sn * sn : 0); for (const { path } of rivers) for (const p of path) { const R = p.w / 2 + 1.2, m = Math.ceil(R / sc), ci = Math.floor((p.x + half) / sc), cj = Math.floor((p.z + half) / sc); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= sn || b >= sn) continue; const d = Math.hypot((a + 0.5) * sc - half - p.x, (b + 0.5) * sc - half - p.z); if (d < R) rv[b * sn + a] = Math.max(rv[b * sn + a], d < p.w / 2 - 0.3 ? 255 : 150); } }
  const nyAt = (x, z) => { const i = clamp(Math.round((x + half) / cell), 0, n), j = clamp(Math.round((z + half) / cell), 0, n), k = j * N1 + i; return Math.sqrt(Math.max(0, 1 - NX[k] * NX[k] - NZ[k] * NZ[k])); };
  for (let j = 0; j < sn; j++) for (let i = 0; i < sn; i++) {
    const x = (i + 0.5) * sc - half, z = (j + 0.5) * sc - half, k = (j * sn + i) * 4, h = grid(x, z), ny = nyAt(x, z), inner = Math.abs(x) <= half0 && Math.abs(z) <= half0, { a, b } = layers(x, z, h, ny, inner);
    if (rv.length && rv[j * sn + i]) { const w = rv[j * sn + i] / 255; a[2] = Math.max(a[2], w); b[0] = Math.max(b[0], w * 0.55); a[0] *= 1 - w * 0.7; }
    for (let q = 0; q < 4; q++) { SA[k + q] = a[q] * 255; SB[k + q] = b[q] * 255; }
    GM[k + 3] = L.c * 255;
    if (gOpt) { const turf = Math.max(a[0], a[1]); let dn = turf * (1 - smooth(0.3, 0.62, a[3])) * (1 - smooth(0.35, 0.7, b[2])) * (1 - smooth(0.25, 0.7, b[1])) * (1 - 0.8 * smooth(0.35, 0.75, a[2])) * (1 - smooth(0.3, 0.7, b[0]) * (gOpt.kind === 'dune' ? 0.72 : 1)) * (1 - b[3] * 0.55); if (gOpt.kind === 'dune' && b[0] > 0.5) dn = Math.max(dn, 0.32 * smooth(0.1, 0.45, noise2(x / 13, z / 13, 8)) * (1 - a[3]) * (1 - b[2])); dn *= 1 - smooth(0.2, 0.5, L.c); if (gOpt.mask) dn *= clamp(gOpt.mask(x, z)); if (water && h < wl + 0.25) dn = 0; if (rv.length && rv[j * sn + i]) dn = 0;
      GM[k] = clamp(dn) * 255; GM[k + 1] = clamp(0.5 + 0.34 * fbm(x / 23, z / 23, 2, 2, 0.5, 4) + (a[1] > 0.5 ? 0.08 : 0) - b[3] * 0.12 - 0.3 * (1 - turf)) * 255; GM[k + 2] = a[1] * 255; }
  }
  // ---------------------------------------------------------------- GPU resources
  const atl = noiseAtlas(), gtH = dataTex(H, N1, N1, THREE.RedFormat, THREE.FloatType, false), gtN = dataTex(NT, N1, N1, THREE.RGBAFormat, THREE.HalfFloatType, true), gtA = dataTex(SA, sn, sn, THREE.RGBAFormat, THREE.UnsignedByteType, true, true), gtB = dataTex(SB, sn, sn, THREE.RGBAFormat, THREE.UnsignedByteType, true, true), gtG = dataTex(GM, sn, sn, THREE.RGBAFormat, THREE.UnsignedByteType, true), texs = [gtH, gtN, gtA, gtB, gtG];
  const base = { ...(water?.coast ? { gtTide: { value: new THREE.Vector3(0, 1, 0) } } : {}), gtH: { value: gtH }, gtN: { value: gtN }, gtA: { value: gtA }, gtB: { value: gtB }, gtG: { value: gtG }, gtZ: { value: atl.noise }, gtR: { value: atl.relief }, gtI: { value: new THREE.Vector4(half, full, n, wl ?? -1e4) }, gtP: { value: buildPalette(o.palette) }, gtWaves: { value: water ? water.waves ?? 0.5 : 0 }, ...scanUniforms() };
  const ground = (outer) => {
    const m = new THREE.MeshLambertMaterial(), D = (outer ? '#define GT_OUTER\n' : '') + (quality === 0 ? '#define GT_LOW\n' : ''); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gtNw, 0.)).xyz);'); }; m.customProgramCacheKey = () => 'gtground' + outer;
    return patchToon(m, { rim: 0, surf: 'none', weather: true, uniforms: { ...base }, vertexPars: D + 'varying vec3 gtW; varying vec3 gtWN;' + (outer ? 'attribute vec4 aA; attribute vec4 aB; attribute float aC; varying vec4 gtVA; varying vec4 gtVB; varying float gtVC;' : ''), vertexCode: 'gtW = (modelMatrix * vec4(transformed, 1.)).xyz; gtWN = normal;' + (outer ? 'gtVA = aA; gtVB = aB; gtVC = aC;' : ''), fragPars: D + GROUND_PARS, colorCode: GROUND_COLOR, lightCode: outer ? APRON_LIGHT : '', key: 'gt' + outer });
  };
  const gmat = ground(false), omat = ground(true);
  // ---------------------------------------------------------------- quadtree of heightfield tiles
  const levels = Math.round(Math.log2(n / K)), nodes = new Map(), tmp = new THREE.Vector3(), rootRange = [];
  for (let l = 0; l <= levels; l++) { const c = n / (K << l), a = new Float32Array(c * c * 2), st = K << l; for (let q = 0; q < c * c; q++) { let mn = 1e9, mx = -1e9; const I = (q % c) * st, J = Math.floor(q / c) * st, s = Math.max(1, st >> 6); for (let j = 0; j <= st; j += s) for (let i = 0; i <= st; i += s) { const h = H[(J + j) * N1 + I + i]; if (h < mn) mn = h; if (h > mx) mx = h; } a[q * 2] = mn; a[q * 2 + 1] = mx; } rootRange[l] = { c, a }; }
  function node(l, i, j) {
    const key = l * 1048576 + j * 1024 + i; let m = nodes.get(key); if (m) return m; const st = 1 << l, P = new Float32Array((V1 * V1 + V1 * 4) * 3), N = new Int8Array((V1 * V1 + V1 * 4) * 4), I = i * (K << l), J = j * (K << l), skirt = cell * st * 1.6 + 0.6;
    const put = (o_, a, b, dy) => { const k = (J + b * st) * N1 + I + a * st; P[o_ * 3] = (I + a * st) * cell - half; P[o_ * 3 + 1] = H[k] - dy; P[o_ * 3 + 2] = (J + b * st) * cell - half; const nx = NX[k], nz = NZ[k]; N[o_ * 4] = nx * 127; N[o_ * 4 + 1] = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)) * 127; N[o_ * 4 + 2] = nz * 127; };
    for (let b = 0; b < V1; b++) for (let a = 0; a < V1; a++) put(b * V1 + a, a, b, 0); const S = V1 * V1; for (let q = 0; q < V1; q++) { put(S + q, q, 0, skirt); put(S + V1 + q, q, K, skirt); put(S + V1 * 2 + q, 0, q, skirt); put(S + V1 * 3 + q, K, q, skirt); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setIndex(nodeIndex()); const R = rootRange[l], mn = R.a[(j * R.c + i) * 2], mx = R.a[(j * R.c + i) * 2 + 1], w = (K << l) * cell; g.boundingSphere = new THREE.Sphere(new THREE.Vector3((i + 0.5) * w - half, (mn + mx) / 2, (j + 0.5) * w - half), Math.hypot(w * 0.708, (mx - mn) / 2 + 2)); g.boundingBox = new THREE.Box3(new THREE.Vector3(i * w - half, mn, j * w - half), new THREE.Vector3((i + 1) * w - half, mx, (j + 1) * w - half));
    m = new THREE.Mesh(g, gmat); m.matrixAutoUpdate = false; m.receiveShadow = true; m.name = 'ground'; let steep = 0; if (mx - mn > 2.5) for (let q = 1; q < N.length; q += 4) if (N[q] < 112) steep++; m.userData.steep = steep > 24; m.castShadow = false;
     m.userData.noOutline = true; group.add(m); nodes.set(key, m); return m;
  }
  const split = [0.5, 0.72, 1.2][quality]; let shown = [];
  function select(l, i, j, c, out) {
    const R = rootRange[l], w = (K << l) * cell, x = i * w - half, z = j * w - half, q = (j * R.c + i) * 2, d = Math.hypot(Math.max(x - c.x, 0, c.x - x - w), Math.max(R.a[q] - c.y, 0, c.y - R.a[q + 1]), Math.max(z - c.z, 0, c.z - z - w));
    if (l > 0 && d < w * split * 0.5 + 6) { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) select(l - 1, i * 2 + a, j * 2 + b, c, out); } else out.push(node(l, i, j));
  }
  // shadow casters: half-resolution tiles that exist only for the shadow passes (flats throw nothing worth a draw call)
  const casters = [], cmat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); { const l = Math.min(cell < 1.2 ? 2 : 1, levels), c = n / (K << l);
    for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { const src = node(l, i, j); src.visible = false; if (!src.userData.steep) continue; const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, src.geometry.getAttribute(k)); g.setIndex(src.geometry.index); g.boundingSphere = src.geometry.boundingSphere; const m = new THREE.Mesh(g, cmat), all = g.index.count; m.castShadow = true; m.matrixAutoUpdate = false; m.name = 'caster'; m.userData.noOutline = true; m.onBeforeShadow = () => g.setDrawRange(0, all); m.onBeforeRender = () => g.setDrawRange(0, 0); group.add(m); casters.push(m); } }
  // ---------------------------------------------------------------- beyond the edge
  const par = half0 > 400 ? 0.1 : 0.45, rangeR0 = Math.max(820, half * 1.42 + par * half0 * 1.42), R = rangeR0 + par * half0 * 1.42 + 260, rangeR1 = Math.max(rangeR0 + 1400, half0 > 400 ? 2780 : 2950), ranges = new THREE.Group(); ranges.name = 'ranges'; group.add(ranges); let prof = null, rmat = null;
  const apron = new THREE.Group(); apron.name = 'apron'; group.add(apron); const allSea = far.every(e => e.kind === 'sea');
  const splatOut = (x, z, h, ny) => layers(x, z, h, Math.min(1, ny), false);
  buildApron({ half, R, heightOut: (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= half + 0.01 ? grid(x, z) : world(x, z), splatOut, far, material: omat, group: apron });
  if (!allSea) {
    rmat = new THREE.MeshLambertMaterial({ fog: false }); rmat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gtNw, 0.)).xyz);'); }; rmat.customProgramCacheKey = () => 'gtrange';
    patchToon(rmat, { rim: 0, ink: 0, noShadow: true, fog: false, uniforms: { ...base, gtHz: { value: new THREE.Vector4(y0, 0, o.farSnowLine ?? 330, o.farHaze ?? 3300) } }, vertexPars: 'varying vec3 gtW; varying vec3 gtL; varying vec3 gtWN; varying vec4 gtVK; attribute vec4 aK;', vertexCode: 'gtL = transformed; gtW = (modelMatrix * vec4(transformed, 1.)).xyz; gtWN = normal; gtVK = aK;', fragPars: RANGE_PARS, colorCode: RANGE_COLOR, lightCode: RANGE_LIGHT, key: 'gtrange' });
    const p = buildRanges({ r0: rangeR0, r1: rangeR1, y0, far, material: rmat, group: ranges, quality }); prof = new THREE.DataTexture(p, 1024, 1, THREE.RGBAFormat, THREE.FloatType); prof.wrapS = THREE.RepeatWrapping; prof.magFilter = prof.minFilter = THREE.NearestFilter; prof.needsUpdate = true; texs.push(prof);
  }
  let fmat = null; if (far.some(e => e.kind === 'jungle')) {
    fmat = new THREE.MeshLambertMaterial(); fmat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gtNw, 0.)).xyz);'); }; fmat.customProgramCacheKey = () => 'gtforest';
    const fl = floraAtlas(), ft = atlasRect('jungle'); fmat.side = THREE.DoubleSide; patchToon(fmat, { rim: 0.2, surf: 'none', translucent: true, uniforms: { ...base, gtHz: { value: new THREE.Vector4() }, gtFl: { value: fl }, gtFt: { value: new THREE.Vector4(...ft) } }, vertexPars: 'varying vec3 gtW; varying vec3 gtL; varying vec3 gtWN; varying vec4 gtVK; attribute vec2 aC; attribute vec2 aT; varying vec2 gtT;', vertexCode: 'gtT = aT; gtL = transformed; gtW = transformed; gtWN = normal; gtVK = vec4(aC, 0., 0.);', fragPars: 'varying vec2 gtT; uniform sampler2D gtFl; uniform vec4 gtFt;' + RANGE_PARS, colorCode: FOREST_COLOR, key: 'gtforest' });
    buildForest({ half0, reach: 190, far, heightAt, material: fmat, group: apron, quality, wl });
  }
  // ---------------------------------------------------------------- water
  let wmesh = null; const wetMeshes = [];
  if (water) {
    const sea = far.some(e => e.kind === 'sea'); let out = null; const oh = R * 0.98;
    { const m = 160, d = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) d[j * m + i] = world(((i + 0.5) / m * 2 - 1) * oh, ((j + 0.5) / m * 2 - 1) * oh); const h = new Uint16Array(m * m); for (let i = 0; i < d.length; i++) h[i] = hf(clamp(d[i], -2000, 2000)); out = dataTex(h, m, m, THREE.RedFormat, THREE.HalfFloatType, true); texs.push(out); }
    wmesh = buildWater(base, water, { extent: sea ? 3850 : Math.min(3850, R * 1.1), fixed: sea ? 0 : half0, prof, out, outHalf: oh }); group.add(wmesh); wetMeshes.push(wmesh);
  }
  for (const q of rivers) { const m = buildRiver(base, { color: '#3cc4cc', deep: '#1668b0', ...(water || {}) }, q.r, q.path, { prof, out: null }); group.add(m); wetMeshes.push(m); }
  /** water surface height over x,z, or null on dry ground */
  function waterAt(x, z) {
    const h = heightAt(x, z);
    const surface = wmesh?.userData.surfaceAt?.(x, z, h) ?? wl;
    let y = surface != null && h < surface ? surface : null;
    for (const { path, r } of rivers) { let b = null, bd = 1e9; for (let i = 0; i < path.length; i += 2) { const p = path[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = p; } } if (b && Math.sqrt(bd) < b.w / 2 + 2 && b.y > h && (y == null || b.y > y)) y = b.y; } return y; }
  // ---------------------------------------------------------------- grass
  let grass = null; const GT = 8, nt = Math.ceil(full / GT), tileMax = new Float32Array(nt * nt * 3);
  const scanTiles = () => { for (let j = 0; j < nt; j++) for (let i = 0; i < nt; i++) { let m = 0, a = 1e9, b = -1e9; const x0 = Math.floor(i * GT / sc), x1 = Math.min(sn - 1, Math.ceil((i + 1) * GT / sc)), z0 = Math.floor(j * GT / sc), z1 = Math.min(sn - 1, Math.ceil((j + 1) * GT / sc)); for (let q = z0; q <= z1; q++) for (let p = x0; p <= x1; p++) m = Math.max(m, GM[(q * sn + p) * 4]); for (let q = 0; q <= 4; q++) for (let p = 0; p <= 4; p++) { const h = grid((i + p / 4) * GT - half, (j + q / 4) * GT - half); a = Math.min(a, h); b = Math.max(b, h); } tileMax.set([m > 14 ? m : 0, a, b], (j * nt + i) * 3); } };
  if (gOpt) { scanTiles(); grass = createGrass({ base, opts: gOpt, quality, half, size: full, tileMax, group }); }
  let gDirty = false;
  /** remove grass under a building, camp, road...: circle (x,z,r) or oriented rectangle (x,z,w,d,ry) */
  function clearGrass(x, z, w, d = null, ry = 0) {
    if (!gOpt) return; const R_ = d == null ? w : Math.hypot(w, d) / 2, c = Math.cos(ry), s = Math.sin(ry), i0 = Math.max(0, Math.floor((x - R_ + half) / sc)), i1 = Math.min(sn - 1, Math.ceil((x + R_ + half) / sc)), j0 = Math.max(0, Math.floor((z - R_ + half) / sc)), j1 = Math.min(sn - 1, Math.ceil((z + R_ + half) / sc));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + 0.5) * sc - half - x, dz = (j + 0.5) * sc - half - z; let e; if (d == null) e = Math.hypot(dx, dz) - w; else { const lx = Math.abs(dx * c - dz * s) - w / 2, lz = Math.abs(dx * s + dz * c) - d / 2; e = Math.max(lx, lz); } const k = (j * sn + i) * 4; GM[k] *= clamp(e / Math.max(0.6, sc) + 0.1); } gDirty = true;
  }
  offs.push(on('level-loaded', () => { if (G.terrain !== T) return; for (const c of G.world.all) { if (c.y1 - c.y0 < 0.04 || c.y0 > heightAt(c.x, c.z) + 0.9) continue; if (c.type === 'cyl') { if (c.r > 0.5) clearGrass(c.x, c.z, c.r); } else if (c.w * c.d > 0.8) clearGrass(c.x, c.z, c.w, c.d, c.ry); } }));
  const surfaceAt = (x, z) => { if (waterAt(x, z) != null) return 'water'; if (Math.abs(x) > half || Math.abs(z) > half) return 'grass'; const k = (Math.min(sn - 1, Math.floor((z + half) / sc)) * sn + Math.min(sn - 1, Math.floor((x + half) / sc))) * 4; if (SB[k + 1] > 127) return 'snow'; if (SB[k + 2] > 127) return 'dirt'; if (SA[k + 3] > 127) return 'rock'; if (SB[k] > 127) return 'sand'; if (SB[k + 3] > 127) return 'grass'; if (SA[k + 2] > 140 || SA[k] + SA[k + 1] < 90) return 'dirt'; return 'grass'; };
  const grassAt = (x, z) => gOpt && Math.abs(x) < half && Math.abs(z) < half ? GM[(Math.floor((z + half) / sc) * sn + Math.floor((x + half) / sc)) * 4] / 255 : 0;
  // ---------------------------------------------------------------- per frame: runs when the scene graph updates, so it always sees the final camera
  const last = new Float32Array(9), sel = []; let lastT = -1;
  function refresh() {
    const c = G.camera; if (!c) return; c.updateMatrixWorld(); const p = c.position, q = c.quaternion, now = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, c.fov, c.aspect]; let same = !gDirty; for (let i = 0; i < 9 && same; i++) if (Math.abs(now[i] - last[i]) > 1e-5) same = false; if (same) return; last.set(now);
    sel.length = 0; select(levels, 0, 0, p, sel); for (const m of shown) m.visible = false; for (const m of sel) m.visible = true; shown = sel.slice();
    for (const m of casters) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - p.x, b.center.z - p.z) < b.radius + 260; }
    ranges.position.set(p.x * par, 0, p.z * par); ranges.updateMatrix(); for (const m of ranges.children) { m.matrixWorldNeedsUpdate = true; } wmesh?.userData.follow?.(p);
    if (grass) { if (gDirty) { gtG.needsUpdate = true; scanTiles(); } grass.refresh(c); } gDirty = false;
  }
  const upd = group.updateMatrixWorld; group.updateMatrixWorld = function (f) { refresh(); upd.call(this, f); };
  const T = {
    group, size, half: half0, heightAt, normalAt, surfaceAt, waterAt, waterLevel: wl, clearGrass, grassAt, grass, water: wmesh, ranges, apron, cell, segments: n, rivers: rivers.map(q => q.path),
    inside: (x, z, m = 2) => Math.abs(x) < half0 - m && Math.abs(z) < half0 - m,
    update(dt) { if (U.time.value === lastT && dt > 0) U.time.value += dt; lastT = U.time.value; wmesh?.userData.update?.(dt); grass?.update(); ranges.visible = U.fogFar.value > 420; const storm = U.fogFar.value < 1890; if (omat.transparent !== storm) for (const [m, g, o_] of [[omat, apron, -3], [rmat, ranges, -4]]) { if (!m) continue; m.transparent = storm; m.needsUpdate = true; for (const q of g.children) if (q.material === m) q.renderOrder = storm ? o_ : 0; } },
    dispose() { offs.forEach(f => f()); for (const m of nodes.values()) m.geometry.dispose(); nodes.clear(); for (const m of casters) m.geometry.dispose(); cmat.dispose(); for (const g of [apron, ranges]) for (const m of g.children) m.geometry.dispose(); for (const m of wetMeshes) { m.geometry.dispose(); m.material.dispose(); } grass?.dispose(); texs.forEach(t => t.dispose()); gmat.dispose(); omat.dispose(); rmat?.dispose(); fmat?.dispose(); group.clear(); },
  };
  return T;
}
// ---------------------------------------------------------------- showcase: --demo world/terrain --page "scene=valley|beach|jungle|big"
export async function demo(G_, query) {
  const scene = query?.get('scene') || 'valley', t0 = performance.now(); let t;
  const road = [[-20, 190], [-8, 120], [14, 70], [40, 30], [44, -20], [70, -70], [60, -130], [84, -190]];
  if (scene === 'beach') t = createTerrain({ size: 320, palette: 'coast', height: (x, z) => { const s = x - 14 * Math.sin(z / 46) - 8 * noise2(z / 21, 3) + 10; let h = s < 0 ? Math.max(-14, s * 0.085) : s * 0.055; h += 5.5 * smooth(28, 60, s) * (0.5 + 0.6 * fbm(x / 40, z / 40, 4)) + 42 * smooth(60, 110, s + 24 * noise2(x / 60, z / 60)) * (0.7 + 0.5 * ridged(x / 90, z / 90, 4)); const st = Math.hypot(x + 46, z + 62); h = Math.max(h, 17 * (1 - smooth(5, 13, st + 3 * noise2(x / 6, z / 6))) - 3); return h; }, water: { level: 0, waves: 1, color: '#1fb9bd', deep: '#0e4fa0' }, grass: { kind: 'dune' }, far: [{ kind: 'sea', dir: -Math.PI / 2, arc: 3.3 }, { kind: 'jungle', height: 1.3 }] });
  else if (scene === 'jungle') t = createTerrain({ size: 300, palette: 'jungle', height: (x, z) => 3 + 5 * fbm(x / 50, z / 50, 4), rivers: [{ pts: [[-150, -60], [-60, -30], [0, 10], [70, 0], [150, 60]], width: 13 }], far: [{ kind: 'jungle', height: 1.2 }] });
  else if (scene === 'big') t = createTerrain({ size: 1600, palette: 'gold', snowLine: 190, height: (x, z) => { const r = Math.hypot(x, z); return 12 + 20 * fbm(x / 160, z / 160, 4) + 230 * smooth(180, 760, r) * Math.pow(ridged(x / 420, z / 420, 6), 1.3); }, splat: (x, z) => ({ path: 1 - smooth(1.6, 2.6, Math.abs(x - 26 * Math.sin(z / 60))) }), water: { level: 4, waves: 0.25, color: '#25b9cf', deep: '#1450b0' }, far: { kind: 'andes', height: 1.1 } });
  else t = createTerrain({ size: 420, segments: 300, palette: 'andes', height: (x, z) => {
    const side = Math.abs(x + 20 * Math.sin(z / 70)), v = smooth(40, 170, side); let h = 2.5 + 3.2 * fbm(x / 46, z / 46, 4) * smooth(0, 60, side + 30) + v * (34 + 62 * ridged(x / 150 + 3, z / 150, 5)); const ter = smooth(0, 14, x - 62 + 10 * noise2(z / 40, 2)) * (1 - smooth(122, 140, x)) * (1 - smooth(70, 95, Math.abs(z - 24))); if (ter > 0) h = lerp(h, terraces(3 + Math.max(0, x - 62) * 0.42 + 2 * noise2(z / 50, 1), 2.6, 0.8), ter);
    h = lerp(h, -5 + 2 * noise2(x / 20, z / 20), 1 - smooth(34, 62, Math.hypot(x + 46, (z + 34) * 0.62) + 7 * noise2(x / 24, z / 24, 3))); return h; },
    splat: (x, z, h, s) => { const r = { path: 1 - smooth(1.5, 2.3, pathDist(x, z, road)) }; if (x > 64 && x < 138 && Math.abs(z - 24) < 84) { r.terrace = smooth(64, 70, x + 10 * noise2(z / 40, 2) * 0) * (1 - smooth(128, 138, x)) * (1 - smooth(74, 84, Math.abs(z - 24))); if (r.terrace > 0.5) r.rock = r.dirt = 0; } return r; },
    water: { level: 0, waves: 0.18, color: '#1fbfcc', deep: '#1253b8' }, rivers: [{ pts: [[120, -200, 5], [70, -168, 6], [20, -140, 7], [-10, -104, 8], [-30, -78, 9]], speed: 1.2 }], far: { kind: 'andes', heroes: 8 } });
  G_.terrain = t; G_.scene.add(t.group); G_.sky.set({ time: +(query?.get('time') || 9.2), cloud: 0.45, wind: 0.8 }); console.log('terrain', scene, Math.round(performance.now() - t0) + 'ms', 'cells', t.segments, 'cell', t.cell.toFixed(2));
  const c = { valley: [-10, 9, 104, -6, 12, 0], beach: [-2, 4.5, 60, -30, 2, -30], jungle: [-20, 14, 60, 10, 8, -20], big: [0, 34, 180, 10, 40, 0] }[scene]; G_.camera.position.set(c[0], Math.max(c[1], t.heightAt(c[0], c[2]) + 2), c[2]); G_.camera.lookAt(c[3], c[4], c[5]);
}
