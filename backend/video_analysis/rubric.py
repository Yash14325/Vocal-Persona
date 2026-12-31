"""Versioned practice targets. These are adjustable exercises, not population norms."""

import os
from dataclasses import dataclass
from utils.feature_scoring import unit


@dataclass(frozen=True)
class Rubric:
    fluent_per_100: float = float(os.getenv("FLUENCY_GOAL", "2"))
    review_per_100: float = float(os.getenv("FLUENCY_REVIEW", "12"))
    pace_low: float = float(os.getenv("PACE_MIN", "105"))
    pace_high: float = float(os.getenv("PACE_MAX", "170"))
    pitch_range: float = float(os.getenv("PITCH_RANGE_ST", "4"))
    level_sd: float = float(os.getenv("LEVEL_SD_DB", "4"))
    pause: float = float(os.getenv("PAUSE_SECONDS", "0.3"))
    long_pause: float = float(os.getenv("LONG_PAUSE_SECONDS", "2"))
    time_margin: float = float(os.getenv("TIME_MARGIN", "0.05"))
    speech_goal: float = float(os.getenv("SPEECH_GOAL", "0.65"))
    coverage: float = float(os.getenv("MIN_SCORE_COVERAGE", "50"))

    def __post_init__(self):
        if not (
            0 <= self.fluent_per_100 < self.review_per_100
            and 0 < self.pace_low < self.pace_high
            and 0 < self.pause < self.long_pause
            and min(self.level_sd, self.pitch_range) > 0
            and 0 < self.coverage <= 100
            and 0 < self.speech_goal <= 1
            and 0 <= self.time_margin < 1
        ):
            raise ValueError("Invalid coaching thresholds")

    def fluency(self, events: int, words: int) -> float:
        return 100 * unit(
            (self.review_per_100 - events * 100 / words) / (self.review_per_100 - self.fluent_per_100)
        )


rubric = Rubric()
