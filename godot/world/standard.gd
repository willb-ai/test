extends Node3D
## Burgundian saltire on a 2.70 m ash staff. Local origin at the ferrule,
## +Y toward the finial, +X toward the free edge. A shared mesh per part
## keeps process and draw costs low even in a column of bearers.
const SILK := preload("res://world/saltire.gdshader")
const STAFF := preload("res://world/ash.gdshader")
static var _linen: ArrayMesh
static var _rod: ArrayMesh
static var _ash: ShaderMaterial
var _silk := ShaderMaterial.new()

func _init():
	if not _linen:
		_linen = _tailor()
		_rod = _turn()
		_ash = ShaderMaterial.new()
		_ash.shader=STAFF
		_ash.set_shader_parameter("oak",preload("res://world/tex/wood_c.webp"))
	var pole := MeshInstance3D.new()
	pole.mesh=_rod
	pole.material_override=_ash
	add_child(pole)
	var pennon := MeshInstance3D.new()
	pennon.mesh=_linen
	_silk.shader=SILK
	_silk.set_shader_parameter("linen",preload("res://city/linen_c.webp"))
	_silk.set_shader_parameter("phase",float(get_instance_id()%137)*.047)
	pennon.material_override=_silk
	pennon.custom_aabb=AABB(Vector3(-.54,.22,-1.33),Vector3(2.43,2.55,2.66))
	pennon.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
	add_child(pennon)

func soak(weight:float, water:float, t:float):
	_silk.set_shader_parameter("stranded",weight)
	_silk.set_shader_parameter("waterline",water)
	_silk.set_shader_parameter("wash_time",t)

func wet(value: float):
	_silk.set_shader_parameter("wet",clampf(value,.0,1.))

static func _tailor() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var base := 0
	for panel in 3:
		var columns := 53 if panel==0 else 32
		var rows := 41 if panel==0 else 2
		for j in rows+1:
			for i in columns+1:
				var u := float(i)/columns
				var v := float(j)/rows
				st.set_normal(Vector3.BACK)
				st.set_uv(Vector2(u,v))
				st.set_uv2(Vector2(panel,0.))
				st.add_vertex(Vector3(.024+1.24*u,2.42-1.04*v,0.))
				if i==columns or j==rows:continue
				var k := base+j*(columns+1)+i
				for d in [0,1,columns+1,1,columns+2,columns+1]:st.add_index(k+d)
		base+=(columns+1)*(rows+1)
	return st.commit()

static func _turn() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# Latitude rings. One turned bronze point, a leather grip below the
	# halyard and stitched leather straps securing the hoist every handspan.
	var profiles := [
		[0.,[[.0,.014],[.14,.019],[1.2,.018],[2.448,.017]]],
		[1.,[[.0,.012],[.015,.019],[.113,.021],[.127,.024],[.14,.021]]],
		[.5,[[.71,.018],[.717,.022],[1.15,.022],[1.165,.018]]],
		[1.,[[2.416,.017],[2.426,.037],[2.443,.037],[2.452,.027],[2.475,.021],
			[2.507,.041],[2.531,.026],[2.556,.058,.014],[2.611,.036,.012],[2.70,.001,.001]]]
	]
	for y in [.72,1.14,1.394,1.646,1.892,2.143,2.401]:
		profiles.append([1.,[[y-.016,.018],[y-.01,.027],[y+.01,.027],[y+.016,.018]]])
	for i in 13:
		var y := .752+.029*i
		profiles.append([.45,[[y-.004,.021],[y,.023],[y+.004,.021]]])
	for form in profiles:
		var points: Array=form[1]
		for j in points.size()-1:
			for i in 16:
				for a in [Vector2i(0,0),Vector2i(0,1),Vector2i(1,0),Vector2i(1,0),Vector2i(0,1),Vector2i(1,1)]:
					var row: Array=points[j+a.y]
					var u: float = (i+a.x)/16.
					var theta := TAU*u
					var depth: float=row[2] if row.size()>2 else row[1]
					var taper: float=(points[j][1]-points[j+1][1])/(points[j+1][0]-points[j][0])
					st.set_uv(Vector2(u,row[0]))
					st.set_uv2(Vector2(form[0],0.))
					st.set_normal(Vector3(sin(theta),taper,cos(theta)*row[1]/depth).normalized())
					st.add_vertex(Vector3(sin(theta)*row[1],row[0],cos(theta)*depth))
	return st.commit()
