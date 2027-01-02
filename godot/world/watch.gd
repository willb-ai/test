extends RefCounted
## Dusk advances with the watch rather than a cut to a new sky.
static func between(sky,from: String,to: String,t: float):
	var a: Array = sky.MOODS[from]
	var b: Array = sky.MOODS[to]
	t = smoothstep(0.,1.,t)
	var night := lerpf(float(from=="night"),float(to=="night"),t)
	sky.wind = (sky.WEST+Vector3.UP*lerpf(a[0],b[0],t)).normalized()
	sky.sun.look_at(-sky.wind)
	sky.sun.light_color = Color(a[5]).lerp(Color(b[5]),t)
	sky.sun.light_energy = lerpf(a[8],b[8],t)
	sky.sky_mat.set_shader_parameter("sun",sky.wind)
	sky.sky_mat.set_shader_parameter("disc",lerpf(a[1],b[1],t))
	for i in 3:
		sky.sky_mat.set_shader_parameter(["high","belt","horizon"][i],Color(a[2+i]).lerp(Color(b[2+i]),t))
	sky.sky_mat.set_shader_parameter("beam",sky.sun.light_color*(1.-night*.72))
	sky.sky_mat.set_shader_parameter("moon",night)
	sky.sky_mat.set_shader_parameter("overcast",lerpf(a[9],b[9],t))
	sky.environment.ambient_light_color = Color(a[6]).lerp(Color(b[6]),t)
	sky.environment.ambient_light_energy = .78-night*.2
	sky.environment.fog_light_color = Color(a[7]).lerp(Color(b[7]),t)
	sky.environment.fog_density = lerpf(.0023,.004,night)
