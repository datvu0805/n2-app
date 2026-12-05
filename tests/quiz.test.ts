import { it, expect } from "vitest";
import { gradeQuiz, pickMixed, sampleWithRepeat, mixDifficulty, isHard } from "../lib/quiz";
import type { Question } from "../lib/questions";
it("null (timeout) counts as wrong", () => {
  const r = gradeQuiz([0, null], [{ answer: 0 } as any, { answer: 1 } as any]);
  expect(r.score).toBe(1);
  expect(r.perQuestion).toEqual([true, false]);
});

const q = (id: string, section: "vocab" | "grammar" | "reading" | "listening"): Question => ({
  id, level: "N2", section, qtype: "choice", stem: `s ${id}`,
  choices: ["a", "b", "c", "d"], answer: 0, explanation_vi: "v",
  tags: [],
  ...(section === "reading" ? { passage: "本文" } : {}),
  ...(section === "listening" ? { transcript: "本文" } : {}),
});

it("pickMixed chia đều 4 kỹ năng (10 câu → 3/3/2/2)", () => {
  const pool = [
    ...Array.from({ length: 30 }, (_, i) => q(`v${i}`, "vocab")),
    ...Array.from({ length: 21 }, (_, i) => q(`g${i}`, "grammar")),
    ...Array.from({ length: 24 }, (_, i) => q(`r${i}`, "reading")),
    ...Array.from({ length: 32 }, (_, i) => q(`l${i}`, "listening")),
  ];
  const got = pickMixed(pool, 10);
  const c = (s: string) => got.filter((x) => x.section === s).length;
  expect(got).toHaveLength(10);
  expect([c("vocab"), c("grammar"), c("reading"), c("listening")]).toEqual([3, 3, 2, 2]);
  expect(new Set(got.map((x) => x.id)).size).toBe(10);
});

it("pickMixed bù phần thiếu từ kỹ năng khác", () => {
  const pool = [q("v1", "vocab"), q("v2", "vocab"), ...Array.from({ length: 10 }, (_, i) => q(`g${i}`, "grammar"))];
  const got = pickMixed(pool, 10);
  expect(got).toHaveLength(10);
  expect(got.filter((x) => x.section === "vocab")).toHaveLength(2);
});

it("sampleWithRepeat p=0 loại cứng câu đã gặp khi còn câu mới", () => {
  const fresh = Array.from({ length: 10 }, (_, i) => q(`f${i}`, "vocab"));
  const seen = Array.from({ length: 10 }, (_, i) => q(`s${i}`, "vocab"));
  const seenIds = new Set(seen.map((x) => x.id));
  for (let t = 0; t < 20; t++) {
    const got = sampleWithRepeat([...fresh, ...seen], 5, (x) => seenIds.has(x.id), 0);
    expect(got).toHaveLength(5);
    expect(got.every((x) => !seenIds.has(x.id))).toBe(true);
  }
});

it("sampleWithRepeat toàn câu đã gặp vẫn trả đủ (không treo/không thiếu)", () => {
  const pool = Array.from({ length: 8 }, (_, i) => q(`s${i}`, "vocab"));
  const got = sampleWithRepeat(pool, 5, () => true, 0);
  expect(got).toHaveLength(5);
  expect(new Set(got.map((x) => x.id)).size).toBe(5);
});

it("sampleWithRepeat p=1 bốc đều (câu cũ vẫn có thể ra)", () => {
  const pool = [q("only-seen", "vocab")];
  const got = sampleWithRepeat(pool, 1, () => true, 1);
  expect(got).toHaveLength(1);
});

it("pickMixed p=0 ưu tiên câu mới", () => {
  const pool = [
    ...Array.from({ length: 30 }, (_, i) => q(`v${i}`, "vocab")),
    ...Array.from({ length: 21 }, (_, i) => q(`g${i}`, "grammar")),
    ...Array.from({ length: 24 }, (_, i) => q(`r${i}`, "reading")),
    ...Array.from({ length: 32 }, (_, i) => q(`l${i}`, "listening")),
  ];
  const seen = new Set(["v0", "g0", "r0", "l0"]);
  for (let t = 0; t < 10; t++) {
    const got = pickMixed(pool, 10, seen, 0);
    expect(got.every((x) => !seen.has(x.id))).toBe(true);
  }
});

it("mixDifficulty trộn đúng tỉ lệ khó và rải đều (không dồn cụm)", () => {
  const hard = Array.from({ length: 20 }, (_, i) => ({ ...q(`h${i}`, "vocab"), tags: ["diff:hard"] }));
  const mid = Array.from({ length: 20 }, (_, i) => q(`m${i}`, "vocab"));
  expect(hard.every(isHard)).toBe(true);
  expect(mid.every((x) => !isHard(x))).toBe(true);
  for (let t = 0; t < 20; t++) {
    const got = mixDifficulty([...hard, ...mid], 10, 0.3);
    expect(got).toHaveLength(10);
    const nh = got.filter(isHard).length;
    expect(nh).toBe(3);
    // rải đều: khoảng cách lớn nhất giữa 2 câu khó liên tiếp không quá 5
    const pos = got.map((x, i) => (isHard(x) ? i : -1)).filter((i) => i >= 0);
    const gaps = [pos[0] + 1, ...pos.slice(1).map((p, i) => p - pos[i]), 10 - pos[pos.length - 1]];
    expect(Math.max(...gaps)).toBeLessThanOrEqual(5);
  }
});

it("mixDifficulty 1 bên thiếu thì bên kia bù đủ n", () => {
  const hard = Array.from({ length: 2 }, (_, i) => ({ ...q(`h${i}`, "vocab"), tags: ["diff:hard"] }));
  const mid = Array.from({ length: 20 }, (_, i) => q(`m${i}`, "vocab"));
  const got = mixDifficulty([...hard, ...mid], 10, 0.5);
  expect(got).toHaveLength(10);
  expect(got.filter(isHard).length).toBe(2);
});

it("mixDifficulty hard=0 toàn câu vừa, hard=1 toàn câu khó (khi đủ)", () => {
  const hard = Array.from({ length: 10 }, (_, i) => ({ ...q(`h${i}`, "vocab"), tags: ["x-hard"] }));
  const mid = Array.from({ length: 10 }, (_, i) => q(`m${i}`, "vocab"));
  expect(mixDifficulty([...hard, ...mid], 8, 0).every((x) => !isHard(x))).toBe(true);
  expect(mixDifficulty([...hard, ...mid], 8, 1).every(isHard)).toBe(true);
});

it("gradeOrder: đúng khi dãy bấm khớp permutation", async () => {
  const { gradeOrder } = await import("../lib/quiz");
  const q = { order: [1, 0, 2, 3] } as never;
  expect(gradeOrder([1, 0, 2, 3], q)).toBe(true);
  expect(gradeOrder([0, 1, 2, 3], q)).toBe(false);
  expect(gradeOrder(null, q)).toBe(false);
  expect(gradeOrder([1, 0, 2], q)).toBe(false);
});
