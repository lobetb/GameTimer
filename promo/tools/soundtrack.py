"""
Builds the promo soundtrack: an original synthesized score, sound effects synced to the animation,
and the voiceover, mixed with sidechain ducking.

Usage: python soundtrack.py <voiceover_dir> <out.wav>
The voiceover dir holds l1.wav … l8.wav (see voiceover.py).
"""
import sys
import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
DUR = 39.0
N = int(SR * DUR)
rng = np.random.default_rng(42)

BPM = 120
BEAT = 60 / BPM          # 0.5 s
GRID0 = 0.5              # first downbeat; bars every 2 s: 0.5, 2.5, 4.5, …

# Voiceover start times (seconds), matching the animation timeline.
VO_STARTS = [0.6, 4.75, 8.7, 15.25, 21.15, 24.75, 30.7, 34.0]


# ---------------------------------------------------------------- helpers
def t_axis(n):
    return np.arange(n) / SR


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def place(buf, x, at, gain=1.0):
    """Adds mono or stereo x into stereo buf at time `at`."""
    i = int(round(at * SR))
    if i >= len(buf):
        return
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    j = min(len(buf), i + len(x))
    if i < 0:
        x = x[-i:]
        i = 0
        j = min(len(buf), len(x))
    buf[i:j] += x[: j - i] * gain


def pan(x, p):
    """p in [-1, 1]; equal-power."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


def lp(x, fc, order=2):
    b, a = signal.butter(order, min(fc, SR / 2 - 100) / (SR / 2), 'low')
    return signal.lfilter(b, a, x, axis=0)


def hp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), 'high')
    return signal.lfilter(b, a, x, axis=0)


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band')
    return signal.lfilter(b, a, x, axis=0)


def env_adsr(n, a=0.005, d=0.1, s=0.7, r=0.2, hold=None):
    t = t_axis(n)
    hold = (n / SR - r) if hold is None else hold
    e = np.where(t < a, t / max(a, 1e-6), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6)))
    rel = np.clip((t - hold) / max(r, 1e-6), 0, 1)
    return e * (1 - rel)


def make_ir(seconds=2.2, decay=2.6, predelay=0.015, bright=6000):
    n = int(seconds * SR)
    t = t_axis(n)
    ir = np.zeros((n, 2))
    for ch in range(2):
        noise = rng.standard_normal(n)
        noise = lp(noise, bright, 1)
        ir[:, ch] = noise * np.exp(-t * decay)
    pd = int(predelay * SR)
    ir = np.vstack([np.zeros((pd, 2)), ir])
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


IR_HALL = make_ir(2.4, 2.4, 0.02, 5000)
IR_ROOM = make_ir(0.6, 9.0, 0.005, 7000)


def reverb(x, ir, wet):
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], axis=1)
    return x * (1 - wet) + y * wet


def delay(x, seconds, fb=0.35, wet=0.3, pingpong=True):
    d = int(seconds * SR)
    y = np.zeros_like(x)
    tap = x.copy()
    g = wet
    for k in range(6):
        tap = np.roll(tap, d, axis=0)
        tap[:d] = 0
        if pingpong and x.ndim == 2:
            tap = tap[:, ::-1]
        y += tap * g
        g *= fb
    return x + y


# ---------------------------------------------------------------- instruments
def kick(vel=1.0):
    n = int(0.45 * SR)
    t = t_axis(n)
    f = 52 + 120 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 11)
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t * 300) * 0.25
    return np.tanh((body + click) * 1.6) * 0.9 * vel


def clap(vel=1.0):
    n = int(0.35 * SR)
    t = t_axis(n)
    noise = bp(rng.standard_normal(n), 900, 4200)
    e = np.zeros(n)
    for k, off in enumerate([0, 0.011, 0.022]):
        i = int(off * SR)
        e[i:] += np.exp(-(t[: n - i]) * (60 if k < 2 else 16))
    return reverb(noise * e * 0.55 * vel, IR_ROOM, 0.25)


def hat(vel=1.0, open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    t = t_axis(n)
    x = hp(rng.standard_normal(n), 7500, 3) * np.exp(-t * (14 if open_ else 70))
    return x * 0.28 * vel


def shaker(vel=1.0):
    n = int(0.08 * SR)
    t = t_axis(n)
    e = np.sin(np.pi * np.clip(t / 0.07, 0, 1)) ** 2
    return bp(rng.standard_normal(n), 5000, 11000) * e * 0.12 * vel


def epiano(note, dur, vel=1.0):
    """FM electric piano."""
    n = int((dur + 1.2) * SR)
    t = t_axis(n)
    f = midi(note)
    idx = 1.6 * np.exp(-t * 5) + 0.2
    mod = np.sin(2 * np.pi * f * t) * idx
    car = np.sin(2 * np.pi * f * t + mod) + 0.25 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 3)
    e = np.exp(-t * 1.6) * np.clip(1 - (t - dur) / 0.4, 0, 1) * np.clip(t / 0.004, 0, 1)
    return car * e * 0.22 * vel


def saw(f, t, detune_cents=0):
    ff = f * 2 ** (detune_cents / 1200)
    return 2 * ((ff * t + rng.random()) % 1.0) - 1


def pad(notes, dur, vel=1.0, bright=1800):
    n = int((dur + 1.0) * SR)
    t = t_axis(n)
    x = np.zeros((n, 2))
    for k, note in enumerate(notes):
        f = midi(note)
        for d, p in [(-8, -0.6), (0, 0.0), (8, 0.6)]:
            x += pan(saw(f, t, d), p) * 0.33
    x = lp(x, bright, 2)
    e = env_adsr(n, a=0.35, d=0.6, s=0.85, r=0.8, hold=dur)
    return x * e[:, None] * 0.07 * vel


def pluck(note, vel=1.0, length=0.35):
    n = int(length * SR)
    t = t_axis(n)
    f = midi(note)
    x = 0.6 * saw(f, t) + 0.4 * np.sign(np.sin(2 * np.pi * f * t)) * 0.5
    cutoff = 600 + 5000 * np.exp(-t * 18)
    # time-varying lowpass approximated by blocks
    y = np.zeros(n)
    blk = 256
    zi = None
    for i in range(0, n, blk):
        fc = cutoff[i]
        b, a = signal.butter(2, fc / (SR / 2), 'low')
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        y[i : i + blk], zi = signal.lfilter(b, a, x[i : i + blk], zi=zi)
    return y * np.exp(-t * 9) * np.clip(t / 0.002, 0, 1) * 0.22 * vel


def bass(note, dur, vel=1.0):
    n = int((dur + 0.05) * SR)
    t = t_axis(n)
    f = midi(note)
    x = np.sin(2 * np.pi * f * t) + 0.35 * lp(saw(f, t), 500, 2)
    e = np.clip(t / 0.004, 0, 1) * np.exp(-t * 2.2) * np.clip((dur - t) / 0.03, 0, 1)
    return np.tanh(x * 1.4) * e * 0.32 * vel


def bell(note, vel=1.0, length=1.6):
    n = int(length * SR)
    t = t_axis(n)
    f = midi(note)
    x = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4)
         + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 7))
    return x * np.exp(-t * 3.2) * np.clip(t / 0.002, 0, 1) * 0.18 * vel


# ---------------------------------------------------------------- sfx
def sfx_tick(pitch=1.0, vel=1.0):
    n = int(0.05 * SR)
    t = t_axis(n)
    x = np.sin(2 * np.pi * 2400 * pitch * t) * np.exp(-t * 160) + bp(rng.standard_normal(n), 3000, 9000) * np.exp(-t * 300) * 0.5
    return x * 0.35 * vel


def sfx_tock(vel=1.0):
    return sfx_tick(0.62, vel * 0.9)


def sfx_pop(pitch=1.0, vel=1.0):
    n = int(0.18 * SR)
    t = t_axis(n)
    f = 380 * pitch * (1 + 1.2 * np.exp(-t * 40))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 26) * np.clip(t / 0.001, 0, 1) * 0.5 * vel


def sfx_tap(vel=1.0):
    n = int(0.12 * SR)
    t = t_axis(n)
    thump = np.sin(2 * np.pi * (180 + 300 * np.exp(-t * 60)) * t) * np.exp(-t * 45)
    click = bp(rng.standard_normal(n), 2000, 7000) * np.exp(-t * 400) * 0.6
    return (thump * 0.6 + click) * 0.55 * vel


def sfx_whoosh(length=0.7, up=True, vel=1.0):
    n = int(length * SR)
    t = t_axis(n)
    noise = rng.standard_normal(n)
    y = np.zeros(n)
    blk = 256
    zi = None
    for i in range(0, n, blk):
        k = i / n
        fc = 300 + 5000 * (k if up else 1 - k) ** 1.5
        b, a = signal.butter(2, [max(80, fc * 0.5) / (SR / 2), min(fc * 1.6, SR / 2 - 200) / (SR / 2)], 'band')
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        y[i : i + blk], zi = signal.lfilter(b, a, noise[i : i + blk], zi=zi)
    e = np.sin(np.pi * np.clip(t / length, 0, 1)) ** 2
    st = np.stack([y * e, np.roll(y, 300) * e], axis=1)
    return st * 0.45 * vel


def sfx_swish(vel=1.0):
    return sfx_whoosh(0.35, True, vel * 0.8)


def sfx_impact(vel=1.0):
    n = int(2.5 * SR)
    t = t_axis(n)
    sub = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 12)) * t) * np.exp(-t * 2.2)
    crash = hp(rng.standard_normal(n), 2500) * np.exp(-t * 2.8) * 0.25
    body = bp(rng.standard_normal(n), 120, 900) * np.exp(-t * 10) * 0.4
    x = sub * 0.9 + body
    st = reverb(x, IR_HALL, 0.3)
    st += reverb(crash, IR_HALL, 0.5) * 0.8
    return st * 0.7 * vel


def sfx_riser(length=1.2, vel=1.0):
    n = int(length * SR)
    t = t_axis(n)
    k = t / length
    noise = rng.standard_normal(n)
    y = np.zeros(n)
    blk = 256
    zi = None
    for i in range(0, n, blk):
        fc = 400 + 7000 * (i / n) ** 2
        b, a = signal.butter(2, [fc * 0.6 / (SR / 2), min(fc * 1.4, SR / 2 - 200) / (SR / 2)], 'band')
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        y[i : i + blk], zi = signal.lfilter(b, a, noise[i : i + blk], zi=zi)
    f = 200 + 800 * k ** 2
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15
    x = (y * 0.6 + tone) * k ** 2
    return reverb(x, IR_HALL, 0.3) * 0.6 * vel


def sfx_alarm(vel=1.0):
    out = np.zeros(int(1.0 * SR))
    for k in range(3):
        n = int(0.16 * SR)
        t = t_axis(n)
        f = 1760
        x = (np.sign(np.sin(2 * np.pi * f * t)) * 0.3 + np.sin(2 * np.pi * f * t)) * np.clip(np.minimum(t / 0.004, (0.16 - t) / 0.01), 0, 1)
        i = int(k * 0.22 * SR)
        out[i : i + n] += lp(x, 6000, 2)
    return reverb(out * 0.22 * vel, IR_ROOM, 0.2)


def sfx_ding(note=88, vel=1.0):
    return reverb(bell(note, vel, 2.0), IR_HALL, 0.35)


def sfx_shimmer(length=1.2, vel=1.0):
    out = np.zeros((int((length + 2) * SR), 2))
    notes = [84, 88, 91, 96, 100, 103]
    for i in range(14):
        nt = notes[i % len(notes)] + (12 if i > 8 else 0)
        b = bell(nt, 0.35, 1.0)
        place(out, pan(b, np.sin(i * 1.7) * 0.7), i * length / 14)
    return reverb(out, IR_HALL, 0.45) * vel


def sfx_thud(vel=1.0):
    n = int(0.3 * SR)
    t = t_axis(n)
    x = np.sin(2 * np.pi * (90 + 80 * np.exp(-t * 40)) * t) * np.exp(-t * 18) + lp(rng.standard_normal(n), 800) * np.exp(-t * 40) * 0.5
    return x * 0.6 * vel


# ---------------------------------------------------------------- score
def chord(name):
    return {
        'C': [48, [60, 64, 67, 71]], 'G': [43, [59, 62, 67, 69]], 'Am': [45, [60, 64, 67, 69]],
        'F': [41, [60, 65, 69, 72]], 'Am7': [45, [57, 60, 64, 67]], 'Fmaj7': [41, [53, 57, 60, 64]],
        'Gsus': [43, [60, 62, 67]], 'Csus': [48, [60, 62, 67, 72]],
    }[name]


def build_music():
    drums = np.zeros((N, 2))
    harm = np.zeros((N, 2))
    bassb = np.zeros((N, 2))
    plk = np.zeros((N, 2))
    pump_env = np.ones(N)

    def bar_time(b):
        return GRID0 + b * 4 * BEAT

    def pump(bt):
        i = int(bt * SR)
        duck = 1 - 0.55 * np.exp(-t_axis(int(0.4 * SR)) * 9)
        m = max(0, min(len(duck), N - i))
        pump_env[i : i + m] = np.minimum(pump_env[i : i + m], duck[:m])

    # Bars (2 s each) from 0.5 s. Bar index b → time 0.5 + 2b.
    # Intro (bars -1..1): soft e-piano Am7 → Fmaj7 over a ticking clock.
    for at, nm in [(0.0, 'Am7'), (2.5, 'Fmaj7')]:
        root, notes = chord(nm)
        for k, nt in enumerate(notes):
            place(harm, pan(epiano(nt, 2.0, 0.8), (k - 1.5) * 0.3), at + 0.02 * k)
        place(harm, pan(epiano(root + 12, 2.2, 0.6), 0), at)
    # Pad swell under the intro and the riser into the drop.
    place(harm, pad(chord('Am7')[1], 4.2, 0.6, 1200), 0.0)

    prog_main = ['C', 'G', 'Am', 'F']
    sections = []  # (start_bar, end_bar_exclusive, energy)
    # Bars: 2 → 4.5 s, 4 → 8.5, 5 → 10.5, 7 → 14.5, 12 → 24.5, 14 → 28.5, 16 → 32.5, 18 → 36.5
    sections.append((2, 4, 'full'))     # 4.5 – 8.5 logo
    sections.append((4, 6, 'light'))    # 8.5 – 12.5 explain
    sections.append((6, 12, 'full'))    # 12.5 – 24.5
    sections.append((12, 14, 'break'))  # 24.5 – 28.5 countdown
    sections.append((14, 16, 'full'))   # 28.5 – 32.5
    for (b0, b1, energy) in sections:
        for b in range(b0, b1):
            t0 = bar_time(b)
            nm = prog_main[(b - 2) % 4]
            if energy == 'break':
                nm = ['Am', 'F'][(b - 12) % 2]
            root, notes = chord(nm)
            # Pad
            place(harm, pad(notes, 2.0, 0.9 if energy != 'light' else 0.7, 2200 if energy == 'full' else 1500), t0)
            if energy == 'break':
                continue
            # Bass: 8th notes, octave pops on offbeats
            for k in range(8):
                nt = root + (12 if k % 2 == 1 and energy == 'full' else 0)
                v = 1.0 if k % 2 == 0 else 0.75
                if energy == 'outro' and k > 3:
                    break
                place(bassb, bass(nt, BEAT / 2 * 0.95, v), t0 + k * BEAT / 2)
            # Pluck arpeggio (16ths in full, 8ths otherwise)
            arp = notes + [n + 12 for n in notes]
            step = BEAT / 4 if energy == 'full' else BEAT / 2
            count = int(4 * BEAT / step)
            pattern = [0, 2, 4, 6, 1, 3, 5, 7, 2, 4, 6, 7, 5, 3, 1, 4]
            for k in range(count):
                nt = arp[pattern[k % len(pattern)] % len(arp)] + 12
                place(plk, pan(pluck(nt, 0.9 if k % 4 == 0 else 0.6), np.sin(k * 0.9) * 0.5), t0 + k * step)
            # Drums
            for k in range(4):
                bt = t0 + k * BEAT
                if energy in ('full', 'light', 'build') or (energy == 'outro' and k == 0):
                    place(drums, kick(1.0 if k == 0 else 0.9), bt)
                    pump(bt)
                if energy in ('full', 'build') and k in (1, 3):
                    place(drums, clap(0.9), bt)
                if energy != 'outro':
                    place(drums, pan(hat(0.8), 0.25), bt + BEAT / 2)
                if energy == 'full':
                    for s16 in range(4):
                        place(drums, pan(shaker(0.9 if s16 % 2 else 0.5), -0.3), bt + s16 * BEAT / 4)

    # 32.5 – 33.5: G with drums, building into the end hit.
    root, notes = chord('G')
    place(harm, pad(notes, 1.0, 1.0, 2600), 32.5)
    for k in range(4):
        place(bassb, bass(root + (12 if k % 2 else 0), BEAT / 2 * 0.95), 32.5 + k * BEAT / 2)
    for k in range(2):
        place(drums, kick(1.0), 32.5 + k * BEAT); pump(32.5 + k * BEAT)
    place(drums, clap(0.9), 33.0)
    # 33.5 – 36.5 outro: C (hit) → F → G → C on "It's your turn".
    for at, nm, ln in [(34.5, 'F', 1.0), (35.5, 'G', 1.0)]:
        root, notes = chord(nm)
        place(harm, pad(notes, ln, 0.8, 2000), at)
        place(bassb, bass(root, ln * 0.9, 0.8), at)
        for k in range(4):
            nt = (notes + [n + 12 for n in notes])[[0, 2, 4, 6][k] % 8] + 12
            place(plk, pan(pluck(nt, 0.6), (k - 1.5) * 0.3), at + k * BEAT / 2)
        place(drums, kick(0.75), at); pump(at)
        place(drums, pan(hat(0.6), 0.25), at + BEAT / 2)
        place(drums, clap(0.5), at + BEAT)
    # Snare-ish roll into the end hit (33.0 → 33.5).
    for k in range(8):
        at = 33.0 + k * 0.0625
        place(drums, clap(0.25 + 0.6 * k / 8), at)
    # Final chords: big C at 33.5, then the "It's your turn" stab at 36.5.
    root, notes = chord('C')
    place(harm, pad(notes + [74, 76], 2.8, 1.3, 3000), 33.5)
    place(bassb, bass(36, 1.0, 1.1), 33.5)
    for k, nt in enumerate(notes + [76, 79]):
        place(harm, pan(epiano(nt, 2.8, 0.7), (k - 2.5) * 0.25), 33.5 + 0.015 * k)
    root, notes = chord('Csus')
    for k, nt in enumerate([60, 64, 67, 72, 76, 79, 84]):
        place(harm, pan(epiano(nt, 2.4, 0.9), (k - 3) * 0.25), 36.5 + 0.02 * k)
    place(harm, pad([60, 64, 67, 72, 76], 2.6, 1.2, 2600), 36.5)
    place(bassb, bass(36, 1.5, 1.0), 36.5)
    place(drums, kick(1.1), 36.5)

    # Clock ticks: intro tick-tock (0 – 2.9 s), then the "still thinking" stopwatch speeds up.
    t = 0.5
    k = 0
    while t < 2.9:
        place(drums, pan(sfx_tick(1.0, 0.7) if k % 2 == 0 else sfx_tock(0.7), -0.2), t)
        t += BEAT
        k += 1
    t, interval = 2.95, 0.22
    while t < 4.4:
        place(drums, pan(sfx_tick(1.25, 0.55), 0.35), t)
        t += interval
        interval = max(0.045, interval * 0.86)

    harm *= pump_env[:, None] ** 0.8
    plk = delay(plk, BEAT * 0.75, 0.35, 0.28)
    plk *= pump_env[:, None] ** 0.6
    harm = reverb(harm, IR_HALL, 0.28)
    plk = reverb(plk, IR_HALL, 0.22)
    bassb = lp(bassb, 1800, 2)
    music = drums * 0.75 + harm * 1.1 + bassb * 0.75 + plk * 0.7
    # Tame the low end: high-pass at 35 Hz and a gentle low shelf below ~120 Hz.
    music = hp(music, 35, 2)
    music = music - 0.4 * lp(music, 120, 2)
    return music


def build_sfx():
    fx = np.zeros((N, 2))
    # Scene 1
    for i, at in enumerate([1.35, 1.47, 1.59, 1.71]):
        place(fx, pan(sfx_pop(1.0 + 0.12 * i, 0.6), [-0.6, -0.2, 0.2, 0.6][i]), at)
    place(fx, pan(sfx_pop(1.5, 0.6), 0.5), 2.2)
    place(fx, pan(sfx_pop(1.9, 0.5), 0.5), 2.92)
    place(fx, sfx_riser(1.2, 0.9), 3.3)
    place(fx, sfx_impact(1.0), 4.5)
    place(fx, sfx_shimmer(0.9, 0.35), 4.6)
    place(fx, sfx_whoosh(0.6, True, 0.45), 5.05)
    # Scene 3
    place(fx, sfx_whoosh(0.9, False, 0.8), 7.95)
    place(fx, sfx_thud(0.8), 9.42)
    for at in (11.6, 13.92):
        place(fx, sfx_tap(1.0), at)
        place(fx, sfx_swish(0.7), at + 0.02)
        place(fx, sfx_ding(91 if at < 13 else 95, 0.35), at + 0.03)
    # Scene 4
    place(fx, sfx_whoosh(0.8, True, 0.7), 14.85)
    for i in range(20):
        at = 15.3 + 0.7 * (1 - (1 - i / 19) ** 2.2)
        place(fx, pan(sfx_tick(1.4 + i * 0.02, 0.35), 0.4), at)
    place(fx, sfx_tap(0.9), 17.45)
    for i, at in enumerate([17.5, 18.4, 19.0, 19.35, 19.7, 20.05]):
        place(fx, pan(sfx_pop(1.2 + 0.1 * i, 0.5), 0.5), at)
    # Scene 5
    place(fx, sfx_whoosh(0.7, True, 0.7), 20.75)
    place(fx, sfx_tap(0.9), 21.5)
    place(fx, sfx_tap(0.9), 22.25)
    place(fx, pan(sfx_pop(1.6, 0.6), 0.3), 22.3)
    place(fx, pan(sfx_pop(1.1, 0.7), -0.3), 22.82)
    place(fx, sfx_whoosh(0.5, True, 0.4), 22.8)
    # Scene 6
    place(fx, sfx_whoosh(0.7, False, 0.7), 24.15)
    for at in (24.6, 25.6):
        place(fx, sfx_tick(1.0, 1.1), at)
        place(fx, sfx_tock(0.5), at + 0.5)
    place(fx, sfx_impact(0.5), 26.6)
    place(fx, sfx_alarm(0.8), 26.62)
    place(fx, sfx_riser(1.0, 0.6), 27.35)
    place(fx, sfx_whoosh(0.8, True, 0.9), 27.55)
    place(fx, sfx_tap(0.9), 29.35)
    place(fx, sfx_swish(0.6), 29.37)
    # Scene 7
    place(fx, sfx_whoosh(0.7, False, 0.7), 30.05)
    place(fx, sfx_shimmer(0.8, 0.25), 30.95)
    place(fx, sfx_ding(84, 0.5), 32.4)
    place(fx, pan(sfx_pop(0.9, 0.6), 0.4), 32.4)
    # Scene 8
    place(fx, sfx_whoosh(0.6, True, 0.8), 33.2)
    place(fx, sfx_impact(0.9), 33.5)
    place(fx, sfx_shimmer(1.0, 0.4), 33.55)
    for i, at in enumerate([34.82, 35.38, 35.88, 36.2]):
        place(fx, pan(sfx_pop(1.3 + 0.15 * i, 0.55), (i - 1.5) * 0.3), at)
    place(fx, sfx_shimmer(1.4, 0.35), 36.5)
    return fx


def build_voice(vo_dir):
    vo = np.zeros((N, 2))
    sidechain = np.zeros(N)
    for i, at in enumerate(VO_STARTS):
        x, sr = sf.read(f'{vo_dir}/l{i + 1}.wav')
        if x.ndim > 1:
            x = x.mean(axis=1)
        x = signal.resample_poly(x, SR, sr)
        x = hp(x, 90, 2)
        # Gentle presence lift and level matching.
        pres = bp(x, 2500, 6000, 1)
        x = x + 0.25 * pres
        rms = np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))
        x = x * (0.12 / rms)
        # Soft-knee compression.
        x = np.tanh(x * 1.6) / 1.6
        place(vo, x, at)
        i0 = int(at * SR)
        sidechain[i0 : i0 + len(x)] = np.maximum(sidechain[i0 : i0 + len(x)], np.abs(x) > 0.0)
    vo = reverb(vo, IR_ROOM, 0.06)
    # Smooth the sidechain gate into a ducking envelope.
    win = int(0.25 * SR)
    kern = np.hanning(win)
    kern /= kern.sum()
    sc = np.convolve(sidechain, kern, mode='same')
    return vo, np.clip(sc, 0, 1)


def main():
    vo_dir, out = sys.argv[1], sys.argv[2]
    music = build_music()
    fx = build_sfx()
    vo, sc = build_voice(vo_dir)
    duck = 1 - 0.78 * sc
    mix = music * 0.7 * duck[:, None] + fx * 0.8 * (1 - 0.5 * sc[:, None]) + vo * 1.0
    # Fade in/out.
    t = t_axis(N)
    fade = np.clip(t / 0.3, 0, 1) * np.clip((DUR - t) / 1.6, 0, 1)
    mix *= fade[:, None]
    # Bus glue: gentle saturation, then peak normalise to -1 dBFS (final loudness set by ffmpeg loudnorm).
    mix = np.tanh(mix * 1.1) / 1.1
    mix = mix / np.max(np.abs(mix)) * 10 ** (-1 / 20)
    sf.write(out, mix.astype(np.float32), SR, subtype='FLOAT')
    sf.write(out.replace('.wav', '_music.wav'), (music * 0.75 / np.max(np.abs(music * 0.75)) * 0.8).astype(np.float32), SR, subtype='FLOAT')
    print('wrote', out)


if __name__ == '__main__':
    main()
