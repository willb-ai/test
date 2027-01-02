shader_type spatial;
render_mode cull_disabled, diffuse_burley;
uniform sampler2D water : source_color,repeat_enable,filter_linear_mipmap;
uniform bool cascade=false;
uniform vec3 step_ring=vec3(100.,100.,2.);
varying vec3 pos;
void vertex(){
	pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	if(!cascade){
		float h=length(pos.xz-vec2(32.36,44.));
		VERTEX.y+=sin(h*14.-TIME*6.2)*.016/(1.+h);
	}
}
void fragment(){
	float t=TIME;
	if(cascade){
		float f=texture(water,UV*vec2(1.27,.73)-vec2(0.,t*1.27)).r;
		float g=texture(water,UV*vec2(2.9,.19)-vec2(.04*t,.84*t)).g;
		float holes=(.5-abs(UV.x-.5))*.59 + f*.38+g-.40;
		ALPHA=smoothstep(-.04,.39,holes)*(.52+.38*fract(UV.x*7.));
		ALBEDO=mix(vec3(.22,.36,.34),vec3(.81,.88,.86),smoothstep(.58,1.32,f+g));
		BACKLIGHT=ALBEDO*.12;
		EMISSION=vec3(.043,.076,.065);
		ROUGHNESS=.49;
		SPECULAR=.16;
	} else {
		vec2 p=pos.xz;
		float spread=length(p-vec2(32.36,44.));
		float rip=cos(14.*spread-t*6.2);
		float ripple=length(p-step_ring.xy)-step_ring.z*1.68;
		vec3 f=texture(water,p*.36+vec2(.095*t,.014*t)).rgb;
		vec3 g=texture(water,p.yx*.58-vec2(.084*t,.04*t)).rgb;
		float foam=smoothstep(.9,1.32,f.g+g.g+.39*max(0.,1.42-spread));
		foam+=.89*(1.-smoothstep(.02,.115,abs(ripple)))*(1.-smoothstep(.24,1.16,step_ring.z));
		vec3 pool=mix(vec3(.048,.236,.21),vec3(.14,.42,.38),f.r+g.r);
		ALBEDO=mix(pool,vec3(.92,.975,.94),clamp(foam+.08*rip,0.,1.));
		vec2 n=vec2(f.r,g.g)-.36+vec2(.13*rip);
		NORMAL=normalize(NORMAL+mat3(VIEW_MATRIX)*vec3(n.x,0.,n.y)*.38);
		ROUGHNESS=.18;
		SPECULAR=.77;
		ALPHA=1.;
		EMISSION=pool*.24+foam*vec3(.24,.3,.28);
	}
}
