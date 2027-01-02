"""Sculpts for hero_cusco: gold llama, llama kid, gold shepherd, royal mummy (body + head), sun face, fan. Signed-distance modelling -> surface nets -> decimate (bpy).
Run: <bl>/bin/python tools/blender/cusco_sculpts.py [out_dir] [names...]   Original work, no source assets. y up, facing +z, metres.
File format (.bin): u32 nv, u32 ni, f32 min[3], f32 scale ; u16 pos[3*nv] ; i8 nrm[3*nv] ; u8 region[nv] ; u8 ao[nv] ; pad to 4 ; u32 idx[ni]"""
import sys, os, numpy as np, bpy
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '../../game/assets/cusco'); ONLY = sys.argv[2:]
F = np.float32
def V(*a): return np.array(a, F)
def ln(v): return np.sqrt((v * v).sum(-1))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cone(p, a, b, r1, r2):  # tapered capsule
    a, b = V(*a), V(*b); ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); return ln(p - a - h[..., None] * ba) - (r1 + (r2 - r1) * h)
def ell(p, c, r): q = (p - V(*c)) / V(*r); k = ln(q); return (k - 1) * min(r) * .5 + (k - 1) * k * min(r) * .5
def rot(p, c, ax, ang):  # rotate query space about point c
    c_, s_ = np.cos(-ang), np.sin(-ang); q = p - V(*c); o = q.copy(); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; o[..., i] = c_ * q[..., i] - s_ * q[..., j]; o[..., j] = s_ * q[..., i] + c_ * q[..., j]; return o
def box(p, c, b, r=.0): q = np.abs(p - V(*c)) - V(*b) + r; return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def torus(p, c, R, r): q = p - V(*c); return np.sqrt((np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2) - R) ** 2 + q[..., 1] ** 2) - r
def n3(p, f, s=0):  # cheap smooth pseudo-noise
    x, y, z = p[..., 0] * f + s, p[..., 1] * f - s * 2, p[..., 2] * f + s * 3; return (np.sin(x * 1.7 + np.sin(y * 1.3 + z)) + np.sin(y * 2.1 + np.sin(z * 1.1 + x * .7)) + np.sin(z * 1.9 + np.sin(x * 1.5 - y))) / 3
mir = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
def poly(p, pts, rs, k=.02):
    d = None
    for i in range(len(pts) - 1): e = cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else smin(d, e, k)
    return d
def nets(f, lo, hi, h):
    lo, hi = np.array(lo, F), np.array(hi, F); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i], dtype=F) for i in range(3)]; D = np.empty(n, F); S = 24
    for i in range(0, n[0], S): g = np.stack(np.meshgrid(ax[0][i:i + S], ax[1], ax[2], indexing='ij'), -1); D[i:i + S] = f(g)
    s = D < 0; c = np.zeros(n - 1, np.uint8)
    for a in (0, 1):
        for b in (0, 1):
            for d in (0, 1): c += s[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d]
    act = (c > 0) & (c < 8); I = np.argwhere(act); id_ = -np.ones(n - 1, np.int64); id_[act] = np.arange(len(I)); P = np.zeros((len(I), 3)); W = np.zeros(len(I))
    for ax_ in range(3):
        o = [q for q in range(3) if q != ax_]
        for a in (0, 1):
            for b in (0, 1):
                A = I.copy(); A[:, o[0]] += a; A[:, o[1]] += b; B = A.copy(); B[:, ax_] += 1; da, db = D[tuple(A.T)], D[tuple(B.T)]; m = (da < 0) != (db < 0); t = np.where(m, da / np.where(m, da - db, 1), 0); q = A.astype(float); q[:, ax_] += t; P += q * m[:, None]; W += m
    P = lo + h * P / W[:, None]; T = []
    for ax_ in range(3):
        o = [(ax_ + 1) % 3, (ax_ + 2) % 3]; sl = [slice(1, n[q] - 1) for q in range(3)]; sl[ax_] = slice(0, n[ax_] - 1); A = s[tuple(sl)]; sl2 = list(sl); sl2[ax_] = slice(1, n[ax_]); B = s[tuple(sl2)]; E = np.argwhere(A != B); E[:, o[0]] += 1; E[:, o[1]] += 1; fl = s[tuple(E.T)]
        def g(a, b): C = E.copy(); C[:, o[0]] -= a; C[:, o[1]] -= b; return id_[tuple(C.T)]
        q = [g(1, 1), g(0, 1), g(0, 0), g(1, 0)]; q = np.stack(q, 1); q[~fl] = q[~fl][:, ::-1]; T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return P, np.concatenate(T)
def decimate(P, T, target):
    me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    r = target / len(T)
    if r < 1: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = r
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P2 = np.array([v.co[:] for v in e.vertices]); T2 = np.array([p.vertices[:] for p in e.polygons if len(p.vertices) == 3]); bpy.data.objects.remove(ob); return P2, T2
def save(name, fs, parts, lo, hi, h, target):
    """fs: full sdf; parts: [(region, sdf)] nearest decides the region"""
    if ONLY and name not in ONLY: return
    P, T = nets(fs, lo, hi, h); n0 = len(T); P, T = decimate(P, T, target); P = P.astype(F); e = h * .7; N = np.stack([fs(P + V(*(e if i == j else 0 for j in range(3)))) - fs(P - V(*(e if i == j else 0 for j in range(3)))) for i in range(3)], -1); N /= ln(N)[:, None] + 1e-9
    R = np.array([r for r, _ in parts])[np.argmin(np.stack([g(P) for _, g in parts]), 0)]; ao = np.ones(len(P))
    for s_, w in ((h * 3, .5), (h * 8, .35), (h * 18, .3)): ao -= w * np.clip(1 - fs(P + N * s_) / s_, 0, 1)
    ao = np.clip(ao, .12, 1); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fl = (fn * N[T[:, 0]]).sum(-1) < 0; T[fl] = T[fl][:, ::-1]
    mn = P.min(0); sc = (P.max(0) - mn).max() / 65535
    b = np.array([len(P), T.size], '<u4').tobytes() + np.array([*mn, sc], '<f4').tobytes() + np.round((P - mn) / sc).astype('<u2').tobytes() + np.round(N * 127).astype('i1').tobytes() + R.astype('u1').tobytes() + np.round(ao * 255).astype('u1').tobytes(); b += b'\0' * (-len(b) % 4) + T.astype('<u4').tobytes() if len(P) > 65535 else b'\0' * (-len(b) % 4) + T.astype('<u2').tobytes()
    open(os.path.join(OUT, name + '.bin'), 'wb').write(b); print(name, n0, '->', len(T), 'tris', len(P), 'v', len(b) // 1024, 'KB', flush=True)

# ---------------------------------------------------------------- llama. regions 0 body 1 eye/nostril
def llama(p):
    q = mir(p); d = cone(p, (0, 1.0, -.40), (0, 1.02, .34), .225, .235); d = smin(d, ell(p, (0, .97, -.02), (.25, .25, .46)), .1); d = smin(d, ell(p, (0, 1.04, -.46), (.22, .23, .24)), .12)
    d = smin(d, poly(p, [(0, 1.10, .40), (0, 1.36, .60), (0, 1.66, .68)], [.19, .115, .088], .05), .12)
    d = smin(d, poly(q, [(.11, .92, .33), (.115, .52, .37), (.112, .30, .345), (.11, .075, .36)], [.14, .068, .046, .036], .035), .07)
    d = smin(d, poly(q, [(.10, .96, -.46), (.125, .66, -.38), (.12, .46, -.55), (.115, .25, -.515), (.11, .075, -.50)], [.18, .105, .052, .044, .036], .04), .07)
    for z in (.385, -.475):  # two-toed feet
        d = smin(d, poly(q, [(.092, .05, z - .01), (.086, .025, z + .055)], [.032, .022], .01), .02); d = smin(d, poly(q, [(.13, .05, z - .01), (.137, .025, z + .055)], [.032, .022], .01), .02)
    w = np.clip((p[..., 1] - .55) * 4, 0, 1) * np.clip((1.62 - p[..., 1]) * 8, 0, 1); d = d - w * (.010 * np.abs(np.sin(p[..., 1] * 34 + 3 * np.sin(p[..., 2] * 9) + 2 * np.sin(p[..., 0] * 11))) + .010 * n3(p, 22))  # combed locks
    d = smin(d, poly(p, [(0, 1.14, -.66), (0, 1.16, -.77), (0, .96, -.83)], [.07, .068, .03], .03), .05)
    hd = smin(ell(p, (0, 1.72, .715), (.078, .084, .10)), poly(p, [(0, 1.715, .76), (0, 1.672, .90)], [.062, .040], .03), .05); hd = smin(hd, ell(p, (0, 1.645, .875), (.032, .020, .045)), .02); hd = smin(hd, ell(q, (.045, 1.745, .775), (.022, .017, .03)), .02)
    hd = smax(hd, -ell(q, (.018, 1.690, .942), (.007, .005, .012)), .006); hd = smax(hd, -box(p, (0, 1.6575, .93), (.04, .0035, .05)), .008)
    ear = smax(poly(q, [(.042, 1.775, .665), (.064, 1.86, .66), (.050, 1.945, .69)], [.030, .029, .007], .02), -poly(q, [(.050, 1.80, .695), (.070, 1.87, .693), (.053, 1.93, .71)], [.016, .017, .004], .01), .008)
    return smin(smin(d, hd, .04), ear, .018)
eye = lambda p: ell(mir(p), (.0645, 1.733, .772), (.016, .014, .018))
L = lambda p: smin(llama(p), eye(p), .004)
save('llama', L, [(0, llama), (1, lambda p: eye(p) - .003)], (-.34, -.02, -.95), (.34, 2.0, 1.02), .0125, 11000)
save('llama_lo', L, [(0, llama), (1, lambda p: eye(p) - .003)], (-.34, -.02, -.95), (.34, 2.0, 1.02), .02, 1500)

# ---------------------------------------------------------------- shared face. c = centre of skull, gaunt 0..1
def face(p, gaunt=.0, nose=1.):
    q = mir(p); d = ell(p, (0, .035, -.012), (.078, .098, .095)); d = smin(d, ell(p, (0, -.045, .022), (.060, .072, .062)), .035); d = smin(d, ell(q, (.045, -.012, .050), (.022, .017, .024)), .022); d = smin(d, ell(p, (0, -.098, .052), (.026, .018, .022)), .025)
    d = smin(d, cone(q, (.012, .028, .080), (.048, .024, .062), .0105, .009), .013); d = smax(d, -ell(q, (.031, .006, .087), (.019, .013, .016)), .012)
    d = smin(d, poly(p, [(0, .020, .076), (0, -.012, .094), (0, -.032, .104 if nose > .5 else .094)], [.009, .0115, .0135 if nose > .5 else .010], .008), .010); d = smin(d, ell(q, (.0125, -.035, .091), (.0085, .0075, .010)), .006)
    d = smin(d, ell(p, (0, -.0600, .078), (.024, .0065, .012)), .006); d = smin(d, ell(p, (0, -.0735, .076), (.020, .0075, .012)), .006); d = smax(d, -box(p, (0, -.0665, .096), (.021, .0011, .014)), .004)
    d = smax(d, -ell(q, (.050, -.052, .056), (.016, .026, .016)) + (1 - gaunt) * .02, .02)
    ear = smin(torus(rot(q, (.080, -.005, -.004), 'z', 1.45), (0, 0, 0), .019, .0055), ell(q, (.082, -.030, .002), (.006, .016, .009)), .006); return smin(d, ear, .008)

# ---------------------------------------------------------------- royal mummy, seated knees drawn up, arms crossed, head bowed. regions: 0 tunic 1 mantle 2 skin 3 hair 4 gold 5 red band/fringe 6 feather dark 7 feather light 8 eyes(gold plate)
H0 = (0, 1.02, .07); BOW = .20
def hp(p): return rot(p, H0, 'x', BOW)
def folds(p, a=.011): an = np.arctan2(p[..., 0], p[..., 2]); return a * (np.sin(an * 11 + 5 * np.sin(p[..., 1] * 4) + 2 * n3(p, 5)) * .6 + np.sin(an * 23 + p[..., 1] * 9) * .3 + n3(p, 13) * .5)
def tunic(p):
    q = mir(p); d = ell(p, (0, .30, -.03), (.30, .30, .29)); d = smin(d, cone(p, (0, .40, -.07), (0, .78, -.03), .24, .17), .12); d = smin(d, poly(q, [(.10, .16, .10), (.115, .60, .27)], [.15, .105], .05), .07); d = smin(d, poly(q, [(.115, .60, .26), (.10, .14, .33)], [.105, .085], .05), .05)
    d = smin(d, cone(q, (.10, .82, -.03), (.215, .76, -.01), .085, .085), .07); d = smin(d, ell(p, (0, .09, .02), (.37, .10, .36)), .07); return smax(d + folds(p), -(p[..., 1] - .0), .01)
def arms(p):  # bare forearms crossed on the breast, over the knees
    r = poly(p, [(.225, .60, .10), (.07, .655, .285), (-.085, .715, .265)], [.050, .036, .030], .02); l = poly(p, [(-.225, .59, .10), (-.06, .625, .335), (.095, .675, .305)], [.050, .036, .030], .02)
    for s, a in ((-1, (-.10, .725, .262)), (1, (.11, .682, .302))):
        d = ell(p, a, (.045, .026, .022))
        for i in range(4): d = smin(d, poly(p, [(a[0] + s * .03, a[1] + .018 - i * .013, a[2] + .008), (a[0] + s * .075, a[1] + .012 - i * .016, a[2] - .004), (a[0] + s * .100, a[1] + .000 - i * .016, a[2] - .022)], [.0095, .0085, .0068], .004), .005)
        if s < 0: r = smin(r, d, .012)
        else: l = smin(l, d, .012)
    return np.minimum(r, l)
def sleeves(p): r = cone(p, (.235, .74, -.02), (.19, .615, .16), .088, .078); l = cone(p, (-.235, .74, -.02), (-.19, .605, .16), .088, .078); return np.minimum(r, l) + folds(p, .008)
def mantle(p):
    d = smin(ell(p, (0, .42, -.13), (.37, .47, .27)), cone(mir(p), (.06, .87, -.05), (.25, .76, -.05), .10, .10), .09); d = smin(d, ell(p, (0, .06, -.10), (.45, .12, .36)), .09); cut = p[..., 2] - (.05 - .16 * np.clip(p[..., 1] - .35, 0, 1) - .03 * np.sin(p[..., 1] * 14)) ; d = smax(d + folds(p, .017), cut, .03); return smax(d, -(p[..., 1] - .0), .01)
def knot(p): return smin(ell(p, (0, .845, .125), (.035, .028, .03)), np.minimum(cone(p, (.02, .83, .12), (.05, .74, .165), .020, .012), cone(p, (-.02, .83, .12), (-.045, .75, .17), .020, .012)), .01)
neck = lambda p: cone(p, (0, .84, .00), (0, .98, .05), .050, .050)
def skin(p): return smin(np.minimum(face(hp(p), 1., 0.), 9), neck(p), .02)
def hair(p): q = hp(p); d = ell(q, (0, .045, -.022), (.088, .096, .100)); d = smin(d, cone(mir(q), (.070, .03, -.04), (.068, -.11, -.045), .030, .022), .03); d = smin(d, cone(q, (0, .0, -.08), (0, -.13, -.07), .055, .045), .04); d = smax(d, (q[..., 2] - .030) - np.clip(q[..., 1] - .05, 0, 1) * 1.2, .01); return d - .002 * np.sin(np.arctan2(q[..., 0], q[..., 2]) * 60)
def band(p): q = hp(p); q2 = rot(q, (0, .070, -.01), 'x', -.18); d = 9.
def band(p):
    q = rot(hp(p), (0, .066, -.008), 'x', -.16); q = q * V(1.06, 1, .94); d = np.minimum.reduce([torus(q, (0, y, 0), .094, .0095) for y in (-.018, 0, .018)]); return d - .0012 * np.sin(np.arctan2(q[..., 0], q[..., 2]) * 46 + q[..., 1] * 90)
def fringe(p):
    q = hp(p); d = 9. + 0 * q[..., 0]
    for i in range(9): x = (i - 4) * .0115; z = .100 - abs(i - 4) * .0016; d = np.minimum(d, poly(q, [(x, .050, z), (x * 1.04, .014, z + .009)], [.0058, .0062], .002))
    return d
def spools(p): q = mir(hp(p)); q = rot(q, (.090, -.040, .006), 'z', 1.5708); r = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2); return np.maximum(r - .033, np.abs(q[..., 1]) - .008) - .003 + .003 * np.cos(r * 300)
def boss(p): return ell(hp(p), (0, .098, .094), (.026, .030, .010))
def pect(p): q = rot(p, (0, .775, .195), 'x', .55); r = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2); return np.maximum(r - .066, np.abs(q[..., 2]) - .004) - .003
gold = lambda p: np.minimum(np.minimum(spools(p), boss(p)), pect(p))
def feath(p, s):
    q = rot(hp(p), (s * .012, .12, .072), 'z', s * .13); x = np.abs(q[..., 0]); y = q[..., 1]; w = .019 * np.sqrt(np.clip(y / .05, 0, 1)) * np.clip((.235 - y) / .05, 0, 1) ** .5; d = np.maximum(np.maximum(x - w, np.abs(q[..., 2] + .35 * np.clip(y, 0, 1) ** 2) - .0025 - .002 * (x < .003)), np.maximum(-y, y - .235)); return d * .7
eyes = lambda p: ell(mir(hp(p)), (.031, .005, .0755), (.0165, .0095, .010))
bodyP = [(0, lambda p: np.minimum(tunic(p), sleeves(p))), (1, lambda p: np.minimum(mantle(p), knot(p)) - .004), (2, arms), (4, pect)]
body = lambda p: np.minimum(np.minimum(np.minimum(tunic(p), smin(sleeves(p), tunic(p), .03)), np.minimum(arms(p), knot(p))), np.minimum(mantle(p), pect(p)))
save('mummy_body', body, bodyP, (-.52, -.01, -.52), (.52, .98, .50), .0085, 9000)
headP = [(2, skin), (3, hair), (5, lambda p: np.minimum(band(p), fringe(p))), (4, lambda p: np.minimum(spools(p), boss(p))), (6, lambda p: np.minimum(feath(p, 1), feath(p, -1))), (8, eyes)]
head = lambda p: np.minimum.reduce([smin(skin(p), hair(p), .004), band(p), fringe(p), spools(p), boss(p), feath(p, 1), feath(p, -1), eyes(p)])
save('mummy_head', head, headP, (-.135, .86, -.12), (.135, 1.42, .30), .0032, 9500)

# ---------------------------------------------------------------- gold shepherd: figurine style, standing in a short tunic, cap, great ears, crook hand and sling hand. region 0
def shep(p):
    q = mir(p); d = poly(q, [(.085, .80, 0), (.085, .46, .015), (.085, .09, -.01)], [.085, .060, .040], .03); d = smin(d, poly(q, [(.085, .05, -.03), (.095, .035, .13)], [.042, .032], .02), .03); t = smax(cone(p, (0, .62, 0), (0, 1.28, -.01), .215, .165), -(p[..., 1] - .56), .02); t = t * .9 + .006 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 16) * np.clip((1.1 - p[..., 1]) * 2, 0, 1); d = smin(d, t, .012)
    d = smin(d, cone(q, (.10, 1.33, -.01), (.20, 1.30, -.01), .075, .07), .06); d = smin(d, poly(p, [(.235, 1.29, 0), (.275, 1.02, .03), (.24, .92, .24)], [.062, .046, .036], .03), .03); d = smin(d, poly(p, [(-.235, 1.29, 0), (-.285, 1.03, .05), (-.30, 1.16, .27)], [.062, .046, .036], .03), .03); d = smin(d, ell(p, (.235, .92, .27), (.036, .045, .04)), .015); d = smin(d, ell(p, (-.30, 1.19, .30), (.036, .045, .04)), .015)
    d = smin(d, cone(p, (0, 1.36, 0), (0, 1.48, .01), .058, .055), .03); f = p - V(0, 1.60, .015); d = smin(d, face(f / 1.18, .2) * 1.18, .015); cap = smax(ell(f, (0, .055, -.012), (.104, .105, .114)), -(f[..., 1] - .050), .008); d = np.minimum(d, cap - .002 * np.sin(f[..., 1] * 260)); s = rot(mir(f), (.103, -.03, 0), 'z', 1.5708); d = np.minimum(d, np.maximum(np.sqrt(s[..., 0] ** 2 + s[..., 2] ** 2) - .034, np.abs(s[..., 1]) - .008))
    d = np.minimum(d, poly(p, [(.235, .0, .31), (.235, 1.55, .25), (.235, 1.72, .28), (.235, 1.74, .36), (.235, 1.66, .40)], [.016, .016, .015, .014, .013], .01)); return np.minimum(d, poly(p, [(-.30, 1.20, .335), (-.31, .95, .35), (-.305, .74, .33)], [.009, .013, .026], .008))
save('shepherd', shep, [(0, shep)], (-.42, -.01, -.25), (.42, 1.80, .45), .0095, 8000)

# ---------------------------------------------------------------- sun face, radius 1, back at z=0
def sun(p):
    r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2); a = np.arctan2(p[..., 0], p[..., 1]); k = a * 24 / (2 * np.pi); f = np.abs(k - np.round(k)) * 2; odd = np.round(k).astype(int) % 2 != 0; wav = np.abs(((a * 24 / (2 * np.pi) + .16 * np.sin(r * 26)) + .5) % 1 - .5) * 2
    w = np.where(odd, (wav - .62 * (1 - (r - .62) / .36)) * r * .13, (f - .78 * (1 - (r - .62) / .40)) * r * .13); ray = np.maximum(np.maximum(w, .6 - r), np.maximum(p[..., 2] - .035, -p[..., 2])); dome = np.maximum(r - .64, np.abs(p[..., 2] - .03 - .09 * np.sqrt(np.clip(1 - (r / .66) ** 2, 0, 1))) - .03); rim = np.sqrt((r - .625) ** 2 + (p[..., 2] - .05) ** 2) - .026
    beads = 9.; n = 40; b = np.round(a * n / (2 * np.pi)) * 2 * np.pi / n; beads = ln(p - np.stack([np.sin(b) * .565, np.cos(b) * .565, 0 * b + .085], -1)) - .019
    q = mir(p); z = .115; fc = smin(ell(p, (0, .02, z - .05), (.40, .46, .10)), poly(p, [(0, .16, z + .035), (0, -.07, z + .085)], [.035, .055], .04), .05); fc = smin(fc, ell(q, (.055, -.085, z + .055), (.035, .03, .03)), .02); fc = smin(fc, poly(q, [(.05, .19, z + .035), (.17, .215, z + .03), (.27, .15, z + .01)], [.022, .026, .016], .02), .02); fc = smin(fc, ell(q, (.155, .095, z + .030), (.078, .040, .035)), .012); fc = smax(fc, -(torus(rot(q, (.155, .095, z + .05), 'x', 1.5708), (0, 0, 0), .046, .007)), .008)
    fc = smin(fc, ell(q, (.20, -.08, z + .005), (.10, .09, .05)), .05); fc = smin(fc, ell(p, (0, -.205, z + .040), (.125, .024, .03)), .012); fc = smin(fc, ell(p, (0, -.258, z + .036), (.100, .028, .03)), .012); return np.minimum.reduce([ray, dome, rim, beads, fc])
save('sunface', sun, [(0, sun)], (-1.04, -1.04, -.01), (1.04, 1.04, .26), .0125, 16000)
