extends Node3D
## The spring route is a physical bypass of Ruiz's switchbacks. The lookout
## and normal return trigger still belong to the main beach chapter.
const ISLAND = preload("res://world/island.gd")
const WATER = preload("res://world/spring.gdshader")
var chapter
var g
var land
var pool := ShaderMaterial.new()
var sack := MeshInstance3D.new()
var line: MeshInstance3D
var offered := false
var found := false
var from := Vector3.ZERO
var hook_time := -1.
var spray := 3.
var combo := 0.
var underway := false
var tired := false
var pass_time := 0.
var splash := Vector2(100.,100.)
var lumber := StandardMaterial3D.new()
var rope := StandardMaterial3D.new()

func setup(level):
	chapter=level
	g=level.g
	land=level.ground_source
	for key in ["spring_stores","spring_run","spring_staff"]:
		g.flags.erase(key)
	_falls()
	_hoist()

func _water(mat: ShaderMaterial,fall: bool):
	mat.shader=WATER
	mat.set_shader_parameter("water",preload("res://world/tex/sand_wet_c.webp"))
	mat.set_shader_parameter("cascade",fall)

func _falls():
	_water(pool,false)
	var water := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size=Vector2(8.1,5.69)
	mesh.subdivide_depth=25
	mesh.subdivide_width=31
	water.mesh=mesh
	water.material_override=pool
	water.position=Vector3(ISLAND.SPRING.x,ISLAND.POOL_Y,ISLAND.SPRING.y)
	water.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(water)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 3:
		var base := i*26*7
		for j in 26:
			var t := j/25.
			for k in 7:
				var u := k/6.
				var x := 35.85 - 3.51*t + .12*sin(17.*u+i)
				var y := 12.86 - 5.94*t*t + .28*i*(1.-t)
				var z := 43.37+i*.57+(u-.5)*(.46+.63*t)+.14*sin(t*8.+k*.6)
				st.set_uv(Vector2(u,t))
				st.set_normal(Vector3(-1.,.43,0.).normalized())
				st.add_vertex(Vector3(x,y,z))
				if j<25 and k<6:
					for offset in [0,1,7,1,8,7]:st.add_index(base+j*7+k+offset)
	var fall := MeshInstance3D.new()
	fall.mesh=st.commit()
	var mat := ShaderMaterial.new()
	_water(mat,true)
	fall.material_override=mat
	fall.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(fall)
	var stream := AudioStreamPlayer3D.new()
	stream.stream=preload("res://audio/surf.ogg").duplicate()
	stream.stream.loop=true
	stream.position=Vector3(32.4,7.4,44.)
	stream.max_distance=19.
	stream.unit_size=5.
	stream.volume_db=-15.
	stream.pitch_scale=1.85
	add_child(stream)
	stream.play()
	var mist := CPUParticles3D.new()
	mist.position=stream.position
	var drop := SphereMesh.new()
	drop.radial_segments=6
	drop.rings=3
	drop.radius=.024
	drop.height=.061
	mist.mesh=drop
	var bead := StandardMaterial3D.new()
	bead.albedo_color=Color(.74,.94,1.,.54)
	bead.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	bead.roughness=.29
	mist.mesh.material=bead
	mist.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mist.emission_shape=CPUParticles3D.EMISSION_SHAPE_SPHERE
	mist.emission_sphere_radius=.45
	mist.direction=Vector3(-.58,1.,.04)
	mist.spread=46.
	mist.amount=100
	mist.lifetime=.64
	mist.initial_velocity_min=1.2
	mist.initial_velocity_max=3.8
	mist.preprocess=.86
	mist.scale_amount_min=.38
	mist.scale_amount_max=1.26
	add_child(mist)

func _span(a: Vector3,b: Vector3,radius: float,material: Material)->MeshInstance3D:
	var m := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.radial_segments=10
	cyl.rings=1
	cyl.top_radius=radius
	cyl.bottom_radius=radius
	cyl.height=a.distance_to(b)
	m.mesh=cyl
	m.material_override=material
	m.position=a.lerp(b,.5)
	m.quaternion=Quaternion(Vector3.UP,(b-a).normalized())
	add_child(m)
	return m

func _hoist():
	lumber.albedo_texture=preload("res://world/tex/wood_c.webp")
	lumber.albedo_color=Color("947047")
	rope.albedo_color=Color("c9a571")
	var high: Vector3 = chapter.at(ISLAND.CACHE.x,ISLAND.CACHE.y,3.58)
	var pole := high+Vector3(-1.54,0.,0.)
	var toe: Vector3=chapter.at(pole.x,pole.z)
	_span(toe,pole+Vector3.UP*.16,.081,lumber)
	land.post(toe,.093,3.8)
	_span(pole-Vector3.RIGHT*.28,high+Vector3.RIGHT*.36,.067,lumber)
	_span(pole-Vector3.UP*.94,pole+Vector3.RIGHT*.91,.055,lumber)
	for i in 5:
		var y := high-Vector3.RIGHT*(.071-.034*i)
		_span(y,y-Vector3.UP*.122,.026,rope)
	line=_span(high,high-Vector3.UP*.61,.019,rope)
	sack.mesh=land.MODELS.get_meta("sack")
	sack.material_override=land._materials.camp
	sack.position=high-Vector3.UP*1.24
	add_child(sack)
	from=sack.position

func _stores(id: int):
	g.flags["spring_stores"]="shared" if id==0 else "carry"
	if id==0:
		chapter.meal=true
		chapter.cast.sick.play("rest")
		g.flags["ration"]=true
		chapter.line("Pizarro","A piece for every sick man. And one for the watch.")
	else:
		chapter.line("Pizarro","Keep it dry. We’ll need it on the next march.")
	g.aim(chapter.at(35.,56.,1.4) if chapter.stage==1 else chapter.at(20.,30.,1.2))
	var pack: Node3D=g.hero.mount("L")
	sack.reparent(pack,false)
	sack.position=Vector3(0.,-.44,0.)
	sack.scale=Vector3.ONE*.68
	# The hand lets the ration bag slip behind the shoulder out of sight.
	var t := create_tween()
	t.tween_property(sack,"scale",Vector3.ONE*.003,.44)
	t.tween_callback(sack.queue_free)

func _retrieve(dt: float) -> bool:
	hook_time+=dt
	if not g.player.is_on_floor():
		g.player.velocity.y -= 18.*dt
		g.player.move_and_slide()
	if chapter.rescued and not chapter.hoisted:
		var hand: Vector3=g.hero.mount("R").global_position
		var dir := (from+Vector3.UP*.55-hand).normalized()
		var tilt := Vector3.UP.slerp(dir,sin(PI*minf(hook_time/.86,1.)))
		chapter.pennon.position=hand-tilt*.55
		chapter.pennon.quaternion=Quaternion(Vector3.UP,tilt)
	if hook_time>.29:
		var grab: Vector3=g.hero.mount("L").global_position-Vector3.UP*.4
		sack.position=from.lerp(grab,smoothstep(.29,.84,hook_time))
		line.scale.y=1.-smoothstep(.31,.62,hook_time)
		line.position.y=from.y+1.24-line.scale.y*.31
		if hook_time>.56:line.hide()
	if hook_time>.84:
		hook_time=-1.
		g.locked=false
		g.hero.play("idle")
		g.choice("Ship’s biscuit. The middle of the sack is still dry.",
			["Divide it between the sick and the lookout.","Pack it for the march inland."],_stores)
	return true

func _claim(use: bool,p: Vector3) -> bool:
	if found or Vector2(p.x,p.z).distance_to(ISLAND.CACHE)>2.34:return false
	var staff: bool=chapter.rescued and not chapter.hoisted
	var reaches: bool=p.y>from.y-1.72
	if not staff and not reaches:
		g.prompt("Catch the sack in midair   ·   Space to jump")
	else:
		g.prompt("Hook down the sack with the standard" if staff else "Catch the sack")
	if not use or (not staff and not reaches):return false
	found=true
	g.flags["spring_staff"]=staff
	hook_time=0.
	g.sfx("steel")
	g.locked=true
	g.player.velocity=Vector3.ZERO
	chapter.face(g.hero,from)
	g.hero.play("point")
	return true

func tick(dt: float,use: bool)->bool:
	if hook_time>=0.:return _retrieve(dt)
	var p: Vector3=g.player.position
	var q := Vector2(p.x,p.z)
	var d := ISLAND.spring_distance(q)
	spray+=dt
	if spray>.36 and p.y<ISLAND.POOL_Y+.025 and q.distance_to(ISLAND.SPRING)<3.9 and g.player.velocity.length()>1.:
		spray=0.
		splash=q
		g.sfx("splash")
	pool.set_shader_parameter("step_ring",Vector3(splash.x,splash.y,spray))
	if chapter.stage==1 and not offered and q.distance_to(ISLAND.ROUTE[1])<8.:
		offered=true
		g.note("The fork","Ruiz takes the long way. The stone piles mark a shortcut.")
	if not underway and q.distance_to(ISLAND.SPRING)<8.7:
		underway=true
		chapter.line("Pizarro","Somebody’s hung a sack above the spring. Out of reach of the rats.")
		if chapter.stage==1:g.aim(from)
	if _claim(use,p):return true
	if chapter.stage==5:
		if not tired and p.z<65. and p.z>54.:
			tired=true
			g.note("Race Ruiz to the beach","Sprint between the stones to pick up speed.")
		if d<2.64 and p.z<58. and p.z>31. and g.player.velocity.z< -3.:
			pass_time+=dt
			if pass_time>1.3:g.flags["spring_run"]=true
			combo=move_toward(combo,1.,dt*1.32)
		else:combo=move_toward(combo,0.,dt*1.7)
		if p.z<25.:combo=0.
		g.speed_scale=1.+combo*.33
	return false
