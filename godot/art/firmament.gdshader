shader_type sky;
uniform sampler2D range_art : source_color, filter_linear_mipmap;
uniform float sunset;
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
// A bank of cumulus with a wind-sheared base, a cooler core and a windward
// rim. Work on a cylinder so the mass holds as we climb the headland.
float vapour(vec2 q, float v, float air, float opening) {
	vec3 grain=textureLod(cloud,q+vec2(.0021*TIME,0.),.45).rgb;
	vec3 fractal=textureLod(cloud,q*2.7+grain.bg*.046+vec2(.0018*TIME,.33),.55).rgb;
	float profile=grain.r*.51+grain.g*.28+.21*fractal.b;
	float foot=.065+.035*grain.g+.012*fractal.r;
	float cap=.245+.22*grain.g+.17*air;
	return profile-.575+.17*air-.18*opening -max(0.,foot-v)*5.8 -max(0.,v-cap)*1.2;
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
 // Sunward edges borrow light from just beyond the visible cloud.
 vec2 reel=vec2(atan(d.x,d.z)*.636619772,(y-.21)*.76);
 float clearing=smoothstep(.70,.995,a);
 float height=vapour(reel,y,overcast,clearing);
 float billow=smoothstep(-.039,.047,height)*smoothstep(.028,.093,y);
 float towards=dot(d,cross(sun,vec3(0.,1.,0.)));
 float upper=vapour(reel+vec2(.045*towards,.033),y+.044,overcast,clearing);
 float rim=smoothstep(.02,.135,height-upper);
 float cavities=smoothstep(-.025,.175,height)*.56+smoothstep(.07,.19,y)*.23;
 vec3 slate=mix(belt*.88,high*.77,cavities);
 vec3 cloud_light=mix(belt*1.26,beam*1.37,.41+.59*clearing);
 vec3 anvil=mix(slate,cloud_light,rim*(.7+.26*clearing)+.09*tuft.r);
 vec3 lit_belly=mix(anvil,beam,.43*clearing*(1.-smoothstep(.07,.19,y)));
 float weather=(1.-moon)*(.88-.67*sunset);
 base=mix(base,lit_belly,billow*weather);
 body=max(body,billow*weather);
 float corona=exp(-s*6.6)*1.25+exp(-s*20.)*1.8;
 float core=1.-smoothstep(disc-.002,disc+.002,s);
 base+=beam*(corona+core*2.9)*(1.-.84*body)*(1.-.83*overcast);
 base+=moon*stars(d)*smoothstep(.0,.14,y);
 base=mix(base,horizon*.56,smoothstep(.005,.32,-d.y));
 // Project the ridge and corona into the same world-space direction as the key.
 vec3 east=normalize(cross(sun,vec3(0.,1.,0.)));
 vec3 north=normalize(cross(east,sun));
 vec2 uv=vec2(.54,.63)+vec2(dot(d,east),-dot(d,north)*1.825)/max(.19,a)*.757;
 float mask=1.-smoothstep(.24,.61,s);
 vec3 paint=textureLod(range_art,1.-abs(mod(uv,2.)-1.),0.).rgb;
 base=mix(base,paint*vec3(1.03,1.,1.)+pow(paint.r,10.)*.075,mask*sunset);
 COLOR=base;
}
