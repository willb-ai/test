// Every beast in the game. createHorse / createAnimal give {root, seat, height, anim, update, dispose}; wander and flock give them lives.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { mat } from '../render/materials.js';
import { Quad } from './animals_quad.js';
import { createWeapon } from './weapons.js';
import { horseDef } from './animals_horse.js';
import { camelid, deer, carnivore, bear, pig, rodent } from './animals_species.js';
import { Base, birdDef } from './animals_bird.js';
import { crab, turtle, fish, snake, seaLion } from './animals_misc.js';
import { wander, flock } from './animals_ai.js';
export { wander, flock };
const defs = new Map();
const cached = (k, f) => { if (!defs.has(k)) defs.set(k, f()); return defs.get(k); };
export function createHorse(spec = {}) { const k = ['horse', spec.coat || 'bay', spec.tack !== false, !!spec.barding, spec.cloth || '', spec.trim || ''].join('|'); const h = new Quad(cached(k, () => horseDef(spec)), spec);
  if (spec.lance) { const w = createWeapon('lance'), g = new THREE.Group(); w.rotation.set(0, 0, 0); g.add(w); g.position.set(-.4, .1, .06); g.rotation.set(-.14, 0, .05); h.bones.body.add(g); h.lance = g; } // carried upright in a saddle bucket; hide h.lance when the rider takes it
  return h; }
const QUADS = { llama: camelid, alpaca: camelid, vicuna: camelid, guanaco: camelid, deer: (k, s) => deer(s), puma: carnivore, dog: carnivore, fox: carnivore, spectacled_bear: (k, s) => bear(s), pig: (k, s) => pig(s), guinea_pig: rodent, viscacha: rodent };
const BIRDS = ['condor', 'hawk', 'hummingbird', 'ibis', 'flamingo', 'parrot', 'seagull', 'pelican'], MISC = { crab, turtle, fish, snake, sea_lion: seaLion };
/** every kind createAnimal understands */
export const ANIMALS = ['horse', ...Object.keys(QUADS), ...BIRDS, ...Object.keys(MISC)];
const KEYED = ['coat', 'pack', 'tassels', 'armor'], SEEDED = { llama: 3, guinea_pig: 4 }; let serial = 0;
export function createAnimal(kind, spec = {}) {
  if (kind === 'horse') return createHorse(spec); if (BIRDS.includes(kind)) return new Base(cached(kind + '|' + (spec.coat || ''), () => birdDef(kind, spec)), spec); if (MISC[kind]) return new Base(cached(kind + '|' + (spec.coat || ''), () => MISC[kind](spec)), spec); const f = QUADS[kind]; if (!f) throw new Error('unknown animal ' + kind);
  const seed = spec.seed ?? serial++, v = SEEDED[kind] ? Math.floor(Math.abs(seed)) % SEEDED[kind] : 0, k = [kind, v, ...KEYED.map(n => spec[n] ?? '')].join('|'); return new Quad(cached(k, () => f(kind, { ...spec, seed: v })), { ...spec, seed });
}
flock.factory = { createAnimal };
/** showcase. ?mode= parade (default) | gaits | coats | one | gait&v= | clip&clip=a,b&kind= | zoo&k=a,b | flock&k=&n=&h= | herd */
export async function demo(G, q) {
  const mode = q.get('mode') || 'parade', list = [], flocks = []; G.test && (G.test.list = list, G.test.flocks = flocks); G.sky.set({ time: +(q.get('time') || 10), cloud: .5 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat({ color: q.get('ground') || '#a4b85a' })); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; G.scene.add(gr);
  const add = (a, x, z, ry, sp = 0) => { a.root.position.set(x, 0, z); a.root.rotation.y = ry; G.scene.add(a.root); a.anim.setLocomotion(sp, 0, true); list.push(a); return a; }, freeze = a => { a.noAdapt = 1; a.frozen = true; }, num = (k, d) => +(q.get(k) ?? d);
  const pose = (v, ph, coat) => { const a = add(createHorse({ coat, seed: 3, noFx: true, calm: true }), 0, 0, Math.PI / 2, v); for (let k = 0; k < 60; k++) a.update(1 / 30); for (let k = 0; k < 24; k++) { a.phase = ph; a.update(1e-5); } freeze(a); return a; };
  if (mode === 'parade') { // the company's horses and the beasts of the kingdom pass the viewer; the camera stands at x=0
    const row = (ks, z, v, gap) => ks.forEach(([k, s], i) => { const a = add(createAnimal(k, { seed: i, ...s }), i * -gap, z, Math.PI / 2, v); a.walker = { v, span: ks.length * gap, off: -i * gap }; });
    row([['horse', { coat: 'black' }], ['horse', { coat: 'bay' }], ['horse', { coat: 'chestnut', barding: true }], ['horse', { coat: 'grey' }], ['horse', { coat: 'white' }], ['horse', { coat: 'dun' }]], 0, 3.7, 3.4); row([['dog', { armor: true }], ['dog', { coat: 'brindle' }], ['dog', { coat: 'black' }], ['pig'], ['pig'], ['pig']], 2.4, 1.3, 2.2);
    row([['llama', { pack: 'gold' }], ['llama', { pack: 'cloth', seed: 1 }], ['llama', { pack: 'gold', seed: 2 }], ['alpaca'], ['guanaco'], ['vicuna'], ['deer']], -3, 1.2, 2.3); row([['spectacled_bear'], ['puma'], ['fox'], ['viscacha'], ['guinea_pig'], ['guinea_pig', { seed: 1 }]], 4.4, 1, 1.9);
    flocks.push(flock('condor', 3, { x: 0, z: -14, r: 12, h: 9 }), flock('seagull', 24, { x: 6, z: -24, r: 14, h: 8 })); G.camera.position.set(0, 1.7, 9); G.camera.lookAt(0, 1.1, 0);
  }
  if (mode === 'gaits') [1.6, 3.8, 6.6, 12].forEach((v, r) => { for (let i = 0; i < 6; i++) pose(v, i / 6, ['bay', 'chestnut', 'grey', 'black'][r]).root.position.set((i - 2.5) * 3.1, (3 - r) * 2.5, 0); });
  if (mode === 'gait') for (let i = 0; i < 8; i++) pose(num('v', 1.6), i / 8, q.get('coat') || 'bay').root.position.set((i % 4) * 3 - 4.5, i < 4 ? 2.6 : 0, 0);
  if (mode === 'coats') Object.keys({ bay: 1, black: 1, chestnut: 1, grey: 1, white: 1, dun: 1 }).forEach((c, i) => add(createHorse({ coat: c, seed: i, tack: i !== 5, barding: i === 2, calm: true }), (i - 2.5) * 1.9, 0, .7));
  if (mode === 'one') add(createHorse({ coat: q.get('coat') || 'bay', seed: 3, tack: q.get('tack') !== '0', barding: q.has('barding'), lance: q.has('lance') }), 0, 0, 0, num('v', 0)).calm = true;
  if (mode === 'clip') { const cl = (q.get('clip') || 'rear').split(','), gap = num('gap', 3); cl.forEach((c, r) => { for (let i = 0; i < 6; i++) { const a = add(createAnimal(q.get('kind') || 'horse', { coat: q.get('coat') || undefined, seed: 3, calm: true }), 0, 0, Math.PI / 2); for (let k = 0; k < 30; k++) a.update(1 / 30); const T = a.play(c).dur * (i + .7) / 6.3; for (let k = 0; k < T * 30; k++) a.update(1 / 30); a.root.position.set((i - 2.5) * gap, (cl.length - 1 - r) * gap, 0); freeze(a); } }); }
  if (mode === 'zoo') { const K = (q.get('k') || ANIMALS.slice(1).join(',')).split(','), gap = num('gap', 1.6); K.forEach((k, i) => { const t = performance.now(), a = add(createAnimal(k, { seed: i, calm: true, pack: q.get('pack') || undefined, coat: q.get('coat') || undefined, armor: q.has('armor') }), (i % 6 - (Math.min(6, K.length) - 1) / 2) * gap, -(i / 6 | 0) * 2.4, num('ry', .7), num('v', 0)); if (q.has('fly')) { a.root.position.y = 1.2; a.anim.setLocomotion(9, 0, false); } console.log(k, Math.round(performance.now() - t), 'ms', a.def.geo.map(g => g.index.count / 3).join('/')); }); }
  if (mode === 'flock') flocks.push(flock(q.get('k') || 'flamingo', num('n', 30), { x: 0, z: 0, r: num('r', 10), h: num('h', 0), pack: q.get('pack') || undefined }));
  G.demoTick = dt => { for (const a of list) { if (a.frozen) continue; if (a.walker) { const w = a.walker, p = a.root.position; w.off += w.v * dt; p.x = ((w.off + w.span / 2) % w.span + w.span) % w.span - w.span / 2; } a.update(dt); } for (const f of flocks) f.update(dt); };
}
