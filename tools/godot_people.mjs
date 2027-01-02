// node tools/godot_people.mjs   (Node >= 22.15, no npm packages)
// Bake the project's own bind poses, scans, IK and acting clips. One library
// drives the whole cast. The model GLBs only carry skin, UVs and geometry.
import { registerHooks } from 'node:module';
import fs from 'node:fs/promises';
import {groom,crown} from './godot_portraits.mjs';
import {silhouette,tailor} from './godot_tailor.mjs';
const base = new URL('../game/', import.meta.url);
const out = new URL('../godot/characters/', import.meta.url);
await fs.mkdir(out, { recursive:true });
registerHooks({resolve(id, c, next) {
  return id === 'three' ? { shortCircuit:true, url:new URL('vendor/three.module.min.js', base).href } : next(id,c);
}});
globalThis.fetch = async url => new Response(await fs.readFile(url));
const load = src => import(new URL('js/chars/' + src + '.js', base));
const THREE = await import('three');
const { loadHmz } = await load('body/load');
const { partGeo } = await load('hero/asset');
const { createBody } = await load('body/skeleton');
const { createAnimator } = await load('anim');
const { CLIPS } = await load('anim_clips');
const { compile, I } = await load('anim_core');
const { stancePose, gait } = await load('anim_loco');
const { eyeGeo } = await load('body/skin');

function gesture(name, pose, fn) {
  const keys = [[0,pose],[6,{}]];
  CLIPS[name] = {name,kind:'gest',fade:.3,out:.32,overlap:1,dur:6,loop:[0,6],
    K:compile(keys,stancePose('relaxed','none','none'),[0,6]),fn};
}
// The men move shoulder to shoulder. The rescuer's left hand supports
// the other man's far ribs. The sick man's right arm rests over his neck.
gesture('shoulder_help', {
  s:[.08,0,-.09],c:[.055,.1,-.02],n:[-.04,.22,.01],
  L:[.594,1.144,-.111],Ls:1,Le:[.2,-.1,-.9],Lf:[.27,.32,.9],Ld:[.2,.99,0],
  R:[.275,.995,.204],Re:[.32,-.6,-.8],Rf:[0,-.85,.3],
}, (p,t,c) => {p[I.R+2]+=.072*Math.sin(c.phase*Math.PI*2);});
gesture('shoulder_lean', {
  s:[.19,-.02,.16],c:[.16,-.03,.05],n:[.05,-.12,-.06],
  R:[.574,1.425,.1],Rs:1,Re:[.3,.58,-.55],Rf:[.24,-.64,.72],Rd:[.86,0,.38],
  L:[.205,.857,.131],Le:[.27,-.55,-.86],Lf:[0,-1,.04],
}, (p,t,c) => {p[I.s]+=.036*Math.sin(c.phase*Math.PI*2);});
gesture('row', {L:[.14,1,.35],R:[.14,1,.35],Lf:[-.1,.3,1],Rf:[-.1,.3,1]},(p,t) => {
  const phase=t*Math.PI, c=Math.cos(phase);
  p[I.s]=.24*c;p[I.c]=.1*c;p[I.n]=-.19*c;
  for (const i of [I.L,I.R]) { p[i+2]=.336+.124*c;p[i+1]=1.07+.095*Math.sin(phase); }
});

// Give each standing loop its own silhouette. Leave hips and boots on the
// planted idle path. The watchman scans the horizon, the captain rests a
// hand on his belt, the others have a relaxed sway.
gesture('atBelt',{
  L:[.13,1.045,.228],Lf:[-.79,-.47,.018],Ld:[-.34,.72,-.19],Le:[.82,-.29,-.56],
  R:[.238,.892,.082],Rf:[-.13,-.96,.11],Rd:[-.12,.01,.88],Re:[.3,-.08,-1],
},(p,t)=>{
  p[I.L+1]+=.004*Math.sin(t*2.094);
  p[I.R+2]+=.011*Math.sin(t*1.047);
  p[I.R]+=.006*Math.cos(t*2.094);
});
gesture('lookout',{
  R:[.271,.903,.116],Rf:[-.13,-.88,.23],Rd:[-.14,.12,.79],Re:[.3,-.25,-1],
  L:[.284,.888,.014],Lf:[-.07,-.92,.1],Ld:[-.31,.05,.86],Le:[.37,-.18,-.93],
  n:[-.054,.02,.0],
},(p,t)=>{
  const breath=Math.cos(t*Math.PI/1.5);
  p[I.n+1]=-.17*Math.cos(t*Math.PI/3);
  p[I.n]+=.03*breath;
  p[I.R+2]+=.011*breath;
  p[I.L]+=.006*breath;
});

// Both approaches to the beach line. The low hand leads slightly ahead
// of the knee; at run time the tip stays in the same furrow in the sand.
for(const [hand,dir] of [['R',-1],['L',1]]){
  const other=hand==='R'?'L':'R';
  gesture('furrow'+hand,{
    s:[.11,dir*.08,-dir*.13],c:[.07,dir*.12,-dir*.06],n:[.19,dir*.18,dir*.065],
    [hand]:[.375,.899,.179],[hand+'s']:1,[hand+'d']:[.25,-.95,-.2],
    [hand+'e']:[.76,.17,-.46],[hand+'f']:[-.22,.03,.76],
    [other]:[.27,.97,.21],[other+'e']:[.75,-.32,-.69],
  },(p,t,c)=>{p[I[other]+2]+=.169*Math.sin(c.phase*Math.PI*2-dir);});
}

// A bearer braces the litter with one hand, letting the free arm move.
// Two sides, each with a matching stationary and loaded walking cycle.
for(const [hand,dir] of [['R',-1],['L',1]]){
  const other=hand==='R'?'L':'R';
  gesture('pole'+hand,{
    s:[.06,-dir*.035,dir*.025],c:[-.04,0,dir*.024],n:[.055,0,dir*.08],
    [hand]:[.244,1.439,.24],[hand+'s']:1,[hand+'d']:[0,.06,1],
    [hand+'e']:[.56,-.84,.12],[hand+'f']:[-.18,.91,0],
    [other]:[.247,.89,.128],[other+'e']:[.33,-.42,-.87],
  },(p,t,c)=>{p[I[other]+2]+=.133*Math.sin(c.phase*Math.PI*2-dir);});
}

function pack(body,id='') {
  const bones = body.skeleton.bones;
  const nodes = bones.map(b => {
    const children = b.children.map(c=>bones.indexOf(c)).filter(i=>i>=0);
    return {name:b.name,translation:b.position.toArray(),...(children.length?{children}:{})};
  });
  const scene = {nodes:bones.length?[0]:[]};
  const gl = { asset:{version:'2.0',generator:'168 / rig bake'},nodes,skins:[],scenes:[scene],scene:0,
    arrays:undefined,buffers:[],bufferViews:[],accessors:[],meshes:[],materials:[] };
  let bytes = 0;
  const blocks = [];
  function accessor(a, type, bounds=false) {
    const k = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];
    const bufferView = gl.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:a.byteLength}) - 1;
    blocks.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength));bytes+=a.byteLength;
    if (bytes%4) {blocks.push(Buffer.alloc(4-bytes%4)); bytes+=4-bytes%4;}
    const componentType = a instanceof Uint8Array?5121:a instanceof Uint16Array?5123:a instanceof Uint32Array?5125:5126;
    const d = {bufferView,componentType,type,count:a.length/k};
    if (bounds) {
      d.min = Array(k).fill(Infinity); d.max = Array(k).fill(-Infinity);
      for (let i=0;i<a.length;i++) {d.min[i%k]=Math.min(d.min[i%k],a[i]);d.max[i%k]=Math.max(d.max[i%k],a[i]);}
    }
    return gl.accessors.push(d)-1;
  }
  if(bones.length)gl.skins.push({name:'Skin',skeleton:0,joints:bones.map((_,i)=>i),inverseBindMatrices:accessor(new Float32Array(body.skeleton.boneInverses.flatMap(m=>m.elements)),'MAT4')});
  if(!bones.length)delete gl.skins;
  function mesh(name, g, color=null) {
    const {position:p,normal:n,skinWeight:w,skinIndex:j,uv}=g.attributes, count=p.count;
    const norm=new Float32Array(count*3),weights=new Float32Array(count*4),tex=new Float32Array(count*2);
    for(let i=0;i<count;i++) {
      norm.set([n.getX(i),n.getY(i),n.getZ(i)],3*i);
      if(uv) tex.set([uv.getX(i),uv.getY(i)],2*i);
      if(bones.length)weights.set([w.getX(i),w.getY(i),w.getZ(i),w.getW(i)],4*i);
    }
    const attributes={POSITION:accessor(p.array,'VEC3',true),NORMAL:accessor(norm,'VEC3'),
      TEXCOORD_0:accessor(tex,'VEC2')};
    if (bones.length) Object.assign(attributes,{JOINTS_0:accessor(j.array,'VEC4'),WEIGHTS_0:accessor(weights,'VEC4')});
    if(color)attributes.COLOR_0=accessor(color,'VEC3');
    if(g.attributes.aMat) {
      // The scan has independent pigment masks for skin, beard and steel.
      // Preserve them even on the border connecting the two UV charts.
      const mask=g.attributes.aMat.array.slice();
      for(let i=3;i<mask.length;i+=4)mask[i]=255;
      // Store the rest-pose warp coordinate in the unused alpha mask.
      // The tunic stripes follow the cloth as it folds around the legs.
      if(id==='guard'&&name==='body')for(let i=0;i<count;i++)
        mask[4*i+3]=Math.round(Math.min(1,Math.max(0,p.getY(i)-.400))*255);
      attributes.COLOR_0=accessor(mask,'VEC4');
      gl.accessors[attributes.COLOR_0].normalized=true;
    }
    const material=gl.materials.push({name,doubleSided:true})-1;
    const primitive={attributes,indices:accessor(g.index.array,'SCALAR'),material};
    const geom={name,primitives:[primitive]};
    const deltas=g.morphAttributes.position;
    if(deltas){
      const groups=[['blink','blinkL','blinkR'],['speak','part'],['brow','browIn'],['sit','sit'],['jaw','jaw'],['profile','profile']];
      for(const [id,...names] of groups) {
        const sources=deltas.filter(d=>names.includes(d.name));
        if(!sources.length)continue;
        const positions=new Float32Array(count*3);
        for(const src of sources)for(let i=0;i<positions.length;i++)positions[i]+=src.array[i];
        (primitive.targets??=[]).push({POSITION:accessor(positions,'VEC3',true)});
        (geom.extras??={targetNames:[]}).targetNames.push(id);
        (geom.weights??=[]).push(0);
      }
    }
    const mesh=gl.meshes.push(geom)-1;
    scene.nodes.push(nodes.push({name,skin:bones.length?0:undefined,mesh})-1);
  }
  function clip(name, frames, duration) {
    const times=accessor(Float32Array.from(frames,(_,i)=>duration*i/(frames.length-1)),'SCALAR',true);
    const channels=[],samplers=[];
    for(const [node,b] of bones.entries()) {
      const pathes=node===0 || frames.some(f=>f[node].translation.some((v,i)=>Math.abs(v-nodes[node].translation[i])>1e-5))?['rotation','translation']:['rotation'];
      for(const path of pathes) {
        const data = frames.map(f=>f[node][path]);
        if(path==='rotation'&&data.every(q=>Math.abs(q[3])>.999999))continue;
        const output=accessor(Float32Array.from(data.flat()),path==='translation'?'VEC3':'VEC4');
        const sampler=samplers.push({input:times,output,interpolation:'LINEAR'})-1;
        channels.push({sampler,target:{node,path}});
      }
    }
    (gl.animations??=[]).push({name,channels,samplers});
  }
  async function save(name) {
    gl.buffers.push({byteLength:bytes});
    const json=Buffer.from(JSON.stringify(gl)), jlen=Math.ceil(json.length/4)*4;
    const header=Buffer.from(Uint32Array.of(0x46546c67,2,28+jlen+bytes,jlen,0x4e4f534a).buffer);
    const bin=Buffer.from(Uint32Array.of(bytes,0x004e4942).buffer);
    const file=Buffer.concat([header,json,Buffer.alloc(jlen-json.length,32),bin,...blocks]);
    await fs.writeFile(new URL(name+'.glb',out),file);
    console.log(name, file.length, 'bytes');
  }
  return {mesh,clip,save};
}

const anims=[
  ['idle','atBelt',6],['watch','lookout',6],['rest',null,6.3],['walk',null,0,1.55],['run',null,0,4.75],['sprint',null,0,7.1],
  ['point','point',1.85,0,.8],['read','read',6,0,.8],['talk','talk_calm',4,0,.6],
  ['kneel','kneel_pray',4,0,4.4],['kneel_down','kneel_pray',4.3],['wounded','wounded',3,0,.6],
  ['shoulder_help','shoulder_help',0,1.36],['shoulder_lean','shoulder_lean',0,1.36],
  ['sleep','sleep',6.283,0,2],['wake','wake',2.4],['sit',null,5,0,0,'sit'],['row','row',2,0,0,'sit'],
  ['blade','draw_line',5.6],['pray','cross_self',2.8],['ride',null,3,0,0,'ride'],
  ['eat','eat',2.3],['drink','drink',2.3],['limp','limp',0,1.15],['crouch','land',.42,0,.15],
  ['cheer','cheer',2.5],['command','command',2.8],['beckon','beckon',2],['bow','bow_low',2],
  ['block','block',.5],['parry','parry',.48],['thrust','thrust',.82],['drop','death2',1.5],
  ['threshold','die_cross',11.5],['throne','sit_throne',6,0,3.2],['salute','salute',2.4],
  ['jump','jump',.54],['fall','fall',1.1],['land','land',.6],['sword','light1',.72],['hit','hit',.56],
  ['furrow_r','furrowR',0,3.6],['furrow_l','furrowL',0,3.6],
  ['bear_l','poleL',0,1.55],['bear_r','poleR',0,1.55],
  ['prop_l','poleL',3.75,0,.2],['prop_r','poleR',3.75,0,.2],
];
function bake(data,H) {
  for(const [name,clip,dur,v=0,start=0,stance='relaxed'] of anims){
    const h={...createBody(H,H.joints,1.7),height:1.7},anim=createAnimator(h);
    anim.setStance(stance);anim.setLocomotion(v,0,true);
    const cycle=v?1/gait(v,0).f:dur, frames=[], count=Math.ceil(cycle*24), dt=cycle/count;
    const tick=t=>{h.root.position.z+=v*t;anim.update(t);h.solve();};
    for(let t=0;t<1.15;t+=1/60)tick(1/60);
    if(clip) {
      anim.play(clip,{fade:.02,hold:true});
      // Settle the source animator's cross-fade before sampling a loop;
      // otherwise each wrap briefly snaps to a standing pose.
      for(let j=0;j<4;j++){anim.seek(start);tick(1/60);}
      anim.seek(start);
    }
    if(v){for(let i=0;i<60;i++)tick(1/60);tick((1-anim.phase)*cycle);}
    for(let i=0;i<=count;i++){
      tick(i===0?1e-5:dt);
      for(const side of 'LR')for(const finger of ['ix','md','rg','pk']){
        const grip=side==='R'&&['blade','sword','parry','thrust','block'].includes(name)
                     || ['furrow_','bear_','prop_'].some(action=>name===action+side.toLowerCase());
        const amount=grip?1:.25;
        for(let j=1;j<4;j++)h.bones[finger+j+side].rotation.z=(side==='L'?-1:1)*amount*(j===2?1.4:.82);
      }
      frames.push(h.skeleton.bones.map(b=>({rotation:b.quaternion.toArray(),translation:b.position.toArray()})));
    }
    if(v)frames[count]=frames[0];
    data.clip(name,frames,cycle);
  }
}

// The Sapa Inca has a separate atlas and hand-built regalia. His scan
// records sparse blendshape offsets on a different fixed-point scale.
function sapaMesh(H,name) {
  const read=id=>H.a[name+'_'+id], g=new THREE.BufferGeometry();
  const set=(prop,a,n,normalize=false)=>g.setAttribute(prop,new THREE.BufferAttribute(a,n,normalize));
  set('position',Float32Array.from(read('pos'),c=>c*H.scale),3);
  set('normal',read('nrm'),3,true);
  set('uv',read('uv'),2,true);
  if (name==='body'||name==='face') {
    const mask=new Uint8Array(read('pos').length/3*4);
    for(let i=0;i<mask.length;i+=4)mask[i]=name==='face'?255:read('mat')[i+1];
    set('aMat',mask,4,true);
  }
  set('skinIndex',read('si'),4);
  set('skinWeight',read('sw'),4,true);
  g.setIndex(new THREE.BufferAttribute(read('idx'),1));
  g.morphAttributes.position=(H.morphs[name]||[]).map(m=>{
    const a=new THREE.BufferAttribute(new Float32Array(read('pos').length),3);
    const idx=read('m_'+m+'_id'),values=read('m_'+m+'_d');
    const factor=m==='sit'?H.sitscale:H.mscale;
    for(let i=0;i<(idx?.length||0);i++)for(let j=0;j<3;j++)a.array[idx[i]*3+j]=values[i*3+j]*factor;
    a.name=m;
    return a;
  });
  return g;
}
// Rigid headpieces from the original sewn wardrobe share a bone offset.
const subset=process.argv.filter(k=>k.startsWith("--only=")).flatMap(k=>k.substring(7).split(","));
if(!process.argv.includes('--horse')&&!subset.length){
  await loadHmz('human');
  const {shapeOf}=await load('body/shape'),{clothGeo}=await load('body/cloth');
  const wardrobe=pack({skeleton:{bones:[]}}),shape=shapeOf({});
  for(const name of ['hat_black','hat_straw','flatcap_plume','cap_wool','burgonet','bonete']){
    const asset=await loadHmz('g_'+name);
    const g=clothGeo(shape,[{name,asset,opts:{}}],0);
    g.translate(0,-1.55,0);
    wardrobe.mesh(name,g,g.attributes.color.array.map(c=>Math.min(1,Math.max(0,c))));
  }
  await wardrobe.save('wardrobe');
}
if(process.argv.includes('--wardrobe'))process.exit(0);
if(!process.argv.includes('--horse')) for(const id of ['pizarro','soldier','soto','guard','valverde','sapa']){
  if(subset.length&&!subset.includes(id))continue;
  const sapa=id==='sapa',prefix=sapa?'':'hero/';
  const H=await loadHmz(prefix+id),body=createBody(H,H.joints,1.7),data=pack(body,id);
  const hero=id==='pizarro';
  for(const p of H.parts)if(!p.lod) {
    const g=sapa?sapaMesh(H,p.name):partGeo(id,p.name);
    if (p.name==='face'&&!sapa) {
      // Two variations of the same actor. Preserve lid, jaw and temple
      // seams and use the existing anatomical targets where available.
      const source=g.attributes.position;
      const block=(a,b,v)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
      for(const [name,parts] of [['jaw',{jawW:.94,cheek:.44,chin:.54}],['profile',{nose:.92,brow:.63,cheek:-.18}]]){
        const target=partGeo(id,p.name,parts).attributes.position;
        const d=new Float32Array(source.count*3);
        for(let i=0;i<source.count;i++){
          const x=source.getX(i),y=source.getY(i),z=source.getZ(i);
          const front=block(.067,.038,Math.abs(x))*block(1.639,1.605,y)*block(1.468,1.51,y)*block(.043,.082,z);
          const socket=block(.017,.024,Math.hypot(Math.abs(x)-.032,y-1.595));
          const region=front*socket;
          for(let k=0;k<3;k++) d[i*3+k]=(target.array[i*3+k]-source.array[i*3+k])*region;
          if(source===target){
            if(name==='jaw'){
              const f=block(1.581,1.501,y);
              d[i*3]=x*.143*f*region;
              d[i*3+2]=.004*f*region;
            }else{
              const tip=Math.exp(-((x*x+Math.pow(y-1.558,2))/.00044));
              d[i*3]=x*.21*tip*region;
              d[i*3+2]=.008*tip*region;
            }
          }
        }
        const a=new THREE.BufferAttribute(d,3);
        a.name=name;
        g.morphAttributes.position.push(a);
      }
    }
    const color=p.name==='reg'?crown(THREE,H,g):silhouette(id,p.name,g);
    data.mesh(p.name,g,color);
    if(!sapa && ['body','face'].includes(p.name)) {
      g.name=p.name;
      groom(THREE,id,g,data);
    }
  }
  // Iris detail stays fixed to each cornea as the eye turns. Analytic
  // shading avoids a grid of dark vertices in a close-up.
  const eyes=eyeGeo(H,.47,H.bones,28,22), dirs=eyes.attributes.aEye;
  const uv=new Float32Array(dirs.count*2);
  for(let i=0;i<dirs.count;i++){
    uv[2*i]=dirs.getX(i)*.5+.5;
    uv[2*i+1]=dirs.getY(i)*.5+.5;
  }
  eyes.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  data.mesh('eyes',eyes);
  if(hero)bake(data,H);
  if(!sapa)tailor(THREE,body,data,id);
  await data.save(id);
  for(const map of H.maps)for(const kind of ['col','nrm','orm']){
    const name=id+'_'+map+'_'+kind+'.webp';
    const dst=name.replace('sapa_face_','sapa_f_').replace('sapa_body_','sapa_b_');
    await fs.copyFile(new URL('assets/people/'+prefix+name,base),new URL(dst,out));
  }
}

if(subset.length)process.exit(0);

// Keep the quadruped rig independent. Existing articulated hoof IK, tack
// and mane movement are sampled after the gait settles to a steady speed.
const { horseDef } = await load('animals_horse');
const { Quad } = await load('animals_quad');
const def = horseDef({coat:'bay'});
const horse = new Quad(def, {calm:true,noFx:true,seed:168});
const skeleton = horse.mesh.skeleton;
const data = pack({skeleton});
for (const [name,g] of [['coat',def.geo[0]],['gold',def.gold],['steel',def.steel]]) {
  data.mesh(name,g,g.attributes.color.array.map(c=>Math.max(0,Math.min(c,1))));
}
for (const [name,v] of Object.entries({idle:0,walk:1.6,trot:3.8,canter:6.6,gallop:12})) {
  horse.anim.setLocomotion(v);
  for (let j=0;j<150;j++) horse.update(1/60);
  const cycle=v?horse.g.stride/v:6, count=Math.ceil(cycle*36), dt=cycle/count;
  const frames=[];
  for (let i=0;i<=count;i++) {
    horse.update(dt);
    frames.push(skeleton.bones.map(b=>({rotation:b.quaternion.toArray(),translation:b.position.toArray()})));
  }
  frames[count]=frames[0];
  data.clip(name,frames,cycle);
}
await data.save('horse');
