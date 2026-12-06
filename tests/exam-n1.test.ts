import { it, expect } from "vitest";
import { N1_EXAM, N1_FULL, N1_VOCAB, N1_GRAMMAR, N1_READING, N1_LISTENING, buildN1Paper } from "../lib/exam";
import type { Question } from "../lib/questions";

let n = 0;
function q(section: Question["section"], mondai: string): Question {
  n++;
  const base: Question = {
    id: `t${n}`, level: "N1", section, qtype: "choice",
    mondai, stem: `stem${n}`, choices: ["a", "b", "c", "d"], answer: 0,
    explanation_vi: "x", tags: [],
  };
  if (section === "reading") base.passage = "passage text";
  if (section === "listening") base.transcript = "transcript text";
  return base;
}
function bank() {
  const arr: Question[] = [];
  const fill = (sec: Question["section"], quota: Record<string, number>, times: number) => {
    for (const [m, k] of Object.entries(quota)) for (let i = 0; i < k * times; i++) arr.push(q(sec, m));
  };
  fill("vocab", N1_VOCAB, 2);
  fill("grammar", N1_GRAMMAR, 2);
  fill("reading", N1_READING, 2);
  fill("listening", N1_LISTENING, 2);
  return arr;
}

it("N1_FULL matches the official blueprint: 25/20/25/34", () => {
  expect(N1_FULL).toMatchObject({ vocab: 25, grammar: 20, reading: 25, listening: 34, s1Sec: 6600, s2Sec: 3600 });
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  expect(sum(N1_VOCAB)).toBe(25);
  expect(sum(N1_GRAMMAR)).toBe(20);
  expect(sum(N1_READING)).toBe(25);
  expect(sum(N1_LISTENING)).toBe(34);
  expect(N1_EXAM.totalQuestions).toBe(104);
});

it("buildN1Paper picks exact mondai quotas: S1 70, S2 34", () => {
  const paper = buildN1Paper(bank());
  const s1 = paper.sections.find((s) => s.key === "s1")!;
  const s2 = paper.sections.find((s) => s.key === "s2")!;
  expect(s1.questions).toHaveLength(70);
  expect(s2.questions).toHaveLength(34);
  const count = (qs: Question[], sec: string, m: string) =>
    qs.filter((x) => x.section === sec && x.mondai === m).length;
  for (const [m, k] of Object.entries(N1_VOCAB)) expect(count(s1.questions, "vocab", m)).toBe(k);
  for (const [m, k] of Object.entries(N1_GRAMMAR)) expect(count(s1.questions, "grammar", m)).toBe(k);
  for (const [m, k] of Object.entries(N1_READING)) expect(count(s1.questions, "reading", m)).toBe(k);
  for (const [m, k] of Object.entries(N1_LISTENING)) expect(count(s2.questions, "listening", m)).toBe(k);
});

it("buildN1Paper on short bank takes what exists without crashing", () => {
  const paper = buildN1Paper([q("vocab", "漢字読み"), q("listening", "即時応答")]);
  expect(paper.sections[0].questions.length).toBeGreaterThanOrEqual(1);
  expect(paper.coverage.vocab.have).toBe(1);
});

it("real listening seed fills 2 full papers without short transcripts", async () => {
  const seed = (await import("../data/seed-n1-listening.json")).default as Question[];
  const arr = bank();
  for (const l of seed) arr.push(l);
  for (let p = 0; p < 2; p++) {
    const paper = buildN1Paper(arr);
    const s2 = paper.sections.find((s) => s.key === "s2")!;
    expect(s2.questions).toHaveLength(34);
    for (const [m, k] of Object.entries(N1_LISTENING)) {
      const got = s2.questions.filter((x) => x.section === "listening" && x.mondai === m);
      expect(got).toHaveLength(k);
      for (const x of got) expect((x.transcript ?? "").trim().length).toBeGreaterThanOrEqual(1);
    }
  }
  for (const [m, k] of Object.entries(N1_LISTENING)) {
    const have = seed.filter((x) => x.mondai === m).length;
    expect(have).toBeGreaterThanOrEqual(k * 2);
  }
});
