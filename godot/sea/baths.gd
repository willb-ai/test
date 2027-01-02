extends "res://sea/court.gd"
## Steam and pale stone at the end of a flooded causeway. The river
## surface, mounted actors, ripples and footfalls share the same section.
const THRONE := -82.
const STREAM := 68.
const CHANNEL := 1.32
var ford := ShaderMaterial.new()

func _ready():
	foundations(15111532)
	var turf := ShaderMaterial.new()
	turf.shader = preload("res://world/andes.gdshader")
	turf.set_shader_parameter("paving",preload("res://world/tex/flagstone_c.webp"))
	turf.set_shader_parameter("grass",preload("res://world/tex/grass_alpine_c.webp"))
	turf.set_shader_parameter("scree",preload("res://world/tex/pebbles_c.webp"))
	turf.set_shader_parameter("strata",preload("res://world/tex/cliff_c.webp"))
	field(Rect2i(-156,-172,312,320),_land,turf)
	ford.shader = preload("res://sea/ford.gdshader")
	ford.set_shader_parameter("turbulence",preload("res://sea/wash.png"))
	_pool(Vector3(0.,CHANNEL,STREAM),305.,24.)
	_hills()
	_ranks()
	_bath()
	finish()
	ridge(Vector2(-204,-194),.53,151.,73.,47.,26)
	ridge(Vector2(163,-194),-.23,153.,94.,59.,37)
	ridge(Vector2(-113,-318),-.17,481.,68.,25.,83)
	ridge(Vector2(-352,-354),.18,350.,120.,53.,123)
	ridge(Vector2(-226,58.),1.38,233.,97.,65.,477)
	ridge(Vector2(231,75.),-1.41,292.,99.,43.,327)

func _land(x: float,z: float) -> Vector4:
	var n := noise.get_noise_2d(x*.033,z*.031)
	var m := noise.get_noise_2d(x*.19,z*.14)
	var bank := smoothstep(4.8,11.6,absf(z-STREAM)+n*2.)
	var flank := smoothstep(41.,122.,absf(x))
	var hill := 1.35+smoothstep(4.,122.,absf(x))*(11.+n*4.6+m*1.19)
	hill += flank*(3.+n*12.+m)
	hill += 6.*smoothstep(83.,137.,z)
	# A gravel tongue on the west side emerges from darker, faster water.
	var bar := (1.-smoothstep(1.43,3.16,absf(x+4.27)))*(1.-bank)
	var y := .69+.061*m+bank*(hill+.25)+bar*.52
	var lane := 1.-smoothstep(2.1,5.,absf(x)+.44*m)
	var plaza := (1.-smoothstep(15.,21.,absf(x)))*(1.-smoothstep(-45.,-27.,z))
	y = lerpf(y,2.29,plaza)
	var basin := smoothstep(7.7,8.4,absf(x))*(1.-smoothstep(13.4,14.1,absf(x)))
	basin *= 1.-smoothstep(11.4,12.4,absf(z+68.5))
	y -= basin*.72
	var paving := maxf(plaza,lane*bank)
	return Vector4(y,paving,1.-bank,0.)

func _pool(pos: Vector3,w: float,d: float):
	var water := MeshInstance3D.new()
	var surface := PlaneMesh.new()
	surface.size = Vector2(w,d)
	surface.subdivide_width = int(w*.68)
	surface.subdivide_depth = int(d*.76)
	water.mesh = surface
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	water.material_override = ford
	water.position = pos
	add_child(water)

func _hills():
	var tufts: Array[Transform3D] = []
	var placements: Array[Transform3D] = []
	for side in [-1.,1.]:
		var s := float(side)
		for i in 470:
			var x := s*rand(3.41,32.)
			var z := rand(-37.,122.)
			if absf(z-STREAM)<6.: continue
			tufts.append(tuft(x,z,rand(.38,1.14)))
		for i in 29:
			var x := s*rand(9.2,58.)
			var z := STREAM+rand(-8.,8.)
			place("rock%d"%(i%2),x,z,rand(-PI,PI),rand(1.24,3.41),.24)
		for i in 21:
			for j in 15:
				var z := 52.-6.6*i+rand(-1.,1.)
				var x := s*(28.+5.6*j+rand(-1.6,1.6))
				if z< -30. and absf(x)<44.:continue
				var p := Vector3(x,ground(x,z)+.65,z)
				placements.append(Transform3D(Basis(Vector3.UP,rand(-.27,.27)),p))
	# One rock separates two visible crossings. No scattered blockers in
	# the rideable ford. The high pale gravel strip is the faster line.
	for i in 7:
		var x := rand(-.87,.87)
		var z := STREAM+rand(-1.3,1.3)
		place("rock%d"%(i%2),x,z,rand(-PI,PI),rand(1.61,2.56),.14)
	for i in 80:
		var x := rand(-6.12,-2.31)
		var z := STREAM+rand(-5.,5.)
		place("rock%d"%(i%2),x,z,rand(-PI,PI),rand(.14,.29),.05)
	blade_field(tufts)
	var tent := PrismMesh.new()
	tent.size = Vector3(4.45,3.49,4.4)
	var cotton := StandardMaterial3D.new()
	cotton.albedo_color = Color("c0aa90")
	cotton.albedo_texture = preload("res://world/tex/thatch_c.webp")
	cotton.roughness = .93
	var group := MultiMeshInstance3D.new()
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.mesh = tent
	batch.instance_count = placements.size()
	for i in placements.size():
		batch.set_instance_transform(i,placements[i])
	group.multimesh = batch
	group.material_override = cotton
	add_child(group)

func _ranks():
	var army := preload("res://sea/ranks.gd").new()
	add_child(army)
	for s in [-1.,1.]:
		for j in 15:
			for i in 46:
				var x := float(s)*(5.21+j*1.34+rand(-.063,.063))
				var z := 49.-i*1.61+rand(-.24,.24)
				var p := Vector3(x,ground(x,z)-.021,z)
				var tint := [Color("caaca5"),Color("b3bccc"),Color("cdbd9a"),Color("c1a7a2")]
				army.soldier(p,-s*1.36+rand(-.21,.21),rand(.94,1.07),tint[i%4])
	army.finish()

func _bath():
	var floor_y := 2.29
	wall(0.,-98.,21.,2.43,2.12,SHELL)
	wall(0.,-99.,24.,3.92,1.52,IRON)
	wall(-8.,-103.,6.32,8.13,3.,SHELL,true)
	wall(8.,-103.,6.32,8.13,3.,SHELL,true)
	for i in 5:
		vapour(Vector3(rand(-6.,5.),4.32,-97.),10.,7.,Color("ffd1a5"),.48)
	for side in [-1.,1.]:
		var s := float(side)
		wall(s*19.,-30.,27.,5.86,3.,SHELL,true)
		wall(s*7.,-30.,4.37,9.7,4.52,SHELL,true)
		wall(s*19.,-64.,5.63,5.26,63.,SHELL)
		wall(s*10.5,-88.,13.43,5.33,4.4,SHELL,true)
		for i in 5:
			wall(s*15.43,-45.-i*8.74,2.47,7.4,2.5,SHELL,true)
		_pool(Vector3(s*10.75,2.154,-68.5),7.62,25.5)
		for x in [7.65,13.9]:
			brick(Vector3(s*x,2.11,-68.5),.68,.46,24.,SHELL)
		for i in 6:
			var p := Vector3(s*rand(9.,12.),2.09,-57.2-4.24*i)
			vapour(p,rand(7.,12.),rand(4.,7.),Color("fff1db"),.62)
		for i in 5:
			var p := Vector3(s*5.05,2.28,-71.-3.32*i)
			brick(p,.76,.88,.76,IRON,.07)
			brick(p+Vector3.UP*.86,.63,3.31,.64,SHELL if i else OCHRE,.11)
			if i==0:
				brick(p+Vector3.UP*1.76,.63,.28,.68,IRON,.03)
			brick(p+Vector3.UP*4.17,.62,.15,.62,OCHRE)
		brick(Vector3(s*5.05,6.61,-77.6),.68,.44,14.23,IRON)
	# Dais and the low carved seat. Keep the back open to the west.
	brick(Vector3(0,floor_y-.03,THRONE-1.),8.5,.23,4.52,IRON,.08)
	brick(Vector3(0,floor_y+.19,THRONE-.57),5.58,.2,2.74,OCHRE,.09)
	brick(Vector3(0,floor_y+.39,THRONE-.1),1.08,.35,.78,ASH,.07)
	brick(Vector3(0,floor_y+.73,THRONE-.1),1.12,.11,.86,IRON,.065)
	brick(Vector3(0,floor_y+.51,THRONE-.49),1.1,1.08,.16,IRON,.09)
	brick(Vector3(0,floor_y+1.58,THRONE-.48),.97,.082,.21,OCHRE)
	for i in 13:
		var x := (i-6)*.79
		var edge := 6.94+absf(x)*.035
		brick(Vector3(x,edge,-77.6),.81,.118,14.4,SHELL if i%3 else OCHRE)
		brick(Vector3(x,edge-.23,-70.4),.83,.32,.071,IRON)
