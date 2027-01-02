"""Original cues and field sounds for the Godot expedition. Build with Python, numpy, scipy, ffmpeg."""
from pathlib import Path
import numpy as np, subprocess
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import gaussian_filter
from PIL import Image
root = Path(__file__).resolve().parents[1]/'godot'
out = root/'audio'
rng = np.random.default_rng(1527)
sr = 32000
def t(d): return np.arange(round(d*sr))/sr
def noise(x, low, high): return sosfilt(butter(2,[low,high],btype='bandpass',fs=sr,output='sos'),rng.normal(size=len(x)))
def hz(m): return 440*2**((m-69)/12)
def horn(m,d,breath=1):
    x=t(d); f=hz(m); a=(1-np.exp(-x*13))*(1-np.exp(-(d-x)*6))
    p=2*np.pi*f*(x+.00016*np.sin(x*24)+.0015*np.exp(-x*22))
    return a*(np.sin(p)+.36*np.sin(2*p)+.15*np.sin(3*p)+.07*np.sin(4*p)+breath*.1*noise(x,850,2700))
def string(m,d):
    x=t(d); f=hz(m); tone=np.zeros_like(x)
    # plucked and lightly detuned pairs, unison treble and octave bass courses
    for r in [1,1.003 if m>=48 else 2.002]:
        for n in range(1,12):
            if n*r*f>11300: break
            tone += np.sin(2*np.pi*f*r*n*x*(1+.000035*n*n))*(np.sin(n*.72)/n)*np.exp(-x*(1.65+n*.96))
    return (tone+.48*noise(x,1500,4900)*np.exp(-x*95))*np.minimum(1,x*900)*np.minimum(1,(d-x)*8)
def drum(m,d):
    x=t(d);return np.sin(2*np.pi*hz(m)*(x-.009*np.exp(-x*53)))*np.exp(-x*5)+.32*noise(x,150,3800)*np.exp(-x*30)
def save(name,v,room=0,vol=.74):
    if v.ndim==1: v=np.array([v,v]).T
    if room:
        for side in range(2):
            x=t(room);ir=noise(x,70,5300)*np.exp(-x*5/room)*(1-np.exp(-x*16))
            tail=fftconvolve(v[:,side],ir*.006)
            v[:,side]+=tail[:len(v)]
            v[:len(tail)-len(v),side]+=tail[len(v):]
    v*=vol/(np.max(np.abs(v))+.00001)
    v[:64]*=np.linspace(0,1,64)[:,None];v[-64:]*=np.linspace(1,0,64)[:,None]
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','libvorbis','-q:a','5',str(out/(name+'.ogg'))],input=v.astype('f').tobytes(),check=True)
def cue(name,tempo,bass,discant):
    beat=60/tempo; beats=len(bass)*6; v=np.zeros((round(sr*beat*beats),2))
    def put(at,s,amp,pan):
        start=round(at*beat*sr);p=s[:,None]*np.array([1-pan,1+pan])*amp
        end=min(len(s),len(v)-start);v[start:start+end]+=p[:end];v[:len(s)-end]+=p[end:]
    for j,b in enumerate(bass):
        k=j*6; c=discant[j]
        if name!='drums':
            put(k,string(b,3),.46,-.22)
            put(k+3.05,string(b+7,2),.23,.12)
            for i,m in enumerate(c):
                if m: put(k+i*.99+.05,string(m,2),.47 if i==0 else .34,.2)
            if j>2 or name=='pass':
                put(k,horn(b-12,beat*5.94),.14,-.07)
                if j%2==0:put(k+1.5,horn(c[0]-12,beat*6.5),.15,-.29)
            if name=='pass':
                for pos in (0,3.5):put(k+pos,drum(33,.93),.41,0)
        else:
            for pos,amp,m in ((0,1,32),(1.5,.38,40),(2.5,.26,41),(3,.76,34),(5,.38,47),(5.5,.21,50)):
                put(k+pos,drum(m,.9),amp,rng.uniform(-.24,.24))
            if j%3==0:put(k+.3,horn(b,beat*4),.45,.08)
            if j%2:put(k+2,horn(c[0]-12,beat*3),.23,-.24)
    save(name,v,2.8)
b=[38,41,36,43,38,34,36,33,38,41,43,36,34,36,33,38]
m=[[62,0,57,65,64,0],[60,57,0,53,57,0],[64,0,60,67,0,64],[62,0,58,57,55,0],[53,57,62,0,65,0],[65,0,62,58,0,53],[55,60,0,64,62,60],[57,0,61,64,0,0],[69,0,65,62,0,57],[60,0,65,67,65,0],[70,69,67,62,0,58],[64,0,67,0,60,0],[62,65,0,58,0,53],[55,0,60,64,0,62],[61,57,0,64,61,0],[62,0,57,0,50,0]]
cue('shore',114,b,m)
cue('pass',133,b[4:],[[r[0]+7,0,0,r[3] if r[3] else r[0],0,0] for r in m[4:]])
cue('lament',84,b[8:],[[r[0]-5,0,0,0,r[0]-12,0] for r in m[8:]])
cue('drums',141,b,m)
x=t(18)
for name in ['surf','wind','embers']:
    def field(s):
        swell=.5+.32*np.cos(x*np.pi/3+s)+.15*np.sin(x*np.pi*4/9)
        if name=='surf':return noise(x,45,360)*(.85+.74*swell)+noise(x,460,5200)*.25*swell**3
        if name=='wind':return noise(x,75,240)+noise(x,800,1450)*.23*swell
        return noise(x,120,510)*.65+noise(x,1450,6800)*np.maximum(0,noise(x,10,60)*21-2.6)
    save(name,np.stack([field(0),field(.4)],axis=1))
for name,d,l,h in [('splash',.8,580,3900),('step',.27,100,2000),('fire',.75,110,4200),('thunder',4,28,150),('steel',.52,3200,9500)]:
    x=t(d);a=noise(x,l,h)*np.exp(-x*4/d)*np.minimum(1,120*x)
    if name=='steel':a+=np.sin(15460*x)*np.exp(-x*9)*.38
    save(name,a)
save('horn',horn(50,1.7)+.36*horn(57,1.7),1.45)
x=t(3.1);save('bell',sum(np.sin(x*2*np.pi*f)*np.exp(-x*(1+i*.53)) for i,f in enumerate([371,744,896,1113,1537,1904])),1.8)
