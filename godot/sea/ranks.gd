extends MultiMeshInstance3D
## Soldiers viewed in mass. One shared mesh with per-instance colour,
## stance and height. Use the full actors along the front row.
var mesh_tool := SurfaceTool.new()
var placements: Array[Transform3D] = []
var tints: Array[Color] = []
const SKIN := Color("996143")
const HAIR := Color("30242a")
const WOOL := Color("bda789")
const TRIM := Color("7f2f23")
const GOLD := Color("cea968")
const BLACK := Color("251e26")

func soldier(foot: Vector3, yaw: float, scale_factor := 1., tint := Color.WHITE):
	var b := Basis(Vector3.UP,yaw).scaled(Vector3.ONE*scale_factor)
	placements.append(Transform3D(b,foot))
	tints.append(tint)

func finish():
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.vertex_color_is_srgb = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	material.roughness = .81
	material_override = material
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_colors = true
	batch.mesh = _guard()
	batch.instance_count = placements.size()
	for i in placements.size():
		batch.set_instance_transform(i,placements[i])
		batch.set_instance_color(i,tints[i])
	multimesh = batch
	placements.clear()
	tints.clear()

func _quad(a: Vector3,b: Vector3,c: Vector3,d: Vector3,color: Color):
	mesh_tool.set_color(color)
	mesh_tool.set_normal((c-a).cross(b-a).normalized())
	for p in [a,b,c,a,c,d]:
		mesh_tool.add_vertex(p)

# Elliptical bands. Checker facing and a folded woven hem on the tunic.
func _band(p: Vector3,h: float,r: Vector2,end: Vector2,tone: Color,n := 6,other := Color.TRANSPARENT):
	for i in n:
		var a := (i+.5)*TAU/n
		var b := a+TAU/n
		var ca := Vector3(cos(a),0,sin(a))
		var cb := Vector3(cos(b),0,sin(b))
		var low := Vector3(r.x,0,r.y)
		var high := Vector3(end.x,0,end.y)
		var t := p+Vector3.UP*h
		var col := tone if other.a==0. or i%2==0 else other
		_quad(p+ca*low,p+cb*low,t+cb*high,t+ca*high,col)

func _guard():
	mesh_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var half_leg := Vector2(.065,.073)
	for s in [-1.,1.]:
		var v := Vector3(.107*s,0,.036*s)
		_band(v,.093,Vector2(.089,.174),Vector2(.084,.119),BLACK,4)
		_band(v+Vector3.UP*.07,.66,half_leg*.88,half_leg*1.3,SKIN,5)
		_band(v+Vector3.UP*.42,.13,half_leg*1.26,half_leg*1.25,BLACK,5)
		var hand := Vector3(.262*s,.76,.06)
		_band(hand,.56,Vector2(.052,.052),Vector2(.084,.074),SKIN,5)
		_band(hand+Vector3.UP*.16,.077,Vector2(.071,.068),Vector2(.069,.065),GOLD,5)
	var hem := Vector2(.264,.177)
	var middle := Vector2(.181,.134)
	var chest := Vector2(.233,.143)
	_band(Vector3.UP*.605,.064,hem,hem,TRIM,8)
	_band(Vector3.UP*.669,.27,hem,middle,BLACK,8,WOOL)
	_band(Vector3.UP*.93,.128,middle*1.11,middle*1.1,TRIM,8)
	_band(Vector3.UP*1.058,.132,middle,chest,WOOL,8,BLACK)
	_band(Vector3.UP*1.19,.163,chest,chest*1.15,BLACK,8,WOOL)
	_band(Vector3.UP*1.35,.09,chest*1.15,Vector2(.071,.08),TRIM,8)
	var head := Vector2(.108,.13)
	_band(Vector3.UP*1.42,.196,head*.72,head,SKIN,7)
	_band(Vector3(0,1.40,-.048),.228,head,head*1.16,HAIR,7)
	_band(Vector3.UP*1.596,.052,head*1.26,head*1.3,TRIM,8)
	_band(Vector3.UP*1.648,.077,head*1.32,head*.74,HAIR,8)
	_band(Vector3.UP*1.725,.031,head*.74,head*.03,HAIR,8)
	var spear := Vector3(-.262,0,.1)
	_band(spear,3.13,Vector2.ONE*.025,Vector2.ONE*.022,Color("65412e"),4)
	_band(spear+Vector3.UP*3.04,.116,Vector2.ONE*.034,Vector2.ONE*.055,TRIM,4)
	_band(spear+Vector3.UP*3.156,.24,Vector2.ONE*.056,Vector2.ONE*.004,GOLD,4)
	# Feather knot on the spear.
	var r := spear+Vector3.UP*3.06
	_quad(r,r+Vector3(-.188,-.236,.028),r+Vector3(-.13,-.31,.031),r+Vector3(.0,-.064,.0),TRIM)
	mesh_tool.index()
	return mesh_tool.commit()
