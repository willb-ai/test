## Use a disposable HOME. Test both of Candia's lessons from a fresh game.
extends SceneTree
var game

func _initialize():
	run.call_deferred()

func key(code,down):
	var event:=InputEventKey.new()
	event.keycode=code
	event.physical_keycode=code
	event.pressed=down
	Input.parse_input_event(event)
	Input.flush_buffered_events()

func tap(code):
	key(code,true)
	key(code,false)

func exercise(route: String) -> bool:
	await game.start_level(0,true)
	var c=game.chapter
	key(KEY_J,true)
	for i in 3:await physics_frame
	key(KEY_J,false)
	if not c.drill:return false
	var sword=c.drill.sword.weapon
	var blade=c.drill.foes[0].hand.weapon
	var result:=""
	for i in 410:
		await physics_frame
		if not c.drill:break
		var drill=c.drill
		result=drill.won
		var opponent=drill.foes[0]
		if drill.action or result:continue
		if opponent.phase=="wind" and opponent.left<.21:
			tap(KEY_K if route=="parry" else KEY_SPACE)
		elif route=="cut" and opponent.phase=="spent":
			tap(KEY_J)
	for i in 4:await physics_frame
	print("Practice ",route," result ",result," at ",game.player.position)
	if c.drill or not c.practised or result!=route or game.locked or game.custom_camera:return false
	if is_instance_valid(sword) or is_instance_valid(blade):return false
	key(KEY_W,true)
	for i in 240:
		await physics_frame
		if "standard" in game.action_text:break
	key(KEY_W,false)
	print("Back on the beach: ",game.action_text," at ",game.player.position)
	if "standard" not in game.action_text:return false
	tap(KEY_E)
	for i in 152:await physics_frame
	return game.hero.carrying and not game.locked and c.rescued

func run():
	game=load("res://game/main.tscn").instantiate()
	root.add_child(game)
	await process_frame
	var guarded=await exercise("parry")
	var cut=await exercise("cut")
	game.free()
	OS.delay_msec(160)
	print("PASS Candia" if guarded and cut else "FAIL Candia")
	quit(0 if guarded and cut else 1)
