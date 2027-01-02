"""Photoscanned CC0 rocks -> small game meshes. Each keeps the scan's silhouette, high-poly normals, sampled colour and baked occlusion.
  <bpy python> tools/blender/bake_flora_rocks.py <raw dir> game/assets/env/flora_rocks.bin
File: u32 header length, JSON header, then per LOD: int16 pos*3+pad (snorm of header scale), int8 normal*3+pad, uint8 rgb+ao, uint16 index."""
import sys, json, math, struct, os, numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
RAW, OUT = sys.argv[1], sys.argv[2]
def load(asset, name=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{asset}/{asset}.gltf'); obs = [o for o in bpy.data.objects if o.type == 'MESH' and (name is None or o.name.startswith(name))]; o = obs[0]
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.parent = None; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def tex(asset):
    import glob; f = [q for q in glob.glob(f'{RAW}/{asset}/textures/*diff*')]; im = bpy.data.images.load(f[0]); im.scale(256, 256); return np.array(im.pixels[:], np.float32).reshape(256, 256, 4)[..., :3]
def arr(me):
    n = len(me.vertices); P = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', P); N = np.empty(n * 3, np.float32); me.vertices.foreach_get('normal', N); return P.reshape(-1, 3), N.reshape(-1, 3)
def hemi(n, k=40):
    i = np.arange(k) + .5; ph = np.arccos(1 - i / k); th = math.pi * (1 + 5 ** .5) * i; return np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
DIRS = [Vector(d) for d in hemi(0)]
def bake(asset, name, size, tris, sink=.12, yaw=0.):
    """size = half extents x,z and full height y, game axes (Y up). Returns LOD list"""
    o = load(asset, name); me = o.data; T = tex(asset); P, N = arr(me)
    lo, hi = P.min(0), P.max(0); ext = hi - lo; cut = lo[2] + ext[2] * sink; c, s = math.cos(yaw), math.sin(yaw)
    def game(P): # blender Z-up -> Y-up, recentred
        q = P - np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, cut]); return np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
    sc = np.array([size[0] * 2 / ext[0], size[1] / (ext[2] * (1 - sink)), size[2] * 2 / ext[1]])
    uvl = me.uv_layers.active.data; lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); uv = np.empty(len(me.loops) * 2, np.float32); uvl.foreach_get('uv', uv); uv = uv.reshape(-1, 2); VU = np.zeros((len(P), 2), np.float32); VU[lv] = uv
    px = (np.clip(VU % 1, 0, .999) * 256).astype(int); VC = T[px[:, 1], px[:, 0]]; VC = np.where(VC <= .04045, VC / 12.92, ((VC + .055) / 1.055) ** 2.4)
    stepk = max(1, len(P) // 40000); idx = np.arange(0, len(P), stepk); kd = KDTree(len(idx)); [kd.insert(P[i], k) for k, i in enumerate(idx)]; kd.balance(); out = []; bvh = None
    for t in tris:
        q = o.copy(); q.data = me.copy(); bpy.context.collection.objects.link(q); bpy.context.view_layer.objects.active = q; cur = sum(len(p.vertices) - 2 for p in q.data.polygons)
        m = q.modifiers.new('w', 'WELD'); m.merge_threshold = float(ext.max()) * 1e-4; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, t / cur); m.use_collapse_triangulate = True
        for x in list(q.modifiers): bpy.ops.object.modifier_apply(modifier=x.name)
        d = q.data; d.calc_loop_triangles(); p, n = arr(d); tri = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('vertices', tri)
        if bvh is None: bvh = BVHTree.FromPolygons([Vector(v) for v in p], [list(a) for a in tri.reshape(-1, 3)]); diag = float(np.linalg.norm(ext))
        col, nn, ao = np.empty_like(p), np.empty_like(p), np.empty(len(p), np.float32)
        for i, v in enumerate(p):
            hit = kd.find_n(v, 10); ks = [idx[h[1]] for h in hit]; a = N[ks].mean(0) * .75 + n[i] * .25; a /= np.linalg.norm(a) + 1e-9; nn[i] = a; col[i] = VC[ks].mean(0)
            z = Vector(a); x = z.orthogonal().normalized(); y = z.cross(x); org = Vector(v) + z * diag * .006; h = 0
            for dd in DIRS:
                w = x * dd.x + y * dd.y + z * dd.z
                if (bvh.ray_cast(org, w, diag * .35)[0] is not None): h += 1 - .0
            ao[i] = 1 - h / len(DIRS)
        gp = game(p) * sc; gn = np.stack([nn[:, 0], nn[:, 2], -nn[:, 1]], 1) / sc; R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); gp = gp @ R.T; gn = gn @ R.T; gn /= np.linalg.norm(gn, axis=1, keepdims=True)
        out.append((gp, gn, col, ao, tri.reshape(-1, 3)))
    m = out[0][2].mean(0); out = [(a, b, np.clip(.5 * (.35 * c_ / m + .65 * (c_.mean(1, keepdims=True) / m.mean())), 0, 1), d, e) for a, b, c_, d, e in out]; print(asset, name, [len(x[4]) for x in out], [len(x[0]) for x in out], flush=True); return out
BIG, MID, SML, CRAG = (3200, 900, 200), (2000, 560, 130), (1100, 300, 80), (5200, 1500, 340)
J = { # name: (asset, mesh, half x, height, half z, tris, sink, yaw)
 'b0': ('boulder_01', None, (1.35, 2.3, 1.75), BIG, .1, .5), 'b1': ('namaqualand_boulder_03', None, (1.5, 2.55, 1.6), BIG, .1, 0), 'b2': ('namaqualand_boulder_04', None, (1.95, 1.75, 1.6), BIG, .12, 1),
 'r0': ('rock_07', None, (.42, .56, .55), SML, .08, .4), 'r1': ('namaqualand_boulder_06', None, (.36, .62, .5), SML, .12, 1.2), 'r2': ('namaqualand_stones_01', 'namaqualand_stones_01_b', (.66, .5, .46), SML, .08, 0),
 's0': ('rock_moss_set_02', 'rock_moss_set_02_rock11', (1.2, 1.55, 1.05), MID, .1, 0), 's1': ('rock_moss_set_02', 'rock_moss_set_02_rock13', (1.25, 1.35, .95), MID, .1, 0), 's2': ('rock_moss_set_02', 'rock_moss_set_02_rock07', (.9, .8, .7), SML, .1, 0), 's3': ('rock_moss_set_02', 'rock_moss_set_02_rock12', (.7, .62, .62), SML, .1, 0),
 'm0': ('rock_moss_set_01', 'rock_moss_set_01_rock04', (1.15, 1.5, 1.1), MID, .12, 0), 'm1': ('rock_moss_set_01', 'rock_moss_set_01_rock05', (.95, 1.3, 1.35), MID, .12, 0),
 'c0': ('namaqualand_boulder_04', None, (3.1, 8.0, 2.7), CRAG, .05, 0), 'c1': ('rock_moss_set_01', 'rock_moss_set_01_rock02', (2.6, 6.4, 2.9), CRAG, .05, 0), 'c2': ('rock_moss_set_01', 'rock_moss_set_01_rock01', (1.7, 3.6, 2.0), BIG, .05, 0), 'c3': ('namaqualand_boulder_03', None, (1.8, 2.9, 1.9), BIG, .06, 0)}
head, body = {}, bytearray()
def put(b):
    while len(body) % 4: body.append(0)
    at = len(body); body.extend(b); return at
for k, a in J.items():
    L = bake(a[0], a[1], a[2], a[3], a[4], a[5]); S = float(max(np.abs(x[0]).max() for x in L)) * 1.0001; H = []
    for p, n, c, ao, t in L:
        v = len(p); P16 = np.zeros((v, 4), np.int16); P16[:, :3] = np.round(p / S * 32767); N8 = np.zeros((v, 4), np.int8); N8[:, :3] = np.round(n * 127); C8 = np.zeros((v, 4), np.uint8); C8[:, :3] = np.round(c * 255); C8[:, 3] = np.round(np.clip(ao, 0, 1) * 255)
        H.append([v, len(t) * 3, put(P16.tobytes()), put(N8.tobytes()), put(C8.tobytes()), put(t.astype(np.uint16).tobytes())])
    head[k] = {'s': S, 'l': H, 'src': a[1] or a[0]}
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(OUT, 'wb').write(struct.pack('<I', len(h)) + h + bytes(body)); print(os.path.getsize(OUT))
