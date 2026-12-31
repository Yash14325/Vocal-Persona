"""Compare sampling costs on the same Matplotlib public image, without identity analysis."""

import json, sys, subprocess, tempfile, time
from pathlib import Path
import matplotlib

sys.path.insert(0, str(Path.cwd()))
from video_analysis import media, vision
from video_analysis.runtime import Options, using
from video_analysis.visual_features import summarize

photo = Path(matplotlib.get_data_path()) / "sample_data" / "grace_hopper.jpg"
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "fixture.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-loop",
            "1",
            "-i",
            str(photo),
            "-t",
            "6",
            "-r",
            "12",
            "-pix_fmt",
            "yuv420p",
            str(path),
        ],
        check=True,
    )
    info = media.probe(path)
    for mode in ("fast", "fast", "balanced", "accuracy"):
        with using(Options(mode=mode)):
            start = time.perf_counter()
            warnings = []
            rows, available = vision.measure(path, info, warnings)
            v, p, g = summarize(rows, info.duration, available, warnings)
            print(
                json.dumps(
                    dict(
                        mode=mode,
                        elapsed_s=round(time.perf_counter() - start, 3),
                        samples=len(rows),
                        coverage=v.coverage_pct,
                        facing=v.camera_facing_pct,
                        yaw=v.yaw_deg,
                        pitch=v.pitch_deg,
                        roll=v.roll_deg,
                    )
                ),
                flush=True,
            )
