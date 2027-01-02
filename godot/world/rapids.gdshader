shader_type spatial;
uniform sampler2D eddies : source_color, repeat_enable, filter_linear_mipmap;
void fragment() {
	vec2 p = UV*vec2(12.,6.);
	float n = texture(eddies,p + vec2(.22*TIME,0.)).r;
	float m = texture(eddies,p*2.8 + vec2(.51*TIME,.04*TIME)).g;
	float foam = smoothstep(.6,1.22,n+m);
	ALBEDO = mix(vec3(.084,.32,.32),vec3(.81,.9,.94),foam);
	ROUGHNESS = .21;
	SPECULAR = .8;
}
