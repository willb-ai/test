extends RefCounted
# Repoussé reliefs, poles and metalwork, batched by colour.
const HAMMERED = preload("res://city/repujado.gdshader")
static var materials := {}
var shapes={}

static func patina(tint: String) -> ShaderMaterial:
	if materials.has(tint): return materials[tint]
	var silver := tint == "c2bcbc"
	var metal := tint.begins_with("f") or tint.begins_with("d") or tint in ["e5af4b","c99752"] or silver
	var cloth := tint in ["a72925","941723","a11f16","ae2222","94231c","b3261d"]
	var light := tint in ["ffbc55","ffe6ae","ffebae","fff3b8"]
	var mat := ShaderMaterial.new()
	mat.shader = HAMMERED
	var pigment := Color(tint)
	if silver:
		pigment = Color("b1b7c4")
	elif not light:
		pigment = pigment * (Color("d5ad8c") if metal else Color("ad9692"))
	mat.set_shader_parameter("tint",pigment)
	mat.set_shader_parameter("atlas",load("res://city/%s_c.webp"%("gold" if metal else ("linen" if cloth else "wood"))))
	mat.set_shader_parameter("bullion",1.0 if metal else 0.)
	mat.set_shader_parameter("weave",1.0 if cloth else 0.)
	mat.set_shader_parameter("glimmer",.39 if light else .018)
	materials[tint] = mat
	return mat

func part(node,p:Vector3,size:Vector3,tint:String,rounding:=false,rot:=Vector3.ZERO):
	var key=[node,tint,rounding]
	if not key in shapes:
		var m=SphereMesh.new() if rounding else BoxMesh.new()
		if rounding:
			m.height=1.
			m.radius=.5
			m.radial_segments=16
			m.rings=7
		m.material=patina(tint)
		shapes[key]=[node,m,[]]
	shapes[key][2].append(Transform3D(Basis.from_euler(rot).scaled_local(size),p))
func sun_disc(node,p:Vector3,r:float):
	part(node,p,Vector3(1.61,1.61,.15)*r,"ffac38",true)
	for i in 32:
		var a=TAU*i/32
		var n=Vector3(-sin(a),cos(a),0)
		part(node,p+n*r*.86,Vector3(.069,.45 if i%2==0 else .28,.072)*r,"ffdb72",false,Vector3(0,0,a))
		for sign_z in [-1.,1.]:
			part(node,p+n*r*.66+Vector3.BACK*sign_z*.064,Vector3.ONE*r*.096,"ffdf77",true)
			part(node,p+n*r*.51+Vector3.BACK*sign_z*.088,Vector3(.135,.045,.026)*r,"d7a937",false,Vector3(0,0,a))
	for facing in [-1.,1.]:
		for s in [-1,1]:
			part(node,p+Vector3(s*.22,.07,.084*facing)*r,Vector3(.22,.052,.036)*r,"843514",true)
		part(node,p+Vector3(0,0,.10*facing)*r,Vector3(.11,.32,.087)*r,"ffdf77",true)
		part(node,p+Vector3(0,-.24,.081*facing)*r,Vector3(.25,.035,.037)*r,"843514",true)
func finish():
	for entry in shapes.values():
		var n=MultiMeshInstance3D.new()
		var mm=MultiMesh.new()
		mm.transform_format=MultiMesh.TRANSFORM_3D
		mm.mesh=entry[1]
		mm.instance_count=entry[2].size()
		for i in mm.instance_count:mm.set_instance_transform(i,entry[2][i])
		n.multimesh=mm
		entry[0].add_child(n)
	shapes.clear()

## Empty flared qiru in a hand mount's +Z frame. Its base sits at z=-.07.
static func vessel() -> Node3D:
	var cup := Node3D.new()
	var stamp := SurfaceTool.new()
	stamp.begin(Mesh.PRIMITIVE_TRIANGLES)
	# Return the rim into a hollow interior. Each band catches the sun at
	# a different angle, including the folded foot beneath the throat.
	var profile := [Vector2(0,-.07),Vector2(.041,-.07),Vector2(.042,-.064),
		Vector2(.037,-.059),Vector2(.033,-.019),Vector2(.036,.013),
		Vector2(.043,.029),Vector2(.045,.032),Vector2(.045,.036),
		Vector2(.047,.061),Vector2(.058,.091),Vector2(.061,.093),
		Vector2(.061,.097),Vector2(.057,.10),Vector2(.054,.099),
		Vector2(.05,.092),Vector2(.031,.025),Vector2(.027,-.051),Vector2(0,-.051)]
	for j in profile.size()-1:
		var a: Vector2 = profile[j]
		var b: Vector2 = profile[j+1]
		var gradient := Vector2(b.y-a.y,a.x-b.x).normalized()
		for i in 36:
			for corner in [Vector2.ZERO,Vector2.DOWN,Vector2.RIGHT,Vector2.RIGHT,Vector2.DOWN,Vector2.ONE]:
				var uv := Vector2((i+corner.x)/36.,(j+corner.y)/(profile.size()-1.))
				var angle := TAU * uv.x
				var point := a.lerp(b,corner.y)
				stamp.set_uv(uv)
				stamp.set_normal(Vector3(cos(angle)*gradient.x,sin(angle)*gradient.x,gradient.y))
				stamp.add_vertex(Vector3(cos(angle)*point.x,sin(angle)*point.x,point.y))
	var body := MeshInstance3D.new()
	body.mesh = stamp.commit()
	body.material_override = patina("ffbe55")
	cup.add_child(body)
	var studs := new()
	for i in 16:
		var angle := TAU*i/16.
		studs.part(cup,Vector3(.045*cos(angle),.045*sin(angle),.048),Vector3(.006,.011,.021),"ffdf77",true,Vector3(0,0,angle))
	studs.finish()
	return cup
