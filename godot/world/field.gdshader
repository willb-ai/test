shader_type spatial;
render_mode cull_disabled, diffuse_burley;
varying vec3 tint;
void vertex(){
	vec3 w = (MODEL_MATRIX * vec4(VERTEX,1.)).xyz;
	float pulse = sin(dot(w.xz,vec2(.37,.64))-TIME*1.46) +
		.32*sin(dot(w.zx,vec2(2.7,1.4))-TIME*3.8+VERTEX.x*3.);
	float h = UV.y;
	vec3 wind = vec3(.056,-.013,.034)*h*h*pulse;
	VERTEX += transpose(mat3(MODEL_MATRIX))*wind;
	float phase = sin(dot(MODEL_MATRIX[3].xz,vec2(4.58,1.03)));
	tint = mix(vec3(.175,.118,.08),mix(vec3(.48,.35,.16),vec3(.74,.63,.37),.5+.5*phase),h);
	tint *= .94 + UV.x*.23;
	tint = OUTPUT_IS_SRGB ? tint : pow(tint,vec3(2.2));
}
void fragment(){
	ALBEDO = tint;
	BACKLIGHT = tint*vec3(.33,.26,.09);
	ROUGHNESS = .93;
	SPECULAR = .08;
}
