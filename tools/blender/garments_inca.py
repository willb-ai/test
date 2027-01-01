"""Andean dress: everything woven, feathered and hammered that Tawantinsuyu wears. Cloth is really draped (drape.py), not modelled: tunics, mantles, gowns are flat woven panels dropped on the body.
Run: <bpy python> tools/blender/garments_inca.py [name ...]   -> game/assets/people/g_<name>.hmz. Designs and ready outfits: js/chars/body/patterns_inca.js. Library: glib.py, docs/CHARACTERS.md"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from garments_base import *; from drape import *
G = {}
def garment(**kw):
    def deco(f): G[f.__name__] = (f, kw); return f
    return deco
MEMO = {}
def once(key, f):
    if key not in MEMO: MEMO[key] = f()
    return MEMO[key]
STR = [1, 2, 4]
# ------------------------------------------------------------------ helpers
def cols(**k): return [{'name': n, 'fabric': v[1], 'color': v[0], **({'main': True} if i == 0 else {}), **({'pattern': v[2]} if len(v) > 2 else {})} for i, (n, v) in enumerate(k.items())]
def tube(line, r, nu=6, flat=1., cap=False):
    """a round cord along points line (n,3); r radius or one per point"""
    line = np.asarray(line, float); t = unit(np.gradient(line, axis=0)); up = np.array([0, 0, 1.]) if abs(t[0, 2]) < .8 else np.array([0, 1., 0]); n = unit(np.cross(t, up)); b = np.cross(t, n); a = np.arange(nu) / nu * 2 * PI; r = np.broadcast_to(np.asarray(r, float), (len(line),)); return loft(line[:, None] + (n[:, None] * np.cos(a)[None, :, None] * flat + b[:, None] * np.sin(a)[None, :, None]) * r[:, None, None])
def hoop(R, r, nu=6):
    """a cord closed on itself along the ring R (n,3)"""
    n = len(R); t = unit(np.roll(R, -1, 0) - np.roll(R, 1, 0)); c = R.mean(0); o = unit(R - c); o = unit(o - t * (o * t).sum(1, keepdims=True)); b = np.cross(t, o); a = np.arange(nu) / nu * 2 * PI; P = R[:, None] + (o[:, None] * np.cos(a)[None, :, None] + b[:, None] * np.sin(a)[None, :, None]) * r; m = loft(np.concatenate([P, P[:1]], 0)); m.UV = np.stack([m.UV[..., 0], m.UV[..., 1]], -1); return m
def feather(base, dirn, side, L_, w, segs, curl=.25, cup=.25, tip=.35, seed=0):
    """one big feather: quill, two vanes cupped along it, edge nicked where the barbs part. Returns (light part, dark tip part): uv runs along the barbs, for fabric 'hair'"""
    d, sd = unit(np.asarray(dirn, float)), unit(np.asarray(side, float)); sd = unit(sd - d * (sd @ d)); nn = np.cross(sd, d); r = np.random.default_rng(seed); t = np.linspace(0, 1, segs + 1); mid = np.asarray(base, float) + np.outer(t * L_, d) - np.outer(curl * L_ * t ** 2, nn); prof = w * np.clip(np.sin(np.clip(t * 1.02 + .10, 0, 1) ** .8 * PI), 0, 1) ** .42 * ss(-.02, .16, t); nick = 1 - (.10 * r.random(segs + 1)) * (t > .2); out = []
    rows = [mid - np.outer(prof * nick, sd) + np.outer(prof * cup, nn) - np.outer(prof * .30, -d), mid - np.outer(prof * .5, sd) + np.outer(prof * cup * .3, nn) - np.outer(prof * .15, -d), mid, mid + np.outer(prof * .5, sd) + np.outer(prof * cup * .3, nn) - np.outer(prof * .15, -d), mid + np.outer(prof * nick[::-1], sd) + np.outer(prof * cup, nn) - np.outer(prof * .30, -d)]
    k = max(1, int(round(segs * (1 - tip))))
    for a, b in ((0, k), (k, segs)) if tip else ((0, segs),):
        m = loft(np.stack([q[a:b + 1] for q in rows], 1), closed=False); q = m.P.reshape(b - a + 1, 5, 3); s_ = np.repeat(t[a:b + 1, None] * L_, 5, 1).ravel(); x_ = np.abs(np.array([-1, -.5, 0, .5, 1]))[None] * prof[a:b + 1, None]; x_ = x_.ravel(); m.UV = np.stack([(s_ - .3 * x_)[m.T] * 1.6, x_[m.T] * 1.6], -1); out.append(m)
    return out
def rigid(ms, *w):
    for m in ms: m.wfn = rigid_w(*w)
    return ms
def rivet(ms, c, sel=None):
    """hard pieces move with one point of the body, so no face or figure can crumple them"""
    idx = None if sel is None else np.where(sel)[0]; T = B.T if sel is None else B.T[sel[B.T].all(1)]; t, w, _ = closest_bary(np.asarray(c, float)[None], B.X, T)
    for m in ms: m.ids = np.repeat(t, len(m.P), 0); m.bw = np.repeat(w, len(m.P), 0)
    return ms
def span(X, lo=.98, half=.085, k=.85):
    """a hanging skirt bridges the gap between the thighs instead of sinking into it"""
    X = X.copy(); y_ = X[:, 1]
    for f in (1, -1):
        sd = (X[:, 2] - .01) * f > 0
        for h in np.arange(.05, lo, .02):
            b = sd & (np.abs(y_ - h) <= .0101); ax = np.abs(X[:, 0]); e = b & (ax > half * .8) & (ax < half * 1.3); i = np.where(b & (ax < half))[0]
            if not len(i) or not e.any(): continue
            L_, R_ = [(X[e & (X[:, 0] * q > 0), 2] * f) for q in (-1, 1)]
            if not len(L_) or not len(R_): continue
            u = (X[i, 0] / half + 1) / 2; t = np.median(L_) * (1 - u) + np.median(R_) * u + .010 * (1 - (2 * u - 1) ** 2); z_ = X[i, 2] * f; X[i, 2] = f * (z_ + np.maximum(t - z_, 0) * k * ss(lo, lo - .14, h) * (.75 + .25 * np.cos(X[i, 0] * 70)))
    return X
def outline(pts, p, t, e1, nu, ease=.006, slab=.015):
    """taut outline of a cloud of points (cloth over body) in the plane through p with normal t"""
    p = np.asarray(p, float); t = unit(np.asarray(t, float)); e1 = np.asarray(e1, float); e1 = unit(e1 - t * (e1 @ t)); e2 = np.cross(t, e1); d = pts - p; m = np.abs(d @ t) < slab; q = hull_radial(np.stack([d[m] @ e1, d[m] @ e2], 1), nu, ease); return p + np.outer(q[:, 0], e1) + np.outer(q[:, 1], e2)
def dressed(*cl): trunk = posed(B.X, B.W, STAND)[B.skin & (ARMS < .2) & (HEADW < .3)]; return np.vstack([trunk] + [c.X for c in cl])
def strap(pts, p, t, e1, nu, w, ease=.007):   # a woven band laid taut round the dressed body
    t = unit(np.asarray(t, float)); R = np.array([outline(pts, np.asarray(p) + t * o, t, e1, nu, ease - (.003 if abs(o) > w * .4 else 0)) for o in (-w / 2, -w / 2 + .002, 0, w / 2 - .002, w / 2)]); m = loft(R, flip=True); m.pattern(0, .36, m.UV[..., 1].min(), m.UV[..., 1].max()); m.PU = m.PU % 1.0001; return m
_TR = {}
def onto(key, cl, P, D, lift=0.):
    """throws points onto the dressed body: (hit points + lift, normals)"""
    if key not in _TR:
        V, T = [posed(B.X, B.W, STAND)], [B.T]; o = B.n
        for c in cl: u, F = c.solid(); F = np.array(F); V.append(c.X[u]); T.append(np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) + o); o += len(u)
        _TR[key] = bvh(np.vstack(V), np.vstack(T))
    out, N = [], []
    for p, d in zip(np.asarray(P, float), np.broadcast_to(np.asarray(D, float), np.shape(P))):
        h = _TR[key].ray_cast(Vector(p), Vector(d), 1.5)
        if h[0] is None: out.append(p); N.append(-d)
        else: n = np.array(h[1]); n = n if n @ d < 0 else -n; out.append(np.array(h[0]) + n * lift); N.append(n)
    return np.array(out), np.array(N)
def boss(c, n, up, prof, nu, squash=1., square=False):
    """a turned or cut ornament on a surface: profile [(radius, height)] from the middle outward"""
    n = unit(np.asarray(n, float)); up = np.asarray(up, float); u = unit(up - n * (up @ n)); r = np.cross(u, n); a = np.arange(nu) / nu * 2 * PI + (PI / 4 if square else 0); return loft(np.array([c + n * h + (np.outer(np.cos(a), u) * squash + np.outer(np.sin(a), r)) * rr for rr, h in prof]), flip=True)
# ================================================================== tunics
# The cloth is a grid of cells of 2.1 cm; designs are laid on cells, as a weaver counts threads, so their edges are exact. Slots: cloth, yoke (stepped V), belt (two rows of squares at the waist), hem.
CELL = .0211
def unku_cloth(width, drop_, bend=.06, cinch=None, **k):
    def f():
        c = sack(width, drop_, h=CELL, **k)
        if cinch: c.cinch = cinch
        return c.sim(170, bend=bend, fold=.004, fric=.25).smooth(3).weights(skirt=(1.0, .74), sm=12)
    return once(('unku', width, drop_, bend, cinch), f)
def face_uv(m, width): w2 = np.where(m.UV[..., 1].mean(1, keepdims=True) > 0, -m.UV[..., 0], m.UV[..., 0]) + width / 2; return w2, np.abs(m.UV[..., 1])   # across (as seen from outside) and down from the shoulder, metres
_BODY = {}
def neckline(X):
    """the slit for the head falls open: cloth standing up the neck sinks and lies in a soft roll round its base, lower in front"""
    X = X.copy(); pb = posed(B.X, B.W, STAND); t = _BODY.setdefault('b', bvh(pb, B.T)); f = ss(-.02, .07, X[:, 2]); ax = np.abs(X[:, 0]); lim = (1.462 - .02 * f) * (1 - f) + f * (1.392 + .62 * np.minimum(ax, .09)); e = X[:, 1] - lim
    for i in np.where((e > 0) & (ax < .115))[0]:
        y_ = lim[i] + .10 * e[i]; d = unit(np.array([X[i, 0], 0, X[i, 2] - .005])); h = t.ray_cast(Vector(np.array([0, y_, .005]) + d * .4), Vector(-d), .5); q = np.array([X[i, 0], y_, X[i, 2]])
        if h[0] is not None: q = np.array(h[0]) + d * (.007 + .03 * min(e[i], .12)); q[1] = y_
        X[i] = q
    return X
def unku_mesh(L, c, width, drop_, design=None, sheet=()):
    """design(ix, iy, nx, ny) -> slot per cell. sheet: slots whose pattern is the sheet of 9 x 9 squares of two cells; the others take the whole face of the cloth"""
    X0 = c.X; c.X = span(neckline(X0)); m = c.mesh(STR[L]); c.X = X0; X, Y = face_uv(m, width); nx, ny = int(round(width / CELL)), int(round(drop_ / CELL)); ix, iy = X.mean(1) / width * nx, Y.mean(1) / drop_ * ny; s = np.zeros(len(m.T), int) if design is None else design(ix, iy, nx, ny); m.PU = np.stack([X / width, 1 - Y / drop_], -1)
    t = np.isin(s, sheet); w = 18.; gx, gy = X / width * nx / w, Y / drop_ * ny / w; bx, by = np.floor(gx.mean(1, keepdims=True)), np.floor(gy.mean(1, keepdims=True)); fx, fy = gx - bx, gy - by; fx = np.where(by % 2 == 1, 1 - fx, fx); m.PU[t] = np.stack([fx, 1 - fy], -1)[t]; m.rim(.0045); n = len(s); e = len(m.T) - n; s = np.r_[s, np.tile(s[m._bi % n], e // len(m._bi))]
    if L == 0: q = m.P[m.P[:, 1] < m.P[:, 1].min() + .12]; a = np.arctan2(q[:, 0], q[:, 2]) // .4; print('  hem from %.3f to %.3f' % (min(q[a == k, 1].min() for k in np.unique(a)), max(q[a == k, 1].min() for k in np.unique(a))))
    o = []   # one mesh per slot, sharing positions so normals still weld
    for k in np.unique(s): q = m.copy(); q.T, q.UV, q.PU = m.T[s == k], m.UV[s == k], m.PU[s == k]; q.slot = int(k); u, inv = np.unique(q.T, return_inverse=True); q.P, q.ids, q.bw, q.T = q.P[u], q.ids[u], q.bw[u], inv.reshape(-1, 3); o.append(q)
    return o
def vee(ix, iy, nx, h): return iy < h - np.floor(np.abs(ix - nx / 2) / 2) * 2   # a yoke stepped two cells at a time
def lord(ix, iy, nx, ny): s = np.zeros(len(ix), int); s[vee(ix, iy, nx, 16)] = 1; s[(iy > 21.9) & (iy < 26.1)] = 2; s[iy > ny - 2] = 3; return s
LEGS_IN = lambda lo: (y > lo) & (y < 1.02) & (ARMS < .25)   # legs inside a skirt: always removed. The ray test fails there, because the legs of the A-pose stand wider than the draped cloth
TUN = lambda hem: dict(layer=3, hide=.26, erode=1, hide_sel=(y > hem + .04) & (y < 1.40) & (ARMS < .25) & (HEADW < .3), force=LEGS_IN(hem + .04)); TUNIC = TUN(.56)   # everything a tunic covers is removed, so a striding thigh can never come through the cloth
def wool(c, yoke, belt='tocapu_sheet', hem='hem_zig'): return cols(cloth=(c, 'cumbi'), yoke=(yoke, 'cumbi'), belt=('#ffffff', 'cumbi', belt), hem=('#ffffff', 'cumbi', hem))
LORD = (36 * CELL, 44 * CELL)
@garment(slots=wool('#a3231f', '#1b1514'), **TUNIC)
def unku(L): return unku_mesh(L, unku_cloth(*LORD), *LORD, lord, (2,))                                     # a lord's tunic of qompi, to the knee
def sapa(ix, iy, nx, ny): s = np.zeros(len(ix), int); s[vee(ix, iy, nx, 18)] = 1; s[vee(ix, iy, nx, 14)] = 0; s[(iy >= 19) & (iy < 20)] = 1; s[(iy >= 20) & (iy < 28)] = 2; s[(iy >= 28) & (iy < 29)] = 1; s[iy > ny - 2] = 3; return s
@garment(slots=wool('#a3182a', '#e0a82c'), **TUNIC)
def unku_sapa(L): return unku_mesh(L, unku_cloth(*LORD), *LORD, sapa, (2,))                               # the Inca's own: a broad belt of four rows of squares, the stepped yoke drawn in outline
def checker(ix, iy, nx, ny): s = ((np.floor(ix / 4) + np.floor(iy / 4)) % 2).astype(int) * 4; s[vee(ix, iy, nx, 16)] = 1; return s
CHK = lambda a, b, y_: wool(a, y_)[:4] + [{'name': 'check', 'fabric': 'cumbi', 'color': b}]
@garment(slots=CHK('#e6dcc6', '#17141a', '#9e1b32'), **TUNIC)
def unku_checker(L): return unku_mesh(L, unku_cloth(*LORD), *LORD, checker)                               # the livery "like a chess board"
SHORT = (32 * CELL, 42 * CELL); CINCH = (1.03, .03, .70)
@garment(slots=wool('#7e1e24', '#1b1514', 'key'), **TUN(.625))
def unku_short(L): return unku_mesh(L, unku_cloth(*SHORT, bend=.09, cinch=CINCH), *SHORT, lambda ix, iy, nx, ny: np.where(iy > ny - 2, 3, np.where((iy > 23.9) & (iy < 28.1), 2, np.where(vee(ix, iy, nx, 12), 1, 0))), (2,))   # soldiers: belted, above the knee
@garment(slots=CHK('#e6dcc6', '#17141a', '#9e1b32'), **TUN(.625))
def unku_runner(L): return unku_mesh(L, unku_cloth(*SHORT, bend=.09, cinch=CINCH), *SHORT, checker)        # road sweepers and chasqui
PLAIN = (34 * CELL, 42 * CELL)
@garment(slots=cols(cloth=('#8a6a4a', 'wool')), **TUN(.604))
def unku_plain(L): return unku_mesh(L, unku_cloth(*PLAIN, bend=.10), *PLAIN)                               # awasqa, the common man's: coarser and stiffer
LONG = (38 * CELL, 56 * CELL)
@garment(slots=wool('#e4dbc6', '#c5922a'), **TUN(.26))
def unku_long(L): return unku_mesh(L, unku_cloth(*LONG), *LONG, lambda ix, iy, nx, ny: np.where(iy > ny - 4, 2, np.where(vee(ix, iy, nx, 14), 1, 0)), (2,))   # priests: to the shin
# ================================================================== mantles. Slots: cloth, border
def mantle_cloth(key, under, bend=.05, **k): return once(('mantle', key, str(k)), lambda: mantle(**k).sim(210, arm=(ARM0, ARM0), over=under(), bend=bend, fold=.006, gap=.017, fric=.12).smooth(3))
def mantle_mesh(L, c, cloak=.9, rim=.005, edge=2, cell=.024):
    X = c.X; k = ss(1.36, 1.12, X[:, 1]) * cloak * (.45 + .55 * ss(.06, -.06, X[:, 2])); ua = B.W[:, [BI[b] for b in BONES if b[:-1] in ('upperArm', 'upSw', 'foreArm')]].sum(1) > .6; d = cKDTree(posed(B.X, B.W, STAND)[ua & B.skin]).query(X)[0]; k *= 1 - .6 * np.exp(-(d / .09) ** 2) * ss(.80, 1.0, X[:, 1]); c.weights(cloak=k, sm=25)
    if not hasattr(c, 'eased'): t = cKDTree(posed(B.X, B.W, STAND)[ua & B.skin]); e = ss(1.30, 1.18, X[:, 1]) * np.exp(-(d / .10) ** 2) * ss(.86, .98, X[:, 1]); q = posed(B.X, B.W, STAND)[ua & B.skin][t.query(X, k=12)[1]].mean(1); c.X = X + unit((X - q) * [1, 0, 1]) * (.030 * e)[:, None]; c.eased = 1   # room for the elbow
    m = c.mesh(STR[L]); u, v = c.uv[:, 0], c.uv[:, 1]; U, V = m.UV[..., 0].mean(1), m.UV[..., 1].mean(1); w = edge * cell; b = (np.abs(U) > u.max() - w) | (V < v.min() + w) | (V > v.max() - w * .5); m.pattern(u.min(), u.max(), v.min(), v.max()); m.rim(rim); n = len(b); b = np.r_[b, np.tile(b[m._bi % n], (len(m.T) - n) // len(m._bi))]; o = []
    for s, k_ in ((0, ~b), (1, b)): q = m.copy(); q.T, q.UV, q.PU = m.T[k_], m.UV[k_], m.PU[k_]; q.slot = s; uu, inv = np.unique(q.T, return_inverse=True); q.P, q.ids, q.bw, q.T = q.P[uu], q.ids[uu], q.bw[uu], inv.reshape(-1, 3); o.append(q)
    return o
def knot(c, slot=0, r=.016):   # the two corners tied: a small turban of cloth on the breast
    p = c.X[list(c.k)].mean(0) + [0, .004, .006]; o = [boss(p, [0, .15, 1], [0, 1, 0], [(0, r * .9), (r * .6, r * .75), (r, .2 * r), (r * .8, -.5 * r)], 10, squash=.8), ]; a = np.arange(12) / 12 * 2 * PI; o.append(hoop(np.stack([p[0] + np.cos(a) * r * .55, p[1] + np.sin(a) * r * .9, np.full(12, p[2] + r * .55)], 1), r * .3, 5)); [setattr(m, 'slot', slot) for m in o]; return rigid(o, ('chest', 1))
U_LORD = lambda: [unku_cloth(*LORD)]
YAC = dict(width=1.14, length=1.02, knot=.47, tie=(1.255, .178)); BAT = dict(width=1.44, length=1.26, h=.0255, knot=.36, r1=.34)
@garment(layer=7, slots=cols(cloth=('#6b2a5e', 'cumbi'), border=('#6b2a5e', 'cumbi')), hide=0)
def yacolla(L): c = mantle_cloth('lord', U_LORD, **YAC); return mantle_mesh(L, c) + knot(c)
@garment(layer=7, slots=cols(cloth=('#35261f', 'velvet'), border=('#35261f', 'velvet')), hide=0)
def cloak_bat(L): c = mantle_cloth('lord', U_LORD, bend=.03, **BAT); return mantle_mesh(L, c, cell=.0255) + knot(c, r=.014)   # the Inca's cloak of vampire bat hair, softer than silk
# ================================================================== women
def acsu_cloth(): return once('acsu', lambda: gown().sim(200, fold=.005, bend=.05).smooth(3).weights(skirt=(1.0, .74)))
@garment(layer=3, slots=cols(cloth=('#7a2f3a', 'cumbi'), hem=('#7a2f3a', 'cumbi')), hide=.26, erode=1, hide_sel=(y > .22) & (y < 1.36) & (ARMS < .25) & (HEADW < .3), force=LEGS_IN(.22))
def acsu(L):
    c = acsu_cloth(); X0 = c.X; c.X = span(X0, half=.10); m = c.mesh(STR[L]); c.X = X0; m.pattern(-c.per / 2, c.per / 2, .10, 1.5); vt = m.UV[..., 1].max(1); rows = np.unique(np.round(vt, 4)); h = vt < rows[np.argmin(np.abs(rows - .21))] + 1e-3; m.rim(.0045); n = len(h); h = np.r_[h, np.tile(h[m._bi % n], (len(m.T) - n) // len(m._bi))]; o = []
    for s, k_ in ((0, ~h), (1, h)): q = m.copy(); q.T, q.UV, q.PU = m.T[k_], m.UV[k_], m.PU[k_]; q.slot = s; uu, inv = np.unique(q.T, return_inverse=True); q.P, q.ids, q.bw, q.T = q.P[uu], q.ids[uu], q.bw[uu], inv.reshape(-1, 3); o.append(q)
    return o
@garment(layer=7, slots=cols(cloth=('#b5232e', 'cumbi'), border=('#b5232e', 'cumbi')), hide=0)
def lliclla(L): return mantle_mesh(L, mantle_cloth('acsu', lambda: [acsu_cloth()], width=1.05, length=.80, knot=.36), cloak=.6)
# ================================================================== on the head
def band_ring(nu, h, ease, tilt=.10, y0=1.650): return hull_slice([0, y0 + h, 0], [0, -1, tilt], [0, 0, -1], nu, ease, HEADW > .5, .016)
def cords(L, n=(4, 2), r=.0050, ease=.010, slots=(0, 0, 1, 0, 2), y0=1.652):
    """a cord wound many times round the head: two courses deep"""
    nu = [44, 24, 12][L]; o = []
    if L == 2: R = np.array([band_ring(nu, h, e, y0=y0) for h, e in ((.018, ease - .004), (.012, ease + .006), (-.012, ease + .006), (-.018, ease - .004))]); m = loft(R); m.slot = slots[0]; return rigid([m], ('head', 1))
    for c, k in enumerate(n if L == 0 else n[:1]):
        for i in range(k): h = (i - (k - 1) / 2) * r * 1.9; q = band_ring(nu, h, ease + c * r * 1.3, y0=y0); q = q + unit(q - q.mean(0)) * (.0007 * np.sin(np.arange(nu) * 1.7 + i * 2))[:, None]; m = hoop(q, r * (1 if L == 0 else 1.15), [6, 4][L]); m.slot = slots[(i + c) % len(slots)]; o.append(m)
    return rigid(o, ('head', 1))
def fringe(L, n=30, w=.048, drop_=.036, y0=1.647, slots=(3, 4), fan=.10):
    """the mascapaycha: a hand of scarlet tassels, each one through a little gold tube, level above the brows"""
    o = []; n = [n, 12, 5][L]; rows = [2, 1, 1][L]; r = np.random.default_rng(4)
    for q in range(rows):
        xs = (np.arange(n) + .5 * (q % 2) - (n - 1) / 2) / n * 2 * w; top = drop(np.stack([xs, np.full(n, y0), np.full(n, .4)], 1), lift=.017 + .004 * q); low = drop(np.stack([xs * (1 + fan), np.full(n, y0 - drop_), np.full(n, .4)], 1), lift=.007 + .0045 * q); rr = .00215 * 26 / n
        for i in range(n):
            a, b = top[i], low[i] + [0, .0022 * (r.random() - .5), 0]; m1 = a + (b - a) * .46
            g = tube([a, m1], rr * .9, [6, 4, 3][L]); g.slot = slots[1]; t = tube([a + (b - a) * .42, a + (b - a) * .62 + [0, 0, .0008], a + (b - a) * .9, b] if L < 2 else [m1, b], ([rr * .8, rr * 1.15, rr * 1.3, rr * .7] if L < 2 else rr * 1.1), [6, 4, 3][L]); t.slot = slots[0]; o += [g, t]
    bar = drop(np.stack([np.linspace(-w * 1.02, w * 1.02, 9), np.full(9, y0 + .002), np.full(9, .4)], 1), lift=.0195); m = tube(bar, .0030, 6); m.slot = slots[1]; o.append(m); return rigid(o, ('head', 1))
ROYAL = dict(cord=('#a81c28', 'plait'), cord2=('#d9a32a', 'plait'), cord3=('#1c2140', 'plait'), fringe=('#c4101c', 'fringe'), gold=('#e0b04a', 'gold'), feather=('#efe9dc', 'hair'), dark=('#1a1412', 'hair'))
HAT = dict(layer=8, hide=.035, erode=1, hat=True)
def korekenke(L, n=2, h=.15, w=.014, base=1.672, slots=(5, 6), spread=.13, tip=.42):
    o = []; c = drop([[0, base, .4]], lift=.018)[0]
    for i in range(n): a = (i - (n - 1) / 2) * spread * (2 if n == 2 else 1); f = feather(c + [a * .05, 0, 0], [np.sin(a), np.cos(a), -.10], [1, 0, 0], h * (1 - .08 * abs(a)), w, [12, 6, 2][L], curl=.10, seed=i, tip=tip if L < 2 else 0); [setattr(m, 'slot', s) for m, s in zip(f, slots)]; o += f
    return rigid(o, ('head', 1))
@garment(slots=cols(**ROYAL), **HAT)
def llautu_royal(L):   # the Sapa Inca: llautu of many cords, the scarlet fringe, a gold plume holder with two korekenke feathers
    c = drop([[0, 1.672, .4]], lift=.021)[0]; h = boss(c, [0, .15, 1], [0, 1, 0], [(0, .006), (.006, .0055), (.007, .003), (.0105, .003), (.012, .005), (.0135, .003), (.0135, -.004)], [18, 10, 5][L], squash=1.25); h.slot = 4; return cords(L, n=(6, 3)) + fringe(L) + rigid([h], ('head', 1)) + korekenke(L)
@garment(slots=cols(cord=('#6e1c28', 'plait'), cord2=('#c9a24a', 'plait'), cord3=('#1c2140', 'plait'), fringe=('#c4101c', 'fringe'), gold=('#d8ab4a', 'gold'), feather=('#efe9dc', 'hair'), dark=('#2a5a3a', 'hair')), **HAT)
def llautu_noble(L):   # an orejon: fewer turns, one gold plate, one feather
    c = drop([[0, 1.672, .4]], lift=.020)[0]; h = boss(c, [0, .15, 1], [0, 1, 0], [(0, .005), (.011, .004), (.012, .005), (.0145, .003), (.0145, -.004)], [16, 8, 4][L]); h.slot = 4; return cords(L, n=(3, 2)) + rigid([h], ('head', 1)) + korekenke(L, n=1, h=.10, w=.011)
@garment(slots=cols(cord=('#5a4632', 'plait'), cord2=('#8a2a26', 'plait'), cord3=('#d2c6aa', 'plait')), **HAT)
def llautu(L): return cords(L, n=(3, 1), r=.0048)   # the common man's: a sling or braid wound round the head
# ================================================================== gold
@garment(layer=4, slots=cols(gold=('#e2b64e', 'gold'), lobe=('#7c4a30', 'skin'), inlay=('#1d6f6a', 'gem')), hide=0)
def earspools(L):
    """paku: a gold cylinder worn through the stretched lobe, its broad face turned outward and a little forward"""
    o = []; n = [28, 14, 7][L]
    for S in 'LR':
        k0 = len(o)
        sg = SG[S]; c = np.array([sg * .0935, 1.507, .010]); nn = unit(np.array([sg * 1., .04, .42])); up = [0, 1, 0]; R = .027; pr = [(0, .0105), (.0035, .010), (.0045, .0075), (.0085, .0070), (.0095, .0090), (.0125, .0090), (.0135, .0068), (.020, .0066), (.0215, .0092), (.0245, .0092), (R, .006), (R, .002), (.0165, .0005), (.0150, -.016), (.018, -.020), (0, -.020)]; pr = pr if L == 0 else [pr[i] for i in (0, 3, 5, 9, 11, 13, 15)]; d = boss(c, nn, up, pr, n); d.slot = 0; o.append(d)
        if L == 0:
            for a in np.arange(14) / 14 * 2 * PI: u = unit(np.cross(nn, np.cross(up, nn))); r_ = np.cross(u, nn); p = c + (u * np.cos(a) + r_ * np.sin(a)) * .0168; b = boss(p + nn * .0062, nn, up, [(0, .0024), (.0014, .0018), (.002, 0)], 6); b.slot = 0; o.append(b)
            g = boss(c + nn * .0095, nn, up, [(0, .0022), (.0022, .0018), (.0034, 0)], 10); g.slot = 2; o.append(g)
        if L < 2:   # the lobe itself, drawn out into a loop that grips the waist of the spool
            a = np.linspace(-.1, 1.1, 14) * PI * 1.0; u = np.array([0, 1., 0]); f = np.array([0, 0, 1.]); q = c - nn * .008; ring_ = np.array([q + (u * np.cos(t) + unit(np.cross(nn, u)) * np.sin(t)) * .0178 for t in np.arange(18) / 18 * 2 * PI]); m = hoop(ring_, .0042, 6); m.slot = 1; o.append(m)
            up_ = tube([q + u * .016, q + u * .027 + [-sg * .003, 0, 0], q + u * .040 + [-sg * .010, 0, 0]], [.0048, .0060, .007], 6, flat=1.3); up_.slot = 1; o.append(up_)
        rivet(o[k0:], c + [0, .040, -.002], HEADW > .5)
    return rigid(o, ('head', 1))
COLL = lambda L: [22, 14, 8][L]
def collar(L, rows, key='lord', cl=U_LORD, y0=1.47, slab=None):
    """ornaments strung in rows round the neck and lying on the breast. rows: (radius x, radius z front, count, builder(c, n, up, L) -> [(Mesh, slot)])"""
    o = []
    for rx_, rz_, n, sag, build in rows:
        n = max(6, int(n * [1, .7, .45][L])); a = (np.arange(n) + .5) / n * 2 * PI; P = np.stack([np.sin(a) * rx_, np.full(n, 1.62), -.012 + np.where(-np.cos(a) > 0, -np.cos(a) * rz_, -np.cos(a) * rx_ * .82)], 1); q, N = onto(key, cl(), P, [0, -1, 0], .0); front = P[:, 2] > .085
        if front.any(): P2 = np.stack([P[front, 0], 1.462 - (P[front, 2] - .06) * sag, np.full(front.sum(), .6)], 1); q2, N2 = onto(key, cl(), P2, [0, 0, -1], .0); q[front], N[front] = q2, N2
        for i in range(n): up = np.array([0, 1.6, .0]) - q[i] * [1, 1, 1]; o += [(m, s) for m, s in build(q[i], unit(N[i] + .25 * unit(q[i] - [0, 1.3, 0])), up, L)]
    for m, s in o: m.slot = s
    return rigid([rivet([m], m.P.mean(0))[0] for m, _ in o], ('chest', .92), ('neck', .08))
def emerald(w):
    def f(c, n, up, L): o = [(boss(c + n * .002, n, up, [(w * 1.05, .006), (w * 1.35, .0065), (w * 1.5, .003), (w * 1.5, -.002)] if L < 2 else [(0, .008), (w * 1.5, 0)], 4, squash=1.25, square=True), 0)]; o.append((boss(c + n * .002, n, up, [(0, .0115), (w * .55, .0112), (w * 1.05, .006)], 4 if L else 4, squash=1.25, square=True), 1)); return o
    return f
def bead(r, slot=0): return lambda c, n, up, L: [(boss(c + n * r * .6, n, up, [(0, r), (r * .7, r * .7), (r, 0), (r * .8, -r * .6)], [8, 5, 3][L]), slot)]
@garment(layer=6, slots=cols(gold=('#e2b64e', 'gold'), stone=('#0c7a48', 'gem')), hide=0)
def collar_emerald(L): return collar(L, [(.088, .100, 30, .2, bead(.0052)), (.108, .128, 20, .55, emerald(.0095)), (.128, .156, 38, .8, bead(.0048))])
def disc_(L, R, rays=0, yc=1.255, slab=None, key='lord', cl=U_LORD):
    c, n = onto(key, cl(), [[0, yc, .6]], [0, 0, -1], .006); c = c[0]; n = np.array([0, .10, 1.]); nu = [36, 18, 9][L]; pr = [(0, .012), (R * .16, .0115), (R * .2, .008), (R * .55, .0075), (R * .6, .0105), (R * .72, .0105), (R * .77, .007), (R * .93, .005), (R * .97, .0075), (R, .005), (R, .001)]; pr = pr if L == 0 else [pr[i] for i in (0, 3, 5, 7, 10)]; o = [boss(c, n, [0, 1, 0], pr, nu)]
    if L == 0:
        for a in np.arange(20) / 20 * 2 * PI: p = c + np.array([np.cos(a), np.sin(a), -.10 * np.sin(a)]) * R * .85; o.append(boss(p + unit(n) * .005, n, [0, 1, 0], [(0, .0035), (.0024, .0025), (.0034, 0)], 6))
    for i in range(rays if L < 2 else rays // 2): a = i / (rays if L < 2 else rays // 2) * 2 * PI; d = np.array([np.cos(a), np.sin(a), -.10 * np.sin(a)]); s_ = np.array([-np.sin(a), np.cos(a), 0]); l = R * (.42 if i % 2 else .26); wv = np.array([0, .25, 0]) if i % 2 else 0; o.append(loft(np.array([[c + d * R * .97 - s_ * .006, c + d * R * .97 + [0, 0, .005], c + d * R * .97 + s_ * .006], [c + d * (R + l * .55) - s_ * .0045, c + d * (R + l * .55) + [0, 0, .004], c + d * (R + l * .55) + s_ * .0045], [c + d * (R + l), c + d * (R + l) + [0, 0, .001], c + d * (R + l)]]), closed=False))
    rivet(o, [0, yc, .15]); top = c + np.array([0, R * .9, 0]); a = np.linspace(0, 1, [9, 6, 4][L])
    for s in (-1, 1): P = np.stack([s * (.02 + .07 * a), np.full(len(a), 0.), np.zeros(len(a))], 1); P[:, 1] = top[1] + (1.44 - top[1]) * a; q, _ = onto(key, cl(), P * [1, 1, 0] + [0, 0, .6], [0, 0, -1], .006); t = tube(q, .0035, [5, 4, 3][L]); t.slot = 1; o.append(t)
    return rigid(o, ('chest', 1))
@garment(layer=6, slots=cols(metal=('#dcae48', 'gold'), cord=('#8e1626', 'plait')), hide=0)
def disc(L): return disc_(L, .060)        # a warrior's reward, given by the Inca: gold, silver or bronze
@garment(layer=6, slots=cols(metal=('#e2b64e', 'gold'), cord=('#8e1626', 'plait')), hide=0)
def disc_sun(L): return disc_(L, .070, rays=24, yc=1.148)   # hangs clear of the mantle's knot
def leg_fringe(L, s_, n, len_, out=.010, slots=(0, 1), ax=('shin', 'foot')):
    o = []
    for S in 'LR':
        k, a = B.P[ax[0] + S], B.P[ax[1] + S]; d = unit(a - k); nu = [n, n // 2, n // 4][L]; r = np.array([hull_slice(k + (a - k) * (s_ + e), -d, [0, 0, -1], nu, q, LEG[S] > .5, .02) for e, q in ((-.018, .004), (-.014, .0085), (.014, .0085), (.018, .005))]); b = loft(r); b.slot = slots[0]; o.append(b); c = r[2].mean(0); rn = np.random.default_rng(3)
        if L == 2: m = loft(np.array([r[2], c + (r[2] - c) * 1.16 + d * len_])); m.slot = slots[1]; o.append(m); continue
        for i in range(nu): p = r[2][i]; e = c + (p - c) * (1 + .10 + .10 * rn.random()) + d * len_ * (.92 + .16 * rn.random()); rr = .0024 * 52 / nu; t = tube([p, p + (e - p) * .25 + unit(p - c) * .003, p + (e - p) * .8, e], [rr * .7, rr * 1.1, rr * 1.3, rr * .6], [5, 3][L]); t.slot = slots[1]; o.append(t)
    return o
@garment(layer=4, slots=cols(band=('#d9a32a', 'plait'), fringe=('#b5162a', 'fringe')), hide=0)
def kneefringe(L): return leg_fringe(L, .10, 52, .058)
def knuckles(M): return M
@garment(layer=2, slots=cols(strap=('#7a5a3a', 'plait'), sole=('#5a4030', 'leather'), plate=('#e0b04a', 'gold')), hide=0)
def sandals(L): return usuta(L, False)
@garment(layer=2, slots=cols(strap=('#c8a050', 'plait'), sole=('#d8a848', 'gold'), plate=('#e0b04a', 'gold')), hide=0)
def sandals_gold(L): return usuta(L, True)
def usuta(L, gold):
    """a sole of llama neck hide a little shorter than the foot, a thick soft cord over the toes, round the heel and crossed on the instep"""
    o = []; nu = [26, 14, 8][L]; ns = [5, 4, 3][L]
    for S in 'LR':
        a = B.P['foot' + S]; f = (LEG[S] > .5) & (y < .105) & B.skin; z0, z1 = X[f, 2].min(), X[f, 2].max(); LZ = z1 - z0; cx = X[f, 0].mean(); q = hull_radial(X[f][:, [0, 2]], nu, .004); q[:, 1] = np.minimum(q[:, 1], z1 - .012); so = loft(np.array([np.stack([cx + (q[:, 0] - cx) * k, np.full(nu, h), a[2] + (q[:, 1] - a[2]) * k], 1) for h, k in ((.013, .0), (.0125, .96), (.011, 1.01), (.001, 1.), (.0005, .0))]), flip=False); so.slot = 1; o.append(so)
        arc = lambda zc, tilt, ease=.0045: hull_slice([cx, .03, zc], [0, tilt, 1], [0, -1, 0], [24, 14, 8][L], ease, f, .012)
        r = .0042 if not gold else .0046
        for zc, tl in ((z0 + LZ * .70, -.25), (z0 + LZ * .42, -.9), (z0 + LZ * .36, .5)):
            R = arc(zc, tl)
            if R is None: continue
            R = R[R[:, 1] > .006]; k = int(np.argmax(np.r_[np.linalg.norm(np.diff(R, axis=0), axis=1), 0])) + 1; R = np.roll(R, -k, 0) if np.linalg.norm(R[0] - R[-1]) < .05 and k < len(R) else R; m = tube(R, r, ns + 1); m.slot = 0; o.append(m)
        k, an = B.P['shin' + S], a; R = hull_slice(k + (an - k) * .93, unit(k - an), [0, 0, -1], [26, 14, 8][L], .006, LEG[S] > .5, .016); m = hoop(R, r, ns + 1); m.slot = 0; o.append(m); hl = R[0]; m = tube([hl, hl + [0, -.03, -.004], [hl[0], .014, z0 - .002]], r, ns); m.slot = 0; o.append(m)
        if gold and L < 2: top = drop([[cx, .3, z0 + LZ * .55]], (0, -1, 0), .012)[0]; p = boss(top, [0, 1, .55], [0, .5, -1], [(0, .008), (.006, .0075), (.008, .005), (.013, .005), (.0155, .0065), (.0175, .003), (.0175, -.003)], [18, 10][L], squash=1.2); p.slot = 2; o.append(p)
    return o
@garment(layer=4, slots=cols(gold=('#e2b64e', 'gold')), hide=0)
def wristlets(L):   # chipana: broad cuffs with raised edges
    M = shell(L, .0045, taut=6, mask=ARMS > .3, fold=lambda B_, P: .0022 * (sum(np.exp(-((FA[S] - q) / .018) ** 2) * (ARM[S] > .3) for S in 'LR' for q in (.68, .74, .86, .92)))); M.clip(field(M, limb(ARM, FA, .94))); M.clip(field(M, limb(ARM, FA, .66, False))); M.clip(field(M, ARMS - .5)); M.uv_by(limb_axes(M, ['arm'])); return [M.rim(.004)]

# ================================================================== war dress
U_SHORT = lambda: [unku_cloth(*SHORT, bend=.09, cinch=CINCH)]
@garment(layer=5, slots=cols(quilt=('#d8c8a0', 'quilt'), binding=('#6e2a20', 'wool'), cord=('#5a4632', 'plait')), hide=.17, erode=1, hide_sel=(y > .87) & (ARMS < .25) & (HEADW < .3))
def quilted(L):
    """armour of cotton wadding two fingers thick: a sleeveless coat to the hip, edges bound, tied at the waist with a plaited cord; over the tunic"""
    nu = NU[L]; cl = U_SHORT(); pts = dressed(*cl); M = shell(L, .035, taut=26, mask=(HEADW < .3) & (ARMS < .7), fold=lambda B_, P: .004 * vnoise(P, 14, 2)); M.clip(field(M, neck(1.425, .55))); M.clip(field(M, np.where(ARMS > .05, .12 - np.maximum(UA['L'] * (ARM['L'] > .05), UA['R'] * (ARM['R'] > .05)), 1.))); M.clip(field(M, .62 - ARMS)); M.clip(field(M, np.where(ARMS > .5, 1., y - 1.03)))
    top = loop_ring(M, 1.03, nu, sel=field(M, ARMS) < .3); R = [top]; n = [7, 4, 2][L]
    for v in np.linspace(0, 1, n + 1)[1:]: yy = 1.03 - .20 * v; q = outline(pts[pts[:, 1] < 1.2], [0, yy, .02], [0, -1, 0], [0, 0, -1], nu, .027, .02); th = np.arange(nu) / nu * 2 * PI; q = top * [1, 0, 1] * (1 - v ** .35) + q * [1, 0, 1] * v ** .35 + [0, yy, 0] * np.ones((nu, 1)); q += unit((q - q.mean(0)) * [1, 0, 1]) * (.004 * np.sin(th * 7) * v)[:, None]; R.append(q)
    sk = loft(np.array(R)); sk.wfn = bell_w(1.02, .72)
    for m in (M, sk): m.uv_tube([0, .6, .02], [0, 1.5, .02], R=.17)
    o = [M.rim(.018), sk.rim(.018)]
    be = loft(np.array([R[-1] + [0, .004, 0] + unit((R[-1] - R[-1].mean(0)) * [1, 0, 1]) * .002, R[-1] + [0, -.010, 0] + unit((R[-1] - R[-1].mean(0)) * [1, 0, 1]) * .002, R[-1] + [0, -.012, 0] - unit((R[-1] - R[-1].mean(0)) * [1, 0, 1]) * .016])); be.slot = 1; be.wfn = bell_w(1.02, .72); o.append(be)
    for d in (0, .012): c = hoop(top + unit((top - top.mean(0)) * [1, 0, 1]) * .005 + [0, .004 + d, 0], .0065, [6, 4, 3][L]); c.slot = 2; c.wfn = rigid_w(('spine', .55), ('hips', .45)); o.append(c)
    return o
@garment(layer=7, slots=cols(wood=('#4a3020', 'leather'), face=('#a33424', 'wool'), cord=('#c9b27a', 'plait'), metal=('#a8743c', 'gold')), hide=0)
def backshield(L):
    """the round shield of chonta palm slats carried on the back against stones, faced with painted cloth and slung by a cord"""
    c = np.array([0, 1.235, -.175]); n = unit(np.array([0, .10, -1.])); R = .155; o = [boss(c, n, [0, 1, 0], [(0, .020), (R * .35, .018), (R * .72, .012), (R * .97, .002)], [30, 16, 8][L])]; o[0].slot = 1; rm = boss(c, n, [0, 1, 0], [(R * .94, .006), (R * .98, .010), (R * 1.04, .004), (R * 1.03, -.010), (R * .9, -.012), (0, -.012)], [30, 16, 8][L]); rm.slot = 0; o.append(rm); b = boss(c + n * .018, n, [0, 1, 0], [(0, .016), (.016, .012), (.022, .003), (.026, .002)], [14, 8, 5][L]); b.slot = 3; o.append(b)
    if L < 2:
        for i in range(-3, 4): xx = i * .044; h = np.sqrt(max(R * R * .94 - xx * xx, 1e-4)); e = np.array([[xx, -h, 0], [xx, 0, 0], [xx, h, 0]]); e = c + e + n * .004 - n * .016; t = tube(e, .020, 5, flat=.35); t.slot = 0; o.append(t)
    rivet(o, c + [0, 0, .06])
    for m in o: m.wfn = rigid_w(('chest', .85), ('spine', .15))
    pq = dressed(*U_SHORT()); st = strap(pq[np.abs(pq[:, 0]) < .185], [0, 1.26, 0], [.62, .78, 0], [0, 0, -1], NU[L], .020, .040); st.slot = 2; st.wfn = rigid_w(('chest', .8), ('spine', .2)); return o + [st]
def dome(L, ease, prof, y0=1.640, seg=None, tilt=0.):
    nu = seg or NU[L]; r0 = hull_ring(y0, nu, ease, HEADW > .5, .02); c = r0.mean(0) * [1, 0, 1]; return loft(np.array([c + (r0 - c) * [k, 0, k] + [0, h, -.012 * (1 - k)] for h, k in prof][::-1])), r0, c
HELM = dict(layer=8, hide=.09, erode=1, hat=True)
PROF = [(1.632, 1.02), (1.66, 1.02), (1.69, .97), (1.72, .86), (1.748, .66), (1.768, .40), (1.778, .16), (1.780, .0)]
def nape(L, ease, y1=1.515, y0=1.640, slot=0, hw=1.9):   # a flap of the same stuff over ears and neck
    nu = NU[L]; r0 = hull_ring(y0, nu * 2, ease, HEADW > .5, .02); a = np.arange(nu * 2) / (nu * 2) * 2 * PI; a = (a + PI) % (2 * PI) - PI; k = np.abs(a) < hw; i = np.where(k)[0]; i = i[np.argsort(a[i])]; q = r0[i]; e = np.abs(a[i]) / hw; R = []
    for v in np.linspace(0, 1, [5, 3, 2][L]): R.append(q + [0, 1, 0] * ((y1 - y0) * v * (1 - .55 * e ** 3))[:, None] + unit((q - [0, y0, .02]) * [1, 0, 1]) * (.012 * v))
    m = loft(np.array(R), closed=False); m.slot = slot; return m.rim(.006)
@garment(slots=cols(wood=('#5a3a24', 'leather'), band=('#8e2f22', 'plait'), metal=('#a8743c', 'gold')), **HELM)
def helmet_wood(L):   # carved wood, ridged, with a copper plate on the brow
    m, r0, c = dome(L, .018, PROF); nu = NU[L]; g = m.grid; P = m.P.reshape(*g, 3); th = np.arange(nu) / nu * 2 * PI
    if L < 2: P += unit((P - [0, 1.60, .02])) * (.0035 * np.abs(np.sin(th * 8))[None, :, None])
    m.P = P.reshape(-1, 3); o = [m.rim(.008), nape(L, .016)]
    b = hoop(r0 + unit((r0 - c) * [1, 0, 1]) * .006 + [0, -.002, 0], .0075, [7, 5, 3][L]); b.slot = 1; o.append(b); q = np.array([0, 1.672, r0[:, 2].max() - .0]); pl = boss(q, [0, .25, 1], [0, 1, 0], [(0, .010), (.020, .009), (.028, .006), (.031, .002), (.031, -.006)], [18, 10, 6][L], squash=.8); pl.slot = 2; o.append(pl); return rigid(o, ('head', 1))
def cane_(L, o):
    nu = [40, 22, 12][L]
    if L == 2: m, *_ = dome(L, .018, PROF, seg=nu); return [m]
    hs = np.linspace(0, 1, [15, 8][L]); k_ = np.interp(hs * .148 + 1.632, [p[0] for p in PROF], [p[1] for p in PROF]); m, r0, c = dome(L, .018, PROF, seg=nu)   # a coil of cane, wound from brim to crown
    for h, k in zip(hs[:-1], k_): R = c + (r0 - c) * [k, 0, k] + [0, 1.632 + h * .148 , -.012 * (1 - k)]; o.append(hoop(R, .0062 if L == 0 else .0105, [5, 4][L]))
    m.P = m.P - unit(m.P - [0, 1.62, .02]) * .004; o.append(m); return o
@garment(slots=cols(cane=('#a8865a', 'plait'), band=('#1c2140', 'plait'), wool=('#8e2f22', 'fringe')), **HELM)
def helmet_cane(L):   # plaited cane, proof against slingstones, with a tuft of dyed wool
    o = cane_(L, []); n = nape(L, .016); o.append(n); r0 = hull_ring(1.640, [40, 22, 12][L], .018, HEADW > .5, .02); b = hoop(r0 + [0, -.004, 0] + unit((r0 - r0.mean(0)) * [1, 0, 1]) * .005, .0078, [7, 5, 3][L]); b.slot = 1; o.append(b); o += tuft(L, [0, 1.775, .0], 2); return rigid(o, ('head', 1))
def tuft(L, c, slot, h=.055, n=16):
    o = []; n = [n, 8, 4][L]; r = np.random.default_rng(5)
    for i in range(n): a = i * 2.4; q = .010 * np.sqrt(i / n) * 1.6; b = np.array(c) + [np.cos(a) * q, 0, np.sin(a) * q]; e = b + np.array([np.cos(a) * .030 * (.4 + i / n), h * (.8 + .3 * r.random()), np.sin(a) * .030 * (.4 + i / n)]); t = tube([b, b * .5 + e * .5 + [0, .008, 0], e], [.004, .006, .0025] if L == 0 else [.006, .009, .004], [5, 4, 3][L]); t.slot = slot; o.append(t)
    return o
def crest(L, slots, n=23, h=.088, w=.0135):   # feathers standing in an arc from ear to ear over the crown
    o = []; n = [n, 9, 5][L]
    for i in range(n): a = (i - (n - 1) / 2) / (n - 1) * 2.35; d = np.array([np.sin(a), np.cos(a), .0]); b = np.array([0, 1.672, .012]) + d * np.array([.098, .102, 0]); f = feather(b, d, np.cross(d, [0, 0, 1.]), h * (1 - .25 * abs(a) / 1.2), w * 23 / n * (1 if L == 0 else .8), [8, 4, 2][L], curl=.12, seed=i, tip=.35 if L < 2 else 0); [setattr(m, 'slot', s) for m, s in zip(f, slots)]; o += f
    return o
@garment(slots=cols(cane=('#3a2a22', 'leather'), band=('#b98724', 'plait'), feather=('#a3261e', 'hair'), dark=('#c98a24', 'hair'), metal=('#dcae48', 'gold')), **HELM)
def helmet_crest(L):   # a captain's: lacquered cap, gold plate, a fan of macaw feathers
    m, r0, c = dome(L, .018, PROF); o = [m.rim(.008), nape(L, .016)] + crest(L, (2, 3)); R = r0 + unit((r0 - c) * [1, 0, 1]) * .005; b = hoop(R, .0080, [7, 5, 3][L]); b.slot = 1; o.append(b); b = hoop(R + [0, .016, 0], .0070, [7, 5, 3][L]); b.slot = 1; o.append(b); q = np.array([0, 1.690, r0[:, 2].max() - .002]); pl = boss(q, [0, .35, 1], [0, 1, 0], [(0, .013), (.010, .012), (.013, .008), (.026, .007), (.030, .009), (.034, .004), (.034, -.006)], [20, 10, 6][L]); pl.slot = 4; o.append(pl); return rigid(o, ('head', 1))
@garment(slots=cols(cane=('#17141a', 'cumbi'), band=('#8e1626', 'plait'), feather=('#e9dfca', 'hair'), dark=('#1a1412', 'hair'), metal=('#e0b04a', 'gold'), check=('#e6dcc6', 'cumbi')), **HELM)
def helmet_guard(L):   # the household: a quilted cap in the same checks as the tunic, short white and black plume
    nu = [48, 24, 12][L]; m, r0, c = dome(L, .018, PROF, seg=nu); o = []; nr = m.grid[0] - 1; T = len(m.T) // (2 * nr); cell = np.tile(np.arange(nu), 2 * nr); row = np.repeat(np.arange(nr), 2 * nu); ck = ((cell // [4, 2, 1][L]) + (row // 1)) % 2
    for k in (0, 1): q = m.copy(); q.T = m.T[ck == k]; q.UV = m.UV[ck == k]; u, inv = np.unique(q.T, return_inverse=True); q.P, q.T = q.P[u], inv.reshape(-1, 3); q.slot = 5 if k else 0; o.append(q)
    R = r0 + unit((r0 - c) * [1, 0, 1]) * .005
    for d in (-.004, .011): b = hoop(R + [0, d, 0], .0078, [7, 5, 3][L]); b.slot = 1; o.append(b)
    q = np.array([0, 1.685, r0[:, 2].max() + .002]); pl = boss(q, [0, .3, 1], [0, 1, 0], [(0, .011), (.008, .010), (.011, .006), (.020, .006), (.023, .008), (.026, .003), (.026, -.006)], [20, 10, 6][L]); pl.slot = 4; o.append(pl)
    for i in range([7, 5, 3][L]): n_ = [7, 5, 3][L]; a = (i - (n_ - 1) / 2) * 1.1 / (n_ - 1); f = feather(q + [a * .03, .016, .010], [np.sin(a), np.cos(a), .02], [1, 0, 0], .150 * (1 - .18 * abs(a)), .012 * 7 / n_, [9, 4, 2][L], curl=.10, seed=i, tip=.38 if L < 2 else 0); [setattr(m_, 'slot', s_) for m_, s_ in zip(f, (2, 3))]; o += f
    return rigid(o + [nape(L, .016, slot=5)], ('head', 1))
# ================================================================== crowns and head cloths
@garment(slots=cols(band=('#b98724', 'plait'), cord2=('#8e2f22', 'plait'), feather=('#b4381f', 'hair'), dark=('#d29a2a', 'hair'), blue=('#1f5c74', 'hair')), **HAT)
def feather_crown(L):   # singers and lords of the coast
    o = cords(L, n=(3, 2), slots=(0, 1)); n = [29, 15, 7][L]; r = np.random.default_rng(3)
    for i in range(n): a = (i - (n - 1) / 2) / (n - 1) * 3.9; d = np.array([np.sin(a) * .42, 1., np.cos(a) * .42]); b = np.array([np.sin(a) * .094, 1.668 + .009 * np.cos(a), .020 + np.cos(a) * .104]); f = feather(b, d, np.cross(d, [np.sin(a), 0, np.cos(a)]), (.105 if i % 2 else .080) * (1 - .22 * abs(a) / 2) * (.94 + .12 * r.random()), .0155 * min(29 / n, 2.2), [8, 4, 2][L], curl=-.16, seed=i, tip=.3 if L < 2 else 0); [setattr(m, 'slot', s) for m, s in zip(f, (2, 3) if i % 2 else (4, 2))]; o += f
    return rigid(o, ('head', 1))
@garment(slots=cols(gold=('#e0b04a', 'gold'), cord=('#8e1626', 'plait'), feather=('#e9dfca', 'hair'), dark=('#c98a24', 'hair')), **HAT)
def sun_crown(L):   # the priest of the Sun: a gold fillet with the disc and its rays
    nu = NU[L]; a = np.arange(nu) / nu * 2 * PI; R = np.array([band_ring(nu, h, e) for h, e in ((.020, .011), (.018, .0155), (-.014, .0155), (-.016, .012))]); m = loft(R); o = [m]; c = np.array([0, 1.700, R[1][:, 2].max() - .004]); n = [0, .28, 1]; d = boss(c, n, [0, 1, 0], [(0, .012), (.012, .011), (.015, .007), (.027, .007), (.031, .0095), (.035, .004), (.035, -.004)], [26, 14, 8][L]); o.append(d); k = [18, 12, 8][L]; n = unit(np.array(n, float)); u = unit(np.array([0, 1, 0]) - n * n[1]); r_ = np.cross(u, n)
    for i in range(k): t = i / k * 2 * PI; e = u * np.cos(t) + r_ * np.sin(t); s_ = -u * np.sin(t) + r_ * np.cos(t); l = .030 if i % 2 else .018; o.append(loft(np.array([[c + e * .034 - s_ * .0045, c + e * .034 + n * .004, c + e * .034 + s_ * .0045], [c + e * (.034 + l), c + e * (.034 + l) + n * .0008, c + e * (.034 + l)]]), closed=False))
    b = hoop(band_ring(nu, -.020, .012), .0048, [6, 4, 3][L]); b.slot = 1; o.append(b); return rigid(o, ('head', 1))
@garment(slots=cols(wand=('#b98a56', 'plait'), cord=('#8e2f22', 'plait')), **HAT)
def canari_hoop(L):   # the Canari: long hair wound round a hoop of thin wood like the rim of a sieve, bound with coloured cords
    nu = NU[L]; R = np.array([band_ring(nu, h, e, y0=1.668) for h, e in ((-.016, .016), (-.016, .022), (.026, .030), (.026, .025))]); o = [loft(R, flip=True)]
    for h, e in ((-.010, .0235), (.018, .030)): b = hoop(band_ring(nu, h, e, y0=1.668), .0048, [6, 4, 3][L]); b.slot = 1; o.append(b)
    if L < 2:
        for i in range(0, nu, 3): q = np.array([R[1][i], R[2][i]]); d = unit((q - [0, q[0, 1], .02]) * [1, 0, 1]) * .003; t = tube(q + d, .0030, 4); t.slot = 1; o.append(t)
    return rigid(o, ('head', 1))
def turban(L, turns, r, slots, seed=1, y0=1.662, wob=.006):
    nu = [44, 24, 12][L]; o = []; rn = np.random.default_rng(seed)
    for i in range(turns): h = (i - (turns - 1) / 2) * r * 1.25; a = np.arange(nu) / nu * 2 * PI; q = band_ring(nu, h, .013 + r * .5 + .004 * (i % 2), y0=y0, tilt=.10 + .12 * (rn.random() - .5)); q[:, 1] += wob * np.sin(a * 2 + i * 2.1); m = hoop(q, r, [7, 5, 3][L]); m.P = m.P + [0, 0, 0]; m.slot = slots[i % len(slots)]; o.append(m)
    return o
@garment(slots=cols(wool=('#b8a684', 'wool'), stripe=('#2c5e42', 'wool')), **HAT)
def chacha_turban(L):   # Chachapoya: a roll of wool round the head
    return rigid(turban(L, 4, .0125, (0, 1, 0, 0)), ('head', 1))
@garment(slots=cols(wool=('#8e2f22', 'wool'), stripe=('#cbbfa2', 'wool')), **HAT)
def huanca_band(L):   # Huanca: a black or coloured band a hand wide
    nu = NU[L]; m = loft(np.array([band_ring(nu, h, e) for h, e in ((.026, .009), (.024, .014), (.0, .016), (-.020, .014), (-.022, .010))])); o = [m]; b = hoop(band_ring(nu, .004, .016), .0040, [6, 4, 3][L]); b.slot = 1; o.append(b); return rigid(o, ('head', 1))
@garment(slots=cols(cloth=('#d8ccb2', 'cumbi'), border=('#8e1e28', 'cumbi')), layer=8, hide=.0, hat=True)
def nanaca(L):
    """the nanaca: a fine cloth folded to a band a hand and a half wide, laid flat from the brow over the crown and left to hang behind"""
    nu, nv = [(17, 40), (9, 20), (5, 10)][L]; c = np.array([0, 1.622, .012]); R = np.array([.099, .142, .124]); u = np.linspace(-1, 1, nu); P = np.zeros((nv, nu, 3)); arc = .42; lh = .27
    for r, v in enumerate(np.linspace(0, 1, nv)):
        if v < .55: ph = (.20 + .80 * v / .55) * PI; dn = 0.
        else: ph = PI; dn = (v - .55) / .45
        w = (.60 + .18 * np.sin(min(v / .55, 1) * PI)) * (1 - .25 * dn); a = u * w * PI / 2; d = np.stack([np.sin(a), np.cos(a) * np.sin(ph), np.cos(a) * np.cos(ph)], 1); q = c + d * R
        if dn > 0: q = np.stack([np.sin(u * .60 * PI / 2) * .099 * (1 + .10 * dn), np.full(nu, c[1] - lh * dn), c[2] - np.cos(u * .60 * PI / 2) * .124 - .030 * ss(0, .35, dn) + .022 * ss(.35, 1, dn) + .0055 * np.sin(u * 9 + 1) * ss(0, .5, dn)], 1)
        P[r] = q
    m = loft(P, closed=False, flip=True); o = []; U = np.repeat(u[:, None], 1, 1); cu = np.tile(np.arange(nu), nv); cv = np.repeat(np.arange(nv), nu); t = m.T; e = [2, 1, 1][L] if L < 2 else 0; b = (cu[t].max(1) <= e) | (cu[t].min(1) >= nu - 1 - e) | (cv[t].max(1) <= e) | (cv[t].min(1) >= nv - 1 - e); m.rim(.005); n = len(b); b = np.r_[b, np.tile(b[m._bi % n], (len(m.T) - n) // len(m._bi))]
    for s_, k_ in ((0, ~b), (1, b)): q = m.copy(); q.T, q.UV = m.T[k_], m.UV[k_]; q.slot = s_; uu, inv = np.unique(q.T, return_inverse=True); q.P, q.T = q.P[uu], inv.reshape(-1, 3); o.append(q)
    return rigid(o, ('head', 1))
@garment(slots=cols(band=('#8e1e28', 'plait'), cord2=('#c08a22', 'plait'), petal=('#c9402a', 'hair'), petal2=('#e0c070', 'hair'), leaf=('#3a5a34', 'hair')), layer=8, hide=0, hat=True)
def flower_band(L):   # a princess: a woven fillet with cantuta bells over one temple
    o = cords(L, n=(2, 1), slots=(0, 1), r=.0045, ease=.014)
    for i, a in enumerate(np.linspace(.35, 1.35, [6, 4, 2][L])): 
        c = np.array([np.sin(a) * .094, 1.668 + .008 * np.sin(i * 2), .020 + np.cos(a) * .108]); d = unit(np.array([np.sin(a), .25 - .5 * (i % 2), np.cos(a)])); f = boss(c + d * .006, d, [0, 1, 0], [(0, .004), (.004, .004), (.0055, .012), (.0125, .020), (.0115, .019), (.004, .006)], [10, 6, 5][L]); f.slot = 2 + i % 2; o.append(f)
        if L < 2: s_ = unit(np.cross(d, [0, 1, 0])); lf = feather(c, d * .6 + s_ * (1 if i % 2 else -1) + [0, -.3, 0], [0, 1, 0], .028, .007, 4, curl=.3, tip=0); lf[0].slot = 4; o += lf
    return rigid(o, ('head', 1))
# ================================================================== women's fastenings, bags, belts
@garment(layer=5, slots=cols(belt=('#8e1e28', 'cumbi'), edge=('#c08a22', 'plait')), hide=0)
def chumpi(L):   # the belt, wound from navel to breast
    nu = NU[L]; pts = acsu_cloth().X; R = np.array([outline(pts, [0, yy, .02], [0, -1, 0], [0, 0, -1], nu, e, .018) for yy, e in ((1.118, .001), (1.115, .006), (1.075, .006), (1.030, .006), (1.027, .001))]); m = loft(R); g = m.UV; m.pattern(0, .76, m.UV[..., 1].min(), m.UV[..., 1].max()); f = lambda x_: x_ - np.floor(x_.mean(1, keepdims=True)); m.PU[..., 0] = f(m.PU[..., 0]).clip(0, 1); o = [m]
    for r in (1, 3): b = hoop(R[r], .0032, [5, 4, 3][L]); b.slot = 1; o.append(b)
    return o
@garment(layer=9, slots=cols(metal=('#dcae48', 'gold'), cord=('#8e1e28', 'plait')), hide=0)
def tupu(L): return tupus(L, .024)
@garment(layer=9, slots=cols(metal=('#dcae48', 'gold'), cord=('#8e1e28', 'plait')), hide=0)
def tupu_big(L): return tupus(L, .034)
def tupus(L, r):
    """great pins with flat heads sharp enough to cut, one closing the shawl on the breast and one at each shoulder, joined by a cord"""
    o = []; grp = []; cl = lambda: [acsu_cloth(), mantle_cloth('acsu', lambda: [acsu_cloth()], width=1.05, length=.80, knot=.36)]; ht = []
    for (px, py), d in (((0, 1.335), (.35, 1., 0)), ((.098, 1.40), (-.25, 1., 0)), ((-.098, 1.40), (.25, 1., 0))):
        q, n = onto('shawl', cl(), [[px, py, .6]], [0, 0, -1], .010); q, n = q[0], unit(n[0] * [1, .4, 1]); d = unit(np.array(d, float) - n * (np.array(d, float) @ n)); s_ = np.cross(d, n); st = tube([q - d * .055 - n * .004, q, q + d * .03], [.0009, .0019, .0022], [6, 4, 3][L]); o.append(st); a = np.linspace(-.15 * PI, 1.15 * PI, [15, 9, 6][L]); c = q + d * (.030 + r * .5); rim_ = c + np.outer(np.cos(a), s_) * r + np.outer(np.sin(a), d) * r; o.append(loft(np.array([np.repeat([q + d * .028 + n * .0015], len(a), 0), c + (rim_ - c) * .55 + n * .0035, rim_ + n * .002, rim_ * 1. - n * .001]), closed=False)); rivet(o[-2:], q - n * .03); ht.append(q + d * .02)
    for i, j in ((0, 1), (0, 2)): t = np.linspace(0, 1, [9, 5, 3][L])[:, None]; P = ht[i] * (1 - t) + ht[j] * t - np.array([0, .035, 0]) * np.sin(t * PI); P, _ = onto('shawl', cl(), P * [1, 1, 0] + [0, 0, .6], [0, 0, -1], .006); m = tube(P, .0024, [5, 4, 3][L]); m.slot = 1; o.append(m)
    return rigid(o, ('chest', 1))
def bag(L, key, cl, hip, size, slots=(0, 1, 2), sgn=-1, tassels=True):
    o = []; pts = dressed(*cl()); pts = pts[np.abs(pts[:, 0]) < .185]; st = strap(pts, [0, 1.19, .02], [.72 * -sgn * -1, .69, 0], [0, 0, -1], NU[L], .026); st.slot = slots[1]; st.wfn = rigid_w(('chest', .6), ('spine', .4)); o.append(st); w, h, d = size; X_ = cl()[0].X; X_ = X_[(np.abs(X_[:, 1] - hip[0] + h * .5) < h * .6) & (np.abs(X_[:, 2] - hip[1]) < .07)]; c = np.array([sgn * (np.percentile(X_[:, 0] * sgn, 92) + .010), hip[0], hip[1]]); k = [7, 4, 2][L]; nn = unit(np.array([sgn, 0, .25])); s_ = np.cross([0, 1, 0], nn); R = []
    for v in np.linspace(0, 1, k + 1): t = .6 + .4 * np.sin(v * PI * .6 + .5); ax = np.arange([16, 10, 6][L]) / [16, 10, 6][L] * 2 * PI; R.append(c + np.outer(np.cos(ax), s_) * w * (1 - .12 * v) + np.outer(np.sin(ax), nn) * d * (.35 + .65 * np.sin(v * PI * .55 + .15)) * (1 if v < 1 else .1) - np.array([0, h * v, 0]))
    b = loft(np.array(R)); b.slot = slots[0]; b.pattern(b.UV[..., 0].min(), b.UV[..., 0].max(), b.UV[..., 1].min(), b.UV[..., 1].max()); b.wfn = rigid_w(('hips', 1)); o.append(b)
    if tassels and L < 2:
        for i in range([7, 4][L]): p = c + s_ * w * .8 * (i / ([7, 4][L] - 1) * 2 - 1) - [0, h, 0]; t = tube([p, p - [0, .015, 0], p - [0, .045, 0]], [.0025, .0048, .0022], [5, 4][L]); t.slot = slots[2]; t.wfn = rigid_w(('hips', 1)); o.append(t)
    return o
BAG = lambda c: cols(bag=(c, 'cumbi'), strap=('#c08a22', 'cumbi'), tassel=('#8e2f22', 'fringe'))
@garment(layer=6, slots=BAG('#8e2f22'), hide=0)
def chuspa(L): return bag(L, 'plain', lambda: [unku_cloth(*PLAIN, bend=.10)], (1.02, .02), (.062, .13, .020))       # coca bag
@garment(layer=6, slots=BAG('#6e5a40'), hide=0)
def satchel(L): return bag(L, 'short', U_SHORT, (1.05, .0), (.085, .16, .045), tassels=False)                    # slingstones, or a runner's bundle
@garment(layer=8, slots=cols(band=('#cbbfa2', 'plait'), cord2=('#8e2f22', 'plait'), feather=('#ece4d2', 'hair'), dark=('#ece4d2', 'hair')), hide=.03, erode=1, hat=True)
def chasqui_plume(L):   # the runner's white tuft, seen from far along the road
    o = cords(L, n=(3, 1), slots=(0, 1)); n = [13, 7, 4][L]; r = np.random.default_rng(2)
    for i in range(n): a = i * 2.4; q = .5 * np.sqrt((i + .5) / n); d = np.array([np.cos(a) * q, 1, np.sin(a) * q * .8 - .1]); f = feather([np.cos(a) * .008, 1.690, .110 + np.sin(a) * .006], d, np.cross(d, [0, 0, 1.]), .085 * (.8 + .4 * r.random()), .012 * min(13 / n, 1.7), [6, 3, 2][L], curl=.25 * np.cos(a * 2), seed=i, tip=0); [setattr(m, 'slot', 2) for m in f]; o += f
    return rigid(o, ('head', 1))
@garment(layer=6, slots=cols(shell=('#b5543c', 'gem'), white=('#e6dccb', 'gem'), gold=('#dcae48', 'gold')), hide=0)
def shell_collar(L):   # spondylus and mother of pearl, in rows
    plate = lambda w, sl: (lambda c, n, up, L_: [(boss(c + n * .003, n, up, [(0, .0045), (w * .7, .0040), (w, .0012), (w, -.003)], [6, 4, 3][L_], squash=1.25), sl)]); return collar(L, [(.086, .096, 34, .1, plate(.0075, 1)), (.102, .118, 36, .5, plate(.0085, 0)), (.119, .141, 40, .7, plate(.0085, 1)), (.136, .164, 42, .9, plate(.009, 0)), (.150, .183, 44, 1., bead(.0042, 2))])
def pelt_cloth(): return once('pelt', lambda: mantle(width=.90, length=.80, knot=.35).sim(190, arm=(ARM0, ARM0), over=U_SHORT(), bend=.15, fold=.006, gap=.009, fric=.3).smooth(3))
@garment(layer=7, slots=cols(cloth=('#c8a068', 'fur', 'ocelot'), border=('#c8a068', 'fur', 'ocelot')), hide=0)
def pelt(L): return mantle_mesh(L, pelt_cloth(), cloak=.7, rim=.010)   # the skin of a forest cat over the shoulders
@garment(layer=7, slots=cols(cloth=('#7c3222', 'wool'), border=('#7c3222', 'wool')), hide=0)
def yacolla_short(L): c = once('ysh', lambda: mantle(width=1.02, length=.78, knot=.37).sim(200, arm=(ARM0, ARM0), over=[unku_cloth(*PLAIN, bend=.10)], bend=.09, fold=.006, gap=.011, fric=.15).smooth(3)); return mantle_mesh(L, c) + knot(c)   # a commoner's or soldier's mantle
@garment(layer=7, slots=cols(cloth=('#4a1620', 'cumbi'), border=('#4a1620', 'cumbi')), hide=0)
def yacolla_war(L):   # a general's mantle, over the quilted armour
    def f(): c = mantle(width=1.14, length=1.0, knot=.42, nape=(1.478, -.115), tie=(1.335, .205)); return c.sim(210, arm=(ARM0, ARM0), over=[Solid(*quilted(0)[:2])], bend=.05, fold=.006, gap=.012, fric=.12).smooth(3)
    c = once('ywar', f); return mantle_mesh(L, c) + knot(c)
@garment(layer=6, slots=cols(cord=('#a08a62', 'plait')), hide=0)
def ropes(L):   # a captive's cords over arms and breast
    o = []; pts = posed(B.X, B.W, STAND)[B.skin & (HEADW < .3)]; pts = pts[(pts[:, 1] > 1.0)]; pts = np.vstack([pts, unku_cloth(*LORD).X])
    for yy, t in ((1.315, .12), (1.290, -.08), (1.262, .05)): m = hoop(outline(pts, [0, yy, .02], [t, -1, 0], [0, 0, -1], NU[L], .008, .012), .0075, [7, 5, 3][L]); o.append(m)
    return rigid(o, ('chest', 1))
KH = lambda L: [30, 16, 7][L]
@garment(layer=9, slots=cols(cord=('#b8a47c', 'plait'), cord2=('#7c3a26', 'plait'), cord3=('#2c3e5c', 'plait'), cord4=('#4a3626', 'plait')), hide=0)
def khipu(L):
    """the keeper's record worn across the breast: a main cord with pendants, each with its knots"""
    o = []; cl = U_LORD; n = KH(L); t = np.linspace(-1, 1, 15); P = np.stack([t * .135, 1.375 - .09 * (1 - t ** 2), np.full(15, .6)], 1); q, _ = onto('lord', cl(), P, [0, 0, -1], .012); m = tube(q, .0048, [7, 5, 3][L]); o.append(m); r = np.random.default_rng(8)
    for i in range(n):
        x_ = -1 + 2 * (i + .5) / n; l = .20 + .16 * r.random(); y_ = 1.375 - .09 * (1 - x_ ** 2); k = [9, 5, 2][L]; L_ = np.linspace(0, 1, k); P = np.stack([np.full(k, x_ * .135) + .004 * np.sin(L_ * 5 + i), y_ - L_ * l, np.full(k, .6)], 1); q, _ = onto('lord', cl(), P, [0, 0, -1], .007 + .003 * (i % 2)); q[1:] = .5 * q[1:] + .5 * np.maximum.accumulate(q[1:][:, [2]], 0) * [0, 0, 1] + .5 * q[1:] * [1, 1, 0]; rr = np.full(k, .0017 if L == 0 else .0028)
        m = tube(q, rr, [5, 4, 3][L]); m.slot = int(r.integers(0, 4)); o.append(m)
        if L == 0:
            for v in r.choice([.25, .35, .5, .62, .75, .88], 3, replace=False): j = v * (k - 1); a = int(j); c = q[a] * (1 - j + a) + q[min(a + 1, k - 1)] * (j - a); b = tube([c + [0, .006, 0], c + [0, .003, 0], c - [0, .003, 0], c - [0, .006, 0]], [.0016, .0036, .0036, .0016], 5); b.slot = m.slot; o.append(b)
    return rigid(o, ('chest', .7), ('spine', .3))
@garment(layer=7, slots=cols(gold=('#d8a646', 'gold'), stone=('#1a1513', 'gem')), hide=0)
def mask_gold(L):   # a dead king in state: the face covered with beaten gold
    fr = np.minimum(np.minimum((z - .045) * 20, (y - 1.512) * 20), (1.650 - y) * 20); M = shell(L, .006, taut=7, mask=HEADW > .5); M.clip(field(M, np.where(HEADW > .5, fr, -1))); M.uv_planar(); return rigid([M.rim(.004)], ('head', 1))

import glib; HID = glib.hidden
if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'pv':   # quick look at raw cloth
        sys.path.insert(0, '/tmp/claude-0/s/379605983975/scratchpad/inca'); from pv import pv; rm = np.cumsum(B.skin) - 1; pb = posed(B.X, B.W, STAND)[B.skin]; cs = {'unku': lambda: [unku_cloth(*LORD)], 'short': lambda: [unku_cloth(*SHORT, bend=.09, cinch=CINCH)], 'yacolla': lambda: [unku_cloth(*LORD), mantle_cloth('lord', U_LORD, **YAC)], 'cloak_bat': lambda: [unku_cloth(*LORD), mantle_cloth('lord', U_LORD, bend=.03, **BAT)], 'acsu': lambda: [acsu_cloth()]}[a[2]]()
        it = [(pb, rm[B.T], (.7, .5, .4))]
        for c, k in zip(cs, ((.8, .2, .15), (.5, .35, .7))): u, F = c.solid(); F = np.array(F); it.append((c.X[u], np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]), k))
        pv(it, a[1], views=(0, 35, 90, 180)); sys.exit()
    for n in a or list(G):
        f, kw = G[n]; kw = dict(kw); hat = kw.pop('hat', False); sel = kw.pop('hide_sel', None); force = kw.pop('force', None); glib.hidden = HID if force is None else (lambda *a, _f=force: HID(*a) | _f); print(n)
        if not hat: sel = (HEADW < .5) if sel is None else sel & (HEADW < .5)
        save_garment(n, f, hide_sel=sel, extra={'hat': True} if hat else None, **kw)
