"""Per-request options and progress. No state shared between recordings."""

import os
from contextvars import ContextVar
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Callable, Literal
from .config import settings
from .rubric import rubric
from dataclasses import asdict
import json

Mode = Literal["fast", "balanced", "accuracy"]


@dataclass(frozen=True)
class Options:
    mode: Mode = os.getenv("ANALYSIS_MODE", "balanced")
    language: str = os.getenv("WHISPER_LANGUAGE", "en")
    calibrate: bool = False
    review: bool = True
    kind: str = "jam"
    notify: Callable | None = None

    @property
    def fps(self):
        return {
            "fast": max(1, settings.fps // 2),
            "balanced": settings.fps,
            "accuracy": min(15, settings.fps * 2),
        }[self.mode]

    @property
    def model(self):
        return {
            "fast": os.getenv("WHISPER_FAST", "base"),
            "balanced": os.getenv("WHISPER_MODEL", "small"),
            "accuracy": os.getenv("WHISPER_ACCURACY", "small"),
        }[self.mode]

    @property
    def beam(self):
        return int(os.getenv("WHISPER_BEAM", str({"fast": 1, "balanced": 3, "accuracy": 5}[self.mode])))

    def describe(self):
        thresholds = asdict(rubric)
        if self.kind != "audio":
            thresholds.update(
                yaw=settings.yaw,
                pitch=settings.pitch,
                alpha=settings.alpha,
                visibility=settings.visibility,
                edge=settings.edge,
                mirrored=settings.mirrored,
            )
        return {
            "rubric_settings": json.dumps(thresholds, sort_keys=True),
            "vad": os.getenv("WHISPER_VAD", "false"),
            "no_speech_threshold": os.getenv("NO_SPEECH_THRESHOLD", "0.6"),
            "timestamps": os.getenv("WORD_TIMESTAMPS", "true"),
            "mode": self.mode,
            "language": self.language,
            "model": os.path.basename(self.model),
            "beam": self.beam,
            "fps": self.fps if self.kind != "audio" else None,
            "calibration_requested": self.calibrate,
            "review": self.review,
        }


_context = ContextVar("options", default=Options())
current = _context.get


@contextmanager
def using(options: Options):
    token = _context.set(options)
    try:
        yield
    finally:
        _context.reset(token)


class Cancelled(Exception):
    pass


def stage(name: str, frame: int | None = None, total: int | None = None):
    callback = current().notify
    if callback:
        callback(name, frame, total)
