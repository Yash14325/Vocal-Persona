"""Audio evidence. All timestamps are seconds from recording start."""

import logging
import re
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from speech_features import speech_intervals
from speech_to_text import transcribe_audio

from .schemas import Audio, Filler, Interval, Segment, Window, Word

from .runtime import stage, Cancelled
from .rubric import rubric

SR = 16000
logger = logging.getLogger(__name__)


def language_metrics(text: str, words: list[Word]) -> tuple[list[Filler], list[str]]:
    tokens = text.split()
    clean = [re.sub(r"[^a-z']", "", t.lower()) for t in tokens]
    timed = len(tokens) == len(words) and all(
        t == re.sub(r"[^a-z']", "", w.word.lower()) for t, w in zip(clean, words)
    )
    skip = 0
    fillers = []
    repeats = []
    for i, t in enumerate(clean):
        if i and t and t == clean[i - 1]:
            repeats.append(t)
        if i < skip:
            continue
        length = 1
        clear = bool(re.fullmatch(r"u+m+|u+h+|e+r+|h+m+|a+h+", t))
        pair = " ".join(clean[i : i + 2])
        if pair in {"you know", "i mean"}:
            length = 2
        elif not clear and t not in {"basically", "actually", "like", "so", "well", "literally"}:
            continue
        # Only flag lexical terms when detached by punctuation or a pause.
        last = i + length - 1
        detached = tokens[last].endswith((",", "...", "—")) or (
            timed and last + 1 < len(words) and words[last + 1].start - words[last].end >= 0.35
        )
        detached |= i > 0 and (tokens[i - 1].endswith(",") or clean[i - 1] == t)
        if (
            t == "like"
            and i
            and clean[i - 1] in {"i", "we", "they", "you", "would", "really"}
            and not tokens[i - 1].endswith(",")
        ):
            continue
        if not clear and not detached:
            continue
        skip = last + 1
        fillers.append(
            Filler(
                phrase=pair if length == 2 else t,
                kind="clear" if clear else "possible",
                start=words[i].start if timed else None,
                end=words[last].end if timed else None,
                index=i,
                length=length,
            )
        )
    return fillers, repeats


def db(samples: np.ndarray) -> float:
    return round(float(10 * np.log10(max(1e-12, np.mean(samples**2)))), 2)


def voiced_pitch(y: np.ndarray, hop: int) -> np.ndarray:
    """YIN plus lag agreement. Process bounded blocks with overlap at boundaries."""
    padded = np.pad(y, 512)
    result = []
    for start in range(0, len(y) + 1, hop * 250):
        stage("Measuring pitch and energy")
        part = padded[start : start + hop * 249 + 1024]
        pitch = librosa.yin(
            part, sr=SR, fmin=70, fmax=400, frame_length=1024, hop_length=hop, center=False
        )
        frames = librosa.util.frame(part, frame_length=1024, hop_length=hop).T
        lags = np.rint(SR / np.nan_to_num(pitch, nan=100.0)).astype(int)
        x = frames[:, 256:768]
        z = np.take_along_axis(frames, np.arange(256, 768)[None, :] + lags[:, None], axis=1)
        agreement = np.sum(x * z, axis=1) / np.maximum(
            1e-9, np.linalg.norm(x, axis=1) * np.linalg.norm(z, axis=1)
        )
        result.extend(np.where((agreement >= 0.6) & (pitch > 70) & (pitch < 400), pitch, np.nan))
    pitch = np.array(result)
    if len(pitch) > 2:
        # Suppress isolated octave jumps bracketed by similar observations.
        a, b, c = pitch[:-2], pitch[1:-1], pitch[2:]
        b[(abs(np.log2(a / c)) < 0.1) & (abs(np.log2(b / a)) > 0.8)] = np.nan
    return pitch


def analyze(
    path: Path | None, duration: float, warnings: list[str]
) -> tuple[Audio, str, list[Segment], list[Word]]:
    if path is None:
        warnings.append("No audio stream. Speech and content cannot be evaluated.")
        return Audio(), "", [], []
    if not np.isfinite(duration) or duration <= 0:
        raise ValueError("Positive recording duration required")
    y, _ = sf.read(path, dtype="float32")
    if not len(y):
        warnings.append("No decodable audio samples.")
        return Audio(), "", [], []
    stage("Detecting speech")
    speech = speech_intervals(y)
    mask = np.zeros(len(y), dtype=bool)
    pauses = []
    previous = 0.0
    for span in speech:
        mask[span["start"] : span["end"]] = True
        start = span["start"] / SR
        if previous and start - previous >= rubric.pause:
            pauses.append(Interval(start=previous, end=start))
        previous = span["end"] / SR
    initial = min(duration, speech[0]["start"] / SR) if speech else duration
    final = max(0, duration - previous) if speech else 0
    lengths = [p.end - p.start for p in pauses]
    active = min(duration, mask.sum() / SR)
    metrics = Audio(
        recording_duration=duration,
        initial_silence=round(initial, 3),
        final_silence=round(final, 3),
        internal_silence=round(max(0, duration - active - initial - final), 3),
        speech_coverage_pct=round(active * 100 / duration, 2),
        longest_pause=round(max(lengths), 3) if lengths else None,
        average_pause=round(float(np.mean(lengths)), 3) if lengths else None,
        pauses_per_minute=round(len(pauses) * 60 / duration, 2),
        speaking_duration=round(active, 3),
        silence_duration=round(duration - active, 3),
        pause_ratio=round(1 - active / duration, 4),
        pause_count=len(pauses),
        pauses=pauses,
        long_pause_count=sum(p.end - p.start >= rubric.long_pause for p in pauses),
        clipping_pct=round(100 * np.mean(abs(y) >= 0.999), 4),
        speech_detection="detected" if active >= 3 else "limited" if active else "none",
    )
    text, segments, words = "", [], []
    hop = 320
    if active:
        try:
            data = transcribe_audio(str(path))
            text = data["transcript"]
            for rows, model, output in [
                (data["segments"], Segment, segments),
                (data["word_segments"], Word, words),
            ]:
                for row in rows:
                    if 0 <= row["start"] <= row["end"] and row["start"] < duration:
                        output.append(model(**{**row, "end": min(row["end"], duration)}))
        except Cancelled:
            raise
        except Exception as exc:  # noqa: BLE001 - retain acoustic evidence on model or download failures
            logger.warning("Transcription unavailable (%s)", type(exc).__name__)
        if text:
            metrics.word_count = len(text.split())
            metrics.wpm = round(metrics.word_count * 60 / duration, 1)
            metrics.fillers, metrics.repeated_words = language_metrics(text, words)
            metrics.filler_count = sum(f.kind == "clear" for f in metrics.fillers)
            metrics.articulation_wpm = round(metrics.word_count * 60 / active, 1)
            metrics.fillers_per_minute = round(metrics.filler_count * 60 / duration, 2)
            metrics.possible_filler_count = len(metrics.fillers) - metrics.filler_count
        else:
            warnings.append(
                "Speech activity without usable transcription. Check the Whisper model and language."
            )
        metrics.energy_dbfs = db(y[mask])
        rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=hop)[0]
        indices = np.arange(len(rms)) * hop
        voiced = mask[np.minimum(indices, len(y) - 1)] & (rms > 1e-4)
        if voiced.any():
            metrics.loudness_sd_db = round(float(np.std(20 * np.log10(rms[voiced]))), 2)
        pitch = voiced_pitch(y, hop)
        voiced &= np.isfinite(pitch)
        metrics.voiced_pct = round(
            100 * voiced.sum() / max(1, mask[np.minimum(indices, len(y) - 1)].sum()), 2
        )
        if voiced.sum() >= 10:
            metrics.pitch_median_hz = round(float(np.median(pitch[voiced])), 2)
            lo, hi = np.percentile(pitch[voiced], [10, 90])
            metrics.pitch_range_st = round(float(12 * np.log2(hi / lo)), 2)
            metrics.pitch_mean_hz = round(float(pitch[voiced].mean()), 2)
            metrics.pitch_sd_hz = round(float(pitch[voiced].std()), 2)
        else:
            warnings.append("Too few voiced frames to estimate pitch.")
    else:
        warnings.append("No speech detected. Check the microphone and record again.")
    for start in range(0, len(y), 5 * SR):
        lo, hi = start / SR, min(duration, (start + 5 * SR) / SR)
        if hi - lo < 0.01:
            continue
        hz = None
        if active:
            part = pitch[voiced & (indices >= start) & (indices < start + 5 * SR)]
            if len(part) >= 10:
                hz = round(float(part.mean()), 2)
        count = sum(lo <= w.start < hi for w in words)
        metrics.windows.append(
            Window(
                start=lo,
                end=hi,
                pitch_hz=hz,
                energy_dbfs=db(y[start : start + 5 * SR]),
                wpm=round(count * 60 / (hi - lo), 1) if words and hi - lo >= 2 else None,
            )
        )
    rates = [p.wpm for p in metrics.windows if p.wpm is not None]
    if len(rates) >= 2:
        metrics.rate_sd_wpm = round(float(np.std(rates)), 1)
    return metrics, text, segments, words
