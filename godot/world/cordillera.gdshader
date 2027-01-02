shader_type spatial;
render_mode diffuse_burley, specular_disabled;
uniform sampler2D rock : source_color, repeat_enable, filter_linear_mipmap;
uniform float frost_line = 500.;
varying vec3 point;
varying vec3 slope;
void vertex(){
	point = VERTEX;
	slope = NORMAL;
}
void fragment(){
	// Broken bedding, two scales of gullies, snow held only on ledges.
	vec2 q=vec2(point.x+.69*point.z, point.y+.12*point.x);
	vec3 bed=texture(rock,q*vec2(.014,.021)).rgb;
	vec3 seam=texture(rock,vec2(point.z-.38*point.x,point.y)*vec2(.047,.024)+.026*bed.rg).rgb;
	float ridge=dot(bed+seam,vec3(.18,.24,.08));
	float ledge=smoothstep(.31,.92,slope.y+ridge*.5);
	float cap=smoothstep(frost_line-15.,frost_line+24.,point.y+ridge*39.+ledge*17.);
	vec3 basalt=mix(vec3(.18,.16,.19),vec3(.39,.31,.29),ledge*.62+ridge*.45);
	vec3 snow=vec3(.51,.56,.65)*(.62+.4*ledge);
	vec3 pigment=mix(basalt*(.53+.86*ridge),snow,cap*(.22+.78*ledge));
	ALBEDO=OUTPUT_IS_SRGB?pigment:pow(pigment,vec3(2.2));
	ROUGHNESS=.98;
}
