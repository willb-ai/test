## Approach the standard from eight directions within the interaction radius.
## Keep the palm and staff grip aligned while the cloth lifts through a moving tide.
extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game/main.tscn").instantiate()
	root.add_child(g)
	var failed=false
	for i in 8:
		g.start_level(0,true)
		while g.scene_busy:await process_frame
		var scene=g.chapter
		var reach=scene.recovery
		for j in 18+i*7:await physics_frame
		var a=i*TAU/8.
		var start=reach.grip()+Vector3(sin(a),0.,cos(a))*2.28
		g.spawn_at(scene.at(start.x,start.z),a+PI)
		for j in 7:await physics_frame
		g.use=true
		var free=false
		var samples=0
		var gap=0.
		var rim=10.
		for j in 162:
			await physics_frame
			if reach.pickup>.58:
				gap=maxf(gap,reach.grip().distance_to(reach.hand.global_position))
				samples+=1
			if scene.rescued and not g.locked:
				free=true
				break
			if scene.rescued:
				var cam=g.cam.global_position
				rim=minf(rim,cam.y-maxf(scene.ground(cam.x,cam.z),scene.sea.height_at(cam.x,cam.z)))
		print("Approach ",i," lift frames ",samples," grip gap ",gap," camera clearance ",rim)
		if not free or samples<36 or gap>.03 or rim<.18 or g.custom_camera or not g.hero.carrying:
			failed=true
	g.free()
	OS.delay_msec(145)
	print("FAIL recovery" if failed else "PASS recovery")
	quit(1 if failed else 0)
