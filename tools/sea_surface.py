"""Periodic ripples and torn foam cells for the Godot sea. No source art required."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
from numpy.random import default_rng

N = 512
rng = default_rng(1531)
y, x = np.mgrid[0:N, 0:N]

def field(width):
    n = gaussian_filter(rng.normal(size=x.shape),width,mode='wrap')
    return n/n.std()

h = sum(field((s,1.72*s))*s**.66 for s in (1.2,2.4,5,12,23))
dx, dy = [np.roll(h,1,i)-np.roll(h,-1,i) for i in (1,0)]
# Adjacent Voronoi distances let the shader vary wall thickness as the foam ages.
p = np.stack((x+3.5*field(6), y+4.5*field(7)),axis=-1) % N
d = cKDTree(rng.random((680,2))*N,boxsize=N).query(p,k=2)[0]
cells = (d[:,:,1]-d[:,:,0])/12
noise = sum(field(s)*w for s,w in [(2,.058),(5,.085),(11,.11),(21,.095),(40,.10)])
data = np.dstack((.5+.16*dx/dx.std(),.5+.16*dy/dy.std(),cells,.5+noise))
Image.fromarray(np.clip(data*255,0,255).astype(np.uint8)).save(Path(__file__).resolve().parents[1] /'godot/sea/wash.png')
