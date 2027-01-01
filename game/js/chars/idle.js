// Standing like a person. Nobody rests on two legs: the weight sits in one hip (contrapposto), the other knee is loose, shoulders tilt against the hips, hands find something to do, and every few seconds
// the body changes its mind. Works on the pose channels of anim_core.js, only while the stance is 'relaxed' and the legs are still; feet are re-planted by the animator with real little steps.
//   spec.idle (optional): 'hang' | 'belt' | 'folded' | 'hip' | 'mantle' | 'stiff' (guards, statues). Otherwise chosen from the seed.
import { I, clamp, sstep } from './anim_core.js';
const HANDS = { // outward-x space, wrist targets; f fingers, d thumb, e elbow
  hang: [{ p: [.262, .888, .012], f: [-.10, -1, .10], d: [-.25, .05, 1] }, { p: [.256, .902, .088], f: [-.14, -1, .22], d: [-.35, .1, 1] }],
  belt: [{ p: [.262, .888, .012], f: [-.10, -1, .10], d: [-.25, .05, 1] }, { p: [.212, 1.030, .135], f: [-.72, -.60, .20], d: [-.15, .75, .30], e: [.78, -.35, -.55] }],
  folded: [{ p: [.088, .925, .212], f: [-.80, -.58, .10], d: [-.10, .62, .75], e: [.74, -.5, -.38] }, { p: [.066, .945, .238], f: [-.78, -.60, -.06], d: [-.10, .62, .75], e: [.74, -.5, -.38] }],
  hip: [{ p: [.262, .888, .012], f: [-.10, -1, .10], d: [-.25, .05, 1] }, { p: [.262, 1.075, .035], f: [-.58, -.62, .52], d: [-.50, .25, -.80], e: [.92, .05, -.42] }],
  mantle: [{ p: [.262, .888, .012], f: [-.10, -1, .10], d: [-.25, .05, 1] }, { p: [.105, 1.235, .225], f: [-.62, .50, .30], d: [.1, .7, .45], e: [.55, -.80, -.2] }],
};
export function createIdle(h, seed) {
  let r = Math.floor(seed * 1e5 + 71) % 2147483647 || 1; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) R();
  const sp = h.spec || {}, wrapped = (sp.outfit || []).some(e => /yacolla|lliclla|cape|cloak|mant|manto|capp/.test(Array.isArray(e) ? e[0] : e)), armed = (sp.outfit || []).some(e => /cuirass|breastplate|brigandine|belt/.test(Array.isArray(e) ? e[0] : e)), pref = sp.idle || (wrapped && 'hang') || (!armed && sp.sex !== 'f' && (R() < .6 ? 'hang' : 'folded')) || (sp.sex === 'f' ? ['folded', 'hang', 'folded', 'hang'] : ['hang', 'belt', 'hang', 'hip', 'folded'])[Math.floor(R() * (sp.sex === 'f' ? 4 : 5))], amt = pref === 'stiff' ? .25 : .75 + .45 * R(), own = { toe: R(), drop: R(), slouch: (R() - .45) * .07 * (sp.calm ? .6 : 1), turn: (R() - .5) * .3, head: (R() - .5) * .10, chin: (R() - .5) * .08 };
  let side = R() < .5 ? -1 : 1, cur = side, next = 4 + R() * 9, w = 0, hands = HANDS[pref] ? pref : 'hang', mix = HANDS[pref] && pref !== 'hang' ? 1 : 0, mixT = mix, gy = 0, gp = 0, ty = 0, tp = 0, gt = 1 + R() * 4, t = R() * 20, flip = R() < .5;
  const out = { gx: 0, gy: 0 };
  function set(P, o, H, k) { if (k <= 0) return; const lerp3 = (i, v) => { for (let j = 0; j < 3; j++) P[i + j] += (v[j] - P[i + j]) * k; }; lerp3(o, H.p); lerp3(o + 3, H.d); lerp3(o + 6, H.f); if (H.e) lerp3(o + 9, H.e); }
  return {
    out,
    /** still: 1 = standing free. freeR / freeL: empty hands */
    apply(P, dt, still, freeR, freeL) {
      w += (still - w) * (1 - Math.exp(-(still > w ? 3.2 : 9) * dt)); if (w < .004) { out.gx = out.gy = 0; return; } t += dt;
      if ((next -= dt) < 0) { next = 6 + R() * 12; if (R() < .72) side = -side; if (R() < .3) mixT = mixT > .5 ? 0 : hands === 'hang' ? 0 : 1; }
      cur += clamp(side - cur, -1, 1) * (1 - Math.exp(-2.1 * dt)); const a = amt * w, c = cur * a, wl = clamp(.5 + .5 * cur), lf = 1 - wl; // wl: weight on the left leg
      P[0] += c * .040; P[1] -= .006 * a; P[I.hr + 2] += c * .070; P[I.hr + 1] += (own.turn * .5 - c * .08) * w; P[I.s + 2] -= c * .052; P[I.c + 2] -= c * .050; P[I.c + 1] -= own.turn * .35 * w; P[I.s] += own.slouch * w; P[I.c] += own.slouch * .8 * w; P[I.n] -= (own.slouch * 1.5 - own.chin) * w; P[I.n + 2] += (c * .045 + own.head * .6) * w;
      for (const [i, free] of [[I.fL, lf], [I.fR, wl]]) { const f = free * a; P[i] += .010 * w + .030 * f; P[i + 1] += (.085 + .03 * own.toe) * f - .02 * w; P[i + 4] += (.05 + .28 * own.toe * f) * w; P[i + 5] += .16 * f; }
      mix += (mixT - mix) * (1 - Math.exp(-2.4 * dt)); const H = HANDS[hands], b = HANDS.hang, ra = flip ? [1, 0] : [0, 1];
      if (freeR) { set(P, I.R, b[0], w * .9); set(P, I.R, H[ra[0]], w * mix); } if (freeL) { set(P, I.L, b[1], w * .9); set(P, I.L, H[ra[1]], w * mix); }
      // breath lifts ribs, shoulders and arms; the slow sway of a body balancing itself
      const br = Math.sin(t * 1.35 + seed), b2 = br * .5 + .5 * Math.sin(t * 1.35 + seed - .5); P[I.c] -= .012 * br * w; P[I.sh] += .014 * b2 * w; P[I.R + 1] += .003 * b2 * w; P[I.L + 1] += .003 * b2 * w; P[2] += .004 * Math.sin(t * .47 + seed * 2) * w; P[0] += .005 * Math.sin(t * .31 + seed * 4) * w;
      // glances: the eyes go first, the head follows part of the way, later it comes home
      if ((gt -= dt) < 0) { if (Math.abs(ty) + Math.abs(tp) > .05 && R() < .6) { ty = tp = 0; gt = 2.5 + R() * 6; } else { const q = R(); ty = (q < .5 ? -1 : 1) * (.12 + .55 * R() * R()); tp = (R() - .45) * .16; gt = .9 + R() * 2.6; } if (sp.calm) { ty *= .55; gt *= 1.6; } }
      const kg = 1 - Math.exp(-4.2 * dt); gy += (ty * .72 - gy) * kg; gp += (tp * .7 - gp) * kg; P[I.n + 1] += gy * w; P[I.n] += gp * w; P[I.c + 1] += gy * .12 * w; out.gx = clamp((ty - gy) * 1.1, -.42, .42) * w; out.gy = clamp(-(tp - gp), -.2, .2) * w;
    },
  };
}
