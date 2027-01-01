#!/usr/bin/env python3
"""Mozart, Mass in C minor K. 427: gentle mastering for the game.
St Matthew's Choir and West London Sinfonia, live, 11 June 2011, CC0, https://archive.org/details/MozartCMinorMass-2011
  python3 -m venv v && v/bin/pip install numpy scipy soundfile pyloudnorm librosa
  for f in mass/*.mp3; do ffmpeg -i $f -ar 44100 -c:a pcm_f32le wav/$(basename $f .mp3).wav; done
  v/bin/python tools/music/master.py <wav dir> <master dir> [movement ...]   then   cut.py <master dir> game/assets/music
Steps: light noise reduction (never more than 5 dB; profile from the room before the music), 30 Hz high-pass, the 15.6 kHz monitor whistle removed with
everything above 14.5 kHz, a little low-mid warmth and top, sides 1 dB down, a slow fader (ratio 1.3, +-4 dB, 8 s), a touch of hall, peak safety at -1.5 dB."""
import sys, os, numpy as np, soundfile as sf, pyloudnorm as pn
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve, resample_poly, stft, istft
from scipy.ndimage import gaussian_filter1d, minimum_filter1d, maximum_filter1d, uniform_filter
SR = 44100
# id: source, music starts, music ends (s), integrated target LUFS, hall dB
MOV = dict(
  kyrie=('0101Kyrie', 4.12, 359.3, -17.5, -17), gloria=('0202Gloria', 4.68, 155.6, -17, -17), laudamus=('0303LaudamusTe', 2.9, 312.4, -20, -17), gratias=('0404GratiasAgimusTibi', 2.64, 74.4, -18, -17),
  domine=('0505DomineDeus', 1.7, 165.9, -20, -16), quitollis=('0606QuiTollis', 2.02, 318.6, -18, -17), quoniam=('0707QuoniamTuSolus', 1.82, 235.0, -19.5, -16), fugue=('0808JesuChriste-CumSanctoSpir', 2.85, 295.2, -17.5, -18),
  credo=('0909CredoInUnumDeum', 3.15, 218.3, -18, -17), incarnatus=('1010EtIncarnatusEst', 3.6, 463.5, -21.5, -15), sanctus=('1111Sanctus', 2.55, 214.4, -17, -17), benedictus=('1212Benedictus', 3.1, 317.3, -19, -17))
db = lambda x: 20 * np.log10(np.maximum(x, 1e-9)); lin = lambda d: 10 ** (d / 20)

def denoise(y, a, lim=5.0):
    """Wiener-style, strongly smoothed in time and frequency so it cannot chirp"""
    out = np.empty_like(y); N = 4096
    s0 = max(0, int((a - 2.2) * SR)); s1 = int((a - 0.25) * SR)
    for c in range(y.shape[1]):
        _, _, Z = stft(y[:, c], SR, nperseg=N, noverlap=N * 3 // 4); P = np.abs(Z) ** 2
        _, _, Q = stft(y[s0:s1, c], SR, nperseg=N, noverlap=N * 3 // 4); n = gaussian_filter1d(np.median(np.abs(Q) ** 2, axis=1) * 1.44, 6)[:, None]
        Ps = uniform_filter(P, (5, 7)); g = np.sqrt(np.clip(1 - n / (Ps + 1e-20), 0, 1)); g = np.maximum(g, lin(-lim)); g = uniform_filter(g, (3, 5)); _, x = istft(Z * g, SR, nperseg=N, noverlap=N * 3 // 4); out[:, c] = x[:len(y)]
    return out

def biquad(y, kind, f, g, q=0.7):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q; c = np.cos(w)
    if kind == 'peak': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    else: r = 2 * np.sqrt(A) * al; b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]; a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    return sosfilt(np.array([[*[v / a[0] for v in b], 1, a[1] / a[0], a[2] / a[0]]]), y, axis=0)

def hall(seed=168, T=2.6):
    r = np.random.default_rng(seed); n = int(T * SR); t = np.arange(n) / SR; out = np.zeros((n + int(.028 * SR), 2)); pre = int(.028 * SR)
    for lo, hi, rt in [(140, 500, 2.5), (500, 1600, 2.2), (1600, 3800, 1.5), (3800, 7500, .8)]:
        for c in range(2): out[pre:, c] += sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), r.standard_normal(n)) * np.exp(-6.9 * t / rt)
    out[pre:] *= np.minimum(1, t / .035)[:, None]; return out / np.sqrt((out ** 2).sum() / 2)

def loud(y, win=3.0, hop=.25):
    k = pn.Meter(SR); z = y.copy()
    for f in k._filters.values(): z = np.stack([f.apply_filter(z[:, c]) for c in range(2)], 1)
    p = (z ** 2).sum(1); cs = np.concatenate([[0], np.cumsum(p)]); ts = np.arange(0, len(y), int(hop * SR)); h = int(win * SR / 2); return ts, -0.691 + 10 * np.log10(np.array([(cs[min(len(p), t + h)] - cs[max(0, t - h)]) / (min(len(p), t + h) - max(0, t - h)) for t in ts]) + 1e-12)

def limit(y, ceil=-1.5):
    up = np.abs(resample_poly(y, 4, 1, axis=0)).max(1); pk = up[:len(y) * 4].reshape(-1, 4).max(1); need = np.minimum(1, lin(ceil) / np.maximum(pk, 1e-9)); w = int(.012 * SR); g = minimum_filter1d(need, 2 * w + 1); g = gaussian_filter1d(g, w / 2.2); g = np.minimum(g, 1); return y * g[:, None], g

def process(k, src, dst):
    f, a, z, target, wet = MOV[k]; y, sr = sf.read(f'{src}/{f}.wav', dtype='float64'); assert sr == SR; raw = y.copy()
    y = denoise(y, a); M = slice(int(a * SR), int(z * SR)); nr = db(np.sqrt((y[M] ** 2).mean())) - db(np.sqrt((raw[M] ** 2).mean()))
    y = sosfiltfilt(butter(2, 30, 'high', fs=SR, output='sos'), y, axis=0); y = sosfiltfilt(butter(10, 14500, 'low', fs=SR, output='sos'), y, axis=0)
    y = biquad(y, 'peak', 190, 1.6, .6); y = biquad(y, 'peak', 2600, -.6, 1.0); y = biquad(y, 'shelf', 4200, 2.2)
    m, s = (y[:, 0] + y[:, 1]) / 2, (y[:, 0] - y[:, 1]) / 2 * lin(-1); y = np.stack([m + s, m - s], 1)
    # silence outside the music, kept short and soft
    env = np.zeros(len(y)); i0, i1 = int((a - .3) * SR), int((z + .2) * SR); r0, r1 = int(.28 * SR), int(1.2 * SR); env[i0:i1] = 1; env[i0:i0 + r0] = np.sin(np.linspace(0, np.pi / 2, r0)) ** 2; env[i1:i1 + r1] = np.cos(np.linspace(0, np.pi / 2, r1))[:len(env[i1:i1 + r1])] ** 2; y *= env[:, None]
    # the slow fader
    ts, L = loud(y); act = (ts > a * SR) & (ts < z * SR); ref = np.percentile(L[act], 65); L = np.where(act, L, np.interp(ts, ts[act], L[act])); ride = np.clip((ref - gaussian_filter1d(L, 8 / .25 / 2.5)) * .25, -3, 4)
    if k == 'kyrie': ride += 3.2 * np.interp(ts / SR, [4, 15.2, 17, 25.9, 27.8], [1, 1, .2, .2, 0]); ride += 2.0 * np.interp(ts / SR, [25.3, 25.85, 27.2, 28.6], [0, 1, 1, 0]) # the pianissimo under a held silence must carry on a laptop
    y *= lin(np.interp(np.arange(len(y)), ts, ride))[:, None]
    ir = hall(); w = np.stack([fftconvolve(y[:, c], ir[:, c])[:len(y)] for c in range(2)], 1); y = y + w * lin(wet)
    g = target - pn.Meter(SR).integrated_loudness(y[M]); y, lg = limit(y * lin(g)); sf.write(f'{dst}/{k}.wav', y.astype('float32'), SR, subtype='FLOAT')
    ts, L2 = loud(raw); L2 = L2[act]; _, L3 = loud(y); L3 = L3[act]; q = lambda v: np.percentile(v[v > -70], 95) - np.percentile(v[v > -70], 10)
    print(f'{k:10s} gain {g:+.1f} dB  NR {nr:+.2f} dB  ride {ride.min():+.1f}..{ride.max():+.1f}  limiter max {db(lg.min()):.1f} dB, active {100 * (lg < .99).mean():.2f}%  LUFS {pn.Meter(SR).integrated_loudness(y[M]):.1f}  range p10-p95 {q(L2):.1f} -> {q(L3):.1f} LU  peak {db(np.abs(y).max()):.1f}', flush=True)

if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    for k in sys.argv[3:] or MOV: process(k, sys.argv[1], sys.argv[2])
