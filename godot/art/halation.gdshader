shader_type canvas_item;
render_mode unshaded, blend_disabled;
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear;
uniform vec2 solar;
uniform float weight;
uniform float coast;
uniform float aspect;
float glow(vec2 p){
	vec3 c = textureLod(frame,p,0.).rgb;
	return smoothstep(.60,.98,dot(c,vec3(.44,.49,.07)));
}
// Choose the side of each edge with the least colour variance. This
// keeps silhouettes crisp and brings detail in foliage/stone into masses.
vec3 pigment(vec2 p,vec2 px,vec3 c) {
	vec3 west=textureLod(frame,p-vec2(px.x,0.),0.).rgb;
	vec3 east=textureLod(frame,p+vec2(px.x,0.),0.).rgb;
	vec3 up=textureLod(frame,p-vec2(0.,px.y),0.).rgb;
	vec3 down=textureLod(frame,p+vec2(0.,px.y),0.).rgb;
	vec3 sum=vec3(0.); float total=0.;
	for(int i=0;i<4;i++) {
		vec2 d=vec2(i<2?1.:-1.,i%2==0?1.:-1.);
		vec3 a=i<2?east:west;
		vec3 b=i%2==0?down:up;
		vec3 corner=textureLod(frame,p+d*px,0.).rgb;
		vec3 mean=(a+b+c+corner)*.25;
		vec3 delta=(a*a+b*b+c*c+corner*corner)*.25-mean*mean;
		float f=1./(1.+700.*max(0.,dot(delta,vec3(.3,.5,.2))));
		sum+=mean*f*f;
		total+=f*f;
	}
	return mix(c,sum/max(.000001,total),.84);
}
void fragment(){
	vec2 p=SCREEN_UV, delta=p-solar;
	vec3 c=textureLod(frame,p,0.).rgb;
	vec2 nib=vec2(1.4,1.)*max(SCREEN_PIXEL_SIZE,vec2(.00065,.00112));
	c=mix(c,pigment(p,nib,c),.71);
	float y=dot(c,vec3(.27,.64,.09));
	float red=smoothstep(-.04,.1,c.r-c.b);
	vec2 v=(p-.5)*vec2(1.,.78);
	float d=length(delta*vec2(aspect,1.));
	// Warm highlights, cool plum shadows. Keep the open Pacific blue.
	vec3 film=c*vec3(1.08,1.01,.96)-vec3(.032,.031,.024);
	film+=vec3(.025,.009,.044)*(1.-smoothstep(.06,.49,y));
	film=mix(film,film*vec3(1.08,.905,.78),weight*red*(1.-coast));
	// Under the Pacific cloud bank wet sand, shaded skin and iron reflect
	// cool, open sky. Let ochre survive in pools of direct light.
	float shade=1.-smoothstep(.075,.56,y);
	vec3 silver=c*vec3(1.018,1.024,1.01)-vec3(.028,.023,.025);
	silver+=shade*vec3(.028,.042,.077);
	silver=mix(silver,vec3(y),.09);
	film=mix(film,silver,coast);
	vec2 dx=vec2(.036,0.),dy=vec2(0.,.06);
	float sun=(glow(solar)+glow(solar+dx)+glow(solar-dx)+glow(solar+dy)+glow(solar-dy))*.2;
	float haze=exp(-3.55*d)*.54+exp(-10.*d)*.29;
	vec3 light=vec3(1.,.53,.205)*sun*haze*weight;
	// Six taps towards the solar limb for light through palms and standards.
	float shaft=0.;
	for(int i=0;i<6;i++)shaft+=glow(p-delta*(.04+.094*float(i)));
	light+=vec3(1.,.63,.28)*shaft*weight*.028*exp(-d*2.);
	light*=mix(vec3(1.),vec3(.82,1.18,2.14),coast);
	film+=light*(1.-film*.84);
	film*=1.-.71*dot(v,v);
	float grain=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))-.5;
	COLOR=vec4(film+grain*.022,1.);
}
