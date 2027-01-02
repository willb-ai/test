// GPU grass: camera-following tiles of blades, three detail rings, wind fronts, parted by feet and hooves. Owner: terrain.
import * as THREE from 'three';
import { G, rng } from '../core/ctx.js';
import { patchToon } from '../render/materials.js';
import { COMMON } from './terrain_glsl.js';
const T = 8, PUSH = 8;
const KINDS = { lush: { h: 0.44, w: 0.021, clump: 9, spread: 0.34, lean: 0.5, dens: 84, patch: 0.55 }, ichu: { h: 0.78, w: 0.019, clump: 26, spread: 0.15, lean: 0.8, dens: 74, patch: 0.9 }, dune: { h: 0.62, w: 0.018, clump: 18, spread: 0.13, lean: 0.75, dens: 30, patch: 0.8 } };
function tile(K, k, n, hi) { // n blades; order in the list = order in which they survive with distance
  const R = rng(91), nc = Math.ceil(K / k.clump), cl = []; for (let i = 0; i < nc; i++) cl.push([R() * T, R() * T, R()]);
  const vs = hi ? 5 : 3, P = new Float32Array(n * vs * 3), A = new Float32Array(n * vs * 4), B = new Float32Array(n * vs * 4), idx = []; let o = 0;
  for (let i = 0; i < n; i++) {
    const c = cl[Math.floor(R() * nc)], a = R() * 6.283, d = Math.sqrt(R()) * k.spread * (0.7 + c[2] * 0.7), x = (c[0] + Math.cos(a) * d + T) % T, z = (c[1] + Math.sin(a) * d + T) % T, f = i / K, r = R(), lean = k.lean * (0.35 + 0.9 * d / k.spread) * (0.6 + 0.8 * R()), q = o;
    // Each blade consumes exactly the same RNG sequence in every detail ring.
    // A random draw per vertex regenerated the entire tile at the first switch.
    const angle = a + (R() - 0.5) * 0.001;
    const rows = hi ? [[-1, 0], [1, 0], [-0.78, 0.45], [0.78, 0.45], [0, 1]] : [[-1, 0], [1, 0], [0, 1]];
    for (const [s, t] of rows) { P.set([s, t, r], o * 3); A.set([x, z, f, angle], o * 4); B.set([lean, c[2], r, 0], o * 4); o++; }
    hi ? idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q + 2, q + 3, q + 4) : idx.push(q, q + 1, q + 2);
  }
  return { P, A, B, idx };
}
export function createGrass({ base, opts, quality, half, size, tileMax, group }) {
  const k = { ...(KINDS[opts.kind] || KINDS.lush) }; if (opts.height) k.h = opts.height; const q = [0.42, 0.8, 1.35][quality] * (opts.density ?? 1), K = Math.max(60, Math.round(T * T * k.dens * q)), f2 = 0.30, f3 = 0.085, r1 = [15, 22, 30][quality], r2 = [36, 54, 72][quality], r3 = [75, 120, 170][quality];
  const push = []; for (let i = 0; i < PUSH; i++) push.push(new THREE.Vector4(0, -999, 0, 0.1));
  const tint = opts.color ? new THREE.Color(opts.color) : null;
  const u = { ...base, gtGr: { value: new THREE.Vector4(k.h, k.w, k.patch, 0) }, gtRr: { value: new THREE.Vector4(r1, r2, r3, 0) }, gtFf: { value: new THREE.Vector4(f2, f3, 0, 0) }, gtPush: { value: push }, gtTint: { value: tint ? new THREE.Vector4(tint.r, tint.g, tint.b, 0.72) : new THREE.Vector4(1, 1, 1, 0) } };
  const vPars = '#define GT_VERT\n' + COMMON + `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aT; uniform vec4 gtGr, gtRr, gtFf, gtTint; uniform vec4 gtPush[${PUSH}]; varying vec4 gtCr; varying vec4 gtCt; varying vec3 gtGn;
`;
  const vert = `
{
  vec2 r = aA.xy - ${(T / 2).toFixed(1)}; if (aT.z > 1.5) r = -r; if (mod(aT.z, 2.) > .5) r = vec2(-r.y, r.x);
  vec2 p = aT.xy + r; float h0 = fract(sin(dot(aT.xy, vec2(12.9898, 78.233)) + position.z * 91.7) * 43758.5453), d = distance(p, cameraPosition.xz);
  vec4 gm = textureLod(gtG, (p + gtI.x) / gtI.y, 0.);
  float kp = mix(1., gtFf.x, smoothstep(gtRr.x * .35, gtRr.x * .97, d)); kp = mix(kp, gtFf.y, smoothstep(gtRr.x, gtRr.y * .97, d));
  float pn = textureLod(gtZ, p * .047 + .2, 0.).r * .55 + textureLod(gtZ, p * .17, 0.).r * .45, thin = mix(1., smoothstep(.34, .60, pn), gtGr.z); // it grows in drifts, with bare earth and stones between
  float live = smoothstep(0., min(.23, kp * .8), kp - aA.z) * smoothstep(0., .12, gm.r * 1.12 * thin - h0) * (1. - smoothstep(gtRr.z * .62, gtRr.z * .98, d));
  if (live < .02) { transformed = vec3(0., -9999., 0.); gtCr = gtCt = vec4(0.); gtGn = vec3(0., 1., 0.); }
  else {
    vec4 nn = textureLod(gtN, ((p + gtI.x) / gtI.y * gtI.z + .5) / (gtI.z + 1.), 0.); gtGn = normalize(vec3(nn.x, sqrt(max(.01, 1. - dot(nn.xy, nn.xy))), nn.y));
    float y = gtGround(p), big = textureLod(gtZ, p * .021, 0.).r, hh = gtGr.x * (gm.g * 2.) * (.50 + .62 * h0 + .75 * step(.965, h0)) * (.50 + .95 * big) * mix(1., .62 + .5 * thin, gtGr.z), t = position.y;
    float a = aA.w + aT.z * 1.5708; vec2 dir = vec2(cos(a), sin(a)); vec2 toC = normalize(cameraPosition.xz - p + 1e-4), sd = vec2(-dir.y, dir.x), cs = vec2(-toC.y, toC.x); if (dot(sd, cs) < 0.) sd = -sd; sd = normalize(mix(sd, cs, .62));
    float ws = length(uWind); vec2 wd = ws > .001 ? uWind / ws : vec2(1., 0.); float gust = gtGust(p), fl = sin(uTime * (3.1 + h0 * 2.2) + p.x * 1.3 + p.y * 1.7 + h0 * 6.);
    vec2 bend = dir * aB.x * (1. - .25 * big) + wd * (.10 + .24 * ws + gust * (.38 + .24 * ws)) * (.75 + .5 * h0) + (wd * .6 + sd) * fl * .055 * (.5 + ws + gust); float press = 0.;
    for (int i = 0; i < ${PUSH}; i++) { vec4 q = gtPush[i]; vec2 dl = p - q.xz; float l = length(dl), f = (1. - smoothstep(q.w * .25, q.w, l)) * (1. - smoothstep(.9, 2., abs(q.y - y))); bend += dl / max(l, .05) * f * 1.5; press = max(press, f); }
    hh *= 1. - .55 * press; float bl = length(bend), ang = min(bl, 1.9); vec2 bd = bl > .001 ? bend / bl : dir; float th = ang * t * (.5 + .5 * t);
    float wide = gtGr.y * (.75 + .6 * h0) * inversesqrt(kp) * mix(1., 1.35, smoothstep(gtRr.x, gtRr.z, d)) * (gm.b > .5 ? .85 : 1.);
    transformed = vec3(p.x, y - .03, p.y) + vec3(bd.x * sin(th), cos(th * .85), bd.y * sin(th)) * hh * t + vec3(sd.x, 0., sd.y) * position.x * wide * live;
    vec3 gc = gtGrassCol(p, gm.b); float h1 = fract(h0 * 57.3 + aB.y * 9.1), h2 = fract(h0 * 131.7); gc *= .72 + .5 * h1; vec3 tip = gc * 1.18; tip = mix(tip, gtP[5], (.14 + gm.b * .5) * h1); tip = mix(tip, gtP[4] * vec3(1.05, .92, .72), step(.72, h2) * .75); gc = mix(gc, gtP[3] * .8, step(.80, h2) * .5); // dead straw among the living
    tip = mix(tip, gtTint.rgb, gtTint.a * (.6 + .4 * h0)); vec3 rt = gc * mix(.40, 1., smoothstep(gtRr.x * .5, gtRr.y, d)); rt = mix(rt, gtTint.rgb * .6, gtTint.a * .5); tip = mix(tip, gc * 1.04, smoothstep(gtRr.y * .6, gtRr.z * .9, d) * .75);
    gtCr = vec4(rt, t); gtCt = vec4(tip * (1. + gust * .22 + (h0 - .5) * .2), gust);
  }
}
`;
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gtGn, 0.)).xyz);'); };
  patchToon(mat, { rim: 0, surf: 'none', rough: 0.7, translucent: true, uniforms: u, vertexPars: vPars, vertexCode: vert, fragPars: 'varying vec4 gtCr; varying vec4 gtCt; varying vec3 gtGn;', colorCode: 'diffuseColor.rgb = mix(gtCr.rgb, gtCt.rgb, smoothstep(.0, .95, gtCr.a));', key: 'gtgrass' });
  const max = [90, 260, 900], rings = [K, Math.round(K * f2), Math.round(K * f3)].map((n, i) => {
    const d = tile(K, k, Math.max(8, n), i === 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(d.P, (_, n) => n % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aA', new THREE.BufferAttribute(d.A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(d.B, 4)); g.setIndex(new THREE.BufferAttribute(new (d.P.length / 3 > 65535 ? Uint32Array : Uint16Array)(d.idx), 1));
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max[i] * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', a); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = 'grass' + i; m.userData.noOutline = true; m.userData.grass = true; group.add(m); return { m, g, a, n: 0, max: max[i] };
  });
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), box = new THREE.Box3(), nt = Math.ceil(size / T);
  return {
    mat, rings, kind: opts.kind || 'lush', radius: r3,
    refresh(cam) {
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); for (const r of rings) r.n = 0; const cx = cam.position.x, cz = cam.position.z, i0 = Math.max(0, Math.floor((cx - r3 + half) / T)), i1 = Math.min(nt - 1, Math.floor((cx + r3 + half) / T)), j0 = Math.max(0, Math.floor((cz - r3 + half) / T)), j1 = Math.min(nt - 1, Math.floor((cz + r3 + half) / T));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const o = (j * nt + i) * 3; if (tileMax[o] <= 0) continue; const x = i * T - half, z = j * T - half, dx = Math.max(x - cx, 0, cx - x - T), dz = Math.max(z - cz, 0, cz - z - T), d = Math.hypot(dx, dz); if (d > r3) continue;
        box.min.set(x - 0.5, tileMax[o + 1] - 0.2, z - 0.5); box.max.set(x + T + 0.5, tileMax[o + 2] + 1.4, z + T + 0.5); if (!fr.intersectsBox(box)) continue;
        const r = rings[d < r1 ? 0 : d < r2 ? 1 : 2]; if (r.n >= r.max) continue; r.a.array.set([x + T / 2, z + T / 2, (i * 7 + j * 13 + (i * j)) & 3], r.n++ * 3);
      }
      for (const r of rings) { r.g.instanceCount = r.n; r.m.visible = r.n > 0; r.a.clearUpdateRanges(); r.a.addUpdateRange(0, r.n * 3); r.a.needsUpdate = true; }
    },
    update() { // who is standing in it
      const c = G.camera.position; let n = 0; const P = G.player; if (P) { const r = P.horse || P.state === 'ride' ? 1.9 : 1.05; push[n++].set(P.pos.x, P.pos.y, P.pos.z, r); }
      for (const a of G.actors) { if (n >= PUSH) break; if (a === P || a.removed || !a.pos) continue; const dx = a.pos.x - c.x, dz = a.pos.z - c.z; if (dx * dx + dz * dz > 700) continue; push[n++].set(a.pos.x, a.pos.y, a.pos.z, a.seat || (a.height || 0) > 2 ? 1.7 : 0.9); }
      while (n < PUSH) push[n++].set(0, -999, 0, 0.1);
    },
    push, dispose() { for (const r of rings) r.g.dispose(); mat.dispose(); },
  };
}
