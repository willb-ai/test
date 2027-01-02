// Broad reflected sky, a warm edge and soft highlights on cast metal.
void light() {
	float key=dot(NORMAL,LIGHT);
	float lit=max(0.,(key+.18)/1.18);
	float broad=mix(lit,smoothstep(-.26,.94,key),.25);
	vec3 sun=LIGHT_COLOR*ATTENUATION*.31831;
	float fresnel=pow(1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.),3.);
	float rim=(1.+tooth*2.2)*fresnel*(.075+.41*max(0.,dot(-VIEW,LIGHT)))*smoothstep(-.33,.36,key);
	float h=max(0.,dot(NORMAL,normalize(VIEW+LIGHT)));
	float steel=.24*pow(h,13.)+.71*pow(h,74.);
	vec3 gloss=mix(vec3(.054,.031,.024),vec3(1.,.74,.46),METALLIC);
	DIFFUSE_LIGHT+=sun*broad*.91;
	SPECULAR_LIGHT+=sun*(vec3(1.,.7,.38)*rim+gloss*steel*lit*(1.-.64*ROUGHNESS));
}
