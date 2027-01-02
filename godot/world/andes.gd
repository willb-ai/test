extends "res://world/land.gd"
## A forked section of Qhapaq Ñan and, further south, the gorge at night.
const PIRCA := preload("res://world/tex/pirca_c.webp")
const REED := preload("res://world/tex/thatch_c.webp")
const SPAN := 38.
const BANK := 10.
const PASS := 128.
var gorge := false
var watch := ShaderMaterial.new()
var dress := {}
var _braid := SurfaceTool.new()

func _ready():
	begin_land(1533 if gorge else 1532)
	var turf := ShaderMaterial.new()
	turf.shader = preload("res://world/andes.gdshader")
	turf.set_shader_parameter("paving",preload("res://world/tex/flagstone_c.webp"))
	turf.set_shader_parameter("grass",preload("res://world/tex/grass_alpine_c.webp"))
	turf.set_shader_parameter("scree",preload("res://world/tex/pebbles_c.webp"))
	turf.set_shader_parameter("strata",preload("res://world/tex/cliff_c.webp"))
	field(Rect2i(-132,-48,264,348),_terrain,turf)
	for row in [["masonry",PIRCA,"ad9481",.31],["sun",PIRCA,"a64b32",.33],
				["roof",REED,"be9250",.29],["beam",WOOD,"825434",.7]]:
		var mat := StandardMaterial3D.new()
		mat.albedo_texture = row[1]
		mat.albedo_color = Color(row[2])
		mat.uv1_triplanar = true
		mat.uv1_world_triplanar = true
		mat.uv1_scale = Vector3.ONE*row[3]
		mat.roughness = .89
		dress[row[0]] = mat
	if gorge:
		_crossing()
		_pursuit()
	else:
		_fort()
	_highlands()
	vegetation()
	_host()
	for side in [-1.,1.]:
		ridge(Vector2(196.*side,140),1.57,395.,87.,97.,601+int(side))
		ridge(Vector2(284.*side,178),1.53,475.,146.,134.,811+int(side))
	ridge(Vector2(0,361),.08,325.,85.,56.,39)
	ridge(Vector2(0,492),.04,580.,149.,115.,698)
	ridge(Vector2(34,-100),.2,383.,95.,122.,461)

func road(z: float,shortcut := false) -> float:
	if gorge:
		var t := clampf((z-54.)/106.,0.,1.)
		return 13.*sin(TAU*t)*sin(PI*t)
	var f := sin(PI*clampf((z-13.)/86.,0.,1.))
	return (10. if shortcut else -34.)*f*f

func trail_distance(x: float,z: float) -> float:
	var d := absf(x-road(z))
	return d if gorge else minf(d,absf(x-road(z,true)))

func _terrain(x: float,z: float) -> Vector4:
	var n := noise.get_noise_2d(x*.025,z*.025)
	var f := noise.get_noise_2d(x*.136,z*.136)
	var d := trail_distance(x,z)
	var rough := n*16.+f*2.3
	var side := absf(x)
	var path := 1.-smoothstep(1.4,3.5,d+f*.36)
	var h: float
	if gorge:
		var edge := minf(z-BANK,BANK+SPAN-z)
		var chasm := smoothstep(0.,6.5,edge + n*minf(side*.38,9.))
		h = -chasm*(56.+9.*n) + smoothstep(52.,151.,z)*32.
		h += (rough + 22.*smoothstep(25.,75.,side))*smoothstep(7.,27.,d)
		h += smoothstep(165.,264.,z)*(51.+18.*n)
	else:
		var u := z
		if x>0.:
			# Landings give a running jump enough clearance over the scree.
			for k in [46.,69.]:
				u -= (z-k)*exp(-pow((z-k)*.2,2.))*smoothstep(.1,5.,x)
		h = smoothstep(-5.,116.,u)*38. + smoothstep(112.,PASS,z)*4.
		h -= smoothstep(PASS,168.,z)*49.
		var spire := smoothstep(17.,37.,z)*(1.-smoothstep(69.,97.,z))
		# The roads split around a crag. Both pass through the upper gate.
		var flank := smoothstep(4.8,20.,d)
		h += (rough+spire*16.*(1.-smoothstep(19.,33.,absf(x+10.))))*flank*(1.-smoothstep(137.,184.,z))
		h -= smoothstep(15.,28.,x)*spire*54.
		h -= smoothstep(42.,75.,-x)*spire*24.
		h += (n*7.+f)*smoothstep(163.,210.,z)
		if x>0. and z>16. and z<96.:
			path = 1.-smoothstep(.6,1.82,d+f*.3)
	h += .09*f
	var scree := smoothstep(.19,.7,f*.48+n*.73+smoothstep(5.,36.,d)*.43)
	var frost := smoothstep(43.,60.,h+f*4.) if not gorge else 0.
	return Vector4(h,path,scree,frost)

func _highlands():
	var blades: Array[Transform3D] = []
	for i in 4150:
		var z := rand(-9.,168. if gorge else 132.)
		if gorge and z > BANK-.7 and z < BANK+SPAN+.7: continue
		var x := road(z,i%2==0)+rand(-16.,16.)
		var d := trail_distance(x,z)
		if d<1.94 or not gorge and z>102. and z<113.: continue
		var r := rand(.32,1.)*(.75+.68*noise.get_noise_2d(x*.27,z*.22))
		if i%3==0: place("ichu"+str(i%2),x,z,rand(0.,TAU),r,.16)
		else: blades.append(tuft(x,z,r))
	blade_field(blades)
	for i in 480:
		var z := rand(-31.,176.)
		var x := rand(-117.,117.)
		var d := trail_distance(x,z)
		if d < 7. or (not gorge and z>96. and z<168. and absf(x)<62.): continue
		if i%3==1 and z<107. and d<23.:
			post(place("polylepis"+str(i%2),x,z,rand(0.,TAU),rand(.84,1.3),.29),.51,3.5)
		elif i%3==2 and d<29.:
			place(("puya" if i%5 else "cantuta")+str(i%2),x,z,rand(0.,TAU),rand(.52,1.),.2)
		else:
			var r := rand(.8,3.7)*smoothstep(5.,15.,d)
			post(place("cliff_rock"+str(i%2),x,z,rand(0.,TAU),r,1.36*r),r*2.68,r*4.)
	for i in 170:
		var z := rand(-4.,152.)
		var x := road(z,i%2==0)+rand(-7.,7.)
		if trail_distance(x,z)<3.2 or (gorge and z<56.): continue
		var r := rand(.3,1.2)
		post(place("rock"+str(i%2),x,z,rand(0.,TAU),r,r*.1),r*.42,r*.4)

func component(pos: Vector3, size: Vector3, style: String, collides := true, tilt := 0.):
	var m := BoxMesh.new()
	m.size = size
	var part := MeshInstance3D.new()
	part.mesh = m
	part.position = pos
	part.rotation.x = tilt
	part.material_override = dress[style]
	add_child(part)
	if collides: block(pos-Vector3.UP*size.y*.5,size)

func hut(x: float,z: float):
	var base := Vector3(x,ground(x,z),z)
	component(base+Vector3.UP*.3,Vector3(4.5,4.6,4.),"masonry")
	component(base+Vector3.UP*2.23,Vector3(4.61,.38,4.12),"sun",false)
	component(base+Vector3(0,1.,-2.01),Vector3(1.14,2.1,.16),"beam",false)
	for side in [-1.,1.]:
		component(base+Vector3(0,3.26,1.27*side),Vector3(5.7,.45,3.47),"roof",false,.71*side)

func _fort():
	hut(-39.,55.)
	hut(-39.,61.)
	bonfire(-36.7,51.,.81,true)
	for side in [-1.,1.]:
		var x: float = side*9.
		var base := Vector3(x,ground(0,109),109)
		for tier in 3:
			component(base+Vector3(2*side*tier,1.+3.*tier,0),Vector3(14,4.7,11.-tier*2.),"masonry")
			component(base+Vector3(2*side*tier,3.+3.*tier,0),Vector3(14.2,.68,11.1-tier*2.),"sun",false)
		for i in 3:
			hut(side*(12.+5.*i),115.)
		component(base+Vector3(-6.4*side,3.6,-1.),Vector3(1.6,7.25,3.),"masonry")
		for i in 5:
			component(base+Vector3((i*2.7-1.)*side,8.,-3.54),Vector3(1.16,1.94,.15),"beam",false)
	component(Vector3(0,ground(0,109)+6.1,108),Vector3(11.8,1.35,3.7),"masonry",false)
	component(Vector3(0,ground(0,109)+6.98,108),Vector3(11.9,.42,3.76),"sun",false)
	# Two rockfalls across the steeper shortcut. A running jump clears either.
	for z in [46.,69.]:
		for n in 5:
			var x := road(z,true)+(n-2)*.82
			post(place("rock"+str(n%2),x,z,rand(-PI,PI),1.16,.09),.49,.51)

func _host():
	# Distant camp; the cloth and the flames share the same ground samples.
	var tents: Array[Transform3D] = []
	var lights: Array[Transform3D] = []
	for row in 22:
		for i in 48:
			var x := (i-24)*5.+rand(-1.,1.)
			var z := 172.+row*5.3+rand(-1.36,1.36)
			if absf(x-10.*sin(z*.083)) < 3.8 or rand(0.,1.)<.14:continue
			var pos := Vector3(x,ground(x,z),z)
			tents.append(Transform3D(Basis(Vector3.UP,rand(-.34,.34)),pos+Vector3.UP*.48))
			lights.append(Transform3D(Basis(),pos+Vector3(1.75,.83,-.76)))
	var tent := PrismMesh.new()
	tent.left_to_right = .67
	tent.size = Vector3(3.6,2.91,3.4)
	var cotton := StandardMaterial3D.new()
	cotton.albedo_color = Color("94826f")
	cotton.metallic_specular = .04
	cotton.roughness = 1.
	batch_mesh(tents,tent,cotton)
	var flash := QuadMesh.new()
	flash.size = Vector2(2.4,2.4)
	watch.shader = preload("res://world/nightwatch.gdshader")
	watch.set_shader_parameter("ignition",1. if gorge else 0.)
	batch_mesh(lights,flash,watch)

func batch_mesh(forms: Array[Transform3D],mesh: Mesh,mat: Material):
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = forms.size()
	for i in forms.size(): mm.set_instance_transform(i,forms[i])
	var placed := MultiMeshInstance3D.new()
	placed.multimesh = mm
	placed.material_override = mat
	placed.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(placed)

func _crossing(): pass
func _pursuit(): pass
