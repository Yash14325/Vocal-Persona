import { useState } from "react";
import { analyzeAudio } from "@/api/backend";
import { scorePoints } from "@/lib/score";
import type { AnalysisResult } from "@/types/analysis";
import { message, title } from "@/lib/preferences";

export default function Classic({ file }: { file: File }) {
  const [result, set] = useState<AnalysisResult>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  async function run() {
    wait(true);
    fail("");
    try {
      set(await analyzeAudio(file));
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack small">
      <h3>Classic audio analysis</h3>
      <p>
        Includes the original agents and qualitative interpretations. Delivery
        points do not measure psychological confidence. This separate analysis
        may send text to the configured provider.
      </p>
      {!result ? (
        <button className="primary" disabled={busy} onClick={run}>
          {busy ? "Analyzing…" : "Run classic audio report"}
        </button>
      ) : (
        <>
          <button
            className="outline print:hidden"
            onClick={() => window.print()}
          >
            Print report
          </button>
          <strong>
            {result.confidence_label} · {scorePoints(result.confidence_score)} /
            100
          </strong>
          <p>{result.transcript}</p>
          {Object.entries({
            ...result.speech_metrics,
            ...result.agent_results,
          }).map(([key, value]) => (
            <details key={key}>
              <summary>{title(key)}</summary>
              <pre className="whitespace-pre-wrap break-words">
                {JSON.stringify(value, null, 2)}
              </pre>
            </details>
          ))}
          <p className="whitespace-pre-line">{result.final_report}</p>
        </>
      )}
      {error && <div role="alert">{error}</div>}
    </section>
  );
}
