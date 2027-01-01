// CAJAMARCA, the place. Plaza centre at the origin; north = -Z; east (+X) is the causeway, the baths and the army on the slope;
// west (-X) is the empty town and its hill. Used only by cajamarca.js.
import * as THREE from 'three';
import { G, rng, clamp, lerp, smooth } from '../core/ctx.js';
import { fbm, noise2, ridged } from '../core/noise.js';
import { mat, tex } from '../render/materials.js';
import * as M from '../world/monuments.js';
import * as P from '../world/props.js';
import * as I from '../world/inca.js';

export const PL = { w: 230, d: 220 }, F = 0.12;
/** the far slope where the army lies */
export const CAMP = { x0: 470, x1: 980, z0: -560, z1: 560 };
/** the causeway to the baths */
export const CAUSEWAY = [[126, 17], [210, 15], [320, 6], [430, -4], [520, -10]];
const plazaK = (x, z) => 1 - smooth(150, 215, Math.max(Math.abs(x + 8) * 0.92, Math.abs(z)));
export function height(x, z) {
  const n = fbm(x / 140, z / 140, 4), n2 = noise2(x / 23, z / 23, 3);
  let h = -0.4 + 1.6 * n + 0.25 * n2;                                   // valley floor: a league of open plain
  const e = smooth(400, 1000, x + 60 * noise2(z / 210, 2.2)); h += e * e * (150 + 70 * n) + smooth(350, 540, x) * 9;   // the slope of tents
  h += 95 * Math.exp(-(((x + 560) / 210) ** 2) - ((z + 120) / 240) ** 2) * (0.8 + 0.3 * ridged(x / 80, z / 80, 3));      // the town's hill
  h += smooth(170, 520, -x) * (10 + 6 * n);
  h += smooth(420, 1000, Math.abs(z)) ** 1.6 * (170 + 90 * n);          // valley walls
  return lerp(h, -0.06, plazaK(x, z));
}
export const terrain = {
  size: 2300, segments: 256, height, palette: 'gold', dry: 0.9,
  splat(x, z, h, slope, n) { const k = plazaK(x, z), o = {}; if (k > 0.02) o.dirt = smooth(0.02, 0.5, k + n * 0.15); return o; },
  grass: { kind: 'ichu', density: 0.55, mask: (x, z) => 1 - smooth(0.0, 0.35, plazaK(x, z)), height: 0.55 },
  far: [{ kind: 'andes', height: 1.5, snow: 0.25, seed: 11 }],
};
export const W = { plaza: null, A: {}, breach: null };
const safe = (name, fn) => { try { const r = fn(); r?.catch?.(e => console.warn('cajamarca: skipped', name, String(e.message || e).slice(0, 120))); return r; } catch (e) { console.warn('cajamarca: skipped', name, String(e.message || e).slice(0, 120)); return null; } };
/** prop on a known floor height (halls have roofs: never let groundY pick the thatch) */
export const put = (L, o, x, z, ry = 0, y = F) => P.put(L, o, x, z, ry, y);

/** the plan of the square, drawn with a finger in spilled flour */
export function flourPlan() {
  const t = tex.canvas(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h); const g = c.createRadialGradient(256, 256, 40, 256, 256, 250); g.addColorStop(0, 'rgba(244,238,222,.96)'); g.addColorStop(.75, 'rgba(240,232,214,.8)'); g.addColorStop(1, 'rgba(240,232,214,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const R = rng(5); c.fillStyle = 'rgba(250,246,236,.5)'; for (let i = 0; i < 260; i++) { const a = R() * 6.3, r = 170 + R() * 80; c.beginPath(); c.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 1 + R() * 5, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(70,48,30,.82)'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 9;
    const L_ = (...p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
    L_([120, 110], [120, 225]); L_([120, 290], [120, 400]); L_([150, 100], [400, 215]); L_([150, 410], [400, 295]); L_([410, 228], [410, 282]);   // three halls, the gate side
    c.lineWidth = 5; c.beginPath(); c.arc(262, 256, 14, 0, 7); c.stroke(); c.strokeRect(366, 222, 26, 22);                                      // where he will stop; the little fort
    for (const [x, y] of [[170, 132], [230, 158], [290, 186], [350, 214], [170, 380], [230, 354], [290, 326], [350, 298], [132, 150], [132, 190], [132, 330], [132, 370]]) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.stroke(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), mat({ map: t, transparent: true, rough: 1 })); m.renderOrder = 2; m.receiveShadow = true; return m;
}

export async function build(L) {
  const p = W.plaza = M.cajamarcaPlaza({ w: PL.w, d: PL.d }); M.put(L, p, 0, 0, 0); W.A = p.userData.anchors || {}; W.breach = p.userData.breach; G.caj = W;
  const R = rng(41), q = [0.6, 1, 1.2][G.quality] ?? 1, N = n => Math.round(n * q);
  // the last lip of the fort stair is a hand too high for a walking man: three unseen treads
  { const T = W.A.usnuTop, top = G.world.groundY(T.x, T.z, T.y + 1), e = T.x - 3, ramp = x => top - 0.403 + (x - e) * 0.677; for (let i = 0; i < 9; i++) { const x0 = e - 0.8 + i * 0.1; G.world.addBox({ x: (x0 + e + 0.05) / 2, y: 0, z: T.z, w: e + 0.05 - x0, h: Math.min(top, ramp(x0) + 0.12 + i * 0.035), d: 4.2, cam: false }); } }
  // the wall that will come down: keep its collider in our own hands so a retry can stand it up again
  { const live = p.userData.live || p.userData.world || [], c = live.find(k => k.tag === 'breach'); W.bc = c ? { live: c, spec: { ...c } } : null; }
  // ---- the lodging (north-west hall): cloth baled to the roof, a brazier, benches
  const bale = (x, z, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const k = r(), o = k < 0.45 ? P.crate({ s: 0.7 + r() * 0.3 }) : k < 0.8 ? P.sack({ c: ['#d9bd8c', '#b8452a', '#c9a24a', '#7a2f3a'][i % 4] }) : P.pot_aribalo({ h: 0.7 + r() * 0.5 }); put(L, o, x + (r() - 0.5) * 2.6, z + (r() - 0.5) * 1.1, r() * 6.3); } };
  safe('bales', () => { bale(-133.5, -92, 9, 1); bale(-129, -91.2, 7, 2); bale(-124, -92, 6, 3); bale(-134, -100, 6, 4); for (let i = 0; i < 5; i++) put(L, P.crate({ s: 0.9 }), -134.2 + (i % 3) * 0.95, -93 - (i / 3 | 0) * 0.3, 0, F + (i > 2 ? 0.9 : 0)); put(L, P.rug({ w: 2.6, d: 1.8 }), -130, -98.5, 0.2); put(L, P.pot_aribalo({ h: 0.55 }), -131.3, -99.6, 0); });
  safe('brazier', () => { put(L, P.brazier({ lit: true }), -128, -50); for (const [dx, dz, ry] of [[-2.1, 0, 1.57], [2.1, 0, -1.57], [0, 2.2, 3.14]]) put(L, P.bench({ w: 1.6 }), -128 + dx, -50 + dz, ry); put(L, P.weapon_rack({}), -134.6, -55, 1.57); put(L, P.armour_stand(), -134.4, -46, 1.57); put(L, P.banner({ kind: 'burgundy', h: 4 }), -134.2, -50.5, 1.57); });
  safe('table', () => { put(L, P.table({ w: 2.4, d: 1.1 }), -129.5, -66.8, 0); for (const [x, z] of [[-133, -70], [-133, -60], [-125, -73]]) put(L, P.sack({}), x, z, R() * 6); });
  // ---- the halls of the horse: hitching rails, fodder, saddles' worth of clutter
  safe('rails', () => { for (const tag of ['N', 'S']) (W.A[tag + '.hide'] || []).forEach((a, i) => { if (i !== 3 && i !== 7) return; const s = tag === 'N' ? -1 : 1; put(L, P.hitching_post(), a.x - Math.sin(a.yaw) * 6, a.z - Math.cos(a.yaw) * 6, a.yaw); put(L, P.basket({ fill: 'maize' }), a.x - Math.sin(a.yaw) * 4 + s, a.z - Math.cos(a.yaw) * 4, 0); }); });
  // ---- the fort: Candia's two guns look east
  safe('guns', () => { const c = W.A.cannon || []; for (const i of [2, 3]) if (c[i]) put(L, P.falconet({}), c[i].x + 2.5, c[i].z, Math.PI / 2, c[i].y); if (c[0]) { put(L, P.crate({ s: 0.6 }), c[0].x + 1, c[0].z + 1.5, 0.4, c[0].y); put(L, P.barrel?.({}) || P.crate({}), c[1].x + 1, c[1].z - 1.5, 0, c[1].y); } });
  // ---- things a town leaves when it leaves in a hurry (nothing on the swept floor of the square itself)
  safe('left', () => { for (const [x, z, k] of [[-118, 12, 0], [-112, -112, 1], [-101, 112, 2], [96, 30, 0], [100, -30, 1]]) put(L, [P.pot_aribalo({ h: 1.1 }), P.basket({ fill: 'maize' }), P.loom?.({}) || P.basket({})][k], x, z, R() * 6); });
  // ---- the town behind the sunset gate: kanchas along the street, shut and silent
  safe('town', () => {
    const r = rng(9); for (let i = 0; i < N(9); i++) { const s = i % 2 ? 1 : -1, x = -168 - (i >> 1) * 27 - r() * 6, z = s * (17 + r() * 5), ry = s > 0 ? Math.PI : 0, y = G.terrain.heightAt(x, z + s * 6); const o = i % 3 === 0 ? I.kancha({ w: 20, d: 16 }) : I.house({ w: 9 + r() * 4, d: 6 + r() * 2 }); I.put(L, o, x, z + s * (i % 3 === 0 ? 8 : 3), ry); }
    for (let i = 0; i < N(9); i++) { const a = r() * 6.3, d = 230 + r() * 210, x = -190 + Math.cos(a) * d * 0.55 - 120, z = Math.sin(a) * d; if (Math.abs(z) < 34 || plazaK(x, z) > 0) continue; I.put(L, r() < 0.3 ? I.qollqa({}) : I.house({ w: 8 + r() * 5, d: 6 + r() * 2 }), x, z, r() * 6.3); }
  });
  safe('road', async () => { const { createRoad } = await import('../world/roads.js'); createRoad(L, { points: CAUSEWAY, width: 7, style: 'highland_paved', colliders: false }); });
  // ---- plants: only outside the walls
  const out = (x, z) => plazaK(x, z) <= 0 ? 1 : 0, Fl = G.flora;
  safe('flora', () => {
    Fl.scatter('molle', { count: N(60), area: { x0: -640, z0: -420, x1: 330, z1: 420 }, mask: (x, z) => out(x, z) * (Math.abs(z) > 30 || x > 0 ? 1 : 0) * (x < -140 || Math.abs(z) > 150 ? 1 : 0.25), seed: 3, scale: [0.8, 1.4], collide: true });
    Fl.scatter('agave', { count: N(150), area: { x0: -500, z0: -400, x1: 420, z1: 400 }, mask: out, seed: 5, scale: [0.7, 1.3] });
    Fl.scatter('maize', { count: N(900), area: { x0: 170, z0: 40, x1: 400, z1: 260 }, mask: (x, z) => out(x, z) * (noise2(x / 60, z / 60, 2) > -0.1 ? 1 : 0), seed: 7 });
    Fl.scatter('rock_cluster', { count: N(40), area: { x0: -600, z0: -450, x1: 450, z1: 450 }, mask: out, seed: 8, scale: [0.6, 1.8] });
    Fl.scatter('totora', { count: N(260), area: { x0: 240, z0: -160, x1: 430, z1: 20 }, mask: out, seed: 12 });
  });
}

/** the halls are lit by what comes in at the doors: nothing at night but firelight, a blade at dawn, a furnace at noon */
const INSIDE = { night: ['#5a3a2c', 0], predawn: ['#4a3a44', 0], dawn: ['#d8a890', 0.7], day: ['#ffffff', 1], dusk: ['#c86a4a', 0.5] };
export function interior(mode = 'night', k = 1) {
  const [hex, beams] = INSIDE[mode] || INSIDE.night, c = new THREE.Color(hex).multiplyScalar(k); if (!W.plaza) return;
  W.plaza.traverse(o => { if (!o.isMesh) return; if (/^mon:i/.test(o.material.name || '')) o.material.color.copy(c); else if (o.name === 'beam' || o.name === 'pools') { o.visible = beams > 0; } });
}

/** the mud wall by the fort: standing, or down */
export function setBreach(down) {
  if (!W.plaza) return; W.plaza.traverse(o => { if (/^breachWall/.test(o.name)) o.visible = !down; else if (/^rubble/.test(o.name)) o.visible = !!down; });
  const b = W.bc; if (!b) return; if (down && b.live) { G.world.remove(b.live); b.live = null; } else if (!down && !b.live) { const s = b.spec; b.live = G.world.addBox({ x: s.x, y: s.y, z: s.z, w: s.w, h: s.h, d: s.d, ry: s.ry, tag: 'breach' }); }
}
