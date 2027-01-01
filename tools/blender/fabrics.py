"""Builds the fabric array (game/assets/people/fabrics_a.webp: tone, normal x, normal y; fabrics_b.webp: roughness), 15 tiles of 512 px stacked top to bottom.
Column order must match FABRIC in js/chars/body/cloth.js. Scans: Poly Haven and ambientCG, both CC0 (see game/assets/CREDITS.md)."""
import sys, os, io, json, zipfile, urllib.request; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter, map_coordinates
from mhlib import SRC, OUT
DL = f'{SRC}/fab'; os.makedirs(DL, exist_ok=True); S = 512
def get(url, f):
    p = f'{DL}/{f}'
    if not os.path.exists(p): r = urllib.request.Request(url, headers={'User-Agent': 'game-build'}); open(p, 'wb').write(urllib.request.urlopen(r).read())
    return p
def haven(i):
    j = json.load(open(get(f'https://api.polyhaven.com/files/{i}', i + '.json'))); o = {}
    for k, n in (('diff', 'Diffuse'), ('nor', 'nor_gl'), ('rough', 'Rough')):
        e = j.get(n) or j.get(n.lower()); u = e['1k']['jpg']['url']; o[k] = Image.open(get(u, f'{i}_{k}.jpg')).convert('RGB')
    return o
def acg(i):
    z = zipfile.ZipFile(get(f'https://ambientcg.com/get?file={i}_1K-JPG.zip', i + '.zip')); o = {}
    for k, n in (('diff', '_Color'), ('nor', '_NormalGL'), ('rough', '_Roughness'), ('disp', '_Displacement')):
        m = [x for x in z.namelist() if x.endswith(n + '.jpg')]
        if m: o[k] = Image.open(io.BytesIO(z.read(m[0]))).convert('RGB')
    return o
arr = lambda im: np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255
norm = lambda x, k=.16: np.clip(.5 + (x - x.mean()) / (x.std() + 1e-6) * k, 0, 1)
pn = lambda s, seed: (lambda a: (a - a.mean()) / a.std())(gaussian_filter(np.random.default_rng(seed).standard_normal((S, S)), s, mode='wrap'))   # tiling noise
def nrm(h, k): gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l, gy / l], -1) * .5 + .5
yy, xx = np.mgrid[0:S, 0:S] / S
def scan(s, src, tone=.16): a = src(s); return norm(arr(a['diff']) @ np.array([.3, .59, .11]), tone), arr(a['nor'])[..., :2], norm(arr(a['rough'])[..., 0], .14)
def quilt():
    t, n, r = scan('rough_linen', haven, .08); u, v = (xx + yy) * 3, (xx - yy) * 3; d = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v))) * 2; h = np.sqrt(np.clip(d, 0, 1)) * 24 + pn(5, 3) * .8; st = np.exp(-(d / .05) ** 2); m = nrm(h, .16); return np.clip(t * .9 + .18 * (np.sqrt(d) - .5) - .28 * st, 0, 1), np.clip(m + (n - .5) * .5, 0, 1), r
def hammered():
    a = acg('Metal048C'); g = 9; R = np.random.default_rng(5); P = (np.stack(np.mgrid[0:g, 0:g], -1).reshape(-1, 2) + R.random((g * g, 2)) * .9) / g; d = np.full((S, S), 9.)
    for p in P: dx, dy = np.abs(xx - p[1]), np.abs(yy - p[0]); d = np.minimum(d, np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)))
    h = -np.clip(1 - d * g / .8, 0, 1) ** 1.4 * 7 + pn(14, 2) * 2; t = norm(arr(a['diff']) @ np.array([.3, .59, .11]), .12); return t, nrm(gaussian_filter(h, 1.5, mode='wrap'), .09), norm(arr(a['rough'])[..., 0], .16)
def strands(n, wave, seed, tone=.2):   # cords or hair running along v
    w = xx + wave * np.sin(6.2832 * (yy + pn(40, seed) * .05)); p = w * n; i = np.floor(p).astype(int) % n; f = p - np.floor(p); R = np.random.default_rng(seed).random(n); h = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)) * (.6 + .4 * R[i]); return h, R[i]
def plait():
    a, b = np.sin(6.2832 * (xx * 4 + yy * 8)), np.sin(6.2832 * (xx * 4 - yy * 8)); k = np.cos(6.2832 * xx * 4) > 0; h = np.where(k, a, b) * .5 + .5; fib, _ = strands(64, .0, 3); h = h * 8 + fib * 1.0; return norm(h, .2), nrm(gaussian_filter(h, 1, mode='wrap'), .22), np.full((S, S), .55)
def fringe(): h, r = strands(26, .012, 8); tw = np.sin(6.2832 * (yy * 22 + xx * 26)) * .18; return np.clip(.25 + .5 * h + .2 * (r - .5) + tw * .5, 0, 1), nrm((h + tw) * 6, .3), np.full((S, S), .5)
def hair(): h, r = strands(70, .02, 9); return np.clip(.3 + .45 * h * r + .15 * pn(8, 1) * .5, 0, 1), nrm(h * 3, .3), .4 + .2 * r
def feather():   # overlapping rows of small contour feathers
    t, n, r, z = np.zeros((S, S)), np.full((S, S, 2), .5), np.full((S, S), .45), np.full((S, S), -1.); rows, cols = 7, 6
    for j in range(rows * 2 + 2):
        cy = j / rows - .2; off = .5 * (j % 2)
        for i in range(-1, cols + 1):
            cx = (i + .5 + off) / cols; x, y = (xx - cx) * cols / .62, (yy - cy) * rows / 1.6; m = (np.abs(x) < 1) & (y > -.1) & (y < np.sqrt(np.clip(1 - x * x, 0, 1)) * .9 + .1); sh = np.exp(-(x / .05) ** 2); b = np.sin(60 * (y + np.abs(x) * .8)) * .5; T = .42 + .22 * y + b * .10 + sh * .3 - .25 * np.abs(x) ** 3; t[m] = T[m]; n[m] = np.stack([.5 + x * .28 + np.sign(x) * b * .08, np.full_like(x, .44)], -1)[m]; r[m] = (.4 + .1 * b)[m]
    return np.clip(t, 0, 1), np.clip(n, 0, 1), np.clip(r, 0, 1)
def crease():   # soft crumple: ridged noise drawn out along the fall of the cloth
    def ridge(sx, sy, seed): a = gaussian_filter(np.random.default_rng(seed).standard_normal((S, S)), (sy, sx), mode='wrap'); a /= a.std(); return 1 - np.abs(np.tanh(a * 1.3))
    w = pn(40, 5) * 16; h = ridge(13, 34, 1) * 7 + ridge(8, 20, 2) * 3.0 + ridge(5, 9, 3) * 1.1; h = map_coordinates(h, [(yy * S + w) % S, (xx * S + np.roll(w, 90, 0)) % S], order=1, mode='wrap'); h = gaussian_filter(h, 2.2, mode='wrap'); return norm(h), nrm(h, .32), np.full((S, S), .5)
def mail():
    a = acg('Chainmail004'); d = arr(a['diff']) @ np.array([.3, .59, .11]); dp = arr(a['disp'])[..., 0] if 'disp' in a else d; return np.clip(dp * 1.25 - .15, 0, 1), arr(a['nor'])[..., :2], norm(arr(a['rough'])[..., 0], .1)
T = [scan('rough_linen', haven), scan('caban', haven), scan('ribbed_corduroy', haven), scan('velour_velvet', haven), scan('Leather033A', acg, .2), scan('scuba_suede', haven), mail(), scan('Metal052C', acg), hammered(), quilt(), plait(), feather(), scan('curly_teddy_natural', haven, .2), fringe(), crease()]
T[12] = tuple(a for a in T[12])
A = np.concatenate([np.concatenate([t[..., None], n], -1) for t, n, r in T]); R_ = np.concatenate([r for _, _, r in T])
Image.fromarray((A.clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/fabrics_a.webp', quality=82, method=6); Image.fromarray((R_.clip(0, 1) * 255).astype(np.uint8)).convert('RGB').save(f'{OUT}/fabrics_b.webp', quality=70, method=6)
print([os.path.getsize(f'{OUT}/{f}') // 1024 for f in ('fabrics_a.webp', 'fabrics_b.webp')], 'KB')
Image.fromarray((np.concatenate([np.concatenate([np.repeat(t[..., None], 3, -1), np.concatenate([n, np.ones((S, S, 1))], -1)], 0)[::2, ::2] for t, n, r in T], 1).clip(0, 1) * 255).astype(np.uint8)).resize((1950, 260)).save(f'{DL}/sheet.png')
