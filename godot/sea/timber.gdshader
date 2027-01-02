shader_type spatial;
render_mode cull_disabled,diffuse_burley;

uniform sampler2D grain : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D salt : filter_linear_mipmap_anisotropic, repeat_enable;
uniform bool scanned;
uniform bool hull;
uniform bool gilded;
uniform bool lamp;
varying vec3 local_p;
varying vec3 tint;
varying float wet;

void vertex() {
	local_p = VERTEX;
	tint = OUTPUT_IS_SRGB ? sqrt(COLOR.rgb) : COLOR.rgb;
	wet = 1.-smoothstep(-.07,.34,(MODEL_MATRIX*vec4(VERTEX,1.)).y);
}

void fragment() {
	vec2 uv = vec2(local_p.z+.27*local_p.x,local_p.y+.13*local_p.x);
	vec4 wood = texture(salt,uv*vec2(.13,1.04));
	vec4 patina = texture(salt,uv*vec2(.037,.15));
	vec3 stain = scanned ? texture(grain,UV).rgb : vec3(1.);
	vec3 c = tint*stain;
	c *= 1.-.34*smoothstep(.26,.56,c.r-c.g);
	if(hull) c *= vec3(1.29,.94,.72);
	float weather = .84+.09*wood.a+.19*patina.a;
	float grit = smoothstep(.56,.77,.47*wood.a+.53*patina.a);
	c *= weather*(1.-.22*wet);
	c = mix(c,c*vec3(1.27,1.19,.98),grit*.51);
	// Narrow late light on chine, spar, carved trim and copper nail.
	float edge = pow(1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.),5.);
	ALBEDO = c*vec3(.94,.86,.84);
	ROUGHNESS = mix(gilded ? .32 : .83,.31,wet);
	METALLIC = gilded ? .66 : .0;
	SPECULAR = .27+wet*.18;
	EMISSION = lamp ? vec3(1.,.43,.11) : c*(vec3(.32,.17,.085)*edge+vec3(.06,.084,.14)*wet);
}
