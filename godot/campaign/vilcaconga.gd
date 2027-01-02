extends "res://campaign/chapter.gd"
## The Apurímac crossing, then the night relief of Soto's column.
const ANDES = preload("res://world/andes.gd")
const WATCH = preload("res://world/watch.gd")
const HORSE = preload("res://characters/horse.gd")
const MOON := Vector3(-.26,0.,.966)
var mount
var rider
var call_time := -1.
var speed := 0.
var hoof := 0.
var hit_time := 0.
var picked := false
var warned := false
var embarking := false
var seat_time := 0.
var rail_time := 0.
var sight := false
var approach := false
var reply := false
var reserve := false
var fight
const HOLD=preload("res://combat/hold.gd")

func begin():
	ground_source = ANDES.new()
	ground_source.gorge = true
	add_child(ground_source)
	g.light("storm")
	ground_source.watch.set_shader_parameter("ignition",0.)
	WATCH.position(g.sky,MOON,.24)
	g.music("pass")
	g.note("The Apurímac","November 1533")
	g.flags["rescue"]=false
	g.flags["struck"]=false
	person("keeper","interpreter",-2.21,6.9,2.2,"kneel")
	person("scout","guard",2.3,52.5,-2.7,"watch")
	mount = _horse(-.82,53.,0.)
	rider = g.person("pizarro",true)
	mount.saddle().add_child(rider)
	rider.play("ride",0.)
	rider.visible = false
	# The rider has come down from the front, just short of a bend.
	person("wounded","soldier",ground_source.road(86.)-2.3,86.,PI,"wounded")
	person("soto","soto",.4,158.,PI,"wounded")
	person("watch","guard",-2.,157.,-.22,"watch")
	person("guard","soldier",2.,159.,.6,"watch")
	person("hurt","sailor",-.64,158.7,2.24,"kneel")
	_horse(-4.32,157.,.75)
	_horse(5.23,158.,-.45)
	for i in 14:
		var x := (i-7)*3.32
		person("sentry"+str(i),"inca",x,181.+sin(i*4.)*4.,PI+sin(i)*.28,"watch")
	arrive(0.,1.)
	g.pitch=.037

func _horse(x: float,z: float,heading: float):
	var horse = HORSE.new()
	add_child(horse)
	horse.position=at(x,z)
	horse.rotation.y=heading
	return horse

func _mount():
	# Blend through the change of seat without moving the waiting horse.
	g.locked=true
	g.player.velocity=Vector3.ZERO
	face(g.hero,mount.position)
	g.hero.play("kneel")
	g.music("drums")
	g.fade(1.,.19)
	change(2)

func _ride_in():
	g.player.visible=false
	rider.visible=true
	g.custom_camera=true
	g.spawn_at(mount.position,0.)
	g.cam.fov=61.
	g.fade(0.,.38)
	g.note("Vilcaconga","W to ride   ·   A / D to steer   ·   Shift to gallop   ·   S to rein in")
	_ride_lens(.05,true)
	change(3)

func _steer() -> Vector2:
	# Steering is relative to the trail. Drawing the reins to a stop also
	# lets the horse back out of a collision or return for a fallen man.
	var turn := float(Input.is_physical_key_pressed(KEY_A))-float(Input.is_physical_key_pressed(KEY_D))
	var pace := 12. if Input.is_key_pressed(KEY_SHIFT) else 6.3
	var throttle := pace if Input.is_physical_key_pressed(KEY_W) else 0.
	if Input.is_physical_key_pressed(KEY_S): throttle=-2.8
	return Vector2(turn,throttle)

func _ride(dt: float,controls: Vector2):
	var p: Vector3 = g.player.position
	var z := p.z
	var lane: float = p.x-ground_source.road(z)
	var heading: float = (ground_source.road(z+1.)-ground_source.road(z-1.))*.5
	var push := controls.y
	if z < 52.1: push=maxf(push,1.6)
	if z > 153.5: push=minf(push,0.)
	if hit_time>0.: push=-1.35
	hit_time=maxf(0.,hit_time-dt)
	speed=move_toward(speed,push,dt*(13. if push<speed else 7.))
	var side := controls.x*(3.4+.14*absf(speed))
	if absf(lane)>2.5: side-=signf(lane)*(absf(lane)-2.5)*11.
	if hit_time>0.: side=lerpf(side,-clampf(lane*6.,-4.,4.),.74)
	var v := Vector3(heading,0.,1.).normalized()*speed+Vector3.RIGHT*side
	var down: float = -.9 if g.player.is_on_floor() else maxf(-21.,g.player.velocity.y-dt*18.)
	g.player.velocity = Vector3(v.x,down,v.z)
	if ground_source.heat(g.player,dt):
		g.sfx("fire")
		speed=0.
		hit_time=.52
	g.player.move_and_slide()
	for i in g.player.get_slide_collision_count():
		var wall: Vector3 = g.player.get_slide_collision(i).get_normal()
		if wall.y<.38 and wall.z<-.32 and speed>1.8 and hit_time<=0.:
			speed=-1.86
			hit_time=.49
			g.sfx("steel")
			break
	var actual: Vector3 = g.player.get_real_velocity()
	var pace := Vector2(actual.x,actual.z).length()
	mount.position=g.player.position
	var facing := atan(heading)+clampf(side*.105,-.47,.47)
	mount.rotation.y=lerp_angle(mount.rotation.y,facing,1.-exp(-dt*6.2))
	var incline := ground(p.x+sin(facing),z+cos(facing))-ground(p.x-sin(facing),z-cos(facing))
	mount.rotation.x=lerpf(mount.rotation.x,-atan(incline*.5),1.-exp(-dt*7.))
	mount.motion(pace)
	hoof+=pace*dt
	if hoof>1.83:
		hoof=0.
		g.score.step_sound("hoof",-13.)
	_ride_lens(dt)

func _ride_lens(dt: float,snap := false):
	var pos: Vector3 = mount.position
	var z := pos.z
	var x: float = ground_source.road(z+8.)
	var target := at(x,z+8.,2.1)
	var center := pos+Vector3.UP*2.28
	var pull: Vector3 = (target-center).normalized()
	var eye: Vector3 = center-pull*5.78+Vector3.UP*1.52
	eye.y=maxf(eye.y,ground(eye.x,eye.z)+1.88)
	g.cam.position = eye if snap else g.cam.position.lerp(eye,1.-exp(-dt*12.))
	g.cam.look_at(center.lerp(target,.53))
	g.yaw=atan2(pull.x,pull.z)

func _rescue(dt: float):
	seat_time+=dt
	var q := smoothstep(0.,1.25,seat_time)
	var patient = cast.wounded
	var goal: Vector3 = mount.saddle().global_position - mount.global_basis.z*.59
	var origin := at(ground_source.road(86.)-2.3,86.)
	patient.position=origin.lerp(goal,q)
	patient.position.y+=.18*sin(PI*q)
	patient.rotation.y=lerp_angle(PI,mount.rotation.y,q)
	if q>.46:patient.play("ride",.19)
	if q>=1.:
		patient.reparent(mount.saddle(),false)
		patient.position=Vector3(0,-.05,-.59)
		patient.rotation=Vector3.ZERO
		picked=true
		embarking=false
		g.flags["rescue"]=true
		line("Wounded rider","Their fires are on the high ground. Ours are below.")
		speed=0.

func _signal():
	g.sfx("horn")
	call_time=0.

func _listen(dt: float):
	if call_time<0.:return
	call_time+=dt
	if call_time>(.94 if picked else 1.83):
		g.sfx("horn")
		call_time=-1.
		if stage==3:
			if picked:line("Wounded rider","Slings above the bend. Ride hard. Keep right!")
			else:line("Almagro","A shell on the ridge. Keep below it.")
			change(4)
		elif stage==4:
			line("Almagro","That’s Soto’s man. He never could hold the top one.")
			change(5)

func _road(dt: float,use: bool):
	if embarking:
		_rescue(dt)
		_ride_lens(dt)
		return
	var p: Vector3=g.player.position
	var z := p.z
	if z>70. and not warned:
		warned=true
		line("Wounded rider","Here! By the fire!")
	if not picked and offer(cast.wounded.position,"Pull the rider up behind you",use,3.15):
		embarking=true
		cast.wounded.play("kneel")
		mount.motion(0.)
		g.player.velocity=Vector3.ZERO
		return
	_listen(dt)
	_slings(dt,p)
	var control := _steer()
	var stop := 105. if stage==3 else (138. if stage==4 else 154.)
	if z>stop-8.:
		# Ask before the stop so a player listening for the reply can ride through.
		if stage<5 and call_time<0. and offer(p,"Sound the trumpet" if stage==3 else "Answer the call",use): _signal()
		if z>stop and (call_time<0. or not picked):control.y=minf(0.,control.y)
	if z>131. and not sight:
		sight=true
		g.music("silence")
	if z>149. and stage==5:
		control.y=minf(control.y,3.)
		if offer(cast.soto.position,"Reach Soto’s line",use,6.7):
			mount.motion(0.)
			g.player.velocity=Vector3.ZERO
			g.talk([["Soto","Half the men thought you were the Inca with a stolen trumpet."],
				["Pizarro","And you?"],["Soto","I said it was too badly played."],
				["Soto","Two men coming down the slope. Give me time to get the wounded clear."]])
			change(7)
			return
	_ride(dt,control)

func _hold():
	rider.visible=false
	g.player.visible=true
	g.spawn_at(at(0.,164.),0.)
	g.music("drums")
	g.score.effect("scrape",-8.)
	g.fade(0.,.41)
	fight=HOLD.new()
	add_child(fight)
	fight.begin(self,[cast.sentry7,cast.sentry6],Rect2(-4.8,163.,9.6,11.),picked)
	change(8)

func _nightfall(dt: float):
	rail_time+=dt
	WATCH.between(g.sky,"storm","night",rail_time/5.,MOON)
	ground_source.watch.set_shader_parameter("ignition",smoothstep(.9,4.93,rail_time))

func step(dt: float,use: bool):
	var p: Vector3=g.player.position
	match stage:
		0:
			if p.y< -9. or p.z< -28. or absf(p.x)>60.:
				arrive(0.,6.)
				return
			if p.z>7. and not approach:
				approach=true
				line("Bridge keeper","Your riders went across at first light. They left a horse on the far bank.")
			if p.z>21. and not reply:
				g.sfx("thunder")
				reply=true
			if p.z>41.:
				g.aim(mount.position+Vector3.UP*1.7)
				line("Almagro","Soto pressed on without us. He’s cut off up there.")
				change(1)
		1:
			_nightfall(dt)
			if offer(mount.position,"Mount and ride to Soto",use,3.):
				_mount()
			elif not near(mount.position,5.):
				if offer(p,"Find your horse",use):g.aim(mount.position+Vector3.UP*1.5)
				if p.y< -9.:arrive(0.,49.)
		2:
			if timer>.24:_ride_in()
		3,4,5:
			if rail_time<5.:
				_nightfall(dt)
			_road(dt,use)
		7:
			if timer<=dt:g.fade(1.,.27)
			if timer>.30:_hold()
		8:
			if fight.tick(dt):
				g.flags["pass_held"]=fight.won
				g.flags["pass_parries"]=fight.parries
				g.flags["pass_cuts"]=fight.cuts
				g.flags["pass_dodges"]=fight.sidesteps
				g.flags["pass_retries"]=fight.attempts
				change(6)
		6:
			if not reserve:
				reserve=true
				g.music("lament")
				g.note("Dawn","9 November 1533")
				if fight.won=="relief":line("Soto","That trumpet I know. Almagro’s here.")
				elif picked:line("Wounded rider","Captain, save me a place at that fire.")
				else:line("Soto","They’re pulling back up the slope.")
			var t:=smoothstep(0.,4.6,timer)
			g.cam.position=g.cam.position.lerp(p+Vector3(3.8,2.9,-6.7),dt*1.6)
			g.cam.look_at(g.cam.position+(-g.cam.basis.z).lerp((p+Vector3.UP*(1.1+t*3.)+Vector3.BACK*4.-g.cam.position).normalized(),dt*2.))
			fight.light.light_energy=4.28*(1.-t)
			fight.rim.light_energy=6.35*(1.-t)
			WATCH.between(g.sky,"night","mist",timer/5.,MOON)
			ground_source.watch.set_shader_parameter("ignition",1.-smoothstep(.0,4.,timer))
			for i in 14:
				var a = cast["sentry"+str(i)]
				walk(a,at(a.position.x,210.),2.2,dt)
			if timer>4. or (timer>1. and use):g.complete()

var volley: Array[MeshInstance3D] = []
var volley_time := -1.
var zone := Vector3.ZERO
var hit := false

# The target is where a rider will be at a trot. A full gallop clears it,
# as does drawing rein or riding to the right of the stones.
func _slings(dt: float,p: Vector3):
	if volley_time<0. and p.z>109.:
		zone=at(ground_source.road(125.)+.88,125.)
		volley_time=0.
		if not picked:line("Almagro","Slings! To the right!")
		var ball := SphereMesh.new()
		ball.radius=.13
		ball.height=.26
		ball.radial_segments=9
		ball.rings=6
		var dust := StandardMaterial3D.new()
		dust.albedo_color=Color("cc9973")
		dust.emission_enabled=true
		dust.emission=Color("734526")
		dust.emission_energy_multiplier=.48
		for i in 12:
			var stone := MeshInstance3D.new()
			stone.mesh=ball
			stone.material_override=dust
			add_child(stone)
			volley.append(stone)
	if volley_time<0. or volley_time>3.7:return
	volley_time+=dt
	for i in volley.size():
		var destination := zone+Vector3(1.15*sin(i*5.3),.1,2.55*cos(i*3.4))
		var launch := destination+Vector3(9.+i*.67,7.+cos(i)*2.,13.+i*.25)
		var u := maxf(0.,(volley_time-i*.035)/2.08)
		if u<1.:
			volley[i].position=launch.lerp(destination,u)+Vector3.UP*18.*u*(1.-u)
			if not hit and volley[i].position.distance_squared_to(p+Vector3.UP*1.42)<1.7:
				hit=true
				g.flags["struck"]=true
				g.sfx("steel")
				hit_time=.76
				speed=-1.4
		else:
			var point := destination + Vector3(-3.,0.,-6.)*(u-1.)
			point.y=ground(point.x,point.z)+.1+maxf(0.,sin((u-1.)*9.5))*.74
			volley[i].position=point
			volley[i].visible=u<1.33
