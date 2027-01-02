shader_type spatial;
render_mode cull_disabled;
uniform sampler2D weave : source_color, filter_linear_mipmap,repeat_enable;
uniform sampler2D salt : filter_linear_mipmap,repeat_enable;
uniform bool pennant = false;
uniform float spilling = 0.;
void vertex(){
	vec2 p = VERTEX.xy;
	float t = TIME*2.45;
	float flap = sin(.8*p.y+2.8*p.x+t)+.34*sin(p.y*3.0-p.x*4.4+t*1.72);
	if (pennant) {
		VERTEX.x += UV.x*(sin(9.*UV.x-t*3.)*.115+.23*sin(t));
		VERTEX.y += UV.x*.05*sin(t+5.*UV.x);
	} else {
		float loose = sin(3.14159*UV.x)*sin(3.14159*UV.y);
		VERTEX.z += loose*((.10+.1*spilling)*flap+.16*sin(t)-spilling*.98);
		NORMAL.x += .08*flap*loose;
		NORMAL = normalize(NORMAL);
	}
}
void fragment(){
	vec3 cloth = texture(weave,UV).rgb*COLOR.rgb;
	vec4 age = texture(salt,UV*vec2(.6,.34));
	vec4 stain = texture(salt,UV*vec2(.74,1.85)+.07);
	float outer = min(min(UV.x,1.-UV.x),min(UV.y,1.-UV.y));
	float edge = 1.-smoothstep(.0,.023,outer);
	float lane = abs(fract(UV.x*11.)-.5);
	float seam = 1.-smoothstep(.009,.047+fwidth(lane),lane);
	float belly = sin(UV.x*3.14159)*sin(UV.y*3.14159);
	float fade = .72+age.a*.23+stain.a*.12;
	vec3 linen = cloth*vec3(1.04,.866,.672)*fade;
	linen *= (1.-seam*.145-edge*.19)*(.9+.10*belly);
	ALBEDO = linen;
	ROUGHNESS = .94;
	SPECULAR = .13;
	// Glancing amber behind thin canvas. The rolled hems remain in shadow.
	BACKLIGHT = linen*vec3(.49,.26,.12)*(1.-edge*.78);
	EMISSION = linen*vec3(.18,.089,.05)*(.77+.3*belly);
	// Pick out the pale linen against the horizon through the evening haze.
	if (!pennant) {
		float distant = smoothstep(105.,245.,length(VERTEX));
		EMISSION += vec3(1.04,1.32,1.58)*distant*smoothstep(.10,.6,cloth.g)*(.75+.25*belly);
	}
}
