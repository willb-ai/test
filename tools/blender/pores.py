"""Bakes game/assets/people/skinp.webp: a tiling 512 px patch (about 24 mm) of skin micro relief. RG = normal, B = height (pits dark). Real skin: a net of fine furrows round raised polygons, open pores where furrows cross.
Run: <bpy python> tools/blender/pores.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter; from scipy.spatial import cKDTree
from mhlib import OUT
S = 512; rng = np.random.default_rng(3); yy, xx = np.mgrid[0:S, 0:S]; G = np.stack([xx.ravel(), yy.ravel()], 1) + .5
def cells(g, jit, sx=1., seed=0):
    r = np.random.default_rng(seed); p = (np.stack(np.mgrid[0:g, 0:g], -1).reshape(-1, 2) + .5 + (r.random((g * g, 2)) - .5) * jit) * S / g; q = np.concatenate([p + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, i = cKDTree(q * [sx, 1]).query(G * [sx, 1], k=2); return d[:, 0].reshape(S, S) / (S / g), d[:, 1].reshape(S, S) / (S / g), (i[:, 0] % (g * g)).reshape(S, S), g * g
nz = lambda s, k: (lambda a: (a - a.mean()) / a.std())(gaussian_filter(np.random.default_rng(k).standard_normal((S, S)), s, mode='wrap'))
h = np.zeros((S, S))
for g, a, w, sd in ((26, 1.0, .16, 1), (47, .55, .20, 2)):   # two generations of furrows
    d1, d2, c, n = cells(g, .95, 1.0, sd); e = d2 - d1; fur = np.exp(-(e / w) ** 2); lift = np.random.default_rng(sd).random(n)[c]; h += a * (-fur * 1.0 + .25 * lift - .25 * d1 ** 2)
d1, _, c, n = cells(17, .95, 1., 7); big = np.random.default_rng(9).random(n)[c]; h -= 1.5 * big * np.exp(-(d1 / (.10 + .07 * big)) ** 2)   # pores
h += .18 * nz(1.2, 4) + .25 * nz(9, 5); h = gaussian_filter(h, .8, mode='wrap'); k = 1.5; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); b = np.clip(.62 + h * .22, 0, 1)
Image.fromarray((np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, b], -1).clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/skinp.webp', quality=78, method=6); print(os.path.getsize(f'{OUT}/skinp.webp') // 1024, 'KB')
