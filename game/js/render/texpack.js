// Texture memory. Big pictures are squeezed on the graphics card itself, right after upload, into BC7 (4:1, mips included; every desktop and laptop GPU reads it, integrated ones sample it faster too).
//   packTexture(tex, {alpha})  after the picture is set; does nothing where BC7 is missing (phones: they get smaller pictures instead), when quality tests ask for raw (?pack=0), or for data that compresses badly
//   freeImage(tex)             drops the decoded copy the browser keeps next to the GPU copy (4 MB for a 1k picture)
// Encoder: one BC7 mode 6 block (RGBA line, 16 steps) per fragment, written as integers, moved into the compressed texture through a pixel buffer. Nothing is downloaded and nothing blocks the CPU.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
const BC7 = 0x8E8C, BC7S = 0x8E8D; let E = null;
const VS = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const FS = arr => `#version 300 es
precision highp float; precision highp int; precision highp ${arr ? 'sampler2DArray' : 'sampler2D'}; uniform ${arr ? 'sampler2DArray' : 'sampler2D'} T; uniform int uL, uZ, uS; out uvec4 o;
vec4 tx(ivec2 p, ivec2 m){ vec4 c = texelFetch(T, ${arr ? 'ivec3(min(p, m), uZ)' : 'min(p, m)'}, uL); if (uS > 0) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c.rgb)); return clamp(c, 0., 1.) * 255.; }
uint B[4]; void put(int at, int n, int v){ int w = at >> 5, s = at & 31; B[w] |= uint(v) << uint(s); if (s + n > 32) B[w + 1] |= uint(v) >> uint(32 - s); }
void main(){
  ivec2 b = ivec2(gl_FragCoord.xy) * 4, m = ${arr ? 'textureSize(T, uL).xy' : 'textureSize(T, uL)'} - 1; vec4 c[16], mn = vec4(0.), lo = vec4(255.), hi = vec4(0.); for (int i = 0; i < 16; i++) { c[i] = tx(b + ivec2(i & 3, i >> 2), m); mn += c[i]; lo = min(lo, c[i]); hi = max(hi, c[i]); } mn /= 16.;
  // longest direction through the 16 colours
  mat4 C = mat4(0.); for (int i = 0; i < 16; i++) { vec4 d = c[i] - mn; C += outerProduct(d, d); } vec4 a = hi - lo; { vec4 s = c[0] - mn; for (int i = 1; i < 16; i++) if (dot(c[i] - mn, c[i] - mn) > dot(s, s)) s = c[i] - mn; if (dot(s, s) > 0.) a = s; }
  for (int i = 0; i < 8; i++) { a = C * a; float q = max(max(abs(a.x), abs(a.y)), max(abs(a.z), abs(a.w))); if (q < 1e-6) { a = vec4(1., 0., 0., 0.); break; } a /= q; } a /= max(length(a), 1e-6);
  float t0 = 1e9, t1 = -1e9; for (int i = 0; i < 16; i++) { float t = dot(c[i] - mn, a); t0 = min(t0, t); t1 = max(t1, t); } vec4 e0 = mn + a * t0, e1 = mn + a * t1; bool solid = lo.a > 254.5;
  for (int k = 0; k < 2; k++) { // least squares: best ends for the steps chosen so far
    vec4 d = e1 - e0; float l = dot(d, d); if (l < .5) break; float aa = 0., bb = 0., ab = 0.; vec4 x0 = vec4(0.), x1 = vec4(0.); for (int i = 0; i < 16; i++) { float w = floor(clamp(dot(c[i] - e0, d) / l, 0., 1.) * 15. + .5) / 15., v = 1. - w; aa += v * v; bb += w * w; ab += v * w; x0 += v * c[i]; x1 += w * c[i]; }
    float det = aa * bb - ab * ab; if (abs(det) < 1e-3) break; e0 = clamp((bb * x0 - ab * x1) / det, 0., 255.); e1 = clamp((aa * x1 - ab * x0) / det, 0., 255.); }
  // 7 bits a channel plus one shared low bit an end
  ivec4 q0, q1; int p0 = 1, p1 = 1; { vec4 r1 = clamp(floor((e0 - 1.) / 2. + .5), 0., 127.), r0 = clamp(floor(e0 / 2. + .5), 0., 127.); vec4 d1 = r1 * 2. + 1. - e0, d0 = r0 * 2. - e0; if (!solid && dot(d0, d0) < dot(d1, d1)) { p0 = 0; q0 = ivec4(r0); } else q0 = ivec4(r1); }
  { vec4 r1 = clamp(floor((e1 - 1.) / 2. + .5), 0., 127.), r0 = clamp(floor(e1 / 2. + .5), 0., 127.); vec4 d1 = r1 * 2. + 1. - e1, d0 = r0 * 2. - e1; if (!solid && dot(d0, d0) < dot(d1, d1)) { p1 = 0; q1 = ivec4(r0); } else q1 = ivec4(r1); } if (solid) { q0.a = q1.a = 127; }
  e0 = vec4(q0 * 2 + p0); e1 = vec4(q1 * 2 + p1); vec4 d = e1 - e0; float l = max(dot(d, d), 1e-6); int ix[16]; for (int i = 0; i < 16; i++) ix[i] = int(clamp(dot(c[i] - e0, d) / l, 0., 1.) * 15. + .5);
  if (ix[0] > 7) { ivec4 t = q0; q0 = q1; q1 = t; int p = p0; p0 = p1; p1 = p; for (int i = 0; i < 16; i++) ix[i] = 15 - ix[i]; }
  B[0] = B[1] = B[2] = B[3] = 0u; put(6, 1, 1); for (int i = 0; i < 4; i++) { put(7 + i * 14, 7, q0[i]); put(14 + i * 14, 7, q1[i]); } put(63, 1, p0); put(64, 1, p1); put(65, 3, ix[0]); for (int i = 1; i < 16; i++) put(64 + i * 4, 4, ix[i]); o = uvec4(B[0], B[1], B[2], B[3]);
}`;
function setup() {
  if (E) return E; const R = G.renderer, gl = R?.getContext(); if (!gl) return null; const off = typeof location !== 'undefined' && /[?&]pack=0/.test(location.search), ext = !off && gl.getExtension('EXT_texture_compression_bptc'); if (!ext) return E = { ok: false };
  const prog = arr => { const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS(arr))); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('texpack', gl.getProgramInfoLog(p)); return null; } return { p, L: gl.getUniformLocation(p, 'uL'), Z: gl.getUniformLocation(p, 'uZ'), S: gl.getUniformLocation(p, 'uS'), T: gl.getUniformLocation(p, 'T') }; };
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  return E = { ok: true, gl, prog, P: [], vao, fb: gl.createFramebuffer() };
}
export const canPack = () => !!setup()?.ok;
export const packStats = { n: 0, before: 0, after: 0 };
const tiny = (() => { let c; return () => c ||= Object.assign(document.createElement('canvas'), { width: 4, height: 4 }); })();
/** forget the decoded picture once the GPU has it. The texture must not be changed afterwards (set a new image first) */
export function freeImage(t) { const d = t.source?.data; if (!d || !t.version || G.renderer.properties.get(t).__version !== t.version) return false; if (d.data && ArrayBuffer.isView(d.data)) t.source.data = { data: null, width: d.width, height: d.height, depth: d.depth }; else { d.close?.(); t.source.data = tiny(); } return true; }
/** upload now, squeeze, free the picture. true = packed */
export function packTexture(t, { free = true } = {}) {
  const X = setup(), R = G.renderer; if (!X) return false; const d = t.source?.data; if (!d || !t.version) return false; R.initTexture(t); const pr = R.properties.get(t), w = d.width, h = d.height, arr = !!t.isDataArrayTexture, done = () => { if (free) freeImage(t); };
  if (!X.ok || t.type !== THREE.UnsignedByteType || t.format !== THREE.RGBAFormat || w < 256 || h < 256 || w % 4 || h % 4 || !pr.__webglTexture) { done(); return false; }
  const { gl } = X, P = X.P[+arr] ||= X.prog(arr); if (!P) { X.ok = false; done(); return false; } const srgb = t.colorSpace === THREE.SRGBColorSpace, src = pr.__webglTexture, TG = arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, D = arr ? d.depth : 1, n = t.generateMipmaps || t.minFilter > 1006 ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, F = srgb ? BC7S : BC7;
  while (gl.getError()) { /* not ours */ } const out = gl.createTexture(), blk = gl.createTexture(), pb = gl.createBuffer(), bw = w >> 2, bh = h >> 2;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, blk); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, bw, bh); gl.bindTexture(TG, out); if (arr) gl.texStorage3D(TG, n, F, w, h, D); else gl.texStorage2D(TG, n, F, w, h); const bad = gl.getError();
  gl.bindTexture(TG, src); const par = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].map(k => [k, gl.getTexParameter(TG, k)]), ax = gl.getExtension('EXT_texture_filter_anisotropic'), an = ax ? gl.getTexParameter(TG, ax.TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  if (!bad) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, blk, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.colorMask(true, true, true, true); gl.useProgram(P.p); gl.bindVertexArray(X.vao); gl.uniform1i(P.T, 0); gl.uniform1i(P.S, srgb ? 1 : 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); gl.bufferData(gl.PIXEL_PACK_BUFFER, bw * bh * 16, gl.STREAM_COPY);
    for (let l = 0; l < n; l++) { const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l), cw = Math.ceil(lw / 4), ch = Math.ceil(lh / 4), sz = cw * ch * 16; gl.viewport(0, 0, cw, ch); gl.uniform1i(P.L, l); for (let z = 0; z < D; z++) {
      gl.bindTexture(TG, src); gl.uniform1i(P.Z, z); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); gl.readPixels(0, 0, cw, ch, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pb); gl.bindTexture(TG, out);
      if (arr) gl.compressedTexSubImage3D(TG, l, 0, 0, z, lw, lh, 1, F, sz, 0); else gl.compressedTexSubImage2D(TG, l, 0, 0, lw, lh, F, sz, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); } }
    gl.bindTexture(TG, out); for (const [k, v] of par) gl.texParameteri(TG, k, v); if (ax && an > 1) gl.texParameterf(TG, ax.TEXTURE_MAX_ANISOTROPY_EXT, an); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const err = bad || gl.getError(); gl.bindVertexArray(null); gl.deleteTexture(blk); gl.deleteBuffer(pb);
  if (err) { console.warn('texpack: kept raw', t.name, err); gl.deleteTexture(out); X.ok = false; } else { gl.deleteTexture(src); pr.__webglTexture = out; packStats.n++; const full = w * h * D * 4 * (n > 1 ? 4 / 3 : 1); packStats.before += full; packStats.after += full / 4; }
  R.resetState(); done(); return !err;
}
// ---------------------------------------------------------------- everything else that arrives as a picture (people, heroes, litter, churches, standards)
const seen = new WeakSet(), PIC = /\.(webp|jpe?g|png)$/i; let queue = [];
const picture = d => d && (d instanceof HTMLImageElement ? d.complete && d.naturalWidth > 0 : typeof ImageBitmap !== 'undefined' && d instanceof ImageBitmap);
function look(t, out) { if (!t?.isTexture || seen.has(t) || t.isRenderTargetTexture || t.userData.raw) return; const d = t.source?.data; if (!d || !t.version) return; if (!picture(d) && !(d instanceof HTMLCanvasElement && PIC.test(t.name))) return; if (d.width * d.height < 262144) return; seen.add(t); t.addEventListener('dispose', again); out.push(t); }
function again(e) { e.target.removeEventListener('dispose', again); seen.delete(e.target); } // dropped with its level: uploaded raw if it returns, so look at it afresh
function fresh(e) { e.target.removeEventListener('dispose', fresh); known.delete(e.target); }
/** find pictures in the scene that are still raw; n = how many to squeeze now (all behind a black screen, one at a time in play) */
export function sweepTextures(root, n = Infinity) {
  if (!canPack()) return 0; const P = G.renderer.properties;
  if (!queue.length && root) root.traverse(o => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (known.has(m)) continue; for (const k of MAPS) look(m[k], queue); for (const k in m.uniforms || {}) look(m.uniforms[k]?.value, queue); const u = P.get(m).uniforms; if (u) { known.add(m); m.addEventListener('dispose', fresh); for (const k in u) look(u[k]?.value, queue); } } });
  let c = 0; while (queue.length && c < n) { const t = queue.pop(), d = t.source.data; if (!picture(d) && !(d instanceof HTMLCanvasElement)) continue; packTexture(t, { free: !(d instanceof HTMLImageElement) }); c++; } return c; // <img> elements stay: the browser drops their decoded pixels by itself, and a disposed texture can come back from them
}
const known = new WeakSet(), MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap'];
/** once a frame: pictures of people who have just walked in */
let tickN = 0; export function packTick() { if (queue.length || ++tickN % 45 === 0) sweepTextures(G.scene, G.test ? Infinity : 1); }
