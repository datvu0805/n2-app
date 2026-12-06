import { it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";
import seed from "../data/seed-n1-listening.json";

it("has >=30 valid N1 listening questions", () => {
  expect((seed as unknown[]).length).toBeGreaterThanOrEqual(30);
  for (const q of seed as unknown[]) validateQuestion(q);
  for (const q of seed as any[]) {
    expect(q.level).toBe("N1");
    expect(q.section).toBe("listening");
    expect(typeof q.transcript === "string" && q.transcript.trim().length).toBeGreaterThan(0);
    expect(["課題理解", "ポイント理解", "概要理解", "即時応答", "統合理解"]).toContain(q.mondai);
  }
  for (const q of seed as any[]) {
    if (q.mondai === "課題理解" || q.mondai === "ポイント理解") {
      expect(q.tags.some((t: string) => t.startsWith("trap:"))).toBe(true);
      expect(q.tags.some((t: string) => t.startsWith("diff:"))).toBe(true);
    }
  }
  const long = (m: string) => (seed as any[]).filter((q) => q.mondai === m && q.transcript.trim().length >= 300).length;
  expect(long("課題理解")).toBeGreaterThanOrEqual(20);
  expect(long("ポイント理解")).toBeGreaterThanOrEqual(20);
  expect(long("概要理解")).toBeGreaterThanOrEqual(15);
  expect(long("統合理解")).toBeGreaterThanOrEqual(12);
  for (const q of seed as any[]) {
    if (q.mondai !== "即時応答") expect(q.transcript.trim().length).toBeGreaterThanOrEqual(200);
  }
});
