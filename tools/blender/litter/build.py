"""The royal litter of Cajamarca: timber, sheet metal, cloth, and every feather on it. Model + occlusion bake.
   <blender python> tools/blender/litter/build.py [form=hood] [out=game/assets/litter/litter.bin]
   Game space: +Z is the way it travels, y up, ground at 0, metres. Fixed by the game: deck 1.65, seat (0, 2.12, -.31), poles 1.42 at x +-1.05, bearers at x +-1.05 and +-2.3.
   File: u32 header length, JSON, then for every mesh (lod 0..2; metal wood cloth shell) and the feather list quantised arrays (see pack())."""
import sys, os, json, struct, numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__)); from textures import REG
A = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a); FORM = A.get('form', 'horns'); OUT = A.get('out', os.path.join(os.path.dirname(__file__), '../../../game/assets/litter/litter.bin'))
R = np.random.default_rng(1532); V = lambda *a: np.array(a, float); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
GOLD, GOLD2, SILV, SILV2 = V(1.0, .60, .185), V(.88, .49, .13), V(.56, .53, .47), V(.34, .31, .28)
WOOD, WOOD2, CORD, CORD2 = lin('#2c1b12'), lin('#3c2617'), lin('#8a7350'), lin('#5d1512')
RED, RED2, BLACK, BLUE, YEL = lin('#9c110e'), lin('#620910'), lin('#17131a'), lin('#123a86'), lin('#d99a1c')
DECK, ZM = 1.65, -1.25

# ---------------------------------------------------------------- mesh kit
class Kit:
    def __init__(s, q): s.q = q; s.g = {k: dict(p=[], n=[], t=[], c=[], i=[], k=0) for k in ('metal', 'wood', 'cloth', 'shell')}
    def add(s, g, P, N, T, C, I):
        d = s.g[g]; n = len(P); d['p'].append(P); d['n'].append(N); d['t'].append(T); d['c'].append(np.broadcast_to(C, (n, 3)).copy()); d['i'].append(np.asarray(I).reshape(-1, 3) + d['k']); d['k'] += n
    def grid(s, g, P, T, C, flip=False, N=None):
        nv, nu = P.shape[:2]
        if N is None: du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = unit(np.cross(du, dv)) * (-1 if flip else 1)
        i = np.arange(nv * nu).reshape(nv, nu); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); I = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); I = I[:, ::-1] if flip else I
        s.add(g, P.reshape(-1, 3), N.reshape(-1, 3), np.asarray(T).reshape(-1, 2), C.reshape(-1, 3) if np.ndim(C) == 3 else C, I)
    def plate(s, reg, a, b, c, d, col=GOLD, lift=.004, buckle=.008, step=.075, crop=None, lip=.007):
        """a sheet of metal nailed over the quad a b c d (counter-clockwise seen from outside)"""
        a, b, c, d = (np.asarray(v, float) for v in (a, b, c, d)); W, H = np.linalg.norm(b - a), np.linalg.norm(d - a); n = unit(np.cross(b - a, d - a)); st = [step, .24, 9][s.q]; nu, nv = max(1, round(W / st)), max(1, round(H / st)); nu, nv = min(nu, 28), min(nv, 28)
        v, u = np.meshgrid(np.linspace(0, 1, nv + 1), np.linspace(0, 1, nu + 1), indexing='ij'); u3, v3 = u[..., None], v[..., None]; P = (a * (1 - u3) + b * u3) * (1 - v3) + (d * (1 - u3) + c * u3) * v3
        r = R.uniform(0, 6.28, 8); k = np.sin(u * W * 9 + r[0] + np.sin(v * H * 7 + r[1])) + .7 * np.sin(v * H * 12 + r[2] + u * W * 5) + .5 * np.sin(u * W * 21 + v * H * 17 + r[3]); pin = np.minimum(1, 7 * np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) + .25)
        ti = R.uniform(0, .012, 4) * min(1, max(W, H) * 3) * (buckle > .0025); P = P + n * ((ti[0] * (1 - u) + ti[1] * u) * (1 - v) + (ti[2] * (1 - u) + ti[3] * u) * v)[..., None] + n * (lift + buckle * (.5 * k + 1.1) * pin * min(1, max(W, H) * 2.2))[..., None]; x, y, w, h = REG[reg]; f = R.random(2) > .5
        if crop: x, y, w, h = x + crop[0] * w, y + crop[1] * h, crop[2] * w, crop[3] * h
        m = 2; U = np.where(f[0], 1 - u, u); VV = np.where(f[1] and reg not in ('lintel',), 1 - v, v); T = np.stack([(x + m + U * (w - 2 * m)) / 2048, 1 - (y + h - m - VV * (h - 2 * m)) / 2048], -1); C = col * R.uniform(.90, 1.06) * V(1, R.uniform(.96, 1.03), R.uniform(.9, 1.1)); s.grid('metal', P, T, C)
        if s.q < 2 and lip:  # the edge has thickness and is hammered over
            for e in (P[0], P[:, -1], P[-1, ::-1], P[::-1, 0]): s.grid('metal', np.stack([e - n * lip * 1.5, e]), np.tile(V(.25, .25), (2, len(e), 1)) + np.stack([np.zeros((2, len(e))), np.linspace(0, .2, len(e))[None].repeat(2, 0)], -1), C * .8)
    def box(s, g, c, size, col, bev=.012, seg=1, axis=0, T=V(.35, .35), rot=None):
        """chamfered timber. seg: cuts along axis, for occlusion"""
        h = np.asarray(size, float) / 2; b = min(bev, h.min() * .6); c = np.asarray(c, float); Mx = np.eye(3) if rot is None else rot
        for ax in range(3):
            i, j = (ax + 1) % 3, (ax + 2) % 3
            for sg in (-1, 1):
                nu, nv = (seg if i == axis else 1), (seg if j == axis else 1); v, u = np.meshgrid(np.linspace(-1, 1, nv + 1), np.linspace(-1, 1, nu + 1), indexing='ij'); P = np.zeros(u.shape + (3,)); P[..., i] = u * (h[i] - b); P[..., j] = v * (h[j] - b); P[..., ax] = sg * h[ax]; s.grid(g, c + P @ Mx.T, np.tile(T, u.shape + (1,)) + np.stack([u, v], -1) * .08, col, flip=sg < 0)
        if s.q == 2: return
        for ax in range(3):  # twelve chamfers
            i, j = (ax + 1) % 3, (ax + 2) % 3; n = seg if ax == axis else 1
            for si in (-1, 1):
                for sj in (-1, 1):
                    t = np.linspace(-1, 1, n + 1); P = np.zeros((2, n + 1, 3)); P[:, :, ax] = t * (h[ax] - b); P[0, :, i], P[0, :, j] = si * h[i], sj * (h[j] - b); P[1, :, i], P[1, :, j] = si * (h[i] - b), sj * h[j]; N = np.zeros_like(P); N[..., i], N[..., j] = si * .707, sj * .707; s.grid(g, c + P @ Mx.T, np.tile(T, (2, n + 1, 1)), col * 1.35 if g == 'wood' else col, flip=si * sj < 0, N=N @ Mx.T)
    def tube(s, g, pts, rad, col, sides=12, cap=True, T=None, closed=False, rough=0):
        pts = np.asarray(pts, float); n = len(pts); rad = np.broadcast_to(rad, n); d = unit(np.roll(pts, -1, 0) - np.roll(pts, 1, 0)) if closed else unit(np.gradient(pts, axis=0)); up = V(0, 1, 0) if abs(d[0][1]) < .9 else V(1, 0, 0); sides = [sides, max(4, sides // 2), 4][s.q]
        if closed: pts, d, rad = np.vstack([pts, pts[:1]]), np.vstack([d, d[:1]]), np.append(rad, rad[0]); n += 1
        x = unit(np.cross(d, up)); y = np.cross(x, d) if not closed else None
        if closed: nn = unit(np.cross(d[0], d[n // 4])); y = np.tile(nn, (n, 1)); x = unit(np.cross(y, d))
        a = np.linspace(0, 2 * np.pi, sides + 1); ca, sa = np.cos(a)[None, :, None], np.sin(a)[None, :, None]; N = x[:, None] * ca + y[:, None] * sa; rr = rad[:, None, None] * (1 + rough * np.sin(a * 3 + pts[:, 2:3] * 5)[..., None] + rough * .6 * np.sin(a * 2 - pts[:, 2:3] * 9 + 1)[..., None]) if rough else rad[:, None, None]; P = pts[:, None] + N * rr
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; tt = np.stack([np.tile(a / 6.283, (n, 1)), np.tile(L[:, None], (1, sides + 1))], -1); tt = T(tt) if T else tt
        fl = np.dot(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]), N[0, 0]) < 0; s.grid(g, P, tt, np.repeat(np.asarray(col)[:, None], sides + 1, 1) if np.ndim(col) == 2 else col, flip=fl, N=N)
        if cap and not closed:
            for e, sg in ((0, -1), (-1, 1)):
                Q = np.vstack([pts[e:e + 1] if e == 0 else pts[-1:], P[e, :-1]]); I = [[0, 1 + k, 1 + (k + 1) % sides] for k in range(sides)]; n_ = d[e] * sg; w = np.dot(np.cross(Q[1] - Q[0], Q[2] - Q[0]), n_); s.add(g, Q, np.tile(n_, (len(Q), 1)), np.tile(V(.3, .3), (len(Q), 1)) + (Q - Q[0])[:, :2] * .3, np.asarray(col)[e] if np.ndim(col) == 2 else col, I if w > 0 else [t[::-1] for t in I])

# ---------------------------------------------------------------- the feather mass: outline, right half, from the foot to the middle of the top
OUTL = dict(
    hood=[(1.30, 1.72), (1.52, 2.6), (1.95, 3.9), (2.22, 4.9), (2.26, 5.45), (2.08, 5.95), (1.6, 6.2), (0, 6.32)],
    slab=[(1.86, 1.72), (1.50, 6.35), (0, 6.35)],
    horns=[(1.32, 1.72), (1.50, 3.3), (1.92, 5.2), (2.50, 7.34), (2.36, 7.30), (1.86, 6.66), (1.22, 5.98), (1.05, 5.90), (0, 5.88)],
    pylon=[(1.36, 1.72), (2.22, 7.18), (2.16, 7.26), (1.62, 7.30), (1.54, 7.24), (1.14, 5.96), (1.06, 5.90), (0, 5.90)],
    tower=[(1.50, 1.72), (1.36, 4.55), (1.37, 4.56), (1.14, 4.57), (1.07, 5.45), (1.08, 5.46), (.84, 5.47), (.78, 6.35), (.79, 6.36), (.52, 6.37), (.48, 7.1), (0, 7.1)])[FORM]
OUTL = np.array(OUTL, float); HX, HY = .95, 5.28  # the hole behind the door
def resample(P, st): s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.linspace(0, s[-1], max(2, int(s[-1] / st))); return np.stack([np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])], 1)
def smooth(P, n=2):
    for _ in range(n): Q = [P[0]]; [Q.extend([a * .75 + b * .25, a * .25 + b * .75]) for a, b in zip(P[:-1], P[1:])]; Q.append(P[-1]); P = np.array(Q)
    return P
EDGE = resample(smooth(OUTL) if FORM in ('hood', 'horns') else OUTL, .02)
def span(x):
    """lowest and highest feathered point over |x|"""
    x = abs(x); k = np.nonzero((EDGE[:-1, 0] - x) * (EDGE[1:, 0] - x) <= 0)[0]
    if not len(k): return 4., 4.
    ys = []
    for i in k: a, b = EDGE[i], EDGE[i + 1]; d = b[0] - a[0]; ys += [a[1], b[1]] if abs(d) < 1e-6 else [a[1] + (b[1] - a[1]) * (x - a[0]) / d]
    return (HY if x < HX else 1.72 if x <= EDGE[0, 0] + 1e-6 else min(ys)), max(ys)
def edged(x, y): x = np.abs(np.asarray(x, float)); y = np.asarray(y, float); s = x.shape; P = np.stack([x.ravel(), y.ravel()], 1); return np.concatenate([np.sqrt(((q[:, None] - EDGE[None]) ** 2).sum(-1).min(1)) for q in np.array_split(P, max(1, len(P) // 2000))]).reshape(s)
def mid(x, y): a = np.maximum(0, np.abs(x) - .9); return ZM + .20 * a ** 1.5 + .05 * np.clip((y - 3.5) / 3, 0, 1) ** 2  # the sides come round him
def thick(d): return .012 + .135 * (1 - np.exp(-d / .22))
def front(x, y, sg=1): x, y = np.asarray(x, float), np.asarray(y, float); return mid(x, y) + sg * thick(edged(x, y))
def fnorm(x, y, sg=1): e = .01; f = lambda a, b: front(a, b, sg); dx, dy = (f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e); return unit(np.stack([-dx, -dy, np.ones_like(dx)], -1)) * sg
def hue(x, y, back=False):
    """one field of scarlet, going down into crimson as it climbs, and black at the edge"""
    t = np.clip((y - 1.9) / 4.6, 0, 1)[..., None]; c = RED * (1 - .55 * t) + RED2 * .55 * t; d = edged(x, y)[..., None]; return np.where(d < .13, BLACK, c * (1 - .45 * np.exp(-((d - .13) / .16) ** 2)))

def shell(K):
    nx, ny = [(13, 24), (10, 18), (5, 8)][K.q]; X = np.abs(EDGE[:, 0]).max()
    for sg in (1, -1):
        for x0, x1 in ((-X + .003, -HX), (-HX, HX), (HX, X - .003)):
            xs = np.linspace(x0, x1, nx + 1); sp = np.array([span(x * .9999) for x in xs]); v = np.linspace(0, 1, ny + 1)[:, None]; gx = np.tile(xs, (ny + 1, 1)); gy = sp[:, 0] * (1 - v) + sp[:, 1] * v; P = np.stack([gx, gy, front(gx, gy, sg) - sg * .006], -1)
            K.grid('shell', P, np.stack([gx / .608, gy / .64], -1), hue(gx, gy) * (1.0 if K.q else .8), flip=sg < 0, N=fnorm(gx, gy, sg))
    # the niche he sits in, and the blind one behind
    for sg, z, c in ((1, -1.365, RED2), (-1, -1.395, BLACK)):
        n = [12, 6, 2][K.q]; v, u = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(-1, 1, n + 1), indexing='ij'); y = DECK + v * 3.45; K.grid('shell', np.stack([u * (.92 - .15 * v), y, np.full_like(u, z)], -1), np.stack([u * 1.3, y / .64], -1), c, flip=sg < 0)
    if K.q == 2:  # the long feathers of the edge, as teeth
        E = resample(EDGE, .22); d = edge_dir(E)
        for s in (-1, 1):
            for i in range(len(E) - 1): a, b = E[i], E[i + 1]; m = (a + b) / 2 + (d[i] + d[i + 1]) / 2 * .40; Q = np.array([[s * p[0], p[1], mid(p[0], p[1])] for p in (a + (a - b) * .6, b + (b - a) * .6, m)]); K.add('shell', Q, np.tile(V(0, 0, 1), (3, 1)), np.array([[0, 0], [.3, 0], [.1, .5]]), BLACK, [[0, 1, 2], [0, 2, 1]])
def edge_dir(E): t = unit(np.gradient(E, axis=0)); n = np.stack([t[:, 1], -t[:, 0]], 1); n = n if n[len(n) // 3][0] > 0 else -n; return unit(n * .75 + np.array([.10, .62]))

# ---------------------------------------------------------------- the timber and the metal
def arch(K, tf):
    """a door such as the Inca cut in stone, twice recessed, in gold over timber. tf places it: local z is out of the face"""
    f0, f1, H, jw, dp = .90, .74, 3.35, .285, .26; xi = lambda y: f0 + (f1 - f0) * y / H; S = (-1, 1)
    def P(reg, *q, **k):
        w = [tf(V(*p)) for p in q]; K.plate(reg, *w, **k)
    def quad(s, *q): return q if s > 0 else [q[1], q[0], q[3], q[2]]
    n = 7; hs = np.linspace(.20, H, n + 1)
    for s in S:  # the timber under the sheets
        for (xa, za), (xb, zb) in (((.006, -.006), (jw - .006, -.006)), ((jw - .006, -.006), (jw - .006, -.42)), ((jw - .006, -.42), (.006, -.42)), ((.006, -.42), (.006, -.006))):
            Q = np.array([[tf(V(s * (xi(y) + xa), y, za)), tf(V(s * (xi(y) + xb), y, zb))] for y in (0., H + .05)]); K.grid('wood', Q, np.zeros((2, 2, 2)), WOOD, flip=s < 0)
        for i in range(n):  # face plates, each its own sheet
            y0, y1 = hs[i], hs[i + 1] + .006; a, b = xi(y0), xi(y1); sw = .058; P('jambA' if i % 2 == 0 else 'jambB', *quad(s, (s * a, y0, 0), (s * (a + jw - sw), y0, 0), (s * (b + jw - sw), y1, 0), (s * b, y1, 0)), lift=.004 + .003 * (i % 2))
        for i in range(3):  # silver along the outer edge
            y0, y1 = .2 + (H - .2) * i / 3, .2 + (H - .2) * (i + 1) / 3; a, b = xi(y0) + jw, xi(y1) + jw; sw = .058; q = quad(s, (s * (a - sw), y0, .006), (s * a, y0, .006), (s * b, y1, .006), (s * (b - sw), y1, .006)); K.plate('bandB', *[tf(V(*p)) for p in ((q[1], q[2], q[3], q[0]))], col=SILV, crop=(.3 * i, 0, .36, 1), buckle=.0015)
            P('plain', *quad(s, (s * a, y0, 0), (s * a, y0, -dp), (s * b, y1, -dp), (s * b, y1, 0)), col=GOLD2, crop=(.0, .1, .35, .9)); a, b = xi(y0), xi(y1); P('plain2', *quad(-s, (s * a, y0, 0), (s * a, y0, -dp), (s * b, y1, -dp), (s * b, y1, 0)), crop=(.1 + .2 * i, .05, .3, .9))  # reveals
            r = .085; P('plain2', *quad(s, (s * (a - r), y0, -dp + .05), (s * a, y0, -dp + .05), (s * b, y1, -dp + .05), (s * (b - r), y1, -dp + .05)), col=SILV2, crop=(.05, .05, .12, .9)); P('plain2', *quad(-s, (s * (a - r), y0, -dp + .05), (s * (a - r), y0, -dp - .17), (s * (b - r), y1, -dp - .17), (s * (b - r), y1, -dp + .05)), col=GOLD2, crop=(.5, .05, .3, .9))
        for k, (w, h, o) in enumerate(((.40, .12, .05), (.345, .105, .025))): c = tf(V(s * (f0 + jw / 2 - .005), .06 + .1125 * k, -.06)); K.box('metal', c, (w, h, .26 + o * 2), GOLD2 * (.95 + .1 * k), .012, 2)
    lh, lw = .50, f1 + jw + .07; sq = .44
    for s in S: P('sq', *quad(s, (s * (lw - sq), H, .035), (s * lw, H, .035), (s * (lw - .02), H + lh, .035), (s * (lw - sq), H + lh, .035))); P('plain', *quad(s, (s * lw, H, .035), (s * lw, H, -dp), (s * (lw - .02), H + lh, -dp), (s * (lw - .02), H + lh, .035)), col=GOLD2, crop=(0, .2, .5, .6))
    P('lintel', (-(lw - sq), H, .041), (lw - sq, H, .041), (lw - sq, H + lh, .041), (-(lw - sq), H + lh, .041), step=.065)
    P('bandB', (-lw - .01, H - .035, .052), (lw + .01, H - .035, .052), (lw + .01, H + .03, .052), (-lw - .01, H + .03, .052), col=SILV, buckle=.0015); P('bandA', (-lw - .02, H + lh - .02, .05), (lw + .02, H + lh - .02, .05), (lw + .02, H + lh + .09, .05), (-lw - .02, H + lh + .09, .05), buckle=.0015)
    P('plain', (-lw, H, -dp), (lw, H, -dp), (lw, H, .05), (-lw, H, .05), col=GOLD2, crop=(0, .3, 1, .3)); P('plain', (-lw - .02, H + lh + .09, .05), (lw + .02, H + lh + .09, .05), (lw + .02, H + lh + .09, -dp), (-lw - .02, H + lh + .09, -dp), crop=(0, .3, 1, .3))
    r = .085; P('plain2', (-f1 - .02, H - r, -dp + .05), (f1 + .02, H - r, -dp + .05), (f1 + .02, H, -dp + .05), (-f1 - .02, H, -dp + .05), col=SILV2, crop=(.1, .1, .8, .1)); P('plain2', (-f1, H - r, -dp - .17), (f1, H - r, -dp - .17), (f1, H - r, -dp + .05), (-f1, H - r, -dp + .05), col=GOLD2, crop=(.1, .4, .8, .15))

def body(K):
    q = K.q; PY = 1.42
    # four carrying poles of black chonta palm, cut blunt, the ends sheathed in silver
    for x, L, r in ((1.05, 11.0, .088), (-1.05, 11.0, .086), (2.30, 10.9, .076), (-2.30, 10.7, .078)):
        z = np.linspace(-L / 2, L / 2, [34, 12, 2][q]); sag = lambda z: .012 * np.cos(z * .55 + x) ; pts = np.stack([x + .010 * np.sin(z * .9 + x * 3), PY + sag(z) - .012, z], 1); K.tube('wood', pts, r * (1 + .03 * np.sin(z * 2.1 + x)), WOOD, 14, rough=.03 if q == 0 else 0)
        for e in (-1, 1):
            for z0, z1, c, reg in ((L / 2 - .62, L / 2 + .012, SILV, 'plain'), (L / 2 - .70, L / 2 - .60, GOLD, 'bandB'), (3.52, 3.98, GOLD, 'plain2'), (3.47, 3.55, SILV, 'bandB'), (3.95, 4.03, SILV, 'bandB')) + (((1.72, 2.5, GOLD, 'plain'), (1.66, 1.76, SILV, 'bandB'), (2.44, 2.54, SILV, 'bandB')) if abs(x) < 2 else ()):
                zz = np.linspace(e * z0, e * z1, [6, 3, 2][q]); X, Y, W, H = REG[reg]; wr = [.33, .5][reg == 'plain'] ; T = (lambda t, X=X, Y=Y, W=W, H=H, ln=z1 - z0, bd=reg[:4] == 'band': np.stack([(X + 4 + (t[..., 0] * (W - 8 if not bd else 900))) / 2048, 1 - (Y + 4 + np.clip(t[..., 1] / ln, 0, 1) * (H - 8)) / 2048], -1)); K.tube('metal', np.stack([x + .010 * np.sin(zz * .9 + x * 3), PY + sag(zz) - .012, zz], 1), r * 1.055 + (.004 if reg[:4] == 'band' else 0) + .0012 * np.sin(zz * 40), c, 18, T=T, cap=True)
    # yokes across, and the cord that holds them
    for z in (-4.4, -3.1, 3.1, 4.4):
        xs = np.linspace(-2.72, 2.72, [20, 8, 2][q]); K.tube('wood', np.stack([xs, np.full_like(xs, PY - .155) + .01 * np.cos(xs), np.full_like(xs, z)], 1), .068, WOOD2, 12, rough=.03 if q == 0 else 0)
        for s in (-1, 1): xx = s * np.linspace(2.5, 2.735, 3); K.tube('metal', np.stack([xx, np.full(3, PY - .158), np.full(3, z)], 1), .0735, SILV, 16, T=lambda t: np.stack([.02 + t[..., 0] * .4, .3 + t[..., 1] * .5], -1))
        if q < 2:
            for x in (-2.3, -1.05, 1.05, 2.3):
                for s in (-1, 1):
                    for k in range([5, 1][q]):
                        a = np.linspace(0, 2 * np.pi, [15, 7][q])[:-1]; o = (k - 2) * .020 if q == 0 else 0; ux = unit(V(1, 0, s)); nx = unit(V(1, 0, -s)); ca, sa = np.cos(a), np.sin(a); P = V(x, PY - .082, z) + ux * (ca * .116)[:, None] + V(0, 1, 0) * (sa * .163)[:, None] + nx * (o + .006 * np.sin(a * 2 + k))[:, None]; K.tube('wood', P, [.0095, .03][q], CORD2 if k == 1 else CORD * R.uniform(.8, 1.1), 4, closed=True)
    # the bed: sills, joists, boards
    for s in (-1, 1): K.box('wood', (s * 1.05, 1.545, 0), (.17, .13, 3.0), WOOD, .014, 8, 2); K.box('wood', (s * 1.185, 1.43, 0), (.07, .10, 3.0), WOOD2, .012, 8, 2); K.box('wood', (0, 1.43 if s > 2 else 1.53, s * 1.47), (2.36, .11, .10), WOOD2, .012, 8, 0)
    if q < 2:
        for z in np.linspace(-1.2, 1.2, 6): K.box('wood', (0, 1.54, z), (2.1, .10, .11), WOOD * .8, .012, 5, 0)
    n = [9, 3, 1][q]; w = 2.44 / n
    for i in range(n): K.box('wood', (-1.22 + (i + .5) * w, 1.627 + (i % 2) * .002, 0), (w - .005, .042, 3.06), WOOD2 * R.uniform(.75, 1.15), .006, 8, 2)
    # fascia: gold round the edge of the bed, a silver fillet over it
    def face(p0, p1, y0, y1, reg, n, col=GOLD, **k):
        p0, p1 = V(*p0), V(*p1)
        for i in range(n): a, b = p0 + (p1 - p0) * i / n, p0 + (p1 - p0) * (i + 1) / n; K.plate(reg, (a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1]), col, lift=.004 + .003 * (i % 2), **({**k, 'crop': (k['crop'][0] + k['crop'][2] * i, *k['crop'][1:])} if k.get('crop') else k))
    w, d = 1.255, 1.555; C4 = [((-w, d), (w, d), 3), ((w, d), (w, -d), 4), ((w, -d), (-w, -d), 3), ((-w, -d), (-w, d), 4)]
    for a, b, n in C4: face(a, b, 1.475, 1.625, 'bandA', n, crop=(.02, 0, .24, 1), buckle=.002); e = 1.012; face((a[0] * e, a[1] * e), (b[0] * e, b[1] * e), 1.612, 1.668, 'bandB', 1, SILV, buckle=.0012)
    for a, b, n in C4: f = .985; K.plate('plain', (a[0] * 1.01, 1.667, a[1] * 1.01), (b[0] * 1.01, 1.667, b[1] * 1.01), (b[0] * .95, 1.667, b[1] * .95), (a[0] * .95, 1.667, a[1] * .95), GOLD2, crop=(0, .2, 1, .1), lift=.001, buckle=.001)
    # the sides go down in three steps, as a wall does on a hill
    for s in (-1, 1):
        for i, (z0, z1, h) in enumerate(((-.93, -.40, .74), (-.40, .13, .50), (.13, .66, .26))):
            xo, xi, y0, y1 = s * 1.215, s * 1.115, DECK, DECK + h; K.box('wood', (s * 1.165, DECK + h / 2, (z0 + z1) / 2), (.092, h - .01, z1 - z0 - .004), WOOD, .01, 2, 1); reg = ('jambA', 'sq', 'bandA')[i]; pl = lambda x, sg, r=reg, **k: K.plate(r, *(((x, y0, z1), (x, y0, z0), (x, y1, z0), (x, y1, z1)) if sg > 0 else ((x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0))), **k)
            if i == 2: pl(xo, s, 'bandA', crop=(.1, 0, .125, 1)); pl(xi, -s, 'bandA', crop=(.5, 0, .125, 1))
            elif i == 1: pl(xo, s); pl(xi, -s)
            else:
                for x, sg in ((xo, s), (xi, -s)):
                    zm = (z0 + z1) / 2
                    for a, b in ((z0, zm), (zm, z1)): K.plate('jambA', *(((x, y0, b), (x, y0, a), (x, y1, a), (x, y1, b)) if sg > 0 else ((x, y0, a), (x, y0, b), (x, y1, b), (x, y1, a))))
            a, b = s * 1.105, s * 1.225; a, b = min(a, b), max(a, b); K.plate('bandB', (b, y1, z1 + .01), (b, y1, z0), (a, y1, z0), (a, y1, z1 + .01), SILV, crop=(.1 * i, 0, .13, 1), buckle=.001, lift=.006); K.plate('plain', (a, y1 - .24 - (.02 if i < 2 else 0), z1), (b, y1 - .24 - (.02 if i < 2 else 0), z1), (b, y1, z1), (a, y1, z1), GOLD2, crop=(.1, .1, .1, .2), lift=.006)
    arch(K, lambda p: V(p[0], DECK + p[1], -.90 + p[2])); arch(K, lambda p: V(-p[0], DECK + p[1], -1.64 - p[2]))
    # the low seat: a tiana, one block, a hollowed top
    K.box('wood', (0, DECK + .035, -.36), (1.0, .07, .66), WOOD, .012, 2); K.box('wood', (0, DECK + .20, -.36), (.74, .28, .44), WOOD * .8, .02, 2)
    for sg in (1, -1): y0, y1 = DECK + .075, DECK + .335; z = -.36 + sg * .225; K.plate('bandA', *(((-.37, y0, z), (.37, y0, z), (.37, y1, z), (-.37, y1, z)) if sg > 0 else ((.37, y0, z), (-.37, y0, z), (-.37, y1, z), (.37, y1, z))), crop=(.1, 0, .18, 1)); x = sg * .375; K.plate('sq', *(((x, y0, -.14), (x, y0, -.58), (x, y1, -.58), (x, y1, -.14)) if sg > 0 else ((x, y0, -.58), (x, y0, -.14), (x, y1, -.14), (x, y1, -.58))), crop=(0, .2, 1, .6))
    K.box('wood', (0, DECK + .375, -.36), (.86, .07, .56), WOOD, .02, 2)
    # cloth. Over the seat, folded twice; down the bed and over the front edge between the poles
    def drape(cx, cy, cz, hx, hz, over, n, sink=.02, uvs=(1.15, 1.0), ph=0.):
        a = np.linspace(-hx - over, hx + over, n[0]); b = np.linspace(-hz - over, hz + over, n[1]); bb, aa = np.meshgrid(b, a, indexing='ij'); ox, oz = np.maximum(0, np.abs(aa) - hx), np.maximum(0, np.abs(bb) - hz); o = np.maximum(ox, oz); rd = .03; dn = np.where(o < rd * 1.57, rd * (1 - np.cos(o / rd)), rd + o - rd * 1.57); out = np.where(o < rd * 1.57, rd * np.sin(np.minimum(o / rd, 1.57)), rd); w = .010 * np.sin(aa * 31 + ph) * np.clip(oz * 8, 0, 1) + .010 * np.sin(bb * 27 + ph) * np.clip(ox * 8, 0, 1)
        x = np.sign(aa) * (np.minimum(np.abs(aa), hx) + np.where(ox > 0, out + w, 0)); z = cz + np.sign(bb) * (np.minimum(np.abs(bb), hz) + np.where(oz > 0, out + w, 0)); y = cy - dn - sink * (1 - np.clip(np.abs(aa) / hx, 0, 1) ** 2) * (1 - np.clip(np.abs(bb) / hz, 0, 1) ** 2) + .003 * np.sin(aa * 13 + bb * 9 + ph); K.grid('cloth', np.stack([cx + x, y, z], -1)[:, ::-1], np.stack([.5 + aa / uvs[0] * .5, .03 + (hz + over - np.abs(bb) if 0 else (bb.max() - bb)) / uvs[1]], -1)[:, ::-1], V(1, 1, 1))
    nn = [(30, 20), (12, 8), (4, 4)][q]; drape(0, DECK + .455, -.36, .435, .285, .15, nn, .012, (.60, .9), 1.); drape(0, seat := 2.118, -.35, .40, .26, .035, nn, .018, (.50, .9), 2.)
    W, L0, L1, dr = .76, -.90, 1.585, .74; n = [(26, 46), (10, 14), (4, 5)][q]; t = np.linspace(0, L1 - L0 + dr, n[1]); u = np.linspace(-1, 1, n[0]); tt, uu = np.meshgrid(t, u, indexing='ij'); h = np.maximum(0, tt - (L1 - L0)); fl = np.sin(uu * 9 + .6) * .5 + np.sin(uu * 17 + 2) * .3; rd = .03; dn = np.where(h < rd * 1.57, rd * (1 - np.cos(h / rd)), rd + h - rd * 1.57); ou = np.where(h < rd * 1.57, rd * np.sin(np.minimum(h / rd, 1.57)), rd)
    z = np.where(h > 0, L1 + ou + fl * .030 * np.clip(h / .5, 0, 1) + .02 * h, L0 + tt); y = 1.676 - dn + .004 * np.sin(uu * 7 + tt * 5) * (h <= 0); end = tt.max() - tt; vv = np.where(end < .74, .004 + end / .76 * .5 / .5, 0); vv = np.where(end >= .74, .62 + .34 * np.abs(((end - .74) / .5) % 2 - 1), np.minimum(end / .76, 1)); P = np.stack([uu * W * (1 - .03 * h), y, z], -1); K.grid('cloth', P[:, ::-1], np.stack([uu * .5 + .5, vv], -1)[:, ::-1], V(1, 1, 1))

# ---------------------------------------------------------------- feathers: p quill, d direction to the tip, n the face, l, w, colour, kind 0-3 covert 4-5 macaw tail 6-7 condor, stir
class Plumes:
    def __init__(s): s.r = []
    def put(s, p, d, n, l, w, c, kind, stir, lift=.16):
        m = len(p); d = unit(d - n * (d * n).sum(-1, keepdims=True)); lift = np.broadcast_to(lift, m)[:, None] + R.normal(size=(m, 1)) * .03; D = unit(d * np.cos(lift) + n * np.sin(lift)); N = unit(n * np.cos(lift) - d * np.sin(lift)); s.r.append(np.column_stack([p, D, N, np.broadcast_to(l, m), np.broadcast_to(w, m), np.broadcast_to(c, (m, 3)), np.broadcast_to(kind, m), np.broadcast_to(stir, m)]))
def jit(c, n, a=.12): return np.clip(np.broadcast_to(c, (n, 3)) * (1 + R.normal(size=(n, 1)) * a) * (1 + R.normal(size=(n, 3)) * a * .35), 0, 1)
def mixd(c, n):
    k = R.random(n)[:, None]; c = jit(c, n, .16); red = (c[:, :1] > c[:, 2:] * 4); return np.where(red & (k < .16), c * V(1.25, 2.6, 1.3), np.where(red & (k > .86), c * .55, c)).clip(0, 1)
def plumage():
    E, F = Plumes(), Plumes(); S = (-1, 1)
    # the edge. Front to back: short scarlet, long scarlet tail feathers, black condor quills standing behind them
    for off, st, l, w, c, kinds, dz, sg, k in ((-.185, .022, .12, .036, BLUE * .55, (0, 4), .044, 1, .35), (-.10, .030, .22, .060, BLACK, (0, 4), .030, 1, .5), (-.15, .030, .40, .056, BLACK * 1.3, (4, 8), .012, 1, .9), (-.16, .040, .68, .088, BLACK, (6, 8), -.004, 1, 1.), (-.14, .038, .56, .082, BLACK, (6, 8), -.018, -1, .9), (-.10, .032, .24, .062, BLACK, (0, 4), -.035, -1, .5)):
        P = resample(EDGE, st); d = edge_dir(P); m = len(P)
        for s in S:
            p = P + d * off; z = mid(P[:, 0], P[:, 1]) + dz + R.normal(size=m) * .003; D = np.column_stack([s * d[:, 0], d[:, 1], np.full(m, .0)]) + R.normal(size=(m, 3)) * .035; E.put(np.column_stack([s * p[:, 0], p[:, 1], z]), D, np.tile(V(0, 0, sg), (m, 1)), l * R.normal(1, .05, m), w, jit(c, m), R.integers(*kinds, m), k, .03)
    # the hem of the bed
    a, b = 1.235, 1.535; per = np.array([(-a, b), (a, b), (a, -b), (-a, -b), (-a, b)])
    for st, l, w, c, y, kd, o in ((.034, .46, .062, BLACK, 1.475, (6, 8), 0), (.034, .30, .050, RED2, 1.48, (4, 6), .012), (.032, .13, .06, BLACK, 1.485, (0, 4), .022)):
        for i in range(4):
            p0, p1 = per[i], per[i + 1]; L = np.hypot(*(p1 - p0)); m = int(L / st); t = (np.arange(m) + .5) / m; q = p0 + (p1 - p0) * t[:, None]; n = unit(np.array([(p0[1] - p1[1]) * -1, (p0[0] - p1[0])])) ; n = n if np.dot(n, (p0 + p1) / 2) > 0 else -n
            ok = np.ones(m, bool) if i % 2 else np.abs(np.abs(q[:, 0]) - 1.05) > .115; m = ok.sum(); q = q[ok] + n * o; E.put(np.column_stack([q[:, 0], np.full(m, y), q[:, 1]]), np.tile(V(0, -1, 0), (m, 1)) + R.normal(size=(m, 3)) * .04, np.tile(V(n[0], 0, n[1]), (m, 1)), l * R.normal(1, .06, m), w, jit(c, m), R.integers(*kd, m), .8, .05)
    # the field: small body feathers in courses, each over the quills of the course below
    X = np.abs(EDGE[:, 0]).max(); Y1 = EDGE[:, 1].max()
    for sg, sx, sy, l, w in ((1, .034, .037, .132, .052), (-1, .054, .056, .190, .082)):
        rows = np.arange(1.74, Y1, sy); gx, gy = np.meshgrid(np.arange(-X, X, sx), rows); gx = gx + (np.arange(len(rows)) % 2)[:, None] * sx / 2; x, y = gx.ravel() + R.normal(size=gx.size) * .005, gy.ravel() + R.normal(size=gx.size) * .004
        sp = np.array([span(v) for v in np.linspace(0, X, 400)]); ix = np.clip((np.abs(x) / X * 399).round().astype(int), 0, 399); ok = (y > sp[ix, 0] + .05) & (y < sp[ix, 1] - .01) & (np.abs(x) < X - .015) & ~((np.abs(x) < 1.10 - .2 * (y - 2) / 3.3) & (y < 5.44)); x, y = x[ok], y[ok]; m = len(x); n = fnorm(x, y, sg); p = np.column_stack([x, y, front(x, y, sg)]) + n * .004
        k = np.clip(np.abs(x) / 2.2, 0, 1) ** 2; d = np.column_stack([np.sign(x) * k * .55, -np.ones(m), np.zeros(m)]) + R.normal(size=(m, 3)) * .06; F.put(p, d, n, l * R.normal(1, .06, m), w, mixd(hue(x, y), m), R.integers(0, 4, m), .25, .15)
    for sg, z, c, sp in ((1, -1.36, RED * .8, .037), (-1, -1.40, BLACK, .060)):
        gy, gx = np.meshgrid(np.arange(DECK + .08, DECK + 3.42, sp), np.arange(-.9, .9, sp), indexing='ij'); gx = gx + (np.arange(len(gx)) % 2)[:, None] * sp / 2; x, y = gx.ravel(), gy.ravel(); ok = np.abs(x) < .86 - .16 * (y - DECK) / 3.35; x, y = x[ok] + R.normal(size=ok.sum()) * .004, y[ok]; m = len(x); F.put(np.column_stack([x, y, np.full(m, z)]), np.tile(V(0, -1, 0), (m, 1)) + R.normal(size=(m, 3)) * .05, np.tile(V(0, 0, sg), (m, 1)), sp * 3.5, sp * 1.42, mixd(c, m), R.integers(0, 4, m), .12, .15)
    e, f = np.concatenate(E.r), np.concatenate(F.r); return np.concatenate([e[R.permutation(len(e))], f]), len(e)

# ---------------------------------------------------------------- occlusion and packing
def ao(bvh, P, N, rays=40, far=1.5):
    g = np.arange(rays) + .5; ph, r = g * 2.39996, np.sqrt(g / rays); L = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - g / rays)], 1); o = np.zeros(len(P)); N = unit(N); a = np.where(np.abs(N[:, 1:2]) < .9, V(0, 1, 0), V(1, 0, 0)); x = unit(np.cross(a, N)); y = np.cross(N, x)
    for i in range(len(P)):
        D = L[:, 0:1] * x[i] + L[:, 1:2] * y[i] + L[:, 2:3] * N[i]; p = Vector(P[i] + N[i] * .012); h = 0.
        for k in range(rays):
            t = bvh.ray_cast(p, Vector(D[k]), far)[3]
            if t is not None: h += 1 - (t / far) ** .7 * .9
        o[i] = 1 - h / rays
    return np.clip(o, 0, 1)

def main():
    Ks = [Kit(q) for q in range(3)]
    for K in Ks: R.__setstate__(np.random.default_rng(99).__getstate__()); body(K); shell(K)
    tri = lambda K: {g: sum(len(i) for i in d['i']) for g, d in K.g.items()}; pl, ne = plumage(); print('tris', [tri(K) for K in Ks], 'plumes', len(pl), 'edge', ne)
    V0, I0, k = [], [], 0
    for g, d in Ks[1].g.items(): P = np.concatenate(d['p']); V0.append(P); I0.append(np.concatenate(d['i']) + k); k += len(P)
    bvh = BVHTree.FromPolygons(np.concatenate(V0).tolist(), np.concatenate(I0).tolist()); H, blob = dict(form=FORM, meshes=[], plumes={}), []
    def push(a): o = sum(len(b) for b in blob); b = a.tobytes(); blob.append(b + b'\0' * (-len(b) % 4)); return o
    fast = 'fast' in A
    for q, K in enumerate(Ks):
        for g, d in K.g.items():
            if not d['k']: continue
            P, N, T, C, I = (np.concatenate(d[a]) for a in 'pntci'); N = unit(N); o = ao(bvh, P, N, 12 if fast else 40); lo, hi = P.min(0), P.max(0); tl, th = T.min(0), T.max(0); n = len(P); q8 = lambda v: (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)
            H['meshes'].append(dict(lod=q, g=g, n=n, ni=int(I.size), lo=lo.tolist(), hi=hi.tolist(), tl=tl.tolist(), th=np.maximum(th, tl + 1e-4).tolist(), p=push(((P - lo) / np.maximum(hi - lo, 1e-6) * 65535 + .5).astype(np.uint16)), nr=push((np.column_stack([N, np.zeros(n)]) * 127).round().astype(np.int8)), t=push(((T - tl) / np.maximum(th - tl, 1e-4) * 65535 + .5).astype(np.uint16)), c=push(q8(np.column_stack([np.sqrt(C), o]))), i=push(I.ravel().astype(np.uint16 if n < 65536 else np.uint32)), w=2 if n < 65536 else 4))
    lo, hi = pl[:, :3].min(0), pl[:, :3].max(0); D, N = pl[:, 3:6], pl[:, 6:9]; o = ao(bvh, pl[:, :3] + N * .03 + D * pl[:, 9:10] * .5, N, 8 if fast else 24); q8 = lambda v: (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8); s8 = lambda v: (v * 127).round().astype(np.int8); m = len(pl); z = np.zeros((m, 1))
    H['plumes'] = dict(n=m, edge=int(ne), lo=lo.tolist(), hi=hi.tolist(), p=push(((pl[:, :3] - lo) / (hi - lo) * 65535 + .5).astype(np.uint16)), d=push(s8(D)), f=push(s8(N)), s=push(q8(pl[:, 9:11])), c=push(q8(np.column_stack([np.sqrt(pl[:, 11:14]), o]))), k=push(np.column_stack([pl[:, 14].astype(np.uint8), q8(pl[:, 15])])))
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(OUT, 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blob)); print(OUT, os.path.getsize(OUT))
main()
