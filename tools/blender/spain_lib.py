"""Tools for the Spanish wardrobe (garments_spain.py): a small offline cloth solver (real gravity, real folds, collides with the body), piping, straps, rivets, plates.
Nothing here runs in the game: the folds are baked into the garment files. All positions are in the bind (A-) pose of glib unless a name says `hang`."""
from garments_base import *
from scipy.spatial import cKDTree
R_, P_ = bind_frames(B.J); RT = np.stack([R_[b].T for b in BONES]); PB = np.stack([P_[b] for b in BONES])
def _rest():
    o = {}
    for n, (p, a, b, c) in RIG.items(): o[n] = np.array([a, b, c], float) + (0 if p is None else o[p])
    for n, (par, tgt, f) in HELP.items(): o[n] = o[tgt]
    for n in BONES:
        if n not in o: h = 'hand' + n[-1] if n in FINGERS else 'head'; o[n] = o[h] + R_[h].T @ (P_[n] - P_[h])
    return np.stack([o[b] for b in BONES])
P0 = _rest(); TR = P0 - np.einsum('bij,bj->bi', RT, PB)
def hang(X_, W): return np.einsum('nb,bij,nj->ni', W, RT, X_) + W @ TR                       # A-pose -> arms hanging
def unhang(Y, W): A = np.einsum('nb,bij->nij', W, RT); return np.linalg.solve(A, (Y - W @ TR)[..., None])[..., 0]   # the inverse, for cloth draped over hanging arms
XH = hang(B.X, B.W)
_clip = Mesh.clip
def _clip2(s, f): s.UV = s.PU = None; return _clip(s, f)   # cutting invalidates corner uvs: map after the last cut
Mesh.clip = _clip2
SEAMS = set()   # heights where a bodice meets its skirt: no hem is folded there
_bnd, _rim = Mesh.boundary, Mesh.rim
def _rim2(s, depth=.006, back=.0):
    def b(s):
        e = _bnd(s)
        if SEAMS and len(e): P = s.P[e]; k = ~np.any([(np.abs(P[..., 1] - yy) < .003).all(1) & (np.abs(P[..., 0]) < .29).all(1) for yy in SEAMS], axis=0); s._bi = s._bi[k]; e = e[k]
        return e
    Mesh.boundary = b
    try: return _rim(s, depth, back)
    finally: Mesh.boundary = _bnd
Mesh.rim = _rim2
_tube = Mesh.uv_tube
def _tube2(s, a, b, ref=(0, 0, 1), tris=None, twist=0., R=None):
    """the radius comes from the triangles that are mapped, not from the whole garment: weave, quilting and mail keep their true size on sleeves and legs"""
    if R is None and tris is not None: q = s.P[np.unique(s.T[tris])] - np.asarray(a, float); ax = unit(np.asarray(b, float) - np.asarray(a, float)); R = float(np.median(np.linalg.norm(q - np.outer(q @ ax, ax), axis=1)))
    return _tube(s, a, b, ref, tris, twist, R)
Mesh.uv_tube = _tube2
# ------------------------------------------------------------------ distance field
class SDF:
    """signed distance to a closed-ish surface on a 12 mm grid. infl: per-vertex or constant inflation (armour worn underneath)"""
    def __init__(s, X_, T, infl=0., h=.012, band=.07):
        N = normals(X_, T); X_ = X_ + N * (np.broadcast_to(infl, (len(X_),))[:, None]); N = normals(X_, T); V = X_[T]; w = [np.array(a) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (1 / 3, 1 / 3, 1 / 3))]
        S_ = np.vstack([np.einsum('k,mkj->mj', a, V) for a in w]); SN = unit(np.vstack([np.einsum('k,mkj->mj', a, N[T]) for a in w])); s.lo = S_.min(0) - .09; s.h = h; s.dim = np.ceil((S_.max(0) + .09 - s.lo) / h).astype(int) + 1
        G_ = np.stack(np.meshgrid(*[np.arange(d) for d in s.dim], indexing='ij'), -1).reshape(-1, 3) * h + s.lo; d, i = cKDTree(S_).query(G_, k=4, distance_upper_bound=.35); i = np.minimum(i, len(S_) - 1); e = ((G_[:, None] - S_[i]) * SN[i]).sum(-1); ww = 1 / np.maximum(d, 1e-3) ** 2; ww[~np.isfinite(d)] = 0; ww[:, 0] += 1e-9; ww /= ww.sum(1, keepdims=True)
        sg = (e * ww).sum(1); far = np.where(np.isfinite(d[:, 0]), d[:, 0], .35); D = np.where(np.abs(sg) > far * .35, np.sign(sg) * far, sg); gr = (SN[i] * ww[..., None]).sum(1); s.F = np.concatenate([D[:, None], gr], 1).reshape(*s.dim, 4)
    def at(s, P):
        q = (P - s.lo) / s.h; ok = ((q > 0) & (q < s.dim - 1.001)).all(1); q = np.clip(q, 0, s.dim - 1.001); i = q.astype(int); f = q - i; o = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): o = o + ((f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2]))[:, None] * s.F[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
        d = np.where(ok, o[:, 0], 1.); return d, unit(o[:, 1:])
_S = {}
def sdf(pose='A', infl=0., sel=None, key=None):
    """body collider. pose 'A' | 'H' (arms hanging); infl metres or (trunk, arm, leg); sel: only these base vertices"""
    k = (pose, str(infl), key)
    if k not in _S:
        a = infl if isinstance(infl, tuple) else (infl,) * 3; f = a[0] + (a[1] - a[0]) * np.clip(ARMS * 1.5, 0, 1) + (a[2] - a[0]) * np.clip(LEGS, 0, 1); f = f * (HEADW < .5); T = B.T if sel is None else B.T[sel[B.T].all(1)]; _S[k] = SDF(B.X if pose == 'A' else XH, T, f)
    return _S[k]
# ------------------------------------------------------------------ cloth solver (position based, small steps)
def colour(E, n):
    u = [0] * n; c = np.zeros(len(E), int)
    for k, (i, j) in enumerate(E.tolist()): m = u[i] | u[j]; b = (~m & (m + 1)); c[k] = b.bit_length() - 1; u[i] |= b; u[j] |= b
    return c
import hashlib
def drape(P, E, L0, soft, pin, col, *a, **k):
    """solve() with a disk cache: the same cloth on the same body is dropped only once"""
    h = hashlib.sha1()
    for v in [P, E, L0, soft, pin, col.F[::7, ::7, ::7] if col else 0, *[k[q] for q in sorted(k) if q not in ('wind', 'tether', 'cinch')], *a, str([(i.sum(), e) for i, e in k.get('cinch') or []]), 'w' if k.get('wind') else '']: h.update(np.round(v, 5).tobytes() if isinstance(v, np.ndarray) and v.dtype.kind == 'f' else v.tobytes() if isinstance(v, np.ndarray) else repr(v).encode())
    f = f'{CACHE}/drape_{h.hexdigest()[:16]}.npy'
    if os.path.exists(f): return np.load(f)
    r = solve(P, E, L0, soft, pin, col, *a, **k); np.save(f, r.astype(np.float32)); return r
def solve(P, E, L0, soft, pin, col, thick=.004, steps=260, dt=1 / 120, it=6, g=3.2, mu=.45, damp=.985, tether=None, cinch=None, floor=.006, wind=None, slack=None):
    """P (n,3) start, E (m,2) links with rest length L0 and softness `soft` (0 stiff .. 1 limp bending link), pin: bool, col: SDF or None. tether=(anchor ids, max length). cinch=[(ids, distance)]: held against the body, a belt"""
    p = P.copy(); v = np.zeros_like(p); w = (~pin).astype(float); c = colour(E, len(p)); G_ = [(E[c == k, 0], E[c == k, 1], L0[c == k], soft[c == k]) for k in range(c.max() + 1)]; fr = ~pin; a0 = p.copy()
    for s in range(steps):
        v[:, 1] -= g * dt
        if wind is not None: v += wind(p, s / steps) * dt
        v *= damp; q = np.where(fr[:, None], p + v * dt, p)
        for _ in range(it):
            for i, j, l, sf in G_:
                d = q[i] - q[j]; n = np.sqrt((d * d).sum(1)) + 1e-12; W = w[i] + w[j]; k = (1 - sf) * (n - l) / n / np.maximum(W, 1e-9); d *= k[:, None]; q[i] -= d * w[i][:, None]; q[j] += d * w[j][:, None]
        if tether is not None: an, ml = tether; d = q - a0[an]; n = np.linalg.norm(d, axis=1); k = np.where((n > ml) & fr, ml / np.maximum(n, 1e-9), 1.); q = a0[an] + d * k[:, None]
        if col is not None:
            D, N = col.at(q); pen = np.maximum(thick - D, 0) * fr; q += N * np.minimum(pen, .02)[:, None]; t = q - p; tn = (t * N).sum(1, keepdims=True) * N; q = np.where((pen > 0)[:, None], p + tn + (t - tn) * (1 - mu), q)
            if cinch:
                for ids, e in cinch: dd = np.maximum(D[ids] - e, 0) * .5; q[ids] -= N[ids] * np.minimum(dd, .01)[:, None]
        if floor is not None: q[:, 1] = np.maximum(q[:, 1], floor)
        v = (q - p) / dt; sp = np.linalg.norm(v, axis=1, keepdims=True); v *= np.minimum(1, 2.2 / np.maximum(sp, 1e-9)); p = q
    return p
def grid_links(nv, nu, closed, lu, lv, bu=.75, bv=.75, shear=.35):
    """links of a woven sheet. lu (nv,nu): rest length to the next column, lv (nv,nu): to the next row. bu, bv: how limp it bends round / down"""
    I = np.arange(nv * nu).reshape(nv, nu); E, L, S_ = [], [], []
    def add(a, b, l, s): E.append(np.stack([a.ravel(), b.ravel()], 1)); L.append(l.ravel()); S_.append(np.full(a.size, s))
    r = lambda k: np.roll(I, -k, 1) if closed else I[:, k:]; cut = lambda A, k: A if closed else A[:, :A.shape[1] - k]
    add(cut(I, 1), r(1), cut(lu, 1), 0.); add(I[:-1], I[1:], lv[:-1], 0.); dg = np.hypot((lu[:-1] + lu[1:]) / 2, lv[:-1]); add(cut(I, 1)[:-1], r(1)[1:], cut(dg, 1), shear); add(r(1)[:-1], cut(I, 1)[1:], cut(dg, 1), shear)
    add(cut(I, 2), r(2), cut(lu + np.roll(lu, -1, 1), 2), bu); add(I[:-2], I[2:], lv[:-2] + lv[1:-1], bv); return np.concatenate(E), np.concatenate(L), np.concatenate(S_)
def smooth_ring(p, k=2):
    for _ in range(k): p = .5 * p + .25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0))
    return p
def fall(top, length, full, gather=1.0, col=None, nv=49, thick=.005, seed=1, pleats=11, steps=260, bu=.75, bv=.8, cinch=None, amp=.012, dip=None, spread=.5, wind=None):
    """a skirt hung from ring `top` (nu,3) and dropped on the legs. length metres; full = hem circumference; gather = cloth in the waist seam / waist. -> hi-res grid (nv,nu,3)"""
    nu = len(top); r = np.random.default_rng(seed); c = top.mean(0); cir = np.linalg.norm(np.roll(top, -1, 0) - top, axis=1); C0 = cir.sum(); th = np.arange(nu) / nu * 2 * PI; w = sum(np.sin(n * th + r.random() * 6.28) * a for n, a in ((pleats, 1.), (pleats + 3, .7), (pleats * 2 + 1, .5), (5, .5))) / 1.9; rad = unit((top - c) * [1, 0, 1]); t = np.linspace(0, 1, nv)
    len_ = np.broadcast_to(length, (nu,)) if dip is None else length + dip(th); rows = [top + np.outer(w * amp * (gather > 1.02) * .6, [1, 0, 1]) * np.abs(rad)]
    sl = np.clip((full - C0) / (2 * PI) / length, .05, .8) * spread
    for v in t[1:]: rows.append(top + rad * (sl * length * v + w * amp * min(1, v * 6))[:, None] - np.outer(len_ * v * np.sqrt(1 - sl * sl), [0, 1, 0]))
    P = np.array(rows); lu = (cir[None] / C0) * (C0 * gather * (1 - t) + full * t)[:, None]; lv = np.broadcast_to(len_ / (nv - 1), (nv, nu)).copy(); E, L, S_ = grid_links(nv, nu, True, lu, lv, bu, bv); pin = np.zeros(nv * nu, bool); pin[:nu] = True
    an = np.tile(np.arange(nu), nv); ml = (np.outer(t, len_) * 1.01).ravel(); cn = None if cinch is None else [(np.where((t * length > a) & (t * length < b_))[0][:, None] * nu + np.arange(nu)[None], e) for a, b_, e in cinch]; cn = cn and [(i.ravel(), e) for i, e in cn]
    return drape(P.reshape(-1, 3), E, L, S_, pin, col or sdf('A'), thick, steps, tether=(an, ml), cinch=cn, wind=wind).reshape(nv, nu, 3)
STEP = [(1, 1), (2, 2), (4, 4)]
def sheet(H, L, closed=True, st=None, slot=0, wfn=None, rim=.004, flip=False):
    """hi-res grid -> Mesh of detail L (subsampled, so all LODs share one drape)"""
    a, b = (st or STEP)[L]; iv = np.unique(np.r_[np.arange(0, H.shape[0], a), H.shape[0] - 1]); iu = np.arange(0, H.shape[1], b) if closed else np.unique(np.r_[np.arange(0, H.shape[1], b), H.shape[1] - 1]); m = loft(H[iv][:, iu], closed=closed, flip=flip); m.slot = slot; m.wfn = wfn; return m.rim(rim) if rim else m
def resample(r, n):
    """closed ring -> n points evenly by arc, same start"""
    q = np.vstack([r, r[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.arange(n) / n * s[-1]; return np.stack([np.interp(t, s, q[:, k]) for k in range(3)], 1)
def line(r, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, r[:, k]) for k in range(3)], 1)
_SH = {}
def loose(key, offset, taut, region, ease=1.06, pin=None, infl=0., thick=.004, steps=170, soft=.8, g=3., blouse=None):
    """a garment cut from the body surface like glib.shell, then given `ease` times too much cloth and dropped: sleeves and backs wrinkle where real ones do. region: per-vertex field > 0. -> per-base-vertex positions for cut()"""
    if key in _SH: return _SH[key]
    d0 = offset(B) if callable(offset) else np.broadcast_to(np.asarray(offset, float), (B.n,)).copy(); d = d0.copy(); mk = (region > 0).astype(float)
    for _ in range(taut): P = B.X + B.Ns * d[:, None]; dn = (((B.nb @ P) - B.X) * B.Ns).sum(1); d = np.maximum(d0, d + mk * (dn - d))
    P = B.X + B.Ns * d[:, None]; q = B.Qd[(region[B.Qd] > 0).all(1)]; u, inv = np.unique(q, return_inverse=True); q = inv.reshape(-1, 4); e = np.vstack([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); e = np.unique(np.sort(e, 1), axis=0); dg = np.vstack([q[:, [0, 2]], q[:, [1, 3]]]); dg = dg[dg[:, 0] != dg[:, 1]]; e = e[e[:, 0] != e[:, 1]]
    nbv = [[] for _ in u]   # opposite links across every vertex resist bending
    for a, b in e.tolist(): nbv[a].append(b); nbv[b].append(a)
    Q_ = P[u]; bn = []
    for i, n in enumerate(nbv):
        if len(n) == 4: D_ = unit(Q_[n] - Q_[i]); m = D_ @ D_.T; j = m[0].argmin(); bn.append([n[0], n[j]]); o = [k for k in range(1, 4) if k != j]; bn.append([n[o[0]], n[o[1]]])
    bn = np.array(bn); E = np.vstack([e, dg, bn]); ez = ease(B)[u] if callable(ease) else np.broadcast_to(ease, (len(u),)); L0 = np.linalg.norm(Q_[E[:, 0]] - Q_[E[:, 1]], axis=1) * (ez[E[:, 0]] + ez[E[:, 1]]) / 2; S_ = np.r_[np.zeros(len(e)), np.full(len(dg), .5), np.full(len(bn), soft)]
    pn = np.zeros(len(u), bool) if pin is None else pin[u].copy(); r = np.random.default_rng(3); Q1 = Q_ + B.Ns[u] * (vnoise(Q_, 30, 2) * .003 * ~pn)[:, None]; out = P.copy(); out[u] = drape(Q1, E, L0, S_, pn, sdf('A', infl), thick, steps, g=g, floor=None, mu=.3); _SH[key] = out; return out
_shell = shell
def shell(L, *a, **k):
    """glib shell with the skin's texture seams welded, so that no hem is folded along them"""
    M = _shell(L, *a, **k); X = (B.X[M.ids] * M.bw[..., None]).sum(1) if getattr(M, 'ids', None) is not None else M.P; _, f, w = np.unique(np.round(X * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); M.T = f[w.ravel()][M.T]; return M
def cut(L, P, fine=False):
    """per-base-vertex positions -> Mesh at detail L, to be clipped like a shell"""
    ids, bw, T = B.lod[L + (0 if fine and L == 0 else 1)]
    _, f, w = np.unique(np.round((B.X[ids] * bw[..., None]).sum(1) * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True)   # the skin's texture seams are not edges of the cloth
    P = P + B.Ns * [0, .002, .006][L]   # fewer, larger triangles cut corners: stay clear of the skin
    return Mesh((P[ids] * bw[..., None]).sum(1), f[w.ravel()][T], ids.copy(), bw.copy())
# ------------------------------------------------------------------ trim
def loops(M, tol=1e-5):
    """boundary edges of a mesh chained into ordered point loops [(points, closed)]"""
    e = M.boundary(); k = np.round(M.P / tol).astype(np.int64); _, w = np.unique(k, axis=0, return_inverse=True); w = w.ravel(); nx = {}; pt = {}
    for a, b in e.tolist(): nx.setdefault(w[a], []).append(w[b]); pt[w[a]] = a; pt[w[b]] = b
    o = []; starts = set(nx) - {b for v in nx.values() for b in v}; todo = list(starts) + list(nx)
    for s0 in todo:
        if s0 not in nx or not nx[s0]: continue
        c = [s0]; x_ = s0
        while nx.get(x_): x_ = nx[x_].pop(); c.append(x_)
        q = np.array([pt[i] for i in c]); cl = c[0] == c[-1]; o.append((q[:-1] if cl else q, cl))
    return o
def sweep(path, sec, N=None, closed=False, slot=0, wfn=None, caps=False):
    """cross-section sec (k,2) [side, up] carried along path; up = N (per point). uv along u=section, v=path metres"""
    p = np.asarray(path, float); t = np.roll(p, -1, 0) - np.roll(p, 1, 0) if closed else np.gradient(p, axis=0); t = unit(t); N = unit(p - p.mean(0)) if N is None else np.broadcast_to(N, p.shape); s_ = unit(np.cross(N, t)); n_ = np.cross(t, s_); sec = np.asarray(sec, float); R = p[:, None] + s_[:, None] * sec[None, :, :1] + n_[:, None] * sec[None, :, 1:2]
    if closed: R = np.concatenate([R, R[:1]])
    m = loft(R, closed=True, flip=True); m.UV = m.UV[..., ::-1].copy(); m.slot = slot; m.wfn = wfn; return m
RND = lambda r, n=6: np.stack([np.cos(np.arange(n) / n * 2 * PI), np.sin(np.arange(n) / n * 2 * PI)], 1) * r
FLAT = lambda w, h: np.array([[-w / 2, 0], [-w / 2 * .92, h], [w / 2 * .92, h], [w / 2, 0]])
def pipe(M, r=.0035, n=6, slot=None, wfn=None, sel=None, step=.012, inset=0., lim=60):
    """a rolled edge or welt along every open edge of M (call before rim). sel(points)->bool keeps only some loops"""
    o = []; N = M.normals()
    for q, cl in loops(M):
        p = M.P[q]; nn = N[q]
        if len(p) < 5 or (sel is not None and not sel(p)): continue
        L_ = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); k = max(8, min(lim * 6, int(L_ / step)))
        if cl: p2 = resample(smooth_ring(p, 2), k); nn = resample(nn, k)
        else: p2 = line(p, k); nn = line(nn, k)
        o.append(sweep(p2 + unit(nn) * inset, RND(r, n), unit(nn), closed=cl, slot=M.slot if slot is None else slot, wfn=wfn if wfn is not None else M.wfn))
    return o
class Onto:
    """throws points on finished meshes (and the body), so straps and buckles lie on top of what is already worn"""
    def __init__(s, ms=(), head=True): s.t = [bvh(B.X, B.T) if head else _tb] + [bvh(m.P, m.T) for m in ms]   # head=False: neck and trunk only, for things thrown over the shoulders
    def __call__(s, P, d=(0, 0, -1), lift=.002, far=1.5):
        o, N = [], []; d = np.broadcast_to(np.asarray(d, float), np.shape(P))
        for p, dd in zip(np.asarray(P, float), d):
            b = None
            for t in s.t:
                h = t.ray_cast(Vector(p), Vector(dd), far)
                if h[0] is not None and (b is None or h[3] < b[3]): b = h
            n = np.array(b[1]) if b else -dd; n = n if n @ dd < 0 else -n; o.append((np.array(b[0]) if b else p) + n * lift); N.append(n)
        return np.array(o), unit(np.array(N))
def strap(on, pts, w=.03, h=.004, slot=0, wfn=None, n=24, d=(0, 0, -1), lift=.001, smooth=2, closed=False):
    """leather or cloth band lying on the clothes along pts (thrown along d, or toward the spine if d is None)"""
    p = resample(np.asarray(pts, float), n) if closed else line(np.asarray(pts, float), n)
    if d is None: c = p * [0, 1, 0] + [0, 0, -.01]; dd = unit(c - p); p = c - dd * .6
    else: dd = np.asarray(d, float)
    q, N = on(p, dd, lift)
    for _ in range(smooth):
        if closed: q, N = smooth_ring(q, 1), smooth_ring(N, 1)
        else: q[1:-1] = .5 * q[1:-1] + .25 * (q[:-2] + q[2:]); N[1:-1] = .5 * N[1:-1] + .25 * (N[:-2] + N[2:])
    return sweep(q, FLAT(w, h), unit(N), closed=closed, slot=slot, wfn=wfn)
def studs(P, N, r=.004, h=.0025, slot=0, wfn=None, n=5):
    """rivet heads, buttons: little domes at P facing N"""
    o = []
    for p, nn in zip(np.asarray(P, float), np.asarray(N, float)): a = unit(np.cross(nn, [.3, 1, .2])); b = np.cross(nn, a); an = np.arange(n) / n * 2 * PI; R = np.stack([p + np.outer(np.cos(an) * k, a) * r + np.outer(np.sin(an) * k, b) * r + nn * z_ for k, z_ in ((.01, h), (.7, h * .75), (1, -.001))]); o.append(loft(R, flip=True))
    if not o: return []
    m = Mesh(np.vstack([q.P for q in o]), np.vstack([q.T + i * len(o[0].P) for i, q in enumerate(o)])); m.UV = np.concatenate([q.UV for q in o]); m.slot = slot; m.wfn = wfn; return [m]
def buckle(c, N, up, w=.034, h=.03, r=.0028, slot=1, wfn=None, tongue=True):
    a = unit(np.cross(up, N)); b = unit(np.cross(N, a)); q = np.array([c + a * x_ * w / 2 + b * y_ * h / 2 + N * .004 for x_, y_ in ((-1, -.8), (-.8, -1), (.8, -1), (1, -.8), (1, .8), (.8, 1), (-.8, 1), (-1, .8))]); o = [sweep(q, RND(r, 5), N, closed=True, slot=slot, wfn=wfn)]
    if tongue: o.append(sweep(np.array([c - a * w * .5 + N * .006, c + a * 0 + N * .008, c + a * w * .5 + N * .006]), RND(r * .7, 4), N, slot=slot, wfn=wfn))
    return o
def dent(P, N, seed, n=7, depth=.004, r=.035):
    """old blows: shallow dishes"""
    g = np.random.default_rng(seed); o = P.copy()
    for c in P[g.choice(len(P), n)]: k = g.uniform(.5, 1); d = np.linalg.norm(P - c, axis=1) / (r * k); o -= N * (depth * k * np.exp(-d * d * 2.5))[:, None]
    return o
# ------------------------------------------------------------------ neck and shoulders
NZ = .015
def neckline(r0=.066, yf=1.435, yb=1.487): return np.minimum(np.maximum(np.hypot(x, z - NZ) - r0, yf + (yb - yf) * ss(.06, -.02, z) - y), np.minimum((.35 - HEADW) * .2, 1.507 - y))   # field: keep what lies outside the neck opening. yf, yb: height of the opening at the throat and the nape
_tb = bvh(B.X, B.T[((HEADW < .45) & B.skin)[B.T].all(1)])
def yoke(front, side, back, e, nu, a=None, smooth=3, c=(0, 1.42, .01)):
    """a ring lying on neck and shoulders, given by its elevation in degrees (seen from the middle of the chest top) at front, side and back. Neckline is about (10, 50, 48); edge of a gorget (-28, 26, -12). e: height above skin"""
    a = np.arange(nu) / nu * 2 * PI if a is None else a; zf = -np.cos(a); f = side + (front - side) * np.maximum(zf, 0) ** 1.4 + (back - side) * np.maximum(-zf, 0) ** 1.4; f = np.radians(f); d = np.stack([np.sin(a) * np.cos(f), np.sin(f), zf * np.cos(f)], 1); c = np.array(c, float); R = []
    for k, dd in enumerate(d): h = _tb.ray_cast(Vector(c + dd * .6), Vector(-dd), .6); R.append(np.linalg.norm(np.array(h[0]) - c) if h[0] is not None else np.nan)
    R = np.array(R); ok = np.isfinite(R); R = np.interp(np.arange(len(R)), np.where(ok)[0], R[ok])
    if len(a) == nu and abs(a[-1] - a[0]) > 5: R = smooth_ring(R, smooth)
    return c + d * (R + e)[:, None]
def over(key, gap=.006, base=.0):
    """offset array: at least `gap` above an already draped garment (loose/cut key)"""
    P = _SH[key]; return np.maximum(((P - B.X) * B.Ns).sum(1) + gap, base)
CASE = {}
def once(key, f):
    if key not in CASE: CASE[key] = f()
    return CASE[key]
import glib as _gl
_hidden = _gl.hidden; FORCE = [None]
def _hidden2(tree, *a, **k): h = _hidden(tree, *a, **k); return h if FORCE[0] is None else h | (FORCE[0] & B.skin)
_gl.hidden = _hidden2
def _sole(n):
    """skin that footwear always covers: the sole and the heel, and for boots the whole foot and ankle"""
    if n not in ('boots', 'boots_tall', 'shoes', 'alpargatas'): return None
    f = LEGS > .5; return f & (y < .28) if 'boots' in n else f & ((y < .05) & (B.Ns[:, 1] < -.2) | (y < .042) & (z < B.P['footL'][2] - .01))
def run(G_, names):
    for n in names:
        f, kw = G_[n]; kw = dict(kw); ha = kw.pop('hide_above', None); hat = kw.pop('hat', False); hs = kw.pop('hsel', None); print(n, flush=True); SEAMS.clear(); FORCE[0] = _sole(n); sel = (y > ha) if ha else None
        if hs is not None: sel = hs if sel is None else sel & hs
        if not hat: sel = (HEADW < .5) if sel is None else sel & (HEADW < .5)
        try: save_garment(n, f, hide_sel=sel, extra={'hat': True} if hat else None, **kw)
        except Exception: import traceback; traceback.print_exc(limit=-3)
