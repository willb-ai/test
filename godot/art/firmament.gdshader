shader_type sky;
uniform sampler2D cloud : repeat_enable, filter_linear_mipmap;
uniform vec3 sun = vec3(-0.85,0.18,-0.49);
uniform float disc = 0.077;
uniform vec3 high : source_color = vec3(0.13,0.12,0.23);
uniform vec3 belt : source_color = vec3(0.94,0.38,0.13);
uniform vec3 horizon : source_color = vec3(0.99,0.68,0.31);
uniform vec3 beam : source_color = vec3(1.0,0.81,0.47);
uniform float moon=0.0;
uniform float overcast=0.0;
float stars(vec3 dir){
 vec3 p=dir*300.;
 vec3 cell= floor(p);
 float v=fract(sin(dot(cell,vec3(19.,235.,49.))) * 9321.327);
 return smoothstep(.983,1.,v)*(1.-smoothstep(.015,.17,length(fract(p)-.5)));
}
void sky(){
 vec3 d=EYEDIR;
 float a=max(0.,dot(d,sun));
 float s=distance(d,sun);
 float y=max(d.y,0.);
 vec3 base=mix(horizon,belt,smoothstep(.0,.23,y));
 base=mix(base,high,1.-exp(-3.9*y*y-1.4*y));
 vec2 p=d.xz/max(.041,y+.027)*.064;
 vec3 noise=textureLod(cloud,p*vec2(.56,1.4)+vec2(TIME*.00082,0.),.75).rgb;
 vec3 tuft=textureLod(cloud,p*vec2(1.5,5.5)+vec2(TIME*.0018,.4),.4).rgb;
 float n=noise.g*.64+noise.r*.16+tuft.r*.2;
 float body=smoothstep(.49,.77,n+overcast*.17)*smoothstep(.027,.19,y);
 vec3 shadow=mix(high*.65,belt,.32);
 vec3 veil=mix(shadow,beam*1.16,smoothstep(.69,.98,a)*.52 + .18*(1.-y));
 float haze=pow(a,6.)*.66;
 base=mix(base,mix(belt,beam,.52),haze*.8);
 base=mix(base,veil*(.86+.24*tuft.g),body*.93);
 float corona=exp(-s*6.6)*1.25+exp(-s*20.)*1.8;
 float core=1.-smoothstep(disc-.002,disc+.002,s);
 base+=beam*(corona+core*2.9)*(1.-.84*body)*(1.-.83*overcast);
 base+=moon*stars(d)*smoothstep(.0,.14,y);
 base=mix(base,horizon*.56,smoothstep(.005,.32,-d.y));
 COLOR=base;
}
