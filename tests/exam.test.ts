import { it, expect } from "vitest";
import { N2_EXAM, N2_FULL, buildExamPaper, buildFullPaper, gradeExam } from "../lib/exam";
import type { Question } from "../lib/questions";

const q = (id: string, section: "vocab" | "grammar", answer: 0 | 1 | 2 | 3 = 0): Question => ({
  id, level: "N2", section, qtype: "choice", stem: `stem ${id}`,
  choices: ["a", "b", "c", "d"], answer, explanation_vi: "vì sao", tags: [],
});

it("N2_EXAM giữ khung thi thật: đỗ 90/180, liệt 19/60", () => {
  expect(N2_EXAM.passTotal).toBe(90);
  expect(N2_EXAM.passPart).toBe(19);
  expect(N2_EXAM.scaleMax).toBe(60);
  expect(N2_EXAM.durationSec).toBe(1800);
});

it("buildExamPaper xếp từ vựng trước ngữ pháp, đọc/nghe trống chờ dữ liệu", () => {
  const paper = buildExamPaper([q("g1", "grammar"), q("v1", "vocab"), q("v2", "vocab")], 30);
  expect(paper.questions.map((x) => x.id)).toEqual(["v1", "v2", "g1"]);
  expect(paper.durationSec).toBe(1800);
  const byPart = Object.fromEntries(paper.parts.map((p) => [p.part, p.questionIds]));
  expect(byPart.lang).toEqual(["v1", "v2", "g1"]);
  expect(byPart.reading).toEqual([]);
  expect(byPart.listening).toEqual([]);
});

it("paper 30 câu chia 3 phần (ngôn ngữ 60 / đọc 30 / nghe 10)", () => {
  const vs = Array.from({ length: 40 }, (_, i) => q(`v${i}`, "vocab"));
  const rs = Array.from({ length: 12 }, (_, i) => ({ ...q(`r${i}`, "vocab"), section: "reading" as const, passage: "本文", mondai: "短文" }));
  const ls = Array.from({ length: 6 }, (_, i) => ({ ...q(`l${i}`, "vocab"), section: "listening" as const, transcript: "本文" }));
  const paper = buildExamPaper([...ls, ...rs, ...vs], 30);
  expect(paper.questions.length).toBe(30);
  expect(paper.parts.find((p) => p.part === "lang")?.questionIds.length).toBe(18);
  expect(paper.parts.find((p) => p.part === "reading")?.questionIds.length).toBe(9);
  expect(paper.parts.find((p) => p.part === "listening")?.questionIds.length).toBe(3);
  const secs = paper.questions.map((x) => x.section);
  expect(secs.slice(0, 18).every((s) => s === "vocab")).toBe(true);
  expect(secs.slice(18, 27).every((s) => s === "reading")).toBe(true);
  expect(secs.slice(27).every((s) => s === "listening")).toBe(true);
  const ids = paper.questions.map((x) => x.id);
  expect(new Set(ids).size).toBe(30);
});
it("buildExamPaper xếp từ vựng → ngữ pháp → đọc hiểu", () => {
  const r = (id: string): Question => ({ ...q(id, "vocab"), section: "reading" as const, passage: "本文", mondai: "短文" });
  const paper = buildExamPaper([r("r1"), q("g1", "grammar"), q("v1", "vocab")], 30);
  expect(paper.questions.map((x) => x.id)).toEqual(["v1", "g1", "r1"]);
  expect(paper.parts.find((p) => p.part === "reading")?.questionIds).toEqual(["r1"]);
});

it("làm đúng hết: 180 điểm, đỗ, nhưng báo chưa đủ đọc/nghe", () => {
  const qs = [q("v1", "vocab"), q("g1", "grammar", 2)];
  const paper = buildExamPaper(qs, 30);
  const r = gradeExam([0, 2], paper);
  expect(r.score).toBe(2);
  expect(r.scaledTotal).toBe(180);
  expect(r.parts.lang.scaled).toBe(60);
  expect(r.parts.reading.scaled).toBeNull();
  expect(r.parts.listening.scaled).toBeNull();
  expect(r.pass).toBe(true);
  expect(r.complete).toBe(false);
});

it("bỏ trống tính là sai", () => {
  const paper = buildExamPaper([q("v1", "vocab"), q("v2", "vocab")], 30);
  const r = gradeExam([0, null], paper);
  expect(r.score).toBe(1);
  expect(r.scaledTotal).toBe(90);
});

it("điểm liệt một phần đánh trượt cả bài dù tổng đủ (khung cho dữ liệu sau này)", () => {
  const qs = [q("v1", "vocab", 0), q("v2", "vocab", 0), q("r1", "vocab", 0)];
  const paper = {
    questions: qs, durationSec: 1800,
    parts: [
      { part: "lang" as const, questionIds: ["v1", "v2"] },
      { part: "reading" as const, questionIds: ["r1"] },
      { part: "listening" as const, questionIds: [] },
    ],
  };
  // lang đúng hết (60), reading sai hết (0) → tổng quy đổi = (2/3)*180 = 120 ≥ 90 nhưng reading liệt
  const r = gradeExam([0, 0, 1], paper);
  expect(r.scaledTotal).toBe(120);
  expect(r.parts.reading.scaled).toBe(0);
  expect(r.failedParts).toEqual(["reading"]);
  expect(r.pass).toBe(false);
});

it("N2_FULL chốt cấu trúc chuẩn: 30/21/24/32, S1 105' S2 50'", () => {
  expect(N2_FULL).toMatchObject({ vocab: 30, grammar: 21, reading: 24, listening: 32, s1Sec: 6300, s2Sec: 3000 });
});

it("buildFullPaper cắt theo quota từng khối + báo coverage thiếu", () => {
  const vs = Array.from({ length: 40 }, (_, i) => q(`v${i}`, "vocab"));
  const gs = Array.from({ length: 40 }, (_, i) => q(`g${i}`, "grammar"));
  const rs = Array.from({ length: 12 }, (_, i) => ({ ...q(`r${i}`, "vocab"), section: "reading" as const, passage: "本文", mondai: "短文" }));
  const ls = Array.from({ length: 6 }, (_, i) => ({ ...q(`l${i}`, "vocab"), section: "listening" as const, transcript: "本文" }));
  const paper = buildFullPaper([...ls, ...rs, ...gs, ...vs]);
  const s1 = paper.sections.find((s) => s.key === "s1")!;
  const s2 = paper.sections.find((s) => s.key === "s2")!;
  expect(s1.questions.length).toBe(30 + 21 + 12);
  expect(s2.questions.length).toBe(6);
  expect(s1.durationSec).toBe(6300);
  expect(s2.durationSec).toBe(3000);
  expect(paper.coverage.reading).toEqual({ need: 24, have: 12 });
  expect(paper.coverage.listening).toEqual({ need: 32, have: 6 });
  expect(paper.coverage.vocab).toEqual({ need: 30, have: 30 });
  expect(paper.coverage.grammar).toEqual({ need: 21, have: 21 });
  const secs = s1.questions.map((x) => x.section);
  expect(secs.slice(0, 30).every((s) => s === "vocab")).toBe(true);
  expect(secs.slice(30, 51).every((s) => s === "grammar")).toBe(true);
  expect(secs.slice(51).every((s) => s === "reading")).toBe(true);
});

it("gradeExam không nổ khi paper rỗng (guard chia 0)", async () => {
  const { gradeExam } = await import("../lib/exam");
  const r = gradeExam([], { questions: [], parts: [], durationSec: 0 } as any);
  expect(r.score).toBe(0);
  expect(r.scaledTotal).toBe(0);
  expect(r.pass).toBe(false);
});

it("buildFullPaper đủ quota N2_FULL: S1 75 câu, S2 32 câu", () => {
  const mk = (p: string, section: "vocab" | "grammar" | "reading" | "listening", n: number): Question[] =>
    Array.from({ length: n }, (_, i) => ({
      ...q(`${p}${i}`, "vocab"), id: `${p}${i}`, section,
      ...(section === "reading" ? { passage: "本文", mondai: "短文" } : {}),
      ...(section === "listening" ? { transcript: "本文", mondai: "課題理解" } : {}),
    }));
  const paper = buildFullPaper([
    ...mk("v", "vocab", 30), ...mk("g", "grammar", 21),
    ...mk("r", "reading", 24), ...mk("l", "listening", 32),
  ]);
  expect(paper.sections.find((s) => s.key === "s1")!.questions.length).toBe(75);
  expect(paper.sections.find((s) => s.key === "s2")!.questions.length).toBe(32);
  expect(paper.coverage).toMatchObject({
    vocab: { need: 30, have: 30 },
    grammar: { need: 21, have: 21 },
    reading: { need: 24, have: 24 },
    listening: { need: 32, have: 32 },
  });
});

it("thiếu listening: part nghe trống, chấm báo chưa đủ bộ (complete false)", () => {
  const paper = buildExamPaper([q("v1", "vocab"), q("g1", "grammar")], 30);
  expect(paper.parts.find((p) => p.part === "listening")?.questionIds).toEqual([]);
  const r = gradeExam([0, 0], paper);
  expect(r.parts.listening.scaled).toBeNull();
  expect(r.complete).toBe(false);
});
