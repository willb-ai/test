## godot --headless --path godot --fixed-fps 60 --script ../tools/godot_costumes.gd
## Exercise the same imported meshes and shared clips used by a player.
extends SceneTree
const Performer = preload("res://characters/person.gd")
var failed := false

func _initialize():
	run.call_deferred()

func check(ok: bool, detail: String):
	if not ok:
		printerr("COSTUME FAILURE ", detail)
		failed = true

func run():
	for role in Performer.COSTUME:
		var actor := Performer.new()
		actor.setup(role, role == "pizarro")
		root.add_child(actor)
		for item in Performer.COSTUME[role]:
			var mesh := actor.find_child("kit_"+item,true,false) as MeshInstance3D
			check(mesh != null,role + " missing " + item)
			if mesh:
				check(mesh.material_override is ShaderMaterial and mesh.material_override.shader == Performer.REGALIA,
					role + " has an unpainted " + item)
		if role=="pizarro" and not failed:
			check_stances(actor)
			await sword(actor)
		actor.free()
	# Cycle through each cohort. Kit meshes outside the chosen costume
	# are freed during setup, so catch stale names against the imported GLBs.
	for sample in [["guard",1,"wool"],["soldier",2,"pioneer"],["guard",3,"purse"],
			["inca",1,"border"],["inca",2,"woven"],["sailor",1,"breeze"]]:
		Performer._next_costume = sample[1]
		var actor := Performer.new()
		actor.setup(sample[0])
		check(actor.find_child("kit_"+sample[2],true,false)!=null,sample[0]+" missing "+sample[2])
		actor.free()
	if not failed: print("COSTUMES OK")
	quit(1 if failed else 0)

# Sample the imported rig rather than the JS authoring targets. A missing
# gesture otherwise quietly falls back to the base stance for every loop.
func check_stances(actor):
	for clip in ["watch","idle"]:
		actor.play(clip,0.)
		actor.player.advance(.001)
		for i in 12:
			actor.player.seek(i*actor.player.current_animation_length/12.,true)
			actor.rig.force_update_all_bone_transforms()
			var l: Vector3 = actor._joint("handL")
			var r: Vector3 = actor._joint("handR")
			check(r.y<.95 and r.x<-.18,clip+" right arm should hang clear")
			if clip=="watch":
				check(l.x>.23 and l.y<.95,"watchman's arm should hang clear")
			else:
				check(l.x<.19 and l.y>.98 and l.z>.19,"idle hand left the belt")

func sword(actor):
	# Use the chape's actual lowest vertex, so a longer scabbard or a
	# change of export scale cannot silently invalidate the clearance test.
	var vertices: PackedVector3Array = actor._sheath.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var tip := vertices[0]
	for v in vertices:
		if v.y < tip.y: tip = v
	for clip in ["idle","watch","rest","walk","run","sprint","shoulder_help","kneel","sit","row","furrow_l","furrow_r"]:
		actor.play(clip,0.)
		actor.player.advance(.001)
		actor.player.pause()
		check(actor._pommel.visible != clip.begins_with("furrow_"),"wrong hilt state in "+clip)
		var clearance := INF
		var spacing := INF
		for i in 96:
			actor.player.seek(i * actor.player.current_animation_length/96.,true)
			actor.rig.force_update_all_bone_transforms()
			await process_frame
			if clip in ["watch","rest","walk","run","sprint"]:
				# The test pauses AnimationPlayer, so apply its final
				# local correction explicitly after seeking each sample.
				actor.movement.rig = actor.rig
				actor.movement.clear_scabbard()
				actor.rig.force_update_all_bone_transforms()
				var axis := Vector3(.211,-.799,-.355)
				for bone in ["handL","md2L","ix2L","pk2L"]:
					var p: Vector3 = actor._frog.to_local(actor.rig.to_global(actor._joint(bone)))
					var near := Geometry3D.get_closest_point_to_segment(p,-axis*.19,axis*.93)
					spacing = minf(spacing,near.distance_to(p))
			clearance = minf(clearance,actor._sheath.to_global(tip).y)
		check(spacing>.045,"%s hand crossed scabbard (%.3fm)"%[clip,spacing])
		check(clearance>.065,"%s tip too low (%.3fm)"%[clip,clearance])
		print("%s minimum clearance %.3fm"%[clip,clearance])
	actor.motion(.0)
	await process_frame
	for direction in [-1.,1.]:
		actor.draw_line(direction,true)
		for frame in 12:
			await process_frame
			var aim: Vector3 = actor.global_position + Vector3(0.,-.007,-.60)
			var tip_error: float = aim.distance_to(actor._line_steel.to_global(Vector3.BACK))
			check(tip_error<.002,"blade left furrow by %.4fm"%tip_error)
	actor.motion(.0)
	check(actor._pommel.visible and not actor._line_steel.visible,"sword failed to return")
	actor.mantle_visible(false)
	check(not actor._sheath.visible and not actor._pommel.visible and not actor._brim.visible,"failed to shed travel gear")
