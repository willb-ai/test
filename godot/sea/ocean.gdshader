shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_always, fog_disabled;

uniform sampler2D ripples : repeat_enable, filter_linear_mipmap;
uniform float clock;
uniform float silver = .0;
uniform float landing_z = -8000.;
uniform vec3 sun = vec3(-0.85, 0.17, -0.49);
uniform vec4 hull = vec4(0.0, -2000.0, 0.0, -1.0); // xz, direction
uniform float speed;
uniform vec4 caravel = vec4(0.,-4000.,0.,1.);
uniform vec4 dinghy = vec4(0.,-4000.,0.,1.);
uniform vec4 port = vec4(0.,-4000.,0.,1.);
uniform vec4 starboard = vec4(0.,-4000.,0.,1.);
uniform vec4 feet = vec4(0.0, 500.0, 0.0, 0.0);
uniform vec3 reef_a;
uniform vec3 reef_b;
uniform vec3 reef_c;
varying vec3 point;
varying vec3 swell_normal;
varying vec4 breaking; // breaker, wash, shore distance, backwash
varying vec2 run;
varying vec2 channels;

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
	// Compute the foam tail before interpolation. Interpolating a
	// repeating phase would paint a straight seam across every trough.
	float tail = smoothstep(.008,.105,lip)*(1.-smoothstep(.11,.34,lip));
	f = vec4(breaker, wash, s, tail);
	return (.69*energy*breaker + lapping*(1.0-smoothstep(.3,6.0,s))
		+ deep*sea)*(1.0-smoothstep(340.0,600.0,s));
}

void vertex(){
	vec2 p = (MODEL_MATRIX*vec4(VERTEX,1.0)).xz;
	vec4 f;
	float y = surface(p,f);
	breaking = f;
	channels = UV;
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

vec2 alongside(vec2 p, vec4 boat) {
	vec2 q = p-boat.xy;
	return vec2(dot(q,vec2(boat.w,-boat.z)),dot(q,boat.zw));
}

float escort_wake(vec2 p,vec4 boat,float offset) {
	vec2 q = alongside(p,boat);
	float tail = smoothstep(-23.,-3.,q.y)*(1.-smoothstep(.0,6.,q.y));
	float line = abs(abs(q.x)-2.23+.25*q.y+offset);
	return tail*(1.-smoothstep(.18,1.65,line));
}

void fragment(){
	float t = clock;
	vec2 p = point.xz;
	float s = breaking.z;
	float depth = point.y+.08*s;
	vec2 skiff = alongside(p,dinghy);
	vec2 bark = alongside(p,caravel);
	// Keep the bottom boards dry when the crest engulfs the keel.
	float trim = skiff.y/2.82;
	if(dot(skiff,skiff*vec2(3.32,.0))+trim*trim<.97) discard;
	vec3 eye = CAMERA_POSITION_WORLD-point;
	float distance_m = length(eye);
	vec3 v = normalize(eye);
	float near_view = 1.0-smoothstep(32.0,140.0,distance_m);
	// Convection carries the foam with a crest, then returns it with the backwash.
	vec2 drift = vec2(.16*t,.85*t+.27*sin(.8*t+.14*p.x));
	vec4 a = texture(ripples,(p+drift*vec2(-.6,-1.0))/17.0);
	vec4 b = texture(ripples,(p*mat2(vec2(.82,.57),vec2(-.57,.82))+drift*.71)/6.6);
	vec4 c = texture(ripples,(p-drift*.26)/41.0);
	// Long reflected bands stretch across the wave rather than shimmering
	// at the pixel scale. Down-weight the smallest highlights at distance.
	vec2 bands = vec2(dot(p,vec2(.93,-.37)),dot(p,vec2(.37,.93)));
	vec4 glint = texture(ripples,(bands-drift)*vec2(.028,.204));
	vec2 g = (a.rg-.5)*.31 + (b.rg-.5)*.19 + (c.rg-.5)*.21;
	g *= mix(.13,.65,near_view)*mix(.32,1.0,smoothstep(.0,1.6,depth));
	g += (glint.rg-.5)*mix(.017,.086,near_view);
	vec3 n = normalize(swell_normal+vec3(g.x,.0,g.y));
	vec3 ref = reflect(-v,n);
	float fresnel = .036+.89*pow(1.0-clamp(dot(v,n),0.0,1.0),4.5);
	float sky_elev = max(.0,ref.y);
	float sunward = max(.0,dot(normalize(sun),ref));
	float glow = pow(sunward,9.0);
	vec3 horizon = mix(vec3(.62,.68,.73),vec3(1.,.69,.39),.17+.8*glow);
	horizon = mix(horizon,vec3(.69,.78,.86)+.14*glow,silver);
	vec3 sky = mix(horizon,vec3(.32,.43,.56),smoothstep(.0,.39,sky_elev));
	vec3 water = mix(vec3(.31,.57,.53),vec3(.069,.235,.269),smoothstep(.2,3.1,depth));
	water = mix(water,vec3(.037,.139,.198),smoothstep(3.0,10.0,depth));
	water *= .7+.46*max(0.0,dot(n,sun))+.26*c.a;
	float translucency = smoothstep(.0,.62,point.y)*(.54+.46*glint.a);
	water += vec3(.087,.25,.203)*breaking.x+vec3(.037,.126,.116)*translucency;
	float hull_shadow = 1.-smoothstep(.23,1.6,length(skiff/vec2(1.06,3.2)));
	hull_shadow = max(hull_shadow,1.-smoothstep(.68,1.65,length(bark/vec2(3.1,10.1))));
	hull_shadow = max(hull_shadow,1.-smoothstep(.36,1.59,length(run/vec2(2.56,6.1))));
	water *= 1.-.34*hull_shadow;
	// Warmth comes from the sky and a narrow path of glints. The body stays blue.
	vec3 col = mix(water,sky,fresnel*.77);
	col = mix(col,horizon,.59*smoothstep(30.,180.,distance_m));
	float gloss = pow(sunward,64.0)*.38+smoothstep(.985,.9997,sunward)*1.13;
	gloss *= (.61+.82*glint.a)*(1.-.9*hull_shadow);
	col += mix(vec3(1.,.665,.32),vec3(.92,.96,1.),silver)*(gloss+.052*glow);
	float churn = (a.a*.4+b.a*.22+c.a*.38)-.5;
	float lace = 1.0-smoothstep(.015,.37,min(a.b,b.b*1.5)+.53*churn);
	float front = smoothstep(.32,.82,breaking.x+churn*.84);
	float wash = 1.0-smoothstep(.015,.185,depth+churn*.31);
	float trail = breaking.w;
	trail *= smoothstep(0.,3.,s)*(1.-smoothstep(11.,19.,s));
	float caps = smoothstep(.36,.58,point.y+churn*.63)*smoothstep(20.,40.,s);
	float foam = max(max(front,wash),max(trail*.78,caps*.8));
	float chafe = length(skiff/vec2(.59,2.76))-.12*churn;
	foam = max(foam,.47*(1.-smoothstep(.0,.41,abs(chafe-1.13))));
	// White water breaks on the same reefs the helm has to avoid.
	if (speed>.01) {
		// A pair of current seams bracket the reefs. Broken glints and strands
		// of airborne salt travel down each one at the measured running speed.
		float x = abs(p.x-channels.x)<abs(p.x-channels.y) ? p.x-channels.x : p.x-channels.y;
		float gate = smoothstep(52.,88.,-p.y)*(1.-smoothstep(236.,267.,-p.y));
		float drift_speed = p.y+t*9.;
		vec4 salt = texture(ripples,vec2(x*.109,drift_speed*.017));
		float off = abs(x+2.91*(salt.a-.5)+1.22*churn);
		float lift = (1.-smoothstep(1.6,7.5,off))*gate;
		float streak = smoothstep(.42,.61,salt.a*.72+glint.a*.28);
		col = mix(col,vec3(.57,.83,.85),lift*(.19+.31*streak));
		foam = max(foam,lift*.46*streak*(1.-smoothstep(.05,.62,salt.b)));
		float reefs = max(surge(p,reef_a,churn),max(surge(p,reef_b,churn),surge(p,reef_c,churn)));
		foam = max(foam,reefs*.95);
		float wake_length = 2.0+speed*3.5;
		float stern = smoothstep(-wake_length,-3.,run.y)*(1.-smoothstep(1.0,6.0,run.y));
		float opening = 2.05-.29*run.y;
		float wings = 1.-smoothstep(.16,1.18+max(.0,-.06*run.y),abs(abs(run.x)-opening+.9*churn));
		float boil = (1.-smoothstep(.6,opening+.75,abs(run.x)))*.48;
		foam = max(foam,max(wings,boil)*stern*smoothstep(.0,4.,speed));
		float traces = max(escort_wake(p,port,churn),escort_wake(p,starboard,churn));
		foam = max(foam,traces*.81);
	}
	float d = length(p-feet.xy);
	float ripple = (1.0-smoothstep(.01,.105,abs(d-feet.z)))*feet.w;
	foam = max(foam,ripple*.84);
	foam *= (.49+.38*lace+.33*smoothstep(-.1,.21,churn))*mix(.35,1.,near_view);
	vec3 pearl = mix(vec3(.67,.80,.79),vec3(1.0,.92,.76),.27+glow*.57);
	col = mix(col,pearl,clamp(foam,.0,1.));
	col *= 1.-.26*hull_shadow;
	// Atmospheric perspective across the strait.
	col = mix(col,horizon,smoothstep(56.,660.,distance_m)*.84);
	ALBEDO = OUTPUT_IS_SRGB ? col : pow(max(col,vec3(.0)),vec3(2.2));
	ALPHA = smoothstep(-.014,.047,depth)*clamp(.16+.8*smoothstep(.0,1.4,depth)+.62*fresnel+foam,.0,1.);
}
