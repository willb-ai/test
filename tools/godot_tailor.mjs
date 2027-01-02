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
  if(part==='face' && ['pizarro','soldier','soto'].includes(id)){
    // Local portrait corrections inside the temple seam in metres. Keep
    // the orbital rim and mouth shut line fixed, so speech, expression and
    // eye travel retain their original range after shaping the face.
    const captain=id==='pizarro',young=id==='soto';
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.abs(x);
      const front=fade(.040,.084,z)*fade(.078,.042,r);
      const beard=front*fade(1.509,1.467,y);
      const cheek=front*fade(1.531,1.556,y)*fade(1.583,1.556,y)*fade(.019,.046,r);
      const ridge=front*fade(1.604,1.614,y)*fade(1.64,1.618,y);
      const bridge=front*fade(.016,.003,r)*fade(1.588,1.556,y)*fade(1.535,1.554,y);
      p.setXYZ(i,x*(1+cheek*(young?.045:.067)+beard*(captain?-.13:.069)),
        y-(captain?.013:young?-.003:.005)*beard-bridge*(captain?.003:-.001),
        z+beard*(captain?.011:.004)+ridge*(captain?.004:.002)
          +bridge*(captain?.003:young?-.002:.001)+cheek*.002);
    }
    return null;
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
  const gold='#967044',edge='#cfaa73',umber='#4e271f',leather='#381c19',ink='#211922',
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
    for(const rail of rails)cord(rail,.0017,'#8e6748',bone);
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
  // Sewn courses measured in the bind pose. Extending one side over the
  // shoulder and bunching the other at the clasp gives the wrap its weight.
  // Each ring carries its own pigment in the relief, rather than a new draw.
  function courses(levels,bone,warp,n=64){
    const m=levels.length, g=new T.LatheGeometry(levels.map(([x,y])=>new T.Vector2(x,y)),n);
    const p=g.attributes.position,paint=[];
    for(let i=0;i<p.count;i++){
      const j=i%m,a=(Math.floor(i/m)%n)*tau/n;
      const [rx,y,rz,shade]=levels[j];
      const [x,dy,z,c=1]=warp(a,rx*Math.sin(a),y,rz*Math.cos(a),j);
      p.setXYZ(i,x,dy,z);
      const col=new T.Color(shade).multiplyScalar(c);
      paint.push(...col.toArray());
    }
    g.computeVertexNormals();
    const normal=g.attributes.normal;
    for(let i=0;i<m;i++){
      const j=i+n*m;
      const q=v(0,0,0).fromBufferAttribute(normal,i).add(v(0,0,0).fromBufferAttribute(normal,j)).normalize();
      normal.setXYZ(i,...q.toArray()); normal.setXYZ(j,...q.toArray());
    }
    panel(g,ink,bone);
    color.length-=paint.length;
    for(const c of paint)color.push(c);
  }
  function scarf(light,mid,shade,size=1){
    courses([
      [.152,1.349,.115,shade],[.207,1.357,.153,shade],[.220,1.368,.156,mid],
      [.213,1.377,.149,light],[.196,1.385,.137,shade],[.199,1.392,.141,mid],
      [.177,1.406,.135,light],[.151,1.415,.120,shade],[.157,1.423,.125,mid],
      [.146,1.434,.12,light],[.115,1.447,.111,mid],[.105,1.455,.109,shade],
      [.107,1.463,.113,mid],[.099,1.471,.104,light],[.078,1.466,.081,shade]
    ],'chest',(a,x,y,z,j)=>{
      const f=1-j/14, fold=Math.cos(8*a+2*f)+.61*Math.sin(13*a-f*3);
      const pull=Math.cos(a+.35+f*.47);
      const fullness=1+fold*.021;
      const shoulder=fade(.053,.14,Math.abs(x));
      const tuck=fade(.04,.105,z)*fade(.09,.035,Math.abs(x));
      const lift=shoulder*.027-tuck*(.014-.011*f);
      return [x*fullness*size,y+lift-.006-.026*pull*f-.019*Math.sin(2*a+f*2.1)*f+.002*fold,
        z*fullness*size+.003-.013*(1-f)**3+.014*shoulder,.86+.16*fold];
    },84);
  }
  function lames(s,scale=1){
    const side=s>0?'L':'R';
    // Overlapping fluted steel lames ride the upper arm. Feather the
    // top wing onto the clavicle so it stays under the cloak while waving.
    const bone=y=>{
      const t=fade(1.345,1.432,y)*.73;
      return [['clav'+side,t],['upperArm'+side,1-t]];
    };
    const dark='#272831', pewter='#73777b', field='#4c5055';
    for(let i=0;i<3;i++){
      const levels=[
        [.079,.0,.087,dark],[.088,.001,.094,steel],[.090,.004,.096,pewter],
        [.090,.008,.096,dark],[.09,.011,.096,gold],[.090,.014,.096,steel],
        [.089,.018,.096,field],[.087,.039,.092,field],[.084,.055,.089,dark]
      ];
      if(i===2)levels.push([.077,.066,.08,field],[.06,.083,.068,pewter],[.027,.094,.034,steel],[.0001,.096,.0001,steel]);
      courses(levels,bone,(a,x,y,z)=>{
        const flute=1+Math.cos(12*a)*.021;
        const lean=.99+i*.03;
        return [s*(.206-.003*i)+scale*x*lean*flute*(1-.37*fade(.0,-.068,s*x)),
          1.253+.043*i+y-.17*s*x+.008*Math.cos(2*a)*fade(.094,.046,y),z*scale*lean*flute];
      },48);
      for(const u of [.36,1.02]){
        const a=u*s;
        bead([s*(.206-.003*i)+Math.sin(a)*scale*.091*(.99+i*.03),
          1.279+.043*i-.015*Math.sin(u)+.008*Math.cos(2*a),
          Math.cos(a)*scale*.095*(.99+i*.03)],.005,.005,.005,edge,bone,7);
      }
    }
  }
  if(id==='pizarro'){
    for(const s of [-1,1])lames(s);
    scarf('#713831','#612d2a','#462122');
    strap([[-.156,1.394,.093],[-.13,1.341,.112],[-.078,1.27,.14],
      [-.009,1.185,.166],[.07,1.101,.151],[.121,1.04,.13],[.167,.983,.093]],.046,'#593429');
    // Harness buckle and keeper on the chest, in dull latten.
    for(const t of [-1,1]){
      rod([-.069+t*.022,1.255+t*.019,.155],[-.045+t*.022,1.228+t*.019,.163],.003,.003,gold,spine);
      const u=t<0?0:1;
      rod([-.091+u*.024,1.236-u*.027,.155+u*.008],[-.047+u*.024,1.274-u*.027,.155+u*.008],.003,.003,gold,spine);
    }
    rod([-.057,1.241,.159],[-.043,1.228,.168],.002,.002,edge,spine);
    for(let j=0;j<4;j++)bead([-.03+.018*j,1.21-.021*j,.173],.002,.002,.002,ink,spine,6);
    // A single lobed brass brooch with a garnet boss, inset on the high fold.
    const bx=-.106,by=1.372,bz=.146;
    bead([bx,by,bz],.029,.029,.011,leather);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      bead([bx+.018*Math.cos(a),by+.018*Math.sin(a),bz+.008],.008,.008,.005,gold,'chest',7);
    }
    bead([bx,by,bz+.011],.014,.014,.006,edge);
    bead([bx,by,bz+.016],.01,.01,.005,wine);
    // Wrinkled leather turn-downs and a rolled seam.
    for(const s of [-1,1]){
      courses([[.061,.342,.065,ink],[.079,.346,.083,leather],[.081,.351,.084,'#754934'],
        [.08,.36,.083,'#36221c'],[.072,.39,.078,'#412d25'],[.074,.399,.079,ink],
        [.077,.409,.081,'#4c3529'],[.075,.439,.08,'#39281e'],[.073,.443,.08,leather],
        [.069,.443,.074,ink]],s>0?'shinL':'shinR',(a,x,y,z)=>{
          const ripple=Math.cos(a*6+y*22)*.04;
          return [s*.095+x*(1+ripple),y+.017*Math.sin(a*s+.45)+.007*Math.cos(3*a),z*(1+ripple)-.008];
        },36);
    }
    flush('marshal');
    // A low soft bonnet. The brim curls above the right temple and the
    // crown settles onto the opposite side. Gather velvet into the band.
    courses([
      [.084,1.643,.103,ink],[.161,1.638,.153,'#241e1c'],[.171,1.639,.158,'#312722'],
      [.173,1.644,.159,'#594232'],[.171,1.649,.156,'#342a24'],[.15,1.653,.148,'#292524'],
      [.111,1.658,.121,ink],[.106,1.663,.118,'#40302b'],[.107,1.675,.119,'#533d32'],
      [.108,1.679,.12,gold],[.107,1.682,.119,ink],[.121,1.687,.127,'#231f1f'],
      [.136,1.695,.131,'#38302b'],[.138,1.712,.133,'#332b26'],[.119,1.726,.112,'#2f2a27'],
      [.067,1.737,.073,'#292321'],[.001,1.743,.001,'#252020']
    ],'head',(a,x,y,z,j)=>{
      const crown=fade(10,15,j), curl=fade(.112,.17,Math.hypot(x,z))*(j<7?1:0);
      const crease=(Math.cos(17*a+y*19)+.5*Math.sin(26*a+1))*fade(10,12,j)*fade(16,13,j);
      const sweep=.013*Math.sin(a*2+.2)+.007*Math.sin(3*a+1);
      return [x*(1+.039*crease)+.031*crown,
        y-.095*x+curl*(.012+sweep)+.005*crown*Math.sin(a*2)+.002*crease,
        z*(1+.027*crease)+.005-.021*crown,.9+crease*.12];
    },104);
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
    rod(point(-.208),point(-.19),.016,.025,edge,'hips');
    rod(point(-.19),point(-.17),.025,.014,steel,'hips');
    cord([[.214,.92,.19],[.204,.964,.211],[.196,1.061,.194],point(-.175)],.005,steel,'hips');
    for(const t of [-.175,-.146,-.025,-.001])rod(point(t),point(t+.011),.02,.02,edge,'hips');
    flush('pommel');
    stole(blue,-.061);
    flush('pilot');
  }
  if(id==='soto'){
    for(const d of [-1,1])lames(d,1.16);
    flush('field');
    scarf('#41505d','#31404a','#19222d',1.07);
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
    scarf('#7b3a2e','#6a3025','#4f241f',1.104);
    flush('crimson');
    scarf('#705035','#51382b','#34251e',1.104);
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
