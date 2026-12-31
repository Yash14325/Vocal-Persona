# Technical audit · 27 December 2026

The initial checkout was clean on feature/multimodal-jam-coach at ff2a04c. A tree diff against the reviewed merge dd59bf7c6083b3cf96b8c7fba39b07f43969414a was empty. Work proceeds on feature/coaching-platform. No .env was present. Ignored environments, model assets, caches, running processes and logs were kept out of the source changes.

## Baseline before edits

Python 3.11, Windows, local FFmpeg and model bundles. pip check passed. pytest reported 30 passed, 1 skipped (opt-in Ollama) and 19 warnings in 110.39 seconds with TEST_WHISPER=1, cached Whisper, hosted key disabled and Ollama pointed at an unavailable loopback port. There were no failures. Eleven original RAG and evaluation script tests return booleans, so pytest success alone does not establish their assertions. Frontend lint and build passed. Initial JS chunks were 262.65 and 470.21 kB. A first synthetic 12 s video took 29.0 s cold and 5.83 s warm excluding hosted inference. See evaluation reports for repeat runs.

## Findings

* App and ConfidenceScore auto-scaled values ≤1. Legacy openSMILE loudness was unbounded and the feature scoring helpers added 10 points even at maximum. Fast speech could only help. These are delivery heuristics. No psychological conclusions are supported.
* api:app dispatches /analyze via record_audio and link.run_pipeline, and /analyze-video via video_analysis.pipeline. Both already have CPU transcription and Silero. Audio and video used different counting paths. The latter included recording setup and trailing silence in pause events. piptrack selected the loudest partial. The API contained word and segment timestamps absent from frontend types.
* The original scoring code applied an unexplained 600 multiplier and ten free posture points. The camera transform used signed image axes but lacked neutral calibration and hysteresis. Cropped, missing and multiple faces need separate treatment. Timestamp sampling, FFmpeg restrictions, asset hashes, temporary directories and request-scoped VIDEO trackers are useful and should remain.
* The original audio orchestrator used three sequential model calls plus a report. JAM batches content but waits for a full response. No stage visibility, cancellation, stored comparisons or safe follow-up context existed. Public hosted inputs must exclude raw media and landmarks. The old knowledge base contains unsupported personality and hormone claims. In-memory Chroma repeatedly indexed on startup. Keep optional eval and Guardrails separate from the hot path.
* Vite, React 19, Tailwind 4 and Recharts already support the UI. There were duplicate inactive recorder and score components, nonfunctional audio share/download buttons, inconsistent design and no recording preflight. Core analysis already used indeterminate loading, so no simulated progress is needed.
* A historical backend/temp_audio.webm and FAISS artifacts are tracked in the baseline. They were not read for evaluation or removed. Review provenance before redistribution. Heavy Torch, Torchaudio, legacy evaluation and Guardrails packages are unnecessary for the standard CI subset. No multi-user authentication exists.
