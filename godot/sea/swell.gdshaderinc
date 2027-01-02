// t is the sea clock. Positive runup is inland from the mean tideline.
// Keep this small part shared between the sea, the spray and the wet sand.
float swell_phase(float x, float t) {
	return .85*t + .57*sin(.072*x+.21*t) + .31*sin(.157*x-.29*t+.52)
		+ .144*sin(.49*x+.32*t+1.5);
}

float swell_power(float x, float t) {
	return .87+.13*sin(.187*t+.09*x)+.075*sin(.362*x-.37*t);
}

float runup_at(float x, float t) {
	float phase = swell_phase(x,t);
	float wash = .5+.5*cos(phase-1.19+.24*cos(phase-.46));
	float fingers = .16*sin(1.96*x+.62*t)+.09*sin(3.27*x-1.49*t);
	return -1.12+4.55*swell_power(x,t)*wash+fingers;
}

// In 7.4 seconds a pressure ridge travels the last 18 m. Shoaling steepens
// the forward face. At the toe it collapses into a sheet on an 8% grade.
float bore_height(float x, float s, float t, out vec2 whitewater) {
	float angle = swell_phase(x,t)+.35*s;
	float wave = .5+.5*cos(angle-.48*(1.-cos(angle)));
	float lip = wave*wave;
	lip *= lip;
	lip *= lip;
	float crest = swell_power(x,t)*(.72*lip+.29*wave)-.195;
	float flood = smoothstep(1.5,7.,s);
	float surf = flood*(1.-smoothstep(12.,21.,s));
	whitewater = surf*vec2(lip, smoothstep(.15,.9,cos(angle-1.17)));
	return mix(.08*runup_at(x,t),max(-.052*s,crest),flood);
}
