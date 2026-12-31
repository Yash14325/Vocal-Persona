import { it, expect } from "vitest";
import { scorePoints } from "./score";
it.each([0, 0.5, 1, 50, 99, 100])("displays %s points unchanged", (n) =>
  expect(scorePoints(n)).toBe(n),
);
it.each([NaN, -1, 101, Infinity])("rejects %s", (n) =>
  expect(() => scorePoints(n)).toThrow(),
);
