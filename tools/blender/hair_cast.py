"""The cast's hair: sheet (hair.webp) and every hair and beard style of the named people and soldiers (h_<style>.hmz). Library: glib.py (scatter, cards, save_hair). Masks: B.scalp, B.beard.
Run: <bpy python> tools/blender/hair_cast.py [sheet] [style ...]     (no arguments = everything, about a minute)
Sheet: 8 columns, root v=0 .. tip v=1. R strand tone, G coverage, B root..tip. 0-1 straight locks, 2 wavy lock, 3 medium, 4 thin, 5 curls, 6 fly-aways, 7 beard hairs.
Strands thin out toward both sides and the tip of a card, so a card dissolves instead of ending: never make a column with a dense edge, that is what reads as a paper strip."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glib import *
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

def sheet():
    K, cw, H = 3, 256, 1024; r = np.random.default_rng(7); W = 8 * cw; cov = Image.new('L', (cw * K, H * K)); CV, TN = [], []
    #        n   sigma len  lenvar wave  freq width
    SPEC = [(105, .17, .99, .45, .25, 1.2, 1.0), (88, .19, .99, .5, .35, 1.6, 1.0), (88, .17, .98, .45, 1.5, 2.2, 1.0), (56, .19, .97, .55, .4, 1.6, 1.0), (26, .20, .95, .6, .6, 1.6, .95), (62, .17, .97, .5, 2.6, 4.5, 1.0), (8, .24, .85, .6, 1.4, 1.4, .85), (64, .20, .95, .62, .9, 2.0, 1.15)]
    for c, (n, sg, ln, lv, wav, fq0, wd) in enumerate(SPEC):
        cov = Image.new('L', (cw * K, H * K)); tone = Image.new('L', (cw * K, H * K)); dc, dt = ImageDraw.Draw(cov), ImageDraw.Draw(tone); clump = .5 + r.normal(0, sg * 1.15, 6); ctone = r.normal(0, .17, 6)
        for i in range(n):
            x0 = np.clip(.5 + r.normal(0, sg), .07, .93); ci = np.abs(clump - x0).argmin(); cl = clump[ci]; x1 = x0 + (cl - x0) * (.45 + .5 * r.random()) + r.normal(0, .02); off = abs(x0 - .5) / .43
            L = ln * (1 - lv * r.random() ** 1.1) * (1 - .22 * off); v0 = (r.random() ** 1.3) * (.16 if c != 7 else .34); ph, fq, am = r.random() * 6.28, fq0 * (.7 + .6 * r.random()), wav * (.012 + .03 * r.random()); tn = int(255 * np.clip(.5 + ctone[ci] + r.normal(0, .17), .05, 1)); w0 = (1.35 + .95 * r.random()) * K * wd; m = 40 if c in (2, 5) else 26
            ts = np.linspace(0, 1, m); xs = x0 + (x1 - x0) * ts ** 1.4 + am * np.sin(ph + fq * 6.28 * ts) * (.25 + .75 * ts); ys = v0 + (L - v0) * ts; pts = [(np.clip(x, .015, .985) * cw * K, (1 - y) * H * K) for x, y in zip(xs, ys)]
            for k in range(m - 1):
                t = k / (m - 1); w = int(round(max(1, w0 * min(1, .45 + 5 * t) * (1 - .8 * t ** 2.2)))); dc.line([pts[k], pts[k + 1]], fill=int(255 * min(1, 1.5 * (1 - t ** 4)) * min(1, .35 + 6 * t)), width=w); dt.line([pts[k], pts[k + 1]], fill=max(1, tn), width=w + 1)
        a = np.asarray(cov.resize((cw, H), Image.BOX), float) / 255; b = np.asarray(tone.resize((cw, H), Image.BOX), float) / 255; m = np.asarray(tone.resize((cw, H), Image.BOX), float) > 0
        f, g = gaussian_filter(b * a, (10, 3)), gaussian_filter(a, (10, 3)); b = np.where(a > .25, b, f / np.maximum(g, 1e-3)); x = (np.arange(cw) + .5) / cw; a *= np.clip(np.minimum(x, 1 - x) / .04, 0, 1)[None]; CV.append(a); TN.append(b)   # empty texels take their neighbours' tone so mips stay clean
    cv, tn = np.hstack(CV), np.hstack(TN); v = np.repeat(np.linspace(1, 0, H)[:, None], W, 1); Image.fromarray((np.stack([tn, cv, v], -1).clip(0, 1) * 255).astype(np.uint8)).save(f'{OUT}/hair.webp', quality=78, method=6); print('hair.webp', os.path.getsize(f'{OUT}/hair.webp') // 1024, 'KB', [round(float(c[200:800].mean()), 2) for c in CV])

B = body(); HEAD = B.P['head']; CROWN = HEAD + [.006, .155, -.035]; X, Y, Z = (B.X - HEAD).T
rnd = lambda n, s: np.random.default_rng(s).random(n); pick = lambda n, s, c, p=None: np.random.default_rng(s).choice(c, n, p=p)
LN, LW = [1, .38, .10], [1, 1.9, 4.2]; FINE, MORE = .62, 1.5     # cards about 8 mm wide: the strip itself must be as thin as a lock; zero = lambda n: np.zeros(n)
def soft(sel, n, seed, lo=.08, hi=.8, jit=.0055):
    """roots with probability rising across the edge of the mask: no hairline is a line. -> P, N, edge (0 at the border .. 1 inside)"""
    P, N, v = scatter(sel, n * 3, seed, thr=lo); p = ss(lo, hi, v); k = np.where(rnd(len(p), seed + 77) < p ** 1.4)[0][:n]; P, N, p = P[k], N[k], p[k]
    P = P + np.random.default_rng(seed + 78).normal(0, 1, P.shape) * jit * (1 - p)[:, None] ** .5; t, w, _ = closest_bary(P, B.X, B.T, k=12); return (B.X[t] * w[..., None]).sum(1), unit((B.Ns[t] * w[..., None]).sum(1)), p     # jitter hides the coarse mask
def scalp(recede=0., temples=0., nape=0., crown=0., low=0.):
    """recede: front edge back (1 = bald to the crown line); temples: only the corners; crown: thin patch on top; low: metres the front hairline comes down; nape: trimmed up the neck"""
    s = np.clip(B.scalp.copy() * 1.05, 0, 1)
    if low: d = cKDTree(B.X[B.scalp > .75]).query(B.X)[0]; s = np.maximum(s, ss(low * 1.25, low * .5, d) * ss(.02, .05, Z) * ss(.07, .09, Y))
    ax = np.abs(X); front = ss(.02, .085, Z) * ss(.06, .12, Y); s *= 1 - recede * ss(.015, .07, Z) * ss(.05, .09, Y) * ss(.075, .04, ax); s *= 1 - temples * ss(.02, .07, Z) * ss(.04, .08, Y) * ss(.022, .045, ax); s *= 1 - crown * ss(.06, .03, np.linalg.norm(B.X - CROWN - [0, .005, -.01], axis=1)); s *= 1 - nape * ss(.02, -.03, Y); return feather(s, 2, .36)
def blur(f, n):
    for _ in range(n): f = .5 * f + .5 * (B.nb @ f)
    return f
feather = lambda s, n, a=.42: s * ss(a, .98, blur(s, n))     # the mask falls off over n edge rings instead of one: soft cheeks, soft hairline
def head(P): return (P - HEAD).T
radial = lambda P, N: (P - CROWN) * [1, 1, 1] + np.stack([0 * P[:, 0], np.full(len(P), -.012), 0 * P[:, 0]], 1)     # combed out from the crown
def lay(L, sel, n, seed, flow, length, width, lift, cols, p=None, grey=None, segs=(3, 2, 2), hug=1., gravity=0., roll=.28, edge=.8, lo=.08, tv=.10, jit=.0055):
    """one layer of cards; length, width in metres (width varies +-30 %), edge: how short and thin the border hairs are"""
    P, N, e = soft(sel, int(n * LN[L] * MORE), seed, lo, jit=jit); m = len(P); ln = (length(P) if callable(length) else np.full(m, length)) * (.75 + .5 * rnd(m, seed + 1)) * (edge + (1 - edge) * e); wd = (width(P) if callable(width) else width) * (.7 + .6 * rnd(m, seed + 2)) * (.30 + .70 * e) * LW[L]; c = pick(m, seed + 3, cols, p); c = np.where((e < .6) & (rnd(m, seed + 4) < .85) & (L < 2), pick(m, seed + 5, [4, 3, 4]), c)
    j = np.random.default_rng(seed + 6); fl = lambda P, N: unit(flow(P, N)) + 0
    M = cards(P, N, fl, ln, wd * FINE, segs=segs[L], lift=lift, hug=hug, gravity=gravity, col=c, seed=seed + 7, roll=roll, grey=np.clip((grey(P) if callable(grey) else np.full(m, 0. if grey is None else grey)) + (j.random(m) - .5) * .10, 0, 1), tone=.5 + (j.random(m) - .5) * 2 * tv, taper=.45); v0 = np.repeat(.03 + .12 * ss(.5, .9, e), (segs[L] + 1) * 2); M.A['uv'][:, 1] = v0 + (1 - v0) * M.A['uv'][:, 1]; return M     # inner cards skip the faded root of the sheet
def flyaway(L, sel, n, seed, flow, length, grey=None): return [] if L else [lay(0, sel, n, seed, flow, length, .012, lambda t: .004 + .016 * t, [6], grey=grey, roll=.8, segs=(4, 3, 2))]

# ------------------------------------------------------------------ hair. Every style bakes where grey comes first; it only shows on people who have hair.color2
def back(up=.0): return lambda P, N: np.stack([(P[:, 0] - HEAD[0]) * 2.4, np.full(len(P), -.50 + up), np.full(len(P), -1.)], 1)
greyT = lambda P: .56 + .20 * ss(.045, .075, np.abs(P[:, 0] - HEAD[0])) * ss(.10, .03, P[:, 1] - HEAD[1]) + .05 * vnoise(P, 30, 2)
def temple(L, s, seed, grey=None):     # hair pushed straight back shows its roots: a fine sparse row in front of the locks
    return [] if L > 1 else [lay(L, np.clip(blur(s, 3) * 1.5, 0, 1) * ss(.9, .3, s) * ss(-.005, .02, Y) * ss(-.01, .02, Z), 900, seed, back(), .026, .0042, lambda t: .0008 + .003 * t, [4, 3, 7], segs=(2, 2, 2), grey=grey, edge=.6, lo=.04, jit=.006)]
def STYLE_swept(L):     # older soldier: receding temples, pushed back, ends touching the collar
    s = scalp(0, .45, low=.008); return [lay(L, s, 1000, 3, back(), .060, .015, lambda t: .0012 + .005 * np.sin(t * 2.4), [0, 1, 3], grey=greyT), lay(L, s * ss(-.05, .02, Y), 620, 5, back(), lambda P: .062 + .02 * ss(.06, .0, P[:, 1] - HEAD[1]), .014, lambda t: .004 + .008 * np.sin(t * 2.1), [0, 1, 2, 3], grey=greyT, hug=.7, gravity=.25)] + temple(L, s, 8, greyT) + flyaway(L, s, 60, 6, back(), .05, greyT)
def STYLE_swept_young(L):     # full head, thrown back from the brow, to the jaw
    s = scalp(0, .1, low=.020); g = None; return [lay(L, s, 900, 13, back(), .075, .016, lambda t: .0015 + .009 * np.sin(t * 2.4), [0, 1, 2]), lay(L, s * ss(-.06, .02, Y), 700, 15, back(.1), .095, .016, lambda t: .006 + .014 * np.sin(t * 2.1), [0, 1, 2, 3], hug=.6, gravity=.45)] + temple(L, s, 18) + flyaway(L, s, 70, 16, back(), .07)
def STYLE_thin_old(L):     # the old Marquis: thin white hair combed back over the skull
    s = scalp(.75, 1., 0, .35); return [lay(L, s, 900, 23, back(), .055, .014, lambda t: .0012 + .004 * np.sin(t * 2.4), [3, 4, 3, 1], grey=.85), lay(L, s * ss(.07, .03, Y), 520, 25, back(), .05, .014, lambda t: .003 + .005 * t, [1, 3, 2], grey=.8, hug=.6, gravity=.3)] + temple(L, s, 28, .85) + flyaway(L, s, 70, 26, back(), .05, .85)
def front(L, s, n, seed, flow, length, grey=None):     # fills the first two fingers behind the hairline, where the light comes through
    return [lay(L, s * ss(.02, .06, Z) * ss(.075, .10, Y), n, seed, flow, length, .012, lambda t: .0025 + .006 * np.sin(t * 2.2), [0, 1, 0], segs=(3, 2, 2), tv=.06, grey=grey)]
def STYLE_short(L):     # cropped European head, a finger long
    s = scalp(0, .1, low=.018); f = lambda P, N: radial(P, N) * [1, .8, 1] + N * .0; return [lay(L, s, 1200, 33, f, .030, .012, lambda t: .0012 + .007 * np.sin(t * 2.2), [0, 1, 3, 2], segs=(3, 2, 2)), lay(L, s * ss(.04, .09, Y), 420, 35, f, .034, .012, lambda t: .005 + .007 * t, [1, 3, 2], segs=(3, 2, 2), roll=.6)] + whorl(L, 37) + front(L, s, 420, 38, f, .03) + flyaway(L, s, 60, 36, f, .03)
def STYLE_short_grey(L):     # the same gone grey and thin on top
    s = scalp(.55, .9, 0, .5); f = lambda P, N: radial(P, N) * [1, .8, .8] + [0, 0, -.03]; return [lay(L, s, 1400, 43, f, .030, .012, lambda t: .0012 + .006 * np.sin(t * 2.2), [0, 1, 3, 2], grey=lambda P: greyT(P) + .12, segs=(3, 2, 2))] + flyaway(L, s, 70, 46, f, .03, .6)
def fringe_flow(part=0.):
    return lambda P, N: (P - CROWN) * [1.15, 1., 1.] + np.stack([0 * P[:, 0], np.full(len(P), -.03), .01 * ss(.0, .05, P[:, 2] - HEAD[2])], 1)
def bobs(L, seed, side, front, wav, n=1., grey=None):     # the page cut of 1530: level fringe, sides to the ear or the jaw
    s = scalp(low=.018); f = fringe_flow(); ln = lambda P: np.where(P[:, 2] - HEAD[2] > .035, front * (.7 + 1.2 * ss(.10, .16, P[:, 1] - HEAD[1])), side * (.75 + .5 * ss(.02, .15, P[:, 1] - HEAD[1])))
    return [lay(L, s, 720 * n, seed, f, ln, .016, lambda t: .002 + .008 * np.sin(t * 2.3), [0, 1, wav], grey=grey, hug=.8, gravity=.5), lay(L, s * ss(.0, .05, Y), 600 * n, seed + 9, f, lambda P: ln(P) * 1.05, .017, lambda t: .008 + .010 * np.sin(t * 2.2), [0, 1, wav, 3], grey=grey, hug=.75, gravity=.6)] + flyaway(L, s, 70, seed + 20, f, .06, grey)
def STYLE_bob(L): return bobs(L, 53, .085, .048, 2)
def STYLE_bowl(L): return bobs(L, 83, .062, .046, 1)     # boys and coast men
def STYLE_curly(L):     # Candia: a heavy Greek mop
    s = scalp(low=.016); f = lambda P, N: radial(P, N) + np.random.default_rng(len(P)).normal(0, .035, P.shape); return [lay(L, s, 1100, 103, f, .045, .0115, lambda t: .002 + .012 * t, [5, 2, 5], segs=(4, 3, 2), roll=.6), lay(L, s, 1050, 105, f, .042, .0115, lambda t: .010 + .016 * np.sin(t * 2.4), [5], segs=(4, 3, 2), roll=1.1)] + flyaway(L, s, 90, 106, f, .05)
def STYLE_tonsure(L):     # shaven crown, a ring of hair a finger deep
    c = HEAD + [0, .145, -.02]; d = np.linalg.norm((B.X - c) * [1, 1.1, .95], axis=1); s = scalp(0, 0, .8, low=.014) * ss(.066, .082, d); f = lambda P, N: radial(P, N) * [1, 1.2, 1]; return [lay(L, s, 1100, 123, f, .026, .012, lambda t: .0015 + .007 * np.sin(t * 2.3), [0, 1, 3], segs=(3, 2, 2)), lay(L, s * ss(.05, .09, Y), 420, 125, f, .028, .012, lambda t: .005 + .006 * np.sin(t * 2.3), [0, 1, 3], segs=(3, 2, 2))] + front(L, s, 420, 128, f, .027) + flyaway(L, s, 40, 126, f, .025)
def whorl(L, seed, flow=lambda P, N: np.stack([.5 * (P[:, 0] - HEAD[0]) / .04, np.full(len(P), -.2), np.full(len(P), 1.)], 1), length=.034, grey=None, cols=[0, 1, 0]):
    d = np.linalg.norm(B.X - CROWN, axis=1); return [lay(L, B.scalp * ss(.062, .038, d), 260, seed, flow, length, .014, lambda t: .003 + .005 * np.sin(t * 2.4), cols, segs=(3, 2, 2), tv=.06, grey=grey)]
def STYLE_cropped(L):     # Inca nobleman under the llautu: cut short and level all round
    s = scalp(0, 0, .3, low=.019); return [lay(L, s, 1100, 143, radial, .026, .012, lambda t: .0012 + .006 * np.sin(t * 2.3), [0, 1, 0, 3], segs=(3, 2, 2), tv=.05, grey=lambda P: greyT(P) - .02), lay(L, s * ss(.03, .07, Y), 500, 145, radial, .028, .012, lambda t: .004 + .005 * np.sin(t * 2.3), [0, 1, 3], segs=(3, 2, 2), tv=.05, grey=lambda P: greyT(P) - .02)] + whorl(L, 147, grey=.55) + front(L, s, 420, 148, radial, .028, .5)
def long_(L, seed, length, front, n=1., grey=None, part=True, width=.021):
    s = scalp(low=.030); f = lambda P, N: np.stack([np.where(np.abs(P[:, 0] - HEAD[0]) < .001, 1, np.sign(P[:, 0] - HEAD[0])) * ((.9 * ss(.10, .16, P[:, 1] - HEAD[1]) + 2.0 * ss(.05, .11, P[:, 1] - HEAD[1]) * ss(.0, .05, P[:, 2] - HEAD[2])) if part else 0) + (P[:, 0] - HEAD[0]) * 4, np.full(len(P), -1.), -.22 - .28 * ss(.05, .0, P[:, 2] - HEAD[2]) - 1.9 * ss(.018, .045, np.abs(P[:, 0] - HEAD[0])) * ss(-.01, .04, P[:, 2] - HEAD[2]) * (1 - .6 * ss(.10, .14, P[:, 1] - HEAD[1]))], 1)
    fr = lambda P: (P[:, 2] - HEAD[2] > .012) & (P[:, 1] - HEAD[1] > .085)
    ln = (lambda P: length * (.72 + .45 * ss(.0, .16, P[:, 1] - HEAD[1]))) if front is None else (lambda P: np.where(fr(P), front * (1 + .6 * ss(.12, .16, P[:, 1] - HEAD[1])), length * (.72 + .45 * ss(.0, .16, P[:, 1] - HEAD[1]))))
    def ff(P, N, st=[None]):     # a card that starts as fringe stays fringe
        if front is None: return unit(f(P, N))
        if st[0] is None or len(st[0]) != len(P): st[0] = fr(P)
        return np.where(st[0][:, None], unit(fringe_flow()(P, N)), unit(f(P, N)))
    return [lay(L, s, 640 * n, seed, ff, ln, width, lambda t: .002 + .006 * t + .014 * ss(.5, .8, t), [0, 1, 0, 3], segs=(6, 4, 3), hug=.42, gravity=.6, grey=grey, tv=.06, roll=.2), lay(L, s * ss(.02, .06, Y), 520 * n, seed + 9, ff, lambda P: ln(P) * .98, width, lambda t: .006 + .008 * t + .014 * ss(.5, .8, t), [0, 1, 3], segs=(6, 4, 3), hug=.42, gravity=.6, grey=grey, tv=.06, roll=.2)] + ([lay(L, s * ss(.016, .006, np.abs(X)) * ss(.09, .12, Y), 130 * n, seed + 15, ff, lambda P: ln(P), width * .8, lambda t: .004 + .008 * t + .014 * ss(.5, .8, t), [0, 1], segs=(6, 4, 3), hug=.42, gravity=.6, grey=grey, tv=.06, roll=.1)] if front is None else []) + flyaway(L, s, 60, seed + 20, ff, .12, grey)
def STYLE_long(L): return long_(L, 163, .17, None, grey=.64)           # Andean men of the provinces: to the shoulder, centre parting
def STYLE_andean(L): return long_(L, 183, .125, .05)         # to the jaw with a fringe cut level over the brow
def STYLE_long_f(L): return long_(L, 203, .30, None, 1.1, width=.023, grey=.62)   # women: centre parting, down the back

# ------------------------------------------------------------------ beards. b: chin field, moustache flows sideways from the philtrum
chinF = lambda P: ss(-.030, -.085, P[:, 1] - HEAD[1]) * ss(.06, .015, np.abs(P[:, 0] - HEAD[0]))
MY = B.P['head'][1]
def beard(L, seed, n, length, width, cols, chin=.9, cheek=1., jaw=1., stache=1., curl=0., lift=.006, grav=.35, grey=None, hug=.6, hi=.85):
    """cheek: how high it climbs, jaw: sideburns and jaw line kept, chin: extra length there, stache: moustache weight"""
    s = B.beard.copy(); ax = np.abs(X); low = ss(-.02, -.05, Y); lip = ss(.045, .03, ax) * ss(-.035, -.022, Y) * ss(.05, .08, Z); side = ss(.022, .05, ax); s *= 1 - (1 - cheek) * ss(-.045, -.01, Y) * (1 - lip); s *= 1 - (1 - jaw) * side * (1 - lip * .8); s *= 1 - (1 - np.minimum(stache, 1) * .8) * lip; s = np.maximum(feather(s, 5, .36), .8 * lip * s * min(stache, 1))
    jit = np.random.default_rng(seed + 50); f = lambda P, N: np.stack([(P[:, 0] - HEAD[0]) * 1.5 + np.sign(P[:, 0] - HEAD[0]) * (.5 + 1.9 * ss(.004, .02, np.abs(P[:, 0] - HEAD[0]))) * ss(-.036, -.022, P[:, 1] - HEAD[1]) * ss(.05, .03, np.abs(P[:, 0] - HEAD[0])), np.full(len(P), -1.), np.full(len(P), .25)], 1) + jit.normal(0, .18 + curl, P.shape)
    up = lambda P: ss(-.040, -.022, P[:, 1] - HEAD[1]) * ss(.045, .03, np.abs(P[:, 0] - HEAD[0])); ln = lambda P: length * (.42 + chin * chinF(P)) * (1 - .5 * up(P)) + .004; g = (lambda P: grey(P)) if callable(grey) else grey
    n = int(n * 1.15); width = width * .78; wf = lambda P: width * (1 - .5 * up(P)); o = [lay(L, s, n, seed, f, ln, wf, lambda t: .0008 + lift * .5 * t, cols, segs=(2, 2, 2), hug=.6, gravity=grav * .6, grey=g, edge=.28, lo=.10, roll=.5, jit=.011), lay(L, s * ss(.15, .7, s), int(n * .7), seed + 9, f, lambda P: ln(P) * 1.1, wf, lambda t: .0012 + lift * .8 * t, cols, segs=(3, 2, 2), hug=hug, gravity=grav, grey=g, edge=.4, roll=.9, jit=.009)]
    if L < 2 and stache > .3: o.append(lay(L, .9 * lip * B.beard, int(520 * min(stache, 1)), seed + 19, f, lambda P: .004 + length * .4 * (.6 + .4 * ss(.0, .03, np.abs(P[:, 0] - HEAD[0]))), .0042, lambda t: .0012 + .003 * t, [3, 4, 7], segs=(2, 2, 2), hug=.7, grey=g, edge=.5, roll=.4, jit=.004))     # the moustache: many fine hairs combed out from the middle
    return o
greyB = lambda P: .58 + .18 * chinF(P) + .10 * vnoise(P, 40, 3)
def STYLE_beard_thin(L): return beard(L, 303, 900, .019, .0062, [7, 4, 3, 4], chin=.7, cheek=.4, stache=.85, grey=greyB, lift=.005)      # Pizarro: spare, trimmed, grey at the chin
def STYLE_beard_old(L): return beard(L, 323, 1100, .055, .010, [3, 7, 2, 4], chin=1.0, cheek=.4, stache=1, grey=.85, lift=.008)     # the old Marquis
def STYLE_beard_full(L): return beard(L, 343, 1300, .036, .010, [7, 3, 2, 7], chin=.8, cheek=.75, lift=.009, grey=greyB)
def STYLE_beard_big(L): return beard(L, 363, 1500, .060, .014, [5, 2, 5, 7], chin=1., cheek=.9, curl=.25, lift=.016, grav=.3)      # the Greek
def STYLE_beard_pointed(L): return beard(L, 383, 1150, .034, .008, [3, 7, 1, 4], chin=1.35, cheek=.15, jaw=.45, lift=.006)      # Soto
def STYLE_goatee(L): return beard(L, 403, 1000, .026, .008, [3, 7, 4], chin=1.2, cheek=.0, jaw=.08, lift=.006)
def STYLE_scruff(L): return beard(L, 443, 900, .020, .008, [4, 7, 3], chin=.8, cheek=.6, curl=.25, lift=.007, grey=lambda P: .58 + .2 * vnoise(P, 40, 3))      # Almagro: patchy, grey
STYLES = {k[6:]: v for k, v in list(globals().items()) if k.startswith('STYLE_')}
if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or 'sheet' in a: sheet()
    for k, f in STYLES.items():
        if not a or k in a: save_hair(k, f, over=k.startswith('beard') or k in ('goatee', 'scruff'))
