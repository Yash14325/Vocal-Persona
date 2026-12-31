import type { Options } from "@/components/jam/types";
export type Preferences = Options & {
  history: boolean;
  transcripts: boolean;
  theme: "light" | "dark" | "system";
};
export function preferences(): Preferences {
  return {
    theme: "system",
    history: false,
    transcripts: false,
    mode: "balanced",
    review: true,
    calibrate: false,
    language: "en",
    ...JSON.parse(localStorage.getItem("vp.preferences") || "{}"),
  };
}
export const clock = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export const title = (s: string) =>
  s.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Request failed";
