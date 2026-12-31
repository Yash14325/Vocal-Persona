import type { JamReport, Limits } from "@/components/jam/types";

export const base =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export async function videoSettings(signal: AbortSignal): Promise<Limits> {
  const response = await fetch(base + "/video-settings", { signal });
  if (!response.ok) throw new Error("Video settings unavailable");
  return response.json();
}

export async function analyzeVideo(
  file: File,
  topic: string,
  target: number,
  signal?: AbortSignal,
): Promise<JamReport> {
  const body = new FormData();
  body.append("file", file);
  body.append("target_duration", String(target));
  if (topic) body.append("topic", topic);
  const response = await fetch(base + "/analyze-video", {
    method: "POST",
    body,
    signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Cannot analyze this video. Check the file and retry.",
    );
  }
  return response.json();
}

export async function analyzeAudio(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${base}/analyze`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error("Analysis failed");
  }
  return res.json();
}
export function browserKey() {
  let key = localStorage.getItem("vp.private");
  if (!key) {
    key = crypto.randomUUID() + crypto.randomUUID();
    localStorage.setItem("vp.private", key);
  }
  return key;
}
export async function request<T>(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: "Bearer " + browserKey(),
  };
  const body =
    data instanceof FormData
      ? data
      : data == null
        ? undefined
        : JSON.stringify(data);
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, {
    method,
    headers,
    body,
    signal,
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail;
    throw new Error(
      typeof detail === "string"
        ? detail
        : "Request failed (" +
            res.status +
            "). Check the recording or API connection.",
    );
  }
  return res.json();
}
