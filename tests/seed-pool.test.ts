import { it, expect } from "vitest";
import { cleanPool } from "../lib/seed-pool";

const goodVocab = {
  id: "sp-v1", level: "N1", section: "vocab", qtype: "choice",
  stem: "s", choices: ["a", "b", "c", "d"], answer: 0,
  explanation_vi: "vì sao", tags: [],
};
const readingNoPassage = { ...goodVocab, id: "sp-r1", section: "reading" };
const listeningNoTranscript = { ...goodVocab, id: "sp-l1", section: "listening" };
const badAnswer = { ...goodVocab, id: "sp-x1", answer: 9 };

it("giữ câu chuẩn, loại câu thiếu passage/transcript và answer sai", () => {
  const r = cleanPool([goodVocab, readingNoPassage, listeningNoTranscript, badAnswer, null, "chuỗi"]);
  expect(r.valid.map((q) => q.id)).toEqual(["sp-v1"]);
  expect(r.dropped).toBe(5);
});

it("mảng rỗng hoặc không phải mảng không nổ", () => {
  expect(cleanPool([])).toEqual({ valid: [], dropped: 0 });
  expect(cleanPool(null)).toEqual({ valid: [], dropped: 0 });
});
