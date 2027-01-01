// Vertex-shader skeleton for the crowd. Every instance reads its state from two float textures (written by crowd.js):
//  uA: [x,y,z,yaw] [vx,vy,vz,stamp] [animA,animB,blendStart,blendDur] [phase,phaseRate,offset,amplitude] [slopeX,slopeZ,bowStart,bowHold + kind*1e5]
//  uB: [tunicA,tunicB,trim,skin] [arm,leg,hat,mantle] [opts1,opts2,pattern,metal] [shaftLen,height,girth,hair] [fireX,fireZ,fire,gaze]
export const WIDTH = 128; // instances per texture row; 5 texels each
export const ANIM = { idle: 0, guard: 1, march: 2, run: 3, flee: 3, panic: 4, kneel: 5, prostrate: 6, bow: 7, cheer: 8, sing: 9, wave: 10, sit: 11, carry: 12, sweep: 13, ride: 14, fight: 15, dance: 16, fall: 17, talk: 18, ready: 19, procession: 20, shoulder: 21, shoulderL: 22, stand: 1, pray: 5, h_idle: 30, h_walk: 31, h_gallop: 32 };
export const DATA_GLSL = `
uniform highp sampler2D uA, uB; uniform float uT; uniform vec4 uRep[10]; uniform vec4 uGaze;
vec4 tA(int id, int k){ return texelFetch(uA, ivec2((id % ${WIDTH}) * 5 + k, id / ${WIDTH}), 0); }
vec4 tB(int id, int k){ return texelFetch(uB, ivec2((id % ${WIDTH}) * 5 + k, id / ${WIDTH}), 0); }
vec3 unpackC(float f){ vec3 c = vec3(floor(f / 65536.), mod(floor(f / 256.), 256.), mod(f, 256.)) / 255.; return c * c * (c * .3 + .7); }
bool hasOpt(float o, vec4 m){ int i = int(o + .5); if (i == 0) return true; int w = i < 23 ? int(m.x + .5) : int(m.y + .5); int b = i < 23 ? i : i - 23; return ((w >> b) & 1) == 1; }
// people make room for the player, horses and anything registered with crowd.part(obj)
vec2 makeRoom(vec2 p){ for (int i = 0; i < 10; i++) { vec4 r = uRep[i]; if (r.w <= 0.) break; vec2 d = p - r.xy; float l = length(d); if (l < r.w) { float k = r.z + l * (r.w - r.z) / r.w; p = r.xy + (l > .01 ? d / l : vec2(1., 0.)) * k; } } return p; }
`;
const POSE = `
struct Pose { vec3 hip; vec3 tor; vec3 head; vec3 aL; vec3 aR; vec3 lL; vec3 lR; vec3 it; vec3 bd; float ank; };
Pose pmix(Pose a, Pose b, float t){ a.hip = mix(a.hip, b.hip, t); a.tor = mix(a.tor, b.tor, t); a.head = mix(a.head, b.head, t); a.aL = mix(a.aL, b.aL, t); a.aR = mix(a.aR, b.aR, t); a.lL = mix(a.lL, b.lL, t); a.lR = mix(a.lR, b.lR, t); a.it = mix(a.it, b.it, t); a.bd = mix(a.bd, b.bd, t); a.ank = mix(a.ank, b.ank, t); return a; }
mat3 RX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 RY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 RZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
// hip: offset | tor: pitch yaw roll | head: pitch yaw roll | arm: pitch raise elbow | leg: thigh spread knee | it: item pitch, roll, hand-held amount | bd: body pitch, yaw, height
Pose poseOf(int a, float ph, float off, float amp, float t0, int hold, bool shield, float rate){
  Pose P; P.hip = vec3(0.); P.tor = vec3(0.); P.head = vec3(0.); P.aL = vec3(-.03, .06, -.16); P.aR = P.aL; P.lL = vec3(0., .02, .02); P.lR = P.lL; P.it = vec3(0., 0., 1.); P.bd = vec3(0.); P.ank = 0.;
  float T = uT, A3rate = rate, o1 = off * 6.2831, b = sin(T * 1.25 + o1); P.it = hold == 1 ? vec3(0., .02, 1.) : hold == 2 ? vec3(.35, .12, 1.) : vec3(0., 0., 1.);
  bool walkArms = false;
  if (a == 0) { // at ease: breath, slow shift of weight, glances
    float s = smoothstep(-.35, .35, sin(T * .31 + o1 * 3.1)) * 2. - 1.; P.hip.x = .022 * s; P.tor = vec3(.02 + .012 * b, .05 * s, -.035 * s); P.lL.y = .03 + .03 * s; P.lR.y = .03 - .03 * s; P.lL.z = .02 + .10 * max(0., -s); P.lR.z = .02 + .10 * max(0., s); P.lL.x = -.05 * max(0., -s); P.lR.x = -.05 * max(0., s);
    float g = sin(T * .37 + o1 * 5.) ; P.head = vec3(.03 * b, .55 * smoothstep(.55, .9, g) - .5 * smoothstep(.6, .95, -g), 0.); P.aL.x += .03 * b; P.aR.x -= .03 * b;
  } else if (a == 1) { P.tor.x = -.035 + .008 * b; P.lL.y = P.lR.y = .045; P.head.x = -.03; P.aL = vec3(0., .05, -.1); P.aR = P.aL; }
  else if (a == 2 || a == 12 || a == 20 || a == 21 || a == 22) { // walk: amplitude follows ground speed so the feet do not skate
    float s = sin(ph), c = cos(ph), A = amp; P.lL.x = -A * s - .04; P.lR.x = A * s - .04; P.lL.z = .10 + 1.55 * A * pow(max(0., c), 1.4) + .12 * max(0., s); P.lR.z = .10 + 1.55 * A * pow(max(0., -c), 1.4) + .12 * max(0., -s);
    P.hip.y = -.85 * (1. - cos(A)) * s * s * .8; P.hip.x = .016 * c; P.tor = vec3(.05, .10 * s * A * 2., .015 * c); P.head = vec3(-.02, -.08 * s * A, 0.); P.aL = vec3(.85 * A * s - .05, .07, -.25 - .2 * max(0., -s)); P.aR = vec3(-.85 * A * s - .05, .07, -.25 - .2 * max(0., s)); P.ank = 0.; walkArms = true;
    if (a == 12) { P.tor.x = .48; P.head.x = .05; P.aL = vec3(-1.15, .06, -2.1); P.aR = P.aL; P.hip.y -= .03; walkArms = false; }
    if (a > 20) { // a pole on one shoulder: that arm up and round it, the neck bent from it, the back straight, short steps and soft knees; the free hand balances, or takes the next man's pole
      float q = a == 21 ? 1. : -1., st = 1. - smoothstep(.02, .2, abs(A3rate)), tr = .012 * sin(T * 9. + o1 * 3.) * st; vec3 up = vec3(-.66 + .03 * b, .10, -2.34), fr = vec3(mix(.45 * A * s * q - .05, -.10, st), .10, -.30);
      P.aR = q > 0. ? up : fr; P.aL = q > 0. ? fr : up; P.tor.x = .07 + .02 * off; P.tor.z = q * (.055 + .01 * b); P.head = vec3(.06, q * .10 + .5 * (off - .5) * st, q * .17); P.hip.x += q * .018;
      P.lL.z += .10 + tr; P.lR.z += .14 - tr; P.lL.x = mix(P.lL.x, -.10 - .10 * off, st); P.lR.x = mix(P.lR.x, .06 + .10 * off, st); P.lL.y = P.lR.y = .05 + .05 * st; P.hip.y -= .012; walkArms = false; }
    if (a == 20) { P.lL.z += .25 * max(0., c); P.lR.z += .25 * max(0., -c); P.tor.z = .05 * c; P.head.x = -.06; }
  } else if (a == 3 || a == 4) {
    float s = sin(ph), c = cos(ph), A = .95; P.lL.x = -A * s - .25; P.lR.x = A * s - .25; P.lL.z = .35 + 1.7 * pow(max(0., c), 1.2); P.lR.z = .35 + 1.7 * pow(max(0., -c), 1.2); P.hip.y = -.07 + .07 * abs(c); P.tor = vec3(.34, .22 * s, .05 * sin(o1)); P.head = vec3(-.2, .9 * smoothstep(.5, .9, sin(T * .9 + o1 * 7.)), 0.);
    P.aL = vec3(1.0 * s - .1, .14, -1.45); P.aR = vec3(-1.0 * s - .1, .14, -1.45); P.it = vec3(.9 + .25 * s, .2, 1.);
    if (a == 4) { float k = sin(T * 7. + o1), q = step(.45, off); P.aL = mix(P.aL, vec3(-2.5 + .35 * k, .45, -.5), q); P.aR = mix(P.aR, vec3(-2.4 - .35 * k, .4, -.6), 1. - q * .4); P.tor.x = .16; P.tor.z = .12 * sin(T * 3.1 + o1); }
  } else if (a == 5) { P.hip.y = -.43; P.lL = vec3(-.02, .06, 1.62); P.lR = P.lL; P.ank = 1.; P.tor.x = .10 + .01 * b; P.head.x = .38; P.aL = vec3(-.28, .02, -1.05); P.aR = P.aL; P.it = hold == 1 ? vec3(0., .02, 1.) : vec3(1.2, 0., 1.); }
  else if (a == 6) { P.hip = vec3(0., -.55, -.12); P.lL = vec3(-.72, .08, 2.35); P.lR = P.lL; P.ank = 1.; P.tor.x = 1.32 + .012 * b; P.head.x = .25; P.aL = vec3(-2.35, .12, -.35); P.aR = P.aL; P.it = vec3(1.57, 0., 1.); }
  else if (a == 7) { P.tor.x = .92 + .01 * b; P.hip.z = -.10; P.lL.x = P.lR.x = .07; P.head.x = .42; P.aL = vec3(-.72, .03, -.1); P.aR = P.aL; P.it = hold == 1 ? vec3(0., .02, 1.) : vec3(.9, .1, 1.); }
  else if (a == 8) { float w = T * (6.4 + off) + o1, j = max(0., sin(w)); P.hip.y = .10 * j - .03; P.lL.x = P.lR.x = -.18 * (1. - j); P.lL.z = P.lR.z = .36 * (1. - j); P.aL = vec3(-2.75 + .25 * sin(w + 1.), .22, -.25 - .35 * (1. - j)); P.aR = vec3(-2.85 - .2 * sin(w + .6), .18, -.2 - .3 * (1. - j)); P.head.x = -.28; P.tor.x = -.08; P.it = vec3(-.12 + .2 * sin(w), .05, 1.); }
  else if (a == 9) { // haylli: one body swaying, a stamp on the beat, palms rising on the long note
    float w = T * 1.9 + off * .7, s = sin(w), r = smoothstep(.1, .95, sin(w * .25)); P.hip.x = .075 * s; P.tor.z = -.075 * s; P.tor.y = .12 * s; P.lL.z = .05 + .42 * max(0., s) * step(.0, cos(w)); P.lR.z = .05 + .42 * max(0., -s) * step(0., -cos(w)); P.lL.x = -.5 * P.lL.z; P.lR.x = -.5 * P.lR.z; P.head = vec3(-.20 - .12 * r, .1 * s, .04 * s); P.aL = mix(vec3(-.35, .1, -1.0), vec3(-1.95, .35, -.75), r); P.aR = P.aL; }
  else if (a == 10) { float w = sin(T * 5. + o1); P.aR = vec3(-2.75, .35 + .28 * w, -.35 - .2 * w); P.tor = vec3(0., .1, .05 * w); P.head = vec3(-.1, 0., .05 * w); P.hip.y = .015 * abs(w); }
  else if (a == 11) { P.hip.y = -.73; P.lL = vec3(-1.45, .62, 2.1); P.lR = vec3(-1.45, .62, 2.1); P.tor.x = .16 + .01 * b; P.head = vec3(.12, .5 * smoothstep(.2, .9, sin(T * .3 + o1 * 4.)) - .25, 0.); P.aL = vec3(-.55, .12, -.75); P.aR = P.aL; P.it = vec3(1.3, .3, 1.); }
  else if (a == 13) { float s = sin(T * 2.6 + o1); P.tor = vec3(.38, .42 * s, 0.); P.head.x = .18; P.aR = vec3(-.55, .05, -.75); P.aL = vec3(-.85, -.25, -.55); P.lL = vec3(-.16, .1, .2); P.lR = vec3(.10, .08, .12); P.it = vec3(-.38, .18 + .35 * s, 1.); }
  else if (a == 14) { float s = sin(ph); P.lL = vec3(-.95, .46, .85); P.lR = P.lL; P.hip.y = .05 * s * amp; P.tor.x = .08 + .30 * amp * (.5 + .1 * s); P.aL = vec3(-.55, .05, -.75); P.aR = vec3(-.5, .22, -1.05); P.head.x = -.05 - .2 * amp; P.it = vec3(mix(.05, .28, amp), .05, 1.); }
  else if (a == 15) { float w = T * (2.3 + off) + o1 * 3., k = fract(w * .32), up = smoothstep(0., .45, k) - smoothstep(.5, .62, k), st = smoothstep(.45, .6, k) - smoothstep(.75, 1., k); P.hip = vec3(0., -.09, .16 * st); P.lL = vec3(-.5 - .15 * st, .1, .6); P.lR = vec3(.30, .1, .35); P.tor = vec3(.12 + .3 * st - .1 * up, .45 * up - .6 * st, 0.); P.aL = vec3(-.9, .1, -1.1); P.aR = vec3(-.5 - 2.1 * up - .6 * st, .2, -1.1 + .8 * st); P.it = hold == 1 ? vec3(1.45, .05, 1.) : vec3(.2 - 1.1 * up + 1.5 * st, 0., 1.); P.head.y = -P.tor.y * .8; }
  else if (a == 16) { float w = T * 3.1 + off * .6, s = sin(w), c = cos(w * .5); P.bd.y = .7 * c; P.hip.y = .07 * abs(s) - .04; P.lL = vec3(-.55 * max(0., s), .05, 1.1 * max(0., s)); P.lR = vec3(-.55 * max(0., -s), .05, 1.1 * max(0., -s)); P.tor.z = .12 * s; P.aL = vec3(-1.3 - .5 * s, .5, -.9); P.aR = vec3(-1.3 + .5 * s, .5, -.9); P.head.x = -.12; }
  else if (a == 17) { float k = clamp((T - t0) / (.75 + .35 * off), 0., 1.); k = k * k; float d = off < .5 ? 1. : -1.; P.bd.x = d * 1.52 * k; P.bd.z = .13 * k; P.bd.y = 1.4 * (off - .5) * k; P.lL = vec3(-.55 * k * step(0., -d) - .1, .15, .8 * k); P.lR = vec3(.06 * k, .12, .25 * k); P.aL = vec3(-1.9 * k, .5 * k, -.5); P.aR = vec3(-.5 * k, .9 * k, -.7); P.head = vec3(.1, .6 * k, 0.); P.it = vec3(1.5 * k * d, .5 * k, 1.); }
  else if (a == 18) { float s = sin(T * 1.9 + o1), q = sin(T * .8 + o1 * 2.); P.aR = vec3(-.55 - .35 * max(0., s), .18, -1.25 + .3 * s); P.aL = vec3(-.3 - .3 * max(0., -q), .1, -1.1 + .25 * q); P.tor = vec3(.05, .12 * q, 0.); P.head = vec3(.07 * s, .2 * q, .04 * s); P.it = vec3(.5, 0., 1.); }
  else if (a == 19) { P.hip.y = -.10; P.lL = vec3(-.48, .1, .62); P.lR = vec3(.28, .1, .4); P.tor = vec3(.16 + .015 * b, -.25, 0.); P.head.y = .22; P.aL = vec3(-.95, .08, -1.15); P.aR = vec3(-.35, .2, -1.25); P.it = hold == 1 ? vec3(1.36, .02, 1.) : vec3(.15, .1, 1.); }
  // carrying a weapon at rest overrides the free arm swing
  bool calm = a == 0 || a == 1 || a == 2 || a == 20 || a == 5 || a == 7;
  if (calm && hold == 1) { P.aR = vec3(-.34, .20, -1.12) ; }
  if (calm && hold == 2) { P.aR = vec3(a == 1 ? -.1 : P.aR.x * .4, .08, -1.35); }
  if (calm && shield) P.aL = vec3(-.30, .16, -1.18);
  if (hold == 3 && a != 13) { P.aR = vec3(-.9, .25, -1.5); P.it = vec3(.1, .12, 1.); } // torch held high
  return P;
}
`;
const PERSON = `
void crowdVertex(int id, inout vec3 p, inout vec3 n, vec4 A2, vec4 A3, vec4 A4, vec4 B2, vec4 B3, float headYaw){
  int part = int(aG.x + .5); int o1 = int(B2.x + .5), o2 = int(B2.y + .5); int hold = (((o1 >> 15) & 1) == 1 || ((o1 >> 19) & 1) == 1 || ((o2 >> 3) & 1) == 1) ? 1 : ((o1 >> 18) & 1) == 1 ? 3 : (((o1 >> 14) & 1) == 1 || ((o1 >> 16) & 1) == 1 || ((o2 >> 1) & 1) == 1) ? 2 : 0; bool sh = ((o1 >> 13) & 1) == 1 || ((o1 >> 22) & 1) == 1;
  float ph = A3.x + A3.y * (uT - tA(id, 1).w), bl = A2.w > 0. ? clamp((uT - A2.z) / A2.w, 0., 1.) : 1.; bl = bl * bl * (3. - 2. * bl);
  Pose P = poseOf(int((bl > 0. ? A2.y : A2.x) + .5), ph, A3.z, A3.w, A2.z, hold, sh, A3.y); if (bl > 0. && bl < 1.) P = pmix(poseOf(int(A2.x + .5), ph, A3.z, A3.w, A2.z, hold, sh, A3.y), P, bl);
  float kind = floor(A4.w / 1e5), hd = A4.w - kind * 1e5, bw = A4.w > 0. ? smoothstep(0., .9, uT - A4.z) * (1. - smoothstep(0., 1.3, uT - A4.z - hd)) : 0.; if (bw > 0.) P = pmix(P, poseOf(kind < .5 ? 7 : kind < 1.5 ? 5 : 6, ph, A3.z, A3.w, A2.z, hold, sh, A3.y), bw);
  P.head.y += headYaw * (1. - bw);
  if (part == 6 && hasOpt(15., B2) && p.y > .86) p.y = .85 + (p.y - .85) * B3.x; 
#ifdef CROWD_TINY
  // card: only silhouette-level motion survives at this distance
  float sq = 1. + P.hip.y / .9; p.y = p.y < .9 ? p.y * max(.12, sq) : p.y + P.hip.y; if (p.y > .9 + P.hip.y) { float q = p.y - .9 - P.hip.y; p.y = .9 + P.hip.y + q * cos(P.tor.x); p.z = q * sin(P.tor.x); } p.y += P.bd.z; p.y *= 1. - .85 * clamp(abs(P.bd.x) / 1.5, 0., 1.); p.z += .9 * sin(P.bd.x); return;
#endif
  mat3 T = RY(P.tor.y) * RX(P.tor.x) * RZ(P.tor.z); const vec3 Tp = vec3(0., .96, 0.);
  if (part == 4 || part == 5) {
    float s = part == 4 ? 1. : -1.; vec3 L = part == 4 ? P.lL : P.lR, K = vec3(s * .096, .47, 0.), H = vec3(s * .09, .89, 0.), F = vec3(s * .096, .075, 0.);
    float an = aH.z * mix(-(L.x + L.z) * .75, .95, P.ank); mat3 m = RX(an); p = F + m * (p - F); n = m * n; m = RX(L.z * aG.w); p = K + m * (p - K); n = m * n; m = RZ(s * L.y) * RX(L.x); p = H + m * (p - H); n = m * n;
  } else if (part == 1) { mat3 m = RY(P.head.y) * RX(P.head.x - P.tor.x * .35) * RZ(P.head.z); const vec3 N = vec3(0., 1.47, -.005); float w = smoothstep(1.41, 1.5, p.y); vec3 q = N + m * (p - N); p = mix(p, q, w); n = mix(n, m * n, w); p = Tp + T * (p - Tp); n = T * n; }
  else if (part == 2 || part == 3 || part == 6 || part == 7) {
    bool item = part > 5; float s = (part == 2 || part == 7) ? 1. : -1.; vec3 A = s > 0. ? P.aL : P.aR, E = vec3(s * .215, 1.12, 0.), S = vec3(s * .185, 1.385, 0.), hnd = vec3(s * .23, .85, .01); vec3 q = item ? hnd : p; float w1 = item ? 1. : aG.w, w2 = item ? 1. : aH.x;
    mat3 m = RX(A.z * w1); q = E + m * (q - E); vec3 k = m * n; m = RZ(s * A.y * w2) * RX(A.x * w2); q = S + m * (q - S); k = m * k; q = Tp + T * (q - Tp); k = T * k;
    if (item) { mat3 r = part == 6 ? RY(P.tor.y * .8) * RZ(-P.it.y) * RX(P.it.x) : RY(P.tor.y + .25) * RX(min(0., A.x + A.z + 1.45) * .5); vec3 d = p - hnd; if (part == 7) d.y -= .10; d.x += aG.w * 0.; p = q + r * d; n = r * n; } else { p = q; n = k; }
  } else {
    float w = part == 0 && aG.w > 0. ? 0. : smoothstep(.90, 1.12, p.y); if (part == 8) w = 1.;
    if (part == 0 && aG.w > 0.) { float lw = clamp(.5 + p.x * 3.4, 0., 1.), an = mix(P.lR.x, P.lL.x, lw); an = mix(an, p.z > 0. ? min(P.lL.x, P.lR.x) : max(P.lL.x, P.lR.x), .55); mat3 m = RX(an * aG.w * .92); const vec3 H = vec3(0., .91, 0.); p = H + m * (p - H); n = m * n; }
    if (part == 8) { float g = sin(uT * 2.1 + A3.z * 40. + p.x * 5.) * .5 + .5, sw = aG.w; p.z -= sw * (.05 + .10 * g * min(1., length(uWind)) + min(.35, length(tA(id, 1).xz) * .07)); p.x += sw * .035 * sin(uT * 2.7 + p.y * 6. + A3.z * 30.); p.z = mix(p.z, p.z + P.tor.x * .18 * sw, 1.); }
    mat3 m = RY(P.tor.y * w) * RX(P.tor.x * w) * RZ(P.tor.z * w); p = Tp + m * (p - Tp); n = m * n;
  }
  p += P.hip; if (P.bd.x != 0. || P.bd.y != 0. || P.bd.z != 0.) { mat3 m = RY(P.bd.y) * RX(P.bd.x); p = m * p; n = m * n; p.y += P.bd.z; }
}
`;
const HORSE = `
void crowdVertex(int id, inout vec3 p, inout vec3 n, vec4 A2, vec4 A3, vec4 A4, vec4 B2, vec4 B3, float headYaw){
  int part = int(aG.x + .5), a = int((uT - A2.z > A2.w * .5 ? A2.y : A2.x) + .5); float ph = A3.x + A3.y * (uT - tA(id, 1).w), o1 = A3.z * 6.2831, s = sin(ph), c = cos(ph), T = uT; bool gal = a == 32, mv = a == 31 || gal; float A = mv ? (gal ? .75 : .42) : 0.;
  float hp = mv ? (gal ? .28 + .16 * s : .06 + .05 * sin(ph * 2.)) : -.05 + .10 * sin(T * .5 + o1) + .12 * smoothstep(.7, 1., sin(T * .33 + o1 * 3.)), pitch = gal ? .075 * c : 0., bob = gal ? .10 * s : mv ? .02 * sin(ph * 2.) : .008 * sin(T * 1.4 + o1);
  if (part >= 12 && part <= 15) { bool fr = part < 14; float q = gal ? (fr ? 0. : 2.4) + (part == 13 || part == 15 ? .55 : 0.) : (part == 12 ? 0. : part == 15 ? .3 : part == 13 ? 3.14 : 3.44); float sn = sin(ph + q), cs = max(0., cos(ph + q)); vec3 K = vec3(p.x, .62, fr ? .5 : -.63), H = vec3(p.x, 1.15, fr ? .5 : -.55); float stamp = (!mv && part == 12) ? .7 * smoothstep(.93, 1., sin(T * .9 + o1 * 5.)) * abs(sin(T * 5.)) : 0.;
    mat3 m = RX((fr ? 1. : -.75) * (A * 1.9 * cs + stamp * 1.5) * aG.w); p = K + m * (p - K); n = m * n; m = RX(-A * sn - stamp + (fr ? 0. : .0)); p = H + m * (p - H); n = m * n; }
  else if (part == 11) { float w = clamp(aG.w, 0., 1.); mat3 m = RX(hp * w) ; const vec3 N = vec3(0., 1.28, .5); p = N + m * (p - N); n = m * n; }
  else if (part == 16) { float w = aG.w; p.x += w * .12 * sin(T * 2.2 + o1 * 4. + w * 2.); p.z -= w * w * (gal ? .55 : .08); p.y += w * w * (gal ? .45 : 0.); }
  mat3 m = RX(pitch); p = vec3(0., 1.1, 0.) + m * (p - vec3(0., 1.1, 0.)); n = m * n; p.y += bob; 
}
`;
const STATIC = `
void crowdVertex(int id, inout vec3 p, inout vec3 n, vec4 A2, vec4 A3, vec4 A4, vec4 B2, vec4 B3, float headYaw){ p.x += aG.w * .06 * sin(uT * 4. + A3.z * 30.) ; float f = (sin(uT * 1.7 + A3.z * 50. + p.z * 2.) * .5 + .5) * length(uWind); p += n * f * .03 * smoothstep(0., .5, p.y) * (1. - smoothstep(1.4, 2.1, p.y)); }
`;
const MAIN = `
vec3 cwN; 
vec3 crowdMain(vec3 p, vec3 n){
  int id = int(aId + .5); vec4 B2 = tB(id, 2);
#ifdef CROWD_PEOPLE
  if (!hasOpt(aG.y, B2)) { cwN = vec3(0., 1., 0.); return vec3(0., -1e5, 0.); }
#endif
  vec4 A0 = tA(id, 0), A1 = tA(id, 1), A2 = tA(id, 2), A3 = tA(id, 3), A4 = tA(id, 4), B3 = tB(id, 3); vec3 root = A0.xyz + A1.xyz * (uT - A1.w); root.xz = makeRoom(root.xz);
  float gz = tB(id, 4).w * uGaze.w, hyaw = 0.; if (gz > .01) { vec2 d = uGaze.xy - root.xz; float l = length(d), a = atan(d.x, d.y) - A0.w; a = mod(a + 3.14159, 6.28318) - 3.14159; hyaw = clamp(a, -1.25, 1.25) * gz * (1. - smoothstep(uGaze.z * .6, uGaze.z, l)) * (1. - smoothstep(1.9, 2.7, abs(a))); }
  float y0 = p.y; 
#ifdef CROWD_TINY
  p.x = 0.; float it = aH.x;
#endif
#ifdef CROWD_PEOPLE
#ifndef CROWD_TINY
  if (aG.x > 5.5 && aG.x < 6.5 && abs(aG.z - 10.) < .5) { vec2 e = p.xz - vec2(-.23, .01); p.xz = vec2(-.23, .01) + e * max(1., .74 * length(cameraPosition - root) * uPx / max(length(e), 1e-3)); } // shafts never thinner than a pixel
#endif
#endif
  crowdVertex(id, p, n, A2, A3, A4, B2, B3, hyaw); p *= vec3(B3.z, 1., B3.z) * B3.y; mat3 Y = RY(A0.w); p = Y * p; n = Y * n;
#ifdef CROWD_TINY
  // face the camera, never thinner than about a pixel so the ranks do not shimmer
  vec3 toC = cameraPosition - root; float D = length(toC); vec3 rt = normalize(vec3(toC.z, 0., -toC.x)); float px = D * uPx; float w = aH.y; if (int(aG.y + .5) == 13 && dot(Y * vec3(0., 0., 1.), toC) < 0.) { cwN = vec3(0., 1., 0.); return vec3(0., -1e5, 0.); }
  if (int(aG.x + .5) == 6) { if (fract(float(id) * .7548777) > clamp(.030 / max(px, 1e-4), .16, 1.)) { cwN = vec3(0., 1., 0.); return vec3(0., -1e5, 0.); } vec3 o = Y * vec3(-.33, 0., .3) * B3.y; p += o + rt * (gl_VertexID % 2 == 0 ? -1. : 1.) * max(.014, px * .42); }
  else p += rt * (sign(w) * max(abs(w) * B3.z * B3.y, abs(w) > .0 ? px * .55 : 0.)) + Y * vec3(it, 0., 0.);
  n = normalize(rt * sign(w) * .75 + normalize(vec3(toC.x, 0., toC.z)) * .8 + vec3(0., .25, 0.)); 
#endif
#ifdef CROWD_VARY
  int m = int(aG.z + .5); vec4 B0 = tB(id, 0), B1 = tB(id, 1), B4 = tB(id, 4); float mt = B2.w; vec3 metal = mt < .5 ? vec3(1., .56, .07) : mt < 1.5 ? vec3(.50, .53, .58) : vec3(.80, .40, .13);
  vCb = unpackC(B0.y); vCc = unpackC(B0.z); vMi = vec4(aG.z, B2.z, A3.z, mt);
  vCa = m == 1 ? unpackC(B0.x) : (m == 0 || m == 12) ? unpackC(B0.w) : m == 2 ? unpackC(B1.x) : m == 3 ? unpackC(B1.y) : m == 4 ? (B1.y == B0.w ? unpackC(B0.w) * .82 : vec3(.09, .05, .03)) : m == 5 ? unpackC(B3.w) : m == 6 ? unpackC(B1.z) : m == 7 ? vCc : m == 8 ? unpackC(B1.w) : m == 9 ? metal : m == 10 ? vec3(.17, .075, .035) : m == 11 ? unpackC(B0.x) : m == 13 ? vec3(.62, .44, .24) : m == 21 ? vec3(.72, .36, .13) : m == 22 ? vec3(.44, .47, .52) : m == 23 ? vec3(1., .56, .07) : m == 15 ? vCc : m == 20 ? vCb : m == 16 ? unpackC(B0.x) : m == 17 ? unpackC(B0.y) : m == 18 ? unpackC(B0.x) : vec3(.05, .04, .05);
  if (m == 12) vCb = unpackC(B3.w);
  vQ = vec4(aH.yz, position.x, position.z); vH = y0; vFire = B4.xyz; vSeam = aH.z; vAo = 1. - fract(aG.y + .001) / .45; if (m == 12) vQ.z = aH.y;
#endif
  cwN = n; return root + p;
}
`;
const ATTR = 'attribute float aId; attribute vec4 aG; attribute vec3 aH; uniform float uPx;\n';
export const VARY = 'flat varying vec3 vCa, vCb, vCc, vFire; flat varying vec4 vMi; varying vec4 vQ; varying float vH, vSeam, vAo;\n';
const defs = (sp, tiny) => (sp === 'person' ? '#define CROWD_PEOPLE\n' : '') + (tiny ? '#define CROWD_TINY\n' : '');
export const vertexPars = (sp, tiny, vary) => defs(sp, tiny) + (vary ? '#define CROWD_VARY\n' + VARY : '') + ATTR + (vary ? '' : 'uniform vec2 uWind;\n') + DATA_GLSL + (sp === 'person' ? POSE + PERSON : POSE.slice(POSE.indexOf('mat3 RX'), POSE.indexOf('// hip: offset')) + (sp === 'horse' ? HORSE : STATIC)) + MAIN;
/** cloth folds and the planes of a face as a height field: tilts the shading normal, costs nothing far away */
const FOLDS = `
{
  float cwD = length(vViewPosition), cwF = 1. - smoothstep(16., 55., cwD); int m = int(vMi.x + .5);
  if (cwF > .01 && (m == 1 || m == 8 || m == 12 || m == 7 || m == 18 || m == 13)) {
    float h = 0.;
    if (m == 1) { float u = vQ.x, y = vQ.y, s = vMi.z * 20., lo = smoothstep(1.05, .62, y), hi = smoothstep(1.0, 1.16, y); float a = u * 2.3562 + s; h = lo * 1.7 * (.0075 * sin(a + 1.2 * sin(y * 3. + s)) + .005 * sin(a * 2.01 + y * 2.6 + s * 2.) + .0025 * sin(a * 4.1 - y * 3.)); float q = abs(u - 8.); h += hi * 1.6 * (.0045 * sin(q * 2.2 - y * 26. + s) + .003 * sin(q * 1.1 + y * 41. + s)) ; h += .004 * sin(y * 60. + sin(a) * 2.) * smoothstep(.09, .0, abs(y - .97)); }
    else if (m == 8) h = .010 * sin(vQ.x * 21. + sin(vQ.y * 4. + vMi.z * 9.) * 1.5) * smoothstep(.05, .5, vQ.y) + .004 * sin(vQ.x * 47. + vQ.y * 5.);
    else if (m == 7) h = .003 * sin(vQ.x * 70.);
    else if (m == 13) h = .006 * sin(vQ.y * 40. + vQ.z * 20.);
    else if (m == 18) h = .030 * sin(vQ.x * 23. + vQ.y * 1.5) * smoothstep(0., .3, vQ.y) * (1. - vQ.y * .4) + .03 * sin(vQ.y * 6. + vQ.x * 5.);
    else if (vQ.w > .0) { float x = abs(vQ.z), y = vSeam; h = .008 * exp(-pow((y - .034) / .010, 2.)) * smoothstep(.058, .04, x) - .010 * exp(-pow((x - .030) / .017, 2.) - pow((y - .010) / .014, 2.)) + .004 * exp(-pow((x - .0315) / .010, 2.) - pow((y - .008) / .009, 2.)) + .007 * exp(-pow((x - .045) / .018, 2.) - pow((y + .020) / .015, 2.)) + .012 * exp(-pow(x / .009, 2.)) * smoothstep(-.042, -.030, y) * smoothstep(.03, -.02, y) + .006 * exp(-pow(x / .016, 2.) - pow((y + .036) / .007, 2.)) + .0045 * exp(-pow(x / .022, 2.) - pow((y + .054) / .0045, 2.)) + .005 * exp(-pow(x / .018, 2.) - pow((y + .066) / .005, 2.)) + .005 * exp(-pow(x / .02, 2.) - pow((y + .094) / .012, 2.)); }
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); float gx = dFdx(h), gy = dFdy(h); vec3 q = abs(det) * normal - sign(det) * cwF * (gx * R1 + gy * R2); float ql = length(q); if (ql > 1e-12 && ql < 1e6) normal = q / ql;
  }
}
`;
/** fragment: painted cloth, faces, metal and firelight. Injected through patchToon's colorCode / lightCode */
export const FRAG_PARS = VARY + `
uniform float uFireK, uTentLit;
float cw1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cwStep(float e, float x){ float w = fwidth(x) + 1e-4; return smoothstep(e - w, e + w, x); }
float cwBox(float a, float b, float x){ return cwStep(a, x) - cwStep(b, x); }
// Andean weaves: 0 plain, 1 chessboard, 2 waist band, 3 stripes, 4 tocapu waist, 5 diamonds, 6 all tocapu, 7 stepped
vec3 cwTocapu(vec2 c, vec3 a, vec3 b, vec3 t){ vec2 i = floor(c), f = abs(fract(c) - .5); float h = cw1(i), q = h < .3 ? max(f.x, f.y) : h < .6 ? f.x + f.y : min(f.x, f.y) * 2.; vec3 g = h < .25 ? a : h < .5 ? b : h < .75 ? t : vec3(.72, .60, .36), k = h < .25 ? t : h < .5 ? vec3(.02, .015, .025) : h < .75 ? vec3(.85, .78, .6) : a; float d = .46 - max(f.x, f.y); vec3 r = mix(k, g, cwStep(.24, q)); r = mix(vec3(.03, .02, .03), r, cwStep(.02, d)); float w = max(fwidth(c.x), fwidth(c.y)); return mix(r, (a + b + t) * .33, smoothstep(.45, 1.1, w)); }
vec3 cwCloth(vec3 a, vec3 b, vec3 t, vec2 uv, float pat){
  float u = uv.x, y = uv.y; vec3 c = a; int p = int(pat + .5);
  if (p == 1) { vec2 q = vec2(u, y / .088 + .18), w = fwidth(q) + 1e-4; vec2 i = 2. * (abs(fract((q - .5 * w) * .5) - .5) - abs(fract((q + .5 * w) * .5) - .5)) / w; float k = .5 - .5 * i.x * i.y; c = mix(a, b, k); }
  else if (p == 2) { float k = cwBox(.94, 1.06, y); c = mix(c, b, k); float z = abs(fract(u * .5) - .5) * .11; c = mix(c, t, k * cwBox(.985 - .02 + z * .3, 1.0 + z * .5, y)); }
  else if (p == 3) { float w = fwidth(u); c = mix(c, b, mix(cwBox(.30, .70, fract(u * .5)), .4, smoothstep(.5, 1.3, w))); }
  else if (p == 4) { float k = cwBox(.90, 1.08, y); c = mix(c, cwTocapu(vec2(u, (y - .9) / .09), a, b, t), k); }
  else if (p == 5) { vec2 q = vec2(u * .5, y / .16); vec2 f = abs(fract(q) - .5); float w = fwidth(q.y); c = mix(c, b, mix(1. - cwStep(.28, f.x + f.y), .35, smoothstep(.4, 1., w))); }
  else if (p == 6) c = cwTocapu(vec2(u, y / .09), a, b, t);
  else if (p == 7) { float q = y / .12 + floor(abs(fract(u * .25) - .5) * 8.) * .25; c = mix(c, b, mix(cwStep(.5, fract(q)), .45, smoothstep(.4, 1., fwidth(q)))); }
  if (p != 0 || true) c = mix(c, t, 1. - cwStep(.53, y)); // woven hem
  float du = min(u, 16. - u); float yk = 1.40 - .055 * max(0., 3. - floor(du)); if (p == 1 || p == 7) c = mix(c, t, cwStep(yk, y) * step(du, 3.) ); // stepped yoke
  return c;
}
`;
export const COLOR = `
{
  int m = int(vMi.x + .5); vec3 c = vCa;
  if (m == 1) c = cwCloth(vCa, vCb, vCc, vQ.xy, vMi.y);
  else if (m == 12) { // face: brow, eyes, mouth; hair where the head is not skin
    float x = abs(vQ.z), y = vSeam; if (vQ.w > .02) { float bro = (1. - smoothstep(.0045, .009, abs(y - .032 + x * .10))) * smoothstep(.010, .016, x) * (1. - smoothstep(.050, .056, x)); float ex = (x - .032) / .0165, ey = (y - .008) / .0085, e = ex * ex + ey * ey; float w_ = fwidth(y) * 60.; float fd = 1. - smoothstep(.5, 1.6, w_);
      c = mix(c, c * .62, (1. - smoothstep(1., 2.6, e)) * .6 * fd); c = mix(c, vec3(.78, .74, .68), (1. - smoothstep(.75, 1.05, e)) * fd); float ir = length(vec2(x - .0315, y - .009)) / .0078; c = mix(c, vec3(.025, .015, .012), (1. - smoothstep(.8, 1.1, ir)) * (1. - smoothstep(.8, 1.1, e)) * fd); c = mix(c, vec3(.03, .02, .02), bro * .85 * fd + (1. - smoothstep(.0, .5, abs(e - 1.25))) * step(.008, y) * .8 * fd);
      float mo = (1. - smoothstep(.0035, .007, abs(y + .060))) * (1. - smoothstep(.018, .027, x)); c = mix(c, c * vec3(.45, .28, .28), mo * fd); c = mix(c, c * vec3(1.06, .88, .84), smoothstep(.03, .05, x) * (1. - smoothstep(-.005, .02, y)) * step(-.05, y) * .6); }
  } else if (m == 8) { c *= .9 + .12 * sin(vQ.x * 31.); float e = max(abs(vQ.x - .5) * 2., vQ.y); c = mix(c, vCc, cwBox(.86, .95, e)); }
  else if (m == 11) { vec2 q = vQ.xy; float b = max(abs(q.x - .5), abs(q.y - .5)); c = vCb; vec2 s = vec2(abs(q.x - .5) * 6., q.y * 3.); float st = cwStep(.5, fract(s.y + floor(s.x) * .34)); c = mix(vCa, vCb, st); c = mix(vCc, c, 1. - cwStep(.43, b)); }
  else if (m == 5) { float a = atan(vQ.z, vQ.w - .01) * 9. + vSeam * 3.; c *= .55 + .5 * abs(sin(a * 2.3 + sin(a * .7) * 2.)) + .35 * cw1(vec2(floor(a * 6.), 1.)); }
  else if (m == 15) { float b = abs(vQ.x - .5) * 2., fine = .78 + .30 * abs(sin((vQ.y * 26. + b * 7.) )) * (1. - smoothstep(6., 20., length(vViewPosition))) ; c = mix(vCc * vec3(.16, .15, .17), vCc, cwStep(.30, vQ.y + b * .10)); c = mix(c, vCc * vec3(.10, .09, .11), cwStep(.84, vQ.y + b * .08)); c *= fine * mix(1.12, .8, step(b, .10)); } // a feather: dark at the quill, dyed vane, dark tip, barbs running up from the rib
  else if (m == 9) { vec2 q = vec2(vQ.z * 61. + vMi.z * 37., vH * 73.); float n = cw1(floor(q)) * .5 + cw1(floor(q * .37)) * .5, seam = smoothstep(.55, .95, n); c = mix(c, c * vec3(.42, .36, .33), seam * .75) * (.80 + .28 * n); } // hammered and handled: soot in the hollows
  else if (m == 13) { float s = fract(vQ.y * 9.); c = mix(vCa, mix(vCb, vCa, .3), cwBox(.30, .62, s)); }
  else if (m == 20) { vec2 q = abs(vQ.xy - .5); float b = max(q.x, q.y); c = mix(vCb, vCc, cwStep(.2, max(q.x, q.y))); c = mix(c, vec3(.85, .76, .5), cwBox(.33, .40, b)); c = mix(c, vCa * .0 + vec3(.9, .62, .1), 1. - cwStep(.13, q.x + q.y)); }
  else if (m == 18) { float y = vQ.y; c *= .93 + .07 * sin(vQ.x * 46.); c = mix(c, vCc, cwBox(.80, .87, y) * .85); c *= mix(1., .80, smoothstep(.5, 1., y)); }
  else if (m == 7 && vMi.y > -1.) c *= .85 + .3 * fract(vQ.x * 20.) * .6;
  c *= mix(.30, 1., clamp(vAo, 0., 1.));
  // the lower body of a rank stands in its neighbours' shade
  if (m < 14 && m != 12) c *= mix(.72, 1., smoothstep(.0, 1.05, vH));
  diffuseColor.rgb = c;
  bool sk = m == 0 || m == 12 || ((m == 2 || m == 3) && vMi.w < 2.5 && c.r > c.b * 1.5); tSkinW = sk ? 1. : 0.; tRough = sk ? .47 : m == 5 ? .62 : m == 16 ? .5 : m == 10 ? .6 : m == 15 ? .55 : .88; tSheenW = (m == 1 || m == 8 || m == 7 || m == 11 || m == 16) ? uSheen : 0.; tDetK = m == 9 || m == 21 || m == 22 || m == 23 ? 0. : sk || m == 5 || m == 15 ? .12 : m == 18 ? .5 : m == 4 || m == 10 ? .7 : .38;
}
`;
export const LIGHT = `
{
  int m = int(vMi.x + .5); float cwD = length(vViewPosition);
  if (m == 9 || m == 21 || m == 22 || m == 23) { // beaten metal: sky, sun and firelight, glints thinned out with distance so a rank sparkles instead of glowing
    float ro = m == 22 ? .30 : .36, tw = mix(1., smoothstep(.86, 1., sin(uTime * .8 + vMi.z * 400.)), smoothstep(16., 50., cwD)); vec3 F0 = vCa, F = F0 + (1. - F0) * toonF5(tNV) * .6, env = mix(toonSky(tRw, ro), tAmb * 1.1, .25) * mix(1., .4, uNight) * mix(.45, 1., tShadow) * tHo;
    vec3 wide = tSunC * toonGGX(tN, tV, tSunL, .55) * tShadow * .5 + tPt * .55; tOut = F * (env + wide + tPtSpec) + F * tSunC * min(toonGGX(tN, tV, tSunL, .09), 14.) * tShadow * tw * .6 + F0 * F0 * (tAmb * .25 + tLit * tSunLum * .4); if (cwD > 24.) tOut = min(tOut, vec3(mix(6., 2.2, smoothstep(24., 90., cwD))));
  }
  if (m == 14) tOut = vec3(5., 2.1, .45);
  float fk = vFire.z * uFireK * (.85 + .15 * sin(uTime * 9. + vMi.z * 40.));
  if (fk > .004 && m < 18) { vec3 fd = normalize(vec3(vFire.x, .35 - .25 * vH * .6, vFire.y)); float fl = clamp((dot(tWN, fd) + .15) / 1.15, 0., 1.); tOut += tAlb * vec3(1.9, .74, .20) * fk * (.05 + fl * fl); tOut += vec3(1.2, .45, .10) * fk * .16 * pow(tFres, 3.) * fl; }
  if (m == 18 || m == 19) { // lamplight inside a tent, daylight through cotton
    float gl = vFire.z * uTentLit; if (m == 19) tOut = mix(tOut, vec3(2.6, 1.05, .22), gl * (.35 + .65 * vQ.y)); else { tOut += tAlb * vec3(1.35, .50, .11) * gl * (.10 + .75 * smoothstep(.15, .95, vQ.y)) * (1. - .5 * tFres); tOut += tAlb * tSunC * .12 * (1. - tLit); } }
}
`;
/** chained before patchToon: swaps three's position/normal chunks for the crowd skeleton */
export function injectVertex(s, pars, depth) {
  s.vertexShader = pars + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 cwP = crowdMain( position, normal ); vec3 objectNormal = cwN;').replace('#include <begin_vertex>', depth ? 'vec3 transformed = crowdMain( position, normal );' : '#include <begin_vertex>\ntransformed = cwP;');
  if (!depth) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FOLDS);
}
