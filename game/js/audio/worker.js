import { render } from './bank.js';
self.onmessage = e => { const { id, spec } = e.data; try { const r = render(spec); self.postMessage({ id, sr: r.sr, ch: r.ch }, r.ch.map(c => c.buffer)); } catch (err) { self.postMessage({ id, err: String(err && err.stack || err) }); } };
self.postMessage({ ready: true });
