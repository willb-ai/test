// Faces in motion: named expressions, visemes, blinking, gaze. Everything is a weight on the morphs of human.hmz ('expr') plus the jaw and eye bones.
// keys: morph names (blinkL blinkR squint wide browIn browOut browDown smile frown press pucker stretch snarl part flare neck), jaw in radians. Keep the sum small: real faces move by millimetres.
export const EXPR = {
  neutral: {}, stern: { browDown: .35, press: .25, squint: .15, frown: .08 }, anger: { browDown: .85, snarl: .30, squint: .35, press: .20, flare: .5, frown: .15 }, shout: { browDown: .65, jaw: .36, stretch: .25, snarl: .35, squint: .30, neck: .5, flare: .5 },
  fear: { browIn: .75, browOut: .35, wide: .75, stretch: .30, jaw: .07, part: .2, neck: .3 }, joy: { smile: .55, squint: .40, browOut: .12, jaw: .03 }, smile: { smile: .30, squint: .16 }, smirk: { smile: .18, squint: .22, browDown: .10, press: .10 },
  sorrow: { browIn: .70, frown: .38, squint: .15, press: .10 }, pain: { browDown: .55, browIn: .35, squint: .75, stretch: .38, snarl: .30, jaw: .10 }, closed: { browDown: .18, squint: .14, press: .22 }, shut: { blinkL: 1, blinkR: 1 }, awe: { wide: .35, browIn: .35, browOut: .35, jaw: .09, part: .15 }, proud: { blinkL: .16, blinkR: .16, browOut: .10, press: .10, frown: .05 },
};
export const VISEME = { A: { jaw: .17, stretch: .06 }, E: { jaw: .07, stretch: .22 }, O: { jaw: .11, pucker: .32 }, M: { press: .30 }, F: { jaw: .03, press: .15 } };
const SEQ = ['A', 'M', 'E', 'O', 'A', 'F', 'E', 'M', 'O', 'E', 'A', 'E'];
/** returns an object with update(dt) writing into weights[] (order of names) and out {jaw, gx, gy, lid} */
export function createFace(names, seed = 1, rest = null) {
  const I = Object.fromEntries(names.map((n, i) => [n, i])), w = new Array(names.length).fill(0), cur = new Float32Array(names.length + 1), tgt = new Float32Array(names.length + 1), J = names.length; let t = seed * 1.7, ex = 'neutral', elapsed = 0, talk = 0, blink = 0, bt = 1 + (seed * .731 % 1) * 3, gh = 0, r = seed * 7919 % 2147483647 || 1; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, gz = [0, 0], g = [0, 0];
  const add = (o, k) => { for (const n in o) tgt[n === 'jaw' ? J : I[n]] += o[n] * k; };
  return {
    weights: w, out: { jaw: 0, gx: 0, gy: 0, lid: 0 }, auto: true, calm: false, lead: null,
    set(n) { const next = EXPR[n] ? n : 'neutral'; if (next !== ex) elapsed = 0; ex = next; }, get name() { return ex; }, talk(s) { talk = s; }, blink() { blink = 1; }, gaze(x, y, h = 2) { gz[0] = x; gz[1] = y; gh = h; },
    update(dt) {
      t += dt; tgt.fill(0); if (rest) add(rest, 1); add(EXPR[ex], 1);
      elapsed += dt;
      // The first wince passes. The jaw stays tight until the actor recovers.
      if (ex === 'pain') {
        const wince = Math.exp(-elapsed * 6);
        add({ blinkL: .90, blinkR: .75, flare: .48, jaw: .05 }, wince);
      } else if (ex === 'sorrow') {
        const swallow = Math.sin(Math.min(1, elapsed / 1.45) * Math.PI);
        add({ neck: .32, press: .23, blinkL: .21, blinkR: .18 }, swallow * swallow);
      }
      if (talk > 0) {
        const p = t * 8.3, i = Math.floor(p), f = p - i, a = f * f * (3 - 2 * f);
        const e = Math.min(1, talk * 5) * (.62 + .38 * Math.sin(t * 2.3) ** 2);
        // Release the resting lip press for vowels. A closed consonant has
        // to be able to shut even a frightened speaker's mouth.
        const start = SEQ[(i * 7 + seed) % SEQ.length], end = SEQ[((i + 1) * 7 + seed) % SEQ.length];
        const closed = (start === 'M' ? 1 - a : 0) + (end === 'M' ? a : 0);
        tgt[I.press] *= 1 - e;
        tgt[J] *= 1 - closed;
        add(VISEME[start], (1 - a) * e); add(VISEME[end], a * e);
        talk -= dt;
      }
      const K = 1 - Math.exp(-11 * dt), K2 = 1 - Math.exp(-22 * dt); for (let i = 0; i <= J; i++) cur[i] += (tgt[i] - cur[i]) * (talk > 0 ? K2 : K);
      if (this.auto && (bt -= dt) < 0) { blink = 1; bt = (this.calm ? 5 : 2.4) + R() * 3.5; } if (blink > 0) blink = Math.max(0, blink - dt * 6.5); const b = blink > 0 ? Math.min(1, 1.25 * (1 - Math.abs(blink * 2 - 1))) : 0;
      if (gh > 0) gh -= dt; else if (this.auto && R() < dt * (this.calm ? .15 : .7)) { gz[0] = (R() - .5) * (this.calm ? .06 : .24); gz[1] = (R() - .5) * .08; }
      const Kg = 1 - Math.exp(-30 * dt); const le = gh > 0 || !this.auto ? null : this.lead; g[0] += (gz[0] + (le?.gx || 0) - g[0]) * Kg; g[1] += (gz[1] + (le?.gy || 0) - g[1]) * Kg; for (let i = 0; i < J; i++) w[i] = cur[i]; const lid = g[1] < 0 ? -g[1] * 1.9 : 0; w[I.wide] = Math.min(1, w[I.wide] + Math.max(0, g[1]) * 1.6); w[I.blinkL] = Math.min(1, Math.max(w[I.blinkL], b) + lid); w[I.blinkR] = Math.min(1, Math.max(w[I.blinkR], b) + lid);
      const o = this.out; o.jaw = Math.max(0, cur[J]); o.gx = g[0]; o.gy = g[1]; o.lid = Math.max(w[I.blinkL], w[I.squint] * .25); return o;
    },
  };
}
