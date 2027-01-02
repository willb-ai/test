shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform sampler2D wool : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D weave : hint_normal, filter_linear_mipmap;
uniform vec3 knee_l;
uniform vec3 knee_r;
uniform vec3 heel_l;
uniform vec3 heel_r;
uniform vec3 pelvis;
uniform float air;
uniform float trail;
uniform float clock;
uniform float free_fall = 1.0;

// A soft capsule behind each leg. Evaluate the moving surface against the
// actual posed bones in rig space, including the back edge of the boot.
float rear(vec3 p, vec3 top, vec3 end, float radius) {
    vec3 v = end - top;
    float k = clamp(dot((p-top).xy, v.xy)/max(dot(v.xy,v.xy), .00001), 0., 1.);
    vec3 q = mix(top, end, k);
    return q.z - radius + smoothstep(.085, radius + .13, distance(p.xy,q.xy)) * 1.6;
}

varying float hem;
void vertex() {
    vec3 p = VERTEX;
    float fall = (1. - smoothstep(.27,1.32,p.y)) * free_fall;
    float tail = fall * fall;
    float wave = sin(clock * 3.6 + p.y * 7.5 + p.x * 6.);
    p.z -= (.045 + air*.16) * fall;
    p.x += (trail + wave*.017) * tail;
    p.z += (.025 + .052 * air) * wave * tail;
    p.y += (.012 + .033 * air) * sin(clock * 4.2 + p.x * 15.) * tail;
    vec3 l = pelvis + vec3(.09,-.036,0.);
    vec3 r = pelvis - vec3(.09,.036,0.);
    float behind = min(rear(p,l,knee_l,.158), rear(p,r,knee_r,.158));
    behind = min(behind,min(rear(p,knee_l,heel_l,.142),rear(p,knee_r,heel_r,.142)));
    float need = max(0.,p.z-behind);
    p.z -= need * free_fall;
    p.y += need * .24 * free_fall;
    p.y = max(.017, p.y);
    NORMAL = normalize(NORMAL + vec3(-.12*wave*tail, .07*wave*tail,0.));
    VERTEX = p;
    hem = (1.-smoothstep(.32,.63,p.y))*free_fall;
}
void fragment() {
    vec3 original = texture(wool, UV).rgb;
    vec3 dye = vec3(.39,.018,.012) * (.55 + dot(original,vec3(.45,.4,.15))*1.65);
    ALBEDO = mix(original, dye, .52) * (1. - .24*hem);
    ROUGHNESS = .86 - .1*hem;
    NORMAL_MAP = texture(weave,UV).rgb;
    NORMAL_MAP_DEPTH = .68;
    RIM = .17;
    RIM_TINT = .85;
}
