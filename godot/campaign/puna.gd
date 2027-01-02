extends "res://campaign/chapter.gd"
## Crossing from Puná. The pilot stays at his steering oar and commands
## the hands. On land the only man in the street runs at the sight of us.
const PACIFIC := preload("res://sea/sea.gd")
const TUMBES := preload("res://sea/tumbes.gd")
const RUN := [Vector2(.4,-346.),Vector2(-3.5,-356.),Vector2(-9.,-364.),Vector2(-4.,-369.),Vector2(0.,-376.)]
var sea
var hand
var runner
var interpreter
var chaser := 0
var bark := ""
var bark_time := 0.
var asked := false
var rig := 0
var slack := 0.
var spotted := false
var found_paint := false
var road := false
var care := false
var timer_hint := 0.
var saw_road := false
var sail_count := 0.
var rescue
var told := false
var thanks := false

func begin():
	g.light("day")
	g.music("shore")
	g.locked = true
	g.custom_camera = true
	g.player.visible = false
	ground_source = TUMBES.new()
	add_child(ground_source)
	sea = PACIFIC.new()
	sea.manual = true
	var west := Vector3(-.58,.231,-.798).normalized()
	g.sky.wind = west
	g.sky.sun.look_at(-west)
	g.sky.sky_mat.set_shader_parameter("sun",west)
	g.sky.sky_mat.set_shader_parameter("high",Color("193256"))
	g.sky.sky_mat.set_shader_parameter("belt",Color("61849c"))
	g.sky.sky_mat.set_shader_parameter("horizon",Color("bfcdcf"))
	g.sky.sky_mat.set_shader_parameter("beam",Color("e1f3ff"))
	g.sky.sky_mat.set_shader_parameter("disc",.046)
	g.sky.sky_mat.set_shader_parameter("overcast",.59)
	g.sky.sun.light_color = Color("f6f1dc")
	g.sky.sun.light_energy = 1.89
	g.sky.environment.ambient_light_color = Color("91aabf")
	g.sky.environment.fog_light_color = Color("99b6c9")
	g.sky.environment.fog_density = .003
	_light_bank()
	sea.landing_z = TUMBES.COAST
	add_child(sea)
	sea.light(west,.91)
	sea.crossing_finished.connect(_land)
	sea.callout.connect(_call)
	sea.wave_impact.connect(func(): g.sfx("splash"))
	sea.start_crossing(g.cam,g.person("pizarro",false))
	var roles := ["sailor","interpreter","guard","inca","guard"]
	for i in roles.size():
		var a = g.person(roles[i],false)
		sea.passenger_seats[i].add_child(a)
		a.play("watch")
		if i==0: hand = a
	rescue = preload("res://sea/castaway.gd").new()
	add_child(rescue)
	rescue.setup(sea,g.person("sailor",false))
	g.note("The strait of Puná","1532   ·   Five years after Gallo")
	line("","W   Fill the sail      A / D   Steer      S   Ease off")

func _call(label: String, duration: float):
	bark = label
	bark_time = duration

func _land():
	change(1)
	g.flags["channel"] = sea.branch
	g.trail.clear()
	g.flags["rig"] = care
	g.flags["picked_up"] = rescue.aboard
	g.flags["swift_passage"] = sea.clean_passage()
	await g.fade(1.,.43)
	if not is_inside_tree(): return
	sea.disembark()
	rescue.visible = false
	for boat in sea.boats:
		var p: Vector3 = boat.position
		var axis: Vector3 = boat.basis.z.normalized()
		ground_source.block(Vector3(p.x,-1.4,p.z),Vector3(5.2,2.31,11.5),boat.rotation.y)
		ground_source.block(Vector3(p.x,-1.4,p.z)+axis*6.5,Vector3(2.39,2.31,2.15),boat.rotation.y)
	g.light("mist")
	sea.light(g.sky.wind,.74)
	g.music("lament")
	g.note("Tumbes","The next morning")
	g.locked = false
	g.custom_camera = false
	g.player.visible = true
	arrive(0.,-319.,PI)
	sea.watch_feet(g.player)
	if rescue.aboard:
		rescue.sailor.visible = false
		person("rescued","sailor",1.63,-322.,-2.98,"watch")
	runner = person("courier","inca",.45,-334.)
	interpreter = person("Felipillo","interpreter",-1.68,-321.,PI)
	person("Candia","candia",3.,-320.,-2.75,"watch")
	person("sailor","sailor",-4.3,-318.,-.43,"kneel")
	if rescue.aboard:
		line("Sailor","That man watched us from the cliffs.")
	else:
		line("Candia","There was a garden here. I stood in it.")
	line("Felipillo","This was my street.")
	change(2)
	g.fade(0.,.64)

func step(dt: float,use: bool):
	sea.advance(dt)
	if stage==0:
		if not sea.helmed and timer>3.5:
			g.prompt("Take the helm")
			if use:sea.helmed = true
		_voyage(dt)
		return
	if stage<2: return
	var p: Vector3 = g.player.position
	if p.z > -311.0:
		g.player.position.z = -311.
		g.player.velocity.z = minf(0.,g.player.velocity.z)
	if absf(p.x)>49. or p.z< -431.:
		g.aim(at(0,-372.))
		g.player.position.x = clampf(p.x,-49.,49.)
		g.player.position.z = maxf(p.z,-431.)
	if not found_paint and offer(at(6.4,-339.),"Look at the bird",use,3.65):
		found_paint = true
		line("Felipillo","My father painted those birds. I used to grind the shells for the white.")
		g.aim(at(6.4,-339.,2.1))
		return
	match stage:
		2:
			if p.z< -326. or timer>5.2:
				g.aim(runner.position+Vector3.UP)
				runner.play("point")
				if not rescue.aboard:line("Candia","There! Under the red wall!")
				change(3)
		3:
			if timer<.48: return
			var target: Vector2 = RUN[chaser]
			var pace := 5.7 if g.player.position.distance_to(runner.position)<12. else 3.4
			if walk(runner,at(target.x,target.y),pace,dt):
				chaser += 1
				if chaser==RUN.size():
					face(runner,p)
					change(4)
			if not spotted and chaser>=1:
				spotted = true
				line("Felipillo","He carries messages. Get close enough and I’ll call to him.")
			if chaser>=1 and offer(runner.position,"Call to the runner",use,8.2):
				_intercept()
		4:
			face(runner,p,dt)
			if offer(runner.position,"Call to the runner",use,8.2):
				_intercept()
			elif not asked and timer>5.5:
				asked = true
				g.aim(runner.position+Vector3.UP)
				line("Felipillo","He’s waiting between the two red towers.")
		5:
			face(runner,p,dt)
			if not road and timer>1.28:
				road = true
				g.aim(at(0.,-412.,3.1))
			if not _depart(use) and timer>12. and timer_hint<timer:
				timer_hint = timer+28.
				g.aim(at(0.,-392.,2.3))
				line("Felipillo","Through those two red towers. His road climbs into the mountains.")
	if stage>=2:
		_follow(dt)
		if stage in [3,4,5] and not g.action_text and not g.words and timer>7.:
			if offer(interpreter.position,"Ask Felipillo for directions",use,4.5):
				_directions()

func _directions():
	var p: Vector3 = g.player.position
	if p.z> -341.:
		g.aim(at(0.,-341.,1.7))
		line("Felipillo","Go through the gap beside the painted bird.")
	elif p.z> -355. and p.x>4.:
		g.aim(at(-.7,-351.,1.7))
		line("Felipillo","Stay left of that burnt house. The street opens up beyond it.")
	elif stage<5:
		g.aim(runner.position+Vector3.UP)
		line("Felipillo","There he is. Take me close enough to call to him.")
	else:
		g.aim(at(0.,-382.,2.1))
		line("Felipillo","The road starts just beyond the two red towers.")

func _depart(use: bool) -> bool:
	var p: Vector3 = g.player.position
	if absf(p.x)<3. and p.z< -378. and p.z> -382.:
		if not g.words and not saw_road:
			saw_road = true
			line("Pizarro","The road’s wider than the street I grew up on.")
	if absf(p.x)<6. and p.z< -382.:
		g.prompt("Take the high road")
		if use:
			change(6)
			g.complete()
			return true
	return false

func _follow(dt: float):
	# Follow the player's footprints through the gap, then close up. This
	# keeps the interpreter from taking a straight line through house walls.
	var p: Vector3 = g.player.position
	var track: Array = g.trail
	if p.distance_to(interpreter.position)>2.35 and track.size()>=2:
		var idx := clampi(int(interpreter.get_meta("waypoint",0)),0,track.size()-2)
		var v: Vector2 = track[idx]
		if walk(interpreter,at(v.x,v.y),minf(8.,maxf(3.,p.distance_to(interpreter.position))),dt,.48):
			interpreter.set_meta("waypoint",idx+1)
	else:
		interpreter.motion(0.)
		face(interpreter,p,dt)

func _intercept():
	runner.motion(0.)
	face(runner,g.player.position)
	g.aim(runner.position+Vector3.UP)
	g.converse(runner,"The runner","He holds out a bundle of knotted cords.",[
		"Ask who burned the city.",
		"Ask how many of us he counted."
	],_answer)

func _answer(id: int):
	g.flags["messenger"] = id
	change(5)
	runner.play("talk")
	var reply := "Men from Puná. The survivors fled inland." if id==0 else "He counted the horses twice. He thought we might have hidden some below deck."
	g.talk([["Felipillo",reply],["Felipillo","He says the Inca’s sons went to war. The winner is in the mountains with his army."],
		["Pizarro","Does he know we’re here?"],["Felipillo","He knew the day you landed. This man just brought the answer back."],
		["Pizarro","Well?"],["Felipillo","We’re invited."]])
	runner.play("point")

func _voyage(dt: float):
	var z: float = sea.vessel.position.z
	g.player.position = sea.vessel.position
	var pos := Vector2(sea.vessel.position.x,z)
	if g.trail.is_empty() or g.trail.back().distance_to(pos)>2.:
		g.trail.append(pos)
	bark_time -= dt
	if bark_time>0. and not bark.is_empty():
		var next := bark
		bark = ""
		line("" if next.begins_with("A /") else "Pilot",next)
	var slow := Input.is_physical_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)
	if z< -87. and not told:
		told = true
		line("Candia","Red rag on the left! Slow down and we can get him!")
	var port := 1.-smoothstep(-13.,-3.,pos.x)
	sea.rescue_look = port*smoothstep(92.,129.,-z)*(1.-smoothstep(162.,195.,-z))
	if not rescue.hauling and z< -112. and z> -149. and pos.x< -10. and not asked:
		asked = true
		if g.by=="Candia":
			g.words = ""
		line("","Hold S by the red cloth to take him aboard")
	if rescue.advance(dt,slow):
		g.sfx("splash")
		g.queue.clear()
		g.words = ""
		line("Pizarro","A rope! Pull!")
		sea.reef_sail(1.8)
	if rescue.aboard and not thanks:
		thanks = true
		line("Sailor","One of your lashings is cut. I’ll bind it.")
		care = true
		rig = 2
	if z< -164. and rig==0:
		rig = 1
		hand.play("kneel")
		g.sfx("steel")
		line("Sailor","Lashings are parting!")
		line("","Hold S to ease the sail")
		g.music("drums")
	if rig==1:
		sail_count += dt
		if slow:slack += dt
		if slack>1.2 or sail_count>5.6:
			care = slack>1.2
			rig = 2
			if not care:
				sea.reef_sail(5.6)
				g.sfx("splash")
			line("Sailor","Made fast!" if care else "Lower the sail! We’ve lost a line.")
	if rig==2 and z< -211.:
		hand.play("watch")
		if rescue.aboard:rescue.sailor.play("watch")
		rig = 3
	if z< -246. and rig==3:
		rig = 4
		asked = false
		if sea.clean_passage():
			line("Pilot","Clean through, Captain. We never touched bottom.")
		line("Felipillo","No fishing boats. There should be fifty out here.")


func _light_bank():
	var plane := QuadMesh.new()
	plane.size = Vector2.ONE
	for bank in [Vector3(-11.,-188.,.23),Vector3(41.,-318.,.24),Vector3(-57.,-384.,.18)]:
		var sheet := MeshInstance3D.new()
		sheet.mesh = plane
		sheet.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var haze := ShaderMaterial.new()
		haze.shader = preload("res://sea/shafts.gdshader")
		haze.render_priority = 1
		haze.set_shader_parameter("air",preload("res://sea/wash.png"))
		haze.set_shader_parameter("phase",absf(bank.x)*.0068)
		haze.set_shader_parameter("strength",bank.z)
		sheet.material_override = haze
		# Shear the planes to fan out from the bright notch in the cloud.
		var shape := Basis(Vector3(161.,0.,0.),Vector3(-74.,76.,0.),Vector3.BACK)
		sheet.transform = Transform3D(shape,Vector3(bank.x,35.,bank.y))
		add_child(sheet)
