## Headless route checks using the actual controller with save writes disabled.
## godot --headless --path godot --fixed-fps 60 --script ../tools/godot_ride.gd -- puna
## Use 'banos ford' for the shallows.
## Repeat with 'banos'. Append 'rough' for alternate outcomes or 'puna rescue' for the port passage.
extends SceneTree
class Expedition:
	extends "res://game/main.gd"
	func _save():pass
var g
var c
var down := {}
var measured := 20.
var rough := false
var reached := false
var rescue := false
var gravel := false
var ford_x := 0.
var ford_y := 0.
var passed_water := false

func _initialize():
	run.call_deferred()

func key(code, pressed: bool):
	if down.get(code,false)==pressed:return
	down[code] = pressed
	var e := InputEventKey.new()
	e.keycode = code
	e.physical_keycode = code
	e.pressed = pressed
	Input.parse_input_event(e)
	Input.flush_buffered_events()

func tap(code):
	key(code,true)
	key(code,false)

func crossing(frame: int):
	if c.stage==0:
		var ship: Node3D = c.sea.vessel
		var p := ship.position
		var goal: float = c.sea.seams(-p.z+6.)[0 if rescue else 1]
		var slow: bool = c.rig==1 or (rescue and p.z< -128. and not c.rescue.hauling)
		key(KEY_D,not rough and p.x<goal-2.)
		key(KEY_A,not rough and p.x>goal+2.)
		key(KEY_S,not rough and slow)
		key(KEY_W,rough or not slow)
		for x in [-1.4,1.4]:
			for z in [-4.,0.,4.]:
				var deck := ship.to_global(Vector3(x,.83,z))
				measured = minf(measured,deck.y-c.sea.height_at(deck.x,deck.z))
		return
	key(KEY_A,false)
	key(KEY_D,false)
	key(KEY_S,false)
	key(KEY_W,c.stage>1)
	if c.stage<2:return
	# Walk the route, keeping the camera aligned to the next bend.
	var target := Vector2(0.,-345.)
	if c.stage==3 and c.chaser>0: target = Vector2(-3.,-356.)
	if c.stage==4:target = Vector2(0.,-376.)
	if c.stage>=5:target = Vector2(-3.,-366.) if g.player.position.z> -366. else Vector2(.0,-387.)
	var off := target-Vector2(g.player.position.x,g.player.position.z)
	g.focus_time = 0.
	g.yaw = atan2(off.x,off.y)
	if c.stage>=3 and frame%12==0:tap(KEY_E)

func ride(frame: int):
	key(KEY_W,true)
	var p: Vector3 = c.horse.position
	if gravel:
		key(KEY_A,p.z<103. and p.z>61. and p.x> -3.87)
		key(KEY_D,p.x< -4.6 and p.z>61.)
	else:
		key(KEY_D,frame>260 and frame<290)
		key(KEY_A,frame>320 and frame<350)
	if not passed_water and p.z<68.:
		passed_water = true
		ford_x = p.x
		ford_y = p.y
	if c.stage==3 and c.horse.position.z<c.TARGET+(16. if rough else 9.):
		key(KEY_SPACE,true)

func run():
	var args := OS.get_cmdline_user_args()
	var boat := "puna" in args
	rough = "rough" in args
	rescue = "rescue" in args
	gravel = "ford" in args
	g = Expedition.new()
	root.add_child(g)
	await process_frame
	await g.start_level(1 if boat else 3,true)
	c = g.chapter
	for i in 6500:
		await physics_frame
		if g.mode=="loading":
			reached = c.stage==(6 if boat else 8)
			break
		if g.mode=="choice":
			tap(KEY_2 if rough else KEY_1)
		elif g.mode=="talk":
			if i%18==0:tap(KEY_E)
		elif boat:crossing(i)
		else:ride(i)
	for k in down:key(k,false)
	var ok := reached
	if boat:
		print("minimum deck clearance ",measured," m, reef contacts ",c.sea._collisions.size())
		ok = ok and measured>.0 and c.care!=rough and c.sea._collisions.is_empty()!=rough and c.rescue.aboard==rescue
	else:
		print("ford centre ",ford_x,", ",ford_y," m. Predicted stop ",c.shortfall," m")
		ok = ok and passed_water and (ford_x< -2.49 and ford_y>1.08 if gravel else ford_x>2.49 and ford_y<.82)
		ok = ok and g.flags.get("halt","")==("short" if rough else "fringe")
	print("PASS " if ok else "FAIL ",args," stage ",c.stage," ",g.mode," ",g.flags)
	# Let the dummy audio thread release outstanding footsteps before shutdown.
	for player in g.score.get_children():
		if player is AudioStreamPlayer:player.stop()
	for i in 10:
		await process_frame
		OS.delay_msec(10)
	quit(0 if ok else 1)
