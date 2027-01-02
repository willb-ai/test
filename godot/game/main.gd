extends Node3D

const Person = preload("res://characters/person.gd")
const Island = preload("res://world/island.gd")
const Sea = preload("res://sea/sea.gd")
const paths = ["gallo","puna","sierra","banos","cajamarca","rescate","vilcaconga","cusco","lima"]
const places = ["I   Isla del Gallo","II   The crossing","III   The high road","IV   The baths","V   Cajamarca","VI   The room","VII   Vilcaconga","VIII   Cuzco","IX   Los Reyes"]
const STORE = "user://expedition.cfg"
var player := CharacterBody3D.new()
var portrait=preload("res://game/portrait.gd").new()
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
var backdrop := TextureRect.new()
var film := ColorRect.new()
var grade := ShaderMaterial.new()
var vista := ShaderMaterial.new()
var contrast := true
var title_view := true
var quality := 1
var perf_tick:=0.
var perf_frames:=0
var target_px:=1600
var deferred_capture:=false

func _ready():
	var save = ConfigFile.new()
	if save.load(STORE)==OK:
		saved=clampi(save.get_value("play","index",-1),-1,8)
		furthest=clampi(save.get_value("play","furthest",0),0,8)
		flags=save.get_value("play","flags",{})
	add_child(sky)
	quality=clampi(save.get_value("settings","quality",1),0,2)
	contrast=save.get_value("settings","film",true)
	sky.sun.shadow_enabled=save.get_value("settings","shadows",true)
	if save.get_value("settings","mute",false): score.quiet()
	get_viewport().size_changed.connect(_resolution)
	_resolution()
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
	grade.shader=preload("res://art/halation.gdshader")
	film.material=grade
	vista.shader=preload("res://art/vista.gdshader")
	backdrop.texture=preload("res://art/title.webp")
	backdrop.material=vista
	backdrop.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	for panel in [backdrop,film]:
		layer.add_child(panel)
		panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		panel.mouse_filter=Control.MOUSE_FILTER_IGNORE
	hud.g=self
	layer.add_child(hud)
	show_title()

func _resolution():
	# Keep text, flags and menus sharp on Retina. Only the 3D buffer scales.
	var window=get_viewport()
	var width=maxf(1.,window.get_visible_rect().size.x)
	var actual=DisplayServer.window_get_size().x
	if actual>0:width=actual
	target_px=[1152,1600,2240][quality]
	if OS.has_feature("web") and quality==1:target_px=1344
	if "swiftshader" in RenderingServer.get_video_adapter_name().to_lower():target_px=640
	window.scaling_3d_scale=clampf(target_px/width,.41,1.)
	window.msaa_3d=Viewport.MSAA_DISABLED if OS.has_feature("web") or quality==0 else Viewport.MSAA_2X
func show_title():
	if chapter: chapter.free()
	chapter=Node3D.new()
	add_child(chapter)
	reset_controls()
	mode="title"
	light("sunset")
	music("shore")
	score.mix("air","surf",-21)
	title_view=true
	player.hide()
	clock=0
	fade(0,.65)

func _process(dt):
	if mode=="choice":portrait.track(self,dt)
	if quality==1 and not title_view and mode=="play":
		perf_tick+=dt
		perf_frames+=1
		if perf_tick>2.:
			var rate=perf_frames/perf_tick
			perf_tick=0.
			perf_frames=0
			var width=maxi(1,DisplayServer.window_get_size().x)
			var window=get_viewport()
			var target=clampf(float(target_px)/width,.41,1.)
			if rate<36.:window.scaling_3d_scale=maxf(target*.72,window.scaling_3d_scale-.085)
			elif rate>55.:window.scaling_3d_scale=minf(target,window.scaling_3d_scale+.04)
	var aspect=hud.size.x/maxf(hud.size.y,1.)
	backdrop.visible=title_view
	film.visible=not title_view and contrast
	if title_view:
		clock+=dt
		var ratio=aspect/1.8253
		var cover=Vector2(minf(ratio,1.),minf(1.,1./ratio))*(.938+.031*exp(-clock*.45))
		vista.set_shader_parameter("cover",cover)
		vista.set_shader_parameter("drift",Vector2(.08+.075*sin(.16*clock),.392)*(Vector2.ONE-cover))
	elif contrast:
		var weight={"sunset":1.,"gold":.7,"dawn":.65,"day":.24,"frost":.39,"pacific":.38,"break":.26}.get(sky.current,.04)
		var d=sky.wind
		var front=-cam.global_basis.z.dot(d)
		var solar=cam.unproject_position(cam.position+d*50.)/hud.size if front>.22 else Vector2(-1.,-1.)
		grade.set_shader_parameter("weight",weight)
		grade.set_shader_parameter("coast",1. if sky.current in ["pacific","break","day","mist","storm"] else 0.)
		grade.set_shader_parameter("solar",solar)
		grade.set_shader_parameter("aspect",aspect)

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
		if mode=="talk":
			mode="play"
			if chapter.has_method("end_shot"):chapter.end_shot()
		return
	var pair=queue.pop_front()
	words=pair[1]
	by=pair[0]
	text_time=clampf(1.25+words.length()*.041,2.4,7.)
	if by.ends_with("Pizarro"): hero.speak(text_time-.5)
	elif is_instance_valid(chapter) and "cast" in chapter:
		for key in chapter.cast:
			var speaker=chapter.cast[key]
			if is_instance_valid(speaker) and speaker.has_method("speak") and (by.to_lower().ends_with(str(key).to_lower()) or by.to_lower().ends_with(speaker.role)):
				speaker.speak(text_time-.5)
				break
	if mode=="talk" and chapter.has_method("frame_line"):
		chapter.frame_line(by,queue.size())
	ignore_click=.15
func converse(actor,display_name:String,q:String,options:Array,when:Callable):
	portrait.begin(self,actor,display_name)
	choice(q,options,when)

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
	portrait.finish(self)
	locked=false
	speed_scale=1.
	custom_camera=false
	player.visible=true
	player.rotation=Vector3.ZERO
	hero.visible=true
	hero.position=Vector3.ZERO
	hero.carrying=false
	hero.reach(Vector3.ZERO,0.)
	hero.rotation=Vector3.ZERO
	hero.motion(0.)
	player.velocity=Vector3.ZERO
	cam.fov=55
	cam.near=.065
	cam.far=2350.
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
	if not deferred_capture:Input.mouse_mode=Input.MOUSE_MODE_VISIBLE

func start_level(i: int, fresh:=false):
	if scene_busy: return
	scene_busy=true
	deferred_capture=OS.has_feature("web") and mode in ["title","pause","chapters"]
	if deferred_capture:Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
	if fresh: flags.clear()
	mode="loading"
	await fade(1,.31)
	if chapter: chapter.free()
	reset_controls()
	title_view=false
	deferred_capture=false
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
	save.set_value("settings","quality",quality)
	save.set_value("settings","film",contrast)
	save.set_value("settings","shadows",sky.sun.shadow_enabled)
	save.set_value("settings","mute",score.mute)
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
	if is_instance_valid(chapter):
		chapter.process_mode=Node.PROCESS_MODE_DISABLED if to in ["pause","help","map"] else Node.PROCESS_MODE_INHERIT
	mode=to
	use=false
	jump=false
	Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if mode in ["play","talk"] else Input.MOUSE_MODE_VISIBLE
func activate(id):
	if mode=="choice":
		portrait.finish(self)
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
		"quality":
			quality=posmod(quality+1,3)
			_resolution()
		"contrast":contrast=not contrast
		"sound":score.quiet()
		"shadows":sky.sun.shadow_enabled=not sky.sun.shadow_enabled
		"resume":set_mode("play")
		"title":show_title()
		"settings","codex","credits","help","chapters","map":
			origin=mode
			set_mode(id)
		"back":set_mode(origin)
	if id in ["sound","quality","contrast","shadows"]:_save()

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
			"pause":set_mode("play")
			"map":set_mode(origin)
			"settings","codex","credits","help","chapters":set_mode(origin)
		return
	if key==KEY_M and mode in ["play","map"]:
		if mode=="play":origin="play"
		set_mode("map" if mode=="play" else origin)
		return
	if mode in ["title","pause","end","choice","chapters","help","map","settings","codex","credits"]:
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
		return
	if mode!="play" or not chapter:return
	if not custom_camera:
		var pan=float(Input.is_key_pressed(KEY_LEFT))-float(Input.is_key_pressed(KEY_RIGHT))
		var tilt=float(Input.is_key_pressed(KEY_DOWN))-float(Input.is_key_pressed(KEY_UP))
		if pan or tilt:
			focus_time=0.
			yaw+=pan*dt*2.05
			pitch=clampf(pitch+tilt*dt*1.66,-.69,1.02)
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
	# Slide past people instead of passing through them.
	for a in chapter.cast.values():
		if not is_instance_valid(a) or not a.visible or absf(a.global_position.y-player.position.y)>1.35:continue
		var off:Vector3=player.position-a.global_position
		off.y=0
		if off.length_squared()>.59:continue
		var n=off.normalized()
		var push=clampf((.54-off.length())/dt,-8.,2.)
		player.velocity+=n*maxf(0,push-player.velocity.dot(n))
	var ground_node=chapter.ground_source
	if ground_node and ground_node.has_method("heat") and ground_node.heat(player,dt):
		sfx("fire")
	player.move_and_slide()
	if player.position.y<retry.y-15: spawn_at(retry,yaw)
	var vel=player.get_real_velocity()
	var movement=Vector2(vel.x,vel.z).length()
	hero.travel(movement,sprint,player,dt)
	if player.is_on_floor():
		foot+=movement*dt
		if foot>(1.5 if sprint else 1.16):
			foot=0
			if index==0 and player.position.z<21.:
				score.step_sound("sand",-18. if sprint else -21.)
			else:score.effect("step",-22)
