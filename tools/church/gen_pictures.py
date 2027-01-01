"""CC0 museum paintings, textiles and polychrome sculpture (The Met Open Access) -> atlases for churches.js.
python3 gen_pictures.py <dir with <objectID>.jpg> <outdir>   writes canvases.webp panels.webp saints.webp saints_h.webp cloth.webp and pics.json (uv rects)"""
import sys,json,numpy as np,cv2
D,O=sys.argv[1:3]; J={}
def rd(i): return cv2.imread(f'{D}/{i}.jpg',cv2.IMREAD_COLOR|(cv2.IMREAD_IGNORE_ORIENTATION if i==205084 else 0))
def crop(im,b): h,w=im.shape[:2]; x0,y0,x1,y1=b; return im[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]
def auto(im,thr=26,pad=.012):   # picture on a plain ground: keep the bounding box of whatever differs from the border colour
    h,w=im.shape[:2]; s=400/max(h,w); q=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA).astype(int); e=np.concatenate([q[:3].reshape(-1,3),q[-3:].reshape(-1,3)]); d=np.abs(q-np.median(e,0)).sum(2)>thr*3*.5
    ys=np.where(d.mean(1)>.35)[0]; xs=np.where(d.mean(0)>.35)[0]; y0,y1,x0,x1=ys[0],ys[-1]+1,xs[0],xs[-1]+1; p=pad*max(y1-y0,x1-x0); return im[int((y0+p)/s):int((y1-p)/s),int((x0+p)/s):int((x1-p)/s)]
def pack(name,W,H,items,q=80):
    A=np.zeros((H,W,3),np.uint8); 
    for k,im,x,y,w,h in items: A[y:y+h,x:x+w]=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); J[k]=[name,x/W,1-(y+h)/H,(x+w)/W,1-y/H,round(im.shape[1]/im.shape[0],3)]
    cv2.imwrite(f'{O}/{name}.webp',A,[cv2.IMWRITE_WEBP_QUALITY,q]); cv2.imwrite(f'{D}/../{name}.png',cv2.resize(A,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
P={i:rd(i) for i in (437271,441971,236111,437175,436416,437736,437337,470873,470920,470876,470875,470919,470877,470878,470921,437741,201587,227210,158344,227208)}
B={437271:(.012,.012,.988,.985),441971:None,236111:(.03,.03,.97,.97),437175:None,436416:None,437736:None,437337:None,470873:None,470920:None,470876:None,470875:None,470919:None,470877:None,470878:None,470921:None,437741:(.02,.05,.98,.94)}
for i,b in B.items(): P[i]=auto(P[i]) if b is None or i==437271 else crop(P[i],b)
C=P
pack('canvases',2048,1024,[('guapulo',C[437271],0,0,640,1020),('peter',C[441971],644,0,560,800),('desamparados',C[236111],1208,0,420,480),('murillo',C[437175],1208,484,370,540),('bruges',C[437337],1632,0,416,760),('apostles',C[437741],644,804,560,216)],80)
pack('panels',2048,1536,[('p_zach',C[470921],0,0,580,760),('p_birth',C[470919],584,0,570,760),('p_enthroned',C[470875],1158,0,520,760),('p_baptism',C[470873],1682,0,366,760),('p_visit',C[470876],0,764,620,480),('p_cruc',C[470920],624,764,700,480),('p_res',C[436416],1328,764,380,480),('p_doctors',C[437736],1712,764,336,480),('p_pred1',C[470877],0,1248,500,288),('p_pred2',C[470878],504,1248,500,288)],80)
# textiles: velvet repeat, altar frontal, cope brocade, Guapulo's jewelled dress
v=crop(P[201587],(.17,.05,.80,.95)); f=auto(P[227210],20,.004); cope=crop(P[158344],(.30,.34,.62,.80)); g=P[437271]; dress=crop(g,(.10,.50,.90,.90))
pack('cloth',1024,1024,[('velvet',v,0,0,512,760),('frontal',f,0,764,1024,260),('cope',cope,516,0,508,380),('dress',dress,516,384,508,376)],82)
# --- sculpture: cut from the photographer's ground, colour + gold mask in alpha, height by inflation plus shading
def cut(im,rect,H=1024,it=7,fg=None,key=0):
    h,w=im.shape[:2]; s=900/h; q=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); m=np.full(q.shape[:2],cv2.GC_BGD,np.uint8); hh,ww=m.shape; x0,y0,x1,y1=int(rect[0]*ww),int(rect[1]*hh),int(rect[2]*ww),int(rect[3]*hh); m[y0:y1,x0:x1]=cv2.GC_PR_FGD
    for r in fg or []: m[int(r[1]*hh):int(r[3]*hh),int(r[0]*ww):int(r[2]*ww)]=cv2.GC_FGD
    cv2.grabCut(q,m,None,np.zeros((1,65)),np.zeros((1,65)),it,cv2.GC_INIT_WITH_MASK); a=((m==1)|(m==3)).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(a); a=(l==1+np.argmax(st[1:,4])).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    if key:   # smooth grey studio ground and its soft shadow, eaten inwards from the outline
        hsv=cv2.cvtColor(q,cv2.COLOR_BGR2HSV).astype(np.float32); g=cv2.cvtColor(q,cv2.COLOR_BGR2GRAY).astype(np.float32); sd=np.sqrt(np.clip(cv2.blur(g*g,(7,7))-cv2.blur(g,(7,7))**2,0,None)); c=((hsv[...,1]<key)&(sd<(9 if key>45 else 5.5)))|(hsv[...,2]<17); ext=(a==0).astype(np.uint8)
        n,l,st,_=cv2.connectedComponentsWithStats(((hsv[...,1]<key-8)&(sd<3.5)&(hsv[...,2]>110)).astype(np.uint8))
        for i in range(1,n): ext|=((l==i)&(st[i,4]>500)).astype(np.uint8)
        for _ in range(500):
            e2=cv2.dilate(ext,np.ones((3,3),np.uint8))&(c.astype(np.uint8)|ext)
            if (e2==ext).all(): break
            ext=e2
        ext=cv2.dilate(ext,np.ones((3,3),np.uint8),iterations=2); a=a&(1-ext); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,l,st,_=cv2.connectedComponentsWithStats(a); a=(l==1+np.argmax(st[1:,4])).astype(np.uint8)
    return cv2.resize(im[:,:],(ww*1,hh*1),interpolation=cv2.INTER_AREA),a
S=[('s_john',202718,(.18,.05,.86,.97),[(.42,.36,.5,.5)]),('s_roch',471459,(.22,.03,.78,.96),[(.48,.34,.54,.5)]),('s_apostle',729911,(.18,.08,.72,.97),[(.45,.3,.52,.5)]),('s_barbara',470617,(.25,.02,.75,.96),[(.47,.3,.53,.7)]),('s_joseph',204269,(.02,.08,.98,.94),[(.45,.4,.55,.7)])]
def nrm(Z,A,name):
    W2,H2=1024,896; z=cv2.resize(Z,(W2,H2),interpolation=cv2.INTER_AREA); L=cv2.resize(cv2.cvtColor(A[...,:3],cv2.COLOR_BGR2GRAY),(W2,H2),interpolation=cv2.INTER_AREA).astype(np.float32)/255; L=cv2.GaussianBlur(L,(0,0),.7)-cv2.GaussianBlur(L,(0,0),9); m=cv2.erode((cv2.resize(A[...,3],(W2,H2))>128).astype(np.uint8),np.ones((3,3),np.uint8)).astype(np.float32); h=z*26+L*7*m; gx=cv2.Sobel(h,cv2.CV_32F,1,0)/8; gy=cv2.Sobel(h,cv2.CV_32F,0,1)/8; gx=np.clip(gx,-1.6,1.6)*m; gy=np.clip(gy,-1.6,1.6)*m; nz=1/np.sqrt(gx*gx+gy*gy+1); cv2.imwrite(f'{O}/{name}_n.webp',(np.stack([nz,gy*nz,-gx*nz],-1)*127.5+127.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
W,Hh=2048,1792; A=np.zeros((Hh,W,4),np.uint8); Z=np.zeros((Hh,W),np.float32); x=0
def goldmask(im): hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(np.float32); return np.clip(1-np.abs(hsv[...,0]-20)/9,0,1)*np.clip((hsv[...,1]-95)/60,0,1)*np.clip((hsv[...,2]-70)/70,0,1)
def height(im,a,infl=1.):
    d=cv2.distanceTransform(a,cv2.DIST_L2,5); hgt=a.shape[0]; R=.19*hgt*infl; z=np.sqrt(np.clip(1-(1-np.clip(d/R,0,1))**2,0,1)); z=cv2.GaussianBlur(z,(0,0),hgt*.008); L=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255; L=L-cv2.GaussianBlur(L,(0,0),hgt*.03); L=cv2.GaussianBlur(L,(0,0),hgt*.004); return np.clip(z*.86+L*.45*a*np.clip(d/10,0,1),0,1)
def place(k,im,a,x,y,w,h,infl=1.):
    im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); a2=cv2.resize(a*255,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255; z=height(im,(a2>.5).astype(np.uint8),infl)
    # bleed edge colours outward so filtering never picks up the studio ground
    er=cv2.erode((a2>.6).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2); im=cv2.inpaint(cv2.resize(im,None,fx=.5,fy=.5),cv2.dilate(1-cv2.resize(er,None,fx=.5,fy=.5,interpolation=cv2.INTER_NEAREST),np.ones((2,2),np.uint8)),3,cv2.INPAINT_TELEA) if False else im
    ring=cv2.dilate((a2>.02).astype(np.uint8),np.ones((3,3),np.uint8),iterations=6); bl=im.astype(np.float32)*er[...,None]; n=er.astype(np.float32); 
    acc=bl.copy(); cnt=n.copy()
    for s_ in (3,7,15,31): b=cv2.GaussianBlur(bl,(0,0),s_); c=cv2.GaussianBlur(n,(0,0),s_); miss=(cnt<.5)&(c>1e-3); acc[miss]=b[miss]/c[miss][:,None]; cnt[miss]=1
    A[y:y+h,x:x+w,:3]=np.clip(acc,0,255); gm=goldmask(np.clip(acc,0,255).astype(np.uint8)); al=np.where(a2>.5,.6+.4*gm,a2*.5); A[y:y+h,x:x+w,3]=al*255; Z[y:y+h,x:x+w]=z; J[k]=['saints',x/W,1-(y+h)/Hh,(x+w)/W,1-y/Hh,round(w/h,3)]
for k,i,r,fg in S:
    im,a=cut(rd(i),r,fg=fg); ys,xs=np.where(a); y0,y1,x0,x1=max(0,ys.min()-6),ys.max()+6,max(0,xs.min()-8),xs.max()+8; im,a=im[y0:y1,x0:x1],a[y0:y1,x0:x1]; h=1020 if k!='s_joseph' else 760; w=int(h*a.shape[1]/a.shape[0]); 
    if x+w>W: break
    place(k,im,a,x,0,w,h); print(k,w,h); x+=w+4
y=1024; x=0
# Joseph goes on the second row if it did not fit; then the two reliefs (kept rectangular, photographed light becomes height)
if 's_joseph' not in J: h=764; w=int(h*a.shape[1]/a.shape[0]); place('s_joseph',im,a,0,y,w,h); x=w+4
for k,i,b in (('r_john',205084,(.17,.155,.75,.90)),('r_family',199674,(.13,.075,.87,.92))):
    im=crop(rd(i),b); h=764; w=int(h*im.shape[1]/im.shape[0]); im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); L=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255; z=np.clip(.5+(cv2.GaussianBlur(L,(0,0),5)-cv2.GaussianBlur(L,(0,0),50))*1.1,0,1); A[y:y+h,x:x+w,:3]=im; A[y:y+h,x:x+w,3]=(.6+.4*goldmask(im))*255; Z[y:y+h,x:x+w]=z; J[k]=['saints',x/W,1-(y+h)/Hh,(x+w)/W,1-y/Hh,round(w/h,3)]; print(k,x,w,h); x+=w+4
nrm(Z,A,'saints'); cv2.imwrite(f'{O}/saints.webp',A,[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite(f'{O}/saints_h.webp',cv2.resize((Z*255).astype(np.uint8),(W//4,Hh//4),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,90])
bg=np.zeros_like(A[...,:3]); bg[...]=(90,40,120); m=(A[...,3:]>128); cv2.imwrite(f'{D}/../saints.png',cv2.resize(np.hstack([np.where(m,A[...,:3],bg),cv2.cvtColor((Z*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]),None,fx=.45,fy=.45,interpolation=cv2.INTER_AREA))
# --- second atlas: crucifix, Mater Dolorosa, crowned Virgin, angels (folder argument 3)
if len(sys.argv)>3:
    D2=sys.argv[3]; r2=lambda i: cv2.imread(f'{D2}/{i}.jpg'); W,Hh=2048,1792; A=np.zeros((Hh,W,4),np.uint8); Z=np.zeros((Hh,W),np.float32)
    for k,i,r,fg,x,y,h,inf in (('s_christ',466395,(.02,.06,.98,.97),[(.44,.3,.52,.6),(.2,.16,.35,.2),(.62,.16,.8,.2)],0,0,1020,.5),('s_virgin',469883,(.2,.0,.8,.99),[(.42,.3,.55,.7)],0,0,1020,1.),('s_angel',467434,(.1,.05,.9,.97),[(.4,.3,.6,.6)],0,0,1020,1.),('s_dolorosa',647705,(.25,.03,.8,.95),[(.45,.25,.56,.8)],0,1024,764,1.2),('s_ecce',647704,(.25,.03,.8,.95),[(.45,.25,.56,.7)],0,1024,764,1.2),('s_putto',206288,(.04,.02,.97,.97),[(.45,.3,.58,.55)],0,1024,764,.8)):
        im,a=cut(r2(i),r,fg=fg,key={466395:46,469883:46,206288:50}.get(i,0)); ys,xs=np.where(a); y0,y1,x0,x1=max(0,ys.min()-6),ys.max()+6,max(0,xs.min()-8),xs.max()+8; im,a=im[y0:y1,x0:x1],a[y0:y1,x0:x1]; w=int(h*a.shape[1]/a.shape[0]); x=globals().setdefault('CUR',{}).get(y,0); 
        if x+w>W: h2=int((W-x)/w*h); w=W-x; print('shrunk',k,h2); h=h2
        place(k,im,a,x,y,w,h,inf); J[k][0]='saints2'; globals()['CUR'][y]=x+w+4; print(k,x,w,h)
    nrm(Z,A,'saints2'); cv2.imwrite(f'{O}/saints2.webp',A,[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite(f'{O}/saints2_h.webp',cv2.resize((Z*255).astype(np.uint8),(W//4,Hh//4),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,90])
    bg=np.zeros_like(A[...,:3]); bg[...]=(90,40,120); m=(A[...,3:]>128); cv2.imwrite(f'{D}/../saints2.png',cv2.resize(np.hstack([np.where(m,A[...,:3],bg),cv2.cvtColor((Z*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA))
json.dump(J,open(f'{O}/pics.json','w')); print(json.dumps(J))
