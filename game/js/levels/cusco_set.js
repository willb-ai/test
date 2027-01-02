// cusco level: what the level adds to the city set (world/hero_cusco.js): the camp in the notch, the burning terraces, the company's tents on the sand,
// the market on Kusipata, the weavers' lane, the feather store, the post. Owner: level cusco. Static things are built once in build(L).
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import * as inca from '../world/inca.js';
import * as props from '../world/props.js';
import { U } from '../render/materials.js';
import { groundH, axisY } from '../world/hero_cusco.js';
import { northCarve } from '../world/hero_cusco_plan.js';
const put = (L, o, x, z, ry = 0, y) => { try { return props.put(L, o, x, z, ry, y ?? groundH(x, z)); } catch (e) { console.warn('cusco set', e.message); return null; } };
const make = (f, ...a) => { try { return f(...a); } catch (e) { console.warn('cusco set', e.message); return null; } };
const sub = (L, name) => { const g = new THREE.Group(); g.name = name; L.group.add(g); return { group: g, add(o, x, y, z, ry) { o.position.set(x, y, z); if (ry != null) o.rotation.y = ry; g.add(o); return o; } }; };

/** standing fire along lines on the ground: [{p:[[x,y,z],...], h}]. Three thin sheets a line, torn by the wind; one draw call */
export function fireLines(lines) {
  const P = [], A = [], I = []; for (const l of lines) for (let k = 0; k < 3; k++) { let s = k * 7.3 + l.p[0][0] * .37, px, pz; const o = (k - 1) * .5; l.p.forEach((q, i) => { const n = l.p[Math.min(i + 1, l.p.length - 1)], m = l.p[Math.max(i - 1, 0)], dx = n[0] - m[0], dz = n[2] - m[2], d = Math.hypot(dx, dz) || 1, x = q[0] - dz / d * o, z = q[2] + dx / d * o; if (i) s += Math.hypot(x - px, z - pz); px = x; pz = z; const e = Math.min(1, Math.min(i, l.p.length - 1 - i) / 2), b = P.length / 3; for (const y of [0, 1]) { P.push(x, q[1] - .1 + y * l.h * (k === 1 ? 1.6 : 1.25), z); A.push(s, y, e, k); } if (i) I.push(b - 2, b, b - 1, b, b + 1, b - 1); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uNoise: U.noise, uTime: U.time }, vertexShader: 'attribute vec4 aF; varying vec4 vF; void main(){ vF=aF; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec4 vF; void main(){ float x=vF.x, y=vF.y, t=uTime; vec2 w=texture2D(uNoise,vec2(x*.045+vF.w*.3,y*.10-t*.16)).rg-.5; float tall=.30+.95*texture2D(uNoise,vec2(x*.031+vF.w*.21,t*.035)).r; float a=texture2D(uNoise,vec2(x*.085+w.x*.5,y*.16-t*.46)+vF.w*.17).r, b=texture2D(uNoise,vec2(x*.24+w.y*.6,y*.42-t*.95)).g, c=texture2D(uNoise,vec2(x*.62-w.x,y*.95-t*1.7)).r; float n=a*.52+b*.33+c*.2; float d=n*1.55*tall-y*.98+.02; d*=smoothstep(0.,1.,vF.z+n*.3); float e=smoothstep(.0,.20,d), h=smoothstep(.20,.55,d), k=smoothstep(.55,.95,d); vec3 col=vec3(.95,.17,.018)*e+vec3(.85,.47,.05)*h+vec3(.5,.5,.22)*k; col*=.35+.65*smoothstep(.0,.3,y); gl_FragColor=vec4(col*.66,1.); }` }));
  m.renderOrder = 3; m.name = 'fire lines'; return m;
}
/** the road north of the pass: the night camp, then terrace lips, maize and three houses alight. Returns the group (hidden once the city is entered). */
export function buildNorth(L) {
  const N = sub(L, 'cusco north'), R = rng(41), fl = [], seg = (x, z, n) => { const t = (R() - .5) * .9; return Array.from({ length: Math.ceil(n) + 1 }, (_, i) => { const a = x + (i - n / 2) * Math.cos(t), b = z + (i - n / 2) * Math.sin(t) + Math.sin(i * .9 + x) * .35; return [a, groundH(a, b), b]; }); };
  // the camp in the notch, both sides of the paved road
  for (const [x, z, ry, c] of [[-22, -496, .4, '#b8232c'], [-26, -484, -.3, '#d8c9a4'], [-50, -492, 2.2, '#d8c9a4'], [-52, -480, 1.4, '#2f4f8a']]) { const t = make(props.tent_spanish, { c, flag: c === '#b8232c' }); t && put(N, t, x, z, ry); }
  const cf = make(props.campfire); cf && put(N, cf, -30, -488, 0); const cr = make(props.cross, { h: 4.2 }); cr && put(N, cr, -47, -497, .5);
  const hp = make(props.hitching_post); hp && put(N, hp, -20, -476, 1.2); const rk = make(props.weapon_rack); rk && put(N, rk, -25, -491, 1.9); const bn = make(props.banner, { kind: 'burgundy', h: 5 }); bn && put(N, bn, -27, -497.5, 0);
  for (let i = 0; i < 5; i++) { const o = make(i % 2 ? props.crate : props.barrel); o && put(N, o, -24.5 + R() * 3.5, -499.5 + R() * 2, R() * 3); }
  // terrace lips across the fall of the ground: fieldstone, a man's chest high, maize behind each
  const lips = [[-96, -424, 26], [-36, -426, 22], [-106, -402, 24], [-42, -400, 26], [-118, -378, 22], [-54, -376, 30], [-24, -446, 18], [-84, -446, 20]];
  for (const [x, z, len] of lips) { const w = make(inca.wall, { len, h: 1.5, style: 'fieldstone' }); w && put(N, w, x, z, (R() - .5) * .12); if (z > -440 && Math.abs(x + 66) > 34) for (let i = 0; i < 2; i++) fl.push({ h: 2.4 + R() * 1.6, p: seg(x + (R() - .5) * len * .5, z - 2 - R() * 6, 5 + R() * 5) }); }
  // three houses burning from the thatch down
  for (const [x, z, ry] of [[-40, -412, .5], [-96, -390, -2.2], [-46, -386, 2.6]]) { const h = make(inca.house, { w: 8, d: 5.4, h: 2.9, style: 'fieldstone' }); h && put(N, h, x, z, ry); }
  // far fires down the slope towards the city
  for (let i = 0; i < 9; i++) { const x = -150 + R() * 130, z = -350 + R() * 90; fl.push({ h: 3 + R() * 3, p: seg(x, z, 8 + R() * 14) }); if (i % 2) fl.push({ h: 2.5 + R() * 2, p: seg(x + 5, z + 5, 6 + R() * 8) }); }
  const f = make(fireLines, fl); if (f) { f.visible = false; L.group.add(f); N.flames = f; }
  // the rows they lit last: walls of fire along the terrace edges either side of the road (only while the crest is held)
  { const C = northCarve(), W = [], keep = [[-76, -391], [-81, -388], [-71, -387], [-93, -395], [-61, -381], [-47, -405], [-67, -402], [-78, -390]], roadX = z => { let b = 0, d = 1e9; for (let x = -130; x < -10; x += 1) { const q = C.dist(x, z); if (q < d) { d = q; b = x; } } return b; };
    for (const [z, side, from, n, k] of [[-423, 1, 12, 20, 1], [-419, -1, 13, 24, 1.15], [-411, 1, 15, 12, 1.1], [-408, -1, 17, 22, 1.3], [-397, 1, 12, 22, 1.2], [-395, -1, 30, 14, 1.3], [-384, -1, 20, 26, 1.35], [-377, 1, 10, 26, 1.35], [-366, -1, 6, 40, 1.5]]) { const rx = roadX(z); let run = []; const flush = () => { if (run.length > 3) W.push({ h: 3.1 * k, p: run }); run = []; }; for (let i = 0; i < n; i++) { const x = rx + side * (from + i * 1.15), q = z + Math.sin(i * .5 + z) * .9 + Math.sin(i * 1.7) * .25; if (C.dist(x, q) < 5 || keep.some(e => Math.hypot(e[0] - x, e[1] - q) < 4)) { flush(); continue; } run.push([x, groundH(x, q), q]); } flush(); }
    const w = make(fireLines, W); if (w) { w.visible = false; L.group.add(w); N.walls = w; } }
  try { G.flora.scatter('maize', { count: 400, area: { x0: -125, z0: -452, x1: -16, z1: -368 }, seed: 5, mask: (x, z) => { if (z > -392 && x > -70 && x < -46) return 0; for (const [lx, lz, len] of lips) if (Math.abs(x - lx) < len / 2 && z < lz - .8 && z > lz - 10) return 1; return 0; } }); } catch (e) { console.warn('maize', e.message); }
  N.fires = fl; return N;
}

/** the company's camp on the sand of the square: "the men sleep in tents in the plaza for a month, horses ready" */
export function buildCamp(L) {
  const K = sub(L, 'cusco camp'), R = rng(9);
  [[40, -43, 0, '#d8c9a4'], [47, -42, .3, '#b8232c'], [54, -43, -.2, '#d8c9a4'], [43, -36, 2.8, '#2f4f8a'], [51, -35, 3.3, '#d8c9a4']].forEach(([x, z, ry, c], i) => { const t = make(props.tent_spanish, { c, flag: i === 1 }); t && put(K, t, x, z, ry, .02); });
  const cf = make(props.campfire); cf && put(K, cf, 47, -38.5, 0, .02); for (const [x, z, ry] of [[56, -37, 1.57], [37, -39, -1.2]]) { const o = make(props.hitching_post); o && put(K, o, x, z, ry, .02); }
  const rk = make(props.weapon_rack); rk && put(K, rk, 44.5, -39.6, .4, .02); const bn = make(props.banner, { kind: 'burgundy', h: 5.5 }); bn && put(K, bn, 47.5, -45, 0, .02);
  for (let i = 0; i < 6; i++) { const o = make([props.crate, props.barrel, props.sack][i % 3]); o && put(K, o, 49 + R() * 5, -40 + R() * 3, R() * 3, .02); }
  return K.group;
}

/** the working city: market on Kusipata, looms in the weavers' lane, the khipu keeper's corner, jars at the fountains. Always there. */
export function buildLife(L) {
  const K = sub(L, 'cusco life'), R = rng(23), dyes = ['#b3124f', '#0c8f93', '#d98a12', '#6a2450', '#1f6fb8'];
  // Kusipata: the market of the four quarters, in two rows under cloth
  for (let i = 0; i < 9; i++) { const o = make(props.market_stall, { c: dyes[i % 5], goods: 'food' }); o && put(K, o, -92 - (i % 5) * 7.5 + (i > 4 ? 3 : 0), i > 4 ? 18 : 10, i > 4 ? Math.PI : 0, -.38); }
  for (let i = 0; i < 26; i++) { const o = make(i % 3 ? props.pot_aribalo : props.basket, i % 3 ? { h: .6 + R() * .5, c: ['#b8452a', '#8a2a1c', '#d8b070'][i % 3] } : { fill: 'maize' }); o && put(K, o, -88 - R() * 36, 6 + R() * 16, R() * 3, -.38); }
  for (const [x, z] of [[-122, 4], [-124.5, 6.5]]) { const o = make(props.khipu_rack, { w: 2.2 }); o && put(K, o, x, z, 1.1, -.38); }
  const rg = make(props.rug, { w: 3.4, d: 2.4 }); rg && put(K, rg, -120.5, 7.5, 1.1, -.36);
  // the weavers' lane (x = 78): backstrap looms tied to the pegs of the wall, every cloth different
  for (const z of [64, 73, 86, 95, 104]) { const o = make(props.loom); o && put(K, o, 76.6, z, Math.PI / 2, axisY(z) + .03); }
  // jars left by the runnel of the Sun's street, and a stack at the temple forecourt
  for (const z of [70, 92, 131, 158]) { const o = make(props.pot_aribalo, { h: .8, c: '#8a2a1c' }); o && put(K, o, 18.5 + (z % 2) * 3, z, 0, axisY(z) + .03); }
  return K.group;
}

/** the store of dried birds in the court of the chosen women: one room, one door to the west. Returns {x,z,door,inside} */
export function buildStore(L) {
  const K = sub(L, 'cusco feather store'), x = 50, z = 88, y = groundH(x, z) - .05, h = make(inca.house, { w: 15, d: 8.4, h: 3.6, style: 'ashlar', niches: true }); h && put(K, h, x, z, -Math.PI / 2, y);
  // the birds: hung by the feet from cords in rows, thousands; magenta, turquoise, saffron, green. One instanced mesh.
  const n = 900, g = new THREE.ConeGeometry(.055, .3, 5), m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#ffffff' }), n), R = rng(77), q = new THREE.Object3D(), c = new THREE.Color(), cols = ['#d4145a', '#12a5b8', '#ffb81c', '#2f9a4a', '#e0122c', '#3a56c8', '#f2e6c8'];
  for (let i = 0; i < n; i++) { const row = i % 12, u = Math.floor(i / 12) / (n / 12), side = row < 6 ? -1 : 1, pz = z - 6.6 + u * 13.2, gap = side < 0 && Math.abs(pz - z) < 1.5; q.position.set(x + side * (1.25 + (row % 6) * .42), y + 1.15 + ((i * 7) % 5) * .42 + R() * .1, pz); q.rotation.set(Math.PI + (R() - .5) * .3, R() * 6.28, (R() - .5) * .3); q.scale.setScalar(gap ? 0 : .8 + R() * .7); q.updateMatrix(); m.setMatrixAt(i, q.matrix); m.setColorAt(i, c.set(cols[(row + Math.floor(u * 40)) % cols.length]).multiplyScalar(.55 + R() * .5)); }
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; K.group.add(m);
  L.state.storeGroup = K.group; return { x, z, y, door: { x: x - 4.2 - .6, y, z }, out: { x: x - 8.5, y: groundH(x - 8.5, z) + .05, z }, inside: { x: x - .4, y: y + .06, z }, seat: { x, y: y + .06, z: z - 3.6 } };
}

/** the post set up in the square for the act of foundation, on three steps (props.gibbet), and a table for the notary */
export function buildPost(L) {
  const K = sub(L, 'cusco post'), g = make(props.gibbet, { ropes: 0 }); if (g) { g.position.set(8, .02, 30); K.group.add(g); } const t = make(props.table, { w: 1.6, cloth: true }); if (t) { t.position.set(4.6, .02, 31.5); t.rotation.y = .5; K.group.add(t); } K.group.visible = false; return K.group;
}
