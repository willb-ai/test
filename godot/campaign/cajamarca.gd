extends "res://campaign/chapter.gd"

const Metal=preload("res://city/metal.gd")
var chair:=Node3D.new()
var bearers: Array=[]
var wings: Array=[]
var host: Array=[]
var king
var friar
var herald
var gun
var fuse:=Vector3(-5.,0.,-12.)
var z:=23.
var edge:=1.
var effort:=0.
var beating:=false
var warned:=false
var flare:=OmniLight3D.new()
var smoke:=CPUParticles3D.new()
const FALCONET=preload("res://city/falconet.gd")
var barrel=FALCONET.new()
var book
var horsemen=[]
var charge:=0.
var previous_lens:Transform3D
var held:=false
var released:=false
var duel
var flank:=""


func begin():
	ground_source=preload("res://city/court.gd").new()
	add_child(ground_source)
	ground_source.plaza()
	g.light("storm")
	g.sky.sky_mat.set_shader_parameter("overcast",.67)
	g.sky.sky_mat.set_shader_parameter("belt",Color("495977"))
	g.sky.sky_mat.set_shader_parameter("horizon",Color("fdc98b"))
	g.sky.sun.light_energy=2.15
	g.sky.sun.light_color=Color("ffdda6")
	var sun=Vector3(.134,.23,1.).normalized()
	g.sky.wind=sun
	g.sky.sun.look_at(-sun)
	g.sky.sky_mat.set_shader_parameter("sun",sun)
	g.sky.environment.fog_density=.0026
	g.music("drums")
	g.follow_dist=6.3
	arrive(-1.8,-21.,.07)
	g.pitch=.01
	g._lens(.01,true)
	g.note("Cajamarca","16 November 1532     ·     Late afternoon")
	_throne()
	for side in [-1,1]:
		var rank=preload("res://sea/ranks.gd").new()
		add_child(rank)
		for i in 10:
			for j in 18:
				var p=Vector3(side*(4.25+1.45*i+.27*sin(j*7+i)),0,j*1.48-4.+.32*cos(i+j))
				rank.soldier(p,PI+side*.19,.91+.1*sin(j*3+i*6),Color("e7b994"))
		rank.finish()
		rank.position.z=10.
		wings.append(rank)
		for i in 4:
			var a=person("guard"+str(host.size()),"inca",side*(3.5+1.54*i),4.+i*.57,PI)
			host.append(a)
	friar=person("valverde","valverde",2.,-4.,.2,"read")
	book=FALCONET.book()
	friar.mount("R").add_child(book)
	for i in 2:
		var mount=preload("res://characters/horse.gd").new()
		add_child(mount)
		mount.position=at((2*i-1)*13.,-25.)
		var rider=g.person("soto" if i else "guard")
		mount.saddle().add_child(rider)
		rider.play("ride",0.)
		horsemen.append(mount)
	herald=person("martin","interpreter",3.,-3.,0.)
	gun=person("candia","candia",-5.,-12.,.4,"kneel")
	person("soto","soto",-.04,-18.,-.2,"watch")
	g.say("Soto","He’s come in person. Go with the friar, but keep out of sight of the ranks.")
	_powder()

func _throne():
	add_child(chair)
	var art=Metal.new()
	for s in [-1.,1.]:
		art.part(chair,Vector3(.87*s,0.,0),Vector3(.13,.13,5.3),"713725")
		for t in [-1.,1.]:
			art.part(chair,Vector3(.87*s,0.,t*2.59),Vector3.ONE*.21,"ffbf51",true)
			art.part(chair,Vector3(.95*s,1.,t*.96),Vector3(.07,2.27,.07),"ffda64")
		art.part(chair,Vector3(.79*s,.55,0),Vector3(.37,.78,1.7),"a72925")
		for j in 3:
			var a=person("bearer"+str(bearers.size()),"inca",s*1.08,z+(j-1)*1.65,PI)
			bearers.append(a)
	art.part(chair,Vector3(0,.07,0),Vector3(2.,.24,2.24),"ffb942")
	art.part(chair,Vector3(0,.23,0),Vector3(1.9,.2,2.1),"941723")
	art.part(chair,Vector3(0,.48,.18),Vector3(1.,.52,1.),"9e4413")
	art.part(chair,Vector3(0,1.17,.68),Vector3(1.35,1.9,.19),"a11f16")
	art.part(chair,Vector3(0,2.16,0),Vector3(2.55,.18,2.59),"ae2222")
	art.part(chair,Vector3(0,2.05,0),Vector3(2.54,.07,2.6),"ffcf62")
	art.sun_disc(chair,Vector3(0,2.35,.7),.97)
	for i in 19:
		art.part(chair,Vector3((i-9)*.132,1.95,-1.27),Vector3(.065,.26+.09*cos(i),.06),"ffc94d")
	art.finish()
	king=g.person("atahualpa")
	chair.add_child(king)
	king.rotation.y=PI
	king.position=Vector3(0,.29,-.12)
	king.play("throne",0)
	_place(0.)

func _place(speed:float):
	chair.position=Vector3(0.,1.47+.041*sin(elapsed*7.)*speed,z)
	chair.rotation.z=.015*sin(elapsed*3.5)*speed
	for i in bearers.size():
		var a=bearers[i]
		a.position.z=z+(i%3-1)*1.65
		a.bear(speed)
	for a in wings:a.position.z=(z-6.)*.56

func _powder():
	add_child(barrel)
	barrel.position=fuse+Vector3(1.05,0.,.45)
	ground_source.block(barrel.position,Vector3(1.36,1.06,2.23))
	add_child(flare)
	flare.position=barrel.to_global(FALCONET.MUZZLE)
	flare.light_color=Color("ffac48")
	flare.light_energy=0.
	flare.omni_range=28.
	add_child(smoke)
	smoke.position=flare.position
	smoke.emitting=false
	smoke.one_shot=true
	smoke.amount=37
	smoke.lifetime=5.
	smoke.explosiveness=.93
	smoke.gravity=Vector3(1.2,1.,.42)
	smoke.direction=Vector3(.1,.12,1.)
	smoke.spread=27.
	smoke.initial_velocity_min=1.
	smoke.initial_velocity_max=4.8
	smoke.scale_amount_min=1.
	smoke.scale_amount_max=3.
	var m=QuadMesh.new()
	m.size=Vector2(2.8,2.8)
	var mat=ShaderMaterial.new()
	mat.shader=preload("res://city/powder.gdshader")
	mat.set_shader_parameter("cloud",preload("res://art/cirrus.webp"))
	m.material=mat
	smoke.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	smoke.mesh=m
	var gradient=Gradient.new()
	gradient.colors=PackedColorArray([Color("fff2be99"),Color("cca08400")])
	smoke.color_ramp=gradient

func step(dt:float,use:bool):
	var p:Vector3=g.player.position
	if stage>=3:
		charge+=dt
		for i in 2:
			var h:Node3D=horsemen[i]
			var t=clampf((charge-.46-i*.38)/5.4,0.,1.)
			var past=h.position
			h.position=Vector3((i*2-1)*(13.-9.*sin(t*PI)),0.,-25.+49.*t)
			var d=h.position-past
			if d.length()>.001:h.rotation.y=atan2(d.x,d.z)
			h.motion(d.length()/dt)
			if t>.01 and t<1. and floori(charge*5)!=floori((charge-dt)*5) and absf(h.position.z-p.z)<11.:
				g.score.step_sound("hoof",-10)
	if stage<=2:
		g.player.position.z=minf(g.player.position.z,z-3.2)
		if p.z>-5.:g.player.position.x=clampf(p.x,-3.55,3.55)
	match stage:
		0:
			z=maxf(6.,23.-timer*1.82)
			_place(1.82 if z>6. else 0.)
			for i in host.size():
				walk(host[i],at(host[i].position.x,-4.+(i%4)*.57),1.28,dt)
			if z<12.:
				walk(friar,at(.6,1.6),1.25,dt)
				walk(herald,at(2.,1.),1.36,dt)
			if z==6. and offer(friar.position,"Listen to the exchange",use,5.8):
				previous_lens=g.cam.transform
				g.player.velocity=Vector3.ZERO
				g.hero.motion(0.)
				friar.play("read")
				g.music("silence")
				g.aim(chair.position+Vector3.UP)
				g.talk([["Valverde","I am a priest of God. He speaks to us in this book."],["Atahualpa","Give it here."],["Atahualpa","It says nothing to me. Where are the things you took from my people?"]])
				change(1)
			elif timer>11. and not warned:
				warned=true
				g.aim(friar.position)
				line("Martín","Here. Stand behind me.")
		1:
			# Let the book come to rest before the shout. Hold the frame
			# low enough for the approaching ranks to fill the horizon.
			g.cam.position=Vector3(1.24,1.32,.92).lerp(Vector3(.66,.29,1.78),smoothstep(0.,2.,timer))
			g.cam.look_at(book.position.lerp(chair.position+Vector3.UP*.34,.19*smoothstep(.92,1.99,timer)))
			g.cam.fov=49.
			if timer<2.27:return
			g.locked=false
			g.custom_camera=false
			g.cam.fov=55.
			g.score.mix("air","wind",-24.)
			friar.play("point")
			g.aim(fuse)
			line("Candia","Captain! Here, by the gun. I need your signal.")
			change(2)
		2:
			walk(friar,at(6,-17),4.,dt)
			walk(herald,at(8,-18),4.45,dt)
			if offer(fuse,"Give Candia the signal",use,3.25):
				g.sfx("thunder")
				g.music("drums")
				barrel.shoot()
				flare.light_energy=24.
				smoke.restart()
				# Look over the gunner while the carriage recoils.
				g.focus_time=0.
				g.yaw=atan2(-p.x,z-p.z)
				g.pitch=.31
				g.queue.clear()
				g.words=""
				g.say("Soto","Take him alive! Break through the middle or follow the horses round!")
				change(3)
		3:
			flare.light_energy*=exp(-dt*13)
			for i in host.size():
				var a=host[i]
				if i==0 and not flank:
					if not duel and walk(a,at(-.72,-.55),3.51,dt):face(a,p,dt)
				else:
					walk(a,at((-1. if i<4 else 1.)*18.,19.-(i%4)*10.),3.7+sin(i),dt)
			for i in 2:
				wings[i].position.x=move_toward(wings[i].position.x,(-1 if i==0 else 1)*14.,dt*2.)
			var old=z
			z=minf(22.,z+dt*1.55)
			for a in bearers:a.rotation.y=lerp_angle(a.rotation.y,0.,dt*6.)
			_place((z-old)/dt)
			if _breakthrough(p,dt):return
			if timer>4. and not beating:
				beating=true
				g.sfx("horn")
				line("Soto","Run! Grab a pole at the back!")
			if offer(at(0,z-2.),"Seize a pole",use,3.4):
				edge=signf(p.x) if absf(p.x)>.01 else 1.
				g.locked=true
				g.player.velocity=Vector3.ZERO
				g.hero.play("shoulder_help")
				g.custom_camera=true
				change(4)
		4:
			var grip=at(edge*.87,z-2.74)
			g.player.position=g.player.position.move_toward(grip,dt*4.1)
			face(g.hero,grip+Vector3.BACK-g.player.position,dt)
			var centre=chair.position+Vector3.UP*.36
			g.cam.position=g.cam.position.lerp(centre+Vector3(4.7*edge,.22,-6.),1.-exp(-dt*3.))
			g.cam.look_at(centre)
			var low=sin(timer*4.5)
			var pull=Input.is_physical_key_pressed(KEY_S) or Input.is_key_pressed(KEY_E) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT)
			if timer>.56:
				g.prompt("Pull down as the pole dips" if low>0. else "Hold and drag back  ·  S")
				if pull or use:
					effort=minf(1.,effort+dt*(.14+.51*maxf(-low,0.)))
					if not held:g.sfx("steel")
				held=pull
			chair.position.y=1.47+.13*low-effort*.47
			chair.rotation.z=-edge*(effort*.36+low*.056)
			for i in bearers.size():
				if effort>.45 and signf(bearers[i].position.x)==edge:bearers[i].play("kneel")
			if effort>=1.:
				g.music("silence")
				g.sfx("thunder")
				king.play("fall")
				g.hero.play("kneel")
				change(5)
		5:
			chair.position.y=lerpf(chair.position.y,.15,dt*4.)
			for a in bearers:a.play("kneel")
			if timer>1.25 and not released:
				released=true
				g.choice("A sword comes down over the fallen Inca.",["Put your hand in its way.","Shout to Soto to stop it."],_shield)
		6:
			if timer>2.8:g.complete()

# The mounted wings leave a wide route on either side. A man who
# takes the short way has to get past the last guard. The litter keeps
# moving during the exchange, so the time spent here costs ground.
func _breakthrough(p:Vector3,dt:float)->bool:
	if flank:return false
	if duel:
		if duel.tick(dt):
			flank=duel.won
			g.flags["square_route"]=flank
			duel.free()
			duel=null
			g.locked=false
			g.custom_camera=false
			g.cam.fov=55.
			g.hero.motion(0.)
			g.aim(chair.position)
			g.yaw=0.
			g.jump=false
		return true
	if p.z< -3.65:return false
	if absf(p.x)>4.85:
		if p.z>1.2:
			flank="horses"
			g.flags["square_route"]=flank
			g.aim(chair.position)
		return false
	g.locked=true
	g.custom_camera=true
	g.player.velocity=Vector3.ZERO
	g.words=""
	g.queue.clear()
	duel=preload("res://combat/hold.gd").new()
	duel.intercept=true
	add_child(duel)
	duel.begin(self,[host[0]],Rect2(-6.,-6.6,12.,10.),false)
	return true

func frame_line(who:String,left:int):
	# Match cuts carry the book from the friar to the raised litter.
	if who=="Valverde":
		g.cam.position=friar.position+Vector3(1.33,1.53,1.12)
		g.cam.look_at(friar.position+Vector3.UP*1.39)
		g.cam.fov=42.
	elif who=="Atahualpa":
		king.speak(2.65)
		if left==0:book.reparent(king.mount("R"),false)
		g.cam.position=chair.position+Vector3(-.13,1.14,-2.55)
		g.cam.look_at(chair.position+Vector3(0.,1.11,0.))
		g.cam.fov=38.
func end_shot():
	g.cam.transform=previous_lens
	g.cam.fov=55.
	g.custom_camera=true
	g.locked=true
	g.score.mix("air","wind",-46.)
	book.reparent(self,true)
	var start:Vector3=book.position
	var finish:Vector3=chair.position+Vector3(-.24,0.,-2.72)
	finish.y=.049
	var spin=book.rotation
	var toss=create_tween()
	toss.tween_method(func(t:float):
		book.position=start.lerp(finish,t)+Vector3.UP*(t*(1.-t)*4.1)
		book.rotation=spin.lerp(Vector3(PI*.5,TAU+.39,0.),t)
	,0.,1.,.89)
	toss.tween_callback(func():g.score.effect("step",-16))

func _shield(which:int):
	g.flags["hand"]=which==0
	g.sfx("steel")
	g.music("lament")
	line("Pizarro","I said alive.")
	change(6)
