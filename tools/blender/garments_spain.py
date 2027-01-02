"""Spanish dress and armour, about 1527-1541 (docs/research/07, 01, 06): cotton armour, mail, used plate, doublets, hose, boots, cloaks that hang.
Run: <bpy python> tools/blender/garments_spain.py [name ...]   -> game/assets/people/g_<name>.hmz      Tools: spain_lib.py (cloth solver, piping, straps), glib.py
Loose cloth is solved once at high detail and subsampled for the LODs. Ready-made outfits: js/chars/body/patterns_spain.js SPAIN."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spain_lib import *
S_ = {}
def garment(**kw):
    def deco(f): S_[f.__name__.rstrip('_')] = (f, kw); return f
    return deco
slot = lambda name, fabric, color, main=False, **k: {'name': name, 'fabric': fabric, 'color': color, **({'main': True} if main else {}), **k}
BODICE = lambda top=1.5, lo=.93, fa=1.0: np.minimum(np.where(ARMS > .3, limb(ARM, FA, fa), y - lo), np.where(HEADW < .4, 1, -1))
tri = lambda a: np.abs((a / (2 * PI)) % 1 - .5) * 2
def ang(M): return np.arctan2(M.P[:, 0], M.P[:, 2] - .0)
WAIST = 1.0
def spine_w(a=1.12, b=1.3): return lambda P, Wb: (lambda t: dense(len(P), ('chest', t), ('spine', 1 - t)))(ss(a, b, P[:, 1]))
def front_line(on, x0, y0, y1, n, z_=.6): return on(np.stack([np.full(n, x0), np.linspace(y0, y1, n), np.full(n, z_)], 1))
# ================================================================== cloth under the armour
def level(M, yy): SEAMS.add(yy); M.clip(np.where(field(M, ARMS) > .3, 1., (M.P[:, 1] - yy) * 20)); return M   # waist cut that spares the sleeves
def outside(R, ease):
    """hanging rings must clear what is worn on the legs: pushes each ring out to the outline of hips and thighs plus ease"""
    o = []
    for q in np.array(R):
        yy = float(np.median(q[:, 1])); h = smooth_ring(hull_ring(max(yy, .5), len(q), ease, ARMS < .3, .025), 2); c = h.mean(0) * [1, 0, 1]; rq, rh = np.hypot(*(q - c)[:, [0, 2]].T), np.hypot(*(h - c)[:, [0, 2]].T); k = np.maximum(rq, rh + (rq - rq.mean()) * .8) / rq; w = ss(.0, .035, R[0][:, 1].mean() - yy); k = 1 + (k - 1) * w; o.append(np.stack([c[0] + (q[:, 0] - c[0]) * k, q[:, 1], c[2] + (q[:, 2] - c[2]) * k], 1))
    o = np.array(o); o[1:-1] = .5 * o[1:-1] + .25 * (o[2:] + o[:-2]); return o
def padded(k=.75):
    """extra offset that fills the hollows of the trunk (between the breasts, along the spine, the small of the back): padding does not show muscles"""
    def f():
        ys = np.arange(.96, 1.44, .02); n_ = 72; Rr = []
        for yy in ys: q = smooth_ring(hull_ring(yy, n_, 0, TRUNK, .02), 2) - [0, 0, .01]; t = np.arctan2(q[:, 0], -q[:, 2]) % (2 * PI); o = np.argsort(t); Rr.append(np.interp(np.arange(n_) / n_ * 2 * PI, t[o], np.hypot(q[o, 0], q[o, 2]), period=2 * PI))
        from scipy.ndimage import map_coordinates, gaussian_filter1d
        Rr = np.array(Rr); Rr = np.maximum(Rr, gaussian_filter1d(np.maximum(Rr, np.maximum(np.roll(Rr, 2, 0), np.roll(Rr, -2, 0)) * .97), 1.5, axis=0) * .5 + Rr * .5); a = np.arctan2(x, -(z - .01)) % (2 * PI); rh = map_coordinates(np.hstack([Rr, Rr[:, :1]]), [((y - ys[0]) / .02).clip(0, len(ys) - 1), a / (2 * PI) * n_], order=1); d = np.clip(rh - np.hypot(x, z - .01), 0, .035) * (ARMS < .25) * ss(1.44, 1.38, y) * ss(.95, .99, y)
        for _ in range(6): d = np.where(ARMS < .25, np.maximum(d * .6, .4 * d + .6 * (B.nb @ d)), 0)
        return d * k
    return once(('padded', k), f)
def jubon(L, key='jubon'):
    """the padded doublet body shared by every version: bodice and sleeves with real wrinkles at the elbow, armpit and waist"""
    pin = (y > 1.43) | ((ARMS < .3) & (y < 1.0)) | ((ARMS > .3) & (sum(np.where(ARM[S] > .3, FA[S], 0) for S in 'LR') > .86)) | (HEADW > .3)
    P = loose(key, lambda B_: .010 + padded() + .012 * on_limb(ARM, UA, .06, .4) * (1 - .9 * on_limb(ARM, FA, .2, .8)), 26, BODICE(fa=1.0), ease=lambda B_: 1.02 + .07 * (ARMS > .3) + .02 * ss(1.15, 1.05, y) * (ARMS < .3), pin=pin, thick=.006, soft=.7, g=2., steps=120)
    M = cut(L, P, True); M.clip(field(M, neckline(.064, 1.438, 1.490))); M.clip(field(M, limb(ARM, FA, .90))); level(M, WAIST); M.uv_by(limb_axes(M, ['arm'])); return M
def arm_pattern(M):
    """pattern uv: each sleeve, unrolled, fills the left half of the sheet (v: cuff 0, shoulder 1)"""
    M.pattern(-.17, .17, 0, .52); g = field(M, ARMS)[M.T].mean(1) < .5; M.PU[..., 0] = np.clip(M.PU[..., 0], .004, .996) * .5; u, v = M.UV[g][..., 0], M.UV[g][..., 1] + .6   # the trunk, front and back mirrored, fills the right half: middle of breast and spine at .5 / 1
    M.PU[g] = np.stack([.502 + .496 * np.clip(np.abs(u) / .60, 0, 1), np.clip((v - 1.0) / .5, 0, 1)], -1); return M
def collar(L, h=.034, e=.010, slot_=0, flare=.003):
    """standing collar: follows the base of the neck (low at the throat, high at the nape)"""
    nu = NU[L]; c = loft([yoke(9 + 10 * v, 49 + 11 * v, 47 + 13 * v, e + flare * v, nu) for v in np.linspace(0, 1, [5, 3, 2][L]) * h / .034]); c.wfn = rigid_w(('neck', .6), ('chest', .4)); c.slot = slot_; return c
def frill(L, slot_=1, v0=1.0, e=.012, h=.5):
    nu = [96, 40, 14][L]; a = np.arange(nu) / nu * 2 * PI; f = loft([yoke(9 + 10 * v, 49 + 11 * v, 47 + 13 * v, 0, nu) + np.stack([np.sin(a), 0 * a, -np.cos(a)], 1) * (e + .005 * (v - v0) / h + .0035 * (v - v0) / h * np.sin(a * 24 + np.sin(a * 5)))[:, None] for v in np.linspace(v0, v0 + h, [4, 3, 2][L])]); f.slot = slot_; f.wfn = rigid_w(('neck', .7), ('chest', .3)); return [f]
def cuffs(L, slot_=1, a=.885, b_=.975, ease=.010, flare=.006):
    o = []; nu = [40, 20, 8][L]
    for S in 'LR':
        e, h = B.P['foreArm' + S], B.P['hand' + S]; ax = unit(h - e); R = []
        for t in np.linspace(a, b_, [4, 3, 2][L]): r_ = hull_slice(e + (h - e) * t, -ax, [0, 0, -1], nu, ease + flare * ss(a, b_, t) * (1 + .5 * np.sin(np.arange(nu) * 2 * PI / nu * 10)), ARM[S] > .5, .012); R.append(r_)
        m = loft([r_ for r_ in R if r_ is not None]); m.slot = slot_; o.append(m.rim(.003))
    return o
def tabs(M, L, n=10, depth=.075, flare=.10, slot_=0, e=.0, top=WAIST):
    """short skirt of a doublet: overlapping tabs, each a little lifted"""
    nu = [160, 60, 20][L]; r0 = resample(loop_ring(M, top, 200, sel=field(M, ARMS) < .3), nu); a = np.arange(nu) / nu * n; fr = a % 1; c = r0.mean(0) * [1, 0, 1]; d = unit((r0 - r0.mean(0)) * [1, 0, 1]); R = []
    for v in np.linspace(0, 1, [6, 3, 2][L]): R.append(r0 + d * (flare * depth / .1 * v + e + .010 * fr * v)[:, None] * .6 - np.outer(np.full(nu, depth * v) - .012 * np.exp(-(np.minimum(fr, 1 - fr) / .05) ** 2) * v, [0, 1, 0]))
    m = loft(outside(R, .030)); m.slot = slot_; m.wfn = skirt_w(1.0, .8, False); return m.rim(.005)
def buttons(on, L, y0, y1, n, slot_=2, r=.006, x0=0., wfn=None):
    if L: return []
    q, N = front_line(on, x0, y0, y1, n); return studs(q, N, r, .0055, slot_, wfn or spine_w(), 7)
def placket(on, L, y0, y1, slot_=0, w=.022, x0=0.):
    if L > 1: return []
    return [strap(on, [[x0, y0, .5], [x0, (y0 + y1) / 2, .5], [x0, y1, .5]], w, .0025, slot_, None, [16, 7][L])]
@garment(layer=3, slots=[slot('cloth', 'velvet', '#171412', True), slot('linen', 'linen', '#e6dfd0'), slot('buttons', 'gold', '#a98a4c')], hide=.05)
def doublet(L):   # jubon: padded and close, standing collar, shirt at neck and wrist, short tabs laid over the points of the hose
    M = jubon(L); col = collar(L); on = Onto([M]); o = placket(on, L, 1.425, 1.0) + buttons(on, L, 1.415, 1.02, 13); arm_pattern(M)
    sk = tabs(M, L); return [M.rim(.004), sk, col.rim(.004)] + [q for S in 'LR' if L < 2 for q in wing(S, L, 0, .022, .040)] + (pipe(col, .0028, 5, sel=lambda p: p[:, 1].mean() > 1.49) if L == 0 else []) + frill(L) + cuffs(L) + o
# ================================================================== cotton armour and mail
@garment(layer=4, slots=[slot('cotton', 'quilt', '#cbbd99', True), slot('edge', 'linen', '#a8966c'), slot('lace', 'leather', '#4a3220')], hide=.09, erode=1)
def escaupil(L):   # ichcahuipilli taken over by the Spaniards: three fingers of quilted cotton to mid thigh, laced down the breast. Most men in Peru wore this, not steel
    bump = lambda B_, P: .0035 * vnoise(P, 14, 4) + .004 * np.cos(np.arctan2(P[:, 0], P[:, 2]) * 26) * (ARMS < .5)
    once('jubon', lambda: jubon(0)); M = shell(L, over('jubon', .014, .026), taut=26, mask=BODICE() > 0, fold=bump, fine=True); M.clip(field(M, neckline(.076, 1.415, 1.475))); M.clip(field(M, limb(ARM, UA, .38))); level(M, WAIST); M.uv_by(limb_axes(M, ['arm']))
    nu = [112, 40, 16][L]; r0 = resample(loop_ring(M, WAIST, 200, sel=field(M, ARMS) < .3), nu); a = np.arange(nu) / nu * 2 * PI; d = unit((r0 - r0.mean(0)) * [1, 0, 1]); R = []
    for v in np.linspace(0, 1, [14, 6, 3][L]): lob = .004 * np.cos(a * 26) + .010 * np.sin(a * 3 + 1) * v + .006 * np.sin(a * 7) * v; R.append(r0 + d * (.055 * v ** .8 - .006 * np.exp(-(v / .08) ** 2) + lob)[:, None] - np.outer(np.full(nu, .27 * v), [0, 1, 0]))
    sk = loft(outside(R, .044)); sk.wfn = skirt_w(1.0, .74, False); o = [M, sk]
    for m in (M, sk):
        if L < 2: o += pipe(m, [.0075, .007][L], [7, 4][L], 1, sel=lambda p: not (abs(p[:, 1] - WAIST) < .004).all(), step=.016, inset=-.004)
    if L == 0:
        on = Onto([M, sk])
        for yb in np.linspace(1.40, 1.03, 9): q, N = on(np.array([[-.02, yb + .012, .6], [0, yb, .6], [.02, yb - .012, .6]]), lift=.002); o.append(sweep(q, FLAT(.005, .003), N, slot=2)); q, N = on(np.array([[.02, yb + .012, .6], [0, yb, .6], [-.02, yb - .012, .6]]), lift=.003); o.append(sweep(q, FLAT(.005, .003), N, slot=2))
    return o
def mail(L, key, sleeve, hem, full, ease=1.025):
    pin = (y > 1.43) | (HEADW > .3) | ((ARMS < .3) & (y < 1.0)); once('jubon', lambda: jubon(0)); P = loose(key, over('jubon', .007, .013), 30, BODICE(fa=1.0), ease=ease, pin=pin, thick=.012, soft=.95, g=4., steps=70)
    M = cut(L, P, fine=True); M.clip(field(M, neckline(.070, 1.43, 1.484))); t = field(M, limb(ARM, *sleeve)); M.clip(t); level(M, WAIST); M.uv_by(limb_axes(M, ['arm'])); arm_pattern(M)
    H = once(key + 'H', lambda: fall(resample(loop_ring(level(cut(0, P, True), WAIST), WAIST, 200, sel=None), 96), WAIST - hem, full, 1.04, sdf('A', (.014, 0, .040)), nv=41, seed=5, pleats=9, bu=.95, bv=.97, amp=.006)); sk = sheet(H, L, rim=0)
    sk.clip(sk.P[:, 1] - (hem + .012 + .022 * tri(ang(sk) * 22)) if L == 0 else np.ones(len(sk.P))); sk.uv_tube([0, 0, 0], [0, 1.5, 0], R=.20); u, v = sk.UV[..., 0], sk.UV[..., 1]; sk.PU = np.stack([.502 + .496 * np.clip(np.abs(u) / .64, 0, 1), np.clip((v - .5) / .5, 0, 1)], -1); sk.wfn = skirt_w(1.0, .74); return [M.rim(.003), sk.rim(.003)]
@garment(layer=4, slots=[slot('mail', 'mail', '#9a9384', True, pattern='ringmail', uv=1), slot('edge', 'leather', '#4a3220')], hide=.06, erode=1)
def cota(L):   # riveted mail to the thigh, sleeves to the elbow, a dagged hem
    return mail(L, 'cota', (UA, .92), .76, 1.55) + [q for q in pipe(collar(L, .030, .013), .0035, 5, 1)] + [collar(L, .030, .013)]
# ================================================================== plate: munition breast and back, hammered, worn
def torso_plate(front, L, e=.022, y0=1.03, y1=1.395, seed=3, globe=.016, lame=0):
    nu, nv = [(96, 26), (40, 11), (20, 6)][L]; a = np.arange(nu) / nu * 2 * PI; R = []; up = .9
    for yy in np.linspace(y1 + .045, y0, nv):
        q = smooth_ring(hull_ring(yy, nu, e, TRUNK & (np.abs(x) < .2), .03), 3); c = np.array([0, yy, 0]); f = ss(.02, .10, q[:, 2]) if front else ss(.0, -.08, q[:, 2]); g = np.exp(-((yy - 1.19) / .11) ** 2) * globe + .010 * np.exp(-((yy - y0) / .018) ** 2); d = unit((q - c) * [1, 0, 1]); q = q + d * g * (1 if front else .4)
        if front: q[:, 2] += f * (.007 * np.exp(-(q[:, 0] / .012) ** 2) * ss(y0, y0 + .05, yy) * ss(1.40, 1.30, yy) + .003 * np.exp(-(q[:, 0] / .05) ** 2))
        R.append(q)
    R = np.array(R); R[1:-1] = .5 * R[1:-1] + .25 * (R[2:] + R[:-2]); m = loft(R); N = m.normals(); N *= np.sign((N * (m.P - [0, 1.2, 0])).sum(1).mean()); m.P = dent(m.P, N, seed, 9, .0035, .035) + N * (vnoise(m.P, 26, seed) * .0009)[:, None]
    X1, Y1, Z1 = m.P.T; sg = 1 if front else -1; side = sg * (Z1 - .012) + .012; arm_ = .118 + .115 * ss(1.345, 1.215, Y1) + .012 * ss(1.36, 1.44, Y1) - np.abs(X1); top = (1.372 + 1.1 * X1 ** 2 if front else 1.425 - .4 * X1 ** 2) - Y1
    m.clip(np.minimum(side * 1., arm_)); m.clip((1.372 + 1.1 * m.P[:, 0] ** 2 if front else 1.428 - .4 * m.P[:, 0] ** 2) - m.P[:, 1]); m.uv_tube([0, .6, .0], [0, 1.5, .0], R=.18); m.wfn = spine_w(1.05, 1.16); return m
def lames(r0, L, n, step, flare, slot_=0, wfn=None, arc=None, seed=1, ov=.012, closed=True):
    """articulated hoops hung from ring r0, each overlapping the one above"""
    o = []; c = r0.mean(0); d = unit((r0 - c) * [1, 0, 1])
    for k in range(n):
        R = [r0 + d * (flare * (k + v) * step + .0035 * (k % 2) + .004 * v - .003 * (v == 0)) - np.array([0, (k + v) * step - ov * (k > 0) * (v == 0), 0]) for v in ((0, .5, 1) if L < 2 else (0, 1))]; m = loft(R, closed=closed); m.slot = slot_; m.wfn = wfn; m.uv_tube([0, .6, .0], [0, 1.5, .0], R=.18)
        if arc is not None: m.clip(arc(m.P))
        if L == 0: o += pipe(m, .0026, 5, sel=lambda p: True, step=.016)
        o.append(m.rim(.004))
    return o
def spaudler(S, L, e=.026, n=5, t0=-.36, t1=.50, slot_=0, rolled=True):
    """shoulder and upper arm in narrow lames that follow the arm: no great smooth shell"""
    sh, el = B.P['upperArm' + S], B.P['foreArm' + S]; ax = unit(el - sh); out_ = unit(np.array([SG[S], .25, 0]) - ax * (np.array([SG[S], .25, 0]) @ ax)); fw = np.cross(ax, out_); nu = [22, 12, 7][L]; o = []; ts = np.linspace(t0, t1, n + 1)
    def sec(t, k, v):   # an arc over the outside of the arm
        half = 1.35 - .25 * ss(.1, t1, t); a = np.linspace(-half, half, nu); rad = (.066 - .012 * ss(0, .5, t)) * ss(-.95, .05, t) ** .6 + e * .62 + .0028 * (k % 2) + .004 * v; dr = np.outer(np.cos(a), out_) + np.outer(np.sin(a), fw) * 1.10; return sh + ax * t * .27 + dr * rad
    for k in range(n):
        R = [sec(ts[k] + (ts[k + 1] - ts[k]) * v - (.02 if k and v == 0 else 0), k, v) for v in ((0, .33, .7, 1) if L == 0 else (0, 1))]; m = loft(np.array(R), closed=False, flip=S == 'L'); N = m.normals(); m.P = dent(m.P, N, 7 + k + (S == 'L') * 9, 2, .003, .025) if L == 0 else m.P; m.slot = slot_
        q = ss(-.1, .5, ts[k]); m.wfn = rigid_w(('clav' + S, .55 * (1 - q)), ('shl' + S, .45 * (1 - q)), ('upSw' + S, q)) ; m.uv_tube(el, sh)
        if L == 0: o += pipe(m, .0028, 5, step=.016)
        o.append(m.rim(.004))
    return o
def gorget(L, slot_=0, e=.022):
    nu = [72, 32, 14][L]; k = [5, 3, 2][L]; o = []
    a = loft([yoke(10 + 12 * v, 48 + 13 * v, 46 + 16 * v, e - .003 + .002 * v, nu) for v in np.linspace(1, 0, k)]); b = loft([yoke(13 - 44 * v, 48 - 21 * v, 46 - 56 * v, e + .003 + .006 * v, nu, smooth=5) for v in np.linspace(0, 1, [8, 4, 3][L])])
    for m in (a, b):
        m.slot = slot_; m.wfn = rigid_w(('chest', .85), ('neck', .15)) if m is b else rigid_w(('neck', .55), ('chest', .45)); m.uv_tube([0, 1.3, .01], [0, 1.6, .01], R=.1)
        if L < 2: o += pipe(m, .0036, 5, sel=(lambda p: p[:, 1].mean() > 1.495) if m is a else (lambda p: p[:, 1].mean() < 1.47), step=.014)
        o.append(m.rim(.004))
    return o
def breast_back(L, back=True, seed=3, e=.022, edge=0, y0=1.03):
    f = torso_plate(True, L, e, y0, seed=seed); o = [f]
    if back: o.append(torso_plate(False, L, e, y0, seed=seed + 1))
    pp = []
    for m in o:
        if L < 2: pp += pipe(m, [.0048, .005][L], [7, 4][L], edge, sel=lambda p: p[:, 1].max() - p[:, 1].min() > .005, step=.013, inset=.001)
    return [m.rim(.005) for m in o] + pp, o
def shoulder_straps(on, L, slot_=2, bslot=1, w=.032):
    o = []
    if L > 1: return o
    for s in (-1, 1):
        p = np.array([[s * .098, 1.335, .22], [s * .105, 1.395, .17], [s * .112, 1.48, .06], [s * .112, 1.50, -.02], [s * .105, 1.44, -.16], [s * .098, 1.37, -.2]]); d = np.array([[0, 0, -1], [0, -.5, -1], [0, -1, -.25], [0, -1, .1], [0, -.5, 1], [0, 0, 1]], float); P2 = line(p, [18, 8][L]); t = np.linspace(0, 5, len(P2)); D2 = unit(np.stack([np.interp(t, np.arange(6), d[:, k]) for k in range(3)], 1)); q, N = on(P2, D2, .002)
        for _ in range(2): q[1:-1] = .5 * q[1:-1] + .25 * (q[:-2] + q[2:])
        o.append(sweep(q, FLAT(w, .004), N, slot=slot_, wfn=rigid_w(('chest', .8), ('clav' + 'RL'[s > 0], .2))))
        if L == 0: o += buckle(q[1] + N[1] * .003, N[1], unit(q[2] - q[0]), w + .008, .03, .0026, bslot, rigid_w(('chest', 1)))
    return o
STEEL = [slot('steel', 'steel', '#8f897c', True), slot('trim', 'steel', '#757065'), slot('strap', 'leather', '#3a2416')]
@garment(layer=5, slots=STEEL, hide=.09, erode=2)
def cuirass(L):   # a captain's harness: breast and back with rolled edges, gorget, laminated shoulders, fauld and tassets
    o, pl = breast_back(L); nu = [72, 32, 14][L]; r0 = smooth_ring(hull_ring(1.035, nu, .034, TRUNK, .03), 3); W = skirt_w(1.03, .78, False); o += lames(r0, L, 4, .036, .30, 0, W) + gorget(L, 0)
    for S in 'LR': o += spaudler(S, L)
    return o + tassets(L, r0) + shoulder_straps(Onto(pl), L)
def tassets(L, r0, n=3, step=.05, top=.90):
    o = []; c = r0.mean(0); nu = len(r0); a = np.arange(nu) / nu * 2 * PI
    for S in (1, -1):
        for k in range(n):
            th = np.linspace(.18, 1.25, [12, 7, 4][L]) * S; R = []
            for v in (0, .5, 1):
                yy = top + .018 - (k + v) * step + (.012 if k and v == 0 else 0); rr = .185 + .012 * (k + v) + .003 * (k % 2); tt = th * (1 - .05 * (k + v)) ; R.append(np.stack([c[0] + np.sin(tt) * rr * 1.03, np.full(len(th), yy) - .012 * (k == n - 1) * v * np.cos((np.abs(tt) - .7) * 2), c[2] + np.cos(tt) * rr * .88], 1))
            m = loft(np.array(R), closed=False, flip=S < 0); m.slot = 0; s_ = 'L' if S > 0 else 'R'; m.wfn = rigid_w(('thigh' + s_, .55), ('skirtF', .25), ('hips', .2)); m.uv_tube([0, .6, 0], [0, 1.5, 0], R=.18)
            if L == 0: o += pipe(m, .003, 5, step=.016)
            o.append(m.rim(.004))
    return o
# ================================================================== cloaks
def smooth_line(p, k=4):
    for _ in range(k): p[1:-1] = .5 * p[1:-1] + .25 * (p[:-2] + p[2:])
    return p
def cloak_drape(rmax, half=1.75, arc=3.3, r0=.17, nu=97, nv=57, infl=(.032, .034, .012), ring_=(4, 42, 40), ease=.03, steps=330, seed=2, key=None, sweepback=0., tilt=0.):
    """a part-circle of cloth hung from the neck over the shoulders. half: where its front edges start, radians from the spine; arc: angle of the cut circle (pi = half circle); rmax - r0: length"""
    a = np.linspace(-1, 1, nu); top = smooth_line(yoke(ring_[0], ring_[1], ring_[2], ease, nu, a=a * half)); k_ = ss(.72, 1., np.abs(a))[:, None]; top = top + k_ * np.array([0, -.026, 0]) + k_ * .012 * unit((top - [0, 0, .01]) * [1, 0, 1]); c = top.mean(0); c[2] = -.02
    r = np.random.default_rng(seed); dr = np.stack([np.sin(a * half), 0 * a, -np.cos(a * half)], 1); w = sum(np.sin(n * a * 2.4 + r.random() * 6.28) * k for n, k in ((5, 1.), (8, .8), (13, .5))) / 2; t = np.linspace(0, 1, nv); ln = rmax - r0; rows = [top]
    for v in t[1:]: s_ = ln * v; rows.append(top + dr * (min(s_, .16) * .9 + max(s_ - .16, 0) * .28 + .02 * w * min(1, v * 5))[:, None] + np.outer(np.full(nu, -(min(s_, .16) * .25 + max(s_ - .16, 0) * .955)), [0, 1, 0]))
    P = np.array(rows); rr = r0 + ln * t; L_ = np.linalg.norm(np.diff(top, axis=0), axis=1); lu = np.zeros((nv, nu)); lu[:, :-1] = np.outer(rr, np.full(nu - 1, arc / (nu - 1))); lu[:, -1] = lu[:, -2]; k0 = L_.sum() / arc / r0; lu *= np.where(t < .15, 1 + (k0 - 1) * (1 - t / .15), 1)[:, None]; lv = np.full((nv, nu), ln / (nv - 1)); E, L0, S1 = grid_links(nv, nu, False, lu, lv, .80, .86, .3); pin = np.zeros(nv * nu, bool); pin[:nu] = True
    Wh = B.W; col = sdf('H', infl); an = np.tile(np.arange(nu), nv); ml = np.repeat(t * ln * 1.01, nu); back = (lambda p, s: np.array([0, 0, -1.4 * (1 - ss(.45, .7, s))])) if sweepback else None
    return drape(P.reshape(-1, 3), E, L0, S1, pin, col, .006, steps, mu=.5, tether=(an, ml), wind=back, g=3.4, damp=.98).reshape(nv, nu, 3)
def mantle_w(lift=.72):
    """cloak bones down the back; what lies on the upper arm also rides with it"""
    def f(P, Wb): W = cloak_w(P, Wb); a = lift * ss(.17, .235, np.abs(P[:, 0])) * ss(1.44, 1.36, P[:, 1]) * ss(1.0, 1.2, P[:, 1]); W *= (1 - a)[:, None]; W[:, BI['upSwL']] += a * (P[:, 0] > 0); W[:, BI['upSwR']] += a * (P[:, 0] <= 0); return W
    return f
def to_bind(H, wfn):
    s = H.shape; P = H.reshape(-1, 3); return unhang(P, wfn(P, None)).reshape(s)
def cloak_mesh(L, H, W, slot_=0, hem=None, st=None):
    Hb = once(('bind', id(H)), lambda: to_bind(H, W)); m = sheet(Hb, L, closed=False, rim=0, st=st or [(2, 1), (4, 3), (8, 8)]); ms = len(m.P)
    Pr = np.concatenate([H]); wp = m.P.copy(); ho = cKDTree(Hb.reshape(-1, 3)).query(wp)[1]; Wv = W(H.reshape(-1, 3), None)[ho]; m.slot = slot_; m.pattern(0, m.UV[..., 0].max(), m.UV[..., 1].min(), 0); T_ = cKDTree(Hb.reshape(-1, 3)); WW = W(H.reshape(-1, 3), None); m.wfn = lambda P, Wb: WW[T_.query(P)[1]]; return m
def cloak_cord(L, m, slot_=1, r=.0035, sag=.03, tassel=True):
    nv, nu = m.grid; P = m.P[:nv * nu].reshape(nv, nu, 3); a, b = P[1, 0], P[1, -1]; n = [17, 7, 4][L]; t = np.linspace(0, 1, n); ln = a * (1 - t)[:, None] + b * t[:, None]; ln[:, 1] -= sag * np.sin(t * PI); on = Onto((), False); q, N = on(ln * [1, 1, 0] + [0, 0, .6], lift=.040); q[0], q[-1] = a, b; ok = q[:, 2] < .25; q[:, 2] = np.interp(t, t[ok], q[ok, 2]); q[:, 1] = ln[:, 1]; q[:, 0] = ln[:, 0]; q[1:-1] = .5 * q[1:-1] + .25 * (q[2:] + q[:-2]); W = rigid_w(('chest', 1)); o = [sweep(q, RND(r, [6, 4, 3][L]), N, slot=slot_, wfn=W)]
    if L == 0: o += [studs(np.array([p + [0, 0, .004] for p in (a, b)]), np.array([[0, .1, 1.]] * 2), .012, .007, slot_, W, 8)[0]]
    return o
CLOAK = [slot('cloth', 'wool', '#3a1512', True), slot('cord', 'plait', '#b09a62'), slot('lining', 'linen', '#3a2a20')]
@garment(layer=7, slots=CLOAK, hide=0)
def cape(L):   # the Spanish capa to below the hip, a half circle thrown behind the shoulders
    H = once('cape', lambda: cloak_drape(.86, half=1.95, arc=3.6, seed=2, infl=(.044, .050, .016), ease=.036)); m = cloak_mesh(L, H, mantle_w()); c = cloak_cord(L, m); return [m.rim(.005)] + c

LONG_ = [(2, 1), (4, 3), (8, 8)]
@garment(layer=7, slots=CLOAK, hide=0)
def cloak(L):   # long riding cloak to the calf, heavy wool: the governor's and the men of Chile
    H = once('cloak', lambda: cloak_drape(1.27, half=2.0, arc=3.3, seed=4, nu=113, nv=77, infl=(.042, .046, .014), steps=380)); m = cloak_mesh(L, H, mantle_w(), st=LONG_); c = cloak_cord(L, m); return [m.rim(.006)] + c + fold_collar(L)
@garment(layer=7, slots=CLOAK[:2], hide=0)
def cape_ragged(L):   # what two years on the coast leave of a cloak: hem eaten away, a tear
    H = once('cape_r', lambda: cloak_drape(.84, half=1.8, arc=3.2, seed=11, infl=(.040, .048, .016), ease=.034)); m = cloak_mesh(L, H, mantle_w()); return rag(m, L, H) + cloak_cord(L, m0_(L, H), tassel=False)
def m0_(L, H): return cloak_mesh(L, H, mantle_w())
def rag(m, L, H, deep=.10, n=5):
    """eats the hem of a sheet: uneven notches, long tears between warp threads; keeps pattern uv"""
    Hb = once(('bind', id(H)), lambda: to_bind(H, mantle_w())); nv, nu = H.shape[:2]; k = cKDTree(Hb.reshape(-1, 3)).query(m.P)[1]; v = (k // nu) / (nv - 1); u = (k % nu) / (nu - 1); nz = vnoise(np.stack([u * 14, 0 * u, 0 * u], 1), 1, 3) * .5 + vnoise(np.stack([u * 41, 0 * u, 0 * u], 1), 1, 5) * .35; f = 1 - deep - deep * nz - v
    for c, w, d in ((.22, .010, .30), (.47, .008, .22), (.71, .012, .34), (.9, .008, .2)): f = np.minimum(f, np.maximum(np.abs(u - c) - w * ss(1 - d, 1, v) * 2, (1 - d) - v))
    if L < 2: wf = m.wfn; m.clip(f + .002); m.wfn = wf
    m.uv_planar(); return [m.rim(.003)]
def fold_collar(L, slot_=0, e=.046, w=.05, fab=None):
    nu = [64, 28, 12][L]; a = np.linspace(-2.05, 2.05, nu); R = [smooth_line(yoke(*[f0 + (f1 - f0) * v for f0, f1 in zip((14, 56, 52), (-4, 33, 24))], e + .010 * np.sin(v * PI) + .004 * v, nu, a=a)) for v in np.linspace(0, 1, [7, 4, 2][L])]; m = loft(np.array(R), closed=False); m.slot = slot_; m.wfn = mantle_w(); return [m.rim(.005)]
@garment(layer=7, slots=[slot('cloth', 'wool', '#e6dfcf', True, pattern=None), slot('cord', 'plait', '#b8a36a'), slot('lining', 'linen', '#d8ceb8')], hide=0)
def mantle_santiago(L):   # the white mantle of a knight of Santiago, red sword-cross on the left shoulder (pattern 'santiago')
    H = once('santiago', lambda: cloak_drape(1.33, half=2.35, arc=3.9, seed=6, nu=129, nv=77, infl=(.050, .060, .026), steps=380)); m = cloak_mesh(L, H, mantle_w(), st=LONG_); c = cloak_cord(L, m, r=.005, sag=.06); return [m.rim(.005)] + c + fold_collar(L)
# ================================================================== hose, breeches, shirts
def legs(L, key, off, taut, top, lo, ease=1.08, infl=0., thick=.005, fold=None, steps=120, soft=.8, g=3.):
    """leg wear from the waist to field `lo`>0 (limb(LEG, ...)); arms always cut away"""
    reg = np.minimum(np.minimum(np.where(LEGS > .2, 1, 1.06 - y), .35 - ARMS), np.where(y > 1.06, -1, 1)); P = loose(key, off, taut, reg, ease=ease, pin=(y > 1.0) | (lo < .03), infl=infl, thick=thick, steps=steps, soft=soft, g=g); M = cut(L, P); M.clip(field(M, top - y)); M.clip(field(M, .3 - ARMS)); M.clip(field(M, lo)); M.uv_by(limb_axes(M, ['leg'])); return M
@garment(layer=1, slots=[slot('cloth', 'wool', '#2a2522', True)], hide=.03)
def hose(L):   # bias-cut wool hose, waist to ankle, wrinkled at knee and ankle
    return [legs(L, 'hose', .004, 2, 1.0, limb(LEG, SH, .95), ease=1.035, thick=.0035, steps=70)]
def puffs(k0, k1, full): return lambda B_: .010 + full * np.where(LEGS > .3, ss(k1, k1 - .16, sum(np.where(LEG[S] > .3, TH[S], 0) for S in 'LR')) * ss(-.2, .2, sum(np.where(LEG[S] > .3, TH[S], 0) for S in 'LR')), ss(1.02, .9, y))
def knee_band(L, t, seg='TH', e=.013, slot_=0, h=.022):
    o = []; A = {'TH': ('thigh', 'shin'), 'SH': ('shin', 'foot')}[seg]; nu = [28, 14, 8][L]
    for S in 'LR': a, b = B.P[A[0] + S], B.P[A[1] + S]; ax = unit(b - a); ln = np.linalg.norm(b - a); R = [hull_slice(a + ax * (ln * t + d), -ax, [0, 0, -1], nu, e + k, LEG[S] > .5, .016) for d, k in ((-h / 2, -.002), (-h / 2 + .003, .002), (h / 2 - .003, .002), (h / 2, -.002))]; m = loft(np.array(R)); m.slot = slot_; o.append(m)
    return o
@garment(layer=2, slots=[slot('cloth', 'wool', '#3a2c24', True), slot('band', 'wool', '#2a201a')], hide=.06, erode=2)
def breeches(L):   # calzas enteras, upper stocks: easy at the hip, drawn into a band above the knee. Not the later pumpkin hose
    return [legs(L, 'breeches', puffs(0, .84, .012), 22, 1.012, limb(LEG, TH, .76), ease=1.06, thick=.010, g=2.).rim(.005)] + knee_band(L, .765, e=.011, slot_=1)
@garment(layer=2, slots=[slot('cloth', 'velvet', '#1d1712', True), slot('band', 'velvet', '#14100d')], hide=.07, erode=2)
def breeches_paned(L):   # court hose: panes over a contrasting silk (pattern 'panes:#cloth,#silk')
    M = legs(L, 'paned', puffs(0, .66, .026), 20, 1.012, limb(LEG, TH, .60), ease=1.06, thick=.016); M.pattern(-.30, .30, .30, .90); return [M.rim(.005)] + knee_band(L, .605, e=.013, slot_=1)
@garment(layer=2, slots=[slot('cloth', 'linen', '#a8977a', True), slot('band', 'linen', '#8a7a60')], hide=.06, erode=2)
def calzones(L):   # a mariner's wide linen breeches, open below the knee
    M = legs(L, 'calzones', lambda B_: .012 + .034 * np.where(LEGS > .3, ss(.0, .9, sum(np.where(LEG[S] > .3, TH[S], 0) for S in 'LR')), .2), 14, 1.012, limb(LEG, SH, .16), ease=1.10, thick=.012, soft=.9); return [M.rim(.004)]
@garment(layer=2, slots=[slot('cloth', 'linen', '#7d6c54', True), slot('patch', 'wool', '#5a4636')], hide=.06, erode=2)
def breeches_ragged(L):   # the same after seven months on Gallo: legs torn off at different heights, patched
    ph = sum(np.where(LEG[S] > .3, 1, 0) * np.arctan2(x - B.P['shin' + S][0], z) for S in 'LR'); j = .05 * vnoise(X, 34, 4) + .04 * vnoise(X, 70, 9); cutl = np.where(x > 0, .13, -.02); lo = np.minimum(limb(LEG, SH, .22), np.where(LEGS > .3, np.where(x > 0, .14, .0) + j - sum(np.where(LEG[S] > .3, SH[S], 0) for S in 'LR'), 1.))
    M = legs(L, 'calz_r', lambda B_: .010 + .026 * np.where(LEGS > .3, ss(.0, .9, sum(np.where(LEG[S] > .3, TH[S], 0) for S in 'LR')), .2), 12, 1.012, lo, ease=1.10, thick=.010, soft=.9); M.pattern(-.35, .35, .30, .95); o = [M.rim(.003)]
    if L < 2:
        on = Onto([M])
        for c, n_, s_ in (([.125, .62, .3], [0, 0, -1], .045), ([-.10, .74, .3], [0, 0, -1], .038), ([-.28, .60, -.05], [1, 0, 0], .04)): o += patch(on, c, n_, s_, 1, L)
    return o
def patch(on, c, d, s_, slot_, L, rot=.25):
    """a darn: a square of other cloth lying on the garment, stitched round the edge"""
    d = np.array(d, float); u = unit(np.cross([0, 1, 0], d)); v = np.cross(d, u); u, v = u * np.cos(rot) + v * np.sin(rot), v * np.cos(rot) - u * np.sin(rot); g = np.linspace(-1, 1, [6, 3][L]); P = np.array([[np.array(c) + u * a * s_ * (1 + .1 * np.sin(b * 3)) + v * b * s_ * 1.15 for a in g] for b in g]); q, N = on(P.reshape(-1, 3), d, .003); m = loft(q.reshape(len(g), len(g), 3), closed=False, flip=True); n_ = m.normals(); m = m if (n_ * N).sum() > 0 else loft(q.reshape(len(g), len(g), 3), closed=False); m.slot = slot_; o = [m.rim(.004)]
    if L == 0:
        for e in (0, -1):
            for E_ in (q.reshape(6, 6, 3)[e], q.reshape(6, 6, 3)[:, e]): t = line(E_, 9); k = np.array([on.t and p for p in t]); o += [sweep(np.array([p - unit(np.cross(d, E_[-1] - E_[0])) * .005, p + unit(np.cross(d, E_[-1] - E_[0])) * .005]) - d * .002, FLAT(.0022, .0015), -d, slot=slot_) for p in k[1:-1]]
    return o
def shirt(L, key, top=(.072, 1.415, 1.475), v=.17, hem=.80, sl=(FA, .93), sleeve=.026, full=1.45, tear=0.):
    pin = (np.hypot(x, z - NZ) < .085) & (y > 1.40) | (HEADW > .3) | ((ARMS < .3) & (y < 1.0)) | ((ARMS > .3) & (sum(np.where(ARM[S] > .3, FA[S], 0) for S in 'LR') > .90)); arm_ = sum(np.where(ARM[S] > .3, 1, 0) for S in 'LR')
    P = loose(key, lambda B_: .009 + sleeve * on_limb(ARM, UA, .05, .7) * (1 - .9 * on_limb(ARM, FA, .55, .92)), 14, BODICE(fa=1.0), ease=lambda B_: 1.02 + .20 * arm_, pin=pin, thick=.008, soft=.92, g=4., steps=160); M0 = lambda l: level(cut(l, P, l == 0), WAIST)
    M = cut(L, P, True); M.clip(field(M, neckline(*top))); M.clip(field(M, np.where((z > .03) & (ARMS < .5), np.abs(x) - .034 * ss(1.43 - v, 1.44, y), 1)))
    t = limb(ARM, *sl); t = t + (.10 * vnoise(X, 30, 8) + .06 * vnoise(X, 60, 2)) * (np.abs(t) < .3) * tear; M.clip(field(M, t)); level(M, WAIST); M.uv_by(limb_axes(M, ['arm'])); arm_pattern(M)
    H = once(key + 'H', lambda: fall(resample(loop_ring(M0(0), WAIST, 200), 96), WAIST - hem, full, 1.12, sdf('A', (.016, 0, .036)), nv=33, seed=8, pleats=13, bu=.9, bv=.92, amp=.008)); sk = sheet(H, L, rim=0); sk.wfn = skirt_w(1.0, .76)
    if tear and L < 2: a = ang(sk); sk.clip(sk.P[:, 1] - hem - .03 - .05 * vnoise(np.stack([np.cos(a), np.sin(a), 0 * a], 1), 4.3, 5) - .025 * vnoise(np.stack([np.cos(a), np.sin(a), 0 * a], 1), 12, 6)); pass
    sk.uv_tube([0, 0, 0], [0, 1.5, 0], R=.2); sk.PU = np.stack([.502 + .496 * np.clip(np.abs(sk.UV[..., 0]) / .64, 0, 1), np.clip((sk.UV[..., 1] - .75) / .25, 0, 1)], -1); sk.wfn = skirt_w(1.0, .76); return M, sk
LINEN = [slot('linen', 'linen', '#ded3ba', True), slot('tie', 'plait', '#b8a888')]
def shirt_trim(M, L): return pipe(M, .0042, 5, 0, sel=lambda p: p[:, 1].mean() > 1.3, step=.014) if L < 2 else []
@garment(layer=3, slots=LINEN, hide=.05, erode=1)
def shirt_(L):   # camisa: full sleeves gathered at the wrist, open at the throat, tail over the breeches
    M, sk = shirt(L, 'camisa'); return shirt_trim(M, L) + [M.rim(.003), sk.rim(.003)] + cuffs(L, 0, .90, .955, .009, .003)
@garment(layer=3, slots=LINEN, hide=.05, erode=1)
def shirt_rolled(L):   # a mariner's shirt, sleeves rolled above the elbow
    M, sk = shirt(L, 'camisa', sl=(FA, .10), v=.20); o = shirt_trim(M, L)
    for S in 'LR': e, h, u = B.P['foreArm' + S], B.P['hand' + S], B.P['upperArm' + S]; ax = unit(h - e); n_ = [26, 14, 8][L]; R = [hull_slice(e + ax * (.022 + dx), -ax, [0, 0, -1], n_, .016 + k, ARM[S] > .5, .018) for dx, k in ((-.030, .004), (-.024, .013), (-.012, .015), (.0, .013), (.010, .016), (.020, .011), (.022, .0))]; o.append(loft(np.array([r_ for r_ in R if r_ is not None])))
    return o + [M.rim(.003), sk.rim(.003)]
@garment(layer=3, slots=LINEN, hide=.05, erode=1)
def shirt_ragged(L):   # Gallo: salt-stiff, sleeves torn at the elbow, hem gone to ribbons
    M, sk = shirt(L, 'camisa', sl=(FA, .32), v=.22, tear=1.); return shirt_trim(M, L) + [M.rim(.002), sk.rim(.002)]
# ================================================================== jerkins, coats
LEA = [slot('leather', 'suede', '#7a5431', True), slot('welt', 'leather', '#4a3018'), slot('buttons', 'leather', '#2e1d10')]
def jerkin(L, key='cuera', skirt_=.20, v=.10, wings=True, closed=True, lay=None, e=.019, top=(.078, 1.405, 1.474), full=1.42):
    M = shell(L, lambda B_: e + 0 * y, taut=26, mask=BODICE() > 0, fold=lambda B_, P: .003 * vnoise(P * [1, 1.6, 1], 18, 6) + .0045 * np.sin(P[:, 1] * 95 + 5 * vnoise(P, 7, 2)) * ss(1.10, 1.03, P[:, 1]), fine=True); M.clip(field(M, neckline(*top))); M.clip(field(M, limb(ARM, UA, .02))); level(M, WAIST)
    if v: M.clip(np.where((M.P[:, 2] > .0), np.abs(M.P[:, 0]) - .035 * ss(1.43 - v, 1.43, M.P[:, 1]), 1))
    M.uv_by(limb_axes(M, ['arm'])); nu = [96, 40, 16][L]; r0 = resample(loop_ring(M, WAIST, 200, sel=field(M, ARMS) < .3), nu); a = np.arange(nu) / nu * 2 * PI; d = unit((r0 - r0.mean(0)) * [1, 0, 1]); R = []
    for t in np.linspace(0, 1, [9, 5, 2][L]): R.append(r0 + d * ((full * 1.05 - 1.05) / 6.28 * t ** .8 + .008 * np.sin(a * 9 + 1) * t + .005 * np.sin(a * 14) * t - .004 * np.exp(-(t / .08) ** 2))[:, None] - np.outer(np.full(nu, skirt_ * t), [0, 1, 0]))
    sk = loft(outside(R, .040)); sk.clip(np.where(sk.P[:, 2] > 0, np.abs(sk.P[:, 0]) - .004 - .035 * (WAIST - sk.P[:, 1]), 1) if L < 2 else np.ones(len(sk.P))); sk.uv_tube([0, 0, 0], [0, 1.5, 0], R=.2); sk.wfn = skirt_w(1.0, .78, False); o = [M, sk]
    if L < 2:
        for m in (M, sk): o += pipe(m, .0034, 5, 1, sel=lambda p: not (np.abs(p[:, 1] - WAIST) < .004).all(), step=.014)
    if wings and L < 2:
        for S in 'LR': o += wing(S, L)
    if L == 0:
        on = Onto([M]); q, N = front_line(on, 0, 1.43 - v - .01, 1.02, 11); o += [strap(on, [[0, 1.43 - v, .5], [0, 1.2, .5], [0, 1.0, .5]], .004, .0012, 1, None, 16)] + studs(q + [.011, 0, 0], N, .0058, .005, 2, spine_w(), 7)
        o += [sweep(np.array([p + [-.012, 0, .002], p + [0, .0, .004], p + [.012, 0, .003]]), FLAT(.003, .002), n_, slot=1) for p, n_ in zip(q, N)]
    return [m.rim(.005) if i < 2 else m for i, m in enumerate(o)]
def wing(S, L, slot_=0, e=.030, w=.045):
    """a little stiff cap over the sleeve head, cut in tabs"""
    sh, el = B.P['upperArm' + S], B.P['foreArm' + S]; ax = unit(el - sh); out_ = unit(np.array([SG[S], .25, 0]) - ax * (np.array([SG[S], .25, 0]) @ ax)); fw = np.cross(ax, out_); nu = [40, 14][L]; a = np.linspace(-1.5, 1.5, nu); tb = (a * 2.6) % 1; R = [sh + ax * (-.022 + w * t * (1 - .12 * np.exp(-(np.minimum(tb, 1 - tb) / .08) ** 2) * (t > .5)))[:, None] * 1. + (np.outer(np.cos(a), out_) + np.outer(np.sin(a), fw) * 1.08) * (.068 + .012 * t)  for t in (np.zeros(nu), np.full(nu, .5), np.ones(nu))] if False else [sh + np.outer(-.022 + w * t - .010 * t * np.exp(-(np.minimum(tb, 1 - tb) / .08) ** 2), ax) + (np.outer(np.cos(a), out_) + np.outer(np.sin(a), fw) * 1.08) * (.066 + .014 * t + (e - .03)) for t in (0, .5, 1)]; m = loft(np.array(R), closed=False, flip=S == 'L'); m.slot = slot_; m.wfn = rigid_w(('clav' + S, .4), ('shl' + S, .35), ('upSw' + S, .25)); return [m.rim(.005)]
@garment(layer=5, slots=LEA, hide=.07, erode=1)
def jerkin_(L):   # cuera: sleeveless buff-leather jerkin over shirt or mail sleeve, buttoned, short skirts, winged shoulders
    once('jubon', lambda: jubon(0)); return jerkin(L)
@garment(layer=5, slots=[slot('leather', 'suede', '#6b4a2c', True), slot('welt', 'leather', '#3a2616'), slot('patch', 'leather', '#4e331c')], hide=.07, erode=1)
def jerkin_torn(L):   # the same, open at the breast, patched, half its buttons gone
    o = jerkin(L, v=.26, wings=False)
    if L < 2: on = Onto(o[:2]); o += patch(on, [.10, 1.20, .6], [0, 0, -1], .034, 2, L) + patch(on, [-.11, 1.10, .6], [0, 0, -1], .028, 2, L, -.3) + patch(on, [.07, 1.25, -.6], [0, 0, 1], .045, 2, L)
    return o
@garment(layer=6, slots=[slot('cloth', 'velvet', '#7a2226', True), slot('rivets', 'gold', '#a88a50'), slot('strap', 'leather', '#2e1d12')], hide=.09, erode=1)
def brigandine(L):   # cloth outside, small plates inside: rows of rivets in threes, buckled in front
    once('jubon', lambda: jubon(0)); M = shell(L, .034, taut=34, mask=BODICE() > 0, fold=lambda B_, P: .0022 * np.abs(np.sin(P[:, 1] * PI / .046)) ** .5, fine=True); M.clip(field(M, neckline(.082, 1.40, 1.468))); M.clip(field(M, limb(ARM, UA, -.02))); level(M, WAIST); M.uv_by(limb_axes(M, ['arm']))
    nu = [96, 40, 16][L]; r0 = resample(loop_ring(M, WAIST, 200, sel=field(M, ARMS) < .3), nu); d = unit((r0 - r0.mean(0)) * [1, 0, 1]); R = [r0 + d * (.05 * t + .0022 * abs(np.sin(t * PI * 3)) ** .5)[:, None] * 1. - np.outer(np.full(nu, .14 * t), [0, 1, 0]) if False else r0 + d * (.05 * t + .0022 * abs(np.sin(t * PI * 3)) ** .5) - np.outer(np.full(nu, .14 * t), [0, 1, 0]) for t in np.linspace(0, 1, [10, 5, 2][L])]; sk = loft(outside(R, .044)); sk.wfn = skirt_w(1.0, .76, False); o = [M, sk]
    if L < 2:
        for m in (M, sk): o += pipe(m, .004, 5, 2, sel=lambda p: not (np.abs(p[:, 1] - WAIST) < .004).all(), step=.016)
    if L == 0:
        on = Onto([M, sk]); P, D = [], []
        for yy in np.arange(.885, 1.40, .046):
            for s_ in (1, -1):
                for xx in np.arange(-.20, .201, .050):
                    for dx, dy in ((-.006, 0), (.006, 0), (0, -.009)): P.append([xx + dx, yy + dy, .6 * s_]); D.append([0, 0, -s_])
        q, N = on(np.array(P), np.array(D, float), .0005); k = (np.abs(N[:, 2]) > .45) & (np.hypot(q[:, 0], q[:, 2]) < .24) & ~((np.abs(q[:, 0]) < .02) & (q[:, 2] > 0)); f = field_at(M, q, ARMS) < .35; k &= f; o += studs(q[k], N[k], .0034, .0022, 1, lambda P_, Wb: np.where((P_[:, 1] < 1.0)[:, None], skirt_w(1.0, .76, False)(P_, Wb), Wb), 5)
        for yy in (1.33, 1.24, 1.15, 1.06): p, n_ = on(np.array([[0, yy, .6]])); o.append(strap(on, [[-.035, yy, .6], [0, yy, .6], [.03, yy, .6]], .020, .004, 2, None, 5)); o += buckle(p[0] + n_[0] * .004, n_[0], np.array([0, 1., 0]), .024, .026, .002, 1)
    return [m.rim(.006) if i < 2 else m for i, m in enumerate(o)]
def field_at(M, q, f): t, w, _ = closest_bary(q, B.X, B.T); return (np.asarray(f)[t] * w).sum(1)
@garment(layer=5, slots=STEEL, hide=.08, erode=2)
def breastplate(L):   # peto: an old breast and back, dented, over whatever a man had
    o, pl = breast_back(L, seed=21, e=.026); nu = [72, 32, 14][L]; r0 = smooth_ring(hull_ring(1.035, nu, .036, TRUNK, .03), 3); return o + lames(r0, L, 2, .036, .30, 0, skirt_w(1.03, .78, False)) + shoulder_straps(Onto(pl), L)
def robe(L, key, seam, hem, full, e=.018, cin=None, sleeves=None, top=(.070, 1.43, 1.482), gather=1.0, infl=.012, nu=128, nv=73, pleats=12, steps=300, top_field=None, arm=None, wf=None, bv=.8):
    """long coats and habits: a close yoke down to height `seam`, cloth falling free from there to `hem`, optionally belted. cin: [(distance below seam from, to, slack)]"""
    once('jubon', lambda: jubon(0)); a = limb(ARM, FA, .9) if arm is None else arm
    def body_(l): M = shell(l, over('jubon', e - .010, e), taut=24, mask=np.minimum(BODICE(), 1) > 0, fold=lambda B_, P: .003 * vnoise(P * [1, .5, 1], 20, 7)); M.clip(field(M, neckline(*top))); M.clip(field(M, a)); level(M, seam); return M
    M = body_(L); M.uv_by(limb_axes(M, ['arm'])); H = once(key + 'H', lambda: (lambda b: fall(resample(loop_ring(b, seam, 200, sel=field(b, ARMS) < .3), nu), seam - hem, full, gather, sdf('A', (infl, 0, max(infl, .034)), sel=ARMS < .3, key='noarm'), nv=nv, seed=len(key), pleats=pleats, steps=steps, cinch=cin, bv=bv))(body_(0)))
    sk = sheet(H, L, rim=0, st=[(2, 1), (4, 4), (8, 8)]); sk.wfn = wf or robe_w(seam); return M, sk, H
def robe_w(seam):
    sw = skirt_w(.99, .72)
    def f(P, Wb):
        t = ss(1.04, .96, P[:, 1])[:, None]; c = ss(1.05, 1.30, P[:, 1]); up = dense(len(P), ('chest', c), ('spine', (1 - c))); hp = ss(1.06, .96, P[:, 1]); up = up * (1 - hp)[:, None]; up[:, BI['hips']] += hp; return sw(P, up)
    return f
def arm_w(P, Wb):
    """weights along the arm axis for wide sleeves"""
    W = np.zeros((len(P), len(BONES)))
    for S in 'LR':
        m = (P[:, 0] > 0) == (S == 'L'); u, f = B.along('upperArm' + S, 'foreArm' + S, P), B.along('foreArm' + S, 'hand' + S, P); a = ss(-.10, .30, u); b = ss(-.14, .14, f); W[:, BI['clav' + S]] += m * (1 - a); W[:, BI['upSw' + S]] += m * a * (1 - b); W[:, BI['foreSw' + S]] += m * a * b
    return W
def wide_sleeve(L, S, t0=.12, t1=.90, r1=.115, sag=.9, slot_=0, seed=1, r0=.0):
    """a hanging monastic sleeve: fits at the shoulder, opens to r1 at the wrist, the slack hangs down"""
    sh, el, ha = B.P['upperArm' + S], B.P['foreArm' + S], B.P['hand' + S]; nu = [36, 18, 10][L]; a = np.arange(nu) / nu * 2 * PI; R = []; g = np.random.default_rng(seed + (S == 'L')); ph = g.random(4) * 6.28; n_ = [20, 9, 4][L]; L1 = np.linalg.norm(el - sh); L2 = np.linalg.norm(ha - el)
    for v in np.linspace(0, 1, n_):
        s_ = (t0 * L1) + v * ((L1 - t0 * L1) + t1 * L2); p = sh + unit(el - sh) * s_ if s_ < L1 else el + unit(ha - el) * (s_ - L1); k = ss(L1 - .06, L1 + .06, s_); ax = unit(unit(el - sh) * (1 - k) + unit(ha - el) * k); base = hull_slice(p, -ax, [0, 1, 0], nu, .020 + r0, ARM[S] > .45, .016); c = base.mean(0); dn = unit(np.array([0, -1, 0]) - ax * (-ax[1])); rr = np.linalg.norm(base - c, axis=1); rt = rr + (r1 - rr) * v ** 1.3; d = unit(base - c); w = (np.sin(a * 5 + ph[0] + v * 2) + .7 * np.sin(a * 8 + ph[1])) * .007 * v; fl = np.sin(v * 26 + ph[2] + 1.5 * np.cos(a)) * .005 * (d @ -dn * .5 + .5); R.append(c + d * (rt + w + fl)[:, None] + dn * (r1 - rr.mean()) * sag * v ** 1.3)
    m = loft(np.array(R)); m.slot = slot_; m.wfn = arm_w; return [m.rim(.006)]
def panel(L, on, hw, yf, yb, slot_=0, lift=.006, wfn=None, hole=.085, flare=0.):
    """a long strip over both shoulders with a hole for the head: scapular, tabard"""
    nx = [15, 8, 5][L]; xs = np.linspace(-hw, hw, nx); f = np.linspace(yf, 1.40, [22, 10, 6][L]); b = np.linspace(1.40, yb, [22, 10, 6][L]); top = np.linspace(.09, -.07, [7, 5, 3][L]); P, D = [], []
    for yy in f: P += [[q * (1 + flare * (1.4 - yy)), yy, .7] for q in xs]; D += [[0, 0, -1.]] * nx
    for zz in top: P += [[q, 1.75, zz] for q in xs]; D += [[0, -1., 0]] * nx
    for yy in b: P += [[q * (1 + flare * (1.4 - yy)), yy, -.7] for q in xs]; D += [[0, 0, 1.]] * nx
    q, N = on(np.array(P), np.array(D), lift); nr = len(P) // nx; G_ = q.reshape(nr, nx, 3)
    for _ in range(4): G_[1:-1] = .5 * G_[1:-1] + .25 * (G_[2:] + G_[:-2]); G_[:, 1:-1] = .6 * G_[:, 1:-1] + .2 * (G_[:, 2:] + G_[:, :-2])
    N = N.reshape(nr, nx, 3); G_ = G_ + N * .004; m = loft(G_, closed=False); nn = m.normals()
    if (nn * N.reshape(-1, 3)).sum() < 0: m = loft(G_, closed=False, flip=True)
    m.clip(np.maximum(np.hypot(m.P[:, 0], m.P[:, 2] - NZ) - hole, 1.42 - m.P[:, 1])); m.uv_planar(); m.slot = slot_; m.wfn = wfn; return [m.rim(.005)]
def cowl(L, slot_=0, e=.030, rf=.012, rb=.034, f=(4, 40, 36)):
    """a hood thrown back: a soft roll round the neck, heavy and creased behind"""
    nu = [56, 26, 12][L]; p = yoke(*f, e, nu); p = smooth_ring(np.vstack([p]), max(2, nu // 8)); a = np.arange(nu) / nu * 2 * PI; bk = (np.cos(a) * .5 + .5); r = rf + (rb - rf) * bk ** 1.5; p = p + np.stack([0 * a, -.045 * bk ** 3, -.03 * bk ** 3], 1); n_ = [9, 6, 4][L]; t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)); o_ = unit((p - p.mean(0)) * [1, 0, 1]); up = np.cross(t, o_); up *= np.sign(up[:, 1:2]); th = np.arange(n_) / n_ * 2 * PI; R = [p + (o_ * np.cos(h) + up * np.sin(h) * 1.25) * (r * (1 + .12 * np.sin(a * 7 + h * 2) + .08 * np.sin(a * 13 - h)))[:, None] for h in th]; R = np.array(R + [R[0]]); m = loft(R); nn = m.normals(); m = m if ((m.P - np.tile(p, (n_ + 1, 1))) * nn).sum() > 0 else loft(R, flip=True); m.slot = slot_; m.wfn = rigid_w(('chest', .85), ('neck', .15)); o = [m]
    q = R[0][np.abs((a + PI) % (2 * PI) - PI) < .9] if False else None
    return o
def capelet(L, slot_=0, e=.026, lo=(-46, -6, -44), f=(6, 44, 42), seed=1):
    """shoulder piece of a hood or a short cape of fur"""
    nu = [80, 34, 14][L]; a = np.arange(nu) / nu * 2 * PI; R = [yoke(*[p + (q - p) * v for p, q in zip(f, lo)], e + .006 * v + .006 * v * np.sin(a * 9 + seed), nu, smooth=6) for v in np.linspace(0, 1, [10, 5, 3][L])]; m = loft(np.array(R)); m.slot = slot_; m.wfn = mantle_w(.45); return [m.rim(.005)]
@garment(layer=4, slots=[slot('wool', 'wool', '#e9e1cf', True), slot('belt', 'leather', '#2a1b11'), slot('scapular', 'wool', '#eee7d8')], hide=.30, erode=1)
def habit(L):   # Dominican: white wool tunic belted with leather, wide sleeves, scapular, white hood thrown back
    M, sk, H = robe(L, 'habit', 1.26, .075, 2.5, cin=[(.255, .285, .016)], arm=limb(ARM, UA, .22)); on = Onto([M, sk], False); o = [M.rim(.004), sk.rim(.006)]
    for S in 'LR': o += wide_sleeve(L, S)
    b = belt_on(L, on, 1.00, .030, 1, e=.0, bk=False); on = Onto([M, sk] + b, False); o += b + panel(L, on, .155, .17, .17, 2, .011, lambda P, Wb: robe_w(1.26)(P, Wb)); return o + capelet(L, 2) + cowl(L, 2)
@garment(layer=7, slots=[slot('wool', 'wool', '#17151a', True), slot('cord', 'plait', '#17151a')], hide=0)
def cappa(L):   # the black mantle of the Order of Preachers, open in front, black hood over the white
    H = once('cappa', lambda: cloak_drape(1.40, half=2.45, arc=3.7, seed=9, nu=129, nv=77, infl=(.056, .066, .03), ease=.050, steps=380)); m = cloak_mesh(L, H, mantle_w(.5), st=LONG_); return [m.rim(.006)] + capelet(L, 0, .052, (-34, -2, -40)) + cowl(L, 0, .060, .012, .038)
def button_row(on, L, y0, y1, n, slot_, wfn, r=.0052):
    if L: return []
    q, N = front_line(on, 0, y0, y1, n); return studs(q, N, r, .0045, slot_, wfn, 6)
@garment(layer=4, slots=[slot('cloth', 'wool', '#19171c', True), slot('linen', 'linen', '#ebe4d4'), slot('buttons', 'wool', '#0e0d10')], hide=.30, erode=1)
def cassock(L):   # a secular priest's black gown, buttoned to the foot, a line of white at the neck
    M, sk, H = robe(L, 'cassock', 1.02, .07, 2.3, gather=1.15, pleats=9); on = Onto([M, sk]); o = [M.rim(.004), sk.rim(.006)] + [collar(L, .034, .018)] + frill(L, 1, 1.0, .018, .25) + cuffs(L, 1, .89, .93, .020, .002)
    return o + button_row(on, L, 1.41, 1.04, 14, 2, spine_w()) + button_row(on, L, 1.0, .12, 24, 2, robe_w(1.02)) + belt_on(L, on, 1.01, .045, 0, e=.004, bk=False)
@garment(layer=4, slots=[slot('linen', 'linen', '#e9e2d2', True), slot('lace', 'linen', '#f2ecdf')], hide=.30, erode=1)
def alb(L):   # a bishop's white linen to the foot
    M, sk, H = robe(L, 'alb', 1.26, .05, 2.7, cin=[(.25, .29, .02)], arm=limb(ARM, UA, .22)); o = [M.rim(.004), sk.rim(.004), collar(L, .030, .016, 1)]
    for S in 'LR': o += wide_sleeve(L, S, r1=.062, sag=.6, t1=.92)
    return o + belt_on(L, Onto([M, sk]), 1.0, .016, 1, e=.002, bk=False)
@garment(layer=7, slots=[slot('silk', 'velvet', '#8e1626', True), slot('orphrey', 'gold', '#b8934a'), slot('clasp', 'gold', '#d8b25c')], hide=0)
def cope(L):   # crimson cope with gold orphreys down both edges and a shield-shaped hood on the back
    H = once('cope', lambda: cloak_drape(1.42, half=2.62, arc=3.6, seed=13, nu=129, nv=77, infl=(.056, .066, .04), ease=.044, steps=380)); W = mantle_w(.5); m = cloak_mesh(L, H, W, st=LONG_); Hb = CASE[('bind', id(H))]; o = [m.rim(.006)]; st = LONG_[L]; nrm_ = loft(H, closed=False); NH = nrm_.normals().reshape(H.shape); NH *= np.sign((NH * (H - [0, 1, 0]) * [1, 0, 1]).sum()); T_ = cKDTree(Hb.reshape(-1, 3)); WW = W(H.reshape(-1, 3), None); wf = lambda P, Wb: WW[T_.query(P)[1]]; HB = Hb + NH * .005
    for c in (slice(0, 10), slice(-10, None)): q = HB[::st[0], c][:, ::[3, 3, 9][L]]; k = loft(q, closed=False); k.slot = 1; k.wfn = wf; o.append(k.rim(.006))
    mid = H.shape[1] // 2; s_ = HB[3:30:[2, 4, 8][L], mid - 22:mid + 23:[2, 4, 11][L]]; k = loft(s_, closed=False); uu = np.linspace(-1, 1, s_.shape[1])[None].repeat(len(s_), 0).ravel(); vv = np.linspace(0, 1, len(s_))[:, None].repeat(s_.shape[1], 1).ravel(); k.clip(1.02 - vv - .55 * np.abs(uu) ** 3 * 1. - .0 if L < 2 else np.ones(len(k.P))); k.uv_planar(); k.slot = 1; k.P += np.array([0, 0, -.006]); k.wfn = wf; o.append(k.rim(.006))
    q, N = Onto()(np.array([[0, 1.36, .6]]), lift=.062); W1 = rigid_w(('chest', 1)); return o + studs(q, N, .035, .014, 2, W1, [12, 8, 5][L])
@garment(layer=4, slots=[slot('cloth', 'wool', '#1a181d', True), slot('linen', 'linen', '#ebe4d4'), slot('buttons', 'wool', '#0d0c0f')], hide=.30, erode=1)
def coat_old(L):   # the Marquis in 1541, fashion of his youth: black cloth sayo, waist at mid chest, skirts to the ankle
    M, sk, H = robe(L, 'coat_old', 1.20, .13, 3.1, gather=1.42, pleats=17, e=.020, infl=.014); on = Onto([M, sk]); o = [M.rim(.004), sk.rim(.006), collar(L, .030, .018)] + frill(L, 1, .9, .018, .4) + cuffs(L, 1, .89, .955, .020, .004)
    return o + button_row(on, L, 1.41, 1.22, 8, 2, spine_w()) + belt_on(L, Onto([sk]), 1.192, .018, 0, e=.004, bk=False)
@garment(layer=4, slots=[slot('cloth', 'wool', '#5a3a2a', True), slot('linen', 'linen', '#e4dac6'), slot('buttons', 'gold', '#8a7448')], hide=.08, erode=1)
def sayo(L):   # townsman's coat: fitted body, skirt in deep pleats to the knee
    M, sk, H = robe(L, 'sayo', 1.0, .56, 2.9, gather=1.5, pleats=19, nv=41, e=.018, top=(.076, 1.405, 1.474)); on = Onto([M, sk]); return [M.rim(.004), sk.rim(.005)] + pipe(M, .003, 5, 0, sel=lambda p: p[:, 1].mean() > 1.3, step=.014) * (L == 0) + button_row(on, L, 1.39, 1.02, 12, 2, spine_w()) + frill(L, 1, .2, .014, .5) + cuffs(L, 1, .89, .955, .020, .004)
FUR = [slot('cloth', 'wool', '#3b2a1f', True), slot('fur', 'fur', '#7a5a38'), slot('lining', 'velvet', '#241a14')]
def gown_(L, key, hem, fur):
    M, sk, H = robe(L, key, 1.24, hem, 2.5, gather=1.06, pleats=9, e=.034, infl=.040, arm=limb(ARM, UA, .30), top=(.088, 1.39, 1.462), nv=49); W = robe_w(1.24); o = []
    op = lambda P: np.where(P[:, 2] > 0, np.abs(P[:, 0]) - (.030 + .055 * ss(1.42, 1.0, P[:, 1]) + .03 * ss(1.0, .6, P[:, 1])), 1.)
    w = M.wfn; M.clip(op(M.P)); M.uv_by(limb_axes(M, ['arm'])); sk.clip(op(sk.P)); sk.uv_tube([0, 0, 0], [0, 1.5, 0], R=.22); sk.wfn = W; on = Onto([M, sk])
    o += [M.rim(.006), sk.rim(.006)]; n_ = [26, 12, 6][L]
    for s_ in (1, -1):   # facing: one band from hem to nape
        yy = np.linspace(hem + .005, 1.39, n_); px = s_ * (.030 + .055 * ss(1.42, 1.0, yy) + .03 * ss(1.0, .6, yy) + .018); q, N = on(np.stack([px, yy, np.full(n_, .7)], 1), lift=.0); a = np.linspace(.15, 0.0, [8, 5, 3][L]) * 0; up = yoke(2, 42, 38, .040, 0 or [12, 6, 4][L], a=np.linspace(PI * .80, 0, [12, 6, 4][L]) * s_); up = up; q[:, 2] += .004; path = np.vstack([q, up]); NN = np.vstack([N, unit(up - [0, 1.40, .01])]); wd = .030 if fur else .022; sc = RND(.5, [8, 6, 4][L]) * [wd * 2, .030 if fur else .012] + [0, .002]; b = sweep(path, sc, unit(NN), slot=1 if fur else 2, wfn=lambda P, Wb: np.where((P[:, 1] > 1.36)[:, None], dense(len(P), ('chest', np.full(len(P), .9)), ('neck', np.full(len(P), .1))), W(P, Wb))); o.append(b)
    for S in 'LR':
        o += wide_sleeve(L, S, t0=.16, t1=.12, r1=.088, sag=.35, r0=.014)
        if fur: m = o[-1]; nv_ = [20, 9, 4][L]; nu_ = [36, 18, 10][L]; rr = m.P[(nv_ - 1) * nu_:nv_ * nu_]; o.append(sweep(rr, RND(.016, 6), unit(rr - rr.mean(0)), closed=True, slot=1, wfn=arm_w))
    return o
@garment(layer=6, slots=FUR, hide=.10, erode=1)
def gown(L):   # a captain's loose gown, fur at the collar and down the front, sleeves to the elbow
    return gown_(L, 'gown', .47, True)
@garment(layer=6, slots=FUR, hide=.10, erode=1)
def gown_plain(L):   # a secretary's gown, velvet facings
    return gown_(L, 'gown', .47, False)
# ================================================================== belts and what hangs from them
def belt_on(L, on, yb, w, slot_, e=.0, bk=True, bslot=None, wfn=None, tilt=0., r=.25):
    nu = [72, 32, 16][L]; a = np.arange(nu) / nu * 2 * PI; d = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1); P = np.array([0, yb, .01]) + d * r; P[:, 1] += tilt * np.sin(a); q, N = on(P, -d, .002 + e)
    rd = np.linalg.norm((q - [0, 0, .01]) * [1, 0, 1], axis=1); rd = np.maximum(rd, smooth_ring(rd, 6)); q = np.array([0, 0, .01]) + d * rd[:, None] + np.outer(q[:, 1], [0, 1, 0]); W = wfn or rigid_w(('spine', .5), ('hips', .5)); m = sweep(q, [[-w / 2, 0], [-w / 2 + .002, .004], [w / 2 - .002, .004], [w / 2, 0]], d, closed=True, slot=slot_, wfn=W); return [m] + ([] if not bk or L > 1 else buckle(q[nu // 2] + [0, 0, .004], np.array([0, 0, 1.]), np.array([0, 1., 0]), w * 1.25, w * 1.35, .0026, bslot if bslot is not None else slot_, W) if L == 0 else [])
BELT = [slot('leather', 'leather', '#3b2515', True), slot('buckle', 'gold', '#8f7440'), slot('steel', 'steel', '#7d8084')]
def hull_on(ease):   # stands in for clothes of a known thickness
    class H_: 
        def __call__(s, P, d, lift): t = P[:, 1]; q = hull_ring(float(np.median(t)), len(P), ease + lift, TRUNK, .03); q[:, 1] = t; return q, -np.asarray(d)
    return H_()
def scabbard(L, top, slot_=0):
    """sword sheath on a hanger at the left hip, slanting back"""
    a = np.array(top, float); d = unit(np.array([.03, -.80, -.50])); ln = .80; n_ = [9, 5, 3][L]; p = a + np.outer(np.linspace(0, ln, n_), d) ; w = np.linspace(1, .55, n_); N = unit(np.cross(d, np.cross([1., .1, 0], d))); s_ = np.cross(N, d); k = [8, 6, 4][L]; R = [pp + np.outer(np.cos(np.arange(k) / k * 2 * PI) * .027 * ww, s_) + np.outer(np.sin(np.arange(k) / k * 2 * PI) * .0105, N) for pp, ww in zip(p, w)]; c = R[-1].mean(0) + d * .02; W = rigid_w(('hips', .75), ('thighL', .25)); m = loft(np.array(R + [c + (R[-1] - c) * .2])); m = m if (m.normals() * (m.P - m.P.mean(0) - np.outer((m.P - m.P.mean(0)) @ d, d))).sum() > 0 else loft(np.array(R + [c + (R[-1] - c) * .2]), flip=True); m.slot = slot_; m.wfn = W; o = [m]
    for t, h in ((0., .035), (.955, .05)): q = [a + d * (ln * t + x_) for x_ in (0, h * .5, h)]; R2 = [pp + np.outer(np.cos(np.arange(k) / k * 2 * PI) * .0295 * (1 - .45 * t), s_) + np.outer(np.sin(np.arange(k) / k * 2 * PI) * .0128, N) for pp in q]; r_ = loft(np.array(R2)); r_.slot = 2; r_.wfn = W; o.append(r_)
    return o, d
def sword_belt(L, ease, pouch=False, sword=True, dagger=True):
    nu = [72, 32, 16][L]; on = hull_on(ease); W = rigid_w(('spine', .5), ('hips', .5)); o = belt_on(L, on, 1.008, .034, 0, 0., True, 1); q = hull_ring(.975, 64, ease + .006, TRUNK, .03); a = q[16]
    if sword:
        s_, d = scabbard(L, a + [.014, -.085, .015]); o += s_
        if L < 2: o += [sweep(np.array([a + [0, .035, .03], a + [.016, -.03, .03], a + d * .10 + [.018, -.075, .012]]), FLAT(.018, .003), [1., 0, 0], slot=0, wfn=rigid_w(('hips', .9), ('thighL', .1))), sweep(np.array([a + [-.02, .035, -.09], a + [.010, -.06, -.10], a + d * .22 + [.018, -.07, .0]]), FLAT(.018, .003), [1., 0, -.3], slot=0, wfn=rigid_w(('hips', .85), ('thighL', .15)))]
    if dagger and L < 2:
        b = q[46] + [-.012, .03, 0]; d = unit(np.array([.35, -.85, .30])); N = unit(np.array([-1., 0, .3])); N = unit(N - d * (N @ d)); m = sweep(b + np.outer(np.linspace(0, .24, 5), d), RND(1, 6) * [.016, .008], N, slot=0, wfn=rigid_w(('hips', 1))); o += [m, sweep(b + np.outer([-.11, -.06, -.005], d), RND(1, 6) * [.010, .009], N, slot=0, wfn=rigid_w(('hips', 1))), sweep(b + np.cross(N, d) * np.linspace(-.045, .045, 3)[:, None], RND(.0042, 5), N, slot=2, wfn=rigid_w(('hips', 1)))] + studs([b - d * .115], [-d], .013, .012, 2, rigid_w(('hips', 1)), 8)
    if pouch and L < 2: o += pouch_(L, q[39] + [-.004, -.045, .02])
    return o
def pouch_(L, c, slot_=0, s_=.055):
    o_ = unit((c - [0, c[1], .01])); t = np.cross([0, 1, 0], o_); k = 14 if L == 0 else 8; a = np.arange(k) / k * 2 * PI; R = []
    for v, w, d in ((.05, .55, .35), (0, .8, .6), (-.35, 1., 1.), (-.8, 1.02, 1.1), (-1.15, .75, .8), (-1.25, .1, .1)): R.append(c + np.outer(np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .7 * w * s_, t) + np.outer(np.sin(a) * d * .024 + .022, o_) + [0, v * s_ * 1.25, 0])
    W = rigid_w(('hips', .9), ('thighR', .1)); m = loft(np.array(R)); m = m if (m.normals() * (m.P - m.P.mean(0))).sum() > 0 else loft(np.array(R), flip=True); m.slot = slot_; m.wfn = W; f = [c + np.outer(np.cos(a) * w * s_, t) + np.outer(np.sin(a) * d * .026 + .024, o_) + [0, v * s_, 0] for v, w, d in ((.10, .5, .3), (.03, .9, .9), (-.25, 1.1, 1.2), (-.62, .85, 1.28))]; fl = loft(np.array(f)); fl = fl if (fl.normals() * (fl.P - fl.P.mean(0))).sum() > 0 else loft(np.array(f), flip=True); fl.slot = slot_; fl.wfn = W; return [m, fl.rim(.003)] + studs([c + o_ * .056 + [0, -.56 * s_, 0]], [o_], .007, .006, 1, W, 7)
@garment(layer=6, slots=BELT, hide=0)
def belt(L): return sword_belt(L, .026)          # sword belt with scabbard and dagger, over doublet or jerkin
@garment(layer=6, slots=BELT, hide=0)
def belt_armour(L): return sword_belt(L, .048)   # the same, outside cotton armour, mail or brigandine
@garment(layer=6, slots=BELT, hide=0)
def belt_pouch(L): return sword_belt(L, .027, True, False, False)   # a civilian's belt and purse
@garment(layer=6, slots=[slot('leather', 'leather', '#3b2515', True), slot('wood', 'leather', '#6a4a2a'), slot('feather', 'feather', '#c9bfa8')], hide=0)
def quiver(L):   # a crossbowman's: bolts in a hide case at the right hip, spanning hook at the belt
    on = hull_on(.030); o = belt_on(L, on, 1.008, .036, 0, 0., L == 0); q = hull_ring(.975, 64, .034, TRUNK, .03); a = q[46] + [-.030, .02, -.02]; d = unit(np.array([-.05, -1, .16])); k = [12, 8, 5][L]; th = np.arange(k) / k * 2 * PI; s_ = unit(np.cross(d, [1., 0, 0])); n_ = np.cross(s_, d); W = rigid_w(('hips', .85), ('thighR', .15)); R = [a + d * t + np.outer(np.cos(th) * .045 * w, s_) + np.outer(np.sin(th) * .027 * w, n_) for t, w in ((-.02, .93), (0, 1.), (.15, 1.02), (.30, 1.15), (.31, .1))]; m = loft(np.array(R)); m = m if (m.normals() * (m.P - m.P.mean(0))).sum() > 0 else loft(np.array(R), flip=True); m.slot = 0; m.wfn = W; o.append(m.rim(.004))
    if L < 2:
        g = np.random.default_rng(4)
        for i in range(9 if L == 0 else 4): b = a + s_ * g.uniform(-.03, .03) + n_ * g.uniform(-.014, .014); dd = unit(d + g.normal(0, .05, 3)); o.append(sweep(np.array([b + dd * .1, b - dd * g.uniform(.07, .1)]), RND(.0042, 5), s_, slot=1, wfn=W)); o.append(sweep(np.array([b - dd * .02, b - dd * .07]), FLAT(.018, .001), n_, slot=2, wfn=W))
    return o
@garment(layer=8, slots=[slot('leather', 'leather', '#4b2e18', True), slot('wood', 'leather', '#6b4a2b'), slot('brass', 'gold', '#8f7440')], hide=0)
def bandolier(L):   # an arquebusier's shoulder belt: powder horn, priming flask, a coil of slow match
    once('jubon', lambda: jubon(0)); n_ = [40, 20, 10][L]; a = np.arange(n_) / n_ * 2 * PI; c = np.array([0, 1.21, .01]); u = unit(np.array([.56, 1., 0])); P = c + np.outer(np.cos(a) * .55, u) + np.outer(np.sin(a) * .5, [0, 0, 1.]); M = shell(0, .034, taut=40, mask=BODICE() > 0); M.clip(field(M, .5 - ARMS)); on = Onto([M]); dd = unit(c + np.outer(np.cos(a) * .12, u) - P); q, N = on(P, dd, .003); q = smooth_ring(q, 1); W = lambda P_, Wb: (lambda t: dense(len(P_), ('chest', t), ('spine', (1 - t) * .8), ('hips', (1 - t) * .2)))(ss(1.0, 1.28, P_[:, 1])); o = [sweep(q, FLAT(.034, .004), smooth_ring(N, 2), closed=True, slot=0, wfn=W)]
    low = q[q[:, 1].argmin()]; h = low + [-.035, -.02, .04]; W1 = rigid_w(('hips', .8), ('spine', .2)); t = np.linspace(0, 1, [10, 6, 3][L]); hp = h + np.stack([-.03 * np.sin(t * PI), -.16 * t + .02, .10 * np.sin(t * 2.2)], 1); R = np.linspace(.030, .007, len(t)); k = [9, 6, 4][L]; tt = unit(np.gradient(hp, axis=0)); sd = unit(np.cross(tt, [1., 0, 0])); nn = np.cross(sd, tt); m = loft(np.array([p + np.outer(np.cos(np.arange(k) / k * 2 * PI), s1) * r + np.outer(np.sin(np.arange(k) / k * 2 * PI), n1) * r for p, s1, n1, r in zip(hp, sd, nn, R)])); m = m if (m.normals() * (m.P - np.repeat(hp, k, 0))).sum() > 0 else loft(m.P.reshape(len(t), k, 3), flip=True); m.slot = 1; m.wfn = W1; o.append(m); o += studs([hp[0] - tt[0] * .002], [-tt[0]], .031, .008, 2, W1, 9)
    if L == 0:
        for j in range(4): th = np.arange(16) / 16 * 2 * PI; fr = np.array([.04 + .004 * j, 1.205 - .012 * j, 0]); p0, n0 = on(np.array([fr + [0, 0, .6]])); rr = p0[0] + np.stack([np.cos(th) * .024, np.sin(th) * .036, 0 * th], 1) + n0[0] * (.008 + .003 * (j % 2)); o.append(sweep(rr, RND(.0042, 5), [0, 0, 1.], closed=True, slot=1, wfn=rigid_w(('chest', .5), ('spine', .5))))
    return o
@garment(layer=8, slots=[slot('beads', 'leather', '#1c120c', True), slot('cross', 'gold', '#8a7040')], hide=0)
def rosary(L):   # paternoster beads looped from the belt, a small cross
    if L == 2: return [studs(np.array([[.09, .97, .15]]), np.array([[0, 0, 1.]]), .004, .003, 0, rigid_w(('hips', 1)), 4)[0]]
    once('jubon', lambda: jubon(0)); n_ = [46, 18][L]; t = np.linspace(0, 1, n_); q = hull_ring(.985, 72, .046, TRUNK, .03); a, b = q[30], q[22]; P = a * (1 - t)[:, None] + b * t[:, None]; P[:, 1] -= .30 * np.sin(t * PI) ** .8; P[:, 2] += .022 + .028 * np.sin(t * PI); W = lambda P_, Wb: skirt_w(1.0, .6)(P_, dense(len(P_), ('hips', np.ones(len(P_))))); o = studs(P, np.tile([.3, 0, 1.], (n_, 1)), .0062, .006, 0, W, 6); o += studs(P, np.tile([-.3, 0, -1.], (n_, 1)), .0062, .006, 0, W, 5) if L == 0 else []; c = P[n_ // 2] + [0, -.03, .003]; o += [sweep(np.array([c + [0, .03, 0], c - [0, .038, 0]]), RND(1, 4) * [.006, .004], [0, 0, 1.], slot=1, wfn=W), sweep(np.array([c + [-.020, .010, 0], c + [.020, .010, 0]]), RND(1, 4) * [.006, .004], [0, 0, 1.], slot=1, wfn=W)]; return o
@garment(layer=8, slots=[slot('gold', 'gold', '#b8934a', True)], hide=0)
def chain(L):   # a captain's gold chain
    n_ = [60, 24, 10][L]; a = np.arange(n_) / n_ * 2 * PI; p = yoke(-34, 40, 34, .032, n_, smooth=6); N = unit(p - [0, 1.42, .01]); W = rigid_w(('chest', .95), ('neck', .05))
    if L: return [sweep(p, RND(.005, 4), N, closed=True, wfn=W)]
    o = []; t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
    for i in range(0, n_): s_ = np.cross(N[i], t[i]) if i % 2 else N[i]; q = np.arange(7) / 7 * 2 * PI; r_ = p[i] + np.outer(np.cos(q), t[i]) * .0085 + np.outer(np.sin(q), s_) * .0052; o.append(sweep(r_, RND(.0019, 4), np.cross(t[i], s_), closed=True, wfn=W))
    return o
@garment(layer=8, slots=[slot('linen', 'linen', '#ece5d6', True)], hide=0)
def towel(L):   # the white towel round the old man's neck (he had been at table, or at bowls)
    nu = [48, 22, 10][L]; a = np.linspace(-2.7, 2.7, nu); p = smooth_line(yoke(-4, 42, 38, .034, nu, a=a)); r = [7, 5, 4][L]; o = []
    W = rigid_w(('chest', .9), ('neck', .1)); N = unit(p - [0, 1.40, .01]); on = Onto(); 
    e = []
    for s_ in (0, -1): b = p[s_]; x0 = b[0]; yy = np.linspace(b[1], b[1] - .20, [9, 5, 3][L]); q, n_ = on(np.stack([np.linspace(x0, x0 * 1.5, len(yy)), yy, np.full(len(yy), .6)], 1), lift=.040); e.append((q, n_))
    path = np.vstack([e[0][0][::-1], p, e[1][0]]); NN = np.vstack([e[0][1][::-1], N, e[1][1]]); path = smooth_line(line(smooth_line(path, 6), [110, 40, 16][L]), [40, 8, 2][L]); k_ = np.linspace(0, 1, len(path)); NN = np.stack([np.interp(k_, np.linspace(0, 1, len(NN)), NN[:, c]) for c in range(3)], 1); NN = unit(smooth_line(NN, [60, 12, 3][L])); path = path + NN * (.011 + .0022 * np.sin(k_ * 47) + .0016 * np.sin(k_ * 83 + 1))[:, None]; m = sweep(path, np.array([[-.040, 0], [-.036, .007], [-.024, .011], [-.014, .006], [-.004, .007], [.006, .014], [.016, .009], [.026, .010], [.036, .006], [.040, 0], [.016, -.001], [-.016, -.001]]), NN, wfn=W); return [m.rim(.003)]
@garment(layer=6, slots=[slot('cloth', 'linen', '#a8322a', True)], hide=0)
def neckcloth(L):   # a mariner's kerchief knotted at the throat
    nu = [44, 20, 10][L]; p = yoke(-2, 46, 44, .016, nu); a = np.arange(nu) / nu * 2 * PI; N = unit(p - [0, 1.42, .01]); W = rigid_w(('chest', .8), ('neck', .2)); o = [sweep(p + N * .003 * np.sin(a * 6)[:, None], np.array([[-.020, -.002], [-.012, .009], [0, .005], [.010, .010], [.018, -.002]]), N, closed=True, wfn=W)]; on = Onto(); k, n_ = on(np.array([[0, 1.405, .6]]), lift=.024); o += studs(k, n_, .016, .014, 0, W, 8)
    for s_ in (-1, 1): q, n2 = on(np.stack([s_ * np.linspace(.004, .034, 5), np.linspace(1.40, 1.325, 5), np.full(5, .6)], 1), lift=.022); o.append(sweep(q, np.array([[-.014, 0], [0, .006], [.014, 0]]) * 1., n2, wfn=W))
    return o
@garment(layer=5, slots=[slot('cloth', 'wool', '#24486e', True), slot('welt', 'wool', '#1a2a3c'), slot('buttons', 'leather', '#2e1d10')], hide=.09, erode=1)
def surcoat(L):   # a horseman's sleeveless cloth coat over his mail, skirts cut for the saddle
    once('jubon', lambda: jubon(0)); return jerkin(L, skirt_=.27, v=.13, wings=False, e=.031, top=(.084, 1.40, 1.468), full=1.75)
@garment(layer=6, slots=STEEL, hide=0)
def gorget_(L): return gorget(L, 0, .028)
@garment(layer=4, slots=[slot('leather', 'suede', '#6b4528', True), slot('welt', 'leather', '#3a2616')], hide=.03, erode=1)
def gloves(L):   # riding gloves with a short gauntlet
    M = shell(L, .0026, taut=1, mask=ARMS > .3); M.clip(field(M, np.minimum(ARMS - .5, limb(ARM, FA, .90, False)))); M.uv_by(limb_axes(M, ['arm'])); o = [M]; nu = [30, 16, 8][L]
    for S in 'LR': e, h = B.P['foreArm' + S], B.P['hand' + S]; ax = unit(h - e); R = [hull_slice(e + (h - e) * t, -ax, [0, 0, -1], nu, q, ARM[S] > .5, .012) for t, q in ((.70, .030), (.78, .025), (.86, .018), (.93, .009), (.96, .003))]; c = loft([r_ for r_ in R if r_ is not None]); o += (pipe(c, .003, 5, 1, sel=lambda p: True) if L == 0 else []) + [c.rim(.004)]
    return o
# ================================================================== boots and shoes
def foot_rings(S, L, ease, th0=0., toe=.012, broad=.006):
    """rings that run down the leg, turn over the instep and go out to the toe: one skin, like a real boot. Starts at plane angle th0 (0 = level at the ankle)"""
    nu = [28, 16, 10][L]; a = B.P['foot' + S]; sel = (LEG[S] > .5) & (y < .17); f = sel & (y < .10); z1 = X[f, 2].max(); Q = np.array([a[0] + SG[S] * .006, .128, .066]); R = []
    for t in np.linspace(th0, PI / 2, [8, 5, 3][L]): R.append(hull_slice(Q, [0, -np.cos(t), np.sin(t)], [0, -np.sin(t), -np.cos(t)], nu, ease, sel, .016))
    zs = np.linspace(.085, z1 - .012, [8, 4, 3][L])
    for zz in zs: R.append(hull_slice([Q[0], 0, zz], [0, 0, 1], [0, -1, 0], nu, ease * .8 + broad * ss(.09, .17, zz), sel & (y < .09), .016))
    R = [q for q in R if q is not None]; c = R[-1].mean(0) - [0, .002, 0]
    for k, dz in ((.90, .010), (.66, .019), (.30, .025), (.02, .027)): R.append(c + (R[-1 - 0] - R[-1].mean(0)) * 0 + (LAST(R, k, c)) + [0, 0, dz + toe * .3]) if False else None
    b = R[-1]; cb = b.mean(0); tip = [cb + (b - cb) * [k, k * .96, 1] + [0, -.0015 * i, dz] for i, (k, dz) in enumerate(((.93, .010), (.74, .019), (.40, .026), (.02, .028)))]; return R + tip, Q
def sole(S, L, ease, slot_, h=.013, heel=.0):
    nu = [36, 18, 10][L]; f = (LEG[S] > .5) & (y < .10); q = hull_radial(X[f][:, [0, 2]], nu, ease); c = q.mean(0); q = c + (q - c) * [1., 1.03]; rg = lambda k, hh: np.stack([c[0] + (q[:, 0] - c[0]) * k, np.full(nu, hh), c[1] + (q[:, 1] - c[1]) * k], 1); m = loft(np.array([rg(.90, h + .004), rg(1.01, h + .003), rg(1.03, h), rg(1.03, .002), rg(1., 0), rg(.02, 0)]), flip=True); m.slot = slot_; return m
def boot(L, top, ease=.011, cuff=None, slouch=.5, slot_=0, spur=False, seed=1):
    """top: ('SH'|'TH', t). cuff: height of a turned-down top"""
    o = []; nu = [28, 16, 10][L]; g = np.random.default_rng(seed)
    for S in 'LR':
        R, Q = foot_rings(S, L, ease * .8); k, a, h = B.P['shin' + S], B.P['foot' + S], B.P['thigh' + S]; pts = []; seg, t = top; n_ = [30, 9, 4][L]
        zk = k[1] + (a[1] - k[1]) * t if seg == 'SH' else h[1] + (k[1] - h[1]) * t
        for yy in np.linspace(zk, .150, n_):
            ax = unit(k - a) if yy < k[1] else unit(h - k); c = k + (a - k) * ((k[1] - yy) / (k[1] - a[1])) if yy < k[1] else h + (k - h) * ((h[1] - yy) / (h[1] - k[1])); e = ease + .006 * ss(.40, .30, yy) * ss(.12, .25, yy) + (.010 if seg == 'SH' else .004) * ss(zk - .10, zk, yy) + .004 * ss(k[1] + .1, k[1], yy) * ss(k[1] - .1, k[1], yy); q = hull_slice(c, -ax if yy > .2 else -unit(ax * ss(.14, .2, yy) + np.array([0, 1, 0]) * (1 - ss(.14, .2, yy))), [0, 0, -1], nu, e, LEG[S] > .5, .018)
            if q is not None: pts.append(q)
        R = np.array(pts + R[0:]); nr = len(pts); c = R.mean(1, keepdims=True); d = R - c; rr = np.linalg.norm(d, axis=2, keepdims=True); yy = R[..., 1]
        rr2 = rr.copy(); 
        for _ in range(3): rr2[1:-5] = .5 * rr2[1:-5] + .25 * (rr2[2:-4] + rr2[:-6])
        R = c + d / np.maximum(rr, 1e-6) * rr2
        if L == 0: P = R.reshape(-1, 3); al = P[:, 1]; w = slouch * (ss(.10, .15, al) * ss(.30, .17, al) * 1.0 + .7 * ss(k[1] - .10, k[1] - .02, al) * ss(k[1] + .12, k[1] + .03, al) + .22 * ss(.2, .3, al)); an = np.arctan2(P[:, 0] - c.repeat(nu, 1).reshape(-1, 3)[:, 0], P[:, 2] - c.repeat(nu, 1).reshape(-1, 3)[:, 2]); wv = np.sin(al * 190 + 1.6 * np.cos(an + seed) + 2 * vnoise(P, 9, seed)); dd = (d / np.maximum(rr, 1e-6)).reshape(-1, 3); R = (P + dd * (wv * .0026 * w)[:, None]).reshape(R.shape)
        m = loft(R); m.slot = slot_; m.uv_tube([a[0], 0, 0], [k[0], .6, 0], R=.055); o.append(m)
        if cuff:   # turned-over top, lining outward
            r0 = R[0]; c0 = r0.mean(0); dr = unit((r0 - c0) * [1, 0, 1]); dn = unit(R[min(3, len(R) - 1)].mean(0) - c0); C = [r0 + dr * e_ + dn * v * cuff for v, e_ in ((.03, 0), (-.03, .004), (-.03, .010), (.05, .015), (.5, .019), (.97, .022), (1., .019), (.9, .014))]; cf = loft(np.array(C)[:, ::-1] if False else np.array(C), flip=True); nn = cf.normals(); cf = cf if (nn * (cf.P - np.tile(c0, (len(cf.P), 1))) * [1, 0, 1]).sum() > 0 else loft(np.array(C)); cf.slot = 2; o.append(cf)
        elif L == 0: o += pipe(m, .0036, 5, slot_, sel=lambda p: p[:, 1].mean() > .2)
        if cuff is None: o[-1 if L else -2] = m.rim(.004) if L else o[-2]
        o.append(sole(S, L, ease * .8 + .002, 1))
        if spur and L < 2: r_ = R[nr + 1]; o.append(sweep(r_ + unit((r_ - r_.mean(0))) * .002, FLAT(.014, .003), unit(r_ - r_.mean(0)), closed=True, slot=1)); hl = r_[r_[:, 2].argmin()] + [0, .012, 0]; o += [sweep(np.array([hl + [.032, 0, .05], hl + [.022, 0, .006], hl + [0, .002, -.008], hl + [-.022, 0, .006], hl + [-.032, 0, .05]]), RND(.0028, 5), [0, 1., 0], slot=3), sweep(np.array([hl + [0, .002, -.008], hl + [0, .006, -.035]]), RND(.003, 5), [0, 1., 0], slot=3)] + studs([hl + [-.001, .006, -.036]] , [[1., 0, 0]], .012, .002, 3, None, 6) + studs([hl + [.001, .006, -.036]], [[-1., 0, 0]], .012, .002, 3, None, 6)
    return o
BOOT = [slot('leather', 'leather', '#33231a', True), slot('sole', 'leather', '#15100c'), slot('cuff', 'suede', '#6a4a30'), slot('steel', 'steel', '#7d8084')]
@garment(layer=2, slots=BOOT, hide=.05, erode=1)
def boots(L): return boot(L, ('SH', .14), slouch=.9)                                    # plain boots to below the knee
@garment(layer=2, slots=BOOT, hide=.05, erode=1)
def boots_tall(L): return boot(L, ('TH', .79), ease=.017, cuff=.080, slouch=.9, spur=True, seed=3)   # riding boots over the knee, tops turned down, spurs
def shoe(L, ease, th0, slot_=0, tie=False, thick=.013, sole_slot=1):
    o = []
    for S in 'LR':
        R, Q = foot_rings(S, L, ease, th0); m = loft(np.array(R)); a = B.P['foot' + S]; m.slot = slot_; m.uv_tube([a[0], .04, -.1], [a[0], .04, .2], ref=(0, 1, 0), R=.04); o += (pipe(m, .003, 5, slot_, sel=lambda p: True) if L == 0 else []) + [m.rim(.003), sole(S, L, ease + .002, sole_slot, thick)]
        if tie and L < 2:
            ax = np.array([0, -1., 0]); nu = [26, 14][L]
            for yy in (.135, .165): q = hull_slice([a[0], yy, a[2]], ax, [0, 0, -1], nu, .006, LEG[S] > .5, .016); o.append(sweep(q, FLAT(.009, .002), unit(q - q.mean(0)), closed=True, slot=2))
            o.append(sweep(np.array([Q + [0, -.006, .006], Q + [0, .018, -.004], Q + [.002, .042, -.014]]), FLAT(.009, .003), [0, .3, 1.], slot=2))
    return o
SHOE = [slot('leather', 'leather', '#33231a', True), slot('sole', 'leather', '#15100c'), slot('tie', 'plait', '#8a7a5a')]
@garment(layer=2, slots=SHOE, hide=.04, erode=1)
def shoes(L): return shoe(L, .008, .30)          # flat, broad-toed shoes of the 1530s
@garment(layer=2, slots=[slot('canvas', 'linen', '#b5a582', True), slot('sole', 'plait', '#9a8354'), slot('tie', 'linen', '#8a7a5a')], hide=.04, erode=1)
def alpargatas(L): return shoe(L, .006, .42, tie=True, thick=.016)   # hemp-soled canvas shoes laced at the ankle
# ================================================================== heads
HX, HZ0 = .0, .021
def hring(yy, e, nu, tilt=0., sq=1.0):
    """outline of the skull at height yy above the ears, pushed out by e. tilt: metres the front is higher than the back"""
    q = smooth_ring(hull_ring(max(yy, 1.632), nu, e, HEADW > .5, .018), 3); q[:, 1] = yy + tilt * (q[:, 2] - HZ0) / .1; return q
def bowl(L, prof, e, nu=None, tilt=0., base=1.632, ridge=0., slot_=0, dents=0, st=None):
    """skull of a hat: prof [(height, width factor, shift back)] from the rim up"""
    nu = nu or [56, 28, 14][L]; r0 = hring(base, e, nu, 0.); c = np.array([0, 0, r0[:, 2].mean()]); R = []
    for h, k, dz in prof: q = c + (r0 - c) * [k, 0, k] + [0, h, -dz]; q[:, 1] += tilt * (r0[:, 2] - c[2]) / .1; q[:, 1] += ridge * np.exp(-(q[:, 0] / .014) ** 2) * (1 - k * .5) * ss(.0, .6, k); R.append(q)
    m = loft(np.array(R[::-1])); m.slot = slot_; m.wfn = rigid_w(('head', 1))
    if dents and L == 0: m.P = dent(m.P, m.normals(), dents, 6, .003, .024)
    m.uv_tube([0, 1.5, HZ0], [0, 1.8, HZ0], R=.1); return m, R
DOME = lambda b, t, n=9: [(b + (t - b) * np.sin(v * PI / 2), max(np.cos(v * PI / 2), 0.) ** .82, .004 * v) for v in np.linspace(0, 1, n)]
def brim(L, r, steps, slot_=0, wave=0., seed=1, thick=.004, two=True):
    """rings out from ring r: steps [(out, up)] or functions of the angle a (0 back, pi front)"""
    nu = len(r); a = np.arange(nu) / nu * 2 * PI; c = r.mean(0); d = unit((r - c) * [1, 0, 1]); g = np.random.default_rng(seed).random(4) * 6.28; w = np.sin(a * 2 + g[0]) + .6 * np.sin(a * 3 + g[1]) + .3 * np.sin(a * 5 + g[2]); R = [r]; f = lambda v: v(a) if callable(v) else np.full(nu, v)
    mx = np.max([np.max(f(o)) for o, _ in steps])
    for o, u in steps: R.append(r + d * f(o)[:, None] + np.outer(f(u) + wave * w * (f(o) / mx) ** 1.5, [0, 1, 0]))
    m = loft(np.array(R)); m.slot = slot_; m.wfn = rigid_w(('head', 1)); o = [m]
    if L < 2: o += pipe(m, thick, [6, 4][L], slot_, sel=lambda p: np.linalg.norm((p - c) * [1, 0, 1], axis=1).mean() > np.linalg.norm((r - c) * [1, 0, 1], axis=1).mean() + .004, step=.012)
    o = o[1:] + [o[0]]; m2 = m.copy(); m2.T = m2.T[:, ::-1]; m2.P = m2.P - [0, .003, 0]; m2.UV = m.UV[:, ::-1] if m.UV is not None else None; m2.slot, m2.wfn = m.slot, m.wfn; return o + [m2]
def chin_strap(L, slot_=1, y0=1.625):
    if L > 1: return []
    p = np.array([[.080, y0, .035], [.084, 1.585, .040], [.074, 1.535, .045], [.045, 1.492, .062], [0, 1.474, .085], [-.045, 1.492, .062], [-.074, 1.535, .045], [-.084, 1.585, .040], [-.080, y0, .035]]); n_ = [30, 14][L]; p = line(p, n_); c = np.array([0, 1.56, .03]); N = unit((p - c)); q, n2 = Onto()(c + N * .2, -N, .003); q = smooth_line(q, 3); return [sweep(q, FLAT(.011, .003), N, slot=slot_, wfn=rigid_w(('head', .85), ('jaw', .15)))]
def ring_studs(L, r, n, slot_, r_=.0036, up=.0, out_=.0):
    if L: return []
    i = (np.arange(n) * len(r) // n); c = r.mean(0); N = unit((r[i] - c) * [1, 0, 1]); return studs(r[i] + N * out_ + [0, up, 0], N, r_, .0026, slot_, rigid_w(('head', 1)), 6)
IRON = [slot('steel', 'steel', '#8a8478', True), slot('strap', 'leather', '#3a2618'), slot('rivets', 'steel', '#8a8d90'), slot('plume', 'feather', '#b02a2a')]
HAT = dict(hide=.07, erode=0, hat=True)
def cap_lining(L, e=.008, slot_=1, lo=1.618, tilt=.02): r = hring(lo, e, [40, 20, 10][L]); c = r.mean(0); return []
@garment(layer=8, slots=IRON, **HAT)
def skullcap(L):   # casquete: the plainest iron cap, a hammered bowl with a riveted band
    m, R = bowl(L, DOME(1.622, 1.742), .013, tilt=.016, dents=5, ridge=.002); o = [m]; b = brim(L, R[0] + [0, -.001, 0], [(.0025, .002), (.003, .014)], 0, two=False) if False else []; rr = R[0]; d = unit((rr - rr.mean(0)) * [1, 0, 1]); o.append(sweep(rr + d * .0005 + [0, .009, 0], FLAT(.020, .0028), d, closed=True, slot=0, wfn=rigid_w(('head', 1)))); return o[1:] + [m.rim(.006)] + ring_studs(L, rr, 18, 2, .0034, .009, .003) + chin_strap(L)
@garment(layer=8, slots=IRON, **HAT)
def sallet(L):   # celada: deeper bowl drawn to a low keel, turned out over the nape
    low = lambda a: 1.624 - .052 * ss(2.25, 1.35, np.minimum(a, 2 * PI - a)); nu = [60, 30, 14][L]; m, R = bowl(L, DOME(1.632, 1.746), .015, nu=nu, tilt=.006, dents=12, ridge=.010); a = np.arange(nu) / nu * 2 * PI; c = R[0].mean(0); d = unit((R[0] - c) * [1, 0, 1]); S1 = []
    bk = ss(1.5, .2, np.minimum(a, 2 * PI - a))
    for v in np.linspace(0, 1, [6, 4, 2][L]): q = R[0] + d * (.010 * v * ss(2.0, 1.2, np.minimum(a, 2 * PI - a)) + .055 * bk * v ** 2.2)[:, None]; q[:, 1] = R[0][:, 1] * (1 - v) + (low(a) - .012 * bk) * v; S1.append(q)
    s_ = loft(np.array(S1)); s_.slot = 0; s_.wfn = rigid_w(('head', 1)); s_.uv_tube([0, 1.5, HZ0], [0, 1.8, HZ0], R=.1); return (pipe(s_, .0036, [6, 4][L], 0, sel=lambda p: p[:, 1].mean() < 1.63 and np.ptp(p[:, 1]) > .01, step=.012) if L < 2 else []) + [m, s_.rim(.004)] + ring_studs(L, R[1], 16, 2, .0034, 0, .001) + chin_strap(L)
@garment(layer=8, slots=IRON, **HAT)
def kettle(L):   # capacete: kettle hat, two plates riveted on a keel, broad sloping brim
    m, R = bowl(L, [(1.640, 1, 0), (1.662, .995, 0), (1.688, .93, .001), (1.712, .80, .002), (1.732, .60, .003), (1.746, .36, .003), (1.754, .14, .003), (1.756, 0, .003)], .018, dents=8, ridge=.006); return [m] + brim(L, R[0], [(.004, -.004), (.022, -.016), (.044, -.028), (.058, -.033)], 0, .0022, 4, .0034) + ring_studs(L, R[1], 20, 2, .0036, -.006, .001) + chin_strap(L)
@garment(layer=8, slots=IRON, **HAT)
def cabasset(L):   # cabacete: almond skull with a small stalk, narrow sloping brim
    m, R = bowl(L, [(1.632, 1, 0), (1.655, .995, .0), (1.682, .94, .003), (1.708, .82, .007), (1.732, .63, .012), (1.750, .42, .018), (1.764, .22, .024), (1.773, .09, .030), (1.782, .035, .035), (1.790, .02, .042), (1.791, 0, .043)], .016, dents=3, ridge=.006); return [m] + brim(L, R[0], [(.003, -.003), (.018, -.010), (.032, -.016)], 0, .001, 2, .0034) + ring_studs(L, R[1], 20, 2, .0034, -.008, .001) + chin_strap(L)
@garment(layer=8, slots=IRON, **HAT)
def morion(L):   # the early morion of the 1530s: low comb, brim beginning to rise at front and back
    m, R = bowl(L, DOME(1.634, 1.744, 10), .016, dents=9); up = lambda k: (lambda a: -.012 + k * np.cos(a * 2) ** 1 * .5 + k * .5); o = [m] + comb(L, .020, 1.744) + brim(L, R[0], [(.003, -.004), (lambda a: .020 + .004 * np.cos(2 * a), lambda a: -.012 + .004 * np.cos(2 * a)), (lambda a: .036 + .014 * np.cos(2 * a), lambda a: -.014 + .018 * np.cos(2 * a))], 0, 0, 2, .0034) + ring_studs(L, R[1], 20, 2, .0034, -.007, .001); return o + chin_strap(L)
def comb(L, h, top, z0=.118, z1=-.085, slot_=0, e=.0):
    """a keel of sheet steel along the crown"""
    n_ = [22, 11, 6][L]; t = np.linspace(0, 1, n_); cz = HZ0; an = np.linspace(.12, PI - .12, n_); rz = .116; ry = top - 1.634; p = np.stack([0 * an, 1.634 + np.sin(an) ** .9 * (ry + .001), cz + np.cos(an) * rz], 1); hh = h * np.sin(np.linspace(0.06, PI - .06, n_)) ** .7; nrm_ = unit(np.stack([0 * an, np.sin(an), np.cos(an) * .8], 1)); R = [p + np.array([s_ * w, 0, 0]) + nrm_ * (hh * v)[:, None] for s_, w, v in ((1, .008, -.15), (1, .0045, .5), (1, .003, .92), (0, 0, 1.05), (-1, .003, .92), (-1, .0045, .5), (-1, .008, -.15))]; m = loft(np.array(R), closed=False); nn = m.normals(); m = m if nn[:n_, 0].mean() > 0 else loft(np.array(R), closed=False, flip=True); m.slot = slot_; m.wfn = rigid_w(('head', 1)); m.uv_planar(); return [m]
def plume(L, base, back=.16, up=.10, slot_=3, n=3, seed=2):
    if L == 2: n = 1
    g = np.random.default_rng(seed); o = []
    for i in range(n):
        m_ = [12, 6, 3][L]; t = np.linspace(0, 1, m_); sx = (i - (n - 1) / 2) * .030; p = np.array(base) + np.stack([sx * t + .006 * np.sin(t * 4 + i), up * np.sin(t * 2.0) * (1 - .12 * i), -back * t ** 1.3 * (1 + .1 * i)], 1); w = .030 * np.sin(np.clip(t * .92 + .10, 0, 1) * PI) ** .6 + .003; tg = unit(np.gradient(p, axis=0)); sd = np.array([1., 0, 0]); nn = unit(np.cross(tg, sd)); k = [5, 3, 3][L]; R = [p + np.outer(w * s_ * (1 + .12 * np.sin(t * 40 + s_ * 3)), sd) + nn * (-.012 * s_ * s_ * (w / .03))[:, None] - [0, .006 * s_ * s_, 0] for s_ in np.linspace(-1, 1, k)]; m = loft(np.array(R), closed=False, flip=True); m.slot = slot_; m.wfn = rigid_w(('head', 1)); o.append(m)
    return o
def burgonet_(L, pl=False):   # open burgonet: combed bowl, peak over the brow, hinged cheek pieces, a neck guard
    nu = [60, 30, 14][L]; m, R = bowl(L, DOME(1.628, 1.744, 10), .017, nu=nu, tilt=.008, dents=0, ridge=0); a = np.arange(nu) / nu * 2 * PI; r0 = R[0]; c = r0.mean(0); d = unit((r0 - c) * [1, 0, 1]); W = rigid_w(('head', 1)); fr = ss(1.05, .2, np.abs(a - PI)); bk = ss(1.9, .8, np.minimum(a, 2 * PI - a)); o = [m] + comb(L, .024, 1.746)
    pk = loft(np.array([r0 + d * (fr * .052 * v - .004 * (fr <= 0))[:, None] + np.outer(fr * (-.010 * v + .006 * np.sin(v * PI)), [0, 1, 0]) + [0, .002, 0] for v in np.linspace(0, 1, [5, 3, 2][L])])); pk.clip(fr[np.arange(len(pk.P)) % nu] - .02); pk.uv_planar(); ng = [r0 + d * (bk * .006 + bk * .050 * v ** 2)[:, None] - np.outer(bk * .085 * v, [0, 1, 0]) for v in np.linspace(0, 1, [6, 3, 2][L])]; ng = loft(np.array(ng)); ng.clip(bk[np.arange(len(ng.P)) % nu] - .02); ng.uv_tube([0, 1.5, HZ0], [0, 1.8, HZ0], R=.1)
    for q in (pk, ng): q.slot = 0; q.wfn = W; o += (pipe(q, .0032, [5, 4][L], 0, step=.012) if L < 2 else []) + [q.rim(.004)]
    for s_ in (1, -1):   # cheek pieces
        y1 = np.linspace(1.632, 1.500, [10, 5, 3][L]); z1 = np.linspace(-.022, .082, [7, 4, 3][L]); P = np.array([[[s_ * .25, yy, -.018 + (zz + .022) * (1 - .30 * v) + .016 * v] for zz in z1] for yy, v in zip(y1, np.linspace(0, 1, len(y1)))]); q, N = Onto()(P.reshape(-1, 3), [-s_, 0, 0], .010); q[:, 0] = s_ * np.maximum(np.abs(q[:, 0]), np.interp(q[:, 1], [1.50, 1.54, 1.60, 1.635], [.066, .088, .100, .096])); k = loft(q.reshape(len(y1), len(z1), 3), closed=False, flip=s_ < 0); nn = k.normals(); k = k if nn[:, 0].mean() * s_ > 0 else loft(q.reshape(len(y1), len(z1), 3), closed=False, flip=s_ > 0); k.slot = 0; k.wfn = W; o += (pipe(k, .003, 5, 0, step=.012) if L == 0 else []) + [k.rim(.004)]
    return o + ring_studs(L, R[1], 18, 2, .0034, -.004, .001) + (plume(L, [0, 1.735, -.055], .22, .09, 3) if pl else [])
@garment(layer=8, slots=IRON, **HAT)
def burgonet(L): return burgonet_(L)
@garment(layer=8, slots=IRON, **HAT)
def burgonet_plume(L): return burgonet_(L, True)
@garment(layer=8, slots=[slot('cloth', 'quilt', '#b8a884', True), slot('band', 'leather', '#4a3220'), slot('tie', 'linen', '#9a8a66')], **HAT)
def cap_quilted(L):   # cotton arming cap worn alone by those who had no iron
    m, R = bowl(L, DOME(1.618, 1.735), .016, tilt=.014); m.P += m.normals() * (.002 * np.cos(np.arctan2(m.P[:, 0], m.P[:, 2] - HZ0) * 12))[:, None]; o = [m.rim(.006)]; r = R[0]; d = unit((r - r.mean(0)) * [1, 0, 1]); return [sweep(r + [0, .006, 0], FLAT(.014, .004), d, closed=True, slot=1, wfn=rigid_w(('head', 1)))] + o + chin_strap(L, 2)
FELT = [slot('felt', 'suede', '#1b181b', True), slot('band', 'leather', '#2a1c12'), slot('plume', 'feather', '#d8d2c4'), slot('badge', 'gold', '#c9a14a')]
def felt_hat(L, crown, br, drop_=.004, wave=.008, seed=1, e=.012, tall=1.0, slot_=0, dent_=.010, tilt=.02, curl=0.):
    """a brimmed hat: soft crown with a crease, waving brim. br: brim width"""
    m, R = bowl(L, [(1.636, 1, 0), (1.655, .99, 0), (1.69 * 1, .965, .001), (1.636 + .085 * tall, .90, .003), (1.636 + .100 * tall, .78, .004), (1.636 + .107 * tall, .5, .004), (1.636 + .106 * tall, .2, .004), (1.636 + .105 * tall, 0, .004)], e, tilt=tilt); t = ss(1.68, 1.74, m.P[:, 1]); m.P[:, 1] -= dent_ * t * np.exp(-(m.P[:, 0] / .022) ** 2); m.P += np.stack([.004 * vnoise(m.P, 22, seed), .003 * vnoise(m.P, 19, seed + 3), .004 * vnoise(m.P, 21, seed + 5)], 1) * t[:, None]; r = R[0]; d = unit((r - r.mean(0)) * [1, 0, 1]); o = [m] + brim(L, r, [(.003, -.003)] + [(br * v, -drop_ * np.sin(v * PI) - drop_ * v + curl * v ** 3) for v in np.linspace(.2, 1, [5, 3, 2][L])], slot_, wave, seed, .0028); o.append(sweep(r + [0, .012, 0] + d * .001, FLAT(.018, .003), d, closed=True, slot=1, wfn=rigid_w(('head', 1)))); return o
@garment(layer=8, slots=[{**FELT[0], 'color': '#e4ddcd'}, {**FELT[1], 'color': '#b9ad94'}] + FELT[2:], **HAT)
def hat_white(L): return felt_hat(L, 0, .075, .006, .007, 3, tall=1.0)        # the old Marquis's white hat, in the Great Captain's fashion
@garment(layer=8, slots=FELT, **HAT)
def hat_black(L): return felt_hat(L, 0, .100, .012, .012, 7, tall=.95, tilt=.03)   # broad and greasy: the men of Chile
@garment(layer=8, slots=[slot('straw', 'plait', '#c2a562', True, uv=1), slot('band', 'linen', '#5a3a2a')], **HAT)
def hat_straw(L): return felt_hat(L, 0, .110, .010, .008, 5, tall=1.0, dent_=.004)
def flat_cap(L, pl=False, badge=True, slash=True):   # gorra: a soft pancake crown on a band, narrow turned-up brim, worn tipped to one side
    nu = [56, 28, 14][L]; r = hring(1.640, .011, nu, .018); a = np.arange(nu) / nu * 2 * PI; c = r.mean(0); d = unit((r - c) * [1, 0, 1]); W = rigid_w(('head', 1)); tip = lambda P: P + np.outer(.16 * (P[:, 0]) * ss(1.63, 1.68, P[:, 1]), [0, -1, 0]); pl_ = .0035 * np.sin(a * 17) + .003 * np.sin(a * 11 + 1); R = []
    for h, k, w in ((0, 0, 0), (.024, .002, .2), (.036, .020, .8), (.044, .036, 1.), (.053, .043, 1.), (.062, .036, 1.), (.068, .012, .9), (.071, -.025, .6), (.073, -.060, .3), (.072, -.0999, 0.)): q = r + d * (k + pl_ * w)[:, None] + [0, h, -.004 * w]; q = q if k > -.09 else q.mean(0) + (q - q.mean(0)) * .02; R.append(tip(q))
    m = loft(np.array(R[::-1])); m.slot = 0; m.wfn = W; m.uv_planar(); br = [tip(r + d * o_[:, None] + np.outer(u, [0, 1, 0])) for o_, u in ((0 * a + .001, 0 * a + .002), (0 * a + .016, -.004 + .004 * np.cos(a * 2)), (0 * a + .026, .008 + .006 * np.cos(a * 2)), (0 * a + .029, .022 + .008 * np.cos(a * 2)))]; b = loft(np.array(br)); b.slot = 0; b.wfn = W; o = [m] + (pipe(b, .0026, [5, 4][L], 0, sel=lambda p: np.linalg.norm((p - c) * [1, 0, 1], axis=1).mean() > .11, step=.012) if L < 2 else []) + [b.rim(.004)]
    if badge and L == 0: i = int(nu * .60); o += studs([br[2][i] + d[i] * .004 + [0, .004, 0]], [unit(d[i] + [0, .3, 0])], .011, .005, 3, W, 9)
    return o + (plume(L, [-.085, 1.672, .03], .20, .055, 2, 2) if pl else [])
VEL = [slot('felt', 'velvet', '#17141a', True)] + FELT[1:]
@garment(layer=8, slots=VEL, **HAT)
def flatcap(L): return flat_cap(L)
@garment(layer=8, slots=VEL, **HAT)
def flatcap_plume(L): return flat_cap(L, True)
@garment(layer=8, slots=[slot('wool', 'wool', '#9c2b22', True)], **HAT)
def cap_wool(L):   # the red knitted cap of mariners: rolled edge, crown slumped back
    m, R = bowl(L, [(1.626, 1, 0), (1.655, 1.01, 0), (1.685, .98, .004), (1.712, .86, .010), (1.735, .68, .020), (1.750, .48, .032), (1.757, .28, .044), (1.755, .1, .054), (1.752, 0, .057)], .012, tilt=.020); m.P += m.normals() * (.0035 * vnoise(m.P, 26, 3) * ss(1.65, 1.70, m.P[:, 1]))[:, None]; r = R[0]; d = unit((r - r.mean(0)) * [1, 0, 1]); a = np.arange(len(r)) / len(r) * 2 * PI; return [m, sweep(r + [0, .008, 0] + d * .002, np.stack([np.cos(np.arange(7) / 7 * 6.283) * .014, np.sin(np.arange(7) / 7 * 6.283) * .007], 1), d, closed=True, wfn=rigid_w(('head', 1)))]
@garment(layer=8, slots=[slot('cloth', 'linen', '#a89878', True)], **HAT)
def headscarf(L):   # a cloth bound round the head and knotted behind
    M = shell(L, .008, taut=16, mask=HEADW > .5, fold=lambda B_, P: .0022 * np.sin(P[:, 1] * 120 + P[:, 2] * 60 + 3 * vnoise(P, 16, 2)), fine=True); M.clip(field(M, np.where(HEADW > .5, y - (1.622 + .16 * (z - .03) * (z < .03) + .10 * (z - .03) * (z > .03)), -1))); M.uv_planar(); W = rigid_w(('head', 1)); M.wfn = W; n_ = [9, 5, 3][L]; o = (pipe(M, .0045, 5, 0, step=.012) if L < 2 else []) + [M.rim(.003)]; k = np.array([0, 1.592, -.094]); o += studs([k], [[0, 0, -1.]], .016, .014, 0, W, 8)
    for s_ in (-1, 1): t = np.linspace(0, 1, n_); p = k + np.stack([s_ * (.006 + .030 * t), -.11 * t - .004 * np.sin(t * 7), -.012 * t - .01 * np.sin(t * 3)], 1); w = .010 + .016 * t; R = [p + np.outer(w * q, [1., .2, 0]) + np.outer(.005 * np.cos(q * 3) * t, [0, 0, 1]) for q in (-1, 0, 1)]; m = loft(np.array(R), closed=False); m.wfn = W; o.append(m)
    return o
@garment(layer=8, slots=[slot('cloth', 'wool', '#17151a', True)], **HAT)
def bonete(L):   # a priest's four-cornered bonnet
    nu = [48, 24, 12][L]; r = hring(1.640, .010, nu, .012); a = np.arange(nu) / nu * 2 * PI; c = r.mean(0); q4 = np.abs(np.cos(2 * (a + PI / 4))) ** .7; d = unit((r - c) * [1, 0, 1]); W = rigid_w(('head', 1)); R = []
    for h, k, w in ((0, 0, 0), (.03, .004, .3), (.06, .012, .8), (.076, .016, 1), (.082, .004, 1), (.076, -.04, .5), (.070, -.07, .2)): R.append(r + d * (k + .016 * w * (q4 - .5))[:, None] + np.outer(h + .012 * w * (q4 - .5) * (h > .05), [0, 1, 0]))
    R.append(R[-1].mean(0) + (R[-1] - R[-1].mean(0)) * .02); m = loft(np.array(R[::-1])); m.wfn = W; m.uv_planar(); rs = []
    if L < 2:
        for k in range(4): an = PI / 4 + k * PI / 2; i = int(an / (2 * PI) * nu) % nu; rs.append(sweep(np.array([R[3][i], .5 * R[3][i] + .5 * R[6][i] + [0, .016, 0], R[6].mean(0) + [0, .006, 0]]), RND(1, 5) * [.004, .007], [0, 1., 0], wfn=W))
    return [m] + rs
@garment(layer=8, slots=[slot('silk', 'velvet', '#e6dcc4', True), slot('orphrey', 'gold', '#c2a052'), slot('lappet', 'velvet', '#8e1626')], **HAT)
def mitre(L):   # low mitre of the early sixteenth century, gold bands, two lappets
    nu = [64, 32, 14][L]; r = hring(1.636, .012, nu, .010); a = np.arange(nu) / nu * 2 * PI; c = r.mean(0); W = rigid_w(('head', 1)); pk = np.maximum(np.abs(np.cos(a)), 0) ** 1.6; R = [c + (r - c) * [1 + .05 * v, 1, 1 - .55 * v ** 1.5] + np.outer(.035 * v + .115 * v * pk, [0, 1, 0]) for v in np.linspace(0, 1, [12, 6, 3][L])]; m = loft(np.array(R[::-1])); m.wfn = W; m.uv_planar(); o = [m.rim(.004)]; d = unit((r - c) * [1, 0, 1]); o.append(sweep(r + [0, .010, 0] + d * .001, FLAT(.022, .003), d, closed=True, slot=1, wfn=W))
    for s_ in (1, -1): i = nu // 2 if s_ > 0 else 0; p = np.array([q[i] for q in R]); o.append(sweep(p + [0, 0, .002 * s_], FLAT(.020, .003), [0, 0, 1. * s_], slot=1, wfn=W))
    if L < 2:
        for s_ in (1, -1): t = np.linspace(0, 1, 7); p = np.stack([s_ * (.030 + .018 * t), 1.64 - .24 * t, -.098 - .055 * ss(0, .6, t) - .02 * t], 1); o.append(sweep(p, FLAT(.036, .003), [0, .1, -1.], slot=2, wfn=lambda P, Wb: dense(len(P), ('head', ss(1.48, 1.60, P[:, 1])), ('chest', 1 - ss(1.48, 1.60, P[:, 1])))))
    return o
# ================================================================== women of the city
@garment(layer=4, slots=[slot('cloth', 'wool', '#7a2a30', True), slot('linen', 'linen', '#ebe4d4'), slot('trim', 'velvet', '#1c1719')], hide=.30, erode=1)
def kirtle(L):   # saya: square-necked bodice over a white chemise, full skirt gathered at the waist to the ground
    M, sk, H = robe(L, 'kirtle', 1.03, .03, 3.3, gather=1.5, pleats=21, e=.016, top=(.060, 1.44, 1.49)); w = np.maximum(np.maximum(np.abs(M.P[:, 0]) - .098, 1.335 - M.P[:, 1]), (.0 - M.P[:, 2]) * 2); sl = field(M, limb(ARM, UA, .86)); M.clip(np.minimum(np.maximum(w, 0 * w - 1) + 0, sl)); M.uv_by(limb_axes(M, ['arm'])); o = pipe(M, .0042, 5, 2, sel=lambda p: p[:, 1].mean() > 1.25, step=.012) * (L < 2) + [M.rim(.004), sk.rim(.006)]
    C = cut(L, loose('chemise', .009, 12, BODICE(fa=1.0), ease=lambda B_: 1.01 + .16 * (ARMS > .3), pin=(y > 1.43) | (ARMS < .3) & (y < 1.1) | (ARMS > .3) & (sum(np.where(ARM[S] > .3, FA[S], 0) for S in 'LR') > .88), thick=.006, soft=.9), True); C.clip(field(C, neckline(.062, 1.442, 1.492))); C.clip(field(C, limb(ARM, FA, .92))); C.clip(np.maximum(np.where(field(C, ARMS) > .3, field(C, limb(ARM, UA, .80, False)), -1), np.minimum(np.minimum(.108 - np.abs(C.P[:, 0]), C.P[:, 1] - 1.325), C.P[:, 2] + .01))); C.uv_by(limb_axes(C, ['arm'])); C.slot = 1; return o + [C.rim(.003)] + frill(L, 1, .55, .010, .5) + cuffs(L, 1, .89, .955, .010, .004)
@garment(layer=5, slots=[slot('linen', 'linen', '#e6dece', True)], hide=0)
def apron(L):
    nu, nv = [(37, 36), (15, 12), (6, 4)][L]; M, sk, H2 = robe(0, 'kirtle', 1.03, .03, 3.3, gather=1.5, pleats=21, e=.016); on = Onto([sk]); P = np.array([[[u * (.15 + .07 * v), 1.02 - .74 * v, .8] for u in np.linspace(-1, 1, nu)] for v in np.linspace(0, 1, nv)]); q, N = on(P.reshape(-1, 3), lift=.016); q = q.reshape(nv, nu, 3); z0 = q[..., 2].copy(); zz = z0.copy()
    for _ in range(3): pz = np.pad(zz, 1, mode='edge'); zz = np.maximum(z0, (pz[1:-1, 1:-1] * 2 + pz[2:, 1:-1] + pz[:-2, 1:-1] + pz[1:-1, 2:] + pz[1:-1, :-2]) / 6)
    q[..., 2] = zz + .004; q = q.reshape(-1, 3); m = loft(q.reshape(nv, nu, 3), closed=False); m = m if m.normals()[:, 2].mean() > 0 else loft(q.reshape(nv, nu, 3), closed=False, flip=True); m.wfn = robe_w(1.03); return [m.rim(.003)] + belt_on(L, hull_on(.028), 1.03, .022, 0, 0, False)
@garment(layer=8, slots=[slot('linen', 'linen', '#ece5d6', True)], **HAT)
def coif(L):   # toca: white linen over the hair, falling on the shoulders
    nu, nv = [(45, 40), (21, 12), (9, 5)][L]; A = np.linspace(-1, 1, nu); c = np.array([0, 1.60, .02]); R = []
    for v in np.linspace(0, 1, nv):
        if v < .5: t = v / .5; el = (1 - t) * 1.45; fr = .55 + .35 * t; an = A * (PI * fr * .92); dr = np.stack([np.sin(an) * np.cos(el), np.full(nu, np.sin(el)), -np.cos(an) * np.cos(el) + .0], 1); q = c + dr * [.096, .124, .122] + [0, 0, -.004]; R.append(q)
        else: t = (v - .5) / .5; an = A * (PI * .90 * .92) * (1 - .20 * t); w = .010 * np.sin(A * 15) * t; R.append(np.stack([np.sin(an) * (.096 + .075 * ss(.15, 1, t) + w), 1.60 - .22 * t + 0 * an, .016 - np.cos(an) * (.122 + .035 * t + w)], 1))
    m = loft(np.array(R), closed=False); nn = m.normals(); m = m if (nn * (m.P - c)).sum() > 0 else loft(np.array(R), closed=False, flip=True); m.wfn = lambda P, Wb: (lambda h: dense(len(P), ('head', h), ('chest', 1 - h)))(ss(1.44, 1.56, P[:, 1])); return [m.rim(.003)]
if __name__ == '__main__': run(S_, sys.argv[1:] or list(S_))
