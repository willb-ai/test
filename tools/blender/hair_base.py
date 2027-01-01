"""Hair sheet (game/assets/people/hair.webp) and the first hair and beard styles (h_<style>.hmz). Template for the hair specialist: copy a style, change the numbers.
Run: <bpy python> tools/blender/hair_base.py [sheet] [style ...]     (no arguments = everything)
Sheet: 8 columns of strands running root (v=0) to tip (v=1). R strand tone, G coverage, B root..tip. Columns: 0-1 dense locks, 2-3 medium, 4-5 thin, 6 fly-aways, 7 short curls (beards, body hair)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glib import *
from PIL import Image, ImageDraw

def sheet():
    K, cw, H = 3, 128, 512; cov = Image.new('L', (8 * cw * K, H * K)); tone = Image.new('L', (8 * cw * K, H * K), 128); dc, dt = ImageDraw.Draw(cov), ImageDraw.Draw(tone); r = np.random.default_rng(7)
    SPEC = [(64, .30, .97, .10), (58, .36, .97, .16), (40, .36, .95, .20), (36, .30, .9, .26), (22, .34, .9, .3), (18, .40, .85, .4), (9, .42, .8, .6), (60, .40, .5, .9)]   # strands, spread, length, waviness
    for c, (n, spread, ln, wav) in enumerate(SPEC):
        for i in range(n):
            x0 = .5 + (r.random() - .5) * 2 * spread * (.55 + .45 * r.random()); x1 = .5 + (x0 - .5) * ((.10 + .25 * r.random()) if c < 4 else (.3 + .8 * r.random())) + (r.random() - .5) * (.10 if c < 4 else .2); L = ln * (.55 + .45 * r.random() ** .6); ph, fq, am = r.random() * 6.28, 1 + r.random() * (3 if c < 7 else 7), wav * (.02 + .05 * r.random()); tn = int(255 * (.18 + .82 * r.random() ** .8)); w0 = (.95 + .75 * r.random()) * K * (1.2 if c == 7 else 1); m = 22; v0 = r.random() * .04 if c < 7 else r.random() * .45
            pts = [((c + x0 + (x1 - x0) * t + am * np.sin(ph + fq * 6.28 * t) * t) * cw * K, (1 - (v0 + L * t)) * H * K) for t in np.linspace(0, 1, m)]
            for k in range(m - 1):
                t = k / (m - 1); w = max(1, w0 * (1 - .75 * t ** 1.6)); dc.line([pts[k], pts[k + 1]], fill=int(255 * min(1, 1.3 * (1 - t ** 3))), width=int(round(w))); dt.line([pts[k], pts[k + 1]], fill=tn, width=int(round(w)))
    cov = np.asarray(cov.resize((8 * cw, H), Image.LANCZOS), float) / 255; tone = np.asarray(tone.resize((8 * cw, H), Image.BILINEAR), float) / 255; x = (np.arange(8 * cw) % cw + .5) / cw; cov *= np.clip(np.minimum(x, 1 - x) / .05, 0, 1)[None]   # no bleeding between columns
    v = np.repeat(np.linspace(1, 0, H)[:, None], 8 * cw, 1); Image.fromarray((np.stack([tone, cov, v], -1).clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/hair.webp', quality=88, method=6); print('hair.webp', os.path.getsize(f'{OUT}/hair.webp') // 1024, 'KB')

B = body(); HEAD = B.P['head']; CROWN = HEAD + [0, .15, -.03]; rnd = lambda n, s: np.random.default_rng(s).random(n)
LODN = [1, .42, .13]; LODW = [1, 1.5, 2.6]
def scalp(recede=0., nape=0.):
    """the scalp mask with the temples taken back (recede 0..1) or the nape trimmed"""
    s = B.scalp.copy(); x, y, z = (B.X - HEAD).T; fr = ss(.0, .09, z) * ss(.02, .13, y); tm = ss(.035, .075, np.abs(x)); s *= 1 - recede * fr * (.35 + .65 * tm) * ss(.14, .05, y - .02 + np.abs(x) * .0); s *= 1 - nape * ss(.03, -.02, y); return s
def STYLE_swept(L):   # an older man's hair, grown out a little and pushed back off a high forehead; grey at the temples
    n = int(1300 * LODN[L]); P, N, v = scatter(scalp(.8), n, 3); x = P[:, 0] - HEAD[0]; side = ss(.03, .08, np.abs(x)); grey = np.clip(.40 + .22 * side + .10 * vnoise(P, 30, 2) + (rnd(n, 4) - .5) * .16, 0, 1)
    flow = lambda P, N: np.stack([(P[:, 0] - HEAD[0]) * 2.2, np.full(len(P), -.55), np.full(len(P), -1.)], 1)
    edge = [] if L else [cards(*scatter(scalp(.8) * (scalp(.8) < .75), 420, 17, thr=.12)[:2], flow, .022 + .02 * rnd(420, 18), .008 + .006 * rnd(420, 19), segs=3, lift=lambda t: .001 + .006 * t, col=np.random.default_rng(20).choice([4, 5, 6], 420), seed=21, grey=np.full(420, .6))]   # thin baby hair softens the hairline
    return edge + [cards(P, N, flow, .05 + .035 * rnd(n, 5), (.011 + .008 * rnd(n, 6)) * LODW[L] ** 1.5, segs=[4, 3, 2][L], lift=lambda t: .0015 + .009 * np.sin(t * 2.2), col=np.random.default_rng(8).choice([0, 1, 2, 3, 4, 5], n, p=[.2, .2, .2, .2, .1, .1]), seed=9, grey=grey)]
def STYLE_cropped(L):   # cut short all round, combed forward from the crown: the Inca nobleman's head under the llautu
    n = int(1400 * LODN[L]); P, N, v = scatter(scalp(.1), n, 11)
    flow = lambda P, N: (P - CROWN) * [1, 1, 1] + [0, -.02, .0]
    return [cards(P, N, flow, .028 + .018 * rnd(n, 12), (.010 + .007 * rnd(n, 13)) * LODW[L] ** 1.5, segs=[3, 2, 2][L], lift=lambda t: .0015 + .006 * np.sin(t * 2.4), col=np.random.default_rng(14).choice([0, 1, 2, 3], n), seed=15, grey=np.zeros(n))]
def STYLE_long(L):   # shoulder length, centre parting, hanging free below the ears
    n = int(620 * LODN[L]); P, N, v = scatter(scalp(.05), n, 21); side = np.sign(P[:, 0] - HEAD[0] + 1e-6)
    flow = lambda P, N: np.stack([np.sign(P[:, 0] - HEAD[0]) * ss(.12, .0, P[:, 1] - HEAD[1] - .02) * .8 + (P[:, 0] - HEAD[0]) * 3, np.full(len(P), -1.), -.45 + 0 * P[:, 0]], 1)
    return [cards(P, N, flow, .20 + .07 * rnd(n, 22), (.022 + .014 * rnd(n, 23)) * LODW[L], segs=[7, 5, 3][L], lift=lambda t: .002 + .010 * t, hug=.45, gravity=.55, col=np.random.default_rng(24).choice([0, 1, 2, 3, 4], n), seed=25, roll=.25, grey=np.zeros(n))]
def beard(L, n0, length, seed, dens=1., stache=1.):
    n = int(n0 * LODN[L]); sel = B.beard.copy(); x, y, z = (B.X - HEAD).T; lipband = ss(.005, .02, y + .012) * ss(.06, .03, np.abs(x)); sel *= 1 - (1 - stache) * lipband; P, N, v = scatter(sel, n, seed, thr=.35); y = P[:, 1] - HEAD[1]; chin = ss(-.02, -.075, y) * ss(.07, .02, np.abs(P[:, 0] - HEAD[0])); up = ss(-.01, .015, y)
    flow = lambda P, N: np.stack([(P[:, 0] - HEAD[0]) * 1.5 + np.sign(P[:, 0] - HEAD[0]) * 2.2 * ss(-.012, .012, P[:, 1] - HEAD[1]), np.full(len(P), -1.), np.full(len(P), .22)], 1)
    ln = length * (.45 + .75 * chin + .25 * rnd(n, seed + 1)) * (1 - .72 * up); return [cards(P, N, flow, ln, (.009 + .007 * rnd(n, seed + 2)) * LODW[L] ** 1.5, segs=[3, 2, 2][L], lift=lambda t: .001 + .005 * t, hug=.55, gravity=.35, col=np.random.default_rng(seed + 3).choice([2, 3, 4, 5, 7, 7], n), seed=seed + 4, grey=np.clip(.42 + .2 * chin + .1 * vnoise(P, 40, 3) + (rnd(n, seed + 5) - .5) * .16, 0, 1))]
def STYLE_beard_thin(L): return beard(L, 1000, .024, 31, stache=.55)           # a soldier's trimmed beard, going grey at the chin
def STYLE_beard_full(L): return beard(L, 1100, .06, 41)
def STYLE_stubble(L): return beard(L, 700, .008, 51)
STYLES = {k[6:]: (v, k.startswith('STYLE_beard') or k == 'STYLE_stubble') for k, v in list(globals().items()) if k.startswith('STYLE_')}
if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or 'sheet' in a: sheet()
    for k, (f, over) in STYLES.items():
        if not a or k in a: save_hair(k, f, over=over)
