import { it, expect } from "vitest";
import { nextReview } from "../lib/srs";
it("wrong resets level, 3 correct pushes to 7 days", () => {
  expect(nextReview({ level: 3, correct: false }).level).toBe(0);
  let lvl = 0; let due = 0;
  for (const c of [true, true, true]) { const r = nextReview({ level: lvl, correct: c }); lvl = r.level; due = r.dueInDays; }
  expect(due).toBe(7);
});
