// Loading for the people pipeline: .hmz containers (gzip: 'HMN1' | json | typed arrays, written by tools/blender/mhlib.py) and textures. Everything is cached; nothing here touches the scene.
import * as THREE from 'three';
const BASE = new URL('../../../assets/people/', import.meta.url), T = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, i32: Int32Array, u32: Uint32Array, f32: Float32Array };
const jobs = new Map(), ready = new Map();
/** once(key, async fn): runs fn a single time; get(key) is the synchronous result afterwards */
export function once(key, fn) { let p = jobs.get(key); if (!p) { p = Promise.resolve().then(fn).then(v => { ready.set(key, v); return v; }); p.catch(e => { console.warn('people: cannot load', key, e.message || e); jobs.delete(key); }); jobs.set(key, p); } return p; }
export const get = key => ready.get(key);
export const loadHmz = name => once(name, async () => {
  const r = await fetch(new URL(name + '.hmz', BASE)); if (!r.ok) throw new Error(r.status + ' ' + name); let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); // some hosts inflate .hmz themselves
  const n = new DataView(b.buffer).getUint32(4, true), m = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), a = {}, o0 = 8 + n;
  for (const [k, t, shape, o] of m.arrays) { const C = T[t]; a[k] = new C(b.buffer, o0 + o, shape.reduce((p, v) => p * v, 1)); a[k].cols = shape[1] || 1; } delete m.arrays; return { ...m, a };
});
export const loadImage = name => once('img:' + name, async () => { const i = new Image(); i.src = new URL(name, BASE); await i.decode(); return i; });
export const loadTex = (name, srgb = false, o = {}) => once(name, async () => { const t = new THREE.Texture(await loadImage(name)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = o.aniso ?? 4; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.name = name; t.needsUpdate = true; return t; });
/** average colour of an image at a list of uv points (used to bake skin into vertex colours for far LODs) */
export function sampler(img, w = 128) { const c = document.createElement('canvas'), h = Math.round(w * img.height / img.width); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; return (u, v, o) => { const i = (Math.min(h - 1, Math.max(0, (1 - v) * h | 0)) * w + Math.min(w - 1, Math.max(0, u * w | 0))) * 4; o[0] = d[i] / 255; o[1] = d[i + 1] / 255; o[2] = d[i + 2] / 255; return o; }; }
