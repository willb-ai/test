shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never;
uniform sampler2D air : filter_linear_mipmap,repeat_enable;
uniform vec3 tint : source_color = vec3(1.,.89,.67);
uniform float density = .64;

varying float salt;
void vertex(){
	salt = MODEL_MATRIX[3].x*.153+MODEL_MATRIX[3].z*.04;
}
void fragment(){
	float height = 1.-UV.y;
	float phase = TIME*.066 + salt;
	vec2 uv = UV - vec2(.18*height,0.);
	float n = texture(air,uv*vec2(.48,.55)+vec2(-phase*.46,phase)).a;
	float b = texture(air,uv*vec2(.87,.65)+vec2(phase*.29,phase*.83)).a;
	float d = abs(uv.x-.43+.095*n);
	float width = mix(.07,.24,height);
	float fog = 1.-smoothstep(width*.13,width+.095,d);
	fog *= smoothstep(.0,.17,height)*(1.-smoothstep(.21,1.,height));
	fog *= smoothstep(.29,.76,n*.56+b*.44);
	ALBEDO = tint;
	ALPHA = density*fog;
}
