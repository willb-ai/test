"""Bakes the skin sheets (game/assets/people/skin_*.webp, skinn_*.webp, mask.webp) from the CC0 MakeHuman skins into the atlas laid out by body.py.
skin_<id>: albedo with the painted scalp hair removed (the shader puts hair and beard shadow back in the character's own colour).
skinn_<age>: RG normal from pores, creases and veins, B gloss. mask: R scalp, G beard, B brow line, for the head square only."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import *; from body import unmap, RECT
from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, zoom
W, H = 1024, 1536; rng = np.random.default_rng(4)
SK = {'eu_young': 'young_caucasian_male', 'eu_mid': 'middleage_caucasian_male', 'eu_old': 'old_caucasian_male', 'an_young': 'young_asian_male', 'an_mid': 'middleage_asian_male', 'an_old': 'old_asian_male', 'f_eu': 'young_caucasian_female', 'f_an': 'young_asian_female', 'f_old': 'old_asian_female'}
def load(d): p = f'{SRC}/sys/skins/{d}'; return np.asarray(Image.open(f'{p}/' + [f for f in os.listdir(p) if f.endswith('.png')][0]).convert('RGB'), np.float32) / 255
yy, xx = np.mgrid[0:H, 0:W]; AU, AV = (xx + .5) / W, 1 - (yy + .5) / H; SUV = unmap(AU, AV); hole = np.isnan(SUV[..., 0]); SUV[hole] = .5
def bake(img, order=3):
    h, w = img.shape[:2]; c = [(1 - SUV[..., 1]) * h - .5, SUV[..., 0] * w - .5]; return np.stack([map_coordinates(img[..., i], c, order=order, mode='nearest') for i in range(3)], -1).clip(0, 1)
def worley(h, w, cell, seed):
    """tiling-free cell noise: distance to the nearest pore centre, in cells"""
    r = np.random.default_rng(seed); gh, gw = int(h / cell) + 3, int(w / cell) + 3; P = np.stack(np.mgrid[0:gh, 0:gw], -1) + r.random((gh, gw, 2)); y, x = np.mgrid[0:h, 0:w] / cell + 1; i, j = y.astype(int), x.astype(int); d = np.full((h, w), 9.); 
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): p = P[(i + a).clip(0, gh - 1), (j + b).clip(0, gw - 1)]; d = np.minimum(d, np.hypot(p[..., 0] - y, p[..., 1] - x))
    return d
if __name__ == '__main__':
    what = sys.argv[1:] or ['all']; head = AV > RECT['head'][1]; hv = (AV - RECT['head'][1]) / (1 - RECT['head'][1]); hu = AU
    lum = lambda a: a @ np.array([.3, .59, .11])
    if 'probe' in what: Image.fromarray((bake(load(SK['eu_mid'])) * 255).astype(np.uint8)).save(f'{CACHE}/probe.png'); sys.exit()
    from PIL import ImageDraw
    MEAN = np.array([0.775, 0.600, 0.490])                      # every sheet is balanced to this face colour (sRGB); js/chars/body/skin.js divides by it
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
    def poly(pts, blur):   # points in the 1024 head square
        im = Image.new('L', (1024, 1024)); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255); return gaussian_filter(np.asarray(im, np.float32) / 255, blur)
    mir = lambda p: p + [(1024 - x, y) for x, y in p[::-1]]
    nz = lambda s, seed: (lambda a: (a - a.mean()) / a.std())(gaussian_filter(np.random.default_rng(seed).standard_normal((1024, 1024)), s))
    # scalp: hairline across the forehead, down the temple to the sideburn, behind the ear to the nape
    edge = lambda m, k=.16: np.clip((m + (nz(5, 7) * k * .5 + nz(2, 8) * k * .4) * np.clip(8 * m * (1 - m), 0, 1) - .5) * 2.2 + .5, 0, 1)
    scalp = edge(poly([(0, 0), (1024, 0), (1024, 800), (905, 800), (892, 470), (845, 440), (822, 560), (786, 560), (776, 400), (752, 262), (690, 205), (600, 182), (512, 192)] + [(1024 - x, y) for x, y in [(600, 182), (690, 205), (752, 262), (776, 400), (786, 560), (822, 560), (845, 440), (892, 470), (905, 800), (1024, 800)]], 13))
    beard = edge(poly(mir([(238, 540), (205, 540), (196, 700), (230, 860), (330, 955), (512, 985)][::1]) + [], 10)) ; beard = poly([(238, 540), (205, 545), (190, 700), (225, 870), (330, 960), (512, 990), (694, 960), (799, 870), (834, 700), (819, 545), (786, 540), (768, 660), (700, 730), (640, 722), (596, 706), (545, 700), (512, 712), (479, 700), (428, 706), (384, 722), (324, 730), (256, 660)], 11)
    lipm = poly([(446, 806), (470, 776), (497, 757), (512, 762), (527, 757), (554, 776), (578, 806), (556, 842), (512, 862), (468, 842)], 5); bare = poly([(446, 840), (400, 850), (420, 905), (462, 880), (480, 872), (474, 850)], 12) + poly([(578, 840), (624, 850), (604, 905), (562, 880), (544, 872), (550, 850)], 12)
    beard = np.clip(edge(beard, .22) * (1 - np.clip(lipm * 1.4, 0, 1)) * (1 - .55 * np.clip(bare, 0, 1)), 0, 1); browm = poly([(330, 440), (352, 408), (420, 396), (472, 424), (470, 446), (420, 428), (360, 436)], 6) + poly([(694, 440), (672, 408), (604, 396), (552, 424), (554, 446), (604, 428), (664, 436)], 6)
    Image.fromarray((np.stack([scalp, beard, np.clip(browm, 0, 1)], -1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{OUT}/mask.webp', quality=80, method=6)
    full = lambda m: np.concatenate([m, np.zeros((H - 1024, W), m.dtype)]); SC = full(np.clip(gaussian_filter(scalp, 12) * 3.2 - .25, 0, 1))[..., None]; faceW = full(poly([(260, 230), (764, 230), (764, 700), (640, 930), (384, 930), (260, 700)], 20))[..., None]
    # ---- relief shared by everyone: pores, cross-hatched micro creases, lip creases
    px = np.zeros((H, W), np.float32); T = poly([(440, 360), (584, 360), (600, 700), (424, 700)], 40); c1 = poly([(330, 540), (694, 540), (720, 720), (304, 720)], 40)
    w1, w2 = worley(1024, 1024, 5.2, 1), worley(1024, 1024, 3.4, 2); pore = np.exp(-(w1 / .30) ** 2) * (.35 + .9 * np.clip(T + .7 * c1, 0, 1)) + .5 * np.exp(-(w2 / .34) ** 2); pore *= 1 - .9 * np.clip(lipm * 1.3, 0, 1)
    fine = gaussian_filter(np.random.default_rng(3).standard_normal((1024, 1024)), (.7, 2.2)) + gaussian_filter(np.random.default_rng(5).standard_normal((1024, 1024)), (2.0, .8)); fine /= fine.std(); lipc = gaussian_filter(np.random.default_rng(6).standard_normal((1024, 1024)), (14, 1.3)); lipc /= lipc.std()
    px[:1024] = -pore * 1.0 + fine * .16 * (1 - lipm) + lipc * .55 * np.clip(lipm * 1.3, 0, 1)
    bp = -.8 * np.exp(-(worley(512, 1024, 4.5, 9) / .32) ** 2) + .25 * gaussian_filter(np.random.default_rng(11).standard_normal((512, 1024)), 1.1) * 3; px[1024:] = bp * .6
    lumh = {}
    for k, d in SK.items():
        src = load(d); a = bake(src); L = lin(a); red = (a[..., 0] - a[..., 1] > .36)[..., None] & (AV < RECT['body'][3])[..., None]
        m = faceW[..., 0] > .9; mean = np.median(L[m], 0); L *= lin(MEAN) / mean; base_ = lin(MEAN)
        # scalp back to skin: keep only its slow shading
        L = L * (1 - SC) + SC * base_ * np.array([.97, .93, .92]) * (1 + .012 * full(nz(9, 21)))[..., None]
        # living colour: slow blotches of blood and melanin, pores slightly darker and redder
        bl, me_ = full(nz(22, 31)) + .5 * full(nz(8, 32)), full(nz(14, 33)); L[..., 0] *= 1 + .018 * bl; L[..., 1] *= 1 - .022 * bl - .014 * me_; L[..., 2] *= 1 - .020 * bl - .028 * me_
        hp = np.zeros((H, W)); hp[:1024] = pore; L *= (1 - hp * .10)[..., None] ** np.array([.7, 1, 1.1])
        if k in ('eu_old', 'an_old', 'f_old', 'eu_mid', 'an_mid'):
            sp = full(np.clip(nz(3.2, 41) + .5 * nz(9, 42) - 2.35, 0, 1)) * (1 if 'old' in k else .45); L *= (1 - .34 * sp)[..., None] ** np.array([.7, 1.1, 1.4])
        o = (srgb(L).clip(0, 1) * 255 + rng.random(L.shape) * .9).astype(np.uint8); Image.fromarray(o).save(f'{OUT}/skin_{k}.webp', quality=86, method=6)
        q = lum(a); lumh[k] = (gaussian_filter(q, .8) - gaussian_filter(q, 7)) * (1 - SC[..., 0] * .92)
    lips_f = full(np.clip(lipm * 1.3, 0, 1)); eyehole = full(poly([(372, 498), (412, 470), (452, 500), (412, 520)], 3) + poly([(652, 498), (612, 470), (572, 500), (612, 520)], 3)); gloss = full(np.clip(.55 * T + .35 * poly([(380, 220), (644, 220), (620, 380), (404, 380)], 40), 0, 1))
    for n, (k, c) in {'young': ('eu_young', 10), 'mid': ('eu_mid', 20), 'old': ('eu_old', 30)}.items():
        h = px * {'young': .85, 'mid': 1.0, 'old': 1.0}[n] + lumh[k] * c * (1 - .7 * lips_f) * (1 - eyehole.clip(0, 1)); h = gaussian_filter(h, .55); gx, gy = np.gradient(h, axis=1), np.gradient(h, axis=0); s = .42; nx, ny = np.clip(-gx * s, -.8, .8), np.clip(gy * s, -.8, .8); g = np.clip(.5 + .30 * gloss + .22 * lips_f + .10 * px * .5 - .05, 0, 1)
        Image.fromarray((np.stack([nx * .5 + .5, ny * .5 + .5, g], -1) * 255).astype(np.uint8)).save(f'{OUT}/skinn_{n}.webp', quality=84, method=6)
    for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
