shader_type spatial;
render_mode cull_disabled;

uniform vec3 tint : source_color;
uniform sampler2D atlas : source_color, filter_linear_mipmap, repeat_enable;
uniform float bullion;
uniform float weave;
uniform float glimmer;

// Broken highlights on beaten gold, picked threads on crimson tapestry.
// The repeating stepped motif is pinned to the object, including moving litters.
void fragment() {
	vec3 c = texture(atlas,UV * vec2(1.54,1.)).rgb;
	float edge = min(min(UV.x,1.-UV.x),min(UV.y,1.-UV.y));
	vec3 base = tint * (.44 + .72*dot(c,vec3(.47,.39,.14)));
	vec2 p = abs(fract(UV*vec2(5.,4.))-.5);
	float stripe = step(.32,max(p.x,p.y)) * (1.-step(.425,max(p.x,p.y)));
	float motif = step(.26,floor(7.*p.x)/7.+p.y) * (1.-step(.325,floor(7.*p.x)/7.+p.y));
	float brocade = (stripe*.55+motif)*.22 + .35*step(edge,.022);
	float bevel = smoothstep(.0,.028,edge);
	float grazed = pow(1.-clamp(dot(NORMAL,VIEW),.0,1.),3.);
	ALBEDO = mix(base,vec3(.6,.32,.07),weave*brocade) * (.77+.23*bevel);
	METALLIC = .04 + bullion*.62;
	ROUGHNESS = mix(.86,.24+.23*c.g,bullion);
	EMISSION = tint*(glimmer + bullion*(.026+grazed*.19+.064*(1.-bevel)));
}
