"""The first wardrobe, and the pattern every garment file follows: Pizarro's harness (hose, breeches, doublet, cuirass, boots, belt, cabasset, cape)
and Atahualpa's dress (unku, yacolla, llautu with the mascapaycha, ear spools, sandals, wristlets).
Run: <bpy python> tools/blender/garments_base.py [name ...]   -> game/assets/people/g_<name>.hmz      Library and rules: glib.py, docs/CHARACTERS.md"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glib import *
B = body(); X = B.X; x, y, z = X.T; PI = np.pi
ARM = {S: B.arm(S) for S in 'LR'}; LEG = {S: B.leg(S) for S in 'LR'}; ARMS = ARM['L'] + ARM['R']; LEGS = LEG['L'] + LEG['R']; HEADW = B.w('head', 'jaw', 'eyeL', 'eyeR'); TRUNK = (ARMS < .3) & (HEADW < .5)
UA = {S: B.along('upperArm' + S, 'foreArm' + S) for S in 'LR'}; FA = {S: B.along('foreArm' + S, 'hand' + S) for S in 'LR'}; TH = {S: B.along('thigh' + S, 'shin' + S) for S in 'LR'}; SH = {S: B.along('shin' + S, 'foot' + S) for S in 'LR'}
NU = [56, 30, 14]; SG = {'L': 1, 'R': -1}
# ---- fields: positive = keep. Cut a shell with M.clip(field(M, f))
def limb(w, t, cut, below=True):
    """keep the limb up to parameter `cut` (below=False: beyond it); everything that is not this limb is kept"""
    o = np.ones(B.n)
    for S in 'LR': o = np.minimum(o, np.where(w[S] > .3, (cut - t[S]) if below else (t[S] - cut), 1.))
    return o
neck = lambda h=1.445, k=.45: h - k * (z + .01) - y            # below a plane that is higher at the nape than at the throat
def on_limb(w, t, a, b): return sum(np.where(w[S] > .3, ss(a, b, t[S]), 0.) for S in 'LR')   # 0..1 ramp along a limb, 0 elsewhere
def limb_axes(M, parts):
    """uv groups for uv_by: trunk as one tube round the spine, each arm / leg round its own axis"""
    g = [((1 - field(M, ARMS) - field(M, LEGS)).clip(0), [0, .6, .03], [0, 1.5, .03])]
    for S in 'LR':
        if 'arm' in parts: g.append((field(M, ARM[S]), B.P['hand' + S], B.P['upperArm' + S]))
        if 'leg' in parts: g.append((field(M, LEG[S]), B.P['foot' + S], B.P['thigh' + S]))
    return g
G = {}
def garment(**kw):
    def deco(f): G[f.__name__] = (f, kw); return f
    return deco

# ================================================================== Spain, 1530s
@garment(layer=1, slots=[{'name': 'cloth', 'fabric': 'wool', 'color': '#2a2522', 'main': True}], hide=.03)
def hose(L):   # cut-on-the-bias wool hose, waist to ankle (always worn with shoes or boots)
    M = shell(L, .003, taut=2, mask=(LEGS > .2) | (y < 1.05)); M.clip(field(M, 1.0 - y)); M.clip(field(M, .3 - ARMS)); M.clip(field(M, limb(LEG, SH, .93))); M.uv_by(limb_axes(M, ['leg'])); return [M]
@garment(layer=2, slots=[{'name': 'cloth', 'fabric': 'velvet', 'color': '#15130f', 'main': True}], hide=.06, erode=3)
def breeches(L):   # paned trunk hose: full at the hip, gathered into a band at mid thigh. In the A-pose the hands hang below the waist: always cut the arms away from leg wear
    puff = lambda B_: .005 + .050 * ss(1.03, .90, y) * np.where(LEGS > .3, ss(.56, .36, np.maximum(TH['L'] * (LEG['L'] > .3), TH['R'] * (LEG['R'] > .3))), 1.)
    def panes(B_, P):
        o = 0
        for S in 'LR': a = np.arctan2(P[:, 0] - B.P['thigh' + S][0] - SG[S] * .02, P[:, 2]); o = o + (LEG[S] > .3) * .006 * np.sin(a * 9) * ss(.55, .40, TH[S]) * ss(.02, .2, TH[S])
        return o + .004 * vnoise(P, 28, 3)
    M = shell(L, puff, taut=5, mask=(y < 1.06) & (y > .5), fold=panes); M.clip(field(M, 1.015 - y)); M.clip(field(M, .3 - ARMS)); M.clip(field(M, limb(LEG, TH, .53))); M.rim(.006); M.uv_by(limb_axes(M, ['leg'])); return [M]
@garment(layer=3, slots=[{'name': 'cloth', 'fabric': 'velvet', 'color': '#171412', 'main': True}, {'name': 'linen', 'fabric': 'linen', 'color': '#e6dfd0'}, {'name': 'buttons', 'fabric': 'gold', 'color': '#c9a14a'}], hide=.045)
def doublet(L):   # jubon: padded body, close sleeves, standing collar with the shirt showing at neck and wrist, short skirt
    nu = NU[L]; wr = lambda B_, P: (ARMS > .3) * (.0035 * vnoise(P, 42, 1) + .005 * vnoise(P * [1, 2.2, 1], 16, 2) * on_limb(ARM, UA, .55, 1.0))
    M = shell(L, lambda B_: .009 + .004 * on_limb(ARM, UA, .0, .5), taut=10, mask=(HEADW < .3) & (LEGS < .5), fold=wr); M.clip(field(M, neck(1.448))); M.clip(field(M, limb(ARM, FA, .90))); M.clip(field(M, np.where(ARMS > .3, 1., (y - .995) * 20))); M.uv_by(limb_axes(M, ['arm']))
    sk = skirt(loop_ring(M, .995, nu, sel=field(M, ARMS) < .3), .905, [4, 3, 2][L], flare=.13, folds=.006, seed=4); sk.wfn = skirt_w(1.0, .8, False); sk.rim(.004)
    col = loft([hull_ring(1.44 + .012 * i, nu, .011 - .002 * i, TRUNK, .012) + [0, 0, -.004 * i] for i in range(4)]); col.wfn = rigid_w(('neck', .6), ('chest', .4)); col.rim(.004)
    out = [M.rim(.004), sk, col]
    frill = loft([hull_ring(1.468 + .008 * i, nu, .013 + .003 * i + .0025 * np.sin(np.arange(nu) * PI * .5), TRUNK, .012) + [0, 0, -.012] for i in range(3)]); frill.slot = 1; frill.wfn = rigid_w(('neck', .7), ('chest', .3)); out.append(frill)
    cf = shell(L, lambda B_: .013 + .006 * on_limb(ARM, FA, .88, 1.0), taut=4, mask=ARMS > .3); cf.clip(field(cf, limb(ARM, FA, .985))); cf.clip(field(cf, limb(ARM, FA, .885, False))); cf.clip(field(cf, ARMS - .5)); cf.slot = 1; cf.uv_by(limb_axes(cf, ['arm'])); out.append(cf.rim(.003))
    if L == 0:   # buttons down the breast
        for yb in np.arange(1.40, 1.02, -.034):
            c = drop([[0, yb, .4]], lift=.0)[0] + [0, 0, .016 + .004 * (yb > 1.1)]; b = loft([c + [0, 0, .004] + 0 * ring(c, 0, 0, 6)] + [np.stack([c[0] + np.cos(a_) * r, c[1] + np.sin(a_) * r, np.full(6, c[2] + dz)], 1) for r, dz in ((.0045, .003), (.006, 0)) for a_ in [np.arange(6) / 6 * 2 * PI]], flip=True); b.slot = 2; b.wfn = rigid_w(('chest', .7), ('spine', .3)) if yb > 1.2 else rigid_w(('spine', .8), ('chest', .2)); out.append(b)
    return out
@garment(layer=5, slots=[{'name': 'steel', 'fabric': 'steel', 'color': '#8f959b', 'main': True}, {'name': 'trim', 'fabric': 'gold', 'color': '#a8843c'}, {'name': 'strap', 'fabric': 'leather', 'color': '#3a2416'}], hide=.07, erode=3)
def cuirass(L):   # breast and back of a white harness with gorget, pauldrons and a skirt of lames
    nu = NU[L]; ridge = lambda B_, P: .010 * np.exp(-(P[:, 0] / .022) ** 2) * (P[:, 2] > .03) * ss(1.03, 1.12, P[:, 1]) * ss(1.42, 1.3, P[:, 1]) + .012 * ss(1.10, 1.03, P[:, 1]) * ss(.99, 1.03, P[:, 1])
    M = shell(L, .020, taut=60, mask=(HEADW < .3) & (ARMS < .6) & (y > .95), fold=ridge); M.clip(field(M, neck(1.425, .5))); M.clip(field(M, .45 - ARMS)); M.clip(field(M, y - 1.025)); M.uv_tube([0, .6, .03], [0, 1.5, .03], R=.18); M.rim(.006)
    out = [M]
    lam = skirt(loop_ring(M, 1.025, nu), .87, [7, 4, 2][L], flare=.36, folds=0, seed=2, stiff=.6); g = lam.grid; P = lam.P.reshape(g[0], g[1], 3); c = P.mean(1, keepdims=True); st = (np.arange(g[0]) % 2 == 1)[:, None, None] * .012 if L == 0 else 0; lam.P = (c + (P - c) * (1 + st / np.maximum(np.linalg.norm((P - c)[..., [0, 2]], axis=2, keepdims=True), .05))).reshape(-1, 3); lam.wfn = skirt_w(1.03, .82, False); out.append(lam.rim(.005))
    gor = loft([hull_ring(yy, nu, e, TRUNK, .012) + [0, 0, dz] for yy, e, dz in ((1.495, .012, -.012), (1.47, .013, -.006), (1.44, .022, 0), (1.415, .031, .002), (1.395, .033, .004))]); gor.wfn = rigid_w(('chest', .75), ('neck', .25)); out.append(gor.rim(.005))
    for S in 'LR':   # pauldron: three lames over the point of the shoulder
        pd = shell(L, lambda B_: .030 - .010 * ss(.0, .45, UA[S]), taut=24, mask=ARM[S] > .05, fold=lambda B_, P: .004 * (np.floor(np.clip(UA[S], -.2, .5) * 9) % 2)); pd.clip(field(pd, ARM[S] - .10 - .5 * ss(1.40, 1.30, y))); pd.clip(field(pd, .46 - np.where(ARM[S] > .2, UA[S], 0))); pd.uv_tube(B.P['foreArm' + S], B.P['upperArm' + S]); out.append(pd.rim(.005))
    for m in out[1:]: m.slot = 0
    return out
@garment(layer=2, slots=[{'name': 'leather', 'fabric': 'leather', 'color': '#2b1c12', 'main': True}, {'name': 'sole', 'fabric': 'leather', 'color': '#120c08'}], hide=.04)
def boots(L): return footwear(L, top=.16, ease=.010, cuff=.014)
@garment(layer=2, slots=[{'name': 'leather', 'fabric': 'leather', 'color': '#2b1c12', 'main': True}, {'name': 'sole', 'fabric': 'leather', 'color': '#120c08'}], hide=.04)
def shoes(L): return footwear(L, top=.86, ease=.007, cuff=.0)
def footwear(L, top, ease, cuff):
    """shaft from shin parameter `top` (0 knee .. 1 ankle) down, and a foot lofted heel to toe round the whole foot"""
    nu = [28, 16, 10][L]; out = []
    for S in 'LR':
        k, a = B.P['shin' + S], B.P['foot' + S]; ax = unit(a - k); sel = LEG[S] > .5; R = []
        for s_ in np.linspace(top, .97, max(2, int([9, 5, 3][L] * (1 - top) + 1.5))): r_ = hull_slice(k + (a - k) * s_, -ax, [0, 0, -1], nu, ease + cuff * ss(top + .06, top, s_), sel, .02); R.append(r_)
        R = [r_ for r_ in R if r_ is not None]
        if len(R) > 1: sh = loft(np.array(R)); sh.slot = 0; sh.uv_tube(a, k); out.append(sh.rim(.006))
        f = sel & (y < .105); z0, z1 = X[f, 2].min(), X[f, 2].max(); zs = np.linspace(z0 + .006, z1 - .004, [11, 6, 4][L]); F = [hull_slice([a[0], 0, zz], [0, 0, 1], [1, 0, 0], nu, ease * .8, f, .016) for zz in zs]; F = [r_ for r_ in F if r_ is not None]
        cap = lambda r_, dz, k_: (lambda c: c + (r_ - c) * k_ + [0, 0, dz])(r_.mean(0)); F = [cap(F[0], -.012, .05), cap(F[0], -.009, .6)] + F + [cap(F[-1], .008, .6), cap(F[-1], .012, .05)]; ft = loft(np.array(F)); ft.P[:, 1] = np.maximum(ft.P[:, 1], .001); ft.slot = 0; ft.uv_tube([a[0], .04, z0], [a[0], .04, z1], ref=(0, 1, 0)); out.append(ft)
        q = hull_radial(X[f][:, [0, 2]], nu, .006); so = loft(np.array([np.stack([q[:, 0], np.full(nu, h), q[:, 1]], 1) for h in (.014, .0)] ), flip=True); so.slot = 1; out.append(so)
        for m in out[-3:]: m.wfn = None
    return out
@garment(layer=6, slots=[{'name': 'leather', 'fabric': 'leather', 'color': '#3b2515', 'main': True}, {'name': 'buckle', 'fabric': 'gold', 'color': '#b08d45'}], hide=0)
def belt(L):   # sword belt over the doublet or the lames
    nu = NU[L]; b = loft([hull_ring(yy, nu, e, TRUNK, .025) for yy, e in ((1.032, .024), (1.026, .029), (1.000, .029), (.994, .024))]); b.wfn = rigid_w(('spine', .55), ('hips', .45)); c = np.array([0, 1.013, X[TRUNK & (np.abs(y - 1.013) < .02), 2].max() + .031])
    bk = loft([np.array([c + [sx * w, sy * h, dz] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for w, h, dz in ((.001, .001, .006), (.022, .020, .005), (.024, .022, 0))], flip=True); bk.slot = 1; bk.wfn = b.wfn; return [b, bk]
@garment(layer=8, slots=[{'name': 'steel', 'fabric': 'steel', 'color': '#8b9197', 'main': True}], hide=.08, erode=1, hat=True)
def cabasset(L):   # cabacete: almond skull with a small stalk, narrow brim; worn over an arming cap
    nu = NU[L]; r0 = hull_ring(1.648, nu, .013, HEADW > .5, .02); c = r0.mean(0) * [1, 0, 1]; up = [(1.648, 1.0), (1.69, .985), (1.725, .90), (1.755, .72), (1.778, .46), (1.792, .2), (1.800, .05), (1.806, .0)]; R = [c + (r0 - c) * [k, 0, k] + [0, h, -.012 * (1 - k)] for h, k in up][::-1]
    sk = loft(np.array(R)); br = loft(np.array([c + (r0 - c) * [k, 0, k] + [0, h, 0] for h, k in ((1.650, 1.0), (1.640, 1.16), (1.632, 1.30))])); inn = loft(np.array([c + (r0 - c) * [k, 0, k] + [0, h, 0] for h, k in ((1.632, 1.30), (1.636, 1.0), (1.66, .97))]), flip=True)
    for m in (sk, br, inn): m.wfn = rigid_w(('head', 1)); m.uv_tube([0, 1.6, .02], [0, 1.82, .02], R=.1)
    return [sk, br, inn]
def cape_sheet(L, y_hem, A=1.75, out=.022, taper=.14, folds=.016, seed=3):
    """cloth over the shoulders hanging down the back to y_hem; A: half angle of wrap from the spine (rad)"""
    nu = [41, 21, 11][L]; a = np.linspace(-A, A, nu); cap = TRUNK | (ARMS > .3) & (np.maximum(UA['L'] * (ARM['L'] > .3), UA['R'] * (ARM['R'] > .3)) < .55); r = np.random.default_rng(seed); rows = []
    def arc(yy, ease, sel):   # the part of the outline between -A and A (ring order starts at the back)
        q = hull_ring(yy, 180, ease, sel & (HEADW < .5), .02); ang = np.arange(180) / 180 * 2 * PI; ang = (ang + PI) % (2 * PI) - PI; o = np.argsort(ang); return np.stack([np.interp(a, ang[o], q[o, k]) for k in range(3)], 1)
    rows += [arc(1.462, out * .7, TRUNK), arc(1.43, out, TRUNK | cap), arc(1.38, out + .004, cap), arc(1.31, out + .006, cap)]; base = rows[-1]; c = np.array([0, 0, base[:, 2].mean()]); f = sum(np.sin(n * a * 2.2 + r.random() * 6.28) for n in (3, 5, 8)) / 2.2
    for v in np.linspace(0, 1, [9, 5, 3][L])[1:]: k = 1 - taper * v ** .7; p = c + (base - c) * [k, 0, 1 - .25 * taper * v] + np.outer(folds * f * v ** .6, [0, 0, 1]) + np.outer(np.abs(a) / A * -.03 * v, [0, 0, 1]); p[:, 1] = 1.31 + (y_hem - 1.31) * v + .03 * v * (np.abs(a) / A) ** 2; rows.append(p)
    m = loft(np.array(rows), closed=False); m.wfn = cloak_w; m.pattern(0, m.UV[..., 0].max(), m.UV[..., 1].min(), 0); return m
@garment(layer=7, slots=[{'name': 'cloth', 'fabric': 'wool', 'color': '#3a1512', 'main': True}, {'name': 'cord', 'fabric': 'plait', 'color': '#c9b27a'}], hide=0)
def cape(L):   # the short Spanish capa, cord across the chest
    m = cape_sheet(L, .86, A=1.9); return [m] + cord(L, m, 1)
def cord(L, m, slot):
    nv, nu = m.grid; P = m.P.reshape(nv, nu, 3); a, b = P[1, 0], P[1, -1]; t = np.linspace(0, 1, [9, 5, 3][L]); line = a[None] * (1 - t)[:, None] + b[None] * t[:, None]; line[:, 1] -= .05 * np.sin(t * PI); line = drop(line * [1, 1, 0] + [0, 0, .5], lift=.022); line[0], line[-1] = a, b
    c = loft(np.array([line + [0, dy, dz] for dy, dz in ((.006, 0), (0, .006), (-.006, 0), (0, -.004))]).transpose(1, 0, 2)[:, :, :].transpose(1, 0, 2), closed=True) if False else loft(np.stack([line + [0, .006, 0], line + [0, 0, .007], line + [0, -.006, 0]], 0), closed=False)
    c.slot = slot; c.wfn = rigid_w(('chest', 1)); return [c]

# ================================================================== Tawantinsuyu
UNKU = dict(a=[0, .5, .03], b=[0, 1.45, .03], R=.19)
@garment(layer=3, slots=[{'name': 'cloth', 'fabric': 'cumbi', 'color': '#a3231f', 'main': True}], hide=.05, erode=3, hide_above=.93)
def unku(L, hem=.52, cut=.30):   # sleeveless tunic woven in one piece: shoulder to knee, no waist seam, a slit for the head. Pattern uv: one turn round the body, hem 0 .. shoulder 1
    nu = NU[L]; cap = np.where(ARMS > .3, ss(.5, .3, np.maximum(UA['L'] * (ARM['L'] > .3), UA['R'] * (ARM['R'] > .3))), 1.)
    M = shell(L, lambda B_: .014 + .035 * B.Ns[:, 0] ** 2 * ss(1.36, 1.24, y) * (ARMS < .3), taut=34, mask=cap * (HEADW < .3) * (y > .9), fold=lambda B_, P: .006 * vnoise(P * [1, .35, 1], 22, 5) * ss(1.35, 1.15, P[:, 1])); M.clip(field(M, neck(1.432, .42))); M.clip(field(M, limb(ARM, UA, cut))); M.clip(field(M, y - .965)); M.wfn = skirt_w(.99, .74)
    sk = skirt(loop_ring(M, .965, nu), hem, [11, 6, 3][L], flare=.13, folds=.02, seed=6, stiff=.75); sk.wfn = skirt_w(.99, .74); sk.rim(.004)
    for m in (M, sk): m.uv_tube(**UNKU); m.pattern(-PI * .19, PI * .19, 0, .95)
    return [M.rim(.004), sk]
@garment(layer=3, slots=[{'name': 'cloth', 'fabric': 'wool', 'color': '#8a6a4a', 'main': True}], hide=.05, erode=3, hide_above=.93)
def unku_plain(L): return unku(L, hem=.55, cut=.24)          # the common man's awasqa tunic, a little shorter and narrower on the shoulder
@garment(layer=7, slots=[{'name': 'cloth', 'fabric': 'cumbi', 'color': '#6b2a5e', 'main': True}, {'name': 'knot', 'fabric': 'cumbi', 'color': '#6b2a5e'}], hide=0)
def yacolla(L):   # the mantle: over both shoulders, corners knotted on the breast
    m = cape_sheet(L, .60, A=1.95, folds=.02, taper=.10, seed=8); out = [m] + cord(L, m, 1); out[1].slot = 1; return out
@garment(layer=8, slots=[{'name': 'cord', 'fabric': 'plait', 'color': '#b3262b', 'main': True}, {'name': 'fringe', 'fabric': 'fringe', 'color': '#c21d25'}, {'name': 'gold', 'fabric': 'gold', 'color': '#e0b54c'}, {'name': 'feather', 'fabric': 'feather', 'color': '#ece7da'}], hide=.03, erode=1, hat=True)
def llautu_royal(L): return llautu_(L, True)
@garment(layer=8, slots=[{'name': 'cord', 'fabric': 'plait', 'color': '#3b2f2a', 'main': True}], hide=.03, erode=1, hat=True)
def llautu(L): return llautu_(L, False)
def llautu_(L, royal):   # cords wound several times round the head; the Sapa Inca's carries the red fringe on the brow, a gold plate and two feathers
    band = .018 - np.abs(y - (1.657 + .10 * z)); M = shell(L, .0075, taut=8, mask=HEADW > .5, fold=lambda B_, P: .0022 * np.sin((P[:, 1] - .10 * P[:, 2]) * 2 * PI / .0085)); M.clip(field(M, band)); M.uv_tube([0, 1.6, .02], [0, 1.75, .02], R=.095); M.pattern(-PI * .095, PI * .095, .03, .08); out = [M.rim(.004)]
    if royal:
        nx = [7, 5, 3][L]; xs = np.linspace(-.027, .027, nx); top = drop(np.stack([xs, np.full(nx, 1.650), np.full(nx, .4)], 1), lift=.011); rows = [top, drop(np.stack([xs, np.full(nx, 1.636), np.full(nx, .4)], 1), lift=.008), drop(np.stack([xs * 1.06, np.full(nx, 1.622), np.full(nx, .4)], 1), lift=.006)]; fr = loft(np.array(rows), closed=False); fr.slot = 1; fr.UV *= 1.; out.append(fr)
        c = drop([[0, 1.672, .4]], lift=.013)[0]; pl = loft(np.array([np.array([c + [sx * w, sy * h, dz] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for w, h, dz in ((.001, .001, .004), (.015, .012, .003), (.017, .014, -.004))]), flip=True); pl.slot = 2; out.append(pl)
        for sx in (-1, 1):
            t = np.linspace(0, 1, [5, 3, 2][L]); mid = c[None] + np.stack([sx * (.008 + .022 * t ** 1.5), .012 + .085 * t, -.02 * t ** 2], 1); w = .011 * np.sin(np.clip(t * 1.1 + .12, 0, 1) * PI) + .002; fe = loft(np.stack([mid - np.outer(w, [1, 0, 0]), mid + [0, 0, .003], mid + np.outer(w, [1, 0, 0])], 1), closed=False); fe.slot = 3; out.append(fe)
        for m in out[1:]: m.wfn = rigid_w(('head', 1))
    return out
@garment(layer=4, slots=[{'name': 'gold', 'fabric': 'gold', 'color': '#e2b64e', 'main': True}], hide=0)
def earspools(L):   # paku: the great gold ear discs of the nobility ("orejones")
    m_, a_ = read_hmz(f'{OUT}/human.hmz'); ears = a_['mask'][:, 2] > 128; out = []; n = [16, 10, 6][L]
    for S in 'LR':
        e = ears & (x * SG[S] > 0) & (y < 1.548); c = X[e].mean(0) + [SG[S] * .004, -.006, .002]; ang = np.arange(n) / n * 2 * PI; R = [np.stack([np.full(n, c[0] + SG[S] * dx), c[1] + np.cos(ang) * r, c[2] + np.sin(ang) * r * SG[S]], 1) for r, dx in ((.0005, .0135), (.012, .0125), (.025, .010), (.027, .006), (.024, .0), (.008, -.004))]; d = loft(np.array(R)); d.wfn = rigid_w(('head', 1)); out.append(d)
    return out
@garment(layer=4, slots=[{'name': 'gold', 'fabric': 'gold', 'color': '#e2b64e', 'main': True}], hide=0)
def wristlets(L):   # chipana: broad gold cuffs
    M = shell(L, .0045, taut=6, mask=ARMS > .3); M.clip(field(M, limb(ARM, FA, .94))); M.clip(field(M, limb(ARM, FA, .66, False))); M.clip(field(M, ARMS - .5)); M.uv_by(limb_axes(M, ['arm'])); return [M.rim(.004)]
@garment(layer=2, slots=[{'name': 'strap', 'fabric': 'plait', 'color': '#7a5a3a', 'main': True}, {'name': 'sole', 'fabric': 'leather', 'color': '#4a3424'}], hide=0)
def sandals(L):   # usuta: a llama-hide sole held by cords over the toes and round the heel
    out = []; nu = [24, 14, 8][L]
    for S in 'LR':
        a = B.P['foot' + S]; f = (LEG[S] > .5) & (y < .105); z0, z1 = X[f, 2].min(), X[f, 2].max(); zr = z - z0; L_ = z1 - z0
        band = np.maximum(np.maximum(.009 - np.abs(zr - .66 * L_), .008 - np.abs(zr - .40 * L_ + (y - .03) * .0)), np.where(zr < .36 * L_, .008 - np.abs(y - .072 - .10 * (zr - .1 * L_)), -1)); band = np.where(f | ((LEG[S] > .5) & (y < .14)), band, -1); st = shell(L, .0045, taut=10, mask=f); st.clip(field(st, band)); st.clip(field(st, y - .012)); st.uv_tube([a[0], .04, z0], [a[0], .04, z1], ref=(0, 1, 0)); out.append(st)
        q = hull_radial(X[f][:, [0, 2]], nu, .004); so = loft(np.array([np.stack([q[:, 0] * k + a[0] * (1 - k), np.full(nu, h), q[:, 1]], 1) for h, k in ((.0005, .0), (.001, 1.), (.011, 1.), (.0115, .0))])); so.slot = 1; out.append(so)
    return out

if __name__ == '__main__':
    names = sys.argv[1:] or list(G)
    for n in names:
        f, kw = G[n]; kw = dict(kw); ha = kw.pop('hide_above', None); hat = kw.pop('hat', False); print(n); sel = (y > ha) if ha else None
        if not hat: sel = (HEADW < .5) if sel is None else sel & (HEADW < .5)
        save_garment(n, f, hide_sel=sel, extra={'hat': True} if hat else None, **kw)
