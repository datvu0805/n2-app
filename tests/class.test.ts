// Logic thuần lớp N1: mở khóa, rút weak_tags, chọn bài tập — không DB, không network.
import { it, expect } from "vitest";
import type { Question } from "../lib/questions";
import type { Lesson } from "../lib/curriculum";
import { isUnlocked, extractWeakTags, pickHomework, gradeHomework, submitHomework } from "../lib/class";

const lessons = [
  { id: "n1-l01", index: 1 },
  { id: "n1-l02", index: 2 },
  { id: "n1-l03", index: 3 },
] as Pick<Lesson, "id" | "index">[];

it("isUnlocked: buổi 1 luôn mở; buổi sau mở khi buổi trước done", () => {
  expect(isUnlocked(new Set(), lessons, 1)).toBe(true);
  expect(isUnlocked(new Set(), lessons, 3)).toBe(false);
  expect(isUnlocked(new Set(["n1-l01", "n1-l02"]), lessons, 3)).toBe(true);
  expect(isUnlocked(new Set(["n1-l01"]), lessons, 3)).toBe(false);
});

const qs = [
  { id: "q1", tags: ["grammar:teineigo", "hard", "bank:jmdict"] },
  { id: "q2", tags: ["grammar:other"] },
  { id: "q3", tags: ["vocab:kanji", "import:seed.json"] },
] as Pick<Question, "id" | "tags">[];

it("extractWeakTags: chỉ gom tag câu sai, unique, tối đa 10", () => {
  expect(extractWeakTags(qs, [false, true, false])).toEqual(["grammar:teineigo", "hard", "vocab:kanji"]);
  expect(extractWeakTags(qs, [true, true, true])).toEqual([]);
});

function mkBank(): Question[] {
  const mk = (id: string, hard: boolean): Question => ({
    id, level: "N1", section: "vocab", qtype: "choice", mondai: "用法",
    stem: "s " + id, choices: ["a", "b", "c", "d"], answer: 0,
    explanation_vi: "e", tags: hard ? ["hard"] : [],
  });
  return [...Array(4)].map((_, i) => mk("h" + i, true)).concat(
    [...Array(4)].map((_, i) => mk("m" + i, false)));
}

it("pickHomework: đủ số lượng, đúng section", () => {
  const got = pickHomework(mkBank(), { count: 4, section: "vocab", hard: 0.5 });
  expect(got).toHaveLength(4);
  expect(got.every((q) => q.section === "vocab")).toBe(true);
  expect(got.every((q) => q.answer !== undefined)).toBe(true);
});

it("extractWeakTags: tối đa 10 tag dù sai nhiều (12 tag khác nhau → cắt 10)", () => {
  const many = [...Array(6)].flatMap((_, i) => [
    { id: "w" + i + "a", tags: ["g:x" + i + "a", "bank:z"] },
    { id: "w" + i + "b", tags: ["g:x" + i + "b"] },
  ]) as Pick<Question, "id" | "tags">[];
  const perQ = many.map(() => false);
  const tags = extractWeakTags(many, perQ);
  expect(tags.length).toBeLessThanOrEqual(10);
  expect(tags.every((t) => !/^(bank|import|gloss):/.test(t))).toBe(true);
});

const doneSet = (ids: string[]) => new Set(ids);

it("submitHomework: buổi không tồn tại → 404; buổi khóa → 403", () => {
  const bank = mkBank();
  expect(submitHomework(bank, lessons, doneSet([]), "nope", ["h0"], [0]).status).toBe(404);
  expect(submitHomework(bank, lessons, doneSet([]), "n1-l03", ["h0"], [0]).status).toBe(403);
  expect(submitHomework(bank, lessons, doneSet(["n1-l01", "n1-l02"]), "n1-l03", ["h0"], [0]).status).toBe(200);
});

it("submitHomework: toàn id lạ → 400, không mở khóa", () => {
  const r = submitHomework(mkBank(), lessons, doneSet(["n1-l01"]), "n1-l02", ["bia1", "bia2"], [0, 0]);
  expect(r.status).toBe(400);
});

it("submitHomework: id lạ xen giữa → perQuestion giữ đúng vị trí (null chỗ bỏ qua)", () => {
  const bank = mkBank();
  const r = submitHomework(bank, lessons, doneSet([]), "n1-l01", ["h0", "bia", "m0"], [0, 0, 1]);
  expect(r.status).toBe(200);
  if (r.status !== 200) throw new Error("unreachable");
  expect(r.body.total).toBe(2);
  expect(r.body.perQuestion).toEqual([true, null, false]);
});

it("gradeHomework: id lạ bị bỏ qua, đáp án vượt số choices tính sai, không throw", () => {
  const bank = mkBank().slice(0, 2);
  const r = gradeHomework(bank, ["h0", "id-bia", "h1"], [0, 0, 99]);
  expect(r.total).toBe(2);
  expect(r.perQuestion).toEqual([true, false]);
  expect(r.score).toBe(1);
});

it("pickHomework: điểm thấp → ít câu khó hơn, điểm cao → nhiều câu khó hơn", () => {
  const bank = mkBank();
  const rule = { count: 4, section: "vocab", hard: 0.5 };
  const low = pickHomework(bank, rule, new Set(), [], 0);
  const high = pickHomework(bank, rule, new Set(), [], 1);
  const hardCount = (arr: Question[]) => arr.filter((q) => (q.tags || []).includes("hard")).length;
  expect(hardCount(low)).toBeLessThan(hardCount(high));
});
