shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_always, fog_disabled;

#include "res://sea/swell.gdshaderinc"

uniform sampler2D ripples : repeat_enable, filter_linear_mipmap;
uniform float clock;
uniform float silver = .0;
uniform float night = .0;
uniform float landing_z = -8000.;
uniform vec3 sun = vec3(-0.85, 0.17, -0.49);
uniform vec4 hull = vec4(0.0, -2000.0, 0.0, -1.0); // xz, direction
uniform float speed;
uniform vec4 caravel = vec4(0.,-4000.,0.,1.);
uniform vec4 dinghy = vec4(0.,-4000.,0.,1.);
uniform mat4 skiff_frame;
uniform float skiff_speed;
uniform vec4 port = vec4(0.,-4000.,0.,1.);
uniform vec4 starboard = vec4(0.,-4000.,0.,1.);
uniform vec4 feet = vec4(0.0, 500.0, 0.0, 0.0);
uniform vec4 blade_a = vec4(0.,500.,0.,0.);
uniform vec4 blade_b = vec4(0.,500.,0.,0.);
uniform vec3 reef_a;
uniform vec3 reef_b;
uniform vec3 reef_c;
varying vec3 point;
varying vec3 swell_normal;
varying vec4 breaking; // lip, runup, distance offshore, aerated tail
varying vec2 run;
varying vec2 channels;

float shore(float x) {
	return -65.0*smoothstep(75.0,115.0,abs(x))+90.*smoothstep(142.,164.,abs(x));
}

// Signed seaward distance at both ends of the passage. Keep in step with
// height_at() in sea.gd. Blend the crossing swell out before it breaks.
float surface(vec2 p, out vec4 f) {
	float s = min(shore(p.x)-p.y,p.y-landing_z);
	f = vec4(0.,0.,s,0.);
	float t = clock;
	float offshore = .0;
	if (s>12.) {
		offshore = .325*sin(.143*p.y+.054*p.x-1.24*t)
			+.145*sin(.214*p.y-.106*p.x-1.52*t+.7)
			+.083*sin(.29*p.x+.119*p.y-1.75*t)
			+.044*sin(.34*p.y-.27*p.x-2.1*t)
			+.029*sin(.61*p.y+.155*p.x-2.37*t);
		offshore *= 1.-smoothstep(340.,600.,s);
	}
	if (s>=31.) return offshore;
	vec2 surf;
	float bore = bore_height(p.x,s,t,surf);
	f.x = surf.x;
	f.w = surf.y;
	f.y = runup_at(p.x,t);
	return mix(bore,offshore,smoothstep(12.,31.,s));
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

// Invert the longboat loft from props_ships.js in her pitching local
// frame. A screen-space ellipse cuts through the sea beside a lifted bow.
float hull_contact(vec3 local) {
	float u = abs(local.z)/3.2;
	float y0 = -.32+.75*pow(u,5.);
	float freeboard = .55+.32*pow(u,2.5);
	float beam = .98*pow(max(.0,1.-(local.z>.0 ? 1. : .62)*pow(u,2.4)),.8);
	float section = clamp((local.y-y0)/(freeboard-y0),.0,1.);
	return max(y0-local.y,abs(local.x)-beam*sqrt(section));
}

float disturbance(vec2 p, vec4 ring, inout vec2 slope) {
	vec2 radial = p-ring.xy;
	float d = length(radial);
	float shift = d-ring.z;
	float power = ring.w*(1.-smoothstep(.02,.23,abs(shift)));
	slope += radial/max(.08,d)*power*sin(shift*26.)*.17;
	return power;
}

void fragment(){
	float t = clock;
	vec2 p = point.xz;
	float s = breaking.z;
	float depth = point.y+.08*s;
	vec2 skiff = alongside(p,dinghy);
	vec2 bark = alongside(p,caravel);
	float contact = 50.;
	if (abs(skiff.y)<3.36 && abs(skiff.x)<2.) {
		contact = hull_contact((skiff_frame*vec4(point,1.)).xyz);
		if (contact<-.024) discard;
	}
	vec3 eye = CAMERA_POSITION_WORLD-point;
	float distance_m = length(eye);
	vec3 v = normalize(eye);
	float near_view = 1.0-smoothstep(32.0,140.0,distance_m);
	// Convection carries the foam with a crest, then returns it with the backwash.
	vec2 drift = vec2(.16*t,.85*t+.27*sin(.8*t+.14*p.x));
	vec4 a = texture(ripples,(p+drift*vec2(-.6,-1.0))/17.0);
	vec4 b = texture(ripples,(p*mat2(vec2(.82,.57),vec2(-.57,.82))+drift*.71)/6.6);
	vec4 c = texture(ripples,(p-drift*.26)/41.0);
	// The small bubbles travel with a bore at 0.85/0.35 m/s. On the
	// strand they reverse with the actual returning sheet of water.
	vec2 swept = vec2(p.x-.11*t,s+2.43*t);
	vec2 strand = vec2(p.x-.057*t,s+.88*breaking.y);
	vec2 twist = (a.rg-.5)*.19 + (b.rg-.5)*.084;
	vec4 scud = texture(ripples,swept*vec2(.17,.31)+twist*.52);
	vec4 sand = texture(ripples,strand*vec2(.35,.32)+twist*.26);
	vec4 salt = mix(sand,scud,smoothstep(.4,5.,s));
	// Long reflected bands stretch across the wave rather than shimmering
	// at the pixel scale. Down-weight the smallest highlights at distance.
	vec2 bands = vec2(dot(p,vec2(.93,-.37)),dot(p,vec2(.37,.93)));
	vec4 glint = texture(ripples,(bands-drift)*vec2(.028,.204));
	vec2 g = (a.rg-.5)*.31 + (b.rg-.5)*.19 + (c.rg-.5)*.21;
	g *= mix(.13,.65,near_view)*mix(.32,1.0,smoothstep(.0,1.6,depth));
	g += (glint.rg-.5)*mix(.015,.072,near_view);
	float heel = disturbance(p,feet,g);
	if (abs(skiff.y)<7.) {
		heel = max(heel,disturbance(p,blade_a,g));
		heel = max(heel,disturbance(p,blade_b,g));
	}
	g += (salt.rg-.5)*.15*near_view*max(breaking.x,.6*(1.-smoothstep(.0,.21,depth)));
	vec3 n = normalize(swell_normal+vec3(g.x,.0,g.y));
	vec3 ref = reflect(-v,n);
	float fresnel = .036+.89*pow(1.0-clamp(dot(v,n),0.0,1.0),4.5);
	float sky_elev = max(.0,ref.y);
	float sunward = max(.0,dot(normalize(sun),ref));
	float glow = pow(sunward,9.0);
	vec3 horizon = mix(vec3(.67,.74,.76),vec3(1.,.79,.49),.14+.8*glow);
	horizon = mix(horizon,vec3(.69,.78,.86)+.14*glow,silver);
	vec3 sky = mix(horizon,vec3(.32,.43,.56),smoothstep(.0,.39,sky_elev));
	vec3 water = mix(vec3(.23,.49,.434),vec3(.084,.287,.304),smoothstep(.095,2.34,depth));
	water = mix(water,vec3(.042,.142,.208),smoothstep(1.3,7.0,depth));
	water *= .7+.46*max(0.0,dot(n,sun))+.26*c.a;
	// Light through the narrowing green face, with a darker band
	// beneath the spilling edge. Let the offshore troughs stay indigo.
	float sheet = smoothstep(.01,.71,point.y)*(.58+.42*glint.a);
	float facet = smoothstep(.0,.26,abs(n.z));
	water += vec3(.089,.26,.197)*sheet*(.71+facet);
	water *= 1.-.35*facet*(1.-sheet)*smoothstep(.05,.65,depth);
	water += vec3(.09,.133,.12)*breaking.w;
	float hull_shadow = 1.-smoothstep(.23,1.6,length(skiff/vec2(1.06,3.2)));
	hull_shadow = max(hull_shadow,1.-smoothstep(.68,1.65,length(bark/vec2(3.1,10.1))));
	hull_shadow = max(hull_shadow,1.-smoothstep(.36,1.59,length(run/vec2(2.56,6.1))));
	water *= 1.-.34*hull_shadow;
	// Warmth comes from the sky and a narrow path of glints. The body stays blue.
	vec3 col = mix(water,sky,fresnel*.73);
	col = mix(col,horizon,.59*smoothstep(30.,180.,distance_m));
	float gloss = pow(sunward,79.0)*.31+smoothstep(.99,.99991,sunward)*.97;
	gloss += .36*smoothstep(.999,.9998,sunward);
	gloss *= (.61+.82*glint.a)*(1.-.9*hull_shadow);
	col += mix(vec3(1.,.665,.32),vec3(.92,.96,1.),silver)*(gloss+.052*glow);
	// Reflect the ship's timber and her great sail, broken by the same
	// normals that catch the sun. Occlusion is strongest near the keel.
	vec2 axis = normalize(ref.xz+vec2(.0001));
	vec2 bearing = caravel.xy-p;
	float ray = dot(bearing,axis);
	if (ray>.0 && ray<66.) {
		float breadth = length(bearing-ray*axis);
		float span = 3.2+6.8*abs(dot(axis,vec2(-caravel.w,caravel.z)));
		float altitude = max(.0,point.y+ray*ref.y);
		float reflection = (1.-smoothstep(.6*span,span,breadth))*(1.-smoothstep(2.1,5.,altitude));
		float square_sail = (1.-smoothstep(2.91,5.14,breadth))*smoothstep(5.,7.,altitude)*(1.-smoothstep(12.,15.,altitude));
		float scatter = smoothstep(.0,2.4,ray)*(1.-smoothstep(22.,66.,ray))*smoothstep(-.14,.025,ref.y);
		col = mix(col,vec3(.088,.114,.11),reflection*.65*scatter);
		col = mix(col,vec3(.64,.47,.31),square_sail*.33*scatter);
	}

	// Torn crests, fingers of foam in the wash, then loose concentrations
	// of bubbles trailing seawards. No wrapping phase is interpolated.
	float churn = (.31*a.a+.28*b.a+.16*c.a+.25*salt.a)-.5;
	float flecks = (salt.a-.5)+.46*(scud.a-.5)+.62*churn;
	float lace = 1.-smoothstep(.055,.48,salt.b+.48*b.b-.76*churn);
	float aerated = smoothstep(-.13,.34,flecks);
	float density = .17+.44*lace+.58*aerated;
	float front = smoothstep(.39,.91,breaking.x+.39*flecks);
	float wash = 1.-smoothstep(.014,.126,depth+.11*flecks);
	float edge = 1.-smoothstep(.006,.038,abs(depth-.035-.026*churn));
	float trail = breaking.w*(.41+.59*aerated);
	float caps = smoothstep(.38,.62,point.y+churn*.63)*smoothstep(20.,40.,s);
	float foam = max(max(front,wash),max(trail*.73,caps*.81));
	float chafe = 1.-smoothstep(.03,.34,contact+.51*churn);
	float speed_fold = smoothstep(.16,2.5,abs(skiff_speed));
	float ahead = sign(skiff_speed)*skiff.y;
	float eddy = abs(abs(skiff.x)-.69+.22*ahead+.74*churn);
	float bow = (1.-smoothstep(.04,.56,eddy))*smoothstep(-10.,.0,ahead)*(1.-smoothstep(.2,2.72,ahead));
	foam = max(foam,max((.45+.53*speed_fold)*chafe,.85*speed_fold*bow));
	// White water breaks on the same reefs the helm has to avoid.
	if (speed>.01) {
		// A pair of current seams bracket the reefs. Broken glints and strands
		// of airborne salt travel down each one at the measured running speed.
		float x = abs(p.x-channels.x)<abs(p.x-channels.y) ? p.x-channels.x : p.x-channels.y;
		float gate = smoothstep(52.,88.,-p.y)*(1.-smoothstep(236.,267.,-p.y));
		float drift_speed = p.y+t*9.;
		vec4 seam = texture(ripples,vec2(x*.109,drift_speed*.017));
		float off = abs(x+2.91*(seam.a-.5)+1.22*churn);
		float lift = (1.-smoothstep(1.6,7.5,off))*gate;
		float streak = smoothstep(.42,.61,seam.a*.72+glint.a*.28);
		col = mix(col,vec3(.57,.83,.85),lift*(.19+.31*streak));
		foam = max(foam,lift*.46*streak*(1.-smoothstep(.05,.62,seam.b)));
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
	// Two pockets of wash around the basalt saddle that snags the flag.
	if (abs(p.x+15.)<3. && abs(p.y)<3.) {
		float rocks = min(length(p-vec2(-14.67,.46))-.47,length(p-vec2(-16.46,-1.13))-.46);
		float wrack = 1.-smoothstep(.0,.59,rocks+.42*flecks);
		foam = max(foam,wrack*(.34+.59*smoothstep(.0,.26,point.y)));
		col *= 1.-wrack*.32;
	}
	foam = max(foam,heel*.76);
	foam *= density*mix(.3,1.,near_view);
	foam = max(foam,.55*max(front,edge)*(.52+aerated));
	vec3 pearl = mix(vec3(.68,.78,.79),vec3(1.0,.936,.778),.26+glow*.53);
	pearl += vec3(.13,.13,.14)*max(front,edge)+.11*(b.a-.5);
	col = mix(col,pearl,clamp(foam,.0,1.));
	col *= 1.-.26*hull_shadow;
	// Atmospheric perspective across the strait.
	col = mix(col,horizon,smoothstep(56.,660.,distance_m)*.84);
	col *= mix(vec3(1.),vec3(.17,.227,.362),night);
	ALBEDO = OUTPUT_IS_SRGB ? col : pow(max(col,vec3(.0)),vec3(2.2));
	ALPHA = smoothstep(-.002,.024,depth)*clamp(.08+.82*smoothstep(.0,.92,depth)+.72*fresnel+foam,.0,1.);
	// Transparent shallows must not write depth over the spray and the flag.
	if (ALPHA < .012) { discard; }
}
