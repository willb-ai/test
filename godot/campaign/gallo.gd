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
var return_lens:=Transform3D.IDENTITY
var boat
var ship
var people: Array = []
var trail_index := 0
var path := []
var scrape:CPUParticles3D
var boarded := {}
var settling := {}
var pennon
var strand
var rescued:=false
var hoisted:=false
var lens:=0.
var bearing:=0.
var sight:=0.
var learned:=false
var sail_start:=0.
var found:=false
var recovery=preload("res://world/beached.gd").new()
var side := 1.
var lead_x := 0.
var swath := 0.
var stepping := false
var start_pos := Vector3.ZERO
var partner := Vector3.ZERO
var ring := []
var meal := false
var sent := false
var first := false
var holds := false
var reminded := false
var crossing_time := 0.
var touched := false
var coast_clock:=0.
var beach_near:=false
var ashore:=false
var dismounted:={}
var waiting:={}
var rolled := false
var called := false
var drill
var practised := false
var invited:=false
var banked:=false
var lead := 0
var crossing_order := []
var across := {}
var shoulder_speed := 0.
var shoulder_heading := 0.
var parting := false
const BREAKS := [.62,2.86,3.61,4.83,5.43,5.94,6.87,7.21,7.98,8.63,9.19,9.88]
const YARD := Rect2(-12.5,4.5,7.2,9.)


func begin():
	ground_source=Island.new()
	add_child(ground_source)
	sea=Sea.new()
	add_child(sea)
	sea.watch_feet(g.player)
	sea.wave_impact.connect(func(): g.sfx("splash"))
	g.light("pacific")
	sea.light(g.sky.wind,.52)
	g.music("shore")
	g.score.mix("fire","embers",-46.)
	g.follow_dist=7.6
	arrive(-8.3,9.6,-2.22)
	g.pitch=.005
	g._lens(.016,true)
	molina=person("molina","molina",-31.4,18.25,2.39,"kneel")
	guide=person("ruiz","ruiz",-15,10,1.8,"watch")
	person("candia","candia",-10.8,11.85,2.34,"watch")
	person("sick","sailor",-24.5,18.7,3.08,"wounded")
	person("mate","guard",-11.65,15.8,1.65,"kneel")
	lookout=person("watch","sailor",63.5,86.8,-2.8,"watch")
	pennon=preload("res://world/standard.gd").new()
	add_child(pennon)
	recovery.setup(self)
	pennon.wet(1.)
	g.note("Isla del Gallo","August 1527     ·     Thirteen months from home")
	g.say("Candia","One pass, Captain? First touch.")
	for pt in Island.ROUTE: path.append(at(pt.x,pt.y))
	for i in 12:
		var a=TAU*i/12.
		ring.append(at(-10+cos(a)*3.05,16+sin(a)*2.63))
	strand=preload("res://world/strand.gd").new()
	add_child(strand)
	strand.setup(self)
	add_child(preload("res://world/traces.gd").new())
	add_child(preload("res://world/shorebirds.gd").new())
	g.hero.rig.skeleton_updated.connect(_grip)

func _grip():
	recovery.finish_pose()

func follow_trail(dt):
	var q:Vector3=path[trail_index]
	if trail_index==path.size()-1:q=at(60.,89.2)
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
	ship.position.x=lerpf(sail_start,8.,clampf((ship.position.z+236.)/188.,0.,1.))
	if boat: boat.position.z=move_toward(boat.position.z,-1.8,dt*4.1)
	if stage<=6:_landing(dt)

# Candia is already in the scene. Play to a single clean touch on the
# open sand, then return to the same instant in the rescue.
func _lesson(dt:float,p:Vector3) -> bool:
	if drill:
		if drill.tick(dt):
			drill.free()
			drill=null
			practised=true
			g.flags["practice"]=true
			g.locked=false
			g.custom_camera=false
			g.hero.motion(0.)
			g.cam.fov=55.
			cast.candia.play("rest")
			_alarm()
		return true
	if first or rescued or practised or not YARD.has_point(Vector2(p.x,p.z)):return false
	if not near(cast.candia.position,4.45):return false
	if not invited and not Input.is_physical_key_pressed(KEY_J):
		g.prompt("Spar with Candia", "J")
		return false
	g.locked=true
	g.custom_camera=true
	g.player.velocity=Vector3.ZERO
	g.words=""
	g.queue.clear()
	g.note_time=0.
	g.focus_time=0.
	drill=preload("res://combat/hold.gd").new()
	drill.drill=true
	add_child(drill)
	drill.begin(self,[cast.candia],YARD,false)
	return true

func _input(event):
	if g.mode=="play" and stage==0 and not drill and not first and event is InputEventKey and event.pressed and not event.echo and event.physical_keycode==KEY_J:
		invited=true

func _alarm():
	first=true
	g.sfx("thunder")
	g.queue.clear()
	g.words=""
	line("Ruiz","A gun, out at sea! Get the flag. We can signal from the headland.")
	g.aim(recovery.grip()+Vector3.UP*.36)

func step(dt: float,use: bool):
	var p:Vector3=g.player.position
	ground_source.beach.set_shader_parameter("sea_time",sea.clock)
	if recovery.update(dt):return
	if stage==0 and _lesson(dt,p):return
	if elapsed>3.:g.follow_dist=move_toward(g.follow_dist,5.4,dt*.81)
	var dist=minf(p.distance_to(at(-29,16)),p.distance_to(at(-10,16)))
	if g.score.active.has("fire"):
		g.score.active.fire.volume_db=clampf(-9.-dist*2.5,-65.,-10.)
	if p.z < -2.2:
		g.player.position.z = -2.2
		g.player.velocity.z = maxf(0.,g.player.velocity.z)
	if p.z>121 or absf(p.x)>100: g.spawn_at(at(11,14),.3)
	drift(dt)
	if stage in [1,5] and strand.tick(dt,use):return
	match stage:
		0:
			if not first and (timer>8. or p.z<8.1 or p.z>12.6 or p.x< -12.5):
				if not rescued:_alarm()
				else:first=true
			if not rescued and offer(recovery.grip(),"Pull the standard free",use,2.55):
				rescued=true
				recovery.start()
				return
			# The player may still be looking for the cloth or lining up a
			# pickup. Don't turn a held forward key back toward camp on a timer.
			if timer>5.2 and not learned and p.z>11. and p.x< -11.:_point_out()
			if first:walk(guide,at(-27,13.8),2.6,dt)
			if offer(molina.position,"Alonso de Molina  ·  listen",use,3.7):
				face(molina,p)
				molina.play("point")
				g.sfx("thunder")
				g.converse(molina,"Alonso de Molina","“Our lookout heard a gun. He hasn’t eaten in two days.”",["Take him the last ear of maize.","Leave it here for the sick."],_ration)
			elif offer(guide.position,"Ask the pilot",use,2.4):
				line("Ruiz","By the little pot, Captain.  That’s Molina, the one from Úbeda.")
				g.aim(molina.position+Vector3.UP)
			elif p.z>24:
				_ration(1)
			elif timer>13 and not touched and (rescued or p.z>8.):
				touched=true
				molina.play("point")
				line("Molina","Over here, Captain!  By the pot.")
				if rescued:g.aim(molina.position)
		1:
			follow_trail(dt)
			if p.z>23 and not sent:
				sent=true
				g.music("silence")
				g.sfx("thunder")
				g.score.mix("air","wind",-17)
			if p.distance_to(path.back())<6.8:
				ship=sea.spawn_boat("caravel",Vector3(-22,0,-236),.14)
				lookout.play("point")
				sail_start=-22.
				g.say("Lookout","I heard her. I can’t see her. Sweep the bay.")
				change(2)
		2:
			follow_trail(dt)
			if near(path.back(),7.):
				g.prompt("Look out to sea")
				if use or timer>1.8:_search()
			else:g.aim(path.back())
		3:
			follow_trail(dt)
			_sight(dt,use)
		4:
			var t=smoothstep(.42,1.53,timer)
			g.cam.fov=lerpf(18.,55.,t)
			var target=at(62.,82.,4.9)
			g.cam.position=target.lerp(g.player.position+Vector3(2.9,2.36,4.6),t)
			var a=lerp_angle(bearing,-2.58,t)
			g.cam.look_at(g.cam.position+Vector3(sin(a),-.07-.12*t,cos(a)))
			if timer>1.53:
				g.cam.fov=55.
				g.locked=false
				g.custom_camera=false
				g.yaw=-2.58
				g.pitch=.18
				g.aim(path[-2])
				guide.motion(0)
				trail_index=maxi(trail_index-1,0)
				line("Ruiz","They’ve seen us! Race you down!")
				g.music("pass")
				change(5)
		5:
			if trail_index>=0:
				if walk(guide,path[trail_index],6.4,dt,.55): trail_index-=1
			else: walk(guide,at(1.8,5.4),3.2,dt)
			if p.z<42 and not beach_near:
				beach_near=true
				g.score.mix("air","surf",-17)
				g.aim(captain.position)
			if ashore and p.z<24:
				g.flags["outran"]=guide.position.z>p.z+2.
				if g.flags.outran:line("Ruiz","You win, Captain! That’s Tafur by the boat. Why has he brought soldiers?")
				else:line("Ruiz","That’s Tafur in the shallows. Hear what he has to say.")
				change(6)
		6:
			if trail_index>=0:
				if walk(guide,path[trail_index],6.4,dt,.55):trail_index-=1
			elif walk(guide,_rank(0),4.55,dt):face(guide,captain.position,dt)
			if offer(captain.position,"Juan Tafur  ·  hear the order",use,4.):
				face(captain,p)
				g.aim(captain.position+Vector3.UP)
				g.music("silence")
				g.hero.motion(0)
				g.hero.rotation.y=atan2(captain.position.x-p.x,captain.position.z-p.z)
				g.player.velocity=Vector3.ZERO
				return_lens=g.cam.transform
				captain.play("watch")
				g.talk([["Juan Tafur","I’ve come from Panamá to take your men home."],["Juan Tafur","Your men smuggled a letter out in a ball of cotton. They begged us to come."],["Juan Tafur","They call you the butcher, Pizarro. How many have you buried?"]])
				change(7)
			elif timer>6 and not called: g.aim(captain.position); called=true
		7:
			captain.play("idle")
			g.choice("The men are watching you.",["“Go home. No man owes me his life.”","“I’m going south. Who comes with me?”"],_speech)
		8:
			for i in people.size():
				walk(people[i],_rank(i),2.9,dt)
			if p.distance_to(at(0,CUT))<7.6:
				g.prompt("Draw a line in the sand")
				if use:
					g.sfx("steel")
					side=-1.0 if p.x>0 else 1.0
					g.locked=true
					g.player.velocity=Vector3.ZERO
					lead_x=-side*5.5
					change(9)
			elif timer>8 and not touched:
				touched=true
				g.aim(at(0,CUT))
		9:
			for i in people.size(): walk(people[i],_rank(i),2.9,dt)
			var edge=at(lead_x,CUT+.6)
			var delta:Vector3=edge-p
			var pace:=minf(4.4,sqrt(26.*delta.length()))
			face(g.hero,delta,dt)
			var step_pos:=p.move_toward(edge,dt*pace)
			g.player.position=at(step_pos.x,step_pos.z)
			g.hero.motion(pace)
			if g.player.position.distance_to(edge)<.06:
				line("Pizarro","On that side lies Panama. On this side lies Peru.")
				g.hero.draw_line(side,false)
				g.custom_camera=true
				change(10)
		10: _cut(dt)
		11:
			# Walking across still works. A tap commits to the same step
			# regardless of which way the player has turned the camera.
			if not stepping:
				g.prompt("Step across towards Peru")
				if use:
					stepping=true
					g.locked=true
					g.player.velocity=Vector3.ZERO
			if stepping:
				var mark:=at(clampf(p.x,-4.9,4.9),CUT+2.1)
				var direction:=mark-p
				face(g.hero,direction,dt)
				var pace:=minf(2.3,sqrt(16.*direction.length()))
				var step_pos:=p.move_toward(mark,pace*dt)
				g.player.position=at(step_pos.x,step_pos.z)
				g.hero.motion(pace)
			if g.player.position.z>CUT+1.85:
				_pledge()
		12: _cross(dt,use)
		13: _lift(dt)
		14: _depart(dt,use)
		15:
			_depart(dt,false)
			_watch_fire(use)

func _ration(share:int):
	first=false
	meal=share==0
	molina.play("rest")
	line("Molina","Follow Ruiz to the cross. Wave that flag if you see a sail." if rescued else "Take my last charge of powder and follow Ruiz. Fire when you see a sail.")
	if not meal:
		cast.sick.play("rest")
	g.aim(guide.position)
	guide.play("watch")
	change(1)

func _point_out():
	learned=true
	molina.play("point")
	line("Ruiz","Molina’s calling you. Yellow coat, by the cooking pot.")
	g.aim(molina.position+Vector3.UP)

func _search():
	g.locked=true
	g.custom_camera=true
	g.player.velocity=Vector3.ZERO
	g.hero.play("watch")
	g.yaw=PI+.62
	bearing=g.yaw
	g.sfx("step")
	g.note("The headland","A   /   D     ·     Sweep the horizon")
	change(3)

func _sight(dt:float,use:bool):
	# No target marker. Pick out the moving white topsail between the headlands.
	sail_start=-22.+58.*sin(timer*.085)
	ship.position.x=sail_start
	var x=float(Input.is_physical_key_pressed(KEY_A))-float(Input.is_physical_key_pressed(KEY_D))
	var eye=at(62.,82.,4.9)
	var dest:Vector3=ship.position+Vector3.UP*8.
	var target=atan2(dest.x-eye.x,dest.z-eye.z)
	bearing=clampf(bearing+x*dt*.42,PI-.72,PI+.84)
	if timer>(4. if meal else 7.):
		if not rolled:
			line("Lookout","There. Just below the clouds.")
			rolled=true
		if x==0.:bearing=lerp_angle(bearing,target,dt*.89)
	lens=smoothstep(0.,1.,timer)
	g.cam.position=g.cam.position.lerp(eye,1.-exp(-dt*6.))
	g.cam.fov=lerpf(54.,18.,lens)
	g.cam.look_at(g.cam.position+Vector3(sin(bearing),-.07,cos(bearing)))
	var delta=absf(angle_difference(bearing,target))
	if delta<.10 or (sight>0. and delta<.148):
		sight+=dt
		if x==0.:bearing=lerp_angle(bearing,target,1.-exp(-dt*4.))
		if not found:
			found=true
			g.note_time=0.
			g.say("Pizarro","There. A square of white.")
		g.prompt("Raise the standard" if rescued else "Fire the signal")
		if (use or Input.is_key_pressed(KEY_E)) and timer>.45:
			g.flags["spotted"]=not rolled
			g.flags["ration"]=meal
			g.flags["standard"]=rescued
			if rescued:
				hoisted=true
				g.hero.carrying=false
				pennon.position=at(61.,85.)
				pennon.rotation=Vector3(0.,.28,0.)
				pennon.wet(.08)
				g.score.effect("canvas",-12.)
			else:
				g.sfx("thunder")
				_flare(lookout.position+Vector3.UP)
			g.sfx("horn")
			g.hero.play("point")
			boat=sea.spawn_boat("longboat",Vector3(5,0,-32),.06)
			_land()
			change(4)
	else:sight=0.


func _rank(i:int) -> Vector3:
	return at(-6.1+(i%7)*1.84+.52*floori(i/7.),6.15-1.8*floori(i/7.)-sin(i)*.34)

func _land():
	captain=person("tafur","tafur",5.5,3.1,-.6)
	# When the signal is sounded the company emerges from the shelters,
	# while Tafur and the first guard are still out at sea, rowing in.
	for i in CAST.size():
		var a=cast.get(CAST[i]) if i<3 else null
		if not a:a=person("crew"+str(i),CAST[i],-23.+(i-3)*1.68,13.8+1.2*sin(i),PI,"watch")
		people.append(a)
	var oars=boat.get_node("Oars")
	oars.man(0,captain)
	oars.man(1,people[3])
	called=false

func _landing(dt:float):
	var oars=boat.get_node("Oars")
	for slot in 2:
		var a=captain if slot==0 else people[3]
		var time=coast_clock-7.49-slot*.34
		if time<0.:continue
		if not slot in dismounted:
			dismounted[slot]=a.position
			oars.release(slot)
			a.motion(1.6)
		if time<.94:
			var progress=clampf(time/.94,0.,1.)
			var sand=at(5.+oars.side(slot)*1.42,-.91-slot*.74)
			a.position=dismounted[slot].lerp(sand,smoothstep(0.,1.,progress))+Vector3.UP*(.69*sin(PI*progress))
			a.rotation.y=lerp_angle(a.rotation.y,.86*oars.side(slot),.07)
		elif slot==0 and not ashore:
			if walk(captain,at(5.5,3.1),2.06,dt):
				ashore=true
				captain.play("watch")
		elif slot==0:face(captain,g.player.position,dt)
	for i in range(1,people.size()):
		if i==3 and coast_clock<8.8:continue
		if i in waiting or coast_clock<i*.21:continue
		var a=people[i]
		if walk(a,_rank(i),1.91+.12*(i%4),dt):
			face(a,at(.0,CUT))
			a.play("kneel" if i==12 else ["watch","rest","idle"][i%3])
			waiting[i]=true

func frame_line(who:String,left:int):
	if who!="Juan Tafur":return
	var v=Vector3(sin(captain.rotation.y),0.,cos(captain.rotation.y))
	var side_axis=v.cross(Vector3.UP)
	var focus=captain.position+Vector3.UP*(1.46 if left else 1.49)
	g.cam.position=focus+v*(2.35 if left else 1.52)+side_axis*1.13+Vector3.UP*.10
	g.cam.look_at(focus-side_axis*.18)
	g.cam.fov=38.
func end_shot():
	g.cam.transform=return_lens
	g.cam.fov=55.
func _speech(which: int):
	g.flags["speech"]=which
	g.note("The line in the sand","Walk to the open sand before the men.")
	g.aim(at(0,CUT))
	touched=false
	change(8)

func _cut(dt:float):
	# Frame the entire company over his shoulder. The cut follows the steel.
	var target=at((lead_x+side*swath)*.62,CUT-1.,1.05)
	g.cam.position=g.cam.position.lerp(target+Vector3(3.65,1.07,8.2),1.-exp(-dt*5.))
	g.cam.look_at(target)
	if not scrape:
		scrape=CPUParticles3D.new()
		# Dirt thrown from the actual moving point. Leave the line cut into
		# the sand material even when the blade is sheathed.
		var chip=SphereMesh.new()
		chip.radius=.009
		chip.height=.017
		chip.radial_segments=5
		chip.rings=2
		var earth=StandardMaterial3D.new()
		earth.albedo_color=Color("b4885b")
		chip.material=earth
		scrape.mesh=chip
		scrape.amount=42
		scrape.lifetime=.31
		scrape.emitting=false
		scrape.direction=Vector3(-side,.65,-.24)
		scrape.initial_velocity_min=.47
		scrape.initial_velocity_max=1.55
		scrape.spread=32
		scrape.gravity=Vector3.DOWN*6.3
		scrape.local_coords=false
		add_child(scrape)
	# A single tap starts the whole stroke. Ramp into the authored stride
	# and out again at the far edge, keeping the point on the sand.
	var moving:=timer>.24
	g.hero.draw_line(side,moving)
	scrape.emitting=moving
	if moving:
		var old=swath
		var pace:=minf(3.6,minf((timer-.24)*15.,sqrt(26.*(11.-swath))))
		g.hero.player.speed_scale*=pace/3.6
		swath=minf(11.,swath+dt*pace)
		g.player.position=at(lead_x+side*swath,CUT+.6)
		scrape.position=at(lead_x+side*swath,CUT,.025)
		ground_source.beach.set_shader_parameter("furrow",Vector4(lead_x,CUT,side,swath))
		if floori(old)!=floori(swath): g.score.effect("scrape",-16)
	if swath>=10.99:
		scrape.emitting=false
		g.locked=false
		g.custom_camera=false
		g.yaw=0.
		g.pitch=.20
		g.focus_time=0.
		g.hero.motion(0.)
		if g.flags.get("speech",1)==0:
			line("Pizarro","No man owes me his life. Choose for yourselves.")
		change(11)

func _pledge():
	# One man breaks ranks. The men who knew him follow first. The
	# wounded man makes his own attempt while the rear rank hesitates.
	lead=1 if g.flags.get("speech",1)==1 else 2
	crossing_order=[lead,0,3-lead,4,7,5,3,8,6,10,9,11]
	g.flags["first_across"]=CAST[lead]
	g.locked=true
	g.custom_camera=true
	g.hero.motion(0.)
	g.player.velocity=Vector3.ZERO
	face(g.hero,people[lead].position)
	g.note_time=0.
	g.music("silence")
	change(12)

func _volunteers(dt:float):
	var last:=crossing_time
	crossing_time+=dt
	if last<.62 and crossing_time>=.62:
		if lead==1:line("Candia","I’ve walked this far with you. Make room.")
		else:line("Molina","Who’s to cook for you if I go home?")
	if last<2.86 and crossing_time>=2.86:g.music("shore")
	for order in crossing_order.size():
		var i:int=crossing_order[order]
		if i in across:continue
		var a=people[i]
		if crossing_time<BREAKS[order]:
			if crossing_time>BREAKS[order]-.87:
				face(a,people[lead].position if order else g.player.position,dt)
				a.play("watch")
			continue
		var x:=_rank(i).x
		# Open an aisle for the man leaning on Pizarro's shoulder.
		if x>1. and x<4.:x+=1.78
		elif x>=4.:x+=1.45
		var z:=12.45+1.68*floori(i/7.)+.33*sin(1.6*i)
		var speed:=1.45+.12*(i%4)+.22*floori(i/7.)
		var old:float=a.position.z
		if walk(a,at(x,z),speed,dt):
			face(a,at(3.3,CUT))
			a.play(["watch","rest","idle"][i%3])
			across[i]=true
		elif old<CUT and a.position.z>=CUT:
			g.score._take("dust",5,-12. if order==0 else -21.)

func _cross(dt:float,use:bool):
	_volunteers(dt)
	if g.custom_camera:
		var a=people[lead]
		var f:=smoothstep(.0,3.45,timer)
		var focus:Vector3=a.position+Vector3.UP*1.11
		# The first man crosses the furrow in the foreground. The rest
		# of the company remains visible behind him, against the sea.
		g.cam.position=at(_rank(lead).x-2.2-f*1.8,12.16+f*1.66,1.25+f*.76)
		g.cam.look_at(focus.lerp(at(0,7.,1.15),.14+.26*f))
		g.cam.fov=40.+f*12.
		if timer<3.45 and not (use and timer>1.):return
		g.locked=false
		g.custom_camera=false
		g.cam.fov=55.
		g.yaw=atan2(3.3-g.player.position.x,7.6-g.player.position.z)
		g.pitch=.18
		g.focus_time=0.
		g.aim(at(3.3,7.6,1.))
	var jar=people[12]
	if timer<3.5:return
	var q=at(3.3,8.)
	if not holds and not walk(jar,q,1.94,dt):return
	jar.play("wounded")
	if not holds:
		g.aim(jar.position)
		line("Jarén","My leg, Captain. Lend me your shoulder.")
		holds=true
	# Both radii overlap at the far edge. Give the smaller target priority,
	# including on the frame the player taps the prompt.
	var behind:=at(q.x,5.1)
	if near(behind,1.25):
		if offer(behind,"Draw the line behind him",use,1.25):
			ground_source.beach.set_shader_parameter("second_line",true)
			g.sfx("steel")
			g.flags["jaren"]="line"
			_leave()
	elif offer(jar.position,"Help Jarén across",use,2.6):
		g.locked=true
		start_pos=g.player.position
		partner=jar.position
		g.player.velocity=Vector3.ZERO
		g.hero.motion(1.6)
		g.yaw=0.
		g.pitch=.23
		g.focus_time=0.
		change(13)
	elif timer>9.5 and not reminded and not near(jar.position,2.6):
		g.note("Jarén","Help him across or draw a new line behind him.")
		g.aim(jar.position)
		reminded=true

func _lift(dt: float):
	_volunteers(dt)
	var a=people[12]
	var from=partner-Vector3(.47,0,-.05)
	if timer<.78:
		var q:=start_pos.lerp(from,smoothstep(0.,.78,timer))
		var off:Vector3=q-g.player.position
		if timer<.55:face(g.hero,off,dt)
		else:g.hero.rotation.y=lerp_angle(g.hero.rotation.y,0.,clampf(dt*12,0,1))
		g.hero.motion(off.length()/dt)
		g.player.position=at(q.x,q.z)
		a.rotation.y=lerp_angle(a.rotation.y,0.,clampf(dt*9,0,1))
		return
	# The captain bears his weight. Stop with him or steer across the
	# furrow, keeping the shoulder offset fixed through the turn.
	var forward:=Input.is_physical_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)
	var steer:=float(Input.is_physical_key_pressed(KEY_A))-float(Input.is_physical_key_pressed(KEY_D))
	shoulder_speed=move_toward(shoulder_speed,1.28 if forward else 0.,dt*3.5)
	shoulder_heading=lerp_angle(shoulder_heading,steer*.52,1.-exp(-dt*4.))
	var frame:=Basis(Vector3.UP,shoulder_heading)
	partner+=frame.z*shoulder_speed*dt
	partner.x=clampf(partner.x,2.55,4.08)
	g.hero.play("shoulder_help")
	a.play("shoulder_lean")
	for actor in [g.hero,a]:
		actor.rotation.y=shoulder_heading
		actor.player.speed_scale=shoulder_speed/1.28
	var shoulder:=partner+frame*Vector3(-.47,0,.05)
	g.player.position=at(shoulder.x,shoulder.z)
	a.position=at(partner.x,partner.z)
	if not forward:g.prompt("Walk him across   ·   A / D to steer","W")
	if partner.z>CUT+2.2:
		a.play("kneel")
		g.hero.play("idle")
		g.locked=false
		g.flags["jaren"]="shoulder"
		_leave()

func _leave():
	g.note("The Thirteen","Join the men at the fire above the beach.")
	g.aim(at(-10,16))
	change(14)

func _depart(dt:float,use:bool):
	_volunteers(dt)
	# A quick rescue never cancels the last men's walk or sends anyone
	# directly from the wrong side of the line to the fire.
	if across.size()==12 and not parting:
		parting=true
		g.note_time=0.
		line("Ruiz","Thirteen. I’ll take that number back to Panamá.")
		g.music("lament")
		g.score.effect("horn",-17)
		timer=0.
	if not parting:
		if near(at(-10,16),4.8) and not g.words and g.note_time<=0.:
			g.note("The line","Wait for the last men to cross.")
			g.aim(people[crossing_order.back()].position+Vector3.UP)
		return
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
		if stage==15 or timer>i*.22:
			var a=people[i]
			if i in settling or walk(a,ring[(i+9)%12],1.28 if i==12 else 2.1+sin(i)*.24,dt):
				settling[i]=true
				face(a,at(-10,16),dt)
				if i%3==1: a.play("kneel")
			elif i==12: a.play("limp")
	if stage==14 and timer>1. and offer(at(-10,16),"Keep watch by the fire",use,4.8):
		g.locked=true
		g.custom_camera=true
		g.note_time=0.
		g.player.velocity=Vector3.ZERO
		face(g.hero,at(-10,16)-g.player.position)
		g.hero.play("kneel")
		g.score.mix("air","surf",-24.)
		g.score.mix("fire","embers",-13.)
		change(15)

func _watch_fire(use:bool):
	# Keep the company walking in the same world while the boat recedes.
	# A blue watch against the fire, then the open strait years later.
	var t:=smoothstep(0.,8.,timer)
	var dusk:=smoothstep(0.,5.,timer)
	var dir:=Vector3(-.85,0.,-.49)
	preload("res://world/watch.gd").between(g.sky,"pacific","night",dusk,dir)
	g.sky.current="night"
	sea.light(g.sky.wind,.52+.46*dusk)
	sea._material.set_shader_parameter("night",dusk)
	g.cam.position=at(-12.6-t*2.,21.8+t*2.,2.46+t*3.)
	g.cam.look_at(at(-10.,16.,1.21+1.24*t))
	g.cam.fov=56.+6.*t
	if timer>2.4 and not banked:
		banked=true
		line("Jarén","D’you suppose they can still see our fire?")
	if timer>8.6 or (timer>1.4 and use):g.complete()

func _flare(pos:Vector3):
	var flash=OmniLight3D.new()
	add_child(flash)
	flash.position=pos
	flash.light_color=Color("ffbb70")
	flash.omni_range=10
	flash.light_energy=12
	create_tween().tween_property(flash,"light_energy",0.,.42)
