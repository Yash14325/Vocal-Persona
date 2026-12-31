import { practice } from "@/lib/practice";
import Coach from "./Coach";
import type { Source } from "./types";
import { useEffect, useState, type ReactNode } from "react";
import { Playback } from "./Playback";
import { flushSync } from "react-dom";
import { Download, FileJson, RotateCcw } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { JamReport } from "./types";

const label = (key: string) =>
  key === "body_language"
    ? "Posture stability"
    : key === "camera_facing"
      ? "Camera-facing consistency"
      : key.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase());
const clock = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const fmt = (n: number | null, unit = "") =>
  n == null ? "Unavailable" : +n.toFixed(2) + unit;
const muted = "text-sm text-slate-600 dark:text-slate-300";
const accent = "text-teal-700 dark:text-teal-300";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="min-w-0 p-5 rounded-xl space-y-4">
      <h3 className="font-semibold tracking-tight text-lg">{title}</h3>
      {children}
    </Card>
  );
}
function Stats({ data }: { data: Record<string, string | number> }) {
  return (
    <dl className="divide-y divide-gray-200 dark:divide-gray-700">
      {Object.entries(data).map(([k, v]) => (
        <div
          key={k}
          className="flex flex-wrap justify-between gap-1 py-2 text-sm"
        >
          <dt className={muted}>{label(k)}</dt>
          <dd className="font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Notes({ items }: { items: string[] }) {
  return items.length ? (
    <ul className={"list-disc pl-4 space-y-2 marker:text-teal-500 " + muted}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  ) : (
    <p className={muted}>No supported observation for this section.</p>
  );
}
import { download } from "@/lib/download";
function Trends({ audio }: { audio: JamReport["audio_metrics"] }) {
  const windows = audio.windows.map((w) => ({ ...w, time: clock(w.start) }));
  const charts = [
    ["wpm", "Pace · WPM"],
    ["energy_dbfs", "Energy · dBFS"],
    ["pitch_hz", "Pitch · Hz"],
  ] as const;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {charts.map(([key, title]) => (
        <Panel key={key} title={title}>
          {windows.some((w) => w[key] !== null) ? (
            <ResponsiveContainer width="100%" height={170}>
              <LineChart
                data={windows}
                margin={{ left: -17, right: 18, top: 8, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeOpacity={0.24} />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={20} />
                <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ color: "#134e4a", fontSize: 12 }} />
                <Line
                  dataKey={key}
                  name={title}
                  stroke="#0d9488"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className={muted}>No measurements available.</p>
          )}
        </Panel>
      ))}
    </div>
  );
}

export default function Dashboard({
  report: r,
  source,
  url,
  reset,
}: {
  report: JamReport;
  source: Source;
  url: string;
  reset: () => void;
}) {
  const [tab, setTab] = useState("Overview");
  const [printing, print] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => print(true)),
      after = () => print(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const a = r.audio_metrics,
    v = r.visual_metrics,
    p = r.posture_metrics,
    g = r.gesture_metrics;
  const radar = Object.entries(r.scores)
    .filter(([, score]) => score !== null)
    .map(([key, score]) => ({ name: label(key).split(" ")[0], score }));
  const words = r.transcript.split(/\s+/);
  const frequency: Record<string, number> = {};
  a.fillers.forEach((f) => {
    frequency[f.phrase + " · " + f.kind] =
      (frequency[f.phrase + " · " + f.kind] || 0) + 1;
  });

  return (
    <article className="space-y-5 text-slate-900 dark:text-slate-100 break-words">
      <header className="flex flex-wrap gap-3 justify-between items-center">
        <div className="min-w-0">
          <h2 className="text-2xl tracking-tight font-semibold">
            Vocal Persona · {r.session_type.toUpperCase()} report
          </h2>
          <p className={muted}>
            {new Date(r.created_at).toLocaleString()} ·{" "}
            {r.topic || "Open topic"} · {r.duration.toFixed(1)}s{" "}
            {r.session_type === "jam" && "of " + r.target_duration + "s"} ·{" "}
            {r.provider?.toUpperCase() ?? "Measurement-based feedback"}
          </p>
        </div>
        <div className="print:hidden flex gap-2 flex-wrap">
          <Button size="sm" onClick={() => window.print()}>
            <Download size={15} className="mr-2" />
            Save PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => download(r)}>
            <FileJson size={16} className="mr-2" />
            JSON
          </Button>
          <Button size="sm" variant="ghost" onClick={reset}>
            <RotateCcw size={15} className="mr-2" />
            New take
          </Button>
        </div>
      </header>
      <div className="segmented print:hidden">
        {["Overview", "Measurements", "Playback", "Content", "AI coach"].map(
          (t) => (
            <button aria-pressed={t === tab} key={t} onClick={() => setTab(t)}>
              {t}
            </button>
          ),
        )}
      </div>
      {(tab === "Overview" || printing) && (
        <div className="stack">
          <Card className="grid md:grid-cols-2 p-5 items-center gap-3 rounded-xl">
            <div className="flex flex-wrap items-center justify-center gap-5">
              <div className="relative w-36 h-36">
                <svg
                  viewBox="0 0 120 120"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#94a3b8"
                    opacity=".18"
                    strokeWidth="9"
                  />
                  {r.overall_score !== null && (
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke="#0d9488"
                      pathLength="100"
                      strokeDasharray={r.overall_score + " 100"}
                      strokeLinecap="round"
                      strokeWidth="9"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col justify-center items-center">
                  <strong className="text-4xl tabular-nums">
                    {r.overall_score ?? "—"}
                  </strong>
                  <span className={muted}>
                    {r.overall_score === null ? "Unavailable" : "out of 100"}
                  </span>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-lg">Overall performance</h3>
                <p className={accent}>{r.analysis_coverage}% score coverage</p>
                <p className={muted}>
                  {fmt(a.speaking_duration, "s")} speaking
                  <br />
                  Evidence · {r.reliability} · rubric {r.scoring_version}
                </p>
              </div>
            </div>
            {radar.length >= 3 ? (
              <ResponsiveContainer width="100%" height={230}>
                <RadarChart data={radar} outerRadius="72%">
                  <PolarGrid strokeOpacity={0.6} />
                  <PolarAngleAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    dataKey="score"
                    fill="#14b8a6"
                    fillOpacity={0.26}
                    stroke="#0d9488"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <p className={muted}>
                Three scored categories are needed for the radar chart.
              </p>
            )}
          </Card>

          <section className="panel">
            <h3>Session summary</h3>
            <p>{r.agent_results.jam_evaluation}</p>
            <h3 className="mt-2">Next step</h3>
            <p>
              {r.practice_exercises[0] ||
                r.improvements[0] ||
                "Try another take with a clear opening and one example."}
            </p>
          </section>
          <div className="grid gap-4 md:grid-cols-3">
            <Panel title="Strengths">
              <Notes items={r.strengths.slice(0, 3)} />
            </Panel>
            <Panel title="Areas to improve">
              <Notes
                items={[
                  ...(r.content_analysis?.weaknesses ?? []),
                  ...r.improvements,
                ].slice(0, 3)}
              />
            </Panel>
            <Panel title="Practice drills">
              <Notes items={r.practice_exercises} />
            </Panel>
          </div>

          {!!r.warnings.length && (
            <div className="rounded-xl p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-400/40">
              <h3 className="font-medium mb-2">Measurement notes</h3>
              <Notes items={r.warnings} />
            </div>
          )}
          <section
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
            aria-label="Category scores"
          >
            {Object.entries(r.score_breakdown).map(([key, item]) => (
              <Card key={key} className="report-block rounded-xl p-4 space-y-2">
                <div className="flex justify-between items-center gap-2">
                  <h3 className="font-medium">{label(key)}</h3>
                  <strong className={accent}>{fmt(item.score)}</strong>
                </div>
                {item.score !== null && (
                  <div className="rounded-full overflow-hidden h-1.5 bg-gray-200 dark:bg-gray-700">
                    <div
                      className="bg-teal-600 h-full"
                      style={{ width: item.score + "%" }}
                    />
                  </div>
                )}
                <p className={muted}>{item.evidence}</p>
                <p className="text-xs text-slate-600 dark:text-gray-400">
                  {label(item.source)} · {fmt(item.weight)}% base ·{" "}
                  {item.effective_weight}% applied
                </p>
              </Card>
            ))}
          </section>
        </div>
      )}
      {(tab === "Measurements" || printing) && (
        <div className="stack">
          <Trends audio={a} />
          <section className="panel stack small">
            <h3>Pauses within speech</h3>
            <p>
              Quiet time before and after speech is excluded. Try a brief pause
              between ideas. Review longer gaps for lost transitions.
            </p>
            <div className="choices">
              {a.pauses.map((p, i) => (
                <span key={i}>
                  {clock(p.start)} · {fmt(p.end - p.start, "s")}
                </span>
              ))}
              {!a.pauses.length && "No internal pauses measured."}
            </div>
            <p>
              WPM includes silence. Articulation uses detected speech only.
              Compare both on a second take with similar timing. Check clipped
              audio before interpreting pitch or volume changes.
            </p>
          </section>
          <div className="grid gap-4 md:grid-cols-3">
            <Panel title="Speech & pauses">
              <Stats
                data={{
                  words: fmt(a.word_count),
                  articulation: fmt(a.articulation_wpm, " WPM"),
                  initial_silence: fmt(a.initial_silence, "s"),
                  final_silence: fmt(a.final_silence, "s"),
                  average_pause: fmt(a.average_pause, "s"),
                  longest_pause: fmt(a.longest_pause, "s"),
                  speech_coverage: fmt(a.speech_coverage_pct, "%"),
                  silence_ratio: fmt(
                    a.silence_duration == null || !r.duration
                      ? null
                      : (a.silence_duration * 100) / r.duration,
                    "%",
                  ),
                  pitch_range: fmt(a.pitch_range_st, " st"),
                  clear_fillers: fmt(a.fillers_per_minute, " / min"),
                  pace: fmt(a.wpm, " WPM"),
                  speaking: fmt(a.speaking_duration, "s"),
                  silence: fmt(a.silence_duration, "s"),
                  pauses: fmt(a.pause_count),
                  long_pauses: fmt(a.long_pause_count),
                  pitch_SD: fmt(a.pitch_sd_hz, " Hz"),
                  pause_frequency: fmt(a.pauses_per_minute, " / min"),
                  energy: fmt(a.energy_dbfs, " dBFS"),
                  voiced: fmt(a.voiced_pct, "%"),
                  level_SD: fmt(a.loudness_sd_db, " dB"),
                  clipping: fmt(a.clipping_pct, "%"),
                  speech: a.speech_detection,
                }}
              />
            </Panel>
            {r.session_type !== "audio" && (
              <>
                <Panel title="Camera direction">
                  {v.forward_seconds != null && (
                    <div
                      className="space-y-2"
                      aria-label="Head direction by duration"
                    >
                      {["forward", "left", "right", "down", "up"].map((key) => {
                        const seconds =
                          v[(key + "_seconds") as "forward_seconds"];
                        if (seconds == null) return null;
                        return (
                          <div
                            key={key}
                            className="grid grid-cols-[4rem_1fr_4rem] items-center gap-2 text-sm"
                          >
                            <span>{label(key)}</span>
                            <div className="rounded-full bg-slate-200 dark:bg-slate-700 h-2 overflow-hidden">
                              <div
                                className="h-full bg-teal-600"
                                style={{
                                  width: (seconds / r.duration) * 100 + "%",
                                }}
                              />
                            </div>
                            <span className="text-right tabular-nums">
                              {fmt(seconds, "s")}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <Stats
                    data={{
                      rapid_head_motion: fmt(v.rapid_movement_seconds, "s"),
                      face_detected: fmt(v.detection_pct, "%"),
                      usable_face: fmt(v.visibility_pct, "%"),
                      visual_coverage: fmt(v.coverage_pct, "%"),
                      camera_facing_consistency: fmt(v.camera_facing_pct, "%"),
                      centered: fmt(v.centered_pct, "%"),
                      cropped: fmt(v.out_of_frame_seconds, "s"),
                      undetected: fmt(v.undetected_seconds, "s"),
                    }}
                  />
                  <p className={muted}>
                    Estimated head direction in usable frames. Eye contact is
                    unknown. Check camera height and lighting before comparing
                    takes. Natural movement is fine. Missing shoulders or hands
                    limit these estimates.
                  </p>
                </Panel>
                <Panel title="Posture & gestures">
                  <Stats
                    data={{
                      upper_body: fmt(p.visibility_pct, "%"),
                      stable: fmt(p.stability_pct, "%"),
                      shoulder_tilt: fmt(p.shoulder_tilt_deg, "°"),
                      left_lean: fmt(p.lean_left_seconds, "s"),
                      right_lean: fmt(p.lean_right_seconds, "s"),
                      position_changes: fmt(p.changes),
                      movement: fmt(p.movement_per_sec, " widths/s"),
                      sway: fmt(p.sway_seconds, "s"),
                      hands_visible: fmt(g.visibility_pct, "%"),
                      gestures_per_min: fmt(g.gestures_per_minute),
                      motion: fmt(g.intensity_per_sec, " widths/s"),
                      repeated_bouts: fmt(g.repetitive_bouts),
                    }}
                  />
                </Panel>
              </>
            )}
          </div>
          {!!v.samples?.some((s) => s.yaw != null) && (
            <Panel title="Head orientation · degrees over seconds">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={v.samples}>
                  <XAxis
                    dataKey="time"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                  />
                  <YAxis />
                  <Tooltip />
                  {["yaw", "pitch", "roll"].map((k, i) => (
                    <Line
                      key={k}
                      dataKey={k}
                      stroke={["#6366f1", "#14b8a6", "#d97706"][i]}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
              <p>Indigo · yaw / Teal · pitch / Amber · roll</p>
            </Panel>
          )}
        </div>
      )}
      <div hidden={!printing && tab !== "Playback"}>
        <div className="stack">
          <Playback r={r} url={url} active={tab === "Playback"} />
          <Panel title="Transcript">
            <div className="grid md:grid-cols-[1fr_15rem] gap-6">
              <p className="leading-8">
                {!r.transcript
                  ? "Transcript unavailable."
                  : words.map((word, i) => {
                      const filler = a.fillers.find(
                        (f) => i >= f.index && i < f.index + f.length,
                      );
                      return (
                        <span key={i}>
                          {filler ? (
                            <mark
                              className={
                                filler.kind === "clear"
                                  ? "bg-amber-200"
                                  : "bg-sky-200"
                              }
                            >
                              {word}
                            </mark>
                          ) : (
                            word
                          )}{" "}
                        </span>
                      );
                    })}
              </p>
              <div className="space-y-2">
                <h4 className="font-medium">Filler frequency</h4>
                <p className={muted}>
                  <mark className="bg-amber-200">Clear</mark>{" "}
                  {fmt(a.filler_count)} ·{" "}
                  <mark className="bg-sky-200">Possible</mark>{" "}
                  {fmt(a.possible_filler_count)}
                </p>
                <Stats data={frequency} />
                <p className={muted}>
                  Transcription can omit hesitations. Replay candidates before
                  deciding what to change. Immediate repeats ·{" "}
                  {a.repeated_words?.join(", ") ||
                    (a.repeated_words ? "None" : "Unavailable")}
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </div>
      {(tab === "Content" || printing) && (
        <div className="stack">
          <Panel title="Agent feedback">
            <div className="grid md:grid-cols-2 gap-5">
              {Object.entries(r.agent_results).map(([key, value]) => (
                <div key={key}>
                  <h4 className={"font-medium mb-1 " + accent}>{label(key)}</h4>
                  <p className={muted}>{value}</p>
                </div>
              ))}
            </div>
          </Panel>
          {r.content_analysis && (
            <div className="grid gap-4 md:grid-cols-2">
              <Panel title="Content review">
                <Stats
                  data={Object.fromEntries(
                    Object.entries(r.content_analysis.ratings).map(
                      ([key, n]) => [
                        key,
                        n === null ? "Not assessed" : fmt(n, " / 100"),
                      ],
                    ),
                  )}
                />
              </Panel>
              <Panel title="Suggested revisions">
                <h4 className={accent}>Opening</h4>
                <p>{r.content_analysis.opening}</p>
                <h4 className={accent}>Conclusion</h4>
                <p>{r.content_analysis.conclusion}</p>
                {r.content_analysis.corrections.map((c, i) => (
                  <div key={i}>
                    <p className={muted}>{c.original}</p>
                    <p>→ {c.revision}</p>
                  </div>
                ))}
              </Panel>
            </div>
          )}
          {Object.keys(r.stage_seconds ?? {}).length > 0 && (
            <Panel title="Processing time by stage">
              <Stats
                data={Object.fromEntries(
                  Object.entries(r.stage_seconds ?? {}).map(([name, n]) => [
                    name,
                    fmt(n, "s"),
                  ]),
                )}
              />
            </Panel>
          )}
          <Panel title="Practice draft">
            <p className="leading-relaxed whitespace-pre-wrap">
              {r.improved_speech || "No validated revision available."}
            </p>
          </Panel>
          <p className={muted}>
            Processed in {r.processing_time.toFixed(1)} seconds. Review AI
            suggestions for accuracy before using them.
          </p>
        </div>
      )}
      {printing && (
        <Panel title="Seven-day practice plan">
          <Notes
            items={practice(r.scores).map(
              (d) => "Day " + d.day + " · " + d.text,
            )}
          />
        </Panel>
      )}
      <div hidden={tab !== "AI coach"} className="print:hidden">
        <Coach report={r} source={source} />
      </div>
    </article>
  );
}
