// Atahualpa, the Sapa Inca. The user's own generated model (assets/CREDITS.md), kept at full resolution and skinned to the shared rig by tools/blender/sapa_model.py.
// createSapa(spec) returns the same object as createHuman(), so every scene, clip and cutscene can use him. preloadSapa() must have run before (both human.js files do it with their own preload).
// spec: {sapa: 'court'|'litter'|'captive'|'last', height}. Parts of assets/people/sapa.hmz: body (his own atlas), face (own map, real lids and mouth), reg (modelled tassels, gold, feathers stay in body).
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { createBody } from './body/skeleton.js';
import { createAnimator } from './anim.js';
import { createFace } from './body/face.js';
import { eyeGeo, eyeMaterial } from './body/skin.js';
import { loadHmz, loadImage, once, get } from './body/load.js';
import { createWeapon } from './weapons.js';
import { patchCinematic } from '../render/materials.js';
const EXPR = ['blinkL', 'blinkR', 'squint', 'wide', 'browIn', 'browOut', 'browDown', 'smile', 'frown', 'press', 'pucker', 'stretch', 'snarl', 'part', 'flare', 'neck'];
const tex = (n, srgb) => once('sapa:' + n, async () => { const t = new THREE.Texture(await loadImage(n)); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.name = n; t.needsUpdate = true; return t; });
let job = null; export function preloadSapa() {
  return job ||= (async () => { const H = await loadHmz('sapa'); await Promise.all(H.maps.flatMap(m => ['col', 'nrm', 'orm'].map(k => tex(`sapa_${m}_${k}.webp`, k === 'col')))); return H; })();
}
export const sapaReady = () => !!get('sapa');

// ------------------------------------------------------------------ geometry
const geos = new Map();
function geoOf(name) {
  let g = geos.get(name); if (g) return g; const H = get('sapa'), a = H.a, p = a[name + '_pos']; if (!p) return null; const n = p.length / 3, s = H.scale; g = new THREE.BufferGeometry();
  const f = (src, k) => { const o = new Float32Array(src.length); for (let i = 0; i < o.length; i++) o[i] = src[i] * k; return o; };
  g.setAttribute('position', new THREE.BufferAttribute(f(p, s), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a[name + '_nrm'], 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(a[name + '_uv'], 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(a[name + '_si'], 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(a[name + '_sw'], 4, true)); g.setIndex(new THREE.BufferAttribute(a[name + '_idx'], 1));
  g.setAttribute('aRest', g.attributes.position.clone()); if (a[name + '_mat']) g.setAttribute('aMat', new THREE.BufferAttribute(a[name + '_mat'], 4, true)); // mat: r cloth sheen, g skin, b hide group, a spare
  if (a[name + '_rgb']) g.setAttribute('color', new THREE.BufferAttribute(a[name + '_rgb'], 3, true));
  const morph = (H.morphs?.[name] || []); if (morph.length) { g.morphTargetsRelative = true; g.morphAttributes.position = morph.map(m => { const at = new THREE.BufferAttribute(new Float32Array(n * 3), 3), id = a[`${name}_m_${m}_id`], d = a[`${name}_m_${m}_d`], k = m === 'sit' ? H.sitscale : H.mscale; if (id) for (let i = 0; i < id.length; i++) for (let c = 0; c < 3; c++) at.array[id[i] * 3 + c] = d[i * 3 + c] * k; at.name = m; return at; }); if (a[`${name}_m_sit_n`]) { const at = new THREE.BufferAttribute(new Float32Array(n * 3), 3), id = a[`${name}_m_sit_id`], d = a[`${name}_m_sit_n`]; for (let i = 0; i < id.length; i++) for (let c = 0; c < 3; c++) at.array[id[i] * 3 + c] = d[i * 3 + c] / 63; g.morphAttributes.normal = [at]; } }
  geos.set(name, g); return g;
}

// ------------------------------------------------------------------ material: his own maps, the game's light. Red of the orm map names the stuff: 1 skin, .8 emerald, .55 cumbi cloth and feather, .35 the bat-hair mantle, .15 hair, 0 leather and metal
const VP = 'uniform float uDrop; attribute vec3 aRest; attribute vec4 aMat; varying vec3 vRest; varying vec4 vMat; varying vec2 vRM;\n', VC = 'vRest = aRest; vMat = aMat; vRM = uv;\n';
const FP = `varying vec3 vRest; varying vec4 vMat; varying vec2 vRM; uniform vec3 uFlash; uniform float uStain; float sKeep = 0., sId, sCloak, sEm, sWine = 0., sFr = 0.;
float h3(vec3 q){ return fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
uniform vec4 uHideA;
float sN(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec2 k = vec2(0., 1.);
return mix(mix(mix(h3(i), h3(i + k.yxx), f.x), mix(h3(i + k.xyx), h3(i + k.yyx), f.x), f.y), mix(mix(h3(i + k.xxy), h3(i + k.yxy), f.x), mix(h3(i + k.xyy), h3(i + k.yyy), f.x), f.y), f.z); }
`;
const COL = `sId = texture2D( roughnessMap, vRoughnessMapUv ).r; sWine = smoothstep( 4.2, 5.6, diffuseColor.r / max( diffuseColor.g, .003 ) ) * smoothstep( .012, .022, diffuseColor.r ) * step( .5, vRest.y ) * step( vRest.y, 1.46 ); sId = mix( sId, .55, step( .5, sWine ) ); /* the tunic is one cloth, also where the scan had baked a shine under the disc */ tSkinW = smoothstep( .88, .98, sId ); sCloak = smoothstep( .24, .32, sId ) * ( 1. - smoothstep( .40, .47, sId ) ); sEm = smoothstep( .70, .76, sId ) * ( 1. - smoothstep( .84, .90, sId ) );
float sCl = smoothstep( .24, .32, sId ) * ( 1. - smoothstep( .62, .70, sId ) ); tSheenW = sCl * mix( .5, .42, sCloak ); tDetK = smoothstep( .24, .32, sId ) * ( 1. - smoothstep( .575, .60, sId ) ) * mix( .5, .26, sCloak );
{ float n = sN( vRest * vec3( 900., 60., 900. ) ); diffuseColor.rgb *= 1. + sCloak * ( n - .5 ) * .9; if ( sEm > .01 ) { float e = sN( vRest * 160. ) * .6 + sN( vRest * 520. ) * .4; diffuseColor.rgb *= mix( 1., .45 + 1.15 * e, sEm ); tRough += sEm * ( e - .35 ) * .45; }
  float sH = smoothstep( .08, .12, sId ) * ( 1. - smoothstep( .18, .24, sId ) ); if ( sH > .01 ) { float a = atan( vRest.x, vRest.z - .026 ), n2 = sN( vec3( a * 70., vRest.y * 9., length( vRest.xz ) * 40. ) ) * .6 + sN( vec3( a * 190., vRest.y * 14., 3. ) ) * .4; diffuseColor.rgb *= 1. + sH * ( n2 - .5 ) * 1.5; tRough += sH * ( .5 - n2 ) * .35; } }`;
/** parts that are not worn: reg tags 1 fringe and llautu, 2 spools, 6 disc; body: feathers, gold on wrists and feet */
const HIDE = { court: [0, 0, 0, 0], litter: [0, 0, 0, 0], captive: [0, 0, 0, 1], last: [1, 0, 1, 1] };
const HID = `{ float tg = vMat.b * 8.; if (  ( uHideA.x > .5 ? abs( tg - 1. ) < .3 : abs( tg - .5 ) < .2 ) || ( uHideA.y > .5 && abs( tg - 2. ) < .4 ) || ( uHideA.z > .5 && abs( tg - 6. ) < .4 ) ) discard; }`;
const LIGHT = `{ // nap of bat hair: a narrow silk glint across the strands, a soft dark bloom at grazing angles
  vec3 V = normalize( cameraPosition - tWP ), T = normalize( vec3( 0., 1., 0. ) - tN * tN.y + 1e-4 ); float tl = dot( T, uSunDir ), tv = dot( T, V ); float k = pow( max( 0., sqrt( max( 0., 1. - tl * tl ) ) * sqrt( max( 0., 1. - tv * tv ) ) - tl * tv ), 26. );
  tOut += sCloak * k * tLit * uSunColor * vec3( .024, .018, .014 ); tOut += sEm * uSunColor * tLit * vec3( .004, .05, .028 ) * pow( 1. - abs( dot( tN, V ) ), 2. ); { float q = dot( tOut, vec3( .3, .5, .2 ) ); if ( q > .8 ) tOut *= ( .8 + .45 * ( 1. - exp( ( .8 - q ) * 1.2 ) ) ) / q; } /* gold stays gold: no white-out */ tOut += uFlash;
  if ( uStain > .001 ) {
    // Bounce from the pale paving into the recess of the litter. Preserve
    // the scan's modelling rather than tinting every warm face in the plaza.
    float mt = smoothstep(.35, .75, metalnessFactor) * (1. - sEm);
    float skin = tSkinW * (1. - mt);
    float red = max(sWine, sFr) * (1. - mt);
    float l0 = dot(tOut, vec3(.2126, .7152, .0722));
    tOut = mix(tOut, (l0 + .045 * tNV) * vec3(1.52, .94, .095), mt * .88 * uStain);
    vec3 bounce = sqrt(max(tAlb, vec3(0.))) * (.09 + .15 * tNV);
    tOut = mix(tOut, tOut * vec3(1.16, .99, .82) + bounce, skin * uStain);
    tOut = mix(tOut, (l0 * 1.3 + .009) * vec3(3.5, .18, .31), red * .91 * uStain);
    sKeep = max(mt, max(red, skin));
  }
}`;
const STAIN = { value: 0 };
function material(map, kind) {
  const u = { uStain: STAIN, uDrop: { value: 0 }, uFlash: { value: new THREE.Color(0, 0, 0) }, uHideA: { value: new THREE.Vector4(...(HIDE[kind] || HIDE.court)) } }; let m;
  if (map) m = new THREE.MeshStandardMaterial({ map: get(`sapa:sapa_${map}_col.webp`), normalMap: get(`sapa:sapa_${map}_nrm.webp`), normalScale: new THREE.Vector2(1, -1), roughnessMap: get(`sapa:sapa_${map}_orm.webp`), metalnessMap: get(`sapa:sapa_${map}_orm.webp`), roughness: 1, metalness: 1, side: map === 'body' ? THREE.DoubleSide : THREE.FrontSide });
  else m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.userData.u = u;
  m.onBeforeCompile = (s, renderer) => {
    // In the HDR target the sign is free. Keep the ambient fraction in
    // the magnitude so occlusion and white balance still work normally.
    if (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')) {
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\nif (sKeep > .45) gl_FragColor.a = -gl_FragColor.a;');
    }
    s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n{ float fl = .004 + .012 * clamp( aRest.y * 20., 0., 1. ); float fy = transformed.y + uDrop; transformed.y = fy < fl ? fl + ( fy - fl ) * .04 - uDrop : transformed.y; }');
    if (map === 'body') s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .84, sWine); metalnessFactor *= 1. - sWine;');
    if (!map) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  patchCinematic(m, { skinned: true, sheen: 1, skin: true, paint: 0, rim: .12, surf: 'cloth', detail: map === 'body' ? .8 : 0, vertexPars: VP, vertexCode: VC, fragPars: FP, uniforms: u, key: 'sapa7' + map, colorCode: map ? COL + (map === 'body' ? ' if ( uHideA.w > .5 && ( vMat.b > .5 || vRest.y > 1.752 ) ) discard;' : '') : HID + 'sCloak = 0.; sEm = 0.; tSkinW = vMat.g; tSheenW = vMat.r; tDetK = 0.; if ( abs( vMat.b * 8. - 7. ) < .4 ) { diffuseColor.rgb = vec3( .0545, .0064, .0102 ) * ( .80 + .22 * sN( vRest * vec3( 900., 900., 300. ) ) ); tSheenW = .20; sFr = 1.; } { float n = sN( vRest * 1500. ), n2 = sN( vRest * 260. ); diffuseColor.rgb *= 1. + vMat.g * ( ( n - .5 ) * .16 + ( n2 - .5 ) * .18 ); tRough += vMat.g * ( .5 - n ) * .22; }', lightCode: LIGHT }); if (m.userData.toon.uDet) m.userData.toon.uDet.value.x = 1 / .030; return m;
}

// ------------------------------------------------------------------ instance
let auto = 1; const V3 = new THREE.Vector3(), STRAP = { rodela: 1, rodela_wood: 1, adarga: 1, shield_inca: 1, shield: 1 };
export function createSapa(spec = {}) {
  const H = get('sapa'); if (!H) { console.warn('sapa: not preloaded'); return null; }
  const seed = spec.seed ?? auto++, kind = spec.sapa === true || !spec.sapa ? 'court' : spec.sapa, height = spec.height || 1.74, body = createBody(H, H.joints || {}, height), B = body.bones, k = body.k, root = body.root, meshes = [], mats = {}, face = createFace(EXPR, seed, spec.rest || null);
  face.calm = true; let lod = -1, vis = true, flashT = 0, born = true, h; const gripT = { L: 0, R: 0 };
  const matOf = n => mats[n || 'reg'] ||= n === 'eyes' ? eyeMaterial({ iris: '#2a150a', iris2: '#4a2a14', sclera: '#c3b3a6', red: .75, irisR: .5, pupil: .34 }) : material(n, kind);
  function setLod(q) {
    if (q === lod) return; lod = q; for (const m of meshes) root.remove(m); meshes.length = 0; if (kind === 'last') q = 0; const P = q ? [['l' + q, H.maps[0]]] : H.parts.map(p => [p.name, p.map]);
    const add = (geo, mt, name) => { const m = new THREE.SkinnedMesh(geo, mt); m.name = name; m.castShadow = name !== 'eyes'; m.receiveShadow = true; m.frustumCulled = true; m.bind(body.skeleton, body.bindMatrix); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95 * k, 0), 1.6 * k); m.computeBoundingSphere = () => {}; if (geo.morphAttributes.position) { m.updateMorphTargets(); } root.add(m); meshes.push(m); };
    for (const [n, map] of P) { const g = geoOf(n); if (g) add(g, matOf(map), n); }
    if (!q && G.quality < 2 && kind !== 'last' && geoOf('l1')) { for (const m of meshes) m.castShadow = false; add(geoOf('l1'), mats.shade ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 'l1'); const m = meshes[meshes.length - 1]; m.receiveShadow = false; m.userData.shade = true; } // his shadow does not need two hundred thousand triangles
    if (!q && H.joints?.eyeL) { let g = geos.get('eyes'); if (!g) geos.set('eyes', g = eyeGeo({ joints: H.joints, eyeR: H.eyeR }, .47, H.bones)); add(g, matOf('eyes'), 'eyes'); }
  }
  const mounts = {}; for (const [S, sg] of [['L', 1], ['R', -1]]) { const o = new THREE.Object3D(); o.name = 'mount' + S; o.position.set(-sg * .024 * k, -.083 * k, .004 * k); B['hand' + S].add(o); mounts[S] = o; }
  const setFlash = (c, a) => { for (const n in mats) mats[n].userData.u?.uFlash.value.set(c).multiplyScalar(a); };
  // where is the seat? Litters and the stool at Baños anchor him by the seat; the floor is lower
  let drop = 0, look = 0, cushion = null;
  function place(dt) {
    if ((look -= dt) < 0) { look = .4; const a = G.actors?.find(o => o.human === h), T = G.L?.B?.anchors?.throne; h.drop = a?.anchor ? .45 : a && T && Math.hypot(a.pos.x - T.x, a.pos.z - T.z) < .4 && Math.abs(a.pos.y - T.y) < .2 ? .21 : 0; h._stool = h.drop === .21; }
    drop = h.drop * h.sit; for (const n in mats) if (mats[n].userData.u?.uDrop) mats[n].userData.u.uDrop.value = drop;
    if (h._stool && !cushion) { cushion = pad(k); root.add(cushion); } if (cushion) { cushion.visible = h._stool && h.sit > .5; }
  }
  h = {
    root, bones: B, height, held: { R: null, L: null }, spec: { ...spec, sapa: kind }, seed, skeleton: body.skeleton, mounts, face, kind, sapa: true, /** 0 upright, 1 the seated fall of the cloth */ sit: 0, /** his own poses over the animator: 0..1 */ pose: { stand: 0, sit: 0, raise: 0 }, /** metres he is let down when seated, for sets that put his root on the seat instead of on the floor (litter, the stool at Baños); found by itself */ drop: 0, /** sit and stand on their own when the animator sits or stands (off: false) */ follow: true, /** extra pose after the animator, before the bones are solved: f(bones, dt) */ over: null, /** how far the mantle follows the cloak solver */ sway: .35,
    get auto() { return face.auto; }, set auto(v) { face.auto = v; },
    equip(side, kd) { const o = h.held[side]; if (o) { o.parent?.remove(o); h.held[side] = null; } if (kd) { const w = createWeapon(kd); w.userData.kind ||= kd; (w.userData.shield || STRAP[kd] ? B['hand' + side] : mounts[side]).add(w); h.held[side] = w; w.visible = vis; } gripT[side] = kd ? 1 : 0; return h.held[side]; },
    setGrip(side, v) { gripT[side] = v; }, setHat() {}, get hat() { return null; },
    expression(n) { face.set(n); }, get expr() { return face.name; }, talk(s = 1.5) { face.talk(s); }, blink() { face.blink(); }, gaze(x, y, hold) { face.gaze(x, y, hold); },
    flash(c = '#ffffff', dur = .12) { flashT = dur; setFlash(c, .8); }, setVisible(v) { vis = v; root.visible = v; },
    headPos(out = new THREE.Vector3()) { B.head.updateWorldMatrix(true, false); return out.set(0, .05 * k, .06 * k).applyMatrix4(B.head.matrixWorld); },
    update(dt) {
      STAIN.value = G.pipeline?.grade?.duo ?? 0; const shown = root.visible; if (h.sit > .5) root.visible = false; h.anim.update(dt); root.visible = shown; /* seated: the animator must not look for ground under his feet */ if (flashT > 0 && (flashT -= dt) <= 0) setFlash('#000', 0);
      if (h.follow) { const st = h.anim.stance, cl = h.anim.current, seated = st === 'sit' || /^sit/.test(cl || ''), K = born ? 1 : 1 - Math.exp(-3.2 * dt), to = (k, v) => h.pose[k] += (v - h.pose[k]) * K; born = false; h.sit += ((seated ? 1 : 0) - h.sit) * K; to('sit', seated && (cl === 'sit' || /^sit_throne/.test(cl)) ? 1 : 0); to('stand', !seated && st === 'relaxed' && /^(idle|walk|relaxed)/.test(cl || 'idle') ? 1 : 0); }
      for (const n in POSES) lay(B, POSES[n], h.pose[n]);
      for (const n of ['cloak1', 'cloak2', 'cloak3']) B[n].quaternion.slerp(ID, 1 - h.sway * (1 - h.sit)); if (h.sit) { B.skirtF.quaternion.slerp(ID, h.sit); B.skirtB.quaternion.slerp(ID, h.sit); }
      root.getWorldPosition(V3); const cam = G.camera, d = cam ? V3.distanceTo(cam.position) * Math.tan((cam.fov || 50) * Math.PI / 360) / .52 : 5, q = h.forceLod ?? (!H.lods ? 0 : d < (G.quality === 0 ? 4.5 : G.mode === 'play' && G.quality === 1 ? 6 : 10) ? 0 : d < 28 ? 1 : 2); if (q !== lod && (lod < 0 || q < lod || h.forceLod != null || d > [11, 31, 1e9][lod])) setLod(q);
      h.over?.(B, dt); place(dt); B.hips.position.y -= drop; if (h._stool) B.hips.position.z -= .09 * h.sit; body.solve(); for (const m of meshes) { const N = H.morphs?.[m.name]; if ((lod || m.userData.shade) && N) m.morphTargetInfluences[0] = h.sit; } if (lod) return; const o = face.update(dt); B.jaw.rotation.x = o.jaw * .6; // he barely opens his mouth
      for (const S of 'LR') B['eye' + S].rotation.set(-o.gy, o.gx, 0);
      for (const m of meshes) { const N = H.morphs?.[m.name]; if (N && !m.userData.shade) for (let i = 0; i < N.length; i++) m.morphTargetInfluences[i] = N[i] === 'sit' ? h.sit : face.weights[EXPR.indexOf(N[i])] || 0; }
    },
    dispose() { for (const m of meshes) root.remove(m); meshes.length = 0; for (const n in mats) mats[n].dispose(); body.skeleton.dispose(); }, _meshes: meshes, setLod,
  };
  h.anim = createAnimator(h); setLod(0); return h;
}
/** folded cloths of cumbi on the low stool, under him */
function pad(k) { const g = new THREE.BoxGeometry(.40, .20, .30, 12, 6, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.sin((y + .085) / .17 * Math.PI * 4) ** 2 * .012; p.setXYZ(i, x - Math.sign(x) * (f * (Math.abs(x) > .19 ? 1 : 0)), y - .012 * (x * x * 12 + z * z * 16) * (y > 0 ? 1 : 0), z - Math.sign(z) * (f * (Math.abs(z) > .14 ? 1 : 0))); } g.computeVertexNormals(); const m = new THREE.Mesh(g, patchCinematic(new THREE.MeshStandardMaterial({ color: '#4a0f18', roughness: .9 }), { surf: 'cloth', sheen: .5 })); m.position.set(0, .13, -.07); m.castShadow = m.receiveShadow = true; m.scale.setScalar(k); return m; }
// poses laid over the animator: bone -> [x, y, z] euler in the rig's frames. stand: his own stance, arms a little away from the body; sit: back straight, hands flat on the thighs
export const POSES = {
  stand: { upperArmL: [.02, 0, .20], upperArmR: [.02, 0, -.20], foreArmL: [-.28, .25, 0], foreArmR: [-.28, -.25, 0], handL: [0, -.9, 0], handR: [0, .9, 0] },
  sit: { upperArmL: [-.42, 0, .22], upperArmR: [-.42, 0, -.22], foreArmL: [-.62, -1.2, -.05], foreArmR: [-.62, 1.2, .05], handL: [-.45, 0, 0], handR: [-.45, 0, 0] },
  raise: { upperArmR: [-.72, 0, -.20], foreArmR: [-1.25, .35, .10], handR: [.25, 0, 0] },
};
const QP = new THREE.Quaternion(), EU = new THREE.Euler(), ID = new THREE.Quaternion();
function lay(B, P, w) { if (w > .001) for (const n in P) B[n].quaternion.slerp(QP.setFromEuler(EU.set(...P[n])), w); }
