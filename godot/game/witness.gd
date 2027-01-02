extends Node3D
## Six fans of curved pinions before nested, slowly counterturning wheels.
## Local +Z looks down the valley. Height and angle follow the skyline.
const Metal=preload("res://city/metal.gd")
var hoops: Array[Node3D]=[]
var fans: Array[Node3D]=[]
var age:=0.
func _ready():
	for i in 3:
		var hoop=Node3D.new()
		add_child(hoop)
		hoops.append(hoop)
		var r=9.4+i*1.9
		hoop.rotation=Vector3(0,.71*i,0.)
		var band=Metal.new()
		for k in 96:
			var a=TAU*k/96.
			var p=Vector3(-sin(a),cos(a),0.)*r
			band.part(hoop,p,Vector3(.068*r,.09,.10),"ffbc55",false,Vector3(0.,0.,a))
			if k%4==0:
				band.part(hoop,p,Vector3(.91,.42,.31),"ffe6ae",true,Vector3(0.,0.,a))
				band.part(hoop,p+Vector3.BACK*.10,Vector3(.33,.33,.17),"67341b",true)
		band.finish()
	for side in [-1.,1.]:
		for a in [-.99,-.22,.77]:
			var wing=MeshInstance3D.new()
			add_child(wing)
			var brush=SurfaceTool.new()
			brush.begin(Mesh.PRIMITIVE_TRIANGLES)
			for layer in 4:
				var count=19-layer*2
				for j in count:
					var u=j/float(count-1)
					var hue=Color("802b1f").lerp(Color("f2ac4f"),.22+.6*u)
					var angle=(u-.5)*.86
					var reach=(13.7-3.15*layer)*(1.-.4*pow(1.-u,2))
					for k in 8:
						for bank in [-1.,1.]:
							for v in [Vector2(0,0),Vector2(1,0),Vector2(0,1),Vector2(1,0),Vector2(1,1),Vector2(0,1)]:
								var t=(k+v.x)/8.
								var rim=v.y*bank
								var b=angle*t
								var shaft=1.+reach*t
								var arch=sin(PI*t)
								var x=shaft*cos(b)
								var y=shaft*sin(b)+1.9*arch+t*rim*(.62+.48*arch)*(1.-pow(t,9.))
								var z=(.62+.42*layer)*arch+.13*layer+.042*j-.13*absf(rim)
								var colour=hue.lerp(Color("fff1ba"),pow(t,4.)*.93)
								brush.set_color(colour.darkened(.45*(1.-t)+.17*absf(rim)))
								brush.add_vertex(Vector3(x*side,y,z))
			wing.mesh=brush.commit()
			var mat=StandardMaterial3D.new()
			mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			mat.cull_mode=BaseMaterial3D.CULL_DISABLED
			mat.vertex_color_use_as_albedo=true
			mat.vertex_color_is_srgb=true
			wing.material_override=mat
			wing.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			wing.rotation.z=a*side
			fans.append(wing)
	var halo=Metal.new()
	halo.sun_disc(self,Vector3(0,0,1.54),2.14)
	halo.part(self,Vector3(0,0,2.),Vector3(4.9,1.91,.52),"ffebae",true)
	halo.part(self,Vector3(0,0,2.25),Vector3.ONE*1.72,"a1471e",true)
	halo.part(self,Vector3(0,0,2.86),Vector3.ONE*.99,"260e1a",true)
	halo.part(self,Vector3(.24,.18,3.32),Vector3.ONE*.13,"fff3b8",true)
	halo.finish()

func _process(dt):
	age+=dt
	for i in hoops.size():
		hoops[i].rotation.z=age*(.051 if i%2==0 else -.073)
		hoops[i].rotation.y=sin(.1*age+i)*.65
		hoops[i].rotation.x=.68*sin(.092*age+i*2.)
	for i in fans.size():fans[i].rotation.y=.16*sin(age*.52+i%3)*(-1 if i<3 else 1)
