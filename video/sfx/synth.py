"""Procedural SFX generators. All mono float64 numpy arrays at SR, peak <= 1.

Key: Db major (C# major), detected from music/whistle-happy.mp3 chroma (Krumhansl r=0.91).
"""
import numpy as np

SR = 48000
rng = np.random.default_rng(7)  # module RNG: renders are reproducible

# Db major scale degrees (semitones from Db); note(d, oct) -> Hz
_SCALE = [0, 2, 4, 5, 7, 9, 11]
DB4 = 277.18


def note(deg, octv=0):
    """Frequency of scale degree `deg` (0=Db, may exceed 6) shifted by `octv` octaves."""
    o, d = divmod(deg, 7)
    return DB4 * 2 ** (o + octv + _SCALE[d] / 12)


def _t(dur):
    return np.arange(int(round(dur * SR))) / SR


def _env(n, a, d, curve=1.0):
    """Attack a s, exponential-ish decay over rest."""
    t = np.arange(n) / SR
    att = np.clip(t / max(a, 1e-4), 0, 1)
    dec = np.exp(-np.maximum(t - a, 0) / max(d, 1e-4)) ** curve
    e = att * dec
    e[-min(n, 64):] *= np.linspace(1, 0, min(n, 64))  # click-free tail
    return e


def _norm(x, peak):
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def bandnoise(dur, lo, hi, lo2=None, hi2=None):
    """Band-limited noise, band can glide from (lo,hi) to (lo2,hi2) via STFT mask."""
    n = int(round(dur * SR))
    x = rng.standard_normal(n)
    lo2 = lo if lo2 is None else lo2
    hi2 = hi if hi2 is None else hi2
    hop, w = 512, 2048
    win = np.hanning(w)
    out = np.zeros(n + w)
    xp = np.concatenate([x, np.zeros(w)])
    f = np.fft.rfftfreq(w, 1 / SR)
    for i in range(0, n, hop):
        p = i / max(n, 1)
        l, h = lo * (lo2 / lo) ** p, hi * (hi2 / hi) ** p
        S = np.fft.rfft(xp[i:i + w] * win)
        S *= np.clip(np.minimum((f - l * 0.7) / (l * 0.3 + 1), (h * 1.3 - f) / (h * 0.3 + 1)), 0, 1)
        out[i:i + w] += np.fft.irfft(S) * win
    return out[:n]


def _sine(freqs, dur, phase=0.0):
    t = _t(dur)
    f = np.broadcast_to(np.asarray(freqs, float), t.shape) if np.ndim(freqs) else np.full_like(t, freqs)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def click(peak=0.8):
    """UI tap: short bright transient + tiny pitched body."""
    n = int(0.04 * SR)
    x = bandnoise(0.04, 2500, 9000) * _env(n, 0.0005, 0.004)
    x += 0.5 * _sine(note(4, 1), 0.04) * _env(n, 0.0005, 0.008)
    return _norm(x, peak)


def key(peak=0.7):
    """Keyboard keystroke, humanized (random body pitch, click brightness)."""
    dur = 0.06
    n = int(round(dur * SR))
    b = rng.uniform(0.8, 1.25)
    x = bandnoise(dur, 1800 * b, 7000 * b) * _env(n, 0.0003, 0.006)
    x += 0.35 * bandnoise(dur, 180 * b, 600 * b) * _env(n, 0.001, 0.015)
    return _norm(x, peak * rng.uniform(0.7, 1.0))


def pop(deg=4, octv=1, peak=0.8):
    """Sticker/badge pop: pitched bubble (upward blip) in key; raise deg across a sequence."""
    dur = 0.16
    f0 = note(deg, octv)
    t = _t(dur)
    x = _sine(f0 * (0.6 + 0.4 * (1 - np.exp(-t / 0.012))), dur) * _env(len(t), 0.002, 0.045)
    x += 0.25 * _sine(f0 * 2, dur) * _env(len(t), 0.001, 0.02)
    return _norm(x, peak)


def tick(deg=6, peak=0.8):
    """Checkbox tick: bright high blip + click, resolves upward."""
    dur = 0.12
    t = _t(dur)
    f0 = note(deg, 2)
    x = _sine(f0, dur) * _env(len(t), 0.001, 0.03) + 0.4 * _sine(f0 * 1.5, dur) * _env(len(t), 0.001, 0.015)
    x[: int(0.004 * SR)] += bandnoise(0.004, 4000, 12000) * 0.6
    return _norm(x, peak)


def stamp(peak=0.9):
    """Rubber stamp thump: low body + paper slap + short room."""
    dur = 0.5
    t = _t(dur)
    body = _sine(note(0, -2) * (1 + 0.8 * np.exp(-t / 0.02)), dur) * _env(len(t), 0.001, 0.07)
    slap = bandnoise(dur, 600, 5000) * _env(len(t), 0.0005, 0.012)
    room = bandnoise(dur, 300, 3000) * _env(len(t), 0.01, 0.09) * 0.15
    return _norm(body + 0.7 * slap + room, peak)


def whoosh(dur=0.45, lo=400, hi=3000, peak=0.6, out=False):
    """Airy band-noise sweep; in = rising swell, out=True falls away."""
    n = int(round(dur * SR))
    x = bandnoise(dur, lo, lo * 2, hi, hi * 2) if not out else bandnoise(dur, hi, hi * 2, lo, lo * 2)
    p = np.linspace(0, 1, n)
    env = np.sin(np.pi * p ** (0.7 if out else 1.4)) ** 2
    return _norm(x * env, peak)


def swoosh_out(peak=0.6):
    """Fast exit swoosh: short falling band sweep."""
    return whoosh(0.22, 500, 4000, peak, out=True)


def draw(dur=0.5, deg=2, peak=0.5):
    """Pen line draw-on: scratchy filtered noise with a soft rising pitch glide."""
    n = int(round(dur * SR))
    p = np.linspace(0, 1, n)
    grain = 0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 23 * p * dur))  # stroke texture
    x = bandnoise(dur, 2000, 6000, 3000, 8000) * grain
    f = note(deg, 1) * (1 + 0.5 * p)
    x += 0.15 * _sine(f, dur)
    env = np.minimum(1, p * 20) * np.minimum(1, (1 - p) * 10)
    return _norm(x * env, peak)


def scan(dur=1.2, peak=0.5):
    """AI scan shimmer: soft filtered noise + gentle rising sine partials (Db major)."""
    n = int(round(dur * SR))
    p = np.linspace(0, 1, n)
    x = 0.4 * bandnoise(dur, 3000, 7000, 5000, 11000)
    for i, d in enumerate([0, 2, 4, 7]):
        x += 0.25 * _sine(note(d, 1) * (1 + 0.06 * p), dur) * (0.5 + 0.5 * np.sin(2 * np.pi * (3 + i) * p * dur / 2))
    env = np.sin(np.pi * p) ** 1.5
    return _norm(x * env, peak)


def chime(degs=(0, 2, 4, 7), octv=1, peak=0.8):
    """Success chord: arpeggiated bell partials in Db major (I chord + octave)."""
    dur = 1.4
    out = np.zeros(int(round(dur * SR)))
    for i, d in enumerate(degs):
        off = int(i * 0.045 * SR)
        f = note(d, octv)
        m = len(out) - off
        tone = (_sine(f, m / SR) + 0.3 * _sine(f * 2.76, m / SR) * _env(m, 0.001, 0.08)) * _env(m, 0.002, 0.45)
        out[off:] += tone
    return _norm(out, peak)


def hero(peak=0.95):
    """One big moment: soft impact + Db major chord bloom."""
    dur = 2.4
    t = _t(dur)
    n = len(t)
    imp = _sine(note(0, -2) * (1 + np.exp(-t / 0.05)), dur) * _env(n, 0.002, 0.25)
    imp += 0.4 * bandnoise(dur, 200, 2500) * _env(n, 0.001, 0.05)
    bloom = np.zeros(n)
    for d in (0, 4, 7, 9, 11):  # Db F Ab Db F
        bloom += _sine(note(d, 0), dur) * (1 + 0.003 * np.sin(2 * np.pi * 5 * t))
    bloom *= np.clip(t / 0.12, 0, 1) * np.exp(-t / 0.9) * 0.35
    return _norm(imp + bloom, peak)


def paper(dur=0.35, peak=0.5):
    """Paper rustle for card slides: crackly mid-high noise bursts."""
    n = int(round(dur * SR))
    x = bandnoise(dur, 1500, 7000)
    crack = (rng.random(n) < 0.004).astype(float)
    crack = np.convolve(crack, np.exp(-np.arange(200) / 30), 'same')
    p = np.linspace(0, 1, n)
    x = x * (0.4 + crack) * np.sin(np.pi * p) ** 0.8
    return _norm(x, peak)


def land(peak=0.8):
    """Soft card land thud: muffled low bump + tiny paper touch."""
    dur = 0.25
    t = _t(dur)
    x = _sine(note(0, -1) * (1 + 0.3 * np.exp(-t / 0.015)), dur) * _env(len(t), 0.002, 0.05)
    x += 0.3 * bandnoise(dur, 300, 2000) * _env(len(t), 0.001, 0.015)
    return _norm(x, peak)


GENERATORS = [click, key, pop, tick, stamp, whoosh, swoosh_out, draw, scan, chime, hero, paper, land]
