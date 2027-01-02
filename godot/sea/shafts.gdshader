shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, blend_add, fog_disabled;

uniform sampler2D air : repeat_enable, filter_linear_mipmap;
uniform float phase;
uniform float strength;

void fragment() {
	// A bank of cloud throws long cool light onto the strait. The edges
	// change slowly while the undersides stay fixed to the ocean.
	float y = UV.y;
	float x = (UV.x-.5)*(.72+.67*(1.-y))+.5;
	float t = TIME*.0063+phase;
	float broad = texture(air,vec2(x*.54+t,.32+phase)).a;
	float fine = texture(air,vec2(x*1.63-t,.66+phase)).a;
	float shafts = smoothstep(.48,.69,.77*broad+.23*fine);
	float borders = smoothstep(.02,.29,UV.x)*(1.-smoothstep(.62,.97,UV.x));
	float altitude = smoothstep(.0,.31,y)*(1.-smoothstep(.76,1.,y));
	float haze = shafts*altitude*borders*smoothstep(15.,85.,-VERTEX.z);
	ALBEDO = vec3(.82,.94,1.);
	ALPHA = clamp(strength*haze*.78,.0,.28);
}
