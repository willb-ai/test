## godot --headless --path godot --fixed-fps 60 --script ../tools/godot_walk.gd
## Add -- spring (or -- spring powder) to take the bypass both ways.
## Add tap to step by key and cut a new line behind Jarén.
## Run with HOME pointing at a temporary directory. No teleporting between tasks.
extends SceneTree
var g
var island
var frames:=0
var failed:=false

func _initialize():
	run.call_deferred()
func check(ok,label):
	if not ok:
		print("FAIL ",label," stage=",island.stage," pos=",g.player.position," mode=",g.mode," prompt=",g.action_text)
		failed=true
		quit(1)
func key(k,down):
	var e=InputEventKey.new()
	e.keycode=k
	e.physical_keycode=k
	e.pressed=down
	Input.parse_input_event(e)
	Input.flush_buffered_events()
func tap(k):
	key(k,true)
	key(k,false)
func advance(n):
	for i in n:
		frames+=1
		await physics_frame
func walk(x:float,z:float,r:=.85):
	key(KEY_W,true)
	for i in 850:
		var off=Vector2(x-g.player.position.x,z-g.player.position.z)
		if off.length()<r: break
		g.yaw=atan2(off.x,off.y)
		g.focus_time=0.
		await advance(1)
	key(KEY_W,false)
	print("walk ",g.player.position," to ",x,"/",z," stage ",island.stage," t=",frames/60.)
	check(Vector2(x-g.player.position.x,z-g.player.position.z).length()<r+.1,"walk")
func run():
	g=load("res://game/main.tscn").instantiate()
	root.add_child(g)
	await advance(16)
	g.start_level(0,true)
	await advance(68)
	island=g.chapter
	var spring="spring" in OS.get_cmdline_user_args()
	var flag=not "powder" in OS.get_cmdline_user_args()
	if flag:
		await walk(-14.,.24,1.55)
		await advance(12)
		tap(KEY_E)
		await advance(24)
		check(island.rescued,"standard")
	await walk(-30.7,17.,1.6)
	await advance(20)
	tap(KEY_E)
	await advance(12)
	check(g.mode=="choice","ration")
	check(g.portrait.actor==island.molina and g.portrait.name=="Alonso de Molina","speaker")
	var head=island.molina.rig.to_global(island.molina._joint("head"))
	check(g.cam.is_position_in_frustum(head),"Molina out of view")
	var frame=g.cam.unproject_position(head)/root.get_visible_rect().size
	check(frame.x>.12 and frame.x<.88 and frame.y>.08 and frame.y<.6,"Molina behind subtitles")
	if flag:
		var staff=island.recovery
		check(g.hero.carrying and staff.pickup<0.,"incomplete lift")
		check(staff.grip().distance_to(staff.hand.global_position)<.025,"staff left the palm")
	tap(KEY_1 if flag else KEY_2)
	await advance(20)
	check(not g.portrait.name and not is_instance_valid(g.portrait.bounce),"portrait did not close")
	await walk(-25,12)
	await walk(0,11)
	if spring:
		await walk(12.,16.)
		await walk(20.,30.)
		await walk(26.,42.9,.6)
		if not flag:
			tap(KEY_SPACE)
			await advance(17)
		tap(KEY_E)
		await advance(62)
		check(g.mode=="choice","cache")
		tap(KEY_2 if flag else KEY_1)
		await advance(15)
		check(g.flags["spring_staff"]==flag,"reach")
		check(g.flags["spring_stores"]==("carry" if flag else "shared"),"stores")
		await walk(31.,49.)
		await walk(37.,60.)
		await walk(52.,72.)
		await walk(62.,90.,2.)
	else:
		for pt in island.path: await walk(pt.x,pt.z,2. if pt==island.path.back() else .85)
	await advance(130)
	key(KEY_D,true)
	for i in 148:
		if island.found: break
		await advance(1)
	key(KEY_D,false)
	await advance(5)
	check(island.stage==3 and island.found,"sighting")
	tap(KEY_E)
	await advance(112)
	check(island.stage>=4,"signal")
	if spring:
		await walk(52.,72.)
		await walk(37.,60.)
		key(KEY_SHIFT,true)
		await walk(20.,30.)
		key(KEY_SHIFT,false)
		check(g.flags.get("spring_run",false),"downhill")
		await walk(12.,16.)
	else:
		for i in range(island.path.size()-2,-1,-1):
			var pt=island.path[i]
			await walk(pt.x,pt.z)
	await walk(5.5,3.1,2.)
	await advance(18)
	tap(KEY_E)
	await advance(20)
	for i in 3:
		tap(KEY_E)
		await advance(25)
	check(g.mode=="choice","Tafur")
	var tap_route = "tap" in OS.get_cmdline_user_args()
	tap(KEY_1 if tap_route else KEY_2)
	await advance(15)
	await walk(-1. if tap_route else 2.,9)
	await advance(24)
	tap(KEY_E)
	await advance(125)
	check(island.stage==10,"Sword")
	check(g.words=="On that side lies Panama. On this side lies Peru.","speech")
	for i in 260:
		if island.stage==11:break
		await advance(1)
	check(island.stage==11,"Cut on tap")
	if tap_route:
		tap(KEY_E)
		await advance(90)
		check(island.stage==12,"Step E")
		check(island.lead==2 and island.across.is_empty(),"Molina goes alone")
		await advance(300)
		await walk(3.3,5.1,.75)
		await advance(8)
		tap(KEY_E)
		await advance(12)
		check(island.stage==14 and g.flags.get("jaren","")=="line","Jarén re-cut")
	else:
		await walk(0,11.3)
		await advance(340)
		check(island.lead==1 and island.across.size()<5,"Candia and the first rank")
		await walk(3.3,8.,1.)
		await advance(10)
		tap(KEY_E)
		await advance(105)
		check(island.stage==13 and island.partner.z<9. and g.action_key=="W","support before stepping")
		key(KEY_W,true)
		for i in 240:
			await advance(1)
			if island.stage==14:break
		key(KEY_W,false)
		check(island.stage==14,"Jarén")
	await walk(-9.,14.,2.0)
	await advance(490)
	check(island.across.size()==12 and island.parting,"all men crossed")
	print("Boot contacts ",g.score.contacts)
	check(g.score.contacts>85 and "dust" in g.score.variation and "rush" in g.score.variation,"contacts")
	tap(KEY_E)
	await advance(10)
	check(island.stage==15,"Fire")
	await advance(352)
	check(island.banked and g.custom_camera,"Night watch")
	tap(KEY_E)
	await advance(3)
	check(g.scene_busy,"Depart Gallo")
	print("Gallo walked from landing to fire, ",frames/60.0," s")
	for player in g.score.get_children():
		if player is AudioStreamPlayer:
			player.stop()
			player.stream=null
	for stream in island.find_children("*","AudioStreamPlayer3D",true,false):
		stream.stop()
		stream.stream=null
	OS.delay_msec(85)
	for i in 10:await process_frame
	quit(1 if failed else 0)
