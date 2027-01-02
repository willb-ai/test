shader_type spatial;
render_mode cull_disabled;
uniform sampler2D oak: source_color,repeat_enable,filter_linear_mipmap;
void fragment(){
	vec3 grain=texture(oak,UV*vec2(.18,.74)).rgb;
	float metal=step(.7,UV2.x);
	vec3 brass=vec3(.83,.52,.18)+vec3(.09,.12,.09)*sin(UV.y*650.);
	ALBEDO=mix(grain*mix(vec3(.9,.66,.41),vec3(.23,.18,.18),step(.1,UV2.x)),brass,metal);
	METALLIC=.76*metal;
	ROUGHNESS=mix(.72,.265,metal);
}
