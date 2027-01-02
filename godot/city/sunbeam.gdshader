shader_type spatial;
render_mode blend_add, depth_draw_never, cull_disabled, unshaded, fog_disabled;
uniform sampler2D grain : filter_linear_mipmap, repeat_enable;
void vertex() {
	// Rising westward, the same slope as the key through the gallery.
	VERTEX.x += .32 * 7.3 * (UV.y-.5);
	VERTEX.z += 7.3 * (UV.y-.5);
}
void fragment() {
	float falloff = sin(UV.y*3.141593);
	float fringe = smoothstep(.0,.16,min(UV.x,1.-UV.x));
	float ripple = texture(grain,vec2(UV.x*.74-TIME*.003,UV.y*.038)).g;
	ALBEDO = vec3(1.,.617,.283);
	ALPHA = fringe * falloff * (.018+.095*ripple);
}
