#!/usr/bin/env python3
"""Paints the sewn and embroidered standards of game/js/world/standards.js into game/assets/standards/*.webp.
Every charge is taken from a period object in the public domain (CC0), then cut out, re-coloured as applique or couched thread and aged:
  eagle    funeral procession of Archduke Albert, printed 1623, flag of the Marquisate of the Holy Empire (Met 702164)
  castle, lion   marble armorial shield, 16th c. (Met 199015)
  damask   velvet with pomegranates, late 15th c. (Met 227144)
  Virgin   Virgin and Child on a Crescent Moon, c. 1480 (Met 469883; already in assets/church/saints2.webp)
needs: numpy scipy pillow opencv-python-headless.
usage: gen_standards.py SRC_DIR OUT_DIR   (SRC_DIR holds 702164.jpg 199015.jpg 227144.jpg, the 'original' size from metmuseum.org)"""
import sys, os, cv2, numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFont
SRC, OUT = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(1532)
rd = lambda n: cv2.imread(os.path.join(SRC, n))[..., ::-1]
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
lerp = lambda a, b, t: a + (b - a) * t
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def fbm(h, w, s, o=4, seed=None):
    r = np.random.default_rng(seed) if seed is not None else R; v = np.zeros((h, w)); a = .5; t = 0
    for i in range(o):
        p = max(2, int(round(s * 2 ** i))); g = r.random((int(p * h / w) + 3, p + 3)).astype(np.float32); v += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); t += a; a *= .5
    return v / t
# ------------------------------------------------------------------ charges
def poly(s, P, ss=4):
    m = np.zeros((s[0] * ss, s[1] * ss), np.uint8)
    for p in P: cv2.fillPoly(m, [np.int32(np.float32(p) * ss)], 255)
    return cv2.resize(m, (s[1], s[0]), interpolation=cv2.INTER_AREA)
def refine(im, P, lo, hi):
    m = poly(im.shape[:2], P); k = np.ones((3, 3), np.uint8); g = np.full(m.shape, 3, np.uint8); g[cv2.erode(m, k, iterations=lo) > 128] = 1; g[cv2.dilate(m, k, iterations=hi) < 128] = 0; g[(m < 128) & (g == 3)] = 2
    cv2.grabCut(cv2.GaussianBlur(im, (0, 0), 1), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); r = (((g == 1) | (g == 3)) * 255).astype(np.uint8); return np.clip((cv2.GaussianBlur(r, (0, 0), 1.6).astype(float) - 110) * 7, 0, 255) / 255
def charges():
    a = rd('702164.jpg')[330:1000, 2760:3460]; W, H = 1290, 720; M = cv2.getPerspectiveTransform(np.float32([[85, 110], [515, 80], [555, 300], [108, 342]]), np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
    d = cv2.warpPerspective(a, M, (W, H + 120), flags=cv2.INTER_CUBIC).astype(float).max(2); mk = ((d < 96) * 255).astype(np.uint8); mk[700:] = 0; mk = cv2.morphologyEx(mk, cv2.MORPH_OPEN, np.ones((4, 4), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(mk); mk = ((lab == 1 + st[1:, 4].argmax()) * 255).astype(np.uint8); mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); ax = 636; r = mk[:, ax:]; w = min(ax, r.shape[1]); e = np.hstack([r[:, :w][:, ::-1], r[:, :w]])
    e = np.clip((cv2.GaussianBlur(e, (0, 0), 1.7).astype(float) - 105) * 6, 0, 255) / 255; ys, xs = np.where(e > .2); e = np.pad(e[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 6)
    b = rd('199015.jpg'); b = b if b.ndim == 3 else np.dstack([b] * 3)
    L = [(110,97),(125,93),(150,97),(170,95),(195,93),(215,100),(232,118),(245,140),(253,170),(252,200),(238,228),(255,245),(280,265),(300,290),(312,318),(320,325),(322,340),(340,385),(345,400),(340,430),(335,443),(300,445),(280,440),(285,425),(305,412),(312,400),(290,380),(265,365),(245,345),(225,370),(215,400),(180,418),(165,430),(140,432),(125,420),(128,405),(145,392),(165,390),(180,385),(190,360),(200,335),(215,325),(190,315),(160,300),(140,290),(125,275),(95,280),(65,275),(48,265),(42,245),(52,232),(75,230),(100,235),(122,232),(130,220),(118,215),(95,210),(75,205),(55,195),(45,175),(50,160),(65,152),(85,158),(100,180),(120,200),(135,205),(150,195),(155,185),(145,175),(135,165),(130,180),(122,185),(112,165),(108,150),(92,143),(82,125),(84,115),(90,116),(102,138),(120,145),(140,150),(135,135),(115,128),(108,115)]
    T = [(308,325),(330,318),(341,300),(337,285),(322,262),(303,240),(300,222),(318,217),(312,210),(302,207),(308,190),(322,175),(322,167),(305,172),(285,185),(271,210),(270,230),(285,255),(308,275),(326,294),(322,306),(305,312)]
    C = [(135,50),(150,62),(160,48),(168,62),(177,45),(186,62),(195,48),(203,62),(217,50),(208,82),(145,84)]
    K = [(113,46),(335,44),(345,70),(330,100),(307,125),(307,152),(387,150),(399,175),(385,205),(368,222),(374,422),(78,432),(76,225),(55,205),(42,175),(50,155),(145,152),(145,125),(115,100),(105,70)]
    li = b[894:1383, 267:656].copy(); tongue = poly(li.shape[:2], [[(104,152),(92,143),(80,125),(82,113),(91,115),(103,138),(122,148),(120,156)]]) / 255.; cr = poly(li.shape[:2], [C]) / 255.; lm = np.maximum(refine(li, [L, T], 5, 6), cr)
    ca = b[338:807, 245:682].copy(); cm = refine(ca, [K], 3, 4); rel = lambda i: (lambda g: np.clip(.5 + (g - cv2.GaussianBlur(g, (0, 0), 26)) * 2.2 + (g - cv2.GaussianBlur(g, (0, 0), 3)) * 1.6, 0, 1))(i.astype(np.float32).mean(2) / 255)
    v = np.array(Image.open(os.path.join(HERE, '../../game/assets/church/saints2.webp')))[0:1020, 812:1176].astype(float) / 255
    return dict(eagle=(e, None), lion=(lm, rel(li), tongue, cr), castle=(cm, rel(ca)), virgin=v)
CH = charges()
_v = rd('227144.jpg').astype(np.float32)[200:3740, 260:3320]; _v = cv2.resize(_v, (1100, 1272), interpolation=cv2.INTER_AREA); _s = _v[..., 1]; DAMASK = sm(-.35, .35, (_s - cv2.GaussianBlur(_s, (0, 0), 60)) / 60)   # 1 = ground (gold in the original), 0 = pile
def damask(h, w, k=1.):
    d = cv2.resize(DAMASK, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC); d = np.hstack([d, d[:, ::-1]]); d = np.vstack([d, d[::-1]]); d = np.vstack([d] * 2)[:h]; return np.hstack([d] * 2)[:, :w]
# ------------------------------------------------------------------ cloth
class Cloth:
    def __init__(s, w, h): s.w, s.h = w, h; s.c = np.zeros((h, w, 3)); s.y, s.x = np.mgrid[0:h, 0:w].astype(float); s.ht = np.zeros((h, w)); s.gold = np.zeros((h, w))
    def silk(s, col, m=None, dam=.16, k=.8, seed=1):
        d = damask(s.h, s.w, k); f = hexc(col) * (1 + dam * (d * 2 - 1))[..., None]; th = 1 + .05 * np.sin(s.x * 2.1 + 2 * fbm(s.h, s.w, 6, 2, seed)) * (d > .5) + .05 * np.sin(s.y * 2.3) * (d <= .5); f = f * th[..., None]; s.put(f, m); return s
    def linen(s, col, m=None):
        v = R.normal(0, .026, (1, s.w)) + R.normal(0, .026, (s.h, 1)); wv = .045 * np.sin(s.x * 2.6) * np.sin(s.y * 2.6); sl = (fbm(s.h, s.w, 90, 1) - .5) * .1; s.put(hexc(col) * (1 + v + wv + sl)[..., None], m); return s
    def put(s, rgb, m=None):
        if m is None: s.c = np.broadcast_to(rgb, s.c.shape).copy()
        else: s.c = lerp(s.c, np.broadcast_to(rgb, s.c.shape), m[..., None])
    def sew(s, m, rgb, relief=None, cord='#c79a3c', cw=3.2, ang=.8, raise_=1., thread=.16, gold=0.):
        """applique: a cast shadow on the field, a body of laid thread, a couched cord round the edge"""
        sh = nd.shift(cv2.GaussianBlur(m, (0, 0), 4), (4, 3)); s.c *= (1 - .42 * sh * (1 - m))[..., None]; dt = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); bev = np.clip(dt / 9, 0, 1); gx = cv2.Sobel(cv2.GaussianBlur(bev, (0, 0), 1.6), cv2.CV_64F, 1, 1 - 1, ksize=3); gy = cv2.Sobel(cv2.GaussianBlur(bev, (0, 0), 1.6), cv2.CV_64F, 0, 1, ksize=3)
        a = ang if not np.isscalar(ang) else np.full(m.shape, ang); u = s.x * np.cos(a) + s.y * np.sin(a); th = np.sin(u * 1.9 + 3 * fbm(s.h, s.w, 20, 2)) * thread + (fbm(s.h, s.w, 60, 2) - .5) * thread * 1.4; lit = 1 + th - (gx + gy) * .34 * raise_
        if relief is not None: lit = lit * (.52 + relief * .86)
        s.put(np.clip(np.broadcast_to(rgb, s.c.shape) * lit[..., None], 0, 1.3), m); s.gold = lerp(s.gold, gold, m)
        if cord: s.cord(np.clip(1 - np.abs(dt - cw * .55) / (cw * .62), 0, 1) * (m > .3), cord)
        return s
    def cord(s, m, col='#c79a3c'):
        tw = .72 + .5 * (.5 + .5 * np.sin((s.x + s.y) * .95)) * (.8 + .4 * fbm(s.h, s.w, 30, 2)); s.c *= (1 - .3 * nd.shift(cv2.GaussianBlur(m, (0, 0), 2), (2, 2)))[..., None]; s.put(hexc(col) * tw[..., None], np.clip(m * 1.5, 0, 1)); s.gold = np.maximum(s.gold, m)
    def line(s, pts, w, col='#c79a3c'):
        m = np.zeros((s.h * 2, s.w * 2), np.uint8); cv2.polylines(m, [np.int32(np.float32(pts) * 2)], False, 255, int(w * 2), cv2.LINE_AA); s.cord(cv2.resize(m, (s.w, s.h), interpolation=cv2.INTER_AREA) / 255., col)
    def age(s, fade=.3, dirt=.5, seed=7, hoist='l', patch=(), blood=0):
        h, w = s.h, s.w; n = fbm(h, w, 3, 5, seed); n2 = fbm(h, w, 9, 4, seed + 1); g = s.c.mean(2, keepdims=True); f = fade * sm(.25, .75, n)[..., None]; s.c = lerp(s.c, g * .55 + np.array([.5, .46, .38]) * .42, f * .55); s.c = s.c * (1 - .06 * f)
        for x0, y0, pw, ph, a, col in patch:   # darns and patches
            M = cv2.getRotationMatrix2D((x0, y0), a, 1); q = np.zeros((h, w), np.float32); cv2.rectangle(q, (int(x0 - pw / 2), int(y0 - ph / 2)), (int(x0 + pw / 2), int(y0 + ph / 2)), 1, -1); q = cv2.warpAffine(q, M, (w, h), flags=cv2.INTER_LINEAR).astype(float); e = cv2.dilate(q, np.ones((3, 3))) - q; X = np.sin((s.x + s.y) * .7) > .1
            s.c *= (1 - .25 * nd.shift(cv2.GaussianBlur(q, (0, 0), 3), (2, 2)) * (1 - q))[..., None]; b = hexc(col) * (1 + .07 * np.sin(s.x * 2.4) * np.sin(s.y * 2.4) + .1 * (n2 - .5))[..., None]; s.put(b, q * .94); i = cv2.erode(q, np.ones((7, 7))) - cv2.erode(q, np.ones((10, 10))); s.put(hexc('#3a2a1c'), np.clip(i, 0, 1) * X * .8); s.put(hexc('#2a2018'), np.clip(e, 0, 1) * .35)
        low = s.y / h; fly = s.x / w if hoist == 'l' else low; st = sm(.5, .78, n2) * .5 + sm(.55, 1.05, low + (n - .5) * .7) * .6 + sm(.72, 1.05, fly + (n2 - .5) * .4) * .35; s.c = lerp(s.c, s.c * np.array([.62, .52, .40]), np.clip(st * dirt, 0, .9)[..., None])
        for _ in range(7):   # tide marks left by rain
            cx, cy, r0 = R.random() * w, h * (.35 + .65 * R.random()), w * (.06 + .13 * R.random()); d = np.hypot(s.x - cx, (s.y - cy) * 1.2) + (n - .5) * r0 * 1.8; s.c *= (1 - .16 * dirt * np.exp(-((d - r0) / 5) ** 2) - .05 * dirt * (d < r0))[..., None]
        fold = np.zeros((h, w))   # kept folded in a chest
        for p in (1 / 3, 2 / 3): fold += np.exp(-((s.x - w * p + (n - .5) * 9) / 2.5) ** 2) + np.exp(-((s.y - h * p + (n - .5) * 9) / 2.5) ** 2)
        s.c *= (1 - .13 * fold * sm(.3, .7, n2))[..., None]; s.c *= (1 + .07 * (fbm(h, w, 5, 3, seed + 4) - .5) * 2)[..., None]; return s
    def edge(s, sides, holes=5, fray=16, fringe=None, tail=None, seed=3):
        """alpha: hems that have gone to thread. sides: which of l r t b are free. fringe: colour. tail: depth of a swallow tail along the long axis"""
        h, w = s.h, s.w; a = np.ones((h, w)); jag = lambda L, k: np.clip(fbm(4, L, 7, 4, seed + k)[1] * 2 - .62, 0, None) ** 2.6 * fray * 3.4 + R.random(L) ** 4 * fray * .9
        y, x = s.y, s.x
        if tail: cut = np.clip((tail * w) * (1 - np.abs(y / h - .5) / .5), 0, None); lim_r = w - 1 - cut
        for k, c in enumerate('lrtb'):
            if c not in sides: continue
            L = h if c in 'lr' else w; j = jag(L, k); d = {'l': x, 'r': (lim_r - x) if tail else w - 1 - x, 't': y, 'b': h - 1 - y}[c]; J = j[:, None] if c in 'lr' else j[None, :]
            if fringe:
                F = 26; t = np.clip(d / F, 0, 1); al = y if c in 'lr' else x; f = (.62 + .5 * np.sin(al * 1.25 + R.random() * 6) ** 2) * (1 - .3 * (1 - t)); m = (d < F).astype(float); s.put(hexc(fringe) * f[..., None], m * .96); s.gold = np.maximum(s.gold, m * .7); a = np.minimum(a, sm(-1, 1.5, d - J * .35 * (1 if c != 'l' else 1)) * np.where(d < F * .8, (np.sin(al * 1.25) ** 2 > .07) * 1., 1.))
            else: a = np.minimum(a, sm(-1, 1.5, d - J)); s.c *= (1 - .35 * np.exp(-((d - J - 9) / 1.4) ** 2) * (np.sin((x + y) * .8) > -.2))[..., None]; s.c = lerp(s.c, s.c * 1.18 + .03, (np.clip(1 - (d - J) / 8, 0, 1) * .6)[..., None])
        for _ in range(holes):
            cx, cy, r = w * (.25 + .7 * R.random()), h * (.1 + .85 * R.random()), 3 + 9 * R.random() ** 2; n = fbm(h, w, 40, 2); t_ = R.random() * 3.14; u_, v_ = (x - cx) * np.cos(t_) + (y - cy) * np.sin(t_), -(x - cx) * np.sin(t_) + (y - cy) * np.cos(t_); d = np.hypot(u_ * (.3 + .5 * R.random()), v_ * 1.5) + (n - .5) * r * 3.4; a = np.minimum(a, sm(r - 1, r + 1, d)); s.c *= (1 - .45 * np.exp(-((d - r) / 3) ** 2))[..., None]
        s.a = a; return s
    def save(s, n, q=84):
        # fill under the alpha with the nearest cloth so that mips do not darken the rim
        k = s.a < .5; i = nd.distance_transform_edt(k, return_distances=False, return_indices=True); c = s.c[i[0], i[1]] if k.any() else s.c; im = np.dstack([np.clip(c, 0, 1), np.clip(s.a, 0, 1)]); Image.fromarray((im * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, n + '.webp'), quality=q, method=6, exact=True, alpha_quality=80); print(n, s.w, s.h, os.path.getsize(os.path.join(OUT, n + '.webp')) // 1024, 'KB')
# ------------------------------------------------------------------ placing charges
def place(C, m, cx, cy, w, h=None, flip=False):
    h = h or w * m.shape[0] / m.shape[1]; w, h = int(w), int(h); q = cv2.resize(m[:, ::-1] if flip else m, (w, h), interpolation=cv2.INTER_AREA if w < m.shape[1] else cv2.INTER_CUBIC); o = np.zeros((C.h, C.w) + m.shape[2:]); x0, y0 = int(cx - w / 2), int(cy - h / 2); X0, Y0 = max(x0, 0), max(y0, 0); X1, Y1 = min(x0 + w, C.w), min(y0 + h, C.h); o[Y0:Y1, X0:X1] = q[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]; return np.clip(o, 0, 1)
def castle(C, cx, cy, h, clip=None):
    m, r = CH['castle']; w = h * m.shape[1] / m.shape[0]; M, L = place(C, m, cx, cy, w, h), place(C, r, cx, cy, w, h); M = M if clip is None else M * clip; C.sew(M, hexc('#a98342'), L, cord='#c09a52', ang=1.57, gold=.8, cw=2.4); q = h / m.shape[0]
    for dx, dy, a, b in ((0, 148, 15, 36), (0, -60, 8, 17), (-106, 36, 7, 16), (106, 36, 7, 16)):   # gate and windows, in blue silk
        d = np.zeros((C.h, C.w), np.float32); X, Y = int(cx + (dx + 8) * q), int(cy + dy * q); cv2.rectangle(d, (int(X - a * q), int(Y - b * q * .3)), (int(X + a * q), int(Y + b * q)), 1, -1); cv2.circle(d, (X, int(Y - b * q * .3)), int(a * q), 1, -1); C.sew(cv2.GaussianBlur(d, (0, 0), .8).astype(float) * (1 if clip is None else clip), hexc('#22406b'), cord='#d2ab54', cw=1.8, thread=.1)
def lion(C, cx, cy, h, clip=None, col='#5e2733'):
    m, r, t, cr = CH['lion']; w = h * m.shape[1] / m.shape[0]; P = lambda q: place(C, q, cx, cy, w, h) * (1 if clip is None else clip); C.sew(P(t), hexc('#b3261c'), cord=None); C.sew(P(m) * (1 - P(cr)), hexc(col) * 1.25, P(r), cord='#caa04a', ang=2.2, cw=2.2); C.sew(P(cr), hexc('#c8983a'), P(r), cord=None, gold=.9)
def eagle(C, cx, cy, w, h, tint='#191613'):
    e = CH['eagle'][0]; m = place(C, e, cx, cy, w, h); dx, dy = C.x - cx, C.y - (cy - h * .05); ang = np.arctan2(dy, np.abs(dx) + 1e-3) * np.sign(dx + 1e-6); R_ = np.hypot(dx, dy); C.sew(m, hexc(tint), cord=None, thread=.34, raise_=1.5, ang=.5)
    # quills: pale laid lines that run out along the wings, overlapping scales on the breast
    s_ = np.abs(dx) / w; quill = np.exp(-((np.abs(np.mod(np.arctan2(dy + h * .06, np.abs(dx) + 20) * 15, 1) - .5)) / .09) ** 2) * sm(.1, .2, s_); k = h * .036; row = np.floor(dy / k); u = np.mod(dx / k / 1.15 + .5 * (row % 2), 1) - .5; v = np.mod(dy / k, 1); sc = np.exp(-((np.hypot(u, v - .1) - .5) / .09) ** 2) * (1 - sm(.09, .13, s_)) * (v > .1); inn = cv2.erode(m, np.ones((5, 5))); low = 1 - sm(.18, .24, dy / h)
    C.put(hexc('#8f7a50') * (1 + .3 * np.sin((C.x - C.y) * 1.5))[..., None], np.clip(quill * .6 + sc * .75, 0, 1) * inn * low * .8)
    dt = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); C.put(hexc('#8c6f38') * (.8 + .4 * np.sin((C.x + C.y) * .9))[..., None], np.exp(-((dt - 2.4) / 1.2) ** 2) * .75)
    b = lambda cx_, cy_, rx, ry: sm(1.15, .85, np.hypot((C.x - cx - cx_ * w) / (rx * w), (C.y - cy - cy_ * h) / (ry * h)))
    for s in (-1, 1): C.sew(m * b(s * .197, -.352, .028, .05), hexc('#c8983a'), cord=None, gold=.8); C.sew(m * np.maximum(b(s * .225, .225, .05, .075), 0), hexc('#c08f34'), cord=None, gold=.8, thread=.2); e_ = b(s * .145, -.435, .0075, .012); C.put(hexc('#b98a3a'), b(s * .146, -.433, .0055, .009)); C.put(hexc('#140a06'), b(s * .1465, -.432, .003, .005))
def shield(C, cx, cy, w, h):
    yy = (C.y - (cy - h / 2)) / h; xx = np.abs(C.x - cx) / (w / 2); lim = np.where(yy < .62, 1., np.sqrt(np.clip(1 - ((yy - .62) / .38) ** 2, 0, 1)) ** .9); return ((xx < lim) & (yy > 0) & (yy < 1)).astype(float)
def quarterly(C, cx, cy, w, h, mask, dk=.5):
    C.sew(mask, hexc('#a62a2c'), cord=None, thread=.05); L, T = C.x < cx, C.y < cy; W = ((L ^ T)) * mask; C.silk('#8e1f24', mask * (1 - W), k=dk, dam=.13); C.silk('#d8cdb4', W, k=dk, dam=.07); q = min(w, h)
    castle(C, cx - w * .25, cy - h * .25, h * .40, mask); castle(C, cx + w * .25, cy + h * .25 - h * .01, h * .40, mask); lion(C, cx + w * .25, cy - h * .25, h * .44, mask); lion(C, cx - w * .25, cy + h * .25 - h * .01, h * .44, mask)
def crown(C, cx, cy, w, closed=True):
    S = 4; im = Image.new('L', (int(w * S), int(w * .75 * S)), 0); d = ImageDraw.Draw(im); W, H = im.size; y0 = H * .78; d.rectangle([W * .12, y0, W * .88, H * .97], fill=255)
    d.polygon([(W * .12, y0), (W * .05, H * .62), (W * .5, H * .70), (W * .95, H * .62), (W * .88, y0)], fill=255)
    for i, (x, t) in enumerate(((.10, .40), (.30, .52), (.5, .36), (.70, .52), (.90, .40))):
        q = x * W; r = .034 * W
        if i % 2: d.polygon([(q - .05 * W, H * .70), (q - .008 * W, t * H), (q + .008 * W, t * H), (q + .05 * W, H * .70)], fill=255); d.ellipse([q - r * .8, t * H - r * .8, q + r * .8, t * H + r * .8], fill=255)
        else:   # a leaf: three lobes on a stem
            d.polygon([(q - .016 * W, H * .70), (q - .016 * W, t * H), (q + .016 * W, t * H), (q + .016 * W, H * .70)], fill=255)
            for ox, oy, a, b in ((0, -.02, .9, 1.9), (-1.25, .9, 1.1, .85), (1.25, .9, 1.1, .85), (0, 2.4, 1.3, .5)): d.ellipse([q + (ox - a) * r, t * H + (oy - b) * r + r, q + (ox + a) * r, t * H + (oy + b) * r + r], fill=255)
    if closed:
        d.arc([W * .12, H * .10, W * .88, H * 1.3], 180, 360, fill=255, width=int(W * .032)); d.arc([W * .33, H * .10, W * .67, H * 1.3], 180, 360, fill=255, width=int(W * .024)); d.ellipse([W * .46, H * .02, W * .54, H * .125], fill=255)
    M = place(C, np.array(im) / 255., cx, cy, w, w * .75); C.sew(M, hexc('#c8983a'), cord='#e0bd68', cw=1.6, gold=1., raise_=1.2)
    for i, c in enumerate(('#7c1620', '#1f4a6b', '#7c1620', '#2e5a34', '#7c1620')): r = w * .022; C.sew(sm(r + 1, r - 1, np.hypot(C.x - cx - (i - 2) * w * .16, C.y - cy - w * .28)), hexc(c), cord=None)
def pillar(C, cx, y0, y1, w, word, crown_=True):
    h = y1 - y0; X, Y = C.x - cx, (C.y - y0) / h; r = w / 2; sec = lambda a, b, k: ((Y > a) & (Y < b) & (np.abs(X) < r * k)).astype(float); m = np.zeros((C.h, C.w))
    for a, b, k in ((.0, .035, 1.55), (.035, .06, 1.35), (.06, .09, 1.15), (.09, .90, .92), (.90, .93, 1.2), (.93, .965, 1.5), (.965, 1, 1.8)): m = np.maximum(m, sec(a, b, k))
    cyl = np.clip(.5 + .5 * np.cos(np.clip(X / (r * .95), -1, 1) * 1.5 + .5), 0, 1); C.sew(m, hexc('#aaa491'), .2 + cyl * .6 + .07 * np.sin(X / r * 14), cord='#b98d3a', cw=2.2, thread=.08)
    # ribbon wound round the shaft
    bw = w * 2.7; f = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf', 120); tw = f.getlength(word); im = Image.new('L', (int(tw * 1.25), 190), 0); ImageDraw.Draw(im).text((tw * .12, 22), word, font=f, fill=255); txt = np.array(im) / 255.; bh = bw * 190 / (tw * 1.25); cy = y0 + h * .46; wave = lambda x: np.sin(x / bw * 3.6) * bh * .16
    u = X / (bw / 2); v = (C.y - cy - wave(X)) / (bh / 2); rb = ((np.abs(u) < 1) & (np.abs(v) < 1)).astype(float)
    for s in (-1, 1): t = ((np.abs(X - s * bw * .50) < bw * .1) & (np.abs(C.y - cy - bh * .55 * s * s - wave(X)) < bh * .42)).astype(float); C.sew(t, hexc('#8a1d20') * .7, cord='#b98d3a', cw=1.6)
    C.sew(rb, hexc('#98242a'), cord='#d2ab54', cw=2, thread=.07); T = cv2.remap(txt.astype(np.float32), ((u + 1) / 2 * txt.shape[1]).astype(np.float32), ((v + 1) / 2 * txt.shape[0]).astype(np.float32), cv2.INTER_LINEAR).astype(float) * rb; C.sew(T, hexc('#dcb964'), cord=None, gold=1., thread=.1, raise_=.6)
    if crown_: crown(C, cx, y0 - w * 1.0, w * 2.5)
def border(C, d, w=3.2, col='#c79a3c'): C.line([(d, d), (C.w - d, d), (C.w - d, C.h - d), (d, C.h - d), (d, d)], w, col)
def scroll(C, d, band):   # vine of couched cord between two lines
    def run(x0, y0, x1, y1):
        L = np.hypot(x1 - x0, y1 - y0); n = max(2, round(L / (band * 1.9))); t = np.linspace(0, 1, 300); a = np.sin(t * n * np.pi) * band * .3; ux, uy = (x1 - x0) / L, (y1 - y0) / L; C.line(np.stack([x0 + (x1 - x0) * t - uy * a, y0 + (y1 - y0) * t + ux * a], 1), 2.6)
        for i in range(n):
            s = (-1) ** i; p = (i + .5) / n; cx, cy = x0 + (x1 - x0) * p + uy * s * band * .06, y0 + (y1 - y0) * p - ux * s * band * .06; q = np.linspace(0, 2 * np.pi * 1.35, 40); r = band * .24 * (1 - q / 11); C.line(np.stack([cx + np.cos(q) * r, cy + np.sin(q) * r * s], 1), 2.2); rr = band * .075; C.sew(sm(rr + 1, rr - 1, np.hypot(C.x - cx, C.y - cy)), hexc('#d9b45c'), cord=None, gold=1.)
    m = d + band / 2; run(m, m, C.w - m, m); run(C.w - m, m, C.w - m, C.h - m); run(C.w - m, C.h - m, m, C.h - m); run(m, C.h - m, m, m)
# ------------------------------------------------------------------ the set
def imperial():
    C = Cloth(1024, 1024).silk('#b98a34', dam=.10, k=.72); m = CH['eagle'][0]; border(C, 44, 4, '#5a2a18'); border(C, 54, 2.4, '#8a6a2a'); eagle(C, 512, 560, 880, 640); sw, sh = 210, 250; S = shield(C, 512, 548, sw, sh); C.sew(shield(C, 512, 548, sw + 14, sh + 14), hexc('#c8983a'), cord='#e0bd68', cw=3, gold=1.); quarterly(C, 512, 548, sw, sh, S, .3); crown(C, 512, 176, 190)
    C.age(.45, .62, 21, patch=[(842, 828, 92, 70, 12, '#a8823e')]).edge('rb', holes=3, fray=22, seed=5).save('imperial')
def burgundy():
    w, h = 1152, 768; C = Cloth(w, h).linen('#cfc3a4'); C.c *= np.array([1.02, 1., .97])
    for y in (h / 3, 2 * h / 3): C.c *= (1 - .22 * np.exp(-((C.y - y) / 1.6) ** 2) - .06 * (np.abs(C.y - y - 8) < 7))[..., None]   # loom widths seamed together
    def limb(x0, y0, x1, y1, t, seed):
        r = np.random.default_rng(seed); L = np.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = -uy, ux; P = lambda s, k: (x0 + ux * s + nx * k, y0 + uy * s + ny * k); n = 7; top, bot = [], []
        for side, out in ((1, top), (-1, bot)):
            s = 0; out.append(P(0, side * t * (.95 + .1 * r.random())))
            for i in range(n): c = L * (i + (.62 if side > 0 else .30)) / n + r.normal(0, 7); g = 22 + r.random() * 8; lean = 13; e = t * .72 + r.random() * 7; k = .72 + r.random() * .12; out += [P(c - g, side * t * (.94 + .1 * r.random())), P(c - g * k + lean, side * (t + e)), P(c + g * k + lean, side * (t + e * (.8 + .2 * r.random()))), P(c + g, side * t * (.94 + .1 * r.random()))]
            out.append(P(L, side * t * (.95 + .1 * r.random())))
        return poly((h, w), [top + bot[::-1]], 3) / 255.
    for a in ((70, 56, w - 78, h - 60, 31, 4), (74, h - 58, w - 70, 58, 31, 9)):
        m = limb(*a); an = np.arctan2(a[3] - a[1], a[2] - a[0]); gr = fbm(h, w, 14, 4, a[5]); u = (C.x * -np.sin(an) + C.y * np.cos(an)); C.sew(m, hexc('#8c2420') * (1 + .26 * (gr - .5) + .07 * np.sin(u * .5 + gr * 9))[..., None], cord='#5f1a17', cw=3, ang=an + 1.57, thread=.08, raise_=.7); dt = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); C.put(hexc('#d9c48f'), np.exp(-((dt - 8) / 1.3) ** 2) * (np.sin((C.x * np.cos(an) + C.y * np.sin(an)) * .55) > .1) * .7)
    C.age(.5, .8, 33, patch=[(930, 398, 120, 92, -7, '#b9a987'), (300, 640, 74, 88, 9, '#8f7f63')]).edge('rb', holes=4, fray=24, seed=8).save('burgundy')
def castile():
    C = Cloth(1024, 1024); quarterly(C, 512, 512, 1024, 1024, np.ones((1024, 1024)), .62); C.line([(512, 0), (512, 1024)], 5); C.line([(0, 512), (1024, 512)], 5); C.age(.34, .55, 41, patch=[(905, 660, 80, 104, -5, '#7e2a28')]).edge('rtb', holes=3, fray=20, fringe='#a8802f', seed=11).save('castile')
def plusultra():
    C = Cloth(1152, 1024).silk('#85191f', dam=.17, k=.85); border(C, 40, 3.4); border(C, 104, 2.6); scroll(C, 40, 64); sw, sh = 430, 520; cx, cy = 576, 566; S = shield(C, cx, cy, sw, sh); C.sew(shield(C, cx, cy, sw + 22, sh + 22), hexc('#c8983a'), cord='#e6c676', cw=4, gold=1.); quarterly(C, cx, cy, sw, sh, S, .42); crown(C, cx, cy - sh / 2 - 92, 260); pillar(C, 234, 330, 850, 62, 'PLVS'); pillar(C, 918, 330, 850, 62, 'VLTRA'); C.age(.3, .5, 52).edge('rb', holes=2, fray=16, fringe='#b08934', seed=14).save('plusultra')
def maria():
    w, h = 800, 1200; C = Cloth(w, h).silk('#86181f', dam=.18, k=.8); border(C, 34, 3.4); border(C, 92, 2.6); scroll(C, 34, 58); cx, cy = 400, 585; X, Y = (C.x - cx) / 262, (C.y - cy) / 452; th = np.arctan2(C.y - cy, (C.x - cx) * 1.35); r = np.hypot(X, Y); n = 44; k = th / (2 * np.pi) * n; i = np.floor(k) % 2; wob = np.where(i > 0, .22 * np.sin(r * 26), 0); f = np.abs(np.mod(k + wob, 1) - .5) * 2; ln = np.where(i > 0, 1., 1.08); ray = (f < np.clip((ln - r) / .55, 0, 1) * .86) & (r > .2); C.sew(ray.astype(float), hexc('#c8973a'), cord=None, gold=1., thread=.22, ang=th, raise_=.8)
    C.sew(sm(.62, .60, r), hexc('#d9b25a'), cord='#e8cc84', cw=3, gold=1., ang=th, thread=.12); V = CH['virgin']; a = cv2.GaussianBlur(V[..., 3], (0, 0), 3.2); a = np.clip((a - .5) * 5 + .4, 0, 1); rgb = V[..., :3] / 1.; rgb = cv2.pyrMeanShiftFiltering((rgb[..., ::-1] * 255).astype(np.uint8), 7, 16)[..., ::-1] / 255.; rgb = cv2.edgePreservingFilter((rgb * 255).astype(np.uint8), flags=1, sigma_s=14, sigma_r=.22) / 255.; lum = rgb.mean(2, keepdims=True); rgb = lerp(lum, rgb, 1.1); rgb = np.clip(rgb, 0, 1); rr, gg, bb = rgb[..., 0], rgb[..., 1], rgb[..., 2]; yy = np.linspace(0, 1, rgb.shape[0])[:, None]
    mant = poly(rgb.shape[:2], [[(8,380),(60,378),(90,480),(74,620),(80,692),(138,655),(152,700),(136,745),(182,842),(264,934),(244,958),(160,1000),(86,890),(68,730),(20,560)], [(128,434),(190,458),(276,424),(266,484),(215,507),(170,502),(122,482)]]) / 255.; mant = cv2.GaussianBlur(mant, (0, 0), 1.6) * sm(.02, .10, (rr - gg)) * (1 - .0 * yy); mant = cv2.GaussianBlur(mant, (0, 0), 2.5)[..., None]; L_ = rgb.mean(2, keepdims=True); rgb = lerp(rgb, np.array([.17, .29, .46]) * (.12 + L_ * 2.1), np.clip(mant * 1.2, 0, 1) * .95)   # her mantle, blue as the painters had it
    rgb = np.clip((rgb - .06) * 1.12, 0, 1) ** .92 * np.array([1.02, .96, .85]); rgb = np.minimum(rgb, .78 + (rgb - .78) * .45); q = np.dstack([rgb, a]); H = 800; W = H * q.shape[1] / q.shape[0]; P = place(C, q, cx + 8, cy + 6, W, H); m = P[..., 3] * sm(950, 938, C.y + 7 * np.sin(C.x / 23) + .0009 * (C.x - cx - 6) ** 2); C.c *= (1 - .5 * nd.shift(cv2.GaussianBlur(m, (0, 0), 9), (6, 5)) * (1 - m))[..., None]; cr = (fbm(h, w, 70, 2) - .5) * .2 + .05 * np.sin(C.x * 2.5) * np.sin(C.y * 2.5); C.put(P[..., :3] * (1 + cr)[..., None], m); C.gold *= 1 - m; dt = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); C.put(hexc('#4a2a14'), np.exp(-((dt - 1) / 1.4) ** 2) * .6)
    for j in range(12):   # stars about her head
        t = np.pi * (1.06 + .88 * j / 11); sx, sy = cx + 250 * np.cos(t) * 1.0, cy - 250 + 210 * np.sin(t); R0 = 17; p = []
        for q_ in range(16): rr = R0 if q_ % 2 == 0 else R0 * .42; p.append((sx + rr * np.sin(q_ * np.pi / 8), sy - rr * np.cos(q_ * np.pi / 8)))
        C.sew(poly((h, w), [p]) / 255., hexc('#efe0ad'), cord=None, gold=1.)
    C.age(.24, .5, 63, hoist='t', patch=[(640, 1010, 62, 70, 14, '#7b2a26')]).edge('lrb', holes=2, fray=16, fringe='#b08934', seed=17).save('maria', 86)
for n in (sys.argv[3].split(',') if len(sys.argv) > 3 else 'imperial burgundy castile plusultra maria'.split()): globals()[n]()
