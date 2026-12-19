"""Trim and match the selected ElevenLabs Sound Effects v2 takes."""
from pathlib import Path
from subprocess import check_output, run
import numpy as np
from scipy import signal

base = Path(__file__).resolve().parent
rate = 44100

def take(name):
    path = base/'field-recordings'/(name+'.mp3')
    raw = check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar',str(rate),'-f','f32le','-'])
    return signal.sosfilt(signal.butter(2,55,fs=rate,btype='highpass',output='sos'),np.frombuffer(raw,np.float32))

def save(name,x,level):
    x = np.tanh(x*level/max(np.std(x),.00001))*.88
    run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
         '-c:a','libvorbis','-q:a','6',str(base.parent/'public'/'sound'/(name+'.ogg'))],
        input=x.astype('f').tobytes(),check=True)

def hit(name,source,start,end):
    x = take(source)[int(rate*start):int(rate*end)]
    onset = np.flatnonzero(abs(x)>.065*max(abs(x)))[0]
    x = x[max(0,onset-130):]
    x[:24] *= np.linspace(0,1,24)
    x[-882:] *= np.linspace(1,0,882)
    save(name,x,.18)

for n in range(3):
    hit('tread'+str(n),'Snow step '+str(n+1),0,.49)
hit('eject','Rifle reload 3',.53,.86)
hit('seat','Rifle reload 1',.93,1.30)
hit('rack','Rifle reload 3',1.36,1.76)
# Equal-power overlap across the wind loop seam.
x = take('Blizzard 3')
n = rate
angle = np.linspace(0,np.pi/2,n)
save('blizzard',np.r_[x[n:-n],x[-n:]*np.cos(angle)+x[:n]*np.sin(angle)],.14)