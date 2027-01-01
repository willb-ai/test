# Build of Atahualpa from the user's generated model. Run with the bpy python, in order: seg.py rig.py face.py regalia.py bake.py sit.py pack.py (each caches an .npz in TMP)
import sys, os, json, struct, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TMP = os.environ.get('SAPA_TMP', '/tmp/claude-0/s/379605983975/scratchpad/sapa/build/'); os.makedirs(TMP, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); OUT = ROOT + '/game/assets/people/'
GLB = os.environ.get('SAPA_GLB', ROOT + '/game/assets/people/hero/atahualpa_src.glb'); REF = os.environ.get('SAPA_REF', '/tmp/claude-0/s/379605983975/scratchpad/hf/a.png')
def glb(fn=GLB):
    """-> P N UV T and the three images (albedo, normal, metal-rough) as float arrays"""
    import io
    b = open(fn, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); off = 20 + n + 8; A = []
    for a in j['accessors']:
        v = j['bufferViews'][a['bufferView']]; c = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]; t = {5126: np.float32, 5125: np.uint32}[a['componentType']]; A.append(np.frombuffer(b, t, a['count'] * c, off + v.get('byteOffset', 0)).reshape(-1, c))
    return A[0].astype(float), A[1].astype(float), A[2].astype(float), A[3].reshape(-1, 3).astype(int), j, b, off
def images(j, b, off):
    import io
    m = j['materials'][0]; p = m['pbrMetallicRoughness']; ix = lambda t: j['textures'][t['index']]['source']
    def im(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = off + v.get('byteOffset', 0); return np.asarray(Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB'), np.float32) / 255
    return im(ix(p['baseColorTexture'])), im(ix(m['normalTexture'])), im(ix(p['metallicRoughnessTexture']))
SC = .985   # model units -> the 1.70 m template
def zc(y): return np.interp(y, [0, .07, .47, .89, 1.05, 1.22, 1.46, 1.55, 1.9], [.10, .105, .13, .15, .168, .175, .185, .19, .195])   # his stoop, sheared onto the straight rig axis
def rigspace(P): Q = (P - [-.0158, -.9516, 0]) * SC; Q[:, 2] -= zc(Q[:, 1]); return Q
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def facenormals(V, F): n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-15)
def vnormals(V, F):
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-15)
def smoother(F, n):
    from scipy.sparse import coo_matrix, diags
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def raster(uv, T, W, H, pad=0):
    """uv in pixels (m,2) per vertex -> tri id map (H,W) int32 (-1 empty) and barycentrics (H,W,2)"""
    I = np.full((H, W), -1, np.int32); B = np.zeros((H, W, 2), np.float32); q = uv[T]; lo = np.floor(q.min(1) - .5 - pad).astype(int).clip(0); hi = np.ceil(q.max(1) + .5 + pad).astype(int)
    a = q[:, 0]; e1 = q[:, 1] - a; e2 = q[:, 2] - a; det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; ok = np.abs(det) > 1e-9
    for t in np.nonzero(ok)[0]:
        x0, y0 = lo[t]; x1, y1 = min(hi[t, 0], W), min(hi[t, 1], H)
        if x1 <= x0 or y1 <= y0: continue
        X = np.arange(x0, x1) + .5 - a[t, 0]; Y = (np.arange(y0, y1) + .5 - a[t, 1])[:, None]; d = det[t]; u = (X * e2[t, 1] - Y * e2[t, 0]) / d; v = (Y * e1[t, 0] - X * e1[t, 1]) / d; m = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001)
        if m.any(): s = np.s_[y0:y1, x0:x1]; I[s][m] = t; B[s][m] = np.stack([u[m], v[m]], 1)
    return I, B
def interp(A, T, I, B):
    """vertex attribute at every filled texel"""
    m = I >= 0; t = T[I[m]]; b = B[m]; w = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1); o = np.zeros(I.shape + A.shape[1:], np.float32); o[m] = np.einsum('kb,kb...->k...', w, A[t]); return o
def bil(im, u, v):
    """bilinear sample, u v in pixels (texel centres at .5)"""
    h, w = im.shape[:2]; x = np.clip(u - .5, 0, w - 1.001); y = np.clip(v - .5, 0, h - 1.001); i = x.astype(int); j = y.astype(int); f = (x - i)[..., None]; g = (y - j)[..., None]; return (im[j, i] * (1 - f) + im[j, i + 1] * f) * (1 - g) + (im[j + 1, i] * (1 - f) + im[j + 1, i + 1] * f) * g
def dilate(im, mask, it=12):
    from scipy.ndimage import distance_transform_edt
    d, (y, x) = distance_transform_edt(~mask, return_indices=True); o = im[y, x]; return o
def noise3(P, f, seed=0):
    """smooth value noise -1..1 at points P"""
    r = np.random.default_rng(seed); G = r.random((32, 32, 32)).astype(np.float32) * 2 - 1; q = P * f; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + G[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32] * (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2])
    return o
