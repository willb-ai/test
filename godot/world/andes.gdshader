shader_type spatial;
uniform sampler2D paving : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grass : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D scree : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D strata : source_color, repeat_enable, filter_linear_mipmap;
varying vec3 point;
varying vec3 slope;
varying vec3 weights;
void vertex() {
	point = VERTEX;
	slope = abs(NORMAL);
	weights = COLOR.rgb;
}
void fragment() {
	vec2 p = point.xz;
	vec2 uv = vec2(p.x*.8+p.y*.6,p.x*.6-p.y*.8);
	vec3 b = texture(scree,uv*.09).rgb;
	float f = (b.r-.48)*.58;
	vec3 slab = texture(paving,p*vec2(.24,.19)).rgb;
	vec3 field = texture(grass,uv*.21).rgb * vec3(1.16,.93,.8);
	vec3 rock = mix(texture(strata,point.xy*.08).rgb,texture(strata,point.zy*.08).rgb,smoothstep(-.21,.21,slope.x-slope.z));
	rock = mix(rock,b,smoothstep(.68,.92,slope.y)*.45);
	vec3 c = mix(field,rock,1.-smoothstep(.52,.93,slope.y+f*.5));
	c = mix(c,b,smoothstep(.42,.95,weights.g+f)*smoothstep(.26,.73,slope.y));
	c = mix(c,slab*vec3(1.,.9,.81),smoothstep(.18,.82,weights.r+f)*smoothstep(.3,.69,slope.y));
	float snow = smoothstep(.16,.9,weights.b * slope.y + f);
	ALBEDO = mix(c,vec3(.68,.76,.85),snow)*(.79+f)*mix(.28,1.,smoothstep(-39.,-.6,point.y));
	ROUGHNESS = .91;
	SPECULAR = .12;
}
