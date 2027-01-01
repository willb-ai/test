"""quick Cycles look at raw meshes: from preview import shot; shot([(V, F, color, rough, metal)], out, cams=[((x,y,z),(tx,ty,tz),fov)], res=(w,h))"""
import bpy, math, numpy as np
from mathutils import Vector
def mesh(name, V, F, N=None, smooth=True):
    """Y-up game space -> Blender Z-up"""
    me = bpy.data.meshes.new(name); W = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); me.from_pydata(W.tolist(), [], np.asarray(F).tolist()); me.validate(); 
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def shot(items, out, cams, res=(500, 700), samples=12, sun=3.0):
    reset(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3; sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .38, .45, 1); sc.world = w
    for i, it in enumerate(items):
        V, F, c, r, m = (list(it) + [(.6, .45, .36), .5, 0])[:5] if len(it) < 5 else it[:5]; o = mesh('m%d' % i, V, F); mt = bpy.data.materials.new('m'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; o.data.materials.append(mt)
    for d, e, c in (((1, -1.2, 1.1), sun, (1, .93, .84)), ((-1, .9, .5), sun * .7, (.7, .8, 1))):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .1; lo = bpy.data.objects.new('s', l); lo.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(lo)
    ims = []
    for i, (p, t, fov) in enumerate(cams):
        cd = bpy.data.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(fov); co = bpy.data.objects.new('c', cd); a, b = Vector((p[0], -p[2], p[1])), Vector((t[0], -t[2], t[1])); co.location = a; co.rotation_euler = (a - b).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co; f = f'{out}.{i}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); ims.append(f)
    from PIL import Image
    im = [Image.open(f).convert('RGB') for f in ims]; W = Image.new('RGB', (sum(i.width for i in im), max(i.height for i in im))); x = 0
    for i in im: W.paste(i, (x, 0)); x += i.width
    W.save(out); import os; [os.remove(f) for f in ims]
