extends MultiMeshInstance3D
## A company shares one painted model and one marching clock. Space the
## batches along the valley so the GPU can cull ranks behind the rider.
const PAINT = preload("res://sea/company.gdshader")
static var guard_mesh: ArrayMesh
var mesh_tool := SurfaceTool.new()
var placements: Array[Transform3D] = []
var tints: Array[Color] = []
var _cloth: ShaderMaterial
var _last := Vector3.ZERO
var _direction := Vector2.ZERO
var _distance := 0.
var _moving := 0.
var _started := false
const SKIN := Color("945d47")
const HAIR := Color("30242a")
const WOOL := Color("ccbca3")
const TRIM := Color("982f23")
const GOLD := Color("edb451")
const BLACK := Color("251e26")
const SHAFT := Color("66412b")

func soldier(foot:Vector3,yaw:float,scale_factor:=1.,tint:=Color.WHITE):
	var id := placements.size()
	var broad := .97+.087*sin(id*23.13)
	var b := Basis(Vector3.UP,yaw+.042*cos(id*13.12))
	placements.append(Transform3D(b.scaled_local(Vector3(broad,1.,1.)*scale_factor),foot))
	tints.append(tint)

func finish():
	_cloth = ShaderMaterial.new()
	_cloth.shader = PAINT
	_cloth.set_shader_parameter("portrait",load("res://characters/guard_b_col.webp"))
	if not guard_mesh: guard_mesh = _guard()
	var tiles := {}
	for i in placements.size():
		var foot := placements[i].origin
		var cell := Vector2i(floori(foot.x/23.),floori(foot.z/18.)) if placements.size()>400 else Vector2i.ZERO
		if not tiles.has(cell): tiles[cell] = []
		tiles[cell].append(i)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1532
	for ids in tiles.values():
		var group := self as MultiMeshInstance3D
		if multimesh:
			group = MultiMeshInstance3D.new()
			add_child(group)
		var batch := MultiMesh.new()
		batch.transform_format = MultiMesh.TRANSFORM_3D
		batch.use_colors = true
		batch.use_custom_data = true
		batch.mesh = guard_mesh
		batch.instance_count = ids.size()
		for j in ids.size():
			var i:int = ids[j]
			batch.set_instance_transform(j,placements[i])
			batch.set_instance_color(j,tints[i])
			batch.set_instance_custom_data(j,Color(rng.randf(),rng.randf(),rng.randf(),rng.randf()))
		group.multimesh = batch
		group.extra_cull_margin = .72
		group.material_override = _cloth
	placements.clear()
	tints.clear()

func _process(delta:float):
	if not _cloth: return
	if not _started:
		_started = true
		_last = position
	var change := position-_last
	_last = position
	var travel := Vector2(change.x,change.z)
	var length := travel.length()
	var walking := length>.00001 and length<1.35
	if not walking and _moving==0.: return
	if walking:
		_distance += length
		_direction = travel/length
		_cloth.set_shader_parameter("travel",_direction)
		_cloth.set_shader_parameter("odometer",_distance)
	_moving = move_toward(_moving,1. if walking else 0.,delta*5.4)
	_cloth.set_shader_parameter("march",_moving)

# UV encodes the rigid part number and the woven area. Only one shared
# mesh is built, even when companies approach the square from both sides.
func _band(base:Vector3,end:Vector3,r:Vector2,t:Vector2,col:Color,
		part:=0,n:=7,fabric:=0):
	mesh_tool.set_color(col)
	mesh_tool.set_uv(Vector2(part,fabric))
	var slope := (r-t)/maxf(.01,absf(end.y-base.y))
	for i in n:
		var a := (i+.5)*TAU/n
		var b := a+TAU/n
		var p := Vector3(cos(a),0,sin(a))
		var q := Vector3(cos(b),0,sin(b))
		var low := Vector3(r.x,0,r.y)
		var high := Vector3(t.x,0,t.y)
		var l := Vector3(p.x,slope.dot(Vector2(p.x*p.x,p.z*p.z)),p.z).normalized()
		var h := Vector3(q.x,slope.dot(Vector2(q.x*q.x,q.z*q.z)),q.z).normalized()
		mesh_tool.set_normal(l)
		mesh_tool.add_vertex(base+p*low)
		mesh_tool.set_normal(h)
		mesh_tool.add_vertex(base+q*low)
		mesh_tool.add_vertex(end+q*high)
		mesh_tool.set_normal(l)
		mesh_tool.add_vertex(base+p*low)
		mesh_tool.set_normal(h)
		mesh_tool.add_vertex(end+q*high)
		mesh_tool.set_normal(l)
		mesh_tool.add_vertex(end+p*high)

func _panel(a:Vector3,b:Vector3,c:Vector3,d:Vector3,col:Color,part:int,fabric:=0):
	mesh_tool.set_color(col)
	mesh_tool.set_uv(Vector2(part,fabric))
	mesh_tool.set_normal((c-a).cross(b-a).normalized())
	for p in [a,b,c,a,c,d]: mesh_tool.add_vertex(p)

func _guard() -> ArrayMesh:
	mesh_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var up := Vector3.UP
	for sign_x in [-1.,1.]:
		var leg := 1 if sign_x<0. else 2
		var ankle := Vector3(.114*sign_x,0.,.055*sign_x)
		var knee := Vector3(.103*sign_x,.455,.024)
		var toes := ankle+Vector3.BACK*.048
		_band(toes,toes+up*.045,Vector2(.074,.145),Vector2(.071,.14),BLACK,leg,6)
		_band(toes+up*.044,ankle+up*.112,Vector2(.069,.139),Vector2(.046,.06),SKIN,leg,6)
		_band(ankle+up*.082,ankle+up*.145,Vector2(.058,.071),Vector2(.056,.063),BLACK,leg,6)
		_band(ankle+up*.122,knee-up*.14,Vector2(.048,.05),Vector2(.07,.078),SKIN,leg,6)
		_band(knee-up*.14,knee,Vector2(.07,.078),Vector2(.058,.068),SKIN,leg,6)
		_band(knee,knee+up*.222,Vector2(.064,.077),Vector2(.066,.074),SKIN,leg,6)
		_band(knee-up*.057,knee-up*.02,Vector2(.069,.076),Vector2(.068,.08),HAIR,leg,6)
		var arm := leg+2
		var shoulder := Vector3(sign_x*.177,1.411,.0)
		var elbow := Vector3(sign_x*.249,1.07,-.016)
		var hand := Vector3(sign_x*.284,1.191,.192) if sign_x<0. else Vector3(.248,.853,.12)
		_band(elbow,shoulder,Vector2(.055,.059),Vector2(.073,.082),SKIN,arm)
		_band(shoulder-up*.146,shoulder,Vector2(.074,.087),Vector2(.069,.092),WOOL,arm,7,2)
		_band(elbow,hand,Vector2(.052,.056),Vector2(.037,.041),SKIN,arm)
		_band(elbow-up*.042,elbow+up*.018,Vector2(.035,.046),Vector2(.057,.064),SKIN,arm,6)
		_band(shoulder,shoulder+up*.034,Vector2(.071,.092),Vector2(.031,.035),BLACK,arm,6)
		var cuff := elbow.lerp(hand,.66)
		_band(cuff-up*.023,cuff+up*.02,Vector2(.052,.058),Vector2(.052,.055),GOLD,arm,7,3)
		_band(hand-up*.066,hand+up*.051,Vector2(.044,.053),Vector2(.041,.043),SKIN,arm,7)
	var hem := Vector2(.208,.156)
	var middle := Vector2(.169,.124)
	var chest := Vector2(.206,.136)
	_band(up*.59,up*.65,hem,hem,TRIM,0,12,2)
	_band(up*.65,up*.985,hem,middle,WOOL,0,12,1)
	_band(up*.98,up*1.04,middle*1.06,middle*1.04,TRIM,0,12,2)
	_band(up*1.038,up*1.34,middle,chest,WOOL,0,12,1)
	_band(up*1.34,up*1.404,chest,Vector2(.195,.122),TRIM,0,12,2)
	_band(up*1.404,up*1.46,Vector2(.195,.122),Vector2(.073,.074),BLACK,0,12)
	_band(up*1.44,up*1.537,Vector2(.072,.069),Vector2(.059,.062),SKIN,0)
	# Keep the same face and headdress as the actors in the front file.
	var source := preload("res://sea/rank_head.res").surface_get_arrays(0)
	mesh_tool.set_color(Color.WHITE)
	for i in source[Mesh.ARRAY_INDEX]:
		mesh_tool.set_uv(Vector2(16.,16.)+source[Mesh.ARRAY_TEX_UV][i])
		mesh_tool.set_normal(source[Mesh.ARRAY_NORMAL][i])
		mesh_tool.add_vertex(source[Mesh.ARRAY_VERTEX][i])
	_panel(up*1.73,Vector3(-.031,1.84,-.055),Vector3(-.012,1.94,-.15),Vector3(.023,1.84,-.069),WOOL,8)
	var shaft := Vector3(-.284,0.,.192)
	_band(shaft,shaft+up*2.77,Vector2.ONE*.02,Vector2.ONE*.016,SHAFT,6,5)
	_band(shaft+up*2.705,shaft+up*2.82,Vector2.ONE*.031,Vector2.ONE*.04,TRIM,6,5,2)
	_band(shaft+up*2.819,shaft+up*3.08,Vector2(.059,.03),Vector2.ONE*.003,GOLD,6,5,3)
	var r := shaft+up*2.76
	_panel(r,r+Vector3(-.16,-.128,.03),r+Vector3(-.237,-.233,.044),r-up*.059,TRIM,7,2)
	# Small carried shield on the free forearm.
	var shield := Vector3(.279,.971,.196)
	for side in [-1.,1.]:
		var u:Vector3 = shield+Vector3.RIGHT*side*.135
		var v := shield+Vector3.BACK*.047
		_panel(u-up*.141,u+up*.171,v+up*.194,v-up*.163,BLACK,9)
		_panel(u-up*.128+Vector3.BACK*.003,u+up*.132+Vector3.BACK*.003,v+up*.154,v-up*.149,TRIM,9,2)
		_panel(u+up*.046+Vector3.BACK*.012,u+up*.082+Vector3.BACK*.012,v-up*.033+Vector3.BACK*.012,v-up*.078+Vector3.BACK*.012,GOLD,9,3)
	mesh_tool.index()
	return mesh_tool.commit()
