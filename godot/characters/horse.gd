extends Node3D
## Local +Z forward, 1.55 m to saddle. Parent an actor playing "ride"
## under saddle() at the origin to follow the horse's body in all gaits.

var _seat: Node3D
var _animator: AnimationPlayer
var _gait := -1

func _init() -> void:
	var model: Node3D = load("res://characters/horse.glb").instantiate()
	add_child(model)
	for mesh in model.find_children("*", "MeshInstance3D", true, false):
		var fabric := StandardMaterial3D.new()
		fabric.vertex_color_use_as_albedo = true
		fabric.cull_mode = BaseMaterial3D.CULL_DISABLED
		if mesh.name == &"coat":
			fabric.roughness = 0.71
			fabric.rim_enabled = true
			fabric.rim = 0.16
		else:
			fabric.metallic = 0.72
			fabric.roughness = 0.33
		mesh.material_override = fabric
	var attach := BoneAttachment3D.new()
	model.get_node("Skeleton3D").add_child(attach)
	attach.bone_name = "body"
	_seat = Node3D.new()
	attach.add_child(_seat)
	_seat.position = Vector3(0.0, 0.385, 0.06)
	_animator = model.get_node("AnimationPlayer")
	for clip in _animator.get_animation_list():
		_animator.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	motion(0.0)
	_animator.seek(float(get_instance_id() % 97) * 0.06, true)

func saddle() -> Node3D:
	return _seat

func motion(speed: float) -> void:
	var v := absf(speed)
	var i := 0 if v < 0.08 else (1 if v < 2.65 else (2 if v < 5.3 else (3 if v < 8.6 else 4)))
	if i != _gait:
		_animator.play(["idle", "walk", "trot", "canter", "gallop"][i], 0.24)
		_gait = i
	_animator.speed_scale = 1.0 if i == 0 else clampf(v / [0.0, 1.6, 3.8, 6.6, 12.0][i], 0.42, 1.6)
