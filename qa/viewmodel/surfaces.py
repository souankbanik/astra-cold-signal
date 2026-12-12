"""Deterministic synthetic surface fields. Output RGB = albedo modulation, roughness, abrasion."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public' / 'viewmodel'
rng = np.random.default_rng(5731)
cv2.setNumThreads(1)
def setup(n):
    global N, X, Y
    N=n
    Y,X=np.indices((N,N), dtype=np.float32)

def noise(count, vertical=None):
    field=rng.normal(0,1,(vertical or count,count)).astype('float32')
    return cv2.remap(field,X*(count/N),Y*((vertical or count)/N),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)

def smooth(f,sigma=1):
    pad = int(sigma*4)+1
    g = np.pad(f,pad,mode='wrap')
    return cv2.GaussianBlur(g,(0,0),sigma)[pad:-pad,pad:-pad]

def store(kind, field, roughness, wear, h):
    def save(suffix,rgb):
        image = Image.fromarray(np.uint8(np.clip(np.stack(rgb,axis=-1),0,1)*255))
        image.save(OUT/(kind+suffix+'.webp'),quality=90,method=6)
    save('',[field,roughness,wear])
    dx = np.roll(h,1,axis=1)-np.roll(h,-1,axis=1)
    dy = np.roll(h,-1,axis=0)-np.roll(h,1,axis=0)
    norm = 1/np.sqrt(1+dx*dx+dy*dy)
    save('-n',[.5+.5*dx*norm,.5+.5*dy*norm,.5+.5*norm])

def abrasion():
    f = np.zeros((N,N),dtype='float32')
    for k in range(1900):
        x,y = rng.uniform(0,N,2)
        a = rng.uniform(-np.pi,np.pi) if k%3 else .48+rng.normal(0,.24)
        length = min(150,1.1+rng.pareto(1.45)*11.5)
        dx,dy = length*np.cos(a),length*np.sin(a)
        bend = np.clip(rng.normal(),-2,2)*.032
        shade = rng.uniform(.16,.85)
        steps = max(2,int(length/6))
        t = np.linspace(0,1,steps+1)
        path = np.stack((x+t*dx+bend*dy*np.sin(np.pi*t),y+t*dy-bend*dx*np.sin(np.pi*t)),axis=-1)
        path += rng.normal(0,.24,size=path.shape)
        for cx in (-N,0,N):
            for cy in (-N,0,N):
                if 0 <= x+cx+length and x+cx-length < N and 0 <= y+cy+length and y+cy-length<N:
                    cv2.polylines(f,[np.int32(path + [cx,cy])],False,shade,rng.choice([1,1,1,1,2]).item())
    return smooth(f,.48)

setup(1024)
coarse = .4*noise(5) + .23*noise(12) + .29*noise(23) + .37*noise(42)
medium = .4*noise(53) + .37*noise(86) + .31*noise(167) + .29*noise(284)
fine = noise(N)
scratch = abrasion() * (1+np.clip(.19*medium+.16*fine,-.6,.5))
pits = smooth(np.maximum(.0,noise(545)-1.75),.5)
brush = noise(17,946)
oil = smooth(np.minimum(abs(noise(7)+.26*noise(27)),1)**.45,1)
height = medium*.024+fine*.017+brush*.007 - scratch*.18 - pits*.18 + smooth(fine,.7)*.045
store('alloy',
      .51+coarse*.058+medium*.07+fine*.064+brush*.025+scratch*.36-pits*.15,
      .52+coarse*.12-medium*.08+fine*.045+brush*.022-scratch*.24+(oil-.7)*.4,
      .29+medium*.143+.067*fine+.07*coarse+scratch*.91+pits*.16,
      height)

setup(768)
# Offset 3/1 twill yarn crossings with slight slub, fuzz and compaction.
slub=noise(5)
u=(X/8+.085*slub+.046*noise(8))%96
v=(Y/8+.078*noise(8)+.044*slub)%96
warp=(np.floor(u)-np.floor(v))%4
ax=np.sin(np.pi*(u%1))**.45
ay=np.sin(np.pi*(v%1))**.45
weft=(warp==0)
yarn=np.where(weft,ay*.83,ax)
braid=np.minimum(1,np.abs(np.sin(np.pi*(u-v+.35)/4))*1.9)
thread = np.where(weft, noise(27,N),noise(N,26))
micro=noise(N)
broad = noise(8)*.07 + noise(17)*.068 + noise(46)*.04
height=(.8*yarn+.2*braid)*.48 + thread*.054 + micro*.051
store('twill', .28+yarn*.28+braid*.06+thread*.05+micro*.072+broad,
      .47+.03*micro+.17*yarn-.05*thread, .12+.05*micro+.07*thread, height)

# Pebbled synthetic leather with recessed closed cells.
cell = 8
nx = N//cell
offsets=rng.uniform(0,cell,(2,nx,nx))
d0=np.full((N,N),10.0)
d1=d0.copy()
u=X+.65*noise(86)+.46*noise(207)
v=Y+.67*noise(94)+.45*noise(239)
for i in (-1,0,1):
    for j in (-1,0,1):
        x = np.int32(X//cell)+i
        y = np.int32(Y//cell)+j
        dx,dy = offsets[:,y%nx,x%nx]
        d = np.hypot(u-(x*cell+dx),v-(y*cell+dy))
        d1=np.minimum(np.maximum(d0,d),d1)
        d0=np.minimum(d0,d)
ridge = smooth(1-np.exp(-(d1-d0)*.6),.59)
s = abrasion()
cloud = noise(28)+noise(45)*.51
h = cloud*.042+micro*.032 + ridge*.25-s*.13
store('leather', .41+.16*ridge+.076*micro+.056*cloud+.28*s,
      .59-.15*ridge+.09*micro-.06*cloud,.14+.08*cloud+.08*micro+s*.65,h)
print('Generated',sum(f.stat().st_size for f in OUT.glob('*.webp'))//1024,'KiB of surface fields')
