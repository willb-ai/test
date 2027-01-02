extends Node3D
## Instanced sand impressions and soft contacts. No additional terrain
## passes, projection cameras or per-print nodes.
const LIMIT:=220
const INK:=preload("res://world/traces.gdshader")
var steps:=MultiMesh.new()
var shade:=MultiMesh.new()
var sand:=ShaderMaterial.new()
var resting:={}
var count:=0
var tide_marks:={}
var level
var g

func _ready():
	level=get_parent()
	g=level.g
	_batch(shade,32,Vector2(1.38,1.02),ShaderMaterial.new(),true)
	_batch(steps,LIMIT,Vector2(.241,.403),sand,false)
	process_priority=20

func _batch(mesh:MultiMesh,total:int,dimensions:Vector2,mat:ShaderMaterial,contact:bool):
	var plane:=PlaneMesh.new()
	plane.size=dimensions
	mesh.transform_format=MultiMesh.TRANSFORM_3D
	mesh.use_custom_data=true
	mesh.mesh=plane
	mesh.instance_count=total
	mesh.visible_instance_count=0
	mat.shader=INK
	mat.set_shader_parameter("shade",contact)
	var node:=MultiMeshInstance3D.new()
	node.multimesh=mesh
	node.material_override=mat
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)

func _base(p:Vector3,front:Vector3)->Transform3D:
	var y:float=level.ground(p.x,p.z)
	var dx:float=level.ground(p.x-.3,p.z)-level.ground(p.x+.3,p.z)
	var dz:float=level.ground(p.x,p.z-.3)-level.ground(p.x,p.z+.3)
	var up:=Vector3(dx,.6,dz).normalized()
	var right:=up.cross(front).normalized()
	return Transform3D(Basis(right,up,right.cross(up)),Vector3(p.x,y+.012,p.z))

func _stamp(p:Vector3,forward:Vector3,side:float):
	var i:=count%LIMIT
	tide_marks.erase(i)
	if p.z<4.7:
		if p.z < level.sea.runup_at(p.x):return
		tide_marks[i]=p
	var mark:=_base(p,forward.rotated(Vector3.UP,side*.091))
	steps.set_instance_transform(i,mark)
	var sun:Vector3=g.sky.wind
	steps.set_instance_custom_data(i,Color(level.elapsed,side,mark.basis.x.dot(sun)*side,-mark.basis.z.dot(sun)))
	count+=1
	steps.visible_instance_count=mini(count,LIMIT)

func _print(a):
	var prev:Vector3=resting.get(a,a.global_position)
	var root:Vector3=a.global_position
	resting[a]=root
	if root.distance_squared_to(prev)<.000009 or root.z>18. or root.z<-.8:return
	for j in 2:
		var side:="footL" if j==0 else "footR"
		var ankle:Vector3=a.rig.to_global(a._joint(side))
		var height:float=ankle.y-level.ground(ankle.x,ankle.z)
		var k:int=a.get_instance_id()*2+j
		if height>.162:
			resting.erase(k)
		elif height<.126 and height>-.04 and not resting.has(k):
			resting[k]=true
			var f:Vector3=a.global_basis.z.normalized()
			_stamp(ankle+f*.064,f,1. if j==0 else -1.)

func _process(_dt:float):
	if g.mode!="play":return
	var n:=0
	var actors:Array=level.cast.values()
	actors.append(g.hero)
	for a in actors:
		if not is_instance_valid(a) or not a.visible or n>=32:continue
		var pos:Vector3=a.global_position
		if pos.z<-.3 or pos.z>22.:continue
		var dist:float=pos.distance_to(g.cam.position)
		if dist>38.:continue
		var spot:=_base(pos,a.global_basis.z)
		var strength:float=(1.-smoothstep(22.,38.,dist))*(1.-smoothstep(.08,.72,absf(pos.y-spot.origin.y)))
		spot.origin.y+=.012
		shade.set_instance_transform(n,spot)
		shade.set_instance_custom_data(n,Color(strength,0,0,0))
		n+=1
		if a==g.hero or (level.stage>=9 and dist<20.):_print(a)
	shade.visible_instance_count=n
	sand.set_shader_parameter("time",level.elapsed)
	for i in tide_marks.keys():
		var p:Vector3=tide_marks[i]
		if p.z<level.sea.runup_at(p.x):
			steps.set_instance_transform(i,Transform3D(Basis.IDENTITY,Vector3.DOWN*10.))
			tide_marks.erase(i)
