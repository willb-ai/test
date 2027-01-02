shader_type canvas_item;
render_mode unshaded;
uniform vec2 cover = vec2(1.);
uniform vec2 drift;
void fragment(){
	vec2 p=(UV-.5)*cover+.5+drift;
	vec3 c=texture(TEXTURE,p).rgb;
	float edge=max(0.,1.-length(UV/vec2(.9,.74))/.66);
	float base=.5*clamp((UV.y-.68)/.19,0.,1.)+.32*max(0.,(UV.y-.87)/.13);
	c=mix(c,vec3(.149,.024,.094),edge*.66);
	c=mix(c,vec3(.055,.012,.047),base);
	COLOR=vec4(c,1.);
}
