"""Stage 3: everything together.  hero_build.py name [nolod]
LOD0 = scan without its face + living face + teeth; LOD1..3 = the whole scan, decimated, its own (still) face."""
from hero_lib import *
from hero_chars import CH
from hero_rig import pack_w, BI
from hero_pack import pack, webp
from hero_tex import *
from mhlib import BONES
import pickle
LODS = (20000, 5500, 1300)
def classes(C, r, g, col, mr):
    """per scan vertex: skin, hair, metal allowed"""
    V = r['Vsrc']; W = r['W']; first, inv = r['first'], r['inv']; F = inv[r['T']]; S_ = smoother(F, len(first)); uv = g['UV'][first]; sm = gaussian_filter(col, (4, 4, 0)); c = sample(sm, uv); mm = sample(mr, uv)[:, 2]; U = V[first]; w = W[first]; hd = w[:, [BI['head'], BI['jaw']]].sum(1); nk = w[:, BI['neck']]; hn = w[:, [i for b, i in BI.items() if b[:-1] in ('hand',) or b[:2] in ('th', 'ix', 'md', 'rg', 'pk') and b[2:3].isdigit()]].sum(1)
    mx = c.max(1); s = (mx - c.min(1)) / np.maximum(mx, 1e-3); hue = (c[:, 1] - c[:, 2]) / np.maximum(c[:, 0] - c[:, 2], 1e-3); k = C.get('skin', dict(sat=(.24, .34), lum=(.15, .25), top=9)); red = ss(.76, .71, c[:, 1] / np.maximum(c[:, 0], 1e-3)) * ((c[:, 0] > c[:, 1] * 1.08) & (c[:, 1] >= c[:, 2] * .9)); q = ss(*k['sat'], s) * ss(*k['lum'], mx) * red; zone = np.maximum(ss(.08, .25, hd + nk), ss(.5, .8, hn)) * (U[:, 1] > k.get('neck', 1.44)) + ss(.5, .8, hn) * (U[:, 1] <= k.get('neck', 1.44)); skin = q * np.minimum(zone, 1)
    for z_ in C.get('bare', []): skin = np.maximum(skin, z_(U, w, BI) * q)
    for _ in range(3): skin = .5 * skin + .5 * (S_ @ skin)
    skin = ss(.3, .7, skin)
    for z_ in C.get('noskin', []): skin = skin * (1 - z_(U, w, BI))
    hair = ss(.4, .8, hd) * (1 - skin) * ss(k.get('hairy', 1.43), k.get('hairy', 1.43) + .01, U[:, 1])
    for z_ in C.get('nohair', []): hair *= 1 - z_(U, w, BI)
    met = C['metal'](U, w, BI, c, mm) if 'metal' in C else np.ones(len(U))
    for _ in range(2): met = .5 * met + .5 * (S_ @ met)
    return skin[inv], hair[inv], met[inv]
def body_maps(name, C, g, r, mats, S=2048):
    """colour kept as scanned (seams closed), finer relief added where the scan only has colour"""
    skin, hair, met = mats; R = min(g['col'].shape[0], C.get('colsize', 3072)) if g['col'].shape[0] > S else g['col'].shape[0] # work at the shipped size: 4096 in floats does not fit beside other jobs
    def fit(k): a = g.pop(k).astype(np.float32); return a if a.shape[0] == R else np.stack([np.asarray(Image.fromarray(a[..., c]).resize((R, R), Image.LANCZOS if a.shape[0] > R else Image.BILINEAR)) for c in range(3)], -1)
    col, nrm, mr = fit('col').clip(0, 1), fit('nrm'), fit('mr')
    nrm = zoom(nrm, (R / nrm.shape[0],) * 2 + (1,), order=1) if nrm.shape[0] != R else nrm; mr = zoom(mr, (R / mr.shape[0],) * 2 + (1,), order=1) if mr.shape[0] != R else mr
    im, m, _ = baker(g, R)
    sk, hr, mt = im(skin), im(hair), im(met); V = r['Vsrc']; pos = im(V)
    for fn in C.get('paintbody', []): col = fn(col, pos, m)
    L = col @ LUM; cl = (1 - sk) * (1 - hr); metal = ss(.3, .65, mr[..., 2]) * mt if C.get('usemetal', True) else mt; metal = np.maximum(metal, C['metaltex'](col, pos) if 'metaltex' in C else 0) * (1 - sk); mp = (metal > .5) & m; print('metal share %.3f' % mp.mean(), 'mean albedo', col[mp].mean(0) if mp.any() else '')
    if C.get('steel') and mp.any(): # painted steel holds its own shadows: lift it towards real iron, keep the etching
        k = C['steel']; b = gaussian_filter(L, 24 * R / 2048); q = np.clip(L / np.maximum(b, .03), .35, 2.2) ** k.get('etch', .6); tgt = k['lum'] * (.6 + .4 * np.clip(b / max(np.median(b[mp]), 1e-3), .4, 1.7)); c2 = np.array(k.get('tint', [.95, .985, 1.03])) * (q * tgt)[..., None]; c2 = c2 * (1 - k.get('keep', .3)) + (.35 * col + .65 * L[..., None]) * k.get('keep', .3) * (tgt / np.maximum(b, .05))[..., None].clip(0, 4); a = gaussian_filter(metal.clip(0, 1), 1.2)[..., None]; col = col * (1 - a) + c2.clip(0, 1) * a; mr[..., 1] = mr[..., 1] * (1 - a[..., 0]) + np.clip(k['rough'] + (1 - np.clip(q, 0, 1.3)) * .30 + (value_noise(R, R, 90, 90, 3, 3) - .5) * .22, .12, .8) * a[..., 0]
    hp = L - gaussian_filter(L, 3.5 * R / 2048); mm = C.get('texel', .0007) * 2048 / R; dn = n_from_h(hp * (cl * .0007 + hr * .0012 + sk * .0006) * (1 - .5 * metal), mm, mm)
    if hr.max() > .3: # strands follow the head down and back
        from hero_lib import unit
        P = np.stack([V[:, 0] * .5, np.full(len(V), -1.), -.8 * ss(1.50, 1.66, V[:, 1])], 1); D = im(P); gx, gy = np.gradient(pos, axis=1), np.gradient(pos, axis=0); dx, dy = (gx * D).sum(-1), (gy * D).sum(-1); l = np.maximum(np.hypot(dx, dy), 1e-9); st = strands(R, R, 7, int(50 * R / 2048), 1.1 * R / 2048, (dx / l).astype(np.float32), (dy / l).astype(np.float32)); dn = add_n(dn, n_from_h(st * .00006 * hr, mm, mm)); col = col * (1 + np.clip(st, -2, 2.5) * .10 * hr)[..., None]
    n = nrm * 2 - 1
    if 'flat' in r: n[..., :2] *= 1 - im(r['flat'].astype(np.float32))[..., None] # round the face the scan's relief is noise: it flares against the new skin
    n = add_n(n / np.linalg.norm(n, axis=-1, keepdims=True), dn); rg = mr[..., 1]; rg = rg * (1 - sk) + .55 * sk; rg = np.where(hr > .5, np.clip(rg, .5, .75), rg); orm = np.stack([np.ones_like(rg), np.clip(rg, .1, 1), np.clip(metal, 0, 1)], -1); webp(name + '_b_col.webp', col, C.get('q', 90), min(S if R <= S else C.get('colsize', 3072), R)); webp(name + '_b_nrm.webp', n * .5 + .5, 88, min(S, R)); webp(name + '_b_orm.webp', orm, 84, min(C.get('ormsize', 1024), R))
def decimate(V, T, UV, N, n, keep=None):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); first, inv = weld(V, 2e-5); F = inv[T]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0]); F = F[ok]; c = UV[T[ok]].reshape(-1, 2); me = bpy.data.meshes.new('a'); me.from_pydata(V[first].tolist(), [], F.tolist()); me.validate(); uv = me.uv_layers.new(name='u'); 
    if len(me.polygons) == len(F): uv.data.foreach_set('uv', c.ravel().astype(np.float32))
    else: k = {tuple(f): i for i, f in enumerate(map(tuple, F.tolist()))}; [uv.data[l].__setattr__('uv', c[k[tuple(p.vertices)] * 3 + j]) for p in me.polygons for j, l in enumerate(p.loop_indices) if tuple(p.vertices) in k]
    o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    if keep is not None: vg = o.vertex_groups.new(name='k'); [vg.add([int(i)], float(x), 'REPLACE') for i, x in enumerate(keep[first]) if x > .01]
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(me.polygons); d.use_collapse_triangulate = True
    if keep is not None: d.vertex_group = 'k'; d.invert_vertex_group = True; d.vertex_group_factor = .6
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', P); P = P.reshape(-1, 3); e.calc_loop_triangles(); L = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('loops', L); lv = np.zeros(len(e.loops), int); e.loops.foreach_get('vertex_index', lv); lu = np.zeros(len(e.loops) * 2); e.uv_layers[0].data.foreach_get('uv', lu); lu = lu.reshape(-1, 2); key = np.c_[lv[L], np.round(lu[L] * 65535)].astype(np.int64); _, f, iv = np.unique(key, axis=0, return_index=True, return_inverse=True); return P, lv[L][f], lu[L][f], iv.reshape(-1, 3)
ARM_ = ('upSw', 'upperArm', 'elb', 'foreArm', 'foreSw', 'wr', 'hand', 'th1', 'th2', 'th3', 'ix1', 'ix2', 'ix3', 'md1', 'md2', 'md3', 'rg1', 'rg2', 'rg3', 'pk1', 'pk2', 'pk3')
def cloth_mask(C, r, g):
    """where sleeveless clothes brush bare arms: colour says what is cloth"""
    if 'sleeveless' not in C: return None
    U = r['Vsrc'][r['first']]; c = sample(gaussian_filter(g['col'], (3, 3, 0)), g['UV'][r['first']]); q = C['sleeveless'](U, c, c.max(1), sat(c)).astype(float); S_ = smoother(r['inv'][r['T']], len(U))
    for _ in range(3): q = .5 * q + .5 * (S_ @ q)
    return q > .5
def shapes(C, P):
    """what makes another man of the same model: offsets for broad jaw, nose, cheeks, brow, chin (P in template space)"""
    fc = C['face']; mid = fc['mid']; x, y, z = (P - [mid, 0, 0]).T; my = fc['mouth'][2][1]; ny = fc['nose'][1]; hd = ss(fc['menton'] - .012, fc['menton'] + .01, y) * ss(-.06, .01, z); g = lambda c, s: np.exp(-(((P - [mid, 0, 0]) - c) ** 2 / (2 * np.array(s) ** 2)).sum(1)); O = lambda *v: np.stack([np.broadcast_to(q, x.shape) for q in v], 1); zn = P[np.abs(x) < .02][:, 2]; zn = zn[np.argsort(-zn)[20]] if len(zn) > 20 else .14; nb = ss(.022, .008, np.abs(x)) * ss(fc['brow'] - .004, ny + .012, y) * ss(ny - .018, ny - .004, y) * (z > zn - .05)
    lo = ss(ny, my - .012, y) * hd; return dict(jawW=O(x * .085 * lo, 0, 0), nose=O(x * .22 * nb, -.0022 * nb, .0052 * nb), cheek=O(np.sign(x) * (g((.052, ny - .005, .09), (.02, .018, .04)) + g((-.052, ny - .005, .09), (.02, .018, .04))) * .0055, 0, (g((.045, ny - .008, .1), (.02, .018, .04)) + g((-.045, ny - .008, .1), (.02, .018, .04))) * .0045), brow=O(0, 0, (g((.028, fc['brow'], .11), (.02, .006, .04)) + g((-.028, fc['brow'], .11), (.02, .006, .04))) * .0042), chin=O(0, -.0045 * g((0, fc['chin'][1], .1), (.022, .018, .05)), .0065 * g((0, fc['chin'][1], .1), (.022, .018, .05))))
def build(name, lods=True, maps=True):
    C = CH[name]; r = dict(np.load(TMP + name + '_rig.npz')); g, _ = source(name, C); g['T'] = r['T']; f, k = pickle.load(open(TMP + name + '_face.pkl', 'rb')); V, Vs, N, T, W, inv, first = (r[x] for x in ('V', 'Vsrc', 'N', 'T', 'W', 'inv', 'first')); W = W.astype(float); W[:, BI['head']] += W[:, [BI['jaw'], BI['eyeL'], BI['eyeR']]].sum(1); W[:, [BI['jaw'], BI['eyeL'], BI['eyeR']]] = 0
    from hero_mend import apply as mend_
    if C.get('pit', 1): mend_(r, g, sample(g['col'], g['UV']) @ LUM, C.get('pit', .085), cloth_mask(C, r, g)); V, Vs, N, T, W, inv, first = (r[x] for x in ('V', 'Vsrc', 'N', 'T', 'W', 'inv', 'first'))
    U = Vs[first]; fc = C['face']; H = (U[:, 1] > fc['menton'] - .05) & (np.abs(U[:, 0]) < .13); hi = np.nonzero(H)[0]
    # ---- one rule for weights on both sides of the cut
    bw = BVH(k['X'], k['XT']); NW = vnormals(U, inv[T]); i, u, d = bw.closest(U[hi], NW[hi], -.2); far = i < 0; i[far] = 0; Wt = bw.at(k['W'], i, u); fade = np.where(far, 0, ss(.03, .010, d)); y0 = fc.get('wlow', fc['menton']); by = lambda y: ss(y0 - .012, y0 + .012, y); Wu = W[first]; b = (by(U[hi, 1]) * fade)[:, None]; jw = Wt[:, BI['jaw']] * by(U[hi, 1]) * fade; Wu[hi] = Wu[hi] * (1 - b) + Wt * b; Wu /= Wu.sum(1, keepdims=True)
    F = inv[T]; bs = BVH(U, F[H[F].all(1)]); Y = f['Y']; j, v_, _ = bs.closest(Y); Ws = bs.at(W[first], j, v_); dsp = V[first] - U; dY = bs.at(dsp, j, v_); tr = dsp[hi][np.linalg.norm(U[hi] - k['eye']['L']['c'], axis=1) < .05].mean(0); print('head moves', tr * 1e3, 'mm'); by_ = by(Y[:, 1])[:, None]; Wf = Ws * (1 - by_) + f['W'] * by_; Wf /= Wf.sum(1, keepdims=True); Yb = Y + tr * ss(.0, .01, f['rd'])[:, None] + dY * (1 - ss(.0, .01, f['rd']))[:, None]
    ex = {}; fm = {}
    for m, D in k['ex'].items(): q = np.zeros((len(U), 3)); q[hi] = bw.at(D, i, u) * (fade * by(U[hi, 1]))[:, None]; ex[m] = q[inv]; fm[m] = f['ex'][m][f['src']]
    # ---- scan triangles the new face covers
    bf = BVH(Y, np.searchsorted(np.arange(len(Y)), f['src'][f['T']])); a, c_, dd = bf.closest(U[hi]); cov = np.zeros(len(U), bool); rd = (f['rd'][f['src'][f['T'][a]]] * np.c_[1 - c_.sum(1), c_]).sum(1); deep = rd > .0035; cov[hi] = deep & ((dd < .004) | (rd > .012) & (U[hi, 1] > fc['menton'] + .012) & (dd < .02) & (bf.at(f['N'], a, c_) * (U[hi] - bf.at(Y, a, c_))).sum(1).__lt__(.0025)) ; T0 = T[~cov[inv[T]].all(1)]; print('scan triangles covered', len(T) - len(T0))
    # a lining: the covered skin stays, 2.5 mm deeper, wherever neither the eyes nor the mouth need the room. No pinhole can look through the head
    Tc = T[cov[inv[T]].all(1)]; cen = U[inv[Tc]].mean(1); ok = np.ones(len(Tc), bool); mo_ = np.array(fc['mouth'][2] if len(fc['mouth'][2]) == 2 else fc['mouth'][2][:2]); ok &= (((cen[:, :2] - mo_) / [.040, .020]) ** 2).sum(1) > 1
    for s_ in 'LR': ok &= np.linalg.norm((cen[:, :2] - k['eye'][s_]['c'][:2]) / [.021, .013], axis=1) > 1
    Tc = Tc[ok]; print('lining', len(Tc)); kv = np.zeros(len(U), bool); kv[inv[T0]] = True; kv &= H; from scipy.spatial import cKDTree; dk = ss(.0005, .009, cKDTree(U[kv]).query(U)[0])[inv][:, None]; sd = np.full(len(U), -1.); sd[hi] = np.where(dd < .009, (bf.at(f['N'], a, c_) * (U[hi] - bf.at(Y, a, c_))).sum(1), -1); off = np.maximum(.0028 * dk[:, 0], np.clip(sd + .0014, 0, .006)[inv]); off = np.maximum(off, .0045 * ss(.002, .008, U[:, 1] - k['eye']['L']['c'][1])[inv])[:, None]; back = (V - N * off, N, Tc) # joined to the kept skin along its edge
    mats = classes(C, r, g, g['col'], g['mr']); nf = np.zeros(len(U)); nf[hi] = ss(.010, .005, dd); fl_ = np.zeros(len(U)); fl_[hi] = ss(.022, .010, dd); r['flat'] = (fl_ * (1 - .0))[inv]; nh = nf.copy()
    if 'helmet' in C: nh = np.maximum(nh, (W[first][:, BI['head']] > .8) * (U[:, 1] > fc['menton'] - .01) * ~np.asarray(C['helmet'](U), bool)) # on a head nothing but the helmet takes dye
    mats = (mats[0], np.maximum(mats[1], (1 - mats[0]) * nh[inv]), mats[2] * (1 - nf[inv])); mat = np.stack([mats[0], mats[1], mats[2], np.zeros(len(V))], 1); W2 = Wu[inv]; wi, ww = pack_w(W2)
    Nf = f['N'].copy(); q, v2, _ = bs.closest(Y); Ns = unit(bs.at(vnormals(U, F), q, v2)); t_ = ss(.0005, .007, f['rd'])[:, None]; Nf = unit(Nf * t_ + Ns * (1 - t_)); fcol, fn, form, fsk = face_maps(f, C); src = f['src']; fi, fw = pack_w(Wf[src]); S = fsk.shape[0]; sk = fsk[np.clip((f['UV'][:, 1] * S).astype(int), 0, S - 1), np.clip((f['UV'][:, 0] * S).astype(int), 0, S - 1)]; occ = np.where(f['inn'][src], ss(0, .03, (k['X'][:, 2].max() - .02) - Y[src, 2]) * .35 + .6, 0); fmat = np.stack([np.where(f['inn'][src], 1, sk), np.where(f['inn'][src], 0, 1 - sk), np.zeros(len(src)), occ], 1)
    u8 = lambda m: np.round(np.clip(m, 0, 1) * 255).astype(np.uint8); body = dict(name='body', map='b', V=V, N=N, UV=r['UV'], T=T0, wi=wi, ww=ww, mat=u8(mat), lod=0, morphs=ex); face = dict(name='face', map='f', V=Yb[src], N=Nf[src], UV=f['UV'], T=f['T'], wi=fi, ww=fw, mat=u8(fmat), lod=0, morphs=fm); 
    lv, li = np.unique(back[2], return_inverse=True); nb_ = len(V); body.update(V=np.concatenate([V, back[0][lv]]), N=np.concatenate([N, N[lv]]), UV=np.concatenate([r['UV'], r['UV'][lv]]), T=np.concatenate([T0, li.reshape(-1, 3) + nb_]), wi=np.concatenate([wi, wi[lv]]), ww=np.concatenate([ww, ww[lv]]), mat=np.concatenate([body['mat'], body['mat'][lv]]), morphs={m: np.concatenate([D, D[lv]]) for m, D in ex.items()})
    mv = np.zeros(len(body['V']), bool)
    for D in body['morphs'].values(): mv |= np.abs(D).max(1) > 4e-5
    tm_ = mv[body['T']].any(1); rim = dict(body, name='rim', T=body['T'][tm_]); body = {k_: v_ for k_, v_ in body.items() if k_ != 'morphs'}; body['T'] = body['T'][~tm_] # only the ring round the face moves with the expressions: a ninth of the morph memory
    parts = [body, rim, face]; o = 0; P_, T_, W_, U_, N_ = [], [], [], [], []
    tg = f['teeth'][1]; tg['V'] = tg['V'] - np.array([0, .0045, .002]); tg['W'] = np.zeros_like(tg['W']); q = ss(-.035, -.01, tg['V'][:, 2] - tg['V'][:, 2].max()) * .5 + .45; tg['W'][:, BI['jaw']] = q; tg['W'][:, BI['head']] = 1 - q # the tongue lies in the lower jaw
    for t in f['teeth']: P_.append(t['V'] + tr); T_.append(t['T'] + o); W_.append(t['W']); U_.append(t['uv']); N_.append(vnormals(t['V'], t['T'])); o += len(t['V'])
    a_, b_ = pack_w(np.concatenate(W_)); tm = np.zeros((o, 4), np.uint8); tm[:, 0] = 60; tm[:, 3] = np.round(255 * (.30 + .55 * ss(0, .022, np.concatenate([t['V'] for t in f['teeth']])[:, 2].max() - np.concatenate([t['V'] for t in f['teeth']])[:, 2]))); parts.append(dict(name='teeth', map='f', V=np.concatenate(P_), N=np.concatenate(N_), UV=np.concatenate(U_), T=np.concatenate(T_), wi=a_, ww=b_, mat=tm, lod=0))
    if lods:
        kp = ss(.2, .5, W[:, [BI['head']]].sum(1)) * .8 + ss(.3, .6, W[:, BI['handL']] + W[:, BI['handR']]) * .3; bv = BVH(V, T); bn = None; pv = (V, T, r['UV'], N)
        for q, n in enumerate(LODS):
            P, sv, uv, t = decimate(V, T, r['UV'], N, n, np.clip(kp, 0, 1)); i_, u_, _ = bv.closest(P); ui = bv.at(r['UV'], i_, u_)[sv]; ok_ = np.linalg.norm(ui - uv, axis=1) < .03; uv = np.where(ok_[:, None], ui, uv); print('  uv put back', round(float(ok_.mean()), 2)); w_ = bv.at(W2 if q < 2 else W2, i_, u_); m_ = bv.at(mat, i_, u_); n_ = vnormals(P, sv[t]); a_, b_ = pack_w(w_[sv]); parts.append(dict(name='l%d' % (q + 1), map='b', V=P[sv], N=n_[sv], UV=uv, T=t, wi=a_, ww=b_, mat=u8(m_[sv]), lod=q + 1)); print('lod', q + 1, len(sv), len(t))
    if C.get('vary'):
        for p in parts:
            if p['name'] == 'teeth': continue
            Q = p['V'] - tr; 
            for m, D in shapes(C, Q).items(): D = D * (Q[:, 1] > fc['menton'] - .03)[:, None]; p.setdefault('morphs', {})['s_' + m] = D
            b_ = ss(.60, .75, Q[:, 1]) * ss(1.42, 1.32, Q[:, 1]) * ss(.42, .34, np.abs(Q[:, 0])); p['morphs']['s_girth'] = p['N'] * [.016, 0, .016] * b_[:, None]
    if C.get('cape'):
        from hero_cloak import cape, cloak_maps
        for q in range(4): parts.append(dict(name='cloak%d' % q, map='c', lod=q, opt='cloak', **cape(V, r['T'], inv, W2, lod=min(q, 2), **C['cape'])))
        if maps: cloak_maps(name, webp)
    J = {'jaw': f['jaw'] + tr, 'eyeL': k['eye']['L']['c'] + tr, 'eyeR': k['eye']['R']['c'] + tr}; size = pack(name, parts, (r['R'], r['P']), J, dict(maps=['b', 'f'] + (['c'] if C.get('cape') else []), lids=[float(np.mean([(np.array(fc['eye' + s])[2, 1] + 0 - k['eye'][s]['c'][1]) / k['eye'][s]['r'] for s in 'LR'])), float(np.mean([(np.array(fc['eye' + s])[6, 1] - k['eye'][s]['c'][1]) / k['eye'][s]['r'] for s in 'LR']))], eyeR=float(k['eye']['L']['r']), iris=fc.get('iris', '#4a2c16'), look=C.get('look', {})))
    if maps: webp(name + '_f_col.webp', fcol, 91); webp(name + '_f_nrm.webp', fn, 88); webp(name + '_f_orm.webp', form, 82, 1024); body_maps(name, C, g, r, mats)
if __name__ == '__main__': a = sys.argv[1:]; build(a[0], 'nolod' not in a, 'nomap' not in a)
