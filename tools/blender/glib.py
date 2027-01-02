"""Authoring library for everything people wear and grow: garments (g_<name>.hmz) and hair/beards (h_<name>.hmz).
Read docs/CHARACTERS.md first. Run scripts with the Blender python (numpy, scipy, PIL, mathutils): <bpy python> tools/blender/garments_base.py [names]

Three ways to make cloth, all on the template body that body.py wrote to the cache (so they follow every body shape at run time):
  shell(...)  the body surface pushed out and pulled taut like stretched cloth, then cut to shape with fields (necklines, cuffs, hems are clean cuts)
  loft(...)   free surfaces from rings: skirts, cloaks, brims, helmets, belts
  cards(...)  hair strips grown over the skin
Every builder is called once per LOD (0, 1, 2) so nothing is decimated: shells use the body's own LOD meshes, lofts take fewer segments.
Units: metres, Y up, faces +Z, LEFT is +X, 1.70 m A-pose template."""
import sys, os, gzip, struct, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import *
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def read_hmz(path):
    b = gzip.open(path).read(); n = struct.unpack('<I', b[4:8])[0]; m = json.loads(b[8:8 + n]); a = {}; TY = {'i8': np.int8, 'u8': np.uint8, 'i16': np.int16, 'u16': np.uint16, 'i32': np.int32, 'u32': np.uint32, 'f32': np.float32}
    for k, t, shape, o in m['arrays']: a[k] = np.frombuffer(b, TY[t], int(np.prod(shape)), 8 + n + o).reshape(shape)
    return m, a
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))   # smoothstep, works with a > b
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def hash3(P, seed=0): q = np.sin(P @ np.array([127.1, 311.7, 74.7]) + seed * 17.3) * 43758.5453; return q - np.floor(q)
def vnoise(P, f=1., seed=0):
    """smooth value noise in [-1, 1] over points (n,3)"""
    Q = P * f + seed * 7.13; i = np.floor(Q); t = Q - i; t = t * t * (3 - 2 * t); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): w = (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2]); o = o + w * hash3(i + [dx, dy, dz], seed)
    return o * 2 - 1

class Body:
    """the template everybody is authored on. X positions, N normals (Ns smoothed), W dense weights, T triangles, P bone heads by name, lod[L] = (ids, bw, tris)"""
    def __init__(s):
        T = np.load(f'{CACHE}/template.npz'); u = T['used']; s.X = T['X0'][u]; s.W = T['W'][u]; s.Qd = T['RM'][T['Q']]; s.T = tris(s.Qd); s.n = len(s.X); s.N = normals(s.X, s.T); s.nb = adjacency(s.n, s.Qd)
        Ns = s.N.copy()
        for _ in range(5): Ns = unit(.4 * Ns + .6 * (s.nb @ Ns) + 1e-9)
        s.Ns = Ns * (np.linalg.norm(s.N, axis=1, keepdims=True) > 0); s.J = {k[2:]: T[k] for k in T.files if k.startswith('J_')}; s.P = bind_frames(s.J)[1]; s.skin = np.zeros(s.n, bool); s.skin[np.unique(s.Qd)] = True
        m, a = read_hmz(f'{OUT}/human.hmz'); s.meta = m; i0 = np.arange(s.n); s.lod = [(np.stack([i0, i0, i0], 1), np.tile([1., 0, 0], (s.n, 1)), s.T)]   # 0: every base quad, 1..3: the body's own LOD meshes
        for L in (0, 1, 2): s.lod.append((a[f'l{L}_id'].astype(int), a[f'l{L}_bw'] / 65535., a[f'l{L}_ix'].astype(int)))
        # head atlas masks (scalp, beard, brow) per base vertex, from the same sheet the skin shader uses
        from PIL import Image
        mk = np.asarray(Image.open(f'{OUT}/mask.webp').convert('RGB'), float) / 255; am = a['l0_bw'].argmax(1); e = a['l0_bw'].max(1) > 65000; uv = a['l0_uv'][e] / 65535.; v = a['l0_id'][e, am[e]]; h = uv[:, 1] > .3345
        px = mk[((1 - (uv[h, 1] - .3345) / .6655) * (mk.shape[0] - 1)).astype(int).clip(0, mk.shape[0] - 1), (uv[h, 0] * (mk.shape[1] - 1)).astype(int)]; s.scalp, s.beard = np.zeros(s.n), np.zeros(s.n); s.scalp[v[h]] = px[:, 0]; s.beard[v[h]] = px[:, 1]
    def w(s, *names):
        """summed skin weight of bones; a name ending in * matches by prefix, L/R suffix is part of the name"""
        o = np.zeros(s.n)
        for n in names:
            for b, i in BI.items():
                if b == n or (n.endswith('*') and b.startswith(n[:-1])): o += s.W[:, i]
        return o
    def arm(s, S): return s.w('upperArm' + S, 'foreArm' + S, 'hand' + S, 'upSw' + S, 'elb' + S, 'foreSw' + S, 'wr' + S, 'shl' + S) + sum(s.W[:, BI[f]] for f in FINGERS if f[-1] == S)
    def leg(s, S): return s.w('thigh' + S, 'shin' + S, 'foot' + S, 'hip' + S, 'thSw' + S, 'kne' + S)
    def along(s, a, b, X=None):
        """0 at bone head a, 1 at bone head b"""
        X = s.X if X is None else X; A, Bv = s.P[a], s.P[b]; d = Bv - A; return ((X - A) @ d) / (d @ d)
BODY = None
def body():
    global BODY
    if BODY is None: BODY = Body()
    return BODY

# ------------------------------------------------------------------ meshes
def mix_bind(ids, bw):
    """(n,k) ids and weights -> best three per row, weights summing to 1"""
    n = len(ids); oi, ow = np.zeros((n, 3), int), np.zeros((n, 3))
    for r in range(n):
        d = {}
        for i, w in zip(ids[r], bw[r]):
            if w > 0: d[i] = d.get(i, 0) + w
        e = sorted(d.items(), key=lambda x: -x[1])[:3]; t = sum(w for _, w in e) or 1
        for j, (i, w) in enumerate(e): oi[r, j] = i; ow[r, j] = w / t
        if not e: ow[r, 0] = 1
    return oi, ow
class Mesh:
    """P positions, T triangles, ids/bw: binding to base vertices, UV per corner (m,3,2) in metres, PU per corner pattern uv 0..1, A: extra per-vertex arrays (interpolated by every operation), slot, wfn"""
    def __init__(s, P, T, ids=None, bw=None, A=None): s.P = np.asarray(P, float); s.T = np.asarray(T, int).reshape(-1, 3); s.ids = ids; s.bw = bw; s.A = A or {}; s.UV = None; s.PU = None; s.slot = 0; s.wfn = None; s.ao = 1.
    def copy(s): m = Mesh(s.P.copy(), s.T.copy(), None if s.ids is None else s.ids.copy(), None if s.bw is None else s.bw.copy(), {k: v.copy() for k, v in s.A.items()}); m.slot, m.wfn, m.ao = s.slot, s.wfn, s.ao; return m
    def normals(s): return normals(s.P, s.T)
    def bind(s, maxd=None):
        """attach to the nearest skin (needed by lofts and cards)"""
        B = body(); t, w, d = closest_bary(s.P, B.X, B.T); s.ids, s.bw = t, w; return s
    def clip(s, f):
        """keeps the part where the per-vertex field f > 0; cuts triangles cleanly along f = 0"""
        f = np.asarray(f, float); T = s.T; inn = f[T] > 0; k = inn.sum(1); keep = [T[k == 3]]; edge = {}; nP, nA, nI, nW = [], {a: [] for a in s.A}, [], []; n0 = len(s.P)
        def cut(a, b):
            key = (a, b) if a < b else (b, a)
            if key not in edge:
                t = f[a] / (f[a] - f[b]); edge[key] = n0 + len(nP); nP.append(s.P[a] * (1 - t) + s.P[b] * t)
                for q in s.A: nA[q].append(s.A[q][a] * (1 - t) + s.A[q][b] * t)
                if s.ids is not None: nI.append(np.r_[s.ids[a], s.ids[b]]); nW.append(np.r_[s.bw[a] * (1 - t), s.bw[b] * t])
            return edge[key]
        ex = []
        for tri, m in zip(T[(k == 1) | (k == 2)], inn[(k == 1) | (k == 2)]):
            for r in range(3):
                a, b, c = tri[r], tri[(r + 1) % 3], tri[(r + 2) % 3]
                if m.sum() == 1 and m[r]: ex.append([a, cut(a, b), cut(a, c)]); break
                if m.sum() == 2 and not m[r]: ab, ca = cut(a, b), cut(a, c); ex += [[ab, b, c], [ab, c, ca]]; break
        if nP:
            s.P = np.vstack([s.P, nP])
            for q in s.A: s.A[q] = np.concatenate([s.A[q], np.array(nA[q])])
            if s.ids is not None: i, w = mix_bind(np.array(nI), np.array(nW)); s.ids = np.vstack([s.ids, i]); s.bw = np.vstack([s.bw, w])
        s.T = np.vstack(keep + ([np.array(ex, int)] if ex else [])); return s.compact()
    def compact(s):
        u, inv = np.unique(s.T, return_inverse=True); s.P = s.P[u]; s.T = inv.reshape(-1, 3)
        for q in s.A: s.A[q] = s.A[q][u]
        if s.ids is not None: s.ids, s.bw = s.ids[u], s.bw[u]
        return s
    def boundary(s):
        """ordered directed boundary edges (a, b)"""
        e = np.concatenate([s.T[:, [0, 1]], s.T[:, [1, 2]], s.T[:, [2, 0]]]); key = np.sort(e, 1); _, idx, cnt = np.unique(key, axis=0, return_index=True, return_counts=True); s._bi = idx[cnt == 1]; return e[s._bi]
    def rim(s, depth=.006, back=.0):
        """turns every open edge inward so cloth has a thickness at hems and cuffs"""
        e = s.boundary()
        if not len(e): return s
        N = s.normals(); v = np.unique(e); rm = np.full(len(s.P), -1); rm[v] = len(s.P) + np.arange(len(v)); s.P = np.vstack([s.P, s.P[v] - N[v] * depth])
        for q in s.A: s.A[q] = np.concatenate([s.A[q], s.A[q][v]])
        if s.ids is not None: s.ids = np.vstack([s.ids, s.ids[v]]); s.bw = np.vstack([s.bw, s.bw[v]])
        m = len(s.T); t, c = s._bi % m, s._bi // m
        for q in ('UV', 'PU'):
            U = getattr(s, q)
            if U is not None: ua, ub = U[t, c], U[t, (c + 1) % 3]; setattr(s, q, np.concatenate([U, np.stack([ub, ua, ua], 1), np.stack([ub, ua, ub], 1)]))
        s.T = np.vstack([s.T, np.stack([e[:, 1], e[:, 0], rm[e[:, 0]]], 1), np.stack([e[:, 1], rm[e[:, 0]], rm[e[:, 1]]], 1)]); s._rim = rm; return s
    # ---- uv (metres). Each triangle is mapped whole, so seams fall between triangles and vertices are split there when the garment is saved
    def uv_planar(s, flip_back=True):
        """front and back projected flat on x,y like a tunic laid on a table"""
        n = np.cross(s.P[s.T[:, 1]] - s.P[s.T[:, 0]], s.P[s.T[:, 2]] - s.P[s.T[:, 0]]); c = s.P[s.T]; back = (n[:, 2] < 0)[:, None]; s.UV = np.stack([np.where(back & flip_back, -c[..., 0] + 2., c[..., 0]), c[..., 1]], -1); return s
    def uv_tube(s, a, b, ref=(0, 0, 1), tris=None, twist=0., R=None):
        """wrapped round the axis a->b: u = arc length round, v = length along"""
        a, b = np.asarray(a, float), np.asarray(b, float); ax = unit(b - a); r0 = unit(np.asarray(ref, float) - ax * (ax @ np.asarray(ref, float))); r1 = np.cross(ax, r0); d = s.P - a; v = d @ ax; rad = d - np.outer(v, ax); ang = np.arctan2(rad @ r1, rad @ r0) + twist * v; R = R or np.median(np.linalg.norm(rad, axis=1))
        T = s.T if tris is None else s.T[tris]; A = ang[T]; A = A[:, :1] + (A - A[:, :1] + np.pi) % (2 * np.pi) - np.pi; uv = np.stack([A * R, v[T]], -1)
        if s.UV is None: s.UV = np.zeros((len(s.T), 3, 2))
        s.UV[slice(None) if tris is None else tris] = uv; return s
    def uv_by(s, groups):
        """groups: [(vertex weight (n,), axis a, axis b) | (weight, 'planar')]: every triangle takes the mapping of its strongest group"""
        g = np.stack([w[s.T].sum(1) for w, *_ in groups], 1).argmax(1)
        for i, (w, *m) in enumerate(groups):
            t = np.where(g == i)[0]
            if not len(t): continue
            if isinstance(m[0], str): q = Mesh(s.P, s.T[t]).uv_planar(); s.UV = np.zeros((len(s.T), 3, 2)) if s.UV is None else s.UV; s.UV[t] = q.UV
            else: s.uv_tube(m[0], m[1], tris=t)
        return s
    def pattern(s, u0, u1, v0, v1):
        """pattern uv = the metric uv window [u0,u1] x [v0,v1] stretched to 0..1"""
        s.PU = np.stack([(s.UV[..., 0] - u0) / (u1 - u0), (s.UV[..., 1] - v0) / (v1 - v0)], -1); return s

def shell(lod, offset=.004, taut=0, mask=None, fold=None, fine=False):
    """the skin pushed out by `offset` (metres; number, per-vertex array or fn(body)), then relaxed `taut` times so it bridges hollows the way stretched cloth does.
    mask: per-vertex 0..1, where the garment is (tautness stays inside it). fine: LOD0 on every base quad (twice the triangles; for hero pieces seen very close). fold: fn(body, P) -> extra push along the normal. Returns the whole body as a Mesh: cut it with .clip()"""
    B = body(); d0 = offset(B) if callable(offset) else np.broadcast_to(np.asarray(offset, float), (B.n,)).copy(); d = d0.copy(); mk = np.ones(B.n) if mask is None else np.clip(mask, 0, 1)
    for _ in range(taut): P = B.X + B.Ns * d[:, None]; dn = (((B.nb @ P) - B.X) * B.Ns).sum(1); d = np.maximum(d0, d + mk * (dn - d))
    P = B.X + B.Ns * d[:, None]
    if fold is not None: P = P + B.Ns * (np.asarray(fold(B, P)) * mk)[:, None]
    ids, bw, T = B.lod[lod + (0 if fine and lod == 0 else 1)]; return Mesh((P[ids] * bw[..., None]).sum(1), T.copy(), ids.copy(), bw.copy())
def field(M, f):
    """a per-base-vertex array seen from mesh M's vertices"""
    return (np.asarray(f)[M.ids] * M.bw).sum(1)
def loft(R, closed=True, flip=False):
    """R (nv, nu, 3): rings from top to bottom. uv: u arc length round (metres), v downward length"""
    R = np.asarray(R, float); nv, nu = R.shape[:2]; P = R.reshape(-1, 3); j = np.arange(nu if closed else nu - 1); j1 = (j + 1) % nu; T = []; ua = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([R, R[:, :1]], 1), axis=1), axis=2).mean(0))]); va = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1))]); UV = []
    for i in range(nv - 1):
        a, b, c, d = i * nu + j, i * nu + j1, (i + 1) * nu + j1, (i + 1) * nu + j; q = [np.stack([a, c, b], 1), np.stack([a, d, c], 1)] if flip else [np.stack([a, b, c], 1), np.stack([a, c, d], 1)]; T += q
        ua0, ua1, v0, v1 = ua[j], ua[j + 1], -va[i], -va[i + 1]; A, Bc, C, D = np.stack([ua0, v0 + 0 * ua0], 1), np.stack([ua1, v0 + 0 * ua0], 1), np.stack([ua1, v1 + 0 * ua0], 1), np.stack([ua0, v1 + 0 * ua0], 1); UV += [np.stack([A, C, Bc], 1), np.stack([A, D, C], 1)] if flip else [np.stack([A, Bc, C], 1), np.stack([A, C, D], 1)]
    m = Mesh(P, np.concatenate(T)); m.UV = np.concatenate(UV); m.grid = (nv, nu); return m
def ring(c, rx, rz, nu, y=None, ph=0.):
    """horizontal ellipse of nu points, starting at the back (-z) and running over the left side (+x) to the front"""
    a = np.arange(nu) / nu * 2 * np.pi + ph; return np.stack([c[0] + np.sin(a) * rx, np.full(nu, c[1] if y is None else y), c[2] - np.cos(a) * rz], 1)
def hull_radial(q, nu, ease, ph=0.):
    """2-d points -> nu points on their convex hull pushed out by ease, by angle from the hull's centre (counter-clockwise from +u)"""
    from scipy.spatial import ConvexHull
    h = q[ConvexHull(q).vertices]; c = h.mean(0); a = np.arange(nu) / nu * 2 * np.pi + ph; d = np.stack([np.cos(a), np.sin(a)], 1); e0, sv = h, np.roll(h, -1, 0) - h; r = np.zeros(nu)
    for k in range(nu):
        den = d[k, 0] * sv[:, 1] - d[k, 1] * sv[:, 0]; den = np.where(np.abs(den) < 1e-12, 1e-12, den); t = ((e0[:, 0] - c[0]) * sv[:, 1] - (e0[:, 1] - c[1]) * sv[:, 0]) / den; u = ((e0[:, 0] - c[0]) * d[k, 1] - (e0[:, 1] - c[1]) * d[k, 0]) / den; ok = (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6); r[k] = t[ok].max() if ok.any() else 0
    return c + d * (r + ease)[:, None]
def hull_slice(p, t, e1, nu, ease=.008, sel=None, slab=.012):
    """outline of the body cut by the plane through p with normal t, as cloth wrapped round it would lie. e1: where the ring starts. -> (nu,3) or None"""
    B = body(); p = np.asarray(p, float); t = unit(np.asarray(t, float)); e1 = np.asarray(e1, float); e1 = unit(e1 - t * (e1 @ t)); e2 = np.cross(t, e1); d = B.X - p; m = (np.abs(d @ t) < slab) & B.skin
    if sel is not None: m &= sel
    if m.sum() < 4: return None
    q = hull_radial(np.stack([d[m] @ e1, d[m] @ e2], 1), nu, ease); return p + np.outer(q[:, 0], e1) + np.outer(q[:, 1], e2)
def hull_ring(y, nu, ease=.01, sel=None, slab=.02):
    """horizontal outline at height y, starting at the back (-z) and running over the LEFT side (+x) to the front, like ring()"""
    return hull_slice([0, y, 0], [0, -1, 0], [0, 0, -1], nu, ease, sel, slab)
def loop_ring(M, y0, nu, tol=2e-3, sel=None):
    """the open edge of mesh M lying at height y0, resampled by angle to nu points in ring() order: lets a loft continue a shell without a step. sel: per-vertex bool of M (e.g. not the sleeves)"""
    e = np.unique(M.boundary()); e = e[np.abs(M.P[e, 1] - y0) < tol]; e = e if sel is None else e[sel[e]]; p = M.P[e]; c = p.mean(0); a = np.arctan2(p[:, 0] - c[0], -(p[:, 2] - c[2])); o = np.argsort(a); a, r = a[o], np.hypot(p[o, 0] - c[0], p[o, 2] - c[2]); q = np.arange(nu) / nu * 2 * np.pi; q = (q + np.pi) % (2 * np.pi) - np.pi; rr = np.interp(q, a, r, period=2 * np.pi); return np.stack([c[0] + np.sin(q) * rr, np.full(nu, y0), c[2] - np.cos(q) * rr], 1)
_BT = None
def drop(P, d=(0, 0, -1), lift=.004, far=1.):
    """points thrown onto the skin along direction d, left `lift` above it"""
    global _BT
    B = body(); _BT = _BT or bvh(B.X, B.T); o = []
    for p in np.asarray(P, float):
        h = _BT.ray_cast(Vector(p), Vector(d), far); o.append(np.array(h[0]) + np.array(h[1]) * lift if h[0] is not None else p)
    return np.array(o)
def skirt(top, hem, nv, flare=.1, folds=.012, lobes=(5, 8, 13), seed=1, dip=0., stiff=.8):
    """rings hanging from ring `top` down to height hem: flares, and gathers into folds that deepen toward the hem"""
    r = np.random.default_rng(seed); c = top.mean(0); d = top - c; th = np.arctan2(d[:, 0], -d[:, 2]); f = sum(np.sin(n * th + r.random() * 6.28) / (1 + .25 * i) for i, n in enumerate(lobes)) / 1.6; R = []
    for v in np.linspace(0, 1, nv): k = 1 + flare * v ** stiff + folds * f * v ** .7 / np.maximum(np.hypot(d[:, 0], d[:, 2]), 1e-3); p = c + d * k[:, None]; p[:, 1] = top[:, 1] + (hem - top[:, 1]) * v - dip * v * np.cos(th) ** 2; R.append(p)
    return loft(np.array(R))
def merge(ms):
    o = 0; P, T, I, W, UV, PU, SL, AO = [], [], [], [], [], [], [], []; wf = []
    for m in ms:
        if m.ids is None: m.bind()
        P.append(m.P); T.append(m.T + o); I.append(m.ids); W.append(m.bw); UV.append(m.UV if m.UV is not None else np.zeros((len(m.T), 3, 2))); PU.append(m.PU if m.PU is not None else np.zeros((len(m.T), 3, 2))); SL.append(np.full(len(m.P), m.slot)); AO.append(np.broadcast_to(np.asarray(m.ao, float), (len(m.P),))); wf.append((o, o + len(m.P), m.wfn)); o += len(m.P)
    M = Mesh(np.vstack(P), np.vstack(T), np.vstack(I), np.vstack(W)); M.UV, M.PU, M.SL, M.AO, M.wf = np.concatenate(UV), np.concatenate(PU), np.concatenate(SL), np.concatenate(AO), wf; return M

# ------------------------------------------------------------------ skin weights for loose cloth (same bones and ideas as the cloak and skirt solvers in js/chars/anim_cloth.js)
def dense(n, *pairs):
    W = np.zeros((n, len(BONES)))
    for b, w in pairs: W[:, BI[b]] += w
    return W
def skirt_w(top=.97, lo=.74, shins=True):
    """hangs from the hips; thighs push it, skirtF/skirtB swing it. Blends with the body's own weights above `top`"""
    def f(P, Wb):
        x, y, z = P.T; t = ss(top, lo, y); l = ss(-.09, .09, x); fr = ss(-.07, .07, z); sk, th = t * .42, t * .58; sn = ss(.52, .2, y) * .75 * shins; q = th * sn + sk * sn * .6
        W = dense(len(P), ('skirtF', sk * fr * (1 - sn * .6)), ('skirtB', sk * (1 - fr) * (1 - sn * .6)), ('thighL', th * l * (1 - sn)), ('thighR', th * (1 - l) * (1 - sn)), ('shinL', q * l), ('shinR', q * (1 - l))); up = Wb.copy(); leg = sum(up[:, BI[b]] for b in BONES if b[:-1] in ('thigh', 'shin', 'foot', 'hip', 'thSw', 'kne'))
        for b in BONES:
            if b[:-1] in ('thigh', 'shin', 'foot', 'hip', 'thSw', 'kne'): up[:, BI[b]] = 0
        up[:, BI['hips']] += leg; return W + up * (1 - t)[:, None]
    return f
def cloak_w(P, Wb):
    x, y, z = P.T; a = ss(1.42, 1.25, y); b = ss(1.12, .84, y); c = ss(.74, .46, y); s = ss(1.36, 1.42, y) * ss(.08, .2, np.abs(x)); L = x > 0
    return dense(len(P), ('chest', (1 - a) * (1 - s * .6)), ('clavL', (1 - a) * s * .6 * L), ('clavR', (1 - a) * s * .6 * ~L), ('cloak1', a * (1 - b)), ('cloak2', b * (1 - c)), ('cloak3', c))
def rigid_w(*pairs):
    """plate and hats: fixed bones, e.g. rigid_w(('head', 1))"""
    return lambda P, Wb: dense(len(P), *[(b, np.full(len(P), w)) for b, w in pairs])

# ------------------------------------------------------------------ finishing: normals, weights, occlusion, wear, body hiding, file
def weld_normals(P, T, tol=2e-4):
    k = np.round(P / tol).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros((inv.max() + 1, 3))
    for i in range(3): np.add.at(N, inv[T[:, i]], f)
    return unit(N)[inv], inv
def bvh(P, T): return BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(i) for i in t) for t in T], epsilon=0)
def occlusion(P, N, trees, rays=14, dist=.22, seed=1):
    """open sky fraction 0..1 from short rays against the body and the garment itself"""
    r = np.random.default_rng(seed); ao = np.ones(len(P)); D = unit(r.standard_normal((rays, 3)))
    for i in range(len(P)):
        n = N[i]; o = Vector(P[i] + n * .004); h = 0.; tot = 0.
        for d in D:
            c = d @ n
            if c < 0: d = -d; c = -c
            if c < .15: continue
            tot += c; dv = Vector(d)
            for t in trees:
                hit = t.ray_cast(o, dv, dist)
                if hit[0] is not None: h += c * (1 - .6 * hit[3] / dist); break
        ao[i] = 1 - h / max(tot, 1e-6)
    return ao
def hidden(tree, dist=.035, erode=2, also=None):
    """base vertices that lie under the garment (ray along the normal hits cloth within dist), minus a margin at every opening"""
    B = body(); h = np.zeros(B.n, bool)
    for i in np.where(B.skin)[0]:
        hit = tree.ray_cast(Vector(B.X[i] - B.Ns[i] * .001), Vector(B.Ns[i]), dist); h[i] = hit[0] is not None
    if also is not None: h &= also
    f = h.astype(float)
    for _ in range(erode): f = np.where((B.nb @ f) > .999, f, 0)
    return f > .5
def pack(M, lod0_trees=None):
    """merged Mesh -> arrays of one LOD (vertices split at uv seams)"""
    B = body(); key = np.concatenate([M.T.reshape(-1, 1), np.round(M.UV.reshape(-1, 2) * 2000).astype(np.int64), np.round(M.PU.reshape(-1, 2) * 4000).astype(np.int64)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = M.T.ravel()[first]; T = inv.reshape(-1, 3)
    P = M.P[src]; N, wi_ = weld_normals(P, T); Wb = (B.W[M.ids[src]] * M.bw[src][..., None]).sum(1); W = Wb.copy()
    for a, b, f in M.wf:
        if f is not None: m = (src >= a) & (src < b); W[m] = f(P[m], Wb[m])
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); wi, ww = top4(W)
    trees = (lod0_trees or []) + [bvh(P, T)]; ao = occlusion(P, N, trees) * M.AO[src]
    # wear: ridges rub bright, hollows hold dirt. Signed curvature from the welded neighbourhood
    nw = wi_.max() + 1; acc = np.zeros((nw, 3)); cnt = np.zeros(nw)
    for i in range(3):
        for j in (1, 2): np.add.at(acc, wi_[T[:, i]], P[T[:, (i + j) % 3]]); np.add.at(cnt, wi_[T[:, i]], 1)
    cur = ((P - (acc / np.maximum(cnt, 1)[:, None])[wi_]) * N).sum(1); we = np.clip(.5 + cur * 28, 0, 1)
    return dict(P=P, N=N, T=T, ids=M.ids[src], bw=M.bw[src], uv=M.UV.reshape(-1, 2)[first], pu=M.PU.reshape(-1, 2)[first], sl=M.SL[src], ao=ao, we=we, wi=wi, ww=ww)
def q255(w):
    q = np.floor(w * 255 + .5); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); return q.astype(np.uint8)
def save_garment(name, build, slots, layer=1, hide=.035, erode=2, hide_sel=None, keep=False, lods=3, extra=None):
    """build(lod) -> list of Mesh. slots: [{name, fabric, color?, pattern?, main?}] (Mesh.slot indexes it). layer: inner 0 .. outer 9 (an outer garment culls what it covers of inner ones).
    hide: how far above the skin cloth still counts as covering it (0 = never hide skin). hide_sel: per-base-vertex bool, only these may be hidden."""
    B = body(); AR, meta = {}, {'layer': layer, 'lods': lods, 'slots': slots, 'kind': 'garment', **({'keep': True} if keep else {}), **(extra or {})}; btree = bvh(B.X, B.T); scale = None
    for L in range(lods):
        M = merge([m for m in build(L) if len(m.T)]); d = pack(M, [btree]); q = f'g{L}_'
        if L == 0:
            scale = float(np.abs(d['P']).max()) * 1.02 / 32767; meta['posScale'] = scale
            if hide: h = hidden(bvh(d['P'], d['T']), hide, erode, hide_sel); AR['hide'] = np.packbits(h, bitorder='little'); print('  hides', int(h.sum()), 'skin vertices')
        AR[q + 'pos'] = np.round(d['P'] / scale).clip(-32767, 32767).astype(np.int16); AR[q + 'id'] = d['ids'].astype(np.uint16); AR[q + 'bw'] = q255(d['bw']); AR[q + 'nrm'] = np.round(d['N'] * 127).astype(np.int8); AR[q + 'ix'] = d['T'].astype(np.uint16 if len(d['P']) < 65536 else np.uint32)
        AR[q + 'sl'] = d['sl'].astype(np.uint8); AR[q + 'uv'] = np.round((d['uv'] + 4) * 4096).clip(0, 65535).astype(np.uint16); AR[q + 'pu'] = np.round(np.clip(d['pu'], 0, 1) * 65535).astype(np.uint16); AR[q + 'ao'] = np.round(d['ao'] * 255).astype(np.uint8); AR[q + 'we'] = np.round(d['we'] * 255).astype(np.uint8); AR[q + 'wi'] = d['wi']; AR[q + 'ww'] = d['ww']
        print(f'  {name} lod{L}: {len(d["T"])} tris, {len(d["P"])} verts')
    n = save(f'{OUT}/g_{name}.hmz', meta, AR); print(f'g_{name}.hmz', n // 1024, 'KB'); return n

# ------------------------------------------------------------------ hair
def scatter(sel, n, seed=1, thr=.5):
    """n random points on the skin where the per-vertex field sel > thr -> (points, normals, sel value)"""
    B = body(); r = np.random.default_rng(seed); T = B.T[(sel[B.T] > thr).all(1)]; a = np.linalg.norm(np.cross(B.X[T[:, 1]] - B.X[T[:, 0]], B.X[T[:, 2]] - B.X[T[:, 0]]), axis=1); t = T[r.choice(len(T), n, p=a / a.sum())]; u, v = r.random(n), r.random(n); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; w = np.stack([1 - u - v, u, v], 1)
    return (B.X[t] * w[..., None]).sum(1), unit((B.Ns[t] * w[..., None]).sum(1)), (sel[t] * w).sum(1)
def cards(roots, nrm, flow, length, width, segs=3, lift=lambda t: .002 + .006 * t, hug=1., gravity=0., col=None, seed=1, roll=.35, tone=None, grey=None, taper=.75, cols=8):
    """hair strips. roots/nrm (n,3); flow: fn(P, N) -> combing direction (made tangent here); length, width: (n,) metres; lift(t): height over the skin along the strip;
    hug 0..1: how long the strip keeps following the head before it hangs free; gravity: pull per step when free; col: sheet column per card (0..cols-1).
    -> Mesh with A: 'co' (tone, grey, depth, 0) and uv into hair.webp"""
    B = body(); r = np.random.default_rng(seed); n = len(roots); P = roots.copy(); N = nrm.copy(); pts = [P + N * lift(0.)]; nr = [N]; d = unit(flow(P, N)); d = unit(d - N * (d * N).sum(1, keepdims=True))
    for k in range(1, segs + 1):
        t = k / segs; P = P + d * (length / segs)[:, None]; free = t > hug
        tri, w, dist = closest_bary(P, B.X, B.T, k=12); S = (B.X[tri] * w[..., None]).sum(1); SN = unit((B.Ns[tri] * w[..., None]).sum(1))
        if free: P = P + np.array([0, -gravity * length.mean() / segs, 0]); out = ((P - S) * SN).sum(1); P = np.where((out < lift(t))[:, None], S + SN * lift(t), P); d = unit(d + np.array([0, -gravity, 0]))
        else: P = S; N = SN; d = unit(.5 * d + .5 * unit(flow(P, N))); d = unit(d - N * (d * N).sum(1, keepdims=True))
        pts.append(P + (SN * lift(t) if not free else 0)); nr.append(SN)
    pts = np.stack(pts, 1); nr = np.stack(nr, 1); tg = unit(np.gradient(pts, axis=1)); side = unit(np.cross(tg, nr)); a = (r.random(n) - .5) * 2 * roll; side = unit(side * np.cos(a)[:, None, None] + nr * np.sin(a)[:, None, None])
    tt = np.linspace(0, 1, segs + 1); wv = width[:, None] * (1 - (1 - taper) * tt[None] ** 2) * .5; Lp, Rp = pts - side * wv[..., None], pts + side * wv[..., None]; V = np.stack([Lp, Rp], 2).reshape(-1, 3); VN = np.repeat(unit(nr + tg * .0), 2, 1).reshape(-1, 3)
    col = r.integers(0, 4, n) if col is None else np.broadcast_to(col, (n,)); u0 = (col + .03) / cols; u1 = (col + .97) / cols; fl = r.random(n) < .5; ua = np.where(fl, u1, u0); ub = np.where(fl, u0, u1); UVv = np.stack([np.stack([np.repeat(ua[:, None], segs + 1, 1), np.tile(tt, (n, 1))], -1), np.stack([np.repeat(ub[:, None], segs + 1, 1), np.tile(tt, (n, 1))], -1)], 2).reshape(-1, 2)
    base = (np.arange(n) * (segs + 1) * 2)[:, None] + (np.arange(segs) * 2)[None]; a_, b_, c_, d_ = base, base + 1, base + 3, base + 2; T = np.concatenate([np.stack([a_, b_, c_], -1).reshape(-1, 3), np.stack([a_, c_, d_], -1).reshape(-1, 3)])
    tone = .35 + .3 * r.random(n) if tone is None else tone; grey = r.random(n) if grey is None else grey; dep = np.tile(.35 + .65 * tt, (n, 1)); co = np.stack([np.repeat(tone[:, None], segs + 1, 1), np.repeat(grey[:, None], segs + 1, 1), dep, np.zeros_like(dep)], -1); co = np.repeat(co[:, :, None], 2, 2).reshape(-1, 4)
    m = Mesh(V, T); m.A = {'co': co, 'uv': UVv, 'n': VN}; return m
def save_hair(name, build, lods=3, over=False, extra=None):
    """build(lod) -> list of card Meshes. over: keep under hats (beards, long hair that shows below)"""
    B = body(); AR, meta = {}, {'lods': lods, 'kind': 'hair', **({'over': True} if over else {}), **(extra or {})}; scale = None
    for L in range(lods):
        ms = build(L); o = 0; P, T, CO, UV, NN = [], [], [], [], []
        for m in ms: P.append(m.P); T.append(m.T + o); CO.append(m.A['co']); UV.append(m.A['uv']); NN.append(m.A['n']); o += len(m.P)
        P, T, CO, UV, NN = np.vstack(P), np.vstack(T), np.vstack(CO), np.vstack(UV), np.vstack(NN); tri, w, d = closest_bary((P[0::2] + P[1::2]) / 2, B.X, B.T, k=12); w = np.round(w * 31) / 31; w[np.arange(len(w)), w.argmax(1)] += 1 - w.sum(1); tri, w = np.repeat(tri, 2, 0), np.repeat(w, 2, 0); q = f'g{L}_'     # both edges of a card share one binding: smaller file, no shear
        if L == 0: scale = float(np.abs(P).max()) * 1.02 / 32767; meta['posScale'] = scale
        p16 = np.round(P / scale).astype(np.int64); Lf = p16[0::2]; pk = np.concatenate([np.diff(Lf, axis=0, prepend=0), p16[1::2] - Lf]).astype(np.int16).T.copy()     # left edge as steps, then the card's width; byte planes zip well
        AR[q + 'pk'] = pk.view(np.uint8).reshape(-1, 2).T.copy().ravel(); AR[q + 'id'] = tri[0::2].astype(np.uint16); AR[q + 'bw'] = q255(w)[0::2]; AR[q + 'di'] = np.diff(T.astype(np.int64).ravel(), prepend=0).astype(np.int16); AR[q + 'co'] = np.round(CO.clip(0, 1) * 255).astype(np.uint8)[0::2]; AR[q + 'uv'] = np.round(UV.clip(0, 1) * 65535).astype(np.uint16)     # normals and skin weights follow from id/bw at run time (unpackHair in human.js)
        print(f'  {name} lod{L}: {len(T)} tris')
    n = save(f'{OUT}/h_{name}.hmz', meta, AR); print(f'h_{name}.hmz', n // 1024, 'KB'); return n
