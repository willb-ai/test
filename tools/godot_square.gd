## Run with --headless --fixed-fps 60 --script ../tools/godot_square.gd
## Uses the regular input pipeline. Pass -- scale to take the other branch.
extends SceneTree
var g
var c
var presses:={}
var previous:=""
var alt:=false
var done:=false

func _initialize():
	run.call_deferred()
func press(code:int,down:bool):
	if presses.get(code,false)==down:return
	var e=InputEventKey.new()
	e.physical_keycode=code
	e.keycode=code
	e.pressed=down
	Input.parse_input_event(e)
	Input.flush_buffered_events()
	presses[code]=down
func tap(key):
	press(key,true)
	press(key,false)
func go(to:Vector3,r:float):
	var off:Vector3=to-g.player.position
	off.y=0
	if off.length()>r:
		g.focus_time=0.
		g.yaw=atan2(off.x,off.z)
		press(KEY_W,true)
	else:
		press(KEY_W,false)
		if not g.action_text.is_empty():tap(KEY_E)
func slide(x:float):
	var diff:float=x-g.player.position.x
	press(KEY_A,diff<-.38)
	press(KEY_D,diff>.38)
	if absf(diff)<.6 and g.action_text and not g.action_text.contains("Wait"):tap(KEY_E)
func run():
	alt="scale" in OS.get_cmdline_user_args()
	g=load("res://game/main.tscn").instantiate()
	root.add_child(g)
	for i in 5:await process_frame
	g.start_level(4,true)
	for frame in 7200:
		await physics_frame
		if g.scene_busy:continue
		if g.index==6:
			done=true
			break
		c=g.chapter
		var label=str(g.index,"/",c.stage,"/",g.mode)
		if label!=previous:
			print(frame," ",label," ",g.player.position)
			previous=label
			for k in presses:press(k,false)
		if g.mode=="talk" and g.ignore_click<=0:tap(KEY_E)
		if g.mode=="choice":tap(KEY_1 if (alt or g.index==4) else KEY_2)
		if g.mode!="play":continue
		if g.index==4:
			match c.stage:
				0:go(Vector3(.4,0,-1.),1.6)
				2:go(c.fuse,2.)
				3:
					if c.duel:
						press(KEY_W,false)
						var rival=c.duel.foes[0]
						if rival.phase=="wind" and rival.left<.19 and not c.duel.action:tap(KEY_K)
					elif alt and not c.flank:
						go(Vector3(-7.5,0.,3.),.4)
					else:go(Vector3(0.,0.,c.z-2.),1.6)
				4:press(KEY_S,true)
		else:
			match c.stage:
				0,7:slide(2.8)
				1:press(KEY_E,true)
				3:slide(5.4)
				5:slide(-5.57 if alt else 2.8)
				6:slide(7.1)
	var ok=done and g.flags.get("square_route")==("horses" if alt else "parry") and g.flags.get("cup") == ("scale" if alt else "kept")
	print("PASS " if ok else "FAIL ",previous," ",g.flags," ",g.player.position)
	for player in g.score.get_children():
		if player is AudioStreamPlayer:player.stop()
	for i in 15:await process_frame
	quit(0 if ok else 1)
