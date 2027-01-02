"""Scans grow a skin between the sleeve and the coat wherever the two nearly touch. mend() parts them: says for every point which side it belongs to (shortest way along the surface),
cuts between the two up to the real armpit, closes both sides with new cloth and leaves a gusset under the arm."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from hero_lib import ss, unit
ARM = ('upSw', 'upperArm', 'elb', 'foreArm', 'foreSw', 'wr', 'hand', 'th1', 'th2', 'th3', 'ix1', 'ix2', 'ix3', 'md1', 'md2', 'md3', 'rg1', 'rg2', 'rg3', 'pk1', 'pk2', 'pk3')
def mend(V, W, T, UV, inv, first, P, BI, drop=.085, lum=None, cloth=None):
    """V, W, UV per split vertex. P joints. drop: how far under the shoulder joint the true armpit is. -> dict(T, and the added vertices: src = old vertex each one copies or -1, V, W, UV, inv ids)"""
    U = V[first]; w = W[first].copy(); F = inv[T]; n = len(U); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); el = np.linalg.norm(U[E[:, 0]] - U[E[:, 1]], axis=1) + 1e-6
    G = coo_matrix((np.r_[el, el], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); G.data = np.maximum(G.data, 1e-6); gone = np.zeros(len(T), bool); side = np.zeros(n, np.int8); low = np.zeros(n); AI = {}
    for S, sg in (('L', 1), ('R', -1)):
        p = P[BI['upperArm' + S]]; ai = np.array([BI[b + S] for b in ARM]); oi = np.setdiff1d(np.arange(w.shape[1]), np.r_[ai, BI['shl' + S]]); wa = w[:, ai].sum(1); half = U[:, 0] * sg > .02; a = (wa > .5) & half
        if cloth is not None: a &= ~(cloth & (np.linalg.norm(U - p, axis=1) < .26))
        # islands: a sleeve's loose tip that lies on the coat is still sleeve
        for lab in (1, 0, 1, 0):
            m = np.nonzero((a == lab) & half)[0]; _, c = connected_components(G[m][:, m], directed=False); k = np.bincount(c); big = k.argmax(); isl = m[c != big]; a[isl] = not lab; print(' islands', S, lab, len(isl))
        sa = np.nonzero(a & (wa > .9) & half)[0]; st = np.nonzero(~a & ((wa < .1) | (cloth if cloth is not None else False)) & half)[0]; da = dijkstra(G, indices=sa, min_only=True, limit=.3); dt = dijkstra(G, indices=st, min_only=True, limit=.3); arm = np.where(half, da < dt, False) ; arm[sa] = True; arm[st] = False
        s = ss(p[1] - drop + .03, p[1] - drop - .01, U[:, 1]) * half; near = np.minimum(da, dt) < .29
        for lab, idx, seeds in ((True, ai, sa), (False, oi, st[wa[st] < .1])):
            k = np.nonzero((arm == lab) & (s > 0) & near)[0]; own = w[k][:, idx].sum(1); _, j = cKDTree(U[seeds]).query(U[k]); q = np.zeros((len(k), w.shape[1])); q[:, idx] = np.where((own > .25)[:, None], w[k][:, idx] / np.maximum(own, 1e-6)[:, None], 0); r = w[seeds[j]].copy(); mask = np.zeros(w.shape[1], bool); mask[idx] = True; r[:, ~mask] = 0; z_ = r.sum(1) < 1e-4; r[z_, BI['upperArm' + S] if lab else BI['chest']] = 1; r /= np.maximum(r.sum(1, keepdims=True), 1e-6); q = np.where((own > .25)[:, None], q, r)
            w[k] = w[k] * (1 - s[k])[:, None] + q * s[k][:, None]
        la = arm[F]; mix = la.any(1) & ~la.all(1); gone |= mix & (s[F].max(1) > .55); side[arm & half] = 1 if sg > 0 else 2; low = np.maximum(low, s); AI[S] = ai
    # crumbs the cut leaves
    keep = np.nonzero(~gone)[0]; f = F[keep]; g = coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)); _, c = connected_components(g, directed=False); _, c0 = connected_components(G, directed=False); k = np.bincount(c[f[:, 0]], minlength=c.max() + 1); k0 = np.bincount(c0[F[:, 0]], minlength=c0.max() + 1); crumb = (k[c[f[:, 0]]] < 60) & (k0[c0[f[:, 0]]] >= 60); gone[keep[crumb]] = True
    Tk = T[~gone]; Fk = F[~gone]; key = lambda a, b: a.astype(np.int64) * n + b; kept = key(np.r_[Fk[:, 0], Fk[:, 1], Fk[:, 2]], np.r_[Fk[:, 1], Fk[:, 2], Fk[:, 0]]); Fg = F[gone]; A = np.r_[Fg[:, 0], Fg[:, 1], Fg[:, 2]]; B = np.r_[Fg[:, 1], Fg[:, 2], Fg[:, 0]]; h = np.isin(key(B, A), kept); A, B = A[h], B[h]; nx = {}
    for a, b in zip(A, B): nx.setdefault(int(a), []).append(int(b))
    loops = []
    while nx:
        a0 = next(iter(nx)); L = [a0]; a = a0
        while a in nx:
            b = nx[a].pop(); 
            if not nx[a]: del nx[a]
            if b == a0: break
            if b in L: L = L[:L.index(b) + 1]; a = b; continue
            L.append(b); a = b
        if len(L) > 2: loops.append(L)
    nv, nw, nuv, ni, src, nt = [], [], [], [], [], []; o = len(V); cu = n; rep = first
    for L in loops:
        L = np.array(L); lab = side[L]; C = {}; uv0 = {}
        for s in np.unique(lab):
            q = L[lab == s]; c = U[q].mean(0); top = U[L][:, 1].max()
            if len(np.unique(lab)) > 1: c[1] = .35 * c[1] + .65 * top # both sides reach up towards the armpit
            ww = w[q].mean(0); ww /= ww.sum(); uv = UV[rep[q]]; uv0[s] = uv[np.argsort(lum[rep[q]])[len(q) // 3]] if lum is not None else uv[len(q) // 2]
            C[s] = (len(nv) + o, c, ww); nv.append(c); nw.append(ww); nuv.append(uv0[s]); ni.append(cu); cu += 1; src.append(-1)
        idx = []
        for v, s in zip(L, lab): idx.append(len(nv) + o); nv.append(U[v]); nw.append(w[v]); nuv.append(uv0[s]); ni.append(v); src.append(rep[v])
        for i in range(len(L)):
            j = (i + 1) % len(L); ca, cb = C[lab[i]][0], C[lab[j]][0]; nt.append((idx[i], idx[j], ca) if ca == cb else (idx[i], idx[j], cb))
            if ca != cb: nt.append((idx[i], cb, ca))
    print('mend: cut %d triangles, %d openings closed with %d (largest rim %d)' % (gone.sum(), len(loops), len(nt), max([len(l) for l in loops] + [0])))
    nt = np.array(nt, int).reshape(-1, 3); return dict(T=np.concatenate([Tk, nt.astype(T.dtype)]), w=w, V=np.array(nv).reshape(-1, 3), W=np.array(nw).reshape(-1, W.shape[1]), UV=np.array(nuv).reshape(-1, 2), inv=np.array(ni, int), src=np.array(src, int), cut=int(gone.sum()))
def apply(r, g, lum=None, drop=.085, cloth=None):
    """r: the rig file's arrays, g: the scan. Both grow by the new cloth"""
    from mhlib import BONES
    BI = {b: i for i, b in enumerate(BONES)}; V, W = r['V'], r['W'].astype(float); m = mend(V, W, r['T'], r['UV'], r['inv'], r['first'], r['P'], BI, drop, lum, cloth); n0 = len(r['first']); new = m['inv'] >= n0
    W = np.concatenate([m['w'][r['inv']], m['W']]); inv = np.concatenate([r['inv'], m['inv']]); first = np.concatenate([r['first'], len(V) + np.nonzero(new)[0]]); V2 = np.concatenate([V, m['V']]); s = m['src']; d = (r['V'] - r['Vsrc']); near = cKDTree(V).query(m['V'])[1]; Vs = np.concatenate([r['Vsrc'], m['V'] - d[np.where(s >= 0, s, near)]])
    t = m['T'][-(len(m['T']) - (len(r['T']) - m['cut'])):] if len(m['V']) else np.zeros((0, 3), int); fn = np.cross(V2[t[:, 1]] - V2[t[:, 0]], V2[t[:, 2]] - V2[t[:, 0]]); Nn = np.zeros((len(V2), 3))
    for i in range(3): np.add.at(Nn, t[:, i], fn)
    N = np.concatenate([r['N'], unit(Nn[len(V):] + 1e-12)]); UV = np.concatenate([r['UV'], m['UV']]); r.update(V=V2, Vsrc=Vs, N=N.astype(r['N'].dtype), UV=UV.astype(r['UV'].dtype), W=W, T=m['T'], inv=inv, first=first); g['UV'] = np.concatenate([g['UV'], m['UV'].astype(g['UV'].dtype)]); g['T'] = m['T']; return r
