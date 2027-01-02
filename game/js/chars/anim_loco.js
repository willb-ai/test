// Stances (idle poses per weapon class, each with its own breathing) and the distance-matched locomotion cycle.
import { I, N, pose, copy, clamp, lerp, ss, sstep } from './anim_core.js';
const PI2 = Math.PI * 2;
// ---- what is in the hands decides how everything is carried
const POLE = /^(lance|partisan|halberd|champi_long|spear_inca|spear|javelin|pike.*|banner.*|flag|staff|crozier|suntur_paucar)$/, GUN = /^(crossbow|arquebus)$/, ITEM = /^(torch|cross_hand|cross|breviary|book.*|goblet|kero|cup|quill|topayauri)$/, SHIELD = /^(rodela.*|adarga|shield.*)$/, HORN = /^(trumpet|pututu|conch)$/;
/** none | sword | mace | axe (short two-hander) | pole | gun | sling | item (carried upright) | horn | broom | load | shield */
export const classOf = (k, o) => !k ? 'none' : GUN.test(k) ? 'gun' : POLE.test(k) ? 'pole' : ITEM.test(k) ? 'item' : SHIELD.test(k) || o?.userData?.shield ? 'shield' : /^(porra_axe|axe|macana)/.test(k) ? 'axe' : /^(champi|mace)/.test(k) ? 'mace' : HORN.test(k) ? 'horn' : k === 'broom' ? 'broom' : o?.userData?.dangle || /^(huaraca|sling|bolas|rope)$/.test(k) ? 'sling' : /^(goldbar|bowl_ball|horseshoe)$/.test(k) ? 'load' : o?.userData?.twoHanded ? 'pole' : 'sword';
const ONEHAND = { sword: 1, mace: 1, item: 1, sling: 1, axe: 1, horn: 1 };
// ---- stance poses. cls = right hand class, off = left hand class
const S = {
  relaxed(c, o) {
    const p = { h: [0.012, -0.014, 0], hr: [0, -0.1, 0.02], s: [-0.015, 0.04, -0.02], c: [-0.03, 0.06, 0], n: [0.03, 0, 0], fL: [0.13, 0.05, 0, 0, 0.2], fR: [0.12, -0.05, 0, 0, 0.34], R: [0.26, 0.9, 0.05], L: [0.265, 0.9, 0.06] };
    if (c === 'sword' || c === 'mace' || c === 'axe') Object.assign(p, { R: [0.29, 0.93, 0.07], Rd: [0.22, -0.72, 0.62] });
    if (c === 'pole') Object.assign(p, { R: [0.3, 1.0, 0.2], Rd: [0.02, 1, 0.03] }); if (c === 'broom') Object.assign(p, { R: [0.28, 0.98, 0.2], Rd: [0.02, 1, -0.06] }); if (c === 'horn') Object.assign(p, { R: [0.27, 0.95, 0.12], Rd: [0.1, -0.5, -0.85] });
    if (c === 'gun') Object.assign(p, { R: [0.14, 1.02, 0.2], Rd: [-0.62, 0.72, 0.16], g: 1, go: 0.34, Le: [0.5, -0.8, -0.1] });
    if (c === 'sling') Object.assign(p, { Rf: [0.1, -1, 0] });
    if (c === 'item') Object.assign(p, { R: [0.22, 1.14, 0.3], Rd: [0.05, 1, 0.08] });
    if (o === 'shield') Object.assign(p, { L: [0.25, 1.06, 0.2], Ld: [0.05, 0.95, 0.3] }); else if (o === 'item') Object.assign(p, { L: [0.22, 1.16, 0.3], Ld: [0.05, 1, 0.08] }); else if (o && o !== 'none') Object.assign(p, { L: [0.28, 0.93, 0.07], Ld: [0.2, -0.7, 0.65] });
    return p;
  },
  combat(c, o) {
    const p = { h: [0, -0.085, -0.02], hr: [0.07, -0.42, 0], s: [0.05, -0.06, 0], c: [0.06, 0.02, 0], n: [-0.1, 0.44, 0], fL: [0.13, 0.25, 0, 0, 0.05, 0.12], fR: [0.17, -0.25, 0, 0, 0.85, 0.2], R: [0.25, 1.12, 0.3], Rd: [-0.18, 0.72, 0.62], L: [0.14, 1.2, 0.32], Lf: [-0.5, 0.35, 0.8], sh: 0.06 };
    if (c === 'none') Object.assign(p, { R: [0.13, 1.28, 0.3], Rd: [-0.3, 0.9, 0.1] });
    if (c === 'mace') Object.assign(p, { R: [0.3, 1.36, 0.16], Rd: [0.12, 0.95, -0.25] });
    if (c === 'pole') Object.assign(p, { R: [0.2, 1.02, 0.02], Rd: [-0.4, 0.28, 0.88], g: 1, go: 0.46, Re: [0.5, -0.2, -0.85] });
    if (c === 'axe') Object.assign(p, { R: [0.22, 1.14, 0.22], Rd: [0.12, 0.8, 0.45], g: 1, go: -0.24 });
    if (c === 'gun') Object.assign(p, { R: [0.16, 1.16, 0.2], Rd: [-0.25, 0.3, 0.92], g: 1, go: 0.34 });
    if (c === 'sling') Object.assign(p, { R: [0.3, 1.12, 0.14], Rd: [0, 0.1, 1], Rf: [0.15, -1, 0.1] });
    if (o === 'shield') Object.assign(p, { L: [0.06, 1.24, 0.34], Ld: [0.1, 0.95, 0.2], Lf: [-0.9, 0.15, 0.4], hr: [0.07, -0.3, 0], n: [-0.1, 0.34, 0] }); else if (o && o !== 'none') Object.assign(p, { L: [0.2, 1.1, 0.34], Ld: [-0.35, 0.5, 0.8], Lf: 0 });
    return p;
  },
  shield(c, o) { const p = { ...S.combat(c, o), h: [0, -0.16, 0.02], hr: [0.14, -0.28, 0], s: [0.1, 0, 0], n: [-0.16, 0.24, 0], L: [-0.02, 1.33, 0.36], Ld: [0.05, 1, 0.05], Lf: [-1, 0.05, 0.25], R: [0.3, 1.14, 0.06], Rd: [-0.05, 0.35, 0.93] }; if (c === 'pole' || c === 'gun') Object.assign(p, { L: [0.1, 1.2, 0.3], R: [0.16, 1.22, 0.3], Rd: [-0.9, 0.42, 0.1], g: 1, go: 0.5 }); return p; },
  aim(c, o) { const p = { h: [-0.01, -0.05, -0.02], hr: [0.03, -0.62, 0], s: [0.02, -0.12, 0], c: [0.03, -0.1, 0], n: [0.06, 0.78, -0.12], fL: [0.14, 0.24, 0, 0, 0.05], fR: [0.16, -0.24, 0, 0, 0.95], R: [-0.04, 1.43, 0.26], Rd: [-0.68, 0.02, 0.74], g: 1, go: 0.36, Re: [0.9, -0.25, -0.2], Le: [0.1, -1, 0.1], sh: 0.08 }; if (c !== 'gun') Object.assign(p, { g: 0, R: [0.42, 1.55, -0.12], Rd: [0.1, 0.35, 0.9], L: [0.28, 1.42, 0.42], Lf: [0.2, 0.1, 1], Le: [0.3, -1, 0] }); return p; },
  ride(c, o) { const p = { h: [0, -0.85, -0.02], hr: [0.04, 0, 0], s: [0.0, 0, 0], c: [-0.03, 0, 0], n: [0.02, 0, 0], fL: [0.35, 0.05, -0.62, -0.12, 0.25, 0.75], fR: [0.35, 0.05, -0.62, -0.12, 0.25, 0.75], R: [0.07, 1.12, 0.36], L: [0.06, 1.14, 0.38], Ld: [0, 0.9, 0.2], Rd: [0, 0.9, 0.2] }; if (c === 'sword' || c === 'mace') Object.assign(p, { R: [0.33, 1.1, 0.2], Rd: [0.1, 0.9, 0.35] }); if (c === 'pole') Object.assign(p, { R: [0.34, 1.12, 0.16], Rd: [0.1, 0.97, 0.18] }); if (c === 'item') Object.assign(p, { R: [0.3, 1.2, 0.3], Rd: [0, 1, 0.1] }); if (c === 'gun') Object.assign(p, { R: [0.3, 1.1, 0.16], Rd: [0.1, 0.97, 0.1] }); if (o === 'shield') Object.assign(p, { L: [0.12, 1.15, 0.34], Ld: [0.1, 0.95, 0.15], Lf: [-0.5, 0, 0.8] }); return p; },
  climb() { return { h: [0, -0.14, 0.02], hr: [0.08, 0, 0], s: [0.02, 0, 0], c: [-0.06, 0, 0], n: [-0.3, 0, 0], R: [0.24, 1.62, 0.34], L: [0.24, 1.42, 0.35], Rf: [0, 0.9, 0.45], Lf: [0, 0.9, 0.45], Re: [0.8, -0.7, -0.2], Le: [0.8, -0.7, -0.2], fR: [0.17, 0.2, 0.08, 0.25, 0.5, 0.55], fL: [0.17, 0.2, 0.34, 0.25, 0.5, 0.6], Rs: 1, Ls: 1 }; },
  swim() { return { h: [0, 0.2, -0.12], hr: [1.22, 0, 0], s: [-0.1, 0, 0], c: [-0.2, 0, 0], n: [-0.75, 0, 0], R: [0.3, 1.66, 0.3], L: [0.3, 1.66, 0.3], fR: [0.13, -0.9, 0.9, 1.9, 0.1], fL: [0.13, -0.9, 0.9, 1.9, 0.1] }; },
  sit(c, o) { return { h: [0, -0.4, -0.06], hr: [-0.06, 0, 0], s: [0.1, 0, 0], c: [0.06, 0, 0], n: [-0.04, 0, 0], fR: [0.13, 0.36, 0, 0, 0.2, 0.3], fL: [0.13, 0.44, 0, 0, 0.2, 0.3], R: [0.15, 0.975, 0.36], L: [0.15, 0.975, 0.39], Rf: [-0.2, -0.35, 1], Lf: [-0.2, -0.35, 1], Re: [0.9, -0.5, -0.5], Le: [0.9, -0.5, -0.5] }; },
  kneel() { return { h: [0, -0.42, -0.04], hr: [0.02, 0, 0], s: [0.02, 0, 0], c: [0.02, 0, 0], n: [0.1, 0, 0], fR: [0.11, -0.4, 0.1, 1.2, 0.05, 0.05], fL: [0.12, 0.34, 0, 0, 0.1, 0.12], L: [0.12, 1.02, 0.34], Lf: [-0.4, -0.5, 0.8], R: [0.27, 0.92, 0.1] }; },
  crouch(c, o) { const p = { ...S.combat(c, o), h: [0, -0.36, -0.06], hr: [0.42, -0.25, 0], s: [0.14, 0, 0], c: [0.08, 0.05, 0], n: [-0.55, 0.2, 0], fL: [0.15, 0.26, 0, 0, 0.1, 0.25], fR: [0.16, -0.24, 0.03, 0.45, 0.4, 0.3] }; if (ONEHAND[c]) Object.assign(p, { R: [0.28, 1.08, 0.12], Rd: [0.15, -0.25, 0.95] }); if (c === 'none') Object.assign(p, { R: [0.2, 1.05, 0.28], Rd: 0 }); return p; },
  carry() { return { h: [0, -0.04, -0.02], hr: [-0.05, 0, 0], s: [-0.06, 0, 0], c: [-0.04, 0, 0], n: [0.06, 0, 0], fL: [0.15, 0.06, 0, 0, 0.2], fR: [0.15, -0.04, 0, 0, 0.25], R: [0.17, 1.06, 0.36], L: [0.17, 1.06, 0.36], Rf: [-0.55, 0.25, 0.7], Lf: [-0.55, 0.25, 0.7], Rd: [0.6, 0.7, 0.2], Ld: [0.6, 0.7, 0.2], Re: [0.5, -0.7, -0.5], Le: [0.5, -0.7, -0.5], sh: 0.05 }; },
  litter() { return { h: [0, -0.035, 0], hr: [0.05, 0, 0], s: [0.05, 0, 0], c: [0.02, 0, 0], n: [0.06, 0, 0.0], R: [0.17, 1.5, 0.17], Rd: [0, 0.1, 1], Rf: [-0.3, 1, 0], Re: [0.7, -0.8, 0.5], L: [0.26, 0.92, 0.05], sh: 0.1 }; },
};
export const STANCES = { relaxed: { arm: 1 }, combat: { arm: 0.3, low: 0.045, wide: 0.035 }, shield: { arm: 0.12, low: 0.12, wide: 0.04, slow: 1 }, aim: { arm: 0.06, low: 0.05, wide: 0.03 }, ride: { raw: 1, air: 1 }, climb: { raw: 1, air: 1 }, swim: { raw: 1, air: 1 }, sit: { raw: 1, seat: 0.45 }, kneel: { raw: 1 }, crouch: { arm: 0.25, low: 0.32, wide: 0.05, lean: 0.35 }, carry: { arm: 0, low: 0.03, wide: 0.03 }, litter: { arm: 0.15, low: 0.02 } };
const cache = new Map();
export function stancePose(name, c, o) { const k = name + c + o; if (!cache.has(k)) cache.set(k, pose(S[name](c, o))); return cache.get(k); }
/** Breathing and idle life: every stance breathes differently. Adds to P. */
export function breathe(P, st, t, seed, sp, cls, saddle) {
  const still = 1 - sstep(0.2, 1.5, sp);
  if (st === 'relaxed' || st === 'sit' || st === 'carry' || st === 'litter') { const b = Math.sin(t * 1.5 + seed), sway = Math.sin(t * 0.37 + seed * 3) + 0.5 * Math.sin(t * 0.61 + seed), a = st === 'litter' ? 1.4 : 1; P[I.c] -= 0.016 * b * a; P[I.s] -= 0.006 * b; P[I.sh] += 0.022 * b * a; P[I.R + 1] += 0.006 * b * (1 - P[I.Rs]); P[I.L + 1] += 0.006 * b; if (st === 'relaxed') { P[0] += 0.016 * sway * still; P[I.hr + 2] += 0.012 * sway * still; P[I.s + 2] -= 0.018 * sway * still; } P[I.n + 1] += 0.09 * Math.sin(t * 0.29 + seed * 5) * still; P[I.n] += 0.02 * Math.sin(t * 0.43 + seed * 2) * still; }
  else if (st === 'combat' || st === 'shield' || st === 'crouch') { const b = Math.sin(t * 2.5 + seed), b2 = Math.sin(t * 2.5 + seed - 0.7), c = Math.sin(t * 1.25 + seed); P[1] -= (0.012 + 0.008 * b) * still; P[0] += 0.012 * c * still; P[I.c] -= 0.022 * b; P[I.sh] += 0.03 * b; P[I.R + 1] += 0.014 * b2; P[I.R] += 0.008 * c; if (st !== 'shield') P[I.L + 1] += 0.012 * b2; if (cls === 'sword' || cls === 'pole') { P[I.Rd] += 0.05 * Math.sin(t * 1.7 + seed); P[I.Rd + 1] += 0.05 * b2; } }
  else if (st === 'aim') { const b = Math.sin(t * 1.1 + seed); P[I.c] -= 0.007 * b; P[I.R + 1] += 0.004 * b; P[I.Rd + 1] += 0.006 * b; }
  else if (st === 'kneel') { const b = Math.sin(t * 1.3 + seed); P[I.c] -= 0.016 * b; P[I.sh] += 0.02 * b; }
  else if (st === 'ride') {
    sp = saddle?.speed ?? sp;
    const f = clamp(sp / 9), ph = PI2 * (saddle?.phase ?? t * (sp < 2.2 ? .9 : sp < 5 ? 1.5 : 1.75));
    const a = .009 * sstep(.1, 1.6, sp) + .016 * sstep(1.6, 3.8, sp) + .012 * sstep(4, 8, sp);
    const rise = a * (saddle?.bob ?? Math.sin(ph)), rock = a * Math.cos(ph);
    P[1] += a + rise + .035 * f; P[2] += .02 * f + rock * .5;
    P[I.hr] += .26 * f + rock * 1.6; P[I.s] += .1 * f - rise; P[I.n] -= .30 * f + rock * 1.2;
    P[0] += .014 * Math.sin(ph) * sstep(.1, 1, sp) * (1 - sstep(1.6, 3, sp));
    P[I.R + 1] -= rise * .7; P[I.L + 1] -= rise * .7;
    P[I.L + 2] += rock * .7 + .05 * f; P[I.c] -= .014 * Math.sin(t * 1.5 + seed);
  }
}
/** Swim and climb are driven by distance travelled. ph advances with motion. */
export function swimCycle(P, t, sp) {
  const m = clamp(sp / 0.8), ph = t * (1.9 + sp * 1.2), u = (ph / PI2) % 1, tread = 1 - m; // breaststroke at speed, sculling upright when still
  const rch = u < 0.4 ? ss(u / 0.4) : 1 - ss((u - 0.4) / 0.6), pull = Math.sin(u * PI2);
  for (const s of [I.R, I.L]) { const d = s === I.R ? 0 : 0.5; P[s] = lerp(0.36 + 0.14 * Math.sin(ph + d * 3), 0.13 + 0.42 * Math.max(0, -pull), m); P[s + 1] = lerp(1.22 + 0.05 * Math.cos(ph * 2), 1.34 + 0.48 * rch, m); P[s + 2] = lerp(0.28 + 0.05 * Math.cos(ph), 0.2 + 0.1 * Math.max(0, -pull), m); }
  P[I.hr] = lerp(0.28, 1.28, m) + 0.06 * Math.sin(ph) * m; P[1] = lerp(-0.02, 0.27, m) + 0.025 * Math.sin(ph - 0.6); P[2] = lerp(0, -0.25, m); P[I.n] = lerp(-0.25, -0.95, m);
  const kick = u > 0.35 && u < 0.7 ? ss((u - 0.35) / 0.35) : u >= 0.7 ? 1 : 1 - ss(u / 0.35);
  for (const s of [I.fR, I.fL]) { const k = Math.sin(ph + (s === I.fR ? 0 : Math.PI)); P[s] = lerp(0.14 + 0.05 * k, 0.14 + 0.2 * Math.sin(kick * Math.PI), m); P[s + 1] = lerp(-0.08 + 0.2 * k, -0.72 - 0.3 * kick, m); P[s + 2] = lerp(0.12 + 0.05 * k, 0.78 + 0.1 * (1 - kick), m); P[s + 3] = lerp(0.7, 1.9, m); P[s + 5] = lerp(0.3, 0.2 + 0.5 * (1 - kick), m); }
}
export function climbCycle(P, ph, dx) { // ph in cycles; diagonal limbs move together
  const a = ph * PI2, c = Math.cos(a), lf = Math.max(0, Math.sin(a)), rf = Math.max(0, -Math.sin(a));
  P[I.R + 1] = 1.52 + 0.17 * c; P[I.L + 1] = 1.52 - 0.17 * c; P[I.R + 2] = 0.34 - 0.1 * rf; P[I.L + 2] = 0.34 - 0.1 * lf;
  P[I.fR + 2] = 0.23 - 0.15 * c; P[I.fL + 2] = 0.23 + 0.15 * c; P[I.fR + 1] = 0.2 - 0.07 * lf; P[I.fL + 1] = 0.2 - 0.07 * rf;
  P[0] = 0.045 * c * -1 + dx * 0.04; P[1] = -0.13 + 0.025 * Math.cos(a * 2); P[I.hr + 2] = -0.07 * c; P[I.s + 2] = 0.09 * c; P[I.hr + 1] = 0.08 * c; P[I.n] = -0.38; P[I.n + 1] = -0.12 * c;
}
// ---- locomotion
export const gait = (v, side) => { const L = (0.72 + 0.43 * v) * (1 - 0.3 * side), duty = clamp(0.64 - 0.075 * v, 0.27, 0.62); return { L, duty, f: v / L }; };
const fo = [0, 0, 0, 0]; // travel along the direction of motion, lift, pitch, how much the foot is rolling on the ground
function foot(ph, S0, duty, run, walk, lift) {
  const pA = 0.85 - 0.1 * run, pH = lerp(0.3, 0.1, run), bias = lerp(0.02, -0.06, run), pitch = s => s < 0.2 ? -pH * (1 - ss(s / 0.2)) : s > 0.5 ? pA * ss((s - 0.5) / 0.55) : 0;
  if (ph < duty) { const s = ph / duty; fo[0] = S0 * (0.5 - s) + bias; fo[1] = 0; fo[2] = pitch(s); fo[3] = 1; return; } // planted: travels backwards at exactly the speed of the body
  const u = (ph - duty) / (1 - duty), u2 = u * u, u3 = u2 * u, a = -0.5 * S0 + bias, b = 0.5 * S0 + bias, m = -S0 * (1 - duty) / duty * lerp(0.35, 0.55, run);
  fo[0] = a * (2 * u3 - 3 * u2 + 1) + b * (3 * u2 - 2 * u3) + m * (u3 - 2 * u2 + u) + m * 0.5 * (u3 - u2); fo[1] = lift * Math.sin(Math.PI * Math.pow(u, lerp(0.95, 0.72, run)));
  fo[2] = lerp(pitch(1), pitch(0), ss(u * 1.15)) + (0.25 + 0.75 * run) * Math.sin(Math.PI * Math.min(1, u * 1.5)) * walk; fo[3] = u < 0.5 ? 1 - ss(u * 2) : ss(u * 2 - 1);
}
/** Fills P with a full-body cycle at phase ph (left heel strikes at 0). o: {v, dx, dz (local move dir), lean, bank, armed, low, wide, limp} */
export function locomotion(P, ph, o) {
  const v = o.v, run = sstep(1.9, 3.6, v), sprint = sstep(4.2, 6.6, v), walk = clamp(v / 1.1), side = Math.abs(o.dx), g = gait(v, side), S0 = g.L * g.duty, lift = lerp(0.055, lerp(0.2, 0.36, sprint), run) * walk + 0.02;
  const back = o.dz < -0.35, hy = clamp(back ? Math.atan2(-o.dx, -o.dz) : Math.atan2(o.dx, Math.max(0, o.dz)), -1.1, 1.1) * 0.62, w = lerp(0.1, 0.055, run) + o.wide + side * 0.05;
  for (let s = 0; s < 2; s++) {
    const i = s ? I.fL : I.fR, sd = s ? 1 : -1; let p = (ph + (s ? 0 : 0.5)) % 1, l = lift, S1 = S0; if (o.limp && !s) { l *= 0.35; } foot(p, S1, g.duty, run, walk, l);
    const pp = back ? -fo[2] * 0.35 : fo[2] * (1 - side * 0.5), c = Math.cos(pp), n = Math.sin(pp), ty = (pp < 0 ? 0.07 * c - 0.05 * n : 0.07 * c + 0.14 * n) - 0.07, tz = (pp < 0 ? 0.07 * n + 0.05 * c - 0.05 : 0.07 * n - 0.14 * c + 0.14) * fo[3], yw = lerp(0.14, 0.04, run) + hy * sd; // rolls over heel, then ball
    P[i] = w + fo[0] * o.dx * sd + tz * Math.sin(yw); P[i + 1] = fo[0] * o.dz + (s ? 1 : -1) * 0.07 * side + tz * Math.cos(yw); P[i + 2] = Math.max(0, fo[1] + ty * fo[3]); P[i + 3] = pp; P[i + 4] = yw; P[i + 5] = 0.1;
  }
  const a = ph * PI2, mid = g.duty / 2, sup = Math.cos(a - mid * PI2), bob = Math.cos(2 * (a - lerp(0.02, mid, run) * PI2)), fwd = Math.cos(a), dz = o.dz;
  P[0] = sup * lerp(0.024, 0.012, run) - o.bank * 0.12; P[1] = -0.02 - 0.045 * run - 0.02 * sprint - bob * lerp(0.016, 0.034, run) * walk - o.low; P[2] = -0.02 * run;
  P[3] = (lerp(0.025, 0.13, run) + 0.12 * sprint) * dz + o.lean * 0.6; P[4] = -fwd * lerp(0.1, 0.16, run) * walk * dz + hy; P[5] = sup * lerp(0.045, 0.05, run) * walk - o.bank * 0.6;
  P[6] = lerp(0.01, 0.07, run) * dz + 0.02 * bob * run; P[7] = fwd * lerp(0.08, 0.16, run) * walk * dz - hy * 0.5; P[8] = -sup * 0.05 * walk - o.bank * 0.2;
  P[9] = 0.05 * run * dz; P[10] = fwd * lerp(0.1, 0.2, run) * walk * dz - hy * 0.5; P[11] = -sup * 0.02;
  const lx = P[3] + P[6] + P[9]; P[12] = -lx * 0.85 + 0.02; P[13] = -fwd * 0.06 * walk; P[14] = o.bank * 0.5;
  // arms: opposite the legs, a touch late
  const sw = Math.cos(a - lerp(0.29, 0.17, run)), A = lerp(0.36, lerp(0.66, 0.86, sprint), run) * walk, E0 = lerp(0.28, 1.34, run);
  for (let s = 0; s < 2; s++) {
    const i = s ? I.L : I.R, q = (s ? -sw : sw) * (Math.abs(dz) * 0.8 + 0.2), armed = s ? o.armedL : o.armedR, sc = armed ? 0.5 : 1, an = A * sc * q + lerp(0.03, -0.12, run), el = Math.max(0.1, E0 + lerp(0.22, 0.28, run) * q), ue = 0.27, fe = 0.25;
    const y = -Math.cos(an) * ue - Math.cos(an + el) * fe, z = Math.sin(an) * ue + Math.sin(an + el) * fe; P[i] = 0.25 - 0.09 * Math.max(0, q) * run + 0.02 * run + 0.035 * Math.max(0, -q) * walk; P[i + 1] = 1.39 + y; P[i + 2] = z; P[i + 9] = 0.25 + 0.15 * run; P[i + 10] = -0.35; P[i + 11] = -0.9; P[i + 12] = 0;
    for (let j = 3; j < 9; j++) P[i + j] = 0; if (armed === 'pole') { P[i] = 0.29; P[i + 1] = 0.98 + 0.03 * q; P[i + 2] = 0.05 + 0.06 * q; P[i + 3] = 0.04; P[i + 4] = 0.16; P[i + 5] = 0.98; } else if (armed === 'item') { P[i] = 0.24; P[i + 1] = 1.14 + 0.02 * bob; P[i + 2] = 0.3 + 0.03 * q; P[i + 4] = 1; } else if (armed === 'shield') { P[i] = 0.2; P[i + 1] = 1.12 + 0.03 * q; P[i + 2] = 0.24 + 0.05 * q; P[i + 3] = 0.05; P[i + 4] = 0.95; P[i + 5] = 0.25; } else if (armed === 'sling') { P[i + 7] = -1; } else if (armed) { P[i] = 0.31; P[i + 3] = 0.24; P[i + 4] = lerp(-0.6, 0.12, run) + 0.15 * q; P[i + 5] = lerp(0.72, 0.9, run); }
  }
  P[I.g] = 0; P[I.go] = 0.35; P[I.lie] = 0; P[I.sh] = 0.03 * run; if (o.gun) { P[I.R] = 0.15; P[I.R + 1] = 1.06 + 0.015 * bob; P[I.R + 2] = 0.22; P[I.Rd] = -0.66; P[I.Rd + 1] = 0.66; P[I.Rd + 2] = 0.2; P[I.g] = 1; P[I.go] = 0.34; }
  return g;
}
