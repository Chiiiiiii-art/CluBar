"""Mix: place mono SFX in time, add the music bed (same offset/gain/fades as V6Music), duck, master, write WAV."""
import json
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

from .loudness import integrated, true_peak
from .synth import SR, key, rng

VIDEO = Path(__file__).resolve().parent.parent
FFMPEG = VIDEO / "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe"


def read_audio(path, start=0.0, dur=None):
    """Decode any audio/video file to (n, 2) float at 48 kHz via the bundled ffmpeg (it lacks raw PCM muxers, so go via WAV)."""
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, "a.wav")
        cmd = [str(FFMPEG), "-v", "error", "-y", "-ss", str(start), "-i", str(path)]
        cmd += (["-t", str(dur)] if dur else []) + ["-vn", "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", out]
        subprocess.run(cmd, check=True)
        with wave.open(out) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    return x.reshape(-1, 2) / 32768.0


def write_wav(path, x):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).round().astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def _softclip(x, ceil):
    """Transparent below 0.6*ceil, tanh knee above; output never exceeds ceil."""
    k = 0.6 * ceil
    a = np.abs(x)
    y = np.where(a > k, k + (ceil - k) * np.tanh((a - k) / (ceil - k)), a)
    return np.sign(x) * y


class Mix:
    def __init__(self, total):
        self.total = total
        self.n = int(round(total * SR))
        self.stereo = np.zeros((self.n, 2))
        self.ducks = []  # (t, dur)
        self.cues = []  # times, for wave.png

    def put(self, t, samples, gain=0.15, pan=0.0):
        """Place mono samples at t seconds; constant-power pan -1..1."""
        i = int(round(t * SR))
        if i >= self.n or i + len(samples) <= 0:
            return
        s = samples[max(0, -i): self.n - i] * gain
        i = max(i, 0)
        th = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        self.stereo[i:i + len(s), 0] += s * np.cos(th)
        self.stereo[i:i + len(s), 1] += s * np.sin(th)
        self.cues.append(t)

    def typing(self, start, dur, n, gain=0.06, pan=0.0):
        """n humanized keystrokes spread over dur seconds (jitter ±5 ms, random gain via key())."""
        for j in range(n):
            t = start + dur * j / max(n, 1) + rng.uniform(-0.005, 0.005)
            self.put(max(t, 0), key(), gain, pan + rng.uniform(-0.05, 0.05))

    def duck(self, t, dur):
        self.ducks.append((t, dur))

    def music(self, file, offset, body_db, fade_in, fade_out, duck_db=-5.0):
        """Music bed exactly like V6Music: trimBefore offset, db(bodyDb) × [0→1 over fadeIn … 1→0 over last fadeOut]."""
        m = read_audio(file, offset, self.total)[: self.n]
        m = np.pad(m, ((0, self.n - len(m)), (0, 0)))
        t = np.arange(self.n) / SR
        g = 10 ** (body_db / 20) * np.interp(t, [0, fade_in, self.total - fade_out, self.total], [0, 1, 1, 0])
        # ducking: 1 ms control rate, one-pole attack 30 ms / release 300 ms
        cr = 1000
        tgt = np.zeros(int(self.total * cr) + 1)
        for dt, dd in self.ducks:
            tgt[int(dt * cr): int((dt + dd) * cr)] = duck_db
        env = np.empty_like(tgt)
        v = 0.0
        aa, ar = np.exp(-1 / (0.03 * cr)), np.exp(-1 / (0.3 * cr))
        for k, x in enumerate(tgt):
            c = aa if x < v else ar
            v = c * v + (1 - c) * x
            env[k] = v
        g *= 10 ** (np.interp(t, np.arange(len(env)) / cr, env) / 20)
        self.stereo += m * g[:, None]

    def master(self, lufs=-14.0, tp=-2.8):
        # AAC 128k 編碼後真峰值會上升約 1.1 dB，留到 -2.8 才能讓 MP4 守住 -1 dBTP
        """Gain to target LUFS, soft clip; tighten ceiling until 4x true peak <= tp."""
        x = self.stereo
        ceil = 10 ** (tp / 20)
        for _ in range(30):
            g = 10 ** ((lufs - integrated(x)) / 20)
            y = _softclip(x * g, ceil)
            # re-trim gain once after clipping so loudness lands on target
            y = _softclip(x * g * 10 ** ((lufs - integrated(y)) / 20), ceil)
            if true_peak(y) <= tp:
                return y
            ceil *= 10 ** (-0.1 / 20)
        raise RuntimeError("could not meet true-peak ceiling")
