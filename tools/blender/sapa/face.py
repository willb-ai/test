# The face: own map baked from the model's albedo and normals plus the detail of the reference picture, real eyelids round real eyeballs, parting lips, pores. -> face.npz, sapa_face_*.webp
from faceuv import *; from mhlib import BONES, BI; from scipy.ndimage import gaussian_filter as GF, gaussian_filter1d
P0, N0, UV, T, j, b, off = glb(); al, nr, mr = images(j, b, off); z = np.load(TMP + 'rig.npz'); V, F, N, L, own, W = [z[k] for k in ('V', 'F', 'N', 'L', 'own', 'W')]; RP = z['P']
c = np.median(al[(UV[T].mean(1)[:, 1] * 2048).astype(int).clip(0, 2047), (UV[T].mean(1)[:, 0] * 2048).astype(int).clip(0, 2047)][:, None], 1); sel = select(V, F, L, own) & ~((c[:, 0] > c[:, 1] * 2.1) & (V[F].mean(1)[:, 1] > 1.600)) & (L != 5)
cc = V[F].mean(1); sel &= ~((c.max(1) < .2) & (cc[:, 1] > 1.56) & (np.abs(cc[:, 0]) > .055))   # hair stays with the body
EYE = {'L': (.0343, 1.6010), 'R': (-.0352, 1.6010)}; HU, HL, HW = .0044, .0036, .0138; RE = .0118
yl = lambda x: 1.5273 - .0083 * (x / .037) ** 2
# ------------------------------------------------------------------ texture space
q = fuv(V); px = q * [TW, TH]; I, B = raster(px, F[sel], TW, TH); msk = I >= 0; Fs, Ts = F[sel], T[sel]; suv = interp(UV, Ts, I, B) * 2048; col = bil(al, suv[..., 0], suv[..., 1]); bad = ((col[..., 0] > col[..., 1] * 1.95) & (Y1 - (np.arange(TH)[:, None] + .5) / TH * (Y1 - Y0) > 1.6)) | ((np.abs(np.arange(TW) / TW - .5) > .20)[None] & (col[..., 1] > col[..., 2] * 1.30) & (np.arange(TH)[:, None] > TH * .36) & (np.arange(TH)[:, None] < TH * .66)) | (col[..., 1] > col[..., 0] * 1.15); from scipy.ndimage import binary_dilation as BD
bad = BD(bad & msk, iterations=9); good = msk & ~bad; col = dilate(col, good); cb = np.stack([GF(col[..., i], 9) for i in range(3)], -1); col[~good] = cb[~good]; Pm = dilate(interp(V, Fs, I, B), msk); Nm = dilate(interp(N, Fs, I, B), msk)
Nm /= np.linalg.norm(Nm, axis=-1, keepdims=True) + 1e-9; U = np.broadcast_to((np.arange(TW) + .5) / TW, (TH, TW)); Yt = np.broadcast_to((Y1 - (np.arange(TH) + .5) / TH * (Y1 - Y0))[:, None], (TH, TW)); ang = (U - .5) * 2 * PH; xs, ys, zs = Pm[..., 0], Yt, Pm[..., 2]; front = np.abs(ang)
lin = lambda c: np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
# source normals into object space: n = T nx - dP/dv ny + N nz, per triangle
p, e = V[Fs], UV[Ts]; d1, d2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]; t1, t2 = e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]; det = t1[:, 0] * t2[:, 1] - t1[:, 1] * t2[:, 0]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
Tt = (d1 * t2[:, 1:] - d2 * t1[:, 1:]) / det; Bt = (d2 * t1[:, :1] - d1 * t2[:, :1]) / det; Tt /= np.linalg.norm(Tt, axis=1, keepdims=True) + 1e-12; Bt /= np.linalg.norm(Bt, axis=1, keepdims=True) + 1e-12
ns = bil(nr, suv[..., 0], suv[..., 1]) * 2 - 1; It = I.clip(0); no = Tt[It] * ns[..., :1] - Bt[It] * ns[..., 1:2] + Nm * ns[..., 2:]; no[~msk] = Nm[~msk]; no /= np.linalg.norm(no, axis=-1, keepdims=True) + 1e-9
Tx = np.stack([np.cos(ang), 0 * ang, -np.sin(ang)], -1); Tx -= Nm * (Tx * Nm).sum(-1, keepdims=True); Tx /= np.linalg.norm(Tx, axis=-1, keepdims=True); By = np.cross(Nm, Tx)   # u to the right, green up
tn = np.stack([(no * Tx).sum(-1), (no * By).sum(-1)], -1).clip(-.9, .9); mm = TW / (2 * PH * .125) / 1000; print('texels per mm', round(mm, 2)); tn = np.stack([GF(tn[..., i], .22 * mm) for i in (0, 1)], -1)
# ------------------------------------------------------------------ the picture's face, matched on eyes, mouth and chin
A = np.asarray(Image.open(REF).convert('RGB'), np.float32) / 255; lum = lambda c: c @ np.array([.3, .59, .11], np.float32)
ax = 633 + (xs + .0352) / .0695 * 62; ay = np.interp(-ys, [-1.66, -1.601, -1.523, -1.463, -1.40], [246, 301, 374, 410, 455]); As = GF(A, (1.1, 1.1, 0)) ; from scipy.ndimage import map_coordinates as MC
smp = np.stack([MC(A[..., i], [ay, ax], order=3, mode='nearest') for i in range(3)], -1).clip(.004, 1); wA = ss(.74, .46, front) * ss(1.634, 1.627, ys) * ss(1.466, 1.490, ys)
SG = 11 * mm; norm = lambda c, w: GF(c * w, SG) / (GF(w, SG) + 1e-4); hp = np.stack([np.log(smp[..., i]) - norm(np.log(smp[..., i]), wA + 1e-3) for i in range(3)], -1); lh = lum(hp); hp = .75 * lh[..., None] + .25 * hp; hp = np.where(hp > 0, hp * .45, hp * .80)   # his shine is light, not colour
base = np.log(col.clip(.01, 1)); lo = np.stack([GF(base[..., i], SG) for i in range(3)], -1); src = base - lo; out = lo + src * (1 - .85 * wA[..., None]) + hp * wA[..., None]
skin = ss(.20, .32, lum(col)) ; mean = np.exp(np.median(out[(skin > .9) & (front < .8) & (ys > 1.45) & (ys < 1.6)], 0)); TGT = np.array([138, 88, 61]) / 255; gain = TGT / mean; print('skin gain', gain.round(3)); np.save(TMP + 'skingain.npy', gain)
C = np.exp(out) * (1 + (gain - 1) * skin[..., None]); C = np.exp(np.log(C) * 1.0)
# flat light: take the picture's broad shading back a little, warmth in the thin places, cool beard shadow
n1 = noise3(Pm, 90, 1) * .5 + noise3(Pm, 210, 2) * .5; C *= 1 + .05 * n1[..., None]; red = np.exp(-((np.abs(xs) - .045) / .018) ** 2 - ((ys - 1.565) / .016) ** 2) * .5 + np.exp(-(xs / .014) ** 2 - ((ys - 1.557) / .012) ** 2) * .55; C *= 1 + red[..., None] * np.array([.10, -.05, -.07])
R = np.random.default_rng(3); H = np.zeros((TH, TW), np.float32)
def dots(n, r0, r1, dens):   # pores: small pits, size and number by region
    yy, xx = R.integers(4, TH - 4, n), R.integers(4, TW - 4, n); keep = R.random(n) < dens[yy, xx]; o = np.zeros((TH, TW), np.float32); np.add.at(o, (yy[keep], xx[keep]), R.uniform(.5, 1, keep.sum())); return GF(o, R.uniform(r0, r1)) * (2 * np.pi * r0 * r1)
nose = np.exp(-(xs / .020) ** 2 - ((ys - 1.565) / .030) ** 2); cheek = np.exp(-((np.abs(xs) - .036) / .022) ** 2 - ((ys - 1.560) / .026) ** 2); fore = ss(1.620, 1.632, ys); chin = np.exp(-(xs / .03) ** 2 - ((ys - 1.485) / .018) ** 2); dens = np.clip(.25 + .75 * nose + .6 * cheek + .4 * fore + .35 * chin, 0, 1) * ss(1.3, .9, front)
H -= dots(150000, .8, .9, dens) * .75; H -= dots(26000, 1.2, 1.3, np.clip(nose + cheek * .6, 0, 1)) * .9; g = GF(R.standard_normal((TH, TW)).astype(np.float32), (.8, 1.6)); H += g / g.std() * .055; g = GF(R.standard_normal((TH, TW)).astype(np.float32), 2.2); H += g / g.std() * .08
cav = np.clip(-(H - GF(H, 4)), 0, 1); C *= 1 - .22 * cav[..., None]
lw = .0365; inl = ss(.0385, .031, np.abs(xs)); up = .0070 * np.sqrt(np.clip(1 - (xs / lw) ** 2, 0, 1)) * (1 - .25 * np.exp(-(xs / .006) ** 2)); dn = .0088 * np.sqrt(np.clip(1 - (xs / (lw * .92)) ** 2, 0, 1)); dy = ys - yl(xs); lip = np.where(dy > 0, ss(up + .0012, up - .0008, dy), ss(dn + .0014, dn - .001, -dy)) * inl
g = gaussian_filter1d(gaussian_filter1d(R.standard_normal((TH, TW)).astype(np.float32), 1.5, axis=1), 11, axis=0); g /= g.std(); H = H * (1 - lip * .7) + g * .22 * lip; C *= 1 + lip[..., None] * (np.array([.88, .70, .68]) - 1) ; C *= 1 - .06 * (g * lip)[..., None]; lineD = np.exp(-(dy / .0008) ** 2) * inl; C *= 1 - .55 * lineD[..., None]
wr = GF(lh, 1.2) - GF(lh, 7); wr = np.where(np.abs(ys - 1.601) < .012, wr * .4, wr); H += np.clip(wr * 3.6, -1.0, .35) * wA * (1 - lip)   # folds and furrows of the picture become relief
# eye surroundings: wipe the painted eyeballs, wet rims
for S, (ex, ey) in EYE.items():
    dx, dy2 = xs - ex, ys - ey; r = np.hypot(dx / .0165, dy2 / .0068); hole = ss(1.05, .80, r)[..., None]; lid = np.array([104, 62, 44]) / 255; C = C * (1 - hole) + lid * hole
    rx = np.clip(1 - np.abs(dx / HW) ** 2.3, 0, 1); yu, yd = HU * rx, -HL * rx; rim = np.exp(-((dy2 - yu) / .0009) ** 2) + np.exp(-((dy2 - yd) / .0009) ** 2); rim *= ss(1.12, 1.0, np.abs(dx / HW)); C = C * (1 - .75 * np.clip(rim, 0, 1)[..., None]) + np.array([92, 42, 34]) / 255 * .75 * np.clip(rim, 0, 1)[..., None]
    lash = np.exp(-((dy2 - yu - .0008) / .0007) ** 2) * ss(1.1, 1.0, np.abs(dx / HW)); C *= 1 - .8 * lash[..., None]; und = np.exp(-((dy2 + .0095) / .0040) ** 2 - (dx / .014) ** 2); C *= 1 - und[..., None] * np.array([.10, .17, .15])
C = C.clip(.01, 1); rough = .66 + .10 * np.exp(-(xs / .03) ** 2 - ((ys - 1.541) / .010) ** 2) + .05 * noise3(Pm, 60, 5) - .07 * nose - .04 * fore - .08 * lip + .10 * cav + .06 * ss(1.47, 1.44, ys); hairy = (1 - skin) * ss(.35, .5, front); rough = rough * (1 - hairy) + .55 * hairy
gx = np.gradient(H, axis=1); gy = -np.gradient(H, axis=0); tn = tn - np.stack([gx, gy], -1) * .42; nzz = 1 / np.sqrt(1 + (tn ** 2).sum(-1)); nt = np.stack([tn[..., 0] * nzz, tn[..., 1] * nzz, nzz], -1)
SW = {'mouth': (.006, .985, (46, 14, 13)), 'teeth': (.020, .985, (176, 158, 132)), 'lash': (.034, .985, (14, 9, 8)), 'wet': (.048, .985, (128, 62, 54))}   # flat swatches in the unused corner
for u0, v0, rgb in SW.values(): s = np.s_[int((v0 - .012) * TH):, int((u0 - .006) * TW):int((u0 + .008) * TW)]; C[s] = np.array(rgb) / 255; nt[s] = (0, 0, 1); rough[s] = .42
Image.fromarray((C * 255 + .5).astype(np.uint8)).save(OUT + 'sapa_face_col.webp', quality=93); Image.fromarray(((nt * .5 + .5) * 255 + .5).clip(0, 255).astype(np.uint8)).save(OUT + 'sapa_face_nrm.webp', quality=93); mid = (1 - hairy * .85) * ss(-2, -1, -ys * 0); mid[int(.97 * TH):, :int(.06 * TW)] = 0; Image.fromarray((np.stack([mid, rough, 0 * rough], -1) * 255).clip(0, 255).astype(np.uint8)).save(OUT + 'sapa_face_orm.webp', quality=88)
Image.fromarray((C * 255).astype(np.uint8)).resize((1024, 768)).save(TMP + 'f_col.jpg')
# ------------------------------------------------------------------ front depth map for the patches
GS = .0004; X0, YB = -.07, 1.48; nx, ny = 350, 420; If, Bf = raster(np.stack([(V[:, 0] - X0) / GS, (V[:, 1] - YB) / GS], 1), Fs[facenormals(V, Fs)[:, 2] > .15], nx, ny); Z = interp(V, Fs[facenormals(V, Fs)[:, 2] > .15], If, Bf)[..., 2]; Z = GF(dilate(Z, If >= 0), 2.0); Zs = lambda x, y: MC(Z, [(y - YB) / GS - .5, (x - X0) / GS - .5], order=1, mode='nearest')
# ------------------------------------------------------------------ geometry: one smooth subdivision, holes, patches
def subdiv(V, F, N):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); ue, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); a, b = ue.T; m = (V[a] + V[b]) / 2
    pa = m - N[a] * ((m - V[a]) * N[a]).sum(1, keepdims=True); pb = m - N[b] * ((m - V[b]) * N[b]).sum(1, keepdims=True); ph = (pa + pb) / 2; m = np.where((cnt > 1)[:, None], m * .4 + ph * .6, m); k = len(F); i = inv + len(V); i0, i1, i2 = i[:k], i[k:2 * k], i[2 * k:]
    return np.vstack([V, m]), np.concatenate([np.stack([F[:, 0], i0, i2], 1), np.stack([i0, F[:, 1], i1], 1), np.stack([i2, i1, F[:, 2]], 1), np.stack([i0, i1, i2], 1)]), np.vstack([N, N[a] + N[b]]), a, b
ids, f0 = np.unique(Fs, return_inverse=True); f0 = f0.reshape(-1, 3); v, f, nn, a, b = subdiv(V[ids], f0, N[ids]); nn /= np.linalg.norm(nn, axis=1, keepdims=True); w = W[ids]; w = np.vstack([w, (w[a] + w[b]) / 2])
inE = lambda p, k: np.any([np.hypot((p[:, 0] - ex) / (.0215 * k), (p[:, 1] - ey) / (.0140 * k)) < 1 for ex, ey in EYE.values()], 0) & (p[:, 2] > .05); inM = lambda p, k: (np.hypot(p[:, 0] / (.050 * k), (p[:, 1] - 1.522) / (.024 * k)) < 1) & (p[:, 2] > .05)
hole = inE(v, .93) | inM(v, .95); cf_ = v[f].mean(1); f = f[~(hole[f].all(1) | inM(cf_, .80) | (inM(v, 1.0)[f].all(1) & inM(cf_, .93)) | ((np.abs(cf_[:, 1] - yl(np.clip(cf_[:, 0], -.03, .03))) < .009) & (np.abs(cf_[:, 0]) < .03) & (cf_[:, 2] > .1)))]; PV, PN, PF, PW, PU, n0 = [v], [nn], [f], [w], [fuv(v)], len(v); head = np.zeros(len(BONES)); head[BI['head']] = 1; extra = []; M = {k: [] for k in ('blinkL', 'blinkR', 'squint', 'wide')}; JT = {}
def put(p, tri, uv=None, kind='skin', tag=None, morph=None, wt=None):
    global n0
    PV.append(p); PF.append(tri + n0); PU.append(fuv(p) if uv is None else uv); PW.append(np.tile(head, (len(p), 1)) if wt is None else wt); PN.append(None); extra.append((n0, len(p), kind, tag, morph)); n0 += len(p)
def grid(r, c, flip=False, wrap=False):
    i = np.arange(r * c).reshape(r, c); i = np.c_[i, i[:, 0]] if wrap else i; a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); t = np.concatenate([np.stack([a, d, b], 1), np.stack([b, d, e], 1)]); return t[:, ::-1] if flip else t
sw = lambda n, k: np.tile(np.array(SW[k][:2]), (n, 1))
for S, (ex, ey) in EYE.items():
    cz = float(Zs(np.array([ex]), np.array([ey]))[0]) - .0026 - RE; JT['eye' + S] = [ex, ey - .0002, cz]; K, Rn = 72, 12; th = np.linspace(0, 2 * np.pi, K, endpoint=False); ct, st = np.cos(th), np.sin(th); tilt = .0010 * (1 if S == 'L' else -1)
    rimx = HW * np.sign(ct) * np.abs(ct) ** .9; rx = np.clip(1 - np.abs(rimx / HW) ** 2.3, 0, 1); rimy = np.where(st >= 0, HU * rx, -HL * rx) + tilt * rimx / HW; ox, oy = .0215 * ct, .0140 * st
    sph = lambda x, y, k: cz + np.sqrt(np.maximum((RE + k) ** 2 - (x - ex) ** 2 - (y - ey) ** 2, .0000009)); P, RH = [], []
    for i in range(Rn):
        t = i / (Rn - 1); t2 = t ** .8; x = ex + ox * (1 - t2) + rimx * t2; y = ey + oy * (1 - t2) + rimy * t2; z0 = Zs(x, y); zl = sph(x, y, .0015); k = ss(.15, .95, t); zz = z0 * (1 - k) + np.maximum(zl, z0 * .25 + zl * .75) * k; crease = np.exp(-((t - .55) / .10) ** 2) * (st > 0) * np.abs(st) * .0009; zz = zz - crease + .0001 * (1 - t); P.append(np.stack([x, y, zz], 1)); RH.append(np.full(K, t))
    r0 = P[-1]
    for dz, sh in ((-.0010, .03), (-.0024, -.10), (-.0060, -.55)): x = ex + rimx * (1 - sh); y = ey + rimy * (1 - sh); P.append(np.stack([x, y, r0[:, 2] + dz], 1)); RH.append(np.full(K, 1.))
    P = np.vstack(P); RH = np.concatenate(RH); uv = fuv(P); uv[K * Rn + K:] = SW['wet'][:2]; uv[K * (Rn):K * (Rn + 1)] = fuv(np.tile(r0, (1, 1)))
    # blink: the upper lid slides down over the ball to the lower rim
    X, Y = P[:, 0], P[:, 1]; rx = np.clip(1 - np.abs((X - ex) / HW) ** 2.3, 0, 1); yU, yL = ey + HU * rx + tilt * (X - ex) / HW, ey - HL * rx + tilt * (X - ex) / HW; upper = np.tile(st >= -1e-6, len(P) // K) & (np.abs(X - ex) < HW * 1.02); k = ss(.12, 1, RH); ny = np.where(upper, Y + (yL + .0004 - yU) * k, Y); gone = upper & (np.arange(len(P)) >= K * Rn); nz_ = np.where(upper, np.maximum(sph(X, ny, .0016), P[:, 2] * (1 - k) + k * sph(X, ny, .0016)), P[:, 2]); nz_[gone] = P[gone, 2] - .0012
    D = np.stack([0 * X, ny - Y, nz_ - P[:, 2]], 1); D[~upper] = 0; Lw = np.tile(st < 0, len(P) // K); Dl = np.stack([0 * X, np.where(Lw, (yU - yL) * .30 * k, D[:, 1] * .28), np.where(Lw, .0003 * k, D[:, 2] * .28)], 1); put(P, grid(len(P) // K, K, wrap=True), uv, 'eye', S, {'blink' + S: D, 'squint': Dl, 'wide': -D * .22 * np.array([1, 1, 0]) + np.array([0, 0, .0003]) * (upper * k)[:, None]})
    # lashes: short dark wedges on the upper rim, riding the same blink
    m = 26; s_ = np.linspace(-.96, .96, m); lx = ex + HW * s_; rr = np.clip(1 - np.abs(s_) ** 2.3, 0, 1); ly = ey + HU * rr + tilt * s_; lz = sph(lx, ly, .0015); ln = .0042 * (.6 + .4 * rr); sd = s_ * .0022; wv = .00022; A0 = np.stack([lx - wv, ly, lz], 1); A1 = np.stack([lx + wv, ly, lz], 1); A2 = np.stack([lx + sd, ly - .0006 + .0012 * R.random(m), lz + ln], 1); p = np.stack([A0, A1, A2], 1).reshape(-1, 3); yB = ey - HL * rr + tilt * s_; d = np.stack([0 * lx, yB - ly, sph(lx, yB, .0015) - lz], 1); d3 = np.repeat(d, 3, 0); d3[2::3, 1] -= .002; put(p, np.arange(3 * m).reshape(-1, 3), sw(3 * m, 'lash'), 'lash', S, {'blink' + S: d3, 'squint': d3 * .28, 'wide': -d3 * .2})
# mouth
K, Rn = 65, 11; xm = np.linspace(-.050, .050, K)
def jawk(p, low=None):
    d = yl(np.clip(p[:, 0], -.05, .05)) - p[:, 1]; t = ss(-.0005, .004, d) if low is None else low; wd = .022 + 1.2 * np.maximum(d, 0); return t * ss(wd + .016, wd - .008, np.abs(p[:, 0])) * ss(1.436, 1.462, p[:, 1]) * ss(.02, .06, p[:, 2])
for half in (1, -1):
    rows = []; ell = .024 * np.sqrt(np.clip(1 - (xm / .050) ** 2, 0, 1)); mid = np.where(np.abs(xm) < .037, yl(xm), yl(.037) + (1.522 - yl(.037)) * ss(.037, .050, np.abs(xm))); top = 1.522 + half * ell; open_ = np.clip(1 - (xm / .0372) ** 4, 0, 1) * (np.abs(xm) < .0372)
    for i in range(Rn): t = (i / (Rn - 1)); t = 1 - (1 - t) ** 1.5; y = top * (1 - t) + mid * t; zz = Zs(xm, y) + .0001 * (1 - t); full = np.exp(-((np.abs(y - mid) - .0038) / .0028) ** 2) * open_ * (.0012 if half > 0 else .0017); rows.append(np.stack([xm, y, zz + full], 1))
    r0 = rows[-1]; n = K * Rn
    for dy_, dz in ((.0002, -.0014), (.0010, -.0040), (.0060, -.0120)): rows.append(r0 + np.stack([0 * xm, half * dy_ * open_, dz * open_], 1))
    p = np.vstack(rows); uv = fuv(p); uv[n + K:] = SW['mouth'][:2]; w = np.tile(head, (len(p), 1)); 
    if half < 0: jk = jawk(p, np.r_[ss(0, 1, np.ones(n + 3 * K))]); jk = np.minimum(jk, 1); w[:, BI['head']] = 1 - jk; w[:, BI['jaw']] = jk
    put(p, grid(Rn + 3, K, flip=half > 0)[:, ::-1] if half > 0 else grid(Rn + 3, K)[:, ::-1], uv, 'mouth', half, None, w)
xt = np.linspace(-.026, .026, 25); zt = Zs(xt * 0, np.full(25, 1.527)) - .0095 - 9 * xt ** 2; p = np.concatenate([np.stack([xt, np.full(25, 1.5335), zt], 1), np.stack([xt, 1.5232 + .0006 * np.abs(np.sin(xt * 380)), zt + .0004], 1)]); put(p, grid(2, 25), sw(50, 'teeth'), 'teeth')
xb = np.linspace(-.044, .044, 25); rows = [np.stack([xb * k, np.full(25, y), np.full(25, zb) - 6 * xb ** 2], 1) for y, zb, k in ((1.548, .088, .9), (1.525, .082, 1), (1.500, .080, 1), (1.478, .078, .8))]; put(np.vstack(rows), grid(4, 25), sw(100, 'mouth'), 'teeth')   # the dark behind them: nobody looks into his skull
V2, F2, U2, W2 = np.vstack(PV), np.vstack(PF), np.vstack(PU), np.vstack(PW)
# jaw on the old skin
k = np.zeros(len(V2)); k[:len(v)] = jawk(v); hw = W2[:, BI['head']] + W2[:, BI['neck']]; m = np.arange(len(V2)) < len(v); j_ = np.minimum(k, hw); fz = np.where(m, 1 - j_ / np.maximum(hw, 1e-6), 1); W2[:, BI['head']] *= fz; W2[:, BI['neck']] *= fz; W2[m, BI['jaw']] += j_[m]
# orientation + normals: patches must face out; patch rims take the smooth old normal so the overlap cannot be seen
fn = facenormals(V2, F2); rad = V2[F2].mean(1) - [0, 1.55, .0]; 
for (s0, cn_, kd, tg, mo) in extra:
    m = (F2[:, 0] >= s0) & (F2[:, 0] < s0 + cn_)
    if kd in ('eye', 'mouth', 'teeth') and fn[m, 2].sum() < 0: F2[m] = F2[m][:, ::-1]
N2 = vnormals(V2, F2); Nn = np.zeros_like(N2); Nn[:len(v)] = nn; from scipy.spatial import cKDTree
tr = cKDTree(v); hl = ~hole; dd, ii = cKDTree(v[hl]).query(V2[len(v):], k=3); wi = 1 / (dd + 1e-5); nb_ = (nn[hl][ii] * wi[..., None]).sum(1); nb_ /= np.linalg.norm(nb_, axis=1, keepdims=True); Nn[len(v):] = nb_; rimw = np.zeros(len(V2))
for (s0, cn_, kd, tg, mo) in extra:
    i = np.arange(cn_); rimw[s0:s0 + cn_] = np.where(kd == 'eye', 1 - ss(0, 3.5, i // 72), np.where(kd == 'mouth', np.maximum(1 - ss(0, 3, i // 65), ss(.040, .049, np.abs(V2[s0:s0 + cn_, 0]))), 0))
k = np.arange(len(V2)) >= len(v); N2[k] = N2[k] * (1 - rimw[k])[:, None] + Nn[k] * rimw[k][:, None]; N2[~k] = nn; N2 /= np.linalg.norm(N2, axis=1, keepdims=True) + 1e-12
# ------------------------------------------------------------------ expression fields, metres
G = lambda x, y, sx, sy: np.exp(-((V2[:, 0] - x) / sx) ** 2 - ((V2[:, 1] - y) / sy) ** 2) * (V2[:, 2] > .03); mo = {k: np.zeros_like(V2) for k in ('blinkL', 'blinkR', 'squint', 'wide', 'browDown', 'browIn', 'smile', 'frown', 'press', 'snarl')}
for s in (1, -1):
    mo['browDown'] += G(s * .018, 1.622, .016, .009)[:, None] * [-s * .0022, -.0032, .0008]; mo['browIn'] += G(s * .014, 1.624, .012, .010)[:, None] * [-s * .0006, .0032, .0004]; cx = G(s * .038, 1.519, .014, .012)[:, None]; mo['smile'] += cx * [s * .0036, .0044, -.0012]; mo['frown'] += cx * [s * .0010, -.0034, 0]; mo['snarl'] += G(s * .017, 1.548, .012, .014)[:, None] * [s * .0004, .0026, .0004]; mo['smile'] += G(s * .04, 1.56, .018, .016)[:, None] * [0, .0018, .0016]
lp = G(0, 1.524, .034, .006); mo['press'] = np.stack([0 * lp, np.where(V2[:, 1] > yl(np.clip(V2[:, 0], -.04, .04)), -.0006, .0008) * lp, -.0010 * lp], 1)
for (s0, cn_, kd, tg, mm_) in extra:
    for kk, d in (mm_ or {}).items(): mo[kk][s0:s0 + cn_] += d
    if kd in ('eye', 'lash'):
        for kk in ('browDown', 'browIn', 'smile', 'snarl'): mo[kk][s0:s0 + cn_] *= .35
np.savez(TMP + 'face.npz', V=V2, F=F2, N=N2, uv=U2, W=W2.astype(np.float32), sel=sel, eyeL=JT['eyeL'], eyeR=JT['eyeR'], **{'m_' + k: v_ for k, v_ in mo.items()}); print('face', len(V2), len(F2), JT)
