"""Region tests used by hero_chars: what is iron, gold, cloak, habit. U or P = positions in template space, c = colour (blurred)."""
import numpy as np
from hero_lib import ss
L = np.array([.299, .587, .114])
def sat(c): m = c.max(-1); return (m - c.min(-1)) / np.maximum(m, 1e-3)
def golden(col, lo=.22): r, g, b = np.moveaxis(col, -1, 0); return ss(.60, .66, g / np.maximum(r, .01)) * ss(.66, .54, b / np.maximum(r, .01)) * ss(lo, lo + .1, r) * (r >= g)
def box(pos, *b):
    w = np.ones(pos.shape[:-1])
    for i, q in enumerate(b):
        if q: w = w * (pos[..., i] > q[0]) * (pos[..., i] < q[1])
    return w
HEAD = lambda y0, y1, z0=.015: (lambda U, c, mx, s: ss(y0, y0 + .01, U[:, 1]) * ss(y1 + .002, y1 - .004, U[:, 1]) * ss(z0 - .01, z0 + .01, U[:, 2]) * ss(.090, .083, np.abs(U[:, 0])))
def skinlike(y0=0): return lambda U, c, mx, s: (ss(.22, .32, s) * (c[:, 0] > c[:, 1] * 1.12) * (c[:, 1] > c[:, 2] * .95) * (c[:, 1] < c[:, 0] * .72) * (mx > .12)) * (U[:, 1] > y0)
# ---- guard
def guard_gold(col, pos): x, y, z = np.moveaxis(pos, -1, 0); g = golden(col); disc = (np.abs(x) < .09) & (y > 1.0) & (y < 1.28) & (z > .05); cuff = (np.abs(x) > .25) & (y > .84) & (y < 1.02); ear = (np.abs(x) > .07) & (y > 1.455) & (y < 1.525); med = (np.abs(x) < .025) & (y > 1.595) & (z > .1); return g * (disc | cuff | ear) + .6 * med * golden(col, .3)
# ---- soldier
def soldier_helmet(U): r = np.hypot(U[:, 0], U[:, 2] - .0); return (U[:, 1] > 1.562) & ((r > .092) | (U[:, 1] > 1.625))
def soldier_iron(U, w, BI, c, mm): return soldier_helmet(U) * (c @ L < .30) * (sat(c) < .5)
def soldier_bits(col, pos): x, y, z = np.moveaxis(pos, -1, 0); return golden(col, .3) * (np.abs(x) < .03) * (y > .97) * (y < 1.03) * .8
# ---- Soto
def soto_mail(U, w, BI, c, mm): x, y, z = U.T; ar = np.abs(x) > .16; coll = (y > 1.27) & (y < 1.50) & (np.hypot(x, (y - 1.50) * 1.0) < .24); slv = ar & (y > 1.06) & (y < 1.235); return (coll | slv) * ss(.30, .18, sat(c)) * .85
def soto_studs(col, pos): x, y, z = np.moveaxis(pos, -1, 0); return golden(col, .30) * (y > .62) * (y < 1.45) + golden(col, .2) * (y < .13)
# ---- Valverde
def friar_cloak(P, c): x, y, z = P.T; return (c @ L < .17) & (y > .125) & ~((z > .0) & (np.abs(x) < .21) & (y < 1.25)) & ~((np.abs(x) < .24) & (z > -.10) & (y < 1.20)) & ((y < 1.52) & ~((y > 1.47) & (z > -.06)))
def friar_habit(P): return np.abs(P[:, 0]) < .33
guard_arm = lambda U: ss(-.01, .012, np.abs(U[:, 0]) - .185 - (1.40 - U[:, 1]) * .25) * ss(1.02, 1.04, U[:, 1]) * ss(1.43, 1.41, U[:, 1]) # only bare skin lives out there
def pizarro_shoulders(col, pos, m):
    """the black shoulder caps and the strap ends: pale torn texels along their edges become cloth and leather, never steel"""
    x, y, z = np.moveaxis(pos, -1, 0); a = np.abs(x); l = col @ L; cap = ss(.128, .138, a) * ss(1.285, 1.295, y) * ss(1.47, 1.45, y) * ss(.33, .28, a); stp = ss(.075, .085, a) * ss(1.405, 1.412, y) * (1 - cap) * ss(1.50, 1.48, y); k = np.minimum(1, (.075 * cap + .12 * stp + 9 * (1 - np.maximum(cap, stp))) / np.maximum(l, .01)); return col * k[..., None]
def pizarro_steel(U, w, BI, c, mm): x, y, z = U.T; a = np.abs(x); return 1. - np.maximum((a > .132) & (y > 1.29) & (y < 1.47) & (a < .33), (a > .078) & (y > 1.408) & (y < 1.5))
def soto_brow(col, pos, m):
    """forehead colour that ran onto the underside of his fringe"""
    x, y, z = np.moveaxis(pos, -1, 0); k = ss(1.652, 1.657, y) * (np.abs(x) < .075) * ss(.02, .04, z) * ss(.12, .2, col @ L); return col * (1 - k[..., None]) + np.array([.055, .045, .042]) * k[..., None]
