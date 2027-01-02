// Shared palettes, procedural noise atlases and GLSL for terrain.js and its siblings. Owner: terrain.
import * as THREE from 'three';
// ---------------------------------------------------------------- palettes: three tones per layer (dark, mid, light)
import { terrainLayers, MATGLSL } from './matlib.js';
const ORDER = ['grass', 'dry', 'dirt', 'rock', 'sand', 'snow', 'path', 'terrace', 'canopy'];
const PRESETS = { // tones are what the eye should see in neutral light; the scans supply everything finer than a stride
  andes: { grass: ['#39461f', '#66702f', '#a09a4a'], dry: ['#80592a', '#b78a42', '#dcb670'], dirt: ['#5d4030', '#8c6546', '#b38d64'], rock: ['#4d4653', '#82716d', '#b99d86'], sand: ['#a58257', '#c9a679', '#e5cba0'], snow: ['#a9c3e6', '#dbe7f6', '#f6f9fd'], path: ['#7c5c40', '#a58562', '#c9ad86'], terrace: ['#2f4a1e', '#5f8030', '#9ba74e'], canopy: ['#10271a', '#2b4a22', '#67823a'] },
  puna: { grass: ['#6a5f2a', '#9a8138', '#c9a854'], dry: ['#8a5a26', '#c08c3e', '#e6bd70'], dirt: ['#5c3b2c', '#8a5f43', '#b58a62'], rock: ['#48404f', '#7f6c6e', '#bd9c84'] },
  coast: { grass: ['#48552c', '#737d3e', '#a3a158'], dry: ['#8f6f3a', '#bd9a55', '#dfc283'], rock: ['#3b3a44', '#6b6263', '#a38b76'], sand: ['#a8835a', '#cfa97a', '#ecd2a4'] },
  jungle: { grass: ['#1f3a1e', '#3d5f2a', '#748a3c'], dry: ['#6b6a2e', '#948c40', '#beb060'], dirt: ['#3a281e', '#5c4231', '#85664a'], rock: ['#33383c', '#5a5c58', '#8c8a76'], sand: ['#7e6c50', '#a8916b', '#cdb78c'] },
  desert: { grass: ['#7d7a3c', '#a1984c', '#c7b66c'], dry: ['#a47436', '#cf9c52', '#eec583'], dirt: ['#87522f', '#b87b4c', '#dda673'], rock: ['#5f4045', '#a0695a', '#d9a27c'], sand: ['#bb7f48', '#dda468', '#f6cf98'] },
  gold: { grass: ['#5c5a2a', '#8f8038', '#c2a550'], dry: ['#8d5a24', '#c68c3a', '#ebbf6c'], rock: ['#4b3f56', '#886a6c', '#d3a482'] },
};
/** scans behind the layers, in array order. Index constants for GLSL follow below */
export const TERRAIN_SCANS = ['grass_alpine', 'grass_dry', 'dirt', 'pebbles', 'cliff', 'limestone', 'sand', 'snow', 'scree', 'jungle_floor', 'grass_lush', 'pirca'];
/** palette: preset name | {base:'andes', grass:['#dark','#mid','#light'] | '#one', ...} -> array of 27 linear colours */
export function buildPalette(p) {
  const o = typeof p === 'string' ? { base: p } : p || {}, base = { ...PRESETS.andes, ...(PRESETS[o.base] || {}) }, out = [];
  for (const k of ORDER) {
    let v = o[k] ?? base[k]; if (!Array.isArray(v)) { const c = new THREE.Color(v), d = c.clone().multiplyScalar(0.62), l = c.clone().lerp(new THREE.Color('#fff3c8'), 0.3); v = [d, c, l]; }
    if (v.length === 2) v = [v[0], new THREE.Color(v[0]).lerp(new THREE.Color(v[1]), 0.5), v[1]];
    for (const c of v) { const q = new THREE.Color(c); out.push(new THREE.Vector3(q.r, q.g, q.b)); }
  } return out;
}
// ---------------------------------------------------------------- tiling noise atlases (made once, never disposed)
let cached = null;
export function noiseAtlas() {
  if (cached) return cached; const N = 256; let s = 4242; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lattice = (p0, oct, gain) => { const L = []; let a = 1, w = 0; for (let o = 0; o < oct; o++) { const p = p0 << o, g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = R(); L.push([p, g, a]); w += a; a *= gain; } return (x, y, ridge) => { let v = 0; for (const [p, g, am] of L) { const fx = x * p, fy = y * p, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const i0 = i % p, j0 = j % p, i1 = (i + 1) % p, j1 = (j + 1) % p; let q = (g[j0 * p + i0] * (1 - u) + g[j0 * p + i1] * u) * (1 - t) + (g[j1 * p + i0] * (1 - u) + g[j1 * p + i1] * u) * t; if (ridge) q = 1 - Math.abs(q * 2 - 1); v += q * am; } return v / w; }; };
  const voro = (p, jit) => { const pts = []; for (let i = 0; i < p * p; i++) pts.push([R() * jit + (1 - jit) / 2, R() * jit + (1 - jit) / 2, R()]); return (x, y) => { const fx = x * p, fy = y * p, i = Math.floor(fx), j = Math.floor(fy); let a = 9, b = 9, id = 0; for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const q = pts[((j + n + p) % p) * p + (i + m + p) % p], d = Math.hypot(i + m + q[0] - fx, j + n + q[1] - fy); if (d < a) { b = a; a = d; id = q[2]; } else if (d < b) b = d; } return [a, b, id]; }; };
  const f1 = lattice(4, 6, 0.52), f2 = lattice(3, 5, 0.55), v1 = voro(9, 0.95), v2 = voro(18, 0.9), vc = voro(10, 0.85), vc2 = voro(26, 0.9);
  const A = new Float32Array(N * N), G = new Float32Array(N * N), B = new Float32Array(N * N), C = new Float32Array(N * N), T = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, u = x / N, v = y / N; A[k] = f1(u, v);
    const w = f2(u, v) * 0.16, a = v1((u + w) % 1, (v + w * 0.7) % 1), b = v2((u + w * 0.6) % 1, v);
    G[k] = Math.min(1, (b[1] - b[0]) * 1.6); B[k] = b[2];
    C[k] = a[0] * 0.55 + a[2] * 0.5 + f2(u, v, true) * 0.55 + b[0] * 0.16;         // chiselled rock relief
    const q = vc(u, v), q2 = vc2(u, v); T[k] = Math.sqrt(Math.max(0, 1 - q[0] * q[0] * 1.5)) + Math.sqrt(Math.max(0, 1 - q2[0] * q2[0] * 1.5)) * 0.3; // tree crowns
  }
  const stretch = a => { const so = Float32Array.from(a).sort(), lo = so[a.length * 0.01 | 0], hi = so[a.length * 0.99 | 0]; for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, (a[i] - lo) / (hi - lo))); }; [A, C, T].forEach(stretch);
  const d = new Uint8Array(N * N * 4), e = new Uint8Array(N * N * 4), at = (a, x, y) => a[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, i = k * 4; d[i] = A[k] * 255; d[i + 1] = G[k] * 255; d[i + 2] = B[k] * 255; d[i + 3] = T[k] * 255;
    const enc = v => Math.min(255, Math.max(0, 127.5 + v * 127.5));
    e[i] = enc((at(C, x - 1, y) - at(C, x + 1, y)) * 5); e[i + 1] = enc((at(C, x, y - 1) - at(C, x, y + 1)) * 5); e[i + 2] = enc((at(T, x - 1, y) - at(T, x + 1, y)) * 4); e[i + 3] = enc((at(T, x, y - 1) - at(T, x, y + 1)) * 4);
  }
  const mk = a => { const t = new THREE.DataTexture(a, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return cached = { noise: mk(d), relief: mk(e) };
}
// ---------------------------------------------------------------- GLSL
// gtI = (grid half size, grid size, cells, water level)
/** uniforms every ground material needs: the scanned array and its per-layer numbers */
export function scanUniforms() { const t = terrainLayers(TERRAIN_SCANS); return { gtSC: { value: t.c }, gtSN: { value: t.n }, gtSM: { value: t.mean.map((m, i) => new THREE.Vector4(1 / m.x, 1 / m.y, 1 / m.z, 1 / t.metres[i])) } }; }
export const COMMON = `
uniform highp sampler2D gtH; uniform highp sampler2D gtN; uniform sampler2D gtA, gtB, gtG, gtZ, gtR; uniform vec4 gtI; uniform vec3 gtP[27];
#ifdef GT_VERT
#define TX(s,u) textureLod(s,u,0.)
#else
#define TX(s,u) texture2D(s,u)
#endif
#ifdef GT_SURF
// The swash reaches its highest point just after the breaker reaches shore.
// Use the same world coordinates and phase on the water grid and exposed sand.
// Analytic phase keeps the lip, sand and hulls together at every mip level.
uniform vec3 gtTide; // centre x, shoulder radius, level
float gtLift(float x){ return gtTide.z * (1. - smoothstep(.5, 1.5, abs(x - gtTide.x) / gtTide.y)); }
float gtSwell(vec2 p, float t){
  return t * .15 + .054 * sin(p.x * .21 + t * .48) + .081 * sin(p.x * .073 - p.y * .041 - t * .28);
}
float gtRunup(float phase){ return .083 - .148 * cos(6.2831853 * (phase - .09)); }
#endif
float gtHt(ivec2 c){ return texelFetch(gtH, clamp(c, ivec2(0), ivec2(int(gtI.z))), 0).r; }
// exactly the rendered triangle surface
float gtGround(vec2 p){
  vec2 g = clamp((p + gtI.x) / gtI.y, 0., 1.) * gtI.z; vec2 i = min(floor(g), gtI.z - 1.), f = g - i; ivec2 c = ivec2(i);
  float b = gtHt(c + ivec2(1,0)), d = gtHt(c + ivec2(0,1));
  if (f.x + f.y <= 1.) { float a = gtHt(c); return a + f.x * (b - a) + f.y * (d - a); }
  float e = gtHt(c + ivec2(1,1)); return e + (1. - f.x) * (d - e) + (1. - f.y) * (b - e);
}
// smooth bilinear version for the water line
float gtGroundS(vec2 p){
  vec2 g = clamp((p + gtI.x) / gtI.y, 0., 1.) * gtI.z; vec2 i = min(floor(g), gtI.z - 1.), f = g - i; ivec2 c = ivec2(i);
  return mix(mix(gtHt(c), gtHt(c + ivec2(1,0)), f.x), mix(gtHt(c + ivec2(0,1)), gtHt(c + ivec2(1,1)), f.x), f.y);
}
vec4 gtNrm(vec2 p){ return TX(gtN, (clamp((p + gtI.x) / gtI.y, 0., 1.) * gtI.z + .5) / (gtI.z + 1.)); }
float gtSteps(float w, float n, float s){ w += (n - .5) * 3.4 * w * (1. - w); return smoothstep(.5 - s, .5 + s, w); }
// travelling gust fronts, 0..1
float gtGust(vec2 p){
  float s = length(uWind); vec2 wd = s > .001 ? uWind / s : vec2(1., 0.), q = vec2(dot(p, wd), dot(p, vec2(-wd.y, wd.x)));
  float a = TX(gtZ, vec2(q.x * .0135 - uTime * .075 * (.6 + .5 * s), q.y * .0052)).r, b = TX(gtZ, vec2(q.x * .037 - uTime * .17, q.y * .021 + .4)).r;
  return smoothstep(.46, .74, a * .72 + b * .28);
}
vec3 gtGrassCol(vec2 p, float dry){
  float a = TX(gtZ, p * .0043).r, b = TX(gtZ, p * .019 + .3).r, n = a * .64 + b * .36;
  vec3 c = mix(gtP[0], gtP[1], smoothstep(.22, .50, n)); c = mix(c, gtP[2], smoothstep(.48, .74, n) * .8);
  vec3 d = mix(gtP[3], gtP[4], smoothstep(.22, .50, n)); d = mix(d, gtP[5], smoothstep(.50, .74, b * .6 + a * .4) * .85);
  return mix(c, d, smoothstep(.12, .88, dry + (b - .5) * .45 * (1. - abs(dry * 2. - 1.))));
}
`;
export const SCAN = `
uniform mediump sampler2DArray gtSC, gtSN; uniform vec4 gtSM[12];
${MATGLSL.tile}${MATGLSL.blend}
// scanned layer L at p (metres): c = detail as a multiplier round 1 (rgb) + height (a); n = normal xy (-1..1), roughness in b.
// Near: two random-offset taps. Far: a tap seven times larger takes over, so detail density holds to the horizon and nothing tiles.
void gtScan(float L, vec2 p, vec2 dx, vec2 dy, float D, out vec4 c, out vec3 n){
  vec4 m = gtSM[int(L)]; p *= m.w; dx *= m.w; dy *= m.w; float nz = texture2D(gtZ, p * .043 + L * .13).r, far_ = smoothstep(18., 110., D); c = vec4(0.); n = vec3(0.); vec4 q;
  if (far_ < .97) { vec2 a, b; float f; tmPick(nz, a, b, f); float w = 1. - far_;
#ifdef GT_LOW
    c += texture(gtSC, vec3(p + a, L)) * w; q = texture(gtSN, vec3(p + a, L)); n += vec3(q.xy * 2. - 1., q.a) * w;
#else
    vec4 c1 = textureGrad(gtSC, vec3(p + a, L), dx, dy), c2 = textureGrad(gtSC, vec3(p + b, L), dx, dy); f = smoothstep(.25, .75, f + .3 * (c2.a - c1.a)); c += mix(c1, c2, f) * w; q = mix(textureGrad(gtSN, vec3(p + a, L), dx, dy), textureGrad(gtSN, vec3(p + b, L), dx, dy), f); n += vec3(q.xy * 2. - 1., q.a) * w;
#endif
  }
  if (far_ > .03) { vec2 u = mat2(.8, -.6, .6, .8) * p * .143; vec2 ux = mat2(.8, -.6, .6, .8) * dx * .143, uy = mat2(.8, -.6, .6, .8) * dy * .143; c += textureGrad(gtSC, vec3(u, L), ux, uy) * far_; q = textureGrad(gtSN, vec3(u, L), ux, uy); vec2 g = q.xy * 2. - 1.; n += vec3(mat2(.8, .6, -.6, .8) * g, q.a) * far_; }
  c.rgb *= m.rgb; c.rgb = mix(vec3(dot(c.rgb, vec3(.3, .59, .11))), c.rgb, .8);
}
void gtScan3(float L, vec3 P, vec3 N, vec3 dx, vec3 dy, float D, float k, out vec4 c, out vec3 g, out float ro){
  vec3 w = pow(abs(N), vec3(5.)); w = max(w / (w.x + w.y + w.z) - .08, 0.); w /= w.x + w.y + w.z; c = vec4(0.); g = vec3(0.); ro = 0.; vec4 a; vec3 n; P *= k; dx *= k; dy *= k; D *= k;
  if (w.x > 0.) { gtScan(L, P.zy, dx.zy, dy.zy, D, a, n); c += a * w.x; g += w.x * vec3(0., n.y, n.x); ro += n.z * w.x; }
  if (w.y > 0.) { gtScan(L, P.xz, dx.xz, dy.xz, D, a, n); c += a * w.y; g += w.y * vec3(n.x, 0., n.y); ro += n.z * w.y; }
  if (w.z > 0.) { gtScan(L, P.xy, dx.xy, dy.xy, D, a, n); c += a * w.z; g += w.z * vec3(n.x, n.y, 0.); ro += n.z * w.z; }
}
`;
export const ROCK = SCAN + `
vec4 gtTri(sampler2D s, vec3 p, vec3 w, vec3 dx, vec3 dy){ return textureGrad(s, p.zy, dx.zy, dy.zy) * w.x + textureGrad(s, p.xz, dx.xz, dy.xz) * w.y + textureGrad(s, p.xy, dx.xy, dy.xy) * w.z; }
float gtWeb(vec2 p, float t){ // caustic web
  vec2 q = p * .085; float a = texture2D(gtZ, q + vec2(t * .018, t * .011)).g, b = texture2D(gtZ, q * 1.27 + vec2(-t * .014, t * .017) + .37).g; return 1. - smoothstep(.0, .34, min(a, b) + abs(a - b) * .25);
}
// a real cliff: two scanned stones, bedding planes you feel more than see, iron stain and water streaks. scale < 1 for far giants. ro = roughness, hh = height
vec3 gtRock(vec3 P, vec3 N, vec3 dx, vec3 dy, float scale, float D, out vec3 nd, out float ro, out float hh){
  vec3 w = pow(abs(N), vec3(4.)); w /= w.x + w.y + w.z; vec3 st = vec3(1., .36, 1.) * .021 * scale, q = P * st, qx = dx * st, qy = dy * st; vec4 z = gtTri(gtZ, q * 1.9, w, qx * 1.9, qy * 1.9);
  vec4 c1; vec3 g1; gtScan3(4., P, N, dx, dy, D, scale * 1.15, c1, g1, ro); vec3 c = c1.rgb; nd = g1 * 1.15; hh = c1.a;
#ifndef GT_LOW
  { vec4 c2; vec3 g2; float r2; gtScan3(5., P + 31., N, dx, dy, D, scale * .31, c2, g2, r2); float k = tmOver(c1.a, c2.a, smoothstep(.35, .65, z.r), .25); c = mix(c, c2.rgb, k * .8) * mix(1., .55 + .45 * (c2.r + c2.g) * .5, .6); nd = nd * (1. - .5 * k) + g2 * 1.25; ro = mix(ro, r2, k); }
#endif
  float warp = texture2D(gtZ, P.xz * .0021 * scale).r, s = (P.y + warp * 34. / scale + (P.x * .11 + P.z * .05) + (z.r - .5) * 5. / scale) * scale;
  float lod = clamp(log2(max(length(dx), length(dy)) * scale * 14.), 0., 7.);
  float b = textureLod(gtZ, vec2(s * .013, .37), lod * .8).r, b2 = textureLod(gtZ, vec2(s * .047, .71), lod).r, b3 = textureLod(gtZ, vec2((s + .55) * .047, .71), lod).r;
  vec3 t = mix(gtP[9], gtP[10], smoothstep(.25, .50, b * .6 + z.r * .4)); t = mix(t, gtP[11], smoothstep(.48, .78, b * .5 + z.r * .5) * .85);
  float stain = smoothstep(.50, .72, texture2D(gtZ, vec2((P.x + P.z) * .05, P.y * .006) * scale + .3).r) * (1. - w.y); t = mix(t, t * vec3(.50, .44, .46), stain * .75); t = mix(t, t * vec3(1.35, .98, .68), smoothstep(.55, .75, z.b * .3 + texture2D(gtZ, P.xz * .006 * scale + .6).r * .7) * .5);
  c *= t * (.88 + .24 * smoothstep(.35, .55, b2));
  vec4 r = gtTri(gtR, q, w, qx, qy) * 2. - 1.; vec3 tx = vec3(0., r.g, r.r), ty = vec3(r.r, 0., r.g), tz = vec3(r.r, r.g, 0.); nd += (tx * w.x + ty * w.y + tz * w.z) * .75; nd.y += clamp((b2 - b3) * 6., -.5, .5) * (1. - w.y);
  c *= 1. + clamp(dot(nd, vec3(.3, .75, .2)), -.8, .8) * .30; c *= mix(.72, 1., smoothstep(.0, .14, z.g + .05 * lod));
  return c;
}
`;
// Everything the ground does to albedo and normal. Writes gtNw (world normal).
export const GROUND_PARS = COMMON + `
varying vec3 gtW; varying vec3 gtWN;
#ifdef GT_OUTER
varying vec4 gtVA; varying vec4 gtVB; varying float gtVC;
#endif
uniform float gtWaves;
vec3 gtNw;
${ROCK}`;
export const GROUND_COLOR = `
{
  vec3 P = gtW; float D = distance(cameraPosition, P), nearK = 1. - smoothstep(30., 150., D), midK = 1. - smoothstep(150., 700., D);
  vec3 dx = dFdx(P), dy = dFdy(P), nr; float cav = 0., can = 0., ro = .9, H = .5; vec4 sc4;
#ifdef GT_OUTER
  vec4 A = gtVA, B = gtVB; vec3 N0 = normalize(gtWN); can = gtVC; { float sl = sqrt(max(0., 1. - N0.y * N0.y)) + (texture2D(gtZ, P.xz * .011).r - .5) * .34; A.a = smoothstep(.50, .68, sl) * (1. - can); A.b = smoothstep(.44, .62, sl) * .55; }
#else
  vec2 uv = (P.xz + gtI.x) / gtI.y; vec4 A = texture2D(gtA, uv), B = texture2D(gtB, uv), nn = gtNrm(P.xz);
  can = texture2D(gtG, uv).a; vec3 N0 = normalize(vec3(nn.x, sqrt(max(.01, 1. - dot(nn.xy, nn.xy))), nn.y)); cav = nn.z;
#endif
  vec4 z1 = texture2D(gtZ, P.xz * .061), z2 = texture2D(gtZ, P.xz * mat2(.139, .083, -.083, .139)), z0 = texture2D(gtZ, P.xz * .013);
  float nb = mix(z1.r * .6 + z2.r * .4, z0.r * .7 + z1.r * .3, smoothstep(150., 600., D)), s = mix(.12, .25, smoothstep(40., 400., D));
  vec3 G = vec3(0.), c = vec3(.5); float sn = gtSteps(B.g, nb * .6 + .2, .2), cover = max(sn, 0.);
  // how much of each layer, before height decides the exact edge
  float turf = max(A.r, A.g), wSoil = 1., wSand = B.r, wPath = B.b, wRock = max(A.a, 0.), slopeN = 1. - N0.y;
  // bare soil, strewn with pebbles and, on slopes, with scree
  {
    gtScan(2., P.xz, dx.xz, dy.xz, D, sc4, nr); vec3 tone = mix(gtP[6], gtP[7], smoothstep(.30, .58, nb)); tone = mix(tone, gtP[8], smoothstep(.55, .80, nb) * .7); c = tone * sc4.rgb; G = vec3(nr.x, 0., nr.y); ro = nr.z; H = sc4.a * .6;
    float st = smoothstep(.48, .68, z0.g * .2 + z1.r * .5 + z2.r * .3 + slopeN * .9 + A.b * .12); if (st > .01 && D < 500.) { vec4 q; vec3 n2; gtScan(slopeN > .18 ? 8. : 3., P.xz, dx.xz, dy.xz, D, q, n2); float k = tmOver(H, q.a, st, .15); c = mix(c, mix(gtP[10], gtP[11], .35 + .5 * z2.r) * mix(vec3(1.), tone / max(gtP[7], vec3(.02)), .45) * q.rgb, k); G = mix(G, vec3(n2.x, 0., n2.y) * 1.2, k); ro = mix(ro, n2.z, k); H = mix(H, q.a, k); }
  }
#ifdef GT_LOW
  float gust = 0.;
#else
  float gust = gtGust(P.xz);
#endif
  // turf: thatch of living and dead blades, never one green
  if (turf > .01) {
    vec3 g = gtGrassCol(P.xz, A.g); vec4 q; vec3 n2; float dryK = smoothstep(.25, .75, A.g + (z1.r - .5) * .5); gtScan(dryK > .5 ? 1. : 0., P.xz, dx.xz, dy.xz, D, q, n2); vec3 d = mix(vec3(1.), q.rgb, .9);
    g *= d; g = mix(g, g * vec3(.66, .78, .74), smoothstep(.52, .70, z1.r) * .35 * midK); g *= 1. + gust * (.10 + .14 * (1. - nearK)); g *= .78 + .44 * smoothstep(.25, .75, z0.r * .6 + z2.r * .4);
    float k = tmOver(H, q.a * .7 + .2, clamp(turf + (nb - .5) * 1.3 * (1. - turf) * turf * 4., 0., 1.), s);
#ifndef GT_OUTER
    g *= mix(1., .62, texture2D(gtG, uv).r * (1. - smoothstep(8., 60., D))); // shade between the blades
#endif
    c = mix(c, g, k); G = mix(G, vec3(n2.x, 0., n2.y), k); ro = mix(ro, .95, k); H = mix(H, q.a, k);
  }
  // bare earth worn through the turf
  if (A.b > .02) { vec4 q; vec3 n2; gtScan(3., P.xz + 7., dx.xz, dy.xz, D, q, n2); vec3 tone = mix(gtP[6], gtP[8], .25 + .6 * nb); float k = tmOver(H, q.a, clamp(A.b + (.5 - nb) * 1.4 * A.b * (1. - A.b) * 3., 0., 1.), s); c = mix(c, tone * q.rgb, k); G = mix(G, vec3(n2.x, 0., n2.y) * 1.1, k); ro = mix(ro, n2.z, k); H = mix(H, q.a, k); }
  // terraces: crops on the tread, dry-stone wall on the riser
  float tk = gtSteps(B.a, nb, s * .5);
  if (tk > .002) {
    float plot = texture2D(gtZ, P.xz * vec2(.013, .017) + .13).b, fd = plot * 37.; vec2 fdir = vec2(cos(floor(fd) * .9), sin(floor(fd) * .9)); float fur = sin(dot(P.xz, fdir) * 6.5 + z1.r * 1.2) * .5 + .5; fur = mix(.5, fur, 1. - smoothstep(40., 160., D));
    vec4 q; vec3 n2; gtScan(10., P.xz, dx.xz, dy.xz, D, q, n2); vec3 tc = mix(gtP[21], gtP[22], smoothstep(.15, .8, z1.r + .2)); tc = mix(tc, gtP[23], smoothstep(.45, .7, z2.r * .5 + plot * .5) * .6);
    tc = mix(tc, mix(gtP[4], gtP[5], z1.r), step(.80, plot) * .8); tc = mix(tc, mix(vec3(.16, .03, .03), vec3(.44, .10, .06), z2.r), step(.70, plot) * step(plot, .76) * .8); tc *= mix(vec3(1.), q.rgb, .9) * mix(.55, 1.1, fur * .8 + .2 * z2.r); vec3 tg = vec3(n2.x, 0., n2.y) + vec3(fdir.x, 0., fdir.y) * cos(dot(P.xz, fdir) * 6.5 + z1.r * 1.2) * .5 * nearK; 
    float rs = smoothstep(.20, .34, slopeN + (z2.r - .5) * .1); if (rs > .01) { vec3 g3; float r3; gtScan3(11., P, N0, dx, dy, min(D, 60.), 1.2, q, g3, r3); vec3 wc = mix(gtP[10], gtP[11], .25 + .6 * z1.r) * mix(vec3(dot(q.rgb, vec3(.33))), q.rgb, .25); wc = mix(wc, gtP[1] * .8, smoothstep(.56, .72, z2.r) * .5); tc = mix(tc, wc, rs); tg = mix(tg, g3 * 1.3, rs); }
    c = mix(c, tc, tk); G = mix(G, tg, tk); ro = mix(ro, .9, tk);
  }
  // sand: wind ripples, damp and dark at the tide line, a film of water that mirrors the sky
  float wl = gtI.w;
  if (wSand > .01) {
    vec4 q; vec3 n2; gtScan(6., P.xz + vec2(z0.r, z0.g) * .7, dx.xz, dy.xz, D, q, n2); float rp = z0.r * .55 + texture2D(gtZ, P.xz * .0041).r * .45; vec3 sc = mix(mix(gtP[12], gtP[13], .6), gtP[13], smoothstep(.25, .55, rp)); sc = mix(sc, gtP[14], smoothstep(.50, .75, rp) * .8); sc *= mix(vec3(1.), q.rgb, 1.15);
    float k = tmOver(H, q.a * .5 + .35, clamp(wSand + (nb - .5) * 1.2 * wSand * (1. - wSand) * 3., 0., 1.), s);
    c = mix(c, sc, k); G = mix(G, vec3(n2.x, 0., n2.y) * 1.25, k); ro = mix(ro, .88, k); H = mix(H, q.a, k);
#ifdef GT_SURF
    // A narrow, moving mirror over wider bands of damp and dry sand. The
    // weather shader also darkens the ground in rain, so keep the grain here.
    float level = P.y - wl - gtLift(P.x) + (z1.r - .5) * .084 + (z2.r - .5) * .032;
    float wet = k * (1. - smoothstep(.10, .98, level + (z0.r - .5) * .42));
    float lap = gtRunup(gtSwell(P.xz, uTime) - .09);
    float film = k * (1. - smoothstep(lap + .035, lap + .27, level));
    c *= mix(vec3(1.), vec3(.66, .69, .70), wet);
    ro = mix(mix(ro, .52, wet), .13, film);
    G *= .57 * (1. - .46 * wet) * (1. - .83 * film);
    // At grazing angles even a thin sheet of water takes the horizon colour.
    float grazing = 1. - clamp((cameraPosition.y - P.y) / max(.01, D), 0., 1.);
    c += mix(uSkyMid, uSkyHorizon, grazing) * film * (.08 + .28 * grazing * grazing) * smoothstep(-.12, .01, level);
#else
    float lap = sin(uTime * .55 + z0.r * 9.) * .5 + .5, wet = 1. - smoothstep(wl + .10 + gtWaves * (.10 + .22 * lap), wl + .30 + gtWaves * (.45 + .30 * lap), P.y + (z1.r - .5) * .22), film = 1. - smoothstep(wl + .02 + gtWaves * (.06 + .2 * lap), wl + .10 + gtWaves * (.16 + .25 * lap), P.y + (z1.r - .5) * .10);
    wet *= max(k, .55 * step(P.y, wl + 1.)); film *= k; c *= mix(vec3(1.), vec3(.42, .42, .46), wet); ro = mix(ro, .42, wet); ro = mix(ro, .09, film); G *= (1. - .45 * wet) * (1. - .85 * film);
#endif
  }
  gtNw = normalize(N0 + G * mix(.95, .7, smoothstep(40., 300., D)));
  // rock
  if (wRock > .002 && sn < .98) {
    vec3 nd; float r3, hh; vec3 rc = gtRock(P, N0, dx, dy, 1., D, nd, r3, hh); float k = tmOver(H, hh, clamp(wRock + (nb * .7 + z0.r * .3 - .5) * 1.4 * wRock * (1. - wRock) * 3., 0., 1.), s * 1.3);
    float ledge = smoothstep(.74, .92, N0.y + nd.y * .30 + (z1.r - .5) * .3); rc = mix(rc, gtGrassCol(P.xz, max(A.g, .3)) * (.5 + .8 * z2.r), ledge * .8 * smoothstep(.2, .6, A.r + A.g)); // turf on ledges
    c = mix(c, rc, k); gtNw = normalize(mix(gtNw, normalize(N0 + nd * .85 * mix(.7, 1., midK)), k)); ro = mix(ro, r3, k); H = mix(H, hh, k);
  }
  if (can > .01) { // forest seen as a mass of crowns
    vec3 w = pow(abs(N0), vec3(3.)); w /= w.x + w.y + w.z; vec3 q = P * .0135, q2 = P * .047; float h = gtTri(gtZ, q, w, dx * .0135, dy * .0135).a * .65 + gtTri(gtZ, q2, w, dx * .047, dy * .047).a * .35; vec4 r = (gtTri(gtR, q, w, dx * .0135, dy * .0135) * 2. - 1.) + (gtTri(gtR, q2, w, dx * .047, dy * .047) * 2. - 1.) * .7;
    vec3 cc = mix(gtP[24], gtP[25], smoothstep(.20, .60, h)); cc = mix(cc, gtP[26], smoothstep(.60, .92, h) * .6); cc *= .75 + .5 * z0.r; cc *= mix(.35, 1., smoothstep(.06, .40, h)); vec4 lq; vec3 ln; gtScan(0., P.xz * .2, dx.xz * .2, dy.xz * .2, D * .5, lq, ln); cc *= mix(vec3(1.), vec3(dot(lq.rgb, vec3(.33))), .8);
    float ck = smoothstep(.35, .6, can + (nb - .5) * .3); c = mix(c, cc, ck); gtNw = normalize(mix(gtNw, normalize(N0 + vec3(r.b, .25, r.a) * .8), ck)); ro = mix(ro, .85, ck);
  }
  // trodden way
  if (wPath > .01) { vec4 q; vec3 n2; gtScan(3., P.xz * 1.15 + 3., dx.xz * 1.15, dy.xz * 1.15, D, q, n2); float k = tmOver(H * .7, q.a * .4 + .4, clamp(wPath + (nb - .5) * 1.3 * wPath * (1. - wPath) * 3., 0., 1.), s); vec3 pc = mix(gtP[18], gtP[19], smoothstep(.30, .55, nb)); pc = mix(pc, gtP[20], smoothstep(.52, .75, nb)); c = mix(c, pc * q.rgb, k); gtNw = normalize(mix(gtNw, normalize(N0 + vec3(n2.x, 0., n2.y) * .8), k)); ro = mix(ro, n2.z, k); H = mix(H, q.a, k); }
  // snow: fills hollows first, sastrugi grain, blue in the dips
  if (B.g > .01) {
    vec4 q; vec3 n2; gtScan(7., P.xz, dx.xz, dy.xz, D, q, n2); float k = tmOver(H, .5 + (nb - .5) * .5, clamp(B.g * 1.1 + (nb - .5) * .9 * B.g * (1. - B.g) * 4., 0., 1.), .2); vec3 wc2 = mix(gtP[16], gtP[17], smoothstep(.35, .60, z1.r * .5 + z0.r * .5)); wc2 = mix(wc2, gtP[15], clamp(cav * 1.2, 0., 1.) * .7) * mix(vec3(1.), q.rgb, .8);
    c = mix(c, wc2, k); gtNw = normalize(mix(gtNw, normalize(N0 + vec3(n2.x, 0., n2.y) * 1.1), k)); ro = mix(ro, .62 - .35 * step(.955, z2.r * z2.b + z1.b * .2) * nearK, k);
  }
  c *= 1. - clamp(cav, 0., 1.) * .38; c += c * clamp(-cav, 0., 1.) * .14;
  // under water: cool tint and moving light web
  float dep = wl - P.y; if (dep > 0.) { float cw = gtWeb(P.xz, uTime * 2.2) * smoothstep(0., .35, dep) * (1. - smoothstep(2.5, 7., dep)) * (1. - smoothstep(25., 70., D)); c = mix(c, c * vec3(.45, .82, .90), smoothstep(0., 2.5, dep)) * (1. + cw * .7); }
  diffuseColor.rgb = max(c, 0.); tRough = clamp(ro, .07, 1.);
}
`;
