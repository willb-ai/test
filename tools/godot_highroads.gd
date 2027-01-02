## Run once per argument using a disposable HOME. This writes expedition.cfg.
## godot --headless --fixed-fps 60 --path godot --script ../tools/godot_highroads.gd -- sierra
## Arguments: sierra, spur, vilcaconga, rush, cusco, shadow, escape
extends SceneTree
var g
var c
var down := {}
var scenario := ""
var indexed := {"sierra":2,"spur":2,"vilcaconga":6,"rush":6,"cusco":7,"shadow":7,"escape":7}
var previous := -1

func _initialize():
	run.call_deferred()

func key(code,pressed: bool):
	if down.get(code,false)==pressed:return
	down[code]=pressed
	var e := InputEventKey.new()
	e.keycode=code
	e.physical_keycode=code
	e.pressed=pressed
	Input.parse_input_event(e)
	Input.flush_buffered_events()

func tap(code):
	key(code,true)
	key(code,false)

func forward(x: float,z: float,sprint := true):
	var offset := Vector2(x-g.player.position.x,z-g.player.position.z)
	g.focus_time=0.
	if offset.length()>.48:g.yaw=atan2(offset.x,offset.y)
	key(KEY_W,offset.length()>.48)
	key(KEY_SHIFT,sprint)

func sierra(i: int,p: Vector3):
	var spur := scenario=="spur"
	var z := p.z+1.72
	forward(c.ground_source.road(z,spur),z)
	if spur and (absf(p.z-43.42)<.085 or absf(p.z-66.42)<.085):tap(KEY_SPACE)
	if i%8==0:tap(KEY_E)

func hold():
	key(KEY_W,false)
	key(KEY_SHIFT,false)
	var f=c.fight
	# Deliberately lose the first exchange on the rush route. The local
	# checkpoint must allow a rematch without riding up the pass again.
	if scenario=="rush" and f.attempts==0:return
	if f.action:return
	for enemy in f.foes:
		if enemy.phase=="wind" and enemy.left<.22:
			if scenario=="rush" and not f.sidesteps:tap(KEY_SPACE)
			else:tap(KEY_K)
			return
		if scenario=="rush" and enemy.phase=="open":
			tap(KEY_J)
			return

func vilcaconga(i: int,p: Vector3):
	if c.stage==8:
		hold()
		return
	if c.stage<2:forward(0.,53.)
	else:
		key(KEY_W,true)
		key(KEY_SHIFT,true)
	if i%9==0 and (scenario!="rush" or c.stage!=3 or p.z>97.):tap(KEY_E)

func cusco(i: int,p: Vector3):
	var slow := scenario=="shadow"
	if scenario=="escape" and c.stage==2:
		if not c.fled:
			key(KEY_W,false)
		else:
			if p.z<67.8:forward(-1.7,68.85)
			elif p.x> -13.65:forward(-14.5,68.4)
			else:forward(-14.45,85.)
			if i%8==0 and p.z>78.:tap(KEY_E)
		return
	if scenario=="escape" and c.stage==3 and p.x< -2.1:
		if p.z>68.84:forward(-14.34,67.7)
		else:forward(.57,68.)
		return
	if c.stage<=1:forward(0.,22.)
	elif c.stage==2:
		var advance: bool = not slow or c.pursuit>=3 or p.distance_to(c.thief.position)>10.
		if advance:forward(-.84,57.,not slow or c.pursuit>=4)
		else:key(KEY_W,false)
	elif c.stage==3:forward(.52,65.7)
	else:key(KEY_W,false)
	if i%10==0 and c.stage<5:tap(KEY_E)

# Distant ranges have no collision. Check their rendered mesh bounds,
# including the full camera orbit. A walk test alone missed the old wall.
func clear_road() -> bool:
	var corridor:=AABB(Vector3(-40.,-8.,-31.),Vector3(58.,68.,177.))
	var layers:=0
	for node in c.ground_source.get_children():
		if not node is MeshInstance3D:continue
		var mat=node.material_override
		if not mat is ShaderMaterial or mat.shader!=load("res://world/cordillera.gdshader"):continue
		layers+=1
		if (node.global_transform*node.get_aabb()).intersects(corridor):
			print("FAIL ridge crosses the route ",node.get_aabb())
			return false
	return layers>=8

func run():
	scenario=OS.get_cmdline_user_args()[0]
	g=load("res://game/main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	await g.start_level(indexed[scenario],true)
	c=g.chapter
	var reached := false
	if indexed[scenario] in [2,6] and not clear_road():
		quit(1)
		return
	for i in (4400 if scenario=="escape" else 3800):
		await physics_frame
		if g.mode=="loading":
			reached=c.stage==6
			break
		if c.stage!=previous:
			previous=c.stage
			print("Stage ",previous," at ",i/60.," s, ",g.player.position)
		if g.mode=="choice":
			tap(KEY_2 if scenario in ["shadow","spur"] else KEY_1)
		elif g.mode=="talk":
			if i%15==0:tap(KEY_E)
		else:
			match indexed[scenario]:
				2:sierra(i,g.player.position)
				6:vilcaconga(i,g.player.position)
				7:cusco(i,g.player.position)
	for code in down:key(code,false)
	if scenario=="spur":reached=reached and g.flags.get("relay",false) and g.flags.get("believed",false)
	if scenario=="sierra":reached=reached and g.flags.get("maize",false)
	if indexed[scenario]==6:reached=reached and g.flags.get("rescue",false)==(scenario=="vilcaconga")
	if scenario=="vilcaconga":
		reached=reached and g.flags.get("pass_held")=="relief" and g.flags.get("pass_parries")==3
	if scenario=="rush":
		reached=reached and g.flags.get("pass_retries")==1 and g.flags.get("pass_held")=="routed"
		reached=reached and g.flags.get("pass_cuts")==2 and g.flags.get("pass_dodges")==1
	if indexed[scenario]==7:reached=reached and g.flags.get("unseen",false)==(scenario=="shadow")
	if scenario=="escape":reached=reached and not g.flags.get("caught",true)
	print("PASS " if reached else "FAIL ",scenario," ",g.player.position," ",g.flags)
	for voice in g.score.get_children():
		if voice is AudioStreamPlayer:
			voice.stop()
			voice.stream=null
	OS.delay_msec(75)
	for i in 8:await process_frame
	quit(0 if reached else 1)
