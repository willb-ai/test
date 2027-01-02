shader_type spatial;
render_mode cull_disabled;
uniform vec3 iris : source_color = vec3(.35,.2,.09);

// The radial chart is projected from the eye joint, not the view. Both
// the iris and limbus therefore follow an actor's moving gaze.
void fragment(){
	vec2 p=UV*2.-1.;
	float r=length(p);
	float aa=clamp(fwidth(r)*.65,.014,.24);
	float pupil=1.-smoothstep(.191-aa,.191+aa,r);
	float edge=smoothstep(.369-aa,.435+aa,r);
	float strands=.5+.5*sin(atan(p.y,p.x)*23.+3.*cos(31.*r));
	float fibre=mix(strands,.5,smoothstep(.014,.092,aa));
	float shade=(1.-.72*smoothstep(-.12,.39,p.y))*(1.-.39*smoothstep(.10,.40,-p.y));
	vec3 ring=iris*(.83+.36*fibre-.51*p.y);
	ring=mix(ring,vec3(.043,.025,.029),max(pupil,edge));
	vec3 white=mix(vec3(.52,.454,.345),vec3(.35,.189,.143),smoothstep(.68,1.,r));
	vec3 colour=mix(ring,white,smoothstep(.434-aa,.491+aa,r))*shade;
	float sparkle=1.-smoothstep(.026,.061+aa*.52,length(p-vec2(-.165,.111)));
	float sky=1.-smoothstep(.04,.13,abs(p.y-.1));
	ALBEDO=colour;
	ROUGHNESS=.225;
	SPECULAR=.36;
	// A soft reflection of the sky keeps the gaze legible under a brim.
	EMISSION=.157*colour+vec3(.053,.063,.078)*sky+
			vec3(.61,.62,.57)*sparkle*(1.-smoothstep(.037,.16,aa));
}
