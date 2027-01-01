# Modelled pieces the generated mesh could not hold: tassels of the royal fringe, ear spools, the arms under the mantle, cuff linings. Vertex colour (linear), uv = (roughness, metalness). -> regalia.npz
from common import *; from mhlib import BONES, BI, swing
import rig as RG
R0 = np.random.default_rng(11); lin = lambda c: np.where(np.array(c) / 255 < .04045, np.array(c) / 255 / 12.92, ((np.array(c) / 255 + .055) / 1.055) ** 2.4)
P, N, T, C, RM, MA, W, TAG, n0 = [], [], [], [], [], [], [], [], 0
def put(p, t, n, col, rm, ma, w, tag=0):
    """ma: (cloth sheen, skin)"""
    global n0
    k = len(p); P.append(p); N.append(n); T.append(t + n0); C.append(np.broadcast_to(col, (k, 3))); RM.append(np.broadcast_to(rm, (k, 2))); MA.append(np.broadcast_to(ma, (k, 2))); W.append(w if w.ndim == 2 else np.tile(w, (k, 1))); TAG.append(np.full(k, tag)); n0 += k
def quad(r, c, wrap=True):
    i = np.arange(r * c).reshape(r, c); i = np.c_[i, i[:, 0]] if wrap else i; a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); return np.concatenate([np.stack([a, b, d], 1), np.stack([b, e, d], 1)])
def orient(p, t, ref):
    """make the triangles face away from the axis points ref (one per vertex)"""
    fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); d = (fn * (p[t].mean(1) - ref[t].mean(1))).sum(); return t if d > 0 else t[:, ::-1]
head = np.zeros(len(BONES)); head[BI['head']] = 1
# ------------------------------------------------------------------ fringe: read from the source: angle -> tube height/radius, hem height/radius
A = np.array([0, 30, 60, 90, 120, 150, 180]); CZ = .0257; ty = [1.6775, 1.6755, 1.6690, 1.6590, 1.6480, 1.6400, 1.6360]; tr = [.0985, .0955, .0945, .0995, .1120, .1215, .1235]; hy = [1.6330, 1.6255, 1.6080, 1.6020, 1.6010, 1.5970, 1.5930]; hr = [.1345, .1345, .1260, .1225, .1335, .1385, .1385]
NT = 54; crim = lin([128, 14, 30])
for i in range(NT):
    a = (i + .5) * 360 / NT - 180 + R0.uniform(-.9, .9); aa = abs(a); f = lambda v: np.interp(aa, A, v); y0, r0, y1, r1 = f(ty) + R0.uniform(-.0008, .0008), f(tr), f(hy) + R0.uniform(-.0025, .002), f(hr); s, c = np.sin(np.radians(a)), np.cos(np.radians(a)); rad = np.array([s, 0, c]); tan = np.array([c, 0, -s]); O = np.array([0, 0, CZ])
    top = O + rad * (r0 - .002) + [0, y0 + .0075, 0]; bot = O + rad * r1 + [0, y1, 0]; dr = bot - top; ln = np.linalg.norm(dr); ax = dr / ln; nr = np.cross(tan, ax); nr *= np.sign(nr @ rad); tl = .0155 + R0.uniform(-.001, .001)
    # gold tube, hammered sheet rolled by hand
    K = 12; th = np.linspace(0, 2 * np.pi, K, endpoint=False); rw = [(.0, .0019), (.0006, .0030), (.0016, .0032), (.0150, .0034), (.0160, .0032), (.0155, .0022)]; rows, nn = [], []
    for t_, r_ in rw: t_ = t_ / .0155 * tl; r_ = r_ * (1 + .05 * np.sin(2 * th + i)); rows.append(top + ax * t_ + np.outer(np.cos(th) * r_, tan) + np.outer(np.sin(th) * r_, nr)); nn.append(np.outer(np.cos(th), tan) + np.outer(np.sin(th), nr))
    p = np.vstack(rows); t = orient(p, quad(len(rw), K), np.repeat(top + np.outer([q[0] for q in rw], ax), K, 0)); put(p, t, vnormals(p, t), lin([196, 142, 52]) * R0.uniform(.8, 1.1), (.33, 1), (0, 0), head, 1)
    # yarns: bound at the tube, swelling over the tie, hanging free
    NY = 20; lay = [(u, v) for u in np.linspace(-1, 1, 8) for v in (1., .35, -.4)]; R0.shuffle(lay)
    for (u, v) in lay[:NY]:
        u += R0.uniform(-.14, .14); v += R0.uniform(-.2, .2); wd = .0077 * (r1 / .13); L = ln - tl + R0.uniform(-.006, .003); S = 5; cen = []
        for j in range(S):
            q = j / (S - 1); sp = .28 + .72 * q ** .75; bulge = np.sin(min(q * 1.9, 1) * np.pi) * .0009; cen.append(top + ax * (tl - .0015 + L * q) + tan * (u * wd * sp + R0.uniform(-.0006, .0006) * q) + nr * (v * (.0020 + .0012 * q) + bulge) + np.array([0, -.0012, 0]) * q * q)
        cen = np.array(cen); rr = .00105 * np.array([.8, 1, 1, .95, .55]); dirs = [tan * .9, -tan * .45 + nr * .85, -tan * .45 - nr * .85]; p = np.concatenate([[cen[j] + d * rr[j] for d in dirs] for j in range(S)]); t = orient(p, quad(S, 3), np.repeat(cen, 3, 0)); q = np.repeat(np.linspace(0, 1, S), 3); tone = R0.uniform(.55, 1.25) * (.62 + .38 * np.clip(v * .5 + .6, 0, 1)); dark = .45 + .55 * ss(0, .22, q)
        nrm = vnormals(p, t) * .55 + nr * .45 * 1.0; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); put(p, t, nrm, crim * (tone * dark)[:, None] * np.array([1, .9, .95]), (.78, 0), (.8, 0), head, 1)
# ------------------------------------------------------------------ ear spools: beaten sheet over a core, concentric ridges
spool = []
for sg, cen in ((1, (.0975, 1.5290, .0360)), (-1, (-.1045, 1.5255, .0480))):
    axn = np.array([sg * .87, .10, .48]); axn /= np.linalg.norm(axn); e1 = np.cross([0, 1, 0], axn); e1 /= np.linalg.norm(e1); e2 = np.cross(axn, e1); K = 72; th = np.linspace(0, 2 * np.pi, K, endpoint=False); cen = np.array(cen); RR = .0345
    pr = []
    for r in np.linspace(0, 1, 46): w = abs(np.sin(r * np.pi * 5.0)) ** .7; h = .0030 * (1 - r * r) + .0017 * w * ss(0, .1, r) + .0016 * np.exp(-(r / .11) ** 2); pr.append((r * RR * .965, h))
    pr += [(RR * .99, .0022), (RR, .0008), (RR * .99, -.0012), (RR * .93, -.0030), (RR * .6, -.0042), (.0125, -.0050), (.0115, -.0190)]; rows = []
    for q, (r, h) in enumerate(pr): wob = 1 + .012 * np.sin(3 * th + 1) + .008 * np.sin(7 * th + q * .05); hh = h + .00035 * np.sin(5 * th + q * .9) * min(1, r / .01) + .0005 * np.sin(2 * th + 2) * r / RR; rows.append(cen + axn * hh[:, None] + np.outer(np.cos(th) * r * wob, e1) + np.outer(np.sin(th) * r * wob, e2))
    p = np.vstack(rows); ref = np.tile(cen - axn * .004, (len(p), 1)); t = orient(p, quad(len(pr), K), ref); rn = np.repeat([q[0] / RR for q in pr], K); cavv = np.repeat([abs(np.sin(min(q[0] / (RR * .965), 1) * np.pi * 5.0)) ** .5 for q in pr], K); base = lin([205, 150, 58]); put(p, t, vnormals(p, t), base * (.38 + .62 * cavv)[:, None] * (1 + .12 * noise3(p, 300, 4))[:, None], np.stack([.42 - .14 * cavv, np.ones(len(p))], 1), (0, 0), head, 2); spool.append((cen, axn))
# ------------------------------------------------------------------ arms (only their front survived the fusion with the mantle): swept circles fitted to what is there
R_, P_ = RG.frames(); skin = lin([138, 88, 61]) * .92
fit = {'L': ([(-.15, 0, .0, .050), (.05, 0, .006, .052), (.3, .004, .018, .053), (.5, .010, .026, .0555), (.7, .006, .020, .053), (.9, 0, .008, .0515)], [(0, -.003, .003, .0535), (.1, -.002, .007, .0525), (.2, -.001, .011, .0485), (.3, -.001, .015, .0455), (.4, -.001, .016, .0430), (.5, -.002, .016, .0405), (.6, -.004, .015, .0380), (.8, -.006, .010, .0360)])}
fit['R'] = ([(u, -x, y, r) for u, x, y, r in fit['L'][0]], [(0, .005, .004, .0535), (.1, .003, .007, .0525), (.2, .001, .011, .0485), (.3, 0, .014, .0455), (.4, 0, .014, .0430), (.5, .001, .013, .0405), (.6, .002, .011, .0380), (.8, .003, .008, .0360)])
for S in 'LR':
    a, e, w = [np.array(RG.J[k + S], float) for k in ('upperArm', 'foreArm', 'hand')]; cs, rs, tl = [], [], []
    for (p0, p1, F_) in ((a, e, fit[S][0]), (e, w, fit[S][1])):
        d = p1 - p0; l = np.linalg.norm(d); d /= l; x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(d, x)
        for u, cx, cy, r in F_: cs.append(p0 + d * l * u + x * cx + y * cy); rs.append(r)
    cs, rs = np.array(cs), np.array(rs); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cs, axis=0), axis=1))]; from scipy.interpolate import CubicSpline; q = np.linspace(0, s[-1], 44); cs = CubicSpline(s, cs)(q); rs = CubicSpline(s, rs)(q); tn = np.gradient(cs, axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); K = 30; th = np.linspace(0, 2 * np.pi, K, endpoint=False); rows, prev = [], np.cross(tn[0], [0, 0, 1.])
    for i in range(44): x = prev - tn[i] * (prev @ tn[i]); x /= np.linalg.norm(x); prev = x; y = np.cross(tn[i], x); rows.append(cs[i] + np.outer(np.cos(th) * rs[i], x) + np.outer(np.sin(th) * rs[i], y))
    p = np.vstack(rows); ref = np.repeat(cs, K, 0); t = orient(p, quad(44, K), ref); X = np.zeros((len(p), 8)); X[:, 2 if S == 'L' else 3] = 1; wt = RG.weights(p, X, R_, P_); nb = smoother(t, len(p))
    for _ in range(6): wt = .5 * wt + .5 * (nb @ wt)
    m = .5 + .5 * noise3(p, 35, 7); put(p, t, vnormals(p, t), skin * (.93 + .14 * m)[:, None], (.52, 0), (0, 1), wt, 3)
    i0 = int(np.searchsorted(q, s[-1] - .255 * .55)); k = (np.arange(44) >= i0 - 1); idx = np.nonzero(np.repeat(k, K))[0]; p2 = ref[idx] + (p[idx] - ref[idx]) * 1.045; t2 = quad(k.sum(), K); t2 = orient(p2, t2, ref[idx]); put(p2, t2, vnormals(p2, t2), lin([150, 104, 40]), (.45, 1), (0, 0), wt[idx], 4)
P, N, T, C, RM, MA, W, TAG = [np.concatenate(x) for x in (P, N, T, C, RM, MA, W, TAG)]; np.savez(TMP + 'regalia.npz', V=P, N=N, F=T, C=C, RM=RM, MA=MA, W=W.astype(np.float32), tag=TAG, spool=np.array([np.r_[c, a] for c, a in spool])); print('regalia', len(P), len(T))
