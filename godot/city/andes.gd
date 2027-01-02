extends Node3D
## A building starts at its floor centre. The main elevation faces local +Z.
## Call finish() after laying out a neighbourhood. Draw calls then scale with
## the palette, while each solid retains a simple collision shape.
const WASH := preload("res://city/brush.gdshader")
const SWATCH := {
	"stone":["ashlar","f4d4ba",.27],
	"base":["ashlar_big","c5a68e",.21],
	"terrace":["polygonal","e6b796",.20],
	"pave":["flagstone","d9b599",.35],
	"roof":["thatch","d5a870",.3],
	"oak":["wood","cd8050",.45],
	"cloth":["linen","cb3420",.65],
	"gold":["gold","ffd365",.48],
	"coal":["ashlar","544049",.31],
}
var _massing := StaticBody3D.new()
var _groups := {}
var _frame := Transform3D.IDENTITY
var _palette := {}
var _cloth=preload("res://city/loom.gd").new()

func _init():
	add_child(_cloth)
	add_child(_massing)

func _part(key: String,p: Vector3,size: Vector3,angle := Vector3.ZERO,solid := false):
	if size.x <= .0 or size.y <= .0 or size.z <= .0: return
	var local := _frame*Transform3D(Basis.from_euler(angle),p)
	if not _groups.has(key): _groups[key] = []
	_groups[key].append(local.scaled_local(size))
	if solid:
		var collider := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collider.shape = shape
		_massing.add_child(collider)
		collider.transform = local

func _block(key: String,p: Vector3,sz: Vector3):
	_part(key,p,sz,Vector3.ZERO,true)

func _material(key: String):
	if _palette.has(key): return _palette[key]
	var m := ShaderMaterial.new()
	var d: Array = SWATCH[key]
	m.shader = WASH
	m.set_shader_parameter("pigment",load("res://city/"+d[0]+"_c.webp"))
	m.set_shader_parameter("relief",load("res://city/"+d[0]+"_n.jpg"))
	m.set_shader_parameter("tint",Color(d[1]))
	m.set_shader_parameter("repeats",d[2])
	if key in ["cloth","roof"]: m.set_shader_parameter("fibers",true)
	if key == "gold": m.set_shader_parameter("metal",1.)
	_palette[key] = m
	return m

func finish():
	if not _cloth.posts.is_empty():_cloth.assemble()
	for key in _groups:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = BoxMesh.new()
		mm.instance_count = _groups[key].size()
		for i in mm.instance_count: mm.set_instance_transform(i,_groups[key][i])
		var group := MultiMeshInstance3D.new()
		group.multimesh = mm
		group.material_override = _material(key)
		add_child(group)
	_groups.clear()

func pave(pos: Vector3,width: float,depth: float):
	_frame = Transform3D(Basis.IDENTITY,pos)
	_block("pave",Vector3(0,-.125,0),Vector3(width,.25,depth))

func wall(pos: Vector3,width: float,height: float,depth := 1.,yaw := 0.):
	_frame = Transform3D(Basis(Vector3.UP,yaw),pos)
	_block("stone",Vector3(0,height*.5,0),Vector3(width,height,depth))
	_part("base",Vector3(0,height*.14,0),Vector3(width+.08,height*.28,depth+.18))
	_part("base",Vector3(0,height-.09,0),Vector3(width+.08,.18,depth+.11))

func terrace(pos: Vector3,width: float,depth: float,height: float):
	_frame = Transform3D(Basis.IDENTITY,pos)
	_block("terrace",Vector3(0,height*.5,0),Vector3(width,height,depth))
	_part("base",Vector3(0,height-.16,0),Vector3(width+.1,.3,depth+.1))
	_part("base",Vector3(0,height*.09,0),Vector3(width+.18,height*.18,depth+.18))

func _portal(width: float,height: float,z: float,royal: bool,depth: float):
	# A battered jamb, a second return, and a single slab across the opening.
	var colour := "gold" if royal else "base"
	for s in [-1.,1.]:
		var x: float = s*(width*.5-.11)
		_part("base",Vector3(x,height*.48,z),Vector3(.37,height*.96,depth+.21),Vector3(0,0,.135*s))
		_part(colour,Vector3(x+.25*s,height*.49,z),Vector3(.091,height*.98,depth+.29),Vector3(0,0,.135*s))
	_part("base",Vector3(0,height-.17,z),Vector3(width+1.,.36,depth+.3))
	_part(colour,Vector3(0,height-.33,z),Vector3(width+.84,.095,depth+.37))

func gate(pos: Vector3,width: float,height: float,yaw := 0.):
	_frame = Transform3D(Basis(Vector3.UP,yaw),pos)
	var span := minf(width*.63,4.5)
	for s in [-1.,1.]:
		_block("stone",Vector3(s*(span+width)*.25,height*.5,0),Vector3((width-span)*.5,height,1.52))
	_block("base",Vector3(0,height*.89,0),Vector3(span,.22*height,1.52))
	_portal(span,height*.78,0.,true,1.52)
	_part("gold",Vector3(0,height-.34,0),Vector3(width+.08,.13,1.56))
	_part("base",Vector3(0,height-.09,0),Vector3(width+.2,.18,1.68))

func _roof(width: float,depth: float,h: float,royal: bool):
	var rise := minf(4.2,depth*.49)
	var over := depth*.5+.79
	var sweep := sqrt(rise*rise+over*over)
	var pitch := atan2(rise,over)
	for s in [-1.,1.]:
		var angle := Vector3(s*pitch,0,0)
		var edge := width+1.56
		_part("roof",Vector3(0,h+rise*.5,s*over*.5),Vector3(edge,.37,sweep+.17),angle,true)
		_part("roof",Vector3(0,h+.18,s*(over-.23)),Vector3(edge+.08,.51,.72),angle)
		var n := maxi(4,ceili(edge/1.38))
		for j in n+1:
			var x := edge*(float(j)/n-.5)
			_part("oak",Vector3(x,h+rise*.5+.17,s*over*.5),Vector3(.083,.13,sweep+.5),angle)
			_part("oak",Vector3(x,h+rise*.5-.24,s*over*.5),Vector3(.136,.135,sweep+.16),angle)
		# Fill the gable in receding stone courses.
		for j in 12:
			var k := (float(j)+.5)/12.
			_part("stone",Vector3(s*(width*.5-.27),h+k*rise,0),Vector3(.51,rise/12.+.001,depth*(1.-k)))
	_part("oak",Vector3(0,h+rise+.27,0),Vector3(width+2.21,.22,.22))
	if royal:
		for s in [-1.,1.]:
			_part("gold",Vector3(s*(width*.5+1.04),h+rise+.31,0),Vector3(.27,.45,.28))

func _banner(x: float,z: float,top: float):
	_part("oak",Vector3(x,top,z),Vector3(1.18,.095,.095))
	_cloth.hang(_frame.translated_local(Vector3(x,top,z)),absf(x)>8.)

func processional(pos:Vector3,yaw:float,height:float,indigo:bool):
	_frame=Transform3D(Basis(Vector3.UP,yaw),pos)
	_block("oak",Vector3(0,height*.5,0),Vector3(.105,height,.105))
	_part("gold",Vector3(0,height-.12,0),Vector3(.172,.42,.172))
	_part("oak",Vector3(0,height-.44,.14),Vector3(1.66,.079,.091))
	for side in [-1.,1.]:
		_part("gold",Vector3(side*.795,height-.44,.14),Vector3(.137,.146,.134))
		_part("gold",Vector3(side*.084,height+.16,0),Vector3(.09,.42,.11),Vector3(0,0,-side*.45))
	var bar=_frame.translated_local(Vector3(0,height-.44,.155))
	_cloth.hang(bar.scaled_local(Vector3.ONE*1.31),indigo)

func hall(pos: Vector3,width: float,depth: float,yaw := 0.,royal := false):
	_frame = Transform3D(Basis(Vector3.UP,yaw),pos)
	var h := 4.75 if royal else 4.12
	var z := depth*.5-.25
	_block("stone",Vector3(0,h*.5,-z),Vector3(width,h,.5))
	for s in [-1.,1.]:
		_block("stone",Vector3(s*(width*.5-.25),h*.5,0),Vector3(.5,h,depth))
	# Leave an odd number of entrances so the principal axis stays clear.
	var n := 1+2*floori(width/12.)
	var bay := width/n
	var span := minf(3.36,bay*.63)
	for j in n+1:
		var x := -width*.5 + bay*j
		var w := bay-span
		if j==0 or j==n:
			w *= .5
			x += w*.5*(1 if j==0 else -1)
		_block("stone",Vector3(x,h*.5,z),Vector3(w,h,.54))
		_part("base",Vector3(x,.39,z),Vector3(w,.78,.73))
		if royal:
			_banner(x,z+.51,h-.85)
		if j<n:
			var mid := bay*(float(j)+.5)-width*.5
			_block("stone",Vector3(mid,h-.44,z),Vector3(span,.88,.54))
			var saved := _frame
			_frame = _frame.translated_local(Vector3(mid,0,0))
			_portal(span,h-.88,z,royal,.54)
			_frame = saved
			_part("coal",Vector3(mid,1.86,-z+.254),Vector3(.93,1.49,.02))
			_part("base",Vector3(mid,1.14,-z+.32),Vector3(1.12,.13,.28))
	for s in [-1.,1.]:
		_part("gold" if royal else "oak",Vector3(0,h-.45,s*depth*.5),Vector3(width+.12,.24,.16))
		_part("gold" if royal else "oak",Vector3(s*width*.5,h-.45,0),Vector3(.16,.24,depth+.16))
	# Fascia bands only on perimeter. Keep the inside unobstructed.
	_roof(width,depth,h,royal)

func house(pos: Vector3,width: float,depth: float,yaw := 0.):
	_frame = Transform3D(Basis(Vector3.UP,yaw),pos)
	var h := 3.35
	_block("stone",Vector3(0,h*.5,0),Vector3(width,h,depth))
	_part("base",Vector3(0,.34,0),Vector3(width+.14,.68,depth+.16))
	_part("oak",Vector3(0,1.3,depth*.5+.1),Vector3(1.95,2.61,.07))
	_portal(1.94,2.78,depth*.5+.1,false,.12)
	for s in [-1.,1.]:
		_part("coal",Vector3(s*width*.354,2.25,depth*.5+.024),Vector3(.58,.74,.051))
	_roof(width,depth,h,false)
