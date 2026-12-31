import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Mic,
  Video,
  UploadCloud,
  Timer,
  Square,
  RotateCcw,
  Pause,
  Play,
  X,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { videoSettings } from "@/api/backend";
import { useCapture } from "@/hooks/useCapture";
import { useFileUrl } from "@/hooks/useFileUrl";
import { useAnalysis } from "@/hooks/useAnalysis";
import { clock } from "@/lib/preferences";
import { Controls } from "../Workspace";
import { Quality, Waveform } from "./Quality";
import Classic from "./Classic";
import type { Options, Launch, JamReport, Limits } from "./types";

export default function JamStudio({
  launch,
  defaults,
  complete,
  start,
  topicTools,
}: {
  launch: Launch;
  defaults: Options;
  complete: (report: JamReport, file: File, job: string) => void;
  start: (v: Launch) => void;
  topicTools?: (topic: string, set: (t: string) => void) => ReactNode;
}) {
  const [limits, setLimits] = useState<Limits>({
    minimum: 5,
    maximum: 300,
    max_bytes: 209715200,
    local_only: false,
  });
  const [topic, setTopic] = useState(launch.topic || "");
  const [target, duration] = useState(launch.seconds || 60);
  const [prep, prepare] = useState(0);
  const [opts, options] = useState(defaults);
  const [file, setFile] = useState<File>();
  const [length, measured] = useState(0);
  const [error, fail] = useState("");
  const [drag, hover] = useState(false);
  const [classic, legacy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const url = useFileUrl(file);
  const { kind } = launch;
  const audio = kind === "audio",
    jam = kind === "jam";
  const max = audio
    ? Math.min(50 * 1048576, limits.max_bytes)
    : limits.max_bytes;
  const formats = audio
    ? ".wav,.webm,.mp3,.ogg,.flac,.m4a"
    : ".mp4,.mov,.avi,.webm,.mkv";
  const { run, job, cancel } = useAnalysis((r, id) => {
    if (file) complete(r, file, id);
  }, fail);
  const capture = useCapture(audio, choose, fail, max);
  const { phase, stream } = capture;
  const live = phase !== "idle";
  const busy = live || !!job;
  const reset = () => {
    choose();
    options(defaults);
    setTopic("");
    duration(60);
    prepare(0);
    legacy(false);
  };
  useEffect(() => {
    const abort = new AbortController();
    videoSettings(abort.signal)
      .then(setLimits)
      .catch(() => {});
    return () => abort.abort();
  }, []);
  function choose(next?: File) {
    fail("");
    measured(0);
    setFile(undefined);
    if (!next) return;
    if (
      !formats.split(",").some((ext) => next.name.toLowerCase().endsWith(ext))
    ) {
      fail("Unsupported file extension. Choose " + formats);
      return;
    }
    if (!next.size || next.size > max) {
      fail(
        "Choose a nonempty file up to " + Math.round(max / 1048576) + " MiB.",
      );
      return;
    }
    setFile(next);
  }
  const invalid =
    jam &&
    (target < limits.minimum ||
      target > limits.maximum ||
      !Number.isInteger(target));
  const tooLong =
    length > limits.maximum ||
    (!audio && length > 0 && length < limits.minimum);
  function submit() {
    if (!file || job) return;
    fail("");
    const form = new FormData();
    form.append("file", file);
    for (const [k, v] of Object.entries({
      mode: opts.mode,
      review: opts.review,
      calibrate: !audio && opts.calibrate,
      language: opts.language,
      topic: topic.trim(),
      target_duration: target,
      session_type: kind,
    }))
      form.append(k, String(v));
    void run(form);
  }
  return (
    <div className="stack">
      <div className="segmented" aria-label="Analysis type">
        {(
          [
            ["audio", "Audio", Mic],
            ["video", "Video", Video],
            ["jam", "JAM practice", Timer],
          ] as const
        ).map(([id, name, Icon]) => (
          <button
            key={id}
            disabled={busy}
            onClick={() => start({ kind: id })}
            aria-pressed={kind === id}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <div className="studio">
        <section className="panel stack">
          <div className="row">
            <h2>
              {jam
                ? "Just a Minute"
                : audio
                  ? "Audio analysis"
                  : "Video analysis"}
            </h2>
            <button className="textbtn" disabled={busy} onClick={reset}>
              <RotateCcw />
              Reset
            </button>
          </div>
          <input
            ref={input}
            type="file"
            hidden
            accept={formats}
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {live ? (
            <div className="stack small">
              {phase === "permission" ? (
                <p role="status">Waiting for permission…</p>
              ) : stream && phase === "preview" ? (
                <Quality stream={stream} />
              ) : (
                <>
                  {stream && !audio && (
                    <video
                      className="player"
                      ref={(el) => {
                        if (el) el.srcObject = stream ?? null;
                      }}
                      muted
                      playsInline
                      autoPlay
                    />
                  )}
                  {topic && <strong>{topic}</strong>}
                  <div className="timer" role="status">
                    {phase === "countdown"
                      ? capture.seconds > 3
                        ? "Prepare · "
                        : "Starting · "
                      : phase === "paused"
                        ? "Paused · "
                        : "Recording · "}
                    {clock(capture.seconds)}
                  </div>
                </>
              )}
              <div className="choices">
                {phase === "preview" ? (
                  <button
                    className="primary"
                    onClick={(e) =>
                      capture.begin(
                        jam ? target : limits.maximum,
                        prep,
                        e.timeStamp,
                      )
                    }
                  >
                    Start recording
                  </button>
                ) : (
                  ["recording", "paused"].includes(phase) && (
                    <>
                      {typeof MediaRecorder.prototype.pause === "function" && (
                        <button className="outline" onClick={capture.pause}>
                          {phase === "paused" ? (
                            <>
                              <Play />
                              Resume
                            </>
                          ) : (
                            <>
                              <Pause />
                              Pause
                            </>
                          )}
                        </button>
                      )}
                      <button className="danger" onClick={capture.finish}>
                        <Square />
                        Stop recording
                      </button>
                    </>
                  )
                )}
                <button className="outline" onClick={capture.cancel}>
                  Cancel
                </button>
              </div>
            </div>
          ) : file ? (
            <>
              {audio && <Waveform file={file} />}
              {url && (
                <video
                  controls
                  className={audio ? "audioPlayer" : "player"}
                  src={url}
                  playsInline
                  onLoadedMetadata={(e) =>
                    measured(
                      Number.isFinite(e.currentTarget.duration)
                        ? e.currentTarget.duration
                        : 0,
                    )
                  }
                  onError={() =>
                    fail(
                      "Browser preview unavailable. The server can still try to decode this format.",
                    )
                  }
                />
              )}
              <div className="row">
                <p className="truncate">
                  {file.name} · {(file.size / 1048576).toFixed(2)} MiB{" "}
                  {length > 0 && " · " + length.toFixed(1) + "s"}
                </p>
                <button
                  aria-label="Remove recording"
                  className="outline"
                  disabled={busy}
                  onClick={() => choose()}
                >
                  <X />
                </button>
              </div>
              {tooLong && (
                <p role="alert">Duration outside the supported range.</p>
              )}
            </>
          ) : (
            <div
              className={"drop " + (drag ? "over" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                hover(true);
              }}
              onDragLeave={() => hover(false)}
              onDrop={(e) => {
                e.preventDefault();
                hover(false);
                choose(e.dataTransfer.files[0]);
              }}
            >
              <i>
                <UploadCloud />
              </i>
              <h3>Drop {audio ? "audio" : "a video"} here</h3>
              <p>
                {formats
                  .replaceAll(".", "")
                  .replaceAll(",", " · ")
                  .toUpperCase()}
              </p>
              <p>
                Up to {Math.round(max / 1048576)} MiB ·{" "}
                {audio ? "" : limits.minimum + "–"}
                {limits.maximum}s
              </p>
              <button
                className="outline"
                onClick={() => input.current?.click()}
              >
                Browse files
              </button>
            </div>
          )}
          {!live &&
            typeof MediaRecorder !== "undefined" &&
            !!navigator.mediaDevices?.getUserMedia && (
              <button
                className="outline"
                disabled={busy || invalid}
                onClick={capture.prepare}
              >
                {audio ? <Mic /> : <Video />}
                {file
                  ? "Retake recording"
                  : audio
                    ? "Record audio"
                    : "Record video"}
              </button>
            )}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="panel stack">
          <h3>Session setup{launch.day && " · Day " + launch.day}</h3>
          <fieldset disabled={busy} className="stack small">
            {jam && topicTools?.(topic, setTopic)}
            <label>
              Topic (optional)
              <textarea
                rows={jam ? 3 : 2}
                placeholder="What are you speaking about?"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={300}
              />
            </label>
            {jam && (
              <>
                <div className="choices">
                  {[30, 60, 90, 120]
                    .filter((n) => n >= limits.minimum && n <= limits.maximum)
                    .map((n) => (
                      <button
                        key={n}
                        className="outline"
                        aria-pressed={n === target}
                        onClick={() => duration(n)}
                      >
                        {n}s
                      </button>
                    ))}
                </div>
                <div className="fields">
                  <label>
                    Custom seconds
                    <input
                      type="number"
                      min={limits.minimum}
                      max={limits.maximum}
                      value={target || ""}
                      onChange={(e) => duration(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Preparation
                    <select
                      value={prep}
                      onChange={(e) => prepare(+e.target.value)}
                    >
                      {[0, 10, 15, 30, 60].map((n) => (
                        <option key={n} value={n}>
                          {n ? n + "s" : "None"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {invalid && (
                  <p role="alert">
                    Choose {limits.minimum}–{limits.maximum} whole seconds.
                  </p>
                )}
              </>
            )}
            <details>
              <summary>
                <SlidersHorizontal /> Advanced settings
              </summary>
              <Controls
                value={opts}
                update={options}
                audio={audio}
                hideReview
              />
              {audio && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={classic}
                    onChange={(e) => legacy(e.target.checked)}
                  />
                  Use classic audio agents instead
                </label>
              )}
            </details>
          </fieldset>
          {!classic && (
            <label className="check">
              <input
                type="checkbox"
                checked={opts.review}
                disabled={busy}
                onChange={(e) => options({ ...opts, review: e.target.checked })}
              />
              Include AI content review
            </label>
          )}
          {opts.review && !classic && (
            <p>
              Local AI review can take several minutes. Turn it off for a faster
              report with measured feedback.
            </p>
          )}
          <p>
            {limits.local_only
              ? "Local-only inference enabled."
              : opts.review || classic
                ? "AI review may send transcript, topic and summaries to NVIDIA."
                : "Measurement-only review."}{" "}
            The server removes temporary recordings after analysis.
          </p>
          {job ? (
            <div className="stack small" role="status">
              <div className="skeleton" />
              <strong>{job.message}</strong>
              {!!job.total && (
                <span>
                  Sample {job.frame} of approximately {job.total}
                </span>
              )}
              <button className="outline" onClick={cancel}>
                Cancel analysis
              </button>
            </div>
          ) : (
            !classic && (
              <button
                className="primary"
                disabled={busy || !file || invalid || tooLong}
                onClick={submit}
              >
                {error && file
                  ? "Retry analysis"
                  : audio
                    ? "Analyze audio"
                    : "Analyze video"}
                <ArrowRight />
              </button>
            )
          )}
        </section>
      </div>
      {classic && file && <Classic file={file} key={file.name} />}
    </div>
  );
}
