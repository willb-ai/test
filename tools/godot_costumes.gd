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
			await sword(actor)
		actor.free()
	if not failed: print("COSTUMES OK")
	quit(1 if failed else 0)

func sword(actor):
	# Use the chape's actual lowest vertex, so a longer scabbard or a
	# change of export scale cannot silently invalidate the clearance test.
	var vertices: PackedVector3Array = actor._sheath.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var tip := vertices[0]
	for v in vertices:
		if v.y < tip.y: tip = v
	for clip in ["idle","watch","walk","run","sprint","shoulder_help","kneel","sit","row","furrow_l","furrow_r"]:
		actor.play(clip,0.)
		actor.player.advance(.001)
		actor.player.pause()
		check(actor._pommel.visible != clip.begins_with("furrow_"),"wrong hilt state in "+clip)
		var clearance := INF
		for i in 96:
			actor.player.seek(i * actor.player.current_animation_length/96.,true)
			actor.rig.force_update_all_bone_transforms()
			await process_frame
			clearance = minf(clearance,actor._sheath.to_global(tip).y)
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
