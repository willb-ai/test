"""Bakes game/assets/people/light.hmz: how the body shades itself. For every base vertex the share of each direction that is not blocked by nose, brow, chin, ears, arms ... is ray cast on the template
and fitted with a quadratic  V(w) = c + b.w + w'Mw  (10 numbers) over the hemisphere above the skin. The skin shader asks it for the sun, every fire and the sky, so eye sockets, nostrils and the
underside of the chin are dark in any light without a fine shadow map. Run after body.py: <bpy python> tools/blender/light.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import *
import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
t = np.load(f'{CACHE}/template.npz'); X, Q, used, W = t['X0'], t['Q'], t['used'], t['W']; T = tris(Q); N = normals(X, T); skin = np.zeros(len(X), bool); skin[np.unique(Q)] = True
bv = BVHTree.FromPolygons(X.tolist(), T.tolist()); n = 420; i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)
F = np.stack([np.ones(n), *D.T, D[:, 0] ** 2, D[:, 1] ** 2, D[:, 2] ** 2, D[:, 0] * D[:, 1], D[:, 1] * D[:, 2], D[:, 0] * D[:, 2]], 1)
FAR = .45; out = np.zeros((len(used), 10)); ao = np.ones(len(used)); reg = np.diag([1e-3, .02, .02, .02] + [.02] * 6); arm = W[:, [BI[b] for b in BONES if b[:-1] in ('upperArm', 'foreArm', 'hand', 'elb', 'wr', 'upSw', 'foreSw', 'shl') or b in FINGERS]].sum(1) > .5; out[:, 0] = 1
for k, v in enumerate(used):
    if not skin[v]: continue
    nn = N[v]; c = D @ nn; w = np.clip(c + .05, 0, 1); ids = np.where(w > 0)[0]; o = Vector((X[v] + nn * .0012).tolist()); vis = np.ones(n); far = .16 if arm[v] else FAR
    for j in ids:
        h = bv.ray_cast(o, Vector(D[j].tolist()), far)
        if h[0] is not None: vis[j] = 0 if h[3] < far * .6 else .5
    A = F[ids] * np.sqrt(w[ids])[:, None]; y = (vis[ids] - 1) * np.sqrt(w[ids]); s = np.linalg.solve(A.T @ A + reg, A.T @ y); s[0] += 1; out[k] = s; ao[k] = (vis * np.clip(c, 0, 1)).sum() / np.clip(c, 0, 1).sum()
# curvature: + ridge, - hollow (metres^-1 squashed), for oil on the ridges and grime, blood and softness in the hollows
nb = adjacency(len(X), Q); S = X.copy()
for _ in range(6): S = .5 * S + .5 * (nb @ S)
cu = ((X - S) * N).sum(1)[used]; cu = np.clip(cu / .0035, -1, 1)
full = np.zeros((len(X), 10)); full[:, 0] = 1; full[used] = out; fa = np.ones(len(X)); fa[used] = ao   # one pass of smoothing hides the sampling
for _ in range(2): full = .5 * full + .5 * (nb @ full); fa = .6 * fa + .4 * (nb @ fa)
out, ao = np.where(skin[used][:, None], full[used], out), np.where(skin[used], fa[used], ao)
out = np.clip(out, -4, 4); print('coef range', np.abs(out).max(0).round(2), 'ao', np.percentile(ao, [1, 10, 50]))
A = {'sh': np.round(out / 4 * 127).astype(np.int8), 'ao': np.round(ao * 255).astype(np.uint8), 'cu': np.round(cu * 127).astype(np.int8)}; print(save(f'{OUT}/light.hmz', {'scale': 4}, A) // 1024, 'KB')
