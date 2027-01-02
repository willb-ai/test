// Make a distribution copy of our own character GLBs. Keep all animation,
// bindings, wardrobe, face targets and UV seams. Never edit the master meshes.
// Use meshoptimizer 1.3.0, or pass its module path as MESHOPT.
import fs from 'node:fs/promises';
import path from 'node:path';
const { MeshoptSimplifier: meshopt } = await import(process.env.MESHOPT || 'meshoptimizer');
await meshopt.ready;
const root = new URL('../godot/characters/', import.meta.url);
const dest = process.argv[2];
if (!dest || path.resolve(dest) === path.resolve(root.pathname)) throw Error('Provide a separate export directory.');
await fs.mkdir(dest,{recursive:true});
const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const formats={5126:Float32Array,5123:Uint16Array,5121:Uint8Array,5125:Uint32Array};
for (const name of ['pizarro','sapa','guard','soldier','soto','valverde']) {
  const glb=await fs.readFile(new URL(name+'.glb',root));
  const end=glb.readUInt32LE(12)+20;
  const gl=JSON.parse(glb.subarray(20,end));
  const data=gl.bufferViews.map(v=>glb.subarray(end+8+(v.byteOffset||0),end+8+(v.byteOffset||0)+v.byteLength));
  function read(id){
    const a=gl.accessors[id],src=data[a.bufferView];
    if(a.byteOffset || gl.bufferViews[a.bufferView].byteStride) throw Error('Unexpected interleaved accessor');
    return new formats[a.componentType](src.buffer,src.byteOffset,a.count*width[a.type]);
  }
  function write(id,array){
    const a=gl.accessors[id];
    a.count=array.length/width[a.type];
    data[a.bufferView]=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    if(a.min) {
      a.min.fill(Infinity);a.max.fill(-Infinity);
      array.forEach((v,i)=>{const c=i%width[a.type];a.min[c]=Math.min(v,a.min[c]);a.max[c]=Math.max(v,a.max[c]);});
    }
  }
  for(const mesh of gl.meshes){
    const target={body:name==='pizarro'?39000:26300,reg:35400,teeth:960}[mesh.name];
    if(!target)continue;
    for(const p of mesh.primitives){
      const source=Uint32Array.from(read(p.indices));
      if(source.length<=target*3)continue;
      const positions=read(p.attributes.POSITION);
      const normals=read(p.attributes.NORMAL);
      // Keep face and cornea topology intact; collapsing an eyelid changes
      // expressions. On the body protect the ring shared with the face
      // and include texture coordinates in the error metric.
      const uv=read(p.attributes.TEXCOORD_0);
      const lock=new Uint8Array(positions.length/3);
      const traits=new Float32Array(lock.length*5);
      for(let i=0;i<lock.length;i++){
        const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
        if(mesh.name==='body'&&y>1.452&&Math.abs(x)<.097&&z>.024)lock[i]=1;
        // Preserve the Sapa Inca’s scarlet fringe; otherwise the small
        // yarns collapse to long spikes in front of his forehead.
        if(mesh.name==='reg'&&y>1.583&&z>.06)lock[i]=1;
        for(let j=0;j<3;j++)traits[i*5+j]=normals[i*3+j];
        traits[i*5+3]=uv[i*2];
        traits[i*5+4]=uv[i*2+1];
      }
      const [idx,err]=meshopt.simplifyWithAttributes(source,positions,3,traits,5,[.022,.022,.022,.028,.028],
        lock,target*3,.016,['RegularizeLight']);
      const [remap,count]=meshopt.compactMesh(idx);
      if (count<3 || err>.0201)throw Error('Failed simplifying '+name);
      const attributes=[p.attributes,...(p.targets||[])].flatMap(a=>Object.values(a));
      for(const id of new Set(attributes)) {
        const a=read(id), stride=width[gl.accessors[id].type], out=new a.constructor(count*stride);
        for(let v=0;v<remap.length;v++){
          if(remap[v]>=count)continue;
          for(let c=0;c<stride;c++)out[remap[v]*stride+c]=a[v*stride+c];
        }
        write(id,out);
      }
      write(p.indices,new formats[gl.accessors[p.indices].componentType](idx));
      console.log(name,mesh.name,source.length/3,'→',idx.length/3);
    }
  }
  const chunks=[];
  let offset=0;
  data.forEach((buf,i)=>{
    const v=gl.bufferViews[i];
    v.byteOffset=offset;
    v.byteLength=buf.length;
    chunks.push(buf);
    offset+=buf.length;
    if(offset%4){chunks.push(Buffer.alloc(4-offset%4));offset+=4-offset%4;}
  });
  gl.buffers[0].byteLength=offset;
  const json=Buffer.from(JSON.stringify(gl));
  const len=Math.ceil(json.length/4)*4;
  const header=Buffer.from(Uint32Array.of(0x46546c67,2,28+len+offset,len,0x4e4f534a).buffer);
  const dataHeader=Buffer.from(Uint32Array.of(offset,0x004e4942).buffer);
  await fs.writeFile(path.join(dest,name+'.glb'),Buffer.concat([header,json,Buffer.alloc(len-json.length,32),dataHeader,...chunks]));
}
