"""Distant figures of the crowd: sculpted people (body/ LOD1 in the rig's rest pose, dumped by the browser) cut into the parts crowd_glsl.js poses, decimated to three levels -> assets/people/crowd.hmz
usage: bl/bin/python crowd_bake.py fig.json out.hmz     (fig.json: {"man/g_unku_plain": {p,n,ix,wi,ww,ao base64}, ...}, see docs/CHARACTERS.md)"""
import sys, json, base64, os
import numpy as np
import bpy
from mathutils import kdtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import save
src = json.load(open(sys.argv[1])); PI = np.pi
P = dict(TORSO=0, HEAD=1, ARML=2, ARMR=3, LEGL=4, LEGR=5, MANTLE=8); O = dict(HELMET=1, LLAUTU=3, HAIR=5, LONG=7, LEGS=8, MANTLE=9, STEELHAT=23, TUNIC=25); M = dict(SKIN=0, TUNIC=1, ARM=2, LEG=3, FOOT=4, HAIR=5, HAT=6, TRIM=7, MANTLE=8, FACE=12, STEEL=22)
dec = lambda s, t: np.frombuffer(base64.b64decode(s), t)
def load(k):
    d = src[k]; B = src[k.split('/')[0] + '/bones']; n = len(dec(d['p'], 'f4')) // 3; W = np.zeros((n, len(B)), 'f4'); wi = dec(d['wi'], 'u1').reshape(-1, 4); ww = dec(d['ww'], 'u1').reshape(-1, 4) / 255.
    for j in range(4): np.add.at(W, (np.arange(n), wi[:, j]), ww[:, j])
    s = lambda *ns: sum(W[:, i] for i, b in enumerate(B) if any(b.startswith(x) for x in ns)); side = lambda f, c: f(*[x + c for x in ('upperArm', 'upSw', 'foreArm', 'foreSw', 'elb', 'wr', 'hand')])
    fing = s('th1', 'th2', 'th3', 'ix', 'md', 'rg', 'pk'); fore = s('foreArm', 'foreSw', 'wr', 'hand') + fing
    return dict(p=dec(d['p'], 'f4').reshape(-1, 3).copy(), n=dec(d['n'], 'f4').reshape(-1, 3).copy(), t=dec(d['ix'], 'u4').reshape(-1, 3).astype(int), ao=dec(d['ao'], 'f4').copy(), head=s('head', 'jaw', 'eye', 'neck'), fore=np.clip(fore + .5 * s('elb'), 0, 1), arm=np.clip(fore + s('upperArm', 'upSw', 'elb') + .5 * s('shl'), 0, 1), leg=s('thigh', 'shin', 'foot', 'kne', 'thSw') + .5 * s('hip' + 'L', 'hipR'), knee=np.clip(s('shin', 'foot') + .5 * s('kne'), 0, 1), foot=s('foot'))
def cut(m, keep):
    """keep: bool per vertex; a triangle stays when all its corners do"""
    t = m['t'][keep[m['t']].all(1)]; u, inv = np.unique(t, return_inverse=True); r = {k: v[u] for k, v in m.items() if k != 't'}; r['t'] = inv.reshape(-1, 3); return r
def join(*ms):
    o = {k: np.concatenate([m[k] for m in ms]) for k in ms[0] if k != 't'}; c = 0; T = []
    for m in ms: T.append(m['t'] + c); c += len(m['p'])
    o['t'] = np.concatenate(T); return o
def decimate(m, target, tol=1e-4):
    p = m['p']; q = np.round(p / tol).astype(np.int64); _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); t = inv[m['t']]; t = t[np.unique(np.sort(t, 1), axis=0, return_index=True)[1]]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; v = p[first]
    me = bpy.data.meshes.new('a'); me.from_pydata(v.tolist(), [], t.tolist()); ob = bpy.data.objects.new('a', me); bpy.context.scene.collection.objects.link(ob)
    if len(t) > target: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = target / len(t); d.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.array([x.co[:] for x in e.vertices], 'f4'); T = np.array([x.vertices[:] for x in e.loop_triangles], int); bpy.data.objects.remove(ob)
    tol = .01 # what the collapse cannot reduce (many small islands) is clustered
    while len(T) > target * 1.2 and tol < .08:
        _, f2, i2 = np.unique(np.round(V / tol).astype(int), axis=0, return_index=True, return_inverse=True); V2 = V[f2]; T2 = i2.ravel()[T]; T2 = T2[(T2[:, 0] != T2[:, 1]) & (T2[:, 1] != T2[:, 2]) & (T2[:, 0] != T2[:, 2])]; T2 = T2[np.unique(np.sort(T2, 1), axis=0, return_index=True)[1]]
        if len(T2) <= target * 1.2 or tol > .05: V, T = V2, T2
        tol *= 1.25
    kd = kdtree.KDTree(len(p)); [kd.insert(x, i) for i, x in enumerate(p)]; kd.balance(); o = {k: np.zeros((len(V),) + a.shape[1:], 'f4') for k, a in m.items() if k not in 'pt'}
    for i, x in enumerate(V):
        near = kd.find_n(x, 5); w = np.array([1 / (d + .002) for _, _, d in near]); w /= w.sum(); ids = [j for _, j, _ in near]
        for k in o: o[k][i] = (m[k][ids] * (w[:, None] if m[k].ndim > 1 else w)).sum(0)
    fn = np.zeros_like(V); c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(fn, T[:, j], c) for j in range(3)]; fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-9; nn = o['n'] / (np.linalg.norm(o['n'], axis=1)[:, None] + 1e-9); bad = (nn * fn).sum(1) < .2; nn[bad] = fn[bad]; o['n'] = nn; o['p'] = V; o['t'] = T; return o
def shell(k, na, nu, nd, y0=1.60, low=1.30, grow=.002):
    """hair: the outer surface of all its strands, sampled by direction. A cap of nu rows, then nd rows down to `low`"""
    d = src[k]; p = dec(d['p'], 'f4').reshape(-1, 3); t = dec(d['ix'], 'u4').reshape(-1, 3); rng = np.random.default_rng(1); a = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); c = rng.choice(len(t), 60000, p=a / a.sum()); r = rng.random((60000, 2)); f = r.sum(1) > 1; r[f] = 1 - r[f]; s = p[t[c, 0]] + (p[t[c, 1]] - p[t[c, 0]]) * r[:, :1] + (p[t[c, 2]] - p[t[c, 0]]) * r[:, 1:]
    cz = .0; x, y, z = s[:, 0], s[:, 1] - y0, s[:, 2] - cz; an = (np.arctan2(x, z) / (2 * PI) * na) % na; rad = np.hypot(x, z); up = y > 0; el = np.where(up, (1 - np.arctan2(y, rad) / (PI / 2)) * nu, nu + (-y) / (y0 - low) * nd); R = np.where(up, np.hypot(rad, y), rad); G = np.full((nu + nd + 1, na), np.nan)
    for j in range(nu + nd + 1):
        for i in range(na):
            di = np.abs((an - i + na / 2) % na - na / 2); h = (np.abs(el - j) < .6) & ((di < .6) if j else True); 
            if h.sum() > (14 if j else 3): G[j, i] = np.percentile(R[h], 84) + grow
    V = []; id = {}; T = []
    for j in range(nu + nd + 1):
        for i in range(na):
            if np.isnan(G[j, i]): continue
            A = i / na * 2 * PI; g = G[j, i]
            if j <= nu: e = (1 - j / nu) * PI / 2; q = [np.sin(A) * np.cos(e) * g, y0 + np.sin(e) * g, cz + np.cos(A) * np.cos(e) * g]
            else: q = [np.sin(A) * g, y0 - (j - nu) / nd * (y0 - low), cz + np.cos(A) * g]
            id[j, i] = len(V); V.append(q)
    for j in range(nu + nd):
        for i in range(na):
            q = [id.get((j, i)), id.get((j + 1, i)), id.get((j + 1, (i + 1) % na)), id.get((j, (i + 1) % na))]
            if None in q[:3]: q = [q[0], q[1], q[3]] if q[2] is None else [q[1], q[2], q[3]] if q[0] is None else [q[0], q[2], q[3]]; q = q if None not in q else None
            elif q[3] is None: q = q[:3]
            if q: T.append(q[:3]); len(q) > 3 and T.append([q[0], q[2], q[3]])
    V = np.array(V, 'f4'); T = np.array(T, int); n = V - [0, y0 - .02, cz]; n[:, 1] = np.where(V[:, 1] < y0, n[:, 1] * .15, n[:, 1]); n /= np.linalg.norm(n, axis=1)[:, None]; N = len(V); z = np.zeros(N, 'f4'); return dict(p=V, n=n.astype('f4'), t=T, ao=np.clip(.55 + (V[:, 1] - low) / (y0 + .1 - low) * .5, 0, 1).astype('f4'), head=z + 1, fore=z, arm=z, leg=z, knee=z, foot=z)
def finish(m, kind, opt, mat, eye=None):
    p = m['p']; n = len(p); x, y, z = p.T; part = np.zeros(n); mt = np.full(n, M.get(mat, 0), float); w1 = np.zeros(n); w2 = np.zeros(n); u = x.copy(); v = y.copy(); t = m['t']
    if kind == 'head': part[:] = P['HEAD']; v = y - 1.60
    if kind == 'face': # the painted features sit where the shader expects them: eyes at .008, mouth at -.060
        part[:] = P['HEAD']; e = y - eye[1]; v = np.where(e > 0, e + .008, e * .068 / .0665 + .008); u = x * .0315 / eye[0]; mt = np.where((y > 1.672 - .3 * np.clip(.07 - z, 0, .2)) & (z < .115) & (y > 1.56) & ~((np.abs(x) > .068) & (y < 1.64) & (z > -.02)), M['HAIR'], np.where(y > 1.475, M['FACE'], M['SKIN'])).astype(float)
    if kind == 'arm': part = np.where(x > 0, P['ARML'], P['ARMR']); w1 = m['fore']; w2 = np.maximum(m['arm'], (y < 1.2) * 1.); mt = np.where((y < .905) & (mat != 'ARM'), M['SKIN'], M['ARM']).astype(float)
    if kind == 'leg': part = np.where(x > 0, P['LEGL'], P['LEGR']); w1 = m['knee']; w2 += 1; v = np.clip(m['foot'] * 1.3, 0, 1); mt = np.where(y < (.055 if mat == 'LEG' else .4), M['FOOT'], M['LEG']).astype(float)
    if kind in ('tunic', 'long'):
        a = (m['arm'] > .03) & (y > 1.13); part = np.where(a, np.where(x > 0, P['ARML'], P['ARMR']), 0); w2 = m['arm'] * a; w1 = np.where(a, m['fore'], np.clip((.93 - y) / .36, 0, 1) if kind == 'tunic' else np.clip((.93 - y) * .7, 0, .55)); lo = np.percentile(y, 1); low = .497 if kind == 'tunic' else .06
        v = np.where(y < .93, .93 + (y - .93) * (.93 - low) / max(.05, .93 - lo), y); v = v if kind == 'tunic' else np.where(v > .93, v, .5 + (v - .06) * .494); ys = np.linspace(y.min(), y.max(), 14); rx = np.interp(y, ys, [max(.08, np.abs(x[np.abs(y - q) < .05]).max(initial=.1)) for q in ys]); rz = np.interp(y, ys, [max(.06, np.abs(z[np.abs(y - q) < .05]).max(initial=.1)) for q in ys]); u = np.arctan2(x / rx, z / rz) / (2 * PI) * 16 % 16
    if kind == 'mantle': part[:] = P['MANTLE']; q = np.clip((1.46 - y) / (1.46 - y.min()), 0, 1); w1 = q * q; u = np.clip(.5 + x / (2 * np.abs(x).max()), 0, 1); v = q
    A = dict(p=p, n=m['n'], g=np.stack([part, np.full(n, O[opt] if opt else 0), mt], 1), ao=np.clip(m['ao'], 0, 1), w=np.stack([w1, w2], 1), uv=np.stack([u, v], 1), t=t)
    if kind in ('tunic', 'long'): # a second copy of the vertices along the front seam, where the weave coordinate starts again
        U = A['uv'][:, 0][t]; cr = (U.max(1) - U.min(1)) > 8; new = {}; t = t.copy(); add = []
        for f in np.where(cr)[0]:
            for j in range(3):
                i = t[f, j]
                if A['uv'][i, 0] < 8: new.setdefault(i, n + len(new)); t[f, j] = new[i]
        if new:
            ids = list(new); B = {k: np.concatenate([a, a[ids]]) for k, a in A.items() if k != 't'}; B['uv'][n:, 0] += 16; A = {**B, 't': t}
    return A
S = {k: load(k) for k in src if '/' in k and isinstance(src[k], dict)}
def body(f):
    s = S[f + '/skin']; y = s['p'][:, 1]; return cut(s, (s['head'] > .5) & (y > 1.40) | (y > 1.32) & (np.abs(s['p'][:, 0]) < .085) & (s['p'][:, 2] > -.02)), cut(s, (s['arm'] > .6) & (y < 1.34)), cut(s, (s['leg'] > .6) & (y < (.46 if f == 'woman' else .80)))
FIG = {}
m, w, e = body('man'), body('woman'), body('spain'); hands = cut(e[1], e[1]['p'][:, 1] < .93); sleeve = S['spain/g_shirt']; sleeve = cut(sleeve, (sleeve['arm'] > .3) | (sleeve['p'][:, 1] > 1.22)); hose = S['spain/g_hose']; hose = cut(hose, hose['p'][:, 1] < .95); eye = lambda f: src[f + '/eyeL']
Y = S['man/g_yacolla_short']; C = S['spain/g_cape']
def drape(m, r=.235): # cloth that lay over raised arms falls down their sides
    p = m['p']; e = np.clip(np.abs(p[:, 0]) - r, 0, None); p[:, 0] = np.sign(p[:, 0]) * (np.minimum(np.abs(p[:, 0]), r) + e * .16); p[:, 1] -= np.minimum(e, .13) * .95; p[:, 2] *= 1 + .1 * np.clip(e / .1, 0, 1)
for c in (Y, C, S['woman/g_lliclla']): drape(c)

#        geometry, kind, opt, mat, triangles near / mid / far
FIG['man'] = [(m[0], 'face', 'TUNIC', '', (760, 130, 34)), (m[1], 'arm', 'TUNIC', '', (420, 90, 24)), (m[2], 'leg', 'LEGS', 'LEG', (420, 90, 24)), (S['man/g_unku_plain'], 'tunic', 'TUNIC', 'TUNIC', (760, 170, 48)), (S['man/g_helmet_cane'], 'head', 'HELMET', 'HAT', (420, 80, 20)), (S['man/g_llautu'], 'head', 'LLAUTU', 'TRIM', (200, 48, 0)), (Y, 'mantle', 'MANTLE', 'MANTLE', (420, 100, 24)), ('man/h_andean', 'hair', 'HAIR', 'HAIR', ((16, 4, 4), (9, 2, 2), (6, 1, 1)), 1.47)]
FIG['woman'] = [(w[0], 'face', 'LONG', '', (760, 130, 34)), (w[1], 'arm', 'LONG', '', (420, 90, 24)), (w[2], 'leg', 'LONG', 'LEG', (240, 30, 0)), (S['woman/g_acsu'], 'long', 'LONG', 'TUNIC', (760, 170, 48)), (S['woman/g_chumpi'], 'head', 'LONG', 'TRIM', (160, 40, 0)), (S['woman/g_lliclla'], 'mantle', 'MANTLE', 'MANTLE', (420, 100, 24)), ('woman/h_long_f', 'hair', 'LONG', 'HAIR', ((16, 4, 6), (9, 2, 3), (6, 1, 1)), 1.28)]
FIG['spain'] = [(e[0], 'face', 'TUNIC', '', (760, 130, 34)), (hands, 'arm', 'TUNIC', '', (200, 30, 8)), (sleeve, 'tunic', 'TUNIC', 'ARM', (560, 110, 28)), (join(S['spain/g_breeches'], hose), 'leg', 'LEGS', 'LEG', (480, 90, 20)), (S['spain/g_boots'], 'leg', 'LEGS', 'BOOT', (320, 72, 16)), (S['spain/g_jerkin'], 'tunic', 'TUNIC', 'TUNIC', (800, 170, 40)), (S['spain/g_kettle'], 'head', 'STEELHAT', 'STEEL', (380, 84, 24)), (C, 'mantle', 'MANTLE', 'MANTLE', (420, 100, 24)), ('spain/h_short', 'hair', 'HAIR', 'HAIR', ((16, 5, 3), (9, 2, 1), (6, 1, 1)), 1.52), ('spain/h_beard_full', 'hair', 'TUNIC', 'HAIR', ((18, 1, 6), (10, 1, 3), (7, 1, 2)), 1.44)]
arr = {}; info = {}
for f, L in FIG.items():
    for q in range(3):
        R = []
        for it in L:
            g, kind, opt, mat, n = it[:5]
            if kind == 'hair': R.append(finish(shell(g, *n[q], low=it[5]), 'head', opt, mat)); continue
            if n[q]: R.append(finish(decimate(g, n[q]), kind, opt, mat, eye(f)))
        if f == 'woman':
            for r in R: # the belt turns with the trunk, not with the head
                if (r['g'][:, 2] == M['TRIM']).all(): r['g'][:, 0] = 0; r['w'][:] = 0
        c = 0; T = []
        for r in R: T.append(r['t'] + c); c += len(r['p'])
        J = lambda k: np.concatenate([r[k] for r in R]); k = f'{f}{q}_'; arr[k + 'p'] = np.round(J('p') * 1e4).astype(np.int16); arr[k + 'n'] = np.round(J('n') * 127).astype(np.int8); arr[k + 'g'] = J('g').astype(np.uint8); arr[k + 'a'] = np.round(J('ao') * 255).astype(np.uint8); arr[k + 'w'] = np.round(J('w').clip(0, 1) * 255).astype(np.uint8); arr[k + 'u'] = np.round(J('uv') * 1000).astype(np.int16); arr[k + 't'] = np.concatenate(T).astype(np.uint16); info[k] = [int(c), len(arr[k + 't'])]
print(info, save(sys.argv[2], {}, arr))
