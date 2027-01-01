// Showcase: one climb from the coast to a pass. ?demo=world/roads&site=coast|valley|causeway|paved|stair|ledge|pass|royal|worn|far|tunnel|props  (&time=17) Owner: roads.
import * as THREE from 'three';
import { G, clamp, lerp, smooth, rng } from '../core/ctx.js';
import { noise2, fbm, ridged } from '../core/noise.js';
import { createTerrain } from './terrain.js';
import { createRoad, roadCarve, roadProps as RP } from './roads.js';
import { U } from '../render/materials.js';
import { Actor } from '../core/actor.js';
const pl = (k, z) => { for (let i = 1; i < k.length; i++) if (z >= k[i][0]) { const a = k[i - 1], b = k[i], t = (z - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], t); } return k[k.length - 1][1]; };
function base(x, z) {
  let h; const dune = 3.2 + 2.6 * Math.max(0, noise2(x / 46, z / 30, 4)) + fbm(x / 70, z / 70, 3) * 1.6, apron = pl([[20, 1.6], [0, 4], [-20, 9], [-40, 17], [-62, 27], [-74, 42], [-88, 58], [-110, 96], [-150, 122], [-320, 170]], z), west = pl([[20, 2], [-40, 4], [-66, 10], [-80, 36], [-88, 64], [-94, 84], [-108, 124], [-150, 142], [-320, 190]], z + Math.sin(x * .05) * 5);
  const g = smooth(-2, -34, x); h = z > 20 ? dune : lerp(apron, west, g); if (z > 0 && z <= 40) h = lerp(lerp(apron, west, g), dune, smooth(8, 40, z));
  if (z < 20) { const k = smooth(20, -60, z); h += k * (ridged(x / 90, z / 90, 4, 2) - .45) * 26 * smooth(-30, -130, z) + k * fbm(x / 26, z / 26, 4) * lerp(5, 2, g) + k * lerp(1, .4, g) * smooth(-50, -70, z) * fbm(x / 9, z / 9, 3, 2, .5, 4) * 3.2; const v = 91 + Math.max(0, Math.abs(x + 192 + (z + 130) * .1) - 11) * 1.25 + fbm(x / 20, z / 20, 3) * 4; h = Math.min(h, lerp(400, v, smooth(-60, -95, z))); if (z < -150 && x < -110) h = Math.min(h, v - (-150 - z) * .12); }
  const ms = 1 - smooth(18, 34, Math.hypot((x - 36) * .5, z - 42)); h = lerp(h, -.35 + noise2(x / 6, z / 6) * .28, ms); if (x > 130) h = lerp(h, -5, smooth(130, 210, x + noise2(z / 40, 1) * 20) * smooth(20, 60, z)); if (x < -50 && z > 130) h = lerp(h, 4, smooth(-50, -80, x) * smooth(130, 150, z)); return h;
}
const R = {
  coast: { p: [[74, 318], [56, 152, 4.5]], w: 7, o: { posts: true } }, valley: { p: [[56, 152, 4.5], [46, 110], [40, 74, 2.6]], w: 4.4, o: { stone: 'coast' }, style: 'valley_walled' }, causeway: { p: [[40, 74, 2.6], [38, 44], [30, 10]], w: 4 },
  paved: { p: [[30, 10, 2.6], [52, -8, 6], [86, -20, 10.5], [112, -38, 17], [106, -56, 22], [86, -62, 26]], w: 3.6, style: 'highland_paved' }, stair: { p: [[86, -62, 26], [60, -67, 35.5], [34, -75, 46.5], [8, -87, 59]], w: 2.8 },
  ledge: { p: [[8, -87, 59], [-25, -88, 63], [-60, -93, 67], [-100, -91, 72.5], [-140, -96, 80], [-172, -112, 88]], w: 2.4, style: 'cliff_ledge' }, pass: { p: [[-172, -112, 88], [-188, -135, 91.5], [-194, -168, 91.8], [-204, -215, 86]], w: 3.4, style: 'highland_paved' },
  royal: { p: [[-290, 196], [-60, 186]], w: 10 }, worn: { p: [[-120, 20], [-100, 60], [-112, 100], [-90, 128]], w: 2.6 },
};
// cam: (road frame) s, t, up -> look s, t, up ; who: [[cast,s,t,walk direction +1/-1,clip]]
const SITES = {
  coast: { r: 'coast', time: 17.3, cam: [18, -1.2, 2.1, 90, 3, 1.6], fov: 42, who: [['tallan', 31, .4, 1], ['tallan', 58, -1, 1]] },
  coast_near: { r: 'coast', time: 17.1, cam: [60, -5.6, 1.1, 72, 1, .5], fov: 50, who: [['tallan', 72, -.6, 1]] },
  valley: { r: 'valley', time: 10.3, cam: [6, -.9, 1.7, 40, 1, 1.8], fov: 50, who: [['commoner_f', 21, .6, 1]] },
  causeway: { r: 'causeway', time: 17.4, cam: [20, -13, 1.9, 34, 2, .7], fov: 48, who: [['inca_noble', 33, 0, 1]] },
  paved: { r: 'paved', time: 16.9, cam: [26, 0, 1.15, 42, .2, .9], fov: 48, who: [['chasqui', 41, .5, -1]] },
  paved_near: { r: 'paved', time: 16.9, cam: [44, -.6, 1.3, 47.5, .3, 0], fov: 50, who: [] },
  paved_wall: { r: 'paved', time: 16.4, cam: [44, -7, .6, 58, 0, .2], fov: 50, who: [['chasqui', 58, 0, 1]] },
  stair: { r: 'stair', time: 9.2, cam: [6, .2, 1.3, 24, 0, 2.6], fov: 52, who: [['inca_lancero', 19, -.3, 1]] },
  stair_near: { r: 'stair', time: 9.2, cam: [30, -.5, 1.5, 34.5, 0, .5], fov: 50, who: [] },
  ledge: { r: 'ledge', time: 16.8, cam: [70, .3, 1.7, 94, -1.5, .6], fov: 58, who: [['inca_lancero', 82, 0, 1]] },
  ledge_out: { r: 'ledge', time: 16.6, cam: [58, 26, 6, 92, -2, -3], fov: 55, who: [['pizarro', 84, 0, 1], ['inca_lancero', 88, 0, 1]] },
  pass: { r: 'pass', time: 14.6, cam: [34, 1.5, 1.5, 54, -2.4, 1.6], fov: 48, who: [['pizarro', 46, .5, 1]] },
  royal: { r: 'royal', time: 15.8, cam: [60, 0, 1.6, 130, 0, 1.2], fov: 40, who: [['inca_guard', 84, -3, -1], ['inca_guard', 84, 3, -1], ['inca_noble', 92, 0, -1]] },
  worn: { r: 'worn', time: 16.3, cam: [40, 0, 1.5, 54, .2, .2], fov: 50, who: [['commoner_m', 55, 0, 1]] },
  far: { r: 'stair', time: 16.8, abs: [70, 26, 215, 20, 46, -80], fov: 42, who: [] }, far2: { r: 'ledge', time: 16.8, abs: [-60, 30, 120, -90, 66, -90], fov: 40, who: [] },
  top: { r: 'ledge', time: 16.8, abs: [60, 150, 60, 0, 40, -80], fov: 60, who: [] },
  tunnel: { r: 'worn', time: 9, tunnel: 1, fov: 52, who: [] }, tunnel_in: { r: 'worn', time: 9, tunnel: 2, fov: 62, who: [] }, props: { r: 'worn', time: 8.6, abs: [-176, 9.5, 24, -176, 5, 40], fov: 60, props: 1, who: [] },
};
export async function demo(G_, query) {
  const id = query?.get('site') || 'paved', S = SITES[id] || SITES.paved, t0 = performance.now(), carves = {}; let H = base; for (const k in R) { const r = R[k], prev = H, c = carves[k] = roadCarve(r.p, r.w, { style: r.style || (k === 'ledge' ? 'cliff_ledge' : k), height: prev }); H = (x, z) => c(x, z, prev(x, z)); }
  const list = Object.values(carves), field = (x, z) => z > 60 && z < 156 && x > -20 && x < 125;
  const T = G.terrain = createTerrain({ size: 640, segments: 512, height: H, palette: 'andes', dry: .8, splat: (x, z, h, sl) => { const o = {}; if (z > 142 + noise2(x / 20, 3) * 9) { o.sand = 1; o.grass = 0; o.dry = 0; o.dirt = 0; o.rock = smooth(.5, .7, sl); } for (const c of list) c.splat(x, z, o); return o; }, grass: { kind: 'ichu', density: .8 }, water: { level: 0, waves: .12, color: '#3f7f86', deep: '#173f58' }, far: { kind: 'andes', heroes: 8 } }); G.scene.add(T.group);
  G.sky.set({ time: +(query?.get('time') || S.time), cloud: .25, haze: .5, wind: .6, ...(S.sky || {}) }); G.sky.update(.02);
  const roads = {}; for (const k in R) roads[k] = createRoad(null, { carve: carves[k], style: R[k].style || k, ...(R[k].o || {}), trees: k === 'valley' && (!!query?.get('all') || /valley|far|top/.test(id)) }); const r = roads[S.r]; window.__roads = roads;
  const pass = roads.pass; pass.place(RP.apacheta({ h: 3.4 }), 52, -1, 3.2); RP.chaskiHuts(null, roads.paved, 47.5, { single: roads.paved.at(47) && 1, off: 1 }); roads.royal.place(RP.topu({}), 100, -1, 1.8); roads.paved.place(RP.topu({ h: 2.3 }), 33, -1, 1.2);
  if (S.props || query?.get('all')) [RP.topu({}), RP.apacheta({ h: 2.6 }), RP.cairn({}), RP.post({}), RP.slabStack({}), RP.culvert({ water: false })].forEach((o, i) => (RP.put(null, o, -188 + i * 4.8, 40, Math.PI), T.clearGrass?.(-188 + i * 4.8, 38, 6, 9)));
  const people = [], show = (S) => { const r = roads[S.r]; G.sky.set({ time: S.time }); G.sky.update(.02); for (const a of people.splice(0)) a.remove(); for (const [cast, s, t, d, clip] of S.who) { const p = r.at(s, {}); try { const a = new Actor({ cast, x: p.x + p.nx * t, z: p.z + p.nz * t, y: p.y, yaw: p.yaw + (d < 0 ? Math.PI : 0) }); if (r.stairs.length || clip) a.noGravity = false; if (clip) a.play(clip); else if (S.r !== 'x') a.anim?.setLocomotion?.(1.2, 0, true); people.push(a); } catch (e) { console.log('actor failed', cast, e.message); } }
  let c; if (S.tunnel) { const tn = RP.tunnel({ len: 30 }), x = -210, z = 60; (RP.put(null, tn, x, z, 0, T.heightAt(x, z) + .3), T.clearGrass?.(x, z + 8, 7, 48)); const y = T.heightAt(x, z) + .3; c = S.tunnel === 1 ? [x + 9, y + 2, z - 13, x, y + 3.4, z + 6] : [x - .5, y + 1.7, z + 2, x + .4, y + 1.6, z + 20]; const a = new Actor({ cast: 'inca_lancero', x, z: z + (S.tunnel === 1 ? -1.5 : 13), y: y + .03, yaw: 0 }); people.push(a); }
  else if (S.abs) c = S.abs; else { const k = S.cam, a = r.at(k[0], {}), b = r.at(k[3], {}); c = [a.x + a.nx * k[1], a.y + k[2], a.z + a.nz * k[1], b.x + b.nx * k[4], b.y + k[5], b.z + b.nz * k[4]]; if (c[1] < T.heightAt(c[0], c[2]) + .5) c[1] = T.heightAt(c[0], c[2]) + .5; }
  G.camera.position.set(c[0], c[1], c[2]); G.camera.lookAt(c[3], c[4], c[5]); G.camera.fov = S.fov; G.camera.updateProjectionMatrix(); window.__cam = [...c, S.fov]; return window.__cam; }; show(S); window.__site = id => show(SITES[id]); // jump between views without reloading
  console.log('roads', id, Math.round(performance.now() - t0) + 'ms', 'sun', U.sunDir.value.toArray().map(v => v.toFixed(2)).join(' '), 'stairs', JSON.stringify(Object.fromEntries(Object.entries(roads).map(([k, v]) => [k, v.stats().steps]))));
}
