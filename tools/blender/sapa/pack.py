# everything -> game/assets/people/sapa.hmz (bind pose in the 1.70 m template, int16)
from common import *; from mhlib import save, top4, BONES, BI, HELP
P0, N0, UV, T, j, b, off = glb(); z = np.load(TMP + 'rig.npz'); V, F, N, W, own, gt, L = [z[k] for k in ('V', 'F', 'N', 'W', 'own', 'gt', 'L')]; fc = np.load(TMP + 'face.npz'); rg = np.load(TMP + 'regalia.npz'); c = V[F].mean(1)
drop = fc['sel'] | (gt == 9)
for s in rg['spool']: d = c - s[:3]; h = d @ s[3:]; drop |= (np.linalg.norm(d - h[:, None] * s[3:], axis=1) < .046) & (np.abs(h) < .034) & (own[F[:, 0]] == 5) & ((L == 3) | (np.linalg.norm(d - h[:, None] * s[3:], axis=1) < .037)) & (L != 2) & (c[:, 1] < 1.58)
import rig as RG
a_ = np.abs(np.degrees(np.arctan2(c[:, 0], c[:, 2] - .0257))); hemy = np.interp(a_, [0, 30, 60, 90, 120, 150, 180], [1.625, 1.617, 1.600, 1.594, 1.593, 1.589, 1.580]); rad = np.hypot(c[:, 0], c[:, 2] - .0257)
med = np.load(TMP + 'seg.npz')['cn'][np.load(TMP + 'seg.npz')['F']].mean(1); red = (med[:, 0] > med[:, 1] * 1.95) | (L == 5); drop |= red & (c[:, 1] > hemy) & (c[:, 1] < 1.70) & (own[F[:, 0]] == 5); drop |= np.isin(L, (2, 3)) & (c[:, 1] > 1.638) & (c[:, 1] < 1.72) & (own[F[:, 0]] == 5)
axd = np.array([0, .3, .95]) / np.linalg.norm([0, .3, .95]); d = c - [0, 1.262, .168]; h = d @ axd; rr_ = np.hypot(c[:, 0], c[:, 1] - 1.262); drop |= (rr_ < .088) & (np.abs(h) < .035) & np.isin(own[F[:, 0]], (1, 5)) & (L != 4)
for o, S in ((2, 'L'), (3, 'R')):   # upper arms are modelled
    e, w = np.array(RG.J['foreArm' + S]), np.array(RG.J['hand' + S]); d = w - e; drop |= (gt == o) & ((c - e) @ d / (d @ d) < .78) & (L != 3)
print('dropped', drop.sum()); 
# a lining of the man's own skin just under the rim of the face, so that no light comes through when the jaw moves
from scipy.spatial import cKDTree
fs = F[fc['sel']]; used = np.intersect1d(np.unique(fs), np.unique(F[~fc['sel'] & (L == 2)])); used = used[(V[used][:, 1] < 1.565)]; W = W.copy(); hs = np.nonzero(np.isin(own, (5,)) | np.isin(np.arange(len(V)), np.unique(fs)))[0]; d_, i_ = cKDTree(fc['V']).query(V[hs]); k_ = ss(.030, .0005, d_)[:, None]; W[hs] = W[hs] * (1 - k_) + fc['W'][i_] * k_; print('coincident', (d_ < 1e-5).sum(), 'rim', len(used), np.sort(cKDTree(fc['V']).query(V[used])[0])[[0, -1]])
ln = fc['sel'] & (cKDTree(V[used]).query(c)[0] < .022) & (c[:, 1] < 1.56) & ~((np.abs(c[:, 0]) < .05) & (c[:, 1] > 1.488) & (c[:, 2] > .07)); nV = len(V); V = np.vstack([V, V - .0022 * N]); W = np.vstack([W, W]); N = np.vstack([N, N]); own = np.r_[own, own]; print('lining', ln.sum())
FB, TB = np.vstack([F[~drop], F[ln] + nV]), np.vstack([T[~drop], T[ln]]); key = FB.ravel().astype(np.int64) * 400000 + TB.ravel(); u, fi, ix = np.unique(key, return_index=True, return_inverse=True); ix = ix.reshape(-1, 3); wid, uid = FB.ravel()[fi], TB.ravel()[fi]; Nb = np.where((own[wid] == 0)[:, None], N[wid], N0[uid])
# jaw weight also for the head skin that stays with the body
meta = {'bind': {n: [*np.round(z['R'][k].T.ravel(), 6).tolist(), *np.round(z['P'][k], 6).tolist()] for k, n in enumerate(BONES)}, 'help': {n: list(h) for n, h in HELP.items()}, 'bones': BONES, 'height': 1.7, 'maps': ['body', 'face'], 'parts': [{'name': 'body', 'map': 'body'}, {'name': 'face', 'map': 'face'}, {'name': 'reg', 'map': None}], 'joints': {'eyeL': fc['eyeL'].tolist(), 'eyeR': fc['eyeR'].tolist(), 'jaw': [0, 1.562, .022]}, 'eyeR': .0118, 'morphs': {}}
meta['bind']['jaw'][9:] = [0, 1.562, .022]; A = {}; s = 1.9 / 32767; ms = .012 / 127; meta['scale'] = s; meta['mscale'] = ms
def part(n, V, N, uv, W, idx, **k):
    i, w = top4(W.astype(float)); A[n + '_pos'] = np.round(V / s).clip(-32767, 32767).astype(np.int16); A[n + '_nrm'] = np.round(N * 127).clip(-127, 127).astype(np.int8); A[n + '_uv'] = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16); A[n + '_si'] = i; A[n + '_sw'] = w; A[n + '_idx'] = idx.astype(np.uint32)
    for a, v in k.items(): A[n + '_' + a] = v
fe_ = np.zeros(len(V)); fe_[np.unique(F[(L == 6) | (V[F][..., 1].max(1) > 1.752)])] = 255; fe_[V[:, 1] < 1.70] = 0; 
# the model's mantle has slits at the back where it was fused to the shirt: one more layer of the same cloth just inside closes them
from scipy.ndimage import gaussian_filter as GF2
ck = (own[:nV] == 0); cv = V[:nV][ck]; cn = N[:nV][ck]; oc = np.array([0, -.02]); ph = np.arctan2(cv[:, 0] - oc[0], -(cv[:, 2] - oc[1])); rr = np.hypot(cv[:, 0] - oc[0], cv[:, 2] - oc[1]); outw = (cn[:, 0] * np.sin(ph) - cn[:, 2] * np.cos(ph)) > .1; NU, NV_ = 90, 90; gu, gy = np.linspace(-1.25, 1.25, NU), np.linspace(.11, 1.30, NV_); iu = np.round((ph + 1.25) / 2.5 * (NU - 1)).astype(int); iy = np.round((cv[:, 1] - .11) / 1.19 * (NV_ - 1)).astype(int); okk = outw & (iu >= 0) & (iu < NU) & (iy >= 0) & (iy < NV_)
mx = np.zeros((NV_, NU)); np.maximum.at(mx, (iy[okk], iu[okk]), rr[okk]); has = (mx > 0).astype(float); med_ = GF2(mx, 5) / (GF2(has, 5) + 1e-6); good = has * (mx > med_ - .035); g1 = GF2(mx * good, 1.6) / (GF2(good, 1.6) + 1e-6); w1 = np.clip(GF2(good, 1.6) * 3, 0, 1); rad_ = g1 * w1 + med_ * (1 - w1) - .005; U2, Y2 = np.meshgrid(gu, gy); LV = np.stack([oc[0] + rad_ * np.sin(U2), Y2, oc[1] - rad_ * np.cos(U2)], -1).reshape(-1, 3)
ia = np.arange(NU * NV_).reshape(NV_, NU); a_, b_, d_1, e_1 = ia[:-1, :-1].ravel(), ia[:-1, 1:].ravel(), ia[1:, :-1].ravel(), ia[1:, 1:].ravel(); LF = np.concatenate([np.stack([a_, b_, d_1], 1), np.stack([b_, e_1, d_1], 1)]); LN = vnormals(LV, LF)
if (LN[:, 2] > 0).mean() > .5: LF = LF[:, ::-1]; LN = vnormals(LV, LF)
cidx = np.nonzero(ck)[0][outw]; ld, li = cKDTree(V[cidx]).query(LV, k=8); lw = 1 / (ld + .004) ** 2; lw /= lw.sum(1, keepdims=True); li = cidx[li]; LW = (W[li] * lw[..., None]).sum(1); dark = np.nonzero((own[wid] == 0) & (V[wid][:, 1] > .5) & (V[wid][:, 1] < .9) & (V[wid][:, 2] < -.1))[0]; LU = np.tile(np.median(UV[uid[dark]], 0) * 0 + UV[uid[dark[len(dark) // 2]]], (len(LV), 1)); nb0 = len(wid)
part('body', np.vstack([V[wid], LV]), np.vstack([Nb, LN]), np.vstack([UV[uid], LU]), np.vstack([W[wid], LW]), np.vstack([ix, LF + nb0]), mat=np.round(np.r_[fe_[wid], np.zeros(len(LV))][:, None] * [[0, 0, 1, 0]]).astype(np.uint8)); part('face', fc['V'], fc['N'], fc['uv'], fc['W'], fc['F']); part('reg', rg['V'], rg['N'], rg['RM'], rg['W'], rg['F'], rgb=np.round(rg['C'].clip(0, 1) * 65535).astype(np.uint16), mat=np.round(np.c_[rg['MA'], rg['tag'] / 8, 0 * rg['tag']] * 255).astype(np.uint8))
ms_ = ['blinkL', 'blinkR', 'squint', 'wide', 'browDown', 'browIn', 'smile', 'frown', 'press', 'snarl']; meta['morphs']['face'] = ms_
for k in ms_: D = fc['m_' + k]; i = np.nonzero(np.abs(D).max(1) > 5e-5)[0]; print(k, len(i), np.abs(D).max().round(4)); A[f'face_m_{k}_id'] = i.astype(np.uint16); A[f'face_m_{k}_d'] = np.round(D[i] / ms).clip(-127, 127).astype(np.int8)
if os.path.exists(TMP + 'sit.npz'):
    SD, SN = np.load(TMP + 'sit.npz')['D'], np.load(TMP + 'sit.npz')['DN']; DL = (SD[li] * lw[..., None]).sum(1).reshape(NV_, NU, 3); DL = np.stack([GF2(DL[..., q], 1.6, mode='nearest') for q in range(3)], -1).reshape(-1, 3); D = np.vstack([SD[wid % nV], DL]); DN_ = np.vstack([SN[wid % nV], vnormals(LV + DL, LF) - LN]); i = np.nonzero(np.abs(D).max(1) > 1e-3)[0]; meta['sitscale'] = float(np.abs(D).max() / 32767); A['body_m_sit_id'] = i.astype(np.uint32); A['body_m_sit_d'] = np.round(D[i] / meta['sitscale']).astype(np.int16); A['body_m_sit_n'] = np.round(DN_[i] * 63).clip(-127, 127).astype(np.int8); meta['morphs']['body'] = ['sit']
if os.path.exists(TMP + 'lods.npz'):
    q = np.load(TMP + 'lods.npz'); meta['lods'] = 2
    for l in '12':
        part('l' + l, q['V' + l], q['N' + l], q['uv' + l], q['W' + l], q['F' + l]); D = q['D' + l]; i = np.nonzero(np.abs(D).max(1) > 1e-3)[0]; A[f'l{l}_m_sit_id'] = i.astype(np.uint32); A[f'l{l}_m_sit_d'] = np.round(D[i] / meta['sitscale']).clip(-32767, 32767).astype(np.int16); meta['morphs']['l' + l] = ['sit']
print('tris', len(ix), len(fc['F']), len(rg['F']), save(OUT + 'sapa.hmz', meta, A))
