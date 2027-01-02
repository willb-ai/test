extends Node3D
## A small colony of royal terns. All share one folded mesh, one material
## and one MultiMesh. Local +Z points down the bill.
const PERCH := [Vector2(-16.45,3.15),Vector2(-18.22,3.84),Vector2(-19.40,2.87),
	Vector2(-21.51,3.55),Vector2(-22.73,2.83),Vector2(-24.33,3.1),Vector2(-25.6,3.94)]
const WHITE := Color("f7f3df")
const INK := Color("1a222b")
const GREY := Color("c5d1d3")
const SPAN := .625
var shore
var flock := MultiMesh.new()
var time := 0.
var flush := -1.
var st := SurfaceTool.new()

func _ready():
	shore=get_parent()
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://world/shorebird.gdshader")
	mat.set_shader_parameter("sun",shore.g.sky.wind)
	flock.transform_format = MultiMesh.TRANSFORM_3D
	flock.use_custom_data = true
	# Compatibility multiplies vertex paint by a black instance colour
	# when custom data is present but individual colours are omitted.
	flock.use_colors = true
	flock.mesh = _tern()
	flock.instance_count = PERCH.size()
	for i in PERCH.size():flock.set_instance_color(i,Color.WHITE)
	var scene := MultiMeshInstance3D.new()
	scene.multimesh = flock
	scene.material_override = mat
	add_child(scene)
	_process(0.)

func _v(p:Vector3,n:Vector3,c:Color,part:=0.,target:=Vector3.ZERO):
	st.set_color(c)
	st.set_normal(n)
	st.set_uv(Vector2(target.x,target.y))
	st.set_uv2(Vector2(target.z,part))
	st.add_vertex(p)

func _oval(centre:Vector3,r:Vector3,col:Color,part:=0.,tilt:=0.):
	var axis := Basis(Vector3.RIGHT,tilt)
	var rows := 8 if part<.5 else 5
	var sides := 14 if part<.5 else 7
	for j in rows:
		for i in sides:
			for k in [0,1,2,2,1,3]:
				var lat := PI*((j+float(k>>1))/rows-.5)
				var lon := TAU*(i+float(k%2))/sides
				var n := Vector3(cos(lat)*cos(lon),sin(lat),cos(lat)*sin(lon))
				_v(centre+axis*(n*r),axis*(n/r).normalized(),col,part)

func _face(a:Vector3,b:Vector3,c:Vector3,tint:Color,part:=0.):
	var normal := (c-a).cross(b-a).normalized()
	for v in [a,b,c]:_v(v,normal,tint,part)

# Each station gives span, camber, leading and trailing edge. The last
# stations thrust out behind the dark wrist like the blades of a sickle.
const PLAN := [Vector4(.029,.016,.071,-.109),Vector4(.116,.044,.067,-.123),
	Vector4(.256,.069,.038,-.124),Vector4(.329,.061,.085,-.077),
	Vector4(.414,.024,.111,-.031),Vector4(.515,.002,.054,-.037),
	Vector4(.591,-.007,-.024,-.075),Vector4(SPAN,-.012,-.091,-.10)]

func _wing(side:float):
	for i in PLAN.size()-1:
		for j in 4:
			for k in [0,1,2,2,1,3]:
				var station: Vector4 = PLAN[i+k%2]
				var chord := (j+float(k>>1))*.25
				var span := station.x/SPAN
				var flight := Vector3(side*station.x,station.y+.021*sin(chord*PI),lerpf(station.z,station.w,chord))
				if chord>.99:flight.z+=.012*(k%2)
				var fold := smoothstep(.45,1.,span)
				var width := lerpf(.083,.006,fold)
				var folded := Vector3(side*(.048+.014*sin(span*TAU)-.028*span),
					.049-width*chord+.012*span,.087-.357*span-chord*width*.80)
				var tint := WHITE.lerp(GREY,.35+chord*.63)
				if j==3:tint = WHITE
				if i>=4 and j<2:tint = Color("788891")
				if i>=5 and j<3:tint = Color("343f47")
				_v(folded,Vector3(side,.37,0).normalized(),tint,1.,flight)
	# Forked tail, legs and webbed toes.
	_face(Vector3(.0,.0,-.087),Vector3(.082*side,.01,-.263),Vector3(0.,.0,-.173),WHITE)
	_oval(Vector3(.022*side,-.093,-.014),Vector3(.005,.061,.005),INK,.6,-.12)
	_face(Vector3(.022*side,-.144,-.02),Vector3(.008*side,-.15,.024),Vector3(.038*side,-.15,.034),INK,.6)

func _tern() -> ArrayMesh:
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_oval(Vector3(0.,0.,-.013),Vector3(.065,.062,.146),WHITE,0.,-.14)
	_oval(Vector3(0.,.03,-.045),Vector3(.064,.048,.128),GREY)
	_oval(Vector3(0.,.042,.098),Vector3(.046,.056,.068),WHITE)
	_oval(Vector3(0.,.089,.131),Vector3(.046,.048,.063),WHITE,.31)
	_oval(Vector3(0.,.112,.125),Vector3(.047,.029,.068),INK,.31,-.045)
	for side in [-1.,1.]:
		_wing(side)
		_oval(Vector3(side*.041,.096,.15),Vector3(.007,.008,.009),INK,.31)
		_face(Vector3(side*.049,.099,.12),Vector3(0.,.128,.14),Vector3(0.,.084,.036),INK,.31)
		var base := Vector3(side*.014,.086,.17)
		var tip := Vector3(.0,.068,.255)
		_face(base,Vector3(0.,.106,.168),tip,Color("fa9120"),.31)
		_face(Vector3(0.,.072,.168),base,tip,Color("d86315"),.31)
	st.index()
	return st.commit()

func _process(dt:float):
	time += dt
	var p: Vector3 = shore.g.player.position
	var player := Vector2(p.x,p.z)
	if flush<0.:
		for site in PERCH:
			var gap: float = site.distance_to(player)
			if gap<5.9 or (gap<9. and shore.sea.runup_at(site.x)>site.y-.21):
				flush=time
				break
	for i in PERCH.size():
		var site: Vector2 = PERCH[i]
		var angle := i*2.37
		var scale_bird := .97+.065*cos(angle)
		var pos: Vector3 = shore.at(site.x,site.y,.147*scale_bird)
		var yaw := -1.84+.88*sin(angle)
		var tilt := .0
		var bank := .0
		var u := .0
		var effort := .0
		var phases := .0
		if flush>=0.:
			var t := maxf(.0,time-flush-i*.102-.059*cos(angle))
			u = smoothstep(.0,.23,t)
			phases = 3.69*t+.42*sin(1.54*t)+.051*i
			var pulse := smoothstep(.24,.83,sin(1.37*t+.74*sin(angle)))
			effort = 1.-smoothstep(1.,2.,t)*(1.-pulse)
			# A running push, a hard climb, then a turn out over the bay.
			var dist := 9.5*t-7.8*(1.-exp(-1.03*t))
			var first := Vector2(-.52+.091*sin(angle),-.853)
			var line := Vector2(.489+.011*cos(angle),-.872)
			var shift := 21.*(1.-exp(-dist/21.))
			var dest := site+first*shift+line*(dist-shift)
			var path := first.lerp(line,1.-exp(-dist/21.))
			var height := (1.-exp(-1.82*t))*(1.28+.32*cos(angle)+.36*sin(1.34*t+angle))
			var soar := smoothstep(2.,9.,t)*(3.+2.*sin(angle))+maxf(.0,t-9.)*1.36
			var lift := maxf(0.,shore.sea.height_at(dest.x,dest.y))+.42
			var y := pos.y+height+soar-.058*sin(TAU*phases)*effort*u
			pos = Vector3(dest.x,maxf(y,lift*smoothstep(.3,1.1,t)),dest.y)
			yaw = lerp_angle(yaw,atan2(path.x,path.y),smoothstep(.0,.38,t))
			tilt = -.47*sin(u*1.57)*exp(-1.5*t)
			bank = -.26*smoothstep(.12,.9,t)*exp(-.47*t)
		var look := .5+.47*sin(time*1.52+angle)*cos(.69*time+angle)
		var rot := Basis.from_euler(Vector3(tilt,yaw,bank))
		flock.set_instance_transform(i,Transform3D(rot.scaled(Vector3.ONE*scale_bird),pos))
		flock.set_instance_custom_data(i,Color(fposmod(phases,1.),u,effort,look))
	if flush>=0. and time-flush>24.:
		hide()
		set_process(false)
