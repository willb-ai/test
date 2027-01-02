// Standards: the flags the Spaniards carry and plant, as sewn cloth. Owner: standards. See docs/api_standards.md and docs/research/14_new_rome.md.
// banner({ kind, h, ground, size, hang, finial, col })   same call and same hanging point as the old props banner. kind: imperial burgundy castile plusultra maria | santiago pizarro chile inca (older painted cloths)
// eagleStandard({ kind, h })    the alferez's standard, in weapon space: grip at the origin, shaft along +Y, cloth toward +X
// cloth({ kind, w, h, hang })   the cloth alone, hoist (or yard) edge at the origin
import * as THREE from 'three';
import { C, def, register, lathe, tube } from './props_kit.js';
import { T } from './props_tex.js';
import { mat, U } from '../render/materials.js';
import { CLOTHS, sheet, standardsReady } from './standards_tex.js';
export { sheet, standardsReady, CLOTHS };
const PI = Math.PI, S = Math.sin, K = Math.cos, OLD = { chile: 1.5, santiago: .667, pizarro: .833, inca: 1 };
export const KINDS = [...Object.keys(CLOTHS), ...Object.keys(OLD)];
const aspect = k => CLOTHS[k]?.[0] || OLD[k] || 1;

// ---------------------------------------------------------------- cloth: one shader for light and shadow. q = flat position (m), x 0..w from the hoist ('side') or -w/2..w/2 ('top'), y 0..-h
const HEAD = 'uniform vec4 stS;\n';
const SIDE = `vec3 st_(vec2 q, float ph){ float s = max(q.x / stS.x, 0.), v = -q.y / stS.y, t = uTime, gu = .5 + .5 * sin(t * .31 + ph) * sin(t * .83 + ph * 1.7), k = clamp(length(uWind) * (.58 + .5 * gu), 0., 1.3);
  float a = mix(1.3, .17, smoothstep(.04, .8, k)), b = a * (.35 + .33 * s), e = sqrt(s) * (.28 + .72 * s), A = stS.z * (.5 + .6 * k), p = s * 5.6 * max(1., stS.x / 1.5) + v * 1.7 - t * 3.3 - gu * 1.6 + ph;
  float z = A * e * (sin(p) + .42 * sin(p * 2.13 - v * 2.6 + 1.3) + .13 * sin(p * 4.4 + v * 7.)) + .022 * stS.x * s * (1.4 - k) * sin(atan(v * stS.y + .03, q.x + .06) * 15. + ph);
  float x = q.x * cos(b) * (1. - .05 * s), y = q.y * (1. - .06 * s * (1. - min(k, 1.))) - q.x * sin(b), r = .30 * sin(t * .23 + ph) * sin(t * .11 + ph * 2.) * min(k, 1.); return vec3(x * cos(r) + z * sin(r), y, z * cos(r) - x * sin(r)); }`;
const TOP = `vec3 st_(vec2 q, float ph){ float v = max(-q.y / stS.y, 0.), u = q.x / stS.x, t = uTime, gu = .5 + .5 * sin(t * .29 + ph) * sin(t * .77 + ph * 1.7), k = clamp(length(uWind) * (.55 + .5 * gu), 0., 1.3), e = pow(v, 1.4);
  float z = stS.z * e * k * (1.1 * sin(t * 1.15 + ph - v * 2.2) + .45 * sin(t * 2.3 + u * 4. - v * 5. + ph)) + .10 * stS.y * v * v * k + stS.x * (.018 * sin(u * 21. + ph + .9 * sin(v * 3.)) + .034 * sin(u * 8.5 + ph * 2. + v)) * (.3 + .7 * v);
  return vec3(q.x * (1. - .05 * v) + .03 * stS.x * e * k * sin(t * .8 + ph), q.y - .04 * v * v * k * stS.y, z); }`;
const BODY = norm => `{ float ph_ = modelMatrix[3].x * .37 + modelMatrix[3].z * .53 + stS.w; vec2 q_ = position.xy; vec3 p0_ = st_(q_, ph_); ${norm ? 'float h_ = .018 * max(stS.x, stS.y); vec3 px_ = st_(q_ + vec2(h_, 0.), ph_) - p0_, py_ = st_(q_ + vec2(0., h_), ph_) - p0_; vNormal = normalize(normalMatrix * cross(px_, py_));' : ''} transformed = p0_; }`;
// laid metal thread catches the light where the cloth is gold; the rest stays wool and silk
const THREAD = `{ diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .80) * 1.12; float au_ = smoothstep(.05, .17, diffuseColor.g - diffuseColor.b) * smoothstep(.10, .3, diffuseColor.r); tRough = mix(tRough, .44, au_ * .8); }`;
const mats = new Map(), geos = new Map();
function clothMat(kind, top, w, h) {
  const key = [kind, top, w.toFixed(3), h.toFixed(3)].join(); let m = mats.get(key); if (m) return m; const own = !!CLOTHS[kind], map = own ? sheet(kind) : T('flag_' + kind), fn = top ? TOP : SIDE, u = { stS: { value: new THREE.Vector4(w, h, .1 * Math.pow(Math.max(w, h), .75), mats.size * 1.7) } };
  m = mat({ unique: true, map, double: true, translucent: true, surf: 'cloth', detail: .16, rough: .86, sheen: kind === 'burgundy' ? .25 : .55, rim: .1, paint: 0, alphaTest: own ? .42 : 0, vertexPars: HEAD + fn, vertexCode: BODY(true), colorCode: THREAD, uniforms: u, moves: true, key: 'std' + (top ? 't' : 's') });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map: own ? map : null, alphaTest: own ? .42 : 0 }); d.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind }, u); s.vertexShader = 'uniform float uTime; uniform vec2 uWind;\n' + HEAD + fn + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + BODY(false)); }; d.customProgramCacheKey = () => 'stddepth' + (top ? 't' : 's');
  m.userData.depth = d; mats.set(key, m); return m;
}
function sheetGeo(w, h, top, nx, ny) { const key = [w.toFixed(3), h.toFixed(3), top, nx].join(); let g = geos.get(key); if (g) return g; g = new THREE.PlaneGeometry(w, h, nx, ny); g.translate(top ? 0 : w / 2, -h / 2, 0); g.computeBoundingSphere(); g.boundingSphere.center.y -= top ? 0 : w * .25; g.boundingSphere.radius *= 1.35; g.userData.shared = true; geos.set(key, g); return g; }
/** cloth alone. Hangs from the origin. Three levels of detail, all with the same motion, so nothing jumps when they change */
export function cloth({ kind = 'burgundy', w, h = 1.35, hang = false, lod = true } = {}) {
  const A = aspect(kind); w ??= h * A; const m = clothMat(kind, hang, w, h), one = (nx, ny, shadow) => { const o = new THREE.Mesh(sheetGeo(w, h, hang, nx, ny), m); o.castShadow = shadow; o.receiveShadow = true; o.customDepthMaterial = m.userData.depth; o.name = 'cloth:' + kind; o.userData.noOutline = o.userData.keep = true; return o; };
  if (!lod) return one(30, 20, true); const L = new THREE.LOD(); L.name = 'standard:' + kind; L.userData.keep = true; L.addLevel(one(hang ? 34 : 44, hang ? 40 : 26, true), 0); L.addLevel(one(18, 12, true), 22, .08); L.addLevel(one(8, 5, false), 75, .08); return L;
}

// ---------------------------------------------------------------- poles
/** right half of the eagle on the imperial cloth, height 1, traced from the same flag of 1623: the gilt finial is the same bird */
const EAGLE = [[0.000,0.215],[0.017,0.231],[0.032,0.303],[0.061,0.327],[0.071,0.361],[0.124,0.402],[0.134,0.427],[0.171,0.447],[0.197,0.481],[0.312,0.486],[0.332,0.478],[0.368,0.441],[0.403,0.368],[0.405,0.344],[0.397,0.336],[0.353,0.349],[0.317,0.337],[0.285,0.354],[0.251,0.356],[0.217,0.312],[0.183,0.314],[0.149,0.264],[0.131,0.219],[0.131,0.176],[0.120,0.158],[0.125,0.132],[0.149,0.125],[0.195,0.132],[0.258,0.107],[0.276,0.131],[0.242,0.168],[0.239,0.210],[0.249,0.231],[0.288,0.261],[0.425,0.280],[0.602,0.358],[0.620,0.356],[0.624,0.341],[0.598,0.312],[0.597,0.290],[0.678,0.303],[0.839,0.395],[0.922,0.476],[0.969,0.492],[0.978,0.480],[0.975,0.461],[0.944,0.407],[0.907,0.364],[0.802,0.283],[0.771,0.278],[0.736,0.253],[0.705,0.253],[0.675,0.222],[0.695,0.222],[0.856,0.288],[0.875,0.283],[0.866,0.266],[0.756,0.207],[0.564,0.161],[0.573,0.151],[0.639,0.154],[0.780,0.181],[0.856,0.214],[0.976,0.297],[1.000,0.297],[1.012,0.286],[1.010,0.269],[0.985,0.236],[0.942,0.210],[0.929,0.192],[0.863,0.151],[0.758,0.112],[0.800,0.108],[0.939,0.132],[0.959,0.100],[0.924,0.063],[0.859,0.029],[0.702,-0.003],[0.688,-0.029],[0.661,-0.041],[0.736,-0.036],[0.759,-0.058],[0.756,-0.076],[0.720,-0.115],[0.697,-0.124],[0.592,-0.122],[0.620,-0.142],[0.614,-0.159],[0.541,-0.151],[0.495,-0.124],[0.476,-0.129],[0.466,-0.159],[0.386,-0.144],[0.373,-0.169],[0.319,-0.159],[0.278,-0.129],[0.263,-0.136],[0.283,-0.181],[0.290,-0.241],[0.300,-0.249],[0.364,-0.251],[0.419,-0.197],[0.469,-0.178],[0.495,-0.185],[0.517,-0.251],[0.483,-0.281],[0.483,-0.303],[0.469,-0.315],[0.380,-0.310],[0.319,-0.341],[0.305,-0.302],[0.237,-0.307],[0.180,-0.293],[0.166,-0.275],[0.173,-0.232],[0.151,-0.214],[0.120,-0.224],[0.100,-0.246],[0.119,-0.305],[0.193,-0.388],[0.271,-0.415],[0.344,-0.414],[0.397,-0.388],[0.400,-0.341],[0.408,-0.331],[0.431,-0.353],[0.432,-0.402],[0.486,-0.369],[0.541,-0.283],[0.622,-0.212],[0.686,-0.183],[0.768,-0.183],[0.829,-0.205],[0.868,-0.249],[0.883,-0.293],[0.883,-0.324],[0.858,-0.359],[0.810,-0.371],[0.786,-0.368],[0.775,-0.351],[0.776,-0.332],[0.786,-0.320],[0.825,-0.310],[0.829,-0.275],[0.786,-0.241],[0.734,-0.242],[0.720,-0.251],[0.737,-0.280],[0.731,-0.339],[0.717,-0.337],[0.680,-0.300],[0.636,-0.297],[0.603,-0.305],[0.551,-0.371],[0.502,-0.415],[0.419,-0.464],[0.339,-0.478],[0.273,-0.469],[0.171,-0.425],[0.149,-0.407],[0.097,-0.415],[0.053,-0.369],[0.049,-0.420],[0.063,-0.446],[0.000,-0.495]];
let eagleGeo = null; function eagleFinial() { if (eagleGeo) return eagleGeo; const s = new THREE.Shape(), P = [...EAGLE, ...EAGLE.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); eagleGeo = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelThickness: .035, bevelSize: .012, bevelSegments: 2, steps: 1 }); eagleGeo.translate(0, .495, -.015); return eagleGeo; }
function head(k, y, finial) {   // leaf-shaped spearhead on a gilt socket, or the eagle
  k.add(lathe([[.024, -.05], [.03, -.045], [.03, -.02], [.022, 0], [.02, .05], [.034, .07], [.034, .085], [.016, .10]], 14), 'gold', C.gold, { y });
  if (finial === 'eagle') { k.add(lathe([[.016, .09], [.05, .105], [.05, .12], [.02, .135]], 16), 'gold', C.gold, { y }); k.add(eagleFinial().clone(), 'gold', C.gold, { y: y + .125, sx: .17, sy: .2, sz: .17 }); } else k.add(lathe([[.013, .09], [.014, .13], [.042, .19], [.036, .25], [.016, .35], [0, .41]], 12), 'steel', '#9aa0a6', { y, sz: .3 });
}
function cords(k, y, len = .55) { for (const [s, l] of [[1, 1], [-1, .82]]) { const e = [s * .055 + .02, y - len * l, .05]; k.tube([[.018 * s, y, .02], [.05 * s, y - .12, .05], [.035 * s, y - len * .5 * l, .06], e], .0055, '#9a2026', 'paint', { n: 14 }); k.add(lathe([[0, 0], [.014, -.01], [.016, -.03], [.01, -.04], [.013, -.05], [.02, -.13], [0, -.13]], 9), 'paint', '#a8803a', { x: e[0], y: e[1], z: e[2] }); } }
const pole = def('standard_pole', (k, { h, ground, tall, W, H, kind, finial, sink = .2 }) => {
  if (ground) { k.pole([0, -sink, 0], [0, h, 0], .027, '#6b5138', 'wood', { r1: .019 }); head(k, h, finial); k.col({ type: 'cyl', r: .08, h, climb: false }); }
  if (tall) { const y = ground ? h - .22 : h; k.pole([-W / 2 - .09, y, .055], [W / 2 + .09, y, .055], .016, '#6b5138', 'wood'); for (const s of [-1, 1]) { k.ball(.026, s * (W / 2 + .1), y, .055, C.gold, 'gold'); if (ground) k.tube([[s * (W / 2 + .03), y + .01, .055], [s * W * .2, y + .1, .04], [0, y + .2, .022]], .005, '#9a7a48', 'paint', { n: 10 }); } for (let i = 0; i <= 8; i++) k.add(tube([[0, .02, 0], [0, 0, .021], [0, -.03, 0], [0, 0, -.021]], .004, 4, 10, true), 'paint', '#9a7a48', { x: (i / 8 - .5) * W * .96, y, z: .055 }); if (ground) for (let i = 0; i < 4; i++) k.add(tube([[-.03, -.03, .03], [.03, .03, .035], [.03, .03, -.02], [-.03, -.03, -.02]], .006, 4, 12, true), 'paint', '#9a7a48', { y: y + i * .008, z: .01, ry: i * .5 }); }
  else { const c = CLOTHS[kind]?.[1] || '#b9ab8c', y = h - .12, r = .03; k.add(lathe([[r, -H], [r + .002, -H * .5], [r, 0]], 10), 'paint2', c, { y }); for (let i = 0; i < 9; i++) k.ball(.006, r + .001, y - H * (i + .5) / 9, .004, C.gold, 'gold', { seg: 5 }); if (ground) cords(k, h - .04); }
});
/** a standard on a grounded pole. Same arguments as ever: kind | h pole height | ground | size | hang from a yard | col. New: finial 'spear' | 'eagle' */
export function banner({ kind = 'burgundy', h = 4, ground = true, size = 1, hang = false, finial = 'spear', col } = {}) {
  if (!KINDS.includes(kind)) { console.warn('banner: unknown kind', kind); kind = 'burgundy'; } const A = aspect(kind), tall = A < .9 || hang, H = (tall ? 1.9 : 1.35) * size, W = H * A, g = pole({ h, ground, tall, W: +W.toFixed(3), H: +H.toFixed(3), kind, finial }); g.name = 'banner:' + kind;
  const c = cloth({ kind, w: W, h: H, hang: tall }); c.position.set(tall ? 0 : .012, tall ? (ground ? h - .22 : h) - .012 : h - .12, tall ? .058 : 0); g.add(c); return register(g, col);
}
/** the standard the alferez carries: gilt eagle, ash shaft, a cloth of a yard and a bit. Weapon space, so it can stand in for createWeapon('banner_pole') */
export function eagleStandard({ kind = 'imperial', h = 2.35, butt = .95, size = .78, lod = true } = {}) {
  const H = 1.35 * size, W = H * aspect(kind), g = new THREE.Group(), p = pole({ h, ground: true, tall: false, W: +W.toFixed(3), H: +H.toFixed(3), kind, finial: 'eagle', sink: butt }); for (const m of [...p.children]) g.add(m);
  const c = cloth({ kind, w: W, h: H, lod }); c.position.set(.012, h - .12, 0); g.add(c); g.name = 'weapon:standard'; g.userData = { kind: 'standard', length: h + .3, tip: new THREE.Vector3(0, h + .3, 0), base: new THREE.Vector3(0, h * .25, 0), shield: false, twoHanded: true, dangle: false, fire: false }; return g;
}
/** put the eagle standard into a man's hand: carry(actor.h) or carry(human, 'R', { kind: 'plusultra' }). It sits in the same grip as the plain banner_pole */
export function carry(human, side = 'R', o = {}) { const w = human.equip(side, 'banner_pole'), e = eagleStandard(o); w.clear(); for (const c of [...e.children]) w.add(c); Object.assign(w.userData, { length: e.userData.length, tip: e.userData.tip }); return w; }

// ---------------------------------------------------------------- node tools/shot.mjs --demo world/standards --page "set=row|one|carried&kind=maria&wind=1"
export async function demo(G, q) {
  const { put } = await import('./props_kit.js'), sc = G.scene; G.sky.set({ time: +(q.get('time') || 9), cloud: .4 }); G.player = null; const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-PI / 2), mat({ color: '#8d8266' })); g.receiveShadow = true; sc.add(g);
  const at = (o, x, z, r = 0) => put(null, o, x, z, r, 0), set = q.get('set') || 'row', w = q.get('wind'); if (w != null) { const f = () => { U.wind.value.set(+w, +w * .3); requestAnimationFrame(f); }; f(); }
  if (set === 'row') { at(banner({ kind: 'imperial', finial: 'eagle' }), -4.6, -.2); at(banner({ kind: 'burgundy' }), -2.5, .3); at(banner({ kind: 'castile' }), .2, -.1); at(banner({ kind: 'plusultra' }), 2.1, .2); at(banner({ kind: 'maria' }), 5, 0); }
  if (set === 'old') ['santiago', 'pizarro', 'chile', 'inca'].forEach((k, i) => at(banner({ kind: k }), i * 2.4 - 4, 0));
  if (set === 'far') for (let i = 0; i < 12; i++) at(banner({ kind: KINDS[i % 5] }), i * 3 - 16, -12 - i * 9);
  if (set === 'one') at(banner({ kind: q.get('kind') || 'maria', hang: q.get('hang') === '1', h: 3.2 }), q.get('kind') === 'maria' || !q.get('kind') || q.get('hang') ? 0 : -.8, 0);
  if (set === 'carried') { const { createHuman } = await import('../chars/human.js'), { CAST } = await import('../chars/cast.js'), m = createHuman({ ...(CAST[q.get('cast') || 'soto']?.human || {}), seed: 7 }); sc.add(m.root); m.root.rotation.y = .3; carry(m, 'R', { kind: q.get('kind') || 'imperial' }); m.anim.setStance(q.get('stance') || 'relaxed'); G.demoTick = dt => m.update(dt); for (let i = 0; i < 60; i++) m.update(1 / 60); G.demoHumans = [m]; }
  await standardsReady(); G.camera.fov = 40; G.camera.position.set(0, 2.2, 10); G.camera.lookAt(0, 2.4, 0); G.camera.updateProjectionMatrix();
}
