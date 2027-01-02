## godot --headless --single-threaded-scene --path godot --fixed-fps 60 --script ../tools/godot_transitions.gd
## Use the actual controller and save reads. Never replace a player's save.
extends SceneTree

class Expedition:
	extends "res://game/main.gd"
	func _save():pass

var game
var failed := false

func _initialize():
	inspect.call_deferred()

func tap(code: Key):
	for pressed in [true,false]:
		var e := InputEventKey.new()
		e.keycode = code
		e.physical_keycode = code
		e.pressed = pressed
		Input.parse_input_event(e)
		Input.flush_buffered_events()

func check(ok: bool,label: String):
	if not ok:
		failed = true
		print("FAIL ",game.index," ",label," ",game.mode)

func inspect():
	game = Expedition.new()
	root.add_child(game)
	for i in 6:await physics_frame
	# Restart at Gallo after traversing all the chapters. Especially important
	# after custom lenses, mounts, dialogue cameras and the indoor levels.
	for number in [0,1,2,3,4,5,6,7,8,0]:
		await game.start_level(number,true)
		for i in 33:await physics_frame
		check(game.mode=="play","entry")
		check(game.cam.near>0. and game.cam.far>game.cam.near,"camera planes")
		if number==0:
			check(game.player.visible and not game.custom_camera and not game.locked,"restore controls")
		var chapter = game.chapter
		var before: float = chapter.elapsed
		var position: Vector3 = game.player.position
		for binding in [[KEY_M,"map"],[KEY_ESCAPE,"pause"]]:
			tap(binding[0])
			for i in 12:await physics_frame
			check(game.mode==binding[1],"open "+binding[1])
			check(chapter.elapsed==before and game.player.position==position,"hold "+binding[1])
			tap(binding[0])
			check(game.mode=="play","leave "+binding[1])
		for i in 4:await physics_frame
		check(chapter.elapsed>before,"resume")
		print("Checked ",game.places[number])
	game.set_mode("pause")
	game.activate("title")
	for i in 13:await physics_frame
	check(game.mode=="title" and not game.custom_camera and not game.locked,"title reset")
	for obj in game.score.get_children():
		if obj is AudioStreamPlayer:obj.stop()
	for i in 10:
		await process_frame
		OS.delay_msec(10)
	quit(1 if failed else 0)
