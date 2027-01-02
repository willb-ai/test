// node tools/mantle.test.mjs  (Node >=22.15)
import {registerHooks} from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir = new URL('../game/js/chars/', import.meta.url).href;
registerHooks({resolve(s,c,next) { return s==='three'? {url:new URL('../../vendor/three.module.min.js',dir).href,shortCircuit:true} : next(s,c); }});
// Stub browser decoding and the canvas used by the eye texture. The rig,
// animation, skinned body and mantle are the production implementations.
globalThis.fetch=async u=>new Response(await fs.readFile(u));
globalThis.Image=class {width=1;height=1;set src(s){this.path=s} async decode(){await fs.access(new URL(this.path))}};
globalThis.window={};globalThis.document={createElement(){return {getContext(){return new Proxy({getImageData:()=>({data:new Uint8Array(128*128*4)}),createLinearGradient(){return {addColorStop(){}}}}, {get(t,k) {return t[k] || (k==="createRadialGradient"&&t.createLinearGradient) || (()=>{})}})}}}};
const {createHuman,preloadHumans}=await import(dir+'human.js');
const {CAST}=await import(dir+'cast.js');
const {G}=await import(dir+'../core/ctx.js');
const THREE=await import('three');
G.scene=new THREE.Scene; G.camera=new THREE.PerspectiveCamera;
await preloadHumans(['pizarro_1527'], [0,1,2]);
const h=createHuman({...CAST.pizarro_1527.human,seed:8});
h.forceLod=0;h.wear('cloak',true);
h.update(1/60);h.root.updateMatrixWorld(true);h.skeleton.update();
// Ray cast from behind Pizarro through a sample of his *deformed* sleeve,
// hand and armour vertices, rather than checking the capsule math against itself.
const cape=h.root.children.find(m => m.name==='cloak'), body=h._meshes.find(m => m.name==='body');
const vertices=cape.geometry.attributes.position.array, triangles=cape.geometry.index.array;
const local=new THREE.Vector3(), bind=new THREE.Vector3(), mesh=body.geometry;
const vtx=[];
for(let i=0;i<mesh.attributes.position.count;i+=7) {
  bind.fromBufferAttribute(mesh.attributes.position,i);
  if(bind.y<.56||bind.y>1.53)continue;
  vtx.push(i);
}
// Index cloth triangles by 5cm tiles, allowing folds to overlap.
const tile = v => Math.floor(20*v);
function clothIndex() {
  const bins = new Map(), p=vertices;
  for(let i=0;i<triangles.length;i+=3){
    const a=3*triangles[i], b=3*triangles[i+1], c=3*triangles[i+2];
    // At the sewn collar the drape intentionally starts inside the tunic.
    if(cape.geometry.attributes.uv.getY(a/3)<.027)continue;
    const x0=tile(Math.min(p[a],p[b],p[c])),x1=tile(Math.max(p[a],p[b],p[c]));
    const y0=tile(Math.min(p[a+1],p[b+1],p[c+1])),y1=tile(Math.max(p[a+1],p[b+1],p[c+1]));
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const key=x*100+y;
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(i);
    }
  }
  return bins;
}
function depth({x,y,z}, bins) {
  const list=bins.get(tile(x)*100+tile(y)),p=vertices;
  if (!list)return Infinity;
  let d=Infinity;
  for(const i of list) {
    const a=3*triangles[i], b=3*triangles[i+1], c=3*triangles[i+2];
    const x0=p[b]-p[a],y0=p[b+1]-p[a+1],x1=p[c]-p[a],y1=p[c+1]-p[a+1];
    const u=x-p[a],v=y-p[a+1],det=x0*y1-y0*x1;
    const w0=(u*y1-v*x1)/det,w1=(v*x0-u*y0)/det;
    if(w0>=0&&w1>=0&&w0+w1<=1)d=Math.min(d,z-(w0*p[b+2]+w1*p[c+2]+(1-w0-w1)*p[a+2]));
  }
  return d;
}
for(const speed of [0,1.6,3.4,5.6,7.2,0]){
 h.anim.setLocomotion(speed);
 let tested=0;
 for(let frame=0;frame<64;frame++){
   h.root.position.z+=speed/60;
   h.update(1/60);
   h.root.updateMatrixWorld(true);
   h.skeleton.update();
   if(frame%4)continue;
   const bins=clothIndex();
   for(const i of vtx){
    body.getVertexPosition(i,local).divideScalar(cape.scale.x);
    const margin = depth(local, bins);
    if(!Number.isFinite(margin))continue;
    tested++;
    assert(margin >= 0, `${speed} m/s, frame ${frame}, vertex ${i} penetrated the cloth by ${-margin} m`);
   }
 }
 assert(tested > 5000, 'Too few vertices behind the drape to check collisions');
 console.log(`${speed} m/s: ${tested} posed body points clear of cloth`);
}
for (const level of [1,2,0]) {
 h.forceLod=level;
 h.update(1/60);
 assert.equal(h._meshes.find(m => m.name==='cloak'), cape, 'LOD replaced the mantle');
 assert(cape.castShadow);
}
h.wear('cloak',false);
assert(!cape.parent);
h.wear('cloak',true);
assert.equal(cape.parent, h.root);
h.dispose();
