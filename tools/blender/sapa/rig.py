# joints, cut, weights, bind frames. -> rig.npz (welded vertices per group, triangles in the source order)
from common import *
from mhlib import RIG, HELP, BONES, BI, bind_frames, swing, ramp; from scipy.spatial.transform import Rotation as RT
z = np.load(TMP + 'seg.npz'); V, F, N, X, L = [z[k] for k in ('V', 'F', 'N', 'X', 'L')]
# cut the fused hull apart: every triangle belongs to one group, vertices shared by two groups are duplicated, each copy keeps one owner
GR = np.array([0, 1, 2, 3, 4, 5, 5, 5]); gt = np.sort(GR[X.argmax(1)][F], 1)[:, 1]   # cloak tunic armL armR legs | head collar disc
c = V[F].mean(1); gt[(gt == 1) & (L == 2) & (c[:, 1] > 1.05) & (np.abs(c[:, 0]) > .15)] = 9   # skin scraps left on the sleeve
u, inv2 = np.unique((F * 16 + gt[:, None]).ravel(), return_inverse=True); F = inv2.reshape(F.shape); src = u // 16; own = u % 16; V, N, X = V[src], N[src], X[src].copy()
for k in range(5): m = own == k; X[m] = 0; X[m, k] = 1
m = own >= 5; X[m, :5] = 0; t = X[m]; t[t.sum(1) < 1e-3, 5] = 1; X[m] = t / t.sum(1, keepdims=True); n = len(V)
J = {'upperArmL': (.19, 1.36, 0), 'foreArmL': (.318, 1.080, .026), 'handL': (.430, .880, .160), 'upperArmR': (-.19, 1.36, 0), 'foreArmR': (-.318, 1.080, .026), 'handR': (-.437, .882, .155),
     'thighL': (.095, .89, 0), 'shinL': (.120, .47, 0), 'footL': (.146, .07, 0), 'thighR': (-.095, .89, 0), 'shinR': (-.118, .47, 0), 'footR': (-.143, .07, 0)}
TIP = {'handL': (.47, .72, .20), 'handR': (-.478, .72, .195)}
EYE = {'L': (.0340, 1.6010), 'R': (-.0350, 1.6010)}
def frames():
    R, P = bind_frames(); J2 = {k: np.array(v, float) for k, v in J.items()}; R0 = {k: v.copy() for k, v in R.items()}; P0 = {k: v.copy() for k, v in P.items()}
    for S in 'LR':
        for b, c in (('upperArm', 'foreArm'), ('foreArm', 'hand'), ('thigh', 'shin'), ('shin', 'foot')): R[b + S] = swing(P0[c + S] - P0[b + S], J2[c + S] - J2[b + S]) @ R0[b + S]; P[b + S] = J2[b + S]
        R['hand' + S] = swing(R0['hand' + S] @ np.array([0, -1., 0]), np.array(TIP['hand' + S]) - J2['hand' + S]) @ R0['hand' + S]; P['hand' + S] = J2['hand' + S]; P['foot' + S] = J2['foot' + S]
    for h, (par, tgt, f) in HELP.items(): R[h] = R[tgt].copy() if f == 1 else R[par] @ RT.from_rotvec(RT.from_matrix(R[par].T @ R[tgt]).as_rotvec() * f).as_matrix(); P[h] = P[tgt].copy()
    for b in R:
        if b[:2] in ('th', 'ix', 'md', 'rg', 'pk') and b[2] in '123': R[b] = R['hand' + b[-1]].copy(); P[b] = P['hand' + b[-1]].copy()
    return R, P
def weights(V, X, R, P, jaw=True):
    n = len(V); W = np.zeros((n, len(BONES))); x, y, zz = V.T
    def add(b, w): W[:, BI[b]] += w
    a, b = ramp(y, .97, 1.13), ramp(y, 1.13, 1.31); trunk = {'hips': 1 - a, 'spine': a * (1 - b), 'chest': b}; side = ramp(x, -.07, .07)
    w = X[:, 1]; t = 1 - ramp(y, .70, .97); fr = ramp(zz, -.07, .07); sk, th = t * .36, t * .64; slv = ramp(np.abs(x), .155, .225) * ramp(y, 1.12, 1.25) * .6
    for S, q in (('L', x > 0), ('R', x <= 0)): add('shl' + S, w * slv * .55 * q); add('clav' + S, w * slv * .45 * q)
    for k, v in trunk.items(): add(k, w * (1 - t) * v * (1 - slv))
    add('skirtF', w * sk * fr); add('skirtB', w * sk * (1 - fr)); add('thighL', w * th * side); add('thighR', w * th * (1 - side))
    w = X[:, 0]; a = 1 - ramp(y, 1.22, 1.40); b2 = 1 - ramp(y, .84, 1.12); c2 = 1 - ramp(y, .46, .74); s = ramp(y, 1.33, 1.42) * ramp(np.abs(x), .08, .2) * .5
    add('chest', w * (1 - a) * (1 - s)); add('clavL', w * (1 - a) * s * (x > 0)); add('clavR', w * (1 - a) * s * (x <= 0)); add('cloak1', w * a * (1 - b2)); add('cloak2', w * a * b2 * (1 - c2)); add('cloak3', w * a * b2 * c2)
    for i, S in ((2, 'L'), (3, 'R')):
        w = X[:, i]; al = lambda p, c: np.clip(((V - P[p + S]) @ (P[c + S] - P[p + S])) / ((P[c + S] - P[p + S]) @ (P[c + S] - P[p + S])), -.4, 1.5)
        u = al('upperArm', 'foreArm'); cap = ramp(u, -.1, .3); tU = ramp(u, .12, .62); e = ramp(u, .84, 1.0); v = al('foreArm', 'hand'); e2 = 1 - ramp(v, .0, .14); tF = ramp(v, .2, .5); h = ramp(v, .90, 1.06); fo = ramp(u, .97, 1.03); up = w * (1 - fo); dn = w * fo
        add('shl' + S, up * (1 - cap)); r = up * cap; add('upSw' + S, r * (1 - tU) * (1 - e)); add('upperArm' + S, r * tU * (1 - e)); add('elb' + S, r * e); add('elb' + S, dn * e2); r = dn * (1 - e2); add('foreSw' + S, r * (1 - tF) * (1 - h)); add('foreArm' + S, r * tF * (1 - h)); add('hand' + S, r * h)
    w = X[:, 4]
    for S, sg in (('L', ramp(x, -.01, .03)), ('R', 1 - ramp(x, -.01, .03))): f = 1 - ramp(y, .06, .13); q = w * sg; add('thigh' + S, q * ramp(y, .50, .56)); add('kne' + S, q * ramp(y, .40, .46) * (1 - ramp(y, .50, .56))); r = q * (1 - ramp(y, .40, .46)); add('shin' + S, r * (1 - f)); add('foot' + S, r * f)
    w = X[:, 5]; t = ramp(y + zz * .35, 1.435, 1.53); t = np.where((y > 1.53) | ((zz < .0) & (y > 1.475)), 1, t); nb = ramp(y, 1.40, 1.46); add('chest', w * (1 - t) * (1 - nb)); add('neck', w * (1 - t) * nb); add('head', w * t)
    add('chest', X[:, 6] * (1 - ramp(y, 1.38, 1.47) * .35)); add('neck', X[:, 6] * ramp(y, 1.38, 1.47) * .35); add('chest', X[:, 7]); return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
if __name__ == '__main__':
    R, P = frames(); W = weights(V, X, R, P); nb = smoother(F, n); fix = (V[:, 1] > 1.53) | (own == 9)
    for _ in range(10): W2 = .5 * W + .5 * (nb @ W); W2[fix] = W[fix]; W = W2
    # the mantle is one woven cloth: melt the raised panel joins of the source, keep the folds (Taubin, cloak only, hem left alone)
    Q = V.copy(); ck = (own == 0) & (V[:, 1] > .03) & (V[:, 1] < 1.40)
    for i in range(9):
        for l in (.6, -.62): D = nb @ Q - Q; D = N * (D * N).sum(1, keepdims=True); Q[ck] += l * D[ck]
    d = Q - V; l = np.linalg.norm(d, axis=1, keepdims=True); Q = V + d * np.minimum(1, .005 / np.maximum(l, 1e-9)); d = np.linalg.norm(Q - V, axis=1); print('cloak smoothing mm', np.percentile(d[ck] * 1e3, [50, 95, 100]).round(2)); V2 = Q
    N2 = vnormals(V2, F); N3 = N.copy(); N3[own == 0] = N2[own == 0]
    np.savez(TMP + 'rig.npz', V=V2, V0=V, F=F, N=N3, W=W.astype(np.float32), own=own, src=src, gt=gt, L=L, R=np.array([R[b] for b in BONES]), P=np.array([P[b] for b in BONES])); print(n)
