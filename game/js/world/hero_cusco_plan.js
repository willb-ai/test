// Cusco, November 1533: the plan, the ground and the light. Owner: hero_cusco.
// CITY FRAME (metres, y up). The Inca grid runs down the tongue of land between two canals, so the axes follow it, not the compass:
//   +Z = down the axis (true south-east, sunrise side) ; -Z = true north-west (the road from Cajamarca) ; +X = true north-east ; -X = true south-west.
//   Origin = centre of Haukaypata. True north is the direction (+.71, -.71): towards Sacsayhuaman, as it should be.
import { clamp, lerp, smooth } from '../core/ctx.js';
import { noise2, fbm, ridged } from '../core/noise.js';
import { roadCarve } from './roads.js';
const pl = (k, t) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], q = (t - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], q); } return k[k.length - 1][1]; };
export const R = { // rectangles {x0,x1,z0,z1}
  haukay: { x0: -60, x1: 62, z0: -52, z1: 52 }, kusi: { x0: -160, x1: -77, z0: -48, z1: 48 },
  casana: { x0: -58, x1: -6, z0: -108, z1: -56 }, qora: { x0: -1.6, x1: 62, z0: -108, z1: -56 }, dead: { x0: 66, x1: 118, z0: -50, z1: 50 },
  amaru: { x0: -60, x1: 17.9, z0: 56, z1: 116 }, aclla: { x0: 22.1, x1: 76, z0: 56, z1: 116 }, low: { x0: -60, x1: 17.9, z0: 120, z1: 184 }, low2: { x0: 22.1, x1: 76, z0: 120, z1: 184 }, edge: { x0: 80, x1: 118, z0: 56, z1: 116 }, edge2: { x0: 80, x1: 118, z0: 120, z1: 184 },
  sun: { x0: -24, x1: 92, z0: 208, z1: 302 },
};
export const SUNROAD = { x0: 17.9, x1: 22.1, z0: 54, z1: 186 }, TY = -7; // Intik'ijllu, the lane of the Sun; level of the temple
export const PASS = { x: -66, z: -404 }, ROAD_N = [[-20, -512], [-52, -450], [-66, -404], [-104, -346], [-84, -292], [-50, -252], [-76, -206], [-63, -160], [-62.4, -114]];
const AX = [[-520, 92], [-440, 72], [-404, 66], [-372, 60], [-330, 45], [-260, 26], [-190, 12], [-130, 4], [-110, 1.2], [-58, 0], [54, 0], [186, TY], [305, TY], [345, -11], [420, -17], [470, -19], [520, -20]];
/** height of the axis street surface at z */
export const axisY = z => pl(AX, z);
const saphiX = z => z < -150 ? -69 - smooth(-150, -330, z) * 70 + noise2(z / 40, 2) * 5 * smooth(-150, -200, z) : z > 312 ? -69 + smooth(312, 430, z) * 76 : -69, tullX = z => z > 312 ? 126 - smooth(312, 430, z) * 104 : z < -130 ? 126 - smooth(-130, -260, z) * 20 : 126;
export { saphiX, tullX };
const terr = (h, st, k) => { const q = h / st, i = Math.floor(q), f = q - i, e = clamp((f - .80) / .2); return lerp(h, (i + f * .10 + e * e * (3 - 2 * e) * .90) * st, k); };
export const HILL = { x: 176, z: -262, y: 82 };
/** distance of the crest outline of Sacsayhuaman hill: a long spur, steep on the city side */
const hillH = (x, z) => { const dx = x - HILL.x, dz = z - HILL.z, c = .80, s = .6, a = dx * c + dz * s, b = -dx * s + dz * c, d = Math.hypot(Math.max(0, Math.abs(a) - 62), Math.max(0, Math.abs(b) - 20) * 1.0); return { d, side: b }; };
function raw(x, z) {
  let h = axisY(z); const n = fbm(x / 70, z / 70, 4), w = smooth(-168, -250, x), e = smooth(138, 210, x);
  h += smooth(-72, -120, x) * smooth(-120, -260, z) * 8 * n; // Carmenca slopes
  const west = Math.max(0, -165 - x), east = Math.max(0, x - 136); h += west * .20 + Math.pow(Math.max(0, west - 90) / 100, 2) * 26 + east * .24 + Math.pow(Math.max(0, east - 110) / 100, 2) * 30; h += (w + e) * 5 * n;
  h = terr(h, 3.1, Math.max(w, e) * smooth(.34, .0, Math.abs(n - .1)) * smooth(430, 380, Math.abs(z)));
  const q = hillH(x, z), rise = 1 - smooth(8, q.side > 0 ? 92 : 120, q.d); if (rise > 0) { let y = lerp(h, HILL.y, Math.pow(rise, q.side > 0 ? 1 : 1.15)); y = terr(y, 4.2, .75 * smooth(0, .25, rise) * smooth(1, .8, rise)); h = Math.max(h, y); }
  // the ridge where the Sun comes up, with the pillars
  const rx = smooth(20, 190, x + noise2(z / 50, 3) * 16), rz = smooth(330, 462, z + (x - 150) * .10); h += rx * rz * (150 + 26 * ridged(x / 130, z / 130, 4)); const nr = smooth(-430, -520, z); h += nr * 22 * ridged(x / 90, z / 90, 4) * smooth(20, 80, Math.abs(x + 40));
  // plazas are dead level
  const lvl = (r, y, m = 4) => { const k = smooth(m, 0, Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1)); if (k > 0) h = lerp(h, y, k); }; lvl(R.kusi, -.4, 8); lvl(R.haukay, 0); lvl(R.dead, 0);
  // temple garden steps down to the canal
  if (z > 204 && z < 306 && x < -24 && x > -66) h = lerp(h, x > -37 ? TY - 1.5 : x > -50 ? TY - 3.4 : TY - 5.3, smooth(204, 207, z) * smooth(306, 303, z));
  // the two canals
  for (const c of [saphiX(z), tullX(z)]) { const d = Math.abs(x - c), k = smooth(3.6, 2.7, d); if (k > 0 && (z < 432)) h = lerp(h, h - 3.4, k); }
  return h;
}
let carve = null; const C_ = () => carve ||= roadCarve(ROAD_N, 4.6, { style: 'highland_paved', height: raw });
export const northCarve = () => C_();
export const groundH = (x, z) => { let h = raw(x, z); if (z < -112 && x > -190 && x < 60) h = C_()(x, z, h); return h; };
const inR = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
export const inCity = (x, z) => x > -66 && x < 121 && z > -200 && z < 316;
/** pass as the level's `terrain` */
export const CUSCO_TERRAIN = {
  size: 1040, segments: 620, palette: 'gold', snowLine: 400, height: groundH,
  splat(x, z, h, s, n) {
    const o = {}; if (inR(R.haukay, x, z, 1)) return { grass: 0, dry: .3, dirt: .12, rock: 0, sand: .58, path: 0, terrace: 0 }; if (inR(R.kusi, x, z, 3)) return { grass: 0, dry: .1, dirt: .35, rock: 0, sand: .6, path: 0, terrace: 0 };
    if (x < -24 && x > -66 && z > 204 && z < 306) return { grass: 0, dry: 0, dirt: 0, rock: 0, sand: 1, path: 0, terrace: 0 };
    if (inCity(x, z) || (x > -250 && x < -60 && z > -120 && z < 320)) { o.grass = .05; o.dry = .1; o.dirt = .8; o.rock = 0; o.sand = .25; return o; }
    if (z < -112) C_().splat(x, z, o); if (Math.abs(x) > 130) { o.terrace = .5 * smooth(.2, .0, Math.abs(n - .1)); } return o;
  },
  grass: { kind: 'ichu', density: .5, height: .5, mask: (x, z) => inCity(x, z) || (x > -250 && x < -60 && z > -130 && z < 330) || (x > 120 && x < 250 && z > -130 && z < 330) ? 0 : Math.min(1, Math.max(0, C_().dist(x, z))) },
  far: [{ kind: 'andes', dir: Math.PI + .5, arc: 3.5, soft: .5, height: .92, snow: .8, seed: 11, heroes: 9 }, { kind: 'hills', height: .35, snow: 0, seed: 5 }], water: null, // snow ranges north and west, behind and beside the rider; the sunrise side stays bare so the Sun clears the ridge of the pillars
};
/** light. G.sky.set(CUSCO_SKY.dawn); G.sky.tween(CUSCO_SKY.sunrise, 14) ... sunAz is measured from +Z towards +X in this frame */
export const CUSCO_SKY = {
  // saffron on black: the light is yellow, the shade is violet-blue, and the dust lies in the valley floor below the eye, never in the lanes
  dawn: { preset: 'cusco', time: 5.6, sunEl: 3.2, sunAz: 15, sunI: .32, ambI: .5, zenith: '#0d1236', mid: '#3d3a6a', horizon: '#e8742a', glow: '#ff9c34', aerial: '#4a4470', ambSky: '#3c4696', ambGround: '#5a4050', dust: .3, dustH: 16, dustY: -22, stars: .2, cloud: .42, shafts: .5, cloudShadow: 0, fogNear: 160 },
  sunrise: { preset: 'cusco', time: 6.4, sunEl: 11.5, sunAz: 17, sunI: 1.75, ambI: .62, zenith: '#1a2c72', mid: '#7a6a98', horizon: '#ffb02e', glow: '#ffd05a', aerial: '#9a7a78', ambSky: '#5a66cc', ambGround: '#a06a44', dust: .36, dustH: 15, dustY: -22, shafts: 1, cloudShadow: .1, fogNear: 160 },
  morning: { preset: 'cusco', time: 8.6, sunEl: 36, sunAz: 34, sunI: 1.6, ambI: .72, zenith: '#1c4690', mid: '#7f94b4', horizon: '#ffc868', glow: '#ffe09a', aerial: '#a89a90', ambSky: '#6a7ed4', ambGround: '#b08050', dust: .26, dustH: 15, dustY: -22, shafts: .8, cloudShadow: .1, fogNear: 180 },
  noon: { preset: 'cusco', time: 11.7, sunEl: 66, sunAz: -38, sunI: 1.75, ambI: .8, dust: .2, dustH: 14, dustY: -22, shafts: .5, zenith: '#113a88', mid: '#5f8fb8', horizon: '#ffd894', glow: '#fff0c0', aerial: '#a8a090', ambSky: '#7c92d8', ambGround: '#b89060', sunSize: 1, cloudShadow: .1, fogNear: 200 },
  burning: { preset: 'cusco', time: 6.2, sunEl: 7, sunAz: 17, sunI: .8, ambI: .5, zenith: '#14080c', mid: '#5a1c14', horizon: '#ff6a1c', glow: '#ff8a2c', aerial: '#6a2a1c', dust: 1, dustH: 60, cloud: .8, shafts: 1, sunColor: '#ff6a2a' },
};
// inside the great halls: CUSCO_SKY.inside(name) = the same hour with no sky light and no dust
CUSCO_SKY.inside = (n = 'noon') => ({ ...CUSCO_SKY[n], indoor: 1, dust: 0, shafts: 0 });
export { raw, pl, inR };
