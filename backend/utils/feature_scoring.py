"""Compatibility projections. All scores are points, never probabilities."""

import math


def unit(x: float) -> float:
    return max(0.0, min(1.0, x)) if math.isfinite(x) else 0.0


def pace_fit(wpm: float, low=105.0, high=170.0) -> float:
    return unit(min(wpm / low, high / wpm)) if wpm > 0 else 0.0


def delivery_score(wpm: float, loudness: float, pause_ratio: float) -> float:
    if not wpm or pause_ratio >= 1:
        return 0.0
    # Saturate openSMILE loudness at the legacy 'medium-high' threshold.
    return round(40 * pace_fit(wpm) + 40 * unit(loudness / 0.5) + 20 * unit(1 - pause_ratio), 2)


def communication_score(features):
    return round(
        60 * pace_fit(features.get("speech_rate") or 0) + 40 * unit(1 - features.get("pause_ratio", 1)),
        2,
    )


def confidence_score(features):
    return features.get("delivery_index", communication_score(features))
