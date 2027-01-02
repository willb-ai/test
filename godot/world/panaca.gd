extends Node3D
## The royal households: painted textiles around the seated bundles,
## hammered masks and folded maize plants in the solar court.
var cloth: SurfaceTool
var gilt: SurfaceTool
const OCHRE := Color("e8a642")
const IVORY := Color("fdd69e")
const BLACK := Color("281b26")
const RED := Color("b7371b")

func reset():
	cloth=SurfaceTool.new()
	gilt=SurfaceTool.new()
	cloth.begin(Mesh.PRIMITIVE_TRIANGLES)
	gilt.begin(Mesh.PRIMITIVE_TRIANGLES)

func draw(st: SurfaceTool,c: Color,a: Vector3,b: Vector3,d: Vector3,e: Vector3):
	st.set_color(c)
	st.set_normal((d-a).cross(b-a).normalized())
	for p in [a,b,d,d,b,e]:st.add_vertex(p)

func shell(st: SurfaceTool,center: Vector3,s: Vector3,c: Color,steps := 12):
	for j in 7:
		var ring: Array[Vector3]=[]
		for i in steps+1:
			for k in 2:
				var a := TAU*i/steps
				var b := PI*((j+k)/7.-.5)
				ring.append(center+s*Vector3(sin(a)*cos(b),sin(b),cos(a)*cos(b)))
			var n := ring.size()
			if i>0:draw(st,c,ring[n-4],ring[n-3],ring[n-2],ring[n-1])

func batch(st: SurfaceTool,places: Array[Transform3D],metal: bool) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format=MultiMesh.TRANSFORM_3D
	mm.mesh=st.commit()
	mm.instance_count=places.size()
	for i in places.size():mm.set_instance_transform(i,places[i])
	var obj := MultiMeshInstance3D.new()
	obj.multimesh=mm
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	mat.roughness=.36 if metal else .88
	mat.metallic=.59 if metal else 0.
	mat.rim_enabled=metal
	mat.rim=.25
	mat.rim_tint=.93
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	obj.material_override=mat
	add_child(obj)
	return obj

func court():
	reset()
	# The cloth falls from the knees and narrows below the chin.
	var widths := [.53,.59,.57,.61,.58,.56,.49,.43,.36,.34,.29,.25,.2]
	for j in widths.size()-1:
		for i in 32:
			var strip: Array[Vector3]=[]
			for k in 2:
				var angle := TAU*(i+k)/32.
				for h in 2:
					var p: Vector3 = Vector3(sin(angle),0,cos(angle))*(widths[j+h]+.026*sin(angle*9.2))
					p.y=(j+h)*.128
					p.z-=p.y*.19
					strip.append(p)
			var dye := RED if j in [3,5,6,9] else BLACK
			if j in [2,7,10]:dye=OCHRE
			if j in [1,4,8] and i%2==0:dye=IVORY
			draw(cloth,dye,strip[0],strip[1],strip[2],strip[3])
	shell(gilt,Vector3(0,1.42,-.105),Vector3(.222,.282,.135),OCHRE,20)
	shell(gilt,Vector3(0,1.408,.04),Vector3(.032,.088,.038),IVORY,7)
	shell(cloth,Vector3(0,1.308,.026),Vector3(.064,.016,.012),BLACK,7)
	for side in [-1.,1.]:
		shell(gilt,Vector3(.243*side,1.36,-.076),Vector3(.085,.13,.062),OCHRE)
		shell(cloth,Vector3(.086*side,1.467,.019),Vector3(.061,.02,.016),BLACK)
		shell(gilt,Vector3(.086*side,1.507,.019),Vector3(.073,.016,.018),IVORY)
	shell(cloth,Vector3(0,1.68,-.154),Vector3(.282,.104,.25),RED)
	shell(gilt,Vector3(0,1.72,-.103),Vector3(.26,.046,.248),OCHRE)
	var places: Array[Transform3D]=[]
	for side in [-1.,1.]:
		for i in 6:
			var s := 1.+sin(i*3.6)*.083
			places.append(Transform3D(Basis(Vector3.UP,-PI*.5*side).scaled(Vector3.ONE*s),Vector3(side*9.72,.61,3.+6.2*i)))
	batch(gilt,places,true)
	batch(cloth,places,false)

func garden():
	reset()
	var places: Array[Transform3D]=[]
	# One hammered stem with alternating fluted leaves and a ripening ear.
	for i in 8:
		var a := i*TAU/8.
		var b := (i+1)*TAU/8.
		var x := Vector3(sin(a),0.,cos(a))
		var y := Vector3(sin(b),0.,cos(b))
		draw(gilt,OCHRE,x*.021,x*.011+Vector3.UP*1.6,y*.021,y*.011+Vector3.UP*1.6)
		var prev: Array[Vector3]=[]
		for j in 6:
			var t := float(j)/5.
			var origin := Vector3.UP*(.27+i*.142+(.72*t-.59*t*t))+x*t*(.49-.03*i)
			var across := x.cross(Vector3.UP)*(.011+.076*sin(t*PI))
			var now: Array[Vector3]=[origin-across,origin+Vector3.UP*.024,origin+across]
			if j>0:
				draw(gilt,OCHRE,prev[0],prev[1],now[0],now[1])
				draw(gilt,IVORY,prev[1],prev[2],now[1],now[2])
			prev=now
	shell(gilt,Vector3(.061,1.16,0),Vector3(.079,.171,.067),IVORY,8)
	for side in [-1.,1.]:
		for i in 3:
			for k in 5:
				for j in 5:
					var c := k*5.+j*3.56
					var s := .85+.14*sin(c)
					var pos := Vector3((3.23+.86*j)*side,.334,45.15+i*8.+1.09*k)
					places.append(Transform3D(Basis(Vector3.UP,c).scaled(Vector3.ONE*s),pos))
	return batch(gilt,places,true)
