shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
uniform sampler2D sierra : source_color, filter_linear_mipmap;
uniform sampler2D sky_noise : filter_linear_mipmap, repeat_enable;
uniform float layer;

void fragment() {
	vec2 p = UV;
	if (layer < .5) {
		// The same painted horizon as Gallo, in silver morning light.
		vec3 pigment = texture(sierra,p).rgb;
		float l = dot(pigment,vec3(.61,.32,.07));
		vec3 blue = mix(vec3(.041,.074,.135),vec3(.25,.43,.52),smoothstep(.05,.58,l));
		vec3 light = mix(vec3(.83,.54,.33),vec3(1.3,1.04,.71),smoothstep(.54,.89,l));
		vec3 sky = mix(blue,light,smoothstep(.49,.86,l));
		vec2 motion = vec2(.002*TIME,0.);
		float mist = texture(sky_noise,p*vec2(2.8,7.4)-motion).r;
		mist += .27*texture(sky_noise,p*vec2(7.,24.)-2.*motion).g;
		float vapour = smoothstep(.47,.86,mist)*smoothstep(.41,.82,p.y);
		ALBEDO = mix(sky,vec3(.64,.63,.58),vapour*.68) + .16*pigment;
	} else {
		// Two cut silhouettes at different depths. Serrations have fixed
		// world positions. Only the blanket of mist drifts through them.
		vec2 line = vec2(p.x*2.4,layer*.431);
		float grain = textureLod(sky_noise,line*2.6,3.8).r;
		float ridge = .61*textureLod(sky_noise,line,4.2).g + .22*grain + .1*textureLod(sky_noise,line*4.,3.1).r;
		float crest = .426 + .12*sin(15.*p.x+layer*2.) + .119*cos(30.*p.x+layer)
			+.1*sin(7.*p.x) + (ridge-.46)*.51;
		if (p.y < crest) discard;
		vec2 q = vec2(fract(.18+layer*.31+p.x*.82),clamp(.61+.36*(p.y-crest),.57,.97));
		float rock = texture(sierra,q).r;
		float veil = texture(sky_noise,p*vec2(3.,1.2)+vec2(-TIME*.004*layer,layer*.45)).g;
		float fleck = texture(sky_noise,p*vec2(21.,9.)).r;
		float slope = .14*rock + .14*grain + .09*fleck;
		vec3 face = mix(vec3(.032,.055,.105),vec3(.31,.42,.48),slope);
		face = mix(face,vec3(.39,.48,.52),.29*(2.-layer));
		vec3 wash = vec3(.61,.57,.51);
		float bank = smoothstep(.44,.92,veil+.29*(p.y-crest));
		float gold = (1.-smoothstep(.0,.012,p.y-crest))*.37*grain;
		ALBEDO = mix(face,wash,.36*bank+.14*smoothstep(.01,.34,p.y-crest)) + vec3(.65,.36,.12)*gold;
	}
}
