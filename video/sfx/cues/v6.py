"""v6 cue sheet: reads cues/v6-cues.json (made by scripts/export-sfx-cues.mjs) and places sounds."""
import json
from pathlib import Path

from .. import synth as S
from ..mix import VIDEO

CUES = Path(__file__).with_name("v6-cues.json")
OUT = VIDEO / "public/audio/v6-mix.wav"
TOTAL = 82.6  # V6_TOTAL in src/v6/copy.ts
MUSIC = dict(file=VIDEO / "public/music/whistle-happy.mp3", offset=11.0, body_db=-15.0, fade_in=0.3, fade_out=1.0)  # = timeline.ts MUSIC
TARGET_LUFS = -14.0
# Skill levels assume a quiet bed; this music sits near full scale at bodyDb -3, so lift the whole SFX bus
# (~+7 dB) to keep supporting cues audible while relative levels stay per skill.
SFX_BUS = 1.6

# kind -> (default gain, duck seconds or 0). Hero 0.25–0.35, supporting 0.08–0.2.
# beats-*.tsx 的 *_SFX 用的別名
ALIAS = {"type": "typing", "line": "draw", "flip": "tick", "swoosh-out": "swoosh_out",
         "tab": "click", "logo": "land", "whip": "whoosh", "person": "pop", "prop": "pop", "tagline": "pop", "scroll": "paper", "title": "land"}

LEVELS = {
    "click": (0.12, 0), "key": (0.07, 0), "typing": (0.07, 0), "pop": (0.14, 0), "tick": (0.15, 0),
    "stamp": (0.28, 0.6), "whoosh": (0.10, 0), "swoosh_out": (0.09, 0), "draw": (0.09, 0),
    "scan": (0.2, 1.2), "chime": (0.18, 0), "hero": (0.32, 2.0), "paper": (0.10, 0), "land": (0.14, 0),
}


def sound(c, progress):
    """Build the samples for one cue; tonal pitch rises with progress through the video (0..1)."""
    k, d = c["kind"], c.get("dur")
    step = int(progress * 7)  # 0..7 scale degrees across the film
    if k == "pop":
        return S.pop(deg=2 + step + c.get("i", 0))
    if k == "tick":
        return S.tick(deg=step + c.get("i", 0))
    if k == "draw":
        return S.draw(d or 0.5, deg=step)
    if k == "scan":
        return S.scan(d or 1.2)
    if k == "whoosh":
        return S.whoosh(d or 0.45)
    if k == "paper":
        return S.paper(d or 0.35)
    if k == "chime":
        return S.chime(degs=(0, 2, 4, 7) if progress < 0.9 else (0, 4, 7, 11))
    return getattr(S, k)()


def score(mix, cues):
    for c in sorted(cues, key=lambda c: c["t"]):
        k = c["kind"]
        k = c["kind"] = ALIAS.get(k, k)
        if k == "hero" and c["t"] > 40:  # 全片只留一個主角時刻（學生段語意比對）；幹部段第三勾改成收束和弦
            k = c["kind"] = "chime"
        gain, duck = LEVELS[k]
        gain = c.get("gain", gain) * SFX_BUS
        pan = c.get("pan", 0.0)
        if k == "typing":
            mix.typing(c["t"], c.get("dur", 1.0), c.get("n", 12), gain, pan)
            continue
        mix.put(c["t"] - (c.get("dur", 0.45) * 0.8 if k == "whoosh" else 0), sound(c, c["t"] / TOTAL), gain, pan)  # whoosh peaks on t
        if duck:
            mix.duck(c["t"] - 0.05, c.get("dur", duck))


def load():
    return json.loads(CUES.read_text(encoding="utf-8"))
