shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform float gust = 0.0;
varying float temperature;
varying float intensity;

void vertex(){
	float seed = COLOR.r*46.71;
	float layer = COLOR.g;
	float t = TIME*(1.0+.2*sin(seed)) + seed;
	float s = UV.y;
	vec3 pos = VERTEX;
	intensity = 1.;
	if(layer < .3) {
		// Wick pinned to each log. Each ribbon has its own frequency, feeding
		// several rolling tongues towards the centre of the fire.
		float height = .81 + .22*sin(t*5.36) + .12*sin(t*8.3+seed);
		float turn = 2.7*sin(t*1.67+s*2.2)+seed;
		float roll = sin(s*7.-t*5.)*.52 + sin(s*13.-t*8.+seed)*.27;
		float w = COLOR.b*(.47 + .58*sin(pow(s,.6)*3.14))*(1.-s*.96);
		pos.y += s * COLOR.a * height;
		pos.xz *= 1.0 - .62*s;
		pos.xz += vec2(cos(turn),sin(turn))*UV.x*w;
		pos.x += (.18+.10*sin(TIME*2.4)+.19*roll+gust*.4)*s*s;
		pos.z += (.10*sin(t*4.3-s*8.)+.06*cos(s*5.-t*3.))*s;
		temperature = .98 - s*.83 + .11*roll;
		intensity = 1.0-s*.37;
	} else if(layer < .7) {
		float age=fract(t*.56);
		vec3 p = vec3(1.0,0.0,.38) * age * age * (.8+.4*sin(seed));
		p.y = age*(.85+COLOR.b*2.3);
		p.xz += vec2(cos(t*3.),sin(t*4.+seed))*.17*age;
		pos += p + vec3(UV.x*.012,s*.036,0.);
		intensity = (1.-age)*smoothstep(0.,.23,age)*(.85 + gust*.6);
		temperature = .7 + sin(seed)*.21;
	} else {
		temperature = .50 + sin(t*5.)*.10 + gust*.32;
		intensity = .75;
	}
	VERTEX = pos;
}

void fragment() {
	float side = max(0.,1.-UV.x*UV.x);
	float t = temperature * side;
	vec3 c = mix(vec3(.71,.085,.004), vec3(1.,.50,.078), smoothstep(.14,.67,t));
	c = mix(c, vec3(1.0,.94,.68),smoothstep(.61,.98,t));
	float fade = 1.0-smoothstep(.76,1.,UV.y);
	ALBEDO = c;
	ALPHA = intensity*side*fade;
}
