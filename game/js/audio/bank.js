// spec {k:kind, ...} -> rendered clip. Runs in the worker, or sliced on the main thread as a fallback.
import * as D from './dsp.js';
import { choir, choirG, solo } from './voice.js';
import { SFX, BEDS } from './sfx_synth.js';
export function* renderSteps(s) { if (s.k === 'choir') return yield* choirG(s.ph, { ...s.o, n: Math.ceil(s.o.n * 0.6) }); if (s.k === 'viol' || s.k === 'brass') return yield* D.ensG(s.v, { kind: s.k, n: Math.min(2, s.p), seed: s.seed, soft: s.soft }); return render(s); }
export function render(s) {
  switch (s.k) {
    case 'quena': case 'antara': case 'recorder': return D.flute(s.n, { kind: s.k, seed: s.seed });
    case 'viol': case 'brass': return D.ens(s.v, { kind: s.k, n: s.p, seed: s.seed, soft: s.soft });
    case 'organ': return D.organ(s.v, { seed: s.seed });
    case 'conch': return D.conch(s.n, { n: s.p, seed: s.seed });
    case 'pluck': return D.pluck(s.m, { v: s.v, seed: s.seed, dur: s.d });
    case 'choir': return choir(s.ph, s.o); case 'solo': return solo(s.ph, s.o);
    case 'drum': return D.drum(s.size, { v: s.v, seed: s.seed, rim: s.rim }); case 'mass': return D.massed(s.size, { v: s.v, seed: s.seed, n: s.p });
    case 'colossus': return D.colossus({ seed: s.seed, v: s.v }); case 'stomp': return D.stomp({ seed: s.seed }); case 'seeds': return D.seeds({ seed: s.seed, v: s.v, len: s.len });
    case 'bell': return D.bell(s.m, { kind: s.kind, seed: s.seed, v: s.v }); case 'drone': return D.drone(s.m, s.d, { seed: s.seed, grit: s.grit, air: s.air, fade: s.fade });
    case 'ir': return D.impulse(s.room, s.sr); case 'sfx': return SFX[s.id].make(s.i); case 'bed': return BEDS[s.id]();
  }
  throw new Error('clip ' + s.k);
}
