extends Node3D
## The wheels and two six-winged figures occupy the air between two banks
## of cloud. Local +Z faces the valley. One unit is one metre before scale.
const CLOUD=preload("res://art/cirrus.webp")
const CASTING=preload("res://art/ophanim.gdshader")
const PLUME=preload("res://art/pinion.gdshader")
const SKY=preload("res://art/aperture.gdshader")
var glimpse := false
var reveal := 0.
var age := 0.
var wheels: Array[Node3D]=[]
var hosts: Array[Node3D]=[]
var materials: Array[ShaderMaterial]=[]

func _material(shader: Shader) -> ShaderMaterial:
	var mat:=ShaderMaterial.new()
	mat.shader=shader
	mat.set_shader_parameter("cloud",CLOUD)
	if shader!=PLUME:mat.set_shader_parameter("glimpse",glimpse)
	materials.append(mat)
	return mat

func _sculpt(parent: Node3D, mesh: Mesh, mat: ShaderMaterial) -> MeshInstance3D:
	var body:=MeshInstance3D.new()
	body.mesh=mesh
	body.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	body.material_override=mat
	parent.add_child(body)
	return body

func _bank(front: bool):
	var canvas:=QuadMesh.new()
	# Match both angular extents along the sightline, with a little parallax.
	canvas.size=Vector2(3.4,2.2)*(31. if front else 55.)
	var mist:=_material(SKY)
	mist.render_priority=5 if front else -5
	mist.set_shader_parameter("front",front)
	var air:=_sculpt(self,canvas,mist)
	air.position.z=16.2 if front else -16.2

func _bronze() -> Mesh:
	var s:=SurfaceTool.new()
	s.begin(Mesh.PRIMITIVE_TRIANGLES)
	const STEPS:=208
	const FACETS:=16
	for j in STEPS+1:
		var f:=j/float(STEPS)
		var radial:=Vector3(cos(TAU*f),sin(TAU*f),0.)
		for k in FACETS:
			var a:=TAU*k/FACETS
			var v:=radial*cos(a)+Vector3.BACK*sin(a)*.46
			s.set_normal((radial*cos(a)*.46+Vector3.BACK*sin(a)).normalized())
			s.set_uv(Vector2(f*30.,cos(a)))
			s.add_vertex(radial*14.75+v*1.18)
			if j==0:continue
			var n:=j*FACETS+k
			var next:=j*FACETS+((k+1)%FACETS)
			for i in [n,next,next-FACETS,n,next-FACETS,n-FACETS]:s.add_index(i)
	return s.commit()

# A primary bends back from the long wrist of the wing. Three shorter
# ranks of coverts close the gaps towards the shoulder. One reusable mesh.
func _fan() -> Mesh:
	var s:=SurfaceTool.new()
	s.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rng:=RandomNumberGenerator.new()
	rng.seed=1517
	var idx:=0
	for layer in 4:
		var count:=23-layer*3
		for j in count:
			var u:=j/float(count-1)
			var length:=(13.9-layer*2.61)*(.66+u*.39)+rng.randf_range(-.39,.39)
			var tip:=(u-.63)*.96+.052*layer
			var hue:=rng.randf_range(.42,.98)-layer*.06
			for k in 13:
				var t:=k/12.
				var span:=t*length
				var angle:=tip*(.65+.35*t)
				var arch:=sin(PI*t)
				var x:=span*cos(angle)
				var y:=span*sin(angle)-arch*(1.+u*.88)
				var z:=arch*(.84+layer*.21)+layer*.43+j*.039
				var half_width:=(.29+.42*t+.24*arch)*(1.-pow(t,6.))
				for bank in [-1,0,1]:
					var offset: float=half_width*bank
					s.set_uv(Vector2(t,bank))
					s.set_color(Color(hue,0.,0.))
					s.add_vertex(Vector3(x-offset*sin(angle),y+offset*cos(angle),z-.15*absf(offset)))
					if k>0 and bank> -1:
						for i in [idx,idx-1,idx-4,idx,idx-4,idx-3]:s.add_index(i)
					idx+=1
	return s.commit()

func _ready():
	visible=false
	_bank(false)
	var bronze:=_bronze()
	var casting:=_material(CASTING)
	for i in (1 if glimpse else 3):
		var axis:=Node3D.new()
		add_child(axis)
		var wheel:=_sculpt(axis,bronze,casting)
		wheel.scale=Vector3.ONE*(1.-i*.19)
		axis.rotation_order=EULER_ORDER_ZYX
		wheels.append(axis)
	if glimpse:return
	var plumage:=_material(PLUME)
	var fan:=_fan()
	for side in [-1.,1.]:
		var host:=Node3D.new()
		add_child(host)
		host.position=Vector3(25.9*side,1.,-6.)
		hosts.append(host)
		for hand in [-1.,1.]:
			for i in 3:
				var wing:=_sculpt(host,fan,plumage)
				wing.scale=Vector3(hand,1.,1.)*[1.08,.77,1.10][i]
	_bank(true)

func _process(dt: float):
	age+=dt
	visible=reveal>.001
	if not visible:return
	for mat in materials:
		mat.set_shader_parameter("age",age)
		mat.set_shader_parameter("reveal",reveal)
	for i in wheels.size():
		# Each wheel turns about its own shaft, independent of the gimbal.
		var axis:=wheels[i]
		axis.rotation=Vector3(.27*sin(age*.21+i*1.1),[.44,1.02,1.23][i]+.24*cos(.27*age+1.31*i),i*1.47+.062*age)
		axis.get_child(0).rotation.z=age*[.105,-.19,.22][i]
	for j in hosts.size():
		var host:=hosts[j]
		host.position.y=2.6*sin(age*.21+.51*j)+4.*(1.-reveal)
		host.rotation.y=(.61+.16*sin(.26*age))*(1.-j*2.)
		for i in 6:
			var pair:=i%3
			var side:=1. if i>=3 else -1.
			var wing:=host.get_child(i)
			var beat:=sin(age*.64+pair*.74+j*.42)
			var unfurl:=smoothstep(.23,.94,reveal)
			wing.position=Vector3(0.,[1.02,.11,-.26][pair],0.)
			wing.rotation.z=side*([1.02,.10,-.96][pair]+.102*beat-(1.-unfurl)*.64)
			wing.rotation.y=side*(.36*beat+.75*(1.-unfurl))
