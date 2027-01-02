// A cast bronze face. All lights live in the sculpture's frame so the long shot
// retains the same relief as the close view, even above the level's lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { human, shapeOf, sparse, normalsOf, skinGeo } from '../chars/body/shape.js';
import { eyeGeo } from '../chars/body/skin.js';

const vertexShader = `
#ifdef BRONZE
  attribute vec4 aSh1;
#endif
#ifdef EYES
  attribute vec4 aEye;
#endif
varying vec3 P, N;
varying vec2 detail;
void main(){
  P = position;
  N = normal;
  #ifdef BRONZE
    detail = vec2(aSh1.w,0.);
  #elif defined(EYES)
    detail = aEye.xy;
  #else
    detail = uv;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;
const fragmentShader = `
varying vec3 P, N;
varying vec2 detail;
uniform vec2 eye;
float sat(float a){return clamp(a,0.,1.);}
float square(float a){return a*a;}
void main(){
  vec3 n = normalize(N);
  vec3 gold = vec3(1.,.48,.13);
  vec3 hot = vec3(1.,.745,.35);
  #ifdef EYES
    // A small molten centre under the lid. The edge falls away into shadow.
    vec2 offset = detail + vec2(.045*sign(P.x),.245);
    float r = length(offset);
    float rays = .5+.5*sin(atan(offset.y,offset.x)*31.);
    vec3 col = gold*(.23+.30*sat(n.z)) + hot*(1.-smoothstep(.24,.68,r))*(1.45+.18*rays);
    col += vec3(2.,1.8,1.1)*(1.-smoothstep(.07,.25,r));
  #else
    float front = sat(n.z);
    float torch = sat(dot(n,normalize(vec3(-.25,-.45,.86))));
    float key = sat(dot(n,normalize(vec3(.49,.76,.48))));
    float crown = sat(dot(n,normalize(vec3(.0,.92,-.39))));
    float rim = pow(1.-front,2.5);
    float shine = pow(sat(dot(n,normalize(vec3(.32,.52,.8)))),24.);
    float tip = pow(sat(dot(n,normalize(vec3(-.13,-.25,1.)))),38.);
    float side = pow(sat(.87*abs(n.x)+.49*n.z),19.);
    vec3 col = vec3(.008,.003,.002) + gold*(.09*torch*torch + .34*key*key);
    col += hot*(.65*shine+.21*tip+.35*side);
    #ifdef BRONZE
      vec2 q = vec2(abs(P.x),P.y) - eye;
      float socket = exp(-square(q.x/.188)-square(q.y/.112));
      float lit = smoothstep(.34,.655,P.z);
      float ao = sat(detail.x);
      col *= (.02+.98*ao*ao*ao)*(.03+.97*lit*lit)*(1.-.95*socket);
      // The fine, dark curve of the brow beneath a raised gilded edge.
      float u = (q.x-.014)/.206;
      float bow = q.y - .151 + .056*u*u - .004*u;
      float breadth = .029*sat(.88-u*.47);
      float end = 1.-smoothstep(.62,1.15,abs(u));
      col *= 1.-.91*end*(1.-smoothstep(breadth*.42,breadth+.009,abs(bow)))*lit;
      col += gold*(.09*end*exp(-square((bow-breadth-.007)/.009)) + .045*socket)*lit;
      col += hot*(.63*rim+1.2*crown*crown)*lit*ao;
    #else
      // Chased grooves follow the turn of every lock.
      float groove = detail.y*6.283185*8. + 5.*detail.x;
      float cut = .35+.23*cos(groove)+.16*cos(2.*groove+.4);
      float line = pow(.5+.5*cos(1.5*groove+3.*sin(6.*detail.x)),8.);
      col = (col*.33 + gold*(.47*rim+1.5*crown*crown))*cut;
      col += gold*line*(.035+.34*shine+.29*side+.5*crown);
      col *= .30+.70*smoothstep(-.45,.94,P.y);
    #endif
    // Fine variation in the burnished surface.
    vec3 m = fract(P*vec3(287.3,359.8,449.2));
    m += dot(m,m.yzx+19.19);
    col *= .94+.12*fract((m.x+m.y)*m.z);
  #endif
  #ifndef EYES
    // Seen against the sun, only the profile and light under the brow remain.
    col *= .15 + .68*pow(1.-sat(n.z),2.);
  #endif
  gl_FragColor = vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Each lock has a broad root and a tapered return. Ridges and hollows are
// carved into the silhouette as well as into the metal's reflected light.
function curls() {
  const parts = [];
  function lock(radius, path) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
    const count = path.length*6, sides = 14;
    const tube = new THREE.TubeGeometry(curve, count, radius, sides);
    const { position, normal } = tube.attributes;
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i=0; i<position.count; ++i) {
      const t = Math.floor(i/(sides+1))/count;
      const theta = i%(sides+1)*Math.PI*2/sides;
      const k = Math.sin(Math.PI*Math.pow(t,1.4))**.46;
      const swell = (.02+.98*k)*(1-.63*t*t*t)*(1+.077*Math.sin(5*theta+4*t));
      v.fromBufferAttribute(position,i).addScaledVector(n.fromBufferAttribute(normal,i), radius*(swell-1));
      position.setXYZ(i,v.x,v.y,v.z);
    }
    const mirror = tube.clone().scale(-1,1,1), ix = mirror.index.array;
    for (let i=0; i<ix.length; i+=3) {
      const a = ix[i]; ix[i] = ix[i+1]; ix[i+1] = a;
    }
    parts.push(tube,mirror);
  }
  lock(.153, [[.04,.59,.36],[.09,.839,.38],[.33,.858,.28],[.58,.59,.21],[.70,.31,.13],[.66,.12,.26],[.59,.23,.31]]);
  lock(.144, [[.0,.55,.40],[.08,.73,.56],[.31,.66,.60],[.50,.55,.5],[.56,.39,.41],[.51,.30,.45],[.47,.37,.5]]);
  lock(.094, [[.29,.71,.48],[.20,.63,.59],[.09,.57,.655],[.04,.472,.68],[.10,.427,.67],[.144,.48,.64]]);
  lock(.155, [[.29,.68,.21],[.59,.55,.27],[.70,.35,.36],[.625,.14,.362],[.695,-.048,.40],[.764,.027,.41],[.725,.074,.41]]);
  lock(.17, [[.40,.62,.05],[.71,.40,.01],[.78,.09,.04],[.78,-.14,.12],[.684,-.36,.23],[.76,-.50,.22],[.83,-.40,.21]]);
  lock(.116, [[.57,.25,.29],[.636,.035,.382],[.72,-.114,.37],[.697,-.277,.37],[.592,-.32,.315],[.608,-.218,.33]]);
  lock(.14, [[.73,.05,.08],[.80,-.23,.044],[.737,-.47,.057],[.60,-.63,.14],[.61,-.78,.15],[.74,-.72,.15]]);
  lock(.105, [[.695,-.27,.16],[.601,-.41,.255],[.535,-.57,.24],[.61,-.675,.23],[.68,-.598,.26]]);
  lock(.08, [[.0,.71,.42],[.09,.59,.59],[.27,.56,.64],[.37,.63,.61],[.32,.73,.59],[.24,.705,.61]]);
  lock(.07, [[.49,.51,.34],[.64,.4,.46],[.6,.25,.465],[.55,.1,.46],[.58,.02,.47],[.612,.047,.47]]);
  const hair = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  hair.computeBoundingBox();
  hair.scale(1,1/hair.boundingBox.max.y,1);
  return hair;
}

export function createCelestialFace() {
  const group = new THREE.Group();
  group.name = 'The face within the wings';
  // Use the same head topology and eyelid morphs as the cast. Never modify
  // the cached template or the shared expression buffers.
  const B = human();
  const S = shapeOf({ sex:.64, age:21, face:{ planes:.34, noseLong:.08, lipUp:.3, lipLow:.18, jawBone:-.25, chinOut:.12, cheekVol:.25, eyeSize:.18 } });
  const V = S.V.slice();
  for (const [name,w] of Object.entries({ blinkL:.43, blinkR:.43, browIn:.26, press:.15 })) sparse(V,B,B.H.expr[name].p,w);
  const face = skinGeo({ ...S, V, N:normalsOf(V,B) },0,'head');
  const eyes = eyeGeo(S,.47,B.H.bones);
  face.computeBoundingBox();
  const { min, max } = face.boundingBox;
  const scale = 1.88/(max.y-min.y), low = min.y;
  const [x,y] = S.joints.eyeL, eye = new THREE.Vector2(x*scale,(y-low)*scale-1);
  for (const g of [face,eyes]) {
    g.translate(0,-low,-.028).scale(scale,scale,scale).translate(0,-1,0);
  }
  const pieces = [];
  for (const [kind,geometry] of [['BRONZE',face],['EYES',eyes],['CURLS',curls()]]) {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, defines:{[kind]:1}, uniforms:{eye:{value:eye}},
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = kind;
    pieces.push(mesh);
    group.add(mesh);
  }
  return { group, dispose() {
    group.removeFromParent();
    for (const m of pieces) { m.geometry.dispose(); m.material.dispose(); }
    group.clear();
  } };
}
