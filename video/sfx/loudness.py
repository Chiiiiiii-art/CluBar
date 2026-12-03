"""BS.1770-4 integrated loudness (K-weighted, gated) and 4x-oversampled true peak.

shortcut: bundled Remotion ffmpeg has no ebur128 filter, so no cross-check; meter is
validated by selftest (1 kHz sine at -20 dBFS mono = -23.0 LUFS per BS.1770 spec,
-20 dBFS on both stereo channels = -20.0 LUFS).
"""
import numpy as np

SR = 48000


def _H(b, a, w):
    z = np.exp(-1j * w)
    return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)


def _kweight(x):
    """BS.1770 K-weighting (48 kHz biquads) applied in the frequency domain; zero-pad keeps IIR tails linear."""
    n = len(x) + SR  # 1 s pad: both IIR tails decay far below 1e-9 in that time
    w = 2 * np.pi * np.fft.rfftfreq(n)
    H = _H((1.53512485958697, -2.69169618940638, 1.19839281085285), (1, -1.69065929318241, 0.73248077421585), w)
    H *= _H((1.0, -2.0, 1.0), (1, -1.99004745483398, 0.99007225036621), w)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * H[:, None], n, axis=0)[: len(x)]


def integrated(x, sr=SR):
    """Integrated loudness in LUFS of (n,) mono or (n, ch) array at 48 kHz."""
    assert sr == SR
    x = x.reshape(len(x), -1).astype(np.float64)
    y = _kweight(x)
    blk, hop = int(0.4 * sr), int(0.1 * sr)
    c = np.cumsum(np.concatenate([np.zeros((1, y.shape[1])), y ** 2]), axis=0)
    starts = np.arange(0, len(y) - blk + 1, hop)
    ms = (c[starts + blk] - c[starts]) / blk
    z = ms.sum(axis=1)
    lk = -0.691 + 10 * np.log10(z + 1e-20)
    g = z[lk > -70]
    if len(g) == 0:
        return -np.inf
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = z[(lk > -70) & (lk > rel)]
    return -0.691 + 10 * np.log10(g2.mean())


def true_peak(x):
    """dBTP via 4x FFT oversampling per channel."""
    x = x.reshape(len(x), -1)
    m = 0.0
    for ch in x.T:
        n = len(ch)
        S = np.fft.rfft(ch)
        up = np.fft.irfft(S, 4 * n) * 4
        m = max(m, np.max(np.abs(up)), np.max(np.abs(ch)))
    return 20 * np.log10(m + 1e-20)
