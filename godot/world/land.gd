extends Node3D
## One metre samples shared between the collision shape, terrain mesh and actors.
## Mesh packs are baked from the existing CC0 scans and botanical geometry.
const MODELS := preload("res://world/island_models.res")
const HEARTH := preload("res://world/hearth.gd")
const ATLAS := preload("res://world/tex/flora.webp")
const ROCK := preload("res://world/tex/granite_c.webp")
const WOOD := preload("res://world/tex/wood_c.webp")
const LEAVES := preload("res://world/leaves.gdshader")
const RELIEF := preload("res://world/relief.gdshader")
var stone_body := StaticBody3D.new()
var rng := RandomNumberGenerator.new()
var noise := FastNoiseLite.new()
var heights := PackedFloat32Array()
var pots: Array[Node3D] = []
var _instances := {}
var _materials := {}
var _origin: Vector2i
var _width: int
var _depth: int

func begin_land(seed_id: int):
	stone_body.collision_layer = 1
	stone_body.collision_mask = 1
	add_child(stone_body)
	rng.seed = seed_id
	noise.seed = seed_id
	noise.fractal_octaves = 4
	noise.frequency = 1.
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	for style in ["leaves","stone","camp"]:
		var mat := ShaderMaterial.new()
		mat.shader = LEAVES if style == "leaves" else RELIEF
		if style == "leaves": mat.set_shader_parameter("atlas", ATLAS)
		else:
			mat.set_shader_parameter("geology", style == "stone")
			mat.set_shader_parameter("stone", ROCK)
			mat.set_shader_parameter("wood", WOOD)
		_materials[style] = mat

func ground(x: float,z: float) -> float:
	var sx := clampf(x-_origin.x,0.,_width-1.0001)
	var sz := clampf(z-_origin.y,0.,_depth-1.0001)
	var at := int(sz)*_width+int(sx)
	var fx := sx-int(sx)
	var fz := sz-int(sz)
	if fx+fz<1.:
		return heights[at]*(1.-fx-fz)+heights[at+1]*fx+heights[at+_width]*fz
	return heights[at+1+_width]*(fx+fz-1.)+heights[at+1]*(1.-fz)+heights[at+_width]*(1.-fx)

func field(rect: Rect2i, sample: Callable, material: Material):
	_origin = rect.position
	_width = rect.size.x+1
	_depth = rect.size.y+1
	var count := _width*_depth
	heights.resize(count)
	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var indices := PackedInt32Array()
	vertices.resize(count)
	normals.resize(count)
	colors.resize(count)
	for j in _depth:
		for i in _width:
			var id := j*_width+i
			var x := i + _origin.x
			var z := j + _origin.y
			# Height, then three channels of texture blend weights.
			var data: Vector4 = sample.call(float(x),float(z))
			heights[id] = data.x
			vertices[id] = Vector3(x,data.x,z)
			colors[id] = Color(data.y,data.z,data.w)
			if i < _width-1 and j < _depth-1:
				indices.push_back(id)
				indices.push_back(id+1)
				indices.push_back(id+_width)
				indices.push_back(id+1)
				indices.push_back(id+1+_width)
				indices.push_back(id+_width)
	for j in _depth:
		for i in _width:
			var id := j*_width+i
			var dx := heights[id-mini(i,1)]-heights[id+mini(1,_width-i-1)]
			var dz := heights[id-mini(j,1)*_width]-heights[id+mini(1,_depth-j-1)*_width]
			normals[id] = Vector3(dx,2,dz).normalized()
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = indices
	var terrain := MeshInstance3D.new()
	terrain.mesh = ArrayMesh.new()
	terrain.mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
	terrain.material_override = material
	add_child(terrain)
	var shape := HeightMapShape3D.new()
	shape.map_width = _width
	shape.map_depth = _depth
	shape.map_data = heights
	solid(shape,Vector3(rect.get_center().x,0,rect.get_center().y))

func solid(shape: Shape3D, point: Vector3, yaw := 0.):
	var col := CollisionShape3D.new()
	col.shape = shape
	col.transform = Transform3D(Basis(Vector3.UP,yaw),point)
	stone_body.add_child(col)

func post(where: Vector3, r: float, height: float):
	var c := CylinderShape3D.new()
	c.radius = r
	c.height = height+.4
	solid(c,where+Vector3.UP*(height*.5-.2))

func block(where: Vector3, size: Vector3, yaw := 0.):
	var c := BoxShape3D.new()
	c.size = size + Vector3.UP*.3
	solid(c,where+Vector3.UP*(size.y*.5-.15),yaw)

func place(model: String,x: float,z: float,yaw := 0., size := 1., bury := 0.) -> Vector3:
	var at := Vector3(x,ground(x,z)-bury,z)
	if not _instances.has(model): _instances[model] = []
	_instances[model].append(Transform3D(Basis(Vector3.UP,yaw).scaled(Vector3.ONE*size),at))
	return at

func vegetation():
	for key in _instances:
		var mesh: ArrayMesh = MODELS.get_meta(key)
		var casts: bool = not (key.contains("_far") or key.begins_with("ichu") or key.begins_with("fern"))
		_scatter(key,mesh,_instances[key],_materials[mesh.get_meta("style")],casts)
	_instances.clear()

# A MultiMesh uses one visibility box for the whole batch. Split the
# heavy, scattered species once at load time. Same mesh and transforms, no
# distance tests or streaming. Compact groups stay together in a single draw.
func _scatter(label: String,mesh: ArrayMesh,placements: Array,mat: Material,casts: bool,depth := 0):
	var n := placements.size()
	if n==0:return
	var triangles := n*mesh.surface_get_array_index_len(0)/3.
	# Thresholds limit extra draw calls on the open ridge while culling the
	# larger rock outcrops and grass patches on the way up.
	if depth<5 and n>8 and triangles>43000:
		var span := AABB(placements[0].origin,Vector3.ZERO)
		for t in placements:span=span.expand(t.origin)
		var axis := Vector3.AXIS_X if span.size.x>span.size.z else Vector3.AXIS_Z
		if span.size[axis]>(14. if triangles>75000 else 28.):
			var middle := span.get_center()[axis]
			var lower := []
			var upper := []
			for t in placements:
				if t.origin[axis]<middle:lower.append(t)
				else:upper.append(t)
			_scatter(label+"_a",mesh,lower,mat,casts,depth+1)
			_scatter(label+"_b",mesh,upper,mat,casts,depth+1)
			return
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.mesh = mesh
	batch.instance_count = n
	for i in n:batch.set_instance_transform(i,placements[i])
	var obj := MultiMeshInstance3D.new()
	obj.name = label
	obj.multimesh = batch
	obj.material_override = mat
	# Conservative wind allowance around the entire transformed mesh bounds.
	obj.extra_cull_margin = 2. if mesh.get_meta("style","")=="leaves" else .5
	if not casts:obj.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(obj)

func bonfire(x: float,z: float,r: float,kettle := false):
	var p := place("kettle" if kettle else "fire",x,z,0.,r)
	post(p,.54*r,.84*r)
	var f := HEARTH.new()
	add_child(f)
	f.position = p
	f.light(r, rng.randi())
	pots.push_back(f)

func heat(body: CharacterBody3D, dt: float) -> bool:
	var touched := false
	for pot in pots:
		if pot.repel(body,dt): touched = true
	return touched

func rand(a: float,b: float) -> float:
	return rng.randf_range(a,b)

## Broken mountain profiles in several receding planes. Real triangulated
## relief catches the same glancing light as the landscape in the foreground.
func ridge(center: Vector2, yaw: float, span: float, depth: float, peak: float, seed_id: int, notch := false):
	var relief := FastNoiseLite.new()
	relief.seed = seed_id
	relief.fractal_type = FastNoiseLite.FRACTAL_RIDGED
	relief.fractal_octaves = 5
	relief.fractal_gain = .47
	relief.frequency = 3.1/span
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	const U := 156
	const V := 36
	for j in V+1:
		for i in U+1:
			var a := float(i)/U*2.-1.
			var b := float(j)/V*2.-1.
			var p := Vector2(a*span,b*depth).rotated(-yaw)+center
			var mass := maxf(0.,1.-a*a-b*b)
			var n := relief.get_noise_2d(p.x,p.y)
			var h := pow(mass,.86)*peak*(.85+.41*n+.23*sin(a*9.7+seed_id))
			if notch:
				var u := absf(p.y-p.x*.575-53.)
				h = minf(h,peak*(.24+.07*n)+peak*smoothstep(26.,145.,u))
			st.set_color(Color("#382831").lerp(Color("#725246"),clampf(h/peak,0.,1.)))
			st.add_vertex(Vector3(p.x,h-6.,p.y))
			if i<U and j<V:
				var id := j*(U+1)+i
				for index in [id,id+1,id+U+1,id+1,id+U+2,id+U+1]:
					st.add_index(index)
	st.generate_normals()
	var backdrop := MeshInstance3D.new()
	backdrop.mesh = st.commit()
	backdrop.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat := ShaderMaterial.new()
	mat.shader=preload("res://world/cordillera.gdshader")
	mat.set_shader_parameter("rock",preload("res://world/tex/cliff_c.webp"))
	if peak>=110. and seed_id in [810,812,698,866,214,97,218]:
		mat.set_shader_parameter("frost_line",118. if peak<200. else 161.)
	backdrop.material_override = mat
	add_child(backdrop)

## MultiMesh clumps of actual tapered blades, rather than vertical billboards.
func blade_field(placements: Array[Transform3D]):
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# A loose spray of curved needles. Use an independent seed so changing
	# the leaf count never relocates rocks, trees or collision.
	var spray:=RandomNumberGenerator.new()
	spray.seed=313
	for i in 31:
		var a := i * 2.39996
		var radial := Vector3(sin(a),0,cos(a))
		var root := radial * spray.randf_range(.02,.32)
		var h:=spray.randf_range(.31,.81)
		var tilt:=radial*(.07+root.length()*.99)
		var w := radial.rotated(Vector3.UP,spray.randf_range(.3,2.84))*spray.randf_range(.008,.023)
		var tone := spray.randf_range(-.5,.5)
		for j in 4:
			var f:=j/3.
			var center:=root+Vector3.UP*h*(f+.17*sin(f*PI))+tilt*f*f
			st.set_normal((Vector3.UP+radial*(1.42-f)).normalized())
			for side in [-1.,1.]:
				st.set_uv(Vector2(tone,f))
				st.add_vertex(center+w*float(side)*(1.-f*f*.98))
			if j<3:
				for k in [0,1,2,1,3,2]:st.add_index(i*8+j*2+k)
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://world/field.gdshader")
	_scatter("Blades",st.commit(),placements,mat,false)

func tuft(x: float,z: float,s: float) -> Transform3D:
	return Transform3D(Basis(Vector3.UP,rand(-PI,PI)).scaled(Vector3.ONE*s),Vector3(x,ground(x,z)-.06,z))
