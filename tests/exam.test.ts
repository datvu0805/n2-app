import { it, expect } from "vitest";
import { N2_EXAM, buildExamPaper, gradeExam } from "../lib/exam";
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
