## godot --headless --fixed-fps 60 --path godot --script ../tools/godot_motion.gd
## Flat reference plane in metres, one integration step per rendered frame.
extends SceneTree

class TestSurface:
	extends Node3D
	func ground(_x, _z):return 0.

var failed := false

func _initialize():
	run.call_deferred()

func check(ok: bool,label: String):
	if not ok:
		printerr("FAIL ",label)
		failed=true

func run():
	var world := TestSurface.new()
	root.add_child(world)
	var actor=preload("res://characters/person.gd").new()
	actor.setup("pizarro",true)
	world.add_child(actor)
	# Each repeating gesture must meet the opening pose without snapping.
	for action in ["idle","point","talk","rest","watch","read","wounded"]:
		actor.play(action,0.)
		actor.player.seek(.001,true)
		actor.rig.force_update_all_bone_transforms()
		var start := {}
		for bone in ["head","footL","footR","handL","handR"]:start[bone]=actor._joint(bone)
		actor.player.seek(actor.player.current_animation_length-.001,true)
		actor.rig.force_update_all_bone_transforms()
		for bone in start:
			check(start[bone].distance_to(actor._joint(bone))<.008,"loop snap "+action+" "+bone)
	actor.play("idle",0.)
	var hand=actor.mount("R")
	var target := Vector3(-.21,.44,.44)
	for j in 44:
		actor.reach(target,smoothstep(0.,35.,j))
		await process_frame
	check(hand.global_position.distance_to(target)<.025,"missed the staff")
	actor.carrying=true
	for j in 38:
		actor.reach(target,1.-smoothstep(0.,35.,j))
		await process_frame
	var previous := Vector3.ZERO
	for speed in [1.55,4.25,7.7,4.25,1.55]:
		var bounds := AABB()
		var slip := 0.
		var contacts := 0
		for j in 105:
			actor.position.z+=speed/60.
			actor.motion(speed,speed>6.)
			await process_frame
			var pt: Vector3=actor.to_local(hand.global_position)
			var toe: Vector3=actor.rig.to_global(actor._joint("footL"))
			if j==20:bounds=AABB(pt,Vector3.ZERO)
			if j>=20:
				bounds=bounds.expand(pt)
				if toe.y<.087 and previous.y<.087:
					slip+=absf(toe.z-previous.z)
					contacts+=1
			previous=toe
		check(bounds.size.length()<.072,"staff jitter at %s" % speed)
		check(contacts>4 and slip/maxi(contacts,1)<.017,"boot slide at %s" % speed)
		print("speed ",speed," stance slip ",slip/maxi(contacts,1)," grip span ",bounds.size.length())
	actor.carrying=false
	for side in [-1.,1.]:
		actor.rotation.y=-side*1.53
		actor.motion(3.85)
		for j in 16:await process_frame
		for j in 83:
			actor.draw_line(side,j>=30 and j<59)
			await process_frame
			if j in [28,81]:
				check(absf(angle_difference(actor.rotation.y,side*PI*.5))<.01,"incomplete pivot")
				for foot in ["footL","footR"]:
					check(absf(actor._joint(foot).y-.07)<.01,"paused stroke raised "+foot)
				check(actor._line_steel.visible,"hidden steel")
	actor.free()
	var horse=preload("res://characters/horse.gd").new()
	world.add_child(horse)
	for speed in [1.6,3.8,6.6,12.]:
		var contacts := 0
		var slip := 0.
		var error := 0.
		var prev := {}
		for j in 85:
			horse.motion(speed)
			horse.position.z+=speed/60.
			await process_frame
			for hoof in ["hofL","hofR","hhoL","hhoR"]:
				var toe: Vector3=horse._solve.rig.to_global(horse._solve.pose(hoof).origin)
				if j>18 and toe.y<.093 and prev[hoof].y<.093:
					contacts+=1
					slip+=absf(toe.z-prev[hoof].z)
					error+=absf(toe.y-.078)
				prev[hoof]=toe
		check(contacts>30 and slip/maxi(contacts,1)<.024,"hoof slide at %s" % speed)
		check(error/maxi(contacts,1)<.006,"floating hoof at %s" % speed)
	world.free()
	if not failed:print("PASS grip, gaits, paused cut and hoof contact")
	quit(1 if failed else 0)
