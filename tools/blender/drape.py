"""Cloth that was really dropped on the body: flat woven panels, simulated with Blender's cloth solver on the template standing with its arms down, then taken back to the A-pose every
garment is stored in. At run time a figure at rest therefore shows exactly the simulated folds. Used by garments_inca.py.
  C = Cloth(P, grid, ...)   a sheet or a closed sack of woven cells; C.uv is the flat cloth in metres, so weave and pattern are always true
  C.sim(frames, arms=(from, to), over=[other Cloth, ...])
  C.mesh(stride, ...)       -> glib.Mesh in the A-pose, every `stride`-th thread (LODs)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glib import *
from scipy.spatial import cKDTree
import hashlib, pickle
B = body(); BR, BP = bind_frames(B.J); PAR = {n: p[0] for n, p in RIG.items()}; PAR.update({n: p[0] for n, p in HELP.items()})
REST = {}   # joint positions with every bone unrotated
def _rest():
    for n, (p, x, y, z) in RIG.items(): REST[n] = np.array([x, y, z], float) + (REST[p] if p else 0)
_rest()
def pose_mats(ang=None):
    """{bone: (3x3, t)} taking A-pose points to a pose given as {rig bone: 3x3 local rotation}; helper bones follow as in skeleton.js"""
    ang = ang or {}; R, P, o = {}, {}, {}
    for n, (p, x, y, z) in RIG.items():
        L = ang.get(n, np.eye(3))
        if p is None: R[n], P[n] = L, np.array([x, y, z], float)
        else: R[n], P[n] = R[p] @ L, P[p] + R[p] @ np.array([x, y, z], float)
    from scipy.spatial.transform import Rotation as Ro
    for n, (par, tgt, f) in HELP.items():
        v = Ro.from_matrix(ang.get(tgt, np.eye(3))).as_rotvec() * f; R[n], P[n] = R[par] @ Ro.from_rotvec(v).as_matrix(), P[tgt]
    for n in FINGERS:
        h = 'hand' + n[-1]; R[n] = R[h]; P[n] = P[h] + R[h] @ BR[h].T @ (BP[n] - BP[h])
    for n in FACE: R[n] = R['head']; P[n] = P['head'] + R['head'] @ (BP[n] - BP['head'])
    for n in BONES: M = R[n] @ BR[n].T; o[n] = (M, P[n] - M @ BP[n])
    return o
def blend(W, pm):
    A = np.stack([pm[n][0] for n in BONES]); t = np.stack([pm[n][1] for n in BONES]); return np.einsum('nb,bij->nij', W, A), W @ t
def posed(P, W, pm): M, t = blend(W, pm); return np.einsum('nij,nj->ni', M, P) + t
def unposed(P, W, pm): M, t = blend(W, pm); return np.linalg.solve(M, (P - t)[..., None])[..., 0]
def arms(z, el=-.42, back=.14, open_=0.):
    """arms raised sideways by z, elbows bent: the standing pose of the animator when z is about .1"""
    o = {}
    for S, s in (('L', 1), ('R', -1)): o['upperArm' + S] = rx(back * (1 - open_)) @ rz(z * s); o['foreArm' + S] = rx(el * (1 - open_)); o['thigh' + S] = rz(.03 * s)
    return o
ARM0 = .12; STAND = pose_mats(arms(ARM0))
ARMB = [BI[b] for b in BONES if b[:-1] in ('foreArm', 'hand', 'elb', 'foreSw', 'wr') or b in FINGERS]; HEADB = [BI[b] for b in ('head', 'neck', 'jaw', 'eyeL', 'eyeR')]
VEL = None
class Cloth:
    """P (nv, nu, 3) start positions in the standing space, uv (nv, nu, 2) metres on the flat cloth, weld: list of index pairs that are one thread (side seams), cut: set of (row, col) edges left open along a column (neck slit, arm slits)"""
    def __init__(s, P, uv, wrap=False, slit=None):
        s.nv, s.nu = P.shape[:2]; s.P = P.reshape(-1, 3).copy(); s.uv = uv.reshape(-1, 2); i = np.arange(s.nv * s.nu).reshape(s.nv, s.nu); s.i = i; s.map = np.arange(s.nv * s.nu); s.slit = slit; s.faces = [(i[a, b], i[a, b + 1], i[a + 1, b + 1], i[a + 1, b]) for a in range(s.nv - 1) for b in range(s.nu - 1)]; s.pin = np.zeros(len(s.P)); s.sew = []
    def weld(s, a, b): s.map[b] = s.map[a]
    def solid(s):
        """(unique ids, faces) after welding"""
        u, inv = np.unique(s.map, return_inverse=True); s.u, s.inv = u, inv; return u, [tuple(inv[list(f)]) for f in s.faces]
    def links(s, shear, bend):
        """threads (i, j, rest length, stiffness) between welded vertices, sorted into batches that share no vertex"""
        R = s.rest if getattr(s, 'rest', None) is not None else np.concatenate([s.uv, np.zeros((len(s.uv), 1))], 1); i = s.i; E = {}
        def add(a, b, k, w=1.):
            for p, q in zip(a.ravel(), b.ravel()):
                u, v = s.map[p], s.map[q]
                if u != v: E.setdefault((min(u, v), max(u, v)), (np.linalg.norm(R[p] - R[q]) * w, k))
        add(i[:, :-1], i[:, 1:], 1.); add(i[:-1], i[1:], 1.); add(i[:-1, :-1], i[1:, 1:], shear); add(i[1:, :-1], i[:-1, 1:], shear)
        if hasattr(s, 'cinch'):   # a belt: the threads round the waist are drawn in
            y0, w, q = s.cinch
            for e, (L, k) in list(E.items()):
                if abs(R[e[0], 1] - R[e[1], 1]) < 1e-6 and abs(R[e[0], 1] - y0) < w: E[e] = (L * q, k)
        cu = lambda a, b: (lambda d: d)(np.linalg.norm(s.uv[a.ravel()] - s.uv[b.ravel()], axis=1))
        for a, b in ((i[:, :-2], i[:, 2:]), (i[:-2], i[2:])):
            for p, q, L in zip(a.ravel(), b.ravel(), cu(a, b)):
                u, v = s.map[p], s.map[q]
                if u != v: E.setdefault((min(u, v), max(u, v)), (L, bend))
        for (a, b, L) in s.sew: E[(min(s.map[a], s.map[b]), max(s.map[a], s.map[b]))] = (L, .25)
        used = {}; C = []
        for (u, v), (L, k) in E.items():
            m = used.get(u, 0) | used.get(v, 0); c = 0
            while m >> c & 1: c += 1
            used[u] = used.get(u, 0) | 1 << c; used[v] = used.get(v, 0) | 1 << c
            while len(C) <= c: C.append([])
            C[c].append((u, v, L, k))
        return [(np.array([e[0] for e in c]), np.array([e[1] for e in c]), np.array([e[2] for e in c]), np.array([e[3] for e in c])) for c in C]
    def sim(s, frames=150, arm=(1.42, ARM0), lower=70, over=(), shear=.25, bend=.06, gap=.006, self_=True, sub=8, damp=.985, fric=.5, grav=9.8, comp=.12, body_=True, fold=.0, fling=None, key=''):
        """position based dynamics; frames of 1/60 s. arm: sideways angle of the arms at the start and at the end, lowered during the first `lower` frames. over: Cloth already on the body"""
        h = hashlib.md5(pickle.dumps((7, comp, getattr(s, 'cinch', 0), getattr(s, 'tie', 0), s.P.round(5), s.uv.round(5), s.map, s.pin, s.sew, frames, arm, lower, shear, bend, gap, self_, sub, damp, fric, grav, body_, fold, key, [o.X.round(4) for o in over]))).hexdigest()[:16]; fn = f'{CACHE}/drape_{h}.npy'
        if os.path.exists(fn): s.X = np.load(fn); return s
        C = s.links(shear, bend); X = s.P.copy(); X = X + fold * np.stack([vnoise(s.P, 9, 1), 0 * X[:, 0], vnoise(s.P, 9, 2)], 1); V = np.zeros_like(X); u = np.unique(s.map); free = (1 - s.pin)[:, None]; im = 1 - s.pin; im[[s.map[t[0]] for t in getattr(s, 'tie', ())]] = 0; free = im[:, None]; sk = np.where(B.skin & (B.W[:, [BI[f] for f in FINGERS]].sum(1) < .5))[0]; fk = np.isin(B.T, sk).all(1); oT = [(o, np.array(o.solid()[1])) for o in over]; dt = 1 / 60 / sub; at = None; rng = np.random.default_rng(1)
        ex = [(o.X[o.u], unit_out(o)) for o in over]; ring_ = set()
        for (p, q, *_ ) in C: ring_.update(zip(p.tolist(), q.tolist()))
        n_ = len(s.P); ring_ = np.array(sorted(a * n_ + b for a, b in ring_))
        for f in range(frames):
            if at is None or (f <= lower and arm[0] != arm[1]):
                z = arm[0] + (arm[1] - arm[0]) * ss(0, 1, f / max(lower, 1)); BX = posed(B.X, B.W, pose_mats(arms(z, open_=ss(.2, .8, z)))); BNr = normals(BX, B.T); S_, N_ = (BX[sk], BNr[sk]) if body_ else (np.zeros((0, 3)), np.zeros((0, 3))); S_ = np.vstack([S_] + [e[0] for e in ex]); N_ = np.vstack([N_] + [e[1] for e in ex]); tree = cKDTree(S_); at = z
            _, nn = tree.query(X[u], k=3)
            if self_: pr = cKDTree(X[u]).query_pairs(.016, output_type='ndarray'); pr = np.stack([u[pr[:, 0]], u[pr[:, 1]]], 1); pr.sort(1); pr = pr[~np.isin(pr[:, 0] * n_ + pr[:, 1], ring_)]; r0 = np.minimum(.014, np.linalg.norm((s.P if f < 0 else s.uvd(pr)), axis=1) * .8) if len(pr) else None
            for _ in range(sub):
                V[:, 1] -= grav * dt; V *= damp ** (8 / sub); X0 = X.copy(); X = X + V * dt * free
                for p, q, L, k in C:
                    d = X[q] - X[p]; l = np.sqrt((d * d).sum(1)) + 1e-9; w = im[p] + im[q] + 1e-9; c = (l - L); c = d * (c / l * np.where(c > 0, k, np.where(k == 1, comp, k)) / w)[:, None]; X[p] += c * im[p][:, None]; X[q] -= c * im[q][:, None]
                for a_, pos_, k_ in getattr(s, 'tie', ()): X[s.map[a_]] += np.clip(np.array(pos_) - X[s.map[a_]], -k_, k_)   # a hand that holds the cloth
                if self_ and len(pr):
                    d = X[pr[:, 1]] - X[pr[:, 0]]; l = np.sqrt((d * d).sum(1)) + 1e-9; m = l < r0; c = d[m] * ((l[m] - r0[m]) / l[m] * .25)[:, None]; np.add.at(X, pr[m, 0], c); np.add.at(X, pr[m, 1], -c)
                Y = X[u]; push = np.zeros(len(u)); dirn = np.zeros_like(Y)
                for j in range(3): d = ((Y - S_[nn[:, j]]) * N_[nn[:, j]]).sum(1); push += np.clip(gap - d, 0, .03) / 3; dirn += N_[nn[:, j]] / 3
                hit = push > 0; Y = Y + unit(dirn) * push[:, None]; X0[u] += unit(dirn) * push[:, None] * .97; t = Y - X0[u]; nrm = unit(dirn); t = t - nrm * (t * nrm).sum(1, keepdims=True); Y = np.where(hit[:, None], Y - t * fric, Y); X[u] = np.where(free[u] > 0, Y, X[u]); V = (X - X0) / dt; sp = np.linalg.norm(V, axis=1, keepdims=True); V *= np.minimum(1, 2.5 / np.maximum(sp, 1e-6))
        s.X = X[s.map]; np.save(fn, s.X); return s
    def uvd(s, pr): d = s.uv[pr[:, 0]] - s.uv[pr[:, 1]]; return d
    def smooth(s, n=1, k=.5):
        """takes the solver's jitter out without moving folds"""
        u, F = s.solid(); X = s.X[u]; A = adjacency(len(u), np.array(F)); Y = X
        for _ in range(n): Y = Y + k * (A @ Y - Y); Y = Y - k * .98 * (A @ Y - Y)
        s.X = Y[s.inv]; return s
    def weights(s, skirt=None, sm=30, cloak=None, capd=.10, noarm=False):
        """nearest skin, spread along the cloth; hands, forearms and head never pull cloth. skirt: (top, lo) heights where hips and thighs take over. cloak: 0..1 per vertex, share of the cloak bones"""
        u, F = s.solid(); X = s.X[u]; A = adjacency(len(u), np.array(F)); pb = posed(B.X, B.W, STAND); bad = ARMB + HEADB + ([BI[b] for b in BONES if b[:-1] in ('upperArm', 'upSw', 'shl')] if noarm else []); ok = B.skin & (B.W[:, bad].sum(1) < .3); idx = np.where(ok)[0]; d, j = cKDTree(pb[idx]).query(X, k=6); w = 1 / (d + .01) ** 2; W = (B.W[idx[j]] * (w / w.sum(1, keepdims=True))[..., None]).sum(1); W[:, bad] = 0; W /= W.sum(1, keepdims=True)
        for _ in range(sm): W = .5 * W + .5 * (A @ W)
        W /= W.sum(1, keepdims=True)
        if skirt: W = bell_w(*skirt)(X, W)
        if cloak is not None: k = cloak[u][:, None]; W = W * (1 - k) + cloak_w(X, W) * k
        i = np.argsort(-W, 1)[:, :4]; Q = np.zeros_like(W); np.put_along_axis(Q, i, np.take_along_axis(W, i, 1), 1); s.W = (Q / Q.sum(1, keepdims=True))[s.inv]; return s
    def mesh(s, stride=1, lift=0., keep=None, tile=None):
        """LOD mesh in the A-pose, bound to the nearest skin. tile: pattern window (u0,u1,v0,v1) on the flat cloth"""
        ev = lambda n: np.unique(np.r_[np.arange(0, n - 1, stride), n - 1]); r, c = ev(s.nv), ev(s.nu)
        if s.slit:   # the slit column and its twin must survive; the other lines stay on multiples of the stride counted from the edge and from the shoulder, so a coarse quad never straddles two squares of a design
            a, b = s.slit; k = np.unique(np.r_[np.arange(0, s.nu - b + a, stride), a, s.nu - 1 - b + a]); c = np.r_[k[k <= a], k[k >= a] - a + b]; h = (s.nv - 1) // 2; n_ = np.arange(0, h + 1, stride); r = np.unique(np.r_[h - n_, h + n_, 0, s.nv - 1])
        g = s.i[np.ix_(r, c)]; a, b, cc, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]; q = np.stack([a, b, cc, d], -1).reshape(-1, 4)
        if getattr(s, 'gaps', None) is not None: q = q[~s.gaps(q)]
        X = s.X; diag = np.linalg.norm(X[q[:, 0]] - X[q[:, 2]], axis=1) <= np.linalg.norm(X[q[:, 1]] - X[q[:, 3]], axis=1); T = np.concatenate([np.where(diag[:, None], q[:, [0, 1, 2]], q[:, [0, 1, 3]]), np.where(diag[:, None], q[:, [0, 2, 3]], q[:, [1, 2, 3]])]); UV = s.uv[T]; T = s.map[T]; quad = np.tile(np.arange(len(q)), 2); fine = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, UV, quad = T[fine], UV[fine], quad[fine]
        V = unposed(X, s.W, STAND); uu, inv = np.unique(T, return_inverse=True); m = Mesh(V[uu], inv.reshape(-1, 3)); m.UV = UV.copy(); m.quad = quad
        if s.out(m, X[uu]): m.T = m.T[:, [0, 2, 1]]; m.UV = m.UV[:, [0, 2, 1]]
        pb = posed(B.X, B.W, STAND); m.ids, m.bw, _ = closest_bary(X[uu], pb, B.T); tree = cKDTree(m.P); W = s.W[uu]; m.wfn = lambda P, Wb: W[tree.query(P)[1]]; m.stand = X[uu]
        if tile: m.pattern(*tile)
        if lift: m.P = m.P + normals(m.P, m.T) * lift
        return m
    def out(s, m, X): N = normals(X, m.T); c = X.mean(0); return ((X - c) * N)[:, [0, 2]].sum() < 0

def mid(m, a):
    """centre of each triangle's quad on the flat cloth, so both halves of a quad take the same colour"""
    n = m.quad.max() + 1; lo, hi = np.full(n, 1e9), np.full(n, -1e9)
    for k in range(3): np.minimum.at(lo, m.quad, a[:, k]); np.maximum.at(hi, m.quad, a[:, k])
    return ((lo + hi) / 2)[m.quad]
def bell_w(top=1.0, lo=.74, leg=.85):
    """a loose hem swings as one bell: front and back bones carry it, the thighs only push its sides, so it never divides between the legs"""
    LG = [BI[b] for b in BONES if b[:-1] in ('thigh', 'shin', 'foot', 'hip', 'thSw', 'kne')]
    def f(P, Wb):
        x, y, z = P.T; t = ss(top, lo, y); s = ss(.04, .17, np.abs(x)) * leg; fr = ss(-.10, .12, z); sn = ss(.62, .30, y) * .85; W = dense(len(P), ('skirtF', t * (1 - s) * fr), ('skirtB', t * (1 - s) * (1 - fr)), ('thighL', t * s * (x > 0) * (1 - sn)), ('thighR', t * s * (x <= 0) * (1 - sn)), ('shinL', t * s * (x > 0) * sn), ('shinR', t * s * (x <= 0) * sn)); up = Wb.copy(); l = up[:, LG].sum(1); up[:, LG] = 0; up[:, BI['hips']] += l; return W + up * (1 - t)[:, None]
    return f
class Solid:
    """a finished mesh (stiff armour, helmet) other cloth may fall on"""
    def __init__(s, *ms): s.X = np.vstack([m.P for m in ms]); s.u = np.arange(len(s.X)); o = 0; s.F = []; [(s.F.append(m.T + k)) for m, k in zip(ms, np.cumsum([0] + [len(m.P) for m in ms[:-1]]))]; s.F = np.vstack(s.F)
    def solid(s): return s.u, [(a, b, c, c) for a, b, c in s.F]
    def out(s, m, X): return False
def unit_out(o):
    u, F = o.solid(); F = np.array(F); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); N = normals(o.X[u], T); return N * (-1 if o.out(Mesh(o.X[u], T), o.X[u]) else 1)
def flatrow(w, h): n = int(round(w / h)); return np.linspace(-w / 2, w / 2, n + 1)
def sack(width=.74, drop_=.90, h=.021, slit=.17, hole=.27, belly=0., taper=0., ytop=1.49):
    """an unku: one cloth, folded at the shoulder, a slit for the head along the warp, the sides sewn from the hem up to the arm holes"""
    nu = int(round(width / h / 2)) * 2; u = np.linspace(-width / 2, width / 2, nu + 1); mid = nu // 2; u = np.insert(u, mid, 0.); nu = len(u)   # the middle thread twice
    nh = int(round(drop_ / h)); v = np.linspace(-drop_, drop_, 2 * nh + 1); R = .13; P = np.zeros((len(v), nu, 3)); U = np.zeros((len(v), nu, 2)); X0 = P.copy()
    for r, vv in enumerate(v):
        d = abs(vv); sg = -1 if vv < 0 else 1; z = R * np.sin(min(d / R, PI / 2)); y = ytop - R * (1 - np.cos(min(d / R, PI / 2))) - max(0, d - R * PI / 2); k = ss(.20, .32, d); rd = .155; L = width / 2 - rd * PI / 2; a = np.abs(u); flat = np.stack([a, np.full(nu, z)], 1); cur = np.where((a <= L)[:, None], np.stack([a, np.full(nu, rd)], 1), np.stack([L + rd * np.sin((a - L) / rd), rd * np.cos((a - L) / rd)], 1)); q = flat * (1 - k) + cur * k
        op = ss(slit + .07, slit - .03, d) * .112 * np.sqrt(np.clip(1 - (d / (slit + .07)) ** 2, 0, 1)); side = np.where(np.arange(nu) <= mid, -1, 1); x = side * (q[:, 0] + op * np.exp(-a / .09)); X0[r] = np.stack([side * q[:, 0], np.full(nu, y), -sg * q[:, 1] * (1 if vv else 0)], 1); P[r] = np.stack([x, np.full(nu, y), .018 - sg * q[:, 1] * (1 if vv else 0)], 1); U[r] = np.stack([u, np.full(nu, vv)], 1)
    c = Cloth(P, U, slit=[mid, mid + 1]); i = c.i
    for r, vv in enumerate(v):
        if abs(vv) > slit: c.weld(i[r, mid], i[r, mid + 1])
        if vv > hole: m_ = len(v) - 1 - r; c.weld(i[m_, 0], i[r, 0]); c.weld(i[m_, -1], i[r, -1])
    c.rest = X0.reshape(-1, 3); c.nh = nh; c.v = v; return c
def mantle(width=1.25, length=1.05, h=.024, knot=.38, r0=.135, r1=.36, ytop=1.50, zc=.0, tie=(1.335, .175), nape=(1.475, -.10)):
    """a square cloth laid round the shoulders, two points of its upper edge tied or pinned together on the breast"""
    nu = int(round(width / h / 2)) * 2 + 1; u = np.linspace(-width / 2, width / 2, nu); nv = int(round(length / h)) + 1; v = np.linspace(0, length, nv); P = np.zeros((nv, nu, 3)); U = np.zeros((nv, nu, 2)); va = (r1 - r0) / .93
    for r, vv in enumerate(v):
        R = r0 + min(vv, va) * .93; y = ytop - min(vv, va) * .36 - max(0, vv - va); f = np.clip(u / R, -2.85, 2.85); e = np.abs(u) - np.abs(f) * R; sg = np.sign(u); P[r] = np.stack([np.sin(f) * R * 1.02 + sg * e * .30, np.full(nu, y), zc - np.cos(f) * R * .86 + e * .9], 1); U[r] = np.stack([u, np.full(nu, -vv)], 1)
    c = Cloth(P, U); k = int(np.abs(u - knot).argmin()); c.k = (c.i[0, nu - 1 - k], c.i[0, k]); c.sew = [(c.i[0, nu - 1 - k], c.i[0, k], .012), (c.i[1, nu - 1 - k], c.i[1, k], .02)]; m_ = nu // 2; c.tie = [(c.i[a, (nu - 1 - k - b) if sd < 0 else k + b], (sd * (.006 + .006 * a), tie[0] - .012 * a, tie[1] + .004 * (b + 1)), .002) for sd in (-1, 1) for a in (0, 1) for b in (-1, 0, 1)] + [(c.i[0, m_ + b], (b * h * .9, nape[0], nape[1]), .002) for b in (-2, -1, 0, 1, 2)]; c.sew = []; return c
def gown(hem=.10, rx=.255, rz=.19, h=.025, waist=1.07, cinch=.64, pin_x=.115):
    """a woman's wrapped dress: a wide tube pinned on both shoulders and bound at the waist"""
    per = PI * (3 * (rx + rz) - np.sqrt((3 * rx + rz) * (rx + 3 * rz))); nu = int(round(per / h / 4)) * 4; a = np.arange(nu + 1) / nu * 2 * PI; nv = int(round((1.5 - hem) / h)) + 1; t = np.linspace(0, 1, nv); sx, cz = np.sin(a), -np.cos(a); x = rx * sx; top = 1.31 + .185 * ss(.215, .15, np.abs(x)); P = np.zeros((nv, nu + 1, 3)); U = np.zeros((nv, nu + 1, 2)); R = P.copy()
    for r, tt in enumerate(t):
        y = top + (hem - top) * tt; k = ss(1.36, 1.49, y); P[r] = np.stack([x * (1 - .0 * k), y, .025 + rz * cz * (1 - .35 * k)], 1); R[r] = np.stack([x, y, rz * cz], 1); U[r] = np.stack([a / (2 * PI) * per - per / 2, y], 1)
    c = Cloth(P, U); c.weld(c.i[:, 0], c.i[:, -1]); c.rest = R.reshape(-1, 3); c.cinch = (waist, .035, cinch)
    for s in (-1, 1):
        f = int(np.argmin(np.abs(x - s * pin_x) + 9 * (cz < 0))); b = int(np.argmin(np.abs(x - s * pin_x) + 9 * (cz > 0))); c.tie = getattr(c, 'tie', []) + [(c.i[a_, j + q], (s * pin_x + (1 if cz[j] > 0 else -1) * q * s * -.0 + .016 * q * np.sign(x[j + 1] - x[j]), 1.468 - .012 * a_, .012 + sg * (.006 + .012 * a_)), .002) for j, sg in ((f, 1), (b, -1)) for q in (-1, 0, 1) for a_ in (0, 1)]; c.k = getattr(c, 'k', []) + [c.i[0, f]]
    c.per = per; return c
PI = np.pi
