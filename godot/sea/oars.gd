extends Node3D
## The pulling boat returns stern first. Each man faces the beach and
## works one sweep, blade driving toward +Z during the high-hand stroke.
var crew := {}
var gear: Array[Node3D] = []
var age := [0.,0.]
var oak := StandardMaterial3D.new()
var grip := StandardMaterial3D.new()

func _ready():
	process_priority = 24 # Follow the pose after the skeleton has settled.
	oak.albedo_texture = preload("res://world/tex/wood_c.webp")
	oak.albedo_color = Color("deb384")
	oak.roughness = .78
	grip.albedo_color = Color("705039")
	grip.roughness = .92
	for i in 2:
		var z := bench(i)
		var s := side(i)
		# The original seats sit low for passengers. Raise two rowing thwarts.
		_board(self,Vector3(0,.379,z),Vector3(1.48,.15,.295),oak)
		_board(self,Vector3(s*.969,.569,z+.31),Vector3(.087,.122,.12),grip)
		var paddle := Node3D.new()
		add_child(paddle)
		var shaft := MeshInstance3D.new()
		var pole := CylinderMesh.new()
		pole.height = 2.78
		pole.top_radius = .033
		pole.bottom_radius = .025
		pole.radial_segments = 8
		pole.rings = 1
		shaft.mesh = pole
		shaft.position.y = 1.21
		shaft.material_override = oak
		paddle.add_child(shaft)
		_board(paddle,Vector3(0,2.78,0),Vector3(.184,.87,.039),oak)
		_board(paddle,Vector3(0,2.96,0),Vector3(.19,.14,.045),grip)
		paddle.transform = _stowed(i)
		gear.append(paddle)

func _board(node: Node3D, p: Vector3, size: Vector3, material: Material):
	var board := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	board.mesh = box
	board.position = p
	board.material_override = material
	node.add_child(board)

func side(i: int) -> float:
	return 1. if i==0 else -1.

func bench(i: int) -> float:
	return .3 if i==0 else -.9

func seat(i: int) -> Vector3:
	return Vector3(.1*side(i),.073,bench(i)+.063)

func _stowed(i: int) -> Transform3D:
	return Transform3D(Basis(Vector3.RIGHT,PI*.5),Vector3(.693*side(i),.489,-1.43))

func man(i: int, actor):
	crew[i] = [actor,actor.mount("L"),actor.mount("R")]
	actor.play("row")

func _process(dt: float):
	for i in crew:
		var a = crew[i][0]
		if not is_instance_valid(a):continue
		var s := side(i)
		var z := bench(i)
		age[i] += dt
		a.global_transform = global_transform*Transform3D(Basis.IDENTITY,seat(i))
		# The hands actually drive the blade. Use the fixed thole pin as
		# its fulcrum, so the return stroke lifts as the hands descend.
		var hands: Vector3 = (crew[i][1].global_position+crew[i][2].global_position)*.5
		var start := to_local(hands)
		var thole := Vector3(.96*s,.584,z+.39)
		var y := (thole-start).normalized()
		var x := Vector3.UP.cross(y).normalized()
		var target := Transform3D(Basis(x,y,x.cross(y)),start)
		gear[i].transform = _stowed(i).interpolate_with(target,smoothstep(.0,.69,age[i]))

func release(i:int):
	if not crew.has(i):return
	crew.erase(i)
	age[i]=0.
	create_tween().tween_property(gear[i],"transform",_stowed(i),.57).set_trans(Tween.TRANS_SINE)
