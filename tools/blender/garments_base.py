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

# ================================================================== helpers kept for both cultures (Spanish dress itself lives in garments_spain.py)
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
def cape_sheet(L, y_hem, A=1.75, out=.022, taper=.14, folds=.016, seed=3):
    """cloth over the shoulders hanging down the back to y_hem; A: half angle of wrap from the spine (rad)"""
    nu = [41, 21, 11][L]; a = np.linspace(-A, A, nu); cap = TRUNK | (ARMS > .3) & (np.maximum(UA['L'] * (ARM['L'] > .3), UA['R'] * (ARM['R'] > .3)) < .55); r = np.random.default_rng(seed); rows = []
    def arc(yy, ease, sel):   # the part of the outline between -A and A (ring order starts at the back)
        q = hull_ring(yy, 180, ease, sel & (HEADW < .5), .02); ang = np.arange(180) / 180 * 2 * PI; ang = (ang + PI) % (2 * PI) - PI; o = np.argsort(ang); return np.stack([np.interp(a, ang[o], q[o, k]) for k in range(3)], 1)
    rows += [arc(1.462, out * .7, TRUNK), arc(1.43, out, TRUNK | cap), arc(1.38, out + .004, cap), arc(1.31, out + .006, cap)]; base = rows[-1]; c = np.array([0, 0, base[:, 2].mean()]); f = sum(np.sin(n * a * 2.2 + r.random() * 6.28) for n in (3, 5, 8)) / 2.2
    for v in np.linspace(0, 1, [9, 5, 3][L])[1:]: k = 1 - taper * v ** .7; p = c + (base - c) * [k, 0, 1 - .25 * taper * v] + np.outer(folds * f * v ** .6, [0, 0, 1]) + np.outer(np.abs(a) / A * -.03 * v, [0, 0, 1]); p[:, 1] = 1.31 + (y_hem - 1.31) * v + .03 * v * (np.abs(a) / A) ** 2; rows.append(p)
    m = loft(np.array(rows), closed=False); m.wfn = cloak_w; m.pattern(0, m.UV[..., 0].max(), m.UV[..., 1].min(), 0); return m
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
