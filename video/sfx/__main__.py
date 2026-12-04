"""python -m sfx [v7] [--list | --selftest]: render video/public/audio/v6-mix.wav (or v7-mix.wav with `v7`) from cues/*.json."""
import sys

import numpy as np

from . import synth
from .loudness import integrated, true_peak


def selftest():
    for g in synth.GENERATORS:
        x = g()
        assert x.ndim == 1 and len(x) > 0 and np.all(np.isfinite(x)), g.__name__
        assert np.max(np.abs(x)) <= 1.0, g.__name__
    t = np.arange(synth.SR * 5) / synth.SR
    l = integrated(10 ** (-1) * np.sin(2 * np.pi * 1000 * t))
    assert abs(l - -23.0) <= 0.5, l
    print(f"selftest ok: {len(synth.GENERATORS)} generators, 1 kHz -20 dBFS = {l:.2f} LUFS")


def main():
    a = sys.argv[1:]
    if "--list" in a:
        for g in synth.GENERATORS:
            print(f"{g.__name__:11s} {(g.__doc__ or '').splitlines()[0]}")
        return
    if "--selftest" in a:
        return selftest()
    if "v7" in a:
        from .cues import v7 as v6
    else:
        from .cues import v6
    from .mix import Mix, write_wav

    mix = Mix(v6.TOTAL)
    cues = v6.load()
    v6.score(mix, cues)
    mix.music(**v6.MUSIC)
    y = mix.master(v6.TARGET_LUFS)
    write_wav(v6.OUT, y)
    print(f"{v6.OUT}: {len(y) / synth.SR:.3f} s, {len(cues)} cues, {integrated(y):.2f} LUFS, {true_peak(y):.2f} dBTP")


main()
