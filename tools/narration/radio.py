"""Render Atlas's band-limited field radio, including a synthesized squelch."""
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf
folder=Path(__file__).resolve().parent
out=folder.parent.parent/'public'/'sound'
out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(1207)
for f in sorted((folder/'tdm').glob('bf_emma_*.wav')):
    x,sr=sf.read(f)
    x=signal.resample_poly(x,2,3)
    sr=16000
    hit=np.where(np.abs(x)>.007)[0]
    x=x[max(0,hit[0]-760):hit[-1]+1000]
    x=x/np.max(np.abs(x))
    def filter_band(a,b,x):
        return signal.sosfilt(signal.butter(3,[a,b],'bandpass',fs=sr,output='sos'),x)
    x=filter_band(295,4200,x)+.34*filter_band(1150,1900,x)
    env=signal.sosfilt(signal.butter(1,14,fs=sr,output='sos'),np.abs(x))
    x=np.tanh(1.2*x/(.115+env*2.66))
    x=filter_band(290,3950,x)*.59
    x=np.pad(x,(2200,2500))
    k=np.arange(len(x))
    t=k/sr
    static=filter_band(410,5300,rng.normal(0,1,size=len(x)))
    decay=lambda a,b: np.exp(-np.maximum(0,a)/b)*(a>=0)
    x+=static*(.012+.135*decay(t-.012,.026)+.092*decay(t-t[-1]+.135,.026))
    x+=np.sin(2*np.pi*t*1165)*.081*decay(t-.026,.037)
    x+=np.sin(2*np.pi*t*1630)*.061*decay(t-t[-1]+.095,.023)
    x+=np.roll(x,418)*.055
    x[:112]*=np.linspace(0,1,112)
    x[-164:]*=np.linspace(1,0,164)
    x=np.tanh(1.27*x)*.87
    name=f.stem.replace('bf_emma_','')
    sf.write(out/(name+'.ogg'),x,sr,format='OGG',subtype='VORBIS')
    print(name,round(t[-1],2),round(10*np.log10(np.mean(x*x)),2))
