#!/usr/bin/env python3
"""Bakes the scanned material library (game/assets/tex/mat/*) from CC0 downloads.
usage: bake_materials.py RAW_DIR OUT_DIR [ids...]
RAW_DIR/<asset>/{c,n,r,a,h}.{jpg,png} (Poly Haven 1k) or ambientCG's own names.
Output per material: <id>_c.webp  sRGB albedo with cavity occlusion folded in, large scale light/dark flattened
                     <id>_n.jpg   R,G = tangent normal xy (GL), B = height. Roughness is a per-material fit (see manifest).
                     manifest.json {id:{m:metres per tile, r:[base, luminance, height] roughness fit, c:[mean linear rgb], s:px, t:structured}}"""
import sys,os,glob,json
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
RAW,OUT=sys.argv[1:3]; ONLY=set(sys.argv[3:])
# id: asset, px, metres, structured?, {opts}   flat: how much of the slow brightness drift to remove; tgt: recolour the mean to this sRGB colour; sat
L={
 'ashlar':('japanese_stone_wall',1024,3.0,1,{}),'ashlar_big':('medieval_blocks_03',1024,3.0,1,{'flat':.5}),'sandstone':('large_sandstone_blocks_01',512,3.0,1,{'flat':.5}),
 'polygonal':('grey_stone_path',1024,3.0,1,{'flat':.5}),'fieldstone':('old_stone_wall',1024,3.0,1,{}),'pirca':('stacked_stone_wall',512,2.4,1,{}),
 'adobe':('clay_plaster',1024,2.6,0,{'flat':.8,'straw':1,'tgt':(176,122,74)}),'adobe_eroded':('excavated_soil_wall',512,2.6,0,{'flat':.8,'tgt':(170,112,64)}),
 'plaster':('patterned_clay_plaster',1024,2.2,0,{'flat':.8,'tgt':(226,214,194)}),'plaster_flaking':('rough_plaster_broken',1024,2.6,0,{'flat':.5,'tgt':(208,180,138)}),
 'clay_cracked':('mud_cracked_dry_03',512,2.4,0,{'flat':.8}),'sand':('aerial_beach_01',512,4.0,0,{'flat':.9,'tgt':(202,164,118)}),'sand_fine':('dense_sand',512,2.0,0,{'flat':.9}),'sand_wet':('damp_beach_sand_02',512,2.4,0,{'flat':.8}),
 'volcanic':('dark_rock',512,2.5,0,{'flat':.5,'gain':1.7}),'limestone':('marble_cliff_05',1024,4.5,0,{'flat':.5}),'cliff':('rock_face_03',1024,4.5,0,{'flat':.6}),'strata':('cliff_side',512,5.0,0,{'flat':.5}),'granite':('rock_08',512,3.0,0,{'flat':.7}),
 'scree':('gray_rocks',512,1.8,0,{}),'pebbles':('rocky_trail',512,2.0,0,{'flat':.7}),'dirt':('pebble_ground_01',512,2.0,0,{'flat':.8}),'snow':('snow_02',512,2.4,0,{'flat':.95,'contrast':.3,'tgt':(226,232,242)}),
 'grass_alpine':('forrest_ground_01',512,2.2,0,{'flat':.7}),'grass_lush':('Grass004',512,1.8,0,{'flat':.7}),'grass_dry':('withered_grass',512,2.0,0,{'flat':.7}),'moss':('Ground037',512,1.8,0,{'flat':.6}),'moss_rock':('mossy_rock',512,2.4,0,{'flat':.6}),
 'jungle_floor':('brown_mud_leaves_01',512,2.0,0,{'flat':.6}),'leaf_litter':('leaves_forest_ground',512,1.6,0,{'sat':.75,'flat':.5}),
 'bark_palm':('palm_tree_bark',512,1.2,0,{}),'bark_rough':('bark_brown_02',512,1.2,0,{}),'bark_papery':('japanese_sycamore',512,1.1,0,{}),
 'wood':('rough_wood',512,1.2,0,{}),'planks':('weathered_brown_planks',1024,2.2,1,{}),'planks_tarred':('dark_wooden_planks',512,2.2,1,{}),
 'thatch':('thatch_roof_angled',1024,2.0,0,{'flat':.7,'tgt':(178,140,82),'sat':.5,'contrast':1.25}),'roof_tile':('clay_roof_tiles_02',1024,3.2,1,{'flat':.3}),
 'rope':('Rope001',512,.5,1,{}),'linen':('rough_linen',512,.35,0,{'flat':1,'tgt':(214,203,180)}),'wool':('Fabric045',512,.35,0,{'flat':1}),'leather':('brown_leather',512,.5,0,{'flat':.8}),
 'gold':('Metal042A',512,1.2,0,{'flat':1}),'silver':('Metal041A',512,1.2,0,{'flat':1}),'steel':('Metal061A',512,1.0,0,{'flat':1}),'bronze':('Metal048A',512,1.0,0,{'flat':1,'tgt':(168,112,58)}),
 'cobble':('cobblestone_floor_08',1024,2.6,1,{}),'flagstone':('monastery_stone_floor',1024,3.4,1,{'flat':.5}),
}
LUM=np.array([.2126,.7152,.0722],np.float32)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,None)**(1/2.4)-.055)
def find(a,ks):
    for k in ks:
        for f in glob.glob(f'{RAW}/{a}/{k}'): return f
def load(f,s,gray=False):
    im=Image.open(f); 
    if im.mode.startswith('I'): im=Image.fromarray((np.asarray(im,dtype=np.float32)/256).clip(0,255).astype(np.uint8))
    return np.asarray(im.convert('L' if gray else 'RGB').resize((s,s),Image.LANCZOS),np.float32)/255
def blur(a,sig): # periodic gaussian
    f=np.fft.rfft2(a,axes=(0,1)); n=a.shape[0]; y=np.fft.fftfreq(n)[:,None]; x=np.fft.rfftfreq(n)[None]; g=np.exp(-2*(np.pi*sig)**2*(x*x+y*y)); g=g if a.ndim==2 else g[...,None]
    return np.fft.irfft2(f*g,s=a.shape[:2],axes=(0,1)).astype(np.float32)
os.makedirs(OUT,exist_ok=True); mf=f'{OUT}/manifest.json'; man=json.load(open(mf)) if os.path.exists(mf) else {}
for k,(a,s,m,t,o) in L.items():
    if ONLY and k not in ONLY: continue
    c=lin(load(find(a,['c.jpg','*_Color.jpg']),s)); n=load(find(a,['n.jpg','*_NormalGL.jpg']),s)*2-1; r=load(find(a,['r.jpg','*_Roughness.jpg']),s,True); fa=find(a,['a.jpg','*_AmbientOcclusion.jpg']); fh=find(a,['h.png','h.jpg','*_Displacement.jpg']); h=load(fh,s,True); ao=load(fa,s,True) if fa else np.ones_like(h)
    lo,hi=np.percentile(h,[.5,99.5]); h=((h-lo)/max(hi-lo,1e-3)).clip(0,1)
    fl=o.get('flat',0)
    if fl: L0=c@LUM; b=blur(L0,s*.09); c*=((b.mean()/np.maximum(b,1e-3))**fl)[...,None]; hb=blur(h,s*.12); h=(h-(hb-hb.mean())*fl*.8).clip(0,1)
    if o.get('straw'): # chopped ichu pressed into the mud, finger-wiped
        R=np.random.default_rng(5); S=s*2; im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); hm=Image.new('L',(S,S),0); dh=ImageDraw.Draw(hm)
        for i in range(2600):
            x,y=R.random(2)*S; an=R.normal(0,.9); ln=S*(.006+.022*R.random()**2); v=int(90+165*R.random()); bend=R.normal(0,.25); p=[(x,y)]
            for q in range(3): p.append((p[-1][0]+np.cos(an+bend*q)*ln/3,p[-1][1]+np.sin(an+bend*q)*ln/3))
            for ox in(-S,0,S):
                for oy in(-S,0,S):
                    if -60<x+ox<S+60 and -60<y+oy<S+60: P=[(a+ox,b+oy) for a,b in p]; d.line(P,fill=v,width=2+int(R.random()>.7)); dh.line(P,fill=v,width=3)
        g=np.asarray(im.resize((s,s),Image.LANCZOS),np.float32)/255; c=c*(1-.75*g[...,None])+np.array([.66,.47,.22],np.float32)*(.55+.6*h[...,None])*.75*g[...,None]; gh=blur(np.asarray(hm.resize((s,s),Image.LANCZOS),np.float32)/255,.8); h=(h*.85+gh*.3).clip(0,1)
        for ax,i,sg in((1,0,-1),(0,1,1)): n[...,i]+=sg*(np.roll(gh,-1,ax)-np.roll(gh,1,ax))*1.1
    if 'contrast' in o: mm=(c@LUM).mean(); c=mm*(c/mm).clip(1e-3)**o['contrast']
    if 'sat' in o: l=(c@LUM)[...,None]; c=l+(c-l)*o['sat']
    c=c*o.get('gain',1)
    if 'tgt' in o: c*=lin(np.array(o['tgt'],np.float32)/255)/c.mean((0,1))
    cav=(blur(h,s*.012)-h).clip(0); c*=(ao**.55*(1-1.2*cav).clip(.35,1))[...,None]; c=c.clip(0,1)
    l=c@LUM; A=np.stack([np.ones(l.size),l.ravel(),h.ravel()],1)[::37]; fit=np.linalg.lstsq(A,r.ravel()[::37],rcond=None)[0]; fit=[round(float(x),3) for x in fit]
    Image.fromarray((srgb(c)*255+.5).clip(0,255).astype(np.uint8)).save(f'{OUT}/{k}_c.webp',quality=80 if s>512 else 82,method=6)
    l2=np.maximum(1e-3,np.sqrt((n*n).sum(-1))); n=n/l2[...,None]; N=np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,h],-1)
    Image.fromarray((N*255+.5).clip(0,255).astype(np.uint8)).save(f'{OUT}/{k}_n.jpg',quality=71 if s>512 else 78,subsampling=0,optimize=True)
    man[k]={'m':m,'r':fit,'c':[round(float(x),4) for x in c.mean((0,1))],'s':s,'t':t,'h':round(float(np.std(h)),3),'src':a}
    print(k,os.path.getsize(f'{OUT}/{k}_c.webp')//1024,os.path.getsize(f'{OUT}/{k}_n.jpg')//1024,man[k]['c'],fit,flush=True)
json.dump(man,open(mf,'w'),separators=(',',':'))
js=os.path.join(OUT,'../../../js/world/matlib_manifest.js')
open(js,'w').write('// generated by tools/textures/bake_materials.py: m metres per tile, r roughness fit [base, luminance, height], c mean linear colour, s px, t structured, src CC0 asset\nexport const MANIFEST = {\n'+''.join(f"  {k}: {json.dumps(man[k],separators=(',',':'))},\n" for k in L if k in man)+'};\n')
