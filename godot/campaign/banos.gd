extends "res://campaign/chapter.gd"
## Pultumarca. Through the ranks as Hernando de Soto. The rider can risk
## a late stop, draw up short or let the horse shy of its own accord.
const BATHS := preload("res://sea/baths.gd")
const HORSE := preload("res://characters/horse.gd")
const KING := BATHS.THRONE
const TARGET := KING+2.68
const PARLEY := -49.
var horse
var rider
var king
var wings: Array = []
var honor: Array = []
var speed := 0.
var lateral := 0.
var beats := 0.
var event := 0
var braking := false
var early := false
var close := false
var pointed := false
var wet := false
var ford_side := 0
var prompt_after := 10.
var rode := false
var shortfall := 0.
var previous := Vector3.ZERO

func _mount(model: String,x: float,z: float):
	var h := HORSE.new()
	add_child(h)
	h.position = at(x,z)
	h.rotation.y = PI
	var a = g.person(model,false)
	h.saddle().add_child(a)
	a.play("ride",0.)
	return h

func begin():
	g.light("sunset")
	g.music("pass")
	# Turn the setting sun into the notch at the head of the causeway.
	var west := Vector3(-.091,.175,-.981).normalized()
	g.sky.wind = west
	g.sky.sun.look_at(-west)
	g.sky.sky_mat.set_shader_parameter("sun",west)
	g.sky.sky_mat.set_shader_parameter("disc",.101)
	g.locked = true
	g.custom_camera = true
	g.player.visible = false
	ground_source = BATHS.new()
	add_child(ground_source)
	horse = _mount("soto",0.,116.)
	rider = horse.saddle().get_child(0)
	wings = [_mount("interpreter",-2.32,122.1),_mount("guard",2.45,123.7)]
	king = person("Atahualpa","atahualpa",0.,KING,0.,"throne")
	king.position.y += .39
	for s in [-1.,1.]:
		for i in 4:
			var courtier = person("court%d%d"%[s,i],"inca",s*(2.5+.34*i),KING+1.83+i*2.42,-s*1.14,"watch")
			honor.append(courtier)
		for i in 6:
			person("guard%d%d"%[s,i],"inca",s*4.21,47.-i*13.5,-s*1.34,"watch")
		var noble = person("noble%d"%s,"inca",s*1.69,KING+.31,-s*.57,"kneel")
		noble.position.y += .39
	g.player.position = horse.position
	g.note("The royal baths","Hernando de Soto    ·    15 November 1532")
	line("Pizarro","Soto, invite him to supper. Count his men.")
	_lens(0.)

func _lens(dt: float):
	var p: Vector3 = horse.position
	var swing := smoothstep(.0,12.,elapsed)
	var side := lerpf(.41,.83,swing)
	if stage==3:side = .91
	var bob := .042*minf(speed/4.,1.)*sin(beats*TAU)
	var arch := 1.-smoothstep(6.,23.,absf(p.z-BATHS.STREAM))
	var eye := Vector3(p.x*.74+side,p.y+3.38+bob+arch*.72,p.z+5.05)
	if dt>0. and previous!=Vector3.ZERO:
		eye.y = lerpf(previous.y,eye.y,1.-exp(-dt*6.1))
	previous = eye
	g.cam.position = eye
	g.cam.fov = lerpf(53.,61.,speed/15.)
	g.cam.look_at(p+Vector3(0.,2.42,-7.4))

func _move_ride(dt: float, steer: float):
	var p: Vector3 = horse.position
	var stream := BATHS.STREAM
	var slope := 1.-smoothstep(-22.,-8.,p.z)
	var drift := smoothstep(9.,31.,p.z)*(1.-smoothstep(55.,65.,p.z))
	var river := 1.-smoothstep(9.,24.,absf(p.z-stream))
	var lane := 1.95+4.33*river if stage!=3 else .33
	var offset := .19*sin(elapsed*2.3)*drift
	var water := 1.-smoothstep(4.,8.5,absf(p.z-stream))
	if ford_side==1:offset += .51*water
	lateral = lerpf(lateral,(steer+offset)*minf(3.4,speed*.6),1.-exp(-dt*4.51))
	var x := clampf(p.x+lateral*dt,-lane,lane)
	if ford_side==0 and p.z<stream+9.:
		ford_side = -1 if x<-.61 else 1
		g.flags["ford"] = "gravel" if ford_side<0 else "channel"
	if ford_side!=0 and river>0.:
		# A horse checks its stride at the rock and follows the nearer edge.
		# The rider is free to angle up- or downstream within that channel.
		var split := 1.-smoothstep(3.,9.,absf(p.z-stream))
		x = ford_side*maxf(ford_side*x,split*2.51-.73*(1.-split))
		if p.z<stream-8.:
			x = move_toward(x,0.,minf(speed*.39,3.7)*dt)
	if stage!=3: x *= 1.-slope*minf(1.,dt*2.4)
	var z := maxf(TARGET,p.z-speed*dt)
	horse.rotation.y = lerp_angle(horse.rotation.y,PI-atan2(x-p.x,maxf(.01,p.z-z)),1.-exp(-dt*6.63))
	horse.position = at(x,z)
	var pitch := atan2(ground(x,z-1.)-ground(x,z+1.),2.)
	horse.rotation.x = lerpf(horse.rotation.x,-pitch,1.-exp(-dt*7.5))
	horse.motion(speed)
	for i in wings.size():
		var h = wings[i]
		var dx := -2.32 if i==0 else 2.45
		var dz := 6.1 if i==0 else 7.7
		var zz := maxf(PARLEY+dz,z+dz)
		dx *= 1.+.67*(1.-smoothstep(4.,17.,absf(zz-stream)))
		var dxdt: float = dx-h.position.x
		h.rotation.y = lerp_angle(h.rotation.y,PI-atan2(dxdt,maxf(speed*dt,.01)),1.-exp(-dt*4.5))
		h.position = at(dx,zz)
		h.rotation.x = -atan2(ground(dx,zz-1.)-ground(dx,zz+1.),2.)
		h.motion(speed if z>PARLEY else 0.)
	var ford: bool = absf(z-stream)<10. and horse.position.y<BATHS.CHANNEL
	ground_source.ford.set_shader_parameter("rider",Vector3(x,minf(1.,speed*.39),z))
	if ford and not wet:g.sfx("splash")
	wet = ford
	beats += speed*dt/(2.14 if speed<6. else 2.88)
	if beats>=1.:
		beats = fmod(beats,1.)
		if wet:g.score.effect("splash",-16.)
		else:g.score.step_sound("hoof",-16.)
	g.player.position = horse.position
	var v := Vector2(x,z)
	if g.trail.is_empty() or g.trail.back().distance_to(v)>2.:
		g.trail.append(v)

func _halt():
	speed = 0.
	lateral = 0.
	horse.motion(0.)
	for w in wings:w.motion(0.)

func step(dt: float, use: bool):
	var forward := Input.is_physical_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)
	var rein: bool = Input.is_physical_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_SPACE) or g.jump
	var helm := float(Input.is_physical_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT))-float(Input.is_physical_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
	match stage:
		0:
			_approach(dt,forward,rein,helm)
		1:
			# One decision in the audience changes the tone of his response.
			_portrait()
			g.choice("Atahualpa has heard the invitation. He keeps looking at the horse.",[
				"Wait for him to speak.",
				"Offer him a demonstration."
			],_answer)
			change(2)
		2:
			if timer>.36:
				g.music("silence")
				_lens(0.)
				line("","Hold W to gallop. Pull the reins with Space at the gold pillars.")
				change(3)
		3:
			_charge(dt,forward,rein or use)
		4:
			if timer>.83:
				_portrait()
				var reply := "Its breath is warm." if close else ("He could have come nearer." if early else "It knew when to stop.")
				line("Atahualpa",reply)
				g.flags["halt"] = "fringe" if close else ("short" if early else "horse")
				change(5)
		5:
			if timer>2.26 or use:
				g.talk([["Martinillo","He says it’s a fine animal."],["Atahualpa","Tell the old man I will come tomorrow."]])
				change(6)
		6:
			_report()
		8:
			if timer>.35:g.complete()
		9:
			# A pause during the fade must stay a pause.
			g.talk([["Pizarro","How many?"],["Soto","Tell the men forty thousand."],["Pizarro","And how many did you count?"],["Soto","Twice that."]])
			change(8)

func _approach(dt: float,forward: bool,rein: bool,helm: float):
	var z: float = horse.position.z
	var rate := 10.85 if Input.is_key_pressed(KEY_SHIFT) else 7.51
	var wanted := rate if forward else 0.
	if rein:wanted = 0.
	if absf(z-BATHS.STREAM)<9.:
		var gravel := ford_side<0 and absf(horse.position.x+4.27)<2.13
		wanted = minf(wanted,8.2 if gravel else 3.52)
	if forward:
		rode = true
		prompt_after = timer+12.
	if event==0 and timer>1.2:
		event = 1
		if not rode:line("","W   Ride      A / D   Guide      Shift   Gallop      S   Rein in")
	if not forward and timer>prompt_after:
		prompt_after = timer+21.
		line("","Hold W to ride. A and D guide the horse.")
	if event==1 and z<103.:
		event = 2
		line("Martinillo","Gravel left of the rock, sir. The current’s strong on the right.")
	if event==2 and z<55.:
		event = 3
		g.music("silence")
		line("Soto","Tell him what I say. Don’t mend it.")
		line("Martinillo","Some of it has no words, sir.")
	if event==3 and z< -18.:
		event = 4
		line("Martinillo","Wait until he looks at you.")
	if z<PARLEY+9.: wanted = minf(wanted,maxf(1.6,(z-PARLEY)*1.2))
	speed = move_toward(speed,wanted,dt*(6.9 if wanted>speed else 9.8))
	_move_ride(dt,helm)
	_lens(dt)
	if horse.position.z<=PARLEY:
		_halt()
		horse.position = at(0.,PARLEY)
		g.cam.position = at(3.78,KING+7.,2.34)
		g.cam.look_at(king.position+Vector3.UP*1.1)
		g.cam.fov = 39.
		g.talk([["Soto","My governor sends his friendship. Will you dine with him in the town?"],
			["Martinillo","He says the man from far away will not fight today. He asks you to eat with him."]])
		change(1)

func _portrait():
	g.cam.position = king.position+Vector3(.72,1.37,2.32)
	g.cam.look_at(king.position+Vector3.UP*1.16)
	g.cam.fov = 32.

func _answer(id: int):
	g.flags["offer"] = id
	if id==0:
		g.talk([["Atahualpa","Does it know that it is stronger than you?"],["Soto","No. We take care that it doesn’t find out."],
			["Atahualpa","I should like to see it run."]])
	else:
		g.talk([["Soto","Tell him I can put this horse in a gallop through the eye of a needle."],
			["Atahualpa","You have more room than that. Show me."]])

func _charge(dt: float,forward: bool,rein: bool):
	var gap: float = horse.position.z-TARGET
	if speed<.1 and not forward and not braking:
		if timer>5.5:
			line("","Hold W to gallop. Space pulls the reins.")
			timer = 0.
		return
	if rein and gap<18. and not braking:
		braking = true
		shortfall = gap-speed*speed/24.
		g.score.effect("steel",-19)
	# A short held beat lets the player read the gold posts before reining in.
	dt *= .72+.28*smoothstep(9.,18.,gap)
	var wanted := 0. if braking else (14.15 if forward else 8.9)
	speed = move_toward(speed,wanted,dt*(12. if braking else 11.6))
	_move_ride(dt,0.)
	_lens(dt)
	var remaining: float = horse.position.z-TARGET
	if remaining<=15.8 and not pointed:
		pointed = true
		g.words = ""
		g.queue.clear()
		line("","Space    Pull the reins at the gold pillars")
	if remaining<7.:
		for i in honor.size():
			var a = honor[i]
			var sign_side := signf(a.position.x)
			if absf(a.position.x)<3.13:
				walk(a,at(sign_side*3.45,a.position.z-.39),1.45,dt)
			else: a.play("watch")
	if remaining<=.01 or (braking and speed<=.01):
		_halt()
		for a in honor:a.play("watch")
		early = remaining>1.92
		close = braking and not early and shortfall> -2.1
		var p: Vector3 = horse.position
		g.cam.position = Vector3(3.75,p.y+1.61,p.z-2.)
		g.cam.look_at(Vector3(0.,p.y+1.69,p.z-1.22))
		g.cam.fov = 51.
		g.words = ""
		g.queue.clear()
		change(4)

func _report():
	change(7)
	await g.fade(1.,.39)
	if not is_inside_tree():return
	g.light("night")
	g.music("lament")
	g.note("Cajamarca","That night")
	g.trail.clear()
	var captain = person("captain","pizarro",-1.63,116.,1.1)
	horse.position = at(.32,116.)
	horse.rotation = Vector3(0.,-2.03,0.)
	g.player.position = horse.position
	for w in wings:w.visible = false
	ground_source.bonfire(-.47,117.18,.88)
	ground_source.vegetation()
	g.cam.position = at(1.59,119.86,1.83)
	g.cam.look_at(captain.position+Vector3(1.15,1.71,0.))
	g.cam.fov = 48.
	await g.fade(0.,.46)
	if not is_inside_tree():return
	change(9)
