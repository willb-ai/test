shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

#include "res://sea/swell.gdshaderinc"
uniform float sea_time;
uniform vec4 furrow;
uniform bool second_line=false;
uniform sampler2D sand : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D damp : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D ripples : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D grass : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D leaf_litter : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D pebbles : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D cliff : source_color, filter_linear_mipmap, repeat_enable;
varying vec3 pos;
varying vec3 ground_normal;
varying vec3 splat;

void vertex() {
	pos = VERTEX;
	ground_normal = NORMAL;
	splat = COLOR.rgb;
}

void fragment() {
	vec2 p = pos.xz;
	float slope = 1.0 - ground_normal.y;
	vec2 grain = vec2(0.89*p.x + 0.46*p.y, 0.89*p.y - 0.46*p.x);
	vec3 washed = texture(damp,grain*.092).rgb;
	float patchiness = texture(grass, p * .034).r - (OUTPUT_IS_SRGB ? .6 : .33);
	float edge = pos.y + patchiness * .09;
	float swash = 0.;
	float wet = 1.0 - smoothstep(.30,.49,edge);
	if (edge < .57 && abs(p.x)<75.) {
		float current=runup_at(p.x,sea_time);
		float prior=runup_at(p.x,sea_time-.92);
		float reach=max(current,prior);
		float front=p.y+.18*patchiness+.041*sin(12.7*p.x);
		swash=1.-smoothstep(reach-.29,reach+.49,front);
		wet*=.58+.42*swash;
	}
	float moist = 1.0 - smoothstep(.51, 1.04, edge);
	vec2 uv = grain * .288 + .082 * sin(grain.yx*.96) + patchiness*.17;
	vec3 beach = texture(sand,uv).rgb;
	beach = mix(beach,texture(sand,p*.112).rgb,.37);
	beach *= 1.0 + patchiness * .58;
	beach = mix(beach, washed * vec3(1.23,1.22,1.28), .27*moist + .57*wet);
	vec3 scrub = texture(grass,p*.216).rgb * vec3(.90,.91,.65);
	vec3 jungle = texture(leaf_litter,grain*.212).rgb * vec3(.82,.98,.68);
	vec3 ground = mix(scrub, jungle, splat.b);
	float greenery = smoothstep(.08, .94, splat.r + patchiness * 1.45);
	vec3 c = mix(beach,ground,greenery);
	vec3 grit = texture(pebbles,grain*.53).rgb;
	c = mix(c,grit, .50*smoothstep(.12,.29,patchiness)*(1.0-wet));
	vec3 rock = texture(cliff,vec2(p.x+p.y*.75,pos.y+p.y*.2)*.082).rgb;
	c = mix(c,rock,smoothstep(.13,.38,slope + .2*patchiness));
	// Comb shadow through the sand, interrupted by scuffing near the tide.
	float comb=sin((.84*grain.y+.16*grain.x)*29.+5.*patchiness+1.1*sin(grain.x*3.));
	float fine=(1.-smoothstep(.025,.165,length(fwidth(grain))))*(1.-greenery);
	c *= 1.+.047*fine*comb;
	c *= 1.-.155*swash;
	float rim=0.;
	if (furrow.w>0. && p.y>4.8 && p.y<9.3) {
		vec4 line=(second_line && p.y<6.)?vec4(1.8,5.1,1.,3.):furrow;
		float along=(p.x-line.x)*line.z;
		float delta=p.y-line.y+.013*sin(4.*along)+.005*sin(14.*along)+.016*patchiness;
		float cut=length(vec2(max(-along,along-line.w),delta)*vec2(step(0.,max(-along,along-line.w)),1.));
		float bead=.05+(.45-beach.g)*.027+.007*sin(55.*along);
		float split=1.-smoothstep(bead*.38,bead,cut);
		float lip=1.-smoothstep(.0,.046,abs(cut-bead));
		rim=lip*sign(delta);
		c*=1.+.29*lip-.81*split;
	}
	ALBEDO = c * splat.g * .86;
	ROUGHNESS = mix(.89,.21,wet);
	SPECULAR = .21+.20*wet;
	vec2 n = texture(ripples,p*.14+patchiness*.031).rg*2.0-1.0;
	// Keep the mirror in the last few inches broken by the sand underneath.
	vec3 perturb = vec3(n.x,0.,n.y+rim*35.);
	NORMAL = normalize(NORMAL + mat3(VIEW_MATRIX)*perturb*mix(.015,.084,wet));
}
