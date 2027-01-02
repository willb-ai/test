shader_type spatial;
render_mode cull_disabled, diffuse_lambert_wrap;
uniform sampler2D atlas : source_color, filter_linear_mipmap, repeat_disable;
varying float variance;
varying vec3 pigment;

void vertex() {
	vec3 wp = (MODEL_MATRIX * vec4(VERTEX,1.)).xyz;
	float phase = wp.x*.18 + wp.z*.32 - TIME*1.75;
	float wind = .60*sin(phase) + .37*sin(phase*.45 + wp.y*.35 - TIME*.83);
	float leaf = sin(TIME*4.0 - wp.z*1.8 + wp.x*2.5 + wp.y);
	vec3 bend = vec3(1.,-.15,.66) * UV2.x * wind + vec3(.42,.3,.55) * UV2.y * leaf;
	VERTEX += transpose(mat3(MODEL_MATRIX))*bend;
	variance = 1.0 + COLOR.a * sin(MODEL_MATRIX[3].x*5.07 + MODEL_MATRIX[3].z*3.11)*.11;
	pigment = OUTPUT_IS_SRGB ? sqrt(COLOR.rgb) : COLOR.rgb;
}

void fragment() {
	vec4 tile = texture(atlas, UV, -.35);
	ALBEDO = tile.rgb * pigment * variance * .78;
	ALPHA = tile.a;
	ALPHA_SCISSOR_THRESHOLD = .34;
	ROUGHNESS = .92;
	SPECULAR = .18;
	// Light leaks through the thin fibres. The underside still reads in silhouette.
	BACKLIGHT = ALBEDO * vec3(.28,.27,.16);
}
