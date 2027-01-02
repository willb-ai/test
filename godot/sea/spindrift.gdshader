shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, fog_disabled;

#include "res://sea/swell.gdshaderinc"

uniform sampler2D bubbles : filter_linear_mipmap, repeat_enable;
uniform float clock;
uniform vec4 dinghy = vec4(0.,-4000.,0.,1.);
varying vec2 flow;
varying vec2 fade;
varying float lightness;

// Small adjacent curtains launch from the same crest, arch out over the
// face and fall back into it. Invert the phase only at each strip's centre
// so a modulo wrap cannot drag a triangle from one breaker to the next.
void vertex() {
	vec4 seed = INSTANCE_CUSTOM;
	vec3 origin = MODEL_MATRIX[3].xyz;
	float across = origin.x;
	float t = clock;
	float phi = swell_phase(across,t);
	float ridge = 2.1+mod(-phi-.35*2.1,TAU)/.35;
	float sign_z = origin.z< -100. ? 1. : -1.;
	bool mist = seed.w>.5;
	float x = across;
	if (!mist) x += (UV.x-.5)*(.66+.67*seed.z);
	float s = ridge+(phi-swell_phase(x,t))/.35;
	float shore = origin.z;
	vec2 f;
	float h = bore_height(x,s,t,f);
	float crest = smoothstep(2.4,6.6,ridge)*(1.-smoothstep(12.,18.,ridge));
	float energy = .59+.25*sin(1.66*across-1.57*t)+.16*sin(3.73*across+4.63*t);
	float scale = crest*energy;
	float light = .0;
	float alpha = .0;
	vec3 delta = vec3(0.);
	if (!mist) {
		float u = UV.y;
		float reach = u*(1.25+.49*seed.x)*(.54+.73*scale);
		float arc = (1.25*u-2.46*u*u)*scale;
		h += arc-.054+.04*sin(17.*x+6.1*t)*scale;
		s -= reach;
		light = .28+.6*scale+.24*(1.-u);
		alpha = crest*mix(.21,.91,energy);
		flow = vec2(x*.39,reach*.35-t*.59)+seed.xy;
	} else {
		// Salt lifted from the lip follows a short ballistic arc. The
		// footprint expands downwind as the droplets fall.
		float age = fract(t*(1.4+.66*seed.x)+seed.z);
		float travel = .11+age*(.89+.76*seed.y);
		h += scale*(age*(1.51+.73*seed.x)-2.96*age*age);
		s -= travel;
		float radius = (.017+.064*seed.y*seed.y)*sqrt(scale);
		delta = INV_VIEW_MATRIX[0].xyz*((UV.x-.5)*radius) + INV_VIEW_MATRIX[1].xyz*((UV.y-.5)*radius*1.32);
		delta.x += (seed.x-.46)*age*.73;
		light = .88+.3*seed.z;
		alpha = crest*smoothstep(.37,.79,energy)*sin(age*PI);
		flow = seed.xy+UV*.059;
	}
	vec3 p = vec3(x,h,shore+sign_z*s)+delta;
	vec2 q = p.xz-dinghy.xy;
	vec2 along = vec2(dot(q,vec2(dinghy.w,-dinghy.z)),dot(q,dinghy.zw));
	alpha *= smoothstep(.85,1.1,length(along/vec2(1.,3.39)));
	alpha *= 1.-smoothstep(36.,100.,distance(CAMERA_POSITION_WORLD,p));
	VERTEX = p-origin;
	fade = vec2(alpha,seed.w);
	lightness = light;
}

void fragment() {
	vec4 foam = texture(bubbles,flow);
	float density = .73*foam.a-.37*foam.b+.37;
	float opacity = fade.x;
	if (fade.y<.5) {
		float shape = smoothstep(.0,.35,min(UV.x,1.-UV.x));
		shape *= smoothstep(.0,.16,UV.y)*(1.-smoothstep(.57,.99,UV.y+.19*(.5-density)));
		float lace = texture(bubbles,flow*3.3+vec2(.0,clock*.37)).a;
		opacity *= shape*smoothstep(.14,.8,density+.28*(lace-.5));
	} else {
		opacity *= 1.-smoothstep(.08,.5,length(UV-.5));
	}
	vec3 c = mix(vec3(.48,.73,.705),vec3(.98,.962,.91),clamp(lightness+density*.51-.28,.0,1.));
	ALBEDO = OUTPUT_IS_SRGB ? c : pow(c,vec3(2.2));
	ALPHA = opacity;
}
