shader_type spatial;
render_mode cull_disabled;
uniform float metal = .44;
uniform bool srgb = false;
uniform bool textile = false;
uniform sampler2D flax : filter_linear_mipmap_anisotropic, repeat_enable;
varying float tooth;
void fragment(){
	vec3 dye=COLOR.rgb;
	if(OUTPUT_IS_SRGB && !srgb) dye=sqrt(dye);
	if(!OUTPUT_IS_SRGB && srgb) dye*=dye;
	float y=dot(dye,vec3(.31,.53,.16));
	float ink=smoothstep(.0,.69,abs(dot(NORMAL,VIEW)));
	// Restrict the fine worn nap to fitted garments. The same shader is
	// also used by distant army ranks with no textile atlas bound.
	tooth=0.;
	if(textile){
		tooth=clamp(texture(flax,UV*vec2(2.53,1.27),.47).g-.716,-.14,.14);
		// Linen warp catches light across the cloth. The raised courses
		// of the armour take a cooler, wider enamel reflection.
		float steel=smoothstep(.093,.19,y)*(1.-smoothstep(.016,.058,abs(dye.b-dye.r)));
		dye*=1.+tooth*(1.14-.83*steel);
		dye+=vec3(.042,.058,.077)*steel*ink*ink;
	}
	ALBEDO=mix(vec3(.026,.009,.023),dye*vec3(1.,.92,.86),.72+.28*ink);
	ROUGHNESS=.84-metal*.58+tooth;
	METALLIC=metal*smoothstep(.12,.55,y);
}
#include "res://characters/gilt.gdshaderinc"
