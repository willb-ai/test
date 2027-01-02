extends "res://world/land.gd"
## Battered walls, weathered pigment and carved recesses. The entire
## settlement is a single mesh. Only physical walls get collision shapes.
const PLASTER := preload("res://sea/plaster.gdshader")
const CLAY := Color("be8556")
const IRON := Color("a33620")
const OCHRE := Color("edb348")
const SHELL := Color("ecd6a0")
const ASH := Color("553932")
const SUNK := Color("653932")
var clay := SurfaceTool.new()

func foundations(seed_id: int):
	begin_land(seed_id)
	clay.begin(Mesh.PRIMITIVE_TRIANGLES)

func finish():
	var m := ShaderMaterial.new()
	m.shader = PLASTER
	m.set_shader_parameter("stone",ROCK)
	m.set_shader_parameter("flecks",preload("res://sea/wash.png"))
	var structure := MeshInstance3D.new()
	structure.mesh = clay.commit()
	structure.material_override = m
	add_child(structure)
	vegetation()

func beach_material():
	var beach := ShaderMaterial.new()
	beach.shader = preload("res://world/beach.gdshader")
	beach.set_shader_parameter("sand",preload("res://world/tex/sand_c.webp"))
	beach.set_shader_parameter("damp",preload("res://world/tex/sand_wet_c.webp"))
	beach.set_shader_parameter("ripples",preload("res://world/tex/sand_n.jpg"))
	beach.set_shader_parameter("cliff",preload("res://world/tex/cliff_c.webp"))
	beach.set_shader_parameter("grass",preload("res://world/tex/grass_dry_c.webp"))
	beach.set_shader_parameter("leaf_litter",preload("res://world/tex/jungle_floor_c.webp"))
	beach.set_shader_parameter("pebbles",preload("res://world/tex/pebbles_c.webp"))
	return beach

func panel(a: Vector3,b: Vector3,c: Vector3,d: Vector3,color: Color,base := -20.):
	var n := (c-a).cross(b-a).normalized()
	clay.set_normal(n)
	clay.set_color(color)
	for v in [a,b,c,a,c,d]:
		clay.set_uv(Vector2(v.y-base,0))
		clay.add_vertex(v)

func brick(p: Vector3,w: float,h: float,d: float,color: Color,taper := 0.0, foot := -20.):
	var lb := p+Vector3(-w*.5,0.,d*.5)
	var rb := p+Vector3(w*.5,0.,d*.5)
	var lt := p+Vector3(-w*.5+taper,h,d*.5)
	var rt := p+Vector3(w*.5-taper,h,d*.5)
	var k := Vector3.FORWARD*d
	panel(lb,lt,rt,rb,color,foot)
	panel(lt,lt+k,rt+k,rt,color,foot)
	panel(rb,rt,rt+k,rb+k,color,foot)
	panel(lb+k,lt+k,lt,lb,color,foot)
	panel(rb+k,rt+k,lt+k,lb+k,color,foot)
	panel(lb,rb,rb+k,lb+k,color,foot)

func wall(x: float,z: float,w: float,h: float,d: float,tint: Color,ornament := false):
	var y := ground(x,z)
	var foundation := Vector3(x,y-.85,z)
	var tone := tint.darkened(rand(.0,.1))
	brick(foundation,w,h+.85,d,tone,minf(.19,w*.06),y)
	block(foundation,Vector3(w-.09,h+.85,d))
	if not ornament:
		return
	var lintel := Vector3(x,y+h,z)
	brick(lintel-Vector3.UP*.59,w-.24,.49,d+.04,IRON)
	brick(lintel-Vector3.UP*.45,w-.21,.055,d+.055,SHELL)
	brick(lintel-Vector3.UP*.08,w-.28,.14,d+.105,OCHRE)
	var count := int((w-.8)/1.5)
	for i in count:
		var center := Vector3(x+(float(i)-float(count-1)*.5)*1.5,y+h-1.88,z+d*.5)
		brick(center,.86,1.07,.19,OCHRE,.13)
		brick(center+Vector3(0,.09,.09),.64,.88,.035,SUNK,.12)
		brick(center+Vector3(0,.09,.10),.60,.74,.041,ASH,.115)

func vapour(p: Vector3,w: float,h: float,tint: Color,density: float):
	var smoke := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(w,h)
	smoke.mesh = quad
	smoke.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var shader := ShaderMaterial.new()
	shader.shader = preload("res://sea/vapour.gdshader")
	shader.set_shader_parameter("air",preload("res://sea/wash.png"))
	shader.set_shader_parameter("tint",tint)
	shader.set_shader_parameter("density",density)
	smoke.material_override = shader
	add_child(smoke)
	smoke.position = p+Vector3.UP*(h*.47)
	smoke.rotation.y = rand(-.51,.51)
