import type { JamReport } from "@/components/jam/types";
export function download(data: JamReport) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  link.href = url;
  link.download = "vocal-persona-report.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
