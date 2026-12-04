"""v7 cue sheet: only three cue kinds (typing, chime, scan) over the music bed. Reads cues/v7-cues.json (scripts/export-v7-cues.mjs)."""
import json
from pathlib import Path

from .. import synth as S
from ..mix import VIDEO

CUES = Path(__file__).with_name("v7-cues.json")
OUT = VIDEO / "public/audio/v7-mix.wav"
_data = json.loads(CUES.read_text(encoding="utf-8"))
TOTAL = _data["total"]
MUSIC = dict(file=VIDEO / "public/music/whistle-happy.mp3", offset=11.0, body_db=-15.0, fade_in=0.3, fade_out=1.0)
TARGET_LUFS = -14.0
SFX_BUS = 1.6
LEVELS = {"typing": (0.07, 0), "chime": (0.18, 0), "scan": (0.2, 1.2)}


def load():
    return _data["cues"]


def score(mix, cues):
    for c in sorted(cues, key=lambda c: c["t"]):
        k = c["kind"]
        gain, duck = LEVELS[k]
        gain *= SFX_BUS
        if k == "typing":
            mix.typing(c["t"], c.get("dur", 1.0), c.get("n", 12), gain, 0.0)
            continue
        snd = S.scan(c.get("dur", 1.2)) if k == "scan" else S.chime(degs=(0, 2, 4, 7))
        mix.put(c["t"], snd, gain, 0.0)
        if duck:
            mix.duck(c["t"] - 0.05, c.get("dur", duck))
