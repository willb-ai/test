// One wing, right handed. Flight feathers first, then six overlapping ranks of
// coverts. Each vane is its own curved shell, all cast in a single draw.
import * as THREE from 'three';

const vertexShader = `
attribute vec3 detail;
varying vec2 vUv;
varying vec3 vDetail, vN, vPos;
void main(){
  vUv = uv;
  vDetail = detail;
  vN = normalMatrix * normal;
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

const fragmentShader = `
varying vec2 vUv;
varying vec3 vDetail, vN, vPos;
float line(float width,float d,float aa){return 1.-smoothstep(width-aa,width+aa,abs(d));}
void main(){
  vec3 N = normalize(vN);
  float x = vUv.x, ax = abs(x), t = vUv.y;
  float aa = clamp(.45*fwidth(x),.008,.5);
  float at = clamp(.45*fwidth(t),.003,.15);
  float lift = clamp(.37+.47*vPos.y+.07*vPos.x,0.,1.);
  float light = .45+.55*max(0.,dot(N,normalize(vec3(-.24,.66,.75))));
  float tip = smoothstep(.64,1.,t);
  float heat = (.25+.75*lift)*light;
  float gloss = pow(max(0.,dot(N,normalize(vec3(.18,.41,.9)))),16.);
  float flash = pow(max(0.,dot(N,normalize(vec3(-.32,.27,.91)))),42.);
  // Herringbone barbs meet in a raised, chased spine.
  float groove = t*vDetail.y-ax*(1.45-.74*t)+.11*sin(x*5.+t*4.);
  float lines = (1.-smoothstep(.17,.8,fwidth(groove)))*cos(groove*6.283185);
  float sheen = (.62+.38*light+.075*lines)*vDetail.x;
  vec3 lacquer = mix(vec3(.044,.001,.009),vec3(.88,.026,.009),.054+.64*heat+.23*tip);
  lacquer *= sheen*(.72+.28*(1.-ax));
  lacquer += vec3(.23,.031,.009)*(gloss+.24*tip);
  vec3 gold = mix(vec3(.35,.092,.009),vec3(1.43,.8,.16),.2+.45*heat+.35*tip);
  gold += vec3(1.1,.82,.4)*(.42*gloss+.56*flash+.14*tip);
  float shaft = line(.037*(1.-t*.84),x,aa)*.84;
  float rim = line(.084+.075*tip,ax-1.,aa);
  float wire = line(.018,ax-.74,aa)*.61;
  float cap = smoothstep(.91-at,.98+at,t);
  float leaf = max(max(rim,wire),max(cap,shaft));
  vec3 c = mix(lacquer,gold,leaf);
  #ifdef WATCHFUL
  // A few cloisonné eyes only on the cherubim's long outer feathers.
  if(vDetail.z>.5){
    vec2 p = vec2(x*1.08,(t-.81)*vDetail.y*.73);
    float d = abs(p.y)+1.18*x*x;
    float a = clamp(aa+at*vDetail.y*.32,.012,.4);
    vec3 eye = mix(vec3(.016,.026,.054),gold,line(.078,d-.51,a));
    eye = mix(eye,vec3(.94,.754,.481),line(.355,d,a));
    float r = length(p);
    eye = mix(eye,vec3(.012,.168,.21),line(.304,r,a));
    eye = mix(eye,vec3(.002,.004,.014),line(.183,r,a));
    eye += vec3(1.98,1.47,.94)*line(.08,length(p-vec2(-.096,.12)),a);
    c = mix(c,eye,line(.61,d,a));
  }
  #endif
  float depth = smoothstep(.08,.7,t);
  c *= (.2+.8*depth)*(.74+.26*light);
  // Nearly all the light comes through from behind. Keep the roots in
  // silhouette, catching thin lines of fire down the primary quills.
  float edge = smoothstep(.35,1.04,vPos.y+.064*vPos.x);
  float back = smoothstep(2.,4.,vPos.x);
  float strength = .038+.26*edge*edge+.36*back*back;
  c = mix(c,vec3(dot(c,vec3(.23,.62,.15))),.16)*strength;
  c += vec3(1.,.57,.22)*leaf*pow(edge,5.)*.52;
  c += vec3(.004,.006,.009)*depth;
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
}`;

const { sin, cos, PI, hypot, pow } = Math;
// The leading edge rises out of the shoulder. Toward the hand, the long
// primaries turn nearly horizontal, dip, then sweep up into separate points.
function fan(u,v) {
  const ridge = .037 + .91*sin(1.94*u) + .12*u;
  const hem = -.23 - .47*sin(PI*u) + 1.38*pow(u,4);
  return {
    x: u*(2.19+1.81*v) - .095*sin(PI*v),
    y: ridge + (hem-ridge)*v - .198*sin(PI*v)*u*u,
    z: .17*sin(PI*u) + .09*cos(PI*u*1.7) - .11*v,
  };
}

function plumage() {
  const pos = [], uv = [], detail = [], indices = [];
  const rand = k => { const a = sin(k*94.73+43.2)*1258.431; return a-Math.floor(a); };
  // Count, position on the fan at root and tip, longitudinal subdivisions.
  const ranks = [[20,.03,1,11],[23,.005,.745,9],[26,-.008,.524,8],
    [29,-.026,.364,7],[32,-.044,.237,6],[35,-.065,.136,5],[38,-.085,.049,5]];
  ranks.forEach(([n,root,tip,steps],rank) => {
    for(let i=0;i<n;i++) {
      const seed = i+rank*100, u = (i+.5*(rank%2))/(n-1+.5*(rank%2));
      const end = tip + (tip-root)*(.063*rand(seed)-.028+.027*sin(PI*u*3+rank));
      const mid = root+.66*(end-root);
      const a = fan(u,mid-.01), b = fan(u,mid+.01), adj = fan(u+1/n,mid);
      const dx = b.x-a.x, dy = b.y-a.y, len = hypot(dx,dy);
      const width = Math.max(.036,.86*Math.abs((adj.x-a.x)*dy-(adj.y-a.y)*dx)/len);
      const value = .74+.37*rand(seed+2);
      const eye = rank===0 && i%4===3;
      const row = [-1,-.55,0,.55,1];
      for(let j=0;j<=steps;j++){
        const t = j/steps, v = root+(end-root)*t;
        const p = fan(u,v), f = fan(u,v+.001), vx=f.x-p.x, vy=f.y-p.y;
        const scale = (.33+.67*sin(PI*.86*t))*Math.sqrt(1-pow(t,5.4));
        const w = width*(scale+.008)/hypot(vx,vy);
        const bow = sin(PI*t);
        const depth = p.z + .064*rank+.068*pow(u,4)*Math.min(rank,1) + .041*bow + (.024+.011*rand(seed+4))*t*t;
        for(const x of row){
          const k = pos.length/3;
          const roll = Math.abs(x);
          pos.push(p.x-vy*w*x,p.y+vx*w*x,depth+width*scale*(.42-.48*roll-.27*x));
          uv.push(x,t);
          detail.push(value,steps*1.54,eye?1:0);
          if(j && x!==-1) indices.push(k-6,k-1,k,k-6,k,k-5);
        }
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('detail',new THREE.Float32BufferAttribute(detail,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createPinion({ cherub = false } = {}) {
  const group = new THREE.Group();
  group.name = cherub ? 'Cherub pinion' : 'Seraph pinion';
  const geometry = plumage();
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, defines: cherub ? { WATCHFUL: 1 } : {},
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(geometry,material));
  return { group, dispose() {
    group.removeFromParent();
    geometry.dispose();
    material.dispose();
  } };
}
