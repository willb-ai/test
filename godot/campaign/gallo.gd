extends "res://campaign/chapter.gd"

const Island = preload("res://world/island.gd")
const Sea = preload("res://sea/sea.gd")
const CROSS := Vector2(62,90)
const CAST := ["ruiz","candia","molina","guard","sailor","guard","sailor","candia","guard","sailor","guard","sailor","jaren"]
const CUT := 9.
var sea
var guide
var molina
var lookout
var captain
var cargo
var boat
var ship
var people: Array = []
var trail_index := 0
var path := []
var furrow := MultiMesh.new()
var boarded := {}
var settling := {}
var drawing := false
var side := 1.
var lead_x := 0.
var swath := 0.
var start_pos := Vector3.ZERO
var partner := Vector3.ZERO
var ring := []
var meal := false
var sent := false
var first := false
var holds := 0.
var touched := false
var flicker := 0.0
var signal_fire
var coast_clock:=0.
var rolled := false
var sentry
var yard := []
var called := false

func begin():
	ground_source=Island.new()
	add_child(ground_source)
	sea=Sea.new()
	add_child(sea)
	sea.watch_feet(g.player)
	sea.wave_impact.connect(func(): g.sfx("splash"))
	g.light("sunset")
	g.music("shore")
	g.score.mix("fire","embers",-46.)
	g.follow_dist=7.6
	arrive(-8.3,10.9,-1.93)
	g.pitch=.005
	g._lens(.016,true)
	molina=person("molina","molina",-31.4,18.25,2.39,"kneel")
	guide=person("ruiz","ruiz",-15,10,1.8,"watch")
	person("candia","candia",-17,17,2.34,"rest")
	person("sick","sailor",-24.5,18.7,3.08,"wounded")
	person("mate","guard",-11.65,15.8,1.65,"kneel")
	lookout=person("watch","sailor",63.5,86.8,-2.8,"watch")
	g.note("Isla del Gallo","August 1527     ·     Thirteen months from home")
	g.say("Ruiz","Captain!  Molina heard a gun out at sea.  He’s in yellow, by the last fire.")
	for pt in Island.ROUTE: path.append(at(pt.x,pt.y))
	for i in 12:
		var a=TAU*i/12.
		ring.append(at(-10+cos(a)*3.05,16+sin(a)*2.63))

func follow_trail(dt):
	var q:Vector3=path[trail_index]
	var h:float=g.player.position.distance_to(guide.position)
	if h<16 or g.player.position.z>guide.position.z:
		if guide.position.distance_to(q)<.6 or walk(guide,q,5.8,dt,.55):
			if trail_index<path.size()-1: trail_index+=1
			else: guide.play("point")
	elif h>16:
		guide.motion(0)
		face(guide,g.player.position,dt)
	if timer>12. and not called and g.player.position.z<20.:
		called=true
		line("Ruiz","Through the trees, past the weapons. Follow the path to the cross.")
		g.aim(path[0])

func drift(dt):
	if stage<4 or stage>10:return
	coast_clock+=dt
	ship.position.z=move_toward(ship.position.z,-48.,dt*10.)
	ship.position.x=lerpf(-22.,8.,clampf((ship.position.z+236.)/188.,0.,1.))
	if boat: boat.position.z=move_toward(boat.position.z,-1.8,dt*3.3)

func step(dt: float,use: bool):
	var p:Vector3=g.player.position
	if elapsed>3.:g.follow_dist=move_toward(g.follow_dist,5.4,dt*.81)
	var dist=minf(p.distance_to(at(-29,16)),p.distance_to(at(-10,16)))
	if g.score.active.has("fire"):
		g.score.active.fire.volume_db=clampf(-9.-dist*2.5,-65.,-10.)
	if p.z < -2.2:
		g.player.position.z = -2.2
		g.player.velocity.z = maxf(0.,g.player.velocity.z)
	if p.z>121 or absf(p.x)>100: g.spawn_at(at(11,14),.3)
	drift(dt)
	match stage:
		0:
			if timer>3.7 and not first:
				first=true
				if p.z<13:g.aim(molina.position+Vector3.UP)
			if timer>2: walk(guide,at(-27,13.8),2.6,dt)
			if offer(molina.position,"Alonso de Molina  ·  listen",use,3.7):
				face(molina,p)
				molina.play("point")
				g.sfx("thunder")
				g.choice("Molina heard two shots. The lookout has had nothing to eat.",["Take the last ration up to him.","Leave it with the sick."],_ration)
			elif offer(guide.position,"Ask the pilot",use,2.4):
				line("Ruiz","By the little pot, Captain.  That’s Molina, the one from Úbeda.")
				g.aim(molina.position+Vector3.UP)
			elif p.z>23:
				_ration(1)
			elif timer>13 and not touched:
				touched=true
				molina.play("point")
				line("Molina","Over here, Captain!  By the pot.")
				g.aim(molina.position)
		1:
			follow_trail(dt)
			if p.z>23 and not sent:
				sent=true
				g.music("silence")
				g.sfx("thunder")
				g.score.mix("air","wind",-17)
			if p.distance_to(path.back())<10:
				ship=sea.spawn_boat("caravel",Vector3(-22,0,-236),.14)
				lookout.play("point")
				g.aim(ship.position+Vector3.UP*9)
				change(2)
		2:
			follow_trail(dt)
			if not first and timer>.9 and _in_sight(ship.position):
				first=true
				line("Pizarro","There. A square of white below the headland.")
			if timer>(1.9 if meal else 4.0) or first:
				if not first:line("Lookout","A sail!  She’ll pass us by.")
				g.aim(ship.position+Vector3.UP*8)
				change(3)
		3:
			follow_trail(dt)
			if timer>2.5 and not rolled:
				rolled=true
				line("Lookout","Thank you for the maize. Give me your powder, I can signal her." if meal else "My hands are shaking. Fire the signal for me.")
			if offer(lookout.position,"Signal the ship",use,5.6) or offer(path.back(),"Signal the ship",use,6.0):
				g.sfx("thunder")
				g.sfx("horn")
				g.hero.play("point")
				_flare(lookout.position+Vector3.UP)
				boat=sea.spawn_boat("longboat",Vector3(5,0,-39),.06)
				g.flags["ration"]=meal
				change(4)
		4:
			if timer>1.25:
				g.aim(path[-2])
				guide.motion(0)
				trail_index=maxi(trail_index-1,0)
				line("Ruiz","She’s putting a boat over. Come on!")
				g.music("pass")
				change(5)
		5:
			if trail_index>=0:
				if walk(guide,path[trail_index],6.4,dt,.55): trail_index-=1
			else: walk(guide,at(1.8,5.4),3.2,dt)
			if p.z<42 and not captain:
				_land()
				g.score.mix("air","surf",-17)
				g.aim(captain.position)
			if captain and p.z<24: change(6)
		6:
			if offer(captain.position,"Juan Tafur  ·  hear the order",use,4.):
				face(captain,p)
				g.aim(captain.position+Vector3.UP)
				g.music("silence")
				captain.play("read")
				g.talk([["Juan Tafur","I’ve come from Panamá to take your men home."],["Juan Tafur","Someone hid a letter inside the cotton you sent the governor’s wife."],["Juan Tafur","“There goes the drover, here stays the butcher.”  The butcher is you."]])
				change(7)
			elif timer>6 and not called: g.aim(captain.position); called=true
		7:
			cargo.hide()
			captain.play("idle")
			g.choice("The men are watching you.",["“Go home. No man owes me his life.”","“I’m going south. Who comes with me?”"],_speech)
		8:
			for i in people.size():
				walk(people[i],_rank(i),2.9,dt)
			if p.distance_to(at(0,CUT))<7.6:
				g.prompt("Take out your sword")
				if use:
					g.sfx("steel")
					side=-1.0 if p.x>0 else 1.0
					start_pos=p
					lead_x=-side*5.5
					change(9)
			elif timer>8 and not touched:
				touched=true
				g.aim(at(0,CUT))
		9:
			for i in people.size(): walk(people[i],_rank(i),2.9,dt)
			var edge=at(lead_x,CUT+.6)
			g.locked=true
			g.hero.motion(3.25)
			face(g.hero,edge-g.player.position,dt)
			g.player.position=g.player.position.move_toward(edge,dt*3.85)
			if g.player.position.distance_to(edge)<.06:
				g.hero.draw_line(side,false)
				g.hero.rotation.y=side*PI*.5
				g.custom_camera=true
				change(10)
		10: _cut(dt,use)
		11:
			if timer>4.5:g.prompt("Walk across your line  ·  W")
			if p.z>CUT+1.85:
				g.aim(at(0,4))
				g.music("shore")
				change(12)
		12: _cross(dt,use)
		13: _lift(dt)
		14: _depart(dt,use)
		15:
			if timer>1.8: g.complete()

func _ration(share:int):
	first=false
	meal=share==0
	molina.play("rest")
	line("Molina","Ruiz knows the path. If you see a sail, signal before she rounds the point.")
	g.aim(guide.position)
	guide.play("watch")
	change(1)

func _in_sight(target:Vector3):
	return (target-g.cam.position).normalized().dot(-g.cam.global_basis.z)>.987

func _rank(i:int) -> Vector3:
	return at(-6.1+(i%7)*1.84+.52*floori(i/7.),6.15-1.8*floori(i/7.)-sin(i)*.34)

func _land():
	captain=person("tafur","tafur",5.5,3.1,-.6)
	# Yarn travels with the hand, including turns and gesture blends.
	cargo=MeshInstance3D.new()
	var m=SphereMesh.new()
	m.radius=.098
	m.height=.20
	var wool=StandardMaterial3D.new()
	wool.albedo_color=Color("d3ac78")
	wool.roughness=1.
	m.material=wool
	cargo.mesh=m
	captain.mount("R").add_child(cargo)
	cargo.position=Vector3(0,-.03,.068)
	for i in 5:
		var knot=MeshInstance3D.new()
		var t=TorusMesh.new()
		t.inner_radius=.096
		t.outer_radius=.106
		knot.mesh=t
		var cord=StandardMaterial3D.new()
		cord.albedo_color=Color("725231")
		knot.material_override=cord
		cargo.add_child(knot)
		knot.rotation=Vector3(i*.56,i*.37,.8)
	for i in CAST.size():
		var a=cast.get(CAST[i]) if i<3 else null
		if not a: a=person("crew"+str(i),CAST[i],_rank(i).x,_rank(i).z,0.,["watch","rest","idle"][i%3] if i!=12 else "kneel")
		people.append(a)
	people[1].play("watch")
	people[2].play("rest")
	called=false

func _speech(which: int):
	g.flags["speech"]=which
	line("Pizarro","Panamá is behind you. If you want to see what lies south, cross my line.")
	g.aim(at(0,CUT))
	touched=false
	change(8)

func _cut(dt:float,use:bool):
	# Frame the entire company over his shoulder. The cut follows the steel.
	var target=at((lead_x+side*swath)*.62,CUT-1.,1.05)
	g.cam.position=g.cam.position.lerp(target+Vector3(3.65,1.07,8.2),1.-exp(-dt*5.))
	g.cam.look_at(target)
	if not furrow.mesh:
		var b=BoxMesh.new()
		b.size=Vector3(.12,.025,.079)
		var mat=StandardMaterial3D.new()
		mat.albedo_color=Color("442719")
		b.material=mat
		furrow.transform_format=MultiMesh.TRANSFORM_3D
		furrow.mesh=b
		furrow.instance_count=111
		furrow.visible_instance_count=0
		for i in 111:
			furrow.set_instance_transform(i,Transform3D(Basis.IDENTITY,at(lead_x+side*i*.1,CUT+.018*sin(.5*i),.011)))
		var mark=MultiMeshInstance3D.new()
		mark.multimesh=furrow
		add_child(mark)
	g.prompt("Hold to cut the sand")
	var moving=timer>.36 and (use or Input.is_key_pressed(KEY_E) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_D))
	g.hero.draw_line(side,moving)
	if moving:
		var old=swath
		swath=minf(11.,swath+dt*3.6)
		g.player.position=at(lead_x+side*swath,CUT+.6)
		furrow.visible_instance_count=1+floori(swath*10.)
		if floori(old)!=floori(swath): g.score.effect("step",-17)
	if swath>=10.99:
		g.locked=false
		g.custom_camera=false
		g.yaw=0.
		g.pitch=.26
		g.hero.motion(0.)
		line("Pizarro","This side, with me.")
		change(11)

func _cross(dt:float,use:bool):
	var jar=people[12]
	for i in 12:
		if timer>i*.42+.4:
			var a=people[i]
			var x=-6.+i*1.02
			if walk(a,at(x,12.15+cos(i)*.85),1.55+(i%3)*.45,dt):
				face(a,at(x,CUT),dt)
	if timer<3.6: return
	var q=at(3.3,8.)
	if not holds and not walk(jar,q,1.03,dt):return
	jar.play("wounded")
	if not holds:
		g.aim(jar.position)
		line("Jarén","Captain, my leg. Can you give me your shoulder?")
		holds=1.
	if offer(jar.position,"Help Jarén across",use,2.45):
		g.locked=true
		start_pos=g.player.position
		partner=jar.position
		g.player.velocity=Vector3.ZERO
		g.hero.motion(1.6)
		change(13)
	elif offer(at(q.x,5.1),"Draw the line behind him",use,1.25):
		var extra=MeshInstance3D.new()
		var groove=BoxMesh.new()
		groove.size=Vector3(3.,.028,.082)
		extra.mesh=groove
		var dirt=StandardMaterial3D.new()
		dirt.albedo_color=Color("532919")
		extra.material_override=dirt
		add_child(extra)
		extra.position=at(q.x,5.1,.018)
		g.sfx("steel")
		g.flags["jaren"]="line"
		_leave()

func _lift(dt: float):
	var a=people[12]
	var from=partner-Vector3(.47,0,-.05)
	if timer<.78:
		g.player.position=start_pos.lerp(from,smoothstep(0.,.78,timer))
		g.hero.rotation.y=lerp_angle(g.hero.rotation.y,0.,clampf(dt*9,0,1))
		a.rotation.y=lerp_angle(a.rotation.y,0.,clampf(dt*9,0,1))
		return
	var u=clampf(timer-.78,0.,3.5)
	var d=(u-.5*maxf(0.,u-3.)**2/.5-.25*(1.-maxf(0.,1.-u*2.)**2))*1.25
	g.hero.play("shoulder_help")
	a.play("shoulder_lean")
	g.player.position=at(from.x,from.z+d)
	a.position=at(partner.x,partner.z+d)
	if timer>4.68:
		a.play("kneel")
		g.hero.play("idle")
		g.locked=false
		g.flags["jaren"]="shoulder"
		_leave()

func _leave():
	line("Ruiz","Thirteen men. I’ll bring a ship back for you, Captain.")
	g.music("lament")
	g.aim(at(-10,16))
	g.score.effect("horn",-16)
	change(14)

func _depart(dt:float,use:bool):
	var oars=boat.get_node("Oars")
	for a in [captain,guide]:
		var slot:=0 if a==captain else 1
		if slot in oars.crew:continue
		var seat:Vector3=boat.to_global(oars.seat(slot))
		var side:float=1. if slot==0 else -1.
		var edge:=seat+Vector3(side*1.16,0,.24)
		if not a in boarded:
			if walk(a,edge,2.7,dt,.21):
				boarded[a]=[a.position,0.]
				a.motion(1.52)
			continue
		boarded[a][1]+=dt
		var t:=clampf(boarded[a][1]/.91,0.,1.)
		var origin:Vector3=boarded[a][0]
		a.position=origin.lerp(seat,smoothstep(.0,1.,t))+Vector3.UP*(.74*sin(PI*t))
		a.rotation.y=lerp_angle(a.rotation.y,boat.rotation.y,dt*6.)
		if t>=1.:oars.man(slot,a)
	if oars.crew.size()==2:
		boat.position.z-=dt*2.3
		ship.position.z-=dt*4.
	for i in range(1,13):
		if timer>i*.23:
			var a=people[i]
			if i in settling or walk(a,ring[(i+9)%12],1.28 if i==12 else 2.1+sin(i)*.24,dt):
				settling[i]=true
				face(a,at(-10,16),dt)
				if i%3==1: a.play("kneel")
			elif i==12: a.play("limp")
	if timer>4. and offer(at(-10,16),"Keep watch by the fire",use,4.8):
		g.locked=true
		g.hero.play("kneel")
		change(15)

func _flare(pos:Vector3):
	var flash=OmniLight3D.new()
	add_child(flash)
	flash.position=pos
	flash.light_color=Color("ffbb70")
	flash.omni_range=10
	flash.light_energy=12
	create_tween().tween_property(flash,"light_energy",0.,.42)
