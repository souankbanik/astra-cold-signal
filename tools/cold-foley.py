"""Bake original Cold Signal one-shots. Python, NumPy, SciPy and FFmpeg only.
No sample packs, cloud services or runtime synthesis. Run from the project root.
"""
from pathlib import Path
from subprocess import run
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'sound'
SR = 44100
rng = np.random.default_rng(187604)
tau = np.pi * 2


def time(seconds):
    return np.arange(round(SR * seconds)) / SR


def amp(t, decay, onset=0, attack=.0006):
    u = np.maximum(0, t - onset)
    return (1 - np.exp(-u / attack)) * np.exp(-u / decay)


def ring(t, freq, decay, onset=0, attack=.0006, bend=0, glide=.009):
    u = np.maximum(0, t - onset)
    phase = freq*u + bend*glide*(1 - np.exp(-u/glide))
    return np.sin(tau * phase) * amp(t, decay, onset, attack)


def grit(t, lo, hi, decay, onset=0, attack=.0005):
    sos = signal.butter(3, [lo, hi], fs=SR, btype='bandpass', output='sos')
    raw = signal.sosfilt(sos, rng.normal(size=t.size))
    return raw / raw.std() * amp(t, decay, onset, attack)


def catch(t, at, freq):
    # A detent is a short high contact followed by a heavier case resonance.
    hit = .47 * grit(t, 1900, 9900, .006, at)
    for f, level, life in [(1, .8, .012), (3.23, .26, .018), (6.78, .16, .031)]:
        hit += level * ring(t, freq*f, life, at, .00028, freq*.145, .0012)
    return hit


def save(name, audio, room=0, drive=1):
    # Dark, asymmetric early reflections. Fade the last 15 ms to zero.
    audio = signal.sosfilt(signal.butter(2, 38, fs=SR, btype='highpass', output='sos'), audio)
    if room:
        dry = audio.copy()
        for sec, gain in [(.043, .17), (.106, .105), (.183, .056), (.274, .026)]:
            offset = round(SR * sec)
            audio[offset:] += room * gain * dry[:-offset]
    audio = np.tanh(drive * audio)
    audio[-661:] *= np.linspace(1, 0, 661)
    raw = (audio * .86 / np.max(np.abs(audio))).astype('<f4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
         '-ac', '1', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '5',
         str(ROOT / (name + '.ogg'))], input=raw.tobytes(), check=True)


# Each mechanism has its own bolt travel, gas discharge and resonant cavity.
for name, base, life, delay, edge in [('carbine', 87, .062, .065, 1),
                                      ('vector', 120, .039, .044, 1.14),
                                      ('lance', 62, .119, .13, .79),
                                      ('hammer', 106, .05, .086, 1.25)]:
    t = time(.38 + 4*life)
    punch = 1.4*ring(t, base, life, .001, .0015, 235, .012)
    gas = .82*grit(t, 112, 630*edge, life*.73, .002)
    crack = .61*grit(t, 950, 8400*edge, .009*edge) + .33*grit(t, 530, 2800, .023)
    bolt = .34*catch(t, delay, base*5) + .22*catch(t, delay+.016, base*7)
    tail = .19*grit(t, 165, 1250, life*1.65, .03, .02)
    if name == 'lance':
        tail += .38*ring(t, 575, .135, .004, .003, 2150, .037)
        tail += .21*ring(t, 213, .244, .012, .019, 615, .12)
    if name == 'vector':
        bolt += .29*ring(t, 1270, .046, .002, .0005, 920, .02)
    if name == 'hammer':
        crack += .54*grit(t, 810, 3920, .025, .003)
    save(name, punch + gas + crack + bolt + tail, .77 if name=='lance' else .39, 1.17)

t = time(.17)
save('tag', .73*catch(t, 0, 805) + .44*catch(t, .014, 636) + .39*grit(t, 230, 620, .02))
save('crit', catch(t, 0, 1380) + .68*catch(t, .018, 1809) + .63*ring(t, 3520, .053, .009)
     + .32*grit(t, 164, 935, .033))
t = time(.79)
chord = np.zeros_like(t)
for at, hz, vol in [(0, 587.33, .85), (.054, 880, .61), (.097, 1174.66, .42)]:
    chord += vol*(ring(t, hz, .138, at, .004, 24) + .17*ring(t, hz*2.01, .081, at, .003))
save('resolve', chord + .36*catch(t, 0, 283), .72)
t = time(.335)
save('eject', catch(t, 0, 510) + .55*catch(t, .042, 327)
     + .23*grit(t, 420, 4400, .073, .031, .022) + .35*ring(t, 139, .04, .063, .002, 193, .04))
save('seat', .36*grit(t, 550, 3770, .046) + catch(t, .043, 283)
     + .97*ring(t, 105, .063, .048, .001, 77) + .58*catch(t, .069, 565))
save('rack', .76*catch(t, 0, 522) + .23*grit(t, 1300, 6200, .06, .014)
     + catch(t, .085, 346) + .41*catch(t, .099, 788))
save('unholster', .47*grit(t, 320, 2530, .068, .004, .018) + .74*catch(t, .085, 387)
     + .5*ring(t, 920, .046, .073, .002, -450, .03))
save('swing', .6*grit(t, 63, 336, .055, 0, .05) + .22*grit(t, 540, 1480, .069, .027, .058)
     + .38*ring(t, 83, .087, 0, .052, 257, .032))
save('strike', 1.47*ring(t, 71, .064, .001, .001, 328, .013)
     + .64*grit(t, 170, 930, .037) + .61*catch(t, .013, 336), .54)
# Granular compression of small snow crystals under a boot.
for i in range(3):
    t = time(.29)
    crunch = .34*grit(t, 360, 2300, .051, .014, .012)
    for onset in np.sort(rng.uniform(0, .154, 42)):
        crunch += rng.uniform(.04, .28)*grit(t, 1900, 8800, rng.uniform(.0012, .008), onset)
    save('tread'+str(i), crunch)

t = time(1.75)
scan = .43*ring(t, 1730, .38, .01, .14, -1540, .18)
scan += .49*ring(t, 165, .51, .237, .03, 1640, .29)
scan += .66*ring(t, 1190, .34, .235, .002) + .36*ring(t, 2380, .21, .236)
scan += .18*grit(t, 1390, 5300, .25, .15, .07)
save('sonar', scan, .71)
t = time(2.64)
alarm = .12*grit(t, 790, 3600, .066) + .1*grit(t, 1070, 2910, .105, 1.92)
for at in [.046, .945]:
    for harmonic, level in [(1, .63), (2, .26), (3, .094)]:
        alarm += level*ring(t, 523*harmonic, .39, at, .073, -209*harmonic, .132)
        alarm += level*.79*ring(t, 392*harmonic, .31, at+.43, .055, 121*harmonic, .107)
save('siren', alarm + .17*grit(t, 69, 322, .61, .082, .15), 1.2)
t = time(1.44)
signal_lock = .32*grit(t, 227, 539, .27, .02, .108)
for i, hz in enumerate([293.66, 440, 587.33, 880]):
    signal_lock += .76*ring(t, hz, .28, .087*i, .009, -62, .016)
save('uplink', signal_lock, 1)

# Restore the selected ElevenLabs takes after baking the original set.
import runpy
runpy.run_path(str(Path(__file__).with_name("field-mix.py")))
runpy.run_path(str(Path(__file__).with_name("gunshots.py")))
