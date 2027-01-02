extends "res://campaign/chapter.gd"
## A lateral, cutaway chamber. Near pillars, playable plane, treasure, carved
## arcade and distant sierra travel at different speeds in a single shot.
const Metal=preload("res://city/metal.gd")
var captive
var soto
var clerk
var cup
var archive:=Node3D.new()
var band:=Node3D.new()
var treasure: Array=[]
var glint:=OmniLight3D.new()
var dir:=1.
var pace:=0.
var walk_time:=0.
var target_x:=0.
var survey:=0.
var warned:=false
var handover:=false
var stolen:=false
var ink:=0.
var facing:=1.
var focus:=0.
var watched:=false
var days:=0
var looking:=false
var stars
var ribbons: Array=[]
var kero

func begin():
	g.light("mist")
	g.music("lament")
	g.score.mix("fire","embers",-23.)
	ground_source=preload("res://city/court.gd").new()
	add_child(ground_source)
	ground_source.chamber()
	# Shafts enter the room through the rear openings.
	var east=Vector3(-.32,.42,-1.).normalized()
	g.sky.sun.look_at(-east)
	g.sky.wind=east
	g.sky.sky_mat.set_shader_parameter("sun",east)
	g.sky.sun.light_energy=2.4
	g.sky.environment.fog_density=.003
	g.custom_camera=true
	g.locked=true
	arrive(-5.4,0.,PI*.5)
	g.cam.fov=27.
	g.cam.position=Vector3(-2.,2.4,15.6)
	g.cam.look_at(Vector3(-2.,2.1,0))
	captive=person("atahualpa","atahualpa_captive",2.8,-.58,-PI*.5,"watch")
	soto=person("soto","soto",8.1,-.8,-PI*.5,"rest")
	clerk=person("clerk","valverde",-8.1,-1.02,PI*.5,"read")
	g.note("The room","Cajamarca    ·    November 1532")
	g.say("Atahualpa","Your hand. Does it hurt?" if g.flags.get("hand",false) else "You wanted me alive. Come closer.")
	add_child(glint)
	glint.position=Vector3(1.4,3.,.3)
	glint.light_color=Color("ffcc7e")
	glint.light_energy=1.35
	glint.omni_range=8.
	_inventory()

func _inventory():
	var die=RandomNumberGenerator.new()
	die.seed=1533
	add_child(band)
	var paint=Metal.new()
	paint.part(band,Vector3(.5,0,0),Vector3(1,.115,.055),"b3261d")
	paint.finish()
	band.position=Vector3(4.25,2.38,-.94)
	band.scale.x=.001
	var art=Metal.new()
	art.part(self,Vector3(3.,1.7,-1.19),Vector3(2.69,3.4,.45),"4e4237")
	art.part(self,Vector3(3.,3.38,-1.19),Vector3(3.02,.16,.66),"70543a")
	for s in [-1.,1.]:
		art.part(self,Vector3(s*5.57,.34,-1.),Vector3(1.74,.68,1.08),"4a2820")
		art.part(self,Vector3(s*5.57,.73,-1.),Vector3(1.85,.15,1.17),"94231c")
		art.part(self,Vector3(s*5.57,.43,-.45),Vector3(1.64,.05,.03),"e5af4b")
	art.finish()
	for i in 3:
		var pile=Node3D.new()
		add_child(pile)
		pile.hide()
		pile.position=Vector3((i-1)*5.,0.,-3.3)
		var gold=Metal.new()
		for j in 115:
			var x=die.randf_range(-2.46,2.46)
			var y=die.randf()*(1.62-.4*absf(x))
			var a=die.randf_range(.21,.72)
			var rot=Vector3(die.randf_range(-.5,.45),die.randf(),die.randf_range(-.5,.55))
			var tint=["ffbc55","ffda64","c99752","deb16e","c2bcbc"][(j+i*2)%5]
			gold.part(pile,Vector3(x,y,die.randf_range(-.5,.52)),Vector3(a,.23,a*.89),tint,j%3>0,rot)
		gold.sun_disc(pile,Vector3(.81,1.31,0.),1.02)
		gold.finish()
		treasure.append(pile)
	kero=Metal.vessel()
	add_child(kero)
	kero.position=Vector3(5.4,.89,-.68)
	kero.rotation.x=-PI*.5
	kero.hide()
	cup=Metal.vessel()
	g.hero.mount("R").add_child(cup)
	cup.hide()

func _exit_tree():
	if is_instance_valid(cup):cup.queue_free()

func _axis()->float:
	var right=Input.is_physical_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)
	var left=Input.is_physical_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT)
	return float(right)-float(left)

func _pan(dt:float):
	var x:float=g.player.position.x
	var close=stage in [1,2,4,8]
	var dest=Vector3(clampf(x*.7,-4.,4.),2.12,10.8 if close else 14.7)
	g.cam.position=g.cam.position.lerp(dest,1.-exp(-dt*2.2))
	focus=lerpf(focus,x*.64,1.-exp(-dt*3.))
	g.cam.look_at(Vector3(focus,1.78,0.))
	glint.position.x=lerpf(glint.position.x,x*.67,1.-exp(-dt*1.5))
	glint.light_energy=1.55+.072*sin(elapsed*12.)
	if stage in [0,3,5,6,7]:
		var axis=_axis()
		pace=move_toward(pace,axis*3.27,dt*16.)
		var nx=clampf(x+pace*dt,-7.5,7.5)
		g.hero.motion(minf(2.54,absf(nx-x)/dt))
		if absf(pace)>.1:facing=signf(pace)
		g.hero.rotation.y=lerp_angle(g.hero.rotation.y,PI*.5*facing,1.-exp(-dt*11.))
		g.player.position=Vector3(nx,0.,0.)
		walk_time+=absf(nx-x)
		if walk_time>1.2:
			g.score.effect("step",-20.)
			walk_time=0.

func _reach(x:float,label:String,use:bool)->bool:
	if absf(g.player.position.x-x)<1.35:
		g.prompt(label)
		if use:
			g.hero.motion(0.)
			pace=0.
		return use
	if timer>4.:
		g.action_text=""
		if not warned:
			warned=true
			g.note("A     ·     D","Walk left and right through the room")
	return false

func step(dt:float,use:bool):
	if stage<9:_pan(dt)
	match stage:
		0:
			if _reach(2.8,"Hear his offer",use):
				captive.play("point")
				g.talk([["Atahualpa","I will fill this room with gold up to where I can reach. And twice with silver."],["Pizarro","What do you ask in return?"],["Atahualpa","Open that door."]])
				change(1)
		1:
			g.hero.play("point")
			# Sweep the measuring mark across the stone at arm's reach.
			g.prompt("Hold to mark the stone")
			if Input.is_key_pressed(KEY_E) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or use:
				ink=minf(1.,ink+dt*.83)
				band.scale.x=-maxf(.001,ink*2.54)
				g.player.position.x=lerpf(g.player.position.x,4.25-ink*2.54,dt*9.)
				g.hero.rotation.y=lerp_angle(g.hero.rotation.y,PI,dt*8.)
				if ink==1.:
					g.sfx("bell")
					captive.play("watch")
					g.hero.motion(0.)
					change(2)
		2:
			if timer>.6+days*1.21 and days<3:
				treasure[days].show()
				g.note(["January","March","June"][days]+" 1533",["The first loads arrive","The roads are full of porters","The furnaces are lit"][days])
				g.sfx("steel")
				days+=1
			if days==3 and timer>4.2:
				g.light("dawn")
				kero.show()
				g.say("Atahualpa","The cup on the right belonged to my father. Bring it to me before they melt it.")
				change(3)
		3:
			if _reach(5.4,"Take the cup",use):
				kero.hide()
				cup.show()
				g.hero.play("drink")
				clerk.play("point")
				g.talk([["Clerk","Every piece goes on the scale. Bring it to my table at the far end."]])
				change(4)
		4:
			g.choice("The clerk is watching.",["Carry it to the scale.","Pass it to the Inca while the clerk looks away."],_cup)
		5:
			looking=fmod(timer,5.)<2.25
			clerk.play("read" if looking else "watch")
			clerk.rotation.y=lerp_angle(clerk.rotation.y,PI*.5 if looking else -1.43,dt*6.)
			if not stolen and _reach(-5.57,"Weigh the cup",use):
				g.flags["cup"]="scale"
				kero.position.x=-5.57
				kero.show()
				g.say("Clerk","One more for the furnace.")
				_end_cup()
			elif stolen and _reach(captive.position.x,"Wait for him to turn" if looking else "Pass it behind your back",use):
				if looking:
					g.sfx("step")
					g.say("Clerk","Captain? Over here.")
				else:
					g.flags["cup"]="kept"
					captive.play("drink")
					cup.reparent(captive.mount("R"),false)
					g.say("Atahualpa","He used to pour the first mouthful on the ground.")
					_end_cup()
		6:
			if timer>2. and not handover:
				handover=true
				g.light("night")
				g.music("silence")
				g.note("A night in July","")
				for pile in treasure:pile.hide()
				g.say("Soto","Captain! They say an army is coming down the road.")
			if handover and _reach(7.32,"Give Soto his orders",use):
				g.talk([["Pizarro","Ride out and see for yourself. I want the truth."],["Soto","Keep him alive until I get back."]])
				change(7)
		7:
			soto.position.x=minf(11.,soto.position.x+dt*3.)
			soto.rotation.y=PI*.5
			soto.motion(3.)
			if timer>.42 and not watched:
				watched=true
				captive.play("watch")
				g.say("Atahualpa","Will he be back before morning?")
			if _reach(2.8,"Sit beside the prisoner",use):
				g.hero.play("kneel")
				g.talk([["Pizarro","I don’t know."],["Atahualpa","Then stay here a little while."]])
				change(8)
		8:
			g.music("lament")
			g.sfx("bell")
			g.note("26 July 1533","The council sentences Atahualpa to death")
			change(9)
		9:
			if timer>3.:_empty()
		10:
			if timer>4.5: g.complete()

func _cup(i:int):
	stolen=i==1
	if stolen:g.say("Pizarro","Watch his eyes. When he turns his back, now.")
	change(5)

func _end_cup():
	if not stolen:cup.hide()
	clerk.play("read")
	change(6)

func _empty():
	change(11)
	await g.fade(1.,.93)
	if not is_inside_tree():return
	captive.hide()
	g.hero.hide()
	clerk.hide()
	soto.hide()
	g.cam.position=Vector3(0.,1.58,3.7)
	g.cam.look_at(Vector3(0,2.5,-5.))
	g.cam.fov=39.
	g.note("Soto returns","There was no army on the road")
	g.say("Soto","You should have waited.")
	g.fade(0.,1.)
	change(10)
