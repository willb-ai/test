shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, depth_prepass_alpha;
uniform sampler2D cloud : repeat_enable, filter_linear_mipmap;
uniform float reveal;
uniform float age;

void vertex() {
	// Tips trail their neighbours in a pressure wave down each fan.
	VERTEX.z += UV.x*UV.x*sin(2.*age - VERTEX.x*.48 + COLOR.r*1.74)*.28;
}

void fragment() {
	float rim = abs(UV.y);
	float vane = UV.x;
	float shaft = 1.-smoothstep(.015,.082+fwidth(UV.y),rim);
	float fiber = texture(cloud,vec2(vane-.12*rim,COLOR.r+rim*.038)).r;
	float density = mix(.38,.96,COLOR.r);
	vec3 red = vec3(.21,.055,.072)*(.75+fiber);
	vec3 gold = mix(vec3(.78,.25,.076),vec3(1.23,.94,.54),vane*vane);
	float sun = smoothstep(.28,1.,vane+.12*fiber);
	float polished = pow(1.-rim,1.3)*.48 + shaft*.36 + smoothstep(.8,1.,rim)*.12;
	vec3 col = mix(red,gold,sun*mix(.23,.93,density))*(.67+polished);
	col += gold*(.33*shaft+.11*fiber+.7*pow(vane,9.));
	ALBEDO = col*mix(.38,1.,reveal);
	ALPHA = smoothstep(.31,.87,reveal+.09*vane);
}
