"""Last stage: parts + maps -> game/assets/people/hero/<name>.hmz and webp maps.   usage: hero_pack.py name"""
from hero_lib import *
from hero_chars import CH
import mhlib as mh
from mhlib import BONES, HELP
def octn(N): return np.concatenate([np.round(N * 127).clip(-127, 127).astype(np.int8), np.zeros((len(N), 1), np.int8)], 1)
def vcache(T, n):
    """reorder vertices by first use (smaller index steps)"""
    f = T.ravel(); _, i = np.unique(f, return_index=True); order = f[np.sort(i)]; m = np.full(n, -1); m[order] = np.arange(len(order)); return order, m[T]
def delta(T): d = np.diff(np.r_[0, T.ravel().astype(np.int64)]); z = np.where(d < 0, -2 * d - 1, 2 * d); assert z.max() < 1 << 24; return np.stack([z & 255, z >> 8 & 255, z >> 16], 0).astype(np.uint8)
def planes(a): a = np.asarray(a).astype(np.int64) & 65535; return np.stack([a & 255, a >> 8], 0).astype(np.uint8).reshape(2, -1)   # 16 bit split in byte planes: gzip likes it
def pack(name, parts, frames, joints, meta=None, scale=2.2 / 32767):
    """parts: [dict(name, map, V, N, UV, T, wi, ww, mat(n,4 u8), morphs{})]"""
    AR, P_ = {}, []
    for p in parts:
        o, T = vcache(p['T'], len(p['V'])); q = p['name'] + '_'; V = np.round(p['V'][o] / scale).astype(np.int32); dv = np.diff(V, axis=0, prepend=np.zeros((1, 3), int)).T; AR[q + 'pos'] = planes(dv); AR[q + 'nrm'] = octn(p['N'][o]).T; AR[q + 'uv'] = planes(np.diff(np.round(p['UV'][o].clip(0, 1) * 65535).astype(np.int64), axis=0, prepend=np.zeros((1, 2), int)).T); AR[q + 'si'] = p['wi'][o].T; AR[q + 'sw'] = p['ww'][o].T; AR[q + 'mat'] = p['mat'][o].T; AR[q + 'idx'] = delta(T); e = dict(name=p['name'], map=p['map'], n=len(o), t=len(T), lod=p.get('lod', 0), morphs=[], **({'opt': p['opt']} if 'opt' in p else {}))
        for k, d in p.get('morphs', {}).items():
            d = d[o]; h = np.nonzero(np.abs(d).max(1) > 4e-5)[0]
            if len(h): ms = max(np.abs(d).max(), 1e-5) / 127; AR[q + 'm_' + k + '_i'] = np.diff(h, prepend=0).astype(np.uint16); AR[q + 'm_' + k + '_d'] = np.round(d[h] / ms).astype(np.int8).T; e['morphs'].append([k, float(ms)])
        P_.append(e)
    R, P = frames; C = CH[name]; M = dict(name=name, height=C['height'], scale=scale, bones=BONES, bind={n: [round(float(v), 6) for v in np.r_[R[i].T.ravel(), P[i]]] for i, n in enumerate(BONES)}, help={k: list(v) for k, v in HELP.items()}, parts=P_, joints={k: [float(x) for x in v] for k, v in joints.items()}, **(meta or {}))
    n = mh.save(HERO + name + '.hmz', M, AR); print(name + '.hmz', n // 1024, 'KB', {e['name']: (e['n'], e['t']) for e in P_}); return n
def webp(fn, im, q=90, size=None):
    i = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); i = i.resize((size, size), Image.LANCZOS) if size and size != i.width else i; i.save(HERO + fn, quality=q, method=6); print('  ', fn, i.size, os.path.getsize(HERO + fn) // 1024, 'KB')
def quick(name):
    """no face work, one LOD: to look at the rig in motion"""
    r = np.load(TMP + name + '_rig.npz'); g = glb(HERO + name + '_src.glb'); from hero_rig import pack_w; wi, ww = pack_w(r['W'].astype(float)); n = len(r['V']); pack(name, [dict(name='body', map='b', V=r['V'], N=r['N'], UV=r['UV'], T=r['T'], wi=wi, ww=ww, mat=np.zeros((n, 4), np.uint8))], (r['R'], r['P']), {}, dict(maps=['b'])); webp(name + '_b_col.webp', g['col'], 90); webp(name + '_b_nrm.webp', g['nrm'], 90); webp(name + '_b_orm.webp', g['mr'], 85)
if __name__ == '__main__': [quick(n) for n in sys.argv[1:]]
