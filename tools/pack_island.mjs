// Regenerate the Godot island meshes from the existing project art, Node 24+.
// node tools/pack_island.mjs && godot --headless --path godot --script ../tools/bake_island.gd
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('../', import.meta.url);
registerHooks({
  resolve(id, context, next) {
    if (id === 'three' || id.startsWith('three/addons/')) {
      const name = id === 'three' ? 'three.module.min.js' : 'jsm/' + id.slice(13);
      return { url: new URL('game/vendor/' + name, root).href, shortCircuit: true };
    }
    return next(id, context);
  }
});
globalThis.fetch = async path => new Response(fs.readFileSync(path));
const { SPECIES } = await import('../game/js/world/flora_geo.js');
const { Kit, LOD } = await import('../game/js/world/props_kit.js');
const camp = await import('../game/js/world/props_camp.js');
const faith = await import('../game/js/world/props_faith.js');
const mesh = {};
const part = () => ({ P: [], N: [], UV: [], I: [], C: [], wind: [] });
function plant(name, kind, lod, id, style) {
  const geo = SPECIES[kind].make(lod, id), a = geo.attributes;
  mesh[name] = { P: a.position.array, N:a.normal.array, UV: a.uv.array, I: geo.index.array, C: a.color.array,
    wind:a.aFlora.array, style };
}
for (const [kind, lod, count] of [['palm',0,3],['jungle_tree',1,3],['jungle_tree',2,2],['jungle_thicket',2,2],['fern_bush',1,2],['heliconia',1,2],['bush',1,2],['driftwood',0,2],['log',0,2],['rock',1,2],['cliff_rock',1,2],['moss_rock',1,2],['ichu',1,2],['polylepis',1,2],['cantuta',1,2],['puya',1,2]]) {
  for(let i=0;i<count;i++) plant(kind + (lod === 2 && kind === 'jungle_tree' ? '_far' : '') + i, kind, lod, i, SPECIES[kind].rock ? 'stone' : 'leaves');
}
function prop(name, fn, opts = {}) {
  const k = new Kit(), out = part(); fn(k,opts);
  for(const [mn,b] of k.b) {
    const n=out.P.length/3;
    for(const key of ['P','N','UV','C'])for(const v of b[key])out[key].push(v);
    for(const i of b.I)out.I.push(n+i);
    const metal=['steel','gold','bronze'].includes(mn);
    for(let i=0;i<b.P.length/3;i++)out.wind.push(mn==='wood'?1:0,metal?1:0,mn==='glow'?1:0);
  }
  mesh[name] = { ...out, style:'camp' };
}
LOD.k=.7;
prop('shrine',faith.cross.draw,{h:5.8});
prop('grave',faith.cross.draw,{h:1.15, cairn:true});
prop('shelter',camp.palm_shelter.draw);
prop('barrel',camp.barrel.draw);
prop('crate',camp.crate.draw,{open:true});
prop('sack',camp.sack.draw);
prop('basket',camp.basket.draw);
prop('fire',camp.campfire.draw,{lit:false});
prop('kettle',camp.campfire.draw,{lit:false, pot:true});
prop('rack',camp.weapon_rack.draw);
prop('coil',camp.rope_coil.draw);
const fp = fs.openSync('/tmp/island.pack', 'w');
const put = v => fs.writeFileSync(fp,Buffer.from(v.buffer,v.byteOffset,v.byteLength));
const number = n=>put(new Int32Array([n]));
const str = s=>{const b=Buffer.from(s);number(b.length);put(b)};
number(Object.keys(mesh).length);
for (const [name, { P,N,UV,I,C,wind,style }] of Object.entries(mesh)) {
  const n = P.length/3;
  console.log(name, n, I.length/3);
  str(name);str(style); number(n);number(I.length);
  for (const arr of [P,N,UV])put(Float32Array.from(arr));
  const colors = new Float32Array(n * 4), aux = new Float32Array(n * 2);
  for(let i=0;i<n;i++) {
    for(let j=0;j<3;j++)colors[4*i+j]=Math.max(0,Math.min(1,C[3*i+j]));
    colors[4*i+3]=wind[3*i+2];aux[i*2]=wind[3*i];aux[i*2+1]=wind[3*i+1];
  }
  put(colors);put(aux);
  const indices=Int32Array.from(I);
  for(let i=0;i<indices.length;i+=3){indices[i+1]=I[i+2];indices[i+2]=I[i+1];}
  put(indices);
}
fs.closeSync(fp);
for(const f of ['sand_fine_c.webp','grass_alpine_c.webp','flagstone_c.webp','pirca_c.webp','thatch_c.webp','sand_c.webp','sand_n.jpg','sand_wet_c.webp','granite_c.webp','cliff_c.webp','grass_dry_c.webp','jungle_floor_c.webp','wood_c.webp','pebbles_c.webp']) fs.copyFileSync(new URL('game/assets/tex/mat/'+f,root), new URL('godot/world/tex/'+f,root));
fs.copyFileSync(new URL('game/assets/tex/flora_atlas.webp',root),new URL('godot/world/tex/flora.webp',root));
