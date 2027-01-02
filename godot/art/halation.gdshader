shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear;
uniform vec2 solar;
uniform float weight;
uniform float aspect;
float glow(vec2 p){
	vec3 c = textureLod(frame,p,0.).rgb;
	return smoothstep(.60,.98,dot(c,vec3(.44,.49,.07)));
}
void fragment(){
	vec2 p=SCREEN_UV, delta=p-solar;
	vec3 c=textureLod(frame,p,0.).rgb;
	float y=dot(c,vec3(.27,.64,.09));
	float red=smoothstep(-.04,.1,c.r-c.b);
	vec2 v=(p-.5)*vec2(1.,.78);
	float d=length(delta*vec2(aspect,1.));
	// Warm highlights, cool plum shadows. Keep the open Pacific blue.
	vec3 film=c*vec3(1.08,1.01,.96)-vec3(.032,.031,.024);
	film+=vec3(.025,.009,.044)*(1.-smoothstep(.06,.49,y));
	film=mix(film,film*vec3(1.08,.905,.78),weight*red);
	vec2 dx=vec2(.036,0.),dy=vec2(0.,.06);
	float sun=(glow(solar)+glow(solar+dx)+glow(solar-dx)+glow(solar+dy)+glow(solar-dy))*.2;
	float haze=exp(-3.55*d)*.54+exp(-10.*d)*.29;
	vec3 light=vec3(1.,.53,.205)*sun*haze*weight;
	// Six taps towards the solar limb for light through palms and standards.
	float shaft=0.;
	for(int i=0;i<6;i++)shaft+=glow(p-delta*(.04+.094*float(i)));
	light+=vec3(1.,.63,.28)*shaft*weight*.028*exp(-d*2.);
	film+=light*(1.-film*.84);
	film*=1.-.71*dot(v,v);
	float grain=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))-.5;
	COLOR=vec4(film+grain*.017,1.);
}
