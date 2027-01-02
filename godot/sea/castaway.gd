extends Node3D
## A survivor on a broken raft. The red cloth is a physical signal.
## The control is the same S used to ease the sail on the open water.
const WRECK := Vector2(-27.,-150.)
const SEAT := Vector3(1.64,.83,-2.16)
var sailor
var wreck := Node3D.new()
var pennant := MeshInstance3D.new()
var rope := MeshInstance3D.new()
var water
var aboard := false
var hauling := false
var haul_time := 0.
var _from := Vector3.ZERO
var _grip: Node3D

func _box(p: Vector3,size: Vector3,mat: Material):
	var part := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = size
	part.mesh = shape
	part.material_override = mat
	wreck.add_child(part)
	part.position = p

func setup(sea,actor):
	water = sea
	sailor = actor
	add_child(wreck)
	add_child(sailor)
	sailor.play("point")
	_grip = sailor.mount("L")
	var wood := StandardMaterial3D.new()
	wood.albedo_texture = preload("res://world/tex/wood_c.webp")
	wood.albedo_color = Color("ac7754")
	for i in 5:
		_box(Vector3(.0,.04,float(i-2)*.22),Vector3(2.61-.16*(i%3),.19,.214),wood)
	for d in [-.71,.71]:
		_box(Vector3(d,.151,0),Vector3(.12,.079,1.19),wood)
	_box(Vector3(-.92,1.47,.04),Vector3(.061,2.9,.064),wood)
	var cloth := StandardMaterial3D.new()
	cloth.cull_mode = BaseMaterial3D.CULL_DISABLED
	cloth.albedo_color = Color("de2214")
	cloth.emission_enabled = true
	cloth.emission = Color("891412")
	var flag := QuadMesh.new()
	flag.size = Vector2(1.58,.72)
	pennant.mesh = flag
	pennant.material_override = cloth
	wreck.add_child(pennant)
	pennant.position = Vector3(-1.71,2.51,.04)
	var line := CylinderMesh.new()
	line.top_radius = .032
	line.bottom_radius = .032
	line.height = 1.
	line.radial_segments = 6
	line.rings = 1
	rope.mesh = line
	rope.material_override = wood
	rope.visible = false
	add_child(rope)
	_drift(.0)

func _drift(dt: float):
	var dir := float(water.clock)
	
	var slip: float = water.vessel.position.x-WRECK.x
	var near := 1.-smoothstep(2.,13.,absf(water.vessel.position.z-WRECK.y))
	var gap := -near*clampf(5.2-slip,.0,10.)
	var wave: float = water.height_at(WRECK.x+gap,WRECK.y)
	wreck.position = Vector3(WRECK.x+gap,wave,WRECK.y)
	wreck.rotation = Vector3(.069*sin(dir*1.96),-.42+.09*sin(.83*dir),.095*cos(dir*.84))
	pennant.scale.x = .86+.14*sin(dir*6.8)
	pennant.position.x = -.92-.79*pennant.scale.x
	pennant.rotation.x = .29*sin(dir*7.)
	pennant.rotation.z = .07*sin(dir*5.)
	if not hauling:
		sailor.position = wreck.position+Vector3(.16,.145,.0)
		sailor.rotation.y = lerp_angle(sailor.rotation.y,.52,dt*2.)

func advance(dt: float, slow: bool) -> bool:
	if aboard:
		_drift(dt)
		return false
	var hull: Node3D = water.vessel
	_drift(dt)
	var dist := hull.position.distance_to(wreck.position)
	if not hauling:
		if not slow or dist>12. or hull.position.z<WRECK.y-2.5:return false
		hauling = true
		_from = sailor.position
		sailor.play("kneel")
		rope.visible = true
		return true
	haul_time += dt
	var t := minf(1.,haul_time/1.78)
	var finish := hull.to_global(SEAT)
	# Tow him alongside first. Only lift his feet over the gunwale on
	# the last half metre, with the line still under tension.
	var from := _from
	from.y = water.height_at(from.x,from.z)
	var along := hull.to_global(Vector3(3.34,.0,-2.08))
	var on_deck := smoothstep(.57,1.,t)
	sailor.position = from.lerp(along,smoothstep(.0,.65,t)).lerp(finish,on_deck)
	sailor.position.y -= .45*sin(PI*smoothstep(.0,.71,t))
	sailor.position.y += .39*sin(on_deck*PI)
	sailor.rotation.y = lerp_angle(sailor.rotation.y,hull.rotation.y,dt*4.)
	var end := hull.to_global(Vector3(2.,1.35,-2.24))
	var line := end-_grip.global_position
	var y := line.normalized()
	var x := y.cross(Vector3.UP).normalized()
	rope.transform = Transform3D(Basis(x,line,x.cross(y)),end-line*.5)
	if t>=1.:
		aboard = true
		rope.visible = false
		sailor.reparent(hull,false)
		sailor.position = SEAT
		sailor.rotation = Vector3.ZERO
	return false
