import type { Kind, Launch, JamReport } from "@/components/jam/types";
export type Session = {
  id: string;
  day: number | null;
  kind: Kind;
  created: string;
  duration: number;
  target: number;
  topic: string | null;
  score: number | null;
  version: string;
  coverage: number;
  config: JamReport["model_config_used"];
  provider: string | null;
  prompt: string;
  weights: Record<string, number>;
  scores: JamReport["scores"];
  speaking: number | null;
  pace: number | null;
  fillers: number | null;
  pause: number | null;
  facing: number | null;
  content: number | null;
};
export const metrics = {
  score: "Performance / 100",
  pace: "Speaking speed · WPM",
  fillers: "Clear fillers / min",
  pause: "Average pause · s",
  facing: "Camera-facing consistency · %",
  content: "Content / 100",
};
export type Metric = keyof typeof metrics;
export function group(s: Session) {
  const sorted = (obj: object) =>
    Object.entries(obj).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([
    s.kind,
    s.kind === "jam" ? s.target : null,
    s.version,
    sorted(s.config),
    s.provider,
    s.prompt,
    sorted(s.weights),
    Object.keys(s.scores)
      .filter((k) => s.scores[k] != null)
      .sort(),
  ]);
}
export function ranked(s: Session) {
  return Object.entries(s.scores)
    .filter((e): e is [string, number] => e[1] != null && s.weights[e[0]] > 0)
    .sort((a, b) => a[1] - b[1]);
}
export function again(s: Session): Launch {
  return { kind: s.kind, seconds: s.target, topic: s.topic ?? undefined };
}
export const date = (s: Session) => new Date(s.created).toLocaleString();
export const name = (s: Session) =>
  s.topic || s.kind.toUpperCase() + " session";
export const historyInfo =
  "Trends need two sessions with matching type, JAM target, settings, provider, rubric and available score categories.";
