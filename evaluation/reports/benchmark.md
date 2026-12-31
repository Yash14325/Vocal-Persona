# Local benchmark · 27 December 2026

Windows, Python 3.11, CPU inference with cached Whisper weights. The reviewed dd59bf7 tree and candidate used the same FFmpeg generator, flite slt voice, 20-word English prompt and 12-second, 320 × 180 black video at 10 fps. Each mode ran twice in a fresh process, first cold then warm. The harness pre-imported Python packages. No coaching calls in this table. Times are seconds. One run per condition is a smoke comparison, insufficient to establish a speedup.

| Build | Vision | Whisper load | ASR including load | Audio including ASR | Total | Peak MiB | WER | CER |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline cold | 3.326 | 1.899 | 4.681 | 8.273 | 11.766 | 660.1 | 0 | 0 |
| Baseline warm | 2.254 | cached | 2.772 | 2.823 | 5.219 | 702.9 | 0 | 0 |
| Balanced cold | 3.080 | 2.000 | 4.605 | 7.873 | 11.156 | 659.4 | 0 | 0 |
| Balanced warm | 2.212 | cached | 2.606 | 2.661 | 5.047 | 678.2 | 0 | 0 |
| Fast cold | 2.175 | 2.010 | 2.984 | 6.255 | 8.672 | 480.0 | .05 | .0367 |
| Fast warm | 1.214 | cached | .903 | .970 | 2.344 | 520.1 | .05 | .0367 |
| Accuracy cold | 5.196 | 2.089 | 4.849 | 8.154 | 13.500 | 661.6 | 0 | 0 |
| Accuracy warm | 4.228 | cached | 2.954 | 3.012 | 7.391 | 702.2 | 0 | 0 |

Post-ASR audio cost by subtraction was 3.592 / 0.051 seconds for the baseline and 3.268 / 0.055 for Balanced. Agent work without the LLM rounded to 0.000 seconds. The peak is the Python process high-water working set, excluding child processes and Ollama. WER and CER use case-folded, punctuation-stripped text. Fast had one word edit. This sample cannot establish general transcription quality.

A separate Balanced cold run with keyword retrieval and live local llama3:8b produced a validated response. The Ollama call took 96.948 s, the entire agent stage 99.137 s and total analysis 110.328 s. Peak Python working set was 674.6 MiB. There is no paired live-provider baseline. Review time varies with model, prompt, memory pressure and hardware. Disable AI review to isolate measurements. Hosted NIM was tested with doubles only.

## Fundamental frequency

Eight two-second synthetic tones with controlled harmonics. Warm estimator elapsed time and mean absolute error on voiced fixtures follow. See [pitch.py](../benchmarks/pitch.py) for generation, exclusions and calculation.

| Estimator | Time (s) | MAE (Hz) |
| --- | ---: | ---: |
| Baseline strongest piptrack peak | .0229 | 31.7548 |
| YIN | .0365 | .3602 |
| YIN with lag agreement and octave filtering | .0366 | .3602 |
| pYIN | 1.2073 | .4165 |

YIN kept the small synthetic error at much lower cost than pYIN. This is the reason for choosing it. Natural breathiness, subharmonics and background speech still need validation.

## Sampling

Six-second, 12 fps still-image video from Matplotlib's public Grace Hopper fixture. The first Fast pass took 1.953 s including cold initialization. Further passes recreated tracking state, using cached model bytes.

| Mode | Frames | Seconds | Yaw / pitch / roll in degrees |
| --- | ---: | ---: | --- |
| Fast | 12 | 1.027 | 0.491 / 5.778 / −3.052 |
| Balanced | 24 | 1.667 | 0.492 / 5.783 / −3.050 |
| Accuracy | 48 | 2.858 | 0.496 / 5.786 / −3.051 |

Every sampled frame on this static input yielded a usable forward orientation. Maximum mean-angle difference from the 8 fps pass was 0.008°. This measures agreement on one image. It cannot validate absolute angles, dynamic motion, framing diversity, gesture recall or event timing. Matrix fixtures check signed rotations at −35°, −10°, 0°, 15° and 45° independently for the three axes.

## Reproduction

From repository root in PowerShell, with the local models described in README and FFmpeg including flite, run the following. The profiling harness is also compatible with a separate clean checkout of dd59bf7 when run by absolute path from its backend directory.

```powershell
Set-Location backend
$env:LOCAL_ONLY="true"
$env:HF_HUB_OFFLINE="1"
$env:RAG_BACKEND="keyword"
foreach ($mode in "balanced","fast","accuracy") {
  $env:ANALYSIS_MODE=$mode
  ..\.venv\Scripts\python.exe ..\evaluation\benchmarks\profile_pipeline.py
}
..\.venv\Scripts\python.exe ..\evaluation\benchmarks\pitch.py
..\.venv\Scripts\python.exe ..\evaluation\benchmarks\sampling.py
# Optional live local coaching
$env:ANALYSIS_MODE="balanced"
$env:PROFILE_OLLAMA="1"
..\.venv\Scripts\python.exe ..\evaluation\benchmarks\profile_pipeline.py
```

No consented human evaluation corpus was supplied. Reference-based field accuracy and human coach agreement are unverified. See [evaluation protocol](../README.md).
