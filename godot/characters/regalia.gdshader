shader_type spatial;
render_mode cull_disabled;
uniform float metal = .44;
uniform bool srgb = false;
void fragment(){
	vec3 dye=COLOR.rgb;
	if(OUTPUT_IS_SRGB && !srgb) dye=sqrt(dye);
	if(!OUTPUT_IS_SRGB && srgb) dye*=dye;
	float y=dot(dye,vec3(.31,.53,.16));
	float ink=smoothstep(.065,.31,abs(dot(NORMAL,VIEW)));
	ALBEDO=mix(vec3(.026,.009,.023),dye*vec3(1.,.92,.86),.3+.7*ink);
	ROUGHNESS=.84-metal*.58;
	METALLIC=metal*smoothstep(.12,.55,y);
}
#include "res://characters/gilt.gdshaderinc"
