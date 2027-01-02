"""Four centuries in one pass: turns the clean mural drawings into pigment on lime over mud. python3 weather.py <tmpdir> <outdir>"""
import sys,numpy as np,cv2
T,O=sys.argv[1:3]; rng=np.random.default_rng(3)
def fbm(h,w,cells,oct=5,g=.5,ar=1.):   # tiles both ways
    o=np.zeros((h,w),np.float32);a=1;t=0
    for i in range(oct):
        ny,nx=max(1,int(cells*ar*2**i)),int(cells*2**i); 
        if nx>w//2: break
        n=rng.random((ny,nx),dtype=np.float32); n=np.pad(n,2,mode='wrap'); big=cv2.resize(n,None,fx=w/nx,fy=h/ny,interpolation=cv2.INTER_CUBIC); oy,ox=int(2*h/ny),int(2*w/nx); big=big[oy:oy+h,ox:ox+w]; o+=a*big; t+=a; a*=g
    o/=t; return np.clip((o-o.mean())/(o.std()+1e-6),-3.5,3.5)
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1)); lin=lambda c:(c.astype(np.float32)/255)**2.2; out=lambda c:(np.clip(c,0,1)**(1/2.2)*255+.5).astype(np.uint8)
hexl=lambda h:np.array([int(h[i:i+2],16) for i in(5,3,1)],np.float32).__truediv__(255)**2.2
def cracks(h,w,n,wid=1.6):
    m=np.zeros((h,w),np.float32)
    for _ in range(n):
        x,y=rng.random()*w,rng.random()*h; a=rng.random()*6.28; L=int(rng.integers(40,190))
        for s in range(L):
            a+=rng.normal(0,.28); nx,ny=x+np.cos(a)*7,y+np.sin(a)*7
            for ox in(-w,0,w): cv2.line(m,(int(x+ox),int(y)),(int(nx+ox),int(ny)),1.0,max(1,int(wid*(1-s/L)+.6)),cv2.LINE_AA)
            x,y=nx%w,ny
            if rng.random()<.02: a+=rng.choice([-1,1])*1.1
    return m
def age(name,q,loss=.5,damp=True,size=None,soot=True,cr=26,fade=.14):
    im=cv2.imread(f'{T}/{name}.png'); 
    if size: im=cv2.resize(im,size,interpolation=cv2.INTER_AREA)
    h,w=im.shape[:2]
    # a hand, not a plotter: everything drifts by a few pixels
    dx=fbm(h,w,7,3)*3.2+fbm(h,w,40,2)*1.0; dy=fbm(h,w,7,3)*3.2+fbm(h,w,40,2)*1.0; X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32)); im=cv2.remap(im,(X+dx)%(w-1),np.clip(Y+dy,0,h-1),cv2.INTER_LINEAR)
    C=lin(im); C=C*(1-.0)+0; L=(C*[.11,.59,.3]).sum(-1,keepdims=True); C=C*(1-fade)+L*fade*np.array([.82,.98,1.12]); 
    lime=hexl('#e9d6ae')*(1+.07*fbm(h,w,9)[...,None]); mud=hexl('#a87646')*(1+.16*fbm(h,w,24)[...,None])
    brush=fbm(h,w,60,4,.6,.14)*.5+fbm(h,w,12,5,.55)*.6+fbm(h,w,220,2)*.35; d=np.clip(.90+brush*.11,.34,1)[...,None]      # pigment density, laid on in broad horizontal strokes
    C=C*d+lime*(1-d); C*=np.exp(fbm(h,w,5,4)*.10+fbm(h,w,90,3)*.045)[...,None]
    v=1-Y/h; n=fbm(h,w,6,7,.58); n2=fbm(h,w,26,5,.6); thr=1.75-.9*loss; bias=(.95*ss(.16,.0,v)+.35*ss(.90,1.,v) if damp else 0); e=n*.72+n2*.48+bias
    scr=fbm(h,w,150,3,.6,.5); rub=ss(.35,1.5,n*.5+scr*.75)*.55; C=C*(1-rub[...,None])+lime*.92*rub[...,None]                                      # powdering
    l1=ss(thr,thr+.10,e+scr*.13); rim=ss(thr-.12,thr,e+scr*.13)*(1-l1); C=C*(1+.28*rim[...,None]); C=C*(1-l1[...,None])+lime*(.86+.05*scr[...,None])*l1[...,None]; l2=ss(thr+.62,thr+.70,e+scr*.1); C=C*(1-l2[...,None])+mud*l2[...,None]; sh=np.roll(l2,(3,3),(0,1))-l2; C*=(1-.45*np.clip(sh,0,1))[...,None]
    k=cracks(h,w,cr)*.75; C=C*(1-k[...,None])+hexl('#2c1a10')*k[...,None]
    run=ss(.5,2.2,fbm(h,w,70,3,.5,.03)+fbm(h,w,5,2)*.6); C*=(1-.30*run*ss(.2,1,v))[...,None]
    if soot: C*=(1-.30*ss(.72,1.0,v))[...,None]*np.array([.90,.97,1.])
    C=C*(1-.05)+hexl('#c99d5c')*.05; cv2.imwrite(f'{O}/{name}.webp',out(C),[cv2.IMWRITE_WEBP_QUALITY,q]); cv2.imwrite(f'{T}/{name}_aged.png',out(C)); return C
age('wall',74,.42); age('roads',74,.62,damp=False,soot=False,cr=14,fade=.3); age('motifs',78,.3,damp=False,soot=False,cr=10,size=(1024,256))
# ceiling: painted timber, two tiles stacked; relief -> normal
C=age('ceiling',78,-.35,damp=False,soot=False,cr=0); H=cv2.imread(f'{T}/ceiling_h.png',0).astype(np.float32)/255; h,w=H.shape; H=cv2.GaussianBlur(H,(0,0),1.3)
H=H*26+fbm(h,w,90,3,.5,.1)*.25; gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2; k=.42; nz=1/np.sqrt((gx*k)**2+(gy*k)**2+1); n=np.stack([nz,gy*k*nz,-gx*k*nz],-1); ao=np.clip(1-(cv2.GaussianBlur(H,(0,0),16)-H).clip(0)/16,.25,1)
cv2.imwrite(f'{O}/ceiling.webp',out(C*ao[...,None]),[cv2.IMWRITE_WEBP_QUALITY,76]); cv2.imwrite(f'{O}/ceiling_n.webp',(n*127.5+127.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
