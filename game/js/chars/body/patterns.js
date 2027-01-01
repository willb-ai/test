// Woven, painted and embroidered designs as layers of one texture array. register(name, draw(ctx, w, h)) adds one; garments refer to it by name. Alpha < .5 marks metal thread.
import * as THREE from 'three';
const S = 512, MAX = 24, defs = new Map(), layers = new Map(); let tex = null;
export const register = (name, draw) => defs.set(name, draw);
export function patternTex() { if (!tex) { tex = new THREE.DataArrayTexture(new Uint8Array(S * S * 4 * MAX).fill(255), S, S, MAX); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; } return tex; }
/** layer index of a pattern, drawing it on first use. 'name' or 'name:arg,arg' */
export function patternLayer(name) {
  if (layers.has(name)) return layers.get(name); const [n, arg] = name.split(':'), d = defs.get(n); if (!d) { console.warn('people: unknown pattern', name); return 0; } if (layers.size >= MAX) { console.warn('people: pattern array full', name); return 0; }
  const i = layers.size, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); d(g, S, S, arg ? arg.split(',') : []); const t = patternTex(), px = g.getImageData(0, 0, S, S).data, o = S * S * 4 * i; for (let y = 0; y < S; y++) t.image.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), o + y * S * 4); layers.set(name, i); t.needsUpdate = true; return i;
}
// ------------------------------------------------------------------ helpers
export const rnd = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
/** marks an area as metal thread: draw inside fn with normal colours, alpha is lowered afterwards */
export function metal(g, x, y, w, h, colour) { g.save(); g.globalCompositeOperation = 'copy'; g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = colour.replace(/^#(..)(..)(..)$/, (_, r, q, b) => `rgba(${parseInt(r, 16)},${parseInt(q, 16)},${parseInt(b, 16)},.1)`); g.fillRect(x, y, w, h); g.restore(); }
const TC = ['#9e1b32', '#d9a521', '#1e1a18', '#ede3cc', '#c0392b', '#5b1f3d', '#1f2f4f', '#a4472f', '#2f6b4a'];
/** one tocapu square: invented geometry in the real vocabulary (nested squares, stepped diagonals, keys, quartered diamonds) */
export function tocapu(g, x, y, s, R) {
  const c = () => TC[R() * TC.length | 0], a = c(); let b = c(); while (b === a) b = c(); let d = c(); while (d === b) d = c(); const r = (i, j, w, h, f) => { g.fillStyle = f; g.fillRect(x + i * s, y + j * s, w * s + .4, h * s + .4); }; r(0, 0, 1, 1, a); const k = R() * 9 | 0, u = 1 / 8;
  if (k === 0) { r(u, u, 6 * u, 6 * u, b); r(2 * u, 2 * u, 4 * u, 4 * u, d); r(3 * u, 3 * u, 2 * u, 2 * u, a); } else if (k === 1) for (let i = 0; i < 8; i++) r(i * u, 0, u, (8 - i) * u, i % 2 ? b : d); else if (k === 2) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) r(i / 4, j / 4, .25, .25, b); } else if (k === 3) { r(u, u, 6 * u, u, b); r(u, u, u, 6 * u, b); r(u, 6 * u, 6 * u, u, b); r(6 * u, 3 * u, u, 4 * u, b); r(3 * u, 3 * u, 4 * u, u, b); r(3 * u, 4.4 * u, 1.4 * u, 1.2 * u, d); } else if (k === 4) { for (let j = 0; j < 8; j++) { const w = (j < 4 ? j + 1 : 8 - j); r(.5 - w * u, j * u, w * 2 * u, u, b); } r(3 * u, 3 * u, 2 * u, 2 * u, d); } else if (k === 5) { r(0, 0, .5, .5, b); r(.5, .5, .5, .5, b); r(u * 1.5, u * 1.5, u, u, d); r(u * 5.5, u * 5.5, u, u, d); r(u * 5.5, u * 1.5, u, u, b); r(u * 1.5, u * 5.5, u, u, b); } else if (k === 6) { for (let j = 0; j < 4; j++) r(0, j / 4 + .06, 1, .11, j % 2 ? b : d); } else if (k === 7) { for (let i = 0; i < 8; i++) { r(i * u, i * u, u, u, b); r(i * u, (i + 2) % 8 * u, u, u, d); r(i * u, (i + 5) % 8 * u, u, u, b); } } else { r(3 * u, 0, 2 * u, 1, b); r(0, 3 * u, 1, 2 * u, b); r(3 * u, 3 * u, 2 * u, 2 * u, d); }
  g.strokeStyle = 'rgba(12,8,8,.55)'; g.lineWidth = Math.max(1, s * .03); g.strokeRect(x + .5, y + .5, s - 1, s - 1);
}
/** tapestry wool never dyes evenly: faint horizontal bands of lot and thread */
export function weaveDrift(g, w, h, seed = 5, k = .10) { const R = rnd(seed); for (let y = 0; y < h;) { const d = 2 + R() * 9; g.fillStyle = R() < .5 ? `rgba(0,0,0,${R() * k})` : `rgba(255,235,200,${R() * k * .7})`; g.fillRect(0, y, w, d); y += d; } }
register('tocapu', (g, w, h, [cols = 12, seed = 3]) => { const n = +cols, s = w / n, R = rnd(+seed * 977 + 13); for (let j = 0; j * s < h; j++) for (let i = 0; i < n; i++) tocapu(g, i * s, j * s, s, R); weaveDrift(g, w, h); });
register('checker', (g, w, h, [a = 'black', b = 'white', n = 8]) => { const C = { black: '#1b1716', white: '#e9dfc8', red: '#a2202f' }, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? C[a] : C[b]; g.fillRect(i * s, j * s, s + 1, s + 1); } weaveDrift(g, w, h); });
