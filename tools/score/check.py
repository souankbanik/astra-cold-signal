"""Measure the final decoded tracks, not just the pre-encode sources."""
from pathlib import Path
import sys, io, base64

import numpy as np
import soundfile as sf
from scipy import signal

DIR = Path(__file__).resolve().parents[2] / 'public' / 'score'


def read(name, start=0, seconds=None):
    with sf.SoundFile(DIR/(name+'.ogg')) as track:
        assert track.samplerate == 48000
        assert track.channels == 2
        track.seek(round(start*48000))
        return track.read(-1 if seconds is None else round(seconds*48000), dtype='float32')


def db(x):
    return 20*np.log10(np.maximum(x, 1e-12))


def loudness(samples):
    # 48kHz K-weighting with overlapping 400 ms blocks and dual gates.
    filt = [[1.53512486,-2.69169619,1.19839281,1,-1.69065929,.73248077],
            [1.,-2.,1.,1.,-1.99004745,.99007225]]
    levels = np.square(signal.sosfilt(filt, samples, axis=0)).sum(axis=1)
    energy = np.convolve(levels.reshape(-1,4800).mean(axis=1),np.ones(4)*.25,mode='valid')
    def lu(e):
        return -.691 + 10*np.log10(np.maximum(e,1e-12))
    active = energy[lu(energy) > -70]
    gated = active[lu(active) > lu(active.mean()) - 10]
    return lu(gated.mean()), lu(energy)


def metrics(name):
    x = read(name)
    if name in ('ice','contact'):
        assert len(x) == 3840000
    assert np.isfinite(x).all()
    pk = max(np.max(np.abs(signal.resample_poly(q,4,1,axis=0))) for q in np.array_split(x,24))
    assert pk < .925
    loud, blocks = loudness(x)
    seam = np.max(abs(x[-1]-x[0]))
    derivative = np.percentile(abs(x[1:]-x[:-1]),99)
    assert seam < .01 and seam < derivative
    print(f'{name} {len(x)} frames, {len(x)/48000:.2f}s, {db(pk):.1f}dBTP, {db(x.std()):.1f}dBFS RMS, {loud:.1f} LUFS')
    print(f'    seam {db(seam):.1f} dB, typical upper delta {db(derivative):.1f} dB, stereo correlation {np.corrcoef(x.T)[0,1]:.2f}')
    print('    10/50/90th percentile short-term loudness',np.round(np.percentile(blocks,[10,50,90]),1))
    f, s = signal.welch(x,48000,nperseg=8192,axis=0)
    s=s.sum(axis=1)
    print('    low to high energy %', np.round(np.histogram(f, [0,40,80,150,300,650,1300,3000,8000,24000], weights=s)[0]/s.sum()*100,1))
    print('    level by 5s section', np.round([db(y.std()) for y in np.array_split(x,len(x)//240000)],1))


def preview(name,start,seconds):
    if name=='cross':
        a=read('ice',start,seconds)
        b=read('contact',start,seconds)
        t=np.clip((np.arange(len(a))/48000 - seconds*.44)/1.25,0,1)[:,None]
        x=(1-t)*a+t*b
    elif name=='icejoin' or name=='contactjoin':
        name = name[:-4]
        x = np.concatenate([read(name,80-seconds*.5), read(name,0,seconds*.5)])
    else:
        x=read(name,start,seconds)
    x=signal.resample_poly(x.mean(axis=1),1,3)
    buf=io.BytesIO()
    sf.write(buf,x,16000,format='WAV')
    print(base64.b64encode(buf.getvalue()).decode('ascii'))


if __name__=='__main__':
    if len(sys.argv)==4:
        preview(sys.argv[1],float(sys.argv[2]),float(sys.argv[3]))
    else:
        for name in ['ice','contact','victory','defeat']:
            metrics(name)
        a=read('ice')
        b=read('contact')
        print('50% crossfade loudness',round(loudness((a+b)*.5)[0],1),'LUFS')
