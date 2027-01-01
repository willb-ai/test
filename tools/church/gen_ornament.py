"""Carved gilding for game/js/world/churches*.js. One sculpted height field -> colour (alpha = .6 + .4*gold) + normal (alpha = roughness factor).
Strips, all tiling in u (bottom->top in v): 0-.5 candelabra arabesque | .5-.72 acanthus rinceau frieze | .72-.82 egg and dart | .82-.91 rope + bead | .91-1 plain burnished leaf.
python3 gen_ornament.py <outdir>"""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
N=2048; S=1024; H=np.zeros((N,N),np.float32); M=np.zeros((N,N),np.float32); RNG=np.random.default_rng(5)   # H height (px units), M polychrome id
def splat(cx,cy,r,f,mode='max',m=0):
    x0,x1=int(cx-r)-1,int(cx+r)+2; y0,y1=max(0,int(cy-r)-1),min(N,int(cy+r)+2)
    if y1<=y0: return
    X,Y=np.meshgrid(np.arange(x0,x1)-cx,np.arange(y0,y1)-cy); h=f(X.astype(np.float32),Y.astype(np.float32)); ix=np.arange(x0,x1)%N; A=H[y0:y1][:,ix]
    n=np.maximum(A,h) if mode=='max' else np.where(h>0,A+h,A); 
    if m: B=M[y0:y1][:,ix]; B=np.where(h>A+.5,m,B); M[np.ix_(np.arange(y0,y1),ix)]=B
    elif mode=='max': B=M[y0:y1][:,ix]; B=np.where(h>A+.5,0,B); M[np.ix_(np.arange(y0,y1),ix)]=B
    H[np.ix_(np.arange(y0,y1),ix)]=n
def leaf(cx,cy,a,L,W,lob=5,curl=.35,h=26,base=0,m=0):
    c,s=np.cos(a),np.sin(a)
    def f(X,Y):
        u=(X*c+Y*s)/L; v=(-X*s+Y*c)/L; v=v-curl*u*u; t=np.clip(u,0,1); env=np.sin(np.pi*np.clip(t,0,1)**.62)**.8*W/L
        k=.72+.28*np.abs(np.sin(t*np.pi*lob)); w=env*k+1e-4; q=np.abs(v)/w; ins=(u>0)&(u<1)&(q<1)
        rib=.5+.5*np.cos((t*lob*2-q*1.1)*np.pi*1.0); prof=(1-q**2.2)*(.72+.28*rib)-.34*np.exp(-(v/(.10*W/L+1e-4))**2)*(1-t)
        lift=.55+.65*np.sin(t*np.pi*.9)
        return np.where(ins,base+h*np.clip(prof,0.03,1)*lift,0)
    splat(cx,cy,L*1.25,f,m=m)
def ball(cx,cy,r,h=None,m=0,base=0): h=h or r*.9; splat(cx,cy,r,lambda X,Y:np.where(X*X+Y*Y<r*r,base+h*np.sqrt(np.clip(1-(X*X+Y*Y)/r/r,0,1)),0),m=m)
def stem(P,w,h=20):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=int(d[-1]/(w*.22))+2; t=np.linspace(0,d[-1],n); x=np.interp(t,d,P[:,0]); y=np.interp(t,d,P[:,1])
    for i,(a,b) in enumerate(zip(x,y)): k=w*(1-.35*i/n); splat(a,b,k,lambda X,Y:np.where(X*X+Y*Y<k*k,h*np.sqrt(np.clip(1-(X*X+Y*Y)/k/k,0,1)),0))
def flower(cx,cy,r,n=6,m=1,a0=0,h=30):
    for i in range(n): leaf(cx,cy,a0+i/n*2*np.pi,r,r*.42,2,0,h*.9,m=m)
    for i in range(n): leaf(cx,cy,a0+(i+.5)/n*2*np.pi,r*.62,r*.3,1,0,h,base=6,m=m)
    ball(cx,cy,r*.22,h*.5,base=h*.75)
def volute(cx,cy,r,a0,dirn,turns=1.55,w=13,leafs=True,fl=1):
    P=[];T=np.linspace(0,turns*2*np.pi,90)
    for t in T: q=r*(1-t/T[-1])**.85*.94+r*.06; P.append((cx+np.cos(a0+dirn*t)*q,cy+np.sin(a0+dirn*t)*q))
    if leafs:
        for i in range(4,76,7):
            x,y=P[i]; dx,dy=P[i+2][0]-x,P[i+2][1]-y; a=np.arctan2(dy,dx); q=r*(1-i/95)
            leaf(x,y,a-dirn*.85,q*.62,q*.27,4,-dirn*.5,24)
            if i%2==0: leaf(x,y,a+dirn*.7,q*.36,q*.17,3,dirn*.5,20)
    stem(P,w); 
    if fl: flower(cx,cy,r*.36,6,fl,a0)
Y=lambda v:(1-v)*N   # v up -> row
# --- arabesque, two bays per tile, mirrored about each axis
yb,yt=Y(0),Y(.5); mid=(yb+yt)/2
for b in range(2):
    X0=N/4+b*N/2; 
    for s in (1,-1):
        volute(X0+s*190,yb-250,175,np.pi*.5,-s,1.6,14,True,1); volute(X0+s*205,yb-640,165,-np.pi*.5,s,1.6,14,True,2); volute(X0+s*105,yb-880,95,np.pi*.5,-s,1.4,9,True,1)
        volute(X0+s*420,yb-445,110,np.pi/2 if s>0 else np.pi/2,s,1.4,9,True,3)
        leaf(X0,yb-20,-np.pi/2+s*.9,210,70,6,s*.3,28); leaf(X0,yb-420,-np.pi/2+s*1.1,190,62,6,s*.35,28)
        for k in range(5): ball(X0+s*(28+k*23),yb-452-k*k*3,10,10,m=1 if k%2 else 0)   # fruit swag
    # candelabrum axis
    for k,(y,r) in enumerate([(40,46),(120,26),(300,34),(440,58),(560,24),(700,40),(840,30),(960,44)]): ball(X0,yb-y,r,r*.8)
    leaf(X0,yb-60,-np.pi/2,260,64,7,0,34); leaf(X0,yb-460,-np.pi/2,250,70,7,0,36); leaf(X0,yb-780,-np.pi/2,230,60,7,0,34)
    flower(X0,yb-440,86,8,1,.2,34); flower(X0+N/4,yb-700,64,7,2); flower(X0+N/4,yb-190,64,7,1)
    for s in (1,-1): leaf(X0+N/4,yb-700,-np.pi/2*s,150,44,5,0,26); leaf(X0+N/4,yb-190,-np.pi/2*s,140,42,5,0,26)
# --- rinceau frieze: running vine with alternating volutes
y0,y1=Y(.5),Y(.72); ym=(y0+y1)/2; n=4; P=[(x,ym+np.sin(x/N*2*np.pi*n/2)*92) for x in np.linspace(-60,N+60,400)]
stem(P,15,24)
for i in range(n): x=(i+.5)*N/n; s=1 if i%2 else -1; volute(x,ym-s*18,132,s*np.pi/2+.0,s,1.5,13,True,1+i%3)
for i in range(n): x=i*N/n; leaf(x,ym,0,120,46,4,.3,26); leaf(x,ym,np.pi,120,46,4,-.3,26); ball(x,ym,24,26)
def rect(v0,v1,h): a,b=int(Y(v1)),int(Y(v0)); return slice(a,b)
def bar(v,w,h,r=1):
    y=Y(v); yy=np.arange(N); p=h*np.sqrt(np.clip(1-((yy-y)/w)**2,0,1)); H[:]=np.maximum(H,p[:,None])
for v in (.505,.715): bar(v,16,26)
for v in (.006,.494): bar(v,14,22)
# --- egg and dart
y=Y(.77); n=16
for i in range(n):
    x=(i+.5)*N/n; r=52
    splat(x,y,96,lambda X,Y_:np.where((X/r)**2+((Y_)/84)**2<1,10+22*np.sqrt(np.clip((((X/r)**2+(Y_/84)**2)-.55)*2,0,1)),0)); splat(x,y+4,80,lambda X,Y_:np.where((X/33)**2+(Y_/64)**2<1,44*np.sqrt(np.clip(1-(X/33)**2-(Y_/64)**2,0,1)),0))
    leaf(i*N/n,y-84,np.pi/2,168,16,1,0,30)
for v in (.724,.816): bar(v,14,24)
# --- rope and bead
yy,xx=np.mgrid[0:N,0:N].astype(np.float32); y=Y(.886); d=(yy-y)/40; p=34*np.sqrt(np.clip(1-d*d,0,1))*(.55+.45*np.abs(np.sin((xx/N*24+(yy-y)/150)*np.pi)))*(np.abs(d)<1); H[:]=np.maximum(H,p)
for i in range(32): ball((i+.5)*N/32,Y(.838),24,24); 
for i in range(32): splat(i*N/32,Y(.838),22,lambda X,Y_:np.where((np.abs(X)<6)&(np.abs(Y_)<20),16,0))
H=H+G(RNG.normal(0,1,(N,N)).astype(np.float32),3,mode='wrap')*3+G(RNG.normal(0,1,(N,N)).astype(np.float32),26,mode='wrap')*40
H=G(H,1.1,mode='wrap'); 
dy,dx=np.gradient(H); dx=(np.roll(H,-1,1)-np.roll(H,1,1))/2; k=.62; nz=1/np.sqrt((dx*k)**2+(dy*k)**2+1); nrm=np.stack([-dx*k*nz,dy*k*nz,nz],-1)
ds=lambda a:a.reshape(S,2,S,2,*a.shape[2:]).mean((1,3))
ao=np.clip(1-(G(H,18,mode='wrap')-H).clip(0)/26,0,1)*np.clip(1-(G(H,5,mode='wrap')-H).clip(0)/16,0.25,1)
wear=G(RNG.normal(0,1,(N,N)).astype(np.float32),9,mode='wrap'); wear/=wear.std(); hi=(H-G(H,14,mode='wrap'))/14
gold=np.array([236,176,72],np.float32)/255; gold2=np.array([255,214,120],np.float32)/255; bole=np.array([122,34,18],np.float32)/255; soot=np.array([38,20,10],np.float32)/255
t=np.clip(.45+hi*.6+wear*.10,0,1)[...,None]; C=gold*(1-t)+gold2*t; g=np.ones((N,N),np.float32)
w=np.clip((hi*.9+wear*.55-1.25)*2.2,0,1); C=C*(1-w[...,None])+bole*w[...,None]; g*=1-w               # bole showing on rubbed edges
back=np.clip(1-H/9,0,1)*(yy>Y(.72)); C=C*(1-back[...,None]*.85)+np.array([96,14,16],np.float32)/255*back[...,None]*.85; g*=1-.85*back   # recessed ground painted carmine
pal=[None,(168,24,28),(28,92,96),(226,214,184)]
for m in (1,2,3):
    q=G((M==m).astype(np.float32),1.2)*np.clip(1.15-hi*.55,.35,1)*.82; C=C*(1-q[...,None])+np.array(pal[m],np.float32)/255*(.8+.35*t)*q[...,None]; g*=1-q   # estofado: colour glazed over the gold, rubbed off on the crests
C=C*(ao[...,None]**1.3)+soot*(1-ao[...,None]**1.3)*.5
C,g,nrm,rg=ds(C),ds(g),ds(nrm),ds(np.clip(.5+wear*.06+(1-ao)*.35+(1-g)*.25,0,1)); nrm/=np.linalg.norm(nrm,axis=-1,keepdims=True)
o=sys.argv[1]; to=lambda a:(np.clip(a,0,1)*255+.5).astype(np.uint8)
Image.fromarray(np.dstack([to(C),to(.6+.4*g)])).save(o+'/orn_c.webp',quality=84,method=6); Image.fromarray(to(nrm*.5+.5)).save(o+'/orn_n.webp',quality=88,method=6)
Image.fromarray(np.hstack([to(C),to(nrm*.5+.5)])).save('/tmp/claude-0/s/379605983975/scratchpad/churches/orn.png')
