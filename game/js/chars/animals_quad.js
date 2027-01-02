// Four-legged locomotion: real footfall orders, planted hooves (no sliding), 3-segment leg IK with coupled joints, back flexion,
// springy mane/tail/ears, ground-following, one-shot clips and idle life. Shared by every quadruped.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, damp, dampAngle, wrapPi, rng } from '../core/ctx.js';
import { mat } from '../render/materials.js';
import { horseMaterial } from './animals_mat.js';
import { shadowProxy } from './body/human.js';
import { makeRig } from './animals_sculpt.js';
const PI2 = Math.PI * 2, frac = x => x - Math.floor(x), sin = Math.sin, cos = Math.cos, bell = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
// order: LF RF LH RH. ph = when each hoof lands within the stride
export const GAITS = {
  walk: { v: 1.6, stride: 1.75, duty: .62, ph: [.25, .75, 0, .5], lift: .1, foldF: .75, foldH: .25, bob: .014, bobN: 2, bobP: .12, pit: .012, pitP: .2, flex: .02, nod: .07, nk: .12, hd: .06, hop: 0 },
  trot: { v: 3.8, stride: 2.6, duty: .42, ph: [.5, 0, 0, .5], lift: .2, foldF: 1.35, foldH: .55, bob: .05, bobN: 2, bobP: .21, pit: .008, pitP: 0, flex: .02, nod: .015, nk: -.05, hd: .14, hop: .03 },
  pace: { v: 3.2, stride: 2.0, duty: .44, ph: [.08, .58, 0, .5], lift: .14, foldF: 1.1, foldH: .4, bob: .03, bobN: 2, bobP: .24, pit: .01, pitP: 0, flex: .02, nod: .03, nk: -.02, hd: .04, hop: .02, roll: .05 },
  canter: { v: 6.6, stride: 3.9, duty: .36, ph: [.3, .54, 0, .3], lift: .24, foldF: 1.5, foldH: .7, bob: .075, bobN: 1, bobP: .45, pit: .1, pitP: .06, flex: .14, nod: .09, nk: .08, hd: .1, hop: .04 },
  gallop: { v: 12, stride: 5.6, duty: .25, ph: [.36, .5, 0, .13], lift: .3, foldF: 1.75, foldH: 1.0, bob: .07, bobN: 1, bobP: .36, pit: .09, pitP: .05, flex: .3, nod: .12, nk: .4, hd: -.22, hop: .05 },
  // bounding runners (cats, dogs, foxes): huge spine
  bound: { v: 10, stride: 4.2, duty: .22, ph: [.48, .58, 0, .09], lift: .3, foldF: 1.6, foldH: 1.0, bob: .07, bobN: 1, bobP: .3, pit: .12, pitP: .1, flex: .5, nod: .1, nk: .2, hd: -.12, hop: .05 },
  hop: { v: 2.4, stride: .9, duty: .3, ph: [.42, .46, 0, .03], lift: .3, foldF: 1.2, foldH: 1.0, bob: .1, bobN: 1, bobP: .2, pit: .2, pitP: .02, flex: .4, nod: .1, nk: 0, hd: 0, hop: .1 },
};
const NUM = ['v', 'stride', 'duty', 'lift', 'foldF', 'foldH', 'bob', 'pit', 'flex', 'nod', 'nk', 'hd', 'hop'];
const KEYS = ['dx', 'dy', 'dz', 'pitch', 'roll', 'pel', 'che', 'nkY', 'hd', 'hdY', 'hdZ', 'jaw', 'ear', 'earY', 'shake', 'flow', 'tail', 'still', 'lid'];
let FLASH = null;

/** one procedural clip: (t 0..dur, P pose, e envelope, q creature) */
const C = {
  neigh: { dur: 1.7, hit: .3, fn(t, P, e, q) { const k = bell(t, 0, .35, 1.2, 1.7), tr = sin(t * 46) * .05 * k; P.nk[0] -= .3 * k; P.nk[1] -= .18 * k; P.hd -= .62 * k - tr; P.jaw += (.36 + sin(t * 30) * .07) * k; P.hdZ += sin(t * 17) * .05 * k; P.pitch -= .05 * k; P.ear -= .5 * k; P.tail += .5 * k; P.legs[0].add(e, k * .12 * (1 + sin(t * 9)), k * .1); } },
  snort: { dur: 1.1, hit: .35, fn(t, P, e, q) { const k = bell(t, 0, .2, .3, .55), u = bell(t, .45, .65, .8, 1.1); P.nk[0] += .16 * k - .14 * u; P.nk[2] += .12 * k; P.hd += .3 * k - .22 * u; P.jaw += .1 * u + .05 * k; P.hdY += sin(t * 24) * .05 * (k + u); if (t > .34 && !q._puff) { q._puff = 1; q.breath(1); } }, start(q) { q._puff = 0; } },
  rear: { dur: 2.3, hit: .7, fn(t, P, e, q) {
    const k = bell(t, .08, .62, 1.35, 2.1), crouch = bell(t, 0, .12, .16, .4), a = -.98 * k; P.pitch += a + .05 * crouch; q.pivotHind(P, a); P.dy -= (.13 * k + .1 * crouch) * q.u; P.dz -= .1 * k * q.u; P.pel += .2 * k; P.che -= .1 * k; P.nk[0] += .22 * k; P.nk[1] += .12 * k; P.hd += .18 * k + sin(t * 7) * .08 * k; P.jaw += .3 * bell(t, .5, .7, 1.2, 1.5); P.ear += .6 * k; P.tail += .5 * k; P.flow += k * 1.2;
    for (const i of [0, 1]) { const s = sin(t * 9.5 + i * 2.4); P.legs[i].body(k, -(.62 + .14 * s) * q.lf, (.34 + .2 * s) * q.lf, 1.35 - .5 * s); } for (const i of [2, 3]) P.legs[i].add(k, 0, (i - 2.5) * .22 * q.u); } },
  halt: { dur: 1.35, hit: .2, fn(t, P, e, q) {
    const k = bell(t, 0, .16, .6, 1.35), a = -.24 * k; P.pitch += a; q.pivotHind(P, a); P.dy -= .17 * k * q.u; P.pel -= .34 * k; P.nk[0] -= .22 * k; P.nk[1] -= .1 * k; P.hd += .42 * k - .25 * bell(t, .7, .9, 1, 1.3); P.jaw += .16 * k; P.ear += .5 * k; P.tail += .3 * k; P.flow -= .7 * bell(t, .05, .2, .3, .7);
    P.legs[0].add(k, 0, .32 * q.u, -.2); P.legs[1].add(k, 0, .2 * q.u, -.2); P.legs[2].add(k, 0, .42 * q.u); P.legs[3].add(k, 0, .32 * q.u); if (t < .5 && (q._sk = (q._sk || 0) + q.dt) > .07) { q._sk = 0; q.puff(2 + (Math.random() * 2 | 0), 3); q.puff(0, 2); } } },
  paw: { dur: 1.5, hit: .5, fn(t, P, e, q) { const s = frac(t / .5), k = bell(t, 0, .12, 1.35, 1.5), up = sin(Math.min(1, s * 1.6) * Math.PI); P.legs[1].add(k, .2 * q.u * up, lerp(.1, .42, sin(s * Math.PI)) * q.u * (s < .5 ? 1 : 1) - .1 * q.u, 0, .7 * up); P.nk[0] += .22 * k; P.hd += .1 * k + up * .05; P.dz -= .03 * k; if (s > .62 && s < .7) q.puff(1, 1); } },
  kick: { dur: .95, hit: .38, fn(t, P, e, q) { const k = bell(t, .05, .28, .48, .9), a = .42 * k; P.pitch += a; q.pivotFore(P, a); P.nk[0] += .3 * k; P.hd -= .1 * k; P.ear += k; const x = bell(t, .24, .38, .46, .7); for (const i of [2, 3]) P.legs[i].body(k, -lerp(.45, .25, x) * q.lh, -lerp(.15, .92, x) * q.lh, 1.1 * (1 - x)); P.tail += k; } },
  buck: { dur: 1.4, hit: .4, fn(t, P, e, q) { C.kick.fn(t * .95 / 1.4, P, e, q); P.dy += .12 * sin(clamp(t / 1.2) * Math.PI) * q.u; P.roll += sin(t * 9) * .1; } },
  hit: { dur: .6, hit: .05, fn(t, P, e, q) { const k = bell(t, 0, .07, .12, .6); P.nk[0] -= .28 * k; P.hd -= .25 * k; P.nkY += .25 * k * q.sideSign; P.roll += .07 * k * q.sideSign; P.dy -= .07 * k * q.u; P.dz -= .1 * k * q.u; P.jaw += .25 * k; P.ear += k; P.tail += .3 * k; } },
  startle: { dur: .9, hit: .1, fn(t, P, e, q) { const k = bell(t, 0, .12, .3, .9); P.dy -= .1 * k * q.u; P.dz -= .2 * k * q.u; P.pitch -= .08 * k; P.nk[0] -= .3 * k; P.hd += .1 * k; P.ear -= .5 * k; P.tail += .4 * k; for (const i of [0, 1]) P.legs[i].add(k, 0, .12 * q.u); } },
  shake: { dur: 1.3, hit: .4, fn(t, P, e, q) { const k = bell(t, 0, .2, .9, 1.3), s = sin(t * 30) * k; P.nkY += s * .09; P.hdZ += s * .26; P.nk[0] += .14 * k; P.hd += .1 * k; P.roll += s * .012; P.shake += s; P.earY += s * .8; } },
  nod: { dur: .9, hit: .3, fn(t, P, e) { const k = bell(t, 0, .1, .7, .9); P.nk[1] += sin(t * 14) * .1 * k; P.hd += sin(t * 14 + .5) * .14 * k; } },
  graze: { dur: 6, loop: true, fn(t, P, e, q) { const g = q.def.graze; for (let i = 0; i < 3; i++) P.nk[i] += g[i] * e; P.hd += (g[3] + sin(t * 2.1) * .05) * e; P.jaw += Math.max(0, sin(t * 7.5)) * .14 * e; P.nkY += sin(t * .8) * .12 * e; P.pitch += (g[4] || 0) * e; P.dy -= (g[5] || 0) * e; P.legs[0].add(e, 0, .1 * q.u); P.legs[1].add(e, 0, -.06 * q.u); } },
  sit: { dur: 4, loop: true, fn(t, P, e, q) { const s = q.def.sit || { a: -.62, dy: -.1, hz: .32 }, a = s.a * e; P.pitch += a; q.pivotFore(P, a); P.dy += s.dy * e * q.u; P.nk[0] += -a * .55; P.hd += -a * .35; P.tail += .9 * e; for (const i of [2, 3]) P.legs[i].add(e, 0, s.hz * q.u); } },
  stand: { dur: 3.2, hit: .8, fn(t, P, e, q) { const k = bell(t, 0, .7, 2.5, 3.2), a = -1.2 * k; P.pitch += a; q.pivotHind(P, a); P.dy -= .02 * k; P.dz += .12 * k * q.u; P.pel += .35 * k; P.nk[0] += .5 * k; P.nk[1] += .25 * k; P.hd += .45 * k; P.hdY += sin(t * 2.4) * .35 * k; P.jaw += .25 * bell(t, .9, 1.1, 1.7, 2); for (const i of [0, 1]) P.legs[i].body(k, -.62 * q.lf, (.42 + .1 * sin(t * 5 + i * 2)) * q.lf, .9); for (const i of [2, 3]) P.legs[i].add(k, 0, .1 * q.u); } },
  lie: { dur: 5, loop: true, fn(t, P, e, q) { P.dy -= (q.def.lie ?? .62) * q.u * e; P.pitch += .02 * e; P.nk[0] += .05 * e; for (const i of [0, 1]) P.legs[i].body(e, -(q.def.soft ? .12 : .2) * q.lf, (q.def.soft ? .42 : .1) * q.lf, q.def.soft ? 2.3 : 2.7); for (const i of [2, 3]) P.legs[i].body(e, -(q.def.soft ? .14 : .3) * q.lh, (q.def.soft ? .34 : .2) * q.lh, .3); P.tail += .5 * e; } },
  bark: { dur: .75, hit: .12, fn(t, P, e, q) { const s = sin(clamp(frac(t / .36) * 1.7) * Math.PI), k = bell(t, 0, .05, .66, .75); P.jaw += .55 * s * k; P.hd -= .28 * s * k; P.nk[0] -= .1 * k + .08 * s; P.dy -= .02 * s * k; P.ear += .3 * k; } },
  call: { dur: 1.3, hit: .2, fn(t, P) { const k = bell(t, 0, .25, .95, 1.3); P.nk[0] -= .14 * k; P.hd -= .35 * k; P.jaw += (.2 + .05 * sin(t * 28)) * k; P.ear -= .2 * k; } },
  growl: { dur: 1.6, hit: .4, fn(t, P, e, q) { const k = bell(t, 0, .25, 1.2, 1.6); P.nk[0] += .28 * k; P.hd -= .2 * k; P.jaw += (.34 + .04 * sin(t * 40)) * k; P.ear += k; P.dy -= .07 * k * q.u; P.che += .06 * k; } },
  attack: { dur: .9, hit: .36, fn(t, P, e, q) { const c = bell(t, 0, .18, .24, .36), k = bell(t, .22, .36, .5, .9); P.dy -= .12 * c * q.u; P.dz += (-.12 * c + .5 * k) * q.u; P.dy += .14 * k * q.u; P.pitch += .08 * c - .26 * k; P.nk[0] += .2 * k; P.hd -= .25 * k; P.jaw += .7 * bell(t, .2, .3, .38, .46); P.ear += 1; for (const i of [0, 1]) P.legs[i].body(k, -.55 * q.lf, .62 * q.lf, .3); } },
  spit: { dur: 1, hit: .4, fn(t, P, e, q) { const c = bell(t, 0, .2, .3, .42), k = bell(t, .34, .44, .55, .9); P.nk[0] -= .25 * c - .3 * k; P.hd -= .5 * c - .1 * k; P.ear += 1 * (c + k); P.jaw += .4 * k; if (t > .4 && !q._puff) { q._puff = 1; q.fx('splash', q.mouth(), 3, .4); } }, start(q) { q._puff = 0; } },
  jump: { dur: 1.1, hit: .2, fn(t, P, e, q) { q.airPose(P, bell(t, .1, .3, .75, 1.05), t / 1.1); P.dy += .5 * q.u * sin(clamp((t - .12) / .85) * Math.PI); } },
  swim: { dur: 4, loop: true, fn(t, P, e, q) { P.pitch -= .2 * e; P.nk[0] += .32 * e; P.hd -= .36 * e; P.dy += sin(t * 2.4) * .03 * e; P.tail += .7 * e; for (let i = 0; i < 4; i++) { const a = t * 6 + (i === 0 || i === 3 ? 0 : Math.PI), L = i < 2 ? q.lf : q.lh; P.legs[i].body(e, -(.72 + .18 * sin(a)) * L, .34 * cos(a) * L, .9 + .5 * sin(a)); } } },
  death: { dur: 1.5, hit: .9, hold: true, fn(t, P, e, q) { const a = smooth(0, .5, t), r = smooth(.3, 1.15, t), b = sin(clamp((t - 1.1) / .35) * Math.PI) * .05; P.dy -= (lerp(0, .35, a) * (1 - r) + r * q.def.lieH) * q.u; P.pitch += .12 * a * (1 - r); P.roll += (r * 1.5 - b) * q.sideSign; P.nk[0] += .35 * a - .25 * r; P.nk[1] += .2 * r; P.hd += .1 * r; P.jaw += .14 * r; P.ear += r * .6; P.dx -= r * .25 * q.u * q.sideSign; P.still = r; for (let i = 0; i < 4; i++) { const L = i < 2 ? q.lf : q.lh; P.legs[i].body(a, -(.82 - .12 * r) * L, (i < 2 ? .3 : -.12 + .2 * (i - 2)) * L * r + (i & 1) * .14 * L * r, .5 + .2 * i * r); } } },
  sleep: { dur: 6, loop: true, fn(t, P, e, q) { C.lie.fn(t, P, e, q); const g = q.def.graze; P.nk[0] += g[0] * .55 * e; P.nk[1] += g[1] * .4 * e; P.hd += g[3] * .3 * e; P.lid += e; } },
};
const ALIAS = { death1: 'death', death2: 'death', death_kneel: 'death', knockdown: 'hit', stagger: 'hit', wounded: 'hit', roar: 'growl', eat: 'graze', drink: 'graze', dig: 'paw', rest: 'lie', pounce: 'attack', bite: 'attack', light1: 'attack', light2: 'attack', light3: 'attack', heavy: 'attack', stomp: 'rear', charge: 'snort', skid: 'halt', whinny: 'neigh', shy: 'startle', beg: 'stand', cheer: 'neigh', dodge_b: 'startle', bleat: 'call', hum: 'call' };
class LegPose { constructor() { this.reset(); } reset() { this.y = this.z = this.p = this.f = 0; this.b = this.by = this.bz = this.bf = 0; } add(e, y, z, p = 0, f = 0) { this.y += y * e; this.z += z * e; this.p += p * e; this.f += f * e; } body(w, y, z, f = 0) { if (w > this.b) { this.b = w; this.by = y; this.bz = z; this.bf = f; } } }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion();

export class Quad {
  constructor(def, spec = {}) {
    this.def = def; this.spec = spec; this.kind = def.kind; const R = makeRig(def.B); this.root = R.root; this.bones = R.bones; this.scale = (spec.scale || 1) * (def.size || 1); this.S = this.scale; if (this.scale !== 1) { this.inner = new THREE.Group(); this.inner.scale.setScalar(this.scale); for (const c of [...this.root.children]) this.inner.add(c); this.root.add(this.inner); this.root.updateMatrixWorld(true); R.skeleton.calculateInverses(); }
    const host = this.inner || this.root, mk = (g, m, shadow = true) => { const s = new THREE.SkinnedMesh(g, m); s.bind(R.skeleton, s.matrixWorld.copy(host.matrixWorld)); s.castShadow = shadow; s.receiveShadow = true; s.frustumCulled = true; s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, def.height * .5, 0), def.length * .95); s.computeBoundingSphere = () => { }; host.add(s); return s; };
    this.mesh = mk(def.geo[0], this.mat = def.mat ? def.mat() : horseMaterial(def.height / 1.62)); this.metals = []; if (def.gold) this.metals.push(mk(def.gold, mat({ color: '#c0923f', metal: 'gold', skinned: true, vertexColors: false }), false)); if (def.steel) this.metals.push(mk(def.steel, mat({ color: '#b4b6b8', metal: 'steel', skinned: true, vertexColors: false }), false));
    if (def.geo[1] && def.geo[1] !== def.geo[0]) { const m = this.shade = shadowProxy(def.geo[1]); m.bind(R.skeleton, m.matrixWorld.copy(host.matrixWorld)); m.boundingSphere = this.mesh.boundingSphere; m.computeBoundingSphere = () => { }; host.add(m); this.mesh.castShadow = false; } // the middle mesh throws the near one's shadow
    this.height = def.height * this.S; this.length = def.length * this.S; this.u = def.u; this.lod = 0;
    const B = def.B, d = (a, b) => [B[b][2] - B[a][2], B[b][3] - B[a][3]]; this.chain = [0, 1, 2, 3].map(i => { const s = i % 2 ? 'R' : 'L', f = i < 2, n = f ? ['scap', 'arm', 'fore', 'can', 'pas', 'hof'] : [null, 'fem', 'tib', 'hca', 'hpa', 'hho'], N = n.map(x => x && x + s); return { N, bn: N.map(x => x && this.bones[x]), par: f ? 'chest' : 'pelvis', off0: f ? d('chest', N[0]) : d('pelvis', N[1]), sc: f ? d(N[0], N[1]) : null, v: [d(N[1], N[2]), d(N[2], N[3]), d(N[3], N[4])], pas: d(N[4], N[5]), hy: B[N[5]][2], hz: B[N[5]][3], toe: f ? def.toeF : def.toeH, cf: f ? def.flexF : def.flexH, s: 0 }; });
    this.lf = Math.hypot(...[0, 1].map(k => this.chain[0].v.reduce((a, v) => a + v[k], 0))); this.lh = Math.hypot(...[0, 1].map(k => this.chain[2].v.reduce((a, v) => a + v[k], 0)));
    for (const c of this.chain) c.rest = Math.hypot(c.v[0][0] + c.v[1][0] + c.v[2][0], c.v[0][1] + c.v[1][1] + c.v[2][1]);
    this.bind = { body: [B.body[2], B.body[3]], pelvis: d('body', 'pelvis'), chest: d('body', 'chest') };
    this.seat = null; if (def.seat) { this.seat = new THREE.Object3D(); this.seat.name = 'seat'; this.seat.position.set(0, def.seat[0] - B.body[2], def.seat[1] - B.body[3]); this.bones.body.add(this.seat); this.reins = new THREE.Object3D(); this.reins.position.set(0, .26, .4); this.seat.add(this.reins); }
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, def.muzzle[0] - B.head[2], def.muzzle[1] - B.head[3]); this.bones.head.add(this.muzzle); this.headObj = this.bones.head; this.held = { R: null, L: null };
    const nT = Object.keys(B).filter(n => /^tail\d/.test(n)).length, man = Object.keys(B).filter(n => /^mane/.test(n)); this.tail = Array.from({ length: nT }, (_, i) => ({ b: this.bones['tail' + (i + 1)], x: 0, y: 0, vx: 0, vy: 0 })); this.mane = man.map((n, i) => ({ b: this.bones[n], x: 0, z: 0, vx: 0, vz: 0, side: n.endsWith('R') ? -1 : n.endsWith('L') ? 1 : 0, i }));
    this.rnd = rng(Math.floor((spec.seed ?? Math.random() * 1000) * 7919) + 17); this._r = this.rnd();
    this.phase = this.rnd(); this.g = { ...def.gaits[0], ph: [...def.gaits[0].ph] }; this.gi = 0; this.sp = 0; this.inSpeed = 0; this.inTurn = 0; this.grounded = true; this.turn = 0; this.mv = 0; this.clips = []; this.t = this.rnd() * 20; this.ears = [{ a: 0, t: 1, g: 0 }, { a: 0, t: 2, g: 0 }]; this.blinkT = 2; this.swT = 1; this.idleT = 3 + this.rnd() * 6; this.hipRest = 1; this.hipT = 5; this.air = 0; this.slope = 0; this.lift = 0; this.sideSign = this.rnd() > .5 ? 1 : -1; this.dt = .016; this.dead = false; this.vy = 0; this.acc = 0; this.lx = this.ly = 0;
    this.P = { nk: [0, 0, 0], legs: [0, 1, 2, 3].map(() => new LegPose()) }; this.X = { nk: [0, 0, 0], legs: [0, 1, 2, 3].map(() => new LegPose()) }; this.stance = [1, 1, 1, 1]; this.dust = spec.dust ?? def.dust ?? false; this.calm = !!spec.calm;
    const self = this; this.anim = { setLocomotion(s, turn = 0, grounded = true) { self.inSpeed = s; self.inTurn = turn || 0; self.grounded = grounded !== false; }, play: (n, o) => self.play(n, o), stop(f = .2) { self.stopClips(f); }, setStance(s) { s === 'sit' || s === 'lie' || s === 'graze' ? self.play(s, { loop: true }) : self.stopClips(.3); }, lookAt(t) { self.look = t || null; }, aim() { }, update() { }, get busy() { return self.clips.some(c => !c.loop && !c.out); }, get current() { return self.clips.at(-1)?.name || null; } };
    this.update(.0001);
  }
  play(name, { fade = .12, speed = 1, loop, hold, silent = false } = {}) {
    name = C[name] ? name : ALIAS[name]; if (!name) return { dur: .01, hit: 0, done: Promise.resolve() }; const d = C[name], k = { name, d, t: 0, speed, loop: loop ?? d.loop, hold: hold ?? d.hold, fade, e: 0, out: false }; for (const c of this.clips) if (!c.out) this.endClip(c);
    k.done = new Promise(r => { k.res = r; }); if (name === 'death') this.dead = true; else this.dead = false; d.start?.(this); this.clips.push(k); const v = this.def.voice || {}; if (!silent && v[name]) this.sfx(v[name]); return { dur: d.dur / speed, hit: (d.hit || 0) / speed, done: k.done, stop: () => this.endClip(k) };
  }
  endClip(c, f) { if (c.out) return; c.out = true; if (f) c.fade = f; c.res?.(); }
  stopClips(f) { for (const c of this.clips) this.endClip(c, Math.max(f, .15)); this.dead = false; }
  sfx(id, vol = 1) { G.audio?.sfx?.(id, { pos: this.root.getWorldPosition(new THREE.Vector3()), vol }); }
  fx(kind, pos, n, up = 0) { if (this.spec.noFx || !G.fx?.burst) return; if (G.camera && G.camera.position.distanceToSquared(pos) > 2500) return; G.fx.burst(kind, pos, { n, dir: V2.set(0, up, 0).clone() }); }
  mouth(o = new THREE.Vector3()) { return this.muzzle.getWorldPosition(o); }
  breath(n = 1) { const p = this.mouth(); this.fx('smoke', p, 2 * n, .2); if (this.onBreath) this.onBreath(p); }
  puff(i, n) { const c = this.chain[i]; this.fx('dust', c.bn[5].getWorldPosition(new THREE.Vector3()), n, .4); }
  pivotHind(P, a) { const v = this.bind.pelvis; P.dy += v[0] - (v[0] * cos(a) - v[1] * sin(a)); P.dz += v[1] - (v[0] * sin(a) + v[1] * cos(a)); }
  pivotFore(P, a) { const v = [this.bind.chest[0] * .5, this.def.B.scapL[3] - this.bind.body[1]]; P.dy += v[0] - (v[0] * cos(a) - v[1] * sin(a)); P.dz += v[1] - (v[0] * sin(a) + v[1] * cos(a)); }
  airPose(P, k, s) { P.pitch += lerp(-.3, .25, clamp(s)) * k; P.pel -= .1 * k; P.nk[0] += .25 * k; P.hd -= .2 * k; P.tail += .5 * k; P.flow += .5 * k; const x = smooth(.35, .9, s); for (const i of [0, 1]) P.legs[i].body(k, -lerp(.5, .9, x) * this.lf, lerp(.42, .3, x) * this.lf + i * .05, lerp(1.9, .1, x)); for (const i of [2, 3]) P.legs[i].body(k, -lerp(.85, .6, x) * this.lh, lerp(-.55, .1, x) * this.lh, lerp(.2, 1, x)); }
  // ---- contract odds and ends so Actors can wear an animal
  equip() { return null; } setHat() { } expression(n) { this.mood = n; } setVisible(b) { this.root.visible = b; } headPos(o = new THREE.Vector3()) { return this.bones.head.getWorldPosition(o); } setAuto() { }
  flash(c = '#ffffff') { this.flashT = .09; this.mesh.material = (FLASH ||= {})[c] ||= mat({ color: c, emissive: c, emissiveIntensity: .7, skinned: true }); }
  dispose() { if (this.rider) this.carry(null); this.disposed = true; this.root.parent?.remove(this.root); this.mesh.skeleton.dispose(); }
  update(dt) {
    if (this.disposed) return; if (this.flashT > 0 && (this.flashT -= dt) <= 0) this.mesh.material = this.mat;
    let dist = 0; if (G.camera) dist = G.camera.position.distanceTo(this.root.parent === G.scene || !this.root.parent ? this.root.position : this.root.getWorldPosition(V1)) / this.S; this.acc += dt; this.camDist = dist; if (dist > 70 && (this._sk2 = (this._sk2 || 0) + 1) % (dist > 160 ? 5 : 2)) return; dt = Math.min(.1, this.acc); this.acc = 0; if (dt <= 0) return; this.dt = dt; this.t += dt;
    const l1 = G.quality === 0 ? 11 : G.quality === 1 ? 17 : 26, lod = dist > l1 * 2.6 ? 2 : dist > l1 ? 1 : 0; if (lod !== this.lod) { this.lod = lod; this.mesh.geometry = this.def.geo[lod] || this.def.geo.at(-1); for (const m of this.metals) m.visible = !lod; if (this.shade) { this.shade.visible = !lod; this.mesh.castShadow = !!lod; } }
    // ---- speed, turning, gait choice
    const D = this.def, t = this.t, yaw = this.root.rotation.y, x0 = this.root.position.x, z0 = this.root.position.z; if (this._yaw == null) { this._yaw = yaw; this._py = this.root.position.y; }
    const tr = clamp(wrapPi(yaw - this._yaw) / dt, -4, 4); this._yaw = yaw; this.turn = damp(this.turn, Math.abs(this.inTurn) > Math.abs(tr) ? clamp(this.inTurn, -3, 3) : tr, 7, dt); this.vy = damp(this.vy, clamp((this.root.position.y - this._py) / dt, -12, 12), 10, dt); this._py = this.root.position.y;
    const pv = this.sp; this.sp = damp(this.sp, this.inSpeed / this.S, 14, dt); const ac = (this.sp - pv) / dt; this.ax = damp(this.ax || 0, clamp(ac, -12, 12), 8, dt);
    const v = Math.abs(this.sp), dirn = this.sp < 0 ? -1 : 1, gs = D.gaits; let gi = this.gi; while (gi < gs.length - 1 && v > gs[gi].up) gi++; while (gi > 0 && v < gs[gi - 1].up * .86) gi--; this.gi = gi; const T = gs[gi], g = this.g, kg = 1 - Math.exp(-dt * 7); this.gait = v < .06 ? 'idle' : T.name;
    for (const n of NUM) g[n] += (T[n] - g[n]) * kg; g.bobN = T.bobN; g.bobP = T.bobP; g.pitP = T.pitP; g.roll = lerp(g.roll || 0, T.roll || 0, kg); for (let i = 0; i < 4; i++) g.ph[i] = frac(g.ph[i] + (frac(T.ph[i] - g.ph[i] + .5) - .5) * kg);
    const spin = Math.abs(this.turn) > .5 && v < .3 ? .6 : 0, mvT = Math.max(smooth(.04, .45, v), spin); this.mv = damp(this.mv, mvT, 8, dt); const mv = this.mv, freq = Math.max(spin ? 1.1 / Math.sqrt(this.u) : .5 / Math.sqrt(this.u) * .9, v / (g.stride * Math.sqrt(Math.max(.25, v / g.v)))); if (mv > .01) { const op = this.phase; this.phase = frac(this.phase + freq * dt * dirn); this.steps(op, v, g); } this.freq = freq;
    const S = v * g.duty / freq, ph = this.phase, e0 = mv * (this.air > .5 ? 1 - this.air : 1); this.air = damp(this.air, this.grounded ? 0 : 1, 12, dt);
    // ---- base pose
    const P = this.P; P.dx = P.dy = P.dz = P.pitch = P.roll = P.pel = P.che = P.nkY = P.hd = P.hdY = P.hdZ = P.jaw = P.ear = P.earY = P.shake = P.flow = P.tail = P.still = P.lid = 0; P.nk[0] = P.nk[1] = P.nk[2] = 0; for (const l of P.legs) l.reset();
    const br = sin(t * (1.5 + v * .25)) * .008, cb = cos(PI2 * g.bobN * (ph - g.bobP)), cp = cos(PI2 * (ph - g.pitP)), cf = cos(PI2 * (ph - .9));
    P.dy += (-g.bob * cb - g.hop * .5) * e0 * this.u - .015 * clamp(v / 12) * this.u; P.pitch += -g.pit * cp * e0; P.pel -= g.flex * cf * e0; P.che += g.flex * .4 * cf * e0; P.pitch += clamp(-this.ax * .006, -.05, .06);
    const nod = g.nod * (g.bobN === 2 ? cos(PI2 * 2 * (ph - .05)) : cos(PI2 * (ph - .42))) * e0; P.nk[0] += g.nk * mv + nod * .7 + g.pit * cp * e0 * .6; P.nk[1] += nod * .5; P.hd += g.hd * mv - nod * .9 - g.nk * .2 * mv; P.ear += clamp(v / 14) * .75; P.roll += clamp(-this.turn * v * .02, -.2, .2) + (g.roll || 0) * sin(PI2 * ph) * e0;
    P.nkY += clamp(this.turn * .22, -.5, .5); P.tail += clamp(v / 9) * (D.tailLift ?? .9); P.flow += clamp(v / 11);
    // ---- idle life
    const idle = (1 - mv) * (1 - this.air) * (this.dead ? 0 : 1); P.nk[0] += (sin(t * .7) * .022 + br) * idle; P.hd += sin(t * .9 + 1) * .03 * idle; P.hdY += (sin(t * .33) * .5 + sin(t * .87)) * .07 * idle; P.dy += br * .4 * idle; P.roll += sin(t * .41) * .008 * idle; if ((this.hipT -= dt) < 0) { this.hipT = 5 + this.rnd() * 7; this.hipRest = this.rnd() > .5 ? 3 : 2; } this.hipW = damp(this.hipW || 0, D.cock && idle > .9 && this.hipT < 99 ? 1 : 0, 2.5, dt); if (this.hipW > .02) { P.legs[this.hipRest].add(this.hipW, .02 * this.u, .07 * this.u, .5, .25); P.roll += (this.hipRest === 2 ? -.02 : .02) * this.hipW; }
    if (!this.calm && idle > .8 && !this.clips.length && (this.idleT -= dt) < 0) { this.idleT = 4 + this.rnd() * 8; const L = D.idles; if (L) this.play(L[this.rnd() * L.length | 0], { silent: this.rnd() > .35 || dist > 25 }); }
    if (this.look) { const p = this.look.pos || this.look.position || this.look; this.bones.neck1.getWorldPosition(V1); const dx = p.x - V1.x, dz = p.z - V1.z, a = clamp(wrapPi(Math.atan2(dx, dz) - yaw), -1.3, 1.3), up = clamp(Math.atan2((p.y || 0) + 1.3 - V1.y, Math.hypot(dx, dz)), -.6, .6); this.lx = damp(this.lx, a, 4, dt); this.ly = damp(this.ly, up, 4, dt); } else { this.lx = damp(this.lx, 0, 3, dt); this.ly = damp(this.ly, 0, 3, dt); } P.nkY += this.lx * .6; P.hdY += this.lx * .4; P.hd -= this.ly * .5;
    if (this.air > .02) this.airPose(P, this.air * .9, clamp(.5 - this.vy * .09));
    for (let i = this.clips.length - 1; i >= 0; i--) { const c = this.clips[i]; c.t += dt * c.speed; c.e = clamp(c.e + (c.out ? -dt : dt) / c.fade); if (!c.loop && !c.out && c.t >= c.d.dur) { if (c.hold) { c.t = c.d.dur; c.res?.(); } else this.endClip(c); } if (c.out && c.e <= 0) { this.clips.splice(i, 1); continue; } }
    for (const c of this.clips) { const X = this.X; for (const k of KEYS) X[k] = 0; X.nk[0] = X.nk[1] = X.nk[2] = 0; for (const l of X.legs) l.reset(); c.d.fn(c.loop ? c.t : Math.min(c.t, c.d.dur), X, 1, this); const e = c.e * c.e * (3 - 2 * c.e); for (const k of KEYS) P[k] += X[k] * e; for (let i = 0; i < 3; i++) P.nk[i] += X.nk[i] * e; for (let i = 0; i < 4; i++) { const l = X.legs[i], m = P.legs[i]; m.add(e, l.y, l.z, l.p, l.f); if (l.b > 0) m.body(l.b * e, l.by, l.bz, l.bf); } }
    // ---- ground following
    let sl = 0, lf = 0; if (this.grounded && this.spec.adapt !== false && G.world && dist < 60 && !this.noAdapt) { const sy = sin(yaw), cy = cos(yaw), zf = this.chain[0].hz * this.S, zb = this.chain[2].hz * this.S, y = this.root.position.y, hf = clamp(G.world.groundY(x0 + sy * zf, z0 + cy * zf, y + .35) - y, -.8, .8), hb = clamp(G.world.groundY(x0 + sy * zb, z0 + cy * zb, y + .35) - y, -.8, .8); sl = (hf - hb) / (zf - zb); lf = (hf - sl * zf) / this.S; } this.slope = damp(this.slope, sl, 9, dt); this.lift = damp(this.lift, lf, 12, dt); const gp = -Math.atan(this.slope) * .9; P.pitch += gp; P.dy += this.lift; P.nk[0] -= gp * .5;
    // ---- write trunk
    const b = this.bones, B = D.B, body = b.body, rb = body.userData.rest; body.position.set(P.dx, rb.y + P.dy, rb.z + P.dz); body.rotation.set(P.pitch, 0, P.roll); b.pelvis.rotation.set(P.pel, clamp(-this.turn * .06, -.15, .15), 0); b.chest.rotation.set(P.che, clamp(this.turn * .08, -.2, .2), 0);
    const n3 = b.neck3 ? 1 : 0; b.neck1.rotation.set(P.nk[0], P.nkY * .35, 0); b.neck2.rotation.set(P.nk[1] + (n3 ? 0 : P.nk[2]), P.nkY * .35, 0); if (n3) b.neck3.rotation.set(P.nk[2], P.nkY * .3, 0); b.head.rotation.set(P.hd, P.hdY, P.hdZ); b.jaw.rotation.x = Math.max(0, P.jaw) + (D.cud ? Math.max(0, sin(t * 4)) * .05 * idle : 0);
    // ---- legs
    const A0 = P.pitch, ca = cos(A0), sa = sin(A0), by = rb.y + P.dy, bz = rb.z + P.dz;
    for (let i = 0; i < 4; i++) {
      const c = this.chain[i], L = P.legs[i], fr = i < 2, po = this.bind[c.par], Ap = A0 + (fr ? P.che : P.pel), jy = by + po[0] * ca - po[1] * sa, jz = bz + po[0] * sa + po[1] * ca, cA = cos(Ap), sA = sin(Ap);
      let hy = jy + c.off0[0] * cA - c.off0[1] * sA, hz = jz + c.off0[0] * sA + c.off0[1] * cA;
      // hoof path
      const p = frac(ph - g.ph[i]), st = p < g.duty; let fz, fy = 0, fold = 0, pa = 0, ha = 0; const lead = (fr ? .1 : .04) * clamp(v / 10) * this.u;
      if (st) { const s = p / g.duty; fz = S * (.5 - s); pa = -(fr ? .3 : .24) * sin(s * Math.PI) * mv * clamp(.4 + v / 8); ha = smooth(.72, 1, s) * .55 * mv; pa += ha * .5; this.stance[i] = 1; }
      else { const s = (p - g.duty) / (1 - g.duty), m = -S * (1 - g.duty) / g.duty * .55, s2 = s * s, s3 = s2 * s; fz = (2 * s3 - 3 * s2 + 1) * -S / 2 + (s3 - 2 * s2 + s) * m + (-2 * s3 + 3 * s2) * S / 2 + (s3 - s2) * m; const a = sin(Math.PI * Math.pow(s, .8)); fy = g.lift * this.u * a; fold = (fr ? g.foldF : g.foldH) * sin(Math.PI * clamp(s * 1.12)) ** 1.2; ha = (.55 + fold * .35) * (1 - smooth(.35, .95, s)) + fold * .35 - .1 * smooth(.8, 1, s); pa = ha * .75; this.stance[i] = 0; }
      if (D.soft) { ha *= .7; }
      const mm = mv * dirn; fz = fz * mm + lead * mv + L.z; fy = fy * mv + L.y; fold = fold * mv + L.f; pa = pa * mv + L.p * .7; ha = ha * mv + L.p; if (L.y > .02) { ha += L.y * .8; pa += L.y * .6; }
      const cz = c.hz + fz, gy = this.lift + this.slope * cz + fy, toe = c.toe, tcy = c.hy, ch = cos(ha), sh = sin(ha); let ky, kz; if (ha > 0) { ky = gy + tcy * ch + toe * sh; kz = cz + toe + tcy * sh - toe * ch; } else { ky = gy + tcy * ch; kz = cz + tcy * sh; }
      const cpA = cos(pa), spA = sin(pa); ky += -c.pas[0] * cpA + c.pas[1] * spA; kz += -c.pas[0] * spA - c.pas[1] * cpA; // fetlock
      // scapula glides with the leg
      let As = Ap; if (fr) { const sw = clamp((kz - hz) / this.lf, -1, 1) * -.22 * D.scap, sc = lerp(sw, clamp(-L.bz * .3, -.3, .3), L.b); As = Ap + sc; const cs = cos(As), ss = sin(As); const oy = c.sc[0] * cs - c.sc[1] * ss, oz = c.sc[0] * ss + c.sc[1] * cs; hy += oy; hz += oz; c.bn[0].rotation.x = sc; c.bn[0].rotation.z = -P.roll * .8 * (1 - L.b); }
      if (L.b > 0) { const ty = hy + L.by * cA - L.bz * sA, tz = hz + L.by * sA + L.bz * cA; ky = lerp(ky, ty, L.b); kz = lerp(kz, tz, L.b); fold = lerp(fold, L.bf, L.b); pa = lerp(pa, Ap + .5 * L.bf * .6, L.b); ha = lerp(ha, pa + .25 * L.bf, L.b); }
      const dy = ky - hy, dz = kz - hz, want = Math.hypot(dy, dz), cf3 = c.cf, V = c.v, f2 = fold * cf3[3], f3 = fold * cf3[4]; let lo = -.55, hi = 1.5, Y = 0, Z = 0, a1 = 0, a2 = 0, a3 = 0, sI = 0;
      for (let q = 0; q < 11; q++) { sI = (lo + hi) * .5; a1 = sI * cf3[0]; a2 = sI * cf3[1] + f2; a3 = sI * cf3[2] + f3; const c1 = cos(a1), s1 = sin(a1), c2 = cos(a2), s2 = sin(a2), c3 = cos(a3), s3 = sin(a3); Y = V[0][0] * c1 - V[0][1] * s1 + V[1][0] * c2 - V[1][1] * s2 + V[2][0] * c3 - V[2][1] * s3; Z = V[0][0] * s1 + V[0][1] * c1 + V[1][0] * s2 + V[1][1] * c2 + V[2][0] * s3 + V[2][1] * c3; Y * Y + Z * Z > want * want ? lo = sI : hi = sI; }
      const A = wrapPi(Math.atan2(dz, dy) - Math.atan2(Z, Y)); a1 += A; a2 += A; a3 += A; const bn = c.bn; bn[1].rotation.x = a1 - As; if (!fr) bn[1].rotation.z = -P.roll * .8 * (1 - L.b); bn[2].rotation.x = a2 - a1; bn[3].rotation.x = a3 - a2; bn[4].rotation.x = pa - a3; bn[5].rotation.x = ha - pa;
    }
    this.soft(dt, P, v, ph, e0); if (this.seat) this.carry(P, cb, ph); this.extra?.(dt, P, v);
  }
  /** Actors only inherit yaw from their anchor; lean the rider with the back so a rearing horse keeps its man in the saddle */
  carry(P, bob, phase) {
    let r = null;
    if (P) for (const a of G.actors) if (a.anchor === this.seat || (a.state === 'ride' && a.horse?.seat === this.seat)) { r = a; break; }
    if (this.rider && this.rider !== r) {
      const o = this.rider.root.rotation; o.x = o.z = 0;
      this.rider.anim.saddle = null;
    }
    this.rider = r;
    if (!r) return;
    const o = r.root.rotation;
    o.order = 'YXZ'; o.x = clamp(P.pitch * (P.pitch < 0 ? .5 : .35), -.55, .35); o.z = P.roll * .8;
    // The seat already moves with the horse. Pass the actual stride to the
    // rider so his hips can absorb it and his hands can stay on the reins.
    const saddle = r.anim.saddle ||= {};
    saddle.bob = bob * this.mv; saddle.phase = phase; saddle.speed = Math.abs(this.sp);
  }
  /** hoof strikes: dust, sound hook */
  steps(op, v, g) { const np = this.phase; for (let i = 0; i < 4; i++) { const a = g.ph[i], x = op <= np ? a > op && a <= np : a > op || a <= np; if (!x || this.air > .3) continue; this.onStep?.(i, v); if (this.dust && v > 5.5 && this.camDist < 45) { const s = G.terrain?.surfaceAt?.(this.root.position.x, this.root.position.z); if (s !== 'water') this.puff(i, v > 9 ? 2 : 1); else this.fx('splash', this.chain[i].bn[5].getWorldPosition(new THREE.Vector3()), 4, 1); } } }
  /** springs: tail, mane, ears, lids, stirrups */
  soft(dt, P, v, ph, e0) {
    const t = this.t, D = this.def, st = Math.min(dt, .033), calm = 1 - (P.still || 0), sway = (D.sway ?? 1); this.swT -= dt; if (this.swT < 0) { this.swT = 1.5 + this.rnd() * 4; this.swA = (this.rnd() > .5 ? 1 : -1) * (.5 + this.rnd() * .6) * sway; } const sw = this.swT > .9 ? 0 : (this.swA || 0) * sin(clamp(this.swT / .9) * Math.PI) * calm * (1 - clamp(v / 4)), n = this.tail.length, flowK = clamp(P.flow, -.6, 1.6);
    for (let i = 0; i < n; i++) { const q = this.tail[i], f = i / Math.max(1, n - 1), tx = (i === 0 ? P.tail * .85 + flowK * .15 : P.tail * (D.tailCurl ?? -.16) + flowK * .1) + sin(PI2 * (ph * (this.g.bobN || 1)) - i * .9) * .1 * e0 * clamp(v / 4) + (i ? sin(t * 1.3 - i) * .015 : 0), ty = sw * (.35 + f) * (i ? .8 : .35) - this.turn * .14 * f + sin(t * (1.1 + v * .5) - i * .8) * .03 * calm + P.shake * .1, k = 70 - 34 * f, c = 9; for (let h = dt; h > 0; h -= st) { const s = Math.min(h, st); q.vx += ((tx - q.x) * k - q.vx * c) * s; q.vy += ((ty - q.y) * k - q.vy * c) * s; q.x += q.vx * s; q.y += q.vy * s; } q.b.rotation.set(q.x, 0, q.y); }
    for (const q of this.mane) { const gust = sin(t * 2.3 - q.i * .7) * .03 + sin(t * 1.1 + q.i) * .03, bounce = cos(PI2 * (ph * (this.g.bobN || 1) - .25) - q.i * .5) * e0 * clamp(v / 3.5), tx = flowK * (.42 + .06 * q.i) + gust + bounce * .14, tz = q.side * (Math.abs(flowK) * .3 + Math.max(0, bounce) * .16 + gust) + P.shake * .55; const s = Math.min(dt, .033); q.vx += ((tx - q.x) * 90 - q.vx * 8) * s; q.vz += ((tz - q.z) * 90 - q.vz * 8) * s; q.x += q.vx * s; q.z += q.vz * s; q.b.rotation.set(q.x - P.hd * (q.b.parent === this.bones.head ? .5 : 0), 0, q.z); }
    for (let i = 0; i < 2; i++) { const e = this.ears[i], b = this.bones[i ? 'earR' : 'earL']; if (!b) break; if ((e.t -= dt) < 0) { e.t = .6 + this.rnd() * 3.5; e.g = this.rnd() > .45 ? (this.rnd() - .3) * 1.3 : 0; } e.a = damp(e.a, e.g * (1 - clamp(v / 8)) * calm, 14, dt); const pin = clamp(P.ear, -.3, 1.1); b.rotation.set(-pin * (D.earPin ?? .95), (i ? -1 : 1) * e.a + P.earY * .2, (i ? 1 : -1) * (pin * .15 + (D.earFlop ? sin(PI2 * ph * 2) * .12 * e0 : 0)) + P.earY * .5); }
    if ((this.blinkT -= dt) < -.13) this.blinkT = 2 + this.rnd() * 4; const lid = Math.max(this.blinkT < 0 ? 1 : 0, clamp(P.lid + (this.dead ? P.still : 0))); this.lidA = damp(this.lidA || 0, lid, 35, dt); if (this.bones.lidL) this.bones.lidL.rotation.x = this.bones.lidR.rotation.x = this.lidA * 1.35;
    if (this.bones.stirL) { const s = -P.pitch + sin(t * 3) * .02 + clamp(-this.ax * .02, -.3, .3); this.bones.stirL.rotation.x = this.bones.stirR.rotation.x = s + cos(PI2 * ph) * .1 * e0; }
  }
}
export const CLIP_NAMES = Object.keys(C);
