# Node packs little-endian buffers, this writes the Godot resource.
extends SceneTree

func _initialize() -> void:
	var input := FileAccess.open("/tmp/island.pack", FileAccess.READ)
	var result := Resource.new()
	for i in input.get_32():
		var model := input.get_pascal_string()
		var style := input.get_pascal_string()
		var count := input.get_32()
		var indices := input.get_32()
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		var vertices: PackedVector3Array
		var normals: PackedVector3Array
		var uv: PackedVector2Array
		var colors: PackedColorArray
		var aux: PackedVector2Array
		var points := input.get_buffer(count * 12).to_float32_array()
		var lines := input.get_buffer(count * 12).to_float32_array()
		var tex := input.get_buffer(count * 8).to_float32_array()
		var rgba := input.get_buffer(count * 16).to_float32_array()
		var wind := input.get_buffer(count * 8).to_float32_array()
		for j in count:
			vertices.push_back(Vector3(points[j*3],points[j*3+1],points[j*3+2]))
			normals.push_back(Vector3(lines[j*3],lines[j*3+1],lines[j*3+2]))
			uv.push_back(Vector2(tex[j*2],tex[j*2+1]))
			colors.push_back(Color(rgba[j*4],rgba[j*4+1],rgba[j*4+2],rgba[j*4+3]))
			aux.push_back(Vector2(wind[j*2],wind[j*2+1]))
		arrays[Mesh.ARRAY_VERTEX] = vertices
		arrays[Mesh.ARRAY_NORMAL] = normals
		arrays[Mesh.ARRAY_TEX_UV] = uv
		arrays[Mesh.ARRAY_COLOR] = colors
		arrays[Mesh.ARRAY_TEX_UV2] = aux
		arrays[Mesh.ARRAY_INDEX] = input.get_buffer(indices * 4).to_int32_array()
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		mesh.resource_name = model
		mesh.set_meta("style",style)
		result.set_meta(model,mesh)
		print(model," ",mesh.get_aabb())
	assert(input.get_position()==input.get_length())
	var error := ResourceSaver.save(result, "res://world/island_models.res", ResourceSaver.FLAG_COMPRESS)
	quit(error)
