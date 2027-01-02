extends Node3D
## Hold the ground in front of the wounded. One committed attack at a time,
## but the second man manoeuvres while the first is recovering. All times
## advance on the chapter's physics tick, including recoil and attack tells.
const WEAPON=preload("res://combat/weapon.gd")
const RIBBON=preload("res://combat/ribbon.gd")
const GUARD=.43
const REACH=1.85
const CUT=.245
class Raider:
	var person
	var hand
	var phase:="close"
	var left:=0.
	var direction:=Vector3.ZERO
	var flank:=1.
	var blows:=0
	var retreat:=Vector3.ZERO
	var heavy:=true
	var exchanges:=0

var drill:=false
var intercept:=false
var g
var chapter
var sword
var foes: Array[Raider]=[]
var ribbon
var bounds: Rect2
var home: Vector3
var resolve:=3
var parries:=0
var required:=4
var cuts:=0
var sidesteps:=0
var attempts:=0
var won:=""
var finish:=.45
var age:=0.
var action:=""
var time:=0.
var request:=""
var buffer:=0.
var evade: Vector3
var momentum:=Vector3.ZERO
var invulnerable:=0.
var footfall:=0.
var spacing:=0.
var flash:=0.
var kick:=0.
var notice:=""
var notice_time:=0.
var sparks: Array[MeshInstance3D]=[]
var glint:=OmniLight3D.new()
var fuel:=0.
var origin: Vector3
var focus: Raider
var cam_aim: Vector3
var light:=OmniLight3D.new()
var rim:=OmniLight3D.new()

func begin(c,attackers: Array,area: Rect2,support: bool):
	chapter=c
	g=c.g
	bounds=area
	home=g.player.position
	g.note_time=0.
	required=1 if drill or intercept else (3 if support else 4)
	sword=WEAPON.new()
	add_child(sword)
	sword.equip(g.hero,true,drill)
	for person in attackers:
		var enemy:=Raider.new()
		enemy.person=person
		enemy.hand=WEAPON.new()
		add_child(enemy.hand)
		enemy.hand.equip(person,false,drill)
		enemy.flank=1. if foes.is_empty() else -1.
		enemy.retreat=person.position
		foes.append(enemy)
	_setup_light()
	var layer:=CanvasLayer.new()
	add_child(layer)
	ribbon=RIBBON.new()
	ribbon.fight=self
	layer.add_child(ribbon)
	ribbon.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ribbon.mouse_filter=Control.MOUSE_FILTER_IGNORE
	_ready_line()

func _ready_line():
	g.player.position=home
	g.hero.rotation.y=0.
	g.hero.motion(0.)
	action=""
	request=""
	momentum=Vector3.ZERO
	age=0.
	resolve=3
	parries=0
	cuts=0
	sidesteps=0
	spacing=0.
	invulnerable=0.
	flash=0.
	kick=0.
	for enemy in foes:
		enemy.person.position=enemy.retreat
		enemy.person.rotation.y=PI
		enemy.phase="close"
		enemy.left=0.
		enemy.blows=0
		enemy.exchanges=0
	focus=foes.front()
	_lens(0.,true)
	if drill:_tell("First touch",1.65)
	elif intercept:_tell("Clear a path",1.65)
	else:_tell("Hold Soto’s line" if attempts==0 else "Watch the raised mace. Parry as it falls.",2.65)

func _input(event):
	if not is_instance_valid(g) or g.mode!="play" or won or not resolve:return
	var next:=""
	if event is InputEventKey and event.pressed and not event.echo:
		match event.physical_keycode if event.physical_keycode else event.keycode:
			KEY_J:next="cut"
			KEY_K:next="parry"
			KEY_SPACE:next="dodge"
	elif event is InputEventMouseButton and event.pressed:
		if event.button_index==MOUSE_BUTTON_LEFT:next="cut"
		elif event.button_index==MOUSE_BUTTON_RIGHT:next="parry"
	if next:
		request=next
		buffer=.16

func _tell(text: String,duration: float):
	notice=text
	notice_time=duration

func _move_to(body,actor,delta: Vector3,dt: float,animate: bool):
	var old:Vector3=body.position
	var p:=old+delta
	var other: Vector3
	# Separate the three bodies, including a dodge against the edge.
	for enemy in foes:
		if enemy.person==body or enemy.phase=="away":continue
		other=enemy.person.position
		p=_space(p,other)
	if body!=g.player:p=_space(p,g.player.position)
	# Do not clamp a man still approaching the edge from the mountain.
	p.x=clampf(p.x,minf(bounds.position.x,old.x),maxf(bounds.end.x,old.x))
	p.z=clampf(p.z,minf(bounds.position.y,old.z),maxf(bounds.end.y,old.z))
	body.position=chapter.at(p.x,p.z)
	if actor==g.hero:
		var dx:float=chapter.ground(p.x-.25,p.z)-chapter.ground(p.x+.25,p.z)
		var dz:float=chapter.ground(p.x,p.z-.25)-chapter.ground(p.x,p.z+.25)
		actor.movement.normal=Vector3(dx,.5,dz).normalized()
	else:chapter._fit_grade(actor)
	if animate:
		var rate:=p.distance_to(old)/dt
		actor.motion(rate)
		if actor==g.hero:
			footfall+=rate*dt
			if footfall>.99:
				footfall-=.99
				g.score.step_sound("sand" if drill else "paving",-19.)

func _space(p: Vector3,other: Vector3) -> Vector3:
	var delta:=p-other
	delta.y=0.
	var d:=delta.length()
	if d>=.92:return p
	return p+(delta/d if d>.001 else Vector3.RIGHT)*(.92-d)

func _choose() -> Raider:
	var best:Raider
	var value:=INF
	for enemy in foes:
		if enemy.phase=="away":continue
		var distance:float=g.player.position.distance_to(enemy.person.position)
		if enemy.phase=="wind":distance-=1.
		elif enemy.phase=="open":distance-=1.2
		if distance<value:
			value=distance
			best=enemy
	return best

func _player(dt: float):
	var p:Vector3=g.player.position
	var toward:Vector3=focus.person.position-p
	toward.y=0.
	var stick:=Vector3(float(Input.is_physical_key_pressed(KEY_A))-float(Input.is_physical_key_pressed(KEY_D)),0.,
		float(Input.is_physical_key_pressed(KEY_W))-float(Input.is_physical_key_pressed(KEY_S))).normalized()
	# The view always looks uphill. Never invert the controls on a flank.
	var facing:=atan2(toward.x,toward.z)
	if not action or action=="parry":
		g.hero.rotation.y=lerp_angle(g.hero.rotation.y,facing,1.-exp(-dt*24.))
	if buffer>0. and not action:
		action=request
		buffer=0.
		time=0.
		match action:
			"cut":
				g.hero.rotation.y=facing
				g.hero.play("sword",.105)
				g.score.effect("scrape",-16.)
			"parry":
				g.hero.play("block",.08)
			"dodge":
				evade=stick
				if evade==Vector3.ZERO:
					evade=Vector3(toward.z,0.,-toward.x).normalized()
					if p.x>home.x:evade=-evade
					if drill or intercept:evade*=.7
				g.score.step_sound("sand" if drill else "paving",-13.)
	var old:=time
	time+=dt
	buffer-=dt
	var step:=Vector3.ZERO
	momentum=momentum.move_toward(stick*3.65 if not action else Vector3.ZERO,dt*29.)
	match action:
		"cut":
			step=toward.normalized()*minf(maxf(toward.length()-1.22,0.),3.2*dt) if time<.24 else Vector3.ZERO
			if time<.135:sword.pose("wind")
			else:sword.pose("cut",(time-.135)/.182)
			if old<CUT and time>=CUT:_hit(focus)
			if time>.62:action=""
		"parry":
			sword.pose("parry")
			if time>.64:action=""
		"dodge":
			step=evade*dt*(7.2*sin(PI*time/.45))
			sword.pose("stagger")
			if time>.45:action=""
		"hurt":
			step=evade*dt*maxf(.0,3.8-time*9.)
			sword.pose("stagger")
			if time>.59:action=""
		"riposte":
			sword.pose("parry")
			if time>.115:action=""
		_:
			sword.pose("")
			step=momentum*dt
	_move_to(g.player,g.hero,step,dt,not action or action=="dodge")

func _hit(enemy: Raider):
	var off:Vector3=enemy.person.position-g.player.position
	if off.length()>REACH or off.normalized().dot(g.hero.basis.z)<.31:return
	if enemy.phase not in ["open","spent"]:
		enemy.person.play("block",.04)
		_clash(enemy)
		_tell("His guard is up. Let him swing.",.92)
		return
	var counter:=enemy.phase=="open"
	enemy.blows+=2 if counter else 1
	cuts+=1
	enemy.person.play("hit",.065)
	g.score.effect("step",-7.)
	kick=.12
	enemy.phase="away" if drill or intercept or enemy.blows>=2 else "reel"
	enemy.left=.56
	_tell("One falls back" if enemy.phase=="away" else "He gives ground",.98)

func _strike(enemy: Raider):
	var off:Vector3=g.player.position-enemy.person.position
	off.y=0.
	var dodge:=action=="dodge" and time<.36
	enemy.phase="spent"
	enemy.left=1.12 if enemy.heavy else .89
	enemy.person.play("sword",.052)
	enemy.person.player.seek(.25)
	if off.length()>1.94 or off.normalized().dot(enemy.direction)<.64 or dodge:
		if action=="dodge":sidesteps+=1
		_tell("Cut while he recovers",.85)
		g.score.effect("scrape",-13.)
		return
	if invulnerable>0.:return
	if action=="parry" and time<=GUARD:
		_clash(enemy)
		g.hero.play("parry",.04)
		action="riposte"
		time=0.
		enemy.phase="open"
		enemy.left=1.35
		enemy.person.play("hit",.058)
		parries+=1
		_tell("Countercut   ·   J",1.04)
		return
	resolve-=1
	invulnerable=1.28
	kick=.15
	flash=.59
	buffer=0.
	evade=enemy.direction
	g.score.effect("step",-6.)
	if not drill:g.score.effect("steel",-13.)
	action="hurt"
	time=0.
	g.hero.play("hit" if resolve else "drop",.073)
	if drill or intercept:_tell("Wait for the downswing",1.34)
	else:_tell("Parry at the fall of the mace" if resolve else "The line breaks",1.34)

func _advance(enemy: Raider,dt: float):
	var body=enemy.person
	var p:Vector3=body.position
	var toward:Vector3=g.player.position-p
	toward.y=0.
	var distance:=toward.length()
	var step:=Vector3.ZERO
	enemy.left-=dt
	enemy.hand.pose("")
	match enemy.phase:
		"away":
			if enemy.left<=0.:
				chapter.walk(body,enemy.retreat,3.53,dt)
			else:enemy.hand.pose("stagger")
			return
		"close":
			chapter.face(body,g.player.position,dt)
			var pace:=3.85 if enemy.flank>0. or age>5.1 else 1.83
			var offset:=toward.normalized()
			if distance<2.18 and spacing<=0.:
				enemy.phase="wind"
				enemy.heavy=(enemy.exchanges%2==0)==(enemy.flank>0.)
				enemy.left=1.08 if enemy.heavy else .79
				enemy.exchanges+=1
				spacing=enemy.left+1.05
				enemy.direction=offset
				body.play("block",.14)
			elif distance>1.52:
				if spacing>0. and distance<3.6:
					offset=(offset*.3+Vector3(offset.z,0.,-offset.x)*enemy.flank).normalized()
					pace=1.47
				step=offset*dt*pace
		"wind":
			if enemy.left>.34:
				chapter.face(body,g.player.position,dt)
				enemy.direction=toward.normalized()
			enemy.hand.pose("wind")
			if enemy.left<=.17:
				enemy.hand.pose("cut",(.17-enemy.left)*3.43)
				step=enemy.direction*minf(dt*4.62,maxf(.0,distance-1.19))
			if enemy.left<=0.:_strike(enemy)
		"spent","open","reel":
			if enemy.phase=="spent":enemy.hand.pose("cut",1.)
			else:enemy.hand.pose("stagger")
			if enemy.phase=="reel":step=-toward.normalized()*dt*2.4
			if enemy.left<=0.:enemy.phase="close"
	_move_to(body,body,step,dt,enemy.phase=="close")

func tick(dt: float) -> bool:
	age+=dt
	spacing-=dt
	invulnerable-=dt
	notice_time-=dt
	flash=maxf(0.,flash-dt)
	kick=maxf(0.,kick-dt)
	ribbon.queue_redraw()
	_light(dt)
	if won:
		finish-=dt
		if action=="cut":sword.pose("cut",1.)
		if finish>0.:return false
		g.hero.motion(0.)
		sword.pose("")
		return true
	if not resolve:
		time+=dt
		if time>=1.5:
			attempts+=1
			_ready_line()
		_lens(dt)
		return false
	focus=_choose()
	if not focus or parries>=required:
		won="relief" if parries>=required else "routed"
		if drill or intercept:won="parry" if parries else "cut"
		ribbon.hide()
		for enemy in foes:enemy.hand.pose("")
		if not drill and not intercept:g.sfx("horn")
		return false
	_player(dt)
	for enemy in foes:_advance(enemy,dt)
	_lens(dt)
	return false

func _lens(dt: float,snap:=false):
	var p:Vector3=g.player.position
	var offset:Vector3=focus.person.position-p
	var bearing:=offset.limit_length(2.4)
	# The opening lens is low enough to see the torches above the pass.
	# Rise over the shoulder if a man breaks around behind the captain.
	var flank:=smoothstep(.0,1.7,-bearing.z)
	var center:=p+bearing*.37+Vector3.UP*1.17
	var eye:=p+Vector3(-2.57 if drill else 2.57,1.23+flank*1.98,-3.56)
	eye.y=maxf(eye.y,chapter.ground(eye.x,eye.z)+1.02)
	var t:=1. if snap else 1.-exp(-dt*10.)
	g.cam.fov=48.
	g.cam.position=g.cam.position.lerp(eye,t)
	cam_aim=cam_aim.lerp(center,t)
	g.cam.look_at(cam_aim+Vector3(sin(age*95.),.72*cos(age*81.),0.)*kick*.57)
	light.position=p+Vector3(-2.05,2.4,-1.56)
	rim.position=p+Vector3(2.3,3.24,3.68)

func _setup_light():
	add_child(light)
	light.light_color=Color("ffb267")
	light.light_energy=0. if drill or intercept else 4.28
	light.omni_range=9.
	add_child(rim)
	rim.light_color=Color("b4d5ff")
	rim.light_energy=0. if drill or intercept else 6.35
	rim.omni_range=11.
	add_child(glint)
	glint.light_color=Color("ffdb9e")
	glint.omni_range=2.7
	glint.hide()
	var fire:=StandardMaterial3D.new()
	fire.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	fire.albedo_color=Color("ffe7ae")
	var streak:=BoxMesh.new()
	streak.size=Vector3(.012,.012,.115)
	for i in 17:
		var ember:=MeshInstance3D.new()
		ember.mesh=streak
		ember.material_override=fire
		ember.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(ember)
		ember.hide()
		sparks.append(ember)

func _clash(enemy: Raider):
	kick=.095
	if drill:
		g.score.effect("step",-7.)
		g.score.step_sound("rush",-8.)
		return
	g.sfx("steel")
	fuel=.34
	origin=g.player.position.lerp(enemy.person.position,.45)+Vector3.UP*1.42
	glint.position=origin
	glint.show()

func _light(dt: float):
	if fuel<=0.:return
	fuel-=dt
	var elapsed:=.34-fuel
	glint.light_energy=maxf(0.,.1-elapsed)*53.
	for i in sparks.size():
		var s:=sparks[i]
		s.visible=fuel>0.
		if not s.visible:continue
		var speed:=Vector3(cos(i*2.4)*2.7,sin(i*2.4)*3.45+1.32,cos(i*4.9)*1.58)
		s.position=origin+speed*elapsed+Vector3.DOWN*6.*elapsed*elapsed
		s.basis=Basis.looking_at(speed+Vector3.DOWN*12.*elapsed,Vector3.UP)
		s.scale=Vector3.ONE*fuel/.34
