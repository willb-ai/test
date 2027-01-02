extends Node3D
## A single-handed side sword. The grip is the origin, the point is +Z, 1 m.
static var _steel: StandardMaterial3D
static var _gold: StandardMaterial3D
static var _hide: StandardMaterial3D

func _finish(dye: String, metal: float) -> StandardMaterial3D:
	var paint := StandardMaterial3D.new()
	paint.albedo_color = Color(dye)
	paint.metallic = metal
	paint.roughness = .65 - metal*.45
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	return paint

func _init():
	if not _steel:
		_steel = _finish("ede9df",.56)
		_gold = _finish("d8ac5e",.65)
		_hide = _finish("491d12",.02)
	var blade := SurfaceTool.new()
	blade.begin(Mesh.PRIMITIVE_TRIANGLES)
	for side in [-1.,1.]:
		for edge in [-1.,1.]:
			var root := Vector3(0,.008*side,.082)
			var ricasso := Vector3(.023*edge,0,.082)
			var tip := Vector3(0,0,1.)
			var near_tip := Vector3(.011*edge,0,.889)
			var bevel := Vector3(0,.004*side,.889)
			for v in [root,ricasso,near_tip,root,near_tip,bevel,bevel,near_tip,tip]:
				blade.set_normal(Vector3(.32*edge,side,.032).normalized())
				blade.add_vertex(v)
	var mesh := MeshInstance3D.new()
	mesh.mesh = blade.commit()
	mesh.material_override = _steel
	add_child(mesh)
	_rod(Vector3.ZERO,.19,.014,.014,_hide)
	var quillons := _rod(Vector3(0,0,.085),.257,.01,.01,_gold)
	quillons.rotation.y = PI/2.
	_rod(Vector3(0,0,-.103),.048,.027,.016,_gold)
	_rod(Vector3(0,0,.076),.023,.029,.024,_gold)
	for s in [-1.,1.]:
		_rod(Vector3(.125*s,0,.085),.032,.012,.017,_gold)

func _rod(p: Vector3,length: float,r: float,end: float,paint: Material) -> MeshInstance3D:
	var geo := CylinderMesh.new()
	geo.height = length
	geo.top_radius = end
	geo.bottom_radius = r
	geo.radial_segments = 10
	var node := MeshInstance3D.new()
	node.mesh = geo
	node.material_override = paint
	node.position = p
	node.rotation.x = PI/2.
	add_child(node)
	return node
