"""Stage 2: a living face. Our head topology (real lids, lips, mouth, nostrils, 16 expression morphs) is wrapped onto the scan; its front replaces the scan's face, the scan keeps hair, ears and neck and borrows weights and morphs from the wrap.
-> TMP/<name>_face.npz (scan space) and a preview.   usage: hero_face.py name"""
from hero_lib import *
from hero_chars import CH
from hero_rig import Body, normalise, load_hmz
from scipy.sparse import coo_matrix, csr_matrix, diags
# landmarks on the template, left side / middle (metres, template head)
BE = [(.01646, 1.5861), (.0240, 1.5893), (.0320, 1.5911), (.0406, 1.5897), (.0445, 1.5864), (.0402, 1.5839), (.0320, 1.5834), (.0238, 1.5841)]
BM = [(-.02465, 1.5154), (-.012, 1.5177), (0, 1.5173), (.012, 1.5177), (.02465, 1.5154)]
BX = dict(lip=(1.5239, 1.5073), nose=(0, 1.5525), sub=(0, 1.5401), alaL=(.0174, 1.548), nasion=(0, 1.589), chin=(0, 1.487), menton=1.4725, brow=1.604, fore=1.652, tragus=(.073, 1.57, .028), gonion=(.056, 1.512, .022))
def catm(P, n):
    """closed Catmull-Rom loop through the points"""
    m = len(P); o = []
    for i in range(m):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % m], P[(i + 2) % m]
        for t in np.arange(n) / n: o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o)
def rbf(A, B, lam=1e-6):
    """biharmonic spline a->b in 3D (kernel r), smooth and exact at landmarks"""
    K = np.linalg.norm(A[:, None] - A[None], axis=2); n = len(A); Q = np.c_[np.ones(n), A]; M = np.block([[K + lam * np.eye(n), Q], [Q.T, np.zeros((4, 4))]]); c = np.linalg.solve(M, np.r_[B - A, np.zeros((4, 3))])
    return lambda X: X + np.linalg.norm(X[:, None] - A[None], axis=2) @ c[:n] + np.c_[np.ones(len(X)), X] @ c[n:]
def catmull(Q, n):
    """Catmull-Clark on quads -> (S sparse: new = S @ old, quads, corner map (new corner -> 4 weights on old corners))"""
    m = len(Q); e = np.stack([Q, np.roll(Q, -1, 1)], 2).reshape(-1, 2); es = np.sort(e, 1); ue, inv, cnt = np.unique(es, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); E = len(ue); fi = np.repeat(np.arange(m), 4)
    F = coo_matrix((np.full(4 * m, .25), (fi, Q.ravel())), (m, n)).tocsr(); M = coo_matrix((np.full(2 * E, .5), (np.repeat(np.arange(E), 2), ue.ravel())), (E, n)).tocsr()
    fe = coo_matrix((np.ones(4 * m), (inv, fi)), (E, m)).tocsr(); bd = cnt != 2; w = np.where(bd, 0, .25); EP = diags(np.where(bd, 1, .5)) @ M + diags(w) @ fe @ F
    bv = np.zeros(n, bool); bv[ue[bd].ravel()] = True; val = np.bincount(ue.ravel(), minlength=n).astype(float); vf = coo_matrix((np.ones(4 * m), (Q.ravel(), fi)), (n, m)).tocsr(); nf = np.asarray(vf.sum(1)).ravel(); ve = coo_matrix((np.ones(2 * E), (ue.ravel(), np.repeat(np.arange(E), 2))), (n, E)).tocsr(); used = nf > 0; k = np.maximum(val, 1)
    I = diags(np.ones(n)).tocsr(); VP = diags(np.where(used, 1 / k / np.maximum(nf, 1), 0)) @ vf @ F + diags(np.where(used, 2 / k / k, 0)) @ ve @ M + diags(np.where(used, (k - 3) / k, 1)) @ I
    be = ue[bd]; nb = np.maximum(np.bincount(be.ravel(), minlength=n), 1); BP = .5 * I + diags(.5 / nb) @ coo_matrix((np.ones(2 * len(be)), (np.r_[be[:, 0], be[:, 1]], np.r_[be[:, 1], be[:, 0]])), (n, n)).tocsr(); d = bv.astype(float); VP = diags(1 - d) @ VP + diags(d) @ BP
    from scipy.sparse import vstack
    S = vstack([VP, EP, F]).tocsr(); ei = n + inv.reshape(m, 4); f = n + E + np.arange(m); nq = np.stack([np.stack([Q[:, k], ei[:, k], f, ei[:, (k + 3) % 4]], 1) for k in range(4)], 1).reshape(-1, 4)
    C = np.zeros((m, 4, 4, 4)); 
    for k in range(4): C[:, k, 0, k] = 1; C[:, k, 1, k] = C[:, k, 1, (k + 1) % 4] = .5; C[:, k, 2] = .25; C[:, k, 3, k] = C[:, k, 3, (k + 3) % 4] = .5
    return S, nq, C.reshape(-1, 4, 4), np.repeat(np.arange(m), 4)
def head_uv():
    """per quad corner uv of the head island in our body atlas (v up)"""
    import mhlib as mh; 
    B = mh.base(); return B
def jaw_weight(V, N):
    """the jaw carries the lower lip, chin and lower cheek; parted cleanly at the lips, softly outside their corners. Returns weight and the lip side (+ upper, - lower)"""
    x, y, z = V.T; ax = np.abs(x); ym = np.interp(ax, [0, .012, .0247, .05], [1.5172, 1.5174, 1.5154, 1.513]); inn = z < np.interp(ax, [0, .015, .025, .04], [.117, .115, .107, .09]); s = y - ym - .0014 * N[:, 1] * (ax < .027); out = np.maximum(ax - .0235, 0); wd = np.where(inn & (ax < .03), .006, .0006 + out * .75)
    w = ss(wd, -wd, s + out * .25); w *= ss(.0, .055, z - np.maximum(y - 1.50, 0) * .5) * ss(1.435, 1.462, y + np.maximum(z - .06, 0) * .5) * ss(.075, .05, ax - np.maximum(z, 0) * .25); return w, s
def wrap(name):
    C = CH[name]; fc = C['face']; from hero_tex import source; g, P = source(name, C, True); T = g['T']; first, inv = weld(P, 2e-5); U = P[first]; F = inv[T]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]
    hm = (U[:, 1] > 1.36) & (np.abs(U[:, 0]) < .125); FH = F[hm[F].all(1)]; bv = BVH(U, FH); B = Body(); V = B.a['pos'] * B.m['posScale']; Q = B.a['quads'].astype(int); N = vnormals(V, B.T); bb = BVH(V, B.T)
    def onb(x, y): i, u, t = bb.ray(np.array([[x, y, 1.]]), np.array([[0, 0, -1.]])); return np.array([x, y, 1 - t[0]])
    def ons(x, y): i, u, t = bv.ray(np.array([[x, y, 1.]]), np.array([[0, 0, -1.]])); assert i[0] >= 0, (x, y); return np.array([x, y, 1 - t[0]])
    vis = N[:, 2] > -.2; kd = lambda p, k=1.: V[np.argmin(np.where(vis, ((V - p) * [1, 1, k]) ** 2 @ np.ones(3), 9))]
    a, b = [], []; mid = fc['mid']; put = lambda p, q: (a.append(np.array(p, float)), b.append(np.array(q, float)))
    eye = {}
    for s, sg in (('L', 1), ('R', -1)):
        ez = V[B.a['eye' + s]].mean(0); sc = np.array([ons(*p) for p in fc['eye' + s]]); ctr = sc[:, :2].mean(0); w = np.linalg.norm(sc[4, :2] - sc[0, :2]); bw = BE[4][0] - BE[0][0]; k = w / bw; eye[s] = dict(k=k)
        for i, (p, q) in enumerate(zip(BE, sc)): bp = kd(np.array([p[0] * sg, p[1], .115]), .15); q = q.copy(); q[2] += fc.get('lidz', .0008) * (i not in (0, 4)); put(bp, q)
        y0 = BX['brow']; put(onb(.032 * sg, y0), ons(mid + .034 * sg if 'browx' not in fc else mid + fc['browx'] * sg, fc['brow'])); put(onb(.055 * sg, y0 - .006), ons(mid + .055 * sg, fc['brow'] - .007))
        put(onb(.034 * sg, 1.565), ons(mid + .036 * sg, fc['eye' + s][6][1] - .02 * k)) # cheek
        t = fc['tragus']; q = np.array([mid + t[0] * sg, t[1], t[2]]); put((BX['tragus'][0] * sg, *BX['tragus'][1:]), q); t = fc['gonion']; put((BX['gonion'][0] * sg, *BX['gonion'][1:]), (mid + t[0] * sg, *t[1:])); put(onb(BX['alaL'][0] * sg * .93, BX['alaL'][1]), ons(mid + (fc['ala' + s][0] - mid) * .93, fc['ala' + s][1]))
        TF = fc.get('tfore', BX['fore']); put(onb(.045 * sg, TF - .005), ons(mid + .046 * sg, fc['fore'] - .006)); put(onb(.028 * sg, 1.492), ons(mid + .03 * sg, fc['chin'][1] + .005))
    for p, q in zip(BM, fc['mouth']): put(kd(np.array([p[0], p[1], .13]), .3), ons(*q))
    for i, o in ((0, .003), (1, .003)): put(onb(0, BX['lip'][i]), ons(fc['mouth'][2][0], fc['lip'][i]))
    for n in ('nose', 'sub', 'nasion', 'chin'): put(onb(*BX[n]), ons(*fc[n]))
    put(onb(0, TF), ons(mid, fc['fore'])); put(onb(0, BX['brow'] + .004), ons(mid, fc['brow'] + .004)); cz = V[(np.abs(V[:, 0]) < .004) & (V[:, 1] < 1.48) & (V[:, 1] > 1.46)]; 
    m0 = np.array([0, BX['menton'], .07]); i, u, d = bb.closest(m0[None]); m0 = bb.at(V, i, u)[0]; m1 = np.array([fc['chin'][0], fc['menton'], ons(*fc['chin'])[2] - .035]); i, u, d = bv.closest(m1[None]); put(m0, bv.at(U, i, u)[0])
    put((0, 1.69, -.03), (mid, 1.685, -.01)); put((0, 1.60, -.08), (mid, 1.60, -.10)); put((0, 1.46, -.045), (mid, 1.445, -.075)) # crown, back of the head, nape
    A_, B_ = np.array(a), np.array(b); f = rbf(A_, B_); hs = V[:, 1] > 1.40; X = V.copy(); X[hs] = f(V[hs]); print('landmarks', len(a), 'residual max mm', np.abs(f(A_) - B_).max() * 1e3)
    # expression targets and joints travel through the very same deformation: what closes an eye on the template closes this one
    a_ = B.a; mi, mv = a_['mi'].astype(int), a_['mv'].astype(float); MO = {}; zs, zi = [], []; c0 = 0
    for m, e in B.m['expr'].items(): o_, c_, k_ = e['p']; ids = mi[o_:o_ + c_]; zs.append(V[ids] + mv[o_:o_ + c_] * k_); zi.append(ids); MO[m] = (c0, c0 + c_, ids); c0 += c_
    zs.append(np.array([B.P['jaw'], B.P['head']])); zi.append(np.array([int(np.argmin(((V - B.P['jaw']) ** 2).sum(1)))] * 2)); Z0 = np.concatenate(zs); ZI = np.concatenate(zi); Z = f(Z0)
    # ---- settle on the surface. Inside of lids, nostrils and mouth only follow
    hi = np.nonzero(hs & (B.W[:, [B.m['bones'].index(n) for n in ('head', 'jaw', 'neck')]].sum(1) > .5))[0]; i, u, t = bb.ray(V[hi] + N[hi] * 4e-4, N[hi], tmax=.05); free = np.zeros(len(V), bool); free[hi] = i < 0
    for s, sg in (('L', 1), ('R', -1)): d = ((V[:, 0] - .0305 * sg) / .0195) ** 2 + ((V[:, 1] - 1.5875) / .0085) ** 2; free &= d > 1
    lips = (np.abs(V[:, 0]) < .026) & (np.abs(V[:, 1] - 1.5168) < .0035); free &= ~lips; ear = (np.abs(V[:, 0]) > .068) & (V[:, 1] < 1.60) & (V[:, 1] > 1.54); free &= ~ear; free &= ~((np.abs(V[:, 0]) < .021) & (V[:, 1] > 1.536) & (V[:, 1] < 1.553) & (N[:, 1] < -.25)); free &= V[:, 2] > -.02; free &= (V[:, 1] > 1.475) | (V[:, 2] > .06); fnU = facenormals(U, FH)
    e = np.unique(np.sort(np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0); n = len(V); adj = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
    pin = np.r_[0:8, 16:24, 32:41, 13, 29]; pv = np.argmin(((V[:, None] - A_[pin][None]) ** 2).sum(2), 0)
    def field(Y0, q, DD, ww, pv, s_): K_ = np.exp(-((Y0[:, None] - V[np.r_[q, pv]][None]) ** 2).sum(2) / (2 * s_ * s_)) * ww; den = K_.sum(1); return (K_ @ DD) / np.maximum(den, 1e-4)[:, None] * np.minimum(1, den)[:, None] * .9
    for it in range(16):
        NX = vnormals(X, B.T); q = np.nonzero(free)[0]; i, u, d = bv.closest(X[q], NX[q], .2); ok = (i >= 0) & (d < max(.005, .022 - it * .002)); q, i, u = q[ok], i[ok], u[ok]; D_ = np.zeros((n, 3)); w = np.zeros(n); d_ = bv.at(U, i, u) - X[q]; nc = fnU[i]; D_[q] = NX[q] * np.clip((d_ * nc).sum(1) / np.maximum((NX[q] * nc).sum(1), .6), -.02, .02)[:, None]; w[q] = 1; sg = [.022, .020, .018, .015, .012, .010, .008, .007, .006, .005, .004, .0035, .003, .0025, .002, .002][it]
        DD = np.r_[D_[q], B_[pin] - X[pv]]; ww = np.r_[np.ones(len(q)), np.full(len(pv), 6.)]; zf = free[ZI]
        for grp, zg, s_ in ((free & hs, zf, sg), (~free & hs, ~zf, max(sg, .0045))): # the field is smooth in template space, so lids, lips and the inside of the mouth ride along whole
            k = np.nonzero(grp)[0]; dx = field(V[k], q, DD, ww, pv, s_); dz = field(Z0[zg], q, DD, ww, pv, s_); X[k] += dx; Z[zg] += dz
    q = np.nonzero(free)[0]; i, u, d = bv.closest(X[q]); fr = V[q, 2] > .05; print('wrap gap mm: mean %.2f  95%% %.2f' % (d[fr].mean() * 1e3, np.quantile(d[fr], .95) * 1e3))
    # eyeballs: a true-sized ball under the lid edges, the lids then take its curve
    from scipy.optimize import least_squares
    R_ = fc.get('eyer', .0127); DL = {m: Z[a:b] - X[ids] for m, (a, b, ids) in MO.items()}
    for s, sg in (('L', 1), ('R', -1)):
        vi = [int(np.argmin(((V - kd(np.array([p[0] * sg, p[1], .115]), .15)) ** 2).sum(1))) for p in BE]; mg = X[vi]; w = np.array([.25, 1, 1, 1, .5, 1, 1, 1]); t = R_ * 1.03; cx, cy0 = (mg[0, 0] + mg[4, 0]) / 2, (mg[2, 1] + mg[6, 1]) / 2
        front = lambda Y, c, t: c[2] + np.sqrt(np.maximum(t * t - (Y[:, 0] - c[0]) ** 2 - (Y[:, 1] - c[1]) ** 2, (t * .35) ** 2)) # where the ball's skin stands in front of a point
        q_ = least_squares(lambda q: np.r_[(mg[:, 2] - front(mg, np.array([cx, q[0], q[1]]), t)) * w, (q[0] - cy0 - .0006) * 4.], [cy0, mg[:, 2].mean() - R_ * .9]).x; c = np.array([cx, q_[0], q_[1]])
        near = np.nonzero((np.abs(V[:, 0] - .0305 * sg) < .021) & (np.abs(V[:, 1] - 1.5875) < .013) & (V[:, 2] > .07))[0]
        def out(Y, lim): r2 = (Y[:, 0] - c[0]) ** 2 + (Y[:, 1] - c[1]) ** 2; z = front(Y, c, lim); return np.where(((r2 < (lim * .93) ** 2) & (Y[:, 2] > c[2] - .002))[:, None], np.maximum(z - Y[:, 2], 0)[:, None] * [0, 0, 1], 0)
        print('eye', s, c.round(4), 'above middle mm %.1f' % ((c[1] - cy0) * 1e3), 'lid edge to ball mm', ((mg[:, 2] - front(mg, c, t)) * 1e3).round(1))
        loop = lambda P: catm(P, 6); ev = loop(V[vi])
        for s_ in (.0055, .004, .003, .002): # lids slide straight forward or back on to the ball: what the camera sees from the front stays put
            mg = X[vi]; e0 = front(mg, c, t) - mg[:, 2]; e0[[0, 4]] *= .6; em = loop(e0[:, None])[:, 0]; wm = np.exp(-((V[near][:, None] - ev[None]) ** 2).sum(2) / (2 * s_ * s_)); wn = wm.sum(1); k1 = wm.max(1); X[near] += ((wm @ em) / np.maximum(wn, 1e-6) * k1)[:, None] * np.array([0, 0, 1.])
        X[near] += out(X[near], R_ * 1.02)
        # closed: the upper edge comes down to the lower one
        up_ = near[(V[near, 1] - np.interp(V[near, 0] * sg, [p[0] for p in BE[:5]], [(BE[i][1] + BE[j][1]) / 2 for i, j in ((0, 0), (1, 7), (2, 6), (3, 5), (4, 4))])) > 0]; PR = ((1, 7), (2, 6), (3, 5))
        for m in ('blinkL', 'blinkR', 'squint'):
            full = np.zeros_like(X); full[MO[m][2]] = DL[m]; mine = m[-1] == s or m == 'squint'
            if mine and m != 'squint':
                for s_ in (.005, .0035, .0025):
                    Yb = X + full; gp = np.array([Yb[vi[b]] - Yb[vi[a]] for a, b in PR]) + [0, -.0004, 0]; ev2 = V[[vi[a] for a, b in PR]]; wm = np.exp(-((V[up_][:, None] - ev2[None]) ** 2 @ np.array([1, 1, .3])) / (2 * s_ * s_)); full[up_] += (wm @ gp) / np.maximum(wm.sum(1), 1e-3)[:, None] * np.minimum(1, wm.sum(1))[:, None] * [0, 1, 0]
            if mine: full[near] += out(X[near] + full[near], R_ * 1.04)
            MO[m] = (*MO[m][:2], np.arange(len(X))); DL[m] = full
        eye[s].update(c=c, r=R_)
    ex = {m: np.zeros_like(X) for m in MO}; [ex[m].__setitem__(MO[m][2], DL[m]) for m in MO]; jaw = Z[-2]
    w, sd = jaw_weight(V, N); head = B.W[:, [B.m['bones'].index(n) for n in ('head', 'neck', 'jaw')]].sum(1) > .5; w = w * head; em = np.unique(np.sort(np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
    for _ in range(8): ok = np.abs(w[em[:, 0]] - w[em[:, 1]]) < .55; e2 = em[ok]; acc = np.bincount(e2[:, 0], w[e2[:, 1]], len(V)) + np.bincount(e2[:, 1], w[e2[:, 0]], len(V)); c_ = np.bincount(e2.ravel(), minlength=len(V)); w = np.where(c_ > 0, .5 * w + .5 * acc / np.maximum(c_, 1), w)
    ji = B.m['bones'].index('jaw'); W_ = B.W.copy(); W_[:, B.m['bones'].index('head')] += W_[:, ji]; W_[:, ji] = 0; W_ = W_ * (1 - w)[:, None]; W_[:, ji] = w; B.W = W_
    # seal the lips: pairs that touch on the template touch here
    lz = np.nonzero((np.abs(V[:, 0]) < .0262) & (np.abs(V[:, 1] - 1.517) < .006) & (V[:, 2] > .104))[0]; up, lw = lz[sd[lz] > 0], lz[sd[lz] <= 0]; D2 = np.linalg.norm(V[up][:, None] - V[lw][None], axis=2); a1 = D2.argmin(1); ok = D2.min(1) < .0016; pu, pl = up[ok], lw[a1[ok]]; print('lip pairs', len(pu), 'template gap mm %.2f' % (D2.min(1)[ok].mean() * 1e3), 'after wrap %.2f' % (np.linalg.norm(X[pu] - X[pl], axis=1).mean() * 1e3))
    mz = np.nonzero((np.abs(V[:, 0]) < .045) & (np.abs(V[:, 1] - 1.517) < .03) & (V[:, 2] > .06))[0]
    for s_ in (.006, .004, .003, .002):
        e_ = (X[pu] - X[pl]) - (V[pu] - V[pl]) - np.array([0, -fc.get('seal', .0009), 0])
        for grp, pv_, sg in ((mz[sd[mz] > 0], pu, -.5), (mz[sd[mz] <= 0], pl, .5)): K_ = np.exp(-((V[grp][:, None] - V[pv_][None]) ** 2).sum(2) / (2 * s_ * s_)); den = K_.sum(1); X[grp] += sg * (K_ @ e_) / np.maximum(den, 1e-3)[:, None] * np.minimum(1, den)[:, None]
    print('sealed %.2f' % (np.linalg.norm(X[pu] - X[pl], axis=1).mean() * 1e3))
    return dict(C=C, g=g, P=P, T=T, U=U, F=F, inv=inv, first=first, FH=FH, B=B, V=V, X=X, Q=Q, eye=eye, free=free, ex=ex, jaw=jaw, hs=hs, bv=bv)

def inpoly(q, poly):
    x, y = q.T; ins = np.zeros(len(q), bool); n = len(poly)
    for i in range(n): a, b = poly[i], poly[(i + 1) % n]; c = (a[1] > y) != (b[1] > y); ins ^= c & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return ins
def smooth(c, n=8):
    """closed curve through the landmarks (periodic cubic)"""
    from scipy.interpolate import CubicSpline
    c = np.array(c, float); q = np.r_[c, c[:1]]; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; f = CubicSpline(t, q, bc_type='periodic'); return f(np.linspace(0, t[-1], n * len(c), endpoint=False))
def dense(poly, n=12): return np.concatenate([poly[i] + (poly[(i + 1) % len(poly)] - poly[i]) * np.linspace(0, 1, n, endpoint=False)[:, None] for i in range(len(poly))])
def face_part(r, S=2048):
    """cut the front out of the wrapped head, refine it, bake the scan onto it"""
    import body as bd; from hero_tex import deseam, sample, value_noise, strands, sat, n_from_h, add_n; from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom
    C, g, U, F, X, V, Q, B, bv, FH, inv, first = (r[k] for k in ('C', 'g', 'U', 'F', 'X', 'V', 'Q', 'B', 'bv', 'FH', 'inv', 'first')); fc = C['face']; mk = fc['mask']; mid = fc['mid']
    QI = bd.islands_of_quads(); UV4 = np.zeros((len(bd.B.QT), 4, 2))
    for k in np.unique(QI): m = QI == k; UV4[m] = bd.remap(bd.B.VT[bd.B.QT[m]].reshape(-1, 2), k).reshape(-1, 4, 2)
    rim = set(np.unique(bd.B.Q[QI == 'head'])); sock = np.char.startswith(QI.astype(str), 'eye'); keep = ~sock
    for _ in range(2): add = sock & np.array([any(v in rim for v in q) for q in bd.B.Q]); keep |= add; rim |= set(np.unique(bd.B.Q[add]))
    QI, UV4 = QI[keep], UV4[keep]; assert len(QI) == len(Q); UV4[..., 1] = 1 - UV4[..., 1]
    x, y, z = X.T; edge = np.minimum.reduce([mk['top'] - y - np.maximum(np.abs(x - mid) - .035, 0) * mk.get('slope', .3), z - mk['back'] - np.maximum(1.50 - y, 0) * mk.get('jaw', .45), y - mk['low'] + np.maximum(.05 - z, 0) * -.6]); fn = facenormals(X, B.T)
    hq = (QI == 'head') & (edge[Q].min(1) > 0) & r['hs'][Q].all(1); sel = hq | (QI == 'mouth') | np.char.startswith(QI.astype(str), 'eye')
    # largest connected piece only
    from scipy.sparse.csgraph import connected_components
    q = Q[sel]; n = len(X); e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); ki = np.nonzero(sel)[0]; ki = ki[l[q[:, 0]] == np.bincount(l[q[:, 0]]).argmax()]; q = Q[ki]; isl = QI[ki]; uv = UV4[ki]
    hd = isl == 'head'; lo, hi = uv[hd].reshape(-1, 2).min(0), uv[hd].reshape(-1, 2).max(0); uv[hd] = .004 + (uv[hd] - lo) / (hi - lo) * .992; uv[~hd] = np.nan # inner flesh: parked on a small patch below
    hv = np.unique(q[isl == 'head']); X = X.copy()
    for s, sg in (('L', 1), ('R', -1)):
        sq = q[np.char.startswith(isl.astype(str), 'eye') & (X[q].mean(1)[:, 0] * sg - mid * sg > 0)]; sv = np.setdiff1d(np.unique(sq), hv); rv_ = np.intersect1d(np.unique(sq), hv); c, R_ = r['eye'][s]['c'], r['eye'][s]['r']; dd = ((V[sv][:, None] - V[rv_][None]) ** 2).sum(2); j = rv_[dd.argmin(1)]; dep = 1 + (np.sqrt(dd.min(1)) > np.median(np.sqrt(dd.min(1)))); p0 = X[j]; dz = np.maximum(p0[:, 2] - c[2], .002); X[sv] = p0 - np.array([0, 0, 1.]) * (.0016 * dep + np.maximum(np.linalg.norm(p0 - c, axis=1) - R_ * 1.03, 0))[:, None] + unit((p0 - c) * [1, 1, 0]) * (.0003 * dep)[:, None]
        for m in r['ex']: r['ex'][m][sv] = r['ex'][m][j]
    used, q = np.unique(q, return_inverse=True); q = q.reshape(-1, 4); M = csr_matrix((np.ones(len(used)), (np.arange(len(used)), used)), (len(used), n)); inner = np.zeros(len(used)); inner[np.unique(q[~hd])] = 1; inner[np.unique(q[hd])] = 0
    Sx, Q2, CM, par = catmull(q, len(used)); corner = np.einsum('kab,kbc->kac', CM, np.nan_to_num(uv[par])); W1 = Sx @ M; Y = W1 @ X; hd2 = hd[par]; free = np.asarray(W1 @ r['free'].astype(float)) > .6; n2 = len(Y); T2 = np.concatenate([Q2[:, [0, 1, 2]], Q2[:, [0, 2, 3]]])
    # rim distance
    ed = np.sort(np.concatenate([Q2[:, [i, (i + 1) % 4]] for i in range(4)]), 1); ue, cnt = np.unique(ed, axis=0, return_counts=True); rv = np.unique(ue[cnt == 1]); rv = rv[np.asarray(edge_at(Y[rv], mk, mid)) < .02] if False else rv
    isr = np.zeros(n2, bool); isr[rv] = True; inn = Sx @ inner > .5; rv = rv[~inn[rv]]; rv = rv[np.linalg.norm(Y[rv][:, None, :2] - np.array([r['eye'][s]['c'][:2] for s in 'LR'])[None], axis=2).min(1) > .02]
    from scipy.spatial import cKDTree
    rk = cKDTree(Y[rv]); rd = rk.query(Y)[0]; fnU = facenormals(U, FH)
    VT = W1 @ V; ko = np.minimum.reduce([ss(.9, 2.0, ((VT[:, 0] - .0305 * sg) / .021) ** 2 + ((VT[:, 1] - 1.5875) / .0135) ** 2) for sg in (1, -1)]) # lids already sit on the eyeballs
    for s_ in (.004, .0025, .0015): # onto the scan once more at full resolution
        N = vnormals(Y, T2); k = np.nonzero(free & ~inn)[0]; i, u, d = bv.closest(Y[k], N[k], .3); ok = (i >= 0) & (d < .004); k, i, u = k[ok], i[ok], u[ok]; d_ = bv.at(U, i, u) - Y[k]; D_ = N[k] * np.clip((d_ * fnU[i]).sum(1) / np.maximum((N[k] * fnU[i]).sum(1), .6), -.004, .004)[:, None]; t = cKDTree(Y[k]); dd, ii = t.query(Y, 24); w = np.exp(-dd ** 2 / (2 * s_ ** 2)); Y += (w[..., None] * D_[ii]).sum(1) / np.maximum(w.sum(1), .5)[:, None] * (~inn * ko)[:, None]
    N = vnormals(Y, T2); Y -= N * (.0007 * ss(.005, 0, rd))[:, None]
    i, u, d = bv.closest(Y[free & (rd > .004)]); print('face part: %d verts, gap to scan mean %.2f mm, 95%% %.2f' % (n2, d.mean() * 1e3, np.quantile(d, .95) * 1e3))
    ex = {m: W1 @ v for m, v in r['ex'].items()}; WB = W1 @ B.W; WB = np.maximum(WB, 0); WB /= WB.sum(1, keepdims=True)
    # ---- render vertices: split at uv seams
    pc = np.where(hd2[:, None, None], corner, np.array([14 / S, 14 / S])).reshape(-1, 2); pc = np.nan_to_num(pc); key = np.round(pc * 1e6).astype(np.int64); kk = np.c_[Q2.ravel(), key]; _, f1, iv = np.unique(kk, axis=0, return_index=True, return_inverse=True); iv = iv.ravel(); src = Q2.ravel()[f1]; UVf = pc[f1]; qf = iv.reshape(-1, 4); Tf = np.concatenate([qf[:, [0, 1, 2]], qf[:, [0, 2, 3]]])
    fo = np.r_[hd2, hd2]
    # ---- bake
    ID, BC, _ = raster(np.c_[UVf * S, np.zeros(len(UVf))], Tf[fo], S, S); m = ID >= 0; np.save(TMP + 'facemask.npy', m); t = Tf[fo][ID[m]]; w = np.c_[1 - BC[m].sum(1), BC[m]]; pos = np.einsum('kb,kbc->kc', w, Y[src][t]); nor = unit(np.einsum('kb,kbc->kc', w, N[src][t])); smp = pos.copy(); ray = np.zeros(len(pos), bool); push = np.zeros(len(pos), bool)
    for s in 'LR': # never sample the painted eye: step out over its edge
        poly = dense(smooth(fc['eye' + s]), 3); ce = poly.mean(0); up = poly[:, 1] > ce[1]; ex_ = poly + unit(poly - ce) * np.where(up, fc.get('lidup', .0013), fc.get('liddn', .0010))[:, None]; h = (((smp[:, 0] - ce[0]) / .0185) ** 2 + ((smp[:, 1] - ce[1] - .001) / .0115) ** 2 < 1) & (smp[:, 2] > .03); k = np.nonzero(h)[0]; ray[k] = True; k = k[inpoly(smp[k][:, :2], ex_)]; a = np.arctan2(smp[k, 1] - ce[1], (smp[k, 0] - ce[0]) * .5); b = np.arctan2(ex_[:, 1] - ce[1], (ex_[:, 0] - ce[0]) * .5); j = np.abs((a[:, None] - b[None] + np.pi) % (2 * np.pi) - np.pi).argmin(1); smp[k, :2] = ex_[j] + (ex_[j] - smp[k, :2]) * .25; ray[k] = True; push[k] = True
    i, u, d = bv.closest(smp, nor, .2); j, v_, e_ = bv.closest(smp); bad = (i < 0) | (d > e_ + .0015); i[bad] = j[bad]; u[bad] = v_[bad]; kr = np.nonzero(ray)[0]; i2, u2, t2 = bv.ray(smp[kr] * [1, 1, 0] + [0, 0, .5], np.tile([0, 0, -1.], (len(kr), 1))); g2 = i2 >= 0; i[kr[g2]] = i2[g2]; u[kr[g2]] = u2[g2]
    def spread(v): o = np.zeros((S, S, 3), np.float32); o[m] = v; _, (yy, xx) = distance_transform_edt(~m, return_indices=True); return o[yy, xx]
    from scipy.ndimage import maximum_filter
    for s_ in (22, 12): # where neighbouring texels look at far apart places there is a fold: smooth the look-up there
        sp = bv.at(U, i, u); o = spread(sp); pg = spread(pos); jump = np.maximum(np.abs(np.diff(o, axis=0, append=o[-1:])).max(-1), np.abs(np.diff(o, axis=1, append=o[:, -1:])).max(-1)); ref = np.maximum(np.abs(np.diff(pg, axis=0, append=pg[-1:])).max(-1), np.abs(np.diff(pg, axis=1, append=pg[:, -1:])).max(-1)); J_ = (jump > ref * 2.5 + .0003); wj = np.clip(gaussian_filter(maximum_filter(J_, 2 * s_ + 1).astype(np.float32), s_ * .7) * 1.6, 0, 1)[m][:, None]; o = np.stack([gaussian_filter(o[..., c], s_) for c in range(3)], -1)[m]; kj = np.nonzero(wj[:, 0] > .01)[0]; tg = sp[kj] * (1 - wj[kj]) + o[kj] * wj[kj]; a_, b_, _ = bv.closest(tg); i[kj] = a_; u[kj] = b_; print('  folds %.2f%%' % (J_[m].mean() * 100))
    f2t = r['FHsrc'][i]; w3 = np.c_[1 - u.sum(1), u]; suv = np.einsum('kb,kbc->kc', w3, g['UV'][f2t]); sp = np.einsum('kb,kbc->kc', w3, r['P'][f2t])
    def im(v, fill=0): o = np.zeros((S, S) + v.shape[1:], np.float32); o[m] = v; _, (yy, xx) = distance_transform_edt(~m, return_indices=True); return o[yy, xx]
    a = B.a; TH = []; at = lambda id_, bw: np.einsum('kj,kjc->kc', bw, X[id_.astype(int)]); k3 = a['th_id'].reshape(-1, 3); bw = a['th_bw'].reshape(-1, 3).astype(float); bw = bw / np.maximum(bw.sum(1, keepdims=True), 1e-9); 
    tv = at(k3, bw) + a['th_of'].reshape(-1, 3); tv[:, 2] -= fc.get('teethz', .004); tw = np.einsum('kj,kjc->kc', bw, B.W[k3.astype(int)]); ji = B.m['bones'].index('jaw'); hi_ = B.m['bones'].index('head'); ty = V[k3[:, 0].astype(int)][:, 1]; tid = a['tg_id'].astype(int)
    from scipy.sparse.csgraph import connected_components as cc_
    tt = a['th_ix'].reshape(-1, 3).astype(int); nt = len(tv); _, tl = cc_(coo_matrix((np.ones(2 * len(tt)), (np.r_[tt[:, 0], tt[:, 1]], np.r_[tt[:, 1], tt[:, 2]])), (nt, nt)), directed=False); tm = np.array([tv[tl == c][:, 1].mean() for c in range(tl.max() + 1)])[tl]; tw = np.zeros((nt, B.W.shape[1])); low = tm < np.median(tm) if fc.get('splitmed', 1) else 0; print('teeth', nt, 'lower', int(low.sum())); tw[low, ji] = 1; tw[~low, hi_] = 1
    gum = (a['th_co'].reshape(-1, 3).astype(float) @ [1, -.6, -.4]) > 60; gv = X[tid] - [0, 0, .003]; gw = B.W[tid]
    TH = [dict(V=tv, T=tt, W=tw, uv=np.where(gum[:, None], [[14 / S, 14 / S]], [[46 / S, 14 / S]])), dict(V=gv, T=a['tg_ix'].reshape(-1, 3).astype(int), W=gw, uv=np.full((len(gv), 2), 14 / S))]
    return dict(suv=im(suv), push=im(push.astype(np.float32)[:, None])[..., 0], teeth=TH, jaw=r['jaw'], Y=Y, N=N, src=src, UV=UVf, T=Tf, ex=ex, W=WB, rd=rd, inn=inn, col=im(sample(g['col'], suv)), mr=im(sample(g['mr'], suv)), snrm=im(sample(g['nrm'], suv)), h=im(np.where(ray, 0, ((sp - pos) * nor).sum(1))[:, None])[..., 0], pos=im(pos), nor=im(nor), m=m, nf=len(Tf), rv=Y[rv], head_rect=(lo, hi))
if __name__ == '__main__':
    for n in sys.argv[1:]:
        import pickle; from mhlib import BONES; B_I = {b: i for i, b in enumerate(BONES)}; fc_ = CH[n]['face']
        r = wrap(n); r['FHsrc'] = None
        # triangles of the scan behind FH, with the scan's own (uv-split) vertices
        T = r['T']; hm = (r['U'][:, 1] > 1.36) & (np.abs(r['U'][:, 0]) < .125); iv = r['inv'][T]; good = (iv[:, 0] != iv[:, 1]) & (iv[:, 1] != iv[:, 2]) & (iv[:, 2] != iv[:, 0]); r['FHsrc'] = T[good][hm[iv[good]].all(1)]; assert len(r['FHsrc']) == len(r['FH'])
        f = face_part(r); keep = {k: r[k] for k in ('eye', 'jaw', 'X', 'ex')}; keep.update(W=r['B'].W.astype(np.float32), XT=r['B'].T); pickle.dump((f, keep), open(TMP + n + '_face.pkl', 'wb'), 4); m = r['C']['face']['mid']; cy = r['C']['face']['sub'][1] + .03
        Y, src, T, UV = f['Y'][f['src']], f['src'], f['T'], f['UV']; cl = (f['ex']['blinkL'] + f['ex']['blinkR'])[src]; N = f['N'][src]; g = np.full((len(Y), 3), .8)

        def ball(s, c=np.array([.9, .9, .95])): a = np.linspace(0, np.pi, 24); b = np.linspace(0, 2 * np.pi, 48); A, B_ = np.meshgrid(a, b, indexing='ij'); p = np.stack([np.sin(A) * np.cos(B_), np.sin(A) * np.sin(B_), np.cos(A)], -1).reshape(-1, 3) * r['eye'][s]['r'] + r['eye'][s]['c']; i = np.arange(23 * 48); i = i[i % 48 < 47]; return p, np.concatenate([np.stack([i, i + 48, i + 1], 1), np.stack([i + 1, i + 48, i + 49], 1)])
        def vw(V_, tex, yaw, cx, cy, size):
            P_, T_, U_ = [V_], [T], [UV]; nn = len(V_)
            for s in 'LR': p, t = ball(s); P_.append(p); T_.append(t + nn); U_.append(np.full((len(p), 2), .999)); nn += len(p)
            P_, T_, U_ = np.concatenate(P_), np.concatenate(T_), np.concatenate(U_); return view(P_, T_, tex, U_, yaw, cx=cx, cy=cy, size=size, W=800, H=800, attr=None if tex is not None else np.full((len(P_), 3), .8))
        ex = r['eye']['L']['c']; row2 = [row([vw(Y, None, 0, m, cy - .01, .2), vw(Y, None, 40, .0, cy - .01, .2), vw(Y, f['col'], 0, m, cy - .01, .2)]), row([vw(Y, None, 0, ex[0], ex[1], .05), vw(Y + cl, None, 0, ex[0], ex[1], .05), vw(Y, f['col'], 0, ex[0], ex[1], .05)])]; mo = fc_['mouth'][2]; fl = f['W'][src][:, B_I['jaw']][:, None]; jw = r['jaw']; a_ = .22; ca, sa = np.cos(a_), np.sin(a_); q_ = Y - jw; op = jw + np.stack([q_[:, 0], ca * q_[:, 1] - sa * q_[:, 2], sa * q_[:, 1] + ca * q_[:, 2]], 1); op = Y * (1 - fl) + op * fl; row2.append(row([vw(Y, None, 0, mo[0], mo[1], .09), vw(op, None, 0, mo[0], mo[1] - .01, .09), vw(op, f['col'], 0, m, cy - .01, .2)])); o = Image.new('RGB', (2400, 2400)); [o.paste(i, (0, 800 * k)) for k, i in enumerate(row2)]; o.save(TMP + n + '_face.jpg')
