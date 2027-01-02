shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never;
uniform sampler2D cloud : repeat_enable, filter_linear_mipmap;
uniform float reveal;
uniform float age;
uniform bool front;
uniform bool glimpse;

void fragment() {
	vec2 p = (UV-.5)*vec2(3.4,2.2);
	float d = length(p);
	vec2 radial = p / max(d,.001);
	vec2 wind = vec2(.002,-.001)*age;
	vec3 fog = texture(cloud,p*vec2(.18,.35)+wind).rgb;
	vec3 billow = texture(cloud,p*vec2(.43,.91)+fog.gb*.11+wind*1.9).rgb;
	float air = .43*fog.r+.34*fog.g+.23*billow.r;
	float shafts = texture(cloud,radial*.39+wind*.52).g;
	float storm = air + .22*d - .34*reveal;
	float thickness = smoothstep(.23,.48,storm);
	vec3 light = vec3(1.4,.87,.39);
	vec3 dark = mix(vec3(.045,.048,.10),vec3(.34,.27,.33),air);
	float feather = 1.-smoothstep(.52,1.,length((UV-.5)*2.));
	float hot = exp(-d*3.2)*(.45+.55*reveal);
	float rim = exp(-abs(storm-.31)*22.);
	float rays = pow(shafts,3.)*mix(.43,1.,air)*smoothstep(.0,.3,d);
	vec3 col = dark + light*(hot+rim*.3)*(.2+1.4*rays);
	float opacity = .0;
	if (!front) {
		// A rent in the cloud, darker at its lip, brighter on the far bank.
		col += light*(hot*(1.2+1.4*rays)+.26*(1.-thickness));
		opacity = .96;
	} else {
		opacity = thickness*.50;
		// Diffraction, dust and the single dark pupil between the wheels.
		float opening = smoothstep(.50,.98,reveal);
		float ring = abs(d-.074*opening);
		float occlude = (1.-smoothstep(.062,.074,d))*opening;
		float flash = exp(-ring*36.)*opening;
		col += light*(flash*1.9+rays*.12);
		opacity += (.08+.3*rays+flash)*opening;
		vec3 umbra = vec3(.036,.021,.034) + vec3(.19,.06,.029)*(air+shafts)*pow(min(d/.07,1.),2.);
		col = mix(col,umbra,occlude);
		opacity = mix(opacity,1.,occlude);
	}
	ALBEDO = col;
	ALPHA = clamp(opacity,0.,1.)*feather*smoothstep(.0,.45,reveal)*(glimpse?.27*smoothstep(.0,.44,.36-UV.y):1.);
}
