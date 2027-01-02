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

// Paint broad planes first. Short broken diagonal strokes follow each
// garment's own warp, so the pattern never swims when a joint moves.
void fragment(){
	vec3 pack=texture(orm,UV,.68).rgb;
	vec3 n=texture(detail,UV,.67).rgb;
	vec2 flow=vec2(.0024,.00081)*(.84+n.g*.35);
	vec3 broad=texture(base,UV,1.63).rgb*.45+
		texture(base,UV-flow,1.0).rgb*.27+
		texture(base,UV+flow,1.0).rgb*.28;
	vec3 fine=texture(base,UV).rgb;
	vec3 pigment=mix(broad,fine,.14+skin*.42)*dye;
	float luma=dot(pigment,vec3(.27,.59,.14));
	float cloth=wool*(1.-smoothstep(.13,.5,pack.b))*smoothstep(.025,.12,luma);
	vec3 dyed=mix(pigment,livery*(.42+2.5*luma),cloth*.9);
	float tone=dot(dyed,vec3(.29,.55,.16));
	float plane=.065+.19*smoothstep(.075,.125,tone)+.17*smoothstep(.245,.29,tone)+.23*smoothstep(.39,.45,tone)+.29*smoothstep(.66,.73,tone);
	vec3 wash=dyed*clamp(plane/max(tone,.001),.62,1.26);
	// Consistent warm umber base to the face, deep cool base to armour.
	vec3 dark=mix(vec3(.037,.014,.033),vec3(.106,.035,.025),skin);
	vec3 colour=mix(wash*.91,dyed,.17+skin*.41)*vec3(1.04,.94,.91)*(1.-skin*.22);
	float edge=smoothstep(.065,.32,abs(dot(VIEW,NORMAL)));
	float accent=clamp(2.6*(n.g-.5),-.27,.32);
	ALBEDO=mix(dark,colour*(1.+accent*.51),.23+.77*edge);
	METALLIC=metal*pack.b;
	ROUGHNESS=.65+pack.g*.31;
	NORMAL_MAP=n;
	NORMAL_MAP_DEPTH=mix(.28,.19,skin);
}
#include "res://characters/gilt.gdshaderinc"
