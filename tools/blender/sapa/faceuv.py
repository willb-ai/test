from common import *
TW, TH = 2048, 1536; Y0, Y1, PH = 1.395, 1.675, 1.72; Z0 = .01   # cylinder round the head axis: u = angle, v = height
def fuv(Q): a = np.arctan2(Q[..., 0], Q[..., 2] - Z0); return np.stack([a / (2 * PH) + .5, (Y1 - Q[..., 1]) / (Y1 - Y0)], -1)
def select(V, F, L, own):
    c = V[F].mean(1); n = facenormals(V, F); a = np.arctan2(c[:, 0], c[:, 2] - Z0); rad = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    return (own[F[:, 0]] == 5) & (c[:, 1] < 1.672) & (c[:, 1] > 1.40) & (np.abs(a) < 1.66) & ((n * rad).sum(1) > .12) & (L != 4) & (L != 3) & (c[:, 2] > -.01)
