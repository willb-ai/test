extends "res://campaign/chapter.gd"
## Carmenca to the Coricancha. Two households ask Pizarro for an answer:
## the living heir on the ridge, the dead emperor in the court below.
const CAPITAL = preload("res://world/carmenca.gd")
const WATCH = preload("res://world/watch.gd")
const HEARTH = preload("res://world/hearth.gd")
const WITNESS = preload("res://game/witness.gd")
const VISTA := Vector3(-.19,0,.982)
const RUN := [Vector2(-3.5,33.),Vector2(.4,38.2),Vector2(.2,44.),Vector2(-.65,53.),Vector2(-1.93,57.4)]
var manco
var thief
var lamp
var courier := false
var second := false
var guessed := false
var keeper := false
var spoken := false
var entry := false
var escape := 0
var fled := false
var pursuit := 0
const ESCAPE := [Vector2(-1.4,67.4),Vector2(-14.,67.4),Vector2(-14.5,86.8)]
var carried
var panic := false
var looked := false
var delay := 0.
var found := false
var waiting := 0.
var flames: Array[Node3D]=[]
var witness: WITNESS
var dusk := 0.

func begin():
	for key in ["leave","caught","unseen","maize_gold"]:
		g.flags.erase(key)
	ground_source=CAPITAL.new()
	add_child(ground_source)
	g.light("frost")
	WATCH.position(g.sky,Vector3(.62,0.,.78),.33)
	g.sky.sky_mat.set_shader_parameter("disc",.046)
	g.sky.sky_mat.set_shader_parameter("high",Color("203054"))
	g.sky.sky_mat.set_shader_parameter("belt",Color("7c94bc"))
	g.sky.sky_mat.set_shader_parameter("horizon",Color("ffeaca"))
	g.sky.sky_mat.set_shader_parameter("sunset",0.)
	g.sky.environment.ambient_light_color=Color("adbbd5")
	g.sky.environment.fog_light_color=Color("9ba7c3")
	g.sky.environment.fog_density=.00172
	g.music("pass")
	g.note("Cuzco","15 November 1533")
	manco=person("manco","manco",1.46,-68.,-2.68,"watch")
	person("sancho","candia",-2.69,-54.,.57,"read")
	person("captain","inca",-2.38,-12.,2.83,"watch")
	person("page","guard",2.78,8.,-2.76)
	person("keeper","inca",6.9,15.6,-1.59,"talk")
	person("gardener","inca",-1.97,47.6,PI,"kneel")
	if g.flags.get("rescue",false):
		person("veteran","soldier",-14.4,68.9,2.63,"watch")
	for side in [-1.,1.]:
		for j in 4:
			var z := 6.1+j*6.2
			person("attendant"+str(side)+str(j),"inca",side*10.19,z,-side*1.52,"kneel" if j%2 else "watch")
		for j in 3:
			person("gate"+str(side)+str(j),"inca",side*(3.4+j*1.19),40.,PI)
	thief=person("sapper","sailor",-4.8,27.,.23,"watch")
	_lantern()
	arrive(0.,-74.)
	g.pitch=.111

func _lantern():
	lamp=Node3D.new()
	thief.mount("L").add_child(lamp)
	var fire := OmniLight3D.new()
	fire.light_color=Color("ff9a3c")
	fire.light_energy=4.9
	fire.omni_range=5.56
	lamp.add_child(fire)
	var globe := MeshInstance3D.new()
	var glass := CylinderMesh.new()
	glass.height=.235
	glass.bottom_radius=.093
	glass.top_radius=.071
	var mat := StandardMaterial3D.new()
	mat.albedo_color=Color("ffc770")
	mat.emission_enabled=true
	mat.emission=Color("ffb44a")
	mat.emission_energy_multiplier=3.5
	globe.mesh=glass
	globe.material_override=mat
	lamp.add_child(globe)
	globe.position.y=-.12

func _answer(id: int):
	g.flags["leave"]=id
	manco.play("talk")
	if id==0:line("Manco","Good. That is what I’ve been telling them.")
	else:line("Manco","Then I must tell them something else.")
	g.aim(at(0,-5.,1.))
	change(1)

func _descent(dt: float,use: bool):
	var p: Vector3=g.player.position
	var z: float=manco.position.z
	if z<11.:
		var goal := Vector3(1.17,0.,minf(11.,p.z+3.45))
		if goal.z>z:walk(manco,goal,clampf((p.z-z+3.)*1.68,2.,7.1),dt,.2)
		else:manco.motion(0.)
	else:face(manco,p,dt)
	if not courier and offer(cast.sancho.position,"Hear Sancho’s account",use,3.62):
		courier=true
		g.talk([["Pedro Sancho","I’ve written that nothing the Romans built is so worth seeing."],
			["Pizarro","They called my father the Roman. He never said why. Not to me."]])
		return
	if p.z> -39. and not second:
		second=true
		if g.flags.get("rescue",false):line("Pedro Sancho","That man you carried up the pass has walked the whole way down.")
		else:line("Manco","My brother’s captains have gone. Those are my people at the gate.")
	if p.z> -7. and not entry:
		entry=true
		g.aim(at(2.,18.,1.9))
		g.note("Haucaypata","The royal square")
		line("Page","The court is at dinner. Watch the men under the red canopies.")
	if p.z>6. and not spoken:
		spoken=true
		line("Keeper","Lower your voice. The old kings are listening.")
	if p.z>15.:
		g.aim(thief.position+Vector3.UP*1.21)
		line("Manco","There. One of your men, carrying a lamp. Where is he going?")
		g.note("Follow the lantern","Keep back when he turns. If he runs, catch him.")
		change(2)

func _court(use: bool) -> bool:
	if not keeper and offer(cast.keeper.position,"Ask for Huayna Capac",use,3.46):
		keeper=true
		face(cast.keeper,g.player.position)
		g.aim(at(9.7,15.4,2.3))
		g.talk([["Keeper","Huayna Capac asks which of his sons you stand with now."],["Pizarro","Manco."],
			["Keeper","And the one from Quito?"]])
		return true
	return false

func _lantern_road(dt: float,use: bool):
	var p: Vector3=g.player.position
	var gap := p.distance_to(thief.position)
	if fled:
		_escape(dt,use)
		return
	if pursuit<RUN.size():
		if gap<3.46 and not panic and pursuit<4:
			panic=true
			line("Sapper","Governor!")
			g.sfx("steel")
			g.music("drums")
		if not looked and pursuit==1 and not panic:
			looked=true
			delay=1.46
		if delay>0. and not panic:
			delay-=dt
			thief.play("watch")
			face(thief,p,dt)
			if gap<7.5 and absf(p.x-thief.position.x)<3.8:
				panic=true
				line("Sapper","He’s seen me!")
				g.music("drums")
			return
		var q: Vector2=RUN[pursuit]
		if walk(thief,at(q.x,q.y),5.43 if panic else 2.91,dt):pursuit+=1
	else:
		face(thief,at(-4.,58.),dt)
		thief.play("kneel")
		waiting+=dt
		if waiting>4.4:
			fled=true
			_pull_stalk()
			line("Gardener","He’s taken one! He’s going round the back!")
			g.aim(thief.position+Vector3.UP)
			g.note("The stolen stalk","Cut him off behind the western wall.")
			g.music("drums")
			return
	var stop := pursuit>=4 and near(thief.position,2.58)
	if stop or (pursuit==RUN.size() and gap<3.56):
		if offer(thief.position,"Stop the sapper",use,3.62):
			thief.play("talk")
			face(thief,p)
			g.flags["caught"]=waiting<3.2
			g.flags["unseen"]=not panic
			g.music("pass")
			g.aim(at(-3.1,57.4,1.4))
			g.choice("“It’s solid gold, Governor. Shall I pull a stalk for the Crown?”",
				["“Leave it where it grows.”","“One. Take only one.”"],_garden)
	elif gap>18. or (timer>8. and not near(thief.position,5.)):
		if offer(p,"Find the lantern",use):g.aim(thief.position+Vector3.UP*1.2)

func _pull_stalk():
	var stalks: MultiMesh = ground_source.grain.multimesh
	var gone := stalks.get_instance_transform(35)
	if carried==null:
		carried=MeshInstance3D.new()
		carried.mesh=stalks.mesh
		carried.material_override=ground_source.grain.material_override
		thief.mount("R").add_child(carried)
		carried.scale=Vector3.ONE*.77
		carried.position.y=-.23
		carried.rotation.x=.48
		gone.origin.y=-4.
		stalks.set_instance_transform(35,gone)
		g.sfx("steel")

func _escape(dt: float,use: bool):
	if escape<ESCAPE.size():
		var dest: Vector2=ESCAPE[escape]
		if walk(thief,at(dest.x,dest.y),5.28,dt):
			escape+=1
			if escape==2 and g.flags.get("rescue",false):
				escape=ESCAPE.size()
				line("Wounded rider","He’s here, Governor. I’ve barred the way.")
	elif not near(thief.position,4.):
		face(thief,g.player.position,dt)
		thief.play("watch")
	if offer(thief.position,"Seize the stolen stalk",use,3.35):
		thief.play("watch")
		face(thief,g.player.position)
		g.flags["caught"]=false
		g.flags["unseen"]=false
		g.music("pass")
		g.choice("“It was going to be melted down anyway.”",["“Put it back.”","“Give it to the treasurer.”"],_garden)
	elif not near(thief.position,8.) and offer(g.player.position,"Find the lantern",use):
		g.aim(thief.position+Vector3.UP)

func _garden(choice: int):
	g.flags["maize_gold"]=choice
	if choice==1:
		_pull_stalk()
		line("Gardener","That one was nearly ready.")
	else:
		if carried:
			var bed: MultiMesh = ground_source.grain.multimesh
			var original := bed.get_instance_transform(35)
			original.origin.y=.334
			bed.set_instance_transform(35,original)
			carried.visible=false
		line("Gardener","Mind the row. I’ve just watered it.")
	thief.play("kneel")
	g.note("The solar enclosure","Go to the doors of the Coricancha.")
	g.aim(at(0.,70.,3.))
	change(3)

func _follow(dt: float):
	# Manco comes through the same gate as the player, never a cut to a mark.
	var z: float=manco.position.z
	var x := 1.39 if z<45. else 1.64
	if walk(manco,at(x,66.),5.75,dt,.19):
		manco.play("watch")
		face(manco,g.player.position,dt)

func _threshold(dt: float,use: bool):
	if not found and g.player.position.z>60.:
		found=true
		g.aim(at(0.,68.,1.8))
	if near(manco.position,4.1) and manco.position.z>61.:
		face(manco,g.player.position,dt)
		if offer(manco.position,"Speak to Manco",use,4.1):
			var first := "I’m settled." if g.flags["leave"]==0 else "I’m ready to hear it now."
			if g.flags["maize_gold"]==1:first="You have your gold. Will you go home now?"
			var reply := "I know. You still have your shoes on."
			if g.flags.get("believed",false):reply="And those extra men you promised my brother? Where are they?"
			g.talk([["Manco",first],["Pizarro","We’re staying."],["Manco",reply]])
			change(4)
	elif not near(at(0.,67.),6.2) and offer(g.player.position,"Look for the temple",use):
		g.aim(at(0.,70.,3.))

func _siege():
	g.locked=true
	g.custom_camera=true
	g.player.visible=false
	g.music("silence")
	g.score.mix("air","fire",-12.)
	g.light("night")
	WATCH.position(g.sky,Vector3(-.81,0,.59),.65)
	for a in cast.values():a.visible=false
	ground_source.seats.visible=false
	# The street kitchen smoke sprites read as black specks against the sky.
	# At night only the smoke rising from the burning roof remains.
	for child in ground_source.get_children():
		if child is CPUParticles3D:child.visible=false
	for i in 3:
		var rescuer=person("defender"+str(i),"sailor",-22.,22.+4.16*i,PI,"kneel")
		rescuer.position.y=8.61
		rescuer.rotation.z=-.43
	g.sfx("thunder")
	g.note("Cuzco under siege","May 1536   ·   As the survivors remembered it")
	for p in ground_source.flame_seats:
		var f=HEARTH.new()
		add_child(f)
		f.position=p
		f.light(2.43,flames.size()+172)
		flames.append(f)
	witness=WITNESS.new()
	add_child(witness)
	witness.position=Vector3(-69.,59.,59.)
	witness.look_at(Vector3(1.,3.,12.),Vector3.UP,true)
	witness.scale=Vector3.ONE*1.88
	g.fade(0.,.68)
	line("Pedro Pizarro","I saw the roof catch fire. Then the flames went out.")
	change(6)

func _memory(dt: float,use: bool):
	var before:=dusk
	dusk+=dt
	# The two accounts have the roof to themselves. Follow the last spark
	# up to the wheel. Let the city back into frame as the clouds close.
	var lift:=smoothstep(4.1,10.7,dusk)
	var draw_back:=smoothstep(12.,18.6,dusk)
	var eye:=Vector3(-6.,4.9,15.5).lerp(Vector3(4.,2.4,9.),smoothstep(.0,17.,dusk))
	g.cam.position=eye
	g.cam.fov=41.+16.*draw_back
	var roof:=(Vector3(-22.,8.9,26.)-eye).normalized()
	var source:=(witness.position-eye).normalized()
	g.cam.look_at(eye+roof.slerp(source,lift-.64*draw_back))
	witness.reveal=smoothstep(5.75,10.4,dusk)*(1.-smoothstep(15.,19.3,dusk))
	var gold:=smoothstep(.3,.96,witness.reveal)
	g.sky.sun.light_energy=.43+1.35*gold
	g.sky.sun.light_color=Color("a4c7ff").lerp(Color("ffdb96"),gold)
	if before<3.6 and dusk>=3.6:
		line("Titu Cusi","My father’s men saw Black men on the roof, beating out every flame.")
	if before<5.2 and dusk>=5.2:
		g.score.mix("air","silence",-26.)
	if before<8.4 and dusk>=8.4:
		g.score.effect("bell",-11.)
		g.music("lament")
	for i in flames.size():
		var d := 1.-smoothstep(2.6+i*.24,5.1+i*.22,dusk)
		flames[i].scale=Vector3.ONE*maxf(.002,d)
		if d<=.002:flames[i].visible=false
	if (use and dusk>2.) or dusk>19.4:g.complete()

func step(dt: float,use: bool):
	var p: Vector3=g.player.position
	if stage<4 and (p.y< -4. or p.z< -98. or absf(p.x)>95. or p.z>148.):
		arrive(0.,[-71.,-19.,12.,57.][stage])
		return
	if stage in [1,2] and _court(use):return
	if stage in [2,3]: _follow(dt)
	match stage:
		0:
			if timer>.76 and not guessed:
				guessed=true
				line("Manco","I’m Manco, son of Huayna Capac. You’ve come to drive my enemies out of my city.")
			face(manco,p,dt)
			if offer(manco.position,"Speak to Manco",use,3.75) or p.z> -66.:
				guessed=false
				g.converse(manco,"Manco Inca","“Once I have my city back, you’ll go home with your gold?”",
					["“When you’re settled.”","“No, Manco.”"],_answer)
		1:_descent(dt,use)
		2:_lantern_road(dt,use)
		3:_threshold(dt,use)
		4:
			g.fade(1.,.44)
			change(5)
		5:
			if timer>.48:_siege()
		6:_memory(dt,use)
