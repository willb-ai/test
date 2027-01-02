## From the repository root, use a fresh home for the real save round trip.
## tmp=$(mktemp -d /tmp/168-menu.XXXXXX)
## HOME="$tmp" XDG_DATA_HOME="$tmp/data" godot --headless --single-threaded-scene --fixed-fps 60 --path godot --script ../tools/godot_menus.gd
extends SceneTree

const STORE := "user://expedition.cfg"
const TITLE := ["begin","chapters","codex","settings","help","credits"]
const PAUSE := ["resume","map","help","restart","sound","shadows","title"]
var g
var checks := 0
var failures := 0

func _initialize():
	run.call_deferred()

func check(ok: bool, label: String):
	checks += 1
	if not ok:
		failures += 1
		print("FAIL ",label," in ",g.mode," at check ",checks)

func draw_menu():
	# The HUD creates its clickable rectangles during _draw.
	await process_frame
	await process_frame

func start_game():
	g = load("res://game/main.tscn").instantiate()
	root.add_child(g)
	await draw_menu()

func stop_game():
	# Stop frame-driven effects and allow the native audio thread to drain.
	g.set_physics_process(false)
	for player in g.score.get_children():
		if player is AudioStreamPlayer:player.stop()
	for i in 10:
		await process_frame
		OS.delay_msec(10)
	g.free()
	OS.delay_msec(60)
	await process_frame

func expect(mode: String, buttons := []):
	await draw_menu()
	check(g.mode==mode,"expected "+mode)
	if not buttons.is_empty():
		var ids := []
		for button in g.hud.buttons:
			var rect: Rect2 = button[0]
			check(Rect2(Vector2.ZERO,g.hud.size).encloses(rect),"button outside viewport "+str(button[1]))
			ids.append(button[1])
		check(ids==buttons,"expected %s, got %s" % [buttons,ids])

func tap(code: Key):
	for down in [true,false]:
		var event := InputEventKey.new()
		event.keycode = code
		event.physical_keycode = code
		event.pressed = down
		Input.parse_input_event(event)
		Input.flush_buffered_events()

func click(id):
	# Use the actual hit boxes and go through the window's input dispatch.
	# Coordinates from the draw pass are already in logical viewport units.
	for button in g.hud.buttons:
		if typeof(button[1])!=typeof(id) or button[1]!=id:continue
		for down in [true,false]:
			var event := InputEventMouseButton.new()
			event.position = button[0].get_center()
			event.global_position = event.position
			event.button_index = MOUSE_BUTTON_LEFT
			event.pressed = down
			root.push_input(event,true)
		return
	check(false,"button missing "+str(id))

func saved(index: int, furthest: int):
	var config := ConfigFile.new()
	check(config.load(STORE)==OK,"read save")
	check(config.get_value("play","index",-2)==index,"saved chapter")
	check(config.get_value("play","furthest",-2)==furthest,"chapter unlocks")
	check(config.get_value("settings","quality",-1)==g.quality,"saved quality")
	check(config.get_value("settings","film",null)==g.contrast,"saved film")
	check(config.get_value("settings","mute",null)==g.score.mute,"saved sound")
	check(config.get_value("settings","shadows",null)==g.sky.sun.shadow_enabled,"saved shadows")

func loaded(index: int, furthest: int):
	for i in 180:
		if not g.scene_busy:break
		await physics_frame
	await expect("play")
	check(not g.scene_busy and g.index==index and not g.title_view,"chapter loaded "+str(index))
	saved(index,furthest)

func run():
	var home := OS.get_environment("HOME")
	if not home.get_file().begins_with("168-menu.") or not OS.get_user_data_dir().begins_with(home+"/") or FileAccess.file_exists(STORE):
		printerr("Use a fresh temporary HOME and XDG_DATA_HOME as shown at the top of godot_menus.gd.")
		quit(2)
		return
	root.size = Vector2i(1280,720)
	await start_game()
	await expect("title",TITLE)
	check(g.saved==-1 and g.hud.focus==0,"fresh title")
	tap(KEY_LEFT)
	check(g.hud.focus==TITLE.size()-1,"keyboard wraps to Credits")
	tap(KEY_ENTER)
	await expect("credits",["back"])
	click("back")
	await expect("title",TITLE)
	click("codex")
	await expect("codex",["back"])
	tap(KEY_ESCAPE)
	await expect("title")
	click("help")
	await expect("help",["back"])
	tap(KEY_E)
	await expect("title")
	click("chapters")
	await expect("chapters",[0,"back"])
	tap(KEY_ESCAPE)
	await expect("title")
	print("Checked title navigation and fresh chapter locks")

	click("settings")
	await expect("settings",["sound","shadows","contrast","quality","back"])
	tap(KEY_SPACE)
	check(g.score.mute and AudioServer.is_bus_mute(0),"mute via keyboard")
	click("shadows")
	click("contrast")
	click("quality")
	check(g.quality==2,"high quality")
	click("quality")
	check(g.quality==0 and not g.contrast and not g.sky.sun.shadow_enabled,"economy, shadows and film")
	saved(-1,0)
	click("back")
	await expect("title",TITLE)
	click("begin")
	await loaded(0,0)
	check(not g.locked and g.player.visible and not g.custom_camera,"on foot at Begin")
	print("Checked all four settings and Begin")

	tap(KEY_M)
	await expect("map",["back"])
	tap(KEY_M)
	await expect("play")
	tap(KEY_ESCAPE)
	await expect("pause",PAUSE)
	var frozen: float = g.chapter.elapsed
	click("map")
	await expect("map",["back"])
	click("back")
	await expect("pause",PAUSE)
	click("map")
	await expect("map")
	tap(KEY_ESCAPE)
	await expect("pause")
	click("help")
	await expect("help",["back"])
	tap(KEY_ESCAPE)
	await expect("pause")
	check(g.chapter.elapsed==frozen,"map and help keep the chapter paused")
	tap(KEY_ESCAPE)
	await expect("play")
	check(g.chapter.elapsed>frozen,"Escape resumes the clock")
	print("Checked map return, pause, help and resume")

	# Complete one chapter through the normal transition to create a real
	# nonzero checkpoint without replaying the full campaign in a UI test.
	g.complete()
	await loaded(1,1)
	var old: int = g.chapter.get_instance_id()
	tap(KEY_ESCAPE)
	await expect("pause",PAUSE)
	click("restart")
	await loaded(1,1)
	check(g.chapter.get_instance_id()!=old,"restart creates a fresh chapter")
	tap(KEY_ESCAPE)
	await expect("pause")
	click("title")
	var returning := ["continue"]+TITLE
	await expect("title",returning)
	await stop_game()

	# Recreate the entire controller. The only source of progress is the
	# configuration file written in the temporary home.
	await start_game()
	await expect("title",returning)
	check(g.saved==1 and g.furthest==1,"read checkpoint after relaunch")
	check(g.quality==0 and not g.contrast and not g.sky.sun.shadow_enabled and g.score.mute,"read settings after relaunch")
	tap(KEY_ENTER)
	await loaded(1,1)
	check(g.custom_camera and g.locked and not g.player.visible,"Continue at the helm")
	tap(KEY_ESCAPE)
	await expect("pause")
	click("title")
	await expect("title",returning)
	click("chapters")
	await expect("chapters",[0,1,"back"])
	click(0)
	await loaded(0,1)
	check(not g.locked and g.player.visible and not g.custom_camera,"chapter select restores walking")
	print("Checked restart, save reload, Continue and chapter selection")
	await stop_game()
	print("PASS " if failures==0 else "FAIL ",checks," menu checks, ",failures," failures")
	quit(0 if failures==0 else 1)
