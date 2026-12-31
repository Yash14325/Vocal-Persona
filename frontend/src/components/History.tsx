import { useState } from "react";
import { Trash2, FileJson } from "lucide-react";
import {
  group,
  date,
  historyInfo,
  name,
  metrics,
  type Metric,
  type Session,
} from "@/lib/sessions";
import { download } from "@/lib/download";
import { title } from "@/lib/preferences";
import type { useHistory } from "@/hooks/useHistory";
import type { JamReport } from "./jam/types";

function Compare({ a, b }: { a: Session; b: Session }) {
  if (group(a) !== group(b))
    return (
      <div className="panel">
        <h3>Different scoring conditions</h3>
        <p>{historyInfo}</p>
      </div>
    );
  return (
    <div className="panel stack small">
      <h2>Session comparison</h2>
      <div className="three">
        <b>Measurement</b>
        <span>{date(a)}</span>
        <span>{date(b)}</span>
      </div>
      {(Object.keys(metrics) as Metric[]).map((k) => (
        <div key={k} className="three">
          <p>{metrics[k]}</p>
          <strong>{a[k] ?? "—"}</strong>
          <strong>{b[k] ?? "—"}</strong>
        </div>
      ))}
      {Object.keys(a.scores)
        .filter((k) => a.scores[k] != null && k !== "content")
        .map((k) => (
          <div key={k} className="three">
            <p>{title(k)} / 100</p>
            <span>{a.scores[k]}</span>
            <span>{b.scores[k]}</span>
          </div>
        ))}
    </div>
  );
}
const localDay = (s: Session) => {
  const d = new Date(s.created);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export default function History({
  history,
  view,
  clear,
}: {
  history: ReturnType<typeof useHistory>;
  view: (r: JamReport, id: string) => void;
  clear: () => void;
}) {
  const [query, search] = useState("");
  const [from, after] = useState(""),
    [to, before] = useState("");
  const [kind, filter] = useState(""),
    [sort, order] = useState("Newest");
  const [selected, choose] = useState<string[]>([]);
  const rows = history.rows.filter(
    (s) =>
      (!kind || s.kind === kind) &&
      name(s).toLowerCase().includes(query.toLowerCase()) &&
      (!from || localDay(s) >= from) &&
      (!to || localDay(s) <= to),
  );
  if (sort === "Oldest") rows.reverse();
  if (sort === "Score") rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const pair = rows.filter((s) => selected.includes(s.id));
  return (
    <div className="stack">
      <section className="panel stack small">
        <div className="flexline">
          <h2>Saved sessions</h2>
          <button className="outline" onClick={clear}>
            Clear history
          </button>
        </div>
        <div className="three">
          <label>
            Search
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Find a topic"
            />
          </label>
          <label>
            Session type
            <select onChange={(e) => filter(e.target.value)}>
              <option value="">All types</option>
              {["audio", "video", "jam"].map((k) => (
                <option key={k} value={k}>
                  {k.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select onChange={(e) => order(e.target.value)}>
              {["Newest", "Oldest", "Score"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="fields">
          <label>
            From
            <input type="date" onChange={(e) => after(e.target.value)} />
          </label>
          <label>
            Through
            <input type="date" onChange={(e) => before(e.target.value)} />
          </label>
        </div>
        <p>Check two sessions to compare them. {historyInfo}</p>
      </section>
      {pair.length === 2 && <Compare a={pair[0]} b={pair[1]} />}
      {!rows.length && <p>No saved sessions match these filters.</p>}
      {rows.map((s) => (
        <section className="panel flexline" key={s.id}>
          <div>
            <label className="check">
              <input
                type="checkbox"
                aria-label={"Compare " + name(s)}
                checked={selected.includes(s.id)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...pair.slice(-1).map((x) => x.id), s.id]
                      : selected.filter((id) => id !== s.id),
                  )
                }
              />
              {name(s)}
            </label>
            <p>
              {date(s)} · {s.kind.toUpperCase()} · {s.duration.toFixed(1)}s{" "}
              {s.day && "· Day " + s.day} · v{s.version} ·{" "}
              {s.score ?? "Unscored"}
            </p>
          </div>
          <div className="choices">
            <button
              className="outline"
              onClick={() => history.read(s.id, view)}
            >
              View report
            </button>
            <button
              className="outline"
              onClick={() => history.read(s.id, download)}
            >
              <FileJson />
              JSON
            </button>
            <button
              className="outline"
              aria-label={"Delete " + name(s)}
              onClick={() => history.remove(s.id)}
            >
              <Trash2 />
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
