"""Waveform + spectrogram PNG with cue lines, and LUFS / true peak of a WAV or MP4.

Usage (from video/): python scripts/waveplot.py [public/audio/v6-mix.wav | out/v6.mp4] [--png out/wave.png]
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from sfx.loudness import integrated, true_peak  # noqa: E402
from sfx.mix import VIDEO, read_audio  # noqa: E402

a = sys.argv[1:]
png = Path(a[a.index("--png") + 1]) if "--png" in a else VIDEO / "out/wave.png"
src = next((x for x in a if not x.startswith("--") and x != str(png)), str(VIDEO / "public/audio/v6-mix.wav"))
x = read_audio(src)
sr = 48000
L, tp = integrated(x), true_peak(x)
clip = int(np.sum(np.abs(x) >= 0.9999))
print(f"{src}: {len(x) / sr:.3f} s  {L:.2f} LUFS  {tp:.2f} dBTP  clipped samples: {clip}")

cues = json.loads((VIDEO / "sfx/cues/v6-cues.json").read_text(encoding="utf-8"))
t = np.arange(len(x)) / sr
fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(24, 7), sharex=True)
ax1.plot(t[::20], x[::20, 0], lw=0.3, color="#333")
ax1.plot(t[::20], -x[::20, 1], lw=0.3, color="#777")
for c in cues:
    ax1.axvline(c["t"], color="#e8553d", lw=0.6)
    ax1.text(c["t"], 1.02, c["kind"], rotation=90, fontsize=6, va="bottom")
ax1.set_ylim(-1, 1)
ax1.set_title(f"{Path(src).name}  {L:.2f} LUFS  {tp:.2f} dBTP", loc="left")
ax2.specgram(x.mean(1), NFFT=2048, Fs=sr, noverlap=1024, cmap="magma")
ax2.set_ylim(0, 12000)
ax2.set_xlabel("s")
png.parent.mkdir(parents=True, exist_ok=True)
fig.savefig(png, dpi=80, bbox_inches="tight")
print(png)
