extends Node3D
## Cast bronze field piece. The origin is on the ground below the axle.
## Only the carriage moves on recoil, so the flash may use to_global(MUZZLE).
const MUZZLE := Vector3(0.,.93,1.38)
const RADIUS := .505
const PAINT := preload("res://characters/regalia.gdshader")
const OAK := Color("81482a")
const END_GRAIN := Color("b47740")
const IRON := Color("3c3440")
const BRONZE := Color("986637")
const EDGE := Color("d7a558")
const GOLD := Color("ffcb75")
const SHADE := Color("291824")

# All the paint is baked into vertex colours. Three draw calls for the gun,
# including both turning wheels, one for the breviary.
class Relief:
	var surface := SurfaceTool.new()
	func _init():
		surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	func vertex(p:Vector3, n:Vector3, colour:Color):
		surface.set_color(colour.srgb_to_linear())
		surface.set_normal(n)
		surface.add_vertex(p)

	func box(at:Vector3, size:Vector3, dye:Color, frame:=Basis.IDENTITY):
		var axes := [frame.x,frame.y,frame.z]
		for i in 3:
			var j := (i+1)%3
			var k := (i+2)%3
			var u:Vector3 = axes[j]*size[j]*.5
			var v:Vector3 = axes[k]*size[k]*.5
			for s in [-1.,1.]:
				var n:Vector3 = axes[i]*s
				var c := at+n*size[i]*.5
				var d:Vector3 = v*s
				for offset in [-u-d,-u+d,u-d,u-d,-u+d,u+d]:
					vertex(c+offset,n,dye)

	# Turn a profile of (radius, axial position) around local Z.
	func lathe(at:Vector3, outline:Array, dye:Color, frame:=Basis.IDENTITY, sides:=24):
		for i in sides:
			var a := i*TAU/sides
			var b := (i+1)*TAU/sides
			var left := frame.x*cos(a)+frame.y*sin(a)
			var right := frame.x*cos(b)+frame.y*sin(b)
			for j in outline.size()-1:
				var start:Vector2 = outline[j]
				var end:Vector2 = outline[j+1]
				var d := (end-start).normalized()
				var n0 := left*d.y-frame.z*d.x
				var n1 := right*d.y-frame.z*d.x
				var p00 := at+left*start.x+frame.z*start.y
				var p01 := at+left*end.x+frame.z*end.y
				var p10 := at+right*start.x+frame.z*start.y
				var p11 := at+right*end.x+frame.z*end.y
				if start.x>0.:
					vertex(p00,n0,dye)
					vertex(p01,n0,dye)
					vertex(p10,n1,dye)
				if end.x>0.:
					vertex(p10,n1,dye)
					vertex(p01,n0,dye)
					vertex(p11,n1,dye)

	func mesh(metal:float) -> ArrayMesh:
		var mat := ShaderMaterial.new()
		mat.shader = PAINT
		mat.set_shader_parameter("metal",metal)
		surface.set_material(mat)
		surface.index()
		return surface.commit()

static var _wheel_mesh:ArrayMesh
static var _gun_mesh:ArrayMesh
static var _book_mesh:ArrayMesh
var _carriage := MeshInstance3D.new()
var _wheels:Array[MeshInstance3D] = []
var _kick:Tween

func _init():
	if not _gun_mesh:
		_gun_mesh = _carve()
		_wheel_mesh = _wheel()
	add_child(_carriage)
	_carriage.mesh = _gun_mesh
	for side in [-1.,1.]:
		var wheel := MeshInstance3D.new()
		wheel.mesh = _wheel_mesh
		wheel.position = Vector3(.471*side,RADIUS,0.)
		_carriage.add_child(wheel)
		_wheels.append(wheel)
	_roll(0.)

func _roll(metres:float):
	_carriage.position.z = -metres
	_carriage.position.y = .008*sin(metres/.28*PI)
	for i in 2:
		var sign_x := 1. if i else -1.
		_wheels[i].basis = Basis(Vector3.RIGHT,-metres/RADIUS)*Basis(Vector3.UP,sign_x*PI*.5)

func shoot():
	if _kick and _kick.is_valid(): _kick.kill()
	_kick = create_tween()
	_kick.tween_method(_roll,0.,.28,.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_kick.tween_method(_roll,.28,.231,.1)
	_kick.tween_method(_roll,.231,.246,.096)
	_kick.tween_interval(.86)
	_kick.tween_method(_roll,.246,0.,.86).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

static func _wheel() -> ArrayMesh:
	var r := Relief.new()
	var o := Vector3.ZERO
	r.lathe(o,[Vector2(.416,-.049),Vector2(.48,-.049),Vector2(.492,-.035),
		Vector2(.492,.035),Vector2(.48,.049),Vector2(.416,.049),Vector2(.405,.04),
		Vector2(.405,-.04),Vector2(.416,-.049)],OAK,Basis.IDENTITY,40)
	r.lathe(o,[Vector2(.484,-.046),Vector2(RADIUS,-.046),Vector2(RADIUS,.046),
		Vector2(.484,.046)],IRON,Basis.IDENTITY,40)
	for j in 10:
		var frame := Basis(Vector3.BACK,TAU*j/10.)
		r.box(frame.y*.244,Vector3(.045,.364,.053),OAK if j%2 else END_GRAIN,frame)
		r.box(frame.y*.372,Vector3(.057,.05,.066),OAK,frame)
		r.box(frame.y*.438,Vector3(.037,.07,.102),IRON,frame)
		r.box(frame.y*.44+Vector3.BACK*.052,Vector3(.017,.017,.009),EDGE,frame)
	r.lathe(o,[Vector2(0.,-.1),Vector2(.093,-.1),Vector2(.11,-.058),Vector2(.11,.054),
		Vector2(.092,.093),Vector2(.062,.1),Vector2(0.,.1)],END_GRAIN)
	r.lathe(o,[Vector2(.111,-.03),Vector2(.112,.018),Vector2(.106,.02)],IRON)
	r.lathe(o,[Vector2(.087,.083),Vector2(.091,.104),Vector2(.044,.112),
		Vector2(.04,.143),Vector2(0.,.144)],IRON,Basis.IDENTITY,12)
	r.box(Vector3(0.,0.,.127),Vector3(.131,.023,.025),BRONZE,Basis(Vector3.BACK,.26))
	return r.mesh(.34)

static func _carve() -> ArrayMesh:
	var r := Relief.new()
	var axle := Vector3(0.,RADIUS,0.)
	var bore := Vector3(0.,MUZZLE.y,0.)
	var along_x := Basis(Vector3.UP,PI*.5)
	r.box(axle,Vector3(.93,.134,.167),END_GRAIN)
	r.box(Vector3(0.,.128,-1.451),Vector3(.469,.164,.21),IRON)
	r.box(Vector3(0.,.054,-1.53),Vector3(.49,.091,.21),OAK)
	for s in [-1.,1.]:
		var side:Vector3 = Vector3.RIGHT*.186*s
		var trail := Basis(Vector3.RIGHT,-.337)
		r.box(side+Vector3(0.,.419,-.615),Vector3(.112,.19,1.936),OAK,trail)
		r.box(side+Vector3(0.,.705,-.094),Vector3(.116,.29,.802),END_GRAIN)
		r.box(side+Vector3(0.,.843,-.063),Vector3(.119,.079,.655),OAK)
		for z in [-.44,-.27,.223]:
			r.box(side+Vector3(0.,.731,z),Vector3(.133,.25,.055),IRON)
			r.box(side+Vector3(.07*s,.781,z),Vector3(.02,.038,.033),EDGE,along_x)
		for z in [-1.34,-.804]:
			r.box(side+Vector3(0.,.419+.35*(z+.615),z),Vector3(.13,.213,.072),IRON,trail)
	r.box(Vector3(0.,.351,-.79),Vector3(.363,.099,.12),END_GRAIN)
	r.box(Vector3(0.,.709,-.413),Vector3(.328,.157,.145),OAK)
	r.lathe(bore,[Vector2(0.,-.27),Vector2(.069,-.27),Vector2(.069,.27),Vector2(0.,.27)],IRON,along_x)
	for s in [-1.,1.]:
		var out := along_x if s>0 else Basis(Vector3.UP,-PI*.5)
		r.lathe(bore,[Vector2(.052,.264),Vector2(.052,.28),Vector2(.036,.293),Vector2(0.,.294)],EDGE,out,12)
		r.box(bore+Vector3(.183*s,.053,0.),Vector3(.06,.052,.207),IRON)
	# Bell mouth, dark return and a raised succession of mouldings.
	r.lathe(bore,[Vector2(0.,-.636),Vector2(.045,-.628),Vector2(.056,-.59),
		Vector2(.039,-.54),Vector2(.123,-.502),Vector2(.151,-.452),
		Vector2(.137,.03),Vector2(.105,.48),Vector2(.086,1.183),
		Vector2(.129,1.297),Vector2(.124,1.345),Vector2(.134,1.365),
		Vector2(.131,MUZZLE.z),Vector2(.062,MUZZLE.z)],BRONZE,Basis.IDENTITY,32)
	r.lathe(bore,[Vector2(.062,MUZZLE.z),Vector2(.06,1.164),Vector2(0.,1.164)],Color("170e17"))
	for band in [Vector2(.155,-.455),Vector2(.151,-.367),Vector2(.145,-.161),
			Vector2(.139,.062),Vector2(.127,.23),Vector2(.116,.44),
			Vector2(.111,.491),Vector2(.093,1.163),Vector2(.129,1.309)]:
		var radius:float = band.x
		r.lathe(bore+Vector3.BACK*band.y,[Vector2(radius-.009,-.023),Vector2(radius+.006,-.018),
			Vector2(radius+.011,-.007),Vector2(radius+.011,.009),Vector2(radius-.009,.023)],EDGE)
	# Narrow flutes and a cast cross, visible from the gunner's side.
	for j in 12:
		var angle := Basis(Vector3.BACK,TAU*j/12.)
		r.box(bore+angle.y*.095+Vector3.BACK*.815,Vector3(.008,.008,.617),
			EDGE,angle*Basis(Vector3.RIGHT,.024))
	var crest := bore+Vector3(0.,.139,.334)
	r.box(crest,Vector3(.019,.013,.16),GOLD,Basis(Vector3.RIGHT,.078))
	r.box(crest+Vector3.BACK*.026,Vector3(.094,.012,.022),GOLD)
	return r.mesh(.67)

static func book() -> Node3D:
	if not _book_mesh: _book_mesh = _bind()
	var volume := MeshInstance3D.new()
	volume.mesh = _book_mesh
	# The read pose cups the lower edge with both hands. Carry the spine
	# with the right palm so the book follows when the other arm opens.
	var palm := Basis(Vector3(.646,.356,-.658),Vector3(-.742,.413,-.506),Vector3(.093,.824,.537)).orthonormalized()
	volume.basis = palm.transposed()*Basis(Vector3.RIGHT,.52)
	volume.position = palm.transposed()*Vector3(.036,.093,.067)
	return volume

static func _bind() -> ArrayMesh:
	var r := Relief.new()
	var hide := Color("6f2221")
	r.box(Vector3.ZERO,Vector3(.173,.241,.057),Color("edce95"))
	for page in 5:
		r.box(Vector3(.087,0.,(page-2)*.01),Vector3(.001,.237,.001),END_GRAIN)
	for face in [-1.,1.]:
		var offset:Vector3 = Vector3.BACK*.033*face
		r.box(offset,Vector3(.19,.258,.012),hide)
		var top:Vector3 = offset+Vector3.BACK*.007*face
		for side in [-1.,1.]:
			r.box(top+Vector3(.08*side,0.,0.),Vector3(.003,.229,.002),EDGE)
			r.box(top+Vector3(0.,.111*side,0.),Vector3(.159,.003,.002),EDGE)
			for end in [-1.,1.]:
				r.box(top+Vector3(.076*side,.108*end,0.),Vector3(.022,.022,.004),GOLD,Basis(Vector3.BACK,PI*.25))
		r.box(top,Vector3(.012,.138,.004),GOLD)
		r.box(top+Vector3.UP*.026,Vector3(.08,.011,.005),GOLD)
		r.box(top+Vector3.UP*.026,Vector3(.026,.026,.005),EDGE,Basis(Vector3.BACK,PI*.25))
	var spine := Vector3.LEFT*.087
	var up := Basis(Vector3.RIGHT,-PI*.5)
	r.lathe(spine,[Vector2(0.,-.126),Vector2(.037,-.126),Vector2(.037,.126),Vector2(0.,.126)],hide,up,14)
	for j in 5:
		r.lathe(spine+Vector3.UP*(j-2)*.048,[Vector2(.036,-.005),Vector2(.041,-.003),
			Vector2(.041,.003),Vector2(.036,.005)],EDGE,up,14)
	for y in [-.069,.069]:
		r.box(Vector3(.084,y,0.),Vector3(.033,.018,.083),BRONZE)
		r.box(Vector3(.072,y,.042),Vector3(.011,.011,.004),GOLD)
	r.box(Vector3(.046,-.142,.002),Vector3(.013,.073,.003),Color("ab1327"),Basis(Vector3.BACK,.14))
	return r.mesh(.32)
