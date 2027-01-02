// Pattern cuts in the original 1.70 m bind pose. Panels crossing joints
// interpolate the same spine and hip bones as the coat beneath them.
// Colours go to a single vertex-painted surface per costume.
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
const fade=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const tau=Math.PI*2;

export function silhouette(id,part,g){
  const {position:p,uv}=g.attributes;
  if(part==='cloak0'){
    const colors=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      const side=Math.min(u,1-u),hem=1-v,x=p.getX(i),y=p.getY(i);
      // Broad pleats and a heavy, slightly asymmetric outer hem.
      const drop=fade(1.42,.32,y);
      p.setXYZ(i,x*(1.045+drop*.189),
        y-drop*(.133+.033*Math.cos(x*8)+.011*Math.sin(x*32)),
        p.getZ(i)-.044*drop+.018*Math.sin(42*x+v*2.4)*drop);
      const trim=Math.max(1-fade(.01,.036,side),1-fade(.006,.032,hem),
        .71*(1-fade(.003,.023,Math.abs(hem-.065))));
      colors.set([trim,0,0],i*3);
    }
    g.deleteAttribute('normal');g.computeVertexNormals();
    return colors;
  }
  if(part!=='body')return null;
  const spanish=['pizarro','soldier','soto','valverde'].includes(id);
  if(!spanish)return null;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // Nipped waist with a flaring doublet. Leave the neck and gloves
    // unmodified, including boundary vertices shared with the face scan.
    const mid=fade(.28,.206,Math.abs(x));
    const waist=fade(.76,1.036,y)*fade(1.265,1.036,y);
    const flare=fade(1.24,1.38,y)*fade(1.472,1.38,y);
    const hem=fade(.53,.713,y)*fade(.925,.713,y);
    x*=1.-waist*mid*.103+flare*.062+hem*.062;
    z*=1.-waist*mid*.063+hem*.045;
    if(id==='pizarro'){
      const boot=fade(.14,.397,y)*fade(.502,.397,y);
      x+=(x-Math.sign(x)*.095)*.093*boot;
      z+=z*.103*boot;
    }
    p.setXYZ(i,x,y,z);
  }
  return null;
}

export function tailor(T,body,data,id){
  const idx=new Map(body.skeleton.bones.map((b,i)=>[b.name,i]));
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const gold='#d69a44',edge='#ffda83',umber='#4e271f',leather='#381c19',ink='#211922',
    steel='#38424c',rouge='#761829',wine='#400f1b',linen='#d4af79',blue='#18444e';
  let pos=[],nor=[],joint=[],w=[],color=[],tri=[],st=[];
  const spine = y=> {
    const hip=1-fade(.91,1.105,y),chest=fade(1.089,1.228,y);
    return [['hips',hip],['spine',1-hip-chest],['chest',chest]];
  };
  function panel(g,pigment,bone){
    const offset=pos.length/3;
    const c=new T.Color(pigment),P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;
    for(let i=0;i<P.count;i++){
      const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
      pos.push(x,y,z); nor.push(N.getX(i),N.getY(i),N.getZ(i));
      st.push(U?.getX(i)||0,U?.getY(i)||0);
      const links=typeof bone==='function'?bone(y,x,z):[[bone,1]];
      for(let j=0;j<4;j++){
        const [name,q]=links[j]||['hips',0];
        if(!idx.has(name))throw Error('Missing bone '+name);
        joint.push(idx.get(name));w.push(q);
      }
      color.push(c.r,c.g,c.b);
    }
    for(const j of g.index.array)tri.push(j+offset);
  }
  function flush(name){
    const g=new T.BufferGeometry();
    const push=(k,a,n,Type=Float32Array)=>g.setAttribute(k,new T.BufferAttribute(Type.from(a),n));
    push('position',pos,3);push('normal',nor,3);push('skinWeight',w,4);
    push('skinIndex',joint,4,Uint16Array);push('uv',st,2);g.setIndex(tri);
    data.mesh('kit_'+name,g,new Float32Array(color));
    pos=[];nor=[];joint=[];w=[];color=[];tri=[];st=[];
  }
  function bead(c,rx,ry,rz,k,bone='chest',n=12){
    const g=new T.SphereGeometry(1,rx>.04?20:n,rx>.04?13:7).scale(rx,ry,rz).translate(...c);
    panel(g,k,bone);
  }
  function cord(points,r,k,bone,flat=1){
    const path=new T.CatmullRomCurve3(points.map(q=>v(...q)));
    const g=new T.TubeGeometry(path,Math.max(3,points.length*2),r,7);
    if(flat!==1)g.scale(1,1,flat);
    panel(g,k,bone);
  }
  function rod(a,b,r,tr,k,bone,sides=12){
    const A=v(...a),B=v(...b),dir=B.clone().sub(A),p=A.lerp(B,.5);
    const g=new T.CylinderGeometry(tr,r,dir.length(),sides,1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize())).translate(...p.toArray());
    panel(g,k,bone);
  }
  // Elliptical turned sections for sewn cuffs, collars and hats.
  function lathe(cx,cz,levels,k,bone,angle=0,n=36){
    const g=new T.LatheGeometry(levels.map(([x,y])=>new T.Vector2(x,y)),n);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const [rx,y,rz]=levels[i%levels.length];
      const x=p.getX(i),z=p.getZ(i)*(rz/rx);
      p.setXYZ(i,cx+x,y+angle*x,cz+z);
    }
    g.computeVertexNormals();
    // The first and final rays are coincident. Average them to keep a
    // single moving highlight across the brim, collar and riding cuffs.
    const normals=g.attributes.normal;
    for(let i=0;i<levels.length;i++){
      const j=i+n*levels.length;
      const q=v(0,0,0).fromBufferAttribute(normals,i).add(v(0,0,0).fromBufferAttribute(normals,j)).normalize();
      normals.setXYZ(i,...q.toArray());normals.setXYZ(j,...q.toArray());
    }
    panel(g,k,bone);
  }
  function strap(path,width,k,bone=spine){
    const pts=path.map(a=>v(...a)),curve=new T.CatmullRomCurve3(pts);
    const steps=20,g=new T.PlaneGeometry(1,1,2,steps),p=g.attributes.position;
    const rails=[[],[]];
    for(let i=0;i<=steps;i++){
      const point=curve.getPoint(i/steps),d=curve.getTangent(i/steps);
      const cross=v(-d.y,d.x,0).normalize().multiplyScalar(width*.5);
      for(let j=0;j<3;j++){
        const q=point.clone().addScaledVector(cross,j-1);
        q.z+= j===1?.006:0;
        p.setXYZ(i*3+j,...q.toArray());
        if(j!==1&&i%4===0)rails[j/2].push(q.toArray());
      }
    }
    g.computeVertexNormals();panel(g,k,bone);
    for(const rail of rails)cord(rail,.0029,gold,bone);
  }
  function clasp(x,y,z,r){
    bead([x,y,z],r,r,.014,gold);
    bead([x,y,z+.009],r*.78,r*.78,.012,umber);
    bead([x,y,z+.016],r*.46,r*.46,.009,edge);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      bead([x+Math.cos(a)*r*.72,y+Math.sin(a)*r*.72,z+.018],.004,.004,.004,edge,'chest',6);
    }
  }
  function stole(k,b){
    lathe(0,.004,[[.208,1.324,.137],[.226,1.345,.147],[.179,1.405,.132],
      [.121,1.445,.107],[.105,1.459,.099],[.091,1.451,.093]],k,'chest',b);
    lathe(0,.004,[[.221,1.334,.149],[.228,1.346,.149]],gold,'chest',b);
    lathe(0,.004,[[.128,1.441,.11],[.117,1.45,.11]],gold,'chest',b);
    clasp(.116,1.379,.145,.033);
  }
  if(id==='pizarro'){
    strap([[-.18,1.402,.072],[-.147,1.347,.116],[-.081,1.282,.145],
      [-.008,1.2,.163],[.081,1.102,.141],[.168,.996,.087],[.19,.94,.023]],.065,leather);
    for(let j=0;j<7;j++) {
      const f=j/6;
      bead([mix(-.126,.073,f),mix(1.321,1.112,f),.135+.04*Math.sin(f*2.65)],.004,.004,.003,edge,spine,6);
    }
    // Broad thrown-back collar holds the mantle against the pauldrons.
    lathe(0,-.016,[[.206,1.371,.125],[.234,1.39,.127],[.155,1.445,.113],
      [.116,1.477,.101],[.099,1.477,.097]],wine,'chest',.034);
    lathe(0,-.016,[[.113,1.477,.104],[.118,1.467,.103]],gold,'chest',.034);
    for(const d of [-1,1]){
      clasp(d*.147,1.371,.102,.045);
      bead([d*.176,1.386,.026],.081,.05,.078,rouge);
    }
    cord([[-.146,1.371,.117],[-.082,1.317,.142],[0,1.295,.154],[.081,1.313,.143],[.146,1.368,.118]],.005,gold,'chest');
    // High, turned cuffs on the riding boots.
    for(const sign of [-1,1]){
      const bone=sign>0?'shinL':'shinR',x=sign*.095;
      lathe(x,-.013,[[.068,.345,.076],[.072,.404,.078],[.086,.457,.089],[.079,.464,.084],[.068,.425,.076]],umber,bone,sign*.135);
      lathe(x,-.013,[[.085,.448,.089],[.087,.456,.09]],'#a37342',bone,sign*.135);
    }
    flush('marshal');
    // An off-centre black felt brim, hand-bound cord and chased side badge.
    lathe(0,.006,[[.195,1.642,.185],[.202,1.648,.19],[.201,1.652,.19],[.131,1.664,.135],
      [.116,1.668,.123],[.113,1.674,.121],[.105,1.739,.115],[.100,1.747,.111],
      [.085,1.754,.091],[.001,1.751,.001]],ink,'head',-.122,76);
    lathe(0,.006,[[.112,1.677,.125],[.113,1.69,.124]],umber,'head',-.122);
    lathe(0,.006,[[.114,1.685,.126],[.114,1.691,.125]],gold,'head',-.122);
    bead([-.102,1.701,.067],.011,.019,.021,gold,'head');
    flush('captain_hat');
    // An angled sword frog, sword and empty scabbard share one suspension
    // point. The hilt comes away during the sand gesture and the duel.
    const point=k=>[.214+.211*k,.96-.799*k,.084-.355*k];
    strap([[.165,1.05,.087],[.195,.98,.065],[.226,.902,.014]],.049,umber);
    rod(point(0),point(.93),.026,.017,leather,'hips');
    for(const t of [0,.073,.19,.85,.91])rod(point(t),point(t+.024),t>.83?.021:.027,t>.83?.021:.027,gold,'hips');
    rod(point(.926),point(.962),.018,.006,edge,'hips');
    flush('sheath');
    rod(point(-.192),point(.013),.019,.014,leather,'hips');
    rod([.214,.917,.194],[.214,1.01,-.026],.011,.009,gold,'hips');
    bead(point(-.19),.029,.032,.033,gold,'hips');
    for(const t of [-.175,-.146,-.025,-.001])rod(point(t),point(t+.011),.02,.02,edge,'hips');
    flush('pommel');
    stole(blue,-.061);
    flush('pilot');
  }
  if(id==='soto'){
    stole('#283541',.087);
    strap([[-.186,1.38,.121],[-.098,1.268,.181],[.05,1.125,.189],[.164,.99,.111]],.083,'#733e21');
    flush('captain');
    stole('#6e2d18',-.061);
    for(const s of [-1,1]){
      const b=s<0?'clavR':'clavL';
      bead([s*.193,1.347,-.002],.095,.069,.111,steel,b);
      lathe(s*.193,-.002,[[.092,1.317,.104],[.097,1.323,.109]],gold,b,s*-.135);
    }
    flush('gunner');
    strap([[.184,1.399,.105],[.097,1.327,.157],[-.06,1.135,.184],[-.192,.963,.096]],.089,umber);
    flush('seaman');
  }
  if(id==='soldier'){
    stole('#83512b',-.088);
    strap([[.163,1.389,.127],[.102,1.31,.185],[-.04,1.163,.207],[-.198,.96,.113]],.078,leather);
    flush('pioneer');
    strap([[.15,1.399,.121],[.088,1.316,.162],[-.025,1.135,.205],[-.155,1.07,.146]],.083,linen);
    flush('binding');
  }
  if(id==='guard'){
    stole('#1a5450',.032);
    strap([[.165,1.403,.116],[.04,1.257,.175],[-.104,1.07,.141],[-.169,.954,.097]],.083,'#86382c');
    flush('runner');
  }
  if(id==='valverde'){
    cord([[-.096,1.443,.083],[-.096,1.21,.198],[0,1.127,.225],[.101,1.21,.192],[.096,1.443,.083]],.007,leather,'chest');
    rod([0,1.15,.217],[0,1.008,.236],.012,.011,gold,'chest');
    rod([-.044,1.098,.229],[.044,1.098,.229],.009,.009,edge,'chest');
    flush('cross');
  }
}
