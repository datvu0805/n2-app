import { it, expect } from "vitest";
import seed from "../data/seed-n2-listening.json";
import { validateQuestion } from "../lib/questions";
it("listening seed has >=6 valid questions with transcripts (5 mondai)", () => {
  const arr = seed as unknown[];
  expect(arr.length).toBeGreaterThanOrEqual(6);
  for (const q of arr) validateQuestion(q);
  expect((arr as any[]).every((q) => q.section === "listening" && typeof q.transcript === "string" && q.transcript.trim().length > 0)).toBe(true);
  const mondai = new Set((seed as any[]).map((q) => q.mondai));
  for (const m of ["課題理解", "ポイント理解", "概要理解", "即時応答", "統合理解"]) expect(mondai.has(m)).toBe(true);
});
it("listening seed has no duplicate ids/stems and varied answers", () => {
  const arr = seed as any[];
  expect(new Set(arr.map((q) => q.id)).size).toBe(arr.length);
  expect(new Set(arr.map((q) => q.stem)).size).toBe(arr.length);
  for (const p of [0, 1, 2, 3]) expect(arr.filter((q) => q.answer === p).length).toBeGreaterThan(0);
});
