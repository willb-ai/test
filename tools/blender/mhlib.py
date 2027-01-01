"""Shared library for the people pipeline (numpy + scipy only, no bpy). See docs/CHARACTERS.md.

Reads the CC0 MakeHuman base mesh, morph targets and weights, fits every body to the rig of js/chars/rig.js in one common
bind pose, and writes the compact .hmz files the browser loads. File formats were read from the data itself; no MakeHuman code is used.
Coordinates: metres for a 1.70 m person, Y up, character faces +Z, LEFT is +X."""
import os, json, gzip, struct
import numpy as np
from functools import lru_cache
from scipy.spatial import cKDTree
SRC = os.environ.get('MH_SRC', '/tmp/claude-0/s/379605983975/scratchpad/mh')   # unpacked MakeHuman data: base/ sys/ x/
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'game', 'assets', 'people')
CACHE = os.path.join(SRC, 'cache'); os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)

# ------------------------------------------------------------------ rig (mirror of js/chars/rig.js) + helper bones
RIG = {'hips': (None, 0, .93, 0), 'spine': ('hips', 0, .12, 0), 'chest': ('spine', 0, .17, 0), 'neck': ('chest', 0, .24, -.01), 'head': ('neck', 0, .09, .01),
       'cloak1': ('chest', 0, .16, -.12), 'cloak2': ('cloak1', 0, -.4, -.02), 'cloak3': ('cloak2', 0, -.4, -.02), 'skirtF': ('hips', 0, 0, .1), 'skirtB': ('hips', 0, 0, -.1)}
for S, s in (('L', 1), ('R', -1)):
    RIG.update({'clav' + S: ('chest', .05 * s, .18, 0), 'upperArm' + S: ('clav' + S, .135 * s, -.01, 0), 'foreArm' + S: ('upperArm' + S, .03 * s, -.27, 0), 'hand' + S: ('foreArm' + S, .015 * s, -.245, .01),
                'thigh' + S: ('hips', .09 * s, -.04, 0), 'shin' + S: ('thigh' + S, .005 * s, -.42, .005), 'foot' + S: ('shin' + S, 0, -.4, -.01)})
# bind pose: local euler angles (x, z) of the natural A-pose every mesh is stored in
POSE = {'upperArmL': (0, .50), 'upperArmR': (0, -.50), 'foreArmL': (-.34, 0), 'foreArmR': (-.34, 0), 'thighL': (0, .10), 'thighR': (0, -.10), 'footL': (0, -.10), 'footR': (0, .10)}
# helper bones follow the rig (js/chars/body/skeleton.js computes them each frame): half-angle joints keep volume, twist bones share the roll
HELP = {}
for S in 'LR':
    HELP.update({'shl' + S: ('clav' + S, 'upperArm' + S, .5), 'upSw' + S: ('clav' + S, 'upperArm' + S, 1), 'elb' + S: ('upperArm' + S, 'foreArm' + S, .5), 'foreSw' + S: ('upperArm' + S, 'foreArm' + S, 1),
                 'wr' + S: ('foreArm' + S, 'hand' + S, .5), 'hip' + S: ('hips', 'thigh' + S, .5), 'thSw' + S: ('hips', 'thigh' + S, 1), 'kne' + S: ('thigh' + S, 'shin' + S, .5)})
FINGERS = [f + str(j) + S for S in 'LR' for f in ('th', 'ix', 'md', 'rg', 'pk') for j in (1, 2, 3)]
FACE = ['jaw', 'eyeL', 'eyeR']
BONES = list(RIG) + list(HELP) + FINGERS + FACE
BI = {n: i for i, n in enumerate(BONES)}

def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def axis_rot(ax, a): ax = np.asarray(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def swing(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-9 else axis_rot(c, np.arctan2(n, a @ b))
def frame(y, z):
    y = y / np.linalg.norm(y); x = np.cross(y, z); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)

def bind_frames(joints=None):
    """world rotation and position of every bone in the bind pose. joints: extra bone heads (fingers, jaw, eyes) in bind space."""
    R, P = {}, {}
    for n, (p, x, y, z) in RIG.items():
        L = rx(POSE[n][0]) @ rz(POSE[n][1]) if n in POSE else np.eye(3)
        if p is None: R[n], P[n] = L, np.array([x, y, z], float)
        else: R[n], P[n] = R[p] @ L, P[p] + R[p] @ np.array([x, y, z], float)
    for n, (par, tgt, f) in HELP.items():
        p = POSE.get(tgt, (0, 0)); L = rx(p[0] * f) @ rz(p[1] * f) if p[0] * p[1] == 0 else None; R[n], P[n] = R[par] @ L, P[tgt].copy()
    for n in FINGERS: R[n] = R['hand' + n[-1]]; P[n] = (joints or {}).get(n, P['hand' + n[-1]])
    for n in FACE: R[n] = np.eye(3); P[n] = (joints or {}).get(n, P['head'])
    return R, P

# ------------------------------------------------------------------ source data
class Base:
    def __init__(s):
        V, VT, F, g = [], [], {}, None
        for l in open(f'{SRC}/base/base.obj'):
            t = l.split()
            if not t: continue
            if t[0] == 'v': V.append([float(x) for x in t[1:4]])
            elif t[0] == 'vt': VT.append([float(x) for x in t[1:3]])
            elif t[0] == 'g': g = t[1]
            elif t[0] == 'f': F.setdefault(g, []).append([[int(y) for y in (x.split('/') + ['1'])[:2]] for x in t[1:]])
        s.V0 = np.array(V); s.VT = np.array(VT); s.grp = {k: np.array(v) - 1 for k, v in F.items() if len({len(x) for x in v}) == 1}
        s.joint = {k[6:]: np.unique(v[..., 0]) for k, v in s.grp.items() if k.startswith('joint-')}
        q = s.grp['body']; s.Q, s.QT = q[..., 0], q[..., 1]   # quads, quad uvs
        s.npz = np.load(f'{SRC}/x/makehuman/data/targets.npz'); s.names = {k[8:-6] for k in s.npz.files if k.endswith('.index')}
        w = json.load(open(f'{SRC}/base/default_weights.mhw'))['weights']; s.W0 = {k: np.array(v) for k, v in w.items()}
    def t(s, name, k=1.0, out=None):
        o = np.zeros_like(s.V0) if out is None else out
        o[s.npz[f'targets/{name}.index'].astype(int)] += s.npz[f'targets/{name}.vector'] * (k * .001); return o
    def sym(s, name, k=1.0, out=None):
        """left/right pair: name contains l- ; applies both sides"""
        o = s.t(name, k, out); return s.t(name.replace('/l-', '/r-'), k, o)
    def macro(s, sex='male', age=30, muscle=.5, weight=.5, race=None, ideal=.6, height=.5, cup=.45):
        """blend of the full-body macro targets. age 12..90, others 0..1"""
        race = race or {'caucasian': 1}; o = np.zeros_like(s.V0)
        A = {'child': 1 - (age - 11) / 14, 'young': (age - 11) / 14} if age < 25 else {'young': 1 - (age - 25) / 65, 'old': (age - 25) / 65}
        tri = lambda v, n: {'min' + n: max(0, 1 - 2 * v), 'average' + n: 1 - abs(2 * v - 1), 'max' + n: max(0, 2 * v - 1)}
        M, W, H = tri(muscle, 'muscle'), tri(weight, 'weight'), {'maxheight': max(0, 2 * height - 1), 'minheight': max(0, 1 - 2 * height)}
        for a, ka in A.items():
            if ka <= 0: continue
            for r, kr in race.items(): s.t(f'macrodetails/{r}-{sex}-{a}', ka * kr, o)
            for m, km in M.items():
                for w, kw in W.items():
                    k = ka * km * kw
                    if k <= 1e-4: continue
                    s.t(f'macrodetails/universal-{sex}-{a}-{m}-{w}', k, o)
                    for h, kh in H.items():
                        n = f'macrodetails/height/{sex}-{a}-{m}-{w}-{h}'
                        if kh > 0 and n in s.names: s.t(n, k * kh, o)
                    n = f'macrodetails/proportions/{sex}-{a}-{m}-{w}-idealproportions'
                    if n in s.names: s.t(n, k * ideal, o)
                    if sex == 'female':
                        for cp, kc in tri(cup, 'cup').items():
                            n = f'breast/female-{a}-{m}-{w}-{cp}-averagefirmness'
                            if kc > 0 and n in s.names: s.t(n, k * kc, o)
        return o
    def J(s, V, n): return V[s.joint[n]].mean(0)

@lru_cache(1)
def base(): return Base()

# ------------------------------------------------------------------ fit any MakeHuman shape to the rig's bind pose
SIDE = {'L': 'l', 'R': 'r'}; FN = {'th': 1, 'ix': 2, 'md': 3, 'rg': 4, 'pk': 5}
def coarse_weights(B):
    """MakeHuman weights collected on the rig's main bones (used by the fit itself)"""
    M = {'root': 'hips', 'special01': 'head', 'head': 'head', 'jaw': 'head', 'spine05': 'hips', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck'}
    W = {}
    for k, a in B.W0.items():
        S = k[-1] if k[-2:] in ('.L', '.R') else ''; n = k[:-2] if S else k
        b = M.get(k) or ({'pelvis': 'hips', 'breast': 'chest', 'clavicle': 'clav' + S, 'shoulder01': 'clav' + S, 'upperarm01': 'upperArm' + S, 'upperarm02': 'upperArm' + S, 'lowerarm01': 'foreArm' + S, 'lowerarm02': 'foreArm' + S, 'upperleg01': 'thigh' + S, 'upperleg02': 'thigh' + S, 'lowerleg01': 'shin' + S, 'lowerleg02': 'shin' + S, 'foot': 'foot' + S, 'wrist': 'hand' + S}.get(n))
        if not b: b = 'foot' + S if n.startswith('toe') else 'hand' + S if n.startswith(('finger', 'metacarpal')) else 'head'
        v = W.setdefault(b, np.zeros(len(B.V0)))
        if len(a): v[a[:, 0].astype(int)] += a[:, 1]
    # helper geometry (teeth, lashes, eyes, tongue) carries no weight of its own: it belongs to the head
    t = sum(W.values()); W['head'][t < 1e-3] = 1; t = np.maximum(sum(W.values()), 1e-6)
    for k in W: W[k] = W[k] / t
    return W

HEADK = 1.045   # heads a touch larger than life: the rig has broad shoulders and faces carry the game
def fit(V, ref=None):
    """-> vertices in the bind pose for the 1.70 m rig, plus finger/jaw/eye joints. ref: take the joints from this shape (for local targets that must not move the fit)"""
    if ref is None: ref = V
    B = base(); J = lambda n: B.J(ref, n); body = np.unique(B.Q); ys = ref[body, 1]; s = 1.70 / (ys.max() - ys.min()); R, P = bind_frames(); W = coarse_weights(B)
    A = {}   # bone -> (matrix, source origin, target origin)
    sc = lambda n, src, tgt: (np.eye(3) * s, J(src), P[tgt]); G = lambda y: y
    # trunk: piecewise along y between the joints that matter
    sh = (J('l-shoulder') + J('r-shoulder')) / 2; hp = (J('l-upper-leg') + J('r-upper-leg')) / 2
    ky = (P['upperArmL'][1] - P['thighL'][1]) / (sh[1] - hp[1]); kxS = P['upperArmL'][0] / J('l-shoulder')[0]; T = np.diag([s, ky, s])
    for b in ('hips', 'spine', 'chest'): A[b] = (T, hp, np.array([0, P['thighL'][1], -.002 + hp[2] * 0]))
    hd = J('head'); A['head'] = (np.eye(3) * s * HEADK, hd, P['head'] + [0, 0, .012]); nk = J('neck'); nt = A['chest'][0] @ (nk - hp) + A['chest'][2]; A['neck'] = (np.diag([s, (P['head'][1] - nt[1]) / (hd[1] - nk[1]), s]), nk, nt); A['neck'][0][2, 1] = (P['head'][2] + .012 - nt[2] - s * (hd[2] - nk[2])) / (hd[1] - nk[1])
    tw = {}
    for S, l in SIDE.items():
        sg = 1 if S == 'L' else -1; a, e, w = J(l + '-shoulder'), J(l + '-elbow'), J(l + '-hand')
        A['clav' + S] = (T @ np.diag([1, 1, 1]), a, P['upperArm' + S])
        Ru = swing(e - a, P['foreArm' + S] - P['upperArm' + S]); lu = np.linalg.norm(P['foreArm' + S] - P['upperArm' + S]) / np.linalg.norm(e - a)
        ax = (e - a) / np.linalg.norm(e - a); A['upperArm' + S] = (Ru @ (s * np.eye(3) + (lu - s) * np.outer(ax, ax)), a, P['upperArm' + S])
        df = P['hand' + S] - P['foreArm' + S]; Rf = swing(Ru @ (w - e), df) @ Ru; lf = np.linalg.norm(df) / np.linalg.norm(w - e); ax = (w - e) / np.linalg.norm(w - e)
        A['foreArm' + S] = (Rf @ (s * np.eye(3) + (lf - s) * np.outer(ax, ax)), e, P['foreArm' + S])
        up = w - J(l + '-finger-3-1'); Fm = frame(up, J(l + '-finger-2-1') - J(l + '-finger-5-1')); Ft = R['hand' + S]   # fingers down the arm, thumb forward
        A['hand' + S] = (Ft @ Fm.T * s, w, P['hand' + S]); rel = Rf.T @ (Ft @ Fm.T); q = np.arctan2((rel @ np.array([1e-9, 0, 0]) * 0).sum(), 1)
        # roll between forearm and hand about the forearm axis, shared along the forearm
        v0 = np.cross(ax, [0, 0, 1.]); v0 /= np.linalg.norm(v0); v1 = rel @ v0; v1 -= ax * (v1 @ ax); tw[S] = np.arctan2(np.cross(v0, v1) @ ax, v0 @ v1), ax, e, w, Rf
        h, k_, an = J(l + '-upper-leg'), J(l + '-knee'), J(l + '-ankle')
        for b, p, c, tp, tc in (('thigh', h, k_, 'thigh', 'shin'), ('shin', k_, an, 'shin', 'foot')):
            d = P[tc + S] - P[tp + S]; Rr = swing(c - p, d); ax = (c - p) / np.linalg.norm(c - p); lk = np.linalg.norm(d) / np.linalg.norm(c - p); A[b + S] = (Rr @ (s * np.eye(3) + (lk - s) * np.outer(ax, ax)), p, P[tp + S])
        g = J('ground')[1]; sole = ref[body, 1].min(); A['foot' + S] = (np.diag([s, P['foot' + S][1] / (an[1] - sole), s]), an, P['foot' + S])
    o = np.zeros_like(V)
    for b, w in W.items():
        m = w > 0; M, p0, p1 = A[b]; x = (V[m] - p0) @ M.T + p1
        if b[:-1] == 'foreArm':
            S = b[-1]; ang, ax, e, wr, Rf = tw[S]; u = np.clip(((V[m] - e) @ ax) / np.linalg.norm(wr - e), 0, 1); th = ang * (u * u * (3 - 2 * u)); a2 = Rf @ ax; q = x - P[b]; c, sn = np.cos(th)[:, None], np.sin(th)[:, None]; x = P[b] + q * c + np.cross(np.broadcast_to(a2, q.shape), q) * sn + a2 * (q @ a2)[:, None] * (1 - c)
        o[m] += x * w[m, None]
    jt = {}
    def pj(n, b): M, p0, p1 = A[b]; return M @ (B.J(V, n) - p0) + p1
    for S, l in SIDE.items():
        for f, i in FN.items():
            for j in (1, 2, 3): jt[f + str(j) + S] = pj(f'{l}-finger-{i}-{j}', 'hand' + S)
        jt['eye' + S] = pj(l + '-eye', 'head')
    jt['jaw'] = P['head'] + [0, .012, .022]   # hinge just in front of the ear
    return o, jt

# ------------------------------------------------------------------ final skin weights on the bind-pose template
def smooth_w(W, nb, it):
    for _ in range(it): W = .5 * W + .5 * (nb @ W)
    return W
def ramp(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def adjacency(n, Q):
    from scipy.sparse import coo_matrix, diags
    e = np.concatenate([Q[:, [i, (i + 1) % Q.shape[1]]] for i in range(Q.shape[1])]); A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; d = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(d, 1)) @ A
def jaw_split(V, N):
    """the jaw carries the lower lip, chin and lower cheek; parted cleanly at the lips, softly outside their corners. Returns weight and the lip side (+ upper, - lower)"""
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); x, y, z = V.T; ax = np.abs(x); ym = np.interp(ax, [0, .012, .0247, .05], [1.5172, 1.5174, 1.5154, 1.513]); inn = z < np.interp(ax, [0, .015, .025, .04], [.117, .115, .107, .09]); s = y - ym - .0014 * N[:, 1] * (ax < .027); out = np.maximum(ax - .0235, 0); wd = np.where(inn & (ax < .03), .006, .0006 + out * .75)
    w = ss(wd, -wd, s + out * .25); w *= ss(.0, .055, z - np.maximum(y - 1.50, 0) * .5) * ss(1.435, 1.462, y + np.maximum(z - .06, 0) * .5) * ss(.075, .05, ax - np.maximum(z, 0) * .25); k = ss(.006, .0235, ax) * np.exp(-(s / .011) ** 2) * (ax < .034) * ss(.03, .06, z); return w + (.5 - w) * k, s # both lips meet at the corners: an open mouth is an almond, not a box
def jaw_field(V, N, Q):
    """jaw_split, relaxed along the surface but never across the lips"""
    w, _ = jaw_split(V, N); e = np.unique(np.sort(np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
    for _ in range(8): q = e[np.abs(w[e[:, 0]] - w[e[:, 1]]) < .55]; a = np.bincount(q[:, 0], w[q[:, 1]], len(V)) + np.bincount(q[:, 1], w[q[:, 0]], len(V)); c = np.bincount(q.ravel(), minlength=len(V)); w = np.where(c > 0, .5 * w + .5 * a / np.maximum(c, 1), w)
    return w
def skin_weights(X, jt):
    """X: fitted template. -> dense (n, bones)"""
    B = base(); R, P = bind_frames(jt); n = len(X); C = coarse_weights(B); nb = adjacency(n, B.Q); W = np.zeros((n, len(BONES))); raw = lambda k: (lambda o, a: (np.add.at(o, a[:, 0].astype(int), a[:, 1]) if len(a) else None, o)[1])(np.zeros(n), B.W0[k]) if k in B.W0 else np.zeros(n)
    y = X[:, 1]; trunk = C['hips'] + C['spine'] + C['chest']; a, b = ramp(y, .97, 1.13), ramp(y, 1.13, 1.31); W[:, BI['hips']] = trunk * (1 - a); W[:, BI['spine']] = trunk * a * (1 - b); W[:, BI['chest']] = trunk * b
    nk = C['neck'] + C['head']; t = ramp(y + (X[:, 2]) * .35, 1.47, 1.585); hard = C['head'] > .97; t = np.where(hard & (y > 1.57), 1, t); W[:, BI['neck']] = nk * (1 - t); W[:, BI['head']] = nk * t
    for S in 'LR':
        cl, ua, fa, ha = (C[k + S] for k in ('clav', 'upperArm', 'foreArm', 'hand')); th, sn, ft = (C[k + S] for k in ('thigh', 'shin', 'foot'))
        along = lambda p, c: np.clip(((X - P[p + S]) @ (P[c + S] - P[p + S])) / ((P[c + S] - P[p + S]) @ (P[c + S] - P[p + S])), -.3, 1.3)
        def split(lo, hi, wide=1.0):   # two neighbours -> low, helper, high
            s = hi / np.maximum(lo + hi, 1e-6); s = np.clip((s - .5) * wide + .5, 0, 1); tot = lo + hi; return tot * np.clip(1 - 2 * s, 0, 1), tot * (1 - np.abs(2 * s - 1)), tot * np.clip(2 * s - 1, 0, 1)
        u = along('upperArm', 'foreArm'); arm = ua + fa + ha
        # shoulder: torso side keeps its weight, the cap goes through the half bone
        lo, mid, hi = split(1 - arm, ua); W *= (1 - arm)[:, None] / np.maximum(1 - arm, 1e-6)[:, None]
        cap = ramp(u, -.12, .30); h1 = ua * (1 - cap) ; rest = ua * cap; W[:, BI['shl' + S]] += h1
        W[:, BI['clav' + S]] += cl
        tU = ramp(u, .12, .62); e = ramp(u, .80, .995) ; W[:, BI['upSw' + S]] += rest * (1 - tU); W[:, BI['upperArm' + S]] += rest * tU * (1 - e); W[:, BI['elb' + S]] += rest * tU * e
        v = along('foreArm', 'hand'); e2 = 1 - ramp(v, .02, .26); tF = ramp(v, .25, .6); tW = ramp(v, .68, 1.0)
        W[:, BI['elb' + S]] += fa * e2; r = fa * (1 - e2); W[:, BI['foreSw' + S]] += r * (1 - tF); W[:, BI['foreArm' + S]] += r * tF * (1 - tW); W[:, BI['wr' + S]] += r * tF * tW
        fing = np.zeros(n)
        for f, i in FN.items():
            for j in (1, 2, 3): w = raw(f'finger{i}-{j}.{S}'); W[:, BI[f'{f}{j}{S}']] += w; fing += w
        hw = np.clip(ha - fing, 0, 1); hw2 = ramp(along('foreArm', 'hand'), .93, 1.08); W[:, BI['wr' + S]] += hw * (1 - hw2); W[:, BI['hand' + S]] += hw * hw2
        l = along('thigh', 'shin'); c = ramp(l, .0, .34); W[:, BI['hip' + S]] += th * (1 - c); r = th * c; tT = ramp(l, .2, .6); e = ramp(l, .84, .998); W[:, BI['thSw' + S]] += r * (1 - tT); W[:, BI['thigh' + S]] += r * tT * (1 - e); W[:, BI['kne' + S]] += r * tT * e
        m = along('shin', 'foot'); e = 1 - ramp(m, .005, .17); W[:, BI['kne' + S]] += sn * e; W[:, BI['shin' + S]] += sn * (1 - e); W[:, BI['foot' + S]] += ft
    body = np.unique(B.Q); Wb = smooth_w(W, nb, 3); far = np.ones(n, bool); far[body] = False; keepH = C['head'] > .999; W = np.where((far | keepH)[:, None], W, Wb)
    # jaw: lower face below the lip line, taken from the MakeHuman jaw + lower lip, never the neck root
    # MakeHuman's mouth groups overlap across the lips (oris05 and 06 sit in the UPPER lip), so the split is drawn on the surface itself
    T_ = np.concatenate([B.Q[:, [0, 1, 2]], B.Q[:, [0, 2, 3]]]); jw = jaw_field(X, normals(X, T_), B.Q)
    for k in B.W0:
        if k.startswith('tongue'): jw += raw(k)
    for g, full in (('helper-lower-teeth', 1), ('helper-tongue', 1), ('helper-upper-teeth', 0)): jw[np.unique(B.grp[g][..., 0])] = full
    hw = W[:, BI['head']] + W[:, BI['neck']]; jw = np.minimum(np.clip(jw, 0, 1), hw); f = 1 - jw / np.maximum(hw, 1e-6); W[:, BI['head']] *= f; W[:, BI['neck']] *= f; W[:, BI['jaw']] = jw
    for S, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')): i = np.unique(B.grp[g][..., 0]); W[i] = 0; W[i, BI['eye' + S]] = 1
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w / w.sum(1, keepdims=True); q = np.floor(w * 255 + .5); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)

# ------------------------------------------------------------------ geometry helpers
def tris(Q): return np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q
def normals(V, T):
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, T[:, i], f)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def closest_bary(P, V, T, k=24):
    """nearest point on the mesh: (tri vertex ids, bary weights, distance)"""
    c = V[T].mean(1); _, cand = cKDTree(c).query(P, k=k); best = np.full(len(P), 1e9); bi = np.zeros(len(P), int); bw = np.zeros((len(P), 3))
    for j in range(k):
        t = T[cand[:, j]]; a, b, d = V[t[:, 0]], V[t[:, 1]], V[t[:, 2]]; w = tri_closest(P, a, b, d); q = a * w[:, :1] + b * w[:, 1:2] + d * w[:, 2:]; D = np.linalg.norm(P - q, axis=1); m = D < best; best[m] = D[m]; bi[m] = cand[m, j]; bw[m] = w[m]
    return T[bi], bw, best
def tri_closest(p, a, b, c):
    ab, ac, ap = b - a, c - a, p - a; d = lambda u, v: (u * v).sum(1); d00, d01, d11, d20, d21 = d(ab, ab), d(ab, ac), d(ac, ac), d(ap, ab), d(ap, ac); den = np.maximum(d00 * d11 - d01 * d01, 1e-18); v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den; W = np.stack([1 - v - w, v, w], 1); out = (W < 0).any(1)
    if out.any():
        P = np.stack([a, b, c], 1)[out]; q = p[out]; bd = np.full(len(q), 1e9); bW = np.zeros((len(q), 3))
        for i in range(3):
            j = (i + 1) % 3; e = P[:, j] - P[:, i]; t = np.clip(d(q - P[:, i], e) / np.maximum(d(e, e), 1e-18), 0, 1); D = np.linalg.norm(q - P[:, i] - e * t[:, None], axis=1); m = D < bd; bd[m] = D[m]; bW[m] = 0; bW[m, i] = 1 - t[m]; bW[m, j] = t[m]
        W[out] = bW
    return W
def read_obj(p):
    V, T, F = [], [], []
    for l in open(p):
        t = l.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': T.append([float(x) for x in t[1:3]])
        elif t[0] == 'f':
            c = [[int(y or 0) for y in (x.split('/') + ['0'])[:2]] for x in t[1:]]
            for i in range(1, len(c) - 1): F.append([c[0], c[i], c[i + 1]])
    F = np.array(F) - 1; return np.array(V), np.array(T), F[..., 0], F[..., 1]
def read_mhclo(p):
    """binding of a MakeHuman clothes-type asset to base vertices: ids (n,3), weights (n,3), offsets (n,3) in dm with the three scale rules"""
    I, W, D, sc, on = [], [], [], {}, False
    for l in open(p):
        t = l.split()
        if not t or l[0] == '#': continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'): sc[t[0][0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif t[0] == 'verts': on = True
        elif on:
            if not (t[0].lstrip('-').isdigit()): on = False; continue
            if len(t) == 1: I.append([int(t[0])] * 3); W.append([1, 0, 0]); D.append([0, 0, 0])
            else: I.append([int(x) for x in t[:3]]); W.append([float(x) for x in t[3:6]]); D.append([float(x) for x in t[6:9]] if len(t) > 8 else [0, 0, 0])
    return np.array(I), np.array(W), np.array(D), sc
def weld_split(F, FT, UV):
    """split vertices along uv seams -> (source vertex of each render vertex, uv, triangles)"""
    k = F.ravel().astype(np.int64) * 10_000_019 + FT.ravel(); u, first, inv = np.unique(k, return_index=True, return_inverse=True); return F.ravel()[first], UV[FT.ravel()[first]], inv.reshape(F.shape)

# ------------------------------------------------------------------ container: gzip( 'HMN1' | u32 json length | json | pad4 | arrays )
def save(path, meta, arrays):
    """arrays: name -> ndarray (any of i8 u8 i16 u16 i32 u32 f32). The json gets a table [name, type, shape, offset]."""
    TY = {'int8': 'i8', 'uint8': 'u8', 'int16': 'i16', 'uint16': 'u16', 'int32': 'i32', 'uint32': 'u32', 'float32': 'f32'}; tab, blob, o = [], [], 0
    for n, a in arrays.items():
        a = np.ascontiguousarray(a); b = a.tobytes(); tab.append([n, TY[a.dtype.name], list(a.shape), o]); b += b'\0' * (-len(b) % 4); blob.append(b); o += len(b)
    j = json.dumps({**meta, 'arrays': tab}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); d = gzip.compress(b'HMN1' + struct.pack('<I', len(j)) + j + b''.join(blob), 9, mtime=0); open(path, 'wb').write(d); return len(d)
def qpos(a, scale=None):
    s = scale or max(float(np.abs(a).max()), 1e-6) / 32767; return np.round(a / s).clip(-32767, 32767).astype(np.int16), s
