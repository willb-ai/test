shader_type spatial;
render_mode blend_add, cull_disabled, unshaded, depth_draw_never, fog_disabled;

varying float shine;
void vertex() {
	float seed = float(INSTANCE_ID)*1.738;
	float t = TIME*.54+seed;
	vec3 drift = vec3(sin(t)*.16,cos(t*.41+seed)*.23,.04*sin(2.*t));
	VERTEX += drift;
	shine = pow(.5+.5*sin(t*1.24),2.);
}
void fragment() {
	float fade = 1.-smoothstep(.07,.48,length(UV-.5));
	ALBEDO = vec3(1.13,.71,.29);
	ALPHA = fade*shine*.68;
}
