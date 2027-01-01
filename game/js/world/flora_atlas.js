// Foliage atlas: every leaf, frond, flower and bark tile the flora uses, photographed (CC0 scans, see assets/CREDITS.md).
// Alpha-cut tiles are bled outward (no dark fringes) so mip-mapped foliage stays clean and bright.
import * as THREE from 'three';
import { rng } from '../core/ctx.js';
import { packTexture } from '../render/texpack.js';
const W = 2048, H = 1024;
export const TILES = {
  frond: [0, 0, 256, 512], fern: [256, 0, 256, 512], strand: [512, 0, 256, 512], puyabloom: [768, 0, 256, 512], tuft: [1024, 0, 256, 512],
  cantuta: [1280, 0, 256, 256], daisies: [1280, 256, 256, 256], lupin: [1536, 0, 128, 512], quinoa: [1664, 0, 128, 512], plume: [1792, 0, 128, 512], vine: [1920, 0, 128, 512],
  broad: [0, 512, 256, 256], fine: [256, 512, 256, 256], jungle: [512, 512, 256, 256], mangrove: [768, 512, 256, 256], potato: [1024, 512, 256, 256], fig: [1280, 512, 256, 256], endgrain: [1536, 512, 256, 256], solid: [1792, 512, 256, 256],
  feather: [0, 768, 256, 256], palmate: [256, 768, 256, 256], bark: [512, 768, 256, 256], paper: [768, 768, 256, 256], rings: [1024, 768, 256, 256], cactus: [1280, 768, 256, 256], grain: [1536, 768, 256, 256], smooth: [1792, 768, 256, 256],
};
const OPAQUE = new Set(['endgrain', 'solid', 'bark', 'paper', 'rings', 'cactus', 'grain', 'smooth']);
/** tile-local (u 0-1, v 0=bottom 1=top) -> atlas uv, inset to keep mips from bleeding */
export function tileUV(name, u, v, out = [0, 0]) { const t = TILES[name], p = OPAQUE.has(name) ? 7 : 3; out[0] = (t[0] + p + u * (t[2] - 2 * p)) / W; out[1] = (t[1] + t[3] - p - v * (t[3] - 2 * p)) / H; return out; }

/** atlas rectangle of a tile as [u0, v0, du, dv]: uv = rect.xy + local * rect.zw, local v up */
export function atlasRect(name) { const a = tileUV(name, 0, 0, [0, 0]), b = tileUV(name, 1, 1, [0, 0]); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; }
// The picture is baked from CC0 leaf scans by tools/textures/bake_flora_atlas.py at twice the tile numbers above. Until it arrives the plants are bare silhouettes of
// nothing (alpha 0), then the whole garden appears at once. preloadFlora() lets a loading screen wait for it; test pages always do.
export const ATLAS_SIZE = [4096, 2048];
const SRC = new URL('../../assets/tex/flora_atlas.webp', import.meta.url), TEST = typeof location !== 'undefined' && /[?&]test/.test(location.search); let cached = null, loading = null;
export function floraAtlas() {
  if (cached) return cached; const t = cached = new THREE.Texture(Object.assign(document.createElement('canvas'), { width: 1, height: 1 })); t.name = 'flora-atlas'; t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.userData.shared = true; preloadFlora(); return t;
}
export function preloadFlora() {
  floraAtlas(); return loading ||= fetch(SRC).then(r => r.ok ? r.blob() : Promise.reject(new Error('flora atlas ' + r.status))).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(im => { cached.dispose(); cached.image = im; cached.needsUpdate = true; if (packTexture(cached)) im.close(); return cached; }).catch(e => { console.warn(e); return cached; });
}
if (TEST) await preloadFlora();
/** tileable tone noise for rock strata and lichen: R broad patches, G fine grain, B cracks */
let rockT = null;
export function rockNoise() {
  if (rockT) return rockT; const N = 256, d = new Uint8Array(N * N * 4), r = rng(77);
  const lat = (n) => { const a = new Float32Array(n * n).map(() => r()); return (x, y) => { const fx = x / N * n, fy = y / N * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a_, b_) => a[((b_ + n) % n) * n + (a_ + n) % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = lat(5), b = lat(11), c = lat(26), e = lat(64), pts = Array.from({ length: 22 }, () => [r() * N, r() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, br = a(x, y) * .55 + b(x, y) * .3 + c(x, y) * .15, wx = x + (b(x, y) - .5) * 34, wy = y + (b(y, x) - .5) * 34; let f1 = 1e9, f2 = 1e9; for (const p of pts) { let dx = Math.abs(wx - p[0]), dy = Math.abs(wy - p[1]); dx = Math.min(dx, Math.abs(N - dx)); dy = Math.min(dy, Math.abs(N - dy)); const q = Math.hypot(dx, dy); if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; }
    d[i] = br * 255; d[i + 1] = (c(x, y) * .5 + e(x, y) * .5) * 255; d[i + 2] = Math.min(1, (f2 - f1) / 7) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return rockT = t;
}
