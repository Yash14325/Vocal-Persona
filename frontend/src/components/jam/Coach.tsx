import { useState } from "react";
import { message, title } from "@/lib/preferences";
import { request } from "@/api/backend";
import type { JamReport, Source } from "./types";

type Reply = {
  provider: string;
  text?: string;
  evidence?: string;
  content?: JamReport["content_analysis"];
  edited_transcript?: string;
};
const examples = [
  "Why did I receive this score?",
  "How can I reduce filler words?",
  "Which part was unclear?",
  "Improve my introduction",
  "Rewrite in simpler English",
  "Give me an exercise for tomorrow",
];
export default function Coach({
  report,
  source,
}: {
  report: JamReport;
  source: Source;
}) {
  const [question, ask] = useState("");
  const [edit, change] = useState(report.transcript);
  const [answer, reply] = useState<Reply>();
  const [revision, review] = useState<Reply>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [last, remember] = useState(false);
  async function send(revise: boolean) {
    wait(true);
    fail("");
    remember(revise);
    try {
      const result = await request<Reply>("/coach", "POST", {
        ...source,
        ...(revise ? { edit } : { question }),
      });
      if (revise) review(result);
      else reply(result);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="panel stack small">
      <h2>Ask about this take</h2>
      <p>
        Questions use the original report only. Your question, transcript
        excerpts, measurements and edits may go to NVIDIA unless the server is
        local-only. AI suggestions can be wrong.
      </p>
      <fieldset disabled={busy} className="stack small">
        <div className="choices">
          {examples.map((q) => (
            <button key={q} className="outline" onClick={() => ask(q)}>
              {q}
            </button>
          ))}
        </div>
        <label>
          Question
          <textarea
            value={question}
            maxLength={500}
            onChange={(e) => ask(e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={!question.trim()}
          onClick={() => send(false)}
        >
          Ask coach
        </button>
        {answer && (
          <div className="panel">
            <h3>Interpretation · {answer.provider}</h3>
            <p className="whitespace-pre-line">{answer.text}</p>
            <strong>Session evidence</strong>
            <p>{answer.evidence}</p>
          </div>
        )}
        {report.transcript ? (
          <details>
            <summary>Correct transcript and review content</summary>
            <p>
              Edits apply only to this preview. Original scores, timings, saved
              reports and exports stay unchanged.
            </p>
            <label>
              User-edited transcript
              <textarea
                rows={7}
                maxLength={10000}
                value={edit}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <button
              className="outline"
              disabled={
                edit === report.transcript ||
                !edit.trim() ||
                edit.length > 10000
              }
              onClick={() => send(true)}
            >
              Review edited version
            </button>
            {revision?.content && (
              <div className="stack small">
                <h3>Edited text review · {revision.provider}</h3>
                <p>{revision.edited_transcript}</p>
                <strong>{revision.content.assessment}</strong>
                {Object.entries(revision.content.ratings).map(([k, v]) => (
                  <p key={k}>
                    {title(k)} · {v ?? "Not assessed"}
                  </p>
                ))}
                <p>{revision.content.improved_speech}</p>
              </div>
            )}
          </details>
        ) : (
          <p>Text editing requires a retained transcript.</p>
        )}
      </fieldset>
      {busy && <p role="status">Waiting for the coaching provider…</p>}
      {error && (
        <div role="alert">
          {error}
          <button className="outline" onClick={() => send(last)}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
