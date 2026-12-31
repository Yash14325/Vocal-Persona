"""Run from backend with python ../evaluation/benchmarks/profile_pipeline.py. Synthetic input only."""

import os, sys, time, json, subprocess, tempfile, ctypes, re
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))
from video_analysis import pipeline, audio, vision
import speech_to_text
from agents import jam


def peak():
    if sys.platform == "win32":
        counters = (ctypes.c_size_t * 10)()
        ctypes.windll.psapi.GetProcessMemoryInfo(
            ctypes.c_void_p(-1), ctypes.byref(counters), ctypes.sizeof(counters)
        )
        return round(counters[2] / 2**20, 1)
    import resource

    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1)


def timed(obj, key, name):
    original = getattr(obj, key)

    def wrapper(*args, **kwargs):
        t = time.perf_counter()
        try:
            return original(*args, **kwargs)
        finally:
            times[name] = round(time.perf_counter() - t, 3)

    setattr(obj, key, wrapper)


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            new.append(min(new[-1] + 1, row[j] + 1, row[j - 1] + (x != y)))
        row = new
    return row[-1]


text = "Reading books helps me learn new ideas. I read a book every evening and share my favorite stories with friends."
live = os.getenv("PROFILE_OLLAMA") == "1"
if not live:
    jam.ContentEvaluationAgent.evaluate = lambda *_: (None, None)
else:
    assert jam.settings.local_only
    timed(jam, "ollama", "ollama")
timed(speech_to_text, "WhisperModel", "load")
timed(audio, "transcribe_audio", "transcription_incl_load")
timed(vision, "measure", "vision")
timed(audio, "analyze", "audio_incl_asr")
timed(pipeline, "run_agents", "agents")
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "spoken.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=s=320x180:r=10:d=12",
            "-f",
            "lavfi",
            "-i",
            f"flite=text='{text}':voice=slt",
            "-af",
            "apad",
            "-t",
            "12",
            str(path),
        ],
        check=True,
        timeout=30,
    )
    for _ in range(1 if live else 2):
        times = {}
        with path.open("rb") as source:
            r = pipeline.process(source, None, 60)
        clean = lambda s: re.sub(r"[^a-z ]", "", s.lower())
        a, b = clean(text), clean(r.transcript)
        times.update(
            total=r.processing_time,
            peak_mib=peak(),
            wer=distance(a.split(), b.split()) / len(a.split()),
            cer=distance(a, b) / len(a),
            words=r.audio_metrics.word_count,
            mode=os.getenv("ANALYSIS_MODE", "balanced"),
            provider=r.provider,
        )
        print(json.dumps(times), flush=True)
