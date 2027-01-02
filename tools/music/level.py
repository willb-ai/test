#!/usr/bin/env python3
"""Loudness, peak and gaps of a play.mjs recording between its marks: python level.py <rec dir> <case>"""
import sys, json, numpy as np, pyloudnorm as pn
d, c = sys.argv[1:3]; J = json.load(open(f'{d}/{c}.json')); sr = J['sr']; x = np.fromfile(f'{d}/{c}.f32', '<f4').reshape(-1, 2).astype('float64'); m = pn.Meter(sr); p = J['recT']
for n, t in J['marks'] + [['end', len(x) / sr + J['recT']]]:
    y = x[int((p - J['recT']) * sr):int((t - J['recT']) * sr)]
    if len(y) > sr:
        h = int(.02 * sr); r = np.sqrt((y[:len(y) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2))); d2 = 20 * np.log10(r + 1e-9); q = y[-int(3 * sr):]; print(f'{n:34s} {p:7.1f}-{t:6.1f}  LUFS {m.integrated_loudness(y):6.1f} (last 3 s {m.integrated_loudness(q):6.1f})  peak {np.abs(y).max():.2f}  lowest 20 ms {d2[len(d2) // 5:].min():.0f} dB')
    p = t
