// The reverse angle of the eclipse. The first shot looks up past moving
// banks of cloud. The second follows the same line of sight down into the yard.
import * as THREE from 'three';
import { G, rng, smooth } from '../core/ctx.js';
import { createOphanim } from './ophanim.js';
import { createPinion } from './pinions.js';
import { createCelestialFace } from './heaven_face.js';

// All the cloud layers share one small repeating noise texture.
const cloudVertex = `
  varying vec2 vUV;
  void main(){
    vUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const cloudFragment = `
  varying vec2 vUV;
  uniform sampler2D field;
  uniform float time, layer;
  float noise(vec2 p) {return texture2D(field,p/256.).x;}
  float folds(vec2 p){
    mat2 turn=mat2(1.61,-1.24,1.24,1.61);
    float f=0.,a=.53;
    for(int i=0;i<6;i++){f+=a*noise(p);p=turn*p+vec2(6.8,1.7);a*=.50;}
    return f;
  }
  void main(){
    vec2 p=(vUV-.5)*vec2(3.5,1.55);
    vec2 wind=vec2(.07,-.018)*time;
    vec2 x=p*vec2(6.,9.)+12.64+layer*41.9+wind;
    x+=1.6*vec2(noise(x*.72+wind),noise(x*.6-wind));
    float f=folds(x), r=length(p*vec2(.8,1.));
    vec3 night=vec3(.0025,.005,.012), slate=vec3(.031,.058,.092);
    vec3 sun=vec3(1.,.475,.16);
    if(layer<.5){
      vec2 ray=p-vec2(0.,.046);
      float a=atan(ray.y,ray.x);
      float shaft=pow(noise(vec2(a*18.,time*.028)),3.);
      float fire=exp(-r*3.6)*(1.5+shaft*2.5);
      float bank=smoothstep(.15,.72,f+.12*p.y);
      vec3 sky=mix(night,slate,bank*bank);
      sky+=sun*fire*(.035+pow(1.-bank,2.1)*4.6);
      sky+=vec3(1.,.73,.37)*exp(-7.*length(ray))*3.2;
      sky+=sun*pow(noise(vec2(a*38.,14.)),4.)*exp(-r*4.)*2.2;
      sky*=1.-.73*smoothstep(.48,1.33,r);
      gl_FragColor=vec4(sky,1.);
    }else{
      float edge=-p.y+abs(p.x)*.19+f*.56-.64;
      if(layer>1.5)edge+=.037-.103*sin(2.7*p.x+1.7);
      float mass=smoothstep(-.04,.08,edge);
      float flame=exp(-abs(edge)*21.)*exp(-abs(p.x)*1.85);
      vec3 c=mix(night,slate*.54,smoothstep(.26,.81,f));
      c+=sun*flame*(1.-mass*.78)*.84;
      gl_FragColor=vec4(c,mass*(layer < 1.5 ? .94 : .85));
    }
  }`;

export function createHeavens() {
  const group = new THREE.Group(), children = [], resources = [], motion = [];
  group.name = 'Above Cajamarca';
  // Work in a local frame tilted towards the ground, high beyond the mountains.
  group.position.set(0, 1860, 0);
  group.rotation.x = .63;
  group.scale.setScalar(18);
  group.updateMatrixWorld();
  const put = (parent, o) => { children.push(o); parent.add(o.group); return o.group; };
  function mesh(parent, geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    resources.push(geo, mat); parent.add(m); return m;
  }
  const random = rng(1533), pixels = new Uint8Array(256*256);
  for (let i=0; i<pixels.length; i++) pixels[i] = random()*256;
  const field = new THREE.DataTexture(pixels,256,256,THREE.RedFormat);
  field.wrapS = field.wrapT = THREE.RepeatWrapping;
  field.minFilter = field.magFilter = THREE.LinearFilter;
  field.needsUpdate = true;
  resources.push(field);
  const clock = {value:0};
  for (const [layer,z,w] of [[0,-12,36],[1,1.1,19],[2,4,14]]) {
    const cloud = mesh(group,new THREE.PlaneGeometry(w,w*.49),new THREE.ShaderMaterial({
      uniforms:{field:{value:field},time:clock,layer:{value:layer}},
      vertexShader:cloudVertex, fragmentShader:cloudFragment, transparent:layer>0, depthWrite:layer===0,
    }));
    cloud.position.z = z;
    cloud.renderOrder = 20 + layer;
  }
  // Backlit sparks give a sense of the distance from one bank to the next.
  const pts=[];
  for(let i=0;i<820;i++) pts.push((random()-.5)*21,(random()-.5)*12,random()*9-7);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),
    new THREE.PointsMaterial({size:.032,color:0xffc17d,transparent:true,opacity:.62,depthWrite:false,fog:false}));
  group.add(dust); resources.push(dust.geometry,dust.material);
  // Reuse the same vertex buffers across the host, including mirrored wings.
  const head=createCelestialFace(), wings=[createPinion(),createPinion({cherub:true})];
  children.push(head,...wings);
  function messenger(side) {
    const choir = new THREE.Group(), cherub = !!side;
    group.add(choir);
    choir.position.set(side*6.72,cherub ? .94 : .34,cherub ? -3.2 : 0);
    if (cherub) { choir.scale.setScalar(.73); choir.rotation.y=-side*.54; }
    const face = head.group.clone(); choir.add(face);
    face.scale.setScalar(cherub ? .66 : .64);
    face.rotation.x=.23;
    face.position.z=.54;
    const halo = mesh(choir,new THREE.RingGeometry(.70,.72,96),
      new THREE.MeshBasicMaterial({color:new THREE.Color(1.75,.82,.21),fog:false,side:THREE.DoubleSide}));
    halo.position.set(0,.04,.46);
    // Fold the lower pair across one another. The primaries open more slowly
    // than the inner coverts. The face remains motionless.
    const spans=cherub
      ? [[.27,.03,.8,.9,1.07,-.24],[.15,-.46,-.91,1.02,1.25,.05]]
      : [[.22,.16,.72,.88,1.04,-.32],[.24,-.14,.016,1.01,1.04,-.14],[-.05,-.45,-1.22,1,1.12,.13]];
    for (const sign of [-1,1]) for (const [i,[x,y,angle,sx,sy,z]] of spans.entries()) {
      const wing = wings[Number(cherub)].group.clone(); choir.add(wing);
      wing.position.set(x*sign,y,z + (sign > 0 ? .09 : 0));
      wing.scale.set(sign*sx, sy, 1);
      motion.push(t=>{
        const breath=Math.sin(t*.44+i*.92+side*.65);
        wing.rotation.set(.14*breath,sign*(.26+breath*.13-i*.16),sign*(angle+.056*breath),'ZYX');
      });
    }
  }
  messenger(-1); messenger(1); messenger(0);
  for (const side of [-1,1]) {
    const o=createOphanim(), wheel=put(group,o);
    wheel.position.set(side*3.83,-1.21,2.12); wheel.scale.setScalar(.78);
    wheel.rotation.y=-side*.2;
    motion.push(t=>o.update((side+1)*5+t*.85));
  }
  const point=(x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(group.matrixWorld).toArray();
  return {
    group,
    view(t){
      const u=smooth(0,10,t);
      return {from:point(-.38+u*.72,-1.58+u*1.12,14.7-u*3.7),look:point(0,.06+u*.11,0)};
    },
    update(t) {
      clock.value=t; dust.position.set(.023*t,.041*t,0);
      for(const f of motion) f(t);
    },
    dispose(){
      group.removeFromParent();
      for(const o of children) o.dispose();
      for(const r of resources) r.dispose();
    },
  };
}

export async function watch(C, x, z, floor) {
  const sky=createHeavens(), start=C.t;
  let live=true;
  const stop=()=>{if(live){live=false;sky.dispose();}};
  C.made.push(stop);
  G.scene.add(sky.group);
  sky.update(0);
  const off=C.tick(()=>sky.update(C.t-start));
  C.shot({from:t=>sky.view(t).from,look:t=>sky.view(t).look,lens:30,dur:10,free:true,hand:0,tag:'above the cloud'});
  await C.wait(10);
  off(); stop();
  // Drift from the torchlit crowd to the one person standing apart from it.
  // Both the point of attention and the camera slow as we reach the ground.
  const height = t => 128*Math.exp(-3.13*smooth(-1,9,t));
  C.sky({ambSky:'#576383',ambGround:'#482c29',ambI:1.4,exposure:1.28});
  await C.take({
    from(t,out){
      const h=height(t);
      return out.set(x+.79*h,floor+1.4+h,z+.68*h);
    },
    look(t,out){
      return out.set(x+42*(1-smooth(0,5.6,t)),floor+1.4,z);
    },
    lens:29,lensTo:48,dur:9,ease:'heavy',free:true,hand:0,tag:'the square below',
  });
}
