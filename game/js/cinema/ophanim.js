// Two chased gold hoops. The eyes and cloisonné are inlaid in the face, so
// even in profile they never float off the brass or need transparent planes.
import * as THREE from 'three';

const TAU = 2 * Math.PI;
const vertexShader = `
varying vec3 vN, vRadial;
varying vec2 vInlay;
void main(){
  vN = normalMatrix * normal;
  vRadial = normalMatrix * vec3(normalize(position.xy), 0.);
  vInlay = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

const fragmentShader = `
uniform float opacity;
varying vec3 vN, vRadial;
varying vec2 vInlay;
float fill(float d, float aa) { return 1.-smoothstep(-aa,aa,d); }
void main(){
  vec3 N = normalize(vN), R = normalize(vRadial);
  // Reflections of two high, narrow windows. The chisel faces alternate warm and cool.
  vec3 ray = reflect(vec3(0.,0.,-1.),N);
  float light = .5+.5*dot(N,normalize(vec3(-.35,.73,.59)));
  float streak = abs(dot(ray,normalize(vec3(.72,.6,.22))));
  float shine = pow(max(0.,1.-abs(streak-.63)),26.);
  float facet = dot(R,vec3(-.8,.6,0.));
  float gleam = pow(abs(facet),26.);
  vec3 gold = mix(vec3(.20,.057,.012),vec3(1.,.59,.13),light*light);
  gold *= .86+.14*facet;
  gold += vec3(1.,.81,.43)*(.82*shine+.45*gleam);
  vec3 c = gold;
  // One repeat from cross to cross. The filter width is measured
  // before wrapping, to keep the tiny gold wires quiet in the wide shot.
  vec2 p = vec2((fract(vInlay.x)-.5)*6.8, vInlay.y);
  float aa = clamp(.52*max(fwidth(vInlay.x)*6.8,fwidth(vInlay.y)),.009,.48);
  if(abs(p.y)<.8) {
    vec2 a = abs(p);
    float red = mod(floor(vInlay.x),2.);
    vec3 enamel = mix(vec3(.008,.027,.085),vec3(.16,.012,.017),red);
    enamel += vec3(.065,.038,.02)*gleam;
    // Equal-armed crosses with flared ends and a garnet at their crossing.
    vec2 q = vec2(3.4-a.x,a.y);
    float crossD = max(max(q.x,q.y)-.47,min(q.x,q.y)-.07-.15*max(q.x,q.y));
    enamel = mix(enamel,gold,fill(crossD,aa));
    enamel = mix(enamel,vec3(.47,.033,.016),fill(length(q)-.13,aa));
    // A Byzantine almond, gilded eyelids, lapis iris and a single catchlight.
    float lid = a.y + .237*p.x*p.x;
    vec3 eye = mix(vec3(.93,.77,.49),vec3(.43,.21,.07),smoothstep(.2,.48,lid));
    float r = length(p);
    eye = mix(eye,vec3(.014,.028,.053),fill(r-.417,aa));
    eye = mix(eye,vec3(.026,.23,.29)*(.85-.9*p.y),fill(r-.345,aa));
    eye = mix(eye,vec3(.004,.006,.011),fill(r-.224,aa));
    eye += vec3(2.4,2.,1.35)*fill(length(p-vec2(-.12,.155))-.096,aa);
    enamel = mix(enamel,gold,fill(lid-.662,aa));
    enamel = mix(enamel,eye,fill(lid-.485,aa));
    c = mix(gold,enamel,fill(a.y-.69,aa));
  }
  gl_FragColor = vec4(c,opacity);
  #include <colorspace_fragment>
}`;

function hoop(radius, width, count) {
  const positions = [], normals = [], uv = [], indices = [];
  function vertex(a, r, z, nr, nz, u, v) {
    const x = Math.cos(a), y = Math.sin(a);
    positions.push(x*r,y*r,z);
    normals.push(x*nr,y*nr,nz);
    uv.push(u,v);
    return positions.length/3-1;
  }
  // Radial section in half-widths. Duplicate edges for crisp changes of plane.
  const section = [[-.98,.22],[-.89,.42],[-.8,.42],[-.72,.25],[.72,.25],
    [.8,.42],[.89,.42],[.98,.22],[.98,-.2],[.79,-.34],[-.79,-.34],[-.98,-.2]];
  const steps = 12*count;
  section.forEach(([r,z],i) => {
    const [r1,z1] = section[(i+1)%section.length];
    const d = Math.hypot(r1-r,z1-z), nr = (z-z1)/d, nz = (r1-r)/d;
    for(let j=0;j<=steps;j++) {
      const a = TAU*j/steps, u = j*count/steps;
      const k = vertex(a,radius+r*width,z*width,nr,nz,u,i===3?r:2);
      vertex(a,radius+r1*width,z1*width,nr,nz,u,i===3?r1:2);
      if(j) indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  });
  // Granulation: little six-facet gold studs set in pairs beside each eye.
  for(let i=0;i<count;i++) for(const f of [.1875,.8125]) {
    const a = TAU*(i+f)/count;
    const top = vertex(a,radius,width*.51,0,1,0,2);
    for(let j=0;j<=6;j++) {
      const b = TAU*j/6, x = Math.cos(b), y = Math.sin(b);
      const k = vertex(a+width*.21*y/radius,radius+width*.21*x,width*.24,0,.46,0,2);
      normals[k*3] = .89*Math.cos(a+b);
      normals[k*3+1] = .89*Math.sin(a+b);
      if(j) indices.push(top,k-1,k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

export function createOphanim() {
  const group = new THREE.Group();
  group.name = 'Ophanim';
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, uniforms: { opacity: { value: 1 } },
  });
  // Share the standard material fade control with the rest of the shot.
  Object.defineProperty(material, 'opacity', {
    enumerable: true, configurable: true,
    get() { return this.uniforms.opacity.value; },
    set(value) { this.uniforms.opacity.value = value; },
  });
  const outer = new THREE.Mesh(hoop(.929,.072,12),material);
  const inner = new THREE.Mesh(hoop(.757,.066,10),material);
  group.add(outer,inner);
  function update(t) {
    outer.rotation.set(.29+.2*Math.sin(t*.28),-.43+.13*Math.cos(t*.39),t*.123,'YXZ');
    inner.rotation.set(-.48+.17*Math.sin(t*.36),.56+.21*Math.cos(t*.29),.24-t*.181,'YXZ');
  }
  update(0);
  function dispose() {
    group.removeFromParent();
    outer.geometry.dispose(); inner.geometry.dispose(); material.dispose();
  }
  return {group,update,dispose};
}
