"""Hero pipeline, shared code. A generated GLB (one mesh, one PBR material, A-pose) goes in, a rigged game asset comes out. See docs/CHARACTERS.md, "Hero models"."""
import os, sys, io, json, struct, ctypes, subprocess, hashlib, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..'); HERO = ROOT + '/game/assets/people/hero/'
TMP = os.environ.get('HERO_TMP', '/tmp/claude-0/s/379605983975/scratchpad/hero/build/'); os.makedirs(TMP, exist_ok=True)
REF = '/tmp/claude-0/s/379605983975/scratchpad/hf/'
def _c():
    src = HERE + '/hero_c.c'; so = TMP + 'hero_c_' + hashlib.md5(open(src, 'rb').read()).hexdigest()[:8] + '.so'
    if not os.path.exists(so): subprocess.check_call(['gcc', '-O3', '-march=native', '-fopenmp', '-shared', '-fPIC', src, '-o', so, '-lm'])
    L = ctypes.CDLL(so); L.bvh_new.restype = ctypes.c_void_p; return L
LIB = _c()
def _p(a): return None if a is None else a.ctypes.data_as(ctypes.c_void_p)
D = lambda a: np.ascontiguousarray(a, np.float64); I32 = lambda a: np.ascontiguousarray(a, np.int32)
def raster(S, T, W, H, cull=0):
    S, T = D(S), I32(T); i = np.empty((H, W), np.int32); b = np.zeros((H, W, 2), np.float32); z = np.empty((H, W)); LIB.raster(_p(S), _p(T), len(T), W, H, _p(i), _p(b), _p(z), cull); return i, b, z
class BVH:
    def __init__(s, V, T): s.V, s.T = D(V), I32(T); s.fn = D(facenormals(s.V, s.T)); s.h = ctypes.c_void_p(LIB.bvh_new(_p(s.V), len(s.V), _p(s.T), len(s.T)))
    def __del__(s): LIB.bvh_free(s.h)
    def closest(s, Q, N=None, mind=-1.1):
        Q = D(Q); n = len(Q); i = np.empty(n, np.int32); u = np.empty((n, 2)); d = np.empty(n); N = None if N is None else D(N); LIB.bvh_closest(s.h, _p(Q), n, _p(N), _p(s.fn), ctypes.c_double(mind), _p(i), _p(u), _p(d)); return i, u, d
    def ray(s, O, Dr, tmin=1e-6, tmax=1e9):
        O, Dr = D(O), D(Dr); n = len(O); i = np.empty(n, np.int32); u = np.zeros((n, 2)); t = np.empty(n); LIB.bvh_ray(s.h, _p(O), _p(Dr), n, ctypes.c_double(tmin), ctypes.c_double(tmax), _p(i), _p(u), _p(t)); return i, u, t
    def at(s, A, i, u): t = s.T[i]; w = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1); return np.einsum('kb,kb...->k...', w, np.asarray(A)[t])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-15)
def facenormals(V, F): return unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]))
def vnormals(V, F, grp=None):
    """angle-weighted vertex normals; grp: weld map so uv seams stay smooth"""
    f = facenormals(V, F); g = np.arange(len(V)) if grp is None else grp; N = np.zeros((g.max() + 1, 3))
    for i in range(3): a = unit(V[F[:, (i + 1) % 3]] - V[F[:, i]]); b = unit(V[F[:, (i + 2) % 3]] - V[F[:, i]]); np.add.at(N, g[F[:, i]], f * np.arccos(np.clip((a * b).sum(1), -1, 1))[:, None])
    return unit(N)[g]
def weld(V, eps=1e-5): k = np.round(V / eps).astype(np.int64); _, f, i = np.unique(k, axis=0, return_index=True, return_inverse=True); return f, i.ravel()
def edges(F): return np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
def smoother(F, n, w=None):
    from scipy.sparse import coo_matrix, diags
    e = edges(F); w = np.ones(len(e)) if w is None else w(e); A = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); s = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(s, 1e-9)) @ A + diags((s < 1e-9) * 1.)
def bil(im, u, v):
    h, w = im.shape[:2]; x = np.clip(u - .5, 0, w - 1.001); y = np.clip(v - .5, 0, h - 1.001); i = x.astype(int); j = y.astype(int); f = (x - i)[..., None]; g = (y - j)[..., None]; im = im if im.ndim == 3 else im[..., None]
    return (im[j, i] * (1 - f) + im[j, i + 1] * f) * (1 - g) + (im[j + 1, i] * (1 - f) + im[j + 1, i + 1] * f) * g
def glb(fn):
    """-> dict V N UV(top-left origin) T col nrm mr, triangulated, raw model space"""
    b = open(fn, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); off = 20 + n + 8; p = j['meshes'][0]['primitives'][0]; A = p['attributes']; assert len(j['meshes']) == 1 and len(j['meshes'][0]['primitives']) == 1
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'VEC4': 4, 'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]; t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]; assert 'byteStride' not in v or v['byteStride'] == np.dtype(t).itemsize * c; return np.frombuffer(b, t, a['count'] * c, off + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    m = j['materials'][p.get('material', 0)]; q = m['pbrMetallicRoughness']
    def im(t): v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; o = off + v.get('byteOffset', 0); return np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB'), np.float32) / 255
    return dict(V=acc(A['POSITION']).astype(float), N=acc(A['NORMAL']).astype(float), UV=acc(A['TEXCOORD_0']).astype(float), T=acc(p['indices']).reshape(-1, 3).astype(int), col=im(q['baseColorTexture']), nrm=im(m['normalTexture']), mr=im(q['metallicRoughnessTexture']))
def view(V, T, tex, UV, yaw=0, cx=0, cy=.9, size=1.9, W=900, H=1000, shade=True, N=None, grid=None, pts=None, attr=None):
    """orthographic preview. yaw in degrees (0 = front). attr: per vertex rgb instead of the texture. pts: {name:(x,y,z)} crosses. returns uint8 image"""
    from PIL import ImageDraw
    a = np.radians(yaw); c, s = np.cos(a), np.sin(a); X = V[:, 0] * c - V[:, 2] * s; Z = V[:, 0] * s + V[:, 2] * c; k = H / size; S = np.stack([(X - cx) * k + W / 2, H / 2 - (V[:, 1] - cy) * k, Z], 1); i, b, z = raster(S, T, W, H); m = i >= 0; t = T[i[m]]; w = np.stack([1 - b[m].sum(1), b[m][:, 0], b[m][:, 1]], 1); o = np.full((H, W, 3), .45)
    if attr is not None: o[m] = np.einsum('kb,kbc->kc', w, attr[t])
    else: u = np.einsum('kb,kbc->kc', w, UV[t]); o[m] = bil(tex, u[:, 0] * tex.shape[1], u[:, 1] * tex.shape[0])
    if shade: N = vnormals(V, T) if N is None else N; n = unit(np.einsum('kb,kbc->kc', w, N[t])); nx = n[:, 0] * c - n[:, 2] * s; nz = n[:, 0] * s + n[:, 2] * c; o[m] *= (.35 + .85 * np.clip(nx * -.45 + n[:, 1] * .5 + nz * .74, 0, 1))[:, None]
    im = Image.fromarray((np.clip(o, 0, 1) ** (1 if attr is None else 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    if grid:
        for q in np.arange(-3, 3, grid):
            x = (q - cx) * k + W / 2; y = H / 2 - (q - cy) * k
            if 0 < x < W: d.line([(x, 0), (x, H)], fill=(255, 255, 0) if abs(q % (grid * 5)) < 1e-6 or abs(q % (grid * 5) - grid * 5) < 1e-6 else (90, 110, 60)); d.text((x + 1, 0), f'{q:.2f}', fill=(255, 255, 255))
            if 0 < y < H: d.line([(0, y), (W, y)], fill=(255, 255, 0) if abs(q % (grid * 5)) < 1e-6 or abs(q % (grid * 5) - grid * 5) < 1e-6 else (90, 110, 60)); d.text((0, y), f'{q:.2f}', fill=(255, 255, 255))
    for n, p in (pts or {}).items(): x = (p[0] * c - p[2] * s - cx) * k + W / 2; y = H / 2 - (p[1] - cy) * k; d.line([(x - 5, y), (x + 5, y)], fill=(255, 0, 0), width=2); d.line([(x, y - 5), (x, y + 5)], fill=(255, 0, 0), width=2); d.text((x + 4, y + 2), n, fill=(0, 255, 0))
    return im
def row(ims): o = Image.new('RGB', (sum(i.width for i in ims), max(i.height for i in ims))); x = 0; [o.paste(i, (sum(j.width for j in ims[:k]), 0)) for k, i in enumerate(ims)]; return o
