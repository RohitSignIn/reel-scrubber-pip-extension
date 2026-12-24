"""Original soundtrack for the promo video, synthesised here: no samples, nothing to license.
Usage: python store/video/music.py   ->   dist/video/music.wav   (needs numpy)"""
import os, wave
import numpy as np

SR, BPM, DUR = 44100, 120, 40.0
N = int(SR * DUR)
beat = 60 / BPM
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
bus = {k: np.zeros((N, 2)) for k in ("pad", "bass", "pluck", "drums", "fx")}

def add(b, t, s, vol=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i < 0: return
    s = s[: N - i]
    a = (pan + 1) * np.pi / 4
    bus[b][i:i + len(s), 0] += s * vol * np.cos(a) * 1.414
    bus[b][i:i + len(s), 1] += s * vol * np.sin(a) * 1.414

def T(d): return np.arange(int(d * SR)) / SR
def lowpass(x, fc):
    f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (f / fc) ** 6), len(x))
def highpass(x, fc):
    f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * (1 - 1 / np.sqrt(1 + (f / fc) ** 6)), len(x))
def saw(f, d, det=0.0, partials=24):
    t = T(d); ph = rng.random() * 6.28; out = np.zeros_like(t)
    for k in range(1, partials + 1):
        if f * k > 15000: break
        out += np.sin(2 * np.pi * f * (1 + det) * k * t + ph * k) / k
    return out * 0.6

CH = [[53, 60, 64, 67, 69], [55, 59, 62, 67, 71], [57, 60, 64, 67, 72], [52, 59, 62, 67, 71]]   # Fmaj7 G Am7 Em7, one bar (2 s) each
bright = lambda t: 700 if t < 2 else 1100 if t < 4 else 2600 if t < 28 else 1000 if t < 34 else 3000

for bar in range(20):
    t0, ch = bar * 2.0, CH[bar % 4]
    if bar == 19: ch = CH[2]
    # pad
    d = 2.12 if bar < 19 else 2.0
    t = T(d); env = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .12)
    for side in (-1, 1):
        p = sum(saw(hz(n), d, side * .0022 + (i % 2) * .0011) for i, n in enumerate(ch))
        add("pad", t0, lowpass(p, bright(t0)) * env, .055, side * .75)
    # plucks: a rising-falling eighth/sixteenth figure
    seq = [0, 2, 4, 3, 1, 4, 2, 3] if bar % 2 == 0 else [4, 3, 2, 4, 1, 3, 0, 2]
    if bar < 19:
        for i in range(16 if 10 <= bar < 14 else 8):
            step = .125 if 10 <= bar < 14 else .25
            n = ch[seq[i % 8]] + 12; tt = T(.55)
            s = (np.sin(2 * np.pi * hz(n) * tt) + .35 * np.sin(4 * np.pi * hz(n) * tt) * np.exp(-tt * 14) + .12 * np.sin(2 * np.pi * hz(n) * 3.01 * tt) * np.exp(-tt * 25)) * np.exp(-tt * 8.5) * np.minimum(1, tt / .003)
            v = .085 if bar >= 2 else .06
            for e, (dl, dv) in enumerate([(0, 1), (.375, .38), (.75, .16)]): add("pluck", t0 + i * step + dl, s, v * dv, (-1) ** (i + e) * .45)
    # bass
    if 2 <= bar < 14 or 17 <= bar < 19:
        root = ch[0] - 24 + (12 if ch[0] < 53 else 0)
        for b, ln in ((0, .45), (.75, .2), (1.0, .4), (1.5, .22), (1.75, .2)):
            tt = T(ln); s = np.tanh(1.8 * (np.sin(2 * np.pi * hz(root + 12) * tt) * .35 + np.sin(2 * np.pi * hz(root) * tt))) * np.minimum(1, tt / .006) * np.minimum(1, (ln - tt) / .04)
            add("bass", t0 + b, s, .24)

def kick():
    t = T(.38); return np.sin(2 * np.pi * (46 * t + 26 * (1 - np.exp(-t * 34)) / 3.4)) * np.exp(-t * 8.5) + .25 * highpass(rng.normal(size=len(t)), 3000) * np.exp(-t * 260)
def clap():
    t = T(.28); n = highpass(lowpass(rng.normal(size=len(t)), 7000), 900); e = sum(np.where(t >= d, np.exp(-(t - d) * k), 0) for d, k in ((0, 110), (.011, 110), (.023, 22))); return n * e
def hat(dec): t = T(.16); return highpass(rng.normal(size=len(t)), 7500) * np.exp(-t * dec)
def crash(): t = T(2.6); return highpass(rng.normal(size=len(t)), 4200) * np.exp(-t * 2.1)
def riser(d): t = T(d); n = rng.normal(size=len(t)); return (highpass(n, 1200) * (t / d) ** 2.6 * .5 + np.sin(2 * np.pi * (180 * t + 330 * t ** 2 / d)) * (t / d) ** 2 * .16)
def boom(): t = T(1.6); return np.sin(2 * np.pi * (38 * t + 10 * (1 - np.exp(-t * 9)))) * np.exp(-t * 2.6)

kicks = []
for b in range(80):
    t = b * beat
    full = 4 <= t < 28 or 34 <= t < 38
    if 27 <= t < 28 or 13 <= t < 13.1: full = t < 27
    if full: kicks.append(t); add("drums", t, kick(), .52)
    if full and b % 2 == 1: add("drums", t, clap(), .15, .08)
    if full or 28 <= t < 34:
        v = .055 if full else .028
        add("drums", t + beat / 2, hat(34), v, .3); add("drums", t + beat / 4, hat(80), v * .5, -.35); add("drums", t + beat * .75, hat(80), v * .6, -.2)
    if 28 <= t < 33.5 and b % 4 == 0: kicks.append(t); add("drums", t, kick(), .34)
    if 28 <= t < 33.5 and b % 4 == 2: add("drums", t, clap(), .07)
for i in range(8): add("drums", 27 + i * .125, clap(), .03 + i * .012)
for t in (4, 20, 34): add("fx", t, crash(), .085); add("fx", t, boom(), .3)
add("fx", 2.2, riser(1.8), .17); add("fx", 18.6, riser(1.4), .12); add("fx", 32.2, riser(1.8), .17)

# ---------- interface sounds, on the same times as promo.html ----------
def click(): t = T(.05); return np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 170) + .5 * highpass(rng.normal(size=len(t)), 2500) * np.exp(-t * 420)
def whoosh():
    t = T(.42); n = rng.normal(size=len(t)); return highpass(lowpass(n, 3800), 500) * np.sin(np.pi * t / .42) ** 2
def shutter():
    s = np.zeros(int(.2 * SR)); n = T(.05)
    for d in (0, .075): i = int(d * SR); s[i:i + len(n)] += highpass(rng.normal(size=len(n)), 1800) * np.exp(-n * 90)
    return s
def pop(): t = T(.2); return np.sin(2 * np.pi * (320 * t + 900 * t ** 2)) * np.exp(-t * 16)
for t in (5.25, 9.45, 10.25, 11.0, 15.42, 22.87, 25.12, 26.1, 29.5, 31.5): add("fx", t, click(), .17)
for t in (13.1, 15.75, 17.35, 21.45, 21.5): add("fx", t, click(), .2)
for t in (3.95, 8.55, 12.55, 14.95, 19.8, 23.0, 25.5, 27.8, 30.8): add("fx", t, whoosh(), .055)
add("fx", 13.12, shutter(), .3); add("fx", 21.52, pop(), .22); add("fx", 34.1, pop(), .16)

# ---------- mix: the kick ducks everything else, then a gentle limiter ----------
duck = np.ones(N)
for k in kicks:
    i = int(k * SR); m = min(N - i, int(.34 * SR)); duck[i:i + m] = np.minimum(duck[i:i + m], .32 + .68 * (np.arange(m) / (.34 * SR)) ** .8)
mix = bus["pad"] * duck[:, None] + bus["bass"] * (duck[:, None] ** .8) + bus["pluck"] * (.45 + .55 * duck[:, None]) + bus["drums"] + bus["fx"]
wet = np.zeros_like(mix); send = bus["pluck"] + bus["pad"] * .35 + bus["fx"] * .3
ir_t = T(1.5)
for ch in (0, 1):
    ir = rng.normal(size=len(ir_t)) * np.exp(-ir_t * 4.2); L = N + len(ir); F = 2 ** int(np.ceil(np.log2(L)))
    wet[:, ch] = np.fft.irfft(np.fft.rfft(send[:, ch], F) * np.fft.rfft(ir, F), F)[:N]
mix += highpass(wet[:, 0], 250)[:, None] * [.022, 0] + highpass(wet[:, 1], 250)[:, None] * [0, .022]
fade = np.ones(N); f = int(1.6 * SR); fade[-f:] = np.linspace(1, 0, f) ** 1.5; mix *= fade[:, None]
mix /= np.percentile(np.abs(mix), 99.7); mix = np.tanh(mix * .85); mix *= .64 / np.abs(mix).max()   # about -14 LUFS, what YouTube and LinkedIn play at

out = os.path.join(os.path.dirname(__file__), "../../dist/video/music.wav")
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
print("music.wav", DUR, "s  peak", round(float(np.abs(mix).max()), 2))
for a in range(0, 40, 4): print(a, round(float(np.sqrt((mix[a * SR:(a + 4) * SR] ** 2).mean())), 3), end="  ")
