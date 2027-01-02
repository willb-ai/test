// Thick, separate pools of sun, soft reflected light and the narrow hot
// edge on the shadow side. Attenuation includes the scene's actual shadows.
void light() {
	float key = dot(NORMAL,LIGHT);
	float grazing = 1. - max(0.,dot(VIEW,NORMAL));
	float warmth = smoothstep(-.11,.29,key);
	float facing = mix(.07,.47,warmth)+.53*smoothstep(.23,.94,key);
	float aureole = smoothstep(.48,.96,grazing)*smoothstep(-.48,.15,key);
	float halo = aureole * (.4 + .6*max(0.,dot(-VIEW,LIGHT)));
	vec3 fill = mix(vec3(.51,.37,.53),vec3(1.04,.965,.91),warmth);
	vec3 energy = LIGHT_COLOR*ATTENUATION*.31831;
	DIFFUSE_LIGHT += energy * fill * facing;
	float spec = pow(max(.0001,dot(NORMAL,normalize(VIEW+LIGHT))),mix(108.,14.,ROUGHNESS));
	SPECULAR_LIGHT += energy*(vec3(.92,.61,.31)*halo*.54 +
		mix(vec3(.07),vec3(.67,.49,.32),METALLIC)*spec*(1.-.61*ROUGHNESS));
}
