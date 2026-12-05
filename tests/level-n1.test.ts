import { it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";
it("accepts N1 and rejects N2", () => {
  const base = { section: "vocab", qtype: "choice", stem: "「曖昧」の読み方は？", choices: ["あいまい", "あいまえ", "あんまい", "あいみ"], answer: 0, explanation_vi: "x", tags: [] };
  expect(() => validateQuestion({ ...base, level: "N1" })).not.toThrow();
  expect(() => validateQuestion({ ...base, level: "N2" })).toThrow();
});
