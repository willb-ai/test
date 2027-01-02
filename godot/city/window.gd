extends Node3D
## The captive room opens onto a continuous landscape behind all three
## windows. Each mountain occupies a different depth in the side-on view.
const SKY = preload("res://city/valley.gdshader")
const WRAP = preload("res://city/weft.gdshader")
const MOTES = preload("res://city/motes.gdshader")
const METAL = preload("res://city/metal.gd")

func _ready():
	_sheet(Vector3(-6.1,14.6,-52.),Vector2(84.,46.),0.)
	_sheet(Vector3(0.,3.32,-29.),Vector2(61.,12.4),1.)
	_sheet(Vector3(0.,1.62,-14.),Vector2(42.,6.9),2.)
	var frame := METAL.new()
	for x in [-9.,-3.,3.,9.]:
		_hang(frame,x,-4.27,5.21,1.45,3.41)
	for x in [-7.3,7.3]:
		_hang(frame,x,6.07,5.6,1.26,4.28)
		_hang(frame,x*.78,3.44,5.7,1.25,2.66)
		frame.part(self,Vector3(x*.85,5.71,3.44),Vector3(2.5,.14,.16),"713725")
	# The marked doorway is the one surface that must remain undecorated.
	# An inset border keeps the red measure clear of the other metalwork.
	for sign_x in [-1.,1.]:
		var x: float = 3.+sign_x*1.22
		frame.part(self,Vector3(x,1.67,-.94),Vector3(.074,3.29,.069),"c99752")
		for j in 9:
			frame.part(self,Vector3(x,.26+j*.37,-.902),Vector3(.094,.094,.029),"d7a937",false,Vector3(0,0,.7854))
	frame.part(self,Vector3(3,3.2,-.94),Vector3(2.47,.092,.078),"d7a937")
	frame.finish()
	_dust()
	# The light nearest the captive is reflected off the gilded wall.
	var reflection := OmniLight3D.new()
	add_child(reflection)
	reflection.position = Vector3(1.5,2.15,1.22)
	reflection.light_color = Color("ffcb8e")
	reflection.light_energy = 1.45
	reflection.omni_range = 5.2
	var shafts := ShaderMaterial.new()
	shafts.shader = preload("res://city/sunbeam.gdshader")
	shafts.set_shader_parameter("grain",preload("res://art/cirrus.webp"))
	for x in [-6.,0.,6.]:
		var beam := MeshInstance3D.new()
		add_child(beam)
		var veil := QuadMesh.new()
		veil.size = Vector2(2.92,3.07)
		beam.mesh = veil
		beam.material_override = shafts
		beam.extra_cull_margin = 4.5
		beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		beam.position = Vector3(x+1.16,1.59,-.45)

func _sheet(p: Vector3,size: Vector2,layer: float):
	var mat := ShaderMaterial.new()
	mat.shader = SKY
	mat.set_shader_parameter("sierra",preload("res://art/andes.webp"))
	mat.set_shader_parameter("sky_noise",preload("res://art/cirrus.webp"))
	mat.set_shader_parameter("layer",layer)
	var wall := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = size
	wall.mesh = quad
	wall.position = p
	wall.material_override = mat
	wall.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(wall)

func _hang(frame: RefCounted,x: float,z: float,y: float,w: float,h: float):
	var panel := MeshInstance3D.new()
	var textile := QuadMesh.new()
	textile.size = Vector2(w,h)
	textile.subdivide_width = 44
	textile.subdivide_depth = 12
	panel.mesh = textile
	panel.position = Vector3(x,y-.5*h,z)
	var mat := ShaderMaterial.new()
	mat.shader = WRAP
	mat.set_shader_parameter("linen",preload("res://city/linen_c.webp"))
	mat.set_shader_parameter("shift",x*.5)
	panel.material_override = mat
	add_child(panel)
	frame.part(self,Vector3(x,y,z),Vector3(w+.47,.075,.096),"713725")
	for s in [-1.,1.]:
		frame.part(self,Vector3(x+s*(.5*w+.23),y,z),Vector3(.143,.156,.154),"deb16e",true)
	for j in 38:
		var u := (j+.5)/38.
		var l := .134+.025*sin(j*3.4)
		var end := Vector3(x+w*(u-.5),y-h-.043,z+.053*sin(u*22.+.5*x))
		frame.part(self,end,Vector3(.024,l+.05,.021),"d7a937" if j%6==0 else "941723")

func _dust():
	var pieces := MultiMesh.new()
	pieces.transform_format = MultiMesh.TRANSFORM_3D
	var card := QuadMesh.new()
	var pollen := ShaderMaterial.new()
	pollen.shader = MOTES
	card.material = pollen
	pieces.mesh = card
	pieces.instance_count = 330
	var rand := RandomNumberGenerator.new()
	rand.seed = 153304
	for i in pieces.instance_count:
		var d := rand.randf_range(.14,8.22)
		var y := rand.randf_range(1.44,5.63) - .42*d
		var origin := Vector3((i%3-1)*6.+rand.randf_range(-1.24,1.24)+d*.32, maxf(.1,y), -5.+d)
		var size := rand.randf_range(.012,.043)
		pieces.set_instance_transform(i,Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*size),origin))
	var light := MultiMeshInstance3D.new()
	light.multimesh = pieces
	light.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(light)
