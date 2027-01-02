extends Node3D

const Person = preload("res://characters/person.gd")
const Island = preload("res://world/island.gd")
const Sea = preload("res://sea/sea.gd")
const paths = ["gallo","puna","sierra","banos","cajamarca","rescate","vilcaconga","cusco","lima"]
const places = ["I   Isla del Gallo","II   The crossing","III   The high road","IV   The baths","V   Cajamarca","VI   The room","VII   Vilcaconga","VIII   Cuzco","IX   Los Reyes"]
const STORE = "user://expedition.cfg"
var player := CharacterBody3D.new()
var hero
var sky := preload("res://game/heavens.gd").new()
var hud := preload("res://game/hud.gd").new()
var score := preload("res://audio/sound.gd").new()
var cam := Camera3D.new()
var chapter
var mode := "title"
var index := 0
var saved := -1
var furthest := 0
var flags := {}
var origin := "title"
var trail: Array = []
var use := false
var jump := false
var locked := false
var custom_camera := false
var speed_scale := 1.0
var yaw := 0.0
var pitch := .14
var swivel := 0.0
var follow_dist := 4.25
var words := ""
var by := ""
var queue := []
var text_time := 0.0
var card := ""
var subtitle := ""
var note_time := 0.0
var action_text := ""
var answers := []
var question := ""
var callback: Callable
var veil := 1.0
var veil_tween: Tween
var contact := 0.0
var foot := 0.0
var clock := 0.0
var retry := Vector3.ZERO
var aim_point := Vector3.ZERO
var focus_time := 0.0
var ignore_click := 0.0
var scene_busy := false
var smooth_y := 0.
var boom := 4.2
var temp := Vector3.ZERO

func _ready():
	var save = ConfigFile.new()
	if save.load(STORE)==OK:
		saved=clampi(save.get_value("play","index",-1),-1,8)
		furthest=clampi(save.get_value("play","furthest",0),0,8)
		flags=save.get_value("play","flags",{})
	add_child(sky)
	add_child(score)
	add_child(player)
	player.floor_snap_length=.48
	player.floor_max_angle=deg_to_rad(53)
	player.floor_constant_speed=true
	player.safe_margin=.014
	player.floor_stop_on_slope=true
	var c := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius=.325
	capsule.height=1.75
	c.shape=capsule
	c.position.y=.88
	player.add_child(c)
	hero=person("pizarro",true)
	player.add_child(hero)
	cam.near=.065
	cam.far=2350.
	cam.fov=55
	add_child(cam)
	var layer := CanvasLayer.new()
	add_child(layer)
	hud.g=self
	layer.add_child(hud)
	show_title()

func show_title():
	if chapter: chapter.free()
	chapter=Node3D.new()
	add_child(chapter)
	reset_controls()
	mode="title"
	light("sunset")
	music("shore")
	score.mix("air","surf",-21)
	var land=Island.new()
	chapter.add_child(land)
	var sea=Sea.new()
	chapter.add_child(sea)
	player.position=Vector3(62,land.ground(62,90),90)
	var horse=preload("res://characters/horse.gd").new()
	chapter.add_child(horse)
	horse.position=Vector3(61,land.ground(61,93.65),93.65)
	horse.rotation.y=-3.55
	horse.motion(0.)
	hero.rotation.y=-2.06
	hero.play("idle")
	clock=0
	_title_lens()
	fade(0,1.1)

func _title_lens():
	var dir := Vector3(-.85,0,-.49).normalized()
	var right := dir.cross(Vector3.UP)
	var base := player.position
	cam.position = base-dir*(10.+cos(clock*.09)*.55)+right*(.63+.45*sin(.095*clock))+Vector3.UP*2.65
	cam.look_at(cam.position+dir+Vector3.UP*.013-right*.09)
	cam.fov=47

func person(model: String,cloak := false):
	var a = Person.new()
	a.setup(model,cloak)
	return a

func light(key: String): sky.set_mood(key)
func music(key: String): score.mix("score",key,-12.0)
func sfx(key: String): score.effect(key,-13 if key in ["step","splash"] else -6)
func prompt(label: String): action_text=label
func note(title: String,detail: String=""):
	card=title
	subtitle=detail
	note_time=4.3
func say(who: String,text: String):
	queue.append([who,text])
	if not words: _line()
func talk(lines: Array):
	if lines.is_empty():return
	mode="talk"
	queue=lines.duplicate()
	use=false
	_line()
func _line():
	if queue.is_empty():
		words=""
		by=""
		if mode=="talk": mode="play"
		return
	var pair=queue.pop_front()
	words=pair[1]
	by=pair[0]
	text_time=clampf(1.25+words.length()*.041,2.4,7.)
	ignore_click=.15
func choice(q: String,options: Array,when: Callable):
	queue=[]
	words=""
	question=q
	answers=options
	callback=when
	use=false
	set_mode("choice")

func fade(to: float,duration: float):
	if veil_tween: veil_tween.kill()
	veil_tween=create_tween()
	veil_tween.tween_property(self,"veil",to,duration)
	await veil_tween.finished

func reset_controls():
	locked=false
	speed_scale=1.
	custom_camera=false
	player.visible=true
	player.rotation=Vector3.ZERO
	hero.visible=true
	hero.position=Vector3.ZERO
	hero.rotation=Vector3.ZERO
	hero.play("idle")
	player.velocity=Vector3.ZERO
	cam.fov=55
	cam.near=.065
	follow_dist=4.25
	focus_time=0
	use=false
	jump=false
	note_time=0
	words=""
	queue.clear()
	action_text=""
	trail.clear()
	callback=Callable()
	score.mix("fire","",-24)
	Input.mouse_mode=Input.MOUSE_MODE_VISIBLE

func start_level(i: int, fresh:=false):
	if scene_busy: return
	scene_busy=true
	if fresh: flags.clear()
	mode="loading"
	await fade(1,.31)
	if chapter: chapter.free()
	reset_controls()
	index=i
	if i>=paths.size():
		saved=-1
		index=8
		_save()
		mode="end"
		music("silence")
		score.mix("air","",-42)
		scene_busy=false
		fade(0,2.)
		return
	saved=i
	furthest=maxi(furthest,i)
	_save()
	var script=load("res://campaign/"+paths[i]+".gd")
	chapter=script.new()
	chapter.g=self
	add_child(chapter)
	score.mix("air","surf" if i<=1 else "wind",-19.0 if i<=1 else -26.0)
	set_mode("play")
	ignore_click=.25
	chapter.begin()
	scene_busy=false
	fade(0,.54)

func _save():
	var save=ConfigFile.new()
	save.set_value("play","index",saved)
	save.set_value("play","furthest",furthest)
	save.set_value("play","flags",flags)
	save.save(STORE)

func complete():
	if scene_busy:return
	start_level(index+1)

func spawn_at(pos: Vector3,direction := 0.):
	player.position=pos+Vector3.UP*.06
	player.velocity=Vector3.ZERO
	hero.rotation.y=direction
	yaw=direction
	pitch=.138
	smooth_y=player.position.y
	retry=pos
	boom=follow_dist
	focus_time=0.0
	if not custom_camera:_lens(.016,true)
func aim(pos: Vector3):
	aim_point=pos
	focus_time=1.4
func _lens(dt: float,snap:=false):
	var p=player.position
	if focus_time>0:
		var v=aim_point-p-Vector3.UP*1.35
		yaw=lerp_angle(yaw,atan2(v.x,v.z),1.-exp(-dt*4))
		pitch=lerpf(pitch,clampf(-atan2(v.y,v.length())+.10,-.29,.40),1.-exp(-dt*4))
		focus_time-=dt
	smooth_y=p.y if snap else lerpf(smooth_y,p.y,1-exp(-dt*15))
	var mid=Vector3(p.x,smooth_y+1.48,p.z)
	var dir=Vector3(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
	var offset=-dir*follow_dist+dir.cross(Vector3.UP)*.48
	var query=PhysicsRayQueryParameters3D.create(mid,mid+offset,1,[player.get_rid()])
	var wall=get_world_3d().direct_space_state.intersect_ray(query)
	var available=offset.length() if not wall else maxf(.22,mid.distance_to(wall.position)-.24)
	boom = available if snap or boom>available else lerpf(boom,available,1.-exp(-dt*6))
	cam.position=mid+offset.normalized()*boom
	cam.look_at(cam.position+dir)
	hero.visible=boom>.65

func set_mode(to: String):
	mode=to
	use=false
	jump=false
	Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if mode in ["play","talk"] else Input.MOUSE_MODE_VISIBLE
func activate(id):
	if mode=="choice":
		var cb=callback
		callback=Callable()
		set_mode("play")
		cb.call(id)
		return
	if id is int:
		start_level(id)
		return
	match id:
		"continue": start_level(saved)
		"begin": start_level(0,true)
		"restart":start_level(index)
		"sound":score.quiet()
		"shadows":sky.sun.shadow_enabled=not sky.sun.shadow_enabled
		"resume":set_mode("play")
		"title":show_title()
		"help","chapters","map":
			origin=mode
			set_mode(id)
		"back":set_mode(origin)

func _input(e):
	if mode=="loading":return
	if e is InputEventMouseMotion:
		if mode=="play" and not custom_camera:
			if Input.mouse_mode==Input.MOUSE_MODE_CAPTURED or (e.button_mask & MOUSE_BUTTON_MASK_RIGHT):
				yaw-=e.relative.x*.0028
				pitch=clampf(pitch+e.relative.y*.0024,-.69,1.02)
				focus_time=0.
		else: hud.mouse(e.position,false)
		return
	var click=e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT and e.pressed
	var key=e.keycode if e is InputEventKey and e.pressed and not e.echo else 0
	if key==0 and not click:return
	if key==KEY_ESCAPE:
		match mode:
			"play":set_mode("pause")
			"pause","map":set_mode("play")
			"help","chapters":set_mode(origin)
		return
	if key==KEY_M and mode in ["play","map"]:
		set_mode("map" if mode=="play" else "play")
		return
	if mode in ["title","pause","end","choice","chapters","help","map"]:
		if click: hud.mouse(e.position,true)
		elif key in [KEY_LEFT,KEY_UP]: hud.move_focus(-1)
		elif key in [KEY_RIGHT,KEY_DOWN]: hud.move_focus(1)
		elif key in [KEY_ENTER,KEY_SPACE,KEY_E]: hud.action()
		elif mode=="choice" and key>=KEY_1 and key<KEY_1+answers.size(): activate(key-KEY_1)
		return
	if click and Input.mouse_mode!=Input.MOUSE_MODE_CAPTURED: Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
	if mode=="talk":
		if ignore_click<=0 and (click or key in [KEY_E,KEY_ENTER,KEY_SPACE]):_line()
	elif mode=="play":
		if click or key==KEY_E: use=true
		if key==KEY_SPACE:jump=true

func _physics_process(dt):
	ignore_click-=dt
	if mode=="title":
		clock+=dt
		_title_lens()
		return
	if mode!="play" or not chapter:return
	if words:
		text_time-=dt
		if text_time<=0:_line()
	note_time-=dt
	action_text=""
	var tap=use
	use=false
	chapter.tick(dt,tap)
	if mode!="play":return
	if not locked: _move(dt)
	jump=false
	if not custom_camera: _lens(dt)
	if player.visible:
		var pt=Vector2(player.position.x,player.position.z)
		if trail.is_empty() or pt.distance_squared_to(trail.back())>4.:
			trail.append(pt)
			if trail.size()>1600:trail.pop_front()
func _move(dt):
	var f=Vector3(sin(yaw),0,cos(yaw))
	var x=float(Input.is_physical_key_pressed(KEY_D))-float(Input.is_physical_key_pressed(KEY_A))
	var z=float(Input.is_physical_key_pressed(KEY_W))-float(Input.is_physical_key_pressed(KEY_S))
	var move=(f*z+f.cross(Vector3.UP)*x).normalized()
	var sprint=Input.is_key_pressed(KEY_SHIFT)
	var speed=(7.7 if sprint else 4.25)*speed_scale
	if move.length_squared()>.01:
		hero.rotation.y=lerp_angle(hero.rotation.y,atan2(move.x,move.z),1.-exp(-dt*15))
	var v=player.velocity
	v.x=move_toward(v.x,move.x*speed,dt*28)
	v.z=move_toward(v.z,move.z*speed,dt*28)
	if player.is_on_floor():
		v.y=6.3 if jump else -.3
		retry=player.position
	else:v.y=maxf(v.y-dt*18,-38)
	player.velocity=v
	var ground_node=chapter.ground_source
	if ground_node and ground_node.has_method("heat") and ground_node.heat(player,dt):
		sfx("fire")
	player.move_and_slide()
	if player.position.y<retry.y-15: spawn_at(retry,yaw)
	var vel=player.get_real_velocity()
	var movement=Vector2(vel.x,vel.z).length()
	hero.motion(movement,sprint)
	if player.is_on_floor():
		foot+=movement*dt
		if foot>(1.5 if sprint else 1.16):
			foot=0
			score.effect("step",-22)
