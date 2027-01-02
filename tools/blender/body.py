"""Bakes game/assets/people/human.hmz: one topology for every man, woman and child, three LODs, morphs, skin weights, brows, lashes, mouth.
Run: <bpy python> tools/blender/body.py   (about a minute). Textures: skins.py. Garments: garments_*.py. Hair: hair_*.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import *
import bpy
LISTS = {'eyebrows': ['eyebrow%03d' % i for i in range(1, 13)], 'eyelashes': ['eyelashes01', 'eyelashes02', 'eyelashes03']}
B = base(); nb0 = len(B.V0)
M0 = dict(sex='male', age=32, muscle=.62, weight=.45, ideal=.6)
V0 = B.V0 + B.macro(**M0); X0, JT = fit(V0); W0 = skin_weights(X0, JT)
# ------------------------------------------------------------------ uv atlas (1024 x 1536): face magnified, hands and feet share one side
def density(c, w, k, n=2048):
    x = (np.arange(n) + .5) / n; d = 1 + k * np.exp(-np.abs((x - c) / w) ** 4); a = np.concatenate([[0], np.cumsum(d)]); a /= a[-1]; return np.linspace(0, 1, n + 1), a
HU, HV = density(.5, .215, 3.0), density(.40, .25, 1.6)      # lateral, vertical (0 chin .. 1 crown) warp of the head island
RECT = {'head': (.0, .3345, 1., 1.), 'body': (.002, .002, .47, .332), 'hand': (.475, .002, .745, .2), 'foot': (.75, .002, .998, .16), 'mouth': (.75, .17, .998, .332), 'eye': (.475, .21, .74, .332)}   # u0 v0 u1 v1
SRCR = {'head': (.641, .149, .994, .818), 'body': (.009, .138, .752, .974), 'handR': (.361, .012, .554, .197), 'handL': (.57, .011, .763, .196), 'footR': (.023, .010, .191, .169), 'footL': (.198, .010, .366, .169), 'mouth': (.758, .012, .924, .136), 'eyeR': (.012, .547, .077, .633), 'eyeL': (.086, .547, .151, .633)}
def island(uv):
    o = np.full(len(uv), '', object)
    for k, r in SRCR.items(): o[(uv[:, 0] > r[0] - 1e-3) & (uv[:, 0] < r[2] + 1e-3) & (uv[:, 1] > r[1] - 1e-3) & (uv[:, 1] < r[3] + 1e-3)] = k if k != 'body' else 'body'
    o[(uv[:, 1] > .197) & (uv[:, 0] < .641) & ~((uv[:, 0] < .152) & (uv[:, 1] > .546) & (uv[:, 1] < .634) & (uv[:, 0] < .078)) & (o == '')] = 'body'; return o
def remap(uv, isl):
    r = SRCR[isl]; d = RECT[isl.rstrip('LR')]; a = np.clip((uv[:, 0] - r[0]) / (r[2] - r[0]), 0, 1); b = np.clip((uv[:, 1] - r[1]) / (r[3] - r[1]), 0, 1)
    if isl == 'head': a, b = np.interp(b, *HU), np.interp(1 - a, *HV)       # turned upright, face centred
    elif isl in ('handL', 'footL'): a = 1 - a
    return np.stack([d[0] + a * (d[2] - d[0]), d[1] + b * (d[3] - d[1])], 1)
def unmap(au, av):
    """atlas uv grid -> MakeHuman uv (for the skin bake)"""
    out = np.full(au.shape + (2,), np.nan)
    for k, d in RECT.items():
        m = (au >= d[0] - .002) & (au <= d[2] + .002) & (av >= d[1] - .002) & (av <= d[3] + .002); s = k if k in SRCR else k + 'R'; r = SRCR[s]; a = np.clip((au[m] - d[0]) / (d[2] - d[0]), 0, 1); b = np.clip((av[m] - d[1]) / (d[3] - d[1]), 0, 1)
        if k == 'head': a, b = 1 - np.interp(b, HV[1], HV[0]), np.interp(a, HU[1], HU[0])
        out[m] = np.stack([r[0] + a * (r[2] - r[0]), r[1] + b * (r[3] - r[1])], -1)
    return out
def islands_of_quads():
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(B.VT); e = np.concatenate([B.QT[:, [i, (i + 1) % 4]] for i in range(4)]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); q = l[B.QT[:, 0]]; names = np.full(len(q), '', object)
    for k in np.unique(q):
        m = q == k; c = B.VT[np.unique(B.QT[m])].mean(0); x = X0[np.unique(B.Q[m])][:, 0].mean(); n = m.sum(); names[m] = {3116: 'head', 398: 'mouth', 3938: 'body'}.get(n) or ({293: 'eye', 1598: 'hand', 1072: 'foot'}[n] + ('L' if x > 0 else 'R'))
    return names
if __name__ == '__main__':
    QI = islands_of_quads(); UV = np.zeros((len(B.QT), 4, 2))
    for k in np.unique(QI): m = QI == k; UV[m] = remap(B.VT[B.QT[m]].reshape(-1, 2), k).reshape(-1, 4, 2)
    # eye sockets: only the two rings next to the lids are ever seen
    rim = set(np.unique(B.Q[QI == 'head'])) ; sock = np.char.startswith(QI.astype(str), 'eye'); keep = ~sock
    for _ in range(2): add = sock & np.array([any(v in rim for v in q) for q in B.Q]); keep |= add; rim |= set(np.unique(B.Q[add]))
    Q, QI, UV = B.Q[keep], QI[keep], UV[keep]
    def lod(ratio):
        """ratio: island -> keep fraction. Decimates in Blender, returns (positions, tris, uv per corner)"""
        bpy.ops.wm.read_factory_settings(use_empty=True); used = np.unique(Q); rm = np.full(nb0, -1); rm[used] = np.arange(len(used)); me = bpy.data.meshes.new('b'); me.from_pydata(X0[used].tolist(), [], rm[Q].tolist()); ul = me.uv_layers.new(name='uv'); ul.data.foreach_set('uv', UV.reshape(-1)); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
        res = []
        for k, r in ratio.items():
            # one object per island group, borders pinned by a weight group so the pieces still meet
            m = np.isin(QI, [k] if k[-1:] not in '*' else [k[:-1] + 'L', k[:-1] + 'R']); c = o.copy(); c.data = me.copy(); bpy.context.scene.collection.objects.link(c); import bmesh; bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(~m)[0]], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(c.data); bm.free()
            if r < 1:
                bord = np.zeros(len(c.data.vertices)); ec = {}
                for p in c.data.polygons:
                    for e in p.edge_keys: ec[e] = ec.get(e, 0) + 1
                g = c.vertex_groups.new(name='g'); bv = {v for e, n in ec.items() if n == 1 for v in e}; co = np.array([v.co for v in c.data.vertices])
                for i in range(len(co)): g.add([i], 0.0 if i in bv else 1.0, 'REPLACE')
                d = c.modifiers.new('d', 'DECIMATE'); d.ratio = r; d.use_collapse_triangulate = True; d.vertex_group = 'g'; d.vertex_group_factor = .6
            dg = bpy.context.evaluated_depsgraph_get(); ev = c.evaluated_get(dg).to_mesh(); P = np.array([v.co for v in ev.vertices]); T = np.array([p.vertices[:] for p in ev.polygons]); ly = ev.uv_layers[0].data; U = np.array([[ly[i].uv[:] for i in p.loop_indices] for p in ev.polygons]); res.append((P, T, U, k)); bpy.data.objects.remove(c)
        return res
    used = np.unique(np.concatenate([Q.ravel()] + [np.unique(B.grp[g][..., 0]) for g in ('helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue')] + [B.grp[g][..., 0].ravel() for g in ()]))
    for i in (1, 2):
        for s in 'lr': used = np.union1d(used, np.unique(read_lash_ids := np.concatenate([np.unique(np.array(q)[..., 0]) for q in [B.grp[f'helper-{s}-eyelashes-{i}']]])))
    AR, META = {}, {'parts': {}, 'bones': BONES, 'morphs': {}, 'expr': {}}
    extra = {}
    for d in ('eyebrows', 'eyelashes'):
        for n in LISTS[d]: I, w, D, sc = read_mhclo(f'{SRC}/sys/{d}/{n}/{n}.mhclo'); extra[n] = (I, w, D, sc); used = np.union1d(used, np.unique(I))
    I, w, D, sc = read_mhclo(f'{SRC}/sys/teeth/teeth_base/teeth_base.mhclo'); extra['teeth'] = (I, w, D, sc); used = np.union1d(used, np.unique(I))
    RM = np.full(nb0, -1); RM[used] = np.arange(len(used)); print('base verts', len(used)); Tb = RM[tris(Q)]; XU = X0[used]
    AR['pos'], META['posScale'] = qpos(XU); wi, ww = top4(W0[used]); AR['wi'], AR['ww'] = wi, ww; AR['quads'] = RM[Q].astype(np.uint16)
    # body parts as material masks: 0 head 1 neck/trunk ... (only used by tools and decals)
    RATIO = [{'head': 1, 'mouth': .5, 'body': .42, 'hand*': .5, 'foot*': .28, 'eye*': 1}, {'head': .30, 'body': .17, 'hand*': .11, 'foot*': .06}, {'head': .075, 'body': .05, 'hand*': .015, 'foot*': .012}]
    for L, ratio in enumerate(RATIO):
        pos, tri, uv, grp = [], [], [], []; o = 0
        for P, T, U, k in lod(ratio):
            pos.append(P); tri.append(T + o); uv.append(U); grp.append(np.full(len(T), 0 if k in ('head', 'mouth', 'eye*') else 1)); o += len(P)
        P, T, U, G = np.concatenate(pos), np.concatenate(tri), np.concatenate(uv), np.concatenate(grp); ids, bw, d = closest_bary(P, XU, Tb); print('lod', L, len(T), 'tris, max snap', d.max())
        # render vertices: split at uv seams and between head and body mesh
        key = np.concatenate([np.round(U.reshape(-1, 2) * 16384).astype(np.int64), T.reshape(-1, 1), np.repeat(G, 3)[:, None]], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1, 3); src = T.ravel()[first]; g = np.repeat(G, 3)[first]
        order = np.argsort(g, kind='stable'); rk = np.empty_like(order); rk[order] = np.arange(len(order)); src = src[order]; AR[f'l{L}_id'] = ids[src].astype(np.uint16); AR[f'l{L}_bw'] = np.round(bw[src] * 65535).astype(np.uint16); AR[f'l{L}_uv'] = np.round(U.reshape(-1, 2)[first][order] * 65535).clip(0, 65535).astype(np.uint16); ti = rk[inv]; to = np.argsort(G, kind='stable'); AR[f'l{L}_ix'] = ti[to].astype(np.uint16); META['parts'][f'l{L}'] = {'headTris': int((G == 0).sum()), 'headVerts': int((g == 0).sum())}
    # ------------------------------------------------------------------ morphs: signed pairs, sparse, 8 bit
    FIT0 = lambda V: fit(V, V0)[0]; oi, ov, off = [], [], 0
    def sparse(D, name, kind, sign, wide=False):
        global off
        D = D[used]; m = np.abs(D).max(1) > 6e-5; i = np.where(m)[0]
        if not len(i): print('empty', name); return
        s = float(np.abs(D[i]).max()) / 127; META[kind].setdefault(name, {})[sign] = [off, len(i), s]; oi.append(i.astype(np.uint16)); ov.append(np.round(D[i] / s).astype(np.int8)); off += len(i)
    def full(D, name):
        D = D[used]; q, s = qpos(D); AR['mac_' + name] = q; META['morphs'][name] = {'full': s}
    mac = lambda **k: fit(B.V0 + B.macro(**{**M0, **k}))[0] - X0
    fem = mac(sex='female', age=26, muscle=.5, weight=.42, cup=.5); full(fem, 'female'); full(mac(age=11, muscle=.5, weight=.45), 'child'); full(mac(age=78, muscle=.5), 'old'); full(mac(sex='female', age=70, muscle=.45, weight=.5, cup=.5) - fem, 'femaleOld')
    full(mac(muscle=1.0), 'muscle'); full(mac(weight=1.0), 'heavy'); full(mac(weight=.0), 'lean'); full(mac(race={'asian': 1}), 'asian'); full(mac(race={'african': 1}), 'african')
    PAIR = {  # name: (folder/target-, positive, negative)
        'headAge': ('head/head-age', 'incr', 'decr'), 'headFat': ('head/head-fat', 'incr', 'decr'), 'headWide': ('head/head-scale-horiz', 'incr', 'decr'), 'headTall': ('head/head-scale-vert', 'incr', 'decr'), 'headDeep': ('head/head-scale-depth', 'incr', 'decr'), 'headBack': ('head/head-back-scale-depth', 'incr', 'decr'),
        'temple': ('forehead/forehead-temple', 'incr', 'decr'), 'foreheadRound': ('forehead/forehead-nubian', 'incr', 'decr'), 'foreheadTall': ('forehead/forehead-scale-vert', 'incr', 'decr'), 'foreheadOut': ('forehead/forehead-trans', 'forward', 'backward'),
        'browAngle': ('eyebrows/eyebrows-angle', 'up', 'down'), 'browHigh': ('eyebrows/eyebrows-trans', 'up', 'down'), 'browOut': ('eyebrows/eyebrows-trans', 'forward', 'backward'),
        'noseHump': ('nose/nose-hump', 'incr', 'decr'), 'noseConvex': ('nose/nose-curve', 'convex', 'concave'), 'noseGreek': ('nose/nose-greek', 'incr', 'decr'), 'noseW1': ('nose/nose-width1', 'incr', 'decr'), 'noseW2': ('nose/nose-width2', 'incr', 'decr'), 'noseW3': ('nose/nose-width3', 'incr', 'decr'), 'noseTip': ('nose/nose-point', 'down', 'up'), 'noseTipW': ('nose/nose-point-width', 'incr', 'decr'), 'noseLong': ('nose/nose-scale-vert', 'incr', 'decr'), 'noseWide': ('nose/nose-scale-horiz', 'incr', 'decr'), 'noseDeep': ('nose/nose-scale-depth', 'incr', 'decr'), 'noseVol': ('nose/nose-volume', 'incr', 'decr'), 'noseFlare': ('nose/nose-flaring', 'incr', 'decr'), 'nostril': ('nose/nose-nostrils-width', 'incr', 'decr'), 'nostrilAngle': ('nose/nose-nostrils-angle', 'up', 'down'), 'septum': ('nose/nose-septumangle', 'incr', 'decr'), 'noseBase': ('nose/nose-base', 'up', 'down'), 'noseSide': ('nose/nose-trans', 'in', 'out'), 'noseY': ('nose/nose-trans', 'up', 'down'),
        'mouthWide': ('mouth/mouth-scale-horiz', 'incr', 'decr'), 'lipUp': ('mouth/mouth-upperlip-volume', 'incr', 'decr'), 'lipLow': ('mouth/mouth-lowerlip-volume', 'incr', 'decr'), 'lipUpH': ('mouth/mouth-upperlip-height', 'incr', 'decr'), 'lipLowH': ('mouth/mouth-lowerlip-height', 'incr', 'decr'), 'mouthAngle': ('mouth/mouth-angles', 'up', 'down'), 'cupid': ('mouth/mouth-cupidsbow', 'incr', 'decr'), 'mouthY': ('mouth/mouth-trans', 'up', 'down'), 'mouthOut': ('mouth/mouth-trans', 'forward', 'backward'), 'laughLine': ('mouth/mouth-laugh-lines', 'in', 'out'), 'philtrum': ('mouth/mouth-philtrum-volume', 'incr', 'decr'), 'mouthSide': ('mouth/mouth-trans', 'in', 'out'),
        'chinWide': ('chin/chin-width', 'incr', 'decr'), 'chinTall': ('chin/chin-height', 'incr', 'decr'), 'chinOut': ('chin/chin-prominent', 'incr', 'decr'), 'chinProg': ('chin/chin-prognathism', 'incr', 'decr'), 'chinCleft': ('chin/chin-cleft', 'incr', 'decr'), 'jawBone': ('chin/chin-bones', 'incr', 'decr'), 'jawDrop': ('chin/chin-jaw-drop', 'incr', 'decr'),
        'cheekBone': ('cheek/l-cheek-bones', 'incr', 'decr'), 'cheekIn': ('cheek/l-cheek-inner', 'incr', 'decr'), 'cheekVol': ('cheek/l-cheek-volume', 'incr', 'decr'), 'cheekY': ('cheek/l-cheek-trans', 'up', 'down'),
        'eyeBag': ('eyes/l-eye-bag', 'incr', 'decr'), 'eyeBagH': ('eyes/l-eye-bag-height', 'incr', 'decr'), 'eyeInY': ('eyes/l-eye-corner1', 'up', 'down'), 'eyeOutY': ('eyes/l-eye-corner2', 'up', 'down'), 'epicanthus': ('eyes/l-eye-epicanthus', 'in', 'out'), 'eyeFold': ('eyes/l-eye-eyefold', 'down', 'up'), 'eyeFoldAngle': ('eyes/l-eye-eyefold-angle', 'down', 'up'), 'eyeFoldVol': ('eyes/l-eye-eyefold', 'convex', 'concave'), 'eyeH1': ('eyes/l-eye-height1', 'incr', 'decr'), 'eyeH2': ('eyes/l-eye-height2', 'incr', 'decr'), 'eyeH3': ('eyes/l-eye-height3', 'incr', 'decr'), 'eyePush1': ('eyes/l-eye-push1', 'out', 'in'), 'eyePush2': ('eyes/l-eye-push2', 'out', 'in'), 'eyeSize': ('eyes/l-eye-scale', 'incr', 'decr'), 'eyeApart': ('eyes/l-eye-trans', 'out', 'in'), 'eyeY': ('eyes/l-eye-trans', 'up', 'down'),
        'earSize': ('ears/l-ear-scale', 'incr', 'decr'), 'earLobe': ('ears/l-ear-lobe', 'incr', 'decr'), 'earOut': ('ears/l-ear-wing', 'incr', 'decr'), 'earTall': ('ears/l-ear-scale-vert', 'incr', 'decr'),
        'neckDouble': ('neck/neck-double', 'incr', 'decr'), 'neckWide': ('neck/neck-scale-horiz', 'incr', 'decr'), 'neckDeep': ('neck/neck-scale-depth', 'incr', 'decr'),
        'belly': ('stomach/stomach-pregnant', 'incr', 'decr'), 'bellyTone': ('stomach/stomach-tone', 'decr', 'incr'), 'vshape': ('torso/torso-vshape', 'incr', 'decr'), 'pecs': ('torso/torso-muscle-pectoral', 'incr', 'decr'), 'chestDeep': ('torso/torso-scale-depth', 'incr', 'decr'), 'waist': ('measure/measure-waist-circ', 'incr', 'decr'), 'hipsW': ('measure/measure-hips-circ', 'incr', 'decr'), 'bust': ('measure/measure-bust-circ', 'incr', 'decr'), 'thighs': ('measure/measure-thigh-circ', 'incr', 'decr'), 'calves': ('measure/measure-calf-circ', 'incr', 'decr'), 'arms': ('measure/measure-upperarm-circ', 'incr', 'decr')}
    ONE = {'faceOval': 'head/head-oval', 'faceRound': 'head/head-round', 'faceSquare': 'head/head-square', 'faceRect': 'head/head-rectangular', 'faceTri': 'head/head-triangular', 'faceInvTri': 'head/head-invertedtriangular', 'faceDiamond': 'head/head-diamond', 'chinTri': 'chin/chin-triangle', 'asymBrow': 'asym/asym-brown-1-l', 'asymCheek': 'asym/asym-cheek-1-l', 'asymEye': 'asym/asym-eye-1-l', 'asymJaw': 'asym/asym-jaw-1-l', 'asymMouth': 'asym/asym-mouth-1-l', 'asymNose': 'asym/asym-nose-1-l', 'asymNose2': 'asym/asym-nose-2-l', 'asymNose3': 'asym/asym-nose-3-l', 'asymChin': 'asym/asym-chin-1-l'}
    T_ = lambda n: FIT0(V0 + (B.sym(n) if '/l-' in n else B.t(n))) - X0
    for n, (p, a, b) in PAIR.items():
        for sg, e in (('p', a), ('n', b)):
            f = f'{p}-{e}'
            if f in B.names: sparse(T_(f), n, 'morphs', sg)
            else: print('missing', f)
    for n, f in ONE.items():
        if f in B.names: sparse(T_(f), n, 'morphs', 'p')
        else: print('missing', f)
    U_ = 'expression/units/caucasian/'; E1 = lambda *a: sum(FIT0(V0 + B.t(U_ + n, k)) - X0 for n, k in a)
    EX = {'blinkL': [('eye-left-closure', 1)], 'blinkR': [('eye-right-closure', 1)], 'squint': [('eye-left-slit', 1), ('eye-right-slit', 1)], 'wide': [('eye-left-opened-up', 1), ('eye-right-opened-up', 1)], 'browIn': [('eyebrows-left-inner-up', 1), ('eyebrows-right-inner-up', 1)], 'browOut': [('eyebrows-left-extern-up', 1), ('eyebrows-right-extern-up', 1)], 'browDown': [('eyebrows-left-down', 1), ('eyebrows-right-down', 1)],
          'smile': [('mouth-corner-puller', 1)], 'frown': [('mouth-depression', 1)], 'press': [('mouth-compression', 1)], 'pucker': [('mouth-pursing', 1)], 'stretch': [('mouth-retraction', 1)], 'snarl': [('nose-left-elevation', 1), ('nose-right-elevation', 1), ('mouth-elevation', .6)], 'part': [('mouth-parling', 1)], 'flare': [('nose-left-dilatation', 1), ('nose-right-dilatation', 1)], 'neck': [('neck-platysma', 1)]}
    for n, a in EX.items(): D = E1(*a); sparse(D, n, 'expr', 'p'); i = np.abs(D).max(1).argmax(); print(n, 'max', (np.abs(D).max() * 1000).round(1), 'mm at', X0[i].round(3))
    AR['mi'], AR['mv'] = np.concatenate(oi), np.concatenate(ov)
    # ------------------------------------------------------------------ vertex masks: lips, flush, scalp, beard (0..255)
    def sup(*ns):
        d = sum(np.linalg.norm(T_(n), axis=1) for n in ns); return d / d.max()
    lips = np.clip(sup('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr') * 2.2 - .35, 0, 1); nose = np.clip(sup('nose/nose-point-width-incr') * 1.6, 0, 1); ck = np.clip(sup('cheek/l-cheek-volume-incr') * 1.3, 0, 1); ears = np.clip(sup('ears/l-ear-scale-incr') * 2, 0, 1)
    flush = np.clip(nose * .9 + ck * .6 + ears * .9, 0, 1); AR['mask'] = np.round(np.stack([lips, flush, ears, np.clip(lips * 0, 0, 1)], 1)[used] * 255).astype(np.uint8)
    # ------------------------------------------------------------------ brows, lashes, teeth, tongue: bound to base vertices, offsets in metres
    def bind_mhclo(n, obj):
        I, w, D, sc = extra[n]; V, vt, F, FT = read_obj(obj); S = np.ones(3)
        for i, a in enumerate('xyz'):
            if a in sc: p, q, v = sc[a]; S[i] = abs(V0[p, i] - V0[q, i]) / v
        s = 1.70 / (V0[np.unique(B.Q), 1].max() - V0[np.unique(B.Q), 1].min()) * HEADK; return I, w, D * S * s, V, vt, F, FT
    parts = {}
    for d in ('eyebrows', 'eyelashes'):
        for n in LISTS[d]:
            I, w, D, V, vt, F, FT = bind_mhclo(n, f'{SRC}/sys/{d}/{n}/{n}.obj'); src, uv, T = weld_split(F, FT, vt); parts[n] = (RM[I[src]], w[src], D[src], uv, T); print(n, len(T), 'tris')
    # brow/lash sheet: 4 x 4 cells of 512x256, cell index = order here
    from PIL import Image
    sheet = Image.new('L', (2048, 1024)); cells = list(parts)
    for i, n in enumerate(cells):
        d = 'eyebrows' if n.startswith('eyebrow') else 'eyelashes'; im = Image.open(f'{SRC}/sys/{d}/{n}/{n}.png').convert('RGBA'); uv = parts[n][3]; u0, v0, u1, v1 = *uv.min(0), *uv.max(0); W_, H_ = im.size; c = im.getchannel('A').crop((int(u0 * W_), int((1 - v1) * H_), int(np.ceil(u1 * W_)), int(np.ceil((1 - v0) * H_)))).resize((504, 248), Image.LANCZOS); x, y = i % 4 * 512 + 4, i // 4 * 256 + 4; sheet.paste(c, (x, y)); uv2 = np.stack([(x + (uv[:, 0] - u0) / (u1 - u0) * 504) / 2048, 1 - (y + (1 - (uv[:, 1] - v0) / (v1 - v0)) * 248) / 1024], 1); parts[n] = (*parts[n][:3], uv2, parts[n][4])
    sheet.convert('RGB').save(f'{OUT}/brows.webp', quality=82, method=6)
    I, w, D, V, vt, F, FT = bind_mhclo('teeth', f'{SRC}/sys/teeth/teeth_base/teeth_base.obj'); tx = np.asarray(Image.open(f'{SRC}/sys/teeth/teeth_base/teeth.png').convert('RGB'), float) / 255; P = (X0[I] * w[..., None]).sum(1) + D; src, uv, T = weld_split(F, FT, vt); col = tx[((1 - uv[:, 1]) * (tx.shape[0] - 1)).astype(int).clip(0), (uv[:, 0] * (tx.shape[1] - 1)).astype(int).clip(0)]
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], F.tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = min(1, 1500 / len(F)); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P2 = np.array([v.co for v in ev.vertices]); T2 = np.array([p.vertices[:] for p in ev.polygons]); near = cKDTree(P[src]).query(P2)[1]; tcol = col[near]; low = P2[:, 1] < np.median(P2[:, 1]); k0 = src[near]
    AR['th_id'], AR['th_bw'], AR['th_of'] = RM[I[k0]].astype(np.uint16), w[k0].astype(np.float32), (P2 - (X0[I[k0]] * w[k0][..., None]).sum(1)).astype(np.float32); AR['th_ix'] = T2.astype(np.uint16); AR['th_co'] = np.round(tcol * 255).astype(np.uint8); print('teeth', len(T2))
    tq = tris(B.grp['helper-tongue'][..., 0]); tv, ti = np.unique(tq, return_inverse=True); AR['tg_id'], AR['tg_ix'] = RM[tv].astype(np.uint16), ti.reshape(-1, 3).astype(np.uint16)
    for n in cells: I_, w_, D_, uv_, T_2 = parts[n]; AR['c_' + n + '_id'], AR['c_' + n + '_bw'], AR['c_' + n + '_of'], AR['c_' + n + '_uv'], AR['c_' + n + '_ix'] = I_.astype(np.uint16), w_.astype(np.float32), D_.astype(np.float32), np.round(uv_ * 65535).astype(np.uint16), T_2.astype(np.uint16)
    META['cards'] = cells
    for S, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')): AR['eye' + S] = RM[np.unique(B.grp[g][..., 0])].astype(np.uint16)
    R, P = bind_frames(JT); META['bind'] = {n: [*np.round(R[n].T.ravel(), 6).tolist(), *np.round(P[n], 6).tolist()] for n in BONES}   # column-major rotation, then position
    META['help'] = {n: list(h) for n, h in HELP.items()}; META['height'] = 1.7
    # finger joints in the base vertex set, so hands of every size close correctly: nearest vertex ring average
    np.savez_compressed(f'{CACHE}/template.npz', X0=X0, V0=V0, used=used, RM=RM, W=W0, Q=Q, fem=mac(sex='female', age=26, muscle=.5, weight=.42, cup=.5), **{'J_' + k: v for k, v in JT.items()})
    n = save(f'{OUT}/human.hmz', META, AR); print('human.hmz', n // 1024, 'KB'); [print(k, v.shape, v.nbytes // 1024) for k, v in AR.items() if v.nbytes > 60000]
