import { useState, useRef, useEffect } from "react";
import { clock, title } from "@/lib/preferences";
import type { JamReport } from "./types";

export function Playback({
  url,
  r,
  active,
}: {
  url: string;
  r: JamReport;
  active: boolean;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const [time, tick] = useState(0);
  const [end, until] = useState<number>();
  const [range, select] = useState<[number, number]>();
  const [category, filter] = useState("");
  const [severity, level] = useState("");
  const [failed, fail] = useState(false);
  const playable = !!url && !failed;
  const matches = (t: JamReport["timeline"][number]) =>
    (!category || t.category === category) &&
    (!severity || t.severity === severity);
  useEffect(() => {
    if (!active) player.current?.pause();
  }, [active]);
  function seek(start: number, stop: number, replay = false) {
    const el = player.current;
    if (!el || !playable) return;
    el.currentTime = start;
    select([start, stop]);
    tick(start);
    until(replay ? stop : undefined);
    if (replay) void el.play().catch(() => fail(true));
  }
  const next = r.timeline.find((t) => matches(t) && t.start_time > time + 0.01);
  return (
    <div className="studio">
      <div className="stack small">
        {url && (
          <video
            ref={player}
            src={url}
            className={
              (r.session_type === "audio" ? "audioPlayer" : "player") +
              " print:hidden"
            }
            controls
            playsInline
            onError={() => fail(true)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              tick(el.currentTime);
              if (end !== undefined && el.currentTime >= end) {
                el.pause();
                until(undefined);
              }
            }}
          />
        )}
        {playable ? (
          <div className="choices print:hidden">
            <select
              aria-label="Playback speed"
              defaultValue="1"
              onChange={(e) => {
                if (player.current)
                  player.current.playbackRate = +e.target.value;
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <button
              className="outline"
              disabled={!range}
              onClick={() => range && seek(...range, true)}
            >
              Replay segment
            </button>
            <button
              className="outline"
              disabled={!next}
              onClick={() => next && seek(next.start_time, next.end_time)}
            >
              Next observation
            </button>
          </div>
        ) : (
          <p>
            {failed
              ? "Playback unavailable in this browser."
              : "Recordings are not stored with history."}
          </p>
        )}
        <h3>Observations</h3>
        <div className="fields print:hidden">
          {(["category", "severity"] as const).map((k) => (
            <select
              key={k}
              aria-label={k}
              onChange={(e) =>
                (k === "category" ? filter : level)(e.target.value)
              }
            >
              <option value="">
                All {k === "category" ? "categories" : "priorities"}
              </option>
              {[...new Set(r.timeline.map((t) => t[k]))].map((x) => (
                <option key={x} value={x}>
                  {title(x)}
                </option>
              ))}
            </select>
          ))}
        </div>
        <div className="events">
          {!r.timeline.some(matches) && (
            <p className="print:hidden">No matching observations.</p>
          )}
          {r.timeline.map((t, i) => (
            <button
              className={matches(t) ? "" : "filtered"}
              disabled={!playable}
              key={i}
              aria-current={
                playable && time >= t.start_time && time < t.end_time
                  ? "time"
                  : undefined
              }
              onClick={() => seek(t.start_time, t.end_time)}
            >
              <b>
                {clock(t.start_time)} – {clock(t.end_time)} ·{" "}
                {title(t.category)} · {t.severity}
              </b>
              <strong>{t.observation}</strong>
              <span>
                {t.evidence} {t.suggestion}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="stack small">
        <h3>Transcript segments</h3>
        <div className="events">
          {!r.transcript_segments.length && <p>Segment timings unavailable.</p>}
          {r.transcript_segments.map((s, i) => (
            <button
              key={i}
              disabled={!playable}
              aria-current={
                playable && time >= s.start && time < s.end ? "time" : undefined
              }
              onClick={() => seek(s.start, s.end)}
            >
              <b>{clock(s.start)}</b>
              {s.text}
            </button>
          ))}
        </div>
        <div className="choices">
          {r.audio_metrics.fillers.map((f, i) =>
            f.start == null ? null : (
              <button
                key={i}
                className="outline"
                disabled={!playable}
                onClick={() =>
                  seek(
                    f.start!,
                    r.word_timestamps[f.index + f.length - 1]?.end ?? f.start!,
                  )
                }
              >
                {clock(f.start)} · {f.phrase} ({f.kind})
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
