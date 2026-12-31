# Studio API and operations

## Architecture

The default UI starts one asynchronous analysis per submission. FastAPI handles multipart parsing, then the synchronous submit route streams the upload into a temporary directory on a thread-pool worker. It moves the file into the shared pipeline directory without copying the media a second time. The bounded worker performs FFprobe validation, FFmpeg extraction, sampled MediaPipe tracking, Silero activity detection, one Whisper pass, acoustic measurements and coaching. A context variable keeps language, mode, neutral calibration and progress isolated by request. Temporary media is released before the content provider runs. Detector state is per clip. Verified model bytes and one locked Whisper instance are reused. Switching model size replaces the cached instance. Sequential vision and ASR limit concurrent pressure on smaller machines.

Use one Uvicorn process. In-memory jobs, locks and cancellation are process-local. The default capacity is one analysis, shared with the synchronous routes and follow-up coaching. Busy requests return 429. A crash loses in-flight jobs. Use process isolation, authenticated identities, request quotas, encrypted transport, a durable queue and deployment-specific retention controls before multi-user hosting.

## API contract

Both historical endpoints remain. See [README](../README.md) for curl examples and [OpenAPI](http://127.0.0.1:8000/docs) when running. The studio sends Authorization with a Bearer value consisting of two randomly generated UUIDs. A SHA-256 digest scopes job and session ownership. Do not put the key in a URL or share it in screenshots. Only use a trusted backend. Health, synchronous analysis, settings and the verified browser face model are accessible without the key.

| Route | Behavior |
| --- | --- |
| POST /jobs | Multipart file, session_type audio/video/jam, mode fast/balanced/accuracy, language auto or short language code, review and calibrate booleans, optional topic and integer target_duration. Returns 202 and id. |
| GET /jobs/{id} | state, message, frame and approximate total when available. On completion report contains the validated Report, model_config_used and stage_seconds. Terminal states are completed, failed and cancelled. |
| DELETE /jobs/{id} | Signals cancellation. Active FFmpeg, inference and network calls must return or time out before cleanup. Deleting a finished job releases it. |
| GET /quality/face.task | Verified local face asset for in-browser preflight. No webcam images are uploaded during preflight. Missing assets disable only this check. |
| POST /sessions | JSON with job, transcripts (default false) and optional day 1–7. Copies an owned completed report. Duplicate saves of the same job are idempotent. |
| GET /sessions and GET /sessions/{id} | Summary list and saved report. Available to the owning key over loopback. |
| DELETE /sessions/{id} and DELETE /sessions?confirm=true | Delete one report or clear the owner's history. The browser requests confirmation. |
| POST /coach | JSON with source job or history, key and either question (up to 500 characters) or edit (10 words minimum, 10,000 characters maximum). Returns advice and a server-selected evidence string by validated index, or a separate edited content review. The original report remains immutable. |

The browser polls approximately every 900 ms. Processing stages are measured server-side. Stage costs include upload handling after multipart parsing, while processing_time starts inside the pipeline. Completed jobs expire after JOB_TTL_SECONDS (default 900). No progress percentage is guessed. The dashboard retains local media in memory for playback until replaced or the page closes. A history report has no media. A 404 can mean wrong browser key, expiry or server restart. Reopen a saved report to use the coach after job expiry.

### Example with PowerShell

Start both servers as in README. From a repository-root terminal with a practice file, submit a fast measurement-only take. This example saves no history.

```powershell
$base = "http://127.0.0.1:8000"
$key = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
$headers = @{ Authorization = "Bearer $key" }
$job = curl.exe -sS -H "Authorization: Bearer $key" -F "file=@practice.mp4" -F "session_type=jam" -F "mode=fast" -F "target_duration=60" -F "review=false" "$base/jobs" | ConvertFrom-Json
if (!$job.id) { throw $job.detail }
do {
    Start-Sleep -Seconds 1
    $status = Invoke-RestMethod "$base/jobs/$($job.id)" -Headers $headers
    Write-Host $status.message
} while ($status.state -eq "running")
if ($status.state -eq "completed") { $status.report.audio_metrics }
```

## Privacy and limits

History defaults off. SQLite stores reports under backend/private/sessions.sqlite3 unless SESSION_DB is set. The file is unencrypted. Restrict access with operating-system permissions. Metrics-only saves retain topics, derived measurements, timestamps, numeric language ratings, warnings, technical model settings and deterministic observations. They omit transcript, repeated words, individual filler phrases, text corrections, provider commentary, written exercises and draft. Written feedback and transcript storage require explicit opt-in. Even with history off, the short-lived job retains the report in server memory. Up to ten validated coach responses per active job are reused by exact request. Edits and follow-up responses are excluded from saved reports and exports. A server restart clears in-memory jobs.

Local storage keeps the browser key, theme, options, favorite topics, focus categories and exercise completions. Recent topics come from saved JAM history. Disabling history hides stored reports. Use Clear history before clearing site data or switching between localhost and 127.0.0.1. Losing the key prevents access to prior records through the UI. Stored favorites and exercise progress are independent of history. Avoid shared browser profiles and protect the machine. A local bearer key provides separation between profiles, without a login or protection against a compromised browser.

Set LOCAL_ONLY=true before startup for local inference. Without it, configured NVIDIA services can receive topic, text, questions and summary metrics. Treat questions and model output as sensitive. The content agent validates JSON and rating bounds, filters corrections against the transcript and rejects new numeric claims. The follow-up coach uses an evidence index, numeric guard and low temperature. These checks cannot establish semantic truth or guarantee that every answer cites the best evidence. The legacy audio agents remain accessible via Advanced settings and have a different response structure. Their confidence and personality field names are retained only for compatibility.

## Tuning and troubleshooting

| Symptom | Check |
| --- | --- |
| Several minutes of analysis | Inspect the live stage. Local Ollama can dominate on CPU. Clear Include AI content review or use Settings to change the default. For a quick recording choose Fast, which uses base, beam 1 and 2 fps by default. Balanced uses small, beam 3 and 4 fps. Accuracy uses small, beam 5 and 8 fps. Opt into a larger cached model via WHISPER_ACCURACY only on capable hardware. |
| Model not found | Run backend/scripts/download_models.py. Allow initial Whisper downloads or supply local directories. HF_HUB_OFFLINE=1 needs cached weights. WHISPER_DEVICE=cpu forces int8. Automatic CUDA loading uses supported CTranslate2 precision with a CPU fallback at initialization. GPU operation was not tested. |
| Missing speech or inaccurate timestamps | Check language, gain and noise. Preserve original energy. WORD_TIMESTAMPS controls Whisper word alignment. WHISPER_VAD optionally filters transcription, separate from measurement VAD. No-speech threshold and beam width are configurable. Word timestamps may be approximate or unavailable. Filler and pace rubrics target English. |
| Preflight unavailable | Allow browser camera and microphone access on localhost or HTTPS. Face preflight needs its model and local WebAssembly. Noise uses the quietest brief sample and includes speech unless you pause. Keep a neutral pose during the first two seconds if calibration is enabled. |
| No total score | Inspect notes and coverage. Missing signals never become zero-valued skills. Camera direction represents head orientation only. A cropped speaker, multiple faces, insufficient speech or missing text review can prevent a total. |
| Slow first retrieval | Chroma may download embeddings on first use. RAG_BACKEND=keyword skips Chroma. The dedicated versioned practice collection stores only curated guidance. Documents are upserted when text or metadata changes. RAG_MAX_DISTANCE defaults to 1.25 in the Chroma collection distance units. Validate it with the chosen embedding before relying on ranking. |
| Video rejected | Use a supported container, genuine decodable streams and configured size and duration limits. Check ffprobe and ffmpeg on PATH. Previews depend on the browser's codec support. Audio jobs support WAV, WebM, MP3, OGG, FLAC and M4A up to 50 MiB and the configured time limit. |
| Browser cannot reach server | Use the same browser origin across sessions. Default development origins are localhost and 127.0.0.1 on ports 5173 and 5174. Restart Vite after changing VITE_API_BASE_URL. Restart Uvicorn after backend or environment changes. |
| PDF output | Select Save PDF and the browser's Save as PDF destination. Use A4, default scale and no browser headers. The report includes all analysis tabs, event details and seven days of exercises. Use JSON for machine-readable data. |
