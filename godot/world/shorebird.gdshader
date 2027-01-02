shader_type spatial;
render_mode cull_disabled, unshaded;

uniform vec3 sun = vec3(-.823,.29,-.47);

varying vec3 paint;

mat2 joint(float angle) {
	float c = cos(angle), s = sin(angle);
	return mat2(vec2(c,s),vec2(-s,c));
}

void vertex() {
	float phase = INSTANCE_CUSTOM.x*TAU;
	float fly = INSTANCE_CUSTOM.y;
	float effort = INSTANCE_CUSTOM.z;
	float turn = INSTANCE_CUSTOM.w*2.-1.;
	if (UV2.y>.75) {
		// The resting mesh carries a second, unfolded wing in the UV sets.
		// Articulate the long primaries from tip to wrist to shoulder.
		vec3 p = vec3(UV,UV2.x);
		float side = sign(p.x);
		p.x = abs(p.x);
		float open = .075+effort*.63*sin(phase);
		float wrist = -.18+.6*effort*sin(phase-1.11);
		float hand = -.09+.34*effort*sin(phase-1.92);
		if (p.x>.414) {
			p.xy = joint(hand)*(p.xy-vec2(.414,.024))+vec2(.414,.024);
		}
		if (abs(UV.x)>.256) {
			p.xy = joint(wrist)*(p.xy-vec2(.256,.069))+vec2(.256,.069);
		}
		p.xy = joint(open)*(p.xy-vec2(.046,.013))+vec2(.046,.013);
		p.x *= side;
		float twist = open+smoothstep(.18,.31,abs(UV.x))*wrist+smoothstep(.36,.46,abs(UV.x))*hand;
		VERTEX = mix(VERTEX,p,fly);
		NORMAL = normalize(mix(NORMAL,vec3(-side*sin(twist),cos(twist),.05),fly));
	} else if (UV2.y>.45) {
		// Stretch the feet back after pushing off.
		vec2 hip = vec2(-.023,-.018);
		VERTEX.yz = hip + joint(fly*1.31)*(VERTEX.yz-hip);
	} else if (UV2.y>.24) {
		// Watch the tide between short glances over the shoulder.
		vec2 neck = vec2(.0,.112);
		VERTEX.xz = neck+joint(turn*(1.-fly))*(VERTEX.xz-neck);
		VERTEX.yz += vec2(-.043,.025)*fly;
	}
	// Warm light bleeds through both sets of primaries. Use the outward
	// normals before the renderer turns two-sided sheets toward the eye.
	vec3 n = normalize(MODEL_NORMAL_MATRIX*NORMAL);
	float light = max(.0,dot(n,sun));
	vec3 shadow = vec3(.39,.475,.525)+.1*n.y;
	vec3 bone = shadow + vec3(.59,.505,.388)*light;
	if (UV2.y>.75) bone += .12*fly;
	paint = COLOR.rgb * bone;
}

void fragment() {
	vec3 feather = paint;
	ALBEDO = OUTPUT_IS_SRGB ? feather : pow(feather,vec3(2.2));
}
