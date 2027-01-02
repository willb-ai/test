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
		var chasm := smoothstep(.0,9.5,edge + (n+f*.35)*minf(side*.38,11.))
		h = -chasm*(56.+9.*n) + smoothstep(52.,151.,z)*32.
		h += (rough + 31.*smoothstep(19.,72.,side))*smoothstep(5.,30.,d)
		h += f*4.2*chasm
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
	for i in 272:
		var z := rand(-31.,176.)
		var x := rand(-117.,117.)
		var d := trail_distance(x,z)
		if d < 6. or (gorge and z<60. and absf(x)<13.) or (not gorge and z>96. and z<168. and absf(x)<62.): continue
		if i%3==1 and z<107. and d<23.:
			post(place("polylepis"+str(i%2),x,z,rand(0.,TAU),rand(.84,1.3),.29),.51,3.5)
		elif i%3==2 and d<29.:
			place(("puya" if i%5 else "cantuta")+str(i%2),x,z,rand(0.,TAU),rand(.52,1.),.2)
		else:
			var r := rand(.63,2.3)*smoothstep(7.,26.,d)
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
			if gorge:
				x += 1.8*rand(-1.,1.)
				z+= 19.+rand(-1.,1.)*4.2
			if absf(x-10.*sin(z*.083)) < 3.8 or rand(0.,1.)<.14:continue
			var pos := Vector3(x,ground(x,z),z)
			tents.append(Transform3D(Basis(Vector3.UP,rand(-.34,.34)),pos+Vector3.UP*.48))
			lights.append(Transform3D(Basis(),pos+Vector3(1.75,1.85 if gorge else .83,-.76)))
	var tent := PrismMesh.new()
	tent.left_to_right = .67
	tent.size = Vector3(3.6,2.91,3.4)
	var cotton := StandardMaterial3D.new()
	cotton.albedo_color = Color("94826f")
	cotton.metallic_specular = .04
	cotton.roughness = 1.
	if not gorge: batch_mesh(tents,tent,cotton)
	var flash := QuadMesh.new()
	flash.size = Vector2(1.92,1.92) if gorge else Vector2(2.4,2.4)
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


## The footway and rail cords have distinct catenaries. Collision follows
## each pair of spans; the renderer weaves finer lashings over those shapes.
func _line(a: Vector3,b: Vector3,rad: float,color: Color):
	var axis := (b-a).normalized()
	var u := axis.cross(Vector3.RIGHT if absf(axis.x)<.9 else Vector3.UP).normalized()
	var v := axis.cross(u)
	_braid.set_color(color)
	for j in 6:
		var n := u*cos(TAU*j/6.) + v*sin(TAU*j/6.)
		var m := u*cos(TAU*(j+1)/6.) + v*sin(TAU*(j+1)/6.)
		for pair in [[a,n],[b,n],[a,m],[a,m],[b,n],[b,m]]:
			_braid.set_normal(pair[1])
			_braid.add_vertex(pair[0]+pair[1]*rad)

func _deck(x: float,t: float,high := false) -> Vector3:
	var sag := 4.*t*(1.-t)
	var y := .22-3.12*sag
	if high:y+=1.15+.12*sag
	return Vector3(x,y,BANK+SPAN*t)

func _bridge_collision(a: Vector3,b: Vector3,width: float,height: float,offset: float):
	var planks := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(width,height,a.distance_to(b)+.045)
	planks.shape = box
	planks.position = a.lerp(b,.5)+Vector3.UP*offset
	planks.rotation.x = -atan2(b.y-a.y,b.z-a.z)
	stone_body.add_child(planks)

func _crossing():
	# Bring the approach pavement flush with the braided footway.
	for side in [-1.,1.]:
		var lip := _deck(0.,0. if side<0. else 1.)
		var toe: Vector3 = lip + Vector3.FORWARD * (-side) * 1.56
		toe.y = ground(toe.x,toe.z)-.08
		var slope: float = atan2(lip.y-toe.y,1.56)*side
		component(toe.lerp(lip,.5)-Vector3.UP*.096,Vector3(1.94,.22,1.65),"beam",false,slope)
		_bridge_collision(toe,lip,1.94,.22,-.094)
	for z in [BANK-.22,BANK+SPAN+.22]:
		for side in [-1.,1.]:
			component(Vector3(1.54*side,-1.4,z),Vector3(.91,6.52,1.58),"masonry")
			component(Vector3(1.54*side,1.72,z),Vector3(1.02,.41,1.74),"sun",false)
	hut(-8.,5.)
	bonfire(-3.76,6.8,.75,true)
	bonfire(3.65,50.,1.02)
	_braid.begin(Mesh.PRIMITIVE_TRIANGLES)
	var flax := Color("ab8751")
	var straw := Color("e5b76f")
	var tied := Color("6e4628")
	for i in 44:
		var t := i/44.
		var end := (i+1.)/44.
		_bridge_collision(_deck(0,t),_deck(0,end),1.78,.27,-.119)
		for side in [-1.,1.]:
			var x: float = side*.98
			_line(_deck(x,t,true),_deck(x,end,true),.105,flax)
			_line(_deck(x,t,true),_deck(x*.8,end),.027,tied)
			_line(_deck(x,t,true),_deck(x*.8,t),.034,straw)
			_line(_deck(x,t,true).lerp(_deck(x*.8,t),.59),
				_deck(x,end,true).lerp(_deck(x*.8,end),.59),.039,flax)
			_bridge_collision(_deck(x,t),_deck(x,end),.16,1.22,.58)
		for k in 6:
			var x := (k-2.5)*.295
			_line(_deck(x,t)-Vector3.UP*.156,_deck(x,end)-Vector3.UP*.156,.146,tied if k%2 else flax)
		for k in 7:
			var v := lerpf(t,end,k/7.)
			_line(_deck(-.85,v),_deck(.85,v),.069,flax.lerp(straw,rand(.04,.79)))
	var weave := MeshInstance3D.new()
	var fiber := StandardMaterial3D.new()
	fiber.vertex_color_use_as_albedo = true
	fiber.vertex_color_is_srgb = true
	fiber.roughness = .93
	fiber.cull_mode = BaseMaterial3D.CULL_DISABLED
	weave.mesh = _braid.commit()
	weave.material_override = fiber
	add_child(weave)
	# Far below the footway the river cuts a silver seam through the gorge.
	var flow := MeshInstance3D.new()
	var water := PlaneMesh.new()
	water.size = Vector2(264.,35.)
	flow.mesh = water
	flow.position = Vector3(0,-42.,BANK+SPAN*.5)
	var current := ShaderMaterial.new()
	current.shader = preload("res://world/rapids.gdshader")
	current.set_shader_parameter("eddies",preload("res://world/tex/sand_wet_c.webp"))
	flow.material_override = current
	add_child(flow)
	flow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _pursuit():
	for z in [69.,93.,113.,134.]:
		var side := 1. if z in [69.,113.] else -1.
		for i in 3:
			var x := road(z)+side*(i+1.25)*.89
			post(place("moss_rock"+str(i%2),x,z,rand(-PI,PI),.89,.21),.71,1.)
	bonfire(road(88.)-3.3,88.,.83)
	bonfire(road(71.)+3.4,71.,.56)
	bonfire(road(119.)+3.28,119.,.8)
	bonfire(-3.,153.,1.05)
	bonfire(4.,156.,.92)
