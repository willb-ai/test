shader_type spatial;
render_mode cull_disabled;

uniform sampler2D stone : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D flecks : filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 p;
varying vec3 n;
varying vec3 paint;
varying float foot;

void vertex(){
	p = VERTEX;
	n = NORMAL;
	paint = COLOR.rgb;
	foot = UV.x;
}
void fragment(){
	vec2 q = abs(n.y)>.67 ? p.xz : vec2(abs(n.z)>.66 ? p.x : p.z,p.y);
	vec3 grit = texture(stone,q*.32).rgb;
	vec4 age = texture(flecks,q*vec2(.22,.089)).rgba;
	vec4 clay = texture(flecks,q*vec2(.062,.18)).rgba;
	float bleed = smoothstep(.49,.72,.53*age.a+.47*clay.a);
	float cracks = 1.-smoothstep(.003,.053,age.b);
	vec3 hue = mix(paint,vec3(.68,.45,.31),bleed*.38);
	hue *= mix(vec3(1.),grit*(OUTPUT_IS_SRGB ? 2.37 : 5.4),.22);
	hue *= (.74+.26*smoothstep(.0,.64,foot))*(.79+.38*age.a-.11*cracks);
	vec3 basis = abs(n.y)>.67 ? vec3(1.,0.,0.) : normalize(cross(n,vec3(.0,1.,.0)));
	vec3 bump = basis*(age.r-.5) + cross(basis,n)*(age.g-.5);
	NORMAL = normalize(NORMAL+mat3(VIEW_MATRIX)*bump*.12);
	ALBEDO = OUTPUT_IS_SRGB ? hue : pow(hue,vec3(2.2));
	ROUGHNESS = .88;
	SPECULAR = .16;
}
