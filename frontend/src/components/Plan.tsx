import { useState } from "react";
import { practice } from "@/lib/practice";
import { ranked, type Session } from "@/lib/sessions";
import { title } from "@/lib/preferences";
import type { Launch } from "./jam/types";

export default function Plan({
  rows,
  start,
  compare,
}: {
  rows: Session[];
  start: (l: Launch) => void;
  compare: () => void;
}) {
  const latest = rows[0];
  const [chosen, choose] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("vp.focus") || "[]"),
  );
  const [done, mark] = useState<number[]>(() =>
    JSON.parse(localStorage.getItem("vp.days") || "[]"),
  );
  const focus = chosen.length
    ? chosen
    : latest
      ? ranked(latest).map(([k]) => k)
      : [];
  function update(days: number[], keys: string[]) {
    mark(days);
    choose(keys);
    localStorage.setItem("vp.focus", JSON.stringify(keys));
    localStorage.setItem("vp.days", JSON.stringify(days));
  }
  return (
    <div className="stack">
      <div className="flexline">
        <div>
          <h2>Seven days of practice</h2>
          <p>
            {focus.length
              ? "Focus · " + title(focus[0])
              : "Starter plan · save a scored session for personalized drills."}{" "}
            · {done.length} of 7 completed on this browser
          </p>
        </div>
        <button
          className="outline"
          onClick={() => {
            if (
              confirm(
                "Reset completions and build a new week from your latest scores?",
              )
            )
              update([], []);
          }}
        >
          Start a new week
        </button>
      </div>
      {practice(Object.fromEntries(focus.map((k, i) => [k, i]))).map(
        ({ day, text, seconds }) => {
          const attempts = rows.filter((s) => s.day === day);
          return (
            <section className="panel flexline" key={day}>
              <div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={done.includes(day)}
                    onChange={(e) =>
                      update(
                        e.target.checked
                          ? [...done, day]
                          : done.filter((x) => x !== day),
                        focus,
                      )
                    }
                  />
                  Day {day} · {seconds}s
                </label>
                <p>{text}</p>
                {!!attempts.length && (
                  <button className="textbtn" onClick={compare}>
                    {attempts.length} saved · Compare in history →
                  </button>
                )}
              </div>
              <button
                className="outline"
                onClick={() => {
                  update(done, focus);
                  start({
                    kind: "jam",
                    day,
                    seconds,
                    topic: attempts[0]?.topic ?? latest?.topic ?? undefined,
                  });
                }}
              >
                Start practice
              </button>
            </section>
          );
        },
      )}
    </div>
  );
}
