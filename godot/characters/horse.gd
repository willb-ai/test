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
		var fabric := ShaderMaterial.new()
		fabric.shader=preload("res://characters/regalia.gdshader")
		fabric.set_shader_parameter("metal",.0 if mesh.name==&"coat" else .62)
		mesh.material_override = fabric
	var attach := BoneAttachment3D.new()
	model.get_node("Skeleton3D").add_child(attach)
	attach.bone_name = "body"
	_seat = Node3D.new()
	attach.add_child(_seat)
	_seat.position = Vector3(0.0, 0.385, 0.06)
	_solve.rig=model.get_node("Skeleton3D")
	process_priority=5
	_animator = model.get_node("AnimationPlayer")
	for clip in _animator.get_animation_list():
		_animator.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	motion(0.0)
	_animator.seek(float(get_instance_id() % 97) * 0.06, true)

func saddle() -> Node3D:
	return _seat

const GAITS := ["idle","walk","trot","canter","gallop"]
const METRES := [0.,1.6,3.8,6.6,12.]
# Mid stance of the left forefoot, measured on the five baked cycles.
const CONTACT := [0.,.796875,.3125,.78125,.40625]
const CHAINS := [
	["foreL","canL","pasL","hofL"],["foreR","canR","pasR","hofR"],
	["tibL","hcaL","hpaL","hhoL"],["tibR","hcaR","hpaR","hhoR"]
]
var _solve := preload("res://characters/kinetics.gd").new()
var _locked := [false,false,false,false]
var _plants := [Vector3.ZERO,Vector3.ZERO,Vector3.ZERO,Vector3.ZERO]
var _speed := 0.
var _yaw := 0.
var _bank := 0.
var _clock := 0.

func motion(speed: float) -> void:
	_speed=absf(speed)
	var i := 0
	# Hysteresis is most noticeable under braking, as the horse slows to walk.
	for edge in [.09,2.65,5.3,8.6]:
		var threshold: float=edge*(.93 if _gait>i else 1.)
		if _speed>threshold:i+=1
	if i != _gait:
		var phase: float=CONTACT[i]
		if _gait>0:
			phase+=_animator.current_animation_position/_animator.current_animation_length-CONTACT[_gait]
		_animator.play(GAITS[i], .16 if _gait>=0 else 0.)
		if i>0:_animator.seek(fposmod(phase,1.)*_animator.current_animation_length)
		_gait = i
	_animator.speed_scale = 1. if i==0 else clampf(_speed/METRES[i],.25,1.68)

func _hoof(level,leg: int):
	var chain: Array = CHAINS[leg]
	var toe := _solve.pose(chain[3])
	var floor_pos := _solve.rig.to_global(toe.origin-Vector3.UP*.078)
	var err := Vector3.ZERO
	# Preserve the flight interval. Only pin an actual contact and release
	# at toe off. A checked stride should not drag a hind leg through a turn.
	var contact := 1.-smoothstep(.084,.141,toe.origin.y)
	if contact<.04:
		_locked[leg]=false
	elif not _locked[leg]:
		_plants[leg]=floor_pos
		_locked[leg]=true
	if _locked[leg]:
		err=_plants[leg]-floor_pos
		err.y=0.
		if err.length_squared()>.039:
			err=Vector3.ZERO
			_locked[leg]=false
		else:err=err.limit_length(.093)*contact*(1.-smoothstep(.11,.196,err.length()))
	var grade: float=level.ground(floor_pos.x+err.x,floor_pos.z+err.z)-floor_pos.y
	err.y=clampf(grade,-.094,.125)*contact
	if err.length_squared()<.000018:return
	var fetlock := _solve.pose(chain[2])
	var start := _solve.pose(chain[0]).origin
	var pole := (_solve.pose(chain[1]).origin-start).slide((fetlock.origin-start).normalized())
	if pole.length_squared()<.0004:pole=Vector3.BACK if leg<2 else Vector3.FORWARD
	var local := _solve.rig.global_basis.inverse()*err
	_solve.solve(chain[0],chain[1],chain[2],fetlock.origin+local,pole,fetlock.basis.get_rotation_quaternion())

func _process(dt: float):
	if not is_visible_in_tree():return
	var level := get_parent()
	if level.has_method("ground"):
		for leg in 4:_hoof(level,leg)
	var velocity := smoothstep(1.7,10.7,_speed)
	var turn := wrapf(rotation.y-_yaw,-PI,PI)/maxf(dt,.001)
	_yaw=rotation.y
	_clock+=dt
	_bank=lerpf(_bank,clampf(turn*.061,-.155,.155)*velocity,1.-exp(-dt*6.))
	_solve.bend("neck1",Vector3(0.,_bank*.83,-.31*_bank))
	var flick := smoothstep(.87,.99,sin(_clock*2.7+float(get_instance_id()%17)))
	_solve.bend("earR",Vector3(-flick*.18,.13*flick,-.5*flick))
	# Ride the rise of the saddle with bent knees. Counter-rotate the
	# shoulders just enough to steady the rider's view through the gallop.
	var body := _solve.pose("body")
	var pitch := body.basis.get_euler().x
	var post := maxf(0.,1.177-body.origin.y)
	_seat.position.y=.385+post*(.43 if _gait==2 else .23*velocity)
	for rider in _seat.get_children():
		if "movement" in rider:
			rider.movement.riding=Vector2(.224*velocity-.72*pitch-.57*rotation.x,-_bank)
