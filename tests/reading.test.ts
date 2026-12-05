import { it, expect } from "vitest";
import seed from "../data/seed-n1-reading.json";
import { validateQuestion } from "../lib/questions";
it("reading seed has >=10 valid reading questions with passages", () => {
  const arr = seed as unknown[];
  expect(arr.length).toBeGreaterThanOrEqual(10);
  for (const q of arr) validateQuestion(q);
  expect((arr as any[]).every((q) => q.section === "reading" && typeof q.passage === "string" && q.passage.trim().length > 0)).toBe(true);
});
it("reading seed has no duplicate ids/stems and varied answers", () => {
  const arr = seed as any[];
  expect(new Set(arr.map((q) => q.id)).size).toBe(arr.length);
  expect(new Set(arr.map((q) => q.stem)).size).toBe(arr.length);
  for (const p of [0, 1, 2, 3]) expect(arr.filter((q) => q.answer === p).length).toBeGreaterThan(0);
});
