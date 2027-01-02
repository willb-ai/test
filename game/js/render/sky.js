// Sky: scattering-style dome, sun, moon, Milky Way, cirrus, dust bands, storm decks, weather, fog, the sky cube everything reflects, and the two-cascade shadow rig.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { U, GLSL, tex, toonUniforms, updateIllustration } from './materials.js';
const C = h => new THREE.Color(h);
// ---------------------------------------------------------------- time of day keys (sRGB hex; interpolated in linear light)
//  t     zenith     mid        horizon    glow       sun        I     hemiSky    hemiGround  A     cloudLit   cloudMid   cloudShade star aerial
const KEYS = [
  [0.0, '#03060f', '#0a1630', '#1b3352', '#2c4a6e', '#a8c4f4', 0.85, '#36508c', '#1a2036', 0.62, '#5a74a8', '#26385e', '#0a1224', 1.0, '#142644'],
  [4.3, '#050a1a', '#10203f', '#2a4464', '#4a5f84', '#a8c4f4', 0.75, '#3a5490', '#1c2238', 0.62, '#647eae', '#2c3e64', '#0c1428', 1.0, '#1a2e4e'],
  [5.4, '#122250', '#5a5288', '#e2805a', '#ff8a48', '#ff9a68', 0.25, '#6c70b8', '#4a3846', 0.72, '#ff9e78', '#9a5c78', '#2e2a50', 0.25, '#6a5c8c'],
  [6.3, '#1c3d80', '#7d84b0', '#ffb678', '#ffae52', '#ffa864', 2.90, '#7c8fd0', '#8a5e46', 0.70, '#ffd2a0', '#cf8a7c', '#5a5480', 0.0, '#9a8fac'],
  [8.0, '#16407e', '#4d86b8', '#e6cfae', '#ffe2a8', '#ffdcae', 3.40, '#86a8dc', '#94765a', 0.72, '#fff0da', '#c2bcc0', '#6e7c9c', 0.0, '#90a8be'],
  [12.0, '#0e356e', '#3c7ab2', '#d4d4c8', '#fff4dc', '#fff2de', 3.70, '#8cb0e0', '#a0845e', 0.74, '#ffffff', '#c8ccd4', '#74839e', 0.0, '#88aac4'],
  [15.8, '#133c7a', '#4680b2', '#e2ceac', '#ffe6b4', '#ffe4bc', 3.55, '#86a8dc', '#9a7a56', 0.72, '#fff0da', '#c8bcb8', '#6e7894', 0.0, '#90a6ba'],
  [17.2, '#1e4280', '#7f88aa', '#ffc078', '#ffb648', '#ffb870', 3.30, '#7e8ecc', '#95664a', 0.68, '#ffdca8', '#d89a80', '#665c84', 0.0, '#a898a8'],
  [18.0, '#1a2560', '#7c5080', '#ff7e3a', '#ff7420', '#ff7e3c', 2.70, '#7468b4', '#8a4638', 0.70, '#ffa868', '#c4584a', '#40305c', 0.03, '#96607c'],
  [18.8, '#0c1440', '#3a3270', '#c04e50', '#ff5a34', '#ff7050', 0.35, '#4e4e9c', '#3a263e', 0.66, '#d8646a', '#643a64', '#1c1a40', 0.45, '#4c3e68'],
  [19.8, '#04081a', '#0e1c3c', '#243c5c', '#38547a', '#a8c4f4', 0.80, '#36508c', '#1a2036', 0.62, '#5e78ac', '#283a60', '#0b1326', 0.95, '#182a48'],
  [24.0, '#03060f', '#0a1630', '#1b3352', '#2c4a6e', '#a8c4f4', 0.85, '#36508c', '#1a2036', 0.62, '#5a74a8', '#26385e', '#0a1224', 1.0, '#142644'],
].map(k => ({ t: k[0], zenith: C(k[1]), mid: C(k[2]), horizon: C(k[3]), glow: C(k[4]), sun: C(k[5]), I: k[6], hs: C(k[7]), hg: C(k[8]), A: k[9], cl: C(k[10]), cm: C(k[11]), cs: C(k[12]), star: k[13], aerial: C(k[14]) }));
const COLS = ['zenith', 'mid', 'horizon', 'glow', 'sun', 'hs', 'hg', 'cl', 'cm', 'cs', 'aerial'];
// weather moods, blended by weight. pull = colour everything leans to, deck = overcast amount, dust = extra ground haze, shaft = visible light beams
const WX = {
  clear: {},
  rain: { pull: C('#5f7f84'), lum: 0.60, k: 0.72, deck: 0.96, sunK: 0.34, ambK: 1.05, near: 14, far: 620, wet: 1, sh: 0.6, shaft: 0.5 },
  hail: { pull: C('#74829c'), lum: 0.66, k: 0.74, deck: 0.96, sunK: 0.36, ambK: 1.05, near: 12, far: 460, wet: 0.8, sh: 0.55, shaft: 0.5 },
  snow: { pull: C('#aebfd6'), lum: 0.9, k: 0.66, deck: 0.85, sunK: 0.50, ambK: 1.15, near: 8, far: 420, snow: 1, sh: 0.6, shaft: 0.5 },
  mist: { pull: C('#c9cfcb'), lum: 0.9, k: 0.50, deck: 0.35, sunK: 0.70, ambK: 1.05, near: 3, far: 300, sh: 0.85, shaft: 1 },
  dust: { pull: C('#e0a560'), k: 0.60, deck: 0.15, sunK: 0.85, ambK: 1.0, near: 5, far: 360, sh: 0.9, shaft: 1 },
};
// Options of set()/tween() (all optional, null removes an override):
//   preset: name from PRESETS (drops every override the preset does not mention, then applies it; your other options win)
//   time 0-24 | cloud 0-1 (high cirrus and bands; above .7 a storm deck closes in) | haze 0-1 | wind (1) | weather | grade | fogColor fogNear fogFar fogHeight(valley mist up to y) fogMax | tint | stars
//   zenith mid horizon glow aerial sunColor ambSky ambGround cloudLit cloudMid cloudShade (colours) | sunI ambI shadow cloudShadow exposure (multipliers)
//   sunEl sunAz moonEl moonAz (degrees, az 0 = +Z south, 90 = +X east) | sunSize moonSize (1) | sunDisc (disc brightness, 1) | sunSoft (penumbra, 1) | moon 0-1 | indoor 0-1 (no sky light: light it with PointLights and slots of sun; sunIn 0-1 keeps that much sun)
//   dust 0-1 (layer of lit dust hugging the ground) dustH (its height, 35 m) dustY (its floor, 0) | shafts 0-1 (volumetric beams, q>=1) | deck cirrus bands 0-1 (override what cloud implies) | bounce (1) glowAmb (1)
//   starShift (hours: 20.3 = late July [default, trial of Atahualpa], 3.6 = mid November [Cajamarca]) | wet snow 0-1
const DEF = { time: 9, cloud: 0.4, haze: 0, wind: 1 };
const COLKEY = { fogColor: 1, tint: 1, zenith: 1, mid: 1, horizon: 1, glow: 1, sunColor: 1, ambSky: 1, ambGround: 1, cloudLit: 1, cloudMid: 1, cloudShade: 1, aerial: 1 };
// ---------------------------------------------------------------- colour worlds, one per level. G.sky.set(PRESETS.gallo) or G.sky.set({preset:'gallo', sunAz:200}); tween works the same.
const NONE = Object.fromEntries('tint stars fogColor fogNear fogFar fogHeight fogMax zenith mid horizon glow aerial sunColor ambSky ambGround cloudLit cloudMid cloudShade sunI ambI shadow cloudShadow exposure sunEl sunAz moonEl moonAz sunSize moonSize sunDisc sunSoft moon indoor sunIn dust dustH dustY shafts deck cirrus bands bounce glowAmb starShift wet snow'.split(' ').map(k => [k, null]));
const PS = o => ({ ...NONE, haze: 0, wind: 1, weather: 'clear', ...o });
export const PRESETS = {
  // storm jade under a slot of sulphur
  gallo: PS({ grade: 'gallo', time: 16.9, cloud: 0.96, deck: 0.97, sunEl: 7, zenith: '#06201c', mid: '#14493d', horizon: '#c9b23a', glow: '#ffe04a', aerial: '#1f6a58', fogColor: '#8f9a3c', sunColor: '#ffdc6a', sunI: 0.85, ambSky: '#3f9a80', ambGround: '#4e5a2a', ambI: 1.0, cloudLit: '#d8c848', cloudMid: '#1f6a56', cloudShade: '#07211e', fogNear: 20, fogFar: 1500, dust: 0.25, dustH: 22, shafts: 0.7, wet: 0.5, cloudShadow: 0.25, wind: 1.7, sunSize: 1.1 }),
  // molten tangerine into ultramarine
  puna: PS({ grade: 'puna', time: 18, cloud: 0.5, bands: 0.8, sunEl: 5, zenith: '#14145e', mid: '#a83a5c', horizon: '#ff7a1c', glow: '#ffae2a', aerial: '#b8485a', sunColor: '#ff8030', sunI: 1.15, ambSky: '#5a50c0', ambGround: '#a04a24', ambI: 0.95, cloudLit: '#ffb04a', cloudMid: '#e0483c', cloudShade: '#3a1f6a', fogNear: 60, fogFar: 3000, dust: 0.35, dustH: 26, shafts: 0.6, sunSize: 1.9, stars: 0 }),
  puna_night: PS({ grade: 'puna_night', time: 22.5, cloud: 0.25, zenith: '#02041c', mid: '#0a1658', horizon: '#1c3a8c', glow: '#3a5cb0', aerial: '#122a70', sunColor: '#8fb0ff', sunI: 0.9, ambSky: '#2c48b4', ambGround: '#1a1a40', moonEl: 32, fogNear: 30, fogFar: 2600, dust: 0.3, shafts: 0.3 }),
  // rose-gold dawn, copper grass, violet shadow, turquoise ice
  sierra: PS({ grade: 'sierra', time: 6.6, cloud: 0.42, sunEl: 11, zenith: '#21438e', mid: '#8a78b8', horizon: '#ffb07c', glow: '#ffc06a', aerial: '#8f82bc', sunColor: '#ffa45e', sunI: 1.15, ambSky: '#7a78d8', ambGround: '#a05a3c', cloudLit: '#ffc8a0', cloudMid: '#e0808c', cloudShade: '#5c4c8c', fogNear: 90, fogFar: 3000, dust: 0.3, dustH: 40, shafts: 0.45 }),
  sierra_day: PS({ grade: 'sierra', time: 15.4, cloud: 0.35, zenith: '#0d3a80', mid: '#3f84b8', horizon: '#ecca9c', glow: '#ffdca0', aerial: '#8ba6bc', sunColor: '#ffd8a0', ambSky: '#7f98dc', ambGround: '#a47448', fogNear: 120, fogFar: 3200, dust: 0.2, dustH: 45, shafts: 0.25 }),
  sierra_dusk: PS({ grade: 'sierra', time: 18.3, cloud: 0.4, sunEl: 2.5, zenith: '#15184e', mid: '#5c3c80', horizon: '#ff7a4c', glow: '#ff8c3a', aerial: '#6a4a86', sunColor: '#ff7a44', sunI: 0.8, ambSky: '#5a54b0', ambGround: '#6a3a3c', cloudLit: '#ff9a6a', cloudMid: '#b04a68', cloudShade: '#33265c', stars: 0.15, fogNear: 60, fogFar: 2600, dust: 0.4, shafts: 0.5 }),
  // bone, apricot steam, vermilion
  banos: PS({ grade: 'banos', time: 16.2, cloud: 0.3, sunEl: 24, zenith: '#3f7f90', mid: '#b4bca8', horizon: '#ffe2b8', glow: '#fff0cc', aerial: '#b4b09c', sunColor: '#fff0d2', sunI: 1.35, ambSky: '#86b4c8', ambGround: '#c8a880', ambI: 0.62, cloudLit: '#fff4dc', cloudMid: '#e6c49c', cloudShade: '#8a8f8c', fogNear: 90, fogFar: 3600, dust: 0.28, dustH: 26, shafts: 0.9, sunSize: 1.5 }),
  // indigo night, full of stars
  cajamarca_night: PS({ grade: 'cajamarca_night', time: 1.5, cloud: 0.15, zenith: '#02030f', mid: '#0a0f38', horizon: '#232a72', glow: '#3c4490', aerial: '#141a4c', sunColor: '#9fb0f8', sunI: 0.75, ambSky: '#2c34a0', ambGround: '#18142e', ambI: 0.95, moonEl: 38, starShift: 3.6, fogNear: 30, fogFar: 2600, dust: 0.35, dustH: 18, shafts: 0.45 }),
  // white-hot infrared day: black sky, blazing ground, only red and gold keep colour
  cajamarca_noon: PS({ grade: 'cajamarca_noon', time: 12.4, cloud: 0.2, sunEl: 52, zenith: '#020202', mid: '#0b0b0b', horizon: '#6a6866', glow: '#e8e6e2', aerial: '#5c5a58', sunColor: '#ffffff', sunI: 1.75, ambSky: '#70707a', ambGround: '#a8a6a4', ambI: 0.5, cloudLit: '#e8e4dc', cloudMid: '#8c8680', cloudShade: '#2c2a2a', fogNear: 120, fogFar: 4200, dust: 0.16, dustH: 30, shafts: 0.35, sunSize: 2.6, cloudShadow: 0, sunDisc: 2 }),
  cajamarca_dusk: PS({ grade: 'cajamarca_dusk', time: 17.9, cloud: 0.55, bands: 0.9, sunEl: 6, zenith: '#1c0610', mid: '#7a1a14', horizon: '#ff5a16', glow: '#ff9426', aerial: '#8a2a1c', sunColor: '#ff6a22', sunI: 1.25, ambSky: '#8a3a54', ambGround: '#9a3a1a', ambI: 0.85, cloudLit: '#ff8a34', cloudMid: '#b02a18', cloudShade: '#2c0a18', fogNear: 30, fogFar: 2200, dust: 0.8, dustH: 30, shafts: 1, sunSize: 2.1, stars: 0 }),
  // liquid gold in black, emerald accent. Mostly interiors: light it with fire
  rescate: PS({ grade: 'rescate', time: 17.6, cloud: 0.3, sunEl: 14, zenith: '#021812', mid: '#0a4436', horizon: '#d89a34', glow: '#ffc04a', aerial: '#2c5a40', sunColor: '#ffb44a', sunI: 1.05, ambSky: '#1f6a54', ambGround: '#6a4216', ambI: 0.55, cloudLit: '#ffc45a', cloudMid: '#5c6a34', cloudShade: '#06241c', fogNear: 40, fogFar: 2200, dust: 0.5, dustH: 20, shafts: 1 }),
  // silver-teal moon, ember orange
  vilcaconga: PS({ grade: 'vilcaconga', time: 0.5, cloud: 0.35, zenith: '#020a10', mid: '#0a2c38', horizon: '#3c7480', glow: '#86b8bc', aerial: '#164450', sunColor: '#b4e0e4', sunI: 1.25, ambSky: '#1f6478', ambGround: '#16262a', ambI: 0.95, cloudLit: '#a8d4d8', cloudMid: '#2c5c68', cloudShade: '#06161e', moonEl: 30, moonSize: 1.5, fogNear: 25, fogFar: 2400, fogHeight: 0, dust: 0.45, dustH: 24, shafts: 0.6 }),
  // saffron sun on black stone
  cusco: PS({ grade: 'cusco', time: 6.9, cloud: 0.4, bands: 0.6, sunEl: 12, zenith: '#2f5f9c', mid: '#d09a58', horizon: '#ffb428', glow: '#ffd24a', aerial: '#c08a50', sunColor: '#ffb648', sunI: 1.4, ambSky: '#8a84e0', ambGround: '#c88a50', ambI: 1.25, cloudLit: '#ffe08a', cloudMid: '#e8963c', cloudShade: '#8a5a5c', fogNear: 90, fogFar: 2600, dust: 0.38, dustH: 34, shafts: 0.9, sunSize: 1.6 }),
  // chalk white under a pale, drained sky; orange trees and one spreading crimson
  lima: PS({ grade: 'lima', time: 11, cloud: 0.55, sunEl: 47, zenith: '#2f7f94', mid: '#86b8b8', horizon: '#f4ead4', glow: '#fff8e6', aerial: '#d2d8cc', sunColor: '#fff0d0', sunI: 1.1, ambSky: '#98bcd4', ambGround: '#d8c0a0', ambI: 0.8, cloudLit: '#ffffff', cloudMid: '#dfe2da', cloudShade: '#a8b4b4', fogNear: 60, fogFar: 2400, dust: 0.3, dustH: 40, shafts: 0.6, sunSize: 1.3 }),
  // a black sun-gate against molten crimson and gold
  title: PS({ grade: 'title', time: 18.1, cloud: 0.5, bands: 1, sunEl: 7, zenith: '#12061c', mid: '#8c1c2c', horizon: '#ff7a1a', glow: '#ffb636', aerial: '#8a2a30', sunColor: '#ff8a2c', sunI: 1.2, ambSky: '#6a3a80', ambGround: '#8a3a18', ambI: 0.75, cloudLit: '#ffa040', cloudMid: '#c0302a', cloudShade: '#2a0c28', fogNear: 30, fogFar: 2600, dust: 0.75, dustH: 32, shafts: 1, sunSize: 2.6, stars: 0 }),
};
// ---------------------------------------------------------------- shaders
const DOME_V = `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 0.)).xyz; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vDir, 1.); gl_Position = p.xyww; }`;
const DOME_F = GLSL.all + `
varying vec3 vDir; uniform vec3 uSunDisc, uMoonDir, uMoonCol, uCl, uCm, uCs, uDiscCol; uniform vec4 uHaze; uniform float uDeck, uCirrus, uBands, uStars, uSunSize, uMoonSize, uFlash, uDetail, uSkyFog, uDiscK, uEnvPass, uDrift; uniform mat3 uStarRot; uniform sampler2D uCloudT;
float lumS(vec3 c){ return dot(c, vec3(.3, .6, .1)); }
vec4 ct(vec2 p){ return texture2D(uCloudT, p); }
vec4 cl(vec2 p){ return textureLod(uCloudT, p, .6); }
void main(){
  vec3 rd = normalize(vDir); float y = rd.y, yp = max(y, 0.), s = dot(rd, uSunDisc), sp = max(s, 0.), vis = smoothstep(-.10, .0, uSunDisc.y), low = 1. - smoothstep(.10, .65, uSunDisc.y);
  float az = .5 + .5 * dot(normalize(rd.xz + 1e-5), normalize(uSunDisc.xz + 1e-5));
  // optical depth falls off exponentially with elevation: that is what makes a sky look like air and not like a gradient
  vec3 c = mix(uSkyZenith, uSkyMid, exp(-yp * 4.3)); c = mix(c, uSkyHorizon, exp(-yp * (13. - 6. * low * az)) * (.80 + .20 * az));
  c = mix(c, uSkyGlow, exp(-yp * 5.) * az * az * az * .55 * low * vis); c *= 1. - .22 * low * vis * (1. - az) * exp(-yp * 3.);
  c += uSkyGlow * vis * (.16 * pow(sp, 5.) + .24 * pow(sp, 28.) + .5 * (1. - uEnvPass) * pow(sp, 260.)) * (1. - uDeck * .6) * (.55 + .45 * low);
  // the Milky Way with its dark river of cloud constellations
  if (uStars > .01 && y > -.05) {
    vec3 q = uStarRot * rd; float b = q.y, l = atan(q.x, q.z), core = exp(-pow(abs(l) * .7, 2.)), w = .15 + .16 * core; vec2 mp = vec2(l * .24, b * .7); vec4 a = ct(mp * .9 + .2), a2 = ct(mp * 2.9 + a.rg * .16 + .6), a3 = ct(mp * 8.1 + a2.rg * .1);
    float cloudy = a.r * .5 + a2.r * .32 + a3.r * .18, band = exp(-b * b / (w * w * .6)) * (.30 + .85 * core) * smoothstep(.25, .75, cloudy);
    float lane = smoothstep(.46, .60, a2.g * .5 + a.b * .2 + a3.r * .3 + .05 * core) * exp(-pow((b + .015) / (w * .55), 2.));
    vec3 mw = mix(vec3(.12, .18, .40), vec3(1., .72, .56), clamp(core * .9 * a2.r + .06, 0., 1.)) * band; mw *= 1. - .93 * lane; mw *= smoothstep(3.14, 2.2, abs(l));
    vec3 fine = texture2D(uNoise, mp * 31.).rgb; mw += vec3(.9, .95, 1.1) * smoothstep(.965, 1., fine.b) * (band * .9 + .05) * uDetail * (1. - uEnvPass); c += mw * .80 * uStars * smoothstep(-.02, .30, y);
  }
  // clouds: silk cirrus high up, lens bars and dust strata low down, a folded deck in storms
  float veil = 0.;
  if (y > .004) {
    vec2 p = rd.xz / (y + .09); float fwd = pow(sp, 8.);
    if (uCirrus > .01) {
      vec2 q = mat2(.80, -.60, .60, .80) * p + uDrift * .8; vec4 wv = ct(q * .021); vec2 wq = q + (wv.rg - .5) * 2.2; float a = ct(wq * vec2(.018, .11)).g, b2 = ct(wq * vec2(.055, .33) + .37).g, m = smoothstep(.72 - uCirrus * .42, .96 - uCirrus * .30, ct(q * .013 + .5).r * .7 + wv.b * .3);
      float ci = smoothstep(.30, .86, a * .66 + b2 * .40) * m * smoothstep(.02, .16, y); veil = ci; vec3 cc = mix(uCm, uCl, clamp(.35 + .65 * az + .3 * y, 0., 1.)) * (1. + 1.1 * fwd); c = mix(c, cc, ci * .78 * min(1., uCirrus * 1.5));
    }
    if (uBands > .01) {
      vec2 q = vec2(atan(rd.x, rd.z) * .159155, y * 4.4 + uDrift * .02); float wv = cl(q * vec2(2., .35)).r; q.y += (wv - .5) * .22; float a = cl(q * vec2(3., .8) + .13).r * .56 + cl(q * vec2(8., 2.9) + .4).r * .28 + cl(q * vec2(23., 9.)).r * .16, a2 = cl(q * vec2(3., .8) + vec2(.13, .155)).r * .6 + cl(q * vec2(8., 2.9) + vec2(.4, .43)).r * .4;
      float bd = smoothstep(.60 - uBands * .12, .70 - uBands * .08, a) * smoothstep(.01, .05, y) * smoothstep(.52, .16, y); float under = clamp(.5 + (a2 - a) * -5., 0., 1.); vec3 bc = mix(mix(uCs, uCm, .55), mix(uCm, uCl, az), mix(1. - under, .9, .35 * low) ); bc += uSkyGlow * pow(sp, 6.) * .8; c = mix(c, bc, bd * .82 * min(1., uBands * 1.4));
    }
    if (uDeck > .01) {
      vec2 q = p * .060 + uDrift * .25; vec4 w1 = ct(q * .6); vec2 qq = q + (w1.rb - .5) * .22; float a = ct(qq).r * .55 + ct(qq * 2.3 + .31).b * .27 + ct(qq * 5.9 + .17).r * .18; vec2 of = normalize(uSunDisc.xz + 1e-4) * .030; float a2 = ct(qq + of).r * .55 + ct((qq + of) * 2.3 + .31).b * .27 + ct((qq + of) * 5.9 + .17).r * .18;
      float cov = smoothstep(.72 - uDeck * .70, .92 - uDeck * .62, a), th = smoothstep(.30, .78, a), rel = clamp(.5 + (a - a2) * 3.4, 0., 1.);
      vec3 dc = mix(uCm, uCs, smoothstep(.1, .9, th)); dc = mix(dc, mix(uCm, uCl, .35), rel * rel * .55 * (1. - .6 * th)); dc += uCl * pow(1. - th, 3.) * .22;
      float slot = exp(-y * 7.5); dc = mix(dc, uCl, slot * az * az * (.35 + .5 * rel)); dc += uSkyGlow * (pow(sp, 4.) * .22 + .5 * pow(sp, 22.)) * (1. - .7 * th);
      c = mix(c, dc, cov * smoothstep(.010, .07 + .05 * a, y + (a - .5) * .05)); 
      float rn = cl(vec2(atan(rd.x, rd.z) * .159155 * 7. + y * .5, y * .35 + uDrift * .02)).r; c = mix(c, uCs, smoothstep(.55, .74, rn) * uDeck * exp(-abs(y - .10) * 9.) * .55); // rain curtains
      veil = max(veil, cov);
    }
  }
  float clr = 1. - .94 * smoothstep(.2, 1., max(uDeck * veil, veil * .25));
  // the sun: a hard disc with a soft limb, far over white so the lens does the rest
  float r = acos(clamp(s, -1., 1.)), disc = 1. - smoothstep(uSunSize * .94, uSunSize, r), limb = sqrt(max(0., 1. - pow(min(r / uSunSize, 1.), 2.)));
  c += uDiscCol * disc * vis * clr * uDiscK * (7. + 6. * limb) * (1. - uEnvPass);
  c += uDiscCol * vis * (.25 + .75 * clr) * (.8 * exp(-max(r - uSunSize, 0.) * 34.) + .22 * exp(-max(r - uSunSize, 0.) * 9.)) * (1. - .7 * uEnvPass);
  // moon with maria and a terminator
  { float mr = acos(clamp(dot(rd, uMoonDir), -1., 1.)); if (mr < uMoonSize * 34. && uMoonCol.r > .001) {
    vec3 mx = normalize(cross(vec3(0., 1., 0.), uMoonDir)), my = cross(uMoonDir, mx); vec2 m = vec2(dot(rd, mx), dot(rd, my)) / uMoonSize; float md = length(m);
    vec3 mn = vec3(m, sqrt(max(0., 1. - md * md))); float sh = smoothstep(-.05, .35, dot(mn, normalize(vec3(.50, .22, .72)))), mar = smoothstep(.40, .62, ct(m * .10 + .4).r), cr = ct(m * .5).r;
    c = mix(c, uMoonCol * (1.9 - 1.0 * mar) * (.82 + .36 * cr) * mix(.03, 1., sh), (1. - smoothstep(.96, 1.0, md)) * clr); c += uMoonCol * (.22 * exp(-max(md - 1., 0.) * .8) + .09 * exp(-max(md - 1., 0.) * .18)) * clr;
  } }
  // thick air: dust layer and fog swallow the lower sky so ridges melt into it instead of cutting out
  float od = uDust.x * exp(clamp(-(cameraPosition.y - uDust.z) / uDust.y, -6., 1.5)) * uDust.y / max(yp, .006), fd = 1. - exp(-min(od, 9.)); float ff = max(fd * .96, uSkyFog * (1. - .75 * smoothstep(.05, .30 + .75 * uSkyFog, y)));
  c = mix(c, toonFogCol(rd, 1.) + uDiscCol * disc * vis * 3. * (1. - uEnvPass) + c * disc * .5, ff * (1. - .55 * disc * vis));
  if (y < 0.) c = mix(toonFogCol(rd, 1.) * mix(1., .9, smoothstep(0., -.1, y)), uSkyGround, smoothstep(.0, -.40, y) * (.25 + .75 * uEnvPass));
  c += vec3(.30, .36, .62) * uFlash * (.25 + .75 * smoothstep(.0, .6, y)) * (.4 + 2. * lumS(c));
  gl_FragColor = vec4(min(c, vec3(60.)), 1.);
}`;
const STAR_V = `attribute float aMag; attribute vec3 aCol; varying vec3 vC; varying float vA; uniform float uTime, uStars, uPx; uniform mat3 uStarInv;
void main(){ vec3 d = uStarInv * position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d * 1000., 1.); gl_Position = p.xyww; float tw = .86 + .14 * sin(uTime * (2. + fract(aMag * 91.7) * 4.) + aMag * 400.); vA = uStars * smoothstep(-.01, .22, d.y) * (.35 + .65 * aMag) * tw; vC = aCol; gl_PointSize = uPx * (1.9 + 3.0 * aMag * aMag); }`;
const STAR_F = `varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q), k = exp(-r * 3.2) * (1. - smoothstep(.7, 1., r)); gl_FragColor = vec4(vC * (1.6 + 3. * vA), clamp(k * vA * 1.9, 0., 1.)); }`;
// ---------------------------------------------------------------- real bright stars [RA h, Dec deg, magnitude 0..1 size, colour] so the southern sky is right
const BRIGHT = [[6.75, -16.7, 1, '#cfe0ff'], [6.4, -52.7, .92, '#fff6e6'], [14.66, -60.8, .95, '#fff0d0'], [14.06, -60.4, .8, '#bcd2ff'], [12.44, -63.1, .85, '#c4d8ff'], [12.79, -59.7, .82, '#c4d8ff'], [12.52, -57.1, .78, '#ffb890'], [12.25, -58.7, .62, '#c8daff'], [1.63, -57.2, .82, '#bcd4ff'], [5.24, -8.2, .85, '#c4d8ff'], [5.92, 7.4, .84, '#ffb080'], [5.42, 6.35, .68, '#c4d8ff'], [5.8, -9.67, .66, '#c4d8ff'], [5.53, -.3, .66, '#c8daff'], [5.6, -1.2, .7, '#c8daff'], [5.68, -1.94, .68, '#c8daff'], [16.49, -26.4, .82, '#ff9a72'], [17.56, -37.1, .74, '#c4d8ff'], [17.62, -43, .66, '#ffe9c8'], [16.84, -34.3, .62, '#ffd9a8'], [16, -22.6, .62, '#c4d8ff'], [16.09, -19.8, .6, '#c4d8ff'], [17.71, -39, .6, '#c4d8ff'], [13.42, -11.2, .78, '#bcd2ff'], [4.6, 16.5, .78, '#ffb98a'], [7.65, 5.2, .82, '#fff2da'], [22.96, -29.6, .76, '#e6eeff'], [20.43, -56.7, .64, '#c4d8ff'], [22.14, -47, .64, '#c4d8ff'], [22.71, -46.9, .6, '#ffb090'], [18.4, -34.4, .66, '#dce8ff'], [18.92, -26.3, .62, '#c8daff'], [9.22, -69.7, .68, '#dce8ff'], [8.38, -59.5, .68, '#ffc89a'], [8.16, -47.3, .68, '#bcd0ff'], [8.06, -40, .6, '#bcd0ff'], [3.79, 24.1, .5, '#bcd4ff'], [3.77, 24.4, .4, '#bcd4ff'], [3.82, 24, .4, '#bcd4ff'], [3.75, 24.3, .38, '#bcd4ff'], [3.74, 24.1, .38, '#bcd4ff']];
const eq = (ra, dec) => new THREE.Vector3(Math.cos(dec / 57.2958) * Math.cos(ra / 57.2958), Math.sin(dec / 57.2958), -Math.cos(dec / 57.2958) * Math.sin(ra / 57.2958));
const GAL = (() => { const y = eq(192.86, 27.13).normalize(), z = eq(266.4, -28.94).normalize(), x = new THREE.Vector3().crossVectors(y, z).normalize(); return new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z); })(); // equatorial -> galactic
// ----------------------------------------------------------------
/** 512^2 tiling cloud noise: r billow, g fibrous, b cellular */
function cloudNoise() {
  const n = 512, a = tex.field(n, 5, 5, 7, 301, 0.55), b = tex.field(n, 9, 3, 7, 302, 0.60), c = tex.field(n, 9, 9, 6, 303, 0.5), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = (1 - Math.abs(b[i] - 0.5) * 2.2) * 255 < 0 ? 0 : (1 - Math.abs(b[i] - 0.5) * 2.2) * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function createSky() {
  const scene = G.scene, rd = G.renderer, V3 = THREE.Vector3, R = rng(4242);
  // ---- lights. sun = near cascade, far = black light that only carries the far shadow map
  const sun = new THREE.DirectionalLight('#fff', 3), far = new THREE.DirectionalLight('#000', 0), hemi = new THREE.HemisphereLight('#9cf', '#a86', 1); sun.name = 'sun'; far.name = 'sun-far-cascade'; scene.add(sun, sun.target, far, far.target, hemi); sun.castShadow = true;
  scene.fog = new THREE.Fog('#bfe4fb', 60, 2600); scene.background = null;
  // ---- dome
  const shared = { uCl: { value: C('#fff') }, uCm: { value: C('#fff') }, uCs: { value: C('#fff') }, uSunDisc: { value: new V3(0, 1, 0) }, uFlash: U.flash, uDeck: { value: 0 }, uSkyFog: { value: 0 } }, v = x => ({ value: x });
  const dU = toonUniforms({ ...shared, uMoonDir: v(new V3(0, 1, 0)), uMoonCol: v(C('#000')), uDiscCol: v(C('#fff')), uHaze: v(new THREE.Vector4()), uCirrus: v(0), uBands: v(0), uStars: v(0), uSunSize: v(0.03), uMoonSize: v(0.028), uDetail: v(1), uDiscK: v(1), uEnvPass: v(0), uDrift: v(0), uCloudT: v(cloudNoise()), uStarRot: v(new THREE.Matrix3()) }); delete dU.uEnv;
  const group = new THREE.Group(); group.name = 'sky'; scene.add(group); const nocull = o => { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; group.add(o); return o; };
  const dome = nocull(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ uniforms: dU, vertexShader: DOME_V, fragmentShader: DOME_F, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }))); dome.renderOrder = 900;
  // ---- the sky as a mirror: a small cube with mips, re-shot only when the sky changes. Metal, wet stone and eyes reflect it
  const hdr = rd.extensions.has('EXT_color_buffer_float') || rd.extensions.has('EXT_color_buffer_half_float'), cube = new THREE.WebGLCubeRenderTarget(64, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), cubeCam = new THREE.CubeCamera(0.1, 100, cube), cubeScene = new THREE.Scene(); cubeScene.add(new THREE.Mesh(dome.geometry, dome.material)); cubeScene.children[0].frustumCulled = false; U.env.value = cube.texture; let envDirty = true, envAge = 0;
  function shootEnv() { const ac = rd.autoClear, rt = rd.getRenderTarget(), su = rd.shadowMap.autoUpdate; rd.autoClear = true; rd.shadowMap.autoUpdate = false; dU.uEnvPass.value = 1; cubeCam.position.copy(G.camera.position); cubeCam.update(rd, cubeScene); dU.uEnvPass.value = 0; rd.setRenderTarget(rt); rd.autoClear = ac; rd.shadowMap.autoUpdate = su; envDirty = false; envAge = 0; }
  // ---- stars
  const NST = 2600 + BRIGHT.length, sp = new Float32Array(NST * 3), sm = new Float32Array(NST), sc = new Float32Array(NST * 3), cc = new THREE.Color();
  for (let i = 0; i < NST; i++) { let x, y, z, m, h; if (i < BRIGHT.length) { const b = BRIGHT[i], a = b[0] / 24 * 6.28318, d = b[1] / 57.2958; x = Math.cos(d) * Math.cos(a); z = -Math.cos(d) * Math.sin(a); y = Math.sin(d); m = b[2]; h = b[3]; } else { y = R() * 2 - 1; const a = R() * 6.28318, q = Math.sqrt(1 - y * y); x = q * Math.cos(a); z = q * Math.sin(a); m = 0.08 + Math.pow(R(), 5) * 0.5; h = ['#cfe0ff', '#ffffff', '#ffe9cc', '#ffd0b0', '#b8ccff'][R() * 5 | 0]; } sp.set([x, y, z], i * 3); sm[i] = m; cc.set(h); sc.set([cc.r, cc.g, cc.b], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aMag', new THREE.BufferAttribute(sm, 1)); sg.setAttribute('aCol', new THREE.BufferAttribute(sc, 3));
  const sU = { uTime: U.time, uStars: dU.uStars, uPx: { value: 1 }, uStarInv: { value: new THREE.Matrix3() } }, stars = nocull(new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: sU, vertexShader: STAR_V, fragmentShader: STAR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); stars.renderOrder = -30;
  // ---- lightning bolt: a ribbon rebuilt on each strike
  const bg = new THREE.BufferGeometry(), bp = new Float32Array(6 * 3 * 220); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3).setUsage(THREE.DynamicDrawUsage)); const bolt = nocull(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 8, 12), side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, toneMapped: false }))); bolt.visible = false; bolt.renderOrder = -10;
  function strike() {
    const f = new V3(0, 0, -1).applyQuaternion(G.camera.quaternion), yaw = Math.atan2(f.x, f.z) + (Math.random() - 0.5) * 1.1, D = 900 + Math.random() * 700, dir = new V3(Math.sin(yaw), 0, Math.cos(yaw)), rt = new V3(dir.z, 0, -dir.x); let n = 0;
    const seg = (x0, y0, x1, y1, w0, w1) => { if (n > bp.length - 18) return; const P = (x, y, s, w) => [dir.x * D + rt.x * (x + s * w), y, dir.z * D + rt.z * (x + s * w)]; const a = P(x0, y0, -1, w0), b = P(x0, y0, 1, w0), c = P(x1, y1, 1, w1), d = P(x1, y1, -1, w1); for (const p of [a, b, c, a, c, d]) { bp[n++] = p[0]; bp[n++] = p[1]; bp[n++] = p[2]; } };
    const run = (x, y, w, dx, end, lvl) => { let drift = dx; while (y > end && n < bp.length - 18) { const st = 16 + Math.random() * 26, nx = x + drift * st * 0.5 + (Math.random() - 0.5) * st * 1.5, ny = y - st, nw = w * 0.975; seg(x, y, nx, ny, w, nw); if (lvl < 2 && Math.random() < 0.20) run(nx, ny, nw * 0.5, (Math.random() - 0.5) * 2.4, ny - 70 - Math.random() * 180, lvl + 1); x = nx; y = ny; w = nw; } };
    run((Math.random() - 0.5) * 120, 640, D * 0.0075, (Math.random() - 0.5) * 0.5, -40, 0); bg.setDrawRange(0, n / 3); bg.attributes.position.needsUpdate = true; bolt.visible = true;
  }
  // ---------------------------------------------------------------- state
  // n: plain numbers; ov: overrides {v,w}; wx: weather weights. tween() lerps all three.
  const n = { ...DEF }, ov = {}, wx = { clear: 1 }; let tw = null, grade = null, flashT = -1, frame = 0, drift = 0, baseA = 1;
  const fogC = C('#fff'), P = { c: Object.fromEntries(COLS.map(k => [k, C('#fff')])) }, tmp = C('#fff'), tc2 = C('#fff');
  const state = { time: 9, cloud: 0.4, haze: 0, wind: 1, weather: 'clear', night: 0 };
  const tgt = { n: { ...DEF }, ov: {}, wx: 'clear' };
  function parse(o) { // merge into targets
    if (o.preset) { const P_ = PRESETS[o.preset]; if (!P_) console.warn('sky: unknown preset', o.preset); else { const { preset, ...rest } = o; for (const k in P_) if (rest[k] === undefined) rest[k] = P_[k]; o = rest; } }
    for (const k in o) { const v = o[k]; if (v === undefined) continue; if (k in DEF) { if (v !== null) tgt.n[k] = +v; } else if (k === 'weather') tgt.wx = WX[v] ? v : 'clear'; else if (k === 'grade') grade = v; else if (k === 'reset' || k === 'dur' || k === 'preset' || k === 'amount') continue; else tgt.ov[k] = v === null ? null : COLKEY[k] ? C(v) : +v; }
  }
  const reset = () => { Object.assign(tgt.n, DEF); tgt.ov = {}; tgt.wx = 'clear'; grade = null; };
  function commit() { Object.assign(n, tgt.n); for (const k in ov) delete ov[k]; for (const k in tgt.ov) if (tgt.ov[k] !== null) ov[k] = { v: tgt.ov[k].isColor ? tgt.ov[k].clone() : tgt.ov[k], w: 1 }; for (const k in wx) delete wx[k]; wx[tgt.wx] = 1; }
  const ovn = (k, d) => ov[k] ? lerp(d, ov[k].v, ov[k].w) : d, ovc = (k, c) => { if (ov[k]) c.lerp(ov[k].v, ov[k].w); return c; };
  function resolve() {
    const t = ((n.time % 24) + 24) % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++; const a = KEYS[i], b = KEYS[i + 1], f = clamp((t - a.t) / (b.t - a.t)), c = P.c; for (const k of COLS) c[k].copy(a[k]).lerp(b[k], f); let I = lerp(a.I, b.I, f), A = lerp(a.A, b.A, f), star = lerp(a.star, b.star, f);
    // sun path over Peru: rises +X (east), culminates 62 deg high leaning to the south (+Z), sets -X
    const an = (t - 6) / 12 * Math.PI, tilt = 0.49, sd = dU.uSunDisc.value; sd.set(Math.cos(an), Math.sin(an) * Math.cos(tilt), Math.sin(an) * Math.sin(tilt));
    if (ov.sunEl || ov.sunAz) { const el = ovn('sunEl', Math.asin(clamp(sd.y, -1, 1)) * 57.2958) / 57.2958, az = ovn('sunAz', Math.atan2(sd.x, sd.z) * 57.2958) / 57.2958; sd.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); } sd.normalize();
    const md = dU.uMoonDir.value, ma = an + Math.PI + 0.45; md.set(Math.cos(ma), Math.sin(ma) * 0.80, Math.sin(ma) * 0.60 - 0.12); if (ov.moonEl || ov.moonAz) { const el = ovn('moonEl', 35) / 57.2958, az = ovn('moonAz', 200) / 57.2958; md.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); } md.normalize();
    // weather
    let deck = smooth(0.70, 1, n.cloud) * 0.9, near = 90, farD = 2900, wet = 0, snow = 0, sh = 1, sunK = 1, ambK = 1, shaft = 0.3 + n.haze * 0.5, dst = 0.16 + n.haze * 0.7; for (const k in wx) { const W = WX[k], w = wx[k]; if (!W.pull || w <= 0) continue; const L = Math.max(0.10, clamp((c.horizon.r + c.horizon.g + c.horizon.b) / 2.1)); tmp.copy(W.pull).multiplyScalar(L * (W.lum || 1));
      for (const q of ['mid', 'horizon', 'aerial', 'cl', 'cm']) c[q].lerp(tmp, W.k * w); tc2.copy(tmp).multiplyScalar(0.30); c.zenith.lerp(tc2, W.k * w); tc2.copy(tmp).multiplyScalar(0.16); c.cs.lerp(tc2, W.k * w); tc2.copy(tmp).multiplyScalar(1.5); c.glow.lerp(tc2, W.k * w * 0.6); tc2.copy(W.pull); c.hs.lerp(tc2, W.k * w * 0.5);
      deck = Math.max(deck, W.deck * w); near = lerp(near, W.near, w); farD = lerp(farD, W.far, w); sunK *= lerp(1, W.sunK, w); ambK *= lerp(1, W.ambK, w); sh *= lerp(1, W.sh, w); shaft = lerp(shaft, W.shaft, w); wet = Math.max(wet, (W.wet || 0) * w); snow = Math.max(snow, (W.snow || 0) * w); }
    if (n.haze) { near = lerp(near, Math.min(near, 8), n.haze); farD *= Math.pow(0.2, n.haze); }
    if (ov.tint) { const w = ov.tint.w, T = ov.tint.v, tl = Math.max(0.05, T.r * 0.3 + T.g * 0.59 + T.b * 0.11); for (const q of ['zenith', 'mid', 'horizon', 'aerial', 'glow', 'cl', 'cm', 'cs', 'hs', 'sun']) { const l = c[q].r * 0.3 + c[q].g * 0.59 + c[q].b * 0.11, k = (q === 'sun' || q === 'hs' ? 0.35 : 0.55) * w; tmp.copy(T).multiplyScalar(l / tl); c[q].lerp(tmp, k); } }
    ovc('zenith', c.zenith); ovc('mid', c.mid); ovc('horizon', c.horizon); ovc('glow', c.glow); ovc('sunColor', c.sun); ovc('ambSky', c.hs); ovc('ambGround', c.hg); ovc('cloudLit', c.cl); ovc('cloudMid', c.cm); ovc('cloudShade', c.cs); if (ov.fogColor) { tmp.copy(ov.fogColor.v).lerp(c.mid, 0.4); c.aerial.lerp(tmp, ov.fogColor.w * 0.6); } ovc('aerial', c.aerial); fogC.copy(c.horizon); ovc('fogColor', fogC);
    near = ovn('fogNear', near); farD = ovn('fogFar', farD); deck = ovn('deck', deck); const nightF = 1 - smooth(-0.12, 0.10, sd.y); star = ovn('stars', star) * (1 - deck * 0.95);
    // ---- publish
    const day = sd.y > -0.045, Ld = U.sunDir.value.copy(day ? sd : md); if (Ld.y < 0.075) { Ld.y = 0.075; Ld.normalize(); }
    const dip = day ? smooth(-0.045, 0.02, sd.y) : smooth(0.02, 0.2, md.y) * smooth(-0.045, -0.12, sd.y); I *= sunK * (1 - deck * 0.25) * ovn('sunI', 1) * dip; A *= ambK * ovn('ambI', 1); const ind = ovn('indoor', 0); if (ind) { I *= 1 - ind * (1 - ovn('sunIn', 0)); A *= lerp(1, 0.16, ind); near = lerp(near, 200, ind); farD = lerp(farD, 9000, ind); }
    sun.color.copy(c.sun); sun.intensity = I; hemi.color.copy(c.hs); hemi.groundColor.copy(c.hg).multiplyScalar(0.55); hemi.intensity = baseA = A; U.sunColor.value.copy(c.sun).multiplyScalar(I / Math.PI); U.envK.value = lerp(1, 0.10, ind);
    U.bounce.value.copy(c.hg).multiply(c.sun).multiplyScalar(I / Math.PI * (0.10 + 0.42 * Ld.y) * ovn('bounce', 1)); U.ambGlow.value.copy(c.glow).multiplyScalar(A * 0.16 * (day ? 1 : 0.35) * (1 - 0.7 * deck) * (1 - 0.5 * smooth(0.3, 0.9, sd.y)) * ovn('glowAmb', 1));
    sun.shadow.intensity = ovn('shadow', 1) * lerp(0.55, 1, sh); far.shadow.intensity = sun.shadow.intensity; U.sunSoft.value = 0.030 * ovn('sunSoft', 1) * (1 + 2 * deck);
    U.skyZenith.value.copy(c.zenith); U.skyMid.value.copy(c.mid); U.skyHorizon.value.copy(c.horizon); U.skyGlow.value.copy(c.glow).multiplyScalar(day ? 1.25 : 1); U.skyGround.value.copy(c.hg).multiplyScalar(0.10 + 0.30 * I * Ld.y / Math.PI * 2); U.fogColor.value.copy(fogC); U.fogAerial.value.copy(c.aerial); U.fogNear.value = near; U.fogFar.value = Math.max(near + 5, farD); U.fogHeight.value = ovn('fogHeight', 0); U.fogMax.value = ovn('fogMax', 1);
    const dk = ovn('dust', dst) * (1 - ind); U.dust.value.set(dk * dk * 0.0042, ovn('dustH', 35), ovn('dustY', 0));
    scene.fog.color.copy(fogC); scene.fog.near = near; scene.fog.far = U.fogFar.value; U.night.value = nightF; U.wet.value = ovn('wet', wet); U.snow.value = ovn('snow', snow); U.cloudShadow.value = ovn('cloudShadow', clamp(n.cloud * 1.2) * 0.5 * (1 - deck) * (day ? 1 : 0.5));
    shared.uCl.value.copy(c.cl); shared.uCm.value.copy(c.cm); shared.uCs.value.copy(c.cs); shared.uDeck.value = deck; shared.uSkyFog.value = (1 - smooth(180, 1700, U.fogFar.value)) * U.fogMax.value * (1 - ind); dU.uDiscCol.value.copy(c.sun).lerp(tmp.copy(c.glow), 0.35).lerp(tmp.set('#fff'), 0.25 + 0.4 * smooth(0.1, 0.6, sd.y)); dU.uMoonCol.value.set('#dfe8ff').lerp(c.sun, 0.3).multiplyScalar(smooth(0.05, -0.14, sd.y) * ovn('moon', 1)); dU.uCirrus.value = ovn('cirrus', clamp(0.12 + n.cloud) * (1 - deck)); dU.uBands.value = ovn('bands', clamp(n.cloud * 1.1 - 0.1) * (1 - deck)); dU.uStars.value = star; dU.uSunSize.value = ovn('sunSize', 1) * 0.026; dU.uDiscK.value = ovn('sunDisc', 1); dU.uMoonSize.value = ovn('moonSize', 1) * 0.030;
    U.wind.value.set(0.92, 0.39).multiplyScalar(n.wind * (1 + 0.8 * (1 - (wx.clear || 0)) * (wx.mist ? 0.2 : 1)));
    state.time = t; state.cloud = n.cloud; state.haze = n.haze; state.wind = n.wind; state.weather = tgt.wx; state.night = nightF; state.exposure = ovn('exposure', 1); state.sunVisible = day && deck < 0.985 ? dip * (1 - 0.6 * deck) : 0; state.grade = grade; state.shafts = ovn('shafts', shaft); state.indoor = ind; envDirty = true;
    // star sphere: Peru latitude -7, turning with the clock
    const lst = (t + ovn('starShift', 20.3)) / 24 * 6.28318, mR = new THREE.Matrix4().makeRotationX(-Math.PI / 2 - 0.12).multiply(new THREE.Matrix4().makeRotationY(-lst - Math.PI / 2)); sU.uStarInv.value.setFromMatrix4(mR); // equatorial -> world
    dU.uStarRot.value.setFromMatrix4(mR.clone().invert()).premultiply(GAL);
  }
  // ---------------------------------------------------------------- shadows
  const ex = new V3(), ey = new V3(), ez = new V3(), ctr = new V3(), fw = new V3(), lastFar = new V3(1e9, 0, 0), lastDir = new V3(); let q0 = -1;
  function shadowQuality() { const q = G.quality; if (q === q0) return; q0 = q; const s = q >= 1 ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } far.castShadow = q >= 1; far.visible = q >= 1; const fs = q >= 2 ? 2048 : 1024; if (far.shadow.mapSize.x !== fs) { far.shadow.mapSize.set(fs, fs); far.shadow.map?.dispose(); far.shadow.map = null; } far.shadow.autoUpdate = false; lastFar.x = 1e9; dU.uDetail.value = q >= 1 ? 1 : 0; }
  const cover = [0, 1].map(() => ({ c: new V3(), ex: new V3(), ey: new V3(), half: 1e9 }));
  function fit(light, half, size, back) {
    const d = U.sunDir.value; ez.copy(d); ex.crossVectors(Math.abs(d.y) > 0.999 ? ex.set(0, 0, 1) : ex.set(0, 1, 0), ez).normalize(); ey.crossVectors(ez, ex); const texel = half * 2 / size, a = Math.round(ctr.dot(ex) / texel) * texel, b = Math.round(ctr.dot(ey) / texel) * texel, e = ctr.dot(ez); ctr.copy(ex).multiplyScalar(a).addScaledVector(ey, b).addScaledVector(ez, e);
    light.target.position.copy(ctr); light.position.copy(ctr).addScaledVector(d, back); light.target.updateMatrixWorld(); light.updateMatrixWorld(); const c = light.shadow.camera; if (c.right !== half || c.far !== back * 2.2) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.5; c.far = back * 2.2; c.updateProjectionMatrix(); }
    const cv = light === sun ? cover[0] : cover[1]; cv.c.copy(ctr); cv.ex.copy(ex); cv.ey.copy(ey); cv.half = half;
    light.shadow.normalBias = texel * 1.4; light.shadow.bias = -texel * 0.5 / (back * 2.2) - 0.00004; const sf = U.shadowFit.value; if (light === sun) { sf.x = half * 2; sf.y = back * 2.2; } else { sf.z = half * 2; sf.w = back * 2.2; }
  }
  // the far map covers half a kilometre: whatever lies wholly inside the near map, or is smaller than a texel of the far one, adds nothing to it but work
  const hidden = []; { const gf = far.shadow.getFrustum.bind(far.shadow), sp = new THREE.Sphere(); far.shadow.getFrustum = () => { const c0 = cover[0], tx = cover[1].half * 2 / far.shadow.mapSize.x; scene.traverseVisible(o => { if (!o.castShadow || !o.isMesh || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || (!o.frustumCulled && !o.isSkinnedMesh)) return; const g = o.geometry; let b = o.isSkinnedMesh ? null : g.boundingSphere; if (!b && !o.isSkinnedMesh) { g.computeBoundingSphere(); b = g.boundingSphere; } if (b) sp.copy(b).applyMatrix4(o.matrixWorld); else { sp.center.setFromMatrixPosition(o.matrixWorld); sp.radius = 2.5; } if ((b && sp.radius < tx * 0.7) || sky.cover(0, sp.center, -sp.radius - c0.half * 0.25)) { o.castShadow = false; hidden.push(o); } }); return gf(); }; }
  let half = 26, lastHalf = 0, nearHalf = 0; const lastNear = new V3(1e9, 0, 0);
  function updateShadows() {
    shadowQuality(); const cam = G.camera, pl = G.player; cam.getWorldDirection(fw); const gy = G.terrain ? G.terrain.heightAt(cam.position.x, cam.position.z) : 0; let h = Math.max(0, cam.position.y - gy), useP = pl && pl.pos && !G.director?.active && cam.position.distanceTo(pl.pos) < 40;
    if (useP) { ctr.copy(pl.pos); const fl = Math.hypot(fw.x, fw.z) || 1; ctr.x += fw.x / fl * 11; ctr.z += fw.z / fl * 11; h = Math.max(0, cam.position.y - pl.pos.y); }
    else { const dn = fw.y < -0.02 ? h / -fw.y : 1e9, d = Math.min(dn, 22 + h * 1.2); ctr.copy(cam.position).addScaledVector(fw, d * 0.9); if (G.terrain) ctr.y = lerp(ctr.y, G.terrain.heightAt(ctr.x, ctr.z), 0.5); }
    const want = clamp(22 + h * 1.15, 26, 200), steps = [26, 32, 40, 52, 68, 90, 120, 160, 200]; if (want > half || want < half * 0.7) half = steps.find(s => s >= want) || 200; if (G.quality < 1) { /* one cascade only: trade crispness for reach */ half = Math.max(half, 36); }
    { const sh = sun.shadow, lean = (G.lean || 0) > 0 && !G.test, skip = lean && sh.map && frame % 2 && half === nearHalf; sh.autoUpdate = !lean; if (lean) sh.needsUpdate = !skip; nearHalf = half; } const keep = fw.clone().copy(ctr); fit(sun, half, sun.shadow.mapSize.x, 240);
    if (far.castShadow) { ctr.copy(keep); cam.getWorldDirection(fw); ctr.x += fw.x * 110; ctr.z += fw.z * 110; const moved = Math.hypot(ctr.x - lastFar.x, ctr.z - lastFar.z) > 40 || lastNear.distanceTo(cover[0].c) > half * 0.2 || lastHalf !== half || lastDir.distanceTo(U.sunDir.value) > 0.01; if (moved || frame % (G.quality >= 2 ? 8 : 20) === 0) { lastFar.copy(ctr); lastDir.copy(U.sunDir.value); } else ctr.copy(lastFar); if (moved || frame % (G.quality >= 2 ? 8 : 20) === 0) { lastNear.copy(cover[0].c); lastHalf = half; fit(far, clamp(half * 4, 240, 520), far.shadow.mapSize.x, 620); far.shadow.needsUpdate = true; } }
  }
  const sky = {
    presets: PRESETS, env: cube.texture, refreshEnv() { envDirty = true; },
    sun, far, hemi, state, group,
    /** after the frame: everyone throws shadows again */
    unhide() { for (const o of hidden) o.castShadow = true; hidden.length = 0; },
    /** can a sphere at p (radius r) throw a shadow into the near (0) or far (1) map? */
    cover(k, p, r) { const v = cover[k], x = p.x - v.c.x, y = p.y - v.c.y, z = p.z - v.c.z, h = v.half + r; return Math.abs(x * v.ex.x + y * v.ex.y + z * v.ex.z) < h && Math.abs(x * v.ey.x + y * v.ey.y + z * v.ey.z) < h; },
    /** Instant change. Merges with the current sky; when no level is loaded (or reset:true) starts from defaults. null removes an override. */
    set(o = {}) { if (tw) { tw.res(); tw = null; } if (!G.L || o.reset) reset(); const w0 = tgt.wx, g0 = grade; parse(o); commit(); resolve(); if (o.grade !== undefined || o.preset || o.reset || !G.L) G.pipeline?.setGrade?.(grade || (state.night > 0.5 ? 'night' : 'neutral'), 0); if (o.weather !== undefined || w0 !== tgt.wx) G.fx?.weather?.(tgt.wx, tgt.wx === 'clear' ? 0 : o.amount ?? 1); return sky; },
    /** Smooth change over dur seconds of game time. Time runs forward through midnight if needed. */
    tween(o = {}, dur = 4) {
      if (tw) { tw.res(); tw = null; } const from = { n: { ...n }, ov: Object.fromEntries(Object.entries(ov).map(([k, v]) => [k, { v: v.v.isColor ? v.v.clone() : v.v, w: v.w }])), wx: { ...wx } }; parse(o); if (o.time != null && tgt.n.time < from.n.time - 12) tgt.n.time += 24; if (o.grade !== undefined || o.preset) G.pipeline?.setGrade?.(grade || 'neutral', dur); if (o.weather !== undefined) G.fx?.weather?.(tgt.wx, tgt.wx === 'clear' ? 0 : o.amount ?? 1);
      if (G.test?.auto) dur = Math.min(dur, 0.25); if (dur <= 0) { commit(); resolve(); return Promise.resolve(); } return new Promise(res => { tw = { from, t: 0, dur, res }; });
    },
    /** Lightning: double flash + a bolt ahead of the camera */
    lightning() { flashT = 0; strike(); G.audio?.sfx?.('thunder'); },
    update(dt) {
      updateIllustration();
      frame++; U.time.value += dt; if (tw) { tw.t += dt; const f = clamp(tw.t / tw.dur), e = f * f * (3 - 2 * f), F = tw.from; for (const k in n) n[k] = lerp(F.n[k], tgt.n[k], e);
        for (const k of new Set([...Object.keys(F.ov), ...Object.keys(tgt.ov)])) { const a = F.ov[k], b = tgt.ov[k]; if (a && b != null) ov[k] = b.isColor ? { v: a.v.clone().lerp(b, e), w: lerp(a.w, 1, e) } : { v: lerp(a.v, b, e), w: lerp(a.w, 1, e) }; else if (b != null) ov[k] = { v: b.isColor ? b.clone() : b, w: e }; else if (a) { if (e >= 1) { delete ov[k]; delete tgt.ov[k]; } else ov[k] = { v: a.v, w: a.w * (1 - e) }; } }
        for (const k of new Set([...Object.keys(F.wx), tgt.wx])) { const w = lerp(F.wx[k] || 0, k === tgt.wx ? 1 : 0, e); if (w > 0.0001) wx[k] = w; else delete wx[k]; } if (f >= 1) { const r = tw.res; tw = null; tgt.n.time = n.time = ((n.time % 24) + 24) % 24; r(); } resolve(); }
      drift += dt * n.wind; dU.uDrift.value = drift * 0.0016; U.cloudOff.value.set(drift * 0.0016, drift * 0.0007);
      if (flashT >= 0) { flashT += dt; const t = flashT; U.flash.value = t < 0.07 ? 1 : t < 0.13 ? 0.15 : t < 0.2 ? 0.85 : Math.max(0, 0.7 * (1 - (t - 0.2) / 0.35)); bolt.visible = t < 0.28 && !(t > 0.08 && t < 0.13); if (t > 0.6) { flashT = -1; U.flash.value = 0; bolt.visible = false; } hemi.intensity = baseA * (1 + 1.7 * U.flash.value); }
      if (G.player?.pos) U.player.value.copy(G.player.pos); sky.sync();
    },
    /** called by the pipeline right before drawing so a camera moved after update() still has sky and shadow in place */
    sync() { sky.unhide(); const p = G.camera.position; group.position.set(0, 0, 0); bolt.position.copy(p); sU.uPx.value = Math.max(1, rd.domElement.height / 640); updateShadows(); if (G.flora !== undefined && (envDirty && (!tw || ++envAge > 5))) shootEnv(); },
  };
  resolve(); return sky;
}
