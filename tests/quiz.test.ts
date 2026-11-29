import { it, expect } from "vitest";
import { gradeQuiz, pickMixed } from "../lib/quiz";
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

it("gradeOrder: đúng khi dãy bấm khớp permutation", async () => {
  const { gradeOrder } = await import("../lib/quiz");
  const q = { order: [1, 0, 2, 3] } as never;
  expect(gradeOrder([1, 0, 2, 3], q)).toBe(true);
  expect(gradeOrder([0, 1, 2, 3], q)).toBe(false);
  expect(gradeOrder(null, q)).toBe(false);
  expect(gradeOrder([1, 0, 2], q)).toBe(false);
});
