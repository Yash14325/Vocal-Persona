import type { JamReport } from "@/components/jam/types";
const drills: Record<string, string[]> = {
  fluency: [
    "Replace the first hesitation in each sentence with a breath. Replay to check the transition.",
    "Speak slowly about a familiar task. Pause silently between steps.",
  ],
  content: [
    "State a point, give a reason, illustrate it with an example and restate the point.",
    "Write your closing line first. Connect the introduction and one example to that line.",
  ],
  time_management: [
    "Summarize your point in thirty seconds. Drop the least essential detail.",
    "Reserve the last ten seconds for a short recap. Check the recorded length.",
  ],
  vocal_delivery: [
    "Mark the most important word in each line and stress it gently.",
    "Repeat one idea at a comfortable pace. Leave space before each new thought.",
  ],
  camera_facing: [
    "Read a short passage with prompts beside the lens. Check the framing on replay.",
    "Move notes closer to the camera if comfortable. Explain one example in your own words.",
  ],
  body_language: [
    "Check the camera support and keep your shoulders visible if comfortable. Move naturally.",
    "Try a wider frame and compare tracking coverage.",
  ],
  clarity: [
    "Explain an unfamiliar idea using a concrete verb in every sentence.",
    "Replace jargon with an everyday example. Check if the main point still comes through.",
  ],
};
export function practice(scores: JamReport["scores"]) {
  const keys = Object.keys(scores)
    .filter((k) => scores[k] != null && drills[k])
    .sort((a, b) => scores[a]! - scores[b]!);
  const focus = keys[0] || "content",
    second = keys[1] || "clarity";
  return [
    drills[focus][0],
    drills[focus][1],
    drills[second][0],
    drills[second][1],
    drills[focus === "time_management" ? "content" : "time_management"][0],
    "Record a full take. Listen for one transition you can make more direct.",
    "Repeat the first exercise on the same topic. Compare the recordings under matching conditions.",
  ].map((text, i) => ({
    text,
    seconds: text.includes("thirty") ? 30 : 60,
    day: i + 1,
  }));
}
