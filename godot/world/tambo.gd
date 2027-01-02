extends RefCounted
## Highland stations. Battered fieldstone walls, hipped reed roofs and a
## tapered lintel. Draw in three batches, regardless of the number of lodges.
const LIGHT := Color("e5c79e")
const WALL := Color("c49f7c")
const BASE := Color("917c6b")
const FIBRE := Color("d59751")
const RED := Color("a33721")
const OAK := Color("885033")
const DARK := Color("2c1c1b")
var frame := Transform3D.IDENTITY
var groups := {}
var st: SurfaceTool
var rng := RandomNumberGenerator.new()
var land

func _init(world):
	land=world
	rng.seed=1532
	for key in ["stone","reed","wood"]:
		var tool := SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		groups[key]=tool
	st=groups.stone

func finish():
	for key in groups:
		var mat := StandardMaterial3D.new()
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		mat.albedo_texture={"stone":preload("res://city/polygonal_c.webp"),"reed":preload("res://city/thatch_c.webp"),"wood":preload("res://city/wood_c.webp")}[key]
		mat.vertex_color_use_as_albedo=true
		mat.vertex_color_is_srgb=true
		mat.roughness=.86
		mat.metallic_specular=.17
		var obj := MeshInstance3D.new()
		obj.name="Tambo_"+key
		obj.mesh=groups[key].commit()
		obj.material_override=mat
		land.add_child(obj)
	groups.clear()

func face(a: Vector3,b: Vector3,c: Vector3,d: Vector3,dye: Color,dim := 1.):
	var n := (d-a).cross(b-a).normalized()
	var size := Vector2(a.distance_to(b),a.distance_to(d))*.39
	var offset := Vector2(a.x+a.z,a.y)*.39
	var points := [a,b,c,d]
	for i in [0,1,2,0,2,3]:
		st.set_normal(frame.basis*n)
		st.set_color(dye.darkened(1.-dim) if i<2 else dye)
		st.set_uv(offset+Vector2(size.x if i in [1,2] else 0.,size.y if i>=2 else 0.))
		st.add_vertex(frame*points[i])

func ring(p: Vector3,w: float,d: float,b: float):
	return [p+Vector3(-w+b,0,-d),p+Vector3(w-b,0,-d),p+Vector3(w,0,-d+b),p+Vector3(w,0,d-b),
			p+Vector3(w-b,0,d),p+Vector3(-w+b,0,d),p+Vector3(-w,0,d-b),p+Vector3(-w,0,-d+b)]

func course(p: Vector3,width: float,height: float,depth: float,dye: Color,batter := .0,bevel := .095):
	var w := width*.5
	var d := depth*.5
	var b := minf(bevel,(minf(w,d)-batter)*.72)
	var low: Array=ring(p,w,d,b)
	var top: Array=ring(p+Vector3.UP*height,w-batter,d-batter,b)
	for i in 8:
		var j := (i+1)%8
		face(low[i],low[j],top[j],top[i],dye,.74)
	face(top[0],top[1],top[4],top[5],dye)
	face(top[1],top[2],top[3],top[4],dye)
	face(top[6],top[7],top[0],top[5],dye)

# Front faces -Z. Splayed jambs and inset door panels, hard shadow under
# the capstone, ochre rubbed into the lighter upper courses.
func entrance(p: Vector3,w: float,h: float,sacred := false):
	st=groups.stone
	var foot := Vector3.RIGHT*w*.5
	var head := foot*.69
	var high := p+Vector3.UP*h
	face(p-foot,p+foot,high+head,high-head,DARK,.56)
	var trim := Vector3.FORWARD*.018
	face(p-foot*.68+trim,p+foot*.68+trim,high+head*.68+trim,high-head*.68+trim,Color("5e3827"),.45)
	for side in [-1.,1.]:
		var a: Vector3=p+side*foot
		var b: Vector3=high+side*head
		var e := Vector3.RIGHT*w*.144*float(side)
		var f := Vector3.FORWARD*.135
		face(a,a+f,b+f,b,BASE)
		face(a+f,a+e+f,b+e+f,b,LIGHT if sacred else WALL,.58)
		face(a+e+f,a+e,b+e,b+e+f,BASE)
	course(high+Vector3(0,-.061,-.064),w*1.34,.196*w,.32,RED if sacred else LIGHT)
	course(high+Vector3(0,-.126,-.062),w*1.22,.076,.295,BASE)

func roof(p: Vector3,w: float,d: float,h: float):
	st=groups.wood
	course(p-Vector3.UP*.22,w*1.86,.2,d*1.83,OAK)
	st=groups.reed
	var tip := Vector3(.05,h,.025)
	var top := p+tip
	var ridge := w*.59
	var eaves: Array=ring(p,w,d,.175)
	var peak: Array=ring(top,ridge,.103,.054)
	for i in 8:
		var j := (i+1)%8
		var count := maxi(1,int(eaves[i].distance_to(eaves[j])/.242))
		for k in count:
			var a: Vector3=eaves[i].lerp(eaves[j],float(k)/count)
			var b: Vector3=eaves[i].lerp(eaves[j],float(k+1)/count)
			var c: Vector3=peak[i].lerp(peak[j],float(k+1)/count)
			var f: Vector3=peak[i].lerp(peak[j],float(k)/count)
			var dye := FIBRE.lerp(LIGHT,rng.randf_range(.0,.47))
			var leaf := Vector3.DOWN*rng.randf_range(.14,.32)
			var m := a.lerp(f,.41)-Vector3.UP*.1
			var n := b.lerp(c,.41)-Vector3.UP*.1
			face(a,b,n,m,dye,.85)
			face(m,n,c,f,dye,.93)
			face(a+leaf,b+leaf*.87,b,a,dye,.57)
			face(a+leaf,b+leaf*.87,b.lerp(p,.28)+leaf,a.lerp(p,.28)+leaf,OAK,.72)
	course(top-Vector3.UP*.026,ridge*2.22,.19,.41,FIBRE,.045)
	st=groups.wood
	for k in 7:
		course(top+Vector3((k-3)*ridge*.322,-.06,0.),.066,.26,.466,OAK)
	st=groups.stone

func lodge(pos: Vector3,yaw: float,width := 4.5,depth := 4.,height := 2.46,solid := true):
	frame=Transform3D(Basis(Vector3.UP,yaw),pos)
	st=groups.stone
	course(Vector3.DOWN*2.65,width+.13,3.,depth+.13,BASE,.06,.18)
	course(Vector3.UP*.34,width,height-.34,depth,LIGHT.lerp(WALL,rng.randf()),.16,.136)
	course(Vector3.UP*(height-.49),width-.18,.19,depth-.18,RED,.01)
	course(Vector3.UP*(height-.25),width-.23,.09,depth-.23,BASE)
	entrance(Vector3(0,.02,-depth*.5-.084),1.21,1.84)
	for side in [-1.,1.]:
		entrance(Vector3(side*width*.334,1.18,-depth*.5+.03),.55,.59)
	roof(Vector3.UP*height,width*.5+.54,depth*.5+.59,1.61+rng.randf_range(-.16,.34))
	if solid:land.block(pos-Vector3.UP*2.65,Vector3(width,height+2.65,depth),yaw)

func gateway(pos: Vector3):
	for side in [-1.,1.]:
		var s := float(side)
		for i in 3:
			var base := pos+Vector3((9.+2.*i)*s,-1.35 if i==0 else 3.15+3.*(i-1),1.)
			var h := 4.5 if i==0 else 3.
			var d := 11.-i*2.
			frame=Transform3D(Basis.IDENTITY,base)
			st=groups.stone
			if i==0:course(Vector3.DOWN*6.,14.3,6.02,d+.3,BASE,.14,.4)
			course(Vector3.ZERO,14.,h,d,BASE if i==0 else WALL,.44,.38)
			course(Vector3.UP*(h-.36),13.41,.32,d-.52,RED,.03,.2)
			course(Vector3.UP*(h-.04),13.55,.19,d-.48,LIGHT,.044,.16)
			land.block(base,Vector3(14.,h,d))
			for k in 5:
				var v := Vector3((k-2)*2.52,h-2.15,-d*.5+.094)
				entrance(v,.96,1.27,i==2)
		lodge(pos+Vector3(11.8*s,9.28,1.),0.,9.2,5.15,2.54,false)
		# Masonry returns form a trapezoidal opening. Keep the centre clear.
		frame=Transform3D(Basis.IDENTITY,pos+Vector3(2.62*s,0.,0.))
		course(Vector3.DOWN*.52,1.73,6.56,4.17,BASE,.12,.23)
		course(Vector3.UP*4.96,2.08,.44,4.49,RED)
		course(Vector3.UP*5.39,2.25,.3,4.69,LIGHT)
		land.block(frame.origin-Vector3.UP*.52,Vector3(1.72,6.4,4.17))
		for tier in 7:
			course(Vector3(-s*.52,tier*.758,-1.92),.63,.748,.68,WALL,.016,.056)
	frame=Transform3D(Basis.IDENTITY,pos)
	course(Vector3.UP*5.59,9.48,1.03,4.33,WALL,.113)
	course(Vector3.UP*6.42,9.92,.28,4.61,RED)
	course(Vector3.UP*6.68,10.,.24,4.74,LIGHT)
	for k in 17:
		var a := Vector3((k-8)*.51,6.075,-2.165)
		var r := Vector3.RIGHT*.19
		var u := Vector3.UP*.266
		face(a-r,a-u,a+r,a+u,RED if k%2 else LIGHT)
	roof(Vector3.UP*6.96,5.32,2.86,1.74)

func pier(pos: Vector3):
	frame=Transform3D(Basis.IDENTITY,pos)
	st=groups.stone
	course(Vector3.DOWN*4.67,1.11,6.38,1.8,WALL,.095,.125)
	for i in 5:
		course(Vector3.UP*(.43+i*.244),.992,.11,1.716,OAK if i%2 else RED)
	course(Vector3.UP*1.68,1.13,.27,1.87,LIGHT,.033)
	for k in 2:
		st=groups.wood
		course(Vector3(0.,1.945,(k-.5)*.83),.168,.51,.168,OAK,.033)
	st=groups.reed
	course(Vector3.UP*1.95,.77,.185,1.48,FIBRE,.075)
	land.block(pos-Vector3.UP*4.67,Vector3(.91,6.52,1.58))

# A single sagging cotton shelter. Peg the long edges low, lift the ridge
# at the poles and leave a dark smoke opening at the end of each fly.
static func shelters(placements: Array[Transform3D],span: float,height: float) -> ArrayMesh:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in placements.size():
		var q := placements[i]
		var f := sin(q.origin.x*17.+q.origin.z*.562)
		placements[i]=q.scaled_local(Vector3(1.+.09*f,.93+.16*sin(q.origin.x*5.),1.-.13*f))
	var w := span*.5
	var top := height*.708
	var edge := height*-.128
	var low := -height*.43
	var dye := Color("eed6ac")
	for side in [-1.,1.]:
		var s := float(side)
		# The flank falls in a soft crease from the spine to the foot rope.
		var loops := []
		for step in 4:
			var t := step/3.
			var z := w*(2.*t-1.)
			var sag := 4.*t*(1.-t)
			loops.append([
				Vector3(.09*span,top-.31*sag,z),
				Vector3(s*w*.47+.09,top*.38-.16*sag,z),
				Vector3(s*w,edge-.073*sag,z),
				Vector3(s*w*.98,low,z)])
		for i in 3:
			for j in 3:
				var points := [loops[i][j],loops[i+1][j],loops[i+1][j+1],loops[i][j+1]]
				_panel(tool,points,dye.darkened(.32 if j==2 else .05*i))
		var flap: Array=loops[0 if s<0 else 3]
		var z := w*s
		var slit := Vector3(.1*span+s*.13,low,z)
		_panel(tool,[flap[0],flap[1],flap[2],slit],Color("ccb28e"))
		_panel(tool,[flap[2],flap[3],slit,flap[1]],BASE)
		# The opposite fold returns to the pole through a narrower entrance.
		var edge_a := Vector3(-s*w*.47+.09,top*.38,z)
		var edge_b := Vector3(-s*w,edge,z)
		var edge_c := Vector3(-s*w*.98,low,z)
		var inner := Vector3(.1*span-.54*s,low,z)
		_panel(tool,[flap[0],edge_a,edge_b,inner],Color("d9b488"))
		_panel(tool,[edge_b,edge_c,inner,edge_a],BASE)
		_panel(tool,[flap[0],slit,inner,edge_a],Color("37241e"))
	return tool.commit()

static func _panel(tool: SurfaceTool,points: Array,dye: Color):
	var n: Vector3=(points[3]-points[0]).cross(points[1]-points[0]).normalized()
	for i in [0,1,2,0,2,3]:
		tool.set_normal(n)
		tool.set_uv(Vector2(1. if i in [1,2] else 0.,1. if i>1 else 0.))
		tool.set_color(dye)
		tool.add_vertex(points[i])

static func cotton() -> Material:
	var mat := StandardMaterial3D.new()
	mat.albedo_texture=preload("res://city/linen_c.webp")
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mat.roughness=.97
	mat.metallic_specular=.05
	return mat

# Fold the horizon down to the valley floor. Without a far plain the sky
# shines through the open seam beneath the last ridge at the ford.
static func foothills(world,ford: bool):
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var noise := FastNoiseLite.new()
	noise.seed=1532
	noise.frequency=.026
	for i in 29:
		var t := i/28.
		for j in 97:
			var x := (j-48)*9.
			var z := (-111.-t*507.) if ford else (252.+t*313.)
			var f := noise.get_noise_2d(x,z)
			var rim := smoothstep(.0,.21,t)
			var h := (37.6+8.*f+19.*smoothstep(61.,186.,absf(x))*f) if ford else (4.+17.*f+8.*t)
			h=lerpf(-18.,h,rim)
			tool.set_color(Color("422937").lerp(Color("76513b"),.48+f*.45))
			tool.add_vertex(Vector3(x,h,z))
			if j<96 and i<28:
				var k := i*97+j
				for index in ([k,k+97,k+1,k+1,k+97,k+98] if ford else [k,k+1,k+97,k+1,k+98,k+97]):tool.add_index(index)
	tool.generate_normals()
	var mesh := MeshInstance3D.new()
	mesh.mesh=tool.commit()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	if ford:mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.roughness=1.
	mesh.material_override=mat
	mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(mesh)
