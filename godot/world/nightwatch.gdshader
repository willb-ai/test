shader_type spatial;
render_mode cull_disabled, blend_add, unshaded, shadows_disabled, fog_disabled, depth_draw_never;
uniform float ignition = 0.;
varying float intensity;
void vertex() {
	vec3 p = MODEL_MATRIX[3].xyz;
	float phase = p.x * 5.7 + p.z * 17.;
	float pulse = .88 + .14*sin(TIME*8.+phase)+.09*sin(TIME*12.7+p.x);
	float q = ignition - (sin(phase)+1.) * .11 - (p.z-150.)*.0043;
	intensity = smoothstep(.0,.19,q) * pulse;
	float size = clamp(.017*distance(CAMERA_POSITION_WORLD,p),1.,4.);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0],INV_VIEW_MATRIX[1],INV_VIEW_MATRIX[2],vec4(p,1.));
	VERTEX *= size;
	VERTEX.x += .18*sin(phase+TIME*2.0);
}
void fragment(){
	vec2 v = UV-.5;
	float r = length(v);
	float haze = max(0.,1.-r*2.);
	float core = 1.-smoothstep(.03,.117,length(v*vec2(1.,.73)));
	ALBEDO = vec3(1.,.41,.093)*haze*haze*.46+vec3(1.,.78,.36)*core*3.;
	ALPHA = intensity;
}
