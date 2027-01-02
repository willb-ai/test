# He sits down: cloth simulation (position based, on clustered nodes) of mantle and tunic while the skeleton goes from the A-pose to the throne; stored as one morph in bind space. -> sit.npz
from common import *; from mhlib import BONES, BI; from scipy.spatial import cKDTree; from scipy.spatial.transform import Rotation as RT, Slerp; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
z = np.load(TMP + 'rig.npz'); V, F, N, W, own, R, P = [z[k] for k in ('V', 'F', 'N', 'W', 'own', 'R', 'P')]; K = 1.74 / 1.7; J = json.load(open(TMP + 'sitpose.json')); rng = np.random.default_rng(2)
M1 = np.array([np.array(J[b]).reshape(4, 4).T for b in BONES]); M0 = np.tile(np.eye(4), (len(BONES), 1, 1)); M0[:, :3, :3] = R; M0[:, :3, 3] = P * K; hips1 = M1[BI['hips'], :3, 3]; M0[:, 2, 3] += hips1[2]; B0 = M0.copy(); B0[:, 2, 3] -= hips1[2]; Binv = np.linalg.inv(B0)
def bones(t): o = np.tile(np.eye(4), (len(BONES), 1, 1)); q = RT.from_matrix(M0[:, :3, :3]).inv() * RT.from_matrix(M1[:, :3, :3]); o[:, :3, :3] = (RT.from_matrix(M0[:, :3, :3]) * RT.from_rotvec(q.as_rotvec() * t)).as_matrix(); o[:, :3, 3] = M0[:, :3, 3] * (1 - t) + M1[:, :3, 3] * t; return o
def lbs(X, W, M): S = np.einsum('vb,bij->vij', W, M @ Binv); return np.einsum('vij,vj->vi', S[:, :3, :3], X) + S[:, :3, 3], S
ids = np.nonzero((own == 0) | ((own == 1) & (V[:, 1] < 1.1)))[0]; rm = np.full(len(V), -1); rm[ids] = np.arange(len(ids)); f = rm[F]; f = f[(f >= 0).all(1)]; X = V[ids] * K; Nn = vnormals(X, f); w = W[ids].astype(float); o = own[ids]; n = len(ids)
e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); el = np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1) + 1e-6; G = coo_matrix((np.r_[el, el], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
# nodes: one per voxel and facing, then geodesic clusters
h = .024; key = np.c_[np.floor(X / h), o, (Nn > 0) @ [1, 2, 4] * (np.abs(Nn).max(1) > 0)].astype(int); _, nid = np.unique(key[:, :4], axis=0, return_index=True); ctr = np.sort(nid); d, pr, lab = dijkstra(G, indices=ctr, min_only=True, return_predecessors=True); lab = np.searchsorted(ctr, lab.clip(0)); ok = np.isfinite(d); m = len(ctr); print('verts', n, 'nodes', m, 'loose', (~ok).sum())
x0 = np.zeros((m, 3)); c = np.bincount(lab[ok], minlength=m)[:, None]; np.add.at(x0, lab[ok], X[ok]); x0 /= np.maximum(c, 1); wn = w[ctr]; on = o[ctr]
ce = np.sort(np.stack([lab[e[:, 0]], lab[e[:, 1]]], 1), 1); ce = np.unique(ce[ce[:, 0] != ce[:, 1]], axis=0); A = coo_matrix((np.ones(len(ce) * 2), (np.r_[ce[:, 0], ce[:, 1]], np.r_[ce[:, 1], ce[:, 0]])), (m, m)).tocsr(); A2 = (A @ A).tocoo(); k = (A2.row < A2.col); be = np.stack([A2.row[k], A2.col[k]], 1); be = be[np.asarray(A[be[:, 0], be[:, 1]]).ravel() == 0]; be = be[rng.random(len(be)) < .5]
# the two skins of the thick source cloth stay together
Nc = Nn[ctr]; tr = cKDTree(x0); pairs = tr.query_pairs(.045, output_type='ndarray'); g = dijkstra(coo_matrix((np.linalg.norm(x0[ce[:, 0]] - x0[ce[:, 1]], axis=1), (ce[:, 0], ce[:, 1])), (m, m)), directed=False, limit=.12); g[~np.isfinite(g)] = 9; dv = x0[pairs[:, 1]] - x0[pairs[:, 0]]; dl = np.linalg.norm(dv, axis=1, keepdims=True); tie = pairs[((Nc[pairs[:, 0]] * Nc[pairs[:, 1]]).sum(1) < -.5) & (on[pairs[:, 0]] == on[pairs[:, 1]]) & (g[pairs[:, 0], pairs[:, 1]] > .09) & (((dv / dl) * Nc[pairs[:, 0]]).sum(1) < -.6)]; print('edges', len(ce), 'bend', len(be), 'ties', len(tie))
C = np.concatenate([ce, be, tie]); L0 = np.linalg.norm(x0[C[:, 0]] - x0[C[:, 1]], axis=1); stf = np.r_[np.full(len(ce), 1.), np.full(len(be), .12), np.full(len(tie), .5)]; yb = x0[:, 1] / K; pin = np.where(on == 0, ss(1.20, 1.32, yb), ss(.90, .955, yb)); free = pin < .999
# tethers: no point can be further from the shoulders than along the cloth
Gc = coo_matrix((np.linalg.norm(x0[ce[:, 0]] - x0[ce[:, 1]], axis=1), (ce[:, 0], ce[:, 1])), (m, m)); td, _, ts = dijkstra(Gc, directed=False, indices=np.nonzero(~free)[0], min_only=True, return_predecessors=True); hv = np.isfinite(td) & free; ts = ts.clip(0)
cnt = np.zeros(m); np.add.at(cnt, C[:, 0], stf); np.add.at(cnt, C[:, 1], stf); inv = free.astype(float)
bp = lambda M, b: M[BI[b], :3, 3]
def capsule(x, a, b, ra, rb, mask):
    d = b - a; t = np.clip(((x - a) @ d) / (d @ d), 0, 1); q = a + t[:, None] * d; v = x - q; l = np.linalg.norm(v, axis=1); r = ra + (rb - ra) * t; i = mask & (l < r); x[i] = q[i] + v[i] / np.maximum(l[i], 1e-5)[:, None] * r[i, None]; return i
def collide(x, xp, M, top):
    ck, tu = on == 0, on == 1; hit = np.zeros(m, bool)
    for S in 'LR': hit |= capsule(x, bp(M, 'thigh' + S), bp(M, 'shin' + S), .112, .100, tu) ; hit |= capsule(x, bp(M, 'thigh' + S), bp(M, 'shin' + S), .122, .108, ck); capsule(x, bp(M, 'shin' + S), bp(M, 'foot' + S), .088, .055, ck | tu); capsule(x, bp(M, 'upperArm' + S), bp(M, 'foreArm' + S), .082, .068, ck); capsule(x, bp(M, 'foreArm' + S), bp(M, 'hand' + S), .066, .056, ck)
    hp, ch = bp(M, 'hips'), bp(M, 'chest'); v = x - hp; i = ck & (v[:, 1] > -.10) & (v[:, 1] < .42); r = np.hypot(v[:, 0] / .215, (v[:, 2] - .02) / .215); j = i & (r < 1); x[j, 0] = hp[0] + v[j, 0] / np.maximum(r[j], .05); x[j, 2] = hp[2] + .02 + (v[j, 2] - .02) / np.maximum(r[j], .05)
    # seat block
    bx, bz = .255, .205; i = (x[:, 1] < top + .006) & (np.abs(x[:, 0]) < bx) & (np.abs(x[:, 2]) < bz); dx, dz, dy = bx - np.abs(x[:, 0]), bz - np.abs(x[:, 2]), top + .006 - x[:, 1]; up = i & (((dy < dx) & (dy < dz)) | tu); sx = i & ~up & (dx <= dz); sz = i & ~up & ~sx; x[up, 1] = top + .006; x[sx, 0] = np.sign(x[sx, 0]) * bx; x[sz, 2] = np.sign(x[sz, 2]) * bz
    fl = x[:, 1] < .008; x[fl, 1] = .008; fr = fl; x[fr, 0] += (xp[fr, 0] - x[fr, 0]) * .75; x[fr, 2] += (xp[fr, 2] - x[fr, 2]) * .75; hit |= up; x[hit, 0] += (xp[hit, 0] - x[hit, 0]) * .35; x[hit, 2] += (xp[hit, 2] - x[hit, 2]) * .35
x = x0 + [0, 0, hips1[2]]; v = np.zeros_like(x); dt = 1 / 60; ST = int(os.environ.get('ST', 210))
for s_ in range(ST):
    t = ss(0, 110, s_); M = bones(t); tgt, _ = lbs(x0, wn, M); xp = x.copy(); v[:, 1] -= 9.8 * dt; v *= .975; x = x + v * dt; top = min(.40, bp(M, 'hips')[1] - .105)
    for it in range(14):
        d = x[C[:, 1]] - x[C[:, 0]]; l = np.linalg.norm(d, axis=1) + 1e-9; i0, i1 = inv[C[:, 0]], inv[C[:, 1]]; g = (l - L0) / l / np.maximum(i0 + i1, 1e-6) * stf; u = d * g[:, None]; D = np.zeros_like(x)
        for a in range(3): D[:, a] = np.bincount(C[:, 0], u[:, a] * i0, m) - np.bincount(C[:, 1], u[:, a] * i1, m)
        x += D / np.maximum(cnt, 1)[:, None] * 1.7; d = x[hv] - tgt[ts[hv]]; l = np.linalg.norm(d, axis=1); k = np.minimum(1, td[hv] * 1.02 / np.maximum(l, 1e-6)); x[hv] = tgt[ts[hv]] + d * k[:, None]; x = x * (1 - pin[:, None]) + tgt * pin[:, None]
        if it % 3 == 1 or it == 13: collide(x, xp, M, top)
    v = (x - xp) / dt; sp = np.linalg.norm(v, axis=1, keepdims=True); v *= np.minimum(1, 3 / np.maximum(sp, 1e-6))
    if s_ % 30 == 0: print(s_, round(float(t), 2), 'speed', sp.mean().round(3), 'stretch', np.percentile(np.linalg.norm(x[ce[:, 1]] - x[ce[:, 0]], axis=1) / L0[:len(ce)], [5, 50, 95]).round(2), flush=True)
# node frames from the neighbourhood, then blend to the fine cloth
B2 = np.zeros((m, 3, 3)); r0, r1 = x0[ce[:, 1]] - x0[ce[:, 0]], x[ce[:, 1]] - x[ce[:, 0]]; O = np.einsum('ei,ej->eij', r1, r0); np.add.at(B2, ce[:, 0], O); np.add.at(B2, ce[:, 1], O)
for S, E_ in ((tie, .6),): r0, r1 = x0[S[:, 1]] - x0[S[:, 0]], x[S[:, 1]] - x[S[:, 0]]; O = np.einsum('ei,ej->eij', r1, r0) * E_; np.add.at(B2, S[:, 0], O); np.add.at(B2, S[:, 1], O)
for _ in range(2): B2 = B2 + (A @ B2.reshape(m, 9)).reshape(m, 3, 3) * .25
U_, s__, Vt = np.linalg.svd(B2); dt_ = np.sign(np.linalg.det(U_ @ Vt)); U_[:, :, 2] *= dt_[:, None]; Rn = U_ @ Vt
nb = [np.r_[i, A.indices[A.indptr[i]:A.indptr[i + 1]]][:12] for i in range(m)]; NB = np.full((m, 12), -1); 
for i, a in enumerate(nb): NB[i, :len(a)] = a
q = NB[lab]; mk = q >= 0; qq = q.clip(0); d = np.linalg.norm(X[:, None] - x0[qq], axis=2); wt = np.exp(-(d / .022) ** 2) * mk + 1e-9 * mk; wt /= wt.sum(1, keepdims=True); Y = (wt[..., None] * (np.einsum('vkij,vkj->vki', Rn[qq], X[:, None] - x0[qq]) + x[qq])).sum(1); Y[~ok] = lbs(X, w, M1)[0][~ok]
hz = hips1[2]; tb = (o == 1) & (Y[:, 1] < hips1[1] + .12); Y[tb, 2] = np.where(Y[tb, 2] < hz - .10, hz - .10 + .25 * (Y[tb, 2] - hz + .10), Y[tb, 2]); q_ = tb & (Y[:, 2] < hz); Y[q_, 0] = np.sign(Y[q_, 0]) * np.minimum(np.abs(Y[q_, 0]), .175 + .2 * (np.abs(Y[q_, 0]) - .175).clip(0))   # the back of the shirt is sat on, not worn over the mantle
cb = (o == 0) & (Y[:, 1] < hips1[1] + .10) & (np.abs(Y[:, 0]) < .27) & (Y[:, 2] > -.222) & (Y[:, 2] < .0); print('mantle inside the seat', cb.sum(), 'holes', len(f)); side = cb & (np.abs(Y[:, 0]) > .20) & (Y[:, 2] > -.17); Y[side, 0] = np.sign(Y[side, 0]) * .272; cb &= ~side; Y[cb, 2] = -.222 - .02 * (Y[cb, 2] + .222)
L, S = lbs(X, w, M1); Y[:, 1] = np.maximum(Y[:, 1], .003); bl = np.where(o == 0, 1 - ss(1.38, 1.43, V[ids][:, 1]), ss(.97, .93, V[ids][:, 1]))[:, None]; Y = Y * bl + L * (1 - bl); D = np.einsum('vij,vj->vi', np.linalg.inv(S[:, :3, :3] + np.eye(3) * 1e-6), Y - S[:, :3, 3]) - X; print('delta', np.abs(D).max(), np.percentile(np.abs(D).max(1), [50, 99]).round(3)); full = np.zeros_like(V); full[ids] = D / K
# the knees draw in under the cloth so they never come through
for s_ in 'LR':
    a, b = P[BI['thigh' + s_]], P[BI['shin' + s_]]; i = np.nonzero((own == 4) & ((V[:, 0] > 0) == (s_ == 'L')))[0]; d_ = b - a; t = np.clip(((V[i] - a) @ d_) / (d_ @ d_), 0, 1.12); q_ = a + t[:, None] * d_; full[i] = (q_ - V[i]) * (ss(.405, .47, V[i][:, 1]) * .38)[:, None]
Nt = vnormals(Y, f); Nb = np.einsum('vji,vj->vi', S[:, :3, :3], Nt); Nb /= np.linalg.norm(Nb, axis=1, keepdims=True) + 1e-9; DN = np.zeros_like(V); DN[ids] = (Nb - N[ids]) * bl; np.savez(TMP + 'sit.npz', D=full, DN=DN, Y=Y, f=f)
from PIL import Image
