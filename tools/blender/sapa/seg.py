# colour + position -> parts (random walker), on welded vertices in rig space. -> seg.npz
from common import *
from scipy.sparse import coo_matrix, diags; from scipy.sparse.linalg import cg
P, N0, UV, T, j, b, off = glb(); al, nr, mr = images(j, b, off); S = al.shape[0]
bc = np.array([[1/3, 1/3, 1/3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]); uv = np.einsum('kb,mbi->mki', bc, UV[T]); ix = (uv[..., 0] * S).astype(int).clip(0, S - 1); iy = (uv[..., 1] * S).astype(int).clip(0, S - 1)
c = np.median(al[iy, ix], 1); m = np.median(mr[iy, ix], 1)
k = np.round(P * 1e5).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V0 = P[first]; F = inv[T]; n = len(V0); x, y, z = V0[F].mean(1).T
v = c.max(1); r, g, bl = c.T; sat = (v - c.min(1)) / np.maximum(v, 1e-3)
# labels: 0 dark cloth 1 tunic 2 skin 3 gold 4 emerald 5 fringe 6 feather 7 hair 8 leather 9 belt
L = np.zeros(len(F), int); L[(r - g > .045) & (v < .28) & (r - bl > 0) & (r / np.maximum(g, .01) > 2.1)] = 1; L[(v > .33) & (r > g * 1.1) & (g > bl * .95) & (y < .62)] = 2; L[(v > .25) & (r > g) & (y > .4)] = 2; L[m[:, 2] > .35] = 3
L[(g > r * 1.25) & (g > bl) & (g > .15) & (y > .3) & (y < .62)] = 4; L[(r > .3) & (r > g * 2.6)] = 5; L[(L == 5) & (y < .55)] = 1; L[(y > .8) & (v > .28) & (sat < .3)] = 6; L[y > .865] = 6; L[(v < .24) & (y > .53) & (L == 0)] = 7
L[(y < -.78) & (v < .33) & (np.abs(x) < .28) & (z > -.02) & (L == 0)] = 8; L[(y < .05) & (y > -.03) & (np.abs(x) < .21) & (z > -.16) & (z < .25) & (L != 0)] = 9
V = rigspace(V0); cn = np.zeros((n, 3)); w = np.zeros(n); lab = np.zeros((n, 11))
for i in range(3): np.add.at(cn, F[:, i], c); np.add.at(w, F[:, i], 1); np.add.at(lab, (F[:, i], L), 1)
cn /= w[:, None]; lab /= w[:, None]; N = vnormals(V, F); x, y, zz = V.T; ax = np.abs(x); S_ = np.zeros((n, 8), bool); dom = lab.argmax(1); pure = lab.max(1) > .9; ratio = cn[:, 0] / np.maximum(cn[:, 1], .01)
S_[:, 0] = pure & (dom == 0) & ((ax > .3) | (y < .42) | ((zz < -.14) & (N[:, 2] < -.3)) | ((zz < -.11) & (N[:, 2] > .4) & (y < 1.3))) & (y < 1.46)
back = (ax < .15) & (y > .5) & (y < 1.28) & (zz > -.15) & (zz < -.05) & (N[:, 2] < -.4)
S_[:, 1] = ((pure & (dom == 1) & (ratio > 2.7) & (y > .47) & (y < 1.38) & (ax < .24)) | back | (pure & (dom == 9) & (ax < .2) & (zz > -.05)) | ((dom == 3) & (np.abs(y - 1.0) < .02) & (ax < .2))) & ~S_[:, 0]
sk = pure & ((dom == 2) | (dom == 3)) & (ax > .2) & (y > .7) & (y < 1.33) & (zz > -.12); S_[:, 2] = sk & (x > 0); S_[:, 3] = sk & (x < 0)
S_[:, 4] = pure & ((dom == 2) | (dom == 8) | (dom == 3)) & (y < .45) & (ax < .25) & (zz > -.14) & ~((ax > .2) & (y > .13)) & ~((zz < -.11) & (y > .1))
S_[:, 5] = y > 1.475; S_[:, 6] = pure & (dom == 4) & (y < 1.475); S_[:, 7] = (dom == 3) & (y > 1.19) & (y < 1.36) & (ax < .09) & (zz > .08); S_[:, 5] |= pure & (dom == 2) & (y > 1.4) & (ax < .07)
S_[S_.sum(1) > 1] = 0; seed = S_.any(1); cls = S_.argmax(1); e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); a, b = e.T
nc = cn / (cn.sum(1)[:, None] + .02); d = np.linalg.norm(nc[a] - nc[b], axis=1) * 4 + np.abs(cn[a] - cn[b]).max(1) * 1.2; wt = np.exp(-(d * 6) ** 2 - (1 - (N[a] * N[b]).sum(1)) * 1.5) + 1e-3
A = coo_matrix((np.r_[wt, wt], (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr(); Lp = (diags(np.asarray(A.sum(1)).ravel()) - A).tocsr(); u = ~seed; Luu = Lp[u][:, u]; Bm = -Lp[u][:, seed]; X = np.zeros((n, 8)); X[seed, cls[seed]] = 1; M = diags(1 / Luu.diagonal())
for q in range(8): X[u, q] = cg(Luu, Bm @ X[seed, q], M=M, rtol=1e-4, maxiter=800)[0]
np.savez(TMP + 'seg.npz', V=V, F=F, N=N, X=X, cn=cn, lab=lab, L=L, inv=inv); print('parts', np.bincount(X.argmax(1)))
