shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;
uniform sampler2D linen: source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float wet:hint_range(0.,1.) = 0.;
uniform float stranded = 0.;
uniform float waterline = .1;
uniform float wash_time = 0.;
uniform float phase = 0.;
varying float panel;
varying float light_fold;

// Pin the hoist continuously. A loaded sheet draws in toward the pole;
// the narrow ties move out of phase with the body of the flag.
vec3 drape(vec2 p,float band,float t,mat4 model){
	float x=p.x;
	float y=p.y;
	float tie=step(.5,band);
	float u=x*x;
	float flutter=x*mix(1.,.29,wet);
	float wind=t*3.23+sin(t*.78)*.49;
	float a=7.5*x-wind+.96*y+band*1.8;
	float b=16.*x-wind*1.63+1.71*y+band;
	float wave=sin(a)+.24*sin(b)+.065*sin(31.*x+3.*y-5.85*t);
	float crease=.018*sin(24.*y-4.5*x+wind*.52)*sin(3.14*x);
	float width=mix(1.19,.71+.13*band,tie);
	float height=mix(1.018,.037+.013*band,tie);
	float lower=mix(.086,.37,wet)+tie*.18;
	float fall=(lower*u+.069*sin(3.14*x)) + flutter*.056*cos(a);
	float taut=1.-wet*.188-.051*u-.017*wave;
	float z=wave*flutter*(.155+tie*.03)+crease-.045*sin(x*5.23)*cos(y*6.28);
	z+=tie*(band-1.5)*(.028+.10*x);
	vec3 flying=vec3(.018+width*x*taut,2.426-y*height-fall+.027*tie,z);
	if(stranded<.001)return flying;
	// When soaked, the loose end lies in the wash. Small folds bunch above
	// the surface, then open progressively as the staff is lifted.
	float s=wash_time;
	vec3 low=vec3(.018+width*x,2.426-y*height+.027*tie,
		x*(.08*sin(5.3*y-1.5*s+3.8*x)+.038*sin(15.*y+s+2.*x)));
	vec3 w=(model*vec4(low,1.)).xyz;
	float floor_y=max(waterline,w.z*.08+.018);
	float load=max(0.,floor_y-w.y);
	w.y+=load;
	w.z+=load*.81;
	w.y+=smoothstep(-.14,.08,floor_y-w.y)*x*.029*(1.+sin(26.*y+2.6*x+1.6*s));
	low=transpose(mat3(model))*(w-model[3].xyz);
	return mix(flying,low,stranded);
}
void vertex(){
	panel=UV2.x;
	float t=TIME+phase;
	vec3 p=drape(UV,panel,t,MODEL_MATRIX);
	vec3 du=drape(UV+vec2(.003,0.),panel,t,MODEL_MATRIX)-p;
	vec3 dv=drape(UV+vec2(0.,.004),panel,t,MODEL_MATRIX)-p;
	NORMAL=normalize(cross(dv,du));
	VERTEX=p;
	light_fold=.83+.17*NORMAL.z;
}

// A raguly arm. Unequal runs of lopped twigs alternate on either side
// of each branch, with the stumps cut obliquely.
float branch(vec2 p){
	float along=abs(p.x);
	float v=p.y*sign(p.x);
	float bark=.007*sin(41.*p.x)+.003*cos(97.*p.x-4.*p.y);
	float stem=abs(v)-.099-.023*(1.-along)+bark;
	float joint=along-.56*abs(v);
	float near_joint=abs(fract(joint*3.78+.23*sign(v)+.125)-.5);
	float stub=max((near_joint-.152)*.26,abs(v)-.222+bark*1.5);
	return min(stem,max(stub,.074-joint));
}
float slit(vec2 p,float y,float reach,float depth){
	return (depth*(p.x-reach)-abs(p.y-y-.028*(p.x-reach)));
}
void fragment(){
	vec2 p=UV;
	float tie=step(.5,panel);
	vec3 thread=texture(linen,p*vec2(2.5,1.93)).rgb;
	float rough=thread.r-.50;
	vec2 q=p-.5;
	float ink=min(branch(vec2(q.x+q.y,q.y-q.x)),branch(vec2(q.x-q.y,q.x+q.y)));
	float hem=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
	float stain=.06*sin(13.*q.x+8.*q.y)+rough*.14;
	vec3 red=vec3(.51,.042,.069);
	vec3 cream=vec3(.81,.71,.535);
	vec3 color=mix(red,cream,smoothstep(-.001,.002,ink+rough*.009));
	float stitch=1.-smoothstep(.0005,.0018,abs(abs(ink)-.007));
	color*=1.-stitch*step(.22,fract((q.x+q.y)*145.))*.27;
	color=mix(color,vec3(.67,.434,.19),1.-smoothstep(.001,.0024,abs(hem-.012)));
	color*=mix(.72,1.,smoothstep(0.,.034,hem));
	if(tie>.5)color=panel>1.5 ? vec3(.86,.55,.2) : red;
	float tear=max(slit(p,.134,.845,.056),slit(p,.683,.763,.067));
	tear=max(tear,max(slit(p,.715,.894,.104),slit(p,.933,.816,.077)));
	float fray=.022*sin(83.*p.y)+.011*cos(253.*p.y)+.032*sin(26.*p.y);
	float nick=abs(q.y)-.514+rough*.117*pow(p.x,4.);
	float edge=max(max(tear+.007*rough,nick),p.x-.966+fray+.074*rough);
	if(tie>.5)edge=p.x-.9-.18*abs(q.y)+.04*rough;
	ALPHA=1.-step(.0,edge);
	ALPHA_SCISSOR_THRESHOLD=.5;
	ALBEDO=color*(.96+stain)*light_fold*mix(1.,.64,wet);
	EMISSION=color*vec3(.126,.097,.075)*stranded;
	BACKLIGHT=ALBEDO*vec3(.46,.42,.39);
	ROUGHNESS=mix(.57,.32,wet);
	SPECULAR=.32;
	RIM=.16;
	RIM_TINT=.89;
}
