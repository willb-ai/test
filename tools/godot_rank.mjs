// Bake only the head from the original guard's distant mesh. No animation
// rig or Blender installation is needed. Godot 4.7.2, Node 22.15+.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import fs from 'node:fs/promises';
const base=new URL('../game/',import.meta.url);
registerHooks({resolve(id,c,next){return id==='three'?{shortCircuit:true,url:new URL('vendor/three.module.min.js',base).href}:next(id,c)}});
globalThis.fetch=async url=>new Response(await fs.readFile(url));
const {loadHmz}=await import(new URL('js/chars/body/load.js',base));
const {partGeo}=await import(new URL('js/chars/hero/asset.js',base));
await loadHmz('hero/guard');
const g=partGeo('guard','l3');
const {position:p,uv,normal:n}=g.attributes;
const path=await fs.mkdtemp(join(tmpdir(),'rank-'));
const lines=[];
for(let i=0;i<g.index.count;i+=3){
  const ids=g.index.array.slice(i,i+3);
  if(!ids.every(k=>p.getY(k)>1.435))continue;
  for(const j of [ids[0],ids[2],ids[1]]) {
    lines.push(` s.set_uv(Vector2(${uv.getX(j)},${uv.getY(j)}))`,
      ` s.set_normal(Vector3(${n.getX(j)},${n.getY(j)},${n.getZ(j)}))`,
      ` s.add_vertex(Vector3(${p.getX(j)},${p.getY(j)},${p.getZ(j)}))`);
  }
}
const dest=fileURLToPath(new URL('../godot/sea/rank_head.res',import.meta.url));
await fs.writeFile(join(path,'project.godot'),'config_version=5\n');
await fs.writeFile(join(path,'bake.gd'),`extends SceneTree
func _initialize():
 var s := SurfaceTool.new()
 s.begin(Mesh.PRIMITIVE_TRIANGLES)
${lines.join('\n')}
 s.index()
 quit(ResourceSaver.save(s.commit(),${JSON.stringify(dest)},ResourceSaver.FLAG_COMPRESS))
`);
execFileSync('godot',['--headless','--path',path,'-s','bake.gd']);
await fs.rm(path,{recursive:true});
