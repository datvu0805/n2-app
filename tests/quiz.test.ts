import { it, expect } from "vitest";
import { gradeQuiz } from "../lib/quiz";
it("null (timeout) counts as wrong", () => {
  const r = gradeQuiz([0, null], [{ answer: 0 } as any, { answer: 1 } as any]);
  expect(r.score).toBe(1);
  expect(r.perQuestion).toEqual([true, false]);
});
