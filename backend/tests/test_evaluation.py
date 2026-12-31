"""Check the evaluation entry points with arithmetic fixtures, never treated as benchmark data."""

import json, sys, subprocess
from pathlib import Path
from test_history import sample
from video_analysis.schemas import Audio, Visual, Posture
from video_analysis.scoring import score
import pytest


def test_evaluation(tmp_path):
    root = Path(__file__).resolve().parents[2] / "evaluation"
    ref = {"transcript": "private sample", "feedback": {"test": [{"supported": False}]}}
    data = [
        dict(
            consent=True,
            speaker_id="fixture",
            recording_id="fixture",
            split="evaluation",
            annotation="reference",
            reports={"test": ["result", "result"]},
        )
    ]
    (tmp_path / "reference").write_text(json.dumps(ref))
    (tmp_path / "result").write_text(sample().model_dump_json())
    manifest = tmp_path / "manifest"
    manifest.write_text(json.dumps(data))
    for name, k, value in [
        ("audio", "wer", 0.5),
        ("video", "matched_frames", 0),
        ("scoring", "missing_weight_errors", 0),
        ("feedback", "unsupported_rate", 1),
    ]:
        out = subprocess.check_output(
            [sys.executable, str(root / f"evaluate_{name}.py"), str(manifest)]
        )
        assert json.loads(out)["test"]["macro_mean"][k] == value


def test_no_division():
    with pytest.raises(ValueError):
        score(Audio(), Visual(), Posture(), None, 0, 60)
