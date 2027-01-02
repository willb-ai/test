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
    steel='#38424c',wine='#400f1b';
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
  // A folded shoulder cloth. The back of the warp hangs freely down the
  // spine; the front turns up to a narrow edge above the breast ornament.
  // Narrow woven bands and dentils are part of the same skinned panel.
  function shoulderCloth(field,border,warp,fall,asym){
    const levels=[
      [.262,1.312,.162,border],[.267,1.318,.167,warp],
      [.266,1.322,.166,border],[.265,1.329,.165,border],
      [.265,1.331,.165,warp],[.265,1.337,.165,warp],
      [.265,1.340,.165,border],[.265,1.35,.165,border],
      [.263,1.352,.164,warp],[.262,1.356,.164,warp],
      [.261,1.358,.164,field],[.25,1.37,.156,field],
      [.24,1.39,.15,field],[.224,1.405,.146,field],
      [.20,1.42,.13,field],[.175,1.433,.117,field],
      [.152,1.443,.111,field],[.132,1.449,.106,border],
      [.122,1.453,.103,warp],[.112,1.454,.1,border],[.077,1.45,.079,field]
    ];
    courses(levels,spine,(a,x,y,z,j)=>{
      const t=1-j/(levels.length-1),front=Math.cos(a);
      const fold=.038*Math.sin(10*a+2*t)+.026*Math.cos(17*a-t*3);
      const step=(j===4||j===5)?(.005*Math.sign(Math.sin(12*a+.1))):0;
      const hang=fade(.28,-.82,front);
      return [x*(1+fold),y+.025*t*front+asym*x-.018*t*fold
        -fall*hang*fade(.20,.75,t)+step+.006*Math.sin(a*4+t*5)*t,
        z*(1+fold)-.062*hang*fade(.11,.9,t),.86+4.3*fold];
    },80);
  }
  function sash(field,accent,welt){
    courses([[.182,.926,.16,welt],[.191,.931,.171,welt],
      [.192,.936,.172,accent],[.192,.94,.172,accent],[.192,.944,.172,field],
      [.194,.956,.173,field],[.194,.961,.173,accent],[.194,.966,.173,field],
      [.195,.985,.175,field],[.195,.99,.175,accent],[.195,.994,.175,accent],
      [.194,.998,.175,welt],[.18,1.001,.16,welt]],spine,(a,x,y,z,j)=>{
      const f=1+.018*Math.cos(8*a+.2*j);
      const teeth=j===6||j===7?.004*Math.cos(19*a):0;
      return [x*f,y+.05*x+.008*Math.cos(3*a)+teeth,z*f-.002];
    },72);
  }
  // A compact woven bag and a stitched leather purse share the same
  // suspended, slightly bowed profile. The flap covers the strap ends.
  function bag(x,y,z,k,thread){
    courses([[.024,-.086,.014,leather],[.063,-.081,.022,k],[.071,-.075,.039,k],
      [.074,-.069,.039,thread],[.074,-.065,.038,k],[.077,-.015,.042,k],
      [.077,.0,.041,leather],[.079,.005,.046,thread],[.078,.009,.045,k],
      [.075,.056,.041,k],[.061,.068,.031,thread],[.041,.073,.002,k]],
      'hips',(a,u,t,w)=>[x+u,t+y+.008*Math.cos(a*2)+u*.11,z+w-u*.26],28);
    bead([x,y+.006,z+.047],.011,.01,.006,gold,'hips');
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
    scarf('#42656d','#304950','#203138');
    flush('pilot');
  }
  if(id==='soto'){
    for(const d of [-1,1])lames(d,1.16);
    flush('field');
    scarf('#41505d','#31404a','#19222d',1.07);
    strap([[-.186,1.38,.121],[-.098,1.268,.181],[.05,1.125,.189],[.164,.99,.111]],.056,'#733e21');
    flush('captain');
    scarf('#97532f','#713c24','#482420',1.08);
    lames(-1,1.13);
    strap([[.158,1.398,.112],[.085,1.318,.163],[-.046,1.175,.175],[-.175,.98,.11]],.06,leather);
    flush('gunner');
    strap([[.184,1.399,.105],[.097,1.327,.157],[-.06,1.135,.184],[-.192,.963,.096]],.044,umber);
    sash('#723826','#b68754',leather);
    flush('seaman');
    scarf('#52706e','#354e54','#243138',1.06);
    flush('breeze');
  }
  if(id==='soldier'){
    scarf('#7b3a2e','#6a3025','#4f241f',1.104);
    flush('crimson');
    scarf('#705035','#51382b','#34251e',1.104);
    strap([[.163,1.389,.127],[.102,1.31,.185],[-.04,1.163,.207],[-.198,.96,.113]],.058,leather);
    flush('pioneer');
    strap([[.15,1.399,.121],[.088,1.316,.162],[-.025,1.135,.205],[-.155,1.07,.146]],.066,'#ac906a');
    flush('binding');
    shoulderCloth('#473634','#342322','#987349',.19,.096);
    flush('wool');
    strap([[-.158,1.396,.084],[-.1,1.298,.156],[.001,1.17,.211],[.114,1.033,.182],[.133,.938,.171]],.034,'#503428');
    bag(.099,.884,.207,'#513023','#946340');
    flush('purse');
  }
  if(id==='guard'){
    const flax='#d7b079', madder='#8d2a24', jade='#215253', russet='#633328';
    shoulderCloth('#802629','#451b1b',flax,.38,-.037);
    sash('#673123','#e5ad57','#421c19');
    flush('royal');
    shoulderCloth('#c5a476',jade,'#a3422d',.21,.111);
    sash(jade,flax,ink);
    flush('coastal');
    strap([[-.132,1.409,.075],[-.102,1.321,.131],[.015,1.207,.193],[.124,1.05,.157],[.144,.933,.115]],.032,russet);
    bag(.107,.878,.157,jade,flax);
    sash(russet,flax,madder);
    flush('runner');
    shoulderCloth('#363637',madder,flax,.126,-.072);
    flush('border');
    sash(madder,flax,ink);
    flush('woven');
  }
  if(id==='valverde'){
    cord([[-.096,1.443,.083],[-.096,1.21,.198],[0,1.127,.225],[.101,1.21,.192],[.096,1.443,.083]],.007,leather,'chest');
    rod([0,1.15,.217],[0,1.008,.236],.012,.011,gold,'chest');
    rod([-.044,1.098,.229],[.044,1.098,.229],.009,.009,edge,'chest');
    flush('cross');
  }
}
