import { useEffect, useRef, useState } from "react";
type Stage =
  | "idle"
  | "permission"
  | "preview"
  | "countdown"
  | "recording"
  | "paused"
  | "stopping";

export function useCapture(
  audio: boolean,
  choose: (file?: File) => void,
  error: (s: string) => void,
  max: number,
) {
  const [phase, set] = useState<Stage>("idle");
  const [stream, show] = useState<MediaStream>();
  const [seconds, time] = useState(0);
  const ref = useRef<MediaRecorder | null>(null);
  const release = useRef(() => {});
  useEffect(() => () => release.current(), []);
  function cancel() {
    release.current();
    set("idle");
    show(undefined);
  }
  async function prepare() {
    choose();
    set("permission");
    let stopped = false;
    let input: MediaStream | undefined;
    release.current = () => {
      stopped = true;
      if (ref.current && ref.current.state !== "inactive") ref.current.stop();
      ref.current = null;
      input?.getTracks().forEach((t) => t.stop());
    };
    try {
      input = await navigator.mediaDevices.getUserMedia({
        video: audio
          ? false
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      if (stopped) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      show(input);
      set("preview");
    } catch {
      if (!stopped) {
        cancel();
        error(
          "Allow microphone" +
            (audio ? "" : " and camera") +
            " access on localhost or HTTPS, then try again.",
        );
      }
    }
  }
  function begin(limit: number, prep: number, clicked: number) {
    if (!stream) return;
    const cleanup = release.current;
    let bytes = 0,
      cancelled = false,
      elapsed = 0;
    const chunks: Blob[] = [];
    const start = clicked + (prep + 3) * 1000;
    time(prep + 3);
    set("countdown");
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!ref.current) {
        if (now < start) {
          time(Math.ceil((start - now) / 1000));
          return;
        }
        try {
          const mime = (
            audio
              ? ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"]
              : ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
          ).find((t) => MediaRecorder.isTypeSupported(t));
          const rec = new MediaRecorder(
            stream,
            mime ? { mimeType: mime } : undefined,
          );
          ref.current = rec;
          rec.ondataavailable = (e) => {
            if (!e.data.size || cancelled) return;
            bytes += e.data.size;
            if (bytes > max) {
              cancel();
              error("This take exceeds the file size limit.");
              return;
            }
            chunks.push(e.data);
          };
          rec.onerror = () => {
            if (!cancelled) {
              cancel();
              error("Capture interrupted. Reconnect your device.");
            }
          };
          rec.onstop = () => {
            if (cancelled) return;
            const type = rec.mimeType || chunks[0]?.type || "video/webm";
            const ext = type.includes("mp4")
              ? audio
                ? "m4a"
                : "mp4"
              : type.includes("ogg")
                ? "ogg"
                : "webm";
            cancel();
            choose(
              new File(chunks, "practice." + ext, { type: type.split(";")[0] }),
            );
          };
          rec.start(1000);
          set("recording");
          time(limit);
        } catch {
          cancel();
          error(
            "Your browser could not start recording. Try uploading a file.",
          );
        }
      } else if (ref.current.state === "recording") {
        elapsed += now - last;
        time(Math.max(0, Math.ceil(limit - elapsed / 1000)));
        if (elapsed >= limit * 1000) finish();
      }
      last = now;
    }, 100);
    let last = start;
    release.current = () => {
      cancelled = true;
      clearInterval(id);
      cleanup();
    };
  }
  function finish() {
    const r = ref.current;
    if (r && r.state !== "inactive") {
      set("stopping");
      r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    }
  }
  function pause() {
    const r = ref.current;
    if (r?.state === "recording") {
      r.pause();
      set("paused");
    } else if (r?.state === "paused") {
      r.resume();
      set("recording");
    }
  }
  return { phase, stream, seconds, prepare, begin, finish, pause, cancel };
}
