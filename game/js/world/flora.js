// Flora: every plant and rock in the game. Instanced, windswept, LOD-ed and culled by distance cell.
// createFlora() -> { scatter(kind,opts)->positions, place(kind,x,z,opts)->handle, clear(), update(dt), prewarm(kinds), stats() }. Recipes live in flora_geo.js, painted tiles in flora_atlas.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp } from '../core/ctx.js';
import { U, patchToon } from '../render/materials.js';
import { floraAtlas } from './flora_atlas.js';
import { M } from './matlib.js';
import { SPECIES } from './flora_geo.js';
const CELL = 24, V3 = THREE.Vector3;
// lod: switch distances, cull: vanish distance (m, at quality 1), space: min spacing, tilt: how far it leans with the slope, sink: metres pushed into the ground
// col: collider {r,h} metres at scale 1 (trunk), 'rock' = fitted from the mesh, 'box' = climbable block. wet: may stand in water. tint: per-instance colour spread
const K = {
  palm: { lod: [34, 85], cull: 520, space: 3, tilt: 0, sink: .1, col: { r: .26, h: 6 }, shadow: 1 }, mangrove: { lod: [30, 75], cull: 480, space: 2.6, tilt: 0, sink: .15, col: { r: .55, h: 3 }, wet: 1, shadow: 1 },
  jungle_tree: { lod: [42, 110], cull: 900, space: 4.5, tilt: 0, sink: .3, col: { r: .85, h: 9 }, shadow: 1 }, algarrobo: { lod: [34, 85], cull: 560, space: 4, tilt: 0, sink: .12, col: { r: .4, h: 2.4 }, shadow: 1 },
  molle: { lod: [34, 85], cull: 560, space: 4, tilt: 0, sink: .12, col: { r: .45, h: 3 }, shadow: 1 }, polylepis: { lod: [30, 75], cull: 520, space: 2.2, tilt: .1, sink: .1, col: { r: .32, h: 2 }, shadow: 1 },
  aliso: { lod: [36, 90], cull: 700, space: 3, tilt: 0, sink: .1, col: { r: .3, h: 5 }, shadow: 1 }, orange_tree: { lod: [26, 65], cull: 380, space: 2, tilt: 0, sink: .05, col: { r: .16, h: 1.6 }, shadow: 1 }, fig_tree: { lod: [30, 75], cull: 400, space: 3, tilt: 0, sink: .05, col: { r: .35, h: 1.8 }, shadow: 1 },
  puya_raimondii: { lod: [30, 90], cull: 700, space: 4.5, tilt: .05, sink: .1, col: { r: .95, h: 2.6 }, shadow: 1 }, puya: { lod: [22], cull: 170, space: 1.3, tilt: .2, sink: .05, shadow: 1, dens: 1 },
  cactus_columnar: { lod: [26, 75], cull: 420, space: 2.2, tilt: 0, sink: .1, col: { r: .3, h: 4.5 }, shadow: 1 }, cactus_opuntia: { lod: [20], cull: 190, space: 1.3, tilt: .1, sink: .05, col: { r: .5, h: 1.3 }, shadow: 1 }, agave: { lod: [24], cull: 240, space: 1.5, tilt: .25, sink: .04, col: { r: .35, h: .7 }, shadow: 1 },
  jungle_thicket: { lod: [26, 65], cull: 520, space: 2.4, tilt: 0, sink: .3, col: { r: 1.1, h: 2.5 }, shadow: 1 }, heliconia: { lod: [18], cull: 190, space: 1.3, tilt: .1, sink: .05, shadow: 1, dens: 1 },
  fern_bush: { lod: [20], cull: 130, space: .9, tilt: .4, sink: .03, shadow: 1, dens: 1 }, bush: { lod: [22], cull: 190, space: .9, tilt: .25, sink: .1, shadow: 1, dens: 1 }, cantuta: { lod: [17], cull: 170, space: 1.4, tilt: .1, sink: .04, shadow: 1 },
  ichu: { lod: [13], cull: 105, space: .3, tilt: .7, sink: .03, dens: 1 }, lupin: { lod: [15], cull: 105, space: .45, tilt: .2, sink: .03, dens: 1 }, flower_mix: { lod: [14], cull: 80, space: .4, tilt: .6, sink: .02, dens: 1 },
  totora: { lod: [17], cull: 150, space: .45, tilt: 0, sink: .05, wet: 1, dens: 1 }, reed: { lod: [20], cull: 190, space: .8, tilt: 0, sink: .05, wet: 1, dens: 1 }, quinoa: { lod: [16], cull: 130, space: .5, tilt: .1, sink: .03, dens: 1 }, maize: { lod: [18], cull: 160, space: .42, tilt: 0, sink: .03, shadow: 1, dens: 1 }, potato_row: { lod: [20], cull: 120, space: .9, tilt: .9, sink: .03 },
  driftwood: { lod: [26], cull: 200, space: 1.5, tilt: 1, sink: .06, col: { r: .3, h: .4 }, shadow: 1 }, log: { lod: [24], cull: 190, space: 1.5, tilt: 1, sink: .05, col: { r: .45, h: .55 }, shadow: 1 },
  boulder: { lod: [34, 95], cull: 420, space: 2.5, tilt: .5, sink: .3, col: 'rock', shadow: 1 }, rock: { lod: [20, 60], cull: 170, space: .7, tilt: .8, sink: .06, col: 'rock', shadow: 1, wet: 1 }, rock_cluster: { lod: [28, 80], cull: 320, space: 2.5, tilt: .6, sink: .12, col: 'rock', shadow: 1, wet: 1 },
  cliff_rock: { lod: [60, 160], cull: 1200, space: 5, tilt: .1, sink: .7, col: 'box', shadow: 1, wet: 1 }, moss_rock: { lod: [30, 80], cull: 300, space: 2, tilt: .5, sink: .15, col: 'rock', shadow: 1, wet: 1 },
};
const ALIAS = { thicket: 'jungle_thicket', platanillo: 'heliconia', jungle: 'jungle_tree', fern: 'fern_bush', cactus: 'cactus_columnar', opuntia: 'cactus_opuntia', tree: 'aliso', alder: 'aliso', grass: 'ichu', flowers: 'flower_mix', stone: 'rock', cliff: 'cliff_rock', orange: 'orange_tree', fig: 'fig_tree', tarwi: 'lupin', quenua: 'polylepis', corn: 'maize', potato: 'potato_row' };
export const FLORA_KINDS = Object.keys(K);

// ---------------------------------------------------------------- shared material pair (one program for all plants, one for all rocks)
const uCam = { value: new V3(0, 0, 0) };
const PARS = 'attribute vec3 aFlora; attribute vec4 iTint; uniform vec3 uFCam;\n';
// iTint.a = cull distance (integer part) + moss amount (fraction). Shrinks away at the cull edge so nothing ever pops.
const FADE = 'vec3 fO = instanceMatrix[3].xyz; float fCull = floor(iTint.a); transformed *= 1. - smoothstep(.84, .99, distance(fO.xz, uFCam.xz) / fCull);\n';
const WIND = `
{
  mat3 fM = mat3(instanceMatrix); vec3 fW = (instanceMatrix * vec4(transformed, 1.)).xyz; float fS = length(uWind), fPh = dot(fO.xz, vec2(.37, .23)); vec2 fD = fS > .001 ? uWind / fS : vec2(1., 0.);
  float gust = .5 + .5 * sin(dot(fW.xz, fD) * .11 - uTime * (1. + .35 * fS) + fPh * .15); gust = .25 + .75 * gust * gust; float near_ = 1. - smoothstep(60., 110., distance(fW, uFCam));
  vec3 o = vec3(fD.x, 0., fD.y) * aFlora.x * fS * (.55 * gust + .30 * sin(uTime * 1.7 + fPh * 3.));
  o += vec3(-fD.y, 0., fD.x) * aFlora.x * fS * .22 * sin(uTime * 1.2 + fPh * 5.);
  o.y -= dot(o.xz, o.xz) * .25;
  float fl = uTime * (3.2 + fS); o += near_ * aFlora.y * (.35 + .65 * gust) * min(1.6, .35 + fS) * vec3(sin(fl + fW.x * 2.3 + fW.y * 1.7), .7 * sin(fl * 1.13 + fW.z * 2.7), sin(fl * .9 + fW.y * 2.1 + fW.z * 1.3));
  vec2 fA = fW.xz - uPlayer.xz; float fd = length(fA), up = smoothstep(2.6, 1.2, abs(fW.y - uPlayer.y - .5)); vec2 pv = fA / max(fd, .05) * (1. - smoothstep(.25, 1.25, fd)) * min(.5, aFlora.x * 6.) * up; o.xz += pv; o.y -= length(pv) * .55;
  transformed += (transpose(fM) * o) / vec3(dot(fM[0], fM[0]), dot(fM[1], fM[1]), dot(fM[2], fM[2]));
}
`;
let MAT = null;
function materials() {
  if (MAT) return MAT; const map = floraAtlas();
  const leaf = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 });
  leaf.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;').replace('#include <normal_fragment_maps>', `
#if TOON_Q > 0
    { // veins, bark ridges and overlapping leaves from the scan itself
      float h0 = dot(texture2D(map, vMapUv).rgb, vec3(.33)), hx = dot(texture2D(map, vMapUv + dFdx(vMapUv)).rgb, vec3(.33)) - h0, hy = dot(texture2D(map, vMapUv + dFdy(vMapUv)).rgb, vec3(.33)) - h0; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), px = length(sx) + length(sy), B = .022 * smoothstep(.035, .002, px); vec3 q = abs(det) * normal + sign(det) * B * -1. * (hx * r1 + hy * r2) * -1.; float l = length(q); if (l > 1e-12) normal = mix(normal, q / l, .8);
    }
#endif`); }; // foliage normals are sculpted, never flipped
  patchToon(leaf, {
    rim: .25, translucent: true, surf: 'none', rough: .58, weather: true, key: 'flora-leaf', uniforms: { uFCam: uCam },
    vertexPars: PARS + 'varying vec4 vFl; varying vec3 vFW;', vertexCode: FADE + WIND + 'vFl = vec4(mix(vec3(1.), iTint.rgb, aFlora.z), aFlora.z); vFW = (instanceMatrix * vec4(transformed, 1.)).xyz;',
    fragPars: 'varying vec4 vFl; varying vec3 vFW;\nfloat fIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }',
    colorCode: `diffuseColor.rgb *= vFl.rgb;
    { vec2 fuv = vMapUv * vec2(4096., 2048.); float ml = max(0., .5 * log2(max(dot(dFdx(fuv), dFdx(fuv)), dot(dFdy(fuv), dFdy(fuv))))); diffuseColor.a *= 1. + min(ml, 4.) * .11; // keep coverage in the distance
      vec3 fr = vFW - cameraPosition; float fd = length(fr), k = smoothstep(.5, 1.6, fd);
      vec3 tp = uPlayer + vec3(0., 1.2, 0.) - cameraPosition; float L = length(tp); if (L < 16. && vFl.a > .3) { tp /= L; float t = dot(fr, tp); if (t > 0. && t < L - .7) k = min(k, .12 + .88 * smoothstep(.45, 1.5, length(fr - tp * t))); } // leaves between lens and hero melt away
      if (k < .995 && fIGN(gl_FragCoord.xy) > k) discard; }`,
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 });
  depth.onBeforeCompile = s => { Object.assign(s.uniforms, { uFCam: uCam, uTime: U.time, uWind: U.wind, uPlayer: U.player || { value: new V3(0, -999, 0) } }); s.vertexShader = PARS + 'uniform float uTime; uniform vec2 uWind; uniform vec3 uPlayer;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FADE + WIND).replace('#include <project_vertex>', '#include <project_vertex>\n{ float back = aFlora.z * clamp(position.y * .16, 0., 1.1); mvPosition.z -= back; gl_Position = projectionMatrix * mvPosition; }'); }; // crowns cast from slightly deeper: soft masses, no leaf-on-leaf acne
  const rock = M('granite', {
    unique: true, vertexColors: true, norm: .9, scale: 1.15, bump: 1.1, key: 'flora-rock', uniforms: { uFCam: uCam },
    vertexPars: PARS + 'varying vec4 vFl; varying vec3 vFN; varying float vMoss;', vertexCode: FADE + 'vFl = vec4(iTint.rgb, aFlora.y); vMoss = aFlora.x * fract(iTint.a) * 2.; vFN = normalize(mat3(instanceMatrix) * objectNormal);',
    fragPars: 'varying vec4 vFl; varying vec3 vFN; varying float vMoss;\n',
    colorCode: `{ vec3 fn = normalize(vFN); vec4 a = texture2D(uNoise, vTmX.xz * .05 + vTmX.y * .031), b = texture2D(uNoise, (vTmX.xz + vTmX.yy * vec2(.6, -.4)) * .23 + .3); diffuseColor.rgb *= vFl.rgb;
      diffuseColor.rgb *= .78 + .44 * a.r; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.30, .96, .68), smoothstep(.52, .72, a.g * .5 + b.r * .5) * .55); // iron
      float run = texture2D(uNoise, vec2((vTmX.x + vTmX.z) * .22, vTmX.y * .018) + .5).r; diffuseColor.rgb *= 1. - .42 * smoothstep(.50, .68, run) * (1. - abs(fn.y)) * smoothstep(.4, 1.6, vTmP.y); // water stain
      float li = smoothstep(.62, .68, b.g * .55 + b.b * .1 + tmH * .35) * (1. - vMoss); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .43, .33), vec3(.52, .27, .05), step(.56, a.g)), li * .42); // lichen
      float m = tmOver(tmH, b.r * .5 + .25, clamp((fn.y - .62 + min(1.15, vMoss * .9) + (a.r - .5) * .8 + (b.g - .5) * .5) * 1.3, 0., 1.) * step(.01, vMoss), .2); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.030, .050, .010), vec3(.16, .19, .030), smoothstep(.25, .8, b.r * .6 + tmH * .4)), m); tRough = mix(tRough, .97, m); }`,
  });
  const rdepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); rdepth.onBeforeCompile = s => { s.uniforms.uFCam = uCam; s.vertexShader = PARS + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FADE); }; rdepth.customProgramCacheKey = () => 'flora-rock-depth';
  return MAT = { leaf, depth, rock, rdepth };
}
// ---------------------------------------------------------------- geometry cache (built on demand, kept for the session)
const GEO = new Map();
function geometry(kind, variant, lod) { const k = kind + variant + '/' + lod; if (!GEO.has(k)) GEO.set(k, SPECIES[kind].make(lod, variant)); return GEO.get(k); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new V3(), _s = new V3(), _n = new V3(), UP = new V3(0, 1, 0), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(), _d = new V3(), _d2 = new V3();
const lodScale = () => ([.62, .85, 1.2][G.quality] ?? 1) * (G.lean > 1 ? .8 : 1), cullScale = () => [.65, 1, 1.25][G.quality] ?? 1;

/** all instances of one species variant: world data sorted by cell + one InstancedMesh per LOD */
class Batch {
  constructor(kind, variant, group) { this.stable = !!G.terrain?.water?.userData.coast; this.kind = kind; this.cfg = K[kind]; this.sp = SPECIES[kind]; this.variant = variant; this.group = group; this.items = []; this.cells = []; this.mesh = []; this.dirty = true; }
  rebuild() {
    this.dirty = false; const it = this.items, n = it.length, map = new Map(); for (const i of it) { const k = Math.floor(i.x / CELL) + ',' + Math.floor(i.z / CELL); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
    this.M = new Float32Array(n * 16); this.T = new Float32Array(n * 4); this.cells = []; let o = 0; const bs = geometry(this.kind, this.variant, this.sp.lods - 1).boundingSphere, R = bs.radius + bs.center.length();
    for (const list of map.values()) { const c = { a: o, n: list.length, x: 0, y: 0, z: 0, r: 0 }; for (const i of list) { c.x += i.x; c.y += i.y; c.z += i.z; } c.x /= c.n; c.y /= c.n; c.z /= c.n; for (const i of list) { this.M.set(i.m, o * 16); this.T.set(i.t, o * 4); o++; c.r = Math.max(c.r, Math.hypot(i.x - c.x, i.y - c.y, i.z - c.z) + R * i.s); } this.cells.push(c); }
    for (const m of this.mesh) { this.group.remove(m); m.geometry.dispose(); m.dispose(); } this.mesh = []; if (!n) return; const mt = materials();
    for (let l = 0; l < this.sp.lods; l++) {
      const src = geometry(this.kind, this.variant, l), g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.boundingSphere = src.boundingSphere; g.boundingBox = src.boundingBox; g.userData.shared = true;
      const cap = n, ta = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); ta.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iTint', ta); const m = new THREE.InstancedMesh(g, this.sp.rock ? mt.rock : mt.leaf, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = this.sp.rock ? mt.rdepth : mt.depth;
      m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = true; m.castShadow = !!this.cfg.shadow && l < (G.quality > 1 ? 2 : this.sp.lods > 2 ? 2 : 1); m.name = `flora:${this.kind}${this.variant}/${l}`; m.userData.noOutline = true; this.group.add(m); this.mesh.push(m);
      if (m.castShadow) { m.onBeforeShadow = (r, o, c, sc) => { m.count = (sc === G.sky?.far?.shadow.camera ? this.n1 : this.n0)?.[l] ?? m.count; }; m.onAfterShadow = () => { m.count = this.n[l]; }; }
    }
  }
  cull(cam, fr) {
    if (this.dirty) this.rebuild();
    const ms = this.mesh; if (!ms.length) return;
    // Gallo fits in view from the ridge. Keep one silhouette per plant even
    // during camera cuts, and use the middle canopy mesh for the heavy trees.
    const ls = lodScale(), L = ms.length;
    const canopy = L > 2 && this.kind !== 'palm';
    const d0 = this.stable ? (canopy ? 0 : Infinity) : this.cfg.lod[0] * ls;
    const d1 = this.stable ? Infinity : (this.cfg.lod[1] ?? 1e9) * ls;
    const N = this.n ||= [0, 0, 0]; N[0] = N[1] = N[2] = 0;
    const far = this.stable ? 1200 : this.cfg.cull * cullScale(), D0 = d0 * d0, D1 = d1 * d1, grow = this.cfg.shadow ? 9 : 1.5;
    // cells that can throw a shadow into the near map come first, then those of the far map, then the rest: each shadow pass draws only the front of the list (onBeforeShadow below)
    const near0 = this.n0 ||= [0, 0, 0], near1 = this.n1 ||= [0, 0, 0], cast = this.cfg.shadow && G.sky?.cover, cls = this.cls ||= [[], [], []]; cls[0].length = cls[1].length = cls[2].length = 0;
    for (const c of this.cells) {
      const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z); if (d - c.r > far) continue; _sph.center.set(c.x, c.y, c.z); _sph.radius = c.r + (d < 90 ? grow : 1); if (!fr.intersectsSphere(_sph)) continue; c.d = d;
      cls[!cast || cast(0, c, c.r + 3) ? 0 : cast(1, c, c.r + 42) ? 1 : 2].push(c);
    }
    const late = this.late ||= []; late.length = 0; const one = (i, l) => { const a = i * 16, m = ms[l], o = N[l]++, A = m.instanceMatrix.array, B = m.geometry.attributes.iTint.array; for (let k = 0; k < 16; k++) A[o * 16 + k] = this.M[a + k]; for (let k = 0; k < 4; k++) B[o * 4 + k] = this.T[i * 4 + k]; }, bs = ms[0].geometry.boundingSphere, R = bs.radius + Math.hypot(bs.center.x, bs.center.z), lodOf = a => { const x = this.M[a + 12] - cam.x, y = this.M[a + 13] - cam.y, z = this.M[a + 14] - cam.z, q = x * x + y * y + z * z; return q < D0 ? 0 : q < D1 || L < 3 ? 1 : 2; };
    for (let k_ = 0; k_ < 3; k_++) { if (k_ === 1) for (const i of late) one(i, lodOf(i * 16)); for (const c of cls[k_]) {
      if (cast && k_ === 0) { for (let i = c.a, e = c.a + c.n; i < e; i++) { const a = i * 16, sc = Math.hypot(this.M[a + 4], this.M[a + 5], this.M[a + 6]); _d2.set(this.M[a + 12] + bs.center.x, this.M[a + 13] + bs.center.y * sc, this.M[a + 14] + bs.center.z); if (cast(0, _d2, R * sc + 1.5)) one(i, lodOf(a)); else late.push(i); } continue; }
      const d = c.d, near = d - c.r, fa = d + c.r; let l = -1; if (fa < d0) l = 0; else if (near > d0 && (L < 3 || fa < d1)) l = 1; else if (near > d1) l = 2;
      if (l >= 0) { const m = ms[l], o = N[l]; m.instanceMatrix.array.set(this.M.subarray(c.a * 16, (c.a + c.n) * 16), o * 16); m.geometry.attributes.iTint.array.set(this.T.subarray(c.a * 4, (c.a + c.n) * 4), o * 4); N[l] += c.n; continue; }
      for (let i = c.a, e = c.a + c.n; i < e; i++) one(i, lodOf(i * 16));
    } if (k_ < 2) for (let l = 0; l < L; l++) (k_ ? near1 : near0)[l] = N[l]; }
    for (let l = 0; l < L; l++) { const m = ms[l], c = N[l]; m.count = c; m.visible = c > 0; if (!c) continue; const t = m.geometry.attributes.iTint, im = m.instanceMatrix; im.clearUpdateRanges(); im.addUpdateRange(0, c * 16); im.needsUpdate = true; t.clearUpdateRanges(); t.addUpdateRange(0, c * 4); t.needsUpdate = true; }
  }
  dispose() { for (const m of this.mesh) { this.group.remove(m); m.geometry.dispose(); m.dispose(); } this.mesh = []; }
}
/** per-plant colour drift: warm/cool, light/dark; rocks drift in value only */
function tintOf(kind, r, user, out) {
  const rock = SPECIES[kind].rock, w = (r() - .5), v = 1 + (r() - .5) * (rock ? .2 : .24); if (rock) { out[0] = v * (1 + w * .07); out[1] = v; out[2] = v * (1 - w * .07); } else { out[0] = v * (1 + w * .44); out[1] = v * (1 + w * .06); out[2] = v * (1 - w * .34); }
  if (user) { const c = tintCache.get(user) || tintCache.set(user, new THREE.Color(user)).get(user); out[0] *= c.r; out[1] *= c.g; out[2] *= c.b; } return out;
}
const tintCache = new Map();

export function createFlora() {
  const group = new THREE.Group(); group.name = 'flora'; G.scene?.add(group); const batches = new Map(), lastP = new V3(1e9, 0, 0), lastD = new V3(); let lastFov = 0, dirty = true, serial = 1, warned = new Set();
  const norm = kind => { const k = K[kind] ? kind : ALIAS[kind]; if (!k && !warned.has(kind)) { warned.add(kind); console.warn('flora: unknown kind', kind); } return k; };
  const batch = (kind, v) => { const k = kind + v; if (!batches.has(k)) batches.set(k, new Batch(kind, v, group)); return batches.get(k); };
  /** core: register one instance, return its handle */
  function add(kind, x, z, { scale = 1, ry = 0, y = null, collide = false, variant = 0, tint = null, tilt = null, moss = null, stretch = 1 }, r) {
    const cfg = K[kind], b = batch(kind, variant % SPECIES[kind].variants), h = y ?? (G.terrain ? G.terrain.heightAt(x, z) : G.world ? G.world.terrainAt(x, z) : 0), lean = tilt ?? cfg.tilt; _q.setFromAxisAngle(UP, ry);
    if (lean > 0 && G.world && y == null) { G.world.normal(x, z, _n); _n.lerp(UP, 1 - lean).normalize(); _q2.setFromUnitVectors(UP, _n); _q.premultiply(_q2); }
    _p.set(x, h - cfg.sink * scale, z); _s.set(scale, scale * stretch, scale); _m.compose(_p, _q, _s); const t = [1, 1, 1, 0]; tintOf(kind, r, tint, t); t[3] = Math.floor(G.terrain?.water?.userData.coast ? 1200 : cfg.cull * cullScale() * clamp(.55 + .45 * scale, .5, 2.5)) + clamp(moss ?? .5, 0, .98);
    const it = { m: new Float32Array(_m.elements), t, x, y: h, z, s: scale }; b.items.push(it); b.dirty = dirty = true; const cols = [];
    if (collide && cfg.col && G.world) {
      if (typeof cfg.col === 'object') { if (kind === 'driftwood' || kind === 'log') { const len = (kind === 'log' ? [3.6, 2.4] : [4.6, 3.1])[variant % 2] * scale; cols.push(G.world.addBox({ x, y: h - .2, z, w: kind === 'log' ? len : .55 * scale, d: kind === 'log' ? .6 * scale : len, h: cfg.col.h * scale + .2, ry, climb: false, cam: false, tag: 'flora:' + kind })); } else cols.push(G.world.addCyl({ x, y: h - .3, z, r: cfg.col.r * scale, h: cfg.col.h * scale + .3, walk: false, cam: cfg.col.r * scale > .7, tag: 'flora:' + kind })); }
      else { const g = geometry(kind, variant % SPECIES[kind].variants, SPECIES[kind].lods - 1), bb = g.boundingBox, top = (bb.max.y * .93 - cfg.sink) * scale * stretch, w = (bb.max.x - bb.min.x) * scale, d = (bb.max.z - bb.min.z) * scale, cx = (bb.max.x + bb.min.x) / 2 * scale, cz = (bb.max.z + bb.min.z) / 2 * scale, c = Math.cos(ry), s = Math.sin(ry), wx = x + cx * c + cz * s, wz = z - cx * s + cz * c, o = { y: h - 1, h: top + 1, tag: 'flora:' + kind }; if (cfg.col === 'box') cols.push(G.world.addBox({ ...o, x: wx, z: wz, w: w * .8, d: d * .8, ry, climb: true })); else cols.push(G.world.addCyl({ ...o, x: wx, z: wz, r: (w + d) * .25 * .86, climb: true, cam: top > 1.2 })); }
    }
    return { kind, x, y: h, z, ry, scale, variant: b.variant, colliders: cols, remove() { const i = b.items.indexOf(it); if (i >= 0) { b.items.splice(i, 1); b.dirty = dirty = true; } for (const c of cols) G.world.remove(c); } };
  }
  const F = {
    group,
    /** Scatter count plants. area {x,z,r} or {x0,z0,x1,z1}; mask(x,z)->0-1 chance; slopeMax in rise/run (1 = 45 deg); extras: spacing, tint, variant, minY, maxY, moss(rocks 0-1), ry, grid:{dx,dz} for planted rows, avoid:[{x,z,r}] */
    scatter(kind0, { count = 50, area = { x: 0, z: 0, r: 50 }, mask = null, seed = null, scale = [.8, 1.25], collide = null, slopeMax = 1.2, spacing = null, tint = null, variant = null, minY = -1e9, maxY = 1e9, moss = null, ry = null, grid = null, avoid = null, tilt = null } = {}) {
      const kind = norm(kind0); if (!kind) return []; const cfg = K[kind], sp = SPECIES[kind], r = rng(seed ?? (serial++ * 7919 + kind.length * 31)), out = [], [s0, s1] = Array.isArray(scale) ? scale : [scale, scale], sol = collide ?? !!cfg.col, gap = spacing ?? cfg.space, cell = Math.max(.25, gap * Math.max(1, s1)), hash = new Map(), wl = G.terrain?.waterLevel, dens = cfg.dens ? [.5, .8, 1][G.quality] ?? 1 : 1;
      const rect = area.x0 != null, x0 = rect ? Math.min(area.x0, area.x1) : area.x - area.r, z0 = rect ? Math.min(area.z0, area.z1) : area.z - area.r, w = rect ? Math.abs(area.x1 - area.x0) : area.r * 2, d = rect ? Math.abs(area.z1 - area.z0) : area.r * 2, ok = (x, z, s) => {
        if (!rect && (x - area.x) ** 2 + (z - area.z) ** 2 > area.r * area.r) return false; if (mask) { const m = mask(x, z); if (!(m > 0) || (m < 1 && r() > m)) return false; } if (avoid) for (const a of avoid) if ((x - a.x) ** 2 + (z - a.z) ** 2 < a.r * a.r) return false;
        const h = G.terrain ? G.terrain.heightAt(x, z) : 0; if (h < minY || h > maxY) return false; if (wl != null && h < wl - .05 && !cfg.wet) return false; if (slopeMax < 50 && G.world) { G.world.normal(x, z, _n); if (Math.hypot(_n.x, _n.z) / Math.max(.05, _n.y) > slopeMax) return false; }
        if (!grid && gap > 0) { const i = Math.floor(x / cell), j = Math.floor(z / cell), g = gap * s; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = hash.get((i + a) + ',' + (j + b)); if (q) for (const p of q) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < g * g) return false; } const k = i + ',' + j; if (!hash.has(k)) hash.set(k, []); hash.get(k).push([x, z]); } return true; };
      const put = (x, z) => { const s = lerp(s0, s1, r()); if (!ok(x, z, s)) return false; out.push(add(kind, x, z, { scale: s, ry: ry ?? r() * 6.283, collide: sol, variant: variant ?? Math.floor(r() * sp.variants), tint, moss, tilt, stretch: sp.rock ? 1 : .92 + r() * .18 }, r)); return true; };
      if (grid) { const gx = grid.dx || .8, gz = grid.dz || gx; for (let z = z0 + gz / 2; z < z0 + d && out.length < count; z += gz) for (let x = x0 + gx / 2; x < x0 + w && out.length < count; x += gx) put(x + (r() - .5) * gx * .25, z + (r() - .5) * gz * .18); return out; }
      const want = Math.round(count * dens), tries = want * 14; for (let t = 0; t < tries && out.length < want; t++) put(x0 + r() * w, z0 + r() * d); return out;
    },
    /** Place one; returns {x,y,z,ry,scale,colliders,remove()}. opts also: y, variant, tint, tilt, moss, stretch, seed */
    place(kind0, x, z, o = {}) { const kind = norm(kind0); if (!kind) return null; const r = rng(o.seed ?? ((Math.round(x * 97) * 73856093 ^ Math.round(z * 97) * 19349663) >>> 0) + 3); return add(kind, x, z, { ...o, ry: o.ry ?? r() * 6.283, collide: o.collide ?? !!K[kind].col, variant: o.variant ?? Math.floor(r() * SPECIES[kind].variants) }, r); },
    /** build geometry ahead of time to avoid a hitch when placing mid-level */
    prewarm(kinds = FLORA_KINDS) { for (const k0 of kinds) { const k = norm(k0); if (k) for (let v = 0; v < SPECIES[k].variants; v++) for (let l = 0; l < SPECIES[k].lods; l++) geometry(k, v, l); } },
    clear() { for (const b of batches.values()) b.dispose(); batches.clear(); dirty = true; serial = 1; },
    update(_dt, force = false) {
      const cam = G.camera; if (!cam) return; if (!group.parent) G.scene.add(group); cam.updateMatrixWorld(); _p.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(_d); uCam.value.copy(_p);
      if (!force && !dirty && _p.distanceToSquared(lastP) < .8 && _d.dot(lastD) > .9985 && Math.abs(cam.fov - lastFov) < .5) return; dirty = false; lastP.copy(_p); lastD.copy(_d); lastFov = cam.fov;
      const f0 = cam.fov; _pm.copy(cam.projectionMatrix); const k = 1 / 1.1; _pm.elements[0] *= k; _pm.elements[5] *= k; _pm.multiply(cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); void f0; for (const b of batches.values()) b.cull(_p, _fr);
    },
    stats() { const o = {}; for (const b of batches.values()) o[b.kind + b.variant] = { n: b.items.length, lod: b.mesh.map(m => m.count), tris: b.mesh.map(m => m.geometry.index.count / 3 | 0) }; return o; },
  };
  if (G.test) setInterval(() => F.update(0), 20); // the harness moves the camera between ticks
  return F;
}

// ================================================================ demo: ?demo=world/flora[&view=garden|beach|puna|lod]
export async function demo(G_, q) {
  const view = q.get('view') || 'all', S = G.scene, { createTerrain } = await import('./terrain.js'), { noise2, fbm } = await import('../core/noise.js'), { mat } = await import('../render/materials.js');
  const label = (t, x, y, z, s = 1) => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.font = '600 40px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = '#14324a'; g.strokeText(t, 256, 46); g.fillStyle = '#fff'; g.fillText(t, 256, 46); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, fog: false })); m.scale.set(4.4 * s, .55 * s, 1); m.position.set(x, y, z); S.add(m); };
  const sky = (o) => G.sky.set({ time: +(q.get('time') || 10), cloud: .35, wind: 1, ...o });
  if (view === 'beach') {
    sky({ time: +(q.get('time') || 9.5) }); const shore = x => 10 * Math.sin(x * .028) + 4 * Math.sin(x * .09), height = (x, z) => { const t = -z - shore(x); return t < 0 ? Math.max(-6, t * .07) - .1 : t < 24 ? .075 * t : 1.8 + (t - 24) * .16 + 5 * clamp((t - 30) / 60) * (fbm(x * .018, z * .018, 4) + .4); };
    G.terrain = createTerrain({ size: 360, segments: 180, height, splat: (x, z, h) => h < 1.7 ? { sand: 1 } : { grass: 1, dirt: .3 }, water: { level: 0, color: '#2fc4c0', deep: '#0b5f9a', waves: .4, foam: 1 }, grass: { kind: 'lush', density: .6, mask: (x, z) => clamp((-z - shore(x) - 24) / 8), height: .5 }, far: { kind: 'jungle' } }); S.add(G.terrain.group); const F = G.flora, t = (x, z) => -z - shore(x);
    F.scatter('jungle_tree', { count: 420, area: { x0: -170, z0: -175, x1: 170, z1: -40 }, mask: (x, z) => clamp((t(x, z) - 34) / 10), seed: 3, scale: [.75, 1.3], slopeMax: 3 }); F.scatter('jungle_thicket', { count: 330, area: { x0: -170, z0: -140, x1: 170, z1: -20 }, mask: (x, z) => clamp((t(x, z) - 31) / 7) * (t(x, z) < 52 ? 1 : .35), seed: 41, scale: [.7, 1.3], slopeMax: 3 }); F.scatter('heliconia', { count: 90, area: { x0: -80, z0: -60, x1: 80, z1: 0 }, mask: (x, z) => t(x, z) > 24 && t(x, z) < 34 ? 1 : 0, seed: 42, scale: [.8, 1.3] }); F.scatter('palm', { count: 46, area: { x0: -120, z0: -75, x1: 120, z1: 10 }, mask: (x, z) => t(x, z) > 15 && t(x, z) < 44 ? .5 + .5 * noise2(x * .05, z * .05) : 0, seed: 8, scale: [.75, 1.15] });
    F.scatter('mangrove', { count: 34, area: { x0: 24, z0: -60, x1: 130, z1: 20 }, mask: (x, z) => t(x, z) > -5 && t(x, z) < 9 ? 1 : 0, seed: 5 }); F.scatter('fern_bush', { count: 380, area: { x0: -90, z0: -85, x1: 90, z1: 0 }, mask: (x, z) => clamp((t(x, z) - 24) / 6) * clamp(.4 + noise2(x * .09, z * .09) * 1.6), seed: 6, scale: [.7, 1.5] }); F.scatter('bush', { count: 220, area: { x0: -100, z0: -85, x1: 100, z1: 0 }, mask: (x, z) => clamp((t(x, z) - 24) / 5), seed: 7, scale: [.8, 1.7] });
    F.scatter('driftwood', { count: 9, area: { x0: -45, z0: -34, x1: 30, z1: 12 }, mask: (x, z) => t(x, z) > 3 && t(x, z) < 15 ? 1 : 0, seed: 12, scale: [.8, 1.3] }); F.scatter('moss_rock', { count: 16, area: { x0: -60, z0: -50, x1: 60, z1: 10 }, mask: (x, z) => t(x, z) > 19 && t(x, z) < 36 ? 1 : 0, seed: 21, scale: [.7, 2] }); F.scatter('rock_cluster', { count: 9, area: { x0: -70, z0: -40, x1: 20, z1: 20 }, mask: (x, z) => Math.abs(t(x, z)) < 5 ? 1 : 0, seed: 14, scale: [.7, 1.4] }); F.scatter('cliff_rock', { count: 5, area: { x0: -75, z0: -60, x1: -40, z1: 10 }, mask: (x, z) => t(x, z) > -4 && t(x, z) < 20 ? 1 : 0, seed: 15, scale: [.9, 1.6], moss: .95 }); F.scatter('log', { count: 7, area: { x0: -50, z0: -55, x1: 50, z1: -20 }, mask: (x, z) => t(x, z) > 24 ? 1 : 0, seed: 17 }); F.scatter('reed', { count: 22, area: { x0: -16, z0: -60, x1: 50, z1: -10 }, mask: (x, z) => t(x, z) > 20 && t(x, z) < 30 ? 1 : 0, seed: 18 });
    G.camera.position.set(-8, 3.2, 6); G.camera.lookAt(6, 6.5, -40);
  } else if (view === 'puna') {
    sky({ time: +(q.get('time') || 8) }); const height = (x, z) => { const r_ = -z * .17 + 9 * fbm(x * .011 + 3, z * .011, 4) + 2.2 * fbm(x * .05, z * .05, 3); return r_ + Math.max(0, x - 50) * .18; };
    G.terrain = createTerrain({ size: 400, segments: 200, height, splat: (x, z, h, s) => ({ dry: 1, rock: s > .6 ? 1 : 0, dirt: .2 }), grass: { kind: 'ichu', density: .7, height: .55, mask: () => 1 }, far: { kind: 'andes' } }); S.add(G.terrain.group); const F = G.flora, near = { x0: -60, z0: -90, x1: 60, z1: 25 };
    F.scatter('ichu', { count: 2600, area: near, mask: (x, z) => clamp(.55 + noise2(x * .07, z * .07)), seed: 2, scale: [.7, 1.35] }); F.place('puya_raimondii', 7, -16, { variant: 0, scale: 1 }); F.place('puya_raimondii', 14, -27, { variant: 1 }); F.place('puya_raimondii', 1, -38, { variant: 2 }); F.scatter('puya_raimondii', { count: 30, area: { x0: -110, z0: -170, x1: 110, z1: -45 }, seed: 9, scale: [.75, 1.1] });
    F.scatter('polylepis', { count: 60, area: { x0: -60, z0: -70, x1: -9, z1: 2 }, mask: (x, z) => clamp(.25 + noise2(x * .05 + 9, z * .05) * 2.2), seed: 11, scale: [.8, 1.3] }); F.place('polylepis', -7, -7, { scale: 1.1, variant: 0 }); F.place('polylepis', -11, -12, { scale: 1.2, variant: 2 }); F.scatter('puya', { count: 26, area: near, seed: 13 }); F.scatter('lupin', { count: 130, area: { x: 3, z: -6, r: 15 }, mask: (x, z) => clamp(noise2(x * .16, z * .16) * 3), seed: 14 }); F.scatter('flower_mix', { count: 260, area: { x: 0, z: -12, r: 30 }, mask: (x, z) => clamp(noise2(x * .11 + 5, z * .11) * 2), seed: 15 });
    F.scatter('boulder', { count: 26, area: { x0: -90, z0: -120, x1: 90, z1: 15 }, seed: 16, scale: [.6, 1.8], moss: .2 }); F.scatter('rock', { count: 90, area: near, seed: 17, moss: .15 }); F.scatter('cliff_rock', { count: 10, area: { x0: 35, z0: -120, x1: 110, z1: -20 }, seed: 18, scale: [1, 2.4], moss: .3, slopeMax: 3 }); F.scatter('cantuta', { count: 9, area: { x: -4, z: -10, r: 12 }, seed: 19 });
    G.camera.position.set(0, height(0, 9) + 2, 9); G.camera.lookAt(4, height(4, -16) + 3.4, -18);
  } else {
    sky({}); const mk = view === 'lod'; G.terrain = createTerrain({ size: 300, segments: 60, height: () => 0, splat: () => ({ grass: 1 }), grass: null, far: { kind: 'hills' } }); S.add(G.terrain.group);
    const rows = [['palm', 'jungle_tree', 'jungle_thicket', 'mangrove', 'algarrobo', 'molle', 'aliso', 'puya_raimondii'], ['polylepis', 'orange_tree', 'fig_tree', 'cactus_columnar', 'cliff_rock', 'boulder', 'moss_rock'], ['heliconia', 'cantuta', 'reed', 'totora', 'maize', 'quinoa', 'agave', 'puya', 'cactus_opuntia', 'rock_cluster'], ['fern_bush', 'bush', 'ichu', 'lupin', 'flower_mix', 'potato_row', 'driftwood', 'log', 'rock']], dx = [17, 12, 5, 3.6], dz = [-44, -20, -4, 6];
    G.flora.prewarm(); rows.forEach((row, j) => row.forEach((k, i) => { const x = (i - (row.length - 1) / 2) * dx[j], n = Math.min(SPECIES[k].variants, j ? 2 : 1); for (let v = 0; v < (mk ? 1 : n); v++) G.flora.place(k, x + (v ? .33 * dx[j] : 0), dz[j] - (v ? dx[j] * .28 : 0), { variant: j ? v : 0, scale: 1, ry: .6 + v }); label(k, x, -.1 + (j < 2 ? .7 : .25), dz[j] + [7, 4.5, 2, 1.4][j], [2.6, 1.9, 1, .75][j]); }));
    const one = q.get('kind'); if (one) { G.flora.clear(); S.children.filter(o => o.isSprite).forEach(o => S.remove(o)); const sp = SPECIES[one], w = +(q.get('gap') || K[one].space * 1.6 + 1.5); for (let v = 0; v < sp.variants; v++) G.flora.place(one, (v - (sp.variants - 1) / 2) * w, 0, { variant: v, scale: 1, ry: .7 }); }
    void mat; G.camera.position.set(0, 9, 24); G.camera.lookAt(0, 4, -20);
  }
  G.sky.update(.01); G.flora.update(0, true);
}
