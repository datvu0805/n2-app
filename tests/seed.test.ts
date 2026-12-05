import { it, expect } from "vitest";
import seed from "../data/seed-n1-phase1.json";
import { validateQuestion } from "../lib/questions";

it("seed-n1 has >=300 unique valid N1 questions with section minimums", () => {
  expect((seed as unknown[]).length).toBeGreaterThanOrEqual(300);
  for (const q of seed as unknown[]) {
    const v = validateQuestion(q);
    expect(v.level).toBe("N1");
  }
  const sec = (s: string) => (seed as any[]).filter((q: any) => q.section === s).length;
  expect(sec("vocab")).toBeGreaterThanOrEqual(40);
  expect(sec("grammar")).toBeGreaterThanOrEqual(40);
  expect(sec("reading")).toBeGreaterThanOrEqual(26);
  expect(sec("listening")).toBeGreaterThanOrEqual(30);
});

it("seed-n1 has no duplicate stems or ids and varied answer positions", () => {
  const stems = (seed as any[]).map((q) => q.stem);
  expect(new Set(stems).size).toBe(stems.length);
  const ids = (seed as any[]).map((q) => q.id);
  expect(new Set(ids).size).toBe(ids.length);
  const pos = (seed as any[]).map((q) => q.answer);
  for (const p of [0, 1, 2, 3]) expect(pos.filter((a) => a === p).length).toBeGreaterThan(0);
});
