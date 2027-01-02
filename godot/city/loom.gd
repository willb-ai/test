extends MultiMeshInstance3D
## Shared grid with 29 independent plaited tassels under the bottom selvage.
var posts:Array[Transform3D]=[]
var samples:Array[Color]=[]
var base:=0
var loom:=SurfaceTool.new()

func hang(t:Transform3D, indigo:=false):
	posts.append(t)
	samples.append(Color(1. if indigo else 0.,fposmod(t.origin.x*.267+t.origin.z*.61,TAU),0))

func _panel(x:float,y:float,w:float,h:float,n:int,m:int,tassel:bool):
	for j in m+1:
		for i in n+1:
			var u:=x+i*w/n
			var v:=y+j*h/m
			loom.set_uv(Vector2(u,v))
			loom.set_uv2(Vector2(float(tassel),0))
			loom.set_normal(Vector3.BACK)
			loom.add_vertex(Vector3((u-.5)*.96,-v*2.23,.022))
			if i==n or j==m:continue
			var o:=base+j*(n+1)+i
			for k in [0,1,n+1,n+1,1,n+2]:loom.add_index(o+k)
	base+=(n+1)*(m+1)

func assemble():
	loom.begin(Mesh.PRIMITIVE_TRIANGLES)
	_panel(0.,0.,1.,1.,32,19,false)
	for i in 29:
		_panel((i+.16)/29.,1.,.68/29.,.083+.014*sin(i*12.84),1,3,true)
	var batch:=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_custom_data=true
	batch.mesh=loom.commit()
	batch.instance_count=posts.size()
	for i in posts.size():
		batch.set_instance_transform(i,posts[i])
		batch.set_instance_custom_data(i,samples[i])
	multimesh=batch
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://city/loom.gdshader")
	mat.set_shader_parameter("weft",preload("res://city/linen_c.webp"))
	material_override=mat
	extra_cull_margin=2.7
	cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
