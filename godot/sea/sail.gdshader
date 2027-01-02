shader_type spatial;
render_mode cull_disabled;
uniform sampler2D weave : source_color, filter_linear_mipmap,repeat_enable;
uniform bool pennant = false;
uniform float spilling = 0.;
void vertex(){
	vec2 p = VERTEX.xy;
	float t = TIME*2.45;
	float flap = sin(.8*p.y+2.8*p.x+t)+.34*sin(p.y*3.0-p.x*4.4+t*1.72);
	if (pennant) {
		VERTEX.x += UV.x*(sin(9.*UV.x-t*3.)*.115+.23*sin(t));
		VERTEX.y += UV.x*.05*sin(t+5.*UV.x);
	} else {
		float loose = sin(3.14159*UV.x)*sin(3.14159*UV.y);
		VERTEX.z += loose*((.10+.1*spilling)*flap+.16*sin(t)-spilling*.98);
		NORMAL.x += .08*flap*loose;
		NORMAL = normalize(NORMAL);
	}
}
void fragment(){
	vec3 cloth = texture(weave,UV).rgb*COLOR.rgb;
	ALBEDO = cloth;
	ROUGHNESS = .91;
	EMISSION = cloth*.14;
}
