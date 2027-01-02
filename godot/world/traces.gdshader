shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_draw_never,fog_disabled;
uniform bool shade=false;
uniform float time;
varying vec4 detail;
void vertex(){
	detail=INSTANCE_CUSTOM;
}
void fragment(){
	vec2 p=UV*2.-1.;
	if(shade) {
		float r=dot(p,p);
		ALBEDO=vec3(.039,.021,.023);
		ALPHA=.44*detail.r*pow(max(0.,1.-r),2.4);
	} else {
		// Separate heel and curved toe, shallow arch along the inside.
		p.x*=detail.g;
		p.x+=.074*p.y;
		float age=time-detail.r;
		float sole=length((p-vec2(.018,-.225))*vec2(1.89,1.63))-.84;
		float heel=length((p-vec2(.092,.46))*vec2(2.3,3.36))-.86;
		float nick=sin(43.*p.x+7.*sin(12.*p.y))*sin(34.*p.y);
		float sdf=min(sole,heel)+.069*nick+.135*(1.-smoothstep(-.43,.22,p.x))*exp(-22.*p.y*p.y);
		float hole=1.-smoothstep(-.26,.09,sdf);
		float edge=1.-smoothstep(.04,.27,abs(sdf));
		float sun=clamp(.54+p.x*detail.b+p.y*detail.a,.0,1.);
		ALBEDO=mix(vec3(.095,.064,.044),vec3(.87,.705,.477),edge*sun);
		ALPHA=(.49*hole+.47*edge*sun)*(1.-smoothstep(44.,75.,age));
	}
}
