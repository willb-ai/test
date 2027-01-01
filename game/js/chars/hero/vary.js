// A company out of one model: skin, hair, dye, wear, build and face, all from the seed. Neighbours differ because every quantity walks its list with its own stride.
import * as THREE from 'three';
const lin = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; }, at = (L, i) => L[((i % L.length) + L.length) % L.length], fr = x => x - Math.floor(x);
// multipliers on the scanned skin; hair colours replace the scan's (grey value kept)
const SKIN = { spain: [[1, 1, 1], [1.10, 1.12, 1.14], [.80, .76, .72], [1.02, .95, .90], [.90, .87, .82], [1.13, 1.06, 1.02], [.52, .46, .42], [.95, .99, 1.02]], inca: [[1, 1, 1], [.84, .82, .80], [1.12, 1.10, 1.06], [.92, .88, .84], [1.05, 1.0, .94]] };
const HAIR = { spain: [null, '#a9713f', '#6a4630', '#c0a070', '#3c2f28', '#8a8078', null, '#8c5230'], inca: [null] };
// cloth dye: colour + share. 0 = as scanned
const DYE = { soldier: [[0], ['#cbb98e', .55], ['#7d6a4c', .6], ['#9a8f7c', .7], ['#6d4a33', .6], ['#a59d86', .5], ['#55584a', .65], ['#b08a58', .5]], guard: [[0]] };
const FACES = [{}, { jawW: .9, nose: -.6, brow: .5 }, { jawW: -.9, nose: .8, cheek: -.8 }, { jawW: .4, nose: .3, cheek: .8, brow: -.6 }, { jawW: -.5, nose: -.9, brow: .7, chin: .7 }, { jawW: .8, nose: .9, chin: -.6 }, { jawW: -.2, nose: -.3, cheek: -.9, brow: -.8, chin: .5 }];
/** R: an entry of ROLES, s: seed -> options of createHero */
export function lookFor(R, s) {
  const B = R.m === 'soto' ? 2.6 : 1, o = { ...R }; /* B: that scan is nearly black, tints need more */ delete o.m; delete o.dyes; if (o.dyeC) { o.dye = [...lin(o.dyeC).map(v => v * B), o.dyeK ?? .6]; delete o.dyeC; } if (typeof o.hairT === 'string') o.hairT = lin(o.hairT).map(v => v * 2.6 * B); if (!R.squad) return o; const g = R.m === 'guard' ? 'inca' : 'spain', n = s * 1 + R.squad * 3, h = fr(s * .6180339 + R.squad * .37), h2 = fr(s * .7548776 + .2), d = at(R.dyes || DYE[R.m] || [[0]], n * 3 + R.squad * 2);
  return { ...o, skinT: at(SKIN[g], n * 3), hairT: (R.m === 'pizarro' ? at(HAIR.spain, n * 5 + 1) || '#4a382c' : at(HAIR[g], n * 5 + 1)) && lin(at(HAIR[g], n * 5 + 1) || '#4a382c').map(v => v * 2.6 * B), dye: d[0] ? [...lin(d[0]).map(v => v * B), d[1]] : null, wear: R.wear ?? (g === 'inca' ? .12 * h2 : .2 + .6 * h2), heightK: (g === 'inca' ? .97 : .945) + .095 * h, shape: { ...at(FACES, n * 2 + 1), girth: [0, .8, -.6, .35][(n * 3 + 1) & 3] }, bare: R.m === 'soldier' && fr(s * .41 + R.squad * .29) > .72 };
}
