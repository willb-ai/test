extends Node
## Layer the weapon arm over walking, turns and the weight shifts of the
## original rig. Hand targets are local to the unscaled 1.70 m skeleton.
const STEEL = preload("res://characters/rapier.gd")
var actor
var steel: bool
var weapon: Node3D
var hand := Vector3(-.3,1.04,.32)
var axis := Vector3(.18,.57,.79)
var target := hand
var aim := axis
var ease := 17.

func equip(person, blade: bool, drill: bool):
	actor=person
	steel=blade
	process_priority=11 # immediately after kinetics
	weapon=STEEL.new() if steel or drill else _champi()
	if drill:
		var oak:=StandardMaterial3D.new()
		oak.albedo_color=Color("bb844c")
		oak.roughness=.83
		weapon.scale=Vector3(1.3,2.1,.92)
		for mesh in weapon.get_children():mesh.material_override=oak
	actor.mount().add_child(weapon)

func _exit_tree():
	# The captain persists across chapter changes and restarts.
	if is_instance_valid(weapon):
		weapon.hide()
		weapon.queue_free()
	if is_instance_valid(actor) and actor._pommel:
		actor._pommel.visible=actor._sheath.visible

func _process(dt):
	if actor._pommel:actor._pommel.visible=false
	if actor.current in ["drop","kneel"]:return
	var k=actor.movement
	if not k.rig:k.rig=actor.rig
	var t:=1.-exp(-ease*dt)
	hand=hand.lerp(target,t)
	axis=axis.slerp(aim.normalized(),t).normalized()
	# Shortest arc avoids flipping the wrist as the point crosses vertical.
	var rotation:=Quaternion(Vector3.BACK,axis)
	var palm:=hand-rotation*Vector3(.024,-.083,.004)
	k.solve("upperArmR","foreArmR","handR",palm,Vector3(-.67,-.68,-.36),rotation)
	for finger in ["ix","md","rg","pk"]:
		for i in 3:
			actor.rig.set_bone_pose_rotation(k.joint(finger+str(i+1)+"R"),Quaternion(Vector3.BACK,1.34 if i==1 else .85))

func pose(kind: String,progress := 0.):
	ease=17.
	target=Vector3(-.33,1.04,.34)
	aim=Vector3(.18,.57,.79) if steel else Vector3(-.14,.8,.55)
	match kind:
		"wind":
			target=Vector3(-.48,1.65,.04)
			aim=Vector3(-.47,.78,-.44)
			ease=8.
		"cut":
			ease=38.
			var t:=smoothstep(0.,1.,progress)
			if t<.5:
				target=Vector3(-.48,1.65,.04).lerp(Vector3(-.06,1.27,.54),2.*t)
				aim=Vector3(-.47,.78,-.44).slerp(Vector3(.08,-.1,.99),2.*t)
			else:
				target=Vector3(-.06,1.27,.54).lerp(Vector3(.26,.89,.36),2.*t-1.)
				aim=Vector3(.08,-.1,.99).slerp(Vector3(.91,-.33,.24),2.*t-1.)
		"parry":
			target=Vector3(-.32,1.31,.47)
			aim=Vector3(.88,.42,.2)
			ease=29.
		"stagger":
			target=Vector3(-.54,.94,.045)
			aim=Vector3(-.82,.14,.46)

# Six flanges on a bronze socket. Axis +Z, like the captain's blade.
func _champi() -> Node3D:
	var shaft:=Node3D.new()
	var bronze:=StandardMaterial3D.new()
	bronze.albedo_color=Color("e0af67")
	bronze.metallic=.53
	bronze.roughness=.33
	var wood:=StandardMaterial3D.new()
	wood.albedo_color=Color("8e5033")
	for i in 9:
		var part:=MeshInstance3D.new()
		var geo:=CylinderMesh.new()
		geo.radial_segments=12
		geo.height=[.88,.15,.03][i] if i<3 else .106
		geo.bottom_radius=[.023,.068,.03][i] if i<3 else .052
		geo.top_radius=geo.bottom_radius if i<3 else .008
		part.mesh=geo
		part.material_override=wood if i==0 else bronze
		part.rotation.x=PI*.5
		part.position.z=[.30,.65,-.133][i] if i<3 else .65
		if i>=3:
			part.rotation=Vector3(0.,0.,i*PI/3.)
			part.position+=part.basis.y*.10
		shaft.add_child(part)
	return shaft
