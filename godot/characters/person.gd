extends Node3D
## All performers share a 1.70 metre rig and face local +Z. The actor owns
## the world transform; animations stay in place so the ground stays fixed.

const INSIGNIA = preload("res://characters/insignia.gd")
const RAPIER = preload("res://characters/rapier.gd")
const MANTLE = preload("res://characters/mantle.gdshader")
const CORNEA = preload("res://characters/cornea.gdshader")
const PIGMENT = preload("res://characters/pigment.gdshader")
const REGALIA = preload("res://characters/regalia.gdshader")
const COSTUME := {
	"pizarro":["marshal","captain_hat","sheath","pommel"],
	"molina":["crimson"],"soto":["field"],"ruiz":["pilot"],"candia":["gunner"],"tafur":["captain"],
	"jaren":["binding"],"sailor":["seaman"],"valverde":["cross"],"friar":["cross"],
	"interpreter":["runner"],"envoy":["coastal"],"manco":["royal"]
}
const ROLES = {
	"pizarro": ["pizarro", 1.79, "ffffff"],
	"molina": ["soldier", 1.72, "ffdf9d"],
	"soto": ["soto", 1.77, "ffffff"],
	"valverde": ["valverde", 1.68, "ffffff"],
	"friar": ["valverde", 1.66, "f6dcb6"],
	"soldier": ["soldier", 1.75, "cfb8a7"],
	"ruiz": ["pizarro", 1.68, "b9c7d8"],
	"tafur": ["soto", 1.76, "fff3d9"],
	"candia": ["soto", 1.86, "f0ab74"],
	"sailor": ["soto", 1.69, "a8bede"],
	"jaren": ["soldier", 1.71, "bc8766"],
	"guard": ["soldier", 1.76, "aecbe1"],
	"inca": ["guard", 1.71, "ffffff"],
	"interpreter": ["guard", 1.61, "e2b582"],
	"manco": ["guard", 1.73, "ffad78"],
	"envoy": ["guard", 1.76, "85a9bd"],
	"atahualpa": ["sapa", 1.74, "ffffff"],
	"atahualpa_captive": ["sapa", 1.74, "e2c89b"],
	"atahualpa_last": ["sapa", 1.74, "dfd3bf"],
}
# The Sapa Inca's hand and cloak corrections sit on top of the shared rig.
# His lap is higher than a soldier's when the embroidered outer robe folds.
const SEATED = {
	"upperArmL":Vector3(-.42,0,.22), "upperArmR":Vector3(-.42,0,-.22),
	"foreArmL":Vector3(-.62,-1.2,-.05), "foreArmR":Vector3(-.62,1.2,.05),
	"handL":Vector3(-.45,0,0), "handR":Vector3(-.45,0,0),
	"skirtF":Vector3.ZERO, "skirtB":Vector3.ZERO,
	"cloak1":Vector3.ZERO, "cloak2":Vector3.ZERO, "cloak3":Vector3.ZERO,
}
const LOOPS = ["idle","rest","watch","throne","walk","run","sprint","kneel","read","point","talk","wounded","sleep","sit","row","ride","limp","shoulder_help","shoulder_lean","fall"]
const HATS := {"tafur":"flatcap_plume","ruiz":"hat_straw","candia":"burgonet","sailor":"cap_wool","scribe":"bonete","judge":"hat_black"}
const HEADS := [Vector3(1.05,.96,1.04),Vector3(.95,1.04,1.03),Vector3(.985,.98,.98),
	Vector3(1.07,.99,1.015),Vector3(1.02,.94,1.02),Vector3(.93,1.045,.95),
	Vector3(1.05,1.04,1.02),Vector3(.97,.97,1.035)]
const PORTRAITS := {"tafur":1,"ruiz":2,"candia":4,"jaren":5,"interpreter":6,"scribe":3,"manco":1,"envoy":4}
# Jaw, cheek and bridge differences travel with the blink and speech rig.
const FEATURES := [Vector2(.76,-.39),Vector2(-.62,.88),Vector2(.34,.72),Vector2(.1,-.95),
	Vector2(.96,.59),Vector2(-.87,-.41),Vector2(-.24,.42),Vector2(.42,-.63)]
const FACES := ["fff3eb","f8e6dc","dbccc0","edceb8","edc7ae","ffebe3","fff4e4","f5dcc9"]
const HAIR := [Vector3(.95,.81,.71),Vector3(1.47,1.23,.97),Vector3(.63,.48,.37),
	Vector3(1.39,.82,.56),Vector3(1.08,.94,.87),Vector3(1.56,1.48,1.35),
	Vector3(.81,.77,.72),Vector3(1.12,.96,.82)]
const IRISES := ["643c21","68503a","834d26","4a3a23","643622","41504d","4c2619","765533"]
const JACKETS := ["99493e","495951","a6825a","745267","444d68","9a6439","866743","708478"]
static var _caps := {}
static var _next_costume := 0
static var _library: AnimationLibrary
static var _fabrics: Dictionary = {}
static var _models: Dictionary = {}
var role: String
var rig: Skeleton3D
var actor: Node3D
var player: AnimationPlayer
var cape: ShaderMaterial
var height: float
var current := ""
var _idle_name := "idle"
var _line_steel: Node3D
var _pommel: MeshInstance3D
var _sheath: MeshInstance3D
var _frog: Node3D
var _brim: MeshInstance3D
var _grip: Node3D
var _velocity := 0.0
var _air := 0.0
var _trail := 0.0
var _last_yaw := 0.0
var _clock := 0.0
var _upright := 1.0
var _hands := {}
var _variant := 0
var _faces: Array[MeshInstance3D] = []
var _jaw := -1
var _pupils: Array[int] = []
var _look := Vector2.ZERO
var _next_fixation := 0.
var _robe: MeshInstance3D
var _robe_weight := 0.0
var _blink := 0.0
var _brow := 0.0
var _mouth := 0.0
var _speaking := 0.0

static func _model(id: String) -> Node3D:
	if not _models.has(id):
		_models[id] = load("res://characters/%s.glb" % id)
	return _models[id].instantiate()

static func _gilding() -> ShaderMaterial:
	if not _fabrics.has("regalia"):
		var cloth := ShaderMaterial.new()
		cloth.shader = REGALIA
		cloth.set_shader_parameter("textile",true)
		cloth.set_shader_parameter("flax",load("res://city/linen_c.webp"))
		_fabrics["regalia"] = cloth
	return _fabrics["regalia"]

static func _fabric(id: String, surface: String, tint: String, fabric: String, face_id: int) -> Material:
	var face := surface in ["face", "teeth", "tufts_face"]
	var key := id + surface + str(face_id) + (fabric if face else tint + fabric)
	if _fabrics.has(key):
		return _fabrics[key]
	if surface == "reg":
		return _gilding()
	if surface == "eyes":
		var mat := ShaderMaterial.new()
		mat.shader = CORNEA
		var hue: String = IRISES[face_id] if face_id >= 0 else "684127"
		if id in ["sapa","guard"]: hue = "502618"
		mat.set_shader_parameter("iris",Color(hue))
		_fabrics[key] = mat
		return mat
	var path := "res://characters/" + id + ("_f_" if face else "_b_")
	var cloth := ShaderMaterial.new()
	cloth.shader = PIGMENT
	cloth.set_shader_parameter("base",load(path+"col.webp"))
	cloth.set_shader_parameter("detail",load(path+"nrm.webp"))
	cloth.set_shader_parameter("orm",load(path+"orm.webp"))
	var skin_dye: String = FACES[face_id] if face_id>=0 else "fff4ee"
	cloth.set_shader_parameter("dye",Color.WHITE if face else Color(tint))
	cloth.set_shader_parameter("flesh",Color(skin_dye))
	if face_id >= 0 and id != "guard": cloth.set_shader_parameter("locks",HAIR[face_id])
	cloth.set_shader_parameter("metal",0.0 if face else (0.26 if id == "sapa" else .69))
	if id=="guard" and not fabric and surface=="body":
		cloth.set_shader_parameter("military_weave",true)
		cloth.set_shader_parameter("livery",Color(["dbcab0","c9bfa8","cdba92"][face_id%3]))
	if id == "guard" and fabric:
		# All court roles share the retargeted jaw and eye animation.
		# Clearer skin for the young men, sun-worn for the envoy.
		cloth.set_shader_parameter("plain_weave",true)
		cloth.set_shader_parameter("softness",.12 if face_id==4 else .88)
	if surface.begins_with("tufts_"): cloth.set_shader_parameter("strand",1.0)
	if fabric and surface == "body":
		cloth.set_shader_parameter("livery",Color(fabric))
		cloth.set_shader_parameter("wool",1.0)
	_fabrics[key] = cloth
	return cloth

func setup(who: String, cloak: bool = false) -> void:
	role = who
	var data: Array = ROLES.get(role, ROLES.sailor)
	height = data[1]
	var fabric := ""
	var face_id: int = PORTRAITS.get(role,-1)
	if role == "manco": fabric = "9e3430"
	elif role == "envoy": fabric = "2c5b68"
	elif role == "interpreter": fabric = "c29f70"
	if role == "inca":
		face_id = _next_costume%8
		_next_costume += 1
	if role in ["sailor","soldier","guard"]:
		_variant = _next_costume%8
		_next_costume += 1
		face_id = _variant
		height += .023*(_variant-3)
		fabric = JACKETS[_variant]
	var id: String = data[0]
	actor = _model(id)
	add_child(actor)
	actor.scale = Vector3.ONE * height / 1.70
	if role == "envoy": actor.scale.x *= 1.06
	elif role == "interpreter": actor.scale.x *= .876
	elif fabric: actor.scale.x *= .93+.019*_variant
	rig = actor.get_node("Skeleton3D")
	_jaw = rig.find_bone("jaw")
	for bone in ["eyeL","eyeR"]:
		var index := rig.find_bone(bone)
		if index>=0: _pupils.append(index)
	if role == "pizarro":
		actor.scale.x *= .956
		rig.set_bone_pose_scale(rig.find_bone("head"),Vector3(.98,1.028,1.018))
	elif face_id >= 0:
		rig.set_bone_pose_scale(rig.find_bone("head"),HEADS[face_id])
	player = actor.get_node_or_null("AnimationPlayer")
	if not _library:
		var source := actor if player else _model("pizarro")
		_library = source.get_node("AnimationPlayer").get_animation_library("")
		movement.close_cycles(_library)
		for clip in LOOPS + ["furrow_l","furrow_r","bear_l","bear_r","prop_l","prop_r"]:
			if _library.has_animation(clip):
				_library.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
		if source != actor:
			source.free()
	if not player:
		player = AnimationPlayer.new()
		actor.add_child(player)
		player.add_animation_library("", _library)
	player.playback_default_blend_time = 0.18
	var clothes: Array = COSTUME.get(role,[])
	if role in ["guard","soldier"]:
		clothes = [[],["wool"],["pioneer"],["purse"]][_variant%4]
	elif role=="sailor" and _variant%2==1:
		clothes = ["seaman","breeze"]
	elif role=="inca":
		clothes = [[],["border"],["woven"]][face_id%3]
	for mesh in actor.find_children("*","MeshInstance3D",true,false):
		mesh.extra_cull_margin = 1.0
		if str(mesh.name).begins_with("kit_"):
			var piece := str(mesh.name).trim_prefix("kit_")
			if piece not in clothes:
				mesh.free()
				continue
			mesh.material_override = _gilding()
			if piece == "pommel": _pommel = mesh
			if piece == "sheath": _sheath = mesh
			if piece == "captain_hat": _brim = mesh
			continue
		if face_id>=0 and mesh.find_blend_shape_by_name("profile")>=0:
			var portrait: Vector2 = FEATURES[face_id]
			mesh.set_blend_shape_value(mesh.find_blend_shape_by_name("jaw"),portrait.x)
			mesh.set_blend_shape_value(mesh.find_blend_shape_by_name("profile"),portrait.y)
		if mesh.find_blend_shape_by_name("blink") != -1:
			_faces.append(mesh)
		if mesh.find_blend_shape_by_name("sit") != -1:
			_robe = mesh
		if mesh.name == &"cloak0":
			mesh.visible = cloak
			if cloak:
				cape = ShaderMaterial.new()
				cape.shader = MANTLE
				cape.set_shader_parameter("wool",load("res://characters/pizarro_c_col.webp"))
				cape.set_shader_parameter("weave",load("res://characters/pizarro_c_nrm.webp"))
				mesh.material_override = cape
		else:
			mesh.material_override = _fabric(id, str(mesh.name),data[2],fabric,face_id)
			if str(mesh.name).begins_with("tufts_"):
				mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				mesh.visibility_range_end = 8.5
			elif mesh.name in [&"rim",&"eyes",&"teeth"]:
				mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				if mesh.name != &"rim": mesh.visibility_range_end = 19.0
	if role in ["manco","envoy"]: INSIGNIA.new().dress(rig,role,_gilding())
	if _sheath: _scabbard()
	if HATS.has(role):
		_wear(HATS[role] if role != "sailor" else ["cap_wool","hat_black","bonete","hat_straw"][_variant%4])
	_clock = float(get_instance_id() % 103) / 17.0
	if who != "pizarro":
		_idle_name = ["idle","watch","rest"][absi(get_instance_id()) % 3]
	play("idle")
	if who != "pizarro":
		player.seek(fmod(_clock,5.5),true)
	set_process(cape != null or _robe != null or not _faces.is_empty())
	process_priority = 10

# A ring at the hip lets the scabbard swing clear of the sand when kneeling.
func _scabbard():
	var pivot := Vector3(.214,.96,.084)
	var anchor := BoneAttachment3D.new()
	rig.add_child(anchor)
	anchor.bone_name = "hips"
	_frog = Node3D.new()
	anchor.add_child(_frog)
	_frog.position = rig.get_bone_global_rest(rig.find_bone("hips")).affine_inverse() * pivot
	for part: MeshInstance3D in [_pommel,_sheath]:
		part.skeleton = NodePath("")
		part.skin = null
		part.owner = null
		part.reparent(_frog,false)
		part.position = -pivot

func _wear(item: String):
	if _caps.is_empty():
		var sample := _model("wardrobe")
		for mesh in sample.find_children("*","MeshInstance3D",true,false):
			_caps[str(mesh.name)] = mesh.mesh
		sample.free()
	var anchor := BoneAttachment3D.new()
	rig.add_child(anchor)
	anchor.bone_name = "head"
	var cap := MeshInstance3D.new()
	cap.mesh = _caps[item]
	anchor.add_child(cap)
	cap.position = Vector3(0.,-.002,-.013)
	var size := 1.14 if item=="cap_wool" else 1.06
	cap.scale = Vector3(size,1.0,size)
	cap.material_override = _gilding()

var carrying := false
var movement := preload("res://characters/kinetics.gd").new()
var _expression := {}
var _next_blink := 0.
var _breath := 0.
var _motion_time := 0.

# Target is the shaft, not the wrist. Blend reach in and out from the
# standing pose; the carrying hand takes over as the actor stands.
func reach(target: Vector3,weight: float):
	movement.reach_point=target
	movement.reach_weight=clampf(weight,0.,1.)

func play(clip: String, blend: float = 0.2) -> void:
	if _line_steel and not clip.begins_with("furrow_"):
		_line_steel.hide()
	if current == clip and player.is_playing():
		return
	if not player.has_animation(clip):
		clip = "idle"
	var matched := current in movement.GAITS and clip in movement.GAITS and player.is_playing()
	if matched:
		movement.stride_phase = player.current_animation_position / player.current_animation_length
	player.speed_scale = 1.0
	var key := _idle_name if clip == "idle" else clip
	if key in ["idle","watch","rest","talk","wounded","read","kneel"]:
		player.speed_scale = .91+fmod(_clock*.082,.17)
	player.play(key, blend if not current.is_empty() else 0.0)
	if matched:
		player.seek(movement.stride_phase*player.current_animation_length)
	elif clip in ["walk","run","sprint"]:
		# Begin with weight already over the supporting foot.
		player.seek((.18 if clip=="walk" else .11)*player.current_animation_length)
	current = clip
	if _pommel:
		_pommel.visible = _sheath.visible and not clip.begins_with("furrow_")

func bear(speed: float):
	var side := "l" if position.x*cos(rotation.y) < 0.0 else "r"
	var moving := absf(speed) > .05
	play(("bear_" if moving else "prop_")+side,.16 if current.begins_with("bear_") or current.begins_with("prop_") else .0)
	player.speed_scale = clampf(absf(speed)/1.55,.34,1.65) if moving else 1.0

func draw_line(side: float, moving: bool):
	var clip := "furrow_l" if side>0 else "furrow_r"
	if not _line_steel:
		_line_steel = RAPIER.new()
		add_child(_line_steel)
	_grip = mount("L" if side>0 else "R")
	_line_steel.visible = true
	if current != clip:
		movement.start_cut(rotation.y,side)
		play(clip,.14)
		player.advance(.001)
		_guide_point()
	player.speed_scale = 1.7/height
	_velocity = 3.6 if moving else 0.

func _guide_point():
	var palm := _grip.global_position
	var path := global_position + Vector3(0.,-.007,-.60) - palm
	if path.length_squared() < .01: return
	var up := Vector3.RIGHT if absf(path.normalized().x)<.88 else Vector3.BACK
	var orient := Basis.looking_at(path,up,true)
	_line_steel.global_transform = Transform3D(orient.scaled_local(Vector3(1.,1.,path.length())),palm)

func motion(speed: float, sprint: bool = false) -> void:
	if _line_steel: _line_steel.hide()
	_velocity = absf(speed)
	var clip := "idle"
	# Hysteresis prevents toggling clips at every change of incline. The
	# run is already a long stride. Only break into a sprint at real speed.
	if _velocity > (.08 if current in movement.GAITS else .15):
		var running := _velocity > (2.23 if current in ["run","sprint"] else 2.46)
		var fast := _velocity > ((5.31 if sprint else 5.67) if current=="sprint" else (5.72 if sprint else 6.14))
		clip = "sprint" if fast else ("run" if running else "walk")
	var blend := .115 if current in movement.GAITS else .126
	if current in ["jump","fall"]:blend=.084
	elif current in ["kneel","sit","wounded","sleep"]:blend=.48
	play(clip,blend)
	if clip != "idle":
		var stride := 1.55 if clip == "walk" else (7.1 if clip == "sprint" else 4.75)
		player.speed_scale = clampf(_velocity * 1.7 / (height * stride), .24, 1.64)

# The controller supplies real motion AFTER move_and_slide. An interrupted
# jump, a ledge or a slope all use the actual point of ground contact.
func travel(speed: float,sprint: bool,body: CharacterBody3D,dt: float):
	if not body.is_on_floor():
		movement.airborne+=dt
		movement.fall_speed=maxf(movement.fall_speed,-body.velocity.y)
		if body.velocity.y>1. or movement.airborne>.082:
			_velocity=speed
			play("jump" if body.velocity.y>-.65 else "fall",.115)
			return
	else:
		movement.normal=body.get_floor_normal()
		if movement.airborne>.105:
			movement.lift=clampf(movement.fall_speed*.021,.03,.192)
			_motion_time=0.
		movement.airborne=0.
		movement.fall_speed=0.
	motion(speed,sprint)

func mount(side: String = "R") -> Node3D:
	if not _hands.has(side):
		var attachment := BoneAttachment3D.new()
		rig.add_child(attachment)
		attachment.bone_name = "hand" + side
		var grip := Node3D.new()
		attachment.add_child(grip)
		grip.position = Vector3(0.024 if side == "R" else -0.024,-0.083,0.004)
		_hands[side] = grip
	return _hands[side]

func _joint(bone: String) -> Vector3:
	return rig.get_bone_global_pose(rig.find_bone(bone)).origin

func speak(duration: float) -> void:
	_speaking = duration

func _process(delta: float) -> void:
	_clock += delta
	_motion_time += delta
	var q := clampf(_motion_time/.31,0.,1.)
	movement.settle=movement.lift*6.75*q*(1.-q)*(1.-q)
	movement.apply(self,delta)
	if _line_steel and current.begins_with("furrow_"): _guide_point()
	if _robe:
		var sitting := current in ["sit","throne","row"]
		var w := move_toward(_robe_weight,1.0 if sitting else 0.0,delta*4.0)
		if w != _robe_weight:
			_robe_weight = w
			_robe.set_blend_shape_value(0,w)
		if current == "throne":
			for joint in SEATED:
				var i := rig.find_bone(joint)
				if i<0: continue
				var pose := Quaternion(Basis.from_euler(SEATED[joint],EULER_ORDER_XYZ))
				rig.set_bone_pose_rotation(i,rig.get_bone_pose_rotation(i).slerp(pose,w))
	if not _faces.is_empty():
		_speaking = maxf(0.0,_speaking-delta)
		if _clock>_next_blink+.18:_next_blink=_clock+2.1+2.9*fmod(_clock*4.168,1.)
		var t := _clock-_next_blink
		var closed := current in ["sleep","drop"]
		var closing := smoothstep(-.057,.0,t)*(1.-smoothstep(.01,.148,t))
		var blink := 1.0 if closed else lerpf(.114+.117*_brow,1.,closing)
		var furrow := current in ["wounded","limp","shoulder_lean","run","sprint","threshold","sword"]
		var brow := move_toward(_brow,0.74 if furrow else 0.06,delta*2.0)
		var talking := current == "talk" or _speaking > 0.0
		_breath=move_toward(_breath,1. if talking else 0.,delta*10.)
		var mouth := _breath*(.38+.26*sin(_clock*26.)+.116*sin(_clock*38.)) * smoothstep(-1.,-.4,cos(_clock*5.57))
		# The lower lip, tongue, beard and chin ride the same jaw joint.
		if mouth != _mouth and _jaw >= 0:
			rig.set_bone_pose_rotation(_jaw,Quaternion(Vector3.RIGHT,(.088 if _robe else .123)*mouth))
		# Short fixations between blinks. Both eyes track one target.
		if not closed and _clock>=_next_fixation:
			var glance := Vector2(sin(_clock*3.7),cos(_clock*1.85))
			_look = Vector2(glance.x*.059,.013+glance.y*.026)
			if current in ["read","kneel"]: _look.y += .116
			_next_fixation = _clock + 1.18 + .59*sin(_clock*3.04)
		if _clock<_next_fixation and not closed:
			var focus := Quaternion(Vector3.UP,_look.x)*Quaternion(Vector3.RIGHT,_look.y)
			for joint in _pupils:
				var eye := rig.get_bone_pose_rotation(joint)
				if absf(eye.dot(focus))<.999999:
					rig.set_bone_pose_rotation(joint,eye.slerp(focus,1.-exp(-34.*delta)))
		if blink != _blink or brow != _brow or mouth != _mouth:
			for mesh in _faces:
				if not _expression.has(mesh):
					_expression[mesh]=[mesh.find_blend_shape_by_name("blink"),mesh.find_blend_shape_by_name("speak"),mesh.find_blend_shape_by_name("brow")]
				var channels: Array=_expression[mesh]
				if channels[0]>=0:mesh.set_blend_shape_value(channels[0],blink)
				if channels[1]>=0:mesh.set_blend_shape_value(channels[1],mouth)
				if channels[2]>=0:mesh.set_blend_shape_value(channels[2],brow)
			_blink = blink
			_brow = brow
			_mouth = mouth
	if _frog:
		var pivot := 1.0-smoothstep(.50,.81,_joint("hips").y)
		_frog.rotation = Vector3(.297,0.,.665) * pivot
	if cape == null:
		return
	var flow := clampf(_velocity / 6.0, 0.0, 1.0) if current in ["walk","run","sprint","jump","fall","furrow_l","furrow_r"] else 0.0
	_air = lerpf(_air,flow,1.0-exp(-4.3*delta))
	var turn := wrapf(rotation.y-_last_yaw,-PI,PI) / maxf(delta,.001)
	_last_yaw = rotation.y
	_trail = lerpf(_trail,clampf(turn*.035,-.16,.16),1.0-exp(-5.0*delta))
	_upright = smoothstep(0.24,0.78,_joint("hips").y)
	cape.set_shader_parameter("clock",_clock)
	cape.set_shader_parameter("air",_air)
	cape.set_shader_parameter("trail",_trail)
	cape.set_shader_parameter("free_fall",_upright)
	cape.set_shader_parameter("pelvis",_joint("hips"))
	cape.set_shader_parameter("knee_l",_joint("shinL"))
	cape.set_shader_parameter("knee_r",_joint("shinR"))
	cape.set_shader_parameter("heel_l",_joint("footL"))
	cape.set_shader_parameter("heel_r",_joint("footR"))
	cape.set_shader_parameter("shoulder_l",_joint("upperArmL"))
	cape.set_shader_parameter("shoulder_r",_joint("upperArmR"))
	cape.set_shader_parameter("elbow_l",_joint("foreArmL"))
	cape.set_shader_parameter("elbow_r",_joint("foreArmR"))
	cape.set_shader_parameter("wrist_l",_joint("handL"))
	cape.set_shader_parameter("wrist_r",_joint("handR"))
	cape.set_shader_parameter("finger_l",_joint("md3L"))
	cape.set_shader_parameter("finger_r",_joint("md3R"))

func mantle_visible(enabled: bool):
	if _sheath:
		_sheath.visible = enabled
		_pommel.visible = enabled and not current.begins_with("furrow_")
		_brim.visible = enabled
	if cape != null:
		var n := actor.find_child("cloak0",true,false) as MeshInstance3D
		if n: n.visible = enabled
