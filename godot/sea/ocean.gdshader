shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_always, fog_disabled;

uniform sampler2D ripples : repeat_enable, filter_linear_mipmap;
uniform float clock;
uniform float landing_z = -8000.;
uniform vec3 sun = vec3(-0.85, 0.17, -0.49);
uniform vec4 hull = vec4(0.0, -2000.0, 0.0, -1.0); // xz, direction
uniform float speed;
uniform vec4 feet = vec4(0.0, 500.0, 0.0, 0.0);
uniform vec3 reef_a;
uniform vec3 reef_b;
uniform vec3 reef_c;
varying vec3 point;
varying vec3 swell_normal;
varying vec4 breaking; // breaker, wash, shore distance, lip
varying vec2 run;

float shore(float x) {
	return -65.0*smoothstep(75.0,115.0,abs(x))+90.*smoothstep(142.,164.,abs(x));
}

// Keep the displacement in step with sea.gd. Two crossing sets of ocean
// swell slow and steepen into a short face with a long tail in shallow water.
float surface(vec2 p, out vec4 f) {
	float s = min(shore(p.x)-p.y,p.y-landing_z);
	float t = clock;
	float phase = .137*t + .058*s + .078*sin(.064*p.x+.23*t) + .038*sin(.16*p.x-.04*s);
	float lip = fract(phase+.5)-.5;
	float width = mix(.081,.162,smoothstep(-.04,.06,lip));
	float front = exp(-lip*lip/(width*width));
	float energy = .88+.12*sin(.207*t+.043*p.x);
	float breaker = front*smoothstep(-.8,7.0,s)*(1.0-smoothstep(13.0,29.0,s));
	float swash = .5+.5*cos(6.2831853*(phase-.12));
	float wash = swash*swash;
	float lapping = -.048 + .385*wash*energy;
	float deep = smoothstep(5.0,26.0,s);
	float sea = .33*sin(.143*p.y+.054*p.x-1.24*t)
		+.135*sin(.214*p.y-.106*p.x-1.52*t+.7)
		+.078*sin(.29*p.x+.119*p.y-1.75*t)
		+.037*sin(.34*p.y-.27*p.x-2.1*t);
	f = vec4(breaker, wash, s, lip);
	return (.69*energy*breaker + lapping*(1.0-smoothstep(.3,6.0,s))
		+ deep*sea)*(1.0-smoothstep(340.0,600.0,s));
}

void vertex(){
	vec2 p = (MODEL_MATRIX*vec4(VERTEX,1.0)).xz;
	vec4 f;
	float y = surface(p,f);
	breaking = f;
	float gx = surface(p+vec2(.19,0.0),f)-y;
	float gz = surface(p+vec2(0.0,.19),f)-y;
	swell_normal = normalize(vec3(-gx,.19,-gz));
	VERTEX.y = y;
	point = vec3(p.x,y,p.y);
	// The stern points back along the course. Shears in the wake open aft.
	vec2 off = p-hull.xy;
	run = vec2(dot(off,vec2(-hull.w,hull.z)),dot(off,hull.zw));
}

float surge(vec2 p,vec3 rock,float noise) {
	float d = length(p-rock.xy)-rock.z;
	return 1.0-smoothstep(.0,3.9,d+noise*2.1);
}

void fragment(){
	float t = clock;
	vec2 p = point.xz;
	float s = breaking.z;
	float depth = point.y+.08*s;
	vec3 eye = CAMERA_POSITION_WORLD-point;
	float distance_m = length(eye);
	vec3 v = normalize(eye);
	float near_view = 1.0-smoothstep(32.0,140.0,distance_m);
	// Convection carries the foam with a crest, then returns it with the backwash.
	vec2 drift = vec2(.16*t,.85*t+.27*sin(.8*t+.14*p.x));
	vec4 a = texture(ripples,(p+drift*vec2(-.6,-1.0))/17.0);
	vec4 b = texture(ripples,(p*mat2(vec2(.82,.57),vec2(-.57,.82))+drift*.71)/6.6);
	vec4 c = texture(ripples,(p-drift*.26)/41.0);
	vec2 g = (a.rg-.5)*.31 + (b.rg-.5)*.19 + (c.rg-.5)*.21;
	g *= mix(.17,.82,near_view)*mix(.32,1.0,smoothstep(.0,1.6,depth));
	vec3 n = normalize(swell_normal+vec3(g.x,.0,g.y));
	vec3 ref = reflect(-v,n);
	float fresnel = .036+.89*pow(1.0-clamp(dot(v,n),0.0,1.0),4.5);
	float sky_elev = max(.0,ref.y);
	float sunward = max(.0,dot(normalize(sun),ref));
	float glow = pow(sunward,9.0);
	vec3 horizon = mix(vec3(.65,.70,.70),vec3(1.,.74,.43),.18+.77*glow);
	vec3 sky = mix(horizon,vec3(.24,.43,.53),smoothstep(.0,.39,sky_elev));
	vec3 water = mix(vec3(.32,.58,.54),vec3(.058,.255,.285),smoothstep(.2,3.1,depth));
	water = mix(water,vec3(.037,.139,.198),smoothstep(3.0,10.0,depth));
	water *= .7+.46*max(0.0,dot(n,sun))+.26*c.a;
	water += vec3(.095,.26,.19)*breaking.x;
	// Warmth comes from the sky and a narrow path of glints. The body stays blue.
	vec3 col = mix(water,sky,fresnel*.77);
	col = mix(col,horizon,.59*smoothstep(30.,180.,distance_m));
	float gloss = pow(sunward,120.0)*.41+smoothstep(.992,.9998,sunward)*1.2;
	col += vec3(1.,.69,.33)*(gloss+.055*glow);
	float churn = (a.a*.4+b.a*.22+c.a*.38)-.5;
	float lace = 1.0-smoothstep(.015,.25,min(a.b,b.b*1.5));
	float front = smoothstep(.32,.82,breaking.x+churn*.84);
	float wash = 1.0-smoothstep(.015,.185,depth+churn*.31);
	float trail = smoothstep(.008,.105,breaking.w)*(1.-smoothstep(.11,.34,breaking.w));
	trail *= smoothstep(0.,3.,s)*(1.-smoothstep(11.,19.,s));
	float caps = smoothstep(.36,.58,point.y+churn*.63)*smoothstep(20.,40.,s);
	float foam = max(max(front,wash),max(trail*.78,caps*.8));
	// White water breaks on the same reefs the helm has to avoid.
	if (speed>.01) {
		float reefs = max(surge(p,reef_a,churn),max(surge(p,reef_b,churn),surge(p,reef_c,churn)));
		foam = max(foam,reefs*.95);
		float wake_length = 2.0+speed*3.5;
		float stern = smoothstep(-wake_length,-3.,run.y)*(1.-smoothstep(1.0,6.0,run.y));
		float opening = 2.05-.29*run.y;
		float wings = 1.-smoothstep(.16,1.18+max(.0,-.06*run.y),abs(abs(run.x)-opening+.9*churn));
		float boil = (1.-smoothstep(.6,opening+.75,abs(run.x)))*.48;
		foam = max(foam,max(wings,boil)*stern*smoothstep(.0,4.,speed));
	}
	float d = length(p-feet.xy);
	float ripple = (1.0-smoothstep(.01,.105,abs(d-feet.z)))*feet.w;
	foam = max(foam,ripple*.84);
	foam *= (.49+.38*lace+.33*smoothstep(-.1,.21,churn))*mix(.35,1.,near_view);
	vec3 pearl = mix(vec3(.67,.80,.79),vec3(1.0,.92,.76),.27+glow*.57);
	col = mix(col,pearl,clamp(foam,.0,1.));
	// Atmospheric perspective across the strait.
	col = mix(col,horizon,smoothstep(56.,660.,distance_m)*.84);
	ALBEDO = OUTPUT_IS_SRGB ? col : pow(max(col,vec3(.0)),vec3(2.2));
	ALPHA = smoothstep(-.014,.047,depth)*clamp(.16+.8*smoothstep(.0,1.4,depth)+.62*fresnel+foam,.0,1.);
}
