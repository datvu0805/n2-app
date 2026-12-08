// Bank đọc dài + sắp xếp khó N2: chuẩn shape, đủ dài, không lẫn tiếng Anh,
// câu sắp xếp không tầm thường (không xếp sẵn, mảnh đủ dài để phải suy luận).
import { it, expect } from "vitest";
import { validateQuestion } from "../lib/questions";
import readingLong from "../data/seed-n2-reading-long.json";
import orderHard from "../data/seed-n2-order-hard.json";
import readingLongN1 from "../data/seed-n1-reading-long.json";
import readingN1 from "../data/seed-n1-reading.json";
import phase1N1 from "../data/seed-n1-phase1.json";
import phase1N2 from "../data/seed-n2-phase1.json";

const EN_GLOSS = /\([A-Za-z][^)]*\)/;

it("reading-long: tất cả câu đạt chuẩn question", () => {
  expect(readingLong.length).toBeGreaterThanOrEqual(12);
  for (const q of readingLong) expect(() => validateQuestion(q)).not.toThrow();
});

it("reading-long: đoạn văn đủ dài theo dạng bài (cỡ A4)", () => {
  for (const q of readingLong as any[]) {
    const len = (q.passage as string).length;
    if (q.mondai === "中文" || q.mondai === "長文" || q.mondai === "主張理解") {
      expect(len, q.id).toBeGreaterThanOrEqual(350);
    } else {
      expect(len, q.id).toBeGreaterThanOrEqual(200);
    }
  }
});

it("reading-long: không lẫn chú thích tiếng Anh trong đề + giải thích", () => {
  for (const q of readingLong as any[]) {
    expect(q.explanation_vi, q.id).not.toMatch(EN_GLOSS);
    expect(q.stem, q.id).not.toMatch(EN_GLOSS);
  }
});

it("order-hard: tất cả câu đạt chuẩn, đáp án là hoán vị không tầm thường", () => {
  expect(orderHard.length).toBeGreaterThanOrEqual(12);
  for (const q of orderHard as any[]) {
    expect(() => validateQuestion(q)).not.toThrow();
    expect(new Set(q.order), q.id).toEqual(new Set([0, 1, 2, 3]));
    expect(q.order, q.id).not.toEqual([0, 1, 2, 3]); // mảnh đảo sẵn, không cho ăn sẵn
  }
});

it("order-hard: mảnh đủ dài, buộc dùng ngữ pháp mới xếp được", () => {
  for (const q of orderHard as any[]) {
    for (const c of q.choices) expect((c as string).length, q.id).toBeGreaterThanOrEqual(2);
    expect(q.choices.join("").length, q.id).toBeGreaterThanOrEqual(14);
  }
});

it("n1-reading-long: đạt chuẩn, đoạn cỡ A4, giải thích tiếng Việt", () => {
  expect(readingLongN1.length).toBeGreaterThanOrEqual(8);
  for (const q of readingLongN1 as any[]) {
    expect(() => validateQuestion(q)).not.toThrow();
    const len = (q.passage as string).length;
    if (q.mondai === "長文") expect(len, q.id).toBeGreaterThanOrEqual(900);
    else if (q.mondai === "主張" || q.mondai === "中文") expect(len, q.id).toBeGreaterThanOrEqual(500);
    expect(q.explanation_vi, q.id).toMatch(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/);
    expect(q.explanation_vi, q.id).not.toMatch(EN_GLOSS);
    expect(q.stem, q.id).not.toMatch(/^【/);
  }
});

it("n1-reading cũ: đã lột prefix Tàu khỏi đề, tag trap đã Việt hóa", () => {
  for (const q of readingN1 as any[]) {
    expect(q.stem, q.id).not.toMatch(/^【[^】]*】/);
    for (const t of q.tags as string[]) {
      expect(t, q.id).not.toMatch(/^trap:[一-鿿]/);
    }
  }
});

it("bank chính N1/N2: không còn tag gloss:en (đã Việt hóa hết)", () => {
  for (const q of [...(phase1N1 as any[]), ...(phase1N2 as any[])]) {
    expect(q.tags, q.id).not.toContain("gloss:en");
  }
});
