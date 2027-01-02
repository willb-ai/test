// Inca buildings: walls, halls, courts, platforms, stores, gates, towers. Owner: inca-arch.
// Dimensions: Cajamarca halls ~150 x 14 m, walls "three times the height of a man" (Xerez); roofs steep as the archaeology shows; doors ride-through 2.5 m.
import { clamp, lerp } from '../core/ctx.js';
import { Kit, C, mul, mix, STONE, PAINT, WOOD, GOLD, STRAW } from './inca_kit.js';
import { wallRun, hall, spread, thatchCone, flight, platform, boulders, thatch, TAPER } from './inca_parts.js';
import { finish, compound, live } from './inca_place.js';

let uid = 1; export const kit = o => new Kit(o.seed ?? uid++);
const TINT = { ashlar: STONE.granite, ashlar_big: STONE.trachyte, polygonal: STONE.limestone, fieldstone: STONE.field, adobe: STONE.adobe, plaster: PAINT.cream };
const doorsOf = (d, len, def) => Array.isArray(d) ? d.map(q => ({ ...def, ...q })) : typeof d === 'number' ? spread(d, len, def) : [];
/** stone foot + painted plaster top: paint = 'cream'|'red'|'ochre'|'white'|'none'|{top,band,low} */
function painted(h, o, foot = 0.52) { const t = o.tint || TINT[o.style || 'ashlar'], st = o.style || 'ashlar', p = typeof o.paint === 'object' ? o.paint : { cream: { top: PAINT.cream, band: PAINT.red }, red: { top: PAINT.red, band: PAINT.white }, ochre: { top: PAINT.ochre, band: PAINT.red }, white: { top: PAINT.white, band: PAINT.ochre } }[o.paint]; if (!p) return [{ y0: 0, y1: h, key: st, tint: t }]; const a = h * (p.foot ?? foot), b = Math.min(0.5, h * 0.11); return [{ y0: 0, y1: a, key: st, tint: t }, { y0: a, y1: a + b, key: 'plaster', tint: p.band }, { y0: a + b, y1: h, key: 'plaster', tint: p.top, tint2: p.top2 }]; }

/** Free-standing wall. {len,h,t,style,niches:true|n|[..],doors:n|[{at,w,h,jamb}],battered,cap,tint,paint,band:{y,h,key,tint}} */
export function wall(o = {}) {
  const K = kit(o), { len = 10, h = 3, style = 'ashlar', battered = true } = o, t = o.t ?? clamp(h * 0.3, 0.55, 2.2);
  wallRun(K, { len, h, t, bat: battered === false ? 0 : Math.min(0.08, t * 0.32 / h), key: style, tint: o.tint || TINT[style], layers: o.paint ? painted(h, o) : undefined, doors: doorsOf(o.doors, len, { w: 1.2, h: Math.min(2.2, h * 0.75), jamb: h > 3.4 ? 2 : 1, both: true }), nichesF: o.niches === true ? Math.round(len / 2.2) : o.niches || 0, cap: o.cap === undefined ? (style === 'adobe' ? 'straw' : style === 'fieldstone' ? 'mud' : 'stone') : o.cap, quoins: o.quoins ?? /ashlar|poly/.test(style), band: o.band, climb: o.climb, tag: o.tag }); return finish(K, 'inca_wall', o);
}
/** Great hall. {len,width,h,doors:n|[..],roof:true|'hip'|false,rise,style,paint,posts,back:n,left,right} Long side with doors faces +Z */
export function kallanka(o = {}) {
  const K = kit(o), { len = 42, width = 13, h = 5.2 } = o, n = o.doors ?? Math.max(3, Math.round(len / 9)), def = { w: 2.5, h: Math.min(3.7, h * 0.72), jamb: 2 }, front = doorsOf(n, len - 3, def);
  // small high windows between the doors break the long wall up into slow beats
  const win = o.windows === false ? [] : front.slice(1).map((d, i) => ({ at: (d.at + front[i].at) / 2, y: h * 0.66, w: 0.55, h: 0.85 }));
  hall(K, { len, w: width, h, t: 1.05, bat: 0.055, layers: painted(h, { style: 'ashlar', paint: 'cream', ...o }), front, windowsF: win, back: doorsOf(o.back || 0, len - 3, def), left: doorsOf(o.left || 0, width, { w: 1.3, h: 2.5 }), right: doorsOf(o.right || 0, width, { w: 1.3, h: 2.5 }), nicheGap: 2.6, gableWin: true, posts: o.posts ?? true, climb: o.climb, roof: o.roof === false ? null : { rise: o.rise ?? width * 0.62, hip: o.roof === 'hip', over: 1.15, T: 0.7, tint: o.straw } });
  return finish(K, 'kallanka', o, { eave: h, ridge: h + (o.rise ?? width * 0.62) });
}
/** Single-room house. {w,d,h,style,paint,doors,roof:'hip'|'gable'} */
export function house(o = {}) {
  const K = kit(o), { w = 9, d = 5.8, h = 3.1, style = 'fieldstone' } = o; hall(K, { len: w, w: d, h, t: 0.75, bat: 0.055, layers: painted(h, { style, paint: 'ochre', ...o }, 0.42), front: doorsOf(o.doors ?? 1, w, { w: 1.15, h: 2.05 }), niches: o.niches ?? true, nicheGap: 1.9, climb: o.climb, roof: o.roof === false ? null : { rise: d * 0.62, hip: (o.roof || 'hip') === 'hip', over: 0.75, T: 0.5, tint: o.straw } }); return finish(K, 'inca_house', o);
}
/** Walled court with four houses round a patio, one gate (+Z). {w,d,style,paint} */
export function kancha(o = {}) {
  const { w = 36, d = 32, h = 3.8, style = 'polygonal', paint = 'ochre' } = o, t = o.tint || TINT[style], K = kit(o), def = { h, t: 1.05, bat: 0.07, key: style, tint: t, cap: 'stone', endBat: 0.07 };
  for (let s = 0; s < 4; s++) { const L = s % 2 ? d : w, D = s % 2 ? w : d; K.at(0, 0, 0, s * Math.PI / 2, () => K.at(0, 0, D / 2 - 0.52, 0, () => wallRun(K, { ...def, len: s % 2 ? L - 2.0 : L, endBat: s % 2 ? 0 : 0.07, doors: s === 0 ? [{ at: 0, w: 2.1, h: 2.9, jamb: 2, both: true }] : [], quoins: s % 2 === 0 }))); }
  K.poly('pave', [[-w / 2 + 1, 0.04, d / 2 - 1], [w / 2 - 1, 0.04, d / 2 - 1], [w / 2 - 1, 0.04, -d / 2 + 1], [-w / 2 + 1, 0.04, -d / 2 + 1]], C('#e6cf9f'), { n: [0, 1, 0] });
  const g = finish(K, 'kancha', {}), hs = { style: 'ashlar', paint, tint: o.tint || STONE.granite }, lw = w * 0.56, ld = d * 0.42;
  const list = [{ obj: g }, { obj: house({ ...hs, w: lw, d: 6.4, h: 3.5, doors: 2 }), x: 0, z: -d / 2 + 5 }, { obj: house({ ...hs, w: ld, d: 5.6, h: 3.3 }), x: -w / 2 + 4.6, z: 0.5, ry: Math.PI / 2 }, { obj: house({ ...hs, w: ld, d: 5.6, h: 3.3 }), x: w / 2 - 4.6, z: 0.5, ry: -Math.PI / 2 }];
  const c = compound(list, 'kancha'); return live(c, o);
}
/** Ceremonial platform. {tiers,size:[w,d],h,stairs:true,seat:true,style}. Cajamarca: 25 x 20 x 4.5 m */
export function usnu(o = {}) {
  const K = kit(o), { tiers = 3, size = [25, 20], h = 4.6, style = 'ashlar' } = o, tint = o.tint || TINT[style], step = o.step ?? Math.min(2, size[1] * 0.09), th = h / tiers; let [w, d] = Array.isArray(size) ? size : [size, size * 0.8]; const W = w, D = d;
  for (let i = 0; i < tiers; i++) { K.at(0, i * th, 0, 0, () => platform(K, { w, d, h: th, bat: 0.13, key: style, tint, top: i === tiers - 1 ? 'pave' : 'sand', topTint: i === tiers - 1 ? '#ead9ae' : '#d9b98a' })); w -= step * 2; d -= step * 2; }
  const topW = w + step * 2, topD = d + step * 2, run = o.run ?? 0.36, n = Math.round(h / 0.22), sw = o.stairW ?? 3.6, foot = topD / 2 - th * 0.13 - 0.3 + n * run;
  if (o.stairs !== false) K.at(0, 0, foot, 0, () => flight(K, { w: sw, h, steps: n, run, key: style, tint }));
  if (o.seat !== false) K.at(0, h, -topD * 0.16, 0, () => { K.block(style, 0, 0, 0, 4.2, 0.42, 2.8, mul(C(tint), 1.06), { bev: 0.07 }); K.block(style, 0, 0.42, -0.35, 2.9, 0.62, 1.5, mul(C(tint), 1.1), { bev: 0.08 }); K.block(style, 0, 1.04, -0.95, 2.9, 1.0, 0.32, mul(C(tint), 1.06), { bev: 0.08, taper: 0.86 }); for (const s of [1, -1]) { K.block('gold', s * 0.68, 1.02, -0.3, 1.12, 0.07, 1.1, C(GOLD), { bev: 0.03 }); K.block('gold', s * 0.64, 1.14, -0.77, 1.02, 0.74, 0.05, C(GOLD), { bev: 0.02, taper: 0.88 }); } K.col(0, 0, 0, 4.2, 0.42, 2.8); K.col(0, 0.42, -0.5, 2.9, 1.5, 1.4); });
  return finish(K, 'usnu', o, { top: { y: h, w: topW, d: topD }, stairFoot: { x: 0, z: foot }, W, D });
}
/** Storehouse. {round:true,r,h} or rectangular */
export function qollqa(o = {}) {
  const K = kit(o), { round = true, r = 2.6, h = 3 } = o, tint = o.tint || STONE.field; if (!round) return house({ w: 6.5, d: 4, h: 2.9, style: 'fieldstone', paint: 'none', ...o, round: undefined });
  const n = 7, prof = Array.from({ length: n }, (_, i) => [r - 0.05 * i / (n - 1) * h, i / (n - 1) * h]); K.lathe('fieldstone', prof, prof.map((_, i) => mul(C(tint), lerp(0.74, 1.05, Math.min(1, i / 3)))), { sides: 28, uR: r });
  K.at(0, 0.9, r - 0.16, 0, () => { K.poly('paint', [[-0.42, 0, 0.14], [0.42, 0, 0.14], [0.34, 1.05, 0.08], [-0.34, 1.05, 0.08]], C('#1d1420'), { n: [0, 0, 1] }); K.block('ashlar', 0, 1.02, 0.02, 1.25, 0.24, 0.36, C(STONE.granite)); K.block('ashlar', 0, -0.18, 0.05, 1.2, 0.2, 0.36, C(STONE.granite)); for (const s of [1, -1]) K.at(s * 0.47, 0, 0.03, [0, 0, s * 0.07], () => K.block('ashlar', 0, 0, 0, 0.2, 1.05, 0.34, C(STONE.granite))); });
  K.block('ashlar', 0, 0, r + 0.25, 1.0, 0.5, 0.5, C(STONE.granite), { bev: 0.06 }); thatchCone(K, { r, y: h, rise: r * 1.15, over: 0.6 }); K.cyl(0, 0, 0, r, h + 0.2, { climb: true, tag: 'qollqa' }); return finish(K, 'qollqa', o);
}
/** Roadside inn: kallanka, two houses, two stores, corral. {w,d} */
export function tambo(o = {}) {
  const { w = 46, d = 38 } = o, s = { style: 'fieldstone', paint: 'red' }, list = [{ obj: kallanka({ len: w * 0.62, width: 10, h: 4.2, doors: 4, ...s, paint: 'ochre' }), x: 0, z: -d / 2 + 6 }, { obj: house({ ...s, w: 9.5 }), x: -w / 2 + 4, z: 2, ry: Math.PI / 2 }, { obj: house({ ...s, w: 9.5 }), x: w / 2 - 4, z: 2, ry: -Math.PI / 2 }, { obj: qollqa(), x: -w / 2 + 3.5, z: -d / 2 + 4.5 }, { obj: qollqa(), x: w / 2 - 3.5, z: -d / 2 + 4.5 }];
  for (const q of [1, -1]) list.push({ obj: wall({ len: w * 0.36, h: 1.5, t: 0.7, style: 'fieldstone' }), x: q * w * 0.31, z: d / 2 - 1 }, { obj: wall({ len: d * 0.24, h: 1.5, t: 0.7, style: 'fieldstone' }), x: q * (w / 2 - 1), z: d / 2 - 1 - d * 0.12, ry: Math.PI / 2 }); return live(compound(list, 'tambo'), o);
}
/** Relay-runner post: paired huts facing the road */
export function chaski_hut(o = {}) { const a = { w: 3.4, d: 3.2, h: 2.1, style: 'fieldstone', paint: 'none', niches: false }; return live(compound([{ obj: house({ ...a, doors: [{ at: 0, w: 0.9, h: 1.6 }] }), x: -2.6 }, { obj: house({ ...a, doors: [{ at: 0, w: 0.9, h: 1.6 }] }), x: 2.6 }, { obj: wall({ len: 2, h: 0.5, t: 0.6, style: 'fieldstone', cap: 'stone' }), z: 0.6 }], 'chaski_hut'), o); }
/** Monumental double-jamb gateway mass. {w,h:opening,span,top,depth,style,gold} */
export function gate(o = {}) {
  const K = kit(o), { w = 3.2, h = 5, style = 'ashlar_big' } = o, span = o.span ?? w * 4.2, H = o.top ?? h * 1.55, t = o.depth ?? Math.max(1.6, h * 0.5), tint = o.tint || TINT[style]; wallRun(K, { len: span, h: H, t, bat: Math.min(0.09, t * 0.3 / H), key: style, tint, endBat: 0.09, doors: [{ at: 0, w, h, jamb: 2, both: true, lintelH: clamp(h * 0.2, 0.6, 1.5) }], cap: 'stone', capH: 0.55, capL: 2.6, band: o.gold ? { y: h + clamp(h * 0.2, 0.6, 1.5) + 0.45, h: 0.45, sides: [1, -1] } : null }); K.block('ashlar', 0, -0.1, 0, w - 0.05, 0.16, t, C(tint), { bev: 0.04 }); return finish(K, 'inca_gate', o, { opening: { w, h } });
}
/** Straight flight; foot at z=0 climbing toward -Z. {w,h,steps,run,rails} */
export function stairs(o = {}) { const K = kit(o), { w = 3, h = 2, steps } = o; const L = flight(K, { w, h, steps, run: o.run ?? 0.34, key: o.style || 'ashlar', tint: o.tint || TINT[o.style || 'ashlar'], rails: o.rails !== false }); return finish(K, 'inca_stairs', o, { run: L, h }); }
/** Fortress tower. Default: round three-ring Muyuqmarka (r 11, ~22 m). {square:true,tiers:5,base:18,h} */
export function tower(o = {}) {
  const K = kit(o), sq = !!o.square, tiers = o.tiers || (sq ? 5 : 3), R = (o.base || (sq ? 18 : 22)) / 2, H = o.h || (sq ? 21 : 19), tint = o.tint || STONE.limestone, sh = Array.from({ length: tiers }, (_, i) => 1.35 - i * 0.5 / tiers), sum = sh.reduce((a, b) => a + b); let y = 0, r = R; const win = (rr, yy, a) => K.at(0, yy, 0, a, () => K.at(0, 0, rr, 0, () => { K.poly('paint', [[-0.45, 0, 0.03], [0.45, 0, 0.03], [0.36, 1.3, -0.03], [-0.36, 1.3, -0.03]], C('#1a1322'), { n: [0, 0, 1] }); K.block('ashlar', 0, 1.28, -0.1, 1.5, 0.34, 0.4, C(tint)); K.block('ashlar', 0, -0.2, -0.08, 1.3, 0.2, 0.4, C(tint)); }));
  for (let i = 0; i < tiers; i++) { const h = H * sh[i] / sum, bat = 0.08, last = i === tiers - 1; K.at(0, y, 0, 0, () => {
    if (sq) { platform(K, { w: r * 2, d: r * 2, h, bat, key: 'ashlar', tint }); for (let s = 0; s < 4; s++) for (const x of i ? [-r * 0.4, r * 0.4] : [0]) K.at(0, 0, 0, s * Math.PI / 2, () => K.at(x, 0, 0, 0, () => win(r - bat * h * 0.5, h * 0.42, 0))); }
    else { const P = [0, 0.12, 0.3, 0.6, 1].map(t => [r - bat * h * t, h * t]); K.lathe('ashlar', P, P.map((_, j) => mul(C(tint), [0.72, 0.84, 0.95, 1, 1.05][j])), { sides: 56, uR: r }); const tr = r - bat * h; K.lathe('pave', [[tr, h], [tr - 0.5, h + 0.005], [0.01, h + 0.01]], C('#e2cfa6'), { sides: 56 }); const n = Math.round(tr * 3.2); for (let j = 0; j < n; j++) K.at(0, h, 0, j / n * Math.PI * 2, () => K.block('ashlar', 0, 0, tr - 0.28, tr * 2 * Math.sin(Math.PI / n) - 0.02, 0.5, 0.66, mul(C(tint), 1 + K.r() * 0.12), { bev: 0.06, noBottom: true, jit: 0.02 })); for (let j = 0; j < 6 + i; j++) win(r - bat * h * 0.5, h * 0.42, (j + i * 0.5) / (6 + i) * Math.PI * 2); K.cyl(0, 0, 0, r - bat * h * 0.5, h, { climb: true, tag: 'tower' }); }
  }); y += h; r *= sq ? 0.8 : 0.66; }
  if (o.roof !== false) { const rr = r / (sq ? 0.8 : 0.66) * 0.62; K.at(0, y, 0, 0, () => { const P = [[rr, 0], [rr - 0.1, 2.6]]; K.lathe('plaster', P, [C(PAINT.red, 0.8), C(PAINT.red)], { sides: 32 }); win(rr - 0.06, 0.5, 0); thatchCone(K, { r: rr, y: 2.6, rise: rr * 1.1, over: 0.7 }); K.cyl(0, 0, 0, rr, 2.8, { climb: true }); }); }
  return finish(K, 'inca_tower', o, { top: y });
}
/** Huge plaza enclosure. {w,d | pts:[[x,z]..],h,style,gates:n|[{side:'n|e|s|w'|edgeIndex,at,w,h}],niches,paint,cap,breach:{side,at,len}} Front of each wall faces the plaza */
export function plaza_wall(o = {}) {
  const { w = 180, d = 180, h = 4.6, style = 'ashlar_big' } = o, pts = o.pts || [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], side = { s: 0, e: 1, n: 2, w: 3 }, gates = Array.isArray(o.gates) ? o.gates : [{ side: 'e' }, { side: 'w' }, { side: 's' }, { side: 'n' }].slice(0, o.gates ?? 2), K = kit(o), list = [], t = o.t ?? clamp(h * 0.34, 0.55, 1.8), cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const walls = [], marks = []; pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let ry = Math.atan2(-uz, ux); const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let dir = 1; if (Math.sin(ry) * (cx - mx) + Math.cos(ry) * (cz - mz) < 0) { ry += Math.PI; dir = -1; }
    const gs = gates.filter(g => (typeof g.side === 'number' ? g.side : side[g.side]) === i).map(g => ({ at: (g.at || 0), w: g.w || (h < 3.2 ? 5 : 4.6), h: g.h || (h < 3.2 ? 3.2 : h * 1.15), ...g })), br = o.breach && (typeof o.breach.side === 'number' ? o.breach.side : side[o.breach.side]) === i ? [{ at: o.breach.at || 0, len: o.breach.len || 15, breach: true }] : [], cuts = [...gs.map(g => ({ at: g.at, len: g.open ? g.w : g.w * 3.4 - 0.4 })), ...br].sort((p, q) => p.at - q.at); let x = -L / 2 - t * 0.45; const seg = (x0, x1) => { if (x1 - x0 < 0.2) return; const len = x1 - x0, mid = (x0 + x1) / 2; walls.push(1); K.at(mx, 0, mz, ry, () => K.at(mid * dir, 0, 0, 0, () => wallRun(K, { len, h, t, bat: t * 0.28 / h, key: style, tint: o.tint || TINT[style], layers: o.paint ? painted(h, o) : undefined, nichesF: o.niches === false || h < 3.2 ? 0 : spread(Math.round(len / 5.2), len, { y: h * 0.3, w: h * 0.24, h: h * 0.42, d: t * 0.3 }), cap: o.cap ?? (style === 'adobe' ? 'straw' : 'stone'), capH: 0.45, capL: 2.4, quoins: style !== 'adobe', climb: o.climb }))); };
    for (const c of cuts) { seg(x, c.at - c.len / 2); x = c.at + c.len / 2; if (c.breach) marks.push({ x: mx + ux * c.at, z: mz + uz * c.at, ry, len: c.len }); } seg(x, L / 2 + t * 0.45);
    for (const g of gs) { const gx = mx + ux * g.at, gz = mz + uz * g.at; if (!g.open) list.push({ obj: gate({ w: g.w, h: g.h, span: g.w * 3.4, top: Math.max(h * 1.5, g.h * 1.5), depth: t * 1.8, style, tint: o.tint, gold: g.gold }), x: gx, z: gz, ry }); marks.push({ x: gx, z: gz, ry, w: g.w, gate: true }); }
  });
  list.unshift({ obj: finish(K, 'plaza_wall', {}) }); const g = compound(list, 'plaza_wall'); g.userData.gates = marks.filter(m => m.gate); g.userData.breach = marks.find(m => !m.gate) || null; return live(g, o);
}
/** Broken masonry spill for a collapsed wall. {len,h,style} */
export function rubble(o = {}) { const K = kit(o), { len = 15, h = 1.8, style = 'adobe' } = o, tint = C(o.tint || TINT[style]), n = Math.round(len * 5); for (let i = 0; i < n; i++) { const a = K.r(), s = lerp(0.25, 0.85, K.r() ** 2), z = (K.r() - 0.5) * 3.4, pile = Math.max(0, 0.55 - Math.abs(z) * 0.28) * h * 0.6; K.at((a - 0.5) * len, pile * K.r(), z, [K.r() * 0.7, K.r() * 6, K.r() * 0.7], () => K.block(style, 0, -0.06, 0, s * 1.5, s * 0.6, s, mul(tint, 0.8 + K.r() * 0.3), { bev: 0.07, jit: 0.1 })); } for (let i = 0; i < len / 3; i++) K.col((i + 0.5) * 3 - len / 2, 0, 0, 3, 0.35, 1.8, { climb: false }); return finish(K, 'rubble', o); }
/** Paved or sanded plaza ground sheet. {w,d,key:'pave'|'sand'|'plaster'|'turf',tint} laid 4 cm above the base */
export function plaza_floor(o = {}) { const K = kit(o), { w = 100, d = 100, key = 'pave', tint = '#f0dfb4', y = 0.04 } = o, n = Math.ceil(w / 16), m = Math.ceil(d / 16), T = Array.from({ length: (n + 1) * (m + 1) }, () => 0.9 + K.r() * 0.14); K.grid(key, n, m, (u, v) => [(u - 0.5) * w, y, (v - 0.5) * d], (u, v) => mul(C(tint), T[Math.round(v * m) * (n + 1) + Math.round(u * n)]), { out: [0, 1, 0], lu: w, lv: d }); return finish(K, 'plaza_floor', o); }
export { boulders, platform, thatch, flight, STRAW, WOOD, mix, TAPER };
