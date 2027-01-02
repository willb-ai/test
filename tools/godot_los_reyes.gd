## Use a temporary HOME and --headless --fixed-fps 60. Drive the final house
## through the movement, choice and action controls with no quest-state edits.
extends SceneTree
var g
var walking := false
var alternate := false

func _initialize():
	run.call_deferred()

func press(code: int, down: bool):
	var event := InputEventKey.new()
	event.keycode = code
	event.physical_keycode = code
	event.pressed = down
	Input.parse_input_event(event)
	Input.flush_buffered_events()

func tap(code: int):
	press(code,true)
	press(code,false)

func go(x: float,z: float):
	var offset := Vector2(x-g.player.position.x,z-g.player.position.z)
	var travel := offset.length() > .32
	if walking != travel:
		walking = travel
		press(KEY_W,travel)
	if travel:
		g.yaw = atan2(offset.x,offset.y)
		g.focus_time = 0.
	elif not g.action_text.is_empty():
		tap(KEY_E)

func run():
	alternate = "wait" in OS.get_cmdline_user_args()
	g = load("res://game/main.tscn").instantiate()
	root.add_child(g)
	for i in 5: await process_frame
	g.start_level(8,true)
	var prev := -1
	for t in 7600:
		await physics_frame
		if g.scene_busy: continue
		if g.mode == "end":
			var expected := 0 if alternate else 3
			var passed: bool = g.flags.get("lima_parries",-1)==expected and g.flags.has("lima_piece")
			print("Los Reyes through final transition: ",passed)
			for stream in g.score.get_children():
				if stream is AudioStreamPlayer: stream.stop()
			# Fixed FPS can finish before the audio thread releases the last voices.
			for i in 10:
				await process_frame
				OS.delay_msec(10)
			g.free()
			OS.delay_msec(60)
			await process_frame
			quit(0 if passed else 1)
			return
		var c = g.chapter
		if c.stage != prev:
			print("Frame ",t," stage ",c.stage)
			prev = c.stage
		if g.mode == "talk":
			if g.ignore_click <= 0: tap(KEY_E)
		elif g.mode == "choice":
			tap(KEY_2 if alternate else KEY_1)
		elif g.mode == "play":
			match c.stage:
				c.GARDEN: go(-1.55,-6.94)
				c.SALA:
					if g.player.position.z < 1.4: go(.0,2.1)
					else: go(1.84,2.45)
				c.RETURN: go(.21,1.23)
				c.PRESS:
					if not alternate and g.action_text == "Parry": tap(KEY_E)
				c.STROKE:
					if c.timer > (12. if alternate else .25): tap(KEY_E)
	print("Timeout at ",prev," position ",g.player.position," mode ",g.mode)
	quit(1)
