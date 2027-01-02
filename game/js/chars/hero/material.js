// The scans' own maps in the game's light. aMat (per vertex): r skin, g hair/beard, b metal, a occlusion. orm texture: G roughness, B metal.
// Every surface gets its own close-up grain on top of the baked maps: weave on cloth (the game's own detail layer), pores on bare skin of the body, fine dents on iron.
import * as THREE from 'three';
import { patchCinematic } from '../../render/materials.js';
import { heroTex, mapName } from './asset.js';
const V = v => ({ value: v });
const VP = 'attribute vec4 aMat; varying vec4 vMat; varying vec3 vHP;\n#ifdef HERO_INST\nattribute vec4 aTint; attribute vec4 aTint2; varying vec4 vTint; varying vec4 vTint2;\n#endif\n', VC = 'vMat = aMat; vHP = position;\n#ifdef HERO_INST\nvTint = aTint; vTint2 = aTint2;\n#endif\n';
const FP = `varying vec4 vMat; varying vec3 vHP; uniform vec3 uFlash, uSkinT, uHairT; uniform vec4 uDye; uniform float uWear, uPlain, uHero, uAge; uniform sampler2D uOldN, uOldC; uniform vec4 uOldM, uNose; uniform vec3 uTrim;
#ifdef HERO_INST
varying vec4 vTint; varying vec4 vTint2;
#endif
float hPl = 0., hCk = 0.;
float hH(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hH(i), hH(i + vec3(1,0,0)), f.x), mix(hH(i + vec3(0,1,0)), hH(i + vec3(1,1,0)), f.x), f.y), mix(mix(hH(i + vec3(0,0,1)), hH(i + vec3(1,0,1)), f.x), mix(hH(i + vec3(0,1,1)), hH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float hStr(vec3 p) { p += .006 * vec3(hN(p * 70.), hN(p * 70. + 9.), hN(p * 70. + 23.)); return hN(p * vec3(1500., 110., 1500.)) * .65 + hN(p * vec3(620., 45., 620.) + 3.) * .35; }
`;
const COLOR = `
float hSk = vMat.r, hHr = vMat.g, hMe = 0., hCl;
#ifdef USE_METALNESSMAP
hMe = smoothstep(.3, .8, texture2D(metalnessMap, vMetalnessMapUv).b);
#endif
{ vec3 c = diffuseColor.rgb; float a = max(c.r, max(c.g, c.b)), b = min(c.r, min(c.g, c.b)), g = smoothstep(.42, .62, (a - b) / max(a, .001)) * smoothstep(.07, .14, dot(c, vec3(.2126, .7152, .0722))) * hHr; hHr -= g; hSk += g; } // bare brow between the locks is skin
hCl = clamp(1. - hSk - hHr - hMe, 0., 1.);
{ // people of one model differ in skin, hair, dye and wear
  vec3 c = diffuseColor.rgb, kS = uSkinT, kH = uHairT; vec4 dy = uDye; float we = uWear; vec3 wp = vHP;
  #ifdef HERO_INST
  kS *= vTint2.rgb; dy = vTint.a > 0. ? vTint : dy; we = vTint2.a; wp += vTint2.rgb * 7.;
  #endif
  float l = dot(c, vec3(.2126, .7152, .0722));
  #ifdef HERO_CHECK
  { // the chessboard of his tunic is woven here, from where the cloth lies on the body: the scan's own squares are scrambled behind and bend when the mesh gets coarse. Its map only tells which cloth is checkered (no red, no gold, no hem)
    vec3 q = textureLod(map, vMapUv, 3.).rgb; float mx = max(q.r, max(q.g, q.b)), sa = (mx - min(q.r, min(q.g, q.b))) / max(mx, .02), y = vHP.y, up = smoothstep(1.08, 1.2, y), k = smoothstep(.572, .578, y) * smoothstep(1.47, 1.43, y) * (1. - smoothstep(mix(.20, .165, up), mix(.235, .185, up), abs(vHP.x))) * (1. - smoothstep(.44, .56, sa)) * (1. - smoothstep(.072, .066, length(vHP.xy - vec2(0., 1.240))) * step(0., vHP.z)) * (1. - smoothstep(.5, .9, hHr));
    vec2 p = vec2(atan(vHP.x / .19, (vHP.z + .01) / .13) * 3.50141, y / .0455) + .09 * vec2(hN(vHP * 34.) - .5, hN(vHP * 34. + 7.) - .5), f = abs(fract(p) - .5), w2 = fwidth(p) * .75 + .012; vec2 sg = smoothstep(-w2, w2, .25 - abs(fract(p * .5) - .5)) * 2. - 1.; float wh = .5 + .5 * sg.x * sg.y, sew = smoothstep(.46, .5, max(f.x, f.y)) * (1. - smoothstep(2., 7., length(vViewPosition))), th = hN(vHP * vec3(900., 260., 900.)), old = hN(vHP * 23.) * .6 + hN(vHP * 61.) * .4;
    vec3 ck = mix(vec3(.016, .014, .015), vec3(.56, .50, .39) * (.78 + .34 * old), wh) * (.86 + .28 * th) * (1. - .35 * sew); c = mix(c, ck, k); l = mix(l, dot(ck, vec3(.2126, .7152, .0722)), k); hCl = max(hCl, k); hSk *= 1. - k; hMe *= 1. - k; hCk = k; }
  #endif
  #if !defined(HERO_INST) || defined(HERO_LIV)
  hPl = 0.; if (uPlain > 0.) { // another livery on the same tunic: only the black and white checks take the dye; above .5 they give way to plain cloth with woven bands
    float mx = max(c.r, max(c.g, c.b)), ch = mx - min(c.r, min(c.g, c.b)), sa = ch / max(mx, .01), box = smoothstep(.50, .53, vHP.y) * smoothstep(1.47, 1.43, vHP.y) * (1. - smoothstep(mix(.20, .165, smoothstep(1.08, 1.2, vHP.y)), mix(.235, .185, smoothstep(1.08, 1.2, vHP.y)), abs(vHP.x))) * (1. - smoothstep(.09, .06, abs(vHP.x)) * smoothstep(1.385, 1.40, vHP.y)) * (1. - smoothstep(.071, .064, length(vHP.xy - vec2(0., 1.240))) * step(0., vHP.z)), y = vHP.y;
    float on = max((1. - smoothstep(.40, .52, sa)) * smoothstep(.05, .09, mx), smoothstep(.17, .11, mx) * (1. - smoothstep(.07, .12, ch))) * box, yo = uPlain > .5 ? smoothstep(.62, .75, sa) * smoothstep(.30, .18, mx) * smoothstep(1.16, 1.2, y) * box * (1. - on) : 0.; dy.a *= max(on, yo); hCl = max(hCl, max(on, yo)); hSk *= 1. - max(on, yo);
    if (uPlain > .5) { hPl = max(on, yo); float gr = (.20 + .05 * hN(vHP * vec3(70., 9., 70.)) + .02 * hN(vHP * 420.)) * (1. - .45 * yo), b = smoothstep(.005, .002, abs(y - .60)) + smoothstep(.005, .002, abs(y - .645)) + smoothstep(.012, .009, abs(y - .622)) * step(.5, fract(atan(vHP.x, vHP.z) * 9.)) + smoothstep(.005, .002, abs(y - 1.02)) + smoothstep(.005, .002, abs(y - 1.08)); b = clamp(b, 0., 1.) * on;
      c = mix(c, mix(vec3(gr), uTrim * .8, b), hPl); l = mix(l, gr, hPl); dy.a *= 1. - b; } }
  #endif
  { float rg = c.r / max(c.g, .004); c = mix(c, vec3(c.r * .92, c.r / 2.15, max(c.b, c.r / 3.4)), smoothstep(1.95, 3.1, rg) * smoothstep(.10, .25, c.r) * .85 * hSk); } // generated skins blush like a rash: hold red to what blood really does
  vec3 w = mix(c, dy.rgb * l * 2.2, dy.a * hCl); w = mix(w, w * kS, hSk); w = mix(w, l * kH, hHr * step(0., kH.r));
  if (we > 0.) {
    // Damp wool darkens at the hem. Keep the shoulder colour under salt spray.
    float n = hN(wp * 9.) * .6 + hN(wp * 31.) * .4;
    float hem = 1. - smoothstep(.06, .65, vHP.y + (n - .5) * .24);
    float d = smoothstep(.52, .92, n + .33 * hem) * we;
    vec3 soil = mix(w * .68, vec3(.15, .097, .052), .16 + .34 * hem);
    w = mix(w, soil, d * (1. - .76 * hSk));
    w *= 1. - .25 * hem * hCl * we;
  }
  if (uAge > 0.) { // the same man twenty years on: hair and beard gone white from the roots, thin pale skin with the marks of sun and years
    float st = .82 + .36 * hN(vHP * vec3(260., 30., 260.)), lh = pow(clamp(l * 7., 0., 1.3), .55); w = mix(w, vec3(.56, .545, .52) * lh * st, hHr * uAge);
    #ifndef HERO_BODY
    { float br = smoothstep(.10, .035, l) * hSk * smoothstep(1.572, 1.580, vHP.y) * smoothstep(1.615, 1.606, vHP.y); w = mix(w, vec3(.30, .29, .275) * (.5 + 5. * l), br * uAge * .8); } // brows are painted on the skin
    #endif
    float sp = smoothstep(.66, .80, hN(vHP * 78.) * .7 + hN(vHP * 190. + 5.) * .3) * smoothstep(.45, .6, hN(vHP * 17. + 3.)), q = dot(w, vec3(.2126, .7152, .0722)); vec3 o = mix(w, vec3(q) * vec3(1.16, .97, .86), .42) * 1.42; o = mix(o, o * vec3(.70, .58, .50), sp * .6);
    #if !defined(HERO_BODY)
    vec2 ou = uOldM.xy + vMapUv * uOldM.zw; vec3 oc = texture2D(uOldC, ou).rgb; float ol = dot(oc, vec3(.2126, .7152, .0722)), om = dot(textureLod(uOldC, ou, 5.).rgb, vec3(.2126, .7152, .0722)); o *= clamp(.25 + .75 * pow(ol / max(om, .02), 1.3), .45, 1.25);
    #endif
    w = mix(w, o, hSk * uAge); }
  #ifndef HERO_BODY
  if (uAge < 0.) { float lo = dot(textureLod(map, vMapUv, 4.5).rgb, vec3(.2126, .7152, .0722)); w *= mix(1., clamp(lo / max(l, .01), .75, 1.7), -uAge * hSk * .75); w = mix(w, w * vec3(1.06, 1.0, .97), -uAge * hSk); } // young skin: the furrows of the scan are filled
  if (uNose.w > 0.) { float d = length((vHP - uNose.xyz) * vec3(.8, .9, .8)), t = smoothstep(.030, .006, d) * (.75 + .5 * hN(vHP * 260.)); w = mix(w, w * vec3(1.16, .62, .58), clamp(t * uNose.w, 0., 1.) * hSk); }
  #endif
  #ifdef HERO_BODY
  float hk = hHr * (1. - smoothstep(.9, 3.2, length(vViewPosition))); if (hk > .01) { float st = hStr(vHP); w = w * mix(1., .5 + st, hk * .85) + hk * .03 * st * st; } // the scan paints locks, not hairs: draw the hairs
  #endif
  #ifdef HERO_MANTLE
  { // Worn madder edging and a double line of ochre braid. Filter both
    // threads to a single muted band as the camera draws back.
    vec2 seam = vec2(.65 * min(vMapUv.x, 1. - vMapUv.x), 1.14 * (1. - vMapUv.y));
    float d = min(seam.x, seam.y), aa = max(.001, .55 * fwidth(d));
    float braid = 1. - smoothstep(.0035 - aa, .0035 + aa, abs(d - .017));
    braid += .75 * (1. - smoothstep(.0015 - aa, .0015 + aa, abs(d - .029)));
    float dye = .74 + .26 * hN(vec3(vMapUv * vec2(73., 185.), 1.));
    w *= mix(.48, 1., smoothstep(.032 - aa, .032 + aa, d));
    w = mix(w, vec3(.38, .175, .046) * dye, min(1., braid) * .82 * (1. - smoothstep(.005, .021, aa)));
  }
  #endif
  diffuseColor.rgb = w * (1. - .9 * vMat.a);
}
tSkinW = hSk; tSheenW = .45 * hCl + .25 * hHr; tDetK = 0.;
#ifdef HERO_BODY
tDetK = hCl * .38;
#endif
`;
const GRAIN = `
#ifndef HERO_BODY
if (uAge < 0.) normal = normalize(mix(normal, nonPerturbedNormal, -uAge * .55));
if (uAge > 0.) { vec3 on = texture2D(uOldN, uOldM.xy + vMapUv * uOldM.zw).xyz * 2. - 1.; on.y = -on.y; normal = normalize(normal + max(uAge, 0.) * 1.15 * (tbn[0] * on.x + tbn[1] * on.y)); } // furrows of an old man over his own face
#endif
if (hCk > 0.) { normal = normalize(mix(normal, nonPerturbedNormal, hCk * .35)); metalnessFactor *= 1. - hCk; roughnessFactor = mix(roughnessFactor, .88, hCk); }
if (hPl > 0.) { normal = normalize(mix(normal, nonPerturbedNormal, hPl * .8)); metalnessFactor *= 1. - hPl; roughnessFactor = mix(roughnessFactor, .86, hPl); }
{ float dz = length(vViewPosition), k = 1. - smoothstep(1.2, 4.5, dz);
  #ifdef HERO_BODY
  if (k > .01 && hHr > .1) { float h = hStr(vHP) * .0004 * k * hHr; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g); }
  if (k > .01 && hSk + hMe > .1) { // pores and dents from a little height field in the body's own space
    vec3 p = vHP * mix(1500., 240., hMe); float h = hN(p) * .6 + hN(p * 2.1 + 7.) * .4; h = mix(-max(.5 - h, 0.) * .00016, (h - .5) * .00007, hMe) * k * (hSk + hMe); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g); }
  #endif
}
`;
// The light a film crew would carry for its lead: a strip of the sky that stands behind him and of the sun's side along his outline, and a soft card high on the camera's left. Both are taken from the light of the scene, so he is
// bright by day and dim by night, and both follow the form: the far side stays dark. uHero: 1 player, .75 named people, .35 men of a company
const HERO_LIGHT = `
#ifndef HERO_INST
if (uHero > 0.) { const vec3 LW = vec3(.2126, .7152, .0722); float hk = uHero * (1. - .75 * smoothstep(9., 34., tDist)), aL = dot(tAmb, LW), sL = dot(tSunC, LW), fl = clamp(dot(tN, normalize(tV + tUp * .55 + vec3(-.55, 0., 0.))), 0., 1.), ey = tSkinW * smoothstep(3.2, 1.6, tDist);
  vec3 vw = (vec4(tV, 0.) * viewMatrix).xyz, bk = toonSky(normalize(-vw + vec3(0., .45, 0.)), .85), al = tAlb + vec3(.10, .105, .11) * hMe;
  float sd = clamp(.35 + .65 * dot(tN, tSunL), 0., 1.) * mix(.35, 1., tShadow), up = .30 + .70 * clamp(.45 + .75 * tNup, 0., 1.), r1 = pow(tFres, 2.2) * smoothstep(.15, .6, tFres), dk = 1. - .7 * smoothstep(.02, .22, dot(tOut, LW));
  tOut += (al * .55 + sqrt(max(al, .001)) * .20) * (mix(vec3(aL), tAmb, .55) * 1.0 + mix(vec3(sL), tSunC, .5) * .12 + .014) * fl * fl * hk * dk * mix(.35, 1., tAO) * (1. - .55 * ey);
  tOut += (bk * up * 1.15 + tSunC * sd * .34) * r1 * (.20 + .62 * sqrt(max(al, 0.))) * hk * mix(.3, 1., tAO) * (1. - .6 * ey); }
#endif
`;
/** o: {model, map, double, body} */
export function heroMaterial(o) {
  const t = k => heroTex(mapName(o.model, o.map, k)), m = o.vc ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: 0 }) : new THREE.MeshStandardMaterial({ map: t('col'), normalMap: t('nrm'), roughnessMap: t('orm'), metalnessMap: t('orm'), roughness: 1, metalness: 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide }); if (o.map !== 'f') m.defines = { ...m.defines, HERO_BODY: '' };
  if (o.double && o.map === 'b' && !o.vc) m.shadowSide = THREE.BackSide; // both sides drawn: a pinhole in a scan shows dark cloth, never the sky
  if (o.model === 'pizarro' && o.map === 'c') m.defines = { ...m.defines, HERO_MANTLE: '' };
  if (o.model === 'guard' && o.map === 'b') m.defines = { ...m.defines, HERO_CHECK: '' };
  if (o.still) m.defines = { ...m.defines, HERO_INST: '' };
  const u = m.userData.u = { uFlash: V(new THREE.Color(0, 0, 0)), uSkinT: V(new THREE.Color(1, 1, 1)), uHairT: V(new THREE.Vector3(-1, -1, -1)), uDye: V(new THREE.Vector4(1, 1, 1, 0)), uWear: V(0), uPlain: V(0), uHero: V(o.still ? 0 : .75), uAge: V(0), uOldN: V(null), uOldC: V(null), uOldM: V(new THREE.Vector4(0, 0, 1, 1)), uNose: V(new THREE.Vector4()), uTrim: V(new THREE.Color('#c9a24a')) };
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GRAIN); }; m.customProgramCacheKey = () => 'heroGrain4';
  return patchCinematic(m, { skinned: !o.still, surf: 'cloth', fine: !o.still, sheen: .4, rough: .6, paint: 0, rim: .22, vertexPars: VP, vertexCode: VC, fragPars: FP, uniforms: u, key: 'hero13' + (m.defines?.HERO_MANTLE === '' ? 'm' : '') + (m.defines?.HERO_CHECK === '' ? 'c' : '') + (o.map === 'f' ? 'f' : '') + (o.vc ? 'v' : ''), colorCode: COLOR, lightCode: HERO_LIGHT + 'tOut *= 1. - .85 * smoothstep(.45, .9, vMat.a); tOut += uFlash;\n' });
}
