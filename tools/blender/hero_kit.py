"""Head kits: everything needed to put a generated face on another man. hero_kit.py name ...  -> game/assets/people/hero/<name>_kit.hmz     (after hero_build.py)
The living face is a wrapped MakeHuman head, so the rest of that head (skull, ears, neck) is built here behind it, coloured from the face's own skin, and the wrapped template positions are kept:
js/chars/hero/kit.js reshapes the whole head with the sculpted people's morphs and fits their hair, beards and hats to it.
  mh_i, mh_p   template vertices of the head and where they lie on this man          f_i, f_b   face part vertex -> three template vertices + weights
  s_* skull, dense, drawn with the face (LOD0)      h_* the whole head, coarse, coloured per vertex (LOD1 and further)"""
from hero_lib import *
from hero_chars import CH
import hero_face as hf, mhlib as mh, pickle, gzip
from mhlib import BONES
from hero_rig import BI, pack_w
from hero_tex import LUM, gaussian_filter
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
def read(p):
    TY = dict(i8='i1', u8='u1', i16='<i2', u16='<u2', i32='<i4', u32='<u4', f32='<f4'); b = gzip.decompress(open(p, 'rb').read()); n = int.from_bytes(b[4:8], 'little'); H = json.loads(b[8:8 + n]); return H, {k: np.frombuffer(b, TY[t], int(np.prod(s)), 8 + n + o).reshape(s) for k, t, s, o in H['arrays']}
def part(H, A, name):
    p = next(e for e in H['parts'] if e['name'] == name); n = p['n']
    def un(a, k): a = a.reshape(2, k, n).astype(np.int64); return np.cumsum(a[0] | a[1] << 8, 1) & 65535
    q = un(A[name + '_pos'], 3); V = np.where(q > 32767, q - 65536, q).T * H['scale']; return V, un(A[name + '_uv'], 2).T / 65535, A[name + '_mat'].reshape(4, n).T
def kit(name):
    fc = CH[name]['face']; f, k = pickle.load(open(TMP + name + '_face.pkl', 'rb')); r = np.load(TMP + name + '_rig.npz'); B = hf.Body(); V0 = B.a['pos'] * B.m['posScale']; Q = B.a['quads'].astype(int); X = k['X'].copy(); T = k['XT']; W = k['W']
    first = r['first']; U = r['Vsrc'][first]; tr = (r['V'][first] - U)[np.linalg.norm(U - k['eye']['L']['c'], axis=1) < .05].mean(0); H, A = read(HERO + name + '.hmz'); FV, FU, FM = part(H, A, 'face'); FM = FM / 255.
    hd = W[:, [BI[b] for b in ('head', 'neck', 'jaw', 'eyeL', 'eyeR')]].sum(1); skin = np.zeros(len(X), bool); skin[np.unique(Q)] = True; d = cKDTree(FV - tr).query(X)[0]; inface = (d < .0022) & skin & (hd > .5) & (X[:, 2] > .0)
    # the head behind the face: the template's own, brought over by the best affine of the face, what is left of the difference fading away from its edge. No helmet, no hair of the scan gets in
    i = np.nonzero(inface & (V0[:, 1] > 1.47))[0]; c0, c1 = V0[i].mean(0), X[i].mean(0); G = np.linalg.lstsq(V0[i] - c0, X[i] - c1, rcond=None)[0]; u_, s_, v_ = np.linalg.svd(G); G = u_ @ np.diag(s_.clip(.96, 1.05)) @ v_
    P = (V0 - c0) @ G + c1; res = X - P; h = np.nonzero(skin & (hd > .05))[0]; bdv = np.nonzero(inface)[0]; kd = cKDTree(V0[bdv]); dd, jj = kd.query(V0[h], 24); w = np.exp(-(dd - dd[:, :1]) ** 2 / (2 * .010 ** 2)); w /= w.sum(1, keepdims=True); e = np.einsum('kj,kjc->kc', w, res[bdv][jj]) * np.exp(-dd[:, :1] ** 2 / (2 * .030 ** 2)); P2 = X.copy(); P2[h] = np.where(inface[h][:, None], X[h], P[h] + e)
    adj = coo_matrix((np.ones(len(Q) * 8), (np.r_[Q.ravel(), np.roll(Q, -1, 1).ravel()], np.r_[np.roll(Q, -1, 1).ravel(), Q.ravel()])), (len(X),) * 2).tocsr(); deg = np.maximum(np.asarray(adj.sum(1)).ravel(), 1); ed = (dd[:, 0] < .018) & ~inface[h]
    for _ in range(6): P2[h[ed]] = .5 * P2[h[ed]] + .5 * ((adj @ P2) / deg[:, None])[h[ed]]
    X = P2 + tr; print(name, 'skull: inside the face', inface.sum(), 'head', len(h), 'scale', s_.round(3))
    # ---- colours: the skin of the face runs on over ears, skull and neck
    im = np.asarray(Image.open(HERO + name + '_f_col.webp').convert('RGB')).astype(float) / 255; S = len(im); im = gaussian_filter(im, (5, 5, 0)) if S >= 1024 else im; fcol = im[(FU[:, 1] * S).astype(int).clip(0, S - 1), (FU[:, 0] * S).astype(int).clip(0, S - 1)]; okc = (FM[:, 0] > .75) & (FM[:, 3] < .1); med = np.median(fcol[okc & (FV[:, 2] > .05)], 0); med = med + (med @ LUM - med) * .22; kc = cKDTree(FV[okc]); dn, jn = kc.query(X[h], 12); cb = fcol[okc][jn].mean(1); cb = med * np.clip((cb @ LUM / (med @ LUM))[:, None] * (cb / cb.mean(1, keepdims=True)) / (med / med.mean()), .72, 1.25); anchor = dn[:, 0] < .004; C = np.tile(med, (len(X), 1)); C[h] = cb
    L = np.full(len(X), False); L[h[~anchor]] = True
    for _ in range(300): C[L] = ((adj @ C) / deg[:, None])[L]
    m = B.a['mask'] / 255. if 'mask' in B.a else np.zeros((len(X), 4)); ear = (np.abs(V0[:, 0]) > .064) & (V0[:, 1] > 1.535) & (V0[:, 1] < 1.615) & (V0[:, 2] > -.03) & (V0[:, 2] < .045); er = ss(0, 1, (ear[:, None] * 1.).ravel())
    for _ in range(3): er = .5 * er + .5 * (adj @ er) / deg
    C = C * (1 - er[:, None] * (1 - np.array([1.02, .87, .84])))
    # ---- meshes
    def mesh(q, sub):
        u, ql = np.unique(q, return_inverse=True); ql = ql.reshape(-1, 4); P_, W_, C_ = X[u], W[u], np.c_[C, hx][u]
        if sub: Sx, ql, _, _ = hf.catmull(ql, len(u)); P_, W_, C_ = Sx @ P_, Sx @ W_, Sx @ C_
        return P_, W_ / np.maximum(W_.sum(1, keepdims=True), 1e-9), C_, np.concatenate([ql[:, [0, 1, 2]], ql[:, [0, 2, 3]]])
    import body as bd; QI = bd.islands_of_quads(); rim = set(np.unique(bd.B.Q[QI == 'head'])); sock = np.char.startswith(QI.astype(str), 'eye'); keep = ~sock
    for _ in range(2): add = sock & np.array([any(v in rim for v in q) for q in bd.B.Q]); keep |= add; rim |= set(np.unique(bd.B.Q[add]))
    QI = QI[keep]; mx_ = V0[Q].mean(1); head = ((QI == 'head') | (QI == 'body') & (mx_[:, 1] > 1.395) & (np.abs(mx_[:, 0]) < .082) & (hd[Q].mean(1) > .35)) & skin[Q].all(1); kf = cKDTree(FV); df, jf = kf.query(X, 6); q_ = ss(.022, .002, df[:, :1]); hx = np.clip(FM[jf, 1].mean(1), 0, 1) * q_[:, 0]; cq = ss(.026, .001, df[:, :1]); C = C * (1 - cq) + fcol[jf].mean(1) * cq;  fk = cKDTree(FV); cen = X[Q].mean(1); dq = np.maximum(fk.query(cen)[0], fk.query(X[Q].reshape(-1, 3))[0].reshape(-1, 4).max(1) * .8); full = head & (hd[Q].min(1) > .02); back = full & ~(inface[Q].all(1) & (dq < .0035)); bx = BVH(X, T); arr = {}; out = {}
    for tag, q, sub in (('s', Q[back], 1), ('h', Q[full], 0)):
        P_, W_, C_, t = mesh(q, sub); hr = C_[:, 3]; C_ = C_[:, :3]; n_ = vnormals(P_, t)
        if (n_ * (P_ - [0, 1.56, .0])).sum() < 0: t = t[:, ::-1]; n_ = vnormals(P_, t)
        i_, u_, _ = bx.closest(P_); w3 = np.c_[1 - u_.sum(1), u_]; dist = fk.query(P_)[0]
        if tag == 's': P_ = P_ - n_ * (.0009 * ss(.006, .0015, dist))[:, None]
        else: # paint the far head from the face itself, brows, beard and lips included
            dm, jm = fk.query(P_); near = dm < .006; C_ = np.where(near[:, None], fcol[jm], C_); hr = np.where(near, FM[jm, 1], hr)
        a_, b_ = pack_w(W_); sc = 2.2 / 32767; o = dict(pos=np.round(P_ / sc).astype(np.int16), nrm=np.round(n_ * 127).astype(np.int8), col=np.round(C_.clip(0, 1) * 255).astype(np.uint8), si=a_, sw=b_, bi=T[i_].astype(np.uint16), bb=np.round(w3 * 255).clip(0, 255).astype(np.uint8), ix=t.astype(np.uint16), tp=np.round(np.einsum('kb,kbc->kc', w3, V0[T[i_]]) / sc).astype(np.int16)); o['hr'] = np.round(hr.clip(0, 1) * 255).astype(np.uint8); arr.update({tag + '_' + a: b for a, b in o.items()}); out[tag] = (P_, n_, C_, t)
    i_, u_, _ = bx.closest(FV); arr['f_i'] = T[i_].astype(np.uint16); arr['f_b'] = np.round(np.c_[1 - u_.sum(1), u_] * 255).clip(0, 255).astype(np.uint8); mi = np.nonzero(hd > .02)[0]; arr['mh_i'] = mi.astype(np.uint16); arr['mh_p'] = np.round(X[mi] / (2.2 / 32767)).astype(np.int16)
    n = mh.save(HERO + name + '_kit.hmz', dict(scale=2.2 / 32767, tone=[float(v) for v in med]), arr); print(name + '_kit.hmz', n // 1024, 'KB', 'skull', len(out['s'][3]), 'far head', len(out['h'][3]))
    cy = H['joints']['eyeL'][1] - .02; ims = []
    for yaw in (0, 50, 90, 180): P_, n_, C_, t = out['s']; ft = H; ims.append(view(np.concatenate([P_, FV]), np.concatenate([t, delta_ix(H, A, 'face') + len(P_)]), None, None, yaw, cx=0, cy=cy, size=.32, W=600, H=600, attr=np.concatenate([C_, fcol])))
    P_, n_, C_, t = out['h']; ims.append(view(P_, t, None, None, 30, cx=0, cy=cy, size=.32, W=600, H=600, attr=C_)); row(ims).save(TMP + '../kit_' + name + '.jpg', quality=90)
def delta_ix(H, A, name):
    p = next(e for e in H['parts'] if e['name'] == name); d = A[name + '_idx'].reshape(3, -1).astype(np.int64); z = d[0] | d[1] << 8 | d[2] << 16; return np.cumsum(np.where(z & 1, -((z + 1) >> 1), z >> 1)).reshape(-1, 3)
if __name__ == '__main__': [kit(n) for n in sys.argv[1:]]
