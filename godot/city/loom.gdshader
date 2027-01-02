shader_type spatial;
render_mode cull_disabled,diffuse_lambert_wrap;
uniform sampler2D weft:source_color,repeat_enable,filter_linear_mipmap_anisotropic;
varying float variant;
varying float fringe;

void vertex() {
	variant=INSTANCE_CUSTOM.r;
	float t=TIME*1.74+INSTANCE_CUSTOM.g;
	fringe=UV2.x;
	float hang=max(0.,UV.y);
	float crosswind=sin(3.41*hang-t)+.28*sin(13.*hang-2.24*t);
	float yarn=.5+.5*sin(UV.x*32.+hang*1.5-t*.41);
	float gust=.44+.24*sin(.51*t);
	float fly=hang*hang*gust;
	// Local -Z is the wall. The rod fixes the top seam and the tassels
	// swing independently of the heavier woven lower border.
	VERTEX.z+=hang*(.092*yarn+.048)+fly*(.68+.42*crosswind);
	VERTEX.x+=fly*.26*crosswind+fringe*.011*sin(t*4.8+UV.x*54.);
	VERTEX.y+=fly*fly*.26;
	NORMAL=normalize(vec3(-hang*(yarn-.5)*1.98,.14+crosswind*.26,1.));
}
void fragment(){
	vec2 p=UV;
	vec3 fibre=texture(weft,p*vec2(2.,4.)).rgb;
	vec3 cochineal=mix(vec3(.575,.044,.04),vec3(.115,.157,.211),variant);
	vec3 night=vec3(.068,.043,.047);
	vec3 amber=vec3(.861,.522,.193);
	vec3 cream=vec3(.868,.735,.518);
	vec3 dye=cochineal;
	float band=abs(p.x-.5);
	float end=abs(p.y-.5);
	float edge=min(.5-band,.99-2.*end);
	if(edge<.044)dye=night;
	if(edge<.025||abs(edge-.08)<.009)dye=amber;
	if(end<.43&&end>.315){
		vec2 grid=floor(vec2(p.x*9.,(end-.317)*25.));
		dye=mix(cream,night,mod(grid.x+grid.y,2.));
	}
	// Stepped diamonds with a contrasting hooked bar through each centre.
	if(end<=.315&&band<.38){
		vec2 q=abs(vec2(p.x-.5,fract((p.y-.185)/.315)-.5));
		vec2 unit=floor(q*vec2(16.,12.));
		float k=unit.x+unit.y;
		if(k<6.)dye=amber;
		if(k<4.)dye=night;
		if(k<2.)dye=cream;
		if(k==0.)dye=cochineal;
		if(unit.x>4.&&unit.y>4.)dye=cream;
	}
	if(fringe>.5)dye=mix(cochineal,amber,step(.6,fract(p.x*8.)));
	dye=mix(dye,cochineal,.56*smoothstep(.035,.17,fwidth(p.y)));
	ALBEDO=dye*(.44+.57*fibre.r);
	ROUGHNESS=.94;
	SPECULAR=.15;
	BACKLIGHT=.17*ALBEDO;
}
