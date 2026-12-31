import subprocess
import pytest
import numpy as np
import soundfile as sf
from pydantic import ValidationError
from video_analysis import audio, media
from video_analysis.schemas import Interval, Audio, Visual, Posture
from video_analysis.scoring import score
from video_analysis.vision import Sample, orientation
from video_analysis.visual_features import summarize
from video_analysis.runtime import using, Options


def test_shared(tmp_path, monkeypatch):
    wav = tmp_path / "source.wav"
    mp4 = tmp_path / "source.mp4"
    y = np.sin(np.arange(96000) * 2 * np.pi * 125 / 16000) * 0.2
    sf.write(wav, y, 16000)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=s=160x90:d=6",
            "-i",
            str(wav),
            "-c:a",
            "alac",
            str(mp4),
        ],
        check=True,
    )
    mp4 = mp4.rename(tmp_path / "container.mp4")
    out = media.extract_audio(mp4, media.probe(mp4))
    np.testing.assert_allclose(sf.read(wav)[0], sf.read(out)[0], atol=1 / 32768)
    monkeypatch.setattr(
        audio,
        "speech_intervals",
        lambda _: [dict(start=16000, end=40000), dict(start=56000, end=80000)],
    )
    monkeypatch.setattr(
        audio,
        "transcribe_audio",
        lambda _: dict(
            transcript="I like reading. I was, like, thinking. Hmm er uh", segments=[], word_segments=[]
        ),
    )
    a, b = [audio.analyze(p, 6, [])[0] for p in [wav, out]]
    assert a == b
    assert a.initial_silence == a.final_silence == a.average_pause == 1 and a.pause_count == 1
    assert a.articulation_wpm == 2 * a.wpm and a.possible_filler_count == 1 and a.filler_count == 3
    assert a.pitch_median_hz == pytest.approx(125, abs=2)


@pytest.mark.parametrize("angle", [-35, -10, 0, 15, 45])
def test_axes(angle):
    a = np.radians(angle)
    c, s = np.cos(a), np.sin(a)
    for i, m in enumerate(
        [
            [[c, 0, s], [0, 1, 0], [-s, 0, c]],
            [[1, 0, 0], [0, c, -s], [0, s, c]],
            [[c, s, 0], [-s, c, 0], [0, 0, 1]],
        ]
    ):
        assert orientation(np.array(m))[i] == pytest.approx(angle)


def test_calibration_and_hysteresis():
    rows = [
        Sample(
            i / 4, False, faces=1, angles=np.array([10.0 if i < 8 else (34 if i == 8 else 31), 0, 0])
        )
        for i in range(24)
    ]
    with using(Options(calibrate=True)):
        v, _, _ = summarize(rows, 6, {"face"}, [])
    assert v.calibration == [10, 0, 0] and v.right_seconds == 4 and v.coverage_pct == 100


def test_new_scores():
    a = Audio(
        word_count=100,
        speaking_duration=50,
        speech_detection="detected",
        filler_count=1,
        repeated_words=[],
        wpm=100,
        pitch_sd_hz=10,
        loudness_sd_db=4,
    )
    p = Posture(stability_pct=75)
    s = score(a, Visual(), p, None, 60, 60)
    assert s["scores"]["body_language"] == 75 and s["scores"]["fluency"] == 100
    assert s["score_breakdown"]["camera_facing"].effective_weight == 0
    assert score(a, Visual(), p, None, 60, 60, kind="audio")["scores"]["body_language"] is None
    with pytest.raises(ValidationError):
        Interval(start=2, end=1)
    with pytest.raises(ValidationError):
        Interval(start=-1, end=1)
