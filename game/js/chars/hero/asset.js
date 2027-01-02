// Hero assets (tools/blender/hero_*.py): assets/people/hero/<name>.hmz + webp maps -> BufferGeometries and textures, shared by every instance. Nothing here touches the scene.
import * as THREE from 'three';
import { G } from '../../core/ctx.js';
import { loadHmz, loadImage, once, get } from '../body/load.js';
const key = n => 'hero/' + n;
export const heroData = n => get(key(n));
// memory: one model at full size is 125 MB of maps. Standard quality holds clothes to 2k and the faces of companies to 1k, low quality halves everything
const SQUAD = /^(soldier|guard)_/, cap = n => G.quality === 0 ? 1024 : G.quality === 1 ? (SQUAD.test(n) && /_f_nrm/.test(n) ? 1024 : 2048) : 4096;
async function fetchMap(n) { const im = await loadImage(key(n)), c = cap(n); if (im.width <= c) return im; const k = document.createElement('canvas'); k.width = k.height = c; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c, c); return k; }
const tex = (n, srgb) => once('herotex:' + n, async () => { const t = new THREE.Texture(await fetchMap(n)); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.name = n; t.needsUpdate = true; return t; });
export const heroTex = n => get('herotex:' + n);
export const mapName = (model, m, k) => `${model}_${m}_${k}.webp`;
/** everything one model needs. Resolves false when the model is not there: callers fall back to the sculpted people */
export function loadHero(n) { return once('herojob:' + n, async () => { const H = await loadHmz(key(n)); await Promise.all(H.maps.flatMap(m => ['col', 'nrm', 'orm'].map(k => tex(mapName(n, m, k), k === 'col')))); return true; }).catch(() => false); }
export const heroReady = n => !!get('herojob:' + n);
// 16 bit numbers come as two byte planes of steps, indices as zigzag steps in three planes: small after gzip, exact after decoding
function unplane(a, n, k, signed) { const N = n * k, o = signed ? new Int16Array(N) : new Uint16Array(N); for (let c = 0; c < k; c++) { let x = 0; for (let i = 0; i < n; i++) { const j = c * n + i; x = (x + (a[j] | a[N + j] << 8)) & 65535; o[i * k + c] = x; } } return o; }
const inter = (a, n, k) => { const o = new a.constructor(n * k); for (let c = 0; c < k; c++) for (let i = 0; i < n; i++) o[i * k + c] = a[c * n + i]; return o; };
const geos = new Map();
/** shape: {jawW, nose, cheek, brow, chin, girth: -1..1} baked into the positions of a copy (people of a company); everything else is shared */
export function partGeo(model, name, shape) {
  if (shape && Object.values(shape).some(v => v)) return shaped(model, name, shape);
  const id = model + '/' + name; let g = geos.get(id); if (g) return g; const H = heroData(model), p = H.parts.find(e => e.name === name), a = H.a, q = name + '_', n = p.n; g = new THREE.BufferGeometry();
  const P16 = unplane(a[q + 'pos'], n, 3, true), P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) P[i] = P16[i] * H.scale; const set = (k, arr, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(arr, s, norm));
  set('position', P, 3); const nr = inter(a[q + 'nrm'], n, 4); set('normal', nr, 4, true); g.attributes.normal.itemSize = 4; set('uv', unplane(a[q + 'uv'], n, 2, false), 2, true); set('skinIndex', inter(a[q + 'si'], n, 4), 4); set('skinWeight', inter(a[q + 'sw'], n, 4), 4, true); set('aMat', inter(a[q + 'mat'], n, 4), 4, true);
  const d = a[q + 'idx'], N = p.t * 3, ix = n > 65535 ? new Uint32Array(N) : new Uint16Array(N); let x = 0; for (let i = 0; i < N; i++) { const z = d[i] | d[N + i] << 8 | d[2 * N + i] << 16; x += z & 1 ? -((z + 1) >> 1) : z >> 1; ix[i] = x; } g.setIndex(new THREE.BufferAttribute(ix, 1));
  g.userData.shapes = p.morphs.filter(m => m[0].startsWith('s_')).map(([m, s]) => [m.slice(2), s, a[`${q}m_${m}_i`], a[`${q}m_${m}_d`]]);
  const mo = p.morphs.filter(m => !m[0].startsWith('s_')); if (mo.length) { g.morphTargetsRelative = true; g.userData.morphs = mo.map(m => m[0]); g.morphAttributes.position = mo.map(([m, s]) => { const t = new Float32Array(n * 3), id = a[`${q}m_${m}_i`], v = a[`${q}m_${m}_d`], c = id.length; let j = 0; for (let i = 0; i < c; i++) { j += id[i]; for (let k = 0; k < 3; k++) t[j * 3 + k] = v[k * c + i] * s; } const at = new THREE.BufferAttribute(t, 3); at.name = m; return at; }); }
  geos.set(id, g); return g;
}
function shaped(model, name, shape) {
  const b = partGeo(model, name); if (!b.userData.shapes?.length) return b; const id = model + '/' + name + '/' + JSON.stringify(shape); let g = geos.get(id); if (g) return g; g = new THREE.BufferGeometry(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); g.userData = b.userData; if (b.userData.morphs) { g.morphTargetsRelative = true; g.morphAttributes.position = b.morphAttributes.position; }
  const P = b.attributes.position.array.slice(); for (const [k, s, ix, v] of b.userData.shapes) { const w = shape[k]; if (!w) continue; const c = ix.length; let j = 0; for (let i = 0; i < c; i++) { j += ix[i]; for (let n = 0; n < 3; n++) P[j * 3 + n] += v[n * c + i] * s * w; } } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); geos.set(id, g); return g;
}
