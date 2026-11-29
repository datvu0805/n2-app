import { it, expect } from "vitest";
import seed from "../data/seed-n2-phase1.json";
import { validateQuestion } from "../lib/questions";
it("seed has >=200 valid N2 questions", () => {
  expect((seed as unknown[]).length).toBeGreaterThanOrEqual(200);
  for (const q of seed as unknown[]) validateQuestion(q);
  expect((seed as any[]).filter((q:any) => q.section==="vocab").length).toBeGreaterThanOrEqual(100);
  expect((seed as any[]).filter((q:any) => q.section==="grammar").length).toBeGreaterThanOrEqual(100);
});
