shader_type spatial;
render_mode cull_disabled;

uniform sampler2D base : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D detail : hint_normal, filter_linear_mipmap;
uniform sampler2D orm : filter_linear_mipmap;
uniform vec3 dye : source_color = vec3(1.);
uniform vec3 flesh : source_color = vec3(1.);
uniform vec3 locks : source_color = vec3(1.);
uniform float metal = .57;
uniform float softness = 0.;
uniform bool plain_weave = false;
uniform bool military_weave = false;
uniform float wool = 0.;
uniform float strand = 0.;
uniform vec3 livery : source_color = vec3(1.);
varying float warmth;
varying float hair;

// Both the face chart and its surrounding temple ring use this same
// palette. The masks are painted onto the actor before skinning.
void fragment(){
	vec3 pack=texture(orm,UV,.25).rgb;
	vec3 n=texture(detail,UV,.42).rgb;
	vec3 paint=texture(base,UV,.17).rgb;
	vec3 soft=texture(base,UV,1.53).rgb;
	hair=smoothstep(.13,.86,COLOR.g);
	warmth=smoothstep(.03,.71,COLOR.r)*(1.-hair);
	float fabric=1.-max(hair,warmth);
	float light=dot(paint,vec3(.29,.56,.15));
	float steel=smoothstep(.18,.85,max(pack.b,COLOR.b*.82));
	float wool_mask=wool*(1.-steel)*smoothstep(.045,.18,light);
	vec3 cloth=mix(paint,soft,.32)*dye;
	cloth=mix(cloth,livery*(.19+1.75*light),.77*wool_mask);
	// Civilian unku. Retain the original skin, hat, sandals and metal.
	// Use a cloth-space band, independent of the islands on the atlas.
	if (plain_weave && wool>.5){
		float h=COLOR.a;
		float cotton=smoothstep(.005,.046,h)*(1.-smoothstep(.965,1.,h));
		// Preserve hammered copper, avoiding an ochre patch where the
		// pendant crosses the neckline.
		float copper=smoothstep(.043,.10,paint.r-paint.b);
		cotton*=1.-copper*smoothstep(.71,.79,h);
		float shade=.962-.021*(1.-light)-.13*(1.-pack.r);
		float stripe=smoothstep(.164,.169,h)*(1.-smoothstep(.251,.257,h));
		float thread=1.-smoothstep(.003,.008,abs(abs(h-.21)-.031));
		vec3 yarn=mix(livery,vec3(.37,.138,.095),stripe);
		yarn=mix(yarn,vec3(.78,.58,.31),thread);
		cloth=mix(paint,yarn*shade,cotton);
		steel*=1.-cotton;
		n=mix(n,vec3(.5,.5,1.),cotton*.68);
	}
	if (military_weave){
		// Bone and charcoal rather than the blown-out white of a scan.
		float achromatic=1.-smoothstep(.07,.19,abs(paint.r-paint.b));
		achromatic*=smoothstep(.09,.17,COLOR.a)*(1.-smoothstep(.96,1.,COLOR.a));
		vec3 checks=mix(vec3(.095,.076,.071),livery,smoothstep(.07,.88,light));
		cloth=mix(cloth,checks,achromatic*.94);
		steel*=1.-achromatic;
	}

	// Muted red scatter over the cheeks. Preserve fine pores and whiskers
	// without amplifying the reflected studio highlights in the source.
	vec3 skin=mix(paint,soft,.48+.45*softness)*flesh;
	skin=mix(skin,vec3(light)*flesh,.116);
	skin.g=max(skin.g,.465*skin.r);
	skin.b=max(skin.b,.322*skin.r);
	// Preserve detail under hard sun. Keep a little bounced sky in the
	// deepest leather folds. White whiskers should still have dark roots.
	skin*=vec3(.94,.91,.86)*(1.-.13*smoothstep(.54,.85,light));
	cloth+=vec3(.047,.041,.045)*(1.-smoothstep(.0,.24,light));
	vec3 fibres=mix(paint,soft,.22)*locks*mix(1.,.68+COLOR.r*.42,strand);
	fibres*=1.-.29*smoothstep(.22,.67,light);
	vec3 pigment=mix(mix(cloth,skin,warmth),fibres,hair);
	vec3 ink=vec3(.022,.016,.031)+vec3(.059,.017,.007)*warmth;
	float rim=1.-abs(dot(VIEW,NORMAL));
	ALBEDO=mix(pigment,ink,.19*rim*rim);
	METALLIC=steel*metal*fabric;
	ROUGHNESS=mix(.41+.52*pack.g,.62,warmth);
	// Ribbon roots sample a single point on the scalp. Suppress tangent
	// detail there: the UV chart has no area and hence no reliable basis.
	// Back faces of the fine hair ribbons inherit the outward lighting
	// of the scalp. Flipping their normals leaves black specks on grey hair.
	if (strand>.5 && !FRONT_FACING) NORMAL=-NORMAL;
	NORMAL_MAP=mix(n,vec3(.5,.5,1.),strand);
	NORMAL_MAP_DEPTH=(.34+.035*hair-(.20+.10*softness)*warmth)*(1.-strand);
	EMISSION=.045*strand*fibres;
}
void light(){
	float sun=dot(NORMAL,LIGHT);
	float broad=clamp((sun+.17+.27*warmth)/(1.17+.27*warmth),0.,1.);
	float direct=mix(broad,smoothstep(-.16,.92,sun),.21);
	float forward=max(0.,-dot(LIGHT,VIEW));
	float rim=pow(1.-max(0.,dot(NORMAL,VIEW)),3.);
	vec3 colour=LIGHT_COLOR*ATTENUATION*.31831;
	vec3 wrap=vec3(.079,.041,.031)*warmth*(1.-direct)*smoothstep(-.78,.22,sun);
	DIFFUSE_LIGHT+=colour*((.79-.16*warmth-.124*hair)*direct+wrap);
	float halfdot=max(0.,dot(NORMAL,normalize(VIEW+LIGHT)));
	float broad_spec=pow(halfdot,17.)*.033;
	float bright=pow(halfdot,69.)*(.043+.44*METALLIC+.05*hair);
	float halo=rim*smoothstep(-.34,.36,sun)*(.025+.42*forward)*(.53+.47*hair);
	SPECULAR_LIGHT+=colour*(vec3(1.,.65,.34)*halo+(broad_spec+bright)*direct);
}
