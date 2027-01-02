## Let both calls from the camp play out, then walk straight ahead without
## aiming by script. A late hint must not steer the player off the beach.
extends SceneTree

func _initialize():
	run.call_deferred()

func key(code,down):
	var event := InputEventKey.new()
	event.keycode=code
	event.physical_keycode=code
	event.pressed=down
	Input.parse_input_event(event)
	Input.flush_buffered_events()

func run():
	var game=load("res://game/main.tscn").instantiate()
	root.add_child(game)
	for i in 14:await physics_frame
	game.start_level(0,true)
	while game.scene_busy:await physics_frame
	for i in 860:await physics_frame
	key(KEY_W,true)
	for i in 180:
		await physics_frame
		if "standard" in game.action_text:break
	key(KEY_W,false)
	print("No steering ",game.action_text," ",game.player.position)
	key(KEY_E,true)
	key(KEY_E,false)
	for i in 152:await physics_frame
	var passed=game.hero.carrying and not game.locked and game.chapter.rescued
	game.free()
	OS.delay_msec(156)
	print("PASS late start" if passed else "FAIL missed standard")
	quit(0 if passed else 1)
