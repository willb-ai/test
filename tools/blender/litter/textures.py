"""Textures of the royal litter: chased sheet metal (normal + cavity), feather sprites, feathered panel, tapestry. All original, no source images.
   <blender python> tools/blender/litter/textures.py [chase|feathers|cloth ...]   -> game/assets/litter/*.jpg|webp"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
OUT = os.path.join(os.path.dirname(__file__), '../../../game/assets/litter')
rng = np.random.default_rng(1532)
# atlas rectangles in pixels of a 2048 sheet: x, y (down), w, h. build.py imports this
REG = dict(jambA=(0, 0, 512, 1024), jambB=(512, 0, 512, 1024), lintel=(1024, 0, 1024, 512), sq=(1024, 512, 512, 512), step=(1536, 512, 512, 512),
           plain=(0, 1024, 1024, 768), plain2=(1024, 1024, 1024, 768), bandA=(0, 1792, 2048, 128), bandB=(0, 1920, 2048, 128))

def noise(h, w, s, seed=0):
    r = np.random.default_rng(seed + 7).normal(size=(h, w)); g = gf(r, s, mode='wrap'); return g / g.std()

def sheet(h, w, seed, dents=1.0, nails=True, pitch=86, inset=17, relief=None, edge=True, amp=1.):
    """height in pixels of a beaten plate. relief: 0..1 mask of what is raised"""
    R = np.random.default_rng(seed); Y, X = np.mgrid[0:h, 0:w].astype(float); H = np.zeros((h, w))
    # planishing: thousands of flat, shallow, overlapping hammer faces, barely there
    H += noise(h, w, 9, seed) * .11 + noise(h, w, 26, seed + 1) * .24 * dents + noise(h, w, 70, seed + 2) * 1.6 * dents
    for _ in range(int(w * h / 42000 * dents)):  # the odd real dent
        cx, cy, r, d = R.uniform(0, w), R.uniform(0, h), R.uniform(7, 26), R.uniform(.3, 1.5); a = R.uniform(0, 3.1); k = R.uniform(1, 2.6)
        u = ((X - cx) * np.cos(a) + (Y - cy) * np.sin(a)) / (r * k); v = (-(X - cx) * np.sin(a) + (Y - cy) * np.cos(a)) / r; H -= d * np.exp(-(u * u + v * v))
    for _ in range(int(3 * dents)):  # a crease where somebody once bent it
        cx, cy, a = R.uniform(0, w), R.uniform(0, h), R.uniform(0, 3.1); v = -(X - cx) * np.sin(a) + (Y - cy) * np.cos(a) + noise(h, w, 40, seed + 9) * 3; u = (X - cx) * np.cos(a) + (Y - cy) * np.sin(a); H += R.uniform(.5, 1.2) * np.exp(-np.abs(v) / 3.5) * np.exp(-(u / R.uniform(60, 170)) ** 2)
    if relief is not None:  # no hand draws a straight line in gold
        relief = map_coordinates(relief.astype(float), [Y + noise(h, w, 34, seed + 5) * 1.9 + noise(h, w, 9, seed + 6) * .7, X + noise(h, w, 34, seed + 7) * 1.9 + noise(h, w, 9, seed + 8) * .7], order=1, mode='nearest')
        m = gf(relief.astype(float), 3.2); H += (m * 7.5 + gf(relief.astype(float), 11) * 3.5) * amp  # pushed from the back, pillowy
        e = np.hypot(*np.gradient(gf(relief.astype(float), 1.6))); H -= gf(e / max(e.max(), 1e-6), 1.2) * 3.0 * amp  # then chased round from the front
    if nails:
        P = []
        nx, ny = max(1, round((w - 2 * inset) / pitch)), max(1, round((h - 2 * inset) / pitch))
        for i in range(nx + 1): P += [(inset + i * (w - 2 * inset) / nx, inset), (inset + i * (w - 2 * inset) / nx, h - inset)]
        for j in range(1, ny): P += [(inset, inset + j * (h - 2 * inset) / ny), (w - inset, inset + j * (h - 2 * inset) / ny)]
        for (px, py) in P:
            px += R.normal() * 1.8; py += R.normal() * 1.8; x0, x1, y0, y1 = max(0, int(px - 40)), min(w, int(px + 41)), max(0, int(py - 40)), min(h, int(py + 41)); x, y = X[y0:y1, x0:x1] - px, Y[y0:y1, x0:x1] - py; r = np.hypot(x, y); a = np.arctan2(y, x)
            H[y0:y1, x0:x1] -= 2.6 * np.exp(-(r / 13) ** 2) * (1 + .35 * np.cos(a * 5 + R.uniform(0, 6)))  # the sheet puckers where it is nailed down
            H[y0:y1, x0:x1] += np.where(r < 6.6, 2.2 + 4.2 * np.sqrt(np.clip(1 - (r / 6.6) ** 2, 0, 1)), 0)
    if edge:  # torn-down lip
        d = np.minimum(np.minimum(X, w - 1 - X), np.minimum(Y, h - 1 - Y)) + noise(h, w, 12, seed + 4) * .8; H -= 3.2 * np.exp(-np.clip(d, 0, None) / 3.0)
    return H

def cells(f, nx, ny, w, h, mx, my):
    """a design drawn in squares, as weavers and goldsmiths both did: f(i, j) -> bool"""
    M = np.zeros((h, w), bool); cw, ch = (w - 2 * mx) / nx, (h - 2 * my) / ny
    for j in range(ny):
        for i in range(nx):
            if f(i, j): M[int(round(my + j * ch)):int(round(my + (j + 1) * ch)), int(round(mx + i * cw)):int(round(mx + (i + 1) * cw))] = True
    return M

def chase():
    S = 2048; H = np.zeros((S, S)); C = np.zeros((S, S))
    def put(name, hgt, rel=None):
        x, y, w, h = REG[name]; H[y:y + h, x:x + w] = hgt
    def frame(M, a, b): h, w = M.shape; M[a:b, a:w - a] = 1; M[h - b:h - a, a:w - a] = 1; M[a:h - a, a:b] = 1; M[a:h - a, w - b:w - a] = 1; return M
    # jamb A: one tall stepped lozenge inside another
    dia = lambda i, j: (int(abs(i - 6.5) + .5) + int(abs(j - 15.5) / 2 + .5)) in (7, 8, 3, 4)
    put('jambA', sheet(1024, 512, 11, amp=0.5, relief=frame(cells(dia, 14, 32, 512, 1024, 70, 80), 38, 50)))
    # jamb B: the stair that goes up and comes down
    zig = lambda i, j: (i if (j // 7) % 2 == 0 else 13 - i) // 2 in ((j % 7), (j % 7) + 1, )
    put('jambB', sheet(1024, 512, 12, amp=0.5, relief=frame(cells(zig, 14, 35, 512, 1024, 70, 64), 38, 50)))
    # lintel: a stepped mountain, and the same upside down either side
    mt = lambda i, j: (lambda d, q: (d // 2 + (11 - j)) in (q, q + 1) or (d // 2 + (11 - j)) <= 3)(int(abs(i - 15.5)), 10) if 2 <= i <= 29 else False
    put('lintel', sheet(512, 1024, 13, amp=0.6, relief=frame(cells(mt, 32, 12, 1024, 512, 64, 70), 36, 48)))
    sq = lambda i, j: max(abs(i - 5.5), abs(j - 5.5)) in (5.5, 2.5, 1.5) or (i in (0, 11) and j in (0, 11))
    put('sq', sheet(512, 512, 14, amp=0.5, relief=cells(sq, 12, 12, 512, 512, 62, 62)))
    st = lambda i, j: (i + (11 - j)) // 2 * 2 in (10, 12) or (i // 2 + (11 - j) // 2) in (2, 8)
    put('step', sheet(512, 512, 15, amp=0.5, relief=cells(st, 12, 12, 512, 512, 62, 62)))
    put('plain', sheet(768, 1024, 16, dents=1.5)); put('plain2', sheet(768, 1024, 17, dents=1.2, nails=False))
    ba = lambda i, j: abs((i % 8) - 3.5) - .5 <= (3 - j if (i // 8) % 2 else j) if j < 4 else False
    put('bandA', sheet(128, 2048, 18, amp=0.5, dents=.7, pitch=128, inset=10, relief=cells(ba, 128, 4, 2048, 128, 0, 26)))
    bb = lambda i, j: (i + (j if (i // 4) % 2 else 3 - j)) % 4 == 0
    put('bandB', sheet(128, 2048, 19, amp=0.5, dents=.7, pitch=128, inset=10, relief=cells(bb, 128, 4, 2048, 128, 0, 26)))
    gy, gx = np.gradient(H); k = .62; n = np.stack([-gx * k, gy * k, np.ones_like(H)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    cav = np.clip(.5 + (H - gf(H, 14)) * .085, 0, 1); cav = np.clip(cav + (H - gf(H, 3)) * .10, 0, 1)
    im = np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, cav], -1); Image.fromarray((im * 255 + .5).astype(np.uint8)).save(OUT + '/chase.jpg', quality=70, subsampling=0, optimize=True, progressive=True)

def feather(kind, W, H, seed):
    """one sprite, quill at the bottom. returns lum, height, alpha"""
    R = np.random.default_rng(seed); Y, X = np.mgrid[0:H, 0:W].astype(float); t = 1 - (Y + .5) / H; x = ((X + .5) / W - .5) * 2
    if kind == 'covert': w = np.clip(t / .16, 0, 1) ** .6 * np.clip(1 - np.clip((t - .42) / .565, 0, 1) ** 2.3, 0, 1) ** .62 * .90; ang, nb, bend = .95, 84, .05
    elif kind == 'tail': w = np.clip(.30 + t * 1.4, 0, 1) * np.where(t > .55, np.clip(1 - ((t - .55) / .445) ** 2.6, 0, 1) ** .62, 1) * .86; ang, nb, bend = 1.9, 190, .05
    else: w = np.clip(.16 + t * 1.5, 0, 1) * np.where(t > .72, np.clip(1 - ((t - .72) / .272) ** 2.1, 0, 1) ** .55, 1) * .92; ang, nb, bend = 1.5, 210, .10
    sgn = R.choice([-1, 1]); c = bend * sgn * np.sin(t * 2.3) * t; xx = x - c
    if kind == 'primary': xx = xx + .22 * sgn; w = np.where(xx * sgn > 0, w * 1.16, w * .70)  # narrow leading vane
    ax = np.abs(xx); side = xx > 0
    barb = (t * H / W * 2 - ax * ang - ax * ax * .25 * ang) * nb / (H / W * 2); bi = np.floor(barb).astype(int) + side * 1000 + 400
    tab = R.random(4000); tab2 = gf(R.random(4000), 2.2); tab2 = (tab2 - tab2.mean()) / tab2.std(); f = barb - np.floor(barb)
    # vanes come unzipped here and there
    gap = np.zeros(4000); 
    for s0 in (0, 1000):
        for _ in range(R.integers(4, 8) if kind == 'covert' else R.integers(4, 8)):
            b = int(R.uniform(.35, 1.0) * nb) + s0 + 400 - int(.3 * nb); gap[b:b + R.integers(1, 3)] = R.uniform(.25, .75)
    reach = 1 - (.13 if kind == 'covert' else .05) * tab[bi % 4000] ** 2 - .035 * np.abs(tab2[bi % 4000]); g = gap[bi % 4000]; al = ax < w * reach
    al &= ~((g > 0) & (ax > w * (1 - g)) & (np.abs(f - .5) < .30 + .25 * (ax / np.maximum(w, 1e-3) - .5)))
    al = gf(al.astype(float), .8)
    lum = .78 + .12 * np.sin(f * 2 * np.pi) + .13 * (tab[bi % 4000] - .5) + .022 * tab2[bi % 4000]; lum *= .72 + .28 * np.clip(t / .5, 0, 1); lum *= 1 - .16 * np.clip(ax / np.maximum(w, .01), 0, 1) ** 3
    rw = (.030 if kind == 'covert' else .05 if kind == 'tail' else .062) * (1.15 - t); rs = np.exp(-(xx / np.maximum(rw, .004)) ** 2) * (t < .97); lum = lum * (1 - .35 * rs) + rs * .30
    hgt = .9 * np.sin(f * 2 * np.pi) * np.clip(ax * 6, 0, 1) + 9 * (1 - ax ** 2) + 3.2 * rs + .55 * tab2[bi % 4000] * ax
    lum = np.where(al > .02, lum, .6); return lum, hgt, al

def pack(l, h, a, k=.34):
    gy, gx = np.gradient(h); gx, gy = gf(gx, .6) * k, gf(gy, .6) * k; n = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.stack([l, -gx * n * .5 + .5, gy * n * .5 + .5, a], -1)

def feathers():
    # atlas 1024: top row 4 coverts (256x512), bottom row 2 macaw tail feathers and 2 condor primaries (256x512, stretched on the card)
    A = np.zeros((1024, 1024, 4)); sp = []
    for i in range(4): q = feather('covert', 256, 512, 21 + i); sp.append(q); A[0:512, i * 256:(i + 1) * 256] = pack(*q)
    for i, k in enumerate(['tail', 'tail', 'primary', 'primary']): A[512:, i * 256:(i + 1) * 256] = pack(*feather(k, 256, 512, 31 + i))
    Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + '/feather.webp', quality=78, alpha_quality=80, exact=True, method=6)
    # the same feathers tied in rows: one tile is 16 x 16 feathers, .608 x .64 m, for the ground under the cards and for the distance
    N, n = 1024, 16; cw = N // n; L = np.zeros((N * 2, N)); Z = np.zeros((N * 2, N)); par = np.random.default_rng(5).random((n, n, 5))
    for row in range(-2, n * 2 - 4):  # lower rows first: each row lies over the quills of the one below. Two tiles high, the middle is kept, so it joins
        for c in range(n):
            q = par[row % n, c]; l, h, a = sp[int(q[0] * 4)]; w, hh = int(cw * 1.75), int(cw * 3.1); th = (q[1] - .5) * .18; cx = (c + .5 * (row % 2) + (q[2] - .5) * .2) * cw; cy = N * 2 - row * cw + (q[3] - .5) * 10
            gy, gx = np.mgrid[0:hh, 0:w]; u, v = (gx - w / 2), (gy - hh / 2); uu, vv = u * np.cos(th) - v * np.sin(th), u * np.sin(th) + v * np.cos(th); cs = [(hh / 2 - vv) / hh * 512, (uu / w + .5) * 256]  # tips down
            ys = np.arange(hh) + int(cy - hh); ok = (ys >= 0) & (ys < N * 2); xs = (np.arange(w) + int(cx - w / 2)) % N; ix = np.ix_(ys[ok], xs); sl, sh, sa = (map_coordinates(k, cs, order=1, mode='constant')[ok] for k in (l, h, a)); sa = np.clip(sa * 1.5 - .25, 0, 1)
            tv = np.clip(gy / hh, 0, 1)[ok]; L[ix] = L[ix] * (1 - sa) + sa * sl * (.45 + .55 * tv) * (.90 + .16 * q[4]); Z[ix] = Z[ix] * (1 - sa) + sa * (sh * .28 + tv * 9)
    L, Z = L[400:400 + N], Z[400:400 + N]
    gy, gx = np.gradient(gf(Z, .7, mode='wrap')); k = .36; q = np.stack([L, np.clip(-gx * k, -1, 1) * .5 + .5, np.clip(gy * k, -1, 1) * .5 + .5], -1)
    Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + '/panel.jpg', quality=66, subsampling=0, optimize=True, progressive=True)

def cloth():
    """qompi: near-black crimson ground, one border of tocapu squares, all drawn in threads. 1024 x 512: u across the cloth, v along it"""
    W, H = 1024, 512; T = np.zeros((H, W, 3)); c = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); G, K, O, B, E = c('#4d0b12'), c('#150b0c'), c('#a9782a'), c('#8c1215'), c('#c9b48a')
    T[:] = G; cell = 64; R = np.random.default_rng(3)
    def toc(k, i, j):  # i, j 0..7 in an 8 x 8 thread-block square
        a, b = abs(i - 3.5), abs(j - 3.5)
        return [max(a, b) in (2.5, .5), int(a) + int(b) in (3, 1), (i + j) % 4 < 2 and min(i, j) > 0, (i < 4) == (j < 4) and max(a, b) < 3, i // 2 == j // 2 or i // 2 == 3 - j // 2, b < 1 or a > 2.5][k]
    def row(y0, flip=False):
        for s in range(W // cell):
            k = int(R.integers(6)); p = [(K, O), (B, K), (K, E), (O, K), (B, O), (K, B)][int(R.integers(6))]
            for j in range(8):
                for i in range(8): T[y0 + j * 8:y0 + j * 8 + 8, s * cell + i * 8:s * cell + i * 8 + 8] = p[1] if toc(k, i, j) else p[0]
            T[y0:y0 + cell, s * cell:s * cell + 3] = K
    row(H - 64 - 24); row(H - 128 - 24)
    for y, h, q in ((H - 24, 24, K), (H - 160, 8, K), (H - 168, 5, O), (H - 176, 8, K)): T[y:y + h] = q
    for x in (range(0, 20), range(W - 20, W)): T[:H - 24, list(x)] = K
    Y, X = np.mgrid[0:H, 0:W]; T *= (.90 + .10 * np.sin(Y * np.pi / 1.5))[..., None] * (1 + .10 * np.repeat(R.normal(size=(H // 2, W // 16)), 2, 0).repeat(16, 1)[..., None]) * (1 + .05 * noise(H, W, 30, 4)[..., None])
    Image.fromarray((np.clip(T, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + '/cloth.webp', quality=84, method=6)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in sys.argv[1:] or ['chase', 'feathers', 'cloth']: globals()[f]()
