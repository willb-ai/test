shader_type spatial;
render_mode cull_disabled;
uniform sampler2D linen : source_color,filter_linear_mipmap,repeat_enable;
uniform float shift;
void vertex() {
	float drop = UV.y;
	VERTEX.z += sin(UV.x*22.+shift)*.053 + sin(UV.x*12.+shift+TIME*.65)*drop*.047;
	VERTEX.y += .021*sin(UV.x*11.+shift)*drop;
	NORMAL = normalize(NORMAL + vec3(-.65*cos(UV.x*22.+shift),0.,0.));
}
void fragment(){
	vec2 p = UV;
	float edge = min(p.x,1.-p.x);
	float border = (1.-step(.072,edge))*step(.027,edge);
	float golden = 1.-step(.009,abs(edge-.105));
	vec2 repeat_uv = vec2(p.x*4.,p.y*12.);
	vec2 tile = abs(fract(repeat_uv)-.5);
	float key = floor(tile.x*6.)+floor(tile.y*6.);
	float knot = 1.-step(.5,abs(key-2.));
	float row = step(.79,p.y)*(1.-step(.94,p.y));
	float lozenge = abs(p.x-.5)*1.7+abs(p.y-.5)*3.8;
	float diamond = (1.-step(.12,abs(lozenge-.41))) + (1.-step(.16,lozenge));
	vec3 cloth = mix(vec3(.095,.004,.012),vec3(.175,.013,.018),knot*.5);
	vec3 deep = mix(cloth,vec3(.012,.012,.021),min(1.,border+row));
	float gold = min(1.,golden + row*knot + diamond*.75 + border*knot);
	vec3 weave = texture(linen,p*vec2(1.,3.)).rgb;
	ALBEDO = mix(deep,vec3(.57,.27,.059),gold)*(.66+weave*.97);
	ROUGHNESS = .92-.26*gold;
	METALLIC = gold*.27;
}
