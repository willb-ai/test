"""Bakes the CC0 Poly Haven scans used by world/arenas*.js into one small GLB.
   python arena_rocks.py <dir with <asset>/<asset>.gltf (1k)> <out.glb>"""
import bpy, sys, os
from mathutils import Vector
src, out = sys.argv[-2], sys.argv[-1]
T = {'boulder_01': (2600, 1024), 'mountainside': (6000, 1024), 'namaqualand_boulder_02': (3000, 1024), 'namaqualand_boulder_03': (1500, 512), 'namaqualand_cliff_02': (6000, 1024),
     'rock_07': (700, 512), 'dead_tree_trunk_02': (2200, 512), 'dry_branches_medium_01': (1800, 512), 'namaqualand_rocks_01': (900, 512)}
bpy.ops.wm.read_factory_settings(use_empty=True)
keep = []
for name, (tris, res) in T.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, name, name + '.gltf'))
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    emp = [o.name for o in new if o.type == 'EMPTY']; bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    for e in emp: bpy.data.objects.remove(bpy.data.objects[e])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.object.mode_set(mode='OBJECT')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / n); bpy.ops.object.modifier_apply(modifier='d')
    vs = [v.co for v in o.data.vertices]; lo = Vector([min(v[i] for v in vs) for i in range(3)]); hi = Vector([max(v[i] for v in vs) for i in range(3)])
    c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for v in o.data.vertices: v.co -= c
    for p in o.data.polygons: p.use_smooth = True
    print('ASSET', name, n, '->', sum(len(p.vertices) - 2 for p in o.data.polygons), [round(x, 2) for x in hi - lo])
    for m in o.data.materials:
        nt = m.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
        for s in ('Roughness', 'Metallic'):
            for l in list(b.inputs[s].links): nt.links.remove(l)
        b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .85
        for x in nt.nodes:
            if x.type == 'TEX_IMAGE' and x.image and x.image.size[0] > res: x.image.scale(res, res)
    keep.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=72, export_tangents=False, export_animations=False, export_yup=True)
