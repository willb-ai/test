extends RefCounted
## Court and travelling dress. All contours are measured on the bind pose
## and then localised at attachment so face animation stays independent.

const GOLD = Color("ce9438")
const LIGHT = Color("fbc464")
const SEA = Color("19636a")
const BLUE = Color("113552")
const RED = Color("9a1424")
const WINE = Color("661026")
const BONE = Color("fff2cc")
var pen := SurfaceTool.new()

func dress(rig: Skeleton3D, role: String, material: Material):
	pen.begin(Mesh.PRIMITIVE_TRIANGLES)
	if role == "manco":
		royal()
	else:
		traveller()
	mount(rig,"head",material)
	if role == "manco":
		pen.begin(Mesh.PRIMITIVE_TRIANGLES)
		# Two strings of hammered gold and stone arch up to the nape.
		for row in 2:
			for i in range(-12,13):
				var t := i/12.
				var p := Vector3(.111*t,1.304+.019*row+.101*t*t,.142-.009*row-.099*t*t)
				stone(p,Vector3(.008,.011,.008),SEA if (i+row)%3==0 else GOLD)
		stone(Vector3(0,1.287,.157),Vector3(.032,.034,.01),GOLD)
		stone(Vector3(0,1.287,.166),Vector3(.017,.019,.005),SEA)
		mount(rig,"chest",material)

func mount(rig: Skeleton3D, joint: String, mat: Material):
	var anchor := BoneAttachment3D.new()
	rig.add_child(anchor)
	anchor.bone_name = joint
	var mesh := MeshInstance3D.new()
	mesh.mesh = pen.commit()
	mesh.material_override = mat
	anchor.add_child(mesh)
	mesh.transform = rig.get_bone_global_rest(rig.find_bone(joint)).affine_inverse()

func point(p: Vector3, n: Vector3, color: Color):
	pen.set_normal(n.normalized())
	pen.set_uv(Vector2(p.x+p.z*.5,p.y)*4.)
	pen.set_color(color.srgb_to_linear())
	pen.add_vertex(p)

func band(a: Vector3,b: Vector3,c: Vector3,d: Vector3,dye: Color):
	var n := (b-a).cross(d-a)
	point(a,n,dye)
	point(d,n,dye)
	point(b,n,dye)
	point(d,n,dye)
	point(c,n,dye)
	point(b,n,dye)

func stone(p: Vector3,size: Vector3,dye: Color):
	for i in 12:
		for j in 6:
			for pair in [Vector2(0,0),Vector2(0,1),Vector2(1,0),Vector2(0,1),Vector2(1,1),Vector2(1,0)]:
				var a: float = (i+pair.x)*TAU/12.
				var b: float = (j+pair.y-3)*PI/6.
				var n := Vector3(sin(a)*cos(b),sin(b),cos(a)*cos(b))
				point(p+size*n,n/size,dye)

func rim(a: float,y: float,r: float) -> Vector3:
	var radius := r*(1.+.009*cos(12*a+14*y)+.012*sin(5*a-13*y))
	return Vector3(sin(a)*radius*.845,y+r*(.012*cos(3*a)+.014*sin(4*a)),cos(a)*radius)

func weave(y: float,h: float,r: float,s: float,color: Color,pattern:=false):
	for i in 64:
		var a := i*TAU/64.
		var b := (i+1)*TAU/64.
		var step := .003 if pattern and i%2==0 else 0.
		band(rim(a,y+step,r),rim(b,y-step,r),rim(b,h-step,s),rim(a,h+step,s),
			GOLD if pattern and i%4<2 else color)

func traveller():
	weave(1.622,1.639,.134,.14,BLUE)
	weave(1.639,1.657,.14,.138,SEA)
	weave(1.657,1.662,.138,.138,BONE)
	weave(1.662,1.704,.138,.124,BLUE)
	weave(1.673,1.690,.14,.134,SEA,true)
	weave(1.704,1.714,.124,.122,SEA)
	weave(1.714,1.756,.122,.10,BLUE)
	weave(1.756,1.777,.10,.0,SEA)
	for side in [-1.,1.]:
		for i in 6:
			var a: float = side*(1.25+i*.115)
			var b: float = a+side*.115
			band(rim(a,1.646,.133),rim(b,1.646,.133),rim(b,1.49,.149),rim(a,1.49,.149),SEA if i%3==0 else BLUE)
			stone(rim(a,1.49,.149),Vector3(.007,.009,.007),BONE)

func royal():
	weave(1.628,1.644,.134,.14,WINE)
	weave(1.644,1.668,.14,.135,RED)
	weave(1.668,1.679,.135,.134,GOLD)
	weave(1.679,1.697,.134,.127,WINE,true)
	weave(1.697,1.726,.127,.102,RED)
	weave(1.726,1.746,.102,.078,WINE)
	weave(1.746,1.76,.078,.0,GOLD)
	for i in range(-10,11):
		var a := i*.071
		var b := a+.066
		var y := 1.614+.009*absf(a)
		band(rim(a,y,.144),rim(b,y,.144),rim(b,1.662,.142),rim(a,1.662,.142),RED if i%3 else WINE)
		stone(rim(a,1.649,.143),Vector3(.004,.004,.004),GOLD)
	for side in [-1.,1.]:
		var ear := Vector3(.093*side,1.529,.033)
		stone(ear,Vector3(.025,.032,.016),GOLD)
		stone(ear+Vector3(0,0,.014),Vector3(.013,.018,.008),LIGHT)
		for j in 16:
			var t := j/16.
			var u := (j+1)/16.
			var a := Vector3(side*.066*t*t,1.679+.159*t,.129-.119*t*t)
			var b := Vector3(side*.066*u*u,1.679+.159*u,.129-.119*u*u)
			for signum in [-1.,1.]:
				var l := a+Vector3(.021*signum*sin(PI*t),-.008,-.01)
				var r := b+Vector3(.021*signum*sin(PI*u),-.008,-.01)
				band(a,l,r,b,BLUE if j==12 else (BONE if signum==1. else Color("d9c695")))
	stone(Vector3(0,1.685,.134),Vector3(.028,.028,.009),GOLD)
	stone(Vector3(0,1.685,.141),Vector3(.015,.015,.006),SEA)
