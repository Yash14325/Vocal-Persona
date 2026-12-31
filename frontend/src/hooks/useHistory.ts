import { useCallback, useEffect, useState } from "react";
import { request } from "@/api/backend";
import type { Session } from "@/lib/sessions";
import type { JamReport } from "@/components/jam/types";
import { message, type Preferences } from "@/lib/preferences";

export function useHistory(enabled: boolean, notify: (text: string) => void) {
  const [rows, update] = useState<Session[]>([]);
  const [loading, wait] = useState(true);
  const reload = useCallback(async () => {
    try {
      update(await request<Session[]>("/sessions"));
    } catch (e) {
      notify("Could not load history. " + message(e));
    } finally {
      wait(false);
    }
  }, [notify]);
  useEffect(() => {
    if (enabled) {
      const id = window.setTimeout(reload, 0);
      return () => clearTimeout(id);
    }
  }, [enabled, reload]);
  async function save(job: string, p: Preferences, day?: number) {
    if (!p.history) return;
    try {
      await request("/sessions", "POST", {
        job,
        day,
        transcripts: p.transcripts,
      });
      await reload();
    } catch (e) {
      notify("Report available but not saved. " + message(e));
    }
  }
  async function remove(id?: string) {
    if (
      !window.confirm(
        id
          ? "Permanently delete this session?"
          : "Permanently clear all saved sessions for this browser?",
      )
    )
      return false;
    try {
      await request(
        id ? "/sessions/" + id : "/sessions?confirm=true",
        "DELETE",
      );
      await reload();
      notify("History updated.");
      return true;
    } catch (e) {
      notify(message(e));
      return false;
    }
  }
  async function read(id: string, action: (r: JamReport, id: string) => void) {
    try {
      action(await request<JamReport>("/sessions/" + id), id);
    } catch (e) {
      notify(message(e));
    }
  }
  return {
    rows: enabled ? rows : [],
    loading: enabled && loading,
    save,
    remove,
    read,
    reload,
  };
}
