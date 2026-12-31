"""Heuristic rubric. Evidence availability determines the denominator."""

from statistics import mean

from .rubric import rubric
from .runtime import current
from utils.feature_scoring import pace_fit
from .config import settings
from .schemas import Audio, Breakdown, Content, Posture, Visual


def score(
    audio: Audio,
    visual: Visual,
    posture: Posture,
    content: Content | None,
    duration: float,
    target: int,
    *,
    version: str = "2.0",
    kind: str | None = None,
) -> dict:
    if version not in ("1.0", "2.0"):
        raise ValueError("Unknown rubric")
    legacy = version == "1.0"
    kind = kind or current().kind
    if duration <= 0 or target <= 0:
        raise ValueError("Positive recording and target durations required")
    categories = {}
    ratings = content.ratings if content else None
    if ratings:
        text = ratings.model_dump(
            exclude={"sentence_clarity", "grammar", "vocabulary"}, exclude_none=True
        )
        categories["content"] = (
            mean(text.values()),
            ", ".join(f"{k.replace('_', ' ')} {v:g}" for k, v in text.items()),
        )
    else:
        categories["content"] = (None, "No validated content review.")
    enough = (audio.word_count or 0) >= 10 and (audio.speaking_duration or 0) >= 3
    if enough and audio.filler_count is not None and audio.repeated_words is not None:
        count = audio.filler_count + len(audio.repeated_words)
        categories["fluency"] = (
            100 - 600 * count / audio.word_count if legacy else rubric.fluency(count, audio.word_count),
            f"{audio.filler_count} clear fillers and {len(audio.repeated_words)} immediate repeats across {audio.word_count} words.",
        )
    else:
        categories["fluency"] = (None, "Needs ten transcribed words and three seconds of speech.")
    if (
        enough
        and audio.wpm is not None
        and audio.loudness_sd_db is not None
        and audio.pitch_sd_hz is not None
    ):
        variety = min(1, max(audio.pitch_sd_hz / 15, audio.loudness_sd_db / 4))
        delivery = 80 - max(0, 105 - audio.wpm, audio.wpm - 170) + 20 * variety
        if not legacy:
            modulation = min(
                1,
                max(
                    (audio.pitch_range_st or 0) / rubric.pitch_range,
                    audio.loudness_sd_db / rubric.level_sd,
                ),
            )
            delivery = 50 * (pace_fit(audio.wpm, rubric.pace_low, rubric.pace_high) + modulation)
        categories["vocal_delivery"] = (
            delivery,
            f"{audio.wpm:g} WPM, pitch range {audio.pitch_range_st} semitones, level SD {audio.loudness_sd_db:g} dB."
            if audio.pitch_range_st is not None and not legacy
            else f"{audio.wpm:g} WPM, pitch SD {audio.pitch_sd_hz:g} Hz, level SD {audio.loudness_sd_db:g} dB.",
        )
    else:
        categories["vocal_delivery"] = (None, "Needs a measurable pace, pitch and level variation.")
    facing = visual.camera_facing_pct
    categories["camera_facing"] = (
        facing,
        f"Facing the camera in {facing:g}% of usable samples. Head direction only."
        if facing is not None
        else "Insufficient single-face orientation evidence.",
    )
    stable = posture.stability_pct
    categories["body_language"] = (
        min(100, stable + 10) if legacy and stable is not None else stable,
        f"{stable:g}% stable shoulder tracking. Gestures are unscored."
        if stable is not None
        else "Insufficient unambiguous shoulder tracking.",
    )
    categories["clarity"] = (
        (
            mean([ratings.sentence_clarity, ratings.grammar, ratings.vocabulary]),
            f"Sentence clarity {ratings.sentence_clarity:g}, grammar {ratings.grammar:g}, vocabulary {ratings.vocabulary:g}.",
        )
        if ratings
        else (None, "No validated language review.")
    )
    if audio.speech_detection == "detected" and audio.speaking_duration is not None:
        error = abs(duration - target) / target
        use = audio.speaking_duration / duration
        categories["time_management"] = (
            100 - 100 * max(0, error - 0.05) - 100 * max(0, 0.65 - use),
            f"{audio.speaking_duration:g}s of speech in {duration:.1f}s, target {target}s.",
        )
    else:
        categories["time_management"] = (None, "Less than three seconds of detected speech.")
    if kind != "jam":
        categories["time_management"] = (None, "No timed JAM target in this mode.")
    elif not legacy and categories["time_management"][0] is not None:
        timing = min(
            1,
            (1 + rubric.time_margin) * target / duration,
            duration / (target * (1 - rubric.time_margin)),
        )
        categories["time_management"] = (
            100 * timing * min(1, use / rubric.speech_goal),
            categories["time_management"][1],
        )
    weights = dict(
        zip(categories, (25, 20, 15, 10, 10, 10, 10) if legacy else settings.weights, strict=True)
    )
    if kind == "audio":
        for key in ("camera_facing", "body_language"):
            categories[key] = (None, "Audio only.")
            weights[key] = 0
    if kind != "jam":
        weights["time_management"] = 0
        total = sum(weights.values())
        weights = {k: 100 * v / total if total else 0 for k, v in weights.items()}
    scores = {
        k: round(min(100, max(0, v)), 2) if v is not None else None for k, (v, _) in categories.items()
    }
    coverage = min(100, round(sum(weights[k] for k, v in scores.items() if v is not None), 6))
    breakdown = {
        k: Breakdown(
            score=v,
            source="language_review" if k in {"content", "clarity"} else "measurement",
            weight=weights[k],
            effective_weight=round(weights[k] * 100 / coverage, 2) if coverage and v is not None else 0,
            evidence=categories[k][1],
        )
        for k, v in scores.items()
    }
    overall = None
    if (
        coverage >= (50 if legacy else rubric.coverage)
        and enough
        and (legacy or sum(v is not None and weights[k] > 0 for k, v in scores.items()) >= 2)
    ):
        overall = round(sum(v * weights[k] for k, v in scores.items() if v is not None) / coverage, 1)
    return {
        "scoring_version": version,
        "reliability": "limited"
        if not enough or (audio.clipping_pct or 0) > 1
        else "partial"
        if coverage < 80 or audio.word_count < 30
        else "supported",
        "scores": scores,
        "score_breakdown": breakdown,
        "analysis_coverage": coverage,
        "overall_score": overall,
    }
