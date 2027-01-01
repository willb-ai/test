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
NT = 54; crim = lin([122, 12, 26])
for i in range(NT):
    a = (i + .5) * 360 / NT - 180 + R0.uniform(-.9, .9); aa = abs(a); f = lambda v: np.interp(aa, A, v); y0, r0, y1, r1 = f(ty) + R0.uniform(-.0008, .0008), f(tr), f(hy) + R0.uniform(-.0025, .002), f(hr); s, c = np.sin(np.radians(a)), np.cos(np.radians(a)); rad = np.array([s, 0, c]); tan = np.array([c, 0, -s]); O = np.array([0, 0, CZ])
    top = O + rad * (r0 - .002) + [0, y0 + .0075, 0]; bot = O + rad * r1 + [0, y1, 0]; dr = bot - top; ln = np.linalg.norm(dr); ax = dr / ln; nr = np.cross(tan, ax); nr *= np.sign(nr @ rad); tl = .0155 + R0.uniform(-.001, .001)
    # gold tube, hammered sheet rolled by hand
    K = 12; th = np.linspace(0, 2 * np.pi, K, endpoint=False); rw = [(.0, .0019), (.0006, .0030), (.0016, .0032), (.0150, .0034), (.0160, .0032), (.0155, .0022)]; rows, nn = [], []
    for t_, r_ in rw: t_ = t_ / .0155 * tl; r_ = r_ * (1 + .05 * np.sin(2 * th + i)); rows.append(top + ax * t_ + np.outer(np.cos(th) * r_, tan) + np.outer(np.sin(th) * r_, nr)); nn.append(np.outer(np.cos(th), tan) + np.outer(np.sin(th), nr))
    p = np.vstack(rows); t = orient(p, quad(len(rw), K), np.repeat(top + np.outer([q[0] for q in rw], ax), K, 0)); put(p, t, vnormals(p, t), lin([188, 156, 102]) * R0.uniform(.8, 1.1), (.33, 1), (0, 0), head, 1)
    # yarns: bound at the tube, swelling over the tie, hanging free
    NY = 26; lay = [(u, v) for u in np.linspace(-1, 1, 9) for v in (1., .35, -.4)]; R0.shuffle(lay)
    for (u, v) in lay[:NY]:
        u += R0.uniform(-.14, .14); v += R0.uniform(-.2, .2); wd = .0077 * (r1 / .13); L = ln - tl + R0.uniform(-.006, .003); S = 4; cen = []; wv_ = R0.uniform(-1, 1, 2)
        for j in range(S):
            q = j / (S - 1); sp = .28 + .72 * q ** .75; bulge = np.sin(min(q * 1.9, 1) * np.pi) * .0009; cen.append(top + ax * (tl - .0015 + L * q) + tan * (u * wd * sp + .0009 * wv_[0] * np.sin(q * 5 + wv_[1] * 3) + R0.uniform(-.0006, .0006) * q) + nr * (v * (.0020 + .0012 * q) + bulge) + np.array([0, -.0012, 0]) * q * q)
        cen = np.array(cen); rr = .00082 * np.array([.8, 1, 1, .6]); dirs = [tan * .9, -tan * .45 + nr * .85, -tan * .45 - nr * .85]; p = np.concatenate([[cen[j] + d * rr[j] for d in dirs] for j in range(S)]); t = orient(p, quad(S, 3), np.repeat(cen, 3, 0)); q = np.repeat(np.linspace(0, 1, S), 3); tone = R0.uniform(.55, 1.25) * (.62 + .38 * np.clip(v * .5 + .6, 0, 1)); dark = .45 + .55 * ss(0, .22, q)
        nrm = vnormals(p, t) * .55 + nr * .45 * 1.0; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); put(p, t, nrm, crim * (tone * dark)[:, None] * np.array([1, .9, .95]), (.97, 0), (.9, 0), head, 1)
# dark backing behind the yarns, closed under the brow
K = 72; aa = np.linspace(-180, 180, K, endpoint=False); f = lambda v: np.interp(np.abs(aa), A, v); d3 = np.stack([np.sin(np.radians(aa)), 0 * aa, np.cos(np.radians(aa))], 1); rows = []
for t in np.linspace(0, 1, 6): rr = f(tr) - .006 + (f(hr) - .0045 - f(tr) + .006) * t; yy = f(ty) + .009 + (f(hy) + .007 - f(ty) - .009) * t; rows.append(d3 * rr[:, None] + np.stack([0 * aa, yy, 0 * aa + CZ], 1))
rr = f(hr) - .020; rows.append(d3 * rr[:, None] + np.stack([0 * aa, f(hy) + .020, 0 * aa + CZ], 1)); rr = f(tr) - .022; rows.append(d3 * rr[:, None] + np.stack([0 * aa, f(ty) - .004, 0 * aa + CZ], 1)); p = np.vstack(rows); t = orient(p[:K * 6], quad(6, K), np.tile([0, 1.65, CZ], (K * 6, 1))); t2 = quad(3, K) + K * 5; t = np.concatenate([t, t2, t2[:, ::-1]]); nn = np.tile(d3, (8, 1)); put(p, t, nn, crim * .16, (.95, 0), (.3, 0), head, 1)
# ------------------------------------------------------------------ ear spools: beaten sheet over a core, concentric ridges
spool = []
for sg, cen in ((1, (.0975, 1.5290, .0360)), (-1, (-.1045, 1.5255, .0480))):
    axn = np.array([sg * .87, .10, .48]); axn /= np.linalg.norm(axn); e1 = np.cross([0, 1, 0], axn); e1 /= np.linalg.norm(e1); e2 = np.cross(axn, e1); K = 56; th = np.linspace(0, 2 * np.pi, K, endpoint=False); cen = np.array(cen); RR = .0345
    pr = []
    for r in np.linspace(0, 1, 34): w = abs(np.sin(r * np.pi * 5.0)) ** .7; h = .0030 * (1 - r * r) + .0017 * w * ss(0, .1, r) + .0016 * np.exp(-(r / .11) ** 2); pr.append((r * RR * .965, h))
    pr += [(RR * .99, .0022), (RR, .0008), (RR * .99, -.0012), (RR * .93, -.0030), (RR * .6, -.0042), (.0125, -.0050), (.0115, -.0190)]; rows = []
    for q, (r, h) in enumerate(pr): wob = 1 + .012 * np.sin(3 * th + 1) + .008 * np.sin(7 * th + q * .05); hh = h + .00035 * np.sin(5 * th + q * .9) * min(1, r / .01) + .0005 * np.sin(2 * th + 2) * r / RR; rows.append(cen + axn * hh[:, None] + np.outer(np.cos(th) * r * wob, e1) + np.outer(np.sin(th) * r * wob, e2))
    p = np.vstack(rows); ref = np.tile(cen - axn * .004, (len(p), 1)); t = orient(p, quad(len(pr), K), ref); rn = np.repeat([q[0] / RR for q in pr], K); cavv = np.repeat([abs(np.sin(min(q[0] / (RR * .965), 1) * np.pi * 5.0)) ** .5 for q in pr], K); base = lin([188, 156, 102]); put(p, t, vnormals(p, t), base * (.38 + .62 * cavv)[:, None] * (1 + .12 * noise3(p, 300, 4))[:, None], np.stack([.46 - .12 * cavv, np.ones(len(p))], 1), (0, 0), head, 2); spool.append((cen, axn))
# ------------------------------------------------------------------ arms (only their front survived the fusion with the mantle): swept circles fitted to what is there
R_, P_ = RG.frames(); skin = lin([138, 84, 56]) * .74
fit = {'L': ([(.16, .004, .016, .044), (.22, .004, .018, .050), (.3, .004, .018, .053), (.5, .010, .026, .0555), (.7, .006, .020, .053), (.9, 0, .008, .0515)], [(0, -.003, .003, .0535), (.1, -.002, .007, .0525), (.2, -.001, .011, .0485), (.3, -.001, .015, .0455), (.4, -.001, .016, .0430), (.5, -.002, .016, .0405), (.6, -.004, .015, .0380), (.8, -.006, .010, .0360)])}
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
    wt[:] = wt; m = .5 + .5 * noise3(p, 35, 7); put(p, t, vnormals(p, t), skin * (.93 + .14 * m)[:, None], (.52, 0), (0, 1), wt, 3)
    sl = np.nonzero(np.repeat(np.arange(44) < 15, K))[0]; rw_ = np.repeat(np.arange(15), K); ang_ = np.tile(th, 15); fl = .0075 + .0065 * (rw_ / 14) ** 1.5 + .0018 * np.sin(ang_ * 5 + 1) * rw_ / 14; d_ = p[sl] - ref[sl]; d_ /= np.linalg.norm(d_, axis=1, keepdims=True); p3 = p[sl] + d_ * fl[:, None]; inner = p[sl][-K:] + d_[-K:] * .002; p3 = np.vstack([p3, inner]); t3 = quad(16, K); t3 = orient(p3[:-K], t3[(t3 < 15 * K).all(1)], ref[sl]); t4 = quad(16, K); t4 = t4[(t4 >= 15 * K).any(1)]; t3 = np.concatenate([t3, t4, t4[:, ::-1]]); cl_ = np.tile(lin([74, 21, 29]) * 1.0, (16 * K, 1)); cl_[14 * K:15 * K] = lin([128, 92, 46]); cl_[15 * K:] *= .3; put(p3, t3, vnormals(p3, t3[:len(t3) - len(t4)]), cl_, (.8, 0), (.55, 0), np.vstack([wt[sl], wt[sl][-K:]]), 7)
    i0 = int(np.searchsorted(q, s[-1] - .255 * .55)); k = (np.arange(44) >= i0 - 1); idx = np.nonzero(np.repeat(k, K))[0]; p2 = ref[idx] + (p[idx] - ref[idx]) * 1.045; t2 = quad(k.sum(), K); t2 = orient(p2, t2, ref[idx]); put(p2, t2, vnormals(p2, t2), lin([150, 116, 64]), (.45, 1), (0, 0), wt[idx], 4)
# ------------------------------------------------------------------ source head as radius over angle and height
z = np.load(TMP + 'rig.npz'); hv = z['V'][(z['own'] == 5)]; ha = np.degrees(np.arctan2(hv[:, 0], hv[:, 2] - CZ)); hrr = np.hypot(hv[:, 0], hv[:, 2] - CZ); from scipy.interpolate import RegularGridInterpolator as RGI; from scipy.ndimage import gaussian_filter as GF
ga, gy = np.arange(-180, 181, 6), np.arange(1.44, 1.745, .010); gr = np.zeros((len(ga), len(gy)))
for i, a in enumerate(ga):
    for j, y in enumerate(gy): m = (np.abs((ha - a + 180) % 360 - 180) < 7) & (np.abs(hv[:, 1] - y) < .008); gr[i, j] = np.percentile(hrr[m], 88) if m.sum() > 3 else np.nan
for i in range(len(ga)): r_ = gr[i]; ok = ~np.isnan(r_); gr[i] = np.interp(gy, gy[ok], r_[ok])
gr = GF(gr, (.8, .6), mode=('wrap', 'nearest')); hull = RGI((ga, gy), gr, bounds_error=False, fill_value=None)
# llautu: a long many-coloured braid wound round the head, five turns
cols = [lin([30, 24, 24]), lin([96, 20, 30]), lin([112, 76, 36]), lin([34, 38, 58]), lin([24, 19, 20])]; M_ = 132; aa = np.linspace(-180, 180, M_, endpoint=False); pa = np.radians(aa); rd = np.stack([np.sin(pa), 0 * pa, np.cos(pa)], 1)
for row in range(5):
    yy = np.interp(np.abs(aa), A, ty) + .0108 + row * .0046 + .0009 * np.sin(pa * 3 + row * 1.7); rb = np.minimum(hull(np.stack([aa, yy], 1)), np.interp(np.abs(aa), A, tr) + .010 - row * .0035) + .0022
    for st in range(3):   # three plies, each turning round the cord
        ph = pa * 24 + st * 2.0944 + row; cen = rd * (rb + np.cos(ph) * .0013)[:, None] + np.stack([0 * yy, yy + np.sin(ph) * .0014, 0 * yy + CZ], 1); tg = np.roll(cen, -1, 0) - np.roll(cen, 1, 0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); u1 = np.cross(tg, rd); u1 /= np.linalg.norm(u1, axis=1, keepdims=True); u2 = np.cross(u1, tg); K = 4; rows = [cen + .00178 * (np.cos(t) * u1 + np.sin(t) * u2) for t in np.linspace(0, 2 * np.pi, K, endpoint=False)]; p = np.stack(rows, 1).reshape(-1, 3); p = np.concatenate([p, p[:K]]); ref = np.repeat(np.concatenate([cen, cen[:1]]), K, 0); t = orient(p, quad(M_ + 1, K), ref); n_ = p - ref; n_ /= np.linalg.norm(n_, axis=1, keepdims=True); col = cols[(row + (st == 1) * 2) % 5]; put(p, t, n_, col * (.55 + .5 * np.clip((n_ * np.concatenate([rd, rd[:1]]).repeat(K, 0)).sum(1), -.6, 1))[:, None], (.75, 0), (.6, 0), head, 1)
# hair: loose locks over the sculpted mass, cut at the jaw, uneven
for i in range(620):
    a = R0.uniform(62, 298); a = (a + 180) % 360 - 180; yt = np.interp(abs(a), A, ty) - .010; yb = 1.487 + .012 * np.sin(a * .09) + R0.normal(0, .007) - .006 * (abs(a) > 120); yb = max(yb, 1.462); S = 6; ys_ = np.linspace(yt, yb, S); da = R0.uniform(-3.5, 3.5); an = a + da * np.linspace(0, 1, S) ** 1.5; rr = hull(np.stack([(an + 180) % 360 - 180, ys_], 1)) + R0.uniform(-.0015, .0035) + .004 * np.linspace(0, 1, S) ** 2 * R0.uniform(-.3, 1); pa_ = np.radians(an); cen = np.stack([np.sin(pa_) * rr, ys_, np.cos(pa_) * rr + CZ], 1); tg = np.stack([np.cos(pa_), 0 * pa_, -np.sin(pa_)], 1); ou = np.stack([np.sin(pa_), 0 * pa_, np.cos(pa_)], 1)
    if min(np.linalg.norm(cen[:, None] - np.array(s_[0])[None, None], axis=2).min() for s_ in spool) < .036: continue
    wd = R0.uniform(.0010, .0022) * np.array([1, 1.1, 1.1, 1, .8, .15]); p = np.stack([cen - tg * wd[:, None], cen + ou * .0007, cen + tg * wd[:, None]], 1).reshape(-1, 3); t = orient(p, quad(S, 3, False), np.repeat(cen - ou * .01, 3, 0)); nn = np.stack([ou - tg * .7, ou, ou + tg * .7], 1).reshape(-1, 3); nn /= np.linalg.norm(nn, axis=1, keepdims=True); put(p, t, nn, lin([26, 21, 22]) * R0.uniform(.5, 1.5), (.46, 0), (.25, 0), head, 5)
# the cloth behind the disc, fitted to the tunic round it
zv, zf = z['V'], z['F']; rr_ = np.hypot(zv[:, 0], zv[:, 1] - 1.262); m = (z['own'] == 1) & (rr_ > .075) & (rr_ < .15) & (zv[:, 2] > .07) & (z['N'][:, 2] > .3); x_, y_ = zv[m, 0], zv[m, 1] - 1.262; qb = lambda x, y: np.stack([1 + 0 * x, x, y, x * x, x * y, y * y, x ** 2 * y, y ** 3, x ** 4], 1); cf = np.linalg.lstsq(qb(x_, y_), zv[m, 2], rcond=None)[0]; tr_ = __import__('scipy.spatial', fromlist=['x']).cKDTree(np.stack([x_, y_], 1)); zm = zv[m, 2]; K = 72; th = np.linspace(0, 2 * np.pi, K, endpoint=False); rows = []
for r in np.linspace(.001, .118, 17):
    x, y = r * np.cos(th), r * np.sin(th); zq = qb(x, y) @ cf; dd, ii = tr_.query(np.stack([x, y], 1), k=8); loc = np.median(zm[ii], 1); loc = GF(loc, 2, mode='wrap'); t = ss(.080, .108, r); rows.append(np.stack([x, y + 1.262, zq * (1 - t) + loc * t + .0022 * (1 - t) - .0045 * ss(.104, .118, r)], 1))
p = np.vstack(rows); t = orient(p, quad(17, K), p - [0, 0, .1]); Xw = np.zeros((len(p), 8)); Xw[:, 1] = 1; put(p, t, vnormals(p, t), lin([74, 21, 29]) * .74, (.8, 0), (.5, 0), RG.weights(p, Xw, R_, P_), 7)
# breast disc: one beaten sheet with a rolled edge
chest = np.zeros(len(BONES)); chest[BI['chest']] = 1; axn = np.array([0, .3, .95]); axn /= np.linalg.norm(axn); e1 = np.array([1., 0, 0]); e2 = np.cross(axn, e1); cen = np.array([.001, 1.262, .1735]); K = 80; th = np.linspace(0, 2 * np.pi, K, endpoint=False); RR = .0635; pr = [(r * RR * .95, .0050 * (1 - r * r)) for r in np.linspace(0, 1, 26)] + [(RR * .965, .0012), (RR * .985, .0022), (RR, .0014), (RR, -.0006), (RR * .98, -.0016), (RR * .5, -.002)]; rows = []
for r, h in pr: wob = 1 + .006 * np.sin(2 * th + .6) + .004 * np.sin(5 * th); q = cen + np.outer(np.cos(th) * r * wob, e1) + np.outer(np.sin(th) * r * wob, e2); dent = (noise3(q, 95, 21) * .0011 + noise3(q, 190, 22) * .0005) * min(1, (RR - r) / .01 + .15) * (h > -.001); rows.append(q + axn * (h + dent)[:, None])
p = np.vstack(rows); t = orient(p, quad(len(pr), K), np.tile(cen - axn * .01, (len(p), 1))); pt = .5 + .5 * noise3(p, 40, 23); rn = np.repeat([q[0] / RR for q in pr], K); put(p, t, vnormals(p, t), lin([188, 156, 102]) * (1.05 - .45 * pt * (.4 + .6 * rn ** 3))[:, None], np.stack([.34 + .16 * pt, np.ones(len(p))], 1), (0, 0), chest, 6)
# a plain dark headband for the last morning, shown only when the fringe is off (tag .5)
fv, ft = np.vstack(P), np.concatenate([np.ravel(x) for x in TAG]); p1 = fv[ft == 1]; K = 120; th = np.linspace(-np.pi, np.pi, K, endpoint=False); pa = np.arctan2(p1[:, 0], p1[:, 2] - .026); pr_ = np.hypot(p1[:, 0], p1[:, 2] - .026); lo, hi, rm_ = [], [], []
for a in th: m = np.abs((pa - a + np.pi) % (2 * np.pi) - np.pi) < .14; lo.append(np.percentile(p1[m, 1], 4)); hi.append(np.percentile(p1[m, 1], 99)); rm_.append(np.median(pr_[m]))
lo, hi, rm_ = [GF(np.array(x), 3, mode='wrap') for x in (lo, hi, rm_)]; rows = []
for k, u in enumerate(np.linspace(-.04, 1.0, 34)):
    un = u.clip(0, 1); lo_ = lo - .011 * ss(1.2, .6, np.abs(th)) - .002; y = lo_ + (hi - lo_) * u; rr = rm_ + .007 - .006 * un ** 2 + .0016 * np.abs(np.sin(un * 9.4 + .5 * np.sin(th * 2))) - (.012 if k == 0 else .022 if k == 33 else 0) + .0008 * np.sin(5 * th + 9 * u); rows.append(np.stack([rr * np.sin(th), y, .026 + rr * np.cos(th)], 1))
p = np.vstack(rows); t = orient(p, quad(34, K), p - [0, 1.64, .026]); hw = np.zeros(len(BONES)); hw[BI['head']] = 1; put(p, t, vnormals(p, t), lin([34, 24, 20]) * (1 + .25 * noise3(p, 60, 31))[:, None], (.85, 0), (.4, 0), hw, .5)
P, N, T, C, RM, MA, W, TAG = [np.concatenate(x) for x in (P, N, T, C, RM, MA, W, TAG)]; np.savez(TMP + 'regalia.npz', V=P, N=N, F=T, C=C, RM=RM, MA=MA, W=W.astype(np.float32), tag=TAG, spool=np.array([np.r_[c, a] for c, a in spool])); print('regalia', len(P), len(T))
