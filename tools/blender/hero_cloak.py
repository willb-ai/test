"""A heavy riding cloak cut to the character's own back: laid over shoulders and plate, hanging free below them on cloak1..3 (the game's cloth chain). Returns pack parts; cloak_maps writes its wool."""
from hero_lib import *
from hero_rig import BI, pack_w
from mhlib import BONES
from hero_tex import value_noise, n_from_h
def cape(V, T, inv, W, c0=(0, -.03), top=1.452, hem=.30, lod=0, seed=3):
    nc, nr = ((96, 64), (48, 30), (26, 15))[lod]; arm = W[:, [BI[b + s] for b in ('foreArm', 'hand', 'elb', 'foreSw', 'wr') for s in 'LR']].sum(1); ok = (arm[T] < .3).all(1); bv = BVH(V, T[ok]); u = np.linspace(-1, 1, nc); ys = np.r_[np.linspace(top, 1.20, int(nr * .42), endpoint=False), np.linspace(1.20, hem, nr - int(nr * .42))]; R = np.zeros((nr, nc)); rng = np.random.default_rng(seed)
    th = np.zeros((nr, nc)); th[:] = u[None] * np.radians(np.interp(ys, [hem, 1.15, 1.38, top], [88, 98, 118, 128]))[:, None]
    fine = np.linspace(top + .03, .80, 120); EN = np.zeros((len(fine), nc))
    for k, y in enumerate(fine): # widest thing at or above each height
        a = np.interp(y, ys[::-1], np.arange(nr)[::-1]); t_ = th[int(round(a))]; D = np.stack([np.sin(t_), np.zeros(nc), -np.cos(t_)], 1); O = np.tile([c0[0], y, c0[1]], (nc, 1)) + D * .6; i, _, d = bv.ray(O, -D, tmax=.58); EN[k] = np.where(i >= 0, .6 - d, 0)
    EN = np.maximum.accumulate(EN, 0); from scipy.ndimage import gaussian_filter1d as gf, maximum_filter1d
    EN = gf(maximum_filter1d(EN, 5, axis=1), 2.2 * nc / 96, axis=1, mode='nearest'); EN = np.maximum.accumulate(gf(EN, 1.5, axis=0, mode='nearest'), 0); 
    for j, y in enumerate(ys): k = np.interp(-y, -fine, np.arange(len(fine))); a = int(min(k, len(fine) - 2)); f = min(k - a, 1); R[j] = EN[a] * (1 - f) + EN[a + 1] * f + .011
    drop = ss(1.34, hem, ys)[:, None]; fold = np.sin(u * 17 + .9 * np.sin(u * 5.3 + 1)) * .6 + np.sin(u * 29 + 2 + 1.5 * np.sin(u * 3.1)) * .3; fold = fold[None] * (1 + .35 * np.sin(ys[:, None] * 4 + u[None] * 3)); R = R + .055 * ss(1.25, hem, ys)[:, None] + fold * .030 * drop ** .8 + np.abs(u[None]) ** 6 * .0
    P = np.stack([c0[0] + np.sin(th) * R, np.repeat(ys[:, None], nc, 1), c0[1] - np.cos(th) * R], 2); P[:, :, 1] += .012 * np.sin(u * 7 + 1)[None] * ss(.6, hem, ys)[:, None]; P = P.reshape(-1, 3); a = np.arange(nr * nc).reshape(nr, nc); A, B, C_, D_ = a[:-1, :-1].ravel(), a[:-1, 1:].ravel(), a[1:, :-1].ravel(), a[1:, 1:].ravel(); F = np.concatenate([np.stack([A, B, C_], 1), np.stack([B, D_, C_], 1)]); N = vnormals(P, F)
    if (N * (P - [0, 0, 0]) * [1, 0, 1]).sum(1).mean() < 0: F = F[:, ::-1]; N = -N
    x, y = P[:, 0], P[:, 1]; a_ = ss(1.40, 1.24, y); b = ss(1.10, .84, y); c = ss(.74, .46, y); sh = ss(.05, .19, np.abs(x)) * ss(1.18, 1.34, y); L = x > 0; w = np.zeros((len(P), len(BONES)))
    for n, v in (('chest', (1 - a_) * (1 - .7 * sh)), ('clavL', (1 - a_) * sh * .45 * L), ('clavR', (1 - a_) * sh * .45 * ~L), ('shlL', (1 - a_) * sh * .25 * L), ('shlR', (1 - a_) * sh * .25 * ~L), ('cloak1', a_ * (1 - b)), ('cloak2', b * (1 - c)), ('cloak3', c)): w[:, BI[n]] = v
    wi, ww = pack_w(w / w.sum(1, keepdims=True)); uv = np.stack([np.tile((u + 1) / 2, nr), np.repeat((top - ys) / (top - hem), nc)], 1) * .996 + .002; return dict(V=P, N=N, UV=uv, T=F, wi=wi, ww=ww, mat=np.zeros((len(P), 4), np.uint8))
def cloak_maps(name, webp, S=1024):
    """blood-red wool, sun-bleached on the folds, muddied hem, dull gold braid along the edges"""
    v, u = np.mgrid[0:S, 0:S] / S; n = value_noise(S, S, 7, 5, 1, 5); m = value_noise(S, S, 60, 60, 2, 3); base = np.array([.40, .045, .050]) * (.72 + .45 * n + .18 * (m - .5))[..., None]; mud = ss(.80, 1.02, v + (n - .5) * .35)[..., None]; col = base * (1 - .75 * mud) + np.array([.20, .145, .10]) * .75 * mud; e = np.minimum(u, 1 - u) * 1.55; edge = ss(.030, .027, e) * ss(.008, .011, e); tw = .5 + .5 * np.sin((v * 1.15 * 420 + np.where(u > .5, 1, -1) * e * 900)); gold = np.array([.55, .38, .15]) * (.55 + .6 * tw)[..., None]; col = col * (1 - edge[..., None]) + gold * edge[..., None]
    wv = np.sin(u * S * np.pi / 2.0) * np.sin(v * S * np.pi / 2.0); H = wv * .00006 + (m - .5) * .0005 + edge * (.0009 + .0006 * tw); nr = n_from_h(H, 1.55 / S, 1.15 / S); webp(name + '_c_col.webp', col, 88); webp(name + '_c_nrm.webp', nr * .5 + .5, 84); webp(name + '_c_orm.webp', np.stack([np.ones_like(u), .88 - .42 * edge, edge * .8], -1), 80, 512)
