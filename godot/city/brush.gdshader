shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform sampler2D pigment : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D relief : hint_normal,filter_linear_mipmap,repeat_enable;
uniform vec3 tint : source_color = vec3(1.);
uniform float repeats = .28;
uniform float metal = 0.;
uniform float depth = .37;
uniform bool fibers = false;
varying vec2 plane;
varying float shade;

void vertex() {
	vec3 world = (MODEL_MATRIX * vec4(VERTEX,1.)).xyz;
	vec3 na = abs((MODEL_NORMAL_MATRIX * NORMAL));
	plane = (na.x > max(na.y,na.z) ? world.zy : (na.y > na.z ? world.xz : world.xy)) * repeats;
	if (fibers) plane = UV * vec2(max(1.,length(MODEL_MATRIX[0].xyz)*.42),1.5);
	shade = mix(.65,1.,smoothstep(-.54,.2,VERTEX.y));
}

void fragment(){
	// Retain the fitted masonry at a distance. Break the hard edges of
	// the stone with flecks of ochre on the light-facing planes.
	vec3 base = texture(pigment,plane).rgb;
	float brush = texture(pigment,plane*vec2(2.45,6.8)+.35).g;
	vec3 paint = tint * (base*.84 + .082) * (.91 + .23*brush);
	ALBEDO = mix(paint, tint * (.68+base*.42),metal) * shade;
	ROUGHNESS = mix(.92,.36,metal);
	METALLIC = metal*.63;
	RIM = .11+metal*.13;
	RIM_TINT = .83;
	NORMAL_MAP = texture(relief,plane).rgb;
	NORMAL_MAP_DEPTH = depth;
}
