import { expect, it } from "vitest";
import { practice } from "./practice";
import { group, type Session } from "./sessions";
it("uses the lowest measured category and creates a complete week", () => {
  const plan = practice({ fluency: 24, content: null, vocal_delivery: 65 });
  expect(plan).toHaveLength(7);
  expect(plan[0].text).toContain("hesitation");
  expect(practice({ time_management: 10 })[0].seconds).toBe(30);
});
it("separates incompatible rubrics and missing evidence", () => {
  const a: Session = {
    kind: "audio",
    version: "1",
    config: {},
    scores: { content: 0 },
    weights: { content: 30 },
    id: "a",
    day: null,
    created: "",
    duration: 60,
    target: 60,
    topic: null,
    score: null,
    coverage: 30,
    provider: null,
    prompt: "coach-2",
    speaking: null,
    pace: null,
    fillers: null,
    pause: null,
    facing: null,
    content: 0,
  };
  expect(group(a)).not.toBe(group({ ...a, version: "2" }));
  expect(group(a)).not.toBe(group({ ...a, scores: { content: null } }));
  expect(group(a)).toBe(group({ ...a, scores: { content: 1 } }));
});
