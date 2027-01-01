"""Flora atlas from CC0 scans. Every leaf, blade, petal and bark tile is photographed; this only arranges them.
  python3 -I tools/textures/bake_flora_atlas.py <raw dir> game/assets/tex/flora_atlas.webp
Leaf tiles are normalised to a neutral mean so the vertex colours in flora_geo.js still decide the hue."""
import sys, os, glob, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter
from cutouts import cut, lin, srgb
RAW, OUT = sys.argv[1], sys.argv[2]; S = 2; W, H = 2048 * S, 1024 * S
T = dict(frond=(0,0,256,512), fern=(256,0,256,512), strand=(512,0,256,512), puyabloom=(768,0,256,512), tuft=(1024,0,256,512), cantuta=(1280,0,256,256), daisies=(1280,256,256,256), lupin=(1536,0,128,512), quinoa=(1664,0,128,512), plume=(1792,0,128,512), vine=(1920,0,128,512),
  broad=(0,512,256,256), fine=(256,512,256,256), jungle=(512,512,256,256), mangrove=(768,512,256,256), potato=(1024,512,256,256), fig=(1280,512,256,256), endgrain=(1536,512,256,256), solid=(1792,512,256,256), feather=(0,768,256,256), palmate=(256,768,256,256), bark=(512,768,256,256), paper=(768,768,256,256), rings=(1024,768,256,256), cactus=(1280,768,256,256), grain=(1536,768,256,256), smooth=(1792,768,256,256))
_c = {}
def src(asset, ids, turn=0, hue=.25, keep=False, con=1.15):
    """cut-outs turned tip-up; neutral unless keep"""
    if asset not in _c: _c[asset] = cut(RAW, asset)
    out = []
    for i in ids:
        q = _c[asset][i].copy(); a = q[..., 3]; rgb = q[..., :3]
        if not keep:
            m = (rgb * a[..., None]).sum((0, 1)) / a.sum(); n = rgb / m; g = n @ np.array([.3, .59, .11]); n = g[..., None] * (1 - hue) + n * hue; rgb = .56 * np.clip(n, 0, 3) ** con
        im = Image.fromarray((np.dstack([srgb(rgb), a]) * 255).astype(np.uint8), 'RGBA')
        if turn: im = im.rotate(turn, expand=True, resample=Image.BICUBIC)
        out.append(im)
    return out
class Tile:
    def __init__(s, name): _, _, w, h = T[name]; s.w, s.h = w * S, h * S; s.c = np.zeros((s.h, s.w, 3), np.float32); s.a = np.zeros((s.h, s.w), np.float32); s.r = random.Random(name)
    def stamp(s, im, x, y, ang, L, lum=1., tint=None, wide=1., bend=0., anchor=1., shade=.42, flip=False):
        """base of the leaf at x,y (256-units), pointing ang (0 = up, clockwise), L long"""
        L *= S; w0, h0 = im.size; w = max(2, int(w0 * L / h0 * wide)); h = max(3, int(L)); q = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
        if flip: q = q.transpose(Image.FLIP_LEFT_RIGHT)
        if bend:
            p = int(abs(bend) * h) + 2; A = np.zeros((h, w + 2 * p, 4), np.uint8); Q = np.asarray(q)
            for j in range(h): t = 1 - j / h; k = p + int(round(bend * h * t * t)); A[j, k:k + w] = Q[j]
            q = Image.fromarray(A, 'RGBA'); w = w + 2 * p
        R = int(math.hypot(w, h)) + 4; B = Image.new('RGBA', (2 * R, 2 * R)); B.paste(q, (R - w // 2, int(R - h * anchor))); B = B.convert('RGBa').rotate(-math.degrees(ang), resample=Image.BICUBIC).convert('RGBA')
        bx = B.getbbox()
        if not bx: return
        B = B.crop(bx); D = np.asarray(B, np.float32) / 255; X, Y = int(x * S) - R + bx[0], int(y * S) - R + bx[1]; x0, y0, x1, y1 = max(0, X), max(0, Y), min(s.w, X + B.width), min(s.h, Y + B.height)
        if x1 <= x0 or y1 <= y0: return
        D = D[y0 - Y:y1 - Y, x0 - X:x1 - X]; al = D[..., 3]; col = lin(D[..., :3]) * lum
        if tint is not None: col = col * np.array(tint, np.float32)
        if shade: # contact shadow on whatever lies beneath
            g = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * S)), np.float32) / 255; s.c[y0:y1, x0:x1] *= 1 - shade * g[..., None]
        k = al[..., None]; s.c[y0:y1, x0:x1] = s.c[y0:y1, x0:x1] * (1 - k) + col * k; s.a[y0:y1, x0:x1] = s.a[y0:y1, x0:x1] * (1 - al) + al
def clump(n, leaves, L, twigs=11, per=9, wide=1., lo=.5, R=118, spread=.85, vary=.35):
    """sprays of leaves growing outward from the middle: dark twigs behind, lit ones in front, ragged edge"""
    t = Tile(n); r = t.r; stem = src('Foliage001', range(6)); order = []
    for k in range(twigs * 2):
        front = k >= twigs; a = (k + r.random() * .7) / twigs * 6.283; reach = R * (.72 + .28 * r.random()) * (.66 if front else 1); q = (4 + 44 * r.random()) if front else 10 * r.random(); b = a + (r.random() - .5) * 2.4; x0, y0 = 128 + math.sin(b) * q, 128 - math.cos(b) * q; a += (r.random() - .5) * .9; reach = min(reach, R * (.98 + .1 * r.random()) - q * math.cos(a - b)); lay = lo + (1.02 - lo) * (k / (twigs * 2)); cv = (r.random() - .5) * .7
        t.stamp(r.choice(stem), x0, y0, a, reach * .85, lay * .5, wide=.55, tint=(1, .85, .6), shade=0)
        for i in range(per):
            f = (i + .6) / per; aa = a + cv * f; d = f * (reach - L * .55); s = -1 if i % 2 else 1
            order.append((lay + .15 * f, x0 + math.sin(aa) * d, y0 - math.cos(aa) * d, aa + s * spread * (1 - .55 * f) + (r.random() - .5) * .4, L * (1 - .25 * f) * (1 - vary / 2 + vary * r.random()), lay * (.86 + .28 * r.random())))
    for _, x, y, a, l, lum in order: t.stamp(r.choice(leaves), x, y, a, l, lum, wide=wide * (.82 + .3 * r.random()), flip=r.random() < .5)
    return t
def tex(asset):
    for e in ('jpg', 'png'):
        for g in glob.glob(f'{RAW}/{asset}/c*.{e}') + glob.glob(f'{RAW}/{asset}/*_Color.{e}'): return lin(np.asarray(Image.open(g).convert('RGB').resize((512, 512), Image.LANCZOS), np.float32) / 255)
    raise SystemExit('no ' + asset)
def opaque(n, rgb): t = Tile(n); t.c = np.broadcast_to(rgb, (t.h, t.w, 3)).astype(np.float32).copy(); t.a[:] = 1; return t
def neutral(c, mean=.56, con=1., hue=.3): n = c / c.mean((0, 1)); g = n @ np.array([.3, .59, .11]); n = (g[..., None] * (1 - hue) + n * hue); return mean * np.clip(n, 0, 3) ** con
P = {}
P['solid'] = lambda: opaque('solid', np.array([1., 1, 1]))
P['broad'] = lambda: clump('broad', src('LeafSet001', range(6)) + src('LeafSet014', range(6)), 34, 12, 10)
P['fine'] = lambda: clump('fine', src('LeafSet003', [0, 1, 3]) + src('periwinkle_plant', [3], -50) + src('LeafSet022', [1, 3, 5]), 20, 17, 14, wide=.8)
P['jungle'] = lambda: clump('jungle', src('LeafSet022', [1, 2, 3, 5]) + src('island_tree_02', [0, 1, 2, 5]) + src('anthurium_botany_01', [4, 5], 90), 40, 13, 9, lo=.38)
P['mangrove'] = lambda: clump('mangrove', src('LeafSet022', [1, 3, 5]) + src('LeafSet018', [1, 2]), 31, 12, 10, wide=1.05)
P['potato'] = lambda: clump('potato', src('Leaf001', [0, 1]) + src('LeafSet014', [0, 2, 4]), 42, 9, 8, wide=1.15)
P['fig'] = lambda: clump('fig', src('LeafSet029', [0, 1, 2, 3, 4, 6, 7], 90), 50, 8, 6, spread=.6)
P['feather'] = lambda: clump('feather', src('jacaranda_tree', [0, 2], 90) + src('jacaranda_tree', [1], -90), 84, 9, 3, lo=.45, spread=.5)
def palmate():
    t = Tile('palmate'); r = t.r; L = src('pachira_aquatica_01', range(4))
    for i in range(20): f = i / 20; a = i * 2.4; d = (1 - f * .75) * 66; t.stamp(r.choice(L), 128 + math.cos(a) * d, 128 + math.sin(a) * d, r.random() * 6.28, 104 * (.8 + .3 * r.random()), .42 + .62 * f, anchor=.62)
    return t
P['palmate'] = palmate
def frond():
    t = Tile('frond'); r = t.r; B = src('Foliage006', [1, 2, 3, 5, 6]); n = 46
    for s in (-1, 1):
        for i in range(n):
            f = i / (n - 1); y = 496 - f * 452; L = 126 * math.sin(math.pi * (.17 + .76 * f)) ** .55 * (.88 + .16 * r.random()); a = s * (1.38 - f * .95 + (r.random() - .5) * .12)
            t.stamp(r.choice(B), 128, y, a, min(L, 124 / max(.3, abs(math.sin(a)))), .62 + .5 * r.random() - (.1 if s < 0 else 0), wide=1.35, bend=s * .10, shade=.3)
    t.stamp(B[1], 128, 70, 0, 62, 1, wide=1.1); t.stamp(src('Foliage001', [1])[0], 128, 512, 0, 470, 1.15, tint=(1.15, 1.05, .7), wide=.42, shade=.5); return t
P['frond'] = frond
def fern():
    t = Tile('fern'); r = t.r; B = src('fern_02', [3, 4]); n = 21
    for s in (-1, 1):
        for i in range(n): f = i / (n - 1); L = (116 * (1 - f) ** .72 + 10) * (.7 if i == 0 else 1); t.stamp(r.choice(B), 128, 470 - f * 428, s * (1.32 - f * .5), L, .7 + .5 * f * r.random() + .1, wide=.95, shade=.35)
    t.stamp(src('Foliage001', [1])[0], 128, 512, 0, 478, .8, tint=(1.1, .8, .5), wide=.3, shade=.3); return t
P['fern'] = fern
def strand():
    t = Tile('strand'); r = t.r; B = src('LeafSet013', [1, 2, 4], hue=.1); st = src('Foliage001', [0, 2, 3])
    for k in range(13):
        x0 = 20 + k * 18 + r.random() * 8; L = 330 + r.random() * 165; sw = (r.random() - .5) * 40; lum = .45 + .55 * ((k * 5) % 13) / 13; t.stamp(r.choice(st), x0, 2, math.pi + .02, L, lum * .6, wide=.3, tint=(1, .8, .5), shade=0); f = .03
        while f < 1:
            for s in (-1, 1): t.stamp(r.choice(B), x0 + sw * f * f, 4 + L * f, math.pi - s * (.55 + .25 * r.random()), 30 * (1 - f * .4) * (.8 + .4 * r.random()), lum * (.8 + .4 * r.random()), wide=.72, shade=.2)
            f += .026
        if k % 3 == 1:
            f0 = .25 + r.random() * .35
            for i in range(26): berry(t, x0 + sw * f0 * f0 + (r.random() + r.random() - 1) * 13, 4 + L * (f0 + i * .006), 2.6 + r.random() * 1.1, (.72, .09, .13) if i % 3 else (.85, .25, .25))
    return t
def berry(t, x, y, R, col):
    R *= S; x *= S; y *= S; x0, y0 = int(x - R - 1), int(y - R - 1); n = int(2 * R + 3)
    if x0 < 0 or y0 < 0 or x0 + n > t.w or y0 + n > t.h: return
    Y, X = np.mgrid[y0:y0 + n, x0:x0 + n]; dx, dy = (X - x) / R, (Y - y) / R; d = np.hypot(dx, dy); a = np.clip((1 - d) * R, 0, 1); z = np.sqrt(np.clip(1 - d * d, 0, 1)); l = np.clip(.25 + .85 * (z * .6 - dy * .55 - dx * .3), .12, 1.2); hi = np.clip((z * .75 - dy * .5 - dx * .4) - .88, 0, 1) * 5
    k = a[..., None]; q = l[..., None] * np.array(col) + hi[..., None]; t.c[y0:y0+n, x0:x0+n] = t.c[y0:y0+n, x0:x0+n] * (1 - k) + q * k; t.a[y0:y0+n, x0:x0+n] = np.maximum(t.a[y0:y0+n, x0:x0+n], a)
P['strand'] = strand
def puyabloom():
    t = Tile('puyabloom'); r = t.r; br = src('LeafSet013', [2, 4]); pt = src('didelta_spinosa', [11, 12, 13]); t.c[:, 12*S:-12*S] = np.array([.10, .12, .07]); t.a[:, 12*S:-12*S] = 1
    for i in range(330): x = 10 + r.random() * 236; t.stamp(r.choice(br), x, r.random() * 540, (x - 128) / 128 * 1.0 + (r.random() - .5) * .6, 36, .45 + .3 * r.random(), tint=(.78, .86, .62))
    for i in range(330):
        x, y, a = 18 + r.random() * 220, 6 + r.random() * 500, r.random() * 6
        for k in range(4): t.stamp(r.choice(pt), x, y, a + k * 1.57 + (r.random() - .5) * .3, 15 + 4 * r.random(), .9 + .25 * r.random(), tint=(1.45, 1.55, 1.15), wide=1.25, shade=.25)
        berry(t, x, y, 2.3, (.75, .38, .06))
    return t
P['puyabloom'] = puyabloom
def tuft():
    t = Tile('tuft'); r = t.r; B = src('grass_medium_02', [0, 1, 2, 3, 6], hue=.5) + src('Foliage001', range(8), hue=.5); hd = src('Foliage002', [0, 1, 2, 3], hue=.4) + src('Foliage004', [1, 2, 3, 5, 6], hue=.4)
    for i in range(210):
        f = i / 210; x = 128 + (r.random() + r.random() - 1) * 40; a = (r.random() + r.random() - 1) * .55 + (x - 128) * .006; L = (230 + 230 * r.random()) * (1 - .25 * f) * (1 - abs(a) * .45)
        if i % 9 == 4: t.stamp(r.choice(hd), x, 512, a * .7, min(490, L * 1.25), .75 + .4 * f, bend=a * .22, wide=1.25, tint=(1.2, 1.02, .7), shade=.1)
        else: t.stamp(r.choice(B), x, 514, a, L, .32 + .75 * f * (.7 + .5 * r.random()), bend=a * .35, wide=.72 + .4 * r.random(), shade=.15)
    g = np.linspace(1.08, .55, t.h)[:, None, None] ** 1.0; t.c *= g; return t
P['tuft'] = tuft
def cantuta():
    t = clump('cantuta', src('LeafSet001', range(6), keep=True) + src('LeafSet014', range(3), keep=True), 30, 12, 9); t.c *= np.array([.75, .8, .8]); return t
P['cantuta'] = cantuta
def daisies():
    t = Tile('daisies'); r = t.r; B = src('Foliage001', range(8), keep=True) + src('grass_medium_02', [0, 1, 2, 3], keep=True); lf = src('flower_gazania', [1], -115, keep=True) + src('flower_gazania', [3], -90, keep=True); g = src('flower_gazania', [0, 2], keep=True); p = src('periwinkle_plant', [1, 7], keep=True); gg = src('flower_gazania', [0, 2], hue=.0)
    for i in range(80): x = 30 + r.random() * 196; a = (x - 128) * .005 + (r.random() - .5) * .5; t.stamp(r.choice(B), x, 258, a, 110 + 110 * r.random(), .6 + .9 * r.random(), bend=a * .3, wide=1.6, tint=(1.5, 1.35, .9), shade=.1)
    for i in range(12): x = 40 + r.random() * 176; t.stamp(r.choice(lf), x, 256, (x - 128) * .009, 70, 1.1, tint=(1.2, 1.3, 1))
    kinds = [(g, None), (p, None), (gg, (1.5, 1.45, 1.3)), (gg, (.62, .32, 1.35)), (g, (1.1, 1.5, 1.)), (gg, (1.6, 1.1, .12)), (p, (.9, .6, 1.2))]
    for i in range(25):
        x, y = 24 + r.random() * 208, 22 + r.random() * 140; q, tn = kinds[i % 7]; t.stamp(B[1], x + (128 - x) * .2, 256, (x - 128) * .8 / max(40, 256 - y), 256 - y, .9, tint=(1.2, 1.4, .8), wide=1.2, shade=.05); t.stamp(r.choice(q), x, y, r.random() * 6, 30 + 12 * r.random(), 1, tint=tn, anchor=.5, wide=.7 + .3 * r.random(), shade=.4)
    return t
P['daisies'] = daisies
def lupin():
    t = Tile('lupin'); r = t.r; pt = src('periwinkle_plant', [1, 7], hue=0) + src('LeafSet018', [1, 2], hue=0); t.stamp(src('Foliage001', [1], keep=True)[0], 64, 512, 0, 480, 1.3, wide=.55, tint=(1.3, 1.5, 1))
    for w in range(30):
        f = w / 29; y = 440 - f * 420; R = 46 * (1 - f) ** .6 + 5
        for k in range(11):
            u = (r.random() * 2 - 1); col = [(.20, .11, .95), (.42, .16, 1.15), (.12, .10, .62), (1.5, 1.4, 1.6)][min(3, int(r.random() * 3.3))] if f < .88 else (.45, .6, .25)
            t.stamp(pt[2 + k % 2], 64 + u * R * .35, y + abs(u) * 4, u * 1.5 + (r.random() - .5) * .3, (19 - 9 * f) * (.8 + .4 * r.random()), (.75 + .5 * (1 - abs(u))), tint=col, wide=1.1, shade=.3)
    return t
P['lupin'] = lupin
def quinoa():
    t = Tile('quinoa'); r = t.r; hd = src('Foliage002', [4, 0, 1, 2], hue=.3); t.stamp(src('Foliage001', [1])[0], 64, 512, 0, 490, .7, wide=.5)
    for i in range(260): f = i / 260; y = 500 - f * 440; R = math.sin(math.pi * (.14 + .78 * f)) ** .8; a = (r.random() * 2 - 1); t.stamp(r.choice(hd), 64 + a * 10 * R, y, a * 1.25, (44 + 22 * r.random()) * R + 10, .5 + .65 * r.random(), wide=1.5, shade=.25)
    return t
P['quinoa'] = quinoa
def plume():
    t = Tile('plume'); r = t.r; aw = src('Foliage004', [1, 2, 3, 5, 6], hue=.2) + src('Foliage002', [1, 2], hue=.2); t.stamp(src('Foliage001', [1])[0], 64, 512, 0, 480, .8, wide=.45)
    for i in range(330): f = i / 330; y = 505 - f * 400; R = math.sin(math.pi * (.12 + .8 * f)); a = (r.random() + r.random() - 1); t.stamp(r.choice(aw), 64 + a * 8, y, a * .75, 62 + 60 * R * r.random(), .7 + .6 * r.random(), wide=1.3, bend=a * .25, tint=(1.15, 1.1, 1), shade=.1)
    return t
P['plume'] = plume
def vine():
    t = Tile('vine'); r = t.r; L = src('LeafSet023', range(6), 90); st = src('Foliage001', range(4))
    for k in range(4):
        x0 = 30 + k * 23; e = 370 + k * 40; ph = r.random() * 6; t.stamp(r.choice(st), x0, 0, math.pi, e, .5, wide=.4, tint=(1, .8, .5), shade=0); y = 4
        while y < e: s = 1 if r.random() < .5 else -1; t.stamp(r.choice(L), x0 + math.sin(y * .03 + ph) * 6, y, math.pi - s * (.4 + .8 * r.random()), 23 + 15 * r.random(), .45 + .6 * r.random()); y += 9
    return t
P['vine'] = vine
P['bark'] = lambda: opaque('bark', neutral(tex('bark_brown_02'), .50, 1.0))
def paper(): c = neutral(tex('japanese_sycamore'), 1, 1.35, .2); l = c.mean(2, keepdims=True); k = np.clip((l - .6) / .9, 0, 1); return opaque('paper', l ** .8 * ((1 - k) * np.array([.20, .045, .025]) + k * np.array([.66, .25, .115])))
P['paper'] = paper
P['rings'] = lambda: opaque('rings', neutral(tex('palm_tree_bark'), .52, .9))
P['grain'] = lambda: opaque('grain', neutral(tex('rough_wood'), .62, 1.0))
P['smooth'] = lambda: opaque('smooth', neutral(tex('japanese_sycamore'), .66, .55, .2))
def cactus():
    b = neutral(tex('brown_leather'), 1, .6, .1).mean(2); X = np.arange(512) / 512 * 2; prof = .34 + .66 * (.5 + .5 * np.cos(X * 2 * np.pi)) ** .7; t = opaque('cactus', (b * prof[None] * .72)[..., None] * np.array([1, 1.02, .97])); r = t.r; sp = src('Foliage001', range(6), hue=0)
    for y in range(10, 256, 21):
        for x in (0, 128, 256):
            for k in range(13): a = k * .483 + r.random() * .4; t.stamp(sp[k % 6], x, y, a, 20 + 18 * r.random(), 1.7, tint=(1.25, 1.1, .8), wide=1.9, shade=.12)
            for k in range(5): berry_wrap(t, x + (r.random() - .5) * 5, y + (r.random() - .5) * 5, 2.8, (.62, .5, .33))
    return t
def berry_wrap(t, x, y, R, c): berry(t, min(252, max(4, x)), min(252, max(4, y)), R, c)
P['cactus'] = cactus
def endgrain():
    g = tex('rough_wood').mean(2); g = g / g.mean(); Y, X = np.mgrid[0:512, 0:512] / 256. - 1; th = np.arctan2(Y, X); R = np.hypot(X, Y) * (1 + .05 * np.sin(th * 3 + 1) + .03 * np.sin(th * 5)) + .02 * (np.roll(g, 90, 1) - 1); ring = .5 + .5 * np.sin(R * 95 + 2 * np.sin(R * 9)); chk = np.clip(1 - np.abs(np.sin(th * 2.5 + .8 + R)) * 26 * (1.1 - R), 0, 1) * (R > .12)
    c = np.array([.52, .33, .165]) * (.62 + .5 * ring)[..., None] * (1 - .25 * np.clip(1 - R * 2.2, 0, 1))[..., None] * (.75 + .25 * g[..., None]); c *= (1 - .7 * chk)[..., None]; k = np.clip((R - .9) * 14, 0, 1)[..., None]; return opaque('endgrain', c * (1 - k) + np.array([.09, .05, .03]) * k)
P['endgrain'] = endgrain
LEAF = {'broad','fine','jungle','mangrove','potato','fig','feather','palmate','frond','fern','strand','tuft','quinoa','plume','vine'}
def finish(n, t):
    c, a = t.c, t.a
    if n in LEAF: m = (c * a[..., None]).sum((0, 1)) / max(1, a.sum()); c = c * (.52 / (m @ np.array([.3, .59, .11])))
    if a.min() < .99: # push colour outward under the cut so mips never fringe
        acc_c, acc_w = np.zeros_like(c), np.zeros_like(a); w = np.where(a > .6, 1., 0.).astype(np.float32); cc, ww = c * w[..., None], w; k = 1.; lv = []
        while min(ww.shape) > 1: lv.append((cc, ww)); h, v = ww.shape; cc = cc.reshape(h//2, 2, v//2, 2, 3).mean((1, 3)); ww = ww.reshape(h//2, 2, v//2, 2).mean((1, 3))
        f = cc / np.maximum(ww, 1e-5)[..., None]
        for cc, ww in reversed(lv): f = np.kron(f, np.ones((2, 2, 1), np.float32)); q = np.clip(ww * 4, 0, 1)[..., None]; f = f * (1 - q) + cc / np.maximum(ww, 1e-5)[..., None] * q
        e = np.clip(a / .6, 0, 1)[..., None]; c = f * (1 - e) + c * e
    print(n, 'cover %.2f' % a.mean(), 'mean', np.round((c * a[..., None]).sum((0, 1)) / a.sum(), 2), flush=True); return np.dstack([srgb(c), a])
A = np.zeros((H, W, 4), np.float32)
for n, (x, y, w, h) in T.items(): A[y*S:(y+h)*S, x*S:(x+w)*S] = finish(n, P[n]())
im = Image.fromarray((A * 255 + .5).astype(np.uint8), 'RGBA'); im.save(OUT, quality=80, method=5, exact=True, alpha_quality=85); print(os.path.getsize(OUT))
