extends SceneTree
## HOME=$(mktemp -d) godot --headless --single-threaded-scene --path godot \
##   --fixed-fps 60 --script "$PWD/tools/godot_witness.gd"
## With a display, append -- /tmp to capture the shot progression for review.
var g
var failed:=false

func _initialize():
	run.call_deferred()

func check(condition: bool,detail: String):
	if not condition:
		push_error(detail)
		failed=true

func run():
	g=load("res://game/main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	await g.start_level(7,true)
	var c=g.chapter
	# The brief omen must be cheap and must leave the rest of the sky empty.
	var sign=load("res://game/witness.gd").new()
	sign.glimpse=true
	c.add_child(sign)
	sign.reveal=.84
	await process_frame
	await process_frame
	check(sign.visible and sign.wheels.size()==1 and sign.hosts.is_empty(),"Omen revealed too much")
	sign.reveal=0.
	await process_frame
	check(not sign.visible,"Omen persisted after closing")
	sign.free()
	c._siege()
	var shots:=OS.get_cmdline_user_args()
	var previous:=Basis.IDENTITY
	for i in 1300:
		await physics_frame
		if g.mode=="loading":
			check(i>1050,"Transition before the shot resolved")
			while g.scene_busy:await process_frame
			# The scene change starts the next chapter's audio. Drain the
			# mixer before closing a fixed-step run on a fast headless host.
			g.set_physics_process(false)
			for voice in g.score.get_children():
				if voice is AudioStreamPlayer:
					voice.stop()
					voice.stream=null
			g.free()
			OS.delay_msec(140)
			await process_frame
			print("FAIL" if failed else "PASS"," witness at ",i," ticks")
			quit(1 if failed else 0)
			return
		if i==180:check(not c.witness.visible,"Revealed before the accounts")
		if i==635:
			check(c.witness.visible and c.witness.reveal>.98,"Aperture did not open")
			check(g.words.is_empty() and g.note_time<=0.,"Text over apparition")
			check(c.witness.wheels.size()==3 and c.witness.hosts.size()==2,"Incomplete host")
			check(g.cam.is_position_in_frustum(c.witness.global_position),"Apparition outside the frame")
			for f in c.flames:check(not f.visible,"Flames after the reveal")
			previous=c.witness.wheels[1].basis
		if i==750:check(not previous.is_equal_approx(c.witness.wheels[1].basis),"Frozen wheel")
		if not shots.is_empty() and i in [120,430,635,832,1030]:
			RenderingServer.force_draw(false)
			RenderingServer.force_draw(false)
			var file:=shots[0].path_join("witness-%04d.png"%i)
			check(root.get_texture().get_image().save_png(file)==OK,"Could not save "+file)
	push_error("The shot did not finish")
	quit(1)
