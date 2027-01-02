#!/usr/bin/env python3
"""Cut the mastered movements into the game's cues, seams and Kyrie clips, and write game/js/audio/mass_cues.js.
  python cut.py <master dir> <game/assets/music> <game/js/audio/mass_cues.js> [bit rate, default 80k; the Kyrie 96k]
Constant bit rate on purpose: browsers seek in it exactly, which the joins and the Kyrie need.
All times are seconds of the source MP3s, chosen from onset / harmony measurements (docs/api_music.md has the cue sheet)."""
import sys, os, subprocess, json, numpy as np, soundfile as sf
from scipy.signal import resample_poly
M, OUT, JS = sys.argv[1:4]; Q = sys.argv[4] if len(sys.argv) > 4 else '80k'; SR = 44100; OSR = 32000; os.makedirs(OUT, exist_ok=True); cache = {}
def mov(k):
    if k not in cache: cache.clear(); cache[k] = sf.read(f'{M}/{k}.wav', dtype='float32')[0]
    return cache[k]
def get(k, a, b): y = mov(k); i, j = round(a * SR), round(b * SR); z = np.zeros((j - i, 2), 'float32'); s = y[max(0, i):min(len(y), j)]; z[max(0, -i):max(0, -i) + len(s)] = s; return z
def env(y, i, o):
    y = y.copy(); n = int(i * SR); m = int(o * SR)
    if n: y[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    if m: y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m))[:, None] ** 2
    return y
def enc(name, y, q=Q):
    z = resample_poly(y, 320, 441, axis=0).astype('float32'); z = np.clip(z, -.999, .999); w = f'{OUT}/_{name}.wav'; sf.write(w, z, OSR, subtype='FLOAT')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-map_metadata', '-1', '-metadata', 'title=Mozart, Mass in C minor K. 427 (excerpt)', '-metadata', "artist=St Matthew's Choir, West London Sinfonia, 2011, CC0", '-c:a', 'libmp3lame', '-b:a', q, '-compression_level', '0', f'{OUT}/{name}.mp3'], check=True); os.remove(w)
    return f'{name}.mp3'
TICK = .1  # a tick 0.1 s before sample zero of every decoded clip
def clip(name, y): h = np.zeros((int(.15 * SR), 2), 'float32'); h[int(.05 * SR)] = .9; h[int(.05 * SR) + 1] = .6; return enc(name, np.concatenate([h, y]), '128k')
def join(k, le, ls, pre, post, x):
    """... le | ls ...: equal-power crossfade of x seconds centred on the join"""
    a = get(k, le - pre, le + x / 2); b = get(k, ls - x / 2, ls + post); n = round(x * SR); t = np.linspace(0, np.pi / 2, n)[:, None]; mid = a[-n:] * np.cos(t) + b[:n] * np.sin(t); return np.concatenate([a[:-n], mid, b[n:]])

# ---- movements. start/end in source seconds; loop = (to, from) ; rest = seconds of silence before it may begin again
FILES = dict(quitollis=('quitollis', 1.75, 319.4, .05, .9), gloria=('gloria', 4.5, 93.4, .05, .5), laudamus=('laudamus', 2.7, 144.15, .05, .8), gratias=('gratias', 2.45, 75.0, .05, 1), domine=('domine', 1.5, 166.6, .05, 1),
  quoniam=('quoniam', 1.6, 235.9, .05, 1), fugue=('fugue', 38.55, 179.2, .05, .5), credo=('credo', 2.95, 162.8, .05, .5), incarnatus=('incarnatus', 3.3, 248.4, .1, .5), sanctus=('sanctus', 2.35, 169.4, .05, .5), benedictus=('benedictus', 2.9, 135.05, .05, .9))
CUES = dict(quitollis=('quitollis', None, (27.899, 115.931), 1.05), sedes=('quitollis', 95.0, None, 1.15), gloria=('gloria', None, (6.385, 90.668), .92), laudamus=('laudamus', None, None, 1.3), gratias=('gratias', None, None, 1.0), domine=('domine', None, None, 1.3),
  quoniam=('quoniam', None, None, 1.15), fugue=('fugue', None, (81.014, 176.332), .92), credo=('credo', None, (25.675, 160.038), 1.0), incarnatus=('incarnatus', None, (110.248, 245.510), 1.3), sanctus=('sanctus', None, (112.350, 166.667), .95), osanna=('sanctus', 92.5, (112.350, 166.667), .9), benedictus=('benedictus', None, None, 1.15))
REST = dict(laudamus=(25, 50), gratias=(45, 90), domine=(25, 50), quoniam=(20, 40), benedictus=(25, 45), sedes=(600, 900))
PRE, POST, X = 1.2, 3.6, .36
# ---- the Kyrie
K = dict(first=4.12, bar6=23.87, choir=25.85, christe=127.56, soprano=129.28, back=272.95, close=359.3, loop=(157.989, 239.224))
if __name__ == '__main__':
    files = {}; out = {}
    for n, (k, a, b, fi, fo) in FILES.items(): files[n] = (enc(n, env(get(k, a, b), fi, fo)), a, b)
    for c, (n, st, lp, g) in CUES.items():
        f, a, b = files[n]; q = dict(file=f, dur=round(b - a, 2), gain=g)
        if st: q['start'] = round(st - a, 3)
        if lp:
            q['loop'] = [round(lp[0] - a, 3), round(lp[1] - a, 3)]; q['seam'] = f'{n}_seam.mp3'; q['pre'] = PRE; q['post'] = POST
            if c == n: clip(f'{n}_seam', join(FILES[n][0], lp[1], lp[0], PRE, POST, X))
        else: q['rest'] = REST[c]
        out[c] = q
    H = 6.6; B0 = K['choir'] - .005; pre = .25; x = .25
    # strings: [room .25][bars 1-5, last .25 s crossed into the room before bar 1] then bar 6 on its own, with the choir kept out of it
    a = get('kyrie', K['first'] - pre, K['bar6']); n = int(x * SR); t = np.linspace(0, np.pi / 2, n)[:, None]; a[-n:] = a[-n:] * np.cos(t) + a[:n] * np.sin(t); a = env(a, .04, 0)
    b = env(get('kyrie', K['bar6'] - .1, K['choir'] + .12), .0, .16); gap = np.zeros((int(.3 * SR), 2), 'float32'); tail = a[int(pre * SR):int((pre + .4) * SR)]
    clip('kyrie_hold', np.concatenate([a, env(tail, 0, .3), gap, b])); bar = (len(a) + len(tail) + len(gap)) / SR + .1; L = len(a) / SR
    clip('kyrie_strike', get('kyrie', B0, B0 + H)); clip('kyrie_christe', get('kyrie', K['christe'], K['christe'] + H)); clip('kyrie_fall', get('kyrie', K['back'] - .005, K['back'] + H)); clip('kyrie_loop', join('kyrie', K['loop'][1], K['loop'][0], PRE, POST, X)); enc('kyrie', env(get('kyrie', B0, 361.0), 0, 1.2), '96k')
    beats = [round(float(v) - B0, 3) for v in np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kyrie_beats.npy')) if K['choir'] < v < K['christe'] + 1]; r = lambda v: round(v - B0, 3)
    ky = dict(tick=TICK, body='kyrie.mp3', dur=round(361 - B0, 2), close=r(K['close'] + .9), turns=2, bar6=round(K['choir'] - K['bar6'], 3), loop=[r(K['loop'][0]), r(K['loop'][1])], entry=dict(strike=0, christe=r(K['christe']), soprano=r(K['soprano']), fall=r(K['back'] - .005)),
      clips=dict(hold=dict(file='kyrie_hold.mp3', loop=[pre, round(L, 4)], bar=round(bar, 4)), strike=dict(file='kyrie_strike.mp3', at=0, len=H), christe=dict(file='kyrie_christe.mp3', at=r(K['christe']), len=H), fall=dict(file='kyrie_fall.mp3', at=r(K['back'] - .005), len=H), loop=dict(file='kyrie_loop.mp3', pre=PRE, len=PRE + POST)), beats=beats)
    J = lambda o: json.dumps(o, separators=(', ', ': '))
    with open(JS, 'w') as fh:
        fh.write("// Written by tools/music/cut.py: do not edit. Mozart, Mass in C minor K. 427, St Matthew's Choir and West London Sinfonia, live 2011, CC0.\n// Times are seconds inside each file. loop: [to, from] across a decoded seam; rest: silence before a finished movement may begin again; start: where this cue begins.\nexport const CUES = {\n" + ''.join(f'  {c}: {J(q)},\n' for c, q in out.items()) + '};\n// Movement time 0 = the first note of the choir\nexport const KYRIE = ' + J(ky) + ';\n')
    tot = 0
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.mp3'): s = os.path.getsize(f'{OUT}/{f}'); tot += s; print(f'{f:24s} {s / 1e6:6.2f} MB')
    print(f'total {tot / 1e6:.2f} MB')
