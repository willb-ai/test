shader_type spatial;
render_mode unshaded,cull_disabled;
uniform sampler2D turbulence : filter_linear_mipmap,repeat_enable;
uniform vec3 rider;

varying vec3 at;
void vertex(){
	at = (MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	VERTEX.y += .021*sin(at.x*.65-TIME*3.2+at.z*.47);
	VERTEX.y += .013*cos(at.x*.35-TIME*2.8+at.z*2.31);
}
void fragment(){
	vec2 uv = at.xz;
	vec4 a = texture(turbulence,uv*vec2(.092,.23)-vec2(TIME*.126,.0));
	vec4 b = texture(turbulence,uv*vec2(.05,.133)-vec2(TIME*.048,.0));
	vec3 n = normalize(vec3((a.r-.5)*.31,1.,(b.g-.5)*.37+(a.g-.5)*.22));
	vec3 v = normalize(CAMERA_POSITION_WORLD-at);
	float f = pow(1.-clamp(dot(v,n),0.,1.),3.);
	float glint = max(0.,dot(reflect(-v,n),normalize(vec3(-.24,.147,-.96))));
	float d = length(uv-rider.xz-vec2(.0,1.));
	float wave = .5-.5*cos(d*9.-TIME*8.);
	float foam = smoothstep(.49,.68,wave*a.a)*(1.-smoothstep(.35,3.,d))*rider.y;
	float open = smoothstep(42.,55.,at.z);
	float shoal = (1.-smoothstep(1.33,2.89,abs(at.x+4.27)))*open;
	vec3 base = mix(vec3(.12,.39,.37),vec3(.06,.21,.26),open);
	base = mix(base,vec3(.56,.64,.55),shoal);
	base = mix(base,vec3(.88,.64,.45),f);
	float curl = 1.-smoothstep(.33,1.14,abs(length(at.xz-vec2(.0,68.))-1.5)+b.a*.46);
	base += vec3(.59,.61,.49)*curl*(.47+.61*a.a);
	base += vec3(1.,.81,.65)*(pow(glint,50.)*.34+pow(glint,400.)*1.1);
	base += vec3(.41,.59,.49)*foam;
	ALBEDO = OUTPUT_IS_SRGB ? base : pow(base,vec3(2.2));
	ALPHA = min(.99,.62+.38*f+foam+.4*pow(glint,55.)-.34*shoal);
}
