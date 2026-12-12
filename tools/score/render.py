"""Cold Signal — write the score and the two end-of-run cues.

Run with Python 3, numpy, scipy and soundfile. No external samples, soundfonts,
model downloads or audio workstation needed.
"""
from pathlib import Path
from math import exp, pi
import time as wall
import sys

import numpy as np
import soundfile as sf
from scipy import signal as dsp

from instruments import (
    SR, TAU, rand, hz, time, pan, envelope, band, noise, strings, felt, crystal,
    hornglow, glacial, march, motor, kick, drum, snap, clockwork, rise, abyss,
    signal_plate, wire, crash, scrape,
)


DIR = Path(__file__).resolve().parents[2] / 'public' / 'score'
BEAT = 60 / 96
LENGTH = 128 * BEAT
start = wall.monotonic()


def log(*args):
    print(f"{wall.monotonic()-start:6.2f}s", *args, flush=True)


class Track:
    def __init__(self, seconds=LENGTH):
        self.audio = np.zeros((round(seconds * SR), 2), dtype='f')

    def add(self, beat, clip, gain, pos=0, slip=0):
        n = len(self.audio)
        a = round((beat * BEAT + slip) * SR) % n
        b = a + len(clip)
        v = pan(clip * gain, pos) if clip.ndim == 1 else clip * gain
        self.audio[a:min(n, b)] += v[:n-a]
        if b > n:
            self.audio[:b-n] += v[n-a:]

    def room(self, decay, amount):
        """Stereo early reflections and a spectrally damped diffuse tail.
        Convolution tails wrap onto the top of each track, so even long
        reverberations remain continuous at the 32-bar return.
        """
        t = time(decay)
        x = self.audio
        mono = (x[:, 0] + x[:, 1]) * .5
        wet = np.empty_like(x)
        for c in range(2):
            ir = noise(t, 240, 1580)*np.exp(-6.7*t/decay)
            ir += noise(t, 1190, 7400)*np.exp(-14*t/decay)*.7
            ir += noise(t, 134, 430)*np.exp(-5.8*t/decay)*.42
            ir *= envelope(np.maximum(0,t-.026), .034, .41)
            ir *= 1 / np.sqrt((ir*ir).sum())
            for delay, strength in [(.017,.36),(.034,.24),(.049,-.21),(.066,.16),(.111,.112)]:
                ir[round((delay+rand.uniform(-.004, .004))*SR)] += strength
            source = mono * .62 + x[:, c] * .38
            tail = dsp.oaconvolve(source, ir)
            wet[:, c] = tail[:len(mono)]
            wet[:len(ir)-1,c] += tail[len(mono):]
        wet *= x.std() / (wet.std()+.00001)
        x += wet * amount

    def echo(self, beats, gain, repeats=4):
        delay = round(beats * BEAT * SR)
        dry = self.audio.copy()
        for i in range(1,repeats+1):
            self.audio += np.roll(dry[:,::-1] if i%2 else dry, i*delay, axis=0) * gain**i


# Two-bar changes. Each row defines bass, lower voices and upper string parts.
# The held A ties together the opening D minor, B flat major and G minor.
HARMONY = [
    (26, 50, 57, 64, 65), (34, 50, 57, 62, 65),
    (33, 48, 57, 62, 65), (31, 50, 58, 62, 69),
    (26, 53, 57, 62, 69), (36, 52, 55, 62, 67),
    (34, 53, 57, 62, 69), (33, 52, 57, 61, 64),
    (31, 50, 58, 62, 65), (34, 53, 57, 62, 69),
    (29, 48, 57, 60, 67), (36, 52, 55, 62, 67),
    (26, 53, 57, 62, 69), (34, 50, 57, 62, 65),
    (31, 50, 58, 62, 69), (33, 52, 57, 61, 64),
]

# Relative beats, pitches and accents of the four eight-bar phrases.
THEME = [
    [(0,69,1), (.75,70,.53), (1.5,69,.67), (3,65,.75), (5.5,64,.55),
     (8,62,.9), (11,57,.57), (13.5,65,.67), (14.5,69,.52),
     (16,72,.77), (18.5,69,.61), (20,65,.53), (22.5,62,.39),
     (24,58,.69), (26.5,57,.52), (28,62,.79), (31,64,.38)],
    [(0,65,.89), (1.5,69,.71), (2.75,74,.95), (4.5,76,.42), (6,74,.63),
     (8,72,.71), (11,67,.53), (13.5,64,.47), (14.5,62,.6),
     (16,65,.78), (16.75,67,.45), (17.5,69,.83), (20,70,.58), (22,69,.46),
     (24,64,.82), (26.5,61,.46), (28,57,.61)],
    [(0,62,.86), (3,58,.45), (5.5,65,.57), (7.25,67,.39),
     (8,69,.71), (9.5,70,.51), (10.5,69,.57), (12,65,.66),
     (16,60,.83), (19,65,.65), (20.5,67,.41), (22,69,.59),
     (24,67,.79), (25.5,64,.56), (28,62,.75), (30,64,.48)],
    [(0,69,.95), (.75,70,.56), (1.5,69,.71), (3,65,.77), (5.5,64,.53),
     (8,62,.86), (9.5,65,.55), (12,69,.68), (14.5,74,.65),
     (16,77,.85), (17.5,74,.49), (19,70,.67), (20.5,69,.46), (22,67,.61),
     (24,64,.77), (26.5,61,.55), (28,57,.62), (30.5,64,.35)],
]


def bed():
    pad = Track()
    piano = Track()
    bottom = Track()
    for i,(root, lo, mid, high, top) in enumerate(HARMONY):
        log("Voicing", i+1, "of 16")
        b = 8*i
        for k,note in enumerate((lo, mid, high, top)):
            v = (.116,.092,.064,.049)[k] * (1 if i>=4 else .83)
            if i<2 and k==3:
                continue
            pad.add(b-.82, strings(note, 6.07, k<2), v)
        bottom.add(b-.27, glacial(root, 5.53), .278)
        if i in (0,3,4,6,8,9,11,12,14):
            bottom.add(b, abyss(3.48), .136)
        for k, pitch in enumerate([lo-12,mid-12]):
            piano.add(b+rand.uniform(-.02,.03), felt(pitch, k), .14/(k+1), -.2 + k*.35)
        if i not in (0,7,15):
            piano.add(b+4.5, felt(mid, 0), .053, -.55)
        if i in (2,5,9,11,14):
            pad.add(b+3,hornglow(lo-12,3.8),.087,-.27)
            pad.add(b+3.07,hornglow(mid-12,3.67),.066,.22)
    log("Piano and bell")
    for section,notes in enumerate(THEME):
        for i,(beat,note,accent) in enumerate(notes):
            pos = section*32+beat
            stereo = np.clip((note-65)/40,-.3,.3)
            v = accent * rand.uniform(.94,1.045)
            piano.add(pos, felt(note, i%2), .208*v, stereo, rand.uniform(-.011,.011))
            if accent>.64 or (i%4==1 and section==2):
                piano.add(pos, crystal(note+12), .044*v, -stereo, .028)
            if i%4==0 and section in (1,3):
                piano.add(pos, felt(note-12,0), .049*v, -.36, .021)
    piano.echo(.75,.28,4)
    piano.room(4.42, .63)
    pad.room(5.77,.53)
    return bottom.audio, pad.audio, piano.audio


def ice():
    cloud = Track()
    pulse = Track()
    for i,(root,lo,mid,high,top) in enumerate(HARMONY):
        b = 8*i
        # Resonant, slowly opening bands of air with different phases per ear.
        for p in (-.91,.91):
            n = mid + (12 if i%3 else 0)
            t = time(7.5)
            wind = noise(t,hz(n)*.959,hz(n)*1.045,2)
            wind += noise(t,760,3450) * .28
            cloud.add(b-1, wind * envelope(t,2.9,3.5), .011, p)
        if i in (0,3,7,11,15):
            cloud.add(b, rise(3.26,True), .027, -.32)
        if i in (3,7,11,15):
            cloud.add(b+4, rise(2.5), .041,.34)
        if i in (2,3,4,5,6,9,10,11,12,13,14):
            for n,g in [(0,.13),(.75,.051),(3,.071),(4,.109),(5.5,.046),(6.5,.048)]:
                pulse.add(b+n,kick(i%4),g*.73)
            for n in (1.5,3.75,5,7.5):
                pulse.add(b+n,clockwork(i%5,n==5),.046,rand.uniform(-.64,.64))
        tones = [high,mid,top,high,mid,lo+12,mid,high]
        if i in (3,4,5,6,8,9,10,11,12,13):
            for k,n in enumerate(tones):
                cloud.add(b+k+.5,crystal(n+12),.0091*(2 if k%3==0 else 1),.48*(-1)**k)
    cloud.echo(.75,.37)
    cloud.room(3.6,.53)
    pulse.room(2.68,.14)
    return cloud.audio+pulse.audio


def action():
    perc, plates, bass, staccato, horns = Track(), Track(), Track(), Track(), Track()
    # 16th-note offsets. The second half answers the 3+3+2 grouping of the first.
    kicks = [[0,6,11],[0,5,8,14],[0,3,6,10,14],[0,6,8,13]]
    celli = [[0,3,6,8,11,14], [0,3,6,8,10,12,14], [0,2,5,6,8,11,14], [0,3,6,8,10,13,14,15]]
    for i,(root,lo,mid,high,top) in enumerate(HARMONY):
        b = i*8
        for section in range(2):
            j = 2*i+section
            pos = b+section*4
            cool = j in (7,15,16,17,30,31)
            level = .71 if cool else 1 + .15*(j>17)
            pattern = j%4
            for k in kicks[pattern] if not cool else [0,6]:
                perc.add(pos+k*.25,kick(k%4), .59*(1 if k==0 else .77)*level)
            for k in [0,6,12] if not cool else [0]:
                f = 83 if k==0 else [103,123,103,91][pattern]
                perc.add(pos+k*.25,drum(f,j%4),(.289 if k==0 else .199)*level, -.41 if k==6 else .21, rand.uniform(.004,.013))
            if j not in (7,15,16,31):
                for p in (-.61,.55):
                    perc.add(pos+2,drum(121,j%3),.193*level, p,rand.uniform(-.005,.022))
                plates.add(pos+2,snap(j%6),.177*level, .05, .012)
                plates.add(pos+2,snap((j+3)%6),.065*level,-.42,.031)
                if pattern==2:
                    plates.add(pos+3.75,snap(j%6),.061*level,.42)
            pattern_hats = (0,3,4,6,8,10,12,15) if not cool else (0,6,10)
            for k in pattern_hats:
                plates.add(pos+k*.25, clockwork(k,k in (6,10)), (.066 if k in (6,10) else .044)*level,
                           .41 * (-1)**(k//2), rand.uniform(.003,.013))
            if j in (3,11,19,23,27,29):
                for k,f in [(11,144),(12,144),(14,121),(15,103)]:
                    perc.add(pos+k*.25, drum(f,k%3), .13 if k%2 else .234, (k-12)/7,rand.uniform(-.01,.01))
            for k in [0,3,6,8,11,14] if not cool else [0,6,8]:
                note = root + (12 if k in (3,11) else 0)
                bass.add(pos+k*.25,motor(note, k%8==0),(.279 if k%8==0 else .193)*level)
            for k in celli[pattern] if not cool else (0,3,6,11):
                note = lo if k in (0,6,11) else mid if k in (3,8,14) else high
                accent = 1 if k in (0,6,8) else .7
                staccato.add(pos+k*.25,march(note,1,k%3-1), .156*accent*level,-.52,rand.uniform(-.016,.01))
                lower = root+12 if k in (0,6,8) else lo
                staccato.add(pos+k*.25,march(lower,0,k%3-1), .124*accent*level,.39,rand.uniform(.003,.024))
            if j in (0,4,8,12,16,18,20,24,28):
                perc.add(pos,abyss(3.7),.246)
                plates.add(pos, rise(2.82,True),.094,.48)
            if j in (3,7,11,15,17,23,27,31):
                plates.add(pos+1,rise(3*BEAT), .124,-.39)
        if i in (0,2,3,4,6,8,10,11,12,13,14,15):
            offset = 0 if i in (0,4,8,12,14) else 3
            duration = 3.44 if not offset else 2.57
            for k,n in enumerate((lo-12,mid-12,lo)):
                horns.add(b+offset,hornglow(n,duration),[.135,.084,.056][k],[-.2,.21,.36][k], k * .032)
        if i in (5,9,13):
            horns.add(b+5,hornglow(mid,1.62),.129,.3)
            horns.add(b+6.5,hornglow(high,1.03),.123,.19)
    log("Mixing action")
    perc.room(2.37,.161)
    plates.room(3.59,.39)
    staccato.room(2.5,.49)
    horns.room(4.2,.64)
    return perc.audio + plates.audio + bass.audio + staccato.audio + horns.audio


def cue(success):
    t = Track(7.5)
    chord = [50,57,62,66,69] if success else [45,52,58,61,64]
    notes = [(0,69),(.75,70),(1.5,69),(2.5,74),(3,78)] if success else [(0,65),(.75,64),(1.5,61),(3,57)]
    for i,(b,note) in enumerate(notes):
        t.add(b,felt(note,1),.36 if i<4 else .22,.25*(-1)**i)
        if success:
            t.add(b,crystal(note+12),.066)
    for i,note in enumerate(chord):
        t.add(0,strings(note,5.55),.154-i*.014)
        if i<3:
            t.add(.08*i,hornglow(note-12,3.1),.18-i*.04,.35*(-1)**i)
    t.add(0,glacial(26 if success else 33,5.18),.34)
    t.add(0,abyss(4),.41)
    if success:
        t.add(0,drum(83,1),.48)
        t.add(2.5,drum(103,2),.34)
        t.add(3,drum(83,0),.46)
        t.add(3,rise(2.7,True),.087)
        t.add(3,crash(3.7),.092,.34)
        t.add(3,signal_plate(86,3.1),.12,-.36)
        t.add(2.5,signal_plate(81,2.7),.065,.58)
    else:
        t.add(0,drum(91,0),.36)
        t.add(0,rise(2.4,True),.055)
        t.add(0,scrape(33,2.7),.077,.25)
    t.room(3.73,.5)
    t.audio *= envelope(time(7.5),.006,2.2)[:,None]
    return t.audio


def ridge():
    """The beacon motif. Leave space around it so the repeats sound distant."""
    air, chimes = Track(), Track()
    for section,(beat, sequence) in enumerate([
        (0, [69,70,69]),
        (16,[72,69,65]),
        (33.5,[69,74,76]),
        (50,[69,70,69]),
        (64,[62,65,69]),
        (88,[67,64,62]),
        (96,[69,70,69]),
        (112,[77,74,70]),
    ]):
        for k,n in enumerate(sequence):
            pos = beat + [0,.75,1.5][k]
            # Attack and delayed reflection on the opposite side of the valley.
            g = .028 if section not in (2,3,7) else .039
            place = (-1)**(section+k)*.64
            part = signal_plate(n+12,2.9)
            chimes.add(pos,part,g,place,.015)
            chimes.add(pos+1.5,part,g*.32,-place,.033)
    for i,(root,lo,mid,high,top) in enumerate(HARMONY):
        b=8*i
        if i in (1,2,5,6,8,10,11,13,15):
            air.add(b+1,wire(4.84, high+12),.041, -.46)
            air.add(b+2,wire(4.02, top+12),.029,.54)
        if i in (3,7,11,15):
            air.add(b+4,crash(2.55)[::-1], .017, -.66)
            air.add(b+8,crash(3.3),.021,.61)
        if i in (1,4,5,8,9,10,12,13):
            air.add(b-.5, signal_plate(top+12,2.7)[::-1],.017,.53)
    chimes.echo(.75,.34)
    chimes.room(4.1,.87)
    air.room(4.34,.6)
    return chimes.audio + air.audio


def urgency():
    rattle, rises = Track(), Track()
    for i,(root,lo,mid,high,top) in enumerate(HARMONY):
        b = i*8
        if i in (0,2,4,6,9,11,12,13,14):
            rises.add(b, scrape(root+12,3.13),.131,(-1)**i*.28)
        if i in (2,4,6,9,12,14):
            rises.add(b, crash(3.4),.071,-.65)
            rises.add(b, crash(2.9),.058,.65,.007)
        if i not in (1,3,5,7,8,15):
            # Short answer on uneven sixteenths under the long bow strokes.
            for sub in [1,4,7,9,12,17,20,23,25,28,30]:
                extra = 1.12 if i>9 else .76
                place = (-1)**sub * .65
                v = signal_plate([mid,lo,high][sub%3],1.3)[:11040].copy()
                v *= np.exp(-time(.23)*23)
                rattle.add(b+sub/4, v, .082*extra, place)
                rattle.add(b+sub/4, clockwork(sub%4,False),.033*extra,-place,.012)
        if i in (3,7,10,14):
            for k in range(6):
                rattle.add(b+6.5+k*.25,drum(145 if k%2 else 168,k%2),.032+.027*k,.34*(-1)**k)
    rattle.room(1.89,.33)
    rises.room(2.97,.47)
    return rattle.audio+rises.audio


def arrange(bottom, pad, theme, quiet, fight):
    # Reinforce the spatial detail at the sides and allow the bridge to recede.
    # Clear randomized sample variants so cached and full renders agree.
    drum.cache_clear()
    clockwork.cache_clear()
    rand.bit_generator.state = np.random.default_rng(618425).bit_generator.state
    layers = ridge()
    contour = np.interp(np.arange(len(bottom))/SR,
                        [0,9,19,24,31,38,40,48,57,63,70,78,80],
                        [.92,.82,1.02,1.07,1.01,.72,.71,.83,1.08,1.14,1.05,.81,.92]).astype('f')[:,None]
    ice = (bottom*.78+pad + quiet*.99)*contour + theme*.91 + layers
    contact = bottom*.47 + pad*.79 + theme*.71 + layers*.77 + fight + urgency()
    contact *= contour*.6+.4
    return ice,contact


def master(mix, target_db):
    # Two-sided conditioning for seamless IIR state at the loop seam. Bass
    # remains mono below the crossover to survive headphones and mono devices.
    n = SR
    x = np.concatenate([mix[-n:],mix])
    mid = (x[:,0]+x[:,1])*.5
    side = (x[:,0]-x[:,1])*.5
    mid = band(mid,26,17000)
    side = band(side,125,14500)
    # M/S tilt rather than a hard high shelf. Reserve the upper mids for calls.
    mid += band(mid,700,15600,1)*.42
    side += band(side,520,14800,1)*.55
    side *= 1.18
    out = np.column_stack([mid+side,mid-side])[n:].copy()
    del x,mid,side
    out *= 10**(target_db/20) / out.std()
    return .745 * np.tanh(out/.745)


def write(name,out):
    log('Master',name, 'rms', round(20*np.log10(out.std()),2), 'max', round(np.max(abs(out)),3))
    target = DIR/(name+'.ogg')
    temp = Path(__file__).with_name(name+'.partial')
    with sf.SoundFile(temp,'w',SR,channels=2,format='OGG',subtype='VORBIS',compression_level=.41) as track:
        for i in range(0,len(out),8192):
            track.write(out[i:i+8192])
    temp.replace(target)


if __name__ == '__main__':
    DIR.mkdir(exist_ok=True)
    if 'cues' not in sys.argv:
        cache = Path(__file__).with_name("mixes")
        if 'remix' in sys.argv:
            bottom,pad,theme,quiet,fight = [np.load(cache/(n+'.npy')) for n in ('bass','pad','theme','ice','contact')]
        else:
            bottom, pad, theme = bed()
            log("Mixing quiet")
            quiet = ice()
            log("Arranging action")
            fight = action()
            if 'cache' in sys.argv:
                cache.mkdir(exist_ok=True)
                for n,v in zip(('bass','pad','theme','ice','contact'),(bottom,pad,theme,quiet,fight)):
                    np.save(cache/(n+'.npy'),v)
        log('Finishing upper layers')
        ice_mix, contact_mix = arrange(bottom,pad,theme,quiet,fight)
        del bottom,pad,theme,quiet,fight
        # Use a common low-energy starting sample to minimize the small impulse
        # some resamplers introduce at the beginning and end of an audio file.
        ice_mix = master(ice_mix,-20.3)
        contact_mix = master(contact_mix,-17.9)
        window = 1440
        joints = np.hstack((ice_mix[-window:],contact_mix[-window:]))
        # Penalize both signal and slope. Taper a millisecond on each side of
        # the zero crossing to keep codec padding from producing a tick.
        candidates = np.sum(joints[1:]**2+np.diff(joints,axis=0)**2*3,axis=1)
        offset = window - int(np.argmin(candidates)) - 1
        taper = np.sin(np.linspace(0,pi/2,64))[:,None]**2
        for name,mix in [('ice',ice_mix),('contact',contact_mix)]:
            final = np.roll(mix,offset,axis=0)
            final[:64] *= taper
            final[-64:] *= taper[::-1]
            write(name,final)
        del ice_mix,contact_mix
    log("Cadences")
    drum.cache_clear()
    felt.cache_clear()
    rand.bit_generator.state = np.random.default_rng(68452).bit_generator.state
    write('victory',master(cue(True),-18.8))
    write('defeat',master(cue(False),-20.3))
    log("Complete")
