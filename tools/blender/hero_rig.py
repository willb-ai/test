"""Stage 1: load the GLB, put our rig into it, carry it onto the rig's own bone lengths, skin it. -> TMP/<name>_rig.npz   usage: hero_rig.py name"""
from hero_lib import *
from hero_chars import CH
import mhlib as mh, gzip
from mhlib import BONES, BI, RIG, HELP, swing, rx, ry, rz, axis_rot
def load_hmz(fn):
    b = gzip.decompress(open(fn, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; m = json.loads(b[8:8 + n]); D_ = {'i8': np.int8, 'u8': np.uint8, 'i16': np.int16, 'u16': np.uint16, 'i32': np.int32, 'u32': np.uint32, 'f32': np.float32}; a = {}
    for k, t, s, o in m['arrays']: a[k] = np.frombuffer(b, D_[t], int(np.prod(s)), 8 + n + o).reshape(s)
    return m, a
def q_of(R):
    from scipy.spatial.transform import Rotation as Ro
    q = Ro.from_matrix(R).as_quat(); return -q if q[3] < 0 else q
def m_of(q):
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_quat(q).as_matrix()
TW = {'shl': 0, 'upSw': .5, 'elb': 0, 'foreSw': 0, 'wr': .5, 'hip': 0, 'thSw': .5, 'kne': 0}
def helper_rot(Rp, Rt, n):
    """same swing/twist split as skeleton.js solve()"""
    from scipy.spatial.transform import Rotation as Ro
    f = HELP[n][2]; q = q_of(Rp.T @ Rt); l = np.hypot(q[1], q[3]); t = Ro.from_quat([0, q[1] / l, 0, q[3] / l]) if l > 1e-5 else Ro.identity(); s = Ro.from_quat(q) * t.inv(); s = Ro.from_rotvec(s.as_rotvec() * f); tw = TW[n[:-1]]; return Rp @ (s * Ro.from_rotvec(t.as_rotvec() * tw)).as_matrix()
def frames(Rm, P):
    R = {n: np.eye(3) for n in BONES}; R.update(Rm)
    for n, (par, tgt, f) in HELP.items(): R[n] = helper_rot(R[par], R[tgt], n); P[n] = np.asarray(P[tgt], float)
    return R, P
def rotv(v): a = np.linalg.norm(v); return np.eye(3) if a < 1e-9 else axis_rot(np.asarray(v) / a, a)
def dense_w(wi, ww): W = np.zeros((len(wi), len(BONES))); [np.add.at(W, (np.arange(len(wi)), wi[:, k]), ww[:, k] / 255.) for k in range(4)]; return W / W.sum(1, keepdims=True)
def pack_w(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)

def normalise(g, C):
    V, N = g['V'], g['N']; a = np.radians(C['yaw']); c, s = np.cos(a), np.sin(a); M = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]) if C['yaw'] else np.eye(3); V = V @ M.T; N = N @ M.T; V = V - [0, V[:, 1].min(), 0]; k = C.get('top', 1.7) / V[:, 1].max(); V = V * k; V[:, 0] -= C.get('cx', 0); return V, N, M, k
class Body:
    """our fitted MakeHuman body, as shipped"""
    def __init__(s):
        s.m, a = load_hmz(mh.OUT + '/human.hmz'); s.a = a; s.V = a['pos'] * s.m['posScale']; s.V = s.V + a['mac_muscle'] * s.m['morphs']['muscle']['full'] * .5; s.W = dense_w(a['wi'], a['ww']); q = a['quads'].astype(int); s.T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); b = s.m['bind']; s.R = {n: np.array(b[n][:9]).reshape(3, 3).T for n in BONES}; s.P = {n: np.array(b[n][9:]) for n in BONES}; assert s.m['bones'] == BONES
    def pose(s, R, P, Ainv=None, V=None, W=None):
        V = s.V if V is None else V; W = s.W if W is None else W; o = np.zeros_like(V)
        for i, n in enumerate(BONES):
            w = W[:, i]
            if w.max() <= 0: continue
            M = (np.eye(3) if Ainv is None else Ainv[n]) @ R[n] @ s.R[n].T; o += w[:, None] * ((V - s.P[n]) @ M.T + P[n])
        return o
NEXT = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head', **{a + S: b + S for S in 'LR' for a, b in (('upperArm', 'foreArm'), ('foreArm', 'hand'), ('thigh', 'shin'), ('shin', 'foot'))}}
def build(name):
    C = CH[name]; g = glb(HERO + name + '_src.glb'); V, N0, M0, k0 = normalise(g, C); T = g['T']; first, inv = weld(V, 2e-5); B = Body(); J = {}
    for n, p in C['J'].items():
        if n in ('hips', 'spine', 'chest', 'neck', 'head'): J[n] = np.array(p, float)
        else: J[n + 'L'] = np.array(p, float); J[n + 'R'] = np.array(C.get('JR', {}).get(n, (-p[0], p[1], p[2])), float)
    RP = {n: np.array(v) for n, v in mh.bind_frames()[1].items()}; rest = {n: np.array(v[1:], float) for n, v in RIG.items()}
    # ---- bind rotations taken from the model's own pose
    R = {}; up = np.array([0, 1., 0])
    for S, s in (('L', 1), ('R', -1)):
        R['upperArm' + S] = swing(rest['foreArm' + S], J['foreArm' + S] - J['upperArm' + S]); R['foreArm' + S] = swing(R['upperArm' + S] @ rest['hand' + S], J['hand' + S] - J['foreArm' + S]) @ R['upperArm' + S]
        t = np.array(C['toe'], float) * [s, 1, 1] - J['foot' + S]; yaw = np.arctan2(t[0], t[2]); R['foot' + S] = ry(yaw)
        for b, c, f in (('thigh', 'shin', .5), ('shin', 'foot', .8)): d = J[c + S] - J[b + S]; R[b + S] = swing(rest[c + S], d) ; R[b + S] = axis_rot(up, yaw * f) @ R[b + S] if False else R[b + S] @ axis_rot(rest[c + S] * -1, yaw * f)
    # ---- hands: articulated fit of our hand to the scanned one
    bvh = BVH(V, T); rng = np.random.default_rng(1); F5 = ('th', 'ix', 'md', 'rg', 'pk'); HF = {}
    for S, s in (('L', 1), ('R', -1)):
        tips = np.array([np.array(C['tips'][f]) * [s, 1, 1] for f in F5]); hb = [BI['hand' + S]] + [BI[f + str(j) + S] for f in F5 for j in (1, 2, 3)]; wv = B.W[:, hb].sum(1); sel = np.nonzero(wv > .97)[0]; W = B.W[sel][:, hb]; W = W / W.sum(1, keepdims=True); R0 = B.R['hand' + S]; P0 = B.P['hand' + S]; X = (B.V[sel] - P0) @ R0
        jl = {f: [(B.P[f + str(j) + S] - P0) @ R0 for j in (1, 2, 3)] for f in F5}; tipi = [sel.searchsorted(sel[np.argmax(np.where(W[:, 1 + 3 * i + 2] > .6, np.linalg.norm(X - jl[f][2], axis=1), -1))]) for i, f in enumerate(F5)]
        def hand(p):
            """p: rotvec(3) pos(3) log scale, then per finger: splay, spread roll, curl"""
            Rh = rotv(p[:3]) @ Rg; k = np.exp(p[6]); M = [(np.eye(3), np.zeros(3))]
            for i, f in enumerate(F5):
                a, b, c = p[7 + 3 * i:10 + 3 * i]; Rl = np.eye(3); Pl = jl[f][0]
                for j in range(3):
                    if j: Pl = Pl + Rl @ (jl[f][j] - jl[f][j - 1])
                    Rl = Rl @ rx(a if j == 0 else 0) @ (ry(b) if j == 0 else np.eye(3)) @ rz(-s * c * (1 if j else .7)); M.append((Rl.copy(), Pl.copy()))
            o = np.zeros_like(X)
            for q, (Rl, Pl) in enumerate(M): c0 = np.zeros(3) if q == 0 else jl[F5[(q - 1) // 3]][(q - 1) % 3]; o += W[:, q:q + 1] * ((X - c0) @ Rl.T + Pl)
            return o @ Rh.T * k + J['hand' + S] + p[3:6], Rh, k, M
        # first guess from wrist, finger tips (fingers down the y axis, thumb side = +z)
        y = -unit(tips[1:].mean(0) - J['hand' + S]); z = unit(tips[1] - tips[4]); x = unit(np.cross(y, z)); Rg = np.stack([x, y, np.cross(x, y)], 1)
        pts = rng.permutation(len(sel))[:260]; from scipy.optimize import least_squares
        tipw = .6
        ks = np.log(np.linalg.norm(tips[1:] - J['hand' + S], axis=1).mean() / np.linalg.norm(X[tipi[1:]], axis=1).mean()); qn = np.sqrt(len(pts))
        def cost(p): o = hand(p)[0]; _, _, d = bvh.closest(o[pts]); return np.r_[np.minimum(d, .012) / qn, (o[tipi] - tips).ravel() * tipw / np.sqrt(15), p[7:] * .0012, p[3:6] * .05, (p[6] - ks) * .02]
        p = np.zeros(22); p[6] = ks; r = least_squares(cost, p, diff_step=1e-3, max_nfev=12); tipw = .25; r = least_squares(cost, r.x, diff_step=1e-3, max_nfev=12); o, Rh, k, M = hand(r.x); d = bvh.closest(o)[2]; print('hand', S, 'scale %.3f mean gap %.1f mm, 90%% %.1f' % (k, d.mean() * 1e3, np.quantile(d, .9) * 1e3))
        J['hand' + S] = J['hand' + S] + r.x[3:6]; R['hand' + S] = Rh; HF[S] = o
        for i, f in enumerate(F5):
            for j in range(3): Rl, Pl = M[1 + 3 * i + j]; R[f + str(j + 1) + S] = Rh @ Rl; J[f + str(j + 1) + S] = Rh @ Pl * k + J['hand' + S]
        R['foreArm' + S] = swing(R['upperArm' + S] @ rest['hand' + S], J['hand' + S] - J['foreArm' + S]) @ R['upperArm' + S]
        # palms face forward in the scans: the forearm carries half of that roll, the wrist the rest
        q = q_of(R['foreArm' + S].T @ Rh); tw = 2 * np.arctan2(q[1], q[3]); R['foreArm' + S] = R['foreArm' + S] @ ry(tw * .5); print('  forearm roll %.0f deg' % np.degrees(tw))
    # ---- target: the same pose on the rig's own bone lengths
    P = {n: RP[n].copy() for n in ('hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'cloak1', 'cloak2', 'cloak3', 'skirtF', 'skirtB')}
    for S in 'LR':
        P['upperArm' + S] = P['clav' + S] + rest['upperArm' + S]; P['thigh' + S] = P['hips'] + rest['thigh' + S]
        for a, b in (('upperArm', 'foreArm'), ('foreArm', 'hand'), ('thigh', 'shin'), ('shin', 'foot')): P[b + S] = P[a + S] + R[a + S] @ rest[b + S]
        for f in F5:
            for j in '123': P[f + j + S] = P['hand' + S] + J[f + j + S] - J['hand' + S]
    lift = .0745 - (P['footL'][1] + P['footR'][1]) / 2; print('ankle height off by %.3f' % lift)
    Jm = {n: P[n] + (J['chest'] - P['chest']) for n in ('clavL', 'clavR', 'cloak1', 'cloak2', 'cloak3')}; Jm.update({n: P[n] + (J['hips'] - P['hips']) for n in ('skirtF', 'skirtB')}); Jm.update(J)
    for n in ('jaw', 'eyeL', 'eyeR'): Jm[n] = B.P[n] - B.P['head'] + J['head']; P[n] = B.P[n] - B.P['head'] + P['head']
    R1, P = frames(R, P); _, Jm = frames(R, Jm); A = {n: np.eye(3) for n in BONES}
    for a, b in NEXT.items(): d = Jm[b] - Jm[a]; d2 = P[b] - P[a]; A[a] = np.eye(3) + np.outer(d2 - d, d) / (d @ d); print('  %-10s %.3f -> %.3f' % (a, np.linalg.norm(d), np.linalg.norm(d2)))
    for n, (par, tgt, f) in HELP.items(): A[n] = A[tgt] if f == 1 else A[par]
    Ai = {n: np.linalg.inv(A[n]) for n in BONES}
    # ---- weights from our body, posed into the scan
    X = B.pose(R1, Jm, Ai); bb = BVH(X, B.T); U = V[first]; F = inv[T]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]; NU = vnormals(U, F)
    i, u, d = bb.closest(U, NU, .15); j, v, e = bb.closest(U); bad = (i < 0) | (d > e + .05); i[bad] = j[bad]; u[bad] = v[bad]; W = bb.at(B.W, i, u); S_ = smoother(F, len(U)); gap = np.where(bad, e, d)
    fing = [BI[b] for b in mh.FINGERS]; W0 = W.copy()
    for it in range(14): W = .5 * W + .5 * (S_ @ W)
    hnd = ss(.25, .6, W0[:, fing].sum(1))[:, None]; Wh = W0
    for it in range(2): Wh = .5 * Wh + .5 * (S_ @ Wh)
    W = W * (1 - hnd) + Wh * hnd
    W = dress(name, C, U, NU, F, W, g, first, S_, X)
    W /= W.sum(1, keepdims=True); wi, ww = pack_w(W); W4 = dense_w(wi, ww)
    # ---- carry the scan over
    def carry(Q, W): o = np.zeros_like(Q); [np.add(o, W[:, i:i + 1] * ((Q - Jm[n]) @ A[n].T + P[n]), out=o) for i, n in enumerate(BONES) if W[:, i].max() > 0]; return o
    Ws = W.copy()
    for it in range(10): Ws = .5 * Ws + .5 * (S_ @ Ws)
    Y = carry(U, Ws); Y[:, 1] += 0; lo = Y[:, 1].min(); print('sole at %.4f' % lo, 'top %.3f' % Y[:, 1].max(), 'moved mean %.1f mm max %.1f' % (np.linalg.norm(Y - U, axis=1).mean() * 1e3, np.linalg.norm(Y - U, axis=1).max() * 1e3))
    np.savez(TMP + name + '_rig.npz', V=Y[inv], Vsrc=V, N=vnormals(Y, F)[inv], UV=g['UV'], T=T, W=W4[inv].astype(np.float32), inv=inv, first=first, Bx=carry(X, B.W), R=np.array([R1[n] for n in BONES]), P=np.array([P[n] for n in BONES]), Jm=np.array([Jm[n] for n in BONES]), A=np.array([A[n] for n in BONES]), M0=M0)
    pts = {n: Jm[n] for n in BONES if n in RIG and not n.startswith(('cloak', 'skirt'))}
    col = np.random.default_rng(5).random((len(BONES), 3)) * .8 + .2; N_ = vnormals(V, T, inv)
    row([view(V, T, g['col'], g['UV'], y, pts=pts, N=N_, W=700, H=1000) for y in (0, 90)] + [view(V, T, None, None, y, N=N_, attr=(W4 @ col)[inv], W=700, H=1000) for y in (0, 180)] + [view(X, B.T, None, None, 0, attr=B.W @ col, W=700, H=1000)]).save(TMP + name + '_rig.jpg')
    return Y

LEG = ('thigh', 'shin', 'foot', 'hip', 'thSw', 'kne'); ARM = ('upperArm', 'foreArm', 'hand', 'shl', 'upSw', 'elb', 'foreSw', 'wr', 'th1', 'th2', 'th3', 'ix1', 'ix2', 'ix3', 'md1', 'md2', 'md3', 'rg1', 'rg2', 'rg3', 'pk1', 'pk2', 'pk3')
def cols(pre): return [BI[b] for b in BONES if b[:-1] in pre]
def dress(name, C, P, N, F, W, g, first, S_, X):
    """what cloth and plate do differently from the skin under them"""
    x, y, z = P.T; arm = W[:, cols(ARM)].sum(1); leg = W[:, cols(LEG)].sum(1)
    if 'skirt' in C: # the outermost surface between belt and hem hangs from the belt
        k = C['skirt']; top, lo, hem = k['top'], k['lo'], k['hem']; h = (y < top) & (y > hem - .01) & (arm < .5); O = P[h]; Dr = unit(np.stack([O[:, 0], np.zeros(len(O)), O[:, 2] + .02], 1)); bv = BVH(P, F); _, _, t = bv.ray(O + Dr * .004, Dr, tmax=1.); hit = np.zeros(len(P)); hit[h] = (t > .25) | (np.abs(x[h]) < .03); s = hit.copy()
        for _ in range(6): s = np.maximum(s * .3, S_ @ s)
        s = np.where(h, ss(.25, .7, s), 0); t_ = ss(top, lo, y); l = ss(-.09, .09, x); fr = ss(-.09, .09, z + .02); sk, th = t_ * .42, t_ * .58; Wk = np.zeros_like(W)
        for b, v in (('skirtF', sk * fr), ('skirtB', sk * (1 - fr)), ('thighL', th * l), ('thighR', th * (1 - l))): Wk[:, BI[b]] = v
        up = W.copy(); up[:, BI['hips']] += up[:, cols(LEG)].sum(1); up[:, cols(LEG)] = 0; Wk += up * (1 - t_)[:, None]; W = W * (1 - s[:, None]) + Wk * s[:, None]; print('skirt verts', int((s > .5).sum()))
    if 'robe' in C: # a habit to the ankles: thighs and shins push it, the cloth bones swing it
        k = C['robe']; top, lo, hem = k['top'], k['lo'], k['hem']; h = (y < top) & (y > hem - .02) & (arm < .5) & k['is'](P); s = h.astype(float)
        for _ in range(3): s = .5 * s + .5 * (S_ @ s)
        s = np.where(y > hem - .03, s, 0); t_ = ss(top, lo, y); l = ss(-.13, .13, x); fr = ss(-.10, .10, z + .03); sn = ss(.50, .18, y) * .7; sk, th = t_ * (.42 + .1 * sn), t_ * (.58 - .1 * sn); Wk = np.zeros_like(W)
        for b, v in (('skirtF', sk * fr), ('skirtB', sk * (1 - fr)), ('thighL', th * l * (1 - sn)), ('thighR', th * (1 - l) * (1 - sn)), ('shinL', th * l * sn), ('shinR', th * (1 - l) * sn)): Wk[:, BI[b]] = v
        up = W.copy(); up[:, BI['hips']] += up[:, cols(LEG)].sum(1); up[:, cols(LEG)] = 0; Wk += up * (1 - t_)[:, None]; W = W * (1 - s[:, None]) + Wk * s[:, None]; print('robe verts', int((s > .5).sum()))
    if 'cloak' in C: # hangs from the shoulders on its own chain, touched by neither arm nor leg
        uv = g['UV'][first]; c = bil(g['col'], uv[:, 0] * g['col'].shape[1], uv[:, 1] * g['col'].shape[0]); m = C['cloak'](P, c).astype(float)
        for _ in range(8): m = .5 * m + .5 * (S_ @ m)
        m = ss(.35, .65, m); a = ss(1.36, 1.22, y); b = ss(1.10, .84, y); c_ = ss(.74, .46, y); sh = ss(.06, .22, np.abs(x)) * ss(1.10, 1.30, y); L = x > 0; Wk = np.zeros_like(W)
        for n_, v in (('chest', (1 - a) * (1 - .55 * sh)), ('clavL', (1 - a) * sh * .25 * L), ('clavR', (1 - a) * sh * .25 * ~L), ('shlL', (1 - a) * sh * .30 * L), ('shlR', (1 - a) * sh * .30 * ~L), ('cloak1', a * (1 - b) * (1 - .45 * sh)), ('upperArmL', a * (1 - b) * .45 * sh * L), ('upperArmR', a * (1 - b) * .45 * sh * ~L), ('cloak2', b * (1 - c_)), ('cloak3', c_)): Wk[:, BI[n_]] = v
        W = W * (1 - m[:, None]) + Wk * m[:, None]; print('cloak verts', int((m > .5).sum()))
        for _ in range(3): W = .5 * W + .5 * (S_ @ W)
    if 'helmet' in C: m = C['helmet'](P).astype(float)[:, None]; Wk = np.zeros_like(W); Wk[:, BI['head']] = 1; W = W * (1 - m) + Wk * m
    if 'plate' in C: # a breastplate does not bend: chest carries it, the lower lames follow the spine
        a, b = C['plate']; uv = g['UV'][first]; m = bil(g['mr'], uv[:, 0] * g['mr'].shape[1], uv[:, 1] * g['mr'].shape[0])[:, 2] > .45; m = m.astype(float)
        for _ in range(4): m = .5 * m + .5 * (S_ @ m)
        armg = W[:, cols(ARM)].sum(1); r = ss(a, a + .05, y) * ss(b, b - .05, y) * np.maximum(1 - ss(.1, .4, armg), ss(.35, .6, m) * (np.abs(x) < .2)); c = ss(a, a + .14, y); Wk = np.zeros_like(W); Wk[:, BI['chest']] = c; Wk[:, BI['spine']] = (1 - c) * .8; Wk[:, BI['hips']] = (1 - c) * .2; W = W * (1 - r[:, None]) + Wk * r[:, None]; print('plate verts', int((r > .5).sum()))
        for _ in range(2): W = .6 * W + .4 * (S_ @ W)
    return W
if __name__ == '__main__': [build(n) for n in sys.argv[1:]]
