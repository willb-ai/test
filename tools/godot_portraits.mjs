// Finishing steps shared by the full and distribution meshes. Material
// weights are from the original 3D scans, before the engine packs the skin.
export function groom(T, model, core, data) {
  if (model==='sapa')return;
  const {position:p,normal:n,skinWeight:w,skinIndex:j,aMat:mask,uv}=core.attributes;
  const xyz=[],norm=[],st=[],weights=[],joints=[],indices=[],pigment=[];
  let state=168;
  const dice=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const P=i=>v(p.getX(i),p.getY(i),p.getZ(i));
  const N=i=>v(n.getX(i),n.getY(i),n.getZ(i));
  // Interpolate points on a hair-covered surface. A groom follows the
  // skin across a joint using the nearest root's existing skin weights.
  const order=core.index.array;
  for(let i=0;i<order.length;i+=3){
    const a=order[i],b=order[i+1],c=order[i+2];
    if(mask.getY(a)+mask.getY(b)+mask.getY(c)<2.48||p.getY(a)<1.4)continue;
    const A=P(a),B=P(b),C=P(c);
    const area=new T.Triangle(A,B,C).getArea();
    const beard=A.y<1.555&&A.z>.042;
    if(beard&&['valverde','guard'].includes(model))continue;
    // Never comb eyebrows onto the cornea, or moustaches across the
    // mouth. Keep the backs of the two helmet meshes clean as well.
    if (A.z>.018 && A.y>1.552 && A.y<1.642 && Math.abs(A.x)<.068)continue;
    if (beard && A.y>1.51 && Math.abs(A.x)<.038)continue;
    if (['soldier','guard'].includes(model) && (A.y>1.564 || Math.abs(A.x)>.085))continue;
    const density=beard?92000:14900;
    let count=Math.min(13,Math.floor(dice()+area*density));
    for(let u=0;u<count;u++){
      const m=Math.sqrt(dice()),t=dice()*m,wa=1-m,wb=m-t,wc=t;
      const root=A.clone().multiplyScalar(wa).addScaledVector(B,wb).addScaledVector(C,wc);
      const up=N(a).multiplyScalar(wa).addScaledVector(N(b),wb).addScaledVector(N(c),wc).normalize();
      const dir=beard?v(-root.x*3.+dice()*.34-.17,-1,.04+dice()*.25):
        v(.27*Math.sin(61*root.y+12*root.x),-.82,-.51-dice()*.22);
      dir.addScaledVector(up,-.83*dir.dot(up)).normalize();
      const across=up.clone().cross(dir).normalize();
      const length=beard?.004+.008*dice():.005+.012*dice();
      const width=beard?.00043+.00054*dice():.00063+.001*dice();
      const base=xyz.length/3, tone=.46+.46*dice();
      const U=uv.getX(a)*wa+uv.getX(b)*wb+uv.getX(c)*wc;
      const V=uv.getY(a)*wa+uv.getY(b)*wb+uv.getY(c)*wc;
      const k=wa>wb&&wa>wc?a:wb>wc?b:c;
      const bend=(dice()-.5)*.28;
      for(const [q,s] of [[0,-1],[0,1],[.49,-.66],[.49,.66],[1,0]]){
        const f=root.clone().addScaledVector(dir,q*length)
          .addScaledVector(across,s*width+q*q*length*bend)
          .addScaledVector(up,-.0009+length*(.4*q-.24*q*q));
        const normal=up.clone().addScaledVector(across,s*.23).normalize();
        xyz.push(...f.toArray());norm.push(...normal.toArray());st.push(U,V);
        joints.push(j.getX(k),j.getY(k),j.getZ(k),j.getW(k));
        weights.push(w.getX(k),w.getY(k),w.getZ(k),w.getW(k));
        pigment.push(tone,.95,0);
      }
      for(const h of [0,2,1,1,2,3,2,4,3])indices.push(base+h);
    }
  }
  if(!indices.length)return;
  const g=new T.BufferGeometry();
  const set=(id,arr,len,Type=Float32Array)=>g.setAttribute(id,new T.BufferAttribute(Type.from(arr),len));
  set('position',xyz,3);set('normal',norm,3);set('uv',st,2);
  set('skinWeight',weights,4);set('skinIndex',joints,4,Uint16Array);g.setIndex(indices);
  data.mesh('tufts_'+(core.name==='face'?'face':'head'),g,new Float32Array(pigment));
}

// The royal accessory atlas includes two mutually exclusive headbands.
// Do not render the mourning band through the court fringe.
export function crown(T,h,g) {
  const group=h.a.reg_mat, order=g.index.array, p=g.attributes.position;
  const kept=[];
  for (let i=0;i<order.length;i+=3){
    if(group[order[i]*4+2]!==16)kept.push(order[i],order[i+1],order[i+2]);
  }
  g.setIndex(kept);
  const colour=Float32Array.from(h.a.reg_rgb,c=>c/65535);
  for(let i=0;i<p.count;i++) {
    const tag=group[i*4+2],z=p.getZ(i),y=p.getY(i);
    if(tag!==32)continue;
    const w=T.MathUtils.smoothstep(z,.034,.111)*(1-T.MathUtils.smoothstep(y,1.633,1.708));
    p.setY(i,y+.004*w);
    if(colour[i*3]<.22 && z>.085){
      const ink=colour[i*3];
      colour[i*3]=.22+ink*.57;
      colour[i*3+1]=.012+ink*.09;
      colour[i*3+2]=.016+ink*.1;
    }
  }
  return colour;
}
