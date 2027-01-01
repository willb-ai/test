# The body atlas: same layout as the source, colours brought to the reference (oxblood tunic, one dark woven mantle, real gold), material id in the red channel of the orm map. -> sapa_body_*.webp
from common import *; from scipy.ndimage import gaussian_filter as GF, median_filter as MF
P0, N0, UV, T, j, b, off = glb(); al, nr, mr = images(j, b, off); z = np.load(TMP + 'rig.npz'); V, F, L, own, gt = [z[k] for k in ('V', 'F', 'L', 'own', 'gt')]; S = al.shape[0]
I, B = raster(UV * S, T, S, S, 1); m = I >= 0; Pm = interp(V, F, I, B); own_t = np.where(m, gt[I.clip(0)], -1); lab = np.where(m, L[I.clip(0)], -1); x, y, zz = Pm[..., 0], Pm[..., 1], Pm[..., 2]; ax = np.abs(x)
lum = al @ np.array([.3, .59, .11], np.float32); mx = al.max(-1); C = al.copy(); rough = mr[..., 1].copy(); met = mr[..., 2].copy(); mid = np.zeros((S, S), np.float32); nn = nr * 2 - 1; hx = lambda *c: np.array(c, np.float32) / 255
n1 = noise3(Pm, 14, 1); n2 = noise3(Pm * [1, .25, 1], 70, 2); n3 = noise3(Pm * [1, .12, 1], 330, 3)
# mantle: dark brown, almost black, a little warmer on the raised folds; no seams
k = own_t == 0; f = np.clip(lum / (GF(lum, 40) + 1e-3), .35, 2.0) * .62 + .38; C[k] = (hx(38, 26, 20) * (1 + .16 * n1 + .10 * n2 + .07 * n3)[..., None] * f[..., None])[k]; rough[k] = (.66 + .07 * n2)[k]; met[k] = 0; mid[k] = .35; nn[k] = nn[k] * [.75, .75, 1]
# tunic: oxblood cumbi; keep the gold edge, the belt, the cord
k = own_t == 1; belt = k & (np.abs(y - (1.0 - .0)) < .030) & (ax < .24) & (zz > -.22); edge = k & (lab != 2) & ~belt & (lum > .15) & (al[..., 1] > al[..., 0] * .52); edge &= ~((np.hypot(x, y - 1.262) < .10) & (zz > .08)); g = np.clip(lum / .075, .45, 1.9); cl = k & ~belt & ~edge; nd = (np.hypot(x, y - 1.262) < .11) & (zz > .08) & (lab != 4) & m & ((lab == 3) | (own_t == 5)); cl |= nd; g[nd] = .8; mid[nd] = .55
C[cl] = (hx(74, 21, 29) * (.50 + .50 * np.clip(lum / (GF(lum, 30) + 1e-3), .5, 1.8))[..., None] * (1 + .10 * n1 + .05 * n3)[..., None])[cl]; rough[cl] = .80; met[cl] = 0; mid[k] = .55; C[edge] = (hx(150, 108, 52) * np.clip(lum / .22, .6, 1.3)[..., None])[edge]; met[edge] = .55; rough[edge] = .5
# belt: lift contrast and colour of the tocapu band
C[belt] = np.clip((al[belt] - .16) * 1.45 + .17, .02, 1); sat = C[belt].mean(-1, keepdims=True); C[belt] = np.clip(sat + (C[belt] - sat) * 1.55, .015, 1); met[belt] *= .35; rough[belt] = .74
# skin of hands, legs, ears, neck: the same gain as the face map
gain = np.load(TMP + 'skingain.npy'); sk = ((lab == 2) | ((lum > .25) & (al[..., 0] > al[..., 1] * 1.12) & (al[..., 1] > al[..., 2] * .98))) & ((own_t == 2) | (own_t == 3) | (own_t == 4) | (own_t == 5)) & (lab != 3) & (al[..., 0] < al[..., 1] * 2.1); w = GF(sk.astype(np.float32), 1.0)
sm = np.stack([GF(al[..., i], 1.2) for i in range(3)], -1); shp = np.clip(al + (al - sm) * .8, 0, 1); C[sk] = (shp * gain)[sk]; cav = (noise3(Pm, 700, 8) * .5 + noise3(Pm, 330, 9) * .5); C[sk] *= (1 + .07 * cav)[sk][:, None]; rough[sk] = .60; met[sk] = 0; mid = np.maximum(mid, w * sk)
mid[sk] = 1
# scraps of skin colour where cloth hides: belongs to the cloth
# hair and headband
k = (own_t == 5) & (lab == 7); C[k] = C[k] * hx(200, 190, 196) * .9; rough[k] = .55; mid[k] = .15; met[k] = 0
band = (own_t == 5) & (lab == 7) & (y > 1.655) & (y < 1.715) & False
# backing of the fringe and the old painted tubes: deep crimson in shadow
k = (own_t == 5) & ((lab == 5) | (al[..., 0] > al[..., 1] * 2.1) | ((lab == 3) & (y > 1.58))) & (y > 1.56); C[k] = hx(112, 13, 26) * np.clip(lum / (GF(lum, 9) + 1e-3), .5, 1.3)[k][:, None]; rough[k] = .9; met[k] = 0; mid[k] = .55
# feathers
k = lab == 6; C[k] = np.clip(C[k] * [1.0, .97, .90], 0, 1); mid[k] = .63; rough[k] = .62; met[k] = 0
# gold: metal everywhere, hammered relief kept, soft dark patina in the hollows
k = ~nd & (lab == 3) & (own_t != 1) & (y < 1.58) | ((own_t == 5) & (lab == 3) & (y < 1.45)); gs = lum / (GF(lum * k, 14) / (GF(k.astype(np.float32), 14) + 1e-3) + 1e-3); pat = np.clip(.5 + .5 * n1 + .35 * noise3(Pm, 60, 6), 0, 1); col = hx(188, 156, 102) * (1 - .30 * pat[..., None] * [.8, 1, 1.15]) * np.clip(gs, .45, 1.25)[..., None]; C[k] = col[k]; met[k] = 1; rough[k] = (.36 + .20 * pat)[k]; mid[k] = 0
# emeralds: deep, glassy, each stone its own tone
k = lab == 4; C[k] = np.clip(al[k] * [.35, .80, .62] * (1 + .25 * noise3(Pm, 45, 12))[k][:, None], 0, 1); rough[k] = .20; met[k] = 0; mid[k] = .8
k = lab == 8; C[k] *= .9; rough[k] = .62; mid[k] = 0
def finish(im): o = im.copy(); o[~m] = dilate(im, m)[~m]; return o
C = finish(C).clip(.004, 1); q = finish(np.stack([mid, rough, met], -1)).clip(0, 1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9; nn = finish(nn)
sv = lambda a, n, ql: Image.fromarray((a * 255 + .5).clip(0, 255).astype(np.uint8)).save(OUT + n, quality=ql, method=5)
sv(C, 'sapa_body_col.webp', 93); sv(nn * .5 + .5, 'sapa_body_nrm.webp', 93); sv(q, 'sapa_body_orm.webp', 92); np.savez(TMP + 'bake.npz', ok=1); print({n: os.path.getsize(OUT + n) for n in os.listdir(OUT) if n.startswith('sapa')})
