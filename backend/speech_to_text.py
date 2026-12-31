"""One active Whisper model. Switching modes releases the previous model before loading."""

import os
from threading import Lock
import ctranslate2
from faster_whisper import WhisperModel
from video_analysis.runtime import current, stage

_lock = Lock()
_loaded = None
_name = None


def _model(name: str):
    global _loaded, _name
    if _loaded is None or _name != name:
        stage("Loading transcription model")
        _loaded = None
        cuda = os.getenv("WHISPER_DEVICE", "auto") != "cpu" and ctranslate2.get_cuda_device_count() > 0
        if cuda:
            try:
                compute = (
                    "float16"
                    if "float16" in ctranslate2.get_supported_compute_types("cuda")
                    else "int8_float32"
                )
                _loaded = WhisperModel(name, device="cuda", compute_type=compute)
            except (RuntimeError, ValueError, OSError):
                _loaded = None
        if _loaded is None:
            _loaded = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=4)
        _name = name
    return _loaded


def transcribe_audio(audio_file: str) -> dict:
    opts = current()
    with _lock:
        model = _model(opts.model)
        stage("Transcribing speech")
        segments, _ = model.transcribe(
            audio_file,
            language=None if opts.language == "auto" else opts.language,
            word_timestamps=os.getenv("WORD_TIMESTAMPS", "true").lower() == "true",
            beam_size=opts.beam,
            vad_filter=os.getenv("WHISPER_VAD", "false").lower() == "true",
            no_speech_threshold=float(os.getenv("NO_SPEECH_THRESHOLD", "0.6")),
            temperature=0.0,
        )
        data, words = [], []
        for seg in segments:
            stage("Transcribing speech")
            data.append({"text": seg.text.strip(), "start": seg.start, "end": seg.end})
            words.extend(
                {"word": w.word.strip(), "start": w.start, "end": w.end}
                for w in seg.words or []
                if w.word.strip()
            )
    return {
        "transcript": " ".join(s["text"] for s in data).strip(),
        "segments": data,
        "word_segments": words,
    }
