extends "res://campaign/chapter.gd"
## A chasqui relay. Running the exposed eastern spur can buy a few seconds
## at the gate to hear the message. The main road offers a stop for food.
const ANDES = preload("res://world/andes.gd")
const WATCH = preload("res://world/watch.gd")
var courier
var envoy
var relay := 13.
var crossed := false
var arrived := false
var gesture := false
var eaten := false
var camp := false
var warned := false
var sign
var pass_lens: Transform3D
var watch_pan:=0.
var heard:=false
var observed:=false
const GAZE=preload("res://game/witness.gd")

func begin():
	for key in ["relay","count","maize","believed","pass"]:
		g.flags.erase(key)
	ground_source = ANDES.new()
	add_child(ground_source)
	g.light("day")
	WATCH.position(g.sky,WATCH.NORTHWEST,.61)
	g.music("pass")
	g.note("The high road","October 1532")
	if g.flags.get("spring_stores")=="carry":
		# Men provisioned at Gallo have stayed to help the column.
		g.speed_scale=1.115
		person("veteran","soldier",-2.04,4.8,.3,"watch")
	courier = person("runner","inca",.42,10.,-.65)
	envoy = person("envoy","envoy",1.26,104.,PI)
	person("cook","inca",-35.7,52.4,2.4,"kneel")
	person("soto","soto",1.43,2.3,-2.65,"point")
	person("soldier","guard",-2.43,1.,.68)
	arrive(0,0)
	g.pitch = -.19
	line("Soto","See the runner? He’ll have our numbers at that gate before we get there.")

func _runner(dt: float):
	if relay > 103.: return
	var dest := at(ground_source.road(relay)-1.38*smoothstep(93.,103.,relay),relay)
	if walk(courier,dest,8.8,dt,.095):
		relay += 2.5
		if relay>103.:
			face(courier,envoy.position)
			face(envoy,courier.position)
			courier.play("talk")
			if crossed and not g.flags.get("believed",false) and near(envoy.position,11.):
				line("Interpreter","He says there are a hundred and sixty-eight. He counted us on the way up.")

func _count(reply: int):
	g.flags["count"] = reply
	g.flags["believed"] = reply==1 and relay<=103.
	face(envoy,g.player.position)
	envoy.play("watch")
	if reply==0:
		line("Ciquinchara","Good. I’ll tell my lord to have a place set for each of you.")
	elif g.flags["believed"]:
		line("Ciquinchara","More men? Then we’ll wait for them here.")
		envoy.play("command")
	else:
		line("Ciquinchara","My runner watched your last man leave the coast.")
	g.aim(at(0,123.,1.))
	change(2)

func step(dt: float,use: bool):
	var p: Vector3 = g.player.position
	if p.y < -5. or absf(p.x)>111. or p.z< -30.:
		arrive(0,96. if crossed else 9.)
		return
	match stage:
		0:
			if p.z>4.5:
				g.note("Outrun the messenger","Left over the scree, or right past the cooking fire.")
				line("Soto","The gate’s on the far side. I’d take the short way.")
				change(1)
		1,2:
			_runner(dt)
			if not camp and near(cast.cook.position,9.):
				camp=true
				line("Cook","Take a bowl. Your men have been expected since yesterday.")
			if not eaten and offer(cast.cook.position,"Share the hot maize",use,3.6):
				eaten=true
				g.flags["maize"]=true
				g.speed_scale=1.28
				line("Pizarro","Have the men eat. No sense getting there hungry.")
				return
			if not warned and p.x>2. and p.z>28. and p.z<64.:
				warned=true
				g.note("Rockfall","Run and jump with Space, or skirt the broken stones.")
			if p.z>87. and not gesture:
				gesture=true
				g.aim(envoy.position+Vector3.UP*1.4)
			if not crossed and p.z>96.:
				crossed=true
				g.flags["relay"]=relay<=103.
				g.speed_scale=1.
				if relay<=103.:
					line("Ciquinchara","You beat my runner. How many more are coming?")
				else:
					line("Ciquinchara","A hundred and sixty-eight, he says. Is that all?")
			if stage==1:
				if crossed:
					face(envoy,p,dt)
					if not arrived:
						envoy.play("talk")
						arrived=true
					if offer(envoy.position,"Answer Atahualpa’s envoy",use,4.):
						g.converse(envoy,"Ciquinchara","“How many should my lord expect for supper?”",["“All of us. A hundred and sixty-eight.”","“There are more behind.”"],_count)
						return
				elif p.z<0. or ground_source.trail_distance(p.x,p.z)>8.:
					if offer(p,"Look for the road",use):
						var z := clampf(p.z+12.,10.,100.)
						g.aim(at(ground_source.road(z,p.x>0.),z))
			if p.z>122.:
				g.flags["pass"]="scree" if warned else "road"
				g.aim(at(0,209.,1.))
				change(3)
		3:
			if timer>.34 and not g.words:
				line("Pizarro","All those white roofs. I thought it was snow.")
				change(4)
			if p.z>128.: _stay()
		4:
			if p.z>128. or timer>5. or use: _stay()
		5:_vigil(dt)
		6:
			if p.z>138. or offer(p,"Lead the column down",use): g.complete()

func _stay():
	g.locked=true
	g.custom_camera=true
	g.player.velocity=Vector3.ZERO
	g.hero.play("watch")
	g.hero.rotation.y=0.
	g.focus_time=0.
	g.note_time=0.
	g.queue.clear()
	if g.by!="Pizarro":
		g.words=""
		line("Pizarro","All those white roofs. I thought it was snow.")
	g.music("silence")
	g.score.mix("air","wind",-19.)
	pass_lens=g.cam.transform
	sign=GAZE.new()
	sign.glimpse=true
	add_child(sign)
	sign.position=Vector3(-59.,77.,339.)
	sign.look_at(g.cam.position,Vector3.UP,true)
	sign.scale=Vector3.ONE*3.23
	change(5)

func _vigil(dt:float):
	# First the white field, then the moving shadow over the pass. The
	# near row lights first. Watchfires carry the eye up the valley.
	var day:=smoothstep(.35,4.8,timer)
	var night:=smoothstep(4.8,10.6,timer)
	if timer<4.8:
		WATCH.between(g.sky,"day","gold",day)
	else:
		WATCH.between(g.sky,"gold","night",night)
	g.sky.current="day" if timer<2.6 else ("gold" if timer<8.8 else "night")
	ground_source.watch.set_shader_parameter("ignition",smoothstep(5.9,11.9,timer))
	var pan:=float(Input.is_physical_key_pressed(KEY_A))-float(Input.is_physical_key_pressed(KEY_D))
	watch_pan=clampf(watch_pan+pan*dt*.48,-.48,.48)
	var sweep:=smoothstep(0.,10.6,timer)
	var from:Vector3=g.player.position
	var eye:=from+Vector3(2.7-8.4*sweep,2.67+4.7*sweep,-7.8+4.8*sweep)
	var low:=smoothstep(4.7,10.4,timer)
	var target:=Vector3(-13.-24.*day+42.*low,32.+14.*day-32.*low,258.)
	var frame:=Transform3D(Basis(),eye).looking_at(target)
	frame.basis=frame.basis.rotated(Vector3.UP,watch_pan)
	var exit_frame:=Transform3D(Basis(),from+Vector3.UP*1.48)
	var direction:=Vector3(sin(watch_pan)*cos(.27),-sin(.27),cos(watch_pan)*cos(.27))
	exit_frame.origin+=-direction*g.follow_dist+direction.cross(Vector3.UP)*.48
	exit_frame=exit_frame.looking_at(exit_frame.origin+direction)
	g.cam.transform=pass_lens.interpolate_with(frame,smoothstep(0.,2.15,timer)).interpolate_with(exit_frame,smoothstep(9.7,11.9,timer))
	g.cam.fov=55.-12.*sin(PI*sweep)
	sign.reveal=smoothstep(2.4,4.8,timer)*(1.-smoothstep(5.6,8.2,timer))
	if timer>2.68 and not heard:
		heard=true
		g.score.effect("rift",-10.)
	if timer>10.5 and not observed:
		observed=true
		g.music("lament")
		line("Soto","They’ve lit another hundred fires beyond the river.")
	if timer>11.9:
		sign.queue_free()
		g.yaw=watch_pan
		g.pitch=.27
		g.cam.fov=55.
		g.locked=false
		g.custom_camera=false
		g.smooth_y=from.y
		g.hero.motion(0.)
		change(6)
