"""Texture work on the scans: chart-edge halos, hair and skin masks, detail relief."""
from hero_lib import *
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom, map_coordinates, binary_erosion
def coverage(UV, T, S): i, b, z = raster(np.c_[UV * S, np.zeros(len(UV))], T, S, S); return i, b
def deseam(g, px=1.6):
    """texels at chart borders are blends with the background: they print light or dark lines along every seam. Replace them by the nearest clean texel of their own chart"""
    S = g['col'].shape[0]; i, _ = coverage(g['UV'], g['T'], S); d = distance_transform_edt(i >= 0); ok = d > px; thin = (i >= 0) & ~ok
    _, (y, x) = distance_transform_edt(~ok, return_indices=True); near = np.hypot(y - np.arange(S)[:, None], x - np.arange(S)[None]) < 8; far = (i < 0); use = ~ok & (near | far)
    for k in ('col', 'nrm', 'mr'):
        if g[k].shape[0] == S: g[k] = np.where(use[..., None], g[k][y, x], g[k])
    return g
def sample(im, uv): return bil(im, uv[:, 0] * im.shape[1], uv[:, 1] * im.shape[0])
def value_noise(h, w, fy, fx, seed=0, octs=3):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1; t = 0
    for k in range(octs):
        n = (max(2, int(fy * 2 ** k)) + 3, max(2, int(fx * 2 ** k)) + 3); g = r.random(n).astype(np.float32); y = np.linspace(1, n[0] - 2.001, h); x = np.linspace(1, n[1] - 2.001, w); o += a * map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3, mode='nearest'); t += a; a *= .5
    return o / t
def strands(h, w, seed, len_=70, wid=1.1, dirx=None, diry=None):
    """line-integral noise: fine hair along a direction field (pixels). dirx, diry: unit field or None = straight down. -> mean 0, std 1"""
    r = np.random.default_rng(seed); n = gaussian_filter(r.standard_normal((h, w)).astype(np.float32), wid * .5); dirx = np.zeros((h, w), np.float32) if dirx is None else dirx; diry = np.ones((h, w), np.float32) if diry is None else diry; Y, X = np.mgrid[0:h, 0:w].astype(np.float32); o = n.copy(); c = 1
    for sg in (1, -1):
        y, x = Y.copy(), X.copy()
        for k in range(len_ // 4):
            yi = y.astype(int).clip(0, h - 1); xi = x.astype(int).clip(0, w - 1); y += sg * 2 * diry[yi, xi]; x += sg * 2 * dirx[yi, xi]; o += map_coordinates(n, [y, x], order=1, mode='nearest'); c += 1
    o -= o.mean(); return o / o.std()
def sat(c): m = c.max(-1); return (m - c.min(-1)) / np.maximum(m, 1e-3)
def n_from_h(H, mu, mv, k=1.):
    """tangent normal (glTF: green up, v runs down) from heights in metres; mu, mv metres per texel"""
    dv, du = np.gradient(H); nx = -du / mu * k; ny = dv / mv * k; n = np.stack([nx, ny, np.ones_like(nx)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def add_n(a, b):
    """whiteout blend of two tangent normals"""
    n = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
LUM = np.array([.299, .587, .114])
def heal(col, suv, m, lam=2e-5, thr=.006):
    """the scan's charts meet with a step in colour. Gradients across such a meeting are dropped and the picture is put together again from the rest (screened Poisson, exact with a cosine transform)"""
    from scipy.fft import dctn, idctn
    H, W = m.shape; L = np.log(np.clip(col, .004, 1)); gy = np.diff(L, axis=0); gx = np.diff(L, axis=1); jy = (np.abs(np.diff(suv, axis=0)).max(-1) > thr) | ~(m[1:] & m[:-1]); jx = (np.abs(np.diff(suv, axis=1)).max(-1) > thr) | ~(m[:, 1:] & m[:, :-1])
    jy[:-1] |= jy[1:]; jy[1:] |= jy[:-1]; jx[:, :-1] |= jx[:, 1:]; jx[:, 1:] |= jx[:, :-1]; gy[jy] = 0; gx[jx] = 0
    dv = np.zeros_like(L); dv[:-1] += gy; dv[1:] -= gy; dv[:, :-1] += gx; dv[:, 1:] -= gx; e = (2 * np.cos(np.pi * np.arange(H) / H) - 2)[:, None] + (2 * np.cos(np.pi * np.arange(W) / W) - 2)[None]; o = np.empty_like(L)
    for c in range(3): o[..., c] = idctn(dctn(dv[..., c] - lam * L[..., c], norm='ortho') / (e - lam), norm='ortho')
    return np.exp(o).clip(0, 1)
def skinness(col, fc):
    """1 on skin, 0 on hair, from colour. fc['hue']: 'grey' = pale or grey hair, 'dark' = dark hair"""
    b = gaussian_filter(col, (5, 5, 0)); s = sat(b); l = b @ LUM; s_ = fc.get('hairsat', (.30, .42)); k = ss(*s_, s)
    if fc.get('hair') == 'dark': k = ss(*fc.get('hairlum', (.16, .30)), l)
    return k
def face_maps(f, C):
    """-> col, nrm (glTF tangent space), orm (R spare 1, G rough, B metal), mask(skin)"""
    fc = C['face']; S = f['m'].shape[0]; m = f['m']; pos = f['pos']; mu = np.median(np.linalg.norm(np.diff(pos, axis=1), axis=2)[m[:, 1:]]); mv = np.median(np.linalg.norm(np.diff(pos, axis=0), axis=2)[m[1:]]); print('face map mm/texel', mu * 1e3, mv * 1e3)
    col = heal(f['col'], f['suv'], m); pu = gaussian_filter((f['push'] > .5).astype(np.float32), 3)[..., None]; col = col * (1 - pu) + gaussian_filter(col, (9, 9, 0)) * pu
    sk = skinness(col, fc); x, y, z = np.moveaxis(pos, -1, 0); mid = fc['mid']; X = x - mid; my = fc['mouth'][2][1]; brow = np.exp(-((y - fc['brow'] - .0005) / .006) ** 2) * ss(.075, .06, np.abs(X)) * ss(.008, .014, np.abs(X)); lips = ss(.029, .024, np.abs(X)) * ss(fc['lip'][1] - .004, fc['lip'][1] - .0015, y) * ss(fc['lip'][0] + .003, fc['lip'][0], y)
    nose = ss(.03, .02, np.abs(X)) * ss(fc['sub'][1] - .002, fc['sub'][1] + .003, y); eyes = np.zeros_like(x)
    for s in 'LR': e = np.array(fc['eye' + s]).mean(0); eyes = np.maximum(eyes, ss(1.3, .8, ((x - e[0]) / .019) ** 2 + ((y - e[1]) / .010) ** 2))
    cheek = ss(0, .006, y - (my + fc.get('cheek', .019) + np.abs(X) * .38)) * ss(fc.get('burn', .064), fc.get('burn', .064) - .006, np.abs(X)) * ss(fc['fore'] + .002, fc['fore'] - .006, y) * ss(.5, .2, brow); sk = np.maximum(sk, cheek); sk = np.maximum(sk, np.maximum(np.maximum(lips, eyes), np.maximum(nose, ss(.55, .2, brow) * ss(fc['sub'][1] + .004, fc['sub'][1] + .012, y) * ss(.066, .058, np.abs(X)) * ss(fc['fore'] + .002, fc['fore'] - .006, y)))); hair = ss(.25, .8, 1 - sk)
    # hair runs down and outward on beard, sideways on the brows
    dx = np.clip(X / .07, -1, 1) * .35 + brow * np.sign(X) * 2.5; dx += np.sign(X) * ss(.02, 0, np.abs(y - my - .012)) * ss(.04, .005, np.abs(X)) * 1.2; dy = np.ones_like(dx); dy = np.where(brow > .3, -.35, dy); l = np.hypot(dx, dy); st = strands(S, S, 3, 90, 1.5, (dx / l).astype(np.float32), (dy / l).astype(np.float32)); s2 = strands(S, S, 4, 60, 3., (dx / l + .15).astype(np.float32), (dy / l).astype(np.float32)); st = .65 * st + .5 * s2
    L = col @ LUM; hp = (L - gaussian_filter(L, 9)) * (1 - gaussian_filter((~m).astype(np.float32), 6)); n1 = value_noise(S, S, 420, 420, 5, 2); n2 = value_noise(S, S, 190, 190, 6, 2); pores = -np.clip(.47 - n1, 0, 1) * 1.2 - np.clip(.45 - n2, 0, 1) * .9; pk = (.55 + .8 * np.maximum(nose, ss(.055, .03, np.hypot(X, (y - fc['sub'][1] - .012) * 1.1)))) * (1 - .75 * eyes) * (1 - .6 * lips)
    lipw = strands(S, S, 9, 30, 2.5) * lips; H = sk * (pores * .00010 * pk + hp * .0003 * (1 - .5 * eyes) + lipw * .00002) + hair * (st * .00005 + hp * .0008); nr = n_from_h(H, mu, mv)
    col = col * (1 + (hair * np.clip(st, -2, 2.5) * fc.get('strand', .13) + sk * pores * .22 * pk)[..., None]); rough = np.clip(.56 - .07 * nose - .10 * lips - pores * .10 - .05 * eyes, .3, 1) * sk + (.62 - .05 * st) * hair
    # lid margins: lash line above, wet pink rim below
    for s in 'LR':
        from scipy.spatial import cKDTree
        from hero_face import smooth
        e = smooth(fc['eye' + s], 24); c = e.mean(0); k = np.hypot(x - c[0], (y - c[1]) * 1.3) < .028; k &= z > .03; d, j = cKDTree(e).query(np.stack([x[k], y[k]], 1)); up = e[j, 1] > c[1] + .0002; ins = ((x[k] - c[0]) ** 2 + (y[k] - c[1]) ** 2 < ((e[j] - c) ** 2).sum(1)); d = np.where(ins, 0, d); lash = np.where(up, ss(.0010, .0002, d) * .62, ss(.0007, .0001, d) * .25) * ss(.0, .004, x[k] * 0 + .004); cc = col[k]; col[k] = cc * (1 - lash[:, None]) + np.array(fc.get('lash', [.10, .07, .055])) * lash[:, None]
    # parked flesh and teeth
    def blot(px, py, c, r_): yy, xx = np.mgrid[py - 14:py + 14, px - 14:px + 14]; col[yy, xx] = c; rough[yy, xx] = r_; nr[yy, xx] = [0, 0, 1]
    blot(14, 14, [.30, .11, .095], .6); blot(46, 14, fc.get('tooth', [.56, .49, .37]), .42); orm = np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1); return col.clip(0, 1), nr * .5 + .5, orm, sk
def source(name, C, fresh=False):
    """the scan with its picture put in order: seams closed, blemishes painted out, baked studio light taken off. Cached between stages"""
    from hero_rig import normalise
    g = glb(HERO + name + '_src.glb'); fn = TMP + name + '_src.npz'; V, _, _, _ = normalise(g, C); T = g['T']; first, inv = weld(V, 2e-5)
    if not fresh and os.path.exists(fn): z = np.load(fn); g['col'] = z['col'].astype(np.float32) / 65535; g['nrm'] = z['nrm'].astype(np.float32) / 255; g['mr'] = z['mr'].astype(np.float32) / 255; return g, V
    deseam(g); R = g['col'].shape[0]; im, m, _ = baker(g, R); pos = im(V); col = g['col'] = g['col'].astype(np.float32).copy()
    for p in C.get('paint', []): col = p(col, pos)
    if C.get('even'):
        E = C['even']; U = V[first]; F = inv[T]; S_ = smoother(F, len(U)); c = sample(gaussian_filter(col, (3 * R / 2048,) * 2 + (0,)), g['UV'][first]); nv = np.zeros(len(U)); 
        cc = np.zeros((len(U), 3)); np.add.at(cc, inv, sample(gaussian_filter(col, (3 * R / 2048,) * 2 + (0,)), g['UV'])); n_ = np.bincount(inv, minlength=len(U)); c = cc / n_[:, None]; from scipy.spatial import cKDTree
        mid = C['face']['mid']; G = np.ones((len(U), 3)); kd_ = cKDTree(U); _, mi = kd_.query(U * [-1, 1, 1] + [2 * mid, 0, 0])
        for e in E: # {w: (U, c, mx, sat) -> weight, it: smoothing steps, k: flattening towards the median, sym: 1 = light comes from nowhere (left and right agree)}
            w = e['w'](U, c, c.max(1), sat(c)).astype(float)
            for _ in range(4): w = .5 * w + .5 * (S_ @ w)
            l = np.log(np.clip(c, .012, 1)); a = l * w[:, None] + 1e-9; d = w + 1e-9
            for _ in range(e.get('it', 5)): a = .5 * a + .5 * (S_ @ a); d = .5 * d + .5 * (S_ @ d)
            low = np.where((d > .02)[:, None], a / np.maximum(d, 1e-9)[:, None], l); mr_ = low[mi]; lum = low @ LUM; lm = mr_ @ LUM; on = w > .5; Bq = np.quantile(lum[on], e.get('lit', .68)); st_ = sat(np.exp(low)); sc = lambda v, s: np.minimum(v, Bq) - 2.5 * np.maximum(v - Bq - .18, 0) - e.get('pale', 3.) * np.maximum(.30 - s, 0) * ss(Bq - .5, Bq - .1, v) # the side the studio lamp lit is right; the white edge its rim light drew is not
            q = 1 / (1 + np.exp((sc(lm, st_[mi]) - sc(lum, st_)) * 3.2)); q = np.where(w[mi] > .1, q, 1); t = low * q[:, None] + mr_ * (1 - q)[:, None]; n1 = np.exp(-np.abs(lum[on] - Bq) / .12); med = (low[on] * n1[:, None]).sum(0) / n1.sum(); dv = med - t; t = t + dv * e.get('k', .3) * np.clip(np.abs(dv) / .25, 0, 1); gn = np.exp(np.clip(t - low, -1.0, 1.5))
            for _ in range(3): gn = .5 * gn + .5 * (S_ @ gn)
            G *= 1 + (gn - 1) * w[:, None]; print('even: %d verts, gain %.2f..%.2f' % (on.sum(), *np.quantile(G[on] @ LUM, [.02, .98])))
        col = (col * im(G[inv])).clip(0, 1)
        for e in [e for i_, e in enumerate(E) if e.get('calm', i_ == 0)]:
            W = im((e['w'](U, c, c.max(1), sat(c)).astype(float))[inv]) # what is left of the lamp's edge and shine on the face, pixel by pixel: pressed down to the skin round it, and given its colour back
            cv = np.clip(c * G, 0, 1); lv = np.log(np.maximum(cv @ LUM, .01)); sv = sat(cv)
            for _ in range(3): lv = .5 * lv + .5 * (S_ @ lv); sv = .5 * sv + .5 * (S_ @ sv)
            sw = ss(.22, .36, sv) * ss(-3., -2.3, lv) * np.clip(e['w'](U, c, c.max(1), sat(c)), 0, 1); wa_, wd_ = lv * sw, sw + 1e-6 # the skin's tone over some centimetres: strips brighter than that (along hair and hat) are the lamp's rim
            for _ in range(30): wa_ = .5 * wa_ + .5 * (S_ @ wa_); wd_ = .5 * wd_ + .5 * (S_ @ wd_)
            wide = np.where(wd_ > .02, wa_ / np.maximum(wd_, 1e-6), lv)
            L = np.log(np.maximum(col @ LUM, .01)); on = (W > .5) & m; lo = np.quantile(L[on], .62); big = im(lv[inv]); skin = ss(.30, .46, im(sv[inv])); base = np.median(col[on & (np.abs(L - lo) < .2)], 0); base = base / (base @ LUM)
            ex = np.maximum(big - lo - .10, 0); ex2 = np.maximum(L - big - .22, 0); ex3 = np.maximum(big - np.maximum(ex, 0) * .9 - im(wide[inv]) - .12, 0); L2 = L - W * (ex * .9 + ex2 * .85 + ex3 * .85); st2 = gaussian_filter(sat(col), 1.5); pull = (W * np.maximum(ss(.56, .74, st2) * ss(-2.9, -2.2, L) * .9, np.maximum(ss(.05, .35, ex), ss(lo - .55, lo - .2, big) * (1 - skin) * .8)))[..., None] * .8
            col = col * np.exp(L2 - L)[..., None] * (1 - pull) + pull * base * np.exp(L2)[..., None]; col = (col * (1 + W[..., None] * (e.get('gain', 1.) - 1))).clip(0, 1).astype(np.float32)
    g['col'] = col; np.savez(fn, col=(col.clip(0, 1) * 65535).astype(np.uint16), nrm=(g['nrm'] * 255).round().astype(np.uint8), mr=(g['mr'] * 255).round().astype(np.uint8)); return g, V
def baker(g, R):
    """-> im(per vertex values) = R x R picture in the scan's own layout"""
    ID, B, _ = raster(np.c_[g['UV'] * R, np.zeros(len(g['UV']))], g['T'], R, R); m = ID >= 0; t = g['T'][ID[m]]; w = np.c_[1 - B[m].sum(1), B[m]]; _, (yy, xx) = distance_transform_edt(~m, return_indices=True)
    def im(v): o = np.zeros((R, R) + v.shape[1:], np.float32); o[m] = np.einsum('kb,kb...->k...', w, v[t]); return o[yy, xx]
    return im, m, (yy, xx)
def retone(box, to, keep=1., soft=.004, sigma=10):
    """paint: inside box ((x0,x1),(y0,y1),(z0,z1)) replace the tone with `to`, keep the fine grain"""
    def f(col, pos):
        w = np.ones(pos.shape[:2], np.float32)
        for i, (a, b) in enumerate(box): w *= ss(a - soft, a + soft, pos[..., i]) * ss(b + soft, b - soft, pos[..., i])
        L = col @ LUM; lo = gaussian_filter(L, sigma); g_ = np.clip(L / np.maximum(lo, .02), .6, 1.5) ** keep; return col * (1 - w[..., None]) + np.array(to, np.float32) * (g_ * w)[..., None]
    return f
