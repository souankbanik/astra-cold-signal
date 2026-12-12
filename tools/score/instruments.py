"""Original sample-free sound palette for ASTRA. Time is in seconds here."""
from functools import lru_cache
from math import pi

import numpy as np
from scipy import signal as dsp


SR = 48000
TAU = 2 * pi
rand = np.random.default_rng(754790)


def time(duration):
    return np.arange(round(duration * SR), dtype='f') / float(SR)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def bend(note, t, detune=0):
    return TAU * hz(note + detune / 100) * t


def band(sig, lo, hi, order=2):
    kind = 'bandpass' if lo and hi else 'lowpass' if hi else 'highpass'
    freq = (lo, hi) if lo and hi else (hi or lo)
    sos = dsp.butter(order, freq, btype=kind, output='sos', fs=SR)
    return dsp.sosfilt(sos, sig).astype('f')


def noise(t, lo, hi, order=2):
    g = band(rand.standard_normal(len(t), dtype='f'), lo, hi, order)
    return g / (g.std() + 1e-7)


def envelope(t, attack, release):
    on = np.minimum(1, t / attack)
    off = np.minimum(1, (t[-1] - t) / release)
    return on * on * (3 - 2 * on) * off * off * (3 - 2 * off)


def phase(angle):
    return rand.random() * TAU + angle


def pan(sig, pos):
    angle = pi * (1 + pos) / 4
    return np.column_stack((sig * np.float32(np.cos(angle)), sig * np.float32(np.sin(angle))))


def resonator(t, fundamental, partial, fall, strength):
    return np.sin(fundamental * partial) * np.exp(-t / fall) * strength


def strings(note, length, dark=False):
    """Slowly wandering independent bow strokes with a shared wooden body."""
    t = time(length)
    result = np.zeros((len(t), 2), dtype='f')
    f = hz(note)
    for k, (cent, place) in enumerate([(-9, -.79), (7, .79), (-3, .24), (2, -.24)]):
        base = phase(bend(note, t, cent))
        # Delayed vibrato plus a slower, unstressed detune.
        vib = np.sin(phase(t * TAU * rand.uniform(4.6, 5.8))) * (1 - np.exp(-t * 2))
        base += f * (.00064 * vib + .0027 * np.sin(phase(t * rand.uniform(1.4, 2.7))))
        v = np.zeros_like(t)
        for partial in range(1, 10 if dark else 14):
            freq = f * partial
            body = .7 + .41 * np.exp(-((freq - 420) / 220)**2) + .45 * np.exp(-((freq - 1810) / 540)**2)
            body *= np.exp(-(freq / (1280 if dark else 3370))**1.6) * rand.uniform(.74, 1.26)
            v += np.sin(phase(base * partial)) * np.float32(body / partial**1.06)
        breath = .76 + .24 * np.sin(phase(t * rand.uniform(1.6, 3.6)))
        v = (v + noise(t, 650, 3800) * (.012 if dark else .027)) * breath
        result += pan(v * envelope(t, rand.uniform(.65, 1.38), rand.uniform(.75, 1.52)), place) * .55
    return result


@lru_cache(maxsize=40)
def felt(note, strike):
    """Felted strings, their sympathetic overtones and the impact of the key."""
    f = hz(note)
    t = time(3.85)
    c = bend(note, t)
    sound = np.zeros_like(t)
    for k, p in enumerate([1, .47, .29, .04, .12, .081, .06, .022, .016, .019, .008, .012], 1):
        partial = k * (1 + .000077 * k * k)
        detune = .00065 + strike * .000031
        vib = .68 * np.sin(c * partial) + .32 * np.sin(c * partial * (1 + detune))
        fall = (.55 + 240 / f) / k**.82
        sound += vib * p * np.exp(-t / fall)
    sound += .07 * noise(t, 460, 1200) * np.exp(-t / .017)
    sound += .23 * noise(t, 130, 390) * np.exp(-t / .025)
    sound += resonator(t, c, 2.393, 1.61, .027)
    sound += resonator(t, c, 4.965, .89, .018)
    return sound * envelope(t, .0045, .51)


@lru_cache(maxsize=40)
def crystal(note):
    t = time(3.2)
    angle = bend(note, t)
    sound = np.zeros_like(t)
    for p, vol, decay in [(1,.8,1.15), (1.002,.38,.79), (2.005,.15,.75), (2.76,.086,.57),
                          (4.06,.065,.35), (6.6,.042,.27), (8.39,.033,.19)]:
        sound += resonator(t, angle, p, decay, vol)
    return sound * envelope(t, .014, .7)


def hornglow(note, length):
    t = time(length)
    sound = np.zeros_like(t)
    base = bend(note, t) + .85 * np.exp(-t * 25) + .11 * np.sin(26 * t)
    # An opening harmonic stack, mellow then full, tapering back into the tail.
    breath = np.sin(t / t[-1] * np.float32(pi)) ** 2
    for k, p in enumerate([.67,.75,.57,.36,.31,.108,.07,.035,.021,.014,.008,.004], 1):
        gain = (.95 - k * .067) + (k * .12) * breath
        sound += np.sin(k * base + phase(0)) * p * gain
    sound += noise(t, 600, 2200) * .021
    return sound * (.56 + .44 * breath) * envelope(t, min(length * .22, .48), length * .36)


def glacial(note, length):
    t = time(length)
    base = bend(note, t) + .03 * np.sin(2.71 * t)
    motion = .6 + .4 * np.sin(phase(1.51 * t))
    v = np.sin(base) + .31 * np.sin(2 * base) + .055 * np.sin(base * 3.002)
    v += (np.sin(base * 4.01) + .5 * np.sin(base * 6.0)) * motion * .058
    return v * (.8 + .2 * motion) * envelope(t, .32, .61)


@lru_cache(maxsize=60)
def march(note, bright, alt):
    """A short, rasping spiccato stroke with a delayed second section."""
    t = time(.479)
    c = bend(note, t, alt * 2) + .12 * np.sin(39 * t) + .145 * np.exp(-54 * t)
    out = np.zeros_like(t)
    for k in range(1, 16):
        bite = np.exp(-t * (5 + k * .84))
        f = k * hz(note)
        w = (1 + 1.6 * np.exp(-((f - 1210) / 410)**2)) / k**.89
        w *= np.exp(-(f / (1370 + 350 * bright))**1.8)
        out += w * bite * (np.sin(phase(c*k)) + .51 * np.sin(phase(c*k*1.005)))
    out += noise(t, 440, 4800) * .135 * np.exp(-23*t)
    return envelope(t, .017, .17) * out


@lru_cache(maxsize=25)
def motor(note, long=False):
    t = time(.64 if long else .4)
    c = bend(note, t) + .58 * np.exp(-t * 62)
    excitation = .27 + .7 * np.exp(-t * 16)
    saw = np.sin(c) + .37 * np.sin(2 * c) + np.sin(3 * c) * .21
    saw += excitation * (.17 * np.sin(c * 4) + .26 * np.sin(c * 5) + .19 * np.sin(c * 7))
    return np.tanh(1.06*saw) * np.exp(-t * (4 if long else 7.1)) * envelope(t, .003, .071)


@lru_cache(maxsize=12)
def kick(index):
    t = time(.915)
    # Low tuned membrane, falling click and a soft shell rattle.
    angle = TAU * (48 * t + 1.19*(1-np.exp(-t*39)) + 1.15*(1-np.exp(-t*116)))
    body = np.sin(angle) * np.exp(-t*6.9)
    body += .26 * np.sin(2.003*angle) * np.exp(-t*12)
    body += .105 * noise(t, 1100, 4200) * np.exp(-t*177)
    body += .13 * noise(t, 180, 500) * np.exp(-t*27)
    return np.tanh(body*1.8)*envelope(t,.0009,.11)


@lru_cache(maxsize=40)
def drum(pitch, index):
    t = time(1.59)
    angle = TAU * pitch * t + 1.74 * (1-np.exp(-t*33))
    strike = np.zeros_like(t)
    for partial,amp in [(1,.83),(1.57,.367),(2.13,.21),(2.6,.28),(3.57,.102),(5.17,.058),(7.71,.044)]:
        c = partial + index * .002
        strike += resonator(t, angle, c, .38 / partial**.62, amp)
    strike += .225 * noise(t, 129, 1250) * np.exp(-t*16)
    strike += .29 * noise(t, 640, 6900) * np.exp(-t*80)
    return np.tanh(1.53 * strike)*envelope(t,.001,.24)


@lru_cache(maxsize=12)
def snap(index):
    t = time(.57)
    c = TAU * (171*t+ .66*(1-np.exp(-t*53)))
    body = .83 * resonator(t, c, 1, .059, 1) + .58 * resonator(t, c, 1.73, .053, .6)
    body += (noise(t, 500, 4000)*.45 + noise(t, 1800, 7200)*.31) * np.exp(-t*14)
    return np.tanh(body) * envelope(t, .0013, .11)


@lru_cache(maxsize=32)
def clockwork(index, open_):
    t = time(.35)
    fall = .056 if open_ else .017
    metallic = noise(t, 4600, 11200)
    metallic += .36 * np.sin(3278 * t) * np.sin(18433 * t)
    metallic += .22 * np.sin(4420 * t) * np.sin(22781 * t)
    return metallic * np.exp(-t / fall) * envelope(t,.001,.06)


def rise(length, reverse=False):
    t = time(length)
    ratio = t/t[-1]
    sound = noise(t, 210, 740) + .49*noise(t, 880, 3150)*ratio
    sound += .23*noise(t, 4800, 11700)*ratio**3
    out = sound * ratio**2.2 * envelope(t,.2,.06)
    return out[::-1] if reverse else out


def abyss(length):
    t = time(length)
    c = TAU*(31*t+1.62*(1-np.exp(-t*9)))
    v = (np.sin(c) + .42*np.sin(2*c) + .23*np.sin(c*3.014))*np.exp(-t*.98)
    v += noise(t, 73, 318) * .43 * np.exp(-t*2)
    return np.tanh(v*1.24) * envelope(t,.003,.56)


def signal_plate(note, duration):
    """A narrow brushed metal tongue, flexing in two axes on a resonant frame."""
    t = time(duration)
    c = bend(note, t)
    out = np.zeros_like(t)
    for k, amp, tail in [(1,.74,1.21), (1.003,.39,.86), (2.008,.25,.79),
                         (2.987,.19,.42), (4.055,.21,.36), (6.511,.094,.18),
                         (8.705,.063,.16), (11.413,.048,.063)]:
        v = phase(k*c + .24*np.sin(t*28))
        out += np.sin(v) * amp * np.exp(-t/tail)
    out += noise(t, 3100, 9600)*.25*np.exp(-t/.008)
    return out*envelope(t, .0026, .47)


def wire(duration, note):
    """Swelling, high violin-like tone with an easing pitch drift."""
    t = time(duration)
    trem = np.sin(phase(t*31))*.18 * (1-np.exp(-t*5))
    c = bend(note,t) + trem + .25*np.sin(phase(t*1.5))
    out = np.zeros_like(t)
    for n in range(1,10):
        p = n * (1+.000025*n*n)
        v = (np.sin(phase(c*p)) + .71*np.sin(phase(c*p*1.004)) + .6*np.sin(phase(c*p*.996)))
        out += v * np.float32(np.exp(-((hz(note)*n)/4040)**1.5)/n**.88)
    out += .063*noise(t,1450,6200)
    return out * envelope(t, duration*.58, duration*.39)


def crash(duration):
    """Soft felt mallet on a thin metal sheet."""
    t = time(duration)
    clang = noise(t,2800,13400)*np.exp(-6.2*t/duration)
    clang += noise(t,1050,8700)*np.exp(-4.2*t/duration)*.57
    for freq in (2190,3560,4870,7440,8890):
        clang += noise(t,freq*.98,freq*1.02) * np.exp(-5*t/duration)*.11
    clang *= .84 + .16*np.sin(29*t)
    return clang*envelope(t,.008,.47)


def scrape(note, length):
    """A corroded upper layer for occasional low-octave crescendos."""
    t = time(length)
    c = bend(note,t)
    brightness = np.sin(pi*t/t[-1])**2
    chord = np.zeros_like(t)
    for n in range(2,13):
        p = n**-.74
        wave = np.sin(phase(n*c))+np.sin(phase(n*c*1.007))
        chord += wave * p * (.24 + brightness)
    mech = noise(t,385,2230)*(.03+.06*brightness)
    return np.tanh(chord + mech) * envelope(t,.11,.38)
