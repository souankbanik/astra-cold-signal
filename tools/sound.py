"""Synthesize original offline sound effects. Layered transients, resonant
sweeps and filtered noise, with stereo early reflections from the courtyard.
Requires Python, NumPy, SciPy and SoundFile. No samples or runtime dependencies.
"""
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf
root = Path(__file__).resolve().parent.parent/'public'/'sound'
root.mkdir(exist_ok=True, parents=True)
sr = 44100
rng = np.random.default_rng(7324120)
pi=np.pi

def sound(length):
    global t
    t = np.arange(round(length*sr))/sr

def soft(wave,drive=1.):
    return np.tanh(wave*drive)

def env(start,attack,decay):
    q=np.maximum(0,t-start)
    return (1.-np.exp(-q/attack))*np.exp(-q/decay)

def tone(f0,f1,glide,decay,amp=1,at=0,attack=.001,kind=0):
    phase=np.cumsum(f1+(f0-f1)*np.exp(-np.maximum(0,t-at)/glide))*2*pi/sr
    voice=np.sin(phase)
    if kind>0:voice=np.sin(phase+kind*np.sin(phase*1.495+.17))
    return amp*voice*env(at,attack,decay)

def noise(lo,hi,decay,amp=1,at=0,attack=.001,order=2):
    raw=rng.normal(size=len(t))
    band=signal.sosfilt(signal.butter(order,[lo,hi],fs=sr,btype='bandpass',output='sos'),raw)
    return band/max(.001,np.std(band))*env(at,attack,decay)*amp

def delay(x,s):
    skip=int(s*sr)
    return np.pad(x,(skip,0))[:len(x)]

def tail(x,amount):
    out=[]
    for k in range(2):
        room=x.copy()
        for s,g in [(0.036,.24),(.065,.29),(.098,.16),(.178,.135),(.247,.08),(.361,.044)]:
            room+=delay(x,s+rng.uniform(-.008,.008))*g*amount
        ir=rng.normal(size=len(t))*env(.06,.05,.235)
        wet=signal.fftconvolve(x,ir)[:len(t)]/np.linalg.norm(ir)
        low=signal.sosfilt(signal.butter(2,2350,fs=sr,output='sos'),wet)
        out.append(room+low*.37*amount)
    return np.column_stack(out)

def save(name,x,peak=.87,space=0,loop=False):
    if space:x=tail(x,space)
    if loop:
        length=int(sr*1.5)
        blend=np.linspace(0,1,length)
        if x.ndim==2: blend=blend[:,None]
        x[:length]=x[:length]*np.sqrt(blend)+x[-length:]*np.sqrt(1.-blend)
        x=x[:-length]
    else:
        x[-301:]*=np.linspace(1,0,301) if x.ndim==1 else np.linspace(1,0,301)[:,None]
    x=peak*x/max(.00001,np.max(np.abs(x)))
    with sf.SoundFile(root/(name+'.ogg'),mode='w',samplerate=sr,channels=1 if x.ndim==1 else x.shape[1],format='OGG',subtype='VORBIS') as f:
        for k in range(0,len(x),sr):f.write(x[k:k+sr])

# ARC. Transient microcrack, growling centre, octave displacement,
# descending field resonance and metallic release.
sound(1.58)
for i in (0,1,2):
    arc=noise(800,13000,.014,1.37,attack=.00018)+noise(87,1140,.076,.875,.003,.0014)
    arc+=noise(75,210,.115,.67,.011)+noise(640,6400,.085,.26,.008)
    arc+=tone(269,66,.019,.121,1.33,.001,.0005,.4)
    arc+=tone(842,123,.029,.065,.41,.004,.0005,2.4)
    arc+=tone(2600,540,.042,.046,.27,.008,.0005,1.1)
    arc+=tone(1860,3510,.045,.067,.088,.019,.0007)
    arc+=noise(2630,8900,.011,.46,.058,.00035)+noise(620,2170,.011,.36,.061)
    arc+=tone(1600,1622,.032,.103,.076,.057)
    save('arc'+str(i),soft(arc,1.04),.92,.76)

sound(1.12)
cast=noise(180,9400,.033,.93)+noise(83,560,.12,.53)
cast+=tone(688,155,.053,.12,.7,kind=2.23)+tone(3140,577,.021,.058,.29)
cast+=noise(550,2900,.145,.24,.04)
save('cast',soft(cast),.88,.89)
sound(.57)
save('whiz',soft(tone(2400,310,.083,.116,.3,attack=.019,kind=.5)+noise(825,9400,.058,.74,.014,.032)),.79,.3)
save('clang',soft(noise(900,13400,.066,1)+tone(253,214,.014,.07,1)+tone(3014,1774,.024,.088,.48)+tone(593,823,.07,.14,.32)),.86,.5)
save('chip',soft(noise(1200,11000,.018,.85)+noise(283,1240,.033,.78)+sum(noise(2200,8000,.013,.23,rng.uniform(.03,.24)) for n in range(8))),.86,.4)
save('confirm',tone(1240,771,.006,.041,.73)+noise(3600,11900,.029,.67)+tone(2300,1590,.021,.062,.37,.016),.83,.12)
sound(1.38)
breakup=noise(96,1620,.171,.85)+tone(267,49,.065,.194,.86)
for j in range(10):
    s=rng.uniform(0,.32)
    breakup+=tone(rng.uniform(810,2800),124,.15,.068,.157,s,kind=2)
    breakup+=noise(2400,13000,.023,.584,s)
breakup+=tone(1024,261,.091,.144,.21,.048)+tone(208,260,.018,.118,.35,.25)
save('fracture',soft(breakup,1.22),.83,.6)
sound(.85)
save('hurt',soft(noise(75,420,.104,.8)+tone(134,45,.062,.12,1.23)+noise(1200,4200,.019,.92)+noise(300,2100,.054,.27,.041)),.92,.36)
save('heart',tone(97,49,.034,.063,1,attack=.018)+tone(114,61,.016,.043,.64,.19,.013),.81)
for i in range(4):
    step=noise(65,254,.062,.87,.022,.005)+noise(397,1847,.036,.47,.01)
    step+=noise(2100,14900,.094,.31,.025,.007)
    step+=noise(129,550,.047,.56,.056)+tone(144,83,.022,.057,.37,.016)
    for j in range(8):
        step+=noise(1132,5830,.015,.31,rng.uniform(.04,.203))
    step+=noise(164,5400,.092,.26,.071,.038)
    save('snow'+str(i),soft(step),.91,.24)
save('land',soft(noise(72,324,.124,1.2)+noise(646,9280,.084,.66)+noise(1200,3800,.155,.42,.044)),.84,.24)
sound(1.05)
save('slide',soft(noise(120,832,.26,.6,attack=.028)+noise(23,102,.175,.77)+noise(1200,7900,.338,.53,.018,.041)),.82)
save('suit',noise(205,4180,.11,.52,attack=.053)+noise(1130,6190,.092,.25,.087,.041),.77)
sound(.45)
for name,hz in [('lock',492),('release',1224),('seal',782)]:
    a=noise(215,5700,.015,1.21,attack=.0005)+noise(170,920,.034,.88,.017)
    a+=tone(hz*2.42,hz,.012,.059,.51,.008,kind=1.3)+tone(hz*.57,hz*.5,.04,.05,.32,.021)
    a+=noise(1500,9400,.025,.67,.05)
    save(name,soft(a),.91,.14)
sound(1.16)
save('charging',tone(110,1436,.46,.79,.34,attack=.31,kind=1.12)+noise(350,7300,.51,.72,attack=.25),.69)
sound(2.26)
pulse=noise(62,387,.306,.71)+tone(330,49,.16,.49,1.32,kind=.91)+noise(2460,14700,.23,.38,.085)
pulse+=tone(3200,232,.18,.253,.51)+tone(147,1760,.38,.46,.17,attack=.113)
save('pulse',soft(pulse),.95,.9)
sound(.22)
save('hover',tone(782,900,.01,.025,.48,attack=.0008)+noise(2400,6220,.022,.77),.45)
save('ui',tone(360,72,.02,.044,.78)+tone(647,922,.006,.041,.38)+noise(1071,6271,.013,.89),.8)
sound(1.37)
save('secure',tone(440,440,.1,.38,.28)+tone(660,660,.1,.34,.22,.093)+tone(880,880,.1,.41,.27,.17)+noise(517,3208,.162,.09),.8,.65)
sound(13.5)
wind=noise(49,260,130,.21)+noise(380,1630,120,.085)+noise(1795,6300,120,.034)
wind+=tone(336,322,6,130,.021,attack=.22)+tone(496,502,8,230,.016,attack=.08)
wind*=.86+.19*np.sin(t*2*pi*.31)+.22*np.cos(t*2*pi*.113)
wind+=noise(86,510,1.22,.14,4.12,.696)+noise(257,1513,1.28,.103,8.87,.84)
save('wind',np.column_stack([wind+.13*noise(311,2411,133),np.roll(wind,1819)+.13*noise(260,3115,133)]),.89,loop=True)
sound(6.5)
motor=tone(69,69,1,76,.53,kind=1.18)+tone(224,239,2,51,.19,kind=.76)
motor+=tone(752,761,2,60,.062)+noise(55,670,100,.94)+noise(260,3200,100,.31)
motor*=.55+.41*np.sin(2*pi*t*18.4)+.11*np.sin(2*pi*t*36.8+.5)
save('lift',soft(motor),.85,loop=True)
