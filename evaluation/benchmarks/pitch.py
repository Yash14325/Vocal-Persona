import numpy as np, librosa, time, json
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))
from video_analysis.audio import voiced_pitch

sr = 16000
t = np.arange(2 * sr) / sr


def peaks(y):
    f, m = librosa.piptrack(y=y, sr=sr, n_fft=1024, hop_length=320, fmin=70, fmax=400)
    return f[m.argmax(axis=0), np.arange(f.shape[1])]


def yin(y):
    return librosa.yin(y, sr=sr, fmin=70, fmax=400, frame_length=1024, hop_length=320)


def pyin(y):
    return librosa.pyin(y, sr=sr, fmin=70, fmax=400, frame_length=1024, hop_length=320)[0]


def filtered_yin(y):
    return voiced_pitch(y.astype("float32"), 320)


for estimator in [peaks, yin, pyin, filtered_yin]:
    errors = []
    elapsed = 0
    estimator(np.sin(2 * np.pi * 150 * t))
    for hz in [100, 150, 225, 300]:
        for amplitude in [0.0, 2.0]:
            y = (np.sin(2 * np.pi * hz * t) + amplitude * np.sin(4 * np.pi * hz * t)) / 3
            start = time.perf_counter()
            f = estimator(y)[3:-3]
            elapsed += time.perf_counter() - start
            errors.extend(abs(f - hz))
    print(
        json.dumps(
            dict(
                method=estimator.__name__,
                seconds=elapsed,
                mae_hz=float(np.nanmean(errors)),
                coverage=float(np.isfinite(errors).mean()),
            )
        ),
        flush=True,
    )
