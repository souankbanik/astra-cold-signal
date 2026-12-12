"""Analytic accumulation and abrasion field. Coordinates wrap over a 20 cm patch."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

base=Path(__file__).resolve().parents[2]/'public'/'viewmodel'
rng=np.random.default_rng(45336)
size=768
Y,X=np.indices((size,size),dtype=np.float32)
def fb(f):
    return cv2.remap(rng.normal(size=(f,f)).astype('float32'),X*f/size,Y*f/size,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
def blur(data,k):
    pad=int(k*4+1)
    return cv2.GaussianBlur(np.pad(data,pad,mode='wrap'),(0,0),k)[pad:-pad,pad:-pad]

def crystals(n,scale):
    density=np.zeros_like(X)
    for _ in range(n):
        x,y=rng.integers(size,size=2)
        r=rng.uniform(.36,.8)*scale
        points=int(1+rng.pareto(1.676)*4)
        for j in range(min(28,points)):
            sx,sy=rng.normal([x,y],scale=r*1.3)
            cx,cy=int(sx)%size,int(sy)%size
            cv2.circle(density,(int(cx),int(cy)),int(rng.uniform(.21,.8)*r),rng.uniform(.53,.997),-1)
    return density

low=fb(7)*.433+fb(12)*.295+fb(29)*.272
mid=fb(58)*.39+fb(137)*.377+fb(347)*.233
grain=fb(size)
powder=blur(crystals(1441,4.41)*.56+crystals(1765,2.15)*.66,.52)
clumps=blur(crystals(168,7.268),1.1)
compact=blur(clumps,2.8)+.49*clumps
snow=(.63+.21*low+.25*mid)*(powder+compact*.566)+.087*grain+mid*.131
erosion=.46+low*.211+mid*.35+grain*.087
# Scraped irregular regions in the finish, plus an occasional hairline scratch.
for i in range(192):
    x,y=rng.integers(size,size=2)
    ang=rng.uniform(0,np.pi)
    extent=min(159,3+rng.pareto(1.93)*32)
    outline=[]
    for z in np.linspace(0,extent,max(2,int(extent/8))):
        u,v=z*np.cos(ang),z*np.sin(ang)
        outline.append((int(x+u+rng.normal(0,.73)),int(y+v+rng.normal(0,.73))))
    cv2.polylines(erosion,[np.int32(outline)],False,rng.uniform(.737,1.),rng.choice([1,1,1,2]).item())
wet=.37+.12*low+.257*mid+.065*grain+.443*blur(snow,3.1)
packed=np.stack((snow,erosion,wet),axis=-1)
Image.fromarray((np.clip(packed,0,1)*255).astype('uint8')).save(base/'rime.webp',quality=94,method=6)
print('Exposure field coverage:',[(v,round(float((snow>v).mean()),4)) for v in [.16,.24,.32,.4,.6,.8]])
