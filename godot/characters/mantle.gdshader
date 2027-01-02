shader_type spatial;
render_mode cull_disabled;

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
    // Let the heavy outer hem hang below the shoulder even at a run.
    float weight = smoothstep(.46,1.26,-p.z)*free_fall;
    float drop = min(.36*weight,max(0.,p.y-.19));
    p.y -= drop;
    p.z += .76*drop;
    // Running clips lift the mantle at the hips. Use the distance from
    // the shoulder seam to let the lower pleats fall under their own weight.
    float length_along = clamp(UV.y,0.,1.);
    float tension = smoothstep(.10,.69,length_along)*free_fall*air;
    float rest_y=pelvis.y+.55-length_along*(1.21-.14*air);
    float fold=sin(34.*UV.x+length_along*2.8+clock*.87);
    float stream=pelvis.z-.21-length_along*(.38+.13*air)+.024*fold;
    p.y=mix(p.y,rest_y,tension*.83);
    p.z=mix(p.z,stream,tension*.69);
    float fall = (1. - smoothstep(.27,1.32,p.y)) * free_fall;
    float tail = fall * fall;
    float swell = sin(clock*1.74 + p.y*4.1);
    float wave = .71*sin(clock * 3.6 + p.y * 7.5 + p.x * 6.) + .29*swell;
    p.z -= (.058 + air*.142) * fall;
    p.x += (trail + wave*.037 + swell*.063) * tail;
    p.z += (.025 + .052 * air) * wave * tail;
    p.y += (.012 + .033 * air) * sin(clock * 4.2 + p.x * 15.) * tail;
    vec3 l = pelvis + vec3(.09,-.036,0.);
    vec3 r = pelvis - vec3(.09,.036,0.);
    float behind = min(rear(p,l,knee_l,.158), rear(p,r,knee_r,.158));
    behind = min(behind,min(rear(p,knee_l,heel_l,.142),rear(p,knee_r,heel_r,.142)));
    float need = max(0.,p.z-behind);
    p.z -= need * free_fall;
    p.y += need * .24 * free_fall;
    if (free_fall < .98 && p.y < .1) {
        p.z -= max(0.,.1-p.y)*.55;
    }
    p.y = max(.017,p.y);
    NORMAL = normalize(NORMAL + vec3(-.12*wave*tail, .07*wave*tail,0.));
    VERTEX = p;
    hem = (1.-smoothstep(.32,.63,p.y))*free_fall;
}
void fragment() {
    float trim=smoothstep(.23,.68,COLOR.r);
    vec3 original=texture(wool,UV,1.28).rgb;
    vec3 n=texture(weave,UV,.85).rgb;
    float brush=dot(original,vec3(.56,.34,.10))+.17*(n.y-.5);
    vec3 crimson=mix(vec3(.155,.017,.036),vec3(.44,.036,.026),smoothstep(.17,.34,brush));
    crimson=mix(crimson,vec3(.62,.09,.048),smoothstep(.39,.51,brush));
    vec3 base=mix(crimson,vec3(.92,.517,.175),trim);
    ALBEDO=base*(1.-.29*hem)*(.61+.39*smoothstep(.05,.34,abs(dot(NORMAL,VIEW))));
    ROUGHNESS=.86-.43*trim;
    METALLIC=.48*trim;
    NORMAL_MAP=n;
    NORMAL_MAP_DEPTH=.33;
}
#include "res://characters/gilt.gdshaderinc"
