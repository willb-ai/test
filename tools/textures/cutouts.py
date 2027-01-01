"""Cut scanned leaves, sprigs and flowers out of CC0 sheets. numpy + PIL only.
cut(raw, asset) -> list of RGBA float arrays (h,w,4), linear colour, biggest first."""
import os, glob
import numpy as np
from PIL import Image
def lin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def load(raw, asset):
    d = f'{raw}/{asset}'
    g = glob.glob(f'{d}/{asset}_1K-JPG_Color.jpg')
    if g: c = Image.open(g[0]).convert('RGB'); a = Image.open(g[0].replace('_Color', '_Opacity')).convert('L')
    else:
        t = sorted(glob.glob(f'{d}/textures/*diff*')); lv = [q for q in t if 'leaves' in q]; c = Image.open((lv or t)[0]).convert('RGB')
        a = Image.open(f'{d}/alpha.png').convert('L') if os.path.exists(f'{d}/alpha.png') else Image.fromarray((np.asarray(c).max(2) > 22).astype(np.uint8) * 255)
    if a.size != c.size: a = a.resize(c.size)
    return np.dstack([lin(np.asarray(c, np.float32) / 255), np.asarray(a, np.float32) / 255])
def label(m):
    h, w = m.shape; L = np.zeros((h, w), np.int32); k = 0
    for y0, x0 in zip(*np.nonzero(m)):
        if L[y0, x0]: continue
        k += 1; L[y0, x0] = k; st = [(y0, x0)]
        while st:
            y, x = st.pop()
            for v, u in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
                if 0 <= v < h and 0 <= u < w and m[v, u] and not L[v, u]: L[v, u] = k; st.append((v, u))
    return L, k
def cut(raw, asset, least=.0012, step=4):
    I = load(raw, asset); h, w = I.shape[:2]; s = I[:h//step*step, :w//step*step, 3].reshape(h//step, step, w//step, step).max((1, 3)) > .4
    L, k = label(s); out = []
    for i in range(1, k + 1):
        ys, xs = np.nonzero(L == i); n = len(ys)
        if n < least * s.size: continue
        y0, y1, x0, x1 = ys.min()*step, (ys.max()+1)*step, xs.min()*step, (xs.max()+1)*step; C = I[y0:y1, x0:x1].copy()
        mk = np.kron(L[ys.min():ys.max()+1, xs.min():xs.max()+1] == i, np.ones((step, step), bool)); C[..., 3] *= mk; out.append((n, C))
    out.sort(key=lambda t: -t[0]); return [c for _, c in out]
