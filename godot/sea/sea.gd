extends Node3D
## Pacific swell. One simulation clock drives displacement, wave run-up,
## disturbed water, boats and the passengers fixed to their decks.
signal crossing_finished
signal crossing_progress(ratio: float)
signal callout(text: String, seconds: float)
signal wave_impact

const SHIPS := {
	"balsa": preload("res://sea/balsa.glb"),
	"longboat": preload("res://sea/longboat.glb"),
	"caravel": preload("res://sea/caravel.glb")
}
const WOOD := preload("res://sea/timber.gdshader")
const CLOTH := preload("res://sea/sail.gdshader")
const OCEAN := preload("res://sea/ocean.gdshader")
const RIPPLE := preload("res://sea/wash.png")
const REEFS := [Vector3(0,-113,5.8),Vector3(-13,-175,8.4),Vector3(13,-229,7.1)]
const START := -43.0
const END := -306.0

var clock := 0.0
var landing_z := -8000.0
var manual := false
var boats: Array[Node3D] = []
var _material := ShaderMaterial.new()
var _spray := ShaderMaterial.new()
var _mesh := MeshInstance3D.new()
var _walker: Node3D
var _last_step := Vector3.ZERO
var _step_time := 0.0
var _wet := false
var _skiff_speed := 0.
var _skiff_pos := Vector2.ZERO
var _water_ring := Vector4(0,500,0,0)
var _strokes := [Vector4(0,500,0,0),Vector4(0,500,0,0)]
var _oars
var _camera: Camera3D
var _captain: Node3D
var _escort: Node3D
var _follower: Node3D
var _collisions := {}
var _cloths := {}
var _timbers := {}
var _surge := 0.0
var _velocity := 0.0
var _reef_time := 0.
var _sailing := false
var _rudder := 0.0
var _heading := 0.0
var _t := 0.0
var _canvas: ShaderMaterial
var _warning := 0
var helmed := false
var vessel: Node3D
var branch := 0
var rescue_look := 0.
var current := .0
var best_run := .0
var _run := .0
var _fov := 55.
var _lens := .0
var passenger_seats: Array[Node3D] = []

func _ready() -> void:
	_mesh.name = "Pacific"
	_mesh.mesh = _grid()
	_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_mesh.extra_cull_margin = 4.0
	_material.shader = OCEAN
	_material.set_shader_parameter("ripples",RIPPLE)
	_material.set_shader_parameter("landing_z",landing_z)
	_material.set_shader_parameter("reef_a",REEFS[0])
	_material.set_shader_parameter("reef_b",REEFS[1])
	_material.set_shader_parameter("reef_c",REEFS[2])
	_mesh.material_override = _material
	add_child(_mesh)
	_spray.shader = preload("res://sea/spindrift.gdshader")
	_spray.render_priority = 1
	_spray.set_shader_parameter("bubbles",RIPPLE)
	_spill(0.)
	if landing_z> -1000.:
		_spill(landing_z)

# Static seeds, two draw calls per shore. Vertex motion comes from the
# same travelling phase as the water. No per-frame allocations or emitters.
func _spill(coast: float):
	var rng := RandomNumberGenerator.new()
	rng.seed = 1527
	for spray in [false,true]:
		var count := 2592 if spray else 432
		var strip := PlaneMesh.new()
		strip.subdivide_depth = 0 if spray else 6
		strip.subdivide_width = 0 if spray else 1
		var batch := MultiMesh.new()
		batch.transform_format = MultiMesh.TRANSFORM_3D
		batch.use_custom_data = true
		batch.mesh = strip
		batch.instance_count = count
		for i in count:
			var x := 147.*(float(i)+rng.randf()*.71)/count-73.5
			batch.set_instance_transform(i,Transform3D(Basis.IDENTITY,Vector3(x,0,coast)))
			batch.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),rng.randf(),1. if spray else 0.))
		var spray_mesh := MultiMeshInstance3D.new()
		spray_mesh.multimesh = batch
		spray_mesh.material_override = _spray
		spray_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		spray_mesh.custom_aabb = AABB(Vector3(-76.,-2.,coast-22.),Vector3(152.,5.,44.))
		add_child(spray_mesh)

# A fixed grid prevents the waterline from jumping between sets of vertices
# when the camera pans. Triangles tighten to 21 cm along each active beach.
# Two seams of fast water split round the black stack. Bake their centres
# into the ocean grid. Steering and the streaks in the shader use this same
# curve, so a visible run is always a real one.
static func seams(d: float) -> Vector2:
	var west := -14.-14.5*smoothstep(88.,151.,d)+17.*smoothstep(181.,233.,d)
	var east := 15.+2.*sin(.061*d)-26.*smoothstep(156.,218.,d)
	return Vector2(west,east)*(1.-smoothstep(232.,288.,d))

func _grid() -> ArrayMesh:
	var xs := PackedFloat32Array()
	var zs := PackedFloat32Array()
	for i in range(-134,135):
		var t := float(i)/134.0
		xs.append(72.0*t+signf(t)*(122.0*pow(absf(t),8.0)+1762.0*pow(absf(t),25.0)))
	var z := 6.0
	while z > -2000.0:
		zs.append(z)
		var dist := minf(absf(z),absf(z-landing_z))
		z -= .21+1.55*smoothstep(10.,44.,dist)+maxf(0.,-z-355.)*.12
	var positions := PackedVector3Array()
	var channels := PackedVector2Array()
	var ix := PackedInt32Array()
	var w := xs.size()
	positions.resize(w*zs.size())
	channels.resize(w*zs.size())
	ix.resize((w-1)*(zs.size()-1)*6)
	var q := 0
	for j in zs.size():
		var course := seams(-zs[j])
		for i in w:
			var k := i+j*w
			positions[k] = Vector3(xs[i],0,zs[j])
			channels[k] = course
			if i and j:
				ix[q] = k-w-1
				ix[q+1] = k-1
				ix[q+2] = k-w
				ix[q+3] = k-1
				ix[q+4] = k
				ix[q+5] = k-w
				q += 6
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = positions
	arr[Mesh.ARRAY_TEX_UV] = channels
	arr[Mesh.ARRAY_INDEX] = ix
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arr)
	return mesh

func shore_z(x: float) -> float:
	return -65.0*smoothstep(75.,115.,absf(x))+90.*smoothstep(142.,164.,absf(x))

# The same breaking wave drives the shader, the traveller's feet, the
# pennant and the five trim samples on each boat. See swell.gdshaderinc.
func _phase(x: float) -> float:
	return .85*clock+.57*sin(.072*x+.21*clock)+.31*sin(.157*x-.29*clock+.52)+.144*sin(.49*x+.32*clock+1.5)

func _power(x: float) -> float:
	return .87+.13*sin(.187*clock+.09*x)+.075*sin(.362*x-.37*clock)

func runup_at(x: float) -> float:
	var phase := _phase(x)
	var wash := .5+.5*cos(phase-1.19+.24*cos(phase-.46))
	var fingers := .16*sin(1.96*x+.62*clock)+.09*sin(3.27*x-1.49*clock)
	return -1.12+4.55*_power(x)*wash+fingers

func height_at(x: float,z: float) -> float:
	var s := minf(shore_z(x)-z,z-landing_z)
	var t := clock
	var offshore := .0
	if s>12.:
		offshore = (.325*sin(.143*z+.054*x-1.24*t)
			+.145*sin(.214*z-.106*x-1.52*t+.7)
			+.083*sin(.29*x+.119*z-1.75*t)
			+.044*sin(.34*z-.27*x-2.1*t)
			+.029*sin(.61*z+.155*x-2.37*t))
		offshore *= 1.-smoothstep(340.,600.,s)
	if s>=31.:
		return offshore
	var swash := .08*runup_at(x)
	if s<=1.5:
		return swash
	var angle := _phase(x)+.35*s
	var wave := .5+.5*cos(angle-.48*(1.-cos(angle)))
	var lip := pow(wave,8.)
	var crest := _power(x)*(.72*lip+.29*wave)-.195
	var bore := lerpf(swash,maxf(-.052*s,crest),smoothstep(1.5,7.,s))
	return lerpf(bore,offshore,smoothstep(12.,31.,s))

func light(direction: Vector3,cool := 0.):
	_material.set_shader_parameter("silver",cool)
	_material.set_shader_parameter("sun",direction.normalized())

func watch_feet(player: Node3D) -> void:
	_walker = player
	_last_step = _walker.global_position

func spawn_boat(kind: String, at: Vector3, yaw: float = 0.) -> Node3D:
	var boat := Node3D.new()
	boat.name = kind.capitalize()
	add_child(boat)
	boat.position = at
	boat.rotation.y = yaw
	var model: Node3D = SHIPS[kind].instantiate()
	boat.add_child(model)
	boat.set_meta("kind",kind)
	if kind=="longboat":
		_skiff_pos = Vector2(at.x,at.z)
		var crew := preload("res://sea/oars.gd").new()
		crew.name = "Oars"
		boat.add_child(crew)
		_oars = crew
	# Reuse one material per type of sail across the flotilla.
	for node in model.find_children("*","MeshInstance3D",true,false):
		var part: MeshInstance3D = node
		if part.name.begins_with("flames"):
			part.visible = false
		var paint: StandardMaterial3D = part.mesh.surface_get_material(0)
		paint.vertex_color_use_as_albedo = true
		var is_flag := part.name.begins_with("flag")
		if not is_flag and not part.name.begins_with("sail"):
			if not _timbers.has(paint):
				var timber := ShaderMaterial.new()
				timber.shader = WOOD
				timber.set_shader_parameter("grain",paint.albedo_texture)
				timber.set_shader_parameter("scanned",paint.albedo_texture!=null)
				timber.set_shader_parameter("salt",RIPPLE)
				timber.set_shader_parameter("hull",part.name=="tex_hull")
				timber.set_shader_parameter("gilded",part.name in ["gold","steel"])
				timber.set_shader_parameter("lamp",part.name=="glow")
				_timbers[paint] = timber
			part.material_override = _timbers[paint]
			continue
		if not _cloths.has(paint):
			var shader := ShaderMaterial.new()
			shader.shader = CLOTH
			shader.set_shader_parameter("weave",paint.albedo_texture)
			shader.set_shader_parameter("pennant",is_flag)
			shader.set_shader_parameter("salt",RIPPLE)
			_cloths[paint] = shader
		part.material_override = _cloths[paint]
		if not is_flag and kind == "balsa" and not _canvas:
			_canvas = part.material_override.duplicate()
			part.material_override = _canvas
	boats.append(boat)
	_float_hull(boat,1.)
	return boat

func _float_hull(boat: Node3D,dt: float) -> void:
	# Average the waterplane at bow, stern, both beams and keel. Limit the
	# response of a heavy caravel and beach the smaller boats on falling water.
	var kind: String = boat.get_meta("kind")
	var ship := kind=="caravel"
	var boat_small := kind=="longboat"
	var y := boat.rotation.y
	var fx := sin(y)
	var fz := cos(y)
	var p := boat.position
	var length := 7.3 if ship else (2.45 if boat_small else 4.5)
	var half_width := 2.5 if ship else (.9 if boat_small else 2.05)
	var bow := height_at(p.x+length*fx,p.z+length*fz)
	var aft := height_at(p.x-length*fx,p.z-length*fz)
	var right := height_at(p.x+half_width*fz,p.z-half_width*fx)
	var left := height_at(p.x-half_width*fz,p.z+half_width*fx)
	var center := height_at(p.x,p.z)
	# Match the visible silhouettes with water contact and reflected shade.
	var envelope := Vector4(p.x,p.z,fx,fz)
	if ship:_material.set_shader_parameter("caravel",envelope)
	if boat_small:_material.set_shader_parameter("dinghy",envelope)
	if boat==_escort:_material.set_shader_parameter("port",envelope)
	if boat==_follower:_material.set_shader_parameter("starboard",envelope)
	var rest := ((bow+aft)*.48+(right+left)*.52+center)/3.
	var rate := 1.-exp(-dt*(3.5 if ship else 13.))
	var sway := .67 if ship else .9
	var heel := _rudder*.031+_surge*.005 if boat==vessel else 0.
	var pitch := atan2(aft-bow,length*2.)*sway
	var roll := atan2(right-left,half_width*2.)*sway+heel
	if boat_small:
		# Settle onto the actual beach grade as the supporting water
		# drains away. Blend back to free pitch when the next bore lifts us.
		rest = maxf(rest,maxf(center-.23,maxf(bow,aft)-.43))+.06
		var seat := .305+.08*(p.z-shore_z(p.x))
		var weight := 1.-smoothstep(seat-.08,seat+.21,rest)
		pitch = lerpf(pitch,-atan(.08*fz),weight)
		roll = lerpf(roll,-atan(.08*fx),weight)
		rest = maxf(rest,seat)
	elif not ship:
		rest = maxf(rest,maxf(center-.14,maxf(bow,aft)-.31))+.06
	boat.rotation.x = lerpf(boat.rotation.x,pitch,rate)
	boat.rotation.z = lerpf(boat.rotation.z,roll,rate)
	boat.position.y = lerpf(p.y,rest,rate)
	if boat_small:
		# A crest at the stern can drive just the bow into the sand.
		# Constrain the keel at several stations rather than only amidships.
		if p.z> -8.:
			for i in range(-5,6):
				var z := i*.5
				var offset := boat.basis*Vector3(0.,-.32+.75*pow(absf(z/3.2),5.),z)
				var bottom := .08*(p.z+offset.z-shore_z(p.x+offset.x))
				boat.position.y = maxf(boat.position.y,bottom-offset.y-.015)
		var pos := Vector2(p.x,p.z)
		var speed := (pos-_skiff_pos).dot(Vector2(fx,fz))/maxf(.001,dt)
		_skiff_speed = lerpf(_skiff_speed,clampf(speed,-4.,4.),rate)
		_skiff_pos = pos
		_material.set_shader_parameter("skiff_frame",boat.global_transform.affine_inverse())
		_material.set_shader_parameter("skiff_speed",_skiff_speed)
		_spray.set_shader_parameter("dinghy",envelope)

func _oar_wash(dt: float) -> void:
	if not is_instance_valid(_oars):
		return
	for i in 2:
		var ring: Vector4 = _strokes[i]
		if ring.w>0.:
			ring.z += dt*1.14
			ring.w = maxf(.0,ring.w-dt*1.17)
		if _oars.crew.has(i) and _oars.age[i]>.49:
			var blade: Vector3 = _oars.gear[i].to_global(Vector3(0.,3.19,0.))
			var h := height_at(blade.x,blade.z)
			if h>blade.y and h>.08*(blade.z-shore_z(blade.x)):
				# Keep the disturbed patch under the submerged blade. It
				# separates into a vortex once the rower clears the water.
				var amount := minf(1.,(h-blade.y)*5.+.37)
				ring = Vector4(blade.x,blade.z,.14,maxf(ring.w,amount))
		_strokes[i] = ring
		_material.set_shader_parameter("blade_a" if not i else "blade_b",ring)

func _foot_wash(dt: float) -> void:
	if _water_ring.w>0.:
		_water_ring.z += dt*1.4
		_water_ring.w = maxf(.0,_water_ring.w-dt*1.27)
		_material.set_shader_parameter("feet",_water_ring)
	if not is_instance_valid(_walker) or not _walker.visible:
		return
	var pos := _walker.global_position
	_step_time -= dt
	var wet := height_at(pos.x,pos.z)>pos.y+.027
	if wet and (not _wet or (_step_time<0. and pos.distance_to(_last_step)>.49)):
		_water_ring = Vector4(pos.x,pos.z,.14,1.0)
		_step_time = .27
		_last_step = pos
		wave_impact.emit()
	_wet = wet

func _process(dt: float) -> void:
	if not manual:
		advance(dt)

func advance(dt: float) -> void:
	clock += dt
	_material.set_shader_parameter("clock",clock)
	_spray.set_shader_parameter("clock",clock)
	if _sailing:
		var helm := float(Input.is_physical_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT))-float(Input.is_physical_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
		var wind := float(Input.is_physical_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))-float(Input.is_physical_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN))
		if absf(helm)+absf(wind)>.0:helmed = true
		if helmed:_steer(dt,helm,wind)
	else:
		_foot_wash(dt)
		_oar_wash(dt)
	for boat in boats:
		if is_instance_valid(boat) and boat.visible:
			_float_hull(boat,dt)

func _seat(boat: Node3D, x: float, z: float) -> Node3D:
	var pivot := Node3D.new()
	boat.add_child(pivot)
	pivot.position = Vector3(x,.83,z)
	return pivot

func start_crossing(camera: Camera3D, captain: Node3D = null) -> void:
	for ship in boats:
		if is_instance_valid(ship):
			ship.visible = false
	_camera = camera
	_fov = camera.fov
	_captain = captain
	vessel = spawn_boat("balsa",Vector3(0,0,START),PI)
	if captain != null:
		var helm := _seat(vessel,.39,-4.06)
		if captain.get_parent():
			captain.reparent(helm,false)
		else:
			helm.add_child(captain)
		captain.position = Vector3.ZERO
		captain.rotation = Vector3.ZERO
	_escort = spawn_boat("balsa",Vector3(-41.,0.,START-29.),PI)
	_follower = spawn_boat("balsa",Vector3(40.,0.,START-13.),PI)
	passenger_seats = [_seat(vessel,-1.43,-2.8),_seat(vessel,1.56,1.82),
		_seat(_escort,.4,-4.),_seat(_escort,-1.4,1.),_seat(_follower,.4,-4.)]
	_sailing = true
	_velocity = 0.
	_steer(0.,0.,0.)

func disembark():
	if _captain:_captain.visible = false
	for i in [0,1]:passenger_seats[i].visible = false

func clean_passage() -> bool:
	return best_run>5. and _collisions.is_empty()

func reef_sail(seconds: float):
	_reef_time = seconds
	_surge = 1.

func _steer(dt: float,helm: float,wind: float) -> void:
	_t += dt
	var p := vessel.position
	var ratio := clampf((p.z-START)/(END-START),0.,1.)
	var bay := smoothstep(.755,.9,ratio)
	var correction := -smoothstep(23.,36.,absf(p.x))*signf(p.x)
	var pull := lerpf(clampf(helm+correction*1.6,-1.,1.),clampf(-p.x*.13,-1.,1.),bay)
	_rudder = lerpf(_rudder,pull,1.-exp(-dt*3.5))
	_heading = lerpf(_heading,_rudder*.77,1.-exp(-dt*3.25))
	_surge = maxf(0.,_surge-dt)
	var seams_now := seams(-p.z)
	var channel := 0 if absf(seams_now.x-p.x)<absf(seams_now.y-p.x) else 1
	var cross := seams_now[channel]-p.x
	var gate := smoothstep(52.,88.,-p.z)*(1.-smoothstep(236.,267.,-p.z))
	var tangent := (seams(-p.z+4.)[channel]-seams_now[channel])*.25
	current = gate*(1.-smoothstep(1.8,7.5,absf(cross)))
	var lift := current*smoothstep(-.62,.4,wind)*maxf(0.,cos(_heading-atan(tangent)))
	p.x += lift*(tangent*1.85+cross*.23)*dt
	if lift>.45:
		_run += dt
		best_run = maxf(best_run,_run)
	else:
		_run = 0.
	var speed := (6.35+2.4*wind+3.51*lift)*(1.-bay*.48)
	_reef_time = maxf(0.,_reef_time-dt)
	if _reef_time>0.:
		speed = 3.
	_velocity = lerpf(_velocity,speed,1.-exp(-dt*1.38))
	vessel.rotation.y = PI-_heading
	if _captain:
		_captain.rotation.y = -_rudder*.48
	if _canvas:
		_canvas.set_shader_parameter("spilling",clampf((6.35-_velocity)*.33,-.55,1.))
	p += Vector3(sin(_heading),0.,-cos(_heading))*dt*_velocity
	if _warning==0 and p.z< -66.:
		_warning = 1
		callout.emit("Ride the silver water round the rock!",3.)
	for i in REEFS.size():
		var rock: Vector3 = REEFS[i]
		var delta := Vector2(p.x-rock.x,p.z-rock.y)
		var prior := vessel.position.x-rock.x
		var limit := rock.z+3.5
		if delta.length() >= limit:
			continue
		var side := signf(delta.x)
		if absf(prior)<.22 and absf(delta.x)<.37 and _collisions.has(i):
			side = _collisions[i]
		if is_zero_approx(side):
			side = -1.
		if not _collisions.has(i):
			_collisions[i] = side
			wave_impact.emit()
			_surge = 1.
			_velocity = 1.5
			callout.emit("Hands to the poles! Push her clear!",2.)
		# A glancing strike loses way. The crew poles us along the edge,
		# never through the reef. No invisible walls and no restart cut.
		p.x = rock.x+side*maxf(absf(prior)+dt*3.6,absf(p.x-rock.x))
		if delta.y>0.:
			p.z = maxf(p.z,rock.y+sqrt(maxf(0.,limit*limit-pow(p.x-rock.x,2.))))
		else:
			p.x = rock.x+side*maxf(absf(p.x-rock.x),sqrt(maxf(0.,limit*limit-delta.y*delta.y)))
		_heading = lerpf(_heading,side*.72,minf(1.,dt*6.))
	if branch==0 and p.z< -120.:
		branch = -1 if p.x<0. else 1
	vessel.position = p
	# The two pilots know their own channels. They are independent of our helm.
	var lead := minf(1.,(_t*6.71+30.)/(START-END))
	var trail := minf(.99,(_t*6.37+14.)/(START-END))
	_escort.position.x = -41.-2.1*sin(lead*7.)
	_escort.position.z = lerpf(START,END-2.,lead)
	_follower.position.x = 40.+1.9*cos(trail*9.)
	_follower.position.z = lerpf(START,END,trail)
	_escort.rotation.y = PI+atan(.056*cos(lead*7.))
	_follower.rotation.y = PI+atan(.065*sin(trail*9.))
	_material.set_shader_parameter("hull",Vector4(p.x,p.z,sin(_heading),-cos(_heading)))
	_material.set_shader_parameter("speed",_velocity)
	# Offset the chase camera enough to see the channel past the sail. The
	# horizon stays level even while the deck pitches in the cross swell.
	var ahead := Vector3(sin(_heading*.57),0.,-cos(_heading*.57))
	var side := Vector3(-ahead.z,0.,ahead.x)
	var target := Vector3(p.x,.0,p.z)
	_lens = lerpf(_lens,lift,1.-exp(-dt*1.64))
	_camera.fov = _fov+4.8*_lens
	var shift := 8.-18.*rescue_look
	var eye := target-ahead*16.+side*shift+Vector3.UP*(8.2+rescue_look*1.74+.12*sin(_t*1.8))
	_camera.global_position = eye+Vector3.UP*_surge*.18*sin(_t*27.)
	_camera.look_at(target+ahead*8.5+Vector3.UP*2.25)
	crossing_progress.emit(ratio)
	if ratio>=1.:
		_sailing = false
		_camera.fov = _fov
		_material.set_shader_parameter("speed",.0)
		crossing_finished.emit()
