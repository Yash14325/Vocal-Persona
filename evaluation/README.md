# Evaluation protocol

Store private media, annotations and report exports **outside Git** in an access-controlled directory. Use the manifest and annotation templates in [annotations](annotations). The empty datasets directory is for local experiments. Do not commit recordings, names, transcripts or bearer keys. Obtain informed consent covering the specific analyses, storage period, transcript sharing and deletion procedure before including a recording. Use local inference unless consent covers the configured provider. Record consent separately under a pseudonymous ID.

Recruit across accents, genders, pace, microphone quality, lighting, background noise, seated and standing presentation, framing, pitch registers, camera angles, portrait and landscape. Include occlusions, deliberate hesitations, natural repetitions, long silence, motion and no-face cases. Record conditions in the private manifest. Assign each speaker and recording to one split before any tuning. Freeze the rubric, ASR and prompt settings on tuning data. Change nothing based on evaluation data. Use two independent reviewers and resolve disagreements before unblinding build labels.

Copy manifest.example.json outside the repository. Set distinct nonempty speaker_id and recording_id, consent true, split tuning or evaluation and paths relative to the manifest. Each version maps to one or more complete exported reports for the same media. Use identical language, device, model, calibration and mode across repeats. Collect fresh runs for repeatability. Compare the baseline with the candidate on the exact same files. Do not treat a v1 rescore of v2 features as a complete historical rerun.

* Supply a verbatim transcript including hesitations and a reference WPM based on full duration. Text is case-folded, word characters retained and whitespace collapsed. WER and CER are edit distances divided by reference length. CER includes spaces.
* Mark pauses inside speech only. Use seconds from media start. Each pause has start and end. Clear and possible fillers additionally have label, the lower-case phrase. For timeline events use category as label. Event matching is greedy, one to one by smallest absolute onset difference within 0.5s. Duration error is calculated over matches only. Missing timings invalidate timed filler comparisons. Empty lists mean reviewed and absent. Null means unannotated.
* Frames have time, visible (face detected), facing (forward, left, right, down or up), yaw, pitch and roll in displayed-image degrees. Use measured camera-relative angles or a calibrated rig. Positive means image right, down and clockwise, respectively. For calibrated runs subtract the neutral reference. Match nearest available sample within 0.25s. Report matched count and coverage alongside accuracy. Missing observations have no angle and are excluded. Older reports without samples require offline instrumentation for these comparisons.
* Score each category from 0 to 100 with the frozen coaching rubric. Enter scores, overall_score and unavailable category names. Review text categories for relevance, organization, grammar and clarity. Anchor 0 at missing or obstructive evidence for an assessed task, 50 at partial fulfillment and 100 at full fulfillment. Leave unassessable categories null. Agreement is reported as absolute differences. Repeatability compares subsequent scores with the first. Check for nonzero effective weights on absent metrics.
* Under feedback, use the same build names as the manifest. Give each independently reviewed atomic statement a row with boolean supported, relevant, actionable and consistent fields. Check evidence against the transcript and signals, distinguish suggestions from assertions, and rate consistency across repeated outputs. Leave unknown fields null. Unsupported rate is the complement of the supported fraction of judged claims.

Run from repository root. Omit --split to evaluate the held-out data. Results include each recording and per-version unweighted macro means of defined values. Review sample counts and missing data before interpreting them. Evaluate subgroups with separate manifests keeping the same split. Treat numeric results on small groups as exploratory.

```powershell
$manifest="C:\private\vocal-persona\manifest.json"
foreach ($area in "audio","video","scoring","feedback") {
  .\.venv\Scripts\python.exe ".\evaluation\evaluate_$area.py" $manifest --split tuning
}
```

See [measured results and limitations](reports/benchmark.md). Human-annotated WER, CER, event precision and recall, filler F1, duration and WPM errors, pose accuracy, real-world landmark coverage, coach agreement and feedback support rates remain unknown.
