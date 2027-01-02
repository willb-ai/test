shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, depth_prepass_alpha;
uniform sampler2D cloud : repeat_enable, filter_linear_mipmap;
uniform float reveal;
uniform bool glimpse;
uniform float age;
varying vec3 local;

void vertex() {
	local = VERTEX;
}

// The casting has two faces. A band of almond-shaped settings on either
// face looks out past the fluted gold rims as the axle comes round.
void fragment() {
	float turn = UV.x;
	vec2 arc = vec2((fract(turn)-.5)*2.15, UV.y);
	float radius = length(arc);
	float edge = abs(arc.y);
	float aa = clamp(fwidth(arc.y), .014,.15);
	float ribs = smoothstep(.63,.74,edge)-smoothstep(.87,.95,edge);
	float patina = texture(cloud,vec2(.032*turn,edge*.022)).r;
	float light = pow(abs(dot(normalize(NORMAL),normalize(vec3(.17,.96,.20)))),5.);
	float fire = .5+.5*sin(turn*1.4-age*.64);
	vec3 gilt = mix(vec3(.46,.123,.036),vec3(1.25,.83,.32),patina*.71+fire*.29);
	vec3 col = vec3(.19,.077,.071)*(.52+patina);
	col += gilt*(ribs*(.24+light*2.2)+.36*light+smoothstep(.94,1.,edge)*.95);
	col += gilt*(1.-smoothstep(0.,aa+.018,abs(edge-.57)))*.76;

	float lid = abs(arc.y)+.51*pow(abs(arc.x),1.52);
	float pupil = smoothstep(.13,.13+aa,radius);
	float awake = smoothstep(.28,.93,reveal+.18*sin(turn*.63-age*.64));
	vec3 iris = mix(gilt*.82,vec3(1.9,1.42,.61),smoothstep(.30,.33+aa,radius));
	col += (1.-smoothstep(.038,.038+aa,abs(lid-.39)))*gilt;
	col = mix(col,iris*pupil,awake*(1.-smoothstep(.39,.39+aa,lid)));
	col += vec3(1.,.86,.48)*awake*(1.-smoothstep(.025,.025+aa,length(arc-vec2(-.11,.08))));
	// The inside wall catches glancing, broken rays from the source.
	col += gilt*pow(.5+.5*cos(6.283*turn),16.)*.41*(1.-abs(NORMAL.z));
	ALBEDO = col*mix(.3,1.,reveal);
	float partial = smoothstep(.1,.76,local.y/16.+.17*local.x/16.);
	ALPHA = glimpse ? partial*reveal*.68 : smoothstep(.06,.58,reveal);
}
