import { useEffect, useRef, useState } from "react";
import { base } from "@/api/backend";

async function localFace() {
  const [mp, loader, binary] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    import("@mediapipe/tasks-vision/vision_wasm_internal.js?url"),
    import("@mediapipe/tasks-vision/vision_wasm_internal.wasm?url"),
  ]);
  return mp.FaceLandmarker.createFromOptions(
    { wasmLoaderPath: loader.default, wasmBinaryPath: binary.default },
    {
      baseOptions: { modelAssetPath: base + "/quality/face.task" },
      numFaces: 2,
      runningMode: "VIDEO",
    },
  );
}

export function Quality({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null);
  const [checks, set] = useState<string[]>([]);
  useEffect(() => {
    let done = false,
      model: Awaited<ReturnType<typeof localFace>> | undefined,
      face = "Checking framing…";
    const camera = video.current;
    if (camera) camera.srcObject = stream;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 96;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let floor = Infinity,
      peak = -120,
      n = 0;
    if (camera)
      localFace()
        .then((m) => {
          if (done) m.close();
          else model = m;
        })
        .catch(() => {
          face = "Face check unavailable. Center yourself in the preview.";
        });
    const timer = window.setInterval(() => {
      const notes: string[] = [];
      analyser.getFloatTimeDomainData(samples);
      const db =
        10 *
        Math.log10(
          Math.max(
            1e-12,
            samples.reduce((sum, y) => sum + y * y, 0) / samples.length,
          ),
        );
      floor = Math.min(floor, db);
      peak = Math.max(peak, db);
      n++;
      notes.push(
        !stream.getAudioTracks().some((t) => t.readyState === "live")
          ? "Microphone disconnected"
          : samples.some((x) => Math.abs(x) > 0.99)
            ? "Clipping detected. Lower gain."
            : peak < -45
              ? "Speak closer to the microphone."
              : "Microphone active · " + Math.round(db) + " dBFS",
      );
      if (n >= 4)
        notes.push(
          "Quietest sample " +
            Math.round(floor) +
            " dBFS" +
            (floor > -35 ? " · Try a quieter room." : " · Noise estimate"),
        );
      if (camera && camera.readyState >= 2 && ctx) {
        ctx.drawImage(camera, 0, 0, 128, 96);
        const data = ctx.getImageData(0, 0, 128, 96).data;
        let light = 0;
        for (let i = 0; i < data.length; i += 4)
          light += (data[i] + data[i + 1] + data[i + 2]) / 3;
        notes.push(
          light / (128 * 96) < 50
            ? "Low light. Face a window."
            : "Camera active · Lighting looks usable",
        );
        if (model)
          try {
            const faces = model.detectForVideo(
              camera,
              performance.now(),
            ).faceLandmarks;
            const one = faces[0];
            face =
              faces.length > 1
                ? "Multiple faces visible. Practice alone."
                : !one
                  ? "No face detected. Move into frame."
                  : one.some(
                        (p) =>
                          p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98,
                      )
                    ? "Face near frame edge. Step back."
                    : Math.abs(one[234].x - one[454].x) < 0.14
                      ? "Move slightly closer."
                      : Math.abs(one[1].x - 0.5) > 0.2
                        ? "Center your face."
                        : "One face in frame";
          } catch {
            face = "Face tracking unavailable";
          }
        notes.push(face);
      }
      set(notes);
    }, 500);
    return () => {
      done = true;
      model?.close();
      clearInterval(timer);
      void context.close();
    };
  }, [stream]);
  return (
    <div className="stack small">
      {!!stream.getVideoTracks().length && (
        <video ref={video} autoPlay playsInline muted className="player" />
      )}
      <p>
        Stay quiet briefly, then say a few words. These checks run on your
        device.
      </p>
      <ul className="checks">
        {checks.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

export function Waveform({ file }: { file: File }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let done = false;
    const context = new AudioContext();
    file
      .arrayBuffer()
      .then((b) => context.decodeAudioData(b))
      .then((buffer) => {
        const ctx = canvas.current?.getContext("2d");
        if (done || !ctx) return;
        const data = buffer.getChannelData(0);
        ctx.fillStyle = "#6366f1";
        for (let i = 0; i < 200; i++) {
          let peak = 0;
          for (
            let j = Math.floor((data.length * i) / 200);
            j < (data.length * (i + 1)) / 200;
            j += 8
          )
            peak = Math.max(peak, Math.abs(data[j]));
          ctx.fillRect(i * 4, 50 - peak * 50, 3, Math.max(1, peak * 100));
        }
      })
      .catch(() => {})
      .finally(() => context.close());
    return () => {
      done = true;
    };
  }, [file]);
  return (
    <canvas
      className="w-full"
      ref={canvas}
      width="800"
      height="100"
      aria-label="Audio amplitude preview"
    />
  );
}
