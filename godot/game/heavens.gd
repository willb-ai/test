extends WorldEnvironment
const WEST = Vector3(-0.85,0,-0.49)
const MOODS = {
# Altitude, disc size, high sky, low sky, horizon, sunlight, ambient, haze, strength, cloud
"pacific":[.298,.032,"203952","649598","ffe6b2","fff0cb","a4bac5","98b7b7",1.97,.61],
"break":[.41,.026,"214768","699fb7","f8f0dc","ffefce","b4c0cc","afc6ce",2.14,.17],
"frost":[.33,.046,"203054","7c94bc","ffeaca","ffdfb4","adbbd5","9ba7c3",2.27,.30],
"sunset":[.18,.081,"422035","b64829","ffbf74","ffd19b","b3919b","d3724c",2.2,.05],
"dawn":[.13,.044,"28374f","b8634c","ffd192","ffd5a7","90a1ba","d6ae91",2.24,.20],
"day":[.63,.023,"134169","64a2b8","fce4bf","fff1cb","a3b6ce","bdcdd3",1.95,.01],
"gold":[.255,.055,"433852","df8951","ffe0a0","ffdea4","baa5af","d9ac85",2.45,.09],
"storm":[.24,.032,"0e1b34","485c63","efb572","fae1b7","9aacc2","799193",1.23,.88],
"night":[.32,.028,"070a19","162445","404b74","a4c7ff","536d9b","2b3750",.43,.12],
"mist":[.41,.032,"364459","98a6a6","f6e9d4","fff4d9","b1b1bf","c2c7c2",1.48,.85]
}
var sun := DirectionalLight3D.new()
var sky_mat := ShaderMaterial.new()
var current := ""
var wind := Vector3.ZERO

func _ready():
	environment = Environment.new()
	environment.background_mode = Environment.BG_SKY
	environment.sky = Sky.new()
	environment.sky.radiance_size = Sky.RADIANCE_SIZE_64
	environment.sky.process_mode = Sky.PROCESS_MODE_REALTIME
	sky_mat.shader = preload("res://art/firmament.gdshader")
	sky_mat.set_shader_parameter("range_art",preload("res://art/andes.webp"))
	sky_mat.set_shader_parameter("cloud",preload("res://art/cirrus.webp"))
	environment.sky.sky_material = sky_mat
	environment.tonemap_mode = Environment.TONE_MAPPER_ACES
	environment.tonemap_white = 5.0
	environment.tonemap_exposure = 1.06
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	environment.fog_enabled = true
	environment.fog_light_energy = 1.0
	environment.fog_sky_affect = .03
	environment.fog_sun_scatter = .09
	environment.fog_aerial_perspective = .08
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 63
	sun.directional_shadow_split_1 = .18
	sun.shadow_bias = .19
	sun.shadow_normal_bias = 1.68
	add_child(sun)
	set_mood("sunset")

func set_mood(key: String):
	if not MOODS.has(key): key="gold"
	current = key
	sky_mat.set_shader_parameter("sunset",{"sunset":1.0,"dawn":.69,"gold":.55}.get(key,0.0))
	var m:Array = MOODS[key]
	wind = (WEST + Vector3.UP * float(m[0])).normalized()
	sun.look_at(-wind)
	sun.light_color = Color(m[5])
	sun.light_energy = m[8]
	sky_mat.set_shader_parameter("sun",wind)
	sky_mat.set_shader_parameter("disc",m[1])
	sky_mat.set_shader_parameter("high",Color(m[2]))
	sky_mat.set_shader_parameter("belt",Color(m[3]))
	sky_mat.set_shader_parameter("horizon",Color(m[4]))
	sky_mat.set_shader_parameter("beam",Color(m[5]) * (.28 if key=="night" else 1.0))
	sky_mat.set_shader_parameter("moon",1.0 if key=="night" else 0.0)
	sky_mat.set_shader_parameter("overcast",m[9])
	environment.ambient_light_color = Color(m[6])
	environment.ambient_light_energy = .58 if key=="night" else .78
	environment.fog_light_color = Color(m[7])
	environment.fog_density = {"mist":.008,"storm":.005,"night":.005,"day":.0017,"pacific":.0037,"break":.0027}.get(key,.0028)
