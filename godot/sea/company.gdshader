shader_type spatial;
render_mode cull_disabled;
uniform sampler2D portrait : source_color,filter_linear_mipmap;
uniform vec2 travel = vec2(0.,1.);
uniform float odometer = 0.;
uniform float march = 0.;
varying vec2 weave;
varying float fabric;
varying float dye;
varying float gleam;

mat2 swing(float a) {
	float s=sin(a), c=cos(a);
	return mat2(vec2(c,s),vec2(-s,c));
}

void vertex(){
	vec3 p=VERTEX;
	vec4 seed=INSTANCE_CUSTOM;
	float part=UV.x;
	fabric=UV.y;
	gleam=step(2.5,fabric);
	dye=seed.z;
	weave=vec2(p.x*11.4,p.y*11.4);
	if(part>12.){ part=5.; weave=UV-vec2(16.); gleam=0.; }
	float t=TIME*(1.37+seed.y*.49)+seed.x*6.28;
	float phase=fract(odometer/1.24+seed.x*.24+step(.51,seed.w)*.5);
	float stride=cos(phase*6.283)*march;
	float lift=(.014-.014*cos(12.566*phase))*march;
	float breath=.008*sin(t);
	float lean=.015*sin(.63*t)+.027*stride;
	// Every other half-cycle is a planted foot. During contact its
	// backwards motion cancels the advancing transform of the company.
	if(part>.5 && part<2.5){
		float q=fract(phase+(part>1.5?.5:0.));
		float push=max(0.,(q-.5)*2.);
		float back=q<.5?.31-q*1.24:-.31*cos(push*3.14159);
		float flex=sin(push*3.14159);
		float k=1.-smoothstep(.01,.75,p.y);
		float knee=1.-smoothstep(.0,.36,abs(p.y-.41));
		float scale_z=max(.6,length(MODEL_MATRIX[2].xyz));
		p.z+=march*(k*back/scale_z+.114*flex*knee);
		p.y+=march*flex*k*.158;
	}else if(part==6. || part==7.){
		// Keep the shaft in its fist; the tassel alone catches the wind.
		float a=p.y-1.191;
		p.x+=a*(seed.y-.5)*.154+lean;
		p.z+=a*(.039*cos(t*.52)-march*.144)+.024*stride;
		p.y+=max(a,0.)*(seed.x-.5)*.23+lift+march*.156;
		if(part==7.){
			float end=smoothstep(.0,.19,abs(p.x+.284));
			p.z+=sin(t*3.+a*7.)*end*.113;
			p.y+=end*(.057+.082*sin(t*2.2));
		}
	}else{
		p.y+=(breath+lift)*smoothstep(.59,1.29,p.y);
		p.x+=lean*smoothstep(.8,1.18,p.y);
		if(part==4. || part==9.){
			p.z-=stride*.242*(1.-smoothstep(.84,1.33,p.y));
			p.y+=.047*abs(stride);
			if(part==9. && seed.w<.43) p=vec3(.269,.925,.093);
		}
		if(part==3.){
			p.z+=.024*stride;
			p.y+=march*.119*smoothstep(.0,.18,p.z);
		}
		if(part==5. || part==8.){
			mat2 look=swing(.154*sin(t*.61)+.25*(seed.y-.5));
			p.xz=look*p.xz;
			NORMAL.xz=look*NORMAL.xz;
			if(part==8. && seed.z<.71) p=vec3(0.,1.67,0.);
		}
		if(part==0.) p.z+=.046*abs(stride)*(1.-smoothstep(.6,.98,p.y));
	}
	vec2 along=vec2(dot(normalize(MODEL_MATRIX[0].xz),travel),dot(normalize(MODEL_MATRIX[2].xz),travel));
	vec2 dir=mix(vec2(0.,1.),along,march);
	dir*=inversesqrt(max(.0001,dot(dir,dir)));
	mat2 facing=mat2(vec2(dir.y,-dir.x),dir);
	p.xz=facing*p.xz;
	NORMAL.xz=facing*NORMAL.xz;
	VERTEX=p;
}

void fragment(){
	vec3 c=COLOR.rgb;
	vec3 trim=mix(vec3(.40,.123,.104),vec3(.096,.239,.235),step(.67,dye));
	trim=mix(trim,vec3(.51,.284,.123),step(.85,dye));
	if(fabric>.5 && fabric<1.5){
		// Filter the undyed checks as the line recedes into the haze.
		vec2 grid=sin(weave*3.14159);
		float detail=1.-smoothstep(.21,.91,length(fwidth(weave)));
		float light=.5+.5*detail*smoothstep(-.16,.16,grid.x*grid.y)*2.-.5*detail;
		vec3 dark=mix(vec3(.106,.09,.105),trim,.163+.43*step(.57,dye));
		c=mix(dark,c*.82,light);
	}else if(fabric>1.5 && fabric<2.5){
		c=trim;
	}
	if(!OUTPUT_IS_SRGB)c*=c;
	if(fabric>12.){
		c=texture(portrait,weave).rgb*c;
	}else if(fabric>.5 && fabric<2.5){
		float fibres=.92+.053*sin(weave.x*4.31+dye*3.)+.034*sin(weave.x*8.42);
		c*=fibres;
	}
	ALBEDO=c;
	ROUGHNESS=.82-.43*gleam;
	METALLIC=.48*gleam;
}
void light(){
	float nl=dot(NORMAL,LIGHT);
	float edge=1.-abs(dot(NORMAL,VIEW));
	vec3 sun=LIGHT_COLOR*ATTENUATION*.31831;
	DIFFUSE_LIGHT+=sun*(.04+.67*max(0.,nl));
	float glint=pow(max(0.,dot(NORMAL,normalize(VIEW+LIGHT))),24.)*.43*gleam;
	SPECULAR_LIGHT+=sun*vec3(1.,.746,.368)*(glint+.09*edge*edge*smoothstep(-.18,.43,nl));
}
