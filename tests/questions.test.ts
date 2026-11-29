import { describe, it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";
describe("validateQuestion", () => {
  it("rejects choices != 4", () => {
    expect(() => validateQuestion({ id:"t1", level:"N2", section:"vocab", qtype:"choice", stem:"…", choices:["a","b"], answer:0, explanation_vi:"…", tags:[] })).toThrow();
  });
  it("accepts a valid N2 vocab question", () => {
    const q = validateQuestion({ id:"v1", level:"N2", section:"vocab", qtype:"choice", stem:"「改善」の読み方は？", choices:["かいぜん","かいせん","がいぜん","かんぜん"], answer:0, explanation_vi:"改善 = かいぜん (cải thiện)", tags:["kanji-reading"] });
    expect(q.answer).toBe(0);
  });
});
