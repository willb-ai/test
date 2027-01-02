shader_type spatial;
render_mode cull_disabled;

uniform sampler2D base : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D detail : hint_normal, filter_linear_mipmap;
uniform sampler2D orm : filter_linear_mipmap;
uniform vec3 dye : source_color = vec3(1.);
uniform float metal = .57;
uniform float skin = 0.;
uniform float wool = 0.;
uniform vec3 livery : source_color = vec3(1.);

void fragment() {
	vec3 pigment = texture(base,UV).rgb;
	vec3 pbr = texture(orm,UV).rgb;
	vec3 n = texture(detail,UV).xyz;
	// Preserve local structure at the lips and eyes. Soften the small
	// creases in armour and fabric into longer broken strokes.
	vec3 stroke = texture(base, UV + vec2(.00145,.00053)*(n.g-.5), .85).rgb;
	vec3 hue = mix(pigment,stroke,mix(.45,.11,skin))*dye;
	float value = dot(hue,vec3(.28,.58,.14));
	// Separate dyed wool from studs and the dark leather and mail beneath.
	float area = wool * (1.-smoothstep(.09,.4,pbr.b)) * smoothstep(.025,.085,value);
	hue = mix(hue,livery * (.32+3.16*value),area*.8);
	vec3 under = mix(vec3(.017,.008,.018),vec3(.071,.026,.019),skin);
	float plane = smoothstep(.011,.185,value);
	ALBEDO = max(mix(hue*.71+under*.26,hue*vec3(1.085,1.,.93),plane),vec3(.004,.002,.006));
	ROUGHNESS = mix(.46,.94,pbr.g);
	METALLIC = metal * pbr.b;
	NORMAL_MAP = n;
	NORMAL_MAP_DEPTH = mix(.5,.36,skin);
}
#include "res://characters/gilt.gdshaderinc"
