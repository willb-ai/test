shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled;
uniform sampler2D cloud:repeat_enable,filter_linear_mipmap;
varying float phase;
void vertex() {
	vec3 p=MODEL_MATRIX[3].xyz;
	phase=fract(sin(float(INSTANCE_ID)*31.19)*87.23);
	float s=length(MODEL_MATRIX[0].xyz);
	MODELVIEW_MATRIX=VIEW_MATRIX*mat4(INV_VIEW_MATRIX[0]*s, INV_VIEW_MATRIX[1]*s, INV_VIEW_MATRIX[2]*s, vec4(p,1.));
}
void fragment(){
	vec2 p=UV-.5;
	vec3 mist=texture(cloud,UV*.46+vec2(phase+TIME*.022,-.037*TIME)).rgb;
	float form=length(p)+.24*(mist.g-.5);
	float body=1.-smoothstep(.07,.38,form);
	float curl=texture(cloud,p*.98+mist.rb*.14+phase).r;
	float light=smoothstep(.32,.69,mix(mist.r,curl,.4)-.31*p.y);
	ALBEDO=mix(vec3(.29,.29,.34),vec3(.94,.88,.76),light)*COLOR.rgb;
	ALPHA=body*COLOR.a*(.3+.6*curl);
}
