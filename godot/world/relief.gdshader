shader_type spatial;
render_mode cull_disabled;
uniform sampler2D stone : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D wood : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform bool geology;
varying vec3 wp;
varying vec3 pigment;
varying vec3 normal_weights;
void vertex() {
	wp = (MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	pigment = OUTPUT_IS_SRGB ? sqrt(COLOR.rgb) : COLOR.rgb;
	vec3 n = abs(MODEL_NORMAL_MATRIX * NORMAL);
	n *= n;
	normal_weights = n / max(dot(n,vec3(1.)),.0001);
}
void fragment() {
	float metal = geology ? 0.0 : UV2.y;
	vec3 tint = pigment;
	if(geology) {
		vec3 p = wp*.29;
		vec3 grain = texture(stone,p.yz).rgb*normal_weights.x +
			texture(stone,p.zx).rgb*normal_weights.y +
			texture(stone,p.xy).rgb*normal_weights.z;
		tint *= mix(vec3(.47),grain * (OUTPUT_IS_SRGB ? 1.92 : 4.5),.68);
		tint *= vec3(.88,.80,.78) * mix(.55,1.0,smoothstep(.1,.8,wp.y));
		tint = mix(tint,tint*vec3(.79,.88,.68),clamp(UV2.x,.0,1.));
	} else {
		vec3 grain = texture(wood,UV*vec2(.45,1.24)).rgb;
		tint *= mix(vec3(.92),grain * (OUTPUT_IS_SRGB ? 2.32 : 6.3),.18 + .73*UV2.x);
	}
	ALBEDO = tint;
	ROUGHNESS = geology ? mix(.22,.85,smoothstep(.15,.77,wp.y)) : .84 - .52*metal;
	METALLIC = metal*.78;
	SPECULAR = .23;
}
