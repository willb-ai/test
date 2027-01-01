#!/usr/bin/env python3
"""Measure a recording made by play.mjs against the mastered movement: python measure.py <rec dir> <case> <master.wav>
Where did each entry land (ms after the call), is the element in step after the hand-over, any gap, any clipping."""
import sys, json, numpy as np, soundfile as sf
from scipy.signal import resample_poly, fftconvolve, butter, sosfiltfilt
d, case, mast = sys.argv[1:4]; J = json.load(open(f'{d}/{case}.json')); sr = J['sr']; x = np.fromfile(f'{d}/{case}.f32', '<f4').reshape(-1, 2); W = 16000
def to(y, r): from math import gcd; g = gcd(int(r), W); return resample_poly(y, W // g, int(r) // g)
m, msr = sf.read(mast, dtype='float32'); m = m[:int(290 * msr)]; M = to(m.mean(1), msr); X = to(x.mean(1), sr); bp = butter(3, [200, 5000], 'band', fs=W, output='sos'); M = sosfiltfilt(bp, M); X = sosfiltfilt(bp, X); T0 = J['recT']
def find(ms, dur, around, span):
    """where (s, recording clock) does movement second ms.. appear near `around`"""
    q = M[int(ms * W):int((ms + dur) * W)]; a = int((around - span - T0) * W); seg = X[max(0, a):int((around + span + dur - T0) * W)]
    if len(seg) < len(q): return None
    c = fftconvolve(seg, q[::-1], 'valid'); e = np.sqrt(np.maximum(1e-12, (lambda k: k[len(q):] - k[:-len(q)])(np.concatenate([[0], np.cumsum(seg ** 2)])) * (q ** 2).sum())); r = c / e; i = int(np.argmax(r)); return max(0, a) / W + i / W + T0, float(r[i])
B0 = 25.845; E = dict(strike=B0, christe=127.56, fall=272.945)
for n, t in J['marks']:
    if n in E:
        f = find(E[n] + .05, 1.6, t + .05, 1.5)
        print(f'{n:8s} called {t:.3f}  first note {f[0] - .05:.3f}  = {1000 * (f[0] - .05 - t):+.1f} ms (match {f[1]:.2f})')
        for q in (4.0, 8.0, 10.0):
            g = find(E[n] + q, 1.5, f[0] - .05 + q, .6)
            if g: print(f'    {q:4.1f} s later the music is {1000 * (g[0] - f[0] + .05 - q):+.1f} ms off the count (match {g[1]:.2f})')
pk = np.abs(x).max(); a = J['marks'][0][1] - T0 + .6; z = next((t for n, t in J['marks'] if n == 'end'), len(x) / sr + T0) - T0; y = x[int(a * sr):int(z * sr)]; h = int(.01 * sr); r = np.sqrt((y[:len(y) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2))); low = r < 3e-4; runs = []; c = 0
for i, v in enumerate(low):
    c = c + 1 if v else 0
    if c == 3: runs.append(round(a + i * .01, 2))
print(f'peak {pk:.3f} ({20 * np.log10(pk):.1f} dBFS), samples at or over 1.0: {(np.abs(x) >= 1).sum()}, silent runs >=30 ms while playing: {len(runs)} {runs[:5]}, loudest 10 ms {20 * np.log10(r.max()):.1f} dB')
if case.startswith('wait') or case == 'full':
    t = z; e = lambda u: 20 * np.log10(np.sqrt((x[int(u * sr):int((u + .2) * sr)] ** 2).mean()) + 1e-9); print('after end():', ' '.join(f'+{k}s {e(t + k):.0f}' for k in (0, .5, 1, 1.5, 2, 2.5)))
