import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  date,
  group,
  name,
  metrics,
  again,
  ranked,
  historyInfo,
  type Session,
  type Metric,
} from "@/lib/sessions";
import { title } from "@/lib/preferences";
import type { Launch } from "./jam/types";

export default function Analytics({
  rows,
  home,
  start,
  view,
  plan,
}: {
  rows: Session[];
  home: boolean;
  start: (x: Launch) => void;
  view: (id: string) => void;
  plan: () => void;
}) {
  const [selected, select] = useState("");
  const latest = (!home && rows.find((s) => s.id === selected)) || rows[0];
  const series = rows.filter((s) => group(s) === group(latest)).reverse();
  const skills = ranked(latest);
  const weakest = skills[0]?.[0];
  const wins = skills
    .map(([key, n]) => ({ key, gain: n - (series[0].scores[key] ?? n) }))
    .sort((a, b) => b.gain - a.gain);
  const recurring = skills.filter(
    ([k]) => series.filter((s) => ranked(s)[0]?.[0] === k).length >= 2,
  );
  const measured = series.filter((s) => s.score != null);
  const speaking = rows.filter((s) => s.speaking != null);
  const cards = {
    "Saved sessions": rows.length,
    "Detected speaking time": speaking.length
      ? (speaking.reduce((n, s) => n + s.speaking!, 0) / 60).toFixed(1) + " min"
      : "—",
    "Average · comparable": measured.length
      ? (measured.reduce((n, s) => n + s.score!, 0) / measured.length).toFixed(
          1,
        )
      : "—",
    "Session score": latest.score ?? "—",
  };
  return (
    <div className="stack">
      {home ? (
        <div className="flexline">
          <div>
            <h2>Practice overview</h2>
            <p>Latest take · {date(latest)}</p>
          </div>
          <button className="primary" onClick={() => start(again(latest))}>
            Continue practice
          </button>
        </div>
      ) : (
        <label>
          Compare sessions like
          <select value={latest.id} onChange={(e) => select(e.target.value)}>
            {rows.map((s) => (
              <option key={s.id} value={s.id}>
                {date(s)} · {name(s)}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="panel grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(cards).map(([k, v]) => (
          <div key={k}>
            <p>{k}</p>
            <h2>{v}</h2>
          </div>
        ))}
      </section>
      <div className="three">
        <section className="panel">
          <p>Highest measured score</p>
          <h3>{title(skills.at(-1)?.[0] ?? "More evidence needed")}</h3>
        </section>
        <section className="panel">
          <p>Practice focus</p>
          <h3>{weakest ? title(weakest) : "Capture a complete take"}</h3>
          <button className="textbtn" onClick={plan}>
            Practice next →
          </button>
        </section>
        <section className="panel">
          <p>Most improved · first to last</p>
          <h3>
            {wins[0]?.gain > 0
              ? title(wins[0].key) + " +" + wins[0].gain.toFixed(1) + " points"
              : "No measured gain yet"}
          </h3>
        </section>
      </div>
      <div>
        <h2>
          {series.length} comparable {latest.kind.toUpperCase()}{" "}
          {series.length === 1 ? "session" : "sessions"}
        </h2>
        <p>{historyInfo}</p>
        {series.length >= 2 && (
          <p>
            Lowest score more than once ·{" "}
            {recurring.map(([k]) => title(k)).join(", ") ||
              "No recurring category"}
          </p>
        )}
      </div>
      {series.length >= 2 && (
        <div className="fields">
          {(Object.keys(metrics) as Metric[])
            .filter((k) => latest.kind !== "audio" || k !== "facing")
            .map((k) => (
              <section className="panel" key={k}>
                <h3>{metrics[k]}</h3>
                {series.filter((s) => s[k] != null).length >= 2 ? (
                  <ResponsiveContainer width="100%" height={175}>
                    <LineChart
                      data={series.map((s) => ({ ...s, label: date(s) }))}
                      margin={{ top: 16, right: 12, left: -14 }}
                    >
                      <CartesianGrid strokeOpacity={0.2} vertical={false} />
                      <YAxis fontSize={11} />
                      <XAxis dataKey="label" minTickGap={32} fontSize={10} />
                      <Tooltip
                        contentStyle={{ background: "var(--surface)" }}
                      />
                      <Line
                        type="linear"
                        dataKey={k}
                        stroke="#6366f1"
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p>Two available measurements needed.</p>
                )}
              </section>
            ))}
        </div>
      )}
      <section className="panel stack small">
        <h3>Recent sessions</h3>
        {(home ? rows : [...series].reverse()).slice(0, 5).map((s) => (
          <div className="flexline" key={s.id}>
            <div>
              <strong>{name(s)}</strong>
              <p>
                {date(s)} · {s.score ?? "Unscored"}
              </p>
            </div>
            <button className="outline" onClick={() => view(s.id)}>
              View report
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
