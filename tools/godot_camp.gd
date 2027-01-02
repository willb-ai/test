## Isolate each obstacle, then hold forward with the live movement controller.
## Intentional resets between runs. godot_walk.gd covers the continuous route.
extends SceneTree

class Expedition:
	extends "res://game/main.gd"
	func _save(): pass

var g
var failures := 0

func _initialize():
	run.call_deferred()

func forward(down: bool):
	var e := InputEventKey.new()
	e.physical_keycode = KEY_W
	e.keycode = KEY_W
	e.pressed = down
	Input.parse_input_event(e)
	Input.flush_buffered_events()

func approach(label: String, point: Vector2, clearance: float, hot := false, bearing := 0.):
	var start := point - Vector2(sin(bearing),cos(bearing))*3.
	g.spawn_at(g.chapter.at(start.x,start.y),bearing)
	var closest := INF
	var recoiled := false
	for i in 6: await physics_frame
	forward(true)
	for i in 83:
		g.focus_time = 0.
		g.yaw = bearing
		await physics_frame
		var p: Vector3 = g.player.position
		closest = minf(closest,Vector2(p.x,p.z).distance_to(point))
		if g.player.velocity.z < -3. and g.player.velocity.y > .5:
			recoiled = true
	forward(false)
	print(label," min distance ",snappedf(closest,.001)," m, recoil ",recoiled)
	if closest < clearance or (hot and not recoiled) or closest > 1.4:
		failures += 1
		print("FAIL ",label)

func run():
	g = Expedition.new()
	root.add_child(g)
	await g.start_level(0,true)
	# Finish the first camera cue before pushing into the fire.
	for i in 180: await physics_frame
	await approach("hearth",Vector2(-10,16),.90,true)
	await approach("kettle",Vector2(-29,16),.72,true)
	await approach("barrel",Vector2(-14,18.5),.61)
	await approach("crate",Vector2(-20.9,18.4),.81,false,PI*.5)
	await approach("rack",Vector2(-4,19),.53)
	await approach("shelter",Vector2(-18,19.6),.9)
	g.set_physics_process(false)
	for p in g.score.get_children():
		if p is AudioStreamPlayer: p.stop()
	for i in 10:
		await process_frame
		OS.delay_msec(10)
	g.free()
	OS.delay_msec(80)
	await process_frame
	quit(1 if failures else 0)
