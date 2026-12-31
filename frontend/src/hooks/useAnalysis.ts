import { useEffect, useRef, useState } from "react";
import type { Job, JamReport } from "@/components/jam/types";
import { request } from "@/api/backend";
import { message } from "@/lib/preferences";

export function useAnalysis(
  success: (r: JamReport, job: string) => void,
  error: (s: string) => void,
) {
  const [job, show] = useState<Job>();
  const current = useRef<{ id?: string; abort: AbortController } | null>(null);
  function stop() {
    const item = current.current;
    current.current = null;
    item?.abort.abort();
    if (item?.id) void request("/jobs/" + item.id, "DELETE").catch(() => {});
  }
  useEffect(() => stop, []);
  async function run(data: FormData) {
    if (current.current) return;
    const item: { id?: string; abort: AbortController } = {
      abort: new AbortController(),
    };
    current.current = item;
    const signal = item.abort.signal;
    show({ state: "running", message: "Uploading recording" });
    try {
      const created = await request<{ id: string }>(
        "/jobs",
        "POST",
        data,
        signal,
      );
      item.id = created.id;
      while (!signal.aborted) {
        const next = await request<Job>(
          "/jobs/" + item.id,
          "GET",
          undefined,
          signal,
        );
        if (next.report) {
          success(next.report, item.id);
          return;
        }
        if (next.state !== "running") throw new Error(next.message);
        show(next);
        await new Promise((resolve) => window.setTimeout(resolve, 900));
      }
    } catch (e) {
      if (!signal.aborted) error(message(e));
    } finally {
      if (current.current === item) {
        current.current = null;
        show(undefined);
      }
    }
  }
  return {
    run,
    job,
    cancel: () => {
      stop();
      show(undefined);
      error("Cancelled. The server releases resources after the active step.");
    },
  };
}
