// A cut light breaks the silhouette into distinct ink, umber, ochre and
// leaf-gold planes. All four respond to cast shadows and local firelight.
void light() {
	float key=dot(NORMAL,LIGHT);
	float face=clamp(dot(NORMAL,VIEW),0.,1.);
	float lit=smoothstep(.025,.105,key);
	float rake=smoothstep(.53,.62,key);
	float crest=smoothstep(.84,.94,key);
	float reflected=smoothstep(-.58,-.20,key);
	vec3 value=vec3(.026,.014,.039);
	value+=vec3(.148,.091,.134)*reflected;
	value+=vec3(.54,.46,.36)*lit;
	value+=vec3(.46,.41,.34)*rake;
	value+=vec3(.20,.19,.155)*crest;
	vec3 sun=LIGHT_COLOR*ATTENUATION*.31831;
	float back=clamp(dot(-VIEW,LIGHT),0.,1.);
	float lip=(1.-smoothstep(.046,.164,face))*smoothstep(-.45,.02,key);
	float halo=lip*(.082+back*.48);
	float glint=dot(NORMAL,normalize(VIEW+LIGHT));
	float steel=smoothstep(.926,.954,glint)*.28+smoothstep(.983,.992,glint)*.76;
	DIFFUSE_LIGHT+=sun*value*.76;
	SPECULAR_LIGHT+=sun*(vec3(1.,.71,.34)*halo+mix(vec3(.08,.05,.03),vec3(1.,.88,.63),METALLIC)*steel*.72*(1.-.7*ROUGHNESS));
}
