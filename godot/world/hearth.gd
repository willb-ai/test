extends Node3D
## A single fire mesh includes the log bed, embers and lofted sparks.
const FIRE := preload("res://world/fire.gdshader")
var _flash := 0.0
var _cooldown := 0.0
var _clock := 0.0
var _lamp := OmniLight3D.new()
var _heat := ShaderMaterial.new()
var _size := 1.0
var _rng := RandomNumberGenerator.new()

func light(radius: float, seed_id: int):
	_size = radius
	_rng.seed = seed_id
	_clock = _rng.randf() * 15.0
	var mesh := MeshInstance3D.new()
	mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 46:
		var angle := float(i) * 2.4
		var r := sqrt(_rng.randf()) * .325
		var root := Vector3(cos(angle)*r, .076, sin(angle)*r)
		var sections := 10 if i < 11 else 1
		var data := Color(_rng.randf(),0,.122,.93-r)
		if i >= 11:
			data = Color(_rng.randf(),.5,_rng.randf(),1.)
			root.y = _rng.randf_range(.15,.58)
		if i >= 30:
			data.g = 1.
		st.set_color(data)
		for y in sections:
			for v in [Vector2(-1,0),Vector2(1,0),Vector2(-1,1),Vector2(-1,1),Vector2(1,0),Vector2(1,1)]:
				var point: Vector2 = v
				point.y = (point.y+y)/float(sections)
				st.set_uv(point)
				if data.g > .8:
					st.add_vertex(root + Vector3(v.x*.09,.018, (v.y-.5)*.11))
				else:
					st.add_vertex(root)
	mesh.mesh = st.commit()
	mesh.custom_aabb = AABB(Vector3(-1.,-.2,-1.),Vector3(3.,4.3,2.))
	mesh.scale = Vector3.ONE*radius
	_heat.shader = FIRE
	mesh.material_override = _heat
	add_child(mesh)
	_lamp.light_color = Color("#ff983e")
	_lamp.omni_range = 5.9*radius
	_lamp.omni_attenuation = 1.48
	_lamp.position.y = .82*radius
	add_child(_lamp)
	_smoke()

func _smoke():
	var motes := CPUParticles3D.new()
	var material := StandardMaterial3D.new()
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	material.vertex_color_use_as_albedo = true
	var fog := GradientTexture2D.new()
	fog.width = 64
	fog.height = 64
	fog.fill = GradientTexture2D.FILL_RADIAL
	fog.fill_from = Vector2(.5,.5)
	fog.fill_to = Vector2(.5,.02)
	fog.gradient = Gradient.new()
	fog.gradient.colors = PackedColorArray([Color(1,1,1,.52),Color(1,1,1,0)])
	material.albedo_texture = fog
	motes.mesh = QuadMesh.new()
	motes.mesh.material = material
	motes.amount = 30
	motes.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	motes.position.y = .57*_size
	motes.direction = Vector3(.35,1,.13)
	motes.spread = 16.
	motes.initial_velocity_min = .5
	motes.initial_velocity_max = .98
	motes.gravity = Vector3(.24,.14,.10)
	motes.lifetime = 4.
	motes.preprocess = 3.6
	motes.scale_amount_min = 1.1*_size
	motes.scale_amount_max = 2.6*_size
	var growth := Curve.new()
	growth.add_point(Vector2(0,.13))
	growth.add_point(Vector2(1,1))
	motes.scale_amount_curve = growth
	var fade := Gradient.new()
	fade.offsets = PackedFloat32Array([0.,.18,1.])
	fade.colors = PackedColorArray([Color(.25,.17,.10,0),Color(.49,.44,.39,.15),Color(.60,.52,.42,0)])
	motes.color_ramp = fade
	add_child(motes)

func _process(dt: float) -> void:
	_clock += dt
	_flash = maxf(0., _flash - dt*1.8)
	_heat.set_shader_parameter("gust", _flash)
	_lamp.light_energy = _size*(2.05 + sin(_clock*9.)*.23 + sin(_clock*12.4)*.22 + _flash*.95)
	_lamp.position.x = sin(_clock*6.7)*.11

func repel(body: CharacterBody3D, dt: float) -> bool:
	_cooldown = maxf(_cooldown - dt,0.)
	var delta := body.global_position - global_position
	if _cooldown > 0. or delta.y > _size*.79 or delta.y < -.55:
		return false
	delta.y = 0.
	if delta.length_squared() > pow(.48+.57*_size,2.): return false
	var outward := delta.normalized()
	if delta.is_zero_approx():
		outward = Vector3.FORWARD
	if body.velocity.dot(outward) > 0.15: return false
	body.velocity += outward * (5.9 - body.velocity.dot(outward))
	body.velocity.y = 1.5
	_flash = 1.
	_cooldown = 1.5
	return true
