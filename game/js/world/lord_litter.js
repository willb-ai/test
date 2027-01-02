// Lesser lords behind Atahualpa. Timber poles and a folded wool seat, no royal
// feathers or gold. The differing backs and woven borders are conjectural.
// Local origin is between the poles at shoulder height, travelling along +Z.
import { Kit, C, mul } from './inca_kit.js';

export function lordLitter(k) {
  const K = new Kit(1532 + k), high = k === 1, wood = C(high ? '#543520' : '#704732');
  const dye = C(high ? '#492030' : '#9a6831'), edging = C(high ? '#c3af87' : '#2d2023');
  const half = high ? 1.02 : .89;
  for (const s of [-1, 1]) {
    const x = s * .72;
    K.tube('paint', [[x, 0, -3.47], [x, 0, 3.47]], .065, wood, { sides: 9 });
    K.tube('paint', [[-.86, .07, s * half], [.86, .07, s * half]], .052, wood);
    for (const end of [-1, 1]) {
      // Pale lashings, with a length of dark wood beyond each hand.
      for (const z of [half, 3.34]) K.tube('paint', [[x, 0, end * (z - .072)], [x, 0, end * (z + .072)]], .073, C('#ab8960'), { sides: 9 });
    }
    // A hanging side on each long edge. Fold, hem and stripes follow one surface.
    const hem = high ? .45 : .33;
    const drape = (u, v) => {
      const fold = Math.sin(26 * u + v) + .55 * Math.cos(42 * u - v);
      return [s * (.82 + .031 * fold * v), .21 - v * (hem + .065 * Math.sin(Math.PI * u) + .019 * fold), half * (2 * u - 1)];
    };
    for (const [a, b, yarn] of [[0, .66, dye], [.66, .70, edging], [.70, .78, dye], [.78, .93, edging], [.93, 1, dye]]) {
      K.grid('cloth', 30, 1, (u, v) => drape(u, a + v * (b - a)), yarn, { out: [s, 0, 0] });
    }
  }
  K.block('paint', 0, .11, 0, 1.6, .085, 2 * half, wood, { bev: .018 });
  K.block('cloth', 0, .19, 0, 1.65, .06, 2 * half + .04, dye);
  K.block('cloth', 0, .245, -.13, 1.04, .12, .91, mul(dye, .7));
  // One arched back, one broad and low, with a bent rail along the top.
  const back = (u, v) => {
    const x = 2 * u - 1, h = high ? .81 - .29 * x * x : .38;
    return [x * (high ? .52 : .68 - .1 * v), .22 + h * v, -.56 - .14 * v + .13 * x * x];
  };
  K.grid('cloth', 14, 3, back, dye, { out: [0, 0, 1] });
  K.tube('paint', Array.from({ length: 15 }, (_, i) => back(i / 14, 1)), .041, wood);
  for (const u of [0, 1]) K.tube('paint', [back(u, 0), back(u, 1)], .046, wood);
  return K.build('lord-litter-' + k);
}
