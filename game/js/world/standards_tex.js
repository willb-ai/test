// Cloth of the Spanish standards: pictures in assets/standards/*.webp, painted by tools/standards/gen_standards.py from objects of the period. Owner: standards.
// No imports from the props kit, so that props_tex.js can use it.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
const BASE = new URL('../../assets/standards/', import.meta.url), images = new Map(), sheets = new Map(), waits = [];
/** width / height of every painted cloth, and the colour it has until the picture is in */
export const CLOTHS = { imperial: [1, '#8a6d3a'], burgundy: [1.5, '#c2b596'], castile: [1, '#9a5a50'], plusultra: [1.125, '#6a2022'], maria: [.6667, '#6a2022'] };
function image(kind) { if (!images.has(kind)) { const p = fetch(new URL(kind + '.webp', BASE)).then(r => { if (!r.ok) throw new Error(kind + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); images.set(kind, p); waits.push(p.catch(e => console.warn('standards:', String(e)))); } return images.get(kind); }
/** the cloth with its frayed edge in the alpha channel. Use with alphaTest */
export function sheet(kind) {
  if (sheets.has(kind)) return sheets.get(kind); const t = new THREE.Texture(), c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = CLOTHS[kind][1]; x.fillRect(0, 0, 2, 2);
  t.image = c; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = [2, 6, 8][G.quality ?? 1] || 4; t.needsUpdate = true; sheets.set(kind, t); image(kind).then(im => { t.dispose(); t.image = im; t.needsUpdate = true; }).catch(() => { }); return t;
}
/** repaint an old painted flag canvas ('flag_<kind>' in props_tex.js) with the same cloth, without alpha: for everything that hangs a flag as a plain picture */
export function reweave(kind, tex) {
  if (!CLOTHS[kind] || typeof fetch === 'undefined') return tex; image(kind).then(im => { const c = tex.image, x = c.getContext('2d'), w = c.width, h = c.height; x.save(); x.setTransform(1, 0, 0, -1, 0, h); x.globalAlpha = 1; x.fillStyle = CLOTHS[kind][1]; x.fillRect(0, 0, w, h); for (const s of [1.1, 1.06, 1.03, 1.015, 1]) x.drawImage(im, w * (1 - s) / 2, h * (1 - s) / 2, w * s, h * s); x.restore(); tex.needsUpdate = true; }).catch(() => { }); return tex;
}
export const standardsReady = () => Promise.all(waits);
