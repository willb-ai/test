extends "res://world/land.gd"
## View from Carmenca. The main court is a long shallow bowl between
## residential terraces. The gold enclosure shares its ceremonial axis.
const CITY := preload("res://city/andes.gd")
const HOUSEHOLD := preload("res://world/panaca.gd")
const RIVER := preload("res://world/rapids.gdshader")
var city := CITY.new()
var grain
var seats
var flame_seats: Array[Vector3] = []

func _ready():
	begin_land(153315)
	add_child(city)
	var turf := ShaderMaterial.new()
	turf.shader=preload("res://world/andes.gdshader")
	turf.set_shader_parameter("paving",preload("res://world/tex/flagstone_c.webp"))
	turf.set_shader_parameter("grass",preload("res://world/tex/grass_alpine_c.webp"))
	turf.set_shader_parameter("scree",preload("res://world/tex/sand_fine_c.webp"))
	turf.set_shader_parameter("strata",preload("res://world/tex/cliff_c.webp"))
	field(Rect2i(-120,-112,240,288),_terrain,turf)
	ridge(Vector2(0.,251.),0.,370.,80.,49.,171)
	ridge(Vector2(0.,418.),0.,496.,177.,86.,38)
	ridge(Vector2(-212.,56.),1.4,310.,117.,113.,218)
	ridge(Vector2(214.,53.),1.7,341.,119.,97.,314)
	ridge(Vector2(15.,-161.),.05,326.,101.,132.,97)
	_hill()
	_court()
	_enclosure()
	_roofs()
	city.finish()
	vegetation()

func _terrain(x: float,z: float) -> Vector4:
	var n := noise.get_noise_2d(x*.024,z*.024)
	var fine := noise.get_noise_2d(x*.23,z*.23)
	var a := absf(x)
	var foot := 1.-smoothstep(-74.,-10.,z)
	var flanks := smoothstep(67.,111.,a)
	var end := smoothstep(117.,167.,z)
	var hump := smoothstep(3.4,22.,a)*foot
	var h := 24.*foot+(n*14.+fine)*hump+flanks*(38.+n*21.)+end*(21.+n*9.)
	h += fine*.14*foot
	var road := 1.-smoothstep(2.,4.,a+fine)
	var paving := smoothstep(-12.,-9.,z)*(1.-smoothstep(98.,119.,z))
	var sand := paving*(1.-smoothstep(13.,23.,a))*smoothstep(4.,11.,z)*(1.-smoothstep(32.,43.,z))
	return Vector4(h,maxf(road,paving)*(1.-smoothstep(64.,70.,a)),sand,0.)

func at(x: float,z: float) -> Vector3:
	return Vector3(x,ground(x,z),z)

func _hill():
	var blades: Array[Transform3D] = []
	for i in 2440:
		var z := rand(-92.,-11.)
		var x := rand(2.32,19.) * (1 if i%2 else -1)
		blades.append(tuft(x,z,rand(.29,.82)))
	blade_field(blades)
	for i in 130:
		var s := rand(.62,1.18)
		var z := rand(-86.,120.)
		var x := (rand(20.,98.) if z< -16. else rand(72.,111.))*(1 if i%2 else -1)
		post(place("polylepis"+str(i%2),x,z,rand(-PI,PI),s,.27),s*.4,s*3.)
	for side in [-1.,1.]:
		var x: float = 4.6*side
		for k in 9:
			var z := -67.+k*6.
			var pos := at(x,z)
			city.terrace(pos-Vector3.UP*4.1,1.37,6.,5.)
			if k in [0,3,6]:
				city.processional(pos+Vector3.UP*1.21,PI+side*.32,4.23 if k==0 else 3.94,k==3)
			if k%2==0:
				_piece("base",pos+Vector3.UP*1.06,Vector3(1.52,.39,1.53))
				_piece("gold",pos+Vector3.UP*1.22,Vector3(1.55,.063,1.56))
	# Masonry sluice and two stone crossings on the upper court.
	for k in [Vector2(-6.,6.),Vector2(10.,19.),Vector2(25.,38.)]:
		var size: float = k.y-k.x
		var mid: float = (k.x+k.y)*.5
		for side in [-1.,1.]:
			var x: float = side*13.
			_piece("coal",Vector3(x,.022,mid),Vector3(1.36,.04,size))
			var channel := MeshInstance3D.new()
			var water := PlaneMesh.new()
			water.size = Vector2(1.32,size)
			var flow := ShaderMaterial.new()
			flow.shader=RIVER
			flow.set_shader_parameter("eddies",preload("res://world/tex/sand_wet_c.webp"))
			channel.mesh=water
			channel.material_override=flow
			channel.position=Vector3(x,.058,mid)
			add_child(channel)
			for lip in [-.76,.76]:
				_piece("base",Vector3(x+lip,.08,mid),Vector3(.22,.16,size))

func _piece(style: String,p: Vector3,size: Vector3,rot := Vector3.ZERO,collide := false):
	city._frame=Transform3D.IDENTITY
	city._part(style,p,size,rot,collide)

func _court():
	city.gate(Vector3(0,0,-8),14.,5.9)
	for side in [-1.,1.]:
		var east: bool = side>0
		var yaw: float = -side*PI*.5
		city.wall(Vector3(22.*side,0,-8),30.,3.6)
		city.hall(Vector3(21.*side,0,6.),17.,11.,yaw,east)
		city.hall(Vector3(23.*side,0,28.),21.,15.,yaw,true)
		city.wall(Vector3(16.*side,0,42.),18.,4.32)
		city.hall(Vector3(33.*side,0,50.),11.,19.,PI,true)
		city.hall(Vector3(32.*side,0,74.),23.,15.,yaw,false)
		city.gate(Vector3(39.*side,0,18.),9.,4.,yaw)
		city.terrace(Vector3(54.*side,0,46.),24.,112.,5.65)
		city.terrace(Vector3(65.*side,5.65,46.),5.2,112.,4.1)
		for i in 7:
			city.house(Vector3(52.*side,5.65,-1.+14.8*i),rand(8.,12.),rand(7.,13.),yaw)
		for k in 10:
			city.house(Vector3(65.*side,9.75,-5.+11.*k),rand(6.4,9.3),rand(5.,7.),yaw)
		for k in 5:
			city.house(Vector3(side*(14.+11.*k),4.,109.),rand(7.,9.),9.,PI)
		for i in 6:
			var z := 3.+i*6.2
			var x: float = side*9.72
			_piece("base",Vector3(x,.29,z),Vector3(2.65,.58,2.82),Vector3.ZERO,true)
			_piece("cloth",Vector3(x,.57,z),Vector3(2.72,.09,2.9))
			for j in [-1.,1.]:
				var off: float = 1.18*j
				_piece("oak",Vector3(x+.91*side,2.,z+off),Vector3(.13,3.,.13))
				_piece("gold",Vector3(x+.91*side,3.46,z+off),Vector3(.2,.35,.2))
			_piece("cloth",Vector3(x,3.18,z),Vector3(3.37,.16,3.12))
			_piece("gold",Vector3(x,3.06,z),Vector3(3.43,.09,3.18))
			for j in 8:
				var p := Vector3(x-1.63*side,2.92,z-1.45+.412*j)
				_piece("cloth",p,Vector3(.07,.29,.34))
	# Emperors carried out by their households, wrapped in woven regalia.
	seats = HOUSEHOLD.new()
	add_child(seats)
	seats.court()
	city.terrace(Vector3(0,0,111.),136.,16.,4.)
	city.hall(Vector3(0,4.,111.),15.,10.,PI,true)
	bonfire(-5.21,21.,.84)
	bonfire(5.21,21.,.84)
	for n in 7:
		var x := rand(-21.,-16.)
		var z := rand(16.4,16.95)
		place("basket",x,z,rand(0.,TAU))
	# Capture the blaze on the upper roof without ever colliding at ground level.
	for i in 8:
		var x := -18.4-i*.72
		flame_seats.append(Vector3(x,9.1-.51*absf(x+23.),20.8+i*1.85))

func _enclosure():
	city.gate(Vector3(0,0,42.),14.,6.8)
	for side in [-1.,1.]:
		for i in 3:
			var z := 47.+i*8.
			var x: float = side*12.
			city.wall(Vector3(x,0,z),7.9,3.6,.82,PI*.5)
			_piece("gold",Vector3(x,3.04,z),Vector3(.91,.25,7.86))
			_piece("base",Vector3(4.97*side,.14,z+1.35),Vector3(4.93,.28,5.65),Vector3.ZERO,true)
			_piece("gold",Vector3(4.97*side,.29,z+1.35),Vector3(4.96,.028,5.68))
			_piece("coal",Vector3(4.97*side,.315,z+1.35),Vector3(4.68,.04,5.43))
		for i in 5:
			var z := 47.+9.*i
			var x: float = 17.*side
			_piece("base",Vector3(x,1.6,z),Vector3(2.55,3.2,2.6),Vector3.ZERO,true)
			_piece("gold",Vector3(x,3.25,z),Vector3(2.72,.31,2.75))
		city.hall(Vector3(15.*side,0,94.),24.,12.,PI,true)
	city.hall(Vector3(0,0,78.),23.5,16.,PI,true)
	city.hall(Vector3(0,0,94.),5.8,12.,PI,true)
	for i in 18:
		var x := -11.45+i*1.34
		_piece("gold",Vector3(x,4.49,69.94),Vector3(1.28,.44,.12))
	grain = seats.garden()

func _roofs():
	# Thin streams of cooking smoke between houses, all drawn in two systems.
	var material := StandardMaterial3D.new()
	material.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	material.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES
	material.vertex_color_use_as_albedo=true
	var gradient := GradientTexture2D.new()
	gradient.fill=GradientTexture2D.FILL_RADIAL
	gradient.fill_from=Vector2(.5,.5)
	gradient.fill_to=Vector2(.5,0.)
	gradient.gradient=Gradient.new()
	gradient.gradient.colors=PackedColorArray([Color(1.,.84,.76,.64),Color(1.,.9,.87,0)])
	material.albedo_texture=gradient
	for side in [-1.,1.]:
		var smoke := CPUParticles3D.new()
		smoke.mesh=QuadMesh.new()
		smoke.mesh.material=material
		smoke.emission_shape=CPUParticles3D.EMISSION_SHAPE_BOX
		smoke.emission_box_extents=Vector3(1.,.45,32.)
		smoke.position=Vector3(side*55.,11.,46.)
		smoke.amount=145
		smoke.preprocess=4.
		smoke.lifetime=6.
		smoke.scale_amount_min=2.3
		smoke.scale_amount_max=6.6
		smoke.direction=Vector3(.27,1.,.28)
		smoke.gravity=Vector3(.84,.48,.09)
		smoke.initial_velocity_min=1.6
		smoke.spread=18.
		smoke.initial_velocity_max=2.1
		smoke.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(smoke)
